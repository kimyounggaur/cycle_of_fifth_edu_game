// 시계판의 좌표와 치수 (설계서 10-1), 화면 크기마다의 치수 (9-2, 9-3). 화면을 모르는 순수한 계산만 둔다.
import type { Hour, Layout } from "@/engine";

/** 색 (10-6) */
export const COLORS = {
  bg: "#F7F2E7",
  panel: "#FFFDF6",
  ink: "#26283B",
  navy: "#2E3F7F",
  gold: "#F2C14E",
  goldLine: "#B7860B",
  fan: "#CFE8DC",
  fanLine: "#2F7D5B",
  white: "#FFFFFF",
  small: "#7A3FA0",
  ok: "#1F7A4D",
  bad: "#B23A2E",
  offBtn: "#DDD8C6",
  offText: "#6F7B73",
  soft: "#5A5E73",
} as const;

/** 흰건반 음의 자리 11~5시, 검은건반 음의 자리 6~10시 */
export const isWhiteKey = (h: Hour): boolean => h >= 11 || h <= 5;

export interface Metrics {
  B: number;
  cx: number;
  cy: number;
  /** 숫자판 반지름 */
  r: number;
  /** 숫자판 중심의 반지름 */
  Rc: number;
  /** 시 숫자의 반지름 */
  Rn: number;
  /** 가운데 반지름(쟁반과 가운데 이름표가 쓰는 곳) */
  Rh: number;
  nameFont: number;
  subFont: number;
  numFont: number;
  /** 큰 바늘 길이. 작은 바늘은 0.72배 */
  handLen: number;
}

/** 한 변이 B(px)인 시계판의 치수 */
export function metrics(B: number): Metrics {
  const r = Math.min(30, (0.2588 * B - 8.07) / 2.5176);
  const Rc = B / 2 - r - 4;
  const nameFont = Math.max(11, 0.62 * r);
  return {
    B,
    cx: B / 2,
    cy: B / 2,
    r,
    Rc,
    Rn: Rc - r - 10,
    Rh: Rc - r - 20,
    nameFont,
    subFont: nameFont * 0.6,
    numFont: Math.max(9, 0.34 * r),
    handLen: Rc - r - 22,
  };
}

/** 자리 h(12시가 0)의 각도는 h × 30° − 90°, 시계 방향 */
export function polar(m: { cx: number; cy: number }, h: number, R: number): [number, number] {
  const a = ((h * 30 - 90) * Math.PI) / 180;
  return [m.cx + R * Math.cos(a), m.cy + R * Math.sin(a)];
}

export const round2 = (x: number): number => Math.round(x * 100) / 100;

/** 판 화면의 칸 높이와 글자 크기 (9-2) */
export interface ScreenLayout {
  /** 실제로 쓰는 폭: 화면 폭, 최대 480 */
  width: number;
  height: number;
  compact: boolean;
  top: number;
  ord: number;
  hint: number;
  bot: number;
  gap: number;
  /** 위아래 여백의 합 */
  pad: number;
  /** 고정 높이의 합 */
  fixed: number;
  /** 보기 단추 높이 */
  btn: number;
  /** 배치 다의 답 칸(틈까지) */
  answerBox: number;
  /** 오선·건반 띠의 높이 */
  showLine: number;
  /** 주문·보기 글자 크기 */
  fsMain: number;
  /** 안내·풀이 글자 크기 */
  fsBody: number;
}

export function screenLayout(viewW: number, viewH: number): ScreenLayout {
  const compact = viewH < 620;
  const base = compact
    ? { top: 40, ord: 72, hint: 66, bot: 52, gap: 6, pad: 12, btn: 44, answerBox: 100, showLine: 34 }
    : { top: 44, ord: 80, hint: 74, bot: 56, gap: 8, pad: 16, btn: 48, answerBox: 112, showLine: 40 };
  const width = Math.min(viewW, 480);
  return {
    width,
    height: viewH,
    compact,
    ...base,
    fixed: base.top + base.ord + base.hint + base.bot + base.gap * 4 + base.pad,
    fsMain: viewW < 360 ? 16 : 17,
    fsBody: viewW < 360 ? 14 : 15,
  };
}

/** 가운데에 놓이는 시계판의 한 변 (배치 가·다). 배치 라는 시계판이 없다 */
export function boardSide(layout: Layout, s: ScreenLayout): number {
  const room = s.height - s.fixed;
  if (layout === "board") return Math.min(s.width - 16, room, 420);
  if (layout === "options") return Math.min(s.width - 16, room - s.answerBox, 420);
  return 0;
}

/** 배치 라의 전체 높이: 고정 높이 + 보기 넷(단추 높이와 틈) */
export function wordsHeight(s: ScreenLayout): number {
  return s.fixed + 4 * s.btn + 4 * s.gap;
}
