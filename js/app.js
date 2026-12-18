// Renders data/studies.json + data/hik_im.json + data/raw/hik-network.json. No build step, no dependencies.
// URL state lives in the hash, e.g. #view=context&fw=1  or  #view=compare&item=A-E2  (old #A-E2 still works).
import { h, doiHref, pdfHref, locLabel } from "./dom.js";
import { renderContext, renderNetwork } from "./charts.js";

const FACETS = [
  ["H", "Hypothesis", "What does the study claim?"],
  ["O", "Operationalization", "How is it tested?"],
  ["C", "Context", "Which conditions matter?"],
  ["E", "Evidence", "What did it find?"],
];
const FACET_NAME = Object.fromEntries(FACETS.map(([k, n]) => [k, n]));
const O_GROUPS = {
  facilitation_measure: "How the other invader is varied",
  response: "What is measured",
  design: "Design",
};
const VERDICT = { supports: "Supports", neutral: "Neutral", contradicts: "Contradicts" };
const VERDICT_GLYPH = { supports: "▲", neutral: "●", contradicts: "▼" };
// Single-word tab labels (HIG tab-bars: "Use single words whenever possible").
const VIEWS = [
  ["compare", "Compare", "H-O-C-E side by side"],
  ["differences", "Differences", "Measurement vs meaning"],
  ["rubric", "Rubric", "Seven questions of meaning"],
  ["context", "Experts", "All 208 Hi-K sheet rows"],
  ["network", "Network", "Neighbouring hypotheses"],
];
// Tab icons: one visual language (2px strokes on a 24px grid), always beside a text label.
const ICONS = {
  compare: "M4 5h4v14H4zM10 5h4v14h-4zM16 5h4v14h-4z",
  differences: "M5 9h14M5 15h14M15 4L9 20",
  rubric: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  context: "M4 20h16M7 15h.01M10 9h.01M13 13h.01M16 6h.01M19 11h.01",
  network: "M12 5L5 18M12 5l7 13M5 18h14M12 5h.01M5 18h.01M19 18h.01",
};

const items = new Map(); // item id -> {item, paper, study}
let D; // loaded data
let lastTrigger = null;

function icon(id) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[id]);
  svg.append(path);
  return svg;
}

// ---- URL state ------------------------------------------------------------

function readState() {
  const raw = decodeURIComponent(location.hash.slice(1));
  if (items.has(raw)) return new URLSearchParams({ view: "compare", item: raw });
  const st = new URLSearchParams(raw);
  if (!VIEWS.some(([v]) => v === st.get("view"))) st.set("view", "compare");
  return st;
}

// Merge a patch into the hash state. Empty values are dropped.
function setState(patch, { push = false } = {}) {
  const st = readState();
  for (const [k, v] of Object.entries(patch)) v ? st.set(k, v) : st.delete(k);
  const hash = `#${st.toString()}`;
  if (hash === location.hash) return;
  push ? history.pushState(null, "", hash) : history.replaceState(null, "", hash);
  route();
}

// ---- Small shared pieces ------------------------------------------------------

const verdictMark = (v) => h("span.verdict-mark", { "data-verdict": v },
  h("span", { "aria-hidden": "true" }, `${VERDICT_GLYPH[v]} `), VERDICT[v]);

const monogram = (st) => h("span.monogram", { "aria-hidden": "true", "data-study": st.id }, st.label);

function chip(id, loc) {
  return h("button.chip", {
    type: "button",
    "aria-label": `Source for ${id}: ${locLabel(loc)}`,
    "aria-controls": "panel",
    onclick: (e) => { lastTrigger = e.currentTarget; setState({ item: id }); },
  }, locLabel(loc));
}

function itemEl(item, paper, study) {
  items.set(item.id, { item, paper, study });
  return h("li.item", { id: `item-${item.id}`, "data-item": item.id },
    h("span.item-text", {}, item.text), " ", chip(item.id, item.loc));
}

const itemList = (list, paper, study) => h("ul.items", {}, list.map((it) => itemEl(it, paper, study)));
const studyOf = (id) => D.studies.find((x) => x.id === id);

// ---- Source panel (side sheet on wide screens, bottom sheet on phones) ---------

