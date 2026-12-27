# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.50"]
# ///
"""Build the README figures: each lifts the parts of the running app that make one point onto a plain stage.
The last one, compare.png, is a plain screenshot of the interface.

Usage: uv run scripts/readme_figures.py   (needs Google Chrome, or another Chromium named in CHROME)
Text, numbers and drawings all come from the app and data/studies.json; only the layout is set here.
"""
import asyncio
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "screenshots"

CSS = """
#stage { width: 1000px; padding: 36px; background: var(--paper); }
#stage * { animation: none !important; transition: none !important; }
#stage .monogram { flex: none; }
.rf-def { font: 600 27px/1.4 var(--serif); color: var(--ink); margin: 0 0 26px; max-width: none; text-wrap: balance; }
.rf-cols { display: grid; grid-template-columns: 1fr calc(2 * (100% - 36px) / 3 + 18px); gap: 18px; }
.rf-reading { display: grid; grid-template-rows: auto 1fr; border-top: 3px solid var(--river); padding-top: 10px; }
.rf-reading[data-reading=survival] { border-top-style: dotted; }
.rf-reading > p { margin: 0 0 12px; font: 600 17px var(--font); color: var(--river); }
.rf-pair { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 18px; }
.rf-card { background: var(--card); border-radius: 14px; padding: 16px; box-shadow: 0 0 0 1px var(--rule); }
.rf-name { display: flex; align-items: center; gap: 8px; margin: 0; font: 600 15px var(--font); color: var(--ink); }
.rf-card h3 { font: 600 20px/1.3 var(--serif); margin: 10px 0 12px; }
.rf-card h3::first-letter { text-transform: uppercase; }
.rf-state { margin: 0 0 12px; } .rf-state svg { display: block; width: 100%; font-size: 13px; }
.rf-state p { min-height: 4.05em; margin: 0 0 5px; font: 14px/1.35 var(--font); color: var(--muted); } .rf-state b { display: block; color: var(--ink); }
.rf-card .verdict-mark { font-size: 18px; }
#stage .def-grid { margin: 0; } #stage .def-grid table { width: 100%; font-size: 17px; }
#stage .def-grid th, #stage .def-grid td { padding: 10px 14px; vertical-align: middle; white-space: nowrap; }
#stage .def-grid tbody tr:last-child > * { border-bottom: 0; }
#stage .def-grid td[data-result=untested] { opacity: .6; }
#stage .def-grid .linklike { text-decoration: none; color: var(--ink); font-size: 17px; } #stage .def-grid small { font-size: 14px; }
.rf-maps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
#stage .ia-map { margin: 16px 0 0; } #stage .ia-arrow { stroke-width: 3; } #stage .ia-map .ia-sign { width: 23px; height: 23px; font-size: 15px; }
#stage .ia-key { margin: 20px 0 0; justify-content: center; }
.rf-sub { margin: 6px 0 0; font: 14px var(--font); color: var(--muted); }
.rf-trace { display: grid; grid-template-columns: 300px 1fr; gap: 44px; align-items: center; }
.rf-step { position: relative; } .rf-step + .rf-step { margin-top: 40px; }
.rf-step > p:first-child { margin: 0 0 8px; font: 600 14px var(--font); color: var(--river); }
.rf-step .rf-card p:not(.rf-name) { margin: 10px 0 0; font: 17px/1.45 var(--font); color: var(--ink); }
.rf-step + .rf-step::before { content: ""; position: absolute; left: 24px; top: -30px; height: 22px; border-left: 2px solid var(--river); }
.rf-trace > .rf-step::before { content: ""; position: absolute; left: -34px; top: 50%; width: 24px; border-top: 2px solid var(--river); }
#stage .crop, #stage .quote { margin: 0; } #stage .page-view { height: 360px; overflow: hidden; }
"""

# Runs in the app: replaces the page with a stage holding what build(tools) returns.
STAGE = """async (build) => {
  const [{ h }, { D }, { monogram, verdictMark }, { markedDefinition }] = await Promise.all(
    ['dom', 'store', 'parts', 'views/hero'].map((m) => import(`./js/${m}.js`)));
  const name = (st) => h('p.rf-name', {}, monogram(st), st.short);
  const nodes = [await (new Function('return ' + build)())({ h, data: D.data, name, verdictMark, markedDefinition })].flat();
  document.body.replaceChildren(h('div', { id: 'stage' }, nodes));
  await Promise.all([...document.images].map((i) => i.decode()));
  const view = document.querySelector('.page-view');
  if (view) {  // whole highlighted lines, with the text that leads up to them
    const marks = [...view.querySelectorAll('.page-mark')], edge = (side) => marks.map((m) => m.getBoundingClientRect()[side]);
    const box = view.getBoundingClientRect();
    view.scrollBy(Math.min(...edge('left')) - box.left - 28, Math.max(...edge('bottom')) - box.bottom + 40);
  }
}"""

