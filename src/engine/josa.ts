// 조사 붙이기와 문장 틀 채우기 (설계서 12-1). 조사는 읽는 소리로 고른다.

/** 읽는 소리가 받침으로 끝나는가 */
export function batchim(text: string): boolean {
  const s = text.trim();
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (s.endsWith("(♭5)")) return false; // 플랫 파이브
  if (ch === "7") return true; // 세븐
  if (ch === "♯" || ch === "♭") return true; // 샵, 플랫
  if (s.endsWith("dim")) return false; // 디미니시
  if (ch === "m") return false; // 마이너
  if ("ABCDEFG".includes(ch)) return false; // 에이 비 씨 디 이 에프 지
  if (ch >= "0" && ch <= "9") return "013678".includes(ch); // 영 일 삼 육 칠 팔
  return false;
}

/** ㄹ 받침으로 끝나는가 ('으로/로'에서만 쓴다). 7은 '세븐'으로 읽으므로 아니다 */
export function rieul(text: string): boolean {
  const s = text.trim();
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 8;
  return ch === "1" || ch === "8";
}

/** 낱말에 조사 짝("은/는")의 알맞은 쪽을 붙인다 */
export function josa(word: string, pair: string): string {
  const [a, b] = pair.split("/");
  if (pair === "으로/로" && rieul(word)) return word + b;
  return word + (batchim(word) ? a : b);
}

/** 틀의 {X}와 {X|은/는}을 값으로 채운다 */
export function fmt(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_all, key: string, pair?: string) => {
    if (!(key in values)) throw new Error(`틀에 채울 값이 없어요: {${key}} — ${template}`);
    const v = String(values[key]);
    return pair ? josa(v, pair) : v;
  });
}
