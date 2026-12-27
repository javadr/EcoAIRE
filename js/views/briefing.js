// Start-here page: the question, what to look for, one line per study, how to use the app, the terms.
import { h, icon } from "../dom.js";
import { items } from "../store.js";
import { chip, monogram, paperHref, verdictMark } from "../parts.js";
import { studyScene } from "./scenes.js";
import { storyHref } from "./story.js";

export function renderBriefing(root, data) {
  const b = data.briefing;
  const card = (st, i) => {
    const p = b.papers[st.id];
    return h("li.brief-card", { "data-study": st.id },
      h("p.brief-study", {}, monogram(st), h("span", {}, h("b", {}, st.short), h("small", {}, st.setting))),
      h("h3", {}, p.question),
      h("p.brief-verdict", {}, verdictMark(st.E.verdict)),
      studyScene(st, i, data),
      h("p", {}, p.answer),
      h("p.brief-refs", {}, p.refs.map((id) => [chip(id, items.get(id).item.loc), " "]),
        h("a", { href: paperHref(st) }, "Full review", icon("chevron-right"))));
  };
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "The hypothesis in two minutes"),
      h("p.intro", {}, b.lede),
      h("p.brief-try", {}, h("a.button", { id: "story-start", href: storyHref(0) }, "Play the story", icon("chevron-right")),
        h("span", {}, `${data.story.steps.length} short steps, from the definition to why the studies disagree.`))),
    h("section", { "aria-labelledby": "three-t" },
      h("h3.sub-title", { id: "three-t" }, "Three studies, three questions"),
      h("ul.brief-cards", {}, data.studies.map(card)),
      h("p.brief-try", {}, h("a.button", { href: "#view=differences" }, "Set your own definition", icon("chevron-right")),
        h("span", {}, "Change what counts as meltdown and see which studies still test it."))),
    h("section", { "aria-labelledby": "look-t" },
      h("h3.sub-title", { id: "look-t" }, "Four questions to ask of any study"),
      h("ol.look-for", {}, b.look_for.map((q) => h("li", {}, h("b", {}, q.title), " ", q.text)))),
    h("section", { "aria-labelledby": "use-t" },
      h("h3.sub-title", { id: "use-t" }, "How to use this app"),
      h("ul.plain", {}, b.how_to.map((t) => h("li", {}, t)))),
    termsSection(data.glossary));
}

// Terms: a folder-tab row (wraps, then scrolls) under a heading with the filter beside it.
// WAI-ARIA tabs: Left/Right (and Home/End) move between the visible tabs, only the selected tab is in the tab order.
function termsSection(glossary) {
  const terms = [...glossary].sort((a, c) => a.term.localeCompare(c.term));
  const tabs = terms.map((t, i) => h("button.term-tab", { type: "button", role: "tab", id: `term-tab-${i}`, "aria-controls": "term-panel", tabindex: "-1", "aria-selected": "false" }, t.term));
  const panel = h("div.term-panel", { role: "tabpanel", id: "term-panel", tabindex: "0" });
  const visible = () => tabs.filter((b) => !b.hidden);
  const select = (i, focus) => {
    tabs.forEach((b, j) => { b.setAttribute("aria-selected", String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    panel.setAttribute("aria-labelledby", `term-tab-${i}`);
    panel.replaceChildren(h("h4", {}, terms[i].term), h("p", {}, terms[i].def));
    if (focus) tabs[i].focus();
  };
  tabs.forEach((b, i) => b.addEventListener("click", () => select(i)));

  const count = h("span.term-count", { role: "status" });
  const filter = h("input", { type: "search", "aria-label": "Filter terms", placeholder: `Filter ${terms.length} terms`, autocomplete: "off",
    oninput: () => {
      const q = filter.value.trim().toLowerCase();
      tabs.forEach((b, i) => { b.hidden = q && !`${terms[i].term} ${terms[i].def}`.toLowerCase().includes(q); });
      count.textContent = q ? `${visible().length} of ${terms.length}` : "";
    } });
  const list = h("div.term-tabs", { role: "tablist", "aria-labelledby": "terms-t" }, tabs);
  list.addEventListener("keydown", (e) => {
    const v = visible(), i = v.indexOf(document.activeElement);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: v.length - 1 }[e.key];
    if (to == null || i < 0) return;
    e.preventDefault();
    select(tabs.indexOf(v[(to + v.length) % v.length]), true);
  });
  select(0);
  return h("section.terms-section", { "aria-labelledby": "terms-t" },
    h("div.terms-head", {}, h("h3.sub-title", { id: "terms-t" }, "Terms"), filter, count),
    list, panel);
}
