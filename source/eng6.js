// ===================== RACE ENGINE 3.1 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 3.1".
//  · Refuelling-era fuel loads (1994–2009): refuelling races by default; each driver runs a 1-, 2- or 3-stop fuel
//    plan; from 2003 qualifying is on race fuel (2006–09: the final part only), so short-fuelling buys grid places.
//  · Backmarkers and blue flags: a lapped car in front costs the leaders time until it moves over; slow to yield =
//    investigated; lapped cars unlap themselves behind the Safety Car before a restart from 2007 (B5.13.4).
//  · Pit lane traffic: double-stacking queues, waiting for a gap in the fast lane, and the odd touch in the pit lane.
//  · Era features 3: double diffuser (2009), F-duct (2010), blown diffusers (2010–11), mass dampers (2005–06) and
//    qualifying engine modes (2014–20).
//  · Recovery time by location: how long a Safety Car or VSC lasts depends on where and how the car stopped.
//  · Rookie learning curve: first-season drivers gain pace and consistency with laps; a first visit to a circuit
//    costs time until practice laps teach it.
//  · Tyre warmers by era: no blankets before 1987, early warmers to 1992, full blankets to 2021, 70°C from 2022;
//    cold out-laps are slower and riskier.
//  · Rain radar on the map: sector wetness, the drying line and incoming rain drawn on the live track map.
//  · Season replay accuracy: calib.html can replay real seasons many times and compare the champions.
//  · Engineer relationships: every driver has a race engineer; chemistry changes set-up gains, how often radio
//    calls are obeyed, and morale.

Object.assign(SIM_DEF, { e6Fuel: true, e6Blue: true, e6PitLane: true, e6Era3: true, e6Recov: true, e6Rookie: true, e6Warm: true, e6Radar: true, e6Eng: true });
SIM_UI.push(['Race engine 3.1', [
  ['e6Fuel', 'Refuelling-era fuel loads (1994–2009)', 'bool'], ['e6Blue', 'Backmarkers, blue flags and unlapping', 'bool'], ['e6PitLane', 'Pit lane traffic', 'bool'],
  ['e6Era3', 'Era features 3: double diffuser, F-duct, blown diffusers, mass dampers, quali modes', 'bool'], ['e6Recov', 'Recovery time by location', 'bool'],
  ['e6Rookie', 'Rookie learning curve', 'bool'], ['e6Warm', 'Tyre warmers by era', 'bool'], ['e6Radar', 'Rain radar on the map', 'bool'], ['e6Eng', 'Race engineer relationships', 'bool']]]);
const e6 = k => !!simC(k);
const e6R = s => { let h = 0; String(s).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return (h % 10000) / 10000; };
Object.assign(FIA_APPLIED, { 'B5.13.4': 'Lapped cars may be waved past the Safety Car to unlap themselves before the restart.' });

