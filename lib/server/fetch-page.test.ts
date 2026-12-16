// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { FetchPageError, fetchPage, isBlockedIp } from "@/lib/server/fetch-page";

describe("isBlockedIp: 사설망·루프백 주소 차단", () => {
  test.each([
    "127.0.0.1",
    "127.8.8.8",
    "10.0.0.1",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.0.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:10.1.2.3",
    "::127.0.0.1",
    "64:ff9b::a00:1",
    "2002:7f00:1::",
  ])("막는다: %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  test.each([
    "8.8.8.8",
    "93.184.216.34",
    "172.15.0.1",
    "172.32.0.1",
    "192.169.0.1",
    "2606:4700:4700::1111",
    "::ffff:8.8.8.8",
  ])("허용한다: %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  });
});

describe("fetchPage: 기본 차단", () => {
  test.each([
    "http://127.0.0.1/",
    "http://localhost:3000/",
    "http://foo.localhost/",
    "http://[::1]/",
    "http://2130706433/",
    "http://0x7f.1/",
    "http://192.168.1.10/admin",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.5:8080/",
    "ftp://example.com/",
    "file:///etc/passwd",
  ])("가져오지 않고 FetchPageError로 거절한다: %s", async (url) => {
    await expect(fetchPage(url)).rejects.toBeInstanceOf(FetchPageError);
  });
});

describe("fetchPage: 로컬 서버 상대", () => {
  let server: Server;
  let base: string;
  // 테스트 서버(127.0.0.1)만 허용하고 나머지는 실제 차단 규칙을 쓴다.
  const isBlocked = (ip: string) => ip !== "127.0.0.1" && isBlockedIp(ip);

  beforeAll(async () => {
    server = createServer((req, res) => {
      const path = req.url ?? "/";
      if (path === "/ok") {
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.end("<html><body><p>안녕하세요</p></body></html>");
      } else if (path === "/echo-headers") {
        res.setHeader("content-type", "text/html");
        res.end(JSON.stringify({ ua: req.headers["user-agent"], lang: req.headers["accept-language"] }));
      } else if (path === "/gzip") {
        res.setHeader("content-type", "text/html");
        res.setHeader("content-encoding", "gzip");
        res.end(gzipSync("<p>압축된 본문</p>"));
      } else if (path === "/euc-kr") {
        res.setHeader("content-type", "text/html; charset=euc-kr");
        // "한글" in EUC-KR
        res.end(Buffer.from([0xc7, 0xd1, 0xb1, 0xdb]));
      } else if (path === "/redirect") {
        res.statusCode = 302;
        res.setHeader("location", "/ok");
        res.end();
      } else if (path === "/redirect-private") {
        res.statusCode = 302;
        res.setHeader("location", "http://169.254.169.254/latest/meta-data");
        res.end();
      } else if (path === "/loop") {
        res.statusCode = 302;
        res.setHeader("location", "/loop");
        res.end();
      } else if (path === "/slow") {
        res.setHeader("content-type", "text/html");
        res.write("<p>시작</p>");
        // 끝내지 않는다.
      } else if (path === "/big") {
        res.setHeader("content-type", "text/html");
        res.end("x".repeat(2000));
      } else if (path === "/bomb") {
        res.setHeader("content-type", "text/html");
        res.setHeader("content-encoding", "gzip");
        res.end(gzipSync("x".repeat(100_000)));
      } else if (path === "/pdf") {
        res.setHeader("content-type", "application/pdf");
        res.end("%PDF");
      } else if (path === "/404") {
        res.statusCode = 404;
        res.setHeader("content-type", "text/html");
        res.end("<p>없음</p>");
      } else {
        res.statusCode = 500;
        res.end();
      }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });

  test("HTML 본문과 최종 주소를 돌려준다", async () => {
    const page = await fetchPage(`${base}/ok`, { isBlocked });
    expect(page.html).toContain("안녕하세요");
    expect(page.finalUrl).toBe(`${base}/ok`);
  });

  test("봇 차단을 줄이려고 일반 브라우저 형태의 User-Agent와 Accept-Language를 보낸다", async () => {
    const page = await fetchPage(`${base}/echo-headers`, { isBlocked });
    const sent = JSON.parse(page.html);
    expect(sent.ua).toMatch(/^Mozilla\/5\.0 \(.+\) AppleWebKit\/.+ Chrome\/.+ Safari\//);
    expect(sent.lang).toMatch(/^ko/);
  });

  test("gzip 응답을 풀어 준다", async () => {
    const page = await fetchPage(`${base}/gzip`, { isBlocked });
    expect(page.html).toContain("압축된 본문");
  });

  test("Content-Type의 charset으로 디코딩한다", async () => {
    const page = await fetchPage(`${base}/euc-kr`, { isBlocked });
    expect(page.html).toBe("한글");
  });

  test("같은 서버 안의 리다이렉트는 따라간다", async () => {
    const page = await fetchPage(`${base}/redirect`, { isBlocked });
    expect(page.html).toContain("안녕하세요");
    expect(page.finalUrl).toBe(`${base}/ok`);
  });

  test("사설망으로 가는 리다이렉트는 거절한다", async () => {
    await expect(
      fetchPage(`${base}/redirect-private`, { isBlocked }),
    ).rejects.toBeInstanceOf(FetchPageError);
  });

  test("리다이렉트가 한도를 넘으면 거절한다", async () => {
    await expect(
      fetchPage(`${base}/loop`, { isBlocked, maxRedirects: 3 }),
    ).rejects.toBeInstanceOf(FetchPageError);
  });

  test("시간 제한을 넘기면 거절한다", async () => {
    const started = Date.now();
    await expect(
      fetchPage(`${base}/slow`, { isBlocked, timeoutMs: 300 }),
    ).rejects.toBeInstanceOf(FetchPageError);
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test("응답 크기 제한을 넘기면 거절한다", async () => {
    await expect(
      fetchPage(`${base}/big`, { isBlocked, maxBytes: 1000 }),
    ).rejects.toBeInstanceOf(FetchPageError);
  });

  test("압축을 푼 뒤의 크기로도 제한한다", async () => {
    await expect(
      fetchPage(`${base}/bomb`, { isBlocked, maxBytes: 10_000 }),
    ).rejects.toBeInstanceOf(FetchPageError);
  });

  test("HTML이 아닌 응답과 오류 상태는 거절한다", async () => {
    await expect(fetchPage(`${base}/pdf`, { isBlocked })).rejects.toBeInstanceOf(
      FetchPageError,
    );
    await expect(fetchPage(`${base}/404`, { isBlocked })).rejects.toBeInstanceOf(
      FetchPageError,
    );
  });

  test("기본 규칙에서는 이 로컬 서버도 거절한다", async () => {
    await expect(fetchPage(`${base}/ok`)).rejects.toBeInstanceOf(FetchPageError);
  });
});
