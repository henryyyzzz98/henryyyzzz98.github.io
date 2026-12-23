// ===================== RACE ENGINE 4.0: CORE MODELS =====================
// Five core models under the engine. Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.0".
//  · Seeded, deterministic simulation: every practice, qualifying session, start and race runs from a seed made from the
//    game's seed, the season, the round and the session. The race moves in fixed 0.25 s steps (the screen interpolates
//    between them), so watching at any speed, or skipping, gives exactly the same race. The game seed is shown, and can be
//    set, in the simulation settings.
//  · Aero wake model: downforce lost in the wake of the car ahead depends on the gap, how far the follower is out of the
//    wake and the era's cars (worst in 2017–21, much smaller with ground-effect cars); the slipstream and DRS are drag
//    reductions on the straights. Replaces the old dirty-air, slipstream and DRS speed tables while it's on.
//  · Two-dimensional racing: every car has a position across the track and follows a racing line. To pass, a car pulls
//    out of the wake, gets alongside and must make the move stick at the next corner: the inside car wins the corner, the
//    outside car must be clearly ahead. Defenders can cover the inside once; contact is possible when side by side.
//  · Energy and power unit model: fuel burns off lap by lap (weight by era), and from 2009 the battery is harvested under
//    braking and spent on the straights, with era limits (KERS, 2014–25 MGU-K, 2026 350 kW). Harvest / Balanced / Overtake
//    change the flow; an empty battery means clipping at the end of the straights.
//  · Tyre model 2.0: wear follows the sliding the tyres do (dirty air, pushing and heat add to it); a thinning tread runs
//    hotter, so the end of a stint falls off a cliff by itself instead of at a fixed wear level; hot pressures rise with
//    the carcass temperature and over-inflated tyres lose grip.

Object.assign(SIM_DEF, { e9Seed: true, e9Wake: true, e92D: true, e9Energy: true, e9Tyre: true });
SIM_UI.push(['Race engine 4.0 (core models)', [
  ['e9Seed', 'Seeded, deterministic simulation (fixed steps)', 'bool'], ['e9Wake', 'Aero wake model (dirty air, slipstream, DRS)', 'bool'],
  ['e92D', 'Two-dimensional racing (side by side, racing lines)', 'bool'], ['e9Energy', 'Energy model: fuel mass and battery', 'bool'], ['e9Tyre', 'Tyre model 2.0 (sliding wear, emergent cliff, hot pressures)', 'bool']]]);
const E9_RAND0 = Math.random, E9_DT = 0.25;
const e9on = k => { try { return !!simC(k); } catch (e) { return false; } };
const e9F = race => { if (race._e9fT === race.t && race._e9f) return race._e9f; race._e9fT = race.t; return race._e9f = { wake: e9on('e9Wake'), d2: e9on('e92D'), en: e9on('e9Energy'), ty: e9on('e9Tyre'), heat: e5Heat() }; };

