"use client";

import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteSavedArticle } from "@/lib/saved-articles-db";
import { createClient } from "@/lib/supabase/client";

type Props = {
  article: { id: string; title: string };
  /** 지우는 데 성공했을 때만 호출한다. */
  onDeleted: () => void;
  /** `text`는 "삭제" 글자 버튼, `icon`은 목록 줄에 붙이는 아이콘 버튼. */
  variant?: "text" | "icon";
};

export function DeleteArticleButton({ article, onDeleted, variant = "text" }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const deleted = await deleteSavedArticle(createClient(), article.id);
    setBusy(false);
    if (!deleted) {
      toast.error("삭제하지 못했습니다", { description: "잠시 뒤 다시 시도해 주세요." });
      return;
    }
    setOpen(false);
    toast("삭제했습니다");
    onDeleted();
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      {variant === "icon" ? (
        <AlertDialogTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`삭제: ${article.title}`}
              title="삭제"
            />
          }
        >
          <Trash2Icon />
        </AlertDialogTrigger>
      ) : (
        <AlertDialogTrigger
          render={<Button variant="outline" size="sm" className="text-destructive" />}
        >
          <Trash2Icon data-icon="inline-start" />
          삭제
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>이 글을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            「{article.title}」 글을 저장한 글 목록에서 지웁니다. 삭제하면 되돌릴 수 없고, 원문
            페이지에는 영향이 없습니다.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={confirm}>
            삭제하기
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
