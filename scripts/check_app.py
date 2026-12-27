# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.50"]
# ///
"""Check the app's interactions in headless Chrome, each test on its own page, all at once.

Usage: uv run scripts/check_app.py   (needs an installed Google Chrome,
or another Chromium browser named in the CHROME environment variable)
"""
import asyncio
import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
TIP = "body > .tip"
TESTS = []


def test(view):
    def add(fn):
        TESTS.append((view, fn))
        return fn
    return add


def focused(page, id_):
    return expect(page.locator(f"#{id_}")).to_be_focused()


@test("view=differences")
async def explorer_shows_the_result_of_each_definition(page):
    want = {("impact", "one"): ["Supports", "Not tested", "Contradicts"],
            ("impact", "mutual"): ["Not tested"] * 3,
            ("survival", "one"): ["Not tested", "Mixed", "Not tested"],
            ("survival", "mutual"): ["Not tested", "Contradicts", "Not tested"]}
    for (outcome, direction), results in want.items():
        await page.click(f"#ex-outcome-{outcome}")
        await page.click(f"#ex-direction-{direction}")
        await expect(page.locator(".explorer .verdict-mark")).to_have_text(results)
    await focused(page, "ex-direction-mutual")


@test("view=differences")
async def explorer_reports_the_native_plant_test_of_wundrow(page):
    await expect(page.locator(".explorer li[data-study=wundrow2012]")).to_contain_text("p = 0.04")


@test("view=differences")
async def the_definition_grid_sets_the_definition(page):
    await page.click("#def-survival-mutual")
    await focused(page, "def-survival-mutual")
    await expect(page.locator("#ex-outcome-survival")).to_have_attribute("aria-pressed", "true")
    await expect(page.locator("#ex-direction-mutual")).to_have_attribute("aria-pressed", "true")
    await expect(page.locator(".def-grid tr.on .verdict-mark")).to_have_text(["Not tested", "Contradicts", "Not tested"])


@test("view=differences")
async def interaction_maps_follow_condition_and_definition(page):
    wundrow = page.locator(".ia-card[data-study=wundrow2012]")
    signs = wundrow.locator("button.ia-sign")
    await expect(signs).to_have_text(["+", "−", "?"])
    await expect(wundrow.locator(".ia-arrow.on")).to_have_count(1)
    await page.click("#ex-outcome-survival")
    await expect(wundrow.locator(".ia-arrow.on")).to_have_count(2)
    await page.click("#ifB-arrival")
    await focused(page, "ifB-arrival")
    await expect(signs).to_have_text(["−", "0", "?"])
    await signs.first.press("Enter")
    await expect(page.locator("#panel")).to_contain_text("22.70")
    await page.set_viewport_size({"width": 360, "height": 700})
    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "the page scrolls sideways"


@test("view=context")
async def the_expert_chart_can_run_by_year(page):
    x = "() => +document.querySelector('#dot-119 circle').getAttribute('cx')"
    before = await page.evaluate(x)
    await page.click("#x-year")
    await focused(page, "x-year")
    await expect(page.locator(".chart .xtitle")).to_contain_text("Publication year")
    assert await page.evaluate(x) != before
    outside = await page.evaluate("""() => { const W = document.querySelector('.chart svg').viewBox.baseVal.width;
      return [...document.querySelectorAll('.chart circle')].filter((c) => !(+c.getAttribute('cx') > 80 && +c.getAttribute('cx') < W)).length; }""")
    assert outside == 0, outside
    await expect(page.locator("#view")).not_to_contain_text("undefined")


