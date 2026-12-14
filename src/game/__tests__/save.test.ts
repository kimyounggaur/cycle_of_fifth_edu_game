import { describe, expect, it } from "vitest";
import { STAGES } from "@/engine";
import { toKey } from "@/game/ids";
import { applyResult, bumpRound, isReviewOpen, isStageOpen, newlyOpened, roundOf, stageTitle, starsOf, weakSlots } from "@/game/progress";
import { parseLinks } from "@/game/links";
import { defaultSave, eraseSave, loadSave, parseSave, SAVE_KEY, writeSave } from "@/game/save";
import type { RunResult } from "@/game/run";
import type { Save } from "@/game/save";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

const stageResult = (id: string, stars: 1 | 2 | 3, slots: Record<string, boolean> = {}): RunResult => ({
  mode: "stage", id, total: 6, firstCount: 6, helped: false, stars, bell: false, slotResults: slots, lines: [],
});

describe("기록 읽고 쓰기 (13-1)", () => {
  it("적고 읽으면 같다", () => {
    const st = memory();
    const s: Save = { ...defaultSave(), stars: { "1-1": 3, "1-2": 1 }, rounds: { "1-1": 4, "review-1": 2 }, slots: { "1-1/1": true, "2-3/4": false }, bells: [1], meets: [1, 2], settings: { sound: false, koNames: true, reduceMotion: true } };
    expect(writeSave(st, s)).toBe(true);
    expect(loadSave(st)).toEqual({ save: s, ok: true });
    expect(st.m.has(SAVE_KEY)).toBe(true);
  });

  it("꼭 맞지 않으면 버리고 새로 시작한다", () => {
    const base = JSON.stringify(defaultSave());
    expect(parseSave(base)).toEqual(defaultSave());
    const bad = [
      "", "{", "null", "[]", "1", '{"v":2}',
      JSON.stringify({ ...defaultSave(), v: 2 }),
      JSON.stringify({ ...defaultSave(), stars: { "9-9": 1 } }),
      JSON.stringify({ ...defaultSave(), stars: { "1-1": 4 } }),
      JSON.stringify({ ...defaultSave(), rounds: { "1-1": -1 } }),
      JSON.stringify({ ...defaultSave(), rounds: { "1-1": 1.5 } }),
      JSON.stringify({ ...defaultSave(), rounds: { "review-9": 1 } }),
      JSON.stringify({ ...defaultSave(), slots: { "1-1/9": true } }),
      JSON.stringify({ ...defaultSave(), slots: { "1-1/1": "yes" } }),
      JSON.stringify({ ...defaultSave(), bells: [6] }),
      JSON.stringify({ ...defaultSave(), meets: [6] }),
      JSON.stringify({ ...defaultSave(), meets: ["1"] }),
      JSON.stringify({ ...defaultSave(), settings: { sound: 1, koNames: true, reduceMotion: null } }),
      JSON.stringify({ ...defaultSave(), settings: { sound: true, koNames: true } }),
    ];
    for (const b of bad) expect(parseSave(b), b).toBeNull();
    const st = memory();
    st.setItem(SAVE_KEY, "{망가진 값");
    expect(loadSave(st)).toEqual({ save: defaultSave(), ok: true });
  });

  it("저장소를 못 쓰면 기록 없이 논다", () => {
    expect(loadSave(null)).toEqual({ save: defaultSave(), ok: false });
    const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => { throw new Error("denied"); } };
    expect(loadSave(throwing)).toEqual({ save: defaultSave(), ok: false });
    expect(writeSave(throwing, defaultSave())).toBe(false);
    expect(writeSave(null, defaultSave())).toBe(false);
    expect(eraseSave(throwing)).toBe(false);
  });

  it("저장 공간이 가득 차도 기존 별을 읽고 기록을 지울 수 있다", () => {
    const st = memory();
    writeSave(st, { ...defaultSave(), stars: { "1-1": 3 } });
    const full = { ...st, setItem: () => { throw new Error("QuotaExceededError"); } };
    const { save, ok } = loadSave(full);
    expect(ok).toBe(false);
    expect(save.stars["1-1"]).toBe(3);
    expect(eraseSave(full)).toBe(true);
    expect(loadSave(full).save).toEqual(defaultSave());
  });

  it("기록 지우기", () => {
    const st = memory();
    writeSave(st, { ...defaultSave(), stars: { "1-1": 2 } });
    expect(eraseSave(st)).toBe(true);
    expect(loadSave(st).save).toEqual(defaultSave());
  });
});

