// ===================== RACE ENGINE 3.2 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 3.2".
//  · Weight transfer and kerbs: the lap simulation now has a friction circle (braking and cornering share the tyre's
//    grip), load transfer under braking and traction, era wheelbases and centres of gravity, kerb use at the apexes
//    (soft cars ride them, stiff ground-effect cars can't) and a car balance per team: an understeering car loses time in
//    slow corners, an oversteering one in fast corners and out of slow ones.
//  · Tyres by corner and pressure: each car's four tyres get their own share of the work from the circuit's direction,
//    braking and traction, shifted by the car's balance. The most-loaded tyre sets the wear and can blister on its own.
//    Starting pressures are a choice (low / standard / high) until Pirelli's minimum prescriptions from 2011.
//  · Strategy re-plans under the Safety Car: in refuelling races, cars due a stop come in and can fuel to the finish;
//    in tyre-only races, a car whose new set reaches the flag drops its last stop. The player gets the call on the radio.
//  · Turbo-era fuel limits (1984–88): 220, 195 and 150 litres for turbo cars; drivers turn the boost down to make the
//    finish, and some run dry in the last laps.
//  · Qualifying tyres and engines, part 2: one-lap qualifiers are spoiled by traffic, Pirelli and Michelin qualifiers
//    are stronger in their years, the qualifying boost depends on the engine maker, and qualifying engines can blow.
//  · Spare cars (until 2007): after a qualifying crash or blown engine the driver runs to the team's spare car; a car
//    that fails on the grid starts from the pit lane in the spare; a crash before an early red flag can restart in it.
//  · Reserve drivers: every team names a reserve; illness and injury bring them in, with no seat time in the car.
//  · Engineer market: race engineers have ratings, can be hired, are poached by rivals, and may follow a driver who
//    changes team.
//  · Refuelling rig faults: fuel-flow faults, short fills, fuel fires and cars released with the hose attached.
//  · Self-tuning calibration: calib.html adjusts retirement and overtaking multipliers per era until the sim matches the
//    targets, and can apply the result to your game.

Object.assign(SIM_DEF, { e7Phys: true, e7Tyre4: true, e7SCPlan: true, e7Turbo: true, e7Quali: true, e7Spare: true, e7Res: true, e7EngMkt: true, e7Rig: true, e7Tune: true });
SIM_UI.push(['Race engine 3.2', [
  ['e7Phys', 'Weight transfer, friction circle, kerbs and car balance', 'bool'], ['e7Tyre4', 'Tyres by corner and starting pressures', 'bool'],
  ['e7SCPlan', 'Strategy re-plans under the Safety Car', 'bool'], ['e7Turbo', 'Turbo-era fuel limits (1984–88)', 'bool'],
  ['e7Quali', 'Qualifying tyres and engines, part 2', 'bool'], ['e7Spare', 'Spare cars (until 2007)', 'bool'], ['e7Res', 'Reserve drivers and illness', 'bool'],
  ['e7EngMkt', 'Race engineer market', 'bool'], ['e7Rig', 'Refuelling rig faults', 'bool'], ['e7Tune', 'Use the self-tuned calibration (from calib.html)', 'bool']]]);
