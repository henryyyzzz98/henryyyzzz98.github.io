// ===================== Lottery Draw (gameplay mod) =====================
// Before every race weekend a drum draws drivers: some are boosted, some handicapped.
// Drivers keep their totals for life; constructors keep theirs (capped) and pass a slice on to their drivers each season.
const LOT_DA = [['pace', 'Pace'], ['craft', 'Racecraft'], ['cons', 'Consistency'], ['wet', 'Wet weather'], ['tyre', 'Tyre management']];
const LOT_TA = [['aero', 'Aero'], ['chassis', 'Chassis'], ['power', 'Power'], ['rel', 'Reliability']];
function lotDefaults() {
  const drv = {}, team = {};
  LOT_DA.forEach(([k]) => drv[k] = { on: true, size: 0.6 });
  LOT_TA.forEach(([k]) => team[k] = { on: true, size: 0.35 });
  return { v2: 1, v3: 1, on: false, auto: false, mode: 'half', nB: 5, nH: 5, bias: 3, taper: true, span: 10, drv, team, dCeil: 85, dFloor: 65, tCeil: 85, tFloor: 55, cap: 8, sup: true, supN: 5, supX: 2, talent: 20 };
}
// numeric fields: [min, max, step]
const LOT_NUM = { nB: [0, 15, 1], nH: [0, 15, 1], bias: [1, 6, 0.5], span: [2, 40, 1], dCeil: [60, 99, 1], dFloor: [20, 90, 1], tCeil: [60, 99, 1], tFloor: [20, 90, 1], cap: [0, 40, 0.5], supN: [2, 20, 1], supX: [1, 5, 0.5], talent: [0, 100, 5] };
const LOT_W = { pace: .45, craft: .2, cons: .15, wet: .1, tyre: .1 };
const LOT_HARD = 99, LOT_HARD_LO = 20;   // no single rating ever goes past these
const lotR2 = x => Math.round(x * 100) / 100;
const lotClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lotSign = x => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(2).replace(/\.?0+$/, '');
let LOTP = null;           // view state of the draw screen
let LOT_TIMER = null;

// saves made before the update: half-and-half draws and the 85 overall ceiling
function lotMig(G0) {
  const o = G0.lot.opt; if (o.v2) return;
  o.v2 = 1; o.mode = 'half'; o.dCeil = Math.min(o.dCeil, 85); o.tCeil = Math.min(o.tCeil, 85);
  if (G0.lot.pending && G0.lot.applied !== lotKey(G0)) G0.lot.pending = null;
}
// v3: weighted balls, tapered effects, floors on overall rating
function lotMig3(G0) {
  const o = G0.lot.opt; if (o.v3) return;
  o.v3 = 1; o.bias = 3; o.taper = true; o.span = 10;
  o.dFloor = Math.max(o.dFloor, 65); o.tFloor = Math.max(o.tFloor, 55);
  if (o.dFloor > o.dCeil) o.dFloor = o.dCeil - 10; if (o.tFloor > o.tCeil) o.tFloor = o.tCeil - 10;
  if (G0.lot.pending && G0.lot.applied !== lotKey(G0)) G0.lot.pending = null;
}
const lotOn = (G0 = G) => { const on = !!(G0 && G0.lot && G0.lot.on); if (on) { lotMig(G0); lotMig3(G0); } return on; };
const lotKey = (G0 = G) => G0.year + '-' + G0.round;
const lotSeasonNo = (G0 = G) => G0.year - G0.lot.y0 + 1;
const lotSuper = (G0 = G) => { const o = G0.lot.opt; return !!o.sup && o.supN > 0 && lotSeasonNo(G0) % o.supN === 0; };
const lotNeed = (G0 = G) => lotOn(G0) && !G0.needTeam && G0.round < G0.cal.length && G0.lot.applied !== lotKey(G0);
const lotTeamOff = (G0, tid) => (G0.lot.t[tid] = G0.lot.t[tid] || { aero: 0, chassis: 0, power: 0, rel: 0 });
const lotDrvOff = (G0, id) => (G0.lot.d[id] = G0.lot.d[id] || { pace: 0, craft: 0, cons: 0, wet: 0, tyre: 0 });

// ---------- power is per constructor, not on the shared engine ----------
let LOT_POW0 = null;
teamPower = (function (prev) {
  LOT_POW0 = prev;
  return function (G0, t) {
    const p = prev.apply(this, arguments);
    if (!G0 || !G0.lot || !t || !G0.lot.t[t.id] || !G0.lot.t[t.id].power) return p;
    const off = G0.lot.t[t.id].power, f = t.lotF != null ? t.lotF : 1;
    return lotClamp(p + off * f, Math.min(LOT_HARD_LO, p), Math.max(LOT_HARD, p));
  };
})(teamPower);
const lotTeamOvr = (G0, T) => (T.aero + T.chassis + teamPower(G0, T) + T.rel) / 4;

