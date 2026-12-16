import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { SavedArticleView } from "@/components/saved-article-view";
import {
  isUuid,
  rowToSaved,
  SAVED_COLUMNS,
  savedAtLabel,
  type SavedArticleRow,
} from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/saved/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "저장한 글" };

  const supabase = await createClient();
  const { data } = await supabase.from("saved_articles").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "저장한 글" };
}

export default async function SavedArticlePage({ params }: PageProps<"/saved/[id]">) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    redirect(`/auth/login?next=/saved/${encodeURIComponent(id)}`);
  }

  // uuid 모양이 아니면 데이터베이스에 묻지 않고 없는 글로 본다.
  if (!isUuid(id)) notFound();

  // 행 단위 권한이 본인 글만 돌려준다. 남의 글과 없는 글은 같은 결과(0행)라 구분되지 않는다.
  const { data, error } = await supabase
    .from("saved_articles")
    .select(SAVED_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  // 조회 오류는 없는 글로 숨기지 않고 오류 화면(error.tsx)에서 다시 시도하게 한다.
  if (error) throw new Error("저장한 글을 불러오지 못했습니다");
  if (!data) notFound();

  const article = rowToSaved(data as SavedArticleRow);
  return (
    <main>
      <SavedArticleView article={article} savedLabel={savedAtLabel(article.savedAt, new Date())} />
    </main>
  );
}