FIGURES = {
    # The definition, its two readings, and what each study saw before and after the switch in its scene.
    "claim": ("view=briefing", """({ h, data, name, verdictMark, markedDefinition }) => {
      const state = (st, value) => {
        const button = document.getElementById(`scene-${st.label}-${value}`);
        button.click();
        const scene = document.querySelector(`[data-scene=${st.label}]`);
        return h('div.rf-state', { 'data-scene': st.label }, h('p', {}, button.textContent,
          st.label === 'B' ? h('b', {}, 'Alligatorweed (left), water hyacinth') : scene.querySelector('.scene-cap b').cloneNode(true)),
          scene.querySelector('svg').cloneNode(true));
      };
      const pairs = { A: ['native', 'mixed'], B: ['arrival', 'growth'], C: ['zebra', 'quagga'] };
      const card = (st) => h('div.rf-card', { 'data-study': st.id }, name(st),
        h('h3', {}, data.story.steps.find((s) => s.study === st.id).title.slice(3)),
        pairs[st.label].map((v) => state(st, v)), verdictMark(st.E.verdict));
      return [h('p.rf-def', {}, markedDefinition(data.hypothesis.definition, data.hypothesis.readings)),
        h('div.rf-cols', {}, data.hypothesis.readings.map((r) => h('div.rf-reading', { 'data-reading': r.id }, h('p', {}, r.label),
          h('div.rf-pair', {}, data.studies.filter((st) => st.reading === r.id).map(card)))))];
    }"""),
    # The verdict grid, without the row the app has selected.
    "definitions": ("view=differences", """({ h }) => {
      const table = document.querySelector('.def-grid table');
      table.querySelector('tr.on').classList.remove('on');
      return h('div.def-grid', {}, h('div.rf-card', {}, table));
    }"""),
    # The three interaction diagrams, each in the condition the app opens with.
    "interactions": ("view=differences", """({ h, data, name }) => [
      h('div.rf-maps', {}, data.studies.map((st) => {
        const card = document.querySelector(`.ia-card[data-study=${st.id}]`);
        return h('div.rf-card', { 'data-study': st.id }, name(st),
          h('p.rf-sub', {}, card.querySelector('.explorer-q').textContent, ': ', card.querySelector('[aria-pressed=true]').textContent),
          card.querySelector('.ia-map'));
      })), document.querySelector('.ia-key')]"""),
    # One number followed from the comparison table to the paper.
    "trace": ("view=compare&item=A-E2", """({ h, data, name }) => {
      const st = data.studies[0], cell = data.glance.rows.find((r) => r.label === 'Key result').cells[st.id];
      const step = (label, ...body) => h('div.rf-step', {}, h('p', {}, label), body);
      return h('div.rf-trace', {},
        h('div', {}, step('Claim in the app', h('div.rf-card', { 'data-study': st.id }, name(st), h('p', {}, cell.text))),
          step('Verbatim quote', document.querySelector('#panel .quote'))),
        step('Where the paper prints it', [...document.querySelectorAll('#panel figure.crop')].find((f) => f.querySelector('.page-mark'))));
    }"""),
}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        exe = os.environ.get("CHROME")
        browser = await p.chromium.launch(executable_path=exe, channel=None if exe else "chrome")
        for name, (view, build) in FIGURES.items():
            page = await browser.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=2, reduced_motion="reduce")
            await page.goto(f"http://127.0.0.1:{server.server_port}/#{view}")
            await page.locator("#view > *").first.wait_for()
            await page.add_style_tag(content=CSS)
            await page.evaluate(STAGE, build)
            await page.evaluate("document.fonts.ready")
            await page.locator("#stage").screenshot(path=OUT / f"{name}.png")
            print("wrote", (OUT / f"{name}.png").relative_to(ROOT))
        # The interface itself: top bar and the start of the comparison table.
        page = await browser.new_page(viewport={"width": 1360, "height": 720}, device_scale_factor=2, reduced_motion="reduce")
        await page.goto(f"http://127.0.0.1:{server.server_port}/#view=compare")
        await page.locator("#view table").first.wait_for()
        await page.evaluate("document.fonts.ready")
        await page.add_style_tag(content=":root { --bar: var(--paper) !important; }")  # no scrolled text showing through the bar
        await page.evaluate("""() => scrollBy(0, document.querySelector('#view .segmented').getBoundingClientRect().top
          - document.querySelector('.topbar').getBoundingClientRect().height - 16)""")
        await page.wait_for_timeout(300)
        await page.screenshot(path=OUT / "compare.png")
        print("wrote", (OUT / "compare.png").relative_to(ROOT))
        await browser.close()
    server.shutdown()


asyncio.run(main())