@test("view=lab")
async def every_lab_dot_shows_its_own_value(page):
    # Every dot whose centre is not hidden behind another visible dot must answer for itself.
    wrong = await page.evaluate("""() => [...document.querySelectorAll('button.dp-dot')].flatMap((dot) => {
      dot.scrollIntoView({ block: 'center' });
      const mid = (d) => { const r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const [x, y] = mid(dot);
      const covered = [...dot.parentElement.querySelectorAll('button.dp-dot')].some((d) => d !== dot && Math.abs(mid(d)[0] - x) < 8);
      const hit = document.elementFromPoint(x, y);
      return covered || hit === dot ? [] : [`${dot.dataset.def} -> ${hit?.dataset?.def ?? hit?.className}`];
    })""")
    assert not wrong, wrong
    dot = page.locator("[data-key='Amblema plicata|1']")
    await dot.scroll_into_view_if_needed()
    box = await dot.bounding_box()
    await page.wait_for_timeout(200)  # the tooltip hides while the page scrolls
    await page.mouse.move(box["x"] + 3, box["y"] + box["height"] / 2)
    await expect(page.locator(TIP)).to_contain_text("0.017")


@test("view=lab")
async def slider_updates_the_caption(page):
    chart = page.locator("section[aria-labelledby=lab-B-t]")
    await chart.get_by_role("slider").fill("20")
    await expect(chart.locator(".unit")).to_contain_text("n = 20")
    await expect(chart.locator("output")).to_contain_text("4 of 4")
    await chart.get_by_role("slider").fill("4")
    await expect(chart.locator(".unit")).to_contain_text("n = 4 plots per group)")


@test("view=lab")
async def opening_a_dot_by_keyboard_leaves_no_tooltip(page):
    dot = page.locator("[data-key='Shelter|1']")
    await dot.scroll_into_view_if_needed()
    await page.wait_for_timeout(300)  # scrolling hides the tooltip too, which would mask the bug
    await dot.focus()
    await expect(page.locator(TIP)).to_be_visible()
    await page.keyboard.press("Enter")
    await expect(page.locator("#panel")).to_be_visible()
    await page.wait_for_timeout(200)
    await expect(page.locator(TIP)).to_be_hidden()


@test("view=compare&item=A-E2")
async def search_leaves_an_open_source_open(page):
    search = page.locator("dialog.search")
    await page.keyboard.press("/")
    await search.locator("input").click()
    await page.keyboard.press("Escape")
    await expect(search).to_be_hidden()
    await expect(page.locator("#panel")).to_be_visible()
    await page.keyboard.press("/")
    await search.get_by_role("button", name="Close search").click()
    await expect(page.locator("#panel")).to_be_visible()
    await page.locator("#panel .panel-close").focus()
    await page.keyboard.press("Escape")
    await expect(page.locator("#panel")).to_be_hidden()


@test("view=compare")
async def search_treats_plain_and_typographic_characters_alike(page):
    await page.keyboard.press("/")
    for plain, fancy in (("Manly's", "Manly’s"), ("-2.53", "−2.53")):
        counts = []
        for query in (plain, fancy):
            await page.fill(".search input", query)
            counts.append(await page.inner_text(".search-count"))
        assert counts[0] == counts[1] and not counts[0].startswith("No"), counts
        marks = await page.locator(".search mark").all_inner_texts()
        assert fancy in marks and set(marks) <= {plain, fancy}, marks


@test("view=context")
async def picking_a_dot_brings_its_details_into_view(page):
    box = await page.locator(".chart svg").bounding_box()
    await page.mouse.wheel(0, box["y"] + box["height"] - 690)
    await page.wait_for_timeout(200)
    box = await page.locator(".chart svg").bounding_box()
    await page.mouse.click(box["x"] + box["width"] * .6, box["y"] + 60)
    await expect(page.locator("#picked-row")).to_be_in_viewport(ratio=.95)


@test("view=context")
async def the_expert_chart_keeps_keyboard_focus(page):
    await page.focus("#dot-119")
    await page.keyboard.press("Enter")
    await expect(page.locator("#picked-row")).to_be_visible()
    await focused(page, "dot-119")
    await page.locator("#picked-row").get_by_role("button", name="Close").press("Enter")
    await focused(page, "dot-119")
    await page.click(".table-view summary")
    await page.press("#row-4", "Enter")
    await page.locator("#picked-row").get_by_role("button", name="Close").press("Enter")
    await focused(page, "row-4")
    await page.click("#oc-Dispersal")
    await page.get_by_role("button", name="Clear filters").press("Enter")
    await focused(page, "f-fw")


