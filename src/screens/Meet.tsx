"use client";
/* eslint-disable @next/next/no-img-element -- 정적 내보내기에서 사용되는 최적화된 로컬 WebP */
// 만나기 화면 (설계서 4-2, 9-1, 부록 C): 시계판(크게), 말 칸, [건너뛰기], 걸음 점. 화면을 누르면 다음 걸음.
// 채점하지 않는다. 끝나면(건너뛰어도) 그 층을 봤다고 적고, 이어서 판을 연다.
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { cuckooSound, cutSound, ringNote, ringProgression, ringScale } from "@/audio";
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { ClockBoard } from "@/ui/ClockBoard";
import { screenLayout } from "@/ui/geometry";
import { KeyboardStrip } from "@/ui/KeyboardStrip";
import { Lala } from "@/ui/Lala";
import { Odo } from "@/ui/Odo";
import { Staff, staffWidth } from "@/ui/Staff";
import { useReducedMotion } from "@/ui/useReducedMotion";
import { useViewport } from "@/ui/useViewport";
import { sceneOf, staffCaption } from "./meetScenes";
import type { Frame, Sound } from "./meetScenes";
import { HintBody } from "./parts";
import styles from "./Scenes.module.css";

function playSound(s: Sound): void {
  if (s.k === "note") ringNote(s.pc);
  else if (s.k === "cuckoo") cuckooSound();
  else if (s.k === "prog") ringProgression(s.list);
  else ringScale(s.tonic, s.minor);
}

/** 걸음 안에서 때가 된 모습의 번호. 움직임 줄이기면 마지막 모습으로 곧바로 간다 (10-8) */
function useFrames(key: string, frames: Frame[], reduce: boolean): number {
  const [st, setSt] = useState({ key: "", k: 0 });
  useEffect(() => {
    if (reduce) return;
    const ids = frames.slice(1).map((f, j) => window.setTimeout(() => setSt({ key, k: j + 1 }), f.at));
    return () => ids.forEach(window.clearTimeout);
  }, [key, frames, reduce]);
  if (reduce) return frames.length - 1;
  return st.key === key ? st.k : 0;
}

const ACC = 60;

