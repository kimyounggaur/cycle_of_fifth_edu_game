import { describe, expect, it } from "vitest";
import { makeReview } from "@/engine/sheet";
import { defaultSave } from "../save";
import type { Save } from "../save";
import { isFloorOpen, isReviewOpen, isStageOpen, nextTarget, weakSlots } from "../progress";

const withStars = (stars: Record<string, 1 | 2 | 3>): Save => ({ ...defaultSave(), stars });

describe("탑 화면의 길잡이: 다음으로 할 판", () => {
  it("처음에는 1-1, 별을 받을 때마다 다음 판으로 간다", () => {
    expect(nextTarget(defaultSave())).toBe("1-1");
    expect(nextTarget(withStars({ "1-1": 1 }))).toBe("1-2");
    expect(nextTarget(withStars({ "1-1": 3, "1-2": 2, "1-3": 1 }))).toBe("2-1");
  });
  it("앞 판을 건너뛰어 별이 있으면(수업 링크로 연 판) 별이 없는 첫 판이 가리켜진다", () => {
    expect(nextTarget(withStars({ "1-2": 1 }))).toBe("1-1");
    expect(nextTarget(defaultSave(), 3)).toBe("1-1");
  });
  it("모든 판에 별이 있으면 없다", () => {
    const all: Record<string, 1 | 2 | 3> = {};
    for (const f of [1, 2, 3, 4, 5]) for (const n of [1, 2, 3]) all[`${f}-${n}`] = 1;
    all["top"] = 1;
    expect(nextTarget(withStars(all))).toBeNull();
  });
});

describe("열림 (R-13)과 층의 만나기", () => {
  it("층은 첫 판이 열려 있으면 열린 층이다", () => {
    expect(isFloorOpen(defaultSave(), 1)).toBe(true);
    expect(isFloorOpen(defaultSave(), 2)).toBe(false);
    expect(isFloorOpen(withStars({ "1-1": 1, "1-2": 1, "1-3": 1 }), 2)).toBe(true);
    expect(isFloorOpen(defaultSave(), 3, 3)).toBe(true);
  });
  it("복습은 그 층 세 판의 별이 모두 하나 이상이어야 열린다", () => {
    expect(isReviewOpen(withStars({ "2-1": 1, "2-2": 1 }), 2)).toBe(false);
    expect(isReviewOpen(withStars({ "2-1": 1, "2-2": 1, "2-3": 1 }), 2)).toBe(true);
    // 수업 링크 ?open=N은 N층까지의 판(과 만나기)만 연다. 복습은 별로만 열린다
    expect(isStageOpen(defaultSave(), "3-3", 3)).toBe(true);
    expect(isReviewOpen(defaultSave(), 3)).toBe(false);
  });
});

describe("복습 「태엽 감기」: 덜 익힌 슬롯이 더 자주 나온다 (R-14)", () => {
  const floor = 2;
  const weak = ["2-1/1", "2-2/3", "2-3/4", "2-3/7"];
  const count = (weakSet: string[]) => {
    const hits: Record<string, number> = {};
    const N = 600;
    for (let r = 0; r < N; r++) {
      const picks = makeReview(floor, r, weakSet).map((q) => q.id);
      expect(new Set(picks).size).toBe(8); // 겹치지 않게 8개
      for (const id of picks) hits[id] = (hits[id] ?? 0) + 1;
    }
    return { hits, N };
  };
  it("덜 익힌 슬롯의 나올 확률이 나머지보다 뚜렷이 높다", () => {
    const { hits, N } = count(weak);
    const slotIds = Object.keys(hits);
    expect(slotIds.length).toBe(20); // 2층은 슬롯 20개
    const mean = (ids: string[]) => ids.reduce((a, id) => a + (hits[id] ?? 0), 0) / ids.length / N;
    const weakMean = mean(weak);
    const normalMean = mean(slotIds.filter((id) => !weak.includes(id)));
    expect(weakMean).toBeGreaterThan(normalMean * 2);
    expect(weakMean).toBeLessThan(normalMean * 4);
  });
  it("덜 익힌 슬롯이 없으면 모든 슬롯이 비슷하게 나온다", () => {
    const { hits, N } = count([]);
    const freqs = Object.values(hits).map((h) => h / N);
    expect(Math.max(...freqs) / Math.min(...freqs)).toBeLessThan(1.6);
  });
  it("기록에서 덜 익힌 슬롯을 읽어 온다: 그 층의 ‘한 번에 못 맞힘’ 슬롯만", () => {
    const save: Save = { ...defaultSave(), slots: { "2-1/1": false, "2-2/3": true, "3-1/2": false, "2-3/4": false } };
    expect(weakSlots(save, 2).sort()).toEqual(["2-1/1", "2-3/4"]);
    expect(weakSlots(save, 3)).toEqual(["3-1/2"]);
    expect(weakSlots(save, 1)).toEqual([]);
  });
});
