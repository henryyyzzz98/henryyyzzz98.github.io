// ===================== RACE ENGINE 2.2 =====================
// Third batch, on top of eng2.js / eng3.js. Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 2.2".
//  · Rain around the lap: each sector has its own wetness while it rains or dries; a dry line forms as the track
//    dries, so slicks work on it before they work off it, and passing off the line is harder.
//  · Safety Car restarts: the leader picks the moment; others react well or get caught out; cold tyres make the
//    restart lap risky and bunched cars pass more (B5.13.6).
//  · Era features 1: manual gearboxes (missed shifts, over-revs) before semi-automatics; qualifying engines and
//    qualifying tyres in the turbo years (1983–88: turbo cars from the real car data).
//  · Era features 2: ground-effect side skirts (1978–82) that can fail; active suspension (1992–93); traction
//    control (1993, 2001–07) and launch control (2001–03).
//  · Tyre wars: real tyre suppliers per team from the history data; each supplier has its own character (hot or
//    cold tracks, wear, one-lap grip), and a supplier form for every race when the real one is unknown.
//  · Parc fermé set-up: from 2003, a dry / balanced / wet set-up is chosen before qualifying and kept for the race;
//    changing it means starting from the pit lane (B3.5, App B2).
//  · Upgrade correlation: a delivered upgrade needs practice running to understand; some don't work as the wind
//    tunnel promised and are reverted.
//  · Strategy what-ifs: the Predictions tab compares "pit now" with "stay out" for your cars.
//  · Morale from radio calls: team orders and your answers to radio calls move morale and teammate rivalries.
//  · Wider calibration: Safety Car / VSC counts per era tuned against history (winning margins and lead changes
//    are measured and reported in the engine document).

Object.assign(SIM_DEF, { e4Rain: true, e4Restart: true, e4Era1: true, e4Era2: true, e4TyreWar: true, e4Parc: true, e4Upg: true, e4WhatIf: true, e4Morale: true });
SIM_UI.push(['Race engine 2.2', [
  ['e4Rain', 'Rain around the lap and a drying line', 'bool'], ['e4Restart', 'Safety Car restarts', 'bool'],
  ['e4Era1', 'Era features 1: manual gearboxes, qualifying engines and tyres', 'bool'], ['e4Era2', 'Era features 2: skirts, active suspension, traction control', 'bool'],
  ['e4TyreWar', 'Tyre wars: supplier character and form', 'bool'], ['e4Parc', 'Parc fermé set-up choice (from 2003)', 'bool'],
  ['e4Upg', 'Upgrade correlation', 'bool'], ['e4WhatIf', 'Strategy what-ifs on the Predictions tab', 'bool'], ['e4Morale', 'Morale from radio calls', 'bool']]]);
const e4 = k => !!simC(k);
const e4R = s => { let h = 0; String(s).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return (h % 10000) / 10000; };

Object.assign(FIA_APPLIED, {
  'B5.13.6': 'Safety Car withdrawal: the leader sets the pace once the lights go out on the Safety Car; no overtaking until the Control Line.',
  'B3.5': 'Pre-race parc fermé: the set-up used in qualifying is kept for the race. A car whose set-up is changed starts from the pit lane.'
});

// ---------------- helpers: car data from history ----------------
function e4Car(G0, t) { try { return typeof hxCar === 'function' ? hxCar(G0, t.id) : null; } catch (e) { return null; } }
const e4Sup = (G0, t) => { const c = e4Car(G0, t); return c && c[2] ? c[2].split(' / ')[0] : null; };
const e4Turbo = (G0, t) => { const c = e4Car(G0, t); return !!(c && /turbo/i.test(c[1] || '')); };
function e4Rank(G0, t) { // rank of the team by chassis this season (0 = best)
  const T = Object.values(G0.teams || {}).filter(x => x.id).sort((a, b) => (b.chassis || 0) - (a.chassis || 0)); return T.findIndex(x => x.id === t.id);
}
function e4Manual(G0, t) { const y = G0.year; if (y < 1989) return true; if (y >= 1995) return false; return e4Rank(G0, t) > (y - 1988); } // semi-automatics spread from 1989
function e4Active(G0, t) { const y = G0.year; if (y === 1992) return /williams/i.test(t.id + t.name) || e4Rank(G0, t) === 0; if (y === 1993) return e4Rank(G0, t) < 5; return false; }
const e4TC = (G0, t) => { const y = G0.year; return (y === 1993 && e4Active(G0, t)) || (y >= 2001 && y <= 2007); };
const e4Skirts = G0 => G0.year >= 1978 && G0.year <= 1982;

