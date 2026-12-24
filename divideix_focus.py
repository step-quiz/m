#!/usr/bin/env python3
"""
divideix_focus.py — Separa les «Activitats focus» d'un bloc de Florence: un document
per activitat, amb el nom que ha de tenir al Drive.

    python3 divideix_focus.py "I2. Activitats focus. Fitxa docent.docx" [carpeta]
    python3 divideix_focus.py --diapositives "I2. Activitats focus. Presentació.pdf" [carpeta]

PER QUÈ
    Florence envia les activitats focus d'un bloc (I1, I2…) en un sol DOCX per al
    docent i una sola presentació. El web en proposa cadascuna des dels continguts
    que toca, així que cal un PDF per activitat, pujat al Drive i enllaçat des del
    catàleg (manifest.json). Mira ANNUAL-UPDATE.md, «Focus activities».

COM TALLA LA FITXA DOCENT
    Hi ha dos formats. Al del bloc 1, cada activitat comença en una pàgina nova i té
    una línia «Curs: 1r d'ESO» sota el títol. Al del bloc 2 no hi ha «Curs:»: el
    document comença amb una taula resum (curs, activitat, conflicte) i cada activitat,
    amb el títol dins d'una taula d'una sola cel·la. El guió els reconeix tots dos.
    Es conserven les capçaleres i els peus (logos). Les fórmules es passen a text,
    perquè hi ha LibreOffice sense el mòdul Math que les deixen en blanc sense avisar.

COM TALLA LA PRESENTACIÓ
    Cada activitat comença a la primera diapositiva que diu «ACTIVITAT n».

NUMERACIÓ
    Els ids continuen la que ja hi ha a florence-data.js per a cada curs (si hi ha
    FO_1ESO_01…06, la primera de 1r d'un bloc nou serà FO_1ESO_07). Una activitat que
    ja hi és conserva el seu id.

SORTIDA (a la carpeta focus-nou/, o la que diguis)
    B2 1r focus El joc del 24 - Fitxa docent.pdf   — el que es puja al Drive (cal LibreOffice)
    B2 1r focus El joc del 24 - Diapositives.pdf   — amb --diapositives
    docx/…                                         — la fitxa docent, per si es vol editar
    focus.txt   — línies per enganxar dins de FOCUS, a florence-data.js. Revisa el
                  «conflicte»: ha de llegir-se bé després de «Error típic que treballa:».

REQUISITS
    Python 3, python-docx i, per a --diapositives, pypdf (pip install python-docx pypdf).
    Per als PDF, LibreOffice amb el mòdul Writer (soffice) i les fonts del document
    (Roboto, Roboto Condensed, Lexend, Noto Color Emoji). Sense LibreOffice, el guió
    deixa només els DOCX. Mira sempre el resultat pàgina per pàgina.
"""
import logging, os, re, shutil, subprocess, sys, tempfile, unicodedata

try:
    import docx
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from lxml import etree
except ImportError:
    sys.exit('ERROR: cal python-docx. Instal·la-ho amb:  pip install python-docx')

AUTOR = "Programa Florence. Departament d'Educació i Formació Professional"
ARREL = os.path.dirname(os.path.abspath(__file__))
SUPER = str.maketrans('0123456789', '⁰¹²³⁴⁵⁶⁷⁸⁹')
ORDINAL_CURS = {'1r': '1ESO', '2n': '2ESO', '3r': '3ESO', '4t': '4ESO'}


def text(el):
    """Text d'un element, amb els dígits en superíndex com a ¹²³ (k² i no k2)."""
    out = []
    for r in el.iter(qn('w:r')):
        sup = r.find(qn('w:rPr') + '/' + qn('w:vertAlign'))
        es_sup = sup is not None and sup.get(qn('w:val')) == 'superscript'
        for fill in r:                      # en ordre: el text i els salts de línia
            if fill.tag == qn('w:t'):
                out.append((fill.text or '').translate(SUPER) if es_sup else (fill.text or ''))
            elif fill.tag in (qn('w:br'), qn('w:cr')) and fill.get(qn('w:type')) != 'page':
                out.append('\n')
            elif fill.tag == qn('w:tab'):
                out.append('\t')
    return ''.join(out)


