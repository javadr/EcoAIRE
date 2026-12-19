import { h } from "../dom.js";
import { monogram } from "../parts.js";

// ---- View: Rubric -----------------------------------------------------------

export function renderRubric(root, data) {
  const { rubric, studies } = data;
  const draft = /draft/i.test(rubric.status || "");
  root.replaceChildren(
    h("div.view-head", {},
      h("h2.section-title", {}, "Rubric"),
      h("p.intro", {}, "Seven questions that pin down what each study takes “invasional meltdown” to mean. ",
        "The rubric is our own reading, coded from the H-O-C-E items; the expert sheet has no equivalent.")),
    draft && h("p.draft", { role: "note" }, `Status: ${rubric.status}`),
    h("div.table-scroll", { tabindex: "0", role: "region", "aria-label": "Rubric table (scrolls sideways)" },
      h("table.rubric", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Question"),
          studies.map((st) => h("th", { scope: "col", "data-study": st.id }, monogram(st), " ", st.short)))),
        h("tbody", {}, rubric.dimensions.map((dim) => h("tr", {},
          h("th", { scope: "row" }, h("span.dim-label", {}, dim.label), h("span.dim-q", {}, dim.question)),
          studies.map((st) => h("td", { "data-study": st.id }, st.rubric[dim.id] || "–"))))),
        h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, h("span.dim-label", {}, "Agrees with the Hi-K verdict?")),
          studies.map((st) => h("td", { "data-study": st.id },
            h("p.agree", { "data-agree": st.hik_agreement.agree },
              h("strong", {}, `${st.hik_agreement.agree}. `), st.hik_agreement.note)))))),
    ),
  );
}
