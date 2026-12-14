// 문제 만들기 Q-01 ~ Q-23 (설계서 6장). 규칙 모형 model.py의 g01~g23을 줄 차례 그대로 옮겼다.
// 난수를 뽑는 차례를 바꾸면 문제지가 달라지므로, 뽑는 줄(pick·shuffled)의 차례를 건드리지 않는다.
import { ALPHA, FLAT_ORDER, NTH, ORD, QUAL3, RN, SHARP_ORDER, SOL, SUF7, hour, htxt, maj, mnr, mod, name, plate, seventh, sig, triad, variantName } from "./music";
import { fmt } from "./josa";
import { pick, shuffled } from "./rng";
import { H, JT, TT, type TodoKey } from "./texts";
import { WORD } from "./words";
import type { Answer, ChoiceInfo, InputKind, Layout, Params, Question, Rng, Show, Slot } from "./types";

type Generator = (rng: Rng, s: Slot) => Question;
type HintVals = Record<string, string | number>;
type HintSpec = string | [string, HintVals];

interface QInit {
  type: string;
  variant: string;
  key: unknown[];
  input: InputKind;
  layout: Layout;
  prompt: string;
  answer: Answer;
  reveal: string;
  secrets: string[];
  options?: string[];
  choiceInfo?: Record<string, ChoiceInfo>;
  tries?: 1 | 2;
  show?: Show;
  todo?: "smallHand" | "bigHand";
  ruler?: boolean;
  params?: Params;
}

/** 문제 하나를 만든다. 기회는 둘, 보여 줄 줄은 없음, 할 일(H)은 입력 종류에서 정해진다 */
function mk(i: QInit): Question {
  const q: Question = {
    type: i.type,
    variant: i.variant,
    key: JSON.stringify(i.key),
    topic: null,
    input: i.input,
    layout: i.layout,
    hide: "none",
    tries: i.tries ?? 2,
    prompt: i.prompt,
    show: i.show ?? null,
    ruler: i.ruler ?? false,
    todo: H[(i.todo ?? i.input) as TodoKey],
    answer: i.answer,
    reveal: i.reveal,
    params: i.params ?? {},
    secrets: i.secrets,
  };
  if (i.options) q.options = i.options;
  if (i.choiceInfo) q.choiceInfo = i.choiceInfo;
  return q;
}

/** 보기를 섞어 놓는다. raw: [보기, 갈래] — 첫째가 정답 */
function opts(rng: Rng, raw: [string, string][]): { options: string[]; cls: Record<string, string> } {
  const labels = raw.map(([o]) => o);
  if (new Set(labels).size !== labels.length) throw new Error(`보기가 겹침: ${labels.join(", ")}`);
  const sh = shuffled(rng, raw);
  const cls: Record<string, string> = {};
  for (const [o, c] of sh) cls[o] = c;
  return { options: sh.map(([o]) => o), cls };
}

/** 갈래마다 안내 번호를 붙여 보기의 안내 문장을 만든다 */
function infoOf(cls: Record<string, string>, spec: (c: string, o: string) => HintSpec): Record<string, ChoiceInfo> {
  const out: Record<string, ChoiceInfo> = {};
  for (const [o, c] of Object.entries(cls)) {
    if (c === "정답") {
      out[o] = { cls: c, hintId: null, hint: null };
      continue;
    }
    const sp = spec(c, o);
    const [tid, vals] = typeof sp === "string" ? [sp, {}] : sp;
    out[o] = { cls: c, hintId: tid, hint: fmt(TT[tid], vals) };
  }
  return out;
}

const dirWord = (positive: boolean, pos: string, neg: string): string => (positive ? pos : neg);
const clockwise = (t: number): string => dirWord(t > 0, "시계 방향으로", "반시계 방향으로");

// ---- Q-01 5도 가기
const g01: Generator = (rng, s) => {
  const d = s.dir !== undefined ? s.dir : pick(rng, [1, -1]);
  let n0: number;
  if (s.start !== undefined) n0 = s.start;
  else {
    const range = d === 1 ? rangeOf(-5, 5) : rangeOf(-4, 6);
    n0 = pick(rng, s.pool && s.pool.length ? (s.pool as number[]) : range);
  }
  const ans = n0 + d;
  let c = n0 + 2 * d;
  let far = "두칸";
  if (Math.abs(c) > 6) {
    c = n0 - 2 * d;
    far = "그밖";
  }
  const { options, cls } = opts(rng, [
    [name(ans), "정답"],
    [name(n0 - d), "거꾸로"],
    [variantName(ans), "변화표"],
    [name(c), far],
  ]);
  const i = ALPHA.indexOf(name(n0)[0]);
  const path = Array.from({ length: 5 }, (_, k) => ALPHA[mod(i + d * k, 7)]).join(" ");
  const hid: Record<string, string> = { 거꾸로: d === 1 ? "T-01" : "T-02", 변화표: "T-03", 두칸: "T-04", 그밖: "T-05" };
  return mk({
    type: "Q-01",
    variant: d === 1 ? "위" : "아래",
    key: ["Q-01", d, n0],
    input: "choice",
    layout: "options",
    prompt: fmt(JT[d === 1 ? "J-01" : "J-02"], { X: name(n0) }),
    options,
    choiceInfo: infoOf(cls, (cl) => hid[cl]),
    answer: { kind: "choice", value: name(ans) },
    reveal: fmt(TT["E-01"], { A: name(ans), X: name(n0), path, dir: d === 1 ? "위" : "아래" }),
    secrets: [name(ans)],
    ruler: Boolean(s.ruler),
    params: { n0, d },
  });
};

