// 엔진의 시계판(BoardView·RevealView)을 그림에 쓰는 모양으로 바꾼다. 그림 부품은 이 값만 읽는다.
import { arrowEnds, boardView, hour, htxt, keyLabel, lantern, maj, mnr, name, plate, revealView, TWIN, visibleNames } from "@/engine";
import type { Hour, Lantern, Question, Slot } from "@/engine";

export interface TrayPlate {
  /** 제자리 */
  h: Hour;
  names: string[];
}

export interface ClockModel {
  /** 자리마다 보이는 이름 (첫째가 큰 글자, 둘째는 작은 글자) */
  names: string[][];
  /** 밤: 이름이 꺼진 판. 불 켠 칸만 이름이 보인다 */
  night: boolean;
  /** 부채 첫째 칸(파)의 자리 */
  fanStart: Hour | null;
  hand: Hour | null;
  small: Hour | null;
  /** 화면 읽어 주기용 글: "큰 바늘 1시, G장조" */
  handAria: string | null;
  smallAria: string | null;
  /** 부채의 시 숫자 자리에 계이름을 적는가 */
  solfege: boolean;
  /** 금빛 불 */
  litMajor: Hour[];
  /** 보랏빛 불(단조) */
  litMinor: Hour[];
  /** 주어진 차례 번호 */
  order: Record<number, number>;
  ask: Hour[];
  gone: Hour[];
  tray: TrayPlate[];
  arrow: [Hour, Hour] | null;
  /** 가운데 이름표 */
  label: [string, string] | null;
  /** 정답 표시(초록 테와 ✔) */
  correct: Hour[];
  /** 길 따라 켜진 칸의 번호 (1부터) */
  chainNo: Record<number, number>;
}

export const SOLFEGE_LETTERS = ["파", "도", "솔", "레", "라", "미", "시"];

/** 아무것도 적히지 않은 판: 모든 숫자판이 점선 빈자리로 그려진다 */
export const emptyModel = (): ClockModel => ({
  names: Array.from({ length: 12 }, () => []),
  night: false,
  fanStart: null,
  hand: null,
  small: null,
  handAria: null,
  smallAria: null,
  solfege: false,
  litMajor: [],
  litMinor: [],
  order: {},
  ask: [],
  gone: [],
  tray: [],
  arrow: null,
  label: null,
  correct: [],
  chainNo: {},
});

/** 뜻이 두 가지인 불: Q-13은 장조를 금빛, 단조를 보랏빛으로 켠다. 나머지는 모두 금빛 */
function splitLit(q: Question, lit: Hour[]): { major: Hour[]; minor: Hour[] } {
  if (q.type === "Q-13") {
    const t = hour(q.params.t as number);
    const m = hour(q.params.m as number);
    return { major: [t], minor: [m] };
  }
  return { major: lit, minor: [] };
}

/** 문제를 풀기 전의 판. 등불이 켜져 있으면 가림을 풀거나 계이름을 켠다. 낱말(Q-05)은 null */
export function preModel(q: Question, slot: Slot | undefined, lanternOn: boolean): ClockModel | null {
  const v0 = boardView(q, slot);
  if (v0 === null) return null;
  const kind: Lantern = lantern(q, v0);
  const unhide = lanternOn && kind === "unhide";
  const view = unhide ? (boardView({ ...q, hide: "none" }, slot) as NonNullable<typeof v0>) : v0;
  const m = emptyModel();
  m.names = visibleNames(view);
  m.night = view.names === "off";
  m.fanStart = view.fan === null ? null : hour(view.fan - 1);
  m.hand = view.hand === null ? null : hour(view.hand);
  m.small = view.small === null ? null : hour(view.small + 3);
  m.handAria = view.hand === null ? null : `큰 바늘 ${htxt(hour(view.hand))}, ${maj(view.hand)}`;
  m.smallAria = view.small === null ? null : `작은 바늘 ${htxt(hour(view.small + 3))}, ${mnr(view.small + 3)}`;
  m.solfege = lanternOn && kind === "solfege" && view.fan !== null;
  const lit = Object.keys(view.lit).map(Number);
  const s = splitLit(q, lit);
  m.litMajor = s.major;
  m.litMinor = s.minor;
  m.order = { ...view.order };
  m.ask = [...view.ask];
  m.gone = [...view.gone];
  m.tray = (view.tray ?? []).map((h) => ({ h, names: [plate(h), ...(h in TWIN ? [name(TWIN[h])] : [])] }));
  m.arrow = view.arrow !== 0 ? arrowEnds(q) : null;
  return m;
}

/** 판정 뒤의 판. chainK를 주면 길 따라 불이 처음 chainK칸까지만 켜진다 */
export function postModel(q: Question, slot: Slot | undefined, chainK?: number): ClockModel | null {
  const rv = revealView(q, slot);
  if (rv === null) return null;
  const m = emptyModel();
  m.names = rv.names;
  m.fanStart = rv.fanStart;
  m.hand = rv.hand;
  m.small = rv.small;
  m.handAria = rv.hand === null ? null : `큰 바늘 ${htxt(rv.hand)}${rv.label ? ", " + rv.label[0] : ""}`;
  m.smallAria = rv.small === null ? null : `작은 바늘 ${htxt(rv.small)}`;
  m.solfege = rv.fanStart !== null;
  const s = splitLit(q, rv.lit);
  m.litMajor = s.major;
  m.litMinor = s.minor;
  m.order = { ...rv.order };
  m.label = rv.label;
  const arrow = arrowEnds(q);
  m.arrow = rv.label === null ? arrow : null;
  if (rv.chain !== null && chainK !== undefined) {
    const k = Math.min(chainK, rv.chain.length);
    rv.chain.slice(0, k).forEach((h, i) => {
      m.chainNo[h] = i + 1;
      if (!m.litMajor.includes(h)) m.litMajor = [...m.litMajor, h];
    });
    m.correct = k >= rv.chain.length ? rv.correct : [];
  } else m.correct = rv.correct;
  return m;
}

/** 가운데 이름표의 둘째 줄: 한글 조 이름을 끄면 조표만 적는다 */
export function labelSecond(label: [string, string], koNames: boolean): string {
  if (koNames) return label[1];
  const parts = label[1].split(" · ");
  if (parts.length < 2) return label[1];
  // 한글 이름(라틴 글자가 없는 앞부분)만 덜어 낸다. 짝을 보여 주는 이름표의 'F♯단조'는 남긴다
  return /[A-G]/.test(parts[0]) ? label[1] : parts.slice(1).join(" · ");
}

/** 장조 t(12시가 0, 시계 방향 +1)의 시계판: 부채와 계이름, 가운데 이름표. 처음·탑 화면의 그림과 견본이 쓴다 */
export function majorModel(t: number): ClockModel {
  const names: string[][] = Array.from({ length: 12 }, (_, h) => [plate(h)]);
  for (let k = 0; k < 7; k++) names[hour(t - 1 + k)] = [name(t - 1 + k)];
  return {
    names,
    night: false,
    fanStart: hour(t - 1),
    hand: hour(t),
    small: hour(t + 3),
    handAria: `큰 바늘 ${hour(t)}시, ${maj(t)}`,
    smallAria: `작은 바늘 ${hour(t + 3)}시, ${mnr(t + 3)}`,
    solfege: true,
    litMajor: [],
    litMinor: [],
    order: {},
    ask: [],
    gone: [],
    tray: [],
    arrow: null,
    label: keyLabel(t, false, false),
    correct: [],
    chainNo: {},
  };
}
