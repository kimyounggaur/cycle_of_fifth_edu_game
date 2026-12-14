// 한 판의 진행 규칙(R-04~R-16)을 사람이 누르듯 눌러서 확인한다.
import { describe, expect, it } from "vitest";
import { judge, mulberry32, STAGES } from "@/engine";
import type { Answer, Question } from "@/engine";
import { F, L } from "@/engine/copy";
import { toKey } from "@/game/ids";
import { hasToken, responsesOf, secretsOf } from "@/engine/__tests__/helpers";
import {
  boardOf, canClear, canSubmit, chainLength, clearVisible, currentItem, dots, hintOf, isJudged, lanternKind, needCount, next, noteClosed, noteOpened,
  pressClear, pressLantern, pressLetter, pressOption, pressPlate, pressSharp, pressTray, runResult, startReviewRun, startStageRun, submit,
} from "@/game/run";
import type { Run } from "@/game/run";

/** 틀린 채 남은 입력을 사람이 지우듯 지운다 (처음 틀려도 고른 것이 남기 때문이다) */
function resetInput(run: Run): Run {
  const q = currentItem(run).question;
  let a = run;
  if (q.input === "cells") for (const h of [...a.q.sel]) a = pressPlate(a, h);
  else if (q.input === "sequence") while (a.q.sel.length > 0) a = pressClear(a);
  else if (q.input === "signature") while (canClear(a)) a = pressClear(a);
  else if (q.input === "tray") for (const h of Object.keys(a.q.tray.placed)) a = pressPlate(a, Number(h));
  return a;
}

/** 응답을 화면 조작(누르기)으로 옮겨 낸다 */
function press(run0: Run, r: Answer): Run {
  const run = resetInput(run0);
  switch (r.kind) {
    case "choice":
      return pressOption(run, r.value);
    case "cell":
      return submit(pressPlate(run, r.hour));
    case "cells":
      return submit(r.hours.reduce((a, h) => pressPlate(a, h), run));
    case "sequence":
      return submit(r.hours.reduce((a, h) => pressPlate(a, h), run));
    case "signature": {
      let a = pressSharp(run, r.sharp);
      for (const L2 of r.letters) a = pressLetter(a, L2);
      return submit(a);
    }
    case "tray": {
      let a = run;
      r.hours.forEach((h, i) => {
        a = pressPlate(pressTray(a, i), h);
      });
      return submit(a);
    }
  }
}

const wrongOf = (q: Question, salt = 1): Answer => {
  const w = responsesOf(q, mulberry32(salt)).filter((r) => !judge(q, r).correct);
  if (w.length === 0) throw new Error(`틀린 응답을 만들 수 없어요: ${q.type}`);
  return w[0];
};

/** 문제 하나를 풀어 [다음]까지 누른다. tries: 먼저 틀리는 횟수 */
function solve(run: Run, wrongTimes: 0 | 1 | 2): Run {
  let r = run;
  const q = currentItem(r).question;
  for (let k = 0; k < wrongTimes; k++) {
    const w = responsesOf(q, mulberry32(k + 7)).filter((x) => !judge(q, x).correct && !(x.kind === "choice" && r.q.picks.includes(x.value)));
    r = press(r, w[0]);
  }
  if (wrongTimes < 2) r = press(r, q.answer);
  expect(isJudged(r)).toBe(true);
  return next(r);
}

describe("정답만 맞히는 판 (별 셋)", () => {
  for (const st of STAGES) {
    it(`${st.id}: 한 번에 모두 맞히면 다시 풀기 없이 끝나고 별 셋`, () => {
      for (const round of [1, 2, 3]) {
        let run = startStageRun(st.id, round);
        expect(run.items.length).toBe(st.slots.length);
        for (let i = 0; i < run.items.length; i++) {
          expect(run.index).toBe(i);
          const before = run;
          expect(hintOf(before).body).toBe(currentItem(before).question.todo);
          run = press(run, currentItem(run).question.answer);
          expect(run.q.outcome).toBe("first");
          expect(hintOf(run).head).toBe(F["F-01"]);
          expect(hintOf(run).body).toBe(currentItem(run).question.reveal);
          run = next(run);
        }
        expect(run.done).toBe(true);
        expect(run.phase).toBe("main");
        const res = runResult(run);
        expect(res.stars).toBe(3);
        expect(res.firstCount).toBe(res.total);
        expect(Object.values(res.slotResults).every(Boolean)).toBe(true);
        expect(res.lines[0]).toBe(F["F-07"]);
      }
    });
  }
});

