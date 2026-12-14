// 만나기 다섯 장면 (설계서 부록 C): 걸음마다 화면이 어떻게 바뀌고 어떤 소리가 나는지를 정한다.
// 말은 copy.ts의 MEETS에 있고, 여기서는 그림과 소리만 정한다. 그림은 ‘때(ms)가 붙은 모습’들의 목록이다.
import { hour, keyLabel, name, plate, QUAL3, RN, seventh, sig, SUF7, TWIN, triad } from "@/engine";
import type { Hour } from "@/engine";
import { MEET5_WRONG, MEETS } from "@/engine/copy";
import { ALPHA, pc, SUF3 } from "@/engine/music";
import { emptyModel, majorModel } from "@/ui/clockModel";
import type { ClockModel } from "@/ui/clockModel";

/** 건반 아래의 화음 이름표 */
export interface Chip {
  text: string;
  /** 이름표 옆의 작은 글(성질이나 화음 번호) */
  sub?: string;
  lit: boolean;
}

/** 어느 한 순간의 화면 */
export interface Look {
  /** 가운데에 시계판을 그리는가, 오선을 그리는가 */
  view: "board" | "staff";
  model: ClockModel;
  /** 방금 붙은 숫자판 */
  fresh: Hour | null;
  /** 오선 조표의 수(양수는 샵, 음수는 플랫). view가 staff일 때만 쓴다 */
  sig: number;
  /** 건반 띠에 켠 건반(F를 0으로 한 반음 번호). null이면 건반 띠를 그리지 않는다 */
  keys: number[] | null;
  /** 차례로 뜨는 글자 줄 */
  letters: string[] | null;
  /** 눌러 볼 보기 */
  options: string[] | null;
  chips: Chip[];
}

/** 울리는 소리 */
export type Sound =
  | { k: "note"; pc: number }
  | { k: "cuckoo" }
  | { k: "prog"; list: { pc: number; suffix: string }[] }
  | { k: "scale"; tonic: number; minor: boolean };

export interface Frame {
  /** 걸음이 시작하고 몇 ms 뒤에 이 모습이 되는가 */
  at: number;
  look: Look;
}

export interface Cue {
  at: number;
  sound: Sound;
}

/** 만나기 1의 다섯째 걸음: 눌러 보는 보기 (채점하지 않는다) */
export interface Pick {
  right: string;
  /** 틀린 보기를 눌렀을 때 말 칸에 나오는 글 */
  wrong: string;
  /** 맞는 보기를 누른 뒤의 모습 */
  after: Look;
}

export interface SceneStep {
  say: string;
  frames: Frame[];
  cues: Cue[];
  pick?: Pick;
  /** 오도가 우는 걸음(아바타가 한 번 튄다) */
  cry?: boolean;
}

// ─────────── 모습을 만드는 도구 ───────────

const look = (model: ClockModel, p: Partial<Look> = {}): Look => ({ view: "board", model, fresh: null, sig: 0, keys: null, letters: null, options: null, chips: [], ...p });
const still = (l: Look): Frame[] => [{ at: 0, look: l }];
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** 이름을 단 자리만 적힌 판(나머지는 점선 빈자리). twin6이면 6시에 두 이름을 적는다 */
export function named(hours: readonly number[], o: { twin6?: boolean; lit?: Hour[] } = {}): ClockModel {
  const m = emptyModel();
  for (const h of hours) m.names[h] = h === 6 && o.twin6 ? [plate(6), name(TWIN[6])] : [plate(h)];
  m.litMajor = o.lit ?? [];
  return m;
}

export interface Mj {
  fan: boolean;
  small?: boolean;
  solfege?: boolean;
  label?: "major" | "pair" | "minor";
  lit?: Hour[];
  litMinor?: Hour[];
  /** 길 따라 켜는 자리: 차례 번호를 붙여 켠다 */
  chain?: Hour[];
  arrow?: [Hour, Hour];
}

