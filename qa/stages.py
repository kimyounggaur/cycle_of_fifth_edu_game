"""설계서 17장의 판 진행과 화면 치수를 Chromium에서 검증한다.

먼저 npm run build, python -m pip install playwright, python -m playwright install chromium.
python qa/stages.py local
python qa/stages.py local --seed 9 --mode errors reveal --reviews --sizes 0
"""

from __future__ import annotations

import argparse
import asyncio
import gzip
import json
import os
import pathlib
import time
from collections import Counter

from playwright.async_api import Error as PlaywrightError
from playwright.async_api import async_playwright

here = pathlib.Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("url", help="local은 out/ 폴더를 임시로 제공한다. 또는 게임의 기본 URL을 입력한다.")
parser.add_argument(
    "--mode",
    nargs="+",
    help="correct 전부 정답, errors 첫 오답 뒤 정답, reveal 두 번 오답 후 정답 공개",
    choices=["correct", "errors", "reveal"],
    default=["correct"],
)
parser.add_argument(
    "--sizes",
    nargs="+",
    type=int,
    choices=range(6),
    default=list(range(6)),
    help="설계서 9-3 표의 화면 순서. 0부터 5까지",
)
parser.add_argument("--seed", default=0, type=int, choices=range(50))
parser.add_argument(
    "--stage",
    nargs="+",
    choices=[f"{floor}-{stage}" for floor in range(1, 6) for stage in range(1, 4)] + ["top"],
)
parser.add_argument("--concurrency", default=3, type=int)
golden = here.parent / "docs/golden/golden.json.gz"
parser.add_argument("--motion", action="store_true")
parser.add_argument("--mouse", action="store_true")
parser.add_argument("--shots", action="store_true")
parser.add_argument("--reviews", action="store_true")
args = parser.parse_args()
if args.concurrency < 1:
    parser.error("--concurrency는 1 이상이어야 합니다.")
if args.reviews and args.stage:
    parser.error("--reviews는 16판을 모두 마친 뒤 검사하므로 --stage와 함께 쓸 수 없습니다.")
if args.reviews:
    import sys

    sys.dont_write_bytecode = True
    sys.path.insert(0, str(golden.parent.parent / "model"))
    from model import make_review
# 폭, 높이, 배치 가의 판 크기, 배치 다의 판 크기 (설계서 9-3, px)
sizes = [
    (320, 568, 302, 202),
    (360, 560, 294, 194),
    (360, 640, 338, 226),
    (375, 553, 287, 187),
    (390, 664, 362, 250),
    (412, 915, 396, 396),
]
with gzip.open(golden) as f:
    sheets = [s for s in json.load(f)["sheets"] if s["round"] == args.seed]
