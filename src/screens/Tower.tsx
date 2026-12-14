"use client";
/* eslint-disable @next/next/no-img-element -- 정적 내보내기에서 사용되는 최적화된 로컬 WebP */
// 탑 화면 (설계서 4-1, 9-1): 맨 위에 꼭대기 방, 그 아래로 5층부터 1층까지.
// 층마다 층 이름, [만나기], 판 셋(별 표시, 잠긴 판은 자물쇠), [태엽 감기](금빛 종 표시). 아래 메뉴는 Shell이 붙인다.
import { useEffect, useRef, useState } from "react";
import { STAGE, STAGES } from "@/engine";
import { L } from "@/engine/copy";
import { fromKey, toKey } from "@/game/ids";
import { isFloorOpen, isReviewOpen, isStageOpen, nextTarget, stageTitle, starsOf } from "@/game/progress";
import { useGame } from "@/store/game";
import { BellIcon, LockIcon, PropIcon, StarIcon } from "@/ui/icons";
import { ModelInspect } from "@/ui/ModelInspect";
import { Shell } from "./Shell";
import styles from "./Scenes.module.css";

const FLOOR_LABEL: Record<number, string> = { 1: "L-47", 2: "L-48", 3: "L-49", 4: "L-50", 5: "L-51", 6: "L-52" };
const FLOORS = [5, 4, 3, 2, 1];
const ART = "/assets/odo3d/";
const FLOOR_ART: Record<number, string> = {
  1: "05_clock_dial", 2: "10_signature_gear", 3: "04_lala_owl", 4: "02_clockwork_room", 5: "15_winding_key", 6: "11_golden_bell",
};

/** 층의 음악 학습 도구를 나타내는 장식. 진행 상태와 상호작용은 기존 버튼이 맡는다. */
function FloorTitle({ floor }: { floor: number }) {
  return (
    <div className={styles.floorTitle}>
      <img className={styles.floorArt} src={ART + FLOOR_ART[floor] + ".webp"} alt="" width={42} height={42} draggable={false} />
      <h2 id={`fl-${floor}`}>{L[FLOOR_LABEL[floor]].text}</h2>
    </div>
  );
}

function ArchitectureCards() {
  return (
    <section className={styles.mapArt} aria-label="시계탑과 태엽 공방 3D 둘러보기">
      <div className={styles.mapScene}>
        <img src={ART + "01_clocktower.webp"} alt="" width={110} height={110} loading="lazy" draggable={false} />
        <ModelInspect model="tower" label="시계탑 3D" className={styles.mapInspect} />
      </div>
      <div className={styles.mapScene}>
        <img src={ART + "02_clockwork_room.webp"} alt="" width={110} height={110} loading="lazy" draggable={false} />
        <ModelInspect model="workshop" label="태엽 공방 3D" className={styles.mapInspect} />
      </div>
    </section>
  );
}

/** 눌러서 까닭을 보는 글: 잠긴 판 L-53, 잠긴 복습 L-54 */
interface Note {
  floor: number;
  lines: string[];
}

function StageTile({ stageKey, current, wide, onLocked }: { stageKey: string; current: boolean; wide?: boolean; onLocked: (key: string) => void }) {
  const save = useGame((s) => s.save);
  const open = useGame((s) => s.links.open);
  const startStage = useGame((s) => s.startStage);
  const isOpen = isStageOpen(save, stageKey, open);
  const n = starsOf(save, stageKey);
  const st = STAGE[fromKey(stageKey)];
  const label = isOpen ? `${stageTitle(stageKey)}, 별 ${n}개` : `${stageTitle(stageKey)}, ${L["L-53"].text}`;
  return (
    <button
      type="button"
      className={`stage${current ? " next" : ""}${wide ? " wide" : ""}`}
      data-stage={stageKey}
      data-stars={isOpen ? n : undefined}
      data-locked={isOpen ? undefined : "true"}
      aria-disabled={isOpen ? undefined : true}
      aria-label={label}
      onClick={() => (isOpen ? startStage(stageKey) : onLocked(stageKey))}
    >
      {stageKey === "top" ? null : <b className="sn">{stageKey}</b>}{" "}
      <span className="nm">{st.name}</span>
      <span className="sr" aria-hidden="true">
        {isOpen ? (
          [1, 2, 3].map((i) => <StarIcon key={i} on={i <= n} size={16} />)
        ) : (
          <LockIcon size={18} />
        )}
      </span>
    </button>
  );
}