/** 장조 t의 시계판: 큰 바늘, 부채, 계이름, 작은 바늘, 가운데 이름표를 골라 켠다 */
export function mj(t: number, o: Mj): ClockModel {
  const m = majorModel(t);
  if (!o.fan) m.fanStart = null;
  m.solfege = o.fan && o.solfege === true;
  if (o.small !== true) {
    m.small = null;
    m.smallAria = null;
  }
  const lab = o.label ?? "major";
  m.label = lab === "pair" ? keyLabel(t, false, true) : lab === "minor" ? keyLabel(t, true, false) : keyLabel(t, false, false);
  m.litMajor = o.lit ?? [];
  m.litMinor = o.litMinor ?? [];
  if (o.chain) {
    o.chain.forEach((h, i) => {
      m.chainNo[h] = i + 1;
    });
    m.litMajor = [...m.litMajor, ...o.chain];
  }
  m.arrow = o.arrow ?? null;
  return m;
}

const SOL_FAN: Mj = { fan: true, solfege: true, small: true };

// ─────────── 걸음 사이의 때 (10-8과 11-1) ───────────

/** 건반 한 칸에 불이 켜지는 간격 */
const KEY_STEP = 350;
/** 글자 하나가 뜨는 간격 */
const LETTER_STEP = 350;
/** 숫자판 하나가 붙는 간격 */
const PLATE_STEP = 400;
/** 길 따라 불 켜기: 화음 하나마다 */
const CHAIN_STEP = 750;
/** 오선에 변화표 하나가 붙는 간격 */
const SIG_STEP = 500;

const chord3 = (t: number, k: number) => ({ pc: pc(t - 1 + k), suffix: SUF3[QUAL3[k]] });
const chord7 = (t: number, k: number) => ({ pc: pc(t - 1 + k), suffix: SUF7[k] });

/** 화음 이름표: 7개의 장3화음/7화음. lit은 불이 켜진 번호들 */
const triChips = (t: number, lit: readonly number[] = []): Chip[] => Array.from({ length: 7 }, (_, k) => ({ text: triad(t, k), sub: QUAL3[k], lit: lit.includes(k) }));

// ─────────── 만나기 1 — 5도와 시계판 ───────────

function meet1(): SceneStep[] {
  const S = MEETS[0].steps;
  const C0 = named([0]);
  const L5 = [...ALPHA.slice(0, 5)];
  // 5걸음: 오른쪽 반(3~6시)이 차례로 채워지고 이어서 왼쪽 반(11~7시)
  const fill = [3, 4, 5, 6, 11, 10, 9, 8, 7];
  const all12 = range(0, 11);
  return [
    { say: S[0].say, frames: still(look(C0)), cues: [] },
    {
      say: S[1].say,
      frames: range(0, 7).map((j) => ({ at: j * KEY_STEP, look: look(C0, { keys: range(7, 7 + j) }) })),
      cues: [
        { at: 0, sound: { k: "note", pc: 0 } },
        { at: 7 * KEY_STEP, sound: { k: "note", pc: 7 } },
      ],
    },
    {
      say: S[2].say,
      frames: range(0, 5).map((j) => ({ at: j * LETTER_STEP, look: look(C0, { letters: L5.slice(0, j) }) })),
      cues: [],
    },
    {
      say: S[3].say,
      frames: [
        { at: 0, look: look(C0, { letters: L5 }) },
        { at: 350, look: look(named([0, 1]), { letters: L5, fresh: 1 }) },
      ],
      cues: [],
    },
    {
      say: S[4].say,
      frames: still(look(named([0, 1]), { options: ["D", "C"] })),
      cues: [],
      pick: { right: "D", wrong: MEET5_WRONG, after: look(named([0, 1, 2]), { fresh: 2, letters: [..."GABCD"] }) },
    },
    {
      say: S[5].say,
      frames: range(0, fill.length).map((j) => ({
        at: j * PLATE_STEP,
        look: look(named([0, 1, 2, ...fill.slice(0, j)]), { fresh: j === 0 ? null : fill[j - 1] }),
      })),
      cues: [],
    },
    { say: S[6].say, frames: still(look(named(all12, { twin6: true, lit: [6] }))), cues: [] },
    { say: S[7].say, frames: still(look(C0)), cues: [] },
  ];
}