// ---------------- tyre war ----------------
const E4_SUP = { Michelin: { hot: 1, wear: 1.0, q: 0 }, Bridgestone: { hot: -1, wear: 0.97, q: 0 }, Goodyear: { hot: 0, wear: 0.94, q: 0 }, Pirelli: { hot: 0.3, wear: 1.08, q: 0.15 }, Firestone: { hot: 0.5, wear: 1.0, q: 0 }, Dunlop: { hot: -0.5, wear: 1.0, q: 0, wet: 1 }, Avon: { hot: 0, wear: 1.03, q: 0 }, Englebert: { hot: 0, wear: 1.02, q: 0 }, Continental: { hot: 0.3, wear: 1.0, q: 0 } };
function e4WarOn(G0) { if (!e4('e4TyreWar') || !G0 || !G0.teams) return false; if (G0._e4war && G0._e4war.y === G0.year) return G0._e4war.on; const s = new Set(Object.values(G0.teams).map(t => e4Sup(G0, t)).filter(Boolean)); G0._e4war = { y: G0.year, on: s.size > 1 }; return s.size > 1; }
function e4SupForm(G0, sup, round) { return (e4R(G0.year + ':' + round + ':' + sup) - 0.5) * 0.4; } // when the real round form is unknown
function e4SupDelta(G0, t, trackT, quali) {
  if (!e4WarOn(G0)) return 0; const s = e4Sup(G0, t), S = s && E4_SUP[s]; if (!S) return 0;
  let d = -(trackT - 30) * 0.012 * S.hot; if (quali) d -= S.q;
  const real = typeof hxTyreForm === 'function' ? hxTyreForm(G0, t.id) : 0; if (!real && typeof WK !== 'undefined' && WK) d -= e4SupForm(G0, s, WK.round);
  return d;
}

