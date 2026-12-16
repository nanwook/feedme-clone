import { expect, test } from "@playwright/test";

const doc = {
  url: "https://example.com/post",
  title: "글쓰기 노트",
  author: "김서연",
  site: "example.com",
  words: 1284,
  markdown: "## 소제목\n\n본문 문단",
};

test("URL을 변환해 결과를 보고 프롬프트와 함께 ChatGPT를 연다", async ({ page, context }) => {
  await page.route("**/api/convert", (route) =>
    route.fulfill({ json: { ok: true, doc } }),
  );
  // 외부 서비스에는 실제로 접속하지 않고 새 탭의 주소만 확인한다.
  await context.route("https://chatgpt.com/**", (route) =>
    route.fulfill({ body: "ok", contentType: "text/html" }),
  );
  await page.goto("/");
  await expect(page).toHaveTitle(/feedme/);

  await page.getByLabel("페이지 URL").fill(doc.url);
  await page.getByRole("button", { name: "변환하기" }).click();
  await expect(page.getByRole("heading", { name: doc.title })).toBeVisible();

  await page.getByRole("button", { name: "요약해줘" }).click();
  const popup = context.waitForEvent("page");
  await page.getByRole("button", { name: "ChatGPT로 열기" }).click();
  const opened = await popup;
  await opened.waitForLoadState();
  const url = new URL(opened.url());
  expect(url.origin).toBe("https://chatgpt.com");
  expect(url.searchParams.get("q")).toContain("요약해줘\n\n# 글쓰기 노트");
});

test("다크 모드 선택은 새로고침 뒤에도 유지된다", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("switch", { name: "다크 모드" });
  await expect(toggle).not.toBeChecked();

  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(toggle).toBeChecked();
});