// ---------------- seeded, deterministic simulation ----------------
function e9HashU(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
function e9Mulberry(a) { const st = { a: a | 0 }; const f = function () { let a = st.a = (st.a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.st = st; return f; }
function e9RngAt(a) { const f = e9Mulberry(0); f.st.a = a | 0; return f; } // continue a stream from a saved state (background skipping, resumed races)
function e9GameSeed(G0) { if (!G0) return 1; if (G0.e9seed == null) G0.e9seed = Math.floor(E9_RAND0() * 1e9); return G0.e9seed; }
function e9SeedOf(G0, tag) { return e9HashU(e9GameSeed(G0) + ':' + G0.year + ':' + G0.round + ':' + tag); }
function e9With(rng, fn) { const r = Math.random; Math.random = rng; try { return fn(); } finally { Math.random = r; } }
const E9_RACE = Race;
Race = class extends E9_RACE {
  constructor(G0, wk, grid, opts = {}) {
    const on = e9on('e9Seed'), seed = on ? e9SeedOf(G0, (opts.sprint ? 'sprint' : 'race') + ':' + (opts.laps || '')) : 0, rng = on ? e9Mulberry(seed) : null, r0 = Math.random;
    if (on) Math.random = rng;
    try { super(G0, wk, grid, opts); } finally { Math.random = r0; }
    this.e9seed = seed; this.e9rng = rng; this.e9acc = 0;
  }
};
Race.prototype.step = (function (prev) { return function (dt) {
  if (!this.e9rng && this.e9st != null) this.e9rng = e9RngAt(this.e9st); // a race restored from a save or a background thread
  if (!this.e9rng) return prev.apply(this, arguments);
  this.e9acc += dt; let n = 0;
  while (this.e9acc >= E9_DT - 1e-9 && !this.done && n++ < 800) {
    this.e9acc -= E9_DT; for (const c of this.cars) { c.e9p = c.dist; if (c.e9) c.e9.yp = c.e9.y; }
    const r0 = Math.random; Math.random = this.e9rng; try { prev.call(this, E9_DT); } finally { Math.random = r0; this.e9st = this.e9rng.st.a; }
  }
}; })(Race.prototype.step);
// the screen shows the cars between two fixed steps
if (typeof drawRace === 'function') drawRace = (function (prev) { return function () {
  const R = typeof RACE !== 'undefined' ? RACE : null; if (!R || !R.e9rng || !R.started || R.done) return prev.apply(this, arguments);
  const a = clamp(R.e9acc / E9_DT, 0, 1), saved = [];
  for (const c of R.cars) if (c.e9p != null && !c.out && c.dist - c.e9p < R.L * 0.25 && c.dist >= c.e9p) { saved.push([c, c.dist, c.e9 ? c.e9.y : null]); c.dist = c.e9p + (c.dist - c.e9p) * a; if (c.e9 && c.e9.yp != null) c.e9.y = c.e9.yp + (c.e9.y - c.e9.yp) * a; }
  try { return prev.apply(this, arguments); } finally { saved.forEach(([c, d, y]) => { c.dist = d; if (y != null) c.e9.y = y; }); }
}; })(drawRace);
// the start (AI tyre choices), qualifying and practice run from their own seeds
if (typeof A !== 'undefined' && A.startrace) { const _e9sr = A.startrace; A.startrace = function () { if (!e9on('e9Seed') || typeof G === 'undefined' || !G || typeof WK === 'undefined' || !WK) return _e9sr.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'start:' + WK.stage)), () => _e9sr.apply(this, args)); }; }
{ const E9_QL = QualiLive; QualiLive = class extends E9_QL {
  constructor(G0, wk, list, opts) { const on = e9on('e9Seed'), rng = on ? e9Mulberry(e9SeedOf(G0, 'q:' + (opts && opts.label) + ':' + (wk && wk.stage))) : null, r0 = Math.random; if (on) Math.random = rng; try { super(G0, wk, list, opts); } finally { Math.random = r0; } this.e9rng = rng; }
  step(dt) { if (!this.e9rng) return super.step(dt); const r0 = Math.random; Math.random = this.e9rng; try { return super.step(dt); } finally { Math.random = r0; } }
}; }
runPractice = (function (prev) { return function (G0, wk, session) { if (!e9on('e9Seed') || !G0) return prev.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G0, 'fp' + session)), () => prev.apply(this, args)); }; })(runPractice);
// the rest of the weekend and the season flow (weather, AI choices, development between races) too
startWeekend = (function (prev) { return function () { if (!e9on('e9Seed') || typeof G === 'undefined' || !G) return prev.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'weekend')), () => prev.apply(this, args)); }; })(startWeekend);
applyRaceResult = (function (prev) { return function (G0) { if (!e9on('e9Seed') || !G0) return prev.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G0, 'result:' + (args[1] && args[1].sprint ? 's' : 'r'))), () => prev.apply(this, args)); }; })(applyRaceResult);
if (typeof A !== 'undefined' && A.autorace) { const _e9ar = A.autorace; A.autorace = function () { if (!e9on('e9Seed') || typeof G === 'undefined' || !G || typeof WK === 'undefined' || !WK) return _e9ar.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'auto:' + WK.stage)), () => _e9ar.apply(this, args)); }; }
// things that only run while a screen is open must not use the race's random numbers
['e3Predict', 'bcComm', 'bcRadio', 'bcSample', 'bcFinish', 'bcReset'].forEach(n => { if (typeof window[n] === 'function') { const f = window[n]; window[n] = function () { const r = Math.random; Math.random = E9_RAND0; try { return f.apply(this, arguments); } finally { Math.random = r; } }; } });
A.e9seed = () => { const v = prompt('Game seed (a whole number). The same seed and the same choices give the same races.', G.e9seed); if (v == null) return; const n = parseInt(v, 10); if (isFinite(n)) { G.e9seed = Math.abs(n) % 1e9; toast('Seed set: ' + G.e9seed); render(); } };
simPanel = (function (prev) { return function () { const h = prev.apply(this, arguments); return typeof h === 'string' && typeof G !== 'undefined' && G ? h + `<div class="small" style="margin-top:6px">🎲 Game seed: <b>${e9GameSeed(G)}</b> <button class="sm" data-a="e9seed">Change</button> — with the seeded simulation on, every session comes from this seed, the season and the round.</div>` : h; }; })(simPanel);

