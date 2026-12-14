// 기록(설계서 13-1): 그 기기의 브라우저 안에만 둔다. 계정도 서버도 없다.
import { STAGES } from "@/engine";
import { STAGE_KEYS, toKey } from "./ids";

export const SAVE_KEY = "odo-clocktower-v1";

export interface Settings {
  sound: boolean;
  koNames: boolean;
  /** null이면 기기 설정을 따른다 */
  reduceMotion: boolean | null;
}

export interface Save {
  v: 1;
  /** 판마다 가장 좋은 별. 열쇠는 "1-1" … "5-3", "top" */
  stars: Record<string, 0 | 1 | 2 | 3>;
  /** 판과 복습을 시작한 횟수. 복습의 열쇠는 "review-1" … "review-5" */
  rounds: Record<string, number>;
  /** 슬롯마다 마지막 결과(한 번에 맞혔는가). 열쇠는 "2-3/4" */
  slots: Record<string, boolean>;
  /** 금빛 종을 얻은 층 */
  bells: number[];
  /** 본 만나기 */
  meets: number[];
  settings: Settings;
}

export const defaultSettings = (): Settings => ({ sound: true, koNames: true, reduceMotion: null });

export const defaultSave = (): Save => ({ v: 1, stars: {}, rounds: {}, slots: {}, bells: [], meets: [], settings: defaultSettings() });

const STAGE_IDS = new Set(STAGE_KEYS);
const REVIEW_KEYS = new Set([1, 2, 3, 4, 5].map((f) => `review-${f}`));

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 1_000_000_000;
const isFloor = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 5;

/** 슬롯 열쇠 "2-3/4"가 있는 슬롯인가 */
function validSlotKey(k: string): boolean {
  const m = /^(.+)\/([1-9]\d*)$/.exec(k);
  if (!m) return false;
  const st = STAGES.find((s) => toKey(s.id) === m[1]);
  const n = Number(m[2]);
  return st !== undefined && n >= 1 && n <= st.slots.length;
}

/** 저장된 글을 읽는다. 꼴이 맞지 않으면 null (버리고 새로 시작한다) */
export function parseSave(text: string | null): Save | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(raw) || raw.v !== 1) return null;
  const { stars, rounds, slots, bells, meets, settings } = raw;
  if (!isObj(stars) || !isObj(rounds) || !isObj(slots) || !isObj(settings)) return null;
  if (!Array.isArray(bells) || !Array.isArray(meets)) return null;
  const out = defaultSave();
  for (const [k, v] of Object.entries(stars)) {
    if (!STAGE_IDS.has(k) || (v !== 0 && v !== 1 && v !== 2 && v !== 3)) return null;
    out.stars[k] = v;
  }
  for (const [k, v] of Object.entries(rounds)) {
    if ((!STAGE_IDS.has(k) && !REVIEW_KEYS.has(k)) || !isCount(v)) return null;
    out.rounds[k] = v;
  }
  for (const [k, v] of Object.entries(slots)) {
    if (!validSlotKey(k) || typeof v !== "boolean") return null;
    out.slots[k] = v;
  }
  if (!bells.every(isFloor) || !meets.every(isFloor)) return null;
  out.bells = [...new Set(bells as number[])].sort((a, b) => a - b);
  out.meets = [...new Set(meets as number[])].sort((a, b) => a - b);
  const { sound, koNames, reduceMotion } = settings;
  if (typeof sound !== "boolean" || typeof koNames !== "boolean" || !(reduceMotion === null || typeof reduceMotion === "boolean")) return null;
  out.settings = { sound, koNames, reduceMotion };
  return out;
}

/** 브라우저 저장소를 가리키는 값. 쓸 수 없는 환경이면 null */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 저장 공간이 찬 기기도 이전 기록을 읽고 지울 수 있다. 쓰기 가능 여부만 따로 확인한다. */
export function loadSave(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null): { save: Save; ok: boolean } {
  if (storage === null) return { save: defaultSave(), ok: false };
  let save = defaultSave();
  try {
    save = parseSave(storage.getItem(SAVE_KEY)) ?? save;
    const probe = SAVE_KEY + "-probe";
    if (storage.getItem(probe) === null) {
      storage.setItem(probe, "1");
      storage.removeItem(probe);
    }
    return { save, ok: true };
  } catch {
    return { save, ok: false };
  }
}

/** 기록을 적는다. 잘 적었으면 true */
export function writeSave(storage: Pick<Storage, "setItem"> | null, save: Save): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** 기록을 지운다 (설정의 「기록 지우기」) */
export function eraseSave(storage: Pick<Storage, "removeItem"> | null): boolean {
  if (storage === null) return false;
  try {
    storage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}
