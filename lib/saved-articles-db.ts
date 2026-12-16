import type { SupabaseClient } from "@supabase/supabase-js";

import type { ConvertedDoc } from "@/lib/types";

/** 서버와 브라우저 Supabase 클라이언트가 모두 만족하는 최소 모양. */
export type SavedArticlesClient = Pick<SupabaseClient, "from">;

const TABLE = "saved_articles";

/**
 * 이 사용자가 이미 저장한 주소면 그 글의 id를, 아니면 null을 돌려준다.
 * 행 단위 권한이 본인 글만 보이게 하므로 사용자 조건은 걸지 않는다.
 * 조회에 실패해도 변환 결과 화면을 막지 않도록 null로 본다.
 */
export async function findSavedArticleId(
  client: SavedArticlesClient,
  url: string,
): Promise<string | null> {
  const { data, error } = await client.from(TABLE).select("id").eq("url", url).maybeSingle();
  if (error || !data) return null;
  return data.id as string;
}

/** 같은 주소(사용자별)를 다시 저장하면 새 행을 만들지 않고 기존 행을 덮어쓴다. */
export async function saveArticle(
  client: SavedArticlesClient,
  doc: ConvertedDoc,
): Promise<{ ok: boolean }> {
  const { error } = await client.from(TABLE).upsert(
    {
      url: doc.url,
      title: doc.title,
      author: doc.author,
      site: doc.site,
      words: doc.words,
      markdown: doc.markdown,
    },
    { onConflict: "user_id,url" },
  );
  return { ok: !error };
}

/** 지운 행이 있을 때만 true. 남의 글이나 이미 지운 글은 권한 규칙 때문에 0행이라 false다. */
export async function deleteSavedArticle(
  client: SavedArticlesClient,
  id: string,
): Promise<boolean> {
  const { data, error } = await client.from(TABLE).delete().eq("id", id).select("id");
  return !error && Array.isArray(data) && data.length > 0;
}
