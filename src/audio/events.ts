// 소리를 이루는 종 사건들 (설계서 11장). 순수한 계산이라 Web Audio 없이 시험할 수 있다.
// 한 사건 = 종 하나: 음(MIDI 번호), 세기 g, 시작 시각 t0(초), 끊는 때 dur(초).

export interface BellEvent {
  midi: number;
  g: number;
  t0: number;
  dur: number;
}

/** 종 하나를 이루는 사인파 넷: [배음 배수, 세기 비, 줄어드는 시간 상수(초)] (11-1) */
export const PARTS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1.0, 0.9],
  [2, 0.5, 0.6],
  [3, 0.25, 0.35],
  [4.2, 0.12, 0.2],
];

/** 쓰임마다의 세기 g (11-1) */
export const GAIN = { one: 0.16, bass: 0.13, up: 0.085, right: 0.1, wrong: 0.1, cuckoo: 0.22 } as const;

/** 화음의 쌓음: 근음에서 반음 몇 칸 위인가 */
export const CHORD_STEPS: Record<string, number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  M7: [0, 4, 7, 11],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  "m7(♭5)": [0, 3, 6, 10],
};

export const BELL_DEFAULT_DUR = 1.6;
/** 진행에서 화음 사이 (초) */
export const CHORD_GAP = 0.75;
/** 5도 들려주기에서 두 음 사이 (초) */
export const FIFTH_GAP = 0.45;

export const mtof = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const mod = (x: number, m: number): number => ((x % m) + m) % m;

export function bell(midi: number, g: number, t0: number, dur = BELL_DEFAULT_DUR): BellEvent {
  return { midi, g, t0, dur };
}

/** 한 음: C4~B4 (pc는 0=C … 11=B) */
export function noteEvents(pc: number, t0 = 0): BellEvent[] {
  return [bell(60 + mod(pc, 12), GAIN.one, t0)];
}

/** 5도 들려주기: 출발 음은 A3~G♯4 가운데, 도착 음은 거기서 정확히 반음 일곱 칸 위(up)나 아래. both이면 두 음 모두 */
export function fifthEvents(startPc: number, up: boolean, both = true, t0 = 0): BellEvent[] {
  const m0 = 57 + mod(startPc - 57, 12);
  const out = [bell(m0, GAIN.one, t0)];
  if (both) out.push(bell(m0 + (up ? 7 : -7), GAIN.one, t0 + FIFTH_GAP));
  return out;
}

/** 화음: 근음은 C3~B3, 윗음은 G3~F♯4 안에 놓고 아래에서 위로 30ms 간격 (11-1) */
export function chordEvents(pc: number, suffix: string, t0 = 0): BellEvent[] {
  const steps = CHORD_STEPS[suffix] ?? CHORD_STEPS[""];
  const rootPc = mod(pc, 12);
  const out = [bell(48 + rootPc, GAIN.bass, t0)];
  const ups = steps
    .slice(1)
    .map((i) => 55 + mod(((rootPc + i) % 12) - 55, 12))
    .sort((a, b) => a - b);
  ups.forEach((m, k) => out.push(bell(m, GAIN.up, t0 + 0.03 * (k + 1))));
  return out;
}

/** 화음 진행: 화음 사이 0.75초 */
export function progressionEvents(list: ReadonlyArray<{ pc: number; suffix: string }>, t0 = 0): BellEvent[] {
  return list.flatMap((c, i) => chordEvents(c.pc, c.suffix, t0 + i * CHORD_GAP));
}

/** 음계: 으뜸음의 MIDI 번호에서 올라가는 음들(반음 간격), 0.35초 간격 */
export const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
export const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10, 12];
export function scaleEvents(tonicMidi: number, steps: readonly number[], t0 = 0, gap = 0.35): BellEvent[] {
  return steps.map((s, i) => bell(tonicMidi + s, GAIN.one, t0 + i * gap, 1.2));
}

/** 맞았을 때: 높은 종 둘 (C6, G6), 0.12초 간격, 0.8초 길이 */
export function rightEvents(t0 = 0): BellEvent[] {
  return [bell(84, GAIN.right, t0, 0.8), bell(91, GAIN.right, t0 + 0.12, 0.8)];
}

/** 틀렸을 때: 낮은 종 하나 (G3), 0.4초 */
export function wrongEvents(t0 = 0): BellEvent[] {
  return [bell(55, GAIN.wrong, t0, 0.4)];
}

/** 결과: C5를 별 수만큼, 0.5초 간격 */
export function starsEvents(n: number, t0 = 0): BellEvent[] {
  return Array.from({ length: n }, (_, i) => bell(72, GAIN.one, t0 + 0.5 * i));
}

/** 오도의 울음: 솔에서 도로 내려가는 두 음. 사인파에 2배음 0.3을 섞은 0.32초짜리 */
export const CUCKOO = { notes: [67, 60], offsets: [0, 0.34], g: GAIN.cuckoo, len: 0.32, over: 0.3 } as const;

/** 시계판 자리(12시가 0, 시계 방향 +1, 5도씩)의 음 번호 (0=C … 11=B) */
export const pcOfHour = (h: number): number => mod(h * 7, 12);

/**
 * 사건들을 실제 파형으로 그려 가장 큰 값을 구한다(11-3의 계산). 시험에서만 쓴다.
 * 올라가는 4ms 뒤 시간 상수대로 줄어들고, dur−50ms부터 dur까지 끊는다.
 */
export function peakOf(events: readonly BellEvent[], rate = 22050): number {
  if (events.length === 0) return 0;
  const end = Math.max(...events.map((e) => e.t0 + e.dur)) + 0.05;
  const n = Math.ceil(end * rate);
  const buf = new Float32Array(n);
  for (const e of events) {
    const f0 = mtof(e.midi);
    const i0 = Math.floor(e.t0 * rate);
    const i1 = Math.min(n, Math.ceil((e.t0 + e.dur) * rate));
    for (const [mult, amp, tau] of PARTS) {
      const w = (2 * Math.PI * f0 * mult) / rate;
      const peak = e.g * amp;
      for (let i = i0; i < i1; i++) {
        const t = i / rate - e.t0;
        const env = t < 0.004 ? (peak * t) / 0.004 : peak * Math.exp(-(t - 0.004) / tau);
        const cutAt = e.dur - 0.05;
        const cut = t < cutAt ? 1 : Math.max(0, 1 - (t - cutAt) / 0.05);
        buf[i] += env * cut * Math.sin(w * (i - i0)); // 소리는 시작할 때 위상 0에서 출발한다
      }
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(buf[i]));
  return peak;
}
