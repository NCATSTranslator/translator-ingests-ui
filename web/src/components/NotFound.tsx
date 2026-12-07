import { Link } from "../navigation";
import { Layout, StatusMessage } from "./Layout";

/** The page for a path the bucket does not have. */
export function NotFound({ path }: { path: string }) {
  return (
    <Layout title="Not found" subtitle={path}>
      <StatusMessage>
        <p>
          The bucket has no file or folder at <code>{path || "/"}</code>.
        </p>
        <p>
          <Link href="/">Browse the bucket from the top</Link>
        </p>
      </StatusMessage>
    </Layout>
  );
}
