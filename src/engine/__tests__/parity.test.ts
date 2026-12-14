// 규칙 모형(파이썬)이 낸 검산 값과 타입스크립트 엔진의 값이 글자 하나까지 같은지 본다 (설계서 8-4의 6, 16장 1단계).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { arrowEnds, boardView, judge, lantern, makeReview, makeSheet, mulberry32, reviewSlots, retryQuestions, revealView, rulerKey, seedFor, stars, visibleNames, fmt } from "@/engine";
import type { Answer, BoardView, Judgement, Question, RevealView } from "@/engine";
import { STAGE } from "@/engine/stages";

interface BoardRec { view: BoardView; visible: string[][]; lantern: string | null }
interface ItemRec { question: Question; board: BoardRec | null; reveal: RevealView | null; arrow: [number, number] | null; ruler: number | null; judgments: [Answer, Judgement][]; id?: string }
interface Golden {
  meta: { baseSeed: number; rounds: number };
  rng: { seed: number; values: number[] }[];
  sheets: { stage: string; round: number; seed: number; items: ItemRec[]; retry: { missed: number[]; items: ItemRec[] } }[];
  reviews: { floor: number; round: number; seed: number; weak: string[]; items: ItemRec[] }[];
  stars: [number, number, boolean, number][];
  fmt: [string, Record<string, string>, string][];
}

const golden: Golden = JSON.parse(gunzipSync(readFileSync(path.resolve(__dirname, "../../../docs/golden/golden.json.gz"))).toString("utf-8"));

/** 문제 하나와 그 판정·시계판이 검산 값과 같은지 본다 */
function expectItem(q: Question, slot: Parameters<typeof boardView>[1], rec: ItemRec, where: string) {
  expect(q, `${where} 문제`).toEqual(rec.question);
  const bv = boardView(q, slot);
  if (rec.board === null) expect(bv, `${where} 시계판`).toBeNull();
  else {
    expect(bv, `${where} 시계판`).toEqual(rec.board.view);
    expect(visibleNames(bv as BoardView), `${where} 보이는 이름`).toEqual(rec.board.visible);
    expect(lantern(q, bv), `${where} 등불`).toBe(rec.board.lantern);
  }
  expect(revealView(q, slot), `${where} 판정 뒤 시계판`).toEqual(rec.reveal);
  expect(arrowEnds(q), `${where} 화살표`).toEqual(rec.arrow);
  expect(rulerKey(q), `${where} 건반 띠`).toBe(rec.ruler);
  for (const [resp, want] of rec.judgments) expect(judge(q, resp), `${where} 판정 ${JSON.stringify(resp)}`).toEqual(want);
}

describe("난수", () => {
  it("부록 D의 처음 다섯 값", () => {
    const r = mulberry32(20261210);
    const got = Array.from({ length: 5 }, () => r().toFixed(10));
    expect(got).toEqual(["0.7671081519", "0.7758980347", "0.1170745499", "0.2545314510", "0.3743705356"]);
  });
  it("부록 D의 시드", () => {
    expect(seedFor(1, 0)).toBe(20262219); // 1-1의 0회차
    expect(seedFor(6, 0)).toBe(20267264); // 2-3의 0회차
    expect(seedFor(16 - 1 + 0, 0) > 0).toBe(true);
    expect(seedFor(15, 3)).toBe(20300102); // 5-3의 3회차
    expect(seedFor(16, 0)).toBe(20277354); // 꼭대기의 0회차
    expect(seedFor(102, 5)).toBe(20403723); // 2층 복습의 5회차
  });
  it("규칙 모형과 같은 값을 낸다(일곱 시드 × 250개)", () => {
    for (const { seed, values } of golden.rng) {
      const r = mulberry32(seed);
      for (const v of values) expect(r()).toBe(v);
    }
  });
});

describe("문장 틀과 조사", () => {
  it("규칙 모형과 같은 글이 나온다", () => {
    for (const [tpl, kw, want] of golden.fmt) expect(fmt(tpl, kw)).toBe(want);
  });
});

describe("별", () => {
  it("문턱이 같다", () => {
    for (const [ft, total, helped, want] of golden.stars) expect(stars(ft, total, helped)).toBe(want);
  });
});

describe("문제지 16판 × 50회차 (문제, 판정, 시계판, 다시 풀기)", () => {
  it("검산 값의 크기가 설계서와 같다", () => {
    expect(golden.sheets.length).toBe(16 * 50);
    expect(golden.reviews.length).toBe(5 * 50);
  });
  for (const stageId of ["1-1", "1-2", "1-3", "2-1", "2-2", "2-3", "3-1", "3-2", "3-3", "4-1", "4-2", "4-3", "5-1", "5-2", "5-3", "꼭대기"]) {
    it(`판 ${stageId}`, () => {
      const slots = STAGE[stageId].slots;
      for (const rec of golden.sheets.filter((s) => s.stage === stageId)) {
        const sheet = makeSheet(stageId, rec.round);
        expect(sheet.seed).toBe(rec.seed);
        expect(sheet.questions.length).toBe(rec.items.length);
        sheet.questions.forEach((q, i) => expectItem(q, slots[i], rec.items[i], `${stageId}/${rec.round}/${i + 1}`));
        const rq = retryQuestions(stageId, sheet.questions, sheet.rng, sheet.used, rec.retry.missed);
        expect(rq.length).toBe(rec.retry.items.length);
        rq.forEach((q, j) => expectItem(q, slots[rec.retry.missed[j]], rec.retry.items[j], `${stageId}/${rec.round}/다시${j + 1}`));
      }
    });
  }
});

describe("복습 5층 × 50회차", () => {
  for (let floor = 1; floor <= 5; floor++) {
    it(`${floor}층`, () => {
      for (const rec of golden.reviews.filter((r) => r.floor === floor)) {
        const rv = makeReview(floor, rec.round, rec.weak);
        expect(rv.length).toBe(8);
        rv.forEach((item, i) => {
          expect(item.id).toBe(rec.items[i].id);
          expectItem(item.question, item.slot, rec.items[i], `복습${floor}/${rec.round}/${i + 1}`);
        });
      }
    });
  }
  it("층마다 슬롯 수가 18·20·20·18·20이다(R-14)", () => {
    expect([1, 2, 3, 4, 5].map((f) => reviewSlots(f).length)).toEqual([18, 20, 20, 18, 20]);
  });
});
