// 부엉이 라라 (48px): 만나기 3에서 작은 바늘을 알려 준다. 몸은 작은 바늘과 같은 보랏빛이다.
import { COLORS as C } from "./geometry";

export function Lala({ size = 48 }: { size?: number }) {
  return (
    <svg className="odo lala" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path d="M11 7l6 8M37 7l-6 8" stroke={C.small} strokeWidth={4.2} strokeLinecap="round" />
      <ellipse cx={24} cy={28} rx={18} ry={17} fill={C.small} />
      <ellipse cx={24} cy={34} rx={11.5} ry={9.5} fill={C.panel} />
      <path d="M18.5 36.5q5.5 3.2 11 0M19.5 40q4.5 2.2 9 0" fill="none" stroke={C.small} strokeWidth={1.3} strokeLinecap="round" opacity={0.5} />
      <circle cx={17} cy={23.5} r={6.6} fill="#fff" stroke={C.gold} strokeWidth={2} />
      <circle cx={31} cy={23.5} r={6.6} fill="#fff" stroke={C.gold} strokeWidth={2} />
      <circle cx={17.8} cy={24.2} r={3} fill={C.ink} />
      <circle cx={30.2} cy={24.2} r={3} fill={C.ink} />
      <path d="M21.2 29h5.6l-2.8 5z" fill={C.gold} stroke={C.ink} strokeWidth={1} strokeLinejoin="round" />
    </svg>
  );
}