const e7 = k => typeof simC === 'function' && !!simC(k);
const e7R = s => { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
Object.assign(FIA_APPLIED, { 'B1.7.2': FIA_APPLIED['B1.7.2'] || 'A replacement driver can only come in before qualifying.' });

// ---------------- weight transfer, friction circle, kerbs, balance ----------------
const e7Pw = (tab, y) => { let a = tab[0], b = tab[tab.length - 1]; for (let i = 0; i < tab.length - 1; i++) if (y >= tab[i][0] && y <= tab[i + 1][0]) { a = tab[i]; b = tab[i + 1]; break; } if (y > b[0]) return b[1]; if (y < a[0]) return a[1]; return a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (y - a[0]) / (b[0] - a[0])); };
const E7_H = [[1950, 0.45], [1966, 0.36], [1978, 0.33], [1995, 0.30], [2014, 0.29], [2022, 0.28]];                 // centre of gravity, m
const E7_WB = [[1950, 2.4], [1962, 2.3], [1970, 2.45], [1983, 2.7], [1995, 2.9], [2005, 3.1], [2014, 3.4], [2017, 3.6], [2025, 3.6], [2026, 3.4]]; // wheelbase, m
const E7_WR = [[1950, 0.48], [1958, 0.58], [1995, 0.56], [2026, 0.54]];                                         // static rear weight share
function e7Kerb(y) { // how well the suspension rides kerbs (1 = soft, 0 = rock hard)
  if (y < 1978) return 0.9; if (y <= 1982) return 0.3; if (y < 1992) return 0.6; if (y <= 1993) return 1.0; if (y < 2022) return 0.75; if (y < 2026) return 0.35; return 0.6;
}
function e7Bal(G0, t) { const r = e7R(String(t.id) + ':bal:' + G0.year); return Math.round(((r - 0.5) * 0.16) * 1000) / 1000; } // − understeer … + oversteer
function e7BalTxt(b) { return b < -0.03 ? 'understeer (front-limited)' : b > 0.03 ? 'oversteer (rear-limited)' : 'neutral balance'; }
const E7_LAP0 = e5Lap, E7_CAR0 = e5CarOf, E7_ERA0 = e5EraCar;
e5EraCar = function (y) { const o = E7_ERA0.apply(this, arguments); o.h = e7Pw(E7_H, y); o.wb = e7Pw(E7_WB, y); o.wr = e7Pw(E7_WR, y); o.kc = e7Kerb(y); o.bal = 0; return o; };
e5CarOf = function (G0, t) { const o = E7_CAR0.apply(this, arguments), E = e5EraCar(G0.year); o.h = E.h; o.wb = E.wb; o.wr = E.wr; o.kc = clamp(E.kc * (1 + ((t.chassis || 80) - 80) * 0.01), 0, 1.1); o.bal = e7Bal(G0, t); return o; };
e5Lap = function (T, car) {
  if (!e7('e7Phys') || car.h == null) return E7_LAP0.apply(this, arguments);
  const { N, ds, R } = T, g = 9.81, vmax = 120, vc = new Float64Array(N), v = new Float64Array(N), mu = new Float64Array(N), Re = new Float64Array(N);
  const bal = car.bal || 0, hw = car.h / car.wb, eta = 1 - 0.35 * hw;
  for (let j = 0; j < N; j++) {
    const r = R[j], apex = r < 160 && r <= R[(j + 1) % N] && r <= R[(j - 1 + N) % N];
    Re[j] = r; if (apex || (r < 160 && (R[(j + 1) % N] < r * 1.05 || R[(j - 1 + N) % N] < r * 1.05))) Re[j] = r * (1 + 0.06 * (car.kc || 0)); // riding the kerb at the apex
    mu[j] = car.mu * (1 - (r < 80 ? Math.max(0, -bal) * 0.12 : r > 220 && r < 2000 ? Math.max(0, bal) * 0.12 : 0));
    if (T.bk && T.bk[j]) { const tb = Math.tan(T.bk[j]); mu[j] = (mu[j] + tb) / Math.max(0.3, 1 - mu[j] * tb); } // banking (Race engine 3.3)
    if (T.kz && T.kz[j]) mu[j] *= clamp(1 + 2500 * T.kz[j] / g, 0.6, 1.5); // compressions add grip, crests take it away
    const den = car.m - mu[j] * car.kL * Re[j]; vc[j] = den > 1 ? Math.min(vmax, Math.sqrt(mu[j] * g * Re[j] * car.m / den)) : vmax;
  }
  const fc = (j, s) => { const ay = s * s / Re[j], ym = mu[j] * (g + car.kL * s * s / car.m); return Math.sqrt(Math.max(0.15, 1 - (ay / ym) * (ay / ym))); };
  let j0 = 0; for (let j = 1; j < N; j++) if (vc[j] < vc[j0]) j0 = j;
  v.fill(vmax);
  let cur = vc[j0];
  for (let q = 0; q <= N; q++) {
    const j = (j0 + q) % N; cur = Math.min(cur, vc[j]); v[j] = cur;
    const pw = (car.P * 1000 / Math.max(cur, 5) - car.kD * cur * cur) / car.m;
    let tr = mu[j] * (car.wr * g + 0.5 * car.kL * cur * cur / car.m) / Math.max(0.5, 1 - mu[j] * hw); // traction with load moving to the rear
    if (cur < 40) tr *= 1 - Math.max(0, bal) * 0.25; // oversteer: wheelspin out of slow corners
    const a = Math.max(0, Math.min(pw, Math.min(tr, mu[j] * (g + car.kL * cur * cur / car.m)) * fc(j, cur)) - (T.gr ? g * T.gr[j] : 0));
    cur = Math.sqrt(cur * cur + 2 * a * ds);
  }
  cur = vc[j0];
  for (let q = 0; q <= N; q++) { const j = (j0 - q + N) % N; cur = Math.min(cur, v[j]); v[j] = cur; const a = Math.max(1, (car.b * mu[j] * (car.m * g + car.kL * cur * cur) * eta * fc(j, cur) + car.kD * cur * cur) / car.m + (T.gr ? g * T.gr[j] : 0)); cur = Math.sqrt(cur * cur + 2 * a * ds); }
  let t = 0, H = 0, lat = 0; for (let j = 0; j < N; j++) { t += ds / v[j]; H += 1 / v[j]; lat += v[j] * v[j] / R[j] / g; }
  return { v, t, H: H / N, lat: lat / N };
};
// the circuit shapes (and every car's score) are cached; switching the model rebuilds them
let E7_PF = null; const e7PFkey = () => e7('e7Phys') + ':' + (typeof simC === 'function' && !!simC('e8Elev')) + ':' + (typeof simC === 'function' && !!simC('e10Elev')) + ':' + (typeof simC === 'function' && !!simC('e11Elev'));
{ const prev = e5Track; e5Track = function (track) { const f = e7PFkey(); if (E7_PF !== f) { Object.keys(E5_TRK).forEach(k => delete E5_TRK[k]); Object.keys(E5_CS).forEach(k => delete E5_CS[k]); E7_PF = f; } return prev.apply(this, arguments); }; }
{ const prev = e5Scores; e5Scores = function (G0, track) { const f = e7PFkey(); if (E7_PF !== f) { Object.keys(E5_TRK).forEach(k => delete E5_TRK[k]); Object.keys(E5_CS).forEach(k => delete E5_CS[k]); E7_PF = f; } return prev.apply(this, arguments); }; }

