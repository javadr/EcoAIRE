// Renders data/studies.json + data/hik_im.json. No build step, no dependencies.

const FACETS = [
  ["H", "Hypothesis", "What does the study claim?"],
  ["O", "Operationalization", "How is it tested, with which variables?"],
  ["C", "Context", "Which conditions matter?"],
  ["E", "Evidence", "Supports, contradicts or neutral?"],
];
const O_GROUPS = {
  facilitation_measure: "How the other invader is varied",
  response: "What is measured",
  design: "Design",
};
const VERDICT = { supports: "Supports", neutral: "Neutral", contradicts: "Contradicts" };

const items = new Map(); // item id -> {item, paper, study}
let lastTrigger = null;

// Tiny DOM helper: h("p.cls", {attr}, child, ...). Strings become text nodes (never HTML).
function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

const pdfHref = (paper, page) => `data/raw/papers/${paper}.pdf#page=${page}`;
const doiHref = (doi) => `https://doi.org/${doi}`;

function locLabel(loc) {
  return [`p. ${loc.page}`, loc.figure, loc.table].filter(Boolean).join(" · ");
}

// One extracted statement: paraphrase + a source chip that opens the panel.
function itemEl(item, paper, study) {
  items.set(item.id, { item, paper, study });
  return h("li.item", { id: `item-${item.id}` },
    h("span.item-text", {}, item.text), " ",
    h("button.chip", {
      type: "button",
      "aria-label": `Source for ${item.id}: ${locLabel(item.loc)}`,
      "aria-controls": "panel",
      onclick: (e) => openPanel(item.id, e.currentTarget),
    }, locLabel(item.loc)));
}

const itemList = (list, paper, study) =>
  h("ul.items", {}, list.map((it) => itemEl(it, paper, study)));

function renderHypothesis(hyp) {
  const sec = document.getElementById("hypothesis");
  sec.append(
    h("p.kicker", {}, "The hypothesis"),
    h("h2", { id: "hyp-title" }, hyp.name),
    h("blockquote.definition", {},
      h("p", {}, `“${hyp.definition}”`),
      h("footer", {}, "Definition from ",
        h("a", { href: hyp.definition_source.url }, hyp.definition_source.label),
        ". Coined by ",
        h("a", { href: doiHref(hyp.origin.doi) }, hyp.origin.citation))),
    h("p.readings-intro", {}, "The definition already carries two readings. The studies below each pick one:"),
    h("div.readings", {}, hyp.readings.map((r) =>
      h("div.reading", { "data-reading": r.id },
        h("h3", {}, r.label), h("p", {}, r.text)))),
    h("details.how-defined", {},
      h("summary", {}, "How two of the studies define “meltdown” in their own words"),
      h("ul.items", {}, hyp.items.map((it) => itemEl(it, it.paper, null)))),
  );
}

function renderStudies(studies, hik) {
  const sec = document.getElementById("studies");
  for (const s of studies) {
    const row = hik.get(s.hik_row);
    sec.append(h("article.study", { "data-study": s.id },
      h("div.study-head", {},
        h("span.monogram", { "aria-hidden": "true" }, s.label),
        h("div", {},
          h("h2", {}, s.short),
          h("p.setting", {}, s.setting))),
      h("p.title", {}, s.title),
      h("p.system", {}, s.system),
      h("p.badges", {},
        h("span.badge", { "data-verdict": s.E.verdict }, `Our reading: ${VERDICT[s.E.verdict]}`),
        h("span.badge.hik", {}, `Hi-K experts: ${row.verdict}`)),
      h("p.links", {},
        h("a", { href: doiHref(s.doi) }, `doi:${s.doi}`), " · ",
        h("a", { href: `data/raw/papers/${s.id}.pdf` }, "PDF"), " · ",
        h("span", {}, `${s.journal}, ${s.license}`)),
    ));
  }
}

function cell(study, ...content) {
  return h("div.cell", { "data-study": study.id, "data-label": `${study.label} · ${study.short}` }, ...content);
}