// ---------------- track data for the new models ----------------
const E9_TRK = {};
function e9Trk(race) {
  if (race.e9t) return race.e9t; const E = race.e5; if (!E) return null;
  const T = E.T, N = T.N, v = E.ref.v, vmax = E.vmax, car = e5EraCar(race.G.year), g = 9.81, dir = race.e7 ? race.e7.dir : null;
  const as = new Float32Array(N), sw = new Float32Array(N), brk = new Uint8Array(N), line = new Float32Array(N), cor = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    const s = v[j], R = T.R[j]; as[j] = R < 600 ? (car.kL * s * s) / (car.m * g + car.kL * s * s) * clamp((600 - R) / 400, 0, 1) : 0;
    sw[j] = s > vmax * 0.75 ? 1 : s > vmax * 0.6 ? (s / vmax - 0.6) / 0.15 : 0; brk[j] = v[(j + 1) % N] < s * 0.97 ? 1 : 0; cor[j] = clamp(90 / R, 0, 1);
  }
  // racing line: outside before a corner, inside at the apex, outside on the exit (y > 0 = left of the track)
  for (let j = 0; j < N; j++) { let nk = -1; for (let q = 0; q < 30; q++) { const k = (j + q) % N; if (cor[k] > 0.35) { nk = k; break; } } const d = dir ? dir[j] : 1, dn = nk >= 0 && dir ? dir[nk] : d; line[j] = cor[j] > 0.35 ? d * 3.6 * cor[j] : nk >= 0 ? -dn * 3.2 : 0; }
  const sm = new Float32Array(N); for (let j = 0; j < N; j++) { let a = 0; for (let q = -4; q <= 4; q++) a += line[(j + q + N) % N]; sm[j] = clamp(a / 9, -5, 5); }
  return race.e9t = { as, sw, brk, line: sm, cor, dir };
}
const e9C = c => c.e9 || (c.e9 = { y: 0, tgt: null, tu: 0, bat: null, cool: 0, yieldT: 0, soc: 0, lapDep: 0, lapHv: 0, fuel: 0, r: 1, loss: 0 });

