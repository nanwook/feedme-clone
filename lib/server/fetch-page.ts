import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

/** 페이지를 가져오지 못한 모든 경우(차단, 시간 초과, 크기 초과, 오류 응답 등). */
export class FetchPageError extends Error {}

export type FetchPageOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /** 연결할 IP를 막을지 정한다. 테스트에서만 바꾼다. */
  isBlocked?: (ip: string) => boolean;
};

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_REDIRECTS = 5;

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
blocked.addAddress("::", "ipv6");
blocked.addAddress("::1", "ipv6");
for (const [net, prefix] of [
  ["::", 96], // IPv4 호환 주소
  ["64:ff9b::", 96], // NAT64
  ["2002::", 16], // 6to4
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

/** 사설망·루프백·링크 로컬 등 공개 인터넷이 아닌 주소인지 본다. */
export function isBlockedIp(ip: string): boolean {
  const family = isIP(ip);
  if (family === 0) return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return blocked.check(mapped[1], "ipv4");
  return blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

function assertAllowedTarget(url: URL, isBlocked: (ip: string) => boolean) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchPageError("unsupported protocol");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) {
    throw new FetchPageError("blocked host");
  }
  // IP 리터럴은 DNS 조회를 거치지 않으므로 여기서 직접 본다.
  // (WHATWG URL이 2130706433, 0x7f.1 같은 표기를 점 표기로 바꿔 준다.)
  if (isIP(host) !== 0 && isBlocked(host)) {
    throw new FetchPageError("blocked address");
  }
}

/** 연결 직전의 DNS 결과를 검사한다. 리다이렉트와 DNS 재바인딩도 이 지점에서 막힌다. */
function guardedLookup(isBlocked: (ip: string) => boolean) {
  return (
    hostname: string,
    options: dns.LookupOptions,
    callback: (...args: unknown[]) => void,
  ) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err);
      const list = addresses as dns.LookupAddress[];
      if (list.length === 0 || list.some((a) => isBlocked(a.address))) {
        return callback(new FetchPageError("blocked address"));
      }
      if (options.all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

function decoderFor(encoding: string | undefined) {
  switch ((encoding ?? "").trim().toLowerCase()) {
    case "gzip":
    case "x-gzip":
      return zlib.createGunzip();
    case "deflate":
      return zlib.createInflate();
    case "br":
      return zlib.createBrotliDecompress();
    case "":
    case "identity":
      return null;
    default:
      throw new FetchPageError("unsupported content-encoding");
  }
}

function decodeText(bytes: Buffer, contentType: string): string {
  const header = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1];
  const meta = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(
    bytes.subarray(0, 4096).toString("latin1"),
  )?.[1];
  for (const label of [header, meta, "utf-8"]) {
    if (!label) continue;
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      // 알 수 없는 인코딩 이름은 다음 후보로 넘어간다.
    }
  }
  return bytes.toString("utf8");
}

type Hop =
  | { kind: "redirect"; location: string }
  | { kind: "page"; html: string };

function requestOnce(
  url: URL,
  deadline: number,
  maxBytes: number,
  isBlocked: (ip: string) => boolean,
): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return reject(new FetchPageError("timeout"));

    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup(isBlocked) as never,
        headers: {
          // 식별 가능한 봇 UA는 WAF에 403으로 막히는 일이 잦아 일반 브라우저 형태를 쓴다.
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
          "accept-language": "ko-KR,ko;q=0.9,en;q=0.8",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
          res.resume();
          return finish({ kind: "redirect", location: res.headers.location });
        }
        if (status < 200 || status >= 300) {
          res.resume();
          return fail(new FetchPageError(`status ${status}`));
        }
        const contentType = String(res.headers["content-type"] ?? "");
        if (!/\b(text\/html|application\/xhtml\+xml)\b/i.test(contentType)) {
          res.resume();
          return fail(new FetchPageError("not html"));
        }
        const declared = Number(res.headers["content-length"]);
        if (Number.isFinite(declared) && declared > maxBytes) {
          res.resume();
          return fail(new FetchPageError("too large"));
        }

        let source: Readable = res;
        try {
          const decoder = decoderFor(res.headers["content-encoding"]);
          if (decoder) {
            decoder.on("error", () => fail(new FetchPageError("bad encoding")));
            source = res.pipe(decoder);
          }
        } catch (error) {
          res.resume();
          return fail(error as Error);
        }

        const chunks: Buffer[] = [];
        let size = 0;
        source.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) return fail(new FetchPageError("too large"));
          chunks.push(chunk);
        });
        source.on("end", () =>
          finish({
            kind: "page",
            html: decodeText(Buffer.concat(chunks), contentType),
          }),
        );
        source.on("error", () => fail(new FetchPageError("read error")));
        res.on("error", () => fail(new FetchPageError("read error")));
      },
    );

    let settled = false;
    const timer = setTimeout(
      () => fail(new FetchPageError("timeout")),
      remaining,
    );
    function finish(hop: Hop) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(hop);
    }
    function fail(error: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy();
      reject(error);
    }
    req.on("error", (error) =>
      fail(error instanceof FetchPageError ? error : new FetchPageError(error.message)),
    );
    req.end();
  });
}

export async function fetchPage(
  input: string,
  options: FetchPageOptions = {},
): Promise<{ html: string; finalUrl: string }> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const isBlocked = options.isBlocked ?? isBlockedIp;
  const deadline = Date.now() + timeoutMs;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new FetchPageError("invalid url");
  }

  for (let hop = 0; hop <= maxRedirects; hop++) {
    assertAllowedTarget(url, isBlocked);
    const result = await requestOnce(url, deadline, maxBytes, isBlocked);
    if (result.kind === "page") {
      return { html: result.html, finalUrl: url.href };
    }
    try {
      url = new URL(result.location, url);
    } catch {
      throw new FetchPageError("bad redirect");
    }
  }
  throw new FetchPageError("too many redirects");
}