function rangeOf(lo: number, hi: number): number[] {
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}

// ---- Q-02 자리 찾기
const g02: Generator = (rng, s) => {
  const h = pick(rng, s.pool as number[]);
  const nm = plate(h);
  const up = h <= 6;
  return mk({
    type: "Q-02",
    variant: "",
    key: ["Q-02", h],
    input: "cell",
    layout: "board",
    prompt: fmt(JT["J-03"], { X: nm }),
    answer: { kind: "cell", hour: h },
    reveal: fmt(TT["E-02"], { H: htxt(h), X: nm, dir: up ? "위로" : "아래로", n: up ? h : 12 - h }),
    secrets: [htxt(h)],
    params: { h },
  });
};

// ---- Q-03 이름 찾기
const g03: Generator = (rng, s) => {
  const h = pick(rng, s.pool as number[]);
  let third = mod(12 - h, 12);
  let tc = "반대쪽";
  if (third === h || third === 0) {
    third = mod(h + 2, 12);
    tc = "두칸";
  }
  const { options, cls } = opts(rng, [
    [plate(h), "정답"],
    [plate(h - 1), "이웃"],
    [plate(h + 1), "이웃"],
    [plate(third), tc],
  ]);
  const hid: Record<string, string> = { 이웃: "T-07", 반대쪽: "T-09", 두칸: "T-10" };
  const up = h <= 6;
  return mk({
    type: "Q-03",
    variant: "",
    key: ["Q-03", h],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-04"], { H: htxt(h) }),
    options,
    choiceInfo: infoOf(cls, (cl) => hid[cl]),
    answer: { kind: "choice", value: plate(h) },
    reveal: fmt(TT["E-03"], { A: plate(h), H: htxt(h), dir: up ? "위로" : "아래로", n: up ? h : 12 - h }),
    secrets: [plate(h)],
    params: { h },
  });
};

// ---- Q-04 빈 판 고치기
const g04: Generator = (rng, s) => {
  const k = s.k as number;
  const hs = shuffled(rng, rangeOf(1, 11))
    .slice(0, k)
    .sort((a, b) => a - b);
  const tray = shuffled(rng, hs);
  return mk({
    type: "Q-04",
    variant: `${k}개`,
    key: ["Q-04", hs],
    input: "tray",
    layout: "board",
    prompt: fmt(JT["J-05"], { k }),
    answer: { kind: "tray", hours: tray },
    reveal: fmt(TT["E-04"], { list: hs.map((h) => `${htxt(h)} ${plate(h)}`).join(", ") }),
    secrets: [],
    params: { hours: hs, tray },
  });
};

// ---- Q-05 낱말
const g05: Generator = (rng, s) => {
  const wid = pick(rng, s.pool as string[]);
  const w = WORD[wid];
  const { options, cls } = opts(rng, [[w.options[0], "정답"], ...w.options.slice(1).map((o): [string, string] => [o, "오답"])]);
  const choiceInfo: Record<string, ChoiceInfo> = {};
  for (const [o, c] of Object.entries(cls)) choiceInfo[o] = c === "정답" ? { cls: c, hintId: null, hint: null } : { cls: c, hintId: "W", hint: w.hint };
  return mk({
    type: "Q-05",
    variant: wid,
    key: ["Q-05", wid],
    input: "choice",
    layout: "words",
    prompt: w.prompt,
    options,
    choiceInfo,
    answer: { kind: "choice", value: w.options[0] },
    reveal: w.reveal,
    secrets: [w.options[0]],
    tries: w.options.length === 2 ? 1 : 2,
  });
};