// A change in either direction stops at an overall limit: boosts at the ceiling, handicaps at the floor.
// cur: current ratings, w: weight of each rating in the overall, ov: current overall.
function lotChange(cur, w, ov, want, ceil, floor) {
  const out = {}, pos = {}, neg = {};
  Object.entries(want).forEach(([k, v]) => {
    if (!v || cur[k] == null) return;
    if (v < 0) { const dv = Math.min(0, Math.max(LOT_HARD_LO, cur[k] + v) - cur[k]); if (dv) neg[k] = dv; }
    else { const dv = Math.max(0, Math.min(LOT_HARD, cur[k] + v) - cur[k]); if (dv) pos[k] = dv; }
  });
  const sum = o => Object.entries(o).reduce((s, [k, v]) => s + v * w[k], 0);
  const l = -sum(neg), roomL = Math.max(0, ov - floor), fl = l > roomL ? roomL / l : 1;
  Object.entries(neg).forEach(([k, v]) => { out[k] = v * fl; });
  const ov2 = ov - l * fl, g = sum(pos), roomG = Math.max(0, ceil - ov2), fg = g > roomG ? roomG / g : 1;
  Object.entries(pos).forEach(([k, v]) => { out[k] = v * fg; });
  Object.keys(out).forEach(k => { out[k] = lotR2(out[k]); if (!out[k]) delete out[k]; });
  return out;
}
const LOT_TW = { aero: .25, chassis: .25, power: .25, rel: .25 };
function lotDrvChange(D, want, o) { return lotChange(D, LOT_W, overall(D), want, o.dCeil, o.dFloor); }
function lotTeamCur(G0, T, pow) { return { aero: T.aero, chassis: T.chassis, power: pow != null ? pow : teamPower(G0, T), rel: T.rel }; }
function lotTeamChange(G0, T, want, o, cur) { cur = cur || lotTeamCur(G0, T); return lotChange(cur, LOT_TW, (cur.aero + cur.chassis + cur.power + cur.rel) / 4, want, o.tCeil, o.tFloor); }
// taper: effects shrink as an overall nears the ceiling (boosts) or the floor (handicaps)
function lotTaper(ov, s, o, ceil, floor) {
  if (!o.taper) return 1;
  const room = s > 0 ? ceil - ov : ov - floor;
  return lotClamp(room / Math.max(1, o.span), 0, 1);
}

