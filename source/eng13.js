// ===================== RACE ENGINE 4.4 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.4".
//  · Committed plans tuned per era: AI cars commit to a whole-race plan (number of stops and compounds); the lap of each
//    stop may move inside an era-tuned window, so the tyres, traffic and the undercut still decide the exact lap.
//  · Tyre allocation and used sets: era allocations (2007–2010, 2011–2015, 2016 on, sprint weekends), sets handed back
//    after practice, practice running that uses sets by programme, the qualifying-tyre start rule (2010–2021) and race
//    strategy that prefers compounds with a new set left.
//  · Rest of the season in the background: simulate the next rounds (or the rest of the season) in a background thread
//    with the same seeds; the page stays responsive and the result is the same as simulating them on the page.
//  · Crossover calls in changing weather: the switch between slicks, intermediates and wets is simulated a few laps
//    ahead from the rain radar, instead of fixed wetness thresholds.
//  · Track temperature during the race: the track cools through the afternoon (faster at night races), drops under
//    cloud and rain and recovers in the sun, lap by lap; the tyre model feels it.
//  · Aero correlation and copying: every team has a wind-tunnel correlation rating that decides whether new parts work;
//    rivals copy a package that works after a few races, and you can copy the aero leader's concept.
//  · Qualifying pace per season: built-in qualifying-only multipliers for every season (absolute pole times and each
//    team's share of the poles), measured by background replays.
//  · Engineer explanations for your car: your race engineer explains each call on the radio and in a log.
//  · International Court of Appeal: disqualifications can be appealed to the ICA; time penalties can't (ISC Art. 12).
//  · Highlights from skipped races: races finished in the background keep their highlights.

Object.assign(SIM_DEF, { e13Commit: true, e13Tyres: true, e13Season: true, e13Cross: true, e13RTemp: true, e13Corr: true, e13QP: true, e13Eng: true, e13ICA: true, e13HL: true });
SIM_UI.push(['Race engine 4.4', [
  ['e13Commit', 'Committed plans tuned per era', 'bool'], ['e13Tyres', 'Tyre allocation and used sets', 'bool'], ['e13Season', 'Rest of the season in the background', 'bool'],
  ['e13Cross', 'Crossover calls in changing weather', 'bool'], ['e13RTemp', 'Track temperature during the race', 'bool'], ['e13Corr', 'Aero correlation and copying', 'bool'],
  ['e13QP', 'Built-in qualifying pace per season', 'bool'], ['e13Eng', 'Engineer explanations for your car', 'bool'], ['e13ICA', 'International Court of Appeal', 'bool'], ['e13HL', 'Highlights from skipped races', 'bool']]]);
const e13on = k => { try { return !!simC(k); } catch (e) { return false; } };
// informational code never draws from the race's seeded random numbers, so switching it on or off can't change a race
const e13Quiet = f => { const r = Math.random; Math.random = E9_RAND0; try { return f(); } finally { Math.random = r; } };

// ---------------- committed plans tuned per era ----------------
// early: how many laps before the planned lap a stop the tyres ask for is allowed; late: how long a car may run past it
// emerg: tyre wear at which the plan gives way. Measured per era against the median winning margins (see the document).
const E13_WIN = [[1950, { early: 8, late: 6, emerg: 0.85 }], [1994, { early: 6, late: 4, emerg: 0.85 }], [2010, { early: 5, late: 3, emerg: 0.84 }], [2014, { early: 5, late: 3, emerg: 0.84 }], [2022, { early: 5, late: 3, emerg: 0.84 }]];
function e13Win(y) { let w = E13_WIN[0][1]; for (const [a, v] of E13_WIN) if (y >= a) w = v; return w; }
function e13CommitOn(race) { return !!(race && race.e2 && race.e2.std && !race.sprint && ((typeof e12on === 'function' && e12on('e12Plan') && e12on('e12Commit')) || (e13on('e13Commit') && typeof e12on === 'function' && e12on('e12Plan')))); }
function e13CommitPit(race, c, comp, want, left) {
  const X = c.e11, W = e13Win(race.G.year);
  if (!X.cm || (X.aiChoice && X.cm.k !== X.aiChoice && X.cm.i === 0)) X.cm = { k: want.k, stops: want.stops, at: want.at.slice(), tyres: want.tyres.slice(), i: 0 };
  const cm = X.cm, stopsLeft = cm.stops - cm.i, nx = cm.at[cm.i], nt = cm.tyres[cm.i];
  if (comp && 'SMH'.includes(comp)) {
    if (stopsLeft <= 0) { const proj = c.wear + Math.max(0.002, race.wearRate(c)) * left; return proj < W.emerg ? null : comp; } // no stop left in the plan: stay out if the tyres can reach the flag
    if (nx != null && nx - c.laps > W.early && c.wear < (c.planStop || 0.7) - 0.02) return null; // well before the plan, tyres still fine
    return nt || comp;
  }
  if (!comp && stopsLeft > 0 && nx != null && c.laps >= nx + W.late && c.wear > (c.planStop || 0.7) - 0.25) { const t = nt || race.slick(c, left) || c.tyre; if (c.fav) race.msg(`📋 ${c.d.code}: Plan ${cm.k} — boxing for ${TYRES[t].name}s`, false); return t; }
  return comp;
}

