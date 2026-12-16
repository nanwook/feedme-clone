import { describe, expect, test } from "vitest";

import { isWebUrl } from "@/lib/url";

describe("isWebUrl (인수 조건 2)", () => {
  test.each([
    "https://example.com/a",
    "http://example.com",
    "  https://example.com/a?x=1#y  ",
    "HTTPS://Example.com",
  ])("웹 주소로 인정한다: %s", (input) => {
    expect(isWebUrl(input)).toBe(true);
  });

  test.each([
    "",
    "brunch 글 링크",
    "example.com/article",
    "ftp://example.com/file",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "https://",
    "https:// example.com",
    "//example.com",
  ])("웹 주소로 인정하지 않는다: %j", (input) => {
    expect(isWebUrl(input)).toBe(false);
  });
});
