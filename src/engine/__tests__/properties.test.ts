// 문제지가 지켜야 할 성질 (설계서 17-1): 문제마다 정답이 하나, 첫 오답 안내가 정답을 드러내지 않음,
// 판정 전의 시계판이 정답을 드러내지 않음, 한 문제지에 같은 문제·같은 주제가 없음. 규칙 모형의 checks.py를 옮겼다.
import { describe, expect, it } from "vitest";
import { judge, makeReview, makeSheet, mulberry32, retryQuestions } from "@/engine";
import { STAGES } from "@/engine/stages";
import type { Question, Slot } from "@/engine/types";
import { checkBoard, hasToken, must, responsesOf, secretsOf } from "./helpers";
import { htxt } from "@/engine/music";

const ROUNDS = 200;

function checkQuestion(q: Question, slot: Slot, where: string, aux: () => number) {
  checkBoard(q, slot);
  if (q.input === "choice") {
    const o = q.options ?? [];
    must(new Set(o).size === o.length, `보기가 겹침 ${where}`);
    must(o.length >= 3 && o.length <= 4, `보기는 3~4개 ${where}`);
    must(o.filter((x) => q.choiceInfo?.[x].cls === "정답").length === 1, `정답 보기가 하나가 아님 ${where}`);
    must(q.answer.kind === "choice" && o.includes(q.answer.value), `정답이 보기에 없음 ${where}`);
  }
  const secrets = secretsOf(q);
  let ok = 0;
  for (const r of responsesOf(q, aux)) {
    const j = judge(q, r);
    if (j.correct) {
      ok++;
      must(j.hint === null && j.hintId === null, `정답에 안내가 붙음 ${where}`);
      continue;
    }
    must(j.hint && j.hintId, `오답에 안내가 없음 ${where} ${JSON.stringify(r)}`);
    for (const s of secrets) must(!hasToken(j.hint, s), `안내에 정답이 드러남 ${where} ${q.prompt} / ${j.hint} / ${s}`);
  }
  must(ok === 1, `정답이 하나가 아님 ${where} ${q.prompt} ${ok}`);
  // 풀이에 정답이 들어 있는가
  const a = q.answer;
  if (a.kind === "cell") must(q.reveal.includes(htxt(a.hour)), `풀이에 정답 자리가 없음 ${where} ${q.reveal}`);
  else if (a.kind === "cells") must(a.hours.every((h) => q.reveal.includes(htxt(h))), `풀이에 정답 자리가 없음 ${where}`);
  else if (a.kind === "choice" && q.type !== "Q-05" && q.type !== "Q-13") must(q.reveal.includes(a.value), `풀이에 정답이 없음 ${where} ${q.reveal}`);
}

describe(`문제지의 성질 (판마다 ${ROUNDS}회차)`, () => {
  for (const st of STAGES) {
    it(`판 ${st.id}`, () => {
      const aux = mulberry32(777);
      for (let rd = 0; rd < ROUNDS; rd++) {
        const sheet = makeSheet(st.id, rd);
        const qs = sheet.questions;
        expect(qs.length).toBe(st.slots.length);
        expect([6, 8]).toContain(qs.length);
        expect(new Set(qs.map((q) => q.key)).size, `${st.id}/${rd} 같은 문제`).toBe(qs.length);
        const topics = qs.map((q) => q.topic).filter((t): t is string => t !== null);
        expect(new Set(topics).size, `${st.id}/${rd} 같은 주제를 두 번 물음`).toBe(topics.length);
        qs.forEach((q, i) => {
          expect(q.type).toBe(st.slots[i].type);
          expect(q.hide).toBe(st.slots[i].hide);
          checkQuestion(q, st.slots[i], `${st.id}/${rd}/${i + 1}`, aux);
        });
        if (rd < 40) {
          const missed = [rd % qs.length, (rd + 3) % qs.length].sort((a, b) => a - b);
          const rq = retryQuestions(st.id, qs, sheet.rng, sheet.used, missed);
          expect(rq.length).toBe(2);
          rq.forEach((q, j) => checkQuestion(q, st.slots[missed[j]], `${st.id}/${rd}/다시${j + 1}`, aux));
        }
      }
    });
  }
  it("복습: 8개, 서로 다른 슬롯, 서로 다른 문제", () => {
    const aux = mulberry32(4242);
    for (let floor = 1; floor <= 5; floor++) {
      for (let rd = 0; rd < 150; rd++) {
        const weak = new Set<string>();
        const rv = makeReview(floor, rd, weak);
        expect(rv.length).toBe(8);
        expect(new Set(rv.map((r) => r.id)).size).toBe(8);
        expect(new Set(rv.map((r) => r.question.key)).size).toBe(8);
        for (const r of rv) {
          expect(r.slot.start, "복습에는 걸음 슬롯이 없다").toBeUndefined();
          checkQuestion(r.question, r.slot, `복습${floor}/${rd}/${r.id}`, aux);
        }
      }
    }
  });
  it("복습: 덜 익힌 슬롯이 더 자주 뽑힌다(무게 3 대 1)", () => {
    const weak = new Set(["2-1/1", "2-2/2"]);
    const cnt = new Map<string, number>();
    for (let rd = 0; rd < 2000; rd++) for (const r of makeReview(2, rd, weak)) cnt.set(r.id, (cnt.get(r.id) ?? 0) + 1);
    const w = [...weak].reduce((a, id) => a + (cnt.get(id) ?? 0), 0) / weak.size / 2000;
    const others = [...cnt.entries()].filter(([id]) => !weak.has(id));
    const o = others.reduce((a, [, v]) => a + v, 0) / (20 - weak.size) / 2000;
    expect(w).toBeGreaterThan(0.65);
    expect(w).toBeLessThan(0.85);
    expect(o).toBeGreaterThan(0.3);
    expect(o).toBeLessThan(0.42);
  });
  it("1-1과 1-2는 걸음이 정해진 판이다: 회차가 달라도 같은 문제, 보기의 차례만 달라진다", () => {
    for (const id of ["1-1", "1-2"]) {
      const keys = new Set(makeSheet(id, 0).questions.map((q) => q.key).join("|"));
      for (let rd = 1; rd < 30; rd++) expect(new Set(makeSheet(id, rd).questions.map((q) => q.key).join("|"))).toEqual(keys);
    }
  });
});