// ---------------- tyres by corner and pressure ----------------
const E7_DIR = {};
function e7Dir(track, T) { // +1 left-hand bend, −1 right-hand, per sample
  const key = (track.geoKey || track.id) + ':' + (track.km || 5) + ':' + (track.base || 90); if (E7_DIR[key]) return E7_DIR[key];
  const g = trackGeometry(track), N = T.N, M = N * 4, hd = []; for (let j = 0; j < M; j++) hd.push(pointAt(g, j / M)[2]);
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const s = new Int8Array(N); for (let i = 0; i < N; i++) { let k = 0; for (let q = -3; q <= 4; q++) k += wrap(hd[(i * 4 + q + 2 + M) % M] - hd[(i * 4 + q - 2 + M) % M]); s[i] = k >= 0 ? 1 : -1; }
  return E7_DIR[key] = s;
}
const E7_TN = ['FL', 'FR', 'RL', 'RR'], E7_TNAME = { FL: 'front-left', FR: 'front-right', RL: 'rear-left', RR: 'rear-right' };
function e7Shares(T, v, dir, bal) { // share of the lap's tyre work per corner (mean 1)
  const N = T.N, g = 9.81, E = [0, 0, 0, 0], fb = 1 + Math.max(0, -bal) * 2.5, rb = 1 + Math.max(0, bal) * 2.5;
  for (let j = 0; j < N; j++) {
    const lat = v[j] * v[j] / T.R[j] / g, dv = v[(j + 1) % N] - v[j], lon = dv * v[j] / T.ds / g, L = dir[j] > 0; // left-hand bend loads the right-hand tyres
    E[L ? 1 : 0] += lat * 0.32 * fb; E[L ? 0 : 1] += lat * 0.2 * fb; E[L ? 3 : 2] += lat * 0.3 * rb; E[L ? 2 : 3] += lat * 0.18 * rb;
    if (lon < 0) { E[0] += -lon * 0.32; E[1] += -lon * 0.32; E[2] += -lon * 0.18; E[3] += -lon * 0.18; } else if (v[j] < 60) { E[2] += lon * 0.5 * rb; E[3] += lon * 0.5 * rb; }
  }
  const S = E.reduce((a, b) => a + b, 0) || 1; return E.map(x => 4 * x / S);
}
const E7_PRS = { '-1': 'Low', 0: 'Std', 1: 'High' };
const e7Prescr = G0 => G0 && G0.year >= 2011; // Pirelli's minimum starting pressures
function e7PressOf(e) { if (typeof WK === 'undefined' || !WK) return 0; WK.e7p = WK.e7p || {}; const id = e.d.id; if (WK.e7p[id] == null) { const hot = WK.track && (WK.track.wear || 0.5) > 0.6, r = e7R(id + ':p:' + (WK.round || 0)); WK.e7p[id] = e7Prescr(G) ? (hot && r < 0.5 ? 1 : 0) : r < 0.25 ? -1 : r > 0.8 ? 1 : 0; } return WK.e7p[id]; }
A.e7press = el => { WK.e7p = WK.e7p || {}; WK.e7p[el.dataset.d] = +el.dataset.v; render(); };
function e7PressBtns(e) { if (typeof G === 'undefined' || !e7('e7Tyre4') || WK.stage === 'race') return ''; const pr = e7Prescr(G);
  return `<div class="dkg-seg" title="Starting tyre pressure. Low: more grip, but more heat, wear and puncture risk. High: cooler and longer-lasting, but less grip.${pr ? ' From 2011 Pirelli sets a minimum, so Low is not allowed.' : ''}"><span class="dk-mut">Pressure</span>${[-1, 0, 1].map(k => `<button class="${e7PressOf(e) === k ? 'on' : ''}" data-a="e7press" data-d="${e.d.id}" data-v="${k}" ${pr && k < 0 ? 'disabled' : ''}>${E7_PRS[k]}</button>`).join('')}</div>`; }
hxChain('raceInit', race => {
  if (!race.e5) return;
  const G0 = race.G, T = race.e5.T, dir = e7Dir(race.track, T);
  const ref = e7Shares(T, race.e5.ref.v, dir, 0), lim = ref.indexOf(Math.max(...ref));
  race.e7 = { dir, ref, lim, wmax: [] };
  race.cars.forEach(c => {
    const bal = e7Bal(G0, c.t), sh = c.e5 ? e7Shares(T, c.e5.v, dir, bal) : ref.slice();
    c.e7 = Object.assign(c.e7 || {}, { bal, sh, mx: Math.max(...sh), p: typeof WK !== 'undefined' && WK && race.G === G && !race.sprint ? e7PressOf(c) : 0, spareP: (c.e7 && c.e7.spareP) || 0 });
  });
  const mean = race.cars.reduce((a, c) => a + c.e7.mx, 0) / Math.max(1, race.cars.length);
  race.cars.forEach(c => { c.e7.wm = Math.pow(c.e7.mx / mean, 1.5); });
  if (e7('e7Tyre4')) race.msg(`🛞 ${race.track.short}: a ${E7_TNAME[E7_TN[lim]]}-limited circuit`, false);
  if (e7('e7Phys')) race.cars.filter(c => c.player).slice(0, 1).forEach(c => race.msg(`🔧 ${c.t.name}: ${e7BalTxt(c.e7.bal)} this season — ${c.e7.mx > mean * 1.03 ? 'harder than most on its tyres here' : c.e7.mx < mean * 0.97 ? 'kinder than most on its tyres here' : 'average tyre wear here'}`, false));
});
// per-corner temperatures: the heat model's set temperature, spread by each tyre's share of the work; pressure moves heat
function e7TyreT(c) { const C = c.e5, X = c.e7; if (!C || !X || !X.sh) return null; const off = -3.5 * (X.p || 0); return X.sh.map(s => ({ ts: C.tsE + (s - 1) * 26 + off, tc: C.tc + (s - 1) * 20 + off })); }
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const X = c.e7; if (c.e7bd) a += 0.45; if (!X) return a;
  if (X.spareP) a += X.spareP;
  if (!e7('e7Tyre4')) return a;
  a += 0.08 * (X.p || 0); // pressure: low = more contact patch
  if (e5Heat() && c.e5) { const w = E5_WIN[c.tyre] || 100, T4 = e7TyreT(c); if (T4) { const hot = Math.max(...T4.map(x => x.ts)) - (w + 10); if (hot > 0) a += Math.min(0.8, hot * 0.015); } }
  return a;
}; }
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments); const X = c.e7; if (!X || !e7('e7Tyre4')) return r;
  r *= (X.wm || 1) * (1 - 0.06 * (X.p || 0));
  if (e5Heat() && c.e5) { const w = E5_WIN[c.tyre] || 100, T4 = e7TyreT(c); if (T4) { const hc = Math.max(...T4.map(x => x.tc)); if (hc > w + 12 && c.e5.tc <= w + 12) r *= 1 + (hc - w - 12) * 0.02; } } // one tyre blistering on its own
  return r;
}; })(Race.prototype.wearRate);
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { let m = prev ? prev.apply(this, arguments) || 1 : 1; if (c.e7 && e7('e7Tyre4') && c.e7.p < 0) m *= 1.12; return m; }; }
e5TempTxt = (function (prev) { return function (c) {
  const h = prev.apply(this, arguments); if (!h || !e7('e7Tyre4')) return h; const T4 = e7TyreT(c); if (!T4) return h;
  const y = c && RACE && RACE.G ? RACE.G.year : 2026, w = E5_WIN[c.tyre] || 100, p0 = y >= 2011 ? [23, 21] : [19, 17];
  const psi = T4.map((x, i) => (p0[i < 2 ? 0 : 1] + (c.e7.p || 0) * 1.2 + (x.ts - w) * 0.035).toFixed(1));
  const hi = T4.reduce((b, x, i) => x.ts > T4[b].ts ? i : b, 0);
  return h.replace(/title="([^"]*)"/, (m, t) => `title="${t} · ${T4.map((x, i) => `${E7_TN[i]} ${Math.round(x.ts)}°C ${psi[i]} psi`).join(' · ')} · hottest: ${E7_TN[hi]}"`).replace('</span>', `<sub>${E7_TN[hi]}</sub></span>`);
}; })(e5TempTxt);