function showPanel(id) {
  const entry = items.get(id);
  const panel = document.getElementById("panel");
  if (!entry) { panel.hidden = true; document.body.classList.remove("sheet-open"); return; }
  const { item, paper } = entry;
  const st = studyOf(paper);
  const loc = item.loc;
  panel.querySelector(".panel-body").replaceChildren(
    h("p.panel-study", {}, monogram(st), h("span", {}, `${st.short} · ${item.id}`)),
    h("h2", { id: "panel-title" }, item.text),
    h("blockquote.quote", {}, h("p", {}, item.quote)),
    ...figuresFor(item.id, st),
    h("dl.where", {},
      h("div", {}, h("dt", {}, "Page"), h("dd", {}, String(loc.page))),
      loc.section && h("div", {}, h("dt", {}, "Section"), h("dd", {}, loc.section)),
      loc.figure && h("div", {}, h("dt", {}, "Figure"), h("dd", {}, loc.figure)),
      loc.table && h("div", {}, h("dt", {}, "Table"), h("dd", {}, loc.table))),
    h("div.actions", {},
      h("a.button", { href: pdfHref(paper, loc.page), target: "_blank", rel: "noopener" }, `Open PDF at Page ${loc.page}`),
      item.url && h("a.button.secondary", { href: item.url, target: "_blank", rel: "noopener" },
        loc.figure ? `View ${loc.figure}` : loc.table ? `View ${loc.table}` : "View Online"),
      h("a.button.secondary", { href: doiHref(st.doi), target: "_blank", rel: "noopener" }, "Open Article"),
      copyLinkButton()),
    h("p.note", {}, "Verbatim quote, checked against this page of the PDF. Section names are ours."),
  );
  const wasHidden = panel.hidden;
  panel.hidden = false;
  document.body.classList.add("sheet-open");
  if (wasHidden) panel.querySelector(".panel-close").focus();
}

// Crops of the cited figure or table (data/figures.json), each linking to its full PDF page.
function figuresFor(id, st) {
  const ids = D.figs.items[id] || [];
  return ids.map((fid) => {
    const f = D.figs.figures.find((x) => x.id === fid);
    return h("figure.crop", {},
      h("a", { href: pdfHref(f.paper, f.page), target: "_blank", rel: "noopener" },
        h("img", { src: `assets/figures/${f.id}.png`, alt: `${f.label} of ${st.short}, with its caption, cropped from page ${f.page} of the PDF`, loading: "lazy" })),
      h("figcaption", {}, `${f.label}, page ${f.page} · ${st.short}, ${st.license}`));
  });
}

// The hash already holds the open item, so the current URL is a link to this exact quote.
function copyLinkButton() {
  const status = h("span.visually-hidden", { role: "status" });
  const btn = h("button.button.secondary", { type: "button", onclick: async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      btn.firstChild.textContent = "Link Copied";
      status.textContent = "Link to this quote copied";
    } catch {
      // No clipboard (insecure context, denied permission): show the link so it can be copied by hand.
      btn.replaceWith(h("input.copy-fallback", { value: location.href, readonly: true, "aria-label": "Link to this quote", onfocus: (e) => e.target.select() }));
    }
  } }, "Copy Link to This Quote", status);
  return btn;
}

function closePanel() {
  if (document.getElementById("panel").hidden) return;
  setState({ item: "" });
  lastTrigger?.focus();
}

// ---- Hero: the definition is the headline ------------------------------------------

// The definition with each reading's phrase marked in place (the page's signature element).
function markedDefinition(text, readings) {
  const parts = [];
  let rest = text;
  for (const r of [...readings].sort((a, b) => text.indexOf(a.phrase) - text.indexOf(b.phrase))) {
    const i = rest.indexOf(r.phrase);
    if (i < 0) continue;
    parts.push(rest.slice(0, i), h("mark.reading-mark", { "data-reading": r.id }, r.phrase));
    rest = rest.slice(i + r.phrase.length);
  }
  return [...parts, rest];
}

