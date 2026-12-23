// ===================== RACE ENGINE 5.0: CORE MODELS =====================
// A major update to the core of the engine. Switch: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.0".
// With the switch off, the game runs the Classic engine (4.9) unchanged.
//  · Lap-time physics: a car's pace on a circuit is its own corner-by-corner lap simulation, used as it is. The 3.0 model
//    squeezed those laps back to the old score's spread; 5.0 doesn't, so the gaps between cars, and how they change from
//    one circuit to the next, come out of the simulation. Three calibration layers are retired while it is on: the team
//    pace multipliers (4.3), the field compression (4.7) and the era table of leader cruising (4.6), which becomes a
//    rule. The qualifying compression (4.8) stays until the 5.1 driver model.
//  · Car made of parts: every car is downforce, drag, mechanical grip, power, mass and braking. Each team's parts are
//    set once at the start of the season so its average pace matches the real season; after that only upgrades move
//    them. Aerodynamicist specialties and cooling levels change specific parts instead of adding lap time.
//  · Tyre model 2.0: each tyre supplier and era has its own compounds (how far apart they are, how they degrade, where
//    the cliff is and how easily they grain). Wear depends on the energy the circuit puts through the tyres. Graining
//    is a phase: it costs time for a few laps, then the tyre cleans up.
//  · Racing and overtaking: a driver pulls out to pass only when the tow, DRS and his pace advantage will bring him
//    alongside before the next braking zone (with a little more for a late braker). No random attempt rate per era.

Object.assign(SIM_DEF, { e50Core: true });
SIM_UI.push(['Race engine 5.0', [['e50Core', '5.0 core models — physics lap times, car parts, tyre model 2.0, overtaking (off = Classic engine)', 'bool']]]);
function e50() { try { return !!simC('e50Core'); } catch (e) { return false; } }
// the calibration layers the core replaces
const E50_OFF = { e12TP: 1, e16Gaps: 1 }; // (the 4.8 qualifying compression stays until the 5.1 driver model: most of the qualifying spread comes from the driver and run terms)
simC = (function (prev) { return function (k) { if (E50_OFF[k] && prev('e50Core')) return false; return prev.apply(this, arguments); }; })(simC);

