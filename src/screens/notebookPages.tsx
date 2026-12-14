"use client";
// 수첩 열 쪽의 내용 (설계서 4-4의 표). 표와 그림은 엔진의 자료(자리·조표·부채·화음의 표)에서 만들고,
// 글은 만나기 대본(MEETS)·풀이 틀(E)·수첩 설명(NOTEBOOK)에 있는 문장만 쓴다. 새 문장은 짓지 않는다.
import type { ReactNode } from "react";
import { canon, FLAT_ORDER, fmt, hour, htxt, koKey, maj, mnr, name, ORD, plate, QUAL3, RN, seventh, SHARP_ORDER, sig, SOL, triad, TWIN } from "@/engine";
import { MEETS } from "@/engine/copy";
import { TT } from "@/engine/texts";
import { emptyModel } from "@/ui/clockModel";
import type { ClockModel } from "@/ui/clockModel";
import { ClockBoard } from "@/ui/ClockBoard";
import { KeyboardStrip } from "@/ui/KeyboardStrip";
import { Staff } from "@/ui/Staff";
import { mj, named } from "./meetScenes";

/** 쪽 안의 그림이 알아서 맞추는 폭과 한글 이름 설정 */
export interface PageEnv {
  width: number;
  koNames: boolean;
}

const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const meet = (no: number, step: number): string => MEETS[no - 1].steps[step - 1].say;
const bsize = (e: PageEnv, max = 300): number => Math.max(200, Math.min(e.width - 40, max));

function Say({ children }: { children: ReactNode }) {
  return <p className="nsay">{children}</p>;
}

function Fig({ children, cap }: { children: ReactNode; cap?: ReactNode }) {
  return (
    <figure className="nfig">
      {children}
      {cap ? <figcaption>{cap}</figcaption> : null}
    </figure>
  );
}

interface Row {
  cells: ReactNode[];
  hl?: boolean;
  strong?: boolean;
}

