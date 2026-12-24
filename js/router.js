// URL-hash state and navigation. The hash is the single source of truth, e.g. #view=context&fw=1,
// #view=compare&item=A-E2, #view=paper&paper=beggel2016 (old #A-E2 still works). No DOM code.
import { ROUTES } from "./constants.js";
import { D, items } from "./store.js";

const listeners = new Set();
const leavers = [];
let trigger = null; // the button that opened the source panel, to return focus to it

export const subscribe = (fn) => listeners.add(fn);
export const notify = () => listeners.forEach((fn) => fn());

// A view calls onLeave(fn) while rendering to release observers etc.; the app runs them before the next render.
export const onLeave = (fn) => leavers.push(fn);
export const runLeave = () => leavers.splice(0).forEach((fn) => fn());

export function readState() {
  let raw = location.hash.slice(1);
  try { raw = decodeURIComponent(raw); } catch { /* a cut-off link ("100%"): URLSearchParams reads it as it is */ }
  if (items.has(raw)) return new URLSearchParams({ view: "compare", item: raw });
  const st = new URLSearchParams(raw);
  if (!ROUTES.includes(st.get("view"))) st.set("view", "briefing");
  if (st.get("view") === "paper" && !D.studies.some((x) => x.id === st.get("paper"))) st.set("view", "briefing");
  return st;
}

// Merge a patch into the hash state. Empty values are dropped.
export function setState(patch) {
  const st = readState();
  for (const [k, v] of Object.entries(patch)) v ? st.set(k, v) : st.delete(k);
  const hash = `#${st.toString()}`;
  if (hash === location.hash) return;
  history.replaceState(null, "", hash);
  notify();
}

export const openItem = (id, el) => { trigger = el; setState({ item: id }); };
export function closeItem() {
  setState({ item: "" });
  trigger?.focus();
}
export const hasTrigger = () => trigger !== null;
export const defaultTrigger = (el) => { trigger ??= el ?? null; };
