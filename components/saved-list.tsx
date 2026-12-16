"use client";

import { BookmarkIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DeleteArticleButton } from "@/components/delete-article-button";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export type SavedListItem = {
  id: string;
  title: string;
  site: string;
  author: string | null;
  words: number;
  /** "오늘 오전 9:41에 저장"처럼 서버에서 만든 문구. 클라이언트에서 다시 계산하지 않는다. */
  savedLabel: string;
};

export function SavedList({ items }: { items: SavedListItem[] }) {
  const router = useRouter();
  // 지운 줄은 서버 화면이 새로 올 때까지 바로 숨긴다.
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const visible = items.filter((item) => !removed.has(item.id));

  if (visible.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookmarkIcon />
          </EmptyMedia>
          <EmptyTitle>아직 저장한 글이 없습니다</EmptyTitle>
          <EmptyDescription>변환한 글의 저장 버튼을 누르면 여기에 모입니다.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
            변환하러 가기
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <ul className="flex flex-col divide-y">
        {visible.map((item) => (
          <li key={item.id} className="flex items-center hover:bg-muted/50">
            <Link
              href={`/saved/${item.id}`}
              className="flex min-w-0 flex-1 items-center gap-3 py-4 pr-2 pl-(--card-spacing)"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="line-clamp-2 text-[15px] leading-snug font-medium wrap-anywhere">
                  {item.title}
                </span>
                <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[13px] text-muted-foreground">
                  <span>{item.site}</span>
                  {item.author && <span>{item.author}</span>}
                  <span>{item.words.toLocaleString("ko-KR")}단어</span>
                  <span>{item.savedLabel}</span>
                </span>
              </span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
            <div className="pr-3">
              <DeleteArticleButton
                variant="icon"
                article={item}
                onDeleted={() => {
                  setRemoved((prev) => new Set(prev).add(item.id));
                  router.refresh();
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