// ---------------- car made of parts ----------------
const E50_SPEC = { floor: { kL: 1.03, kD: 0.985 }, wings: { kL: 1.04, kD: 1.03 }, cooling: { kD: 0.985 } }; // aerodynamicist specialties
const E50_COOL = { open: 1.03, std: 1, tight: 0.975 }; // drag of each cooling level
let E50_CARRAW = false; // true while the team calibration is being solved
function e50Cal(G0) { return G0.e50cal && G0.e50cal.y === G0.year && G0.e50cal.v === 18 ? G0.e50cal : (G0.e50cal = { y: G0.year, v: 18, s: {} }); } // v18: the 5.0.2 target
e5CarOf = (function (prev) { return function (G0, t) {
  const car = prev.apply(this, arguments);
  if (!e50() || !G0 || !t) return car;
  const o = Object.assign({}, car);
  try {
    if (typeof e18TeamSpec === 'function') { const sp = e18TeamSpec(G0, t.id), m = sp && E50_SPEC[sp]; if (m) { if (m.kL) o.kL *= m.kL; if (m.kD) o.kD *= m.kD; } }
    if (!E50_CARRAW) { const s = e50TeamCal(G0, t); if (s) { o.mu *= 1 + s; o.P *= 1 + s * 1.2; o.kL *= 1 + s * 0.8; } }
  } catch (e) { }
  return o;
}; })(e5CarOf);
function e50Cool(G0, c) { if (!e50() || typeof e18Cool !== 'function' || !simC('e18Cool')) return 1; try { return E50_COOL[e18Cool(c)] || 1; } catch (e) { return 1; } }
// the reference circuits the season pace is matched on: every circuit of the season's calendar
function e50RefTracks(G0) { const cal = (G0.cal || []).map(id => TRACK_BY_ID[id]).filter(Boolean); return cal.filter((t, i, a) => a.indexOf(t) === i); } // 5.0.1: the whole calendar (5.0 used three circuits)
// a team's season calibration: one number s that scales grip, power and downforce together, solved so the team's
// average lap on the reference circuits sits where the Classic engine put it: the rating gap with the 4.7 field spread,
// times the 4.3 pace table where the season has one. Ratings keep the team's character from circuit to circuit.
function e50TeamCal(G0, t) {
  const C = e50Cal(G0); if (C.s[t.id] != null) return C.s[t.id];
  e50SolveCal(G0); return C.s[t.id] != null ? C.s[t.id] : 0;
}
function e50SolveCal(G0) {
  const C = e50Cal(G0), teams = Object.values(G0.teams || {}).filter(x => x && x.id), trk = e50RefTracks(G0); if (teams.length < 2 || !trk.length) { teams.forEach(x => C.s[x.id] = 0); return; }
  E50_CARRAW = true;
  try {
    const T = trk.map(k => e5Track(k));
    const lapOf = (t, s) => { const base = e5CarOf(G0, t); const car = Object.assign({}, base, { mu: base.mu * (1 + s), P: base.P * (1 + s * 1.2), kL: base.kL * (1 + s * 0.8) }); return T.reduce((a, Tk) => a + e5Lap(Tk, car).t / (Tk.L / 1000), 0) / T.length; };
    const raw = teams.map(t => lapOf(t, 0)), mRaw = raw.reduce((a, b) => a + b, 0) / raw.length;
    // targets, relative to the field mean
    const TP = typeof E12_TP !== 'undefined' ? E12_TP : {}, haveTP = teams.filter(t => TP[G0.year + '#' + t.id]).length >= teams.length * 0.6;
    let tgt;
    // 5.0.2: the 4.3 pace table is a correction on top of the rating gap (it was fitted to each season's points with the
    // ratings in place), so the target is the rating gap of the Classic engine (with the 4.7 field spread) times the table
    const cs = teams.map(t => trk.reduce((a, tr) => a + carScore(G0, t, tr), 0) / trk.length), mcs = cs.reduce((a, b) => a + b, 0) / cs.length;
    const kS = typeof E16_SPREAD !== 'undefined' && typeof e14Era === 'function' ? e14Era(E16_SPREAD, G0.year) : 1;
    tgt = cs.map(x => 1 - (x - mcs) * 0.0011 * kS);
    if (haveTP) { const k = teams.map(t => TP[G0.year + '#' + t.id] || 1.008), m = k.reduce((a, b) => a + b, 0) / k.length; tgt = tgt.map((x, i) => x * k[i] / m); }
    // 5.0.2: the pace table was fitted to points, which can't see how far ahead the winner was; where the winning
    // margins say the field was more (or less) spread out than that, the gaps are widened (or narrowed) to match them,
// checked season by season with bootstrap intervals on the median margin
    { const kR = e14Era(E50_RSP, G0.year); if (kR !== 1) { const m = tgt.reduce((a, b) => a + b, 0) / tgt.length; tgt = tgt.map(x => m + (x - m) * kR); } }
    teams.forEach((t, i) => {
      const want = tgt[i] * mRaw; let lo = -0.25, hi = 0.25;
      for (let it = 0; it < 22; it++) { const s = (lo + hi) / 2; if (lapOf(t, s) > want) lo = s; else hi = s; }
      C.s[t.id] = +((lo + hi) / 2).toFixed(5);
    });
  } finally { E50_CARRAW = false; }
}

