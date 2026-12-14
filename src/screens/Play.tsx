"use client";
// 판 화면 (설계서 9-2). 위에서 아래로: 윗줄 / 주문 칸 / 가운데(시계판·보기·톱니) / 안내 칸 / 아랫줄.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ANSWER_AT, cueFor, cutSound, playEvents, tickSound } from "@/audio";
import type { Snap } from "@/audio";
import { L } from "@/engine/copy";
import { boardOf, canClear, canSubmit, chainLength, clearVisible, currentItem, dots, hintOf, isJudged, lanternKind, listOf } from "@/game/run";
import type { Run } from "@/game/run";
import { useGame } from "@/store/game";
import { ClockBoard } from "@/ui/ClockBoard";
import { boardSide, screenLayout } from "@/ui/geometry";
import { Odo } from "@/ui/Odo";
import { PropIcon } from "@/ui/icons";
import styles from "./RemasterProps.module.css";
import { useReducedMotion } from "@/ui/useReducedMotion";
import { useViewport } from "@/ui/useViewport";
import { HintBody, Options, ShowLine, Signature } from "./parts";
import { NotebookModal } from "./Modals";

/** 길 따라 불 켜기: 화음마다 750ms. 첫 불은 답의 소리가 시작하는 때(first, ms)에 켠다. 움직임 줄이기면 한 번에 켠다 (10-8) */
function useChain(key: string, len: number, active: boolean, reduce: boolean, first: number): number | undefined {
  const [st, setSt] = useState({ key: "", k: 0 });
  useEffect(() => {
    if (!active || len === 0 || reduce) return;
    const ids = Array.from({ length: len }, (_, i) => window.setTimeout(() => setSt({ key, k: i + 1 }), first + i * 750));
    return () => ids.forEach(window.clearTimeout);
  }, [key, active, len, reduce, first]);
  if (!active || len === 0) return undefined;
  if (reduce) return len;
  return st.key === key ? st.k : 0;
}