// ---------------- aero wake model ----------------
function e9WakeK(y) { return y < 1968 ? 0.02 : y < 1978 ? 0.12 : y < 1983 ? 0.2 : y < 2009 ? 0.3 : y < 2017 ? 0.32 : y < 2022 ? 0.45 : y < 2026 ? 0.25 : 0.22; }
function e9SlipK(y) { return y < 1968 ? 0.35 : y < 1983 ? 0.3 : y < 2009 ? 0.25 : y < 2022 ? 0.22 : 0.25; }
function e9DrsK(y) { return y >= 2011 && y <= 2021 ? 0.22 : y >= 2022 && y <= 2025 ? 0.2 : 0; }
// the old speed tables (dirty air, slipstream, DRS boost) are replaced while the wake model is on
const E9_ZERO = { dirty: [[0, 0, 0], [2, 0, 0]], slip: [[0, 0], [1.2, 0]], drsBoost: 0, drsAccBase: 0, drsAccPer: 0 };
simC = (function (prev) { return function (k) { if (E9_ZERO[k] !== undefined && prev('e9Wake')) return E9_ZERO[k]; return prev.apply(this, arguments); }; })(simC);
function e9Ix(race) { if (race._e9ixT === race.t && race._e9ix) return race._e9ix; const m = new Map(); (race._ord || []).forEach((c, i) => m.set(c, i)); race._e9ix = m; race._e9ixT = race.t; return m; }
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0) return m;
  const X = e9C(c); X.loss = 0;
  if (race.sc || race.vsc || race.red || !race.e5 || !c.e5 || c.pitT > 0 || c.dist < 0) return m;
  const T = e9Trk(race); if (!T) return m;
  const j = e5Idx(race, c), y = race.G.year, F = e9F(race); c._e9j = j;
  if (F.wake && race._ord) {
    const ix = e9Ix(race), i = ix.has(c) ? ix.get(c) : -1, a = i > 0 ? race._ord[i - 1] : null;
    if (a && !a.out && !a.finished && !(a.pitT > 0)) {
      const v = race.L / Math.max(1, c.curLT), gapT = (a.dist - c.dist) / v;
      if (gapT >= 0 && gapT < 3) {
        const dy = Math.abs(X.y - e9C(a).y), inWake = dy < 2.5 ? 1 : Math.max(0, 1 - (dy - 2.5) / 2);
        const loss = e9WakeK(y) * Math.exp(-gapT / 0.9) * inWake; X.loss = loss;
        m *= 1 - loss * T.as[j] * 0.25;                                                              // downforce lost in corners
        m *= 1 + e9SlipK(y) * Math.exp(-gapT / 0.6) * Math.max(inWake, X.sling > race.t ? 1 : 0) * T.sw[j] * 0.15; // the tow on the straights (kept for a moment after pulling out: the slingshot)
        if (c.drsOn && e9DrsK(y) && typeof e2InZone === 'function' && e2InZone(race, e2Frac(race, c))) m *= 1 + e9DrsK(y) * 0.25 * T.sw[j]; // DRS
      }
    }
  }
  if (X.yieldT > race.t) m *= 0.97; // forced to give way at a corner
  if (X.bat && T.brk[j] && race.t - X.bat.t0 < 12) m *= 1 + 0.05 * ((c.d.craft || 80) / 85); // braking later on the attack
  // energy: battery deployment and clipping
  if (F.en && race.e9en && race.e9en.P) m *= X.boost ? (1 + race.e9en.k * X.boost * T.sw[j]) / race.e9en.norm : 1 / race.e9en.norm;
  return m;
}; }