// ---------------- lap-time physics ----------------
// the car term of the lap time becomes the simulated lap against the field's mean lap, as it is
const E50_CS = {};
e5Scores = (function (prev) { return function (G0, track) {
  const S = prev.apply(this, arguments);
  if (!e50() || !S) return S;
  const teams = Object.values(G0.teams || {}).filter(t => t && t.id && S[t.id]);
  const key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90) + ':' + teams.map(t => { const k = e5CarOf(G0, t); return t.id + ':' + k.mu.toFixed(4) + ':' + k.P.toFixed(1) + ':' + k.kL.toFixed(3) + ':' + k.kD.toFixed(3); }).join(',');
  if (E50_CS[key]) return E50_CS[key];
  const T = e5Track(track), lap = teams.map(t => e5Lap(T, e5CarOf(G0, t)).t), ml = lap.reduce((a, b) => a + b, 0) / lap.length;
  const cm = teams.reduce((a, t) => a + S[t.id].cs, 0) / teams.length, out = {};
  teams.forEach((t, i) => { out[t.id] = { cs: S[t.id].cs, model: cm - (lap[i] / ml - 1) / 0.0011, lap: lap[i], ml }; });
  const ks = Object.keys(E50_CS); if (ks.length > 300) ks.slice(0, 150).forEach(k => delete E50_CS[k]);
  return E50_CS[key] = out;
}; })(e5Scores);
// cooling level: more or less drag for this car, from the same lap simulation
const E50_CL = new Map();
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && !o.quali && e50() && c && c.t && track && typeof WK !== 'undefined' && WK && WK.track === track) {
      const k = e50Cool(G0, c); if (k !== 1) {
        const key = G0.year + ':' + (track.geoKey || track.id) + ':' + c.t.id + ':' + k; let d = E50_CL.get(key);
        if (d == null) { const T = e5Track(track), car = e5CarOf(G0, c.t), a = e5Lap(T, car).t; d = (e5Lap(T, Object.assign({}, car, { kD: car.kD * k })).t - a) * track.base / a; E50_CL.set(key, d); if (E50_CL.size > 2000) E50_CL.clear(); }
        lt += d;
      }
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
// leader pace management: a leader who could make a free pit stop and still lead manages the pace over the last part
// of the race (in the refuelling years the lead had to cover the stops). From 2004, when engines had to last two races,
// leaders turned down once 20 s clear; from 2010, with no refuelling and engines for several races, once 6 s clear
// (8 s in 2014–19, the first hybrid years, when power units had to last a third of the season or more).
// In the 1950s a stop with refuelling and wheels changed by hand took up to a minute, so the safe lead was 40 s longer.
if (typeof e15Cruise === 'function') e15Cruise = (function (prev) { return function (race, c) {
  if (!e50()) return prev.apply(this, arguments);
  if (!simC('e15Margin') || !race.started || race.sc || race.vsc || c.out || c.finished || !race.e2 || !race.e2.std) return 0;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished); if (ord[0] !== c || !ord[1] || typeof e2Gap !== 'function') return 0;
  const y = race.G.year, T = (y >= 2014 && y <= 2019 ? E50_K.save14 : y >= 2010 ? E50_K.save : y >= 2004 ? E50_K.save04 : simC('pitLoss') * (race.track.pit || 21) / 21 + E50_K.cruise + (y < 1960 ? 40 : 0)), gap = e2Gap(race, c, ord[1]), left = race.laps - c.laps;
  if (gap <= T || left > Math.max(12, race.laps * 0.45)) return 0;
  return Math.min(1.2, (gap - T) * 0.12);
}; })(e15Cruise);
var E50_DBG = null, E50_ATT = null;
const E50_K = { save: 6, save14: 8, save04: 20, cruise: 4, gain: 1, need: 3.5, cover: 0.8, repass: 12, brake: 0.06, lateMax: 7, lateDrum: 15, lateEarly: 13, sling: 1, pull: 60, drs: 0.45 };
// DRS: a 10–15 km/h gain at the end of a straight (about 3.5%), less than the 3.2 wake model gave
if (typeof e9DrsK === 'function') e9DrsK = (function (prev) { return function (y) { const v = prev.apply(this, arguments); return e50() ? v * E50_K.drs : v; }; })(e9DrsK); // the few physical constants, set in calibration

