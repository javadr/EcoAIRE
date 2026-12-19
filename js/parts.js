import { D, FACET_ICON, VERDICT, VERDICT_ICON, items, setState, ui } from "./core.js";
import { h, icon, locLabel } from "./dom.js";

// ---- Small shared pieces ------------------------------------------------------

export const verdictMark = (v) => h("span.verdict-mark", { "data-verdict": v }, icon(VERDICT_ICON[v]), VERDICT[v]);

export const monogram = (st) => h("span.monogram", { "aria-hidden": "true", "data-study": st.id }, st.label);
export const paperHref = (st) => `#view=paper&paper=${st.id}`;

export function chip(id, loc) {
  return h("button.chip", {
    type: "button",
    "aria-label": `Source for ${id}: ${locLabel(loc)}`,
    "aria-controls": "panel",
    onclick: (e) => { ui.lastTrigger = e.currentTarget; setState({ item: id }); },
  }, locLabel(loc));
}

export function itemEl(item, paper, study) {
  items.set(item.id, { item, paper, study });
  return h("li.item", { id: `item-${item.id}`, "data-item": item.id },
    h("span.item-text", {}, gloss(item.text)), " ", chip(item.id, item.loc));
}

export const itemList = (list, paper, study) => h("ul.items", {}, list.map((it) => itemEl(it, paper, study)));

export const facetBadge = (key) => h("span.facet-badge", { "aria-hidden": "true", title: key }, icon(FACET_ICON[key]));

// ---- Glossary: dotted terms with a floating definition ----------------------------

// Wraps the first occurrence of each glossary term in a text with a focusable .term span.
export function gloss(text) {
  const terms = [...D.data.glossary].sort((a, b) => b.term.length - a.term.length);
  const re = new RegExp(`(${terms.map((t) => t.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  const seen = new Set();
  return text.split(re).map((part) => {
    const t = terms.find((x) => x.term.toLowerCase() === part.toLowerCase());
    if (!t || seen.has(t.term)) return part;
    seen.add(t.term);
    return h("span.term", { tabindex: "0", "data-def": t.def, "aria-description": t.def }, part);
  });
}

// One shared tooltip, fixed-positioned so scrolling tables never clip it. Call once at boot.
export function initTerms() {
  const tip = h("div.tip", { role: "tooltip", hidden: true });
  document.body.append(tip);
  const hide = () => { tip.hidden = true; };
  const show = (el) => {
    tip.textContent = el.dataset.def;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
    tip.style.top = `${r.bottom + tip.offsetHeight + 12 > innerHeight ? r.top - tip.offsetHeight - 6 : r.bottom + 6}px`;
  };
  const termOf = (e) => e.target.closest?.(".term");
  for (const [ev, fn] of [["mouseover", show], ["focusin", show], ["click", show]]) {
    document.addEventListener(ev, (e) => { const t = termOf(e); if (t) fn(t); });
  }
  for (const ev of ["mouseout", "focusout"]) document.addEventListener(ev, (e) => { if (termOf(e)) hide(); });
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
}
