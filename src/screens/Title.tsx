"use client";
// 오도와 라라가 살고 있는 시계탑 — 학습 규칙과 분리된 3D 렌더 장면.
/* eslint-disable @next/next/no-img-element -- 정적 내보내기에서 사용되는 최적화된 로컬 WebP */
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { ModelInspect } from "@/ui/ModelInspect";
import styles from "./Title.module.css";

const ART = "/assets/odo3d/";

function TowerDrawing() {
  return (
    <div className={styles.tower} aria-hidden="true">
      <div className={styles.halo} />
      <div className={styles.ground} />
      <img className={styles.towerArt} src={ART + "01_clocktower.webp"} alt="" width={720} height={720} fetchPriority="high" draggable={false} />
      <img className={styles.odoArt} src={ART + "03_odo_cuckoo.webp"} alt="" width={256} height={256} draggable={false} />
      <img className={styles.lalaArt} src={ART + "04_lala_owl.webp"} alt="" width={256} height={256} draggable={false} />
      <i className={styles.sparkOne} />
      <i className={styles.sparkTwo} />
      <i className={styles.sparkThree} />
    </div>
  );
}

export function Title() {
  const g = useGame.getState;
  const save = useGame((s) => s.save);
  const hasRecord = Object.keys(save.stars).length > 0 || Object.keys(save.rounds).length > 0 || save.meets.length > 0;
  return (
    <div className={`title-box ${styles.start}`}>
      <TowerDrawing />
      <div className="hero">
        <h1>{L["L-01"].text}</h1>
        <p>{L["L-02"].text}</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className="btn" onClick={() => g().goTower()}>
          {hasRecord ? L["L-04"].text : L["L-03"].text}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
            <path d="M6 3l6 6-6 6" fill="none" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <ModelInspect model="tower" label="3D 보기" className={styles.inspect} />
      </div>
    </div>
  );
}
