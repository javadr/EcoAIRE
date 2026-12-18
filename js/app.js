// Renders data/studies.json + data/hik_im.json + data/raw/hik-network.json. No build step, no dependencies.
// URL state lives in the hash, e.g. #view=context&fw=1  or  #view=compare&item=A-E2  (old #A-E2 still works).
import { h, doiHref, pdfHref, locLabel } from "./dom.js";
import { renderContext, renderNetwork } from "./charts.js";

const FACETS = [
  ["H", "Hypothesis", "What does the study claim?"],
  ["O", "Operationalization", "How is it tested, with which variables?"],
  ["C", "Context", "Which conditions matter?"],
  ["E", "Evidence", "Supports, contradicts or neutral?"],
];
const FACET_NAME = Object.fromEntries(FACETS.map(([k, n]) => [k, n]));
const O_GROUPS = {
  facilitation_measure: "How the other invader is varied",
  response: "What is measured",
  design: "Design",
};
const VERDICT = { supports: "Supports", neutral: "Neutral", contradicts: "Contradicts" };
// Single-word tab labels (HIG tab-bars: "Use single words whenever possible"); the sub-line shows on wide screens.
const VIEWS = [
  ["compare", "Compare", "H-O-C-E side by side"],
  ["differences", "Differences", "Measurement vs meaning"],
  ["rubric", "Rubric", "Seven questions"],
  ["context", "Experts", "All 208 Hi-K rows"],
  ["network", "Network", "Neighbouring ideas"],
];

const items = new Map(); // item id -> {item, paper, study}
let D; // loaded data
let lastTrigger = null;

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

// ---- Items and the source panel ------------------------------------------------

function itemEl(item, paper, study) {
  items.set(item.id, { item, paper, study });
  return h("li.item", { id: `item-${item.id}`, "data-item": item.id },
    h("span.item-text", {}, item.text), " ",
    h("button.chip", {
      type: "button",
      "aria-label": `Source for ${item.id}: ${locLabel(item.loc)}`,
      "aria-controls": "panel",
      onclick: (e) => { lastTrigger = e.currentTarget; setState({ item: item.id }); },
    }, locLabel(item.loc)));
}

const itemList = (list, paper, study) => h("ul.items", {}, list.map((it) => itemEl(it, paper, study)));
const studyOf = (id) => D.studies.find((x) => x.id === id);

function showPanel(id) {
  const entry = items.get(id);
  const panel = document.getElementById("panel");
  if (!entry) { panel.hidden = true; return; }
  const { item, paper } = entry;
  const st = studyOf(paper);
  const loc = item.loc;
  panel.querySelector(".panel-body").replaceChildren(
    h("p.kicker", {}, `${st.label} · ${st.short} · ${item.id}`),
    h("h2", { id: "panel-title" }, item.text),
    h("blockquote.quote", {}, h("p", {}, `“${item.quote}”`)),
    h("dl.where", {},
      h("dt", {}, "Page"), h("dd", {}, String(loc.page)),
      loc.section && [h("dt", {}, "Section"), h("dd", {}, loc.section)],
      loc.figure && [h("dt", {}, "Figure"), h("dd", {}, loc.figure)],
      loc.table && [h("dt", {}, "Table"), h("dd", {}, loc.table)]),
    h("p.actions", {},
      h("a.button", { href: pdfHref(paper, loc.page), target: "_blank", rel: "noopener" }, `Open PDF at page ${loc.page}`),
      item.url && h("a.button.ghost", { href: item.url, target: "_blank", rel: "noopener" },
        loc.figure ? `${loc.figure} online` : loc.table ? `${loc.table} online` : "Online"),
      h("a.button.ghost", { href: doiHref(st.doi), target: "_blank", rel: "noopener" }, "Article (DOI)")),
    h("p.note", {}, "The quote is verbatim and was checked against this page of the PDF. Section names are ours."),
  );
  const wasHidden = panel.hidden;
  panel.hidden = false;
  if (wasHidden) panel.querySelector(".panel-close").focus();
}

function closePanel() {
  if (document.getElementById("panel").hidden) return;
  setState({ item: "" });
  lastTrigger?.focus();
}

