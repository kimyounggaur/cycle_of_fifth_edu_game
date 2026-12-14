// 판정 (설계서 7-2). 규칙 모형의 judge와 갈래를 가르는 함수 c02~c23을 옮겼다.
import { FLAT_ORDER, RN, SHARP_ORDER, hour, maj, mod } from "./music";
import { fmt } from "./josa";
import { TT } from "./texts";
import type { Answer, Judgement, Question } from "./types";

type HintVals = Record<string, string | number>;
/** [갈래, 안내 번호와 채울 값 | null] — 정답이면 안내가 없다 */
type Verdict = [string, [string, HintVals] | null];

const OK: Verdict = ["정답", null];
const hint = (tid: string, vals: HintVals = {}): [string, HintVals] => [tid, vals];
/** 두 자리가 한 칸 차이인가 */
const near = (a: number, b: number): boolean => mod(a - b, 12) === 1 || mod(a - b, 12) === 11;
const sameList = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const sameSet = <T>(a: readonly T[], b: readonly T[]): boolean => {
  const A = new Set(a);
  const B = new Set(b);
  return A.size === B.size && [...A].every((x) => B.has(x));
};

function wrongKind(q: Question, r: Answer): never {
  throw new Error(`응답의 종류(${r.kind})가 문제의 입력(${q.input})과 달라요`);
}
/** 시계판의 칸 하나를 누른 응답 */
function cellOf(q: Question, r: Answer): number {
  return r.kind === "cell" ? r.hour : wrongKind(q, r);
}
/** 칸들·차례·쟁반 응답의 자리 목록 */
function hoursOf(q: Question, r: Answer): number[] {
  return r.kind === "sequence" || r.kind === "tray" || r.kind === "cells" ? r.hours : wrongKind(q, r);
}
function answerCell(q: Question): number {
  return q.answer.kind === "cell" ? q.answer.hour : wrongKind(q, q.answer);
}

function c02(q: Question, r: Answer): Verdict {
  const h = answerCell(q);
  const x = cellOf(q, r);
  if (x === h) return OK;
  if (h !== 6 && x === mod(12 - h, 12)) return ["반대쪽", hint("T-06")];
  if (near(x, h)) return ["한칸", hint("T-07")];
  return ["그밖", hint("T-08")];
}

function c04(q: Question, r: Answer): Verdict {
  const tray = q.params.tray as number[];
  const given = hoursOf(q, r);
  let m = 0;
  for (let i = 0; i < Math.min(given.length, tray.length); i++) if (given[i] === tray[i]) m++;
  if (m === tray.length) return OK;
  if (m === 0) return ["0개", hint("T-11")];
  return ["몇개", hint("T-12", { m })];
}

function c07(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const { t, minor, staff } = q.params as { t: number; minor: boolean; staff: boolean };
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (t === 0 && !minor) return ["영", hint("T-83")];
  if (minor && x === hour(t)) return ["장조자리", hint("T-22")];
  const mirror = hour(-t + (minor ? 3 : 0));
  if (t !== 0 && mirror !== a && x === mirror) return ["반대쪽", hint("T-18")];
  if (near(x, a)) return ["한칸", hint(minor ? "T-84" : "T-19")];
  if (minor) return ["그밖", hint("T-23")];
  return ["그밖", hint(staff ? "T-21" : "T-20")];
}

function c09(q: Question, r: Answer): Verdict {
  if (q.answer.kind !== "signature" || r.kind !== "signature") return wrongKind(q, r);
  const { sharp, letters: seq } = q.answer;
  const order = r.sharp ? SHARP_ORDER : FLAT_ORDER;
  if (r.sharp === sharp && sameList(r.letters, seq)) return OK;
  if (r.sharp !== sharp) return ["기호", hint("T-26")];
  if (sameSet(r.letters, seq)) return ["차례", hint("T-27")];
  if (sameList(r.letters, order.slice(0, r.letters.length))) return ["개수", hint("T-28")];
  return ["그밖", hint("T-29")];
}

function c11(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const { given, wrong, v } = q.params as { given: number; wrong: number; v: string };
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (x === given) return ["제자리", hint("T-36")];
  if (x === wrong) return ["반대", hint(v === "a" ? "T-33" : "T-34")];
  if (near(x, a)) return ["한칸", hint("T-35")];
  return ["그밖", hint("T-37")];
}

