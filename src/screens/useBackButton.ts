"use client";
// 휴대폰의 뒤로 가기를 브라우저 기록(History API)으로 받는다. 주소는 그대로(/)이고 화면은 상태로 바꾼다.
// 판·결과·만나기·놀이터·수첩·설정에 들어가면 ‘받침’ 기록을 하나 쌓아 두고, 뒤로 가기가 그 받침을 꺼내면 onBack이 할 일을 한다.
// 처음 화면과 탑에서는 받침을 쌓지 않으므로 뒤로 가기가 곧바로 앱(페이지)을 떠난다.
import { useEffect } from "react";
import { guarded, onBack } from "@/game/back";
import { useGame } from "@/store/game";

const isSentinel = (state: unknown): boolean => typeof state === "object" && state !== null && (state as { odo?: unknown }).odo === 1;

export function useBackButton(): void {
  useEffect(() => {
    // 새로 고쳐도 받침 위에 서 있을 수 있다
    let pushed = isSentinel(window.history.state);
    // 어떤 브라우저는 사용자가 한 번도 누르지 않은 페이지가 쌓은 기록을 뒤로 가기에서 건너뛴다. 처음 누른 뒤에 쌓는다
    const touched = (): boolean => navigator.userActivation?.hasBeenActive ?? true;

    const ensure = () => {
      const s = useGame.getState();
      if (!s.ready || pushed || !guarded(s) || !touched()) return;
      try {
        window.history.pushState({ odo: 1 }, "");
        pushed = true;
      } catch {
        /* 기록을 쌓을 수 없는 환경이면 뒤로 가기는 브라우저 기본대로 */
      }
    };

    const onPop = () => {
      // 앞으로 가기로 받침에 다시 올라온 경우: 할 일은 없다
      if (isSentinel(window.history.state)) {
        pushed = true;
        return;
      }
      pushed = false;
      const r = onBack(useGame.getState());
      if (r === "leave") window.history.back(); // 받침만 남아 있던 처음 화면·탑: 한 번에 떠난다
      else ensure(); // 판에 그대로 있으면 받침을 다시 쌓는다
    };

    const unsub = useGame.subscribe(ensure);
    window.addEventListener("popstate", onPop);
    // 수업 링크로 바로 판을 연 경우는 아직 누른 적이 없으므로 첫 누름 뒤에 쌓는다
    const kinds = ["pointerup", "touchend", "click", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, ensure, { passive: true, capture: true }));
    ensure();
    return () => {
      unsub();
      window.removeEventListener("popstate", onPop);
      kinds.forEach((k) => window.removeEventListener(k, ensure, { capture: true }));
    };
  }, []);
}
