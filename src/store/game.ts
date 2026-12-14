"use client";
// 게임 전체의 상태 (설계서 8-5, 9-1). 화면은 상태로 바꾼다. 규칙은 game/ 쪽의 순수한 함수가 맡고, 여기는 그것을 부르고 기록을 적는다.
import { create } from "zustand";
import { setSoundEnabled, unlockSound } from "@/audio";
import { F } from "@/engine/copy";
import { fromKey, STAGE_KEYS } from "@/game/ids";
import { noLinks, parseLinks } from "@/game/links";
import type { Links } from "@/game/links";
import { applyResult, bumpRound, firstStageOf, isStageOpen, markMeet, meetOfStage, needsMeet, newlyOpened, reviewKey, roundOf, stageTitle, starsOf, weakSlots } from "@/game/progress";
import * as R from "@/game/run";
import type { Run, RunResult } from "@/game/run";
import { browserStorage, defaultSave, eraseSave, loadSave, writeSave } from "@/game/save";
import type { Save, Settings } from "@/game/save";

/** 아래 메뉴가 가는 화면 */
export type MenuId = "tower" | "playground" | "notebook" | "settings";
export type Screen = "title" | "play" | "result" | "meet" | MenuId;

/** 결과 화면에 필요한 것 */
export interface ResultView {
  res: RunResult;
  /** 결과 화면의 제목 */
  title: string;
  /** 새로 열린 판의 말 (F-15) */
  opened: string[];
  /** 이 결과로 이어 갈 수 있는 다음 판의 열쇠 (없으면 null) */
  nextKey: string | null;
}

export interface GameState {
  /** 브라우저에서 기록과 링크를 읽었는가 */
  ready: boolean;
  screen: Screen;
  save: Save;
  /** 기록을 저장할 수 있는 환경인가 (13-1) */
  storageOk: boolean;
  links: Links;
  run: Run | null;
  /** 판·복습을 시작할 때마다 하나 올라가는 번호(같은 문제가 다시 나와도 그림의 타이머가 섞이지 않게 한다) */
  serial: number;
  result: ResultView | null;
  /** 보고 있는 만나기: 층 번호와, 끝나면(건너뛰어도) 이어서 여는 판의 열쇠 */
  meet: { floor: number; next: string } | null;
  /** 나가기 확인 창, 수첩 창, 설정의 기록 지우기 확인 창, 3D 모형 보기 창 */
  exitAsk: boolean;
  noteOpen: boolean;
  eraseAsk: boolean;
  inspectId: string | null;

  init: (search: string) => void;
  goTower: () => void;
  goTitle: () => void;
  /** 아래 메뉴로 화면을 바꾼다 */
  go: (menu: MenuId) => void;
  /** 탑에서 판을 눌렀을 때: 그 층의 만나기를 아직 안 봤으면 먼저 보여 준다(R-20) */
  startStage: (key: string) => void;
  /** 만나기 없이 판을 연다(수업 링크 ?stage, 다시 하기, 다음 판) */
  beginStage: (key: string) => void;
  /** 탑의 [만나기]: 층의 만나기를 다시 본다. 끝나면 그 층의 첫 판이 열린다 */
  startMeet: (floor: number, next?: string) => void;
  /** 만나기를 끝냈거나 건너뛰었다: 봤다고 적고 이어서 판을 연다 */
  endMeet: () => void;
  startReview: (floor: number) => void;
  again: () => void;
  nextStage: () => void;
  askExit: (on: boolean) => void;
  exit: () => void;
  plate: (h: number) => void;
  tray: (i: number) => void;
  option: (value: string) => void;
  sharp: (on: boolean) => void;
  letter: (l: string) => void;
  clear: () => void;
  submit: () => void;
  lantern: () => void;
  openNote: () => void;
  closeNote: () => void;
  next: () => void;
  setSettings: (patch: Partial<Settings>) => void;
  /** 설정의 [소리]. 수업 링크(?sound=off)로 끈 채 열었어도 직접 켜면 켜진다 */
  setSound: (on: boolean) => void;
  askErase: (on: boolean) => void;
  /** 기록을 모두 지우고 처음 화면으로 간다 */
  eraseAll: () => void;
  openInspect: (id: string) => void;
  closeInspect: () => void;
}

