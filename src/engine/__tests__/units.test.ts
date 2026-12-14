import { describe, expect, it } from "vitest";
import { canon, fan, hour, htxt, koKey, maj, mnr, name, pc, plate, seventh, sig, triad, variantName } from "@/engine/music";
import { batchim, fmt, josa } from "@/engine/josa";

describe("음 이름과 자리 (8-1)", () => {
  it("5도 줄 번호에서 이름", () => {
    const names = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 12].map(name);
    expect(names).toEqual(["C♭", "G♭", "D♭", "A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯", "G♯", "B♯"]);
  });
  it("자리는 12로 나눈 나머지(음수도 0 이상)", () => {
    expect([-7, -1, 0, 6, 12, 13].map(hour)).toEqual([5, 11, 0, 6, 0, 1]);
    expect([0, 1, 6, 12].map(htxt)).toEqual(["12시", "1시", "6시", "12시"]);
  });
  it("자리의 기본 이름: 6시는 F♯, 7~11시는 플랫 쪽", () => {
    expect(Array.from({ length: 12 }, (_, h) => plate(h))).toEqual(["C", "G", "D", "A", "E", "B", "F♯", "D♭", "A♭", "E♭", "B♭", "F"]);
    expect(canon(7)).toBe(-5);
  });
  it("건반의 음높이", () => {
    expect([0, 1, 6, -1, -2, 7].map(pc)).toEqual([0, 7, 6, 5, 10, 1]);
  });
  it("조표와 장조·단조 이름", () => {
    expect([0, 1, -1, 7, -7].map(sig)).toEqual(["조표 없음", "♯ 1개", "♭ 1개", "♯ 7개", "♭ 7개"]);
    expect(maj(-3)).toBe("E♭장조");
    expect(mnr(3 + 3)).toBe("F♯단조"); // 나란한조: A장조(3)의 단조는 F♯
    expect(koKey(-3)).toBe("내림마장조");
    expect(koKey(6, true)).toBe("올림바단조");
  });
  it("부채와 화음", () => {
    expect(fan(0)).toEqual([-1, 0, 1, 2, 3, 4, 5]);
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => triad(0, i))).toEqual(["F", "C", "G", "Dm", "Am", "Em", "Bdim"]);
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => seventh(0, i))).toEqual(["FM7", "CM7", "G7", "Dm7", "Am7", "Em7", "Bm7(♭5)"]);
  });
  it("같은 글자의 반음 다른 이름(variantName, 5도 문제의 오답 보기)", () => {
    // 제자리 음은 C·F면 ♯, 나머지는 ♭이 붙고, 올림·내림 음은 변화표 하나가 떨어진다
    expect([0, -1, 2, 5, 6, -5, -3, 8].map(variantName)).toEqual(["C♯", "F♯", "D♭", "B♭", "F", "D", "E", "G"]);
  });
});

describe("조사 (12-1)", () => {
  it("끝소리에 따라", () => {
    expect(["C", "G", "E"].map((x) => josa(x, "은/는"))).toEqual(["C는", "G는", "E는"]);
    expect(["F♯", "C♯"].map((x) => josa(x, "은/는"))).toEqual(["F♯은", "C♯은"]);
    expect(["B♭", "E♭"].map((x) => josa(x, "과/와"))).toEqual(["B♭과", "E♭과"]);
    expect(["G7", "Dm7"].map((x) => josa(x, "과/와"))).toEqual(["G7과", "Dm7과"]);
    expect(["Dm", "Bdim", "Bm7(♭5)"].map((x) => josa(x, "은/는"))).toEqual(["Dm는", "Bdim는", "Bm7(♭5)는"]);
    expect(["장조", "단3화음"].map((x) => josa(x, "은/는"))).toEqual(["장조는", "단3화음은"]);
  });
  it("으로/로는 ㄹ 받침 뒤에서 로", () => {
    expect(["F♯", "B♭", "G7", "달", "D"].map((x) => josa(x, "으로/로"))).toEqual(["F♯으로", "B♭으로", "G7으로", "달로", "D로"]);
    expect(batchim("8")).toBe(true);
    expect(batchim("2")).toBe(false);
  });
  it("틀 채우기", () => {
    expect(fmt("{X|은/는} 몇 시 자리일까요?", { X: "B♭" })).toBe("B♭은 몇 시 자리일까요?");
    expect(() => fmt("{X}", {})).toThrow();
  });
});
