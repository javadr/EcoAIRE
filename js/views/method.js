// Method: how the app was built, limits, AI disclosure, references and the data files.
import { h } from "../dom.js";
import { doiHref } from "../dom.js";

const FILES = [
  ["data/studies.json", "Every extracted item, appraisal, synthesis and difference; the UI renders this file"],
  ["data/export/studies.csv", "One row per quote"],
  ["data/export/studies.jsonld", "ORKG-style linked data"],
  ["data/hik_im.json", "The 208 rows of the Hi-K Invasional meltdown sheet"],
];

export function renderMethod(root, data) {
  const m = data.method;
  const ref = (text, doi) => h("li", {}, text, " ", h("a", { href: doiHref(doi), target: "_blank", rel: "noopener" }, `doi:${doi}`));
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Method"),
      h("p.intro", {}, "How the three studies were chosen, read and compared.")),
    h("ol.method-steps", {}, m.steps.map((s) => h("li", {}, h("b", {}, s.title), h("p", {}, s.text)))),
    h("section", { "aria-labelledby": "lim-t" }, h("h3.sub-title", { id: "lim-t" }, "Limits"), h("p", {}, m.limits)),
    h("section", { "aria-labelledby": "ai-t" }, h("h3.sub-title", { id: "ai-t" }, "AI-assisted tools"), h("p", {}, m.ai)),
    h("section", { "aria-labelledby": "refs-t" }, h("h3.sub-title", { id: "refs-t" }, "References"),
      h("ul.plain", {},
        ref(data.hypothesis.origin.citation, data.hypothesis.origin.doi),
        data.studies.map((st) => ref(`${st.authors} (${st.year}). ${st.title}. ${st.journal}.`, st.doi)))),
    h("section", { "aria-labelledby": "files-t" }, h("h3.sub-title", { id: "files-t" }, "Data files"),
      h("ul.plain", {}, FILES.map(([f, t]) => h("li", {}, h("a", { href: f, download: true }, f), ` · ${t}`))),
      h("p", {}, "Every quote is checked against its PDF page by ", h("code", {}, "scripts/check_quotes.py"), "; ", h("code", {}, "make reproduce"), " rebuilds everything. The three papers are open access and served from this repository under their CC licences.")));
}
