// 오선의 조표 (설계서 10-4): 높은음자리표와 조표만 그린다(음표 없음).
// 줄 사이는 6px(작게 5px), 전체 높이 40px(작게 34px). 자리 번호는 첫째 줄이 0이고 줄과 칸을 번갈아 하나씩 올라간다.
import { SHARP_ORDER, FLAT_ORDER } from "@/engine";
import { COLORS as C, round2 as f } from "./geometry";

const SHARP_POS = [8, 5, 9, 6, 3, 7, 4];
const FLAT_POS = [4, 7, 3, 6, 2, 5, 1];

/** 오선 조표 그림의 폭 */
export function staffWidth(sig: number, height: number): number {
  const g = height >= 40 ? 6 : 5;
  const x0 = 6.2 * g + 4;
  return Math.round(x0 + Math.max(Math.abs(sig), 1) * 1.95 * g + 10);
}

/** 조표 글자 줄을 덧붙일 때 늘어나는 높이 */
const LETTER_ROW = 18;

/**
 * sig: 조표의 수. 양수는 샵, 음수는 플랫.
 * scale: 그림 전체를 키우는 배수(만나기 2의 큰 오선). letters: 붙은 변화표 아래에 음 이름을 적는다(만나기 2).
 * reserve: 변화표가 늘어도 그림의 폭이 이 개수만큼은 처음부터 잡혀 있게 한다(그림이 옆으로 밀리지 않게).
 */
export function Staff({ sig, height, scale = 1, letters = false, reserve = 0 }: { sig: number; height: number; scale?: number; letters?: boolean; reserve?: number }) {
  const g = height >= 40 ? 6 : 5;
  const yb = 4.5 * g + 4;
  const n = Math.abs(sig);
  const step = 1.95 * g;
  const x0 = 6.2 * g + 4;
  const w = staffWidth(Math.max(Math.abs(sig), reserve), height);
  const pos = sig > 0 ? SHARP_POS : FLAT_POS;
  const mark = sig > 0 ? "♯" : "♭";
  const extra = letters ? LETTER_ROW : 0;
  const order = sig > 0 ? SHARP_ORDER : FLAT_ORDER;
  return (
    <svg className="staff" viewBox={`0 0 ${w} ${height + extra}`} width={f(w * scale)} height={f((height + extra) * scale)} role="img" aria-label={sig === 0 ? "오선, 조표 없음" : `오선, ${sig > 0 ? "♯" : "♭"} ${n}개`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={1} x2={w - 1} y1={f(yb - i * g)} y2={f(yb - i * g)} stroke={C.ink} strokeWidth={1} />
      ))}
      <line x1={w - 1} x2={w - 1} y1={f(yb)} y2={f(yb - 4 * g)} stroke={C.ink} strokeWidth={1.4} />
      <text className="clef" x={3} y={f(yb + 0.15 * g)} fontSize={f(6.6 * g)} fill={C.ink}>
        𝄞
      </text>
      {Array.from({ length: n }, (_, i) => (
        <text key={i} className="acc" x={f(x0 + i * step)} y={f(yb - (pos[i] * g) / 2 + (sig > 0 ? 0.62 * g : 0.5 * g))} fontSize={f(3.4 * g)} fill={C.ink} textAnchor="middle">
          {mark}
        </text>
      ))}
      {letters
        ? Array.from({ length: n }, (_, i) => (
            <text key={`l${i}`} className="ltr" x={f(x0 + i * step)} y={f(height + 13)} fontSize={12} fill={C.soft} textAnchor="middle">
              {order[i]}
            </text>
          ))
        : null}
    </svg>
  );
}