export function Meet({ floor, reduceSetting, koNames }: { floor: number; reduceSetting: boolean | null; koNames: boolean }) {
  const vp = useViewport();
  const reduce = useReducedMotion(reduceSetting);
  const s = screenLayout(vp.w, vp.h);
  const scene = useMemo(() => sceneOf(floor), [floor]);
  const [step, setStep] = useState(0);
  /** 다시 보기를 누를 때마다 하나 올라간다(걸음의 타이머와 보기 상태를 새로 시작한다) */
  const [round, setRound] = useState(0);
  const [pk, setPk] = useState({ key: "", right: false, wrong: false });

  const cur = scene[step];
  const last = step === scene.length - 1;
  const key = `${floor}:${round}:${step}`;
  const fi = useFrames(key, cur.frames, reduce);
  const right = cur.pick !== undefined && pk.key === key && pk.right;
  const wrong = cur.pick !== undefined && pk.key === key && pk.wrong && !pk.right;
  const lk = right && cur.pick ? cur.pick.after : cur.frames[fi].look;
  const say = wrong && cur.pick ? cur.pick.wrong : cur.say;

  // 걸음마다 그 걸음의 소리를 때에 맞춰 울리고, 넘어가거나 나갈 때 남은 소리를 끊는다
  useEffect(() => {
    const ids = cur.cues.map((c) => window.setTimeout(() => playSound(c.sound), c.at + 20));
    return () => {
      ids.forEach(window.clearTimeout);
      cutSound();
    };
  }, [key, cur]);

  const canTap = !last && (cur.pick === undefined || right);
  const advance = () => {
    if (canTap) setStep(step + 1);
  };
  const stop = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  const finish = () => useGame.getState().endMeet();
  const replay = () => {
    setStep(0);
    setRound(round + 1);
  };

  const sayH = s.compact ? 84 : 92;
  const room = vp.h - (s.top + ACC + sayH + 3 * s.gap + s.pad);
  const side = Math.max(160, Math.floor(Math.min(s.width - 16, room, 420)));
  const stripW = Math.min(300, s.width - 40);
  const vars = {
    "--top": `${s.top}px`,
    "--acc": `${ACC}px`,
    "--say": `${sayH}px`,
    "--gap": `${s.gap}px`,
    "--pad": `${s.pad}px`,
    "--fs-main": `${s.fsMain}px`,
    "--fs-body": `${s.fsBody}px`,
  } as CSSProperties;

  const staffH = 40;
  const staffScale = Math.min(2.4, (s.width - 40) / staffWidth(7, staffH));
  const skipLabel = L["L-20"].text;

  return (
    <div id="meet" className={`${vp.w < 360 ? "narrow" : ""} ${styles.meetScene}`} style={vars} data-meet={floor} data-step={step + 1} onClick={advance}>
      <div className="top">
        <button type="button" className="chip" style={last ? { visibility: "hidden" } : undefined} tabIndex={last ? -1 : 0} onClick={stop(finish)}>
          {skipLabel}
        </button>
        <div className="dots" role="img" aria-label={L["L-15"].text.replace("{i}", String(step + 1)).replace("{n}", String(scene.length))}>
          {scene.map((_, i) => (
            <i key={i} className={`dot${i === step ? " now" : i < step ? " done" : ""}`} />
          ))}
        </div>
        <span className="chip" style={{ visibility: "hidden" }} aria-hidden="true">
          {skipLabel}
        </span>
      </div>

      <div className="stagebox">
        {lk.view === "staff" ? (
          <div className="mstaff">
            <img className={styles.staffScene} src="/assets/odo3d/02_clockwork_room.webp" alt="" width={100} height={100} draggable={false} />
            <Staff sig={lk.sig} height={staffH} scale={staffScale} letters reserve={7} />
            <div className="stcap" aria-live="polite">
              {staffCaption(lk.sig)}
            </div>
          </div>
        ) : (
          <ClockBoard size={side} model={lk.model} marks={{ fresh: lk.fresh }} koNames={koNames} reduceMotion={reduce} appear />
        )}
      </div>

      <div className="macc">
        {last ? (
          <div className="mbtns">
            <button type="button" className="btn sec" onClick={stop(replay)}>
              {L["L-21"].text}
            </button>
            <button type="button" className="btn" onClick={stop(finish)}>
              {L["L-22"].text}
            </button>
          </div>
        ) : lk.options ? (
          <div className="mopts" role="group" aria-label="보기">
            {lk.options.map((o) => {
              const isRight = cur.pick?.right === o;
              return (
                <button
                  key={o}
                  type="button"
                  className="opt"
                  data-opt={o}
                  onClick={stop(() => setPk({ key, right: isRight, wrong: !isRight }))}
                  disabled={pk.key === key && pk.wrong && !isRight && o === "C"}
                >
                  {o}
                </button>
              );
            })}
          </div>
        ) : lk.keys ? (
          <KeyboardStrip lit={lk.keys} height={s.compact ? 34 : 40} width={stripW} />
        ) : lk.letters ? (
          <div className="mletters" aria-label="글자로 세기">
            {lk.letters.map((l, i) => (
              <b key={`${l}${i}`} className="drop">
                {l}
              </b>
            ))}
          </div>
        ) : lk.chips.length > 0 ? (
          <div className="chips" role="list">
            {lk.chips.map((c, i) => (
              <span key={i} role="listitem" className={`chip2${c.lit ? " lit" : ""}`}>
                {c.text}
                {c.sub ? <small>{c.sub}</small> : null}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="hintbox say">
        <div key={floor === 3 ? round : 0} className={`odobtn${floor === 3 ? " fly" : ""}${cur.cry ? " cry" : ""}`} aria-hidden="true">
          {floor === 3 ? <Lala size={48} /> : <Odo size={48} />}
        </div>
        <HintBody hint={{ body: say }} fitKey={`${vp.w}x${vp.h}:${key}`} />
        {canTap ? <span className="nxt" aria-hidden="true">▸</span> : null}
      </div>

      {/* 화면 읽어 주기·키보드로 다음 걸음으로 가는 단추. 눈에는 보이지 않고 화면 전체가 같은 일을 한다 */}
      {canTap ? (
        <button type="button" className="sr-only" data-next>
          {L["L-10"].text}
        </button>
      ) : null}
    </div>
  );
}