function renderHypothesis(hyp, studies, hik) {
  // Columns follow the sentence, so each reading sits under its own phrase.
  const readings = [...hyp.readings].sort((a, b) => hyp.definition.indexOf(a.phrase) - hyp.definition.indexOf(b.phrase));
  document.getElementById("hypothesis").append(
    h("p.eyebrow", {}, hyp.name),
    h("h1.definition", { id: "hyp-title" }, markedDefinition(hyp.definition, hyp.readings)),
    h("p.attribution", {}, "Hi-Knowledge definition (",
      h("a", { href: hyp.definition_source.url }, "source"),
      "). The idea goes back to Simberloff & Von Holle 1999 (",
      h("a", { href: doiHref(hyp.origin.doi) }, "doi"),
      "). One sentence, two meanings — and three freshwater studies that each test one of them."),
    h("div.readings", {}, readings.map((r) => {
      const who = studies.filter((st) => st.reading === r.id);
      return h("section.reading", { "data-reading": r.id, "aria-labelledby": `reading-${r.id}` },
        h("h2", { id: `reading-${r.id}` }, h("mark.reading-mark", { "data-reading": r.id }, r.label)),
        h("p", {}, r.text),
        h("ul.study-list", {}, who.map((st) => {
          const row = hik.get(st.hik_row);
          return h("li", {}, h("a.study-row", { href: `#view=compare&study=${st.id}`, "data-study": st.id },
            monogram(st),
            h("span.study-row-text", {},
              h("span.study-row-name", {}, st.short),
              h("span.study-row-meta", {}, `${st.setting} · `, verdictMark(st.E.verdict), " · ", h("span.nowrap", {}, `Hi-K: ${row.verdict}`))),
            h("span.chevron", { "aria-hidden": "true" }, "›")));
        })));
    })),
    h("details.how-defined", {},
      h("summary", {}, "How the studies define “meltdown” in their own words"),
      h("ul.items", {}, hyp.items.map((it) => itemEl(it, it.paper, null)))),
  );
}

// ---- View: Compare (H-O-C-E matrix + Hi-K row) ------------------------------------

// Column header: everything about a study, said once.
function studyHead(st, readings) {
  const reading = readings.find((r) => r.id === st.reading);
  return h("div.study-head", { "data-study": st.id },
    h("div.study-id", {}, monogram(st),
      h("div", {}, h("h3", {}, st.short), h("p.setting", {}, st.setting))),
    h("p.study-title", {}, st.title),
    h("p.study-system", {}, st.system),
    h("p.study-meta", {},
      reading && h("mark.reading-mark", { "data-reading": reading.id }, reading.label), verdictMark(st.E.verdict)),
    h("p.study-links", {},
      h("a", { href: doiHref(st.doi) }, "Article"), " · ",
      h("a", { href: `data/raw/papers/${st.id}.pdf` }, "PDF"), " · ",
      h("span", {}, st.license)));
}

const cell = (st, ...content) => h("div.cell", { "data-study": st.id }, ...content);

function renderCompare(root, studies, hik, state) {
  const focus = studies.some((s) => s.id === state.get("study")) ? state.get("study") : studies[0].id;
  // Phones show one study at a time through this segmented control; wider screens show all three.
  const switcher = h("div.study-switch", { role: "group", "aria-label": "Study shown" },
    studies.map((st) => h("button", {
      type: "button", "aria-pressed": String(st.id === focus), "data-study": st.id,
      onclick: () => setState({ study: st.id }),
    }, monogram(st), h("span", {}, st.short.split(" ")[0]))));

  const grid = h("div.grid", { "data-focus": focus },
    h("div.corner", { "aria-hidden": "true" }),
    studies.map((st) => h("div.colhead", { "data-study": st.id }, studyHead(st, D.data.hypothesis.readings))));

  for (const [key, name, question] of FACETS) {
    grid.append(h("div.rowhead", { id: `facet-${key}` },
      h("span.facet-letter", { "aria-hidden": "true" }, key),
      h("h3.facet-name", {}, name), h("span.facet-q", {}, question)));
    for (const st of studies) {
      const body = key === "O"
        ? Object.entries(O_GROUPS).map(([g, label]) => [h("h4.group", {}, label), itemList(st.O[g], st.id, st)])
        : key === "E"
          ? [h("p.summary", {}, verdictMark(st.E.verdict), h("span", {}, st.E.summary)), itemList(st.E.items, st.id, st)]
          : itemList(st[key], st.id, st);
      grid.append(cell(st, body));
    }
  }

  // Expert annotation row, joined via hik_row -> data/hik_im.json.
  grid.append(h("div.rowhead.hik-head", {},
    h("span.facet-letter", { "aria-hidden": "true" }, "K"),
    h("h3.facet-name", {}, "Hi-K experts"), h("span.facet-q", {}, "How the expert sheet codes it")));
  for (const st of studies) {
    const r = hik.get(st.hik_row);
    const pairs = [["Verdict", r.verdict], ["Interaction", r.interaction], ["Level", r.level],
      ["Outcome", r.outcome], ["Design", `${r.design}, ${r.setting}`], ["Weight", r.weight.toFixed(1)]];
    const agree = st.hik_agreement.agree;
    grid.append(cell(st,
      h("dl.hik", {}, pairs.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))),
      h("p.effect", {}, `“${r.effect}”`),
      h("p.agree", { "data-agree": agree },
        h("strong", {}, `We agree: ${agree}. `), st.hik_agreement.note),
      h("p.src", {}, `Sheet row ${r.row} · `, h("a", { href: "#view=context" }, "See all 208 rows"))));
  }

  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Compare"),
      h("p.intro", {}, "What each study claims, how it tests it, under which conditions, and what it found. Tap a page number to read the quote.")),
    switcher, grid);
}

