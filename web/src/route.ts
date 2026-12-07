/**
 * What each URL that reaches this page shows. The server answers the other URLs of the site itself: it sends files
 * and redirects old links, so a URL that reaches the page and matches nothing below names nothing in the bucket.
 *
 *   /                                        the bucket root
 *   /releases/translator_kg/                 a folder, which always ends with "/"
 *   /releases/.../graph-metadata.json?view   the JSON viewer for that file
 *   /docs                                    the documentation
 */

export type Route =
  | { kind: "folder"; folder: string }
  | { kind: "json"; key: string }
  | { kind: "docs" }
  | { kind: "notFound"; path: string };

export const DOCS_PATH = "docs";

/** Return the folder above a folder, or null for the bucket root. */
export function parentFolder(folder: string): string | null {
  if (folder === "") {
    return null;
  }
  const trimmed = folder.slice(0, -1);
  const slash = trimmed.lastIndexOf("/");
  return slash === -1 ? "" : trimmed.slice(0, slash + 1);
}

/** Return each folder on the way from the bucket root to a folder, with its name. */
export function breadcrumbs(folder: string): { name: string; folder: string }[] {
  const names = folder.split("/").filter((name) => name !== "");
  return names.map((name, depth) => ({ name, folder: `${names.slice(0, depth + 1).join("/")}/` }));
}

/** Return the S3 key a URL path names, or null if the path holds a broken %-escape like a lone "%". */
export function decodePath(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname.slice(1));
  } catch (error) {
    if (error instanceof URIError) {
      return null;
    }
    throw error;
  }
}

/** Work out what a URL shows from its path and query string. */
export function routeFor(pathname: string, search: string): Route {
  const path = decodePath(pathname);
  // A key starting with "/", from a path like /%2Fevil.com/x.json, would make keyUrl give //evil.com/x.json, which
  // is another site. The bucket holds no such key.
  if (path === null || path.startsWith("/")) {
    return { kind: "notFound", path: pathname.slice(1) };
  }
  if (path === DOCS_PATH) {
    return { kind: "docs" };
  }
  if (path === "" || path.endsWith("/")) {
    return { kind: "folder", folder: path };
  }
  if (new URLSearchParams(search).has("view") && path.toLowerCase().endsWith(".json")) {
    return { kind: "json", key: path };
  }
  return { kind: "notFound", path };
}
