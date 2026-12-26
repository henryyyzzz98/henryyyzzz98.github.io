// ===================== THE PAGE FRAME =====================
// Every page except the broadcast view sits in one frame: a title with a red slash, a row of tabs or facts under it, the page
// itself (the only part that scrolls) and, where there is a next step, one red button. A page is a call of pgFrame(o):
//   cls: classes · track: the circuit behind the page · flag, chip (a colour) or back ([action, value]): what stands before the title
//   title, short (for a phone), code (after the slash), sub · go: [action, label, value, off] the red button
//   nav: [[action, value, label, on, more attributes]] the tabs, or stat: [[label, value, short label]] facts, or lead: html in their
//   place · side: buttons at the right end of that row · docs: false hides Documents, book: true shows the rulebook · body: the page
const pgTrack = () => G && G.cal && G.cal.length ? roundTrack(G, clamp(G.round || 0, 0, G.cal.length - 1)) : TRACK_BY_ID.spa || TRACKS[0];
const pgUnread = () => { const S = docSets(), D = WK && WK.docs || S[S.length - 1]; return D ? D.list.length - (D.seen || 0) : 0; };
let PG_ID = '';   // which page is on the screen: its title and what stands after the slash
function pgFrame(o) {
  PG_ID = o.title + o.code;
  const at = ([a, v]) => `data-a="${a}"${v != null && v !== '' ? ` data-v="${v}"` : ''}`, un = o.docs === false ? 0 : pgUnread(), code = o.code || '';
  const s0 = o.short || o.title, sh = `${s0} ${code}`.length > 20 ? s0.replace(/ \d{4}$/, '') : s0;
  const lead = o.back ? `<button class="wp-back" ${at(o.back)} aria-label="Back">${s5Ico('back')}</button>` : o.flag ? dkFlag(o.flag) : o.chip ? `<i class="wp-team" style="background:${o.chip}"></i>` : '';
  const tools = `${o.docs === false || !docSets().length ? '' : `<button class="wp-docs" data-a="docopen">${s5Ico('doc')}<span>Documents</span><b>${un > 0 ? un : ''}</b></button>`}${o.book ? `<button class="wp-docs" data-a="regopen">${s5Ico('doc')}<span>Rulebook</span><b></b></button>` : ''}${MUS.fail.w ? '' : `<button class="wp-mus ${MUS.on ? '' : 'off'}" data-a="mustog">${s5Ico('music')}<span>Music</span></button>`}`;
  const nav = o.nav ? o.nav.map(([a, v, l, on, x]) => `<button class="${on ? 'on' : ''}" ${at([a, v])} ${x || ''}>${esc(l)}</button>`).join('') : o.stat ? `<div class="wp-stat">${o.stat.map(([l, v, s]) => `<span><small>${l}</small><small class="sh">${s || l}</small><b>${v}</b></span>`).join('')}</div>` : o.lead || '';
  return noEmo(`<div class="wp ${o.cls || ''}" id="dk">${wpLine('wp-bg', 3.4, null, o.track || pgTrack())}<header>${lead}<h1 class="${`${sh} ${code}`.length > 22 ? 'sm' : ''}"><span class="lg">${o.title}</span><span class="sh">${sh}</span></h1>${code ? `<em>/</em><b>${esc(code)}</b>` : ''}<small>${o.sub || ''}</small><span class="tl">${o.bare ? '' : tools}</span></header>`
    + (o.go ? `<button class="wp-go" ${at([o.go[0], o.go[2]])} data-enter="1" ${o.go[3] ? 'disabled' : ''}>${wpChev}<span>${o.go[1]}</span></button>` : '')
    + (o.bare ? '' : `<nav class="${o.nav ? '' : 'nt'} ${o.side ? 'sd' : ''}">${nav}<span></span>${o.side || ''}${tools}</nav>`) + `<main>${o.body}</main></div>`);
}
// the words without the little pictures in front of them (flags are drawn, and a picture that stands alone means something)
const PG_EMO = /(?:[\u{1F000}-\u{1F1E5}\u{1F200}-\u{1FAFF}\u2614\u2618\u2620\u2692-\u269C\u26A0\u26A1\u26D4\u26F0-\u26FD\u2600-\u2603\u2702-\u270D\u270F\u2728\u274C\u2B50\u23E9-\u23F3](?:\uFE0F|\u200D|[\u{1F3FB}-\u{1F3FF}]|[\u2640\u2642\u2696\u{1F52C}])*\s*)+(?=[^\s<]|<[a-z])/gu;
const noEmo = h => h.replace(PG_EMO, '');

