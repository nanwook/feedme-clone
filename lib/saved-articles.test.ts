import { describe, expect, test } from "vitest";

import { isUuid, rowToSaved, savedAtLabel, type SavedArticleRow } from "@/lib/saved-articles";

// 한국 시간 2026-12-16 14:00. 서버 시간대와 상관없이 같은 결과여야 한다.
const now = new Date("2026-12-16T05:00:00Z");

describe("저장한 시각 표시 (인수 기준 2)", () => {
  test("오늘 저장한 글은 오전·오후와 시각을 보인다", () => {
    expect(savedAtLabel("2026-12-16T00:41:00Z", now)).toBe("오늘 오전 9:41에 저장");
    expect(savedAtLabel("2026-12-16T04:05:00Z", now)).toBe("오늘 오후 1:05에 저장");
  });

  test("한국 시간으로 자정이 막 지난 글도 오늘이다", () => {
    // UTC로는 전날 15:30이지만 한국 시간으로는 12월 16일 0시 30분이다.
    expect(savedAtLabel("2026-12-15T15:30:00Z", now)).toBe("오늘 오전 12:30에 저장");
  });

  test("어제 저장한 글은 '어제'만 보인다", () => {
    expect(savedAtLabel("2026-12-15T10:00:00Z", now)).toBe("어제 저장");
  });

  test("그보다 이전은 날짜를 보이고, 해가 다르면 연도도 보인다", () => {
    expect(savedAtLabel("2026-12-12T03:00:00Z", now)).toBe("12월 12일에 저장");
    expect(savedAtLabel("2025-12-12T03:00:00Z", now)).toBe("2025년 12월 12일에 저장");
  });
});

describe("저장한 글 행을 화면용 값으로 바꾼다 (인수 기준 4)", () => {
  const row: SavedArticleRow = {
    id: "5f1c2a40-7a1e-4d63-9d0b-0a6c2f9e8b11",
    url: "https://example.com/post",
    title: "글쓰기 노트",
    author: null,
    site: "example.com",
    words: 1284,
    markdown: "## 소제목",
    saved_at: "2026-12-16T00:41:00Z",
  };

  test("저장한 스냅샷 필드를 변환 결과와 같은 모양으로 돌려준다", () => {
    expect(rowToSaved(row)).toEqual({
      id: "5f1c2a40-7a1e-4d63-9d0b-0a6c2f9e8b11",
      url: "https://example.com/post",
      title: "글쓰기 노트",
      author: null,
      site: "example.com",
      words: 1284,
      markdown: "## 소제목",
      savedAt: "2026-12-16T00:41:00Z",
    });
  });
});

describe("상세 주소의 id 검사 (인수 기준 7)", () => {
  test("uuid 모양만 통과시킨다", () => {
    expect(isUuid("5f1c2a40-7a1e-4d63-9d0b-0a6c2f9e8b11")).toBe(true);
    expect(isUuid("12")).toBe(false);
    expect(isUuid("5f1c2a40-7a1e-4d63-9d0b-0a6c2f9e8b1z")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});
