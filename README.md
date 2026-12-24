# m — Mathematics material library (INS Miquel Tarradell)

Static web app at <https://m.step-quiz.net/> for the Mathematics department of a Catalan
secondary school. It indexes the department's ESO material (files live in Google Drive; this
repo only stores references), and connects the syllabus with Florence tasks and with the
official Catalan basic-competence tests (*proves CB*).

Audience: the department's own teachers. Drive files require the school account, by design.
Scope: ESO only (12–16). Batxillerat entries were retired in Dec 2026 (`arxiu/batxillerat.json`).

Stack: HTML + CSS + vanilla JS, no framework, no build, no backend. Hosted on Cloudflare
Pages, which publishes every commit on `main`. UI and code comments are in Catalan; Markdown is
in English.

## Pages

| File | Role |
|---|---|
| `index.html` | **Materials** (home). Course → topic → list, or free search. |
| `florence-cb.html` | **Florence i CB**. Pick a syllabus item, or a Florence block (one session per course) → task, focus activity, CB questions, catalogue material. |
| `banc-cb.html` | **Banc CB**. Filter the CB questions by topic; select, project, export to PDF. |
| `classe.html` | **La meva classe**. The teacher's ordered list of materials; printable and shareable by URL. |
| `404.html` | Served by Cloudflare for unknown paths. Without it, Pages answers `index.html` with status 200. |
| `afegir-material.html` | Catalogue editor. Edits `manifest.json` in memory and downloads it. |
| `extreu-json.html` | Proposes a catalogue entry for a PDF/DOCX with Gemini (the user's own API key). |
| `eliminar-curs.html` | Removes text such as «2025-26» from a PDF or DOCX, client-side. |

## Shared code and data

| File | Role |
|---|---|
| `common.css`, `common.js` | Design tokens and components; header, helpers, browser storage. Loaded by every page. |
| `materials.js` | Catalogue loading, material viewer, favourites. |
| `cb.js` | CB questions: loading, full-screen viewer, class tally, PNG and PDF export. |
| `eines.css` | Styles shared by the three editing tools only. |
| `manifest.json` | **Source of truth** of the catalogue: vocabulary, labels, topic blocks, entries. |
| `repartiment-data.js` | Syllabus: course → sense → topic → items. |
| `pipeline-data.js` | Didactic threads linking syllabus items, sessions, CB questions and catalogue topics. |
| `florence-data.js` | Florence blocks, sessions, relations between them, focus activities. |
| `cb-items.json` | CB questions. **Generated** by `genera_cb_items.py`; never edit by hand. |
| `cb-textos.js` | Hand-written CB texts: activity titles and one description per question. |
| `cb/data/` | Statement and question images. |
| `lib/` | Vendored libraries: pdf-lib, pdf.js, jszip, mammoth. No CDN is used. |
| `arxiu/` | Retired data. No page reads it. |
| `valida-dades.js` | Consistency checks. Run it after any change. |
| `posa_enllacos.py` | Fills in the Drive links of the documents that wait for one. |
| `genera_cb_items.py`, `divideix_focus.py` | Offline scripts for the yearly update. The one that cuts the test PDFs, `retalla_cb.py`, lives in the `cb` repo. |

## Run and check

```
node valida-dades.js          # exit code 1 on any error
python3 -m http.server 8000   # pages use fetch(): file:// does not work
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md): data contracts, URL contracts, invariants, traps.
- [`MAINTENANCE.md`](MAINTENANCE.md): recipes for everyday changes and for delivering a ZIP.
- [`ANNUAL-UPDATE.md`](ANNUAL-UPDATE.md): new CB tests and new Florence blocks.
- [`BACKLOG.md`](BACKLOG.md): pending ideas and decisions that must not be reopened.

<!-- atribucio-centre:inici -->

---

Material desenvolupat per **David Arso Civil** per al Departament de Matemàtiques de l'INS Miquel Tarradell.
Contingut sota CC BY-NC-SA 4.0, codi sota llicència MIT. Vegeu [`LLICENCIA.md`](LLICENCIA.md).

<!-- atribucio-centre:final -->
