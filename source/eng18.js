// ===================== RACE ENGINE 4.9 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.9".
//  · Saving new tyres for Q3: run used softs in Q1/Q2 to keep new sets for Q3, at the risk of going out early.
//  · Stewards' precedent: the stewards follow their own earlier decisions in the season.
//  · Season snapshots in the save: a compact snapshot of standings and car performance at every round, so
//    championship what-ifs from any round stay exact after a restart.
//  · Aerodynamicist specialties: floors, wings or cooling, which shape the circuits the car suits.
//  · Cooling levels: open or tight bodywork each weekend — reliability in the heat against drag.
//  · Driver–engineer pairings: drivers ask for a new race engineer when the chemistry is poor; review the pairings.
//  · Director cuts to onboards: the broadcast director cuts to onboard views of battles and overtakes.
//  · Fan and media reactions: refusals, protests, appeals and lawyers make the news and move fan support.
//  · Your own pit board messages: write the board yourself in the pre-radio eras.
//  · Rivals' likely plans: before the start, the plans the rival teams are most likely to run.

Object.assign(SIM_DEF, { e18Save: true, e18Prec: true, e18Snap: true, e18Spec: true, e18Cool: true, e18Pair: true, e18Dir: true, e18Media: true, e18Board: true, e18Rivals: true });
SIM_UI.push(['Race engine 4.9', [
  ['e18Save', 'Saving new tyres for Q3', 'bool'], ['e18Prec', "Stewards' precedent", 'bool'], ['e18Snap', 'Season snapshots in the save', 'bool'],
  ['e18Spec', 'Aerodynamicist specialties', 'bool'], ['e18Cool', 'Cooling levels', 'bool'], ['e18Pair', 'Driver–engineer pairings', 'bool'],
  ['e18Dir', 'Director cuts to onboards', 'bool'], ['e18Media', 'Fan and media reactions', 'bool'], ['e18Board', 'Your own pit board messages', 'bool'], ['e18Rivals', "Rivals' likely plans", 'bool']]]);
const e18on = k => { try { return !!simC(k); } catch (e) { return false; } };

// ---------------- saving new tyres for Q3 ----------------
let E18_QST = null; // the qualifying session being set up
if (typeof QualiLive === 'function') QualiLive = class extends QualiLive { constructor(G0, wk, list, opts) { E18_QST = String((opts && opts.label) || ''); try { super(G0, wk, list, opts); } finally { E18_QST = null; } } };
function e18SavePref(e) {
  if (typeof WK === 'undefined' || !WK) return 'normal'; if (WK.e18save && WK.e18save[e.d.id]) return WK.e18save[e.d.id];
  if (G && e.t && e.t.id === G.player) return 'normal';
  try { const S = typeof e5Scores === 'function' ? e5Scores(G, WK.track) : null; if (S && S[e.t.id]) { const rank = Object.values(S).filter(x => x && x.model > S[e.t.id].model).length; return rank < 3 ? 'q1' : 'normal'; } } catch (er) { } // the front-runners use one set in Q1
  return 'normal';
}
if (typeof XPH.qualiSetPenalty === 'function') { const _qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  try {
    if (!e18on('e18Save') || wet > 0.25 || !E18_QST || typeof WK === 'undefined' || !WK || !WK.sets || !WK.sets[e.d.id]) return _qp(e, wet);
    const st = (E18_QST.match(/S?Q([123])/) || [])[1], pref = e18SavePref(e); if (!st || st === '3' || pref === 'normal' || (pref === 'q1' && st !== '1')) return _qp(e, wet);
    const P = typeof e14Pair === 'function' ? e14Pair(WK.track, G.year) : null, soft = P && P[0] === 'M' ? 'M' : 'S';
    if (!(WK.sets[e.d.id][soft] || []).some(w => w > 0)) return _qp(e, wet); // no used set to run
    const w = takeSet(e.d.id, soft, 'used'); returnSet(e.d.id, soft, Math.min(0.6, w + 0.06)); return w * 3; // a used set: slower, but the new ones wait for Q3
  } catch (er) { return _qp(e, wet); }
}; }
A.e18save = el => { WK.e18save = WK.e18save || {}; WK.e18save[el.dataset.d] = el.dataset.v; render(); };
if (typeof wkQuali === 'function') wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try {
    if (!e18on('e18Save') || !WK || !WK.sets || G.spectator) return h; const L = typeof curQS === 'function' ? curQS() : null; if (L && L.live && !L.live.done) return h;
    const mine = myEntries(), P = typeof e14Pair === 'function' ? e14Pair(WK.track, G.year) : null, soft = P && P[0] === 'M' ? 'M' : 'S';
    return `<div class="card"><h3>🛞 Qualifying tyres</h3><div class="small mut">New ${TYRES[soft].name.toLowerCase()}s are about ${(0.18 * 3).toFixed(1)}s a lap quicker than used ones. Run used sets in Q1 (and Q2) to keep new sets for Q3 — at the risk of going out early.</div>${mine.map(e => { const v = (WK.e18save && WK.e18save[e.d.id]) || 'normal', s = typeof setsLeft === 'function' ? setsLeft(e.d.id, soft) : null; return `<div class="row small" style="margin-top:4px"><span class="sp">${esc(e.d.name)}${s ? ` · ${s.fresh} new, ${s.used} used` : ''}</span>${[['normal', 'New every run'], ['q1', 'Save in Q1'], ['q12', 'Save in Q1 and Q2']].map(([k, lab]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e18save" data-d="${e.d.id}" data-v="${k}">${lab}</button>`).join('')}</div>`; }).join('')}</div>` + h;
  } catch (er) { return h; }
}; })(wkQuali);

