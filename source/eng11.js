// ===================== RACE ENGINE 4.2 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.2".
//  · Racing character: aggression, defending and risk per driver; they shape how often a driver attacks, how hard he
//    covers the inside, how often a squeeze ends in contact and how often he makes a mistake.
//  · Plan A, B and C: the strategy simulation compares whole plans (no stop, one stop, two stops, with compounds and the
//    traffic a car rejoins into) and re-plans every few laps and at Safety Cars; your cars can be told which to follow.
//  · Ride height and wing level: set-up choices in practice, locked for the race by parc fermé from 2003. Lower is faster
//    but bottoms out on bumps and wears the plank; more wing helps in corners and costs top speed.
//  · Weekend track evolution: rubber laid in practice and qualifying carries into the race; rain washes it off.
//  · Weather fronts across the weekend: fronts arrive and leave on a timeline from Friday to Sunday, so practice,
//    qualifying and the race share the same weather; the forecast shows the window and how sure it is.
//  · Fuel sample and weight checks: post-race checks of the minimum fuel sample and the car's minimum weight.
//  · Measured height data: published elevation changes for about 50 circuits scale every height profile.
//  · Wear carried between races: engine and gearbox wear follow how hard each race was on them.
//  · Team pace calibration: calib.html compares each team's simulated points with its real season and tunes its pace.
//  · Speed budget 3: the calibration suite runs its simulations in background threads (Web Workers), several at once.

Object.assign(SIM_DEF, { e11Char: true, e11Plan: true, e11Setup: true, e11Evo: true, e11Wx: true, e11Scrut: true, e11Elev: true, e11Wear: true, e11Team: true });
SIM_UI.push(['Race engine 4.2', [
  ['e11Char', 'Racing character (aggression, defending, risk)', 'bool'], ['e11Plan', 'Plan A, B and C strategy', 'bool'], ['e11Setup', 'Ride height and wing level', 'bool'],
  ['e11Evo', 'Weekend track evolution', 'bool'], ['e11Wx', 'Weather fronts across the weekend', 'bool'], ['e11Scrut', 'Fuel sample and weight checks', 'bool'],
  ['e11Elev', 'Measured elevation data', 'bool'], ['e11Wear', 'Engine and gearbox wear carried between races', 'bool'], ['e11Team', 'Use the team pace calibration (from calib.html)', 'bool']]]);
const e11on = k => { try { return !!simC(k); } catch (e) { return false; } };
Object.assign(FIA_APPLIED, { 'C4.1': 'Minimum weight: a car found under the minimum weight after the race is disqualified.', 'C6.6.2': 'Fuel sample: at least one litre must be available for sampling after the race.' });

// ---------------- racing character ----------------
function e11Char(d) {
  const r = i => e7R(d.id + ':ch' + i), cr = ((d.craft || 80) - 80) / 40, cs = ((d.cons || 80) - 80) / 40;
  return { agg: clamp(0.5 + (r(1) - 0.5) * 0.8 + cr * 0.15, 0, 1), def: clamp(0.5 + (r(2) - 0.5) * 0.8 + cr * 0.2, 0, 1), risk: clamp(0.5 + (r(3) - 0.5) * 0.8 - cs * 0.3, 0, 1) };
}
function e11Agg(d) { return e11on('e11Char') ? 0.5 + e11Char(d).agg : 1; }
function e11Def(d) { return e11on('e11Char') ? 0.6 + 0.8 * e11Char(d).def : 1; }
{ const prev = XPH.passMul; XPH.passMul = function (race, c, a) { let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0 || !e11on('e11Char')) return m; return m * (0.7 + 0.6 * e11Char(c.d).agg) / (0.8 + 0.4 * e11Char(a.d).def); }; }
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; return e11on('e11Char') ? m * (0.75 + 0.5 * e11Char(c.d).risk) : m; }; }
const e11Word = (v, lo, mid, hi) => v < 0.35 ? lo : v > 0.65 ? hi : mid;
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments); if (!e11on('e11Char') || !d) return h;
  const C = e11Char(d); return `<div class="dp-sh" style="margin-top:8px">RACING CHARACTER</div><div class="small">${e11Word(C.agg, 'Patient', 'Opportunist', 'Aggressive')} attacker · ${e11Word(C.def, 'Gives room', 'Firm defender', 'Hard defender')} · ${e11Word(C.risk, 'Low risk', 'Calculated risk', 'Risk-taker')}</div>` + h;
}; })(e6EngLine);

