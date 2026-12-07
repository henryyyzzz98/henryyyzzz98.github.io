// ===================== 📖 FIA REGULATIONS READER =====================
// The six sections of the 2026 FIA Formula 1 Regulations (A General, B Sporting, C Technical, D Financial F1 Teams,
// E Financial PU Manufacturers, F Operational), stored compressed (FIA_REGS_GZ in regdata.js) and unpacked on first use.
let FIA_REGS = null, FIA_IDX = null;
const REGV = { sec: 'B', id: null, q: '', only: false };
async function fiaRegsLoad() {
  if (FIA_REGS) return FIA_REGS;
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack the rulebook (needs DecompressionStream).');
  const bin = Uint8Array.from(atob(FIA_REGS_GZ), ch => ch.charCodeAt(0));
  const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  FIA_REGS = JSON.parse(txt); FIA_IDX = new Map();
  FIA_REGS.forEach(S => S.items.forEach((it, i) => { it.sec = S.k; it.i = i; FIA_IDX.set(it.id, it); }));
  return FIA_REGS;
}
const regSec = k => FIA_REGS.find(S => S.k === k);
// the article and everything under it
function regSub(it) { const S = regSec(it.sec), out = [it]; for (let k = it.i + 1; k < S.items.length; k++) { const x = S.items[k]; if (x.id.startsWith(it.id + '.') || x.id.startsWith(it.id + ' · ')) out.push(x); else if (x.lv <= it.lv) break; } return out; }
const regApplied = id => { if (typeof FIA_APPLIED === 'undefined') return null; for (let p = id; p; p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : '') { if (FIA_APPLIED[p]) return { id: p, txt: FIA_APPLIED[p] }; } return null; };
function regText(x) {
  // table-like lines (columns of figures, heavily indented headers) keep their layout and scroll sideways
  const L = x.split('\n'), isTab = l => /\S {3,}\S/.test(l) && !/[a-z]{3,} [a-z]{3,} [a-z]{3,} [a-z]{3,}/.test(l) || /^ {16,}\S/.test(l);
  let out = '', buf = [];
  const flush = () => { while (buf.length && !buf[buf.length - 1].trim()) buf.pop(); if (buf.length) { const ind = Math.min(...buf.filter(l => l.trim()).map(l => l.length - l.trimStart().length)); out += `<pre class="reg-tab">${regLinks(buf.map(l => l.slice(ind)).join('\n'))}</pre>`; buf = []; } };
  L.forEach(l => { if (isTab(l) || (buf.length && !l.trim())) buf.push(l); else { flush(); out += regLinks(l) + '\n'; } });
  flush(); return out.replace(/\n+$/, '');
}
function regLinks(x) {
  return esc(x).replace(/\b([A-F]\d{1,2}(?:\.\d+)+)([a-z]?)\b/g, (m, id, l) => FIA_IDX.has(id) ? `<button class="reg-ln" data-a="regart" data-v="${id}">${id}${l}</button>` : m);
}
function regArticle(it) {
  const sub = regSub(it).slice(0, 400), ap = regApplied(it.id);
  const S = regSec(it.sec);
  return `<div class="reg-doc"><div class="reg-crumb">Section ${S.k} · ${esc(S.name)} · Issue ${esc(S.issue)} · ${esc(S.date)}</div>
  ${ap ? `<div class="reg-in"><b>In Chequered Decades</b> ${ap.id !== it.id ? `(Art. ${ap.id}) ` : ''}${esc(ap.txt)}</div>` : ''}
  ${sub.map(x => { const a = FIA_APPLIED && FIA_APPLIED[x.id]; return `<section class="reg-art lv${Math.min(3, x.lv)}" id="reg-${x.id.replace(/[^\w]/g, '_')}"><h4><span>${esc(x.id)}</span> ${esc(x.t || '')}${a && x !== it ? ' <i class="reg-tag">In Chequered Decades</i>' : ''}</h4>${x.x ? `<div class="reg-x">${regText(x.x)}</div>` : ''}</section>`; }).join('')}</div>`;
}
function regList() {
  const q = REGV.q.trim().toLowerCase();
  if (q.length >= 2) {
    const res = [];
    for (const S of FIA_REGS) for (const it of S.items) {
      const hay = (it.id + ' ' + (it.t || '') + ' ' + it.x).toLowerCase(), k = hay.indexOf(q);
      if (k < 0) continue;
      const j = it.x.toLowerCase().indexOf(q), snip = j >= 0 ? it.x.slice(Math.max(0, j - 40), j + 70).replace(/\s+/g, ' ') : '';
      res.push(`<button class="${REGV.id === it.id ? 'on' : ''}" data-a="regart" data-v="${esc(it.id)}"><b>${esc(it.id)}</b><span>${esc(it.t || '')}</span>${snip ? `<small>…${esc(snip)}…</small>` : ''}</button>`);
      if (res.length >= 80) break;
    }
    return `<div class="reg-hint">${res.length >= 80 ? '80+' : res.length} matches</div>` + (res.join('') || '<div class="reg-hint">Nothing found.</div>');
  }
  const S = regSec(REGV.sec);
  const items = REGV.only ? FIA_REGS.flatMap(s2 => s2.items.filter(it => FIA_APPLIED[it.id])) : S.items.filter(it => it.lv <= 1);
  return items.map(it => `<button class="lv${it.lv}${REGV.id === it.id ? ' on' : ''}" data-a="regart" data-v="${esc(it.id)}"><b>${esc(it.id)}</b><span>${esc(it.t || (it.x || '').slice(0, 60))}</span>${FIA_APPLIED[it.id] ? '<i class="reg-tag">In Chequered Decades</i>' : ''}</button>`).join('');
}
function regModal() {
  if (!FIA_REGS) return `<div class="dkx-mod doc-mod"><div class="dkx-hd"><h2>FIA Regulations</h2><span class="sp"></span><button class="dkx-x" data-a="hxclose">✕</button></div><div class="reg-hint" style="padding:20px">${esc(REGV.err || 'Unpacking the rulebook…')}</div></div>`;
  const S = regSec(REGV.sec), cur = REGV.id && FIA_IDX.get(REGV.id) || S.items[0];
  return `<div class="dkx-mod doc-mod reg-mod"><div class="dkx-hd"><div><h2>📖 2026 FIA Formula 1 Regulations</h2><div class="dk-mut">${FIA_REGS.reduce((a, s) => a + s.items.length, 0)} articles · six sections · tap <i class="reg-tag">In Chequered Decades</i> for the rules the game follows</div></div><span class="sp"></span><button class="dkx-x" data-a="hxclose">✕</button></div>
  <div class="reg-bar"><div class="reg-secs">${FIA_REGS.map(s => `<button class="${s.k === REGV.sec && !REGV.q ? 'on' : ''}" data-a="regsec" data-v="${s.k}" title="${esc(s.name)} · Issue ${esc(s.issue)}"><b>${s.k}</b> ${esc(s.name)}</button>`).join('')}</div>
  <input id="reg-q" type="search" placeholder="Search all sections — e.g. safety car, 107%, B8.2" value="${esc(REGV.q)}" aria-label="Search the regulations">
  <label class="reg-only"><input type="checkbox" data-a="regonly" ${REGV.only ? 'checked' : ''}> In Chequered Decades only</label></div>
  <div class="doc-wrap"><div class="doc-list reg-list">${regList()}</div><div class="doc-view reg-view">${regArticle(cur)}</div></div></div>`;
}
function regRefresh(keepList) {
  const m = document.querySelector('.reg-mod'); if (!m) return hxOpen(regModal());
  const S = regSec(REGV.sec), cur = REGV.id && FIA_IDX.get(REGV.id) || S.items[0];
  if (!keepList) m.querySelector('.reg-list').innerHTML = regList();
  else m.querySelectorAll('.reg-list button').forEach(b => b.classList.toggle('on', b.dataset.v === REGV.id));
  m.querySelectorAll('.reg-secs button').forEach(b => b.classList.toggle('on', b.dataset.v === REGV.sec && !REGV.q));
  const v = m.querySelector('.reg-view'); v.innerHTML = regArticle(cur); v.scrollTop = 0;
}
Object.assign(A, {
  async regopen(el) {
    const id = el && el.dataset && el.dataset.v; if (id && /^[A-F]/.test(id)) { REGV.id = id; REGV.sec = id[0]; }
    hxOpen(regModal());
    try { await fiaRegsLoad(); if (REGV.id && !FIA_IDX.has(REGV.id)) REGV.id = null; hxOpen(regModal()); } catch (e) { REGV.err = e.message; hxOpen(regModal()); }
  },
  regsec(el) { REGV.sec = el.dataset.v; REGV.id = null; REGV.q = ''; const q = document.getElementById('reg-q'); if (q) q.value = ''; regRefresh(); },
  regart(el, ev) { if (ev && ev.preventDefault) ev.preventDefault(); const it = FIA_IDX && FIA_IDX.get(el.dataset.v); if (!it) return; REGV.id = it.id; const sw = REGV.sec !== it.sec; REGV.sec = it.sec; regRefresh(!sw && !el.classList.contains('reg-ln')); },
  regonly(el) { REGV.only = !!el.checked; REGV.q = ''; regRefresh(); }
});
let _regT = 0;
document.addEventListener('input', ev => {
  if (!ev.target || ev.target.id !== 'reg-q') return;
  clearTimeout(_regT); _regT = setTimeout(() => { REGV.q = ev.target.value; regRefresh(); }, 180);
}, true);
// entry points: the official documents window, the regulations settings and the FIA Docs tab
docModal = (function (prev) { return function () { return prev.apply(this, arguments).replace('<button class="dkx-x" data-a="hxclose">', '<button class="doc-dl" data-a="regopen">📖 Regulations</button><button class="dkx-x" data-a="hxclose">'); }; })(docModal);
crForm = (function (prev) { return function () { return `<div class="reg-cta"><button data-a="regopen">📖 Read the 2026 FIA Regulations</button><span class="dk-mut">All six sections, searchable. Rules marked <i class="reg-tag">In Chequered Decades</i> are the ones the game follows.</span></div>` + prev.apply(this, arguments); }; })(crForm);
