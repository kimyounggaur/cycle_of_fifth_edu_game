// 부엉이 라라. 작은 바늘에 붙는 경우에도 SVG의 좌표계를 그대로 쓴다.
import { PropIcon } from "./icons";

export function Lala({ size = 48 }: { size?: number }) {
  return <PropIcon name="lala" size={size} className="odo lala" />;
}