// ---------------- Plan A, B and C ----------------
function e11PlanSim(race, c, stops, tyres, rng, n, atAbs) { // expected time to the flag for a whole plan
  const left = race.laps - c.laps; if (left <= 0) return 0;
  const base = (c.e2 && c.e2.ema) || c.curLT || race.track.base, loss = typeof e10PitLoss === 'function' ? e10PitLoss(race) : 23, pSC = race.rules && race.rules.sc ? 0.012 : 0;
  const rate0 = race.wearRate(c), rel = t => (TYRES[t] ? TYRES[t].wear : 1) / Math.max(0.01, TYRES[c.tyre] ? TYRES[c.tyre].wear : 1), off = t => (TYRES[t] ? TYRES[t].off : 0) - (TYRES[c.tyre] ? TYRES[c.tyre].off : 0);
  const at = atAbs ? atAbs.map(l => l - c.laps) : []; if (!atAbs) for (let s = 1; s <= stops; s++) at.push(Math.round(left * s / (stops + 1)));
  // traffic after a stop: cars within the pit loss behind us now are ahead after the stop
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c); let traf = 0;
  for (let k = i + 1; k < ord.length && k < i + 6; k++) { const g = typeof e2Gap === 'function' ? e2Gap(race, c, ord[k]) : 99; if (g < loss) traf += 0.35; }
  let tot = 0;
  for (let k = 0; k < n; k++) {
    let w = c.wear, t = 0, si = 0, ty = c.tyre, rate = rate0, o = 0;
    for (let L = 0; L < left; L++) {
      const sc = rng() < pSC;
      if (si < at.length && (L >= at[si] || (sc && L >= at[si] - 4))) { t += loss * (sc ? 0.55 : 1) + traf * (sc ? 0.3 : 1); ty = tyres[si] || ty; rate = rate0 * rel(ty); o = off(ty); w = 0; si++; }
      t += base + o + 2.8 * w * w + Math.max(0, w - 0.85) * 25 + (rng() - 0.5) * 0.6; w += rate;
    }
    tot += t;
  }
  return tot / n;
}
function e11Plans(race, c) {
  const left = race.laps - c.laps; if (left < 4) return null;
  const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':plan:' + c.d.id + ':' + c.laps)), r = typeof e10StratR === 'function' ? e10StratR(race.G, c.t) : 75, n = r >= 85 ? 16 : r >= 70 ? 12 : 8;
  const lasts = (t, laps) => TYRES[t] && TYRES[t].wear * (0.5 + race.track.wear) * (1.35 - c.d.tyre / 150) * (race.rules.wearMul || 1) * laps < (typeof e12on === 'function' && e12on('e12Plan') ? 0.72 : 0.9); // the full tyre model (4.3) knows the cliff starts near 70%
  const need2 = race.rules.twoCompound && !race.anyWetUsed(c) && c.used.size < 2, P = [];
  [0, 1, 2].forEach(s => {
    const stint = Math.ceil(left / (s + 1)); if (s === 0 && (!lasts(c.tyre, left) || need2)) return;
    const pickT = () => ['S', 'M', 'H'].filter(t => lasts(t, stint))[0] || 'H', tyres = []; for (let k = 0; k < s; k++) tyres.push(pickT());
    if (need2 && s > 0 && tyres.every(t => t === c.tyre)) tyres[tyres.length - 1] = c.tyre === 'H' ? 'M' : 'H';
    // the first stop when the current tyres reach their planned wear (not later than an even split allows), the rest evenly
    const rate = Math.max(0.002, race.wearRate(c)), life = Math.max(1, Math.round(((c.planStop || 0.7) - c.wear) / rate)), at = [];
    if (s > 0) { const a0 = c.laps + clamp(Math.min(life, Math.round(left / (s + 1)) + 4), 1, left - 2); at.push(a0); for (let k = 1; k < s; k++) at.push(a0 + Math.round((race.laps - a0) * k / s)); }
    P.push({ stops: s, tyres, at, T: e11PlanSim(race, c, s, tyres, rng, n, at) });
  });
  if (!P.length) return null;
  const noise = (90 - r) * 0.03; P.forEach(p => p.T += (rng() - 0.5) * 2 * noise);
  P.sort((a, b) => a.T - b.T); P.forEach((p, i) => p.k = 'ABC'[i] || '?');
  return P;
}
const e11PlanTxt = p => p.stops === 0 ? 'no stop' : `${p.stops} stop${p.stops > 1 ? 's' : ''} (${p.tyres.map(t => TYRES[t].name[0]).join('-')}, lap ${p.at.join('/')})`;
hxChain('onLap', (race, c, n) => {
  if (!e11on('e11Plan') || c.out || c.finished || !race.e2 || !race.e2.std || race.sprint || race.idealTyre() || 'IW'.includes(c.tyre)) return;
  const X = c.e11 || (c.e11 = {}), sc = !!(race.sc || race.vsc);
  if (!X.plans || n - X.at >= 5 || (sc && !X.sc) || X.pitted) { try { X.plans = e11Plans(race, c); X.at = n; X.pitted = 0; } catch (e) { X.plans = null; } }
  X.sc = sc;
});
hxChain('onPit', (race, c) => { if (c.e11) c.e11.pitted = 1; });
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!e11on('e11Plan') || (c.player && c.auto === false) || !c.e11 || !c.e11.plans || this.idealTyre() || 'IW'.includes(c.tyre) || (comp && 'IW'.includes(comp))) return comp;
    if (this.refuel && c.fuelLaps != null && c.fuelLaps <= 2) return comp;
    const P = c.e11.plans, want = (c.player && c.e11.choice ? P.find(p => p.k === c.e11.choice) : c.e11.aiChoice ? P.find(p => p.k === c.e11.aiChoice) : null) || P[0], left = this.laps - c.laps;
    if (c.wear > 0.9 || left < 3) return comp;
    const next = want.at.find(l => l >= c.laps - 1);
    // committed whole-race plans (4.3, tuned per era in 4.4): the plan fixes the number of stops and the compounds,
    // the tyres and the race decide the lap within an era-tuned window
    if (!c.player && !this.sc && !this.vsc && typeof e13CommitOn === 'function' && e13CommitOn(this)) { const r = e13CommitPit(this, c, comp, want, left); if (r !== undefined) return r; }
    const follow = (c.player && c.e11.choice) || this.sc || this.vsc; // AI cars re-plan around Safety Cars; between them their own wear-based stops stand
    if (follow && next != null && c.laps >= next && !comp) { const t = want.tyres[want.at.indexOf(next)] || this.slick(c, left) || c.tyre; if (c.player || c.fav) this.msg(`📋 ${c.d.code}: Plan ${want.k} — boxing for ${TYRES[t].name}s`, false); return t; }
    if (comp && want.tyres.length && follow) { const t = want.tyres[0]; if (t && TYRES[t]) return t; }
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
A.e11plan = el => { const R = RACE; if (!R) return; const c = R.cars.find(x => x.d.id === el.dataset.d); if (!c) return; c.e11 = c.e11 || {}; c.e11.choice = el.dataset.v; c.auto = true; R.msg(`📋 ${c.d.code} switches to Plan ${el.dataset.v}`, false); if (typeof updateRaceUI === 'function') updateRaceUI(); };
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments) || ''; if (!c || !e11on('e11Plan') || !c.player || !c.e11 || !c.e11.plans) return h;
  h = h.replace(/ <span class="e9bt" style="color:#fbbf24"[^]*?<\/span>/, ''); // the plans replace the two-option prediction
  const ch = c.e11.choice || 'A';
  return h + ` <span class="e9bt" style="color:#fbbf24" title="Head of Strategy: whole plans simulated forward, best first. Click to follow one (auto strategy).">📋 ${c.e11.plans.slice(0, 3).map(p => `<a data-a="e11plan" data-d="${c.d.id}" data-v="${p.k}" style="cursor:pointer;${p.k === ch ? 'text-decoration:underline;font-weight:700' : ''}">${p.k}: ${e11PlanTxt(p)}</a>`).join(' · ')}</span>`;
}; })(e5TempTxt);

