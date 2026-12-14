// 건반 띠 (설계서 10-5): 흰건반 12개(F부터 한 옥타브 반 위의 C까지)와 그 사이의 검은건반.
// 출발 음의 건반에 불을 켠다. 도착 음에는 아무 표시도 하지 않는다. 세는 것은 아이의 몫이다.
// 만나기 1은 C에서 G까지 한 칸씩 켜 보이므로 여러 건반을 한꺼번에 켤 수도 있다.
import { COLORS as C, round2 as f } from "./geometry";

/** F를 0으로 한 반음 번호 */
const WHITE = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19];
const BLACK = [1, 3, 5, 8, 10, 13, 15, 17];

export function KeyboardStrip({ lit, height, width }: { lit: number | readonly number[]; height: number; width: number }) {
  const kw = width / 12;
  const on = (sm: number): boolean => (typeof lit === "number" ? sm === lit : lit.includes(sm));
  return (
    <svg className="ruler" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="건반">
      {WHITE.map((sm, i) => (
        <rect key={sm} x={f(i * kw + 0.5)} y={0.5} width={f(kw - 1)} height={height - 1} rx={2.5} fill={on(sm) ? C.gold : C.white} stroke={C.ink} strokeWidth={1} />
      ))}
      {BLACK.map((sm) => {
        let j = 0;
        while (!(WHITE[j] < sm && sm < WHITE[j + 1])) j++;
        const bw = kw * 0.58;
        return <rect key={sm} x={f((j + 1) * kw - bw / 2)} y={0.5} width={f(bw)} height={f(height * 0.62)} rx={2} fill={on(sm) ? C.gold : C.ink} stroke={C.ink} strokeWidth={1} />;
      })}
    </svg>
  );
}
