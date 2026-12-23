// ===================== RACE ENGINE 4.1 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.1".
//  · Driver model: braking, corner entry, traction, tyre care, consistency and technical feedback as separate skills;
//    each circuit weighs them from the lap model, so drivers differ circuit by circuit.
//  · Strategy AI that plays races forward: at Safety Cars and in the pit window every team simulates the rest of the race
//    (dozens of seeded runs) for "stay out" and "box now" and picks the faster; the strategist's rating sets how clearly
//    it sees the answer.
//  · Height profiles for every circuit: circuits without a hand-made profile get a generated one (plausible, not traced),
//    and permanent circuits get a little camber in the corners.
//  · Component reliability: engine, gearbox, hydraulics, cooling and ERS wear from how they're used (pushing, heat,
//    dirty air, kerbs, bumps, gear changes, battery use); failures follow the stress and name the part.
//  · Track surface and weather grid: rain cells move around the lap; corners dry slower than straights; cars feel the
//    water where they are.
//  · Contact model: cars side by side keep their space; a squeeze or a misjudgement means real contact, with a front
//    wing, puncture or suspension as the damage.
//  · Driver feedback in practice: good feedback reaches the balance aim faster and makes the engineers' Auto aim right.
//  · Plank wear checks (1995+): after the race some cars are checked; hard kerb riding, bumps and compressions wear the
//    plank; too much wear is a disqualification.
//  · Speed budget 2: per-step caches for settings and the running order, idle-time catch-up and a "sim to finish" that
//    runs in slices so the page stays responsive.
//  · Calibration 2 + self-tune per circuit: calib.html compares simulated pole times with the real ones (every season
//    from 1950) and can tune lap time, overtaking and retirements per circuit.
//  · Marbles off the line: rubber builds up off the racing line during a race; running wide costs grip.
//  · Slow punctures and pressure warnings: a slow leak shows on the sensors; box now or nurse it.
//  · Rival staff market: rival teams have strategists and hire engineers; their calls and lap times change.
//  · Shared set-ups: a driver can copy the team-mate's set-up direction in practice.
//  · Strategy predictions on the pit wall: for your cars, the predicted finishing position for staying out or boxing now.

Object.assign(SIM_DEF, { e10Drv: true, e10Strat: true, e10Elev: true, e10Rel: true, e10Wx: true, e10Contact: true, e10Fb: true, e10Plank: true, e10Speed: true, e10Marb: true, e10Punct: true, e10Rival: true, e10Share: true, e10Pred: true });
SIM_UI.push(['Race engine 4.1', [
  ['e10Drv', 'Driver model (braking, entry, traction, tyre care, consistency, feedback)', 'bool'], ['e10Strat', 'Strategy AI that plays races forward', 'bool'],
  ['e10Elev', 'Height profiles for every circuit (generated where no data)', 'bool'], ['e10Rel', 'Component reliability', 'bool'], ['e10Wx', 'Track surface and weather grid', 'bool'],
  ['e10Contact', 'Contact model', 'bool'], ['e10Fb', 'Driver feedback in practice', 'bool'], ['e10Plank', 'Plank wear checks (1995+)', 'bool'], ['e10Speed', 'Speed budget 2', 'bool'],
  ['e10Marb', 'Marbles off the line', 'bool'], ['e10Punct', 'Slow punctures and pressure warnings', 'bool'], ['e10Rival', 'Rival staff market', 'bool'], ['e10Share', 'Shared set-ups', 'bool'], ['e10Pred', 'Strategy predictions on the pit wall', 'bool']]]);
const e10on = k => { try { return !!simC(k); } catch (e) { return false; } };
Object.assign(FIA_APPLIED, { 'C3.5.9': 'Plank (skid block) wear: a car whose plank is worn beyond the limit is disqualified.' });

// ---------------- speed budget 2 ----------------
let E10_SC = null; // settings cached for the length of one step
simC = (function (prev) { return function (k) { if (E10_SC) { const v = E10_SC[k]; if (v !== undefined) return v; const r = prev.apply(this, arguments); E10_SC[k] = r === undefined ? null : r; return r; } return prev.apply(this, arguments); }; })(simC);
Race.prototype.step = (function (prev) { return function (dt) {
  if (!this.e9rng || !E10_SC0()) return prev.apply(this, arguments);
  E10_SC = Object.create(null); this._e10o = null;
  try { return prev.apply(this, arguments); } finally { E10_SC = null; this._e10o = null; }
}; })(Race.prototype.step);
function E10_SC0() { try { return !!simC('e10Speed'); } catch (e) { return false; } }
// the running order: computed once until a car moves
Race.prototype.order = (function (prev) { return function () {
  if (!E10_SC || this.elim) return prev.apply(this, arguments);
  let h = 0; for (const c of this.cars) h = (h * 31 + (c.dist * 8 | 0) + (c.out ? 7 : 0) + (c.finished ? 13 : 0) + (c.laps | 0)) | 0;
  if (this._e10o && this._e10o.h === h) return this._e10o.o.slice();
  const o = prev.apply(this, arguments); this._e10o = { h, o: o.slice() }; return o;
}; })(Race.prototype.order);
// "sim to finish" in slices, and idle-time catch-up while watching
if (typeof A !== 'undefined' && A.simend) { const _e10se = A.simend; A.simend = function () {
  if (!e10on('e10Speed') || typeof RACE === 'undefined' || !RACE || !RACE.started) return _e10se.apply(this, arguments);
  const R = RACE; const slice = () => { if (RACE !== R || R.done) return; const t0 = performance.now(); let n = 0; while (!R.done && performance.now() - t0 < 25 && n++ < 4000) R.step(0.25); R.events = []; if (!R.done) setTimeout(slice, 0); };
  slice();
}; }
(function e10Idle() {
  if (typeof requestIdleCallback !== 'function') return;
  const tick = dl => { try { if (e10on('e10Speed') && typeof RACE !== 'undefined' && RACE && RACE.started && !RACE.done && (window.SIMDEBT || 0) > 0 && !PAUSED) { while ((window.SIMDEBT || 0) > 0 && dl.timeRemaining() > 2 && !RACE.done) { RACE.step(0.25); window.SIMDEBT -= 0.25; } } } catch (e) { } requestIdleCallback(tick, { timeout: 500 }); };
  requestIdleCallback(tick, { timeout: 500 });
})();

