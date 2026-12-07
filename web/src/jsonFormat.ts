const INDENT = "  ";

const WHITESPACE = new Set([" ", "\t", "\n", "\r"]);

const CLOSING_BRACKET: Record<string, string> = { "{": "}", "[": "]" };

function nextNonWhitespace(text: string, start: number): number {
  let position = start;
  while (WHITESPACE.has(text.charAt(position))) {
    position += 1;
  }
  return position;
}

/**
 * Indent valid JSON text for reading, the way JSON.stringify(value, null, 2) lays it out, but without turning the
 * text into JavaScript values. A round trip through JSON.parse rewrites what Python's json module writes: 1.0 becomes
 * 1, 1e+20 becomes 100000000000000000000, "café" becomes "café", and integers above 2^53 are rounded. The viewer
 * would then show, and copy, text the file does not hold. Here every number, string and literal stays exactly as
 * written, and only the whitespace between them changes.
 */
export function indentJson(text: string): string {
  const parts: string[] = [];
  let depth = 0;
  let inString = false;
  for (let position = 0; position < text.length; position += 1) {
    const char = text.charAt(position);
    if (inString) {
      parts.push(char);
      if (char === "\\") {
        position += 1;
        parts.push(text.charAt(position));
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    const closing = CLOSING_BRACKET[char];
    if (closing !== undefined) {
      const next = nextNonWhitespace(text, position + 1);
      if (text.charAt(next) === closing) {
        parts.push(char, closing);
        position = next;
      } else {
        depth += 1;
        parts.push(char, "\n", INDENT.repeat(depth));
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
      parts.push("\n", INDENT.repeat(depth), char);
    } else if (char === ",") {
      parts.push(",\n", INDENT.repeat(depth));
    } else if (char === ":") {
      parts.push(": ");
    } else if (char === '"') {
      inString = true;
      parts.push(char);
    } else if (!WHITESPACE.has(char)) {
      parts.push(char);
    }
  }
  return parts.join("");
}
