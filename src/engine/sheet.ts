// 문제지 만들기 (설계서 7-1, 8-3). 규칙 모형의 topic·make_question·make_sheet·retry_questions·make_review를 옮겼다.
import { GEN } from "./generators";
import { mulberry32, seedFor } from "./rng";
import { STAGE, STAGES, STAGE_NO } from "./stages";
import type { Question, Rng, Sheet, Slot } from "./types";

/** 문제가 묻는 '사실'. 종류가 달라도 주제가 같으면 한 문제지에서 다시 묻지 않는다. 없으면 null (R-03) */
export function topic(q: Question): string | null {
  const p = q.params;
  const T = (...parts: unknown[]) => JSON.stringify(parts);
  switch (q.type) {
    case "Q-02":
    case "Q-03":
      return T("자리", p.h);
    case "Q-06":
    case "Q-07":
    case "Q-09":
      return T("조표", p.minor, p.t);
    case "Q-11":
      return T("나란한조", p.t);
    case "Q-12": // C장조·C단조를 물으면 C단조와 E♭장조의 짝이 풀이에 나온다
      return T("나란한조", (p.t as number) - 3);
    case "Q-13": {
      const a = q.answer.kind === "choice" ? q.answer.value : "";
      if (a === "나란한조") return T("나란한조", p.t);
      if (a === "같은으뜸음조") return T("나란한조", (p.t as number) - 3);
      return null;
    }
    case "Q-14":
    case "Q-15":
    case "Q-16":
      return T("화음", p.t, p.slot);
    case "Q-19": {
      const n = p.n as number;
      return p.v === "a" ? T("딸림", n) : p.v === "b" ? T("딸림", n + 1) : T("사슬", n);
    }
    case "Q-20":
      return T("사슬", p.t);
    case "Q-21":
      return p.kind === "2" ? T("딸림", (p.t as number) + 1) : T("사슬", p.t);
    default:
      return null;
  }
}

const topicKey = (tp: string): string => `주제|${tp}`;

/**
 * 슬롯에서 문제 하나를 뽑는다. used에는 이미 낸 문제의 열쇠와 주제가 함께 들어 있다.
 * 같은 문제(열쇠)는 40번까지 다시 뽑아 피한다. 같은 주제는 처음 20번 동안만 피하고,
 * 그 안에 못 찾으면 주제만 겹치는 첫 후보를 쓴다.
 */
export function makeQuestion(rng: Rng, slot: Slot, used: Set<string>): Question {
  let keep: Question | null = null;
  let q: Question | null = null;
  let found = false;
  for (let i = 0; i < 40; i++) {
    if (i >= 20 && keep !== null) {
      q = keep;
      found = true;
      break;
    }
    q = GEN[slot.type](rng, slot);
    if (used.has(q.key)) continue;
    const tp = topic(q);
    if (tp === null || !used.has(topicKey(tp))) {
      found = true;
      break;
    }
    keep = keep ?? q;
  }
  if (!found) q = keep ?? q;
  const out = q as Question;
  used.add(out.key);
  out.topic = topic(out);
  if (out.topic !== null) used.add(topicKey(out.topic));
  out.hide = slot.hide;
  return out;
}

/** 판 stageId의 회차 round 문제지. 다시 풀기에 이어 쓸 난수와 낸 문제의 열쇠·주제도 함께 든다 */
export function makeSheet(stageId: string, round: number, seed?: number): Sheet {
  const useSeed = seed ?? seedFor(STAGE_NO[stageId], round);
  const rng = mulberry32(useSeed);
  const used = new Set<string>();
  const questions = STAGE[stageId].slots.map((slot) => makeQuestion(rng, slot, used));
  return { stageId, round, seed: useSeed, questions, rng, used };
}

/** 놓친 문제 번호(0부터) 가운데 앞의 둘까지, 같은 슬롯에서 새로 뽑는다 (R-10) */
export function retryQuestions(stageId: string, sheet: readonly Question[], rng: Rng, used: Set<string>, missed: readonly number[]): Question[] {
  const slots = STAGE[stageId].slots;
  const out: Question[] = [];
  for (const i of missed.slice(0, 2)) {
    if (slots[i].start !== undefined) used.delete(sheet[i].key); // 걸음이 정해진 슬롯은 같은 문제를 다시 낸다
    out.push(makeQuestion(rng, slots[i], used));
  }
  return out;
}

export interface ReviewSlot {
  /** "2-3/4" 꼴: 판 번호와 슬롯 번호(1부터) */
  id: string;
  slot: Slot;
}

/** 한 층의 슬롯 전체. 걸음 슬롯은 출발 음을 뽑는 보통 슬롯으로 바뀐다 (R-14) */
export function reviewSlots(floor: number): ReviewSlot[] {
  const out: ReviewSlot[] = [];
  for (const st of STAGES) {
    if (st.floor !== floor) continue;
    st.slots.forEach((sl, i) => {
      const copy: Slot = { ...sl };
      if (copy.start !== undefined) {
        delete copy.start;
        copy.ruler = false;
      }
      out.push({ id: `${st.id}/${i + 1}`, slot: copy });
    });
  }
  return out;
}

export interface ReviewQuestion {
  id: string;
  slot: Slot;
  question: Question;
}

/** 복습 문제지: 그 층의 슬롯에서 여덟 개. 덜 익힌 슬롯은 무게 3 (R-14) */
export function makeReview(floor: number, round: number, weakSlots: Iterable<string> = []): ReviewQuestion[] {
  const rng = mulberry32(seedFor(100 + floor, round));
  const pool = reviewSlots(floor);
  const weak = new Set(weakSlots);
  const w: number[] = pool.map((p) => (weak.has(p.id) ? 3 : 1));
  const chosen: ReviewSlot[] = [];
  for (let n = 0; n < 8; n++) {
    const total = w.reduce((a, b) => a + b, 0);
    const x = rng() * total;
    let acc = 0;
    let i = 0;
    for (; i < w.length; i++) {
      acc += w[i];
      if (x < acc && w[i] > 0) break;
    }
    if (i === w.length) i = w.length - 1;
    chosen.push(pool[i]);
    w[i] = 0;
  }
  const used = new Set<string>();
  return chosen.map((c) => ({ id: c.id, slot: c.slot, question: makeQuestion(rng, c.slot, used) }));
}

/** 별 (R-11): firstTry 한 번에 맞힌 수, total 본 문제 수, helped 등불·수첩을 썼는가 */
export function stars(firstTry: number, total: number, helped: boolean): 1 | 2 | 3 {
  const need = total === 6 ? 5 : 6;
  if (firstTry === total && !helped) return 3;
  if (firstTry >= need) return 2;
  return 1;
}
