# -*- coding: utf-8 -*-
"""오도의 시계탑 — 규칙 모형 검산"""
import itertools, json, math, re, subprocess, sys, collections
import model as m
import board as bd

ROUNDS = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
stat = collections.Counter()
hint_use = collections.Counter()
maxlen = {"주문": (0, ""), "안내": (0, ""), "풀이": (0, "")}
all_texts = {"주문": set(), "안내": set(), "풀이": set(), "보기": set()}


def has_token(text, token):
    pat = r"(?<![A-Za-z♯♭0-9])" + re.escape(token) + r"(?![A-Za-z♯♭0-9(])"
    return re.search(pat, text) is not None


def secrets_of(q):
    sec = list(q["secrets"])
    if q["input"] == "칸":
        h = q["answer"]
        sec.append(m.plate(h))
        if h in m.TWIN:
            sec.append(m.name(m.TWIN[h]))
    if q["input"] == "칸들":
        for h in q["answer"]:
            sec.append(m.plate(h))
    return sec


def note(kind, text):
    all_texts[kind].add(text)
    if len(text) > maxlen[kind][0]:
        maxlen[kind] = (len(text), text)


def responses(q, full, rng):
    """고를 수 있는 응답을 돌려준다. full이 아니면 대표 응답만."""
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
        if full and n <= 4:
            return list(itertools.permutations(range(12), n))
        out = [ans, tuple(reversed(ans)), ans[1:] + ans[:1], tuple((ans[0] + i) % 12 for i in range(n)),
               tuple((ans[0] + 1 - i) % 12 for i in range(n)), (ans[0],) + tuple(reversed(ans[1:]))]
        cnt = 20000 if full else 12
        for _ in range(cnt):
            out.append(tuple(m.shuffled(rng, list(range(12)))[:n]))
        return list(dict.fromkeys(out))
    if kind == "톱니":
        sharp, seq = q["answer"]
        if full:
            out = []
            for sg in (True, False):
                for k in range(1, 8):
                    for p in itertools.permutations("CDEFGAB", k):
                        out.append((sg, p))
            return out
        order = m.SHARP_ORDER if sharp else m.FLAT_ORDER
        other = m.FLAT_ORDER if sharp else m.SHARP_ORDER
        out = [(sharp, seq), (not sharp, seq), (sharp, tuple(reversed(seq))), (sharp, tuple(order[:len(seq) + 1][:7])),
               (sharp, tuple(order[:max(1, len(seq) - 1)])), (not sharp, tuple(other[:len(seq)])), (sharp, tuple(other[:len(seq)]))]
        for _ in range(8):
            k = 1 + m.ri(rng, 7)
            out.append((m.pick(rng, [True, False]), tuple(m.shuffled(rng, list("CDEFGAB"))[:k])))
        return list(dict.fromkeys(out))
    raise ValueError(kind)


def p_guess(q):
    kind = q["input"]
    if kind == "보기":
        return 1 / len(q["options"])
    if kind == "칸":
        return 1 / 12
    if kind == "칸들":
        return 1 / 66
    if kind == "쟁반":
        return 1 / math.factorial(len(q["hours"]))
    if kind == "차례":
        return 1 / math.perm(12, len(q["answer"]))
    return 1 / 27398


lantern_use = collections.Counter()


def check_question(q, full, rng, where, slot=None):
    lantern_use[(q["type"], q.get("hide", ""), bd.check(q, slot))] += 1
    stat["판 검사"] += 1
    note("주문", q["prompt"])
    note("풀이", q["reveal"])
    sec = secrets_of(q)
    if q["input"] == "보기":
        assert len(set(q["options"])) == len(q["options"]), (where, q["options"])
        assert 3 <= len(q["options"]) <= 4, (where, q["options"])
        assert sum(1 for o in q["options"] if q["cls"][o] == "정답") == 1, where
        assert q["answer"] in q["options"]
        for o in q["options"]:
            all_texts["보기"].add(o)
    rs = responses(q, full, rng)
    ok = 0
    for r in rs:
        c, h = m.judge(q, r)
        stat["판정"] += 1
        if c == "정답":
            ok += 1
            assert h is None
            continue
        assert h, (where, r)
        stat["첫 오답 안내"] += 1
        hint_use[m.hint_id(q, r)] += 1
        note("안내", h)
        for s in sec:
            assert not has_token(h, s), ("안내에 정답이 드러남", where, q["prompt"], r, h, s)
    assert len(rs) == len(set(rs)), ("응답 목록에 같은 것이 있음", where)
    assert ok == 1, ("정답이 하나가 아님", where, q["prompt"], ok)
    # 풀이에 정답이 들어 있는가
    if q["input"] == "칸":
        assert m.htxt(q["answer"]) in q["reveal"], (where, q["reveal"])
    elif q["input"] == "칸들":
        assert all(m.htxt(h) in q["reveal"] for h in q["answer"]), (where, q["reveal"])
    elif q["input"] == "보기" and q["type"] not in ("Q-05", "Q-13"):
        assert q["answer"] in q["reveal"], (where, q["answer"], q["reveal"])
    stat["문제"] += 1
    stat["종류 " + q["type"]] += 1


