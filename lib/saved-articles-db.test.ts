import { describe, expect, test } from "vitest";

import { deleteSavedArticle, findSavedArticleId, saveArticle } from "@/lib/saved-articles-db";
import type { ConvertedDoc } from "@/lib/types";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const doc: ConvertedDoc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: null,
  site: "example.com",
  words: 1284,
  markdown: "## 소제목",
};

const networkError = { message: "network" };

describe("이미 저장한 주소인지 찾기 (인수 기준 6)", () => {
  test("저장한 글이 있으면 그 id를 돌려준다", async () => {
    const { client, calls } = fakeSupabase({ select: { data: { id: "abc" }, error: null } });
    await expect(findSavedArticleId(client, doc.url)).resolves.toBe("abc");
    expect(calls.from).toEqual([["saved_articles"]]);
    expect(calls.eq).toEqual([["url", "https://example.com/post"]]);
  });

  test("없으면 null이다", async () => {
    const { client } = fakeSupabase({ select: { data: null, error: null } });
    await expect(findSavedArticleId(client, doc.url)).resolves.toBeNull();
  });

  test("조회에 실패해도 변환 결과를 막지 않도록 null을 돌려준다", async () => {
    const { client } = fakeSupabase({ select: { data: null, error: networkError } });
    await expect(findSavedArticleId(client, doc.url)).resolves.toBeNull();
  });
});

describe("저장 (인수 기준 1, 6, 11)", () => {
  test("스냅샷 필드만 같은 주소 기준으로 덮어쓰는 upsert로 보낸다", async () => {
    const { client, calls } = fakeSupabase({ upsert: { data: null, error: null } });
    await expect(saveArticle(client, doc)).resolves.toEqual({ ok: true });
    expect(calls.upsert).toEqual([
      [
        {
          url: "https://example.com/post",
          title: "글쓰기 노트",
          author: null,
          site: "example.com",
          words: 1284,
          markdown: "## 소제목",
        },
        { onConflict: "user_id,url" },
      ],
    ]);
  });

  test("실패하면 ok:false를 돌려주고 던지지 않는다", async () => {
    const { client } = fakeSupabase({ upsert: { data: null, error: networkError } });
    await expect(saveArticle(client, doc)).resolves.toEqual({ ok: false });
  });
});

describe("삭제 (인수 기준 7, 8)", () => {
  test("지운 행이 있으면 true", async () => {
    const { client, calls } = fakeSupabase({ delete: { data: [{ id: "abc" }], error: null } });
    await expect(deleteSavedArticle(client, "abc")).resolves.toBe(true);
    expect(calls.eq).toEqual([["id", "abc"]]);
  });

  test("지워진 행이 없으면(남의 글이거나 이미 지움) false", async () => {
    const { client } = fakeSupabase({ delete: { data: [], error: null } });
    await expect(deleteSavedArticle(client, "abc")).resolves.toBe(false);
  });

  test("오류가 나면 false", async () => {
    const { client } = fakeSupabase({ delete: { data: null, error: networkError } });
    await expect(deleteSavedArticle(client, "abc")).resolves.toBe(false);
  });
});
