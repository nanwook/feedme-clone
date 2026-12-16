import { AlertCircleIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function SavedArticleNotFound() {
  return (
    <main>
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertCircleIcon />
          </EmptyMedia>
          <EmptyTitle>찾을 수 없는 글입니다</EmptyTitle>
          <EmptyDescription>삭제했거나 내 저장한 글이 아닌 주소입니다.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/saved" className={buttonVariants({ variant: "outline", size: "sm" })}>
            저장한 글로 돌아가기
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  );
}
