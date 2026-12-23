// Lab: the numbers behind each verdict, re-plotted as dot plots built from plain HTML, each row linked to its source.
import { h } from "../dom.js";
import { openItem } from "../router.js";
import { items, itemsOf, studyOf } from "../store.js";
import { chip, gloss, monogram, paperHref } from "../parts.js";

const num = (v, dec) => dec == null ? String(v) : v.toFixed(dec).replace("-", "−");
const fmt = (pt, dec) => pt.sd != null ? `${pt.value} ± ${pt.sd}` : num(pt.value, dec);
const interval = (pt) => pt.lo != null ? `${pt.lo} to ${pt.hi} (ours)` : pt.sd != null ? "± SD" : "none reported";
// A row is one dot, or several dots (r.points) for before/after and multi-condition rows.
const pointsOf = (r) => r.points || [r];

// What the reader's settings do to a chart. Returns a new chart; the values in the data never change.
export function chartWith(c, { counts, log, n, sort, hidden = new Set() }) {
  const out = { ...c, rows: c.rows.map((r) => ({ ...r, points: pointsOf(r) })) };
  if (counts) {
    Object.assign(out, c.counts, { dec: 1 });
    for (const r of out.rows) {
      r.points = r.points.map((p) => ({ ...p, value: (p.value * p.held) / 100, sd: (p.sd * p.held) / 100 }));
      r.display = r.points.map((p) => num(p.value, 1)).join(" → ");
    }
  }
  if (log) Object.assign(out, c.logScale, { log: true });
  if (c.whatIfN && n !== c.whatIfN.reported) {
    for (const r of out.rows) r.points = r.points.map((p) => ({ ...p, ...ciOfD(p.value, n) }));
    out.unit = `Cohen's d, with the approximate 95% CI that n = ${n} plots per group would give (hypothetical)`;
    out.note = `Hypothetical intervals: the study had ${c.whatIfN.reported} plots per group. Positive d is a benefit to the focal plant.`;
  }
  for (const r of out.rows) {
    const all = r.points.length;
    r.points = r.points.filter((p) => !hidden.has(p.group ?? 0));
    if (r.points.length < all) r.display = null;
  }
  if (sort) out.rows.sort((a, b) => (b.points[0]?.value ?? -Infinity) - (a.points[0]?.value ?? -Infinity));
  return out;
}

// Approximate 95% CI of Cohen's d with n per group (large-sample formula, as for the intervals in the data).
export function ciOfD(d, n) {
  const half = 1.96 * Math.sqrt(2 / n + (d * d) / (4 * n));
  // Whether it excludes zero is decided before rounding: at n = 20, 0.005 would round to 0.
  return { lo: +(d - half).toFixed(1), hi: +(d + half).toFixed(1), excludesZero: Math.abs(d) > half };
}

