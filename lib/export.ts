import type { ConvertedDoc } from "@/lib/types";

export type LlmService = "chatgpt" | "claude";
export type Launch = { mode: "inline" | "clipboard"; url: string };

/** 주소에 담을 수 있는 내용의 길이 한도(인코딩 후 글자 수). */
export const URL_LIMIT = 6000;

const SERVICES: Record<LlmService, string> = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/new",
};

/** 복사·다운로드에 쓰는 내용. 프롬프트는 붙지 않는다. */
export function buildExportText(doc: ConvertedDoc): string {
  const author = doc.author ? `저자: ${doc.author}\n` : "";
  return `# ${doc.title}\n\n${author}원문: ${doc.url}\n\n${doc.markdown}`;
}

export function exportFileName(title: string): string {
  const stripped = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .trim();
  // UTF-16 단위로 자르면 이모지 같은 서로게이트 쌍이 깨지므로 코드 포인트 단위로 자른다.
  const cleaned = Array.from(stripped).slice(0, 80).join("").replace(/[.\s]+$/, "");
  return `${cleaned || "markdown"}.md`;
}

export function composeSendText(prompt: string, exportText: string): string {
  return prompt ? `${prompt}\n\n${exportText}` : exportText;
}

/** "LLM에서 열기" 패널의 미리보기. 보낼 내용의 앞부분만 보여 준다. */
export function buildPreview(doc: ConvertedDoc, prompt: string): string {
  const head = prompt ? `${prompt}\n\n` : "";
  const author = doc.author ? `\n저자: ${doc.author}` : "";
  return `${head}# ${doc.title}${author}…`;
}

export function buildLaunch(service: LlmService, text: string): Launch {
  const base = SERVICES[service];
  const query = encodeURIComponent(text);
  if (query.length <= URL_LIMIT) {
    return { mode: "inline", url: `${base}?q=${query}` };
  }
  return { mode: "clipboard", url: base };
}
