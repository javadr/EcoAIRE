"""Validate data/studies.json against schema/studies.schema.json, then check the
cross-references that a schema cannot express and check_quotes.py does not cover
(quotes and ids used in refs are checked there).

Usage: python3 scripts/validate_data.py
"""
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "data/studies.json").read_text())
figs = json.loads((ROOT / "data/figures.json").read_text())
errors = [f"schema {'/'.join(map(str, e.absolute_path))}: {e.message[:120]}"
          for e in Draft202012Validator(json.loads((ROOT / "schema/studies.schema.json").read_text())).iter_errors(data)]

if not errors:  # the checks below assume the shape the schema just confirmed
    ids = [s["id"] for s in data["studies"]]
    readings = {r["id"] for r in data["hypothesis"]["readings"]}
    dims = {d["id"] for d in data["rubric"]["dimensions"]}
    item_ids = set()
    for s in data["studies"]:
        for it in [*s["H"], *s["C"], *s["E"]["items"], *s["appraisal"], *(i for g in s["O"].values() for i in g)]:
            if not it["id"].startswith(f"{s['label']}-"):
                errors.append(f"{it['id']}: id prefix is not study label {s['label']}")
            if it["loc"]["page"] > s["pdf_pages"]:
                errors.append(f"{it['id']}: page {it['loc']['page']} > pdf_pages {s['pdf_pages']}")
            item_ids.add(it["id"])
        if s["reading"] not in readings:
            errors.append(f"{s['id']}: unknown reading {s['reading']}")
        if set(s["rubric"]) != dims:
            errors.append(f"{s['id']}: rubric keys differ from rubric.dimensions")
    if set(data["briefing"]["papers"]) != set(ids):
        errors.append("briefing.papers keys differ from study ids")
    for row in [*data["glance"]["rows"], *data["lab"]["design_rows"]]:
        if set(row["cells"]) != set(ids):
            errors.append(f"row {row['label']!r}: cells do not cover every study")
    for q in data["briefing"]["look_for"]:
        for r in q.get("refs", []):
            if r not in item_ids:
                errors.append(f"briefing: unknown ref {r}")
    # Every definition the explorer offers needs exactly one sourced result per study.
    opts = {q["id"]: [o["id"] for o in q["options"]] for q in data["explorer"]["questions"]}
    want = sorted((o, d, s) for o in opts["outcome"] for d in opts["direction"] for s in ids)
    if sorted((c["outcome"], c["direction"], c["study"]) for c in data["explorer"]["cells"]) != want:
        errors.append("explorer.cells do not cover each definition x study exactly once")
    label = {s["id"]: s["label"] for s in data["studies"]}
    for c in data["explorer"]["cells"]:
        for r in c["refs"]:
            if r not in item_ids or not r.startswith(f"{label[c['study']]}-"):
                errors.append(f"explorer: {r} is not an item of {c['study']}")
    # One interaction map per study; every arrow cites that study.
    if sorted(m["study"] for m in data["interactions"]["maps"]) != sorted(ids):
        errors.append("interactions.maps do not cover each study exactly once")
    src_ids = item_ids | {it["id"] for it in data["lab"]["sources"]}
    for m in data["interactions"]["maps"]:
        for a in [a for c in m["conditions"] for a in c["arrows"]]:
            if a["src"] not in src_ids or not a["src"].removeprefix("L-").startswith(label[m["study"]]):
                errors.append(f"interactions: {a['src']} is not a source of {m['study']}")
    # The paper-selection funnel and finalists must match the expert sheet they summarise.
    sel = data["method"]["selection"]
    hik = {r["row"]: r for r in json.loads((ROOT / "data/hik_im.json").read_text())["rows"]}
    fresh = [r for r in hik.values() if r["freshwater_only"]]
    counts = [len(hik), len(fresh), sum(r["interaction"] == "A = B" for r in fresh), len(sel["papers"]), len(ids)]
    if [f["n"] for f in sel["funnel"]] != counts:
        errors.append(f"method.selection: funnel counts are not {counts}")
    if {p["study"]: p["row"] for p in sel["papers"] if "study" in p} != {s["id"]: s["hik_row"] for s in data["studies"]}:
        errors.append("method.selection: chosen papers differ from the studies")
    for p in sel["papers"]:
        r = hik.get(p["row"], {})
        if (r.get("verdict"), r.get("interaction"), r.get("freshwater_only"), str(r.get("year"))) != (p["verdict"], "A = B", True, p["name"][-4:]):
            errors.append(f"method.selection: {p['name']} does not match sheet row {p['row']}")
    by_id = {f["id"]: f for f in figs["figures"]}
    for i, f in by_id.items():
        if f["paper"] not in ids:
            errors.append(f"figure {i}: unknown paper {f['paper']}")
        if not (ROOT / f"assets/figures/{i}.png").exists():
            errors.append(f"figure {i}: assets/figures/{i}.png missing (run make figures)")
    for item, fl in figs["items"].items():
        if item not in item_ids:
            errors.append(f"figures.json: unknown item {item}")
        errors += [f"figures.json: {item} -> unknown figure {f}" for f in fl if f not in by_id]

print(f"validate_data: {len(errors)} problem(s)")
for e in errors:
    print("FAIL", e)
sys.exit(1 if errors else 0)
