// 뻐꾸기 오도 (48px). 처음부터 안내 칸에 나온다.
import { COLORS as C } from "./geometry";

export function Odo({ size = 48 }: { size?: number }) {
  return (
    <svg className="odo" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path d="M14 11l3 6M24 7v7M34 11l-3 6" stroke={C.gold} strokeWidth={3.2} strokeLinecap="round" />
      <circle cx={24} cy={27} r={18} fill={C.navy} />
      <ellipse cx={24} cy={32} rx={12} ry={10} fill={C.panel} />
      <circle cx={17.5} cy={24} r={5.4} fill="#fff" />
      <circle cx={30.5} cy={24} r={5.4} fill="#fff" />
      <circle cx={18.4} cy={24.6} r={2.5} fill={C.ink} />
      <circle cx={29.6} cy={24.6} r={2.5} fill={C.ink} />
      <path d="M20 29.5h8l-4 6.2z" fill={C.gold} stroke={C.ink} strokeWidth={1} strokeLinejoin="round" />
    </svg>
  );
}