assert len(sheets) == 16
REPORT = here / "runs"
REPORT.mkdir(exist_ok=True)
probe = """async ([layout, side]) => {
 const $ = q=>document.querySelector(q), issues=[];
 document.body.getBoundingClientRect();
 await document.fonts.ready;
 const root=$('#play');
 if(!root)throw Error('Play screen not found: '+document.body.innerText.slice(0,250));
 const text=q=>$(q)?.textContent??'';
 const rect=q=>$(q)?.getBoundingClientRect();
 const check=(elem,code)=>{
   if(!elem)return;
   const r=elem.getBoundingClientRect();
   if(r.top< -1||r.bottom>innerHeight+1||r.left< -1||r.right>innerWidth+1)
      issues.push(code+' has bounds '+JSON.stringify(r));
   if(elem.scrollHeight>elem.clientHeight+1||elem.scrollWidth>elem.clientWidth+1)
      issues.push(code+' overflow '+[elem.clientWidth,elem.scrollWidth,elem.clientHeight,elem.scrollHeight].join('/'));
 };
 for(const sel of ['#play','.hint-text','.prompt','.sgcur','.btn-main','.dots','.retry-label','.mid','.opts','.ans','.opt','.ordbox','.show','.lt','.chip'])
   document.querySelectorAll(sel).forEach(el=>check(el,sel));
 if(document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth||scrollX||scrollY)
   issues.push('page scroll');
 const B=rect('.board');
 if(layout==='words'?!!B:!B||Math.abs(B.width-side)>1||Math.abs(B.height-side)>1)
   issues.push('board '+(B?.width??'absent')+' vs '+side);
 if(B&&$('.board.live')&&Math.min(...Array.from(document.querySelectorAll('.pl[role=button]'),e=>e.getBoundingClientRect().width))<43.9)
   issues.push('small clock target');
 const font=parseFloat(getComputedStyle($('.hint-text')).fontSize);
 if(font<14)issues.push('hint font='+font);
 if(rect('.prompt').height>parseFloat(getComputedStyle($('.prompt')).lineHeight)*2+1)issues.push('prompt > 2 lines');
 const hintRange=document.createRange();
 hintRange.selectNodeContents($('.hint-text'));
 const centers=[...hintRange.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>(r.top+r.bottom)/2).sort((a,b)=>a-b);
 const lines=centers.filter((y,i)=>i===0||y-centers[i-1]>9);
 if(lines.length>3)issues.push('feedback > 3 lines: '+JSON.stringify(centers));
 if([...document.querySelectorAll('.top .chip')].some(e=>e.getBoundingClientRect().bottom>rect('.ordbox').top))
    issues.push('top control overlaps order box');
 return {issues,prompt:text('.prompt'), hint:text('.hint-text'),main:text('.btn-main'),disabled:$('.btn-main').disabled,
   progress:$('.dots')?.getAttribute('aria-label')??text('.retry-label'), lantern:$('.chip[aria-pressed]')?.getAttribute('aria-pressed'),
   options:Array.from(document.querySelectorAll('.opt'),e=>e.textContent)};
}"""
position = """([selector,label])=>{
 const el=Array.from(document.querySelectorAll(selector)).find(b=>label===null||b.textContent===label);
 if(!el||el.disabled)throw Error('missing or disabled '+selector+' '+label);
 const b=el.getBoundingClientRect(), x=(b.left+b.right)*.5, y=(b.top+b.bottom)*.5;
 const hit=document.elementFromPoint(x,y);
 if(!el.contains(hit))throw Error('covered '+selector+' '+label+' by '+hit?.outerHTML.slice(0,160));
 return [x,y];
}"""


async def tap(page, selector, label=None):
    x, y = await page.evaluate(position, [selector, label])
    if args.mouse:
        await page.mouse.click(x, y)
    else:
        await page.touchscreen.tap(x, y)


async def enter(page, a):
    kind = a["kind"]
    if kind == "choice":
        await tap(page, ".opt", a["value"])
        return
    if kind == "signature":
        await tap(page, ".sg", "♯" if a["sharp"] else "♭")
        for letter in a["letters"]:
            await tap(page, ".lt", letter)
    elif kind == "cell":
        await tap(page, f'.pl[data-h="{a["hour"]}"]')
    else:
        for i, h in enumerate(a["hours"]):
            if kind == "tray":
                await tap(page, f'.tp[data-i="{i}"]')
            await tap(page, f'.pl[data-h="{h}"]')
    await tap(page, ".btn-main", "확인")


async def reset(page, a):
    if a["kind"] == "signature":
        for _ in range(len(a["letters"]) + 1):
            await tap(page, ".btn-clear")
    if a["kind"] == "sequence":
        for _ in a["hours"]:
            await tap(page, ".btn-clear")
    if a["kind"] in ["cells", "tray"]:
        for h in a["hours"]:
            await tap(page, f'.pl[data-h="{h}"]')


def expect(ok, *why):
    if not ok:
        raise ValueError(repr(why))


def review_answer(q):
    k = q["input"]
    a = q["answer"]
    if k == "보기":
        return {"kind": "choice", "value": a}
    if k == "칸":
        return {"kind": "cell", "hour": a}
    if k == "톱니":
        return {"kind": "signature", "sharp": a[0], "letters": list(a[1])}
    return {"kind": {"칸들": "cells", "차례": "sequence", "쟁반": "tray"}[k], "hours": list(a)}