@test("view=method")
async def the_finalists_start_open_and_fit_a_phone(page):
    table = page.locator(".finalists")
    await expect(table).to_be_visible()
    await page.locator(".selection summary").press("Enter")
    await expect(table).to_be_hidden()
    await page.locator(".selection summary").press("Enter")
    await expect(table.locator("tr.chosen")).to_have_count(3)
    await page.set_viewport_size({"width": 360, "height": 700})
    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "the page scrolls sideways"


@test("view=context&int=zzz&oc=100%")
async def a_cut_off_link_shows_every_row(page):
    await expect(page.locator(".filters .count")).to_have_text("208 of 208 rows")
    await page.select_option("#f-oc", "Dispersal")
    await expect(page.locator(".filters .count")).not_to_have_text("208 of 208 rows")


@test("view=paper&paper=beggel2016")
async def the_reading_and_the_licence_stand_apart(page):
    a = await page.locator(".study-meta .reading-mark").bounding_box()
    b = await page.locator(".study-meta .license").bounding_box()
    assert b["x"] - a["x"] - a["width"] >= 8, (a, b)


@test("view=paper&paper=wundrow2012")
async def a_clicked_section_is_the_highlighted_one(page):
    for width, height in ((1280, 700), (1280, 1400), (390, 800)):
        await page.set_viewport_size({"width": width, "height": height})
        for key in "HOCEQKRA":
            await page.click(f".paper-toc a[data-section={key}]")
            await page.wait_for_timeout(100)  # let the scroll observer report
            await expect(page.locator(".paper-toc a[aria-current]")).to_have_attribute("data-section", key)
            top, nav = await page.evaluate("""(k) => { const nav = document.querySelector('.paper-toc').getBoundingClientRect();
              return [document.getElementById(`paper-${k}`).getBoundingClientRect().top, innerWidth < 1024 ? nav.bottom
                : document.querySelector('.topbar').getBoundingClientRect().bottom]; }""", key)
            assert top >= nav - 1, (width, key, top, nav)
    await page.set_viewport_size({"width": 1280, "height": 700})
    await page.click(".paper-toc a[data-section=H]")
    await page.mouse.move(800, 400)
    await page.mouse.wheel(0, 20000)
    await expect(page.locator(".paper-toc a[aria-current]")).not_to_have_attribute("data-section", "H")


@test("view=lab")
async def the_title_leads_to_the_first_page(page):
    await page.click(".brand")
    await expect(page.locator("#views-nav [aria-current=page]")).to_have_text("Briefing")
    await page.evaluate("scrollTo(0, 600)")
    await page.click(".brand")
    await page.wait_for_function("scrollY === 0")


@test("view=network&node=ZZZ")
async def an_unknown_hypothesis_falls_back_to_the_focus(page):
    await expect(page.locator(".definition-box .kicker")).to_have_text("Focus hypothesis")


@test("view=compare")
async def each_synthesis_passage_shows_its_study(page):
    for width in (1280, 360):
        await page.set_viewport_size({"width": width, "height": 700})
        stray = await page.evaluate("""() => [...document.querySelectorAll('.syn-list .item')].filter((li) => {
          const a = li.getBoundingClientRect(), b = li.querySelector('.monogram').getBoundingClientRect();
          return !b.width || b.top < a.top - 1 || b.bottom > a.bottom + 1; }).length""")
        assert stray == 0, (width, stray)