// ---------------- ride height and wing level ----------------
const E11_LV = { '-1': 'Low', 0: 'Mid', 1: 'High' };
const e11GE = y => (y >= 1978 && y <= 1982) || y >= 2022; // ground-effect cars: ride height matters most
function e11Set(e) {
  if (typeof WK === 'undefined' || !WK) return { wg: 0, rh: 0 }; WK.e11s = WK.e11s || {}; const id = e.d.id;
  if (!WK.e11s[id]) { const t = WK.track, street = typeof E3_STREET !== 'undefined' && E3_STREET.has(t.id); WK.e11s[id] = { wg: (t.pw || 0.5) > 0.62 ? -1 : (t.df || 0.5) > 0.65 ? 1 : 0, rh: street ? 1 : (t.wear || 0.5) < 0.45 ? -1 : 0 }; }
  return WK.e11s[id];
}
const e11Locked = () => typeof WK !== 'undefined' && WK && G && G.year >= 2003 && (WK.stage === 'grid' || WK.stage === 'race');
A.e11set = el => { if (e11Locked() && !confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.e11s = WK.e11s || {}; const s = e11Set({ d: { id: el.dataset.d } }); s[el.dataset.k] = +el.dataset.v; if (e11Locked() && typeof e4PfOn === 'function') { WK.pfPit = WK.pfPit || {}; WK.pfPit[el.dataset.d] = 1; } render(); };
function e11SetBtns(e) {
  if (!e11on('e11Setup') || !e7('e7Phys') || typeof WK === 'undefined' || !WK) return ''; const s = e11Set(e);
  const seg = (k, lab) => `<span class="dk-mut" style="margin-left:6px">${lab}</span>${[-1, 0, 1].map(v => `<button class="${s[k] === v ? 'on' : ''}" data-a="e11set" data-d="${e.d.id}" data-k="${k}" data-v="${v}">${E11_LV[v]}</button>`).join('')}`;
  return `<span class="dk-seg" title="Wing: more is quicker in corners, slower on the straights. Ride height: lower is faster${e11GE(G.year) ? ' (a lot, with ground-effect cars)' : ''} but bottoms out on bumps and wears the plank. Locked by parc fermé after qualifying from 2003.">${seg('wg', 'Wing')}${seg('rh', 'Ride')}</span>`;
}
e8AimBtns = (function (prev) { return function (e) { return (prev.apply(this, arguments) || '') + e11SetBtns(e); }; })(e8AimBtns);
const E11_LT = new Map();
function e11SetDelta(G0, d, t, track) {
  if (!e11on('e11Setup') || !e7('e7Phys') || typeof WK === 'undefined' || !WK || WK.track !== track) return 0;
  const s = e11Set({ d }), key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90) + ':' + t.id + ':' + s.wg + ':' + s.rh + ':' + (() => { try { const k = e5CarOf(G0, t); return [k.m, k.P, k.kD, k.kL, k.mu, k.b, k.h, k.wb, k.wr, k.kc, k.bal].join(':'); } catch (e) { return 0; } })();
  if (!E11_LT.has(key)) {
    let dl = 0;
    try { const T = e5Track(track), car = e5CarOf(G0, t), a = e5Lap(T, car).t, ge = e11GE(G0.year) ? 1.6 : 1; car.kL *= (1 + 0.07 * s.wg) * (1 - 0.04 * s.rh * ge); car.kD *= 1 + 0.06 * s.wg; dl = (e5Lap(T, car).t - a) * track.base / Math.max(1, a);
      const street = typeof E3_STREET !== 'undefined' && E3_STREET.has(track.id); let comp = 0; if (T.kz) for (let j = 0; j < T.N; j++) if (T.kz[j] > 0.0008) comp++;
      if (s.rh < 0 && (street || comp > 8)) dl += 0.12 * ge; // bottoming out on bumps and compressions
    } catch (e) { }
    E11_LT.set(key, clamp(dl, -0.8, 0.8)); if (E11_LT.size > 3000) E11_LT.clear();
  }
  return E11_LT.get(key);
}
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) { let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0 || !e11on('e11Setup') || !race.e9t || c._e9j == null || !c.e11s) return m; return m * (1 - 0.012 * c.e11s.wg * (race.e9t.sw[c._e9j] - 0.4)); }; } // top speed against cornering speed
hxChain('raceInit', race => { if (typeof WK !== 'undefined' && WK && race.G === G) race.cars.forEach(c => { c.e11s = Object.assign({}, e11Set(c)); }); });