// ---------------- tyre model 2.0 ----------------
// tyre suppliers by season: compound spacing (gap), wear rate (deg), grip loss with wear (lin, quad), the cliff (at,
// steep) and how easily the tread grains (grain). Wear rates start from the 4.5 era calibration and were re-matched to real stops per car in 5.0.
const E50_SUP = [
  [1950, { n: 'Pirelli / Firestone / Dunlop', gap: 0.35, deg: 0.3, lin: 0.3, quad: 2.0, at: 0.9, steep: 22, grain: 0.3 }],
  [1958, { n: 'Dunlop', gap: 0.35, deg: 0.6, lin: 0.3, quad: 2.0, at: 0.9, steep: 22, grain: 0.3 }],
  [1965, { n: 'Dunlop, Goodyear and Firestone (tyre war)', gap: 0.45, deg: 0.36, lin: 0.4, quad: 2.1, at: 0.88, steep: 24, grain: 0.4 }],
  [1975, { n: 'Goodyear', gap: 0.45, deg: 0.38, lin: 0.4, quad: 2.1, at: 0.88, steep: 24, grain: 0.4 }],
  [1977, { n: 'Goodyear and Michelin (tyre war, radials)', gap: 0.55, deg: 0.38, lin: 0.45, quad: 2.2, at: 0.86, steep: 26, grain: 0.45 }],
  [1982, { n: 'Goodyear, Michelin and Pirelli', gap: 0.6, deg: 1.25, lin: 0.5, quad: 2.2, at: 0.86, steep: 26, grain: 0.5 }],
  [1987, { n: 'Goodyear', gap: 0.5, deg: 1.3, lin: 0.45, quad: 2.2, at: 0.87, steep: 25, grain: 0.45 }],
  [1989, { n: 'Goodyear and Pirelli', gap: 0.55, deg: 1.3, lin: 0.5, quad: 2.2, at: 0.86, steep: 26, grain: 0.5 }],
  [1992, { n: 'Goodyear', gap: 0.5, deg: 1.0, lin: 0.45, quad: 2.2, at: 0.87, steep: 25, grain: 0.45 }],
  [1994, { n: 'Goodyear (refuelling era)', gap: 0.5, deg: 0.85, lin: 0.45, quad: 2.2, at: 0.87, steep: 25, grain: 0.45 }],
  [1997, { n: 'Goodyear and Bridgestone (tyre war, grooved from 1998)', gap: 0.5, deg: 0.85, lin: 0.45, quad: 2.2, at: 0.87, steep: 25, grain: 0.6 }],
  [1999, { n: 'Bridgestone', gap: 0.45, deg: 0.85, lin: 0.4, quad: 2.2, at: 0.88, steep: 24, grain: 0.55 }],
  [2001, { n: 'Bridgestone and Michelin (tyre war)', gap: 0.5, deg: 0.85, lin: 0.45, quad: 2.1, at: 0.87, steep: 25, grain: 0.6 }],
  [2004, { n: 'Bridgestone and Michelin (tyre war)', gap: 0.5, deg: 0.55, lin: 0.45, quad: 2.1, at: 0.87, steep: 25, grain: 0.6 }],
  [2007, { n: 'Bridgestone (control tyre)', gap: 0.45, deg: 0.55, lin: 0.4, quad: 2.2, at: 0.88, steep: 24, grain: 0.5 }],
  [2010, { n: 'Bridgestone (no refuelling)', gap: 0.45, deg: 0.38, lin: 0.4, quad: 2.2, at: 0.88, steep: 24, grain: 0.5 }],
  [2011, { n: 'Pirelli (built to degrade)', gap: 0.8, deg: 1.15, lin: 1.1, quad: 1.3, at: 0.8, steep: 34, grain: 0.6 }],
  [2012, { n: 'Pirelli', gap: 0.7, deg: 0.88, lin: 1.0, quad: 1.4, at: 0.82, steep: 32, grain: 0.6 }],
  [2013, { n: 'Pirelli', gap: 0.75, deg: 1.2, lin: 1.1, quad: 1.3, at: 0.8, steep: 34, grain: 0.6 }],
  [2014, { n: 'Pirelli (conservative)', gap: 0.6, deg: 0.75, lin: 0.8, quad: 1.6, at: 0.84, steep: 30, grain: 0.5 }],
  [2017, { n: 'Pirelli (wide tyres)', gap: 0.55, deg: 0.44, lin: 0.5, quad: 1.6, at: 0.85, steep: 28, grain: 0.55 }],
  [2022, { n: 'Pirelli (18-inch)', gap: 0.55, deg: 0.6, lin: 0.7, quad: 1.7, at: 0.85, steep: 28, grain: 0.65 }]];
