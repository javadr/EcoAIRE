// Lab: the numbers behind each verdict, re-plotted as dot plots built from plain HTML, each row linked to its source.
import { h } from "../dom.js";
import { items, setState, studyOf, ui } from "../core.js";
import { chip, gloss, monogram, paperHref } from "../parts.js";

const num = (v, dec) => dec == null ? String(v) : v.toFixed(dec).replace("-", "−");
const fmt = (pt, dec) => pt.sd != null ? `${pt.value} ± ${pt.sd}` : num(pt.value, dec);
const interval = (pt) => pt.lo != null ? `${pt.lo} to ${pt.hi} (ours)` : pt.sd != null ? "± SD" : "none reported";
// A row is one dot, or several dots (r.points) for before/after and multi-condition rows.
const pointsOf = (r) => r.points || [r];

// One row per value: dots at the values and, where known, a line for the interval. Plain HTML, no SVG.
function dotPlot(c) {
  const [lo, hi] = c.domain;
  const pos = (v) => (c.log ? Math.log10(v) : v);
  const pct = (v) => ((Math.min(Math.max(pos(v), lo), hi) - lo) / (hi - lo)) * 100;
  const seg = (a, b) => `left:${pct(a)}%;width:${pct(b) - pct(a)}%`;
  const row = (r) => {
    const pts = pointsOf(r);
    const vals = pts.map((p) => p.value);
    return h("div.dp-row", { "data-study": r.study },
      h("span.dp-label", {}, r.label),
      h("span.dp-track", {},
        c.zero && h("span.dp-zero", { style: `left:${pct(0)}%` }),
        c.connect && h("span.dp-range", { style: seg(Math.min(...vals), Math.max(...vals)) }),
        !c.connect && pts.map((p) => {
          const [a, b] = p.sd != null ? [p.value - p.sd, p.value + p.sd] : p.lo != null ? [p.lo, p.hi] : [];
          return a != null && h("span.dp-range", { style: seg(a, b) });
        }),
        pts.map((p) => h("span.dp-dot", { "data-group": p.group ?? 0, style: `left:${pct(p.value)}%` }))),
      h("span.dp-val", {}, c.hideVals ? "" : r.display || pts.map((p) => fmt(p, c.dec)).join(" · ")));
  };
  const ticks = c.ticks.map((t) => (typeof t === "object" ? t : { v: t, label: String(t) }));
  return h("div.dp", { role: "img", "aria-label": `${c.title}. The values are in the table below.` },
    c.rows.map(row),
    h("div.dp-row.dp-axis", { "aria-hidden": "true" }, h("span"),
      h("span.dp-track", {}, ticks.map((t) => h("span.dp-tick", { style: `left:${pct(t.v)}%` }, t.label))), h("span")));
}

function chart(c) {
  const st = c.paper && studyOf(c.paper);
  return h("section.lab-chart", { "data-study": st?.id, "aria-labelledby": `${c.id}-t` },
    st ? h("p.brief-study", {}, monogram(st), h("a", { href: paperHref(st) }, st.short)) : h("p.brief-study", {}, h("b", {}, "All three studies")),
    h("h3", { id: `${c.id}-t` }, c.title),
    h("p.unit", {}, c.unit),
    c.groups.length > 0 && h("ul.legend", {}, c.groups.map((g, i) => h("li", {}, h("span.dp-dot.legend-dot", { "data-group": i }), g))),
    dotPlot(c),
    h("details", {}, h("summary", {}, "Values and sources"),
      h("table.lab-table", {},
        h("thead", {}, h("tr", {}, ["Row", "Value", "Interval", "Source"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, c.rows.flatMap((r) => pointsOf(r).map((p) => h("tr", {},
          h("th", { scope: "row" }, p === r ? r.label : `${r.label}, ${p.label || c.groups[p.group]}`),
          h("td", {}, p === r && r.display ? r.display : fmt(p, c.dec)),
          h("td", {}, interval(p)),
          h("td", {}, chip(r.src, items.get(r.src).item.loc)))))))),
    h("p.note", {}, gloss(c.note)));
}

// Where each study's extracted items come from: one cell per PDF page, one button per item.
function citationMap(studies, note) {
  const FACET = { H: "Hypothesis", O: "Operationalization", C: "Context", E: "Evidence", Q: "Appraisal" };
  const strip = (st) => {
    const all = [...st.H, ...Object.values(st.O).flat(), ...st.C, ...st.E.items, ...st.appraisal];
    const pages = Array.from({ length: st.pdf_pages }, (_, i) => i + 1);
    return h("div.cmap", { "data-study": st.id },
      h("p.brief-study", {}, monogram(st), h("a", { href: paperHref(st) }, st.short), h("small", {}, `${all.length} items, ${st.pdf_pages} pages`)),
      h("ol.cmap-pages", { style: `--n:${st.pdf_pages}` }, pages.map((pg) => h("li", {},
        h("span.cmap-page", {}, String(pg)),
        all.filter((it) => it.loc.page === pg).map((it) => {
          const f = it.id.split("-")[1][0];
          return h("button.cmap-item", { type: "button", "aria-controls": "panel", "data-facet": f, title: `${it.id} · ${FACET[f]} · ${it.loc.section}`,
            "aria-label": `${FACET[f]} item ${it.id}, page ${pg}`, onclick: (e) => { ui.lastTrigger = e.currentTarget; setState({ item: it.id }); } }, f);
        })))));
  };
  return h("section", { "aria-labelledby": "cmap-t" },
    h("h3.sub-title", { id: "cmap-t" }, "Where each claim comes from"),
    h("p.intro", {}, note), studies.map(strip));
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
    citationMap(studies, lab.map_note),
    h("section", { "aria-labelledby": "design-t" },
      h("h3.sub-title", { id: "design-t" }, "What counts as a replicate"),
      h("p.intro", {}, "The same headline can rest on very different amounts of independent information."),
      designTable(lab.design_rows, studies)));
}
