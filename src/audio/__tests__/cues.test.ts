import { describe, expect, it } from "vitest";
import { STAGES, makeReview, makeSheet } from "@/engine";
import type { Question } from "@/engine";
import { ANSWER_AT, cueFor, parseChord, parseChords, rightPlan, shownPlan, soundOf, startPlan, wrongPlan } from "../cues";
import type { Snap } from "../cues";
import { CHORD_GAP, CHORD_STEPS, peakOf } from "../events";
import type { BellEvent } from "../events";

const mod = (x: number, m: number) => ((x % m) + m) % m;

/** 진행 한 줄을 화음들로 되읽는다: 0.75초 칸마다 한 화음. 근음(맨 아래)과 쌓음으로 이름의 끝(접미)을 찾는다 */
function chordsOf(ev: readonly BellEvent[]): Array<{ i: number; pc: number; suffix: string }> {
  const groups = new Map<number, BellEvent[]>();
  for (const e of ev) {
    const i = Math.floor((e.t0 + 1e-6) / CHORD_GAP);
    groups.set(i, [...(groups.get(i) ?? []), e]);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([i, es]) => {
      const sorted = [...es].sort((a, b) => a.t0 - b.t0);
      const root = mod(sorted[0].midi, 12);
      const steps = [...new Set(sorted.map((e) => mod(e.midi - root, 12)))].sort((a, b) => a - b);
      const suffix = Object.keys(CHORD_STEPS).find((s) => [...new Set(CHORD_STEPS[s])].sort((a, b) => a - b).join() === steps.join());
      return { i, pc: root, suffix: suffix ?? "?" };
    });
}

/** 글에 적힌 화음 이름들을 같은 꼴로 */
const named = (...names: string[]) =>
  names.map((n) => {
    const c = parseChord(n);
    if (c === null) throw new Error(`읽을 수 없는 화음 이름: ${n}`);
    return c;
  });
const asChords = (ev: readonly BellEvent[]) => chordsOf(ev).map(({ pc, suffix }) => ({ pc, suffix }));

/** 여러 판·여러 회차의 문제와 복습 문제 */
function manyQuestions(): Question[] {
  const out: Question[] = [];
  for (const st of STAGES) for (let round = 0; round < 6; round++) out.push(...makeSheet(st.id, round).questions);
  for (let floor = 1; floor <= 5; floor++) for (let round = 0; round < 4; round++) out.push(...makeReview(floor, round).map((r) => r.question));
  return out;
}
const QS = manyQuestions();
const ofType = (t: string) => QS.filter((q) => q.type === t);

describe("화음 이름 읽기", () => {
  it("근음과 접미", () => {
    expect(parseChord("C")).toEqual({ pc: 0, suffix: "" });
    expect(parseChord("B♭m7")).toEqual({ pc: 10, suffix: "m7" });
    expect(parseChord("F♯m7(♭5)")).toEqual({ pc: 6, suffix: "m7(♭5)" });
    expect(parseChord("G♭M7")).toEqual({ pc: 6, suffix: "M7" });
    expect(parseChord("E♭7")).toEqual({ pc: 3, suffix: "7" });
    expect(parseChord("Adim")).toEqual({ pc: 9, suffix: "dim" });
  });
  it("읽을 수 없는 것은 null", () => {
    expect(parseChord("(  )")).toBeNull();
    expect(parseChord("H7")).toBeNull();
    expect(parseChord("Cmaj9")).toBeNull();
    expect(parseChords("D · (  ) · G", " · ")).toBeNull();
  });
  it("여럿", () => {
    expect(parseChords("D · C · G", " · ")).toEqual(named("D", "C", "G"));
  });
});

