// The two SVG views: the Hi-K context chart (all sheet rows) and the Hi-K network.
import { onLeave } from "./router.js";
import { h, s } from "./dom.js";
import { paperHref } from "./parts.js";

const VERDICTS = ["Supported", "Undecided", "Questioned"];
const INTERACTIONS = ["A - B", "A = B", "Multi species interaction"];
const INTERACTION_LABEL = { "A - B": "A − B (one way)", "A = B": "A = B (two way)", "Multi species interaction": "Multi-species" };

// Deterministic jitter in [-1, 1] from the sheet row number, so dots never move between renders.
const jitter = (n) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

// ---- Hi-K context: every row of the expert sheet by evidence weight x verdict ----

export function renderContext(root, rows, studies, state, onState) {
  const ours = new Map(studies.map((st) => [st.hik_row, st]));
  const fw = state.get("fw") === "1";
  // A value the menus do not offer (a cut-off link) counts as no filter.
  const outcomes = [...new Set(rows.map((r) => firstOutcome(r.outcome)))].sort();
  const inter = INTERACTIONS.find((i) => i === state.get("int")) || "";
  const oc = outcomes.find((o) => o === state.get("oc")) || "";
  const byYear = state.get("x") === "year";
  const picked = rows.find((r) => String(r.row) === state.get("row"));
  // The outcome table keeps every outcome, so another one can be picked from it.
  const beforeOutcome = rows.filter((r) => (!fw || r.freshwater_only) && (!inter || r.interaction === inter));
  const shown = beforeOutcome.filter((r) => !oc || firstOutcome(r.outcome) === oc);
  const tableOpen = root.querySelector(".table-view")?.open; // picking a row re-renders; keep the table open
  const pick = (r) => {
    onState({ row: r ? String(r.row) : "" });
    document.getElementById("picked-row")?.scrollIntoView({ block: "nearest" });
  };

  const filters = h("div.filters", { role: "group", "aria-label": "Filter sheet rows" },
    h("label.check", {},
      h("input", { type: "checkbox", id: "f-fw", checked: fw, onchange: (e) => onState({ fw: e.target.checked ? "1" : "" }) }),
      " Freshwater-only rows"),
    h("label", {}, "Interaction ",
      h("select", { id: "f-int", onchange: (e) => onState({ int: e.target.value }) },
        h("option", { value: "" }, "All types"),
        INTERACTIONS.map((i) => h("option", { value: i, selected: i === inter }, INTERACTION_LABEL[i])))),
    h("label", {}, "Outcome ",
      h("select", { id: "f-oc", onchange: (e) => onState({ oc: e.target.value }) },
        h("option", { value: "" }, "All outcomes"),
        outcomes.map((o) => h("option", { value: o, selected: o === oc }, o)))),
    (fw || inter || oc) && h("button.linklike", { type: "button", onclick: () => { onState({ fw: "", int: "", oc: "" }); focusFirst("f-fw"); } }, "Clear filters"),
    h("div.segmented", { role: "group", "aria-label": "Horizontal axis" }, [["", "Evidence weight"], ["year", "Year"]].map(([v, text]) =>
      h("button", { type: "button", id: `x-${v || "weight"}`, "aria-pressed": String(byYear === (v === "year")), onclick: () => onState({ x: v }) }, text))),
    h("span.count", { role: "status" }, `${shown.length} of ${rows.length} rows`));

  const chartBox = h("div.chart");
  const tip = h("div.tip", { role: "status", hidden: true });
  const summary = h("p.chart-summary");
  root.replaceChildren(
    h("h2.section-title", {}, "Where do the three papers sit in the expert sheet?"),
    h("p.intro", {},
      "Every annotated row of the Hi-Knowledge invasional meltdown sheet, placed by the experts' verdict and, as you choose, their evidence weight ",
      h("span.formula", {}, "(method × √species × interaction × level)"),
      " or the year of publication. Grey dots are other studies; A, B and C are ours. Select a dot to read how the experts coded it."),
    filters, summary, chartBox, tip, picked ? rowCard(picked, ours, () => { pick(null); focusFirst(`dot-${picked.row}`, `row-${picked.row}`, "f-fw"); }) : "",
    outcomeTable(beforeOutcome, ours, oc, onState), tableView(shown, ours, pick, tableOpen));

  // Draw now, so focus and scroll find the chart at its real height; redraw when the box width changes.
  let drawnW = 0;
  const draw = () => {
    const w = chartBox.clientWidth;
    if (w && w !== drawnW) { drawnW = w; drawContext(chartBox, tip, shown, ours, picked, pick, byYear); }
  };
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe(chartBox);
  onLeave(() => ro.disconnect());
  summary.replaceChildren(...placeSentence(shown, studies));
}

