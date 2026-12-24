# Annual update

New CB tests are published every June; Florence material arrives in blocks (I1, I2…) during the
year. Order matters: **CB → Florence → threads**. Run `node valida-dades.js` before and after.

## 1. CB tests

For each level (2nd and 4th ESO) the Department of Education publishes the test, the answer sheet
and a specification document. The last one gives sense, difficulty and key: transcribe, don't guess.

In the `cb` repo (source of truth of the questions):

1. `python3 retalla_cb.py <year>` cuts `pdfs/2eso_prova.pdf` and `pdfs/4eso_prova.pdf` into
   `noves/data/cb<nivell><any>e<N>.png` (statements) and `…p<M>.png` (questions; `M` is the official
   number). **Look at every cut**: remains of the next question, page footers and truncated figures
   have happened before.
2. Append the entries to `preguntes.json` with consecutive ids, keeping the rest of the file
   untouched. `dificultat`: bàsic 1, intermedi 2, superior 3. `indexCorrecte`: a = 0 … d = 3.
3. Write the four `pistes` (empty for the right option). They are teaching text: each one names the
   mistake behind that option. The bank, the tally and the PDF all show them.
4. Copy the images to `data/`.

Here:

5. `python3 genera_cb_items.py ../cb/preguntes.json cb-items.json --imatges ../cb/data`
6. `cb-textos.js`: add `CB_TITOLS['<nivell><any>']` (titles printed in the test, in order, with how
   many statements each one has) and one `CB_DESC` line per question: what it asks, in a few words.
7. `pipeline-data.js`: put every new question in at least one thread, by relevance. The validator
   lists the ones left out.
8. `florence-data.js`: add the ones that fit each session to `cb[3]`, `cb[2]` or `cb[1]`.
9. `manifest.json`: add the two `prova-cb-<nivell>-<any>` entries, copying last year's.

The year needs no code change: filters are built from the data.

Known exceptions: two-part True/False items don't fit the four-option format and are skipped. In
2026 the 4th ESO test merged «espacial» and «mesura» into one sense; the items were split by hand.

## 2. A Florence block

Since 2026-27 Florence delivers by block: one theme, one session per course (four), a few focus
activities, a presentation and two guides per session. **The original folder may contain
observation sheets with pupils' names: it must never reach this repo nor a shared folder.**

1. Read everything and compare it with `SESSIONS` and `FOCUS`: most sessions of a block already
   exist from an earlier year, sometimes with a new title.
2. Prepare a clean folder with only what teachers use, one file per document. Naming:
   `B1 2n Veure per créixer - Presentació.pdf` for sessions, `B2 1r focus El joc del 24 - Diapositives.pdf`
   for focus activities. Remove observation sheets, comments and author metadata.
3. `manifest.json`: one card per activity. Every new document goes in with `fitxer` = its exact
   name in that folder, the session sheet as the main document and the rest in `recursos`.
4. `florence-data.js`: add the block at the **top** of `BLOCS`, and `bloc` to its sessions.
5. New sessions and focus activities: sections 3 and 4 below.
6. The owner uploads the folder to Drive and sends back the links: see «Fill in the Drive links»
   in `MAINTENANCE.md`.

A centre's own activity for a block is a normal catalogue card whose topics are in the block's
`temes`: it appears under «Completa el bloc amb el nostre catàleg» with no further change.

## 3. Florence sessions

1. Add the student sheet to the catalogue (`origin: "florence"`).
2. Add the session to `SESSIONS` (`florence-data.js`): `cataleg`, one-line `nucli`, related CB
   questions. The session number comes from the document's internal title (`ESO4_S01` → `F_4ESO_S01`); if it has none, use the block (`F_4ESO_I2`).
3. Add `RELACIONS` with sessions it leads to, with the reason.
4. Add it to the threads it develops (section 5). Without this it only shows up under «Per bloc».

## 4. Focus activities

`python3 divideix_focus.py "<teacher sheet>.docx"` splits the block's DOCX into one PDF per activity
and writes the entries to paste into `FOCUS`; `python3 divideix_focus.py --diapositives "<slides>.pdf"`
splits the presentation. Look at every page: floating pictures and last lines may need a manual fix.
The teacher sheet is the main document of the card and the slides go in `recursos` (`diapositives`);
`florence-cb.html` offers the slides first. Review `conflicte`: it must read well after «Error típic
que treballa:». Add them to the catalogue (`type: "focus"`, `notes` starting with
the misconception) and list each id in the `focus` field of its threads.

## 5. Threads

This is the step that is easy to forget, because nothing breaks. For each new session, look for
existing threads that describe its `nucli` before creating one. A session may serve an item of
another course («Quadrats inclinats», 3rd ESO, develops Pythagoras for 2nd): that is intended.
New threads need `label` and at least one entry in `CONTINGUT_PIPELINE`; `activitats` links them to
the catalogue. Known gaps: logarithms, scientific notation, numeral systems.
