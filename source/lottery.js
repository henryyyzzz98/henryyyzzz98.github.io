// ===================== Lottery Draw — the dice edition (gameplay mod) =====================
// Before every Grand Prix weekend a six-sided die is rolled for every driver and every constructor on the grid.
//  Drivers (this round only): 1 Weekend Yips −3 all · 2 Off-Pace −3 lowest · 3–4 Baseline · 5 Dialed-In +3 highest · 6 Unstoppable Flow +3 all
//  Constructors: 1 Design Flaw −1 all (rest of season) · 2 Bad Setup Window −4 weakest (round) · 3–4 Expected Spec ·
//                5 Track Sweet Spot +4 strongest (round) · 6 Breakthrough Upgrade +1 all (rest of season)
//  Grid triggers: Double 6 (driver 6 + own team 6) +5 Pace +5 Racecraft · cost cap after three permanent 6s (6 → +4 strongest
//  for the round) · backmarker lifeline (team average under 60: a 1 becomes a 2)
//  Limits: no rating above 99 (the excess spills into the lowest rating) · a team averaging 92+ gets +1 to one random area
//  from a 6 · every constructor rating above 90 is cut to 90 before Round 1 of the next season.
const LOT_DA = [['pace', 'Pace'], ['craft', 'Racecraft'], ['cons', 'Consistency'], ['wet', 'Wet weather'], ['tyre', 'Tyre management']];
const LOT_TA = [['aero', 'Aero'], ['chassis', 'Chassis'], ['power', 'Power'], ['rel', 'Reliability']];
const LOT_DK = LOT_DA.map(x => x[0]), LOT_TK = LOT_TA.map(x => x[0]);
const LOT_W = { pace: .45, craft: .2, cons: .15, wet: .1, tyre: .1 };
const LOT_SHORT = { pace: 'Pace', craft: 'Racecraft', cons: 'Consistency', wet: 'Wet', tyre: 'Tyres', aero: 'Aero', chassis: 'Chassis', power: 'Power', rel: 'Reliability' };
const LOT_R = { cap: 99, soft: 92, life: 60, reset: 90, costCap: 3 };
const LOT_DRV = {
  1: { name: 'Weekend Yips', cls: 'r', txt: '−3 to all five ratings', dur: 'This round' },
  2: { name: 'Off-Pace', cls: 'r', txt: '−3 to the lowest rating', dur: 'This round' },
  3: { name: 'Baseline Form', cls: 'n', txt: 'No change', dur: '' },
  4: { name: 'Baseline Form', cls: 'n', txt: 'No change', dur: '' },
  5: { name: 'Dialed-In', cls: 'g', txt: '+3 to the highest rating', dur: 'This round' },
  6: { name: 'Unstoppable Flow', cls: 'g', txt: '+3 to all five ratings', dur: 'This round' }
};
const LOT_TEAM = {
  1: { name: 'Design Flaw', cls: 'r', txt: '−1 to all four areas', dur: 'Rest of season' },
  2: { name: 'Bad Setup Window', cls: 'r', txt: '−4 to the weakest area', dur: 'This round' },
  3: { name: 'Expected Spec', cls: 'n', txt: 'No change', dur: '' },
  4: { name: 'Expected Spec', cls: 'n', txt: 'No change', dur: '' },
  5: { name: 'Track Sweet Spot', cls: 'g', txt: '+4 to the strongest area', dur: 'This round' },
  6: { name: 'Breakthrough Upgrade', cls: 'g', txt: '+1 to all four areas', dur: 'Rest of season' }
};
const LOT_PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function lotDefaults() { return { v4: 1, on: false, auto: false }; }
const lotR2 = x => Math.round(x * 100) / 100;
const lotClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lotSign = x => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(2).replace(/\.?0+$/, '');
let LOTP = null, LOT_TIMER = null;

// ---------- state ----------
function lotSea(G0) {
  const L = G0.lot;
  if (!L.sea || L.sea.y !== G0.year) L.sea = { y: G0.year, perm: {}, p6: {}, n: {} };
  return L.sea;
}
function lotFresh(G0, on) { return { on: !!on, opt: Object.assign(lotDefaults(), { on: !!on }), y0: G0.year, applied: null, pending: null, last: null, hist: [], pcap: {}, tmp: null, sea: null }; }
// saves from the drum edition: take the old lottery totals back out of the ratings, then start the dice
function lotMig4(G0) {
  const L = G0.lot; if (L.opt && L.opt.v4) return;
  try {
    Object.entries(L.d || {}).forEach(([id, off]) => { const D = G0.drivers[id]; if (D) LOT_DK.forEach(k => { if (off[k]) D[k] = lotR2(D[k] - off[k]); }); });
    Object.entries(L.t || {}).forEach(([tid, off]) => { const T = G0.teams[tid]; if (T) ['aero', 'chassis', 'rel'].forEach(k => { if (off[k]) T[k] = lotR2(T[k] - off[k]); }); delete T.lotF; });
    if (L.applied === G0.year + '-' + G0.round && L.last && L.last.boost) news(G0, '🎲 The Lottery Draw is now the dice edition. This round\'s drum draw was taken back out; the dice roll from the next weekend.');
  } catch (e) { }
  const on = !!L.on, auto = !!(L.opt && L.opt.auto);
  G0.lot = Object.assign(lotFresh(G0, on), { y0: L.y0 || G0.year });
  G0.lot.opt.auto = auto;
  // the old draw for this round stays counted as done, so nothing is rolled twice
  if (L.applied === G0.year + '-' + G0.round) G0.lot.applied = L.applied;
}
const lotOn = (G0 = G) => { if (!(G0 && G0.lot)) return false; lotMig4(G0); return !!G0.lot.on; };
const lotKey = (G0 = G) => G0.year + '-' + G0.round;
const lotNeed = (G0 = G) => lotOn(G0) && !G0.needTeam && G0.round < G0.cal.length && G0.lot.applied !== lotKey(G0);