// ---- Q-06 조표 세기
const g06: Generator = (rng, s) => {
  const t = pick(rng, s.pool as number[]);
  const minor = Boolean(s.minor);
  let raw: [string, string][];
  if (t === 0) raw = [[sig(0), "정답"], [sig(1), "영"], [sig(-1), "영"], [sig(2), "영"]];
  else {
    const sg = t > 0 ? 1 : -1;
    const cand = Math.abs(t) <= 6 ? [t + sg, t - sg] : [t - sg, t - 2 * sg];
    raw = [[sig(t), "정답"], [sig(-t), "기호"], ...cand.map((c): [string, string] => [sig(c), c === 0 ? "없음" : "개수"])];
  }
  const { options, cls } = opts(rng, raw);
  const K = minor ? mnr(t + 3) : maj(t);
  const hid: Record<string, string> = { 기호: "T-13", 개수: "T-14", 없음: "T-15", 영: "T-16" };
  let choiceInfo: Record<string, ChoiceInfo>;
  let reveal: string;
  if (minor) {
    choiceInfo = infoOf(cls, () => "T-17");
    reveal = fmt(TT["E-07"], { A: sig(t), M: K, K: maj(t), H: htxt(hour(t)) });
  } else {
    choiceInfo = infoOf(cls, (cl) => hid[cl]);
    if (t === 0) reveal = fmt(TT["E-06"], { K });
    else reveal = fmt(TT["E-05"], { A: sig(t), K, H: htxt(hour(t)), dir: clockwise(t), n: Math.abs(t) });
  }
  return mk({
    type: "Q-06",
    variant: minor ? "단조" : "장조",
    key: ["Q-06", minor, t],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-06"], { K }),
    options,
    choiceInfo,
    answer: { kind: "choice", value: sig(t) },
    reveal,
    secrets: [sig(t)],
    params: { t, minor },
  });
};

// ---- Q-07 조표로 조 찾기
const g07: Generator = (rng, s) => {
  const t = pick(rng, s.pool as number[]);
  const minor = Boolean(s.minor);
  const staff = Boolean(s.staff);
  const ans = minor ? hour(t + 3) : hour(t);
  let prompt: string;
  let reveal: string;
  if (minor) {
    prompt = staff ? JT["J-11"] : fmt(JT["J-10"], { S: sig(t) });
    reveal = fmt(TT["E-10"], { H: htxt(ans), M: mnr(t + 3), K: maj(t) });
  } else {
    prompt = staff ? JT["J-09"] : t === 0 ? JT["J-08"] : fmt(JT["J-07"], { S: sig(t) });
    if (t === 0) reveal = fmt(TT["E-09"], { H: htxt(ans), K: maj(t) });
    else reveal = fmt(TT["E-08"], { H: htxt(ans), K: maj(t), dir: clockwise(t), n: Math.abs(t) });
  }
  return mk({
    type: "Q-07",
    variant: (minor ? "단조·" : "장조·") + (staff ? "오선" : "글"),
    key: ["Q-07", minor, staff, t],
    input: "cell",
    layout: "board",
    prompt,
    answer: { kind: "cell", hour: ans },
    reveal,
    secrets: [htxt(ans)],
    show: staff ? { kind: "staff", sig: t } : null,
    todo: minor ? "smallHand" : undefined,
    params: { t, minor, staff },
  });
};

// ---- Q-08 붙는 차례
const g08: Generator = (rng, s) => {
  const sharp = s.sharp !== undefined ? s.sharp : pick(rng, [true, false]);
  const order = sharp ? SHARP_ORDER : FLAT_ORDER;
  const other = sharp ? FLAT_ORDER : SHARP_ORDER;
  const mode = s.mode ?? "n번째";
  const n = pick(rng, s.ns as number[]);
  const acc = sharp ? "샵" : "플랫";
  let idx: number;
  let given: string | null;
  let prompt: string;
  if (mode === "n번째") {
    idx = n;
    given = null;
    prompt = fmt(JT["J-12"], { A: acc, nth: NTH[n - 1] });
  } else {
    idx = n + 1;
    given = order[n - 1];
    prompt = fmt(JT["J-13"], { X: given, A: acc });
  }
  const ans = order[idx - 1];
  const cand: string[] = [];
  for (const j of [idx - 2, idx, null, idx - 3, idx + 1]) {
    const c: string | undefined = j === null ? other[idx - 1] : j >= 0 && j <= 6 ? order[j] : undefined;
    if (c && c !== ans && c !== given && !cand.includes(c)) cand.push(c);
  }
  const { options, cls } = opts(rng, [[ans, "정답"], ...cand.slice(0, 3).map((c): [string, string] => [c, "차례"])]);
  const hid = sharp ? "T-24" : "T-25";
  return mk({
    type: "Q-08",
    variant: (sharp ? "샵·" : "플랫·") + mode,
    key: ["Q-08", sharp, mode, n],
    input: "choice",
    layout: "options",
    prompt,
    options,
    choiceInfo: infoOf(cls, () => hid),
    answer: { kind: "choice", value: ans },
    reveal: fmt(TT["E-11"], { A: ans, acc, order: order.join(" "), nth: NTH[idx - 1] }),
    secrets: [ans],
  });
};

