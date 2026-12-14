// 한 판을 진행하는 규칙 (설계서 4-3, 5-6, 7-2, 7-3). 화면과 따로, 값만 주고받는 순수한 코드다.
// 모든 함수는 새 Run을 돌려준다. 다시 풀기에 쓰는 난수(문제지의 rng)만 그대로 이어 쓴다.
import { boardView, judge, lantern, makeReview, makeSheet, retryQuestions, revealView, seedFor, STAGE, stars } from "@/engine";
import type { Answer, Hour, Question, Sheet, Slot } from "@/engine";
import { F, L } from "@/engine/copy";
import { toKey } from "./ids";
import { playbackPath, postModel, preModel } from "@/ui/clockModel";
import type { ClockModel } from "@/ui/clockModel";
import type { ClockMarks } from "@/ui/ClockBoard";

export interface Item {
  question: Question;
  slot: Slot;
  /** 슬롯 번호 "2-3/4" (판 번호/슬롯 순번). 슬롯마다 마지막 결과를 적는 데 쓴다 (R-15) */
  slotId: string;
}

/** 안내 칸에 보이는 말: 머리말(Jua), 본문, 꼬리말(흐리게) */
export interface HintText {
  head?: string;
  body: string;
  tail?: string;
}

/** none: 아직 판정 전. first·second: 첫·둘째 번에 맞힘. shown: 두 번 틀려 정답을 보여 줌 */
export type Outcome = "none" | "first" | "second" | "shown";

export interface QState {
  /** 틀린 횟수 */
  wrong: number;
  outcome: Outcome;
  /** 등불이 켜져 있는가(손으로 켰든 저절로 켜졌든) */
  lantern: boolean;
  /** 보기 입력: 누른 보기. 마지막이 가장 최근. 틀린 것은 흐리게 하고 다시 누를 수 없다 */
  picks: string[];
  sel: Hour[];
  sig: { sharp: boolean | null; letters: string[] };
  /** 쟁반: 고른 쟁반 번호, 칸 → 쟁반 번호, 방금 단 칸 */
  tray: { sel: number | null; placed: Record<number, number>; fresh: Hour | null };
  hint: HintText;
  /** 잠깐 보이는 말(등불·수첩·꺼진 등불). 다음 조작 때 사라진다 */
  msg: HintText | null;
}

export interface Run {
  mode: "stage" | "review";
  /** 엔진의 판 번호 "1-1"…"꼭대기", 복습은 층 번호 문자열 "1"~"5" (기록·링크에서는 toKey로 바꿔 쓴다) */
  id: string;
  /** 층 (꼭대기 방은 6) */
  floor: number;
  round: number;
  seed: number;
  items: Item[];
  /** 다시 풀기 문제 (R-10). 본 문제를 다 푼 뒤에 채워진다 */
  retry: Item[];
  phase: "main" | "retry";
  index: number;
  /** 본 문제마다 한 번에 맞혔는가 */
  firstTry: boolean[];
  /** 등불이나 수첩을 손으로 썼는가 (R-12) */
  helped: boolean;
  q: QState;
  /** 마지막 문제를 마쳤다 */
  done: boolean;
  /** 다시 풀기를 뽑는 데 쓰는 문제지(난수를 이어 쓴다) */
  sheet: Sheet | null;
}

function freshQ(item: Item, head?: string): QState {
  return {
    wrong: 0,
    outcome: "none",
    lantern: false,
    picks: [],
    sel: [],
    sig: { sharp: null, letters: [] },
    tray: { sel: null, placed: {}, fresh: null },
    hint: { head, body: item.question.todo },
    msg: null,
  };
}

/** 판 하나를 시작한다. 회차마다 문제지가 정해져 있다 (R-02) */
export function startStageRun(stageId: string, round: number): Run {
  const stage = STAGE[stageId];
  const sheet = makeSheet(stageId, round);
  const items: Item[] = sheet.questions.map((question, i) => ({ question, slot: stage.slots[i], slotId: `${toKey(stageId)}/${i + 1}` }));
  return {
    mode: "stage",
    id: stageId,
    floor: stage.floor,
    round,
    seed: sheet.seed,
    items,
    retry: [],
    phase: "main",
    index: 0,
    firstTry: items.map(() => false),
    helped: false,
    q: freshQ(items[0]),
    done: false,
    sheet,
  };
}

