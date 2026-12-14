// 뻐꾸기 오도. 원본 3D 모델을 렌더링한 투명 그림.
import { PropIcon } from "./icons";

export function Odo({ size = 48 }: { size?: number }) {
  return <PropIcon name="odo" size={size} className="odo" />;
}