// ---- Q-09 조표 만들기
const g09: Generator = (rng, s) => {
  const t = pick(rng, s.pool as number[]);
  const minor = Boolean(s.minor);
  const sharp = t > 0;
  const order = sharp ? SHARP_ORDER : FLAT_ORDER;
  const seq = order.slice(0, Math.abs(t));
  const K = minor ? mnr(t + 3) : maj(t);
  const mark = sharp ? "♯" : "♭";
  return mk({
    type: "Q-09",
    variant: minor ? "단조" : "장조",
    key: ["Q-09", minor, t],
    input: "signature",
    layout: "options",
    prompt: fmt(JT["J-14"], { K }),
    answer: { kind: "signature", sharp, letters: seq },
    reveal: fmt(TT["E-12"], { A: sig(t), list: seq.map((L) => L + mark).join(" ") }),
    secrets: [],
    params: { t, minor },
  });
};

// ---- Q-10 바뀌는 음
const g10: Generator = (rng, s) => {
  const d = s.dir as number;
  const t1 = pick(rng, s.pool as number[]);
  const t2 = t1 + d;
  let enter: number, leave: number, nxt: number, opp: number;
  if (d === 1) [enter, leave, nxt, opp] = [t1 + 6, t1 - 1, t1 + 7, t1 - 2];
  else [enter, leave, nxt, opp] = [t1 - 2, t1 + 5, t1 - 3, t1 + 6];
  const { options, cls } = opts(rng, [
    [name(enter), "정답"],
    [name(leave), "나가는"],
    [name(nxt), "한칸더"],
    [name(opp), "반대"],
  ]);
  const hid: Record<string, string> = { 나가는: "T-30", 한칸더: "T-31", 반대: "T-32" };
  return mk({
    type: "Q-10",
    variant: d === 1 ? "시계 방향" : "반시계 방향",
    key: ["Q-10", d, t1],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-15"], { K1: maj(t1), K2: maj(t2) }),
    options,
    choiceInfo: infoOf(cls, (cl) => hid[cl]),
    answer: { kind: "choice", value: name(enter) },
    reveal: fmt(TT["E-13"], { A: name(enter), L: name(leave), K: maj(t2), sol: d === 1 ? "시" : "파" }),
    secrets: [name(enter)],
    params: { t1, d },
  });
};

// ---- Q-11 나란한조
const g11: Generator = (rng, s) => {
  const v = s.var ?? pick(rng, ["a", "b"]);
  const t = pick(rng, s.pool as number[]);
  let ans: number, given: number, wrong: number, prompt: string, reveal: string;
  if (v === "a") {
    [ans, given, wrong] = [hour(t + 3), hour(t), hour(t - 3)];
    prompt = fmt(JT["J-16"], { K: maj(t) });
    reveal = fmt(TT["E-14"], { H: htxt(ans), M: mnr(t + 3) });
  } else {
    [ans, given, wrong] = [hour(t), hour(t + 3), hour(t + 6)];
    prompt = fmt(JT["J-17"], { K: mnr(t + 3) });
    reveal = fmt(TT["E-15"], { H: htxt(ans), K: maj(t) });
  }
  return mk({
    type: "Q-11",
    variant: v === "a" ? "장조→단조" : "단조→장조",
    key: ["Q-11", v, t],
    input: "cell",
    layout: "board",
    prompt,
    answer: { kind: "cell", hour: ans },
    reveal,
    secrets: [htxt(ans)],
    todo: v === "a" ? "smallHand" : "bigHand",
    params: { t, v, given, wrong },
  });
};

// ---- Q-12 같은 으뜸음
const g12: Generator = (rng, s) => {
  const v = s.var as string;
  const t = pick(rng, s.pool as number[]);
  const K = maj(t);
  const M = mnr(t);
  const R = maj(t - 3);
  if (v === "a") {
    const raw: [string, string][] = [[sig(t - 3), "정답"], [sig(t), "장조표"], [sig(t + 3), "반대"]];
    for (const c of [t - 4, t - 2, t - 1]) {
      if (raw.length < 4 && c >= -7 && c <= 7 && !raw.some(([o]) => o === sig(c))) raw.push([sig(c), "개수"]);
    }
    const { options, cls } = opts(rng, raw);
    return mk({
      type: "Q-12",
      variant: "조표 고르기",
      key: ["Q-12", v, t],
      input: "choice",
      layout: "options",
      prompt: fmt(JT["J-18"], { K, M }),
      options,
      choiceInfo: infoOf(cls, (cl) => (cl === "장조표" ? ["T-38", { K }] : cl === "반대" ? "T-39" : "T-40")),
      answer: { kind: "choice", value: sig(t - 3) },
      reveal: fmt(TT["E-16"], { A: sig(t - 3), M, R, K }),
      secrets: [sig(t - 3)],
      params: { t, v },
    });
  }
  const ans = hour(t - 3);
  return mk({
    type: "Q-12",
    variant: "큰 바늘 돌리기",
    key: ["Q-12", v, t],
    input: "cell",
    layout: "board",
    prompt: fmt(JT["J-19"], { K, M }),
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT["E-17"], { H: htxt(ans), M, R, S: sig(t - 3) }),
    secrets: [htxt(ans)],
    todo: "bigHand",
    params: { t, v },
  });
};