// ---------- power belongs to the constructor here, not to the shared engine ----------
let LOT_POW0 = null;
teamPower = (function (prev) {
  LOT_POW0 = prev;
  return function (G0, t) {
    const p = prev.apply(this, arguments), L = G0 && G0.lot;
    if (!L || !t || !L.opt || !L.opt.v4) return p;
    const off = (L.pcap && L.pcap[t.id] || 0) + (L.sea && L.sea.perm[t.id] && L.sea.perm[t.id].power || 0) + (L.tmp && L.tmp.t[t.id] && L.tmp.t[t.id].power || 0);
    return off ? lotClamp(p + off, 1, Math.max(LOT_R.cap, p)) : p;
  };
})(teamPower);
const lotTeamCur = (G0, T) => ({ aero: T.aero, chassis: T.chassis, power: teamPower(G0, T), rel: T.rel });
const lotTeamAvg = (G0, T) => { const c = lotTeamCur(G0, T); return (c.aero + c.chassis + c.power + c.rel) / 4; };

// ---------- applying a change with the 99 cap and spill-over ----------
// want: {rating: amount}. Returns the actual change per rating. Any boost that would pass 99 spills into the lowest rating.
function lotChange(cur, keys, want) {
  const v = Object.assign({}, cur), out = {};
  const add = (k, d) => { const nv = lotClamp(v[k] + d, 1, LOT_R.cap); const dd = nv - v[k]; v[k] = nv; if (dd) out[k] = (out[k] || 0) + dd; return d - dd; };
  keys.forEach(k => { const d = want[k]; if (!d) return; const ex = add(k, d); if (d > 0 && ex > 0.001) { const low = keys.slice().sort((a, b) => v[a] - v[b])[0]; add(low, ex); } });
  Object.keys(out).forEach(k => { out[k] = lotR2(out[k]); if (!out[k]) delete out[k]; });
  return out;
}
const lotHi = (cur, keys) => keys.reduce((b, k) => cur[k] > cur[b] ? k : b, keys[0]);
const lotLo = (cur, keys) => keys.reduce((b, k) => cur[k] < cur[b] ? k : b, keys[0]);
const lotD6 = () => 1 + Math.floor(Math.random() * 6);

