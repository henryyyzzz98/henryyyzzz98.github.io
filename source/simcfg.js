// ===================== SIMULATION SETTINGS =====================
// Every race-simulation constant in one place. A save can override any of them (G.sim) from HQ ▸ Menu ▸ Simulation settings.
const SIM_DEF = {
  // dirty air / slipstream (time gap s → km/h)
  dirty: [[0, 5.5, 0.3], [0.2, 4.5, 0.2], [0.4, 3.25, 0.1], [0.6, 2.25, 0.01], [0.8, 1.25, 0.005], [1, 0.25, 0.001], [2, 0, 0]],
  slip: [[0, 7], [0.4, 5.5], [0.6, 4.5], [0.8, 3], [1, 1.5], [1.2, 0.25]],
  // DRS
  drsLap: 3, drsWetMm: 1, drsGap: 1, drsBoost: 8, drsAccBase: 0.01, drsAccPer: 0.003, drsAccCap: 0.012,
  // qualifying
  q107: true,
  // race start
  stall: 0.02, stallMin: 3, stallMax: 4,
  // pre-season
  preTest: true, preLaps: 250, preRelPen: 0.02, preRelRating: 2,
  // pit stops
  pitWear: 0.55, pitLoss: 18.5, pitFail: 0.00003, pitFailMin: 1, pitFailMax: 6,
  // incidents
  spin: 0.0025, spinMin: 1, spinMax: 10,
  coll: 0.005, collGap: 0.2, collMin: 1, collMax: 10,
  wBoth: 0.2, wSingle: 0.2, wMinor: 0.3, wSpin: 0.3,
  dmgMinor: 0.2, dmgSingle: 0.25, dmgSpin: 0.1,
  mech: 0.001, crash: 0.001, lockup: 0.00025,
  // relationships (collision risk)
  relNeutral: 50, rel100: 0.5, rel0: 5, relFriendly: 1.25, relRival: 1.75,
  // safety car
  scDeploy: 0.15, vscDeploy: 0.35,
  // injuries
  injury: 0.01, severe: 0.1, minorWeeks: 5, severeWeeks: 20, fatal: 0.005,
  malusMinorP: 0.975, malusMajorP: 0.025, malusMinor: 1, malusMajor: 2, malusMin: 0,
  // red flags
  red: 0.02, redMax: 2, redCool: 2, redStall: 0.02, redStallMin: 3, redStallMax: 4, redTyreWear: 0.75,
};
function simC(k) { const o = typeof G !== 'undefined' && G && G.sim; return o && o[k] != null ? o[k] : SIM_DEF[k]; }
function simLerp(tab, x, col) { // piecewise-linear table lookup; beyond the last row → last value (0 for the tables here)
  if (x <= tab[0][0]) return tab[0][col];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const a = tab[i - 1], b = tab[i], f = (x - a[0]) / (b[0] - a[0]); return a[col] + (b[col] - a[col]) * f; }
  return tab[tab.length - 1][col];
}
const simMm = race => race.wet > 0.05 ? race.wet * 9 : 0; // track water in mm (same as the weather display)
function simMix(track) { const s = (track.df || 0.5) + (track.pw || 0.5); return { df: (track.df || 0.5) / s, pw: (track.pw || 0.5) / s }; }

