"""Serve the KGX storage page and the files of its private S3 bucket.

A browser cannot read the bucket, so this server stands in between. It serves the built page, hands the page the
JSON it reads (the folder index files under ``_index/`` and the JSON files the viewer shows) from the same origin,
sends every other download to a presigned S3 URL, and keeps the URLs of the old Flask app working. Folder listings
come from the index files the translator-ingests pipeline writes, not from this server.

URLs are answered by these rules, checked in order:

1. ``/health`` answers 200 without calling S3, for the Kubernetes probes.
2. The page's own files: ``/assets/*``, cached for a year, and the files at the top of ``web/dist``
   except ``index.html``, the page that rule 4 answers with.
3. ``/?path=<folder>``, the old app's folder links, redirects to ``/<folder>/``.
4. The page itself answers ``/``, ``/docs``, any folder URL ending in ``/``, and ``<key>?view`` for a JSON key.
5. ``<key>?view`` for any other key redirects to ``<key>``, the download.
6. Any other path is a bucket key:

   a. a JSON file up to 64 MiB is sent from here, with an ETag the browser revalidates
   b. any other file redirects to a presigned S3 URL, and a HEAD request gets its headers instead
   c. a missing key that is a folder redirects to ``<key>/``
   d. any other missing key answers 404, with the page as the body

Run with ``gunicorn "server:create_app()"``.
"""

# The S3 types below exist only in the stub package mypy reads, so annotations must not be evaluated at runtime.
from __future__ import annotations

import os
from datetime import datetime
from http import HTTPStatus
from pathlib import Path
from typing import TYPE_CHECKING
from urllib.parse import quote

import boto3
from botocore.exceptions import ClientError
from flask import Flask, Response, redirect, request, send_from_directory
from werkzeug.http import http_date, unquote_etag
from werkzeug.wrappers import Response as BaseResponse

if TYPE_CHECKING:
    from mypy_boto3_s3.type_defs import HeadObjectOutputTypeDef

SITE_FOLDER = Path(__file__).parent / "web" / "dist"
BUCKET_NAME = os.environ.get("BUCKET_NAME", "kgx-translator-ingests")
PRESIGNED_URL_SECONDS = 3600
# Vite puts a hash of the content in every file name under assets/, so a cached copy never goes stale.
ASSET_CACHE_CONTROL = "public, max-age=31536000, immutable"
# The page and the bucket's JSON change with each pipeline run, so the browser checks with us every time.
NO_CACHE = "no-cache"
JSON_CONTENT_TYPE = "application/json"
FALLBACK_CONTENT_TYPE = "application/octet-stream"
STREAM_CHUNK_BYTES = 64 * 1024
# A bigger JSON file is a download like any other, so it cannot tie up the few threads that also answer /health.
# The largest folder index, of a folder with 110,242 files, is about 9 MB. web/src/config.ts hides View above this.
JSON_STREAM_LIMIT_BYTES = 64 * 1024 * 1024
# A HEAD response has no body, so botocore takes the error code from the HTTP status.
S3_NOT_FOUND = "404"


def is_json_key(key: str) -> bool:
    """Tell whether a bucket key names a JSON file, in any case.

    >>> is_json_key("releases/ctd/latest/graph-metadata.JSON")
    True
    >>> is_json_key("releases/ctd/latest/nodes.jsonl")
    False
    """
    return key.lower().endswith(".json")


def site_url(path: str) -> str:
    """Build the URL of a bucket path for a Location header, percent-encoding it but keeping its ``/``.

    Werkzeug leaves ``%`` and ``?`` alone in a Location header, so a key that holds them is encoded here.

    >>> site_url("releases/a b?/x%20y.json")
    '/releases/a%20b%3F/x%2520y.json'
    """
    return f"/{quote(path, safe='/')}"


def json_headers(etag: str, last_modified: datetime, content_length: int) -> dict[str, str]:
    """Build the headers of a JSON file from the bucket, which the browser revalidates on every use."""
    return {
        "Content-Type": JSON_CONTENT_TYPE,
        "ETag": etag,
        "Last-Modified": http_date(last_modified),
        "Content-Length": str(content_length),
        "Cache-Control": NO_CACHE,
    }


