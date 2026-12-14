// 엔진이 쓰는 자료의 꼴 (설계서 8-2). 화면과 브라우저를 모르는 순수한 값만 다룬다.

/** 5도 줄 번호: C가 0, 시계 방향(5도 위)이 +1 */
export type Lof = number;
/** 시계판의 자리: 0~11, 12시가 0 */
export type Hour = number;
/** 0 이상 1 미만의 수를 차례로 내는 함수 */
export type Rng = () => number;

export type Show = null | { kind: "text"; text: string } | { kind: "staff"; sig: number };

export type InputKind = "choice" | "cell" | "cells" | "sequence" | "signature" | "tray";
export type Layout = "board" | "options" | "words";
export type Hide = "none" | "fan" | "night";

export type Answer =
  | { kind: "choice"; value: string }
  | { kind: "cell"; hour: Hour }
  | { kind: "cells"; hours: [Hour, Hour] } // 차례 없음. 작은 수가 앞
  | { kind: "sequence"; hours: Hour[] }
  | { kind: "signature"; sharp: boolean; letters: string[] }
  | { kind: "tray"; hours: Hour[] }; // 쟁반의 숫자판 차례대로, 달 자리

/** 슬롯: 한 판의 문제 한 칸을 뽑는 조건 (부록 A) */
export interface Slot {
  type: string;
  hide: Hide;
  dir?: 1 | -1;
  start?: number; // 1-1·1-2의 걸음 슬롯
  ruler?: boolean;
  pool?: (number | string)[];
  k?: number;
  minor?: boolean;
  staff?: boolean;
  sharp?: boolean;
  ns?: number[];
  mode?: string;
  var?: string;
  rels?: string[];
  rns?: string[];
  quals?: string[];
  kind?: string;
  blanks?: number[];
  targets?: string[];
  ds?: number[];
}

/** 문제마다 달라지는, 판정과 그리기에 쓰는 값 (이름은 규칙 모형의 것과 같다) */
export interface Params {
  n0?: number; // Q-01 출발 음
  d?: number; // Q-01 · Q-10 방향 (+1 위, −1 아래)
  h?: number; // Q-02 · Q-03 자리
  hours?: number[]; // Q-04 떨어진 숫자판의 제자리 (작은 수부터)
  tray?: number[]; // Q-04 쟁반의 놓인 차례(자리로 적음)
  t?: Lof; // 장조의 으뜸음 (단조 문제도 나란한 장조로 적음)
  minor?: boolean;
  staff?: boolean;
  t1?: Lof;
  t2?: Lof;
  lo?: Lof; // Q-18 둘째 꼴의 두 조 (작은 쪽)
  hi?: Lof; // Q-18 둘째 꼴의 두 조 (큰 쪽)
  v?: string; // 변형 기호 (a·b·c …)
  given?: Hour;
  wrong?: Hour;
  m?: Lof; // Q-13 단조 이름의 5도 줄 번호
  slot?: number; // 부채의 칸 번호 0~6 (IV V … vii°가 아니라 파 도 솔 …)
  n?: Lof;
  y?: Lof;
  kind?: string; // Q-20 · Q-21 사슬의 종류
  bi?: number; // Q-21 빈칸의 번호
  target?: Lof; // Q-22 목표 화음의 근음
}

export interface ChoiceInfo {
  cls: string; // 갈래 (정답 포함)
  hintId: string | null; // 안내 번호. 낱말 문제는 "W"
  hint: string | null; // 첫 오답에 보여 줄 안내 문장
}

export interface Question {
  type: string; // "Q-01" … "Q-23"
  variant: string; // 변형 이름
  key: string; // 같은 문제인지 견주는 열쇠 (JSON 글자)
  topic: string | null; // 같은 사실인지 견주는 주제 (R-03). JSON 글자
  input: InputKind;
  layout: Layout;
  hide: Hide;
  tries: 1 | 2;
  prompt: string; // 주문
  show: Show; // 보여 주는 줄
  ruler: boolean; // 건반 띠 (Q-01)
  todo: string; // 할 일 (H)
  options?: string[]; // 보기, 화면에 놓는 차례
  answer: Answer;
  reveal: string; // 풀이
  params: Params;
  choiceInfo?: Record<string, ChoiceInfo>; // 보기 입력: 보기마다 갈래와 안내
  secrets: string[]; // 검사용: 풀이 전의 글에 나오면 안 되는 말
}

export interface Judgement {
  correct: boolean;
  cls: string;
  hintId: string | null;
  hint: string | null;
}

/** 판정 전에 시계판에 보이는 것 (5장) */
export interface BoardView {
  names: "base" | "off";
  only: Hour[] | null; // 이름이 보이는 칸을 이것으로 제한 (Q-01 걸음 판)
  hand: Lof | null; // 큰 바늘이 가리키는 장조
  small: Lof | null; // 작은 바늘 (가리키는 칸은 이 값 + 3)
  fan: Lof | null; // 부채를 편 장조
  lit: Record<number, string>; // 불을 켠 칸과 거기 적을 이름
  ask: Hour[]; // 물음표 칸
  order: Record<number, number>; // 차례 번호
  gone: Hour[]; // 쟁반 문제: 숫자판이 떨어진 칸
  tray: Hour[] | null; // 쟁반 문제: 쟁반의 숫자판 차례(제자리 자리로 적음)
  arrow: -1 | 0 | 1;
  twins: boolean; // 쌍둥이 자리 5·6·7시에 둘째 이름을 작게 적는가
}

export type Lantern = "unhide" | "solfege" | null;

/** 문제지: 다시 풀기에 이어 쓸 난수와 낸 문제 목록도 함께 든다 */
export interface Sheet {
  stageId: string;
  round: number;
  seed: number;
  questions: Question[];
  rng: Rng;
  used: Set<string>;
}
