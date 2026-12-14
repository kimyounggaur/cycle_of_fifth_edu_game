# -*- coding: utf-8 -*-
"""오도의 시계탑 — 규칙 모형 v1.0
상세 설계서의 계산 근거. 문제 만들기, 판정, 안내 문장, 별을 이 파일 하나로 계산한다.
음은 '5도 줄' 번호로 다룬다: ... B♭=-2, F=-1, C=0, G=1, D=2, A=3, E=4, B=5, F♯=6 ...
"""
import re

M32 = 0xFFFFFFFF
BASE_SEED = 20261210


# ---------------------------------------------------------------- 난수
def mulberry32(seed):
    st = [seed & M32]

    def nxt():
        st[0] = (st[0] + 0x6D2B79F5) & M32
        a = st[0]
        t = ((a ^ (a >> 15)) * (1 | a)) & M32
        t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M32)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296.0

    return nxt


def ri(rng, n):
    return int(rng() * n)


def pick(rng, xs):
    xs = list(xs)
    return xs[ri(rng, len(xs))]


def shuffled(rng, xs):
    a = list(xs)
    for i in range(len(a) - 1, 0, -1):
        j = ri(rng, i + 1)
        a[i], a[j] = a[j], a[i]
    return a


def seed_for(stage_no, round_no):
    return (BASE_SEED + 1009 * stage_no + 7919 * round_no) & M32


# ---------------------------------------------------------------- 음악
LET = "FCGDAEB"
ALPHA = "CDEFGAB"
BASE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def name(n):
    L = LET[(n + 1) % 7]
    acc = (n + 1) // 7
    return L + ("♯" * acc if acc > 0 else "♭" * (-acc))


