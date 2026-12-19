// Start-here page: the question, what to look for, one line per study, how to use the app, the terms.
import { h, icon } from "../dom.js";
import { items } from "../core.js";
import { chip, monogram, paperHref, verdictMark } from "../parts.js";

export function renderBriefing(root, data) {
  const b = data.briefing;
  const card = (st) => {
    const p = b.papers[st.id];
    return h("li.brief-card", { "data-study": st.id },
      h("p.brief-study", {}, monogram(st), h("span", {}, h("b", {}, st.short), h("small", {}, st.setting))),
      h("h3", {}, p.question),
      h("p.brief-verdict", {}, verdictMark(st.E.verdict)),
      h("p", {}, p.answer),
      h("p.brief-refs", {}, p.refs.map((id) => [chip(id, items.get(id).item.loc), " "]),
        h("a", { href: paperHref(st) }, "Full review", icon("chevron-right"))));
  };
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "The hypothesis in two minutes"),
      h("p.intro", {}, b.lede)),
    h("section", { "aria-labelledby": "look-t" },
      h("h3.sub-title", { id: "look-t" }, "Four questions to ask of any study"),
      h("ol.look-for", {}, b.look_for.map((q) => h("li", {}, h("b", {}, q.title), " ", q.text)))),
    h("section", { "aria-labelledby": "three-t" },
      h("h3.sub-title", { id: "three-t" }, "Three studies, three questions"),
      h("ul.brief-cards", {}, data.studies.map(card))),
    h("section", { "aria-labelledby": "use-t" },
      h("h3.sub-title", { id: "use-t" }, "How to use this app"),
      h("ul.plain", {}, b.how_to.map((t) => h("li", {}, t)))),
    h("section", { "aria-labelledby": "terms-t" },
      h("h3.sub-title", { id: "terms-t" }, "Terms"),
      h("dl.terms", {}, [...data.glossary].sort((a, c) => a.term.localeCompare(c.term)).map((t) =>
        h("div", {}, h("dt", {}, t.term), h("dd", {}, t.def))))));
}
