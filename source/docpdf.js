// ===================== FIA documents → PDF download =====================
// Lays the papers out off-screen, then writes a real (vector, selectable-text) PDF from the layout:
// boxes, borders, text and flag images. No libraries needed.
const PDF_WIN = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
  0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
function pdfEnc(s) { // text → WinAnsi bytes (as a binary string), escaped for a PDF string
  let o = '';
  for (const ch of s) {
    let c = ch.codePointAt(0);
    if (c > 255 || (c >= 0x80 && c < 0xA0)) { c = PDF_WIN[c] || 0; if (!c) { const b = ch.normalize('NFD').replace(/[̀-ͯ]/g, ''); c = b && b.codePointAt(0) < 128 ? b.codePointAt(0) : 63; } }
    const x = String.fromCharCode(c); o += x === '\\' || x === '(' || x === ')' ? '\\' + x : x;
  }
  return o;
}
function pdfRGB(css) { const m = String(css).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] === 0) return null; return p.slice(0, 3).map(v => (v / 255).toFixed(3)).join(' '); }
const pdfN = v => (Math.round(v * 100) / 100).toString();
let _pdfCv = null;
function pdfMeasure(txt, px, bold) { _pdfCv = _pdfCv || document.createElement('canvas'); const c = _pdfCv.getContext('2d'); c.font = `${bold ? 'bold ' : ''}${px}px Arial, Helvetica, sans-serif`; return c.measureText(txt).width; }
async function pdfImage(img) { // flag images → JPEG bytes
  try { if (img.decode) await img.decode(); } catch (e) { }
  const w = Math.max(1, Math.round(img.getBoundingClientRect().width * 3)), h = Math.max(1, Math.round(img.getBoundingClientRect().height * 3));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
  const b64 = cv.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64);
  return { w, h, data: bin };
}
// one laid-out .fd-page → { w, h, ops, imgs }
async function pdfPage(page, imgCache) {
  const R = page.getBoundingClientRect(), W = Math.max(R.width, page.scrollWidth), H = Math.max(R.height, page.scrollHeight);
  const PW = W > 900 ? 842 : 595, s = PW / W, PH = Math.max(H * s, PW === 595 ? 842 : 595), ops = [], used = new Set(); // at least A4
  const X = x => (x - R.left) * s, Y = y => PH - (y - R.top) * s;
  const rect = (x, y, w, h, rgb) => ops.push(`${rgb} rg ${pdfN(X(x))} ${pdfN(Y(y + h))} ${pdfN(w * s)} ${pdfN(h * s)} re f`);
  const walk = async el => {
    const cs = el.ownerDocument.defaultView.getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width && r.height) {
      if (el.classList.contains('fd-chq')) { // chequered flag box
        const n = 13; for (let i = 0; i * n < r.width; i++) for (let j = 0; j * n < r.height; j++) if ((i + j) % 2 === 0) rect(r.left + i * n, r.top + j * n, Math.min(n, r.width - i * n), Math.min(n, r.height - j * n), '0.067 0.067 0.067');
      }
      const bg = pdfRGB(cs.backgroundColor), rad = parseFloat(cs.borderTopLeftRadius) || 0, round = rad >= Math.min(r.width, r.height) * 0.45;
      if (round) { // circle (the WC emblem)
        const bw = parseFloat(cs.borderTopWidth) || 0, bc = pdfRGB(cs.borderTopColor), cx = X(r.left + r.width / 2), cy = Y(r.top + r.height / 2), rx = (r.width - bw) / 2 * s, ry = (r.height - bw) / 2 * s, k = 0.5523;
        const path = `${pdfN(cx + rx)} ${pdfN(cy)} m ${pdfN(cx + rx)} ${pdfN(cy + ry * k)} ${pdfN(cx + rx * k)} ${pdfN(cy + ry)} ${pdfN(cx)} ${pdfN(cy + ry)} c ${pdfN(cx - rx * k)} ${pdfN(cy + ry)} ${pdfN(cx - rx)} ${pdfN(cy + ry * k)} ${pdfN(cx - rx)} ${pdfN(cy)} c ${pdfN(cx - rx)} ${pdfN(cy - ry * k)} ${pdfN(cx - rx * k)} ${pdfN(cy - ry)} ${pdfN(cx)} ${pdfN(cy - ry)} c ${pdfN(cx + rx * k)} ${pdfN(cy - ry)} ${pdfN(cx + rx)} ${pdfN(cy - ry * k)} ${pdfN(cx + rx)} ${pdfN(cy)} c`;
        if (bg) ops.push(`${bg} rg ${path} f`);
        if (bw && bc && cs.borderTopStyle !== 'none') ops.push(`${bc} RG ${pdfN(bw * s)} w ${path} S`);
      } else {
        if (bg && el !== page) rect(r.left, r.top, r.width, r.height, bg);
        [['Top', 0], ['Right', 1], ['Bottom', 2], ['Left', 3]].forEach(([side, k]) => {
          const bw = parseFloat(cs['border' + side + 'Width']) || 0, bc = pdfRGB(cs['border' + side + 'Color']), st = cs['border' + side + 'Style'];
          if (!bw || !bc || st === 'none' || st === 'hidden') return;
          if (k === 0) rect(r.left, r.top, r.width, bw, bc); else if (k === 2) rect(r.left, r.bottom - bw, r.width, bw, bc);
          else if (k === 1) rect(r.right - bw, r.top, bw, r.height, bc); else rect(r.left, r.top, bw, r.height, bc);
        });
      }
      if (el.tagName === 'IMG') {
        const key = el.src; let im = imgCache.get(key);
        if (!im) { im = await pdfImage(el); im.name = 'Im' + (imgCache.size + 1); imgCache.set(key, im); }
        used.add(im); ops.push(`q ${pdfN(r.width * s)} 0 0 ${pdfN(r.height * s)} ${pdfN(X(r.left))} ${pdfN(Y(r.bottom))} cm /${im.name} Do Q`);
        return;
      }
    }
    for (const n of el.childNodes) {
      if (n.nodeType === 1) await walk(n);
      else if (n.nodeType === 3 && n.data.trim()) text(n, cs);
    }
  };
  const text = (node, cs) => {
    const px = parseFloat(cs.fontSize) || 12, bold = (parseInt(cs.fontWeight, 10) || 400) >= 600, col = pdfRGB(cs.color) || '0 0 0', up = cs.textTransform === 'uppercase';
    const draw = (str, rc) => {
      if (!rc.width || !str) return; if (up) str = str.toUpperCase();
      const mw = pdfMeasure(str, px, bold), tz = mw ? Math.max(60, Math.min(125, rc.width / mw * 100)) : 100;
      const base = rc.top + rc.height / 2 + px * 0.35;
      ops.push(`BT /${bold ? 'F2' : 'F1'} ${pdfN(px * s)} Tf ${pdfN(tz)} Tz ${col} rg 1 0 0 1 ${pdfN(X(rc.left))} ${pdfN(Y(base))} Tm (${pdfEnc(str)}) Tj ET`);
    };
    const d = node.data, i0 = d.search(/\S/), i1 = d.length - (d.length - d.trimEnd().length);
    const rg = node.ownerDocument.createRange(); rg.setStart(node, i0); rg.setEnd(node, i1);
    const rects = [...rg.getClientRects()].filter(x => x.width > 0.5);
    if (rects.length === 1) return draw(d.slice(i0, i1).replace(/\s+/g, ' '), rects[0]);
    const re = /\S+/g; let m; // wrapped: word by word
    while ((m = re.exec(d))) { const w = node.ownerDocument.createRange(); w.setStart(node, m.index); w.setEnd(node, m.index + m[0].length); const rc = w.getClientRects()[0]; if (rc) draw(m[0], rc); }
  };
  await walk(page);
  return { w: PW, h: PH, ops, imgs: used };
}
function pdfBuild(pages) {
  const objs = []; const add = s => { objs.push(s); return objs.length; };
  const cat = add(null), pagesId = add(null);
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const imgId = new Map(), kids = [];
  pages.forEach(p => p.imgs.forEach(im => { if (!imgId.has(im)) imgId.set(im, add({ stream: im.data, dict: `/Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode` })); }));
  pages.forEach(p => {
    const content = p.ops.join('\n'), cid = add({ stream: content, dict: '' });
    const xo = [...p.imgs].map(im => `/${im.name} ${imgId.get(im)} 0 R`).join(' ');
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pdfN(p.w)} ${pdfN(p.h)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xo ? ` /XObject << ${xo} >>` : ''} >> /Contents ${cid} 0 R >>`));
  });
  objs[cat - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [];
  objs.forEach((o, i) => {
    offs.push(out.length);
    if (typeof o === 'string') out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    else out += `${i + 1} 0 obj\n<< ${o.dict} /Length ${o.stream.length} >>\nstream\n${o.stream}\nendstream\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return bytes;
}
async function docPdf(docs, name) {
  // laid out in its own desktop-width frame, so phones get the same paper as a computer
  const fr = document.createElement('iframe'); fr.className = 'doc-pdf'; document.body.appendChild(fr);
  try {
    const fd = fr.contentDocument; fd.open();
    fd.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${[...document.querySelectorAll('style')].map(x => x.textContent).join('\n')}</style><style>html,body{margin:0;background:#fff}.fd-page{overflow:visible!important;margin:0 0 20px!important}</style></head><body><div id="pdfbox"></div></body></html>`);
    fd.close();
    const box = fd.getElementById('pdfbox'), pages = [], cache = new Map();
    for (const d of docs) {
      box.innerHTML = docPaper(d);
      for (const pg of box.querySelectorAll('.fd-page')) pages.push(await pdfPage(pg, cache));
    }
    const blob = new Blob([pdfBuild(pages)], { type: 'application/pdf' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|]/g, '-'); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } finally { fr.remove(); }
}
const docFile = (D, d) => `${nat3(D.cc)} DOC ${d.no} - ${d.title}.pdf`;
A.docpdf = async el => {
  const S = DOCV.set; if (!S || el.disabled) return;
  const list = S.list.slice().sort((a, b) => a.no - b.no), all = el.dataset.v === 'all';
  const cur = list.find(d => d.key === DOCV.key) || list[list.length - 1]; if (!cur) return;
  const t = el.textContent; el.disabled = true; el.textContent = 'Preparing…';
  try { await docPdf(all ? list : [cur], all ? `${nat3(S.cc)} ${S.year} ${S.event} - all documents.pdf` : docFile(S, cur)); }
  catch (e) { console.error(e); alert('Sorry, the PDF could not be made on this device.'); }
  finally { el.disabled = false; el.textContent = t; }
};
const _dpdf_modal = docModal;
docModal = function () {
  return _dpdf_modal.apply(this, arguments).replace('<button class="dkx-x" data-a="hxclose">', '<button class="doc-dl" data-a="docpdf">⬇ PDF</button><button class="doc-dl" data-a="docpdf" data-v="all">⬇ All (PDF)</button><button class="dkx-x" data-a="hxclose">');
};
