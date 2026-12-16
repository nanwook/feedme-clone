import { extractPage } from "@/lib/server/extract";
import { fetchPage } from "@/lib/server/fetch-page";
import type { ConvertResponse } from "@/lib/types";
import { isWebUrl } from "@/lib/url";

const MAX_URL_LENGTH = 2048;

function respond(body: ConvertResponse, status: number) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return respond({ ok: false, error: "invalid" }, 400);
  }
  if (typeof url !== "string" || url.length > MAX_URL_LENGTH || !isWebUrl(url)) {
    return respond({ ok: false, error: "invalid" }, 400);
  }
  const target = url.trim();

  try {
    const page = await fetchPage(target);
    // 상대 링크는 리다이렉트된 최종 주소 기준으로 풀고, 화면에는 사용자가 입력한 주소를 보인다.
    const doc = await extractPage(page.html, page.finalUrl);
    if (!doc) return respond({ ok: false, error: "empty" }, 422);
    return respond({ ok: true, doc: { ...doc, url: target } }, 200);
  } catch (error) {
    // 화면에는 사유를 보이지 않으므로 서버 로그로 원인을 구분할 수 있게 한다.
    // 개인정보가 섞일 수 있는 경로와 쿼리는 남기지 않고 호스트만 남긴다.
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[convert] failed host=${new URL(target).host} reason=${reason}`);
    return respond({ ok: false, error: "fetch" }, 502);
  }
}
