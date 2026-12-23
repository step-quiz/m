/* cb.js — Les preguntes de competències bàsiques: dades, vista gran i PDF.
 * El carreguen banc-cb.html i florence-cb.html, després de common.js,
 * cb-textos.js i pipeline-data.js.
 *
 * Una pregunta té dos números. «id» és el del banc (1, 2, 3…) i serveix per
 * enllaçar-la des de les dades. «num» és el de la prova oficial, el que es veu a
 * la imatge i el que ha de llegir tothom.
 */
const cb = { blocs: [], preg: {}, base: '' };
const PROVES = { '2eso': 'Prova de 2n', '4eso': 'Prova de 4t' };
const LLETRES = ['A', 'B', 'C', 'D'];

async function carregaCb() {
  const r = await fetch('cb-items.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`cb-items.json: HTTP ${r.status}`);
  const d = await r.json();
  cb.base = d.image_base;
  // Primer la prova de 2n i, de cada una, l'any més recent
  cb.blocs = d.blocks.sort((a, b) => a.nivell.localeCompare(b.nivell) || b.any - a.any || a.num - b.num);
  cb.sentits = d.labels;
  for (const b of cb.blocs) {
    b.titol = titolBloc(b);
    for (const q of b.questions) cb.preg[q.id] = Object.assign(q, { bloc: b, num: Number(q.img.match(/p(\d+)\.png$/)[1]) });
  }
}
/* CB_TITOLS dona els títols en l'ordre de la prova, amb quants blocs té cadascun */
function titolBloc(b) {
  let n = 0;
  for (const [titol, blocs] of CB_TITOLS[b.nivell + b.any] || []) {
    n += blocs;
    if (b.num <= n) return titol + (blocs > 1 ? ` (${b.num - n + blocs} de ${blocs})` : '');
  }
  return `Activitat ${b.num}`;
}
const nomProva = b => `${PROVES[b.nivell]}, ${b.any}`;
const numeros = qs => (qs.length === 1 ? 'pregunta ' : 'preguntes ') + enumera(qs.map(q => q.num));
/* Les preguntes de la llista, agrupades per enunciat i en l'ordre de cb.blocs */
function perBlocs(ids) {
  const tria = new Set(ids);
  return cb.blocs.map(b => [b, b.questions.filter(q => tria.has(q.id))]).filter(([, qs]) => qs.length);
}

/* ═══ VISTA GRAN ══════════════════════════════════════════════════════
   Pensada per projectar: enunciat i pregunta tan grans com hi càpiguen. La
   resposta i els recomptes només surten quan els demanes. */
let vg = null;
/* Recompte de respostes: {id: [A, B, C, D]}. Només números, i s'esborra en tancar la pestanya. */
const recompte = {
  tot: (() => { try { return JSON.parse(sessionStorage.getItem('m:recompte')) || {}; } catch (e) { return {}; } })(),
  desa() { try { sessionStorage.setItem('m:recompte', JSON.stringify(this.tot)); } catch (e) { /* només en memòria */ } },
  de(id) { return this.tot[id] || [0, 0, 0, 0]; },
  posa(id, k, n) { const t = [...this.de(id)]; t[k] = n; if (t.some(Boolean)) this.tot[id] = t; else delete this.tot[id]; this.desa(); },
};

function obreCb(ids, id) {
  if (!vg) vg = creaVistaGran();
  Object.assign(vg, { ids, i: Math.max(0, ids.indexOf(id)), resposta: false, resum: false });
  if (!vg.dlg.open) vg.dlg.showModal();
  pintaCb();
}
function creaVistaGran() {
  const dlg = creaFinestra('visor gran', `
    <header>
      <div class="tit"><h2 id="vgTitol"></h2><p id="vgProva"></p></div>
      <div class="pas"><button type="button" class="btn quadrat" data-mou="-1" aria-label="Pregunta anterior">◀</button>
        <span id="vgPos"></span><button type="button" class="btn quadrat" data-mou="1" aria-label="Pregunta següent">▶</button></div>
      <button type="button" class="btn quadrat net" data-tanca aria-label="Tanca">✕</button>
    </header>
    <div class="cos" id="vgCos"></div>
    <div id="vgOpcions" class="vg-op"></div>
    <div class="barra vg-peu">
      <button type="button" class="btn" id="vgResp" title="També amb la tecla R"></button>
      <button type="button" class="btn" id="vgCompta" title="Escriu quants alumnes han triat cada opció"></button>
      <button type="button" class="btn net" id="vgResum">Resum de la classe</button>
      <button type="button" class="btn net" id="vgBaixa">Baixa la imatge</button>
    </div>`);
  dlg.setAttribute('aria-labelledby', 'vgTitol');
  const v = { dlg, ids: [], i: 0, resposta: false, compta: false, resum: false };
  const $ = id => document.getElementById(id);
  const mou = d => {
    const j = v.i + d;
    if (v.resum || j < 0 || j >= v.ids.length) return;
    v.i = j; v.resposta = false; pintaCb();
  };
  dlg.addEventListener('click', e => { const b = e.target.closest('[data-mou]'); if (b) mou(Number(b.dataset.mou)); });
  dlg.addEventListener('keydown', e => {
    if (e.target.matches('input')) return;
    if (e.key === 'ArrowLeft') mou(-1);
    else if (e.key === 'ArrowRight') mou(1);
    else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !v.resum) { v.resposta = !v.resposta; pintaOpcions(); }
  });
  $('vgResp').addEventListener('click', () => { v.resposta = !v.resposta; pintaOpcions(); });
  $('vgCompta').addEventListener('click', () => { v.compta = !v.compta; pintaOpcions(); if (v.compta) $('vgOpcions').querySelector('input').focus(); });
  $('vgResum').addEventListener('click', () => { v.resum = !v.resum; pintaCb(); });
  $('vgBaixa').addEventListener('click', () => baixaImatge(v.ids[v.i]).catch(err => { console.error(err); missatge("No s'ha pogut fer la imatge"); }));
  $('vgOpcions').addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (k === undefined) return;
    recompte.posa(v.ids[v.i], Number(k), Math.max(0, Math.min(99, parseInt(e.target.value, 10) || 0)));
    pintaBalanc();
  });
  $('vgCos').addEventListener('click', e => {
    const b = e.target.closest('[data-vesa]');
    if (b) { v.i = v.ids.indexOf(Number(b.dataset.vesa)); v.resum = false; v.resposta = true; pintaCb(); }
    if (e.target.closest('[data-buida]')) { recompte.tot = {}; recompte.desa(); v.resum = false; pintaCb(); }
  });
  new ResizeObserver(() => encaixa()).observe($('vgCos'));
  return v;
}
function pintaCb() {
  const $ = id => document.getElementById(id), q = cb.preg[vg.ids[vg.i]], b = q.bloc;
  vg.dlg.classList.toggle('en-resum', vg.resum);
  $('vgResum').textContent = vg.resum ? 'Torna a les preguntes' : 'Resum de la classe';
  $('vgPos').textContent = `${vg.i + 1} de ${vg.ids.length}`;
  vg.dlg.querySelector('.pas').hidden = vg.ids.length < 2 || vg.resum;
  $('vgTitol').textContent = vg.resum ? 'Resum de la classe' : `${b.titol.replace(/ \(\d+ de \d+\)$/, '')} · pregunta ${q.num}`;
  $('vgProva').textContent = vg.resum ? 'Els recomptes són només en aquesta pestanya' : nomProva(b);
  const cos = $('vgCos');
  if (vg.resum) cos.innerHTML = taulaResum();
  else {
    cos.innerHTML = `<div class="full-cb"><img src="${cb.base + b.enunciat}" alt="Enunciat: ${escHtml(b.titol)}"><img src="${cb.base + q.img}" alt="Pregunta ${q.num}"></div>`;
    cos.querySelectorAll('img').forEach(i => i.addEventListener('load', encaixa));
    cos.scrollTop = 0;
    // La pregunta següent, a punt
    const seg = cb.preg[vg.ids[vg.i + 1]];
    if (seg) [seg.bloc.enunciat, seg.img].forEach(s => { new Image().src = cb.base + s; });
  }
  pintaOpcions();
  encaixa();
}
/* Les dues imatges, una sota l'altra o de costat: la manera en què es veuen més
   grans. Al mòbil s'ajusten a l'amplada i es desplacen. */
