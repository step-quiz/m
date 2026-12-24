#!/usr/bin/env node
/* valida-dades.js — Comprova que les dades i les pàgines lliguen entre elles.
 *
 *     node valida-dades.js
 *
 * Sense dependències. Torna 1 si hi ha cap error i 0 si no; els avisos no fan
 * fallar res. L'executen les accions de GitHub abans de desar un ZIP i a cada
 * canvi (unzip-upload.yml i valida.yml).
 *
 * Gairebé cap d'aquests errors no fa petar el web: una proposta desapareix, una
 * imatge no carrega, i no se'n sap res fins que algú s'ho troba a classe.
 */
const fs = require('fs'), path = require('path');
const F = p => path.join(__dirname, p), hiEs = p => fs.existsSync(F(p));
const errors = [], avisos = [];
const err = m => errors.push(m), avis = m => avisos.push(m);
const repetits = l => [...new Set(l.filter((x, i) => l.indexOf(x) !== i))];

const llegeix = nom => { try { return fs.readFileSync(F(nom), 'utf8'); } catch (e) { err(`No es pot llegir ${nom}: ${e.message}`); return ''; } };
const json = nom => { try { return JSON.parse(llegeix(nom)); } catch (e) { err(`${nom} no és JSON vàlid: ${e.message}`); return null; } };
/* Els fitxers de dades són JS: s'avaluen com faria el navegador i en recollim les constants */
const constants = (nom, noms) => {
  try { return new Function(`${llegeix(nom)}\n;return {${noms}};`)(); }
  catch (e) { err(`${nom} no s'avalua: ${e.message}`); return null; }
};

const M = json('manifest.json'), CB = json('cb-items.json');
const R = constants('repartiment-data.js', 'SENTITS, REPARTIMENT'), P = constants('pipeline-data.js', 'PIPELINES, CONTINGUT_PIPELINE, GRUPS_FILS');
const FL = constants('florence-data.js', 'BLOCS, SESSIONS, RELACIONS, FOCUS'), T = constants('cb-textos.js', 'CB_TITOLS, CB_DESC');
const CURSOS = ['1ESO', '2ESO', '3ESO', '4ESO'];
if (!M || !CB || !R || !P || !FL || !T) { bolca(); process.exit(1); }