function e50Sup(y) { let v = E50_SUP[0][1]; for (const [a, b] of E50_SUP) if (y >= a) v = b; return v; }
const E50_OLD_TYRE = w => 2.8 * w * w + Math.max(0, w - 0.8) * 30; // the Classic grip loss with wear
function e50Grip(S, w) { return S.lin * w + S.quad * w * w + Math.max(0, w - S.at) * S.steep; }
// the energy each circuit puts through the tyres, from the lap simulation (cornering load and braking), against the era average
const E50_EN = {};
function e50Energy(G0, track) {
  const key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90); if (E50_EN[key] != null) return E50_EN[key];
  let k = 1;
  try { const T = e5Track(track), r = e5Lap(T, e5EraCar(G0.year)); let br = 0; for (let j = 0; j < T.N; j++) { const d = r.v[j] - r.v[(j + 1) % T.N]; if (d > 0) br += d; } const e = r.lat + br / (T.L / 1000) / 60; k = e; } catch (e) { }
  return E50_EN[key] = k;
}
function e50EnergyRel(G0, track) {
  const cal = (G0.cal || []).map(id => TRACK_BY_ID[id]).filter(Boolean); if (cal.length < 3) return 1;
  const key = 'm:' + G0.year + ':' + cal.length; if (E50_EN[key] == null) E50_EN[key] = cal.reduce((a, t) => a + e50Energy(G0, t), 0) / cal.length;
  return clamp(e50Energy(G0, track) / E50_EN[key], 0.75, 1.3);
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && e50() && c && 'SMH'.includes(c.tyre) && G0) {
      const S = e50Sup(G0.year), w = c.wear || 0;
      const emerg = simC('e9Tyre') && simC('e5Heat');                // 3.2's tread model already makes the cliff from heat
      lt += emerg ? S.lin * w + S.quad * w * w + Math.max(0, w - S.at) * S.steep * 0.25 - 2.8 * w * w : e50Grip(S, w) - E50_OLD_TYRE(w); // the supplier's grip loss with wear
      const ty = TYRES[c.tyre]; if (ty && ty.off != null) lt += ty.off * (S.gap / 0.5 - 1); // compound spacing
      if (c.e50g) lt += c.e50g * 0.6;                               // graining
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments);
  try {
    if (e50() && 'SMH'.includes(c.tyre)) {
      const S = e50Sup(this.G.year), old = simC('e14Stops') && typeof E14_WEAR !== 'undefined' ? e14Era(E14_WEAR, this.G.year) : 1;
      r *= S.deg / old;                                            // the supplier's wear rate in place of the era table
      r *= Math.sqrt(e50EnergyRel(this.G, this.track));            // the circuit's energy, from the lap simulation
      if (c.e50g) r *= 1 + 0.15 * c.e50g;                          // a grained tread wears faster
    }
  } catch (e) { }
  return r;
}; })(Race.prototype.wearRate);
// graining: a cold, fresh tread tears; it cleans up after a few laps
hxChain('onLap', (race, c) => {
  try {
    if (!e50() || !'SMH'.includes(c.tyre) || race.sc || race.wet > 0.2) { if (c.e50g) c.e50g = Math.max(0, c.e50g - 0.4); return; }
    const S = e50Sup(race.G.year), C = c.e5, win = typeof E5_WIN !== 'undefined' ? E5_WIN[c.tyre] || 100 : 100, cold = C ? win - C.tsE : 0;
    if (c.age >= 1 && c.age <= 5 && cold > 15) { const was = c.e50g || 0; c.e50g = Math.min(1, was + S.grain * (cold - 15) / 20); if (!was && c.e50g > 0.3 && (c.player || c.fav)) race.msg(`🧽 ${c.d.code}: the ${TYRES[c.tyre].name}s are graining — it should clean up in a few laps`, false); }
    else if (c.e50g) c.e50g = Math.max(0, c.e50g - 0.3);
  } catch (e) { }
});
hxChain('onPit', (race, c) => { c.e50g = 0; });

