// 꾸밈 아이콘. 기능과 상태는 기존 버튼의 글·ARIA로도 구별한다.
import type { CSSProperties } from "react";
import styles from "./PropIcon.module.css";

export const STAR_PATH = "M24 4l6 13.2 14.4 1.6-10.7 9.7 3 14.2L24 35.6 11.3 42.7l3-14.2L3.6 18.8 18 17.2z";
export const BELL_PATH = "M24 5c-1.6 0-2.8 1.2-2.8 2.7C14.8 9.1 11 14.4 11 21v7l-4 6v2h34v-2l-4-6v-7c0-6.6-3.8-11.9-10.2-13.3C26.8 6.2 25.6 5 24 5zm-5 33a5 5 0 0 0 10 0z";

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const PROP_FILES = {
  tower: "01_clocktower",
  workshop: "02_clockwork_room",
  odo: "03_odo_cuckoo",
  lala: "04_lala_owl",
  gear: "10_signature_gear",
  bell: "11_golden_bell",
  star: "12_gold_star",
  lantern: "13_hint_lantern",
  notebook: "14_music_notebook",
  key: "15_winding_key",
  lock: "16_stage_lock",
  playground: "17_bell_playground",
  sharp: "19_sharp_token",
  flat: "20_flat_token",
} as const;

export type PropName = keyof typeof PROP_FILES;

/** 같은 SVG 틀을 유지하므로 HTML과 시계판 내부 모두에서 사용할 수 있다. */
export function PropIcon({ name, size = 22, className = "", style, inactive = false }: IconProps & { name: PropName; inactive?: boolean }) {
  return (
    <svg className={[styles.prop, inactive ? styles.inactive : "", className].join(" ")} viewBox="0 0 48 48" width={size} height={size} style={style} aria-hidden="true" focusable="false">
      <image href={"/assets/odo3d/" + PROP_FILES[name] + ".webp"} x="0" y="0" width="48" height="48" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}

/** 별: 받은 경우 실제 금빛 별 렌더, 받지 않은 별은 빈 도형. */
export function StarIcon({ on = false, size = 18, className = "", style }: IconProps & { on?: boolean }) {
  const cls = "ico-star" + (on ? " on" : "") + " " + className;
  if (on) return <PropIcon name="star" size={size} className={cls} style={style} />;
  return (
    <svg className={cls} viewBox="0 0 48 48" width={size} height={size} style={style} aria-hidden="true" focusable="false">
      <path d={STAR_PATH} />
    </svg>
  );
}

/** 종: 금빛 종을 얻었으면 입체 모형, 미획득은 채우지 않은 상징. */
export function BellIcon({ on = false, size = 22, className = "", style }: IconProps & { on?: boolean }) {
  const cls = "ico-bell" + (on ? " on" : "") + " " + className;
  if (on) return <PropIcon name="bell" size={size} className={cls} style={style} />;
  return (
    <svg className={cls} viewBox="0 0 48 48" width={size} height={size} style={style} aria-hidden="true" focusable="false">
      <path d={BELL_PATH} />
    </svg>
  );
}

export function LockIcon({ size = 18, className = "", style }: IconProps) {
  return <PropIcon name="lock" size={size} className={"ico-lock " + className} style={style} inactive />;
}

const MENU_PROPS = {
  tower: "tower",
  playground: "playground",
  notebook: "notebook",
  settings: "gear",
} as const satisfies Record<string, PropName>;

export function MenuIcon({ name, size = 28 }: { name: keyof typeof MENU_PROPS; size?: number }) {
  return <PropIcon name={MENU_PROPS[name]} size={size} />;
}

/** 켜짐 표시(✔ 모양). 설정의 스위치가 켜졌음을 색만이 아니라 모양으로도 말한다 */
export function CheckIcon({ size = 16, className = "" }: IconProps) {
  return (
    <svg className={"ico-check " + className} viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
