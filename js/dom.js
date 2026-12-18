// Tiny DOM helpers shared by all views. Strings always become text nodes (never HTML).

import { ICONS } from "./icons.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function build(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

// h("p.cls", {attr}, child, ...)
export function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(" ");
  return build(el, attrs, kids);
}

// s("circle", {cx, cy, r}) for SVG elements
export function s(tag, attrs, ...kids) {
  return build(document.createElementNS(SVG_NS, tag), attrs, kids);
}

// icon("x") -> decorative Lucide <svg> (hidden from screen readers; always pair it with visible text or an aria-label).
export function icon(name, cls = "icon") {
  const svg = s("svg", { viewBox: "0 0 24 24", class: cls, "aria-hidden": "true", focusable: "false" });
  svg.innerHTML = ICONS[name]; // trusted vendored constant
  return svg;
}

export const doiHref = (doi) => `https://doi.org/${doi}`;
export const pdfHref = (paper, page) => `data/raw/papers/${paper}.pdf#page=${page}`;
export const locLabel = (loc) => [`p. ${loc.page}`, loc.figure, loc.table].filter(Boolean).join(" · ");
