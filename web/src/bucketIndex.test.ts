import { describe, expect, it } from "vitest";

import { indexUrl, keyUrl } from "./bucketIndex";

describe("indexUrl", () => {
  // The keys bucket_index.py of translator-ingests writes
  it.each([
    ["releases/translator_kg/", "/_index/releases/translator_kg/index.json"],
    ["", "/_index/index.json"],
  ])("of %j is %s", (folder, url) => {
    expect(indexUrl(folder)).toBe(url);
  });
});

describe("keyUrl", () => {
  it("escapes each part of a key but keeps the slashes", () => {
    expect(keyUrl("data/my source/a#b.json")).toBe("/data/my%20source/a%23b.json");
  });

  it("keeps the trailing slash of a folder", () => {
    expect(keyUrl("releases/ctd/")).toBe("/releases/ctd/");
  });
});
