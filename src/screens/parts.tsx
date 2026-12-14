"use client";
// 판 화면의 작은 부품: 보기 단추, 톱니 입력, 안내 칸의 글, 주문 칸의 보여 주는 줄
import { useLayoutEffect, useRef } from "react";
import type { Question } from "@/engine";
import { revealView, rulerKey } from "@/engine";
import type { HintText, Run } from "@/game/run";
import { currentItem, isJudged } from "@/game/run";
import { KeyboardStrip } from "@/ui/KeyboardStrip";
import { Staff } from "@/ui/Staff";
import { PropIcon } from "@/ui/icons";
import styles from "./RemasterProps.module.css";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

const IconOk = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <circle cx="10" cy="10" r="10" fill="#1F7A4D" />
    <path d="M5.2 10.4l3.2 3.2 6.2-6.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconBad = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <circle cx="10" cy="10" r="10" fill="#B23A2E" />
    <path d="M6.4 6.4l7.2 7.2M13.6 6.4l-7.2 7.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/** 보기 단추들 (배치 다는 2×2, 보기가 셋이면 셋째가 폭 가득. 배치 라는 세로 넷) */
export function Options({ run, words, onPick }: { run: Run; words: boolean; onPick: (value: string) => void }) {
  const q = currentItem(run).question;
  const s = run.q;
  const judged = isJudged(run);
  const options = q.options ?? [];
  const right = q.answer.kind === "choice" ? q.answer.value : null;
  const last = s.picks[s.picks.length - 1];
  return (
    <div className={`opts${words ? " words" : ""}${options.length === 3 ? " three" : ""}`} role="group" aria-label="보기">
      {options.map((o) => {
        let cls = "opt";
        let mark = null;
        let disabled = judged;
        if (judged) {
          if (o === right) {
            cls += " good";
            mark = (
              <span className="mk" role="img" aria-label="맞는 답">
                <IconOk />
              </span>
            );
          } else if (o === last && s.outcome === "shown") {
            cls += " bad";
            mark = (
              <span className="mk" role="img" aria-label="틀린 답">
                <IconBad />
              </span>
            );
          } else cls += " dim";
        } else if (s.picks.includes(o)) {
          cls += " dim";
          disabled = true;
        }
        return (
          <button key={o} type="button" className={cls} disabled={disabled} onClick={() => onPick(o)}>
            {o}
            {mark}
          </button>
        );
      })}
    </div>
  );
}

/** 톱니 입력 (설계서 9-4): ♯ ♭ 고르개와 만든 조표, 글자 단추 일곱 */
export function Signature({
  run,
  sharpLabel,
  flatLabel,
  onSharp,
  onLetter,
}: {
  run: Run;
  sharpLabel: string;
  flatLabel: string;
  onSharp: (sharp: boolean) => void;
  onLetter: (letter: string) => void;
}) {
  const s = run.q.sig;
  const judged = isJudged(run);
  const cur = s.sharp === null ? "" : `${s.sharp ? "♯" : "♭"}${s.letters.length ? " " + s.letters.join(" ") : ""}`;
  return (
    <div className="sig">
      <div className="sgrow">
        <button type="button" className={`sg ${styles.signature}${s.sharp === true ? " on" : ""}`} disabled={judged} aria-pressed={s.sharp === true} onClick={() => onSharp(true)}>
          <span className={styles.sign}>{sharpLabel}</span>
          <PropIcon name="sharp" className={styles.tokenArt} size={34} />
        </button>
        <button type="button" className={`sg ${styles.signature}${s.sharp === false ? " on" : ""}`} disabled={judged} aria-pressed={s.sharp === false} onClick={() => onSharp(false)}>
          <span className={styles.sign}>{flatLabel}</span>
          <PropIcon name="flat" className={styles.tokenArt} size={34} />
        </button>
        <div className="sgcur ph-none" aria-live="polite" aria-label="고른 조표">
          {cur}
        </div>
      </div>
      <div className="letters">
        {LETTERS.map((l) => (
          <button key={l} type="button" className="lt" disabled={judged || s.sharp === null || s.letters.includes(l)} onClick={() => onLetter(l)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * 안내 칸의 글: 머리말(Jua) + 본문 + 꼬리말(흐리게). 세 줄에 안 들어가면
 * 먼저 자간을 조금 좁히고(글자 크기는 설계서의 14px 이상을 지킨다),
 * 그래도 안 들어갈 때만 글자를 줄인다(D-9).
 */
export function HintBody({ hint, fitKey }: { hint: HintText; fitKey: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const fit = () => {
      el.style.fontSize = "";
      el.style.lineHeight = "";
      el.style.letterSpacing = "";
      if (el.offsetParent === null) return;
      const over = () => el.scrollHeight > el.clientHeight + 1;
      for (let k = 1; over() && k <= 4; k++) el.style.letterSpacing = `${-0.01 * k}em`;
      let fs = parseFloat(getComputedStyle(el).fontSize);
      while (over() && fs > 12) {
        fs -= 0.5;
        el.style.fontSize = `${fs}px`;
      }
      if (over()) el.style.lineHeight = "1.2";
    };
    fit();
    // 글꼴이 늦게 들어오면 글자 폭이 달라지므로 한 번 더 맞춘다
    let alive = true;
    void document.fonts?.ready.then(() => {
      if (alive) fit();
    });
    return () => {
      alive = false;
    };
  }, [hint.head, hint.body, hint.tail, fitKey]);
  return (
    <p ref={ref} className="hint-text" aria-live="polite">
      {hint.head ? <b className="hd">{hint.head}</b> : null}
      {hint.head ? " " : null}
      {hint.body}
      {hint.tail ? <span className="tl"> {hint.tail}</span> : null}
    </p>
  );
}

/** 주문 칸의 보여 주는 줄: 글, 오선 조표, 건반 띠. 판정 뒤에는 Q-09가 오선 조표를 함께 보여 준다 */
export function ShowLine({ run, height, width }: { run: Run; height: number; width: number }) {
  const { question: q, slot } = currentItem(run);
  if (isJudged(run)) {
    const rv = revealView(q, slot);
    if (rv?.staff != null) return <div className="show"><Staff sig={rv.staff} height={height} /></div>;
  }
  return <ShowBefore q={q} height={height} width={width} />;
}

function ShowBefore({ q, height, width }: { q: Question; height: number; width: number }) {
  if (q.show?.kind === "text") return <div className="show txt"><span className="showtext">{q.show.text}</span></div>;
  if (q.show?.kind === "staff") return <div className="show"><Staff sig={q.show.sig} height={height} /></div>;
  const lit = rulerKey(q);
  if (lit !== null) return <div className="show"><KeyboardStrip lit={lit} height={height} width={Math.min(300, width - 40)} /></div>;
  return null;
}