// ---------------- driver model ----------------
function e10Skills(d) {
  if (d._e10s && d._e10s.k === (d.pace + ':' + d.craft + ':' + d.cons + ':' + d.tyre)) return d._e10s;
  const h = i => (e7R(d.id + ':sk' + i) - 0.5) * 12, p = d.pace || 80, cr = d.craft || 80;
  const s = { brk: clamp(p + (cr - 80) * 0.3 + h(1), 40, 100), ent: clamp(p + h(2), 40, 100), trc: clamp(p + ((d.wet || 80) - 80) * 0.2 + h(3), 40, 100), tyre: d.tyre || 80, cns: d.cons || 80, fb: clamp(62 + (cr - 70) * 0.6 + h(4) * 1.5, 30, 100) };
  Object.defineProperty(d, '_e10s', { value: Object.assign(s, { k: p + ':' + cr + ':' + d.cons + ':' + d.tyre }), enumerable: false, configurable: true, writable: true });
  return s;
}
const E10_TW = {};
function e10TrackW(G0, track) { // share of the lap in braking zones, fast corners and slow corners (traction)
  const key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90); if (E10_TW[key]) return E10_TW[key];
  let w = { brk: 0.34, ent: 0.33, trc: 0.33 };
  try { const T = e5Track(track), v = e5Lap(T, e5EraCar(G0.year)).v, N = T.N; let b = 0, f = 0, s = 0; for (let j = 0; j < N; j++) { const dt = T.ds / v[j]; if (v[(j + 1) % N] < v[j] * 0.97) b += dt; else if (T.R[j] < 90) s += dt; else if (T.R[j] < 400) f += dt; } const t = b + f + s || 1; w = { brk: b / t, ent: f / t, trc: s / t }; } catch (e) { }
  return E10_TW[key] = w;
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.d && track && track.base && e10on('e10Drv')) { const S = e10Skills(c.d), W = e10TrackW(G0, track), p = c.d.pace || 80; lt -= track.base * 0.0006 * 0.8 * (W.brk * (S.brk - p) + W.ent * (S.ent - p) + W.trc * (S.trc - p)); }
    if (o && G0 && track && track.id && e7('e7Tune')) { const T = (typeof CAL_TUNE !== 'undefined' && CAL_TUNE) ? CAL_TUNE[Math.floor(G0.year / 5) * 5 + '@' + track.id] : null; if (T && T.lt) lt *= T.lt; } // per-circuit lap time from Calibration 2
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
function e10SkillLine(d) { if (!e10on('e10Drv') || !d) return ''; const S = e10Skills(d), b = (k, v) => `<span title="${k}" style="margin-right:8px">${k} <b>${Math.round(v)}</b></span>`; return `<div class="dp-sh" style="margin-top:8px">DRIVING SKILLS</div><div class="small">${b('Braking', S.brk)}${b('Corner entry', S.ent)}${b('Traction', S.trc)}${b('Tyre care', S.tyre)}${b('Consistency', S.cns)}${b('Feedback', S.fb)}</div>`; }
e6EngLine = (function (prev) { return function (d) { return e10SkillLine(d) + prev.apply(this, arguments); }; })(e6EngLine);

