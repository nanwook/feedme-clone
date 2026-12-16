// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";

const fetchPage = vi.fn();
const extractPage = vi.fn();

vi.mock("@/lib/server/fetch-page", () => ({
  FetchPageError: class FetchPageError extends Error {},
  fetchPage: (...args: unknown[]) => fetchPage(...args),
}));
vi.mock("@/lib/server/extract", () => ({
  extractPage: (...args: unknown[]) => extractPage(...args),
}));

import { FetchPageError } from "@/lib/server/fetch-page";
import { POST } from "@/app/api/convert/route";

function call(body: unknown) {
  return POST(
    new Request("http://localhost/api/convert", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  fetchPage.mockReset();
  extractPage.mockReset();
});

describe("POST /api/convert", () => {
  test("가져오기와 추출에 성공하면 doc을 돌려준다 (인수 조건 5)", async () => {
    const doc = {
      url: "https://a.example/x",
      title: "제목",
      author: null,
      site: "a.example",
      words: 3,
      markdown: "본문",
    };
    fetchPage.mockResolvedValue({ html: "<p>x</p>", finalUrl: "https://a.example/x" });
    extractPage.mockResolvedValue(doc);

    const res = await call({ url: "https://a.example/x" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, doc });
    expect(fetchPage).toHaveBeenCalledWith("https://a.example/x");
  });

  test("리다이렉트된 페이지는 최종 주소 기준으로 추출하고, 화면에는 입력한 주소를 돌려준다", async () => {
    fetchPage.mockResolvedValue({ html: "<p>x</p>", finalUrl: "https://b.example/p/1" });
    extractPage.mockResolvedValue({
      url: "https://b.example/p/1",
      title: "제목",
      author: null,
      site: "b.example",
      words: 1,
      markdown: "본문",
    });
    const res = await call({ url: "http://a.example/post" });
    expect(extractPage).toHaveBeenCalledWith("<p>x</p>", "https://b.example/p/1");
    expect((await res.json()).doc.url).toBe("http://a.example/post");
  });

  test("웹 주소가 아니면 가져오지 않고 invalid로 답한다 (인수 조건 2)", async () => {
    for (const body of [{ url: "ftp://a.example" }, { url: 3 }, {}, "not json"]) {
      const res = await call(body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ ok: false, error: "invalid" });
    }
    expect(fetchPage).not.toHaveBeenCalled();
  });

  test("가져오기 실패는 fetch 오류로 답한다 (인수 조건 6)", async () => {
    fetchPage.mockRejectedValue(new FetchPageError("blocked"));
    const res = await call({ url: "http://127.0.0.1/" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: "fetch" });
  });

  test("실패 사유를 서버 로그에 남기되 주소의 경로와 쿼리는 남기지 않는다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchPage.mockRejectedValue(new FetchPageError("status 403"));
    await call({ url: "https://secret.example/path?token=abc" });
    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).toContain("secret.example");
    expect(logged).toContain("status 403");
    expect(logged).not.toContain("token=abc");
    expect(logged).not.toContain("/path");
    warn.mockRestore();
  });

  test("예상 밖의 예외도 fetch 오류로 답하고 내부 메시지를 흘리지 않는다", async () => {
    fetchPage.mockRejectedValue(new Error("secret internal detail"));
    const res = await call({ url: "https://a.example/" });
    expect(await res.text()).not.toContain("secret");
    expect(res.status).toBe(502);
  });

  test("본문이 비면 empty 오류로 답한다 (인수 조건 7)", async () => {
    fetchPage.mockResolvedValue({ html: "<div/>", finalUrl: "https://a.example/" });
    extractPage.mockResolvedValue(null);
    const res = await call({ url: "https://a.example/" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ ok: false, error: "empty" });
  });

  test("추출 중 예외는 empty가 아니라 fetch 오류로 답한다", async () => {
    fetchPage.mockResolvedValue({ html: "<div/>", finalUrl: "https://a.example/" });
    extractPage.mockRejectedValue(new Error("boom"));
    const res = await call({ url: "https://a.example/" });
    expect(res.status).toBe(502);
  });
});
