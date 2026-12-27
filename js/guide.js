// Tour of the app, from the top bar of any page. It runs on the Briefing: each step lights up a real control and puts a note beside it.
// Native <dialog>: focus trap and Escape are built in.
import { h, icon } from "./dom.js";
import { readState } from "./router.js";

const STEPS = [
  ["#papers-nav ul", "The three studies", "A, B and C are the papers. Open one to read its full review."],
  ['#views-nav a[href="#view=compare"]', "Compare", "All three studies side by side: what each one claims, how it tests it, where, and what it found."],
  ['#views-nav a[href="#view=differences"]', "Differences", "Why the studies disagree: do they mean something else, or only measure it differently? You can also set your own definition."],
  ['#views-nav a[href="#view=lab"]', "Lab and the other tabs", "Lab re-plots the key numbers. After it come the rubric, the expert sheet, the hypothesis network and the method."],
  ["#search-open", "Search", "Find any quote from the three papers. The / key opens it on every page."],
  [".brief-refs .chip", "Every claim has its source", "Tags like this one open the exact quote, highlighted on the page of the paper."],
  ["#story-start", "A good place to start", "The story walks through the whole argument in six short steps."],
];

export function guideButton() {
  return h("button.search-open.guide-open", { type: "button", id: "guide-start", "aria-label": "Tour of the app", "aria-haspopup": "dialog", onclick: () => {
    if (readState().get("view") === "briefing") return startGuide();
    addEventListener("hashchange", startGuide, { once: true }); // after the router has drawn the Briefing
    location.hash = "#view=briefing";
  } }, icon("circle-help"), h("span.search-label", {}, "Tour"));
}

function startGuide() {
  let i = 0;
  const count = h("p.guide-count"), title = h("h2", { id: "guide-title" }), text = h("p");
  const back = h("button.button.secondary", { type: "button", id: "guide-back", onclick: () => show(i - 1) }, "Back");
  const next = h("button.button", { type: "button", id: "guide-next", autofocus: true, onclick: () => (STEPS[i + 1] ? show(i + 1) : dialog.close()) });
  const ring = h("div.guide-ring");
  const card = h("div.guide-card", {},
    h("button.guide-close", { type: "button", "aria-label": "Close the tour", onclick: () => dialog.close() }, icon("x")),
    h("div", { "aria-live": "polite" }, count, title, text), h("div.guide-nav", {}, back, next));
  const dialog = h("dialog.guide", { "aria-labelledby": "guide-title" }, ring, card);
  const target = () => document.querySelector(STEPS[i][0]);

  function place() {
    const r = target()?.getBoundingClientRect();
    if (!r) return;
    const pad = 6, gap = 14, edge = 12;
    Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px` });
    const below = r.bottom + gap + card.offsetHeight + edge <= innerHeight;
    card.style.top = `${below ? r.bottom + gap : Math.max(edge, r.top - gap - card.offsetHeight)}px`;
    card.style.left = `${Math.max(edge, Math.min(r.left - pad, document.documentElement.clientWidth - card.offsetWidth - edge))}px`;
  }
  function show(n) {
    i = n;
    count.textContent = `${i + 1} of ${STEPS.length}`;
    title.textContent = STEPS[i][1];
    text.textContent = STEPS[i][2];
    next.textContent = STEPS[i + 1] ? "Next" : "Done";
    if (!i) next.focus(); // Back is about to disappear
    back.hidden = !i;
    target()?.scrollIntoView({ block: target().closest(".topbar") ? "nearest" : "center", inline: "center" });
    place();
  }

  const off = new AbortController();
  addEventListener("resize", place, { signal: off.signal });
  addEventListener("scroll", place, { signal: off.signal, capture: true });
  addEventListener("hashchange", () => dialog.close(), { signal: off.signal });
  dialog.addEventListener("keydown", (e) => e.stopPropagation()); // "/" must not open Search on top
  dialog.addEventListener("close", () => { off.abort(); dialog.remove(); document.getElementById("guide-start").focus({ preventScroll: true }); });
  document.body.append(dialog);
  dialog.showModal();
  show(0);
}
