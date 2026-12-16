"use client";

import {
  AlertCircleIcon,
  FileCheck2Icon,
  Link2Icon,
  Loader2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LlmPanel } from "@/components/llm-panel";
import { ResultCard } from "@/components/result-card";
import { SaveButton } from "@/components/save-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { ConvertResponse, ConvertedDoc } from "@/lib/types";
import { isWebUrl } from "@/lib/url";

const SAMPLES = [
  { label: "짧은 블로그 글", url: "https://www.iana.org/help/example-domains" },
  { label: "긴 기술 문서", url: "https://en.wikipedia.org/wiki/Markdown" },
] as const;

const HELP =
  "공개된 웹 페이지만 변환할 수 있습니다. 로그인이 필요한 페이지는 본문이 비어 보일 수 있습니다.";
const INVALID = "http:// 또는 https://로 시작하는 웹 페이지 주소를 입력해 주세요.";

const ERRORS = {
  fetch: {
    title: "페이지를 가져오지 못했습니다",
    description:
      "사이트가 응답하지 않거나 접근을 막고 있습니다. 주소를 확인한 뒤 다시 시도해 주세요.",
  },
  empty: {
    title: "본문을 찾지 못했습니다",
    description:
      "페이지는 열렸지만 읽을 만한 본문이 없습니다. 로그인이 필요하거나 화면을 스크립트로만 그리는 페이지일 수 있습니다.",
  },
} as const;

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "result"; doc: ConvertedDoc; id: number }
  | { status: "error"; kind: keyof typeof ERRORS; url: string };

export function Converter({ signedIn = false }: { signedIn?: boolean }) {
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [state, setState] = useState<State>({ status: "idle" });
  const [focusTick, setFocusTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const counter = useRef(0);

  const loading = state.status === "loading";

  // 입력란이 비활성화에서 풀린 뒤에 포커스를 옮기려고 상태 변화 뒤에 실행한다.
  useEffect(() => {
    if (focusTick > 0) inputRef.current?.focus();
  }, [focusTick]);

  async function convert(raw: string) {
    const url = raw.trim();
    if (!isWebUrl(url)) {
      setInvalid(true);
      setFocusTick((n) => n + 1);
      return;
    }
    setInvalid(false);
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ status: "loading" });

    let outcome: State;
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
        signal: current.signal,
      });
      const body = (await res.json()) as ConvertResponse;
      outcome = body.ok
        ? { status: "result", doc: body.doc, id: ++counter.current }
        : { status: "error", kind: body.error === "empty" ? "empty" : "fetch", url };
    } catch {
      if (current.signal.aborted) return;
      outcome = { status: "error", kind: "fetch", url };
    }
    if (controller.current !== current) return;
    setState(outcome);
  }

  function clear() {
    controller.current?.abort();
    controller.current = null;
    setValue("");
    setInvalid(false);
    setState({ status: "idle" });
    setFocusTick((n) => n + 1);
  }

  function runSample(url: string) {
    setValue(url);
    void convert(url);
  }

  const status = {
    message:
      state.status === "loading"
        ? "변환 중입니다"
        : state.status === "result"
          ? "변환을 마쳤습니다"
          : "", // 오류는 Alert(role="alert")가 직접 알린다.
  };

  const showClear = value !== "" || state.status !== "idle";

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
          웹 페이지를 Markdown으로 바꿔 LLM에 바로 넘기세요
        </h1>
        <p className="text-muted-foreground">
          URL을 붙여넣으면 광고와 메뉴를 걷어 낸 본문만 Markdown으로 정리해 드립니다.
        </p>
      </div>

      <Card>
        <CardContent>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void convert(value);
            }}
          >
            <Field data-invalid={invalid || undefined}>
              <FieldLabel htmlFor="url">페이지 URL</FieldLabel>
              <div className="flex flex-col gap-2 sm:flex-row">
                <InputGroup className="flex-1">
                  <InputGroupAddon>
                    <Link2Icon aria-hidden />
                  </InputGroupAddon>
                  <InputGroupInput
                    ref={inputRef}
                    id="url"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    placeholder="https://example.com/article"
                    value={value}
                    disabled={loading}
                    aria-invalid={invalid}
                    aria-describedby="url-message"
                    onChange={(e) => {
                      setValue(e.target.value);
                      setInvalid(false);
                    }}
                  />
                  {showClear && (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label="지우기"
                        title="지우기"
                        onClick={clear}
                      >
                        <XIcon />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>
                <Button type="submit" disabled={loading} className="sm:w-auto">
                  {loading && <Loader2Icon className="animate-spin" data-icon="inline-start" />}
                  {loading ? "변환 중…" : "변환하기"}
                </Button>
              </div>
              {invalid ? (
                <FieldError id="url-message">{INVALID}</FieldError>
              ) : (
                <FieldDescription id="url-message">{HELP}</FieldDescription>
              )}
            </Field>
          </form>
        </CardContent>
      </Card>

      <p role="status" className="sr-only">
        {status.message}
      </p>
      <section aria-label="변환 결과">
        {state.status === "idle" && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileCheck2Icon />
              </EmptyMedia>
              <EmptyTitle>아직 변환한 페이지가 없습니다</EmptyTitle>
              <EmptyDescription>
                위 입력란에 URL을 붙여넣고 변환하기를 누르세요. 아래 예시로 바로 확인해 볼 수도 있습니다.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center">
              {SAMPLES.map((sample) => (
                <Button
                  key={sample.url}
                  variant="outline"
                  size="sm"
                  onClick={() => runSample(sample.url)}
                >
                  {sample.label}
                </Button>
              ))}
            </EmptyContent>
          </Empty>
        )}

        {loading && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]" aria-busy="true">
            <Card className="gap-0 py-0">
              <div className="flex flex-col gap-2 border-b py-5 px-(--card-spacing)">
                <Skeleton className="h-6 w-[70%]" />
                <Skeleton className="h-3.5 w-[45%]" />
              </div>
              <div className="flex flex-col gap-2.5 p-(--card-spacing)">
                <Skeleton className="h-3.5" />
                <Skeleton className="h-3.5 w-[94%]" />
                <Skeleton className="h-3.5 w-[88%]" />
                <Skeleton className="h-3.5 w-[60%]" />
                <Skeleton className="mt-3 h-3.5" />
                <Skeleton className="h-3.5 w-[91%]" />
              </div>
            </Card>
            <Card className="order-first gap-3 lg:order-none lg:self-start">
              <CardContent className="flex flex-col gap-3">
                <Skeleton className="h-4.5 w-[60%]" />
                <Skeleton className="h-8" />
                <Skeleton className="h-9" />
              </CardContent>
            </Card>
          </div>
        )}

        {state.status === "error" && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>{ERRORS[state.kind].title}</AlertTitle>
            <AlertDescription>{ERRORS[state.kind].description}</AlertDescription>
            <div className="col-start-2 mt-2 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void convert(state.url)}
              >
                다시 시도
              </Button>
              <a
                href={state.url}
                target="_blank"
                rel="noreferrer noopener"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                원본 페이지 열기
              </a>
            </div>
          </Alert>
        )}

        {state.status === "result" && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <ResultCard
              doc={state.doc}
              actions={<SaveButton key={state.id} doc={state.doc} signedIn={signedIn} />}
            />
            <div className="order-first lg:order-none">
              <LlmPanel key={state.id} doc={state.doc} />
            </div>
          </div>
        )}
      </section>
    </>
  );
}
