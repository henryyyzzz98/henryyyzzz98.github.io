// ===================== RACE ENGINE 3.0: CORE MODELS =====================
// Three physical models under the existing engine, plus a speed budget. Switches: HQ ▸ Menu ▸ Simulation settings ▸
// "Race engine 3.0".
//  · Track model: every circuit is cut into 200 pieces from its map geometry; each piece's curvature gives a corner
//    radius in metres. A quasi-steady lap simulation (corner speed limit, then acceleration and braking passes) gives
//    every car a speed trace around the lap. Cars really are quick on the straights and slow in the corners, gaps
//    open and close where they should, and passes happen mostly in braking zones at the end of straights.
//  · Car performance model: each car is mass, power, drag, downforce, mechanical grip and braking, set by the era
//    (from 1950s cigar cars to 2026 active aero) and by the team (aero, chassis, engine, design concept). The lap
//    simulation decides how much each matters at each circuit, replacing the old fixed circuit weighting.
//  · Tyre heat model: surface and core temperatures for every tyre set, heated by cornering load, braking, pushing,
//    sliding and dirty air, cooled by the air and the straights. Each compound has a working window: outside it the
//    car loses grip; a hot core blisters and wears faster; a cold surface grains. Tyre blankets by era.
//  · Speed budget: a frame never spends more than ~9 ms simulating; predictions only run while their tab is open;
//    repeated rule look-ups are cached per race.

Object.assign(SIM_DEF, { e5Track: true, e5Car: true, e5Heat: true });
SIM_UI.push(['Race engine 3.0', [
  ['e5Track', 'Track model: corner-by-corner lap simulation', 'bool'], ['e5Car', 'Car performance model (downforce, drag, grip, power, braking)', 'bool'],
  ['e5Heat', 'Tyre heat model (surface and core temperatures)', 'bool']]]);
const e5 = k => !!simC(k);
function e5Heat() { return typeof simC === 'function' && !!simC('e5Heat'); }
const E5_N = 200;
// tyre temperature when a fresh set leaves the pits: blankets by era (Race engine 3.1 "Tyre warmers by era")
function e5Warm(G0, air) {
  const y = G0 ? G0.year : 2026;
  if (typeof simC === 'function' && simC('e6Warm') === false) return y >= 1990 ? { ts: 80, tc: 75 } : { ts: air + 5, tc: air };
  if (y < 1987) return { ts: air + 5, tc: air };           // no tyre warmers
  if (y < 1993) return { ts: 65, tc: 55 };                  // early, patchy warmers
  if (y < 2022) return { ts: 95, tc: 85 };                  // full blankets (around 100°C)
  return { ts: 72, tc: 65 };                                // 2022+: blankets limited to 70°C
}

// ---------------- era reference cars ----------------
// m kg, P kW, kD drag and kL downforce in N per (m/s)², mu tyre grip, b brake factor
const E5_ERA = [
  [1950, { m: 750, P: 220, kD: 0.45, kL: 0.0, mu: 1.0, b: 0.9 }], [1962, { m: 500, P: 150, kD: 0.38, kL: 0.0, mu: 1.1, b: 0.95 }],
  [1966, { m: 520, P: 270, kD: 0.42, kL: 0.1, mu: 1.15, b: 1.0 }], [1969, { m: 540, P: 320, kD: 0.55, kL: 0.8, mu: 1.25, b: 1.0 }],
  [1978, { m: 590, P: 360, kD: 0.7, kL: 2.2, mu: 1.4, b: 1.05 }], [1983, { m: 540, P: 520, kD: 0.75, kL: 1.8, mu: 1.45, b: 1.1 }],
  [1989, { m: 500, P: 480, kD: 0.75, kL: 2.0, mu: 1.5, b: 1.15 }], [1995, { m: 595, P: 520, kD: 0.72, kL: 2.2, mu: 1.5, b: 1.2 }],
  [2005, { m: 600, P: 680, kD: 0.7, kL: 2.6, mu: 1.6, b: 1.25 }], [2009, { m: 605, P: 560, kD: 0.62, kL: 2.2, mu: 1.6, b: 1.25 }],
  [2014, { m: 691, P: 600, kD: 0.7, kL: 2.4, mu: 1.6, b: 1.25 }], [2017, { m: 728, P: 700, kD: 0.85, kL: 3.2, mu: 1.8, b: 1.3 }],
  [2022, { m: 798, P: 740, kD: 0.8, kL: 3.0, mu: 1.8, b: 1.3 }], [2026, { m: 768, P: 750, kD: 0.65, kL: 2.6, mu: 1.75, b: 1.3 }]];
