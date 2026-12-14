import { describe, expect, it } from "vitest";
import { useGame } from "@/store/game";
import { parseLinks } from "../links";
import { defaultSave } from "../save";

function review(search: string, weak: string[]) {
  const save = defaultSave();
  save.stars = { "2-1": 1, "2-2": 1, "2-3": 1 };
  save.rounds["review-2"] = 7;
  for (const id of weak) save.slots[id] = false;
  useGame.setState({ ready: true, save, links: parseLinks(search) });
  useGame.getState().startReview(2);
  const state = useGame.getState();
  return { items: state.run?.items, count: state.save.rounds["review-2"] };
}

describe("태엽 감기의 수업 회차 (R-14, R-17, 13-3)", () => {
  const weak = ["2-3/4", "2-1/1"];
  it("같은 수업 링크는 학생별 오답 기록이 달라도 같은 문제를 내고 회차를 올리지 않는다", () => {
    const classSheet = review("?seed=7", []);
    expect(classSheet.items).toHaveLength(8);
    expect(classSheet.count).toBe(7);
    expect(review("?seed=7", weak)).toEqual(classSheet);
    expect(review("?seed=0", weak).items).toEqual(review("?seed=0", []).items);
  });
  it("일반 복습은 회차를 올리고 덜 익힌 슬롯에 맞춰 문제를 고른다", () => {
    const individual = review("", weak);
    expect(individual.count).toBe(8);
    expect(individual.items).not.toEqual(review("", []).items);
    expect(review("", []).items).toEqual(review("?seed=7", []).items);
  });
});
