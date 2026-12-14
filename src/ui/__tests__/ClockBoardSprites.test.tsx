import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClockBoard } from "../ClockBoard";
import { emptyModel, majorModel } from "../clockModel";

const file = (name: string) => `/assets/odo3d/sprites/${name}.webp`;
const ivory = "/assets/odo3d/08_ivory_note_tile.webp";
const ebony = "/assets/odo3d/09_ebony_note_tile.webp";
function rendered(model = majorModel(0), props: Partial<Parameters<typeof ClockBoard>[0]> = {}) {
  return renderToStaticMarkup(<ClockBoard model={model} size={320} live {...props} />);
}

describe("3D 시계판 렌더와 학습 입력", () => {
  it("열두 숫자판과 장조·단조 바늘·부채를 독립 렌더로 그리고 레이블은 동적으로 유지한다", () => {
    const html = rendered();
    expect(html.match(/data-h="/g)).toHaveLength(12);
    expect(html.match(/role="button"/g)).toHaveLength(12);
    expect(html).toContain(file("dial_surface"));
    expect(html).toContain(ivory);
    expect(html).toContain(ebony);
    expect(html).toContain(file("major_hand_pivot"));
    expect(html).toContain(file("minor_hand_pivot"));
    expect(html).toContain(file("fan_arc_pivot"));
    expect(html).toContain("큰 바늘 12시, C장조");
    expect(html).toContain("작은 바늘 3시, A단조");
    expect(html).not.toMatch(/<image[^>]*pointer-events="(auto|all|visiblePainted)"/);
  });

  it("빈 판과 밤 문제의 이름·정답을 질감 파일에서 누설하지 않는다", () => {
    const model = emptyModel();
    model.night = true;
    const blank = rendered(model);
    expect(blank).not.toContain(ivory);
    expect(blank).not.toContain(ebony);
    expect(blank).not.toContain(file("fan_arc_pivot"));
    expect(blank).not.toContain(file("major_hand_pivot"));

    model.ask = [4];
    model.gone = [7];
    const question = rendered(model);
    expect(question.match(/08_ivory_note_tile.webp/g)).toHaveLength(1);
    expect(question).not.toContain(ebony);
    expect(question).toContain("4시, 물음표");
    expect(question).toContain("7시, 빈자리");
  });

  it("검은 숫자판을 밤에서 불 밝힐 때 흰 질감과 검은 글자를 함께 사용한다", () => {
    const model = emptyModel();
    model.night = true;
    model.names[7] = ["D♭"];
    model.litMajor = [7];
    const html = rendered(model);
    expect(html).toContain(ivory);
    expect(html).not.toContain(ebony);
    expect(html).toContain("7시, D♭");
    expect(html).toContain('fill="#26283B"');
  });

  it("쟁반의 질감은 실제 음과 함께 이동하며 자리·쟁반의 조작 의미는 유지된다", () => {
    const model = emptyModel();
    model.gone = [0, 6];
    model.tray = [{ h: 0, names: ["C"] }, { h: 6, names: ["F♯", "G♭"] }];
    const html = rendered(model, { marks: { placed: { 6: 1 }, traySel: 0 } });
    expect(html).toContain(ebony);
    expect(html).toContain(ivory);
    expect(html).toContain('data-i="0"');
    expect(html).not.toContain('data-i="1"');
    expect(html).toContain("떨어진 숫자판 C");
    expect(html).toContain("6시, F♯ 또는 G♭");
  });
});