// ---------------- racing and overtaking ----------------
// The 3.0/4.0 two-dimensional racing stays (lines, side by side, the inside at the corner, the defender's cover);
// what changes is the decision to pull out. The attacker works out what the tow, DRS and his own pace will gain him
// before the next braking zone, and goes only if that brings him alongside (a late braker needs a little less).
if (typeof XPH.passCore === 'function') { const _pc = XPH.passCore; XPH.passCore = function (race, c, a, nd, v, dt, minGap) {
  if (!e50() || !e9on('e92D')) return _pc.apply(this, arguments);
  if (race.sc || race.vsc || race.red || !race.e5 || a.pitT > 0 || c.pitT > 0 || c.laps < 0 || a.finished) return null;
  const T = e9Trk(race); if (!T) return null;
  const C = e9C(c), Aa = e9C(a), dy = Math.abs(C.y - Aa.y);
  if (dy >= 2.2 && nd > a.dist - minGap * 1.6 && C.bat && C.bat.id === a.d.id && race.t - C.bat.t0 < 20) return _pc.apply(this, arguments); // side by side: unchanged
  const pm = xh('passMul', race, c, a), mul = pm == null ? 1 : pm;
  if (mul === Infinity) { const k = [c.d.id, a.d.id].sort().join('|'), L = race.e50sw && race.e50sw[k]; if (L && L.filter(t => race.t - t < 30).length > 4) return Math.min(nd, a.dist - minGap); return _pc.apply(this, arguments); }
  // 5.0.1: how close he can follow comes from the era's dirty air, and a car quicker through the corners sits closer
  const y0 = race.G.year, adv = e50CornerAdv(race, c, a), pace0 = clamp((a.curLT - c.curLT) / Math.max(30, a.curLT), -0.03, 0.03);
  const fg = minGap * e50Follow(y0) * (1 - clamp(Math.max(0, pace0) / 0.03 + Math.max(0, adv) / 0.05, 0, 0.3));
  nd = Math.min(nd, a.dist - fg); // in line: stuck behind
  if (mul <= 0 || race.t <= C.cool || (a.lastPassOver === c.d.id && race.t - a.lastPassT < 5) || C.tu >= race.t) return nd;
  const N = T.cor.length, jn = e5Idx(race, c); if (T.cor[jn] >= 0.35) return nd;
  // the next braking zone, and the straight left before it
  const SP = race.e5.spots, anySp = race.e5.nSp != null ? race.e5.nSp : (race.e5.nSp = SP.reduce((x, y) => x + y, 0)); let q = 1;
  for (; q <= E50_K.pull; q++) if (T.brk[(jn + q) % N] && T.sw[(jn + q) % N] > 0.3) break; // the next braking zone off a fast section
  if (q > E50_K.pull) return nd;
  let ahd = -1; for (let k = q; k < q + 20; k++) if (T.cor[(jn + k) % N] > 0.6) { ahd = k; break; } if (ahd < 0) return nd;
  const key = (jn + q) % N; if (C.e50z === key && C.e50zl === c.laps) return nd; // one decision per braking zone
  const ds = race.L / N, Ls = q * ds; let Lsw = 0; for (let k = 0; k < q; k++) Lsw += T.sw[(jn + k) % N] * ds; // the fast part of the straight, where the tow works
  let Lb = 0; for (let k = q; k < q + 30 && T.brk[(jn + k) % N]; k++) Lb += ds; // the braking zone: longer with less grip and downforce
  // speed on the straight once out of the wake: the tow carries on for a moment (slingshot), DRS if open, power
  const y = race.G.year, gapT = Math.max(0, (a.dist - c.dist) / Math.max(1, v));
  const tow = e9SlipK(y) * Math.exp(-gapT / 0.6) * 0.15, drs = c.drsOn && e9DrsK(y) && typeof e2InZone === 'function' && e2InZone(race, e2Frac(race, c)) ? e9DrsK(y) * 0.25 : 0;
  const pace = pace0, vA = race.L / Math.max(30, a.curLT);
  // 5.0.1: speed on the straight from each car's own speed trace (power and drag), not the lap average; and when the
  // defender has DRS from the car ahead of him too, the attacker's DRS gain mostly cancels (the DRS train)
  const relS = e50StraightRel(race, c, a, jn, q), drsA = a.drsOn && e9DrsK(y) && typeof e2InZone === 'function' && e2InZone(race, e2Frac(race, a)) ? e9DrsK(y) * 0.25 : 0;
  const gainM = (tow + Math.max(0, drs - drsA)) * E50_K.gain * Lsw + relS * Lsw + pace * (Ls - Lsw) - (typeof e52OffPen === 'function' ? e52OffPen(race, Ls) : 0); // metres made up by the braking zone (5.2: less off a drying line)
  const gapM = fg, craft = ((typeof e51Att === 'function' ? e51Att(c.d) : c.d.craft || 80) - (typeof e51Def === 'function' ? e51Def(a.d) : a.d.craft || 80)) / 20; // 5.1: attack against defence
  const agg = typeof e11Char === 'function' && simC('e11Char') ? e11Char(c.d).agg : 0.5, fresh = (a.wear || 0) - (c.wear || 0);
  const late = Math.min(race.G.year < 1958 ? E50_K.lateDrum : race.G.year < 1970 ? E50_K.lateEarly : E50_K.lateMax, Lb * E50_K.brake) // drum brakes before 1958: long, fading braking zones * (0.6 + 0.8 * agg) * (1 + craft * 0.5) + fresh * 6; // braking later (a share of the braking zone), on better tyres
  C.e50z = key; C.e50zl = c.laps;
  if (typeof E50_DBG !== 'undefined' && E50_DBG) E50_DBG.push([+(gainM + late - gapM - E50_K.need).toFixed(1), +gainM.toFixed(1), +late.toFixed(1), +gapM.toFixed(1), Math.round(Ls), Math.round(Lb)]);
  if (gainM + late < gapM + E50_K.need) return nd;
  // pull out to the inside of the corner after the braking zone
  let s = T.dir ? T.dir[(jn + ahd) % N] : 1; if (Math.abs(Aa.y + s * 3) > 5.5) s = -s;
  if (typeof E50_DBG !== 'undefined' && E50_DBG) (E50_ATT = E50_ATT || []).push({ c, a, t: race.t, dy0: dy });
  C.side = s; C.vs = a; C.tgt = clamp(Aa.y + s * 3, -5.5, 5.5); C.tu = race.t + 6; C.bat = { id: a.d.id, t0: race.t, res: 0 }; C.sling = race.t + Math.min(8, Ls / vA + E50_K.sling);
  // 5.0.1: the defender covers the inside more often when the run is marginal; a big run can't be covered
  const margin = gainM + late - gapM - E50_K.need, pCov = clamp(E50_K.cover - margin / 12, 0.1, 0.9);
  if ((Aa.cov || -99) < race.t - 8 && Math.random() < pCov * ((typeof e51Def === 'function' ? e51Def(a.d) : a.d.craft || 80) / 85) * (a.e2 && a.e2.hard ? 1.5 : 1) * (typeof e11Def === 'function' ? e11Def(a.d) : 1)) { Aa.tgt = clamp(Aa.y + s * 2.5, -5.5, 5.5); Aa.tu = race.t + 2.5; Aa.cov = race.t; } // the defender covers (once)
  return nd;
}; }