describe("틀린 뒤의 흐름", () => {
  it("첫 오답: 안내 한 문장, 답이 새지 않는다. 가림이 있으면 등불이 저절로 켜진다(도움은 아님)", () => {
    for (const st of STAGES) {
      for (const round of [1, 2]) {
        let run = startStageRun(st.id, round);
        for (let i = 0; i < run.items.length; i++) {
          const item = currentItem(run);
          const q = item.question;
          const lit0 = run.q.lantern;
          const w = wrongOf(q);
          const after = press(run, w);
          expect(after.q.outcome, `${st.id}/${i + 1}`).toBe("none");
          expect(after.q.wrong).toBe(1);
          expect(after.helped).toBe(false);
          const h = hintOf(after);
          expect(h.body.length).toBeGreaterThan(0);
          for (const sec of secretsOf(q)) expect(hasToken(h.body, sec), `${st.id}/${i + 1} 안내에 ${sec} 가 나왔어요: ${h.body}`).toBe(false);
          if (q.hide !== "none") {
            expect(after.q.lantern).toBe(true);
            expect(h.tail).toBe(F["F-19"]);
          } else {
            expect(after.q.lantern).toBe(lit0);
            expect(h.tail).toBeUndefined();
          }
          // 고른 것은 남아 있고, 보기는 틀린 보기를 다시 누를 수 없다
          if (q.input === "choice") {
            const again = pressOption(after, (w as { value: string }).value);
            expect(again).toBe(after);
          }
          run = solve(run, 0); // 다음 문제로 (정답으로 넘긴다)
        }
      }
    }
  });

  it("두 번 틀리면 정답을 보여 주고(F-03) 풀이를 낸다", () => {
    for (const st of STAGES) {
      let run = startStageRun(st.id, 1);
      for (let i = 0; i < run.items.length; i++) {
        const q = currentItem(run).question;
        let r = run;
        for (let k = 0; k < q.tries; k++) {
          const w = responsesOf(q, mulberry32(k + 3)).filter((x) => !judge(q, x).correct && !(x.kind === "choice" && r.q.picks.includes(x.value)));
          r = press(r, w[0]);
        }
        expect(r.q.outcome).toBe("shown");
        expect(hintOf(r).head).toBe(F["F-03"]);
        expect(hintOf(r).body).toBe(q.reveal);
        expect(r.firstTry[i]).toBe(false);
        const b = boardOf(r);
        expect(b.live).toBe(false);
        if (q.layout !== "words") expect(b.model).not.toBeNull();
        run = next(r);
      }
    }
  });

  it("둘째 번에 맞히면 F-02, 한 번에 맞힌 것으로 세지 않는다", () => {
    const run = startStageRun("2-1", 1);
    const q = currentItem(run).question;
    const r = press(press(run, wrongOf(q)), q.answer);
    expect(r.q.outcome).toBe("second");
    expect(hintOf(r).head).toBe(F["F-02"]);
    expect(r.firstTry[0]).toBe(false);
  });
});

