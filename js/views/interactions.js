// "Who affects whom": one small diagram per study, two invaders on top and the natives below (data.interactions).
// Arrows the chosen definition looks at are drawn heavy. Every sign opens its source; the list repeats it in words.
import { h, s } from "../dom.js";
import { openItem, setState } from "../router.js";
import { items, studyOf } from "../store.js";
import { chip, monogram } from "../parts.js";
import { pickedDefinition } from "./explorer.js";

const SIGN = { up: "+", down: "−", none: "0", untested: "?" };
// Arrow ends in a 300 x 200 box, between the node labels. Opposite arrows between the invaders run side by side.
const ENDS = {
  "one>two": [112, 26, 188, 26], "two>one": [188, 54, 112, 54],
  "one>native": [66, 70, 118, 150], "two>native": [234, 70, 182, 150],
};

export function interactionMaps(data, state) {
  const { note, signs, maps } = data.interactions;
  const { outcome } = pickedDefinition(data, state);
  return h("section", { "aria-labelledby": "ia-t" },
    h("h3.sub-title", { id: "ia-t" }, "Who affects whom"),
    h("p.intro", {}, "Heavy arrows are the ones your definition looks at: ",
      h("b", {}, outcome === "impact" ? "harm to native species" : "success of another invader"),
      ". Switch the condition to see which arrows change. Select a sign for its source."),
    h("ul.ia-key", { "aria-label": "Signs" }, Object.entries(signs).map(([k, text]) =>
      h("li", {}, h("span.ia-sign", { "data-sign": k, "aria-hidden": "true" }, SIGN[k]), text))),
    h("div.ia-grid", {}, maps.map((m) => mapCard(m, signs, outcome, state))),
    h("p.note", {}, note, " On arrows to natives, + means more harm; in C the two mussels are compared with each other."));
}

function mapCard(m, signs, outcome, state) {
  const st = studyOf(m.study);
  const key = `if${st.label}`;
  const cond = m.conditions.find((c) => c.id === state.get(key)) || m.conditions[0];
  const name = Object.fromEntries(m.nodes.map((n) => [n.id, n.label]));
  const arrows = cond.arrows.map((a) => ({ ...a, on: a.outcome === outcome, ends: ENDS[`${a.from}>${a.to}`] }));
  const sign = (a) => {
    const [x1, y1, x2, y2] = a.ends;
    const text = `${name[a.from]} to ${name[a.to]}: ${signs[a.sign]}. ${a.text}`;
    return h("button.ia-sign", { type: "button", "data-sign": a.sign, "data-def": text, "aria-label": `${text} Open source`, "aria-controls": "panel",
      style: `left:${(x1 + x2) / 6}%;top:${(y1 + y2) / 4}%`, onclick: (e) => openItem(a.src, e.currentTarget) }, SIGN[a.sign]);
  };
  return h("section.ia-card", { "data-study": st.id, "aria-label": `Interactions in ${st.short}` },
    h("p.brief-study", {}, monogram(st), h("b", {}, st.short)),
    h("p.explorer-q", { id: `${key}-q` }, m.question),
    h("div.segmented", { role: "group", "aria-labelledby": `${key}-q` }, m.conditions.map((c) =>
      h("button", { type: "button", id: `${key}-${c.id}`, "aria-pressed": String(c === cond), onclick: () => setState({ [key]: c.id }) }, c.label))),
    h("div.ia-map", {},
      s("svg", { viewBox: "0 0 300 200", "aria-hidden": "true" }, arrows.map(arrow)),
      m.nodes.map((n) => h("span.ia-node", { "data-node": n.id }, n.label)),
      arrows.map(sign)),
    h("ul.ia-list", {}, arrows.map((a) => h("li", { class: a.on ? "on" : null },
      h("span.ia-sign", { "data-sign": a.sign, "aria-hidden": "true" }, SIGN[a.sign]),
      h("span", {}, a.text, " ", chip(a.src, items.get(a.src).item.loc))))));
}

// A line with its own head, so the head takes the line's colour without per-colour markers.
function arrow(a) {
  const [x1, y1, x2, y2] = a.ends;
  const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return s("g", { class: `ia-arrow${a.on ? " on" : ""}`, "data-sign": a.sign },
    s("line", { x1, y1, x2, y2 }),
    s("path", { d: "M-9,-5 L1,0 L-9,5", transform: `translate(${x2} ${y2}) rotate(${deg})` }));
}