// ---------------- strategy re-plans under the Safety Car ----------------
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (comp || !e7('e7SCPlan') || !(this.sc || this.vsc) || !this.refuel || c.fuelLaps == null || c.player && !c.auto) return comp;
    const left = this.laps - c.laps, stopsLeft = Math.max(0, (c.stopsPlan || 0) - (c.stopsDone || 0)); if (left < 6 || !stopsLeft) return comp;
    const stint = Math.ceil(left / (stopsLeft + 1)), tank = typeof xrTankLaps === 'function' ? xrTankLaps(this) : 40;
    if (c.fuelLaps <= Math.max(3, stint * 0.55) || (left + 1 <= tank && c.fuelLaps < left * 0.5)) { c.e7rp = 1; return this.slick(c, left) || c.tyre; }
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
Race.prototype.doPit = (function (prev) { return function (c, comp) {
  const fuel0 = c.fuelLaps, r = prev.apply(this, arguments);
  try {
    const left = this.laps - c.laps, loud = c.player || c.fav;
    // refuelling races: under the Safety Car, fill to the finish if the tank allows
    if (e7('e7SCPlan') && this.refuel && (this.sc || this.vsc) && c.fuelLaps != null && c.stopsPlan > c.stopsDone) {
      const tank = typeof xrTankLaps === 'function' ? xrTankLaps(this) : 40;
      if (left + 1 <= tank && (c.auto || c.e7fill)) { const kgL = Math.min(0.31 * this.track.km, 104 / this.laps), add = Math.max(0, left + 1 - c.fuelLaps); c.fuelLaps += add; c.pitT += add * kgL / 10 * 1.5; c.stopsPlan = c.stopsDone; c.e7fill = 0; this.msg(`♻️ ${c.d.code} re-plans under the Safety Car: fuelled to the finish (${left} laps)`, loud); }
    }
    // refuelling rig faults
    if (e7('e7Rig') && this.refuel && c.fuelLaps != null && fuel0 != null && c.fuelLaps > fuel0 && this.e2 && this.e2.std) {
      const x = Math.random();
      if (x < 0.006) { c.pitT += rnd(8, 18); this.msg(`🚨 ${c.d.code} is released with the fuel hose still attached — the crew is sent flying!`, true); if (this.p3inv) this.p3inv.push({ c, why: 'UNSAFE RELEASE', what: 'UNSAFE RELEASE', at: this.t + rnd(60, 140), stage: 0, t0: this.t, fixed: 5 }); }
      else if (x < 0.0095) { c.pitT += rnd(6, 14); if (Math.random() < 0.3) { this.msg(`🔥 Fuel fire at ${c.t.name}'s pit stop — ${c.d.code} retires`, true); this.retire(c, 'Fuel fire in the pits', null); } else this.msg(`🔥 Flash fire as ${c.d.code}'s fuel nozzle comes off — the crew put it out and ${c.d.code} rejoins`, true); }
      else if (x < 0.022) { const short = Math.random() < 0.5, lost = rnd(3, 11); c.pitT += lost; if (short) { const miss = Math.max(1, Math.floor((c.fuelLaps - fuel0) * rnd(0.3, 0.6))); c.fuelLaps -= miss; if (c.player) c.stopsPlan = (c.stopsPlan || 0) + 1; this.msg(`⛽ Rig fault for ${c.d.code}: the fuel won't flow and the car leaves short-filled (${miss} laps of fuel missing, +${lost.toFixed(1)}s)`, loud || true); } else this.msg(`⛽ Rig fault for ${c.d.code}: the fuel won't flow (+${lost.toFixed(1)}s)`, loud); }
    }
  } catch (e) { }
  return r;
}; })(Race.prototype.doPit);
hxChain('onPit', (race, c) => { // tyre-only races: a cheap stop whose tyres reach the flag drops the last stop
  if (!e7('e7SCPlan') || race.refuel || !(race.sc || race.vsc) || !race.e2) return;
  const left = race.laps - c.laps; if (left < 3 || typeof e2TyreLasts !== 'function') return;
  if (e2TyreLasts(race, c, c.tyre, left) && (c.planStop || 0) < 0.95) { c.planStop = 0.97; if (c.player || c.fav) race.msg(`♻️ ${c.d.code} re-plans under the ${race.sc ? 'Safety Car' : 'VSC'}: these ${TYRES[c.tyre].name}s go to the flag`, false); }
});
hxChain('onStep', race => { // the player's call when the Safety Car comes out in a refuelling race
  if (!e7('e7SCPlan') || !race.refuel || typeof radio !== 'function') return;
  const S = race.e7sc || (race.e7sc = { was: false }); const on = !!race.sc;
  if (on && !S.was) race.cars.filter(c => c.player && !c.out && !c.finished && c.fuelLaps != null && c.stopsPlan > c.stopsDone).forEach(c => { const left = race.laps - c.laps, tank = typeof xrTankLaps === 'function' ? xrTankLaps(race) : 40; if (left > 5) radio(race, c, left + 1 <= tank ? `Safety Car. If we box now we can fuel to the end — ${left} laps.` : 'Safety Car. Box now for a cheap stop?', [[left + 1 <= tank ? 'Box — fuel to the finish' : 'Box now', 'e7fuelend'], ['Stay out', 'e7stay']]); });
  S.was = on;
});
radioAction = (function (prev) { return function (race, id, act) {
  const r = race && race.radio && race.radio.find(x => x.id === id); if (!r || !/^e7/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act;
  if (act === 'e7fuelend') { c.e7fill = 1; c.pitReq = race.slick(c, race.laps - c.laps) || c.tyre; radio(race, c, 'Copy, boxing.'); }
  if (act === 'e7stay') radio(race, c, 'Staying out.');
}; })(radioAction);

// ---------------- turbo-era fuel limits ----------------
const E7_FUEL = { 1984: [220, 0.7], 1985: [220, 0.9], 1986: [195, 1.0], 1987: [195, 0.7], 1988: [150, 1.0] }; // litres, how tight it was
const e7TurboFuel = (G0, t) => e7('e7Turbo') && E7_FUEL[G0.year] && typeof e4Turbo === 'function' && e4Turbo(G0, t);
hxChain('raceInit', race => {
  if (race.refuel || race.sprint || !race.e2 || !race.e2.std || !E7_FUEL[race.G.year]) return;
  let n = 0; race.cars.forEach(c => { if (c.e2 && e7TurboFuel(race.G, c.t)) { c.e2.fuel -= 0.6 * E7_FUEL[race.G.year][1] * rnd(0.5, 1.2); c.e7tf = 1; n++; } });
  if (n) race.msg(`⛽ Turbo fuel limit: ${E7_FUEL[race.G.year][0]} litres for the turbo cars — expect them to turn the boost down`, false);
});
hxChain('onLap', (race, c, n) => {
  if (!c.e7tf || !c.e2 || race.refuel || c.out || c.finished || !e7('e7Turbo')) return;
  const K = E7_FUEL[race.G.year] ? E7_FUEL[race.G.year][1] : 0; if (!K) return;
  c.e2.fuel -= 0.03 * K * (race.sc ? 0 : c.mode === 'push' ? 1.8 : c.mode === 'save' ? 0.3 : 1);
  const left = race.laps - n;
  // turning the boost down: slower, but it brings the car home (drivers on the player's team leave it to the pit wall's call)
  if (!c.e7bd && c.e2.fuel < -0.9 && left > 1 && (c.auto || !c.player)) { c.e7bd = 1; if (c.player || c.fav) race.msg(`⛽ ${c.d.code} turns the boost down to make the finish`, false); }
  if (c.e7bd) { c.e2.fuel += 0.14 * (0.6 + 0.4 * Math.random()); if (c.e2.fuel > -0.2) c.e7bd = 0; }
  if (left <= 4 && left > 0 && c.e2.fuel < -2.4 && Math.random() < (-c.e2.fuel - 2.4) * 0.25) race.retire(c, 'Out of fuel', null);
});

// ---------------- qualifying tyres and engines, part 2 ----------------
const E7_BOOST = [[/bmw|megatron/i, 1.0], [/honda/i, 0.9], [/ferrari/i, 0.8], [/renault/i, 0.8], [/tag|porsche/i, 0.6], [/hart/i, 0.6], [/ford|cosworth/i, 0.6], [/alfa/i, 0.5], [/zakspeed/i, 0.5], [/motori moderni/i, 0.4]];
function e7Boost(G0, t) { const c = typeof e4Car === 'function' ? e4Car(G0, t) : null, s = c ? String(c[1] || '') : ''; for (const [re, k] of E7_BOOST) if (re.test(s)) return k; return 0.6; }
const e7QTyreYr = y => y >= 1974 && y <= 1991;
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && o.quali && e7('e7Quali') && G0 && c && c.t) {
      const y = G0.year;
      if (y >= 1983 && y <= 1988 && typeof e4Turbo === 'function' && e4Turbo(G0, c.t)) lt -= (e7Boost(G0, c.t) - 0.7) * 0.6 * (0.5 + (track.pw || 0.5)); // who had the most qualifying boost
      if (e7QTyreYr(y) && typeof e4Car === 'function') { const s = String((e4Car(G0, c.t) || [])[2] || ''); if (/pirelli/i.test(s) && y >= 1989) lt -= 0.3; if (/michelin/i.test(s) && y >= 1979 && y <= 1984) lt -= 0.15; }
    }
    if (o && !o.quali && G0 && c && c.d && e7('e7Res') && G0.e7sub && G0.e7sub[c.d.id] === G0.year) { const X = typeof e6Exp === 'function' ? e6Exp(G0, c.d) : null; lt += 0.35 * Math.max(0, 1 - (X ? X.laps : 0) / 250); } // a stand-in has no seat time
    if (o && G0 && c && c.d && e7('e7EngMkt') && typeof e6Eng === 'function' && e6('e6Eng')) lt -= (e7EngRating(G0, c.d) - 75) * 0.003;
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
const E7_QL = QualiLive;
QualiLive = class extends E7_QL {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      this.e7spare = new Set();
      if (!e7('e7Quali') || opts.h2h || this.cu) return;
      const y = G0.year, qt = e7QTyreYr(y);
      this.cars.forEach(c => c.runs.forEach(r => {
        if (qt && !r.crash && Math.random() < 0.09) { const p = rnd(0.3, 1.4); r.fly += p; r.e7tr = p; } // traffic on the only lap the qualifiers are good for
        if (y >= 1983 && y <= 1988 && typeof e4Turbo === 'function' && e4Turbo(G0, c.t) && !r.crash && Math.random() < 0.025) { r.boom = true; r.aborted = true; r.abortT = r.start + r.OL; } // the qualifying engine lets go
      }));
    } catch (e) { }
  }
  step(dt) {
    super.step(dt);
    try { for (const c of this.cars) for (const r of c.runs) {
      if (r.e7tr && !r.e7m && r.timed) { r.e7m = 1; if (c.player || c.fav) this.msg(`🚗 ${c.d.code} meets traffic on the qualifying tyres — the set is gone (+${r.e7tr.toFixed(1)}s)`, false); }
      if (r.boom && !r.e7m && this.t >= r.abortT) { r.e7m = 1; this.msg(`💥 ${c.d.code}'s qualifying engine blows on the out lap`, c.player || c.fav); this.e7Spare(c, 'engine'); }
    } } catch (e) { }
  }
  crash(c, r) {
    super.crash(c, r);
    try { if (r) r.done = true; if (this.e7Spare(c, 'crash')) { c.out = false; c.phase = 'garage'; } } catch (e) { }
  }
  e7Spare(c, why) { // the team's spare car: one per team per session, until 2007
    const y = this.G.year; if (!e7('e7Spare') || y < 1970 || y > 2007 || this.e7spare.has(c.t.id)) return false;
    const left = c.runs.filter(r => !r.done && r.start > this.t); if (!left.length) return false;
    this.e7spare.add(c.t.id); left.forEach(r => { r.fly += 0.3; });
    this.msg(`🔁 ${c.d.code} runs to the ${c.t.name} spare car${why === 'crash' ? ' after the crash' : ''} — set up for his team-mate, about 0.3s slower`, true);
    return true;
  }
};

