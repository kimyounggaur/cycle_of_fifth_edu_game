# -*- coding: utf-8 -*-
"""검산 값 파일(golden) 만들기: 규칙 모형이 낸 16판 x 50회차의 문제지, 판정, 시계판 모습을 타입스크립트 엔진의 자료 꼴로 적는다.
엔진 테스트(src/engine/__tests__/parity.test.ts)가 이 파일과 글자 하나까지 같은지 본다.
쓰는 법: cd docs/model && python3 export_golden.py ../golden/golden.json.gz"""
import gzip
import itertools
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model as m
import board as bd
import reveal as rv

OUT = sys.argv[1] if len(sys.argv) > 1 else "golden.json.gz"
ROUNDS = 50

INPUT = {"보기": "choice", "칸": "cell", "칸들": "cells", "차례": "sequence", "톱니": "signature", "쟁반": "tray"}
LAYOUT = {"가": "board", "다": "options", "라": "words"}
HIDE = {"": "none", "부채": "fan", "밤": "night"}
LANTERN = {"가림 풀기": "unhide", "계이름": "solfege", None: None}
STANDARD = {"type", "var", "key", "input", "layout", "prompt", "options", "cls", "answer", "hint", "reveal", "secrets", "tries",
            "show", "todo", "ruler", "topic", "hide"}


def lst(x):
    """튜플을 목록으로 (키와 주제를 JSON 글자로 만들 때)"""
    if isinstance(x, (tuple, list)):
        return [lst(i) for i in x]
    return x


def jtext(x):
    return json.dumps(lst(x), separators=(",", ":"), ensure_ascii=False)


def norm_answer(q):
    kind, a = q["input"], q["answer"]
    if kind == "보기":
        return {"kind": "choice", "value": a}
    if kind == "칸":
        return {"kind": "cell", "hour": a}
    if kind == "칸들":
        return {"kind": "cells", "hours": sorted(a)}
    if kind == "차례":
        return {"kind": "sequence", "hours": list(a)}
    if kind == "톱니":
        return {"kind": "signature", "sharp": a[0], "letters": list(a[1])}
    if kind == "쟁반":
        return {"kind": "tray", "hours": list(a)}
    raise ValueError(kind)


def norm_response(q, r):
    kind = q["input"]
    if kind == "보기":
        return {"kind": "choice", "value": r}
    if kind == "칸":
        return {"kind": "cell", "hour": r}
    if kind == "칸들":
        return {"kind": "cells", "hours": sorted(r)}
    if kind == "차례":
        return {"kind": "sequence", "hours": list(r)}
    if kind == "톱니":
        return {"kind": "signature", "sharp": r[0], "letters": list(r[1])}
    if kind == "쟁반":
        return {"kind": "tray", "hours": list(r)}
    raise ValueError(kind)


def norm_show(sh):
    if sh is None:
        return None
    if sh[0] == "오선":
        return {"kind": "staff", "sig": sh[1]}
    return {"kind": "text", "text": sh[1]}


def params_of(q):
    p = {k: lst(v) for k, v in q.items() if k not in STANDARD}
    key = q["key"]
    if q["type"] == "Q-18" and q["v"] == "b":
        p["lo"], p["hi"] = key[3], key[4]
    if q["type"] == "Q-21":
        _, kind, t, bi = key
        p.update({"kind": kind, "t": t, "bi": bi})
    if q["type"] == "Q-22":
        p["t"] = key[1]
    return p


