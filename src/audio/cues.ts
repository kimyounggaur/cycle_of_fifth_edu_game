// 문제마다의 소리와, 판 화면이 바뀐 순간 무엇을 울릴지 (설계서 11-2). 순수한 계산이라 Web Audio 없이 시험할 수 있다.
//
// 설계서가 정한 것: 문제가 음이나 화음을 주면 그것을 한 번 들려준다(Q-01의 출발 음, Q-17의 세 화음, Q-19·Q-21·Q-22·Q-23의 화음,
// Q-20 딸림7화음 사슬의 첫 화음). 맞히면 높은 종 둘 뒤에 답의 소리(음·화음·진행), 처음 틀리면 낮은 종 하나, 정답을 보여 줄 때는 답의 소리만.
// 문제마다 '답의 소리'가 무엇인지는 설계서에 없어서 아래에서 정했다(진행 기록 D-17).
import { CHAINS } from "@/engine/generators";
import { QUAL3, SUF3, SUF7, pc } from "@/engine/music";
import type { Question } from "@/engine/types";
import { CHORD_GAP, CHORD_STEPS, chordEvents, fifthEvents, noteEvents, pcOfHour, progressionEvents, rightEvents, wrongEvents } from "./events";
import type { BellEvent } from "./events";

export interface Chord {
  /** 근음의 높이 (0=C … 11=B) */
  pc: number;
  /** "", m, dim, M7, 7, m7, m7(♭5) */
  suffix: string;
}

const ch = (n: number, suffix: string): Chord => ({ pc: pc(n), suffix });
const prog = (list: readonly Chord[]): BellEvent[] => progressionEvents(list);
const shift = (ev: readonly BellEvent[], dt: number): BellEvent[] => ev.map((e) => ({ ...e, t0: e.t0 + dt }));

/** 쉬는 자리(null)를 둔 진행: 빈 화음 문제에서 나온 화음만 울리되 박자는 그대로 둔다. 앞의 쉼은 줄인다 */
function gridEvents(list: ReadonlyArray<Chord | null>): BellEvent[] {
  const first = list.findIndex((c) => c !== null);
  if (first < 0) return [];
  return list.flatMap((c, i) => (c === null ? [] : chordEvents(c.pc, c.suffix, (i - first) * CHORD_GAP)));
}

const BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "B♭m7(♭5)" 같은 화음 이름을 읽는다. 읽을 수 없으면 null */
export function parseChord(text: string): Chord | null {
  const m = /^([A-G])([♯♭]*)(.*)$/.exec(text.trim());
  if (m === null) return null;
  const suffix = m[3];
  if (!(suffix in CHORD_STEPS)) return null;
  let acc = 0;
  for (const c of m[2]) acc += c === "♯" ? 1 : -1;
  return { pc: (((BASE[m[1]] + acc) % 12) + 12) % 12, suffix };
}

/** 「D · C · G」처럼 구분 글자로 이어 적은 화음들. 하나라도 읽을 수 없으면 null */
export function parseChords(text: string, sep: string): Chord[] | null {
  const out: Chord[] = [];
  for (const part of text.split(sep)) {
    const c = parseChord(part);
    if (c === null) return null;
    out.push(c);
  }
  return out;
}

export interface QuestionSound {
  /** 문제가 나올 때 한 번 들려주는 소리. 없으면 null */
  pre: BellEvent[] | null;
  /** 답의 소리(시작 시각 0). 없으면 null */
  answer: BellEvent[] | null;
}

const NONE: QuestionSound = { pre: null, answer: null };

