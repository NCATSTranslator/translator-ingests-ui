/**
 * The folder index files the pipeline writes under _index/, one per folder of the bucket.
 *
 * translator-ingests writes them in src/translator_ingest/util/storage/bucket_index.py after every upload. The
 * bucket is private, so these files are the only way the page can know what a folder holds.
 */

/** The index shape this page reads. The pipeline raises it when the shape changes. */
const SUPPORTED_SCHEMA_VERSION = 1;

const INDEX_PREFIX = "_index/";
const INDEX_FILE_NAME = "index.json";

/** The status the server answers for a key the bucket does not have. Any other failure is an error. */
export const HTTP_NOT_FOUND = 404;

/**
 * A folder as the index of the folder above it lists it. Sizes are in bytes. A listed folder holds a file, so it
 * has a date.
 */
export interface IndexedFolder {
  name: string;
  size: number;
  file_count: number;
  modified: string;
}

/** A file as the index of its folder lists it. */
export interface IndexedFile {
  name: string;
  size: number;
  last_modified: string;
}

/**
 * One index.json. Dates are UTC timestamps like 2026-10-18T06:25:31Z, and "" is the bucket root. modified is null
 * only for the root of an empty bucket.
 */
export interface FolderIndex {
  schema_version: number;
  path: string;
  size: number;
  file_count: number;
  modified: string | null;
  folders: IndexedFolder[];
  files: IndexedFile[];
}

/** Return the URL of the index of a folder, where "" is the bucket root and other folders end with "/". */
export function indexUrl(folder: string): string {
  return keyUrl(`${INDEX_PREFIX}${folder}${INDEX_FILE_NAME}`);
}

/** Return the URL of an S3 key on this site, with every part of the key escaped for a URL. */
export function keyUrl(key: string): string {
  return `/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Load the index of a folder, or return null if the bucket has no such folder.
 *
 * Only 404 means the folder does not exist. The server answers 500 when S3 fails, for example when the pod may not
 * read the bucket, and that is shown as an error rather than as a missing folder.
 */
export async function fetchFolderIndex(folder: string, signal?: AbortSignal): Promise<FolderIndex | null> {
  const url = indexUrl(folder);
  const response = await fetch(url, { signal });
  if (response.status === HTTP_NOT_FOUND) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Could not load ${url}: HTTP ${response.status}`);
  }
  // A server that routes this URL wrong hands back the page itself, so say that rather than fail to parse HTML as JSON
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) {
    throw new Error(`${url} came back as ${contentType || "no content type"}, not as a JSON index`);
  }
  const index = (await response.json()) as FolderIndex;
  if (index.schema_version !== SUPPORTED_SCHEMA_VERSION) {
    throw new Error(
      `${url} has index schema version ${index.schema_version}, but this page reads version ${SUPPORTED_SCHEMA_VERSION}`,
    );
  }
  return index;
}
