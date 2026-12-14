"use client";
// 움직임 줄이기: 앱 설정이 켜짐/꺼짐으로 정해져 있으면 그것, 아니면 기기 설정을 따른다 (설계서 10-8, 15-1)
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void): () => void {
  const mq = window.matchMedia?.(QUERY);
  mq?.addEventListener("change", cb);
  return () => mq?.removeEventListener("change", cb);
}

/** 기기가 동작 줄이기를 켜 두었는가 */
export function useDeviceReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(QUERY).matches ?? false,
    () => false,
  );
}

/** 지금 움직임을 줄여야 하는가. setting은 저장한 설정(null이면 기기를 따른다) */
export function useReducedMotion(setting: boolean | null): boolean {
  const device = useDeviceReducedMotion();
  return setting ?? device;
}
