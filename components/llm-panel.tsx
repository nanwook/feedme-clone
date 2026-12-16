"use client";

import { InfoIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  buildExportText,
  buildLaunch,
  buildPreview,
  composeSendText,
  type LlmService,
} from "@/lib/export";
import type { ConvertedDoc } from "@/lib/types";

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"] as const;
const CUSTOM = "custom";
const SERVICE_NAMES: Record<LlmService, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
};

/** 새 변환 결과마다 key로 다시 만들어, 프롬프트 선택이 초기화되게 한다. */
export function LlmPanel({ doc }: { doc: ConvertedDoc }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [custom, setCustom] = useState("");

  const prompt = choice === CUSTOM ? custom.trim() : (choice ?? "");

  function select(next: string | null) {
    setChoice(next);
    if (next !== CUSTOM) setCustom("");
  }

  function open(service: LlmService) {
    const text = composeSendText(prompt, buildExportText(doc));
    const launch = buildLaunch(service, text);
    const name = SERVICE_NAMES[service];

    if (launch.mode === "inline") {
      window.open(launch.url, "_blank", "noopener,noreferrer");
      toast(`${name}를 새 탭에서 열었습니다`, {
        description: "프롬프트와 본문이 입력창에 채워져 있습니다.",
      });
      return;
    }

    // 클릭 직후에 복사와 탭 열기를 함께 시작해야 브라우저가 팝업을 막지 않는다.
    const copied = Promise.resolve().then(() => navigator.clipboard.writeText(text));
    window.open(launch.url, "_blank", "noopener,noreferrer");
    copied.then(
      () =>
        toast("글이 길어서 클립보드에 복사했습니다", {
          description: (
            <>
              새 탭에서 열린 {name} 입력창에{" "}
              <kbd className="rounded border border-b-2 bg-muted px-1 font-mono text-xs text-foreground">
                Ctrl
              </kbd>
              +
              <kbd className="rounded border border-b-2 bg-muted px-1 font-mono text-xs text-foreground">
                V
              </kbd>
              로 붙여넣기만 하면 됩니다.
            </>
          ),
          icon: <InfoIcon className="size-4" />,
          duration: 7000,
        }),
      () =>
        toast.error("클립보드에 복사하지 못했습니다", {
          description: "브라우저의 클립보드 권한을 확인한 뒤 다시 눌러 주세요.",
        }),
    );
  }

  return (
    <Card className="gap-4 lg:sticky lg:top-6">
      <CardHeader>
        <CardTitle className="text-[15px] font-semibold">LLM에서 열기</CardTitle>
        <CardDescription>프롬프트를 고르면 본문 앞에 붙여서 보냅니다.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel id="prompt-label">
            프롬프트
            <span className="font-normal text-muted-foreground">(선택)</span>
          </FieldLabel>
          <ToggleGroup
            aria-labelledby="prompt-label"
            variant="outline"
            spacing={1.5}
            className="flex-wrap"
            value={choice ? [choice] : []}
            onValueChange={(value) => select(value[0] ?? null)}
          >
            {PRESETS.map((preset) => (
              <ToggleGroupItem
                key={preset}
                value={preset}
                className="h-8 rounded-full px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {preset}
              </ToggleGroupItem>
            ))}
            <ToggleGroupItem
              value={CUSTOM}
              className="h-8 rounded-full px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              직접 입력
            </ToggleGroupItem>
          </ToggleGroup>
          {choice === CUSTOM && (
            <Input
              autoFocus
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="예: 핵심 주장 3가지와 반론을 정리해줘"
              aria-label="직접 입력한 프롬프트"
            />
          )}
        </Field>
        <div
          aria-label="보낼 내용 미리보기"
          role="note"
          className="max-h-20 overflow-hidden rounded-md bg-muted px-2.5 py-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap text-muted-foreground"
        >
          {buildPreview(doc, prompt)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => open("chatgpt")}>ChatGPT로 열기</Button>
          <Button onClick={() => open("claude")}>Claude로 열기</Button>
        </div>
      </CardContent>
    </Card>
  );
}