// ---------------- weekend track evolution and weather fronts ----------------
function e11SessWet(F, h0, h1) { let w = 0; for (const f of F) { const a = Math.max(h0, f.from), b = Math.min(h1, f.to); if (b > a) w = Math.max(w, f.k * (b - a) / Math.max(0.5, h1 - h0)); } return clamp(w, 0, 1); }
const E11_H = { fp1: 3, fp2: 7, fp3: 27, q: 30, race: 53 }; // hours after Friday 09:00
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (typeof WK === 'undefined' || !WK || !WK.track || typeof G === 'undefined' || !G) return r;
    WK.e11ev = 0.05;
    if (e11on('e11Wx') && WK.weather && G.weatherOn !== false) {
      const R = e9Mulberry(e9SeedOf(G, 'fronts')), rr = (a, b) => a + R() * (b - a), p = clamp(WK.track.rain || 0.2, 0.03, 0.6), F = [], n = R() < p ? (R() < 0.35 ? 2 : 1) : 0;
      for (let i = 0; i < n; i++) { const from = rr(-4, 62), dur = rr(2, 10); F.push({ from, to: from + dur, k: rr(0.45, 0.95) }); }
      WK.e11f = F;
      const lapH = (WK.track.base || 90) * WK.track.laps / 3600, raceH = [E11_H.race, E11_H.race + lapH];
      WK.e11fp = [e11SessWet(F, E11_H.fp1, E11_H.fp1 + 1), e11SessWet(F, E11_H.fp2, E11_H.fp2 + 1), e11SessWet(F, E11_H.fp3, E11_H.fp3 + 1)];
      WK.weather.quali = e11SessWet(F, E11_H.q, E11_H.q + 1);
      const at = h => F.reduce((w, f) => h >= f.from && h < f.to ? Math.max(w, f.k) : w, 0);
      WK.weather.start = at(raceH[0]); const plan = []; let last = WK.weather.start;
      for (let L = 1; L < WK.track.laps; L++) { const w = at(raceH[0] + lapH * L / WK.track.laps); if (Math.abs(w - last) > 0.1) { plan.push({ lap: L, target: w }); last = w; } }
      WK.weather.plan = plan;
      // the forecast: the window and how sure it is
      const at9 = h => h + 9, day = h => ['Fri', 'Sat', 'Sun', 'Mon'][clamp(Math.floor(at9(h) / 24), 0, 3)], clk = h => `${String(Math.floor(((at9(h) % 24) + 24) % 24)).padStart(2, '0')}:00`, when = h => `${day(h)} ${clk(h)}`;
      WK.forecast = F.length ? F.map(f => { const u = Math.round(1 + Math.max(0, f.from) / 18); return `🌧️ Front expected ${when(f.from - u)} – ${when(f.to + u)} (${Math.round(clamp(85 - u * 10, 40, 85))}% sure)`; }).join(' · ') : '☀️ No weather fronts expected this weekend';
    }
  } catch (e) { }
  return r;
}; })(startWeekend);
runPractice = (function (prev) { return function (G0, wk, session) {
  let q0 = null; if (e11on('e11Wx') && wk && wk.e11fp && wk.weather) { q0 = wk.weather.quali; wk.weather.quali = wk.e11fp[(session || 1) - 1] || 0; }
  let rows; try { rows = prev.apply(this, arguments); } finally { if (q0 != null) wk.weather.quali = q0; }
  try { if (wk && e11on('e11Evo')) { const w = wk.e11fp ? wk.e11fp[(session || 1) - 1] || 0 : 0; wk.e11ev = clamp((wk.e11ev || 0.05) + (w > 0.3 ? -0.25 : 0.15) + 0.03, 0, 1); } } catch (e) { }
  return rows;
}; })(runPractice);
if (typeof A !== 'undefined' && A.startrace) { const _e11sr = A.startrace; A.startrace = function () {
  try { if (typeof WK !== 'undefined' && WK && e11on('e11Evo') && !WK.e11q) { WK.e11q = 1; const wq = WK.weather ? WK.weather.quali || 0 : 0; WK.e11ev = clamp((WK.e11ev || 0.05) + (wq > 0.3 ? -0.2 : 0.1) + 0.05, 0, 1); } } catch (e) { }
  return _e11sr.apply(this, arguments);
}; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && typeof WK !== 'undefined' && WK && WK.track === track && e11on('e11Evo') && WK.e11ev != null) lt -= (WK.e11ev - 0.5) * 0.9; // rubber on the track this weekend
    if (o && G0 && c && c.d && c.t && track) lt += e11SetDelta(G0, c.d, c.t, track);
    if (o && G0 && c && c.t && e11on('e11Team') && typeof CAL_TUNE !== 'undefined' && CAL_TUNE) { const T = CAL_TUNE[G0.year + '#' + c.t.id]; if (T && T.lt) lt *= T.lt; }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
