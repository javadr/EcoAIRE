"""Extract the Hi-Knowledge Invasional meltdown sheet into data/hik_im.json.

Reads data/raw/hik-excel/Hi-K_Invasional_meltdown.xlsx (sheet "Relevant papers"),
keeps every annotated row, recomputes the Hi-K evidence weight and checks it
against the value cached in the workbook.

Usage: python3 scripts/hik_extract.py
"""
import json
import math
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data/raw/hik-excel/Hi-K_Invasional_meltdown.xlsx"
OUT = ROOT / "data/hik_im.json"
HEADER_ROW = 3  # 1-based row holding the column names

TAXA = ["Plants", "Algae", "Fungi", "Crustaceans", "Insects", "Molluscs",
        "Other invertebrates", "Any invertebrates", "Fishes", "Amphibians",
        "Reptiles", "Birds", "Mammals", "Any vertebrates", "Any animals",
        "Eubacteria, Archaea, viruses"]
CONTINENTS = ["North America", "South America", "Europe", "Asia",
              "Australia/Oceania", "Africa", "Antarctica"]


def clean(v):
    return " ".join(str(v).split()) if v not in (None, "") else None


def main():
    # Formula cells (number of species, total weight) need the cached values.
    ws = openpyxl.load_workbook(SRC, read_only=True, data_only=True)["Relevant papers"]
    rows = list(ws.iter_rows(values_only=True))
    head = [clean(c) or "" for c in rows[HEADER_ROW - 1]]
    col = {name: i for i, name in enumerate(head) if name}

    records = []
    for xl_row, r in enumerate(rows[HEADER_ROW:], start=HEADER_ROW + 1):
        if not (r and r[0] and r[col["Supported/Undecided/Questioned"]]):
            continue
        get = lambda name: r[col[name]] if col.get(name) is not None and col[name] < len(r) else None
        n_species = get("Number of species")
        method_w, level_w, inter_w = (get("Method Weight"), get("Ecol. Level Weight"),
                                      get("Type of Inter. Weight"))
        weight = None
        if all(isinstance(x, (int, float)) for x in (n_species, method_w, level_w, inter_w)):
            # Sheet formula: Method W * sqrt(n species) * Interaction W * Level W
            weight = method_w * math.sqrt(n_species) * inter_w * level_w
            cached = get("TOTAL WEIGHT")
            if isinstance(cached, (int, float)):
                assert math.isclose(weight, cached, rel_tol=1e-9), (xl_row, weight, cached)
        habitat = clean(get("Terrestrial/Freshwater/Marine"))
        records.append({
            "row": xl_row,
            "authors": clean(r[0]),
            "year": get("Year"),
            "title": clean(get("Title")),
            "journal": clean(get("Journal")),
            "verdict": clean(get("Supported/Undecided/Questioned")),
            "interaction": clean(get("Type of interaction")),
            "effect": clean(get("Type of effect description")),
            "level": clean(get("Ecological Level of evidence")),
            "outcome": clean(get("Outcome of interaction")),
            "taxa": [t for t in TAXA if clean(get(t))],
            "n_species": n_species if isinstance(n_species, (int, float)) else None,
            "species": clean(get("Species name(s)")),
            "continents": [c for c in CONTINENTS if clean(get(c))],
            "habitat": habitat,
            "freshwater_only": habitat == "Freshwater",
            "evidence_type": clean(get("QuantitativeS/QuantitativeNS/Qualitative")),
            "design": clean(get("Experimental/Observational or correlational")),
            "setting": clean(get("Lab/Enclosure/Field")),
            "weight": round(weight, 3) if weight is not None else None,
        })

    # Self-check against the counts reported in docs/hypothesis-stats.md
    fw = [x for x in records if x["freshwater_only"]]
    verdicts = [x["verdict"] for x in fw]
    assert len(fw) == 46, len(fw)
    assert (verdicts.count("Supported"), verdicts.count("Undecided"),
            verdicts.count("Questioned")) == (23, 5, 18)
    chosen = {x["authors"].split()[0]: x for x in fw
              if x["authors"].split()[0] in ("Beggel", "Wundrow", "Burlakova")}
    assert {k: v["verdict"] for k, v in chosen.items()} == {
        "Beggel": "Supported", "Wundrow": "Undecided", "Burlakova": "Questioned"}

    OUT.write_text(json.dumps({
        "source": "Hi-Knowledge, Invasional meltdown hypothesis, sheet 'Relevant papers'",
        "source_file": str(SRC.relative_to(ROOT)),
        "source_url": "https://v2020.hi-knowledge.org/invasion-biology/excel/Hi-K_Invasional_meltdown.xlsx",
        "weight_formula": "Method Weight * sqrt(Number of species) * Type of Inter. Weight * Ecol. Level Weight",
        "rows": records,
    }, indent=1, ensure_ascii=False) + "\n")
    weighted = sum(x["weight"] is not None for x in records)
    print(f"{len(records)} rows ({len(fw)} freshwater-only, {weighted} with weight) -> {OUT.relative_to(ROOT)}")
    for k, v in chosen.items():
        print(f"  {k}: row {v['row']}, {v['verdict']}, weight {v['weight']}")


if __name__ == "__main__":
    main()