// ---------------- refuelling-era fuel loads ----------------
const e6RefuelYear = G0 => G0 && G0.year >= 1994 && G0.year <= 2009;
const E6_PLANS = { 1: '1 stop (heavy)', 2: '2 stops', 3: '3 stops (light)' };
function e6Plan(e) { if (typeof WK === 'undefined' || !WK) return 2; WK.fuelPlan = WK.fuelPlan || {}; if (!WK.fuelPlan[e.d.id]) { const t = WK.track, r = e6R(e.d.id + WK.round + G.year); WK.fuelPlan[e.d.id] = t.laps < 45 ? (r < 0.6 ? 1 : 2) : r < 0.15 ? 1 : r < 0.75 ? 2 : 3; } return WK.fuelPlan[e.d.id]; }
const e6KgLap = track => Math.min(0.31 * track.km, 104 / track.laps);
const e6FirstStint = (laps, plan) => Math.max(4, Math.round(laps / (plan + 1) * 1.05));
A.e6fuel = el => { if (WK.stage === 'grid' || WK.stage === 'race') return; WK.fuelPlan = WK.fuelPlan || {}; WK.fuelPlan[el.dataset.d] = +el.dataset.v; render(); };
hxChain('raceInit', race => {
  if (!e6('e6Fuel') || race.refuel || race.sprint || race.endu || !e6RefuelYear(race.G) || !race.e2 || !race.e2.std) return;
  race.refuel = true;
  race.cars.forEach(c => { const plan = e6Plan(c); c.stopsPlan = plan; c.stopsDone = 0; c.fuelLaps = e6FirstStint(race.laps, plan) + 1; });
  race.msg('⛽ Refuelling race: every car must stop for fuel — the fuel loads were set in qualifying', false);
});
// qualifying on race fuel: 2003–05 the whole session, 2006–09 the final part
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && o.quali && e6('e6Fuel') && G0 && G0.year >= 2003 && G0.year <= 2009 && c && c.d && typeof WK !== 'undefined' && WK && WK.track === track) {
      const QS = typeof curQS === 'function' ? curQS() : null, final = G0.year < 2006 || (QS && QS.stage === 3);
      if (final) lt += e6FirstStint(track.laps, e6Plan(c)) * e6KgLap(track) * 0.035; // about 0.035 s per kg on board
    }
    if (o && e6('e6Rookie') && G0 && c && c.d) lt += e6RookieDelta(G0, c.d, track);
    if (o && e6('e6Era3') && G0 && c && c.t) lt += e6EraDelta(G0, c.t, track, !!o.quali);
    if (o && e6('e6Eng') && G0 && c && c.d && G0.player && c.t && c.t.id === G0.player) lt -= (e6Fit(G0, c.d) - 0.5) * 0.16;
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- era features, part 3 ----------------
function e6EraDelta(G0, t, track, quali) {
  const y = G0.year, id = String(t.id), r = G0.round || 0, n = (G0.cal || []).length || 18, df = track.df || 0.5, pw = track.pw || 0.5;
  let d = 0;
  if (y === 2009 && /brawn|toyota|williams/.test(id)) d -= 0.45 * Math.max(0, 1 - r / (n * 0.55)); // double diffuser, until the others copy it
  if (y === 2010 && /mclaren/.test(id)) d -= 0.25 * pw * 2 * Math.max(0.3, 1 - r / (n * 0.6)); // F-duct: top speed at power circuits
  if ((y === 2010 || y === 2011) && /red-bull|redbull/.test(id)) d -= 0.3 * df * 2; // exhaust-blown diffuser
  if (y === 2011 && !/red-bull|redbull/.test(id)) d -= 0.08 * df * 2 * Math.min(1, r / n * 2); // others' blown diffusers catch up
  if ((y === 2005 || (y === 2006 && r < 11)) && /renault/.test(id)) d -= 0.2; // mass damper (banned mid-2006)
  if (quali && y >= 2014 && y <= 2020 && !(y === 2020 && r >= 6)) { if (/mercedes/.test(id)) d -= 0.3; else if (/ferrari|red-bull|redbull/.test(id) && y >= 2017) d -= 0.12; } // qualifying engine modes ("party mode"), banned from the 2020 Belgian GP
  return d;
}