function e5EraCar(y) {
  let a = E5_ERA[0], b = E5_ERA[E5_ERA.length - 1];
  for (let i = 0; i < E5_ERA.length - 1; i++) if (y >= E5_ERA[i][0] && y <= E5_ERA[i + 1][0]) { a = E5_ERA[i]; b = E5_ERA[i + 1]; break; }
  if (y > b[0]) a = b; const f = b[0] === a[0] ? 0 : clamp((y - a[0]) / (b[0] - a[0]), 0, 1), o = {};
  Object.keys(a[1]).forEach(k => o[k] = a[1][k] + (b[1][k] - a[1][k]) * f);
  if (y >= 1978 && y <= 1982) { o.kL *= 1.15; } // ground-effect peak
  return o;
}
// a team's car: the era car scaled by aero, chassis, engine power and design concept
function e5CarOf(G0, t) {
  const E = e5EraCar(G0.year), aero = t.aero || 80, ch = t.chassis || 80;
  let pw = 80; try { pw = teamPower(G0, t); } catch (e) { }
  let con = 0.5; try { if (typeof e2Concept === 'function') con = e2Concept(G0, t); } catch (e) { }
  return { m: E.m, P: E.P * (1 + (pw - 80) * 0.006), kD: E.kD * (1 + (con - 0.5) * 0.25) * (1 - (aero - 80) * 0.002), kL: E.kL * (1 + (aero - 80) * 0.007) * (1 + (con - 0.5) * 0.2), mu: E.mu * (1 + (ch - 80) * 0.0025), b: E.b * (1 + (ch - 80) * 0.002) };
}

// ---------------- track model ----------------
const E5_TRK = {};
function e5Track(track) {
  const key = (track.geoKey || track.id) + ':' + (track.km || 5) + ':' + (track.base || 90);
  if (E5_TRK[key]) return E5_TRK[key];
  const g = trackGeometry(track), N = E5_N, L = (track.km || 5) * 1000, ds = L / N, hd = [];
  const M = N * 4; for (let j = 0; j < M; j++) hd.push(pointAt(g, j / M)[2]);
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const k4 = []; for (let j = 0; j < M; j++) k4.push(wrap(hd[(j + 2) % M] - hd[(j - 2 + M) % M]) / (4 * L / M));
  const kap = []; for (let i = 0; i < N; i++) { let s = 0; for (let q = -3; q <= 4; q++) s += k4[(i * 4 + q + M) % M]; kap.push(Math.abs(s / 8)); }
  const ks = kap.map((_, i) => (kap[(i - 1 + N) % N] + 2 * kap[i] + kap[(i + 1) % N]) / 4);
  const R0 = ks.map(k => clamp(k > 1e-6 ? 1 / k : 5000, 12, 5000));
  // the map outline is smoothed, so its corners are too open: tighten them until a modern car laps in the circuit's
  // reference time (track.base), which brings corner speeds and top speeds into a realistic range
  const car = e5EraCar(2024), want = track.base || 90; let lo = 0.03, hi = 3, R = R0;
  const ex = typeof e5TrackExtra === 'function' ? e5TrackExtra(track, N, ds) || {} : {};
  for (let it = 0; it < 26; it++) { const s = Math.sqrt(lo * hi); R = R0.map(r => clamp(r * s, 10, 5000)); const t = e5Lap(Object.assign({ N, ds, R }, ex), car).t; if (t > want) lo = s; else hi = s; }
  return E5_TRK[key] = Object.assign({ N, L, ds, R }, ex);
}
// quasi-steady lap: corner limits, then forward (power) and backward (brakes) passes
function e5Lap(T, car) {
  const { N, ds, R } = T, g = 9.81, vmax = 120, vc = new Float64Array(N), v = new Float64Array(N);
  for (let j = 0; j < N; j++) { const den = car.m - car.mu * car.kL * R[j]; vc[j] = den > 1 ? Math.min(vmax, Math.sqrt(car.mu * g * R[j] * car.m / den)) : vmax; }
  let j0 = 0; for (let j = 1; j < N; j++) if (vc[j] < vc[j0]) j0 = j;
  v.fill(vmax);
  let cur = vc[j0];
  for (let q = 0; q <= N; q++) { const j = (j0 + q) % N; cur = Math.min(cur, vc[j]); v[j] = cur; const a = Math.max(0, Math.min(car.P * 1000 / Math.max(cur, 5) - car.kD * cur * cur, car.mu * (car.m * g + car.kL * cur * cur)) / car.m); cur = Math.sqrt(cur * cur + 2 * a * ds); }
  cur = vc[j0];
  for (let q = 0; q <= N; q++) { const j = (j0 - q + N) % N; cur = Math.min(cur, v[j]); v[j] = cur; const a = (car.b * car.mu * (car.m * g + car.kL * cur * cur) + car.kD * cur * cur) / car.m; cur = Math.sqrt(cur * cur + 2 * a * ds); }
  let t = 0, H = 0, lat = 0; for (let j = 0; j < N; j++) { t += ds / v[j]; H += 1 / v[j]; lat += v[j] * v[j] / R[j] / g; }
  return { v, t, H: H / N, lat: lat / N };
}
// braking zones at the end of straights = the overtaking spots
function e5Spots(T, v) {
  const N = T.N, s = new Uint8Array(N);
  for (let j = 0; j < N; j++) {
    let run = 0; for (let q = 1; q <= 30; q++) { if (v[(j - q + N) % N] >= v[j] * 0.97 && v[(j - q + N) % N] > 60) run++; else break; }
    const drop = Math.min(v[(j + 3) % N], v[(j + 5) % N]) < v[j] * 0.8;
    if (run * T.ds > 350 && drop) for (let q = 0; q < 6; q++) s[(j + q) % N] = 1;
  }
  return s;
}