// ---------------- tyre allocation and used sets ----------------
function e13Alloc(G0, sprint) {
  const y = G0.year; if (y < 2007) return null;
  if (sprint) return y >= 2021 ? { S: 6, M: 4, H: 2 } : { S: 6, M: 4, H: 2 };
  if (y <= 2010) return { S: 5, M: 5, H: 4 }; // 14 dry sets (Bridgestone)
  if (y <= 2015) return { S: 6, M: 3, H: 2 }; // 11 dry sets
  return { S: 8, M: 3, H: 2 }; // 13 dry sets
}
tyreAllocation = (function (prev) { return function (G0, sprint) { if (!e13on('e13Tyres')) return prev.apply(this, arguments); return e13Alloc(G0, sprint); }; })(tyreAllocation);
const e13Ret = (y, s) => y < 2011 ? 0 : y <= 2015 ? (s === 1 ? 1 : s === 2 ? 2 : 0) : (s === 1 || s === 2 ? 1 : 0); // sets handed back after FP1 / FP2
function e13DropWorn(did, n) { // hand back the most worn sets
  const S = WK.sets && WK.sets[did]; if (!S) return 0; let k = 0;
  for (; k < n; k++) { let best = null; ['S', 'M', 'H'].forEach(c => (S[c] || []).forEach((w, i) => { if (w > 0 && (!best || w > best.w)) best = { c, i, w }; })); if (!best) break; S[best.c].splice(best.i, 1); }
  return k;
}
runPractice = (function (prev) { return function (G0, wk, session, programs) {
  if (!e13on('e13Tyres') || !wk || !wk.sets) return prev.apply(this, arguments);
  const S = wk.sets; wk.sets = null; let rows; try { rows = prev.apply(this, arguments); } finally { wk.sets = S; }
  try {
    const rng = e9Mulberry(e9SeedOf(G0, 'e13fp' + session)), y = G0.year;
    wk.entries.forEach(e => {
      const prog = (programs && programs[e.d.id]) || (wk.programs && wk.programs[e.d.id]) || (rng() < 0.4 ? 'long' : rng() < 0.5 ? 'quali' : 'setup');
      const runs = prog === 'long' ? [[rng() < 0.6 ? 'M' : 'H', 0.45 + rng() * 0.2], ['S', 0.12 + rng() * 0.06]] : prog === 'quali' ? [['S', 0.12 + rng() * 0.06], ['S', 0.12 + rng() * 0.06]] : [['M', 0.22 + rng() * 0.12], ['S', 0.12 + rng() * 0.08]];
      runs.forEach(([c, w]) => { const arr = S[e.d.id] && S[e.d.id][c]; if (!arr) return; const has0 = arr.indexOf(0); if (has0 >= 0 && (session < 3 || c !== 'S' || arr.filter(x => x === 0).length > 3)) { arr.splice(has0, 1); arr.push(+w.toFixed(2)); } else { let i = -1; arr.forEach((x, j) => { if (x > 0 && (i < 0 || x < arr[i])) i = j; }); if (i >= 0) arr[i] = +Math.min(0.85, arr[i] + w * 0.6).toFixed(2); } });
      const back = e13Ret(y, session); if (back) e13DropWorn(e.d.id, back);
    });
    const back = e13Ret(y, session); if (back && G0.player) news(G0, `🛞 FP${session}: each driver hands ${back} used set${back > 1 ? 's' : ''} back to the tyre supplier.`);
  } catch (e) { }
  return rows;
}; })(runPractice);
// the race start: from 2010 to 2021 the top ten start on the tyres of their best qualifying time (Q3 to 2013, Q2 from 2014)
hxChain('raceInit', race => {
  try {
    if (!e13on('e13Tyres') || typeof WK === 'undefined' || !WK || !WK.sets || race.sprint || !race.e2 || !race.e2.std) return;
    const y = race.G.year, rule = y >= 2010 && y <= 2021 && race.wet < 0.2;
    const rng = e9Mulberry(e9SeedOf(race.G, 'e13start'));
    race.cars.forEach(c => {
      const S = WK.sets[c.d.id]; if (!S || 'IW'.includes(c.tyre)) return;
      if (rule && c.grid <= 10) {
        const q = y >= 2019 && race.track.wear > 0.45 && rng() < 0.3 ? 'M' : 'S'; // a few teams get through Q2 on mediums from 2019
        returnSet(c.d.id, c.tyre, c.wear || 0); // the set taken at the start goes back; the qualifying set goes on
        if (c.tyre !== q) { c.tyre = q; c.used = new Set([q]); if (c.stints && c.stints[0]) c.stints[0].tyre = q; }
        const arr = S[q] || []; let i = -1; arr.forEach((w, j) => { if (w > 0 && (i < 0 || w < arr[i])) i = j; }); c.wear = i >= 0 ? arr.splice(i, 1)[0] : 0.12;
        c.e13qt = 1;
      }
    });
    if (rule && race.G === G) race.msg(`🛞 The top ten start on the used tyres of their ${y <= 2013 ? 'Q3' : 'Q2'} time`, false);
  } catch (e) { }
});
// strategy that knows the sets: a compound with a new set left is preferred when it lasts nearly as well
Race.prototype.slick = (function (prev) { return function (c, lapsLeft, forceNew) {
  const s = prev.apply(this, arguments);
  try {
    if (!s || !e13on('e13Tyres') || typeof WK === 'undefined' || !WK || !WK.sets || !WK.sets[c.d.id] || this.G !== G) return s;
    const L = typeof setsLeft === 'function' ? setsLeft(c.d.id, s) : null; if (!L || L.fresh > 0) return s;
    const rate = t => TYRES[t].wear * (0.5 + this.track.wear) * (1.35 - c.d.tyre / 150);
    const alt = ['S', 'M', 'H'].filter(t => t !== s && setsLeft(c.d.id, t).fresh > 0 && lapsLeft * rate(t) < 0.85 && !(this.rules.twoCompound && !this.anyWetUsed(c) && c.used.size < 2 && forceNew && c.used.has(t)));
    return alt[0] || s;
  } catch (e) { return s; }
}; })(Race.prototype.slick);
// ---------------- crossover calls in changing weather ----------------
function e13WetPath(race, H, see) { // wetness on each of the next H laps, from the radar's view of the weather plan
  const lt = Math.max(60, race.track.base || 90), out = []; let w = race.wet, tgt = race.wetTarget || 0;
  const P = (race.plan || []).filter(p => p.lap > race.leaderLap && p.lap <= race.leaderLap + see);
  for (let k = 1; k <= H; k++) {
    P.forEach(p => { if (p.lap === race.leaderLap + k) tgt = p.target; });
    const up = 0.0022 * 1.6 * lt, dn = 0.0022 * 0.6 * lt; w = w < tgt ? Math.min(tgt, w + up) : Math.max(tgt, w - dn); out.push(w);
  }
  return out;
}
function e13CompLT(comp, w, line) { // the lap model's compound and weather terms (engine.js), with the dry line for slicks
  if (comp === 'I') return 2.6 + Math.max(0, w - 0.7) * 14 + Math.max(0, 0.22 - w) * 16 + (line || 0) * Math.max(0, 0.35 - w) * 6;
  if (comp === 'W') return 5.0 + Math.max(0, 0.6 - w) * 16;
  return (TYRES[comp] ? TYRES[comp].off : 0) + w * (1 - 0.35 * (line || 0)) * 26;
}
function e13Cross(race, c) {
  const left = race.laps - c.laps; if (left < 2) return null;
  const r = typeof e10StratR === 'function' ? e10StratR(race.G, c.t) : 75, see = r >= 85 ? 6 : r >= 70 ? 4 : 3, H = Math.min(left, 8);
  const path = e13WetPath(race, H, see), line = race.e4 ? race.e4.line || 0 : 0, loss = typeof e10PitLoss === 'function' ? e10PitLoss(race) : 23;
  const slick = 'SMH'.includes(c.tyre) ? c.tyre : (race.slick(c, left) || 'M');
  const cost = (seq) => seq.reduce((a, comp, k) => a + e13CompLT(comp, path[k], line), 0);
  const stay = cost(path.map(() => c.tyre));
  let best = { box: false, comp: c.tyre, T: stay, why: 'stay' };
  ['I', 'W', slick].forEach(X => {
    if (X === c.tyre || ('SMH'.includes(X) && 'SMH'.includes(c.tyre))) return;
    for (let k = 0; k <= 2; k++) { const seq = path.map((_, j) => j < k ? c.tyre : X), T = cost(seq) + loss * (race.sc ? 0.55 : race.vsc ? 0.65 : 1); if (T < best.T - (k === 0 ? 0 : 0.01)) best = { box: k === 0, comp: X, T, k }; }
  });
  const gain = stay - best.T, noise = (90 - r) * 0.03; // a weaker strategist needs a clearer case
  return { box: best.box && gain > 0.8 + noise, comp: best.comp, gain, wait: !best.box && best.comp !== c.tyre ? best.k : 0, path, see };
}
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!e13on('e13Cross') || !this.weatherOn || (c.player && c.auto === false) || !this.e2 || !this.e2.std || c.laps < 1) return comp;
    const rainNear = (this.plan || []).some(p => p.lap > this.leaderLap && p.lap <= this.leaderLap + 6);
    if (this.wet < 0.04 && !rainNear && !'IW'.includes(c.tyre)) return comp;
    if (c.e13xl === c.laps && c.e13xd) { const D = c.e13xd; return D.box ? D.comp : (comp && ('IW'.includes(comp) || ('IW'.includes(c.tyre) && 'SMH'.includes(comp)) || ('SMH'.includes(c.tyre) && 'SMH'.includes(comp) && this.wet > 0.15)) ? null : comp); }
    const D = e13Cross(this, c); c.e13xl = c.laps; c.e13xd = D; if (!D) return comp;
    if (D.box && D.comp !== c.tyre) { if (typeof e12Log === 'function') e12Log(this, c, `crossover: ${TYRES[D.comp].name}s now — worth ${D.gain.toFixed(1)}s over the next ${D.path.length} laps (radar ${D.see} laps ahead)`); return D.comp; }
    // the simulation says wait: hold a weather stop the thresholds asked for
    if (comp && ('IW'.includes(comp) || ('IW'.includes(c.tyre) && 'SMH'.includes(comp)))) { if (typeof e12Log === 'function' && c.e13xh !== this.leaderLap) { c.e13xh = this.leaderLap; e12Log(this, c, `stays on ${TYRES[c.tyre].name}s: the crossover isn't there yet`); } return null; }
    if (comp && 'SMH'.includes(c.tyre) && 'SMH'.includes(comp) && this.wet > 0.15) return null; // no new slicks just before inters
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);

