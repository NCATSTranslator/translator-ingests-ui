import { useState } from "react";

import { INTERNAL_GRAPH_FOLDER, JSON_VIEW_LIMIT_BYTES, OPEN_GRAPH_FOLDER } from "../config";
import { fetchFolderIndex, keyUrl, type FolderIndex, type IndexedFile } from "../bucketIndex";
import { formatDate, formatSize } from "../format";
import { Link } from "../navigation";
import { parentFolder } from "../route";
import { useAsync } from "../useAsync";
import { BucketPath, ErrorMessage, Layout, StatusMessage } from "./Layout";
import { NotFound } from "./NotFound";

// How many file rows are drawn at first, and added per click. One source_data folder of pathbank holds 110,242
// files, and drawing a row for each at once freezes the browser.
const FILE_ROWS_PER_STEP = 1000;

/** The page of one folder: its folders and files, from the folder's index. */
export function FolderPage({ folder }: { folder: string }) {
  const index = useAsync((signal) => fetchFolderIndex(folder, signal), folder);

  if (index.status === "done" && index.value === null) {
    return <NotFound path={folder} />;
  }
  return (
    <Layout title={folder || "/"} subtitle={<BucketPath folder={folder} />}>
      {index.status === "loading" && <StatusMessage>Loading folder</StatusMessage>}
      {index.status === "failed" && <ErrorMessage>{index.message}</ErrorMessage>}
      {index.status === "done" && index.value !== null && <FolderListing index={index.value} />}
    </Layout>
  );
}

function FolderListing({ index }: { index: FolderIndex }) {
  const parent = parentFolder(index.path);
  return (
    <>
      <div className="toolbar">
        {parent !== null && (
          <Link href={keyUrl(parent)} className="back-btn">
            <span>&#8592;</span> Back
          </Link>
        )}
        <div className="stats-bar">
          <span>{index.folders.length} folders</span>
          <span>{index.files.length} files</span>
          <span>{formatSize(index.size)} total</span>
        </div>
      </div>

      {index.path.startsWith(INTERNAL_GRAPH_FOLDER) && (
        <div className="info-banner">
          <strong>Internal use only.</strong> This merged knowledge graph is for NCATS Translator internal use and
          must not be distributed. To download the publicly shareable merged graph, visit{" "}
          <Link href={keyUrl(OPEN_GRAPH_FOLDER)}>translator_kg_open</Link>.
        </div>
      )}

      <div className="tree">
        <div className="tree-header">
          <span>Name</span>
          <span>Size</span>
          <span>Items</span>
          <span>Modified</span>
        </div>

        {index.folders.length > 0 && <div className="section-label">Folders</div>}
        {index.folders.map((folder) => (
          <Link key={folder.name} href={keyUrl(`${index.path}${folder.name}/`)} className="tree-item">
            <span className="tree-name">
              <span className="tree-icon folder">&#128193;</span>
              {folder.name}
            </span>
            <span className="tree-size">{formatSize(folder.size)}</span>
            <span className="tree-count">{folder.file_count} files</span>
            <span className="tree-date">{formatDate(folder.modified)}</span>
          </Link>
        ))}

        {index.files.length > 0 && <div className="section-label">Files</div>}
        <FileRows folder={index.path} files={index.files} />
      </div>
    </>
  );
}

/** The files of a folder, drawn FILE_ROWS_PER_STEP at a time so a folder with many files stays usable. */
function FileRows({ folder, files }: { folder: string; files: IndexedFile[] }) {
  const [shown, setShown] = useState(FILE_ROWS_PER_STEP);
  const hidden = files.length - shown;
  return (
    <>
      {files.slice(0, shown).map((file) => {
        const url = keyUrl(`${folder}${file.name}`);
        return (
          <div key={file.name} className="tree-item">
            <span className="tree-name">
              <a href={url} className="tree-name-link">
                <span className="tree-icon file">&#128196;</span>
                {file.name}
              </a>
              {file.name.toLowerCase().endsWith(".json") && file.size <= JSON_VIEW_LIMIT_BYTES && (
                <Link href={`${url}?view`} className="tree-action">
                  View
                </Link>
              )}
            </span>
            <span className="tree-size">{formatSize(file.size)}</span>
            <span className="tree-count">-</span>
            <span className="tree-date">{formatDate(file.last_modified)}</span>
          </div>
        );
      })}
      {hidden > 0 && (
        <div className="more-rows">
          <span>
            Showing {shown.toLocaleString("en-US")} of {files.length.toLocaleString("en-US")} files
          </span>
          <button type="button" className="btn" onClick={() => setShown(shown + FILE_ROWS_PER_STEP)}>
            Show {Math.min(hidden, FILE_ROWS_PER_STEP).toLocaleString("en-US")} more
          </button>
        </div>
      )}
    </>
  );
}
