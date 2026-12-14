// 7단계: 만나기·수첩·놀이터의 규칙 (설계서 4-4, R-20, 9-1)
import { beforeEach, describe, expect, it } from "vitest";
import { maj, seventh } from "@/engine";
import { MEET5_WRONG, MEETS, NOTEBOOK } from "@/engine/copy";
import { sceneOf } from "@/screens/meetScenes";
import { LAP_KEYS } from "@/screens/Playground";
import { canPlayLap, useGame } from "@/store/game";
import { noLinks, parseLinks } from "../links";
import { firstStageOf, isPageOpen, isStageOpen, markMeet, meetOfStage, needsMeet } from "../progress";
import { defaultSave } from "../save";
import type { Save } from "../save";

const withMeets = (meets: number[]): Save => ({ ...defaultSave(), meets });

describe("만나기를 먼저 보여 줄 때 (R-20)", () => {
  it("판이 있는 층 번호를 알고, 꼭대기 방에는 만나기가 없다", () => {
    expect(meetOfStage("1-1")).toBe(1);
    expect(meetOfStage("3-2")).toBe(3);
    expect(meetOfStage("5-3")).toBe(5);
    expect(meetOfStage("top")).toBeNull();
    expect(firstStageOf(4)).toBe("4-1");
  });
  it("그 층의 만나기를 아직 안 봤으면 나오고, 본 뒤에는 나오지 않는다", () => {
    expect(needsMeet(defaultSave(), "2-1")).toBe(true);
    expect(needsMeet(withMeets([1]), "2-1")).toBe(true);
    expect(needsMeet(withMeets([2]), "2-3")).toBe(false);
    expect(needsMeet(defaultSave(), "top")).toBe(false);
  });
  it("봤다고 적으면 한 번만, 차례대로 적힌다", () => {
    const a = markMeet(markMeet(defaultSave(), 3), 1);
    expect(a.meets).toEqual([1, 3]);
    expect(markMeet(a, 3)).toBe(a);
  });
});

