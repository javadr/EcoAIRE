// Lab: the numbers behind each verdict, re-plotted as dot plots built from plain HTML, each row linked to its source.
import { h } from "../dom.js";
import { items, studyOf } from "../core.js";
import { chip, gloss, monogram, paperHref } from "../parts.js";

const num = (v, dec) => dec == null ? String(v) : v.toFixed(dec).replace("-", "−");
const fmt = (r, dec) => r.sd != null ? `${r.value} ± ${r.sd}` : num(r.value, dec);
const interval = (r) => r.lo != null ? `${r.lo} to ${r.hi} (ours)` : r.sd != null ? "± SD" : "none reported";

// One row per value: a dot at the value and, where known, a line for its interval.
function dotPlot(c) {
  const [lo, hi] = c.domain;
  const pct = (v) => ((Math.min(Math.max(v, lo), hi) - lo) / (hi - lo)) * 100;
  const span = (r) => r.sd != null ? [r.value - r.sd, r.value + r.sd] : r.lo != null ? [r.lo, r.hi] : null;
  const row = (r) => {
    const [a, b] = span(r) || [];
    return h("div.dp-row", { "data-group": r.group },
      h("span.dp-label", {}, r.label),
      h("span.dp-track", {},
        c.zero && h("span.dp-zero", { style: `left:${pct(0)}%` }),
        a != null && h("span.dp-range", { style: `left:${pct(a)}%;width:${pct(b) - pct(a)}%` }),
        h("span.dp-dot", { style: `left:${pct(r.value)}%` })),
      h("span.dp-val", {}, fmt(r, c.dec)));
  };
  return h("div.dp", { role: "img", "aria-label": `${c.title}. The values are in the table below.` },
    c.rows.map(row),
    h("div.dp-row.dp-axis", { "aria-hidden": "true" }, h("span"),
      h("span.dp-track", {}, c.ticks.map((t) => h("span.dp-tick", { style: `left:${pct(t)}%` }, String(t)))), h("span")));
}

function chart(c) {
  const st = studyOf(c.paper);
  return h("section.lab-chart", { "data-study": st.id, "aria-labelledby": `${c.id}-t` },
    h("p.brief-study", {}, monogram(st), h("a", { href: paperHref(st) }, st.short)),
    h("h3", { id: `${c.id}-t` }, c.title),
    h("p.unit", {}, c.unit),
    h("ul.legend", {}, c.groups.map((g, i) => h("li", { "data-group": i }, h("span.dp-dot.legend-dot"), g))),
    dotPlot(c),
    h("details", {}, h("summary", {}, "Values and sources"),
      h("table.lab-table", {},
        h("thead", {}, h("tr", {}, ["Row", "Value", "Interval", "Source"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, c.rows.map((r) => h("tr", {},
          h("th", { scope: "row" }, r.label), h("td", {}, fmt(r, c.dec)), h("td", {}, interval(r)),
          h("td", {}, chip(r.src, items.get(r.src).item.loc))))))),
    h("p.note", {}, gloss(c.note)));
}

function designTable(rows, studies) {
  return h("div.glance-wrap", {}, h("table.glance", {},
    h("caption.visually-hidden", {}, "Unit of replication, sample and main test of each study"),
    h("thead", {}, h("tr", {}, h("td"), studies.map((st) =>
      h("th", { scope: "col", "data-study": st.id }, h("span.glance-study", {}, monogram(st), h("span", {}, h("b", {}, st.short))))))),
    h("tbody", {}, rows.map((r) => h("tr", {}, h("th", { scope: "row" }, h("span.dim-label", {}, r.label)),
      studies.map((st) => { const c = r.cells[st.id];
        return h("td", { "data-study": st.id }, c.text, " ", chip(c.ref, items.get(c.ref).item.loc)); }))))));
}

export function renderLab(root, data) {
  const { lab, studies } = data;
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Lab"),
      h("p.intro", {}, lab.intro)),
    h("div.lab-grid", {}, lab.charts.map(chart)),
    h("section", { "aria-labelledby": "design-t" },
      h("h3.sub-title", { id: "design-t" }, "What counts as a replicate"),
      h("p.intro", {}, "The same headline can rest on very different amounts of independent information."),
      designTable(lab.design_rows, studies)));
}
