// 별·열림·회차·복습 대상 (설계서 7-3의 R-11~R-16). 기록(Save)을 읽고 새 기록을 돌려주는 순수한 함수들이다.
import { STAGE, STAGES } from "@/engine";
import { fromKey, STAGE_KEYS } from "./ids";
import type { RunResult } from "./run";
import type { Save } from "./save";

/** 판의 열쇠를 차례대로 (엔진 번호가 아니라 저장·링크의 열쇠) */
export const STAGE_IDS: string[] = STAGE_KEYS;
export const reviewKey = (floor: number): string => `review-${floor}`;

export const starsOf = (save: Save, id: string): 0 | 1 | 2 | 3 => save.stars[id] ?? 0;

/**
 * 판이 열려 있는가 (R-13). 1-1은 처음부터, 나머지는 바로 앞 판의 별이 하나 이상이면.
 * 꼭대기 방은 5-3의 별이 하나 이상이면 열린다(판 순서의 마지막이라 같은 규칙이다).
 * openFloors는 수업 링크 ?open=N: N층까지의 판을 이 방문에서만 열어 준다
 */
export function isStageOpen(save: Save, id: string, openFloors = 0): boolean {
  const i = STAGE_IDS.indexOf(id);
  if (i < 0) return false;
  if (STAGE[fromKey(id)].floor <= openFloors) return true;
  return i === 0 || starsOf(save, STAGE_IDS[i - 1]) >= 1;
}

/**
 * 복습 「태엽 감기」가 열려 있는가: 그 층 세 판의 별이 모두 하나 이상 (R-13).
 * 수업 링크 ?open은 판과 만나기만 열어 주므로(13-3) 복습은 따로 열지 않는다(D-10)
 */
export function isReviewOpen(save: Save, floor: number): boolean {
  if (floor < 1 || floor > 5) return false;
  return STAGES.filter((s) => s.floor === floor).every((s) => starsOf(save, STAGE_KEYS[STAGES.indexOf(s)]) >= 1);
}

/** 층의 만나기를 볼 수 있는가: 층을 처음 열면 나온다. 첫 판이 열려 있으면 열린 층이다 */
export function isFloorOpen(save: Save, floor: number, openFloors = 0): boolean {
  const first = STAGES.find((s) => s.floor === floor);
  return first !== undefined && isStageOpen(save, STAGE_KEYS[STAGES.indexOf(first)], openFloors);
}

/** 그 판이 있는 층의 만나기 번호(1~5). 꼭대기 방에는 만나기가 없어 null */
export function meetOfStage(key: string): number | null {
  const floor = STAGE[fromKey(key)]?.floor;
  return floor !== undefined && floor >= 1 && floor <= 5 ? floor : null;
}

/** 층의 첫 판의 열쇠 */
export const firstStageOf = (floor: number): string => `${floor}-1`;

/** 이 판을 시작하기 전에 만나기를 먼저 보여 줘야 하는가: 그 층의 만나기를 아직 안 봤을 때 (R-20) */
export function needsMeet(save: Save, key: string): boolean {
  const m = meetOfStage(key);
  return m !== null && !save.meets.includes(m);
}

/** 만나기를 봤다고 적는다(끝까지 봐도, 건너뛰어도 한 번 나온 것이다) */
export function markMeet(save: Save, floor: number): Save {
  if (save.meets.includes(floor)) return save;
  return { ...save, meets: [...save.meets, floor].sort((a, b) => a - b) };
}

/** 수첩의 쪽이 펼 수 있게 되었는가 (4-4의 표): 열리는 때는 NOTEBOOK의 opensAt */
export function isPageOpen(save: Save, no: number, openFloors = 0): boolean {
  switch (no) {
    case 3:
    case 4:
      return save.meets.includes(2);
    case 5:
      return save.meets.includes(3);
    case 6:
    case 7:
      return save.meets.includes(4);
    case 8:
      return save.meets.includes(5);
    case 10:
      return isStageOpen(save, "top", openFloors);
    default:
      return no === 1 || no === 2 || no === 9;
  }
}

/** 다음으로 할 판: 열려 있고 아직 별이 없는 첫 판. 모두 별이 있으면 null (탑 화면에서 눈에 띄게 한다) */
export function nextTarget(save: Save, openFloors = 0): string | null {
  return STAGE_IDS.find((id) => isStageOpen(save, id, openFloors) && starsOf(save, id) === 0) ?? null;
}

/** 판(또는 복습)의 다음 회차 번호: 지금까지 시작한 횟수. 처음은 0 (R-02) */
export const roundOf = (save: Save, key: string): number => save.rounds[key] ?? 0;

/** 판·복습을 시작했다고 회차만 하나 올린다 (R-16: 판 도중에 나가도 이것만 남는다) */
export function bumpRound(save: Save, key: string): Save {
  return { ...save, rounds: { ...save.rounds, [key]: roundOf(save, key) + 1 } };
}

/** 덜 익힌 슬롯: 마지막 결과가 ‘한 번에 못 맞힘’인 것 (R-15). 그 층의 것만 */
export function weakSlots(save: Save, floor: number): string[] {
  return Object.entries(save.slots)
    .filter(([k, ok]) => !ok && STAGE[fromKey(k.split("/")[0])]?.floor === floor)
    .map(([k]) => k);
}

/** 끝난 판·복습의 결과를 기록에 얹는다 (R-11, R-14, R-15). 별은 낮아지지 않는다 */
export function applyResult(save: Save, res: RunResult): Save {
  const out: Save = { ...save, stars: { ...save.stars }, slots: { ...save.slots }, bells: [...save.bells] };
  Object.assign(out.slots, res.slotResults);
  if (res.mode === "stage" && res.stars !== null) {
    out.stars[res.id] = Math.max(starsOf(save, res.id), res.stars) as 1 | 2 | 3;
  } else if (res.mode === "review" && res.bell) {
    const floor = Number(res.id);
    if (!out.bells.includes(floor)) out.bells = [...out.bells, floor].sort((a, b) => a - b);
  }
  return out;
}

/** 이 결과로 새로 열린 판의 번호 (F-15). 수업 링크로 이미 열려 있던 판은 센다(기록 기준이 아니라 열림 기준) */
export function newlyOpened(before: Save, after: Save, openFloors = 0): string[] {
  return STAGE_IDS.filter((id) => !isStageOpen(before, id, openFloors) && isStageOpen(after, id, openFloors));
}

/** 판의 이름표: "1-2 왼쪽으로 한 걸음씩", 꼭대기 방은 "꼭대기 맞은편의 종". key는 저장·링크의 열쇠 */
export function stageTitle(key: string): string {
  const id = fromKey(key);
  return `${id} ${STAGE[id].name}`;
}
