import { describe, expect, it } from "vitest";

import { tokenizeJson } from "./jsonTokens";

describe("tokenizeJson", () => {
  const text = JSON.stringify(
    { release_version: "1.0.4", edges: 123, open: true, url: null, note: 'say "1 true"', ratio: -1.5e3 },
    null,
    2,
  );

  it("gives the text back exactly when joined", () => {
    expect(
      tokenizeJson(text)
        .map((token) => token.text)
        .join(""),
    ).toBe(text);
  });

  it("tells keys, strings and literals apart", () => {
    const kinds = tokenizeJson(text).filter((token) => token.kind !== "plain");
    expect(kinds).toEqual([
      { kind: "key", text: '"release_version"' },
      { kind: "string", text: '"1.0.4"' },
      { kind: "key", text: '"edges"' },
      { kind: "number", text: "123" },
      { kind: "key", text: '"open"' },
      { kind: "boolean", text: "true" },
      { kind: "key", text: '"url"' },
      { kind: "null", text: "null" },
      { kind: "key", text: '"note"' },
      // Numbers and literals inside a string stay part of the string, quotes escaped in it too
      { kind: "string", text: '"say \\"1 true\\""' },
      { kind: "key", text: '"ratio"' },
      { kind: "number", text: "-1500" },
    ]);
  });
});
