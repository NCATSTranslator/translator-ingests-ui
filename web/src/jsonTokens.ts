/** The kinds of JSON text the viewer colors. Plain text is everything between them: brackets, commas, spaces. */
export type JsonTokenKind = "plain" | "key" | "string" | "number" | "boolean" | "null";

export interface JsonToken {
  kind: JsonTokenKind;
  text: string;
}

// A string, with the colon after it if it is a key, or a literal, or a number. Strings are matched first, so
// numbers and literals inside a string stay part of the string.
const TOKEN = /("(?:[^"\\]|\\.)*")(\s*:)?|\b(?:true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function literalKind(text: string): JsonTokenKind {
  if (text === "true" || text === "false") {
    return "boolean";
  }
  return text === "null" ? "null" : "number";
}

/** Split formatted JSON into the pieces the viewer colors. Joining the pieces gives the text back exactly. */
export function tokenizeJson(text: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  let end = 0;
  for (const match of text.matchAll(TOKEN)) {
    if (match.index > end) {
      tokens.push({ kind: "plain", text: text.slice(end, match.index) });
    }
    const [whole, quoted, colon] = match;
    if (quoted !== undefined && colon !== undefined) {
      tokens.push({ kind: "key", text: quoted }, { kind: "plain", text: colon });
    } else if (quoted !== undefined) {
      tokens.push({ kind: "string", text: quoted });
    } else {
      tokens.push({ kind: literalKind(whole), text: whole });
    }
    end = match.index + whole.length;
  }
  if (end < text.length) {
    tokens.push({ kind: "plain", text: text.slice(end) });
  }
  return tokens;
}