// ---------------- rookie learning curve ----------------
function e6Seasons(G0, d) { // real F1 seasons before this one, from the history data
  const S = G0.e6sea || (G0.e6sea = {}); if (S[d.id] != null) return S[d.id];
  let n = 0; try { const i = HIST.drivers.findIndex(x => x[0] === d.id || x[1] === d.name); if (i >= 0) for (let y = 1950; y < G0.year; y++) { const Y = HIST.years[y]; if (Y && Y.drivers && Y.drivers.some(r => r[0] === i)) n++; } else n = Math.max(0, Math.round(((d.age || 26) - 21) * 0.8)); } catch (e) { }
  return S[d.id] = n;
}
function e6Exp(G0, d) { const X = G0.e6exp || (G0.e6exp = {}); if (!X[d.id] || X[d.id].y !== G0.year) X[d.id] = { y: G0.year, laps: 0, seen: {} }; return X[d.id]; }
function e6RookieDelta(G0, d, track) {
  if (e6Seasons(G0, d) > 0) return 0; const X = e6Exp(G0, d);
  let lt = 0.3 * Math.max(0, 1 - X.laps / 1500); // a first season: about 0.3 s, gone after ~1500 laps
  const seen = X.seen[track.id] || 0; lt += 0.2 * Math.max(0, 1 - seen / 60); // first visit to a circuit
  return lt;
}
hxChain('raceInit', race => { // practice laps count: about 20 a session
  try { if (typeof WK !== 'undefined' && WK && race.G === G && !race.sprint && !WK.e6x) { WK.e6x = 1; race.cars.forEach(c => { const X = e6Exp(race.G, c.d); const fp = (WK.sessions || 3) * 20; X.laps += fp; X.seen[race.track.id] = (X.seen[race.track.id] || 0) + fp; }); } } catch (e) { }
});
hxChain('onLap', (race, c) => { if (!c.d) return; const X = e6Exp(race.G, c.d); X.laps++; X.seen[race.track.id] = (X.seen[race.track.id] || 0) + 1; });
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1;
  if (e6('e6Rookie') && c.d && e6Seasons(race.G, c.d) === 0) m *= 1 + 0.2 * Math.max(0, 1 - e6Exp(race.G, c.d).laps / 1500);
  if (e6('e6Warm') && c.age === 0 && c.e5 && c.e5.tsE < (E5_WIN[c.tyre] || 100) - 25) m *= 1.3; // cold out-lap
  return m;
}; }

// ---------------- race engineers ----------------
const E6_ENG_NAMES = ['Gianpiero', 'Peter', 'Hugh', 'Xavi', 'Bryan', 'Riccardo', 'Tom', 'Jonathan', 'Andrew', 'Gaetan', 'Mark', 'Simone', 'Will', 'Carlos', 'Luca', 'James', 'Hiroshi', 'Ben', 'Pete', 'Stefano'];
const E6_LAST = ['Lambiase', 'Bonnington', 'Bird', 'Marcos', 'Bozzi', 'Adami', 'Stallard', 'Eddolls', 'Vinsome', 'Jego', 'Slade', 'Resta', 'Joseph', 'Rivas', 'Mazzola', 'Urwin', 'Tanaka', 'Keller', 'Hart', 'Cardi'];
const E6_STYLE = { calm: 'Calm', direct: 'Direct', technical: 'Technical' }, E6_PERS = { cool: 'cool-headed', fiery: 'fiery', analytical: 'analytical' };
const E6_FIT = { cool: { calm: 0.7, direct: 0.6, technical: 0.65 }, fiery: { calm: 0.85, direct: 0.35, technical: 0.5 }, analytical: { calm: 0.55, direct: 0.5, technical: 0.9 } };
function e6Pers(d) { const r = e6R(d.id + 'pers') + ((d.cons || 80) - 80) / 60; return r > 0.75 ? 'analytical' : r > 0.35 ? 'cool' : 'fiery'; }
function e6Eng(G0, d) {
  const S = G0.e6eng || (G0.e6eng = {});
  if (!S[d.id]) { const r = e6R(d.id + 'eng'), i = Math.floor(r * E6_ENG_NAMES.length), j = Math.floor(e6R(d.id + 'last') * E6_LAST.length); S[d.id] = { name: `${E6_ENG_NAMES[i]} ${E6_LAST[j]}`, style: ['calm', 'direct', 'technical'][Math.floor(e6R(d.id + 'sty') * 3)], yrs: 0 }; }
  return S[d.id];
}
function e6Fit(G0, d) { if (!e6('e6Eng')) return 0.5; const E = e6Eng(G0, d); return clamp(E6_FIT[e6Pers(d)][E.style] + Math.min(0.15, (E.yrs || 0) * 0.04), 0, 1); }
function e6EngLine(d) {
  if (!e6('e6Eng') || typeof G === 'undefined' || !G || !d || !d.team) return '';
  const E = e6Eng(G, d), f = Math.round(e6Fit(G, d) * 100), mine = G.player && d.team === G.player;
  const mates = mine ? Object.values(G.drivers).filter(x => x.team === G.player && x.id !== d.id) : [];
  return `<div class="dp-sh" style="margin-top:8px">RACE ENGINEER</div><div class="small">${esc(E.name)} · ${E6_STYLE[E.style]} style · driver is ${E6_PERS[e6Pers(d)]} · chemistry <b>${f}%</b>${mine && mates.length ? ` <button class="sm" data-a="e6swap" data-d="${d.id}" data-v="${mates[0].id}">Swap engineers with ${esc(mates[0].code || mates[0].name)}</button>` : ''}</div>`;
}
A.e6swap = el => { const a = el.dataset.d, b = el.dataset.v; const E = G.e6eng || {}; e6Eng(G, G.drivers[a]); e6Eng(G, G.drivers[b]); const t = E[a]; E[a] = E[b]; E[b] = t; E[a].yrs = 0; E[b].yrs = 0; news(G, `🎧 Race engineers swapped: ${G.drivers[a].name} now works with ${E[a].name}, ${G.drivers[b].name} with ${E[b].name}.`); render(); };
// chemistry: how often calls are obeyed, and morale after each race
radioAction = (function (prev) { return function (race, id, act) {
  const r = race && race.radio && race.radio.find(x => x.id === id);
  if (r && r.c && e6('e6Eng') && /^e[234]/.test(act || '') && Math.random() < (0.5 - e6Fit(race.G, r.c.d)) * 0.3) { r.actions = null; r.answer = act; r.e2ign = true; radio(race, r.c, 'I don\'t agree with that call.'); race.msg(`📻 ${r.c.d.code} ignores ${e6Eng(race.G, r.c.d).name}'s call`, true); return; }
  return prev.apply(this, arguments);
}; })(radioAction);
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e6('e6Eng') && race && G0.player) Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => { const f = e6Fit(G0, d); d.morale = clamp((d.morale ?? 70) + (f - 0.55) * 4, 5, 100); }); } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof A !== 'undefined' && A.endseason) { const _e6es = A.endseason; A.endseason = function () { try { if (G && G.e6eng) Object.values(G.e6eng).forEach(E => E.yrs = (E.yrs || 0) + 1); } catch (e) { } return _e6es.apply(this, arguments); }; }