// ---------------- parc fermé ----------------
const E4_PF = { dry: 'Dry', bal: 'Balanced', wet: 'Wet' };
const e4PfOn = G0 => e4('e4Parc') && G0 && G0.year >= 2003;
function e4PfDelta(set, w) { return set === 'wet' ? 0.35 * (1 - w) - 0.1 * w : set === 'bal' ? 0.1 + 0.35 * w : 0.7 * w; }
function e4PfOf(e) { if (typeof WK === 'undefined' || !WK) return 'dry'; WK.pfSet = WK.pfSet || {}; if (!WK.pfSet[e.d.id]) { const W = WK.weather, rain = (W.start > 0.1 ? 0.6 : 0) + (W.plan || []).filter(p => p.target > 0.05).length * 0.35 + (W.quali > 0 ? 0.2 : 0); WK.pfSet[e.d.id] = rain > 0.55 ? 'wet' : rain > 0.25 ? 'bal' : 'dry'; } return WK.pfSet[e.d.id]; }
A.e4pf = el => { const id = el.dataset.d, v = el.dataset.v; WK.pfSet = WK.pfSet || {}; if (WK.stage === 'grid') { if (WK.pfSet[id] === v) return; if (!confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.pfPit = WK.pfPit || {}; WK.pfPit[id] = 1; } WK.pfSet[id] = v; render(); };

// ---------------- base lap time: tyre war, parc fermé, era quali features, active suspension ----------------
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (!G0 || !c || !c.d || !c.t || !track || !o) return lt;
    const y = G0.year, q = !!o.quali, inFP = typeof WK !== 'undefined' && WK && WK.stage === 'fp';
    if (e4WarOn(G0)) { const tT = (typeof RACE !== 'undefined' && RACE && RACE.e3 && !q) ? RACE.e3.tT : 32; lt += e4SupDelta(G0, c.t, tT, q); }
    if (e4PfOn(G0) && !inFP && typeof WK !== 'undefined' && WK && WK.entries) lt += e4PfDelta(e4PfOf(c), o.wet || 0);
    if (q && e4('e4Era1')) {
      if (y >= 1983 && y <= 1988 && e4Turbo(G0, c.t)) { let pw = 80; try { pw = teamPower(G0, c.t); } catch (e) { } lt -= 0.45 + (pw - 80) * 0.03; } // qualifying engines: boost turned up for one lap
      if (y < 1992) lt -= ((c.d.pace || 80) - 80) * 0.008; // qualifying tyres: one lap of grip, the quick drivers find more of it
    }
    if (e4('e4Era2') && e4Active(G0, c.t)) lt -= 0.35;
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- race set-up ----------------
hxChain('raceInit', race => {
  const G0 = race.G;
  race.e4 = { sec: [0, 0, 0], line: 0, rs: null, scWas: false, lead: null, lc: 0, wetPeak: race.wet };
  race.cars.forEach(c => {
    c.e4 = { miss: 0, skirt: false, act: false, rd: {} };
    if (e4('e4Era2') && G0.year >= 2001 && G0.year <= 2003 && c.e2 && c.e2.launch) c.e2.launch *= 0.4; // launch control: near-identical getaways
  });
  // parc fermé: a set-up change after qualifying = pit-lane start
  if (e4PfOn(G0) && typeof WK !== 'undefined' && WK && WK.pfPit && race.G === G) race.cars.forEach(c => { if (WK.pfPit[c.d.id]) { c.dist -= 220; c.spin = Math.max(c.spin || 0, 6); race.msg(`🔧 ${c.d.code} starts from the pit lane — set-up changed under parc fermé (B3.5)`, true); } });
  if (e4WarOn(G0) && race.e3) {
    const S = {}; race.cars.forEach(c => { const s = e4Sup(G0, c.t); if (s && E4_SUP[s] && S[s] == null) S[s] = -e4SupDelta(G0, c.t, race.e3.tT, false); });
    const best = Object.entries(S).sort((a, b) => b[1] - a[1])[0]; if (best && Object.keys(S).length > 1) race.msg(`🛞 Tyre war: ${best[0]} runners look strongest${race.e3.tT > 40 ? ' in the heat' : race.e3.tT < 28 ? ' on a cool track' : ''} today`, false);
  }
});
// pit-lane starters go to the back of the grid
puPreRace = (function (prev) { return function (G0, WK0) {
  try { if (e4PfOn(G0) && WK0 && WK0.pfPit && WK0.grid && !WK0.e4pp) { WK0.e4pp = 1; WK0.grid.slice().forEach(e => { if (WK0.pfPit[e.d.id]) applyGridPenalty(e, WK0.grid.length, 'pit-lane start: set-up changed under parc fermé'); }); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(puPreRace);

// ---------------- rain around the lap and the drying line ----------------
function e4WP(ty, w) { return ty === 'I' ? 2.6 + Math.max(0, w - 0.7) * 14 + Math.max(0, 0.22 - w) * 16 : ty === 'W' ? 5.0 + Math.max(0, 0.6 - w) * 16 : w * 26; }
const e4Sec = (race, c) => Math.min(2, Math.floor(((((c.dist % race.L) + race.L) % race.L) / race.L) * 3));
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0 || !race.e4 || !c.e4) return m;
  const E = race.e4;
  if (e4('e4Rain') && race.wet > 0.03 && !race.sc && !race.red) {
    const s = e4Sec(race, c), wl = clamp(race.wet + E.sec[s], 0, 1), ty = 'IW'.includes(c.tyre) ? c.tyre : 'S';
    const pen = (e4WP(ty, wl) - e4WP(ty, race.wet)); if (pen) m *= clamp(1 - pen / Math.max(30, c.curLT), 0.85, 1.15);
  }
  if (e4('e4Restart') && E.rs && race.t - E.rs.t < 8) { if (E.rs.id === c.d.id) m *= 1 + E.rs.q * 0.03; else m *= 1 + (c.e4.rq || 0) * 0.015; }
  return m;
}; }
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const E = race.e4, C = c.e4; if (!E || !C) return a;
  if (e4('e4Rain') && E.line > 0 && race.wet > 0.03) {
    if ('SMH'.includes(c.tyre)) a -= race.wet * 26 * E.line * 0.45; // slicks run on the dry line
    else if (c.tyre === 'I') a += E.line * Math.max(0, 0.35 - race.wet) * 6; // inters overheat on a drying line
  }
  if (C.skirt) a += 1.2; if (C.act) a += 1.5;
  if (C.cruise) a += 0.7; // a leader with a big cushion cruises to the flag
  return a;
}; }
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments);
  if (this.e4 && e4('e4Rain') && c.tyre === 'I' && this.e4.line > 0.3 && this.wet < 0.3) r *= 1 + this.e4.line;
  if (e4WarOn(this.G) && 'SMH'.includes(c.tyre)) { const S = E4_SUP[e4Sup(this.G, c.t)]; if (S) r *= S.wear; }
  return r;
}; })(Race.prototype.wearRate);
Race.prototype.aiPit = (function (prev) { return function (c) {
  if (!this.e4 || !e4('e4Rain') || !this.e4.line) return prev.apply(this, arguments);
  const w = this.wet; this.wet = clamp(w * (1 - 0.35 * this.e4.line), 0, 1); // the dry line makes slicks work sooner
  try { return prev.apply(this, arguments); } finally { this.wet = w; }
}; })(Race.prototype.aiPit);
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0 || !race.e4) return m;
  if (e4('e4Rain') && race.e4.line > 0.3 && race.wet > 0.05) m *= 0.6; // off the dry line it's still wet
  if (e4('e4Restart') && race.e4.rs && c.laps === race.e4.rs.lap) m *= 1.4;
  return m;
}; }
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1; if (!race.e4 || !c.e4) return m;
  if (e4('e4Restart') && race.e4.rs && c.laps <= race.e4.rs.lap + 1) m *= 1.6; // cold tyres on the restart
  if (e4('e4Era2')) { if (e4TC(race.G, c.t)) m *= race.wet > 0.2 ? 0.75 : 0.9; }
  return m;
}; }