/** 복습 「태엽 감기」를 시작한다. weakSlots는 마지막 결과가 ‘한 번에 못 맞힘’인 슬롯 번호들 (R-14, R-15) */
export function startReviewRun(floor: number, round: number, weakSlots: Iterable<string>): Run {
  const review = makeReview(floor, round, weakSlots);
  const items: Item[] = review.map((r) => ({ question: r.question, slot: r.slot, slotId: r.id }));
  return {
    mode: "review",
    id: String(floor),
    floor,
    round,
    seed: seedFor(100 + floor, round),
    items,
    retry: [],
    phase: "main",
    index: 0,
    firstTry: items.map(() => false),
    helped: false,
    q: freshQ(items[0]),
    done: false,
    sheet: null,
  };
}

/** 소리가 꺼진 채 판을 시작할 때: 첫 문제의 안내 칸 꼬리에 F-16을 단다 (판정이 나서 안내 칸이 풀이로 바뀌면 사라진다) */
export function withSoundNotice(run: Run): Run {
  return { ...run, q: { ...run.q, hint: { ...run.q.hint, tail: F["F-16"] } } };
}

export const listOf = (run: Run): Item[] => (run.phase === "main" ? run.items : run.retry);
export const currentItem = (run: Run): Item => listOf(run)[run.index];
export const isJudged = (run: Run): boolean => run.q.outcome !== "none";

/** 시계판 문제가 아닌 낱말 문제인가(배치 라) */
export const isWords = (q: Question): boolean => q.layout === "words";

/** 시계판에서 눌러야 하는 칸의 수. 칸 1, 칸들 2, 차례는 답의 길이 */
export function needCount(q: Question): number {
  if (q.input === "cell") return 1;
  if (q.input === "cells") return 2;
  if (q.input === "sequence") return q.answer.kind === "sequence" ? q.answer.hours.length : 0;
  return 0;
}

/** 쟁반 문제에서 달아야 하는 칸 */
function trayGone(q: Question, slot: Slot): Hour[] {
  return boardView(q, slot)?.gone ?? [];
}

/** 지금까지 입력한 것으로 낼 수 있는 응답. 아직 덜 골랐으면 null */
export function responseOf(run: Run): Answer | null {
  const { question: q, slot } = currentItem(run);
  const s = run.q;
  switch (q.input) {
    case "cell":
      return s.sel.length === 1 ? { kind: "cell", hour: s.sel[0] } : null;
    case "cells":
      return s.sel.length === 2 ? { kind: "cells", hours: [Math.min(...s.sel), Math.max(...s.sel)] } : null;
    case "sequence":
      return s.sel.length === needCount(q) ? { kind: "sequence", hours: [...s.sel] } : null;
    case "signature":
      return s.sig.sharp !== null && s.sig.letters.length >= 1 ? { kind: "signature", sharp: s.sig.sharp, letters: [...s.sig.letters] } : null;
    case "tray": {
      const gone = trayGone(q, slot);
      const entries = Object.entries(s.tray.placed).map(([h, i]) => [Number(h), i] as const);
      if (entries.length !== gone.length) return null;
      const hours: number[] = [];
      for (let i = 0; i < gone.length; i++) {
        const e = entries.find(([, ti]) => ti === i);
        if (!e) return null;
        hours.push(e[0]);
      }
      return { kind: "tray", hours };
    }
    default:
      return null;
  }
}

/** [확인]을 누를 수 있는가. 보기 입력은 누르는 즉시 판정하므로 [확인]이 없다 */
export function canSubmit(run: Run): boolean {
  if (isJudged(run) || run.done) return false;
  return responseOf(run) !== null;
}

/** [지우기]가 보이는가(차례·톱니에서만) */
export function clearVisible(run: Run): boolean {
  const q = currentItem(run).question;
  return !isJudged(run) && (q.input === "sequence" || q.input === "signature");
}

/** [지우기]를 누를 수 있는가 */
export function canClear(run: Run): boolean {
  if (!clearVisible(run)) return false;
  const q = currentItem(run).question;
  return q.input === "sequence" ? run.q.sel.length > 0 : run.q.sig.letters.length > 0 || run.q.sig.sharp !== null;
}