describe("열림 (R-13)", () => {
  it("1-1만 처음부터, 나머지는 바로 앞 판의 별이 하나 이상이면", () => {
    const ids = STAGES.map((s) => toKey(s.id));
    let s = defaultSave();
    expect(ids.filter((id) => isStageOpen(s, id))).toEqual(["1-1"]);
    for (let i = 0; i < ids.length - 1; i++) {
      s = { ...s, stars: { ...s.stars, [ids[i]]: 1 } };
      expect(isStageOpen(s, ids[i + 1]), ids[i + 1]).toBe(true);
      if (i + 2 < ids.length) expect(isStageOpen(s, ids[i + 2])).toBe(false);
    }
    // 별이 0이면 안 열린다
    expect(isStageOpen({ ...defaultSave(), stars: { "1-1": 0 } }, "1-2")).toBe(false);
    expect(ids[ids.length - 1]).toBe("top");
  });

  it("꼭대기 방은 5-3의 별이 하나 이상이면 열린다", () => {
    const s: Save = { ...defaultSave(), stars: { "5-3": 1 } };
    // 규칙: 바로 앞 판 = 순서의 앞 판. 꼭대기 방의 앞 판은 5-3이다
    expect(isStageOpen(s, "top")).toBe(true);
  });

  it("복습은 그 층 세 판의 별이 모두 하나 이상", () => {
    let s = defaultSave();
    expect(isReviewOpen(s, 1)).toBe(false);
    s = { ...s, stars: { "1-1": 1, "1-2": 3 } };
    expect(isReviewOpen(s, 1)).toBe(false);
    s = { ...s, stars: { ...s.stars, "1-3": 1 } };
    expect(isReviewOpen(s, 1)).toBe(true);
    expect(isReviewOpen(s, 6)).toBe(false);
  });

  it("수업 링크 ?open=N은 N층까지 열어 주고 기록은 바꾸지 않는다", () => {
    const s = defaultSave();
    expect(isStageOpen(s, "3-2", 3)).toBe(true);
    expect(isStageOpen(s, "4-1", 3)).toBe(false);
    expect(isStageOpen(s, "top", 6)).toBe(true);
    // 복습은 ?open으로 열리지 않는다: 설계서 13-3은 「판과 만나기」만 연다고 한다
    expect(isReviewOpen(s, 2)).toBe(false);
    expect(s).toEqual(defaultSave());
  });
});

describe("결과를 기록에 얹기 (R-11, R-14, R-15)", () => {
  it("별은 낮아지지 않는다", () => {
    let s = applyResult(defaultSave(), stageResult("1-1", 3));
    s = applyResult(s, stageResult("1-1", 1));
    expect(starsOf(s, "1-1")).toBe(3);
    s = applyResult(applyResult(defaultSave(), stageResult("1-2", 1)), stageResult("1-2", 2));
    expect(starsOf(s, "1-2")).toBe(2);
  });

  it("슬롯 결과는 마지막 것으로 고쳐 적는다", () => {
    let s = applyResult(defaultSave(), stageResult("2-1", 1, { "2-1/1": false, "2-1/2": true }));
    expect(weakSlots(s, 2)).toEqual(["2-1/1"]);
    s = applyResult(s, stageResult("2-1", 2, { "2-1/1": true }));
    expect(weakSlots(s, 2)).toEqual([]);
    expect(s.slots).toEqual({ "2-1/1": true, "2-1/2": true });
  });

  it("복습: 금빛 종은 한 번 얻으면 남고, 슬롯 결과도 고쳐 적는다", () => {
    const rv = (bell: boolean, slots: Record<string, boolean>): RunResult => ({ mode: "review", id: "2", total: 8, firstCount: bell ? 7 : 3, helped: false, stars: null, bell, slotResults: slots, lines: [] });
    let s = applyResult(defaultSave(), rv(true, { "2-1/1": false }));
    expect(s.bells).toEqual([2]);
    s = applyResult(s, rv(false, { "2-1/1": true }));
    expect(s.bells).toEqual([2]);
    expect(s.slots["2-1/1"]).toBe(true);
  });

  it("덜 익힌 슬롯은 층별로 골라낸다", () => {
    const s: Save = { ...defaultSave(), slots: { "1-1/1": false, "2-3/4": false, "2-3/5": true, "3-1/2": false } };
    expect(weakSlots(s, 1)).toEqual(["1-1/1"]);
    expect(weakSlots(s, 2)).toEqual(["2-3/4"]);
    expect(weakSlots(s, 3)).toEqual(["3-1/2"]);
  });

  it("새로 열린 판을 알려 준다 (F-15)", () => {
    const before = defaultSave();
    const after = applyResult(before, stageResult("1-1", 1));
    expect(newlyOpened(before, after)).toEqual(["1-2"]);
    expect(newlyOpened(after, applyResult(after, stageResult("1-1", 3)))).toEqual([]);
  });

  it("회차: 처음은 0, 시작할 때마다 하나 오른다 (R-02, R-16)", () => {
    let s = defaultSave();
    expect(roundOf(s, "1-1")).toBe(0);
    s = bumpRound(bumpRound(s, "1-1"), "review-2");
    expect(roundOf(s, "1-1")).toBe(1);
    expect(roundOf(s, "review-2")).toBe(1);
    expect(roundOf(s, "1-2")).toBe(0);
  });

  it("판 이름표", () => {
    expect(stageTitle("1-2")).toBe("1-2 왼쪽으로 한 걸음씩");
    expect(stageTitle("top")).toBe("꼭대기 맞은편의 종");
  });
});

describe("수업 링크 (13-3)", () => {
  it("값을 읽는다", () => {
    expect(parseLinks("?stage=2-3&seed=7&sound=off&open=3")).toEqual({ open: 3, seed: 7, soundOff: true, stage: "2-3" });
    expect(parseLinks("?stage=top")).toEqual({ open: 0, seed: null, soundOff: false, stage: "top" });
    expect(parseLinks("")).toEqual({ open: 0, seed: null, soundOff: false, stage: null });
  });
  it("알 수 없는 값은 무시한다", () => {
    expect(parseLinks("?open=9&seed=-1&seed=abc&sound=on&stage=9-9&x=1")).toEqual({ open: 0, seed: null, soundOff: false, stage: null });
    expect(parseLinks("?open=0&seed=1.5&stage=__proto__")).toEqual({ open: 0, seed: null, soundOff: false, stage: null });
    expect(parseLinks("?seed=0")).toMatchObject({ seed: 0 });
    expect(parseLinks("?open=6")).toMatchObject({ open: 6 });
  });
});