@test("view=briefing")
async def the_tank_draws_the_reported_shares(page):
    tank = page.locator("[data-scene=A]")
    want = {("shelter", "native"): ("8.6% of 40", 3, 0), ("shelter", "mixed"): ("27.3% of 20", 5, 20),
            ("bare", "native"): ("37% of 40", 15, 0), ("bare", "mixed"): ("58.2% of 20", 12, 20)}
    for (bed, mix), (share, eaten, invaders) in want.items():
        await page.click(f"#scene-A-{bed}")
        await page.click(f"#scene-A-{mix}")
        await expect(tank.locator(".scene-cap")).to_contain_text(share)
        await expect(tank.locator(".sc-prey.eaten")).to_have_count(eaten)
        await expect(tank.locator(".sc-prey[data-kind=invader]")).to_have_count(invaders)
    await expect(tank.locator(".scene-cap")).to_contain_text("no significant difference")


@test("view=briefing")
async def the_plant_and_mussel_scenes_follow_their_switch(page):
    signs = page.locator("[data-scene=B] .sc-arrow text")
    await page.click("#scene-B-arrival")
    await expect(signs).to_have_text(["−", "0"])
    await page.click("#scene-B-growth")
    await expect(signs).to_have_text(["+", "−"])
    mussels = page.locator("[data-scene=C]")
    # Area to scale: attached circle / shell ellipse = the reported ratio.
    ratios = """(els) => els.map((c) => { const e = c.parentNode.querySelector('.sc-shell');
      return +(c.getAttribute('r') ** 2 / (e.getAttribute('rx') * e.getAttribute('ry'))).toFixed(3); })"""
    for by, want in (("zebra", [0.64, 0.65, 1.09, 0.55]), ("quagga", [0.065, 0.061])):
        await page.click(f"#scene-C-{by}")
        assert await mussels.locator(".sc-load").evaluate_all(ratios) == want
    await mussels.locator(".scene-cap .chip").click()
    await expect(page.locator("#panel")).to_contain_text("0.065")


@test("view=briefing")
async def scenes_play_once_unless_the_reader_acts_first(page):
    pressed = lambda id_: expect(page.locator(id_))
    await pressed("#scene-C-zebra").to_have_attribute("aria-pressed", "true")
    await page.click("#scene-C-zebra")  # the reader's choice stops the autoplay of C only
    await page.locator("[data-scene=A] svg").scroll_into_view_if_needed()
    await pressed("#scene-A-mixed").to_have_attribute("aria-pressed", "true")
    await page.wait_for_timeout(1800)
    await pressed("#scene-C-zebra").to_have_attribute("aria-pressed", "true")


@test("view=briefing")
async def scenes_skip_the_autoplay_without_motion_and_fit_a_phone(page):
    await page.emulate_media(reduced_motion="reduce")
    await page.reload()
    for id_ in ("#scene-A-mixed", "#scene-B-growth", "#scene-C-quagga"):
        await expect(page.locator(id_)).to_have_attribute("aria-pressed", "true")
    # Switching must not move the page: every caption fits the space kept for it.
    for width in (1400, 1281, 1100, 800, 360):
        await page.set_viewport_size({"width": width, "height": 700})
        for ids in (("A-shelter", "A-native", "A-mixed", "A-bare", "A-native"), ("B-arrival", "B-growth"), ("C-zebra", "C-quagga")):
            heights = set()
            for id_ in ids:
                await page.click(f"#scene-{id_}")
                heights.add(round((await page.locator(f"[data-scene={id_[0]}]").bounding_box())["height"]))
            assert len(heights) == 1, (width, ids, heights)
    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "the page scrolls sideways"


@test("view=briefing")
async def the_story_runs_by_keyboard_from_start_to_end(page):
    await page.click("#story-start")
    verdicts = page.locator(".story-board .verdict-mark")
    for n, told in enumerate(([], ["Supports"], ["Neutral", "Supports"], ["Neutral", "Supports", "Contradicts"], [],
                              ["Neutral", "Supports", "Contradicts"]), 1):
        await expect(page.locator(".story-count")).to_have_text(f"{n} of 6")
        await expect(verdicts).to_have_text(told)
        await expect(page.locator(".story-picture .scene")).to_have_count(1 if n in (2, 3, 4) else 0)
        if n > 1:
            await focused(page, "story-next")
        await page.locator("#story-next").press("Enter")
    await expect(page.locator("#views-nav [aria-current=page]")).to_have_text("Compare")
    await page.go_back()
    await expect(page.locator(".story-count")).to_have_text("6 of 6")


