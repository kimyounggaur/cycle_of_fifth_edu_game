# -*- coding: utf-8 -*-
"""오도의 시계탑 — 글자 폭·줄 수, 화면 치수, 색 대비, 소리 최댓값 계산"""
import glob, json, math
import numpy as np
from fontTools.ttLib import TTFont
import model as m
import extra as x

FS = "/home/claude/stacktest/odo-clocktower/node_modules/@fontsource"


def load(pattern):
    adv = {}
    for f in sorted(glob.glob(pattern)):
        font = TTFont(f)
        upm = font["head"].unitsPerEm
        cmap, hmtx = font.getBestCmap(), font["hmtx"]
        for cp, g in cmap.items():
            adv.setdefault(cp, hmtx[g][0] / upm)
    return adv


JUA = load(f"{FS}/jua/files/jua-*-400-normal.woff2")
GD = load(f"{FS}/gowun-dodum/files/gowun-dodum-*-400-normal.woff2")
FRED = load(f"{FS}/fredoka/files/fredoka-latin*-600-normal.woff2")
NM = load(f"{FS}/noto-music/files/noto-music-*-400-normal.woff2")
print("글리프 수: Jua", len(JUA), "Gowun Dodum", len(GD), "Fredoka", len(FRED), "Noto Music", len(NM))
missing = set()


def width(text, size, stack):
    w = 0.0
    for ch in text:
        cp = ord(ch)
        for f in stack:
            if cp in f:
                w += f[cp] * size
                break
        else:
            missing.add(ch)
            w += size
    return w


def lines(text, size, stack, box):
    """word-break: keep-all — 띄어쓰기에서만 줄을 바꾼다."""
    sp = width(" ", size, stack)
    n, cur = 1, 0.0
    for word in text.split(" "):
        ww = width(word, size, stack)
        if cur == 0:
            cur = ww
        elif cur + sp + ww <= box:
            cur += sp + ww
        else:
            n += 1
            cur = ww
        if ww > box:
            return 99  # 한 낱말이 칸보다 넓다
    return n


T = json.load(open("checks_out.json", encoding="utf-8"))["texts"]
todo = sorted(set(m.TODO.values()))
meet_lines = [say for _, _, steps in x.MEETS for _, say in steps] + [x.MEET5_WRONG]
feed = [t.replace("{need}", "5").replace("{name}", "오른쪽으로 한 걸음씩") for _, _, t in x.FEED]
words_hint = [w[4] for w in m.WORDS]
shows, opts_grid, opts_words = set(), set(), set()
for sid, unit, nm, slots in m.STAGES:
    for rd in range(400):
        for q in m.make_sheet(sid, rd)[0]:
            if q["show"] and q["show"][0] == "글":
                shows.add(q["show"][1])
            if q["input"] == "보기":
                (opts_words if q["type"] == "Q-05" else opts_grid).update(q["options"])

ACC = {cp: NM[cp] for cp in (0x266D, 0x266E, 0x266F)}   # ♭ ♮ ♯ 은 늘 Noto Music으로 그린다
assert len(ACC) == 3 and 0x1D11E in NM, "Noto Music에 변화표나 높은음자리표가 없음"
J_STACK = [ACC, JUA, GD]         # 주문, 보기, 단추
G_STACK = [ACC, GD, JUA]         # 안내, 풀이, 만나기
F_STACK = [ACC, FRED, JUA, GD]   # 숫자판, 보여 주는 줄

