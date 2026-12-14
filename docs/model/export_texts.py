# -*- coding: utf-8 -*-
"""규칙 모형의 문장 표를 타입스크립트 표로 뽑는다 (직접 옮기다 생기는 오타를 막으려고 기계로 한다).
쓰는 법: cd docs/model && python3 export_texts.py ../../src/engine
만드는 파일: texts.ts (주문 J · 할 일 H · 안내 T · 풀이 E), words.ts (낱말 W), copy.ts (그 밖 F · 단추 L · 만나기 · 수첩)
문장을 고치려면 model.py / extra.py를 고친 뒤 이 스크립트와 export_golden.py를 다시 돌린다."""
import json
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model as m
import extra as x

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
HEAD = "// 생성: docs/model/export_texts.py (규칙 모형 model.py·extra.py의 표). 직접 고치지 않는다.\n"


def s(v):
    return json.dumps(v, ensure_ascii=False)


def table(name, d, typ="Record<string, string>", doc=""):
    lines = [f"export const {name}: {typ} = {{"]
    for k, v in d.items():
        lines.append(f"  {s(k)}: {s(v)},")
    lines.append("};")
    return (f"/** {doc} */\n" if doc else "") + "\n".join(lines) + "\n"


# ---- texts.ts
jt = {k: v for k, v in m.JT.items()}
tt = {k: v for k, v in m.TT.items()}
assert len([k for k in tt if k.startswith("T-")]) == 84 and len([k for k in tt if k.startswith("E-")]) == 38
assert len(jt) == 41
todo_map = [("보기", "choice", "H-01"), ("칸", "cell", "H-02"), ("칸들", "cells", "H-03"), ("차례", "sequence", "H-04"),
            ("톱니", "signature", "H-05"), ("쟁반", "tray", "H-06"), ("작은바늘", "smallHand", "H-07"), ("큰바늘", "bigHand", "H-08")]
assert set(k for k, _, _ in todo_map) == set(m.TODO)
h_lines = ["export const H: Record<TodoKey, string> = {"]
for ko, en, hid in todo_map:
    h_lines.append(f"  {en}: {s(m.TODO[ko])}, // {hid}")
h_lines.append("};")
texts = HEAD + """
/** 할 일(H)을 고르는 열쇠: 입력 종류, 그리고 칸 입력 가운데 작은 바늘·큰 바늘 자리를 물을 때 */
export type TodoKey = "choice" | "cell" | "cells" | "sequence" | "signature" | "tray" | "smallHand" | "bigHand";

""" + table("JT", jt, doc="주문 틀 J-01~J-41 (12-2)") + "\n" + "\n".join(h_lines) + "\n\n" + \
    table("TT", tt, doc="안내 T-01~T-84(12-4)와 풀이 틀 E-01~E-38(12-5)") 
open(os.path.join(OUT, "texts.ts"), "w", encoding="utf-8").write(texts)

# ---- words.ts
w_lines = [HEAD, "export interface Word {",
           "  id: string;", "  floor: number;", "  prompt: string;", "  /** 보기: 첫째가 정답 */", "  options: string[];",
           "  hint: string;", "  reveal: string;", "}", "", "export const WORDS: Word[] = ["]
for wid, unit, prompt, opts, hint, exp in m.WORDS:
    w_lines.append(f"  {{ id: {s(wid)}, floor: {unit}, prompt: {s(prompt)}, options: {s(opts)}, hint: {s(hint)}, reveal: {s(exp)} }},")
w_lines.append("];")
w_lines.append("")
w_lines.append("export const WORD: Record<string, Word> = Object.fromEntries(WORDS.map((w) => [w.id, w]));")
open(os.path.join(OUT, "words.ts"), "w", encoding="utf-8").write("\n".join(w_lines) + "\n")

# ---- copy.ts
c = [HEAD]
c.append("/** 판정 밖의 문장 F-01~F-19 (12-6) */")
c.append("export const F: Record<string, string> = {")
for fid, when, text in x.FEED:
    c.append(f"  {s(fid)}: {s(text)}, // {when}")
c.append("};\n")
c.append("/** 단추와 이름표 L-01~L-57 (12-7). 쓰는 곳과 글 */")
c.append("export const L: Record<string, { where: string; text: string }> = {")
for lid, where, text in x.LABELS:
    c.append(f"  {s(lid)}: {{ where: {s(where)}, text: {s(text)} }},")
c.append("};\n")
c.append("/** 만나기 대본 (부록 C): 번호, 이름, 장면마다 화면 설명과 오도·라라의 말 */")
c.append("export interface MeetStep { screen: string; say: string }")
c.append("export interface Meet { no: number; name: string; steps: MeetStep[] }")
c.append("export const MEETS: Meet[] = [")
for no, name, steps in x.MEETS:
    c.append(f"  {{ no: {no}, name: {s(name)}, steps: [")
    for scr, say in steps:
        c.append(f"    {{ screen: {s(scr)}, say: {s(say)} }},")
    c.append("  ] },")
c.append("];\n")
c.append(f"/** 만나기 5의 다섯 글자 세기에서 틀렸을 때 */\nexport const MEET5_WRONG = {s(x.MEET5_WRONG)};\n")
c.append("/** 수첩 10쪽: 번호, 이름, 내용 설명, 펼 수 있게 되는 때 */")
c.append("export interface NotebookPage { no: number; title: string; summary: string; opensAt: string }")
c.append("export const NOTEBOOK: NotebookPage[] = [")
for no, title, summ, opens in x.NOTEBOOK:
    c.append(f"  {{ no: {no}, title: {s(title)}, summary: {s(summ)}, opensAt: {s(opens)} }},")
c.append("];")
open(os.path.join(OUT, "copy.ts"), "w", encoding="utf-8").write("\n".join(c) + "\n")
print("texts.ts, words.ts, copy.ts 를 만들었습니다:", os.path.abspath(OUT))