const withQ = (run: Run, patch: Partial<QState>): Run => ({ ...run, q: { ...run.q, ...patch } });

/** 시계판의 숫자판을 눌렀다 (칸·칸들·차례·쟁반) */
export function pressPlate(run: Run, h: Hour): Run {
  if (isJudged(run) || run.done) return run;
  const { question: q, slot } = currentItem(run);
  if (q.layout !== "board") return run;
  const s = run.q;
  if (q.input === "cell") return withQ(run, { sel: [h], msg: null });
  if (q.input === "cells") {
    if (s.sel.includes(h)) return withQ(run, { sel: s.sel.filter((x) => x !== h), msg: null });
    // 두 칸을 골랐는데 셋째를 누르면 먼저 고른 칸이 풀린다(새 글을 만들지 않고 고쳐 고르게 한다)
    return withQ(run, { sel: s.sel.length >= 2 ? [s.sel[1], h] : [...s.sel, h], msg: null });
  }
  if (q.input === "sequence") {
    if (s.sel.includes(h) || s.sel.length >= needCount(q)) return run;
    return withQ(run, { sel: [...s.sel, h], msg: null });
  }
  if (q.input === "tray") {
    const placed = { ...s.tray.placed };
    if (placed[h] !== undefined) {
      delete placed[h];
      return withQ(run, { tray: { sel: null, placed, fresh: null }, msg: null });
    }
    if (trayGone(q, slot).includes(h) && s.tray.sel !== null) {
      placed[h] = s.tray.sel;
      return withQ(run, { tray: { sel: null, placed, fresh: h }, msg: null });
    }
  }
  return run;
}

/** 쟁반의 숫자판을 눌렀다. 한 번 더 누르면 고름이 풀린다 */
export function pressTray(run: Run, i: number): Run {
  if (isJudged(run) || run.done) return run;
  if (currentItem(run).question.input !== "tray") return run;
  const s = run.q.tray;
  return withQ(run, { tray: { ...s, sel: s.sel === i ? null : i, fresh: null }, msg: null });
}

export function pressSharp(run: Run, sharp: boolean): Run {
  if (isJudged(run) || run.done || currentItem(run).question.input !== "signature") return run;
  return withQ(run, { sig: { ...run.q.sig, sharp }, msg: null });
}

export function pressLetter(run: Run, letter: string): Run {
  const s = run.q.sig;
  if (isJudged(run) || run.done || currentItem(run).question.input !== "signature") return run;
  if (s.sharp === null || s.letters.includes(letter)) return run;
  return withQ(run, { sig: { ...s, letters: [...s.letters, letter] }, msg: null });
}

export function pressClear(run: Run): Run {
  if (!canClear(run)) return run;
  const q = currentItem(run).question;
  if (q.input === "sequence") return withQ(run, { sel: run.q.sel.slice(0, -1), msg: null });
  const s = run.q.sig;
  if (s.letters.length > 0) return withQ(run, { sig: { ...s, letters: s.letters.slice(0, -1) }, msg: null });
  return withQ(run, { sig: { sharp: null, letters: [] }, msg: null });
}

/** 보기를 눌렀다: 누르는 즉시 판정한다 (R-05) */
export function pressOption(run: Run, value: string): Run {
  if (isJudged(run) || run.done) return run;
  const q = currentItem(run).question;
  if (q.input !== "choice" || !(q.options ?? []).includes(value) || run.q.picks.includes(value)) return run;
  return answer({ ...run, q: { ...run.q, picks: [...run.q.picks, value], msg: null } }, { kind: "choice", value });
}

/** [확인]을 눌렀다 */
export function submit(run: Run): Run {
  const r = responseOf(run);
  if (!canSubmit(run) || r === null) return run;
  return answer({ ...run, q: { ...run.q, msg: null } }, r);
}

