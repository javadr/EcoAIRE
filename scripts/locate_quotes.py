"""Find where each quote is printed, for the highlighted page in the source panel.

Writes data/quote_boxes.json (item id -> one [x, y, width, height] per printed line, in % of the page)
and renders each cited page to assets/pages/<paper>-<page>.jpg. Needs pdftotext and pdftoppm (poppler).
Fails if a quote cannot be found on its cited page.
"""
import json
import re
import subprocess
import sys
from html import unescape

from check_quotes import PAPERS, ROOT, STUDIES, items, key

DPI = 120
OUT = ROOT / "assets/pages"
TAG = re.compile(r'<(line|word) xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(?:([^<]*)</word>)?')


def words(paper, page):
    """The page's size, its text as one key() string, and for each character of it (line number, word box)."""
    xml = subprocess.run(["pdftotext", "-q", "-bbox-layout", "-enc", "UTF-8", "-f", str(page), "-l", str(page),
                          str(PAPERS / f"{paper}.pdf"), "-"], capture_output=True, text=True, check=True).stdout
    size = [float(v) for v in re.search(r'<page width="([\d.]+)" height="([\d.]+)"', xml).groups()]
    text, owner, line = "", [], 0
    for tag, *box, word in TAG.findall(xml):
        if tag == "line":
            line += 1
            continue
        k = key(unescape(word))
        text += k
        owner += [(line, tuple(map(float, box)))] * len(k)
    return size, text, owner


def locate(quote, size, text, owner):
    start = text.find(key(quote))
    if start < 0:
        return None
    lines = {}
    for line, box in owner[start:start + len(key(quote))]:
        lines.setdefault(line, []).append(box)
    boxes = []
    for b in lines.values():
        x0, y0, x1, y1 = min(v[0] for v in b), min(v[1] for v in b), max(v[2] for v in b), max(v[3] for v in b)
        boxes.append([round(100 * v, 2) for v in (x0 / size[0], y0 / size[1], (x1 - x0) / size[0], (y1 - y0) / size[1])])
    return boxes


def main():
    cache, found, missing = {}, {}, []
    for _, paper, it in items(json.loads(STUDIES.read_text())):
        at = (paper, it["loc"]["page"])
        if at not in cache:
            cache[at] = words(*at)
        if boxes := locate(it["quote"], *cache[at]):
            found[it["id"]] = boxes
        else:
            missing.append(f"{it['id']} (page {at[1]}): {it['quote'][:80]!r}")
    for m in missing:
        print("FAIL not located:", m)
    if missing:
        return False
    (ROOT / "data/quote_boxes.json").write_text(
        "{\n" + ",\n".join(f' "{i}": {json.dumps(b)}' for i, b in sorted(found.items())) + "\n}\n")
    OUT.mkdir(parents=True, exist_ok=True)
    for paper, page in cache:
        subprocess.run(["pdftoppm", "-q", "-jpeg", "-jpegopt", "quality=70", "-singlefile", "-r", str(DPI), "-f", str(page),
                        "-l", str(page), str(PAPERS / f"{paper}.pdf"), str(OUT / f"{paper}-{page}")], check=True)
    print(f"{len(found)} quotes located on {len(cache)} pages -> data/quote_boxes.json, assets/pages/")
    return True


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