function encaixa() {
  const cos = document.getElementById('vgCos'), full = cos && cos.querySelector('.full-cb');
  if (!full) return;
  const [e, p] = full.children;
  if (!e.naturalWidth || !p.naturalWidth) return;
  // Alçada de cada imatge si fes 1 px d'amplada
  const he = e.naturalHeight / e.naturalWidth, hp = p.naturalHeight / p.naturalWidth, W = cos.clientWidth - 32, H = cos.clientHeight - 32;
  const apilades = Math.min(W, (H - 10) / (he + hp)), costat = Math.min((W - 16) / 2, H / Math.max(he, hp));
  const deCostat = costat > apilades, w = Math.max(deCostat ? costat : apilades, Math.min(W, deCostat ? 0 : 560));
  full.classList.toggle('de-costat', deCostat);
  full.style.setProperty('--w', Math.floor(w) + 'px');
}
function pintaOpcions() {
  const $ = id => document.getElementById(id), q = cb.preg[vg.ids[vg.i]], t = recompte.de(q.id);
  $('vgResp').textContent = vg.resposta ? 'Amaga la resposta' : 'Mostra la resposta';
  $('vgResp').setAttribute('aria-pressed', vg.resposta);
  $('vgCompta').textContent = 'Compta les respostes';
  $('vgCompta').setAttribute('aria-pressed', vg.compta);
  $('vgOpcions').hidden = vg.resum || !(vg.resposta || vg.compta);
  $('vgOpcions').innerHTML = `<div class="vg-op4">${LLETRES.map((l, k) => {
    const be = k === q.correcta;
    return `<div class="${vg.resposta ? (be ? 'be' : 'mal') : ''}"><b>${l}</b>
      ${vg.compta ? `<input type="number" inputmode="numeric" min="0" max="99" data-k="${k}" value="${t[k] || ''}" placeholder="0" aria-label="Quants han triat la ${l}">` : ''}
      ${vg.resposta ? `<span>${be ? '✓ Resposta correcta' : escHtml(q.pistes[k])}</span>` : ''}</div>`;
  }).join('')}</div><p id="vgBalanc" role="status"></p>`;
  pintaBalanc();
}
/* Què diuen els recomptes d'una pregunta: encerts i l'error més repetit */
function balanc(q) {
  const t = recompte.de(q.id), n = t.reduce((a, b) => a + b), be = t[q.correcta];
  const errors = t.map((x, k) => [x, k]).filter(([x, k]) => x && k !== q.correcta).sort((a, b) => b[0] - a[0]);
  return { n, be, pc: Math.round(100 * be / n), pitjor: errors.length && !(errors[1] && errors[1][0] === errors[0][0]) ? errors[0] : null };
}
function pintaBalanc() {
  const p = document.getElementById('vgBalanc'), q = cb.preg[vg.ids[vg.i]], x = balanc(q);
  document.getElementById('vgResum').hidden = !vg.resum && !vg.ids.some(id => recompte.tot[id]);
  if (!vg.compta || !x.n) p.innerHTML = vg.compta ? 'Escriu quants alumnes han triat cada opció.' : '';
  else if (!vg.resposta) p.innerHTML = `${quants(x.n, 'resposta', 'respostes')}. Quan vulguis, mostra la solució.`;
  else p.innerHTML = `<b>${x.be} de ${x.n} l'han encertada (${x.pc} %).</b> `
    + (x.pitjor ? `L'error més repetit és la ${LLETRES[x.pitjor[1]]} (${x.pitjor[0]}). ` : '') + (x.be < x.n ? reforc(q) : '');
}
/* Per on seguir si ha costat: les activitats focus o el material dels fils de la pregunta */
function reforc(q) {
  const fils = Object.values(PIPELINES).filter(f => f.cb.includes(q.id));
  const focus = typeof FOCUS === 'undefined' ? [] : FOCUS.filter(f => fils.some(p => (p.focus || []).includes(f.id)));
  if (focus.length) return 'Per treballar-lo: ' + enumera(focus.slice(0, 2).map(f => `<a href="index.html?open=${f.cataleg}" target="_blank" rel="noopener">${escHtml(f.titol)}</a>`)) + '.';
  const temes = [...new Set(fils.flatMap(p => p.activitats || []))];
  return temes.length ? `<a href="index.html?activity=${temes.join(',')}" target="_blank" rel="noopener">Material per treballar-lo</a>.` : '';
}
function taulaResum() {
  const files = vg.ids.map(id => cb.preg[id]).filter(q => recompte.tot[q.id]).map(q => ({ q, ...balanc(q) })).sort((a, b) => a.pc - b.pc);
  return `<div class="vg-resum"><p>De la que més ha costat a la que menys.</p><ul>${files.map(({ q, n, be, pc, pitjor }) => `
    <li><div class="vg-pc"><b>${pc} %</b><i style="--p:${pc}%"></i></div>
      <div><button type="button" class="btn net sm" data-vesa="${q.id}">${escHtml(q.bloc.titol.replace(/ \(.*/, ''))} · pregunta ${q.num}</button>
      <p>${escHtml(CB_DESC[q.id])}. ${be} de ${n} l'han encertada.${pitjor ? ` Error més repetit, la ${LLETRES[pitjor[1]]}: «${escHtml(q.pistes[pitjor[1]])}»` : ''} ${be < n ? reforc(q) : ''}</p></div></li>`).join('')}</ul>
    <button type="button" class="btn sm" data-buida>Esborra els recomptes</button></div>`;
}

/* ─── La pregunta com a imatge PNG ────────────────────────────────── */
async function baixaImatge(id) {
  const q = cb.preg[id], b = q.bloc;
  const [e, p] = await Promise.all([b.enunciat, q.img].map(async s => { const i = new Image(); i.src = cb.base + s; await i.decode(); return i; }));
  const w = Math.max(e.naturalWidth, p.naturalWidth), M = Math.round(w * .03), cap = Math.round(w * .05);
  const alt = i => Math.round(i.naturalHeight * w / i.naturalWidth), c = document.createElement('canvas');
  c.width = w + 2 * M; c.height = cap + alt(e) + alt(p) + 3 * M;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#54585e'; x.font = `600 ${Math.round(w * .022)}px "Segoe UI",system-ui,sans-serif`;
  x.fillText(`${b.titol.replace(/ \(.*/, '')} · ${nomProva(b)}`, M, M + Math.round(w * .02));
  x.drawImage(e, M, cap + M / 2, w, alt(e)); x.drawImage(p, M, cap + alt(e) + 1.5 * M, w, alt(p));
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  baixaFitxer(blob, `CB-${b.nivell}-${b.any}-p${String(q.num).padStart(2, '0')}.png`);
}

/* ═══ PDF ═════════════════════════════════════════════════════════════
   Un sol PDF amb les preguntes triades: cada enunciat un cop, amb les seves
   preguntes a sota, i pàgina nova només quan no hi cap. Amb «solucions», hi
   afegeix el solucionari al final. */
async function pdfCb(ids, { titol, nom, solucions }, boto) {
  const abans = boto.innerHTML;
  boto.disabled = true;
  try {
    boto.textContent = 'Fent el PDF…';
    await carregaScript('lib/pdf-lib.min.js');
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const pdf = await PDFDocument.create();
    pdf.setTitle(titol); pdf.setLanguage('ca');
    const lletra = await pdf.embedFont(StandardFonts.Helvetica), negreta = await pdf.embedFont(StandardFonts.HelveticaBold);
    const PW = 595.28, PH = 841.89, M = 40, CW = PW - 2 * M, BAIX = M + 14;
    const NEGRE = rgb(.13, .15, .17), GRIS = rgb(.33, .35, .37), VERD = rgb(.06, .43, .34), LINIA = rgb(.8, .82, .85);
    let pag, y;
    const novaPag = () => { pag = pdf.addPage([PW, PH]); y = PH - M; };
    const parteix = (text, f, mida, ample) => {
      const l = [''];
      for (const w of String(text).split(/\s+/)) {
        const prova = l[l.length - 1] ? l[l.length - 1] + ' ' + w : w;
        if (f.widthOfTextAtSize(prova, mida) <= ample) l[l.length - 1] = prova; else l.push(w);
      }
      return l;
    };
    const escriu = (text, f, mida, color, x = M, salt = mida * 1.35) => {
      for (const l of parteix(text, f, mida, PW - M - x)) {
        if (y - salt < BAIX) novaPag();
        pag.drawText(l, { x, y: y - mida, size: mida, font: f, color });
        y -= salt;
      }
    };
    const imatges = {};
    const imatge = async cami => {
      if (!imatges[cami]) {
        const r = await fetch(cb.base + cami);
        if (!r.ok) throw new Error(`Falta la imatge ${cami}`);
        imatges[cami] = await pdf.embedPng(await r.arrayBuffer());
      }
      return imatges[cami];
    };
    // A tota l'amplada, la lletra de les proves fa uns 13 punts, i 9 a les del 2022 i el 2023
    const escala = b => b.any < 2024 ? 1 : .82;
    const alt = (i, b) => Math.min(i.height * CW * escala(b) / i.width, PH - M - BAIX - 30);
    // Si falta poc perquè hi càpiga, s'encongeix una mica (fins al 88 %) en lloc de deixar mitja pàgina en blanc
    const posa = (i, b, espai) => {
      let h = alt(i, b);
      const queda = y - BAIX;
      if (h > queda) { if (h * .88 > queda) novaPag(); else h = queda; }
      const w = h * i.width / i.height;
      pag.drawImage(i, { x: M, y: y - h, width: w, height: h });
      y -= h + espai;
    };

    const blocs = perBlocs(ids);
    novaPag();
    escriu(titol, negreta, 15, NEGRE); y -= 8;
    let fetes = 0;
    for (const [b, qs] of blocs) {
      const e = await imatge(b.enunciat), primera = await imatge(qs[0].img);
      // L'enunciat i la primera pregunta, junts sempre que càpiguen en una pàgina
      const junts = 22 + alt(e, b) + 14 + alt(primera, b);
      if (y - BAIX < Math.min(junts * .9, PH - M - BAIX) && y < PH - M - 40) novaPag();
      pag.drawText(b.titol, { x: M, y: y - 11, size: 11, font: negreta, color: NEGRE });
      pag.drawText(`   ${nomProva(b)} · ${numeros(qs)}`, { x: M + negreta.widthOfTextAtSize(b.titol, 11), y: y - 11, size: 9.5, font: lletra, color: GRIS });
      y -= 22;
      posa(e, b, 14);
      for (const q of qs) { posa(await imatge(q.img), b, 14); boto.textContent = `Fent el PDF… ${++fetes} de ${ids.length}`; }
      y -= 14;
    }
    if (solucions) {
      novaPag();
      escriu('Solucionari', negreta, 15, NEGRE); y -= 6;
      for (const [b, qs] of blocs) {
        if (y - 70 < BAIX) novaPag();
        pag.drawLine({ start: { x: M, y }, end: { x: PW - M, y }, thickness: .5, color: LINIA });
        y -= 8;
        escriu(`${b.titol} · ${nomProva(b)}`, negreta, 11, NEGRE); y -= 3;
        for (const q of qs) {
          if (y - 45 < BAIX) novaPag();
          escriu(`Pregunta ${q.num}: resposta ${LLETRES[q.correcta]}`, negreta, 10, VERD, M + 12);
          q.pistes.forEach((t, k) => { if (k !== q.correcta) escriu(`${LLETRES[k]}: ${t}`, lletra, 9, GRIS, M + 24); });
          y -= 6;
        }
        y -= 6;
      }
    }
    const pagines = pdf.getPages();
    pagines.forEach((p, i) => p.drawText(`${i + 1} / ${pagines.length}`, { x: PW / 2 - 9, y: 24, size: 9, font: lletra, color: GRIS }));
    baixaFitxer(new Blob([await pdf.save()], { type: 'application/pdf' }), nom);
  } catch (err) {
    console.error(err);
    missatge(`No s'ha pogut fer el PDF. ${err.message}`);
  } finally {
    boto.disabled = false;
    boto.innerHTML = abans;
  }
}