describe("문제가 나올 때 울리는 소리 (11-2)", () => {
  it("설계서가 꼽은 문제만 소리를 준다: Q-01·Q-17·Q-19·Q-20(딸림)·Q-21·Q-22·Q-23", () => {
    const withPre = new Set<string>();
    for (const q of QS) if (soundOf(q).pre !== null) withPre.add(q.type);
    expect([...withPre].sort()).toEqual(["Q-01", "Q-17", "Q-19", "Q-20", "Q-21", "Q-22", "Q-23"]);
    // Q-19는 화음이 나오는 둘(떨어지는 곳, 진행의 집)만, Q-20은 딸림7화음 사슬만
    for (const q of ofType("Q-19")) expect(soundOf(q).pre !== null).toBe(q.variant !== "V7의 자리");
    for (const q of ofType("Q-20")) expect(soundOf(q).pre !== null).toBe(q.variant === "딸림7화음 사슬");
  });

  it("Q-01: 출발 음 하나(A3~G♯4). 답의 5도와 같은 높이에서 시작한다", () => {
    expect(ofType("Q-01").length).toBeGreaterThan(20);
    for (const q of ofType("Q-01")) {
      const pre = soundOf(q).pre as BellEvent[];
      const ans = soundOf(q).answer as BellEvent[];
      expect(pre).toHaveLength(1);
      expect(ans).toHaveLength(2);
      expect(pre[0].midi).toBe(ans[0].midi);
      expect(pre[0].midi).toBeGreaterThanOrEqual(57);
      expect(pre[0].midi).toBeLessThanOrEqual(68);
      expect(ans[1].midi - ans[0].midi).toBe(q.params.d === 1 ? 7 : -7);
      // 건반의 이름과도 같다: 주문의 음 이름 = 출발 음의 건반 높이
      const x = /^([A-G][♯♭]*)에서/.exec(q.prompt);
      expect(x).not.toBeNull();
      expect(mod(pre[0].midi, 12)).toBe(named(x![1])[0].pc);
    }
  });

  it("Q-17: 보여 준 세 화음을 보여 준 차례대로, 답은 같은 세 화음을 부채의 차례로", () => {
    expect(ofType("Q-17").length).toBeGreaterThan(5);
    for (const q of ofType("Q-17")) {
      const shown = parseChords((q.show as { text: string }).text, " · ") as ReturnType<typeof named>;
      expect(asChords(soundOf(q).pre as BellEvent[])).toEqual(shown);
      const ans = asChords(soundOf(q).answer as BellEvent[]);
      const key = (c: { pc: number; suffix: string }) => `${c.pc}${c.suffix}`;
      expect(ans.map(key).sort()).toEqual(shown.map(key).sort());
      // 부채의 차례: 근음이 5도씩 올라간다 (IV I V, ii vi iii도 한 칸에 5도)
      expect(mod(ans[1].pc - ans[0].pc, 12)).toBe(7);
      expect(mod(ans[2].pc - ans[1].pc, 12)).toBe(7);
      expect(ans.every((c) => c.suffix === (q.variant === "세 장화음" ? "" : "m"))).toBe(true);
    }
  });

  it("Q-19 떨어지는 곳: 주문의 7화음, 답은 그것이 5도 아래로 떨어지는 소리", () => {
    for (const q of ofType("Q-19").filter((x) => x.variant === "떨어지는 곳")) {
      const x = /^([A-G][♯♭]*7)/.exec(q.prompt);
      expect(x).not.toBeNull();
      expect(asChords(soundOf(q).pre as BellEvent[])).toEqual(named(x![1]));
      const ans = asChords(soundOf(q).answer as BellEvent[]);
      expect(ans).toHaveLength(2);
      expect(ans[0]).toEqual(named(x![1])[0]);
      expect(mod(ans[1].pc - ans[0].pc, 12)).toBe(5); // 5도 아래 = 완전4도 위
    }
  });

  it("Q-19 V7의 자리: 문제에는 소리가 없고 답은 V7 → 집", () => {
    for (const q of ofType("Q-19").filter((x) => x.variant === "V7의 자리")) {
      expect(soundOf(q).pre).toBeNull();
      const ans = asChords(soundOf(q).answer as BellEvent[]);
      const v7 = /, ([A-G][♯♭]*7)/.exec(q.reveal);
      expect(v7).not.toBeNull();
      expect(ans[0]).toEqual(named(v7![1])[0]);
      expect(ans[1].suffix).toBe("M7");
      expect(mod(ans[0].pc - ans[1].pc, 12)).toBe(7);
    }
  });

  it("Q-19 진행의 집: 나온 두 화음, 답은 풀이의 세 화음", () => {
    const qs = ofType("Q-19").filter((x) => x.variant === "진행의 집");
    expect(qs.length).toBeGreaterThan(3);
    for (const q of qs) {
      const shown = parseChords((q.show as { text: string }).text.replace(" – (  )", ""), " – ") as ReturnType<typeof named>;
      expect(asChords(soundOf(q).pre as BellEvent[])).toEqual(shown);
      const full = /\. ([^.]+)\.$/.exec(q.reveal);
      expect(full).not.toBeNull();
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(parseChords(full![1], " – "));
    }
  });

  it("Q-20: 답의 소리는 풀이에 적힌 사슬 그대로. 딸림7화음 사슬만 첫 화음을 들려준다", () => {
    expect(ofType("Q-20").length).toBeGreaterThan(20);
    for (const q of ofType("Q-20")) {
      const list = q.reveal.split(". ")[0];
      const want = parseChords(list, " – ");
      expect(want).not.toBeNull();
      const ans = asChords(soundOf(q).answer as BellEvent[]);
      expect(ans).toEqual(want);
      expect(ans).toHaveLength(q.answer.kind === "sequence" ? q.answer.hours.length : -1);
      const pre = soundOf(q).pre;
      if (q.variant === "딸림7화음 사슬") {
        expect(asChords(pre as BellEvent[])).toEqual([want![0]]);
        expect(ans.slice(0, -1).every((c) => c.suffix === "7")).toBe(true);
        expect(ans[ans.length - 1].suffix).toBe("");
      } else expect(pre).toBeNull();
    }
  });

  it("Q-21: 나온 화음만 울리고 빈 화음 자리는 쉰다. 답은 빈칸을 채운 진행", () => {
    expect(ofType("Q-21").length).toBeGreaterThan(5);
    for (const q of ofType("Q-21")) {
      const shownList = (q.show as { text: string }).text.split(" – ");
      const blank = shownList.indexOf("(  )");
      expect(blank).toBeGreaterThanOrEqual(0);
      const pre = chordsOf(soundOf(q).pre as BellEvent[]);
      const present = shownList.filter((x) => x !== "(  )");
      expect(pre.map((c) => ({ pc: c.pc, suffix: c.suffix }))).toEqual(named(...present));
      // 박자는 그대로: 빈칸 뒤의 화음은 한 칸 더 뒤에 울린다(앞의 쉼만 줄인다)
      const first = shownList.findIndex((x) => x !== "(  )");
      shownList.forEach((x, i) => {
        if (x === "(  )") return;
        const k = pre.findIndex((c, j) => j === shownList.slice(0, i).filter((y) => y !== "(  )").length);
        expect(pre[k].i).toBe(i - first);
      });
      const full = shownList.map((x, i) => (i === blank ? (q.answer as { value: string }).value : x));
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(named(...full));
    }
  });

  it("Q-22: 목표 화음이 나온다. 답은 그 목표로 떨어지는 딸림7화음 → 목표", () => {
    expect(ofType("Q-22").length).toBeGreaterThan(3);
    for (const q of ofType("Q-22")) {
      const goal = /에서 ([A-G][♯♭]*(?:m|dim)?)(?:으로|로) 떨어지는/.exec(q.prompt);
      expect(goal).not.toBeNull();
      expect(asChords(soundOf(q).pre as BellEvent[])).toEqual(named(goal![1]));
      const dom = /, ([A-G][♯♭]*7)/.exec(q.reveal);
      expect(dom).not.toBeNull();
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(named(dom![1], goal![1]));
    }
  });

  it("Q-23: 맞은편 찾기는 두 7화음, 내려앉는 집은 7화음 → 집", () => {
    expect(ofType("Q-23").length).toBeGreaterThan(3);
    for (const q of ofType("Q-23")) {
      const x = /^([A-G][♯♭]*7)/.exec(q.prompt);
      expect(x).not.toBeNull();
      expect(asChords(soundOf(q).pre as BellEvent[])).toEqual(named(x![1]));
      const ans = asChords(soundOf(q).answer as BellEvent[]);
      expect(ans[0]).toEqual(named(x![1])[0]);
      if (q.variant === "맞은편 찾기") {
        const y = /, ([A-G][♯♭]*7)/.exec(q.reveal);
        expect(ans[1]).toEqual(named(y![1])[0]);
        expect(mod(ans[1].pc - ans[0].pc, 12)).toBe(6); // 맞은편은 3온음
      } else {
        const home = /, ([A-G][♯♭]*)장조의 집/.exec(q.reveal);
        expect(home).not.toBeNull();
        expect(ans[1]).toEqual({ pc: named(home![1])[0].pc, suffix: "M7" });
        expect(mod(ans[0].pc - ans[1].pc, 12)).toBe(1); // 반음 위에서 내려앉는다
      }
    }
  });
});

