# Live study scenes on the Briefing

Status: approved and built (2026-12-27).

## Intent

The Briefing is the first page a reviewer sees and is nearly all text. Give each of its three study
cards a small animated scene, driven by the paper's own numbers, so a reader sees *why* the verdicts
differ before reading about it.

**Goals:** something to operate on the first page; every drawn quantity comes from a cited passage.
**Non-goals:** a guided tour, new pages, changes to verdicts or to the Lab and Differences views.
**Would make it a failure:** drawing an amount the paper does not report, looping or decorative
motion, or a scene that only works with a mouse or with motion switched on.

## Approaches considered

1. **Live study scenes (picked by Javad).** Most drawing work; explains the results themselves.
2. Guided story across the existing pages. Less drawing, but several comparable apps have a tour.
3. Animate the existing arrows and verdicts only. Quickest; the Briefing stays text-heavy.

## The scenes

The scene sits in each card between the verdict and the answer. Existing text and source chips stay.
The three cards move above "Four questions to ask of any study", so they are near the top.

### A · Beggel 2016: the tank

- Switches: `Shelter | No shelter` and `Native only | With invader`.
- One dot per animal offered: 40 natives alone, or 20 natives + 20 invaders. Eaten natives fade out.
- Caption gives the exact share and the count offered. Dots are rounded to whole animals:

| | Native only (of 40) | With invader (of 20) |
|---|---|---|
| Shelter | 8.6 %, 3 dots | 27.3 %, 5 dots |
| No shelter | 37 %, 15 dots | 58.2 %, 12 dots |

- No shelter also says "difference not significant" (A-E3).
- Invaders were eaten too (Fig. 2). Their losses are not drawn, and the caption says so.
- Sources: L-A1, L-A2, A-C6, A-E3. Values are read from the existing `lab-A` chart data.

### B · Wundrow 2012: two plants

- Switch: `Arrival | Patch growth`.
- Alligatorweed and hyacinth with an arrow each way, signs as in "Who affects whom":
  arrival: slows hyacinth, no clear effect back; growth: boosts hyacinth, is suppressed in return.
- The affected plant grows or shrinks by one fixed step. Caption: "Direction only, not to scale",
  because the paper reports effect sizes (Cohen's d), not amounts that could be drawn.
- Sources: L-B1 to L-B4. Signs are read from the existing `interactions` data.

### C · Burlakova 2014: the native mussel

- Switch: `Zebra lakes | Quagga lakes`.
- One native shell per lake with its attached mussels as an area, to scale with the shell.
  Mean attached weight relative to the host (Table 1):
  zebra: St. Clair 0.64, Burt 0.65, Douglas 1.09, Paradise 0.55; quagga: Erie 0.065, Ontario 0.061.
- Means, not the medians the Lab plots: the paper's "order of magnitude" is about averages.
  The caption says "mean" and that these are different lakes, not one lake before and after.
- Needs one new extracted item quoting the "mean ± standard error" row of Table 1, p. 5.

## Motion

- Each scene plays once when it first scrolls into view, and ends on the state its card's answer
  describes (A: shelter, with invader; B: patch growth; C: quagga). Using a switch cancels it.
- Existing easing `cubic-bezier(.2, .8, .2, 1)`, 250 ms; dots leave 40 ms apart. No loops.
- With `prefers-reduced-motion`, nothing plays: the end state shows at once and switches still work.

## Accessibility

Switches are the app's segmented buttons (`aria-pressed`). The drawing is hidden from screen readers;
the caption is a status line stating the same result in words. Nothing relies on colour alone:
eaten animals leave an empty ring.

## Build

- New `js/views/scenes.js`; plain SVG and CSS, no library. Scene state is local, as in the Lab charts.
- Touches `js/views/briefing.js`, `css/style.css`, `data/studies.json` (one item, scene C values, one
  `how_to` line), the schema if it needs it, regenerated `data/export/*`, README text and
  `assets/screenshots/briefing.png`.
- Checks: browser tests for each switch's caption and dot count, the reduced-motion state, and no
  sideways scroll on a phone; then `make validate quotes export test`.

## Left to the builder

Exact shapes of the animals, plants and shells, and caption wording.