// ---- Static parts: hypothesis and study cards ---------------------------------

// The definition with each reading's phrase marked in place (the page's signature element).
function markedDefinition(text, readings) {
  const parts = [];
  let rest = text;
  for (const r of [...readings].sort((a, b) => text.indexOf(a.phrase) - text.indexOf(b.phrase))) {
    const i = rest.indexOf(r.phrase);
    if (i < 0) continue;
    parts.push(rest.slice(0, i), h("mark.reading-mark", { "data-reading": r.id, title: r.label }, r.phrase));
    rest = rest.slice(i + r.phrase.length);
  }
  return [...parts, rest];
}

function renderHypothesis(hyp, studies) {
  const readers = (id) => studies.filter((st) => st.reading === id).map((st) => `${st.label} (${st.short})`);
  document.getElementById("hypothesis").append(
    h("p.kicker", {}, "The hypothesis"),
    h("h2", { id: "hyp-title" }, hyp.name),
    h("blockquote.definition", {},
      h("p", {}, "“", markedDefinition(hyp.definition, hyp.readings), "”"),
      h("footer", {}, "Definition from ",
        h("a", { href: hyp.definition_source.url }, hyp.definition_source.label),
        ". Coined by ",
        h("a", { href: doiHref(hyp.origin.doi) }, hyp.origin.citation))),
    h("p.readings-intro", {}, "The definition already carries two readings, marked in its own words above. Each study picks one:"),
    h("div.readings", {}, hyp.readings.map((r) =>
      h("div.reading", { "data-reading": r.id },
        h("h3", {}, h("mark.reading-mark", { "data-reading": r.id }, r.label)),
        h("p", {}, r.text),
        h("p.who", {}, readers(r.id).length ? `Tested by ${readers(r.id).join(" and ")}` : "No study here tests this reading")))),
    h("details.how-defined", {},
      h("summary", {}, "How two of the studies define “meltdown” in their own words"),
      h("ul.items", {}, hyp.items.map((it) => itemEl(it, it.paper, null)))),
  );
}

function renderStudies(studies, hik, readings) {
  document.getElementById("studies").append(...studies.map((st) => {
    const row = hik.get(st.hik_row);
    const reading = readings.find((r) => r.id === st.reading);
    return h("article.study", { "data-study": st.id },
      h("div.study-head", {},
        h("span.monogram", { "aria-hidden": "true" }, st.label),
        h("div", {}, h("h2", {}, st.short), h("p.setting", {}, st.setting))),
      h("p.title", {}, st.title),
      h("p.system", {}, st.system),
      reading && h("p.reads", {}, "Tests ", h("mark.reading-mark", { "data-reading": reading.id }, reading.label)),
      h("p.badges", {},
        h("span.badge", { "data-verdict": st.E.verdict }, `Our reading: ${VERDICT[st.E.verdict]}`),
        h("span.badge.hik", {}, `Hi-K experts: ${row.verdict}`)),
      h("p.links", {},
        h("a", { href: doiHref(st.doi) }, `doi:${st.doi}`), " · ",
        h("a", { href: `data/raw/papers/${st.id}.pdf` }, "PDF"), " · ",
        h("span", {}, `${st.journal}, ${st.license}`)));
  }));
}

// ---- View: side by side (H-O-C-E matrix + Hi-K row) -------------------------

const cell = (st, ...content) =>
  h("div.cell", { "data-study": st.id, "data-label": `${st.label} · ${st.short}` }, ...content);