describe("답의 소리 (11-2)", () => {
  it("음·화음·진행이 정답이 되는 문제에만 있다", () => {
    const withAnswer = new Set<string>();
    for (const q of QS) if (soundOf(q).answer !== null) withAnswer.add(q.type);
    expect([...withAnswer].sort()).toEqual(["Q-01", "Q-02", "Q-03", "Q-14", "Q-15", "Q-16", "Q-17", "Q-19", "Q-20", "Q-21", "Q-22", "Q-23"]);
  });

  it("Q-02·Q-03: 그 자리의 음 하나(C4~B4)", () => {
    for (const q of [...ofType("Q-02"), ...ofType("Q-03")]) {
      const a = soundOf(q).answer as BellEvent[];
      expect(a).toHaveLength(1);
      expect(a[0].midi).toBe(60 + mod((q.params.h as number) * 7, 12));
    }
  });

  it("Q-14·Q-15·Q-16: 풀이에 적힌 화음", () => {
    for (const q of ofType("Q-14")) {
      const x = /, ([A-G][♯♭]*(?:m|dim)?)(?:이에요|예요)\./.exec(q.reveal);
      expect(x).not.toBeNull();
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(named(x![1]));
    }
    for (const q of ofType("Q-15")) {
      const x = /칸이에요\. ([A-G][♯♭]*(?:m|dim)?), /.exec(q.reveal);
      expect(x).not.toBeNull();
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(named(x![1]));
    }
    for (const q of ofType("Q-16")) {
      const a = (q.answer as { value: string }).value;
      expect(asChords(soundOf(q).answer as BellEvent[])).toEqual(named(a));
    }
  });

  it("소리를 주지 않는 문제: 낱말, 빈 판, 조표, 나란한조, 같은 으뜸음, 가까운 조 따위", () => {
    for (const t of ["Q-04", "Q-05", "Q-06", "Q-07", "Q-08", "Q-09", "Q-10", "Q-11", "Q-12", "Q-13", "Q-18"]) {
      for (const q of ofType(t)) expect(soundOf(q)).toEqual({ pre: null, answer: null });
    }
  });
});

