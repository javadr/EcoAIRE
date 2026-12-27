// Search over every extracted item (paraphrase, quote, id). Native <dialog>: focus trap, Escape and focus return are built in.
import { h, icon, locLabel } from "./dom.js";
import { openItem } from "./router.js";
import { items, studyOf } from "./store.js";
import { monogram } from "./parts.js";

let dialog;

export function searchButton() {
  return h("button.search-open", { type: "button", id: "search-open", "aria-label": "Search quotes", "aria-haspopup": "dialog", "aria-keyshortcuts": "/", onclick: openSearch },
    icon("search"), h("span.search-label", {}, "Search quotes"), h("kbd", { "aria-hidden": "true" }, "/"));
}

// The data mixes typographic and plain quotes, dashes and minus signs; readers type the plain ones.
// One character for one character, so positions in the folded text match the original.
const fold = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑–—−]/g, "-");

// Marks the matched words; strings stay text nodes.
function marked(text, words) {
  if (!words.length) return text;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  let at = 0;
  return fold(text).split(re).map((part, i) => {
    const original = text.slice(at, at += part.length);
    return i % 2 ? h("mark", {}, original) : original;
  });
}

function openSearch() {
  if (dialog.open) return;
  dialog.showModal();
  dialog.querySelector("input").select();
}

// Call once at boot, after load().
export function initSearch() {
  const list = h("ul.search-list");
  const count = h("p.search-count", { role: "status" });
  const input = h("input", { type: "search", "aria-label": "Search quotes and findings", placeholder: "Try “shelter” or “Cohen”", autocomplete: "off", oninput: () => draw() });
  const all = [...items.values()];
  const draw = () => {
    const words = fold(input.value).trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = all.filter(({ item }) => {
      const hay = fold(`${item.id} ${item.text} ${item.quote}`).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    count.textContent = hits.length ? `${hits.length} of ${all.length} passages` : "No passage contains all these words.";
    list.replaceChildren(...hits.map(({ item, paper }) => h("li", {}, h("button", { type: "button", "aria-controls": "panel",
      onclick: () => { dialog.close(); openItem(item.id, document.getElementById("search-open")); } },
      monogram(studyOf(paper)),
      h("span.search-hit", {}, h("span", {}, marked(item.text, words)), h("q", {}, marked(item.quote, words))),
      h("span.search-loc", {}, locLabel(item.loc))))));
  };
  dialog = h("dialog.search", { "aria-label": "Search quotes" },
    h("div.search-head", {}, input, h("button.search-close", { type: "button", "aria-label": "Close search", onclick: () => dialog.close() }, icon("x"))),
    count, list);
  // A click on the backdrop lands on the dialog element itself.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const stops = [input, ...list.querySelectorAll("button")];
    const to = stops[stops.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (to) { e.preventDefault(); to.focus(); }
  });
  document.body.append(dialog);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea")) return;
    e.preventDefault();
    openSearch();
  });
  draw();
}
