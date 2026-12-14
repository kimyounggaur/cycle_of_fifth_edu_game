// 9단계: 색과 대비 (설계서 10-6, 15-1) — 설계서 표의 색이 코드(COLORS, CSS 변수)와 같고, 대비 표의 값이 계산식과 맞고 기준을 넘는지
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COLORS } from "../geometry";

const DOC = fs.readFileSync(path.resolve(import.meta.dirname, "../../../docs/오도의시계탑_상세설계서_v1.0.md"), "utf8");
const CSS = fs.readFileSync(path.resolve(import.meta.dirname, "../../app/globals.css"), "utf8");

/** 표의 줄을 칸으로 쪼갠다 */
const cells = (line: string): string[] => line.split("|").map((s) => s.trim()).filter((s) => s !== "");

const named = new Map<string, string>();
const ratios: { fg: string; bg: string; ratio: number; need: number }[] = [];
{
  const lines = DOC.split("\n");
  const a = lines.findIndex((l) => l.startsWith("### 10-6. 색"));
  const b = lines.findIndex((l, i) => i > a && l.startsWith("색 대비(WCAG 계산식)"));
  for (const l of lines.slice(a, b)) {
    const c = cells(l);
    if (c.length >= 2 && /^#[0-9A-Fa-f]{6}$/.test(c[1])) named.set(c[0], c[1].toUpperCase());
  }
  for (const l of lines.slice(b)) {
    if (!l.startsWith("|")) {
      if (ratios.length > 0) break;
      continue;
    }
    const c = cells(l);
    if (c.length >= 4 && /^\d+(\.\d+)?$/.test(c[2])) ratios.push({ fg: c[0], bg: c[1], ratio: Number(c[2]), need: Number(/(\d+(?:\.\d+)?) 이상/.exec(c[3])?.[1] ?? 0) });
  }
}

const lin = (v: number): number => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("색 표 (10-6)", () => {
  it("설계서 표에서 열다섯 색을 읽었다", () => {
    expect(named.size).toBe(15);
  });

  it("코드의 COLORS가 표와 같다", () => {
    const map: Record<string, keyof typeof COLORS> = {
      바탕: "bg", 판: "panel", 글자: "ink", "탑 남색": "navy", "종 금빛": "gold", 부채: "fan", "부채 테두리": "fanLine", "흰 숫자판": "white",
      "작은 바늘": "small", 맞음: "ok", 틀림: "bad", "꺼진 단추": "offBtn", "꺼진 글자": "offText", "흐린 글자": "soft",
    };
    for (const [name, key] of Object.entries(map)) expect(COLORS[key].toUpperCase(), name).toBe(named.get(name));
    expect(named.get("검은 숫자판")).toBe(COLORS.ink.toUpperCase());
  });

  it("CSS 변수가 표와 같다", () => {
    const vars: Record<string, string> = {
      "--bg": "바탕", "--panel": "판", "--ink": "글자", "--navy": "탑 남색", "--gold": "종 금빛", "--fan": "부채", "--fan-line": "부채 테두리", "--white": "흰 숫자판",
      "--small": "작은 바늘", "--ok": "맞음", "--bad": "틀림", "--off-btn": "꺼진 단추", "--off-text": "꺼진 글자", "--soft": "흐린 글자",
    };
    for (const [v, name] of Object.entries(vars)) {
      const m = new RegExp(`${v}:\\s*(#[0-9a-fA-F]{6})`).exec(CSS);
      expect(m, v).not.toBeNull();
      expect(m![1].toUpperCase(), `${v} (${name})`).toBe(named.get(name));
    }
  });
});

describe("색 대비 표 (10-6)", () => {
  it("스물한 줄을 읽었다", () => {
    expect(ratios.length).toBe(21);
  });
  for (const r of ratios) {
    it(`${r.fg} / ${r.bg}: 표의 ${r.ratio}가 계산식과 같고 기준 ${r.need} 이상이다`, () => {
      const fg = named.get(r.fg);
      const bg = named.get(r.bg);
      expect(fg, r.fg).toBeDefined();
      expect(bg, r.bg).toBeDefined();
      const got = contrast(fg!, bg!);
      expect(Math.abs(got - r.ratio), `계산 ${got.toFixed(3)}`).toBeLessThan(0.006);
      expect(got).toBeGreaterThanOrEqual(r.need);
    });
  }
  it("기준이 4.5 아래인 쌍은 도형·꺼진 단추·꾸밈뿐이다(글자는 모두 4.5 이상)", () => {
    const low = ratios.filter((r) => r.need < 4.5).map((r) => `${r.fg}/${r.bg}`);
    expect(low).toEqual(["부채 테두리/부채", "꺼진 글자/꺼진 단추", "종 금빛/판", "종 금빛/탑 남색"]);
  });
});