function placeSentence(shown, studies) {
  const ws = shown.map((r) => r.weight).sort((a, b) => a - b);
  const out = [];
  for (const st of studies) {
    const r = shown.find((x) => x.row === st.hik_row);
    if (!r) continue;
    const below = ws.filter((w) => w < r.weight).length;
    const pct = Math.round((100 * below) / ws.length);
    out.push(h("span.place", { "data-study": st.id },
      h("b", {}, st.label), ` weight ${r.weight.toFixed(1)}, heavier than ${pct}% of the rows shown`));
  }
  return out.length ? out : [h("span", {}, "None of the three papers matches this filter.")];
}

function drawContext(box, tip, shown, ours, picked, pick, byYear) {
  const W = Math.max(300, box.clientWidth);
  const narrow = W < 560;
  const M = { l: narrow ? 84 : 104, r: 46, t: 12, b: 44 };
  const band = narrow ? 70 : 84;
  const H = M.t + band * VERDICTS.length + M.b;
  // Year limits come from the sheet's range (2001 to 2016), not the filter, so dots keep their place.
  const [x0, x1] = byYear ? [2000.4, 2016.6] : [Math.log10(2), Math.log10(1500)];
  const X = (v) => M.l + (((byYear ? v : Math.log10(v)) - x0) / (x1 - x0)) * (W - M.l - M.r);
  const Y = (v) => M.t + band * VERDICTS.indexOf(v) + band / 2;

  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group",
    "aria-label": `Dot plot of ${shown.length} sheet rows by verdict and ${byYear ? "publication year" : "evidence weight"}; the table below lists them.` });

  for (const [i, v] of VERDICTS.entries()) {
    const n = shown.filter((r) => r.verdict === v).length;
    if (i) svg.append(s("line", { x1: M.l, x2: W - M.r, y1: M.t + band * i, y2: M.t + band * i, class: "band" }));
    svg.append(s("text", { x: M.l - 12, y: Y(v) - 4, "text-anchor": "end", class: "ylab" }, v),
      s("text", { x: M.l - 12, y: Y(v) + 12, "text-anchor": "end", class: "ysub" }, `n = ${n}`));
  }
  for (const t of byYear ? [2001, 2004, 2007, 2010, 2013, 2016] : [3, 10, 30, 100, 300, 1000]) {
    svg.append(s("line", { x1: X(t), x2: X(t), y1: M.t, y2: H - M.b, class: "grid" }),
      s("text", { x: X(t), y: H - M.b + 18, "text-anchor": "middle", class: "xlab" }, String(t)));
  }
  svg.append(s("text", { x: (M.l + W - M.r) / 2, y: H - 6, "text-anchor": "middle", class: "xtitle" },
    byYear ? "Publication year (dots spread within each year)" : "Hi-K evidence weight (log scale)"));

  const show = (r, cx, cy) => {
    const st = ours.get(r.row);
    tip.replaceChildren(
      h("b", {}, st ? `${st.label} · ` : "", `${r.authors} ${r.year}`),
      h("span", {}, r.title),
      h("span.tip-meta", {}, `${r.verdict} · weight ${r.weight.toFixed(1)} · ${r.habitat} · ${r.interaction} · ${r.outcome}`));
    tip.hidden = false;
    const bw = box.offsetLeft, left = Math.min(Math.max(cx + bw - 140, 0), box.parentElement.clientWidth - 290);
    tip.style.left = `${left}px`;
    tip.style.top = `${box.offsetTop + cy + 16}px`;
  };
  const hide = () => { tip.hidden = true; };

  // Other rows first, our three on top.
  const placed = [];
  const sorted = [...shown].sort((a, b) => ours.has(a.row) - ours.has(b.row));
  for (const r of sorted) {
    const st = ours.get(r.row);
    const cx = X(byYear ? r.year + (st ? 0 : jitter(r.row + 500) * 0.35) : r.weight), cy = Y(r.verdict) + (st ? 0 : jitter(r.row) * band * 0.3);
    const g = s("g", { class: `dot${st ? " ours" : ""}${r === picked ? " picked" : ""}`, "data-study": st?.id },
      s("circle", { cx, cy, r: st ? 7 : r === picked ? 6 : 4, class: "mark" }));
    placed.push({ r, cx, cy, g });
    if (st) {
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.id = `dot-${r.row}`;
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(r); } });
      g.setAttribute("aria-label", `${st.label}, ${st.short}: ${r.verdict}, weight ${r.weight.toFixed(1)}`);
      g.addEventListener("focus", () => show(r, cx, cy));
      g.addEventListener("blur", hide);
      g.append(s("text", { x: cx, y: cy - 12, "text-anchor": "middle", class: "dot-label" }, st.label));
    }
    svg.append(g);
  }
  // Overlapping dots are hard to hit: the pointer takes the nearest dot within 40 px (Observable Plot's default reach).
  const nearest = (e) => {
    const b = svg.getBoundingClientRect();
    const x = ((e.clientX - b.left) * W) / b.width, y = ((e.clientY - b.top) * H) / b.height;
    let best = null, reach = 40;
    for (const p of placed) { const d = Math.hypot(p.cx - x, p.cy - y); if (d < reach) { reach = d; best = p; } }
    return best;
  };
  const point = (p) => {
    placed.forEach((q) => q.g.classList.toggle("near", q === p));
    svg.style.cursor = p ? "pointer" : "";
    p ? show(p.r, p.cx, p.cy) : hide();
  };
  svg.addEventListener("pointermove", (e) => point(nearest(e)));
  svg.addEventListener("pointerleave", () => point(null));
  svg.addEventListener("click", (e) => { const p = nearest(e); if (p) pick(p.r); });
  box.replaceChildren(svg);
}

