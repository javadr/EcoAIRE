# Invasional meltdown, three ways

EcoAIRE screening task (TIB, Ref. 44/2026): one hypothesis from the Hi Knowledge Invasion Biology Hypothesis Network, read across three freshwater studies with the H-O-C-E framework. Every extracted claim links to its page, figure or table in the paper.

**Live app (GitHub Pages):** https://javadr.github.io/EcoAIRE/

The app is static HTML, JS and CSS with no build step and no backend.

## Screenshots

| Briefing | Compare | One paper |
|---|---|---|
| ![Briefing](assets/screenshots/briefing.png) | ![Compare](assets/screenshots/compare.png) | ![Paper review](assets/screenshots/paper.png) |

| Lab | Differences | Story, step 5 |
|---|---| --- |
| ![Lab](assets/screenshots/lab.png) | ![Differences](assets/screenshots/differences.png) | ![Story](assets/screenshots/story.png) |

## What the app shows

- **Tour** (button in the top bar): seven short notes, each beside the control it explains. Escape closes it.
- **Story** (button on the Briefing): the argument in six steps. A board with the two meanings of the hypothesis stays on screen and fills with verdicts while the picture under it changes; in step 5 the reader sets the rule and the verdicts follow. Each step has its own link.
- **Briefing**: the question in two minutes, four questions to ask of any study, one plain-language line per paper, and a glossary. Each study card has a small animated scene drawn from the paper's numbers: animals eaten in Beggel's tank, who helps whom among Wundrow's plants (direction only), and attached mussels to scale on Burlakova's native hosts. Switches change the conditions; with reduced motion, nothing plays by itself. Terms with a dotted underline anywhere in the app show their definition on hover, focus or tap.
- **Compare**: H-O-C-E rows by study columns, then a cross-study synthesis. Each phrase has a chip that opens the verbatim quote, the page of the paper with the quote highlighted, its figure or table crop, and the PDF at that page. Hide a study or show one part of the framework at a time.
- **Paper pages**: per study, the H-O-C-E items, an assessment (verdict and evidence strength), a critical appraisal (design, statistics, reporting checks, validity), the Hi-K expert coding and a rubric.
- **Differences**: ten differences, each labelled *meaning* (the studies claim different things) or *measurement* (the same claim measured differently).
- **Set your own definition** (in Differences): choose what has to increase (harm to natives, or success of another invader) and whether one-way help is enough. The app shows which studies test that definition and what they find. The choice is kept in the URL, so it can be shared.
- **All four definitions at once** (in Differences): a grid of definition by study; selecting a row sets the definition.
- **Who affects whom** (in Differences): one diagram per study with the two invaders and the natives. Switch the condition (shelter, stage of invasion, dominant invader) to see which arrows change; arrows your definition looks at are heavy, untested ones dashed, and each sign opens its source.
- **Search** (press `/`): every extracted passage, from any page. In the source panel, the arrow keys step through the passages of one paper.
- **Lab**: the key numbers behind each verdict re-plotted as dot plots (with a values table), rulers for time scale and spatial grain, a before/after view of Burlakova's Table 3, a citation map showing which page of each paper every extracted item comes from, and what counts as a replicate. Every plotted value links to its source passage; intervals and arithmetic that are ours are labelled. The charts respond: switch percent to animals, linear to log, sort, hide a group, or move a slider to see how the confidence intervals of B would shrink with more plots.
- **Rubric, Experts, Network**: seven questions on what each study means by "meltdown"; all 208 expert-sheet rows; neighbouring hypotheses. The expert chart runs by evidence weight or publication year, filters by habitat, interaction and outcome, and each dot opens its coding.
- **Method**: how the studies were chosen and read, limits, AI disclosure, references and data files.

## Code layout

`js/app.js` renders the current route and top bar; `js/store.js` loads the data and indexes items; `js/router.js` holds the URL-hash state and navigation; `js/constants.js` holds labels and routes; `js/parts.js` and `js/panel.js` are shared UI pieces (item chips, glossary tooltips, source panel); each tab is one file in `js/views/`.

## Hypothesis and studies

**Invasional meltdown**: "The presence of non-native species in an ecosystem facilitates invasion by additional species, increasing their likelihood of survival or ecological impact" (Hi-Knowledge definition; origin: Simberloff & Von Holle 1999). The sentence has two readings: facilitated establishment and amplified impact.