// ---------------- stewards' precedent ----------------
const e18Key = why => String(why || '').toUpperCase().replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
function e18PrecLog(G0) { return G0.e18prec && G0.e18prec.y === G0.year ? G0.e18prec : (G0.e18prec = { y: G0.year, k: {} }); }
function e18Prec(S, v, sec) {
  try {
    if (!e18on('e18Prec') || !S || !S.G || !v || v.fixed != null || v.e17shown) { e18Record(S, v, sec); return sec; }
    const P = e18PrecLog(S.G), k = e18Key(v.why), past = P.k[k] || [];
    if (past.length >= 2) { const cnt = {}; past.forEach(x => cnt[x.s] = (cnt[x.s] || 0) + 1); const mode = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
      const r = e9Mulberry(e9HashU((S.e9seed || 1) + ':prec:' + k + ':' + (v.t0 || 0)))(); if (r < 0.65 && mode !== sec) { const ref = past.filter(x => x.s === mode).slice(-1)[0]; sec = mode; v.e18prec = ref; if (typeof S.msg === 'function') S.msg(`⚖️ The stewards follow their decision from R${ref.r + 1} ${ref.trk}: ${mode ? mode + ' seconds' : 'no further action'} for ${String(v.why || '').toLowerCase()}`, !!(v.c && v.c.player)); } }
    e18Record(S, v, sec);
  } catch (e) { }
  return sec;
}
function e18Record(S, v, sec) { try { if (!S || !S.G || !v || !e18on('e18Prec')) return; const P = e18PrecLog(S.G), k = e18Key(v.why); (P.k[k] = P.k[k] || []).push({ s: sec || 0, r: S.G.round, trk: S.track ? S.track.short : '' }); if (P.k[k].length > 12) P.k[k].shift(); } catch (e) { } }
// protests too: a kind of protest upheld before is more likely to be upheld again, and the other way round
if (typeof e17Odds === 'function') { const _o = e17Odds; e17Odds = function (R, H, ev, P, odds) {
  let o = _o.apply(this, arguments);
  try { if (e18on('e18Prec') && !H.e17shown) { const L = e18PrecLog(R.G).k['PROTEST ' + H.k] || []; if (L.length) { const up = L.filter(x => x.s).length / L.length; o = clamp(o * (0.75 + up * 0.6), 0, 0.95); H.e18prec = L.length; } } } catch (e) { }
  return o;
}; }
if (typeof e15Hearing === 'function') { const _h = e15Hearing; e15Hearing = function (R, H, ev) { const was = H && H.done; const r = _h.apply(this, arguments); try { if (!was && H && H.done && e18on('e18Prec')) { const P = e18PrecLog(R.G), k = 'PROTEST ' + H.k; (P.k[k] = P.k[k] || []).push({ s: H.up ? 1 : 0, r: R.G.round, trk: R.track.short }); } } catch (e) { } return r; }; }

