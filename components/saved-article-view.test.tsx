import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { SavedArticleView } from "@/components/saved-article-view";
import type { SavedArticle } from "@/lib/saved-articles";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const article: SavedArticle = {
  id: "id-1",
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 1284,
  markdown: "## 소제목\n\n저장해 둔 본문 문단",
  savedAt: "2026-12-16T00:41:00Z",
};

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.push.mockReset();
  mocks.refresh.mockReset();
  mocks.toast.mockReset();
});

describe("저장한 글 상세 (인수 기준 4, 5)", () => {
  test("저장한 제목, 저자, 사이트 링크, 단어 수, 저장 시각, 본문을 보인다", () => {
    render(<SavedArticleView article={article} savedLabel="오늘 오전 9:41에 저장" />);

    expect(screen.getByRole("heading", { name: "글쓰기 노트" })).toBeInTheDocument();
    expect(screen.getByText("김서연")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "example.com" })).toHaveAttribute(
      "href",
      "https://example.com/post",
    );
    expect(screen.getByText("1,284단어")).toBeInTheDocument();
    expect(screen.getByText("오늘 오전 9:41에 저장")).toBeInTheDocument();
    expect(screen.getByText("저장해 둔 본문 문단")).toBeInTheDocument();
  });

  test("목록으로 돌아가는 링크와 복사·다운로드·LLM 열기 동작이 있다", () => {
    render(<SavedArticleView article={article} savedLabel="오늘 오전 9:41에 저장" />);

    expect(screen.getByRole("link", { name: /저장한 글/ })).toHaveAttribute("href", "/saved");
    expect(screen.getByRole("button", { name: "복사하기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ".md 다운로드" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ChatGPT로 열기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Claude로 열기" })).toBeInTheDocument();
  });

  test("변환 결과에 없는 저장 버튼은 없다", () => {
    render(<SavedArticleView article={article} savedLabel="오늘 오전 9:41에 저장" />);
    expect(screen.queryByRole("button", { name: "저장" })).not.toBeInTheDocument();
  });
});

describe("상세에서 삭제 (인수 기준 7)", () => {
  test("삭제를 확인하면 목록으로 돌아간다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({ delete: { data: [{ id: "id-1" }], error: null } }).client,
    );
    render(<SavedArticleView article={article} savedLabel="오늘 오전 9:41에 저장" />);

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제하기" }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/saved"));
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