// A button that removes itself hands focus to the first of these elements that is on show.
function focusFirst(...ids) {
  ids.map((id) => document.getElementById(id)).find((el) => el?.getClientRects().length)?.focus({ preventScroll: true });
}

// The expert coding of one selected row.
function rowCard(r, ours, onClose) {
  const st = ours.get(r.row);
  return h("section.definition-box.row-card", { id: "picked-row", "aria-label": "Selected sheet row", "data-study": st?.id },
    h("p.kicker", {}, `Sheet row ${r.row}`),
    h("h3", {}, `${r.authors} (${r.year})`),
    h("p", {}, `${r.title}. ${r.journal}`),
    h("p", {}, "Expert note: ", h("q", {}, r.effect)),
    h("dl.hik", {}, [["Verdict", r.verdict], ["Weight", r.weight.toFixed(1)], ["Species", r.species], ["Habitat", r.habitat],
      ["Interaction", INTERACTION_LABEL[r.interaction] || r.interaction], ["Level", r.level], ["Outcome", r.outcome], ["Design", `${r.design}, ${r.setting}`]]
      .filter(([, v]) => v).map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))),
    st && h("p", {}, h("a", { href: paperHref(st) }, `Full review of ${st.short}`)),
    h("button.linklike", { type: "button", onclick: onClose }, "Close"));
}

// Verdict counts by what each study measured. The sheet often lists several outcomes ("Resource/ Dispersal");
// a row counts under its first one, which the caption says. Counts only: no rates, no test.
const firstOutcome = (o) => o.split("/")[0].trim().replace(/^Abundance$/, "Abundance and or Density");

