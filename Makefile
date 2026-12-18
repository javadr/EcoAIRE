# Reproduce the data behind the app. Run `make` (or `make all`) for the full pipeline.
# Needs: uv (installs Python deps from pyproject.toml), pdftotext (poppler), curl, sha256sum,
#        gs (Ghostscript; paper checksums were made with 10.08.1).

PY      := uv run python
HIK     := https://v2020.hi-knowledge.org/invasion-biology
PLOS    := https://journals.plos.org/plosone/article/file?type=printable&id=10.1371/journal.pone
SHEETS  := Biotic_resistance Darwins_naturalisation Disturbance Enemy_release \
           Invasional_meltdown Island_susceptibility Limiting_similarity \
           Phenotypic_plasticity Propagule_pressure Tens_rule
XLSX    := $(SHEETS:%=data/raw/hik-excel/Hi-K_%.xlsx)
PAPERS  := data/raw/papers/beggel2016.pdf data/raw/papers/wundrow2012.pdf \
           data/raw/papers/burlakova2014.pdf
RAW     := $(XLSX) data/raw/hik-network.json $(PAPERS)

.PHONY: all help setup fetch verify hik quotes reproduce serve

all: verify hik quotes ## verify sources, rebuild data/hik_im.json, check every quote

help: ## list targets
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*## /\t/'

setup: ## create .venv with the Python dependencies
	uv sync

fetch: $(RAW) ## download any missing source file (existing files are never overwritten)

data/raw/hik-excel/%.xlsx:
	curl -fsSL -o $@ "$(HIK)/excel/$*.xlsx"

data/raw/hik-network.json:
	curl -fsSL -o $@ "$(HIK)/json/Biology_v1.json"

# Papers are downloaded as *.orig.pdf, then recompressed with Ghostscript (text unchanged)
# with fixed IDs/dates so the output is byte-identical between runs.
.INTERMEDIATE: $(PAPERS:.pdf=.orig.pdf)
data/raw/papers/%.pdf: data/raw/papers/%.orig.pdf
	gs -q -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dPDFSETTINGS=/default \
	   -dOmitID -dOmitInfoDate -dOmitXMP -sOutputFile=$@ $<

data/raw/papers/wundrow2012.orig.pdf:
	curl -fsSL -o $@ "$(PLOS).0048444"

data/raw/papers/burlakova2014.orig.pdf:
	curl -fsSL -o $@ "$(PLOS).0114926"

# bmcecol.biomedcentral.com blocks scripted downloads; Springer serves the same file.
data/raw/papers/beggel2016.orig.pdf:
	curl -fsSL -o $@ "https://link.springer.com/content/pdf/10.1186/s12898-016-0088-6.pdf"

verify: fetch ## check every source file against data/raw/SHA256SUMS
	sha256sum -c --quiet data/raw/SHA256SUMS && echo "sources OK"

hik: data/hik_im.json ## extract the Hi-K Invasional meltdown sheet

data/hik_im.json: data/raw/hik-excel/Hi-K_Invasional_meltdown.xlsx scripts/hik_extract.py
	$(PY) scripts/hik_extract.py

quotes: ## check each quote in data/studies.json is on its cited PDF page
	$(PY) scripts/check_quotes.py

reproduce: verify ## rebuild derived data from scratch and fail if it differs from the committed copy
	$(PY) scripts/hik_extract.py
	$(PY) scripts/check_quotes.py
	git diff --exit-code -- data/hik_im.json && echo "reproduced: data/hik_im.json unchanged"

serve: ## run the app locally at http://localhost:8000
	$(PY) -m http.server 8000
