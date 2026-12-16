import { AlertCircleIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { RetryButton } from "@/components/retry-button";
import { SavedList } from "@/components/saved-list";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { savedAtLabel, type SavedArticleRow } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "저장한 글 · feedme" };

// 목록에는 본문이 필요 없으므로 가벼운 열만 읽는다.
const LIST_COLUMNS = "id, title, site, author, words, saved_at";

export default async function SavedPage() {
  const supabase = await createClient();

  // 서버에서 검증된 클레임으로만 접근을 판단한다. 클라이언트 상태는 믿지 않는다.
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    redirect("/auth/login?next=/saved");
  }

  // 행 단위 권한이 본인 글만 돌려주므로 사용자 조건은 걸지 않는다.
  const { data, error } = await supabase
    .from("saved_articles")
    .select(LIST_COLUMNS)
    .order("saved_at", { ascending: false });

  const rows = (data ?? []) as Pick<
    SavedArticleRow,
    "id" | "title" | "site" | "author" | "words" | "saved_at"
  >[];
  const now = new Date();

  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight">저장한 글</h1>
          {!error && <p className="text-muted-foreground">저장한 글 {rows.length}개</p>}
        </div>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          새로 변환하기
        </Link>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>연결이 불안정할 수 있습니다. 잠시 뒤 다시 시도해 주세요.</AlertDescription>
          <div className="col-start-2 mt-2">
            <RetryButton />
          </div>
        </Alert>
      ) : (
        <SavedList
          items={rows.map((row) => ({
            id: row.id,
            title: row.title,
            site: row.site,
            author: row.author,
            words: row.words,
            savedLabel: savedAtLabel(row.saved_at, now),
          }))}
        />
      )}
    </main>
  );
}
