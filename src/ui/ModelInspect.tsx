"use client";
/* eslint-disable @next/next/no-img-element -- Locally optimized WebP model posters in a static export. */

import { Component, lazy, Suspense, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import styles from "./ModelInspect.module.css";

const ModelCanvas = lazy(() => import("./ModelCanvas"));

class ViewerBoundary extends Component<{ children: ReactNode; poster: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className={styles.poster}><img src={this.props.poster} alt="" /><span role="status">모형 그림으로 보여 드려요.</span></div>
      : this.props.children;
  }
}

export type InspectModel = "tower" | "workshop" | "playground";

const MODELS = {
  tower: { name: "오도의 시계탑", file: "01_clocktower" },
  workshop: { name: "태엽 공방", file: "02_clockwork_room" },
  playground: { name: "종 연주 놀이터", file: "17_bell_playground" },
} as const;

/** The playable lessons never depend on WebGL. Only mount the optional viewer when opened. */
export function ModelInspect({ model, label = "3D 보기", className = "" }: { model: InspectModel; label?: string; className?: string }) {
  const spec = MODELS[model];
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);
  const close = () => dialog.current?.close();
  const open = () => {
    if (!dialog.current?.open) {
      dialog.current?.showModal();
      setActive(true);
    }
  };
  const poster = `/assets/odo3d/${spec.file}.webp`;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${styles.trigger} ${className}`}
        aria-label={`${spec.name} 3D 보기`}
        aria-haspopup="dialog"
        onClick={(event) => { event.stopPropagation(); open(); }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z" />
          <path d="m3 7 9 5 9-5M12 12v10" />
        </svg>
        <span>{label}</span>
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={titleId}
        onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}
        onClose={() => { setActive(false); trigger.current?.focus({ preventScroll: true }); }}
      >
        <div className={styles.body}>
          <header className={styles.head}>
            <div>
              <h2 id={titleId}>{spec.name}</h2>
              <p>입체 모형을 살펴보세요</p>
            </div>
            <button type="button" className={styles.close} onClick={close} aria-label="3D 보기 닫기">✕</button>
          </header>
          {active ? (
            <ViewerBoundary poster={poster}>
            <Suspense fallback={<div className={styles.poster}><img src={poster} alt="" /><span role="status">모형을 준비하고 있어요</span></div>}>
              <ModelCanvas url={`/assets/odo3d/models/${spec.file}.glb`} poster={poster} name={spec.name} />
            </Suspense>
            </ViewerBoundary>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
