/** The bucket the site shows, set with VITE_BUCKET_NAME when building for another bucket. */
export const BUCKET_NAME: string = import.meta.env.VITE_BUCKET_NAME ?? "kgx-translator-ingests";

export const SOURCE_CODE_URL = "https://github.com/NCATSTranslator/translator-ingests-ui";

/**
 * The largest JSON file the viewer opens. server.py streams JSON files up to this size (JSON_STREAM_LIMIT_BYTES) and
 * sends bigger ones to S3 like any other download, where the page cannot read them.
 */
export const JSON_VIEW_LIMIT_BYTES = 64 * 1024 * 1024;

/** The merged graph with restricted-license sources, and the one without them that may be shared. */
export const INTERNAL_GRAPH_FOLDER = "releases/translator_kg/";
export const OPEN_GRAPH_FOLDER = "releases/translator_kg_open/";