// ---------------- rival staff market ----------------
function e10Staff(G0) {
  if (G0.e10st && G0.e10st.y === G0.year) return G0.e10st;
  const old = G0.e10st || null, S = { y: G0.year, t: {} };
  Object.values(G0.teams || {}).forEach(t => { const prevR = old && old.t[t.id] ? old.t[t.id].strat : null; S.t[t.id] = { strat: Math.round(prevR != null ? clamp(prevR + (e7R(t.id + ':sm' + G0.year) - 0.45) * 12, 55, 95) : 60 + e7R(t.id + ':s0' + G0.year) * 32) }; });
  if (old && e10on('e10Rival') && G0.player) news(G0, `👔 Rival staff moves: ${Object.entries(S.t).filter(([k]) => k !== G0.player).sort((a, b) => b[1].strat - a[1].strat).slice(0, 2).map(([k, v]) => `${G0.teams[k] ? G0.teams[k].name : k} (${v.strat})`).join(' and ')} have the strongest strategy departments.`);
  return G0.e10st = S;
}
function e10StratR(G0, t) { if (G0.player && t.id === G0.player && typeof e8StratR === 'function') return e8StratR(G0); if (!e10on('e10Rival')) return 75; return e10Staff(G0).t[t.id] ? e10Staff(G0).t[t.id].strat : 75; }
applyRaceResult = (function (prev) { return function (G0) {
  const out = prev.apply(this, arguments);
  try {
    if (e10on('e10Rival') && G0.player && typeof e7Mkt === 'function' && G0.round % 4 === 2) { // a rival hires from the engineer market
      const L = e7Mkt(G0); if (L.length > 3) { const k = L.reduce((b, x, i) => x.rating > L[b].rating ? i : b, 0), c = L[k], rivals = Object.values(G0.teams).filter(t => t.id !== G0.player), t = rivals[Math.floor(e7R(G0.year + ':' + G0.round + ':rh') * rivals.length)];
        if (t) { L.splice(k, 1); const ds = Object.values(G0.drivers).filter(d => d.team === t.id), d = ds.sort((a, b) => e7EngRating(G0, a) - e7EngRating(G0, b))[0]; if (d && G0.e6eng) G0.e6eng[d.id] = { name: c.name, style: c.style, yrs: 0, rating: c.rating, team: t.id, hired: true }; news(G0, `🎧 ${t.name} sign race engineer ${c.name} (${c.rating})${d ? ` for ${d.name}` : ''}.`); } }
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof hqTeam === 'function') hqTeam = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !e10on('e10Rival')) return h;
  try {
    const S = e10Staff(G), rows = Object.values(G.teams).filter(t => t.id !== G.player).map(t => { const ds = Object.values(G.drivers).filter(d => d.team === t.id); const er = ds.length ? Math.round(ds.reduce((a, d) => a + e7EngRating(G, d), 0) / ds.length) : '—'; return `<tr><td>${esc(t.name)}</td><td style="text-align:right">${S.t[t.id] ? S.t[t.id].strat : '—'}</td><td style="text-align:right">${er}</td></tr>`; }).join('');
    return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Rival staff</h3><table><tr><th>Team</th><th style="text-align:right">Head of strategy</th><th style="text-align:right">Race engineers (avg)</th></tr>${rows}</table><div class="small mut" style="margin-top:4px">Strategists decide how well rivals read Safety Cars and pit windows. Ratings change between seasons; rivals also hire from the engineer market.</div></div></div>`);
  } catch (e) { return h; }
}; })(hqTeam);

// ---------------- strategy AI that plays races forward ----------------
function e10PitLoss(race) { return (simC('pitLoss') || 21) * (race.track.pit || 21) / 21 + 2.5; }
function e10Forward(race, c, opt, rng, n) { // expected time to the flag for one plan
  const left = race.laps - c.laps; if (left <= 0) return 0;
  const base = (c.e2 && c.e2.ema) || c.curLT || race.track.base, rate = race.wearRate(c), loss = e10PitLoss(race), pSC = race.rules && race.rules.sc ? 0.012 : 0;
  let tot = 0;
  for (let k = 0; k < n; k++) {
    let w = c.wear, t = 0, stopped = false, tyreRate = rate;
    if (opt.box) { t += loss * (race.sc ? 0.55 : race.vsc ? 0.65 : 1); w = 0; const nt = opt.tyre || race.slick(c, left) || c.tyre; tyreRate = TYRES[nt] ? rate * TYRES[nt].wear / Math.max(0.01, TYRES[c.tyre] ? TYRES[c.tyre].wear : 1) : rate; stopped = true; }
    for (let L = 0; L < left; L++) {
      const sc = rng() < pSC;
      if (!stopped && (w > (c.planStop || 0.7) || (sc && w > 0.3 && left - L > 5)) && left - L > 2) { t += loss * (sc ? 0.55 : 1); w = 0; stopped = true; }
      t += base + 2.8 * w * w + Math.max(0, w - 0.85) * 25 + (rng() - 0.5) * 0.6; w += tyreRate;
    }
    tot += t;
  }
  return tot / n;
}
function e10Decide(race, c) {
  const left = race.laps - c.laps; if (left < 4) return null;
  const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':' + c.d.id + ':' + c.laps + ':' + (race.sc ? 'sc' : race.vsc ? 'v' : 'g')));
  const r = e10StratR(race.G, c.t), n = r >= 85 ? 40 : r >= 70 ? 28 : 18;
  const stay = e10Forward(race, c, { box: false }, rng, n), box = e10Forward(race, c, { box: true }, rng, n);
  const noise = (90 - r) * 0.04 * ((rng() - 0.5) * 2); // a weaker strategist sees the answer less clearly
  return { stay, box, diff: stay - box + noise };
}
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!e10on('e10Strat') || (c.player && c.auto === false) || this.idealTyre() || (c.tyre === 'I' || c.tyre === 'W') || !race_ok(this, c)) return comp;
    if (this.refuel && c.fuelLaps != null && c.fuelLaps <= 2) return comp;
    const left = this.laps - c.laps; if (left < 5 || c.wear > 0.88) return comp;
    const cheap = this.sc || this.vsc, inWin = c.wear > (c.planStop || 0.7) - 0.15;
    if (!cheap && !inWin) return comp;
    if (!cheap && (c.laps % 2)) return comp; // looked at every other lap in the window
    const D = e10Decide(this, c); if (!D) return comp;
    if (!comp && D.diff > 0.8 && (cheap || c.wear > (c.planStop || 0.7) - 0.08)) { if (c.player || c.fav) this.msg(`📋 ${c.t.name} strategy: box now — worth about ${D.diff.toFixed(1)}s`, false); return this.slick(c, left) || c.tyre; }
    if (comp && 'SMH'.includes(comp) && D.diff < -1.2 && c.wear < 0.8 && !(this.rules.twoCompound && c.used.size < 2 && left <= 6)) { if (c.player || c.fav) this.msg(`📋 ${c.t.name} strategy: stay out — boxing would cost about ${(-D.diff).toFixed(1)}s`, false); return null; }
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
function race_ok(race, c) { return race.e2 && race.e2.std && !race.sprint && c.laps >= 1; }

// ---------------- strategy predictions on the pit wall ----------------
hxChain('onLap', (race, c) => {
  if (!e10on('e10Pred') || !c.player || c.out || c.finished || race.laps - c.laps < 3 || !race.e2) return;
  try {
    const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':pred:' + c.d.id + ':' + c.laps)), left = race.laps - c.laps, n = 20;
    const others = race.cars.filter(x => x !== c && !x.out && !x.finished), lead = race.order().find(x => !x.out);
    const posOf = T => { const mine = (lead ? (lead.dist - c.dist) / (race.L / Math.max(1, c.curLT)) : 0) + T; let p = 1; others.forEach(x => { const gx = lead ? (lead.dist - x.dist) / (race.L / Math.max(1, x.curLT)) : 0, Tx = left * ((x.e2 && x.e2.ema) || x.curLT) + (x.wear + race.wearRate(x) * left > 0.85 ? e10PitLoss(race) : 0); if (gx + Tx < mine) p++; }); return p; };
    const P = [{ k: 'Stay out', T: e10Forward(race, c, { box: false }, rng, n) }].concat(['S', 'M', 'H'].filter(t => race.slick(c, left) === t || TYRES[t].wear * (0.5 + race.track.wear) * left < 0.95).map(t => ({ k: 'Box → ' + TYRES[t].name, T: e10Forward(race, c, { box: true, tyre: t }, rng, n) })));
    c.e10pred = P.map(x => ({ k: x.k, pos: posOf(x.T) }));
  } catch (e) { }
});

// ---------------- height profiles for every circuit ----------------
e5TrackExtra = (function (prev) { return function (track, N, ds) {
  let ex = prev.apply(this, arguments);
  try {
    if (!e10on('e10Elev') || !simC('e8Elev') || !simC('e7Phys')) return ex;
    const id = String(track.geoKey || track.id).split('@')[0], street = typeof E3_STREET !== 'undefined' && E3_STREET.has(id);
    if (!ex || !ex.gr) { // a generated profile: gentle on street circuits, bigger on old road circuits
      const r = i => e7R(id + ':z' + i), amp = street ? 3 + r(0) * 5 : (String(track.era || '') === 'current' ? 6 + r(0) * 18 : 12 + r(0) * 35), K = 4 + Math.floor(r(1) * 3), W = [];
      for (let i = 0; i < K; i++) W.push([i / K + (r(10 + i) - 0.5) * 0.08, (r(20 + i) - 0.5) * 2 * amp]); W[0] = [0, 0];
      const zs = new Float64Array(N); W.sort((a, b) => a[0] - b[0]);
      for (let j = 0; j < N; j++) { const f = j / N; let i = W.length - 1; for (let k = 0; k < W.length; k++) if (W[k][0] <= f) i = k; const a = W[i], b = W[(i + 1) % W.length], span = ((b[0] - a[0]) + 1) % 1 || 1, u = (((f - a[0]) + 1) % 1) / span, s = (1 - Math.cos(Math.PI * Math.min(1, u))) / 2; zs[j] = a[1] + (b[1] - a[1]) * s; }
      const gr = new Float64Array(N), kz = new Float64Array(N); for (let j = 0; j < N; j++) { const p = zs[(j - 1 + N) % N], c = zs[j], n = zs[(j + 1) % N]; gr[j] = clamp((n - p) / (2 * ds), -0.2, 0.2); kz[j] = clamp((n - 2 * c + p) / (ds * ds), -0.004, 0.004); }
      ex = Object.assign(ex || {}, { z: zs, gr, kz, gen: 1 });
    }
    if (!street) { const bk = ex.bk ? Float64Array.from(ex.bk) : new Float64Array(N), cam = (1.5 + e7R(id + ':cam') * 1.5) * Math.PI / 180; ex.bk = bk; ex.cam = 1; ex.bkCam = cam; } // camber marked here, applied in corners by the lap model
  } catch (e) { }
  return ex;
}; })(e5TrackExtra);
// camber needs the corner radii, which are known only inside the lap model
e5Lap = (function (prev) { return function (T, car) {
  if (T && T.cam && T.bkCam && !T._e10cam && T.R) { for (let j = 0; j < T.N; j++) if (T.R[j] < 250) T.bk[j] = Math.max(T.bk[j], T.bkCam); T._e10cam = 1; }
  return prev.apply(this, arguments);
}; })(e5Lap);
{ const prev = e8ElevTxt; e8ElevTxt = function (track) { const h = prev.apply(this, arguments); if (h || !e10on('e10Elev')) return h; return 'a generated height profile'; }; }
hxChain('raceInit', race => { if (e10on('e10Elev') && race.e5 && race.e5.T.gen && !race.e5.T.gr0) race.msg(`⛰️ ${race.track.short}: no measured profile — a generated height profile is used`, false); });

// ---------------- component reliability ----------------
const E10_PART = { eng: ['Engine', 0.35], gbx: ['Gearbox', 0.2], hyd: ['Hydraulics', 0.15], cool: ['Overheating', 0.15], ers: ['ERS failure', 0.15] };
function e10Stress(race, c) { // stress per component this lap (1 = normal)
  const X = c.e10 || (c.e10 = { st: { eng: 0, gbx: 0, hyd: 0, cool: 0, ers: 0 }, n: 0 }), T = race.e9t;
  const air = race.e3 ? race.e3.air : 22, street = typeof E3_STREET !== 'undefined' && E3_STREET.has(race.track.id), kerbs = race.e5 && typeof e8Kerbs === 'function' ? e8Kerbs(race.e5.T) : 10;
  let slow = 0; if (T) { let n = 0; for (let j = 0; j < T.cor.length; j++) if (T.cor[j] > 0.6) n++; slow = n / T.cor.length; }
  const push = c.mode === 'push' ? 1.3 : c.mode === 'save' ? 0.8 : 1, E9 = c.e9 || {};
  return { eng: push * (1 + Math.max(0, air - 28) * 0.02), gbx: (0.75 + slow * 1.2) * (0.8 + kerbs / 50), hyd: (street ? 1.4 : 1) * (0.8 + kerbs / 40), cool: (1 + Math.max(0, air - 26) * 0.05) * (1 + (E9.loss || 0) * 1.5) * (1 + slow * 0.8) / (c.mode === 'save' ? 1.15 : 1), ers: race.G.year >= 2009 ? (c.ers === 'overtake' ? 1.4 : c.ers === 'harvest' ? 0.8 : 1) * (race.G.year >= 2026 ? 1.2 : 1) : 0 };
}
hxChain('onLap', (race, c) => {
  if (!e10on('e10Rel') || c.out || c.finished) return; const S = e10Stress(race, c), X = c.e10; X.n++; for (const k in S) X.st[k] += S[k]; X.last = S;
  if (c.player && S.cool > 1.45 && !X.warn && typeof radio === 'function') { X.warn = 1; radio(race, c, 'Engine temperatures are high. Can we lift and coast?', [['Lift and coast', 'e2save'], ['Keep pushing', 'e2push']]); }
});
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1; if (!e10on('e10Rel') || !c.e10 || !c.e10.last) return m;
  const S = c.e10.last; let f = 0, w = 0; for (const k in E10_PART) { if (k === 'ers' && race.G.year < 2009) continue; f += E10_PART[k][1] * S[k]; w += E10_PART[k][1]; }
  return m * clamp(f / (w || 1), 0.4, 2.5);
}; }
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  try {
    if (e10on('e10Rel') && c.e10 && c.e10.last && !/crash|collision|accident|spun|contact|wall|barrier|gravel|tyre|puncture|fuel|eliminated|disqual|ill|launch|fire/i.test(String(why))) {
      const S = c.e10.last, ks = Object.keys(E10_PART).filter(k => k !== 'ers' || this.G.year >= 2009); let tot = 0; ks.forEach(k => tot += E10_PART[k][1] * S[k]); let r = Math.random() * tot, pick = ks[0]; for (const k of ks) { r -= E10_PART[k][1] * S[k]; if (r <= 0) { pick = k; break; } }
      why = E10_PART[pick][0];
    }
  } catch (e) { }
  return prev.call(this, c, why, flag);
}; })(Race.prototype.retire);

// ---------------- track surface and weather grid ----------------
hxChain('onStep', (race, dt) => {
  if (!e10on('e10Wx') || !race.started || !race.e5) return; const T = e9Trk(race); if (!T) return; const N = T.cor.length;
  const W = race.e10w || (race.e10w = { cells: [], dev: new Float32Array(N), last: 0 });
  if (race.t - W.last < 2) return; const step = race.t - W.last; W.last = race.t;
  // rain cells: while it rains, one to three cells drift round the lap
  if (race.wetTarget > 0.08 && W.cells.length < 1 + Math.round(race.wetTarget * 2)) W.cells.push({ f: Math.random(), w: rnd(0.08, 0.2), k: rnd(0.6, 1), v: rnd(-0.0012, 0.0012) || 0.0006 });
  if (race.wetTarget <= 0.05 && W.cells.length) W.cells.forEach(c => c.k *= 0.97);
  W.cells = W.cells.filter(c => c.k > 0.05); W.cells.forEach(c => { c.f = (c.f + c.v * step + 1) % 1; });
  let mean = 0; const tgt = new Float32Array(N);
  for (let j = 0; j < N; j++) { let v = 0; const f = j / N; for (const c of W.cells) { const d = Math.min(Math.abs(f - c.f), 1 - Math.abs(f - c.f)); if (d < c.w) v += c.k * (1 - d / c.w); } if (race.wetTarget < race.wet) v += T.cor[j] * 0.35; tgt[j] = v; mean += v; }
  mean /= N; for (let j = 0; j < N; j++) { const t = (tgt[j] - mean) * race.wet * 0.8; W.dev[j] += (t - W.dev[j]) * Math.min(1, step / 30); }
});
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0 || race.sc || race.vsc || race.red) return m;
  const j = c._e9j != null ? c._e9j : (race.e5 ? e5Idx(race, c) : -1); if (j < 0) return m;
  if (race.e10w && e10on('e10Wx') && race.wet > 0.03) { const d = race.e10w.dev[j]; m *= 'IW'.includes(c.tyre) ? 1 + d * 0.08 : 1 - d * 0.25; }
  // marbles: off the racing line late in the race
  if (e10on('e10Marb') && c.e9 && race.e9t && race.e10mb > 0.05) { const off = Math.abs(c.e9.y - race.e9t.line[j]) - 2; if (off > 0) { m *= 1 - race.e10mb * 0.05 * Math.min(1, off / 2); c.e10pk = race.t + 2; } else if (c.e10pk > race.t) m *= 1 - race.e10mb * 0.012; }
  return m;
}; }
hxChain('onLap', (race, c, n) => { if (n === race.leaderLap) race.e10mb = clamp(race.leaderLap / Math.max(1, race.laps) * 1.3 * (0.6 + (race.track.wear || 0.5)), 0, 1) * clamp(1 - race.wet * 3, 0, 1); });
// the rain radar uses the grid
e6Radar = (function (prev) { return function (race) {
  const r = prev.apply(this, arguments); if (!r || !race || !race.e10w || !e10on('e10Wx')) return r;
  const D = race.e10w.dev, N = D.length; r.sec = [0, 1, 2].map(i => { let s = 0, k = 0; for (let j = Math.floor(i * N / 3); j < Math.floor((i + 1) * N / 3); j++) { s += D[j]; k++; } return clamp(race.wet + s / Math.max(1, k), 0, 1); }); r.cells = race.e10w.cells.length; return r;
}; })(e6Radar);

// ---------------- contact model ----------------
simC = (function (prev) { return function (k) { const v = prev.apply(this, arguments); if (k === 'coll' && typeof v === 'number' && prev('e10Contact')) return v * 0.85; return v; }; })(simC); // fewer random lap-end collisions: contact now comes from the cars' positions
hxChain('onStep', (race, dt) => {
  if (!e10on('e10Contact') || !e10on('e92D') || !race.started || race.sc || race.vsc || race.red || !race._ord) return;
  const ord = race._ord;
  for (let i = 1; i < ord.length; i++) {
    const a = ord[i - 1], c = ord[i]; if (a.out || c.out || a.finished || c.finished || a.pitT > 0 || c.pitT > 0 || !a.e9 || !c.e9) continue;
    const g = a.dist - c.dist; if (g > 6 || g < -6) continue;
    const dy = c.e9.y - a.e9.y; if (Math.abs(dy) >= 2.1) continue;
    // overlapping: usually both drivers give each other room; a squeeze or a misjudgement means contact
    const key = a.d.id + c.d.id; if (race.e10ct && race.e10ct[key] > race.t) continue;
    const OV = race.e10ov || (race.e10ov = {}), fresh = !(OV[key] > race.t - 1.5); OV[key] = race.t; // one judgement per squeeze, not per step
    const misjudge = fresh && Math.random() < 0.012 * (2 - ((a.d.craft || 80) + (c.d.craft || 80)) / 200) * (1 + race.wet) * (typeof e11Agg === 'function' ? (e11Agg(a.d) + e11Agg(c.d)) / 2 : 1);
    if (!misjudge) { const s = dy >= 0 ? 1 : -1, ny = clamp(a.e9.y + s * 2.2, -5.8, 5.8); if (Math.abs(ny - a.e9.y) < 2.1) { const back = Math.max(c.dist - 6, Math.min(c.dist, a.dist - 6)); if (Math.floor(back / race.L) === Math.floor(c.dist / race.L)) c.dist = back; c.e9.tu = 0; } else c.e9.y = ny; continue; }
    (race.e10ct = race.e10ct || {})[key] = race.t + 8;
    const behind = g > 3, part = behind ? 'front wing' : Math.random() < 0.55 ? 'puncture' : Math.random() < 0.7 ? 'floor' : 'suspension';
    const hit = behind ? c : Math.random() < 0.5 ? c : a, other = hit === c ? a : c;
    if (part === 'suspension') { race.msg(`💥 Contact! ${c.d.code} and ${a.d.code} touch — ${hit.d.code}'s suspension is broken`, true); race.retire(hit, 'Collision damage', 'sc'); }
    else if (part === 'puncture') { hit.spin = Math.max(hit.spin || 0, rnd(10, 18)); hit.pitReq = hit.pitReq || race.slick(hit, race.laps - hit.laps) || hit.tyre; race.msg(`💥 Contact between ${c.d.code} and ${a.d.code} — ${hit.d.code} has a puncture`, true); }
    else { hit.dmg = Math.min(0.6, (hit.dmg || 0) + rnd(0.12, 0.3)); race.msg(`💥 Contact between ${c.d.code} and ${a.d.code} — damage to ${hit.d.code}'s ${part}`, hit.player || hit.fav || other.player || true); }
    other.dmg = Math.min(0.6, (other.dmg || 0) + rnd(0, 0.06));
    // the stewards note it from race control's message (pitwall.js)
  }
});

// ---------------- driver feedback and shared set-ups in practice ----------------
runPractice = (function (prev) { return function (G0, wk, session) {
  const pre = wk && wk.e8set ? Object.assign({}, wk.e8set) : {};
  const rows = prev.apply(this, arguments);
  try { if (e10on('e10Fb') && e10on('e10Drv') && wk && wk.e8set) Object.keys(wk.e8set).forEach(id => { const d = G0.drivers[id]; if (!d) return; const p0 = pre[id] || 0, fb = e10Skills(d).fb; wk.e8set[id] = p0 + (wk.e8set[id] - p0) * (0.55 + 0.9 * fb / 100); }); } catch (e) { }
  return rows;
}; })(runPractice);
e8Ideal = (function (prev) { return function (G0, d) { const v = prev.apply(this, arguments); if (!e10on('e10Fb') || !e10on('e10Drv')) return v; const fb = e10Skills(d).fb; return clamp(v + (e7R(d.id + ':fb:' + G0.year + ':' + G0.round) - 0.5) * 0.08 * (1 - fb / 100), -0.06, 0.06); }; })(e8Ideal);
A.e10copy = el => { const id = el.dataset.d, mid = el.dataset.v; WK.e8set = WK.e8set || {}; WK.e8set[id] = WK.e8set[mid] || 0; WK.e8aim = WK.e8aim || {}; WK.e8aim[id] = WK.e8aim[mid] || 'auto'; const e = WK.entries.find(x => x.d.id === id), m = WK.entries.find(x => x.d.id === mid); if (e && m) e.setup = Math.max(e.setup, m.setup * 0.9); toast('Set-up direction copied'); render(); };
e8AimBtns = (function (prev) { return function (e) {
  const h = prev.apply(this, arguments); if (!h || !e10on('e10Share') || typeof WK === 'undefined' || !WK || !WK.entries) return h;
  const m = WK.entries.find(x => x.t.id === e.t.id && x.d.id !== e.d.id); if (!m) return h;
  return h + `<button class="sm" data-a="e10copy" data-d="${e.d.id}" data-v="${m.d.id}" title="Use ${esc(m.d.name)}'s set-up direction and some of the set-up work. Costs time if your driver likes a different balance.">Copy ${esc(m.d.code || m.d.name)}'s set-up</button>`;
}; })(e8AimBtns);

// ---------------- plank wear checks ----------------
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  try {
    if (was || !e10on('e10Plank') || this.G.year < 1995 || !this.result || !this.e5 || !this.e2 || !this.e2.std) return r;
    const T = this.e5.T, kerbs = typeof e8Kerbs === 'function' ? e8Kerbs(T) : 10, street = typeof E3_STREET !== 'undefined' && E3_STREET.has(this.track.id);
    let comp = 0; if (T.kz) for (let j = 0; j < T.N; j++) if (T.kz[j] > 0.0008) comp++;
    const fin = this.result.filter(x => x.time != null), checked = fin.slice(0, 3).concat(fin.slice(3).filter((x, i) => e7R((this.e9seed || 0) + ':pl' + i) < 0.12));
    const dsq = [];
    checked.forEach(x => { const c = x.c, w = (0.55 + kerbs / 60 + (street ? 0.15 : 0) + comp / 60) * (1 + ((c.e8 && c.e8.k) || 0)) * (0.8 + ((c.d.craft || 80) - 70) / 100) * (0.75 + Math.random() * 0.5) * (c.dmg > 0.1 ? 1.15 : 1); x.plank = w; if (w > 1.32) dsq.push(x); });
    if (dsq.length) {
      dsq.forEach(x => { x.c.out = 'Disqualified (plank wear)'; x.out = x.c.out; x.time = null; this.msg(`⚖️ ${x.c.d.code} is DISQUALIFIED — excessive plank wear (Article C3.5.9)`, true); });
      this.result = this.result.filter(x => !dsq.includes(x)).concat(dsq); this.result.forEach((x, i) => x.pos = i + 1);
    } else if (checked.length) this.msg(`🔍 FIA plank checks on ${checked.length} cars: all within the limit`, false);
  } catch (e) { }
  return r;
}; })(Race.prototype.finish);
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r; if (e.what !== 'PLANK') return null;
  return { fact: 'Plank (skid block) worn beyond the permitted limit at the post-race inspection.', inf: 'Breach of Article C3.5.9 of the FIA F1 Technical Regulations.', dec: 'Disqualification from the race results.', why: `The FIA technical delegate measured the plank thickness of car ${x.no} below the minimum at several points. The team did not contest the measurement.` };
}; })(fiaPaper);