// ---------- the roll ----------
function lotEntries() { try { crPrune(G); crSeason(G); } catch (e) { } return weekendEntries(G).filter(e => e.d && e.t); }
function lotRoll() {
  const ent = lotEntries(), tm = {}, cd = {}, d = {}, t = {};
  ent.forEach(e => { tm[e.d.id] = e.t.id; cd[e.d.id] = e.d.code || e.d.name.slice(0, 3).toUpperCase(); });
  [...new Set(ent.map(e => e.t.id))].forEach(tid => t[tid] = lotD6());
  ent.forEach(e => d[e.d.id] = lotD6());
  const pick = {}; Object.keys(t).forEach(tid => pick[tid] = LOT_TK[Math.floor(Math.random() * 4)]);   // the area a soft-capped upgrade goes to
  const P = { key: lotKey(), d, t, tm, cd, pick, order: ent.map(e => e.d.id), torder: Object.keys(t) };
  P.eff = lotEffects(P);
  G.lot.pending = P;
  return P;
}
// what a driver's roll does to the driving stats: 1 all −3, 2 the weakest −3, 5 the strongest +3, 6 all +3
function lotWant(r, cur) {
  const want = {};
  if (r === 1) LOT_DK.forEach(k => want[k] = -3);
  else if (r === 2) want[lotLo(cur, LOT_DK)] = -3;
  else if (r === 5) want[lotHi(cur, LOT_DK)] = 3;
  else if (r === 6) LOT_DK.forEach(k => want[k] = 3);
  return want;
}
// what every roll does, read against the ratings as they are now
function lotEffects(P) {
  const S = lotSea(G), out = { d: {}, t: {}, tag: {}, ttag: {} };
  Object.entries(P.t).forEach(([tid, r]) => {
    const T = G.teams[tid]; if (!T) return;
    const cur = lotTeamCur(G, T), avg = (cur.aero + cur.chassis + cur.power + cur.rel) / 4, e = { tmp: {}, perm: {}, r, how: r };
    if (r === 1 && avg < LOT_R.life) { e.how = 'life'; e.tmp = lotChange(cur, LOT_TK, { [lotLo(cur, LOT_TK)]: -4 }); }
    else if (r === 1) e.perm = lotChange(cur, LOT_TK, { aero: -1, chassis: -1, power: -1, rel: -1 });
    else if (r === 2) e.tmp = lotChange(cur, LOT_TK, { [lotLo(cur, LOT_TK)]: -4 });
    else if (r === 5) e.tmp = lotChange(cur, LOT_TK, { [lotHi(cur, LOT_TK)]: 4 });
    else if (r === 6 && (S.p6[tid] || 0) >= LOT_R.costCap) { e.how = 'cap'; e.tmp = lotChange(cur, LOT_TK, { [lotHi(cur, LOT_TK)]: 4 }); }
    else if (r === 6 && avg >= LOT_R.soft) { e.how = 'soft'; const k = (P.pick && P.pick[tid]) || LOT_TK[Math.floor(Math.random() * 4)]; e.pick = k; e.perm = lotChange(cur, LOT_TK, { [k]: 1 }); }
    else if (r === 6) e.perm = lotChange(cur, LOT_TK, { aero: 1, chassis: 1, power: 1, rel: 1 });
    out.t[tid] = e;
  });
  Object.entries(P.d).forEach(([id, r]) => {
    const D = G.drivers[id]; if (!D) return;
    const cur = {}; LOT_DK.forEach(k => cur[k] = D[k]);
    const want = lotWant(r, cur);
    const dbl = r === 6 && P.t[P.tm[id]] === 6;
    if (dbl) { want.pace = (want.pace || 0) + 5; want.craft = (want.craft || 0) + 5; }
    out.d[id] = { r, dbl, ch: lotChange(cur, LOT_DK, want) };
  });
  return out;
}
const lotOvrD = (e) => LOT_DK.reduce((s, k) => s + (e[k] || 0) * LOT_W[k], 0);
function lotApply(silent) {
  const P = G.lot.pending; if (!P || P.key !== lotKey()) return;
  lotRevertTmp(G);
  P.eff = lotEffects(P);   // read again against the current ratings
  const S = lotSea(G), tmp = { key: P.key, d: {}, t: {} };
  Object.entries(P.eff.d).forEach(([id, e]) => { const D = G.drivers[id]; Object.entries(e.ch).forEach(([k, v]) => D[k] = lotR2(D[k] + v)); if (Object.keys(e.ch).length) tmp.d[id] = e.ch; });
  Object.entries(P.eff.t).forEach(([tid, e]) => {
    const T = G.teams[tid];
    if (Object.keys(e.perm).length) { const pm = S.perm[tid] = S.perm[tid] || { aero: 0, chassis: 0, power: 0, rel: 0 }; Object.entries(e.perm).forEach(([k, v]) => { pm[k] = lotR2(pm[k] + v); if (k !== 'power') T[k] = lotR2(T[k] + v); }); }
    if (Object.keys(e.tmp).length) { tmp.t[tid] = e.tmp; Object.entries(e.tmp).forEach(([k, v]) => { if (k !== 'power') T[k] = lotR2(T[k] + v); }); }
    if (e.r === 6 && e.how !== 'cap') S.p6[tid] = (S.p6[tid] || 0) + 1;
    if (e.r === 1 && e.how !== 'life') S.n[tid] = (S.n[tid] || 0) + 1;
  });
  G.lot.tmp = tmp;   // the power part of tmp is read live by teamPower
  G.lot.applied = P.key; G.lot.last = P; G.lot.pending = null;
  const dbl = Object.entries(P.eff.d).filter(([, e]) => e.dbl).map(([id]) => id);
  const keep = {}; Object.keys(P.d).filter(id => P.d[id] === 6 || P.d[id] === 1).forEach(id => keep[id] = P.cd[id]);
  G.lot.hist.unshift({ y: G.year, r: G.round + 1, c: keep, dbl, d6: Object.keys(P.d).filter(id => P.d[id] === 6), d1: Object.keys(P.d).filter(id => P.d[id] === 1), t6: Object.keys(P.t).filter(t => P.t[t] === 6), t1: Object.keys(P.t).filter(t => P.t[t] === 1) });
  if (G.lot.hist.length > 60) G.lot.hist.length = 60;
  const nm = id => G.drivers[id] ? G.drivers[id].name.split(' ').slice(-1)[0] : lotCode(id);
  const tn = tid => G.teams[tid] ? G.teams[tid].name : tid;
  const up = Object.keys(P.t).filter(t => P.t[t] === 6 && P.eff.t[t].how !== 'cap'), dn = Object.keys(P.t).filter(t => P.t[t] === 1 && P.eff.t[t].how !== 'life');
  news(G, `🎲 Dice R${G.round + 1}: ${dbl.length ? `DOUBLE 6 for ${dbl.map(nm).join(', ')}! ` : ''}${Object.keys(P.d).filter(id => P.d[id] === 6).length} drivers in Unstoppable Flow, ${Object.keys(P.d).filter(id => P.d[id] === 1).length} with the Yips${up.length ? ` · upgrade: ${up.map(tn).join(', ')}` : ''}${dn.length ? ` · design flaw: ${dn.map(tn).join(', ')}` : ''}`);
  if (!silent) autosave();
}
// round-only changes come off again once the race is in the books
function lotRevertTmp(G0) {
  const L = G0.lot, X = L && L.tmp; if (!X) return;
  Object.entries(X.d).forEach(([id, ch]) => { const D = G0.drivers[id]; if (D) Object.entries(ch).forEach(([k, v]) => D[k] = lotR2(D[k] - v)); });
  Object.entries(X.t).forEach(([tid, ch]) => { const T = G0.teams[tid]; if (T) Object.entries(ch).forEach(([k, v]) => { if (k !== 'power') T[k] = lotR2(T[k] - v); }); });
  L.tmp = null;
}
function lotUndo() {
  const P = G.lot.last; if (!P || P.key !== lotKey() || G.lot.applied !== P.key || (WK && WK.round === G.round)) return false;
  lotRevertTmp(G);
  const S = lotSea(G);
  Object.entries(P.eff.t).forEach(([tid, e]) => {
    const T = G.teams[tid], pm = S.perm[tid];
    if (pm) Object.entries(e.perm).forEach(([k, v]) => { pm[k] = lotR2(pm[k] - v); if (k !== 'power' && T) T[k] = lotR2(T[k] - v); });
    if (e.r === 6 && e.how !== 'cap') S.p6[tid] = Math.max(0, (S.p6[tid] || 0) - 1);
    if (e.r === 1 && e.how !== 'life') S.n[tid] = Math.max(0, (S.n[tid] || 0) - 1);
  });
  G.lot.applied = null; G.lot.last = null; G.lot.pending = P; G.lot.hist.shift();
  G.news = (G.news || []).filter((n, i) => !(i === 0 && /^🎲/.test(n.s)));
  autosave();
  return true;
}
let LOT_HC = null;
function lotCode(id, h) {
  if (h && h.c && h.c[id]) return h.c[id];
  const D = G.drivers[id]; if (D) return D.code || D.name.slice(0, 3).toUpperCase();
  if (!LOT_HC && HIST.drivers) { LOT_HC = new Map(); HIST.drivers.forEach(x => LOT_HC.set(x[0], x[2] || String(x[1]).split(' ').pop().slice(0, 3).toUpperCase())); }
  if (LOT_HC && LOT_HC.get(id)) return LOT_HC.get(id);
  return String(id).split('-').pop().slice(0, 3).toUpperCase();
}

