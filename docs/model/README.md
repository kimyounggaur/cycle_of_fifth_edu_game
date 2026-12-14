# 오도의 시계탑 — 규칙 모형 v1.0 (2026-12-10)

상세 설계서 v1.0의 계산 근거다. 설계서의 표와 검산 수는 모두 이 파일들의 출력이다.
다음 단계(눌러 보는 시안, 개발 키트)에서 이 묶음을 그대로 쓴다.

| 파일 | 하는 일 |
|---|---|
| `model.py` | 규칙 모형: 난수, 음 이름, 조사, 문장 틀(J·H·T·E), 낱말(W), 문제 만들기 Q-01~Q-23, 판정, 판의 슬롯, 문제지·다시 풀기·복습, 별 |
| `board.py` | 판정 전에 시계판에 보이는 것(이름 규칙 N1~N6, 가림, 등불)과 그 검사 |
| `extra.py` | 만나기 대본, 그 밖의 문장(F), 단추와 이름표(L), 수첩의 쪽 |
| `checks.py` | 검산. `python3 checks.py 2000` (판마다 2,000회차, 1~2분). Node.js가 있어야 난수 대조를 한다 |
| `measure.py` | 글자 폭과 줄 수, 화면 치수, 색 대비, 소리 최댓값. 맨 위 `FS`를 `@fontsource` 글꼴이 설치된 경로로 고쳐야 한다(fonttools, brotli, numpy 필요) |
| `build_doc.py` | `parts/*.md`의 {{토큰}}을 표와 수로 바꿔 설계서를 조립한다 |
| `check_doc2.py` | 조립된 설계서 점검(표의 칸 수, 번호, 절 참조) |
| `parts/` | 설계서의 글 조각 |
| `checks_out.json`, `checks_full.log`, `measure_out.json` | 마지막 검산과 계산의 결과 |

다시 만드는 순서: `python3 checks.py 2000 > checks_full.log; echo "exit=$?" >> checks_full.log` → `python3 measure.py` → `python3 build_doc.py` → `python3 check_doc2.py`
