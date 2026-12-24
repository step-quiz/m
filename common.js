/* common.js — El que comparteixen totes les pàgines: textos, cursos, memòria del
 * navegador, capçalera i avisos. Cap dependència i cap pas de compilació.
 *
 * Es carrega just després de <header id="cap" data-pagina="…"></header>, perquè
 * la capçalera ja surti pintada. Els colors i les mides són a common.css.
 */

/* ─── TEXT ────────────────────────────────────────────────────────── */
function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
/* Minúscules, sense accents ni signes: per comparar i per cercar */
function normalize(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function slugify(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}
const majuscula = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const quants = (n, un, molts) => `${n} ${n === 1 ? un : molts}`;
/* ['a','b','c'] → «a, b i c» */
const enumera = l => l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' i ' + l[l.length - 1];

/* ─── CURSOS ──────────────────────────────────────────────────────── */
const CURSOS = { '1ESO': '1r', '2ESO': '2n', '3ESO': '3r', '4ESO': '4t' };
const nomCurs = c => CURSOS[c] + " d'ESO";

/* ─── DOCUMENTS ───────────────────────────────────────────────────── */
/* El que pot portar una fitxa del catàleg a més del document principal («recursos») */
const TIPUS_DOC = {
  presentacio: 'Presentació', diapositives: 'Diapositives', resum: 'Guia en 2 pàgines', guia: 'Guia completa',
  adaptada: 'Versió adaptada', editable: 'Versió editable', imprimir: 'Per imprimir', eina: 'Eina digital',
};

/* ─── MEMÒRIA DEL NAVEGADOR ───────────────────────────────────────── */
/* Claus: m:curs, m:preferits i m:classe. Si el navegador no deixa desar res
   (mode privat, galetes bloquejades), tot funciona igual fins que tanques. */
const memoria = {
  _aqui: {},
  llegeix(clau) {
    if (clau in this._aqui) return this._aqui[clau];
    try { return JSON.parse(localStorage.getItem(clau)); } catch (e) { return null; }
  },
  desa(clau, valor) {
    this._aqui[clau] = valor;
    try { localStorage.setItem(clau, JSON.stringify(valor)); } catch (e) { /* només en memòria */ }
  },
};
/* El curs dels teus alumnes: es tria un cop i serveix a totes les pàgines.
   '' vol dir que has triat «Tots». La clau vella és de quan només el recordava
   la pàgina de Florence. */
function cursRecordat() {
  let c = memoria.llegeix('m:curs');
  if (c === null) c = ((memoria.llegeix('florence-cb.pref') || {}).alumnes || '') + 'ESO';
  return CURSOS[c] ? c : '';
}
const recordaCurs = c => memoria.desa('m:curs', c);

/* «La meva classe»: una llista de materials amb títol */
const classe = {
  llegeix() {
    const c = memoria.llegeix('m:classe');
    return c && Array.isArray(c.ids) ? c : { titol: '', ids: [] };
  },
  desa(c) { memoria.desa('m:classe', c); pintaNumClasse(); },
  te(id) { return this.llegeix().ids.includes(id); },
  canvia(id) {
    const c = this.llegeix(), hiEs = c.ids.includes(id);
    this.desa({ ...c, ids: hiEs ? c.ids.filter(x => x !== id) : [...c.ids, id] });
    return !hiEs;
  },
};

/* ─── CAPÇALERA ───────────────────────────────────────────────────── */
const PAGINES = [
  ['materials', 'index.html', 'Materials'],
  ['florence', 'florence-cb.html', 'Florence i CB'],
  ['banc', 'banc-cb.html', 'Banc CB'],
  ['classe', 'classe.html', 'La meva classe'],
];
const EDICIO = [
  ['afegir-material.html', 'Afegir i catalogar material', "L'editor del catàleg"],
  ['extreu-json.html', 'Catalogar amb IA', "Proposa la fitxa d'un PDF o d'un Word"],
  ['eliminar-curs.html', "Eliminar text d'un curs específic", "Treu «2025-26» d'un PDF"],
];
const CARPETA_DRIVE = 'https://drive.google.com/drive/folders/1jTYNRPJrR9ToTuDkYNahEtZaOrUp-wQg?usp=drive_link';

function pintaNumClasse() {
  const a = document.querySelector('#cap a[data-p="classe"]');
  if (!a) return;
  const n = classe.llegeix().ids.length;
  a.hidden = !n && !a.hasAttribute('aria-current');
  a.innerHTML = 'La meva classe' + (n ? ` <span class="num">${n}</span>` : '');
}

(function pintaCapcalera() {
  const cap = document.getElementById('cap');
  if (!cap) return;
  const aqui = cap.dataset.pagina, arrel = cap.dataset.arrel || '';
  cap.className = 'cap';
  cap.innerHTML = `<a class="marca" href="${arrel}index.html">Biblioteca digital</a>
    <nav aria-label="Apartats">${PAGINES.map(([p, href, nom]) =>
      `<a data-p="${p}" href="${arrel}${href}"${p === aqui ? ' aria-current="page"' : ''}>${nom}</a>`).join('')}</nav>
    <details><summary>Edició</summary><div class="menu">
      ${EDICIO.map(([href, nom, que]) => `<a href="${arrel}${href}">${nom}<small>${que}</small></a>`).join('')}
      <a href="${CARPETA_DRIVE}" target="_blank" rel="noopener">Carpeta del Drive<small>S'obre en una pestanya nova</small></a>
    </div></details>`;
  pintaNumClasse();
  const menu = cap.querySelector('details');
  document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
})();

/* ─── AVISOS, FINESTRES I ENLLAÇOS ────────────────────────────────── */
/* Un avís curt que marxa sol. Dins d'una finestra oberta s'ha de pintar a la
   finestra, perquè el <dialog> tapa la resta de la pàgina. */
function missatge(text) {
  document.querySelectorAll('.missatge').forEach(m => m.remove());
  const m = document.createElement('div');
  m.className = 'missatge';
  m.setAttribute('role', 'status');
  m.textContent = text;
  (document.querySelector('dialog[open]') || document.body).append(m);
  setTimeout(() => m.remove(), 2600);
}
async function copiaEnllac(url) {
  try { await navigator.clipboard.writeText(url); missatge('Enllaç copiat'); }
  catch (e) { prompt("Copia l'enllaç:", url); }
}
/* Crea una finestra <dialog>. Es tanca amb Esc, amb un clic a fora o amb
   qualsevol botó [data-tanca]. */
function creaFinestra(classeCss, html) {
  const d = document.createElement('dialog');
  d.className = classeCss;
  d.innerHTML = html;
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-tanca]')) d.close(); });
  document.body.append(d);
  return d;
}
/* Carrega una llibreria només quan cal (la del PDF fa 500 KB) */
const _scripts = {};
function carregaScript(src) {
  return _scripts[src] = _scripts[src] || new Promise((be, mal) => {
    const s = document.createElement('script');
    s.src = src; s.onload = be;
    s.onerror = () => { delete _scripts[src]; mal(new Error(`No s'ha pogut carregar ${src}`)); };
    document.head.append(s);
  });
}
function baixaFitxer(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
