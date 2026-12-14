"use client";
// 처음 화면 (설계서 9-1): 탑 그림, 앱 이름과 부제, [시작하기](기록이 있으면 [이어 하기])
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { ClockBoard } from "@/ui/ClockBoard";
import { majorModel } from "@/ui/clockModel";
import { useReducedMotion } from "@/ui/useReducedMotion";

const HERO = majorModel(0);

export function Title() {
  const g = useGame.getState;
  const save = useGame((s) => s.save);
  const hasRecord = Object.keys(save.stars).length > 0 || Object.keys(save.rounds).length > 0;
  const reduce = useReducedMotion(save.settings.reduceMotion);
  return (
    <div className="title-box">
      <ClockBoard size={220} model={HERO} koNames={save.settings.koNames} reduceMotion={reduce} />
      <div className="hero">
        <h1>{L["L-01"].text}</h1>
        <p>{L["L-02"].text}</p>
      </div>
      <button type="button" className="btn" onClick={() => g().goTower()}>
        {hasRecord ? L["L-04"].text : L["L-03"].text}
      </button>
    </div>
  );
}
