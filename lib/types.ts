export type ConvertedDoc = {
  /** 사용자가 입력한 원문 주소 */
  url: string;
  title: string;
  author: string | null;
  site: string;
  words: number;
  markdown: string;
};

export type ConvertErrorKind = "invalid" | "fetch" | "empty";

export type ConvertResponse =
  | { ok: true; doc: ConvertedDoc }
  | { ok: false; error: ConvertErrorKind };