// ---------------- the car page: parts ----------------
function e50PartsCard() {
  if (!e50() || !G || !G.player || typeof e5CarOf !== 'function') return '';
  const t = G.teams[G.player]; let car, era; try { car = e5CarOf(G, t); era = e5EraCar(G.year); } catch (e) { return ''; }
  const S = e50Sup(G.year), pct = (a, b) => { const d = (a / b - 1) * 100; return (d >= 0 ? '+' : '') + d.toFixed(1) + '%'; };
  const rows = [['Downforce', car.kL, era.kL], ['Drag', car.kD, era.kD], ['Mechanical grip', car.mu, era.mu], ['Power', car.P, era.P], ['Braking', car.b, era.b], ['Mass', car.m, era.m]].filter(r => r[2] > 0);
  return `<div class="card"><h3>🔩 Car parts</h3><div class="small mut">Against the ${G.year} reference car. Upgrades move these; the lap simulation turns them into lap time at each circuit.</div>${rows.map(r => `<div class="row small"><span class="sp">${r[0]}</span><b>${pct(r[1], r[2])}</b></div>`).join('')}<div class="small mut" style="margin-top:6px">Tyres: ${esc(S.n)}.</div></div>`;
}
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') { const k = e50PartsCard(); if (k) return h.replace(/<\/div>\s*$/, k + '</div>'); } } catch (e) { } return h; }; })(hqCar);
// a guard on the racing: the same two cars can't swap places more than four times in 30 seconds (it stops a rare
// side-by-side ping-pong); both drivers settle in line for a moment
if (typeof e9SetPass === 'function') e9SetPass = (function (prev) { return function (race, c, a) {
  const r = prev.apply(this, arguments);
  try {
    if (e50()) {
      { const Aa0 = e9C(a); Aa0.cool = Math.max(Aa0.cool || 0, race.t + E50_K.repass); } // 5.0.1: the car just passed is off line and off the tow; it needs a moment before it can strike back
      const k = [c.d.id, a.d.id].sort().join('|'), M = race.e50sw || (race.e50sw = {}), L = (M[k] = (M[k] || []).filter(t => race.t - t < 30)); L.push(race.t);
      if (L.length > 4) { const C = e9C(c), Aa = e9C(a); C.bat = null; Aa.bat = null; C.cool = Aa.cool = race.t + 12; C.tgt = Aa.tgt = null; C.vs = Aa.vs = null; C.sling = Aa.sling = 0; }
    }
  } catch (e) { }
  return r;
}; })(e9SetPass);