function outcomeTable(shown, ours, oc, onState) {
  const counts = new Map();
  for (const r of shown) {
    const o = firstOutcome(r.outcome);
    if (!counts.has(o)) counts.set(o, { total: 0, Supported: 0, Undecided: 0, Questioned: 0, ours: [] });
    const c = counts.get(o);
    c.total++; c[r.verdict]++;
    if (ours.has(r.row)) c.ours.push(ours.get(r.row));
  }
  const rows = [...counts].sort((a, b) => b[1].total - a[1].total);
  return h("section.outcome-split", { "aria-labelledby": "outcome-title" },
    h("h3", { id: "outcome-title" }, "Does the verdict depend on what was measured?"),
    h("p.intro", {}, "The same rows, counted by the outcome the experts coded. A study with several outcomes counts under its first. ",
      "These are descriptive counts with no statistical test, and the groups are small. Select an outcome to show only its rows in the chart."),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Verdict by outcome table (scrolls sideways)" },
      h("table.outcomes", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "First coded outcome"),
          VERDICTS.map((v) => h("th.num", { scope: "col" }, v)), h("th.num", { scope: "col" }, "Rows"))),
        h("tbody", {}, rows.map(([o, c]) => h("tr", { class: o === oc ? "on" : null },
          h("th", { scope: "row" }, h("button.linklike", { type: "button", id: `oc-${o.replace(/\W+/g, "-")}`, "aria-pressed": String(o === oc), onclick: () => onState({ oc: o === oc ? "" : o }) }, o), c.ours.map((st) =>
            h("span.ours-tag", { "data-study": st.id, title: st.short }, " ", h("span.monogram", { "aria-hidden": "true" }, st.label),
              h("span.visually-hidden", {}, ` (${st.short}, one of our three)`)))),
          VERDICTS.map((v) => h("td.num", {}, String(c[v]))),
          h("td.num", {}, String(c.total))))))));
}

function tableView(shown, ours, pick, open) {
  const rows = [...shown].sort((a, b) => b.weight - a.weight);
  return h("details.table-view", { open },
    h("summary", {}, `Table view (${rows.length} rows, heaviest first)`),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Sheet rows table (scrolls sideways)" },
      h("table", {},
        h("thead", {}, h("tr", {}, ["Row", "Study", "Verdict", "Weight", "Habitat", "Interaction", "Level", "Outcome"]
          .map((c) => h("th", { scope: "col" }, c)))),
        h("tbody", {}, rows.map((r) => {
          const st = ours.get(r.row);
          return h("tr", { class: st ? "ours" : null, "data-study": st?.id },
            h("td", {}, String(r.row)),
            h("td", {}, st ? h("b", {}, `${st.label} · `) : "",
              h("button.linklike", { type: "button", id: `row-${r.row}`, onclick: () => pick(r) }, `${r.authors} ${r.year}`)),
            h("td", {}, r.verdict), h("td.num", {}, r.weight.toFixed(1)),
            h("td", {}, r.habitat), h("td", {}, r.interaction), h("td", {}, r.level), h("td", {}, r.outcome));
        })))));
}

// ---- Hi-K network: all 12 hypotheses, invasional meltdown and its neighbours in focus ----

