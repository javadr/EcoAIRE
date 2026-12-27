import { FACET_NAME } from "../constants.js";
import { setState } from "../router.js";
import { items } from "../store.js";
import { h } from "../dom.js";
import { chip, gloss, monogram } from "../parts.js";
import { definitionExplorer, definitionGrid } from "./explorer.js";
import { interactionMaps } from "./interactions.js";

const KIND = { meaning: "Meaning", measurement: "Measurement", context: "Context" };

// ---- View: Differences (measurement vs meaning) ------------------------------------

export function renderDifferences(root, data, state) {
  const kind = state.get("kind") || "";
  const counts = { meaning: 0, measurement: 0, context: 0 };
  data.differences.forEach((d) => counts[d.kind]++);
  const shown = data.differences.filter((d) => !kind || d.kind === kind);

  const toggle = h("div.segmented", { role: "group", "aria-label": "Kind of difference" },
    [["", "All", data.differences.length], ["meaning", "Meaning", counts.meaning], ["measurement", "Measurement", counts.measurement], ["context", "Context", counts.context]]
      .map(([k, label, n]) => h("button", {
        type: "button", id: `kind-${k || "all"}`, "aria-pressed": String(k === kind), "data-kind": k || "all",
        onclick: () => setState({ kind: k }),
      }, label, h("span.count-badge", {}, String(n)))));

  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Differences"),
      h("p.intro", {}, "Where the studies part ways, and whether it is about what they mean or only about how they measure.")),
    definitionExplorer(data, state),
    definitionGrid(data, state),
    interactionMaps(data, state),
    h("h3.sub-title", {}, "Ten differences, sorted"),
    h("div.kind-key", {},
      h("p", { "data-kind": "meaning" }, h("b", {}, "Meaning"),
        "Different claims under the same name. Matching the methods would not make them agree."),
      h("p", { "data-kind": "measurement" }, h("b", {}, "Measurement"),
        "Possibly the same claim, measured differently: what is varied, what is recorded, at which scale."),
      h("p", { "data-kind": "context" }, h("b", {}, "Context"),
        "Neither: the result may depend on where it was tested.")),
    toggle,
    h("ol.diffs", {}, shown.map((d) => diffCard(d, data))),
  );
}

function diffCard(d, data) {
  const byStudy = data.studies.map((st) => [st, d.refs.filter((id) => items.get(id)?.paper === st.id)]);
  return h("li.diff", { "data-kind": d.kind, id: `diff-${d.id}` },
    h("p.diff-head", {},
      h("span.kind-tag", { "data-kind": d.kind }, KIND[d.kind]),
      h("span", {}, `${FACET_NAME[d.facet]} · ${d.id}`)),
    h("h3", {}, d.title),
    h("p.diff-text", {}, gloss(d.text)),
    h("div.diff-evidence", {}, byStudy.filter(([, ids]) => ids.length).map(([st, ids]) =>
      h("div.diff-study", { "data-study": st.id },
        h("p.diff-study-name", {}, monogram(st), st.short),
        h("ul.items", {}, ids.map((id) => {
          const { item } = items.get(id);
          return h("li.item", {}, h("span.item-text", {}, gloss(item.text)), " ", chip(id, item.loc));
        }))))));
}
