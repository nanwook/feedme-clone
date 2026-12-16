// @vitest-environment node
import { describe, expect, test } from "vitest";

import { extractPage } from "@/lib/server/extract";

const article = `<!doctype html><html><head>
<title>개발자의 글쓰기 | 예시 블로그</title>
<meta property="og:site_name" content="예시 블로그">
<meta name="author" content="김서연">
</head><body>
<nav><a href="/">홈</a><a href="/about">소개</a></nav>
<article>
<h1>개발자의 글쓰기</h1>
<p>코드 리뷰 코멘트를 세 문단으로 썼다가 지운 적이 있다. 하고 싶은 말은 "이 함수가 두 가지 일을 한다"였는데, 배경과 예외와 대안을 모두 앞에 깔다 보니 정작 그 문장이 맨 끝에 묻혀 있었다. 읽는 사람은 바쁘다. 첫 줄에서 무엇을 해야 하는지 알면 나머지는 근거로 읽힌다.</p>
<h2>결론을 첫 줄에 쓴다</h2>
<ul><li>요청이면 요청을 먼저 쓴다.</li><li>판단이면 판단을 먼저 쓴다.</li></ul>
<p>숫자와 이름을 쓴다. 형용사는 듣는 사람마다 다르게 해석된다. 숫자, 파일 이름, 함수 이름은 그렇지 않다. 한 코멘트에 하나만 쓰면 각각 해결 표시를 할 수 있다.</p>
</article>
<footer>© 예시 블로그 · 광고 문의</footer>
<script>document.title = "바뀐 제목"; document.body.append("스크립트로 추가된 문구")</script>
</body></html>`;

describe("extractPage (인수 조건 5)", () => {
  test("제목, 저자, 사이트, 단어 수, Markdown 본문을 돌려준다", async () => {
    const doc = await extractPage(article, "https://blog.example.com/post/1");
    expect(doc).not.toBeNull();
    expect(doc!.url).toBe("https://blog.example.com/post/1");
    expect(doc!.title).toContain("개발자의 글쓰기");
    expect(doc!.author).toBe("김서연");
    expect(doc!.site).toBeTruthy();
    expect(doc!.words).toBeGreaterThan(20);
    expect(doc!.markdown).toContain("## 결론을 첫 줄에 쓴다");
    expect(doc!.markdown).toMatch(/^- 요청이면/m);
  });

  test("메뉴와 푸터는 빠지고, 페이지의 스크립트는 실행하지 않는다", async () => {
    const doc = await extractPage(article, "https://blog.example.com/post/1");
    expect(doc!.markdown).not.toContain("광고 문의");
    expect(doc!.markdown).not.toContain("스크립트로 추가된 문구");
  });

  test("저자를 찾지 못하면 author가 null이다 (인수 조건 9)", async () => {
    const html = article.replace('<meta name="author" content="김서연">', "");
    const doc = await extractPage(html, "https://blog.example.com/post/1");
    expect(doc!.author).toBeNull();
  });

  test("본문이 비어 있으면 null (인수 조건 7)", async () => {
    const html =
      '<html><head><title>앱</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>';
    expect(await extractPage(html, "https://app.example.com/")).toBeNull();
  });
});
