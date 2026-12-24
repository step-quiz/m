#!/usr/bin/env python3
"""
posa_enllacos.py — Posa al catàleg els enllaços del Drive dels documents que els esperen.

    python3 posa_enllacos.py enllacos.docx

A manifest.json, un document que encara no té enllaç porta el camp «fitxer» amb el nom
que tindrà al Drive (a la fitxa mateixa o en un dels seus recursos). El guió llegeix la
llista de noms i enllaços, i canvia cada «fitxer» pel «drive_id» que li toca. Si el
document ja en tenia un, el substitueix: és una versió nova.

D'ON SURT LA LLISTA
    Al Drive, amb Chrome: obre la carpeta, prem Ctrl+A i Ctrl+C, i enganxa-ho en un
    document de Google. Baixa'l en .docx. També serveix un .txt, .csv o .tsv amb el nom i
    l'enllaç a la mateixa línia.

Els noms es comparen sense accents, signes ni extensió. Es pot executar més d'un cop: només
toca el que encara falta. Al final diu què no ha trobat. Sense dependències.
"""
import json, os, re, sys, unicodedata, zipfile
import xml.etree.ElementTree as ET

CATALEG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'manifest.json')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


def normal(nom):
    nom = re.sub(r'\.(pdf|docx?|pptx?|zip)$', '', nom.strip(), flags=re.I)
    nom = ''.join(c for c in unicodedata.normalize('NFD', nom.lower()) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', nom).strip()


def del_docx(cami):
    """Parelles (text, adreça) de tots els enllaços del document."""
    with zipfile.ZipFile(cami) as z:
        adreces = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('word/_rels/document.xml.rels'))}
        cos = ET.fromstring(z.read('word/document.xml'))
    for h in cos.iter(W + 'hyperlink'):
        yield ''.join(t.text or '' for t in h.iter(W + 't')), adreces.get(h.get(R), '')


def del_text(cami):
    for linia in open(cami, encoding='utf-8-sig'):
        m = re.search(r'https://\S+', linia)
        if m:
            yield re.sub(r'[\t,;:|]+\s*$', '', linia[:m.start()].strip()).strip('" '), m.group().strip('",;')


def camps(url):
    """Els camps del catàleg que corresponen a una adreça del Drive, o None si no ho és."""
    m = re.search(r'/d/([\w-]{20,})', url) or re.search(r'[?&]id=([\w-]{20,})', url)
    if not m or not re.match(r'https://(drive|docs)\.google\.com/', url):
        return None
    natiu = 'docs.google.com' in url and 'rtpof=true' not in url   # rtpof: un Word o un PowerPoint pujat tal com és
    if natiu and '/document/' in url:
        return {'drive_id': m.group(1), 'format': 'doc'}
    if natiu:
        return {'url': url.split('?')[0]}
    return {'drive_id': m.group(1)}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    parelles = (del_docx if sys.argv[1].lower().endswith('.docx') else del_text)(sys.argv[1])
    trobats, repetits = {}, set()
    for nom, url in parelles:
        c = camps(url)
        if not c:
            continue
        k = normal(nom)
        if k in trobats and trobats[k] != c:
            repetits.add(nom.strip())
        trobats[k] = c

    text = open(CATALEG, encoding='utf-8').read()
    m = json.loads(text)
    fets, falten, usats = set(), set(), set()
    for f in m['files']:
        for x in [f, *f.get('recursos', [])]:
            if 'fitxer' not in x:
                continue
            c = trobats.get(normal(x['fitxer']))
            if not c:
                falten.add(x['fitxer'])
                continue
            fets.add(x['fitxer'])
            usats.add(normal(x['fitxer']))
            nou = {}
            for k, v in x.items():          # l'enllaç queda on hi havia el nom del fitxer
                if k == 'fitxer':
                    nou.update(c)
                elif k not in ('drive_id', 'url'):
                    nou.setdefault(k, v)
            x.clear()
            x.update(nou)
    with open(CATALEG, 'w', encoding='utf-8') as sortida:
        sortida.write(json.dumps(m, ensure_ascii=False, indent=2) + '\n')

    print(f'Enllaços posats: {len(fets)}. En falten: {len(falten)}.')
    for nom in sorted(falten):
        print('  falta     ', nom)
    for nom in sorted(repetits):
        print('  repetit   ', nom, "(dos enllaços diferents amb el mateix nom: m'he quedat l'últim)")
    for k in sorted(set(trobats) - usats):
        print('  no l\'esperava', k, '(o ja tenia enllaç)')
    print('\nAra executa  node valida-dades.js')


if __name__ == '__main__':
    main()
