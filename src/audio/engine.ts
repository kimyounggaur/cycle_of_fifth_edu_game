// 소리 장치 (설계서 11장): Web Audio로 그 자리에서 종소리를 만든다. 소리 파일은 싣지 않는다.
// 첫 누름 때 장치를 깨우고(브라우저는 누르기 전의 소리를 막는다), 끄면 아무 소리도 내지 않는다.
import { CUCKOO, PARTS, mtof } from "./events";
import type { BellEvent } from "./events";

interface Ctx {
  ctx: AudioContext;
  /** 지금 울리는 소리의 출구. 다음 문제로 넘어갈 때 통째로 갈아 끼워 남은 소리를 끊는다 */
  out: GainNode;
  limiter: DynamicsCompressorNode;
}

let st: Ctx | null = null;
let enabled = true;
let failed = false;

function make(): Ctx | null {
  if (failed || typeof window === "undefined") return null;
  try {
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) {
      failed = true;
      return null;
    }
    const ctx = new AC();
    // 겹쳐 울려도 깨지지 않게 하는 안전장치. 설계서가 계산한 가장 큰 값(0.61)에서는 거의 일하지 않는다
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;
    limiter.connect(ctx.destination);
    const out = ctx.createGain();
    out.gain.value = 1;
    out.connect(limiter);
    return { ctx, out, limiter };
  } catch {
    failed = true;
    return null;
  }
}

/** 소리를 낼 수 있는 상태의 장치. 꺼져 있거나, 아직 누른 적이 없어 장치가 없거나, 만들 수 없으면 null */
function ensure(): Ctx | null {
  if (!enabled || st === null) return null;
  if (st.ctx.state === "suspended") void st.ctx.resume().catch(() => {});
  return st;
}

/** 켜고 끄는 것을 알린다. 이미 그 상태면 아무것도 하지 않는다(끌 때만 남은 소리를 끊는다) */
export function setEnabled(on: boolean): void {
  if (enabled === on) return;
  enabled = on;
  if (!on) cut();
}

export const isEnabled = (): boolean => enabled;

/**
 * 눌렀을 때 부른다. 브라우저가 막아 둔 소리 장치를 깨운다(처음 누를 때 장치를 만들고, 멈춰 있으면 다시 깨운다).
 * 누르기 전에는 장치를 만들지 않는다: 수업 링크로 바로 연 판의 첫 소리는 브라우저가 어차피 막고 경고만 남기기 때문이다.
 */
export function unlock(): void {
  if (!enabled) return;
  if (st === null) st = make();
  if (st !== null && st.ctx.state === "suspended") void st.ctx.resume().catch(() => {});
}

/** 이어서 울릴 소리의 시작 시각(장치의 시계) */
export function now(): number {
  const s = ensure();
  return s === null ? 0 : s.ctx.currentTime;
}

/** 사건들을 지금부터 delay초 뒤를 기준으로 울린다. 소리를 낼 수 없으면 아무것도 하지 않는다 */
export function play(events: readonly BellEvent[], delay = 0.03): void {
  const s = ensure();
  if (s === null) return;
  const base = s.ctx.currentTime + delay;
  for (const e of events) playBell(s, e, base);
}

function playBell(s: Ctx, e: BellEvent, base: number): void {
  const { ctx, out } = s;
  const t0 = base + e.t0;
  const f0 = mtof(e.midi);
  const cut = ctx.createGain();
  cut.gain.setValueAtTime(1, t0 + Math.max(0.05, e.dur - 0.05));
  cut.gain.linearRampToValueAtTime(0, t0 + e.dur);
  cut.connect(out);
  for (const [mult, amp, tau] of PARTS) {
    const o = ctx.createOscillator();
    const env = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f0 * mult;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(e.g * amp, t0 + 0.004);
    env.gain.setTargetAtTime(0, t0 + 0.004, tau);
    o.connect(env);
    env.connect(cut);
    o.start(t0);
    o.stop(t0 + e.dur + 0.05);
  }
}

/** 음높이 없는 짧은 ‘똑’ (11-2: 밤 문제에서 소리가 실마리가 되지 않게 음은 울리지 않는다) */
export function tick(): void {
  const s = ensure();
  if (s === null) return;
  const { ctx, out } = s;
  const n = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.18));
  const src = ctx.createBufferSource();
  const flt = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = buf;
  flt.type = "bandpass";
  flt.frequency.value = 900;
  flt.Q.value = 1.1;
  g.gain.value = 0.35;
  src.connect(flt);
  flt.connect(g);
  g.connect(out);
  src.start(ctx.currentTime);
}

/** 오도의 울음: 솔에서 도로 내려가는 두 음 (11-1) */
export function cuckoo(): void {
  const s = ensure();
  if (s === null) return;
  const { ctx, out } = s;
  const t = ctx.currentTime + 0.02;
  CUCKOO.notes.forEach((midi, i) => {
    const t0 = t + CUCKOO.offsets[i];
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const e = ctx.createGain();
    const e2 = ctx.createGain();
    o.type = o2.type = "sine";
    o.frequency.value = mtof(midi);
    o2.frequency.value = 2 * mtof(midi);
    e.gain.setValueAtTime(0, t0);
    e.gain.linearRampToValueAtTime(CUCKOO.g, t0 + 0.02);
    e.gain.linearRampToValueAtTime(0, t0 + CUCKOO.len);
    e2.gain.value = CUCKOO.over;
    o.connect(e);
    o2.connect(e2);
    e2.connect(e);
    e.connect(out);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + CUCKOO.len + 0.02);
    o2.stop(t0 + CUCKOO.len + 0.02);
  });
}

/** 남은 소리를 끊는다: 다음 문제나 다음 걸음으로 넘어갈 때 */
export function cut(): void {
  if (st === null) return;
  const { ctx, out, limiter } = st;
  const old = out;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  const fresh = ctx.createGain();
  fresh.gain.value = 1;
  fresh.connect(limiter);
  st = { ctx, out: fresh, limiter };
  setTimeout(() => {
    try {
      old.disconnect();
    } catch {
      /* 이미 끊겼다 */
    }
  }, 300);
}