// ---- View: Differences (measurement vs meaning) ------------------------------------

function renderDifferences(root, data, state) {
  const kind = state.get("kind") || "";
  const counts = { meaning: 0, measurement: 0 };
  data.differences.forEach((d) => counts[d.kind]++);
  const shown = data.differences.filter((d) => !kind || d.kind === kind);

  const toggle = h("div.segmented", { role: "group", "aria-label": "Kind of difference" },
    [["", "All", data.differences.length], ["meaning", "Meaning", counts.meaning], ["measurement", "Measurement", counts.measurement]]
      .map(([k, label, n]) => h("button", {
        type: "button", "aria-pressed": String(k === kind), "data-kind": k || "all",
        onclick: () => setState({ kind: k }),
      }, label, h("span.count-badge", {}, String(n)))));

  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Differences"),
      h("p.intro", {}, "Where the studies part ways, and whether it is about what they mean or only about how they measure.")),
    h("div.kind-key", {},
      h("p", { "data-kind": "meaning" }, h("b", {}, "Meaning"),
        "Different claims under the same name. Matching the methods would not make them agree."),
      h("p", { "data-kind": "measurement" }, h("b", {}, "Measurement"),
        "Possibly the same claim, measured differently: what is varied, what is recorded, at which scale.")),
    toggle,
    h("ol.diffs", {}, shown.map((d) => diffCard(d, data))),
  );
}

function diffCard(d, data) {
  const byStudy = data.studies.map((st) => [st, d.refs.filter((id) => items.get(id)?.paper === st.id)]);
  return h("li.diff", { "data-kind": d.kind, id: `diff-${d.id}` },
    h("p.diff-head", {},
      h("span.kind-tag", { "data-kind": d.kind }, d.kind === "meaning" ? "Meaning" : "Measurement"),
      h("span", {}, `${FACET_NAME[d.facet]} · ${d.id}`)),
    h("h3", {}, d.title),
    h("p.diff-text", {}, d.text),
    h("div.diff-evidence", {}, byStudy.filter(([, ids]) => ids.length).map(([st, ids]) =>
      h("div.diff-study", { "data-study": st.id },
        h("p.diff-study-name", {}, monogram(st), st.short),
        h("ul.items", {}, ids.map((id) => {
          const { item } = items.get(id);
          return h("li.item", {}, h("span.item-text", {}, item.text), " ", chip(id, item.loc));
        }))))),
    h("button.linklike.show-in-table", { type: "button",
      onclick: () => setState({ view: "compare", hl: d.refs.join(","), item: "", study: items.get(d.refs[0])?.paper || "" }, { push: true }) },
      `Show these ${d.refs.length} items in Compare`));
}

// ---- View: Rubric -----------------------------------------------------------

function renderRubric(root, data) {
  const { rubric, studies } = data;
  const draft = /draft/i.test(rubric.status || "");
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Rubric"),
      h("p.intro", {}, "Seven questions that pin down what each study takes “invasional meltdown” to mean. ",
        "The rubric is our own reading, coded from the H-O-C-E items; the expert sheet has no equivalent.")),
    draft && h("p.draft", { role: "note" }, `Status: ${rubric.status}`),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Rubric table (scrolls sideways)" },
      h("table.rubric", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Question"),
          studies.map((st) => h("th", { scope: "col", "data-study": st.id }, monogram(st), " ", st.short)))),
        h("tbody", {}, rubric.dimensions.map((dim) => h("tr", {},
          h("th", { scope: "row" }, h("span.dim-label", {}, dim.label), h("span.dim-q", {}, dim.question)),
          studies.map((st) => h("td", { "data-study": st.id }, st.rubric[dim.id] || "–"))))),
        h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, h("span.dim-label", {}, "Agrees with the Hi-K verdict?")),
          studies.map((st) => h("td", { "data-study": st.id },
            h("p.agree", { "data-agree": st.hik_agreement.agree },
              h("strong", {}, `${st.hik_agreement.agree}. `), st.hik_agreement.note)))))),
    ),
  );
}

