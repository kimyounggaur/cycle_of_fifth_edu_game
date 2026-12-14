"use client";
// 화면에 보이는 영역의 크기(px). 화면을 돌리거나 주소창이 접히면 다시 계산한다 (설계서 9-2).
import { useSyncExternalStore } from "react";

function subscribe(cb: () => void): () => void {
  window.addEventListener("resize", cb);
  window.addEventListener("orientationchange", cb);
  const vv = window.visualViewport;
  vv?.addEventListener("resize", cb);
  return () => {
    window.removeEventListener("resize", cb);
    window.removeEventListener("orientationchange", cb);
    vv?.removeEventListener("resize", cb);
  };
}

const client = () => `${Math.round(window.innerWidth)}x${Math.round(window.innerHeight)}`;
const server = () => "390x664"; // 미리 만들어 둘 때만 쓰는 값

export function useViewport(): { w: number; h: number } {
  const s = useSyncExternalStore(subscribe, client, server);
  const [w, h] = s.split("x").map(Number);
  return { w, h };
}
