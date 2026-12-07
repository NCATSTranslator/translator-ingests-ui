"""Tests for the URL rules of server.py that need no S3: rules 1 to 5 of its docstring and the page's own files.

The bucket rules (6a to 6d) need a real bucket, so these tests leave them out.
"""

from pathlib import Path

import pytest
from flask.testing import FlaskClient

from server import create_app

INDEX_HTML = b"<!doctype html><title>KGX storage</title>"
ASSET = "assets/index-Ab12Cd34.js"
ASSET_BODY = b"console.log('page');"
FAVICON_BODY = b"favicon bytes"


@pytest.fixture(scope="module", name="site")
def site_fixture(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Build a small page folder: index.html, one hashed asset and one top-level file."""
    site = tmp_path_factory.mktemp("dist")
    (site / "assets").mkdir()
    (site / "index.html").write_bytes(INDEX_HTML)
    (site / ASSET).write_bytes(ASSET_BODY)
    (site / "favicon.png").write_bytes(FAVICON_BODY)
    return site


@pytest.fixture(scope="module", name="client")
def client_fixture(site: Path) -> FlaskClient:
    """Make a test client of an app around the small page. None of these tests reaches the bucket.

    Fake keys stop boto3 from looking for real credentials, which can mean a network call to the instance metadata
    service, when it builds the S3 client.
    """
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("AWS_ACCESS_KEY_ID", "not-a-real-key")
        patch.setenv("AWS_SECRET_ACCESS_KEY", "not-a-real-secret")
        return create_app(site, bucket="no-bucket-in-these-tests").test_client()


def test_app_needs_the_built_page(tmp_path: Path) -> None:
    """An image without index.html must not start."""
    with pytest.raises(FileNotFoundError):
        create_app(tmp_path)


def test_health(client: FlaskClient) -> None:
    """Rule 1."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json == {"status": "healthy", "service": "kgx-storage"}


@pytest.mark.parametrize(
    ("url", "status", "body", "cache_control"),
    [
        (f"/{ASSET}", 200, ASSET_BODY, "public, max-age=31536000, immutable"),
        ("/favicon.png", 200, FAVICON_BODY, None),
        ("/assets/index-Gone1234.js", 404, None, None),
    ],
)
def test_page_files(client: FlaskClient, url: str, status: int, body: bytes | None, cache_control: str | None) -> None:
    """Rule 2. Only the hashed assets get the year-long cache, and a missing one is a plain 404."""
    response = client.get(url)
    assert response.status_code == status
    if body is not None:
        assert response.data == body
    if cache_control is not None:
        assert response.headers["Cache-Control"] == cache_control


@pytest.mark.parametrize(
    ("query", "location"),
    [
        ("path=releases/ctd", "/releases/ctd/"),
        ("path=releases/ctd/", "/releases/ctd/"),
        ("path=releases/a%20b%3Fc", "/releases/a%20b%3Fc/"),
        # //evil.com/ would send the browser to another site
        ("path=//evil.com", "/evil.com/"),
    ],
)
def test_old_path_query_moves_to_the_folder(client: FlaskClient, query: str, location: str) -> None:
    """Rule 3."""
    response = client.get("/", query_string=query)
    assert response.status_code == 301
    assert response.headers["Location"] == location


@pytest.mark.parametrize(
    "url",
    [
        "/",
        "/?path=",
        "/?path=/",
        "/docs",
        "/releases/ctd/",
        "/releases/ctd/latest/graph-metadata.json?view",
        "/releases/ctd/latest/GRAPH-METADATA.JSON?view",
    ],
)
def test_page_urls(client: FlaskClient, url: str) -> None:
    """Rule 4. The page itself shows "Not found" when the folder or file does not exist."""
    response = client.get(url)
    assert response.status_code == 200
    assert response.data == INDEX_HTML
    assert response.headers["Cache-Control"] == "no-cache"


@pytest.mark.parametrize(
    ("path_info", "location"),
    [
        ("/releases/ctd/latest/nodes.jsonl", "/releases/ctd/latest/nodes.jsonl"),
        ("/releases/a b/c%d.tsv", "/releases/a%20b/c%25d.tsv"),
        # A path that starts with // must not become a Location that names another host
        ("//evil.com/x.tsv", "/evil.com/x.tsv"),
    ],
)
def test_view_of_other_files_redirects_to_the_file(client: FlaskClient, path_info: str, location: str) -> None:
    """Rule 5. PATH_INFO is set directly because gunicorn hands it over already %-decoded."""
    response = client.get("/", query_string="view", environ_overrides={"PATH_INFO": path_info})
    assert response.status_code == 302
    assert response.headers["Location"] == location
