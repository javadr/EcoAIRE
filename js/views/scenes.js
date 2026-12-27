// Briefing scenes: one small drawing per study, driven by the numbers in data/studies.json.
// Each plays once when it scrolls into view (start -> end); using a switch cancels that.
import { h, s } from "../dom.js";
import { onLeave } from "../router.js";
import { items } from "../store.js";
import { chip } from "../parts.js";

const cite = (...ids) => ids.map((id) => [" ", chip(id, items.get(id).item.loc)]);

// switches: [{ key, name, options: [[value, label], ...] }]; draw(view) updates the svg and returns the caption.
function scene(st, order, { switches, start, end, svg, draw }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = { ...(still ? end : start) };
  const caption = h("p.scene-cap");
  const buttons = [];
  const update = () => {
    buttons.forEach(([key, value, b]) => b.setAttribute("aria-pressed", String(view[key] === value)));
    caption.replaceChildren(...draw(view).flat(Infinity));
  };
  let timer;
  const stop = () => { seen.disconnect(); clearTimeout(timer); };
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    timer = setTimeout(() => { Object.assign(view, end); update(); }, 700 + order * 500);
  }, { threshold: .8 });

  const controls = switches.map(({ key, name, options }) => h("div.segmented", { role: "group", "aria-label": name },
    options.map(([value, label]) => {
      const b = h("button", { type: "button", id: `scene-${st.label}-${value}`, onclick: () => {
        stop();
        caption.setAttribute("aria-live", "polite"); // announce the reader's own changes, not the autoplay
        view[key] = value;
        update();
      } }, label);
      buttons.push([key, value, b]);
      return b;
    })));
  update();
  if (!still) seen.observe(svg);
  onLeave(stop);
  return h("div.scene", { "data-scene": st.label, "data-study": st.id }, controls, svg, caption);
}

// A: one mark per animal offered. Eaten natives become empty rings.
function tank(st, order, data) {
  const { rows } = data.lab.charts.find((c) => c.id === "lab-A");
  const prey = Array.from({ length: 40 }, (_, i) => s("rect", { class: "sc-prey", x: -5, y: -5, width: 10, height: 10,
    style: `--x:${24 + (i % 10) * 28}px;--y:${76 + Math.floor(i / 10) * 22}px;--d:${((i * 7) % 20) * 40}ms` }));
  const fish = s("g", { class: "sc-fish" }, s("path", { d: "M-26 0C-14-15 12-14 22-3L36-12V12L22 3C12 14-14 15-26 0Z" }), s("circle", { cx: -14, cy: -3, r: 2 }));
  const stones = s("g", { class: "sc-stones" }, Array.from({ length: 11 }, (_, i) =>
    s("ellipse", { cx: 22 + i * 25.6, cy: 151 - (i % 3) * 4, rx: 17, ry: 12 + (i % 2) * 4 })));
  const svg = s("svg", { viewBox: "0 0 300 170", "aria-hidden": "true" },
    s("rect", { class: "sc-water", x: 1, y: 8, width: 298, height: 161, rx: 8 }), stones, prey, fish);
  return scene(st, order, {
    svg,
    switches: [
      { key: "bed", name: "Shelter in the tank", options: [["shelter", "Shelter"], ["bare", "No shelter"]] },
      { key: "mix", name: "Animals in the tank", options: [["native", "Native only"], ["mixed", "With invader"]] },
    ],
    start: { bed: "shelter", mix: "native" },
    end: { bed: "shelter", mix: "mixed" },
    draw({ bed, mix }) {
      const row = rows.find((r) => r.label === (bed === "shelter" ? "Shelter" : "No shelter"));
      const p = row.points[mix === "mixed" ? 1 : 0];
      const eaten = Math.round((p.value * p.held) / 100);
      prey.forEach((el, i) => {
        el.dataset.kind = i < p.held ? "native" : "invader";
        // A fixed scatter (7 shares no factor with 20 or 40), so the eaten animals are not all in one corner.
        el.classList.toggle("eaten", i < p.held && (i * 7) % p.held < eaten);
      });
      svg.dataset.bed = bed;
      svg.dataset.mix = mix;
      return [h("b", {}, `${p.value}% of ${p.held} natives eaten`), ` (drawn as ${eaten}). `,
        bed === "shelter" ? "" : "Without shelter, adding the invader makes no significant difference. ",
        mix === "mixed" ? "Diamonds are the invaders; some were eaten too, which is not drawn." : "Circles are native amphipods, empty rings the eaten ones.",
        cite(row.src, "A-C6", ...(bed === "shelter" ? [] : ["A-E3"]))];
    },
  });
}

