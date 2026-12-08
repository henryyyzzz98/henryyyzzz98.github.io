// ===================== Lottery Draw (gameplay mod) =====================
// Before every race weekend a drum draws drivers: some are boosted, some handicapped.
// Drivers keep their totals for life; constructors keep theirs (capped) and pass a slice on to their drivers each season.
const LOT_DA = [['pace', 'Pace'], ['craft', 'Racecraft'], ['cons', 'Consistency'], ['wet', 'Wet weather'], ['tyre', 'Tyre management']];
const LOT_TA = [['aero', 'Aero'], ['chassis', 'Chassis'], ['power', 'Power'], ['rel', 'Reliability']];
function lotDefaults() {
  const drv = {}, team = {};
  LOT_DA.forEach(([k]) => drv[k] = { on: true, size: 0.6 });
  LOT_TA.forEach(([k]) => team[k] = { on: true, size: 0.35 });
  return { on: false, auto: false, nB: 5, nH: 5, drv, team, dCeil: 99, dFloor: 40, tCeil: 99, tFloor: 30, cap: 8, sup: true, supN: 5, supX: 2, talent: 20 };
}
// numeric fields: [min, max, step]
const LOT_NUM = { nB: [0, 12, 1], nH: [0, 12, 1], dCeil: [60, 110, 1], dFloor: [20, 90, 1], tCeil: [60, 110, 1], tFloor: [20, 90, 1], cap: [0, 40, 0.5], supN: [2, 20, 1], supX: [1, 5, 0.5], talent: [0, 100, 5] };
const lotR2 = x => Math.round(x * 100) / 100;
const lotClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lotSign = x => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(2).replace(/\.?0+$/, '');
let LOTP = null;           // view state of the draw screen
let LOT_TIMER = null;

const lotOn = (G0 = G) => !!(G0 && G0.lot && G0.lot.on);
const lotKey = (G0 = G) => G0.year + '-' + G0.round;
const lotSeasonNo = (G0 = G) => G0.year - G0.lot.y0 + 1;
const lotSuper = (G0 = G) => { const o = G0.lot.opt; return !!o.sup && o.supN > 0 && lotSeasonNo(G0) % o.supN === 0; };
const lotNeed = (G0 = G) => lotOn(G0) && !G0.needTeam && G0.round < G0.cal.length && G0.lot.applied !== lotKey(G0);
const lotTeamOff = (G0, tid) => (G0.lot.t[tid] = G0.lot.t[tid] || { aero: 0, chassis: 0, power: 0, rel: 0 });
const lotDrvOff = (G0, id) => (G0.lot.d[id] = G0.lot.d[id] || { pace: 0, craft: 0, cons: 0, wet: 0, tyre: 0 });

// ---------- power is per constructor, not on the shared engine ----------
teamPower = (function (prev) {
  return function (G0, t) {
    const p = prev.apply(this, arguments);
    if (!G0 || !G0.lot || !t || !G0.lot.t[t.id] || !G0.lot.t[t.id].power) return p;
    const o = G0.lot.opt; return lotClamp(p + G0.lot.t[t.id].power, Math.min(o.tFloor, p), Math.max(o.tCeil, p));
  };
})(teamPower);

