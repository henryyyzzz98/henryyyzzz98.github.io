import pdfplumber, glob, sys
def run(path, out):
    pdf = pdfplumber.open(path); pages = []; nstr = 0
    for p in pdf.pages:
        shapes = [c for c in (p.lines + p.rects + p.curves) if (c['bottom'] - c['top']) < 1.6 and (c['x1'] - c['x0']) > 2]
        def keep(o):
            nonlocal nstr
            if o.get('object_type') != 'char': return True
            mid = (o['top'] + o['bottom']) / 2
            for s in shapes:
                if s['x0'] - 0.5 <= (o['x0'] + o['x1']) / 2 <= s['x1'] + 0.5 and abs((s['top'] + s['bottom']) / 2 - mid) < (o['bottom'] - o['top']) * 0.3:
                    nstr += 1; return False
            return True
        fp = p.filter(keep) if shapes else p
        pages.append(fp.extract_text(layout=True, x_density=5.2, y_density=13) or '')
    open(out, 'w', encoding='utf8').write('\n\f\n'.join(pages))
    print(out, len(pdf.pages), 'struck chars', nstr, file=sys.stderr)
import re
for f in glob.glob('/mnt/user-data/uploads/*FIA_2026*.pdf'):
    s = re.search(r'Section_([A-F])', f).group(1)
    if len(sys.argv) > 1 and s not in sys.argv[1]: continue
    run(f, f'{s}.txt')