// ---------------- car performance model in the lap time ----------------
// the old engine scored a car on the circuit with fixed downforce/power weights; the model replaces that score with
// one from the lap simulation, keeping the same overall spread so the eras stay calibrated
const E5_CS = {};
function e5Scores(G0, track) {
  const teams = Object.values(G0.teams || {}).filter(t => t && t.id); if (teams.length < 2) return null;
  const key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90) + ':' + teams.map(t => { let pw = 0; try { pw = teamPower(G0, t); } catch (e) { } return t.id + ':' + (t.aero || 0) + ':' + (t.chassis || 0) + ':' + pw; }).join(',') + ':' + (G0.dice ? 'd' : '');
  if (E5_CS[key]) return E5_CS[key];
  const T = e5Track(track), old = teams.map(t => carScore(G0, t, track)), lap = teams.map(t => e5Lap(T, e5CarOf(G0, t)).t);
  const mo = old.reduce((a, b) => a + b, 0) / old.length, so = Math.sqrt(old.reduce((a, b) => a + (b - mo) ** 2, 0) / old.length) || 1;
  const ml = lap.reduce((a, b) => a + b, 0) / lap.length, sl = Math.sqrt(lap.reduce((a, b) => a + (b - ml) ** 2, 0) / lap.length) || 1;
  const map = {}; teams.forEach((t, i) => { map[t.id] = { cs: old[i], model: mo - (lap[i] - ml) / sl * so }; });
  const ks = Object.keys(E5_CS); if (ks.length > 300) ks.slice(0, 150).forEach(k => delete E5_CS[k]);
  return E5_CS[key] = map;
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (e5('e5Car') && G0 && c && c.t && c.t.id && track && track.base) {
      const S = e5Scores(G0, track), x = S && S[c.t.id];
      if (x) lt += track.base * (x.cs - x.model) * 0.0011;
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- race set-up: speed traces ----------------
hxChain('raceInit', race => {
  E5_DRS = null;
  if (!e5('e5Track') && !e5('e5Heat')) { race.e5 = null; return; }
  const T = e5Track(race.track), G0 = race.G, ref = e5Lap(T, e5EraCar(G0.year)), byTeam = {};
  race.e5 = { T, ref, spots: e5Spots(T, ref.v), vmax: Math.max(...ref.v), latRef: ref.lat || 1 };
  const blank = G0.year >= 1990; // tyre blankets
  const tT = race.e3 ? race.e3.tT : race.e2 ? race.e2.trackT : 32;
  race.cars.forEach(c => {
    const P = byTeam[c.t.id] || (byTeam[c.t.id] = e5Lap(T, e5CarOf(G0, c.t)));
    const W0 = e5Warm(G0, tT); c.e5 = { v: P.v, H: P.H, ts: W0.ts, tc: W0.tc, tsE: W0.ts, blis: false, cold: false, rd: {} };
  });
});

// ---------------- speed along the lap ----------------
const e5Idx = (race, c) => { const L = race.L, p = (((c.dist % L) + L) % L) / L; return Math.min(E5_N - 1, Math.floor(p * E5_N)); };
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0) return m;
  const E = race.e5, C = c.e5; if (!E || !C || !e5('e5Track') || race.sc || race.vsc || race.red || c.pitT > 0 || c.dist < 0) return m;
  return m * C.v[e5Idx(race, c)] * C.H;
}; }
// passes happen in the braking zones at the end of straights
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m;
  const E = race.e5; if (!E || !e5('e5Track') || race.leaderLap < 1) return m;
  const j = e5Idx(race, c), old = race.G.year < 1983; // slipstream eras: passes still happened in fast corners
  if (E.spots[j]) return m * (old ? 1.4 : 1.7); if (E.ref.v[j] < E.vmax * 0.55) return m * (old ? 0.8 : 0.5); return m;
}; }

