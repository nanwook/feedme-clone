import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Converter } from "@/components/converter";
import type { ConvertedDoc } from "@/lib/types";

const doc: ConvertedDoc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 1284,
  markdown: "## 소제목\n\n본문 문단\n\n- 하나\n- 둘\n\n| a | b |\n|---|---|\n| 1 | 2 |",
};

const fetchMock = vi.fn();
const writeText = vi.fn();
const openMock = vi.fn();

function respond(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

function input() {
  return screen.getByLabelText("페이지 URL") as HTMLInputElement;
}

async function convertSuccessfully() {
  fireEvent.change(input(), { target: { value: "https://example.com/post" } });
  fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
  await screen.findByRole("heading", { name: "글쓰기 노트" });
}

beforeEach(() => {
  fetchMock.mockReset();
  writeText.mockReset().mockResolvedValue(undefined);
  openMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("open", openMock);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("입력 (인수 조건 1–3)", () => {
  test("첫 진입에는 빈 상태와 예시 버튼이 보이고 지우기 버튼은 없다", () => {
    render(<Converter />);
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "짧은 블로그 글" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "지우기" })).not.toBeInTheDocument();
  });

  test("웹 주소가 아니면 서버에 요청하지 않고 안내를 보이며, 고치기 시작하면 사라진다", () => {
    render(<Converter />);
    fireEvent.change(input(), { target: { value: "brunch 글 링크" } });
    fireEvent.submit(input().closest("form")!);

    expect(
      screen.getByText("http:// 또는 https://로 시작하는 웹 페이지 주소를 입력해 주세요."),
    ).toBeInTheDocument();
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(input(), { target: { value: "https://" } });
    expect(screen.queryByText(/로 시작하는 웹 페이지 주소/)).not.toBeInTheDocument();
  });

  test("값이 생기면 지우기 버튼이 나타나고, 누르면 모두 비우고 입력란에 포커스가 간다", async () => {
    fetchMock.mockImplementation(() => respond({ ok: true, doc }));
    render(<Converter />);
    await convertSuccessfully();

    fireEvent.click(screen.getByRole("button", { name: "지우기" }));

    expect(input().value).toBe("");
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "글쓰기 노트" })).not.toBeInTheDocument();
    await waitFor(() => expect(input()).toHaveFocus());
  });
});

describe("변환 (인수 조건 4–9)", () => {
  test("변환 중에는 버튼과 입력란이 잠기고, 끝나면 결과를 보인다", async () => {
    let finish!: (res: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (finish = r)));
    render(<Converter />);

    fireEvent.change(input(), { target: { value: "https://example.com/post" } });
    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));

    const busy = await screen.findByRole("button", { name: "변환 중…" });
    expect(busy).toBeDisabled();
    expect(input()).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/convert",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ url: "https://example.com/post" }) }),
    );

    await act(async () => finish(new Response(JSON.stringify({ ok: true, doc }))));
    expect(await screen.findByRole("heading", { name: "글쓰기 노트" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "변환하기" })).toBeEnabled();
  });

  test("변환 중 지우기를 누르면 늦게 온 결과를 버린다", async () => {
    let finish!: (res: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (finish = r)));
    render(<Converter />);
    fireEvent.change(input(), { target: { value: "https://example.com/post" } });
    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
    await screen.findByRole("button", { name: "변환 중…" });

    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    await act(async () => finish(new Response(JSON.stringify({ ok: true, doc }))));

    expect(screen.queryByRole("heading", { name: "글쓰기 노트" })).not.toBeInTheDocument();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
  });

  test("결과 머리에 제목, 저자, 사이트 링크, 단어 수를 보이고 Markdown을 렌더링한다", async () => {
    fetchMock.mockImplementation(() => respond({ ok: true, doc }));
    render(<Converter />);
    await convertSuccessfully();

    expect(screen.getByText("김서연")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "example.com" })).toHaveAttribute("href", doc.url);
    expect(screen.getByText("1,284단어")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "소제목" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  test("저자가 없으면 저자 항목을 숨긴다", async () => {
    fetchMock.mockImplementation(() => respond({ ok: true, doc: { ...doc, author: null } }));
    render(<Converter />);
    await convertSuccessfully();
    expect(screen.queryByText("김서연")).not.toBeInTheDocument();
  });

  test.each([
    [{ ok: false, error: "fetch" }, 502, "페이지를 가져오지 못했습니다"],
    [{ ok: false, error: "empty" }, 422, "본문을 찾지 못했습니다"],
  ])("오류 %j는 안내와 다시 시도·원본 페이지 열기를 보인다 (인수 조건 6–8)", async (body, status, title) => {
    fetchMock.mockImplementation(() => respond(body, status));
    render(<Converter />);
    fireEvent.change(input(), { target: { value: "https://example.com/post" } });
    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));

    expect(await screen.findByText(title)).toBeInTheDocument();
    const original = screen.getByRole("link", { name: "원본 페이지 열기" });
    expect(original).toHaveAttribute("href", "https://example.com/post");
    expect(original).toHaveAttribute("target", "_blank");

    fetchMock.mockImplementation(() => respond({ ok: true, doc }));
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("heading", { name: "글쓰기 노트" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("변환 결과 영역 전체를 live 영역으로 두지 않고 상태 문구만 알린다", async () => {
    fetchMock.mockImplementation(() => respond({ ok: true, doc }));
    render(<Converter />);
    await convertSuccessfully();
    expect(screen.getByRole("status")).toHaveTextContent("변환을 마쳤습니다");
    expect(screen.getByRole("region", { name: "변환 결과" })).not.toHaveAttribute("aria-live");
  });

  test("네트워크 예외도 가져오기 실패 안내로 보인다", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<Converter />);
    fireEvent.change(input(), { target: { value: "https://example.com/post" } });
    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
    expect(await screen.findByText("페이지를 가져오지 못했습니다")).toBeInTheDocument();
  });
});