// ---------------- season snapshots in the save ----------------
function e18Snap(G0) {
  const E = G0.engines || {};
  return { d: Object.fromEntries(Object.values(G0.drivers).filter(d => d.team).map(d => [d.id, [d.team, d.pts || 0, d.wins || 0, d.morale != null ? Math.round(d.morale) : null]])),
    t: Object.fromEntries(Object.values(G0.teams).map(t => [t.id, [t.pts || 0, +(t.aero || 0).toFixed(2), +(t.chassis || 0).toFixed(2), +(t.rel || 0).toFixed(2), +(t.money || 0).toFixed(2)]])),
    e: Object.fromEntries(Object.entries(E).map(([k, e]) => [k, [+(e.power || 0).toFixed(2), +(e.rel || 0).toFixed(2)]])), ar: G0.e14ar && G0.e14ar.y === G0.year ? JSON.parse(JSON.stringify(G0.e14ar)) : null };
}
startWeekend = (function (prev) { return function () {
  try { if (e18on('e18Snap') && G && !G.needTeam && typeof WK !== 'undefined' && !(WK && WK.round === G.round)) { const S = G.e18snap && G.e18snap.y === G.year ? G.e18snap : (G.e18snap = { y: G.year, r: {} }); if (!S.r[G.round]) S.r[G.round] = e18Snap(G); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(startWeekend);
if (typeof e17FromRound === 'function') { const _f = e17FromRound; e17FromRound = function (r) {
  const o = _f.apply(this, arguments); if (o.exact || !e18on('e18Snap') || !G.e18snap || G.e18snap.y !== G.year || !G.e18snap.r[r]) return o;
  const S = G.e18snap.r[r], g = JSON.parse(o.g);
  Object.entries(S.d).forEach(([id, [team, pts, wins, mor]]) => { const d = g.drivers[id]; if (!d) return; d.team = team; d.pts = pts; d.wins = wins; if (mor != null) d.morale = mor; });
  Object.entries(S.t).forEach(([id, [pts, aero, ch, rel, money]]) => { const t = g.teams[id]; if (!t) return; t.pts = pts; t.aero = aero; t.chassis = ch; t.rel = rel; t.money = money; });
  Object.entries(S.e).forEach(([id, [p, rel]]) => { const e = g.engines && g.engines[id]; if (e) { e.power = p; e.rel = rel; } }); if (S.ar) g.e14ar = S.ar;
  return { g: JSON.stringify(g), exact: true, saved: true };
}; }
if (typeof e15Card === 'function') { const _c = e15Card; e15Card = function () { let h = _c.apply(this, arguments); try { if (h && e18on('e18Snap') && G.e18snap && G.e18snap.y === G.year) { const S = G.e18snap.r; h = h.replace(/(<option value="(\d+)"[^>]*>From round \d+) ≈/g, (m, a, r) => S[+r] ? a : m); if (!/≈<\/option>/.test(h)) h = h.replace(/<div class="small mut" style="margin-top:3px">≈ = rebuilt[^<]*<\/div>/, '<div class="small mut" style="margin-top:3px">Every round is replayed from its saved snapshot: standings and car performance as they were.</div>'); } } catch (e) { } return h; }; }

// ---------------- aerodynamicist specialties ----------------
const E18_SPEC = { floor: 'floors — fast, flowing circuits', wings: 'wings — slow, twisty circuits', cooling: 'cooling — hot races' };
function e18SpecOf(s) { if (!s.spec) s.spec = ['floor', 'wings', 'cooling'][Math.floor(e7R(s.id + ':spec') * 3)]; return s.spec; }
const E18_FAST = {};
function e18Fast(track) { const k = track.geoKey || track.id; if (E18_FAST[k] != null) return E18_FAST[k]; let f = 0.5; try { const T = e5Track(track); const n = T.R.length; f = T.R.filter(r => r > 180).length / n; } catch (e) { } return E18_FAST[k] = clamp((f - 0.35) / 0.4, 0, 1); }
function e18TeamSpec(G0, tid) { if (!e18on('e18Spec') || typeof e17StaffOf !== 'function' || !G0.e17aero) return null; const st = G0.e17aero.list.filter(s => s.team === tid && !s.moving); return st.length ? e18SpecOf(st.sort((a, b) => b.rating - a.rating)[0]) : null; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.t && track && e18on('e18Spec') && !(typeof e50 === 'function' && e50())) { const sp = e18TeamSpec(G0, c.t.id); if (sp) { const f = e18Fast(track);
      if (sp === 'floor') lt -= 0.1 * f - 0.03; else if (sp === 'wings') lt -= 0.1 * (1 - f) - 0.03; else if (sp === 'cooling' && !o.quali && typeof RACE !== 'undefined' && RACE && RACE.e3 && RACE.track === track) lt -= Math.max(0, RACE.e3.air - 26) * 0.012 - 0.02; } }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { let m = prev ? prev.apply(this, arguments) || 1 : 1; try { if (e18on('e18Spec') && race.e3 && race.e3.air > 28 && e18TeamSpec(race.G, c.t.id) === 'cooling') m *= 0.9; } catch (e) { } return m; }; }

// ---------------- cooling levels ----------------
const E18_COOL = { open: { name: 'Open (more cooling)', lt: 0.08, rel: 0.8 }, std: { name: 'Standard', lt: 0, rel: 1 }, tight: { name: 'Tight (less drag)', lt: -0.06, rel: 1.3 } };
function e18Cool(c) { if (typeof WK === 'undefined' || !WK || !c || !c.d) return 'std'; const v = WK.e18cool && WK.e18cool[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; const air = WK.e12tt ? WK.e12tt.race - 10 : 25; return air > 31 ? 'open' : air < 20 ? 'tight' : 'std'; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e18on('e18Cool') && !(typeof e50 === 'function' && e50()) && typeof WK !== 'undefined' && WK && WK.track === track) lt += E18_COOL[e18Cool(c)].lt; } catch (e) { } return lt; }; })(lapTimeFor);
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { let m = prev ? prev.apply(this, arguments) || 1 : 1; try { if (e18on('e18Cool') && race.e3) { const k = E18_COOL[e18Cool(c)].rel, heat = clamp((race.e3.air - 18) / 15, 0, 1.5); m *= 1 + (k - 1) * heat; } } catch (e) { } return m; }; }
A.e18cool = el => { WK.e18cool = WK.e18cool || {}; WK.e18cool[el.dataset.d] = el.dataset.v; render(); };
if (typeof e8AimBtns === 'function') e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e18on('e18Cool') || !WK || !e.t || e.t.id !== G.player) return h; const v = e18Cool(e); return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Cooling:</span>${Object.entries(E18_COOL).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e18cool" data-d="${e.d.id}" data-v="${k}" title="${x.lt > 0 ? '+' : ''}${x.lt}s a lap; engine failures ×${x.rel} in the heat">${k === 'open' ? 'Open' : k === 'tight' ? 'Tight' : 'Standard'}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);

// ---------------- driver–engineer pairings ----------------
function e18Req(G0) { return G0.e18req || (G0.e18req = {}); }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e18on('e18Pair') || !race || race.sprint || !G0.player || typeof e6Fit !== 'function' || typeof e6Eng !== 'function') return out;
    const R = e18Req(G0);
    Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => {
      const f = e6Fit(G0, d), q = R[d.id];
      if (q) { q.n = (q.n || 0) + 1; if (q.n >= 3 && !q.warned) { q.warned = 1; d.morale = clamp((d.morale || 70) - 4, 0, 100); news(G0, `🎧 ${d.name} is unhappy that nothing has changed with the race engineer (morale −4).`); } if (f >= 0.5) delete R[d.id]; return; }
      if (f < 0.38 && e9Mulberry(e9HashU(e9GameSeed(G0) + ':pair:' + d.id + ':' + G0.round))() < 0.25) { R[d.id] = { r: G0.round, n: 0 }; news(G0, `🎧 ${d.name} asks for a different race engineer: the chemistry with ${e6Eng(G0, d).name} is only ${Math.round(f * 100)}%.`); }
    });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e18talk = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); E.e17rel = clamp((E.e17rel || 0) + 0.04, -0.15, 0.15); d.morale = clamp((d.morale || 70) - 1, 0, 100); delete e18Req(G)[d.id]; news(G, `🎧 You sit ${d.name} and ${E.name} down to work it out: chemistry +4, morale −1.`); autosave(); render(); };
