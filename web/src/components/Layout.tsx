import { useEffect, type ReactNode } from "react";

import { BUCKET_NAME, SOURCE_CODE_URL } from "../config";
import { keyUrl } from "../bucketIndex";
import { Link } from "../navigation";
import { breadcrumbs, DOCS_PATH } from "../route";

const DOCS_URL = `/${DOCS_PATH}`;

/** The header, content and footer every page of the site shares. */
export function Layout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} - Translator Ingests`;
  }, [title]);

  return (
    <>
      <header className="header">
        <div className="header-content">
          <div>
            <h1>KGX STORAGE</h1>
            <div className="path">{subtitle}</div>
          </div>
          <Link href={DOCS_URL} className="header-button">
            Documentation
          </Link>
        </div>
      </header>
      <main className="container">{children}</main>
      <footer>
        <div className="footer-content">
          <div className="footer-banner">
            <img src="/ncats-banner.png" alt="NCATS Translator" />
          </div>
          <div className="footer-info">
            <h3>KGX Storage Component</h3>
            <p>
              This interface provides access to KGX (Knowledge Graph Exchange) format outputs stored in the S3 bucket
              for the NCATS Biomedical Data Translator project. Browse and download knowledge graph data files
              including nodes, edges, and metadata from various biomedical data sources processed through the
              Translator Ingests pipeline.
            </p>
            <div className="footer-links">
              <Link href={DOCS_URL}>File Access Documentation</Link>
              {" • "}
              <a href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">
                View Source Code on GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}

/** The bucket path of a folder, with a link to every folder on the way. */
export function BucketPath({ folder }: { folder: string }) {
  return (
    <>
      <Link href="/">s3://{BUCKET_NAME}</Link>
      {breadcrumbs(folder).map((crumb) => (
        <span key={crumb.folder}>
          /<Link href={keyUrl(crumb.folder)}>{crumb.name}</Link>
        </span>
      ))}
    </>
  );
}

/** A message in place of the content, for a page that is loading or has nothing to show. Screen readers read it. */
export function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <div className="status-message" role="status">
      {children}
    </div>
  );
}

/** A message in place of the content, for a page that could not load. Screen readers read it at once. */
export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <div className="status-message" role="alert">
      {children}
    </div>
  );
}