// ─────────── 만나기 2 — 자리와 조표 ───────────

function meet2(): SceneStep[] {
  const S = MEETS[1].steps;
  const home = look(mj(0, { fan: false }));
  const staffFrames: Frame[] = [{ at: 0, look: look(mj(0, { fan: false }), { view: "staff", sig: 0 }) }];
  for (let k = 1; k <= 7; k++) staffFrames.push({ at: k * SIG_STEP, look: look(mj(0, { fan: false }), { view: "staff", sig: k }) });
  const flatStart = 8 * SIG_STEP + 300;
  staffFrames.push({ at: flatStart - SIG_STEP, look: look(mj(0, { fan: false }), { view: "staff", sig: 0 }) });
  for (let k = 1; k <= 7; k++) staffFrames.push({ at: flatStart + (k - 1) * SIG_STEP, look: look(mj(0, { fan: false }), { view: "staff", sig: -k }) });
  return [
    { say: S[0].say, frames: still(home), cues: [] },
    { say: S[1].say, frames: still(look(mj(0, { fan: true }))), cues: [] },
    // 한 칸 돌리면 음 하나가 바뀐다: 나가는 칸과 들어오는 칸에 불을 켠다
    { say: S[2].say, frames: still(look(mj(1, { fan: true, lit: [11, 6] }))), cues: [] },
    { say: S[3].say, frames: still(look(mj(2, { fan: true, lit: [0, 7] }))), cues: [] },
    { say: S[4].say, frames: still(look(mj(-1, { fan: true, lit: [5, 10] }))), cues: [] },
    { say: S[5].say, frames: staffFrames, cues: [] },
    { say: S[6].say, frames: still(home), cues: [] },
  ];
}

// ─────────── 만나기 3 — 작은 바늘 (라라) ───────────

function meet3(): SceneStep[] {
  const S = MEETS[2].steps;
  const first = look(mj(0, { fan: true, solfege: true, label: "major" }));
  const pair = (t: number, o: Partial<Mj> = {}) => look(mj(t, { ...SOL_FAN, label: "pair", ...o }));
  const C = 3200; // 장조 음계(8음 × 0.35초)가 끝나고 단조 음계가 이어진다
  return [
    {
      say: S[0].say,
      frames: [
        { at: 0, look: first },
        { at: 500, look: pair(0) },
      ],
      cues: [],
    },
    { say: S[1].say, frames: still(pair(0, { litMinor: [3] })), cues: [] },
    { say: S[2].say, frames: still(pair(1, { litMinor: [4] })), cues: [] },
    {
      say: S[3].say,
      frames: [
        { at: 0, look: pair(0, { lit: [0] }) },
        { at: C, look: pair(0, { litMinor: [3] }) },
      ],
      cues: [
        { at: 0, sound: { k: "scale", tonic: 60, minor: false } },
        { at: C, sound: { k: "scale", tonic: 57, minor: true } },
      ],
    },
    // 부채가 반시계 방향으로 3칸: E♭장조 자리, 작은 바늘은 12시(C단조)
    { say: S[4].say, frames: still(look(mj(-3, { ...SOL_FAN, label: "minor", litMinor: [0] }))), cues: [] },
    { say: S[5].say, frames: still(pair(0)), cues: [] },
  ];
}

// ─────────── 만나기 4 — 일곱 식구 ───────────