// ---------- the draw ----------
function lotEntries() { return weekendEntries(G).filter(e => e.d && e.t); }
function lotPool() { return lotEntries().map(e => e.d); }
function lotDraw() {
  const o = G.lot.opt, ent = lotEntries(), tm = {}; ent.forEach(e => tm[e.d.id] = e.t.id); const pool = ent.map(e => e.d);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let nB = o.nB, nH = o.nH;
  while (nB + nH > pool.length && (nB || nH)) { if (nB >= nH && nB) nB--; else nH--; }
  const boost = pool.slice(0, nB).map(d => d.id), hand = pool.slice(nB, nB + nH).map(d => d.id);
  const sup = lotSuper();
  G.lot.pending = { key: lotKey(), boost, hand, sup, tm, eff: lotEffects(boost, hand, sup, tm) };
  return G.lot.pending;
}
function lotEffects(boost, hand, sup, tm = {}) {
  const o = G.lot.opt, mult = sup ? o.supX : 1, d = {}, t = {}, sign = {};
  const doDrv = (id, s) => {
    const D = G.drivers[id]; if (!D) return; const e = d[id] = {};
    LOT_DA.forEach(([k]) => {
      const c = o.drv[k]; if (!c.on || !c.size) return;
      const cur = D[k], nv = s > 0 ? Math.max(cur, Math.min(o.dCeil, cur + c.size * mult)) : Math.min(cur, Math.max(o.dFloor, cur - c.size * mult));
      const dv = lotR2(nv - cur); if (dv) e[k] = dv;
    });
    const tid = tm[id] || D.team; if (tid) sign[tid] = (sign[tid] || 0) + s;
  };
  boost.forEach(id => doDrv(id, 1)); hand.forEach(id => doDrv(id, -1));
  Object.entries(sign).forEach(([tid, s]) => {
    const T = G.teams[tid]; if (!T || !s) return; const e = t[tid] = {}, cum = G.lot.t[tid] || {};
    LOT_TA.forEach(([k]) => {
      const c = o.team[k]; if (!c.on || !c.size) return;
      let want = s * c.size * mult;
      const before = cum[k] || 0, after = lotClamp(before + want, -o.cap, o.cap);   // lifetime cap
      want = after - before;
      const cur = k === 'power' ? teamPower(G, T) : T[k];
      const nv = want > 0 ? Math.max(cur, Math.min(o.tCeil, cur + want)) : Math.min(cur, Math.max(o.tFloor, cur + want));   // ceiling / floor
      const dv = lotR2(nv - cur); if (dv) e[k] = dv;
    });
    e._s = s;
  });
  return { d, t };
}
function lotApply(silent) {
  const P = G.lot.pending; if (!P || P.key !== lotKey()) return;
  P.eff = lotEffects(P.boost, P.hand, P.sup, P.tm);   // re-check limits against the current ratings
  Object.entries(P.eff.d).forEach(([id, e]) => { const D = G.drivers[id], off = lotDrvOff(G, id); Object.entries(e).forEach(([k, v]) => { D[k] = lotR2(D[k] + v); off[k] = lotR2(off[k] + v); }); });
  Object.entries(P.eff.t).forEach(([tid, e]) => { const T = G.teams[tid], off = lotTeamOff(G, tid); LOT_TA.forEach(([k]) => { const v = e[k]; if (!v) return; if (k !== 'power') T[k] = lotR2(T[k] + v); off[k] = lotR2(off[k] + v); }); });
  G.lot.applied = P.key; G.lot.last = P; G.lot.pending = null;
  G.lot.hist.unshift({ y: G.year, r: G.round + 1, b: P.boost, h: P.hand, s: P.sup ? 1 : 0 });
  if (G.lot.hist.length > 240) G.lot.hist.length = 240;
  const nm = id => G.drivers[id] ? G.drivers[id].name.split(' ').slice(-1)[0] : '?';
  news(G, `🎱 ${P.sup ? 'SUPER DRAW' : 'Lottery draw'}: boosted ${P.boost.map(nm).join(', ') || '—'} · handicapped ${P.hand.map(nm).join(', ') || '—'}`);
  if (!silent && typeof autosave === 'function') autosave();
}
function lotUndo() {
  const P = G.lot.last; if (!P || P.key !== lotKey() || G.lot.applied !== P.key || (WK && WK.round === G.round)) return false;
  Object.entries(P.eff.d).forEach(([id, e]) => { const D = G.drivers[id], off = lotDrvOff(G, id); Object.entries(e).forEach(([k, v]) => { if (D) D[k] = lotR2(D[k] - v); off[k] = lotR2(off[k] - v); }); });
  Object.entries(P.eff.t).forEach(([tid, e]) => { const T = G.teams[tid], off = lotTeamOff(G, tid); LOT_TA.forEach(([k]) => { const v = e[k]; if (!v) return; if (k !== 'power' && T) T[k] = lotR2(T[k] - v); off[k] = lotR2(off[k] - v); }); });
  G.lot.applied = null; G.lot.last = null; G.lot.pending = P; G.lot.hist.shift();
  G.news = (G.news || []).filter((n, i) => !(i === 0 && /^🎱/.test(n.s)));
  if (typeof autosave === 'function') autosave();
  return true;
}