@test("view=story&step=5")
async def the_reader_sets_the_rule_and_the_board_follows(page):
    verdicts = page.locator(".story-board .verdict-mark")
    await page.click("#story-one")
    await expect(verdicts).to_have_text(["Mixed", "Supports", "Contradicts"])
    await page.click("#story-mutual")
    await focused(page, "story-mutual")
    await expect(verdicts).to_have_text(["Contradicts", "Not tested", "Not tested"])


@test("view=story&step=99")
async def the_story_fits_every_screen_and_its_buttons_stay_put(page):
    await expect(page.locator(".story-count")).to_have_text("1 of 6")  # an unknown step starts at the beginning
    for width, height in ((1280, 700), (1000, 700), (360, 740)):
        await page.set_viewport_size({"width": width, "height": height})
        tops = set()
        for n in range(1, 7):
            await page.evaluate(f"location.hash = '#view=story&step={n}&direction=one'")
            await expect(page.locator(".story-count")).to_have_text(f"{n} of 6")
            box = await page.locator("#story-next").bounding_box()
            tops.add(round(box["y"]))
            assert box["y"] + box["height"] <= height, (width, n, "Next is off screen")
            wide = await page.evaluate("document.querySelector('.story').scrollWidth - document.querySelector('.story').clientWidth")
            assert wide <= (0 if width > 832 else 40), (width, n, wide)
        assert max(tops) - min(tops) <= 1, (width, tops)
    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "the page scrolls sideways"


@test("view=briefing")
async def the_tour_points_at_every_control_without_covering_it(page):
    for width, height in ((1280, 720), (360, 740)):
        await page.set_viewport_size({"width": width, "height": height})
        await page.click("#guide-start")
        for n in range(1, 8):
            await expect(page.locator(".guide-count")).to_have_text(f"{n} of 7")
            await focused(page, "guide-next")
            await page.wait_for_timeout(350)  # the ring has moved
            ring, card = [await page.locator(s).bounding_box() for s in (".guide-ring", ".guide-card")]
            assert 0 <= card["x"] and card["x"] + card["width"] <= width and 0 <= card["y"] and card["y"] + card["height"] <= height, (width, n, card)
            assert ring["y"] + ring["height"] <= card["y"] or card["y"] + card["height"] <= ring["y"], (width, n, "the note covers its control")
            assert ring["width"] > 20 and ring["x"] + ring["width"] / 2 < width and 0 <= ring["y"] + 7 < height, (width, n, ring)
            await page.keyboard.press("Enter")
        await expect(page.locator("dialog.guide")).to_have_count(0)
        await focused(page, "guide-start")


@test("view=lab")
async def the_tour_starts_from_any_page(page):
    await page.click("#guide-start")
    await expect(page.locator(".guide-count")).to_have_text("1 of 7")
    await expect(page.locator("#views-nav [aria-current=page]")).to_have_text("Briefing")
    await page.keyboard.press("Escape")
    await focused(page, "guide-start")
    await page.set_viewport_size({"width": 360, "height": 740})
    assert (await page.locator(".topbar").bounding_box())["height"] < 64, "the top bar wraps on a phone"
    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "the page scrolls sideways"


@test("view=briefing")
async def the_tour_goes_back_and_closes_with_escape(page):
    await page.click("#guide-start")
    await expect(page.locator("#guide-back")).to_be_hidden()
    await page.click("#guide-next")
    await page.keyboard.press("/")
    await expect(page.locator("dialog.search")).to_be_hidden()
    await page.click("#guide-back")
    await expect(page.locator(".guide-count")).to_have_text("1 of 7")
    await focused(page, "guide-next")
    await page.keyboard.press("Escape")
    await expect(page.locator("dialog.guide")).to_have_count(0)
    await focused(page, "guide-start")