async def reviews(page, counters, mode):
    initial = await page.evaluate("JSON.parse(localStorage.getItem('odo-clocktower-v1'))")
    # 고정 회차에서는 학생마다 같은 문제, 일반 복습에서는 개인 기록을 반영한다.
    seeded = mode != "reveal"
    weak = set() if seeded else {k for k, ok in initial["slots"].items() if not ok}
    await page.goto(args.url.rstrip("/") + "/?sound=off" + (f"&seed={args.seed}" if seeded else ""))
    await page.get_by_role("button", name="이어 하기").tap()
    for floor in range(1, 6):
        await page.locator(f'[data-review="{floor}"]:not([data-locked])').tap()
        questions = make_review(floor, args.seed if seeded else 0, weak)
        for key, q in questions:
            expect(
                await page.locator(".prompt").text_content() == q["prompt"], "review prompt", floor, key
            )
            expect(await page.locator("#play .chip").count() == 1, "assist available", floor, key)
            await enter(page, review_answer(q))
            expect(
                await page.locator(".hint-text").text_content() == "맞았어요! " + q["reveal"],
                "review reveal",
                floor,
                key,
            )
            await tap(page, ".btn-main", "다음")
            counters["review_questions"] += 1
        expect(await page.locator(".rstars").get_attribute("aria-label") == "금빛 종", "bell", floor)
        await page.get_by_role("button", name="탑으로").tap()
        await page.locator(f'[data-review="{floor}"][data-bell="true"]').wait_for()
        counters["bells"] += 1
    save = await page.evaluate("JSON.parse(localStorage.getItem('odo-clocktower-v1'))")
    expect(save["bells"] == [1, 2, 3, 4, 5] and save["stars"] == initial["stars"], "review save", save)
    await page.reload()
    await page.get_by_role("button", name="이어 하기").tap()
    expect(await page.locator('[data-review][data-bell="true"]').count() == 5, "reload bells")


async def play_set(browser, ix, mode):
    w, h, b, o = sizes[ix]
    ctx = await browser.new_context(
        viewport={"width": w, "height": h},
        is_mobile=True,
        has_touch=True,
        locale="ko-KR",
        reduced_motion="no-preference" if args.motion else "reduce",
    )
    page = await ctx.new_page()
    page.set_default_timeout(12000)
    counters = Counter()
    failures = []
    visual = []
    runtime = []
    name = f"{mode}-{w}x{h}-{args.seed}"
    page.on("pageerror", lambda e: runtime.append(str(e)))
    page.on("response", lambda r: runtime.append((r.status, r.url)) if r.status >= 400 else None)
    for s in sheets:
        stage = s["stage"] if s["stage"] != "꼭대기" else "top"
        if args.stage and stage not in args.stage:
            continue
        where = stage
        try:
            response = await page.goto(
                args.url.rstrip("/") + f"/?stage={stage}&seed={args.seed}&sound=off",
                wait_until="domcontentloaded",
            )
            expect(
                response and response.ok,
                "navigation failed",
                response.status if response else "no response",
            )
            await page.locator("#play .prompt").wait_for()
            missed = set(s["retry"]["missed"]) if mode != "correct" else set()
            for retry, items in [(False, s["items"]), (True, s["retry"]["items"] if missed else [])]:
                for i, rec in enumerate(items):
                    q = rec["question"]
                    where = f"{stage} {'retry' if retry else 'stage'}/{i + 1} {q['type']} {q['input']}"

                    async def read(step, q=q, where=where):
                        v = await page.evaluate(probe, [q["layout"], b if q["layout"] == "board" else o])
                        if v["issues"]:
                            visual.append([where, step, v["issues"]])
                        counters["views"] += 1
                        return v

                    v = await read("start")
                    expect(
                        v["prompt"] == q["prompt"] and q["todo"] in v["hint"],
                        "wrong question",
                        v,
                        q["prompt"],
                    )
                    expect(v["main"] == "확인" and v["disabled"], "unexpected initial button", v)
                    expect(
                        v["options"] == (q.get("options") or []),
                        "choices",
                        v["options"],
                        q.get("options"),
                    )
                    progress = ("다시 풀기 " if retry else "") + f"{i + 1} / {len(items)}"
                    expect(v["progress"] == progress, "progress", v["progress"], progress)
                    if i == 0 and not retry:
                        expect("소리가 꺼져 있어요." in v["hint"], "muted link ignored", v)
                        if args.shots:
                            await page.screenshot(path=str(REPORT / f"{name}-{stage}.png"))
                    wrong = not retry and i in missed
                    head = "맞았어요!"
                    if wrong:
                        bad = [(a, j) for a, j in rec["judgments"] if not j["correct"]]
                        a, j = bad[0]
                        await enter(page, a)
                        v = await read("first error")
                        expect(
                            v["hint"].startswith(j["hint"]) and v["main"] == "확인", "first hint", v, j
                        )
                        if q["hide"] != "none":
                            expect(
                                v["lantern"] == "true" and "등불을 켜 줄게요." in v["hint"], "lantern", v
                            )
                        counters["hints"] += 1
                        if mode == "reveal":
                            if q["input"] == "choice":
                                await enter(page, bad[1][0])
                            else:
                                await tap(page, ".btn-main", "확인")
                            head = "정답을 보여 줄게요."
                            counters["reveals"] += 1
                        else:
                            await reset(page, a)
                            head = "이번에는 맞았어요!"
                    if not wrong or mode != "reveal":
                        await enter(page, q["answer"])
                    v = await read("answer")
                    expect(
                        v["main"] == "다음"
                        and not v["disabled"]
                        and v["hint"] == head + " " + q["reveal"],
                        "solution",
                        v,
                        head,
                        q["reveal"],
                    )
                    counters["retries" if retry else "main"] += 1
                    await tap(page, ".btn-main", "다음")
            stars = (
                3
                if not missed
                else (2 if len(s["items"]) - len(missed) >= (5 if len(s["items"]) == 6 else 6) else 1)
            )
            result = await page.locator(".rstars").get_attribute("aria-label")
            expect(result == f"별 {stars}개", "stars", result, stars)
            save = await page.evaluate("JSON.parse(localStorage.getItem('odo-clocktower-v1'))")
            expect(
                save["stars"][stage] == stars and not save["rounds"] and save["settings"]["sound"],
                "save",
                save,
            )
            for j in range(len(s["items"])):
                expect(
                    save["slots"][f"{stage}/{j + 1}"] == (j not in missed),
                    "slot",
                    stage,
                    j,
                    missed,
                    save,
                )
            counters["stages"] += 1
        except (PlaywrightError, ValueError, KeyError, IndexError, TypeError) as e:
            failures.append([where, str(e)[:900]])
            print("FAIL", name, failures[-1], flush=True)
            await page.screenshot(path=str(REPORT / f"failure-{name}-{stage}.png"))
            if counters["stages"] == 0 and len(failures) >= 2:
                break
    if args.reviews and counters["stages"] == 16:
        try:
            await reviews(page, counters, mode)
        except (PlaywrightError, ValueError, KeyError, IndexError, TypeError) as e:
            failures.append(["review", str(e)[:900]])
            print("FAIL", name, failures[-1], flush=True)
            await page.screenshot(path=str(REPORT / f"failure-{name}-review.png"))
    await ctx.close()
    report = {
        "name": name,
        "counts": counters,
        "failures": failures,
        "layout": visual,
        "runtime": runtime,
    }
    (REPORT / f"{name}.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        name,
        dict(counters),
        "failures",
        len(failures),
        "layout",
        len(visual),
        visual[:1],
        "runtime",
        runtime[:2],
        flush=True,
    )
    return report


