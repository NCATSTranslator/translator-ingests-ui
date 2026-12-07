import { HTTP_NOT_FOUND, keyUrl } from "../bucketIndex";
import { formatDate, formatSize } from "../format";
import { indentJson } from "../jsonFormat";
import { tokenizeJson } from "../jsonTokens";
import { Link } from "../navigation";
import { useAsync } from "../useAsync";
import { useCopy } from "../useCopy";
import { BucketPath, ErrorMessage, Layout, StatusMessage } from "./Layout";
import { NotFound } from "./NotFound";

// Coloring a large file means hundreds of thousands of elements, which freezes the browser, so it shows plain
const HIGHLIGHT_LIMIT_CHARACTERS = 1_000_000;

/** A JSON file of the bucket, indented for reading. modified is a UTC timestamp like 2026-10-18T06:25:31Z. */
interface ViewedFile {
  text: string;
  size: number;
  modified: string | null;
}

/** Load a JSON file of the bucket, or null when the bucket does not have it. */
async function fetchJsonFile(url: string, signal: AbortSignal): Promise<ViewedFile | null> {
  // The server sends a JSON file over JSON_VIEW_LIMIT_BYTES to S3 instead of answering it, and the page cannot read
  // from S3, so a redirect means the file is too large to show here.
  const response = await fetch(url, { signal, redirect: "manual" });
  if (response.type === "opaqueredirect") {
    throw new Error(`${url} is too large to show here. Use Download File.`);
  }
  if (response.status === HTTP_NOT_FOUND) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Could not load ${url}: HTTP ${response.status}`);
  }
  // The size is counted from the body, because a proxy that compresses the response changes its Content-Length
  const body = await response.arrayBuffer();
  const lastModified = response.headers.get("last-modified");
  return {
    text: formatJson(new TextDecoder().decode(body)),
    size: body.byteLength,
    modified: lastModified === null ? null : new Date(lastModified).toISOString(),
  };
}

/** Indent JSON for reading. A file that is not valid JSON is shown as it is. */
function formatJson(text: string): string {
  try {
    // Parsed only to check the text is JSON. indentJson lays it out without changing any value.
    JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return text;
    }
    throw error;
  }
  return indentJson(text);
}

/** The page that shows a JSON file of the bucket, at the file's URL with ?view. */
export function JsonViewer({ fileKey }: { fileKey: string }) {
  const folder = fileKey.slice(0, fileKey.lastIndexOf("/") + 1);
  const name = fileKey.slice(folder.length);
  const url = keyUrl(fileKey);
  const content = useAsync((signal) => fetchJsonFile(url, signal), fileKey);

  if (content.status === "done" && content.value === null) {
    return <NotFound path={fileKey} />;
  }
  const file = content.status === "done" ? content.value : null;

  return (
    <Layout title={name} subtitle={<BucketPath folder={folder} />}>
      <div className="toolbar">
        <Link href={keyUrl(folder)} className="btn">
          <span>&#8592;</span> Back to Folder
        </Link>
        <a href={url} className="btn btn-primary" download>
          <span>&#8595;</span> Download File
        </a>
        {file !== null && (
          <>
            <CopyButton text={file.text} />
            <div className="file-info">
              <span>
                <strong>Size:</strong> {formatSize(file.size)}
              </span>
              {file.modified !== null && (
                <span>
                  <strong>Modified:</strong> {formatDate(file.modified)}
                </span>
              )}
            </div>
          </>
        )}
      </div>
      {content.status === "loading" && <StatusMessage>Loading {name}</StatusMessage>}
      {content.status === "failed" && <ErrorMessage>{content.message}</ErrorMessage>}
      {file !== null && (
        <div className="viewer-container">
          <div className="viewer-header">{name}</div>
          <pre className="json-content">
            <JsonCode text={file.text} />
          </pre>
        </div>
      )}
    </Layout>
  );
}

function JsonCode({ text }: { text: string }) {
  if (text.length > HIGHLIGHT_LIMIT_CHARACTERS) {
    return <code>{text}</code>;
  }
  return (
    <code>
      {tokenizeJson(text).map((token, position) =>
        token.kind === "plain" ? (
          token.text
        ) : (
          // The tokens of one text never change order, so their position is a stable key
          <span key={position} className={`json-${token.kind}`}>
            {token.text}
          </span>
        ),
      )}
    </code>
  );
}

function CopyButton({ text }: { text: string }) {
  const { copy, copied } = useCopy(text);
  return (
    <button type="button" className={copied ? "btn btn-copied" : "btn"} onClick={copy}>
      {copied ? "Copied" : "Copy JSON"}
    </button>
  );
}
