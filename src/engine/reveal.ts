// 판정 뒤의 시계판 (설계서 5-5), 방향 화살표의 양 끝, 건반 띠의 불.
// 규칙 모형 reveal.py를 옮겼다. board.ts가 '풀기 전'의 판이라면 이 파일은 '풀고 난 뒤'의 판이다.
import { boardView, visibleNames } from "./board";
import { hour, koKey, maj, mnr, name, pc, sig } from "./music";
import type { BoardView, Hour, Lof, Question, Slot } from "./types";

export interface RevealView {
  /** 자리마다 보이는 이름들 (첫째가 큰 글자, 둘째는 작은 글자) */
  names: string[][];
  /** 부채 첫째 칸(파)의 자리. 부채가 없으면 null */
  fanStart: Hour | null;
  hand: Hour | null;
  small: Hour | null;
  /** 가운데 이름표의 두 줄 */
  label: [string, string] | null;
  /** 정답 표시(초록 테와 ✔)를 달 칸 */
  correct: Hour[];
  /** 길 따라 불을 켤 칸의 차례 */
  chain: Hour[] | null;
  lit: Hour[];
  order: Record<number, number>;
  /** Q-09: 풀이와 함께 보여 줄 오선의 조표 (장조의 으뜸음) */
  staff: Lof | null;
}

const CHAIN21: Record<string, number[]> = { "2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1] };

/** 방향 화살표의 출발 칸과 도착 칸 (Q-01, Q-10) */
export function arrowEnds(q: Question): [Hour, Hour] | null {
  const p = q.params;
  if (q.type === "Q-01") return [hour(p.n0 as number), hour((p.n0 as number) + (p.d as number))];
  if (q.type === "Q-10") {
    const t1 = p.t1 as number;
    return p.d === 1 ? [hour(t1 + 5), hour(t1 + 6)] : [hour(t1 - 1), hour(t1 - 2)];
  }
  return null;
}

/** 건반 띠(F부터 한 옥타브 반)에서 불을 켤 반음 번호 0~19. 건반 띠가 없는 문제는 null */
export function rulerKey(q: Question): number | null {
  if (!q.ruler) return null;
  const i = (((pc(q.params.n0 as number) - 5) % 12) + 12) % 12;
  return q.params.d === 1 ? i : i + 12 <= 19 ? i + 12 : i;
}

/** 가운데 이름표의 두 줄: [조 이름, 한글 이름 · 조표]. t는 장조의 으뜸음(5도 줄 번호) */
export function keyLabel(t: Lof, minor: boolean, pair: boolean): [string, string] {
  if (pair) return [maj(t), `${mnr(t + 3)} · ${sig(t)}`]; // 나란한 짝을 함께 보여 주는 문제
  if (minor) return [mnr(t + 3), `${koKey(t + 3, true)} · ${sig(t)}`];
  return [maj(t), `${koKey(t)} · ${sig(t)}`];
}

/** 판정 뒤에 보이는 시계판: 가림을 풀고, 정답 칸·바늘·부채·가운데 이름표를 켠다. 낱말(Q-05)은 null */
export function revealView(q: Question, slot?: Slot): RevealView | null {
  const ty = q.type;
  if (ty === "Q-05") return null;
  const p = q.params;
  const H = hour;
  const N = name;
  const day = boardView({ ...q, hide: "none" }, slot) as BoardView;
  const ab: BoardView = { ...day, ask: [], lit: { ...day.lit }, order: { ...day.order }, gone: [...day.gone] };
  const over: Record<number, string[]> = {}; // 칸에 적을 이름을 문제의 표기로 바꾼다
  let ok: Hour[] = [];
  let chain: Hour[] | null = null;
  let key: [Lof, boolean, boolean] | null = null; // (t, 단조인가, 짝인가)
  const a = q.answer;
  const cell = a.kind === "cell" ? a.hour : -1;
  if (ty === "Q-01") {
    const h = H((p.n0 as number) + (p.d as number));
    if (ab.only !== null && !ab.only.includes(h)) ab.only = [...ab.only, h];
    over[h] = [N((p.n0 as number) + (p.d as number))];
    ok = [h];
  } else if (ty === "Q-02" || ty === "Q-03") ok = [p.h as number];
  else if (ty === "Q-04") {
    ab.gone = [];
    ab.tray = null;
    ok = [...(p.hours as number[])];
  } else if (ty === "Q-06" || ty === "Q-09") key = [p.t as number, p.minor as boolean, false];
  else if (ty === "Q-07") {
    key = [p.t as number, p.minor as boolean, false];
    ok = [cell];
  } else if (ty === "Q-10") {
    key = [(p.t1 as number) + (p.d as number), false, false];
    ok = [day.ask[0]];
  } else if (ty === "Q-11") {
    key = [p.t as number, false, true];
    ok = [cell];
  } else if (ty === "Q-12") {
    key = [(p.t as number) - 3, false, true];
    if (p.v === "b") ok = [cell];
  } else if (ty === "Q-14" || ty === "Q-17") {
    key = [p.t as number, false, false];
    ok = [cell];
  } else if (ty === "Q-15" || ty === "Q-16") key = [p.t as number, false, false];
  else if (ty === "Q-18" && p.v === "a") {
    key = [p.t as number, false, false];
    ok = a.kind === "cells" ? [...a.hours].sort((x, y) => x - y) : [];
  } else if (ty === "Q-19") {
    const n = p.n as number;
    ok = [cell];
    if (p.v === "a") chain = [H(n), H(n - 1)];
    else if (p.v === "b") key = [n, false, false];
    else chain = [H(n + 2), H(n + 1), H(n)];
  } else if (ty === "Q-20") {
    const t = p.t as number;
    if (p.kind !== "딸림") key = [t, false, false];
    const seq = a.kind === "sequence" ? a.hours : [];
    chain = [...seq];
    ok = [...seq];
  } else if (ty === "Q-21") {
    const t = p.t as number;
    const bi = p.bi as number;
    const ch = CHAIN21[p.kind as string];
    chain = ch.map((sl) => H(t - 1 + sl));
    ok = [chain[bi]];
    over[chain[bi]] = [N(t - 1 + ch[bi])];
  } else if (ty === "Q-22") {
    key = [p.t as number, false, false];
    ok = [cell];
    chain = [cell, H(p.target as number)];
  } else if (ty === "Q-23") {
    const n = p.n as number;
    ok = [cell];
    if (p.v === "a") chain = [H(n), cell];
    else {
      key = [n, false, false];
      chain = [H(p.y as number), cell];
    }
  }
  let hand: Hour | null = null;
  let small: Hour | null = null;
  let fanStart: Hour | null = null;
  let label: [string, string] | null = null;
  if (key !== null) {
    const [t, minor, pair] = key;
    ab.fan = t;
    ab.hand = t;
    ab.small = minor || pair ? t : null;
    hand = H(t);
    fanStart = H(t - 1);
    small = minor || pair ? H(t + 3) : null;
    label = keyLabel(t, minor, pair);
  } else {
    ab.fan = null;
    ab.hand = null;
    ab.small = null;
  }
  const vis = visibleNames(ab);
  const names = vis.map((v, h) => over[h] ?? v);
  const order: Record<number, number> = {};
  for (const [h, n] of Object.entries(ab.order)) order[Number(h)] = n;
  return {
    names,
    fanStart,
    hand,
    small,
    label,
    correct: ok,
    chain,
    lit: Object.keys(ab.lit)
      .map(Number)
      .sort((x, y) => x - y),
    order,
    staff: ty === "Q-09" ? (p.t as number) : null,
  };
}