// ---------------- slow punctures and pressure warnings ----------------
hxChain('onLap', (race, c) => {
  if (!e10on('e10Punct') || c.out || c.finished || race.sc || c.pitT > 0) return;
  const X = c.e10 || (c.e10 = { st: { eng: 0, gbx: 0, hyd: 0, cool: 0, ers: 0 }, n: 0 }), left = race.laps - c.laps;
  if (!X.leak && 'SMH'.includes(c.tyre) && Math.random() < 0.0012 * (1 + (c.dmg || 0) * 4) * (race.e3 && race.e3.debris ? 3 : 1)) {
    X.leak = { psi: 0, rate: rnd(0.6, 1.6), tyre: pick(['FL', 'FR', 'RL', 'RR']) };
    if (c.player && typeof radio === 'function') radio(race, c, `Pressure dropping on the ${X.leak.tyre}. Slow puncture.`, [['Box now', 'box'], ['Nurse it', 'e10nurse']]);
    else if (c.fav) race.msg(`⚠️ ${c.d.code}: tyre sensors show a slow puncture (${X.leak.tyre})`, false);
    if (c.auto && !c.player && left > 3 && left * X.leak.rate > 5) c.pitReq = race.slick(c, left) || c.tyre;
  }
  if (X.leak) {
    X.leak.psi += X.leak.rate * (c.mode === 'save' ? 0.5 : 1);
    if (X.leak.psi > 7) { X.leak = null; if (Math.random() < 0.3) race.retire(c, 'Tyre failure (slow puncture)', 'vsc'); else { c.spin = Math.max(c.spin || 0, rnd(15, 25)); c.pitReq = c.pitReq || race.slick(c, left) || c.tyre; race.msg(`💥 ${c.d.code}'s tyre gives up — the slow puncture became a flat`, true); } }
  }
});
hxChain('onPit', (race, c) => { if (c.e10) c.e10.leak = null; });
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { let a = prev ? prev.apply(this, arguments) || 0 : 0; if (c.e10 && c.e10.leak) a += c.e10.leak.psi * 0.18; return a; }; }
radioAction = (function (prev) { return function (race, id, act) { const r = race && race.radio && race.radio.find(x => x.id === id); if (!r || act !== 'e10nurse') return prev.apply(this, arguments); r.actions = null; r.answer = act; r.c.mode = 'save'; radio(race, r.c, 'Copy, I\'ll go easy on it.'); }; })(radioAction);
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments) || ''; if (!c) return h;
  try {
    if (c.e10 && c.e10.leak) h += ` <span class="e9bt" style="color:#f87171" title="Slow puncture: ${c.e10.leak.tyre} down ${c.e10.leak.psi.toFixed(1)} psi">⚠ ${c.e10.leak.tyre} −${c.e10.leak.psi.toFixed(1)}psi</span>`;
    if (e10on('e10Pred') && c.e10pred && c.e10pred.length) h += ` <span class="e9bt" style="color:#fbbf24" title="Head of Strategy: predicted finishing position for each plan (simulated forward)">📋 ${c.e10pred.map(x => `${x.k.replace('Box → ', 'box ')} P${x.pos}`).join(' · ')}</span>`;
  } catch (e) { }
  return h;
}; })(e5TempTxt);