def norm_q(q):
    d = {
        "type": q["type"], "variant": q["var"], "key": jtext(q["key"]),
        "topic": None if q["topic"] is None else jtext(q["topic"]),
        "input": INPUT[q["input"]], "layout": LAYOUT[q["layout"]], "hide": HIDE[q["hide"]], "tries": q["tries"],
        "prompt": q["prompt"], "show": norm_show(q["show"]), "ruler": bool(q.get("ruler", False)), "todo": q["todo"],
        "answer": norm_answer(q), "reveal": q["reveal"], "params": params_of(q), "secrets": list(q["secrets"]),
    }
    if q["input"] == "보기":
        d["options"] = list(q["options"])
        info = {}
        for o in q["options"]:
            c = q["cls"][o]
            if c == "정답":
                info[o] = {"cls": c, "hintId": None, "hint": None}
            else:
                tid, kw = q["hint"][o]
                info[o] = {"cls": c, "hintId": tid, "hint": kw["text"] if tid == "W" else m.fmt(m.TT[tid], **kw)}
        d["choiceInfo"] = info
    return d


def norm_board(q, slot):
    b = bd.board(q, slot)
    if b is None:
        return None
    vis = bd.visible(b)
    view = {
        "names": "base" if b["names"] == "기본" else "off", "only": b["only"], "hand": b["hand"], "small": b["small"], "fan": b["fan"],
        "lit": {str(h): n for h, n in b["lit"].items()}, "ask": list(b["ask"]), "order": {str(h): v for h, v in b["order"].items()},
        "gone": list(b["gone"]), "tray": b["tray"], "arrow": b["arrow"], "twins": b["twins"],
    }
    return {"view": view, "visible": [vis[h] for h in range(12)], "lantern": LANTERN[bd.lantern(q, b)]}


def responses(q, rng):
    """고를 수 있는 응답의 표본 (checks.py의 대표 응답과 같은 생각)"""
    kind = q["input"]
    if kind == "보기":
        return list(q["options"])
    if kind == "칸":
        return list(range(12))
    if kind == "칸들":
        return [frozenset(c) for c in itertools.combinations(range(12), 2)]
    if kind == "쟁반":
        return list(itertools.permutations(q["hours"]))
    if kind == "차례":
        ans = q["answer"]
        n = len(ans)
        out = [ans, tuple(reversed(ans)), ans[1:] + ans[:1], tuple((ans[0] + i) % 12 for i in range(n)),
               tuple((ans[0] + 1 - i) % 12 for i in range(n)), (ans[0],) + tuple(reversed(ans[1:]))]
        for _ in range(14):
            out.append(tuple(m.shuffled(rng, list(range(12)))[:n]))
        return list(dict.fromkeys(out))
    if kind == "톱니":
        sharp, seq = q["answer"]
        order = m.SHARP_ORDER if sharp else m.FLAT_ORDER
        other = m.FLAT_ORDER if sharp else m.SHARP_ORDER
        out = [(sharp, seq), (not sharp, seq), (sharp, tuple(reversed(seq))), (sharp, tuple(order[:len(seq) + 1][:7])),
               (sharp, tuple(order[:max(1, len(seq) - 1)])), (not sharp, tuple(other[:len(seq)])), (sharp, tuple(other[:len(seq)]))]
        for _ in range(10):
            k = 1 + m.ri(rng, 7)
            out.append((m.pick(rng, [True, False]), tuple(m.shuffled(rng, list("CDEFGAB"))[:k])))
        return list(dict.fromkeys(out))
    raise ValueError(kind)


def record(q, slot, rng):
    judgments = []
    for r in responses(q, rng):
        c, h = m.judge(q, r)
        judgments.append([norm_response(q, r), {"correct": c == "정답", "cls": c, "hintId": m.hint_id(q, r), "hint": h}])
    return {"question": norm_q(q), "board": norm_board(q, slot), "reveal": rv.after(q, slot), "arrow": rv.arrow_ends(q),
            "ruler": rv.ruler_key(q), "judgments": judgments}


