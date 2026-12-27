// Entry point: loads the data, renders the current route and the top bar. Data lives in store.js,
// URL state in router.js, the views in js/views/.
import { h, icon } from "./dom.js";
import { VIEWS } from "./constants.js";
import { D, load, studyOf } from "./store.js";
import { defaultTrigger, hasTrigger, notify, readState, runLeave, setState, subscribe } from "./router.js";
import { initTerms, monogram, paperHref } from "./parts.js";
import { initPanel, showPanel } from "./panel.js";
import { guideButton } from "./guide.js";
import { initSearch, searchButton } from "./search.js";
import { renderHypothesis } from "./views/hero.js";
import { renderBriefing } from "./views/briefing.js";
import { renderStory } from "./views/story.js";
import { renderCompare } from "./views/compare.js";
import { renderDifferences } from "./views/differences.js";
import { renderLab } from "./views/lab.js";
import { renderRubric } from "./views/rubric.js";
import { renderPaper } from "./views/paper.js";
import { renderMethod } from "./views/method.js";
import { renderContext, renderNetwork } from "./charts.js";

// One renderer per route: (root element, URL state) -> fills the root.
const RENDER = {
  briefing: (root) => renderBriefing(root, D.data),
  story: (root, st) => renderStory(root, D.data, st),
  compare: (root, st) => renderCompare(root, D.data, D.hik, st),
  differences: (root, st) => renderDifferences(root, D.data, st),
  lab: (root) => renderLab(root, D.data),
  rubric: (root) => renderRubric(root, D.data),
  context: (root, st) => renderContext(root, D.hikRows, D.studies, st, (p) => setState(p)),
  network: (root, st) => renderNetwork(root, D.net, D.data.hypothesis.id, st, (p) => setState(p)),
  method: (root) => renderMethod(root, D.data),
  paper: (root, st) => renderPaper(root, D.data, D.hik, st),
};

// ---- Top bar ------------------------------------------------------------------

// The three papers sit in the top bar as tinted pills, apart from the view tabs, so they catch the eye.
function renderPapersNav(currentPaper) {
  document.getElementById("papers-nav").replaceChildren(h("span.papers-label", {}, "Papers"), h("ul", {}, D.studies.map((st) =>
    h("li", {}, h("a.paper-pill", { href: paperHref(st), "data-study": st.id, title: st.title,
      "aria-current": st.id === currentPaper ? "page" : null },
      monogram(st), h("span.pill-name", {}, st.short.replace(" et al.", "")))))), guideButton(), searchButton());
}

// Tab icons (Lucide), always beside a text label.
function renderNav(current) {
  document.getElementById("views-nav").replaceChildren(h("ul", {}, VIEWS.map(([id, label, sub, ic]) =>
    h("li", {}, h("a", { href: `#view=${id}`, "aria-current": id === current ? "page" : null, title: sub },
      icon(ic), h("span.nav-label", {}, label))))));
  document.querySelector('#views-nav [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
}

// ---- Router ---------------------------------------------------------------------

const TITLE = document.title;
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
    renderPapersNav(view === "paper" ? st.get("paper") : null);
    // A study page is about one paper: the hypothesis hero would only push it down.
    document.getElementById("hypothesis").hidden = view !== "compare";
    runLeave();
    // A filter re-renders the view it sits in: put focus back on the same control (by id).
    const focused = root.contains(document.activeElement) ? document.activeElement.id : "";
    RENDER[view](root, st);
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
    root.setAttribute("aria-label", view === "paper" ? studyOf(st.get("paper")).short : VIEWS.find(([v]) => v === view)?.[1] ?? "Story");
    document.title = (view === "paper" ? `${studyOf(st.get("paper")).short} · ` : "") + TITLE;
    // Switching view from the tab bar: bring the view's heading to the top, keep focus sensible.
    const switchedPaper = view === "paper" && renderedKey !== null && !renderedKey.includes(`paper=${st.get("paper")}`);
    if ((view !== renderedView || switchedPaper) && renderedView !== null) {
      root.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
    renderedView = view;
    renderedKey = key;
  }

  // Panel follows ?item=
  const item = st.get("item");
  document.querySelectorAll("[data-item].active").forEach((el) => el.classList.remove("active"));
  if (item) {
    const el = document.getElementById(`item-${item}`);
    el?.classList.add("active");
    if (el && !el.getBoundingClientRect().height) el.closest("details")?.setAttribute("open", "");
    if (!hasTrigger()) el?.scrollIntoView({ block: "center" });
    defaultTrigger(el?.querySelector(".chip"));
  }
  showPanel(item);
}
subscribe(route);

// ---- Boot -----------------------------------------------------------------

async function main() {
  await load();
  renderHypothesis(D.data.hypothesis);

  initTerms();
  initPanel();
  initSearch();
  // Skip link: move focus to the view without touching the hash (the hash holds the view state).
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("view").focus();
  });
  // Already on the first page, the link changes no state: still go to the top.
  document.querySelector(".brand").addEventListener("click", () => scrollTo(0, 0));
  window.addEventListener("hashchange", notify);
  // Sticky headers sit just under the sticky top bar, whatever height it has.
  const bar = document.querySelector(".topbar");
  new ResizeObserver(() => document.documentElement.style.setProperty("--bar-h", `${bar.offsetHeight}px`)).observe(bar);
  notify();
}

main().catch((err) => {
  document.querySelector("main").prepend(
    h("p.error", { role: "alert" }, `Could not load the data (${err.message}). `,
      "If you opened index.html from disk, run `make serve` and visit http://localhost:8000."));
  console.error(err);
});