// ---------------- calibration 2 (used by calib.html) ----------------
// one race weekend with the simulated and the real pole time (the real one from the history data)
if (typeof A !== 'undefined' && A.startrace) { const _e10sr = A.startrace; A.startrace = function () {
  try { if (typeof WK !== 'undefined' && WK && WK.stage === 'grid') { const Q = WK.Q, top = Q && Q.top; const t = top && top.length ? Math.min(...top.map(r => r.t).filter(x => x != null)) : null; let real = null; try { const R = typeof hxRound === 'function' ? hxRound(G, G.round) : null; real = R && R.p ? R.p[0] : null; } catch (e) { } WK.e10pole = { sim: isFinite(t) ? t : null, real, track: WK.track.id, short: WK.track.short }; } } catch (e) { }
  return _e10sr.apply(this, arguments);
}; }
function calCircuitRun() { const r = calRunRace(); const P = (typeof WK !== 'undefined' && WK && WK.e10pole) || null; return Object.assign(r, { pole: P }); }
// calRunRace leaves the weekend before we can read it: keep the last pole on the game object
{ const prev = calRunRace; calRunRace = function () { let pole = null; const _f = finishRace; finishRace = function () { try { pole = WK && WK.e10pole ? Object.assign({}, WK.e10pole) : null; } catch (e) { } return _f.apply(this, arguments); }; let r; try { r = prev.apply(this, arguments); } finally { finishRace = _f; } r.pole = pole; return r; }; }
// per-circuit multipliers from the self-tune
const e10TuneC = (race, k) => { if (!e7('e7Tune') || !race || !race.G) return 1; const T = (typeof CAL_TUNE !== 'undefined' && CAL_TUNE) ? CAL_TUNE[Math.floor(race.G.year / 5) * 5 + '@' + race.track.id] : null; return T && T[k] ? T[k] : 1; };
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; return m * e10TuneC(race, 'dnf'); }; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; return m * e10TuneC(race, 'dnf'); }; }
{ const prev = XPH.passMul; XPH.passMul = function (race, c, a) { let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m; return m * e10TuneC(race, 'ps'); }; }
