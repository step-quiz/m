# Architecture

Read this before changing code or data. Figures are deliberately absent: run
`node valida-dades.js`, which prints the current ones.

## 1. Constraints

- Static files, no build, no backend, no CDN. Every page must work served from any origin.
- No student data anywhere in the repo or in shared URLs.
- Design brief from the owner: *keep it simple, nice, intuitive*. The main risk is
  overwhelming teachers. Prefer removing an option to adding one.
- Classic scripts, one global scope. A top-level `const`/`let` declared in two scripts loaded
  by the same page is a SyntaxError that kills the page. The validator detects it.
- Commit messages must never contain a CI-skip tag (Cloudflare would not publish the commit).

### Load order

```
<header id="cap" data-pagina="…"></header>
<script src="common.js"></script>     paints the header synchronously, no flash
… markup …
data files (repartiment-data, pipeline-data, florence-data, cb-textos)
materials.js and/or cb.js
inline page script
```

`cb.js` reads the globals `CB_TITOLS`, `CB_DESC`, `PIPELINES` and, if defined, `FOCUS`.
`404.html` uses absolute URLs and `data-arrel="/"` because it is served at any depth.

## 2. Data contracts

### `manifest.json`

```jsonc
{
  "version": 6,
  "generated": "YYYY-MM-DD",               // stamped by the editor
  "vocabulary": { "origin": [], "format": [], "course": [], "math_sense": [], "activity": [], "type": [] },
  "vocabulary_labels": { "<slug>": "Visible name" },
  "activity_blocks": [ { "key": "algebra", "label": "Àlgebra", "items": ["equacions", …] } ],
  "files": [ {
    "id": "stable-slug",                   // used in shared URLs: never rename
    "title": "…",                          // Catalan, even if the document is in Spanish
    "drive_id": "…",                       // or "url": "https://…" (web resources)
    "format": "pdf" | "doc" | "web",
    "origin": "…", "courses": ["2ESO"], "math_sense": "…",
    "activities": ["pitagores", …],        // topics; the FIRST one is the main topic (affects order)
    "type": "dossier" | "exercici" | "focus" | "prova-cb" | …,
    "notes": "One sentence shown on the card",
    "lang": "es",                          // only when the document is in Spanish
    "year": 2024,                          // optional, not displayed
    "fitxer": "B2 4t Connexions algebraiques - Fitxa individual.pdf",  // only while the document waits for its Drive link
    "recursos": [ {                        // optional: the other documents of the SAME activity
      "tipus": "presentacio" | "diapositives" | "resum" | "guia" | "adaptada" | "editable" | "imprimir" | "eina",
      "nom": "Peces per tallar amb làser", // optional, replaces the label of `tipus`
      "drive_id": "…",                     // or "url", or "fitxer" while pending
      "format": "doc",                     // optional: Google Docs/Slides preview instead of a Drive file
      "abans": "old-card-id"               // optional: id of a card that was merged into this one
    } ]
  } ]
}
```

- **One card per activity.** Presentation, guides, adapted versions… go in `recursos`, never in a
  card of their own. They are shown in array order; labels of `tipus`: `TIPUS_DOC` in `common.js`.
- **Pending documents.** `fitxer` holds the exact Drive file name and stands in for `drive_id` until
  the link is known. With both, the current link keeps working until the new version replaces it.
  The UI hides a document without link; a card whose main document is pending is hidden
  from every list, and `florence-cb.html` says that it is not in Drive yet. The validator counts
  them as a notice, not as an error. `posa_enllacos.py` swaps `fitxer` for `drive_id`.
- **`abans`** keeps old shared links, favourites and class lists alive: `materials.js` resolves the
  id to the parent card and opens that document (`cataleg.antics`, `idActual`, `docAntic`).
- Course `"ESO"` means «every ESO course». `SIEI`, `aula-acollida` and `primaria` have no button.
- What the UI calls *tema* is `vocabulary.activity`. The home page shows a topic only if it is in
  an `activity_blocks` entry **and** has material for the chosen course.
- Block colours are keyed by `activity_blocks[].key` in `index.html` (`COLORS`).
- `JSON.stringify(m, null, 2) + "\n"` round-trips the file byte for byte. Keep it that way.

### `repartiment-data.js`

`REPARTIMENT[course].blocs[] = { sentit, hores, temes: [{ id, label, hores, continguts: [text] }] }`.
Hours are what the department really expects to teach: blocks adding up to less than
`hores_any` is **correct** (trips, workshops, special days). Never «fix» them.

### `pipeline-data.js`

- `PIPELINES[threadId] = { label, nota?, florence: [[sessionId, fit 1–3]], cb: [questionId], focus?: [focusId], activitats?: [topicSlug] }`.
  `cb` goes from most to least relevant. `activitats` is the only link between syllabus and catalogue.
- `CONTINGUT_PIPELINE["<COURSE>|<sentit>/<topicId>"] = { <1-based position>: [threadId] }`.
  Positions index `continguts`: inserting or reordering items requires renumbering here.
  A missing entry is legitimate («no task nor practice yet»).
- `GRUPS_FILS`: first thread of each group of the bank's topic filter, in `PIPELINES` order.

### `florence-data.js`

- `BLOCS[] = { id: "I2", num: 2, titol, sentit, any, idea, fils: [threadId], temes: [topicSlug], oficial: url }`,
  newest first: the first one is what the page opens. `fils` decides where the block fits in each
  syllabus and which CB questions it offers; `temes`, which catalogue material completes it.