/** 응답을 판정하고 다음 상태로 간다 (R-04~R-09) */
export function answer(run: Run, r: Answer): Run {
  const item = currentItem(run);
  const q = item.question;
  const j = judge(q, r);
  const s = run.q;
  const main = run.phase === "main";
  const firstTry = main ? run.firstTry.map((v, i) => (i === run.index ? s.wrong === 0 && j.correct : v)) : run.firstTry;
  if (j.correct) {
    const first = s.wrong === 0;
    const hint: HintText = { head: first ? F["F-01"] : F["F-02"], body: q.reveal };
    return { ...run, firstTry, q: { ...s, outcome: first ? "first" : "second", hint } };
  }
  const wrong = s.wrong + 1;
  if (wrong >= q.tries) {
    const hint: HintText = { head: F["F-03"], body: q.reveal };
    return { ...run, firstTry, q: { ...s, wrong, outcome: "shown", hint } };
  }
  // 처음 틀렸다: 틀린 갈래에 맞는 안내 한 문장. 가림이 있으면 등불이 저절로 켜진다 (R-07, 도움으로 세지 않는다)
  const hint: HintText = { body: j.hint ?? "" };
  let lanternOn = s.lantern;
  if (q.hide !== "none" && !lanternOn) {
    lanternOn = true;
    hint.tail = F["F-19"];
  }
  return { ...run, firstTry, q: { ...s, wrong, lantern: lanternOn, hint } };
}

/** 지금 문제의 등불이 비출 것: 가림을 푼다 / 계이름을 적는다 / 없음 */
export function lanternKind(run: Run): "unhide" | "solfege" | null {
  const { question: q, slot } = currentItem(run);
  const v = boardView(q, slot);
  return v === null ? null : lantern(q, v);
}

/** [등불]을 눌렀다 (R-12). 복습에는 이 단추가 없다 */
export function pressLantern(run: Run): Run {
  if (run.mode !== "stage" || isJudged(run) || run.done) return run;
  if (lanternKind(run) === null) return withQ(run, { msg: { body: L["L-55"].text } });
  if (run.q.lantern) return run;
  return { ...run, helped: true, q: { ...run.q, lantern: true, msg: { body: F["F-11"] } } };
}

/** 수첩을 폈다 (R-12). 도움을 쓴 것으로 센다. 복습에는 이 단추가 없다 */
export function noteOpened(run: Run): Run {
  if (run.mode !== "stage") return run;
  return { ...run, helped: true };
}

/** 수첩을 닫았다: 풀던 문제가 있으면 한마디 (F-12) */
export function noteClosed(run: Run): Run {
  if (run.mode !== "stage" || isJudged(run) || run.done) return run;
  return withQ(run, { msg: { body: F["F-12"] } });
}

/** 판정 뒤 [다음]: 다음 문제로, 마지막이면 다시 풀기나 끝으로 (R-10) */
export function next(run: Run): Run {
  if (!isJudged(run) || run.done) return run;
  const list = listOf(run);
  if (run.index + 1 < list.length) {
    const index = run.index + 1;
    return { ...run, index, q: freshQ(list[index]) };
  }
  if (run.phase === "retry" || run.mode === "review") return { ...run, done: true };
  // 본 문제를 마쳤다: 한 번에 못 맞힌 문제 가운데 앞의 둘을 같은 슬롯에서 새로 뽑아 다시 푼다
  const missed = run.firstTry.map((ok, i) => (ok ? -1 : i)).filter((i) => i >= 0);
  if (missed.length === 0 || run.sheet === null) return { ...run, done: true };
  const stage = STAGE[run.id];
  const qs = retryQuestions(run.id, run.items.map((it) => it.question), run.sheet.rng, run.sheet.used, missed);
  const retry: Item[] = qs.map((question, k) => ({ question, slot: stage.slots[missed[k]], slotId: `${toKey(run.id)}/${missed[k] + 1}` }));
  return { ...run, phase: "retry", retry, index: 0, q: freshQ(retry[0], F["F-04"]) };
}

/** 윗줄의 진행 점. 본 문제마다 하나 */
export type DotState = "now" | "good" | "done" | "todo";
export function dots(run: Run): DotState[] {
  return run.items.map((_, i) => {
    if (run.phase === "retry") return run.firstTry[i] ? "good" : "done";
    if (i === run.index) return isJudged(run) ? (run.firstTry[i] ? "good" : "done") : "now";
    if (i < run.index) return run.firstTry[i] ? "good" : "done";
    return "todo";
  });
}

