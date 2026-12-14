"use client";
// 탑·놀이터·수첩·설정이 함께 쓰는 틀: 위는 내용(스크롤), 아래는 아래 메뉴(설계서 4-1, 9-1)
import type { ReactNode } from "react";
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import type { MenuId } from "@/store/game";
import { MenuIcon } from "@/ui/icons";

const ITEMS: { id: MenuId; label: string }[] = [
  { id: "tower", label: "L-05" },
  { id: "playground", label: "L-06" },
  { id: "notebook", label: "L-07" },
  { id: "settings", label: "L-08" },
];

/** 지금까지 만들어진 화면. 단계마다 하나씩 켠다 */
const READY: Record<MenuId, boolean> = { tower: true, playground: true, notebook: true, settings: true };

export function Shell({ active, children }: { active: MenuId; children: ReactNode }) {
  const go = useGame((s) => s.go);
  return (
    <div className="shell">
      <div className="shell-main">{children}</div>
      <nav className="menu" aria-label="아래 메뉴">
        {ITEMS.map((it) => (
          <button
            key={it.id}
            type="button"
            className={`menu-btn${it.id === active ? " on" : ""}`}
            data-menu={it.id}
            aria-current={it.id === active ? "page" : undefined}
            disabled={!READY[it.id]}
            onClick={() => go(it.id)}
          >
            <MenuIcon name={it.id} />
            <span>{L[it.label].text}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