// ---------------- every lap ----------------
hxChain('onLap', (race, c, n) => {
  const E = race.e4, C = c.e4; if (!E || !C || c.out || c.finished) return;
  const G0 = race.G, ord = race._ord || race.order().filter(x => !x.out && !x.finished), lead = ord[0];
  if (c === lead) {
    if (E.lead && E.lead !== c.d.id) E.lc++; E.lead = c.d.id;
    const b = ord[1], gB = b ? (c.dist - b.dist) / (race.L / Math.max(1, b.curLT)) : 99;
    C.cruise = c.auto && !c.player && gB > 5 && race.laps - n > 2 && !race.sc && c.wear < 0.85;
    // rain around the lap: sectors drift while it's wet; the dry line grows as it dries
    if (e4('e4Rain')) {
      if (race.wet > 0.03) { for (let i = 0; i < 3; i++) E.sec[i] = clamp(E.sec[i] * 0.8 + gauss() * 0.06, -0.25, 0.25); const wsec = E.sec.indexOf(Math.max(...E.sec)); if (Math.abs(E.sec[wsec]) > 0.15 && !E.secAnn) { E.secAnn = 1; race.msg(`🌧️ Sector ${wsec + 1} is much wetter than the rest of the lap`, false); } }
      else E.sec = [0, 0, 0];
      E.wetPeak = Math.max(E.wetPeak * 0.98, race.wet);
      if (race.wet > 0.03 && race.wet < E.wetPeak - 0.08) { const was = E.line; E.line = Math.min(1, E.line + 0.05 + 0.15 * (1 - race.wet)); if (was < 0.3 && E.line >= 0.3) race.msg('🌤️ A dry line is appearing — slicks will soon work on the racing line', true); }
      else if (race.wet >= E.wetPeak - 0.02 && race.wet > 0.1) E.line = Math.max(0, E.line - 0.2);
      if (race.wet <= 0.03) E.line = 0;
    }
  }
  // era features
  if (e4('e4Era1') && e4Manual(G0, c.t) && !race.sc && Math.random() < 0.005 * (1 + (100 - (c.d.cons || 80)) / 40) * (1 + race.wet)) {
    if (Math.random() < 0.06) { race.msg(`💥 ${c.d.code} misses a downshift — the engine over-revs and lets go`, true); race.retire(c, 'Engine (over-rev)', 'auto'); return; }
    const loss = rnd(0.4, 1.5); c.spin = Math.max(c.spin || 0, loss / 0.75); if (c.player || c.fav) race.msg(`⚙️ ${c.d.code} misses a gear (−${loss.toFixed(1)}s)`, false);
  }
  if (e4('e4Era2')) {
    if (e4Skirts(G0) && !C.skirt && Math.random() < 0.0025) {
      if (Math.random() < 0.2) { race.msg(`💥 ${c.d.code}: a side skirt jams — the car loses all its downforce and spins off`, true); race.retire(c, 'Accident (skirt failure)', 'auto'); return; }
      C.skirt = true; race.msg(`⚠️ ${c.d.code}: side skirt failure — losing downforce, about 1.2s a lap`, c.player || c.fav);
    }
    if (e4Active(G0, c.t) && !C.act && Math.random() < 0.0015) { C.act = true; race.msg(`⚠️ ${c.d.code}: the active suspension fails — the car is bottoming out`, c.player || c.fav); }
  }
});
hxChain('onPit', (race, c) => { if (c.e4) { if (c.e4.skirt && Math.random() < 0.5) { c.e4.skirt = false; race.msg(`🔧 ${c.d.code}: the skirts are freed in the pits`, c.player || c.fav); } if (c.e4.act && Math.random() < 0.4) { c.e4.act = false; race.msg(`🔧 ${c.d.code}: the active system is reset in the pits`, c.player || c.fav); } } });