# ------------------------------------------------------------ 1. 난수: 자바스크립트와 대조
js = """
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const out=[];for(const seed of [0,1,20261210,20262219,4294967295,123456789,20261210+1009*16+7919*1999]){const r=mulberry32(seed);for(let i=0;i<250;i++)out.push(r());}
console.log(JSON.stringify(out));
"""
jsvals = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True).stdout)
pyvals = []
for seed in [0, 1, 20261210, 20262219, 4294967295, 123456789, (20261210 + 1009 * 16 + 7919 * 1999)]:
    r = m.mulberry32(seed)
    pyvals += [r() for _ in range(250)]
assert len(jsvals) == len(pyvals) == 1750 and all(a == b for a, b in zip(jsvals, pyvals)), "난수 값이 자바스크립트와 다름"
print(f"난수: 자바스크립트와 같은 값 {len(pyvals)}개")

# ------------------------------------------------------------ 2. 문제지
aux = m.mulberry32(777)
guess2 = {}
variety = {}
for sid, unit, nm, slots in m.STAGES:
    keys_seen = [set() for _ in slots]
    sheets_seen = set()
    p2 = p3 = 0.0
    for rd in range(ROUNDS):
        qs, rng, used = m.make_sheet(sid, rd)
        assert len(qs) == len(slots) and len(qs) in (6, 8)
        assert len({q["key"] for q in qs}) == len(qs), ("같은 문제가 있음", sid, rd)
        tps = [q["topic"] for q in qs if q["topic"] is not None]
        assert len(tps) == len(set(tps)), ("같은 주제를 두 번 물음", sid, rd, tps)
        stat["주제가 있는 문제"] += len(tps)
        sheets_seen.add(tuple(q["key"] for q in qs))
        for i, q in enumerate(qs):
            assert q["type"] == slots[i]["type"]
            keys_seen[i].add(q["key"])
            n = len(q["answer"]) if q["input"] == "차례" else 0
            full = rd < 50 if n <= 4 else rd < 3
            if q["input"] == "톱니":
                full = rd < 8
            check_question(q, full, aux, (sid, rd, i), slots[i])
        stat["문제지"] += 1
        # 찍어서 별 둘·셋을 받을 확률 (문제마다 한 번에 맞힐 확률의 곱·합)
        ps = [p_guess(q) for q in qs]
        need = 5 if len(qs) == 6 else 6
        dist = [1.0]
        for p in ps:
            nd = [0.0] * (len(dist) + 1)
            for k, v in enumerate(dist):
                nd[k] += v * (1 - p)
                nd[k + 1] += v * p
            dist = nd
        p2 += sum(dist[need:])
        p3 += dist[len(qs)]
        # 다시 풀기
        if rd < 200:
            a = m.ri(aux, len(qs))
            b = (a + 1 + m.ri(aux, len(qs) - 1)) % len(qs)
            before = set(used)
            rq = m.retry_questions(sid, qs, rng, used, sorted([a, b]))
            assert len(rq) == 2
            for i, q in zip(sorted([a, b]), rq):
                if q["topic"] is not None and "start" not in slots[i]:
                    stat["다시 풀기: 주제가 겹침"] += sum(1 for o in qs + [r for r in rq if r is not q] if o["topic"] == q["topic"]) > 0
                if "start" not in slots[i]:
                    stat["다시 풀기: 같은 문제"] += q["key"] in before
            for i, q in zip(sorted([a, b]), rq):
                assert q["type"] == slots[i]["type"]
                if "start" not in slots[i] and len(keys_seen[i]) > 1 or q["key"] not in before:
                    pass
                check_question(q, False, aux, (sid, rd, "다시", i), slots[i])
                stat["다시 풀기 문제"] += 1
    guess2[sid] = (p2 / ROUNDS, p3 / ROUNDS)
    variety[sid] = ([len(k) for k in keys_seen], len(sheets_seen))

