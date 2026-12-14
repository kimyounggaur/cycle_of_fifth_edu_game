"use client";
// 놀이터 (설계서 4-4): 채점 없이 만지는 곳. 종 연주(처음부터 열림)와 한 바퀴 연습(5-2를 마치면 열림).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cutSound, pcOfHour, ringChord, ringNote, ringProgression } from "@/audio";
import { canon, hour, QUAL3, RN, seventh, SUF7 } from "@/engine";
import { L } from "@/engine/copy";
import { SUF3 } from "@/engine/music";
import { isStageOpen } from "@/game/progress";
import { useGame } from "@/store/game";
import { ClockBoard } from "@/ui/ClockBoard";
import { majorModel } from "@/ui/clockModel";
import { LockIcon } from "@/ui/icons";
import { useReducedMotion } from "@/ui/useReducedMotion";
import { mj } from "./meetScenes";
import { Shell } from "./Shell";

/** 자리를 차지하는 칸의 크기를 잰다. 앱이 화면 아래의 안전 영역을 쓰든 말든 칸이 받은 만큼만 쓰게 한다 */
function useBox(): [(el: HTMLElement | null) => (() => void) | void, { w: number; h: number }] {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver((es) => {
      const r = es[0].contentRect;
      setBox((b) => (Math.abs(b.w - r.width) < 0.5 && Math.abs(b.h - r.height) < 0.5 ? b : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

const sideOf = (b: { w: number; h: number }): number => Math.max(0, Math.floor(Math.min(b.w - 8, b.h - 4, 420)));

// ───────── 종 연주 ─────────
type Mode = "one" | "tri" | "sev";
const MODES: { id: Mode; label: string }[] = [
  { id: "one", label: "L-27" },
  { id: "tri", label: "L-28" },
  { id: "sev", label: "L-29" },
];

function Bells({ koNames, reduce }: { koNames: boolean; reduce: boolean }) {
  const [t, setT] = useState(0);
  const [mode, setMode] = useState<Mode>("one");
  const [turn, setTurn] = useState(false);
  const [said, setSaid] = useState<{ text: string; rn: string } | null>(null);
  const [ref, box] = useBox();
  const model = useMemo(() => majorModel(t), [t]);
  const side = sideOf(box);

  const tap = (h: number) => {
    const fanStart = hour(t - 1);
    const k = (h - fanStart + 12) % 12;
    const nm = model.names[h][0];
    if (k <= 6 && mode !== "one") {
      // 화음은 부채 안의 칸에서만 울린다. 칸마다 성질이 정해져 있다
      const suffix = mode === "tri" ? SUF3[QUAL3[k]] : SUF7[k];
      ringChord(pcOfHour(h), suffix);
      setSaid({ text: nm + suffix, rn: RN[k] });
    } else {
      ringNote(pcOfHour(h));
      setSaid({ text: nm, rn: "" });
    }
    if (turn) setT(canon(h));
  };

  return (
    <div className="pg-body" data-pg="bells">
      <div className="pg-board" ref={ref}>
        {side > 0 ? <ClockBoard size={side} model={model} live onPlate={tap} koNames={koNames} reduceMotion={reduce} /> : null}
      </div>
      <div className="pg-read" aria-live="polite" data-said={said?.text ?? ""}>
        {said ? (
          <>
            <b>{said.text}</b>
            {said.rn ? <small>{said.rn}</small> : null}
          </>
        ) : null}
      </div>
      <div className="pg-ctl">
        <div className="pg-modes" role="group" aria-label="울리는 방법">
          {MODES.map((m) => (
            <button key={m.id} type="button" className="pg-btn" data-mode={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
              {L[m.label].text}
            </button>
          ))}
        </div>
        <button type="button" className="pg-btn wide" data-turn aria-pressed={turn} onClick={() => setTurn(!turn)}>
          {L["L-30"].text}
        </button>
      </div>
    </div>
  );
}

// ───────── 한 바퀴 연습 ─────────
/** 큰 바늘이 한 칸 돌아가는 시간, 화음 사이의 간격 */
const TURN_MS = 450;
const STEP_MS = 750;
const KEY_MS = TURN_MS + 3 * STEP_MS;
/** 한 바퀴: C에서 시작해 반시계 방향으로 열두 조 */
const KEYS = Array.from({ length: 12 }, (_, i) => -i);
const CHAIN = [3, 2, 1];

function Lap({ koNames, reduce }: { koNames: boolean; reduce: boolean }) {
  const [view, setView] = useState({ t: 0, lit: 0 });
  const [playing, setPlaying] = useState(false);
  const timers = useRef<number[]>([]);
  const [ref, box] = useBox();
  const side = sideOf(box);

  const clear = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    cutSound();
  }, []);
  useEffect(() => clear, [clear]);

  const stop = () => {
    clear();
    setPlaying(false);
    setView({ t: 0, lit: 0 });
  };
  const start = () => {
    clear();
    const ids: number[] = [];
    KEYS.forEach((t, i) => {
      const base = i * KEY_MS;
      const list = CHAIN.map((sl) => ({ pc: pcOfHour(hour(t - 1 + sl)), suffix: SUF7[sl] }));
      ids.push(window.setTimeout(() => setView({ t, lit: 0 }), base));
      ids.push(window.setTimeout(() => ringProgression(list), base + TURN_MS));
      for (let s = 1; s <= 3; s++) ids.push(window.setTimeout(() => setView({ t, lit: s }), base + TURN_MS + (s - 1) * STEP_MS));
    });
    ids.push(
      window.setTimeout(() => {
        setPlaying(false);
        setView({ t: 0, lit: 0 });
      }, KEYS.length * KEY_MS),
    );
    timers.current = ids;
    setPlaying(true);
  };

  const model = useMemo(() => mj(view.t, { fan: true, solfege: true, chain: CHAIN.slice(0, view.lit).map((sl) => hour(view.t - 1 + sl)) }), [view]);
  const names = CHAIN.map((sl) => seventh(view.t, sl));

  return (
    <div className="pg-body" data-pg="lap">
      <div className="pg-board" ref={ref}>
        {side > 0 ? <ClockBoard size={side} model={model} koNames={koNames} reduceMotion={reduce} /> : null}
      </div>
      <div className="pg-read chips3" aria-live="polite">
        {names.map((n, i) => (
          <span key={i} className={`chip2${view.lit === i + 1 ? " lit" : ""}`}>
            {n}
            <small>{["ii", "V", "I"][i]}</small>
          </span>
        ))}
      </div>
      <div className="pg-ctl">
        <button type="button" className="pg-btn wide go" data-lap={playing ? "stop" : "play"} aria-pressed={playing} onClick={playing ? stop : start}>
          {playing ? L["L-32"].text : L["L-31"].text}
        </button>
      </div>
    </div>
  );
}

// ───────── 놀이터 화면 ─────────
export function Playground() {
  const save = useGame((s) => s.save);
  const open = useGame((s) => s.links.open);
  const reduce = useReducedMotion(save.settings.reduceMotion);
  const lapOpen = isStageOpen(save, "5-3", open);
  const [tab, setTab] = useState<"bells" | "lap">("bells");
  return (
    <Shell active="playground">
      <div className="pg">
        <div className="pg-tabs" role="tablist">
          <button type="button" role="tab" className="pg-tab" data-tab="bells" aria-selected={tab === "bells"} onClick={() => setTab("bells")}>
            {L["L-25"].text}
          </button>
          <button type="button" role="tab" className={`pg-tab${lapOpen ? "" : " off"}`} data-tab="lap" aria-selected={tab === "lap"} onClick={() => setTab("lap")}>
            {lapOpen ? null : <LockIcon size={16} />}
            {L["L-26"].text}
          </button>
        </div>
        {tab === "bells" ? (
          <Bells koNames={save.settings.koNames} reduce={reduce} />
        ) : lapOpen ? (
          <Lap koNames={save.settings.koNames} reduce={reduce} />
        ) : (
          <div className="pg-lock" data-pg="locked">
            <LockIcon size={40} />
            <p>{L["L-56"].text}</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
