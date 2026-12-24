# Backlog and decisions

## Decided: do not reopen without a new reason

| Decision | Reason |
|---|---|
| No publishing to GitHub from the browser (API token) | Credential handling and risk. The download–upload cycle stays. |
| No announcement of result counts to screen readers | Owner's decision. |
| No shared ratings, comments or student evidence | Needs a backend. The site stays static. |
| ESO only | Owner, Dec 2026. Batxillerat needs its own subject field and a new-model PAU bank. |
| Department only: Drive files keep requiring the school account | Owner, Dec 2026. |
| No syllabus editor, no make-up exam generator | Removed Dec 2026. Exams: <https://github.com/step-quiz/recu>. |
| No Drive link checker, no course calendar, no «propose a material» form | Owner, Dec 2026. |
| One catalogue card per activity, with all its documents inside | Owner, 2026-12-24. Avoids four or five cards per session. |
| No message to Florence about the errors found in their documents | Owner, 2026-12-24. |
| Syllabus hours below the yearly total are correct | Trips, workshops and special days take the rest. |

## Pending ideas

| Id | Idea | Main cost |
|---|---|---|
| G1 | Teacher guide per Florence task: Florence now supplies one for the sessions of a block; the others still have none | Writing |
| M4 | The centre's own station activities for blocks 1 and 2 as catalogue cards | Waiting for the owner's files |
| S1 | Published sequences: ordered materials with rationale and final product. `classe.html` already covers building and sharing a list | Writing |
| N5b | CB questions inside «La meva classe», not only materials | Small, code |
| D1 | Support / consolidation / extension levels in the catalogue | Classifying |
| F1 | Official competences and *sabers* (Decret 175/2022) in the vocabulary | Classifying |
| AV1 | Rubrics per rich task | Writing |
| CX1 | Real-life contexts and links with other subjects | Classifying |
| RM1 | Low-prep routines (Which one doesn't belong?, estimation) | Collecting |
| CB2 | Balance of senses in the current bank selection | Small, code |

Weigh every new option against the design brief: *keep it simple, nice, intuitive*.

## Log

- **2026-12-24**: Florence 2026-27, blocks 1 and 2. «Per sessió» became «Per bloc»; one card per
  activity with `recursos`; 3 new sessions, 5 new focus activities, 3 classroom tips; new documents
  registered with `fitxer` until their Drive links arrive (`posa_enllacos.py`).
- **2026-12-23**: full redesign after an audit (43 points answered by the owner). New home, bank,
  viewer, PDF and «La meva classe»; shared CSS and header; Florence data out of the HTML; one
  classification (threads) linking syllabus, CB and catalogue; validator and workflows extended.
  Removed: `repartiment.html`, `examen-recuperacio.html`, `alimentar-banc.html`, `cb-img/`.
- Earlier history: `git log`, and `MILLORES-TECNIQUES.md` / `ROADMAP-PEDAGOGIC.md` before that date.
