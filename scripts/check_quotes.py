"""Check that every quote in data/studies.json appears on the cited page of its paper.

The papers are read from data/raw/papers/<paper-id>.pdf (open access, tracked
in the repo; `make verify` checks them against data/raw/SHA256SUMS). Needs `pdftotext` (poppler-utils).

Usage:
  python3 scripts/check_quotes.py                       # check all quotes
  python3 scripts/check_quotes.py --find ID "phrase"... # print the exact text and page around a phrase
"""
import difflib
import json
import re
import subprocess
import sys
import unicodedata
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAPERS = ROOT / "data/raw/papers"
STUDIES = ROOT / "data/studies.json"
HIK = ROOT / "data/hik_im.json"
MAX_QUOTE_WORDS = 45

PUNCT = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "„": '"', "–": "-",
                       "—": "-", "−": "-", "\u00ad": None,
                       "¡": "±"})  # the PLOS PDFs' text layer has "¡" where the page prints "±"


def norm(s):
    """Unicode-normalise, unify quotes/dashes, collapse whitespace."""
    return " ".join(unicodedata.normalize("NFKC", s).translate(PUNCT).split())


def key(s):
    # pdftotext joins words broken at line ends and drops their hyphen
    # ("size-selected" -> "sizeselected"), so compare without spaces or hyphens.
    return re.sub(r"[\s\-]", "", norm(s)).lower()


@cache
def pages(paper):
    pdf = PAPERS / f"{paper}.pdf"
    if not pdf.exists():
        sys.exit(f"missing {pdf.relative_to(ROOT)}: download it via its DOI first")
    out = subprocess.run(["pdftotext", "-enc", "UTF-8", str(pdf), "-"],
                         capture_output=True, text=True, check=True).stdout
    return out.split("\f")


def find(paper, phrases):
    for phrase in phrases:
        hits = [(n, norm(p)) for n, p in enumerate(pages(paper), 1)
                if norm(phrase).lower() in norm(p).lower()]
        print(f"\n### {paper}: {phrase!r} -> {len(hits)} page(s)")
        for n, text in hits:
            i = text.lower().find(norm(phrase).lower())
            print(f"[page {n}] ...{text[max(0, i - 150):i + 450]}...")


def items(node, paper=None, path="$"):
    """Yield (path, paper, item) for every dict that carries a quote."""
    if isinstance(node, dict):
        # a study's items belong to that study's paper unless they name another one
        paper = node.get("paper", node["id"] if "hik_row" in node else paper)
        if "quote" in node:
            yield path, paper, node
        for k, v in node.items():
            yield from items(v, paper, f"{path}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from items(v, paper, f"{path}[{i}]")


def check():
    data = json.loads(STUDIES.read_text())
    hik_rows = {r["row"]: r for r in json.loads(HIK.read_text())["rows"]}
    ids = {s["id"] for s in data["studies"]}
    errors, n = [], 0

    for s in data["studies"]:
        row = hik_rows.get(s["hik_row"])
        # fuzzy prefix match: the Hi-K sheet has typos ("by na invasive") and drops subtitles
        sheet = row["title"].lower() if row else ""
        if not row or difflib.SequenceMatcher(None, s["title"].lower()[:len(sheet)], sheet).ratio() < 0.9:
            errors.append(f"{s['id']}: hik_row {s['hik_row']} does not match the title")
    item_ids = [it["id"] for _, _, it in items(data)]
    if len(item_ids) != len(set(item_ids)):
        errors.append("duplicate item ids")
    for d in data["differences"]:
        if not set(d["studies"]) <= ids or d["kind"] not in ("measurement", "meaning", "context"):
            errors.append(f"difference {d['id']}: unknown study or kind")
        if missing := set(d["refs"]) - set(item_ids):
            errors.append(f"difference {d['id']}: unknown refs {sorted(missing)}")

    for pt in data["synthesis"]["points"]:
        if missing := set(pt["refs"]) - set(item_ids):
            errors.append(f"synthesis {pt['id']}: unknown refs {sorted(missing)}")
    lab_ids = {it["id"] for it in data["lab"]["sources"]}
    for c in data["lab"]["charts"]:
        for r in c["rows"]:
            if r["src"] not in lab_ids | set(item_ids):
                errors.append(f"lab {c['id']}: unknown source {r['src']}")
    for row in data["lab"]["design_rows"]:
        for c in row["cells"].values():
            if c["ref"] not in item_ids:
                errors.append(f"lab design {row['label']}: unknown ref {c['ref']}")
    for t in data["glossary"]:
        if not any(t["term"].lower() in str(v).lower() for v in (data["studies"], data["differences"], data["synthesis"])):
            errors.append(f"glossary term never used: {t['term']}")
    for row in data["glance"]["rows"]:
        for c in row["cells"].values():
            if c.get("ref") and c["ref"] not in item_ids:
                errors.append(f"glance {row['label']}: unknown ref {c['ref']}")

    for path, paper, it in items(data):
        n += 1
        where = f"{path} ({paper})"
        page = it.get("loc", {}).get("page")
        if paper not in ids:
            errors.append(f"{where}: no paper id")
            continue
        if not isinstance(page, int) or not 1 <= page <= len(pages(paper)):
            errors.append(f"{where}: missing or invalid loc.page")
            continue
        if len(it["quote"].split()) > MAX_QUOTE_WORDS:
            errors.append(f"{where}: quote longer than {MAX_QUOTE_WORDS} words")
        if key(it["quote"]) not in key(pages(paper)[page - 1]):
            found = [i for i, p in enumerate(pages(paper), 1) if key(it["quote"]) in key(p)]
            hint = f"found on page {found}" if found else "not found in paper"
            errors.append(f"{where}: quote not on page {page} ({hint}): {it['quote'][:70]!r}")

    for e in errors:
        print("FAIL", e)
    print(f"{n} quotes checked, {len(errors)} problem(s)")
    return not errors


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--find":
        find(sys.argv[2], sys.argv[3:])
    else:
        sys.exit(0 if check() else 1)
