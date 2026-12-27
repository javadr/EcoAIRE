// The story: one board that stays on screen for six steps (data.story), with a changing picture under it.
// A step is a link (#view=story&step=2), so Back and shared links work.
import { h, icon } from "../dom.js";
import { setState } from "../router.js";
import { items } from "../store.js";
import { chip, monogram, verdictMark } from "../parts.js";
import { markedDefinition } from "./hero.js";
import { studyScene } from "./scenes.js";

export const storyHref = (i) => `#view=story&step=${i + 1}`;
let shown = null; // step on screen, to scroll up on a new step but not when the reader picks an answer

export function renderStory(root, data, state) {
  const { columns, steps } = data.story;
  const i = Math.max(0, steps.findIndex((_, n) => String(n + 1) === state.get("step")));
  const step = steps[i];
  const { studies } = data;
  const question = data.explorer.questions.find((q) => q.id === "direction");
  const choice = step.kind === "choice" && question.options.find((o) => o.id === state.get("direction"))?.id;
  // Under the reader's rule, each study is judged on the meaning it tests.
  const judged = (st) => data.explorer.cells.find((c) => c.study === st.id && c.outcome === st.reading && c.direction === choice);

  // Verdicts stay on the board once their study has been told; in the choice step they wait for the reader.
  const verdictOf = (st) => {
    if (step.kind === "choice") return choice && judged(st).result;
    return steps.findIndex((s) => s.study === st.id) <= i && st.E.verdict;
  };
  const token = (st) => h("li.story-token", { "data-study": st.id, class: step.study === st.id ? "story-token now" : null },
    monogram(st), h("span", {}, h("span.story-name", {}, st.short.replace(" et al.", "")), h("span.story-verdict", {}, verdictOf(st) ? verdictMark(verdictOf(st)) : "…")));
  const board = h("div.story-board", { "data-kind": step.kind }, Object.entries(columns).map(([id, label]) =>
    h("div.story-col", {}, h("h3", {}, h("mark.reading-mark", { "data-reading": id }, label)),
      h("ul", {}, studies.filter((st) => st.reading === id).map(token)))));

  const row = (label, st) => { const c = data.glance.rows.find((r) => r.label === label).cells[st.id]; return h("p", {}, c.text, c.ref && [" ", chip(c.ref, items.get(c.ref).item.loc)]); };
  const cards = (body) => h("ul.story-cards", {}, studies.map((st) => h("li", { "data-study": st.id }, h("p.diff-study-name", {}, monogram(st), st.short), body(st))));
  const picture = {
    definition: () => h("p.definition", {}, markedDefinition(data.hypothesis.definition, data.hypothesis.readings)),
    scene: () => studyScene(studies.find((st) => st.id === step.study), 0, data),
    choice: () => h("div", {},
      h("p.explorer-q", { id: "story-q" }, question.label),
      h("div.segmented", { role: "group", "aria-labelledby": "story-q" }, question.options.map((o) =>
        h("button", { type: "button", id: `story-${o.id}`, "aria-pressed": String(o.id === choice), onclick: () => setState({ direction: o.id }) }, o.label))),
      choice && [cards((st) => { const c = judged(st); return [verdictMark(c.result), h("p", {}, c.text, c.refs.map((id) => [" ", chip(id, items.get(id).item.loc)]))]; }),
        h("p.note", {}, data.explorer.note)]),
    ending: () => cards((st) => [verdictMark(st.E.verdict), row("Response measured on", st), row("Level and time span", st)]),
  }[step.kind]();

  root.replaceChildren(h("div.story", {},
    h("div.story-text", { id: "story-text" },
      h("p.story-count", {}, `${i + 1} of ${steps.length}`),
      h("h2.section-title", {}, step.title), h("p.intro", {}, step.text)),
    h("div.story-stage", {}, board, h("div.story-picture", {}, picture)),
    // Focus stays on the same button from step to step; its description reads out the new text.
    h("nav.story-nav", { "aria-label": "Story steps" },
      h("a.button.secondary", { id: "story-back", href: i ? storyHref(i - 1) : "#view=briefing" }, icon("chevron-left"), i ? "Back" : "Briefing"),
      h("a.button", { id: "story-next", href: steps[i + 1] ? storyHref(i + 1) : "#view=compare", "aria-describedby": "story-text" }, step.next, icon("chevron-right")))));
  if (shown !== null && shown !== i) root.scrollIntoView({ block: "start" });
  shown = i;
}
