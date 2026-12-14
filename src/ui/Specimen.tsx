"use client";
// 견본 화면 (개발용): 열두 장조의 부채와 이름, 밤·물음표·불·쟁반·오선·건반 띠를 한눈에 본다.
// 설계서 16장 2단계의 확인에 쓰고, 꾸러미에는 NEXT_PUBLIC_ODO_DEV=1일 때만 들어간다.
import { fan, makeSheet, maj, name, STAGES } from "@/engine";
import type { Question, Slot } from "@/engine";
import { ClockBoard } from "./ClockBoard";
import { boardSide, screenLayout, wordsHeight } from "./geometry";
import { useViewport } from "./useViewport";
import { majorModel, postModel, preModel } from "./clockModel";
import { KeyboardStrip } from "./KeyboardStrip";
import { Staff } from "./Staff";

export { majorModel };

export const SPECIMEN_KEYS = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7];

export function Specimen() {
  return (
    <div style={{ height: "100dvh", overflowY: "auto", padding: 12, background: "var(--bg)" }}>
      <h1 className="font-title" style={{ fontSize: 22, color: "var(--navy)", margin: "4px 0 10px" }}>
        견본: 열다섯 장조의 부채
      </h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
        {SPECIMEN_KEYS.map((t) => (
          <section key={t} data-key={t} style={{ textAlign: "center" }}>
            <ClockBoard size={300} model={majorModel(t)} />
            <p className="font-body" style={{ margin: 0, fontSize: 13 }}>
              {maj(t)} · 부채 {fan(t).map(name).join(" ")}
            </p>
          </section>
        ))}
      </div>
      <h2 className="font-title" style={{ fontSize: 18, color: "var(--navy)", margin: "16px 0 6px" }}>
        오선과 건반 띠
      </h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7].map((s) => (
          <Staff key={s} sig={s} height={40} />
        ))}
        <KeyboardStrip lit={7} height={40} width={300} />
      </div>
    </div>
  );
}

/** 개발용: 지금 화면 크기에서 배치 가·다의 시계판을 실제 치수로 그린다. 브라우저에서 잰 값을 설계서 §9-3 표와 견준다 */
export function SizesView() {
  const vp = useViewport();
  const lay = screenLayout(vp.w, vp.h);
  const sideA = boardSide("board", lay);
  const sideD = boardSide("options", lay);
  const model = { ...majorModel(1), tray: [{ h: 7, names: ["D♭", "C♯"] }, { h: 9, names: ["E♭"] }, { h: 3, names: ["A"] }], gone: [7, 9, 3] };
  return (
    <div id="sizes" data-compact={lay.compact ? "1" : "0"} data-fixed={lay.fixed} data-words={wordsHeight(lay)} style={{ height: "100dvh", overflowY: "auto" }}>
      <div id="board-a" style={{ width: sideA, margin: "0 auto" }}>
        <ClockBoard size={sideA} model={model} />
      </div>
      <div id="board-d" style={{ width: sideD, margin: "0 auto" }}>
        <ClockBoard size={sideD} model={majorModel(1)} />
      </div>
    </div>
  );
}

/** 개발용: 문제 유형·변형마다 하나씩, 판정 전·등불·판정 뒤의 시계판을 늘어놓는다 */
export function TypesSheet() {
  const seen = new Set<string>();
  const picks: { stage: string; q: Question; slot: Slot }[] = [];
  for (const st of STAGES) {
    for (let round = 1; round <= 3; round++) {
      const sheet = makeSheet(st.id, round);
      sheet.questions.forEach((q, i) => {
        const k = `${q.type}/${q.variant}/${q.hide}`;
        if (seen.has(k)) return;
        seen.add(k);
        picks.push({ stage: st.id, q, slot: st.slots[i] });
      });
    }
  }
  return (
    <div style={{ height: "100dvh", overflowY: "auto", padding: 8, background: "var(--bg)" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 10 }}>
        {picks.map(({ stage, q, slot }) => {
          const pre = preModel(q, slot, false);
          const lamp = preModel(q, slot, true);
          const post = postModel(q, slot, 99);
          return (
            <section key={`${stage}-${q.type}-${q.variant}-${q.hide}`} data-type={q.type} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 6, background: "var(--panel)" }}>
              <p className="font-body" style={{ margin: "0 0 4px", fontSize: 12, lineHeight: 1.3 }}>
                <b>{stage} · {q.type} · {q.variant} · 가림 {q.hide}</b> [{q.input}/{q.layout}]
                <br />
                {q.prompt} {q.show?.kind === "text" ? `〔${q.show.text}〕` : q.show?.kind === "staff" ? `〔오선 ${q.show.sig}〕` : ""}
              </p>
              <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                {pre ? <ClockBoard size={150} model={pre} /> : <span style={{ fontSize: 12 }}>(시계판 없음)</span>}
                {lamp && lamp !== pre ? <ClockBoard size={150} model={lamp} /> : null}
                {post ? <ClockBoard size={150} model={post} /> : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