// ---------------- track temperature during the race ----------------
hxChain('raceInit', race => { try { if (race.e3) { race.e13t0 = race.e3.tT; race.e13air0 = race.e3.air; } } catch (e) { } });
hxChain('onLap', race => {
  try {
    if (!e13on('e13RTemp') || !race.e3 || race.e13t0 == null || !race.started) return;
    const E = race.e3, h = race.t / 3600, night = typeof E3_NIGHT !== 'undefined' && E3_NIGHT.has(race.track.id);
    const F = (typeof WK !== 'undefined' && WK && WK.track === race.track && WK.e11f) || [], hr = 53 + h;
    const cloud = F.reduce((m, f) => hr > f.from - 0.75 && hr < f.to + 0.5 ? Math.max(m, 0.6 + 0.4 * Math.min(1, f.k || 0)) : m, 0);
    const di = night ? -Math.min(6, 3.2 * h) : -2.0 * h; // after the start the track cools: slowly in the afternoon, faster after sunset
    const tgt = race.e13t0 + di - 7 * cloud - 12 * race.wet;
    E.tgt = clamp(tgt, (E.air || 15) - 2, (E.air || 25) + 30);
    E.air = (race.e13air0 != null ? race.e13air0 : E.air) + di * 0.5 - 2 * cloud;
    race.e13tt = E.tgt;
  } catch (e) { }
});

