import { FACETS, FACET_ICON, O_GROUPS, Q_GROUPS } from "../constants.js";
import { onLeave } from "../router.js";
import { doiHref, h, icon, pdfHref } from "../dom.js";
import { facetBadge, gloss, itemEl, itemList, paperHref, verdictMark } from "../parts.js";

// The items of one facet for one study; shared by Compare and the study pages.
function facetBody(st, key) {
  if (key === "O") return Object.entries(O_GROUPS).map(([g, label]) => [h("h4.group", {}, label), itemList(st.O[g])]);
  if (key === "E") return [h("p.summary", {}, verdictMark(st.E.verdict), h("span", {}, gloss(st.E.summary))), itemList(st.E.items)];
  return itemList(st[key]);
}

// Expert annotation, joined via hik_row -> data/hik_im.json.
function hikBlock(st, hik) {
  const r = hik.get(st.hik_row);
  const pairs = [["Verdict", r.verdict], ["Interaction", r.interaction], ["Level", r.level],
    ["Outcome", r.outcome], ["Design", `${r.design}, ${r.setting}`], ["Weight", r.weight.toFixed(1)]];
  const agree = st.hik_agreement.agree;
  return [
    h("dl.hik", {}, pairs.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))),
    h("p.effect", {}, `“${r.effect}”`),
    h("p.agree", { "data-agree": agree }, h("strong", {}, `We agree: ${agree}. `), st.hik_agreement.note),
    h("p.src", {}, `Sheet row ${r.row} · `, h("a", { href: "#view=context" }, "See all 208 rows")),
  ];
}

// ---- View: one study's own page (H-O-C-E as sections) ------------------------------

export function renderPaper(root, data, hik, state) {
  const { studies } = data;
  const i = studies.findIndex((x) => x.id === state.get("paper"));
  const st = studies[i];
  const { readings } = data.hypothesis;
  const reading = readings.find((r) => r.id === st.reading);
  const section = (key, title, question, ...body) => h("section.paper-facet", { id: `paper-${key}`, "aria-labelledby": `paper-${key}-t` },
    h("header.paper-facet-head", {}, facetBadge(key),
      h("div", {}, h("h3", { id: `paper-${key}-t` }, title), h("p.facet-q", {}, question))),
    ...body);

  // Section list: every section with its item count, so the substance is visible before scrolling.
  const nItems = { H: st.H.length, O: Object.values(st.O).flat().length, C: st.C.length, E: st.E.items.length, Q: st.appraisal.length, K: null, R: data.rubric.dimensions.length };
  const sections = [["A", "Assessment", null], ...FACETS.map(([k, n]) => [k, n, nItems[k]]), ["Q", "Appraisal", nItems.Q], ["K", "Hi-K experts", null], ["R", "Rubric", nItems.R]];
  let pick; // set by trackSection
  const toc = h("nav.paper-toc", { "aria-label": "Sections" }, h("ul", {}, sections.map(([k, n, count]) =>
    h("li", {}, h("a", { href: `#paper-${k}`, "data-section": k,
      onclick: (e) => { e.preventDefault(); pick(`paper-${k}`); document.getElementById(`paper-${k}`).scrollIntoView({ block: "start" }); } },
      icon(FACET_ICON[k]), h("span.toc-name", {}, n), count != null && h("span.toc-count", { "aria-label": `${count} items` }, String(count)))))));

  root.replaceChildren(
    h("div.paper-links", {},
      h("a.back", { href: "#view=compare" }, icon("arrow-left"), "Compare"),
      h("a.back", { href: pdfHref(st.id, 1), target: "_blank", rel: "noopener" }, "Open the paper (PDF)", icon("chevron-right"))),
    h("header.paper-head", { "data-study": st.id },
      h("p.kicker", {}, `Study ${st.label} · ${st.setting}`),
      h("h2.paper-title", {}, st.title),
      h("p.paper-cite", {}, `${st.authors} (${st.year}). ${st.journal}.`),
      h("p.paper-system", {}, icon("waves"), h("span", {}, st.system)),
      h("p.study-meta", {},
        reading && h("mark.reading-mark", { "data-reading": reading.id }, reading.label),
        h("span.license", {}, st.license)),
      h("p.paper-actions", {},
        h("a.button", { href: `data/raw/papers/${st.id}.pdf`, target: "_blank", rel: "noopener" }, icon("file-text"), "PDF"),
        h("a.button.secondary", { href: doiHref(st.doi), target: "_blank", rel: "noopener" }, icon("book-open"), "Article"))),
    h("div.paper-body", {},
      toc,
      h("div.paper-sections", {},
        assessment(st, hik, data),
        ...FACETS.map(([k, n, q]) => section(k, n, q, k === "E" ? itemList(st.E.items) : facetBody(st, k))),
        section("Q", "Critical appraisal", "How far do design, statistics and reporting carry the conclusion?",
          h("p.facet-note", {}, "Each point cites the passage it rests on. ", h("span.basis", { "data-basis": "ours" }, "Ours"), " marks our own reading or recomputation; the rest restates what the paper reports."),
          Object.entries(Q_GROUPS).map(([g, label]) => {
            const list = st.appraisal.filter((q) => q.aspect === g);
            return list.length && [h("h4.group", {}, label), h("ul.items", {}, list.map((q) => {
              const li = itemEl(q);
              if (q.basis === "ours") li.prepend(h("span.basis", { "data-basis": "ours" }, "Ours"), " ");
              return li;
            }))];
          })),
        section("K", "Hi-K experts", "How the expert sheet codes it", hikBlock(st, hik)),
        section("R", "Rubric", "What this study takes “meltdown” to mean",
          h("dl.paper-rubric", {}, data.rubric.dimensions.map((dim) =>
            h("div", {}, h("dt", {}, h("span.dim-label", {}, dim.label), h("span.dim-q", {}, dim.question)), h("dd", {}, st.rubric[dim.id] || "–"))))),
    h("nav.paper-pager", { "aria-label": "Previous and next study" },
      i > 0 ? h("a", { href: paperHref(studies[i - 1]), rel: "prev" }, icon("chevron-left"), h("span", {}, h("small", {}, "Previous"), studies[i - 1].short)) : h("span"),
      i < studies.length - 1 ? h("a.next", { href: paperHref(studies[i + 1]), rel: "next" }, h("span", {}, h("small", {}, "Next"), studies[i + 1].short), icon("chevron-right")) : h("span")))),
  );
  pick = trackSection(toc, root);
}