async def main():
    start = time.monotonic()
    if args.url == "local":
        if not (here.parent / "out/index.html").is_file():
            parser.error("out/index.html이 없습니다. npm run build를 먼저 실행하세요.")
        import functools
        import threading
        from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

        class SilentHandler(SimpleHTTPRequestHandler):
            def copyfile(self, source, outputfile):
                # 화면을 넘기거나 판을 닫을 때 브라우저가 취소한 글꼴 전송.
                try:
                    super().copyfile(source, outputfile)
                except (BrokenPipeError, ConnectionResetError):
                    pass

            def log_message(self, *args):
                pass

        class Server(ThreadingHTTPServer):
            request_queue_size = 256

        local = Server(
            ("127.0.0.1", 0), functools.partial(SilentHandler, directory=str(here.parent / "out"))
        )
        threading.Thread(target=local.serve_forever, daemon=True).start()
        args.url = f"http://127.0.0.1:{local.server_port}"
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        semaphore = asyncio.Semaphore(args.concurrency)

        async def one(ix, mode):
            async with semaphore:
                return await play_set(browser, ix, mode)

        reports = await asyncio.gather(*(one(ix, mode) for mode in args.mode for ix in args.sizes))
        await browser.close()
    counts = sum((r["counts"] for r in reports), Counter())
    print("TOTAL", dict(counts), "seconds", round(time.monotonic() - start, 1))
    if any(r["failures"] or r["layout"] or r["runtime"] for r in reports):
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