// ---------------- aero correlation and copying ----------------
function e13Corr(G0, tid) { // wind-tunnel correlation: the chance a new part works as the tunnel promised
  const t = G0.teams[tid]; if (!t) return 0.75;
  const base = 0.62 + e7R(tid + ':corr:' + G0.year) * 0.22 + ((t.dev || 1) - 1) * 0.1;
  const fac = tid === G0.player && typeof facLevel === 'function' ? (facLevel(G0, 'tunnel') - 1) * 0.02 : 0;
  const bought = (G0.e13cor && G0.e13cor.y === G0.year && G0.e13cor[tid]) || 0;
  return clamp(base + fac + bought, 0.5, 0.95);
}
// your parts: the correlation rating replaces the flat 75% chance
applyRaceResult = (function (prev) { return function (G0, race) {
  const n0 = (G0.e4up || []).length, pend = (G0.projects || []).filter(p => p.e13 || p.e13cp); const out = prev.apply(this, arguments);
  try {
    if (!e13on('e13Corr')) return out;
    const k = e13Corr(G0, G0.player);
    (G0.e4up || []).slice(n0).forEach((U, i) => { const r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':corr:' + G0.year + ':' + G0.round + ':' + i)); const ok = r() < k; U.gt = ok ? U.g * (0.85 + r() * 0.25) : U.g * (-0.6 + r() * 1.0); U.e13 = ok ? 1 : 0;
      if (ok && U.key === 'aero' && U.g >= 0.5) (G0.e13copy = G0.e13copy || []).push({ from: G0.player, g: U.g, at: G0.round + 3 + Math.floor(r() * 3), y: G0.year }); });
    // finished projects of 4.4: correlation programme and copying the leader
    pend.filter(p => !(G0.projects || []).includes(p)).forEach(p => {
      if (p.e13) { const C = G0.e13cor && G0.e13cor.y === G0.year ? G0.e13cor : (G0.e13cor = { y: G0.year }); C[G0.player] = (C[G0.player] || 0) + 0.08; news(G0, `🌬️ Wind-tunnel correlation programme complete: new parts are more likely to work (${Math.round(e13Corr(G0, G0.player) * 100)}%).`); }
      if (p.e13cp) { const me = G0.teams[G0.player], r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':copy:' + G0.year + ':' + G0.round)), ok = r() < e13Corr(G0, G0.player), gap = Math.max(0, p.e13cp.aero - me.aero), g = ok ? Math.min(1.5, gap * (0.35 + r() * 0.2)) : -gap * 0.05; me.aero = clamp(me.aero + g, 40, 99); news(G0, ok ? `📐 Your version of ${p.e13cp.name}'s aero concept works: +${g.toFixed(2)} aero.` : `📐 Your copy of ${p.e13cp.name}'s concept didn't correlate with the tunnel (${g.toFixed(2)}).`); }
    });
    // rivals copy a package that works, a few races later
    (G0.e13copy || []).filter(x => x.y === G0.year && x.at <= G0.round && !x.done).forEach(x => {
      x.done = 1; const src = G0.teams[x.from]; if (!src) return; let n = 0;
      Object.values(G0.teams).forEach(t => { if (t.id === x.from || t.id === G0.player || t.aero >= src.aero || src.aero - t.aero > 10) return; const r = e7R(t.id + ':cp:' + G0.year + ':' + x.at); if (r > 0.55) return; const g = Math.min(src.aero - t.aero, x.g) * (0.25 + r * 0.4); t.aero = clamp(t.aero + g, 40, 99); n++; });
      if (n) news(G0, `👀 ${n} rival team${n > 1 ? 's have' : ' has'} copied ${src.name}'s aero package.`);
    });
    if (G0.e13copy) G0.e13copy = G0.e13copy.filter(x => x.y === G0.year && !x.done);
  } catch (e) { }
  return out;
}; })(applyRaceResult);
// the aero efficiency packages of 4.3 correlate too (for every team)
if (typeof e12AeroApply === 'function') { const _e13aa = e12AeroApply; e12AeroApply = function (G0, tid, k) {
  if (!e13on('e13Corr') || !E12_AERO[k]) return _e13aa.apply(this, arguments);
  const r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':aecorr:' + tid + ':' + G0.year + ':' + G0.round))(), ok = r < e13Corr(G0, tid), f = ok ? 1 : 0.25 + r * 0.3, p = E12_AERO[k], save = { kL: p.kL, kD: p.kD };
  p.kL = 1 + (save.kL - 1) * f; p.kD = 1 + (save.kD - 1) * f;
  try { _e13aa.apply(this, arguments); } finally { p.kL = save.kL; p.kD = save.kD; }
  if (!ok && (tid === G0.player || e7R(tid + ':ann') < 0.5)) news(G0, `📉 ${tid === G0.player ? 'Your' : (G0.teams[tid] ? G0.teams[tid].name + "'s" : 'A')} ${p.name.toLowerCase()} delivers only ${Math.round(f * 100)}% of what the wind tunnel promised.`);
  else if (ok && tid !== G0.player && G0.teams[tid] && G0.teams[G0.player]) (G0.e13copy = G0.e13copy || []).push({ from: tid, g: 0.4, at: G0.round + 3, y: G0.year });
}; }
A.e13corr = () => { const me = G.teams[G.player]; if (G.projects.length >= 3 || me.money < 4 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 4; me.spent += 4; G.projects.push({ area: 'aero', size: 'minor', left: 4, e13: 1 }); toast('Correlation programme started'); autosave(); render(); };
A.e13copy = () => { const me = G.teams[G.player], L = Object.values(G.teams).filter(t => t.id !== G.player).sort((a, b) => b.aero - a.aero)[0]; if (!L || L.aero <= me.aero || G.projects.length >= 3 || me.money < 2.5 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 2.5; me.spent += 2.5; G.projects.push({ area: 'aero', size: 'minor', left: 3, e13cp: { id: L.id, name: L.name, aero: L.aero } }); toast(`Copying ${L.name}'s concept`); autosave(); render(); };
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e13on('e13Corr')) return h;
  const me = G.teams[G.player], L = Object.values(G.teams).filter(t => t.id !== G.player).sort((a, b) => b.aero - a.aero)[0], busy = G.projects.length >= 3 || G.round >= G.cal.length, run = G.projects.filter(p => p.e13 || p.e13cp);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Wind tunnel correlation</h3><div class="small mut">${Math.round(e13Corr(G, G.player) * 100)}% of new parts work as the tunnel promised; the rest deliver less, or nothing. Rivals copy a part that works after 3–5 races.</div>
    <div class="row" style="margin-top:8px"><button class="sm" data-a="e13corr" ${busy || me.money < 4 ? 'disabled' : ''}>Correlation programme $4M · 4r</button>${L && L.aero > me.aero ? `<button class="sm" data-a="e13copy" ${busy || me.money < 2.5 ? 'disabled' : ''}>Copy ${esc(L.name)}'s concept $2.5M · 3r</button>` : ''}</div>${run.length ? `<div class="small mut" style="margin-top:4px">In progress: ${run.map(p => p.e13 ? `correlation (${p.left}r)` : `copy of ${esc(p.e13cp.name)} (${p.left}r)`).join(', ')}</div>` : ''}</div></div>`);
}; })(hqCar);

// ---------------- qualifying pace per season ----------------
const E13_QP = {"1950":0.9914,"1951":0.998,"1952":1.0042,"1953":0.999,"1954":0.9965,"1955":1.0027,"1956":1.0033,"1957":1.0034,"1958":0.993,"1959":1.0048,"1960":0.9958,"1961":0.9986,"1962":1.0042,"1963":1.0044,"1964":1.001,"1965":0.9992,"1966":0.9992,"1967":1.004,"1968":1.0009,"1969":1.006,"1971":1.0114,"1972":1.0154,"1973":1.0006,"1974":1.0041,"1976":1.0012,"1977":1.0053,"1978":1.0022,"1979":0.9963,"1980":1.0034,"1981":1.0042,"1982":1.0013,"1983":1.0082,"1984":1.0174,"1985":1.0088,"1986":1.0145,"1987":1.0119,"1988":1.0126,"1989":1.001,"1990":1.004,"1991":1.004,"1992":1.0061,"1993":1.0124,"1994":1.0038,"1995":1.0033,"1996":1.0032,"1997":1.0031,"1998":1.0018,"1999":0.9978,"2000":1.0021,"2001":1.0032,"2002":1.0041,"2003":0.9863,"2004":0.9912,"2005":0.9918,"2006":0.9893,"2007":0.9855,"2008":0.9923,"2009":0.9863,"2010":1.0012,"2011":0.9994,"2012":0.9976,"2013":0.9986,"2014":1.0014,"2015":1.0019,"2016":1.0037,"2018":1.0053,"2019":1.0048,"2020":1.0056,"2021":1.0042,"2022":0.9972,"2023":1.003,"2025":0.996}; // year → multiplier on qualifying lap times (simulated vs real pole times)
const E13_QT = {"1951#alfa-romeo":1.0023,"1951#ferrari":0.9946,"1952#maserati":1.0081,"1952#ferrari":0.9991,"1953#maserati":1.0021,"1953#ferrari":0.999,"1954#mercedes":0.9964,"1954#lancia":0.9925,"1954#maserati":0.9925,"1954#ferrari":1.0059,"1955#mercedes":1.0013,"1955#lancia":0.9912,"1955#maserati":1.0088,"1955#ferrari":0.9912,"1956#maserati":1.0055,"1956#ferrari":0.9977,"1958#maserati":0.9934,"1958#ferrari":1.0012,"1959#brm":0.9925,"1959#cooper":1.0027,"1959#ferrari":0.99,"1960#lotus":0.9933,"1960#cooper":1.0031,"1961#lotus":1.0032,"1961#cooper":0.9925,"1962#lola":0.993,"1962#lotus":0.9978,"1962#cooper":1.01,"1962#porsche":0.993,"1963#lotus":1.002,"1963#brm":0.9904,"1963#ferrari":0.9934,"1964#brabham":0.9904,"1964#lotus":1.0019,"1964#brm":1.0031,"1964#ferrari":0.9969,"1965#brabham":1.0066,"1965#lotus":1.0009,"1965#honda":1.0066,"1965#brm":0.9934,"1966#brabham":1.0015,"1966#lotus":0.99,"1966#brm":1.007,"1966#cooper":1.0052,"1966#ferrari":0.9948,"1967#brabham":1.0057,"1967#lotus":0.9956,"1967#brm":1.0062,"1968#brabham":0.9912,"1968#lotus":1.0032,"1968#honda":0.9941,"1968#mclaren":1.0059,"1968#matra":1.0059,"1968#ferrari":0.9937,"1969#brabham":0.9936,"1969#matra":1.0047,"1970#brabham":0.9944,"1970#lotus":1.0015,"1970#march":1.0036,"1970#tyrrell":0.9944,"1970#ferrari":0.9974,"1971#brm":0.9938,"1971#matra":0.9938,"1971#tyrrell":1.0029,"1971#ferrari":0.995,"1972#brabham":0.9941,"1972#lotus":1.007,"1972#mclaren":0.9941,"1972#matra":0.9941,"1972#tyrrell":0.9971,"1972#ferrari":0.99,"1973#brabham":1.0078,"1973#lotus":0.9994,"1973#mclaren":0.9949,"1973#brm":0.9949,"1973#tyrrell":1.0014,"1974#hesketh":1.0078,"1974#brabham":0.9949,"1974#lotus":0.9949,"1974#tyrrell":0.9949,"1974#ferrari":1.0005,"1975#hesketh":1.01,"1975#brabham":1.0028,"1975#march":0.9947,"1975#mclaren":1.0081,"1975#shadow":0.9901,"1975#ferrari":0.9978,"1976#lotus":0.9951,"1976#march":0.9951,"1976#ligier":0.9951,"1976#tyrrell":1.007,"1976#ferrari":0.9986,"1977#brabham":1.0026,"1977#lotus":0.9992,"1977#ferrari":0.9974,"1977#wolf":0.9953,"1977#mclaren":1.0015,"1978#tyrrell":1.0049,"1978#brabham":0.9974,"1978#lotus":0.999,"1978#ferrari":0.9974,"1978#wolf":1.0049,"1978#mclaren":1.0075,"1979#renault":0.9919,"1979#williams":1.0035,"1979#ferrari":1.0033,"1980#brabham":1.007,"1980#alfa-romeo":0.9947,"1980#renault":0.9974,"1980#williams":0.9981,"1980#ligier":0.9953,"1981#arrows":0.9949,"1981#brabham":1.0029,"1981#renault":0.9979,"1981#ligier":1.0027,"1981#williams":0.9973,"1982#lotus":1.0075,"1982#mclaren":1.0049,"1982#renault":0.9963,"1982#williams":1.0059,"1982#ferrari":0.9982,"1983#brabham":1.0054,"1983#lotus":0.9949,"1983#renault":1.0044,"1983#williams":0.9949,"1983#ferrari":0.9931,"1984#brabham":0.9994,"1984#lotus":0.9974,"1984#mclaren":1.0014,"1984#renault":1.0027,"1984#williams":1.0049,"1984#ferrari":0.9951,"1985#brabham":0.9951,"1985#lotus":0.9985,"1985#mclaren":1.0075,"1985#williams":0.9907,"1985#toleman":0.9951,"1986#lotus":0.9964,"1986#benetton":0.9925,"1986#mclaren":1.0053,"1986#williams":1.0021,"1987#lotus":1.007,"1987#williams":0.9978,"1988#lotus":1.01,"1988#mclaren":0.9971,"1988#ferrari":1.0045,"1989#ferrari":1.01,"1989#mclaren":0.9965,"1990#benetton":1.0049,"1990#mclaren":0.9953,"1990#williams":1.0045,"1990#leyton-house":1.0049,"1990#tyrrell":1.0049,"1990#ferrari":1.0025,"1991#benetton":1.0094,"1991#mclaren":0.9963,"1991#williams":0.999,"1991#ferrari":1.0094,"1992#mclaren":0.9951,"1993#benetton":1.01,"1993#mclaren":1.007,"1993#williams":0.9915,"1994#benetton":0.9979,"1994#mclaren":1.0075,"1994#williams":0.999,"1994#ferrari":1.0014,"1995#benetton":1.0029,"1995#mclaren":1.0047,"1995#williams":0.997,"1995#ferrari":1.0026,"1996#benetton":1.0049,"1996#williams":0.999,"1996#ferrari":1.0011,"1997#benetton":0.9928,"1997#williams":0.9958,"1997#ferrari":1.0068,"1998#stewart":1.0049,"1998#benetton":0.9951,"1998#mclaren":0.9953,"1998#williams":1.0049,"1998#ferrari":1.0057,"1999#mclaren":0.9914,"1999#jordan":1.01,"1999#ferrari":1.0014,"2000#mclaren":0.9992,"2000#williams":1.0091,"2000#ferrari":0.9988,"2001#mclaren":1.0053,"2001#williams":0.9942,"2001#jordan":1.0047,"2001#ferrari":0.9983,"2001#sauber":1.0047,"2002#mclaren":1.01,"2002#williams":0.9939,"2003#mclaren":1.0062,"2003#renault":0.9925,"2003#williams":1.0021,"2003#ferrari":0.995,"2004#mclaren":0.9955,"2004#williams":1.0025,"2005#mclaren":0.9983,"2005#bar":0.9957,"2005#renault":1.0029,"2005#toyota":0.9932,"2006#bmw-sauber":1.0045,"2006#honda":0.9955,"2006#renault":1.0007,"2006#williams":1.0045,"2006#toyota":1.0045,"2006#ferrari":0.9971,"2007#bmw-sauber":1.01,"2007#mclaren":0.9975,"2007#ferrari":0.9994,"2008#bmw-sauber":1.0025,"2008#mclaren":0.9964,"2008#toro-rosso":0.9955,"2008#renault":1.01,"2009#red-bull":0.9989,"2009#force-india":0.9953,"2009#brawn":1.0009,"2009#mclaren":0.9942,"2009#williams":1.0073,"2009#ferrari":1.0073,"2010#red-bull":0.995,"2010#mclaren":1.0042,"2010#williams":0.9957,"2010#ferrari":1.0079,"2011#red-bull":0.9982,"2011#mclaren":1.0067,"2011#ferrari":1.0043,"2012#lotus-f1":1.0042,"2012#red-bull":0.9976,"2012#mercedes":0.9958,"2012#williams":0.9958,"2012#ferrari":1.0051,"2013#lotus-f1":1.0043,"2013#red-bull":0.9989,"2013#force-india":1.0043,"2013#mercedes":0.9951,"2013#ferrari":1.01,"2014#red-bull":1.0043,"2014#force-india":1.0043,"2014#mercedes":0.9993,"2015#red-bull":1.0043,"2015#mercedes":0.9982,"2015#williams":1.0043,"2015#ferrari":1.0056,"2016#red-bull":0.996,"2016#force-india":1.004,"2017#red-bull":1.0066,"2017#force-india":1.0042,"2017#ferrari":0.9976,"2018#red-bull":1.0078,"2018#mercedes":0.9974,"2018#ferrari":0.9967,"2019#red-bull":1.003,"2019#mercedes":1.0022,"2019#ferrari":0.9929,"2020#red-bull":1.0044,"2020#racing-point":0.9953,"2021#red-bull":1.0005,"2021#mercedes":1.0011,"2021#mclaren":0.9961,"2021#ferrari":0.9938,"2022#red-bull":1.0017,"2022#mercedes":1.0073,"2022#haas":0.9961,"2022#mclaren":1.0039,"2022#ferrari":0.9944,"2023#red-bull":1.002,"2023#mercedes":0.9961,"2023#mclaren":1.0039,"2023#ferrari":0.9919,"2024#red-bull":1.0022,"2024#mercedes":0.9949,"2024#mclaren":1.0017,"2024#ferrari":0.9912,"2025#red-bull":1.0006,"2025#mclaren":0.9991,"2025#ferrari":1.0023}; // "year#team" → qualifying-only multiplier (share of the poles)
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && o.quali && G0 && e13on('e13QP')) { const a = E13_QP[G0.year]; if (a) lt *= a; const b = c && c.t ? E13_QT[G0.year + '#' + c.t.id] : null; if (b) lt *= b; } } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- engineer explanations for your car ----------------
function e13EngLog(race, c, s, radioToo) { const L = race.e13eng || (race.e13eng = []); L.unshift({ lap: race.leaderLap, code: c.d.code, s }); if (L.length > 40) L.pop(); if (radioToo && typeof radio === 'function' && race.radio) radio(race, c, s); }
hxChain('onLap', race => {
  if (!e13on('e13Eng') || !race.started || race.G !== G || !G.player || race.done) return;
  e13Quiet(() => {
    try {
      const ord = race._ord || race.order().filter(x => !x.out && !x.finished), loss = typeof e10PitLoss === 'function' ? e10PitLoss(race) : 23;
      race.cars.filter(c => c.player && !c.out && !c.finished).forEach(c => {
        const X = c.e13e || (c.e13e = { last: '', lap: -9 }), left = race.laps - c.laps, i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
        if (c.laps === X.lap) return; X.lap = c.laps;
        const gA = a && typeof e2Gap === 'function' ? e2Gap(race, a, c) : 99, gB = b && typeof e2Gap === 'function' ? e2Gap(race, c, b) : 99;
        // where a stop now would put us: count the cars within the pit loss behind
        let drop = 0; for (let k = i + 1; k < ord.length; k++) { const g = e2Gap(race, c, ord[k]); if (g < loss) drop++; else break; }
        const P = c.e11 && c.e11.plans && c.e11.plans[0], ch = c.e11 && c.e11.choice && c.e11.plans ? c.e11.plans.find(p => p.k === c.e11.choice) : null, plan = ch || P;
        const nx = plan && plan.at ? plan.at.find(l => l >= c.laps) : null;
        let key = '', msg = '';
        const W = race.weatherOn ? e13Cross(race, c) : null;
        if (W && W.box && W.comp !== c.tyre) { key = 'x' + W.comp; msg = `Box for ${TYRES[W.comp].name}s: the radar says ${W.gain.toFixed(1)}s better over the next ${W.path.length} laps.`; }
        else if (W && W.wait && W.comp !== c.tyre) { key = 'w' + W.comp; msg = `Stay out: ${TYRES[W.comp].name}s will be quicker in about ${W.wait} lap${W.wait > 1 ? 's' : ''}, not yet.`; }
        else if (race.sc || race.vsc) { key = 'sc' + race.leaderLap; const D = typeof e10Decide === 'function' ? e10Decide(race, c) : null; msg = D ? (D.diff > 0.8 ? `${race.sc ? 'Safety Car' : 'VSC'}: box, it's worth ${D.diff.toFixed(1)}s — the stop costs about ${(loss * (race.sc ? 0.55 : 0.65)).toFixed(0)}s instead of ${loss.toFixed(0)}s.` : `${race.sc ? 'Safety Car' : 'VSC'}: stay out, a stop would cost ${Math.max(0, -D.diff).toFixed(1)}s with these tyres.`) : ''; }
        else if (b && gB < 1.6 && b.wear > c.wear - 0.05 && c.wear > (c.planStop || 0.6) - 0.2 && left > 8) { key = 'uc' + b.d.code; msg = `${b.d.code} is ${gB.toFixed(1)}s behind and could try the undercut — we'd cover if he boxes.`; }
        else if (nx != null && nx - c.laps <= 2 && nx >= c.laps) { key = 'win' + nx; msg = `Pit window opens: Plan ${plan.k} boxes on lap ${nx}. Tyres at ${Math.round(c.wear * 100)}%; we'd rejoin ${drop ? `behind ${drop} car${drop > 1 ? 's' : ''}` : 'in clear air'}.`; }
        else if (c.wear > 0.68 && left > 3) { key = 'cliff'; msg = `Tyres at ${Math.round(c.wear * 100)}% — the drop-off starts around 70%. ${nx ? `Plan says lap ${nx}.` : 'Box soon.'}`; }
        else if (c.laps % 12 === 0 && plan) { key = 'sum' + c.laps; msg = `Plan ${plan.k}: ${typeof e11PlanTxt === 'function' ? e11PlanTxt(plan) : plan.stops + ' stops'}. Gap ahead ${gA > 0 && gA < 60 ? gA.toFixed(1) + 's' : '—'}, behind ${gB > 0 && gB < 60 ? gB.toFixed(1) + 's' : '—'}; tyres ${Math.round(c.wear * 100)}%.`; }
        if (msg && key !== X.last) { X.last = key; e13EngLog(race, c, msg, !key.startsWith('sum')); }
      });
    } catch (e) { }
  });
});
if (typeof dkOrderTable === 'function') dkOrderTable = (function (prev) { return function (kind, S, ord) {
  const html = prev.apply(this, arguments);
  try {
    if (kind !== 'race' || typeof DK === 'undefined' || DK.tab !== 'pred' || !e13on('e13Eng') || !RACE || !RACE.e13eng || !RACE.e13eng.length) return html;
    return html + `<div class="dk-h" style="margin-top:8px"><b>YOUR ENGINEER</b> <span class="dk-mut">why each call for your cars</span></div><div class="small" style="max-height:200px;overflow:auto">${RACE.e13eng.slice(0, 20).map(x => `<div>L${x.lap} · <b>${esc(x.code)}</b> ${esc(x.s)}</div>`).join('')}</div>`;
  } catch (e) { return html; }
}; })(dkOrderTable);

