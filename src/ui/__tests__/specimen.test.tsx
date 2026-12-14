// 견본 화면의 확인(설계서 16장 2단계): 열두 장조(쌍둥이 자리까지 열다섯)의 부채와 이름이 §2-2·§2-3의 표와 같다.
// 기대값은 엔진을 쓰지 않고 (1) 설계서 표에서 읽은 글자, (2) 음악 이론의 철자 규칙(으뜸음 글자에서 일곱 글자를 차례로)으로 따로 만든다.
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { hour, keyLabel, koKey, maj, mnr, name, sig } from "@/engine";
import { ClockBoard } from "@/ui/ClockBoard";
import { majorModel, SPECIMEN_KEYS } from "@/ui/Specimen";

const DOC = fs.readFileSync(path.resolve(import.meta.dirname, "../../../docs/오도의시계탑_상세설계서_v1.0.md"), "utf8");

interface Row {
  clockHour: number;
  tonic: string;
  major: string;
  majorKo: string;
  sig: string;
  minor: string;
  minorKo: string;
  t: number;
}

/** §2-2 표를 그대로 읽는다 */
function readTable(): Row[] {
  const start = DOC.indexOf("### 2-2.");
  const end = DOC.indexOf("### 2-3.");
  const rows: Row[] = [];
  for (const line of DOC.slice(start, end).split("\n")) {
    const c = line.split("|").map((x) => x.trim());
    if (c.length < 9 || !/^\d+시/.test(c[1])) continue;
    const sigText = c[5];
    const t = sigText === "조표 없음" ? 0 : (sigText.startsWith("♯") ? 1 : -1) * Number(/(\d+)개/.exec(sigText)![1]);
    rows.push({ clockHour: Number(/^(\d+)시/.exec(c[1])![1]) % 12, tonic: c[2], major: c[3], majorKo: c[4], sig: sigText, minor: c[6], minorKo: c[7], t });
  }
  return rows;
}

/** 음악 이론으로 장음계의 일곱 음 이름(으뜸음에서 일곱 글자를 차례로, 반음 수로 변화표를 정한다) */
function majorScaleNames(tonic: string): string[] {
  const letters = "CDEFGAB";
  const natural: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const acc = (s: string) => (s.slice(1).split("♯").length - 1) - (s.slice(1).split("♭").length - 1);
  const tonicPc = (natural[tonic[0]] + acc(tonic) + 12) % 12;
  const steps = [0, 2, 4, 5, 7, 9, 11];
  return steps.map((st, i) => {
    const L = letters[(letters.indexOf(tonic[0]) + i) % 7];
    let d = (tonicPc + st - natural[L]) % 12;
    if (d > 6) d -= 12;
    if (d < -6) d += 12;
    return L + (d > 0 ? "♯".repeat(d) : "♭".repeat(-d));
  });
}

const TABLE = readTable();

describe("설계서 §2-2 표", () => {
  it("열다섯 줄을 읽었다", () => {
    expect(TABLE.length).toBe(15);
    expect(TABLE.map((r) => r.t).sort((a, b) => a - b)).toEqual(SPECIMEN_KEYS);
  });

  it("엔진의 장조 이름·한글 이름·조표·나란한 단조·자리가 표와 같다", () => {
    for (const r of TABLE) {
      expect(name(r.t), `${r.tonic} 이름`).toBe(r.tonic);
      expect(hour(r.t), `${r.tonic} 자리`).toBe(r.clockHour);
      expect(maj(r.t), `${r.tonic} 장조`).toBe(r.major);
      expect(koKey(r.t), `${r.tonic} 한글`).toBe(r.majorKo);
      expect(sig(r.t), `${r.tonic} 조표`).toBe(r.sig);
      expect(mnr(r.t + 3), `${r.tonic} 나란한 단조`).toBe(r.minor);
      expect(koKey(r.t + 3, true), `${r.tonic} 단조 한글`).toBe(r.minorKo);
    }
  });
});

describe("견본 화면: 열다섯 장조의 시계판", () => {
  for (const r of TABLE) {
    it(`${r.major}: 부채 일곱 칸의 이름·가운데 이름표·바늘 자리`, () => {
      const scale = majorScaleNames(r.tonic); // 도 레 미 파 솔 라 시
      const fanOrder = [scale[3], scale[0], scale[4], scale[1], scale[5], scale[2], scale[6]]; // 파 도 솔 레 라 미 시
      const model = majorModel(r.t);
      const html = renderToStaticMarkup(<ClockBoard size={300} model={model} />);
      const start = (r.clockHour + 11) % 12;
      // 부채는 으뜸음의 반시계 방향 옆 칸에서 시작한다
      expect(model.fanStart).toBe(start);
      for (let k = 0; k < 7; k++) {
        const h = (start + k) % 12;
        expect(model.names[h], `${r.major} ${k + 1}번째 칸`).toEqual([fanOrder[k]]);
        expect(html).toContain(`aria-label="${h === 0 ? 12 : h}시, ${fanOrder[k]}"`);
      }
      // 큰 바늘은 둘째 칸(도), 작은 바늘은 다섯째 칸(라)
      expect(model.hand).toBe((start + 1) % 12);
      expect(model.small).toBe((start + 4) % 12);
      expect(model.handAria).toContain(r.major);
      expect(model.smallAria).toContain(r.minor);
      // 부채 밖의 다섯 칸은 제 이름(쌍둥이 자리의 이름 선택은 부채 쪽이 이긴다)
      // 가운데 이름표: 첫 줄 조 이름, 둘째 줄 한글 이름과 조표
      expect(model.label).toEqual([r.major, `${r.majorKo} · ${r.sig}`]);
      expect(keyLabel(r.t, false, false)).toEqual([r.major, `${r.majorKo} · ${r.sig}`]);
      expect(html).toContain(r.major);
      expect(html).toContain(`${r.majorKo} · ${r.sig}`);
      expect(html).not.toMatch(/NaN|undefined/);
    });
  }
});