// ---------------- two-dimensional racing ----------------
let E9_ATK = 12;
// how often drivers try a move, per era (matched to the overtaking targets in calib.html)
const E9_ATKE = [[1950, 5.0], [1980, 5.0], [1985, 9.0], [1990, 5.0], [1995, 12], [2000, 9], [2005, 10], [2010, 2.4], [2015, 2.0], [2020, 1.2], [2022, 0.65]];
const e9AtkE = y => { let v = E9_ATKE[0][1]; for (const [k, m] of E9_ATKE) if (y >= k) v = m; return v; };
function e9SetPass(race, c, a) {
  c.lastPassOver = a.d.id; c.lastPassT = race.t; const X = e9C(c); X.bat = null; X.tu = race.t + 1.5; X.vs = null; X.stuck = 0;
  const key = c.d.id + a.d.id + c.laps; if ((c.player || a.player || c.fav || a.fav) && race.lastPass !== key && c.laps >= 1) { race.lastPass = key; race.msg(`⚔️ ${c.d.code} passes ${a.d.code}`, false); }
}
XPH.passCore = function (race, c, a, nd, v, dt, minGap) {
  if (!e9on('e92D') || race.sc || race.vsc || race.red || !race.e5 || a.pitT > 0 || c.pitT > 0 || c.laps < 0 || a.finished) return null;
  const T = e9Trk(race); if (!T) return null;
  const C = e9C(c), Aa = e9C(a), dy = Math.abs(C.y - Aa.y);
  if (dy >= 2.2 && nd > a.dist - minGap * 1.6 && C.bat && C.bat.id === a.d.id && race.t - C.bat.t0 < 20) { // side by side
    if (!C.bat || C.bat.id !== a.d.id) C.bat = { id: a.d.id, t0: race.t, res: 0 };
    const j = e5Idx(race, c), corner = T.cor[j] > 0.6, d = T.dir ? T.dir[j] : 1;
    if (corner && !C.bat.res) {
      C.bat.res = 1; const inside = Math.sign(C.y - Aa.y) === d, nose = c.dist - a.dist;
      if (inside ? nose > -5.5 : nose > 1) { Aa.yieldT = race.t + 1.2; if (!(typeof e10on === 'function' && e10on('e10Contact')) && Math.random() < 0.004 * (2 - ((c.d.craft || 80) + (a.d.craft || 80)) / 200) && typeof simCollision === 'function') simCollision(race, c, a); }
      else { C.vs = null; C.tgt = Aa.y; C.tu = race.t + 2; C.bat = null; C.cool = race.t + 3; return Math.min(nd, a.dist - minGap); } // has to back out
    }
    if (!corner && C.bat.res && c.dist < a.dist - 4) C.bat.res = 0; // a new corner, a new fight
    if (nd > a.dist + 0.5 && c.dist <= a.dist + 0.5) e9SetPass(race, c, a);
    return nd;
  }
  const pm = xh('passMul', race, c, a), mul = pm == null ? 1 : pm;
  if (mul === Infinity) { nd = Math.max(nd, a.dist + 0.5); e9SetPass(race, c, a); return nd; }
  nd = Math.min(nd, a.dist - minGap); // in line: stuck behind
  if (mul > 0 && race.t > C.cool && !(a.lastPassOver === c.d.id && race.t - a.lastPassT < 5) && race.leaderLap >= 0) {
    const delta = a.curLT - c.curLT + clamp(((c._sm || 1) - (a._sm || 1)) * c.curLT * 0.3, -0.6, 0.6), ease = 0.15 + (race.track.ot || 0.4) * 1.6;
    const p = dt * (0.015 + Math.max(0, delta) * 0.35) * ease * ((c.d.craft || 80) / (a.d.craft || 80)) * (c.dist < 400 ? 2 : 1) * mul * E9_ATK * e9AtkE(race.G.year) * (1 + Math.min(3, (C.stuck || 0) / 30)); // the old pass chance, now the chance to try a move
    if (delta > 0.2) C.stuck = (C.stuck || 0) + dt; // a faster car held up tries harder the longer it's stuck
    const jn = e5Idx(race, c); let ahd = -1; for (let q = 3; q < 40; q++) if (T.cor[(jn + q) % T.cor.length] > 0.6) { ahd = q; break; }
    if (delta > 0.02 && C.tu < race.t && T.cor[jn] < 0.35 && ahd > 0 && Math.random() < p) { // pull out of the wake: the inside of the next corner, if there's room
      const j = e5Idx(race, c); let s = 1; for (let q = 0; q < 40; q++) { const k = (j + q) % T.line.length; if (T.cor[k] > 0.6) { s = T.dir ? T.dir[k] : 1; break; } }
      if (Math.abs(Aa.y + s * 3) > 5.5) s = -s;
      C.side = s; C.vs = a; C.tgt = clamp(Aa.y + s * 3, -5.5, 5.5); C.tu = race.t + 6; C.bat = { id: a.d.id, t0: race.t, res: 0 }; C.sling = race.t + 2;
      if ((Aa.cov || -99) < race.t - 8 && Math.random() < 0.3 * ((a.d.craft || 80) / 85) * (a.e2 && a.e2.hard ? 1.5 : 1) * (typeof e11Def === 'function' ? e11Def(a.d) : 1)) { Aa.tgt = clamp(Aa.y + s * 2.5, -5.5, 5.5); Aa.tu = race.t + 2.5; Aa.cov = race.t; } // the defender covers (once)
    }
  }
  return nd;
};

