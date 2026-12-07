import { BUCKET_NAME } from "../config";
import { useCopy } from "../useCopy";
import { Layout } from "./Layout";

/** A shell command that copies itself when clicked. */
function Command({ children }: { children: string }) {
  const { copy, copied } = useCopy(children);
  return (
    <button type="button" className={copied ? "cmd-block copied" : "cmd-block"} onClick={copy}>
      {children}
    </button>
  );
}

/** How to download files of the bucket, over HTTPS or with the AWS CLI. */
export function DocsPage() {
  const site = window.location.origin;
  return (
    <Layout title="Documentation" subtitle="File access documentation">
      <div className="docs">
        <p className="intro">
          Download knowledge graph files via HTTPS (no authentication) or S3 (requires AWS credentials with bucket read
          access).
        </p>

        <h2>URL behavior</h2>
        <p>
          File URLs use the path to the file, like <code>{site}/releases/alliance/latest/graph-metadata.json</code>.
          Requesting that URL returns the file.
        </p>
        <p>
          For JSON files, adding <code>?view</code> to the same URL, like <code>.../graph-metadata.json?view</code>,
          opens the viewer in the browser instead of the raw JSON.
        </p>
        <p>
          Folder URLs end with a slash, like <code>.../latest/</code>. A folder URL typed without its slash redirects
          to the folder.
        </p>

        <h2>Folder listings for scripts</h2>
        <p>
          Every folder has a JSON listing of its folders and files, with sizes in bytes and UTC dates, at{" "}
          <code>/_index/</code> followed by the folder path and <code>index.json</code>.
        </p>
        <div className="cmd-label">List the releases of a source</div>
        <Command>{`curl -fsS "${site}/_index/releases/alliance/index.json"`}</Command>
        <div className="cmd-label">The top of the bucket</div>
        <Command>{`curl -fsS "${site}/_index/index.json"`}</Command>

        <h2>HTTPS Download</h2>
        <div className="cmd-label">Single File</div>
        <Command>{`curl -fL -O "${site}/releases/go_cam/latest/go_cam.tar.zst"`}</Command>
        <p className="note">Replace go_cam with your source name</p>
        <div className="cmd-label">With wget</div>
        <Command>{`wget "${site}/releases/alliance/latest/alliance.tar.zst"`}</Command>

        <h2>Understanding curl Flags</h2>
        <ul className="flags">
          <li>
            <strong>
              <code>-f</code> (Fail on errors):
            </strong>{" "}
            Returns a non-zero exit code when the server responds with an HTTP error such as 404. Without this flag,
            curl saves the error page as if it were the file, which can corrupt your dataset.
          </li>
          <li>
            <strong>
              <code>-L</code> (Follow redirects):
            </strong>{" "}
            Follows redirects. A file other than JSON downloads through a redirect to a temporary S3 link, and without
            this flag curl saves the redirect response instead of the file.
          </li>
          <li>
            <strong>
              <code>-O</code> (Save with remote filename):
            </strong>{" "}
            Saves the file using the same name as on the server.
          </li>
        </ul>

        <h2>S3 Download</h2>
        <p className="note">
          Requires AWS CLI and credentials with read access to <code>s3://{BUCKET_NAME}/</code>. Prefer the HTTPS
          commands above if you do not have AWS access.
        </p>
        <div className="cmd-label">Single File</div>
        <Command>{`aws s3 cp s3://${BUCKET_NAME}/releases/go_cam/latest/go_cam.tar.zst .`}</Command>
        <div className="cmd-label">Entire Directory (Recursively)</div>
        <Command>{`aws s3 sync s3://${BUCKET_NAME}/releases/alliance/latest/ ./alliance/`}</Command>
        <div className="cmd-label">List Available Files</div>
        <Command>{`aws s3 ls s3://${BUCKET_NAME}/releases/`}</Command>

        <h2>Common Paths</h2>
        <div className="cmd-label">Latest Release</div>
        <span className="path">{"releases/{source}/latest/{source}.tar.zst"}</span>
        <div className="cmd-label">Metadata</div>
        <span className="path">{"releases/{source}/latest/graph-metadata.json"}</span>
        <span className="path">{"data/{source}/latest-build.json"}</span>

        <h2>Extract Archives</h2>
        <div className="cmd-label">Install zstd</div>
        <Command>brew install zstd</Command>
        <p className="note">macOS</p>
        <Command>sudo apt install zstd</Command>
        <p className="note">Ubuntu/Debian</p>
        <div className="cmd-label">Extract .tar.zst</div>
        <Command>tar --use-compress-program=zstd -xvf go_cam.tar.zst</Command>
      </div>
    </Layout>
  );
}
