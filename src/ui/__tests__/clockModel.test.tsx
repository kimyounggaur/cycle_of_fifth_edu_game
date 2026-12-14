// 16개 판의 모든 문제를 판정 전·후의 시계판으로 그려 본다. 그림이 깨지거나(NaN·undefined) 칸 수가 어긋나면 알려 준다.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeSheet, STAGES } from "@/engine";
import { ClockBoard } from "@/ui/ClockBoard";
import { labelSecond, postModel, preModel } from "@/ui/clockModel";
import { Odo } from "@/ui/Odo";
import { KeyboardStrip } from "@/ui/KeyboardStrip";
import { Staff } from "@/ui/Staff";

const SIZES = [236, 300, 360, 420];

function checkMarkup(html: string, where: string) {
  expect(html, where).not.toMatch(/NaN|undefined|Infinity/);
  expect((html.match(/class="pl"/g) ?? []).length, `${where}: 숫자판 칸 수`).toBe(12);
}

describe("시계판 모델: 모든 문제를 그린다", () => {
  for (const st of STAGES) {
    it(`${st.id}: 6회차 문제지의 판정 전·후·등불`, () => {
      let boards = 0;
      let words = 0;
      for (let round = 1; round <= 6; round++) {
        const sheet = makeSheet(st.id, round);
        sheet.questions.forEach((q, i) => {
          const where = `${st.id} 회차 ${round} 문제 ${i + 1} (${q.type})`;
          const size = SIZES[(round + i) % SIZES.length];
          for (const lantern of [false, true]) {
            const pre = preModel(q, STAGES.find((s) => s.id === st.id)!.slots[i], lantern);
            if (pre === null) {
              expect(q.type, where).toBe("Q-05");
              words++;
              continue;
            }
            checkMarkup(renderToStaticMarkup(<ClockBoard size={size} model={pre} live />), `${where} 판정 전`);
            boards++;
          }
          const post = postModel(q, STAGES.find((s) => s.id === st.id)!.slots[i]);
          if (post === null) return;
          checkMarkup(renderToStaticMarkup(<ClockBoard size={size} model={post} koNames={round % 2 === 0} />), `${where} 판정 뒤`);
          // 길 따라 불 켜기: 한 칸씩 늘려 가며 그린다
          for (let k = 0; k <= 5; k++) {
            const step = postModel(q, STAGES.find((s) => s.id === st.id)!.slots[i], k);
            if (step) checkMarkup(renderToStaticMarkup(<ClockBoard size={size} model={step} />), `${where} 길 ${k}`);
          }
          boards++;
        });
      }
      expect(boards + words).toBeGreaterThan(0);
    });
  }
});

describe("가운데 이름표의 둘째 줄", () => {
  it("한글 조 이름을 끄면 조표만 적는다", () => {
    expect(labelSecond(["G장조", "사장조 · ♯ 1개"], true)).toBe("사장조 · ♯ 1개");
    expect(labelSecond(["G장조", "사장조 · ♯ 1개"], false)).toBe("♯ 1개");
    expect(labelSecond(["C장조", "다장조 · 조표 없음"], false)).toBe("조표 없음");
  });
  it("나란한 짝을 함께 보여 주는 이름표의 라틴 글자 이름은 지우지 않는다", () => {
    expect(labelSecond(["G장조", "E단조 · ♯ 1개"], false)).toBe("E단조 · ♯ 1개");
  });
});

describe("보조 그림", () => {
  it("오선: 조표 −7…7을 그린다", () => {
    for (let s = -7; s <= 7; s++) {
      for (const h of [40, 34]) {
        const html = renderToStaticMarkup(<Staff sig={s} height={h} />);
        expect(html).not.toMatch(/NaN|undefined/);
        expect((html.match(/class="acc"/g) ?? []).length).toBe(Math.abs(s));
      }
    }
  });
  it("건반 띠: 흰건반 12개, 검은건반 8개, 불은 한 개", () => {
    for (let k = 0; k < 20; k++) {
      const html = renderToStaticMarkup(<KeyboardStrip lit={k} height={40} width={300} />);
      expect((html.match(/<rect/g) ?? []).length).toBe(20);
      expect((html.match(/fill="#f2c14e"/gi) ?? []).length).toBe(1);
    }
  });
  it("오도", () => {
    expect(renderToStaticMarkup(<Odo />)).toContain("<svg");
  });
});