hxChain('raceInit', race => {
  if (typeof WK === 'undefined' || !WK || race.G !== G || race.sprint) return;
  if (e11on('e11Evo') && WK.e11ev != null) race.msg(`🛣️ Track evolution: ${WK.e11ev > 0.6 ? 'well rubbered in after a dry weekend' : WK.e11ev < 0.3 ? 'green — little rubber down, the rain washed it off' : 'moderate rubber from the weekend'}`, false);
  if (e11on('e11Wx') && WK.e11f && WK.e11f.length) race.msg(`🌦️ Weather: ${WK.forecast}`, false);
});

// ---------------- fuel sample and weight checks ----------------
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  try {
    if (was || !e11on('e11Scrut') || this.G.year < 1985 || !this.result || !this.e2 || !this.e2.std) return r;
    const air = this.e3 ? this.e3.air : 22, fin = this.result.filter(x => x.time != null), dsq = [];
    fin.slice(0, 6).forEach(x => {
      const c = x.c, f = c.e2 ? c.e2.fuel : 0;
      const pFuel = !this.refuel && this.G.year >= 1990 ? Math.max(0, -f - 3) * 0.03 + (c.e7tf ? 0.004 : 0) : 0;
      const pW = 0.0015 * (air > 30 ? 2 : 1) * (c.wear > 0.75 ? 1.5 : 1);
      const rr = e9Mulberry(e9HashU((this.e9seed || 1) + ':scrut:' + c.d.id)); // seeded, so a race finished in the background gets the same checks
      if (rr() < pFuel) { dsq.push([x, 'fuel']); return; }
      if (rr() < pW) dsq.push([x, 'weight']);
    });
    if (dsq.length) {
      dsq.forEach(([x, why]) => { x.c.out = why === 'fuel' ? 'Disqualified (fuel sample)' : 'Disqualified (underweight)'; x.out = x.c.out; x.time = null; this.msg(`⚖️ ${x.c.d.code} is DISQUALIFIED — ${why === 'fuel' ? 'not enough fuel left for the sample (Article C6.6.2)' : 'the car is under the minimum weight (Article C4.1)'}`, true); });
      const bad = dsq.map(z => z[0]); this.result = this.result.filter(x => !bad.includes(x)).concat(bad); this.result.forEach((x, i) => x.pos = i + 1);
    }
  } catch (e) { }
  return r;
}; })(Race.prototype.finish);