@test("view=compare&item=A-E2")
async def the_source_panel_marks_the_quote_on_its_page(page):
    seen = """() => { const v = document.querySelector('.page-view').getBoundingClientRect();
      const m = [...document.querySelectorAll('.page-mark')].map((e) => e.getBoundingClientRect());
      return m.length > 0 && m.some((r) => r.top >= v.top - 1 && r.bottom <= v.bottom + 1 && r.left < v.right && r.right > v.left)
        && m.every((r) => r.left >= v.left - 1 && r.right <= v.right + 1); }"""
    loaded = "() => { const i = document.querySelector('.page-view img'); return i.complete && i.naturalWidth > 0; }"
    for width in (1280, 360):
        await page.set_viewport_size({"width": width, "height": 740})
        for _ in range(3):
            await page.locator("#panel .panel-close").focus()
            await page.keyboard.press("ArrowRight")
            await page.wait_for_function(loaded)
            await page.wait_for_function(seen)
    step = await page.locator("#panel .step-count").text_content()
    await page.locator(".page-view").focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.locator("#panel .step-count")).to_have_text(step)


@test("view=compare")
async def no_width_scrolls_sideways(page):
    for width in (320, 360, 600, 641, 700, 800, 905, 928, 940, 1100):
        await page.set_viewport_size({"width": width, "height": 800})
        assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if width > 640:
            assert await page.evaluate("[...document.querySelectorAll('#views-nav a')].every((a) => a.getBoundingClientRect().right <= innerWidth)"), (width, "a tab is cut off")
            row = await page.evaluate("document.getElementById('papers-nav').offsetHeight")
            assert row < 56, (width, "the papers row wraps", row)


@test("view=lab&item=L-C1")
async def a_table_reference_shows_the_table_first(page):
    first = page.locator("#panel figure.crop").first
    await expect(first.locator("figcaption")).to_contain_text("Table 1, page 5")
    await expect(first.locator(".page-mark").first).to_be_visible()  # the quote is a row of this table
    await expect(page.locator(".page-view")).to_have_count(0)
    missing = await page.evaluate("""async () => {
      const { items } = await import('./js/store.js'), { showPanel } = await import('./js/panel.js');
      return [...items].filter(([id, { item: { loc } }]) => {
        showPanel(id);
        const cap = document.querySelector('#panel figure.crop figcaption').textContent;
        return (loc.table || loc.figure) ? !/^(Fig|Table)/.test(cap) : !cap.startsWith('The quote');
      }).map(([id]) => id); }""")
    assert missing == [], missing


@test("view=compare")
async def only_the_open_source_is_marked(page):
    chips = page.locator(".glance .chip")
    marked = page.locator(".glance [data-item].active")
    for i in (0, 1):
        await chips.nth(i).click()
        await expect(marked).to_have_count(1)
        await expect(chips.nth(i)).to_have_css("background-color", "rgb(1, 106, 113)")
    await page.keyboard.press("Escape")
    await expect(marked).to_have_count(0)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    failed = 0
    async with async_playwright() as p:
        exe = os.environ.get("CHROME")
        browser = await p.chromium.launch(executable_path=exe, channel=None if exe else "chrome")

        async def run(view, fn):
            nonlocal failed
            page = await browser.new_page(viewport={"width": 1280, "height": 700})
            page.set_default_timeout(10_000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                await page.goto(f"http://127.0.0.1:{server.server_port}/#{view}")
                await page.locator("#view > *").first.wait_for()
                await page.evaluate("document.fonts.ready")
                await fn(page)
                assert not errors, errors
                print("ok  ", fn.__name__)
            except Exception as e:
                failed += 1
                print("FAIL", fn.__name__, str(e)[:400])

        await asyncio.gather(*(run(*t) for t in TESTS))
        await browser.close()
    server.shutdown()
    print(f"check_app: {len(TESTS) - failed} of {len(TESTS)} passed")
    return failed


sys.exit(1 if asyncio.run(main()) else 0)