// ---------------- pit lane traffic ----------------
hxChain('onPit', (race, c) => {
  if (!e6('e6PitLane') || !race.e2) return;
  const t = race.t, svcOf = x => x.e6svc || 2.6; c.e6pitAt = t;
  const mate = race.cars.find(x => x !== c && x.t.id === c.t.id && x.e6pitAt != null && t - x.e6pitAt < svcOf(x) + 4);
  if (mate) { const wait = svcOf(mate) + 4 - (t - mate.e6pitAt) + 0.8; c.pitT += wait; race.msg(`🚦 Double stack: ${c.d.code} queues behind ${mate.d.code} (+${wait.toFixed(1)}s)`, c.player || c.fav || mate.player); }
  const busy = race.cars.filter(x => x !== c && x !== mate && x.e6pitAt != null && Math.abs(t - x.e6pitAt) < 5 && x.pitT > 0);
  busy.forEach(x => {
    if (Math.random() < 0.45) { const w = rnd(0.3, 1.6); c.pitT += w; if (c.player || c.fav) race.msg(`🚦 ${c.d.code} held in the box for traffic in the fast lane (+${w.toFixed(1)}s)`, false); }
    if (Math.random() < 0.004) { c.dmg = Math.max(c.dmg || 0, 0.15); x.dmg = Math.max(x.dmg || 0, 0.1); race.msg(`💥 ${c.d.code} and ${x.d.code} touch in the pit lane!`, true); if (race.p3inv && race.e2.std) race.p3inv.push({ c, other: x, why: 'UNSAFE RELEASE', what: 'UNSAFE RELEASE', at: t + rnd(60, 140), stage: 0, t0: t, fixed: 5 }); }
  });
});
{ const prev = XPH.pitService; XPH.pitService = function (race, c) { const s = prev ? prev.apply(this, arguments) : undefined; c.e6svc = s != null ? s : 2.6; return s; }; }