describe("소리 계획의 모양", () => {
  const q01 = ofType("Q-01")[0];
  const q20 = ofType("Q-20").find((q) => q.variant === "일곱 화음 한 바퀴") as Question;

  it("맞히면 높은 종 둘(C6, G6)을 먼저, 답의 소리는 정해진 때(0.7초)부터", () => {
    const plan = rightPlan(q01);
    expect(plan.slice(0, 2).map((e) => e.midi)).toEqual([84, 91]);
    const a = soundOf(q01).answer as BellEvent[];
    expect(plan).toHaveLength(2 + a.length);
    plan.slice(2).forEach((e, i) => expect(e.t0).toBeCloseTo(a[i].t0 + ANSWER_AT.right, 10));
  });
  it("정답을 보여 줄 때는 답의 소리만 (0.25초부터), 종 둘이 없다", () => {
    const plan = shownPlan(q01);
    const a = soundOf(q01).answer as BellEvent[];
    expect(plan).toHaveLength(a.length);
    plan.forEach((e, i) => {
      expect(e.t0).toBeCloseTo(a[i].t0 + ANSWER_AT.shown, 10);
      expect([84, 91]).not.toContain(e.midi);
    });
  });
  it("틀리면 낮은 종 하나 (G3)", () => {
    expect(wrongPlan()).toEqual([{ midi: 55, g: 0.1, t0: 0, dur: 0.4 }]);
  });
  it("답의 소리가 길 따라 불 켜기의 첫 불과 같은 때에 시작한다: 맞힘 0.7초, 공개 0.25초", () => {
    expect(ANSWER_AT).toEqual({ right: 0.7, shown: 0.25 });
    // 일곱 화음 한 바퀴는 화음 일곱이 0.75초 간격
    const a = chordsOf(shownPlan(q20));
    expect(a).toHaveLength(7);
    expect(a.map((c) => c.i)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("울릴 때를 정하는 규칙 (cueFor)", () => {
  const q = ofType("Q-01")[0];
  const A: Snap = { key: "1:main:0", wrong: 0, outcome: "none" };
  it("새 문제가 나오면 그 문제의 시작 소리(없으면 빈 목록 = 끊기만)", () => {
    expect(cueFor(null, A, q)).toEqual(startPlan(q));
    expect(cueFor({ ...A, key: "1:main:9", outcome: "first" }, A, q)).toEqual(startPlan(q));
    const none = ofType("Q-05")[0];
    expect(cueFor(null, A, none)).toEqual([]);
  });
  it("처음 맞히면 종 둘 + 답, 둘째에 맞혀도 같다", () => {
    expect(cueFor(A, { ...A, outcome: "first" }, q)).toEqual(rightPlan(q));
    expect(cueFor({ ...A, wrong: 1 }, { ...A, wrong: 1, outcome: "second" }, q)).toEqual(rightPlan(q));
  });
  it("틀렸지만 기회가 남았으면 낮은 종", () => {
    expect(cueFor(A, { ...A, wrong: 1 }, q)).toEqual(wrongPlan());
  });
  it("정답을 보여 주면 답의 소리만. 한 번에 보여 주는 문제(기회 하나)도 같다", () => {
    expect(cueFor({ ...A, wrong: 1 }, { ...A, wrong: 2, outcome: "shown" }, q)).toEqual(shownPlan(q));
    expect(cueFor(A, { ...A, wrong: 1, outcome: "shown" }, q)).toEqual(shownPlan(q));
  });
  it("그 밖의 바뀜(등불, 판정 뒤 다시 그리기)에는 아무것도 하지 않는다", () => {
    expect(cueFor(A, A, q)).toBeNull();
    expect(cueFor({ ...A, outcome: "first" }, { ...A, outcome: "first" }, q)).toBeNull();
    expect(cueFor({ ...A, outcome: "shown", wrong: 2 }, { ...A, outcome: "shown", wrong: 2 }, q)).toBeNull();
  });
});

describe("소리가 깨지지 않는가 (11-3)", () => {
  const worst = { pre: 0, right: 0, shown: 0 };
  it("모든 종류의 문제(판 열여섯 개 × 여섯 회차 + 복습): 시작·맞힘·공개 소리의 가장 큰 값이 1.0 아래", () => {
    // 같은 모양의 소리는 한 번만 재서 시간을 줄인다(화음 목록이 같으면 같은 파형)
    const seen = new Set<string>();
    for (const q of QS) {
      const s = soundOf(q);
      const sig = JSON.stringify([s.pre?.map((e) => e.midi), s.answer?.map((e) => e.midi)]);
      if (seen.has(sig)) continue;
      seen.add(sig);
      worst.pre = Math.max(worst.pre, peakOf(startPlan(q), 8000));
      worst.right = Math.max(worst.right, peakOf(rightPlan(q), 8000));
      worst.shown = Math.max(worst.shown, peakOf(shownPlan(q), 8000));
    }
    expect(seen.size).toBeGreaterThan(100);
    expect(worst.pre).toBeLessThan(0.7);
    expect(worst.right).toBeLessThan(0.75); // 설계서의 가장 겹치는 경우 0.61에 여유를 둔 것
    expect(worst.shown).toBeLessThan(0.7);
  });
  it("일곱 화음 한 바퀴 + 높은 종 둘이 가장 큰 경우: 12개 조 모두 0.65 아래", () => {
    let m = 0;
    for (const q of ofType("Q-20").filter((x) => x.variant === "일곱 화음 한 바퀴")) m = Math.max(m, peakOf(rightPlan(q), 8000));
    expect(m).toBeGreaterThan(0.3);
    expect(m).toBeLessThan(0.65);
  });
});
