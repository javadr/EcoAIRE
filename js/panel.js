import { closeItem, readState, setState } from "./router.js";
import { D, items, studyOf } from "./store.js";
import { doiHref, h, icon, pdfHref } from "./dom.js";
import { monogram } from "./parts.js";

// ---- Source panel (side sheet on wide screens, bottom sheet on phones) ---------

export function showPanel(id) {
  const entry = items.get(id);
  const panel = document.getElementById("panel");
  if (!entry) { panel.hidden = true; document.body.classList.remove("sheet-open"); return; }
  const { item, paper } = entry;
  const st = studyOf(paper);
  const loc = item.loc;
  panel.querySelector(".panel-body").replaceChildren(
    h("p.panel-study", {}, monogram(st), h("span", {}, `${st.short} · ${item.id}`)),
    h("h2", { id: "panel-title" }, item.text),
    h("blockquote.quote", {}, h("p", {}, item.quote)),
    ...sourceViews(item, st),
    h("dl.where", {},
      h("div", {}, h("dt", {}, "Page"), h("dd", {}, String(loc.page))),
      loc.section && h("div", {}, h("dt", {}, "Section"), h("dd", {}, loc.section)),
      loc.figure && h("div", {}, h("dt", {}, "Figure"), h("dd", {}, loc.figure)),
      loc.table && h("div", {}, h("dt", {}, "Table"), h("dd", {}, loc.table))),
    h("div.actions", {},
      h("a.button", { href: pdfHref(paper, loc.page), target: "_blank", rel: "noopener" }, icon("file-text"), `Open PDF at Page ${loc.page}`),
      item.url && h("a.button.secondary", { href: item.url, target: "_blank", rel: "noopener" }, icon("external-link"),
        loc.figure ? `View ${loc.figure}` : loc.table ? `View ${loc.table}` : "View Online"),
      h("a.button.secondary", { href: doiHref(st.doi), target: "_blank", rel: "noopener" }, icon("book-open"), "Open Article"),
      copyLinkButton()),
    h("p.note", {}, "Verbatim quote, checked against this page of the PDF. Section names are ours."),
  );
  const list = passagesOf(paper);
  panel.querySelector(".step-count").textContent = `Passage ${list.indexOf(id) + 1} of ${list.length}`;
  const wasHidden = panel.hidden;
  panel.hidden = false;
  document.body.classList.add("sheet-open");
  if (wasHidden) panel.querySelector(".panel-close").focus();
  const view = panel.querySelector(".page-view");
  if (view) centreQuote(view);
}

// Every passage of one paper in display order; the panel steps through them and wraps at the ends.
const passagesOf = (paper) => [...items].filter(([, e]) => e.paper === paper).map(([id]) => id);

function step(by) {
  const id = readState().get("item");
  const list = passagesOf(items.get(id).paper);
  const next = list[(list.indexOf(id) + by + list.length) % list.length];
  setState({ item: next });
  document.getElementById(`item-${next}`)?.scrollIntoView({ block: "center" });
}

// The cited page with the quote marked, in a window that scrolls both ways (boxes: scripts/locate_quotes.py).
function pageView(item, st) {
  const page = item.loc.page;
  const boxes = D.boxes[item.id];
  // Zoom in for legible type, but never so far that the quote's lines are cut off at the sides.
  const span = Math.max(...boxes.map(([x, , w]) => x + w)) - Math.min(...boxes.map(([x]) => x));
  const zoom = Math.min(170, 9500 / span);
  return h("figure.crop", {},
    h("div.page-view", { tabindex: "0", role: "group", "aria-label": `Page ${page} of ${st.short}, scrollable`,
      // Here the arrow keys scroll the page; elsewhere in the panel they step through the passages.
      onkeydown: (e) => { if (e.key.startsWith("Arrow")) e.stopPropagation(); } },
      h("div.page-sheet", { style: `width:${zoom}%` },
        h("img", { src: `assets/pages/${st.id}-${page}.jpg`, alt: `Page ${page} of the PDF with the quote above highlighted`, onload: (e) => centreQuote(e.target.closest(".page-view")) }),
        boxes.map((b) => mark(...b)))),
    h("figcaption", {}, `The quote on page ${page} · ${st.short}, ${st.license}`));
}