// ---------- dirty air, slipstream, DRS (and the red flag hold) ----------
function simDrsOk(race, c, gap) { return drsOn(race.G) && c.laps >= simC('drsLap') - 1 && !race.sc && !race.vsc && !race.red && simMm(race) <= simC('drsWetMm') && gap <= simC('drsGap'); }
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1;
  if (race.red) return 0;
  if (race.sc || race.vsc || !race._ord) return m;
  const i = race._ord.indexOf(c), a = i > 0 ? race._ord[i - 1] : null; if (!a || a.out || a.finished) { c.drsOn = false; return m; }
  const v = race.L / c.curLT * 3.6, gap = (a.dist - c.dist) / (race.L / c.curLT); if (!(gap >= 0) || gap > 3) { c.drsOn = false; return m; }
  const mx = simMix(race.track), dirty = simC('dirty'), slip = simC('slip');
  let kmh = -simLerp(dirty, gap, 1) * mx.df * 0.8 + (gap <= slip[slip.length - 1][0] ? simLerp(slip, gap, 1) : 0) * mx.pw * 0.6;
  let f = 1 - simLerp(dirty, gap, 2) * 0.02;
  c.drsOn = simDrsOk(race, c, gap);
  if (c.drsOn) { const boost = simC('drsBoost'); kmh += boost * mx.pw * 0.6; f *= 1 + Math.min(simC('drsAccCap'), simC('drsAccBase') + simC('drsAccPer') * boost) * mx.pw * 0.5; }
  return m * f * (1 + kmh / v);
}; }
// DRS as an overtaking aid follows the same rules (lap 3, wet limit, gap)
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m;
  if (drsOn(race.G) && c.laps >= 2 && !race.sc && !race.vsc && !c.drsOn) m /= 1.25; // engine's DRS factor only when DRS is really open
  return m;
}; }

// ---------- per-lap incidents ----------
function simGapAhead(race, c) { const o = race.order(), i = o.indexOf(c), a = i > 0 ? o[i - 1] : null; return a && !a.out && !a.finished && a.pitT <= 0 ? { a, gap: (a.dist - c.dist) / (race.L / c.curLT) } : null; }
function simCrashIncident(race, cars, flagCar) { // a crash that ended a race: injuries, red flag, safety car
  cars.forEach(c => simInjury(race, c));
  if (!simRedFlag(race)) return 'sc'; return null;
}
function simIncidents(race, c, n) {
  const risk = (1 + (100 - c.d.cons) / 25) * (c.mode === 'push' ? 1.7 : c.mode === 'save' ? 0.6 : 1) * (1 + race.wet * 4 + ((race.wet > 0.3 && 'SMH'.includes(c.tyre)) ? 6 : 0)) * (n === 1 ? 3 : 1) * (xh('crashMul', race, c) || 1);
  const why = k => typeof dkWhy === 'function' ? dkWhy(race.G, k) : (k === 'c' ? 'Accident' : 'Mechanical');
  // solo crash
  if (Math.random() < simC('crash') * risk / 2.2) { const f = simCrashIncident(race, [c]); race.retire(c, why('c').replace(/Collision.*/, 'Accident'), f); return true; }
  // spin
  if (Math.random() < simC('spin') * risk / 2.2) { const loss = rnd(simC('spinMin'), simC('spinMax')); c.spin = loss / 0.75; c.wear = clamp(c.wear + 0.05, 0, 1); race.msg(`🌀 ${c.d.code} spins! (−${loss.toFixed(1)}s)`, c.player || c.fav); }
  // lock-ups: per braking zone
  const zones = Math.max(5, Math.round((race.track.km || 5) * 1.6));
  if (Math.random() < 1 - Math.pow(1 - simC('lockup') * risk / 2.2, zones)) { const loss = rnd(0.4, 1.8); c.spin = Math.max(c.spin, loss / 0.75); c.wear = clamp(c.wear + 0.04, 0, 1); race.msg(`💨 ${c.d.code} locks up (−${loss.toFixed(1)}s, flat-spotted tyre)`, false); }
  // collisions with the car in front
  const g = simGapAhead(race, c);
  if (g && g.gap <= simC('collGap') && !race.sc && !race.vsc && Math.random() < simC('coll') * simRelMul(race.G, c.d.id, g.a.d.id) * (1 + race.wet * 2)) { if (simCollision(race, c, g.a)) return true; }
  // mechanical failure
  const rel = teamRel(race.G, c.t);
  if (Math.random() < simC('mech') * Math.pow(Math.max(1, 100 - rel) / 15, 1.6) * (xh('relMul', race, c) || 1)) { race.retire(c, why('m'), Math.random() < 0.5 ? 'vsc' : null); return true; }
  // punctures from worn tyres
  if (c.wear > 0.88 && Math.random() < 0.18) {
    if (Math.random() < 0.25) { race.retire(c, 'Tyre failure', 'auto'); return true; }
    c.spin = rnd(15, 25); race.msg(`💥 Puncture for ${c.d.code}!`, true); c.pitReq = c.pitReq || race.slick(c, race.laps - n) || 'M';
  }
  // damaged cars come in for repairs
  if (c.dmg >= 0.2 && c.auto && !c.pitReq && race.laps - n > 4 && (typeof e50DmgPit !== 'function' || e50DmgPit(race, c, n))) c.pitReq = race.slick(c, race.laps - n) || c.tyre;
  return false;
}
function simCollision(race, c, a) {
  const W = [['both', simC('wBoth')], ['single', simC('wSingle')], ['minor', simC('wMinor')], ['spin', simC('wSpin')]], tot = W.reduce((s, x) => s + x[1], 0);
  let r = Math.random() * tot, kind = 'minor'; for (const [k, w] of W) { r -= w; if (r <= 0) { kind = k; break; } }
  const loss = () => rnd(simC('collMin'), simC('collMax'));
  simRelHit(race.G, c.d.id, a.d.id, kind === 'both' ? 25 : kind === 'single' ? 18 : 10);
  if (kind === 'both') { const f = simCrashIncident(race, [c, a]); race.retire(a, 'Collision', null); race.retire(c, 'Collision', f); race.msg(`💥 ${c.d.code} and ${a.d.code} collide — both out!`, true); return true; }
  if (kind === 'single') {
    const [out, on] = Math.random() < 0.5 ? [c, a] : [a, c];
    on.dmg = Math.min(1, (on.dmg || 0) + simC('dmgSingle')); on.spin = Math.max(on.spin, loss() / 0.75);
    race.msg(`💥 Contact between ${c.d.code} and ${a.d.code} — ${out.d.code} is out, ${on.d.code} continues with damage`, true);
    const f = simCrashIncident(race, [out]); race.retire(out, 'Collision', f); return out === c;
  }
  if (kind === 'minor') { [c, a].forEach(x => { x.dmg = Math.min(1, (x.dmg || 0) + simC('dmgMinor')); x.spin = Math.max(x.spin, loss() / 0.75 / 2); }); race.msg(`🟠 Contact between ${c.d.code} and ${a.d.code} — both carry on with damage`, c.player || a.player || c.fav || a.fav); return false; }
  const s = Math.random() < 0.5 ? c : a; s.spin = Math.max(s.spin, loss() / 0.75); s.dmg = Math.min(1, (s.dmg || 0) + simC('dmgSpin'));
  race.msg(`🌀 ${c.d.code} and ${a.d.code} touch — ${s.d.code} spins`, c.player || a.player || c.fav || a.fav); return false;
}
// damage costs lap time until it's repaired at a stop
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { const a = prev ? prev.apply(this, arguments) || 0 : 0; return a + (c.dmg || 0) * 3 * (typeof e51DmgK === 'function' ? e51DmgK(race.G.year) : 1); }; }

