// 9단계: 휴대폰의 뒤로 가기 (설계서 9-1) — 판에서는 나가기 확인, 그 밖의 화면에서는 탑으로
import { beforeEach, describe, expect, it } from "vitest";
import { useGame } from "@/store/game";
import type { Screen } from "@/store/game";
import { guarded, onBack } from "../back";
import { noLinks } from "../links";
import { defaultSave } from "../save";

const g = () => useGame.getState();
const reset = (screen: Screen = "tower") =>
  useGame.setState({ ready: true, screen, save: defaultSave(), links: noLinks(), run: null, result: null, meet: null, exitAsk: false, noteOpen: false, eraseAsk: false, inspectId: null, serial: 0 });

describe("뒤로 가기를 가로채는 화면", () => {
  it("처음 화면과 탑만 가로채지 않는다", () => {
    const all: Screen[] = ["title", "tower", "play", "result", "meet", "playground", "notebook", "settings"];
    expect(all.filter((screen) => !guarded({ screen }))).toEqual(["title", "tower"]);
  });

  it("처음 화면과 탑에서도 3D 모형이 열려 있으면 가로챈다", () => {
    expect(guarded({ screen: "title", inspectId: "tower-1" })).toBe(true);
    expect(guarded({ screen: "tower", inspectId: "tower-2" })).toBe(true);
    expect(guarded({ screen: "tower", inspectId: null })).toBe(false);
  });
});

describe("뒤로 가기 한 번이 하는 일", () => {
  beforeEach(() => reset());

  it("처음 화면과 탑에서는 아무것도 하지 않고 떠나게 둔다", () => {
    for (const screen of ["title", "tower"] as const) {
      reset(screen);
      expect(onBack(g())).toBe("leave");
      expect(g().screen).toBe(screen);
    }
  });

  it("판에서는 나가기 확인을 띄운다. 한 번 더 누르면 확인이 닫히고 판은 그대로다", () => {
    g().beginStage("1-1");
    const run = g().run;
    expect(g().screen).toBe("play");
    expect(onBack(g())).toBe("exit-ask");
    expect(g().exitAsk).toBe(true);
    expect(g().screen).toBe("play");
    expect(onBack(g())).toBe("exit-cancel");
    expect(g().exitAsk).toBe(false);
    expect(g().screen).toBe("play");
    expect(g().run).toBe(run);
    expect(onBack(g())).toBe("exit-ask");
  });

  it("판 위의 수첩 창이 열려 있으면 먼저 그 창을 닫는다(계속하기와 같다)", () => {
    g().beginStage("1-1");
    g().openNote();
    expect(g().noteOpen).toBe(true);
    expect(onBack(g())).toBe("note-close");
    expect(g().noteOpen).toBe(false);
    expect(g().screen).toBe("play");
    expect(g().exitAsk).toBe(false);
  });

  it("나가기 확인에서 [그만두기]를 누르면 탑으로 간다", () => {
    g().beginStage("1-1");
    onBack(g());
    g().exit();
    expect(g().screen).toBe("tower");
    expect(g().run).toBeNull();
  });

  it("결과·만나기·놀이터·수첩·설정에서는 탑으로 간다", () => {
    for (const screen of ["result", "meet", "playground", "notebook", "settings"] as const) {
      reset(screen);
      expect(onBack(g()), screen).toBe("tower");
      expect(g().screen, screen).toBe("tower");
    }
  });

  it("설정의 기록 지우기 확인이 떠 있으면 그 창만 닫는다. 기록은 그대로다", () => {
    reset("settings");
    g().askErase(true);
    expect(onBack(g())).toBe("erase-cancel");
    expect(g().eraseAsk).toBe(false);
    expect(g().screen).toBe("settings");
    expect(onBack(g())).toBe("tower");
  });

  it("만나기 도중에 뒤로 가면 본 것으로 적지 않는다", () => {
    g().startMeet(1, "1-1");
    expect(g().screen).toBe("meet");
    onBack(g());
    expect(g().screen).toBe("tower");
    expect(g().save.meets).toEqual([]);
  });

  it("판에서 나가도 시작한 횟수만 남고 별은 남지 않는다 (R-16)", () => {
    g().beginStage("1-1");
    onBack(g());
    g().exit();
    expect(g().save.rounds["1-1"]).toBe(1);
    expect(g().save.stars["1-1"]).toBeUndefined();
  });

  it("처음 화면과 탑에서 3D 모형 보기가 열려 있으면 먼저 모형 창만 닫고, 다음 뒤로 가기에서 떠난다", () => {
    for (const screen of ["title", "tower"] as const) {
      reset(screen);
      g().openInspect("model-1");
      expect(onBack(g())).toBe("inspect-close");
      expect(g().inspectId).toBeNull();
      expect(g().screen).toBe(screen);
      expect(onBack(g())).toBe("leave");
    }
  });

  it("놀이터에서 3D 모형 보기가 열려 있으면 먼저 모형 창을 닫고, 다음 뒤로 가기에서 탑으로 간다", () => {
    reset("playground");
    g().openInspect("playground-1");
    expect(onBack(g())).toBe("inspect-close");
    expect(g().inspectId).toBeNull();
    expect(g().screen).toBe("playground");
    expect(onBack(g())).toBe("tower");
    expect(g().screen).toBe("tower");
  });

  it("화면 전환 액션은 열려 있던 3D 모형 상태를 초기화한다", () => {
    reset("playground");
    g().openInspect("m1");
    g().goTower();
    expect(g().inspectId).toBeNull();

    g().openInspect("m2");
    g().go("settings");
    expect(g().inspectId).toBeNull();

    g().openInspect("m3");
    g().beginStage("1-1");
    expect(g().inspectId).toBeNull();

    g().openInspect("m4");
    g().eraseAll();
    expect(g().inspectId).toBeNull();
  });
});