function renderMatrix(studies, hik) {
  const sec = document.getElementById("matrix");
  const grid = h("div.grid", {});

  grid.append(h("div.corner", {}, "H-O-C-E"),
    ...studies.map((s) => h("div.colhead", { "data-study": s.id },
      h("span.monogram", { "aria-hidden": "true" }, s.label), " ", s.short)));

  for (const [key, name, question] of FACETS) {
    grid.append(h("div.rowhead", { id: `facet-${key}` },
      h("span.facet-letter", {}, key), h("span.facet-name", {}, name), h("span.facet-q", {}, question)));
    for (const s of studies) {
      let body;
      if (key === "O") {
        body = Object.entries(O_GROUPS).map(([g, label]) => [
          h("h4.group", {}, label), itemList(s.O[g], s.id, s)]);
      } else if (key === "E") {
        body = [
          h("p.verdict", {}, h("span.badge", { "data-verdict": s.E.verdict }, VERDICT[s.E.verdict])),
          h("p.summary", {}, s.E.summary),
          itemList(s.E.items, s.id, s)];
      } else {
        body = itemList(s[key], s.id, s);
      }
      grid.append(cell(s, body));
    }
  }

  // Expert annotation row, joined via hik_row -> data/hik_im.json.
  grid.append(h("div.rowhead.hik-head", {},
    h("span.facet-letter", {}, "Hi-K"), h("span.facet-name", {}, "Expert annotation"),
    h("span.facet-q", {}, "How the Hi-Knowledge sheet codes this paper")));
  for (const s of studies) {
    const r = hik.get(s.hik_row);
    const pairs = [["Verdict", r.verdict], ["Interaction", r.interaction], ["Level", r.level],
      ["Outcome", r.outcome], ["Design", `${r.design}, ${r.setting}`], ["Evidence weight", r.weight.toFixed(1)]];
    grid.append(cell(s,
      h("dl.hik", {}, pairs.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
      h("p.effect", {}, `Expert note: “${r.effect}”`),
      h("p.agree", { "data-agree": s.hik_agreement.agree },
        h("strong", {}, `Do we agree? ${s.hik_agreement.agree}. `), s.hik_agreement.note),
      h("p.src", {}, `Sheet row ${r.row}, `, h("a", { href: "data/hik_im.json" }, "hik_im.json"))));
  }
  sec.append(h("h2.section-title", {}, "Side by side"), grid);
}

// ---- Source panel ---------------------------------------------------------

function openPanel(id, trigger) {
  const entry = items.get(id);
  if (!entry) return;
  const { item, paper, study } = entry;
  const s = study || window.__studies.find((x) => x.id === paper);
  const panel = document.getElementById("panel");
  const body = panel.querySelector(".panel-body");
  const loc = item.loc;
  body.replaceChildren(
    h("p.kicker", {}, `${s.label} · ${s.short} · ${item.id}`),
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
      h("a.button.ghost", { href: doiHref(s.doi), target: "_blank", rel: "noopener" }, "Article (DOI)")),
    h("p.note", {}, "The quote is verbatim and was checked against this page of the PDF. Section names are ours."),
  );
  document.querySelectorAll(".item.active").forEach((el) => el.classList.remove("active"));
  document.getElementById(`item-${id}`)?.classList.add("active");
  panel.hidden = false;
  lastTrigger = trigger || null;
  panel.querySelector(".panel-close").focus();
  if (location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
}

function closePanel() {
  const panel = document.getElementById("panel");
  if (panel.hidden) return;
  panel.hidden = true;
  document.querySelectorAll(".item.active").forEach((el) => el.classList.remove("active"));
  history.replaceState(null, "", location.pathname + location.search);
  lastTrigger?.focus();
}

function openFromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!items.has(id)) return;
  const el = document.getElementById(`item-${id}`);
  el?.closest("details")?.setAttribute("open", "");
  el?.scrollIntoView({ block: "center" });
  openPanel(id, el?.querySelector(".chip"));
}

// ---- Boot -----------------------------------------------------------------

async function main() {
  const [data, hikData] = await Promise.all(
    ["data/studies.json", "data/hik_im.json"].map((u) => fetch(u).then((r) => {
      if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
      return r.json();
    })));
  const hik = new Map(hikData.rows.map((r) => [r.row, r]));
  window.__studies = data.studies;

  renderStudies(data.studies, hik);
  renderMatrix(data.studies, hik);
  renderHypothesis(data.hypothesis);

  const panel = document.getElementById("panel");
  panel.querySelector(".panel-close").addEventListener("click", closePanel);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
}

main().catch((err) => {
  document.querySelector("main").prepend(
    h("p.error", { role: "alert" }, `Could not load the data (${err.message}). `,
      "If you opened index.html from disk, run `make serve` and visit http://localhost:8000."));
  console.error(err);
});
