"use client";

import { CopyIcon, CheckIcon, DownloadIcon, GlobeIcon, UserIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildExportText, exportFileName } from "@/lib/export";
import type { ConvertedDoc } from "@/lib/types";

type ResultCardProps = {
  doc: ConvertedDoc;
  /** 복사·다운로드 앞에 놓이는 동작(저장 등). 버튼 줄에 그대로 끼워 넣는다. */
  actions?: ReactNode;
  /** 복사·다운로드 뒤에 놓이는 동작(삭제 등). */
  extraActions?: ReactNode;
  /** 메타 줄 끝에 덧붙이는 정보(저장한 시각 등). */
  meta?: ReactNode;
};

export function ResultCard({ doc, actions, extraActions, meta }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(buildExportText(doc));
    } catch {
      toast.error("클립보드에 복사하지 못했습니다", {
        description: "브라우저의 클립보드 권한을 확인한 뒤 다시 눌러 주세요.",
      });
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
    toast("Markdown을 클립보드에 복사했습니다");
  }

  function download() {
    const name = exportFileName(doc.title);
    const url = URL.createObjectURL(
      new Blob([buildExportText(doc)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    toast("파일을 내려받았습니다", { description: name });
  }

  return (
    <Card className="min-w-0 gap-0 py-0">
      <CardHeader className="gap-2 border-b py-5">
        <CardTitle
          role="heading"
          aria-level={2}
          className="text-xl leading-snug font-semibold wrap-anywhere"
        >
          {doc.title}
        </CardTitle>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          {doc.author && (
            <span className="inline-flex items-center gap-1">
              <UserIcon className="size-3.5" aria-hidden />
              {doc.author}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <GlobeIcon className="size-3.5" aria-hidden />
            <a
              href={doc.url}
              target="_blank"
              rel="noreferrer noopener"
              className="underline-offset-3 wrap-anywhere hover:underline"
            >
              {doc.site}
            </a>
          </span>
          <span>{doc.words.toLocaleString("ko-KR")}단어</span>
          {meta}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {actions}
          <Button variant="outline" size="sm" onClick={copy}>
            {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
            {copied ? "복사했습니다" : "복사하기"}
          </Button>
          <Button variant="outline" size="sm" onClick={download}>
            <DownloadIcon data-icon="inline-start" />
            .md 다운로드
          </Button>
          {extraActions}
        </div>
      </CardHeader>
      <CardContent className="py-5">
        <MarkdownView>{doc.markdown}</MarkdownView>
      </CardContent>
    </Card>
  );
}
