// 난수와 뽑기 (설계서 8-3, 부록 D). 규칙 모형 model.py의 mulberry32·ri·pick·shuffled와 같은 값이 나와야 한다.
import type { Rng } from "./types";

export const BASE_SEED = 20261210;

/** mulberry32. 부록 D의 자바스크립트 기준 구현 그대로다 */
export function mulberry32(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0 이상 n 미만의 정수 하나 */
export function ri(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

export function pick<T>(rng: Rng, xs: readonly T[]): T {
  return xs[ri(rng, xs.length)];
}

/** 뒤에서부터 j = ⌊rng() × (i+1)⌋와 맞바꾸는 섞기. 다른 섞기를 쓰면 보기의 차례가 달라진다 */
export function shuffled<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = ri(rng, i + 1);
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/** R-02의 시드. 판 순번은 1-1이 1, 꼭대기 방이 16, 복습은 100 + 층 */
export function seedFor(stageNo: number, round: number): number {
  return (BASE_SEED + 1009 * stageNo + 7919 * round) >>> 0;
}
