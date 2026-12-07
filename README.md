# KGX Storage

A website for browsing and downloading the KGX (Knowledge Graph Exchange) files in the S3 bucket
`kgx-translator-ingests`. Anyone can use it, no AWS login needed.

Live site: https://kgx-storage.ci.transltr.io

The data is built by the [translator-ingests](https://github.com/NCATSTranslator/translator-ingests) pipeline. This
repo is only the website.

## What the site does

- Browse folders like a file manager. URLs are paths, for example `/releases/alliance/latest/`.
- Download files. Every file except JSON up to 64 MiB goes through a temporary S3 link that lasts 1 hour, so big
  files never pass through the server.
- Show a JSON file formatted in the browser: add `?view` to its URL.
- A docs page at `/docs` with commands for curl, wget and the AWS CLI, and how to extract `.tar.zst` archives.

Download with curl like this:

```bash
curl -fL -O "https://kgx-storage.ci.transltr.io/releases/alliance/latest/alliance.tar.zst"
```

`-L` follows the redirect to S3. `-f` makes curl fail on an error instead of saving the error page as the file.
wget follows redirects by default.

## How it works

The bucket is private, so a browser cannot list it. After each upload, the translator-ingests pipeline writes one
index file per folder under `_index/` in the bucket (`src/translator_ingest/util/storage/bucket_index.py` there):

```
releases/translator_kg/   ->   _index/releases/translator_kg/index.json
the bucket root           ->   _index/index.json
```

The page in `web/` is a React app. It loads the index of the folder it shows and draws the listing itself.

`server.py` is a small Flask app that runs in the same Docker image, behind gunicorn. It:

1. Answers page URLs (`/`, `/docs`, any folder URL ending in `/`, and `<file>.json?view`) with the built page.
2. Streams JSON files up to 64 MiB from the bucket, the `_index/` files included, as `application/json`.
3. Redirects every other file to a presigned S3 URL.
4. Keeps old links working: `/?path=<folder>` and a folder typed without its `/` redirect to the folder URL.

A missing file answers 404 with the page as the body, so a browser shows "Not found" and `curl -f` fails.
`/health` answers without calling S3.

| Path | What it is |
|------|------------|
| `web/` | The React page. `web/README.md` covers it. |
| `server.py` | The Flask server. |
| `requirements.txt` | The server's Python dependencies, pinned. |
| `Dockerfile` | Builds the page, runs its tests, and puts it in one image with the server. |
| `Jenkinsfile` | The ITRB job that builds and deploys the image. |

## Run the page locally

Needs a Node version that `engines` in `web/package.json` allows. The image builds with Node 22.23.5. No AWS needed:
the dev server answers bucket URLs from `web/dev-data/`, a small sample bucket.

```bash
cd web
npm install
npm run dev
```

Open the URL it prints. `npm test` runs the page's tests.

## Run the server image locally

This is the same image the cluster runs. From the repo root:

```bash
docker build -t kgx-storage .
```

The build runs the page's tests and stops if one fails.

The server reads the bucket with your AWS credentials, so they need the permissions in [IAM](#iam). Export them
into your shell and pass them to the container:

```bash
eval "$(aws configure export-credentials --format env)"
docker run --rm -p 5001:5000 \
  -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_SESSION_TOKEN \
  kgx-storage
```

Add `--profile <name>` to the `aws` command to use a named profile. Then open http://localhost:5001/. The example
maps port 5001 because macOS AirPlay Receiver takes port 5000.

Without credentials, `/health` and the page itself still answer, but every request for a bucket file fails.

Settings, all environment variables:

| Variable | Default | What it sets |
|----------|---------|--------------|
| `BUCKET_NAME` | `kgx-translator-ingests` | The bucket the server reads. |
| `PORT` | `5000` | The port gunicorn listens on. |
| `GUNICORN_WORKERS` | `4` | Worker processes. |
| `GUNICORN_THREADS` | `2` | Threads per worker. |
| `GUNICORN_TIMEOUT` | `120` | Seconds before gunicorn restarts a silent worker. |

## Deploy

ITRB owns the Jenkins job, the cluster and the Helm values. The job polls `main` every 5 minutes. On a new commit it
runs the `Jenkinsfile`: it builds the image with `docker build .`, pushes it to the ECR repository `kgx-storage`, and
deploys it to the namespace `kgx-storage` on the EKS cluster `translator-eks-ci-blue-cluster` with ITRB's values
file `values-kgx-storage-ci.yaml`.

### Switching from the old Flask app

The page reads `_index/`, so the index files must be in the bucket before the new site goes live. Without them,
every folder shows "Not found". The order:

1. ITRB does two things: repoints the kgx-storage Jenkins job to `NCATSTranslator/translator-ingests-ui` `main`,
   and makes sure the translator-ingests build node can write and delete under `_index/*` in the bucket. It
   already uploads to the bucket, so it may have that access now. Expect the job to deploy `main` on its first poll
   after the repoint, and until step 4 that is the old Flask app of this repo. ITRB should also check that their
   values file and `ops/kgx-storage` do not override the container command (the old one ran `web_server:app`) or
   run `compute_metrics.py`, because the new image has neither.
2. Merge the translator-ingests change, then write `_index/` once instead of waiting for the next scheduled
   pipeline run: run the pipeline job, or `S3_BUCKET_NAME=kgx-translator-ingests make bucket-index` with write
   access. After that, the Jenkins stage `Publish Bucket Index` keeps it current.
3. Check that the root index is there. The old app already serves it:

   ```bash
   curl -fsS https://kgx-storage.ci.transltr.io/_index/index.json
   ```

4. Merge this repo. The job picks up `main` within 5 minutes and deploys it.

## IAM

The pod's IAM role needs read access to the bucket, the same as the old app had:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::kgx-translator-ingests",
        "arn:aws:s3:::kgx-translator-ingests/*"
      ]
    }
  ]
}
```

- `s3:GetObject` on the objects: stream JSON files and sign download links.
- `s3:ListBucket` on the bucket: without it, S3 answers 403 instead of 404 for a missing file, and the server
  cannot tell a missing file from an error.

No write actions. The server never stores AWS keys: credentials come from the pod's IAM role.

## Related repos

- [translator-ingests](https://github.com/NCATSTranslator/translator-ingests): the pipeline that builds the data,
  uploads it to the bucket and writes `_index/`.
- translator-ops (ITRB): the deploy scripts the `Jenkinsfile` runs, under `ops/kgx-storage/`.

## License

Part of the NCATS Biomedical Data Translator project.
