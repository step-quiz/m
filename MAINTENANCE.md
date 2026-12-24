# Maintenance recipes

The owner (David) usually works from the GitHub web UI and uploads ZIPs to `_uploads/`. Give him
numbered steps, copy-paste blocks and what each step does.

## Publish a catalogue change

1. `afegir-material.html` → edit → «Descarrega manifest.json».
2. GitHub → repo root → *Add file* → *Upload files* → drop `manifest.json` → *Commit changes*.
3. Cloudflare publishes in about a minute. `valida.yml` e-mails him if something is inconsistent.

Editing the catalogue never touches Drive. To replace a document, use *Manage versions* in Drive:
the link stays the same and nothing changes here.

## Add a material

- With AI: `extreu-json.html` (needs a Gemini key) proposes the entry; paste the Drive link; it
  opens the editor with a review queue.
- By hand: editor → «Afegeix un material». Put the main topic first: it decides the order in lists.
- A web resource has `url` and `format: "web"` instead of `drive_id`.

- Several documents of the same activity (presentation, guide, adapted version…) are **one** card:
  editor → the card → «Altres documents» → «+ document».

## Fill in the Drive links

Documents waiting for a link carry `fitxer` in `manifest.json`; `node valida-dades.js` counts them.
Never ask the owner to copy links one by one:

1. He uploads the folder to Drive, opens it in Chrome, presses Ctrl+A, Ctrl+C, and pastes into a new
   Google Doc: Drive pastes one line per file, with its link. Then *File → Download → .docx*.
   Google Docs loads long lists lazily, so check that the last file is there.
2. `python3 posa_enllacos.py enllacos.docx`. It matches names ignoring accents, punctuation and
   extension, can be run again, and prints what is missing or unknown.
3. `node valida-dades.js` and deliver `manifest.json`.

## Add a topic

Editor → *Vocabulari* → *Temes* → «+ nou», then assign it to a block in *Blocs de temes*. A topic
without a block never reaches the home page; the validator reports it as an error.
If a syllabus thread should list its material, add the slug to `activitats` in `pipeline-data.js`.

## Change the syllabus

Edit `repartiment-data.js`. If items move within a topic, renumber the same key in
`CONTINGUT_PIPELINE`. Then run the validator: it catches positions out of range, not wrong ones,
so review the affected topic in `florence-cb.html`.

## Fix a CB image

Images in `cb/data/` are copies of `data/` in the `cb` repo. Fix them there too: otherwise
`genera_cb_items.py --imatges` brings the old one back.

## Deliver changes as a ZIP

1. Work from the current `main`. Run `node valida-dades.js` and test the pages you touched.
2. ZIP root = repo root. Include only changed files, plus:
   - `_versio.txt`: full hash of the commit you started from;
   - `_esborra.txt`: paths to delete, one per line (only if needed).
3. Workflow changes cannot travel in a ZIP. Hand them over as text to paste on github.com.
4. If the run goes red, its summary says why. Never tell him to rename the ZIP with «forca»
   without checking which files would be overwritten.

## Update a library

Replace the file in `lib/` with the same build from npm and test its page: pdf-lib (`cb.js`,
`eliminar-curs.html`), pdf.js and jszip (`eliminar-curs.html`), mammoth (`extreu-json.html`).
Gemini: `extreu-json.html` defaults to `gemini-flash-latest`, an alias Google keeps current.