# ------------------------------------------------------------ 3. 복습 문제지
for unit in range(1, 6):
    pool = m.review_slots(unit)
    for rd in range(600):
        weak = {sid for sid, _ in pool if aux() < 0.3}
        rv = m.make_review(unit, rd, weak)
        assert len(rv) == 8 and len({sid for sid, _ in rv}) == 8
        assert len({q["key"] for _, q in rv}) == 8, ("복습에 같은 문제", unit, rd)
        tps = [q["topic"] for _, q in rv if q["topic"] is not None]
        stat["복습: 주제가 겹친 문제지"] += len(tps) != len(set(tps))
        for sid, q in rv:
            check_question(q, False, aux, ("복습", unit, rd, sid))
        stat["복습 문제지"] += 1
# 덜 익힌 슬롯이 실제로 더 자주 뽑히는가
cnt = collections.Counter()
pool = m.review_slots(2)
weak = {pool[0][0], pool[7][0]}
for rd in range(4000):
    for sid, _ in m.make_review(2, rd, weak):
        cnt[sid] += 1
wk = sum(cnt[s] for s in weak) / len(weak) / 4000
ot = sum(v for s, v in cnt.items() if s not in weak) / (len(pool) - len(weak)) / 4000
print(f"복습: 덜 익힌 슬롯이 뽑힐 비율 {wk:.3f}, 다른 슬롯 {ot:.3f}")

# ------------------------------------------------------------ 4. 별
for total in (6, 8):
    need = 5 if total == 6 else 6
    for ft in range(total + 1):
        for helped in (False, True):
            st = m.stars(ft, total, helped)
            exp = 3 if (ft == total and not helped) else (2 if ft >= need else 1)
            assert st == exp
print("별: 문턱 확인 (여섯 문제 판 5개, 여덟 문제 판 6개)")

# ------------------------------------------------------------ 5. 안내 문장이 모두 쓰이는가
unused = [k for k in m.TT if k.startswith("T-") and hint_use[k] == 0]
print("한 번도 쓰이지 않은 안내 문장:", unused)

# ------------------------------------------------------------ 결과
print("\n== 센 것")
for k in ["문제지", "복습 문제지", "문제", "다시 풀기 문제", "판 검사", "판정", "첫 오답 안내", "주제가 있는 문제",
          "다시 풀기: 같은 문제", "다시 풀기: 주제가 겹침", "복습: 주제가 겹친 문제지"]:
    print(f"  {k}: {stat[k]:,}")
print("  종류별 문제 수:", {k[3:]: v for k, v in sorted(stat.items()) if k.startswith("종류")})
print("\n== 가장 긴 글")
for k, (n, t) in maxlen.items():
    print(f"  {k} {n}자: {t}")
print("\n== 서로 다른 글의 수:", {k: len(v) for k, v in all_texts.items()})
print("\n== 찍어서 별 둘·셋을 받을 확률")
for sid, (a, b) in guess2.items():
    print(f"  {sid}: 별 둘 {a*100:.4f}%  별 셋 {b*100:.6f}%")
print("\n== 판마다 슬롯별 서로 다른 문제 수와 서로 다른 문제지 수")
for sid, (ks, ns) in variety.items():
    print(f"  {sid}: {ks} / 문제지 {ns}")
print("\n== 등불이 켜 주는 것 (문제 종류, 가림) → 문제 수")
lan = collections.defaultdict(collections.Counter)
for (ty, hide, what), v in lantern_use.items():
    lan[what][(ty, hide)] += v
for what, c in lan.items():
    print(f"  {what}: {sum(c.values()):,}문제 —", ", ".join(f"{ty}{'·' + hd if hd else ''}" for ty, hd in sorted(c)))
json.dump({"stat": dict(stat), "guess": guess2, "lantern": {str(k): v for k, v in lantern_use.items()}, "variety": variety, "maxlen": maxlen,
           "texts": {k: sorted(v) for k, v in all_texts.items()}}, open("checks_out.json", "w"), ensure_ascii=False, indent=1)