// ---------- relationships between drivers (0–100, 50 = neutral): change the collision risk ----------
function simRel(G0, a, b) { const k = a < b ? a + '|' + b : b + '|' + a, R = G0.simRel || (G0.simRel = {}); if (R[k] == null) { const da = G0.drivers[a], db = G0.drivers[b]; R[k] = da && db && da.team && da.team === db.team ? 60 : simC('relNeutral'); } return { k, R }; }
function simRelVal(G0, a, b) { const { k, R } = simRel(G0, a, b); return R[k]; }
function simRelMul(G0, a, b) {
  const v = simRelVal(G0, a, b), n = simC('relNeutral');
  if (v >= n) return 1 - (1 - simC('rel100')) * Math.pow((v - n) / (100 - n), simC('relFriendly'));
  return 1 + (simC('rel0') - 1) * Math.pow((n - v) / n, simC('relRival'));
}
function simRelHit(G0, a, b, d) { const { k, R } = simRel(G0, a, b); R[k] = clamp(R[k] - d, 0, 100); if (R[k] < 25 && G0.drivers[a] && G0.drivers[b]) news(G0, `😠 ${G0.drivers[a].name} and ${G0.drivers[b].name}: the relationship is at breaking point (${Math.round(R[k])}/100)`); }
function simRelHeal(G0) { const R = G0.simRel || {}, n = simC('relNeutral'); Object.keys(R).forEach(k => { R[k] += (n - R[k]) * 0.04; }); }

