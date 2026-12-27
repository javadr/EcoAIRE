import { doiHref, h } from "../dom.js";

// ---- Hero: the definition is the headline ------------------------------------------

// The definition with each reading's phrase marked in place (the page's signature element).
export function markedDefinition(text, readings) {
  const parts = [];
  let rest = text;
  for (const r of [...readings].sort((a, b) => text.indexOf(a.phrase) - text.indexOf(b.phrase))) {
    const i = rest.indexOf(r.phrase);
    if (i < 0) continue;
    parts.push(rest.slice(0, i), h("mark.reading-mark", { "data-reading": r.id }, r.phrase));
    rest = rest.slice(i + r.phrase.length);
  }
  return [...parts, rest];
}

// Kept short so the comparison table starts on the first screen (ORKG / Apple compare pattern).
export function renderHypothesis(hyp) {
  document.getElementById("hypothesis").append(
    h("p.eyebrow", {}, hyp.name),
    h("h1.definition", { id: "hyp-title" }, markedDefinition(hyp.definition, hyp.readings)),
    h("p.attribution", {}, "Hi-Knowledge definition (",
      h("a", { href: hyp.definition_source.url }, "source"),
      "); the idea goes back to Simberloff & Von Holle 1999 (",
      h("a", { href: doiHref(hyp.origin.doi) }, "doi"),
      "). One sentence, two meanings: ",
      hyp.readings.map((r, i) => [i ? " and " : "", h("mark.reading-mark", { "data-reading": r.id }, r.label), ` (${r.text.replace(/\.$/, "").toLowerCase()})`]),
      "."),
    h("p.attribution", {}, "New to this? ", h("a", { href: "#view=briefing" }, "Start with the two-minute briefing"), "."),
  );
}
