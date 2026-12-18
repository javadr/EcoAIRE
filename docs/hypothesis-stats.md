# Hypothesis comparison (freshwater subset of Hi-K sheets)

Source: `data/raw/hik-excel/*.xlsx`, sheet "Relevant papers". FW = Habitat includes "freshwater" (so mixed-habitat rows count). Rows are study×species-set entries, so FW unique papers can be lower. Evolution and Shifting_defense have no sheet on the server (404).

| Hypothesis | All rows | FW rows | FW papers | Supp | Undec | Quest | Exp | Obs | Lab | Encl | Field | QuantS |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Biotic resistance | 170 | 20 | 19 | 8 | 4 | 8 | 8 | 12 | 4 | 3 | 14 | 20 |
| Darwin's naturalisation | 57 | 13 | 11 | 6 | 1 | 6 | 0 | 13 | 0 | 0 | 13 | 13 |
| Disturbance | 169 | 8 | 5 | 6 | 1 | 1 | 3 | 5 | 0 | 3 | 5 | 8 |
| Enemy release | 248 | 19 | 14 | 9 | 4 | 6 | 0 | 19 | 0 | 0 | 19 | n/a |
| Invasional meltdown | 208 | 47 | 47 | 24 | 5 | 18 | 26 | 21 | 18 | 7 | 29 | 42 |
| Island susceptibility | 17 | 3 | 3 | 1 | 2 | 0 | 0 | 3 | 0 | 0 | 3 | 3 |
| Limiting similarity | 38 | 5 | 4 | 3 | 0 | 2 | 3 | 2 | 0 | 1 | 4 | 5 |
| Phenotypic plasticity | 115 | 22 | 22 | 14 | 5 | 3 | 13 | 9 | 10 | 5 | 12 | 17 |
| Propagule pressure | 119 | 25 | 22 | 21 | 2 | 2 | 9 | 16 | 3 | 1 | 21 | 25 |
| Tens rule | 102 | 22 | 15 | 4 | 2 | 16 | 1 | 21 | 1 | 0 | 21 | 1 |

## Operationalization variety and open access (OpenAlex title match)

| Hypothesis | FW papers | Distinct measure pairs | OA found | Closed | Unmatched |
|---|--:|--:|--:|--:|--:|
| Biotic resistance | 19 | 5 | 4 | 9 | 6 |
| Darwin's naturalisation | 11 | 8 | 2 | 4 | 5 |
| Disturbance | 5 | 6 | 1 | 1 | 3 |
| Enemy release | 14 | 6 | 2 | 6 | 6 |
| Invasional meltdown | 47 | 46 | 11 | 13 | 23 |
| Island susceptibility | 3 | 1 | 0 | 1 | 2 |
| Limiting similarity | 4 | 4 | 1 | 1 | 2 |
| Phenotypic plasticity | 22 | 22 | 5 | 9 | 8 |
| Propagule pressure | 22 | 19 | 1 | 4 | 17 |
| Tens rule | 15 | 22 | 2 | 9 | 4 |

Caveats: OA counts are lower bounds (title search misses many; e.g. Gu 2014, Fernandez 2013 and Leprieur 2008 were found by hand for Biotic resistance). "Distinct measure pairs" are the sheet's two focal-concept columns, which are free text for some hypotheses (inflates Phenotypic plasticity, Tens rule), so compare loosely.

## Freshwater-only (habitat = "Freshwater" exactly; excludes rows also tagged terrestrial/marine)

| Hypothesis | FW incl. mixed (rows) | FW-only (rows) | FW-only papers | Mixed-habitat (rows) | FW-only Supp/Undec/Quest |
|---|--:|--:|--:|--:|---|
| Biotic resistance | 20 | 15 | 14 | 5 | 8/3/4 |
| Darwin's naturalisation | 13 | 2 | 2 | 11 | 0/1/1 |
| Disturbance | 8 | 7 | 4 | 1 | 5/1/1 |
| Enemy release | 19 | 19 | 14 | 0 | 9/4/6 |
| Invasional meltdown | 47 | 46 | 46 | 1 | 23/5/18 |
| Island susceptibility | 3 | 0 | 0 | 3 | 0/0/0 |
| Limiting similarity | 5 | 0 | 0 | 5 | 0/0/0 |
| Phenotypic plasticity | 22 | 21 | 21 | 1 | 13/5/3 |
| Propagule pressure | 25 | 17 | 15 | 8 | 15/1/1 |
| Tens rule | 22 | 13 | 10 | 9 | 2/1/10 |

Note: "FW incl. mixed (rows)" equals "FW rows" in the first table; "papers" de-duplicate rows by title+year.
