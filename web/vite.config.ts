import { existsSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { join, resolve } from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";

import { routeFor } from "./src/route";

// Where `npm run dev` and `npm run preview` get the bucket's files: a running server.py, the deployed one by default
const BUCKET_SITE = process.env.BUCKET_SITE ?? "https://kgx-storage.ci.transltr.io";

const PUBLIC_DIR = resolve(import.meta.dirname, "public");

/** Answer page URLs and the files of public/ here, and send every other URL, a bucket file, on to BUCKET_SITE. */
function bucketProxy(): ProxyOptions {
  return {
    target: BUCKET_SITE,
    changeOrigin: true,
    bypass(request: IncomingMessage) {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (routeFor(url.pathname, url.search).kind !== "notFound") {
        return "/index.html";
      }
      return existsSync(join(PUBLIC_DIR, url.pathname)) ? url.pathname : undefined;
    },
  };
}

export default defineConfig({
  plugins: [react()],
  // Vite's own files stay here in dev, and so do the built page's files in preview
  server: { proxy: { "^/(?!@|src/|node_modules/)": bucketProxy() } },
  preview: { proxy: { "^/(?!assets/)": bucketProxy() } },
});