A.e18swap = el => { const a = el.dataset.d, b = el.dataset.v; if (A.e6swap) A.e6swap({ dataset: { d: a, v: b } }); delete e18Req(G)[a]; delete e18Req(G)[b]; render(); };
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e18on('e18Pair') || typeof e6Fit !== 'function') return h;
  const ds = Object.values(G.drivers).filter(d => d.team === G.player); if (ds.length < 1) return h; const R = e18Req(G);
  const cur = ds.map(d => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(d.name)} ↔ ${esc(e6Eng(G, d).name)}: chemistry ${Math.round(e6Fit(G, d) * 100)}%${R[d.id] ? ' · <b class="warn">asks for a change</b>' : ''}</span>${R[d.id] ? `<button class="sm" data-a="e18talk" data-d="${d.id}">Work it out</button>` : ''}</div>`).join('');
  let sw = '';
  if (ds.length === 2) { const [a, b] = ds, E = G.e6eng || {}, ea = e6Eng(G, a), eb = e6Eng(G, b); const now = e6Fit(G, a) + e6Fit(G, b); E[a.id] = eb; E[b.id] = ea; const alt = e6Fit(G, a) + e6Fit(G, b); E[a.id] = ea; E[b.id] = eb;
    sw = `<div class="small" style="margin-top:6px">Swapping the engineers would give ${Math.round(alt * 50)}% average chemistry (now ${Math.round(now * 50)}%).${alt > now + 0.04 ? ` <button class="sm" data-a="e18swap" data-d="${a.id}" data-v="${b.id}">Swap engineers</button>` : ''}</div>`; }
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Driver–engineer pairings</h3>${cur}${sw}<div class="small mut" style="margin-top:4px">Engineers can also be hired from the engineer market on the Team page.</div></div></div>`);
}; })(hqCar);