def pc(n):
    return (BASE[LET[(n + 1) % 7]] + (n + 1) // 7) % 12


def hour(n):
    return n % 12


def htxt(h):
    h %= 12
    return "12시" if h == 0 else f"{h}시"


def canon(h):
    """자리 → 기본 이름의 5도 줄 번호 (6시는 F♯)"""
    h %= 12
    return h if h <= 6 else h - 12


def plate(h):
    return name(canon(h))


TWIN = {5: -7, 6: -6, 7: 7}  # 쌍둥이 자리의 다른 이름


def sig(t):
    return "조표 없음" if t == 0 else (f"♯ {t}개" if t > 0 else f"♭ {-t}개")


def maj(t):
    return name(t) + "장조"


def mnr(m):
    return name(m) + "단조"


KO = {"C": "다", "D": "라", "E": "마", "F": "바", "G": "사", "A": "가", "B": "나"}


def ko_key(n, minor=False):
    nm = name(n)
    pre = "올림" if "♯" in nm else ("내림" if "♭" in nm else "")
    return pre + KO[nm[0]] + ("단조" if minor else "장조")


SOL = ["파", "도", "솔", "레", "라", "미", "시"]
RN = ["IV", "I", "V", "ii", "vi", "iii", "vii°"]
ORD = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째"]
QUAL3 = ["장", "장", "장", "단", "단", "단", "감"]
SUF3 = {"장": "", "단": "m", "감": "dim"}
SUF7 = ["M7", "M7", "7", "m7", "m7", "m7", "m7(♭5)"]
NTH = ["첫", "두", "세", "네", "다섯", "여섯", "일곱"]
SHARP_ORDER = list("FCGDAEB")
FLAT_ORDER = list("BEADGCF")


def fan(t):
    """장조 t의 부채: 5도 줄 번호 일곱 개 (파 도 솔 레 라 미 시)"""
    return [t - 1 + i for i in range(7)]


def triad(t, slot):
    return name(t - 1 + slot) + SUF3[QUAL3[slot]]


def seventh(t, slot):
    return name(t - 1 + slot) + SUF7[slot]


def variant_name(n):
    """같은 글자, 반음 다른 이름 (5도 문제의 오답 보기)"""
    L = name(n)[0]
    acc = (n + 1) // 7
    if acc > 0:
        return L + "♯" * (acc - 1)
    if acc < 0:
        return L + "♭" * (-acc - 1)
    return L + ("♯" if L in "CF" else "♭")


# ---------------------------------------------------------------- 조사
def batchim(s):
    s = s.strip()
    ch = s[-1]
    if "가" <= ch <= "힣":
        return (ord(ch) - 0xAC00) % 28 != 0
    if s.endswith("(♭5)"):
        return False  # 파이브
    if ch == "7":
        return True  # 세븐
    if ch in "♯♭":
        return True  # 샵, 플랫
    if s.endswith("dim"):
        return False  # 디미니시
    if ch == "m":
        return False  # 마이너
    if ch in "ABCDEFG":
        return False  # 에이 비 씨 디 이 에프 지
    if ch.isdigit():
        return ch in "013678"  # 영 일 삼 육 칠 팔
    return False


def rieul(s):
    ch = s.strip()[-1]
    if "가" <= ch <= "힣":
        return (ord(ch) - 0xAC00) % 28 == 8
    return ch in "178" and not s.strip().endswith("7") or False


def J(s, pair):
    a, b = pair.split("/")
    if pair == "으로/로" and rieul(s):
        return s + b
    return s + (a if batchim(s) else b)


def fmt(tpl, **kw):
    def rep(m):
        v = str(kw[m.group(1)])
        return J(v, m.group(2)) if m.group(2) else v

    return re.sub(r"\{(\w+)(?:\|([^}]+))?\}", rep, tpl)


# ---------------------------------------------------------------- 글: 주문 틀(J), 할 일(D), 안내(T), 풀이(E)
JT = {
    "J-01": "{X}에서 5도 위로 가면 어떤 음일까요?",
    "J-02": "{X}에서 5도 아래로 가면 어떤 음일까요?",
    "J-03": "{X|은/는} 몇 시 자리일까요?",
    "J-04": "{H} 자리의 숫자판은 무엇일까요?",
    "J-05": "숫자판 {k}개가 떨어졌어요. 제자리에 달아 주세요.",
    "J-06": "{K}의 조표는 무엇일까요?",
    "J-07": "{S}인 장조는 어디일까요?",
    "J-08": "조표가 없는 장조는 어디일까요?",
    "J-09": "이 조표를 쓰는 장조는 어디일까요?",
    "J-10": "{S}인 단조는 어디일까요?",
    "J-11": "이 조표를 쓰는 단조는 어디일까요?",
    "J-12": "{A}이 {nth} 번째로 붙는 음은 무엇일까요?",
    "J-13": "{X}에 {A}이 붙은 다음에는 어느 음에 붙을까요?",
    "J-14": "{K}의 조표를 차례대로 만들어 주세요.",
    "J-15": "{K1}에서 {K2}로 가면 새로 들어오는 음은 무엇일까요?",
    "J-16": "{K}의 나란한 단조는 어디일까요?",
    "J-17": "{K}의 나란한 장조는 어디일까요?",
    "J-18": "{K}와 으뜸음이 같은 {M}의 조표는 무엇일까요?",
    "J-19": "{K}에서 {M}로 가려면 큰 바늘을 어디로 돌릴까요?",
    "J-20": "{K}와 {M}는 어떤 사이일까요?",
    "J-21": "{K}의 {R} 화음은 어느 칸일까요?",
    "J-22": "{K}에서 {X} 위에 쌓은 화음은 무엇일까요?",
    "J-23": "{K}의 {R} 화음은 무엇일까요?",
    "J-24": "{K}에서 {X} 위에 쌓은 7화음은 무엇일까요?",
    "J-25": "이 셋이 주요 3화음인 장조는 어디일까요?",
    "J-26": "이 셋이 모두 들어 있는 장조는 어디일까요?",
    "J-27": "{K}와 조표가 하나만 다른 장조 둘은 어디일까요?",
    "J-28": "{K1}와 {K2}는 몇 칸 떨어져 있을까요?",
    "J-29": "{K1}와 {K2}는 같은 음이 몇 개일까요?",
    "J-30": "{X|이/가} 5도 아래로 떨어지면 어느 칸일까요?",
    "J-31": "{K}의 V7 화음은 어느 칸일까요?",
    "J-32": "이 진행의 집은 어느 칸일까요?",
    "J-33": "{K}의 ii–V–I를 차례로 눌러 주세요.",
    "J-34": "{K}의 vi–ii–V–I를 차례로 눌러 주세요.",
    "J-35": "{K}의 iii–vi–ii–V–I를 차례로 눌러 주세요.",
    "J-36": "{K}의 일곱 화음을 IV부터 5도씩 내려가며 눌러 주세요.",
    "J-37": "{X}에서 {Y}까지 5도씩 떨어지는 길을 눌러 주세요.",
    "J-38": "빈칸에 들어갈 화음은 무엇일까요?",
    "J-39": "{K}에서 {X|으로/로} 떨어지는 딸림7화음은 어느 칸일까요?",
    "J-40": "{X}의 맞은편 화음은 어느 칸일까요?",
    "J-41": "{X|이/가} 반음 아래로 내려앉는 집은 어느 칸일까요?",
}

TODO = {
    "보기": "보기에서 골라요",
    "칸": "칸을 누르고 [확인]을 눌러요",
    "칸들": "두 칸을 누르고 [확인]을 눌러요",
    "차례": "차례대로 누르고 [확인]을 눌러요",
    "톱니": "기호를 고르고 음을 차례대로 눌러요",
    "쟁반": "숫자판을 누른 다음 빈 칸을 눌러요",
    "작은바늘": "작은 바늘이 가리킬 칸을 누르고 [확인]을 눌러요",
    "큰바늘": "큰 바늘이 가리킬 칸을 누르고 [확인]을 눌러요",
}

TT = {
    "T-01": "거꾸로 갔어요. 5도 위는 시계 방향이에요.",
    "T-02": "거꾸로 갔어요. 5도 아래는 반시계 방향이에요.",
    "T-03": "글자는 맞아요. 반음이 일곱 칸인지 건반에서 세어 보세요.",
    "T-04": "너무 멀리 갔어요. 5도는 글자로 다섯 번째예요.",
    "T-05": "5도는 글자로 다섯 번째, 반음으로 일곱 칸이에요.",
    "T-06": "반대쪽 반이에요. 오른쪽은 5도씩 위, 왼쪽은 5도씩 아래예요.",
    "T-07": "아주 가까워요. 12시에서 5도씩 다시 세어 보세요.",
    "T-08": "12시의 C에서 5도씩 세어 가 보세요.",
    "T-09": "그 숫자판은 반대쪽 반에 있어요.",
    "T-10": "두 칸 떨어진 숫자판이에요. 5도씩 다시 세어 보세요.",
    "T-11": "제자리에 온 숫자판이 아직 없어요. 5도씩 세어 보세요.",
    "T-12": "{m}개는 제자리예요. 나머지를 다시 달아 보세요.",
    "T-13": "개수는 맞아요. 12시의 어느 쪽인지 다시 보세요.",
    "T-14": "기호는 맞아요. 12시에서 몇 칸인지 다시 세어 보세요.",
    "T-15": "12시가 아닌 자리예요. 몇 칸 떨어져 있는지 세어 보세요.",
    "T-16": "12시는 한 칸도 가지 않은 자리예요.",
    "T-17": "나란한 장조부터 찾아요. 작은 바늘에서 반시계 방향으로 3칸이에요.",
    "T-18": "반대쪽이에요. 샵은 시계 방향, 플랫은 반시계 방향으로 세요.",
    "T-19": "한 칸 차이예요. 12시에서 다시 세어 보세요.",
    "T-20": "12시에서 조표 수만큼 칸을 세어 가 보세요.",
    "T-21": "샵은 마지막 샵의 반음 위, 플랫은 끝에서 둘째 플랫을 보세요.",
    "T-22": "거기는 나란한 장조의 집이에요. 작은 바늘은 어디일까요?",
    "T-23": "장조의 집을 먼저 찾고, 거기서 작은 바늘 자리를 찾아요.",
    "T-24": "샵이 붙는 차례는 11시부터 시계 방향으로 읽어요.",
    "T-25": "플랫이 붙는 차례는 5시부터 반시계 방향으로 읽어요.",
    "T-26": "샵 조인지 플랫 조인지 다시 보세요. 12시의 어느 쪽인가요?",
    "T-27": "음은 다 맞아요. 붙는 차례대로 눌러 주세요.",
    "T-28": "차례는 맞아요. 개수를 다시 세어 보세요.",
    "T-29": "붙는 차례의 첫 음부터 하나씩 눌러 보세요.",
    "T-30": "그 음은 나가는 음이에요. 대신 들어오는 음을 찾아요.",
    "T-31": "한 칸 더 갔을 때 들어오는 음이에요.",
    "T-32": "반대 방향으로 갔을 때 들어오는 음이에요.",
    "T-33": "방향이 반대예요. 작은 바늘은 큰 바늘의 시계 방향 쪽에 있어요.",
    "T-34": "방향이 반대예요. 큰 바늘은 작은 바늘의 반시계 방향 쪽에 있어요.",
    "T-35": "한 칸 차이예요. 두 바늘 사이는 3칸이에요.",
    "T-36": "거기는 문제에 나온 조의 집이에요. 짝이 되는 조를 찾아요.",
    "T-37": "부채의 '도'와 '라' 칸을 떠올려 보세요.",
    "T-38": "그건 {K}의 조표예요. 단조가 되면 조표가 달라져요.",
    "T-39": "방향이 반대예요. 단조가 되면 플랫 쪽으로 가요.",
    "T-40": "거의 맞아요. 조표가 몇 개 달라지는지 다시 세어 보세요.",
    "T-41": "방향이 반대예요. 단조가 되면 반시계 방향으로 가요.",
    "T-42": "한 칸 차이예요. 몇 칸을 돌리는지 다시 세어 보세요.",
    "T-43": "거기는 {K}의 자리예요. 단조의 조표 자리로 돌려요.",
    "T-44": "으뜸음이 같은 단조는 플랫 쪽에 있어요. 조표가 3개 달라요.",
    "T-45": "두 조의 조표를 견줘 보세요. 같은가요?",
    "T-46": "두 조의 으뜸음을 견줘 보세요. 같은가요?",
    "T-47": "조표와 으뜸음을 하나씩 견줘 보세요.",
    "T-48": "그 칸은 {R} 화음의 자리예요.",
    "T-49": "부채 밖의 칸이에요. 식구는 부채 안 일곱 칸에 있어요.",
    "T-50": "부채에서 {X}의 칸을 찾아요. 앞 셋, 가운데 셋, 끝 칸이 달라요.",
    "T-51": "근음은 맞아요. 부채의 몇째 칸인지에 따라 성질이 정해져요.",
    "T-52": "다른 번호의 화음이에요. 부채의 칸을 다시 세어 보세요.",
    "T-53": "근음은 맞아요. 부채의 칸마다 7화음의 종류가 정해져 있어요.",
    "T-54": "그 조에서는 셋 가운데 하나가 식구가 아니에요.",
    "T-55": "세 화음의 자리를 시계판에서 찾아보세요. 이웃한 세 칸이에요.",
    "T-56": "거기는 나란한 단조의 집이에요. 장조의 집을 찾아요.",
    "T-57": "세 단화음은 부채의 가운데 세 칸이에요. 부채를 맞춰 보세요.",
    "T-58": "하나는 맞아요. 다른 하나를 다시 찾아보세요.",
    "T-59": "조표가 하나 다른 조는 한 칸 떨어진 조예요.",
    "T-60": "두 집 사이의 칸을 가까운 쪽으로 세어 보세요.",
    "T-61": "한 칸 멀어질 때마다 같은 음이 하나씩 줄어요.",
    "T-62": "방향이 반대예요. 떨어질 때는 반시계 방향이에요.",
    "T-63": "딸림7화음은 5도 아래로 떨어져요. 한 칸만 움직여요.",
    "T-64": "거기는 IV의 자리예요. V는 어느 쪽 이웃일까요?",
    "T-65": "거기는 집이에요. V7은 집으로 떨어지는 화음이에요.",
    "T-66": "V는 집에서 5도 위예요.",
    "T-67": "거기는 둘째 화음의 칸이에요. 한 번 더 떨어져요.",
    "T-68": "거기는 첫 화음의 칸이에요. 두 번 떨어져요.",
    "T-69": "첫 화음에서 반시계 방향으로 한 칸씩 따라가 보세요.",
    "T-70": "칸은 다 맞아요. 누르는 차례를 바꿔 보세요.",
    "T-71": "첫 화음의 칸부터 다시 찾아보세요.",
    "T-72": "거꾸로 가는 시계예요. 반시계 방향으로 가요.",
    "T-73": "IV 다음에는 맞은편으로 건너가요. 부채의 끝 칸이에요.",
    "T-74": "5도씩 내려가는 길이에요. 한 칸씩 따라가 보세요.",
    "T-75": "근음은 맞아요. 이 자리의 7화음 종류를 떠올려 보세요.",
    "T-76": "근음이 달라요. 5도씩 내려가는 길을 따라가 보세요.",
    "T-77": "방향이 반대예요. 목표보다 시계 방향 쪽에서 떨어져요.",
    "T-78": "거기는 목표 화음의 칸이에요. 그 화음으로 떨어지는 칸을 찾아요.",
    "T-79": "목표로 떨어지려면 목표의 5도 위에서 시작해요.",
    "T-80": "맞은편은 시계에서 여섯 칸 떨어진 칸이에요.",
    "T-81": "그건 5도 아래로 떨어진 칸이에요. 이 화음은 반음 아래로 가요.",
    "T-82": "반음 아래의 음을 건반에서 찾아보세요.",
    "T-83": "조표가 없으면 한 칸도 가지 않은 자리예요.",
    "T-84": "한 칸 차이예요. 작은 바늘은 큰 바늘에서 3칸이에요.",
    # 풀이(정답 공개) 틀
    "E-01": "{A|이에요/예요}. {X}에서 글자로 다섯 번째({path}), 반음으로 일곱 칸 {dir}예요.",
    "E-02": "{H}예요. {X|은/는} C에서 5도씩 {dir} {n}번 간 자리예요.",
    "E-03": "{A|이에요/예요}. {H}는 C에서 5도씩 {dir} {n}번 간 자리예요.",
    "E-04": "제자리는 이래요: {list}.",
    "E-05": "{A|이에요/예요}. {K}는 {H} 자리, 12시에서 {dir} {n}칸이에요.",
    "E-06": "조표 없음이에요. {K}는 12시 자리예요.",
    "E-07": "{A|이에요/예요}. {M}는 {K}와 조표가 같아요. {K}는 {H} 자리예요.",
    "E-08": "{H}, {K}예요. 12시에서 {dir} {n}칸이에요.",
    "E-09": "{H}, {K}예요. 조표 없음은 12시예요.",
    "E-10": "{H}, {M}예요. {K}와 조표가 같고, 큰 바늘에서 3칸이에요.",
    "E-11": "{A|이에요/예요}. {acc}은 {order}의 차례로 붙어요. {A|은/는} {nth} 번째예요.",
    "E-12": "{A|이에요/예요}. 차례대로 {list}.",
    "E-13": "{A|이에요/예요}. {L|이/가} 나가고 {A|이/가} 들어와요. 새 음은 {K}의 '{sol}'예요.",
    "E-14": "{H}, {M}예요. 큰 바늘에서 시계 방향으로 3칸, 단3도 아래 음이에요.",
    "E-15": "{H}, {K}예요. 작은 바늘에서 반시계 방향으로 3칸이에요.",
    "E-16": "{A|이에요/예요}. {M}는 {R}와 조표가 같아요. {K}에서 플랫 쪽으로 3칸이에요.",
    "E-17": "{H}예요. {M}는 {R}와 조표가 같아요({S}). 반시계 방향으로 3칸이에요.",
    "E-18": "나란한조예요. 두 조는 조표가 같아요({S}).",
    "E-19": "같은으뜸음조예요. 둘 다 {X}에서 시작하고, 조표는 3개 달라요.",
    "E-20": "둘 다 아니에요. 조표도({S1}, {S2}) 으뜸음도 달라요.",
    "E-21": "{H}, {A|이에요/예요}. 부채의 {ord} 칸, '{sol}' 위의 화음이에요.",
    "E-22": "{A}이에요. {X|은/는} 부채의 {ord} 칸이에요. {C}, {R} 화음이에요.",
    "E-23": "{A|이에요/예요}. {R}는 부채의 {ord} 칸이라 {qual}이에요.",
    "E-24": "{A|이에요/예요}. {X|은/는} 부채의 {ord} 칸이고, 그 칸의 7화음은 {suf|이에요/예요}.",
    "E-25": "{H}, {K}예요. {list|이/가} 부채의 앞 세 칸이에요.",
    "E-26": "{H}, {K}예요. {list|은/는} 부채의 가운데 세 칸이에요.",
    "E-27": "{H1}의 {K1}, {H2}의 {K2}예요. 옆 칸의 조는 조표가 하나만 달라요.",
    "E-28": "{A}이에요. {H1}와 {H2} 사이예요. 같은 음은 {c}개예요.",
    "E-29": "{A}예요. 두 조는 {d}칸 떨어져 있고, 한 칸마다 하나씩 줄어요.",
    "E-30": "{H}예요. {X|은/는} 반시계 방향 한 칸, {Y|으로/로} 떨어져요.",
    "E-31": "{H}, {X|이에요/예요}. 집의 시계 방향 옆 칸이에요.",
    "E-32": "{H}, {K}의 집이에요. {P}.",
    "E-33": "{P}. 반시계 방향으로 한 칸씩이에요.",
    "E-34": "{P}. IV에서 vii°로 갈 때만 맞은편으로 건너가요.",
    "E-35": "{A|이에요/예요}. {P}.",
    "E-36": "{H}, {X|이에요/예요}. {X} → {Y}. 목표의 시계 방향 옆 칸이에요.",
    "E-37": "{H}, {Y|이에요/예요}. {X|과/와} {Y|은/는} 3음과 7음이 서로 바뀐 같은 두 음을 가져요.",
    "E-38": "{H}, {K}의 집이에요. {X|은/는} {V} 대신 쓴 화음이라 반음 아래로 가요.",
}

# 낱말 줄기: (번호, 단원, 물음, 보기[첫째가 정답], 안내, 풀이)
WORDS = [
    ("W-01", 1, "완전5도는 건반에서 반음 몇 칸일까요?", ["일곱 칸", "다섯 칸", "여섯 칸", "여덟 칸"], "C와 G 사이를 건반에서 세어 보세요.", "완전5도는 반음 일곱 칸이에요. 글자로는 다섯 번째예요."),
    ("W-02", 1, "시계 방향으로 한 칸 가면 음이 어떻게 될까요?", ["5도 위가 돼요", "5도 아래가 돼요", "반음 위가 돼요", "온음 위가 돼요"], "12시의 C 다음 칸을 떠올려 보세요.", "시계 방향 한 칸은 5도 위예요. C 다음이 G예요."),
    ("W-03", 1, "5도씩 몇 번 가면 처음 음으로 돌아올까요?", ["열두 번", "일곱 번", "여덟 번", "열 번"], "시계판의 칸 수를 세어 보세요.", "열두 번이에요. 열두 음을 한 번씩 지나 제자리로 와요."),
    ("W-04", 1, "6시 자리의 두 이름은 무엇일까요?", ["F♯과 G♭", "C♯과 D♭", "B와 C♭", "A♯과 B♭"], "오른쪽으로 여섯 걸음, 왼쪽으로 여섯 걸음 간 음이에요.", "6시는 F♯이자 G♭이에요. 같은 건반의 두 이름이에요."),
    ("W-05", 1, "검은건반 음은 시계판의 어디에 모여 있을까요?", ["6시부터 10시까지", "12시부터 4시까지", "1시부터 5시까지", "9시부터 1시까지"], "12시 둘레는 흰건반 음이에요.", "검은건반 다섯 음은 6시부터 10시까지예요."),
    ("W-06", 1, "5도는 글자로 세면 몇 번째 글자일까요?", ["다섯 번째", "네 번째", "여섯 번째", "일곱 번째"], "C에서 G까지 글자를 세어 보세요. C가 첫 번째예요.", "다섯 번째예요. C D E F G."),
    ("W-07", 2, "조표가 없는 장조는 몇 시에 있을까요?", ["12시", "6시", "3시", "9시"], "한 칸도 가지 않은 자리예요.", "12시의 C장조예요."),
    ("W-08", 2, "12시에서 시계 방향으로 한 칸 갈 때마다 무엇이 늘어날까요?", ["샵 하나", "플랫 하나", "샵 둘", "아무것도"], "12시 다음의 1시는 G장조예요.", "샵이 하나씩 늘어요. 1시는 샵 1개, 2시는 샵 2개예요."),
    ("W-09", 2, "샵이 붙는 차례는 무엇일까요?", ["F C G D A E B", "B E A D G C F", "C D E F G A B", "C G D A E B F"], "11시부터 시계 방향으로 읽어 보세요.", "F C G D A E B, 파도솔레라미시예요."),
    ("W-10", 2, "플랫이 붙는 차례는 무엇일까요?", ["B E A D G C F", "F C G D A E B", "C F B E A D G", "B A G F E D C"], "5시부터 반시계 방향으로 읽어 보세요.", "B E A D G C F, 시미라레솔도파예요."),
    ("W-11", 2, "샵 조표에서 장조의 으뜸음은 어떻게 찾을까요?", ["마지막 샵의 반음 위", "첫 샵의 반음 위", "마지막 샵의 음", "끝에서 둘째 샵"], "샵이 하나(F♯)인 조는 G장조예요.", "마지막 샵의 반음 위가 으뜸음이에요. 마지막 샵은 '시'예요."),
    ("W-12", 2, "플랫 조표에서 장조의 으뜸음은 어떻게 찾을까요?", ["끝에서 둘째 플랫", "마지막 플랫", "첫 플랫", "마지막 플랫의 반음 위"], "플랫이 둘(B♭ E♭)인 조는 B♭장조예요.", "끝에서 둘째 플랫이 으뜸음이에요. 플랫이 하나면 F장조예요."),
    ("W-13", 2, "새로 붙는 샵은 새 조의 계이름으로 무엇일까요?", ["시", "파", "도", "솔"], "G장조에 새로 붙는 F♯을 계이름으로 불러 보세요.", "새 샵은 새 조의 '시'예요. 새 플랫은 새 조의 '파'예요."),
    ("W-14", 2, "샵 6개인 장조와 플랫 6개인 장조는 어떤 사이일까요?", ["같은 자리의 쌍둥이", "이웃한 두 조", "맞은편의 두 조"], "두 조의 으뜸음을 건반에서 찾아보세요.", "F♯장조와 G♭장조는 6시의 쌍둥이예요. 소리는 같고 이름만 달라요."),
    ("W-15", 3, "조표가 같은 장조와 단조를 무엇이라고 할까요?", ["나란한조", "같은으뜸음조", "딸림조"], "C장조와 A단조 같은 사이예요.", "나란한조예요. 조표가 같고 으뜸음이 달라요."),
    ("W-16", 3, "작은 바늘은 큰 바늘에서 시계 방향으로 몇 칸일까요?", ["3칸", "1칸", "2칸", "4칸"], "C장조와 A단조의 자리를 떠올려 보세요.", "3칸이에요. 두 바늘은 늘 직각이에요."),
    ("W-17", 3, "으뜸음이 같은 장조와 단조는 조표가 몇 개 다를까요?", ["3개", "1개", "2개", "같아요"], "C장조와 C단조의 조표를 견줘 보세요.", "3개 달라요. 단조가 플랫 쪽으로 3칸이에요."),
    ("W-18", 3, "단조의 으뜸음은 계이름으로 무엇일까요?", ["라", "도", "미", "솔"], "부채에서 작은 바늘이 가리키는 칸이에요.", "'라'예요. 장조는 '도', 단조는 '라'가 집이에요."),
    ("W-19", 3, "C장조와 C단조처럼 으뜸음이 같은 두 조를 무엇이라고 할까요?", ["같은으뜸음조", "나란한조", "이웃한 조"], "두 조는 같은 음에서 시작해요.", "같은으뜸음조예요. 조표는 3개 달라요."),
    ("W-20", 4, "주요 3화음 I·IV·V는 시계판에서 어떻게 놓여 있을까요?", ["이웃한 세 칸", "한 칸씩 건너", "서로 맞은편", "직각으로"], "C장조의 F, C, G를 시계판에서 찾아보세요.", "이웃한 세 칸이에요. 가운데가 I, 왼쪽이 IV, 오른쪽이 V예요."),
    ("W-21", 4, "부채의 일곱 칸에 쌓은 화음의 성질은 차례대로 무엇일까요?", ["장 장 장 단 단 단 감", "장 단 단 장 장 단 감", "단 단 단 장 장 장 감", "장 장 단 단 단 감 감"], "앞 세 칸이 주요 3화음이에요.", "장 장 장 단 단 단 감이에요. 앞 셋, 가운데 셋, 끝 하나예요."),
    ("W-22", 4, "부채의 끝 칸 '시' 위에 쌓은 화음은 무엇일까요?", ["감3화음", "장3화음", "단3화음"], "일곱 식구 가운데 하나뿐인 성질이에요.", "감3화음이에요. 조마다 하나뿐이에요."),
    ("W-23", 4, "한 칸 떨어진 두 장조는 같은 음이 몇 개일까요?", ["6개", "7개", "5개", "4개"], "부채를 한 칸 밀면 음이 몇 개 바뀌나요?", "6개예요. 한 칸 멀어질 때마다 하나씩 줄어요."),
    ("W-24", 4, "IV는 I의 어느 쪽 이웃일까요?", ["반시계 방향 쪽", "시계 방향 쪽", "맞은편", "3칸 옆"], "C장조의 IV는 F예요. F는 몇 시인가요?", "반시계 방향 쪽이에요. 시계 방향 쪽 이웃은 V예요."),
    ("W-25", 5, "V7이 I로 갈 때 근음은 시계판에서 어떻게 움직일까요?", ["반시계 방향으로 한 칸", "시계 방향으로 한 칸", "맞은편으로", "3칸 옆으로"], "G7이 C로 갈 때를 떠올려 보세요.", "반시계 방향으로 한 칸, 5도 아래예요."),
    ("W-26", 5, "ii–V–I의 7화음 종류는 차례대로 무엇일까요?", ["m7 – 7 – M7", "M7 – 7 – m7", "m7 – M7 – 7", "7 – m7 – M7"], "부채의 넷째, 셋째, 둘째 칸의 7화음이에요.", "m7 – 7 – M7이에요. C장조라면 Dm7 – G7 – CM7."),
    ("W-27", 5, "일곱 화음을 5도씩 내려가며 돌 때 한 번만 나오는 간격은 무엇일까요?", ["세온음", "반음", "온음", "장3도"], "부채의 첫 칸에서 끝 칸으로 건너뛸 때예요.", "세온음이에요. IV에서 vii°로 갈 때 한 번 나와요."),
    ("W-28", 5, "그 세온음은 어느 화음에서 어느 화음으로 갈 때 나올까요?", ["IV에서 vii°로", "V에서 I로", "ii에서 V로", "vi에서 ii로"], "부채의 양 끝에 있는 두 화음이에요.", "IV에서 vii°로 갈 때예요. C장조라면 F에서 B예요."),
    ("W-29", 6, "시계판에서 맞은편에 있는 두 음의 간격은 무엇일까요?", ["세온음", "완전5도", "반음", "장3도"], "12시의 C와 6시의 F♯ 사이예요.", "세온음이에요. 반음 여섯 칸이에요."),
    ("W-30", 6, "맞은편 대리 화음은 목표 화음의 어디에서 내려앉을까요?", ["반음 위", "반음 아래", "5도 위", "온음 위"], "D♭7이 C로 내려앉을 때를 떠올려 보세요.", "반음 위예요. G7 대신 D♭7을 쓰면 C로 반음 내려앉아요."),
]
WORD = {w[0]: w for w in WORDS}


# ---------------------------------------------------------------- 문제 만들기
def _q(**kw):
    kw.setdefault("tries", 2)
    kw.setdefault("show", None)
    kw["todo"] = TODO[kw.pop("todo", None) or kw["input"]]
    return kw


def _opts(rng, raw):
    """raw: [(보기, 갈래)] — 첫째가 정답. 섞어서 돌려준다."""
    labels = [o for o, _ in raw]
    assert len(set(labels)) == len(labels), ("보기가 겹침", raw)
    sh = shuffled(rng, raw)
    return [o for o, _ in sh], {o: c for o, c in sh}


def g01(rng, s):
    d = s["dir"] if "dir" in s else pick(rng, [1, -1])
    if "start" in s:
        n0 = s["start"]
    else:
        n0 = pick(rng, s.get("pool") or (list(range(-5, 6)) if d == 1 else list(range(-4, 7))))
    ans = n0 + d
    c, far = n0 + 2 * d, "두칸"
    if abs(c) > 6:
        c, far = n0 - 2 * d, "그밖"
    options, cls = _opts(rng, [(name(ans), "정답"), (name(n0 - d), "거꾸로"), (variant_name(ans), "변화표"), (name(c), far)])
    i = ALPHA.index(name(n0)[0])
    path = " ".join(ALPHA[(i + d * k) % 7] for k in range(5))
    hint = {"거꾸로": "T-01" if d == 1 else "T-02", "변화표": "T-03", "두칸": "T-04", "그밖": "T-05"}
    return _q(type="Q-01", var="위" if d == 1 else "아래", key=("Q-01", d, n0), input="보기", layout="다",
              prompt=fmt(JT["J-01" if d == 1 else "J-02"], X=name(n0)), options=options, cls=cls, answer=name(ans),
              hint={o: (hint[c], {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-01"], A=name(ans), X=name(n0), path=path, dir="위" if d == 1 else "아래"),
              secrets=[name(ans)], ruler=bool(s.get("ruler")), n0=n0, d=d)


def g02(rng, s):
    h = pick(rng, s["pool"])
    nm = plate(h)
    up = h <= 6
    return _q(type="Q-02", var="", key=("Q-02", h), input="칸", layout="가",
              prompt=fmt(JT["J-03"], X=nm), answer=h, h=h,
              reveal=fmt(TT["E-02"], H=htxt(h), X=nm, dir="위로" if up else "아래로", n=h if up else 12 - h),
              secrets=[htxt(h)])


def c02(q, r):
    h = q["answer"]
    if r == h:
        return "정답", None
    if h != 6 and r == (12 - h) % 12:
        return "반대쪽", ("T-06", {})
    if (r - h) % 12 in (1, 11):
        return "한칸", ("T-07", {})
    return "그밖", ("T-08", {})


def g03(rng, s):
    h = pick(rng, s["pool"])
    third = (12 - h) % 12
    tc = "반대쪽"
    if third == h or third == 0:
        third, tc = (h + 2) % 12, "두칸"
    options, cls = _opts(rng, [(plate(h), "정답"), (plate(h - 1), "이웃"), (plate(h + 1), "이웃"), (plate(third), tc)])
    hint = {"이웃": "T-07", "반대쪽": "T-09", "두칸": "T-10"}
    up = h <= 6
    return _q(type="Q-03", var="", key=("Q-03", h), input="보기", layout="다",
              prompt=fmt(JT["J-04"], H=htxt(h)), options=options, cls=cls, answer=plate(h), h=h,
              hint={o: (hint[c], {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-03"], A=plate(h), H=htxt(h), dir="위로" if up else "아래로", n=h if up else 12 - h),
              secrets=[plate(h)])


def g04(rng, s):
    k = s["k"]
    hs = sorted(shuffled(rng, list(range(1, 12)))[:k])
    tray = shuffled(rng, hs)
    return _q(type="Q-04", var=f"{k}개", key=("Q-04", tuple(hs)), input="쟁반", layout="가",
              prompt=fmt(JT["J-05"], k=k), answer=tuple(tray), hours=hs, tray=tray,
              reveal=fmt(TT["E-04"], list=", ".join(f"{htxt(h)} {plate(h)}" for h in hs)),
              secrets=[])


def c04(q, r):
    tray = q["tray"]
    m = sum(1 for a, b in zip(r, tray) if a == b)
    if m == len(tray):
        return "정답", None
    if m == 0:
        return "0개", ("T-11", {})
    return "몇개", ("T-12", {"m": m})


def g05(rng, s):
    wid = pick(rng, s["pool"])
    _, _, prompt, opts, hint, exp = WORD[wid]
    options, cls = _opts(rng, [(opts[0], "정답")] + [(o, "오답") for o in opts[1:]])
    return _q(type="Q-05", var=wid, key=("Q-05", wid), input="보기", layout="라",
              prompt=prompt, options=options, cls=cls, answer=opts[0],
              hint={o: ("W", {"text": hint}) for o in opts[1:]}, reveal=exp, secrets=[opts[0]],
              tries=1 if len(opts) == 2 else 2)


def g06(rng, s):
    t = pick(rng, s["pool"])
    minor = bool(s.get("minor"))
    if t == 0:
        raw = [(sig(0), "정답"), (sig(1), "영"), (sig(-1), "영"), (sig(2), "영")]
    else:
        sg = 1 if t > 0 else -1
        cand = [t + sg, t - sg] if abs(t) <= 6 else [t - sg, t - 2 * sg]
        raw = [(sig(t), "정답"), (sig(-t), "기호")] + [(sig(c), "없음" if c == 0 else "개수") for c in cand]
    options, cls = _opts(rng, raw)
    K = mnr(t + 3) if minor else maj(t)
    hid = {"기호": "T-13", "개수": "T-14", "없음": "T-15", "영": "T-16"}
    if minor:
        hint = {o: ("T-17", {}) for o, c in cls.items() if c != "정답"}
        reveal = fmt(TT["E-07"], A=sig(t), M=K, K=maj(t), H=htxt(hour(t)))
    else:
        hint = {o: (hid[c], {}) for o, c in cls.items() if c != "정답"}
        if t == 0:
            reveal = fmt(TT["E-06"], K=K)
        else:
            reveal = fmt(TT["E-05"], A=sig(t), K=K, H=htxt(hour(t)), dir="시계 방향으로" if t > 0 else "반시계 방향으로", n=abs(t))
    return _q(type="Q-06", var="단조" if minor else "장조", key=("Q-06", minor, t), input="보기", layout="다",
              prompt=fmt(JT["J-06"], K=K), options=options, cls=cls, answer=sig(t), hint=hint, reveal=reveal,
              secrets=[sig(t)], t=t, minor=minor)


def g07(rng, s):
    t = pick(rng, s["pool"])
    minor = bool(s.get("minor"))
    staff = bool(s.get("staff"))
    ans = hour(t + 3) if minor else hour(t)
    if minor:
        prompt = JT["J-11"] if staff else fmt(JT["J-10"], S=sig(t))
        reveal = fmt(TT["E-10"], H=htxt(ans), M=mnr(t + 3), K=maj(t))
    else:
        prompt = JT["J-09"] if staff else (JT["J-08"] if t == 0 else fmt(JT["J-07"], S=sig(t)))
        if t == 0:
            reveal = fmt(TT["E-09"], H=htxt(ans), K=maj(t))
        else:
            reveal = fmt(TT["E-08"], H=htxt(ans), K=maj(t), dir="시계 방향으로" if t > 0 else "반시계 방향으로", n=abs(t))
    var = ("단조·" if minor else "장조·") + ("오선" if staff else "글")
    return _q(type="Q-07", var=var, key=("Q-07", minor, staff, t), input="칸", layout="가",
              prompt=prompt, answer=ans, reveal=reveal, secrets=[htxt(ans)], t=t, minor=minor, staff=staff,
              show=("오선", t) if staff else None, todo="작은바늘" if minor else None)


def c07(q, r):
    a, t, minor = q["answer"], q["t"], q["minor"]
    if r == a:
        return "정답", None
    if t == 0 and not minor:
        return "영", ("T-83", {})
    if minor and r == hour(t):
        return "장조자리", ("T-22", {})
    mirror = hour(-t + (3 if minor else 0))
    if t != 0 and mirror != a and r == mirror:
        return "반대쪽", ("T-18", {})
    if (r - a) % 12 in (1, 11):
        return "한칸", ("T-84" if minor else "T-19", {})
    if minor:
        return "그밖", ("T-23", {})
    return "그밖", ("T-21" if q["staff"] else "T-20", {})


def g08(rng, s):
    sharp = s["sharp"] if "sharp" in s else pick(rng, [True, False])
    order = SHARP_ORDER if sharp else FLAT_ORDER
    other = FLAT_ORDER if sharp else SHARP_ORDER
    mode = s.get("mode", "n번째")
    n = pick(rng, s["ns"])
    acc = "샵" if sharp else "플랫"
    if mode == "n번째":
        idx, given = n, None
        prompt = fmt(JT["J-12"], A=acc, nth=NTH[n - 1])
    else:
        idx, given = n + 1, order[n - 1]
        prompt = fmt(JT["J-13"], X=given, A=acc)
    ans = order[idx - 1]
    cand = []
    for j in (idx - 2, idx, None, idx - 3, idx + 1):
        c = other[idx - 1] if j is None else (order[j] if 0 <= j <= 6 else None)
        if c and c != ans and c != given and c not in cand:
            cand.append(c)
    options, cls = _opts(rng, [(ans, "정답")] + [(c, "차례") for c in cand[:3]])
    hid = "T-24" if sharp else "T-25"
    return _q(type="Q-08", var=("샵·" if sharp else "플랫·") + mode, key=("Q-08", sharp, mode, n), input="보기", layout="다",
              prompt=prompt, options=options, cls=cls, answer=ans,
              hint={o: (hid, {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-11"], A=ans, acc=acc, order=" ".join(order), nth=NTH[idx - 1]), secrets=[ans])


def g09(rng, s):
    t = pick(rng, s["pool"])
    minor = bool(s.get("minor"))
    sharp = t > 0
    order = SHARP_ORDER if sharp else FLAT_ORDER
    seq = tuple(order[:abs(t)])
    K = mnr(t + 3) if minor else maj(t)
    mark = "♯" if sharp else "♭"
    return _q(type="Q-09", var="단조" if minor else "장조", key=("Q-09", minor, t), input="톱니", layout="다",
              prompt=fmt(JT["J-14"], K=K), answer=(sharp, seq), t=t, minor=minor,
              reveal=fmt(TT["E-12"], A=sig(t), list=" ".join(L + mark for L in seq)), secrets=[])


def c09(q, r):
    sharp, seq = q["answer"]
    order = SHARP_ORDER if r[0] else FLAT_ORDER
    if r == (sharp, seq):
        return "정답", None
    if r[0] != sharp:
        return "기호", ("T-26", {})
    if set(r[1]) == set(seq):
        return "차례", ("T-27", {})
    if tuple(r[1]) == tuple(order[:len(r[1])]):
        return "개수", ("T-28", {})
    return "그밖", ("T-29", {})


def g10(rng, s):
    d = s["dir"]
    t1 = pick(rng, s["pool"])
    t2 = t1 + d
    if d == 1:
        enter, leave, nxt, opp = t1 + 6, t1 - 1, t1 + 7, t1 - 2
    else:
        enter, leave, nxt, opp = t1 - 2, t1 + 5, t1 - 3, t1 + 6
    options, cls = _opts(rng, [(name(enter), "정답"), (name(leave), "나가는"), (name(nxt), "한칸더"), (name(opp), "반대")])
    hid = {"나가는": "T-30", "한칸더": "T-31", "반대": "T-32"}
    return _q(type="Q-10", var="시계 방향" if d == 1 else "반시계 방향", key=("Q-10", d, t1), input="보기", layout="다",
              prompt=fmt(JT["J-15"], K1=maj(t1), K2=maj(t2)), options=options, cls=cls, answer=name(enter),
              hint={o: (hid[c], {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-13"], A=name(enter), L=name(leave), K=maj(t2), sol="시" if d == 1 else "파"),
              secrets=[name(enter)], t1=t1, d=d)


def g11(rng, s):
    var = s.get("var") or pick(rng, ["a", "b"])
    t = pick(rng, s["pool"])
    if var == "a":
        ans, given, wrong = hour(t + 3), hour(t), hour(t - 3)
        prompt = fmt(JT["J-16"], K=maj(t))
        reveal = fmt(TT["E-14"], H=htxt(ans), M=mnr(t + 3))
    else:
        ans, given, wrong = hour(t), hour(t + 3), hour(t + 6)
        prompt = fmt(JT["J-17"], K=mnr(t + 3))
        reveal = fmt(TT["E-15"], H=htxt(ans), K=maj(t))
    return _q(type="Q-11", var="장조→단조" if var == "a" else "단조→장조", key=("Q-11", var, t), input="칸", layout="가",
              prompt=prompt, answer=ans, given=given, wrong=wrong, v=var, reveal=reveal, secrets=[htxt(ans)], t=t,
              todo="작은바늘" if var == "a" else "큰바늘")


def c11(q, r):
    if r == q["answer"]:
        return "정답", None
    if r == q["given"]:
        return "제자리", ("T-36", {})
    if r == q["wrong"]:
        return "반대", ("T-33" if q["v"] == "a" else "T-34", {})
    if (r - q["answer"]) % 12 in (1, 11):
        return "한칸", ("T-35", {})
    return "그밖", ("T-37", {})


def g12(rng, s):
    var = s["var"]
    t = pick(rng, s["pool"])
    K, M, R = maj(t), mnr(t), maj(t - 3)
    if var == "a":
        raw = [(sig(t - 3), "정답"), (sig(t), "장조표"), (sig(t + 3), "반대")]
        for c in (t - 4, t - 2, t - 1):
            if len(raw) < 4 and -7 <= c <= 7 and sig(c) not in [o for o, _ in raw]:
                raw.append((sig(c), "개수"))
        options, cls = _opts(rng, raw)
        hid = {"장조표": ("T-38", {"K": K}), "반대": ("T-39", {}), "개수": ("T-40", {})}
        return _q(type="Q-12", var="조표 고르기", key=("Q-12", var, t), input="보기", layout="다",
                  prompt=fmt(JT["J-18"], K=K, M=M), options=options, cls=cls, answer=sig(t - 3),
                  hint={o: hid[c] for o, c in cls.items() if c != "정답"},
                  reveal=fmt(TT["E-16"], A=sig(t - 3), M=M, R=R, K=K), secrets=[sig(t - 3)], t=t, v=var)
    ans = hour(t - 3)
    return _q(type="Q-12", var="큰 바늘 돌리기", key=("Q-12", var, t), input="칸", layout="가",
              prompt=fmt(JT["J-19"], K=K, M=M), answer=ans, t=t, v=var, todo="큰바늘",
              reveal=fmt(TT["E-17"], H=htxt(ans), M=M, R=R, S=sig(t - 3)), secrets=[htxt(ans)])


def c12(q, r):
    t = q["t"]
    if r == q["answer"]:
        return "정답", None
    if r == hour(t):
        return "제자리", ("T-43", {"K": maj(t)})
    if r == hour(t + 3):
        return "반대", ("T-41", {})
    if (r - q["answer"]) % 12 in (1, 11):
        return "한칸", ("T-42", {})
    return "그밖", ("T-44", {})


REL3 = ["나란한조", "같은으뜸음조", "둘 다 아님"]


def g13(rng, s):
    rel = pick(rng, s["rels"])
    t = pick(rng, s["pool"])
    if rel == "나란한조":
        m = t + 3
        reveal = fmt(TT["E-18"], S=sig(t))
    elif rel == "같은으뜸음조":
        m = t
        reveal = fmt(TT["E-19"], X=name(t))
    else:
        m = pick(rng, [x for x in (t + 2, t + 4, t + 1, t - 1) if -3 <= x <= 9])
        reveal = fmt(TT["E-20"], S1=sig(t), S2=sig(m - 3))
    hid = {"나란한조": "T-45", "같은으뜸음조": "T-46", "둘 다 아님": "T-47"}
    return _q(type="Q-13", var=rel, key=("Q-13", t, m), input="보기", layout="다",
              prompt=fmt(JT["J-20"], K=maj(t), M=mnr(m)), options=list(REL3), cls={o: ("정답" if o == rel else "오답") for o in REL3},
              answer=rel, hint={o: (hid[o], {}) for o in REL3 if o != rel}, reveal=reveal, secrets=[rel], t=t, m=m)


def g14(rng, s):
    t = pick(rng, s["pool"])
    rn = pick(rng, s["rns"])
    slot = RN.index(rn)
    ans = hour(t - 1 + slot)
    return _q(type="Q-14", var=rn, key=("Q-14", t, rn), input="칸", layout="가",
              prompt=fmt(JT["J-21"], K=maj(t), R=rn), answer=ans, t=t, slot=slot,
              reveal=fmt(TT["E-21"], H=htxt(ans), A=triad(t, slot), ord=ORD[slot], sol=SOL[slot]), secrets=[htxt(ans)])


def c14(q, r):
    t = q["t"]
    if r == q["answer"]:
        return "정답", None
    for sl in range(7):
        if r == hour(t - 1 + sl):
            return "식구", ("T-48", {"R": RN[sl]})
    return "부채밖", ("T-49", {})


Q3 = ["장3화음", "단3화음", "감3화음"]


def g15(rng, s):
    qual = pick(rng, s["quals"])
    t = pick(rng, s["pool"])
    slot = pick(rng, [i for i in range(7) if QUAL3[i] == qual])
    X = name(t - 1 + slot)
    ans = qual + "3화음"
    return _q(type="Q-15", var=qual, key=("Q-15", t, slot), input="보기", layout="다",
              prompt=fmt(JT["J-22"], K=maj(t), X=X), options=list(Q3), cls={o: ("정답" if o == ans else "오답") for o in Q3},
              answer=ans, hint={o: ("T-50", {"X": X}) for o in Q3 if o != ans},
              reveal=fmt(TT["E-22"], A=ans, X=X, ord=ORD[slot], C=triad(t, slot), R=RN[slot]), secrets=[ans], t=t, slot=slot)


def g16(rng, s):
    var = s.get("var", "a")
    t = pick(rng, s["pool"])
    rn = pick(rng, s["rns"])
    slot = RN.index(rn)
    root = t - 1 + slot
    if var == "a":
        alt = {"장": "m", "단": "", "감": "m"}[QUAL3[slot]]
        nb1 = slot + 1 if slot < 6 else slot - 2
        nb2 = slot - 1 if slot > 0 else slot + 2
        options, cls = _opts(rng, [(triad(t, slot), "정답"), (name(root) + alt, "성질"), (triad(t, nb1), "이웃"), (triad(t, nb2), "이웃")])
        hid = {"성질": "T-51", "이웃": "T-52"}
        return _q(type="Q-16", var="3화음", key=("Q-16", var, t, slot), input="보기", layout="다",
                  prompt=fmt(JT["J-23"], K=maj(t), R=rn), options=options, cls=cls, answer=triad(t, slot),
                  hint={o: (hid[c], {}) for o, c in cls.items() if c != "정답"},
                  reveal=fmt(TT["E-23"], A=triad(t, slot), R=rn, ord=ORD[slot], qual=QUAL3[slot] + "3화음"),
                  secrets=[triad(t, slot)], t=t, slot=slot)
    X = name(root)
    options, cls = _opts(rng, [(X + SUF7[slot], "정답")] + [(X + sf, "종류") for sf in ["M7", "7", "m7", "m7(♭5)"] if sf != SUF7[slot]])
    return _q(type="Q-16", var="7화음", key=("Q-16", var, t, slot), input="보기", layout="다",
              prompt=fmt(JT["J-24"], K=maj(t), X=X), options=options, cls=cls, answer=X + SUF7[slot],
              hint={o: ("T-53", {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-24"], A=X + SUF7[slot], X=X, ord=ORD[slot], suf=SUF7[slot]), secrets=[X + SUF7[slot]], t=t, slot=slot)


def g17(rng, s):
    var = s["var"]
    t = pick(rng, s["pool"])
    slots = [0, 1, 2] if var == "a" else [3, 4, 5]
    chords = [triad(t, sl) for sl in slots]
    A, B, C = shuffled(rng, chords)
    ans = hour(t)
    tid, eid = ("J-25", "E-25") if var == "a" else ("J-26", "E-26")
    return _q(type="Q-17", var="세 장화음" if var == "a" else "세 단화음", key=("Q-17", var, t), input="칸", layout="가",
              prompt=JT[tid], show=("글", f"{A} · {B} · {C}"), answer=ans, t=t, v=var,
              reveal=fmt(TT[eid], H=htxt(ans), K=maj(t), list=", ".join(chords)), secrets=[htxt(ans)])


def c17(q, r):
    t = q["t"]
    if r == q["answer"]:
        return "정답", None
    if q["v"] == "a":
        if (r - q["answer"]) % 12 in (1, 11):
            return "이웃조", ("T-54", {})
        return "그밖", ("T-55", {})
    if r == hour(t + 3):
        return "단조집", ("T-56", {})
    return "그밖", ("T-57", {})


def g18(rng, s):
    var = s["var"]
    if var == "a":
        t = pick(rng, s["pool"])
        ans = frozenset({hour(t - 1), hour(t + 1)})
        return _q(type="Q-18", var="이웃 장조 둘", key=("Q-18", var, t), input="칸들", layout="가",
                  prompt=fmt(JT["J-27"], K=maj(t)), answer=ans, t=t, v=var,
                  reveal=fmt(TT["E-27"], H1=htxt(hour(t - 1)), K1=maj(t - 1), H2=htxt(hour(t + 1)), K2=maj(t + 1)),
                  secrets=[htxt(hour(t - 1)), htxt(hour(t + 1))])
    mode = s["mode"]
    t1 = pick(rng, s["pool"])
    d = pick(rng, s["ds"])
    sg = pick(rng, [1, -1])
    t2 = t1 + sg * d
    if abs(t2) > 5:
        t2 = t1 - sg * d
    if mode == "칸수":
        ans, unit, cand = d, "칸", [d - 1, d + 1, 7 - d, d + 2, d - 2]
        lo, hi = 1, 6
    else:
        ans, unit, cand = 7 - d, "개", [7 - d - 1, 7 - d + 1, d, 7 - d + 2, 7 - d - 2]
        lo, hi = 1, 7
    raw = [(f"{ans}{unit}", "정답")]
    for c in cand:
        if len(raw) < 4 and lo <= c <= hi and f"{c}{unit}" not in [o for o, _ in raw]:
            raw.append((f"{c}{unit}", "세기"))
    options, cls = _opts(rng, raw)
    a, b = sorted([t1, t2])
    if mode == "칸수":
        prompt = fmt(JT["J-28"], K1=maj(t1), K2=maj(t2))
        reveal = fmt(TT["E-28"], A=f"{d}칸", H1=htxt(hour(t1)), H2=htxt(hour(t2)), c=7 - d)
        hid = "T-60"
    else:
        prompt = fmt(JT["J-29"], K1=maj(t1), K2=maj(t2))
        reveal = fmt(TT["E-29"], A=f"{7 - d}개", d=d)
        hid = "T-61"
    return _q(type="Q-18", var=mode, key=("Q-18", var, mode, a, b), input="보기", layout="다",
              prompt=prompt, options=options, cls=cls, answer=f"{ans}{unit}",
              hint={o: (hid, {}) for o, c in cls.items() if c != "정답"}, reveal=reveal, secrets=[f"{ans}{unit}"], v=var)


def c18(q, r):
    ans = q["answer"]
    if r == ans:
        return "정답", None
    if len(r & ans) == 1:
        return "하나", ("T-58", {})
    return "둘다", ("T-59", {})


def g19(rng, s):
    var = s["var"]
    n = pick(rng, s["pool"])
    if var == "a":
        ans = hour(n - 1)
        X = name(n) + "7"
        return _q(type="Q-19", var="떨어지는 곳", key=("Q-19", var, n), input="칸", layout="가",
                  prompt=fmt(JT["J-30"], X=X), answer=ans, n=n, v=var,
                  reveal=fmt(TT["E-30"], H=htxt(ans), X=X, Y=name(n - 1)), secrets=[htxt(ans)])
    if var == "b":
        ans = hour(n + 1)
        return _q(type="Q-19", var="V7의 자리", key=("Q-19", var, n), input="칸", layout="가",
                  prompt=fmt(JT["J-31"], K=maj(n)), answer=ans, n=n, v=var,
                  reveal=fmt(TT["E-31"], H=htxt(ans), X=name(n + 1) + "7"), secrets=[htxt(ans)])
    ans = hour(n)
    P = f"{seventh(n, 3)} – {seventh(n, 2)} – (  )"
    return _q(type="Q-19", var="진행의 집", key=("Q-19", var, n), input="칸", layout="가",
              prompt=JT["J-32"], show=("글", P), answer=ans, n=n, v=var,
              reveal=fmt(TT["E-32"], H=htxt(ans), K=maj(n), P=f"{seventh(n, 3)} – {seventh(n, 2)} – {seventh(n, 1)}"), secrets=[htxt(ans)])


def c19(q, r):
    n, v = q["n"], q["v"]
    if r == q["answer"]:
        return "정답", None
    if v == "a":
        return ("반대", ("T-62", {})) if r == hour(n + 1) else ("그밖", ("T-63", {}))
    if v == "b":
        if r == hour(n - 1):
            return "IV자리", ("T-64", {})
        if r == hour(n):
            return "집", ("T-65", {})
        return "그밖", ("T-66", {})
    if r == hour(n + 1):
        return "둘째", ("T-67", {})
    if r == hour(n + 2):
        return "첫째", ("T-68", {})
    return "그밖", ("T-69", {})


CHAINS = {"3": [3, 2, 1], "4": [4, 3, 2, 1], "5": [5, 4, 3, 2, 1], "7": [0, 6, 5, 4, 3, 2, 1], "딸림": [5, 4, 3, 2, 1]}
CHAIN_J = {"3": "J-33", "4": "J-34", "5": "J-35", "7": "J-36", "딸림": "J-37"}
CHAIN_NAME = {"3": "ii–V–I", "4": "vi–ii–V–I", "5": "iii–vi–ii–V–I", "7": "일곱 화음 한 바퀴", "딸림": "딸림7화음 사슬"}


def g20(rng, s):
    kind = s["kind"]
    t = pick(rng, s["pool"])
    chain = CHAINS[kind]
    ans = tuple(hour(t - 1 + sl) for sl in chain)
    if kind == "딸림":
        names = [name(t - 1 + sl) + "7" for sl in chain[:-1]] + [name(t)]
        prompt = fmt(JT["J-37"], X=names[0], Y=names[-1])
    else:
        names = [seventh(t, sl) for sl in chain]
        prompt = fmt(JT[CHAIN_J[kind]], K=maj(t))
    P = " – ".join(names)
    return _q(type="Q-20", var=CHAIN_NAME[kind], key=("Q-20", kind, t), input="차례", layout="가",
              prompt=prompt, answer=ans, t=t, kind=kind,
              reveal=fmt(TT["E-34" if kind == "7" else "E-33"], P=P), secrets=[])


def c20(q, r):
    ans = q["answer"]
    if tuple(r) == ans:
        return "정답", None
    if set(r) == set(ans):
        return "차례", ("T-70", {})
    if r[0] != ans[0]:
        return "첫칸", ("T-71", {})
    if all(r[i] == (ans[0] + i) % 12 for i in range(len(r))):
        return "방향", ("T-72", {})
    if q["kind"] == "7" and r[1] != ans[1]:
        return "건너뛰기", ("T-73", {})
    return "그밖", ("T-74", {})


def g21(rng, s):
    kind = s["kind"]
    t = pick(rng, s["pool"])
    chain = {"2": [2, 1], "3": [3, 2, 1], "4": [4, 3, 2, 1]}[kind]
    bi = pick(rng, s.get("blanks") or list(range(len(chain))))
    names = [seventh(t, sl) for sl in chain]
    sl = chain[bi]
    root, suf = t - 1 + sl, SUF7[sl]
    others = [x for x in ["M7", "7", "m7"] if x != suf]
    wrong_root = (t - 1 + chain[bi - 1]) + 1 if bi > 0 else root + 1
    options, cls = _opts(rng, [(names[bi], "정답"), (name(root) + others[0], "종류"), (name(root) + others[1], "종류"), (name(wrong_root) + suf, "근음")])
    P = " – ".join("(  )" if i == bi else nm for i, nm in enumerate(names))
    hid = {"종류": "T-75", "근음": "T-76"}
    return _q(type="Q-21", var=f"화음 {len(chain)}개", key=("Q-21", kind, t, bi), input="보기", layout="다",
              prompt=JT["J-38"], show=("글", P), options=options, cls=cls, answer=names[bi],
              hint={o: (hid[c], {}) for o, c in cls.items() if c != "정답"},
              reveal=fmt(TT["E-35"], A=names[bi], P=" – ".join(names)), secrets=[names[bi]])


def g22(rng, s):
    t = pick(rng, s["pool"])
    rn = pick(rng, s["targets"])
    slot = RN.index(rn)
    target = t - 1 + slot
    ans = hour(target + 1)
    X = name(target + 1) + "7"
    return _q(type="Q-22", var=f"V7/{rn}", key=("Q-22", t, rn), input="칸", layout="가",
              prompt=fmt(JT["J-39"], K=maj(t), X=triad(t, slot)), answer=ans, target=target,
              reveal=fmt(TT["E-36"], H=htxt(ans), X=X, Y=triad(t, slot)), secrets=[htxt(ans)])


def c22(q, r):
    tg = q["target"]
    if r == q["answer"]:
        return "정답", None
    if r == hour(tg - 1):
        return "반대", ("T-77", {})
    if r == hour(tg):
        return "목표", ("T-78", {})
    return "그밖", ("T-79", {})


def g23(rng, s):
    var = s["var"]
    n = pick(rng, s["pool"])
    if var == "a":
        sub = n - 6 if n >= 0 else n + 6
        ans = hour(sub)
        X, Y = name(n) + "7", name(sub) + "7"
        return _q(type="Q-23", var="맞은편 찾기", key=("Q-23", var, n), input="칸", layout="가",
                  prompt=fmt(JT["J-40"], X=X), answer=ans, n=n, v=var,
                  reveal=fmt(TT["E-37"], H=htxt(ans), X=X, Y=Y), secrets=[htxt(ans)])
    y = n - 5
    ans = hour(n)
    X = name(y) + "7"
    return _q(type="Q-23", var="내려앉는 집", key=("Q-23", var, n), input="칸", layout="가",
              prompt=fmt(JT["J-41"], X=X), answer=ans, n=n, v=var, y=y,
              reveal=fmt(TT["E-38"], H=htxt(ans), K=maj(n), X=X, V=name(n + 1) + "7"), secrets=[htxt(ans)])


def c23(q, r):
    if r == q["answer"]:
        return "정답", None
    if q["v"] == "a":
        return "맞은편", ("T-80", {})
    if r == hour(q["y"] - 1):
        return "5도", ("T-81", {})
    return "그밖", ("T-82", {})


GEN = {"Q-01": g01, "Q-02": g02, "Q-03": g03, "Q-04": g04, "Q-05": g05, "Q-06": g06, "Q-07": g07, "Q-08": g08,
       "Q-09": g09, "Q-10": g10, "Q-11": g11, "Q-12": g12, "Q-13": g13, "Q-14": g14, "Q-15": g15, "Q-16": g16,
       "Q-17": g17, "Q-18": g18, "Q-19": g19, "Q-20": g20, "Q-21": g21, "Q-22": g22, "Q-23": g23}
CLS = {"Q-02": c02, "Q-04": c04, "Q-07": c07, "Q-09": c09, "Q-11": c11, "Q-12": c12, "Q-14": c14, "Q-17": c17,
       "Q-18": c18, "Q-19": c19, "Q-20": c20, "Q-22": c22, "Q-23": c23}
QNAME = {"Q-01": "5도 가기", "Q-02": "자리 찾기", "Q-03": "이름 찾기", "Q-04": "빈 판 고치기", "Q-05": "낱말",
         "Q-06": "조표 세기", "Q-07": "조표로 조 찾기", "Q-08": "붙는 차례", "Q-09": "조표 만들기", "Q-10": "바뀌는 음",
         "Q-11": "나란한조", "Q-12": "같은 으뜸음", "Q-13": "짝 가르기", "Q-14": "화음 자리", "Q-15": "화음의 성질",
         "Q-16": "화음 이름", "Q-17": "세 화음의 집", "Q-18": "가까운 조", "Q-19": "떨어지기", "Q-20": "사슬 잇기",
         "Q-21": "빈 화음", "Q-22": "끼어드는 종", "Q-23": "맞은편 종"}


def judge(q, r):
    """응답 r을 판정한다. (갈래, 안내 문장 또는 None)"""
    if q["input"] == "보기":
        c = q["cls"][r]
        if c == "정답":
            return "정답", None
        tid, kw = q["hint"][r]
        return c, (kw["text"] if tid == "W" else fmt(TT[tid], **kw))
    c, h = CLS[q["type"]](q, r)
    if h is None:
        return c, None
    return c, fmt(TT[h[0]], **h[1])


def hint_id(q, r):
    if q["input"] == "보기":
        return None if q["cls"][r] == "정답" else q["hint"][r][0]
    c, h = CLS[q["type"]](q, r)
    return None if h is None else h[0]


# ---------------------------------------------------------------- 판과 슬롯
EASY = [-2, -1, 0, 1, 2]
MID = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
MID4 = [3, 4, -3, -4]
TWELVE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
FAR = [5, 6, -5]


def S(type, hide="", **kw):
    kw["type"] = type
    kw["hide"] = hide
    return kw


STAGES = [
    ("1-1", 1, "오른쪽으로 한 걸음씩", [S("Q-01", dir=1, start=n, ruler=(n in (0, 1, 5))) for n in range(0, 6)]),
    ("1-2", 1, "왼쪽으로 한 걸음씩", [S("Q-01", dir=-1, start=-n, ruler=(n in (0, 1))) for n in range(0, 6)]),
    ("1-3", 1, "떨어진 숫자판", [
        S("Q-04", k=2), S("Q-02", "밤", pool=[1, 2, 3, 4, 5]), S("Q-03", "밤", pool=[6, 7, 8, 9, 10, 11]),
        S("Q-05", pool=["W-01", "W-02", "W-03", "W-04", "W-05", "W-06"]), S("Q-04", k=3), S("Q-01")]),
    ("2-1", 2, "종은 몇 번", [
        S("Q-06", pool=[1, 2, 3]), S("Q-06", pool=[-1, -2, -3]), S("Q-07", pool=[1, 2, 3, 4]), S("Q-07", pool=[-1, -2, -3, -4]),
        S("Q-05", pool=["W-07", "W-08"]), S("Q-07", pool=[0, 5, 6, -5])]),
    ("2-2", 2, "태엽 열쇠", [
        S("Q-08", sharp=True, ns=[1, 2, 3, 4]), S("Q-08", sharp=False, ns=[1, 2, 3, 4]), S("Q-09", pool=[1, 2, 3, 4]),
        S("Q-09", pool=[-1, -2, -3, -4]), S("Q-10", dir=1, pool=[0, 1, 2, 3]), S("Q-09", pool=[5, 6, -5, -6])]),
    ("2-3", 2, "악보의 조표", [
        S("Q-07", staff=True, pool=[1, 2, 3, 4]), S("Q-07", staff=True, pool=[-1, -2, -3, -4]), S("Q-10", dir=-1, pool=[0, -1, -2, -3]),
        S("Q-06", "밤", pool=[-4, -3, -2, -1, 0, 1, 2, 3, 4]), S("Q-07", staff=True, pool=[5, 6, -5, -6]),
        S("Q-05", pool=["W-09", "W-10", "W-11", "W-12", "W-13", "W-14"]), S("Q-08", mode="다음", ns=[1, 2, 3, 4, 5, 6]),
        S("Q-07", "밤", staff=True, pool=[7, -7, -6])]),
    ("3-1", 3, "라라의 집", [
        S("Q-11", var="a", pool=EASY), S("Q-11", var="a", pool=MID4), S("Q-11", var="b", pool=EASY), S("Q-11", var="b", pool=MID4),
        S("Q-05", pool=["W-15", "W-16", "W-18"]), S("Q-11", "부채", var="a", pool=FAR)]),
    ("3-2", 3, "단조의 조표", [
        S("Q-06", minor=True, pool=[1, 2, -1, -2]), S("Q-06", minor=True, pool=[0, 3, 4, -3, -4]), S("Q-07", minor=True, pool=[1, 2, 3, 4, -1, -2, -3, -4]),
        S("Q-07", minor=True, staff=True, pool=[1, 2, 3, 4, -1, -2, -3, -4]), S("Q-09", minor=True, pool=[1, 2, 3, -1, -2, -3]),
        S("Q-11", "밤", pool=TWELVE)]),
    ("3-3", 3, "같은 으뜸음", [
        S("Q-12", var="a", pool=[0, 1, 2]), S("Q-12", var="a", pool=[-1, -2, 3, 4]), S("Q-12", var="b", pool=[0, 1, 2, 3]),
        S("Q-12", var="b", pool=[-1, -2, -3, 4]), S("Q-13", rels=["나란한조", "둘 다 아님"], pool=[-3, -2, -1, 0, 1, 2, 3, 4]),
        S("Q-13", rels=["같은으뜸음조", "둘 다 아님"], pool=[-3, -2, -1, 0, 1, 2, 3, 4]), S("Q-05", pool=["W-17", "W-19"]),
        S("Q-11", "밤", var="b", pool=TWELVE)]),
    ("4-1", 4, "세 식구", [
        S("Q-14", rns=["IV", "V"], pool=EASY), S("Q-14", rns=["IV", "V"], pool=MID4), S("Q-17", var="a", pool=EASY),
        S("Q-17", var="a", pool=[3, 4, -3, -4, 5, -5]), S("Q-05", pool=["W-20", "W-24"]), S("Q-14", "부채", rns=["IV", "V"], pool=TWELVE)]),
    ("4-2", 4, "장·단·감", [
        S("Q-15", quals=["단"], pool=EASY), S("Q-15", quals=["장", "감"], pool=MID), S("Q-14", rns=["ii", "vi", "iii"], pool=EASY),
        S("Q-14", rns=["vii°", "iii"], pool=MID), S("Q-16", rns=["ii", "iii", "vi"], pool=MID), S("Q-16", "부채", rns=["IV", "V", "vii°"], pool=MID)]),
    ("4-3", 4, "가까운 조", [
        S("Q-18", var="a", pool=MID), S("Q-18", var="b", mode="칸수", pool=EASY, ds=[2, 3, 4]), S("Q-18", var="b", mode="같은음", pool=EASY, ds=[1, 2, 3]),
        S("Q-17", var="b", pool=[-3, -2, -1, 0, 1, 2, 3]), S("Q-05", pool=["W-21", "W-22", "W-23"]),
        S("Q-16", "밤", rns=["IV", "V", "ii", "vi", "iii", "vii°"], pool=TWELVE)]),
    ("5-1", 5, "딸림에서 으뜸으로", [
        S("Q-19", var="a", pool=[0, 1, 2, 3, 4, 5]), S("Q-19", var="a", pool=[-1, -2, -3, -4]), S("Q-19", var="b", pool=EASY),
        S("Q-19", var="b", pool=MID4), S("Q-05", pool=["W-25"]), S("Q-21", kind="2", pool=EASY)]),
    ("5-2", 5, "ii–V–I", [
        S("Q-20", kind="3", pool=EASY), S("Q-20", kind="3", pool=MID4), S("Q-21", kind="3", pool=MID), S("Q-19", var="c", pool=MID),
        S("Q-20", kind="4", pool=EASY), S("Q-20", "밤", kind="3", pool=[5, 6, -5])]),
    ("5-3", 5, "한 바퀴", [
        S("Q-20", kind="7", pool=[0, 1, -1]), S("Q-20", kind="5", pool=EASY), S("Q-21", kind="4", pool=MID), S("Q-16", var="b", rns=list(RN), pool=MID),
        S("Q-19", var="c", pool=TWELVE), S("Q-05", pool=["W-26", "W-27", "W-28"]), S("Q-20", "밤", kind="3", pool=[5, 6, -5]),
        S("Q-20", "부채", kind="4", pool=MID4)]),
    ("꼭대기", 6, "맞은편의 종", [
        S("Q-22", targets=["V", "ii"], pool=EASY), S("Q-22", targets=["vi", "iii", "IV"], pool=EASY), S("Q-23", var="a", pool=[1, 0, 2, -1]),
        S("Q-23", var="b", pool=EASY), S("Q-05", pool=["W-29", "W-30"]), S("Q-20", kind="딸림", pool=EASY)]),
]
STAGE_NO = {sid: i + 1 for i, (sid, _, _, _) in enumerate(STAGES)}
STAGE = {sid: (unit, nm, slots) for sid, unit, nm, slots in STAGES}
UNIT_NAME = {1: "시계판 채우기", 2: "몇 시일까", 3: "작은 바늘", 4: "일곱 식구", 5: "거꾸로 가는 시계", 6: "꼭대기 방"}


def topic(q):
    """문제가 묻는 '사실'. 종류가 달라도 주제가 같으면 한 문제지에서 다시 묻지 않는다. 없으면 None."""
    ty = q["type"]
    if ty in ("Q-02", "Q-03"):
        return ("자리", q["h"])
    if ty in ("Q-06", "Q-07", "Q-09"):
        return ("조표", q["minor"], q["t"])
    if ty == "Q-11":
        return ("나란한조", q["t"])
    if ty == "Q-12":  # C장조·C단조를 물으면 C단조와 E♭장조의 짝이 풀이에 나온다
        return ("나란한조", q["t"] - 3)
    if ty == "Q-13":
        if q["answer"] == "나란한조":
            return ("나란한조", q["t"])
        if q["answer"] == "같은으뜸음조":
            return ("나란한조", q["t"] - 3)
        return None
    if ty in ("Q-14", "Q-15", "Q-16"):
        return ("화음", q["t"], q["slot"])
    if ty == "Q-19":
        n, v = q["n"], q["v"]
        return ("딸림", n) if v == "a" else (("딸림", n + 1) if v == "b" else ("사슬", n))
    if ty == "Q-20":
        return ("사슬", q["t"])
    if ty == "Q-21":
        _, kind, t, _bi = q["key"]
        return ("딸림", t + 1) if kind == "2" else ("사슬", t)
    return None


def make_question(rng, slot, used):
    """슬롯에서 문제 하나를 뽑는다. used에는 이미 낸 문제의 열쇠와 주제가 함께 들어 있다.
    같은 문제(열쇠)는 40번까지 다시 뽑아 피한다. 같은 주제는 처음 20번 동안만 피하고,
    그 안에 못 찾으면 주제만 겹치는 첫 후보를 쓴다."""
    keep = q = None
    for i in range(40):
        if i >= 20 and keep is not None:
            q = keep
            break
        q = GEN[slot["type"]](rng, slot)
        if q["key"] in used:
            continue
        tp = topic(q)
        if tp is None or ("주제", tp) not in used:
            break
        keep = keep or q
    else:
        q = keep or q
    used.add(q["key"])
    q["topic"] = topic(q)
    if q["topic"] is not None:
        used.add(("주제", q["topic"]))
    q["hide"] = slot.get("hide", "")
    return q


def make_sheet(sid, round_no, seed=None):
    """판 sid의 회차 round_no 문제지. (문제 목록, 다시 풀기에 이어 쓸 난수, 낸 문제의 열쇠·주제)"""
    rng = mulberry32(seed_for(STAGE_NO[sid], round_no) if seed is None else seed)
    used = set()
    qs = [make_question(rng, sl, used) for sl in STAGE[sid][2]]
    return qs, rng, used


def retry_questions(sid, sheet, rng, used, missed):
    """놓친 문제 번호(0부터) 가운데 앞의 둘까지, 같은 슬롯에서 새로 뽑는다."""
    slots = STAGE[sid][2]
    out = []
    for i in missed[:2]:
        if "start" in slots[i]:  # 걸음이 정해진 슬롯은 같은 문제를 다시 낸다
            used.discard(sheet[i]["key"])
        out.append(make_question(rng, slots[i], used))
    return out


def review_slots(unit):
    out = []
    for sid, u, _, slots in STAGES:
        if u != unit:
            continue
        for i, sl in enumerate(slots):
            sl2 = dict(sl)
            if "start" in sl2:  # 1-1, 1-2의 걸음 슬롯은 출발 음을 뽑는다
                del sl2["start"]
                sl2["ruler"] = False
            out.append((f"{sid}/{i + 1}", sl2))
    return out


def make_review(unit, round_no, weak=()):
    """복습 문제지: 그 단원의 슬롯에서 여덟 개. 덜 익힌 슬롯은 무게 3."""
    rng = mulberry32(seed_for(100 + unit, round_no))
    pool = review_slots(unit)
    w = [3 if sid in weak else 1 for sid, _ in pool]
    chosen = []
    for _ in range(8):
        total = sum(w)
        x = rng() * total
        acc = 0
        for i, wi in enumerate(w):
            acc += wi
            if x < acc and wi > 0:
                break
        chosen.append(pool[i])
        w[i] = 0
    used = set()
    return [(sid, make_question(rng, sl, used)) for sid, sl in chosen]


# ---------------------------------------------------------------- 별
def stars(first_try, total, helped):
    """first_try: 한 번에 맞힌 수, total: 본 문제 수, helped: 등불·수첩을 썼는가"""
    need = 5 if total == 6 else 6
    if first_try == total and not helped:
        return 3
    if first_try >= need:
        return 2
    return 1