export function renderNetwork(root, net, focusId, state, onState) {
  const defs = new Map(net.descr1.map((d) => [d.id, d.descr1]));
  const links = net.links;
  const nbr = new Set(links.flatMap((l) => (l.source === focusId ? [l.target] : l.target === focusId ? [l.source] : [])));
  const selected = net.nodes.some((n) => n.id === state.get("node")) ? state.get("node") : focusId;

  // Circle layout, focus hypothesis at the top; the file's own x/y overlap (PP / TEN).
  const nodes = [focusId, ...net.nodes.map((n) => n.id).filter((id) => id !== focusId)];
  const W = 820, H = 600, cx = W / 2, cy = H / 2 + 4, R = 230;
  const pos = new Map(nodes.map((id, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / nodes.length;
    return [id, [cx + R * Math.cos(a), cy + R * Math.sin(a)]];
  }));
  const name = (id) => net.nodes.find((n) => n.id === id).name.replace(/ hypothesis$/, "");

  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "network", role: "group",
    "aria-label": `Hi-Knowledge hypothesis network; ${name(focusId)} is linked to ${[...nbr].map(name).join(", ")}. The list beside it gives the same links.` });
  for (const l of links) {
    const [a, b] = [pos.get(l.source), pos.get(l.target)];
    const on = l.source === focusId || l.target === focusId;
    svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1],
      class: on ? "edge on" : "edge", "data-ends": `${l.source} ${l.target}`, "stroke-width": l.value === 3 ? 4 : 1.5 }));
  }
  // Darken the links of one hypothesis: the one pointed at or focused, else the selected one.
  const edges = [...svg.querySelectorAll(".edge")];
  const light = (id) => edges.forEach((e) => e.classList.toggle("hot", e.dataset.ends.split(" ").includes(id)));
  light(selected);
  const linked = links.flatMap((l) => (l.source === selected ? [l.target] : l.target === selected ? [l.source] : [])).map(name);
  for (const id of nodes) {
    const [x, y] = pos.get(id);
    const role = id === focusId ? "focus" : nbr.has(id) ? "nbr" : "far";
    const right = x >= cx;
    const g = s("g", { class: `node ${role}${id === selected ? " sel" : ""}`, id: `node-${id}`, tabindex: "0", role: "button",
      onmouseenter: () => light(id), onmouseleave: () => light(selected), onfocus: () => light(id), onblur: () => light(selected),
      "aria-label": `${name(id)}: show definition`, "aria-pressed": String(id === selected),
      onclick: () => onState({ node: id }),
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onState({ node: id }); } } },
      s("circle", { cx: x, cy: y, r: role === "focus" ? 14 : 9 }),
      label(name(id), x, y, cx, cy, right));
    svg.append(g);
  }

  const nbrLinks = links.filter((l) => l.source === focusId || l.target === focusId)
    .map((l) => ({ id: l.source === focusId ? l.target : l.source, value: l.value }))
    .sort((a, b) => b.value - a.value);
  const selNode = net.nodes.find((n) => n.id === selected);

  root.replaceChildren(
    h("h2.section-title", {}, "Where the hypothesis sits in the Hi-Knowledge network"),
    h("p.intro", {}, "The twelve hypotheses of the Hi-Knowledge invasion biology network and the links the network draws between them. ",
      "Invasional meltdown and its four direct neighbours are in focus; thick lines are links of strength 3, thin ones strength 1 (as given in the network file). ",
      "Point at a hypothesis to see its links; select it to read its definition."),
    h("div.network-wrap", {},
      h("div.network-box", {}, svg),
      h("div.network-side", {},
        h("h3", {}, "Direct neighbours"),
        h("ul.nbrs", {}, nbrLinks.map((n) => h("li", {},
          h("button.linklike", { type: "button", onclick: () => onState({ node: n.id }) }, name(n.id)),
          h("span.strength", {}, ` link strength ${n.value}`)))),
        h("div.definition-box", { "aria-live": "polite" },
          h("p.kicker", {}, selected === focusId ? "Focus hypothesis" : nbr.has(selected) ? "Neighbour" : "Not directly linked"),
          h("h3", {}, selNode.name),
          h("p", {}, defs.get(selected) || "No definition in the network file."),
          h("p", {}, h("b", {}, "Linked to: "), linked.join(", ") || "none"),
          h("p.src", {}, "Source: ", h("a", { href: "data/raw/hik-network.json" }, "hik-network.json"),
            selNode.excel_filename && [" · expert sheet ", hasSheet(selNode.excel_filename)
              ? h("a", { href: `data/raw/hik-excel/${selNode.excel_filename}` }, selNode.excel_filename)
              : `${selNode.excel_filename} (not published by Hi-K)`]))),
    ));
}

// Node label, wrapped to lines of <= 18 characters so long names stay inside the drawing.
function label(text, x, y, cx, cy, right) {
  const lines = [];
  for (const w of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && (last + " " + w).length <= 18) lines[lines.length - 1] += " " + w;
    else lines.push(w);
  }
  const top = Math.abs(x - cx) < 20;
  const tx = top ? x : x + (right ? 16 : -16);
  const ty = top ? (y < cy ? y - 22 - 15 * (lines.length - 1) : y + 30) : y + 4 - 7.5 * (lines.length - 1);
  return s("text", { x: tx, y: ty, "text-anchor": top ? "middle" : right ? "start" : "end" },
    lines.map((l, i) => s("tspan", { x: tx, dy: i ? 15 : 0 }, l)));
}

const MISSING_SHEETS = new Set(["Hi-K_Evolution.xlsx", "Hi-K_Shifting_defense.xlsx"]);
const hasSheet = (f) => !MISSING_SHEETS.has(f);