// ---------------- spare cars in the race ----------------
const e7SpareYr = y => y >= 1970 && y <= 2007;
hxChain('raceInit', race => {
  if (!e7('e7Spare') || race.sprint || !race.e2 || !race.e2.std) return;
  const y = race.G.year, used = new Set();
  race.cars.forEach(c => {
    if (Math.random() > (y < 1990 ? 0.012 : 0.006)) return;
    const back = Math.min(...race.cars.map(x => x.dist)) - 60;
    if (e7SpareYr(y) && !used.has(c.t.id)) { used.add(c.t.id); c.dist = back; c.spin = Math.max(c.spin || 0, 5); c.e7 = Object.assign(c.e7 || {}, { spareP: 0.3 }); race.msg(`🔁 ${c.d.code}'s car fails on the grid — he starts from the pit lane in the spare car`, true); }
    else if (Math.random() < 0.5) { c.dist = back; c.spin = Math.max(c.spin || 0, 25); race.msg(`🔧 ${c.d.code}'s car fails on the grid — the mechanics fix it and he starts from the pit lane`, true); }
  });
});
if (typeof rfBegin === 'function') rfBegin = (function (prev) { return function (race) {
  const fresh = race.red && race.red.t0 == null, r = prev.apply(this, arguments);
  try {
    if (!fresh || !e7('e7Spare') || !e7SpareYr(race.G.year) || race.leaderLap > 2 || !race.red) return r;
    const used = new Set(race.cars.filter(c => c.e7 && c.e7.spareP).map(c => c.t.id)), R = race.red;
    race.cars.filter(c => c.out && /crash|collision|accident|spun|contact|wall|barrier|gravel/i.test(String(c.out)) && !used.has(c.t.id)).forEach(c => {
      used.add(c.t.id); c.out = null; c.dnfLap = null; c.pitT = 0; c.e7 = Object.assign(c.e7 || {}, { spareP: 0.3 });
      R.order = (R.order || []).concat(c.d.id); R.down = R.down || {}; R.down[c.d.id] = 0; c.laps = Math.max(c.laps, race.leaderLap - 1); c.dist = c.laps * race.L;
      race.msg(`🔁 ${c.d.code} will take the restart in the spare car, from the back`, true);
    });
  } catch (e) { }
  return r;
}; })(rfBegin);