res = {}
print("\n== 줄 수 (칸 너비: 주문 = 폭 − 44, 안내 = 폭 − 88, 보기 단추 안 = (폭 − 32)/2 − 16, 낱말 보기 = 폭 − 48)")
for W, js, gs in ((320, 16, 14), (360, 17, 15), (390, 17, 15)):
    pj, pg = W - 44, W - 88
    r = {}
    r["주문 최대 줄"] = max(lines(t, js, J_STACK, pj) for t in T["주문"])
    r["주문 3줄 이상"] = sorted(t for t in T["주문"] if lines(t, js, J_STACK, pj) >= 3)
    r["안내 최대 줄"] = max(lines(t, gs, G_STACK, pg) for t in T["안내"] + words_hint + todo + feed)
    r["풀이 최대 줄"] = max(lines(t, gs, G_STACK, pg) for t in T["풀이"])
    r["풀이 5줄 이상"] = sorted(t for t in T["풀이"] if lines(t, gs, G_STACK, pg) >= 5)
    r["풀이 4줄"] = sum(1 for t in T["풀이"] if lines(t, gs, G_STACK, pg) == 4)
    r["만나기 최대 줄"] = max(lines(t, gs, G_STACK, pg) for t in meet_lines)
    opts2 = sorted(opts_grid)
    optsw = sorted({oo for w in m.WORDS for oo in w[3]})
    assert opts_words <= set(optsw)
    r["보기(2×2) 가장 넓은 것"] = max(((width(o, js, J_STACK), o) for o in opts2))
    r["보기(2×2) 단추 안 너비"] = (W - 32) / 2 - 16
    r["낱말 보기 가장 넓은 것"] = max(((width(o, js - 1, J_STACK), o) for o in optsw))
    r["낱말 보기 칸 너비"] = W - 48
    r["보여 주는 줄 가장 넓은 것"] = max(((width(s, 18, F_STACK), s) for s in shows))
    r["보여 주는 줄 칸 너비"] = pj
    r["오선 문제의 주문 줄 수"] = max(lines(m.JT[k], js, J_STACK, pj) for k in ("J-09", "J-11"))
    ruler_prompts = [m.fmt(m.JT["J-01" if sl["dir"] == 1 else "J-02"], X=m.name(sl["start"]))
                     for sid, u, nm, slots in m.STAGES for sl in slots if sl.get("ruler")]
    r["건반 띠 문제의 주문 줄 수"] = max(lines(t, js, J_STACK, pj) for t in ruler_prompts)
    r["건반 띠 문제 수"] = len(ruler_prompts)
    r["5도 가기 주문 최대 줄"] = max(lines(m.fmt(m.JT[k], X=m.name(n)), js, J_STACK, pj) for k in ("J-01", "J-02") for n in range(-6, 7))
    r["할 일 문장 최대 줄"] = max(lines(t, gs, G_STACK, pg) for t in todo)
    labels = [t for _, _, t in x.LABELS]
    r["단추·이름표 가장 넓은 것"] = max(((width(t, js, J_STACK), t) for t in labels if len(t) <= 12))
    r["톱니 글자 단추 너비"] = round((W - 32 - 6 * 4) / 7, 1)
    r["숫자판 글자 가장 넓은 것(18.6px)"] = max(((width(nm, 18.6, F_STACK), nm) for nm in [m.name(n) for n in range(-7, 13)]))
    res[W] = r
    print(f"-- 폭 {W}px (주문 {js}px, 안내 {gs}px)")
    for k, v in r.items():
        if isinstance(v, list):
            print(f"   {k}: {len(v)}개", v[:4])
        elif isinstance(v, tuple):
            print(f"   {k}: {v[0]:.1f}px  {v[1]}")
        else:
            print(f"   {k}: {v}")
print("글꼴에 없는 글자:", sorted(missing))
jtexts = T["주문"] + T["보기"] + [t for _, _, t in x.LABELS] + [nm for _, _, nm, _ in m.STAGES] + list(m.UNIT_NAME.values())
nojua = sorted({ch for t in jtexts for ch in t if ord(ch) not in JUA and ch != " "})
print("Jua에 없어 다른 글꼴로 그려질 글자(주문·보기·단추):", nojua)
nogd = sorted({ch for t in T["안내"] + T["풀이"] + meet_lines + feed + words_hint for ch in t if ord(ch) not in GD and ch != " "})
print("Gowun Dodum에 없어 다른 글꼴로 그려질 글자(안내·풀이·만나기):", nogd)
nofr = sorted({ch for t in list(shows) + [m.plate(h) for h in range(12)] for ch in t if ord(ch) not in FRED and ch != " "})
print("Fredoka에 없어 다른 글꼴로 그려질 글자(숫자판·보여 주는 줄):", nofr)

# ---------------------------------------------------------------- 화면 치수
print("\n== 화면 치수")


def layout(W, H):
    reg = H >= 620
    top, ask, guide, bottom, gap, pad = (44, 80, 74, 56, 8, 16) if reg else (40, 72, 66, 52, 6, 12)
    fixed = top + ask + guide + bottom + gap * 4 + pad
    ans = (104 + gap) if reg else (94 + gap)
    out = {"배치": "보통" if reg else "작게", "고정": fixed}
    for nm, a in (("가", 0), ("다", ans)):
        B = min(W - 16, H - fixed - a, 420)
        r = min(30.0, (0.2588 * B - 8.07) / 2.5176)
        Rc = B / 2 - r - 4
        out[nm] = dict(B=B, r=round(r, 1), d=round(2 * r, 1), Rc=round(Rc, 1), gap=round(2 * Rc * math.sin(math.radians(15)) - 2 * r, 1),
                       Rn=round(Rc - r - 10, 1), hub=round(Rc - r - 20, 1), font=round(max(11.0, r * 0.62), 1),
                       big=round(Rc - r - 22, 1), small=round((Rc - r - 22) * 0.72, 1))
    opt = 48 if reg else 44
    out["라 높이"] = fixed + 4 * opt + 3 * gap + gap
    return out


