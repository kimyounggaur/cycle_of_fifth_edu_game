// 여섯 화면 크기에서 치수가 설계서 9-3의 표와 같은지 본다. 표는 설계서 본문에서 그대로 읽어 온다(복사해 두지 않는다).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { boardSide, metrics, screenLayout, wordsHeight } from "@/ui/geometry";

const doc = readFileSync(path.resolve(__dirname, "../../../docs/오도의시계탑_상세설계서_v1.0.md"), "utf-8");

interface Row {
  w: number;
  h: number;
  compact: boolean;
  fixed: number;
  boardA: number;
  plateA: number;
  nameA: number;
  centerA: number;
  boardD: number;
  plateD: number;
  nameD: number;
  heightC: number;
}

function table(): Row[] {
  const rows: Row[] = [];
  for (const line of doc.split("\n")) {
    const m = /^\| (\d+)×(\d+) \| (작게|보통) \|/.exec(line);
    if (!m) continue;
    const c = line.split("|").map((s) => s.trim()).filter(Boolean);
    rows.push({
      w: Number(m[1]),
      h: Number(m[2]),
      compact: m[3] === "작게",
      fixed: Number(c[2]),
      boardA: Number(c[3]),
      plateA: Number(c[4]),
      nameA: Number(c[5]),
      centerA: Number(c[6]),
      boardD: Number(c[7]),
      plateD: Number(c[8]),
      nameD: Number(c[9]),
      heightC: Number(c[10]),
    });
  }
  return rows;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

describe("화면 크기마다의 치수 (9-3)", () => {
  const rows = table();
  it("표에서 여섯 줄을 읽었다", () => {
    expect(rows.map((r) => `${r.w}×${r.h}`)).toEqual(["320×568", "360×560", "360×640", "375×553", "390×664", "412×915"]);
  });
  for (const row of table()) {
    it(`${row.w}×${row.h}`, () => {
      const s = screenLayout(row.w, row.h);
      expect(s.compact).toBe(row.compact);
      expect(s.fixed).toBe(row.fixed);
      const a = boardSide("board", s);
      const ma = metrics(a);
      expect(r1(a)).toBe(row.boardA);
      expect(r1(2 * ma.r)).toBe(row.plateA);
      expect(r1(ma.nameFont)).toBe(row.nameA);
      expect(r1(ma.Rh)).toBe(row.centerA);
      const d = boardSide("options", s);
      const md = metrics(d);
      expect(r1(d)).toBe(row.boardD);
      expect(r1(2 * md.r)).toBe(row.plateD);
      expect(r1(md.nameFont)).toBe(row.nameD);
      expect(wordsHeight(s)).toBe(row.heightC);
      // 배치 가의 숫자판은 손가락으로 누르는 칸이라 44px 이상이어야 한다 (15-1)
      expect(2 * ma.r).toBeGreaterThanOrEqual(44);
    });
  }
});

describe("시계판의 치수 (10-1)", () => {
  it("숫자판 반지름은 30을 넘지 않고 이웃한 숫자판 사이 틈이 6px이다", () => {
    for (const B of [187, 202, 250, 302, 338, 396, 420]) {
      const m = metrics(B);
      expect(m.r).toBeLessThanOrEqual(30);
      if (m.r < 30) {
        const gap = 2 * m.Rc * Math.sin(Math.PI / 12) - 2 * m.r;
        expect(Math.abs(gap - 6)).toBeLessThan(0.01);
      }
      expect(m.Rc + m.r + 4).toBeCloseTo(B / 2, 6);
    }
  });
});
