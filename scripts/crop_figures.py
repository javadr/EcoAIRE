"""Render the figure/table crops listed in data/figures.json to assets/figures/<id>.png.

Uses pdftoppm (poppler), like check_quotes.py uses pdftotext. Crop boxes are fractions of the page,
so they don't depend on the render resolution. Self-check: every figure or table cited in
studies.json has a crop, and every crop is cited.
"""
import json
import pathlib
import re
import subprocess

from check_quotes import items

ROOT = pathlib.Path(__file__).resolve().parent.parent
cfg = json.loads((ROOT / "data/figures.json").read_text())
studies = json.loads((ROOT / "data/studies.json").read_text())


figs = {f["id"]: f for f in cfg["figures"]}
# An item cites "Fig. 1D, 2B" or "Table 3"; the app shows the crops <paper>-fig<n> and <paper>-table<n> (js/panel.js).
used = {f"{paper}-{kind}{n}" for _, paper, it in items(studies) for kind, field in (("fig", "figure"), ("table", "table"))
        for n in re.findall(r"\d+", it["loc"].get(field) or "")}
assert used <= set(figs), f"cited but not cropped: {used - set(figs)}"
assert set(figs) <= used, f"unused figures: {set(figs) - used}"

out = ROOT / "assets/figures"
out.mkdir(parents=True, exist_ok=True)
dpi = cfg["dpi"]
for f in cfg["figures"]:
    pdf = ROOT / f"data/raw/papers/{f['paper']}.pdf"
    info = subprocess.run(["pdfinfo", "-f", str(f["page"]), "-l", str(f["page"]), str(pdf)],
                          capture_output=True, text=True, check=True).stdout
    w_pt, h_pt = map(float, re.search(rf"Page\s+{f['page']} size:\s+([\d.]+) x ([\d.]+)", info).groups())
    W, H = w_pt * dpi / 72, h_pt * dpi / 72
    x0, y0, x1, y1 = f["box"]
    assert 0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1, f["id"]
    subprocess.run(["pdftoppm", "-q", "-png", "-singlefile", "-r", str(dpi),
                    "-f", str(f["page"]), "-l", str(f["page"]),
                    "-x", str(round(x0 * W)), "-y", str(round(y0 * H)),
                    "-W", str(round((x1 - x0) * W)), "-H", str(round((y1 - y0) * H)),
                    str(pdf), str(out / f["id"])], check=True)
print(f"{len(figs)} crops -> assets/figures/")
