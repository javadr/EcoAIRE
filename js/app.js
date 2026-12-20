// Entry point: loads the data, owns the router and the top bar. The views live in js/views/.
// URL state lives in the hash, e.g. #view=context&fw=1, #view=compare&item=A-E2, #view=paper&paper=beggel2016
// (old #A-E2 still works).
import { h, icon } from "./dom.js";
import { D, VIEWS, items, hooks, readState, setState, studyOf, ui } from "./core.js";
import { initTerms, monogram, paperHref } from "./parts.js";
import { showPanel, closePanel } from "./panel.js";
import { renderHypothesis } from "./views/hero.js";
import { renderBriefing } from "./views/briefing.js";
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
  compare: (root) => renderCompare(root, D.studies, D.hik),
  differences: (root, st) => renderDifferences(root, D.data, st),
  lab: (root) => renderLab(root, D.data),
  rubric: (root) => renderRubric(root, D.data),
  context: (root, st) => renderContext(root, D.hikRows, D.studies, st, (p) => setState(p)),
  network: (root, st) => renderNetwork(root, D.net, D.data.hypothesis.id, st, (p) => setState(p)),
  method: (root) => renderMethod(root, D.data),
  paper: (root, st) => renderPaper(root, D.studies, D.hik, st),
};

// ---- Top bar ------------------------------------------------------------------

// The three papers sit in the top bar as tinted pills, apart from the view tabs, so they catch the eye.
function renderPapersNav(currentPaper) {
  document.getElementById("papers-nav").replaceChildren(h("span.papers-label", {}, "Papers"), h("ul", {}, D.studies.map((st) =>
    h("li", {}, h("a.paper-pill", { href: paperHref(st), "data-study": st.id, title: st.title,
      "aria-current": st.id === currentPaper ? "page" : null },
      monogram(st), h("span.pill-name", {}, st.short.replace(" et al.", "")))))));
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
    RENDER[view](root, st);
    root.setAttribute("aria-label", view === "paper" ? studyOf(st.get("paper")).short : VIEWS.find(([v]) => v === view)[1]);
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
  document.querySelectorAll(".item.active").forEach((el) => el.classList.remove("active"));
  if (item) {
    const el = document.getElementById(`item-${item}`);
    el?.classList.add("active");
    if (el && !el.getBoundingClientRect().height) el.closest("details")?.setAttribute("open", "");
    if (!ui.lastTrigger) el?.scrollIntoView({ block: "center" });
    ui.lastTrigger ??= el?.querySelector(".chip") || null;
  }
  showPanel(item);
}
hooks.route = route;

// ---- Boot -----------------------------------------------------------------

async function main() {
  const urls = ["data/studies.json", "data/hik_im.json", "data/raw/hik-network.json", "data/figures.json"];
  const [data, hikData, net, figs] = await Promise.all(urls.map((u) => fetch(u).then((r) => {
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return r.json();
  })));
  Object.assign(D, { data, studies: data.studies, hik: new Map(hikData.rows.map((r) => [r.row, r])), hikRows: hikData.rows, net, figs });

  renderHypothesis(data.hypothesis);
  // Register every citable item once so deep links, the Differences view and the Lab work from any view.
  data.studies.forEach((st) => [...st.H, ...Object.values(st.O).flat(), ...st.C, ...st.E.items, ...st.appraisal]
    .forEach((it) => items.set(it.id, { item: it, paper: st.id, study: st })));
  [...data.hypothesis.items, ...data.lab.sources]
    .forEach((it) => items.set(it.id, { item: it, paper: it.paper, study: studyOf(it.paper) }));

  initTerms();
  const close = document.querySelector(".panel-close");
  close.append(icon("x"));
  close.addEventListener("click", closePanel);
  // A click anywhere outside the panel closes it (its own openers excepted, or they would reopen it at once).
  document.addEventListener("click", (e) => {
    if (!document.getElementById("panel").hidden && !e.target.closest('#panel, [aria-controls="panel"]')) setState({ item: "" });
  });
  // Skip link: move focus to the view without touching the hash (the hash holds the view state).
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("view").focus();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
  window.addEventListener("hashchange", route);
  // Sticky headers sit just under the sticky top bar, whatever height it has.
  const bar = document.querySelector(".topbar");
  new ResizeObserver(() => document.documentElement.style.setProperty("--bar-h", `${bar.offsetHeight}px`)).observe(bar);
  route();
}

main().catch((err) => {
  document.querySelector("main").prepend(
    h("p.error", { role: "alert" }, `Could not load the data (${err.message}). `,
      "If you opened index.html from disk, run `make serve` and visit http://localhost:8000."));
  console.error(err);
});
