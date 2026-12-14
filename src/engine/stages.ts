// 판(스테이지)과 슬롯 (설계서 4-1, 부록 A). 규칙 모형 model.py의 STAGES를 옮겼다.
import type { Hide, Slot } from "./types";

export interface Stage {
  id: string;
  floor: number; // 1~5, 꼭대기 방은 6
  name: string;
  slots: Slot[];
}

/** 슬롯 하나. hide는 "none" | "fan"(부채 가림) | "night"(밤) */
function S(type: string, hide: Hide, params: Omit<Slot, "type" | "hide"> = {}): Slot {
  return { type, hide, ...params };
}

const EASY = [-2, -1, 0, 1, 2];
const MID = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const MID4 = [3, 4, -3, -4];
const TWELVE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const FAR = [5, 6, -5];
const RN_ALL = ["IV", "I", "V", "ii", "vi", "iii", "vii°"];
const N = "none";
const NIGHT = "night";
const FAN = "fan";

export const STAGES: Stage[] = [
  { id: "1-1", floor: 1, name: "오른쪽으로 한 걸음씩", slots: [0, 1, 2, 3, 4, 5].map((n) => S("Q-01", N, { dir: 1, start: n, ruler: [0, 1, 5].includes(n) })) },
  { id: "1-2", floor: 1, name: "왼쪽으로 한 걸음씩", slots: [0, 1, 2, 3, 4, 5].map((n) => S("Q-01", N, { dir: -1, start: 0 - n, ruler: [0, 1].includes(n) })) },
  {
    id: "1-3", floor: 1, name: "떨어진 숫자판",
    slots: [
      S("Q-04", N, { k: 2 }), S("Q-02", NIGHT, { pool: [1, 2, 3, 4, 5] }), S("Q-03", NIGHT, { pool: [6, 7, 8, 9, 10, 11] }),
      S("Q-05", N, { pool: ["W-01", "W-02", "W-03", "W-04", "W-05", "W-06"] }), S("Q-04", N, { k: 3 }), S("Q-01", N),
    ],
  },
  {
    id: "2-1", floor: 2, name: "종은 몇 번",
    slots: [
      S("Q-06", N, { pool: [1, 2, 3] }), S("Q-06", N, { pool: [-1, -2, -3] }), S("Q-07", N, { pool: [1, 2, 3, 4] }), S("Q-07", N, { pool: [-1, -2, -3, -4] }),
      S("Q-05", N, { pool: ["W-07", "W-08"] }), S("Q-07", N, { pool: [0, 5, 6, -5] }),
    ],
  },
  {
    id: "2-2", floor: 2, name: "태엽 열쇠",
    slots: [
      S("Q-08", N, { sharp: true, ns: [1, 2, 3, 4] }), S("Q-08", N, { sharp: false, ns: [1, 2, 3, 4] }), S("Q-09", N, { pool: [1, 2, 3, 4] }),
      S("Q-09", N, { pool: [-1, -2, -3, -4] }), S("Q-10", N, { dir: 1, pool: [0, 1, 2, 3] }), S("Q-09", N, { pool: [5, 6, -5, -6] }),
    ],
  },
  {
    id: "2-3", floor: 2, name: "악보의 조표",
    slots: [
      S("Q-07", N, { staff: true, pool: [1, 2, 3, 4] }), S("Q-07", N, { staff: true, pool: [-1, -2, -3, -4] }), S("Q-10", N, { dir: -1, pool: [0, -1, -2, -3] }),
      S("Q-06", NIGHT, { pool: [-4, -3, -2, -1, 0, 1, 2, 3, 4] }), S("Q-07", N, { staff: true, pool: [5, 6, -5, -6] }),
      S("Q-05", N, { pool: ["W-09", "W-10", "W-11", "W-12", "W-13", "W-14"] }), S("Q-08", N, { mode: "다음", ns: [1, 2, 3, 4, 5, 6] }),
      S("Q-07", NIGHT, { staff: true, pool: [7, -7, -6] }),
    ],
  },
  {
    id: "3-1", floor: 3, name: "라라의 집",
    slots: [
      S("Q-11", N, { var: "a", pool: EASY }), S("Q-11", N, { var: "a", pool: MID4 }), S("Q-11", N, { var: "b", pool: EASY }), S("Q-11", N, { var: "b", pool: MID4 }),
      S("Q-05", N, { pool: ["W-15", "W-16", "W-18"] }), S("Q-11", FAN, { var: "a", pool: FAR }),
    ],
  },
  {
    id: "3-2", floor: 3, name: "단조의 조표",
    slots: [
      S("Q-06", N, { minor: true, pool: [1, 2, -1, -2] }), S("Q-06", N, { minor: true, pool: [0, 3, 4, -3, -4] }),
      S("Q-07", N, { minor: true, pool: [1, 2, 3, 4, -1, -2, -3, -4] }), S("Q-07", N, { minor: true, staff: true, pool: [1, 2, 3, 4, -1, -2, -3, -4] }),
      S("Q-09", N, { minor: true, pool: [1, 2, 3, -1, -2, -3] }), S("Q-11", NIGHT, { pool: TWELVE }),
    ],
  },
  {
    id: "3-3", floor: 3, name: "같은 으뜸음",
    slots: [
      S("Q-12", N, { var: "a", pool: [0, 1, 2] }), S("Q-12", N, { var: "a", pool: [-1, -2, 3, 4] }), S("Q-12", N, { var: "b", pool: [0, 1, 2, 3] }),
      S("Q-12", N, { var: "b", pool: [-1, -2, -3, 4] }), S("Q-13", N, { rels: ["나란한조", "둘 다 아님"], pool: [-3, -2, -1, 0, 1, 2, 3, 4] }),
      S("Q-13", N, { rels: ["같은으뜸음조", "둘 다 아님"], pool: [-3, -2, -1, 0, 1, 2, 3, 4] }), S("Q-05", N, { pool: ["W-17", "W-19"] }),
      S("Q-11", NIGHT, { var: "b", pool: TWELVE }),
    ],
  },
  {
    id: "4-1", floor: 4, name: "세 식구",
    slots: [
      S("Q-14", N, { rns: ["IV", "V"], pool: EASY }), S("Q-14", N, { rns: ["IV", "V"], pool: MID4 }), S("Q-17", N, { var: "a", pool: EASY }),
      S("Q-17", N, { var: "a", pool: [3, 4, -3, -4, 5, -5] }), S("Q-05", N, { pool: ["W-20", "W-24"] }), S("Q-14", FAN, { rns: ["IV", "V"], pool: TWELVE }),
    ],
  },
  {
    id: "4-2", floor: 4, name: "장·단·감",
    slots: [
      S("Q-15", N, { quals: ["단"], pool: EASY }), S("Q-15", N, { quals: ["장", "감"], pool: MID }), S("Q-14", N, { rns: ["ii", "vi", "iii"], pool: EASY }),
      S("Q-14", N, { rns: ["vii°", "iii"], pool: MID }), S("Q-16", N, { rns: ["ii", "iii", "vi"], pool: MID }), S("Q-16", FAN, { rns: ["IV", "V", "vii°"], pool: MID }),
    ],
  },
  {
    id: "4-3", floor: 4, name: "가까운 조",
    slots: [
      S("Q-18", N, { var: "a", pool: MID }), S("Q-18", N, { var: "b", mode: "칸수", pool: EASY, ds: [2, 3, 4] }), S("Q-18", N, { var: "b", mode: "같은음", pool: EASY, ds: [1, 2, 3] }),
      S("Q-17", N, { var: "b", pool: [-3, -2, -1, 0, 1, 2, 3] }), S("Q-05", N, { pool: ["W-21", "W-22", "W-23"] }),
      S("Q-16", NIGHT, { rns: ["IV", "V", "ii", "vi", "iii", "vii°"], pool: TWELVE }),
    ],
  },
  {
    id: "5-1", floor: 5, name: "딸림에서 으뜸으로",
    slots: [
      S("Q-19", N, { var: "a", pool: [0, 1, 2, 3, 4, 5] }), S("Q-19", N, { var: "a", pool: [-1, -2, -3, -4] }), S("Q-19", N, { var: "b", pool: EASY }),
      S("Q-19", N, { var: "b", pool: MID4 }), S("Q-05", N, { pool: ["W-25"] }), S("Q-21", N, { kind: "2", pool: EASY }),
    ],
  },
  {
    id: "5-2", floor: 5, name: "ii–V–I",
    slots: [
      S("Q-20", N, { kind: "3", pool: EASY }), S("Q-20", N, { kind: "3", pool: MID4 }), S("Q-21", N, { kind: "3", pool: MID }), S("Q-19", N, { var: "c", pool: MID }),
      S("Q-20", N, { kind: "4", pool: EASY }), S("Q-20", NIGHT, { kind: "3", pool: [5, 6, -5] }),
    ],
  },
  {
    id: "5-3", floor: 5, name: "한 바퀴",
    slots: [
      S("Q-20", N, { kind: "7", pool: [0, 1, -1] }), S("Q-20", N, { kind: "5", pool: EASY }), S("Q-21", N, { kind: "4", pool: MID }),
      S("Q-16", N, { var: "b", rns: RN_ALL, pool: MID }), S("Q-19", N, { var: "c", pool: TWELVE }), S("Q-05", N, { pool: ["W-26", "W-27", "W-28"] }),
      S("Q-20", NIGHT, { kind: "3", pool: [5, 6, -5] }), S("Q-20", FAN, { kind: "4", pool: MID4 }),
    ],
  },
  {
    id: "꼭대기", floor: 6, name: "맞은편의 종",
    slots: [
      S("Q-22", N, { targets: ["V", "ii"], pool: EASY }), S("Q-22", N, { targets: ["vi", "iii", "IV"], pool: EASY }), S("Q-23", N, { var: "a", pool: [1, 0, 2, -1] }),
      S("Q-23", N, { var: "b", pool: EASY }), S("Q-05", N, { pool: ["W-29", "W-30"] }), S("Q-20", N, { kind: "딸림", pool: EASY }),
    ],
  },
];

/** 판 순번: 1-1이 1, 꼭대기 방이 16 (R-02의 시드에 쓴다) */
export const STAGE_NO: Record<string, number> = Object.fromEntries(STAGES.map((s, i) => [s.id, i + 1]));
export const STAGE: Record<string, Stage> = Object.fromEntries(STAGES.map((s) => [s.id, s]));
export const UNIT_NAME: Record<number, string> = { 1: "시계판 채우기", 2: "몇 시일까", 3: "작은 바늘", 4: "일곱 식구", 5: "거꾸로 가는 시계", 6: "꼭대기 방" };