// ---------------- energy and power unit model ----------------
function e9EraEnergy(G0, t) {
  const y = G0.year;
  if (y === 2009) return /mclaren|ferrari|renault|bmw|sauber/.test(String(t.id)) ? { P: 60, cap: 0.4, dep: 0.4, hv: 0.4 } : null;
  if (y === 2010 || y < 2009) return null;
  if (y <= 2013) return { P: 60, cap: 0.4, dep: 0.4, hv: 0.4 };
  if (y <= 2025) return { P: 120, cap: 4, dep: 4, hv: 4 };
  return { P: 350, cap: 4, dep: 9, hv: 8.5 };
}
const e9KgKm = y => y < 1958 ? 0.55 : y < 1966 ? 0.42 : y < 1983 ? 0.5 : y < 1989 ? 0.55 : y < 2010 ? 0.5 : y < 2014 ? 0.53 : y < 2019 ? 0.33 : y < 2026 ? 0.36 : 0.24;
const E9_MODE = { harvest: [0.45, 1.35], balanced: [1, 1], overtake: [1.7, 0.85] }; // deploy, harvest
hxChain('raceInit', race => {
  if (!race.e5) return; const G0 = race.G, T = race.e5.T, Tr = e9Trk(race), car = e5EraCar(G0.year);
  // fuel on board
  const kgLap = race.track.km * e9KgKm(G0.year) * 1.02;
  race.cars.forEach(c => { const X = e9C(c); X.fuel = kgLap * race.laps; X.kgLap = kgLap; X.y = (c.grid % 2 ? -1 : 1) * 2; });
  // battery: one balanced lap to find the average boost, so the era's lap times stay calibrated
  const E = e9EraEnergy(G0, Object.values(G0.teams)[0] || {});
  race.e9en = { P: E ? E.P : 0, k: E ? 0.33 * E.P / Math.max(100, car.P) : 0, norm: 1 };
  if (E) {
    const v = race.e5.ref.v, N = T.N, ds = T.ds; let soc = E.cap, num = 0, den = 0;
    for (let lap = 0; lap < 3; lap++) { let dep = 0, hv = 0; for (let j = 0; j < N; j++) { const dtj = ds / v[j]; let b = 0; if (Tr.sw[j] > 0.5 && dep < E.dep && soc > 0) { const e = E.P * dtj / 1000; soc -= e; dep += e; b = 1; } if (Tr.brk[j] && hv < E.hv) { const h = E.P * 1.2 * dtj / 1000; soc = Math.min(E.cap, soc + h); hv += h; } if (lap === 2) { num += (1 + race.e9en.k * b * Tr.sw[j]) * dtj; den += dtj; } } }
    race.e9en.norm = den ? num / den : 1;
    race.cars.forEach(c => { const X = e9C(c), Ec = e9EraEnergy(G0, c.t); X.E = Ec; X.soc = Ec ? Ec.cap : 0; });
  }
});
hxChain('onLap', (race, c) => {
  const X = e9C(c); X.lapDep = 0; X.lapHv = 0;
  if (e9on('e9Energy') && !race.refuel && X.kgLap) X.fuel = Math.max(0, X.fuel - X.kgLap * (race.sc ? 0.45 : race.vsc ? 0.6 : c.mode === 'push' ? 1.08 : c.mode === 'save' ? 0.9 : 1));
});
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const X = e9C(c);
  if (e9on('e9Energy')) {
    if (!race.refuel && X.kgLap) a += X.fuel * 0.03 * (race.track.base || 90) / 90 - 2.0 * (1 - c.laps / race.laps); // fuel weight replaces the old fixed fuel term
    if (race.e9en && race.e9en.P && typeof ersK === 'function') { if (c.ers === 'overtake' && c.battery > 0) a += 0.35 * ersK(race, c).dmul; if (c.ers === 'harvest') a -= 0.25; } // the battery now works along the lap
  }
  // tyre model 2.0: thin tread and hot pressures, instead of the fixed cliff
  if (e9on('e9Tyre') && e5Heat() && c.e5 && 'SMH'.includes(c.tyre)) {
    a -= Math.max(0, c.wear - 0.8) * 30;
    a += c.wear > 0.7 ? Math.pow((c.wear - 0.7) / 0.3, 2) * 1.2 : 0;
    const over = e9HotPsi(race, c) - e9OptPsi(race, c); if (over > 0.8) a += Math.min(0.6, (over - 0.8) * 0.06);
  }
  return a;
}; }