// ---------------- Safety Car restarts ----------------
hxChain('onStep', race => {
  const E = race.e4; if (!E) return;
  if (E.scWas && !race.sc && !race.red && e4('e4Restart') && race.started) {
    const ord = race.order().filter(c => !c.out && !c.finished), L = ord[0];
    if (L) {
      const q = clamp(gauss() * 0.7 + ((L.d.cons || 80) - 80) / 40, -1.5, 1.5);
      E.rs = { t: race.t, id: L.d.id, q, lap: L.laps };
      ord.slice(1).forEach(c => { c.e4.rq = clamp(gauss() * 0.8 + ((c.d.craft || 80) - 80) / 50, -1.6, 1.6); });
      const b = ord[1];
      race.msg(q > 0.6 ? `🟢 Restart! ${L.d.code} times it perfectly and pulls clear` : q < -0.6 && b ? `🟢 Restart! ${L.d.code} backs the pack up but goes too late — ${b.d.code} gets a run` : `🟢 Restart! ${L.d.code} leads them away — cold tyres for everyone`, true);
      const caught = ord.slice(1, 10).filter(c => c.e4.rq < -1.2); if (caught.length) race.msg(`😬 ${caught.map(c => c.d.code).join(', ')} caught out by the restart`, false);
    }
  }
  E.scWas = !!race.sc;
});

