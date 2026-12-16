import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Converter } from "@/components/converter";
import type { ConvertedDoc } from "@/lib/types";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const doc: ConvertedDoc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 1284,
  markdown: "## 소제목\n\n본문 문단",
};

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const fetchMock = vi.fn();

async function convert() {
  fireEvent.change(screen.getByLabelText("페이지 URL"), {
    target: { value: "https://example.com/post" },
  });
  fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
  await screen.findByRole("heading", { name: "글쓰기 노트" });
}

beforeEach(() => {
  mocks.createClient.mockReset();
  fetchMock
    .mockReset()
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ ok: true, doc }), { status: 200 })),
    );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("변환 결과의 저장 (인수 기준 1, 10)", () => {
  test("로그인한 사용자의 결과 카드에는 저장 버튼이 복사·다운로드보다 먼저 있다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({ select: { data: null, error: null } }).client,
    );
    render(<Converter signedIn />);
    await convert();

    const buttons = screen
      .getAllByRole("button")
      .map((b) => b.textContent)
      .filter((t) => ["저장", "복사하기", ".md 다운로드"].includes(t ?? ""));
    expect(buttons).toEqual(["저장", "복사하기", ".md 다운로드"]);
  });

  test("로그인하지 않은 사용자에게는 로그인 안내가 보이고 복사·다운로드는 그대로다", async () => {
    render(<Converter signedIn={false} />);
    await convert();

    expect(screen.getByText("로그인하면 저장할 수 있어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "복사하기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ".md 다운로드" })).toBeInTheDocument();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  test("새로 변환하면 이전 결과의 '저장됨' 표시가 남지 않는다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({
        select: { data: null, error: null },
        upsert: { data: null, error: null },
      }).client,
    );
    render(<Converter signedIn />);
    await convert();
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    fireEvent.click(screen.getByRole("button", { name: "변환하기" }));
    await screen.findByRole("button", { name: "저장" });
  });
});
