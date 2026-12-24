/* materials.js — El catàleg (manifest.json), el visor de materials i els preferits.
 * El carreguen index.html, classe.html i florence-cb.html, després de common.js.
 */
const cataleg = { files: [], blocs: [], etiquetes: {}, perId: {}, antics: {} };

async function carregaCataleg() {
  const r = await fetch('manifest.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`manifest.json: HTTP ${r.status}`);
  const m = await r.json();
  cataleg.files = m.files.filter(enllacMaterial);   // les que encara no tenen el document al Drive no surten a cap llista
  cataleg.blocs = m.activity_blocks;
  cataleg.etiquetes = m.vocabulary_labels;
  cataleg.perId = Object.fromEntries(m.files.map(f => [f.id, f]));
  cataleg.antics = Object.fromEntries(m.files.flatMap(f => (f.recursos || []).filter(r => r.abans).map(r => [r.abans, f.id])));
  const pref = [...preferits.llegeix()], c = classe.llegeix(), vell = id => cataleg.antics[id];
  if (pref.some(vell)) memoria.desa('m:preferits', idsActuals(pref));
  if (c.ids.some(vell)) classe.desa({ ...c, ids: idsActuals(c.ids) });
}
/* Algunes versions (adaptada, editable…) havien estat una fitxa a part. Ara són un recurs
   d'una altra, i el seu id vell («abans») continua servint als enllaços i a les llistes. */
const idActual = id => cataleg.antics[id] || id;
const idsActuals = ids => [...new Set(ids.map(idActual))];

/* ─── DOCUMENTS D'UNA FITXA ───────────────────────────────────────── */
/* El document principal i, si n'hi ha, els recursos: presentació, guia, versió adaptada…
   Els que encara no tenen enllaç (només «fitxer») no hi surten. */
const nomPrincipal = f => f.type === 'focus' ? 'Fitxa docent' : f.origin === 'florence' ? "Fitxa de l'alumnat" : 'Document';
const documents = f => [{ ...f, tipus: 'principal', nom: nomPrincipal(f) }, ...(f.recursos || []).map(r => ({ ...r, nom: r.nom || TIPUS_DOC[r.tipus] }))].filter(enllacMaterial);
/* El lloc que ocupa, entre els documents, el que abans era la fitxa «id» */
const docAntic = id => Math.max(0, documents(cataleg.perId[idActual(id)]).findIndex(d => d.abans === id));

const etiqueta = v => cataleg.etiquetes[v] || v;
/* Una fitxa marcada «ESO» serveix per a tots els cursos */
const esDelCurs = (f, curs) => !curs || f.courses.includes(curs) || f.courses.includes('ESO');
const cursosDe = f => f.courses.includes('ESO') ? "tota l'ESO" : enumera(f.courses.map(c => CURSOS[c] || etiqueta(c))) + " d'ESO";
/* «Dossier · PDF · en castellà» o «Exercici · 6 documents» */
function queEs(f) {
  const n = f.recursos ? documents(f).length : 1;
  return [etiqueta(f.type), n > 1 ? `${n} documents` : f.format === 'web' ? '' : etiqueta(f.format), f.lang === 'es' ? 'en castellà' : '']
    .filter(Boolean).join(' · ');
}

function enllacMaterial(f) {
  if (f.url) return /^https?:\/\//.test(f.url) ? f.url : null;
  if (!f.drive_id) return null;
  const id = encodeURIComponent(f.drive_id);
  return f.format === 'doc' ? `https://docs.google.com/document/d/${id}/edit` : `https://drive.google.com/file/d/${id}/view`;
}
const previaMaterial = f => f.drive_id ? `https://drive.google.com/file/d/${encodeURIComponent(f.drive_id)}/preview` : null;

/* ─── PREFERITS ───────────────────────────────────────────────────── */
/* Es desen en aquest navegador. La clau vella (material:ratings) tenia dues
   estrelles per fitxa: totes passen a ser un preferit. */
const preferits = {
  llegeix() {
    const nous = memoria.llegeix('m:preferits');
    return new Set(Array.isArray(nous) ? nous : Object.keys(memoria.llegeix('material:ratings') || {}));
  },
  canvia(id) {
    const s = this.llegeix(), posa = !s.has(id);
    posa ? s.add(id) : s.delete(id);
    memoria.desa('m:preferits', [...s]);
    return posa;
  },
};
const botoEstrella = (id, si) =>
  `<button type="button" class="estrella" data-estrella="${escHtml(id)}" aria-pressed="${si}" aria-label="Preferit" title="Preferit (es desa en aquest navegador)">${si ? '★' : '☆'}</button>`;

/* Un clic en qualsevol estrella de la pàgina */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-estrella]');
  if (!b) return;
  const si = preferits.canvia(b.dataset.estrella);
  document.querySelectorAll(`[data-estrella="${CSS.escape(b.dataset.estrella)}"]`).forEach(x => {
    x.setAttribute('aria-pressed', si); x.textContent = si ? '★' : '☆';
  });
});

/* L'ordre d'una llista per temes: primer els materials que en tenen algun com a tema
   principal, en l'ordre dels temes; després, els preferits, i per títol. */
