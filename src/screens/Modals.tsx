"use client";
// 창들: 판을 하는 중에 펴는 수첩. 닫는 단추는 ‘계속하기’다(L-46).
import { L } from "@/engine/copy";
import { useGame } from "@/store/game";
import { NotebookView } from "./Notebook";

export function NotebookModal({ onClose }: { onClose: () => void }) {
  const save = useGame((s) => s.save);
  const open = useGame((s) => s.links.open);
  return (
    <div className="modal" role="presentation">
      <div className="card nbcard" role="dialog" aria-modal="true" aria-label={L["L-14"].text}>
        <NotebookView
          save={save}
          open={open}
          koNames={save.settings.koNames}
          footer={
            <button type="button" className="btn nbk-close" autoFocus onClick={onClose}>
              {L["L-46"].text}
            </button>
          }
        />
      </div>
    </div>
  );
}