function renderCompare(root, studies, hik) {
  const grid = h("div.grid", {},
    h("div.corner", {}, "H-O-C-E"),
    studies.map((st) => h("div.colhead", { "data-study": st.id },
      h("span.monogram", { "aria-hidden": "true" }, st.label), " ", st.short)));

  for (const [key, name, question] of FACETS) {
    grid.append(h("div.rowhead", { id: `facet-${key}` },
      h("span.facet-letter", {}, key), h("span.facet-name", {}, name), h("span.facet-q", {}, question)));
    for (const st of studies) {
      const body = key === "O"
        ? Object.entries(O_GROUPS).map(([g, label]) => [h("h3.group", {}, label), itemList(st.O[g], st.id, st)])
        : key === "E"
          ? [h("p.verdict", {}, h("span.badge", { "data-verdict": st.E.verdict }, VERDICT[st.E.verdict])),
            h("p.summary", {}, st.E.summary), itemList(st.E.items, st.id, st)]
          : itemList(st[key], st.id, st);
      grid.append(cell(st, body));
    }
  }

  // Expert annotation row, joined via hik_row -> data/hik_im.json.
  grid.append(h("div.rowhead.hik-head", {},
    h("span.facet-letter", {}, "Hi-K"), h("span.facet-name", {}, "Expert annotation"),
    h("span.facet-q", {}, "How the Hi-Knowledge sheet codes this paper")));
  for (const st of studies) {
    const r = hik.get(st.hik_row);
    const pairs = [["Verdict", r.verdict], ["Interaction", r.interaction], ["Level", r.level],
      ["Outcome", r.outcome], ["Design", `${r.design}, ${r.setting}`], ["Evidence weight", r.weight.toFixed(1)]];
    grid.append(cell(st,
      h("dl.hik", {}, pairs.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
      h("p.effect", {}, `Expert note: “${r.effect}”`),
      h("p.agree", { "data-agree": st.hik_agreement.agree },
        h("strong", {}, `Do we agree? ${st.hik_agreement.agree}. `), st.hik_agreement.note),
      h("p.src", {}, `Sheet row ${r.row}, `, h("a", { href: "#view=context" }, "see it among all rows"))));
  }
  root.replaceChildren(h("h2.section-title", {}, "Side by side"), grid);
}

// ---- View: what differs (measurement vs meaning) ------------------------------

function renderDifferences(root, data, state) {
  const kind = state.get("kind") || "";
  const counts = { meaning: 0, measurement: 0 };
  data.differences.forEach((d) => counts[d.kind]++);
  const shown = data.differences.filter((d) => !kind || d.kind === kind);

  const toggle = h("div.segmented", { role: "group", "aria-label": "Show differences of kind" },
    [["", `All ${data.differences.length}`], ["meaning", `Meaning (${counts.meaning})`], ["measurement", `Measurement (${counts.measurement})`]]
      .map(([k, label]) => h("button", {
        type: "button", "aria-pressed": String(k === kind), "data-kind": k || "all",
        onclick: () => setState({ kind: k }),
      }, label)));

  root.replaceChildren(
    h("h2.section-title", {}, "What differs, and is it about measurement or meaning?"),
    h("div.kind-key", {},
      h("p", { "data-kind": "meaning" }, h("b", {}, "Meaning: "),
        "the studies test different claims under the same name. Harmonising the methods would not make them agree."),
      h("p", { "data-kind": "measurement" }, h("b", {}, "Measurement: "),
        "the studies could be testing the same claim, but measure it differently (what is varied, what is recorded, at which scale).")),
    toggle,
    h("ol.diffs", {}, shown.map((d) => diffCard(d, data))),
  );
}

function diffCard(d, data) {
  const byStudy = data.studies.map((st) => [st, d.refs.filter((id) => items.get(id)?.paper === st.id)]);
  return h("li.diff", { "data-kind": d.kind, id: `diff-${d.id}` },
    h("div.diff-head", {},
      h("span.kind-tag", { "data-kind": d.kind }, d.kind === "meaning" ? "Meaning" : "Measurement"),
      h("span.facet-tag", {}, `${d.facet} · ${FACET_NAME[d.facet]}`),
      h("span.diff-id", {}, d.id)),
    h("h3", {}, d.title),
    h("p", {}, d.text),
    h("div.diff-evidence", {}, byStudy.filter(([, ids]) => ids.length).map(([st, ids]) =>
      h("div.diff-study", { "data-study": st.id },
        h("p.diff-study-name", {}, h("span.monogram.small", { "aria-hidden": "true" }, st.label), " ", st.short),
        h("ul.items", {}, ids.map((id) => {
          const { item } = items.get(id);
          return h("li.item", {}, h("span.item-text", {}, item.text), " ",
            h("button.chip", { type: "button", "aria-label": `Source for ${id}: ${locLabel(item.loc)}`,
              onclick: (e) => { lastTrigger = e.currentTarget; setState({ item: id }); } }, locLabel(item.loc)));
        }))))),
    h("button.linklike.show-in-table", { type: "button",
      onclick: () => { setState({ view: "compare", hl: d.refs.join(","), item: "" }, { push: true }); } },
      `Show these ${d.refs.length} items in the side-by-side table`));
}

// ---- View: meaning rubric -----------------------------------------------------

function renderRubric(root, data) {
  const { rubric, studies } = data;
  const draft = /draft/i.test(rubric.status || "");
  root.replaceChildren(
    h("h2.section-title", {}, "Meaning rubric"),
    h("p.intro", {}, "Seven questions we ask of every study to pin down what it takes “invasional meltdown” to mean. ",
      "The rubric is our own reading, coded from the H-O-C-E items; the expert sheet has no equivalent."),
    draft && h("p.draft", { role: "note" }, `Status: ${rubric.status}`),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Rubric table (scrolls sideways)" },
      h("table.rubric", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Question"),
          studies.map((st) => h("th", { scope: "col", "data-study": st.id },
            h("span.monogram.small", { "aria-hidden": "true" }, st.label), " ", st.short)))),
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
    h("li", {}, h("a", { href: `#view=${id}`, "aria-current": id === current ? "page" : null },
      h("span.nav-label", {}, label), h("span.nav-sub", {}, sub))))));
}

