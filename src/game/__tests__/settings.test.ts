// 9단계: 설정 (설계서 13-2)
import { beforeEach, describe, expect, it } from "vitest";
import { effectiveSound, useGame } from "@/store/game";
import { noLinks, parseLinks } from "../links";
import { defaultSave, parseSave, SAVE_KEY } from "../save";
import { motionSetting } from "../settings";

const g = () => useGame.getState();
const reset = (links = noLinks()) =>
  useGame.setState({ ready: true, screen: "settings", save: defaultSave(), storageOk: true, links, run: null, result: null, meet: null, exitAsk: false, noteOpen: false, eraseAsk: false, serial: 0 });

describe("설정: 소리", () => {
  beforeEach(() => reset());

  it("처음 값은 켬이다. 끄면 쓰는 소리도 꺼진다", () => {
    expect(effectiveSound(g())).toBe(true);
    g().setSound(false);
    expect(g().save.settings.sound).toBe(false);
    expect(effectiveSound(g())).toBe(false);
    g().setSound(true);
    expect(effectiveSound(g())).toBe(true);
  });

  it("수업 링크 ?sound=off로 열면 꺼져 있다. 직접 켜면 이 방문에서 켜지고, 저장한 설정은 켬 그대로다", () => {
    reset(parseLinks("?sound=off"));
    expect(effectiveSound(g())).toBe(false);
    g().setSound(true);
    expect(effectiveSound(g())).toBe(true);
    expect(g().links.soundOff).toBe(false);
    expect(g().save.settings.sound).toBe(true);
  });

  it("링크로 꺼 둔 채 [소리]를 끄는 쪽으로 누르면 저장한 설정도 끔이 된다", () => {
    reset(parseLinks("?sound=off"));
    g().setSound(false);
    expect(g().save.settings.sound).toBe(false);
    expect(effectiveSound(g())).toBe(false);
  });
});

describe("설정: 한글 조 이름과 움직임 줄이기", () => {
  beforeEach(() => reset());

  it("한글 조 이름 함께 보기는 켬에서 시작하고 끌 수 있다", () => {
    expect(g().save.settings.koNames).toBe(true);
    g().setSettings({ koNames: false });
    expect(g().save.settings.koNames).toBe(false);
  });

  it("움직임 줄이기는 기기 설정을 따름(null)에서 시작한다", () => {
    expect(g().save.settings.reduceMotion).toBeNull();
  });

  it("스위치가 기기가 정한 값과 같아지면 null로 돌아가고, 다르면 앱이 정한 값을 적는다", () => {
    expect(motionSetting(true, false)).toBe(true);
    expect(motionSetting(false, true)).toBe(false);
    expect(motionSetting(false, false)).toBeNull();
    expect(motionSetting(true, true)).toBeNull();
  });

  it("설정은 저장 꼴을 지키고 다시 읽어도 같다", () => {
    g().setSettings({ koNames: false, reduceMotion: true });
    g().setSound(false);
    const back = parseSave(JSON.stringify(g().save));
    expect(back?.settings).toEqual({ sound: false, koNames: false, reduceMotion: true });
    expect(SAVE_KEY).toBe("odo-clocktower-v1");
  });
});

describe("설정: 기록 지우기", () => {
  beforeEach(() => reset());

  it("확인 창은 열고 닫을 수 있고, 닫기만 해서는 아무것도 지워지지 않는다", () => {
    g().beginStage("1-1");
    g().exit();
    const before = g().save;
    g().go("settings");
    g().askErase(true);
    expect(g().eraseAsk).toBe(true);
    g().askErase(false);
    expect(g().eraseAsk).toBe(false);
    expect(g().save).toBe(before);
  });

  it("지우면 별·횟수·본 만나기·설정이 모두 처음으로 돌아가고 처음 화면으로 간다", () => {
    g().setSettings({ koNames: false, reduceMotion: true });
    g().setSound(false);
    useGame.setState({ save: { ...g().save, stars: { "1-1": 3 }, rounds: { "1-1": 4 }, meets: [1], bells: [1], slots: { "1-1/1": true } } });
    g().go("settings");
    g().askErase(true);
    g().eraseAll();
    expect(g().save).toEqual(defaultSave());
    expect(g().screen).toBe("title");
    expect(g().eraseAsk).toBe(false);
  });

  it("다른 화면으로 가면 확인 창은 닫힌다", () => {
    g().askErase(true);
    g().go("tower");
    expect(g().eraseAsk).toBe(false);
  });
});