// ---------- persistence through the seasons ----------
// real-history saves rebuild drivers and cars every year: put each one's lottery total back on top
loadSeason = (function (prev) {
  return function (G0) {
    const r = prev.apply(this, arguments);
    if (G0 && G0.lot && G0.lot.on) {
      const o = G0.lot.opt;
      Object.values(G0.drivers).forEach(D => { const off = G0.lot.d[D.id]; if (!off) return; LOT_DA.forEach(([k]) => { if (off[k]) D[k] = lotR2(lotClamp(D[k] + off[k], Math.min(o.dFloor, D[k]), Math.max(o.dCeil, D[k]))); }); });
      Object.values(G0.teams).forEach(T => { const off = G0.lot.t[T.id]; if (!off) return; ['aero', 'chassis', 'rel'].forEach(k => { if (off[k]) T[k] = lotR2(lotClamp(T[k] + off[k], Math.min(o.tFloor, T[k]), Math.max(o.tCeil, T[k]))); }); });
      G0.lot.pending = null;
    }
    return r;
  };
})(loadSeason);
// career saves pull every car towards the pack each winter: the lottery total is kept out of that
endSeason = (function (prev) {
  return function (G0) {
    if (!G0 || !G0.lot || !G0.lot.on) return prev.apply(this, arguments);
    const k3 = ['aero', 'chassis', 'rel'];
    Object.values(G0.teams).forEach(T => { const off = G0.lot.t[T.id]; if (off) k3.forEach(k => { T[k] -= off[k] || 0; }); });
    const r = prev.apply(this, arguments);
    Object.values(G0.teams).forEach(T => { const off = G0.lot.t[T.id]; if (off) k3.forEach(k => { T[k] = lotR2(T[k] + (off[k] || 0)); }); });
    G0.lot.pending = null;
    return r;
  };
})(endSeason);
// talent: a slice of each constructor's lottery total rubs off on whoever drives for it
function lotTalent(G0) {
  const o = G0.lot.opt, f = (o.talent || 0) / 100, out = [];
  if (!f) return out;
  Object.values(G0.teams).forEach(T => {
    const off = G0.lot.t[T.id]; if (!off) return;
    const ks = LOT_TA.filter(([k]) => o.team[k].on).map(([k]) => k); if (!ks.length) return;
    const mean = ks.reduce((s, k) => s + (off[k] || 0), 0) / ks.length, g = lotR2(mean * f);
    if (Math.abs(g) < 0.01) return;
    Object.values(G0.drivers).filter(D => D.team === T.id && !D.retired).forEach(D => {
      const doff = lotDrvOff(G0, D.id); let any = 0;
      LOT_DA.forEach(([k]) => { if (!o.drv[k].on) return; const nv = g > 0 ? Math.max(D[k], Math.min(o.dCeil, D[k] + g)) : Math.min(D[k], Math.max(o.dFloor, D[k] + g)); const dv = lotR2(nv - D[k]); if (dv) { D[k] = lotR2(nv); doff[k] = lotR2(doff[k] + dv); any = 1; } });
    });
    out.push({ id: T.id, g });
  });
  G0.lot.talent = { y: G0.year, list: out };
  if (out.length) news(G0, `🎱 Lottery talent ${G0.year}: ${out.sort((a, b) => b.g - a.g).map(x => `${G0.teams[x.id].name} ${lotSign(x.g)}`).join(' · ')}`);
  return out;
}
A.endseason = (function (prev) {
  return function () {
    const r = prev.apply(this, arguments);
    if (lotOn()) { lotTalent(G); if (SEASON_SUM) SEASON_SUM.lotTalent = G.lot.talent; autosave(); render(); }
    return r;
  };
})(A.endseason);

// ---------- weekend entry ----------
['gowk', 'gowkrace'].forEach(k => {
  const f = A[k];
  A[k] = function () {
    if (lotNeed() && !G.lot.opt.auto) { lotOpen(k); return; }
    return f.apply(this, arguments);
  };
});
// any other way into a weekend (automatic draws, resumed saves): draw and apply without the show
startWeekend = (function (prev) {
  return function () {
    if (lotNeed()) { if (!G.lot.pending || G.lot.pending.key !== lotKey()) lotDraw(); lotApply(true); }
    return prev.apply(this, arguments);
  };
})(startWeekend);

function lotOpen(next) {
  if (!G.lot.pending || G.lot.pending.key !== lotKey()) lotDraw();
  LOTP = { next: next || LOTP && LOTP.next || 'gowk', shown: G.lot.applied === lotKey() ? 99 : 0, phase: G.lot.applied === lotKey() ? 'done' : 'ready', mode: null, tab: 'draw' };
  VIEW = 'lottery'; render(); window.scrollTo && window.scrollTo(0, 0);
}

