// 판의 번호: 엔진은 꼭대기 방을 "꼭대기"로 부르고(규칙 모형의 이름 그대로), 저장 기록과 수업 링크는 "top"이라 부른다 (13-1, 13-3).
// 사용자 가까이(기록·링크·화면)에서는 열쇠(key)를, 엔진을 부를 때는 엔진 번호(id)를 쓴다.
import { STAGES } from "@/engine";

export const TOP_ID = "꼭대기";
export const TOP_KEY = "top";

/** 엔진 번호 → 저장·링크 열쇠 */
export const toKey = (id: string): string => (id === TOP_ID ? TOP_KEY : id);
/** 저장·링크 열쇠 → 엔진 번호 */
export const fromKey = (key: string): string => (key === TOP_KEY ? TOP_ID : key);

/** 판의 열쇠를 차례대로: "1-1" … "5-3", "top" */
export const STAGE_KEYS: string[] = STAGES.map((s) => toKey(s.id));
export const isStageKey = (key: string): boolean => STAGE_KEYS.includes(key);
