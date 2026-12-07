import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";

/** The part of the URL that decides what the page shows. */
export interface PageLocation {
  pathname: string;
  search: string;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/** Show another URL of the site without loading the page again. */
function navigate(url: string): void {
  window.history.pushState(null, "", url);
  window.scrollTo(0, 0);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Return the current location, and follow it as the user moves through the site or the history. */
export function useLocation(): PageLocation {
  // The URL string is only the snapshot that tells React the location changed, since a string compares by value
  useSyncExternalStore(subscribe, currentUrl);
  return { pathname: window.location.pathname, search: window.location.search };
}

/**
 * A link to a page of this site. A plain click moves without loading the page again. A click with a modifier key
 * or another mouse button keeps its usual meaning, like opening the link in a new tab.
 */
export function Link({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    navigate(href);
  };
  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}