// ---- Q-13 짝 가르기
const REL3 = ["나란한조", "같은으뜸음조", "둘 다 아님"];

const g13: Generator = (rng, s) => {
  const rel = pick(rng, s.rels as string[]);
  const t = pick(rng, s.pool as number[]);
  let m: number;
  let reveal: string;
  if (rel === "나란한조") {
    m = t + 3;
    reveal = fmt(TT["E-18"], { S: sig(t) });
  } else if (rel === "같은으뜸음조") {
    m = t;
    reveal = fmt(TT["E-19"], { X: name(t) });
  } else {
    m = pick(rng, [t + 2, t + 4, t + 1, t - 1].filter((x) => x >= -3 && x <= 9));
    reveal = fmt(TT["E-20"], { S1: sig(t), S2: sig(m - 3) });
  }
  const hid: Record<string, string> = { 나란한조: "T-45", 같은으뜸음조: "T-46", "둘 다 아님": "T-47" };
  const cls: Record<string, string> = {};
  for (const o of REL3) cls[o] = o === rel ? "정답" : "오답";
  return mk({
    type: "Q-13",
    variant: rel,
    key: ["Q-13", t, m],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-20"], { K: maj(t), M: mnr(m) }),
    options: REL3.slice(),
    choiceInfo: infoOf(cls, (_c, o) => hid[o]),
    answer: { kind: "choice", value: rel },
    reveal,
    secrets: [rel],
    params: { t, m },
  });
};

// ---- Q-14 화음 자리
const g14: Generator = (rng, s) => {
  const t = pick(rng, s.pool as number[]);
  const rn = pick(rng, s.rns as string[]);
  const slot = RN.indexOf(rn);
  const ans = hour(t - 1 + slot);
  return mk({
    type: "Q-14",
    variant: rn,
    key: ["Q-14", t, rn],
    input: "cell",
    layout: "board",
    prompt: fmt(JT["J-21"], { K: maj(t), R: rn }),
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT["E-21"], { H: htxt(ans), A: triad(t, slot), ord: ORD[slot], sol: SOL[slot] }),
    secrets: [htxt(ans)],
    params: { t, slot },
  });
};

// ---- Q-15 화음의 성질
const Q3 = ["장3화음", "단3화음", "감3화음"];

const g15: Generator = (rng, s) => {
  const qual = pick(rng, s.quals as string[]);
  const t = pick(rng, s.pool as number[]);
  const slot = pick(rng, rangeOf(0, 6).filter((i) => QUAL3[i] === qual));
  const X = name(t - 1 + slot);
  const ans = qual + "3화음";
  const cls: Record<string, string> = {};
  for (const o of Q3) cls[o] = o === ans ? "정답" : "오답";
  return mk({
    type: "Q-15",
    variant: qual,
    key: ["Q-15", t, slot],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-22"], { K: maj(t), X }),
    options: Q3.slice(),
    choiceInfo: infoOf(cls, () => ["T-50", { X }]),
    answer: { kind: "choice", value: ans },
    reveal: fmt(TT["E-22"], { A: ans, X, ord: ORD[slot], C: triad(t, slot), R: RN[slot] }),
    secrets: [ans],
    params: { t, slot },
  });
};

