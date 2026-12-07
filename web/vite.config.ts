import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, resolve, sep } from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import { decodePath } from "./src/route";

// Sample bucket content for working on the page without AWS, written by bucket_index.py of translator-ingests
const DEV_DATA_DIR = resolve(import.meta.dirname, "dev-data");

const HTTP_NOT_FOUND = 404;

/**
 * Tell whether a key is under one of the names at the top of dev-data, so Vite's own paths like /src/ stay Vite's.
 * dev-data is read per request, not when this config loads, because `npm test` and `npm run build` load the config
 * too and the Docker build leaves dev-data out.
 */
function isBucketKey(key: string): boolean {
  return readdirSync(DEV_DATA_DIR).includes(key.split("/")[0] ?? "");
}

/**
 * Answer a request for a bucket file from dev-data/, in place of server.py and S3.
 *
 * It only serves files. Redirects, like the one for a folder typed without its "/", are server.py's job and are not
 * copied here, so locally such a URL shows "Not found". Every other URL goes on to Vite, which answers it with the
 * page, except a missing file that a script asks for: that gets 404, which the page reads as "no such folder".
 */
function serveSampleFile(request: IncomingMessage, response: ServerResponse, next: () => void): void {
  const url = new URL(request.url ?? "/", "http://localhost");
  const key = decodePath(url.pathname);
  // A folder and the JSON viewer are pages
  if (key === null || key.endsWith("/") || url.searchParams.has("view") || !isBucketKey(key)) {
    next();
    return;
  }
  const file = join(DEV_DATA_DIR, key);
  // A key with ".." in it must not reach files outside dev-data
  if (file.startsWith(DEV_DATA_DIR + sep) && existsSync(file) && statSync(file).isFile()) {
    const isJson = key.toLowerCase().endsWith(".json");
    response.setHeader("Content-Type", isJson ? "application/json" : "application/octet-stream");
    // The same caching headers as server.py, so the viewer shows a date and an edited sample file is never stale
    response.setHeader("Last-Modified", statSync(file).mtime.toUTCString());
    response.setHeader("Cache-Control", "no-cache");
    createReadStream(file).pipe(response);
    return;
  }
  if (request.headers.accept?.includes("text/html")) {
    next();
    return;
  }
  response.statusCode = HTTP_NOT_FOUND;
  response.end();
}

/** Serve dev-data/ as the bucket, so `npm run dev` and `npm run preview` run the page without AWS. */
function sampleBucket(): Plugin {
  return {
    name: "sample-bucket",
    configureServer(server) {
      server.middlewares.use(serveSampleFile);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveSampleFile);
    },
  };
}

export default defineConfig({
  plugins: [react(), sampleBucket()],
});
