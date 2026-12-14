// 휴대폰의 뒤로 가기 (설계서 9-1): 판에서는 ‘나가기 확인’, 그 밖의 화면에서는 탑으로 간다.
// 창이 떠 있으면 먼저 그 창을 닫는다. 처음 화면과 탑에서는 가로채지 않고 브라우저가 앱을 떠나게 둔다.
import type { GameState } from "@/store/game";

/** 이 화면에서 뒤로 가기를 가로채야 하는가 */
export const guarded = (s: Pick<GameState, "screen"> & Partial<Pick<GameState, "inspectId">>): boolean =>
  Boolean(s.inspectId) || (s.screen !== "title" && s.screen !== "tower");

export type BackResult = "inspect-close" | "note-close" | "exit-cancel" | "exit-ask" | "erase-cancel" | "tower" | "leave";

/** 뒤로 가기를 한 번 눌렀을 때 하는 일. 하고 난 일을 돌려준다 */
export function onBack(s: GameState): BackResult {
  if (s.inspectId !== null) {
    s.closeInspect();
    return "inspect-close";
  }
  if (s.screen === "play" && s.run !== null) {
    if (s.noteOpen) {
      s.closeNote();
      return "note-close";
    }
    if (s.exitAsk) {
      s.askExit(false);
      return "exit-cancel";
    }
    s.askExit(true);
    return "exit-ask";
  }
  if (s.screen === "settings" && s.eraseAsk) {
    s.askErase(false);
    return "erase-cancel";
  }
  if (!guarded(s)) return "leave";
  s.goTower();
  return "tower";
}
