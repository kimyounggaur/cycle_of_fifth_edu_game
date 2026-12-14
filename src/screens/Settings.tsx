"use client";
// 설정 화면 (설계서 9-1, 13-2): 소리, 한글 조 이름 함께 보기, 움직임 줄이기, 기록 지우기.
// 글은 모두 12장 L-08, L-37~L-43, L-57에서 가져온다.
import { useEffect } from "react";
import { L } from "@/engine/copy";
import { motionSetting } from "@/game/settings";
import { effectiveSound, useGame } from "@/store/game";
import { CheckIcon, LockIcon } from "@/ui/icons";
import { useDeviceReducedMotion, useReducedMotion } from "@/ui/useReducedMotion";
import { Shell } from "./Shell";

/** 켜고 끄는 줄 하나: 줄 전체가 누르는 칸이다(44px 이상) */
function Row({ id, label, on, onChange }: { id: string; label: string; on: boolean; onChange: (next: boolean) => void }) {
  return (
    <li>
      <button type="button" role="switch" aria-checked={on} className={`set-row${on ? " on" : ""}`} data-set={id} onClick={() => onChange(!on)}>
        <span className="set-label">{label}</span>
        <span className="sw" aria-hidden="true">
          <span className="sw-knob">{on ? <CheckIcon size={16} /> : null}</span>
        </span>
      </button>
    </li>
  );
}

function EraseModal() {
  const g = useGame.getState;
  // 키보드의 Esc도 ‘그만두기’
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") g().askErase(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [g]);
  return (
    <div className="modal" role="presentation">
      <div className="card" role="alertdialog" aria-modal="true" aria-label={L["L-41"].text} data-modal="erase">
        <p>{L["L-41"].text}</p>
        <div className="rbtns">
          <button type="button" className="btn sec" autoFocus data-erase="cancel" onClick={() => g().askErase(false)}>
            {L["L-43"].text}
          </button>
          <button type="button" className="btn" data-erase="ok" onClick={() => g().eraseAll()}>
            {L["L-42"].text}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  const g = useGame.getState;
  const save = useGame((s) => s.save);
  const soundOn = useGame(effectiveSound);
  const storageOk = useGame((s) => s.storageOk);
  const eraseAsk = useGame((s) => s.eraseAsk);
  const deviceReduce = useDeviceReducedMotion();
  const reduce = useReducedMotion(save.settings.reduceMotion);
  return (
    <Shell active="settings">
      <div className="set" data-screen="settings">
        <h2 className="set-h">{L["L-08"].text}</h2>
        <ul className="set-list">
          <Row id="sound" label={L["L-37"].text} on={soundOn} onChange={(on) => g().setSound(on)} />
          <Row id="koNames" label={L["L-38"].text} on={save.settings.koNames} onChange={(on) => g().setSettings({ koNames: on })} />
          <Row
            id="reduceMotion"
            label={L["L-39"].text}
            on={reduce}
            // 기기가 정한 값과 같아지면 ‘기기 설정을 따름’(null)으로 돌아간다. 다르면 앱이 정한 값으로 적는다
            onChange={(on) => g().setSettings({ reduceMotion: motionSetting(on, deviceReduce) })}
          />
        </ul>
        <button type="button" className="set-erase" data-set="erase" onClick={() => g().askErase(true)}>
          {L["L-40"].text}
        </button>
        {storageOk ? null : (
          <p className="set-note" role="status" data-set="nostore">
            <LockIcon size={16} />
            <span>{L["L-57"].text}</span>
          </p>
        )}
      </div>
      {eraseAsk ? <EraseModal /> : null}
    </Shell>
  );
}