// ---------------- upgrade correlation ----------------
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    if (e4('e4Upg') && out && out.done && out.done.length && G0.teams[G0.player]) {
      const me = G0.teams[G0.player];
      out.done.forEach(p => {
        const g = p.result; if (!g || g <= 0) return;
        const pw = p.area === 'power', tgt = pw ? G0.engines[me.engine] : me, key = pw ? 'power' : p.area;
        if (!tgt) return;
        tgt[key] -= g; // the gain arrives as the team learns the part
        const ok = Math.random() < 0.75, gt = ok ? g * rnd(0.85, 1.1) : g * rnd(-0.6, 0.4);
        (G0.e4up = G0.e4up || []).push({ area: p.area, key, pw, g, gt, u: 0, app: 0, nm: (RD_AREAS[p.area] || {}).name || p.area });
        news(G0, `📦 The new ${(RD_AREAS[p.area] || {}).name || p.area} part needs practice running before it delivers: the full gain comes as the engineers learn it.`);
      });
    }
  } catch (e) { console.error('e4 upgrades', e); }
  return out;
}; })(applyRaceResult);
function e4UpgLearn(G0, laps) { // laps of running with the new parts
  if (!e4('e4Upg') || !G0.e4up || !G0.e4up.length) return; const me = G0.teams[G0.player]; if (!me) return;
  G0.e4up = G0.e4up.filter(U => {
    const tgt = U.pw ? G0.engines[me.engine] : me; if (!tgt) return false;
    U.u = Math.min(1, U.u + laps / 120); const want = U.gt * U.u, d = want - U.app; tgt[U.key] = clamp(tgt[U.key] + d, 40, 99); U.app = want;
    if (U.u >= 1) {
      if (U.gt < 0) { tgt[U.key] = clamp(tgt[U.key] - U.app, 40, 99); news(G0, `🔙 The new ${U.nm} part didn't correlate with the wind tunnel — it was slower, so the team has reverted to the old spec.`); }
      else if (U.gt < U.g * 0.6) news(G0, `📉 The new ${U.nm} part works, but delivers less than the wind tunnel promised (+${U.gt.toFixed(2)} of +${U.g.toFixed(2)}).`);
      else news(G0, `✅ The new ${U.nm} part is fully understood: +${U.gt.toFixed(2)}.`);
      return false;
    }
    return true;
  });
}
// practice laps teach the most; race laps a little
hxChain('raceInit', race => {
  try { if (typeof WK !== 'undefined' && WK && race.G === G && !WK.e4lrn && !race.sprint) { WK.e4lrn = 1; e4UpgLearn(G, (WK.sessions || 3) * 22 + 15); } } catch (e) { }
});

// ---------------- morale from radio calls ----------------
function e4Mor(race, c, d, why) { if (!e4('e4Morale') || !c || !c.d) return; c.d.morale = clamp((c.d.morale ?? 70) + d, 5, 100); race.msg(`${d > 0 ? '📈' : '📉'} ${c.d.code} morale ${d > 0 ? '+' : ''}${d} (${why})`, false); }
radioAction = (function (prev) { return function (race, id, act) {
  const r = race && race.radio && race.radio.find(x => x.id === id), c = r && r.c, before = race && race.order ? race.order().filter(x => x.player && !x.out && !x.finished) : [];
  const out = prev.apply(this, arguments);
  try {
    if (!r || !c || !e4('e4Morale')) return out;
    const refused = !!(r.e3ref || r.e2ign);
    if (act === 'swap' && before.length >= 2) {
      const [a, b] = before;
      if (refused) { e4Mor(race, a, -2, 'defied the team'); e4Mor(race, b, -3, 'teammate refused to let him by'); if (typeof e3RivAdd === 'function') e3RivAdd(race.G, a.d.id, b.d.id, 0.2, 'a team order was refused'); }
      else { e4Mor(race, a, -5, `told to let ${b.d.code} through`); e4Mor(race, b, 2, 'given the place'); if (typeof e3RivAdd === 'function') e3RivAdd(race.G, a.d.id, b.d.id, 0.1, 'team orders between them'); }
    }
    else if (act === 'hold' && before.length >= 2) e4Mor(race, before[1], -3, 'told to hold position');
    else if (refused) e4Mor(race, c, 1, 'did it his way');
    else if (act === 'e2let') e4Mor(race, c, -3, 'told to let a rival go');
    else if (act === 'e2def' || act === 'e3atk' || act === 'e2push') e4Mor(race, c, 1, 'given the green light to race');
    else if (act === 'e2save' || act === 'e3cool') e4Mor(race, c, -1, 'told to back off');
  } catch (e) { }
  return out;
}; })(radioAction);