// ---------------- backmarkers and blue flags ----------------
hxChain('onStep', (race, dt) => {
  if (!e6('e6Blue') || !race.started || race.sc || race.vsc || race.red || race.leaderLap < 1) return;
  const L = race.L, run = race.cars.filter(c => !c.out && !c.finished && !(c.pitT > 0) && c.dist > 0);
  for (const c of run) {
    const C = c.e6 || (c.e6 = { held: 0, blue: 0, by: null, ign: 0 });
    C.slow = 1; let blocker = null;
    for (const b of run) { if (b === c || b.laps >= c.laps) continue; const gap = (((b.dist - c.dist) % L) + L) % L; if (gap > 4 && gap < 45) { blocker = b; break; } }
    if (!blocker) { C.held = 0; C.by = null; continue; }
    if (C.by !== blocker.d.id) { C.by = blocker.d.id; C.held = 0; C.need = rnd(1.5, 4) * (blocker.e6 && blocker.e6.ign ? 2.5 : 1) * (e6Seasons(race.G, blocker.d) === 0 ? 1.4 : 1); }
    C.held += dt;
    if (C.held < C.need) C.slow = 0.94; // stuck behind until the backmarker moves over
    else C.slow = 1;
    if (C.held > C.need + 8 && blocker.e6 && blocker.e6.ign && !C.inv && race.e2 && race.e2.std && race.p3inv) { C.inv = 1; race.p3inv.push({ c: blocker, other: c, why: 'IGNORING BLUE FLAGS', what: 'BLUE FLAGS', at: race.t + rnd(40, 100), stage: 0, t0: race.t, fixed: 5 }); }
  }
  // a few backmarkers are slow to see the blue flags
  if (!race.e6ign) { race.e6ign = 1; race.cars.forEach(b => { b.e6 = b.e6 || { held: 0 }; b.e6.ign = Math.random() < 0.12 ? 1 : 0; }); }
});
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) { let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0) return m; if (c.e6 && c.e6.slow && c.e6.slow < 1) m *= c.e6.slow; return m; }; }
// unlapping behind the Safety Car (B5.13.4): the field queues up behind the Safety Car, so cars a lap down make up the
// lap and rejoin at the back of the queue; race control announces it before the restart
hxChain('onStep', race => {
  if (!e6('e6Blue')) return;
  const S = race.e6sc || (race.e6sc = { was: false, lapped: null });
  if (race.sc && !S.was) { const o = race.order().filter(c => !c.out && !c.finished), lead = o[0]; S.lapped = lead ? o.filter(c => lead.dist - c.dist > race.L * 0.95).map(c => c.d.id) : []; S.done = 0; }
  if (race.sc && race.scLapsLeft === 1 && !S.done && S.lapped && S.lapped.length) {
    S.done = 1; const o = race.order().filter(c => !c.out && !c.finished), lead = o[0];
    const un = lead ? o.filter(c => S.lapped.includes(c.d.id) && lead.dist - c.dist <= race.L * 0.95) : [];
    if (un.length) race.msg(`🟨 LAPPED CARS MAY NOW OVERTAKE: ${un.slice(0, 6).map(c => c.d.code).join(', ')}${un.length > 6 ? ` and ${un.length - 6} more` : ''} unlap themselves (B5.13.4)`, false);
  }
  S.was = !!race.sc;
});