// ---------- the race result takes the round-only changes off ----------
applyRaceResult = (function (prev) {
  return function (G0) {
    const r = prev.apply(this, arguments);
    if (G0 && G0.lot && G0.lot.tmp) lotRevertTmp(G0);
    return r;
  };
})(applyRaceResult);

// ---------- season end: permanent changes reset, then the 90 cap before Round 1 ----------
function lotSeasonClose(G0) {
  const L = G0.lot; if (!L) return;
  lotRevertTmp(G0);
  const S = L.sea;
  if (S) Object.entries(S.perm).forEach(([tid, pm]) => { const T = G0.teams[tid]; if (T) ['aero', 'chassis', 'rel'].forEach(k => { if (pm[k]) T[k] = lotR2(T[k] - pm[k]); }); });
  L.sea = null; L.pcap = {}; L.pending = null;
}
function lotSeasonOpen(G0) {
  const L = G0.lot; if (!L || !L.on) return;
  const cut = [];
  Object.values(G0.teams).forEach(T => {
    let any = 0;
    ['aero', 'chassis', 'rel'].forEach(k => { if (T[k] > LOT_R.reset) { T[k] = LOT_R.reset; any = 1; } });
    const p = LOT_POW0(G0, T); if (p > LOT_R.reset) { L.pcap[T.id] = lotR2(LOT_R.reset - p); any = 1; }
    if (any) cut.push(T.name);
  });
  lotSea(G0);
  if (cut.length) news(G0, `🎲 Off-season reset: every constructor rating above ${LOT_R.reset} is cut to ${LOT_R.reset} — ${cut.join(', ')}.`);
}
A.endseason = (function (prev) {
  return function () {
    if (lotOn() && G.round >= G.cal.length) lotSeasonClose(G);
    const y = G && G.year, r = prev.apply(this, arguments);
    if (lotOn() && G.year !== y) { lotSeasonOpen(G); autosave(); render(); }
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
startWeekend = (function (prev) {
  return function () {
    if (lotNeed()) { if (!G.lot.pending || G.lot.pending.key !== lotKey()) lotRoll(); lotApply(true); }
    return prev.apply(this, arguments);
  };
})(startWeekend);
function lotOpen(next) {
  const done = G.lot.applied === lotKey();
  if (!done && (!G.lot.pending || G.lot.pending.key !== lotKey())) lotRoll();
  LOTP = { next: next || LOTP && LOTP.next || 'gowk', shown: done ? 1e9 : 0, phase: done ? 'done' : 'ready', mode: null, tab: 'roll' };
  VIEW = 'lottery'; render(); window.scrollTo && window.scrollTo(0, 0);
}

// ---------- view ----------
function lotDie(r, cls = '') {
  const on = LOT_PIPS[r] || [];
  return `<span class="ld-die ${cls}">${Array.from({ length: 9 }, (_, i) => `<i class="${on.includes(i) ? 'p' : ''}"></i>`).join('')}</span>`;
}
const lotChStr = (ch, perm) => Object.entries(ch).map(([k, v]) => `<span class="${v > 0 ? 'ld-g' : 'ld-r'}">${LOT_SHORT[k]} ${lotSign(v)}${perm ? ' ◆' : ''}</span>`).join(' ');
function lotSeq(P) { return [...P.torder.map(t => ['t', t]), ...P.order.map(id => ['d', id])]; }
function lotTeamRow(P, tid, show) {
  const T = G.teams[tid], e = P.eff.t[tid]; if (!T || !e) return '';
  const R = LOT_TEAM[e.r], S = lotSea(G);
  let name = R.name, txt = R.txt, dur = R.dur, cls = R.cls, badge = '';
  if (e.how === 'life') { name = 'Backmarker Lifeline'; txt = 'Design Flaw softened: −4 to the weakest area'; dur = 'This round'; badge = '<span class="ld-trig life">LIFELINE</span>'; }
  if (e.how === 'cap') { name = 'Cost Cap Reached'; txt = '+4 to the strongest area'; dur = 'This round'; badge = '<span class="ld-trig cap">COST CAP</span>'; }
  if (e.how === 'soft') { txt = `+1 to ${LOT_SHORT[e.pick]} (average 92+)`; badge = '<span class="ld-trig soft">SOFT CAP</span>'; }
  const ch = Object.keys(e.perm).length ? lotChStr(e.perm, true) : lotChStr(e.tmp);
  return `<div class="ld-row ${show ? 'pop' : ''} ${cls}"${show ? '' : ' style="visibility:hidden"'}>${lotDie(e.r, cls)}<div class="sp"><b>${tbar(tid)}${esc(T.name)}</b> ${badge}<div class="small"><b class="ld-${cls}">${esc(name)}</b> <span class="mut">· ${txt}${dur ? ' · ' + dur : ''}</span></div><div class="ld-chips">${ch || ''}${S.p6[tid] ? `<span class="mut">upgrades ${S.p6[tid]}/${LOT_R.costCap}</span>` : ''}</div></div></div>`;
}
function lotDrvRow(P, id, show) {
  const D = G.drivers[id], e = P.eff.d[id]; if (!D || !e) return '';
  const R = LOT_DRV[e.r], T = G.teams[P.tm[id]];
  const done = G.lot.applied === P.key, gain = lotOvrD(e.ch), ov = overall(D) - (done ? gain : 0);
  return `<div class="ld-row ${show ? 'pop' : ''} ${R.cls} ${e.dbl ? 'dbl' : ''}"${show ? '' : ' style="visibility:hidden"'}>${lotDie(e.r, R.cls)}<div class="sp"><b>${esc(D.name)}</b> <span class="small mut">${T ? esc(T.name) : ''}</span>${e.dbl ? ' <span class="ld-trig dbl">DOUBLE 6 MIRACLE</span>' : ''}<div class="small"><b class="ld-${R.cls}">${R.name}</b>${gain ? ` <span class="mut">· OVR ${ov.toFixed(1)} → </span><b class="${gain > 0 ? 'ld-g' : 'ld-r'}">${(ov + gain).toFixed(1)}</b>` : ''}</div><div class="ld-chips">${lotChStr(e.ch) || ''}</div></div></div>`;
}
function lotSeason() {
  const S = lotSea(G);
  const ts = Object.values(G.teams).filter(T => teamDrivers(G, T.id).length).map(T => ({ T, pm: S.perm[T.id] || {}, n6: S.p6[T.id] || 0, n1: S.n[T.id] || 0 })).sort((a, b) => LOT_TK.reduce((s, k) => s + (b.pm[k] || 0), 0) - LOT_TK.reduce((s, k) => s + (a.pm[k] || 0), 0));
  const h = G.lot.hist.filter(x => x.y === G.year).slice(0, 24);
  const nm = (id, x) => esc(lotCode(id, x)), tn = t => G.teams[t] ? esc(G.teams[t].name) : esc(t);
  return `<div class="grid g2"><div class="card"><h3>Constructors — ${G.year} development</h3><div class="ld-scroll"><table class="ld-tt"><tr><th>Team</th>${LOT_TA.map(([, n]) => `<th>${n}</th>`).join('')}<th>Upgrades</th><th>Flaws</th><th>Avg</th></tr>
    ${ts.map(x => `<tr><td>${tbar(x.T.id)}${esc(x.T.name)}</td>${LOT_TK.map(k => `<td class="${x.pm[k] > 0 ? 'ld-g' : x.pm[k] < 0 ? 'ld-r' : 'mut'}">${x.pm[k] ? lotSign(x.pm[k]) : '·'}</td>`).join('')}<td>${x.n6 >= LOT_R.costCap ? `<span class="ld-trig cap">CAPPED</span>` : `${x.n6}/${LOT_R.costCap}`}</td><td>${x.n1 || '·'}</td><td>${lotTeamAvg(G, x.T).toFixed(1)}</td></tr>`).join('')}</table></div>
    <div class="small mut" style="margin-top:6px">Permanent changes last the rest of the season. Three upgrades hit the cost cap: later 6s give +4 to the strongest area for that round only. Under a ${LOT_R.life} average, a 1 is softened to a one-round −4.</div></div>
    <div class="card"><h3>Roll log ${G.year}</h3>${h.length ? h.map(x => `<div class="small ld-log"><b>R${x.r}</b>${x.dbl.length ? ` <span class="ld-trig dbl">DOUBLE 6</span> ${x.dbl.map(id => nm(id, x)).join(' ')}` : ''} <span class="ld-g">⚅ ${x.d6.map(id => nm(id, x)).join(' ') || '—'}</span> <span class="ld-r">⚀ ${x.d1.map(id => nm(id, x)).join(' ') || '—'}</span>${x.t6.length ? ` · <span class="ld-g">▲ ${x.t6.map(tn).join(', ')}</span>` : ''}${x.t1.length ? ` · <span class="ld-r">▼ ${x.t1.map(tn).join(', ')}</span>` : ''}</div>`).join('') : '<div class="small mut">No rolls yet this season.</div>'}</div></div>`;
}
function lotRules() {
  const tr = (r, R) => `<tr><td style="white-space:nowrap">${lotDie(r, R.cls + ' sm')}${r === 3 ? ' ' + lotDie(4, R.cls + ' sm') : ''}</td><td><b class="ld-${R.cls}">${R.name}</b></td><td>${R.txt}</td><td class="mut">${R.dur || '—'}</td></tr>`;
  const rows = T => [1, 2, 3, 5, 6].map(r => tr(r, T[r])).join('');
  return `<div class="grid g2"><div class="card"><h3>Driver roll</h3><table class="ld-tt ld-rules">${rows(LOT_DRV)}</table></div><div class="card"><h3>Constructor roll</h3><table class="ld-tt ld-rules">${rows(LOT_TEAM)}</table></div></div>
  <div class="card"><h3>Grid triggers & limits</h3><div class="small ld-rl">
    <div><span class="ld-trig dbl">DOUBLE 6 MIRACLE</span> A driver rolls 6 and their constructor rolls 6: an extra +5 Pace and +5 Racecraft for that race.</div>
    <div><span class="ld-trig cap">COST CAP</span> After ${LOT_R.costCap} permanent upgrades in a season, any further 6 is +4 to the strongest area for that round only.</div>
    <div><span class="ld-trig life">LIFELINE</span> A constructor averaging under ${LOT_R.life} treats a 1 as a 2: −4 to the weakest area for one round only.</div>
    <div><span class="ld-trig soft">SOFT CAP</span> A constructor averaging ${LOT_R.soft} or more gets +1 to one random area from a 6, not to all four.</div>
    <div><b>Hard cap ${LOT_R.cap}:</b> no rating goes past ${LOT_R.cap}; the excess spills into the lowest rating.</div>
    <div><b>Off-season reset:</b> permanent changes end with the season, and every constructor rating above ${LOT_R.reset} is cut to ${LOT_R.reset} before Round 1 of the next.</div>
  </div></div>`;
}
function viewLottery() {
  const done = G.lot.applied === lotKey(), P = done ? G.lot.last : G.lot.pending;
  if (!P) return '<div class="card">No roll.</div>';
  const t = roundTrack(G, G.round), seq = lotSeq(P), shown = Math.min(LOTP.shown, seq.length), all = shown >= seq.length;
  const vis = new Set(seq.slice(0, shown).map(x => x.join(':')));
  const dbl = Object.values(P.eff.d).filter(e => e.dbl).length;
  const head = `<div class="ld-head"><div><div class="wk-round">ROUND ${G.round + 1} OF ${G.cal.length} · ${G.year}</div><div class="ld-title">🎲 PRE-RACE ROLL</div>
    <div class="mut">${flag(t.cc)} ${esc(t.short)} GP · ${P.order.length} drivers and ${P.torder.length} constructors roll a die${all && dbl ? ` · <b class="ld-y">${dbl} DOUBLE 6 MIRACLE${dbl > 1 ? 'S' : ''}</b>` : ''}</div></div>
    <div class="row"><button class="sm ${LOTP.tab === 'roll' ? 'on' : ''}" data-a="lottab" data-v="roll">Roll</button><button class="sm ${LOTP.tab === 'sea' ? 'on' : ''}" data-a="lottab" data-v="sea">Season</button><button class="sm ${LOTP.tab === 'rules' ? 'on' : ''}" data-a="lottab" data-v="rules">Rules</button><button class="sm" data-a="lotset">⚙</button></div></div>`;
  const back = `<div class="row" style="margin:14px 0 40px"><button data-a="lotback">‹ HQ</button><span class="sp"></span>${done ? '' : '<span class="small mut">The roll waits until you apply it.</span>'}</div>`;
  if (LOTP.tab === 'sea') return head + lotSeason() + back;
  if (LOTP.tab === 'rules') return head + lotRules() + back;
  let ctl;
  if (LOTP.phase === 'ready') ctl = `<div class="ld-ctl"><div class="small mut" style="text-align:center">The dice are waiting. How do you want to watch?</div><div class="row" style="justify-content:center"><button class="pri" data-a="lotgo" data-v="full">🎬 Watch every roll</button><button data-a="lotgo" data-v="quick">⏩ Quick roll</button><button data-a="lotgo" data-v="result">Straight to the result</button></div></div>`;
  else if (LOTP.phase === 'rolling') ctl = `<div class="ld-ctl"><div class="row" style="justify-content:center"><button class="sm" data-a="lotgo" data-v="result">Skip to the result ›</button></div></div>`;
  else if (!done) ctl = `<div class="ld-ctl"><div class="row" style="justify-content:center"><button class="pri" data-a="lotapply">✔ Apply the roll</button><button data-a="lotredraw">🎲 Roll again</button></div><div class="small mut" style="text-align:center;margin-top:6px">Nothing changes until you apply. You can roll again… but the fun is accepting your fate.</div></div>`;
  else ctl = `<div class="ld-ctl"><div class="banner" style="text-align:center">✔ Applied — round-only changes come off after the race; ◆ changes last the rest of the season.</div><div class="row" style="justify-content:center;margin-top:8px"><button data-a="lotundo">↩ Undo the roll</button><button class="pri" data-a="lotcont">Continue to the weekend →</button></div></div>`;
  const top = LOTP.phase === 'ready' ? '' : `<div class="grid g2 ld-grid2"><div class="card"><h3>Constructors <span class="small mut" style="text-transform:none;letter-spacing:0">◆ = rest of the season</span></h3><div id="ldT">${P.torder.map(tid => lotTeamRow(P, tid, vis.has('t:' + tid))).join('')}</div></div>
    <div class="card"><h3>Drivers</h3><div id="ldD">${P.order.map(id => lotDrvRow(P, id, vis.has('d:' + id))).join('')}</div></div></div>`;
  const stage = LOTP.phase === 'ready' ? `<div class="ld-cup">${[1, 2, 3, 4, 5, 6].map(r => lotDie(r, 'big n')).join('')}</div>` : '';
  return head + stage + ctl + top + back;
}
function lotRedraw() { const y = window.scrollY; render(); window.scrollTo && window.scrollTo(0, y); }
function lotStep() {
  clearTimeout(LOT_TIMER);
  if (VIEW !== 'lottery' || !LOTP || LOTP.phase !== 'rolling') return;
  const P = G.lot.pending || G.lot.last, seq = lotSeq(P);
  const [kind, id] = seq[LOTP.shown] || [];
  LOTP.shown++;
  const box = document.getElementById(kind === 't' ? 'ldT' : 'ldD');
  if (kind && box) {
    const rows = box.children, idx = kind === 't' ? P.torder.indexOf(id) : P.order.indexOf(id), el = rows[idx];
    if (el) { el.outerHTML = kind === 't' ? lotTeamRow(P, id, true) : lotDrvRow(P, id, true); const n = box.children[idx]; if (n && LOTP.mode === 'full') { n.classList.add('roll'); n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
  }
  if (LOTP.shown >= seq.length) { LOTP.phase = 'done'; LOTP.shown = 1e9; lotRedraw(); return; }
  LOT_TIMER = setTimeout(lotStep, LOTP.mode === 'full' ? 900 : 90);
}
Object.assign(A, {
  lottab(el) { LOTP.tab = el.dataset.v; lotRedraw(); },
  lotgo(el) {
    const m = el.dataset.v;
    clearTimeout(LOT_TIMER);
    if (m === 'result') { LOTP.phase = 'done'; LOTP.shown = 1e9; lotRedraw(); return; }
    LOTP.mode = m; LOTP.phase = 'rolling'; LOTP.shown = 0; lotRedraw();
    LOT_TIMER = setTimeout(lotStep, m === 'full' ? 700 : 150);
  },
  lotapply() { lotApply(); LOTP.phase = 'done'; LOTP.shown = 1e9; toast('🎲 Roll applied'); lotRedraw(); },
  lotredraw() { clearTimeout(LOT_TIMER); lotRoll(); LOTP.phase = 'ready'; LOTP.shown = 0; lotRedraw(); },
  lotundo() { if (lotUndo()) { toast('Roll undone'); LOTP.phase = 'done'; LOTP.shown = 1e9; } else toast('Too late to undo — the weekend has started'); lotRedraw(); },
  lotcont() { clearTimeout(LOT_TIMER); const k = LOTP.next || 'gowk'; LOTP = null; VIEW = 'hq'; A[k](); },
  lotback() { clearTimeout(LOT_TIMER); LOTP = null; VIEW = 'hq'; TAB = 'home'; render(); window.scrollTo && window.scrollTo(0, 0); },
  lotopen() { lotOpen('gowk'); },
  lotview() { lotOpen(LOTP && LOTP.next || 'gowk'); LOTP.tab = 'sea'; lotRedraw(); }
});
render = (function (prev) {
  return function () {
    if (VIEW === 'lottery') {
      if (!G || !lotOn() || (!G.lot.pending && G.lot.applied !== lotKey()) || !LOTP) { VIEW = 'hq'; return prev.apply(this, arguments); }
      cancelAnimationFrame(raf);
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
    let c;
    if (G.lot.applied === lotKey() && G.lot.last) {
      const P = G.lot.last, dbl = Object.entries(P.eff.d).filter(([, e]) => e.dbl).map(([id]) => esc(lotCode(id, { c: P.cd })));
      const c6 = Object.values(P.d).filter(r => r === 6).length, c1 = Object.values(P.d).filter(r => r === 1).length;
      c = `<div class="card ld-hq done"><div class="row"><span class="ld-mini">🎲</span><div class="sp"><b>Round ${G.round + 1} roll applied</b>${dbl.length ? ` <span class="ld-trig dbl">DOUBLE 6 · ${dbl.join(' ')}</span>` : ''}<div class="small mut">${c6} in Unstoppable Flow · ${c1} with the Yips</div></div><button class="sm" data-a="lotopen">View</button><button class="sm" data-a="lotview">Season</button><button class="sm" data-a="lotset" title="Lottery Draw settings">⚙</button></div></div>`;
    } else {
      c = `<div class="card ld-hq"><div class="row"><span class="ld-mini">🎲</span><div class="sp"><b>The pre-race roll is waiting</b><div class="small mut">Round ${G.round + 1}: one die for every driver and every constructor${G.lot.opt.auto ? ' · rolls automatically when the weekend starts' : ''}</div></div><button class="pri sm" data-a="lotopen">Roll the dice</button><button class="sm" data-a="lotview">Season</button><button class="sm" data-a="lotset" title="Lottery Draw settings">⚙</button></div></div>`;
    }
    return c + h;
  };
})(hqHome);

// ---------- options: at new game, and any time during the save ----------
let SETUP_LOT = lotDefaults();
A.newgame = (function (prev) { return function () { SETUP_LOT = lotDefaults(); return prev.apply(this, arguments); }; })(A.newgame);
function lotOptions(o, ctx) {
  return `<div class="ld-opts"><label class="ld-opt"><input type="checkbox" data-lot="auto" data-lctx="${ctx}" ${o.auto ? 'checked' : ''}> <span class="sp">Roll automatically when the weekend starts (no dice screen)</span></label></div>
    <details class="ld-det"><summary>The rules</summary>${lotRules()}</details>`;
}
function lotSetupCard() {
  const o = SETUP_LOT;
  return `<div class="card ld-setup" style="margin-top:12px"><h3>Gameplay mods</h3>
  <label class="row ld-tog"><input type="checkbox" data-lot="on" data-lctx="setup" ${o.on ? 'checked' : ''}><span class="sp"><b>🎲 Lottery Draw</b><div class="small mut">Before every Grand Prix a die is rolled for every driver and every constructor: weekend form, setup windows, upgrades and design flaws — and the odd Double 6 miracle.</div></span></label>
  ${o.on ? lotOptions(o, 'setup') : ''}</div>`;
}
viewSetup = (function (prev) {
  return function () {
    const html = prev.apply(this, arguments), mark = '<div class="row" style="margin:16px 0 40px">';
    return html.includes(mark) ? html.replace(mark, lotSetupCard() + mark) : html + lotSetupCard();
  };
})(viewSetup);
function lotKeepY(fn) { const y = window.scrollY; fn(); window.scrollTo && window.scrollTo(0, y); }
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.lot) return;
  const ctx = el.dataset.lctx === 'game' ? 'game' : 'setup';
  if (ctx === 'game' && !(G && G.lot)) return;
  const o = ctx === 'game' ? G.lot.opt : SETUP_LOT, k = el.dataset.lot;
  if (ctx === 'game') LOTS.dirty = 1;
  o[k] = el.checked;
  if (k === 'on') { if (ctx === 'game') G.lot.on = el.checked; lotKeepY(render); }
});
A.startgame = (function (prev) {
  return function () {
    const r = prev.apply(this, arguments);
    if (G && !(G.results || []).length && !G.lot) {
      G.lot = lotFresh(G, SETUP_LOT.on); G.lot.opt.auto = !!SETUP_LOT.auto;
      if (G.lot.on) { lotSea(G); news(G, '🎲 Lottery Draw is on: one die for every driver and every constructor before each Grand Prix.'); autosave(); if (VIEW === 'hq') render(); }
    }
    return r;
  };
})(A.startgame);

// mid-save settings page
const LOTS = { back: 'hq', dirty: 0 };
function viewLotSet() {
  return `<div class="ld-head"><div><div class="wk-round">${G.year} · ROUND ${Math.min(G.round + 1, G.cal.length)} OF ${G.cal.length}</div><div class="ld-title">⚙ LOTTERY DRAW SETTINGS</div>
    <div class="mut">Turning it off stops the rolls. This season's permanent changes stay until the season ends.</div></div></div>
  <div class="card ld-setup"><label class="row ld-tog"><input type="checkbox" data-lot="on" data-lctx="game" ${G.lot.on ? 'checked' : ''}><span class="sp"><b>🎲 Lottery Draw ${G.lot.on ? 'on' : 'off'}</b></span></label>
  ${G.lot.on ? lotOptions(G.lot.opt, 'game') : ''}</div>
  <div class="row" style="margin:14px 0 40px"><span class="sp"></span><button class="pri" data-a="lotsetdone">Done</button></div>`;
}
Object.assign(A, {
  lotset() {
    if (!G.lot) G.lot = lotFresh(G, false); else lotMig4(G);
    clearTimeout(LOT_TIMER);
    LOTS.back = VIEW === 'lottery' ? 'lottery' : 'hq'; LOTS.next = LOTP && LOTP.next; LOTS.dirty = 0;
    VIEW = 'lotset'; render(); window.scrollTo && window.scrollTo(0, 0);
  },
  lotsetdone() {
    G.lot.opt.on = G.lot.on;
    if (G.lot.on) lotSea(G);
    if (LOTS.dirty) news(G, `🎲 Lottery Draw settings changed${G.lot.on ? '' : ' — rolls paused'}.`);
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
    const h = prev.apply(this, arguments), on = G.lot && G.lot.on;
    const card = `<div class="card"><h3>Gameplay mods</h3><div class="row"><span class="sp"><b>🎲 Lottery Draw</b> <span class="chip">${on ? 'On' : 'Off'}</span><div class="small mut">${on ? 'Pre-race dice for every driver and constructor' : 'Roll a die for every driver and constructor before each Grand Prix.'}</div></span><button data-a="lotset">⚙ Settings</button></div></div>`;
    const k = h.lastIndexOf('</div>');
    return k >= 0 ? h.slice(0, k) + card + h.slice(k) : h + card;
  };
})(hqMenu);