def main():
    out = {"meta": {"model": "규칙 모형 v1.0 (model.py, board.py)", "baseSeed": m.BASE_SEED, "rounds": ROUNDS}}
    # 난수
    seeds = [0, 1, 20261210, 20262219, 4294967295, 123456789, 20261210 + 1009 * 16 + 7919 * 1999]
    out["rng"] = []
    for sd in seeds:
        r = m.mulberry32(sd)
        out["rng"].append({"seed": sd, "values": [r() for _ in range(250)]})
    # 판
    aux = m.mulberry32(20261210 ^ 0x9E3779B9)
    sheets = []
    for sid, unit, nm, slots in m.STAGES:
        for rd in range(ROUNDS):
            qs, rng, used = m.make_sheet(sid, rd)
            rec = {"stage": sid, "round": rd, "seed": m.seed_for(m.STAGE_NO[sid], rd),
                   "items": [record(q, slots[i], aux) for i, q in enumerate(qs)]}
            # 다시 풀기: 놓친 문제 1~3개 가운데 앞의 둘
            k = 1 + m.ri(aux, 3)
            missed = sorted(m.shuffled(aux, list(range(len(qs))))[:k])
            rq = m.retry_questions(sid, qs, rng, used, missed)
            rec["retry"] = {"missed": missed, "items": [record(q, slots[i], aux) for i, q in zip(missed[:2], rq)]}
            sheets.append(rec)
    out["sheets"] = sheets
    # 복습
    reviews = []
    for unit in range(1, 6):
        pool = m.review_slots(unit)
        sl_by_id = {sid: sl for sid, sl in pool}
        for rd in range(ROUNDS):
            weak = sorted(sid for sid, _ in pool if aux() < 0.3)
            rv = m.make_review(unit, rd, set(weak))
            reviews.append({"floor": unit, "round": rd, "seed": m.seed_for(100 + unit, rd), "weak": weak,
                            "items": [dict(record(q, sl_by_id[sid], aux), id=sid) for sid, q in rv]})
    out["reviews"] = reviews
    # 별
    out["stars"] = [[ft, total, helped, m.stars(ft, total, helped)] for total in (6, 8) for ft in range(total + 1) for helped in (False, True)]
    # 문장 틀과 조사
    out["fmt"] = [[t, kw, m.fmt(t, **kw)] for t, kw in [
        ("{X|은/는} 몇 시 자리일까요?", {"X": "C"}), ("{X|은/는} 몇 시 자리일까요?", {"X": "F♯"}), ("{X|은/는} 몇 시 자리일까요?", {"X": "B♭"}),
        ("{X|과/와}", {"X": "G7"}), ("{X|과/와}", {"X": "Dm7"}), ("{X|과/와}", {"X": "Bm7(♭5)"}), ("{X|과/와}", {"X": "Bdim"}),
        ("{X|으로/로}", {"X": "B♭"}), ("{X|으로/로}", {"X": "D"}), ("{X|으로/로}", {"X": "3시"}), ("{X|으로/로}", {"X": "1"}), ("{X|으로/로}", {"X": "8"}),
        ("{X|으로/로}", {"X": "G7"}), ("{X|으로/로}", {"X": "장조"}), ("{X|으로/로}", {"X": "달"}),
        ("{X|이에요/예요}", {"X": "E♭"}), ("{X|이에요/예요}", {"X": "D"}), ("{X|이에요/예요}", {"X": "♯ 3개"}), ("{X|이에요/예요}", {"X": "조표 없음"}),
        ("{X|이/가} {Y|을/를}", {"X": "A7", "Y": "D"}), ("{X|이/가} {Y|을/를}", {"X": "F", "Y": "B♭m"}),
    ]]
    with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    n_q = sum(len(s["items"]) + len(s["retry"]["items"]) for s in sheets) + sum(len(r["items"]) for r in reviews)
    n_j = sum(len(it["judgments"]) for s in sheets for it in s["items"] + s["retry"]["items"]) + sum(len(it["judgments"]) for r in reviews for it in r["items"])
    print(f"검산 값 파일: {OUT} — 판 {len(sheets)}장, 복습 {len(reviews)}장, 문제 {n_q:,}개, 판정 {n_j:,}개, {os.path.getsize(OUT) / 1e6:.2f} MB")


main()
