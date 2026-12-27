// Loaded data and the item index. No DOM code, no URL state (that is router.js).
export const D = {};            // loaded data, filled once by load()
export const items = new Map(); // item id -> {item, paper, study}
export const studyOf = (id) => D.studies.find((x) => x.id === id);

// Every citable item of one study, in display order.
export const itemsOf = (st) => [...st.H, ...Object.values(st.O).flat(), ...st.C, ...st.E.items, ...st.appraisal];

export async function load() {
  const urls = ["data/studies.json", "data/hik_im.json", "data/raw/hik-network.json", "data/figures.json", "data/quote_boxes.json"];
  const [data, hikData, net, figs, boxes] = await Promise.all(urls.map((u) => fetch(u).then((r) => {
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return r.json();
  })));
  Object.assign(D, { data, studies: data.studies, hik: new Map(hikData.rows.map((r) => [r.row, r])), hikRows: hikData.rows, net, figs, boxes });
  // Register every citable item once so deep links, the Differences view and the Lab work from any view.
  data.studies.forEach((st) => itemsOf(st).forEach((it) => items.set(it.id, { item: it, paper: st.id, study: st })));
  [...data.hypothesis.items, ...data.lab.sources].forEach((it) => items.set(it.id, { item: it, paper: it.paper, study: studyOf(it.paper) }));
}