// One row per value: dots at the values and, where known, a line for the interval. Plain HTML, no SVG.
// Each dot is a button that opens the passage its value comes from.
function dotPlot(c) {
  const [lo, hi] = c.domain;
  const pos = (v) => (c.log ? Math.log10(v) : v);
  const pct = (v) => ((Math.min(Math.max(pos(v), lo), hi) - lo) / (hi - lo)) * 100;
  const seg = (a, b) => `left:${pct(a)}%;width:${pct(b) - pct(a)}%`;
  const dot = (r, p) => {
    const value = r.points.length === 1 && r.display ? r.display : fmt(p, c.dec);
    const text = [r.label, c.groups[p.group]].filter(Boolean).join(", ") + `: ${value}` + (p.lo != null ? `, 95% CI ${interval(p)}` : "");
    return h("button.dp-dot", { type: "button", "data-group": p.group ?? 0, "data-key": `${r.label}|${p.group}`, "data-def": text,
      "aria-label": `${text}. Open source`, "aria-controls": "panel", style: `left:${pct(p.value)}%`,
      onclick: (e) => openItem(r.src, e.currentTarget) });
  };
  const row = (r) => {
    const pts = r.points;
    const vals = pts.map((p) => p.value);
    return h("div.dp-row", { "data-study": r.study, "data-row": r.label },
      h("span.dp-label", {}, r.label),
      h("span.dp-track", {},
        c.zero && h("span.dp-zero", { style: `left:${pct(0)}%` }),
        c.connect && pts.length > 1 && h("span.dp-range", { style: seg(Math.min(...vals), Math.max(...vals)) }),
        !c.connect && pts.map((p) => {
          const [a, b] = p.sd != null ? [p.value - p.sd, p.value + p.sd] : p.lo != null ? [p.lo, p.hi] : [];
          return a != null && h("span.dp-range", { style: seg(a, b) });
        }),
        pts.map((p) => dot(r, p))),
      h("span.dp-val", {}, c.hideVals ? "" : r.display || pts.map((p) => fmt(p, c.dec)).join(" · ")));
  };
  const ticks = c.ticks.map((t) => (typeof t === "object" ? t : { v: t, label: String(t) }));
  return h("div.dp", { role: "group", "aria-label": `${c.title} The values are also in the table below.` },
    c.rows.map(row),
    h("div.dp-row.dp-axis", { "aria-hidden": "true" }, h("span"),
      h("span.dp-track", {}, ticks.map((t) => h("span.dp-tick", { style: `left:${pct(t.v)}%` }, t.label))), h("span")));
}

