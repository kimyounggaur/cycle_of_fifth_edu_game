"use client";
// 시계판 (설계서 5장·10장). SVG 하나로 그린다. 그리는 순서(아래에서 위로):
// 판 바탕 → 부채 → 시 숫자(또는 계이름) → 방향 화살표 → 숫자판 → 테와 차례 번호 → 바늘 → 가운데 축과 이름표 → 쟁반
import { useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { htxt, SOL } from "@/engine";
import type { Hour } from "@/engine";
import { labelSecond } from "./clockModel";
import type { ClockModel } from "./clockModel";
import { COLORS as C, isWhiteKey, metrics, polar, round2 as f } from "./geometry";
import type { Metrics } from "./geometry";
import { Lala } from "./Lala";

export interface ClockMarks {
  /** 눌러서 고른 칸 */
  selected?: Hour[];
  /** 고른 칸에 누른 차례 번호를 붙이는가 (차례 입력) */
  sequence?: boolean;
  /** 틀리게 고른 칸 (붉은 테와 ✕) */
  bad?: Hour[];
  /** 쟁반 문제: 칸 → 쟁반 번호 */
  placed?: Record<number, number>;
  traySel?: number | null;
  /** 방금 단 숫자판(이름까지 함께 나타난다) */
  fresh?: Hour | null;
}

export interface ClockBoardProps {
  size: number;
  model: ClockModel;
  marks?: ClockMarks;
  /** 눌러서 답하는 판인가 */
  live?: boolean;
  onPlate?: (h: Hour) => void;
  onTray?: (i: number) => void;
  /** 한글 조 이름을 가운데 이름표의 둘째 줄에 함께 적는가 */
  koNames?: boolean;
  /** 3층을 만난 뒤 작은 바늘의 고리에 라라가 앉는다. */
  showLala?: boolean;
  /** 움직임 줄이기: 돌리기를 하지 않고 곧바로 바꾼다 */
  reduceMotion?: boolean;
  /** 새로 나타나는 바늘·부채를 천천히 나타나게 한다 */
  appear?: boolean;
  className?: string;
}

const NONE: ClockMarks = {};
const SMALL_RATIO = 0.72;
const SPRITES = "/assets/odo3d/sprites";

/**
 * Pivoted renders from the original 3D models. The crop is expressed in source
 * canvas coordinates, independent of the optimized WebP resolution. An SVG
 * viewport clips the transparent padding so hit-boxes and focus rings keep
 * the dimensions specified by geometry.ts.
 */
function Sprite({ name, x, y, width, height, crop, opacity = 1 }: {
  name: string; x: number; y: number; width: number; height: number;
  crop?: [number, number, number, number]; opacity?: number;
}) {
  const href = `${SPRITES}/${name}.webp`;
  if (!crop) {
    return (
      <image href={href} x={f(x)} y={f(y)} width={f(width)} height={f(height)} preserveAspectRatio="none" opacity={opacity} pointerEvents="none" aria-hidden="true" />
    );
  }
  const canvas = 1024;
  return (
    <svg x={f(x)} y={f(y)} width={f(width)} height={f(height)} viewBox={crop.join(" ")} preserveAspectRatio="none" overflow="hidden" pointerEvents="none" aria-hidden="true">
      <image href={href} width={canvas} height={canvas} preserveAspectRatio="none" opacity={opacity} pointerEvents="none" />
    </svg>
  );
}

/** The circular artwork sits inside the existing SVG plate, never its label. */
function TileSprite({ x, y, r, white, opacity }: { x: number; y: number; r: number; white: boolean; opacity?: number }) {
  return (
    <image href={white ? "/assets/odo3d/08_ivory_note_tile.webp" : "/assets/odo3d/09_ebony_note_tile.webp"}
      x={f(x - r)} y={f(y - r)} width={f(2 * r)} height={f(2 * r)}
      preserveAspectRatio="none" opacity={opacity ?? 1} pointerEvents="none" aria-hidden="true" />
  );
}

/** Solid rendered major hand, anchored at the source image's (512, 512). */
function MajorHand({ m }: { m: Metrics }) {
  const { cx, cy, handLen } = m;
  const length = Math.max(1, handLen);
  const wing = Math.min(12, Math.max(7, length * .13));
  const sy = length / 234;
  const sx = wing / 34.5;
  return (
    <g pointerEvents="none" aria-hidden="true">
      {/* A simple silhouette survives a failed image request. */}
      <path d={`M${f(cx)} ${f(cy - length)}L${f(cx - wing * .84)} ${f(cy - length * .67)}H${f(cx - wing * .29)}V${f(cy + 3)}H${f(cx + wing * .29)}V${f(cy - length * .67)}H${f(cx + wing * .84)}Z`} fill={C.navy} />
      <circle cx={cx} cy={cy} r={4.5} fill={C.navy} />
      <Sprite name="major_hand_pivot" crop={[472, 272, 80, 272]}
        x={cx - 40 * sx} y={cy - 240 * sy} width={80 * sx} height={272 * sy} />
    </g>
  );
}

/**
 * Ring and stem use separate crops of the SAME rendered minor hand. The ring
 * stays circular/readable at every screen size while the stem adapts to the
 * existing .72-radius tip position.
 */
function MinorHand({ cx, cy, tip, ring, accent }: { cx: number; cy: number; tip: number; ring: number; accent?: boolean }) {
  const start = tip + ring * .73;
  const sy = Math.max(.035, (cy - start) / 115);
  const sx = Math.min(.32, ring / 26);
  const outer = ring * 1.16;
  return (
    <g pointerEvents="none" aria-hidden="true">
      <path d={`M${f(cx)} ${f(cy + 4)}L${f(cx)} ${f(tip + ring * .8)}`} stroke={C.small} strokeWidth={3.3} strokeLinecap="round" />
      <Sprite name="minor_hand_pivot" crop={[480, 397, 64, 143]}
        x={cx - 32 * sx} y={start} width={64 * sx} height={143 * sy} />
      {accent ? <circle cx={cx} cy={tip} r={ring + 3.5} fill="none" stroke={C.small} strokeWidth={1.5} /> : null}
      <circle cx={cx} cy={tip} r={ring * .84} fill={accent ? C.gold : C.panel} stroke={C.small} strokeWidth={1.4} />
      <Sprite name="minor_hand_pivot" crop={[480, 338, 64, 64]}
        x={cx - outer} y={tip - outer} width={2 * outer} height={2 * outer} />
    </g>
  );
}

/** 두 자리 사이의 짧은 쪽 칸 수 (−5 ~ +6) */
function shortest(from: number, to: number): number {
  return ((((to - from + 5) % 12) + 12) % 12) - 5;
}

/** 자리가 바뀌면 짧은 쪽으로 돌아가는 그룹. 처음 나타날 때는 돌지 않고 나타난다 */
function RotGroup(props: { hour: Hour; cx: number; cy: number; label?: string | null; popIn: boolean; reduce: boolean; children: ReactNode }) {
  const { hour, cx, cy, label, popIn, reduce, children } = props;
  const [st, setSt] = useState({ hour, angle: hour * 30 });
  let angle = st.angle;
  if (hour !== st.hour) {
    angle = st.angle + shortest(st.hour, hour) * 30;
    setSt({ hour, angle });
  }
  return (
    <g
      className={"rot" + (popIn ? " pop" : "")}
      aria-label={label ?? undefined}
      role={label ? "img" : undefined}
      style={{
        transformOrigin: `${f(cx)}px ${f(cy)}px`,
        transform: `rotate(${angle}deg)`,
        transition: reduce ? "none" : undefined,
        "--upright": `${-angle}deg`,
      } as CSSProperties}
    >
      {children}
    </g>
  );
}

function Badge(props: { x: number; y: number; r: number; fill: string; text?: string; textFill?: string; kind?: "ok" | "bad" }) {
  const { x, y, r, fill, text, textFill, kind } = props;
  return (
    <g className="bd" pointerEvents="none" aria-hidden="true">
      <circle cx={f(x)} cy={f(y)} r={f(r)} fill={fill} stroke={C.panel} strokeWidth={1.5} />
      {kind === "ok" ? (
        <path
          d={`M${f(x - r * 0.5)} ${f(y + r * 0.05)}L${f(x - r * 0.12)} ${f(y + r * 0.42)}L${f(x + r * 0.55)} ${f(y - r * 0.38)}`}
          fill="none"
          stroke="#fff"
          strokeWidth={f(r * 0.3)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : kind === "bad" ? (
        <path
          d={`M${f(x - r * 0.4)} ${f(y - r * 0.4)}L${f(x + r * 0.4)} ${f(y + r * 0.4)}M${f(x + r * 0.4)} ${f(y - r * 0.4)}L${f(x - r * 0.4)} ${f(y + r * 0.4)}`}
          fill="none"
          stroke="#fff"
          strokeWidth={f(r * 0.3)}
          strokeLinecap="round"
        />
      ) : (
        <text className="bn" x={f(x)} y={f(y)} fontSize={f(r * 1.25)} fill={textFill ?? "#fff"} textAnchor="middle" dy=".36em">
          {text}
        </text>
      )}
    </g>
  );
}

function FanShape({ m }: { m: Metrics }) {
  const Ri = m.Rc - m.r - 3;
  // The brass bezel stays visible outside the translucent fan.
  const Ro = Math.max(Ri + 2, m.B / 2 - Math.max(5, m.B * .035));
  const p0 = polar(m, -0.5, Ro);
  const p1 = polar(m, 6.5, Ro);
  const p2 = polar(m, 6.5, Ri);
  const p3 = polar(m, -0.5, Ri);
  const d = `M${f(p0[0])} ${f(p0[1])}A${f(Ro)} ${f(Ro)} 0 1 1 ${f(p1[0])} ${f(p1[1])}L${f(p2[0])} ${f(p2[1])}A${f(Ri)} ${f(Ri)} 0 1 0 ${f(p3[0])} ${f(p3[1])}Z`;
  // The original fan covers the seven note plates; the model's relief band
  // follows the inner edge and keeps the solfege labels legible on top.
  const radius = Math.max(1, m.Rc - m.r - 1);
  const scale = radius / 267;
  return (
    <g pointerEvents="none" aria-hidden="true">
      <path d={d} fill={C.fan} fillOpacity={0.84} stroke={C.fanLine} strokeWidth={1.5} strokeLinejoin="round" />
      <Sprite name="fan_arc_pivot" crop={[436, 239, 349, 547]}
        x={m.cx - 76 * scale} y={m.cy - 273 * scale} width={349 * scale} height={547 * scale} />
    </g>
  );
}

function DirectionArrow({ m, from, to }: { m: Metrics; from: Hour; to: Hour }) {
  const Ra = Math.max(14, m.Rc - m.r - 30);
  const cw = (((to - from) % 12) + 12) % 12 === 1;
  const pa = polar(m, from, Ra);
  const pb = polar(m, to, Ra);
  const ang = ((to * 30 - 90) * Math.PI) / 180;
  const dir = cw ? 1 : -1;
  const tdx = -Math.sin(ang) * dir;
  const tdy = Math.cos(ang) * dir;
  const nx = Math.cos(ang);
  const ny = Math.sin(ang);
  const hl = 9;
  const hw = 6;
  const tip: [number, number] = [pb[0] + tdx * hl * 0.9, pb[1] + tdy * hl * 0.9];
  const l1: [number, number] = [pb[0] + nx * hw, pb[1] + ny * hw];
  const l2: [number, number] = [pb[0] - nx * hw, pb[1] - ny * hw];
  return (
    <g className="arrow" pointerEvents="none">
      <path d={`M${f(pa[0])} ${f(pa[1])}A${f(Ra)} ${f(Ra)} 0 0 ${cw ? 1 : 0} ${f(pb[0])} ${f(pb[1])}`} fill="none" stroke={C.navy} strokeWidth={3} strokeLinecap="round" />
      <polygon points={`${f(tip[0])},${f(tip[1])} ${f(l1[0])},${f(l1[1])} ${f(l2[0])},${f(l2[1])}`} fill={C.navy} />
    </g>
  );
}

function CenterLabel({ m, model, koNames }: { m: Metrics; model: ClockModel; koNames: boolean }) {
  const label = model.label;
  if (!label) return null;
  const { cx, cy, Rh } = m;
  const hh = model.hand ?? (model.small !== null ? (model.small + 9) % 12 : 0);
  // 큰 바늘이 수평일 때는 작은 바늘의 고리를 가리지 않는 반쪽을 쓴다.
  const upper = [9, 10, 11, 0, 1, 2].includes(hh) || (hh === 3 && model.small === null);
  const two = Rh >= 56;
  const lh = two ? 34 : 18;
  const cyl = cy + (upper ? 1 : -1) * (Rh * 0.12 + lh / 2 + 4);
  let f1 = Math.min(17, Math.max(12, Rh * 0.26));
  const f2 = Math.max(11, f1 * 0.68);
  const wmax = Math.sqrt(Math.max(0, Rh * Rh - Math.pow(Math.abs(cyl - cy) + lh / 2, 2))) * 2 - 6;
  const w1 = label[0].length * f1 * 0.62;
  if (w1 > wmax) f1 = Math.max(10, (f1 * wmax) / w1);
  const second = labelSecond(label, koNames);
  let f2u = f2;
  const w2 = second.length * f2 * 0.6;
  if (w2 > wmax) f2u = Math.max(9, (f2 * wmax) / w2);
  return (
    <g className="lab" pointerEvents="none">
      <text className="lb1" x={f(cx)} y={f(cyl - (two ? 7 : 0))} fontSize={f(f1)} fill={C.navy} stroke={C.panel} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle" dy=".35em">
        {label[0]}
      </text>
      {two ? (
        <text className="lb2" x={f(cx)} y={f(cyl + 9)} fontSize={f(f2u)} fill={C.soft} stroke={C.panel} strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle" dy=".35em">
          {second}
        </text>
      ) : null}
    </g>
  );
}

/** 숫자판의 이름. 둘째 이름(쌍둥이 자리)은 SecondName이 숫자판 묶음 밖에 따로 그린다 */
function PlateNames(props: { names: string[]; x: number; y: number; ink: string; m: Metrics }) {
  const { names, x, y, ink, m } = props;
  if (names.length === 0) return null;
  const twoLine = names.length > 1 && m.r >= 27;
  // 이름은 이미 숫자판의 이름표(aria-label)에 들어 있으니, 그림 글자는 읽어 주기에서 뺀다
  return (
    <g aria-hidden="true">
      <text className="nm" x={f(x)} y={f(y - (twoLine ? 0.2 * m.r : 0))} fontSize={f(m.nameFont)} fill={ink} textAnchor="middle" dy={twoLine ? ".3em" : ".36em"}>
        {names[0]}
      </text>
    </g>
  );
}

/**
 * 쌍둥이 자리의 둘째 이름(작은 글씨, 숫자판 아랫줄). 숫자판 이름표는 “6시, F♯ 또는 G♭”처럼 둘을 이어 읽으므로,
 * 숫자판 묶음 안에는 첫 이름만 두고 이것은 묶음 밖에 따로 그린다(보이는 글이 이름표의 앞부분과 같게).
 */
function SecondName(props: { name: string; x: number; y: number; ink: string; m: Metrics }) {
  const { name, x, y, ink, m } = props;
  return (
    <text className="nm" x={f(x)} y={f(y + 0.55 * m.r)} fontSize={f(m.subFont)} fill={ink} textAnchor="middle" dy=".3em" opacity={0.85} aria-hidden="true">
      {name}
    </text>
  );
}

export function ClockBoard(props: ClockBoardProps) {
  const { size: B, model, live = false, onPlate, onTray, koNames = true, reduceMotion = false, appear = false, className } = props;
  const marks = props.marks ?? NONE;
  const m = metrics(B);
  const { cx, cy, r, Rc, Rn, Rh } = m;
  const selected = marks.selected ?? [];
  const bad = marks.bad ?? [];
  const placed = marks.placed ?? {};
  const has = (xs: readonly number[], h: number) => xs.includes(h);
  const handLen = m.handLen;
  const smallLen = handLen * SMALL_RATIO;
  const smallTip = f(cy - smallLen);
  const ring = props.showLala ? Math.min(12, Math.max(8, smallLen * 0.19)) : 6.5;
  const smallPlate: ReactNode[] = [];
  const secondName: ReactNode[] = [];

  const keyHandler = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  // ── 시 숫자와 계이름 ──
  const numerals = Array.from({ length: 12 }, (_, h) => {
    const [x, y] = polar(m, h, Rn);
    let text = h === 0 ? "12" : String(h);
    let cls = "hn";
    let fill: string = C.soft;
    let fs = m.numFont;
    if (model.solfege && model.fanStart !== null) {
      const k = (h - model.fanStart + 12) % 12;
      if (k <= 6) {
        text = SOL[k];
        cls = "sl";
        fill = C.fanLine;
        fs = Math.max(10, 0.4 * r);
      }
    }
    return (
      <text key={h} className={cls} x={f(x)} y={f(y)} fontSize={f(fs)} fill={fill} textAnchor="middle" dy=".35em" pointerEvents="none">
        {text}
      </text>
    );
  });

  // ── 숫자판 ──
  const plates = Array.from({ length: 12 }, (_, h) => {
    const [x, y] = polar(m, h, Rc);
    const isPlaced = placed[h] !== undefined;
    const isGone = has(model.gone, h) && !isPlaced;
    const aria = htxt(h);
    const common = {
      className: "pl" + (marks.fresh === h ? " drop" : ""),
      "data-h": h,
      // 누르는 판은 단추, 보여 주기만 하는 판은 그림(이름표가 붙은 그림): aria-label은 역할이 있는 요소에만 쓸 수 있다
      ...(live ? { role: "button", tabIndex: 0, "aria-pressed": marks.selected ? has(selected, h) : undefined, onClick: () => onPlate?.(h), onKeyDown: keyHandler(() => onPlate?.(h)) } : { role: "img" }),
    };
    const selRing = has(selected, h) ? <circle cx={f(x)} cy={f(y)} r={f(r + 1)} fill="none" stroke={C.navy} strokeWidth={3} /> : null;
    if (isGone) {
      return (
        <g key={h} {...common} aria-label={`${aria}, 빈자리`}>
          <circle cx={f(x)} cy={f(y)} r={f(r)} fill="rgba(255,253,246,.37)" stroke={C.soft} strokeWidth={1.5} strokeDasharray="4 4" />
          <circle cx={f(x)} cy={f(y)} r={f(Math.max(0, r - 3))} fill="none" stroke="#62431B" strokeOpacity=".12" strokeWidth={2} pointerEvents="none" />
        </g>
      );
    }
    if (has(model.ask, h)) {
      return (
        <g key={h} {...common} aria-label={`${aria}, 물음표`}>
          <circle cx={f(x)} cy={f(y)} r={f(r)} fill={C.gold} />
          <TileSprite x={x} y={y} r={r} white opacity={0.38} />
          <circle cx={f(x)} cy={f(y)} r={f(r)} fill="rgba(242,193,78,.38)" stroke={C.navy} strokeWidth={2.5} strokeDasharray="5 4" pointerEvents="none" />
          <text className="nm" x={f(x)} y={f(y)} fontSize={f(m.nameFont * 1.15)} fill={C.ink} textAnchor="middle" dy=".36em">
            ?
          </text>
        </g>
      );
    }
    const isLitMajor = has(model.litMajor, h);
    const isLitMinor = has(model.litMinor, h);
    const isLit = isLitMajor || isLitMinor;
    let names = model.names[h] ?? [];
    let white = isWhiteKey(h);
    if (isPlaced) {
      const tp = model.tray[placed[h]];
      names = tp.names;
      white = isWhiteKey(tp.h);
    }
    // 이름이 꺼진 칸: 밤의 칸, 걸음 판에서 아직 달지 않은 칸
    const off = names.length === 0 && !isLit && !isPlaced;
    const face = isLit && model.night ? C.white : white ? C.white : C.ink;
    const ink = isLit && model.night ? C.ink : white ? C.ink : C.panel;
    const label = aria + (names.length ? `, ${names.join(" 또는 ")}` : "");
    const isOk = has(model.correct, h);
    const isBad = has(bad, h);
    const br = Math.max(8, 0.33 * r);
    const shoulder: [number, number] = [x + 0.74 * r, y - 0.74 * r];
    const lower: [number, number] = [x + 0.74 * r, y + 0.74 * r];
    const seqNo = marks.sequence && has(selected, h) ? selected.indexOf(h) + 1 : 0;
    const orderNo = model.order[h];
    const chainNo = model.chainNo[h];
    const hasNumber = seqNo > 0 || (orderNo && !isOk) || chainNo;
    if (names.length > 1 && r < 27 && !off) {
      const sp = polar(m, h, Rn - 12);
      smallPlate.push(
        <text key={`s${h}`} className="nm" x={f(sp[0])} y={f(sp[1])} fontSize={10} fill={C.soft} textAnchor="middle" dy=".35em" pointerEvents="none">
          {names[1]}
        </text>,
      );
    }
    if (names.length > 1 && m.r >= 27 && !off) secondName.push(<SecondName key={`t${h}`} name={names[1]} x={x} y={y} ink={ink} m={m} />);
    return (
      <g key={h} {...common} aria-label={label}>
        {off ? (
          <circle cx={f(x)} cy={f(y)} r={f(r)} fill={C.panel} stroke={C.soft} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.9} />
        ) : isLit ? (
          <g className="plate-light">
            {isLitMajor ? <circle cx={f(x)} cy={f(y)} r={f(r + 2.75 + (isLitMinor ? 4 : 0))} fill="none" stroke={C.navy} strokeWidth={1.5} /> : null}
            <circle cx={f(x)} cy={f(y)} r={f(r)} fill={face} />
            <TileSprite x={x} y={y} r={r} white={white || model.night} />
            <circle cx={f(x)} cy={f(y)} r={f(r)} fill="none" stroke={isLitMajor ? C.gold : C.small} strokeWidth={4} pointerEvents="none" />
            {isLitMajor && isLitMinor ? <circle cx={f(x)} cy={f(y)} r={f(r + 4)} fill="none" stroke={C.small} strokeWidth={3} /> : null}
          </g>
        ) : (
          <>
            <circle cx={f(x)} cy={f(y)} r={f(r)} fill={face} stroke={C.ink} strokeWidth={1.5} />
            <TileSprite x={x} y={y} r={r} white={white} />
          </>
        )}
        {off ? null : <PlateNames names={names} x={x} y={y} ink={ink} m={m} />}
        {selRing}
        {isOk ? <circle cx={f(x)} cy={f(y)} r={f(r + 1)} fill="none" stroke={C.ok} strokeWidth={4} /> : null}
        {isBad ? <circle cx={f(x)} cy={f(y)} r={f(r + 1)} fill="none" stroke={C.bad} strokeWidth={4} /> : null}
        {isOk ? <Badge x={hasNumber ? lower[0] : shoulder[0]} y={hasNumber ? lower[1] : shoulder[1]} r={br} fill={C.ok} kind="ok" /> : null}
        {isBad && !isOk ? <Badge x={shoulder[0]} y={shoulder[1]} r={br} fill={C.bad} kind="bad" /> : null}
        {seqNo > 0 ? (
          <Badge x={shoulder[0]} y={shoulder[1]} r={br} fill={C.navy} text={String(seqNo)} />
        ) : orderNo && !isOk ? (
          <Badge x={shoulder[0]} y={shoulder[1]} r={br} fill={C.gold} text={String(orderNo)} textFill={C.ink} />
        ) : null}
        {chainNo ? <Badge x={shoulder[0]} y={shoulder[1]} r={br} fill={C.navy} text={String(chainNo)} /> : null}
      </g>
    );
  });

  // ── 쟁반 ──
  const tray = model.tray;
  const left = tray.map((_, i) => i).filter((i) => !Object.values(placed).includes(i));
  const rt = Math.min(r, (Rh - 4.3) / 2.155);
  const trayPos: [number, number][] = [];
  if (tray.length === 2) trayPos.push([cx - rt - 3, cy], [cx + rt + 3, cy]);
  else {
    const rho = (2 * rt + 4) / Math.sqrt(3);
    for (let j = 0; j < tray.length; j++) {
      const an = ((-90 + (j * 360) / tray.length) * Math.PI) / 180;
      trayPos.push([cx + rho * Math.cos(an), cy + rho * Math.sin(an)]);
    }
  }

  return (
    <svg
      className={"board" + (live ? " live" : "") + (className ? " " + className : "")}
      viewBox={`0 0 ${B} ${B}`}
      width={B}
      height={B}
      xmlns="http://www.w3.org/2000/svg"
      role="group"
      aria-label="시계판"
    >
      <circle cx={cx} cy={cy} r={f(B / 2 - 1)} fill={C.panel} stroke="rgba(38,40,59,.16)" strokeWidth={2} />
      <Sprite name="dial_surface" x={1} y={1} width={B - 2} height={B - 2} />

      {model.fanStart !== null ? (
        <RotGroup hour={model.fanStart} cx={cx} cy={cy} label={`부채 ${htxt(model.fanStart)}부터 ${htxt(model.fanStart + 6)}까지`} popIn={appear} reduce={reduceMotion}>
          <FanShape m={m} />
        </RotGroup>
      ) : null}

      {numerals}

      {model.arrow ? <DirectionArrow m={m} from={model.arrow[0]} to={model.arrow[1]} /> : null}

      {plates}
      {smallPlate}
      {secondName}

      {model.small !== null ? (
        <RotGroup hour={model.small} cx={cx} cy={cy} label={model.smallAria} popIn={appear} reduce={reduceMotion}>
          <MinorHand cx={cx} cy={cy} tip={smallTip} ring={ring} accent={model.accentMinor} />
          {props.showLala ? (
            <g transform={`translate(${f(cx - ring)} ${f(smallTip - ring)})`} pointerEvents="none">
              <g className="rot" style={{ transformOrigin: `${ring}px ${ring}px`, transform: "rotate(var(--upright))", transition: reduceMotion ? "none" : undefined }}>
                <Lala size={ring * 2} />
              </g>
            </g>
          ) : null}
        </RotGroup>
      ) : null}
      {model.hand !== null ? (
        <RotGroup hour={model.hand} cx={cx} cy={cy} label={model.handAria} popIn={appear} reduce={reduceMotion}>
          <MajorHand m={m} />
        </RotGroup>
      ) : null}

      <CenterLabel m={m} model={model} koNames={koNames} />

      {tray.length > 0 ? (
        <g>
          <circle className="trayc" cx={f(cx)} cy={f(cy)} r={f(Rh)} fill="rgba(46,63,127,.07)" stroke="rgba(46,63,127,.35)" strokeWidth={1.5} strokeDasharray="2 4" pointerEvents="none" />
          {left.map((i) => {
            const tp = tray[i];
            const p = trayPos[i];
            const white = isWhiteKey(tp.h);
            const ink = white ? C.ink : C.panel;
            const fs2 = Math.max(11, 0.62 * rt);
            const two = tp.names.length > 1 && rt >= 22;
            return (
              <g
                key={i}
                className="tp"
                data-i={i}
                {...(live ? { role: "button", tabIndex: 0, onClick: () => onTray?.(i), onKeyDown: keyHandler(() => onTray?.(i)) } : {})}
                aria-label={`떨어진 숫자판 ${tp.names[0]}`}
              >
                <circle cx={f(p[0])} cy={f(p[1])} r={f(rt)} fill={white ? C.white : C.ink} stroke={C.ink} strokeWidth={1.5} />
                <TileSprite x={p[0]} y={p[1]} r={rt} white={white} />
                <text className="nm" x={f(p[0])} y={f(p[1] - (two ? 0.18 * rt : 0))} fontSize={f(fs2)} fill={ink} textAnchor="middle" dy=".36em">
                  {tp.names[0]}
                </text>
                {two ? (
                  <text className="nm" x={f(p[0])} y={f(p[1] + 0.55 * rt)} fontSize={f(fs2 * 0.6)} fill={ink} textAnchor="middle" dy=".3em" opacity={0.85}>
                    {tp.names[1]}
                  </text>
                ) : null}
                {marks.traySel === i ? <circle cx={f(p[0])} cy={f(p[1])} r={f(rt + 1)} fill="none" stroke={C.navy} strokeWidth={3} /> : null}
              </g>
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}