function centreQuote(view) {
  const marks = [...view.querySelectorAll(".page-mark")];
  const mid = (start, size) => (Math.min(...marks.map((m) => m[start])) + Math.max(...marks.map((m) => m[start] + m[size]))) / 2;
  view.scrollTo(mid("offsetLeft", "offsetWidth") - view.clientWidth / 2, mid("offsetTop", "offsetHeight") - view.clientHeight / 2);
}

// What the reader sees of the paper: the cited figures and tables first, then the page with the quote,
// unless the quote is printed inside one of those crops, where it is marked instead.
function sourceViews(item, st) {
  const { page, figure, table } = item.loc;
  const ids = [["fig", figure], ["table", table]].flatMap(([kind, label]) => (label?.match(/\d+/g) || []).map((n) => `${st.id}-${kind}${n}`));
  const crops = ids.map((id) => D.figs.figures.find((f) => f.id === id));
  const inside = (f) => f.page === page && D.boxes[item.id].every(([x, y, w, ht]) =>
    x >= 100 * f.box[0] && y >= 100 * f.box[1] && x + w <= 100 * f.box[2] && y + ht <= 100 * f.box[3]);
  return [...crops.map((f) => cropView(f, st, inside(f) ? D.boxes[item.id] : [])), crops.some(inside) ? null : pageView(item, st)].filter(Boolean);
}

// Crop of a figure or table (data/figures.json), linking to its full PDF page; boxes are in % of that page.
function cropView(f, st, boxes) {
  const [x0, y0, x1, y1] = f.box;
  return h("figure.crop", {},
    h("a.page-sheet", { href: pdfHref(f.paper, f.page), target: "_blank", rel: "noopener" },
      h("img", { src: `assets/figures/${f.id}.png`, alt: `${f.label} of ${st.short}, with its caption, cropped from page ${f.page} of the PDF${boxes.length ? "; the quote is highlighted" : ""}` }),
      boxes.map(([x, y, w, ht]) => mark((x - 100 * x0) / (x1 - x0), (y - 100 * y0) / (y1 - y0), w / (x1 - x0), ht / (y1 - y0)))),
    h("figcaption", {}, `${f.label}, page ${f.page} · ${st.short}, ${st.license}`));
}

const mark = (x, y, w, ht) => h("span.page-mark", { style: `left:${x}%;top:${y}%;width:${w}%;height:${ht}%` });

// The hash already holds the open item, so the current URL is a link to this exact quote.
function copyLinkButton() {
  const status = h("span.visually-hidden", { role: "status" });
  const btn = h("button.button.secondary", { type: "button", onclick: async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      btn.replaceChildren(icon("check"), "Link Copied", status);
      status.textContent = "Link to this quote copied";
    } catch {
      // No clipboard (insecure context, denied permission): show the link so it can be copied by hand.
      btn.replaceWith(h("input.copy-fallback", { value: location.href, readonly: true, "aria-label": "Link to this quote", onfocus: (e) => e.target.select() }));
    }
  } }, icon("link"), "Copy Link to This Quote", status);
  return btn;
}

function closePanel() {
  if (!document.getElementById("panel").hidden) closeItem();
}

// Close button, click outside and Escape. Call once at boot.
export function initPanel() {
  const close = document.querySelector(".panel-close");
  close.append(icon("x"));
  close.addEventListener("click", closePanel);
  const panel = document.getElementById("panel");
  close.after(h("div.panel-step", {},
    h("button", { type: "button", "aria-label": "Previous passage", onclick: () => step(-1) }, icon("chevron-left")),
    h("button", { type: "button", "aria-label": "Next passage", onclick: () => step(1) }, icon("chevron-right")),
    h("span.step-count", { role: "status" })));
  panel.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest("input")) { e.preventDefault(); step(by); }
  });
  // A click anywhere outside the panel closes it, except on its own openers (they would reopen it at once) and in the search dialog.
  document.addEventListener("click", (e) => {
    if (!document.getElementById("panel").hidden && !e.target.closest('#panel, [aria-controls="panel"], #search-open, dialog')) setState({ item: "" });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.target.closest?.("dialog")) closePanel(); });
}