SCREENS = [(320, 568), (360, 560), (360, 640), (375, 553), (390, 664), (412, 915)]
lay = {}
for W, H in SCREENS:
    L = layout(W, H)
    lay[f"{W}x{H}"] = L
    print(f"  {W}×{H} [{L['배치']}] 고정 {L['고정']} | 가: 판 {L['가']['B']} 숫자판 지름 {L['가']['d']} 틈 {L['가']['gap']} 가운데 반지름 {L['가']['hub']} 글자 {L['가']['font']}"
          f" | 다: 판 {L['다']['B']} 숫자판 지름 {L['다']['d']} 글자 {L['다']['font']} | 라 전체 높이 {L['라 높이']}")
# 쟁반(가운데)에 숫자판 세 개가 들어가는가: 반지름 R 원 안에 반지름 r 원 세 개 ⇔ R ≥ r(1 + 2/√3)
for k, L in lay.items():
    g = L["가"]
    assert g["hub"] >= g["r"] * (1 + 2 / math.sqrt(3)), k
    assert g["d"] >= 44, k
print("  배치 가의 숫자판 지름은 모두 44px 이상, 가운데에 숫자판 세 개가 들어감: 확인")

# ---------------------------------------------------------------- 색 대비
print("\n== 색 대비 (WCAG)")


def lum(h):
    h = h.lstrip("#")
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def cr(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


COLORS = {"바탕": "#F7F2E7", "판": "#FFFDF6", "글자": "#26283B", "탑 남색": "#2E3F7F", "종 금빛": "#F2C14E", "부채": "#CFE8DC",
          "부채 테두리": "#2F7D5B", "흰 숫자판": "#FFFFFF", "검은 숫자판": "#26283B", "작은 바늘": "#7A3FA0", "맞음": "#1F7A4D",
          "틀림": "#B23A2E", "꺼진 단추": "#DDD8C6", "꺼진 글자": "#6F7B73", "흐린 글자": "#5A5E73"}
PAIRS = [("글자", "바탕"), ("글자", "판"), ("흰 숫자판", "탑 남색"), ("글자", "종 금빛"), ("판", "검은 숫자판"), ("글자", "흰 숫자판"),
         ("부채 테두리", "부채"), ("글자", "부채"), ("맞음", "판"), ("틀림", "판"), ("작은 바늘", "판"), ("탑 남색", "판"), ("흐린 글자", "바탕"),
         ("꺼진 글자", "꺼진 단추"), ("탑 남색", "바탕"), ("판", "맞음"), ("판", "틀림"),
         ("흐린 글자", "판"), ("부채 테두리", "판"), ("종 금빛", "판"), ("종 금빛", "탑 남색")]
contrast = []
for a, b in PAIRS:
    c = cr(COLORS[a], COLORS[b])
    contrast.append((a, b, round(c, 2)))
    print(f"  {a} {COLORS[a]} / {b} {COLORS[b]}: {c:.2f}")

# ---------------------------------------------------------------- 소리
print("\n== 소리의 최댓값 (44.1kHz로 합성)")
SR = 44100
PART = [(1, 1.0, 0.9), (2, 0.5, 0.6), (3, 0.25, 0.35), (4.2, 0.12, 0.2)]


def bell(freq, gain, dur=1.6, attack=0.004):
    t = np.arange(int(SR * dur)) / SR
    y = sum(a * np.exp(-t / tau) * np.sin(2 * np.pi * freq * k * t) for k, a, tau in PART)
    env = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / 0.05)
    return gain * y * env


def cuckoo(freq, gain=0.22, dur=0.32):
    t = np.arange(int(SR * dur)) / SR
    y = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * 2 * freq * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.08)
    return gain * y * env


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def mix(events, total):
    out = np.zeros(int(SR * total))
    for t0, y in events:
        i = int(SR * t0)
        out[i:i + len(y)] += y[:len(out) - i]
    return out


def chord_notes(root_lof, kinds):
    """근음은 C3~B3, 윗음은 G3~F♯4의 창 안에 놓는다."""
    rp = m.pc(root_lof)
    bass = 48 + rp
    ups = []
    for iv in kinds:
        p = (rp + iv) % 12
        n = 55 + ((p - 7) % 12)
        ups.append(n)
    return bass, ups