describe("다시 풀기 (R-10)와 별", () => {
  it("모두 한 번에 못 맞히면 앞의 둘을 같은 슬롯에서 새로 뽑아 다시 푼다. 별에는 넣지 않는다", () => {
    for (const st of STAGES) {
      let run = startStageRun(st.id, 1);
      const types = run.items.map((it) => it.question.type);
      for (let i = 0; i < run.items.length; i++) run = solve(run, 1);
      expect(run.phase, st.id).toBe("retry");
      expect(run.done).toBe(false);
      expect(run.retry.length).toBe(2);
      expect(run.retry.map((it) => it.slotId)).toEqual([`${toKey(st.id)}/1`, `${toKey(st.id)}/2`]);
      expect(run.retry.map((it) => it.question.type)).toEqual(types.slice(0, 2));
      expect(hintOf(run).head).toBe(F["F-04"]);
      expect(dots(run).every((d) => d === "done")).toBe(true);
      // 다시 풀기도 기회는 두 번이고, 틀려도 별에는 영향이 없다
      run = solve(run, 2);
      expect(run.phase).toBe("retry");
      expect(run.index).toBe(1);
      run = solve(run, 0);
      expect(run.done).toBe(true);
      const res = runResult(run);
      expect(res.stars).toBe(1);
      expect(res.firstCount).toBe(0);
      expect(res.lines[0]).toBe(F["F-05"]);
      expect(res.lines[1]).toBe(F["F-08"].replace("{need}", st.slots.length === 6 ? "5" : "6"));
    }
  });

  it("틀린 문제가 하나뿐이면 다시 풀기도 하나", () => {
    let run = startStageRun("2-2", 1);
    for (let i = 0; i < run.items.length; i++) run = solve(run, i === 3 ? 1 : 0);
    expect(run.phase).toBe("retry");
    expect(run.retry.length).toBe(1);
    expect(run.retry[0].slotId).toBe("2-2/4");
    run = solve(run, 0);
    expect(run.done).toBe(true);
    const res = runResult(run);
    expect(res.firstCount).toBe(5);
    expect(res.stars).toBe(2);
    expect(res.lines).toEqual([F["F-06"], F["F-09"]]);
  });

  it("다시 풀기의 결과는 슬롯 결과에 적지 않는다 (R-15)", () => {
    let run = startStageRun("2-2", 1);
    for (let i = 0; i < run.items.length; i++) run = solve(run, i === 3 ? 1 : 0);
    run = solve(run, 0);
    const res = runResult(run);
    expect(res.slotResults["2-2/4"]).toBe(false);
    expect(Object.keys(res.slotResults).length).toBe(6);
  });

  it("도움을 쓰고 모두 맞히면 별 둘과 F-10", () => {
    // 등불이 있는 문제를 먼저 찾는다
    let run = startStageRun("3-3", 1);
    let used = false;
    for (let i = 0; i < run.items.length; i++) {
      if (!used && !isJudged(run) && lanternKind(run) !== null) {
        run = pressLantern(run);
        used = true;
      }
      run = solve(run, 0);
    }
    expect(used).toBe(true);
    expect(run.done).toBe(true);
    const res = runResult(run);
    expect(res.helped).toBe(true);
    expect(res.stars).toBe(2);
    expect(res.lines).toEqual([F["F-06"], F["F-10"]]);
  });

  it("1-1과 1-2를 마치면 F-17, F-18을 덧붙인다", () => {
    for (const [id, f] of [["1-1", "F-17"], ["1-2", "F-18"]] as const) {
      let run = startStageRun(id, 1);
      for (let i = 0; i < run.items.length; i++) run = solve(run, 0);
      expect(runResult(run).lines).toContain(F[f]);
    }
  });
});

describe("등불과 수첩 (R-12)", () => {
  it("등불을 켜면 도움, F-11. 켠 뒤 다시 눌러도 그대로", () => {
    let run = startStageRun("3-3", 1);
    while (lanternKind(run) === null) run = solve(run, 0);
    expect(run.helped).toBe(false);
    run = pressLantern(run);
    expect(run.helped).toBe(true);
    expect(run.q.lantern).toBe(true);
    expect(hintOf(run).body).toBe(F["F-11"]);
    expect(pressLantern(run)).toBe(run);
  });

  it("비출 것이 없는 문제에서는 L-55이고 도움이 아니다", () => {
    let run = startStageRun("1-3", 1);
    let found = false;
    for (let i = 0; i < run.items.length; i++) {
      if (lanternKind(run) === null) {
        const r = pressLantern(run);
        expect(r.helped).toBe(false);
        expect(r.q.lantern).toBe(false);
        expect(hintOf(r).body).toBe(L["L-55"].text);
        found = true;
        break;
      }
      run = solve(run, 0);
    }
    expect(found).toBe(true);
  });

  it("수첩을 펴면 도움, 닫으면 F-12", () => {
    let run = startStageRun("2-1", 1);
    run = noteOpened(run);
    expect(run.helped).toBe(true);
    run = noteClosed(run);
    expect(hintOf(run).body).toBe(F["F-12"]);
  });

  it("복습에는 등불·수첩이 없다", () => {
    let run = startReviewRun(3, 1, []);
    run = noteOpened(run);
    expect(run.helped).toBe(false);
    const r = pressLantern(run);
    expect(r.helped).toBe(false);
    expect(r.q.lantern).toBe(false);
  });
});

