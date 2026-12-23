// Self-check of the Lab arithmetic against data/studies.json. Usage: node scripts/check_lab.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chartWith, ciOfD } from "../js/views/lab.js";

const { lab } = JSON.parse(readFileSync(new URL("../data/studies.json", import.meta.url)));
const byId = (id) => lab.charts.find((c) => c.id === id);

// The slider's formula reproduces the intervals stored in the data at the reported n.
const b = byId("lab-B");
for (const r of b.rows) {
  const { lo, hi } = ciOfD(r.value, b.whatIfN.reported);
  assert.deepEqual({ lo, hi }, { lo: r.lo, hi: r.hi }, r.label);
}
// d = 0.64 needs 20 plots: its lower limit is then 0.005, which rounds to 0 but is above it.
assert.deepEqual([19, 20].map((n) => ciOfD(0.64, n).excludesZero), [false, true]);
// Percent to animals: 37% of 40, 58.2% of 20, 8.6% of 40, 27.3% of 20.
const animals = chartWith(byId("lab-A"), { counts: true }).rows.flatMap((r) => r.points.map((p) => +p.value.toFixed(2)));
assert.deepEqual(animals, [14.8, 11.64, 3.44, 5.46]);
for (const c of lab.charts.filter((x) => x.logScale)) {
  const [lo, hi] = c.logScale.domain;
  for (const p of c.rows.flatMap((r) => r.points || [r])) assert.ok(p.value > 0 && Math.log10(p.value) >= lo && Math.log10(p.value) <= hi, `${c.id}: ${p.value} is off the log axis`);
}
// With another n, the chart's own caption says so.
assert.match(chartWith(b, { n: 20 }).unit, /n = 20 .*hypothetical/);
assert.equal(chartWith(b, { n: b.whatIfN.reported }).unit, b.unit);
// Settings never change the data they start from.
const before = JSON.stringify(lab);
lab.charts.forEach((c) => chartWith(c, { sort: true, n: c.whatIfN && 20, hidden: new Set([0]) }));
assert.equal(JSON.stringify(lab), before);
console.log("check_lab: ok");