/** 이 문제가 내는 소리. 값은 문제의 변수(params)와 보여 주는 줄에서 읽는다 */
export function soundOf(q: Question): QuestionSound {
  const p = q.params;
  switch (q.type) {
    case "Q-01": {
      // 문제는 출발 음만, 답은 5도(출발 음 → 도착 음)
      const from = pc(p.n0 as number);
      const up = p.d === 1;
      return { pre: fifthEvents(from, up, false), answer: fifthEvents(from, up, true) };
    }
    case "Q-02":
    case "Q-03":
      // 답은 한 음이다: 그 자리의 음
      return { pre: null, answer: noteEvents(pcOfHour(p.h as number)) };
    case "Q-14":
    case "Q-15": {
      const t = p.t as number;
      const slot = p.slot as number;
      return { pre: null, answer: chordEvents(pc(t - 1 + slot), SUF3[QUAL3[slot]]) };
    }
    case "Q-16": {
      const t = p.t as number;
      const slot = p.slot as number;
      const suffix = q.variant === "3화음" ? SUF3[QUAL3[slot]] : SUF7[slot];
      return { pre: null, answer: chordEvents(pc(t - 1 + slot), suffix) };
    }
    case "Q-17": {
      // 문제는 섞인 차례 그대로, 답은 부채의 차례(IV I V 또는 ii vi iii)
      const t = p.t as number;
      const slots = p.v === "a" ? [0, 1, 2] : [3, 4, 5];
      const inFan = slots.map((sl) => ch(t - 1 + sl, SUF3[QUAL3[sl]]));
      const shown = q.show?.kind === "text" ? parseChords(q.show.text, " · ") : null;
      return { pre: prog(shown ?? inFan), answer: prog(inFan) };
    }
    case "Q-19": {
      const n = p.n as number;
      if (p.v === "a") return { pre: chordEvents(pc(n), "7"), answer: prog([ch(n, "7"), ch(n - 1, "")]) }; // X7 → 5도 아래
      if (p.v === "b") return { pre: null, answer: prog([ch(n + 1, "7"), ch(n, "M7")]) }; // V7 → 집
      const two = [ch(n + 2, "m7"), ch(n + 1, "7")]; // ii7 V7
      return { pre: prog(two), answer: prog([...two, ch(n, "M7")]) };
    }
    case "Q-20": {
      const t = p.t as number;
      const kind = p.kind as string;
      const chain = CHAINS[kind];
      if (kind === "딸림") {
        const list = [...chain.slice(0, -1).map((sl) => ch(t - 1 + sl, "7")), ch(t, "")];
        return { pre: chordEvents(list[0].pc, "7"), answer: prog(list) }; // 첫 화음만 들려준다
      }
      return { pre: null, answer: prog(chain.map((sl) => ch(t - 1 + sl, SUF7[sl]))) };
    }
    case "Q-21": {
      // 나온 화음만 울리고 빈 화음 자리는 쉰다. 답은 빈칸을 채운 진행
      const t = p.t as number;
      const bi = p.bi as number;
      const chain = CHAINS["4"].slice(-Number(p.kind));
      const all = chain.map((sl) => ch(t - 1 + sl, SUF7[sl]));
      return { pre: gridEvents(all.map((c, i) => (i === bi ? null : c))), answer: prog(all) };
    }
    case "Q-22": {
      // 목표 화음이 나온다. 답은 그 목표로 떨어지는 딸림7화음 → 목표
      const t = p.t as number;
      const target = p.target as number;
      const goal = ch(target, SUF3[QUAL3[target - (t - 1)]]);
      return { pre: chordEvents(goal.pc, goal.suffix), answer: prog([ch(target + 1, "7"), goal]) };
    }
    case "Q-23": {
      const n = p.n as number;
      if (p.v === "a") {
        const sub = n >= 0 ? n - 6 : n + 6; // 맞은편
        return { pre: chordEvents(pc(n), "7"), answer: prog([ch(n, "7"), ch(sub, "7")]) };
      }
      const y = p.y as number; // 반음 아래로 내려앉는 7화음 → 집
      return { pre: chordEvents(pc(y), "7"), answer: prog([ch(y, "7"), ch(n, "M7")]) };
    }
    default:
      return NONE;
  }
}

/** 정답 뒤 답의 소리가 시작하는 때(초). 길 따라 불 켜기의 첫 불과 같다(Play의 useChain) */
export const ANSWER_AT = { right: 0.7, shown: 0.25 } as const;

/** 문제가 나올 때 */
export const startPlan = (q: Question): BellEvent[] => soundOf(q).pre ?? [];

/** 맞혔을 때: 높은 종 둘, 이어서 답의 소리 */
export function rightPlan(q: Question): BellEvent[] {
  const a = soundOf(q).answer;
  return [...rightEvents(0), ...(a === null ? [] : shift(a, ANSWER_AT.right))];
}

/** 정답을 보여 줄 때: 답의 소리만 */
export function shownPlan(q: Question): BellEvent[] {
  const a = soundOf(q).answer;
  return a === null ? [] : shift(a, ANSWER_AT.shown);
}

/** 처음 틀렸을 때: 낮은 종 하나 */
export const wrongPlan = (): BellEvent[] => wrongEvents(0);

export type Outcome = "none" | "first" | "second" | "shown";

/** 판 화면의 한 순간: 어느 문제이고, 몇 번 틀렸고, 판정이 났는가 */
export interface Snap {
  key: string;
  wrong: number;
  outcome: Outcome;
}

/**
 * 화면이 바뀐 순간 무엇을 울릴까. 돌려준 목록은 먼저 남은 소리를 끊고 울린다(빈 목록이면 끊기만 한다).
 * null이면 아무것도 하지 않는다(소리를 끊지도 않는다).
 */
export function cueFor(prev: Snap | null, next: Snap, q: Question): BellEvent[] | null {
  if (prev === null || prev.key !== next.key) return startPlan(q);
  if (prev.outcome !== "none") return null;
  if (next.outcome === "shown") return shownPlan(q);
  if (next.outcome === "first" || next.outcome === "second") return rightPlan(q);
  if (next.wrong > prev.wrong) return wrongPlan();
  return null;
}