// ---- Q-16 화음 이름
const g16: Generator = (rng, s) => {
  const v = s.var ?? "a";
  const t = pick(rng, s.pool as number[]);
  const rn = pick(rng, s.rns as string[]);
  const slot = RN.indexOf(rn);
  const root = t - 1 + slot;
  if (v === "a") {
    const alt = ({ 장: "m", 단: "", 감: "m" } as Record<string, string>)[QUAL3[slot]];
    const nb1 = slot < 6 ? slot + 1 : slot - 2;
    const nb2 = slot > 0 ? slot - 1 : slot + 2;
    const { options, cls } = opts(rng, [
      [triad(t, slot), "정답"],
      [name(root) + alt, "성질"],
      [triad(t, nb1), "이웃"],
      [triad(t, nb2), "이웃"],
    ]);
    const hid: Record<string, string> = { 성질: "T-51", 이웃: "T-52" };
    return mk({
      type: "Q-16",
      variant: "3화음",
      key: ["Q-16", v, t, slot],
      input: "choice",
      layout: "options",
      prompt: fmt(JT["J-23"], { K: maj(t), R: rn }),
      options,
      choiceInfo: infoOf(cls, (cl) => hid[cl]),
      answer: { kind: "choice", value: triad(t, slot) },
      reveal: fmt(TT["E-23"], { A: triad(t, slot), R: rn, ord: ORD[slot], qual: QUAL3[slot] + "3화음" }),
      secrets: [triad(t, slot)],
      params: { t, slot },
    });
  }
  const X = name(root);
  const raw: [string, string][] = [[X + SUF7[slot], "정답"]];
  for (const sf of ["M7", "7", "m7", "m7(♭5)"]) if (sf !== SUF7[slot]) raw.push([X + sf, "종류"]);
  const { options, cls } = opts(rng, raw);
  return mk({
    type: "Q-16",
    variant: "7화음",
    key: ["Q-16", v, t, slot],
    input: "choice",
    layout: "options",
    prompt: fmt(JT["J-24"], { K: maj(t), X }),
    options,
    choiceInfo: infoOf(cls, () => "T-53"),
    answer: { kind: "choice", value: X + SUF7[slot] },
    reveal: fmt(TT["E-24"], { A: X + SUF7[slot], X, ord: ORD[slot], suf: SUF7[slot] }),
    secrets: [X + SUF7[slot]],
    params: { t, slot },
  });
};

// ---- Q-17 세 화음의 집
const g17: Generator = (rng, s) => {
  const v = s.var as string;
  const t = pick(rng, s.pool as number[]);
  const slots = v === "a" ? [0, 1, 2] : [3, 4, 5];
  const chords = slots.map((sl) => triad(t, sl));
  const [A, B, C] = shuffled(rng, chords);
  const ans = hour(t);
  const [tid, eid] = v === "a" ? ["J-25", "E-25"] : ["J-26", "E-26"];
  return mk({
    type: "Q-17",
    variant: v === "a" ? "세 장화음" : "세 단화음",
    key: ["Q-17", v, t],
    input: "cell",
    layout: "board",
    prompt: JT[tid],
    show: { kind: "text", text: `${A} · ${B} · ${C}` },
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT[eid], { H: htxt(ans), K: maj(t), list: chords.join(", ") }),
    secrets: [htxt(ans)],
    params: { t, v },
  });
};

// ---- Q-18 가까운 조
const g18: Generator = (rng, s) => {
  const v = s.var as string;
  if (v === "a") {
    const t = pick(rng, s.pool as number[]);
    const a = hour(t - 1);
    const b = hour(t + 1);
    return mk({
      type: "Q-18",
      variant: "이웃 장조 둘",
      key: ["Q-18", v, t],
      input: "cells",
      layout: "board",
      prompt: fmt(JT["J-27"], { K: maj(t) }),
      answer: { kind: "cells", hours: a < b ? [a, b] : [b, a] },
      reveal: fmt(TT["E-27"], { H1: htxt(a), K1: maj(t - 1), H2: htxt(b), K2: maj(t + 1) }),
      secrets: [htxt(a), htxt(b)],
      params: { t, v },
    });
  }
  const mode = s.mode as string;
  const t1 = pick(rng, s.pool as number[]);
  const d = pick(rng, s.ds as number[]);
  const sg = pick(rng, [1, -1]);
  let t2 = t1 + sg * d;
  if (Math.abs(t2) > 5) t2 = t1 - sg * d;
  const ans = mode === "칸수" ? d : 7 - d;
  const unit = mode === "칸수" ? "칸" : "개";
  const cand = mode === "칸수" ? [d - 1, d + 1, 7 - d, d + 2, d - 2] : [7 - d - 1, 7 - d + 1, d, 7 - d + 2, 7 - d - 2];
  const lo = 1;
  const hi = mode === "칸수" ? 6 : 7;
  const raw: [string, string][] = [[`${ans}${unit}`, "정답"]];
  for (const c of cand) {
    if (raw.length < 4 && c >= lo && c <= hi && !raw.some(([o]) => o === `${c}${unit}`)) raw.push([`${c}${unit}`, "세기"]);
  }
  const { options, cls } = opts(rng, raw);
  const [a, b] = [t1, t2].sort((x, y) => x - y);
  let prompt: string, reveal: string, hid: string;
  if (mode === "칸수") {
    prompt = fmt(JT["J-28"], { K1: maj(t1), K2: maj(t2) });
    reveal = fmt(TT["E-28"], { A: `${d}칸`, H1: htxt(hour(t1)), H2: htxt(hour(t2)), c: 7 - d });
    hid = "T-60";
  } else {
    prompt = fmt(JT["J-29"], { K1: maj(t1), K2: maj(t2) });
    reveal = fmt(TT["E-29"], { A: `${7 - d}개`, d });
    hid = "T-61";
  }
  return mk({
    type: "Q-18",
    variant: mode,
    key: ["Q-18", v, mode, a, b],
    input: "choice",
    layout: "options",
    prompt,
    options,
    choiceInfo: infoOf(cls, () => hid),
    answer: { kind: "choice", value: `${ans}${unit}` },
    reveal,
    secrets: [`${ans}${unit}`],
    params: { v, lo: a, hi: b },
  });
};

