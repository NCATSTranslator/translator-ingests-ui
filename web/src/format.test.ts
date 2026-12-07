import { describe, expect, it } from "vitest";

import { formatDate, formatSize } from "./format";

describe("formatSize", () => {
  // Byte counts that show as the Flask site showed the files of releases/translator_kg/latest/ and
  // releases/translator_kg_open/latest/, since this formatter has to match its format_size
  it.each([
    [597, "597 B"],
    [12_595, "12.3 KB"],
    [4_299_161, "4.1 MB"],
    [3_317_862_563, "3.09 GB"],
    [1024, "1.0 KB"],
  ])("%d bytes is %s", (bytes, shown) => {
    expect(formatSize(bytes)).toBe(shown);
  });
});

describe("formatDate", () => {
  it("shows the UTC date and minute", () => {
    expect(formatDate("2026-10-18T06:25:31Z")).toBe("2026-10-18 06:25");
  });
});
