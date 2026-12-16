"use client";

import { AlertCircleIcon, BookmarkCheckIcon, BookmarkIcon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { findSavedArticleId, saveArticle } from "@/lib/saved-articles-db";
import { createClient } from "@/lib/supabase/client";
import type { ConvertedDoc } from "@/lib/types";

type Phase = "idle" | "saving" | "created" | "updated";

/**
 * 변환 결과의 저장 동작. 결과 카드의 버튼 줄에 끼워 쓰는 조각이라 버튼과 안내를 함께 낸다.
 * 새 변환 결과마다 key로 다시 만들어 이전 결과의 '저장됨'이 남지 않게 한다.
 */
export function SaveButton({ doc, signedIn }: { doc: ConvertedDoc; signedIn: boolean }) {
  return signedIn ? <SignedInSave doc={doc} /> : <SignedOutNotice />;
}

function SignedOutNotice() {
  return (
    <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
      로그인하면 저장할 수 있어요
      <Link href="/auth/login" className={buttonVariants({ variant: "outline", size: "sm" })}>
        로그인
      </Link>
    </span>
  );
}

function SignedInSave({ doc }: { doc: ConvertedDoc }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    findSavedArticleId(createClient(), doc.url).then((id) => {
      if (!cancelled) setAlreadySaved(id !== null);
    });
    return () => {
      cancelled = true;
    };
  }, [doc.url]);

  async function save() {
    setPhase("saving");
    setFailed(false);
    const result = await saveArticle(createClient(), doc);
    if (!result.ok) {
      setPhase("idle");
      setFailed(true);
      return;
    }
    const updated = alreadySaved;
    setPhase(updated ? "updated" : "created");
    toast(updated ? "저장한 글을 갱신했습니다" : "저장했습니다", {
      action: { label: "저장한 글 보기", onClick: () => router.push("/saved") },
    });
  }

  const done = phase === "created" || phase === "updated";
  const saving = phase === "saving";
  const label = saving
    ? "저장 중…"
    : phase === "created"
      ? "저장됨"
      : phase === "updated"
        ? "갱신했습니다"
        : alreadySaved
          ? "다시 저장"
          : "저장";

  return (
    <>
      <Button
        size="sm"
        variant={done ? "outline" : "default"}
        disabled={done || saving}
        onClick={save}
      >
        {saving ? (
          <Loader2Icon className="animate-spin" data-icon="inline-start" />
        ) : done ? (
          <BookmarkCheckIcon data-icon="inline-start" />
        ) : (
          <BookmarkIcon data-icon="inline-start" />
        )}
        {label}
      </Button>
      {/* 처음 저장한 직후(created)에는 늦게 도착한 조회 결과가 이 안내를 띄우지 못하게 한다. */}
      {alreadySaved && !failed && phase !== "created" && (
        <p className="order-last basis-full text-[13px] text-muted-foreground">
          {phase === "updated"
            ? "저장한 글의 내용과 저장 시각을 새 변환 결과로 바꿨습니다."
            : "이미 저장한 글입니다. 다시 저장하면 내용과 저장 시각이 새 변환 결과로 바뀝니다."}
        </p>
      )}
      {failed && (
        <Alert variant="destructive" className="order-last basis-full">
          <AlertCircleIcon />
          <AlertTitle>저장하지 못했습니다</AlertTitle>
          <AlertDescription>
            연결이 불안정해 저장을 마치지 못했습니다. 변환 결과는 그대로 남아 있으니 다시 저장해 보세요.
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