function meet4(): SceneStep[] {
  const S = MEETS[3].steps;
  const board = (t: number, lit: Hour[], chips: Chip[]) => look(mj(t, { ...SOL_FAN, lit }), { chips });
  const home = look(mj(0, SOL_FAN));
  const run = (hours: Hour[], ks: number[]): Frame[] =>
    hours.map((_, j) => ({ at: j * CHAIN_STEP, look: board(0, hours.slice(0, j + 1), triChips(0, ks.slice(0, j + 1))) }));
  const sound = (ks: number[]): Cue[] => [{ at: 0, sound: { k: "prog", list: ks.map((k) => chord3(0, k)) } }];
  return [
    { say: S[0].say, frames: still(home), cues: [] },
    { say: S[1].say, frames: run([11, 0, 1], [0, 1, 2]), cues: sound([0, 1, 2]) },
    { say: S[2].say, frames: run([2, 3, 4], [3, 4, 5]), cues: sound([3, 4, 5]) },
    { say: S[3].say, frames: run([5], [6]), cues: sound([6]) },
    { say: S[4].say, frames: still(board(1, [], triChips(1))), cues: [] },
    { say: S[5].say, frames: still(home), cues: [] },
  ];
}

// ─────────── 만나기 5 — 거꾸로 가는 시계 ───────────

function meet5(): SceneStep[] {
  const S = MEETS[4].steps;
  const home = look(mj(0, SOL_FAN));
  /** 7화음 진행: 부채 칸 ks를 차례로. 칸 하나마다 750ms, 불은 차례 번호를 붙여 쌓인다 */
  const chain = (ks: number[]): { frames: Frame[]; cues: Cue[] } => {
    const hours = ks.map((k) => hour(-1 + k));
    return {
      frames: ks.map((_, j) => ({
        at: j * CHAIN_STEP,
        look: look(mj(0, { ...SOL_FAN, chain: hours.slice(0, j + 1) }), {
          chips: ks.map((k, i) => ({ text: seventh(0, k), lit: i <= j })),
        }),
      })),
      cues: [{ at: 0, sound: { k: "prog", list: ks.map((k) => chord7(0, k)) } }],
    };
  };
  // G7(1시)에서 C(12시)로: 불빛이 옮겨 가고, 반시계 방향 화살표가 걸려 있다
  const hop = (j: number): Look =>
    look(mj(0, { ...SOL_FAN, lit: [j === 0 ? 1 : 0], arrow: [1, 0] }), {
      chips: [
        { text: seventh(0, 2), lit: j === 0 },
        { text: seventh(0, 1), lit: j === 1 },
      ],
    });
  const kinds = look(mj(0, SOL_FAN), { chips: range(0, 6).map((k) => ({ text: seventh(0, k), sub: RN[k], lit: false })) });
  const s3 = chain([3, 2, 1]);
  const s5 = chain([4, 3, 2, 1]);
  const s6 = chain([0, 6, 5, 4, 3, 2, 1]);
  return [
    { say: S[0].say, frames: still(home), cues: [{ at: 0, sound: { k: "cuckoo" } }], cry: true },
    {
      say: S[1].say,
      frames: [
        { at: 0, look: hop(0) },
        { at: CHAIN_STEP, look: hop(1) },
      ],
      cues: [{ at: 0, sound: { k: "prog", list: [chord7(0, 2), chord7(0, 1)] } }],
    },
    { say: S[2].say, ...s3 },
    { say: S[3].say, frames: still(kinds), cues: [] },
    { say: S[4].say, ...s5 },
    { say: S[5].say, ...s6 },
    { say: S[6].say, frames: still(home), cues: [] },
  ];
}

const BUILD = [meet1, meet2, meet3, meet4, meet5];

/** 만나기 no(1~5)의 걸음들 */
export function sceneOf(no: number): SceneStep[] {
  return BUILD[no - 1]();
}

/** 오선 아래에 적는 조표의 수 (예: "♯ 3개") */
export const staffCaption = (n: number): string => (n === 0 ? "" : sig(n));
