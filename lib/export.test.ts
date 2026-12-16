import { describe, expect, test } from "vitest";

import {
  URL_LIMIT,
  buildExportText,
  buildLaunch,
  buildPreview,
  composeSendText,
  exportFileName,
} from "@/lib/export";
import type { ConvertedDoc } from "@/lib/types";

const doc: ConvertedDoc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 10,
  markdown: "본문 첫 줄\n\n- 목록",
};

describe("buildExportText (인수 조건 14)", () => {
  test("제목, 저자, 원문 주소 뒤에 본문이 이어진다", () => {
    expect(buildExportText(doc)).toBe(
      "# 글쓰기 노트\n\n저자: 김서연\n원문: https://example.com/post\n\n본문 첫 줄\n\n- 목록",
    );
  });

  test("저자가 없으면 저자 줄을 빼고 원문 주소만 둔다", () => {
    expect(buildExportText({ ...doc, author: null })).toBe(
      "# 글쓰기 노트\n\n원문: https://example.com/post\n\n본문 첫 줄\n\n- 목록",
    );
  });
});

describe("exportFileName (인수 조건 13)", () => {
  test("제목을 파일 이름으로 쓰고 .md를 붙인다", () => {
    expect(exportFileName("글쓰기 노트")).toBe("글쓰기 노트.md");
  });

  test("파일 이름에 쓸 수 없는 문자는 뺀다", () => {
    expect(exportFileName('a\\b/c:d*e?f"g<h>i|j')).toBe("abcdefghij.md");
  });

  test("제어 문자와 끝의 점·공백을 뺀다", () => {
    expect(exportFileName("  제목\n끝.. ")).toBe("제목끝.md");
  });

  test("너무 긴 제목은 80자로 줄인다", () => {
    const name = exportFileName("가".repeat(200));
    expect(name).toBe(`${"가".repeat(80)}.md`);
  });

  test("이모지 같은 서로게이트 쌍을 80자 경계에서 깨뜨리지 않는다", () => {
    const name = exportFileName(`${"가".repeat(79)}😀뒤`);
    expect(name).toBe(`${"가".repeat(79)}😀.md`);
  });

  test("남는 글자가 없으면 기본 이름을 쓴다", () => {
    expect(exportFileName('/:*?"')).toBe("markdown.md");
  });
});

describe("composeSendText / buildPreview (인수 조건 15, 17, 18)", () => {
  test("프롬프트가 있으면 빈 줄을 두고 복사 내용 앞에 붙인다", () => {
    expect(composeSendText("요약해줘", "# 제목")).toBe("요약해줘\n\n# 제목");
  });

  test("프롬프트가 없으면 복사 내용만 보낸다", () => {
    expect(composeSendText("", "# 제목")).toBe("# 제목");
  });

  test("미리보기는 프롬프트, 빈 줄, 제목과 저자를 보여 준다", () => {
    expect(buildPreview(doc, "요약해줘")).toBe(
      "요약해줘\n\n# 글쓰기 노트\n저자: 김서연…",
    );
  });

  test("프롬프트가 없으면 제목부터 보여 주고, 저자가 없으면 저자 줄이 없다", () => {
    expect(buildPreview({ ...doc, author: null }, "")).toBe("# 글쓰기 노트…");
  });
});

describe("buildLaunch (인수 조건 18, 19)", () => {
  test("짧은 글은 q 파라미터에 내용을 담아 새 채팅을 연다", () => {
    const text = "요약해줘\n\n# 제목 & 내용";
    const q = encodeURIComponent(text);
    expect(buildLaunch("chatgpt", text)).toEqual({
      mode: "inline",
      url: `https://chatgpt.com/?q=${q}`,
    });
    expect(buildLaunch("claude", text)).toEqual({
      mode: "inline",
      url: `https://claude.ai/new?q=${q}`,
    });
  });

  test("인코딩 후 길이가 한도를 넘으면 q 없이 빈 새 채팅을 연다", () => {
    const text = "가".repeat(URL_LIMIT);
    expect(buildLaunch("chatgpt", text)).toEqual({
      mode: "clipboard",
      url: "https://chatgpt.com/",
    });
    expect(buildLaunch("claude", text)).toEqual({
      mode: "clipboard",
      url: "https://claude.ai/new",
    });
  });

  test("한도 경계: 인코딩 후 정확히 한도면 주소에 담고, 1자 넘으면 클립보드로 넘긴다", () => {
    expect(buildLaunch("claude", "a".repeat(URL_LIMIT)).mode).toBe("inline");
    expect(buildLaunch("claude", "a".repeat(URL_LIMIT + 1)).mode).toBe(
      "clipboard",
    );
  });
});