// ---------------- International Court of Appeal ----------------
// Under the International Sporting Code, drive-through, stop-go and time penalties can't be appealed; disqualifications can
const E13_ICA_P = { fuel: 0.12, plank: 0.08, weight: 0.1, other: 0.15 };
const e13DsqWhy = s => /fuel/i.test(s) ? 'fuel' : /plank/i.test(s) ? 'plank' : /weight/i.test(s) ? 'weight' : 'other';
A.e13ica = el => {
  const R = RACE, id = el.dataset.d; if (!R || !R.result) return; const row = R.result.find(x => x.id === id), c = row && row.c; if (!c || !/Disqualified/i.test(c.out || '')) return;
  G.e13ica = G.e13ica || []; if (G.e13ica.some(x => x.y === G.year && x.r === G.round - 1 && x.id === id)) return toast('Already appealed');
  const me = G.teams[G.player]; if (!me || me.money < 0.5) return toast('Not enough money for the legal costs');
  me.money -= 0.5;
  const fin = R.result.filter(x => x.time != null).map(x => ({ id: x.id, time: x.time, laps: x.laps }));
  const t = c.finishT || (row.time != null ? row.time : null), laps = c.laps;
  const rng = e9Mulberry(e9HashU((R.e9seed || 1) + ':ica:' + id)), wait = 2 + Math.floor(rng() * 3);
  G.e13ica.push({ y: G.year, r: G.round - 1, id, why: e13DsqWhy(c.out), t, laps, fin, decide: G.round + wait, seed: R.e9seed || 1, track: R.track.short });
  news(G, `⚖️ ${me.name} lodges an appeal with the FIA International Court of Appeal against ${c.d.name}'s disqualification at ${R.track.short}. A hearing is expected in about ${wait} races.`);
  toast('Appeal lodged'); autosave(); render();
};
function e13IcaResolve(G0) {
  (G0.e13ica || []).filter(x => !x.done && x.y === G0.year && G0.round >= x.decide).forEach(x => {
    x.done = 1; const d = G0.drivers[x.id]; if (!d) return;
    const r = e9Mulberry(e9HashU(x.seed + ':icaD:' + x.id))(), win = r < (E13_ICA_P[x.why] || 0.1);
    if (!win || x.t == null) { news(G0, `⚖️ International Court of Appeal: the appeal against ${d.name}'s disqualification at ${x.track} is dismissed. The result stands.`); return; }
    const before = x.fin.map(f => f.id), all = x.fin.concat([{ id: x.id, time: x.t, laps: x.laps }]).sort((a, b) => (b.laps - a.laps) || (a.time - b.time)), after = all.map(f => f.id);
    const P = (G0.rules && G0.rules.points) || POINTS, pts = (arr, id) => { const i = arr.indexOf(id); return i >= 0 && i < P.length ? P[i] : 0; };
    new Set(before.concat(after)).forEach(id => { const dp = pts(after, id) - pts(before, id); if (!dp) return; const dd = G0.drivers[id]; if (dd) { dd.pts = (dd.pts || 0) + dp; const t = G0.teams[dd.team]; if (t) t.pts = (t.pts || 0) + dp; } });
    news(G0, `⚖️ International Court of Appeal upholds the appeal: ${d.name} is reinstated in P${after.indexOf(x.id) + 1} at ${x.track}. The championship points have been corrected.`);
  });
}
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e13on('e13ICA') || !race || race.sprint) return out;
    e13IcaResolve(G0);
    // rival teams appeal now and then
    const dq = (race.result || []).filter(r => r.c && !r.c.player && /Disqualified/i.test(r.c.out || '')); if (dq.length && e7R(G0.year + ':' + G0.round + ':ica') < 0.4) news(G0, `⚖️ ${dq[0].c.t.name} gives notice of appeal against ${dq[0].c.d.name}'s disqualification.`);
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof wkResults === 'function') wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e13on('e13ICA') || typeof RACE === 'undefined' || !RACE || !RACE.result || G.spectator) return h;
  const dq = RACE.result.filter(r => r.c && r.c.player && /Disqualified/i.test(r.c.out || '')), tp = RACE.result.some(r => r.c && r.c.player && r.c.penalty > 0);
  if (!dq.length && !tp) return h;
  const done = id => (G.e13ica || []).some(x => x.y === G.year && x.r === G.round - 1 && x.id === id);
  return `<div class="card" style="margin-bottom:10px"><b>🏛️ International Court of Appeal</b><div class="small mut">Disqualifications can be appealed (legal costs $0.5M; hearing in 2–4 races; most appeals are dismissed). Time and drive-through penalties can't be appealed under the International Sporting Code — only a right of review is possible.</div>${dq.map(r => `<div class="row" style="margin-top:6px"><span class="sp">${esc(r.c.d.name)}: ${esc(r.c.out)}</span>${done(r.id) ? '<span class="chip">Appeal lodged</span>' : `<button class="sm" data-a="e13ica" data-d="${r.id}">Appeal to the ICA</button>`}</div>`).join('')}</div>` + h;
}; })(wkResults);

