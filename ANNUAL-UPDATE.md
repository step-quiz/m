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

## 2. Florence sessions

1. Upload the student sheet to Drive and add it to the catalogue (`origin: "florence"`).
2. Add the session to `SESSIONS` (`florence-data.js`): `cataleg`, one-line `nucli`, related CB
   questions. The session number comes from the document's internal title (`ESO4_S01` → `F_4ESO_S01`).
3. Add `RELACIONS` with sessions it leads to, with the reason.
4. Add it to the threads it develops (step 4 below). Without this it only shows up under «Per sessió».

## 3. Focus activities

`python3 divideix_focus.py "<file>.docx"` splits the block's DOCX into one document per activity and
writes the entries to paste into `FOCUS`. Review `conflicte`: it must read well after «Error típic
que treballa:». Upload the PDFs to Drive, add them to the catalogue (`type: "focus"`, `notes` starting with
the misconception) and list each id in the `focus` field of its threads.

## 4. Threads

This is the step that is easy to forget, because nothing breaks. For each new session, look for
existing threads that describe its `nucli` before creating one. A session may serve an item of
another course («Quadrats inclinats», 3rd ESO, develops Pythagoras for 2nd): that is intended.
New threads need `label` and at least one entry in `CONTINGUT_PIPELINE`; `activitats` links them to
the catalogue. Known gaps: logarithms, scientific notation, numeral systems, order of operations.