// ---------------- measured elevation data ----------------
// published elevation change of each circuit, metres (approximate); the profile shapes stay approximate
const E11_ELEV = { bel: 102, spa2: 100, mon: 42, usa: 41, aut: 65, ost: 60, bra: 43, imo: 37, jpn: 40, por: 50, mug: 41, bra2: 30, kya: 40, wat: 40, mos: 30, nor: 300, ist: 40, ned: 9, cle: 150, bhr: 17, hun: 35,
  gbr: 11, ita: 13, bcn: 30, aze: 26, sau: 5, lvg: 6, mia: 4, sgp: 5, abu: 10, qat: 8, chn: 7, aus: 3, can: 5, mex: 3, soc: 3, ric: 15, sep: 20, fuj: 40, val: 5, ind: 3, hoc: 10, mag: 15, est: 40, jer: 20, nur: 50, yeo: 10, bud: 15, zan2: 9, hok: 10, mad: 20, ade: 5, det: 5, phx: 3, dal: 4, lbc: 5, cae: 5, jac: 3, bai: 5, zol: 30, niv: 15, and: 10, dij: 30, jar: 30, mtj: 30, rei: 15, rou: 60, ain: 15, ped: 25, bre: 30, pes: 50, ain2: 20, boa: 15, mns: 40, avu: 3, seb: 3, riv: 30, eas: 30 };
