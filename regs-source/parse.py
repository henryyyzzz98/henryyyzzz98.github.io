import re, json, sys, gzip, base64
NAMES = {'A': 'General Provisions', 'B': 'Sporting', 'C': 'Technical', 'D': 'Financial – F1 Teams', 'E': 'Financial – PU Manufacturers', 'F': 'Operational'}
out = []
for s in 'ABCDEF':
    L = open(f'{s}.txt', encoding='utf8').read().replace('\f', '\n').split('\n')
    meta = open(f'{s}.raw.txt', encoding='utf8').read()
    iss = re.search(r'Issue\s+(\d+)', meta); dt = re.search(r'(\d\d/\d\d/20\d\d)', meta)
    keep = []
    for ln in L:
        st = ln.strip()
        ns = re.sub(r'\s+', '', st)
        if ns.startswith(('2026Formula1Regulations', '2026Formula1:', '©20', 'SECTION' + s + ':')) or re.match(r'^20\d\dFormula1Regulations', ns): continue
        if st and len(ln) - len(ln.lstrip()) > 55 and re.fullmatch(r'[A-F0-9 ]{1,7}', st): continue
        if re.fullmatch(r'[A-F0-9]{1,2}', st) and len(ln) - len(ln.lstrip()) > 60: continue
        keep.append(ln.rstrip())
    # body starts at the second "ARTICLE X1" heading (the first is the contents list)
    hd = [i for i, ln in enumerate(keep) if re.match(rf'^\s*ARTICLE\s+{s}1\s*:', ln) and not re.search(r'\s\d{1,3}$', ln)]
    hd = hd or [i for i, ln in enumerate(keep) if re.match(rf'^\s*ARTICLE\s+{s}1\s*:', ln)]
    start = hd[-1] if not re.search(r'\s\d{1,3}$', keep[hd[-1]]) else hd[0]
    items, cur, app = [], None, None
    top = re.compile(rf'^\s*((?:ARTICLE|APPENDIX|Appendix)\s+{s}\d+)\s*:\s*(.+?)\s*$')
    sub = re.compile(rf'^\s{{0,12}}({s}\d+(?:\.\d+)+[a-z]?)\s{{2,}}(.*)$')
    def flush():
        if cur:
            body = cur['lines']
            while body and not body[0].strip(): body.pop(0)
            while body and not body[-1].strip(): body.pop()
            if cur.get('first') is not None:
                rest_ind = [len(b) - len(b.lstrip()) for b in body[1:] if b.strip()]
                body[0] = ' ' * (min(rest_ind) if rest_ind else 0) + cur['first']
            ind = min([len(b) - len(b.lstrip()) for b in body if b.strip()] or [0])
            body = [b[ind:] for b in body]
            # reflow: join PDF line breaks inside a paragraph; keep list items, tables and blank lines
            MK = re.compile(r'^\s*(\(?[a-zA-Z]{1,4}\)|[a-z]{1,4}\.|[ivxIVX]{1,5}\.|\d{1,2}\.|[•●▪-])\s')
            tab = lambda l: len(re.findall(r'\S {3,}\S', l)) >= 1 and not re.search(r'[a-z]{3,} [a-z]{3,} [a-z]{3,}', l)
            outl, pind = [], None
            indof = lambda l: len(l) - len(l.lstrip())
            for l in body:
                if not l.strip(): outl.append(''); pind = None; continue
                if outl and outl[-1].strip() and pind is not None and abs(indof(l) - pind) <= 6 and not MK.match(l) and not tab(l) and not tab(outl[-1]) and not outl[-1].rstrip().endswith(':'):
                    outl[-1] = outl[-1].rstrip() + ' ' + l.strip(); pind = indof(l); continue
                outl.append(l); pind = indof(l) + (4 if MK.match(l) else 0)
            # drop blank lines that split a sentence (page breaks)
            fin = []
            for k, l in enumerate(outl):
                if not l and fin and fin[-1] and not re.search(r'[.:;]$', fin[-1].rstrip()) and not tab(fin[-1]) and k + 1 < len(outl) and outl[k + 1] and abs(indof(outl[k + 1]) - indof(fin[-1])) <= 6 and not MK.match(outl[k + 1]) and not tab(outl[k + 1]):
                    continue
                fin.append(l)
            for k in range(len(fin) - 1, 0, -1):
                if fin[k] and fin[k - 1] and abs(indof(fin[k]) - indof(fin[k - 1])) <= 6 and not re.search(r'[.:;]$', fin[k - 1].rstrip()) and not MK.match(fin[k]) and not tab(fin[k]) and not fin[k - 1].rstrip().endswith(':') and not tab(fin[k-1]):
                    fin[k - 1] = fin[k - 1].rstrip() + ' ' + fin[k].strip(); fin[k] = None
            body = [l for l in fin if l is not None]
            txt = '\n'.join(body)
            txt = re.sub(r' +([,.;:)])', r'\1', txt); txt = re.sub(r'\n{3,}', '\n\n', txt); txt = '\n'.join(l.rstrip() for l in txt.split('\n'))
            items.append({'id': cur['id'], 't': cur['t'], 'lv': cur['lv'], 'x': txt})
    for ln in keep[start:]:
        nonlocal_dummy = 0
        m = top.match(ln)
        if m and not re.search(r'\s\d{1,3}$', ln.rstrip()):
            flush(); isArt = m.group(1).startswith('ARTICLE'); app = (app if isArt else 'App ' + m.group(1).split()[-1]); cur = {'id': (app + ' · ' + m.group(1).split()[-1] if app else m.group(1).split()[-1]) if isArt else app, 't': re.sub(r'\s+', ' ', m.group(2).strip()).title() if m.group(2).isupper() else re.sub(r'\s+', ' ', m.group(2).strip()), 'lv': 0, 'lines': []}; continue
        m = sub.match(ln)
        if m:
            flush(); rest = re.sub(r'(?<=\S) {2,3}(?=\S)', ' ', m.group(2).strip()); aid = m.group(1) if not app else app + ' · ' + m.group(1)
            title = rest if (len(rest) <= 75 and not re.search(r'[.,;:]$', rest) and rest[:1].isupper() and not re.search(r'\b(the|and|of|to|in|a|an|for|must|may|is|will|be)$', rest)) else ''
            cur = {'id': aid, 't': title, 'lv': m.group(1).count('.'), 'lines': [] if title else ['@'], 'first': None if title else rest}; continue
        if cur is None: continue
        cur['lines'].append(re.sub(r'(?<=\S) {2,3}(?=\S)', ' ', ln))
    flush()
    # merge duplicates (keep the longest)
    seen = {}
    for it in items:
        if it['id'] in seen and len(seen[it['id']]['x']) >= len(it['x']): continue
        seen[it['id']] = it
    items = [it for it in items if seen.get(it['id']) is it]
    out.append({'k': s, 'name': NAMES[s], 'issue': iss.group(1) if iss else '', 'date': dt.group(1) if dt else '', 'items': items})
    print(s, len(items), sum(len(i['x']) for i in items), file=sys.stderr)
js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open('regs.json', 'w', encoding='utf8').write(js)
gz = gzip.compress(js.encode('utf8'), 9)
open('regs.b64', 'w').write(base64.b64encode(gz).decode())
print('json', len(js), 'gz', len(gz), 'b64', len(base64.b64encode(gz)), file=sys.stderr)
