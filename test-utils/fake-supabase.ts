import { vi } from "vitest";

import type { SavedArticlesClient } from "@/lib/saved-articles-db";

export type FakeResult = { data: unknown; error: { message: string } | null };
type Op = "select" | "upsert" | "delete";

/**
 * Supabase 쿼리 빌더에서 `saved_articles`가 쓰는 부분만 흉내 낸다.
 * 어떤 작업(select·upsert·delete)으로 시작했는지에 따라 미리 정해 둔 결과를 돌려주고,
 * 메서드 호출 인자를 `calls`에 기록한다.
 */
export function fakeSupabase(results: Partial<Record<Op, FakeResult | Promise<FakeResult>>>) {
  const calls: Record<string, unknown[][]> = {};
  const record = (name: string, args: unknown[]) => {
    (calls[name] ??= []).push(args);
  };

  function chain() {
    let op: Op | null = null;
    const start = (next: Op) => {
      op ??= next;
    };
    const result = (): FakeResult | Promise<FakeResult> =>
      results[op ?? "select"] ?? { data: null, error: null };
    const builder: Record<string, unknown> = {
      select: (...a: unknown[]) => (record("select", a), start("select"), builder),
      eq: (...a: unknown[]) => (record("eq", a), builder),
      delete: (...a: unknown[]) => (record("delete", a), start("delete"), builder),
      upsert: (...a: unknown[]) => (record("upsert", a), start("upsert"), builder),
      maybeSingle: () => Promise.resolve(result()),
      then: (resolve: (value: FakeResult) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return builder;
  }

  const from = vi.fn((table: string) => {
    record("from", [table]);
    return chain();
  });
  return { client: { from } as unknown as SavedArticlesClient, calls, from };
}
