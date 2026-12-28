"""Offline Edge smoke test for the reference implementation only."""

import sys, shutil, csv
from playwright.sync_api import sync_playwright
from pathlib import Path

all_mixes = sys.argv[2:] == ["--all-mixes"]
if len(sys.argv) < 2 or (len(sys.argv) > 2 and not all_mixes) or not __debug__:
    raise SystemExit("python checks/browser.py ../review [--all-mixes]  (without -O)")
root = Path(__file__).resolve().parent.parent
base = Path(sys.argv[1]).resolve()
if root == base or root in base.parents:
    raise SystemExit("Use a new folder outside the repository.")
base.mkdir(parents=True, exist_ok=False)
evidence = base / "screenshots"
evidence.mkdir()
work = base / "copy"
for folder in ("reference", "inputs"):
    shutil.copytree(root / folder, work / folder)
ref = work / "reference"
rows = list(
    csv.DictReader(
        (work / "inputs" / "score.csv").read_text(encoding="utf-8-sig").splitlines()
    )
)
assert len(rows) == 32
for j, r in enumerate(rows):
    assert [int(r[k]) for k in ("start_frame", "start_sample", "kick", "shaker")] == [
        j * 6,
        j * 12000,
        1 - j % 2,
        1,
    ]
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        channel="msedge",
        headless=True,
        args=[
            *([] if all_mixes else ["--disable-gpu"]),
            "--mute-audio",
            "--no-first-run",
            "--disable-background-networking",
        ],
    )
    print(
        "Edge",
        browser.version,
        "offline / local files / fresh copy / 32 score rows",
        flush=True,
    )
    ctx = browser.new_context(
        offline=True, accept_downloads=True, device_scale_factor=1
    )
    page = ctx.new_page()
    errors = []
    requests = []
    downloads = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "request",
        lambda r: requests.append(r.url) if not r.url.startswith("file:") else None,
    )
    page.on("download", lambda d: downloads.append(d.suggested_filename))

    def click(id):
        page.locator("#" + id).click(timeout=4200)

    def frame():
        return int(page.locator("#scrub").input_value())

    def pixels():
        return page.locator("#film").screenshot()

    def rad():
        return float(page.locator("#read").inner_text().split()[-2])

    for width, height in [(390, 515), (1280, 840)]:
        page.set_viewport_size({"width": width, "height": height})
        page.goto((ref / "index.html").as_uri())
        assert not errors, errors
        page.wait_for_function("document.querySelector('#read').textContent.length > 0")
        assert page.evaluate("Array.from(notes)") == [
            int(r["piano_midi"]) for r in rows
        ]
        assert page.evaluate(
            "document.documentElement.scrollWidth<=innerWidth && document.getElementById('film').getBoundingClientRect().bottom<=document.querySelector('.bar').getBoundingClientRect().top"
        )
        assert frame() == 48 and rad() == 104
        page.screenshot(path=evidence / f"view-{width}.png", full_page=True)
        first = pixels()
        click("kick")
        assert frame() == 48 and rad() == 84 and pixels() != first
        page.screenshot(path=evidence / f"no-kick-{width}.png", full_page=True)
        click("kick")
        assert pixels() == first
        for track in ["keys", "hat"]:
            click(track)
            assert frame() == 48 and rad() == 104 and pixels() != first
            click(track)
            assert pixels() == first
        mixes = []
        for flags in range(8):
            pcm = page.evaluate(
                "n=>Array.from(synth([!!(n&1),!!(n&2),!!(n&4)]).slice(96000,96064))",
                flags,
            )
            if not flags:
                assert not any(pcm)
            else:
                assert any(pcm)
            mixes.append(pcm)
        for n, m in enumerate(mixes):
            for j, v in enumerate(m):
                assert abs(v - sum(mixes[bit][j] for bit in (1, 2, 4) if n & bit)) <= 2
        click("prev")
        assert frame() == 47 and abs(rad() - 100.9) < 0.1
        click("next")
        assert frame() == 48 and pixels() == first
        click("play")
        page.wait_for_function(
            "Number(document.querySelector('#scrub').value)>50", timeout=4200
        )
        click("play")
        f0 = frame()
        still = pixels()
        page.wait_for_timeout(700)
        assert frame() == f0 and still == pixels()
        click("play")
        page.wait_for_function(
            "i=>Number(document.querySelector('#scrub').value)>i", arg=f0, timeout=4200
        )
        click("keys")
        assert page.locator("#play").get_attribute("aria-label") == "播放"
        click("kick")
        click("hat")
        click("save")
        page.wait_for_timeout(250)
        assert "至少" in page.locator("#msg").inner_text() and not downloads
        click("reset")
        click("prev")
        assert frame() == 0 and page.locator("input:checked").count() == 3
        page.locator("#scrub").press("End")
        click("next")
        assert frame() == 191
        click("play")
        page.wait_for_timeout(120)
        assert frame() < 30
        click("reset")
        print(
            width,
            "PASS controls, track isolation, freeze 700ms, resume, empty guard, reset, bounds, replay",
            flush=True,
        )
    page.reload()
    page.wait_for_function("document.querySelector('#read').textContent.length > 0")
    assert frame() == 48
    for mode, name in [("full", "night.avi"), ("no-kick", "off.avi")]:
        if mode == "no-kick":
            click("kick")
        before = pixels()
        with page.expect_download(timeout=120000) as job:
            click("save")
        dl = job.value
        dl.save_as(base / name)
        assert dl.failure() is None and dl.suggested_filename.endswith(".avi")
        assert (
            frame() == 48 and pixels() == before and page.locator("#save").is_enabled()
        )
        print(
            "PASS download",
            mode,
            "retained frame",
            frame(),
            "radius",
            rad(),
            flush=True,
        )
    assert len(set(downloads)) == 2
    if all_mixes:
        # Bit values: kick=1, piano=2, shaker=4. Full and no-kick were tested above.
        for mask in (1, 2, 4, 3, 5):
            for bit, track in enumerate(("kick", "keys", "hat")):
                page.locator("#" + track).set_checked(False)
            prev_downloads = len(downloads)
            click("save")
            page.wait_for_timeout(120)
            assert "至少" in page.locator("#msg").inner_text()
            assert len(downloads) == prev_downloads
            for bit, track in enumerate(("kick", "keys", "hat")):
                if mask & (1 << bit):
                    click(track)
            assert frame() == 48
            before = pixels()
            with page.expect_download(timeout=120000) as job:
                click("save")
            dl = job.value
            dl.save_as(base / f"mix-{mask}.avi")
            assert dl.failure() is None and frame() == 48 and before == pixels()
            print("PASS empty guard -> download mask", mask, flush=True)
        assert len(downloads) == len(set(downloads)) == 7
        print("PASS seven distinct filenames", flush=True)
    page.goto((work / "inputs" / "layout.svg").as_uri())
    assert page.locator("svg").count() == 1 and page.locator("parsererror").count() == 0
    page.screenshot(path=base / "layout.png")
    assert not errors and not requests, (errors, requests)
    print("PASS local SVG, no external requests, no page errors")
    browser.close()
