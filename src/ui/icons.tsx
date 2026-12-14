// 별·종·자물쇠와 아래 메뉴의 작은 그림. 모두 꾸밈이라 스크린리더에는 숨긴다(뜻은 둘레 글이 말한다).
export const STAR_PATH = "M24 4l6 13.2 14.4 1.6-10.7 9.7 3 14.2L24 35.6 11.3 42.7l3-14.2L3.6 18.8 18 17.2z";
export const BELL_PATH = "M24 5c-1.6 0-2.8 1.2-2.8 2.7C14.8 9.1 11 14.4 11 21v7l-4 6v2h34v-2l-4-6v-7c0-6.6-3.8-11.9-10.2-13.3C26.8 6.2 25.6 5 24 5zm-5 33a5 5 0 0 0 10 0z";

interface IconProps {
  size?: number;
  className?: string;
}

/** 별: 받았으면 금빛으로 채운다 */
export function StarIcon({ on = false, size = 18, className = "" }: IconProps & { on?: boolean }) {
  return (
    <svg className={`ico-star${on ? " on" : ""} ${className}`} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={STAR_PATH} />
    </svg>
  );
}

/** 종: 금빛 종을 얻었으면 금빛으로 채운다 */
export function BellIcon({ on = false, size = 22, className = "" }: IconProps & { on?: boolean }) {
  return (
    <svg className={`ico-bell${on ? " on" : ""} ${className}`} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={BELL_PATH} />
    </svg>
  );
}

export function LockIcon({ size = 18, className = "" }: IconProps) {
  return (
    <svg className={`ico-lock ${className}`} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

// ───────── 아래 메뉴 ─────────
const MENU_PATHS: Record<string, string> = {
  // 탑: 지붕과 몸통, 창
  tower: "M12 2 6 8v14h12V8zm-2 10h4v4h-4z",
  // 놀이터: 종 두 개를 겹친 모양 대신 음표
  playground: "M9 3v12.2A3.5 3.5 0 1 0 11 18V8h8V3z",
  // 수첩
  notebook: "M6 2h12a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm2 4v2h8V6zm0 4v2h8v-2z",
  // 설정: 톱니
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 4-2.1-.7a7 7 0 0 0-.5-1.2l1-2-1.6-1.6-2 1a7 7 0 0 0-1.2-.5L14 3h-2.3l-.7 2.1a7 7 0 0 0-1.2.5l-2-1L6.2 6.2l1 2a7 7 0 0 0-.5 1.2L4.6 10v2.3l2.1.7c.1.4.3.8.5 1.2l-1 2 1.6 1.6 2-1c.4.2.8.4 1.2.5l.7 2.1H14l.7-2.1c.4-.1.8-.3 1.2-.5l2 1 1.6-1.6-1-2c.2-.4.4-.8.5-1.2z",
};

export function MenuIcon({ name, size = 22 }: { name: keyof typeof MENU_PATHS; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={MENU_PATHS[name]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** 켜짐 표시(✔ 모양). 설정의 스위치가 켜졌음을 색만이 아니라 모양으로도 말한다 */
export function CheckIcon({ size = 16, className = "" }: IconProps) {
  return (
    <svg className={`ico-check ${className}`} viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