// The verdict first: our verdict and evidence strength, the summary, and the Hi-K experts' code beside it.
function assessment(st, hik, data) {
  const r = hik.get(st.hik_row);
  const scale = data.meta.strength_scale;
  return h("section.paper-facet.assessment", { id: "paper-A", "aria-labelledby": "paper-A-t", "data-study": st.id },
    h("header.paper-facet-head", {}, facetBadge("A"),
      h("div", {}, h("h3", { id: "paper-A-t" }, "Assessment"), h("p.facet-q", {}, "Does it support invasional meltdown, and how firmly?"))),
    h("p.verdict-line", {}, verdictMark(st.E.verdict),
      h("span.strength", { "data-strength": st.E.strength }, h("span.visually-hidden", {}, "Evidence strength: "), st.E.strength)),
    h("p.strength-def", {}, h("b", {}, `${st.E.strength[0].toUpperCase()}${st.E.strength.slice(1)}: `), scale[st.E.strength], " ", h("span.src", {}, "Our appraisal.")),
    h("p.assessment-text", {}, gloss(st.E.summary)),
    h("p.hik-line", {}, icon("users"), h("span", {}, "Hi-K experts: ", h("b", {}, r.verdict), ` · we agree: ${st.hik_agreement.agree}`)));
}

// Highlight the section being read in the section list. Returns pick(id), which highlights a clicked section
// until the reader scrolls: the last sections may be too near the page end to reach the reading band.
function trackSection(toc, root) {
  const links = new Map([...toc.querySelectorAll("a")].map((a) => [`paper-${a.dataset.section}`, a]));
  const mark = (current) => links.forEach((a, id) => (id === current ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
  let picked = false;
  mark("paper-A"); // until a section reaches the reading band
  const visible = new Set();
  const sectionObserver = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id);
    const first = [...links.keys()].find((id) => visible.has(id));
    if (first && !picked) mark(first);
  }, { rootMargin: "-30% 0px -60% 0px" });
  root.querySelectorAll(".paper-facet").forEach((el) => sectionObserver.observe(el));
  const listeners = new AbortController();
  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) {
    window.addEventListener(type, () => { picked = false; }, { passive: true, signal: listeners.signal });
  }
  onLeave(() => { sectionObserver.disconnect(); listeners.abort(); });
  return (id) => { picked = true; mark(id); };
}