def te_salt(el):
    """Hi ha un salt de pàgina dins de l'element (al final, normalment)."""
    return any(br.get(qn('w:type')) == 'page' for br in el.iter(qn('w:br')))


def salt_abans(el):
    return el.find('.//' + qn('w:pageBreakBefore')) is not None


def troba_activitats(fills):
    """Format del bloc 1: llista de (inici, final, línia «Curs:») per a cada activitat."""
    cursos = [i for i, e in enumerate(fills) if text(e).strip().startswith('Curs:')]
    inicis = []
    for c in cursos:
        i = c
        while i > 0 and not te_salt(fills[i - 1]) and not salt_abans(fills[i]):
            i -= 1
        inicis.append(i)
    finals = [inicis[k + 1] - 1 for k in range(len(inicis) - 1)] + [len(fills) - 1]
    return list(zip(inicis, finals, cursos))


def normal(t):
    return re.sub(r'\W+', ' ', t.lower()).strip()


def activitats_del_resum(fills):
    """Format del bloc 2: [(inici, final, curs, títol, conflicte)], a partir de la taula resum."""
    paragrafs = lambda c: [x for x in (' '.join(text(p).split()) for p in c.iter(qn('w:p'))) if x]
    resum = next((t for e in fills for t in e.iter(qn('w:tbl'))), None)
    curs, info = '', []
    for fila in (list(resum.iter(qn('w:tr')))[1:] if resum is not None else []):
        celes = [paragrafs(c) for c in fila.iter(qn('w:tc'))]
        if len(celes) < 3 or not celes[1]:
            continue
        if celes[0]:
            curs = ORDINAL_CURS.get(celes[0][0].split()[0], curs)
        info.append((curs, celes[1][0], ' '.join(celes[2])))
    if not info:
        sys.exit("ERROR: no hi ha cap línia «Curs: …» ni cap taula resum. No sembla un document d'activitats focus.")
    inicis = []
    for curs, titol, _ in info:
        on = [i for i, e in enumerate(fills) if e.tag in (qn('w:tbl'), qn('w:sdt')) and normal(text(e)) == normal(titol)]
        if len(on) != 1:
            sys.exit(f'ERROR: hauria de trobar un cop el títol «{titol}» i el trobo {len(on)}.')
        inicis.append(on[0])
    finals = [i - 1 for i in inicis[1:]] + [len(fills) - 1]
    return [(a, b, *x) for a, b, x in zip(inicis, finals, info)]


def titol_de(fills, inici, curs_idx):
    for e in fills[inici:curs_idx]:
        t = text(e).strip()
        if t:
            return t.split('\n')[0].strip()
    return '(sense títol)'


def conflicte_de(fills, inici, final):
    for i in range(inici, final + 1):
        if re.search(r'(Conflicte|Error) focalitzat', text(fills[i])):
            for e in fills[i + 1:final + 1]:
                t = text(e).strip()
                if t:
                    return t.split('\n')[0].strip()
    return ''


def focus_existents():
    """Les activitats que ja hi ha a florence-data.js: {títol normalitzat: (id, curs, bloc, títol)}."""
    try:
        dades = open(os.path.join(ARREL, 'florence-data.js'), encoding='utf8').read()
    except OSError:
        return {}
    r = r"id: '(FO_(\dESO)_\d+)', curs: '\dESO', bloc: '(I\d+)', titol: '((?:[^'\\]|\\.)*)'"
    return {normal(t.replace("\\'", "'")): (i, c, b, t.replace("\\'", "'")) for i, c, b, t in re.findall(r, dades)}


