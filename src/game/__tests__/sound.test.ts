// 8단계: 소리가 꺼진 채 판을 시작할 때의 안내 (F-16)와, 소리를 꺼도 판이 끝까지 풀리는지 (R-18)
import { beforeEach, describe, expect, it } from "vitest";
import { F } from "@/engine/copy";
import { effectiveSound, useGame } from "@/store/game";
import { noLinks, parseLinks } from "../links";
import { defaultSave } from "../save";
import type { Save } from "../save";

const g = () => useGame.getState();
const withSound = (on: boolean): Save => {
  const s = defaultSave();
  return { ...s, settings: { ...s.settings, sound: on } };
};
const reset = (save: Save, links = noLinks()) =>
  useGame.setState({ ready: true, screen: "tower", save, links, run: null, result: null, meet: null, exitAsk: false, noteOpen: false, serial: 0 });

describe("소리가 꺼진 채 판을 시작할 때 (F-16)", () => {
  beforeEach(() => reset(withSound(true)));

  it("소리가 켜져 있으면 안내가 붙지 않는다", () => {
    g().beginStage("1-1");
    expect(g().run?.q.hint.tail).toBeUndefined();
    expect(g().run?.q.hint.body).toBe(g().run?.items[0].question.todo);
  });
  it("설정에서 소리를 껐으면 첫 문제의 안내 칸 꼬리에 F-16이 붙고, 할 일은 그대로다", () => {
    reset(withSound(false));
    g().beginStage("1-1");
    const hint = g().run?.q.hint;
    expect(hint?.tail).toBe(F["F-16"]);
    expect(hint?.tail).toBe("소리가 꺼져 있어요. 불빛으로도 풀 수 있어요.");
    expect(hint?.body).toBe(g().run?.items[0].question.todo);
  });
  it("링크 ?sound=off로 열어도 붙는다. 저장한 설정은 바뀌지 않는다", () => {
    reset(withSound(true), parseLinks("?sound=off"));
    expect(effectiveSound(g())).toBe(false);
    g().beginStage("1-1");
    expect(g().run?.q.hint.tail).toBe(F["F-16"]);
    expect(g().save.settings.sound).toBe(true);
  });
  it("복습을 시작할 때도 붙는다", () => {
    reset(withSound(false));
    g().startReview(1);
    expect(g().run?.q.hint.tail).toBe(F["F-16"]);
  });
  it("첫 문제만이다: 판정이 나면 풀이로 바뀌고, 다음 문제에는 붙지 않는다", () => {
    reset(withSound(false));
    g().beginStage("1-1");
    const q = g().run!.items[0].question;
    g().option((q.answer as { value: string }).value);
    expect(g().run?.q.outcome).toBe("first");
    expect(g().run?.q.hint.tail).toBeUndefined();
    expect(g().run?.q.hint.head).toBe(F["F-01"]);
    g().next();
    expect(g().run?.index).toBe(1);
    expect(g().run?.q.hint.tail).toBeUndefined();
  });
  it("소리가 꺼져 있어도 판 하나를 끝까지 풀고 결과가 나온다 (R-18)", () => {
    reset(withSound(false));
    g().beginStage("1-1");
    for (let i = 0; i < 20 && g().screen === "play"; i++) {
      const run = g().run!;
      const q = run.items[0] && (run.phase === "main" ? run.items : run.retry)[run.index].question;
      if (q.input === "choice") g().option((q.answer as { value: string }).value);
      else if (q.input === "cell") {
        g().plate((q.answer as { hour: number }).hour);
        g().submit();
      } else break;
      g().next();
    }
    expect(g().screen).toBe("result");
    expect(g().result?.res.stars).toBeGreaterThanOrEqual(1);
  });
});
