"""Export data/studies.json (+ the Hi-K rows) to reusable formats in data/export/.

  studies.jsonld  ORKG-style linked data: Paper -> Contribution -> H/O/C/E statements,
                  each statement carrying its verbatim quote and location (page, figure,
                  table). Uses schema.org terms plus a small local vocabulary (`im:`).
                  This mirrors ORKG's paper/contribution/property structure; it is not
                  an ORKG import file.
  studies.csv     one row per extracted item (every quote), for spreadsheets.

Output is deterministic, so `make reproduce` can diff it against the committed copy.
Usage: python3 scripts/export.py
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/export"
FACETS = {"H": "hypothesis", "O": "operationalization", "C": "context", "E": "evidence", "Q": "appraisal"}

CONTEXT = {
    "@vocab": "https://schema.org/",
    "im": "https://github.com/javadr/EcoAIRE/vocab#",
    "doi": "https://doi.org/",
    "about": {"@type": "@id"},
    "hasPart": {"@container": "@list"},
}


def facet_items(study):
    """Yield (facet, group, item) for every extracted item of a study, in display order."""
    for it in study["H"]:
        yield "H", None, it
    for group, its in study["O"].items():
        for it in its:
            yield "O", group, it
    for it in study["C"]:
        yield "C", None, it
    for it in study["E"]["items"]:
        yield "E", None, it
    for it in study["appraisal"]:
        yield "Q", it["aspect"], it


def pdf_link(paper, page):
    return f"data/raw/papers/{paper}.pdf#page={page}"


def statement(paper, facet, group, it):
    loc = it["loc"]
    node = {
        "@id": f"im:{it['id']}",
        "@type": "im:Statement",
        "identifier": it["id"],
        "im:facet": FACETS.get(facet, facet),
        "description": it["text"],
        "im:quote": it["quote"],
        "im:page": loc["page"],
        "im:section": loc.get("section"),
        "im:figure": loc.get("figure"),
        "im:table": loc.get("table"),
        "im:pdf": pdf_link(paper, loc["page"]),
        "url": it.get("url"),
    }
    if group:
        node["im:group"] = group
    return {k: v for k, v in node.items() if v is not None}


def jsonld(data, hik):
    hyp = data["hypothesis"]
    papers_by_id = {s["id"]: s for s in data["studies"]}
    papers = []
    for s in data["studies"]:
        row = hik[s["hik_row"]]
        papers.append({
            "@id": f"doi:{s['doi']}",
            "@type": "ScholarlyArticle",
            "identifier": s["id"],
            "name": s["title"],
            "author": s["authors"],
            "datePublished": str(s["year"]),
            "isPartOf": s["journal"],
            "license": s["license"],
            "im:contribution": {
                "@id": f"im:contribution-{s['id']}",
                "@type": "im:Contribution",
                "about": f"im:{hyp['id']}",
                "im:studySystem": s["system"],
                "im:setting": s["setting"],
                "im:verdict": s["E"]["verdict"],
                "im:verdictSummary": s["E"]["summary"],
                "im:evidenceStrength": s["E"]["strength"],
                "im:rubric": s["rubric"],
                "im:statements": [statement(s["id"], f, g, it) for f, g, it in facet_items(s)],
                "im:hikAnnotation": {
                    "im:sheetRow": row["row"], "im:verdict": row["verdict"],
                    "im:interaction": row["interaction"], "im:level": row["level"],
                    "im:outcome": row["outcome"], "im:evidenceWeight": row["weight"],
                    "im:agreement": s["hik_agreement"]["agree"],
                    "im:agreementNote": s["hik_agreement"]["note"],
                },
            },
        })
    return {
        "@context": CONTEXT,
        "@graph": [
            {
                "@id": f"im:{hyp['id']}",
                "@type": "im:Hypothesis",
                "name": hyp["name"],
                "description": hyp["definition"],
                "citation": {"@id": f"doi:{hyp['origin']['doi']}", "name": hyp["origin"]["citation"]},
                "isBasedOn": hyp["definition_source"]["url"],
                "im:readings": [{"identifier": r["id"], "name": r["label"], "description": r["text"]}
                                for r in hyp["readings"]],
                # How the papers themselves define the term; each quote is from the paper named.
                "im:statements": [{**statement(it["paper"], "definition", None, it),
                                   "isBasedOn": {"@id": f"doi:{papers_by_id[it['paper']]['doi']}"}}
                                  for it in hyp["items"]],
            },
            *papers,
            *({
                "@id": f"im:{d['id']}",
                "@type": "im:Difference",
                "name": d["title"],
                "description": d["text"],
                "im:kind": d["kind"],
                "im:facet": FACETS[d["facet"]],
                "im:evidence": [{"@id": f"im:{r}"} for r in d["refs"]],
            } for d in data["differences"]),
        ],
    }


CSV_COLS = ["item_id", "study", "study_label", "facet", "group", "text", "quote",
            "page", "section", "figure", "table", "pdf", "url", "doi"]


def csv_rows(data):
    by_id = {s["id"]: s for s in data["studies"]}
    for it in data["hypothesis"]["items"]:
        s, loc = by_id[it["paper"]], it["loc"]
        yield {
            "item_id": it["id"], "study": s["short"], "study_label": s["label"],
            "facet": "definition", "group": "", "text": it["text"], "quote": it["quote"],
            "page": loc["page"], "section": loc.get("section", ""),
            "figure": loc.get("figure", ""), "table": loc.get("table", ""),
            "pdf": pdf_link(s["id"], loc["page"]), "url": it.get("url", ""), "doi": s["doi"],
        }
    for s in data["studies"]:
        for f, g, it in facet_items(s):
            loc = it["loc"]
            yield {
                "item_id": it["id"], "study": s["short"], "study_label": s["label"],
                "facet": FACETS[f], "group": g or "", "text": it["text"], "quote": it["quote"],
                "page": loc["page"], "section": loc.get("section", ""),
                "figure": loc.get("figure", ""), "table": loc.get("table", ""),
                "pdf": pdf_link(s["id"], loc["page"]), "url": it.get("url", ""), "doi": s["doi"],
            }


def main():
    data = json.loads((ROOT / "data/studies.json").read_text())
    hik = {r["row"]: r for r in json.loads((ROOT / "data/hik_im.json").read_text())["rows"]}
    OUT.mkdir(exist_ok=True)

    doc = jsonld(data, hik)
    (OUT / "studies.jsonld").write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n")

    rows = list(csv_rows(data))
    with open(OUT / "studies.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=CSV_COLS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)

    # Self-check: every item exported once, and every difference points at an exported item.
    ids = [r["item_id"] for r in rows]
    assert len(ids) == len(set(ids)), "duplicate item ids"
    stmts = {st["identifier"] for p in doc["@graph"]
             for st in (p.get("im:contribution") or p).get("im:statements", [])}
    assert stmts == set(ids)
    refs = {e["@id"][3:] for d in doc["@graph"] if d.get("@type") == "im:Difference" for e in d["im:evidence"]}
    assert refs <= stmts, f"differences cite unknown items: {refs - stmts}"
    print(f"{len(rows)} items, {len(data['differences'])} differences -> data/export/studies.jsonld, studies.csv")


if __name__ == "__main__":
    main()