// ---------------- reserve drivers and illness ----------------
function e7ResEnsure(G0) {
  if (!e7('e7Res') || typeof crPool !== 'function' || !G0 || !G0.teams) return;
  const keep = G0.crRes && G0.crRes._y === G0.year ? G0.crRes : { _y: G0.year };
  const taken = new Set(Object.values(G0.drivers).filter(d => d.team).map(d => d.id).concat(Object.values(keep)));
  Object.values(G0.teams).filter(t => !t.xt).forEach(t => {
    if (keep[t.id] && G0.drivers[keep[t.id]] && !G0.drivers[keep[t.id]].team) return;
    const pool = crPool(G0, taken), d = pool.find(x => x.hteam === t.id) || pool[0]; if (!d) return;
    keep[t.id] = d.id; taken.add(d.id); if (typeof crNum === 'function') crNum(G0, d);
  });
  G0.crRes = keep;
}
weekendEntries = (function (prev) { return function (G0) {
  if (e7('e7Res')) try { e7ResEnsure(G0); } catch (e) { }
  let L = prev.apply(this, arguments);
  try {
    if (!e7('e7Res') || !G0.crRes) return L;
    const key = G0.year + ':' + G0.round, I = G0.e7ill || (G0.e7ill = {});
    if (!I[key]) { I[key] = L.filter(e => !e.standin && Math.random() < 0.0025).map(e => e.d.id); I[key].forEach(id => { const d = G0.drivers[id]; if (d) news(G0, `🤒 ${d.name} is ill and can't race this weekend.`); }); }
    const used = new Set(L.map(e => e.d.id));
    I[key].forEach(id => {
      const i = L.findIndex(e => e.d.id === id); if (i < 0) return; const e = L[i];
      const rid = G0.crRes[e.t.id], d = rid && G0.drivers[rid] && !used.has(rid) ? G0.drivers[rid] : (typeof crPool === 'function' ? crPool(G0, used)[0] : null);
      if (!d) return; used.add(d.id); if (typeof crNum === 'function') crNum(G0, d);
      L[i] = { d, t: e.t, setup: rnd(0.3, 0.45), tyreKnow: rnd(0.15, 0.4), qualiPrep: rnd(0.15, 0.4), standin: true, simFor: e.d.id };
      if (!I[key + 'n' + id]) { I[key + 'n' + id] = 1; news(G0, `🔁 Reserve driver ${d.name} replaces ${e.d.name} at ${e.t.name} (B1.7.2: before qualifying).`); }
    });
    G0.e7sub = G0.e7sub || {}; L.forEach(e => { if (e.standin) G0.e7sub[e.d.id] = G0.year; });
  } catch (e) { }
  return L;
}; })(weekendEntries);
A.e7res = el => { e7ResEnsure(G); G.crRes[G.player] = el.dataset.v; const d = G.drivers[el.dataset.v]; if (d && typeof crNum === 'function') crNum(G, d); news(G, `🧢 ${d ? d.name : 'A new driver'} is ${G.teams[G.player].name}'s reserve driver.`); render(); };

