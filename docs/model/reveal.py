# -*- coding: utf-8 -*-
"""판정 뒤 시계판 (설계서 5-5), 방향 화살표의 양 끝, 건반 띠의 불.
눌러 보는 시안(export_proto.py)에서 쓴 계산을 엔진 쪽 기준으로 옮겨 두었다.
board.py가 '풀기 전'의 판이라면 이 파일은 '풀고 난 뒤'의 판이다."""
import copy

import model as m
import board as bd

H, N = m.hour, m.name
CHAIN21 = {"2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1]}


def arrow_ends(q):
    """방향 화살표의 출발 칸과 도착 칸 (Q-01, Q-10)"""
    if q["type"] == "Q-01":
        return [H(q["n0"]), H(q["n0"] + q["d"])]
    if q["type"] == "Q-10":
        t1, d = q["t1"], q["d"]
        return [H(t1 + 5), H(t1 + 6)] if d == 1 else [H(t1 - 1), H(t1 - 2)]
    return None


def ruler_key(q):
    """건반 띠(F부터 한 옥타브 반)에서 불을 켤 반음 번호 0~19. 건반 띠가 없는 문제는 None"""
    if not q.get("ruler"):
        return None
    i = (m.pc(q["n0"]) - 5) % 12
    return i if q["d"] == 1 else (i + 12 if i + 12 <= 19 else i)


def label_of(t, minor, pair=False):
    if pair:  # 나란한 짝을 함께 보여 주는 문제
        return [m.maj(t), f"{m.mnr(t + 3)} · {m.sig(t)}"]
    if minor:
        return [m.mnr(t + 3), f"{m.ko_key(t + 3, True)} · {m.sig(t)}"]
    return [m.maj(t), f"{m.ko_key(t)} · {m.sig(t)}"]


def after(q, slot):
    """판정 뒤에 보이는 시계판: 가림을 풀고, 정답 칸·바늘·부채·가운데 이름표를 켠다. 낱말(Q-05)은 None"""
    ty = q["type"]
    if ty == "Q-05":
        return None
    day = bd.board({**q, "hide": ""}, slot)
    ab = copy.deepcopy(day)
    ab["ask"] = []
    over = {}          # 칸에 적을 이름을 문제의 표기로 바꾼다
    ok, chain, key = [], None, None   # key: (t, 단조인가, 짝인가)
    if ty == "Q-01":
        h = H(q["n0"] + q["d"])
        if ab["only"] is not None and h not in ab["only"]:
            ab["only"] = list(ab["only"]) + [h]
        over[h] = [N(q["n0"] + q["d"])]
        ok = [h]
    elif ty == "Q-02":
        ok = [q["h"]]
    elif ty == "Q-03":
        ok = [q["h"]]
    elif ty == "Q-04":
        ab["gone"], ab["tray"] = [], None
        ok = list(q["hours"])
    elif ty in ("Q-06", "Q-09"):
        key = (q["t"], q["minor"], False)
    elif ty == "Q-07":
        key = (q["t"], q["minor"], False)
        ok = [q["answer"]]
    elif ty == "Q-10":
        key = (q["t1"] + q["d"], False, False)
        ok = [list(day["ask"])[0]]
    elif ty == "Q-11":
        key = (q["t"], False, True)
        ok = [q["answer"]]
    elif ty == "Q-12":
        key = (q["t"] - 3, False, True)
        if q["v"] == "b":
            ok = [q["answer"]]
    elif ty in ("Q-14", "Q-17"):
        key = (q["t"], False, False)
        ok = [q["answer"]]
    elif ty in ("Q-15", "Q-16"):
        key = (q["t"], False, False)
    elif ty == "Q-18" and q["v"] == "a":
        key = (q["t"], False, False)
        ok = sorted(q["answer"])
    elif ty == "Q-19":
        n, v = q["n"], q["v"]
        ok = [q["answer"]]
        if v == "a":
            chain = [H(n), H(n - 1)]
        elif v == "b":
            key = (n, False, False)
        else:
            chain = [H(n + 2), H(n + 1), H(n)]
    elif ty == "Q-20":
        t, kind = q["t"], q["kind"]
        if kind != "딸림":
            key = (t, False, False)
        chain = list(q["answer"])
        ok = list(q["answer"])
    elif ty == "Q-21":
        _, kind, t, bi = q["key"]
        ch = CHAIN21[kind]
        chain = [H(t - 1 + sl) for sl in ch]
        ok = [chain[bi]]
        over[chain[bi]] = [N(t - 1 + ch[bi])]
    elif ty == "Q-22":
        key = (q["key"][1], False, False)
        ok = [q["answer"]]
        chain = [q["answer"], H(q["target"])]
    elif ty == "Q-23":
        n = q["n"]
        ok = [q["answer"]]
        if q["v"] == "a":
            chain = [H(n), q["answer"]]
        else:
            key = (n, False, False)
            chain = [H(q["y"]), q["answer"]]
    af = {"hand": None, "small": None, "fanStart": None, "label": None}
    if key is not None:
        t, minor, pair = key
        ab["fan"] = t
        ab["hand"] = t
        ab["small"] = t if (minor or pair) else None
        af["hand"], af["fanStart"] = H(t), H(t - 1)
        af["small"] = H(t + 3) if (minor or pair) else None
        af["label"] = label_of(t, minor, pair)
    else:
        ab["fan"] = ab["hand"] = ab["small"] = None
    vis = bd.visible(ab)
    nm = [over.get(h, vis[h]) for h in range(12)]
    flat = [x for l in nm for x in l]
    assert len(flat) == len(set(flat)), ("판정 뒤 같은 이름이 두 칸에 보임", ty, q["key"], flat)
    af.update({"names": nm, "correct": ok, "chain": chain, "lit": sorted(ab["lit"]),
               "order": {str(h): n for h, n in ab["order"].items()}, "staff": q["t"] if ty == "Q-09" else None})
    return af