describe("수첩 쪽이 열리는 때 (4-4의 표)", () => {
  const open = (s: Save, openFloors = 0) => NOTEBOOK.filter((p) => isPageOpen(s, p.no, openFloors)).map((p) => p.no);
  it("처음에는 1·2·9쪽만 열려 있다", () => {
    expect(open(defaultSave())).toEqual([1, 2, 9]);
  });
  it("만나기를 보면 정해진 쪽이 열린다", () => {
    expect(open(withMeets([2]))).toEqual([1, 2, 3, 4, 9]);
    expect(open(withMeets([3]))).toEqual([1, 2, 5, 9]);
    expect(open(withMeets([4]))).toEqual([1, 2, 6, 7, 9]);
    expect(open(withMeets([5]))).toEqual([1, 2, 8, 9]);
    expect(open(withMeets([1, 2, 3, 4, 5]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("10쪽은 꼭대기 방이 열린 뒤: 5-3의 별이 하나 있거나 ?open=6", () => {
    expect(isPageOpen(defaultSave(), 10)).toBe(false);
    expect(isPageOpen({ ...defaultSave(), stars: { "5-3": 1 } }, 10)).toBe(true);
    expect(isPageOpen(defaultSave(), 10, 6)).toBe(true);
    expect(isPageOpen(defaultSave(), 10, 5)).toBe(false);
  });
  it("열리는 때의 글(opensAt)과 같은 조건이다", () => {
    for (const p of NOTEBOOK) {
      const m = /^만나기 (\d)를 본 뒤$/.exec(p.opensAt);
      if (m) expect(isPageOpen(withMeets([Number(m[1])]), p.no), `${p.no}쪽`).toBe(true);
      if (m) expect(isPageOpen(defaultSave(), p.no), `${p.no}쪽 잠김`).toBe(false);
      if (p.opensAt === "처음부터") expect(isPageOpen(defaultSave(), p.no), `${p.no}쪽 처음부터`).toBe(true);
    }
  });
});

describe("만나기 장면: 대본(부록 C)과 같다", () => {
  it("층마다 걸음 수가 대본과 같다: 8·7·6·6·7", () => {
    expect([1, 2, 3, 4, 5].map((n) => sceneOf(n).length)).toEqual([8, 7, 6, 6, 7]);
    expect(MEETS.map((m) => m.steps.length)).toEqual([8, 7, 6, 6, 7]);
  });
  it("걸음마다 말은 대본의 말이다", () => {
    for (const m of MEETS) sceneOf(m.no).forEach((st, i) => expect(st.say, `${m.no}-${i + 1}`).toBe(m.steps[i].say));
  });
  it("모습의 때는 0에서 시작해 늘어나고, 소리의 때는 0 이상이다", () => {
    for (const n of [1, 2, 3, 4, 5]) {
      for (const st of sceneOf(n)) {
        expect(st.frames[0].at).toBe(0);
        st.frames.forEach((f, i) => i > 0 && expect(f.at).toBeGreaterThan(st.frames[i - 1].at));
        for (const c of st.cues) expect(c.at).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it("만나기 1의 다섯째 걸음만 보기를 고른다: 맞는 것은 D", () => {
    const picks = [1, 2, 3, 4, 5].flatMap((n) => sceneOf(n).map((st, i) => ({ n, i: i + 1, pick: st.pick })).filter((x) => x.pick));
    expect(picks.length).toBe(1);
    expect(picks[0].n).toBe(1);
    expect(picks[0].i).toBe(5);
    expect(picks[0].pick?.right).toBe("D");
    expect(picks[0].pick?.wrong).toBe(MEET5_WRONG);
  });
  it("마지막 걸음은 처음 모습으로 돌아간다(만나기 1은 빈 판에 C만)", () => {
    const last1 = sceneOf(1)[7].frames.at(-1)!.look;
    expect(last1.model.names.filter((x) => x.length > 0)).toHaveLength(1);
    expect(last1.model.names[0]).toEqual(["C"]);
  });
  it("만나기 5의 두 번째 걸음은 G7→C, 세 번째는 Dm7→G7→CM7을 보여 주고 들려준다", () => {
    const [, pair, trio] = sceneOf(5);
    expect(pair.frames[1].look.chips.map((chip) => chip.text)).toEqual(["G7", "C"]);
    expect(pair.cues[0].sound).toEqual({ k: "prog", list: [{ pc: 7, suffix: "7" }, { pc: 0, suffix: "" }] });
    expect(trio.frames[2].look.chips.map((chip) => chip.text)).toEqual(["Dm7", "G7", "CM7"]);
    expect(trio.cues[0].sound).toEqual({ k: "prog", list: [{ pc: 2, suffix: "m7" }, { pc: 7, suffix: "7" }, { pc: 0, suffix: "M7" }] });
  });
});

describe("놀이터의 한 바퀴 연습 (4-4)", () => {
  it("수업 링크로 5층을 열어도 5-2를 마쳐야 연습할 수 있다", () => {
    const state = { save: defaultSave(), links: parseLinks("?open=5") };
    expect(isStageOpen(state.save, "5-3", state.links.open)).toBe(true);
    expect(canPlayLap(state)).toBe(false);
    state.save.stars["5-2"] = 1;
    expect(canPlayLap(state)).toBe(true);
  });
  it("C에서 반시계 방향으로 열두 조의 기본 이름을 따르고 6시부터 샵 쪽 화음을 쓴다", () => {
    expect(LAP_KEYS.map(maj)).toEqual(["C", "F", "B♭", "E♭", "A♭", "D♭", "F♯", "B", "E", "A", "D", "G"].map((key) => key + "장조"));
    expect([3, 2, 1].map((i) => seventh(LAP_KEYS[6], i))).toEqual(["G♯m7", "C♯7", "F♯M7"]);
  });
});

describe("만나기를 거치는 판 열기 (스토어)", () => {
  const g = () => useGame.getState();
  const reset = (save: Save = defaultSave(), links = noLinks()) =>
    useGame.setState({ ready: true, screen: "tower", save, links, run: null, result: null, meet: null, exitAsk: false, noteOpen: false, serial: 0 });
  beforeEach(() => reset());

  it("층을 처음 여는 판을 누르면 만나기가 먼저 나온다. 끝나면 그 판이 열리고 본 것으로 적힌다", () => {
    g().startStage("1-1");
    expect(g().screen).toBe("meet");
    expect(g().meet).toEqual({ floor: 1, next: "1-1" });
    expect(g().run).toBeNull();
    expect(g().save.rounds["1-1"]).toBeUndefined();
    g().endMeet();
    expect(g().screen).toBe("play");
    expect(g().meet).toBeNull();
    expect(g().save.meets).toEqual([1]);
    expect(g().run).not.toBeNull();
    expect(g().save.rounds["1-1"]).toBe(1);
  });
  it("층의 둘째·셋째 판을 눌러도 만나기가 먼저 나오고, 끝나면 누른 판이 열린다", () => {
    reset({ ...defaultSave(), stars: { "1-1": 1, "1-2": 1, "1-3": 1, "2-1": 1 } });
    g().startStage("2-2");
    expect(g().meet).toEqual({ floor: 2, next: "2-2" });
    g().endMeet();
    expect(g().run?.id).toBe("2-2");
  });
  it("본 층의 판은 곧바로 열린다. 꼭대기 방에는 만나기가 없다", () => {
    reset(withMeets([1]));
    g().startStage("1-2");
    expect(g().screen).toBe("play");
    reset();
    g().startStage("top");
    expect(g().screen).toBe("play");
  });
  it("탑의 [만나기]를 누르면 그 층의 첫 판을 열 준비가 된 채 다시 볼 수 있다", () => {
    reset(withMeets([3]));
    g().startMeet(3);
    expect(g().meet).toEqual({ floor: 3, next: "3-1" });
    g().endMeet();
    expect(g().save.meets).toEqual([3]);
    expect(g().run?.id).toBe("3-1");
  });
  it("수업 링크 ?stage는 만나기 없이 그 판을 바로 연다(본 것으로 적지 않는다)", () => {
    reset(defaultSave(), parseLinks("?stage=3-2"));
    useGame.setState({ ready: false });
    g().init("?stage=3-2");
    expect(g().screen).toBe("play");
    expect(g().save.meets).toEqual([]);
  });
  it("다시 하기는 만나기 없이, 다음 판은 층이 바뀔 때만 만나기가 먼저 나온다", () => {
    const res = (id: string, nextKey: string | null) => ({ res: { mode: "stage", id } as never, title: "", opened: [], nextKey });
    reset();
    useGame.setState({ result: res("2-1", "2-2"), screen: "result" });
    g().again();
    expect(g().screen).toBe("play");
    reset();
    useGame.setState({ result: res("2-1", "2-2"), screen: "result" });
    g().nextStage();
    expect(g().screen).toBe("meet"); // 2층의 만나기를 아직 안 봤다
    reset(withMeets([2]));
    useGame.setState({ result: res("2-1", "2-2"), screen: "result" });
    g().nextStage();
    expect(g().screen).toBe("play");
  });
  it("만나기를 보는 중에 메뉴로 나가면 만나기를 본 것으로 적지 않는다", () => {
    g().startStage("1-1");
    g().go("notebook");
    expect(g().meet).toBeNull();
    expect(g().save.meets).toEqual([]);
  });
  it("?open=N으로 연 층도 처음에는 만나기가 나온다", () => {
    reset(defaultSave(), parseLinks("?open=3"));
    expect(isStageOpen(g().save, "3-1", g().links.open)).toBe(true);
    g().startStage("3-1");
    expect(g().screen).toBe("meet");
  });
});
