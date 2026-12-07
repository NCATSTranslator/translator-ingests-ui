import { DocsPage } from "./components/DocsPage";
import { FolderPage } from "./components/FolderPage";
import { JsonViewer } from "./components/JsonViewer";
import { NotFound } from "./components/NotFound";
import { useLocation } from "./navigation";
import { routeFor } from "./route";

/** Show the page the URL names. */
export function App() {
  const location = useLocation();
  const route = routeFor(location.pathname, location.search);
  switch (route.kind) {
    case "folder":
      return <FolderPage key={route.folder} folder={route.folder} />;
    case "json":
      return <JsonViewer key={route.key} fileKey={route.key} />;
    case "docs":
      return <DocsPage />;
    case "notFound":
      return <NotFound path={route.path} />;
  }
}