/* ═══ 1. Catàleg (manifest.json) ═══════════════════════════════════════ */
const TIPUS_DOC = [...(/const TIPUS_DOC = \{([^}]*)\}/.exec(llegeix('common.js')) || ['', ''])[1].matchAll(/(\w+):/g)].map(m => m[1]);
const V = M.vocabulary, fitxa = Object.fromEntries(M.files.map(f => [f.id, f]));
for (const id of repetits(M.files.map(f => f.id))) err(`Catàleg: l'id «${id}» és a més d'una fitxa`);
for (const f of M.files) {
  const q = `Catàleg, «${f.id || f.title}»`;
  if (!/^[a-z0-9-]+$/.test(f.id || '')) err(`${q}: l'id només pot tenir minúscules, números i guions`);
  if (!f.title) err(`${q}: no té títol`);
  if (!f.drive_id && !f.url && !f.fitxer) err(`${q}: no té ni drive_id ni url`);
  if (f.url && !/^https:\/\//.test(f.url)) err(`${q}: la url ha de començar per https://`);
  for (const [camp, clau] of [['format', 'format'], ['origin', 'origin'], ['type', 'type'], ['math_sense', 'math_sense'], ['courses', 'course'], ['activities', 'activity']])
    for (const v of [].concat(f[camp] || [])) if (!V[clau].includes(v)) err(`${q}: «${v}» no és al vocabulari (${clau})`);
  if (!f.format) err(`${q}: no té format`);
  if (!(f.courses || []).length) avis(`${q}: no té curs, i no sortirà quan es triï un curs`);
  if (!f.type) avis(`${q}: no té tipus`);
  if (f.lang && f.lang !== 'es') err(`${q}: lang només pot ser «es»; el català no es marca`);
  (f.recursos || []).forEach((r, i) => {
    const qr = `${q}, recurs ${i + 1} (${r.nom || r.tipus})`;
    if (!TIPUS_DOC.includes(r.tipus)) err(`${qr}: «${r.tipus}» no és cap tipus de recurs (TIPUS_DOC, a common.js)`);
    if (!r.drive_id && !r.url && !r.fitxer) err(`${qr}: no té ni drive_id, ni url, ni fitxer`);
    if (r.url && !/^https:\/\//.test(r.url)) err(`${qr}: la url ha de començar per https://`);
    if (r.abans && fitxa[r.abans]) err(`${qr}: «${r.abans}» encara és una fitxa del catàleg`);
  });
  if (/^(el |la )?teorema de pitágoras/i.test(f.title)) avis(`${q}: en català és «Pitàgores»`);
}
for (const id of repetits(M.files.map(f => f.drive_id).filter(Boolean))) avis(`Catàleg: dues fitxes porten el mateix fitxer del Drive (${M.files.filter(f => f.drive_id === id).map(f => f.id).join(', ')})`);
// «fitxer» és el nom d'un document que s'ha d'enllaçar: posa_enllacos.py el canvia pel drive_id
const pendents = [...new Set(M.files.flatMap(f => [f, ...(f.recursos || [])]).map(x => x.fitxer).filter(Boolean))];
if (pendents.length) avis(`Catàleg: ${pendents.length} documents esperen l'enllaç del Drive i encara no surten al web (el primer, «${pendents[0]}»)`);
const enBlocs = M.activity_blocks.flatMap(b => b.items);
for (const t of V.activity) if (!enBlocs.includes(t)) err(`El tema «${t}» no és a cap bloc: no sortiria a la portada`);
for (const t of enBlocs) if (!V.activity.includes(t)) err(`El bloc de temes porta «${t}», que no és al vocabulari`);
for (const t of repetits(enBlocs)) err(`El tema «${t}» és a més d'un bloc`);
for (const v of Object.values(V).flat()) if (!M.vocabulary_labels[v]) avis(`«${v}» no té nom visible (vocabulary_labels)`);

/* ═══ 2. Preguntes CB (cb-items.json, cb/data/ i cb-textos.js) ═════════ */
const preguntes = CB.blocks.flatMap(b => b.questions), pregunta = Object.fromEntries(preguntes.map(q => [q.id, q]));
for (const id of repetits(preguntes.map(q => q.id))) err(`Banc CB: l'id ${id} es repeteix`);
const falten = [...new Set(CB.blocks.flatMap(b => [b.enunciat, ...b.questions.map(q => q.img)]))].filter(i => !hiEs(CB.image_base + i));
if (falten.length) err(`Banc CB: falten ${falten.length} imatges a ${CB.image_base} (la primera, ${falten[0]}). Es copien amb genera_cb_items.py --imatges`);
for (const q of preguntes) {
  if (!/p\d+\.png$/.test(q.img)) err(`Banc CB, pregunta ${q.id}: del nom de la imatge («${q.img}») no se'n pot treure el número oficial`);
  if (q.pistes.length !== 4 || !(q.correcta >= 0 && q.correcta < 4)) err(`Banc CB, pregunta ${q.id}: calen quatre opcions i una de correcta`);
  if (!T.CB_DESC[q.id]) err(`cb-textos.js: la pregunta ${q.id} no té descripció (CB_DESC)`);
}
for (const id of Object.keys(T.CB_DESC)) if (!pregunta[id]) avis(`cb-textos.js: CB_DESC descriu la pregunta ${id}, que no existeix`);
const proves = {};
for (const b of CB.blocks) proves[b.nivell + b.any] = (proves[b.nivell + b.any] || 0) + 1;
for (const [prova, n] of Object.entries(proves)) {
  const suma = (T.CB_TITOLS[prova] || []).reduce((a, [, k]) => a + k, 0);
  if (suma !== n) err(`cb-textos.js: CB_TITOLS['${prova}'] reparteix ${suma} enunciats, i la prova en té ${n}`);
}

/* ═══ 3. Florence (florence-data.js) ═══════════════════════════════════ */
const sessio = Object.fromEntries(FL.SESSIONS.map(s => [s.id, s])), focus = Object.fromEntries(FL.FOCUS.map(f => [f.id, f]));
for (const id of repetits([...FL.SESSIONS, ...FL.FOCUS].map(x => x.id))) err(`florence-data.js: l'id ${id} es repeteix`);
for (const x of [...FL.SESSIONS, ...FL.FOCUS]) {
  const f = fitxa[x.cataleg];
  if (!CURSOS.includes(x.curs)) err(`${x.id}: curs desconegut («${x.curs}»)`);
  if (!f) err(`${x.id}: la fitxa «${x.cataleg}» no és al catàleg`);
  else if (f.title !== x.titol) avis(`${x.id}: es diu «${x.titol}» a florence-data.js i «${f.title}» al catàleg`);
}
for (const s of FL.SESSIONS) {
  const ids = [3, 2, 1].flatMap(p => s.cb[p] || []);
  for (const id of ids) if (!pregunta[id]) err(`${s.id}: la pregunta CB ${id} no existeix`);
  for (const id of repetits(ids)) err(`${s.id}: la pregunta CB ${id} es repeteix`);
}
const blocs = Object.fromEntries(FL.BLOCS.map(b => [b.id, b]));
for (const id of repetits(FL.BLOCS.map(b => b.id))) err(`BLOCS: el bloc ${id} es repeteix`);
for (const b of FL.BLOCS) {
  if (!R.SENTITS[b.sentit]) err(`Bloc ${b.id}: «${b.sentit}» no és cap sentit`);
  for (const f of b.fils) if (!P.PIPELINES[f]) err(`Bloc ${b.id}: el fil «${f}» no existeix`);
  for (const t of b.temes) if (!V.activity.includes(t)) err(`Bloc ${b.id}: «${t}» no és cap tema del catàleg`);
  for (const c of CURSOS) {
    const n = FL.SESSIONS.filter(s => s.bloc === b.id && s.curs === c).length;
    if (n > 1) err(`Bloc ${b.id}: hi ha ${n} sessions de ${c}, i la pàgina només n'ensenya una`);
  }
}
for (const x of [...FL.SESSIONS, ...FL.FOCUS]) if (x.bloc && !blocs[x.bloc]) err(`${x.id}: el bloc «${x.bloc}» no és a BLOCS`);
for (const [a, b, text] of FL.RELACIONS) {
  for (const x of [a, b]) if (!sessio[x]) err(`RELACIONS: la sessió ${x} no existeix`);
  if (!text) avis(`RELACIONS: ${a} i ${b} no diuen per què es relacionen`);
}

/* ═══ 4. Fils didàctics (pipeline-data.js) ═════════════════════════════ */
for (const [id, p] of Object.entries(P.PIPELINES)) {
  const q = `Fil «${id}»`;
  if (!p.label) err(`${q}: no té label`);
  for (const [s, pes] of p.florence || []) {
    if (!sessio[s]) err(`${q}: la sessió ${s} no existeix`);
    if (![1, 2, 3].includes(pes)) err(`${q}: l'encaix de ${s} ha de ser 1, 2 o 3`);
  }
  for (const c of p.cb || []) if (!pregunta[c]) err(`${q}: la pregunta CB ${c} no existeix`);
  for (const f of p.focus || []) if (!focus[f]) err(`${q}: l'activitat focus ${f} no existeix`);
  for (const t of p.activitats || []) if (!V.activity.includes(t)) err(`${q}: «${t}» no és cap tema del catàleg`);
  for (const x of repetits([...(p.florence || []).map(x => x[0]), ...(p.cb || []), ...(p.focus || [])])) err(`${q}: ${x} es repeteix`);
}
const ambFil = new Set(Object.values(P.PIPELINES).flatMap(p => p.cb || []));
const senseFil = preguntes.filter(q => !ambFil.has(q.id)).map(q => q.id);
if (senseFil.length) avis(`${senseFil.length} preguntes CB no són a cap fil, i al banc no surten per tema: ${senseFil.join(', ')}`);
for (const f of FL.FOCUS) if (!Object.values(P.PIPELINES).some(p => (p.focus || []).includes(f.id))) avis(`L'activitat focus ${f.id} no és a cap fil: cap contingut no la proposarà`);
for (const id of Object.keys(P.GRUPS_FILS)) if (!P.PIPELINES[id]) err(`GRUPS_FILS: el fil «${id}» no existeix`);
if (!P.GRUPS_FILS[Object.keys(P.PIPELINES)[0]]) err('GRUPS_FILS: el primer fil de PIPELINES ha de començar un grup');

const continguts = {};
for (const c of CURSOS) for (const b of R.REPARTIMENT[c].blocs) for (const t of b.temes) {
  const clau = `${c}|${b.sentit}/${t.id}`;
  if (continguts[clau]) err(`repartiment-data.js: el tema «${clau}» hi és dos cops, i el segon tapa el primer`);
  continguts[clau] = t.continguts;
}
const usats = new Set();
for (const [clau, mapa] of Object.entries(P.CONTINGUT_PIPELINE)) {
  if (!continguts[clau]) { err(`CONTINGUT_PIPELINE: «${clau}» no és cap tema del repartiment`); continue; }
  for (const [pos, fils] of Object.entries(mapa)) {
    if (!continguts[clau][pos - 1]) err(`CONTINGUT_PIPELINE: «${clau}» no té cap contingut ${pos}`);
    for (const f of fils) { usats.add(f); if (!P.PIPELINES[f]) err(`CONTINGUT_PIPELINE: «${clau}», ${pos}: el fil «${f}» no existeix`); }
  }
}
// Un fil sense cap contingut és volgut si surt per un bloc («inequacions»: no és al repartiment)
for (const f of Object.keys(P.PIPELINES)) if (!usats.has(f) && !FL.BLOCS.some(b => b.fils.includes(f))) avis(`El fil «${f}» no el fa servir cap contingut`);

/* ═══ 5. Pàgines: enllaços, scripts i noms repetits ════════════════════ */
const sintaxi = (nom, codi) => { try { new Function(codi); } catch (e) { err(`${nom}: ${e.message}`); } };
const nomsDe = codi => [...codi.matchAll(/^(?:async )?(?:const|let|var|function|class) +(\w+)/gm)].map(m => m[1]);
const comuns = fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'valida-dades.js');
for (const f of comuns) sintaxi(f, llegeix(f));
const pagines = fs.readdirSync(__dirname).filter(f => f.endsWith('.html'));
if (!pagines.includes('404.html')) err('Falta 404.html: Cloudflare tornaria la portada per a qualsevol adreça equivocada');
for (const pag of pagines) {
  const html = llegeix(pag), codi = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  sintaxi(pag, codi);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1].replace(/^\//, ''));
  // Un nom declarat dos cops amb const o let atura tota la pàgina
  const propis = nomsDe(codi), delsScripts = scripts.filter(s => comuns.includes(s)).flatMap(s => nomsDe(llegeix(s)));
  for (const n of repetits([...propis, ...delsScripts])) err(`${pag}: «${n}» es declara dos cops (a la pàgina o als scripts que carrega)`);
  const enllacos = [...html.matchAll(/(?:href|src)="([^"$#?]+)/g)].map(m => m[1]).filter(u => !/^(https?:|data:|mailto:|\/$)/.test(u));
  for (const u of new Set(enllacos)) if (!hiEs(u.replace(/^\//, ''))) err(`${pag}: enllaça ${u}, que no existeix`);
}
for (const f of comuns) for (const m of llegeix(f).matchAll(/'([\w-]+\.(?:html|json|css|js))[?']/g)) if (!hiEs(m[1]) && !hiEs('lib/' + m[1])) err(`${f}: fa servir ${m[1]}, que no existeix`);

/* ═══ Resultat ═════════════════════════════════════════════════════════ */
function bolca() {
  errors.forEach(e => console.log('  ERROR  ' + e));
  avisos.forEach(a => console.log('  avís   ' + a));
  if (!errors.length) console.log(avisos.length ? '\n  Cap error.' : '  Tot lliga.');
}
console.log('\n── Comprovacions ──');
bolca();

const amb = c => Object.entries(continguts).filter(([k]) => k.startsWith(c)).reduce((a, [k, l]) => [a[0] + l.filter((x, i) => ((P.CONTINGUT_PIPELINE[k] || {})[i + 1] || []).length).length, a[1] + l.length], [0, 0]);
console.log('\n── El que hi ha ──');
console.log(`  Catàleg    ${M.files.length} materials: ${CURSOS.map(c => `${M.files.filter(f => f.courses.includes(c) || f.courses.includes('ESO')).length} de ${c[0]}`).join(', ')}`);
console.log(`  Banc CB    ${preguntes.length} preguntes en ${CB.blocks.length} enunciats, de ${Object.keys(proves).length} proves`);
console.log(`  Florence   ${FL.BLOCS.length} blocs, ${FL.SESSIONS.length} sessions i ${FL.FOCUS.length} activitats focus`);
console.log(`  Continguts amb tasca o preguntes: ${CURSOS.map(c => `${c[0]}: ${amb(c).join('/')}`).join(' · ')}`);
// Només per saber-ho: és normal que els blocs sumin menys hores que el curs
console.log(`  Hores previstes: ${CURSOS.map(c => `${c[0]}: ${R.REPARTIMENT[c].blocs.reduce((a, b) => a + b.hores, 0)} de ${R.REPARTIMENT[c].hores_any}`).join(' · ')}\n`);
process.exit(errors.length ? 1 : 0);