// ---------------- recovery time by location ----------------
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  const sc0 = this.sc, vsc0 = this.vsc, r = prev.apply(this, arguments);
  try {
    if (!e6('e6Recov') || !this.e5 || c.out == null) return r;
    if ((this.sc && !sc0) || (this.vsc && !vsc0)) {
      const T = this.e5.T, j = Math.floor(Math.random() * T.N), v = this.e5.ref.v[j], fast = v > this.e5.vmax * 0.7, crash = /crash|collision|accident|spun|contact|skirt/i.test(String(why));
      const street = typeof E3_STREET !== 'undefined' && E3_STREET.has(this.track.id), turn = typeof e2Turn === 'function' ? e2Turn(this, j / T.N) : 1;
      if (this.sc && !sc0) {
        const how = crash ? (fast ? 'a crane is needed at the barrier' : street ? 'the car has to be craned off the street circuit' : 'a tractor recovers the car from the gravel') : 'marshals push the car behind the barrier';
        this.scLapsLeft = crash ? (fast || street ? rint(4, 6) : rint(3, 4)) : rint(2, 3);
        this.msg(`🚧 Recovery at Turn ${turn}: ${how} — Safety Car for about ${this.scLapsLeft} laps`, false);
      } else if (this.vsc && !vsc0) {
        this.vsc = crash ? rnd(70, 130) : street ? rnd(60, 110) : rnd(35, 75);
        this.msg(`🚧 Recovery at Turn ${turn}: ${crash ? 'debris and the car to clear' : 'car pushed into an escape road'} — VSC for about ${Math.round(this.vsc)}s`, false);
      }
    }
  } catch (e) { }
  return r;
}; })(Race.prototype.retire);

// ---------------- qualifying UI: fuel plans ----------------
function e6FuelBtns(e) { return typeof G !== 'undefined' && e6('e6Fuel') && e6RefuelYear(G) ? `<span class="dk-seg e6fu" title="Fuel load for the first stint: lighter is faster in qualifying${G.year >= 2006 ? ' (final part)' : ''} but has to stop sooner">${Object.entries(E6_PLANS).map(([k, v]) => `<button class="${e6Plan(e) === +k ? 'on' : ''}" data-a="e6fuel" data-d="${e.d.id}" data-v="${k}">${v}</button>`).join('')}</span>` : ''; }

// ---------------- rain radar data for the map ----------------
function e6Radar(race) {
  if (!e6('e6Radar') || !race || !race.e4) return null;
  const E = race.e4, w = race.wet, sec = [0, 1, 2].map(i => clamp(w + E.sec[i], 0, 1));
  const next = (race.plan || []).find(p => p.lap > race.leaderLap && p.target > 0.05 && p.lap - race.leaderLap <= 4);
  return { sec, line: E.line || 0, incoming: next ? next.lap - race.leaderLap : 0, show: w > 0.03 || !!next };
}

// ---------------- season replay (used by calib.html) ----------------
function calSeason() {
  let n = 0; while (G.round < G.cal.length && n++ < 40) { calRunRace(); if (G.round >= G.cal.length - 1 && WK && WK.stage !== 'race') { } if (G.seasonOver || (typeof seasonDone === 'function' && seasonDone())) break; if (G.round >= G.cal.length) break; }
  const D = Object.values(G.drivers).filter(d => d.pts != null).sort((a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0)), T = Object.values(G.teams).filter(t => t.pts != null).sort((a, b) => b.pts - a.pts);
  const H = HIST.years[G.year] || {}, real = H.champ != null && HIST.drivers[H.champ] ? HIST.drivers[H.champ][1] : null;
  return { champ: D[0] ? D[0].name : '-', top3: D.slice(0, 3).map(d => d.name), cchamp: T[0] ? T[0].name : '-', realChamp: real, realCChamp: H.cchamp || null, wins: D.slice(0, 6).map(d => [d.name, d.wins || 0]) };
}

// stewards' paper for blue flags
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r;
  if (e.what !== 'BLUE FLAGS') return null; const pen = !!(e.sec || (e.kind && e.kind !== 'REP'));
  return { fact: 'Failing to respect blue flags.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8 (flag signals) of the FIA F1 Regulations.`, dec: typeof e2DecTxt === 'function' ? e2DecTxt(e) : (e.sec ? `${e.sec} second time penalty.` : 'No further action.'),
    why: pen ? `Car ${x.no} was shown blue flags for several marshalling sectors and held up a car about to lap it.` : `Car ${x.no} was shown blue flags but moved over at the first safe opportunity. No further action.` };
}; })(fiaPaper);