// ---------------- tyre heat model ----------------
const E5_WIN = { S: 95, M: 105, H: 115, I: 70, W: 60 }; // centre of the surface working window, °C (±10 is the window)
hxChain('onStep', (race, dt) => {
  const E = race.e5; if (!E || !e5('e5Heat') || !race.started) return;
  const tT = race.e3 ? race.e3.tT : race.e2 ? race.e2.trackT : 32, air = race.e3 ? race.e3.air : tT - 10, T = E.T, ord = race._ord, ix = new Map();
  if (ord) ord.forEach((x, i) => ix.set(x, i));
  for (const c of race.cars) {
    const C = c.e5; if (!C || c.out || c.finished) continue;
    if (c.pitT > 0) { const W0 = e5Warm(race.G, air); C.ts = W0.ts; C.tc = W0.tc; C.tsE = W0.ts; continue; }
    const j = e5Idx(race, c), v = C.v[j], lat = v * v / T.R[j] / 9.81 / E.latRef, brk = C.v[(j + 1) % T.N] < v * 0.93 ? 1 : 0;
    let tgt = tT + 36 + 26 * lat + 10 * brk + (c.mode === 'push' ? 8 : c.mode === 'save' ? -6 : 0) + c.wear * 12 - race.wet * 45;
    if (race.sc || race.vsc) tgt = tT + 25 - race.wet * 30;
    if (c.e2 && c.e2.def) tgt += 4;
    if (ord) { const i = ix.has(c) ? ix.get(c) : -1, a = i > 0 ? ord[i - 1] : null; if (a && (a.dist - c.dist) / (race.L / Math.max(1, c.curLT)) < 1.0) tgt += 6; } // sliding in dirty air
    C.ts += (tgt - C.ts) * Math.min(1, dt / 4); C.tc += (C.ts - C.tc) * Math.min(1, dt / 45); C.tsE += (C.ts - C.tsE) * Math.min(1, dt / 20);
  }
});
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const C = c.e5; if (!C || !race.e5 || !e5('e5Heat')) return a;
  const w = E5_WIN[c.tyre] || 100, off = Math.abs(C.tsE - w) - 10;
  if (off > 0) a += Math.min(1.5, off * 0.02 * (C.tsE < w ? 1.3 : 1)); // out of the window: cold tyres are worse than hot ones
  return a;
}; }
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments); const C = c.e5; if (!C || !this.e5 || !e5('e5Heat')) return r;
  const w = E5_WIN[c.tyre] || 100;
  if (C.tc > w + 12) r *= 1 + (C.tc - w - 12) * 0.025; // hot core: blistering
  if (C.tsE < w - 15 && 'SMH'.includes(c.tyre)) r *= 1.08; // cold surface: graining
  return r;
}; })(Race.prototype.wearRate);
hxChain('onLap', (race, c, n) => {
  const C = c.e5; if (!C || !race.e5 || !e5('e5Heat') || c.out || c.finished || race.sc) return;
  const w = E5_WIN[c.tyre] || 100, loud = c.player || c.fav;
  if (C.tc > w + 20 && !C.blis) { C.blis = true; if (loud) race.msg(`🔥 ${c.d.code}: blistering — the tyre core is at ${Math.round(C.tc)}°C`, false); if (c.player && typeof radio === 'function' && !C.rd.b) { C.rd.b = 1; radio(race, c, 'The rears are blistering, I can see bubbles.', [['Back off to cool them', 'e3cool'], ['Push on', 'e3atk']]); } }
  if (C.tc < w + 12) C.blis = false;
  if (C.tsE < w - 18 && !C.cold && c.age >= 2 && race.wet < 0.2) { C.cold = true; if (loud) race.msg(`🧊 ${c.d.code} can't get the ${TYRES[c.tyre].name}s into the window (${Math.round(C.tsE)}°C) — graining`, false); }
  if (C.tsE > w - 12) C.cold = false;
});
// tyre temperatures on the pit wall
function e5TempTxt(c) { const C = c && c.e5; if (!C || !e5('e5Heat')) return ''; const w = E5_WIN[c.tyre] || 100, d = C.tsE - w; return `<span class="e5tt ${d > 10 ? 'hot' : d < -10 ? 'cold' : 'ok'}" title="Tyre surface ${Math.round(C.tsE)}°C, core ${Math.round(C.tc)}°C · window ${w - 10}–${w + 10}°C">${Math.round(C.tsE)}°</span>`; }