TRI = {"장": [4, 7], "단": [3, 7], "감": [3, 6]}
SEV = {"M7": [4, 7, 11], "7": [4, 7, 10], "m7": [3, 7, 10], "m7(♭5)": [3, 6, 10]}
G_ONE, G_BASS, G_UP, STRUM = 0.16, 0.13, 0.085, 0.03


def chord_events(t0, root, kinds):
    bass, ups = chord_notes(root, kinds)
    ev = [(t0, bell(midi(bass), G_BASS))]
    for i, n in enumerate(sorted(ups)):
        ev.append((t0 + STRUM * (i + 1), bell(midi(n), G_UP)))
    return ev


peaks = {}
peaks["종 하나(가장 큰 값)"] = max(float(np.abs(bell(midi(60 + p), G_ONE)).max()) for p in range(12))
peaks["5도 울음(두 음)"] = max(float(np.abs(mix([(0, cuckoo(midi(60 + p + 7))), (0.38, cuckoo(midi(60 + p)))], 1.0)).max()) for p in range(12))
peaks["종 둘(5도, 0.45초 간격)"] = max(float(np.abs(mix([(0, bell(midi(57 + p), G_ONE)), (0.45, bell(midi(64 + p), G_ONE))], 2.4)).max()) for p in range(12))
pk3 = pk7 = 0
for t in m.TWELVE:
    for sl in range(7):
        pk3 = max(pk3, float(np.abs(mix(chord_events(0, t - 1 + sl, TRI[m.QUAL3[sl]]), 2.0)).max()))
        pk7 = max(pk7, float(np.abs(mix(chord_events(0, t - 1 + sl, SEV[m.SUF7[sl]]), 2.0)).max()))
peaks["3화음(근음 + 윗음 둘)"] = pk3
peaks["7화음(근음 + 윗음 셋)"] = pk7
pkp = pkc = 0
for t in m.TWELVE:
    ev = []
    for i, sl in enumerate([3, 2, 1]):
        ev += chord_events(0.75 * i, t - 1 + sl, SEV[m.SUF7[sl]])
    pkp = max(pkp, float(np.abs(mix(ev, 4.0)).max()))
    ev = []
    for i, sl in enumerate([0, 6, 5, 4, 3, 2, 1]):
        ev += chord_events(0.75 * i, t - 1 + sl, SEV[m.SUF7[sl]])
    pkc = max(pkc, float(np.abs(mix(ev, 7.0)).max()))
peaks["ii–V–I(0.75초 간격, 울림이 겹침)"] = pkp
peaks["일곱 화음 한 바퀴(0.75초 간격)"] = pkc
ev = chord_events(0, 0, SEV["M7"]) + [(0.1, bell(midi(84), 0.10, 0.8)), (0.22, bell(midi(91), 0.10, 0.8))]
peaks["정답 소리(화음 + 높은 종 둘)"] = float(np.abs(mix(ev, 2.5)).max())
pk = 0
for t in m.TWELVE:
    ev = [(0.1, bell(midi(84), 0.10, 0.8)), (0.22, bell(midi(91), 0.10, 0.8))]
    for i, sl in enumerate([0, 6, 5, 4, 3, 2, 1]):
        ev += chord_events(0.75 * i, t - 1 + sl, SEV[m.SUF7[sl]])
    pk = max(pk, float(np.abs(mix(ev, 7.0)).max()))
peaks["정답 소리 + 일곱 화음 한 바퀴(가장 겹치는 경우)"] = pk
peaks["결과의 종(같은 음 세 번, 0.5초 간격)"] = float(np.abs(mix([(0.5 * i, bell(midi(72), G_ONE)) for i in range(3)], 3.0)).max())
peaks["오답 소리(낮은 종 하나)"] = float(np.abs(bell(midi(55), 0.10, 0.4)).max())
for k, v in peaks.items():
    print(f"  {k}: {v:.2f}")
assert max(peaks.values()) < 1.0
# 윗음의 자리 예: C장조 ii–V–I
for sl in [3, 2, 1]:
    b, u = chord_notes(-1 + sl, SEV[m.SUF7[sl]])
    print("   ", m.seventh(0, sl), "근음", b, "윗음", sorted(u))

json.dump({"lines": {str(k): {kk: (vv if not isinstance(vv, tuple) else [round(vv[0], 1), vv[1]]) for kk, vv in v.items()} for k, v in res.items()},
           "layout": lay, "contrast": contrast, "colors": COLORS, "peaks": {k: round(v, 2) for k, v in peaks.items()},
           "gains": dict(one=G_ONE, bass=G_BASS, up=G_UP, strum=STRUM)}, open("measure_out.json", "w"), ensure_ascii=False, indent=1)