// ---------- race start stalls ----------
hxChain('raceInit', race => {
  race._ord = race.cars.slice(); race.redN = 0; race.redLap = -99;
  race.cars.forEach(c => { if (Math.random() < simC('stall')) { c.pitT = rnd(simC('stallMin'), simC('stallMax')); c.stalled = true; race.msg(`🐌 ${c.d.code} stalls on the grid!`, c.player || c.fav); } });
});
hxChain('onStep', (race, dt) => {
  race._ord = race.order().filter(c => !c.out && !c.finished);
  if (race.red && race.t >= race.red.until) simRestart(race);
});

// ---------- red flags ----------
function simRedFlag(race) {
  if (race.sprint && race.laps < 6) return false;
  if (race.redN >= simC('redMax') || race.leaderLap < race.redLap + simC('redCool') || race.leaderLap >= race.laps - 1 || race.red || race.chequered) return false;
  if (Math.random() >= simC('red')) return false;
  race.redN++; race.sc = 0; race.vsc = 0; race.flag = 'red';
  race.red = { until: race.t + 45 };
  race.msg(`🟥 RED FLAG — the race is stopped (${race.redN}/${simC('redMax')})`, true);
  // everyone lines up in order behind the leader, gaps gone (nobody gains a lap)
  const ord = race.order().filter(c => !c.out && !c.finished);
  for (let i = 1; i < ord.length; i++) { const c = ord[i], p = ord[i - 1], tgt = Math.min(p.dist - 14, (c.laps + 1) * race.L - 1); if (tgt > c.dist) c.dist = tgt; }
  // free tyre change: the AI picks the softest tyre that lasts to the flag at the target wear
  ord.forEach(c => {
    c.pitT = 0; c.spin = 0;
    const left = race.laps - c.laps, ideal = race.idealTyre();
    let comp = ideal;
    if (!comp) { const rate = s => TYRES[s].wear * (0.5 + race.track.wear) * (1.35 - c.d.tyre / 150) * (race.rules.wearMul || 1); comp = ['S', 'M', 'H'].find(s => left * rate(s) <= simC('redTyreWear')) || 'H'; }
    c.tyre = comp; c.wear = 0; c.age = 0; c.used.add(comp); c.dmg = 0; c.pitReq = null;
  });
  return true;
}
function simRestart(race) {
  race.red = null; race.flag = 'green'; race.redLap = race.leaderLap;
  const st = [];
  race.cars.forEach(c => { if (!c.out && !c.finished && Math.random() < simC('redStall')) { c.pitT = rnd(simC('redStallMin'), simC('redStallMax')); st.push(c.d.code); } });
  race.msg(`🟢 Race restarted (standing start)${st.length ? ` — ${st.join(', ')} stall${st.length > 1 ? '' : 's'}!` : ''}`, true);
}

