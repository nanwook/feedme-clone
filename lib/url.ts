/** http:// 또는 https://로 시작하는, 호스트가 있는 웹 주소인지 본다. */
export function isWebUrl(input: string): boolean {
  const value = input.trim();
  if (!/^https?:\/\/[^\s/]/i.test(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !!url.hostname;
  } catch {
    return false;
  }
}
