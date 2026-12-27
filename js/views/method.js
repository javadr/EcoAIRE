// Method: how the app was built, limits, AI disclosure, references and the data files.
import { h } from "../dom.js";
import { doiHref } from "../dom.js";
import { monogram, paperHref } from "../parts.js";

const FILES = [
  ["data/studies.json", "Every extracted item, appraisal, synthesis and difference; the UI renders this file"],
  ["data/export/studies.csv", "One row per quote"],
  ["data/export/studies.jsonld", "ORKG-style linked data"],
  ["data/hik_im.json", "The 208 rows of the Hi-K Invasional meltdown sheet"],
];

// Open by default: a reviewer sees the papers not chosen, and why, without a click.
function selection(sel, studies) {
  const COLS = [["design", "Design"], ["measures", "What it measures"], ["harm", "Harm to natives?"], ["decision", "Decision"]];
  const verdicts = [...new Set(sel.papers.map((p) => p.verdict))];
  const row = (p) => {
    const st = studies.find((x) => x.id === p.study);
    return h("tr", { class: st ? "chosen" : null, "data-study": p.study },
      h("th", { scope: "row" }, st ? [monogram(st), h("a", { href: paperHref(st) }, p.name), h("span.chosen-tag", {}, "Chosen")] : p.name),
      COLS.map(([k, label]) => h("td", { "data-label": label }, p[k])));
  };
  return h("details.selection", { open: true },
    h("summary", {}, `Compare the ${sel.papers.length} finalists`),
    h("p", {}, sel.message),
    h("ol.funnel", {}, sel.funnel.map((f) => h("li", {}, h("b", {}, String(f.n)), h("span", {}, f.label), h("small", {}, f.why)))),
    h("table.finalists", {},
      h("thead", {}, h("tr", {}, ["Paper", ...COLS.map(([, label]) => label)].map((c) => h("th", { scope: "col" }, c)))),
      verdicts.map((v) => h("tbody", {},
        h("tr.verdict-group", {}, h("th", { scope: "rowgroup", colspan: COLS.length + 1 }, `Expert verdict: ${v}`)),
        sel.papers.filter((p) => p.verdict === v).map(row)))),
    h("p.selection-takeaway", {}, sel.takeaway),
    h("p", {}, h("small", {}, sel.note)));
}

export function renderMethod(root, data) {
  const m = data.method;
  const ref = (text, doi) => h("li", {}, text, " ", h("a", { href: doiHref(doi), target: "_blank", rel: "noopener" }, `doi:${doi}`));
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Method"),
      h("p.intro", {}, "How the three studies were chosen, read and compared.")),
    h("ol.method-steps", {}, m.steps.map((s) => h("li", {}, h("b", {}, s.title), h("p", {}, s.text), s.title === "Studies" && selection(m.selection, data.studies)))),
    h("section", { "aria-labelledby": "lim-t" }, h("h3.sub-title", { id: "lim-t" }, "Limits"), h("p", {}, m.limits)),
    h("section", { "aria-labelledby": "ai-t" }, h("h3.sub-title", { id: "ai-t" }, "AI-assisted tools"), h("p", {}, m.ai)),
    h("section", { "aria-labelledby": "refs-t" }, h("h3.sub-title", { id: "refs-t" }, "References"),
      h("ul.plain", {},
        ref(data.hypothesis.origin.citation, data.hypothesis.origin.doi),
        data.studies.map((st) => ref(`${st.authors} (${st.year}). ${st.title}. ${st.journal}.`, st.doi)))),
    h("section", { "aria-labelledby": "files-t" }, h("h3.sub-title", { id: "files-t" }, "Data files"),
      h("ul.plain", {}, FILES.map(([f, t]) => h("li", {}, h("a", { href: f, download: true }, f), ` · ${t}`))),
      h("p", {}, "Every quote is checked against its PDF page by ", h("code", {}, "scripts/check_quotes.py"), "; ", h("code", {}, "make reproduce"), " rebuilds everything. The three papers are open access and served from this repository under their CC licences.")));
}