// ---------------- director cuts to onboards ----------------
let E18_ONB = null; // { car, until }
if (typeof bcCut === 'function') { const _cut = bcCut; bcCut = function (cam) { const r = _cut.apply(this, arguments); try { if (e18on('e18Dir') && typeof BC !== 'undefined' && BC.cam === cam && BC.mode !== 'follow' && cam.cars && cam.cars.length && /pass|overtake|battle/i.test(cam.kind + ' ' + (cam.tag || '')) && Math.random() < 0.5) E18_ONB = { car: cam.cars[cam.cars.length > 1 ? 1 : 0], until: bcNow() + Math.min(5000, cam.hold || 4000) }; } catch (e) { } return r; }; }
if (typeof bcDirect === 'function') { const _dir = bcDirect; bcDirect = function () { const prevCam = typeof BC !== 'undefined' ? BC.cam : null; const r = _dir.apply(this, arguments); try { if (e18on('e18Dir') && BC.cam && BC.cam !== prevCam && BC.cam.kind === 'battle' && BC.mode !== 'follow' && Math.random() < 0.35) E18_ONB = { car: BC.cam.cars[1], until: bcNow() + 4500 }; } catch (e) { } return r; }; }
if (typeof bcDraw === 'function') bcDraw = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E18_ONB && !(typeof E17_ONB !== 'undefined' && E17_ONB) && e18on('e18Dir') && typeof RACE !== 'undefined' && RACE && !BC.replay) { if (bcNow() > E18_ONB.until || E18_ONB.car.out) E18_ONB = null; else if (typeof e17Cockpit === 'function') e17Cockpit('bccam', E18_ONB.car); } } catch (e) { } return r; }; })(bcDraw);