(function () {
  Object.entries(E11_ELEV).forEach(([id, m]) => {
    const P = E8_ELEV[id];
    if (P && P.length > 1) { const zs = P.map(x => x[1]), r = Math.max(...zs) - Math.min(...zs); if (r > 0.5) { const k = m / r; E8_ELEV['_' + id] = P.map(x => x.slice()); P.forEach(x => { x[1] = +(x[1] * k).toFixed(1); }); } }
    else { const r = i => e7R(id + ':mz' + i), K = 4 + Math.floor(r(1) * 3), W = [[0, 0]]; for (let i = 1; i < K; i++) W.push([+(i / K + (r(10 + i) - 0.5) * 0.08).toFixed(3), +((r(20 + i) - 0.5) * 2).toFixed(2)]); const zs = W.map(x => x[1]), rg = Math.max(...zs) - Math.min(...zs) || 1; E8_ELEV[id] = W.map(x => [x[0], +(x[1] * m / rg).toFixed(1)]); E8_ELEV[id].e11gen = 1; }
  });
})();
// the switch: with it off, the hand-made profiles of Race engine 3.3 come back
e5TrackExtra = (function (prev) { return function (track) {
  const id = String(track.geoKey || track.id).split('@')[0], P = E8_ELEV[id], orig = E8_ELEV['_' + id];
  if (!e11on('e11Elev') && P) { if (orig) { E8_ELEV[id] = orig; try { return prev.apply(this, arguments); } finally { E8_ELEV[id] = P; } } if (P.e11gen) { delete E8_ELEV[id]; try { return prev.apply(this, arguments); } finally { E8_ELEV[id] = P; } } }
  return prev.apply(this, arguments);
}; })(e5TrackExtra);
e8ElevTxt = (function (prev) { return function (track) { const id = String(track.geoKey || track.id).split('@')[0]; if (e11on('e11Elev') && E11_ELEV[id] != null) return `${E11_ELEV[id]} m of height change (published figure)`; return prev.apply(this, arguments); }; })(e8ElevTxt);

// ---------------- engine and gearbox wear carried between races ----------------
hxChain('raceFinish', race => {
  if (!e11on('e11Wear')) return;
  race.cars.forEach(c => { const X = c.e10; if (!X || !X.n) return; const eng = X.st.eng / X.n, gbx = X.st.gbx / X.n; c.puStress = (c.puStress || 1) * eng; c.e11gbx = gbx; });
});
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (e11on('e11Wear') && race && race.cars && typeof e2Gb === 'function') race.cars.forEach(c => { if (c.e11gbx == null) return; const g = e2Gb(G0, c.d.id); g.n += clamp(c.e11gbx - 1, -0.5, 1) * 0.8; g.stress = (g.stress || 0) + c.e11gbx; });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments); if (!e11on('e11Wear') || typeof G === 'undefined' || !G || !d) return h;
  try { const pu = G.xp && G.xp.pu && G.xp.pu[d.id], g = G.e2gb && G.e2gb[d.id] && G.e2gb[d.id].y === G.year ? G.e2gb[d.id] : null; if (pu || g) h += `<div class="small" style="margin-top:4px">🔩 ${pu ? `Power unit ${pu.units} · wear ${Math.round(pu.wear * 100)}%` : ''}${pu && g ? ' · ' : ''}${g ? `gearbox ${g.n.toFixed(1)} race-equivalents` : ''}</div>`; } catch (e) { }
  return h;
}; })(e6EngLine);

// ---------------- team pace calibration (used by calib.html) ----------------
function calTeamPace() {
  const r = calSeason(), pts = {}, real = {};
  Object.values(G.teams).forEach(t => { pts[t.id] = t.pts || 0; try { const T = HX.tp[hxCid(G, t.id)], row = T && T[3] ? T[3].find(x => x[0] === G.year) : null; real[t.id] = row ? row[8] : null; } catch (e) { real[t.id] = null; } });
  return { year: G.year, champ: r.champ, pts, real, names: Object.fromEntries(Object.values(G.teams).map(t => [t.id, t.name])) };
}