export interface RunResult {
  mode: "stage" | "review";
  /** 기록의 열쇠: 판은 "1-1"…"5-3"·"top", 복습은 층 번호 */
  id: string;
  total: number;
  firstCount: number;
  helped: boolean;
  /** 판의 별 (복습은 null) */
  stars: 1 | 2 | 3 | null;
  /** 복습의 금빛 종 (판은 false) */
  bell: boolean;
  /** 슬롯마다 마지막 결과: 한 번에 맞혔는가 (R-15). 다시 풀기는 넣지 않는다 */
  slotResults: Record<string, boolean>;
  /** 결과 화면의 말 */
  lines: string[];
}

/** 끝난 판의 결과 (7-3, 7-4). 판을 도중에 나가면 이 값을 만들지도, 적지도 않는다 (R-16) */
export function runResult(run: Run): RunResult {
  const total = run.items.length;
  const firstCount = run.firstTry.filter(Boolean).length;
  const slotResults: Record<string, boolean> = {};
  run.items.forEach((it, i) => {
    slotResults[it.slotId] = run.firstTry[i];
  });
  if (run.mode === "review") {
    const bell = firstCount >= 6;
    return { mode: "review", id: run.id, total, firstCount, helped: false, stars: null, bell, slotResults, lines: [bell ? F["F-13"] : F["F-14"]] };
  }
  const n = stars(firstCount, total, run.helped);
  const need = total === 6 ? 5 : 6;
  const lines: string[] = [n === 1 ? F["F-05"] : n === 2 ? F["F-06"] : F["F-07"]];
  if (n === 1) lines.push(F["F-08"].replace("{need}", String(need)));
  else if (n === 2) lines.push(firstCount < total ? F["F-09"] : F["F-10"]);
  if (run.id === "1-1") lines.push(F["F-17"]);
  if (run.id === "1-2") lines.push(F["F-18"]);
  return { mode: "stage", id: toKey(run.id), total, firstCount, helped: run.helped, stars: n, bell: false, slotResults, lines };
}

// ───────────── 시계판에 넘길 값 ─────────────

export interface BoardOf {
  model: ClockModel | null;
  marks: ClockMarks;
  /** 눌러서 답하는 판인가 */
  live: boolean;
}

/** 지금 문제의 시계판. 판정 전에는 문제가 보여 주는 것과 고른 것, 판정 뒤에는 정답과 까닭 */
export function boardOf(run: Run, chainK?: number): BoardOf {
  const { question: q, slot } = currentItem(run);
  const s = run.q;
  if (isJudged(run)) {
    const model = postModel(q, slot, chainK);
    const marks: ClockMarks = {};
    if (q.type === "Q-01" && model) marks.fresh = model.correct[0];
    if (model && s.outcome === "shown" && (q.input === "cell" || q.input === "cells" || q.input === "sequence")) {
      // 두 번 틀린 채 끝났으면 마지막에 고른 칸 가운데 정답이 아닌 것에 붉은 테를 남긴다 (5-5)
      const right = revealView(q, slot)?.correct ?? [];
      marks.bad = s.sel.filter((h) => !right.includes(h));
    }
    return { model, marks, live: false };
  }
  const model = preModel(q, slot, s.lantern);
  const marks: ClockMarks = {};
  if (q.input === "cell" || q.input === "cells" || q.input === "sequence") marks.selected = s.sel;
  if (q.input === "sequence") marks.sequence = true;
  if (q.input === "tray") {
    marks.placed = s.tray.placed;
    marks.traySel = s.tray.sel;
    marks.fresh = s.tray.fresh;
  }
  return { model, marks, live: q.layout === "board" };
}

/** 판정 뒤에 길 따라 불을 켤 화음의 수 (Q-19~23). 없으면 0 */
export function chainLength(run: Run): number {
  const { question: q, slot } = currentItem(run);
  return playbackPath(q, revealView(q, slot))?.length ?? 0;
}

/** 안내 칸에 보일 말: 잠깐 말이 있으면 그것, 없으면 할 일·안내·풀이 */
export function hintOf(run: Run): HintText {
  return run.q.msg ?? run.q.hint;
}