function ReviewButton({ floor, onLocked }: { floor: number; onLocked: (floor: number) => void }) {
  const save = useGame((s) => s.save);
  const startReview = useGame((s) => s.startReview);
  const isOpen = isReviewOpen(save, floor);
  const bell = save.bells.includes(floor);
  const label = `${floor}층 ${L["L-23"].text}${bell ? ", 금빛 종" : ""}${isOpen ? "" : `, ${L["L-54"].text}`}`;
  return (
    <button
      type="button"
      className={`review${bell ? " gold" : ""}`}
      data-review={floor}
      data-bell={bell ? "true" : undefined}
      data-locked={isOpen ? undefined : "true"}
      aria-disabled={isOpen ? undefined : true}
      aria-label={label}
      onClick={() => (isOpen ? startReview(floor) : onLocked(floor))}
    >
      {isOpen ? (bell ? <BellIcon on size={24} /> : <PropIcon name="key" size={24} />) : <LockIcon size={18} />}
      <span>{L["L-23"].text}</span>
    </button>
  );
}

export function Tower() {
  const save = useGame((s) => s.save);
  const open = useGame((s) => s.links.open);
  const startMeet = useGame((s) => s.startMeet);
  const [note, setNote] = useState<Note | null>(null);
  const target = nextTarget(save, open);
  const targetFloor = target === null ? null : STAGE[fromKey(target)].floor;
  const curRef = useRef<HTMLElement | null>(null);

  // 들어오면 지금 할 판이 있는 층이 보이게 한다
  useEffect(() => {
    curRef.current?.scrollIntoView({ block: "center" });
  }, []);

  const keysOf = (floor: number) => STAGES.filter((s) => s.floor === floor).map((s) => toKey(s.id));
  /** 지금 할 층에는 처음부터 까닭을 한 줄씩 보여 준다 (잠긴 판이 있으면 L-53, 잠긴 복습이면 L-54) */
  const defaultNote = (floor: number): string[] => {
    const lines: string[] = [];
    if (keysOf(floor).some((k) => !isStageOpen(save, k, open))) lines.push(L["L-53"].text);
    if (floor <= 5 && !isReviewOpen(save, floor)) lines.push(L["L-54"].text);
    return lines;
  };
  const noteLines = (floor: number): string[] => (note !== null && note.floor === floor ? note.lines : floor === targetFloor ? defaultNote(floor) : []);
  const lockedStage = (key: string) => {
    const floor = STAGE[fromKey(key)].floor;
    setNote({ floor, lines: [L["L-53"].text] });
  };
  const lockedReview = (floor: number) => setNote({ floor, lines: [L["L-54"].text] });

  const topKey = "top";
  return (
    <Shell active="tower">
      <div className={`tower ${styles.map}`} id="tower">
        <ArchitectureCards />
        <section className="floor-card topcard" aria-labelledby="fl-6" data-floor={6} ref={targetFloor === 6 ? curRef : undefined}>
          <div className="roof" aria-hidden="true" />
          <div className="floor-head">
            <FloorTitle floor={6} />
          </div>
          <div className="stage-row one">
            <StageTile stageKey={topKey} current={target === topKey} wide onLocked={lockedStage} />
          </div>
          <FloorNote lines={noteLines(6)} />
        </section>
        {FLOORS.map((f) => {
          const keys = keysOf(f);
          const floorOpen = isFloorOpen(save, f, open);
          return (
            <section className="floor-card" key={f} aria-labelledby={`fl-${f}`} data-floor={f} ref={targetFloor === f ? curRef : undefined}>
              <div className="floor-head">
                <FloorTitle floor={f} />
                <button type="button" className="meet" data-meet={f} disabled={!floorOpen} onClick={() => startMeet(f)}>
                  {L["L-24"].text}
                </button>
              </div>
              <div className="stage-row">
                {keys.map((k) => (
                  <StageTile key={k} stageKey={k} current={k === target} onLocked={lockedStage} />
                ))}
              </div>
              <ReviewButton floor={f} onLocked={lockedReview} />
              <FloorNote lines={noteLines(f)} />
            </section>
          );
        })}
      </div>
    </Shell>
  );
}

function FloorNote({ lines }: { lines: string[] }) {
  return (
    <div className="floor-note" role="status">
      {lines.map((t) => (
        <p key={t}>
          <LockIcon size={14} />
          <span>{t}</span>
        </p>
      ))}
    </div>
  );
}
