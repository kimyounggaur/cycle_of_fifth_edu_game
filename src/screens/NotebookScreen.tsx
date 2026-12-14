"use client";
// 아래 메뉴의 수첩 화면
import { useGame } from "@/store/game";
import { NotebookView } from "./Notebook";
import { Shell } from "./Shell";

export function NotebookScreen() {
  const save = useGame((s) => s.save);
  const open = useGame((s) => s.links.open);
  return (
    <Shell active="notebook">
      <NotebookView save={save} open={open} koNames={save.settings.koNames} />
    </Shell>
  );
}
