import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ModelCanvas from "../ModelCanvas";
import { ModelInspect } from "../ModelInspect";

describe("3D 모형 보기 접근성 및 구조", () => {
  it("ModelCanvas는 role=img 컨테이너와 role=status 안내를 중첩하지 않고 형제로 분리한다", () => {
    const html = renderToStaticMarkup(
      <ModelCanvas url="/assets/odo3d/models/01_clocktower.glb" poster="/assets/odo3d/01_clocktower.webp" name="오도의 시계탑" />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="오도의 시계탑 입체 모형"');
    expect(html).toContain('role="status"');
    const imgIdx = html.indexOf('role="img"');
    const statusIdx = html.indexOf('role="status"');
    expect(imgIdx).toBeGreaterThan(-1);
    expect(statusIdx).toBeGreaterThan(imgIdx);
    // role="img" 래퍼(div.stage)가 닫힌 뒤에 role="status"가 나온다.
    expect(html.slice(imgIdx, statusIdx)).toContain("</div>");
  });

  it("ModelInspect는 트리거 버튼과 연결된 dialog 마크업을 렌더링한다", () => {
    const html = renderToStaticMarkup(<ModelInspect model="tower" />);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-label="오도의 시계탑 3D 보기"');
    const idMatch = html.match(/aria-labelledby="([^"]+)"/);
    expect(idMatch).not.toBeNull();
    expect(html).toContain(`id="${idMatch![1]}"`);
  });
});
