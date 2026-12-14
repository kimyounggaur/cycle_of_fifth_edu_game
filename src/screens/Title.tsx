"use client";
// 처음 화면 (설계서 9-1): 탑 그림, 앱 이름과 부제, [시작하기](기록이 있으면 [이어 하기])
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { ClockBoard } from "@/ui/ClockBoard";
import { majorModel } from "@/ui/clockModel";
import { BELL_PATH, STAR_PATH } from "@/ui/icons";
import { Odo } from "@/ui/Odo";
import { useReducedMotion } from "@/ui/useReducedMotion";
import styles from "./Title.module.css";

const HERO = majorModel(0);

/** 시계는 게임과 같은 모델을 써서 숫자판과 바늘, 조표가 항상 일치한다. */
function TowerDrawing({ koNames, reduce }: { koNames: boolean; reduce: boolean }) {
  return (
    <div className={styles.tower}>
      <svg viewBox="0 0 400 414" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
        <defs>
          <path id="spark" d="M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11" />
          <g id="pine">
            <path d="M0 0L-19 57H-10L-28 96H28L10 57H19Z" />
            <path d="M0 0L19 57H10L28 96H0Z" fill="var(--navy)" opacity=".2" />
            <path d="M0 45V108M0 64L-8 55M0 82L11 70" stroke="var(--navy)" strokeWidth="3" fill="none" />
          </g>
        </defs>
        <circle cx="200" cy="226" r="177" fill="var(--fan)" />
        <circle cx="200" cy="226" r="166" fill="none" stroke="var(--panel)" strokeDasharray="2 8" strokeWidth="2" />
        <path fill="var(--panel)" d="M3 176q5-18 23-15c7-31 47-32 54-4q24-5 31 19ZM273 206q3-14 25-14c9-35 49-39 63-8q23-4 32 22Z" />
        <g fill="var(--gold)">
          <use href="#spark" transform="translate(71 79) scale(1.4)" />
          <use href="#spark" x="102" y="45" />
          <use href="#spark" x="338" y="121" />
          <use href="#spark" x="362" y="93" />
        </g>
        <g fill="var(--navy)">
          <path transform="translate(288 48) rotate(12)" d="M0 0l32-10v34a8 6-20 1 1-4-5V0L4 8v24a8 6-20 1 1-4-5Z" />
          <path transform="translate(35 111) rotate(-14)" d="M0 0q1 7 10 11q6 5 1 13q0-8-8-10v17a8 6-20 1 1-4-5V0Z" />
        </g>
        <ellipse cx="200" cy="394" rx="181" ry="14" fill="var(--navy)" opacity=".11" />
        <use href="#pine" transform="translate(54 244) scale(1.35)" fill="var(--fan-line)" />
        <use href="#pine" transform="translate(338 225) scale(1.45)" fill="var(--fan-line)" />
        <use href="#pine" transform="translate(371 299) scale(.8)" fill="var(--navy)" />
        <use href="#pine" transform="translate(26 322) scale(.66)" fill="var(--navy)" />
        <path d="M200 48V8" stroke="var(--ink)" strokeWidth="4" />
        <path d="M202 10q14-9 29-3t28 0l-8 13 8 10q-15 6-28 0t-29 2Z" fill="var(--gold)" />
        <path d="M96 390V137L200 47l104 90v253Z" fill="var(--navy)" stroke="var(--ink)" strokeWidth="5" />
        <path d="M100 140L200 49v341H100Z" fill="white" opacity=".1" />
        <path d="M70 148L200 39l130 109" fill="none" stroke="var(--ink)" strokeWidth="19" />
        <path d="M70 144L200 35l130 109" fill="none" stroke="var(--navy)" strokeWidth="14" />
        <path d="M70 144L200 35l130 109" fill="none" stroke="var(--gold)" strokeWidth="5" />
        <path d="M174 126V96a26 26 0 0 1 52 0v30Z" fill="var(--ink)" stroke="var(--panel)" strokeWidth="3" />
        <path d={BELL_PATH} transform="translate(176 74)" fill="var(--gold)" />
        <path d="M185 101q0-8 6-11" stroke="var(--panel)" strokeWidth="3" fill="none" />
        <path d="M154 95l9 7m-13 6 11 1m85-14-9 7m13 6-11 1" stroke="var(--gold)" strokeWidth="3" />
        <path d="M110 154v205m180-205v205" stroke="var(--panel)" strokeWidth="3" opacity=".7" />
        <circle cx="200" cy="236" r="121" fill="var(--gold)" stroke="var(--ink)" strokeWidth="5" />
        <circle cx="200" cy="236" r="116" stroke="var(--ink)" strokeWidth="2" strokeDasharray="1 9.12" fill="none" />
        <circle cx="200" cy="236" r="111" stroke="var(--ink)" strokeWidth="3" fill="var(--panel)" />
        <path d="M94 357H306" stroke="var(--gold)" strokeWidth="5" />
        {[132, 166, 200, 234, 268].map((x) => (
          <path key={x} d={STAR_PATH} transform={`translate(${x - 11} 362) scale(.46)`} fill="var(--gold)" />
        ))}
        <rect x="82" y="385" width="236" height="12" rx="5" fill="var(--navy)" stroke="var(--ink)" strokeWidth="4" />
      </svg>
      <ClockBoard size={220} model={HERO} koNames={koNames} reduceMotion={reduce} />
      <Odo size={80} />
    </div>
  );
}

export function Title() {
  const g = useGame.getState;
  const save = useGame((s) => s.save);
  const hasRecord = Object.keys(save.stars).length > 0 || Object.keys(save.rounds).length > 0 || save.meets.length > 0;
  const reduce = useReducedMotion(save.settings.reduceMotion);
  return (
    <div className={`title-box ${styles.start}`}>
      <TowerDrawing koNames={save.settings.koNames} reduce={reduce} />
      <div className="hero">
        <h1>{L["L-01"].text}</h1>
        <p>{L["L-02"].text}</p>
      </div>
      <button type="button" className="btn" onClick={() => g().goTower()}>
        {hasRecord ? L["L-04"].text : L["L-03"].text}
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
          <path d="M6 3l6 6-6 6" fill="none" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
