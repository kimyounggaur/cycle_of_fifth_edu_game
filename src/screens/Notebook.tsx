"use client";
// 수첩 (설계서 4-4, 9-1): 쪽 목록과 쪽 내용. 열리지 않은 쪽은 흐리게 보이고 눌러도 열리지 않는다.
// 판을 하는 중에 펴면 도움으로 센다(R-12): 그 일은 스토어의 openNote가 맡고, 여기는 보여 주기만 한다.
import { useState } from "react";
import { L, NOTEBOOK } from "@/engine/copy";
import { isPageOpen } from "@/game/progress";
import type { Save } from "@/game/save";
import { useViewport } from "@/ui/useViewport";
import { PropIcon } from "@/ui/icons";
import styles from "./RemasterProps.module.css";
import { NotebookPage } from "./notebookPages";

export function NotebookView({ save, open, koNames, footer }: { save: Save; open: number; koNames: boolean; footer?: React.ReactNode }) {
  const vp = useViewport();
  const [page, setPage] = useState<number | null>(null);
  const cur = page === null ? null : NOTEBOOK[page - 1];
  const env = { width: Math.min(vp.w, 420), koNames };
  return (
    <div className={"nbk " + styles.book} data-page={page ?? 0}>
      <header className="nbk-head">
        {cur ? (
          <button type="button" className="nbk-back" aria-label={L["L-07"].text} onClick={() => setPage(null)}>
            ‹
          </button>
        ) : <PropIcon name="notebook" size={36} className={styles.bookHeadArt} />}
        <h2>{cur ? `${cur.no}. ${cur.title}` : L["L-07"].text}</h2>
      </header>
      <div className="nbk-body" key={page ?? 0} {...(cur ? { tabIndex: 0, role: "region", "aria-label": cur.title } : {})}>
        {cur ? (
          <NotebookPage no={cur.no} env={env} />
        ) : (
          <ol className="nbk-list">
            {NOTEBOOK.map((p) => {
              const ok = isPageOpen(save, p.no, open);
              return (
                <li key={p.no}>
                  <button type="button" className="nbk-row" data-nb={p.no} aria-disabled={ok ? undefined : "true"} onClick={ok ? () => setPage(p.no) : undefined}>
                    <span className="no">{p.no}</span>
                    <span className="tt">
                      {p.title}
                      {ok ? null : <small>{p.opensAt}</small>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {footer}
    </div>
  );
}