function c12(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const t = q.params.t as number;
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (x === hour(t)) return ["제자리", hint("T-43", { K: maj(t) })];
  if (x === hour(t + 3)) return ["반대", hint("T-41")];
  if (near(x, a)) return ["한칸", hint("T-42")];
  return ["그밖", hint("T-44")];
}

function c14(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const t = q.params.t as number;
  const x = cellOf(q, r);
  if (x === a) return OK;
  for (let sl = 0; sl < 7; sl++) if (x === hour(t - 1 + sl)) return ["식구", hint("T-48", { R: RN[sl] })];
  return ["부채밖", hint("T-49")];
}

function c17(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const { t, v } = q.params as { t: number; v: string };
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (v === "a") return near(x, a) ? ["이웃조", hint("T-54")] : ["그밖", hint("T-55")];
  if (x === hour(t + 3)) return ["단조집", hint("T-56")];
  return ["그밖", hint("T-57")];
}

function c18(q: Question, r: Answer): Verdict {
  const ans = hoursOf(q, q.answer);
  const given = hoursOf(q, r);
  if (sameSet(given, ans)) return OK;
  const common = new Set(given.filter((x) => ans.includes(x)));
  if (common.size === 1) return ["하나", hint("T-58")];
  return ["둘다", hint("T-59")];
}

function c19(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const { n, v } = q.params as { n: number; v: string };
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (v === "a") return x === hour(n + 1) ? ["반대", hint("T-62")] : ["그밖", hint("T-63")];
  if (v === "b") {
    if (x === hour(n - 1)) return ["IV자리", hint("T-64")];
    if (x === hour(n)) return ["집", hint("T-65")];
    return ["그밖", hint("T-66")];
  }
  if (x === hour(n + 1)) return ["둘째", hint("T-67")];
  if (x === hour(n + 2)) return ["첫째", hint("T-68")];
  return ["그밖", hint("T-69")];
}

function c20(q: Question, r: Answer): Verdict {
  const ans = hoursOf(q, q.answer);
  const given = hoursOf(q, r);
  if (sameList(given, ans)) return OK;
  if (sameSet(given, ans)) return ["차례", hint("T-70")];
  if (given[0] !== ans[0]) return ["첫칸", hint("T-71")];
  if (given.every((x, i) => x === (ans[0] + i) % 12)) return ["방향", hint("T-72")];
  if (q.params.kind === "7" && given[1] !== ans[1]) return ["건너뛰기", hint("T-73")];
  return ["그밖", hint("T-74")];
}

function c22(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const tg = q.params.target as number;
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (x === hour(tg - 1)) return ["반대", hint("T-77")];
  if (x === hour(tg)) return ["목표", hint("T-78")];
  return ["그밖", hint("T-79")];
}

function c23(q: Question, r: Answer): Verdict {
  const a = answerCell(q);
  const { v, y } = q.params as { v: string; y: number };
  const x = cellOf(q, r);
  if (x === a) return OK;
  if (v === "a") return ["맞은편", hint("T-80")];
  if (x === hour(y - 1)) return ["5도", hint("T-81")];
  return ["그밖", hint("T-82")];
}

/** 입력이 보기가 아닌 문제 종류마다 갈래를 가르는 함수 */
const CLS: Record<string, (q: Question, r: Answer) => Verdict> = {
  "Q-02": c02, "Q-04": c04, "Q-07": c07, "Q-09": c09, "Q-11": c11, "Q-12": c12, "Q-14": c14,
  "Q-17": c17, "Q-18": c18, "Q-19": c19, "Q-20": c20, "Q-22": c22, "Q-23": c23,
};

/** 응답을 판정한다. 갈래와, 틀렸을 때 보여 줄 안내 문장(정답을 드러내지 않는다) */
export function judge(q: Question, r: Answer): Judgement {
  if (q.input === "choice") {
    if (r.kind !== "choice") return wrongKind(q, r);
    const info = q.choiceInfo?.[r.value];
    if (!info) throw new Error(`보기에 없는 응답이에요: ${r.value}`);
    return { correct: info.cls === "정답", cls: info.cls, hintId: info.hintId, hint: info.hint };
  }
  const fn = CLS[q.type];
  if (!fn) throw new Error(`판정 함수가 없는 문제 종류예요: ${q.type}`);
  const [cls, h] = fn(q, r);
  if (h === null) return { correct: true, cls, hintId: null, hint: null };
  return { correct: false, cls, hintId: h[0], hint: fmt(TT[h[0]], h[1]) };
}