def create_app(site_folder: Path = SITE_FOLDER, bucket: str = BUCKET_NAME) -> Flask:
    """Build the app around a built page and an S3 bucket.

    :param site_folder: the built page, ``web/dist`` next to this file by default
    :param bucket: the bucket to serve, ``$BUCKET_NAME`` or ``kgx-translator-ingests`` by default
    :raises FileNotFoundError: when ``index.html`` is missing, so an image without the page never starts
    """
    # Flask reads a relative folder from its own root, not the working directory, so pin it down here.
    site_folder = site_folder.resolve()
    index_html = (site_folder / "index.html").read_bytes()
    top_files = {path.name for path in site_folder.iterdir() if path.is_file()} - {"index.html"}
    s3 = boto3.client("s3")
    # No static folder: every path the page does not own is a bucket key.
    app = Flask(__name__, static_folder=None)

    def page(status: HTTPStatus = HTTPStatus.OK) -> Response:
        """Answer with the page, which reads the URL itself and shows a folder, a JSON file or "Not found"."""
        return Response(index_html, status, mimetype="text/html", headers={"Cache-Control": NO_CACHE})

    def head(key: str) -> HeadObjectOutputTypeDef | None:
        """Read the metadata of a key, or None when S3 says it is missing. Any other S3 error propagates."""
        try:
            return s3.head_object(Bucket=bucket, Key=key)
        except ClientError as error:
            if error.response["Error"]["Code"] == S3_NOT_FOUND:
                return None
            raise

    # Rule 1. No S3 call, so a slow S3 never makes Kubernetes restart the pod. The body is the old app's, which
    # other teams' status checks record.
    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "healthy", "service": "kgx-storage"}

    # Rule 2, hashed files of the built page.
    @app.get("/assets/<path:name>")
    def asset(name: str) -> Response:
        response = send_from_directory(site_folder / "assets", name)
        response.headers["Cache-Control"] = ASSET_CACHE_CONTROL
        return response

    # Rules 3 and 4. Old Flask links put the folder in ?path=. Leading slashes are dropped, because a Location of
    # //evil.com/ sends the browser to another site.
    @app.get("/")
    def root() -> BaseResponse:
        folder = request.args.get("path", "").lstrip("/")
        if not folder:
            return page()
        return redirect(site_url(folder if folder.endswith("/") else f"{folder}/"), HTTPStatus.MOVED_PERMANENTLY)

    # Rule 4
    @app.get("/docs")
    def docs() -> Response:
        return page()

    @app.get("/<path:path>")
    def any_path(path: str) -> BaseResponse:
        if path in top_files:  # rule 2, the other top-level files of the built page
            return send_from_directory(site_folder, path)
        if path.endswith("/"):  # rule 4, a folder
            return page()
        if "view" in request.args:  # rule 4 for JSON, rule 5 for the rest
            return page() if is_json_key(path) else redirect(site_url(path), HTTPStatus.FOUND)
        return bucket_object(path)

    def bucket_object(key: str) -> BaseResponse:
        """Rule 6: answer a URL that names a bucket key."""
        meta = head(key)
        if meta is None:
            if head(f"_index/{key}/index.json") is not None:  # 6c, a folder typed without its /
                return redirect(site_url(f"{key}/"), HTTPStatus.FOUND)
            # 6d. The page as the body shows "Not found" in a browser, and the status makes curl -f fail.
            return page(HTTPStatus.NOT_FOUND)
        if is_json_key(key) and meta["ContentLength"] <= JSON_STREAM_LIMIT_BYTES:
            return json_file(key, meta)
        if request.method == "HEAD":  # 6b. Scripts poll Last-Modified this way, as they did with old Flask.
            return Response(
                headers={
                    "Last-Modified": http_date(meta["LastModified"]),
                    "Content-Length": str(meta["ContentLength"]),
                    "Content-Type": meta.get("ContentType", FALLBACK_CONTENT_TYPE),
                }
            )
        # 6b. The download goes straight to S3, so big files never pass through the pod.
        url = s3.generate_presigned_url(
            "get_object", Params={"Bucket": bucket, "Key": key}, ExpiresIn=PRESIGNED_URL_SECONDS
        )
        return redirect(url, HTTPStatus.FOUND)

    def json_file(key: str, meta: HeadObjectOutputTypeDef) -> Response:
        """Rule 6a: send a JSON file from this origin, or 304 when the browser's copy is current."""
        headers = json_headers(meta["ETag"], meta["LastModified"], meta["ContentLength"])
        # S3 quotes its ETag and Werkzeug parses If-None-Match into unquoted tags.
        etag, _ = unquote_etag(meta["ETag"])
        if request.if_none_match.contains_weak(etag):
            # Werkzeug drops Content-Type, Content-Length and Last-Modified from a 304 itself.
            return Response(status=HTTPStatus.NOT_MODIFIED, headers=headers)
        if request.method == "HEAD":
            return Response(headers=headers)
        found = s3.get_object(Bucket=bucket, Key=key)
        body = found["Body"]
        # Headers from this response, not the HEAD, so they match the body even if the file changed in between.
        response = Response(
            body.iter_chunks(STREAM_CHUNK_BYTES),
            headers=json_headers(found["ETag"], found["LastModified"], found["ContentLength"]),
        )
        response.call_on_close(body.close)
        return response

    return app
