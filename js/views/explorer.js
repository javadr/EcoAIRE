// "Your definition": pick what counts as meltdown and see which studies still test it (data.explorer).
import { h } from "../dom.js";
import { setState } from "../router.js";
import { items } from "../store.js";
import { chip, monogram, verdictMark } from "../parts.js";

// The definition in the URL, else the first option of each question: { outcome, direction }.
export const pickedDefinition = (data, state) => Object.fromEntries(data.explorer.questions.map((q) =>
  [q.id, (q.options.find((o) => o.id === state.get(q.id)) || q.options[0]).id]));

export function definitionExplorer(data, state) {
  const { note, questions, cells } = data.explorer;
  const picked = pickedDefinition(data, state);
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

// All four definitions at once; picking a row sets the definition above.
export function definitionGrid(data, state) {
  const { questions: [outcome, direction], cells } = data.explorer;
  const picked = pickedDefinition(data, state);
  const row = (o, d) => {
    const on = picked.outcome === o.id && picked.direction === d.id;
    return h("tr", { class: on ? "on" : null },
      h("th", { scope: "row" }, h("button.linklike", { type: "button", id: `def-${o.id}-${d.id}`, "aria-pressed": String(on),
        onclick: () => setState({ outcome: o.id, direction: d.id }) }, o.label, h("small", {}, d.label))),
      data.studies.map((st) => {
        const { result } = cells.find((c) => c.study === st.id && c.outcome === o.id && c.direction === d.id);
        return h("td", { "data-result": result }, verdictMark(result), result !== "untested" && h("small", {}, `${st.E.strength} evidence`));
      }));
  };
  return h("section.def-grid", { "aria-labelledby": "def-t" },
    h("h3.sub-title", { id: "def-t" }, "All four definitions at once"),
    h("p.intro", {}, "No definition is tested by all three studies. Select a row to use it above."),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Result by definition and study (scrolls sideways)" },
      h("table", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Definition"), data.studies.map((st) =>
          h("th", { scope: "col", "data-study": st.id }, monogram(st), " ", st.short)))),
        h("tbody", {}, outcome.options.flatMap((o) => direction.options.map((d) => row(o, d)))))));
}