// ---------- the parts pages are made of ----------
const pgH = (t, right = '') => `<h2 class="pg-h"><span>${t}</span><i></i>${right ? `<small>${right}</small>` : ''}</h2>`;
const pgBox = (h, body, right = '', cls = '') => `<section class="wp-pn wp-pad pg-box ${cls}">${h ? `<h3><span>${h}</span>${right ? `<em>${right}</em>` : ''}</h3>` : ''}${body}</section>`;
const pgTx = s => s ? `<p>${s}</p>` : '';
const pgKv = (a, b, c = '') => `<div class="wp-kv"><span>${a}</span><b class="${c}">${b}</b></div>`;
const pgBar = (l, p, v, c, x = '') => `<div class="wp-kv pg-bar"><span>${l}</span><i><i style="width:${clamp(p, 0, 100).toFixed(1)}%;background:${c || '#FF2A4B'}"></i></i><b>${v}</b>${x}</div>`;
const pgAct = (a, sub, x = '') => `<div class="wp-kv pg-act"><span>${a}${sub ? `<small>${sub}</small>` : ''}</span>${x}</div>`;
// a button: label, action, its data ({v, d, k …}), and o: on, off, title, cls
const pgBt = (l, a, d = {}, o = {}) => `<button class="wp-bt ${o.on ? 'on' : ''} ${o.cls || ''}" data-a="${a}"${Object.entries(d).map(([k, v]) => ` data-${k}="${v}"`).join('')}${o.title ? ` title="${esc(o.title)}"` : ''}${o.off ? ' disabled' : ''}>${l}</button>`;
const pgBts = (L, cls = '') => { L = L.filter(Boolean); return L.length ? `<div class="pg-bts ${cls}">${L.join('')}</div>` : ''; };
const pgSeg = (L, cur, a, k = 'v', d = {}) => `<div class="wp-seg">${L.map(([v, l, t]) => `<button class="${cur === v ? 'on' : ''}" data-a="${a}" data-${k}="${v}"${Object.entries(d).map(([q, z]) => ` data-${q}="${z}"`).join('')}${t ? ` title="${esc(t)}"` : ''}>${l}</button>`).join('')}</div>`;
const pgSw = (b, sub, on, attr) => `<label class="wp-sw"><span><b>${b}</b>${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" ${attr} ${on ? 'checked' : ''}><i></i></label>`;
const pgCols = (L, n = 3, cls = '') => { L = L.filter(Boolean); return L.length ? `<div class="pg-cols ${cls}" data-n="${n}">${L.join('')}</div>` : ''; };
// a table with a full row in the team's colour. H: [title, width %, class] · L: { col, c: the cells, me, cls, prof or tprof: whose profile it opens }
function pgTable(H, L, note = '') {
  return `<table class="wp-t"><colgroup>${H.map(h => `<col style="width:${h[1]}%">`).join('')}</colgroup><thead><tr>${H.map(([h, , c]) => `<th scope="col" class="${c || ''}">${h}</th>`).join('')}</tr></thead><tbody>${L.map(r => `<tr class="${r.me ? 'me' : ''} ${r.cls || ''}"${r.prof ? ` data-prof="${r.prof}"` : ''}${r.tprof ? ` data-tprof="${r.tprof}"` : ''} style="--tc:${r.col || '#28303D'};--ti:${dkInk(r.col || '#28303D')}">${r.c.map((x, i) => `<td class="${H[i][2] || ''}">${x == null ? '' : x}</td>`).join('')}</tr>`).join('')}</tbody></table>${note}`;
}
const pgMe = d => G.player ? d.team === G.player : d.id === G.follow;
const pgNm = n => { const f = s5First(n).trim(), s = wpSur(n); return `${f ? `<span class="f">${esc(f)}</span> ` : ''}<b>${esc(s.toUpperCase())}</b>`; };
const pgDrv = d => `<span class="wp-who">${dkFlag(d.nat)}<span>${pgNm(d.name)}</span></span>`;
const pgSur = n => esc(wpSur(n).replace(/ (Jr|Sr)\.?$/i, '')), pgSurs = L => L.map(d => pgSur(typeof d === 'string' ? d : d.name)).join(' and '); // the surname in a sentence
const pgPts = n => (lmL() ? 'space' : 'point') + (n === 1 ? '' : 's');
const pgN = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// a page of the headquarters: the back arrow leads home
const pgHq = (title, body, o = {}) => pgFrame(Object.assign({ cls: 'hq', back: ['tab', 'home'], title, code: String(G.year), sub: `Round ${Math.min(G.round + 1, G.cal.length)} of ${G.cal.length}`, body }, o));
const pgMoney = () => { const me = G.teams[G.player]; return me ? [['Bank', fmtM(me.money)], capFor(G) === Infinity ? ['Cost cap', 'None', 'Cap'] : ['Cost cap left', fmtM(COST_CAP - me.spent), 'Cap left']] : []; };