let renderedView = null;
let renderedKey = null;

function route() {
  const st = readState();
  const view = st.get("view");
  // Re-render the view only when its own state changed (not when just the panel opens).
  const key = [...st].filter(([k]) => k !== "item").map((p) => p.join("=")).join("&");
  const root = document.getElementById("view");
  if (key !== renderedKey) {
    if (view !== renderedView) renderNav(view);
    if (view === "compare") renderCompare(root, D.studies, D.hik);
    else if (view === "differences") renderDifferences(root, D.data, st);
    else if (view === "rubric") renderRubric(root, D.data);
    else if (view === "context") renderContext(root, D.hikRows, D.studies, st, (p) => setState(p));
    else if (view === "network") renderNetwork(root, D.net, D.data.hypothesis.id, st, (p) => setState(p));
    root.setAttribute("aria-label", VIEWS.find(([v]) => v === view)[1]);
    if (view !== renderedView && renderedView !== null) root.focus({ preventScroll: true });
    renderedView = view;
    renderedKey = key;
  }

  // Highlights requested by "show in table".
  const hl = new Set((st.get("hl") || "").split(",").filter(Boolean));
  document.querySelectorAll(".item.hl").forEach((el) => el.classList.remove("hl"));
  hl.forEach((id) => document.getElementById(`item-${id}`)?.classList.add("hl"));
  if (hl.size && view === "compare") document.getElementById(`item-${[...hl][0]}`)?.scrollIntoView({ block: "center" });

  // Panel follows ?item=
  const item = st.get("item");
  document.querySelectorAll(".item.active").forEach((el) => el.classList.remove("active"));
  if (item) {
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
  const urls = ["data/studies.json", "data/hik_im.json", "data/raw/hik-network.json"];
  const [data, hikData, net] = await Promise.all(urls.map((u) => fetch(u).then((r) => {
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return r.json();
  })));
  const hik = new Map(hikData.rows.map((r) => [r.row, r]));
  D = { data, studies: data.studies, hik, hikRows: hikData.rows, net };

  renderStudies(data.studies, hik, data.hypothesis.readings);
  renderHypothesis(data.hypothesis, data.studies);
  // Register every study item once so deep links and the differences view work from any view.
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
  // Sticky table headers sit just under the sticky tab bar, whatever height it wraps to.
  const nav = document.getElementById("views-nav");
  new ResizeObserver(() => document.documentElement.style.setProperty("--nav-h", `${nav.offsetHeight}px`)).observe(nav);
  route();
}

main().catch((err) => {
  document.querySelector("main").prepend(
    h("p.error", { role: "alert" }, `Could not load the data (${err.message}). `,
      "If you opened index.html from disk, run `make serve` and visit http://localhost:8000."));
  console.error(err);
});
