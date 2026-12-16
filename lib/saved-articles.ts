import type { ConvertedDoc } from "@/lib/types";

/** `saved_articles` 테이블에서 읽은 행. */
export type SavedArticleRow = {
  id: string;
  url: string;
  title: string;
  author: string | null;
  site: string;
  words: number;
  markdown: string;
  saved_at: string;
};

/** 변환 결과와 같은 모양에 저장한 글의 id와 저장 시각을 더한 값. */
export type SavedArticle = ConvertedDoc & { id: string; savedAt: string };

/** 목록·상세 화면에서 읽는 열. `saved_articles`의 모든 열이다. */
export const SAVED_COLUMNS = "id, url, title, author, site, words, markdown, saved_at";

export function rowToSaved(row: SavedArticleRow): SavedArticle {
  const { saved_at, ...snapshot } = row;
  return { ...snapshot, savedAt: saved_at };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 시간 기준으로 시각을 달력 날짜로 환산한다. 서버 시간대와 상관없이 같은 값을 얻는다. */
function kst(date: Date) {
  const shifted = new Date(date.getTime() + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dayNumber: Math.floor(shifted.getTime() / DAY_MS),
  };
}

/** "오늘 오전 9:41에 저장", "어제 저장", "12월 12일에 저장" 같은 문구. */
export function savedAtLabel(iso: string, now: Date): string {
  const saved = kst(new Date(iso));
  const today = kst(now);

  if (saved.dayNumber === today.dayNumber) {
    const period = saved.hour < 12 ? "오전" : "오후";
    const hour = saved.hour % 12 === 0 ? 12 : saved.hour % 12;
    return `오늘 ${period} ${hour}:${String(saved.minute).padStart(2, "0")}에 저장`;
  }
  if (saved.dayNumber === today.dayNumber - 1) return "어제 저장";
  const year = saved.year === today.year ? "" : `${saved.year}년 `;
  return `${year}${saved.month}월 ${saved.day}일에 저장`;
}