// ---- Router ---------------------------------------------------------------------

function renderNav(current) {
  document.getElementById("views-nav").replaceChildren(h("ul", {}, VIEWS.map(([id, label, sub]) =>
    h("li", {}, h("a", { href: `#view=${id}`, "aria-current": id === current ? "page" : null, title: sub },
      icon(id), h("span.nav-label", {}, label))))));
}

let renderedView = null;
let renderedKey = null;

function route() {
  const st = readState();
  const view = st.get("view");
  // Re-render the view only when its own state changed (not when just the panel opens).
  const key = [...st].filter(([k]) => k !== "item" && k !== "hl").map((p) => p.join("=")).join("&");
  const root = document.getElementById("view");
  if (key !== renderedKey) {
    if (view !== renderedView) renderNav(view);
    if (view === "compare") renderCompare(root, D.studies, D.hik, st);
    else if (view === "differences") renderDifferences(root, D.data, st);
    else if (view === "rubric") renderRubric(root, D.data);
    else if (view === "context") renderContext(root, D.hikRows, D.studies, st, (p) => setState(p));
    else if (view === "network") renderNetwork(root, D.net, D.data.hypothesis.id, st, (p) => setState(p));
    root.setAttribute("aria-label", VIEWS.find(([v]) => v === view)[1]);
    // Switching view from the tab bar: bring the view's heading to the top, keep focus sensible.
    if (view !== renderedView && renderedView !== null) {
      root.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
    renderedView = view;
    renderedKey = key;
  }

  // Highlights requested by "Show these items in Compare".
  const hl = new Set((st.get("hl") || "").split(",").filter(Boolean));
  document.querySelectorAll(".item.hl").forEach((el) => el.classList.remove("hl"));
  hl.forEach((id) => document.getElementById(`item-${id}`)?.classList.add("hl"));
  if (hl.size && view === "compare") document.getElementById(`item-${[...hl][0]}`)?.scrollIntoView({ block: "center" });

  // Panel follows ?item=
  const item = st.get("item");
  document.querySelectorAll(".item.active").forEach((el) => el.classList.remove("active"));
  if (item) {
    // A deep link to an item of another study switches the phone view to that study.
    const paper = items.get(item)?.paper;
    if (view === "compare" && paper && st.get("study") !== paper && document.querySelector(".grid")?.dataset.focus !== paper) {
      document.querySelector(".grid")?.setAttribute("data-focus", paper);
      document.querySelectorAll(".study-switch button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.study === paper)));
    }
    const el = document.getElementById(`item-${item}`);
    el?.classList.add("active");
    if (el && !el.getBoundingClientRect().height) el.closest("details")?.setAttribute("open", "");
    if (!lastTrigger) el?.scrollIntoView({ block: "center" });
    lastTrigger ??= el?.querySelector(".chip") || null;
  }
  showPanel(item);
}

// ---- Boot -----------------------------------------------------------------

async function main() {
  const urls = ["data/studies.json", "data/hik_im.json", "data/raw/hik-network.json", "data/figures.json"];
  const [data, hikData, net, figs] = await Promise.all(urls.map((u) => fetch(u).then((r) => {
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return r.json();
  })));
  const hik = new Map(hikData.rows.map((r) => [r.row, r]));
  D = { data, studies: data.studies, hik, hikRows: hikData.rows, net, figs };

  renderHypothesis(data.hypothesis, data.studies, hik);
  // Register every study item once so deep links and the Differences view work from any view.
  data.studies.forEach((st) => [...st.H, ...Object.values(st.O).flat(), ...st.C, ...st.E.items]
    .forEach((it) => items.set(it.id, { item: it, paper: st.id, study: st })));

  document.querySelector(".panel-close").addEventListener("click", closePanel);
  // Skip link: move focus to the view without touching the hash (the hash holds the view state).
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("view").focus();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
  window.addEventListener("hashchange", route);
  // Sticky headers sit just under the sticky top bar, whatever height it has.
  const bar = document.querySelector(".topbar");
  new ResizeObserver(() => document.documentElement.style.setProperty("--bar-h", `${bar.offsetHeight}px`)).observe(bar);
  route();
}

main().catch((err) => {
  document.querySelector("main").prepend(
    h("p.error", { role: "alert" }, `Could not load the data (${err.message}). `,
      "If you opened index.html from disk, run `make serve` and visit http://localhost:8000."));
  console.error(err);
});
