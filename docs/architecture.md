# Architecture: current and proposed

## Current

```mermaid
flowchart LR
  subgraph build["Offline (Python, make reproduce)"]
    RAW["data/raw: HiK xlsx, network.json, 3 PDFs"] --> HX[hik_extract.py] --> HIK[(hik_im.json 178 KB)]
    PDF[PDFs] --> CQ[check_quotes.py]
    PDF --> CF[crop_figures.py] --> FIG[(figures.json + assets/figures)]
    ST[(studies.json 81 KB<br/>facts + verdicts + rubric + synthesis + glance + lab)] --> CQ
    ST --> EX[export.py] --> OUT[(studies.csv / .jsonld)]
  end
  subgraph browser["Browser (static ES modules)"]
    APP[app.js: boot + router + top bar]
    CORE["core.js: D, items, ui, hooks (global mutable)"]
    PANEL[panel.js] ; PARTS[parts.js] ; DOM[dom.js h/icon]
    VIEWS["views/*: 8 renderers"] ; CH[charts.js]
    ST --> APP ; HIK --> APP ; RAW -. runtime fetch .-> APP ; FIG --> APP
    APP --> CORE ; APP --> VIEWS ; APP --> PANEL
    VIEWS --> CORE ; VIEWS --> PARTS ; PANEL --> CORE ; CORE -. hooks.route .-> APP
  end
```

## Proposed

```mermaid
flowchart LR
  subgraph data["data/ (one schema, validated)"]
    P[papers/*.json<br/>FACTS: items, quote, loc] --- I[interpretation.json<br/>verdicts, rubric, differences, synthesis]
    V[lab.json: numbers + src ids]
    S[schema/*.json]
  end
  subgraph ci["CI (.github/workflows)"]
    S --> VAL[validate schema + ref integrity] --> Q[check_quotes] --> D[deploy Pages]
  end
  subgraph app["js/"]
    STORE["store.js: load(lazy), index, selectors<br/>itemsOf(study), item(id)"]
    ROUTER["router.js: hash state + subscribe"]
    VIEWSX["views/*: pure (root, ctx)"]
    PANELX[panel.js subscribes to router]
    P --> STORE ; I --> STORE ; V --> STORE
    STORE --> VIEWSX ; ROUTER --> VIEWSX ; ROUTER --> PANELX ; STORE --> PANELX
  end
```