// ---- Q-19 떨어지기
const g19: Generator = (rng, s) => {
  const v = s.var as string;
  const n = pick(rng, s.pool as number[]);
  if (v === "a") {
    const ans = hour(n - 1);
    const X = name(n) + "7";
    return mk({
      type: "Q-19",
      variant: "떨어지는 곳",
      key: ["Q-19", v, n],
      input: "cell",
      layout: "board",
      prompt: fmt(JT["J-30"], { X }),
      answer: { kind: "cell", hour: ans },
      reveal: fmt(TT["E-30"], { H: htxt(ans), X, Y: name(n - 1) }),
      secrets: [htxt(ans)],
      params: { n, v },
    });
  }
  if (v === "b") {
    const ans = hour(n + 1);
    return mk({
      type: "Q-19",
      variant: "V7의 자리",
      key: ["Q-19", v, n],
      input: "cell",
      layout: "board",
      prompt: fmt(JT["J-31"], { K: maj(n) }),
      answer: { kind: "cell", hour: ans },
      reveal: fmt(TT["E-31"], { H: htxt(ans), X: name(n + 1) + "7" }),
      secrets: [htxt(ans)],
      params: { n, v },
    });
  }
  const ans = hour(n);
  const P = `${seventh(n, 3)} – ${seventh(n, 2)} – (  )`;
  return mk({
    type: "Q-19",
    variant: "진행의 집",
    key: ["Q-19", v, n],
    input: "cell",
    layout: "board",
    prompt: JT["J-32"],
    show: { kind: "text", text: P },
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT["E-32"], { H: htxt(ans), K: maj(n), P: `${seventh(n, 3)} – ${seventh(n, 2)} – ${seventh(n, 1)}` }),
    secrets: [htxt(ans)],
    params: { n, v },
  });
};

// ---- Q-20 사슬 잇기
export const CHAINS: Record<string, number[]> = { "3": [3, 2, 1], "4": [4, 3, 2, 1], "5": [5, 4, 3, 2, 1], "7": [0, 6, 5, 4, 3, 2, 1], 딸림: [5, 4, 3, 2, 1] };
const CHAIN_J: Record<string, string> = { "3": "J-33", "4": "J-34", "5": "J-35", "7": "J-36", 딸림: "J-37" };
const CHAIN_NAME: Record<string, string> = { "3": "ii–V–I", "4": "vi–ii–V–I", "5": "iii–vi–ii–V–I", "7": "일곱 화음 한 바퀴", 딸림: "딸림7화음 사슬" };

const g20: Generator = (rng, s) => {
  const kind = s.kind as string;
  const t = pick(rng, s.pool as number[]);
  const chain = CHAINS[kind];
  const ans = chain.map((sl) => hour(t - 1 + sl));
  let names: string[];
  let prompt: string;
  if (kind === "딸림") {
    names = [...chain.slice(0, -1).map((sl) => name(t - 1 + sl) + "7"), name(t)];
    prompt = fmt(JT["J-37"], { X: names[0], Y: names[names.length - 1] });
  } else {
    names = chain.map((sl) => seventh(t, sl));
    prompt = fmt(JT[CHAIN_J[kind]], { K: maj(t) });
  }
  const P = names.join(" – ");
  return mk({
    type: "Q-20",
    variant: CHAIN_NAME[kind],
    key: ["Q-20", kind, t],
    input: "sequence",
    layout: "board",
    prompt,
    answer: { kind: "sequence", hours: ans },
    reveal: fmt(TT[kind === "7" ? "E-34" : "E-33"], { P }),
    secrets: [],
    params: { t, kind },
  });
};

