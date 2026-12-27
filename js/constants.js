// Constants shared by the views: facets, labels, icons, routes. No state, no DOM.
export const FACETS = [
  ["H", "Hypothesis", "What does the study claim?"],
  ["O", "Operationalization", "How is it tested?"],
  ["C", "Context", "Which conditions matter?"],
  ["E", "Evidence", "What did it find?"],
];
export const FACET_NAME = Object.fromEntries(FACETS.map(([k, n]) => [k, n]));
export const O_GROUPS = {
  facilitation_measure: "How the other invader is varied",
  response: "What is measured",
  design: "Design",
};
// Critical appraisal groups; basis "ours" marks our own reading or recomputation, "reported" what the paper states.
export const Q_GROUPS = { design: "Design and replication", analysis: "Statistical analysis", reporting: "Reporting checks", validity: "Validity" };
export const FACET_ICON = { Q: "binoculars", A: "clipboard-check", H: "lightbulb", O: "flask-conical", C: "map-pin", E: "list-checks", K: "users", R: "ruler" };
export const VERDICT = { supports: "Supports", neutral: "Neutral", contradicts: "Contradicts", mixed: "Mixed", untested: "Not tested" };
export const VERDICT_ICON = { supports: "circle-check", neutral: "circle-minus", contradicts: "circle-x", mixed: "circle-minus", untested: "circle-help" };
// Single-word tab labels (HIG tab-bars: "Use single words whenever possible"). [route, label, tooltip, icon]
export const VIEWS = [
  ["briefing", "Briefing", "The hypothesis in two minutes", "sprout"],
  ["compare", "Compare", "H-O-C-E side by side", "columns-3"],
  ["differences", "Differences", "Measurement vs meaning", "git-compare-arrows"],
  ["lab", "Lab", "Key numbers, re-plotted", "chart-column"],
  ["rubric", "Rubric", "Seven questions of meaning", "list-checks"],
  ["context", "Experts", "All 208 Hi-K sheet rows", "chart-scatter"],
  ["network", "Network", "Neighbouring hypotheses", "network"],
  ["method", "Method", "How this was built", "book-open"],
];
// Views reachable by URL but not in the tab bar: one page per study, and the story.
export const ROUTES = [...VIEWS.map(([v]) => v), "paper", "story"];