// ---------- the draw ----------
function lotEntries() { return weekendEntries(G).filter(e => e.d && e.t); }
function lotPool() { return lotEntries().map(e => e.d); }
function lotCounts(n, o) {
  if (o.mode !== 'fixed') return [Math.floor(n / 2), Math.floor(n / 2)];
  let nB = o.nB, nH = o.nH;
  while (nB + nH > n && (nB || nH)) { if (nB >= nH && nB) nB--; else nH--; }
  return [nB, nH];
}
// boost weight per driver from their team's place: 1 for the leaders up to o.bias for the last team
function lotTeamRanks() {
  const ts = Object.values(G.teams).filter(T => teamDrivers(G, T.id).length);
  const anyPts = G.round > 0 && ts.some(T => T.pts > 0);
  const sc = T => anyPts ? T.pts + lotTeamOvr(G, T) / 1000 : lotTeamOvr(G, T);
  return ts.sort((a, b) => sc(b) - sc(a)).map(T => T.id);
}
function lotWeights(tm) {
  const o = G.lot.opt, b = Math.max(1, o.bias || 1), rk = lotTeamRanks(), n = Math.max(1, rk.length - 1), wt = {};
  Object.entries(tm).forEach(([id, tid]) => { const i = rk.indexOf(tid); wt[id] = b === 1 || i < 0 ? 1 : Math.pow(b, i / n); });
  return wt;
}
function lotDraw() {
  const o = G.lot.opt, ent = lotEntries(), tm = {}, cd = {}; ent.forEach(e => { tm[e.d.id] = e.t.id; cd[e.d.id] = e.d.code || e.d.name.slice(0, 3).toUpperCase(); }); const pool = ent.map(e => e.d);
  const [nB, nH] = lotCounts(pool.length, o), wt = lotWeights(tm);
  // weighted draw without replacement: underdogs hold more green balls, leaders more red ones
  const pick = (list, n, f) => { const out = [], rest = list.slice(); while (out.length < n && rest.length) { const tot = rest.reduce((s, d) => s + f(d), 0); let r = Math.random() * tot, i = 0; while (i < rest.length - 1 && (r -= f(rest[i])) > 0) i++; out.push(rest.splice(i, 1)[0]); } return [out, rest]; };
  const [bl, rest] = pick(pool, nB, d => wt[d.id]), [hl] = pick(rest, nH, d => 1 / wt[d.id]);
  const boost = bl.map(d => d.id), hand = hl.map(d => d.id);
  const sup = lotSuper();
  G.lot.pending = { key: lotKey(), boost, hand, sup, tm, cd, eff: lotEffects(boost, hand, sup, tm) };
  return G.lot.pending;
}
function lotEffects(boost, hand, sup, tm = {}) {
  const o = G.lot.opt, mult = sup ? o.supX : 1, d = {}, t = {}, sign = {}, nb = {}, nh = {};
  const doDrv = (id, s) => {
    const D = G.drivers[id]; if (!D) return; const want = {};
    const tp = lotTaper(overall(D), s, o, o.dCeil, o.dFloor);
    LOT_DA.forEach(([k]) => { const c = o.drv[k]; if (c.on && c.size) want[k] = s * c.size * mult * tp; });
    d[id] = lotDrvChange(D, want, o);
    const tid = tm[id] || D.team; if (tid) { sign[tid] = (sign[tid] || 0) + s; if (s > 0) nb[tid] = (nb[tid] || 0) + 1; else nh[tid] = (nh[tid] || 0) + 1; }
  };
  boost.forEach(id => doDrv(id, 1)); hand.forEach(id => doDrv(id, -1));
  Object.entries(sign).forEach(([tid, s]) => {
    const T = G.teams[tid]; if (!T) return;
    if (!s) { t[tid] = { _s: 0, _b: nb[tid] || 0, _h: nh[tid] || 0 }; return; }
    const cum = G.lot.t[tid] || {}, want = {}, tp = lotTaper(lotTeamOvr(G, T), s, o, o.tCeil, o.tFloor);
    LOT_TA.forEach(([k]) => {
      const c = o.team[k]; if (!c.on || !c.size) return;
      const before = cum[k] || 0; want[k] = lotClamp(before + s * c.size * mult * tp, -o.cap, o.cap) - before;   // lifetime cap
    });
    t[tid] = Object.assign(lotTeamChange(G, T, want, o), { _s: s, _b: nb[tid] || 0, _h: nh[tid] || 0 });
  });
  return { d, t };
}
function lotApply(silent) {
  const P = G.lot.pending; if (!P || P.key !== lotKey()) return;
  P.eff = lotEffects(P.boost, P.hand, P.sup, P.tm);   // re-check limits against the current ratings
  Object.entries(P.eff.d).forEach(([id, e]) => { const D = G.drivers[id], off = lotDrvOff(G, id); Object.entries(e).forEach(([k, v]) => { D[k] = lotR2(D[k] + v); off[k] = lotR2(off[k] + v); }); });
  Object.entries(P.eff.t).forEach(([tid, e]) => { const T = G.teams[tid], off = lotTeamOff(G, tid); LOT_TA.forEach(([k]) => { const v = e[k]; if (!v) return; if (k !== 'power') T[k] = lotR2(T[k] + v); off[k] = lotR2(off[k] + v); }); });
  G.lot.applied = P.key; G.lot.last = P; G.lot.pending = null;
  G.lot.hist.unshift({ y: G.year, r: G.round + 1, b: P.boost, h: P.hand, s: P.sup ? 1 : 0, c: P.cd });
  if (G.lot.hist.length > 60) G.lot.hist.length = 60;
  const nm = id => G.drivers[id] ? G.drivers[id].name.split(' ').slice(-1)[0] : lotCode(id);
  news(G, `🎱 ${P.sup ? 'SUPER DRAW' : 'Lottery draw'}: boosted ${P.boost.map(nm).join(', ') || '—'} · handicapped ${P.hand.map(nm).join(', ') || '—'}`);
  if (!silent && typeof autosave === 'function') autosave();
}
// a driver's three-letter code, even when they are not on this season's grid
let LOT_HC = null;
function lotCode(id, h) {
  if (h && h.c && h.c[id]) return h.c[id];
  const D = G.drivers[id]; if (D) return D.code || D.name.slice(0, 3).toUpperCase();
  if (!LOT_HC && typeof HIST !== 'undefined' && HIST.drivers) { LOT_HC = new Map(); HIST.drivers.forEach(x => LOT_HC.set(x[0], x[2] || String(x[1]).split(' ').pop().slice(0, 3).toUpperCase())); }
  if (LOT_HC && LOT_HC.get(id)) return LOT_HC.get(id);
  return String(id).split('-').pop().slice(0, 3).toUpperCase();
}
function lotName(id) {
  const D = G.drivers[id]; if (D) return D.name;
  if (typeof HIST !== 'undefined' && HIST.drivers) { const x = HIST.drivers.find(x => x[0] === id); if (x) return x[1]; }
  return id;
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
// (handicaps in full; boosts only up to the overall ceiling)
loadSeason = (function (prev) {
  return function (G0) {
    const r = prev.apply(this, arguments);
    if (G0 && G0.lot && G0.lot.on) {
      lotMig(G0); lotMig3(G0);
      const o = G0.lot.opt;
      Object.values(G0.drivers).forEach(D => { const off = G0.lot.d[D.id]; if (!off) return; const ch = lotDrvChange(D, off, o); Object.entries(ch).forEach(([k, v]) => D[k] = lotR2(D[k] + v)); });
      Object.values(G0.teams).forEach(T => {
        const off = G0.lot.t[T.id]; delete T.lotF; if (!off) return;
        const ch = lotTeamChange(G0, T, off, o, lotTeamCur(G0, T, LOT_POW0(G0, T)));
        ['aero', 'chassis', 'rel'].forEach(k => { if (ch[k]) T[k] = lotR2(T[k] + ch[k]); });
        if (off.power) { const f = (ch.power || 0) / off.power; if (Math.abs(f - 1) > 0.005) T.lotF = lotR2(f); }
      });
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
      const doff = lotDrvOff(G0, D.id), want = {};
      LOT_DA.forEach(([k]) => { if (o.drv[k].on) want[k] = g; });
      Object.entries(lotDrvChange(D, want, o)).forEach(([k, v]) => { D[k] = lotR2(D[k] + v); doff[k] = lotR2(doff[k] + v); });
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
function lotBall(id, cls = '', tid) {
  const D = G.drivers[id], T = G.teams[tid || (D && D.team)];
  return `<span class="ld-ball ${cls}" style="--bc:${T ? T.color : '#888'}" data-bid="${esc(id)}" title="${esc(lotName(id))}"><b>${esc(lotCode(id))}</b></span>`;
}
function lotDrum(P, shown) {
  const out = new Set(lotOrder(P).slice(0, shown).map(x => x[0]));
  const tms = {}; lotEntries().forEach(e => tms[e.d.id] = e.t.id); const ids = Object.keys(tms).filter(id => !out.has(id));
  const balls = ids.map((id, i) => { const a = (i * 137.5) % 360, rr = 18 + (i * 29) % 58; return `<span class="ld-dball" style="--a:${a}deg;--r:${rr}px;--dl:${(i % 7) * -0.23}s">${lotBall(id, '', tms[id])}</span>`; }).join('');
  return `<div class="ld-drum ${LOTP.phase === 'drawing' ? 'spin' : ''}" id="lotdrum"><div class="ld-cage">${balls}</div><div class="ld-chute"></div></div>`;
}
function lotColItem(id, s, P) {
  const D = G.drivers[id]; if (!D) return '';
  const e = P.eff.d[id] || {}, T = G.teams[(P.tm && P.tm[id]) || D.team];
  const sum = Object.values(e).reduce((a, b) => a + b, 0);
  const ovB = overall(D) - (G.lot.applied === P.key ? LOT_DA.reduce((a, [k]) => a + (e[k] || 0) * LOT_W[k], 0) : 0);
  const ovA = ovB + LOT_DA.reduce((a, [k]) => a + (e[k] || 0) * LOT_W[k], 0);
  return `<div class="ld-item ${s > 0 ? 'up' : 'dn'}">${lotBall(id, 'sm', T && T.id)}<div class="sp"><b>${esc(D.name)}</b><div class="small mut">${T ? esc(T.name) : 'Free agent'} · OVR ${ovB.toFixed(1)} → <b class="${s > 0 ? 'ld-g' : 'ld-r'}">${ovA.toFixed(1)}</b></div>
    <div class="ld-chips">${LOT_DA.map(([k, n]) => e[k] ? `<span class="${e[k] > 0 ? 'ld-g' : 'ld-r'}">${n.split(' ')[0]} ${lotSign(e[k])}</span>` : '').join('')}${!sum ? '<span class="mut">at the limit — no change</span>' : ''}</div></div></div>`;
}
function lotTeamTable(P) {
  const rows = Object.entries(P.eff.t).sort((a, b) => b[1]._s - a[1]._s);
  if (!rows.length) return '<div class="small mut">No constructor effects.</div>';
  return `<div class="ld-scroll"><table class="ld-tt"><tr><th>Constructor</th><th>Balls</th>${LOT_TA.map(([, n]) => `<th>${n}</th>`).join('')}<th>Lifetime</th></tr>${rows.map(([tid, e]) => {
    const T = G.teams[tid], cum = G.lot.t[tid] || {}, tot = LOT_TA.reduce((s, [k]) => s + (cum[k] || 0), 0) / 4 + (G.lot.applied === P.key ? 0 : LOT_TA.reduce((s, [k]) => s + (e[k] || 0), 0) / 4);
    return `<tr><td>${tbar(tid)}${esc(T ? T.name : tid)}</td><td>${e._b != null ? '🟢'.repeat(e._b) + '🔴'.repeat(e._h) : e._s > 0 ? '🟢'.repeat(e._s) : '🔴'.repeat(-e._s)} <span class="small mut">${e._s ? (e._b && e._h ? `net ${e._s > 0 ? '+' : '−'}${Math.abs(e._s)}` : '') : 'cancel out'}</span></td>${LOT_TA.map(([k]) => `<td class="${e[k] > 0 ? 'ld-g' : e[k] < 0 ? 'ld-r' : 'mut'}">${e[k] ? lotSign(e[k]) : '·'}</td>`).join('')}<td class="${tot > 0 ? 'ld-g' : tot < 0 ? 'ld-r' : 'mut'}">${lotSign(lotR2(tot))}</td></tr>`;
  }).join('')}</table></div><div class="small mut" style="margin-top:4px">Lifetime = average of the four ratings' running totals after this draw (cap ±${G.lot.opt.cap} each). Boosts stop at an overall of ${G.lot.opt.tCeil} (average of the four ratings).</div>`;
}
function lotTotals() {
  const o = G.lot.opt;
  const ts = Object.values(G.teams).map(T => { const c = G.lot.t[T.id] || {}; return { T, c, m: LOT_TA.reduce((s, [k]) => s + (c[k] || 0), 0) / 4 }; }).sort((a, b) => b.m - a.m);
  const ds = Object.values(G.drivers).filter(D => D.team && G.lot.d[D.id]).map(D => { const c = G.lot.d[D.id]; return { D, c, m: LOT_DA.reduce((s, [k]) => s + (c[k] || 0) * LOT_W[k], 0) }; }).filter(x => Math.abs(x.m) >= 0.005).sort((a, b) => b.m - a.m);
  const h = G.lot.hist.slice(0, 12);
  return `<div class="grid g2"><div class="card"><h3>Constructors — running totals</h3><table class="ld-tt"><tr><th>Team</th>${LOT_TA.map(([, n]) => `<th>${n}</th>`).join('')}</tr>${ts.map(x => `<tr><td>${tbar(x.T.id)}${esc(x.T.name)}</td>${LOT_TA.map(([k]) => `<td class="${x.c[k] > 0 ? 'ld-g' : x.c[k] < 0 ? 'ld-r' : 'mut'}">${x.c[k] ? lotSign(x.c[k]) : '·'}</td>`).join('')}</tr>`).join('')}</table>
    <div class="small mut" style="margin-top:6px">Each rating can drift at most ±${o.cap} from where the team started. ${o.talent ? `Every winter ${o.talent}% of the average total rubs off on the team's drivers.` : 'Talent rub-off is off.'}</div></div>
    <div class="card"><h3>Drivers — overall from the lottery</h3>${ds.length ? `<table class="ld-tt"><tr><th>Driver</th><th>Team</th><th>OVR</th></tr>${ds.slice(0, 12).map(x => `<tr><td>${esc(x.D.name)}</td><td>${tbar(x.D.team)}${esc(G.teams[x.D.team].name)}</td><td class="ld-g">${lotSign(lotR2(x.m))}</td></tr>`).join('')}${ds.length > 12 ? `<tr><td colspan="3" class="mut small">…</td></tr>` : ''}${ds.slice(Math.max(12, ds.length - 5)).map(x => `<tr><td>${esc(x.D.name)}</td><td>${tbar(x.D.team)}${esc(G.teams[x.D.team].name)}</td><td class="${x.m < 0 ? 'ld-r' : 'ld-g'}">${lotSign(lotR2(x.m))}</td></tr>`).join('')}</table>` : '<div class="small mut">No driver has been drawn yet.</div>'}
    <h3 style="margin-top:14px">Recent draws</h3>${h.length ? h.map(x => `<div class="small" style="margin:3px 0">${x.s ? '⭐ ' : ''}<b>${x.y} R${x.r}</b> <span class="ld-g">▲ ${x.b.map(id => esc(lotCode(id, x))).join(' ')}</span> <span class="ld-r">▼ ${x.h.map(id => esc(lotCode(id, x))).join(' ')}</span></div>`).join('') : '<div class="small mut">None yet.</div>'}</div></div>`;
}
function viewLottery() {
  const P = G.lot.applied === lotKey() ? G.lot.last : G.lot.pending, o = G.lot.opt;
  if (!P) return '<div class="card">No draw.</div>';
  const t = roundTrack(G, G.round), applied = G.lot.applied === P.key, ord = lotOrder(P), shown = Math.min(LOTP.shown, ord.length), done = shown >= ord.length;
  const col = s => ord.slice(0, shown).filter(x => x[1] === s).map(x => lotColItem(x[0], s, P)).join('');
  const head = `<div class="ld-head ${P.sup ? 'sup' : ''}"><div><div class="wk-round">ROUND ${G.round + 1} OF ${G.cal.length} · ${G.year} · SEASON ${lotSeasonNo()} OF THIS SAVE</div><div class="ld-title">${P.sup ? '⭐ SUPER DRAW ⭐' : '🎱 LOTTERY DRAW'}</div>
    <div class="mut">${flag(t.cc)} ${esc(t.short)} GP · ${lotPool().length} balls in the drum · ${P.boost.length} boosted, ${P.hand.length} handicapped${lotPool().length > P.boost.length + P.hand.length ? ` · ${lotPool().length - P.boost.length - P.hand.length} stay${lotPool().length - P.boost.length - P.hand.length === 1 ? 's' : ''} in the drum` : ''}${P.sup ? ` · every effect ×${o.supX}` : ''}${o.bias > 1 ? ` · underdogs ×${o.bias} likelier to be boosted` : ''}</div></div>
    <div class="row"><button class="sm ${LOTP.tab === 'draw' ? 'on' : ''}" data-a="lottab" data-v="draw">Draw</button><button class="sm ${LOTP.tab === 'tot' ? 'on' : ''}" data-a="lottab" data-v="tot">Running totals</button><button class="sm" data-a="lotset">⚙ Settings</button></div></div>`;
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
  const b = [...drum.querySelectorAll('.ld-ball')].find(x => x.dataset.bid === id); if (b) b.parentElement.remove();
  const ch = drum.querySelector('.ld-chute'); if (ch) { ch.innerHTML = lotBall(id, 'out ' + (s > 0 ? 'g' : 'r'), P.tm && P.tm[id]); }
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
      const P = G.lot.last, nm = id => esc(lotCode(id, P && { c: P.cd }));
      c = `<div class="card ld-hq done"><div class="row"><span class="ld-mini">🎱</span><div class="sp"><b>Round ${G.round + 1} draw applied</b>${P && P.sup ? ' <span class="chip">⭐ Super draw</span>' : ''}<div class="small"><span class="ld-g">▲ ${P ? P.boost.map(nm).join(' ') : ''}</span> &nbsp; <span class="ld-r">▼ ${P ? P.hand.map(nm).join(' ') : ''}</span></div></div><button class="sm" data-a="lotopen">View</button><button class="sm" data-a="lotview">Totals</button><button class="sm" data-a="lotset" title="Lottery Draw settings">⚙</button></div></div>`;
    } else {
      c = `<div class="card ld-hq ${sup ? 'sup' : ''}"><div class="row"><span class="ld-mini">🎱</span><div class="sp"><b>${sup ? '⭐ Super draw waiting' : 'The lottery draw is waiting'}</b><div class="small mut">Round ${G.round + 1}: ${lotCounts(lotPool().length, o).join(' boosted, ')} handicapped${sup ? ` · effects ×${o.supX} this season` : ''}${o.auto ? ' · applies automatically when the weekend starts' : ''}</div></div><button class="pri sm" data-a="lotopen">Open the draw</button><button class="sm" data-a="lotview">Totals</button><button class="sm" data-a="lotset" title="Lottery Draw settings">⚙</button></div></div>`;
    }
    return c + h;
  };
})(hqHome);

// ---------- options: at new game, and any time during the save ----------
A.newgame = (function (prev) { return function () { SETUP_LOT = lotDefaults(); return prev.apply(this, arguments); }; })(A.newgame);
let SETUP_LOT = lotDefaults();
const lotTarget = ctx => ctx === 'game' ? G.lot.opt : SETUP_LOT;
function lotNumIn(path, v, ctx) { const [mn, mx, st] = LOT_NUM[path.split('.').pop()] || [0, 10, 0.05]; return `<input type="number" class="ld-num" data-lot="${path}" data-lctx="${ctx}" value="${v}" min="${mn}" max="${mx}" step="${st}">`; }
function lotOptions(o, ctx) {
  const L = `data-lctx="${ctx}"`;
  const eff = (grp, list) => list.map(([k, n]) => `<label class="ld-opt"><input type="checkbox" data-lot="${grp}.${k}.on" ${L} ${o[grp][k].on ? 'checked' : ''}> <span class="sp">${n}</span> ± <input type="number" class="ld-num" data-lot="${grp}.${k}.size" ${L} value="${o[grp][k].size}" min="0" max="5" step="0.05"></label>`).join('');
  return `<div class="ld-grid">
    <div><div class="ld-sh">The draw</div>
      <label class="ld-opt"><span class="sp">Drivers drawn each race</span><select data-lot="mode" ${L}><option value="half" ${o.mode !== 'fixed' ? 'selected' : ''}>Everyone — half boosted, half handicapped</option><option value="fixed" ${o.mode === 'fixed' ? 'selected' : ''}>Set numbers</option></select></label>
      ${o.mode === 'fixed' ? `<label class="ld-opt"><span class="sp">Boosted drivers per race</span>${lotNumIn('nB', o.nB, ctx)}</label>
      <label class="ld-opt"><span class="sp">Handicapped drivers per race</span>${lotNumIn('nH', o.nH, ctx)}</label>` : `<div class="small mut">With an odd number of cars, one ball stays in the drum.</div>`}
      <label class="ld-opt"><span class="sp">Underdog weighting — the last team's drivers are this many times likelier to be boosted than the leaders' (1 = equal)</span>×${lotNumIn('bias', o.bias, ctx)}</label>
      <label class="ld-opt"><input type="checkbox" data-lot="taper" ${L} ${o.taper ? 'checked' : ''}> <span class="sp">Taper effects near the ceiling and floor, over the last</span>${lotNumIn('span', o.span, ctx)}<span>points</span></label>
      <label class="ld-opt"><input type="checkbox" data-lot="auto" ${L} ${o.auto ? 'checked' : ''}> <span class="sp">Apply draws automatically (no draw screen)</span></label>
      <div class="ld-sh">Super draw</div>
      <label class="ld-opt"><input type="checkbox" data-lot="sup" ${L} ${o.sup ? 'checked' : ''}> <span class="sp">Super draw every</span>${lotNumIn('supN', o.supN, ctx)}<span>seasons</span></label>
      <label class="ld-opt"><span class="sp">Effects multiplied by</span>×${lotNumIn('supX', o.supX, ctx)}</label></div>
    <div><div class="ld-sh">Effects on drivers (per draw)</div>${eff('drv', LOT_DA)}
      <label class="ld-opt"><span class="sp">Ceiling — no boost above this overall</span>${lotNumIn('dCeil', o.dCeil, ctx)}</label>
      <label class="ld-opt"><span class="sp">Floor — no handicap below this overall</span>${lotNumIn('dFloor', o.dFloor, ctx)}</label></div>
    <div><div class="ld-sh">Effects on constructors (per drawn driver)</div>${eff('team', LOT_TA)}
      <label class="ld-opt"><span class="sp">Ceiling — no boost above this overall</span>${lotNumIn('tCeil', o.tCeil, ctx)}</label>
      <label class="ld-opt"><span class="sp">Floor — no handicap below this overall</span>${lotNumIn('tFloor', o.tFloor, ctx)}</label>
      <label class="ld-opt"><span class="sp">Lifetime cap per team (±, each rating)</span>${lotNumIn('cap', o.cap, ctx)}</label>
      <label class="ld-opt"><span class="sp">Talent: share of the team's total passed to its drivers each season</span>${lotNumIn('talent', o.talent, ctx)}<span>%</span></label></div>
  </div>
  <div class="row" style="margin-top:8px"><span class="small mut sp">A constructor's overall is the average of aero, chassis, power and reliability. With tapering, a boost shrinks as the overall nears the ceiling and a handicap shrinks as it nears the floor, so the stars lose the most and the strugglers gain the most. Two boosted drivers in one team make a double boost; a boost and a handicap cancel out. Drivers keep their totals when they change teams.</span><button class="sm" data-a="lotreset" data-v="${ctx}">Reset to defaults</button></div>`;
}
function lotSetupCard() {
  const o = SETUP_LOT;
  return `<div class="card ld-setup" style="margin-top:12px"><h3>Gameplay mods</h3>
  <label class="row ld-tog"><input type="checkbox" data-lot="on" data-lctx="setup" ${o.on ? 'checked' : ''}><span class="sp"><b>🎱 Lottery Draw</b><div class="small mut">Before every race a drum boosts some drivers and handicaps others — and their constructors with them. Year after year it adds up, so no team rules forever.</div></span></label>
  ${o.on ? lotOptions(o, 'setup') + '<div class="small mut" style="margin-top:4px">You can change these later from the Menu tab or the draw screen.</div>' : ''}</div>`;
}
viewSetup = (function (prev) {
  return function () {
    const html = prev.apply(this, arguments), mark = '<div class="row" style="margin:16px 0 40px">';
    return html.includes(mark) ? html.replace(mark, lotSetupCard() + mark) : html + lotSetupCard();
  };
})(viewSetup);
function lotKeepY(fn) { const y = window.scrollY; fn(); window.scrollTo && window.scrollTo(0, y); }
A.lotreset = el => {
  const ctx = el && el.dataset.v === 'game' ? 'game' : 'setup', d = lotDefaults();
  if (ctx === 'game') { d.on = true; G.lot.opt = d; LOTS.dirty = 1; } else { d.on = SETUP_LOT.on; SETUP_LOT = d; }
  lotKeepY(render);
};
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.lot) return;
  const ctx = el.dataset.lctx === 'game' ? 'game' : 'setup';
  if (ctx === 'game' && !(G && G.lot)) return;
  const path = el.dataset.lot.split('.'); let o = lotTarget(ctx); for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
  const k = path[path.length - 1];
  if (ctx === 'game') LOTS.dirty = 1;
  if (el.type === 'checkbox') {
    o[k] = el.checked;
    if (path.length === 1 && k === 'on') { if (ctx === 'game') G.lot.on = el.checked; lotKeepY(render); }
    return;
  }
  if (el.tagName === 'SELECT') { o[k] = el.value; lotKeepY(render); return; }
  const [mn, mx] = LOT_NUM[k] || [0, 5]; let v = parseFloat(el.value); if (!isFinite(v)) v = o[k]; v = lotClamp(v, mn, mx); o[k] = v; el.value = v;
});
function lotNewState(o, on) { return { on: !!on, opt: o, y0: G.year, d: {}, t: {}, hist: [], applied: null, pending: null, last: null }; }
A.startgame = (function (prev) {
  return function () {
    const r = prev.apply(this, arguments);
    if (G && !(G.results || []).length && !G.lot) {
      const o = JSON.parse(JSON.stringify(SETUP_LOT));
      if (o.dFloor > o.dCeil) [o.dFloor, o.dCeil] = [o.dCeil, o.dFloor];
      if (o.tFloor > o.tCeil) [o.tFloor, o.tCeil] = [o.tCeil, o.tFloor];
      G.lot = lotNewState(o, o.on);
      if (G.lot.on) { news(G, `🎱 Lottery Draw is on: ${o.mode === 'fixed' ? `${o.nB} boosted and ${o.nH} handicapped` : 'half the grid boosted and half handicapped'} before every race${o.sup ? `, super draw every ${o.supN} seasons` : ''}.`); autosave(); if (VIEW === 'hq') render(); }
    }
    return r;
  };
})(A.startgame);

// mid-save settings page
const LOTS = { back: 'hq', dirty: 0 };
function viewLotSet() {
  const o = G.lot.opt;
  return `<div class="ld-head"><div><div class="wk-round">${G.year} · ROUND ${Math.min(G.round + 1, G.cal.length)} OF ${G.cal.length}${G.lot.on ? ` · SEASON ${lotSeasonNo()} OF THE LOTTERY` : ''}</div><div class="ld-title">⚙ LOTTERY DRAW SETTINGS</div>
    <div class="mut">Changes count from the next draw. A draw that is waiting but not applied is drawn again with the new settings. Totals already won or lost stay.</div></div></div>
  <div class="card ld-setup"><label class="row ld-tog"><input type="checkbox" data-lot="on" data-lctx="game" ${G.lot.on ? 'checked' : ''}><span class="sp"><b>🎱 Lottery Draw ${G.lot.on ? 'on' : 'off'}</b><div class="small mut">Turning it off pauses the draws. Everything already applied stays in the save.</div></span></label>
  ${G.lot.on ? lotOptions(o, 'game') : ''}</div>
  <div class="row" style="margin:14px 0 40px"><span class="sp"></span><button class="pri" data-a="lotsetdone">Done</button></div>`;
}
Object.assign(A, {
  lotset() {
    if (!G.lot) G.lot = lotNewState(Object.assign(lotDefaults(), { on: true }), false);
    clearTimeout(LOT_TIMER);
    LOTS.back = VIEW === 'lottery' ? 'lottery' : 'hq'; LOTS.next = LOTP && LOTP.next; LOTS.dirty = 0;
    VIEW = 'lotset'; render(); window.scrollTo && window.scrollTo(0, 0);
  },
  lotsetdone() {
    const o = G.lot.opt; o.on = G.lot.on;
    if (o.dFloor > o.dCeil) [o.dFloor, o.dCeil] = [o.dCeil, o.dFloor];
    if (o.tFloor > o.tCeil) [o.tFloor, o.tCeil] = [o.tCeil, o.tFloor];
    if (G.lot.on && G.lot.applied !== lotKey() && G.lot.pending && LOTS.dirty) G.lot.pending = null;
    if (LOTS.dirty) news(G, `🎱 Lottery Draw settings changed${G.lot.on ? '' : ' — draws paused'}.`);
    autosave();
    if (LOTS.back === 'lottery' && lotOn() && G.round < G.cal.length) { lotOpen(LOTS.next || 'gowk'); return; }
    VIEW = 'hq'; render(); window.scrollTo && window.scrollTo(0, 0);
  }
});
render = (function (prev) {
  return function () {
    if (VIEW === 'lotset') {
      if (!G || !G.lot) { VIEW = 'hq'; return prev.apply(this, arguments); }
      $app().innerHTML = topBar(true) + `<div class="wrap"><div class="ld-page">${viewLotSet()}</div></div>`;
      return;
    }
    return prev.apply(this, arguments);
  };
})(render);
hqMenu = (function (prev) {
  return function () {
    const h = prev.apply(this, arguments), L = G.lot, on = L && L.on;
    const card = `<div class="card"><h3>Gameplay mods</h3><div class="row"><span class="sp"><b>🎱 Lottery Draw</b> <span class="chip">${on ? 'On' : 'Off'}</span><div class="small mut">${on ? `${L.opt.mode === 'fixed' ? `${L.opt.nB} boosted · ${L.opt.nH} handicapped` : 'Half boosted · half handicapped'} · boosts stop at ${L.opt.dCeil} overall` : 'Shake up the grid with a draw before every race.'}</div></span><button data-a="lotset">⚙ Settings</button></div></div>`;
    const k = h.lastIndexOf('</div>');
    return k >= 0 ? h.slice(0, k) + card + h.slice(k) : h + card;
  };
})(hqMenu);