export function Play({ run, serial, reduceSetting, koNames }: { run: Run; serial: number; reduceSetting: boolean | null; koNames: boolean }) {
  const g = useGame.getState;
  const vp = useViewport();
  const reduce = useReducedMotion(reduceSetting);
  const s = screenLayout(vp.w, vp.h);
  const item = currentItem(run);
  const q = item.question;
  const judged = isJudged(run);
  const qKey = `${serial}:${run.phase}:${run.index}`;

  // 판정 뒤 길 따라 불 켜기
  const chainLen = judged ? chainLength(run) : 0;
  const chainK = useChain(qKey, chainLen, judged, reduce, Math.round((run.q.outcome === "shown" ? ANSWER_AT.shown : ANSWER_AT.right) * 1000));
  const { model, marks, live } = boardOf(run, chainK);

  const exitAsk = useGame((x) => x.exitAsk);
  const noteOpen = useGame((x) => x.noteOpen);
  const metLala = useGame((x) => x.save.meets.includes(3));

  // 소리 (11-2): 문제가 나올 때, 맞혔을 때, 처음 틀렸을 때, 정답을 보여 줄 때. 무엇을 울릴지는 cueFor가 정한다.
  // 새 소리 앞에서는 남은 소리를 끊는다(앞 문제의 진행이 다음 문제로 넘어가 울리지 않게)
  const lastSnap = useRef<Snap | null>(null);
  useEffect(() => {
    const next: Snap = { key: qKey, wrong: run.q.wrong, outcome: run.q.outcome };
    const events = cueFor(lastSnap.current, next, q);
    lastSnap.current = next;
    if (events === null) return;
    cutSound();
    if (events.length > 0) playEvents(events);
  }, [qKey, run.q.wrong, run.q.outcome, q]);
  useEffect(() => () => cutSound(), []);

  const stage = run.mode === "stage";
  const dotList = dots(run);
  const lanternOff = lanternKind(run) === null;
  const total = listOf(run).length;

  const vars = {
    "--top": `${s.top}px`,
    "--ord": `${s.ord}px`,
    "--hint": `${s.hint}px`,
    "--bot": `${s.bot}px`,
    "--gap": `${s.gap}px`,
    "--pad": `${s.pad}px`,
    "--btn": `${s.btn}px`,
    "--fs-main": `${s.fsMain}px`,
    "--fs-body": `${s.fsBody}px`,
    "--show": `${s.showLine}px`,
  } as CSSProperties;

  const side = boardSide(q.layout, s);
  const words = q.layout === "words";
  const options = q.layout === "options";

  const clr = clearVisible(run);
  const mainLabel = judged ? L["L-10"].text : L["L-09"].text;
  // 보기 입력은 누르는 즉시 판정하므로 [확인]은 판정 뒤의 [다음]으로만 쓰인다
  const mainDisabled = judged ? false : !canSubmit(run);

  return (
    <div id="play" className={styles.play + (vp.w < 360 ? " narrow" : "")} style={vars} data-compact={s.compact ? "1" : "0"}>
      <div className="top">
        <button type="button" className="chip" onClick={() => g().askExit(true)}>
          {L["L-13"].text}
        </button>
        {run.phase === "retry" ? (
          <div className="retry-label">{L["L-16"].text.replace("{i}", String(run.index + 1)).replace("{n}", String(total))}</div>
        ) : (
          <div className="dots" role="img" aria-label={L["L-15"].text.replace("{i}", String(run.index + 1)).replace("{n}", String(total))}>
            {dotList.map((d, i) => (
              <i key={i} className={`dot${d === "now" ? " now" : d === "good" ? " good" : d === "done" ? " done" : ""}`} />
            ))}
          </div>
        )}
        {stage ? (
          <>
            <button type="button" className={`chip ${styles.propChip}${lanternOff ? " off" : ""}${run.q.lantern ? " on" : ""}`} aria-pressed={run.q.lantern} aria-disabled={lanternOff ? true : undefined} onClick={() => g().lantern()}>
              <PropIcon name="lantern" size={20} inactive={lanternOff && !run.q.lantern} />
              {L["L-12"].text}
            </button>
            <button type="button" className={"chip " + styles.propChip} onClick={() => g().openNote()}>
              <PropIcon name="notebook" size={20} />
              {L["L-14"].text}
            </button>
          </>
        ) : null}
      </div>

      <div className="ordbox">
        <ShowLine key={qKey + (judged ? "j" : "")} run={run} height={s.showLine} width={s.width} />
        <p className="prompt">{q.prompt}</p>
      </div>

      <div className="mid">
        {words ? (
          <Options run={run} words onPick={(v) => g().option(v)} />
        ) : (
          <>
            <div className="bw">
              {model ? (
                <ClockBoard
                  key={qKey}
                  size={Math.max(Math.floor(side), 180)}
                  model={model}
                  marks={marks}
                  live={live && !judged}
                  onPlate={(h) => {
                    tickSound(); // 답하는 동안 숫자판을 누르면 음높이 없는 ‘똑’ (11-2)
                    g().plate(h);
                  }}
                  onTray={(i) => {
                    tickSound();
                    g().tray(i);
                  }}
                  koNames={koNames}
                  showLala={metLala || run.floor >= 3}
                  reduceMotion={reduce}
                  appear={judged}
                />
              ) : null}
            </div>
            {options ? (
              <div className="ans" style={{ height: s.answerBox - s.gap }}>
                {q.input === "signature" ? (
                  <Signature run={run} sharpLabel={L["L-33"].text} flatLabel={L["L-34"].text} onSharp={(v) => g().sharp(v)} onLetter={(l) => g().letter(l)} />
                ) : (
                  <Options run={run} words={false} onPick={(v) => g().option(v)} />
                )}
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="hintbox">
        <div className="odobtn" aria-hidden="true">
          <Odo size={48} />
        </div>
        <HintBody hint={hintOf(run)} fitKey={`${vp.w}x${vp.h}`} />
      </div>

      <div className="bot">
        {clr ? (
          <button type="button" className="btn ghost btn-clear" disabled={!canClear(run)} onClick={() => g().clear()}>
            {L["L-11"].text}
          </button>
        ) : null}
        <button type="button" className="btn btn-main" disabled={mainDisabled} onClick={() => (judged ? g().next() : g().submit())}>
          {mainLabel}
        </button>
      </div>

      {exitAsk ? <ExitModal /> : null}
      {noteOpen ? <NotebookModal onClose={() => g().closeNote()} /> : null}
    </div>
  );
}

function ExitModal() {
  const g = useGame.getState;
  return (
    <div className="modal" role="presentation">
      <div className="card" role="dialog" aria-modal="true" aria-label={L["L-44"].text}>
        <p>{L["L-44"].text}</p>
        <div className="rbtns">
          <button type="button" className="btn sec" autoFocus onClick={() => g().askExit(false)}>
            {L["L-46"].text}
          </button>
          <button type="button" className="btn" onClick={() => g().exit()}>
            {L["L-45"].text}
          </button>
        </div>
      </div>
    </div>
  );
}
