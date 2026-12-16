import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { DeleteArticleButton } from "@/components/delete-article-button";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const article = { id: "abc", title: "프로덕션에서 N+1 쿼리를 잡아낸 과정" };

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("sonner", () => ({ toast: mocks.toast }));

const onDeleted = vi.fn();

function setup(results: Parameters<typeof fakeSupabase>[0]) {
  const fake = fakeSupabase(results);
  mocks.createClient.mockReturnValue(fake.client);
  render(<DeleteArticleButton article={article} onDeleted={onDeleted} />);
  return fake;
}

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.toast.mockReset();
  mocks.toast.error.mockReset();
  onDeleted.mockReset();
});

describe("삭제 확인 (인수 기준 7)", () => {
  test("삭제를 누르면 글 제목을 담은 확인 창이 뜨고, 확인 전에는 지우지 않는다", async () => {
    const { calls } = setup({ delete: { data: [{ id: "abc" }], error: null } });
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("이 글을 삭제할까요?");
    expect(dialog).toHaveTextContent("프로덕션에서 N+1 쿼리를 잡아낸 과정");
    expect(dialog).toHaveTextContent("삭제하면 되돌릴 수 없고");
    expect(calls.delete).toBeUndefined();
  });

  test("취소하면 닫히고 지우지 않는다", async () => {
    const { calls } = setup({ delete: { data: [{ id: "abc" }], error: null } });
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    fireEvent.click(await screen.findByRole("button", { name: "취소" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(calls.delete).toBeUndefined();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  test("확인하면 그 글을 지우고 알린 뒤 호출한 쪽에 알려 준다", async () => {
    const { calls } = setup({ delete: { data: [{ id: "abc" }], error: null } });
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "삭제하기" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(calls.eq).toEqual([["id", "abc"]]);
    expect(mocks.toast).toHaveBeenCalledWith("삭제했습니다");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  test("지우지 못하면 이유를 알리고 호출한 쪽에는 알리지 않는다", async () => {
    setup({ delete: { data: [], error: null } });
    fireEvent.click(screen.getByRole("button", { name: /삭제/ }));
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "삭제하기" }));

    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledWith("삭제하지 못했습니다", expect.anything()));
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