// ---------- after a page is drawn ----------
// cards go to the shortest column, so a page has no holes whichever cards it shows
function pgMason() {
  const wide = window.innerWidth >= 900;
  document.querySelectorAll('.wp .pg-cols').forEach(b => {
    if (!wide || b.dataset.done) return; b.dataset.done = 1; const n = Math.min(+b.dataset.n || 3, b.children.length), L = [...b.children]; if (n < 2) return;
    const w = (b.clientWidth - 20 * (n - 1)) / n; L.forEach(x => { x.style.width = w + 'px'; }); const h = L.map(x => x.offsetHeight + 20), C = L.map(() => 0).slice(0, n), D = C.map(() => document.createElement('div'));
    L.forEach((x, i) => { x.style.width = ''; let k = 0; if (i < n) k = i; else C.forEach((v, j) => { if (v < C[k] - 1) k = j; }); C[k] += h[i]; D[k].appendChild(x); }); b.style.setProperty('--n', n); b.append(...D); b.classList.add('ms');
  });
}
// a page that is drawn again keeps its place; another page starts at the top
const pgKey = () => VIEW === 'weekend' ? 'wk' + WP.at + WP.step + WP.tab + WP.res + WP.rep : [VIEW, VIEW === 'hq' ? TAB : '', DK2.st, DK2.panel, DK2.arch ? DK2.arch.k + DK2.arch.tab : '', DK3.test ? 't' : '', G && G.customEdit ? 'cx' : '', LOTP ? LOTP.tab : '', PG_ID].join();
let PG_AT = '';
render = (function (prev) { return function () {
  const box = () => [document.querySelector('.wp main'), ...document.querySelectorAll('.wp [data-keep]')].filter(Boolean), was = box().map(b => [b.scrollLeft, b.scrollTop]), k0 = PG_AT, r = prev.apply(this, arguments);
  const w = document.querySelector('.wp'); PG_AT = w ? pgKey() : ''; if (!w) return r; pgMason();
  const s = document.querySelector('.wp-list'), c = s && s.scrollWidth > s.clientWidth && s.querySelector('.on'); if (c) s.scrollLeft = c.offsetLeft - s.offsetLeft - 60;   // on a phone the results are a strip
  if (PG_AT === k0) box().forEach((b, i) => { if (was[i]) { if (was[i][0]) b.scrollLeft = was[i][0]; if (was[i][1]) b.scrollTop = was[i][1]; } });
  else document.querySelectorAll('.wp [data-end]').forEach(b => { b.scrollLeft = b.scrollWidth; });   // … and the standings start at the latest races
  return r;
}; })(render);
{ let wide = window.innerWidth >= 900; window.addEventListener('resize', () => { const w = window.innerWidth >= 900; if (w !== wide) { wide = w; if (document.querySelector('.wp')) render(); } }); }
