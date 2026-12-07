# KGX Storage web page

The React page of the KGX Storage site. `npm run build` writes it to `dist/`, and `server.py` serves it. The
[README](../README.md) at the root of this repository says how the server answers URLs and how the site is deployed.

## How it works

The bucket is private, so a browser cannot list it. After every upload, the translator-ingests pipeline writes one
small index file per folder under `_index/` in the bucket
(`src/translator_ingest/util/storage/bucket_index.py` in translator-ingests):

```
releases/translator_kg/   ->   _index/releases/translator_kg/index.json
the bucket root           ->   _index/index.json
```

The page loads the index of the folder it shows, and the JSON file it shows in the viewer, from the server. The
server answers every redirect, so the page only tells a folder, the JSON viewer and the documentation apart, and
shows "Not found" for any other URL (`src/route.ts`).

## Develop

Needs Node 22.12 or later.

```bash
npm install
npm run dev
```

The dev server answers page URLs itself and sends every other URL, a bucket file, to the deployed site, so the page
shows the real bucket without AWS keys. `npm run preview` does the same for the built site. To use another running
`server.py`, such as the image from the root README, set `BUCKET_SITE`:

```bash
BUCKET_SITE=http://localhost:5000 npm run dev
```

```bash
npm test
npm run typecheck
npm run build
```

Set `VITE_BUCKET_NAME` when building for a bucket other than `kgx-translator-ingests`. It is only used in the text
of the page.