// ---- Q-21 빈 화음
const CHAIN21: Record<string, number[]> = { "2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1] };

const g21: Generator = (rng, s) => {
  const kind = s.kind as string;
  const t = pick(rng, s.pool as number[]);
  const chain = CHAIN21[kind];
  const bi = pick(rng, s.blanks && s.blanks.length ? s.blanks : rangeOf(0, chain.length - 1));
  const names = chain.map((sl) => seventh(t, sl));
  const sl = chain[bi];
  const root = t - 1 + sl;
  const suf = SUF7[sl];
  const others = ["M7", "7", "m7"].filter((x) => x !== suf);
  const wrongRoot = bi > 0 ? t - 1 + chain[bi - 1] + 1 : root + 1;
  const { options, cls } = opts(rng, [
    [names[bi], "정답"],
    [name(root) + others[0], "종류"],
    [name(root) + others[1], "종류"],
    [name(wrongRoot) + suf, "근음"],
  ]);
  const P = names.map((nm, i) => (i === bi ? "(  )" : nm)).join(" – ");
  const hid: Record<string, string> = { 종류: "T-75", 근음: "T-76" };
  return mk({
    type: "Q-21",
    variant: `화음 ${chain.length}개`,
    key: ["Q-21", kind, t, bi],
    input: "choice",
    layout: "options",
    prompt: JT["J-38"],
    show: { kind: "text", text: P },
    options,
    choiceInfo: infoOf(cls, (cl) => hid[cl]),
    answer: { kind: "choice", value: names[bi] },
    reveal: fmt(TT["E-35"], { A: names[bi], P: names.join(" – ") }),
    secrets: [names[bi]],
    params: { kind, t, bi },
  });
};

// ---- Q-22 끼어드는 종
const g22: Generator = (rng, s) => {
  const t = pick(rng, s.pool as number[]);
  const rn = pick(rng, s.targets as string[]);
  const slot = RN.indexOf(rn);
  const target = t - 1 + slot;
  const ans = hour(target + 1);
  const X = name(target + 1) + "7";
  return mk({
    type: "Q-22",
    variant: `V7/${rn}`,
    key: ["Q-22", t, rn],
    input: "cell",
    layout: "board",
    prompt: fmt(JT["J-39"], { K: maj(t), X: triad(t, slot) }),
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT["E-36"], { H: htxt(ans), X, Y: triad(t, slot) }),
    secrets: [htxt(ans)],
    params: { t, target },
  });
};

// ---- Q-23 맞은편 종
const g23: Generator = (rng, s) => {
  const v = s.var as string;
  const n = pick(rng, s.pool as number[]);
  if (v === "a") {
    const sub = n >= 0 ? n - 6 : n + 6;
    const ans = hour(sub);
    const X = name(n) + "7";
    const Y = name(sub) + "7";
    return mk({
      type: "Q-23",
      variant: "맞은편 찾기",
      key: ["Q-23", v, n],
      input: "cell",
      layout: "board",
      prompt: fmt(JT["J-40"], { X }),
      answer: { kind: "cell", hour: ans },
      reveal: fmt(TT["E-37"], { H: htxt(ans), X, Y }),
      secrets: [htxt(ans)],
      params: { n, v },
    });
  }
  const y = n - 5;
  const ans = hour(n);
  const X = name(y) + "7";
  return mk({
    type: "Q-23",
    variant: "내려앉는 집",
    key: ["Q-23", v, n],
    input: "cell",
    layout: "board",
    prompt: fmt(JT["J-41"], { X }),
    answer: { kind: "cell", hour: ans },
    reveal: fmt(TT["E-38"], { H: htxt(ans), K: maj(n), X, V: name(n + 1) + "7" }),
    secrets: [htxt(ans)],
    params: { n, v, y },
  });
};

export const GEN: Record<string, Generator> = {
  "Q-01": g01, "Q-02": g02, "Q-03": g03, "Q-04": g04, "Q-05": g05, "Q-06": g06, "Q-07": g07, "Q-08": g08,
  "Q-09": g09, "Q-10": g10, "Q-11": g11, "Q-12": g12, "Q-13": g13, "Q-14": g14, "Q-15": g15, "Q-16": g16,
  "Q-17": g17, "Q-18": g18, "Q-19": g19, "Q-20": g20, "Q-21": g21, "Q-22": g22, "Q-23": g23,
};

export const QNAME: Record<string, string> = {
  "Q-01": "5도 가기", "Q-02": "자리 찾기", "Q-03": "이름 찾기", "Q-04": "빈 판 고치기", "Q-05": "낱말",
  "Q-06": "조표 세기", "Q-07": "조표로 조 찾기", "Q-08": "붙는 차례", "Q-09": "조표 만들기", "Q-10": "바뀌는 음",
  "Q-11": "나란한조", "Q-12": "같은 으뜸음", "Q-13": "짝 가르기", "Q-14": "화음 자리", "Q-15": "화음의 성질",
  "Q-16": "화음 이름", "Q-17": "세 화음의 집", "Q-18": "가까운 조", "Q-19": "떨어지기", "Q-20": "사슬 잇기",
  "Q-21": "빈 화음", "Q-22": "끼어드는 종", "Q-23": "맞은편 종",
};