// ---------------- race engineer market ----------------
function e7EngRating(G0, d) { const E = e6Eng(G0, d); if (E.rating == null) E.rating = Math.round(62 + e7R(d.id + ':er:' + E.name) * 28); return E.rating; }
e6Eng = (function (prev) { return function (G0, d) {
  const S = G0.e6eng || (G0.e6eng = {}); let E = prev.apply(this, arguments);
  try {
    if (e7('e7EngMkt') && d.team && E.team && E.team !== d.team && !E.hired) { // the driver changed team: some engineers go with him
      const loud = G0.player && d.team === G0.player;
      if (e7R(d.id + ':follow:' + G0.year) < 0.3) { E.team = d.team; if (loud) news(G0, `🎧 ${E.name} follows ${d.name} to ${G0.teams[d.team] ? G0.teams[d.team].name : 'the team'}.`); }
      else { const fid = d.id + ':' + G0.year; delete S[d.id]; E = prev.call(this, G0, Object.assign({}, d, { id: fid })); delete S[fid]; S[d.id] = E; if (loud) news(G0, `🎧 ${d.name} starts working with a new race engineer, ${E.name}.`); }
    }
    if (d.team) E.team = d.team;
  } catch (e) { }
  return E;
}; })(e6Eng);
function e7Mkt(G0) {
  if (G0.e7mkt && G0.e7mkt.y === G0.year) return G0.e7mkt.list;
  const list = []; for (let i = 0; i < 6; i++) { const r = e7R('mkt' + G0.year + ':' + i), n = E6_ENG_NAMES[Math.floor(e7R('mn' + G0.year + i) * E6_ENG_NAMES.length)] + ' ' + E6_LAST[Math.floor(e7R('ml' + G0.year + i) * E6_LAST.length)]; const rating = Math.round(60 + r * 34); list.push({ name: n, style: ['calm', 'direct', 'technical'][Math.floor(e7R('ms' + G0.year + i) * 3)], rating, cost: Math.round((0.2 + Math.max(0, rating - 60) * 0.03) * 10) / 10 }); }
  G0.e7mkt = { y: G0.year, list }; return list;
}
A.e7hire = el => {
  const d = G.drivers[el.dataset.d], L = e7Mkt(G), k = +el.dataset.v, c = L[k], me = G.teams[G.player]; if (!d || !c) return;
  if (me.money < c.cost) { toast('Not enough money.'); return; }
  me.money -= c.cost; const old = e6Eng(G, d); L.splice(k, 1); L.push({ name: old.name, style: old.style, rating: e7EngRating(G, d), cost: Math.round((0.2 + Math.max(0, e7EngRating(G, d) - 60) * 0.03) * 10) / 10 });
  G.e6eng[d.id] = { name: c.name, style: c.style, yrs: 0, rating: c.rating, team: G.player, hired: true };
  news(G, `🎧 ${me.name} hire ${c.name} (${c.rating}) as ${d.name}'s race engineer.`); render();
};
if (typeof A !== 'undefined' && A.endseason) { const _e7es = A.endseason; A.endseason = function () {
  try { if (e7('e7EngMkt') && G && G.player && G.e6eng) Object.values(G.drivers).filter(d => d.team === G.player).forEach(d => { const E = G.e6eng[d.id]; if (E && (E.rating || 0) >= 84 && (E.yrs || 0) >= 1 && Math.random() < 0.25) { news(G, `🎧 A rival team poaches ${E.name}, ${d.name}'s race engineer. Hire a replacement in HQ ▸ Team.`); delete G.e6eng[d.id]; } }); } catch (e) { }
  return _e7es.apply(this, arguments);
}; }
// HQ ▸ Team: engineers and the reserve driver
if (typeof hqTeam === 'function') hqTeam = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player) return h;
  let add = '';
  try {
    const mine = Object.values(G.drivers).filter(d => d.team === G.player);
    if (e7('e7EngMkt') && e6('e6Eng')) {
      const L = e7Mkt(G), me = G.teams[G.player];
      add += `<div class="card"><h3>Race engineers</h3>${mine.map(d => { const E = e6Eng(G, d); return `<div class="row news"><div class="sp"><b>${esc(E.name)}</b><div class="small mut">${esc(d.name)} · ${E6_STYLE[E.style]} · chemistry ${Math.round(e6Fit(G, d) * 100)}% · ${E.yrs || 0} yr together</div></div><span class="pill">${e7EngRating(G, d)}</span></div>`; }).join('')}
        <div class="small mut" style="margin:8px 0 4px">Engineer market — rating adds lap time (about 0.03s per 10 points); chemistry depends on the style and your driver's personality.</div>
        ${L.map((c, i) => `<div class="row news"><div class="sp"><b>${esc(c.name)}</b><div class="small mut">${E6_STYLE[c.style]} style · $${c.cost}M</div></div><span class="pill">${c.rating}</span>${mine.map(d => `<button class="sm" data-a="e7hire" data-d="${d.id}" data-v="${i}" ${me.money < c.cost ? 'disabled' : ''}>For ${esc(d.code || d.name)}</button>`).join('')}</div>`).join('')}</div>`;
    }
    if (e7('e7Res')) {
      e7ResEnsure(G); const rid = G.crRes && G.crRes[G.player], rd = rid && G.drivers[rid];
      const pool = typeof crPool === 'function' ? crPool(G, new Set(Object.values(G.drivers).filter(d => d.team).map(d => d.id).concat(Object.entries(G.crRes || {}).filter(([k]) => k !== '_y' && k !== G.player).map(([, v]) => v)))).slice(0, 5) : [];
      add += `<div class="card"><h3>Reserve driver</h3><div class="small mut" style="margin-bottom:6px">Races when a driver is ill or injured. A stand-in starts with no seat time (about 0.35s a lap, gone after ~250 laps).</div>${rd ? `<div class="row news"><b class="sp">${flag(rd.nat)} ${esc(rd.name)}</b><span class="pill">OVR ${typeof overall === 'function' ? overall(rd).toFixed(1) : ''}</span></div>` : ''}
        ${pool.filter(d => d.id !== rid).map(d => `<div class="row news"><span class="sp">${flag(d.nat)} ${esc(d.name)} <span class="small mut">age ${d.age}</span></span><span class="pill">OVR ${typeof overall === 'function' ? overall(d).toFixed(1) : ''}</span><button class="sm" data-a="e7res" data-v="${d.id}">Make reserve</button></div>`).join('')}</div>`;
    }
  } catch (e) { console.warn(e); }
  return add ? h.replace(/<\/div>\s*$/, add + '</div>') : h;
}; })(hqTeam);

