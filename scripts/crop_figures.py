"""Render the figure/table crops listed in data/figures.json to assets/figures/<id>.png.

Uses pdftoppm (poppler), like check_quotes.py uses pdftotext. Crop boxes are fractions of the page,
so they don't depend on the render resolution. Self-check: every item id exists in studies.json,
every referenced figure is defined, and every figure is used.
"""
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
cfg = json.loads((ROOT / "data/figures.json").read_text())
studies = json.loads((ROOT / "data/studies.json").read_text())


def item_ids():
    for st in studies["studies"]:
        for it in st["H"] + [i for g in st["O"].values() for i in g] + st["C"] + st["E"]["items"]:
            yield it["id"]


figs = {f["id"]: f for f in cfg["figures"]}
known = set(item_ids())
used = {fid for ids in cfg["items"].values() for fid in ids}
assert set(cfg["items"]) <= known, f"unknown items: {set(cfg['items']) - known}"
assert used <= set(figs), f"undefined figures: {used - set(figs)}"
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
print(f"{len(figs)} crops -> assets/figures/ ({len(cfg['items'])} items)")
