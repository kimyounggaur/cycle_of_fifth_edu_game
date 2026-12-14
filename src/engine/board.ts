// 판정 전에 시계판에 보이는 것 (설계서 5장). 규칙 모형 board.py를 옮겼다.
//   N1 기본 이름: C G D A E B F♯ D♭ A♭ E♭ B♭ F (12시부터)
//   N2 쌍둥이 자리 5·6·7시에는 둘째 이름 C♭·G♭·C♯을 작게 함께 적는다
//   N3 부채가 펴진 일곱 칸은 그 조의 음 이름으로 읽는다
//   N4 문제에서 불을 켜 준 칸은 문제에 적힌 이름으로 읽는다
//   N5 물음표 칸은 이름을 가린다
//   N6 밤에는 이름을 모두 끈다(불을 켜 준 칸만 남는다)
import { TWIN, hour, mod, name, plate } from "./music";
import type { BoardView, Lantern, Lof, Question, Slot } from "./types";

const CHAIN21: Record<string, number[]> = { "2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1] };

function base(over: Partial<BoardView> = {}): BoardView {
  return { names: "base", only: null, hand: null, small: null, fan: null, lit: {}, ask: [], order: {}, gone: [], tray: null, arrow: 0, twins: true, ...over };
}

/** 문제 q를 풀기 전에 보이는 시계판. 낱말(Q-05)은 판이 없어 null. slot은 Q-01의 걸음 판을 가려내는 데 쓴다 */
export function boardView(q: Question, slot?: Slot): BoardView | null {
  const ty = q.type;
  const p = q.params;
  const H = hour;
  const N = name;
  let b: BoardView;
  if (ty === "Q-05") return null;
  if (ty === "Q-01") {
    const n0 = p.n0 as number;
    const d = p.d as 1 | -1;
    let only = [H(n0)];
    if (slot && slot.start !== undefined) {
      // 걸음 판: 앞에서 단 숫자판이 남는다
      const step = n0 >= 0 ? 1 : -1;
      only = [];
      for (let k = 0; step > 0 ? k < n0 + step : k > n0 + step; k += step) only.push(H(k));
    }
    b = base({ only, lit: { [H(n0)]: N(n0) }, ask: [H(n0 + d)], arrow: d, twins: false });
  } else if (ty === "Q-02") b = base();
  else if (ty === "Q-03") b = base({ ask: [p.h as number] });
  else if (ty === "Q-04") b = base({ gone: [...(p.hours as number[])], tray: [...(p.tray as number[])] });
  else if (["Q-06", "Q-07", "Q-08", "Q-09", "Q-17"].includes(ty)) b = base();
  else if (ty === "Q-10") {
    const t1 = p.t1 as number;
    const d = p.d as 1 | -1;
    b = base({ hand: t1, fan: t1, ask: [H(d === 1 ? t1 + 6 : t1 - 2)], arrow: d });
  } else if (ty === "Q-11") {
    const t = p.t as number;
    b = p.v === "a" ? base({ hand: t, fan: t }) : base({ small: t, fan: t });
  } else if (["Q-12", "Q-14", "Q-15", "Q-16"].includes(ty)) b = base({ hand: p.t as number, fan: p.t as number });
  else if (ty === "Q-13") {
    const t = p.t as number;
    const m = p.m as number;
    b = base({ lit: { [H(t)]: N(t), [H(m)]: N(m) } });
  } else if (ty === "Q-18") {
    if (p.v === "a") b = base({ hand: p.t as number, fan: p.t as number });
    else {
      const lo = p.lo as number;
      const hi = p.hi as number;
      b = base({ lit: { [H(lo)]: N(lo), [H(hi)]: N(hi) } });
    }
  } else if (ty === "Q-19") {
    const n = p.n as number;
    if (p.v === "a") b = base({ lit: { [H(n)]: N(n) } });
    else if (p.v === "b") b = base({ hand: n, fan: n });
    else b = base({ lit: { [H(n + 2)]: N(n + 2), [H(n + 1)]: N(n + 1) }, order: { [H(n + 2)]: 1, [H(n + 1)]: 2 } });
  } else if (ty === "Q-20") {
    const t = p.t as number;
    b = p.kind === "딸림" ? base({ lit: { [H(t + 4)]: N(t + 4) } }) : base({ hand: t, fan: t });
  } else if (ty === "Q-21") {
    const t = p.t as number;
    const bi = p.bi as number;
    const chain = CHAIN21[p.kind as string];
    const lit: Record<number, string> = {};
    const order: Record<number, number> = {};
    chain.forEach((sl, i) => {
      if (i !== bi) {
        lit[H(t - 1 + sl)] = N(t - 1 + sl);
        order[H(t - 1 + sl)] = i + 1;
      }
    });
    b = base({ lit, order, ask: [H(t - 1 + chain[bi])] });
  } else if (ty === "Q-22") {
    const t = p.t as number;
    const tg = p.target as number;
    b = base({ hand: t, fan: t, lit: { [H(tg)]: N(tg) } });
  } else if (ty === "Q-23") {
    const g = p.v === "a" ? (p.n as number) : (p.y as number);
    b = base({ lit: { [H(g)]: N(g) } });
  } else throw new Error(`판을 모르는 문제 종류예요: ${ty}`);
  // 가림
  if (q.hide === "fan" || q.hide === "night") b.fan = null;
  if (q.hide === "night") {
    b.names = "off";
    b.hand = null;
    b.small = null;
  }
  return b;
}

/** 자리마다 판정 전에 보이는 이름들 (N1~N6) */
export function visibleNames(b: BoardView): string[][] {
  const out: string[][] = [];
  const ft = b.fan;
  for (let h = 0; h < 12; h++) {
    if (b.ask.includes(h) || b.gone.includes(h)) out.push([]);
    else if (h in b.lit) out.push([b.lit[h]]);
    else if (b.names === "off" || (b.only !== null && !b.only.includes(h))) out.push([]);
    else if (ft !== null && mod(h - hour(ft - 1), 12) <= 6) out.push([name(ft - 1 + mod(h - hour(ft - 1), 12))]);
    else out.push([plate(h), ...(b.twins && h in TWIN ? [name(TWIN[h])] : [])]);
  }
  return out;
}

/** 등불이 켜 줄 것: 가림을 푼다 / 부채에 계이름을 켠다 / 없음 */
export function lantern(q: Question, b: BoardView | null): Lantern {
  if (b === null) return null;
  if (q.hide !== "none") return "unhide";
  if (b.fan !== null) return "solfege";
  return null;
}

/** 문제에 이름으로 나온 음(5도 줄 번호) — 낮에는 판에서 찾을 수 있어야 한다 */
export function givens(q: Question): Lof[] {
  const p = q.params;
  const t = p.t as number;
  switch (q.type) {
    case "Q-01":
      return [p.n0 as number];
    case "Q-06":
    case "Q-09":
      return [p.minor ? t + 3 : t];
    case "Q-10":
      return [p.t1 as number, (p.t1 as number) + (p.d as number)];
    case "Q-11":
      return p.v === "a" ? [t] : [t + 3];
    case "Q-12":
    case "Q-14":
      return [t];
    case "Q-13":
      return [t, p.m as number];
    case "Q-15":
      return [t, t - 1 + (p.slot as number)];
    case "Q-16":
      return [t, ...(q.variant === "7화음" ? [t - 1 + (p.slot as number)] : [])];
    case "Q-17":
      return (p.v === "a" ? [0, 1, 2] : [3, 4, 5]).map((sl) => t - 1 + sl);
    case "Q-18":
      return p.v === "a" ? [t] : [p.lo as number, p.hi as number];
    case "Q-19": {
      const n = p.n as number;
      return p.v === "a" || p.v === "b" ? [n] : [n + 2, n + 1];
    }
    case "Q-20":
      return p.kind === "딸림" ? [t + 4, t] : [t];
    case "Q-21": {
      const bi = p.bi as number;
      return CHAIN21[p.kind as string].flatMap((sl, i) => (i !== bi ? [t - 1 + sl] : []));
    }
    case "Q-22":
      return [t, p.target as number];
    case "Q-23":
      return [p.v === "a" ? (p.n as number) : (p.y as number)];
    default:
      return [];
  }
}
