"use client";
// 화면 바깥틀. 주소는 하나(/)이고 화면은 상태로 바꾼다 (설계서 9-1).
import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";
import { unlockSound } from "@/audio";
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { useReducedMotion } from "@/ui/useReducedMotion";
import { Meet } from "./Meet";
import { NotebookScreen } from "./NotebookScreen";
import { Play } from "./Play";
import { Playground } from "./Playground";
import { Result } from "./Result";
import { Settings } from "./Settings";
import { Title } from "./Title";
import { Tower } from "./Tower";
import { useBackButton } from "./useBackButton";

// 개발용 견본 화면은 NEXT_PUBLIC_ODO_DEV=1로 빌드했을 때만 들어간다. 꾸러미에는 코드째 빠진다.
const Specimen =
  process.env.NEXT_PUBLIC_ODO_DEV === "1" ? dynamic(() => import("@/ui/Specimen").then((m) => m.Specimen), { ssr: false }) : null;
const TypesSheet =
  process.env.NEXT_PUBLIC_ODO_DEV === "1" ? dynamic(() => import("@/ui/Specimen").then((m) => m.TypesSheet), { ssr: false }) : null;
const SizesView =
  process.env.NEXT_PUBLIC_ODO_DEV === "1" ? dynamic(() => import("@/ui/Specimen").then((m) => m.SizesView), { ssr: false }) : null;

const noop = () => () => {};
function useSearch(): string {
  return useSyncExternalStore(
    noop,
    () => window.location.search,
    () => "",
  );
}

function Game() {
  const ready = useGame((s) => s.ready);
  const screen = useGame((s) => s.screen);
  const run = useGame((s) => s.run);
  const serial = useGame((s) => s.serial);
  const result = useGame((s) => s.result);
  const meet = useGame((s) => s.meet);
  const settings = useGame((s) => s.save.settings);
  useEffect(() => {
    useGame.getState().init(window.location.search);
  }, []);
  // 소리: 켜고 끄는 것은 스토어가 소리 장치에 알린다. 여기서는 처음 누를 때 장치를 깨운다(브라우저는 누르기 전의 소리를 막는다)
  useEffect(() => {
    // 어떤 브라우저는 누르는 순간(pointerdown), 어떤 브라우저(iOS)는 뗀 뒤(touchend·click)에야 소리를 허락한다
    const wake = () => {
      if (useGame.getState().ready) unlockSound();
    };
    const kinds = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, wake, { passive: true, capture: true }));
    return () => kinds.forEach((k) => window.removeEventListener(k, wake, { capture: true }));
  }, []);
  useBackButton();
  const reduce = useReducedMotion(settings.reduceMotion);
  return (
    <main id="odo-app" className={reduce ? "reduce-motion" : ""}>
      {ready && screen !== "title" ? <h1 className="sr-only">{L["L-01"].text}</h1> : null}
      {!ready ? null : screen === "play" && run ? (
        <Play run={run} serial={serial} reduceSetting={settings.reduceMotion} koNames={settings.koNames} />
      ) : screen === "result" && result ? (
        <Result view={result} />
      ) : screen === "meet" && meet ? (
        <Meet key={meet.floor} floor={meet.floor} reduceSetting={settings.reduceMotion} koNames={settings.koNames} />
      ) : screen === "playground" ? (
        <Playground />
      ) : screen === "notebook" ? (
        <NotebookScreen />
      ) : screen === "settings" ? (
        <Settings />
      ) : screen === "tower" ? (
        <Tower />
      ) : (
        <Title />
      )}
    </main>
  );
}

export function App() {
  const search = useSearch();
  const dev = new URLSearchParams(search).get("dev");
  // 견본 화면은 개발 빌드에만 있다. 꾸러미에서는 ?dev=가 붙어도 그냥 게임이다(알 수 없는 값은 무시)
  const View = dev === "specimen" ? Specimen : dev === "sizes" ? SizesView : dev === "types" ? TypesSheet : null;
  if (!View) return <Game />;
  return (
    <div id="odo-app">
      <View />
    </div>
  );
}