// B: direction only. The paper reports effect sizes, not amounts that could be drawn.
function plants(st, order, data) {
  const { conditions } = data.interactions.maps.find((m) => m.study === st.id);
  const SIGN = { up: "+", down: "−", none: "0" };
  const weed = s("g", { class: "sc-plant", style: "--x:52px;--y:140px" },
    s("path", { class: "sc-stem", d: "M0 0V-66M-14 0Q-12-28-24-48M14 0Q12-28 24-48" }),
    [[0, -66], [0, -44], [0, -22], [-23, -48], [-16, -24], [23, -48], [16, -24]].map(([x, y]) =>
      s("path", { class: "sc-leaf", d: `M${x} ${y}q-13-9-17-1q8 6 17 1q13-9 17-1q-8 6-17 1` })));
  const hyacinth = s("g", { class: "sc-plant", style: "--x:248px;--y:100px" },
    s("path", { class: "sc-stem", d: "M-8 2Q-12 20-7 34M0 2V40M8 2Q12 20 7 34" }),
    [-62, -30, 30, 62].map((a) => s("ellipse", { class: "sc-leaf", cx: 0, cy: -20, rx: 9, ry: 19, transform: `rotate(${a})` })),
    [[0, -46], [-5, -38], [5, -38], [0, -30]].map(([cx, cy]) => s("circle", { class: "sc-flower", cx, cy, r: 5 })));
  const arrows = s("g");
  const svg = s("svg", { viewBox: "0 0 300 170", "aria-hidden": "true" },
    s("rect", { class: "sc-water", x: 1, y: 100, width: 298, height: 69, rx: 8 }),
    s("path", { class: "sc-bank", d: "M1 169V138Q60 132 112 169Z" }), weed, hyacinth, arrows);
  const arrow = (a, y, dir) => s("g", { class: "sc-arrow", "data-sign": a.sign },
    s("path", { pathLength: 1, d: `M${150 - dir * 44} ${y}H${150 + dir * 44}` }),
    s("path", { class: "sc-head", d: `M${150 + dir * 36} ${y - 6}l${dir * 9} 6l${-dir * 9} 6` }),
    s("circle", { cx: 150, cy: y, r: 11 }), s("text", { x: 150, y: y + 5 }, SIGN[a.sign]));
  return scene(st, order, {
    svg,
    switches: [{ key: "stage", name: "Stage of invasion", options: [["arrival", "Arrival"], ["growth", "Patch growth"]] }],
    start: { stage: "arrival" },
    end: { stage: "growth" },
    draw({ stage }) {
      const all = conditions.find((c) => c.id === stage).arrows;
      const [there, back] = [["one", "two"], ["two", "one"]].map(([f, t]) => all.find((a) => a.from === f && a.to === t));
      hyacinth.dataset.size = there.sign;
      weed.dataset.size = back.sign;
      arrows.replaceChildren(arrow(there, 46, 1), arrow(back, 78, -1));
      return [there.text, cite(there.src), " ", back.text, cite(back.src), " ", h("b", {}, "Direction only, not to scale.")];
    },
  });
}

// C: one shell per lake; the circle is the attached mussels, its area to scale with the shell's.
function shells(st, order, data) {
  const { src, lakes } = data.briefing.papers[st.id].scene;
  const [RX, RY] = [28, 17];
  const g = s("g");
  const svg = s("svg", { viewBox: "0 0 300 170", "aria-hidden": "true" }, s("rect", { class: "sc-water", x: 1, y: 8, width: 298, height: 161, rx: 8 }), g);
  return scene(st, order, {
    svg,
    switches: [{ key: "by", name: "Dominant invader", options: [["zebra", "Zebra lakes"], ["quagga", "Quagga lakes"]] }],
    start: { by: "zebra" },
    end: { by: "quagga" },
    draw({ by }) {
      const shown = lakes.filter((l) => l.by === by);
      // New shells each time, not a morph: these are different lakes, not one lake before and after.
      g.replaceChildren(...shown.map((l, i) => {
        const r = Math.sqrt(l.value * RX * RY);
        return s("g", { transform: `translate(${150 + (i - (shown.length - 1) / 2) * 73} 104)` },
          s("ellipse", { class: "sc-shell", rx: RX, ry: RY }),
          s("path", { class: "sc-ridge", d: "M-20 3Q0-14 20 3M-12 7Q0-4 12 7" }),
          s("circle", { class: "sc-load", cy: -RY - r * .6, r, style: `--d:${i * 80}ms` }),
          s("text", { y: 36 }, l.label), s("text", { class: "sc-num", y: 51 }, `${l.value}×`));
      }));
      const v = shown.map((l) => l.value);
      return [h("b", {}, `Attached mussels weigh ${Math.min(...v)} to ${Math.max(...v)} times their host`),
        ` where ${by} mussels dominate (mean per lake). Areas are to scale. These are different lakes, not one lake before and after.`, cite(src)];
    },
  });
}

const SCENES = { beggel2016: tank, wundrow2012: plants, burlakova2014: shells };
export const studyScene = (st, order, data) => SCENES[st.id]?.(st, order, data);
