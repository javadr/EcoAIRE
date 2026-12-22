import { FACETS } from "../constants.js";
import { items, studyOf } from "../store.js";
import { h, icon } from "../dom.js";
import { setState } from "../router.js";
import { chip, facetBadge, gloss, monogram, paperHref, verdictMark } from "../parts.js";

// One aligned table: H-O-C-E rows x study columns, one short phrase per cell (ORKG comparison
// pattern). Each phrase cites the item it was condensed from; the full items live on the paper pages.
export function renderCompare(root, data, hik, state) {
  const picked = data.studies.filter((st) => (state.get("cols") || "").includes(st.label));
  const studies = picked.length ? picked : data.studies;
  const facet = FACETS.some(([k]) => k === state.get("facet")) ? state.get("facet") : "";
  const { readings } = data.hypothesis;
  const scale = data.meta.strength_scale;
  const ref = (id) => items.get(id).item;
  const td = (st, ...content) => h("td", { "data-study": st.id }, h("span.cell-study", { "aria-hidden": "true" }, monogram(st)), ...content);
  const phrase = (st, c) => c.ref
    ? td(st, h("span", { id: `item-${c.ref}`, "data-item": c.ref }, c.text), " ", chip(c.ref, ref(c.ref).loc))
    : td(st, c.text);
  const row = (label, cells, note) => h("tr", {}, h("th", { scope: "row" }, h("span.dim-label", {}, label), note && h("span.dim-q", {}, note)), cells);
  const group = (key) => {
    const [, name, question] = FACETS.find(([k]) => k === key);
    return h("tr.facet-row", {}, h("th", { scope: "rowgroup", colspan: String(studies.length + 1) },
      h("span.facet-row-head", {}, facetBadge(key), h("span", {}, `${key} · ${name}`), h("span.dim-q", {}, question))));
  };
  const rows = (key) => data.glance.rows.filter((r) => r.facet === key)
    .map((r) => row(r.label, studies.map((st) => phrase(st, r.cells[st.id])), !r.cells[studies[0].id].ref && "Our coding"));

  // One tbody per facet, so a facet can be shown on its own.
  const part = (key, ...body) => (!facet || facet === key) && h("tbody", {}, group(key), ...body);
  const toggleStudy = (st) => {
    const next = data.studies.filter((x) => studies.includes(x) !== (x === st));
    setState({ cols: next.length === data.studies.length ? "" : next.map((x) => x.label).join("") });
  };
  const controls = h("div.compare-controls", {},
    h("div.segmented", { role: "group", "aria-label": "Studies shown" }, data.studies.map((st) => {
      const on = studies.includes(st);
      return h("button", { type: "button", id: `col-${st.id}`, "data-study": st.id, "aria-pressed": String(on),
        disabled: on && studies.length === 1, onclick: () => toggleStudy(st) }, monogram(st), st.short.replace(" et al.", ""));
    })),
    h("div.segmented", { role: "group", "aria-label": "Part of the framework shown" }, [["", "All"], ...FACETS].map(([k, name]) =>
      h("button", { type: "button", id: `facet-${k || "all"}`, "aria-pressed": String(k === facet), onclick: () => setState({ facet: k }) }, name))));

  const table = h("table.glance", {},
    h("caption.visually-hidden", {}, "The studies compared by hypothesis, operationalization, context and evidence"),
    h("thead", {}, h("tr", {}, h("td"), studies.map((st) => h("th", { scope: "col", "data-study": st.id },
      h("a.glance-study", { href: paperHref(st) }, monogram(st),
        h("span", {}, h("b", {}, st.short), h("small", {}, st.setting)), icon("chevron-right", "icon chevron")))))),
    part("H",
      row("Reading tested", studies.map((st) => {
        const r = readings.find((x) => x.id === st.reading);
        return td(st, h("mark.reading-mark", { "data-reading": r.id }, r.label));
      })),
      ...rows("H")),
    part("O", ...rows("O")), part("C", ...rows("C")),
    part("E",
      row("Verdict", studies.map((st) => td(st, verdictMark(st.E.verdict), " ", h("span.strength-tag", { title: scale[st.E.strength] }, st.E.strength))), "Strength: our appraisal"),
      ...rows("E"),
      row("Hi-K experts", studies.map((st) => td(st, h("b", {}, hik.get(st.hik_row).verdict), h("span.dim-q", {}, `We agree: ${st.hik_agreement.agree}`))), "Expert sheet verdict")),
    h("tfoot", {}, h("tr", {}, h("td"), studies.map((st) => td(st,
      h("a.glance-open", { href: paperHref(st) }, `Full review of ${st.short}`, icon("chevron-right")))))));

  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "The three studies side by side"),
      h("p.intro", {}, "Read across a row to compare. Each phrase is ours, condensed from a passage; tap its page number for the quote. Open a study for every extracted item.")),
    controls,
    h("div.glance-wrap", {}, table),
    h("section.synthesis", { "aria-labelledby": "syn-t" },
      h("h2.section-title", { id: "syn-t" }, "Reading the three together"),
      h("p.intro", {}, data.synthesis.note),
      h("ol.syn-list", {}, data.synthesis.points.map((pt) => h("li", { id: `syn-${pt.id}` },
        h("h3", {}, pt.title), h("p", {}, gloss(pt.text)),
        h("ul.items", {}, pt.refs.map((id) => { const { item, paper } = items.get(id); return h("li.item", {},
          h("span.cell-study", { "aria-hidden": "true" }, monogram(studyOf(paper))), h("span.item-text", {}, gloss(item.text)), " ", chip(id, item.loc)); })))))));
}