describe("입력 여섯 가지", () => {
  const find = (stage: string, type: string): Run => {
    for (let round = 1; round < 40; round++) {
      let run = startStageRun(stage, round);
      for (let i = 0; i < run.items.length; i++) {
        if (currentItem(run).question.type === type) return run;
        run = solve(run, 0);
      }
    }
    throw new Error("없어요");
  };

  it("칸: 다른 칸을 누르면 바뀌고 [확인]에서 판정한다", () => {
    const run = find("1-3", "Q-02");
    const q = currentItem(run).question;
    expect(canSubmit(run)).toBe(false);
    const a = pressPlate(pressPlate(run, 3), 8);
    expect(a.q.sel).toEqual([8]);
    expect(canSubmit(a)).toBe(true);
    expect(isJudged(a)).toBe(false);
    expect(needCount(q)).toBe(1);
    expect(clearVisible(a)).toBe(false);
  });

  it("칸들: 둘까지, 다시 누르면 풀리고, 셋째를 누르면 먼저 고른 칸이 풀린다", () => {
    let run: Run | null = null;
    for (let round = 1; round < 60 && run === null; round++) {
      let r = startStageRun("4-3", round);
      for (let i = 0; i < r.items.length; i++) {
        if (currentItem(r).question.input === "cells") {
          run = r;
          break;
        }
        r = solve(r, 0);
      }
    }
    expect(run).not.toBeNull();
    let a = pressPlate(pressPlate(run!, 2), 5);
    expect(a.q.sel).toEqual([2, 5]);
    expect(canSubmit(a)).toBe(true);
    expect(pressPlate(a, 9).q.sel).toEqual([5, 9]);
    a = pressPlate(a, 2);
    expect(a.q.sel).toEqual([5]);
    expect(canSubmit(a)).toBe(false);
  });

  it("차례: 눌린 칸은 다시 누를 수 없고, [지우기]는 마지막 하나를 지운다", () => {
    const run = find("5-2", "Q-20");
    const q = currentItem(run).question;
    const n = needCount(q);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(clearVisible(run)).toBe(true);
    expect(canClear(run)).toBe(false);
    let a = pressPlate(pressPlate(run, 4), 5);
    expect(pressPlate(a, 4)).toBe(a);
    expect(a.q.sel).toEqual([4, 5]);
    expect(canClear(a)).toBe(true);
    a = pressClear(a);
    expect(a.q.sel).toEqual([4]);
    expect(canSubmit(a)).toBe(false);
  });

  it("톱니: ♯·♭를 고르기 전에는 글자가 안 눌리고, 같은 글자는 한 번만, [지우기]는 글자 → 기호 순", () => {
    const run = find("2-2", "Q-09");
    expect(pressLetter(run, "F")).toBe(run);
    let a = pressSharp(run, true);
    a = pressLetter(pressLetter(a, "F"), "C");
    expect(pressLetter(a, "F")).toBe(a);
    expect(a.q.sig).toEqual({ sharp: true, letters: ["F", "C"] });
    expect(canSubmit(a)).toBe(true);
    a = pressClear(pressClear(a));
    expect(a.q.sig).toEqual({ sharp: true, letters: [] });
    expect(canSubmit(a)).toBe(false);
    a = pressClear(a);
    expect(a.q.sig).toEqual({ sharp: null, letters: [] });
    expect(canClear(a)).toBe(false);
  });

  it("쟁반: 쟁반의 숫자판을 고르고 빈자리를 누르면 달리고, 단 판을 누르면 쟁반으로 돌아간다", () => {
    const run = find("1-3", "Q-04");
    const q = currentItem(run).question;
    const gone = boardOf(run).model!.gone;
    expect(gone.length).toBeGreaterThanOrEqual(2);
    // 쟁반을 고르지 않고 빈자리를 누르면 아무 일 없다
    expect(pressPlate(run, gone[0])).toBe(run);
    let a = pressPlate(pressTray(run, 0), gone[1]);
    expect(a.q.tray.placed).toEqual({ [gone[1]]: 0 });
    expect(a.q.tray.sel).toBeNull();
    expect(canSubmit(a)).toBe(false);
    a = pressPlate(a, gone[1]);
    expect(a.q.tray.placed).toEqual({});
    expect(pressTray(pressTray(a, 1), 1).q.tray.sel).toBeNull();
    expect(q.input).toBe("tray");
    // 모두 달면 [확인]
    const all = q.answer.kind === "tray" ? q.answer.hours : [];
    let b = run;
    all.forEach((h, i) => {
      b = pressPlate(pressTray(b, i), h);
    });
    expect(canSubmit(b)).toBe(true);
    expect(submit(b).q.outcome).toBe("first");
  });

  it("보기: 누르는 즉시 판정, 판정 뒤에는 눌러도 달라지지 않는다", () => {
    const run = find("2-1", "Q-06");
    const q = currentItem(run).question;
    const r = pressOption(run, q.answer.kind === "choice" ? q.answer.value : "");
    expect(r.q.outcome).toBe("first");
    expect(pressOption(r, (q.options ?? [])[0])).toBe(r);
  });
});