- `SESSIONS[] = { id: "F_<n>ESO_S<nn>", curs, titol, cataleg, nucli, cb: { 3: [], 2: [], 1: [] }, bloc?, consell? }`.
  `bloc` is a `BLOCS` id (at most one session per block and course); sessions of 2025-26 without a
  block have none. A session new in 2026-27 has the id `F_<n>ESO_<block>`, because Florence does
  not number it. `consell` is one classroom tip from the department, always anonymous.
  `cataleg` is a `manifest.json` id, the only place with the Drive link. `titol` must match its title.
- `RELACIONS[] = [sessionA, sessionB, reason]`, bidirectional.
- `FOCUS[] = { id: "FO_<n>ESO_<nn>", curs, bloc, titol, cataleg, conflicte }`: short activities that
  attack one misconception. Reached only through `PIPELINES[].focus`.

### CB questions: two different numbers

- `id` (1…N) is the global id in `cb-items.json`. Data files reference questions by it.
- The **official number** is what is printed in the image and what users must read. It is parsed
  from the image name (`cb2eso2024p18.png` → 18) into `q.num` by `cb.js`. Never show `id`.

`cb-items.json` is `{ labels, image_base, blocks: [{ id, nivell: "2eso"|"4eso", any, num, enunciat, questions: [{ id, img, sentit, dificultat 1–3, correcta 0–3, pistes[4] }] }] }`.
`pistes[k]` explains the misconception behind option `k` (empty for the right one).
`cb-textos.js` lives apart because `cb-items.json` is regenerated:
`CB_TITOLS["<nivell><any>"] = [[title, number of statements]]` in exam order, and `CB_DESC[id]`.

## 3. URL contracts (shared links: keep them working)

| Page | Parameters |
|---|---|
| `index.html` | `q`, `course`, `activity`, `type`, `origin`, `format`, `math_sense` (comma lists), `preferits=1`, `tot=1`, `open=<file id>`. Without `course`, the remembered course applies. The old `mode` is ignored. |
| `florence-cb.html` | `b=<block>&a=<course digit>`; or `c=<COURSE>` or `c=<COURSE>\|<sentit>/<topic>\|<position>`; or `s=<session>&a=<course digit>`. The old `S010` is read as `S10`. |
| `banc-cb.html` | `prova=2eso\|4eso`, `tema=<thread>`, `any`, `sentit`, `dif`, `sel=<id.id.id>`, `revisa=1` (show only the selected questions). |
| `classe.html` | `m=<id,id>`, `t=<title>`: a shared list. It never overwrites the visitor's own list unless they ask. |
| `afegir-material.html` | `#queue=<JSON array>` or `#new=<JSON object>`: hand-off from `extreu-json.html`. |

## 4. Browser storage

| Key | Content |
|---|---|
| `m:curs` | Course of the teacher's students, shared by all pages. `""` = all. |
| `m:preferits` | Array of file ids. |
| `m:classe` | `{ titol, ids }`. |
| `m:florence` | `contingut` or `sessions` (the «Per bloc» tab), last mode used in `florence-cb.html`. |
| `m:recompte` (sessionStorage) | `{ questionId: [A, B, C, D] }`, anonymous tallies. |

Legacy keys read once as fallback: `florence-cb.pref` and `material:ratings`. Go through
`memoria` (`common.js`): it degrades to in-memory when storage is blocked.

## 5. Behaviour that is easy to break

- **Search** (`index.html`): whole words, with Catalan singular/plural folding (`formes`); prefix
  match only for the last word; `EQUIVALENTS` maps *mcm*, *primer*…; one-letter typos are accepted
  only when nothing matches exactly. Rank: title > topic/type/course/origin > notes.
- **Results from other courses** go in a fold below the list, never mixed in.
- **History**: entering a list or opening the viewer pushes a state; filters replace it. «Back»
  must close the viewer without re-rendering the list, so that focus returns to the card.
- **Re-rendering** replaces `innerHTML`; `pinta()` restores focus by element id. Controls that can
  hold focus need a stable id.
- **Big question viewer** (`cb.js`): `encaixa()` picks stacked or side-by-side, whichever shows the
  images larger. The answer is hidden again on every question change: it is projected in class.
- **PDF** (`cb.js`): each statement once, then its selected questions; new page only when needed
  (images may shrink to 88 %). 2022 and 2023 exams use a smaller typeface, hence `escala()`.
  Helvetica/WinAnsi covers Catalan; a character outside WinAnsi in `pistes` would throw.
- **Documents in the viewer** (`materials.js`): `documents(card)` returns the main document plus the
  `recursos` that have a link; web ones open in a new tab. A tab change must not re-render the
  dialog header, or the keyboard focus is lost.
- **Dialogs** are native `<dialog>`; toasts must be appended inside the open dialog.
- `eliminar-curs.html` preselects only consecutive years, so that «2000-150» is not erased.

## 6. Style

`common.css` holds tokens and components. Rules: no text under 13 px, no text colour under
4.5:1 contrast, visible focus ring, works at 1366, 683 and 390 px and with the keyboard only.
UI copy is Catalan, second person singular («tu»), short.

## 7. Automation

- `unzip-upload.yml`: applies ZIPs pushed to `_uploads/`. Optional root files: `_versio.txt` (base
  commit; the run stops if any file changed since) and `_esborra.txt` (paths to delete). Runs the
  validator before committing. «forca» in the ZIP name skips both checks.
- `valida.yml`: runs the validator on every push. It cannot stop Cloudflare from publishing.
- Workflows can only be edited on github.com: Actions may not modify `.github/`.