// ---------------- strategy what-ifs ----------------
function e4Proj(race, pick, mod) {
  const ord = race.order().filter(c => !c.out), lead = ord[0]; if (!lead) return null;
  const left = Math.max(0, race.laps - lead.laps), pit = (race.track.pit || 21) + 2.5;
  const base = ord.map(c => {
    const gap = c === lead ? 0 : ((lead.laps - c.laps) * race.L + (lead.dist % race.L) - (c.dist % race.L)) / (race.L / Math.max(1, c.curLT));
    const pace = (c.e2 && c.e2.ema) || c.curLT, rate = race.wearRate(c);
    const need = !c.finished && left > 0 && 'SMH'.includes(c.tyre) && c.wear + rate * left > 0.85 ? Math.ceil((c.wear + rate * left - 0.85) / 0.75 + 0.01) : 0;
    let t = gap + pace * left + need * pit + left * left * rate * 0.6 + (c.e3 && c.e3.issue ? c.e3.issue.d * left : 0);
    if (c === pick && mod) t = mod(c, { gap, pace, rate, need, left, pit, t });
    return { c, t };
  });
  const sd = Math.sqrt(left + 1) * 0.55 + 0.5, N = 400, avg = {}, win = {}, pod = {};
  for (let k = 0; k < N; k++) { const sc = race.rules.sc && Math.random() < left / 60 * 0.6; base.map(b => ({ id: b.c.d.id, t: (sc ? b.t * 0.35 : b.t) + gauss() * sd })).sort((a, b) => a.t - b.t).forEach((x, i) => { avg[x.id] = (avg[x.id] || 0) + i + 1; if (!i) win[x.id] = (win[x.id] || 0) + 1; if (i < 3) pod[x.id] = (pod[x.id] || 0) + 1; }); }
  const id = pick.d.id; return { pos: avg[id] / N, win: (win[id] || 0) / N, pod: (pod[id] || 0) / N };
}
function e4WhatIf(race, c) {
  if (c.out || c.finished || c.pitT > 0 || !'SMH'.includes(c.tyre)) return null;
  const left = race.laps - c.laps; if (left < 3) return null;
  const comp = race.slick(c, left) || 'M';
  const stay = e4Proj(race, c, null);
  const box = e4Proj(race, c, (x, o) => {
    const r2 = o.rate * (TYRES[comp].wear / Math.max(0.01, TYRES[x.tyre].wear)), need2 = r2 * left > 0.85 ? Math.ceil((r2 * left - 0.85) / 0.75 + 0.01) : 0;
    const gain = 2.8 * x.wear * x.wear * left * 0.7 + (E2_CLIFF && x.wear > (E2_CLIFF[x.tyre] || 0.8) ? (x.wear - E2_CLIFF[x.tyre]) * 24 * left * 0.5 : 0);
    return o.gap + o.pace * left + o.pit + need2 * o.pit + left * left * r2 * 0.6 - gain;
  });
  return { comp, stay, box };
}
dkOrderTable = (function (prev) { return function (kind, S, ord) {
  const html = prev.apply(this, arguments);
  try {
    if (kind !== 'race' || DK.tab !== 'pred' || !e4('e4WhatIf') || !RACE || !RACE.e3 || !RACE.e3.pred || G.spectator) return html;
    const E = RACE.e4; if (!E) return html;
    if (!E.wiT || RACE.t - E.wiT > 6) { E.wiT = RACE.t; E.wi = RACE.cars.filter(c => c.player).map(c => ({ c, w: e4WhatIf(RACE, c) })).filter(x => x.w); }
    if (!E.wi || !E.wi.length) return html;
    const f = p => `P${Math.round(p.pos)} · win ${Math.round(p.win * 100)}% · podium ${Math.round(p.pod * 100)}%`;
    return `<div class="e4wi">${E.wi.map(({ c, w }) => { const better = w.box.pos < w.stay.pos - 0.3; return `<div class="e4wi-row" style="--tc:${c.t.color}"><b>${esc(c.d.code)}</b><span class="${better ? 'pu' : ''}">Box now (${TYRES[w.comp].name}): ${f(w.box)}</span><span class="${!better ? 'pu' : ''}">Stay out: ${f(w.stay)}</span><button class="sm" data-a="e4box" data-d="${c.d.id}" data-v="${w.comp}">Box now</button></div>`; }).join('')}</div>` + html;
  } catch (e) { return html; }
}; })(dkOrderTable);
A.e4box = el => { const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (c && !c.out) { c.pitReq = el.dataset.v; if (typeof radio === 'function') radio(RACE, c, 'Box, box — we are going for it.'); render(); } };
