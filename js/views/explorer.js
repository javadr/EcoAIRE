// "Your definition": pick what counts as meltdown and see which studies still test it (data.explorer).
import { h } from "../dom.js";
import { setState } from "../router.js";
import { items } from "../store.js";
import { chip, monogram, verdictMark } from "../parts.js";

export function definitionExplorer(data, state) {
  const { note, questions, cells } = data.explorer;
  const picked = Object.fromEntries(questions.map((q) =>
    [q.id, (q.options.find((o) => o.id === state.get(q.id)) || q.options[0]).id]));
  const shown = data.studies.map((st) =>
    [st, cells.find((c) => c.study === st.id && questions.every((q) => c[q.id] === picked[q.id]))]);
  const tested = shown.filter(([, c]) => c.result !== "untested").length;

  return h("section.explorer", { "aria-labelledby": "ex-t" },
    h("h3", { id: "ex-t" }, "Set your own definition of meltdown"),
    h("div.explorer-qs", {}, questions.map((q) => h("div", {},
      h("p.explorer-q", { id: `ex-${q.id}` }, q.label),
      h("div.segmented", { role: "group", "aria-labelledby": `ex-${q.id}` }, q.options.map((o) =>
        h("button", { type: "button", id: `ex-${q.id}-${o.id}`, "aria-pressed": String(picked[q.id] === o.id),
          onclick: () => setState({ [q.id]: o.id }) }, o.label)))))),
    h("p.explorer-sum", { role: "status" }, `${tested} of ${shown.length} studies ${tested === 1 ? "tests" : "test"} this definition.`),
    h("ul.explorer-cells", {}, shown.map(([st, c]) => h("li", { "data-study": st.id, "data-result": c.result },
      h("p.diff-study-name", {}, monogram(st), st.short),
      verdictMark(c.result),
      h("p", {}, c.text),
      h("p.explorer-refs", {}, c.refs.map((id) => [chip(id, items.get(id).item.loc), " "]))))),
    h("p.note", {}, note));
}