// ---------- injuries ----------
function simWeek(G0, i) { const ci = G0.calInfo && G0.calInfo[i]; if (ci && ci.date) { const d = new Date(ci.date); if (!isNaN(d)) return Math.floor(d.getTime() / 6048e5); } return G0.year * 52 + 10 + i * 2; }
function simInjury(race, c) {
  if (Math.random() >= simC('injury')) return;
  const G0 = race.G, I = G0.simInj || (G0.simInj = {});
  if (Math.random() < simC('fatal')) {
    (G0.simDead = G0.simDead || []).push(c.d.id);
    race.msg(`🕯️ ${c.d.name} has suffered fatal injuries.`, true);
    news(G0, `🕯️ Tragedy at ${race.track.short}: ${c.d.name} has lost his life following his accident.`);
    return;
  }
  const sev = Math.random() < simC('severe'), wk = sev ? simC('severeWeeks') : simC('minorWeeks');
  I[c.d.id] = { until: simWeek(G0, G0.round) + wk, sev };
  race.msg(`🚑 ${c.d.code} is taken to the medical centre`, true);
  news(G0, `🚑 ${c.d.name} is injured (${sev ? 'severe' : 'minor'}) and will be out for about ${wk} weeks.`);
}
// injured / deceased drivers miss races: the team's reserve or a spare driver steps in
const _sim_weekendEntries = weekendEntries;
weekendEntries = function (G0) {
  let L = _sim_weekendEntries.apply(this, arguments);
  const I = G0.simInj || {}, dead = new Set(G0.simDead || []), now = simWeek(G0, G0.round);
  Object.keys(I).forEach(id => { if (I[id].until <= now) { simRecover(G0, id, I[id]); delete I[id]; } });
  const out = L.filter(e => dead.has(e.d.id) || I[e.d.id]); if (!out.length) return L;
  const used = new Set(L.map(e => e.d.id));
  out.forEach(e => {
    const res = G0.crRes && G0.drivers[G0.crRes[e.t.id]] && !used.has(G0.crRes[e.t.id]) ? G0.drivers[G0.crRes[e.t.id]] : null;
    const d = res || (typeof crPool === 'function' ? crPool(G0, used).find(x => !dead.has(x.id) && !I[x.id]) : null);
    const i = L.indexOf(e);
    if (!d) { L.splice(i, 1); return; }
    used.add(d.id); if (typeof crNum === 'function') crNum(G0, d);
    L[i] = { d, t: e.t, setup: rnd(0.3, 0.45), tyreKnow: rnd(0.15, 0.4), qualiPrep: rnd(0.15, 0.4), standin: true, simFor: e.d.id };
    news(G0, `🔁 ${d.name} stands in for ${e.d.name} at ${e.t.name}.`);
  });
  return L;
};
function simRecover(G0, id, inj) {
  const d = G0.drivers[id]; if (!d) return;
  const major = Math.random() < simC('malusMajorP') / (simC('malusMajorP') + simC('malusMinorP')), dl = major ? simC('malusMajor') : simC('malusMinor');
  ['pace', 'craft'].forEach(k => { if (d[k] != null) d[k] = Math.max(simC('malusMin'), d[k] - dl); });
  news(G0, `💪 ${d.name} is fit again after his ${inj.sev ? 'severe' : 'minor'} injury (pace and racecraft −${dl}).`);
}
// a driver who died doesn't come back in later seasons
const _sim_loadSeason = loadSeason;
loadSeason = function (G0) { const r = _sim_loadSeason.apply(this, arguments); (G0.simDead || []).forEach(id => { const d = G0.drivers[id]; if (d) { d.retired = true; d.team = null; } }); return r; };