function ordenaMaterials(files, temes = []) {
  const pref = preferits.llegeix();
  const lloc = f => {
    const principal = temes.indexOf((f.activities || [])[0]);
    return principal >= 0 ? principal : temes.length;
  };
  return files.map(f => [lloc(f), !pref.has(f.id), f])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].title.localeCompare(b[2].title, 'ca')).map(x => x[2]);
}

/* ─── VISOR ───────────────────────────────────────────────────────── */
/* obreMaterial(ids, i): obre la fitxa i-èsima i deixa passar per tota la llista. Si la
   fitxa té més d'un document, «doc» diu quin s'ha de veure primer.
   avisa.canvi(id) i avisa.tanca() serveixen per reflectir-ho a l'adreça. */
let visorMat = null;
function obreMaterial(ids, i, avisa = {}, doc = 0) {
  if (!visorMat) visorMat = creaVisorMaterial();
  Object.assign(visorMat, { ids, i, avisa, doc });
  pintaMaterial();
  if (!visorMat.dlg.open) visorMat.dlg.showModal();
}
function creaVisorMaterial() {
  const dlg = creaFinestra('visor', `
    <header>
      <div class="tit"><h2 id="vmTitol"></h2><p id="vmQue"></p></div>
      <div class="pas"><button type="button" class="btn quadrat" data-pas="-1" aria-label="Material anterior">◀</button>
        <span id="vmPos"></span><button type="button" class="btn quadrat" data-pas="1" aria-label="Material següent">▶</button></div>
      <button type="button" class="btn quadrat net" data-tanca aria-label="Tanca">✕</button>
    </header>
    <div class="barra" id="vmBarra"></div>
    <div class="docs" id="vmDocs" role="group" aria-label="Documents d'aquest material"></div>
    <div class="cos" id="vmCos"></div>`);
  dlg.setAttribute('aria-labelledby', 'vmTitol');
  const v = { dlg, ids: [], i: 0, doc: 0, avisa: {} };
  const mou = d => {
    if (v.ids.length < 2) return;
    v.i = (v.i + d + v.ids.length) % v.ids.length;
    v.doc = 0;
    pintaMaterial();
  };
  dlg.addEventListener('click', e => {
    const pas = e.target.closest('[data-pas]'), cl = e.target.closest('[data-classe]'), doc = e.target.closest('[data-veu]');
    if (pas) mou(Number(pas.dataset.pas));
    if (doc) { v.doc = Number(doc.dataset.veu); pintaMaterial(); dlg.querySelector(`[data-veu="${v.doc}"]`).focus(); }
    if (cl) { missatge(classe.canvia(cl.dataset.classe) ? 'Afegit a «La meva classe»' : 'Tret de «La meva classe»'); pintaMaterial(true); }
  });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') mou(-1);
    if (e.key === 'ArrowRight') mou(1);
  });
  dlg.addEventListener('close', () => { document.getElementById('vmCos').innerHTML = ''; v.avisa.tanca && v.avisa.tanca(); });
  return v;
}
function pintaMaterial(nomesBarra) {
  const { ids, i, avisa } = visorMat, f = cataleg.perId[ids[i]], $ = id => document.getElementById(id);
  const docs = documents(f), doc = docs[visorMat.doc] || docs[0] || f;
  const url = enllacMaterial(doc), previa = doc.url ? null : previaMaterial(doc), hiEs = classe.te(f.id);
  $('vmBarra').innerHTML =
    (url ? `<a class="btn pri" href="${escHtml(url)}" target="_blank" rel="noopener">${doc.url ? 'Obre la prova' : 'Obre al Drive'}</a>` : '')
    + `<button type="button" class="btn" data-classe="${escHtml(f.id)}" aria-pressed="${hiEs}">${hiEs ? '✓ A la meva classe' : 'Afegeix a la classe'}</button>`
    + botoEstrella(f.id, preferits.llegeix().has(f.id));
  if (nomesBarra) return $('vmBarra').querySelector('[data-classe]').focus();
  $('vmTitol').textContent = f.title;
  $('vmQue').textContent = [queEs(f), majuscula(cursosDe(f)), etiqueta(f.origin)].join(' · ');
  $('vmPos').textContent = ids.length > 1 ? `${i + 1} de ${ids.length}` : '';
  visorMat.dlg.querySelector('.pas').hidden = ids.length < 2;
  visorMat.dlg.classList.toggle('curt', !previa);
  $('vmDocs').hidden = docs.length < 2;
  $('vmDocs').innerHTML = docs.map((d, k) => d.url && k ? `<a href="${escHtml(d.url)}" target="_blank" rel="noopener">${escHtml(d.nom)} ↗</a>`
    : `<button type="button" data-veu="${k}" aria-pressed="${d === doc}">${escHtml(d.nom)}</button>`).join('');
  $('vmCos').innerHTML = `<div class="vm">
    ${f.notes ? `<p class="vm-nota">${escHtml(f.notes)}</p>` : ''}
    ${previa ? `<iframe src="${escHtml(previa)}" title="${escHtml(docs.length > 1 ? `${f.title}: ${doc.nom}` : f.title)}" allow="autoplay"></iframe>
      <p class="vm-peu">No es veu? Obre'l al Drive amb el compte del centre.</p>`
    : `<p class="vm-peu">${url ? "Aquest material és un web: s'obre en una pestanya nova." : 'Aquest document encara no és al Drive.'}</p>`}</div>`;
  if (avisa.canvi) avisa.canvi(f.id);
}