// ---------- view ----------
function lotOrder(P) { const o = []; for (let i = 0; i < Math.max(P.boost.length, P.hand.length); i++) { if (P.boost[i]) o.push([P.boost[i], 1]); if (P.hand[i]) o.push([P.hand[i], -1]); } return o; }
function lotBall(id, cls = '') {
  const D = G.drivers[id], T = D && G.teams[D.team];
  return `<span class="ld-ball ${cls}" style="--bc:${T ? T.color : '#888'}" title="${D ? esc(D.name) : ''}"><b>${D ? esc(D.code || D.name.slice(0, 3).toUpperCase()) : '?'}</b></span>`;
}
function lotDrum(P, shown) {
  const out = new Set(lotOrder(P).slice(0, shown).map(x => x[0]));
  const ids = lotPool().map(d => d.id).filter(id => !out.has(id));
  const balls = ids.map((id, i) => { const a = (i * 137.5) % 360, rr = 18 + (i * 29) % 58; return `<span class="ld-dball" style="--a:${a}deg;--r:${rr}px;--dl:${(i % 7) * -0.23}s">${lotBall(id)}</span>`; }).join('');
  return `<div class="ld-drum ${LOTP.phase === 'drawing' ? 'spin' : ''}" id="lotdrum"><div class="ld-cage">${balls}</div><div class="ld-chute"></div></div>`;
}
function lotColItem(id, s, P) {
  const D = G.drivers[id]; if (!D) return '';
  const e = P.eff.d[id] || {}, T = G.teams[(P.tm && P.tm[id]) || D.team];
  const sum = Object.values(e).reduce((a, b) => a + b, 0);
  const ovB = overall(D) - (G.lot.applied === P.key ? LOT_DA.reduce((a, [k]) => a + (e[k] || 0) * { pace: .45, craft: .2, cons: .15, wet: .1, tyre: .1 }[k], 0) : 0);
  const ovA = ovB + LOT_DA.reduce((a, [k]) => a + (e[k] || 0) * { pace: .45, craft: .2, cons: .15, wet: .1, tyre: .1 }[k], 0);
  return `<div class="ld-item ${s > 0 ? 'up' : 'dn'}">${lotBall(id, 'sm')}<div class="sp"><b>${esc(D.name)}</b><div class="small mut">${T ? esc(T.name) : 'Free agent'} · OVR ${ovB.toFixed(1)} → <b class="${s > 0 ? 'ld-g' : 'ld-r'}">${ovA.toFixed(1)}</b></div>
    <div class="ld-chips">${LOT_DA.map(([k, n]) => e[k] ? `<span class="${e[k] > 0 ? 'ld-g' : 'ld-r'}">${n.split(' ')[0]} ${lotSign(e[k])}</span>` : '').join('')}${!sum ? '<span class="mut">at the limit — no change</span>' : ''}</div></div></div>`;
}
function lotTeamTable(P) {
  const rows = Object.entries(P.eff.t).sort((a, b) => b[1]._s - a[1]._s);
  if (!rows.length) return '<div class="small mut">No constructor effects.</div>';
  return `<div class="ld-scroll"><table class="ld-tt"><tr><th>Constructor</th><th>Balls</th>${LOT_TA.map(([, n]) => `<th>${n}</th>`).join('')}<th>Lifetime</th></tr>${rows.map(([tid, e]) => {
    const T = G.teams[tid], cum = G.lot.t[tid] || {}, tot = LOT_TA.reduce((s, [k]) => s + (cum[k] || 0), 0) / 4 + (G.lot.applied === P.key ? 0 : LOT_TA.reduce((s, [k]) => s + (e[k] || 0), 0) / 4);
    return `<tr><td>${tbar(tid)}${esc(T ? T.name : tid)}</td><td>${e._s > 0 ? '🟢'.repeat(e._s) : e._s < 0 ? '🔴'.repeat(-e._s) : '⚪'}</td>${LOT_TA.map(([k]) => `<td class="${e[k] > 0 ? 'ld-g' : e[k] < 0 ? 'ld-r' : 'mut'}">${e[k] ? lotSign(e[k]) : '·'}</td>`).join('')}<td class="${tot > 0 ? 'ld-g' : tot < 0 ? 'ld-r' : 'mut'}">${lotSign(lotR2(tot))}</td></tr>`;
  }).join('')}</table></div><div class="small mut" style="margin-top:4px">Lifetime = average of the four ratings' running totals after this draw (cap ±${G.lot.opt.cap} each). Cancelled-out balls show ⚪.</div>`;
}
function lotTotals() {
  const o = G.lot.opt;
  const ts = Object.values(G.teams).map(T => { const c = G.lot.t[T.id] || {}; return { T, c, m: LOT_TA.reduce((s, [k]) => s + (c[k] || 0), 0) / 4 }; }).sort((a, b) => b.m - a.m);
  const ds = Object.values(G.drivers).filter(D => D.team && G.lot.d[D.id]).map(D => { const c = G.lot.d[D.id]; return { D, c, m: LOT_DA.reduce((s, [k]) => s + (c[k] || 0) * { pace: .45, craft: .2, cons: .15, wet: .1, tyre: .1 }[k], 0) }; }).filter(x => Math.abs(x.m) >= 0.005).sort((a, b) => b.m - a.m);
  const h = G.lot.hist.slice(0, 12);
  return `<div class="grid g2"><div class="card"><h3>Constructors — running totals</h3><table class="ld-tt"><tr><th>Team</th>${LOT_TA.map(([, n]) => `<th>${n}</th>`).join('')}</tr>${ts.map(x => `<tr><td>${tbar(x.T.id)}${esc(x.T.name)}</td>${LOT_TA.map(([k]) => `<td class="${x.c[k] > 0 ? 'ld-g' : x.c[k] < 0 ? 'ld-r' : 'mut'}">${x.c[k] ? lotSign(x.c[k]) : '·'}</td>`).join('')}</tr>`).join('')}</table>
    <div class="small mut" style="margin-top:6px">Each rating can drift at most ±${o.cap} from where the team started. ${o.talent ? `Every winter ${o.talent}% of the average total rubs off on the team's drivers.` : 'Talent rub-off is off.'}</div></div>
    <div class="card"><h3>Drivers — overall from the lottery</h3>${ds.length ? `<table class="ld-tt"><tr><th>Driver</th><th>Team</th><th>OVR</th></tr>${ds.slice(0, 12).map(x => `<tr><td>${esc(x.D.name)}</td><td>${tbar(x.D.team)}${esc(G.teams[x.D.team].name)}</td><td class="ld-g">${lotSign(lotR2(x.m))}</td></tr>`).join('')}${ds.length > 12 ? `<tr><td colspan="3" class="mut small">…</td></tr>` : ''}${ds.slice(Math.max(12, ds.length - 5)).map(x => `<tr><td>${esc(x.D.name)}</td><td>${tbar(x.D.team)}${esc(G.teams[x.D.team].name)}</td><td class="${x.m < 0 ? 'ld-r' : 'ld-g'}">${lotSign(lotR2(x.m))}</td></tr>`).join('')}</table>` : '<div class="small mut">No driver has been drawn yet.</div>'}
    <h3 style="margin-top:14px">Recent draws</h3>${h.length ? h.map(x => `<div class="small" style="margin:3px 0">${x.s ? '⭐ ' : ''}<b>${x.y} R${x.r}</b> <span class="ld-g">▲ ${x.b.map(id => G.drivers[id] ? esc(G.drivers[id].code || G.drivers[id].name) : '?').join(' ')}</span> <span class="ld-r">▼ ${x.h.map(id => G.drivers[id] ? esc(G.drivers[id].code || G.drivers[id].name) : '?').join(' ')}</span></div>`).join('') : '<div class="small mut">None yet.</div>'}</div></div>`;
}
function viewLottery() {
  const P = G.lot.applied === lotKey() ? G.lot.last : G.lot.pending, o = G.lot.opt;
  if (!P) return '<div class="card">No draw.</div>';
  const t = roundTrack(G, G.round), applied = G.lot.applied === P.key, ord = lotOrder(P), shown = Math.min(LOTP.shown, ord.length), done = shown >= ord.length;
  const col = s => ord.slice(0, shown).filter(x => x[1] === s).map(x => lotColItem(x[0], s, P)).join('');
  const head = `<div class="ld-head ${P.sup ? 'sup' : ''}"><div><div class="wk-round">ROUND ${G.round + 1} OF ${G.cal.length} · ${G.year} · SEASON ${lotSeasonNo()} OF THIS SAVE</div><div class="ld-title">${P.sup ? '⭐ SUPER DRAW ⭐' : '🎱 LOTTERY DRAW'}</div>
    <div class="mut">${flag(t.cc)} ${esc(t.short)} GP · ${lotPool().length} balls in the drum · ${P.boost.length} boosted, ${P.hand.length} handicapped${P.sup ? ` · every effect ×${o.supX}` : ''}</div></div>
    <div class="row"><button class="sm ${LOTP.tab === 'draw' ? 'on' : ''}" data-a="lottab" data-v="draw">Draw</button><button class="sm ${LOTP.tab === 'tot' ? 'on' : ''}" data-a="lottab" data-v="tot">Running totals</button></div></div>`;
  if (LOTP.tab === 'tot') return head + lotTotals() + `<div class="row" style="margin:14px 0 40px"><button data-a="lotback">‹ HQ</button><span class="sp"></span><button class="pri" data-a="lottab" data-v="draw">Back to the draw</button></div>`;
  let ctl = '';
  if (LOTP.phase === 'ready') ctl = `<div class="ld-ctl"><div class="small mut">${applied ? '' : 'The draw is waiting. How do you want to watch it?'}</div><div class="row" style="justify-content:center"><button class="pri" data-a="lotgo" data-v="full">🎬 Watch the full draw</button><button data-a="lotgo" data-v="quick">⏩ Quick draw</button><button data-a="lotgo" data-v="result">Straight to the result</button></div></div>`;
  else if (LOTP.phase === 'drawing') ctl = `<div class="ld-ctl"><div class="row" style="justify-content:center"><button class="sm" data-a="lotgo" data-v="result">Skip to the result ›</button></div></div>`;
  else if (!applied) ctl = `<div class="ld-ctl"><div class="row" style="justify-content:center"><button class="pri" data-a="lotapply">✔ Apply the draw</button><button data-a="lotredraw">🔄 Draw again</button></div><div class="small mut" style="text-align:center;margin-top:6px">Nothing changes until you apply. You can draw again as often as you like… but the fun is accepting your fate.</div></div>`;
  else ctl = `<div class="ld-ctl"><div class="banner" style="text-align:center">✔ Applied — the changes are in your save.</div><div class="row" style="justify-content:center;margin-top:8px"><button data-a="lotundo">↩ Undo the draw</button><button class="pri" data-a="lotcont">Continue to the weekend →</button></div></div>`;
  return head + `<div class="ld-stage"><div class="ld-col up"><h3 class="ld-g">▲ Boosted</h3><div id="lotB">${col(1)}</div></div>${lotDrum(P, shown)}<div class="ld-col dn"><h3 class="ld-r">▼ Handicapped</h3><div id="lotH">${col(-1)}</div></div></div>${ctl}
    ${done ? `<div class="card" style="margin-top:12px"><h3>Constructors</h3>${lotTeamTable(P)}</div>` : ''}
    <div class="row" style="margin:14px 0 40px"><button data-a="lotback">‹ HQ</button><span class="sp"></span>${applied ? '' : '<span class="small mut">The draw stays waiting until you apply it.</span>'}</div>`;
}
function lotRedraw() { const y = window.scrollY; render(); window.scrollTo && window.scrollTo(0, y); }
function lotStep() {
  clearTimeout(LOT_TIMER);
  if (VIEW !== 'lottery' || !LOTP || LOTP.phase !== 'drawing') return;
  const P = G.lot.pending || G.lot.last, n = lotOrder(P).length;
  LOTP.shown++;
  if (LOTP.shown >= n) { LOTP.phase = 'done'; LOTP.shown = n; lotRedraw(); return; }
  const ord = lotOrder(P), [id, s] = ord[LOTP.shown - 1];
  const box = document.getElementById(s > 0 ? 'lotB' : 'lotH'), drum = document.getElementById('lotdrum');
  if (!box || !drum) { lotRedraw(); return; }
  box.insertAdjacentHTML('beforeend', lotColItem(id, s, P)); box.lastElementChild.classList.add('pop');
  const b = [...drum.querySelectorAll('.ld-ball')].find(x => x.title === (G.drivers[id] && G.drivers[id].name)); if (b) b.parentElement.remove();
  const ch = drum.querySelector('.ld-chute'); if (ch) { ch.innerHTML = lotBall(id, 'out ' + (s > 0 ? 'g' : 'r')); }
  LOT_TIMER = setTimeout(lotStep, LOTP.mode === 'full' ? 1700 : 380);
}
Object.assign(A, {
  lottab(el) { LOTP.tab = el.dataset.v; lotRedraw(); },
  lotgo(el) {
    const m = el.dataset.v, P = G.lot.pending || G.lot.last, n = lotOrder(P).length;
    clearTimeout(LOT_TIMER);
    if (m === 'result') { LOTP.phase = 'done'; LOTP.shown = n; lotRedraw(); return; }
    LOTP.mode = m; LOTP.phase = 'drawing'; LOTP.shown = 0; lotRedraw();
    LOT_TIMER = setTimeout(lotStep, m === 'full' ? 1400 : 300);
  },
  lotapply() { lotApply(); LOTP.phase = 'done'; toast(G.lot.last && G.lot.last.sup ? '⭐ Super draw applied' : '🎱 Draw applied'); lotRedraw(); },
  lotredraw() { clearTimeout(LOT_TIMER); lotDraw(); LOTP.phase = 'ready'; LOTP.shown = 0; lotRedraw(); },
  lotundo() { if (lotUndo()) { toast('Draw undone'); LOTP.phase = 'done'; LOTP.shown = 99; } else toast('Too late to undo — the weekend has started'); lotRedraw(); },
  lotcont() { clearTimeout(LOT_TIMER); const k = LOTP.next || 'gowk'; LOTP = null; VIEW = 'hq'; A[k](); },
  lotback() { clearTimeout(LOT_TIMER); LOTP = null; VIEW = 'hq'; TAB = 'home'; render(); window.scrollTo && window.scrollTo(0, 0); },
  lotopen() { lotOpen('gowk'); },
  lotview() { if (!G.lot.pending && G.lot.applied !== lotKey()) lotDraw(); lotOpen(LOTP && LOTP.next || 'gowk'); LOTP.tab = 'tot'; lotRedraw(); }
});
render = (function (prev) {
  return function () {
    if (VIEW === 'lottery') {
      if (!G || !lotOn() || (!G.lot.pending && G.lot.applied !== lotKey()) || !LOTP) { VIEW = 'hq'; return prev.apply(this, arguments); }
      if (typeof raf !== 'undefined') cancelAnimationFrame(raf);
      $app().innerHTML = topBar(true) + `<div class="wrap"><div class="ld-page">${viewLottery()}</div></div>`;
      return;
    }
    return prev.apply(this, arguments);
  };
})(render);

// ---------- HQ reminder ----------
hqHome = (function (prev) {
  return function () {
    const h = prev.apply(this, arguments);
    if (!lotOn() || G.needTeam || G.round >= G.cal.length) return h;
    const sup = lotSuper(), o = G.lot.opt;
    let c;
    if (G.lot.applied === lotKey()) {
      const P = G.lot.last, nm = id => G.drivers[id] ? esc(G.drivers[id].code || G.drivers[id].name) : '?';
      c = `<div class="card ld-hq done"><div class="row"><span class="ld-mini">🎱</span><div class="sp"><b>Round ${G.round + 1} draw applied</b>${P && P.sup ? ' <span class="chip">⭐ Super draw</span>' : ''}<div class="small"><span class="ld-g">▲ ${P ? P.boost.map(nm).join(' ') : ''}</span> &nbsp; <span class="ld-r">▼ ${P ? P.hand.map(nm).join(' ') : ''}</span></div></div><button class="sm" data-a="lotopen">View</button><button class="sm" data-a="lotview">Totals</button></div></div>`;
    } else {
      c = `<div class="card ld-hq ${sup ? 'sup' : ''}"><div class="row"><span class="ld-mini">🎱</span><div class="sp"><b>${sup ? '⭐ Super draw waiting' : 'The lottery draw is waiting'}</b><div class="small mut">Round ${G.round + 1}: ${o.nB} boosted, ${o.nH} handicapped${sup ? ` · effects ×${o.supX} this season` : ''}${o.auto ? ' · applies automatically when the weekend starts' : ''}</div></div><button class="pri sm" data-a="lotopen">Open the draw</button><button class="sm" data-a="lotview">Totals</button></div></div>`;
    }
    return c + h;
  };
})(hqHome);

// ---------- new-game options ----------
A.newgame = (function (prev) { return function () { SETUP_LOT = lotDefaults(); return prev.apply(this, arguments); }; })(A.newgame);
let SETUP_LOT = lotDefaults();
function lotNumIn(path, v) { const [mn, mx, st] = LOT_NUM[path.split('.').pop()] || [0, 10, 0.05]; return `<input type="number" class="ld-num" data-lot="${path}" value="${v}" min="${mn}" max="${mx}" step="${st}">`; }
function lotSetupCard() {
  const o = SETUP_LOT;
  const eff = (grp, list) => list.map(([k, n]) => `<label class="ld-opt"><input type="checkbox" data-lot="${grp}.${k}.on" ${o[grp][k].on ? 'checked' : ''}> <span class="sp">${n}</span> ± <input type="number" class="ld-num" data-lot="${grp}.${k}.size" value="${o[grp][k].size}" min="0" max="5" step="0.05"></label>`).join('');
  return `<div class="card ld-setup" style="margin-top:12px"><h3>Gameplay mods</h3>
  <label class="row ld-tog"><input type="checkbox" data-lot="on" ${o.on ? 'checked' : ''}><span class="sp"><b>🎱 Lottery Draw</b><div class="small mut">Before every race a drum boosts some drivers and handicaps others — and their constructors with them. Year after year it adds up, so no team rules forever.</div></span></label>
  ${o.on ? `<div class="ld-grid">
    <div><div class="ld-sh">The draw</div>
      <label class="ld-opt"><span class="sp">Boosted drivers per race</span>${lotNumIn('nB', o.nB)}</label>
      <label class="ld-opt"><span class="sp">Handicapped drivers per race</span>${lotNumIn('nH', o.nH)}</label>
      <label class="ld-opt"><input type="checkbox" data-lot="auto" ${o.auto ? 'checked' : ''}> <span class="sp">Apply draws automatically (no draw screen)</span></label>
      <div class="ld-sh">Super draw</div>
      <label class="ld-opt"><input type="checkbox" data-lot="sup" ${o.sup ? 'checked' : ''}> <span class="sp">Super draw every</span>${lotNumIn('supN', o.supN)}<span>seasons</span></label>
      <label class="ld-opt"><span class="sp">Effects multiplied by</span>×${lotNumIn('supX', o.supX)}</label></div>
    <div><div class="ld-sh">Effects on drivers (per draw)</div>${eff('drv', LOT_DA)}
      <label class="ld-opt"><span class="sp">Ceiling — no boost above</span>${lotNumIn('dCeil', o.dCeil)}</label>
      <label class="ld-opt"><span class="sp">Floor — no handicap below</span>${lotNumIn('dFloor', o.dFloor)}</label></div>
    <div><div class="ld-sh">Effects on constructors (per drawn driver)</div>${eff('team', LOT_TA)}
      <label class="ld-opt"><span class="sp">Ceiling</span>${lotNumIn('tCeil', o.tCeil)}</label>
      <label class="ld-opt"><span class="sp">Floor</span>${lotNumIn('tFloor', o.tFloor)}</label>
      <label class="ld-opt"><span class="sp">Lifetime cap per team (±, each rating)</span>${lotNumIn('cap', o.cap)}</label>
      <label class="ld-opt"><span class="sp">Talent: share of the team's total passed to its drivers each season</span>${lotNumIn('talent', o.talent)}<span>%</span></label></div>
  </div>
  <div class="row" style="margin-top:8px"><span class="small mut sp">Two boosted drivers in one team make a double boost; a boost and a handicap cancel out. Drivers keep their totals when they change teams. These settings are fixed for this save once you start.</span><button class="sm" data-a="lotreset">Reset to defaults</button></div>` : ''}</div>`;
}
viewSetup = (function (prev) {
  return function () {
    const html = prev.apply(this, arguments), mark = '<div class="row" style="margin:16px 0 40px">';
    return html.includes(mark) ? html.replace(mark, lotSetupCard() + mark) : html + lotSetupCard();
  };
})(viewSetup);
A.lotreset = () => { const on = SETUP_LOT.on; SETUP_LOT = lotDefaults(); SETUP_LOT.on = on; const y = window.scrollY; render(); window.scrollTo(0, y); };
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.lot) return;
  const path = el.dataset.lot.split('.'); let o = SETUP_LOT; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
  const k = path[path.length - 1];
  if (el.type === 'checkbox') { o[k] = el.checked; if (path.length === 1 && (k === 'on')) { const y = window.scrollY; render(); window.scrollTo(0, y); } return; }
  const [mn, mx] = LOT_NUM[k] || [0, 5]; let v = parseFloat(el.value); if (!isFinite(v)) v = o[k]; v = lotClamp(v, mn, mx); o[k] = v; el.value = v;
});
A.startgame = (function (prev) {
  return function () {
    const r = prev.apply(this, arguments);
    if (G && !(G.results || []).length && !G.lot) {
      const o = JSON.parse(JSON.stringify(SETUP_LOT));
      if (o.dFloor > o.dCeil) [o.dFloor, o.dCeil] = [o.dCeil, o.dFloor];
      if (o.tFloor > o.tCeil) [o.tFloor, o.tCeil] = [o.tCeil, o.tFloor];
      G.lot = { on: !!o.on, opt: o, y0: G.year, d: {}, t: {}, hist: [], applied: null, pending: null, last: null };
      if (G.lot.on) { news(G, `🎱 Lottery Draw is on: ${o.nB} boosted and ${o.nH} handicapped before every race${o.sup ? `, super draw every ${o.supN} seasons` : ''}.`); autosave(); if (VIEW === 'hq') render(); }
    }
    return r;
  };
})(A.startgame);