/** 지금 쓰는 설정: 수업 링크가 소리를 끈 채로 시작하게 했으면 그것이 이긴다(저장한 설정은 바꾸지 않는다) */
export const effectiveSound = (s: Pick<GameState, "save" | "links">): boolean => !s.links.soundOff && s.save.settings.sound;

/** 한 바퀴 연습은 5-2를 마치면 열린다. 수업 링크로 층만 연 경우는 제외한다(4-4). */
export const canPlayLap = (s: Pick<GameState, "save">): boolean => starsOf(s.save, "5-2") >= 1;

export const useGame = create<GameState>()((set, get) => {
  /** 기록을 바꾸고 적는다. 못 적어도 그대로 놀 수 있다 */
  const commit = (save: Save) => {
    set({ save });
    set({ storageOk: writeSave(browserStorage(), save) });
  };

  const patchRun = (fn: (r: Run) => Run) => {
    const { run } = get();
    if (run === null) return;
    const nr = fn(run);
    if (nr !== run) set({ run: nr });
  };

  const finish = (run: Run) => {
    const before = get().save;
    const res = R.runResult(run);
    const after = applyResult(before, res);
    commit(after);
    const open = get().links.open;
    const opened = newlyOpened(before, after, open).map((k) => F["F-15"].replace("{name}", stageTitle(k)));
    let nextKey: string | null = null;
    if (res.mode === "stage") {
      const i = STAGE_KEYS.indexOf(res.id);
      const cand = STAGE_KEYS[i + 1];
      if (cand !== undefined && isStageOpen(after, cand, open)) nextKey = cand;
    }
    const title = res.mode === "stage" ? stageTitle(res.id) : `${Number(res.id)}층 태엽 감기`;
    set({ run, result: { res, title, opened, nextKey }, screen: "result", exitAsk: false, noteOpen: false, inspectId: null });
  };

  return {
    ready: false,
    screen: "title",
    save: defaultSave(),
    storageOk: true,
    links: noLinks(),
    run: null,
    serial: 0,
    result: null,
    meet: null,
    exitAsk: false,
    noteOpen: false,
    eraseAsk: false,
    inspectId: null,

    init: (search) => {
      if (get().ready) return;
      const { save, ok } = loadSave(browserStorage());
      const links = parseLinks(search);
      set({ ready: true, save, storageOk: ok, links });
      if (links.stage !== null) get().beginStage(links.stage);
    },

    goTower: () => set({ screen: "tower", run: null, result: null, meet: null, exitAsk: false, noteOpen: false, eraseAsk: false, inspectId: null }),
    goTitle: () => set({ screen: "title", run: null, result: null, meet: null, eraseAsk: false, inspectId: null }),
    go: (menu) => set({ screen: menu, run: null, result: null, meet: null, exitAsk: false, noteOpen: false, eraseAsk: false, inspectId: null }),

    startStage: (key) => {
      if (!STAGE_KEYS.includes(key)) return;
      const floor = meetOfStage(key);
      if (floor !== null && needsMeet(get().save, key)) get().startMeet(floor, key);
      else get().beginStage(key);
    },

    startMeet: (floor, next) => {
      if (floor < 1 || floor > 5) return;
      set({ screen: "meet", meet: { floor, next: next ?? firstStageOf(floor) }, run: null, result: null, exitAsk: false, noteOpen: false, inspectId: null });
    },

    endMeet: () => {
      const m = get().meet;
      if (m === null) return;
      commit(markMeet(get().save, m.floor));
      set({ meet: null });
      get().beginStage(m.next);
    },

    beginStage: (key) => {
      if (!STAGE_KEYS.includes(key)) return;
      const { save, links } = get();
      // 회차: ?seed=K가 있으면 그 값으로 고정하고 기기의 회차 수는 올리지 않는다 (R-17). 없으면 시작한 횟수 (R-02)
      const round = links.seed ?? roundOf(save, key);
      if (links.seed === null) commit(bumpRound(save, key)); // 판 도중에 나가도 이것만 남는다 (R-16)
      const run = R.startStageRun(fromKey(key), round);
      set({ run: effectiveSound(get()) ? run : R.withSoundNotice(run), serial: get().serial + 1, result: null, screen: "play", exitAsk: false, noteOpen: false, inspectId: null });
    },

    startReview: (floor) => {
      const { save, links } = get();
      const key = reviewKey(floor);
      const round = links.seed ?? roundOf(save, key);
      if (links.seed === null) commit(bumpRound(save, key));
      // 수업용 회차는 모든 학생에게 같은 문제지를 준다(13-3). 평소에는 각자 덜 익힌 슬롯을 우선한다(R-14).
      const run = R.startReviewRun(floor, round, links.seed === null ? weakSlots(save, floor) : []);
      set({ run: effectiveSound(get()) ? run : R.withSoundNotice(run), serial: get().serial + 1, result: null, screen: "play", exitAsk: false, noteOpen: false, inspectId: null });
    },

    again: () => {
      const { result } = get();
      if (result === null) return;
      if (result.res.mode === "review") get().startReview(Number(result.res.id));
      else get().beginStage(result.res.id);
    },

    // 다음 판: 층이 바뀌면 그 층을 처음 여는 것이므로 만나기가 먼저 나온다(R-20). 같은 층이면 곧바로 판이다
    nextStage: () => {
      const { result } = get();
      if (result?.nextKey) get().startStage(result.nextKey);
    },

    askExit: (on) => set({ exitAsk: on }),
    exit: () => get().goTower(),

    plate: (h) => patchRun((r) => R.pressPlate(r, h)),
    tray: (i) => patchRun((r) => R.pressTray(r, i)),
    option: (value) => patchRun((r) => R.pressOption(r, value)),
    sharp: (on) => patchRun((r) => R.pressSharp(r, on)),
    letter: (l) => patchRun((r) => R.pressLetter(r, l)),
    clear: () => patchRun((r) => R.pressClear(r)),
    submit: () => patchRun((r) => R.submit(r)),
    lantern: () => patchRun((r) => R.pressLantern(r)),
    openNote: () => {
      patchRun((r) => R.noteOpened(r));
      set({ noteOpen: true });
    },
    closeNote: () => {
      patchRun((r) => R.noteClosed(r));
      set({ noteOpen: false });
    },

    next: () => {
      const { run } = get();
      if (run === null || !R.isJudged(run)) return;
      const nr = R.next(run);
      if (nr.done) finish(nr);
      else set({ run: nr });
    },

    setSettings: (patch) => {
      const { save } = get();
      commit({ ...save, settings: { ...save.settings, ...patch } });
    },

    setSound: (on) => {
      const { save, links } = get();
      if (on && links.soundOff) set({ links: { ...links, soundOff: false } });
      commit({ ...save, settings: { ...save.settings, sound: on } });
      if (on) unlockSound();
    },

    askErase: (on) => set({ eraseAsk: on }),

    eraseAll: () => {
      eraseSave(browserStorage());
      set({ save: defaultSave(), screen: "title", run: null, result: null, meet: null, exitAsk: false, noteOpen: false, eraseAsk: false, inspectId: null });
    },

    openInspect: (id) => set({ inspectId: id }),
    closeInspect: () => set({ inspectId: null }),
  };
});

// 소리 장치에 켬/끔을 바로 알린다. 화면이 그려지기 전에 알려야, 소리를 끈 채로 시작하는 링크(?sound=off)가 첫 문제의 소리를 흘리지 않는다
useGame.subscribe((s) => setSoundEnabled(effectiveSound(s)));
