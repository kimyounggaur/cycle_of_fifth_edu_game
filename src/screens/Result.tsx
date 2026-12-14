"use client";
// 결과 화면 (설계서 9-1): 별(종이 별 수만큼 울림), 말, [다시 하기] [다음 판] [탑으로]
import { useEffect } from "react";
import { cutSound, ringStars } from "@/audio";
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import type { ResultView } from "@/store/game";
import { BELL_PATH as BELL, STAR_PATH as STAR } from "@/ui/icons";

export function Result({ view }: { view: ResultView }) {
  const g = useGame.getState;
  const { res } = view;
  const isStage = res.mode === "stage";
  const count = isStage ? (res.stars ?? 0) : res.bell ? 1 : 0;
  const slots = isStage ? 3 : 1;
  const lines = [...res.lines, ...view.opened];
  // 결과 화면: 별 수만큼 종 (11-2). 별이 0.5초 간격으로 뜨는 것과 맞다. 복습은 금빛 종을 얻었을 때만 한 번
  useEffect(() => {
    cutSound();
    ringStars(count);
    return () => cutSound();
  }, [count]);
  return (
    <div className="result-box">
      <div className="res">
        <div className="rtitle">{view.title}</div>
        <div className="rstars" role="img" aria-label={isStage ? `별 ${count}개` : count ? "금빛 종" : "금빛 종 없음"}>
          {Array.from({ length: slots }, (_, i) => (
            <svg key={i} className={`${isStage ? "bigstar" : "bigbell"}${i < count ? " on" : ""}`} style={{ animationDelay: `${i * 0.5}s` }} viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
              <path d={isStage ? STAR : BELL} />
            </svg>
          ))}
        </div>
        {lines.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
        <div className="rbtns">
          <button type="button" className="btn" onClick={() => g().again()}>
            {L["L-17"].text}
          </button>
          {view.nextKey ? (
            <button type="button" className="btn" onClick={() => g().nextStage()}>
              {L["L-18"].text}
            </button>
          ) : null}
          <button type="button" className="btn sec" onClick={() => g().goTower()}>
            {L["L-19"].text}
          </button>
        </div>
      </div>
    </div>
  );
}