// ---------------- self-tuning calibration ----------------
// per 5-year era multipliers on retirements and overtaking, found by calib.html; stored in this browser
var CAL_TUNE = {};
try { if (!/calib=1/.test(location.search)) CAL_TUNE = JSON.parse(localStorage.getItem('cd_caltune') || '{}') || {}; } catch (e) { CAL_TUNE = {}; }
const e7Tune = (race, k) => { if (!e7('e7Tune') || !race || !race.G) return 1; const T = CAL_TUNE[Math.floor(race.G.year / 5) * 5]; return T && T[k] ? T[k] : 1; };
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; return m * e7Tune(race, 'dnf'); }; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; return m * e7Tune(race, 'dnf'); }; }
{ const prev = XPH.passMul; XPH.passMul = function (race, c, a) { let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m; return m * e7Tune(race, 'ps'); }; }
function calTuneInfo() { const k = Object.keys(CAL_TUNE || {}); return k.length ? `${k.length} era${k.length > 1 ? 's' : ''} tuned` : 'not tuned yet'; }
A.e7untune = () => { if (!confirm('Remove the self-tuned calibration and go back to the built-in tables?')) return; CAL_TUNE = {}; try { localStorage.removeItem('cd_caltune'); } catch (e) { } render(); };
simPanel = (function (prev) { return function () { const h = prev.apply(this, arguments); return typeof h === 'string' ? h + `<div class="small" style="margin-top:6px">🎛️ Self-tuned calibration: <b>${calTuneInfo()}</b>${Object.keys(CAL_TUNE || {}).length ? ' <button class="sm" data-a="e7untune">Reset</button>' : ' — run "Self-tune" in the calibration suite, then "Apply to my game"'}.</div>` : h; }; })(simPanel);
