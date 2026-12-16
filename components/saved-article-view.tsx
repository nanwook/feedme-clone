"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { DeleteArticleButton } from "@/components/delete-article-button";
import { LlmPanel } from "@/components/llm-panel";
import { ResultCard } from "@/components/result-card";
import type { SavedArticle } from "@/lib/saved-articles";

/** 저장한 글 상세. 변환 결과와 같은 카드·LLM 패널을 쓰고 저장 버튼 자리에 삭제가 붙는다. */
export function SavedArticleView({
  article,
  savedLabel,
}: {
  article: SavedArticle;
  /** "오늘 오전 9:41에 저장"처럼 서버에서 만든 문구. */
  savedLabel: string;
}) {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/saved"
        className="inline-flex w-max items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" aria-hidden />
        저장한 글
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <ResultCard
          doc={article}
          meta={<span>{savedLabel}</span>}
          extraActions={
            <DeleteArticleButton
              article={article}
              onDeleted={() => {
                router.push("/saved");
                router.refresh();
              }}
            />
          }
        />
        <div className="order-first lg:order-none">
          <LlmPanel doc={article} />
        </div>
      </div>
    </div>
  );
}