def nom_fitxer(bloc, curs, titol, que):
    """El nom al Drive, i al camp «fitxer» del catàleg: només lletres, números, espais, punts i guions."""
    ordinal = {v: k for k, v in ORDINAL_CURS.items()}[curs]
    net = ' '.join(re.sub(r'[^\w -]+', ' ', titol).split())
    return f"{bloc.replace('I', 'B')} {ordinal} focus {net} - {que}.pdf"


def slug(t):
    t = unicodedata.normalize('NFD', t.lower().replace('\u2019', "'"))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


M = '{http://schemas.openxmlformats.org/officeDocument/2006/math}'
EXPONENTS = str.maketrans('0123456789+-n', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ')


def formula(e):
    """El text d'una fórmula del Word (OMML). Un sistema d'equacions surt en línies separades."""
    t = e.tag
    if t == M + 't':
        return e.text or ''
    if t.endswith('Pr'):
        return ''
    if t == M + 'f':
        return f"{formula(e.find(M + 'num'))}/{formula(e.find(M + 'den'))}"
    if t == M + 'sSup':
        return formula(e.find(M + 'e')) + formula(e.find(M + 'sup')).translate(EXPONENTS)
    if t == M + 'eqArr':
        return '\n'.join(formula(x) for x in e.findall(M + 'e'))
    if t == M + 'd':
        def signe(nom, si_no_hi_es):
            x = e.find(f'{M}dPr/{M}{nom}')
            return si_no_hi_es if x is None else x.get(M + 'val') or ''
        cos = ','.join(formula(x) for x in e.findall(M + 'e'))
        return cos if '\n' in cos else signe('begChr', '(') + cos + signe('endChr', ')')
    return ''.join(formula(x) for x in e)


def formules_a_text(arrel):
    n = 0
    for o in list(arrel.iter(M + 'oMath')):
        n += 1
        linies = re.sub(r'[ \u2009\u00a0]+', ' ', formula(o)).replace('\u200b', '').replace('≺', '<').replace('≻', '>').strip()
        linies = re.sub(r'(\d) (?=[a-z])', r'\1', linies)                  # 2 x → 2x
        linies = re.sub(r'(?<=[\w)]) ?- ?', ' − ', linies).replace('-', '−')   # el menys de restar i el de negatiu
        linies = re.sub(r' *([=<>≤≥+]) *', r' \1 ', linies)
        r = OxmlElement('w:r')
        rpr = OxmlElement('w:rPr')
        rpr.append(OxmlElement('w:i'))
        r.append(rpr)
        for k, linia in enumerate(linies.split('\n')):
            if k:
                r.append(OxmlElement('w:br'))
            t = OxmlElement('w:t')
            t.text = linia.strip()
            t.set(qn('xml:space'), 'preserve')
            r.append(t)
        pare = o.getparent()
        pare.replace(o, r)
        if pare.tag == M + 'oMathPara':
            pare.addprevious(r)
            if pare.find(M + 'oMath') is None:
                pare.getparent().remove(pare)
    return n


def buit(e):
    return e.tag == qn('w:p') and not text(e).strip() and not any(True for _ in e.iter(qn('w:drawing'), M + 'oMath'))


def es_titol(e):
    """Un títol d'apartat: un paràgraf curt, tot en negreta o amb estil de títol."""
    if e.tag != qn('w:p') or not 0 < len(text(e).strip()) < 70:
        return False
    estil = e.find(f"{qn('w:pPr')}/{qn('w:pStyle')}")
    if estil is not None and re.match(r'(Heading|T[ií]tol)', estil.get(qn('w:val')) or ''):
        return True
    trams = [r for r in e.iter(qn('w:r')) if any((t.text or '').strip() for t in r.iter(qn('w:t')))]
    return all(r.find(f"{qn('w:rPr')}/{qn('w:b')}") is not None for r in trams)


def arregla_paginacio(body):
    """Sense línies buides de més, títols sols al peu ni taules petites partides."""
    fills = [e for e in body.iterchildren() if e.tag != qn('w:sectPr')]
    while fills and buit(fills[-1]):
        body.remove(fills.pop())
    # Una imatge flotant necessita les línies buides que té al costat
    flotants = [i for i, e in enumerate(fills) if any(True for _ in e.iter('{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}anchor'))]
    for i, (abans, e) in enumerate(zip(fills, fills[1:])):
        if buit(abans) and buit(e) and not te_salt(abans) and not any(-10 <= i - k <= 16 for k in flotants):
            body.remove(abans)
    for i, e in enumerate(fills):
        if es_titol(e) and e.getparent() is not None:
            e.get_or_add_pPr().keepNext_val = True
            if i + 1 < len(fills) and buit(fills[i + 1]) and fills[i + 1].getparent() is not None:
                fills[i + 1].get_or_add_pPr().keepNext_val = True
    for t in body.iter(qn('w:tbl')):
        files = t.findall(qn('w:tr'))
        for k, fila in enumerate(files):
            pr = fila.get_or_add_trPr()
            if pr.find(qn('w:cantSplit')) is None:
                pr.append(OxmlElement('w:cantSplit'))
            if len(files) <= 10 and k < len(files) - 1:
                for p in fila.iter(qn('w:p')):
                    p.get_or_add_pPr().keepNext_val = True


def desa_part(src, inici, final, sortida, titol_doc):
    d = docx.Document(src)
    body = d.element.body
    fills = [e for e in body.iterchildren() if e.tag != qn('w:sectPr')]
    for i, e in enumerate(fills):
        if not (inici <= i <= final):
            body.remove(e)
    # Sense el salt de pàgina final, que deixaria una pàgina en blanc.
    for br in list(fills[final].iter(qn('w:br'))):
        if br.get(qn('w:type')) == 'page':
            br.getparent().remove(br)
    formules_a_text(body)
    arregla_paginacio(body)
    usats = set(re.findall(r'r:(?:embed|id|link|pict)="(rId\d+)"', etree.tostring(body).decode()))
    for rid, rel in list(d.part.rels.items()):
        if rid not in usats and (rel.reltype.endswith('/image') or rel.reltype.endswith('/hyperlink')):
            del d.part.rels[rid]
    d.core_properties.title = titol_doc
    d.core_properties.author = d.core_properties.last_modified_by = AUTOR
    d.save(sortida)


def a_pdf(docxs, carpeta):
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if not soffice:
        return False
    with tempfile.TemporaryDirectory() as perfil:
        env = dict(os.environ, HOME=perfil)
        r = subprocess.run([soffice, '--headless', '--norestore', '--convert-to', 'pdf',
                            '--outdir', carpeta] + docxs, env=env, capture_output=True, text=True)
    return r.returncode == 0


def bloc_de(cami):
    m = re.search(r'\bI(?:t)?(\d+)\b', os.path.basename(cami).replace('_', ' '))
    return 'I' + m.group(1) if m else ''


def fitxes(src, sortida):
    os.makedirs(os.path.join(sortida, 'docx'), exist_ok=True)
    bloc = bloc_de(src)
    if not bloc:
        sys.exit("ERROR: el nom del fitxer ha de portar el bloc (I1, I2…).")
    fills = [e for e in docx.Document(src).element.body.iterchildren() if e.tag != qn('w:sectPr')]
    if any(text(e).strip().startswith('Curs:') for e in fills):
        parts = []
        for inici, final, ci in troba_activitats(fills):
            ordinal = re.search(r'Curs:\s*(\d\w)', text(fills[ci]))
            curs = ORDINAL_CURS.get(ordinal.group(1) if ordinal else '', '')
            if not curs:
                sys.exit(f'ERROR: no entenc el curs de «{text(fills[ci]).strip()}»')
            parts.append((inici, final, curs, titol_de(fills, inici, ci), conflicte_de(fills, inici, final)))
    else:
        parts = activitats_del_resum(fills)

    hi_son, ultim = focus_existents(), {}
    for fid, curs, _, _ in hi_son.values():
        ultim[curs] = max(ultim.get(curs, 0), int(fid[-2:]))
    q = lambda t: "'" + t.replace('\\', '\\\\').replace("'", "\\'") + "'"
    entrades, docxs = [], []
    for inici, final, curs, titol, conflicte in parts:
        if normal(titol) in hi_son:
            fid, _, _, titol = hi_son[normal(titol)]
        else:
            ultim[curs] = ultim.get(curs, 0) + 1
            fid = f'FO_{curs}_{ultim[curs]:02d}'
        nom = nom_fitxer(bloc, curs, titol, 'Fitxa docent')
        cami = os.path.join(sortida, 'docx', nom[:-4] + '.docx')
        desa_part(src, inici, final, cami, f'{titol}. Activitat focus')
        docxs.append(cami)
        entrades.append(f"  {{ id: {q(fid)}, curs: {q(curs)}, bloc: {q(bloc)}, titol: {q(titol)},\n"
                        f"    cataleg: {q(f'fl-focus-{curs.lower()}-{fid[-2:]}-{slug(titol)}')},\n"
                        f"    conflicte: {q(conflicte)} }},\n")
        print(f'{fid}  {nom}')

    with open(os.path.join(sortida, 'focus.txt'), 'w', encoding='utf8') as f:
        f.writelines(entrades)
    if a_pdf(docxs, sortida):
        print(f"\nFets {len(docxs)} PDF a {sortida}/. Mira'ls abans de pujar-los al Drive.")
    else:
        print(f"\nFets {len(docxs)} DOCX a {sortida}/docx/. No hi ha LibreOffice: passa'ls a PDF amb el Word o el Google Docs.")
    print(f'Entrades per a FOCUS (florence-data.js): {sortida}/focus.txt. Revisa els textos del conflicte.')


def diapositives(src, sortida):
    try:
        from pypdf import PdfReader, PdfWriter
    except ImportError:
        sys.exit("ERROR: cal pypdf. Instal·la'l amb:  pip install pypdf")
    logging.getLogger('pypdf').setLevel(logging.CRITICAL)   # es queixa de nombres mal escrits que no afecten res
    os.makedirs(sortida, exist_ok=True)
    pdf, inicis = PdfReader(src), {}
    planes = [' '.join((p.extract_text() or '').replace('ﬁ', 'fi').replace('ﬂ', 'fl').split()) for p in pdf.pages]
    for i, t in enumerate(planes):
        m = re.search(r'ACTIVITAT (\d+)', t)
        if m:
            inicis.setdefault(int(m.group(1)), i)
    if not inicis:
        sys.exit('ERROR: cap diapositiva no diu «ACTIVITAT n».')
    hi_son, on = focus_existents(), sorted(inicis.values())
    for a, b in zip(on, on[1:] + [len(planes)]):
        coberta = f' {normal(planes[a])} '
        qui = [v for k, v in hi_son.items() if f' {k} ' in coberta]
        qui = [v for v in qui if len(v[3]) == max(len(x[3]) for x in qui)]   # si un títol en conté un altre, el llarg
        if len(qui) != 1:
            sys.exit(f"ERROR: la diapositiva {a + 1} no porta el títol de cap activitat de florence-data.js. Afegeix-la abans a FOCUS.")
        _, curs, bloc, titol = qui[0]
        w = PdfWriter()
        for p in pdf.pages[a:b]:
            w.add_page(p)
        w.add_metadata({'/Title': f'{titol}. Diapositives', '/Author': AUTOR})
        w.compress_identical_objects()
        nom = nom_fitxer(bloc, curs, titol, 'Diapositives')
        w.write(os.path.join(sortida, nom))
        print(f'{a + 1:3}–{b:<3} {nom}')


def main():
    args = [x for x in sys.argv[1:] if x != '--diapositives']
    if not args:
        sys.exit(__doc__)
    (diapositives if '--diapositives' in sys.argv else fitxes)(args[0], args[1] if len(args) > 1 else 'focus-nou')


if __name__ == '__main__':
    main()
