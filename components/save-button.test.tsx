import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { SaveButton } from "@/components/save-button";
import type { ConvertedDoc } from "@/lib/types";
import { fakeSupabase } from "@/test-utils/fake-supabase";

const doc: ConvertedDoc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 1284,
  markdown: "## 소제목",
};

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  createClient: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
  push: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

const ok = { data: null, error: null };
const failed = { data: null, error: { message: "network" } };

function useClient(results: Parameters<typeof fakeSupabase>[0]) {
  const fake = fakeSupabase(results);
  mocks.createClient.mockReturnValue(fake.client);
  return fake;
}

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.toast.mockReset();
  mocks.toast.error.mockReset();
  mocks.push.mockReset();
});

describe("로그인하지 않은 사용자 (인수 기준 10)", () => {
  test("저장 버튼 대신 로그인 안내와 로그인 이동이 보이고, 서버에는 아무것도 묻지 않는다", () => {
    render(<SaveButton doc={doc} signedIn={false} />);

    expect(screen.getByText("로그인하면 저장할 수 있어요")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("button", { name: /저장/ })).not.toBeInTheDocument();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});

describe("처음 저장 (인수 기준 1)", () => {
  test("저장을 누르면 저장하고 알린 뒤 '저장됨'이 되어 다시 누를 수 없다", async () => {
    const { calls } = useClient({ select: ok, upsert: ok });
    render(<SaveButton doc={doc} signedIn />);

    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    const saved = await screen.findByRole("button", { name: "저장됨" });
    expect(saved).toBeDisabled();
    expect(calls.upsert).toHaveLength(1);
    expect(mocks.toast).toHaveBeenCalledWith(
      "저장했습니다",
      expect.objectContaining({
        action: expect.objectContaining({ label: "저장한 글 보기" }),
      }),
    );
  });

  test("토스트의 '저장한 글 보기'는 목록으로 이동한다", async () => {
    useClient({ select: ok, upsert: ok });
    render(<SaveButton doc={doc} signedIn />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    const options = mocks.toast.mock.calls[0][1] as { action: { onClick: () => void } };
    options.action.onClick();
    expect(mocks.push).toHaveBeenCalledWith("/saved");
  });
});

describe("이미 저장한 주소 (인수 기준 6)", () => {
  test("'다시 저장'과 갱신 안내가 보이고, 누르면 갱신했다고 알린다", async () => {
    const { calls } = useClient({ select: { data: { id: "abc" }, error: null }, upsert: ok });
    render(<SaveButton doc={doc} signedIn />);

    const button = await screen.findByRole("button", { name: "다시 저장" });
    expect(
      screen.getByText(
        "이미 저장한 글입니다. 다시 저장하면 내용과 저장 시각이 새 변환 결과로 바뀝니다.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(button);

    expect(await screen.findByRole("button", { name: "갱신했습니다" })).toBeDisabled();
    expect(calls.upsert).toHaveLength(1);
    expect(mocks.toast).toHaveBeenCalledWith(
      "저장한 글을 갱신했습니다",
      expect.objectContaining({
        action: expect.objectContaining({ label: "저장한 글 보기" }),
      }),
    );
  });
});

describe("저장 실패 (인수 기준 11)", () => {
  test("이유를 알리고 버튼은 그대로 눌러 다시 시도할 수 있으며, 성공하면 안내가 사라진다", async () => {
    const first = useClient({ select: ok, upsert: failed });
    render(<SaveButton doc={doc} signedIn />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("저장하지 못했습니다");
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(first.calls.upsert).toHaveLength(1);

    const second = useClient({ select: ok, upsert: ok });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "저장됨" })).toBeDisabled();
    expect(second.calls.upsert).toHaveLength(1);
  });
});

describe("저장 직후에 늦게 도착한 조회 결과", () => {
  test("방금 저장한 글에 '이미 저장한 글입니다' 안내가 뜨지 않는다", async () => {
    let lateLookup!: (value: { data: unknown; error: null }) => void;
    const lookup = new Promise<{ data: unknown; error: null }>((resolve) => {
      lateLookup = resolve;
    });
    useClient({ select: lookup, upsert: ok });
    render(<SaveButton doc={doc} signedIn />);

    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    // 저장이 끝난 뒤에야 조회가 돌아오고, 방금 저장한 행을 찾는다.
    lateLookup({ data: { id: "abc" }, error: null });
    await waitFor(() => expect(screen.getByRole("button", { name: "저장됨" })).toBeDisabled());

    expect(screen.queryByText(/이미 저장한 글입니다/)).not.toBeInTheDocument();
  });
});

describe("변환 결과가 바뀔 때", () => {
  test("새 변환 결과에서는 저장됨 표시가 남지 않는다", async () => {
    useClient({ select: ok, upsert: ok });
    const { rerender } = render(<SaveButton key="a" doc={doc} signedIn />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    useClient({ select: ok, upsert: ok });
    rerender(<SaveButton key="b" doc={{ ...doc, url: "https://example.com/other" }} signedIn />);
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  });
});
