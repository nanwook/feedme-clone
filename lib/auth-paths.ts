// 로그인해야 접근할 수 있는 경로. 이 목록 밖의 경로는 공개다.
export const PROTECTED_PATHS = ["/settings", "/saved"];

// 로그인·가입 뒤에 보내는 기본 목적지.
export const DEFAULT_AFTER_AUTH_PATH = "/";

// `next` 쿼리로 받은 값이 앱 안의 경로일 때만 쓰고, 아니면 fallback으로 돌린다.
// 외부 주소나 `//evil.com` 같은 값으로 리다이렉트되는 것을 막는다.
export function safeNextPath(
  next: string | null | undefined,
  fallback: string = DEFAULT_AFTER_AUTH_PATH,
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