// ---------- pre-season testing: teams short of mileage start the season with a reliability penalty ----------
function simPreseason(G0) {
  if (!simC('preTest') || G0.round !== 0 || G0.simPreY === G0.year) return;
  // the previous season's mileage penalty ends with that season (teams carry over between seasons in the 2026 game)
  if (G0.simPre && G0.simPre.y !== G0.year && !G0.timeline) G0.simPre.short.forEach(id => { const t = G0.teams[id]; if (t) t.rel += simC('preRelRating'); });
  G0.simPreY = G0.year;
  // three test days (the old pre-season test programme), plus any private test laps already run
  if (typeof xrRunTestDay === 'function') { const R = G0.rules; if (R) R.testing = true; try { while (!(G0.testing && G0.testing.y === G0.year && G0.testing.days.length >= 3)) xrRunTestDay(G0); } catch (e) { console.warn('pretest', e); } }
  const laps = {}; ((G0.testing && G0.testing.y === G0.year && G0.testing.days) || []).forEach(D => D.rows.forEach(r => { laps[r.team] = (laps[r.team] || 0) + r.laps; }));
  if (G0.crTest && G0.crTest.y === G0.year) Object.entries(G0.crTest.laps).forEach(([t, n]) => { laps[t] = (laps[t] || 0) + n; });
  G0.simPre = { y: G0.year, laps, short: [] };
  Object.values(G0.teams).filter(t => !t.xt).forEach(t => {
    if ((laps[t.id] || 0) >= simC('preLaps')) return;
    t.rel = Math.max(1, t.rel - simC('preRelRating')); G0.simPre.short.push(t.id);
  });
  if (G0.simPre.short.length) news(G0, `🧪 Short of pre-season mileage (under ${simC('preLaps')} laps): ${G0.simPre.short.map(id => G0.teams[id].name).join(', ')} — reliability −${simC('preRelRating')}, failure risk +${Math.round(simC('preRelPen') * 100)}%.`);
}
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; const P = race.G.simPre; return P && P.y === race.G.year && P.short.includes(c.t.id) ? m * (1 + simC('preRelPen')) : m; }; }
const _sim_startWeekend = startWeekend;
startWeekend = function () { if (G) { try { simPreseason(G); } catch (e) { console.warn(e); } } return _sim_startWeekend.apply(this, arguments); };
const _sim_applyRaceResult = applyRaceResult;
applyRaceResult = function (G0) { const out = _sim_applyRaceResult.apply(this, arguments); try { simRelHeal(G0); } catch (e) { } return out; };

