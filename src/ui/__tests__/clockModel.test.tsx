// 16개 판의 모든 문제를 판정 전·후의 시계판으로 그려 본다. 그림이 깨지거나(NaN·undefined) 칸 수가 어긋나면 알려 준다.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeSheet, STAGES } from "@/engine";
import { ClockBoard } from "@/ui/ClockBoard";
import { labelSecond, majorModel, postModel, preModel } from "@/ui/clockModel";
import { boardOf, chainLength, startStageRun } from "@/game/run";
import { Odo } from "@/ui/Odo";
import { KeyboardStrip } from "@/ui/KeyboardStrip";
import { Staff } from "@/ui/Staff";

const SIZES = [236, 300, 360, 420];

describe("바늘과 진행을 읽는 법", () => {
  it("자정은 두 바늘 모두 12시로 읽고, 단조 문제는 풀이 때만 장조와 단조를 함께 밝힌다", () => {
    expect(majorModel(0).handAria).toBe("큰 바늘 12시, C장조");
    expect(majorModel(-3).smallAria).toBe("작은 바늘 12시, C단조");
    const q = makeSheet("3-2", 0).questions[3];
    expect(preModel(q, undefined, false)?.smallAria).toBeNull();
    const post = postModel(q, undefined)!;
    expect(post.handAria).toBe("큰 바늘 4시, E장조");
    expect(post.smallAria).toBe("작은 바늘 7시, C♯단조");
    expect(post.accentMinor).toBe(true);
  });

  it("장조의 답을 공개할 때 나란한 단조도 보여 준다", () => {
    const q = makeSheet("2-1", 0).questions[0];
    const post = postModel(q, undefined)!;
    expect(post.handAria).toBe("큰 바늘 1시, G장조");
    expect(post.smallAria).toBe("작은 바늘 4시, E단조");
    expect(post.accentMinor).toBe(false);
  });

  it("D장조의 V7을 풀이할 때 A7과 D가 울리는 차례대로만 불이 켜진다", () => {
    const run = startStageRun("5-1", 0);
    const judged = { ...run, index: 2, q: { ...run.q, outcome: "first" as const } };
    expect(chainLength(judged)).toBe(2);
    expect(boardOf(judged, 0).model?.litMajor).toEqual([]);
    expect(boardOf(judged, 1).model?.litMajor).toEqual([3]);
    expect(boardOf(judged, 2).model?.litMajor).toEqual([3, 2]);
    expect(boardOf(judged, 2).model?.correct).toEqual([3]);
    // 이미 두 화음 중 하나를 제시한 진행도 소리가 시작되기 전에는 불을 거둔다.
    expect(boardOf({ ...judged, index: 5 }, 0).model?.litMajor).toEqual([]);
  });
});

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
