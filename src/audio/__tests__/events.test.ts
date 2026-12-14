import { describe, expect, it } from "vitest";
import { SUF7 } from "@/engine";
import { CHORD_STEPS, chordEvents, fifthEvents, noteEvents, pcOfHour, peakOf, progressionEvents, rightEvents, scaleEvents, starsEvents, wrongEvents, MAJOR_SCALE, MINOR_SCALE } from "../events";
import type { BellEvent } from "../events";

const mod = (x: number, m: number) => ((x % m) + m) % m;
/** 열쇠 t(시계판 자리)의 부채 칸 k의 화음: 근음 음 번호와 7화음 접미 */
const cell = (t: number, k: number) => ({ pc: pcOfHour(mod(t - 1 + k, 12)), suffix: SUF7[k] });
const iiVI = (t: number) => [cell(t, 3), cell(t, 2), cell(t, 1)];
const loop7 = (t: number) => [cell(t, 0), cell(t, 6), cell(t, 5), cell(t, 4), cell(t, 3), cell(t, 2), cell(t, 1)];
const maxOver = (f: (t: number) => BellEvent[]) => Math.max(...Array.from({ length: 12 }, (_, t) => peakOf(f(t))));

describe("종소리의 음 놓기 (11-1)", () => {
  it("한 음은 C4~B4", () => {
    for (let pc = 0; pc < 12; pc++) expect(noteEvents(pc)[0].midi).toBe(60 + pc);
  });
  it("5도: 출발 음은 A3~G♯4, 도착 음은 정확히 반음 일곱 칸 위나 아래", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const up of [true, false]) {
        const [a, b] = fifthEvents(pc, up);
        expect(a.midi).toBeGreaterThanOrEqual(57);
        expect(a.midi).toBeLessThanOrEqual(68);
        expect(mod(a.midi, 12)).toBe(pc);
        expect(b.midi - a.midi).toBe(up ? 7 : -7);
        expect(b.t0 - a.t0).toBeCloseTo(0.45, 10);
      }
    }
  });
  it("화음: 근음은 C3~B3, 윗음은 G3~F♯4 안에서 아래에서 위로 30ms 간격", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const suf of Object.keys(CHORD_STEPS)) {
        const ev = chordEvents(pc, suf);
        expect(ev[0].midi).toBe(48 + pc);
        expect(ev[0].g).toBeCloseTo(0.13, 10);
        const ups = ev.slice(1);
        expect(ups.length).toBe(CHORD_STEPS[suf].length - 1);
        ups.forEach((u, k) => {
          expect(u.midi).toBeGreaterThanOrEqual(55);
          expect(u.midi).toBeLessThanOrEqual(66);
          expect(u.g).toBeCloseTo(0.085, 10);
          expect(u.t0).toBeCloseTo(0.03 * (k + 1), 10);
          if (k > 0) expect(u.midi).toBeGreaterThan(ups[k - 1].midi);
        });
        // 윗음의 음 이름이 화음의 구성음과 같다
        const want = CHORD_STEPS[suf].slice(1).map((i) => mod(pc + i, 12)).sort((a, b) => a - b);
        expect(ups.map((u) => mod(u.midi, 12)).sort((a, b) => a - b)).toEqual(want);
      }
    }
  });
  it("C장조의 세 화음: 근음 C3, 윗음 G3·E4", () => {
    const ev = chordEvents(0, "");
    expect(ev.map((e) => e.midi)).toEqual([48, 55, 64]);
  });
  it("자리 h의 음은 7h를 12로 나눈 나머지 (12시 C, 1시 G, 2시 D, 11시 F)", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 11].map(pcOfHour)).toEqual([0, 7, 2, 9, 4, 11, 6, 1, 5]);
  });
  it("음계: 장음계는 으뜸음에서 온음계 여덟 음", () => {
    expect(scaleEvents(60, MAJOR_SCALE).map((e) => e.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(scaleEvents(57, MINOR_SCALE).map((e) => e.midi)).toEqual([57, 59, 60, 62, 64, 65, 67, 69]);
  });
  it("맞음·틀림·결과의 종 (11-1)", () => {
    expect(rightEvents().map((e) => [e.midi, e.g, e.t0, e.dur])).toEqual([[84, 0.1, 0, 0.8], [91, 0.1, 0.12, 0.8]]);
    expect(wrongEvents().map((e) => [e.midi, e.g, e.dur])).toEqual([[55, 0.1, 0.4]]);
    expect(starsEvents(3).map((e) => [e.midi, e.t0])).toEqual([[72, 0], [72, 0.5], [72, 1]]);
  });
});

describe("소리가 깨지지 않는가 (11-3): 실제 파형의 가장 큰 값 (1.0이 한계)", () => {
  // 설계서 11-3의 표와 같은 방법(열두 조 모두, 소리마다 위상 0에서 출발)으로 다시 쟀다. 값이 표와 비슷해야 한다.
  it("종 하나 ≤ 0.24 (표 0.24), 오답 소리 ≤ 0.15 (표 0.15)", () => {
    const p = Math.max(...Array.from({ length: 12 }, (_, pc) => peakOf(noteEvents(pc))));
    expect(p).toBeLessThanOrEqual(0.25);
    expect(peakOf(wrongEvents())).toBeLessThanOrEqual(0.16);
  });
  it("화음 하나: 3화음 ≤ 0.40 (표 0.39), 7화음 ≤ 0.47 (표 0.46)", () => {
    const tri = Math.max(...Array.from({ length: 12 }, (_, pc) => peakOf(chordEvents(pc, ""))));
    const sev = Math.max(...Array.from({ length: 12 }, (_, pc) => Math.max(peakOf(chordEvents(pc, "M7")), peakOf(chordEvents(pc, "7")), peakOf(chordEvents(pc, "m7")))));
    expect(tri).toBeLessThanOrEqual(0.4);
    expect(sev).toBeLessThanOrEqual(0.47);
  });
  it("ii–V–I(0.75초 간격) ≤ 0.55 (표 0.53), 일곱 화음 한 바퀴 ≤ 0.56 (표 0.54)", () => {
    expect(maxOver((t) => progressionEvents(iiVI(t)))).toBeLessThanOrEqual(0.55);
    expect(maxOver((t) => progressionEvents(loop7(t)))).toBeLessThanOrEqual(0.56);
  });
  it("정답 소리(높은 종 둘 뒤에 화음) ≤ 0.48 (표 0.47), 일곱 화음 한 바퀴와 가장 겹쳐도 ≤ 0.65 (표 0.61)", () => {
    expect(maxOver((t) => [...rightEvents(), ...chordEvents(pcOfHour(t), "M7", 0.9)])).toBeLessThanOrEqual(0.48);
    // 높은 종 둘과 한 바퀴를 같은 때에 시작하는 가장 겹치는 경우
    const worst = maxOver((t) => [...rightEvents(), ...progressionEvents(loop7(t), 0)]);
    expect(worst).toBeLessThanOrEqual(0.65);
    expect(worst).toBeLessThan(1);
  });
  it("결과의 종(같은 음 세 번, 0.5초 간격) ≤ 0.25 (표 0.24)", () => {
    expect(peakOf(starsEvents(3))).toBeLessThanOrEqual(0.25);
  });
});