// ---------------- fan and media reactions ----------------
function e18Media(G0, s, fans, mor) {
  if (!e18on('e18Media') || !G0 || !G0.player) return; const M = G0.e18media || (G0.e18media = { fans: 50, list: [] });
  M.fans = clamp(M.fans + (fans || 0), 0, 100); M.list.unshift({ y: G0.year, r: G0.round, s, f: fans || 0 }); M.list = M.list.slice(0, 20);
  if (mor) Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => d.morale = clamp((d.morale || 70) + mor, 0, 100));
}
// the stories: hook the moments of 4.3–4.8
if (A.e14protest) { const _f = A.e14protest; A.e14protest = el => { const had = RACE && RACE.e14mine; _f(el); if (RACE && RACE.e14mine && !had) e18Media(G, `📰 "${G.teams[G.player].name} take the fight to the stewards' room" — a protest against ${(RACE.result.find(x => x.id === el.dataset.d) || { c: { d: { name: 'a rival' } } }).c.d.name}`, -1); }; }
if (typeof e15Hearing === 'function') { const _h = e15Hearing; e15Hearing = function (R, H, ev) { const was = H && H.done; const r = _h.apply(this, arguments); try { if (!was && H && H.done && R.G === G) { if (H.mine) e18Media(G, H.up ? '📰 "Won in the stewards\' room": the protest is upheld' : '📰 "Sore losers?" — the protest is thrown out', H.up ? -1 : -2); else e18Media(G, H.up ? '📰 The protest against your car is upheld — fans are angry' : '📰 Cleared! The stewards dismiss the protest against your car', H.up ? -1 : 1, H.up ? -1 : 1); } } catch (e) { } return r; }; }
if (A.e13ica) { const _f = A.e13ica; A.e13ica = el => { const n0 = (G.e13ica || []).length; _f(el); if ((G.e13ica || []).length > n0) e18Media(G, '📰 "Off to the Court of Appeal": the team takes the disqualification further', -1); }; }
if (typeof e13IcaResolve === 'function') { const _r = e13IcaResolve; e13IcaResolve = function (G0) { const pend = (G0.e13ica || []).filter(x => !x.done).length; const r = _r.apply(this, arguments); try { const now = (G0.e13ica || []).filter(x => !x.done).length; if (now < pend && G0 === G) { const last = (G0.news || [])[0]; if (last && /upholds the appeal/.test(last.s)) e18Media(G0, '📰 Justice! The Court of Appeal reinstates your driver', 2, 2); else e18Media(G0, '📰 Appeal dismissed: "a waste of everyone\'s time"', -1); } } catch (e) { } return r; }; }
if (A.e17law) { const _f = A.e17law; A.e17law = el => { const was = typeof e17Tier === 'function' ? e17Tier() : 0; _f(el); if (+el.dataset.v === 2 && was !== 2) e18Media(G, '📰 "Lawyering up": the team hires a top legal firm', -1); }; }
hxChain('onLap', race => { try { if (!e18on('e18Media') || race.G !== G || !race.e13eng) return; race.e13eng.forEach(x => { if (x.e18 || !/refused the call/.test(x.s)) return; x.e18 = 1; const right = /proved right/.test(x.s); e18Media(G, right ? `📰 "${x.code} knows best": the driver defies the pit wall and is proved right` : `📰 "${x.code} ignores his team — and pays for it"`, right ? 1 : -2); }); } catch (e) { } });
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e18on('e18Media') && G0 === G && G0.e18media && race && !race.sprint) { const me = G0.teams[G0.player]; if (me) me.money += (G0.e18media.fans - 50) * 0.004; } } catch (e) { } return out; }; })(applyRaceResult); // fan support moves the sponsors a little
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e18on('e18Media') || typeof h !== 'string' || !G || !G.player || !G.e18media || !G.e18media.list.length) return h; const M = G.e18media;
  return h + `<div class="card"><h3>📰 Media & fans</h3><div class="small">Fan support <b>${Math.round(M.fans)}</b>/100 · sponsors ${M.fans >= 50 ? '+' : ''}${fmtM((M.fans - 50) * 0.004)} a race</div><div class="bar" style="margin-top:4px"><i style="width:${M.fans}%"></i></div>${M.list.slice(0, 5).map(x => `<div class="small" style="margin-top:3px">R${x.r + 1} ${esc(x.s)} <span class="mut">${x.f > 0 ? '+' : ''}${x.f}</span></div>`).join('')}</div>`; } catch (e) { return h; } }; })(hqHome);