// ---------- HQ ▸ Menu: simulation settings ----------
const SIM_UI = [
  ['Dirty air', [['dirty', 'Time gap (s) · km/h loss · braking loss', 'tab3']]],
  ['Slipstream', [['slip', 'Time gap (s) · speed gain (km/h)', 'tab2']]],
  ['DRS', [['drsLap', 'Activation lap'], ['drsWetMm', 'Wet disable threshold (mm)'], ['drsGap', 'Gap threshold (s)'], ['drsBoost', 'Boost (km/h)'], ['drsAccBase', 'Acceleration multiplier base', '%'], ['drsAccPer', 'Acceleration multiplier per km/h'], ['drsAccCap', 'Acceleration multiplier cap', '%']]],
  ['Qualifying', [['q107', '107% rule', 'bool']]],
  ['Race start', [['stall', 'Stall chance'], ['stallMin', 'Stall delay min (s)'], ['stallMax', 'Stall delay max (s)']]],
  ['Pre-season', [['preTest', 'Pre-season testing (3 days)', 'bool'], ['preLaps', 'Laps needed to avoid penalty'], ['preRelPen', 'Reliability penalty'], ['preRelRating', 'Reliability penalty rating']]],
  ['Pit stops', [['pitWear', 'Wear threshold'], ['pitLoss', 'Pit lane loss (s)'], ['pitFail', 'Fail probability', '%'], ['pitFailMin', 'Fail extra min (s)'], ['pitFailMax', 'Fail extra max (s)']]],
  ['Incidents', [['spin', 'Spin chance per lap', '%'], ['spinMin', 'Spin loss min (s)'], ['spinMax', 'Spin loss max (s)'], ['crash', 'Solo crash DNF chance per lap', '%'], ['mech', 'Mechanical DNF chance per lap', '%'], ['lockup', 'Lock-up chance per braking zone', '%']]],
  ['Collisions', [['coll', 'Collision chance per lap', '%'], ['collGap', 'Close gap (s)'], ['collMin', 'Time loss min (s)'], ['collMax', 'Time loss max (s)'], ['wBoth', 'Both retire weight'], ['wSingle', 'Single-car retire weight'], ['wMinor', 'Minor contact weight'], ['wSpin', 'Spin contact weight'], ['dmgMinor', 'Minor contact part damage'], ['dmgSingle', 'Single-car contact part damage'], ['dmgSpin', 'Spin contact part damage']]],
  ['Relationship collision modifier', [['relNeutral', 'Neutral relationship'], ['rel100', '100 relationship multiplier'], ['rel0', '0 relationship multiplier'], ['relFriendly', 'Friendly curve'], ['relRival', 'Rival curve']]],
  ['Safety car', [['scDeploy', 'DNF deploy chance'], ['vscDeploy', 'Otherwise: VSC chance']]],
  ['Injuries', [['injury', 'DNF injury chance'], ['severe', 'Severe chance'], ['minorWeeks', 'Minor weeks'], ['severeWeeks', 'Severe weeks'], ['fatal', 'Fatality chance'], ['malusMinorP', 'Recovery malus · minor chance'], ['malusMajorP', 'Recovery malus · major chance'], ['malusMinor', 'Recovery malus · minor attribute delta'], ['malusMajor', 'Recovery malus · major attribute delta'], ['malusMin', 'Recovery malus · minimum attribute']]],
  ['Red flags', [['red', 'Red flag chance per incident', '%'], ['redMax', 'Maximum red flags per race'], ['redCool', 'Restart cooldown (laps)'], ['redStall', 'Restart stall chance per car', '%'], ['redStallMin', 'Restart stall minimum (s)'], ['redStallMax', 'Restart stall maximum (s)'], ['redTyreWear', 'AI target tyre wear', '%']]],
];
function simFmt(k, u) { const v = simC(k); if (u === 'tab3' || u === 'tab2') return v.map(r => r.join(' / ')).join('\n'); if (u === 'bool') return v; return u === '%' ? +(v * 100).toPrecision(6) : v; }
function simPanel() {
  const n = Object.keys(G.sim || {}).length;
  return `<div class="card" style="margin-top:12px"><div class="row"><h3 class="sp" style="margin:0">Simulation settings</h3><span class="chip">${n ? n + ' changed' : 'Defaults'}</span>${n ? '<button class="sm" data-a="simreset">Reset to defaults</button>' : ''}<button class="sm" data-a="simtog">${DK.simOpen ? 'Hide' : 'Show'}</button></div>
    ${DK.simOpen ? `<div class="small mut" style="margin:6px 0 8px">The numbers behind the race simulation. Changes apply from the next session.</div><div class="sim-grid">${SIM_UI.map(([h, rows]) => `<div class="sim-g"><b>${h}</b>${rows.map(([k, l, u]) =>
      u === 'bool' ? `<label class="row sim-r"><input type="checkbox" data-simk="${k}" ${simC(k) ? 'checked' : ''}> <span>${l}</span></label>`
      : u && u.startsWith('tab') ? `<label class="sim-r"><span class="small mut">${l}</span><textarea data-simk="${k}" data-simu="${u}" rows="${simC(k).length}">${simFmt(k, u)}</textarea></label>`
      : `<label class="row sim-r"><span class="sp small">${l}${u === '%' ? ' (%)' : ''}</span><input data-simk="${k}" data-simu="${u || ''}" value="${simFmt(k, u)}" class="${G.sim && G.sim[k] != null ? 'chg' : ''}"></label>`).join('')}</div>`).join('')}</div>` : ''}</div>`;
}
document.addEventListener('change', ev => {
  const el = ev.target; if (!el || !el.dataset || !el.dataset.simk || !G) return;
  const k = el.dataset.simk, u = el.dataset.simu; G.sim = G.sim || {};
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (u === 'tab3' || u === 'tab2') { v = el.value.split('\n').map(l => l.split(/[\/,\s]+/).filter(Boolean).map(Number)).filter(r => r.length >= (u === 'tab3' ? 3 : 2) && r.every(x => isFinite(x))).sort((a, b) => a[0] - b[0]); if (!v.length) return; }
  else { v = parseFloat(el.value); if (!isFinite(v)) return; if (u === '%') v /= 100; }
  if (JSON.stringify(v) === JSON.stringify(SIM_DEF[k])) delete G.sim[k]; else G.sim[k] = v;
  if (typeof autosave === 'function') autosave(); render();
}, true);
A.simreset = () => { G.sim = {}; autosave(); render(); };
A.simtog = () => { DK.simOpen = !DK.simOpen; render(); };
const _sim_hqMenu = hqMenu;
hqMenu = function () { return _sim_hqMenu.apply(this, arguments) + simPanel(); };