function chart(c) {
  const st = c.paper && studyOf(c.paper);
  const view = { counts: false, log: false, sort: false, n: c.whatIfN?.reported, hidden: new Set() };
  const box = h("div");
  const unit = h("p.unit");
  const note = h("p.note");
  const draw = () => {
    const shown = chartWith(c, view);
    const before = new Map([...box.querySelectorAll(".dp-dot")].map((d) => [d.dataset.key, d.style.left]));
    box.replaceChildren(dotPlot(shown));
    // Start each dot where it was, so the CSS transition shows how the change of unit or scale moves it.
    const moved = [...box.querySelectorAll(".dp-dot")].filter((d) => before.has(d.dataset.key)).map((d) => [d, d.style.left]);
    moved.forEach(([d]) => { d.style.left = before.get(d.dataset.key); });
    box.offsetWidth; // force layout, or the browser skips straight to the end position
    moved.forEach(([d, left]) => { d.style.left = left; });
    unit.replaceChildren(shown.unit + (view.log ? ", log scale" : ""));
    note.replaceChildren(...[gloss(shown.note), view.counts && [" ", chip(c.counts.src, items.get(c.counts.src).item.loc)]].flat().filter(Boolean));
  };
  // Two-way switch: [label when off, label when on].
  const either = (key, name, labels) => {
    const buttons = labels.map((label, i) => h("button", { type: "button", "aria-pressed": String(!i), onclick: () => {
      view[key] = !!i;
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
      draw();
    } }, label));
    return h("div.segmented", { role: "group", "aria-label": name }, buttons);
  };
  const controls = [
    c.counts && either("counts", "Unit", ["Percent", "Animals"]),
    c.logScale && either("log", "Scale", ["Linear", "Log"]),
    c.rows.length > 4 && either("sort", "Row order", ["Paper order", "By value"]),
  ].filter(Boolean);
  const legend = c.groups.map((g, i) => h("li", {}, h("button.legend-btn", { type: "button", "aria-pressed": "true", onclick: (e) => {
    view.hidden.has(i) ? view.hidden.delete(i) : view.hidden.add(i);
    e.currentTarget.setAttribute("aria-pressed", String(!view.hidden.has(i)));
    draw();
  } }, h("span.dp-dot.legend-dot", { "data-group": i }), g)));
  draw();

  return h("section.lab-chart", { "data-study": st?.id, "aria-labelledby": `${c.id}-t` },
    st ? h("p.brief-study", {}, monogram(st), h("a", { href: paperHref(st) }, st.short)) : h("p.brief-study", {}, h("b", {}, "All three studies")),
    h("h3", { id: `${c.id}-t` }, c.title),
    unit,
    controls.length > 0 && h("div.lab-controls", {}, controls),
    legend.length > 0 && h("ul.legend", { "aria-label": "Show or hide a group" }, legend),
    box,
    c.whatIfN && whatIf(c, (n) => { view.n = n; draw(); }),
    h("details", {}, h("summary", {}, "Values and sources"),
      h("table.lab-table", {},
        h("thead", {}, h("tr", {}, ["Row", "Value", "Interval", "Source"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, c.rows.flatMap((r) => pointsOf(r).map((p) => h("tr", {},
          h("th", { scope: "row" }, p === r ? r.label : `${r.label}, ${p.label || c.groups[p.group]}`),
          h("td", {}, p === r && r.display ? r.display : fmt(p, c.dec)),
          h("td", {}, interval(p)),
          h("td", {}, chip(r.src, items.get(r.src).item.loc)))))))),
    note);
}

// Slider: how the intervals would shrink with more plots, if the reported d stayed the same.
function whatIf(c, onChange) {
  const { reported, max } = c.whatIfN;
  const out = h("output.whatif-out", { for: `${c.id}-n` });
  const say = (n) => {
    const clear = c.rows.filter((r) => ciOfD(r.value, n).excludesZero).length;
    const plots = n === reported ? `${n} plots per group, as in the study` : `${n} plots per group, hypothetical`;
    input.setAttribute("aria-valuetext", plots);
    out.textContent = `${plots}: ${clear} of ${c.rows.length} intervals exclude zero.`;
  };
  const input = h("input", { type: "range", id: `${c.id}-n`, min: reported, max, step: 1, value: reported,
    oninput: () => { say(+input.value); onChange(+input.value); } });
  say(reported);
  return h("div.whatif", {},
    h("label", { for: `${c.id}-n` }, "What if there had been more plots?"), input, out,
    h("p.note", {}, "Assumes the reported d would not change. Small samples tend to overstate large effects, so it probably would."));
}

// Pointing at or focusing a row marks the rows with the same label in every chart (same lake, same study).
function linkRows(grid) {
  const mark = (e) => {
    const label = e.target.closest(".dp-row")?.dataset.row;
    grid.querySelectorAll("[data-row]").forEach((r) => r.classList.toggle("linked", r.dataset.row === label));
  };
  grid.addEventListener("mouseover", mark);
  grid.addEventListener("focusin", mark);
  grid.addEventListener("mouseleave", mark);
  return grid;
}

// Where each study's extracted items come from: one cell per PDF page, one button per item.
function citationMap(studies, note) {
  const FACET = { H: "Hypothesis", O: "Operationalization", C: "Context", E: "Evidence", Q: "Appraisal" };
  const strip = (st) => {
    const all = itemsOf(st);
    const pages = Array.from({ length: st.pdf_pages }, (_, i) => i + 1);
    return h("div.cmap", { "data-study": st.id },
      h("p.brief-study", {}, monogram(st), h("a", { href: paperHref(st) }, st.short), h("small", {}, `${all.length} items, ${st.pdf_pages} pages`)),
      h("ol.cmap-pages", { style: `--n:${st.pdf_pages}` }, pages.map((pg) => h("li", {},
        h("span.cmap-page", {}, String(pg)),
        all.filter((it) => it.loc.page === pg).map((it) => {
          const f = it.id.split("-")[1][0];
          return h("button.cmap-item", { type: "button", "aria-controls": "panel", "data-facet": f, title: `${it.id} · ${FACET[f]} · ${it.loc.section}`,
            "aria-label": `${FACET[f]} item ${it.id}, page ${pg}`, onclick: (e) => openItem(it.id, e.currentTarget) }, f);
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
    linkRows(h("div.lab-grid", {}, lab.charts.map(chart))),
    citationMap(studies, lab.map_note),
    h("section", { "aria-labelledby": "design-t" },
      h("h3.sub-title", { id: "design-t" }, "What counts as a replicate"),
      h("p.intro", {}, "The same headline can rest on very different amounts of independent information."),
      designTable(lab.design_rows, studies)));
}