// ---------------- your own pit board messages ----------------
const E18_CODES = { IN: 'pit this lap', EZ: 'take it easy', GO: 'attack', PUSH: 'push', OK: 'all good', 'FUEL': 'save fuel' };
A.e18board = el => {
  const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (!c) return; let txt = el.dataset.v; if (txt === 'custom') { const inp = document.getElementById('e18in_' + c.d.id); txt = inp ? String(inp.value || '').toUpperCase().replace(/[^A-Z0-9 +\-.]/g, '').slice(0, 10) : ''; if (!txt) return; }
  c.e18msg = { txt, lap: c.laps }; if (txt === 'IN') c.pitReq = RACE.slick(c, RACE.laps - c.laps) || c.tyre; if (txt === 'EZ' || txt === 'FUEL') c.mode = 'save'; if (txt === 'GO' || txt === 'PUSH') c.mode = 'push'; if (txt === 'OK') c.mode = 'normal';
  RACE.msg(`📋 Pit board for ${c.d.code}: ${txt}${E18_CODES[txt] ? ' (' + E18_CODES[txt] + ')' : ''}`, false); try { updateRaceUI(); } catch (e) { }
};
hxChain('onLap', race => { try { race.cars.forEach(c => { if (!c.e18msg) return; if (c.e16pb && c.e16pb.lap >= c.e18msg.lap) { const L = c.e16pb.lines.slice(0, 3); L.push(c.e18msg.txt); c.e16pb.lines = L; } if (c.laps > c.e18msg.lap + 1) c.e18msg = null; }); } catch (e) { } });
if (typeof updateRaceUI === 'function') updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e18on('e18Board') || !RACE || typeof e15RadioMode !== 'function' || e15RadioMode(RACE.G.year) !== 'board' || G.spectator) return r;
    const pb = document.getElementById('e16pb'); if (!pb) return r; let el = document.getElementById('e18pb'); if (!el) { el = document.createElement('div'); el.id = 'e18pb'; pb.appendChild(el); }
    if (document.activeElement && /^e18in_/.test(document.activeElement.id || '')) return r; // don't redraw while you type
    el.innerHTML = RACE.cars.filter(c => c.player && !c.out && !c.finished).map(c => `<div class="row small" style="margin-top:4px;gap:3px;background:rgba(0,0,0,.55);padding:3px 5px;border-radius:4px"><b>${esc(c.d.code)}</b>${['IN', 'EZ', 'GO', 'PUSH', 'OK'].map(k => `<button class="sm" data-a="e18board" data-d="${c.d.id}" data-v="${k}" title="${E18_CODES[k]}">${k}</button>`).join('')}<input id="e18in_${c.d.id}" maxlength="10" placeholder="your text" style="width:78px;font:12px monospace"><button class="sm" data-a="e18board" data-d="${c.d.id}" data-v="custom">Show</button></div>`).join('');
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------------- rivals' likely plans ----------------
const E18_RPLAN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.started = true; let n = 0; const lim = Math.min(RACE.laps, 3); while (!RACE.done && RACE.leaderLap < lim && n++ < 60000) { RACE.step(0.25); RACE.events.length = 0; } return RACE.cars.filter(c => !c.player && !c.out).map(c => { const X = c.e11 || {}, p = X.cm ? X.cm : (X.plans && X.plans[0]); return [c.d.id, p ? p.stops : null, p ? (p.tyres || []).join('') : '', p ? (p.at || []).join('/') : '', c.tyre]; }); })()";
let E18_RW = null;
A.e18rivals = el => {
  if (E18_RW || !WK || WK.stage !== 'grid') return; const n = 6, W = typeof e15Workers === 'function' ? e15Workers(2) : []; if (!W.length) return toast('Background threads are not available in this browser');
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G); E18_RW = { n, done: 0, res: [], workers: W };
  let next = 0; const go = wk => { if (!E18_RW || next >= n) return; const k = next++; wk.ev(E18_RPLAN, { g, w, seed: e9HashU(base + ':rivalplans:' + G.round + ':' + k) }).then(r => { if (!E18_RW) return; E18_RW.res.push(r); E18_RW.done++; if (E18_RW.done >= n) { const S = {}; E18_RW.res.forEach(rows => rows.forEach(([id, st, ty, at, t0]) => { const s = S[id] || (S[id] = { id, k: {}, t0 }); const key = st == null ? '?' : `${st}|${ty}|${at}`; s.k[key] = (s.k[key] || 0) + 1; })); WK.e18riv = Object.values(S).map(s => { const top = Object.entries(s.k).sort((a, b) => b[1] - a[1])[0]; return [s.id, top[0], Math.round(top[1] / n * 100), s.t0]; }); E18_RW.workers.forEach(x => { try { x.terminate(); } catch (e) { } }); E18_RW = null; render(); } else go(wk); }).catch(() => { E18_RW.workers.forEach(x => { try { x.terminate(); } catch (e) { } }); E18_RW = null; toast('Rival plans failed'); render(); }); };
  W.forEach(go); render();
};
function e18RivalCard() {
  if (!e18on('e18Rivals') || !WK || WK.stage !== 'grid' || G.spectator) return '';
  if (E18_RW) return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">Reading the rival pit walls (${E18_RW.done}/${E18_RW.n})…</div></div>`;
  const O = WK.e18riv, grid = (WK.grid || []).map(g => g.d ? g.d.id : g.id), nm = id => (G.drivers[id] && G.drivers[id].code) || id;
  if (!O) return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">Run the opening laps a few times in background threads to read the plans each rival team is most likely to run.</div><button class="sm" data-a="e18rivals" style="margin-top:6px">Read the rival plans</button></div>`;
  const rows = O.slice().sort((a, b) => grid.indexOf(a[0]) - grid.indexOf(b[0])).slice(0, 12).map(([id, key, pct, t0]) => { const [st, ty, at] = key.split('|'); return `<div class="row small"><span class="sp">${esc(nm(id))} · starts on ${TYRES[t0] ? TYRES[t0].name.toLowerCase() + 's' : t0}</span><span>${st === '?' ? '—' : st === '0' ? 'no stop' : `${st} stop${st > 1 ? 's' : ''} (${ty ? ty.split('').map(x => TYRES[x] ? TYRES[x].name[0] : x).join('-') : ''}${at ? ', lap ' + at : ''})`} <span class="mut">${pct}%</span></span></div>`; }).join('');
  return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">From 6 runs of the opening laps: the plan each car's pit wall chose most often.</div>${rows}</div>`;
}
if (typeof wkGrid === 'function') wkGrid = (function (prev) { return function (sprint) { const h = prev.apply(this, arguments); try { if (!sprint) return e18RivalCard() + h; } catch (e) { } return h; }; })(wkGrid);
if (typeof E14_OK !== 'undefined') ['e18rivals', 'e18save', 'e18cool', 'e18board'].forEach(k => E14_OK.add(k));
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h !== 'string' || !G || !G.player || !e18on('e18Spec')) return h; const sp = e18TeamSpec(G, G.player); const rows = (G.e17aero ? G.e17aero.list : []).filter(s => !s.moving).sort((a, b) => b.rating - a.rating).slice(0, 6).map(s => `${esc(s.name)} (${esc(G.teams[s.team] ? G.teams[s.team].name : s.team)}): ${e18SpecOf(s)}`).join(' · ');
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero specialty</h3><div class="small mut">${sp ? `Your senior aerodynamicist specialises in ${E18_SPEC[sp]}: up to about 0.1s a lap there, a little slower elsewhere.` : 'No senior aerodynamicist.'} Rivals: ${rows}.</div></div></div>`); } catch (e) { return h; } }; })(hqCar);