function Table({ head, rows, cap }: { head: string[]; rows: Row[]; cap?: string }) {
  return (
    <table className="ntbl">
      {cap ? <caption>{cap}</caption> : null}
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={`${r.hl ? "hl" : ""}${r.strong ? " strong" : ""}`}>
            {r.cells.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 이름이 다 적힌 열두 자리 판. 5·6·7시에는 다른 이름을 작게 함께 적는다 */
function fullNames(): ClockModel {
  const m = emptyModel();
  for (let h = 0; h < 12; h++) m.names[h] = [plate(h), ...(h in TWIN ? [name(TWIN[h])] : [])];
  return m;
}

// ───────── 1쪽 열두 자리 ─────────
function Page1({ env }: { env: PageEnv }) {
  const rows: Row[] = range(0, 11).map((h) => {
    const t = canon(h);
    const tw = h in TWIN ? TWIN[h] : null;
    return {
      cells: [htxt(h), plate(h), tw === null ? "" : name(tw), tw === null ? sig(t) : `${sig(t)} · ${sig(tw)}`, tw === null ? mnr(t + 3) : `${mnr(t + 3)} · ${mnr(tw + 3)}`],
      hl: tw !== null,
    };
  });
  return (
    <>
      <Fig>
        <ClockBoard size={bsize(env)} model={fullNames()} koNames={env.koNames} reduceMotion />
      </Fig>
      <Table head={["자리", "이름", "다른 이름", "장조의 조표", "나란한 단조"]} rows={rows} />
    </>
  );
}

// ───────── 2쪽 5도 ─────────
function Page2({ env }: { env: PageEnv }) {
  const up = named([0, 1]);
  up.arrow = [0, 1];
  const down = named([0, 11]);
  down.arrow = [0, 11];
  const small = Math.max(120, Math.floor((Math.min(env.width, 420) - 56) / 2));
  return (
    <>
      <Fig>
        <KeyboardStrip lit={[7, 14]} height={40} width={Math.min(320, env.width - 40)} />
      </Fig>
      <Say>{meet(1, 2)}</Say>
      <Say>{meet(1, 3)}</Say>
      <div className="npair">
        <Fig cap="시계 방향은 5도 위">
          <ClockBoard size={small} model={up} koNames={env.koNames} reduceMotion />
        </Fig>
        <Fig cap="반시계 방향은 5도 아래">
          <ClockBoard size={small} model={down} koNames={env.koNames} reduceMotion />
        </Fig>
      </div>
    </>
  );
}

// ───────── 3쪽 자리와 조표 ─────────
function Page3() {
  const rows: Row[] = range(-7, 7).map((t) => ({
    cells: [sig(t), maj(t), htxt(hour(t))],
    hl: Math.abs(t) >= 5,
    strong: t === 0,
  }));
  return (
    <>
      <Say>12시에서 간 칸 수가 조표 수.</Say>
      <Say>오른쪽은 샵, 왼쪽은 플랫.</Say>
      <Table head={["조표", "장조", "자리"]} rows={rows} cap="쌍둥이 자리 5·6·7시" />
      <Say>{meet(2, 3)}</Say>
      <Say>{meet(2, 4)}</Say>
      <Say>{meet(2, 5)}</Say>
    </>
  );
}

// ───────── 4쪽 붙는 차례와 읽는 요령 ─────────
function Page4() {
  const order = (label: string, letters: string[]) => (
    <div className="nord" key={label}>
      <b>{label}</b>
      {letters.map((l, i) => (
        <span key={l + i} className="nl">
          {l}
        </span>
      ))}
    </div>
  );
  const cell = (t: number) => (
    <div className="nstaff" key={t}>
      <Staff sig={t} height={34} />
      <small>
        {maj(t)} {t === 0 ? "" : sig(t)}
      </small>
    </div>
  );
  return (
    <>
      <Say>{meet(2, 6)}</Say>
      {order("샵", SHARP_ORDER)}
      {order("플랫", FLAT_ORDER)}
      <h4 className="nh">샵</h4>
      <div className="ngrid">{[0, ...range(1, 7)].map(cell)}</div>
      <h4 className="nh">플랫</h4>
      <div className="ngrid">{range(1, 7).map((i) => cell(-i))}</div>
      <Say>{TT["T-21"]}</Say>
    </>
  );
}

// ───────── 5쪽 나란한조와 같은으뜸음조 ─────────
function Page5({ env }: { env: PageEnv }) {
  const pair = mj(0, { fan: true, solfege: true, small: true, label: "pair" });
  const same = mj(-3, { fan: true, solfege: true, small: true, label: "minor" });
  const sharp = mj(5, { fan: true, solfege: true, small: true, label: "pair" });
  const rows: Row[] = [8, 9, 10].map((m) => ({ cells: [htxt(hour(m)), mnr(m), sig(m - 3)] }));
  return (
    <>
      <Fig>
        <ClockBoard size={bsize(env)} model={pair} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{meet(3, 2)}</Say>
      <Say>{meet(3, 3)}</Say>
      <Fig>
        <ClockBoard size={bsize(env)} model={same} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{meet(3, 5)}</Say>
      <Fig>
        <ClockBoard size={bsize(env)} model={sharp} koNames={env.koNames} reduceMotion />
      </Fig>
      <Table head={["자리", "단조", "조표"]} rows={rows} />
    </>
  );
}

// ───────── 6쪽 부채와 일곱 식구 ─────────
function Page6({ env }: { env: PageEnv }) {
  const m = mj(0, { fan: true, solfege: true, small: true });
  const rows: Row[] = range(0, 6).map((i) => ({ cells: [ORD[i], SOL[i], RN[i], QUAL3[i], triad(0, i), seventh(0, i)], hl: i >= 3 && i <= 5 }));
  return (
    <>
      <Fig>
        <ClockBoard size={bsize(env)} model={m} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{meet(4, 1)}</Say>
      <Table head={["칸", "계이름", "화음 번호", "성질", "C장조", "7화음"]} rows={rows} />
      <Say>{meet(4, 2)}</Say>
      <Say>{meet(4, 3)}</Say>
      <Say>{meet(4, 4)}</Say>
      <Say>{meet(4, 5)}</Say>
      <Say>{meet(5, 4)}</Say>
    </>
  );
}

// ───────── 7쪽 가까운 조 ─────────
function Page7({ env }: { env: PageEnv }) {
  const m = mj(0, { fan: true, solfege: true, small: true, lit: [11, 0, 1], litMinor: [2, 3, 4] });
  const keys: { t: number; minor: boolean }[] = [
    { t: 0, minor: false },
    { t: 0, minor: true },
    { t: 1, minor: false },
    { t: 1, minor: true },
    { t: -1, minor: false },
    { t: -1, minor: true },
  ];
  const rows: Row[] = keys.map(({ t, minor }) => ({ cells: [minor ? mnr(t + 3) : maj(t), sig(t)], hl: t === 0 }));
  return (
    <>
      <Fig>
        <ClockBoard size={bsize(env)} model={m} koNames={env.koNames} reduceMotion />
      </Fig>
      <Table head={["조", "조표"]} rows={rows} />
      <Say>한 칸 멀어질 때마다 같은 음이 하나씩 준다</Say>
      <table className="ntbl nsteps">
        <tbody>
          <tr>
            <th scope="row">떨어진 칸</th>
            {range(0, 6).map((d) => (
              <td key={d}>{d}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">같은 음</th>
            {range(0, 6).map((d) => (
              <td key={d}>{7 - d}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  );
}

// ───────── 8쪽 5도 진행 ─────────
function Page8({ env }: { env: PageEnv }) {
  const two = mj(0, { fan: true, solfege: true, chain: [2, 1, 0] });
  const seven = mj(0, { fan: true, solfege: true, chain: [11, 5, 4, 3, 2, 1, 0], arrow: [11, 5] });
  const line = (slots: number[]) => slots.map((s) => seventh(0, s)).join(" – ");
  return (
    <>
      <Say>{meet(5, 2)}</Say>
      <Fig cap={line([3, 2, 1])}>
        <ClockBoard size={bsize(env)} model={two} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{meet(5, 3)}</Say>
      <Say>{meet(5, 5)}</Say>
      <Fig cap={line([0, 6, 5, 4, 3, 2, 1])}>
        <ClockBoard size={bsize(env)} model={seven} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{meet(5, 6)}</Say>
      <Say>한 번만 나오는 세온음</Say>
      <ul className="nchips" aria-label="7화음의 종류">
        {[0, 6, 5, 4, 3, 2, 1].map((s) => (
          <li key={s}>
            {seventh(0, s)}
            <small>{RN[s]}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

// ───────── 9쪽 한글 조 이름 ─────────
const KO_ORDER = [0, 1, 2, 3, 4, 5, -7, 6, -6, -5, 7, -4, -3, -2, -1];
function Page9() {
  const rows: Row[] = KO_ORDER.map((t) => ({ cells: [sig(t), `${maj(t)} = ${koKey(t)}`, `${mnr(t + 3)} = ${koKey(t + 3, true)}`] }));
  return <Table head={["조표", "장조", "단조"]} rows={rows} />;
}

// ───────── 10쪽 더 알아보기 ─────────
function Page10({ env }: { env: PageEnv }) {
  const e36 = fmt(TT["E-36"], { H: htxt(hour(3)), X: `${name(3)}7`, Y: triad(0, 3) });
  const e37 = fmt(TT["E-37"], { H: htxt(hour(-3)), X: `${name(3)}7`, Y: `${name(-3)}7` });
  const e38 = fmt(TT["E-38"], { H: htxt(hour(0)), K: maj(0), X: `${name(-5)}7`, V: `${name(1)}7` });
  const chain = [4, 3, 2, 1].map((n) => `${name(n)}7`).join(" – ") + ` – ${name(0)}`;
  const e33 = fmt(TT["E-33"], { P: chain });
  const sec = mj(0, { fan: true, solfege: true, lit: [3, 2], arrow: [3, 2] });
  const tri = mj(0, { fan: true, solfege: true, lit: [3, 9], arrow: [3, 9] });
  const sub = mj(0, { fan: true, solfege: true, lit: [7, 1, 0], arrow: [7, 0] });
  const chn = mj(0, { fan: true, solfege: true, chain: [4, 3, 2, 1, 0] });
  const sz = bsize(env, 260);
  return (
    <>
      <h4 className="nh">끼어드는 종</h4>
      <Fig>
        <ClockBoard size={sz} model={sec} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{e36}</Say>
      <h4 className="nh">맞은편 종</h4>
      <Fig>
        <ClockBoard size={sz} model={tri} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{e37}</Say>
      <Fig>
        <ClockBoard size={sz} model={sub} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{e38}</Say>
      <h4 className="nh">딸림7화음 사슬</h4>
      <Fig>
        <ClockBoard size={sz} model={chn} koNames={env.koNames} reduceMotion />
      </Fig>
      <Say>{e33}</Say>
    </>
  );
}

export function NotebookPage({ no, env }: { no: number; env: PageEnv }) {
  switch (no) {
    case 1:
      return <Page1 env={env} />;
    case 2:
      return <Page2 env={env} />;
    case 3:
      return <Page3 />;
    case 4:
      return <Page4 />;
    case 5:
      return <Page5 env={env} />;
    case 6:
      return <Page6 env={env} />;
    case 7:
      return <Page7 env={env} />;
    case 8:
      return <Page8 env={env} />;
    case 9:
      return <Page9 />;
    default:
      return <Page10 env={env} />;
  }
}
