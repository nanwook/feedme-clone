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
    const doc = await extractPage(page.html, target);
    if (!doc) return respond({ ok: false, error: "empty" }, 422);
    return respond({ ok: true, doc }, 200);
  } catch {
    return respond({ ok: false, error: "fetch" }, 502);
  }
}