describe("복습 「태엽 감기」", () => {
  it("여덟 문제, 다시 풀기 없음, 여섯 문제 이상을 한 번에 맞히면 금빛 종", () => {
    for (let floor = 1; floor <= 5; floor++) {
      for (const hits of [8, 6, 5, 0]) {
        let run = startReviewRun(floor, 1, []);
        expect(run.items.length).toBe(8);
        for (let i = 0; i < 8; i++) run = solve(run, i < hits ? 0 : 1);
        expect(run.done).toBe(true);
        expect(run.phase).toBe("main");
        const res = runResult(run);
        expect(res.mode).toBe("review");
        expect(res.stars).toBeNull();
        expect(res.bell).toBe(hits >= 6);
        expect(res.lines).toEqual([hits >= 6 ? F["F-13"] : F["F-14"]]);
        expect(Object.keys(res.slotResults).length).toBe(8);
      }
    }
  });
});

describe("판 도중에 나가면 (R-16)", () => {
  it("결과를 만들지 않아도 판은 계속 같은 문제지를 낸다 (같은 회차는 같은 문제지)", () => {
    const a = startStageRun("3-1", 4);
    const b = startStageRun("3-1", 4);
    expect(a.items.map((i) => i.question.key)).toEqual(b.items.map((i) => i.question.key));
    const c = startStageRun("3-1", 5);
    expect(c.items.map((i) => i.question.key)).not.toEqual(a.items.map((i) => i.question.key));
  });
});

describe("길 따라 불 켜기", () => {
  it("사슬이 있는 문제는 k번째 불까지만 켜고, 다 켜진 뒤에야 맞음 표시를 단다", () => {
    let withChain = 0;
    for (const st of STAGES) {
      for (let round = 0; round < 3; round++) {
        const run = startStageRun(st.id, round);
        for (let i = 0; i < run.items.length; i++) {
          const r = { ...run, index: i, q: { ...run.q, outcome: "first" as const } };
          const len = chainLength(r);
          const full = boardOf(r).model;
          if (len === 0) {
            expect(Object.keys(full?.chainNo ?? {}).length, `${st.id}/${i + 1}`).toBe(0);
            continue;
          }
          withChain++;
          expect(len).toBeGreaterThanOrEqual(2);
          for (let k = 0; k <= len; k++) {
            const m = boardOf(r, k).model!;
            expect(Object.keys(m.chainNo).length, `${st.id}/${i + 1} k=${k}`).toBe(k);
            if (k < len) expect(m.correct, `${st.id}/${i + 1} k=${k}`).toEqual([]);
            else expect(m.correct.length, `${st.id}/${i + 1}`).toBeGreaterThan(0);
          }
        }
      }
    }
    expect(withChain).toBeGreaterThan(10);
  });
});
