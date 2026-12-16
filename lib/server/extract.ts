import { Defuddle } from "defuddle/node";
import { JSDOM, VirtualConsole } from "jsdom";

import type { ConvertedDoc } from "@/lib/types";

/** defuddle로 본문을 뽑아 Markdown으로 만든다. 본문이 비어 있으면 null. */
export async function extractPage(
  html: string,
  url: string,
): Promise<ConvertedDoc | null> {
  // 스크립트와 외부 리소스는 실행·로드하지 않는다(JSDOM 기본값).
  // CSS 파싱 경고가 서버 로그를 채우지 않게 콘솔 연결도 끊는다.
  const dom = new JSDOM(html, { url, virtualConsole: new VirtualConsole() });
  try {
    const result = await Defuddle(dom, url, { markdown: true });
    const markdown = result.content?.trim() ?? "";
    if (!markdown) return null;
    return {
      url,
      title: result.title?.trim() || new URL(url).hostname,
      author: result.author?.trim() || null,
      site: result.site?.trim() || new URL(url).hostname,
      words: result.wordCount ?? 0,
      markdown,
    };
  } finally {
    dom.window.close();
  }
}
