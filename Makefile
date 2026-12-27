# Reproduce the data behind the app. Run `make` (or `make all`) for the full pipeline.
# Needs: python3 (>= 3.11), pdftotext (poppler), curl.
# Python: inside an active venv/conda env, its `python3` runs the steps and `make setup`
#         installs into it (`uv pip` if uv is installed, else pip). Outside one, uv's
#         project .venv is used (`uv sync` / `uv run`), or the system `python3` without uv.
# Optional: uv,
#           gs (Ghostscript 10.08.1 made the committed PDFs; without it the publisher's
#           original PDF is kept, which `make verify` also accepts).
# Override detection with e.g. `make UV= GS=` to force the plain-Python / no-gs path.

UV      := $(shell command -v uv 2>/dev/null)
GS      := $(shell command -v gs 2>/dev/null)
ACTIVE  := $(VIRTUAL_ENV)$(CONDA_PREFIX)
PY      := $(if $(ACTIVE),python3,$(if $(UV),uv run python,python3))
HIK     := https://v2020.hi-knowledge.org/invasion-biology
PLOS    := https://journals.plos.org/plosone/article/file?type=printable&id=10.1371/journal.pone
SHEETS  := Biotic_resistance Darwins_naturalisation Disturbance Enemy_release \
           Invasional_meltdown Island_susceptibility Limiting_similarity \
           Phenotypic_plasticity Propagule_pressure Tens_rule
XLSX    := $(SHEETS:%=data/raw/hik-excel/Hi-K_%.xlsx)
PAPERS  := data/raw/papers/beggel2016.pdf data/raw/papers/wundrow2012.pdf \
           data/raw/papers/burlakova2014.pdf
RAW     := $(XLSX) data/raw/hik-network.json $(PAPERS)

.PHONY: all help setup fetch verify hik quotes export figures reproduce serve test

all: verify hik validate quotes export figures ## verify sources, rebuild data/hik_im.json, check every quote, export, crop figures

help: ## list targets
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*## /\t/'

setup: ## install the Python dependencies (into the active env, else uv's .venv)
ifneq ($(and $(ACTIVE),$(UV)),)
	uv pip install -r pyproject.toml
else ifneq ($(UV),)
	uv sync
else
	python3 -c 'import tomllib; print(*tomllib.load(open("pyproject.toml", "rb"))["project"]["dependencies"], sep="\n")' \
	  | xargs python3 -m pip install
endif

fetch: $(RAW) ## download any missing source file (existing files are never overwritten)

data/raw/hik-excel/%.xlsx:
	curl -fsSL -o $@ "$(HIK)/excel/$*.xlsx"

data/raw/hik-network.json:
	curl -fsSL -o $@ "$(HIK)/json/Biology_v1.json"

# Papers are downloaded as *.orig.pdf, then recompressed with Ghostscript (text unchanged)
# with fixed IDs/dates so the output is byte-identical between runs (call it as plain
# `gs`: gs writes its own invocation name into the PDF). Without gs the
# original is kept as is (its checksum is in data/raw/SHA256SUMS.orig).
.INTERMEDIATE: $(PAPERS:.pdf=.orig.pdf)
data/raw/papers/%.pdf: data/raw/papers/%.orig.pdf
ifneq ($(GS),)
	gs -q -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dPDFSETTINGS=/default \
	   -dOmitID -dOmitInfoDate -dOmitXMP -sOutputFile=$@ $<
else
	@echo "gs not found: keeping the publisher's original $@ (not recompressed)"
	cp $< $@
endif

data/raw/papers/wundrow2012.orig.pdf:
	curl -fsSL -o $@ "$(PLOS).0048444"

data/raw/papers/burlakova2014.orig.pdf:
	curl -fsSL -o $@ "$(PLOS).0114926"

# bmcecol.biomedcentral.com blocks scripted downloads; Springer serves the same file.
data/raw/papers/beggel2016.orig.pdf:
	curl -fsSL -o $@ "https://link.springer.com/content/pdf/10.1186/s12898-016-0088-6.pdf"

verify: fetch ## check every source file against data/raw/SHA256SUMS(.orig)
	$(PY) scripts/verify_sources.py

hik: data/hik_im.json ## extract the Hi-K Invasional meltdown sheet

data/hik_im.json: data/raw/hik-excel/Hi-K_Invasional_meltdown.xlsx scripts/hik_extract.py
	$(PY) scripts/hik_extract.py

validate: ## check data/studies.json against schema/ and its cross-references
	$(PY) scripts/validate_data.py
	@if command -v node >/dev/null; then node scripts/check_lab.mjs; else echo "node not found: Lab self-check skipped"; fi
quotes: ## check each quote in data/studies.json is on its cited PDF page
	$(PY) scripts/check_quotes.py

export: ## write data/export/studies.jsonld (ORKG-style) and studies.csv from studies.json
	$(PY) scripts/export.py

figures: ## crop the figures/tables listed in data/figures.json from the PDFs into assets/figures/, and mark each quote on its page (needs poppler)
	$(PY) scripts/crop_figures.py
	$(PY) scripts/locate_quotes.py

reproduce: verify ## rebuild derived data from scratch and fail if it differs from the committed copy
	$(PY) scripts/hik_extract.py
	$(PY) scripts/validate_data.py
	@if command -v node >/dev/null; then node scripts/check_lab.mjs; else echo "node not found: Lab self-check skipped"; fi
	$(PY) scripts/check_quotes.py
	$(PY) scripts/export.py
	$(PY) scripts/crop_figures.py
	$(PY) scripts/locate_quotes.py
	@# Images and word positions can differ between poppler versions, so the crops and pages are rebuilt and self-checked but not diffed.
	git diff --exit-code -- data/hik_im.json data/export && echo "reproduced: derived data unchanged"

test: ## check the app's interactions in headless Chrome (needs uv and Google Chrome)
	uv run scripts/check_app.py

serve: ## run the app locally at http://localhost:8000
	$(PY) -m http.server 8000
