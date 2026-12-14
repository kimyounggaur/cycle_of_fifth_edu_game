// 음을 다루는 법 (설계서 8-1). 음은 '5도 줄 번호' 하나로 다룬다: … B♭=−2, F=−1, C=0, G=1, D=2, A=3, E=4, B=5, F♯=6 …
// 파이썬의 %와 //는 음수에서 자바스크립트와 달라서 mod와 Math.floor로 쓴다(8-4의 3).
import type { Hour, Lof } from "./types";

/** 음수에서도 0 이상으로 나오는 나머지 (파이썬의 %) */
export const mod = (x: number, m: number): number => ((x % m) + m) % m;
/** 음수에서도 내림하는 몫 (파이썬의 //) */
export const fdiv = (x: number, m: number): number => Math.floor(x / m);

const LET = "FCGDAEB";
export const ALPHA = "CDEFGAB";
const BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 음 이름: 글자는 "FCGDAEB"[(n+1) mod 7], 변화표는 ⌊(n+1)/7⌋개 */
export function name(n: Lof): string {
  const L = LET[mod(n + 1, 7)];
  const acc = fdiv(n + 1, 7);
  return L + (acc > 0 ? "♯".repeat(acc) : "♭".repeat(-acc));
}

/** 건반의 음높이 이름(0~11) */
export function pc(n: Lof): number {
  return mod(BASE[LET[mod(n + 1, 7)]] + fdiv(n + 1, 7), 12);
}

/** 자리(시): n mod 12, 0이 12시 */
export function hour(n: Lof): Hour {
  return mod(n, 12);
}

export function htxt(h: number): string {
  const x = mod(h, 12);
  return x === 0 ? "12시" : `${x}시`;
}

/** 자리 → 기본 이름의 5도 줄 번호 (6시는 F♯) */
export function canon(h: number): Lof {
  const x = mod(h, 12);
  return x <= 6 ? x : x - 12;
}

/** 자리의 기본 이름 */
export function plate(h: number): string {
  return name(canon(h));
}

/** 쌍둥이 자리(5·6·7시)의 다른 이름 */
export const TWIN: Record<number, number> = { 5: -7, 6: -6, 7: 7 };

export function sig(t: number): string {
  return t === 0 ? "조표 없음" : t > 0 ? `♯ ${t}개` : `♭ ${-t}개`;
}

export const maj = (t: Lof): string => name(t) + "장조";
export const mnr = (m: Lof): string => name(m) + "단조";

const KO: Record<string, string> = { C: "다", D: "라", E: "마", F: "바", G: "사", A: "가", B: "나" };

/** 한글 조 이름 (다장조, 내림나장조, 올림바단조 …) */
export function koKey(n: Lof, minor = false): string {
  const nm = name(n);
  const pre = nm.includes("♯") ? "올림" : nm.includes("♭") ? "내림" : "";
  return pre + KO[nm[0]] + (minor ? "단조" : "장조");
}

export const SOL = ["파", "도", "솔", "레", "라", "미", "시"];
export const RN = ["IV", "I", "V", "ii", "vi", "iii", "vii°"];
export const ORD = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째"];
export const QUAL3 = ["장", "장", "장", "단", "단", "단", "감"];
export const SUF3: Record<string, string> = { 장: "", 단: "m", 감: "dim" };
export const SUF7 = ["M7", "M7", "7", "m7", "m7", "m7", "m7(♭5)"];
export const NTH = ["첫", "두", "세", "네", "다섯", "여섯", "일곱"];
export const SHARP_ORDER = "FCGDAEB".split("");
export const FLAT_ORDER = "BEADGCF".split("");

/** 장조 t의 부채: 5도 줄 번호 일곱 개 (파 도 솔 레 라 미 시) */
export function fan(t: Lof): Lof[] {
  return Array.from({ length: 7 }, (_, i) => t - 1 + i);
}

/** 장조 t의 부채 slot째 칸의 3화음 이름 */
export function triad(t: Lof, slot: number): string {
  return name(t - 1 + slot) + SUF3[QUAL3[slot]];
}

/** 장조 t의 부채 slot째 칸의 7화음 이름 */
export function seventh(t: Lof, slot: number): string {
  return name(t - 1 + slot) + SUF7[slot];
}

/** 같은 글자에 반음 다른 이름 (5도 문제의 오답 보기) */
export function variantName(n: Lof): string {
  const L = name(n)[0];
  const acc = fdiv(n + 1, 7);
  if (acc > 0) return L + "♯".repeat(acc - 1);
  if (acc < 0) return L + "♭".repeat(-acc - 1);
  return L + ("CF".includes(L) ? "♯" : "♭");
}
