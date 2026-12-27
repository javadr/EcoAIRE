# Hypothesis and paper selection

## 1. Screening the hypotheses
All 10 Hi-Knowledge sheets available on the server were screened (Evolution of increased competitive ability and Shifting defense return 404). Full counts: [`hypothesis-stats.md`](hypothesis-stats.md).

Criteria, in order:
1. enough **freshwater-only** papers (habitat annotated exactly "Freshwater") to choose from;
2. a **mixed evidence split** (Supported / Undecided / Questioned), so the three papers can disagree;
3. a **mix of designs** (experimental and observational, lab and field);
4. **open-access** full texts, so every source reference in the app can be checked by a reader.

| Hypothesis | FW-only papers | S / U / Q | Outcome |
|---|--:|---|---|
| **Invasional meltdown** | 46 | 23 / 5 / 18 | **chosen** |
| Phenotypic plasticity | 21 | 13 / 5 / 3 | evidence mostly supporting |
| Propagule pressure | 15 | 15 / 1 / 1 | almost no contrary evidence |
| Biotic resistance | 14 | 8 / 3 / 4 | strong candidate, see below |
| Enemy release | 14 | 9 / 4 / 6 | no experimental studies |
| Tens rule | 10 | 2 / 1 / 10 | mostly questioning, observational |
| Disturbance, Darwin's naturalisation, Limiting similarity, Island susceptibility | ≤ 4 | – | too few freshwater papers |

**Why not Biotic resistance?** It is balanced too, but only 4 of its freshwater papers are open access, so the paper choice would be almost forced. Invasional meltdown has the largest freshwater pool (46 papers, 13 found open access), a near-even split, and 26 experimental vs 21 observational studies.

## 2. The hypothesis
**Invasional meltdown** (Hi-K definition): *"The presence of non-native species in an ecosystem facilitates invasion by additional species, increasing their likelihood of survival or ecological impact."*
Origin: Simberloff D, Von Holle B (1999) Positive interactions of nonindigenous species: invasional meltdown? *Biological Invasions* 1: 21–32. doi:10.1023/A:1010086329619

The definition already holds two readings: facilitation of **establishment / survival** of the next invader, or amplification of the **ecological impact** of invaders. The paper choice is built around that ambiguity.

## 3. The three papers
The sheet annotates every paper with *type of interaction* (`A - B` one-way, `A = B` two-way, multi-species), *ecological level*, *outcome* and an *evidence weight*. All three papers are coded `A = B` (two invaders acting on each other), so the coded interaction type is held constant (by our reading only Wundrow et al. test both directions) and the differences lie in what is measured and what "facilitation" means.

| | Paper | Hi-K verdict | Hi-K outcome / level | Design | Hi-K weight |
|---|---|---|---|---|--:|
| A | Beggel S, Brandner J, Cerwenka AF, Geist J (2016) Synergistic impacts by an invasive amphipod and an invasive fish explain native gammarid extinction. *BMC Ecology* 16: 32. doi:10.1186/s12898-016-0088-6 | Supported | Impact / Individual | lab experiment; *Dikerogammarus villosus* + *Neogobius melanostomus*, native *Gammarus pulex*; Europe | 8.5 |
| B | Wundrow EJ, Carrillo J, Gabler CA, Horn KC, Siemann E (2012) Facilitation and competition among invasive plants: a field experiment with alligatorweed and water hyacinth. *PLoS ONE* 7: e48444. doi:10.1371/journal.pone.0048444 | Undecided | Survival-growth / abundance; Individual / Population | field removal experiment; *Alternanthera philoxeroides* × *Eichhornia crassipes*; Texas | 67.9 |
| C | Burlakova LE, Tulumello BL, Karatayev AY, Krebs RA, Schloesser DW, Paterson WL, Griffith TA, Scott MW, Crail T, Zanatta DT (2014) Competitive replacement of invasive congeners may relax impact on native species: interactions among zebra, quagga, and native unionid mussels. *PLoS ONE* 9: e114926. doi:10.1371/journal.pone.0114926 | Questioned | Abundance-density / Population | field survey, 198 sites; *Dreissena polymorpha* → *D. rostriformis bugensis*, native unionids; Great Lakes | 17.0 |

### Why these three and not others

The app shows this comparison under Method, step 2 ("Compare the 8 finalists").

**In short:** same coded interaction type, three different expert verdicts, three different designs, and both meanings of "meltdown". A and C both ask whether natives suffer more, and get opposite answers; B asks whether one invader helps the next.

| Step | Papers left | Source |
|---|--:|---|
| All entries in the sheet | 208 | Hi-K sheet |
| Freshwater only | 46 | Hi-K habitat |
| Two-way interaction (`A = B`) | 14 | Hi-K interaction type |
| Confirmed free to read | 8 | OpenAlex, checked 2026-12-23 |
| One per verdict, each with a different single design | 3 | table below |

| Paper | Verdict | Hi-K design | Hi-K outcome | Harm to natives? | Decision |
|---|---|---|---|---|---|
| **Beggel 2016** | Supported | Experimental, Lab | Impact | yes, native amphipod | **A** |
| Rosewarne 2016 | Supported | Experimental, Enclosure | Impact | yes, prey groups | closest alternative; Beggel follows one native species |
| Kobak 2016 | Supported | Experimental, Lab | Dispersal | no | only how invaders spread |
| Chucholl 2013 | Supported | Exp. & Obs., Lab & Enclosure | Resource / abundance | not coded | no single design |
| **Wundrow 2012** | Undecided | Experimental, Field | Survival-growth / abundance | no, invader success | **B**, the only undecided paper of the 14 |
| **Burlakova 2014** | Questioned | Observational, Field | Abundance | yes, native mussels | **C**, same harm question as A |
| Hasegawa 2014 | Questioned | Observational, Field | Abundance | no | only the two invaders |
| Platvoet 2009 | Questioned | Experimental, Lab & Field | Survival-growth / abundance | not coded | no single design |

"Harm to natives" is our reading of the sheet and the abstracts, not a Hi-K column; the abstracts of Chucholl and Platvoet were not retrieved. The other six two-way papers were closed (Ricciardi & Whoriskey 2004, Porter-Whitaker 2012, James 2016) or had no confirmed free copy (Mony 2007, Young 2009, Hill 2015). This side-by-side table was written after the choice, from the same criteria. The Hi-K evidence weight was not a criterion: Rosewarne (101.8) scores far above Beggel (8.5).

**Working expectation, to be confirmed during extraction (Phase 2):**
- A reads the hypothesis as **synergistic impact**: two invaders together harm a native species more than either alone.
- B reads it as **facilitated establishment and growth**, and finds facilitation in one direction but competition in the other. The abstract concludes "competition, not strong mutual facilitation (invasional meltdown), is occurring".
- C reads it as **accumulating impact over time**, and finds the opposite: one invader replaces the other and the impact on natives relaxes.

Spread: lab / field experiment / field survey; individual → population level; Europe / North America; crustaceans and fish / plants / molluscs.