// ---------------- speed budget ----------------
// DRS legality is looked up for every car in every step; it can't change during a race, so cache it per race
let E5_DRS = null;
drsOn = (function (prev) { return function (G0) { if (E5_DRS && E5_DRS.g === G0) return E5_DRS.v; const v = prev.apply(this, arguments); if (typeof RACE !== 'undefined' && RACE && RACE.G === G0 && RACE.started) E5_DRS = { g: G0, v }; return v; }; })(drsOn);

// ---------------- calibration targets (read by calib.html) ----------------
// approximate real values per 5-year era: retirements per start, overtakes per race (racing laps), Safety Cars and
// VSCs per race, median winning margin (s)
const CAL_TARGETS = {
  1950: { dnf: 0.50, ps: 22, sc: 0, vsc: 0, margin: 60 }, 1955: { dnf: 0.52, ps: 22, sc: 0, vsc: 0, margin: 50 }, 1960: { dnf: 0.48, ps: 22, sc: 0, vsc: 0, margin: 35 },
  1965: { dnf: 0.50, ps: 22, sc: 0, vsc: 0, margin: 30 }, 1970: { dnf: 0.43, ps: 25, sc: 0, vsc: 0, margin: 20 }, 1975: { dnf: 0.45, ps: 30, sc: 0, vsc: 0, margin: 18 },
  1980: { dnf: 0.49, ps: 32, sc: 0, vsc: 0, margin: 15 }, 1985: { dnf: 0.51, ps: 27, sc: 0, vsc: 0, margin: 20 }, 1990: { dnf: 0.49, ps: 18, sc: 0, vsc: 0, margin: 20 },
  1995: { dnf: 0.45, ps: 15, sc: 0.3, vsc: 0, margin: 18 }, 2000: { dnf: 0.36, ps: 12, sc: 0.4, vsc: 0, margin: 15 }, 2005: { dnf: 0.24, ps: 12, sc: 0.45, vsc: 0, margin: 12 },
  2010: { dnf: 0.19, ps: 42, sc: 0.5, vsc: 0, margin: 6 }, 2015: { dnf: 0.18, ps: 25, sc: 0.45, vsc: 0.45, margin: 8 }, 2020: { dnf: 0.13, ps: 35, sc: 0.55, vsc: 0.45, margin: 7 },
  2025: { dnf: 0.135, ps: 30, sc: 0.6, vsc: 0.4, margin: 7 }
};
// one race run without the user interface, for the calibration suite (works on the game loaded inside calib.html)
function calRunRace() {
  startWeekend(); A.autorace();
  if (WK.stage === 'sprint') { cancelAnimationFrame(raf); RACE.started = true; let k = 0; while (!RACE.done && k++ < 3e6) { RACE.step(0.25); RACE.events.length = 0; } finishRace(); A.toquali(true); A.autorace(); }
  if (WK.stage !== 'race') A.startrace(true);
  cancelAnimationFrame(raf); RACE.started = true;
  const t0 = performance.now(); let n = 0; while (!RACE.done && n++ < 3e6) { RACE.step(0.25); RACE.events.length = 0; }
  const ms = performance.now() - t0, R = RACE, crash = /crash|collision|accident|wall|barrier|gravel|spun|spin|contact|tyre|puncture/i;
  const outs = R.cars.filter(c => c.out && !/^Eliminated/.test(c.out)), res = R.result.filter(r => r.time != null);
  const o = { st: R.cars.length, dnf: outs.length, cr: outs.filter(c => crash.test(c.out)).length, sc: R.e2 ? R.e2.sc : 0, vsc: R.e2 ? R.e2.vsc : 0, ps: R.e2 ? R.e2.ps : 0, lc: R.e4 ? R.e4.lc : 0,
    margin: res.length > 1 ? res[1].time - res[0].time : null, usStep: ms / Math.max(1, n) * 1000 };
  finishRace(); if (A.tohq) A.tohq(); return o;
}
// link to the calibration suite from the simulation settings
simPanel = (function (prev) { return function () { const h = prev.apply(this, arguments); return typeof h === 'string' ? h + '<div class="small" style="margin-top:10px">🧪 <a href="calib.html" target="_blank" rel="noopener">Open the engine calibration suite</a> — simulates every era and checks it against real F1 history (your saves are not touched).</div>' : h; }; })(simPanel);
