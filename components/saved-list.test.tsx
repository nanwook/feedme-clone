import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { SavedList, type SavedListItem } from "@/components/saved-list";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
  refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }),
}));

const items: SavedListItem[] = [
  {
    id: "id-1",
    title: "Next.js 16에서 바뀐 캐싱 모델을 한 번에 정리하기",
    site: "nextjs.org",
    author: "Next.js 팀",
    words: 3420,
    savedLabel: "오늘 오전 9:41에 저장",
  },
  {
    id: "id-2",
    title: "Markdown 문법 치트시트",
    site: "developer.mozilla.org",
    author: null,
    words: 940,
    savedLabel: "12월 9일에 저장",
  },
];

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.toast.mockReset();
  mocks.toast.error.mockReset();
  mocks.refresh.mockReset();
});

describe("저장한 글 목록 (인수 기준 2, 3)", () => {
  test("항목마다 제목, 사이트, 저자, 단어 수, 저장 시각이 보이고 상세로 이어진다", () => {
    render(<SavedList items={items} />);

    const first = screen.getByRole("link", { name: /Next\.js 16에서 바뀐 캐싱 모델/ });
    expect(first).toHaveAttribute("href", "/saved/id-1");
    expect(first).toHaveTextContent("nextjs.org");
    expect(first).toHaveTextContent("Next.js 팀");
    expect(first).toHaveTextContent("3,420단어");
    expect(first).toHaveTextContent("오늘 오전 9:41에 저장");
  });

  test("저자가 없는 글은 저자 자리를 비워 둔다", () => {
    render(<SavedList items={items} />);
    const second = screen.getByRole("link", { name: /Markdown 문법 치트시트/ });
    expect(second).toHaveTextContent("developer.mozilla.org");
    expect(second).toHaveTextContent("940단어");
    expect(second).not.toHaveTextContent("null");
  });

  test("받은 순서 그대로 보인다", () => {
    render(<SavedList items={items} />);
    const titles = screen.getAllByRole("link").map((a) => a.textContent ?? "");
    expect(titles[0]).toContain("Next.js 16");
    expect(titles[1]).toContain("Markdown");
  });

  test("저장한 글이 없으면 빈 상태 안내와 변환하러 가기가 보인다", () => {
    render(<SavedList items={[]} />);
    expect(screen.getByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "변환하러 가기" })).toHaveAttribute("href", "/");
  });
});

describe("목록에서 삭제 (인수 기준 7)", () => {
  test("확인하면 그 줄만 사라지고 서버 화면을 새로 받는다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({ delete: { data: [{ id: "id-2" }], error: null } }).client,
    );
    render(<SavedList items={items} />);

    fireEvent.click(screen.getByRole("button", { name: "삭제: Markdown 문법 치트시트" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제하기" }));

    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /Markdown 문법 치트시트/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: /Next\.js 16/ })).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  test("마지막 글을 지우면 빈 상태가 된다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({ delete: { data: [{ id: "id-2" }], error: null } }).client,
    );
    render(<SavedList items={[items[1]]} />);

    fireEvent.click(screen.getByRole("button", { name: "삭제: Markdown 문법 치트시트" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제하기" }));

    expect(await screen.findByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
  });

  test("지우지 못하면 줄이 그대로 남는다", async () => {
    mocks.createClient.mockReturnValue(
      fakeSupabase({ delete: { data: [], error: null } }).client,
    );
    render(<SavedList items={items} />);

    fireEvent.click(screen.getByRole("button", { name: "삭제: Markdown 문법 치트시트" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제하기" }));

    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalled());
    // 실패하면 확인 창이 열린 채라 뒤쪽 화면은 접근성 트리에서 가려져 있다. 그래서 hidden까지 찾는다.
    expect(
      screen.getByRole("link", { name: /Markdown 문법 치트시트/, hidden: true }),
    ).toBeInTheDocument();
  });
});