| | Study | Design | Reading | Our verdict |
|---|---|---|---|---|
| A | Beggel et al. 2016 | Lab predation trials | Impact | Supports (conditional) |
| B | Wundrow et al. 2012 | Field removal experiment | Establishment | Neutral (limited) |
| C | Burlakova et al. 2014 | Field survey | Impact | Contradicts (indirect) |

## References

- Simberloff D, Von Holle B (1999) Positive interactions of nonindigenous species: invasional meltdown? *Biological Invasions* 1: 21–32. doi:10.1023/A:1010086329619
- Beggel S, Brandner J, Cerwenka AF, Geist J (2016) Synergistic impacts by an invasive amphipod and an invasive fish explain native gammarid extinction. *BMC Ecology* 16: 32. doi:10.1186/s12898-016-0088-6 (CC BY 4.0)
- Wundrow EJ, Carrillo J, Gabler CA, Horn KC, Siemann E (2012) Facilitation and competition among invasive plants: a field experiment with alligatorweed and water hyacinth. *PLoS ONE* 7(10): e48444. doi:10.1371/journal.pone.0048444 (CC BY)
- Burlakova LE, Tulumello BL, Karatayev AY, et al. (2014) Competitive replacement of invasive congeners may relax impact on native species: interactions among zebra, quagga, and native unionid mussels. *PLoS ONE* 9(12): e114926. doi:10.1371/journal.pone.0114926 (CC0)
- Hi Knowledge, Invasion biology hypothesis network: https://v2020.hi-knowledge.org/invasion-biology/

## Extracted and processed material

| File | Content |
|---|---|
| `data/studies.json` | All H-O-C-E items, appraisal, synthesis and differences; the UI renders this file |
| `data/export/studies.csv`, `studies.jsonld` | One row per quote; ORKG-style linked data |
| `data/hik_im.json` | The 208 rows of the Hi-K *Invasional meltdown* sheet |
| `data/raw/` | Untouched Hi-K sheets, network JSON and the three open-access PDFs, with `SHA256SUMS` |
| `data/figures.json`, `assets/figures/` | Figure and table crops shown in the source panel |
| `data/quote_boxes.json`, `assets/pages/` | Where each quote is printed, and the 29 cited pages, for the highlighted page in the source panel (`scripts/locate_quotes.py`) |

## Methodology (one page)

1. **Hypothesis.** Chose *Invasional meltdown* from the Hi-K network and read its expert sheet (`data/raw/hik-excel/`).
2. **Studies.** Narrowed the sheet's 208 entries to 46 freshwater-only, 14 with two-way interaction and 8 confirmed free to read, then picked one per expert verdict, each with a different design (lab, field experiment, survey). Together they cover both meanings of "meltdown". The eight finalists are compared in [`docs/paper-selection.md`](docs/paper-selection.md).
3. **Extraction.** For each study, items were extracted under H, O, C and E. Each item has a paraphrase, a verbatim quote of at most 45 words, and a location (page, section, figure, table). `scripts/check_quotes.py` fails the build if any quote is absent from its cited PDF page.
4. **Appraisal.** Per study, notes on design, replication, analysis and validity, each tied to a quote. Items marked **Ours** are our own reading or recomputation (for example p-values recomputed from reported F and df, approximate confidence intervals for Cohen's d). Verdict and evidence strength are also ours; the Hi-K verdict is shown beside them with a statement of agreement.
5. **Differences.** Each difference is classified as *meaning* (the studies make different claims under one name) or *measurement* (one claim, measured differently), using the seven-question rubric.
6. **Reproducibility.** `make reproduce` re-verifies source checksums, rebuilds `hik_im.json`, re-checks every quote and regenerates the exports, failing on any difference. `make serve` runs the app at http://localhost:8000.

**Limits.** The rubric and verdicts are interpretive: they are our own reading, not the papers' or Hi-K's. Recomputed p-values assume the reported test statistics are correct. Burlakova et al. p-values were not recomputed. The PDF text layer renders some symbols wrongly ("=" as "5", "−" as "2"); quotes keep the PDF's own characters.

## AI-assisted tools

Claude Code (Anthropic) assisted with code, data extraction, the appraisal text and this README. The author reviews and takes responsibility for the content; quotes are machine-checked against the PDFs. The verdicts, rubric and appraisal are interpretive judgements, which no script can check.

## Run locally

```
make serve   # http://localhost:8000
make test    # check the interactions in headless Chrome (CHROME=/path/to/browser for another Chromium)
make         # verify sources, check quotes, export
```
