// 엔진 테스트가 함께 쓰는 도구: 규칙 모형 checks.py·board.py의 검사를 옮겼다.
import { boardView, givens, lantern, visibleNames } from "@/engine/board";
import { FLAT_ORDER, SHARP_ORDER, TWIN, hour, htxt, name, plate } from "@/engine/music";
import { pick, ri, shuffled } from "@/engine/rng";
import type { Answer, Lantern, Question, Rng, Slot } from "@/engine/types";

export function must(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 글 안에 낱말 token이 따로 떨어져 나오는가 (C가 'C장조' 안의 C와 헷갈리지 않게 앞뒤를 본다) */
export function hasToken(text: string, token: string): boolean {
  return new RegExp("(?<![A-Za-z♯♭0-9])" + escapeRe(token) + "(?![A-Za-z♯♭0-9(])").test(text);
}

/** 첫 오답 안내에 나오면 안 되는 말: 정답, 정답 자리의 시, 정답 자리의 이름 (R-06) */
export function secretsOf(q: Question): string[] {
  const sec = [...q.secrets];
  if (q.answer.kind === "cell") {
    const h = q.answer.hour;
    sec.push(plate(h));
    if (h in TWIN) sec.push(name(TWIN[h]));
  }
  if (q.answer.kind === "cells") for (const h of q.answer.hours) sec.push(plate(h));
  return sec;
}

function permutations<T>(xs: T[], k = xs.length): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  xs.forEach((x, i) => {
    const rest = [...xs.slice(0, i), ...xs.slice(i + 1)];
    for (const p of permutations(rest, k - 1)) out.push([x, ...p]);
  });
  return out;
}

const uniqueBy = <T>(xs: T[], key: (x: T) => string): T[] => [...new Map(xs.map((x) => [key(x), x])).values()];

/** 고를 수 있는 응답의 표본(checks.py의 대표 응답과 같은 생각) */
export function responsesOf(q: Question, rng: Rng): Answer[] {
  const a = q.answer;
  switch (q.input) {
    case "choice":
      return (q.options ?? []).map((value) => ({ kind: "choice", value }));
    case "cell":
      return Array.from({ length: 12 }, (_, hour) => ({ kind: "cell", hour }));
    case "cells": {
      const out: Answer[] = [];
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) out.push({ kind: "cells", hours: [i, j] });
      return out;
    }
    case "tray":
      return permutations(q.params.hours as number[]).map((hours) => ({ kind: "tray", hours }));
    case "sequence": {
      if (a.kind !== "sequence") throw new Error("답의 꼴이 달라요");
      const ans = a.hours;
      const n = ans.length;
      const lists: number[][] = [
        ans,
        [...ans].reverse(),
        [...ans.slice(1), ans[0]],
        Array.from({ length: n }, (_, i) => (ans[0] + i) % 12),
        Array.from({ length: n }, (_, i) => (((ans[0] + 1 - i) % 12) + 12) % 12),
        [ans[0], ...[...ans.slice(1)].reverse()],
      ];
      for (let k = 0; k < 14; k++) lists.push(shuffled(rng, Array.from({ length: 12 }, (_, i) => i)).slice(0, n));
      return uniqueBy(lists, (l) => l.join(",")).map((hours) => ({ kind: "sequence", hours }));
    }
    case "signature": {
      if (a.kind !== "signature") throw new Error("답의 꼴이 달라요");
      const { sharp, letters: seq } = a;
      const order = sharp ? SHARP_ORDER : FLAT_ORDER;
      const other = sharp ? FLAT_ORDER : SHARP_ORDER;
      const list: [boolean, string[]][] = [
        [sharp, seq],
        [!sharp, seq],
        [sharp, [...seq].reverse()],
        [sharp, order.slice(0, seq.length + 1)],
        [sharp, order.slice(0, Math.max(1, seq.length - 1))],
        [!sharp, other.slice(0, seq.length)],
        [sharp, other.slice(0, seq.length)],
      ];
      for (let k = 0; k < 10; k++) {
        const len = 1 + ri(rng, 7);
        list.push([pick(rng, [true, false]), shuffled(rng, "CDEFGAB".split("")).slice(0, len)]);
      }
      return uniqueBy(list, ([s, l]) => `${s}|${l.join("")}`).map(([s, l]) => ({ kind: "signature", sharp: s, letters: l }));
    }
  }
}

/** 시계판이 정답을 드러내지 않고, 문제에 나온 이름을 판에서 찾을 수 있는지 본다 (board.py의 check). 등불이 켜 줄 것을 돌려준다 */
export function checkBoard(q: Question, slot?: Slot): Lantern {
  const b = boardView(q, slot);
  const where = `${q.type} ${q.key} ${q.hide}`;
  if (b === null) {
    must(q.type === "Q-05", `판이 없는 문제는 낱말뿐이어야 함: ${where}`);
    return null;
  }
  const vis = visibleNames(b);
  const night = q.hide === "night";
  if (q.type === "Q-02" || q.type === "Q-03") must(night, `이름을 묻는 문제는 밤이어야 함: ${where}`);
  if (night) {
    must(b.hand === null && b.small === null && b.fan === null, `밤에는 바늘과 부채가 없어야 함: ${where}`);
    must(
      vis.every((names, h) => names.length === 0 || h in b.lit),
      `밤에는 불을 켜 준 칸만 이름이 보여야 함: ${where}`,
    );
  }
  if (q.hide === "fan") must(b.fan === null, `부채 가림: ${where}`);
  for (const h of b.ask) must(vis[h].length === 0, `물음표 칸에 이름이 보임: ${where}`);
  const marked = new Set([...Object.keys(b.lit), ...b.ask, ...Object.keys(b.order)].map(Number));
  const a = q.answer;
  if (a.kind === "cell") must(!marked.has(a.hour), `정답 칸에 표시가 있음: ${where}`);
  else if (a.kind === "cells") must(!a.hours.some((h) => marked.has(h)), `정답 칸에 표시가 있음: ${where}`);
  else if (a.kind === "sequence") {
    const free = q.params.kind === "딸림" ? a.hours.slice(1) : a.hours;
    must(!free.some((h) => marked.has(h)), `정답 칸에 표시가 있음: ${where}`);
  }
  if (["Q-01", "Q-03", "Q-10"].includes(q.type) && a.kind === "choice") {
    const shown = new Set(vis.flat());
    must(!shown.has(a.value), `정답 이름이 판에 보임: ${where} ${a.value}`);
  }
  if (!night) {
    for (const g of givens(q)) must(vis[hour(g)].includes(name(g)), `문제에 나온 이름을 판에서 찾을 수 없음: ${where} ${name(g)} ${htxt(hour(g))} ${vis[hour(g)].join(",")}`);
  }
  const flat = vis.flat();
  must(flat.length === new Set(flat).size, `같은 이름이 두 칸에 보임: ${where} ${flat.join(",")}`);
  return lantern(q, b);
}
