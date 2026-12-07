import { describe, expect, it } from "vitest";

import { breadcrumbs, parentFolder, routeFor } from "./route";

describe("routeFor", () => {
  it.each([
    ["/", "", { kind: "folder", folder: "" }],
    ["/data/my%20source/", "", { kind: "folder", folder: "data/my source/" }],
    ["/releases/ctd/latest/GRAPH.JSON", "?view", { kind: "json", key: "releases/ctd/latest/GRAPH.JSON" }],
    ["/docs", "", { kind: "docs" }],
    // The server redirects a folder typed without its "/", so one that reaches the page is no folder
    ["/releases/translator_kg", "", { kind: "notFound", path: "releases/translator_kg" }],
    // The server redirects ?view on anything but a JSON file to the file itself
    ["/releases/translator_kg/latest/translator_kg.tar.zst", "?view", { kind: "notFound", path: "releases/translator_kg/latest/translator_kg.tar.zst" }],
    // A broken %-escape names nothing, and must not crash the page
    ["/data/100%/", "", { kind: "notFound", path: "data/100%/" }],
    // The viewer would fetch //evil.com/x.json, a URL of another site
    ["/%2Fevil.com/x.json", "?view", { kind: "notFound", path: "%2Fevil.com/x.json" }],
  ])("%s%s", (pathname, search, route) => {
    expect(routeFor(pathname, search)).toEqual(route);
  });
});

describe("parentFolder", () => {
  it.each([
    ["releases/translator_kg/1.0.4/", "releases/translator_kg/"],
    ["releases/", ""],
    ["", null],
  ])("of %j is %j", (folder, parent) => {
    expect(parentFolder(folder)).toBe(parent);
  });
});

describe("breadcrumbs", () => {
  it("names every folder from the top", () => {
    expect(breadcrumbs("releases/ctd/1.0.0/")).toEqual([
      { name: "releases", folder: "releases/" },
      { name: "ctd", folder: "releases/ctd/" },
      { name: "1.0.0", folder: "releases/ctd/1.0.0/" },
    ]);
  });

  it("is empty for the bucket root", () => {
    expect(breadcrumbs("")).toEqual([]);
  });
});