// ---------------- tyre model 2.0 ----------------
function e9OptPsi(race, c) { const y = race.G.year; return (y >= 2011 ? 22 : 18) + 2.3; }
function e9HotPsi(race, c) { const y = race.G.year, p0 = (y >= 2011 ? 22 : 18) + ((c.e7 && c.e7.p) || 0) * 1.2; return p0 + ((c.e5 ? c.e5.tc : 90) - 25) * 0.03; }
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); if (!e9on('e9Tyre') || !c.e9) return r; return r * clamp(c.e9.r || 1, 0.7, 1.8); }; })(Race.prototype.wearRate);
// pit wall: battery and hot pressures in the tyre tooltip
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments); if (!h || !c) return h;
  try {
    const R = typeof RACE !== 'undefined' ? RACE : null; if (!R) return h;
    if (e9on('e9Tyre')) h = h.replace(/title="([^"]*)"/, (m, t) => `title="${t} · hot pressure ${e9HotPsi(R, c).toFixed(1)} psi (best ${e9OptPsi(R, c).toFixed(1)})"`);
    const X = c.e9; if (e9on('e9Energy') && X && X.E) h += ` <span class="e9bt" title="Battery ${Math.round(X.soc / X.E.cap * 100)}% of ${X.E.cap} MJ${X.clip ? ' · clipping on the straights' : ''}">⚡${Math.round(X.soc / X.E.cap * 100)}%</span>`;
  } catch (e) { }
  return h;
}; })(e5TempTxt);

// one pass per step for the lateral position, the battery and the tyres
hxChain('onStep', (race, dt) => {
  if (!race.started || !race.e5) return; const T = e9Trk(race); if (!T) return; const F = e9F(race), en = F.en && race.e9en && race.e9en.P, caut = race.sc || race.vsc || race.red;
  for (const c of race.cars) {
    if (c.out || c.finished) continue; const X = e9C(c), j = c._e9j != null ? c._e9j : e5Idx(race, c);
    // position across the track
    if (F.d2) {
      if (c.pitT > 0) X.y = -6;
      else {
        if (X.vs && X.tu > race.t && X.side) { const P = e9C(X.vs); let ty = P.y + X.side * 3; if (Math.abs(ty) > 5.6) { X.side = -X.side; ty = P.y + X.side * 3; } X.tgt = clamp(ty, -5.6, 5.6); if (X.vs.out || X.vs.pitT > 0 || X.vs.dist < c.dist - 8) { X.vs = null; X.tu = 0; } }
        const tgt = caut ? T.line[j] * 0.5 : X.tu > race.t && X.tgt != null ? X.tgt : T.line[j];
        X.y += clamp(tgt - X.y, -2.8 * dt, 2.8 * dt);
      }
    }
    // battery: harvest under braking, deploy on the straights
    const E = X.E;
    if (en && E) {
      if (c.pitT > 0 || caut) { X.boost = 0; X.soc = Math.min(E.cap, X.soc + E.P * 0.3 * dt / 1000); }
      else {
        const M = E9_MODE[c.ers] || E9_MODE.balanced; X.boost = 0;
        if (T.sw[j] > 0.5) { const e = E.P * M[0] * dt / 1000; if (X.soc >= e && X.lapDep < E.dep * Math.min(1.5, M[0])) { X.soc -= e; X.lapDep += e; X.boost = M[0]; } else X.clip = (X.clip || 0) + dt; if (c.ers === 'harvest') X.boost -= 0.15; }
        if (T.brk[j] && X.lapHv < E.hv * M[1]) { const h = E.P * 1.2 * M[1] * dt / 1000; X.soc = Math.min(E.cap, X.soc + h); X.lapHv += h; }
      }
      c.battery = Math.round(X.soc / E.cap * 100);
    } else X.boost = 0;
    // tyres: sliding and a thinning tread
    if (F.ty && c.e5 && !(c.pitT > 0)) {
      const thin = Math.max(0, c.wear - 0.55), inst = 1 + (X.loss || 0) * 1.4 * (T.as[j] > 0.05 ? 1 : 0.3) + thin * 0.8;
      X.r += (inst - X.r) * Math.min(1, dt / Math.max(20, c.curLT || 90));
      if (F.heat && thin > 0 && 'SMH'.includes(c.tyre)) c.e5.ts += thin * 60 * Math.min(1, dt / 4);
    }
  }
});

// ---------------- calibration ----------------
function calSeedRun(seed) { if (typeof G !== 'undefined' && G && seed != null) G.e9seed = seed; return calRunRace(); }
