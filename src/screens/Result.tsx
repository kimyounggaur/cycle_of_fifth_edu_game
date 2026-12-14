"use client";
// 결과 화면 (설계서 9-1): 별(종이 별 수만큼 울림), 말, [다시 하기] [다음 판] [탑으로]
import { useEffect } from "react";
import { cutSound, ringStars } from "@/audio";
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import type { ResultView } from "@/store/game";
import { BellIcon, StarIcon } from "@/ui/icons";
import { Odo } from "@/ui/Odo";
import styles from "./RemasterProps.module.css";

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
    <div className={"result-box " + styles.resultScene}>
      <div className={"res " + styles.resultCard}>
        <div className={styles.rewardPortrait} aria-hidden="true"><Odo size={72} /></div>
        <div className="rtitle">{view.title}</div>
        <div className="rstars" role="img" aria-label={isStage ? `별 ${count}개` : count ? "금빛 종" : "금빛 종 없음"}>
          {Array.from({ length: slots }, (_, i) => (
            isStage ? (
              <StarIcon key={i} size={64} on={i < count} className="bigstar" style={{ animationDelay: `${i * 0.5}s` }} />
            ) : (
              <BellIcon key={i} size={76} on={i < count} className="bigbell" style={{ animationDelay: `${i * 0.5}s` }} />
            )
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
