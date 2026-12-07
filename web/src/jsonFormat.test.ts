import { describe, expect, it } from "vitest";

import { indentJson } from "./jsonFormat";

describe("indentJson", () => {
  it("lays JSON out like JSON.stringify with an indent of 2", () => {
    const value = {
      id: "infores:translator_kg",
      hasResource: [{ id: "infores:ctd", version: "May_2026" }, { id: "infores:go-cam" }],
      counts: { edges: 123, nodes: 45 },
      empty_object: {},
      empty_list: [],
      open: false,
      url: null,
    };
    expect(indentJson(JSON.stringify(value))).toBe(JSON.stringify(value, null, 2));
  });

  it("keeps numbers as written, even integers JavaScript numbers cannot hold", () => {
    expect(indentJson('{"id":9007199254740993,"ratio":1.0}')).toBe('{\n  "id": 9007199254740993,\n  "ratio": 1.0\n}');
  });

  it("leaves brackets, commas, colons and escapes inside strings alone", () => {
    const value = { 'a {b}, [c]: "d" \\ e': "x,y:z" };
    expect(indentJson(JSON.stringify(value))).toBe(JSON.stringify(value, null, 2));
  });

  it("indents JSON that is already laid out differently", () => {
    expect(indentJson('{ "a" :\n [ 1 ,2 ] ,"b":{ } }')).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "b": {}\n}');
  });
});
