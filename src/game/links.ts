// 수업 링크 (설계서 13-3). 알 수 없는 값은 무시한다.
import { isStageKey } from "./ids";

export interface Links {
  /** N층까지의 판과 만나기를 이 방문에서만 열어 준다 (1~6) */
  open: number;
  /** 모든 판과 복습의 회차를 K로 고정한다 */
  seed: number | null;
  /** 소리를 끈 채로 시작한다(저장한 설정은 바꾸지 않는다) */
  soundOff: boolean;
  /** 그 판을 바로 연다 (저장·링크의 열쇠: "1-1" … "5-3", "top") */
  stage: string | null;
}

export const noLinks = (): Links => ({ open: 0, seed: null, soundOff: false, stage: null });

export function parseLinks(search: string): Links {
  const p = new URLSearchParams(search);
  const out = noLinks();
  const open = p.get("open");
  if (open !== null && /^[1-6]$/.test(open)) out.open = Number(open);
  const seed = p.get("seed");
  if (seed !== null && /^\d{1,9}$/.test(seed)) out.seed = Number(seed);
  if (p.get("sound") === "off") out.soundOff = true;
  const stage = p.get("stage");
  if (stage !== null && isStageKey(stage)) out.stage = stage;
  return out;
}