// ---------------- highlights from skipped races ----------------
// "Sim to end": the background thread gets the replay buffer and the clips in progress too, so their highlights survive
const E13_RUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = e12Rewire(o.race); if (D.rp) { RACE.replay = D.rp.replay || []; RACE.pendingClips = D.rp.pc || []; } let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: RACE })), n }; })()";
if (typeof e12Skip === 'function') { const _e13sk = e12Skip; e12Skip = function (R) {
  if (!e13on('e13HL')) return _e13sk.apply(this, arguments);
  const w = e12Worker(); if (!w) return null;
  const data = { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: R })), rp: { replay: R.replay || [], pc: R.pendingClips || [] } };
  return w.ev(E13_RUN, data);
}; }
let E13_HL = []; // highlights of rounds simulated in the background (this session only: too big to save)
let E13_VIEW = null;
function e13Stub(H) { // a light race object, enough to draw a highlight clip
  const R = Object.create(Race.prototype);
  Object.assign(R, { G, track: H.track, L: H.L, laps: H.laps, started: true, done: true, wet: 0, sc: 0, vsc: 0, red: 0, chequered: true, rules: {}, log: [], events: [], radio: [], highlights: H.clips, elim: null });
  R.cars = H.cars.map((x, i) => ({ d: G.drivers[x.id] || { id: x.id, code: x.code || '???', name: x.code || '' }, t: G.teams[x.team] || { id: x.team, name: x.team, color: '#888' }, dist: 0, laps: 0, out: null, finished: false, pitT: 0, grid: i + 1, curLT: 90, tyre: 'M', wear: 0 }));
  return R;
}
A.e13hl = el => {
  const H = E13_HL[+el.dataset.r], clip = H && H.clips[+el.dataset.v]; if (!clip) return;
  E13_VIEW = { prev: typeof RACE !== 'undefined' ? RACE : null }; RACE = e13Stub(H);
  modal(`<div class="row"><h2 class="sp">🎬 R${H.round + 1} ${esc(H.short)} · ${esc(clip.label)}</h2><button class="sm" data-a="xpreplayclose">✕</button></div><div class="cvbox"><canvas id="cv"></canvas><div class="replaybadge" id="replaybadge"><span>⟲ REPLAY</span></div></div>`);
  sizeCanvas(); REPLAY = { clip, start: performance.now() }; const loop = () => { if (!REPLAY || !document.getElementById('cv')) { if (E13_VIEW) { RACE = E13_VIEW.prev; E13_VIEW = null; } return; } drawRace(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
};
if (A.xpreplayclose) { const _e13rc = A.xpreplayclose; A.xpreplayclose = function () { const r = _e13rc.apply(this, arguments); if (E13_VIEW) { RACE = E13_VIEW.prev; E13_VIEW = null; } return r; }; }

// ---------------- rest of the season in the background ----------------
const E13_SEASON = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; const HL = []; let k = 0; const of = finishRace; finishRace = function () { try { if (RACE && !RACE.sprint && D.hl) HL.push({ round: G.round, short: RACE.track.short, track: JSON.parse(JSON.stringify(RACE.track)), L: RACE.L, laps: RACE.laps, cars: RACE.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code })), clips: (RACE.highlights || []).slice(-6), win: RACE.result && RACE.result[0] ? RACE.result[0].c.d.name : '' }); } catch (e) { } return of.apply(this, arguments); }; try { while (k < D.n && G.round < G.cal.length) { calRunRace(); k++; } } finally { finishRace = of; } return { g: JSON.stringify(G), hl: HL, k }; })()";
let E13_BUSY = false;
A.e13season = el => {
  if (E13_BUSY) return; const n = el.dataset.v === 'all' ? G.cal.length - G.round : +el.dataset.v; if (!n || G.round >= G.cal.length) return;
  const w = e12Worker(); if (!w) return toast('Background threads are not available in this browser');
  E13_BUSY = true; const t0 = performance.now(), g0 = JSON.stringify(G);
  modal(`<h2>⏩ Simulating ${n} round${n > 1 ? 's' : ''} in the background…</h2><div class="small mut">Every weekend runs in full with the same seeds as on this page. The page stays responsive; the season continues when it's done.</div><div class="bar" style="margin-top:10px"><i id="e13bar" style="width:15%"></i></div>`);
  w.ev(E13_SEASON, { g: g0, n, hl: e13on('e13HL') }).then(res => {
    E13_BUSY = false; G = JSON.parse(res.g); WK = null; RACE = null; try { if (typeof hxEnsure === 'function') hxEnsure(G); } catch (e) { }
    if (res.hl && res.hl.length) { E13_HL = E13_HL.concat(res.hl).slice(-30); }
    news(G, `⏩ ${res.k} round${res.k > 1 ? 's' : ''} simulated in the background (${((performance.now() - t0) / 1000).toFixed(0)}s).`);
    closeModal(); VIEW = 'hq'; autosave(); render();
  }).catch(e => { E13_BUSY = false; closeModal(); toast('Background simulation failed: ' + String(e && e.message || e).slice(0, 80)); });
};
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || G.needTeam) return h;
  let card = '';
  try {
    const left = G.cal.length - G.round;
    if (e13on('e13Season') && left > 0 && typeof Worker === 'function') card += `<div class="card"><h3>⏩ Simulate ahead</h3><div class="small mut">Run whole weekends in a background thread (practice, qualifying and the race, with your auto-strategy). Same result as simulating them here.</div><div class="row" style="margin-top:8px">${left > 1 ? `<button class="sm" data-a="e13season" data-v="1">Next round</button>` : ''}${left > 3 ? `<button class="sm" data-a="e13season" data-v="3">Next 3 rounds</button>` : ''}<button class="sm" data-a="e13season" data-v="all">Rest of the season (${left})</button></div></div>`;
    if (e13on('e13HL') && E13_HL.length) card += `<div class="card"><h3>🎬 Highlights from simulated rounds</h3>${E13_HL.slice().reverse().slice(0, 8).map(H => { const ri = E13_HL.indexOf(H); return `<div class="small" style="margin-top:4px"><b>R${H.round + 1} ${esc(H.short)}</b>${H.win ? ` · ${esc(H.win)} won` : ''}</div>${H.clips.length ? H.clips.map((c, i) => `<div class="row news"><span class="sp">L${c.lap} · ${esc(c.label)}</span><button class="sm" data-a="e13hl" data-r="${ri}" data-v="${i}">▶ Watch</button></div>`).join('') : '<div class="small mut">No clips.</div>'}`; }).join('')}<div class="small mut" style="margin-top:4px">Kept for this session.</div></div>`;
  } catch (e) { }
  return card + h;
}; })(hqHome);
