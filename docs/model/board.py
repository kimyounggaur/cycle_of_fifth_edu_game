# -*- coding: utf-8 -*-
"""오도의 시계탑 — 판정 전에 시계판에 보이는 것 (설계서 5장 '놀이판'의 계산 근거)

이름 규칙
  N1 기본 이름: C G D A E B F♯ D♭ A♭ E♭ B♭ F (12시부터)
  N2 쌍둥이 자리 5·6·7시에는 둘째 이름 C♭·G♭·C♯을 작게 함께 적는다
  N3 부채가 펴진 일곱 칸은 그 조의 음 이름으로 읽는다
  N4 문제에서 불을 켜 준 칸은 문제에 적힌 이름으로 읽는다
  N5 물음표 칸은 이름을 가린다
  N6 밤에는 이름을 모두 끈다(불을 켜 준 칸만 남는다)
"""
import model as m

CHAIN21 = {"2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1]}


def _base(**kw):
    b = dict(names="기본", only=None, hand=None, small=None, fan=None, lit={}, ask=[], order={},
             tray=None, gone=[], ruler=False, arrow=0, twins=True)
    b.update(kw)
    return b


def board(q, slot=None):
    """문제 q를 풀기 전에 보이는 시계판. 낱말(Q-05)은 판이 없어 None."""
    ty, hide = q["type"], q.get("hide", "")
    H, N = m.hour, m.name
    if ty == "Q-05":
        return None
    if ty == "Q-01":
        n0, d = q["n0"], q["d"]
        only = [H(n0)]
        if slot is not None and "start" in slot:  # 걸음 판: 앞에서 단 숫자판이 남는다
            step = 1 if n0 >= 0 else -1
            only = [H(k) for k in range(0, n0 + step, step)]
        b = _base(only=only, lit={H(n0): N(n0)}, ask=[H(n0 + d)], ruler=q["ruler"], arrow=d, twins=False)
    elif ty == "Q-02":
        b = _base()
    elif ty == "Q-03":
        b = _base(ask=[q["h"]])
    elif ty == "Q-04":
        b = _base(gone=list(q["hours"]), tray=list(q["tray"]))
    elif ty in ("Q-06", "Q-07", "Q-08", "Q-09", "Q-17"):
        b = _base()
    elif ty == "Q-10":
        t1, d = q["t1"], q["d"]
        b = _base(hand=t1, fan=t1, ask=[H(t1 + 6 if d == 1 else t1 - 2)], arrow=d)
    elif ty == "Q-11":
        t = q["t"]
        b = _base(hand=t, fan=t) if q["v"] == "a" else _base(small=t, fan=t)
    elif ty in ("Q-12", "Q-14", "Q-15", "Q-16"):
        b = _base(hand=q["t"], fan=q["t"])
    elif ty == "Q-13":
        b = _base(lit={H(q["t"]): N(q["t"]), H(q["m"]): N(q["m"])})
    elif ty == "Q-18":
        if q["v"] == "a":
            b = _base(hand=q["t"], fan=q["t"])
        else:
            t1, t2 = q["key"][3], q["key"][4]
            b = _base(lit={H(t1): N(t1), H(t2): N(t2)})
    elif ty == "Q-19":
        n, v = q["n"], q["v"]
        if v == "a":
            b = _base(lit={H(n): N(n)})
        elif v == "b":
            b = _base(hand=n, fan=n)
        else:
            b = _base(lit={H(n + 2): N(n + 2), H(n + 1): N(n + 1)}, order={H(n + 2): 1, H(n + 1): 2})
    elif ty == "Q-20":
        t = q["t"]
        b = _base(lit={H(t + 4): N(t + 4)}) if q["kind"] == "딸림" else _base(hand=t, fan=t)
    elif ty == "Q-21":
        _, kind, t, bi = q["key"]
        chain = CHAIN21[kind]
        lit, order = {}, {}
        for i, sl in enumerate(chain):
            if i != bi:
                lit[H(t - 1 + sl)] = N(t - 1 + sl)
                order[H(t - 1 + sl)] = i + 1
        b = _base(lit=lit, order=order, ask=[H(t - 1 + chain[bi])])
    elif ty == "Q-22":
        t, tg = q["key"][1], q["target"]
        b = _base(hand=t, fan=t, lit={H(tg): N(tg)})
    elif ty == "Q-23":
        g = q["n"] if q["v"] == "a" else q["y"]
        b = _base(lit={H(g): N(g)})
    else:
        raise ValueError(ty)
    # 가림
    if hide in ("부채", "밤"):
        b["fan"] = None
    if hide == "밤":
        b["names"], b["hand"], b["small"] = "끔", None, None
    b["hide"] = hide
    return b


def visible(b):
    """자리마다 판정 전에 보이는 이름들"""
    out = {}
    ft = b["fan"]
    for h in range(12):
        if h in b["ask"] or h in b["gone"]:
            out[h] = []
        elif h in b["lit"]:
            out[h] = [b["lit"][h]]
        elif b["names"] == "끔" or (b["only"] is not None and h not in b["only"]):
            out[h] = []
        elif ft is not None and (h - m.hour(ft - 1)) % 12 <= 6:
            out[h] = [m.name(ft - 1 + (h - m.hour(ft - 1)) % 12)]
        else:
            out[h] = [m.plate(h)] + ([m.name(m.TWIN[h])] if b["twins"] and h in m.TWIN else [])
    return out


def lantern(q, b):
    """등불이 켜 줄 것: 가림을 푼다 / 부채에 계이름을 켠다 / 없음"""
    if b is None:
        return None
    if q.get("hide"):
        return "가림 풀기"
    if b["fan"] is not None:
        return "계이름"
    return None


def givens(q):
    """문제에 이름으로 나온 음(5도 줄 번호) — 낮에는 판에서 찾을 수 있어야 한다"""
    ty = q["type"]
    if ty == "Q-01":
        return [q["n0"]]
    if ty in ("Q-06", "Q-09"):
        return [q["t"] + 3 if q["minor"] else q["t"]]
    if ty == "Q-10":
        return [q["t1"], q["t1"] + q["d"]]
    if ty == "Q-11":
        return [q["t"]] if q["v"] == "a" else [q["t"] + 3]
    if ty in ("Q-12", "Q-14"):
        return [q["t"]]
    if ty == "Q-13":
        return [q["t"], q["m"]]
    if ty == "Q-15":
        return [q["t"], q["t"] - 1 + q["slot"]]
    if ty == "Q-16":
        return [q["t"]] + ([q["t"] - 1 + q["slot"]] if q["var"] == "7화음" else [])
    if ty == "Q-17":
        slots = [0, 1, 2] if q["v"] == "a" else [3, 4, 5]
        return [q["t"] - 1 + sl for sl in slots]
    if ty == "Q-18":
        return [q["t"]] if q["v"] == "a" else [q["key"][3], q["key"][4]]
    if ty == "Q-19":
        n = q["n"]
        return [n] if q["v"] in ("a", "b") else [n + 2, n + 1]
    if ty == "Q-20":
        return [q["t"] + 4, q["t"]] if q["kind"] == "딸림" else [q["t"]]
    if ty == "Q-21":
        _, kind, t, bi = q["key"]
        return [t - 1 + sl for i, sl in enumerate(CHAIN21[kind]) if i != bi]
    if ty == "Q-22":
        return [q["key"][1], q["target"]]
    if ty == "Q-23":
        return [q["n"] if q["v"] == "a" else q["y"]]
    return []


def check(q, slot=None):
    """판이 정답을 드러내지 않고, 문제에 나온 이름을 판에서 찾을 수 있는지 본다. 등불이 켜 줄 것을 돌려준다."""
    b = board(q, slot)
    if b is None:
        assert q["type"] == "Q-05"
        return None
    vis = visible(b)
    hide = q.get("hide", "")
    where = (q["type"], q["key"], hide)
    if q["type"] in ("Q-02", "Q-03"):
        assert hide == "밤", ("이름을 묻는 문제는 밤이어야 함", where)
    if hide == "밤":
        assert b["hand"] is None and b["small"] is None and b["fan"] is None, where
        assert all(not vis[h] or h in b["lit"] for h in range(12)), where
    if hide == "부채":
        assert b["fan"] is None, where
    for h in b["ask"]:
        assert not vis[h], where
    kind, ans = q["input"], q["answer"]
    marked = set(b["lit"]) | set(b["ask"]) | set(b["order"])
    if kind == "칸":
        assert ans not in marked, ("정답 칸에 표시가 있음", where)
    elif kind == "칸들":
        assert not (set(ans) & marked), ("정답 칸에 표시가 있음", where)
    elif kind == "차례":
        free = ans[1:] if q.get("kind") == "딸림" else ans
        assert not (set(free) & marked), ("정답 칸에 표시가 있음", where)
    if q["type"] in ("Q-01", "Q-03", "Q-10"):  # 정답이 음 이름인 보기 문제
        shown = {nm for h in range(12) for nm in vis[h]}
        assert ans not in shown, ("정답 이름이 판에 보임", where, ans)
    if hide != "밤":
        for g in givens(q):
            h = m.hour(g)
            assert m.name(g) in vis[h], ("문제에 나온 이름을 판에서 찾을 수 없음", where, m.name(g), m.htxt(h), vis[h])
    # 부채 안의 이름은 서로 다르고, 판 전체에서도 같은 이름이 두 번 보이지 않는다
    flat = [nm for h in range(12) for nm in vis[h]]
    assert len(flat) == len(set(flat)), ("같은 이름이 두 칸에 보임", where, flat)
    return lantern(q, b)