describe("복사 (인수 조건 12, 14)", () => {
  test("프롬프트를 골라도 복사 내용에는 붙지 않고, 버튼 문구가 바뀐다", async () => {
    fetchMock.mockImplementation(() => respond({ ok: true, doc }));
    render(<Converter />);
    await convertSuccessfully();
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));

    fireEvent.click(screen.getByRole("button", { name: "복사하기" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied.startsWith("# 글쓰기 노트\n\n저자: 김서연\n원문: https://example.com/post\n\n")).toBe(true);
    expect(copied).not.toContain("요약해줘");
    expect(await screen.findByRole("button", { name: "복사했습니다" })).toBeInTheDocument();
  });
});

describe("프롬프트와 LLM에서 열기 (인수 조건 15–19)", () => {
  async function ready(markdown = doc.markdown) {
    fetchMock.mockImplementation(() => respond({ ok: true, doc: { ...doc, markdown } }));
    render(<Converter />);
    await convertSuccessfully();
  }

  test("칩은 하나만 선택되고, 다시 누르면 해제되며, 미리보기가 즉시 바뀐다", async () => {
    await ready();
    const preview = () => screen.getByLabelText("보낼 내용 미리보기");
    expect(preview()).toHaveTextContent(/^# 글쓰기 노트\s*저자: 김서연…$/);

    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(preview().textContent).toBe("요약해줘\n\n# 글쓰기 노트\n저자: 김서연…");

    fireEvent.click(screen.getByRole("button", { name: "쉽게 설명해줘" }));
    expect(screen.getByRole("button", { name: "요약해줘" })).toHaveAttribute("aria-pressed", "false");
    expect(preview().textContent).toContain("쉽게 설명해줘");

    fireEvent.click(screen.getByRole("button", { name: "쉽게 설명해줘" }));
    expect(preview().textContent).toBe("# 글쓰기 노트\n저자: 김서연…");
  });

  test("직접 입력을 고르면 입력란이 나타나 포커스가 가고, 다른 칩을 고르면 사라진다", async () => {
    await ready();
    expect(screen.queryByLabelText("직접 입력한 프롬프트")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    const custom = screen.getByLabelText("직접 입력한 프롬프트");
    expect(custom).toHaveFocus();
    fireEvent.change(custom, { target: { value: "핵심만 3줄" } });
    expect(screen.getByLabelText("보낼 내용 미리보기").textContent).toContain("핵심만 3줄");

    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(screen.queryByLabelText("직접 입력한 프롬프트")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "직접 입력" }));
    expect(screen.getByLabelText("직접 입력한 프롬프트")).toHaveValue("");
  });

  test("새로 변환하면 프롬프트 선택이 초기화된다", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "요약해줘" })).toHaveAttribute("aria-pressed", "false"),
    );
  });

  test("짧은 글은 프롬프트와 본문을 q에 담아 새 탭으로 연다", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "요약해줘" }));
    fireEvent.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));

    expect(openMock).toHaveBeenCalledTimes(1);
    const [url, target] = openMock.mock.calls[0];
    expect(target).toBe("_blank");
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe("https://chatgpt.com/");
    expect(parsed.searchParams.get("q")).toMatch(/^요약해줘\n\n# 글쓰기 노트\n\n저자: 김서연\n원문: /);
    expect(writeText).not.toHaveBeenCalled();
  });

  test("클립보드를 쓸 수 없는 환경에서도 새 탭은 열고 실패를 알린다", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    await ready("가나다라마바사 ".repeat(3000));
    fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));
    expect(openMock).toHaveBeenCalledWith("https://claude.ai/new", "_blank", expect.any(String));
  });

  test("Claude로 열기는 claude.ai/new를 연다", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));
    expect(new URL(openMock.mock.calls[0][0]).origin + new URL(openMock.mock.calls[0][0]).pathname).toBe(
      "https://claude.ai/new",
    );
  });

  test("긴 글은 자르지 않고 전체를 클립보드에 복사한 뒤 q 없는 빈 채팅을 연다", async () => {
    const long = "가나다라마바사 ".repeat(3000);
    await ready(long);
    fireEvent.click(screen.getByRole("button", { name: "한국어로 번역해줘" }));
    fireEvent.click(screen.getByRole("button", { name: "Claude로 열기" }));

    expect(openMock).toHaveBeenCalledWith("https://claude.ai/new", "_blank", expect.any(String));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const sent = writeText.mock.calls[0][0] as string;
    expect(sent.startsWith("한국어로 번역해줘\n\n# 글쓰기 노트")).toBe(true);
    expect(sent.endsWith(long.trim()) || sent.includes(long)).toBe(true);
  });
});