// ---------------- 5.0.1 ----------------
// how close a car can follow, as a share of the 0.15 s minimum gap: with almost no dirty air (1950s–60s) a car sits on
// the gearbox; the strongest wakes (2017–21) hold it further back
function e50Follow(y) { return y >= 1958 && y < 1966 ? 0.5 : clamp(0.6 + 1.6 * e9WakeK(y), 0.6, 1.25); } // the 1.5-litre slipstreamers of 1958–65 ran nose to tail
// how much quicker the attacker is through the corner before this straight (from both cars' speed traces)
function e50CornerAdv(race, c, a) {
  try { const N = race.e5.T.N, j = e5Idx(race, c); let jm = j, vm = 1e9; for (let k = 0; k < 15; k++) { const i = (j - k + N) % N, v = race.e5.ref.v[i]; if (v < vm) { vm = v; jm = i; } }
    return clamp((c.e5.v[jm] * c.e5.H * a.curLT) / (a.e5.v[jm] * a.e5.H * c.curLT) - 1, -0.05, 0.05); } catch (e) { return 0; }
}
// the attacker's speed against the defender's on the fast part of the coming straight
function e50StraightRel(race, c, a, jn, q) {
  try { const T = e9Trk(race), N = T.sw.length; let s = 0, w = 0; for (let k = 0; k < q; k++) { const i = (jn + k) % N; if (T.sw[i] > 0.5) { s += (c.e5.v[i] * c.e5.H * a.curLT) / (a.e5.v[i] * a.e5.H * c.curLT) - 1; w++; } }
    return w ? clamp(s / w, -0.05, 0.05) : 0; } catch (e) { return 0; }
}
// dirty air after 2022: the ground-effect cars followed well at first, then the outwash designs of 2023–25 brought it back
// 5.0.2: the winged cars of 1970–77 (more wake than the 3.2 table gave them); the flat-bottomed turbo cars of 1983–88
// (less); 2001–08, the complex-aero cars the
// Overtaking Working Group was set up for (worst in 2005–08); and 2017–21 a little less than the 3.2 table
if (typeof e9WakeK === 'function') e9WakeK = (function (prev) { return function (y) { const v = prev.apply(this, arguments); if (!e50()) return v; if (y >= 2014 && y <= 2016) return 0.36; if (y >= 1970 && y <= 1977) return 0.23; if (y >= 1983 && y <= 1988) return 0.24; if (y >= 2001 && y <= 2004) return 0.36; if (y >= 2005 && y <= 2008) return 0.45; if (y >= 2017 && y <= 2021) return 0.45; if (y === 2022) return 0.3; if (y < 2023 || y > 2025) return v; return y === 2023 ? 0.34 : y === 2024 ? 0.37 : 0.39; }; })(e9WakeK);
// damaged cars: the team pits for repairs only when the time the damage costs over the laps left is more than the
// stop would cost. If a tyre stop is due anyway, only the repair time counts. With 1970s stops (about 45 s and no
// planned stops) most drivers carried light damage to the flag; today the wing is changed at the next tyre stop.
function e50DmgPit(race, c, n) {
  if (!e50()) return true;
  try {
    const left = race.laps - n, perLap = (c.dmg || 0) * 3 * (typeof e51DmgK === 'function' ? e51DmgK(race.G.year) : 1), repair = 6 + (c.dmg || 0) * 20;
    const due = c.wear + race.wearRate(c) * left > (c.planStop || 0.7);
    const loss = due ? 0 : simC('pitLoss') * (race.track.pit || 21) / 21 * (race.sc ? 0.55 : race.vsc ? 0.65 : 1) + 2.6 + (typeof e3EraSvc === 'function' ? e3EraSvc(race.G.year, race) || 0 : 0);
    return perLap * left > repair + loss;
  } catch (e) { return true; }
}
// 5.0.2: race-day form. How well a driver and his engineers got the car working on the day varied far more before
// telemetry (1980s–90s) and simulators (2000s) made set-ups predictable: one seeded number per driver per race,
// about 0.25% of a lap before 1995 (0.4% in the 1965–69 seasons of new engines and the first wings, and in the fuel-limited turbo races of 1984–88, when race pace hung on how
// each car managed its fuel; 0.35% in 1990–94, the active-suspension years), 0.18% to 2009 and 0.05% since.
const E50_RSP = [[1950, 1.3], [1955, 0.7], [1960, 2.1], [1965, 2.2], [1970, 1], [1980, 1.1], [1985, 2], [1990, 2.3], [1995, 2.6], [2000, 2.1], [2005, 1.3], [2010, 1], [2020, 0.5], [2024, 1]];
const E50_FORM = [[1950, 0.0025], [1965, 0.004], [1970, 0.0025], [1984, 0.004], [1989, 0.0025], [1990, 0.0035], [1995, 0.0018], [2010, 0.0005]];
function e50Form(G0, c, track) {
  if (typeof WK === 'undefined' || !WK || WK.track !== track || !c || !c.d) return 0;
  const F = WK.e50f || (WK.e50f = {}); if (F[c.d.id] != null) return F[c.d.id];
  const r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':form:' + G0.year + ':' + G0.round + ':' + c.d.id)), u = Math.max(1e-9, r()), v = r();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return F[c.d.id] = z * e14Era(E50_FORM, G0.year) * (track.base || 90);
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e50() && G0) lt += e50Form(G0, c, track); } catch (e) { } return lt; }; })(lapTimeFor);

// 5.0.2: a late stop for fresh tyres to chase the fastest-lap point only pays if the gap behind covers the whole stop,
// service included (in the 1950s, with refuelling and wheels changed by hand, it never did)
function e50FlStop(race, c, gB, pl) { if (!e50()) return true; const y = race.G.year; return gB > pl + (typeof e3EraSvc === 'function' ? e3EraSvc(y, race) || 0 : 0) + (y < 1960 ? 40 : 0) + 1; }
