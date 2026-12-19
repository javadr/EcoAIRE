// Constants, shared state and URL-hash state. No DOM code here.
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
export const VERDICT = { supports: "Supports", neutral: "Neutral", contradicts: "Contradicts" };
export const VERDICT_ICON = { supports: "circle-check", neutral: "circle-minus", contradicts: "circle-x" };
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
// Views reachable by URL but not in the tab bar: one page per study.
export const ROUTES = [...VIEWS.map(([v]) => v), "paper"];

export const items = new Map(); // item id -> {item, paper, study}
export const D = {};            // loaded data, filled once at boot
export const ui = { lastTrigger: null }; // the button that opened the source panel, to return focus to it
export const hooks = { route() {} };     // set by app.js; setState re-renders through it
export const studyOf = (id) => D.studies.find((x) => x.id === id);

// ---- URL state ------------------------------------------------------------

export function readState() {
  const raw = decodeURIComponent(location.hash.slice(1));
  if (items.has(raw)) return new URLSearchParams({ view: "compare", item: raw });
  const st = new URLSearchParams(raw);
  if (!ROUTES.includes(st.get("view"))) st.set("view", "briefing");
  if (st.get("view") === "paper" && !D.studies.some((x) => x.id === st.get("paper"))) st.set("view", "briefing");
  return st;
}

// Merge a patch into the hash state. Empty values are dropped.
export function setState(patch, { push = false } = {}) {
  const st = readState();
  for (const [k, v] of Object.entries(patch)) v ? st.set(k, v) : st.delete(k);
  const hash = `#${st.toString()}`;
  if (hash === location.hash) return;
  push ? history.pushState(null, "", hash) : history.replaceState(null, "", hash);
  hooks.route();
}
