// ===================== CHEQUERED DECADES — ENGINE CORE (5.3) =====================
// One file for the whole race engine: Race Engine 2.0 to 5.2 in the order they build on each other, then 5.3.
// Each section keeps its own switch in Simulation settings; with "Race engine 5.0" off the game runs the Classic engine.

// ----------------------------------------------------------------- [section: eng2.js]
// ===================== RACE ENGINE 2.0 =====================
// Deeper racing on top of the existing simulation (simcfg.js, xp_race.js, pitwall.js, fiareg*.js). Every system can be
// switched off on its own in HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 2.0"; with all of them off the game plays
// exactly as before. Where a system follows the FIA rulebook the article is listed in FIA_APPLIED (📖 Regulations badges).
//  · Air & zones: dirty air also cooks the tyres of a following car; passes happen in the DRS / slipstream zones of the
//    circuit (the same zones the live map draws) and rarely elsewhere.
//  · Battles: attacks build over laps, defending costs both cars time, a defender under pressure can run wide.
//  · Contact: damage has a part — front wing (fixed at a stop), floor (permanent pace loss) or a puncture; a car with a
//    loose wing is shown the black-and-orange flag and must pit (B1.8.7).
//  · Tyres: each compound has its own drop-off point, hot tracks overheat softs, cold tracks make hards slow to warm up,
//    softs and mediums can grain for a few laps; good tyre managers push the cliff back.
//  · Fuel: a fuel margin per car; pushing burns it, saving and Safety Cars build it; run short and it's lift and coast.
//  · Track evolution: the circuit rubbers in through the race, rain washes the rubber away.
//  · Strategy AI: undercuts, covering a rival's stop, overcuts at high pit-loss tracks, no double-stacking, cheaper stops
//    under SC/VSC, number of stops shaped by each circuit's pit-lane loss.
//  · Wet calls: every team reads the weather its own way, so crossover calls are spread out and some go wrong.
//  · Flags: a stopped car brings a local single/double waved yellow (slow down, no overtaking — B1.8.4) unless race
//    control needs a VSC (B5.12) or the Safety Car (B5.13); crashes bring the Safety Car far more often than a car parked
//    in a run-off.
//  · Stewards: passes made off the track must be given back or are investigated (B1.8.6); false starts (B5.11.1).
//  · Drivers: form streaks, home races, title pressure; pressure raises the chance of mistakes.
//  · Set-up window: each car has a concept (downforce vs low drag); circuits that don't suit it cost time until
//    practice set-up work finds the window.
//  · Components: gearboxes age; old ones fail more often; an early change is a 5-place grid penalty (2008–2021 rule).
//  · Qualifying: traffic on a flying lap, and a tow from the car ahead at power circuits.
//  · Start: reaction and launch, and the scramble into Turn 1.
//  · Radio: undercut / cover / Safety Car calls, fuel saving, defend-or-let-go — drivers can ignore you.
//  · Era calibration: retirement rates stay on the per-era real-world calibration (hx.js) with these systems on.

Object.assign(SIM_DEF, { e2Air: true, e2Battle: true, e2Contact: true, e2Tyre: true, e2Fuel: true, e2Evo: true, e2Strat: true, e2Wet: true, e2Flags: true, e2Stw: true, e2Driver: true, e2Setup: true, e2Comp: true, e2Quali: true, e2Start: true, e2Radio: true, e2Era: true });
SIM_UI.push(['Race engine 2.0', [
  ['e2Air', 'Dirty air on tyres · DRS / slipstream zones', 'bool'], ['e2Battle', 'Multi-lap battles · defending costs time', 'bool'],
  ['e2Contact', 'Damage parts (wing / floor / puncture) · black-and-orange flag', 'bool'], ['e2Tyre', 'Tyre cliff per compound · temperature · graining', 'bool'],
  ['e2Fuel', 'Fuel margin · lift and coast', 'bool'], ['e2Evo', 'Track rubbering in · rain washes it away', 'bool'],
  ['e2Strat', 'Strategy AI: undercut, cover, overcut, SC stops', 'bool'], ['e2Wet', 'Team-by-team wet-weather calls', 'bool'],
  ['e2Flags', 'Local yellows · SC/VSC by severity', 'bool'], ['e2Stw', 'Stewards: off-track passes, false starts', 'bool'],
  ['e2Driver', 'Form, home race, title pressure', 'bool'], ['e2Setup', 'Car concept vs circuit (set-up window)', 'bool'],
  ['e2Comp', 'Gearbox ageing and change penalties', 'bool'], ['e2Quali', 'Qualifying traffic and tows', 'bool'],
  ['e2Start', 'Launches and the Turn 1 scramble', 'bool'], ['e2Radio', 'Strategy radio calls', 'bool'], ['e2Era', 'Era calibration: retirements match real history', 'bool']]]);
const e2 = k => !!simC(k);
// a normal Grand Prix / Sprint (special weekend formats keep their own rules for strategy, starts and stewarding)
const e2Std = r => !!r && !(r.wc || r.cc || r.ar || r.cw || r.th || r.elim || r.h2h || (r.kos && r.kos.duel) || (r.lm && r.lm.duel) || (r.ld && r.ld.duel));
const e2Frac = (race, c) => { const L = race.L; return (((c.dist % L) + L) % L) / L; };
const e2Near = (p, f, w) => { const d = Math.abs(p - f); return Math.min(d, 1 - d) <= w; };
const e2Gap = (race, a, b) => (a.dist - b.dist) / (race.L / Math.max(1, b.curLT)); // seconds b is behind a
const e2Loud = c => !!(c.player || c.fav);
function e2Feat(race) {
  if (race._e2F) return race._e2F;
  let drs = [], corners = [];
  try { const F = mapFeatures(race.track); drs = (F.drs || []).slice(); corners = (F.corners || []).slice(); } catch (e) { }
  if (!drs.length) drs = [[0.9, 1.02]];
  if (!corners.length) corners = [{ f: 0.08, n: 1 }, { f: 0.4, n: 6 }, { f: 0.7, n: 10 }];
  return race._e2F = { drs, corners };
}
const e2InZone = (race, p) => e2Feat(race).drs.some(([a, b]) => (p >= a && p <= b) || (p + 1 >= a && p + 1 <= b));
function e2Turn(race, p) { const C = e2Feat(race).corners; let best = C[0], bd = 9; C.forEach(k => { const d = Math.abs(((k.f - p) % 1 + 1) % 1); if (d < bd) { bd = d; best = k; } }); return best ? best.n : 1; }
const e2RC = (race, tag, txt) => race.msg(`🚦[${tag}] ${txt}`, false);
const e2Car = c => p3Car(c);

Object.assign(FIA_APPLIED, {
  'B1.8.4': 'Local yellow flags: cars passing a single waved yellow slow down, a double waved yellow slows them a lot; no overtaking in that marshalling sector. Ignoring a double yellow is investigated.',
  'B1.8.6': 'A pass completed off the track must be given back (the Race Director lets the driver return the place) or the stewards investigate leaving the track and gaining an advantage.',
  'B1.8.7': 'A car with significant damage (a loose front wing) is shown the black-and-orange flag and must come into the pits.',
  'B5.11.1': 'False start: a car moving before the lights go out is investigated and given a time penalty.',
  'B5.12.2': 'No overtaking while the VSC is in use.',
  'B6.3.6': 'Two different dry compounds in a dry race — the strategy AI plans around it (undercuts and covers still respect it).'
});

// ---------- race set-up ----------
const e2Temp = track => { const C = FIA_CLIMATE[track.id]; return (C ? C[0] : 23) + gauss() * 2.5; };
hxChain('raceInit', race => {
  race.e2 = { why: {}, rub: 0.5, temp: e2Temp(race.track), yel: null, ps: 0, sc: 0, vsc: 0, yelN: 0, t1: false, lap1: false, std: e2Std(race) };
  race.e2.airT = race.e2.temp; race.e2.trackT = race.e2.temp + 12;
  const G0 = race.G, pitF = clamp((race.track.pit || 21) / 21, 0.75, 1.35);
  race.cars.forEach(c => {
    c.e2 = { atk: null, atkN: 0, def: false, fuel: rnd(-0.4, 0.9), grain: 0, part: null, floor: 0, bo: false, wx: gauss() * 0.035 + (c.player ? 0 : 0), ord: null, ordT: 0, rd: {}, launch: 0, lp: c.lastPassT || 0 };
    if (e2('e2Strat') && race.e2.std) c.planStop = clamp(c.planStop * (1 + (pitF - 1) * 0.35), 0.42, 0.72);
    if (e2('e2Start') && race.e2.std && !race.sc && !c.stalled) {
      const d = c.d; c.e2.launch = clamp(gauss() * 0.7 + (d.cons - 80) / 45 + (d.craft - 80) / 70, -2.2, 1.8);
    }
  });
  // false starts
  if (e2('e2Stw') && race.e2.std && !race.sc) race.cars.forEach(c => {
    if (c.stalled || Math.random() >= 0.0045) return;
    const modern = G0.year >= 2014;
    (race.p3inv = race.p3inv || []).push({ c, why: 'FALSE START', what: 'FALSE START', at: rnd(90, 200), stage: 0, t0: 0, fixed: modern ? (Math.random() < 0.7 ? 5 : 10) : 20 });
  });
});

// ---------- lap time ----------
const E2_CLIFF = { S: 0.66, M: 0.74, H: 0.83 }, E2_CURVE = { S: 2.4, M: 2.7, H: 3.0 };
hxVal('lapDelta', 0, (a, race, c) => {
  const E = race.e2, C = c.e2; if (!E || !C) return a;
  const dry = 'SMH'.includes(c.tyre);
  if (e2('e2Tyre') && dry) {
    const w = c.wear, cp = E2_CLIFF[c.tyre] + (c.d.tyre - 75) * 0.002 + (c.tyreKnow || 0) * 0.03;
    const old = 2.8 * w * w + Math.max(0, w - 0.8) * 30, now = E2_CURVE[c.tyre] * w * w + Math.max(0, w - cp) * 24;
    a += now - old;
    if (c.age === 0 && E.trackT < 30 && !e5Heat()) a += c.tyre === 'H' ? 0.9 : c.tyre === 'M' ? 0.45 : 0.1; // cold track: slow to switch the tyres on
    if (C.grain > 0) a += 0.55;
  }
  if (e2('e2Fuel') && !race.refuel && C.fuel < 0 && race.laps - c.laps > 1) a += C.fuel < -1.5 ? 0.55 : 0.3; // lift and coast
  if (e2('e2Evo') && race.wet < 0.2) a -= (E.rub - 0.5) * 0.6;
  if (e2('e2Contact')) a += C.floor * 2;
  return a;
});
// set-up window, form and home race also count in practice and qualifying, so they go on the base lap time
function e2Concept(G0, t) {
  const S = G0.e2con || (G0.e2con = {}); const k = t.id;
  if (!S[k] || S[k].y !== G0.year) {
    const h = e3Seed(k + G0.year);
    const pw = (() => { try { return teamPower(G0, t); } catch (e) { return 80; } })();
    S[k] = { y: G0.year, df: clamp(0.5 + ((t.aero || 80) - pw) / 70 + ((h % 1000) / 1000 - 0.5) * 0.24, 0.2, 0.8) };
  }
  return S[k].df;
}
const e2Home = (c, track) => !!(c.d && c.d.nat && track && track.cc && c.d.nat === track.cc);
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (!G0 || !c || !c.d || !c.t || !track) return lt;
    if (e2('e2Setup') && c.t.id) { const m = Math.abs(e2Concept(G0, c.t) - simMix(track).df); lt += m * 1.3 * (1 - (c.setup != null ? c.setup : 0.4) * 0.6); }
    if (e2('e2Driver')) { const f = G0.e2form && G0.e2form[c.d.id]; if (f) lt -= f * 0.08; if (e2Home(c, track)) lt -= 0.05; }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------- tyre wear ----------
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments); const E = this.e2, C = c.e2; if (!E || !C) return r;
  if (e2('e2Air') && this._ord && !this.sc && !this.vsc) { const i = this._ord.indexOf(c), a = i > 0 ? this._ord[i - 1] : null; if (a) { const g = e2Gap(this, a, c); if (g >= 0 && g < 1.2) r *= 1 + 0.15 * (1 - g / 1.2) * simMix(this.track).df * 2; } }
  if (e2('e2Battle') && C.def) r *= 1.08;
  if (e2('e2Tyre') && !e5Heat() && 'SMH'.includes(c.tyre)) { if (E.trackT > 40) r *= 1 + (E.trackT - 40) * (c.tyre === 'S' ? 0.035 : c.tyre === 'M' ? 0.02 : 0.01); }
  return r;
}; })(Race.prototype.wearRate);

// ---------- speed: defending, local yellows, launches ----------
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0) return m;
  const E = race.e2, C = c.e2; if (!E || !C) return m;
  if (race.sc || race.vsc || race.red) { C.def = false; return m; }
  if (e2('e2Start') && race.leaderLap === 0 && c.dist < 260 && C.launch) m *= 1 + C.launch * 0.022;
  if (e2('e2Flags') && E.yel && race.t < E.yel.until && e2Near(e2Frac(race, c), E.yel.f, 0.035)) m *= E.yel.dbl ? 0.9 : 0.96;
  if (e2('e2Battle') && race._ord) {
    const i = race._ord.indexOf(c), b = race._ord[i + 1];
    C.def = !!(b && !b.out && b.pitT <= 0 && b.curLT < c.curLT && e2Gap(race, c, b) < 0.7);
    if (C.def) m *= C.hard ? 0.995 : 0.997;
  }
  return m;
});

// ---------- overtaking ----------
hxMul('passMul', (m, race, c, ahead) => {
  if (m === Infinity || m === 0) return m;
  const E = race.e2; if (!E || !c.e2 || !ahead.e2) return m;
  if (e2('e2Flags') && E.yel && race.t < E.yel.until && (e2Near(e2Frac(race, c), E.yel.f, 0.04) || e2Near(e2Frac(race, ahead), E.yel.f, 0.04))) return 0;
  if (ahead.e2.letgo === c.d.id) return Infinity;
  const zone = race.leaderLap >= 1 && e2('e2Air') && e2InZone(race, e2Frac(race, c));
  if (race.leaderLap >= 1 && e2('e2Air')) m *= zone ? 2.1 : 0.42;
  if (e2('e2Battle')) {
    if (c.e2.atk === ahead.d.id) m *= 1 + 0.12 * Math.min(5, c.e2.atkN); if (ahead.e2.hard) m *= 0.6;
    // a pass needs a real pace advantage, not one lucky lap: sustained pace (moving average) against what the circuit,
    // the era's dirty air and the overtaking aids demand
    if (race.leaderLap >= 1 && c.e2.ema && ahead.e2.ema) {
      const dEff = 0.25 * (ahead.curLT - c.curLT) + 0.75 * (ahead.e2.ema - c.e2.ema);
      const need = (0.35 + (1 - (race.track.ot || 0.4)) * 0.6) * e2EraNeed(race.G.year) - (zone ? 0.1 : 0) - (c.drsOn ? 0.25 : 0) - (c.ers === 'overtake' && c.battery > 0 ? 0.1 : 0) - Math.min(5, c.e2.atk === ahead.d.id ? c.e2.atkN : 0) * 0.03 - (ahead.e2.grain ? 0.1 : 0);
      if (dEff < Math.max(0.12, need)) m *= ahead.spin > 0 ? 1 : 0.003;
      if (ahead.lastPassOver === c.d.id && race.t - ahead.lastPassT < 30) m *= 0.2; // an immediate counter-attack rarely works
      m *= e2Pk(race.G.year);
    }
  }
  return m;
});

// ---------- incident risk: pressure ----------
function e2TitleFight(G0, d) {
  if (!G0 || !G0.cal || G0.round < G0.cal.length - 3) return false;
  const pts = Object.values(G0.drivers).filter(x => x.team).map(x => x.pts || 0).sort((a, b) => b - a); return pts.length && (d.pts || 0) >= pts[0] - 26 && (d.pts || 0) > 0;
}
hxVal('crashMul', 1, (m, race, c) => {
  const C = c.e2; if (!C || !race.e2) return m;
  if (e2('e2Driver')) { if (C.def) m *= 1 + (100 - c.d.cons) / 120; if (e2Home(c, race.track)) m *= 1.08; if (e2TitleFight(race.G, c.d)) m *= 1.18; }
  if (C.hard) m *= 1.25;
  if (e2('e2Era')) m *= e2EraMul('c', race.G.year);
  return m;
});
hxVal('relMul', 1, (m, race, c) => {
  if (e2('e2Comp')) { const g = e2Gb(race.G, c.d.id); m *= 1 + Math.max(0, g.n - e2GbLife(race.G) + 1) * 0.15; }
  if (e2('e2Era')) m *= e2EraMul('m', race.G.year);
  return m;
});

// ---------- every lap ----------
hxChain('onLap', (race, c, n) => {
  const E = race.e2, C = c.e2; if (!E || !C || c.out || c.finished) return;
  const ord = raceOrd(race), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
  const gA = a ? e2Gap(race, a, c) : 99, gB = b ? e2Gap(race, c, b) : 99;
  C.ema = C.ema ? C.ema * 0.7 + c.curLT * 0.3 : c.curLT;
  // track evolution
  if (i === 0) { if (race.wet < 0.15) E.rub = Math.min(1, E.rub + 0.5 / Math.max(10, race.laps)); else E.rub = Math.max(0, E.rub - race.wet * 0.12); }
  // battles
  if (e2('e2Battle')) {
    if (a && gA < 1.0 && !race.sc && !race.vsc) { if (C.atk === a.d.id) C.atkN++; else { C.atk = a.d.id; C.atkN = 1; } } else { C.atk = null; C.atkN = 0; }
    if (C.hard && n > C.hard) C.hard = 0;
    if (C.letgo && n > C.letgoL + 1) C.letgo = null;
    // a defender under sustained attack can run wide
    if (C.def && b && b.e2 && b.e2.atk === c.d.id && b.e2.atkN >= 2 && Math.random() < 0.02 * (1 + (100 - c.d.cons) / 40) * (C.hard ? 1.5 : 1) * (e2('e2Driver') && e2TitleFight(race.G, c.d) ? 1.3 : 1)) {
      const loss = rnd(0.7, 2.2); c.spin = Math.max(c.spin || 0, loss / 0.75);
      race.msg(`↪️ ${c.d.code} runs wide under pressure from ${b.d.code} (−${loss.toFixed(1)}s)`, e2Loud(c) || e2Loud(b));
    }
  }
  // tyres: graining starts early in a stint on a cool track
  if (e2('e2Tyre') && 'SM'.includes(c.tyre)) {
    if (C.grain > 0) { C.grain--; if (!C.grain && e2Loud(c)) race.msg(`🛞 ${c.d.code}: the graining has cleaned up`, false); }
    else if (!e5Heat() && c.age === 2 && E.trackT < 34 && Math.random() < (c.tyre === 'S' ? 0.28 : 0.14) * (1 - (c.d.tyre - 60) / 80)) { C.grain = rint(3, 5); if (e2Loud(c)) { race.msg(`🛞 ${c.d.code}: front graining on the ${TYRES[c.tyre].name}s`, false); if (c.player) radio(race, c, pick(['Fronts are graining, I\'m sliding everywhere.', 'Graining on the front-left, give me a few laps.'])); } }
  }
  // fuel
  if (e2('e2Fuel') && !race.refuel) {
    C.fuel += race.sc ? 0.3 : race.vsc ? 0.22 : c.mode === 'push' ? -0.17 : c.mode === 'save' ? 0.12 : -0.035;
    if (c.ers === 'overtake') C.fuel -= 0.03;
    if (C.fuel < 0 && !C.rd.fuel && race.laps - n > 2) { C.rd.fuel = 1; if (c.player && e2('e2Radio')) radio(race, c, 'We\'re marginal on fuel. We need lift and coast.', [['Lift and coast', 'e2save'], ['Keep pushing', 'e2push']]); }
    if (C.fuel > 0.4) C.rd.fuel = 0;
  }
  // AI driving mode: fuel, attack, defence
  if (c.auto && !c.player) {
    if (e2('e2Fuel') && !race.refuel && C.fuel < -0.8) c.mode = 'save';
    else if (e2('e2Battle') && c.wear < 0.6 && (!e2('e2Fuel') || C.fuel > -0.2) && race.laps - n > 1 &&
      ((gA < 0.9 && C.atkN >= 2 && a.e2 && a.e2.ema - C.ema > 0.2) || (gB < 0.6 && race.laps - n < 12))) c.mode = 'push';
  }
  // damage: black-and-orange flag
  if (e2('e2Contact') && c.dmg >= 0.45 && !C.bo && !c.pitReq && race.laps - n >= 1) {
    C.bo = true; c.pitReq = race.slick(c, race.laps - n) || c.tyre;
    e2RC(race, 'STW', `BLACK AND ORANGE FLAG FOR ${e2Car(c)} — DAMAGED CAR`); race.msg(`🟠 ${c.d.code} shown the black-and-orange flag — must pit for repairs`, true);
  }
  if (C.bo && c.dmg < 0.45) C.bo = false;
  // overcut window ends
  if (C.ovc && n >= C.ovc.until) { c.planStop = C.ovc.ps; C.ovc = null; }
  // strategy radio for the player
  if (c.player && e2('e2Radio') && !c.pitReq && race.laps - n > 6 && 'SMH'.includes(c.tyre)) {
    if (a && gA < 2.2 && c.wear > c.planStop - 0.13 && c.wear < c.planStop && !C.rd.uc && a.stops <= c.stops && !a.player) { C.rd.uc = c.stops + 1; radio(race, c, `Box now and we can undercut ${a.d.code}.`, [['Box for the undercut', 'box'], ['Stay out', 'stay']]); }
    if (b && b.stops > c.stops && b.age <= 1 && gB < 3.5 && !C.rd.cov && !b.player) { C.rd.cov = c.stops + 1; radio(race, c, `${b.d.code} has pitted. Do we cover?`, [['Box to cover', 'box'], ['Stay out (overcut)', 'stay']]); }
  }
  if (C.rd.uc && C.rd.uc <= c.stops) C.rd.uc = 0;
  if (C.rd.cov && C.rd.cov <= c.stops) C.rd.cov = 0;
  // defend-or-let-go call for the player
  if (c.player && e2('e2Radio') && e2('e2Battle') && b && b.e2 && b.e2.atk === c.d.id && b.e2.atkN === 2 && !b.player) radio(race, c, `${b.d.code} is all over me!`, [['Defend hard', 'e2def'], ['Let him go', 'e2let']]);
});

// ---------- every step: passes (off-track), stats, yellows expiring, Turn 1, start report ----------
hxChain('onStep', (race, dt) => {
  const E = race.e2; if (!E) return;
  if (E.yel && race.t >= E.yel.until) { e2RC(race, 'GRN', `CLEAR IN TURN ${E.yel.turn}`); E.yel = null; }
  if (race.sc && !E._sc) E.sc++; E._sc = !!race.sc; if (race.vsc && !E._vsc) E.vsc++; E._vsc = !!race.vsc;
  for (const c of race.cars) {
    const C = c.e2; if (!C || !c.lastPassT || C.lp === c.lastPassT) continue; C.lp = c.lastPassT; if (race.leaderLap >= 1) E.ps++;
    if (!e2('e2Stw') || !E.std || race.leaderLap < 1 || Math.random() >= 0.03) continue;
    const v = race.cars.find(x => x.d.id === c.lastPassOver); if (!v || v.out || c.out || c.finished || v.finished) continue;
    const turn = e2Turn(race, e2Frac(race, c));
    if (Math.random() < 0.6 && c.dist - v.dist < 60) { // the Race Director lets him give it back
      c.dist = v.dist - 3; v.lastPassOver = c.d.id; v.lastPassT = race.t; if (v.e2) v.e2.lp = race.t; C.lp = c.lastPassT; E.ps--;
      e2RC(race, 'STW', `${e2Car(c)} GAVE THE POSITION BACK TO ${e2Car(v)} — LEFT THE TRACK AT TURN ${turn}`);
      race.msg(`↩️ ${c.d.code} gives the place back to ${v.d.code} (passed off the track at T${turn})`, e2Loud(c) || e2Loud(v));
    } else {
      (race.p3inv = race.p3inv || []).push({ c, other: v, why: 'LEAVING THE TRACK AND GAINING AN ADVANTAGE', what: 'LEAVING THE TRACK', at: race.t + rnd(40, 120), stage: 0, t0: race.t, turn, fixed: Math.random() < 0.8 ? 5 : 0 });
    }
  }
  // the scramble into Turn 1
  if (e2('e2Start') && E.std && !E.t1 && race.leaderLap === 0) {
    const ord = race._ord || race.order(), lead = ord[0], f1 = e2Feat(race).corners[0].f;
    if (lead && lead.dist > f1 * race.L + 40) {
      E.t1 = true;
      if (!race.sc && !race.red && race.incidentsOn && Math.random() < 0.2) {
        const pack = ord.slice(2, 16).filter((x, k, A) => k > 0 && e2Gap(race, A[k - 1], x) < 0.4 && !x.out);
        const x = pack.length ? pick(pack) : null, y = x && ord[ord.indexOf(x) - 1];
        if (y) { race.msg(`⚠️ Turn 1 scramble: ${x.d.code} and ${y.d.code} make contact!`, true); simCollision(race, x, y); }
      }
    }
  }
  if (e2('e2Start') && E.std && !E.lap1 && race.leaderLap >= 1) {
    E.lap1 = true; const ord = race.order().filter(x => !x.out); const ch = ord.map((x, k) => ({ x, d: x.grid - (k + 1) }));
    const g = ch.slice().sort((p, q) => q.d - p.d)[0], l = ch.slice().sort((p, q) => p.d - q.d)[0];
    if (g && g.d >= 3) race.msg(`🚀 Flying start from ${g.x.d.code}: P${g.x.grid} → P${g.x.grid - g.d}`, true);
    if (l && l.d <= -3) race.msg(`🐢 Poor start for ${l.x.d.code}: P${l.x.grid} → P${l.x.grid - l.d}`, e2Loud(l.x));
  }
});

// ---------- contact: which part was damaged ----------
simCollision = (function (prev) { return function (race, c, a) {
  if (e2('e2Era') && race.G && Math.random() > Math.min(1, e2EraMul('c', race.G.year))) return false; // era calibration (accidents)
  const before = [c, a].map(x => x.dmg || 0);
  const r = prev.apply(this, arguments);
  if (!e2('e2Contact') || !race.e2) return r;
  [c, a].forEach((x, k) => {
    const add = (x.dmg || 0) - before[k]; if (x.out || add <= 0 || !x.e2) return;
    const roll = Math.random();
    if (roll < 0.25) { x.e2.floor = Math.min(0.35, x.e2.floor + add * 0.7); x.dmg = before[k] + add * 0.3; race.msg(`🔧 ${x.d.code}: floor damage — losing ${(x.e2.floor * 2).toFixed(1)}s a lap for the rest of the race`, true); }
    else if (roll < 0.45) { x.spin = Math.max(x.spin || 0, rnd(10, 18)); x.dmg = before[k] + add * 0.3; x.pitReq = x.pitReq || race.slick(x, race.laps - x.laps) || 'M'; race.msg(`💥 ${x.d.code}: puncture after the contact — a slow lap back to the pits`, true); }
    else if (e2Loud(x) || x.dmg >= 0.45) race.msg(`🔧 ${x.d.code}: front wing damage`, e2Loud(x));
  });
  return r;
}; })(simCollision);

// ---------- flags: Safety Car, VSC or a local yellow by severity ----------
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  if (!e2('e2Flags') || !this.e2 || !this.incidentsOn || !this.rules.sc || /^Eliminated/.test(String(why)) || this.red || this.chequered) return prev.apply(this, arguments);
  const r = prev.call(this, c, why, null);
  if (!c.out) return r; // a format that keeps the car running
  const crash = /crash|collision|accident|wall|barrier|gravel|spun|spin|contact/i.test(String(why)), f = Math.random(), turn = e2Turn(this, f); // incidents are resolved at the line, but happen anywhere on the lap
  let kind = 'yellow';
  if (flag) {
    const eraSC = this.G.year < 2000 ? 0.45 : this.G.year < 2010 ? 0.75 : 1.0; // tuned so Safety Cars per race follow each era (wider calibration, Race engine 2.2) // race control called the Safety Car less readily in earlier eras
    const x = Math.random(), scP = eraSC * (crash ? Math.min(0.92, simC('scDeploy') * 2) : simC('scDeploy') * 0.5), vscP = this.rules.vsc ? (crash ? simC('vscDeploy') * 0.9 : simC('vscDeploy') * 1.1) : 0;
    kind = x < scP ? 'sc' : x < scP + (1 - scP) * vscP ? 'vsc' : 'yellow';
  }
  if (kind === 'sc' && !this.sc) return this.startSC(), r;
  if (kind === 'vsc' && !this.sc && !this.vsc) return this.startVSC(), r;
  if (this.sc || this.vsc) return r;
  const dbl = crash || !!flag; this.e2.yelN++;
  this.e2.yel = { f, turn, dbl, until: this.t + (dbl ? rnd(50, 110) : rnd(30, 60)) };
  e2RC(this, 'YEL', `${dbl ? 'DOUBLE' : 'SINGLE'} YELLOW FLAG AT TURN ${turn} — ${e2Car(c)} STOPPED`);
  if (dbl && e2('e2Stw') && this.e2.std) this.cars.forEach(o => { if (o !== c && !o.out && Math.random() < 0.004) (this.p3inv = this.p3inv || []).push({ c: o, why: 'FAILING TO SLOW FOR DOUBLE YELLOW FLAGS', what: 'YELLOW FLAGS', at: this.t + rnd(60, 160), stage: 0, t0: this.t, turn }); });
  return r;
}; })(Race.prototype.retire);

// ---------- strategy AI ----------
function e2TyreLasts(race, c, comp, left) { return left * TYRES[comp].wear * (0.5 + race.track.wear) * (1.35 - c.d.tyre / 150) * (race.rules.wearMul || 1) < 0.85; }
Race.prototype.aiPit = (function (prev) { return function (c) {
  const E = this.e2, C = c.e2;
  if (!E || !C || !E.std || c.player && !c.auto) return prev.apply(this, arguments);
  // each team reads the weather its own way
  let comp;
  if (e2('e2Wet') && this.weatherOn) { const w = this.wet; this.wet = clamp(w + C.wx, 0, 1); try { comp = prev.apply(this, arguments); } finally { this.wet = w; } }
  else comp = prev.apply(this, arguments);
  if (!e2('e2Strat')) return comp;
  const left = this.laps - c.laps, wetCall = comp === 'I' || comp === 'W' || 'IW'.includes(c.tyre);
  const ord = raceOrd(this), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
  const mate = this.cars.find(x => x !== c && x.t.id === c.t.id && !x.out && !x.finished);
  if (comp) {
    // no double-stacking unless it's a cheap stop, a weather change or the tyres are finished
    if (mate && !this.sc && !wetCall && c.wear < 0.85 && (mate.pitT > 0 || mate.pitReq) && mate.dist > c.dist && mate.dist - c.dist < 400) return null;
    E.why.base = (E.why.base || 0) + 1; return comp;
  }
  if (wetCall || left < 4 || this.idealTyre()) return null;
  const pick = () => this.slick(c, left);
  // cheap stops under SC / VSC: anyone past a quarter of the stint whose new tyres would reach the flag
  if ((this.sc || this.vsc) && c.wear > (this.sc ? 0.3 : 0.36) && left > 5) { const s = pick(); if (s && e2TyreLasts(this, c, s, left)) { E.why.sc = (E.why.sc || 0) + 1; return s; } }
  if (this.sc || this.vsc) return null;
  if (this.G.year < 1982) return null; // planned tyre stops (and undercuts) belong to the modern pit-stop era
  // cover: the car behind pitted last lap and is now on fresher tyres
  // (only when one more set reaches the flag, so an undercut or a cover never adds a stop)
  const lastSet = () => { const s = pick(); return s && e2TyreLasts(this, c, s, left) ? s : null; };
  if (b && b.stops > c.stops && b.age <= 1 && e2Gap(this, c, b) < 3.5 + simC('pitLoss') * 0.1 && c.wear > c.planStop - 0.2 && left > 6 && Math.random() < 0.7) { const s = lastSet(); if (s) { E.why.cov = (E.why.cov || 0) + 1; return s; } }
  // undercut the car ahead
  if (a && a.stops <= c.stops && e2Gap(this, a, c) < 1.8 && c.wear > c.planStop - 0.12 && left > 8 && Math.random() < 0.15) { const s = lastSet(); if (s) { E.why.uc = (E.why.uc || 0) + 1; return s; } }
  // overcut: the car ahead has just pitted at a high pit-loss track and our tyres are still fine
  if (a && a.age === 0 && a.pitT > 0 && c.wear < c.planStop - 0.1 && (this.track.pit || 21) >= 22 && !C.ovc) { C.ovc = { until: c.laps + 3, ps: c.planStop }; c.planStop = Math.min(0.8, c.planStop + 0.06); }
  return null;
}; })(Race.prototype.aiPit);

// ---------- radio actions ----------
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id); if (!r || !/^e2/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act; const ign = Math.random() < clamp(0.04 + (70 - (c.d.morale ?? 70)) / 300, 0.02, 0.2);
  if (ign) { r.e2ign = true; radio(race, c, pick(['Negative. I\'m staying on it.', 'Not now!', 'Let me race!'])); race.msg(`📻 ${c.d.code} ignores the call`, true); return; }
  if (act === 'e2save') { c.mode = 'save'; radio(race, c, 'Copy, lifting.'); }
  if (act === 'e2push') { c.mode = 'push'; }
  if (act === 'e2def' && c.e2) { c.e2.hard = c.laps + 3; radio(race, c, 'Copy, he\'s not getting by.'); }
  if (act === 'e2let' && c.e2) { const ord = race.order(), b = ord[ord.indexOf(c) + 1]; if (b) { c.e2.letgo = b.d.id; c.e2.letgoL = c.laps; radio(race, c, 'OK, I\'ll let him through and save the tyres.'); } }
}; })(radioAction);
// Safety Car call for the player (any car that isn't on auto)
hxChain('onStep', race => {
  if (!race.e2 || !e2('e2Radio')) return;
  if (race.sc && !race.e2._scR) { race.e2._scR = 1; race.cars.filter(c => c.player && !c.out && !c.finished && race.laps - c.laps > 4 && !c.pitReq).forEach(c => radio(race, c, 'Safety Car! Box this lap for a cheap stop?', [['Box', 'box'], ['Stay out', 'stay']])); }
  if (!race.sc) race.e2._scR = 0;
});

// ---------- qualifying: traffic and tows ----------
function e2QualiStep(S) {
  if (!e2('e2Quali') || !S || !S.cars || S.h2h) return;
  const onSlow = S.cars.filter(c => c.phase === 'out' || c.phase === 'in').length;
  S.cars.forEach(c => (c.runs || []).forEach(r => {
    if (r.e2 || r.done || r.aborted || r.crash || S.t < r.start + r.OL || S.t > r.start + r.OL + 2) return; r.e2 = 1;
    const tr = Math.min(0.22, 0.015 + onSlow * 0.01), tow = 0.12 * ((S.track && S.track.pw) || 0.5);
    const x = Math.random();
    if (x < tr) { const d = rnd(0.15, 0.7); r.fly += d; if (c.player || c.fav) S.msg(`🚧 ${c.d.code} caught in traffic on his flying lap (+${d.toFixed(2)}s)`, false); }
    else if (x < tr + tow) { const d = rnd(0.06, 0.22); r.fly -= d; if (c.player || c.fav) S.msg(`💨 ${c.d.code} picks up a tow on the straight (−${d.toFixed(2)}s)`, false); }
  }));
}
QualiLive.prototype.step = (function (prev) { return function () { const r = prev.apply(this, arguments); try { e2QualiStep(this); } catch (e) { } return r; }; })(QualiLive.prototype.step);
if (_q16_QualiLive !== QualiLive) _q16_QualiLive.prototype.step = (function (prev) { return function () { const r = prev.apply(this, arguments); try { e2QualiStep(this); } catch (e) { } return r; }; })(_q16_QualiLive.prototype.step);

// ---------- components: gearbox ageing ----------
function e2GbLife(G0) { const y = G0.year; return y >= 2014 ? 6 : y >= 2008 ? 4 : 99; }
function e2Gb(G0, id) { const S = G0.e2gb || (G0.e2gb = {}); if (!S[id] || S[id].y !== G0.year) S[id] = { y: G0.year, n: 0, fail: 0 }; return S[id]; }
puPreRace = (function (prev) { return function (G0, WK0) {
  try {
    if (e2('e2Comp') && WK0 && WK0.grid && !WK0.e2gb && !(G0.cr && G0.cr.comp)) {
      WK0.e2gb = 1; const life = e2GbLife(G0), rule = G0.year >= 2008 && G0.year <= 2021;
      WK0.grid.slice().forEach(e => { const g = e2Gb(G0, e.d.id);
        if (g.fail || g.n >= life) { const early = g.fail && g.n < life; g.n = 0; g.fail = 0; if (early && rule) applyGridPenalty(e, 5, 'gearbox change'); else if (e.t.id === G0.player) news(G0, `⚙️ New gearbox for ${e.d.name}.`); } });
    }
  } catch (e) { console.error(e); }
  return prev.apply(this, arguments);
}; })(puPreRace);

// ---------- after the race: form, gearbox mileage ----------
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (race && race.result && race.e2) {
      if (e2('e2Comp')) race.result.forEach(r => { const g = e2Gb(G0, r.id); g.n++; if (r.out && /gear/i.test(String(r.out))) g.fail = 1; });
      if (e2('e2Driver')) {
        const F = G0.e2form || (G0.e2form = {});
        race.result.forEach(r => {
          let f = (F[r.id] || 0) * 0.85; const m = race.result.find(x => x !== r && x.team === r.team);
          if (m) f += r.pos < m.pos ? 0.12 : -0.08;
          if (!r.out && r.pos <= 3) f += 0.08; if (r.out && /crash|collision|accident|spun/i.test(String(r.out))) f -= 0.12;
          f = clamp(f, -1, 1); const d = G0.drivers[r.id];
          if (d && d.team === G0.player && Math.abs(f) >= 0.5 && Math.abs(F[r.id] || 0) < 0.5) news(G0, f > 0 ? `🔥 ${d.name} is on a hot streak — form is lifting his pace.` : `📉 ${d.name} is in a slump — his confidence is costing lap time.`);
          F[r.id] = +f.toFixed(3);
        });
      }
    }
  } catch (e) { console.error(e); }
  return out;
}; })(applyRaceResult);

// ---------- era calibration: keep total retirements on the real-world per-era numbers (hx.js) ----------
// measured: simulated DNFs per start with these systems on vs off, per 5-year era (see the calibration notes)
// real retirements per start by era (F1 history in hist.js: retirements ÷ starts), split into accidents and mechanical
// failures by the real share of each; the multipliers bring the simulation (with these systems on) onto those numbers
const E2_ERA = {
  c: { 1950: 0.81, 1955: 2.1, 1960: 1.36, 1965: 1.22, 1970: 0.8, 1975: 0.83, 1980: 0.72, 1985: 1.07, 1990: 0.85, 1995: 0.6, 2000: 0.54, 2005: 0.71, 2010: 0.7, 2015: 0.55, 2020: 0.8, 2025: 0.8 },
  m: { 1950: 3.8, 1955: 3.75, 1960: 3.7, 1965: 3.3, 1970: 3.8, 1975: 2.3, 1980: 3.3, 1985: 2.7, 1990: 3.2, 1995: 2.95, 2000: 1.86, 2005: 1.43, 2010: 0.69, 2015: 0.48, 2020: 0.6, 2025: 0.5 }
};
// how much faster a following car must be to pass, by era (dirty air vs slipstream, overtaking aids)
const E2_NEED = { 1950: 0.35, 1955: 0.3, 1960: 0.4, 1965: 0.4, 1970: 0.8, 1975: 0.5, 1980: 0.6, 1985: 1.0, 1990: 1.6, 1995: 2.2, 2000: 2.6, 2005: 2.8, 2010: 1.6, 2015: 1.9, 2020: 1.3, 2025: 1.5 };
// how readily a possible pass is completed, per 5-year era. Both tables were calibrated so that overtakes per race (racing laps,
// lap 1 excluded) follow the real eras: ~20–25 in the slipstream years, ~30 in the late 70s/80s, ~15 in the 90s, ~10–12 in the
// refuelling years, ~40 in the early DRS years, ~25 for 2017–21 and ~30–35 since the 2022 ground-effect cars.
const E2_PK = { 1950: 0.6, 1955: 1.0, 1960: 0.2, 1965: 0.1, 1970: 0.035, 1975: 0.02, 1980: 0.022, 1985: 0.015, 1990: 0.014, 1995: 0.015, 2000: 0.024, 2005: 0.026, 2010: 0.01, 2015: 0.01, 2020: 0.01, 2025: 0.01 }; // re-tuned with the 3.0 track model
const e2Era5 = (T, y) => { let e = Math.floor((y || 2026) / 5) * 5; while (T[e] == null && e > 1950) e -= 5; return T[e] != null ? T[e] : 1; };
function e2EraNeed(y) { return e2Era5(E2_NEED, y); }
const e2Pk = y => e2Era5(E2_PK, y);
function e2EraMul(k, y) { const T = E2_ERA[k]; let e = Math.floor((y || 2026) / 5) * 5; while (T[e] == null && e > 1950) e -= 5; return T[e] || 1; }


// ---------- stewards' decision papers for the new offences ----------
function e2DecTxt(e) {
  const d = e.kind === 'DT' ? `Drive-through penalty${fiaConvTxt(e)}.` : e.kind === 'SG' ? `Ten second stop-and-go penalty${fiaConvTxt(e)}.` : e.kind === 'REP' ? 'Reprimand (Driving).' : e.sec ? `${e.sec} second time penalty.` : 'No further action.';
  return d + (e.ppTot != null && (e.sec || e.kind) ? `<br>${fiaPPTxt(e)}` : '');
}
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r;
  const pen = !!(e.sec || (e.kind && e.kind !== 'REP'));
  if (e.what === 'FALSE START') return { fact: 'False start: the car moved before the start signal was given.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B5.11.1 of the FIA F1 Regulations.`, dec: e2DecTxt(e),
    why: pen ? `The transponder showed that Car ${x.no} moved from its grid position after the third red light came on and before the start signal. The Stewards impose the standard penalty for a false start.` : `The Stewards reviewed the transponder data and video and found that the movement of Car ${x.no} was within the tolerance. No further action.` };
  if (e.what === 'LEAVING THE TRACK') return { fact: `Leaving the track and gaining a lasting advantage${e.turn ? ` at Turn ${e.turn}` : ''}.`, inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8.6 of the FIA F1 Regulations.`, dec: e2DecTxt(e),
    why: pen ? `Car ${x.no} overtook another car off the track and did not give the position back. The Stewards determined that a lasting advantage was gained and impose the standard penalty.` : `Car ${x.no} left the track but the Stewards determined that no lasting advantage was gained. No further action.` };
  if (e.what === 'YELLOW FLAGS') return { fact: `Failing to slow sufficiently under double waved yellow flags${e.turn ? ` at Turn ${e.turn}` : ''}.`, inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8.4b of the FIA F1 Regulations.`, dec: e2DecTxt(e),
    why: pen ? `Telemetry showed that Car ${x.no} did not reduce speed significantly in the double waved yellow flag marshalling sector.` : `Telemetry showed a clear reduction in speed by Car ${x.no} in the double waved yellow flag marshalling sector. No further action.` };
  return null;
}; })(fiaPaper);

// ----------------------------------------------------------------- [section: eng3.js]
// ===================== RACE ENGINE 2.1 =====================
// Second batch of deeper racing systems on top of eng2.js. Each one has its own switch in HQ ▸ Menu ▸ Simulation settings
// ▸ "Race engine 2.1". Rules from the FIA rulebook are listed in FIA_APPLIED (📖 Regulations badges) and quoted in the
// stewards' documents.
//  · Temperature: track temperature moves through the race (clouds, sun, dusk at night races) and feeds tyre wear,
//    graining and warm-up; the Heat Hazard (B1.5.10) brings the driver cooling system.
//  · Altitude & wind: thin air cuts downforce, tow and cooling; wind on the main straight changes the DRS effect and
//    braking into Turn 1; strong gusts cause mistakes.
//  · Debris: contact leaves debris; cars driving over it can puncture until marshals clear it (B1.5.2), sometimes
//    under a VSC (B5.12).
//  · Brakes & cooling: brake and engine temperatures climb in traffic and at heavy-braking / high-altitude circuits;
//    hot cars must lift; overheated ones fail.
//  · Partial failures: many mechanical problems now slow a car instead of stopping it; some get fixed at a stop,
//    some still end the race in the pits (B1.5.2: no stopping on track without reason).
//  · Pit crews: every team has a crew rating and gets quicker through the season; slow stops, wheel-nut problems,
//    and a car released with a loose wheel (B1.6.2b: stop-and-go).
//  · Pit lane offences: crossing the pit-exit line (B1.8.6) and leaving on a red pit-exit light (B1.6.3e).
//  · Tyre sets: practice runs use sets from the weekend allocation; sets are returned after FP1 and FP2, one soft
//    is kept for Q3 and two race sets for Sunday (B6.2.4, B6.3.4, B6.3.8).
//  · Driver traits: street specialist, starter, defender, overtaker, tyre-saver/killer, qualifying hero, racer.
//  · Fatigue: heat, g-force and race length wear drivers down late on (less with the Heat Hazard cooling system).
//  · Rivalries: drivers who collide or fight repeatedly race each other harder; teammates can feud and refuse orders.
//  · Race management: drivers in clear air manage the gap and tyres; leaders push when threatened; a free stop for
//    the fastest-lap point when the rules give one.
//  · Qualifying timing: run early, standard or late; the track keeps improving, but late runners risk traffic,
//    red flags (B4.3.1) and a late shower.
//  · Final-run nerves: under pressure, the last run can bring a mistake or an abandoned lap.
//  · Forecast quality: the forecast you see is your team's radar, as accurate as your Chief Race Engineer.
//  · Live predictions: a "Predictions" tab on the race timing tower — projected finish, win and podium chances.

Object.assign(SIM_DEF, { e3Temp: true, e3Wind: true, e3Debris: true, e3Brakes: true, e3Fail: true, e3Crew: true, e3PitOff: true, e3Sets: true, e3Traits: true, e3Fatigue: true, e3Rival: true, e3Manage: true, e3QTime: true, e3Nerves: true, e3Fcst: true, e3Pred: true });
SIM_UI.push(['Race engine 2.1', [
  ['e3Temp', 'Track temperature through the race', 'bool'], ['e3Wind', 'Altitude and wind', 'bool'], ['e3Debris', 'Debris and punctures', 'bool'],
  ['e3Brakes', 'Brake and engine temperatures', 'bool'], ['e3Fail', 'Partial failures (limping on)', 'bool'], ['e3Crew', 'Pit crew skill and botched stops', 'bool'],
  ['e3PitOff', 'Pit lane offences', 'bool'], ['e3Sets', 'Tyre sets through the weekend', 'bool'], ['e3Traits', 'Driver traits', 'bool'],
  ['e3Fatigue', 'Driver fatigue', 'bool'], ['e3Rival', 'Rivalries', 'bool'], ['e3Manage', 'Race management (gap, tyres, fastest-lap stop)', 'bool'],
  ['e3QTime', 'Qualifying run timing', 'bool'], ['e3Nerves', 'Final-run nerves', 'bool'], ['e3Fcst', 'Forecast accuracy depends on your engineer', 'bool'],
  ['e3Pred', 'Live race predictions', 'bool']]]);
const e3 = k => !!simC(k);
const e3Seed = s => { let h = 0; String(s).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return h; };
const e3R = s => (e3Seed(s) % 10000) / 10000; // stable 0..1 from a string

Object.assign(FIA_APPLIED, {
  'B1.5.2': 'Marshals clear stopped cars and debris; a driver with a failing car brings it back to the pits rather than stopping on track without a reason.',
  'B1.6.2': 'A car released from its pit stop position in an unsafe condition (a loose wheel) gets a stop-and-go penalty.',
  'B1.6.3e': 'Cars may only leave the pit lane when the pit-exit light is green; leaving on red is investigated.',
  'B6.2.4': 'Each driver has a set allocation of tyres for the weekend; practice, qualifying and the race all draw from it.',
  'B6.3.8': 'Two sets are returned after FP1 and two after FP2; one set of softs is kept for Q3 and two race sets are kept for the race.',
  'B4.3.1': 'A qualifying period stopped by a red flag is extended so the time on track is kept — but laps in progress are lost, which hurts late runners.'
});

// ---------------- circuit data ----------------
const E3_ALT = { mex: 2240, kya: 1530, bra: 785, cle: 800, aut: 680, jar: 610, dij: 480, spa2: 400, bel: 400, rei: 300, zan2: 0, ost: 690, mos: 250, hun: 260, mag: 230, ain: 300, ain2: 300, jac: 0, nur: 620, hoc: 110, ade: 20 };
const E3_STREET = new Set(['mon', 'sgp', 'aze', 'sau', 'lvg', 'det', 'phx', 'dal', 'lbc', 'ade', 'val', 'mia', 'mad', 'cae', 'bai', 'riv', 'mns', 'por', 'boa', 'ped']);
const E3_NIGHT = new Set(['sgp', 'bhr', 'sau', 'qat', 'lvg', 'abu']);
const E3_BRAKE = { can: 0.9, mex: 0.85, ita: 0.8, bhr: 0.8, sgp: 0.85, aze: 0.8, mon: 0.7, abu: 0.7, aus: 0.65, aut: 0.7, mia: 0.7, lvg: 0.7, sau: 0.6, bra: 0.6, gbr: 0.45, jpn: 0.45, hun: 0.55, bel: 0.55 };
const e3Alt = t => E3_ALT[t.id] || 0;
const e3Brk = t => E3_BRAKE[t.id] != null ? E3_BRAKE[t.id] : clamp(0.4 + (t.pw || 0.5) * 0.4, 0.4, 0.75);
const e3Rho = t => Math.exp(-e3Alt(t) / 8500); // air density vs sea level

// ---------------- driver traits ----------------
const E3_TRAITS = {
  street: ['🏙️', 'Street specialist', 'Faster on street circuits'], starter: ['🚦', 'Great starter', 'Better launches'],
  defender: ['🛡️', 'Defender', 'Hard to pass'], overtaker: ['⚔️', 'Overtaker', 'Passes more easily'],
  saver: ['🌿', 'Tyre whisperer', 'Uses less tyre'], killer: ['🔥', 'Tyre killer', 'Quick over one lap, hard on tyres'],
  qhero: ['⏱️', 'Qualifying hero', 'Finds time on the final run, keeps calm'], racer: ['🏁', 'Racer', 'Gets faster as the race goes on'],
  fit: ['💪', 'Iron man', 'Barely tires'], nervy: ['😬', 'Nervous', 'Mistakes under pressure']
};
function e3Traits(d) {
  if (!d || !d.id) return [];
  const G0 = G, S = G0 ? (G0.e3tr || (G0.e3tr = {})) : {};
  if (S[d.id]) return S[d.id];
  const r = k => e3R(d.id + ':' + k), out = [];
  const sc = { street: r(1) + (d.craft - 80) / 40, starter: r(2) + (d.cons - 80) / 40, defender: r(3) + (d.craft - 80) / 50, overtaker: r(4) + (d.craft - 82) / 30,
    saver: r(5) + (d.tyre - 80) / 25, killer: r(6) + (75 - d.tyre) / 25, qhero: r(7) + (d.pace - 85) / 25, racer: r(8) + (d.cons - 82) / 35, fit: r(9), nervy: r(10) + (75 - d.cons) / 20 };
  Object.keys(sc).sort((a, b) => sc[b] - sc[a]).forEach(k => { if (out.length < 2 && sc[k] > 0.66 && !(k === 'saver' && out.includes('killer')) && !(k === 'killer' && out.includes('saver'))) out.push(k); });
  return S[d.id] = out;
}
const e3Has = (d, k) => e3('e3Traits') && e3Traits(d).includes(k);

// ---------------- pit crews ----------------
function e3Crew(G0, t) {
  const S = G0.e3crew || (G0.e3crew = {});
  if (!S[t.id] || S[t.id].y !== G0.year) {
    const q = (() => { try { return carScore(G0, t, null); } catch (e) { return 80; } })();
    S[t.id] = { y: G0.year, r: clamp(55 + (q - 75) * 0.8 + (e3R(t.id + G0.year) - 0.5) * 30, 35, 98), n: 0 };
  }
  return S[t.id];
}
function e3EraSvc(y, race) { return race && race.refuel ? 0 : y < 1980 ? 14 : y < 1994 ? 5 : y < 2010 ? 1.2 : 0; }

// ---------------- race set-up ----------------
hxChain('raceInit', race => {
  const env = (() => { try { return dkEnv(race.wet || 0, 0); } catch (e) { return { air: 22, track: 34, wind: 8, dir: 0 }; } })();
  const hz = WK && WK.fiaHeat;
  race.e3 = { tT: env.track, tgt: env.track, air: env.air, wind: env.wind, dir: env.dir, head: e3R(race.track.id + 'str') * 360, debris: null, fcN: 0, pred: null, predT: -99, heat: !!hz };
  if (race.e2) { race.e2.trackT = race.e3.tT; race.e2.airT = race.e3.air; }
  if (WK && race.G === G) e3ReturnFP();
  race.cars.forEach(c => { c.e3 = { brk: 0.4, eng: 0.4, fat: 0, issue: null, manage: false, rd: {}, flS: false }; });
  if (e3('e3Wind') && (race.e3.wind > 14 || e3Alt(race.track) > 600)) race.msg(`🌬️ ${e3Alt(race.track) > 600 ? `${e3Alt(race.track)} m above sea level — thin air: less downforce and cooling. ` : ''}Wind ${Math.round(race.e3.wind)} km/h, ${e3Head(race) > 3 ? 'a headwind' : e3Head(race) < -3 ? 'a tailwind' : 'a crosswind'} on the main straight`, false);
});
const e3Head = race => race.e3 ? race.e3.wind * Math.cos((race.e3.dir - race.e3.head) * Math.PI / 180) : 0; // + headwind on the main straight
// the live weather panels show the same temperatures and wind the race uses
dkEnv = (function (prev) { return function (wet, prog, tr, rd) {
  const e = prev.apply(this, arguments);
  try { if (tr == null && rd == null && RACE && RACE.e3 && dkStage && dkStage() === 'race') { e.track = RACE.e3.tT; e.wind = RACE.e3.wind; e.dir = RACE.e3.dir; } } catch (x) { }
  return e;
}; })(dkEnv);

// ---------------- lap time ----------------
hxVal('lapDelta', 0, (a, race, c) => {
  const E = race.e3, C = c.e3; if (!E || !C) return a;
  if (e3('e3Temp') && !e5Heat()) a += Math.max(0, E.tT - 38) * 0.015;
  if (e3('e3Wind')) a += Math.abs(e3Head(race)) * 0.004;
  if (e3('e3Brakes')) { if (C.brk > 0.85) a += 0.35; if (C.eng > 0.85) a += 0.3; }
  if (C.issue) a += C.issue.d;
  if (e3('e3Fatigue')) a += Math.max(0, C.fat - 0.4) * 0.8;
  if (e3('e3Manage') && C.manage) a += 0.28;
  if (e3('e3Traits')) {
    if (e3Has(c.d, 'street') && E3_STREET.has(race.track.id)) a -= 0.15;
    if (e3Has(c.d, 'racer')) a -= 0.15 * clamp(c.laps / race.laps * 2 - 0.6, 0, 1);
  }
  return a;
});
// qualifying pace traits (base lap model is shared by every session)
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && o.quali && c && c.d && e3('e3Traits')) { if (e3Has(c.d, 'qhero')) lt -= 0.12; if (e3Has(c.d, 'killer')) lt -= 0.06; if (e3Has(c.d, 'street') && E3_STREET.has(track.id)) lt -= 0.12; } } catch (e) { }
  return lt;
}; })(lapTimeFor);
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments); if (!c.e3) return r;
  if (e3('e3Traits')) { if (e3Has(c.d, 'saver')) r *= 0.9; if (e3Has(c.d, 'killer')) r *= 1.12; }
  if (e3('e3Manage') && c.e3.manage) r *= 0.85;
  if (e3('e3Temp') && !e5Heat() && this.e3 && this.e3.tT < 25 && 'SMH'.includes(c.tyre)) r *= 0.93;
  return r;
}; })(Race.prototype.wearRate);

// ---------------- speed / passing / risk ----------------
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0 || !race.e3 || !c.e3) return m;
  if (e3('e3Traits') && e3Has(c.d, 'starter') && race.leaderLap === 0 && c.dist < 260) m *= 1.02;
  return m;
});
hxMul('passMul', (m, race, c, ahead) => {
  if (m === Infinity || m === 0 || !race.e3) return m;
  if (e3('e3Traits')) { if (e3Has(ahead.d, 'defender')) m *= 0.7; if (e3Has(c.d, 'overtaker')) m *= 1.35; }
  if (e3('e3Wind')) { const h = e3Head(race); m *= clamp(1 + h / 60, 0.75, 1.4); m *= 1 + (1 - e3Rho(race.track)) * 0.8; }
  if (e3('e3Rival')) { const h = e3RivH(race.G, c.d.id, ahead.d.id); if (h) m *= 1 + h * 0.25; }
  return m;
});
hxVal('crashMul', 1, (m, race, c) => {
  const C = c.e3; if (!C || !race.e3) return m;
  if (e3('e3Fatigue')) m *= 1 + Math.max(0, C.fat - 0.3) * 1.2;
  if (e3('e3Wind') && race.e3.wind > 25) m *= 1 + (race.e3.wind - 25) * 0.02;
  if (e3('e3Brakes') && C.brk > 0.95) m *= 1.4;
  if (C.issue && C.issue.k === 'hyd') m *= 1.6;
  if (e3('e3Traits') && e3Has(c.d, 'nervy') && c.e2 && c.e2.def) m *= 1.3;
  if (race.G.year >= 2000) m *= race.G.year >= 2010 ? 0.65 : 0.8; // keeps the era retirement calibration with these extra risks on
  if (e3('e3Rival') && race._ord) { const i = race._ord.indexOf(c), a = race._ord[i - 1], b = race._ord[i + 1]; const h = Math.max(a ? e3RivH(race.G, c.d.id, a.d.id) : 0, b ? e3RivH(race.G, c.d.id, b.d.id) : 0); if (h) m *= 1 + h * 0.5; }
  return m;
});
hxVal('relMul', 1, (m, race, c) => {
  const C = c.e3; if (!C || !race.e3) return m;
  if (e3('e3Brakes') && C.eng > 0.95) m *= 2.2;
  if (e3('e3Wind')) m *= 1 + (1 - e3Rho(race.track)) * 0.6; // engines and cooling work harder in thin air
  if (race.G.year >= 2000) m *= 0.8; // keeps the era retirement calibration with these extra failure sources
  if (e3('e3Fail')) m *= 1.05; // a share of failures now limp on instead (keeps the era's retirement totals)
  return m;
});

// ---------------- rivalries ----------------
const e3PK = (a, b) => a < b ? a + '|' + b : b + '|' + a;
function e3RivH(G0, a, b) { if (!G0 || !G0.e3riv) return 0; const r = G0.e3riv[e3PK(a, b)]; return r ? clamp(r.h, 0, 1) : 0; }
function e3RivAdd(G0, a, b, x, why) {
  if (!e3('e3Rival') || !G0) return; const S = G0.e3riv || (G0.e3riv = {}), k = e3PK(a, b);
  const r = S[k] || (S[k] = { h: 0, n: 0, y: G0.year }); const was = r.h; r.h = clamp(r.h + x, 0, 1); r.n++;
  if (was < 0.5 && r.h >= 0.5) { const A = G0.drivers[a], B = G0.drivers[b]; if (A && B) news(G0, `⚡ Rivalry: ${A.name} and ${B.name} — ${why}. Expect them to race each other hard.`); }
}
simCollision = (function (prev) { return function (race, c, a) {
  const r = prev.apply(this, arguments);
  try {
    if (r !== false && race.e3 && (c.dmg || a.dmg || c.out || a.out)) {
      e3RivAdd(race.G, c.d.id, a.d.id, c.t.id === a.t.id ? 0.6 : 0.3, c.t.id === a.t.id ? 'the teammates collided' : 'they collided again');
      if (e3('e3Debris') && !race.sc && !race.red) { const f = Math.random(); race.e3.debris = { f, until: race.t + rnd(60, 160), turn: e2Turn(race, f) }; race.msg(`🚦[YEL] DEBRIS ON TRACK AT TURN ${race.e3.debris.turn}`, false); if (race.rules.vsc && !race.vsc && Math.random() < 0.3) race.startVSC(); }
    }
  } catch (e) { }
  return r;
}; })(simCollision);

// ---------------- every lap ----------------
hxChain('onLap', (race, c, n) => {
  const E = race.e3, C = c.e3; if (!E || !C || c.out || c.finished) return;
  const ord = raceOrd(race), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
  const gap = (x, y) => (x.dist - y.dist) / (race.L / Math.max(1, y.curLT)), gA = a ? gap(a, c) : 99, gB = b ? gap(c, b) : 99;
  // weather: the leader's lap moves the clock for everyone
  if (i === 0) {
    if (e3('e3Temp')) {
      if (Math.random() < 0.12) E.tgt = clamp(E.tgt + rnd(-6, 4), E.air + 2, E.air + 22);
      if (E3_NIGHT.has(race.track.id)) E.tgt -= 0.12;
      E.tgt -= race.wet * 1.5; const was = E.tT; E.tT += (E.tgt - E.tT) * 0.15;
      if (race.e2) race.e2.trackT = E.tT;
      if (Math.abs(E.tT - (E.tAnn || was)) > 5) { E.tAnn = E.tT; race.msg(`🌡️ Track temperature ${E.tT > was ? 'up' : 'down'} to ${Math.round(E.tT)}°C${E.tT < was ? (E3_NIGHT.has(race.track.id) ? ' as night falls' : ' as cloud rolls in') : ' as the sun comes out'}`, false); }
    }
    if (e3('e3Wind')) { E.wind = clamp(E.wind + gauss() * 1.2, 0, 45); E.dir = (E.dir + gauss() * 6 + 360) % 360; }
  }
  // brakes and engine temperature
  if (e3('e3Brakes')) {
    const traffic = gA < 1.0 && !race.sc && !race.vsc, thin = 1 + (1 - e3Rho(race.track)) * 1.5, hot = (E.air - 22) / 40 + (E.heat ? 0.05 : 0);
    const cool = race.sc || race.vsc ? -0.12 : C.manage || c.mode === 'save' ? -0.06 : 0;
    C.brk = clamp(C.brk + ((traffic ? 0.05 : -0.04) + (e3Brk(race.track) - 0.6) * 0.06) * thin + cool + gauss() * 0.01, 0.2, 1.1);
    C.eng = clamp(C.eng + ((traffic ? 0.045 : -0.04) + hot * 0.05 + (c.mode === 'push' ? 0.02 : 0)) * thin + cool + gauss() * 0.01, 0.2, 1.1);
    if ((C.brk > 0.85 || C.eng > 0.85) && !C.rd.hot) { C.rd.hot = 1; if (c.player) radio(race, c, C.brk > 0.85 ? 'Brake temperatures are too high. Lift and coast, or get out of the dirty air.' : 'Engine temps are critical — we need clean air.', [['Drop back and cool', 'e3cool'], ['Keep attacking', 'e3atk']]); else if (c.fav) race.msg(`🔥 ${c.d.code}: ${C.brk > 0.85 ? 'brakes' : 'engine'} overheating — has to lift`, false); }
    if (C.brk < 0.7 && C.eng < 0.7) C.rd.hot = 0;
    if (C.brk > 1.0 && Math.random() < 0.05) { race.msg(`💥 ${c.d.code}: brake failure!`, true); race.retire(c, 'Brakes', 'auto'); return; }
    if (c.auto && (C.brk > 0.9 || C.eng > 0.9)) C.cool = n + 2;
  }
  // fatigue
  if (e3('e3Fatigue')) {
    const heat = Math.max(0, E.air - 26) / 14 * (E.heat ? 0.7 : 1), g = (race.track.df || 0.5), age = Math.max(0, (c.d.age || 28) - 32) / 20;
    C.fat = clamp(C.fat + (0.25 + heat + g * 0.4 + age) / race.laps * (e3Has(c.d, 'fit') ? 0.5 : 1) * (1.2 - (c.d.cons || 80) / 250) * 0.9, 0, 1.2);
    if (C.fat > 0.7 && !C.rd.fat && (c.player || c.fav)) { C.rd.fat = 1; race.msg(`🥵 ${c.d.code} is struggling physically — lap times dropping`, false); if (c.player) radio(race, c, 'I\'m cooked, the heat is brutal in here.'); }
  }
  // partial failures getting worse or fixed
  if (C.issue) {
    if (Math.random() < C.issue.fail / Math.max(6, race.laps - n)) { const w = C.issue.why; C.issue = null; race.msg(`🔧 ${c.d.code} retires in the pits (${w})`, c.player || c.fav); race.retire(c, w + ' (retired in the pits)', null); return; }
  }
  // race management
  if (e3('e3Manage') && c.auto && !c.player) {
    const left = race.laps - n;
    C.manage = !fmtByLaps(race) && !race.sc && gA > 3 && gB > 3.5 && left > 3 && c.wear < 0.8 && !(C.cool && n <= C.cool);
    if (gB < 1.5 && b && b.curLT < c.curLT && left < 15) C.manage = false;
    // free stop for the fastest-lap point
    const fl = race.G.rules && race.G.rules.fl, pl = (race.track.pit || 21) + 3;
    if (fl && left === 2 && !race.short && !C.flS && i < 10 && gB > pl + 1 && !race.sc && race.slick && 'SMH'.includes(c.tyre) && e50FlStop(race, c, gB, pl)) { C.flS = true; c.pitReq = 'S'; race.msg(`⏱️ ${c.d.code} pits for softs — going for the fastest lap`, c.player || c.fav || i < 3); }
  }
  if (C.cool && n <= C.cool) C.manage = true;
  // close fights feed rivalries
  if (e3('e3Rival') && a && gA < 0.6 && c.e2 && c.e2.atkN >= 4 && c.e2.atkN % 4 === 0) e3RivAdd(race.G, c.d.id, a.d.id, 0.05, 'they keep fighting on track');
});

// ---------------- every step: debris punctures, predictions ----------------
hxChain('onStep', (race, dt) => {
  const E = race.e3; if (!E) return;
  if (E.debris && (race.t > E.debris.until || race.sc)) { race.msg(`🚦[GRN] DEBRIS CLEARED AT TURN ${E.debris.turn}`, false); E.debris = null; }
  if (E.debris && e3('e3Debris') && !race.vsc) for (const c of race.cars) {
    if (c.out || c.finished || c.pitT > 0) continue; const L = race.L, p = (((c.dist % L) + L) % L) / L, d = Math.abs(p - E.debris.f);
    if (Math.min(d, 1 - d) < 0.004 && c._e3db !== c.laps) { c._e3db = c.laps; if (Math.random() < 0.012) { c.spin = Math.max(c.spin || 0, rnd(10, 16)); c.pitReq = c.pitReq || race.slick(c, race.laps - c.laps) || c.tyre; race.msg(`💥 ${c.d.code}: puncture from the debris at Turn ${E.debris.turn}`, true); } }
  }
  if (e3('e3Pred') && race.t - E.predT > 4 && race.started && race.leaderLap >= 1 && DK.tab === 'pred' && RACE === race) { E.predT = race.t; try { E.pred = e3Predict(race); } catch (e) { } } // only while the tab is on screen (speed budget)
});

// ---------------- partial failures ----------------
const E3_ISSUES = [
  [/engine|power|turbo|ignition|injection|throttle|compressor|fuel (pressure|system|pump)|magneto|distributor/i, 'pwr', 'power loss', [0.6, 1.6], 0.45, 0.25],
  [/gearbox|transmission|clutch|differential|drivetrain/i, 'gear', 'stuck in gear', [0.9, 2.0], 0.4, 0],
  [/hydraulic|steering|brake bias|brakes/i, 'hyd', 'hydraulics', [0.7, 1.4], 0.5, 0],
  [/overheat|radiator|water|coolant|oil/i, 'heat', 'overheating', [0.4, 1.0], 0.55, 0.2],
  [/electric|electronics|battery|alternator/i, 'ers', 'electrical', [0.5, 1.2], 0.35, 0.45],
  [/suspension|wheel bearing|halfshaft|axle|driveshaft|chassis|undertray|wing|vibration/i, 'body', 'damage', [0.4, 1.2], 0.4, 0.35]
];
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  const w = String(why || '');
  if (e3('e3Fail') && this.e3 && c.e3 && !c.e3.issue && !c.out && !this.red && !this.chequered && this.laps - c.laps > 2 && !/crash|collision|accident|spun|spin|contact|Eliminated|retired in the pits|disqualif|puncture|tyre|loose wheel|wheel nut|out of fuel/i.test(w) && Math.random() < 0.35) {
    const M = E3_ISSUES.find(x => x[0].test(w));
    if (M) {
      const [, k, nm, [lo, hi], fail, fix] = M, kind = k === 'ers' && this.G.year >= 2014 ? 'MGU-K' : nm;
      c.e3.issue = { k, why: w, d: rnd(lo, hi), fail, fix, nm: kind };
      this.msg(`⚠️ ${c.d.code}: ${kind} problem — losing ${c.e3.issue.d.toFixed(1)}s a lap but still running`, true);
      if (c.player) radio(this, c, `I've got a ${kind} issue, car feels terrible.`, fix ? [['Box — try to fix it', 'e3fix'], ['Stay out and nurse it', 'stay']] : null);
      return;
    }
  }
  return prev.apply(this, arguments);
}; })(Race.prototype.retire);

// ---------------- pit stops: crews, fixes, offences ----------------
{ const prev = XPH.pitService; XPH.pitService = function (race, c) {
  let s = prev ? prev.apply(this, arguments) : undefined;
  if (!race.e3 || !c.e3) return s;
  if (e3('e3Crew')) {
    const cr = e3Crew(race.G, c.t), prac = Math.min(0.25, cr.n * 0.006); cr.n++;
    if (s == null) s = clamp(3.25 - (cr.r - 50) * 0.026 - prac + gauss() * 0.22, 1.85, 4.5); else s -= prac;
    s += e3EraSvc(race.G.year, race);
    const bad = Math.random();
    const e55c = e55on('e55Pit');
    if (!e55c && bad < 0.012 * (1.6 - cr.r / 100)) { const x = rnd(4, 14); s += x; race.msg(`🐢 ${c.d.code}: problem with the ${pick(['front-left', 'front-right', 'rear-left', 'rear-right'])} wheel nut — ${x.toFixed(1)}s lost`, true); }
    else if (bad >= (e55c ? 0.012 : 0) * (1.6 - cr.r / 100) && bad < 0.014 * (1.6 - cr.r / 100) && race.e2 && race.e2.std) c.e3.loose = true; // released with a loose wheel
  }
  if (c.e3.issue && c.e3.issue.fix && (c.auto || c.e3.tryFix)) {
    s = (s == null ? 2.6 : s) + rnd(5, 18); c.e3.tryFix = false;
    if (Math.random() < c.e3.issue.fix * 2) { race.msg(`🔧 ${c.d.code}: the ${c.e3.issue.nm} problem is fixed in the pits`, true); c.e3.issue = null; }
    else race.msg(`🔧 ${c.d.code}: the crew couldn't fix the ${c.e3.issue.nm} problem`, c.player || c.fav);
  }
  if (c.e3.brk) { c.e3.brk = Math.max(0.3, c.e3.brk - 0.25); c.e3.eng = Math.max(0.3, c.e3.eng - 0.2); }
  return s;
}; }
hxChain('onPit', (race, c) => {
  if (!race.e3 || !c.e3) return;
  if (c.e3.loose) {
    c.e3.loose = false;
    race.msg(`🛞 ${c.d.code} released with a loose wheel! It comes off on the out-lap`, true);
    (race.p3inv = race.p3inv || []).push({ c, why: 'UNSAFE RELEASE (LOOSE WHEEL)', what: 'UNSAFE CONDITION', at: race.t + rnd(40, 100), stage: 0, t0: race.t, fixed: 10, kind: 'SG' });
    race.retire(c, 'Loose wheel', Math.random() < 0.5 ? 'vsc' : null); return;
  }
  if (!e3('e3PitOff') || !race.e2 || !race.e2.std || !race.p3inv) return;
  const x = Math.random();
  if (x < 0.004) race.p3inv.push({ c, why: 'CROSSING THE LINE AT THE PIT EXIT', what: 'PIT EXIT LINE', at: race.t + rnd(40, 120), stage: 0, t0: race.t, fixed: Math.random() < 0.85 ? 5 : 0 });
  else if (x < 0.005 && (race.red || race.sc)) race.p3inv.push({ c, why: 'LEAVING THE PIT LANE ON A RED LIGHT', what: 'PIT EXIT RED', at: race.t + rnd(40, 120), stage: 0, t0: race.t, fixed: 10 });
});

// ---------------- radio ----------------
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id); if (!r || !/^e3/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act; if (!c.e3) return;
  if (act === 'e3cool') { c.e3.cool = c.laps + 2; c.e3.manage = true; radio(race, c, 'Copy, backing off for a couple of laps.'); }
  if (act === 'e3atk') { if (c.e2) c.e2.hard = c.laps + 2; radio(race, c, 'Copy, staying on him.'); }
  if (act === 'e3fix') { c.e3.tryFix = true; c.pitReq = c.pitReq || race.slick(c, race.laps - c.laps) || c.tyre; radio(race, c, 'Boxing.'); }
}; })(radioAction);
// teammates who feud ignore team orders more often
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id);
  if (r && act === 'swap' && e3('e3Rival')) { const c = r.c, m = race.cars.find(x => x !== c && x.t.id === c.t.id); if (m && e3RivH(race.G, c.d.id, m.d.id) >= 0.5 && Math.random() < 0.5) { r.actions = null; r.answer = act; r.e3ref = true; radio(race, c, pick(['No way. I\'m not letting him by.', 'Forget it — not after what he did.'])); race.msg(`📻 ${c.d.code} refuses the team order — the feud with ${m.d.code} goes on`, true); return; } }
  return prev.apply(this, arguments);
}; })(radioAction);

// ---------------- stewards' papers for the new offences ----------------
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r;
  const pen = !!(e.sec || (e.kind && e.kind !== 'REP')), dec = e2DecTxt(e);
  if (e.what === 'PIT EXIT LINE') return { fact: 'Crossing the white line at the pit exit.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8.6 of the FIA F1 Regulations (the pit-exit lines define the track) and the Race Director's Event Notes.`, dec,
    why: pen ? `Car ${x.no} crossed the line separating the pit exit road from the track. The Stewards impose the standard penalty.` : `Car ${x.no} touched the line at the pit exit but did not cross it with all four wheels. No further action.` };
  if (e.what === 'PIT EXIT RED') return { fact: 'Leaving the pit lane while the pit-exit light was red.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.6.3e of the FIA F1 Regulations.`, dec,
    why: `Car ${x.no} passed the end of the pit lane while the light was red.` };
  if (e.what === 'UNSAFE CONDITION') return { fact: 'Car released from the pit stop position in an unsafe condition (loose wheel).', inf: 'Breach of Article B1.6.2b of the FIA F1 Regulations.', dec: 'Ten second stop-and-go penalty, converted to a time penalty as the car retired. The Competitor is fined €5,000.',
    why: `Car ${x.no} was released with a wheel not correctly fitted. The wheel came off on the out-lap.` };
  return null;
}; })(fiaPaper);

// ---------------- tyre sets: practice runs, returns, reservations ----------------
function e3SetsOk() { return e3('e3Sets') && WK && WK.sets; }
// keep one soft for Q3 and the two race sets: an AI driver won't use them early
function e3Reserve(did, comp, sess) {
  const s = setsLeft(did, comp); if (!s) return false;
  if (comp === 'S' && sess !== 'q3' && s.fresh <= 1) return true;
  if ((comp === 'M' || comp === 'H') && /^fp/.test(sess) && s.fresh <= 1) return true;
  return false;
}
FPLive.prototype.step = (function (prev) { return function (dt) {
  const r = prev.apply(this, arguments);
  try {
    if (!e3SetsOk() || e13on('e13Tyres') || !this.cars) return r; // with the 4.3 tyre rules the sets are booked after the session
    this.cars.forEach(c => (c.runs || []).forEach(run => {
      if (run.e3s || this.t < run.start) return; run.e3s = 1;
      let comp = run.ty || c.tyre || 'S'; if (!'SMH'.includes(comp)) return;
      // a driver uses about two sets a session: the first run and one other change of compound; other runs reuse them
      c.e3fp = c.e3fp || {}; if (c.e3fp[comp] || Object.keys(c.e3fp).length >= 2) return; c.e3fp[comp] = 1;
      if (e3Reserve(c.d.id, comp, 'fp' + (WK.session || 1)) && !c.player) { const alt = ['M', 'H', 'S'].find(k => k !== comp && setsLeft(c.d.id, k) && setsLeft(c.d.id, k).fresh > 1); if (alt) comp = alt; }
      const w = takeSet(c.d.id, comp, 'used'); returnSet(c.d.id, comp, Math.min(0.6, (w || 0) + rnd(0.12, 0.3)));
    }));
  } catch (e) { }
  return r;
}; })(FPLive.prototype.step);
// B6.3.8: two sets back after FP1 and two after FP2 (the most used ones; never a race-reserved set)
function e3Return(n) {
  if (!e3SetsOk()) return;
  Object.keys(WK.sets).forEach(did => {
    for (let k = 0; k < n; k++) {
      let best = null; ['S', 'M', 'H'].forEach(comp => { const arr = WK.sets[did][comp] || []; const fresh = arr.filter(w => w === 0).length;
        arr.forEach((w, i) => { if ((w > 0 || fresh > 2) && (comp === 'S' ? arr.length > 2 : arr.length > 1) && (!best || w > best.w)) best = { comp, i, w }; }); });
      if (best) WK.sets[did][best.comp].splice(best.i, 1);
    }
  });
}
// ---------------- qualifying: run timing, nerves, late showers, red-flag exposure ----------------
const E3_QT = { early: 'Early', std: 'Standard', late: 'Late' };
function e3ReturnFP() { // B6.3.8: the FP1 and FP2 returns, done once practice is over
  try { if (e3SetsOk() && !WK.e3ret && !WK.sprint) { WK.e3ret = 1; e3Return(4); } } catch (e) { }
}
function e3QSetup(S) {
  if (S.e3q || !S.cars || S.fp || S.lapMode || S.h2h) return; S.e3q = 1; e3ReturnFP();
  const plan = (WK && WK.qtime) || {};
  // a late shower: likelier at rainy circuits, and only sometimes in the forecast
  S.e3rain = e3('e3QTime') && S.wet < 0.1 && Math.random() < (S.track.rain || 0.1) * 0.25 ? { at: S.dur * rnd(0.72, 0.9), w: rnd(0.25, 0.6) } : null;
  if (!e3('e3QTime')) return;
  S.cars.forEach(c => {
    const p = plan[c.d.id] || (c.player ? 'std' : pick(['early', 'std', 'std', 'late', 'late']));
    c.e3qt = p; const last = c.runs[c.runs.length - 1]; if (!last || c.runs.length < 2) return;
    const old = last.start;
    if (p === 'late') last.start = Math.max(last.start, S.dur - last.OL - rnd(25, 45));
    if (p === 'early') last.start = Math.max(c.runs[c.runs.length - 2].start + last.OL * 3, last.start - S.dur * 0.15);
    last.fly -= (last.start - old) / S.dur * 0.35; // the track keeps rubbering in
  });
}
function e3QStep(S) {
  if (!S || !S.cars || S.fp || S.h2h) return;
  e3QSetup(S);
  if (S.e3rain && S.t >= S.e3rain.at && !S.e3rain.on) { S.e3rain.on = 1; S.msg('🌧️ Rain! A shower hits the circuit — the late runners are caught out', true); }
  const QS = curQS(), stage = QS && QS.stage, final = !S.cut || /Q3|Shootout/i.test(S.label || '') || stage === 3;
  const ord = S.order ? S.order() : S.cars, N = ord.length, cutPos = S.cut ? N - S.cut : null;
  S.cars.forEach(c => (c.runs || []).forEach((r, k) => {
    if (r.e3n || r.done || r.aborted || r.crash || S.t < r.start + r.OL || S.t > r.start + r.OL + 2) return; r.e3n = 1;
    if (S.e3rain && S.t >= S.e3rain.at) r.fly += S.e3rain.w * 8; // a wet track
    const lastRun = k === c.runs.length - 1 || r.start > S.dur * 0.75; if (!lastRun || !e3('e3Nerves')) return;
    const rank = ord.indexOf(c), pressure = (cutPos != null && Math.abs(rank - cutPos) <= 2) || (final && rank <= 3) || c.best == null;
    if (!pressure) return;
    let p = 0.07 * (1 + (100 - (c.d.cons || 80)) / 35) * (c.risk === 'all' ? 1.5 : c.risk === 'safe' ? 0.6 : 1);
    if (e3Has(c.d, 'qhero')) p *= 0.4; if (e3Has(c.d, 'nervy')) p *= 1.8;
    if (Math.random() >= p) { if (e3Has(c.d, 'qhero')) r.fly -= 0.08; return; }
    if (Math.random() < 0.4) { r.aborted = true; r.abortT = S.t; r.e3mis = 1; if (c.player || c.fav || rank < 5) S.msg(`😬 ${c.d.code} makes a mistake on his final run and abandons the lap`, c.player); }
    else { const d = rnd(0.2, 0.8); r.fly += d; if (c.player || c.fav || rank < 5) S.msg(`😬 ${c.d.code}: big lock-up on the final run (+${d.toFixed(2)}s)`, false); }
  }));
}
QualiLive.prototype.step = (function (prev) { return function () { const r = prev.apply(this, arguments); try { e3QStep(this); } catch (e) { } return r; }; })(QualiLive.prototype.step);
A.e3qtime = el => { WK.qtime = WK.qtime || {}; WK.qtime[el.dataset.d] = el.dataset.v; render(); };

// ---------------- forecast quality ----------------
function e3FcAcc() { // 0..1 — your Chief Race Engineer's read of the radar
  const X = G && G.xp && G.xp.staff && G.xp.staff.eng; return X ? clamp((X.rating - 30) / 70, 0.15, 1) : 0.55;
}
function e3Forecast(wk) {
  const W = wk.weather, acc = e3FcAcc(), F = wk.e3fc && wk.e3fc.acc === acc ? wk.e3fc : null; if (F) return F;
  const r = seeded(wk.track.id + G.year + wk.round + 'fc'), err = Math.round((1 - acc) * 9) + 1, out = [];
  W.plan.forEach(p => { if (r() < (1 - acc) * 0.25) return; // missed it
    const c = Math.round(clamp(0.55 + acc * 0.4 + (r() - 0.5) * 0.2, 0.3, 0.97) * 100);
    out.push({ rain: p.target > 0.05, lap: Math.max(1, p.lap + Math.round((r() - 0.5) * 2 * err)), err, p: c }); });
  if (r() < (1 - acc) * 0.3 && wk.track.rain > 0.1) out.push({ rain: true, lap: rint(5, wk.track.laps - 5), err, p: Math.round(25 + r() * 25), ghost: true });
  return wk.e3fc = { acc, rows: out.sort((a, b) => a.lap - b.lap), start: W.start > 0.22 ? 'wet' : W.start > 0 ? 'damp' : 'dry', q: Math.round(clamp(W.quali + (r() - 0.5) * (1 - acc) * 0.6, 0, 1) * 100) };
}
{ const prev = A.dkmodal; A.dkmodal = function (el) {
  if (!el || el.dataset.v !== 'weather' || !e3('e3Fcst') || !WK || G.spectator) return prev.apply(this, arguments);
  const kind = dkStage(), S = kind === 'race' ? RACE : kind === 'quali' ? curQS().live : null, env = dkEnv(S ? S.wet || 0 : 0, S ? S.t / 3000 : 0), F = e3Forecast(WK);
  const conf = F.acc > 0.75 ? 'high' : F.acc > 0.45 ? 'medium' : 'low';
  modal(`<h3>⛅ Team forecast · ${esc(WK.track.short)}</h3>
  <div class="small">Air ${env.air.toFixed(1)}°C · Track ${env.track.toFixed(1)}°C · Wind ${Math.round(env.wind)} km/h toward ${dkCompass(env.dir)}${e3Alt(WK.track) > 500 ? ` · ${e3Alt(WK.track)} m altitude` : ''}</div>
  <div class="small" style="margin-top:6px">Qualifying rain chance: <b>${F.q}%</b> · Race start: <b>${F.start}</b></div>
  ${F.rows.length ? F.rows.map(p => `<div class="small" style="margin-top:4px">${p.rain ? '🌧️ Rain' : '🌤️ Drying'} likely around <b>lap ${p.lap}</b> (±${p.err}) · ${p.p}% confidence</div>`).join('') : '<div class="small mut" style="margin-top:6px">The radar shows no change expected in the race.</div>'}
  <div class="small mut" style="margin-top:8px">Radar confidence: <b>${conf}</b> — forecasts come from your Chief Race Engineer; a better engineer reads the radar more accurately.</div>
  <div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Close</button></div>`);
}; }
forecastText = (function (prev) { return function (w, track) {
  try { if (e3('e3Fcst') && WK && WK.weather === w && G && !G.spectator) { const F = e3Forecast(WK); if (!F.rows.length && F.start === 'dry') return track.rain > 0.25 ? '☁️ Dry, clouds about (radar shows no rain)' : '☀️ Dry all race'; const p = []; if (F.start !== 'dry') p.push(F.start === 'wet' ? '🌧️ Wet at the start' : '🌦️ Damp track at the start'); F.rows.forEach(x => p.push(`${x.rain ? '🌧️ Rain' : '🌤️ Drying'} ~lap ${x.lap} (±${x.err}, ${x.p}%)`)); return p.join(' · '); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(forecastText);

// ---------------- live race predictions ----------------
// a car's place in a projection to the flag: its gap to the leader, pace, tyre wear per lap and the stops it still needs
function e3ProjCar(race, c, lead, left) {
  const gap = c === lead ? 0 : ((lead.laps - c.laps) * race.L + (lead.dist % race.L) - (c.dist % race.L)) / (race.L / Math.max(1, c.curLT));
  const pace = (c.e2 && c.e2.ema) || c.curLT, rate = race.wearRate ? race.wearRate(c) : 0.012;
  const need = !c.finished && left > 0 && 'SMH'.includes(c.tyre) && c.wear + rate * left > 0.85 ? Math.ceil((c.wear + rate * left - 0.85) / 0.75 + 0.01) : 0;
  return { gap, pace, rate, need };
}
function e3Predict(race) {
  const ord = race.order().filter(c => !c.out), lead = ord[0]; if (!lead) return null;
  const left = Math.max(0, race.laps - lead.laps), pit = (race.track.pit || 21) + 2.5;
  const base = ord.map(c => {
    const { gap, pace, rate, need: stops } = e3ProjCar(race, c, lead, left); let need = stops;
    if (!need && !c.finished && left > 1 && race.rules.twoCompound !== false && race.wet < 0.2 && 'SMH'.includes(c.tyre) && new Set((c.stints || []).map(s => s.tyre).filter(t => 'SMH'.includes(t))).size < 2 && !(c.stints || []).some(s => 'IW'.includes(s.tyre)) && race.G.year >= 2007) need = 1;
    const deg = left * left * rate * 0.6;
    return { c, t: gap + pace * left + need * pit + deg + (c.e3 && c.e3.issue ? c.e3.issue.d * left : 0), need };
  });
  const sd = Math.sqrt(left + 1) * 0.55 + 0.5, N = 300, win = {}, pod = {}, avg = {};
  for (let k = 0; k < N; k++) {
    const sc = race.rules.sc && Math.random() < left / 60 * 0.6; // a Safety Car bunches the field
    const s = base.map(b => ({ id: b.c.d.id, t: (sc ? b.t * 0.35 : b.t) + gauss() * sd + (Math.random() < left * 0.0025 ? 1e5 : 0) })).sort((a, b) => a.t - b.t);
    s.forEach((x, i) => { avg[x.id] = (avg[x.id] || 0) + i + 1; if (i === 0) win[x.id] = (win[x.id] || 0) + 1; if (i < 3) pod[x.id] = (pod[x.id] || 0) + 1; });
  }
  return base.map(b => ({ c: b.c, pos: avg[b.c.d.id] / N, win: (win[b.c.d.id] || 0) / N, pod: (pod[b.c.d.id] || 0) / N, stops: b.need })).sort((a, b) => a.pos - b.pos);
}
dkOrderTable = (function (prev) { return function (kind, S, ord) {
  if (kind !== 'race' || DK.tab !== 'pred') return prev.apply(this, arguments);
  const P = RACE.e3 && RACE.e3.pred; if (!P) return '<div class="dk-mut" style="padding:14px">Predictions start after the first lap.</div>';
  const cur = RACE.order(), pc = x => `${Math.round(x * 100)}%`;
  return `<table class="dkt"><thead><tr><th>Proj</th><th class="l">Driver</th><th class="l hm">Team</th><th>Now</th><th>Win</th><th>Podium</th><th>Stops left</th></tr></thead><tbody>${P.map((p, i) => { const c = p.c, now = cur.indexOf(c) + 1, dlt = now - (i + 1);
    return `<tr class="${c.player || c.fav ? 'me' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}"><td>${i + 1}</td><td class="l">${esc(dkShort(c.d))}</td><td class="l hm">${esc(c.t.name)}</td><td>P${now}${dlt ? ` <span class="${dlt > 0 ? 'pu' : 'dk-mut'}">${dlt > 0 ? '▲' + dlt : '▼' + (-dlt)}</span>` : ''}</td><td>${pc(p.win)}</td><td>${pc(p.pod)}</td><td>${p.stops || '—'}</td></tr>`; }).join('')}</tbody></table>
  <div class="dk-mut small" style="padding:6px 8px">Projected from pace, tyre wear, stops still needed and Safety Car chances · updates every few seconds</div>`;
}; })(dkOrderTable);
// qualifying: keep the last new soft for Q3 (B6.3.8a) — earlier runs go out on a used set instead
{ const prev = XPH.qualiSetPenalty; XPH.qualiSetPenalty = function (e, wet) {
  try {
    if (e3SetsOk() && wet <= 0.25 && WK.sets[e.d.id]) {
      const QS = curQS(), st = QS && QS.stage, s = setsLeft(e.d.id, 'S');
      if (st && st < 3 && s && s.fresh <= 1 && s.used > 0) { const w = takeSet(e.d.id, 'S', 'used'); returnSet(e.d.id, 'S', Math.max(w, 0.18) + 0.1); return w * 3; }
    }
  } catch (x) { }
  return prev ? prev.apply(this, arguments) : 0;
}; }

// ----------------------------------------------------------------- [section: eng4.js]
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
const e4R = s => (e3Seed(s) % 10000) / 10000;

Object.assign(FIA_APPLIED, {
  'B5.13.6': 'Safety Car withdrawal: the leader sets the pace once the lights go out on the Safety Car; no overtaking until the Control Line.',
  'B3.5': 'Pre-race parc fermé: the set-up used in qualifying is kept for the race. A car whose set-up is changed starts from the pit lane.'
});

// ---------------- helpers: car data from history ----------------
function e4Car(G0, t) { try { return hxCar(G0, t.id); } catch (e) { return null; } }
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
  const real = hxTyreForm(G0, t.id); if (!real && WK) d -= e4SupForm(G0, s, WK.round);
  return d;
}

// ---------------- parc fermé ----------------
const E4_PF = { dry: 'Dry', bal: 'Balanced', wet: 'Wet' };
const e4PfOn = G0 => e4('e4Parc') && G0 && G0.year >= 2003;
function e4PfDelta(set, w) { return set === 'wet' ? 0.35 * (1 - w) - 0.1 * w : set === 'bal' ? 0.1 + 0.35 * w : 0.7 * w; }
function e4PfOf(e) { if (!WK) return 'dry'; WK.pfSet = WK.pfSet || {}; if (!WK.pfSet[e.d.id]) { const W = WK.weather, rain = (W.start > 0.1 ? 0.6 : 0) + (W.plan || []).filter(p => p.target > 0.05).length * 0.35 + (W.quali > 0 ? 0.2 : 0); WK.pfSet[e.d.id] = rain > 0.55 ? 'wet' : rain > 0.25 ? 'bal' : 'dry'; } return WK.pfSet[e.d.id]; }
A.e4pf = el => { const id = el.dataset.d, v = el.dataset.v; WK.pfSet = WK.pfSet || {}; if (WK.stage === 'grid') { if (WK.pfSet[id] === v) return; if (!confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.pfPit = WK.pfPit || {}; WK.pfPit[id] = 1; } WK.pfSet[id] = v; render(); };

// ---------------- base lap time: tyre war, parc fermé, era quali features, active suspension ----------------
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (!G0 || !c || !c.d || !c.t || !track || !o) return lt;
    const y = G0.year, q = !!o.quali, inFP = WK && WK.stage === 'fp';
    if (e4WarOn(G0)) { const tT = (RACE && RACE.e3 && !q) ? RACE.e3.tT : 32; lt += e4SupDelta(G0, c.t, tT, q); }
    if (e4PfOn(G0) && !inFP && WK && WK.entries) lt += e4PfDelta(e4PfOf(c), o.wet || 0);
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
  if (e4PfOn(G0) && WK && WK.pfPit && race.G === G) race.cars.forEach(c => { if (WK.pfPit[c.d.id]) { c.dist -= 220; c.spin = Math.max(c.spin || 0, 6); race.msg(`🔧 ${c.d.code} starts from the pit lane — set-up changed under parc fermé (B3.5)`, true); } });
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
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0 || !race.e4 || !c.e4) return m;
  const E = race.e4;
  if (e4('e4Rain') && race.wet > 0.03 && !race.sc && !race.red) {
    const s = e4Sec(race, c), wl = clamp(race.wet + E.sec[s], 0, 1), ty = 'IW'.includes(c.tyre) ? c.tyre : 'S';
    const pen = (e4WP(ty, wl) - e4WP(ty, race.wet)); if (pen) m *= clamp(1 - pen / Math.max(30, c.curLT), 0.85, 1.15);
  }
  if (e4('e4Restart') && E.rs && race.t - E.rs.t < 8) { if (E.rs.id === c.d.id) m *= 1 + E.rs.q * 0.03; else m *= 1 + (c.e4.rq || 0) * 0.015; }
  return m;
});
hxVal('lapDelta', 0, (a, race, c) => {
  const E = race.e4, C = c.e4; if (!E || !C) return a;
  if (e4('e4Rain') && E.line > 0 && race.wet > 0.03) {
    if ('SMH'.includes(c.tyre)) a -= race.wet * 26 * E.line * 0.45; // slicks run on the dry line
    else if (c.tyre === 'I') a += E.line * Math.max(0, 0.35 - race.wet) * 6; // inters overheat on a drying line
  }
  if (C.skirt) a += 1.2; if (C.act) a += 1.5;
  if (C.cruise) a += 0.7; // a leader with a big cushion cruises to the flag
  return a;
});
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
hxMul('passMul', (m, race, c, ahead) => {
  if (m === Infinity || m === 0 || !race.e4) return m;
  if (e4('e4Rain') && race.e4.line > 0.3 && race.wet > 0.05) m *= 0.6; // off the dry line it's still wet
  if (e4('e4Restart') && race.e4.rs && c.laps === race.e4.rs.lap) m *= 1.4;
  return m;
});
hxVal('crashMul', 1, (m, race, c) => {
  if (!race.e4 || !c.e4) return m;
  if (e4('e4Restart') && race.e4.rs && c.laps <= race.e4.rs.lap + 1) m *= 1.6; // cold tyres on the restart
  if (e4('e4Era2')) { if (e4TC(race.G, c.t)) m *= race.wet > 0.2 ? 0.75 : 0.9; }
  return m;
});

// ---------------- every lap ----------------
hxChain('onLap', (race, c, n) => {
  const E = race.e4, C = c.e4; if (!E || !C || c.out || c.finished) return;
  const G0 = race.G, ord = raceOrd(race), lead = ord[0];
  if (c === lead) {
    if (E.lead && E.lead !== c.d.id) E.lc++; E.lead = c.d.id;
    const b = ord[1], gB = b ? (c.dist - b.dist) / (race.L / Math.max(1, b.curLT)) : 99;
    C.cruise = !fmtByLaps(race) && c.auto && !c.player && gB > 5 && race.laps - n > 2 && !race.sc && c.wear < 0.85;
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
    const ord = raceIn(race), L = ord[0];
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
  try { if (WK && race.G === G && !WK.e4lrn && !race.sprint) { WK.e4lrn = 1; e4UpgLearn(G, (WK.sessions || 3) * 22 + 15); } } catch (e) { }
});

// ---------------- morale from radio calls ----------------
function e4Mor(race, c, d, why) { if (!e4('e4Morale') || !c || !c.d) return; c.d.morale = clamp((c.d.morale ?? 70) + d, 5, 100); race.msg(`${d > 0 ? '📈' : '📉'} ${c.d.code} morale ${d > 0 ? '+' : ''}${d} (${why})`, false); }
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id), c = r && r.c, before = race && race.order ? race.order().filter(x => x.player && !x.out && !x.finished) : [];
  const out = prev.apply(this, arguments);
  try {
    if (!r || !c || !e4('e4Morale')) return out;
    const refused = !!(r.e3ref || r.e2ign);
    if (act === 'swap' && before.length >= 2) {
      const [a, b] = before;
      if (refused) { e4Mor(race, a, -2, 'defied the team'); e4Mor(race, b, -3, 'teammate refused to let him by'); e3RivAdd(race.G, a.d.id, b.d.id, 0.2, 'a team order was refused'); }
      else { e4Mor(race, a, -5, `told to let ${b.d.code} through`); e4Mor(race, b, 2, 'given the place'); e3RivAdd(race.G, a.d.id, b.d.id, 0.1, 'team orders between them'); }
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
    const { gap, pace, rate, need } = e3ProjCar(race, c, lead, left);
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
A.e4box = el => { const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (c && !c.out) { c.pitReq = el.dataset.v; radio(RACE, c, 'Box, box — we are going for it.'); render(); } };

// ----------------------------------------------------------------- [section: eng5.js]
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
function e5Heat() { return !!simC('e5Heat'); }
const E5_N = 200;
// tyre temperature when a fresh set leaves the pits: blankets by era (Race engine 3.1 "Tyre warmers by era")
function e5Warm(G0, air) {
  const y = G0 ? G0.year : 2026;
  if (simC('e6Warm') === false) return y >= 1990 ? { ts: 80, tc: 75 } : { ts: air + 5, tc: air };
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
  let con = 0.5; try { con = e2Concept(G0, t); } catch (e) { }
  return { m: E.m, P: E.P * (1 + (pw - 80) * 0.006), kD: E.kD * (1 + (con - 0.5) * 0.25) * (1 - (aero - 80) * 0.002), kL: E.kL * (1 + (aero - 80) * 0.007) * (1 + (con - 0.5) * 0.2), mu: E.mu * (1 + (ch - 80) * 0.0025), b: E.b * (1 + (ch - 80) * 0.002) };
}

// ---------------- track model ----------------
const E5_TRK = {};
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// the heading of the track at M even steps of the lap
const e5Heads = (g, M) => Array.from({ length: M }, (_, j) => pointAt(g, j / M)[2]);
function e5Track(track) {
  const key = (track.geoKey || track.id) + ':' + (track.km || 5) + ':' + (track.base || 90);
  if (E5_TRK[key]) return E5_TRK[key];
  const g = trackGeometry(track), N = E5_N, L = (track.km || 5) * 1000, ds = L / N, M = N * 4, hd = e5Heads(g, M);
  const k4 = []; for (let j = 0; j < M; j++) k4.push(wrapPi(hd[(j + 2) % M] - hd[(j - 2 + M) % M]) / (4 * L / M));
  const kap = []; for (let i = 0; i < N; i++) { let s = 0; for (let q = -3; q <= 4; q++) s += k4[(i * 4 + q + M) % M]; kap.push(Math.abs(s / 8)); }
  const ks = kap.map((_, i) => (kap[(i - 1 + N) % N] + 2 * kap[i] + kap[(i + 1) % N]) / 4);
  const R0 = ks.map(k => clamp(k > 1e-6 ? 1 / k : 5000, 12, 5000));
  // the map outline is smoothed, so its corners are too open: tighten them until a modern car laps in the circuit's
  // reference time (track.base), which brings corner speeds and top speeds into a realistic range
  const car = e5EraCar(2024), want = track.base || 90; let lo = 0.03, hi = 3, R = R0;
  const ex = e5TrackExtra(track, N, ds) || {};
  for (let it = 0; it < 26; it++) { const s = Math.sqrt(lo * hi); R = R0.map(r => clamp(r * s, 10, 5000)); const t = e5Lap(Object.assign({ N, ds, R }, ex), car).t; if (t > want) lo = s; else hi = s; }
  return E5_TRK[key] = Object.assign({ N, L, ds, R }, ex);
}
// the lap time, the mean of 1/v and the mean sideways g of a speed profile
function e5LapSum(v, R, N, ds, g) {
  let t = 0, H = 0, lat = 0; for (let j = 0; j < N; j++) { t += ds / v[j]; H += 1 / v[j]; lat += v[j] * v[j] / R[j] / g; }
  return { v, t, H: H / N, lat: lat / N };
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
  return e5LapSum(v, R, N, ds, g);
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
  const key = trackKey(G0, track) + ':' + (track.base || 90) + ':' + teams.map(t => { let pw = 0; try { pw = teamPower(G0, t); } catch (e) { } return t.id + ':' + (t.aero || 0) + ':' + (t.chassis || 0) + ':' + pw; }).join(',') + ':' + (G0.dice ? 'd' : '');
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
  const tT = race.e3 ? race.e3.tT : race.e2 ? race.e2.trackT : 32;
  race.cars.forEach(c => {
    const P = byTeam[c.t.id] || (byTeam[c.t.id] = e5Lap(T, e5CarOf(G0, c.t)));
    const W0 = e5Warm(G0, tT); c.e5 = { v: P.v, H: P.H, ts: W0.ts, tc: W0.tc, tsE: W0.ts, blis: false, cold: false, rd: {} };
  });
});

// ---------------- speed along the lap ----------------
const e5Idx = (race, c) => { const L = race.L, p = (((c.dist % L) + L) % L) / L; return Math.min(E5_N - 1, Math.floor(p * E5_N)); };
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0) return m;
  const E = race.e5, C = c.e5; if (!E || !C || !e5('e5Track') || race.sc || race.vsc || race.red || c.pitT > 0 || c.dist < 0) return m;
  return m * C.v[e5Idx(race, c)] * C.H;
});
// passes happen in the braking zones at the end of straights
hxMul('passMul', (m, race, c, ahead) => {
  if (m === Infinity || m === 0) return m;
  const E = race.e5; if (!E || !e5('e5Track') || race.leaderLap < 1) return m;
  const j = e5Idx(race, c), old = race.G.year < 1983; // slipstream eras: passes still happened in fast corners
  if (E.spots[j]) return m * (old ? 1.4 : 1.7); if (E.ref.v[j] < E.vmax * 0.55) return m * (old ? 0.8 : 0.5); return m;
});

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
hxVal('lapDelta', 0, (a, race, c) => {
  const C = c.e5; if (!C || !race.e5 || !e5('e5Heat')) return a;
  const w = E5_WIN[c.tyre] || 100, off = Math.abs(C.tsE - w) - 10;
  if (off > 0) a += Math.min(1.5, off * 0.02 * (C.tsE < w ? 1.3 : 1)); // out of the window: cold tyres are worse than hot ones
  return a;
});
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
  if (C.tc > w + 20 && !C.blis) { C.blis = true; if (loud) race.msg(`🔥 ${c.d.code}: blistering — the tyre core is at ${Math.round(C.tc)}°C`, false); if (c.player && !C.rd.b) { C.rd.b = 1; radio(race, c, 'The rears are blistering, I can see bubbles.', [['Back off to cool them', 'e3cool'], ['Push on', 'e3atk']]); } }
  if (C.tc < w + 12) C.blis = false;
  if (C.tsE < w - 18 && !C.cold && c.age >= 2 && race.wet < 0.2) { C.cold = true; if (loud) race.msg(`🧊 ${c.d.code} can't get the ${TYRES[c.tyre].name}s into the window (${Math.round(C.tsE)}°C) — graining`, false); }
  if (C.tsE > w - 12) C.cold = false;
});
// tyre temperatures on the pit wall
function e5TempTxt(c) { const C = c && c.e5; if (!C || !e5('e5Heat')) return ''; const w = E5_WIN[c.tyre] || 100, d = C.tsE - w; return `<span class="e5tt ${d > 10 ? 'hot' : d < -10 ? 'cold' : 'ok'}" title="Tyre surface ${Math.round(C.tsE)}°C, core ${Math.round(C.tc)}°C · window ${w - 10}–${w + 10}°C">${Math.round(C.tsE)}°</span>`; }

// ---------------- speed budget ----------------
// DRS legality is looked up for every car in every step; it can't change during a race, so cache it per race
let E5_DRS = null;
drsOn = (function (prev) { return function (G0) { if (E5_DRS && E5_DRS.g === G0) return E5_DRS.v; const v = prev.apply(this, arguments); if (RACE && RACE.G === G0 && RACE.started) E5_DRS = { g: G0, v }; return v; }; })(drsOn);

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

// ----------------------------------------------------------------- [section: eng6.js]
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
const e6R = e4R;
Object.assign(FIA_APPLIED, { 'B5.13.4': 'Lapped cars may be waved past the Safety Car to unlap themselves before the restart.' });

// ---------------- refuelling-era fuel loads ----------------
const e6RefuelYear = G0 => G0 && G0.year >= 1994 && G0.year <= 2009;
const E6_PLANS = { 1: '1 stop (heavy)', 2: '2 stops', 3: '3 stops (light)' };
function e6Plan(e) { if (!WK) return 2; WK.fuelPlan = WK.fuelPlan || {}; if (!WK.fuelPlan[e.d.id]) { const t = WK.track, r = e6R(e.d.id + WK.round + G.year); WK.fuelPlan[e.d.id] = t.laps < 45 ? (r < 0.6 ? 1 : 2) : r < 0.15 ? 1 : r < 0.75 ? 2 : 3; } return WK.fuelPlan[e.d.id]; }
const e6KgLap = track => Math.min(0.31 * track.km, 104 / track.laps);
const e6FirstStint = (laps, plan) => Math.max(4, Math.round(laps / (plan + 1) * 1.05));
A.e6fuel = el => { if (WK.stage === 'grid' || WK.stage === 'race') return; WK.fuelPlan = WK.fuelPlan || {}; WK.fuelPlan[el.dataset.d] = +el.dataset.v; render(); };
hxChain('raceInit', race => {
  if (!e6('e6Fuel') || race.refuel || race.sprint || !e6RefuelYear(race.G) || !race.e2 || !race.e2.std) return;
  race.refuel = true;
  race.cars.forEach(c => { const plan = e6Plan(c); c.stopsPlan = plan; c.stopsDone = 0; c.fuelLaps = e6FirstStint(race.laps, plan) + 1; });
  race.msg('⛽ Refuelling race: every car must stop for fuel — the fuel loads were set in qualifying', false);
});
// qualifying on race fuel: 2003–05 the whole session, 2006–09 the final part
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && o.quali && e6('e6Fuel') && G0 && G0.year >= 2003 && G0.year <= 2009 && c && c.d && WK && WK.track === track) {
      const QS = curQS(), final = G0.year < 2006 || (QS && QS.stage === 3);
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
  try { if (WK && race.G === G && !race.sprint && !WK.e6x) { WK.e6x = 1; race.cars.forEach(c => { const X = e6Exp(race.G, c.d); const fp = (WK.sessions || 3) * 20; X.laps += fp; X.seen[race.track.id] = (X.seen[race.track.id] || 0) + fp; }); } } catch (e) { }
});
hxChain('onLap', (race, c) => { if (!c.d) return; const X = e6Exp(race.G, c.d); X.laps++; X.seen[race.track.id] = (X.seen[race.track.id] || 0) + 1; });
hxVal('crashMul', 1, (m, race, c) => {
  if (e6('e6Rookie') && c.d && e6Seasons(race.G, c.d) === 0) m *= 1 + 0.2 * Math.max(0, 1 - e6Exp(race.G, c.d).laps / 1500);
  if (e6('e6Warm') && c.age === 0 && c.e5 && c.e5.tsE < (E5_WIN[c.tyre] || 100) - 25) m *= 1.3; // cold out-lap
  return m;
});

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
  if (!e6('e6Eng') || !G || !d || !d.team) return '';
  const E = e6Eng(G, d), f = Math.round(e6Fit(G, d) * 100), mine = G.player && d.team === G.player;
  const mates = mine ? Object.values(G.drivers).filter(x => x.team === G.player && x.id !== d.id) : [];
  return `<div class="dp-sh" style="margin-top:8px">RACE ENGINEER</div><div class="small">${esc(E.name)} · ${E6_STYLE[E.style]} style · driver is ${E6_PERS[e6Pers(d)]} · chemistry <b>${f}%</b>${mine && mates.length ? ` <button class="sm" data-a="e6swap" data-d="${d.id}" data-v="${mates[0].id}">Swap engineers with ${esc(mates[0].code || mates[0].name)}</button>` : ''}</div>`;
}
A.e6swap = el => { const a = el.dataset.d, b = el.dataset.v; const E = G.e6eng || {}; e6Eng(G, G.drivers[a]); e6Eng(G, G.drivers[b]); const t = E[a]; E[a] = E[b]; E[b] = t; E[a].yrs = 0; E[b].yrs = 0; news(G, `🎧 Race engineers swapped: ${G.drivers[a].name} now works with ${E[a].name}, ${G.drivers[b].name} with ${E[b].name}.`); render(); };
// chemistry: how often calls are obeyed, and morale after each race
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id);
  if (r && r.c && e6('e6Eng') && /^e[234]/.test(act || '') && Math.random() < (0.5 - e6Fit(race.G, r.c.d)) * 0.3) { r.actions = null; r.answer = act; r.e2ign = true; radio(race, r.c, 'I don\'t agree with that call.'); race.msg(`📻 ${r.c.d.code} ignores ${e6Eng(race.G, r.c.d).name}'s call`, true); return; }
  return prev.apply(this, arguments);
}; })(radioAction);
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e6('e6Eng') && race && G0.player) myDriversOf(G0).forEach(d => { const f = e6Fit(G0, d); d.morale = clamp((d.morale ?? 70) + (f - 0.55) * 4, 5, 100); }); } catch (e) { }
  return out;
}; })(applyRaceResult);
if (A.endseason) { const _e6es = A.endseason; A.endseason = function () { try { if (G && G.e6eng) Object.values(G.e6eng).forEach(E => E.yrs = (E.yrs || 0) + 1); } catch (e) { } return _e6es.apply(this, arguments); }; }

// ---------------- pit lane traffic ----------------
hxChain('onPit', (race, c) => {
  if (!e6('e6PitLane') || !race.e2) return;
  const t = race.t, svcOf = x => recOf(x).svc || 2.6; recOf(c).pitAt = t;
  const mate = race.cars.find(x => x !== c && x.t.id === c.t.id && recOf(x).pitAt != null && t - recOf(x).pitAt < svcOf(x) + 4);
  if (mate) { const wait = svcOf(mate) + 4 - (t - recOf(mate).pitAt) + 0.8; c.pitT += wait; race.msg(`🚦 Double stack: ${c.d.code} queues behind ${mate.d.code} (+${wait.toFixed(1)}s)`, c.player || c.fav || mate.player); }
  const busy = race.cars.filter(x => x !== c && x !== mate && recOf(x).pitAt != null && Math.abs(t - recOf(x).pitAt) < 5 && x.pitT > 0);
  busy.forEach(x => {
    if (Math.random() < 0.45) { const w = rnd(0.3, 1.6); c.pitT += w; if (c.player || c.fav) race.msg(`🚦 ${c.d.code} held in the box for traffic in the fast lane (+${w.toFixed(1)}s)`, false); }
    if (Math.random() < 0.004) { c.dmg = Math.max(c.dmg || 0, 0.15); x.dmg = Math.max(x.dmg || 0, 0.1); race.msg(`💥 ${c.d.code} and ${x.d.code} touch in the pit lane!`, true); if (race.p3inv && race.e2.std) race.p3inv.push({ c, other: x, why: 'UNSAFE RELEASE', what: 'UNSAFE RELEASE', at: t + rnd(60, 140), stage: 0, t0: t, fixed: 5 }); }
  });
});
{ const prev = XPH.pitService; XPH.pitService = function (race, c) { const s = prev ? prev.apply(this, arguments) : undefined; recOf(c).svc = s != null ? s : 2.6; return s; }; }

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
    if (C.held > C.need + 8 && blocker.e6 && blocker.e6.ign && !C.inv && race.e2 && race.e2.std && race.p3inv && !race.p3inv.some(v => v.c === blocker && v.what === 'BLUE FLAGS')) { // one case a race: after that he has got the message
      C.inv = 1; race.p3inv.push({ c: blocker, other: c, why: 'IGNORING BLUE FLAGS', what: 'BLUE FLAGS', at: race.t + rnd(40, 100), stage: 0, t0: race.t, fixed: 5 }); }
  }
  // a few backmarkers are slow to see the blue flags
  if (!race.e6ign) { race.e6ign = 1; race.cars.forEach(b => { b.e6 = b.e6 || { held: 0 }; b.e6.ign = Math.random() < 0.12 ? 1 : 0; }); }
});
hxMul('speedMul', (m, race, c, dt) => { if (m === 0) return m; if (c.e6 && c.e6.slow && c.e6.slow < 1) m *= c.e6.slow; return m; });
// unlapping behind the Safety Car (B5.13.4): the field queues up behind the Safety Car, so cars a lap down make up the
// lap and rejoin at the back of the queue; race control announces it before the restart
hxChain('onStep', race => {
  if (!e6('e6Blue')) return;
  const S = race.e6sc || (race.e6sc = { was: false, lapped: null });
  if (race.sc && !S.was) { const o = raceIn(race), lead = o[0]; S.lapped = lead ? o.filter(c => lead.dist - c.dist > race.L * 0.95).map(c => c.d.id) : []; S.done = 0; }
  if (race.sc && race.scLapsLeft === 1 && !S.done && S.lapped && S.lapped.length) {
    S.done = 1; const o = raceIn(race), lead = o[0];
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
      const street = E3_STREET.has(this.track.id), turn = e2Turn(this, j / T.N);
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
function e6FuelBtns(e) { return e6('e6Fuel') && e6RefuelYear(G) ? `<span class="dk-seg e6fu" title="Fuel load for the first stint: lighter is faster in qualifying${G.year >= 2006 ? ' (final part)' : ''} but has to stop sooner">${Object.entries(E6_PLANS).map(([k, v]) => `<button class="${e6Plan(e) === +k ? 'on' : ''}" data-a="e6fuel" data-d="${e.d.id}" data-v="${k}">${v}</button>`).join('')}</span>` : ''; }

// ---------------- rain radar data for the map ----------------
function e6Radar(race) {
  if (!e6('e6Radar') || !race || !race.e4) return null;
  const E = race.e4, w = race.wet, sec = [0, 1, 2].map(i => clamp(w + E.sec[i], 0, 1));
  const next = (race.plan || []).find(p => p.lap > race.leaderLap && p.target > 0.05 && p.lap - race.leaderLap <= 4);
  return { sec, line: E.line || 0, incoming: next ? next.lap - race.leaderLap : 0, show: w > 0.03 || !!next };
}

// ---------------- season replay (used by calib.html) ----------------
function calSeason() {
  let n = 0; while (G.round < G.cal.length && n++ < 40) { calRunRace(); }
  const D = Object.values(G.drivers).filter(d => d.pts != null).sort((a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0)), T = Object.values(G.teams).filter(t => t.pts != null).sort((a, b) => b.pts - a.pts);
  const H = HIST.years[G.year] || {}, real = H.champ != null && HIST.drivers[H.champ] ? HIST.drivers[H.champ][1] : null;
  return { champ: D[0] ? D[0].name : '-', top3: D.slice(0, 3).map(d => d.name), cchamp: T[0] ? T[0].name : '-', realChamp: real, realCChamp: H.cchamp || null, wins: D.slice(0, 6).map(d => [d.name, d.wins || 0]) };
}

// stewards' paper for blue flags
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r;
  if (e.what !== 'BLUE FLAGS') return null; const pen = !!(e.sec || (e.kind && e.kind !== 'REP'));
  return { fact: 'Failing to respect blue flags.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8 (flag signals) of the FIA F1 Regulations.`, dec: e2DecTxt(e),
    why: pen ? `Car ${x.no} was shown blue flags for several marshalling sectors and held up a car about to lap it.` : `Car ${x.no} was shown blue flags but moved over at the first safe opportunity. No further action.` };
}; })(fiaPaper);

// ----------------------------------------------------------------- [section: eng7.js]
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
const e7 = k => !!simC(k);
const e7R = s => e9HashU(s) / 4294967296;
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
  return e5LapSum(v, R, N, ds, g);
};
// the circuit shapes (and every car's score) are cached; switching the model rebuilds them
let E7_PF = null; const e7PFkey = () => e7('e7Phys') + ':' + (!!simC('e8Elev')) + ':' + (!!simC('e10Elev')) + ':' + (!!simC('e11Elev'));
function e7Fresh() { const f = e7PFkey(); if (E7_PF !== f) { Object.keys(E5_TRK).forEach(k => delete E5_TRK[k]); Object.keys(E5_CS).forEach(k => delete E5_CS[k]); E7_PF = f; } }
{ const prev = e5Track; e5Track = function (track) { e7Fresh(); return prev.apply(this, arguments); }; }
{ const prev = e5Scores; e5Scores = function (G0, track) { e7Fresh(); return prev.apply(this, arguments); }; }

// ---------------- tyres by corner and pressure ----------------
const E7_DIR = {};
function e7Dir(track, T) { // +1 left-hand bend, −1 right-hand, per sample
  const key = (track.geoKey || track.id) + ':' + (track.km || 5) + ':' + (track.base || 90); if (E7_DIR[key]) return E7_DIR[key];
  const g = trackGeometry(track), N = T.N, M = N * 4, hd = e5Heads(g, M);
  const s = new Int8Array(N); for (let i = 0; i < N; i++) { let k = 0; for (let q = -3; q <= 4; q++) k += wrapPi(hd[(i * 4 + q + 2 + M) % M] - hd[(i * 4 + q - 2 + M) % M]); s[i] = k >= 0 ? 1 : -1; }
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
function e7PressOf(e) { if (!WK) return 0; WK.e7p = WK.e7p || {}; const id = e.d.id; if (WK.e7p[id] == null) { const hot = WK.track && (WK.track.wear || 0.5) > 0.6, r = e7R(id + ':p:' + (WK.round || 0)); WK.e7p[id] = e7Prescr(G) ? (hot && r < 0.5 ? 1 : 0) : r < 0.25 ? -1 : r > 0.8 ? 1 : 0; } return WK.e7p[id]; }
A.e7press = el => { WK.e7p = WK.e7p || {}; WK.e7p[el.dataset.d] = +el.dataset.v; render(); };
function e7PressBtns(e) { if (!e7('e7Tyre4') || WK.stage === 'race') return ''; const pr = e7Prescr(G);
  return `<div class="dkg-seg" title="Starting tyre pressure. Low: more grip, but more heat, wear and puncture risk. High: cooler and longer-lasting, but less grip.${pr ? ' From 2011 Pirelli sets a minimum, so Low is not allowed.' : ''}"><span class="dk-mut">Pressure</span>${[-1, 0, 1].map(k => `<button class="${e7PressOf(e) === k ? 'on' : ''}" data-a="e7press" data-d="${e.d.id}" data-v="${k}" ${pr && k < 0 ? 'disabled' : ''}>${E7_PRS[k]}</button>`).join('')}</div>`; }
hxChain('raceInit', race => {
  if (!race.e5) return;
  const G0 = race.G, T = race.e5.T, dir = e7Dir(race.track, T);
  const ref = e7Shares(T, race.e5.ref.v, dir, 0), lim = ref.indexOf(Math.max(...ref));
  race.e7 = { dir, ref, lim, wmax: [] };
  race.cars.forEach(c => {
    const bal = e7Bal(G0, c.t), sh = c.e5 ? e7Shares(T, c.e5.v, dir, bal) : ref.slice();
    c.e7 = Object.assign(c.e7 || {}, { bal, sh, mx: Math.max(...sh), p: WK && race.G === G && !race.sprint ? e7PressOf(c) : 0, spareP: (c.e7 && c.e7.spareP) || 0 });
  });
  const mean = race.cars.reduce((a, c) => a + c.e7.mx, 0) / Math.max(1, race.cars.length);
  race.cars.forEach(c => { c.e7.wm = Math.pow(c.e7.mx / mean, 1.5); });
  if (e7('e7Tyre4')) race.msg(`🛞 ${race.track.short}: a ${E7_TNAME[E7_TN[lim]]}-limited circuit`, false);
  if (e7('e7Phys')) race.cars.filter(c => c.player).slice(0, 1).forEach(c => race.msg(`🔧 ${c.t.name}: ${e7BalTxt(c.e7.bal)} this season — ${c.e7.mx > mean * 1.03 ? 'harder than most on its tyres here' : c.e7.mx < mean * 0.97 ? 'kinder than most on its tyres here' : 'average tyre wear here'}`, false));
});
// per-corner temperatures: the heat model's set temperature, spread by each tyre's share of the work; pressure moves heat
function e7TyreT(c) { const C = c.e5, X = c.e7; if (!C || !X || !X.sh) return null; const off = -3.5 * (X.p || 0); return X.sh.map(s => ({ ts: C.tsE + (s - 1) * 26 + off, tc: C.tc + (s - 1) * 20 + off })); }
hxVal('lapDelta', 0, (a, race, c) => {
  const X = c.e7; if (recOf(c).bd) a += 0.45; if (!X) return a;
  if (X.spareP) a += X.spareP;
  if (!e7('e7Tyre4')) return a;
  a += 0.08 * (X.p || 0); // pressure: low = more contact patch
  if (e5Heat() && c.e5) { const w = E5_WIN[c.tyre] || 100, T4 = e7TyreT(c); if (T4) { const hot = Math.max(...T4.map(x => x.ts)) - (w + 10); if (hot > 0) a += Math.min(0.8, hot * 0.015); } }
  return a;
});
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments); const X = c.e7; if (!X || !e7('e7Tyre4')) return r;
  r *= (X.wm || 1) * (1 - 0.06 * (X.p || 0));
  if (e5Heat() && c.e5) { const w = E5_WIN[c.tyre] || 100, T4 = e7TyreT(c); if (T4) { const hc = Math.max(...T4.map(x => x.tc)); if (hc > w + 12 && c.e5.tc <= w + 12) r *= 1 + (hc - w - 12) * 0.02; } } // one tyre blistering on its own
  return r;
}; })(Race.prototype.wearRate);
hxVal('crashMul', 1, (m, race, c) => { if (c.e7 && e7('e7Tyre4') && c.e7.p < 0) m *= 1.12; return m; });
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
    const stint = Math.ceil(left / (stopsLeft + 1)), tank = xrTankLaps(this);
    if (c.fuelLaps <= Math.max(3, stint * 0.55) || (left + 1 <= tank && c.fuelLaps < left * 0.5)) { recOf(c).rePass = 1; return this.slick(c, left) || c.tyre; }
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
Race.prototype.doPit = (function (prev) { return function (c, comp) {
  const fuel0 = c.fuelLaps, r = prev.apply(this, arguments);
  try {
    const left = this.laps - c.laps, loud = c.player || c.fav;
    // refuelling races: under the Safety Car, fill to the finish if the tank allows
    if (e7('e7SCPlan') && this.refuel && (this.sc || this.vsc) && c.fuelLaps != null && c.stopsPlan > c.stopsDone) {
      const tank = xrTankLaps(this);
      if (left + 1 <= tank && (c.auto || recOf(c).fill)) { const kgL = Math.min(0.31 * this.track.km, 104 / this.laps), add = Math.max(0, left + 1 - c.fuelLaps); c.fuelLaps += add; c.pitT += add * kgL / 10 * 1.5; c.stopsPlan = c.stopsDone; recOf(c).fill = 0; this.msg(`♻️ ${c.d.code} re-plans under the Safety Car: fuelled to the finish (${left} laps)`, loud); }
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
  const left = race.laps - c.laps; if (left < 3) return;
  if (e2TyreLasts(race, c, c.tyre, left) && (c.planStop || 0) < 0.95) { c.planStop = 0.97; if (c.player || c.fav) race.msg(`♻️ ${c.d.code} re-plans under the ${race.sc ? 'Safety Car' : 'VSC'}: these ${TYRES[c.tyre].name}s go to the flag`, false); }
});
hxChain('onStep', race => { // the player's call when the Safety Car comes out in a refuelling race
  if (!e7('e7SCPlan') || !race.refuel) return;
  const S = race.e7sc || (race.e7sc = { was: false }); const on = !!race.sc;
  if (on && !S.was) race.cars.filter(c => c.player && !c.out && !c.finished && c.fuelLaps != null && c.stopsPlan > c.stopsDone).forEach(c => { const left = race.laps - c.laps, tank = xrTankLaps(race); if (left > 5) radio(race, c, left + 1 <= tank ? `Safety Car. If we box now we can fuel to the end — ${left} laps.` : 'Safety Car. Box now for a cheap stop?', [[left + 1 <= tank ? 'Box — fuel to the finish' : 'Box now', 'e7fuelend'], ['Stay out', 'e7stay']]); });
  S.was = on;
});
radioAction = (function (prev) { return function (race, id, act) {
  const r = radioMsg(race, id); if (!r || !/^e7/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act;
  if (act === 'e7fuelend') { recOf(c).fill = 1; c.pitReq = race.slick(c, race.laps - c.laps) || c.tyre; radio(race, c, 'Copy, boxing.'); }
  if (act === 'e7stay') radio(race, c, 'Staying out.');
}; })(radioAction);

// ---------------- turbo-era fuel limits ----------------
const E7_FUEL = { 1984: [220, 0.7], 1985: [220, 0.9], 1986: [195, 1.0], 1987: [195, 0.7], 1988: [150, 1.0] }; // litres, how tight it was
const e7TurboFuel = (G0, t) => e7('e7Turbo') && E7_FUEL[G0.year] && e4Turbo(G0, t);
hxChain('raceInit', race => {
  if (race.refuel || race.sprint || race.short || !race.e2 || !race.e2.std || !E7_FUEL[race.G.year]) return;
  let n = 0; race.cars.forEach(c => { if (c.e2 && e7TurboFuel(race.G, c.t)) { c.e2.fuel -= 0.6 * E7_FUEL[race.G.year][1] * rnd(0.5, 1.2); recOf(c).fuelTight = 1; n++; } });
  if (n) race.msg(`⛽ Turbo fuel limit: ${E7_FUEL[race.G.year][0]} litres for the turbo cars — expect them to turn the boost down`, false);
});
hxChain('onLap', (race, c, n) => {
  if (!recOf(c).fuelTight || !c.e2 || race.refuel || c.out || c.finished || !e7('e7Turbo')) return;
  const K = E7_FUEL[race.G.year] ? E7_FUEL[race.G.year][1] : 0; if (!K) return;
  c.e2.fuel -= 0.03 * K * (race.sc ? 0 : c.mode === 'push' ? 1.8 : c.mode === 'save' ? 0.3 : 1);
  const left = race.laps - n;
  // turning the boost down: slower, but it brings the car home (drivers on the player's team leave it to the pit wall's call)
  if (!recOf(c).bd && c.e2.fuel < -0.9 && left > 1 && (c.auto || !c.player)) { recOf(c).bd = 1; if (c.player || c.fav) race.msg(`⛽ ${c.d.code} turns the boost down to make the finish`, false); }
  if (recOf(c).bd) { c.e2.fuel += 0.14 * (0.6 + 0.4 * Math.random()); if (c.e2.fuel > -0.2) recOf(c).bd = 0; }
  if (left <= 4 && left > 0 && c.e2.fuel < -2.4 && Math.random() < (-c.e2.fuel - 2.4) * 0.25) race.retire(c, 'Out of fuel', null);
});

// ---------------- qualifying tyres and engines, part 2 ----------------
const E7_BOOST = [[/bmw|megatron/i, 1.0], [/honda/i, 0.9], [/ferrari/i, 0.8], [/renault/i, 0.8], [/tag|porsche/i, 0.6], [/hart/i, 0.6], [/ford|cosworth/i, 0.6], [/alfa/i, 0.5], [/zakspeed/i, 0.5], [/motori moderni/i, 0.4]];
function e7Boost(G0, t) { const c = e4Car(G0, t), s = c ? String(c[1] || '') : ''; for (const [re, k] of E7_BOOST) if (re.test(s)) return k; return 0.6; }
const e7QTyreYr = y => y >= 1974 && y <= 1991;
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && o.quali && e7('e7Quali') && G0 && c && c.t) {
      const y = G0.year;
      if (y >= 1983 && y <= 1988 && e4Turbo(G0, c.t)) lt -= (e7Boost(G0, c.t) - 0.7) * 0.6 * (0.5 + (track.pw || 0.5)); // who had the most qualifying boost
      if (e7QTyreYr(y)) { const s = String((e4Car(G0, c.t) || [])[2] || ''); if (/pirelli/i.test(s) && y >= 1989) lt -= 0.3; if (/michelin/i.test(s) && y >= 1979 && y <= 1984) lt -= 0.15; }
    }
    if (o && !o.quali && G0 && c && c.d && e7('e7Res') && G0.e7sub && G0.e7sub[c.d.id] === G0.year) { const X = e6Exp(G0, c.d); lt += 0.35 * Math.max(0, 1 - (X ? X.laps : 0) / 250); } // a stand-in has no seat time
    if (o && G0 && c && c.d && e7('e7EngMkt') && e6('e6Eng')) lt -= (e7EngRating(G0, c.d) - 75) * 0.003;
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
        if (y >= 1983 && y <= 1988 && e4Turbo(G0, c.t) && !r.crash && Math.random() < 0.025) { r.boom = true; r.aborted = true; r.abortT = r.start + r.OL; } // the qualifying engine lets go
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
rfBegin = (function (prev) { return function (race) {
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
  if (!e7('e7Res') || !G0 || !G0.teams) return;
  crReserves(G0);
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
      const rid = G0.crRes[e.t.id], d = rid && G0.drivers[rid] && !used.has(rid) ? G0.drivers[rid] : crPool(G0, used)[0];
      if (!d) return; used.add(d.id); crNum(G0, d);
      L[i] = simStandIn(e, d);
      if (!I[key + 'n' + id]) { I[key + 'n' + id] = 1; news(G0, `🔁 Reserve driver ${d.name} replaces ${e.d.name} at ${e.t.name} (B1.7.2: before qualifying).`); }
    });
    G0.e7sub = G0.e7sub || {}; L.forEach(e => { if (e.standin) G0.e7sub[e.d.id] = G0.year; });
  } catch (e) { }
  return L;
}; })(weekendEntries);
A.e7res = el => { e7ResEnsure(G); G.crRes[G.player] = el.dataset.v; const d = G.drivers[el.dataset.v]; if (d) crNum(G, d); news(G, `🧢 ${d ? d.name : 'A new driver'} is ${G.teams[G.player].name}'s reserve driver.`); render(); };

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
if (A.endseason) { const _e7es = A.endseason; A.endseason = function () {
  try { if (e7('e7EngMkt') && G && G.player && G.e6eng) myDriversOf(G).forEach(d => { const E = G.e6eng[d.id]; if (E && (E.rating || 0) >= 84 && (E.yrs || 0) >= 1 && Math.random() < 0.25) { news(G, `🎧 A rival team poaches ${E.name}, ${d.name}'s race engineer. Hire a replacement in HQ ▸ Team.`); delete G.e6eng[d.id]; } }); } catch (e) { }
  return _e7es.apply(this, arguments);
}; }
// HQ ▸ Team: engineers and the reserve driver
hqTeam = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player) return h;
  let add = '';
  try {
    const mine = myDriversOf(G);
    if (e7('e7EngMkt') && e6('e6Eng')) {
      const L = e7Mkt(G), me = G.teams[G.player];
      add += `<div class="card"><h3>Race engineers</h3>${mine.map(d => { const E = e6Eng(G, d); return `<div class="row news"><div class="sp"><b>${esc(E.name)}</b><div class="small mut">${esc(d.name)} · ${E6_STYLE[E.style]} · chemistry ${Math.round(e6Fit(G, d) * 100)}% · ${E.yrs || 0} yr together</div></div><span class="pill">${e7EngRating(G, d)}</span></div>`; }).join('')}
        <div class="small mut" style="margin:8px 0 4px">Engineer market — rating adds lap time (about 0.03s per 10 points); chemistry depends on the style and your driver's personality.</div>
        ${L.map((c, i) => `<div class="row news"><div class="sp"><b>${esc(c.name)}</b><div class="small mut">${E6_STYLE[c.style]} style · $${c.cost}M</div></div><span class="pill">${c.rating}</span>${mine.map(d => `<button class="sm" data-a="e7hire" data-d="${d.id}" data-v="${i}" ${me.money < c.cost ? 'disabled' : ''}>For ${esc(d.code || d.name)}</button>`).join('')}</div>`).join('')}</div>`;
    }
    if (e7('e7Res')) {
      e7ResEnsure(G); const rid = G.crRes && G.crRes[G.player], rd = rid && G.drivers[rid];
      const pool = crPool(G, new Set(Object.values(G.drivers).filter(d => d.team).map(d => d.id).concat(Object.entries(G.crRes || {}).filter(([k]) => k !== '_y' && k !== G.player).map(([, v]) => v)))).slice(0, 5);
      add += `<div class="card"><h3>Reserve driver</h3><div class="small mut" style="margin-bottom:6px">Races when a driver is ill or injured. A stand-in starts with no seat time (about 0.35s a lap, gone after ~250 laps).</div>${rd ? `<div class="row news"><b class="sp">${flag(rd.nat)} ${esc(rd.name)}</b><span class="pill">OVR ${overall(rd).toFixed(1)}</span></div>` : ''}
        ${pool.filter(d => d.id !== rid).map(d => `<div class="row news"><span class="sp">${flag(d.nat)} ${esc(d.name)} <span class="small mut">age ${d.age}</span></span><span class="pill">OVR ${overall(d).toFixed(1)}</span><button class="sm" data-a="e7res" data-v="${d.id}">Make reserve</button></div>`).join('')}</div>`;
    }
  } catch (e) { console.warn(e); }
  return add ? h.replace(/<\/div>\s*$/, add + '</div>') : h;
}; })(hqTeam);

// ---------------- self-tuning calibration ----------------
// per 5-year era multipliers on retirements and overtaking, found by calib.html; stored in this browser
var CAL_TUNE = {};
try { if (!/calib=1/.test(location.search)) CAL_TUNE = JSON.parse(localStorage.getItem('cd_caltune') || '{}') || {}; } catch (e) { CAL_TUNE = {}; }
const e7Tune = (race, k) => { if (!e7('e7Tune') || !race || !race.G) return 1; const T = CAL_TUNE[Math.floor(race.G.year / 5) * 5]; return T && T[k] ? T[k] : 1; };
hxVal('crashMul', 1, (m, race, c) => m * e7Tune(race, 'dnf'));
hxVal('relMul', 1, (m, race, c) => m * e7Tune(race, 'dnf'));
hxMul('passMul', (m, race, c, a) => { if (m === Infinity || m === 0) return m; return m * e7Tune(race, 'ps'); });
function calTuneInfo() { const k = Object.keys(CAL_TUNE || {}); return k.length ? `${k.length} era${k.length > 1 ? 's' : ''} tuned` : 'not tuned yet'; }
A.e7untune = () => { if (!confirm('Remove the self-tuned calibration and go back to the built-in tables?')) return; CAL_TUNE = {}; try { localStorage.removeItem('cd_caltune'); } catch (e) { } render(); };
simPanel = (function (prev) { return function () { const h = prev.apply(this, arguments); return typeof h === 'string' ? h + `<div class="small" style="margin-top:6px">🎛️ Self-tuned calibration: <b>${calTuneInfo()}</b>${Object.keys(CAL_TUNE || {}).length ? ' <button class="sm" data-a="e7untune">Reset</button>' : ' — run "Self-tune" in the calibration suite, then "Apply to my game"'}.</div>` : h; }; })(simPanel);

// ----------------------------------------------------------------- [section: eng8.js]
// ===================== RACE ENGINE 3.3 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 3.3".
//  · Elevation and banking: approximate height profiles for hilly circuits (Spa, Monaco, Austin, Red Bull Ring,
//    Interlagos, Imola, Suzuka, Portimão, Mugello, the Nordschleife and others) and banked corners (Zandvoort,
//    Indianapolis, AVUS). Climbs slow acceleration and help braking; compressions add grip, crests take it away; banking
//    lets a car carry more speed. Uphill braking zones are better places to pass.
//  · Balance set-up in practice: practice moves each car's balance towards a chosen aim; the right balance trades lap time
//    against the limiting tyre.
//  · Driver balance preference: every driver likes a front- or rear-led car; the further the car is from it, the slower.
//  · Tyre pressure checks (2021+): the FIA checks starting pressures; a car found below the minimum is investigated.
//  · Aborted starts: a car stalls on the grid, the start is aborted, an extra formation lap follows and the race is a lap
//    shorter; the stalled car starts from the back.
//  · Kerb damage: riding the kerbs slowly damages floors and suspension (stiff cars most); sausage kerbs can launch a car;
//    more track-limits breaches at kerb-heavy circuits.
//  · Weekend illness and late replacements: a driver can fall ill after qualifying; he races unwell or is replaced with
//    the stewards' consent, the stand-in starting from the back.
//  · Head of strategy: a new staff role whose rating decides how well your auto-strategy reacts to Safety Cars, rain and
//    undercuts.
//  · Balance upgrades: design-office packages that cure understeer or oversteer; rival teams develop their balance too.
//  · Self-tune for Safety Cars and margins: calib.html also tunes Safety Car and VSC rates and the spread of car
//    performance (winning margins), and checks the result with a final round.

Object.assign(SIM_DEF, { e8Elev: true, e8Bal: true, e8Pref: true, e8Press: true, e8Abort: true, e8Kerb: true, e8Ill: true, e8Strat: true, e8BalUp: true });
SIM_UI.push(['Race engine 3.3', [
  ['e8Elev', 'Elevation and banking', 'bool'], ['e8Bal', 'Balance set-up in practice', 'bool'], ['e8Pref', 'Driver balance preference', 'bool'],
  ['e8Press', 'Tyre pressure checks (2021+)', 'bool'], ['e8Abort', 'Aborted starts', 'bool'], ['e8Kerb', 'Kerb damage and kerb track limits', 'bool'],
  ['e8Ill', 'Weekend illness and late replacements', 'bool'], ['e8Strat', 'Head of strategy', 'bool'], ['e8BalUp', 'Balance upgrades', 'bool']]]);
const e8 = k => !!simC(k);
const E8_P = { abort: 0.03, ill: 0.0015, press: 0.012 }; // event rates (per race / per driver)
Object.assign(FIA_APPLIED, { 'B5.10': FIA_APPLIED['B5.10'] || 'Start procedure: an aborted start means an extra formation lap and a race one lap shorter.' });

// ---------------- elevation and banking ----------------
// relative heights in metres at fractions of the lap (approximate, from published circuit profiles)
const E8_ELEV = {
  bel: [[0, 0], [0.03, 2], [0.07, -38], [0.1, -2], [0.22, 3], [0.3, -8], [0.45, -45], [0.6, -62], [0.75, -55], [0.88, -28], [0.96, -6]],
  spa2: [[0, 0], [0.05, -38], [0.08, 0], [0.25, -40], [0.45, -90], [0.65, -60], [0.85, -20]],
  mon: [[0, 0], [0.07, 0], [0.13, 20], [0.2, 42], [0.27, 32], [0.33, 16], [0.45, 8], [0.55, 1], [0.8, 0]],
  usa: [[0, 0], [0.04, 30], [0.08, 18], [0.2, 12], [0.4, 6], [0.55, -8], [0.75, -2], [0.9, 0]],
  aut: [[0, 0], [0.07, 32], [0.22, 63], [0.35, 50], [0.5, 30], [0.7, 15], [0.9, 4]],
  ost: [[0, 0], [0.1, 35], [0.4, 60], [0.7, 20]],
  bra: [[0, 0], [0.08, -18], [0.18, -24], [0.35, -30], [0.55, -38], [0.7, -34], [0.85, -20], [0.95, -5]],
  imo: [[0, 0], [0.12, -6], [0.25, 4], [0.38, 25], [0.5, 8], [0.62, 0], [0.8, -10], [0.92, -4]],
  jpn: [[0, 0], [0.12, 12], [0.25, 20], [0.4, 26], [0.55, 35], [0.7, 18], [0.85, 8]],
  por: [[0, 0], [0.1, -12], [0.25, 18], [0.4, -6], [0.55, -18], [0.72, 22], [0.85, 5], [0.95, -4]],
  mug: [[0, 0], [0.15, 15], [0.35, 35], [0.55, 41], [0.75, 15], [0.9, 3]],
  bra2: [[0, 0], [0.05, -14], [0.1, 0], [0.15, 8], [0.4, -5], [0.7, -12], [0.9, -4]],
  kya: [[0, 0], [0.15, -25], [0.4, -35], [0.65, -10], [0.85, 5]],
  wat: [[0, 0], [0.1, 15], [0.3, 30], [0.6, 10], [0.8, -5]],
  mos: [[0, 0], [0.15, -25], [0.4, -30], [0.7, -5]],
  nor: [[0, 0], [0.15, -90], [0.35, -150], [0.55, -60], [0.75, -120], [0.9, -20]],
  ist: [[0, 0], [0.06, -25], [0.2, -10], [0.45, 10], [0.7, -15], [0.9, -5]],
  ned: [[0, 0], [0.11, 6], [0.3, -4], [0.6, 8], [0.94, 4]],
  cle: [[0, 0], [0.25, -45], [0.5, -20], [0.75, -60]],
  bhr: [[0, 0], [0.3, -12], [0.6, 8]],
  hun: [[0, 0], [0.1, -12], [0.35, 10], [0.6, -5], [0.85, 4]],
  can: [[0, 0]], sgp: [[0, 0]]
};
const E8_BANK = { ned: [[0.11, 18, 0.025], [0.94, 18, 0.025]], ind: [[0.95, 9, 0.035]], avu: [[0.47, 43, 0.05]] }; // fraction, degrees, half-width
function e8Prof(track) { const id = String(track.geoKey || track.id).split('@')[0]; return { z: E8_ELEV[id], b: E8_BANK[id] }; }
// the height z along the lap from the measured points W ([part of the lap, metres], in order), with its slope and curve
function e8Heights(W, N, ds) {
  const z = new Float64Array(N), gr = new Float64Array(N), kz = new Float64Array(N);
  for (let j = 0; j < N; j++) {
    const f = j / N; let i = W.length - 1; for (let k = 0; k < W.length; k++) if (W[k][0] <= f) i = k;
    const a = W[i], b = W[(i + 1) % W.length], span = ((b[0] - a[0]) + 1) % 1 || 1, u = (((f - a[0]) + 1) % 1) / span, s = (1 - Math.cos(Math.PI * Math.min(1, u))) / 2;
    z[j] = a[1] + (b[1] - a[1]) * s;
  }
  for (let j = 0; j < N; j++) { const p = z[(j - 1 + N) % N], c = z[j], n = z[(j + 1) % N]; gr[j] = clamp((n - p) / (2 * ds), -0.2, 0.2); kz[j] = clamp((n - 2 * c + p) / (ds * ds), -0.004, 0.004); }
  return { z, gr, kz };
}
function e5TrackExtra(track, N, ds) {
  if (!simC('e8Elev') || !simC('e7Phys')) return null;
  const P = e8Prof(track); if (!P.z && !P.b) return null;
  const ex = {};
  if (P.z && P.z.length > 1) {
    const W = P.z.slice().sort((a, b) => a[0] - b[0]);
    Object.assign(ex, e8Heights(W, N, ds));
  }
  if (P.b) { const bk = new Float64Array(N); P.b.forEach(([f, deg, w]) => { for (let j = 0; j < N; j++) { const d = Math.min(Math.abs(j / N - f), 1 - Math.abs(j / N - f)); if (d <= w) bk[j] = Math.max(bk[j], deg * Math.PI / 180 * (1 - d / w * 0.5)); } }); ex.bk = bk; }
  return ex;
}
// uphill braking zones: shorter stops, better places to pass
hxMul('passMul', (m, race, c, ahead) => {
  if (m === Infinity || m === 0) return m;
  const E = race.e5; if (!E || !E.T.gr || !e8('e8Elev')) return m; const j = e5Idx(race, c);
  if (E.spots[j] && E.T.gr[j] > 0.02) m *= 1.15; return m;
});
function e8ElevTxt(track) { const P = e8Prof(track); if (!P.z && !P.b) return ''; const zs = (P.z || [[0, 0]]).map(x => x[1]), r = Math.round(Math.max(...zs) - Math.min(...zs)); return `${r ? `${r} m of height change` : ''}${P.b ? `${r ? ', ' : ''}banked corners` : ''}`; }
hxChain('raceInit', race => { if (e8('e8Elev') && race.e5 && (race.e5.T.gr || race.e5.T.bk)) race.msg(`⛰️ ${race.track.short}: ${e8ElevTxt(race.track)} in the lap model`, false); });

// ---------------- balance: team base + practice set-up, driver preference ----------------
const E8_AIM = { auto: 'Auto', front: 'Front grip', neutral: 'Neutral', rear: 'Rear grip' };
function e8Pref(d) { return Math.round((e7R(d.id + ':pref') - 0.5) * 0.12 * 1000) / 1000; } // − likes a front-led (understeer) car · + likes a rear-led (oversteer) car
function e8PrefTxt(p) { return p < -0.02 ? 'a stable, front-led car (understeer)' : p > 0.02 ? 'a pointy, rear-led car (oversteer)' : 'a neutral car'; }
// team balance this season: the base from Race engine 3.2 plus development (balance upgrades)
e7Bal = (function (prev) { return function (G0, t) { let b = prev.apply(this, arguments); try { if (e8('e8BalUp') && G0.e8bal && G0.e8bal.y === G0.year && G0.e8bal[t.id]) b += G0.e8bal[t.id]; } catch (e) { } return Math.round(clamp(b, -0.12, 0.12) * 1000) / 1000; }; })(e7Bal);
function e8Ideal(G0, d, t, track) { // the engineers' pick: halfway to the driver's liking, and away from the limiting tyre
  const tb = e7Bal(G0, t); let aim = e8('e8Pref') ? (e8Pref(d) - tb) * 0.5 : -tb * 0.3;
  try { const T = e5Track(track), dir = e7Dir(track, T), ref = e7Shares(T, e5Lap(T, e5EraCar(G0.year)).v, dir, 0), fr = ref[0] + ref[1] - ref[2] - ref[3]; aim += clamp(fr * 0.05, -0.02, 0.02); } catch (e) { }
  return clamp(aim, -0.06, 0.06);
}
function e8Aim(e) { if (!WK) return 'auto'; WK.e8aim = WK.e8aim || {}; return WK.e8aim[e.d.id] || 'auto'; }
function e8Shift(G0, d) { if (!e8('e8Bal') || !WK || !WK.e8set) return 0; return WK.e8set[d.id] || 0; }
function e8CarBal(G0, d, t) { return clamp(e7Bal(G0, t) + e8Shift(G0, d), -0.15, 0.15); }
A.e8aim = el => { WK.e8aim = WK.e8aim || {}; WK.e8aim[el.dataset.d] = el.dataset.v; render(); };
function e8AimBtns(e) {
  if (!e8('e8Bal') || !e7('e7Phys')) return '';
  const b = e8CarBal(G, e.d, e.t), aim = e8Aim(e);
  return `<span class="dk-seg" title="Balance aim for set-up runs. Front grip cures understeer, rear grip cures oversteer. Auto = the engineers' pick for this driver and circuit.">${Object.entries(E8_AIM).map(([k, v]) => `<button class="${aim === k ? 'on' : ''}" data-a="e8aim" data-d="${e.d.id}" data-v="${k}">${v}</button>`).join('')}</span><span class="dk-mut" title="Car balance now (team base plus this weekend's set-up). The driver prefers ${e8PrefTxt(e8Pref(e.d))}.">Balance ${b > 0.005 ? '+' : ''}${(b * 100).toFixed(0)} · likes ${e8Pref(e.d) > 0.02 ? 'rear' : e8Pref(e.d) < -0.02 ? 'front' : 'neutral'}</span>`;
}
// practice runs move the set-up towards the aim (set-up runs most)
runPractice = (function (prev) { return function (G0, wk, session, programs) {
  const rows = prev.apply(this, arguments);
  try {
    if (e8('e8Bal') && e7('e7Phys') && wk && rows && rows.forEach) {
      wk.e8set = wk.e8set || {}; wk.e8aim = wk.e8aim || {};
      rows.forEach(r => { const e = r.e; if (!e || !e.d) return; const tb = e7Bal(G0, e.t), aim = wk.e8aim[e.d.id] || 'auto';
        const tgt = aim === 'front' ? 0.06 : aim === 'rear' ? -0.06 : aim === 'neutral' ? clamp(-tb, -0.06, 0.06) : e8Ideal(G0, e.d, e.t, wk.track);
        const cur = wk.e8set[e.d.id] || 0, step = (r.prog === 'setup' ? 0.03 : 0.012) * Math.min(1, (r.laps || 15) / 15) * (0.8 + (e.d.craft || 80) / 400);
        wk.e8set[e.d.id] = cur + clamp(tgt - cur, -step, step); });
    }
  } catch (err) { }
  return rows;
}; })(runPractice);
// lap time: the set-up's effect from the lap model, and the driver's comfort
const E8_LT = new Map();
// the car's numbers as text, for the keys of the lap-time caches
function e8CarKey(G0, t) { try { const k = e5CarOf(G0, t); return [k.m, k.P, k.kD, k.kL, k.mu, k.b, k.h, k.wb, k.wr, k.kc, k.bal].join(':'); } catch (e) { return 0; } }
function e8BalDelta(G0, d, t, track) {
  if (!e7('e7Phys') || !track || !track.base) return 0;
  const tb0 = e7Bal(G0, t), cb = e8CarBal(G0, d, t), tb = Math.round(tb0 * 400) / 400, cq = Math.round(cb * 400) / 400; let dl = 0; // quantised so the cached value never depends on which car asked first
  if (e8('e8Bal') && Math.abs(cb - tb0) > 0.002) {
    const key = trackKey(G0, track) + ':' + (track.base || 90) + ':' + t.id + ':' + Math.round(cb * 400) + ':' + Math.round(tb * 400) + ':' + e8CarKey(G0, t);
    if (!E8_LT.has(key)) { const T = e5Track(track), car = e5CarOf(G0, t), a = e5Lap(T, car).t; car.bal = cq; const b = e5Lap(T, car).t; E8_LT.set(key, clamp((b - a) * track.base / Math.max(1, a), -0.6, 0.6)); if (E8_LT.size > 3000) E8_LT.clear(); }
    dl += E8_LT.get(key);
  }
  if (e8('e8Pref')) dl += Math.abs(cb - e8Pref(d)) * 1.5; // a car that doesn't suit the driver
  return dl;
}
// how far a team's car is from the average car here, in seconds a lap at the standard spread (0 if it has no score)
function e8SpreadLT(G0, track, tid) {
  const S = e5Scores(G0, track); if (!S || !S[tid]) return 0;
  if (S._m == null) { const v = Object.values(S).filter(x => x && x.model != null); Object.defineProperty(S, '_m', { value: v.reduce((a, x) => a + x.model, 0) / Math.max(1, v.length), enumerable: false }); }
  return track.base * (S._m - S[tid].model) * 0.0011;
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.d && c.t && track && (e8('e8Bal') || e8('e8Pref'))) lt += e8BalDelta(G0, c.d, c.t, track);
    if (o && G0 && c && c.d && c.d.e8sick === (G0.year + ':' + G0.round)) lt += 0.3; // racing unwell
    if (o && G0 && c && c.t && track && track.base) { const k = e8TuneY(G0.year, 'spread'); if (k !== 1) lt += e8SpreadLT(G0, track, c.t.id) * (k - 1); }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
// tyre shares follow each car's own balance
hxChain('raceInit', race => {
  if (!race.e7 || !race.e5 || !e8('e8Bal')) return;
  const T = race.e5.T, G0 = race.G;
  race.cars.forEach(c => { if (!c.e7 || !c.e5) return; const b = e8CarBal(G0, c.d, c.t); if (Math.abs(b - c.e7.bal) < 0.002) return; c.e7.bal = b; c.e7.sh = e7Shares(T, c.e5.v, race.e7.dir, b); c.e7.mx = Math.max(...c.e7.sh); });
  const mean = race.cars.reduce((a, c) => a + (c.e7 ? c.e7.mx : 1), 0) / Math.max(1, race.cars.length);
  race.cars.forEach(c => { if (c.e7) c.e7.wm = Math.pow(c.e7.mx / mean, 1.5); });
});
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments);
  try { if (e8('e8Pref') && d) h += `<div class="small" style="margin-top:4px">🎚️ Prefers ${e8PrefTxt(e8Pref(d))}${G && d.team && G.teams[d.team] ? ` · ${esc(G.teams[d.team].name)} is ${e7BalTxt(e7Bal(G, G.teams[d.team]))}` : ''}</div>`; } catch (e) { }
  return h;
}; })(e6EngLine);

// ---------------- balance upgrades ----------------
A.e8balup = el => {
  const me = G.teams[G.player], dir = +el.dataset.v, cost = 2;
  if (G.projects.length >= 3 || me.money < cost || G.round >= G.cal.length) return toast('Not possible right now');
  me.money -= cost; me.spent += cost; G.projects.push({ area: 'chassis', size: 'minor', left: 2, e8b: dir });
  toast(`${dir > 0 ? 'Front-grip' : 'Rear-grip'} balance package started`); autosave(); render();
};
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const pend = (G0.projects || []).filter(p => p.e8b);
  const out = prev.apply(this, arguments);
  try {
    if (!e8('e8BalUp')) return out;
    const B = G0.e8bal && G0.e8bal.y === G0.year ? G0.e8bal : (G0.e8bal = { y: G0.year });
    pend.filter(p => !(G0.projects || []).includes(p)).forEach(p => { const was = B[G0.player] || 0; B[G0.player] = clamp(was + 0.03 * p.e8b, -0.1, 0.1); news(G0, `🎚️ Balance package delivered: the car now has ${p.e8b > 0 ? 'more front grip (less understeer)' : 'more rear grip (less oversteer)'} — ${e7BalTxt(e7Bal(G0, G0.teams[G0.player]))}.`); });
    Object.values(G0.teams).forEach(t => { if (t.id === G0.player) return; const base = e7Bal(G0, t); if (Math.abs(base) > 0.02) B[t.id] = (B[t.id] || 0) - Math.sign(base) * 0.004; }); // rivals work their balance towards neutral
    Object.keys(E5_CS).forEach(k => delete E5_CS[k]); E8_LT.clear();
  } catch (e) { }
  return out;
}; })(applyRaceResult);
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e8('e8BalUp') || !e7('e7Phys')) return h;
  const me = G.teams[G.player], b = e7Bal(G, me), busy = G.projects.length >= 3 || me.money < 2 || G.round >= G.cal.length, run = G.projects.filter(p => p.e8b);
  const card = `<div class="card"><h3>Car balance</h3><div class="big" style="font-size:20px">${b > 0.005 ? '+' : ''}${(b * 100).toFixed(0)}</div><div class="small mut">${e7BalTxt(b)} · − is understeer, + is oversteer. Your drivers prefer: ${myDriversOf(G).map(d => `${esc(d.code || d.name)} ${e8Pref(d) > 0.02 ? 'rear-led' : e8Pref(d) < -0.02 ? 'front-led' : 'neutral'}`).join(', ')}.</div>
    <div class="row" style="margin-top:8px"><button class="sm" data-a="e8balup" data-v="1" ${busy ? 'disabled' : ''}>Front-grip package $2M · 2r</button><button class="sm" data-a="e8balup" data-v="-1" ${busy ? 'disabled' : ''}>Rear-grip package $2M · 2r</button></div>
    <div class="small mut" style="margin-top:4px">Each package moves the balance by 3 points and uses a design-office slot.${run.length ? ` In progress: ${run.map(p => `${p.e8b > 0 ? 'front' : 'rear'} grip (${p.left}r)`).join(', ')}.` : ''}</div></div>`;
  return h.replace(/<\/div>\s*$/, card + '</div>');
}; })(hqCar);

// ---------------- tyre pressure checks (2021+) ----------------
hxChain('raceInit', race => {
  if (!e8('e8Press') || !e7('e7Tyre4') || race.G.year < 2021 || race.sprint || !race.e2 || !race.e2.std) return;
  race.cars.forEach(c => {
    const p = c.e7 ? c.e7.p || 0 : 0; if (p > 0) return; // running above the minimum: no risk
    if (Math.random() < E8_P.press) {
      if (Math.random() < 0.6) race.msg(`🛞 FIA check on the grid: ${c.d.code}'s tyres are below the minimum pressure — the team corrects them before the start`, c.player || c.fav);
      else { race.msg(`🛞 FIA: ${c.d.code}'s starting tyre pressures were below Pirelli's minimum — noted for the stewards`, true); if (race.p3inv) race.p3inv.push({ c, why: 'TYRE PRESSURE BELOW THE MINIMUM', what: 'TYRE PRESSURE', at: race.t + rnd(300, 900), stage: 0, t0: race.t, fixed: 10 }); }
    }
  });
});
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r; if (e.what !== 'TYRE PRESSURE') return null; const pen = !!(e.sec || (e.kind && e.kind !== 'REP'));
  return { fact: 'Starting tyre pressure below the minimum prescribed by the tyre supplier.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B6 (tyres) of the FIA F1 Regulations.`, dec: e2DecTxt(e),
    why: pen ? `The FIA tyre check found car ${x.no}'s starting pressures below the prescribed minimum. The team did not correct them before the start.` : `The measured shortfall was within the measuring tolerance. No further action.` };
}; })(fiaPaper);

// ---------------- aborted starts ----------------
hxChain('raceInit', race => {
  if (!e8('e8Abort') || race.G.year < 1980 || race.sprint || !race.e2 || !race.e2.std || race.laps < 10 || race.e8ab) return;
  race.e8ab = 1; if (Math.random() > E8_P.abort) return;
  const c = pick(race.cars.filter(x => !x.out)); if (!c) return;
  race.laps -= 1; const back = Math.min(...race.cars.map(x => x.dist)) - 16; c.dist = back; c.spin = Math.max(c.spin || 0, 3);
  race.msg(`🚦 START ABORTED — ${c.d.code} stalled on the grid. EXTRA FORMATION LAP: the race is shortened to ${race.laps} laps and ${c.d.code} starts from the back (B5.10)`, true);
});

// ---------------- kerb damage ----------------
const E8_SAUS = new Set(['aut', 'ita', 'mex', 'sgp', 'sau', 'bcn', 'lvg', 'qat']);
function e8Kerbs(T) { if (T.e8k != null) return T.e8k; let n = 0; for (let j = 0; j < T.N; j++) { const r = T.R[j]; if (r < 160 && r <= T.R[(j + 1) % T.N] && r <= T.R[(j - 1 + T.N) % T.N]) n++; } return T.e8k = n; }
hxChain('onLap', (race, c, n) => {
  if (!e8('e8Kerb') || !race.e5 || race.sc || race.vsc || c.out || c.finished || n < 1) return;
  const k = e8Kerbs(race.e5.T), kc = e7Kerb(race.G.year), push = c.mode === 'push' ? 1.6 : c.mode === 'save' ? 0.6 : 1;
  if (Math.random() < 0.0016 * k / 10 * (1.4 - kc) * push) { const d = rnd(0.03, 0.08); c.dmg = Math.min(0.6, (c.dmg || 0) + d); if (c.player || c.fav || d > 0.06) race.msg(`🪨 ${c.d.code} damages the ${pick(['floor', 'floor edge', 'front suspension', 'skid block'])} riding the kerbs`, c.player || c.fav); }
  if (E8_SAUS.has(race.track.id) && race.G.year >= 2000 && Math.random() < 0.0003 * push) { if (Math.random() < 0.4) race.retire(c, 'Launched by a sausage kerb', 'sc'); else { c.spin = Math.max(c.spin || 0, rnd(4, 9)); c.dmg = Math.min(0.6, (c.dmg || 0) + 0.1); race.msg(`🪨 ${c.d.code} is launched by a sausage kerb — lands heavily and carries on`, true); } }
});
hxVal('tlMul', 1, (m, race, c) => { if (e8('e8Kerb') && race.e5) m *= clamp(0.6 + e8Kerbs(race.e5.T) / 25, 0.6, 1.6) * (c.mode === 'push' ? 1.3 : 1); return m; });

// ---------------- weekend illness and late replacements ----------------
hxChain('raceInit', race => {
  if (!e8('e8Ill') || race.sprint || !race.e2 || !race.e2.std || !WK || race.G !== G || WK.e8ill) return;
  WK.e8ill = 1; const G0 = race.G, key = G0.year + ':' + G0.round;
  race.cars.forEach(c => {
    if (Math.random() > E8_P.ill) return;
    if (Math.random() < 0.5) { c.d.e8sick = key; race.msg(`🤒 ${c.d.code} is unwell after qualifying but will race`, true); news(G0, `🤒 ${c.d.name} raced unwell at ${race.track.short}.`); return; }
    e7ResEnsure(G0); const rid = G0.crRes && G0.crRes[c.t.id], d = rid && G0.drivers[rid] && !race.cars.some(x => x.d.id === rid) ? G0.drivers[rid] : null; if (!d) { c.d.e8sick = key; return; }
    const was = c.d; crNum(G0, d); c.d = d; G0.e7sub = G0.e7sub || {}; G0.e7sub[d.id] = G0.year;
    c.dist = Math.min(...race.cars.map(x => x.dist)) - 16;
    race.msg(`🔁 ${was.code} is too ill to race: with the stewards' consent, reserve ${d.name} takes the car and starts from the back (B1.7.2)`, true);
    news(G0, `🔁 ${was.name} fell ill after qualifying at ${race.track.short}; reserve ${d.name} raced instead, from the back of the grid.`);
  });
});
hxChain('raceInit', diceRace);   // Stat Dice Roll: nobody races without a roll (dice.js)

// ---------------- head of strategy ----------------
XP_ROLES.strat = { name: 'Head of Strategy', desc: 'Faster, better calls for your cars on auto: Safety Cars, rain, undercuts' };
ensureXP = (function (prev) { return function (G0) {
  const r = prev.apply(this, arguments);
  try { const X = G0 && G0.xp; if (X && X.staff && !X.staff.strat) { const me = G0.player && G0.teams[G0.player], base = me ? clamp((me.aero + me.chassis) / 2 - 8, 55, 88) : 70; X.staff.strat = makeStaff('strat', base + rnd(-6, 6)); }
    if (X && X.staffMarket && X.staffMarket.length && !X.staffMarket.some(s => s.role === 'strat')) for (let i = 0; i < 3; i++) X.staffMarket.push(makeStaff('strat', rnd(58, 94))); } catch (e) { }
  return r;
}; })(ensureXP);
function e8StratR(G0) { const s = G0 && G0.xp && G0.xp.staff && G0.xp.staff.strat; return s ? s.rating : 70; }
Race.prototype.aiPit = (function (prev) { return function (c) {
  let comp = prev.apply(this, arguments);
  try {
    if (!e8('e8Strat') || !c.player || c.auto === false || !this.G.xp) return comp;
    const r = e8StratR(this.G), S = c.e8 || (c.e8 = {}), left = this.laps - c.laps, wet = comp === 'I' || comp === 'W' || (comp && 'IW'.includes(c.tyre));
    // a weaker strategist is a lap late on Safety Car and weather calls
    if (comp && (this.sc || this.vsc || wet) && S.late !== this.leaderLap && S.lateDone !== (this.sc ? 'sc' : 'x') + this.leaderLap && Math.random() < clamp((80 - r) / 60, 0, 0.5)) { S.late = this.leaderLap; S.lateDone = (this.sc ? 'sc' : 'x') + (this.leaderLap + 1); this.msg(`📋 ${c.t.name} strategy is slow to react — ${c.d.code} stays out a lap too long`, true); return null; }
    // a strong one spots the undercut
    if (!comp && !this.sc && !this.vsc && r > 75 && left > 8 && !this.idealTyre() && this.G.year >= 1982) {
      const ord = raceOrd(this), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null;
      if (a && a.stops <= c.stops && e2Gap(this, a, c) < 1.6 && c.wear > (c.planStop || 0.6) - 0.1 && Math.random() < (r - 75) / 250) { const s = this.slick(c, left); if (s && e2TyreLasts(this, c, s, left)) { this.msg(`📋 ${c.t.name} strategy calls the undercut on ${a.d.code}`, true); return s; } }
    }
    // and calls the rain a lap early
    if (!comp && r > 82 && this.weatherOn && 'SMH'.includes(c.tyre) && this.wetTarget > 0.3 && this.wet > 0.16 && left > 2) return this.wet > 0.5 ? 'W' : 'I';
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);

// ---------------- self-tune: Safety Cars, VSCs and the spread (winning margins) ----------------
function e8TuneY(y, k) { if (!e7('e7Tune')) return 1; const T = CAL_TUNE ? CAL_TUNE[Math.floor(y / 5) * 5] : null; return T && T[k] ? T[k] : 1; }
Race.prototype.startSC = (function (prev) { return function () {
  const k = this.G ? e8TuneY(this.G.year, 'sc') : 1;
  if (k < 1 && !this.sc && !this.red && !this.e8force && Math.random() > k) { this.msg('🟨 Yellow flags — marshals clear it without a Safety Car', false); return; }
  return prev.apply(this, arguments);
}; })(Race.prototype.startSC);
Race.prototype.startVSC = (function (prev) { return function () {
  const k = this.G ? e8TuneY(this.G.year, 'vsc') : 1;
  if (k < 1 && !this.vsc && !this.sc && Math.random() > k) { this.msg('🟨 Yellow flags — marshals clear it without a VSC', false); return; }
  return prev.apply(this, arguments);
}; })(Race.prototype.startVSC);
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  const sc0 = this.sc, vsc0 = this.vsc, r = prev.apply(this, arguments);
  try {
    if (!flag || !this.G || this.sc || this.vsc || sc0 || vsc0 || !this.rules || !this.rules.sc || this.chequered) return r;
    const k = e8TuneY(this.G.year, 'sc'), kv = e8TuneY(this.G.year, 'vsc');
    if (k > 1 && Math.random() < (k - 1) * 0.5) { this.e8force = 1; this.startSC(); this.e8force = 0; }
    else if (kv > 1 && this.rules.vsc && Math.random() < (kv - 1) * 0.5) this.startVSC();
  } catch (e) { }
  return r;
}; })(Race.prototype.retire);

// ----------------------------------------------------------------- [section: raceend.js]
// ===================== Race over when nobody is left running =====================
// If every car has retired before the chequered flag (the last runner drops out), the race used to keep going with an
// empty track until the long safety time-out. Now race control shows the chequered flag at once: the cars are
// classified on laps completed (those who covered 90% of the leader's laps are classified, Art. B2.5.5), and points are scaled to the share of the distance the leader completed (Art. A2.2.1: fewer than two
// laps — no points; under 25%, 25–50%, 50–75% — the reduced scales; 75% or more — full points).
Race.prototype.step = (function (prev) { return function (dt) {
  const r = prev.apply(this, arguments);
  if (!this.done && !this.chequered && this.cars.length && !this.elim && this.cars.every(c => c.out || c.finished)) reEnd(this);
  return r;
}; })(Race.prototype.step);
function reEnd(race) {
  const lead = Math.max(0, ...race.cars.map(c => c.laps || 0)), sched = race.laps0 || race.laps;
  race.reEnd = { lead, sched };
  race.chequered = true; race.flag = 'chq'; race.sc = 0; race.vsc = 0; race.red = null;
  race.msg(`🏁 CHEQUERED FLAG — no cars left running after ${lead} of ${sched} laps. The race is over; drivers are classified on laps completed`, true);
  race.finish();
}
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  if (!was && this.reEnd && this.result) {
    const L = this.reEnd.lead, need = Math.max(1, Math.ceil(L * 0.9));
    this.result.forEach(x => { if (x.out && x.laps >= need && L >= 1) { x.outWhy = x.out; x.out = null; x.cls = true; } });
  }
  return r;
}; })(Race.prototype.finish);
// points on the scale of laps completed
const RE_SCALE = [0.25, 0.5, 0.75];
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    if (!race || !race.reEnd || race.sprint) return out;
    const { lead: L, sched } = race.reEnd, f = L / Math.max(1, sched), col = fiaPtsCol(L, f);
    const S = G0.results[G0.results.length - 1]; if (!S || !S.rows) return out;
    S.rows.forEach(x => { const rr = race.result.find(y => y.id === x.id); if (rr && rr.cls) x.cls = rr.outWhy; });
    if (fiaOn(G0) && (fiaStdPts(G0.rules && G0.rules.points) || fiaPast(G0))) return out; // the FIA module already applied A2.2.1
    if (col === 3) return out;
    const P = (G0.rules && G0.rules.points) || POINTS, table = col < 0 ? [] : P.map(p => Math.round(p * RE_SCALE[col] * 2) / 2);
    fiaRepoint(G0, S.rows, table);
    S.fiaCol = null; S.reScale = col; S.rePT = table;
    news(G0, col < 0 ? '📕 Every car retired before two laps were completed — no points awarded.' : `📕 Every car retired with ${Math.round(f * 100)}% of the distance completed — points awarded at ${RE_SCALE[col] * 100}% (scale by laps completed, Art. A2.2.1).`);
  } catch (e) { console.error('race end points', e); }
  return out;
}; })(applyRaceResult);
FIA_APPLIED['B2.5.5'] = 'Race classification by complete laps; a race in which every car retires ends at once and the cars covering 90% of the leader\'s laps are classified.';

// ----------------------------------------------------------------- [section: eng9.js]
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
const e9on = simOn;
const e9F = race => { if (race._e9fT === race.t && race._e9f) return race._e9f; race._e9fT = race.t; return race._e9f = { wake: e9on('e9Wake'), d2: e9on('e92D'), en: e9on('e9Energy'), ty: e9on('e9Tyre'), heat: e5Heat() }; };

// ---------------- seeded, deterministic simulation ----------------
function e9HashU(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
function e9Mulberry(a) { const st = { a: a | 0 }; const f = function () { let a = st.a = (st.a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.st = st; return f; }
function e9RngAt(a) { const f = e9Mulberry(0); f.st.a = a | 0; return f; } // continue a stream from a saved state (background skipping, resumed races)
function e9GameSeed(G0) { if (!G0) return 1; if (G0.e9seed == null) G0.e9seed = Math.floor(E9_RAND0() * 1e9); return G0.e9seed; }
// (WK.salt: set while one of several short races of a weekend starts, so that each has its own luck)
function e9SeedOf(G0, tag) { return e9HashU(e9GameSeed(G0) + ':' + G0.year + ':' + G0.round + ':' + tag + (WK && WK.salt ? ':' + WK.salt : '')); }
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
    this.e9acc -= E9_DT; for (const c of this.cars) { const q = recOf(c); q.pace0 = q.pace; q.pace = c.dist; q.pit0 = c.pitT; if (c.e9) { c.e9.yo = c.e9.yp; c.e9.yp = c.e9.y; } }
    const r0 = Math.random; Math.random = this.e9rng; try { prev.call(this, E9_DT); } finally { Math.random = r0; this.e9st = this.e9rng.st.a; }
  }
}; })(Race.prototype.step);
// The screen shows the cars between the fixed steps. A step gives a car one speed for a quarter of a second, so a straight line
// between two steps would change speed in jerks; the curve below runs from the middle of the step before the last one to the
// middle of the last one, and its speed never jumps.
const e9Glide = (d0, d1, d2, a) => d0 * (1 - a) * (1 - a) / 2 + d1 * (0.5 + a - a * a) + d2 * a * a / 2;
drawRace = (function (prev) { return function () {
  const R = RACE; if (!R || !R.e9rng || !R.started || R.done) return prev.apply(this, arguments);
  const a = clamp(R.e9acc / E9_DT, 0, 1), saved = [], near = (x, y) => x != null && y >= x && y - x < R.L * 0.25;
  for (const c of R.cars) {
    const q = recOf(c), d = c.dist, y = c.e9 ? c.e9.y : null, t = c.pitT; if (c.out || !near(q.pace, d)) continue;
    saved.push([c, d, y, t]); const full = near(q.pace0, q.pace) && !(t > 0) && !(q.pit0 > 0);
    c.dist = full ? e9Glide(q.pace0, q.pace, d, a) : q.pace + (d - q.pace) * a;
    if (c.e9 && c.e9.yp != null) c.e9.y = full && c.e9.yo != null ? e9Glide(c.e9.yo, c.e9.yp, y, a) : c.e9.yp + (y - c.e9.yp) * a;
    if (t > 0 && q.pit0 > t) c.pitT = q.pit0 + (t - q.pit0) * a;   // along the pit lane
  }
  try { return prev.apply(this, arguments); } finally { saved.forEach(([c, d, y, t]) => { c.dist = d; c.pitT = t; if (y != null) c.e9.y = y; }); }
}; })(drawRace);
// the start (AI tyre choices), qualifying and practice run from their own seeds
if (A.startrace) { const _e9sr = A.startrace; A.startrace = function () { if (!e9on('e9Seed') || !G || !WK) return _e9sr.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'start:' + WK.stage)), () => _e9sr.apply(this, args)); }; }
{ const E9_QL = QualiLive; QualiLive = class extends E9_QL {
  constructor(G0, wk, list, opts) { const on = e9on('e9Seed'), rng = on ? e9Mulberry(e9SeedOf(G0, 'q:' + (opts && opts.label) + ':' + (wk && wk.stage))) : null, r0 = Math.random; if (on) Math.random = rng; try { super(G0, wk, list, opts); } finally { Math.random = r0; } this.e9rng = rng; }
  step(dt) { if (!this.e9rng) return super.step(dt); const r0 = Math.random; Math.random = this.e9rng; try { return super.step(dt); } finally { Math.random = r0; } }
}; }
// practice too; a session you watch keeps its own row of numbers from start to finish, so it is the session you would have got by skipping it
runPractice = (function (prev) { return function (G0, wk, session) { if (!e9on('e9Seed') || !G0) return prev.apply(this, arguments); const args = arguments; return e9With((FP_HELD && FP_HELD.e9rng) || e9Mulberry(e9SeedOf(G0, 'fp' + session + (FP_HELD ? ':end' : ''))), () => prev.apply(this, args)); }; })(runPractice);
fpWatch = (function (prev) { return function (G0, wk, session) { if (!e9on('e9Seed') || !G0) return prev.apply(this, arguments); const args = arguments, rng = e9Mulberry(e9SeedOf(G0, 'fp' + session)), F = e9With(rng, () => prev.apply(this, args)); F.e9rng = rng; return F; }; })(fpWatch);
FPLive.prototype.step = (function (prev) { return function (dt) { return this.e9rng ? e9With(this.e9rng, () => prev.call(this, dt)) : prev.call(this, dt); }; })(FPLive.prototype.step);
// the rest of the weekend and the season flow (weather, AI choices, development between races) too
startWeekend = (function (prev) { return function () { if (!e9on('e9Seed') || !G) return prev.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'weekend')), () => prev.apply(this, args)); }; })(startWeekend);
applyRaceResult = (function (prev) { return function (G0) { if (!e9on('e9Seed') || !G0) return prev.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G0, 'result:' + (args[1] && args[1].sprint ? 's' : 'r'))), () => prev.apply(this, args)); }; })(applyRaceResult);
if (A.autorace) { const _e9ar = A.autorace; A.autorace = function () { if (!e9on('e9Seed') || !G || !WK) return _e9ar.apply(this, arguments); const args = arguments; return e9With(e9Mulberry(e9SeedOf(G, 'auto:' + WK.stage)), () => _e9ar.apply(this, args)); }; }
// things that only run while a screen is open must not use the race's random numbers
['e3Predict', 'bcComm', 'bcRadio', 'bcSample', 'bcFinish', 'bcReset'].forEach(n => { if (typeof window[n] === 'function') { const f = window[n]; window[n] = function () { const r = Math.random; Math.random = E9_RAND0; try { return f.apply(this, arguments); } finally { Math.random = r; } }; } });
A.e9seed = () => { const v = prompt('Game seed (a whole number). The same seed and the same choices give the same races.', G.e9seed); if (v == null) return; const n = parseInt(v, 10); if (isFinite(n)) { G.e9seed = Math.abs(n) % 1e9; toast('Seed set: ' + G.e9seed); render(); } };
simPanel = (function (prev) { return function () { const h = prev.apply(this, arguments); return typeof h === 'string' && G ? h + `<div class="small" style="margin-top:6px">🎲 Game seed: <b>${e9GameSeed(G)}</b> <button class="sm" data-a="e9seed">Change</button> — with the seeded simulation on, every session comes from this seed, the season and the round.</div>` : h; }; })(simPanel);

// ---------------- track data for the new models ----------------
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
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0) return m;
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
        if (c.drsOn && e9DrsK(y) && e2InZone(race, e2Frac(race, c))) m *= 1 + e9DrsK(y) * 0.25 * T.sw[j]; // DRS
      }
    }
  }
  if (X.yieldT > race.t) m *= 0.97; // forced to give way at a corner
  if (X.bat && T.brk[j] && race.t - X.bat.t0 < 12) m *= 1 + 0.05 * ((c.d.craft || 80) / 85); // braking later on the attack
  // energy: battery deployment and clipping
  if (F.en && race.e9en && race.e9en.P) m *= X.boost ? (1 + race.e9en.k * X.boost * T.sw[j]) / race.e9en.norm : 1 / race.e9en.norm;
  return m;
});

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
      if (inside ? nose > -5.5 : nose > 1) { Aa.yieldT = race.t + 1.2; if (!e10on('e10Contact') && Math.random() < 0.004 * (2 - ((c.d.craft || 80) + (a.d.craft || 80)) / 200)) simCollision(race, c, a); }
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
      if ((Aa.cov || -99) < race.t - 8 && Math.random() < 0.3 * ((a.d.craft || 80) / 85) * (a.e2 && a.e2.hard ? 1.5 : 1) * e11Def(a.d)) { Aa.tgt = clamp(Aa.y + s * 2.5, -5.5, 5.5); Aa.tu = race.t + 2.5; Aa.cov = race.t; } // the defender covers (once)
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
hxVal('lapDelta', 0, (a, race, c) => {
  const X = e9C(c);
  if (e9on('e9Energy')) {
    if (!race.refuel && X.kgLap) a += X.fuel * 0.03 * (race.track.base || 90) / 90 - 2.0 * (1 - c.laps / race.laps); // fuel weight replaces the old fixed fuel term
    if (race.e9en && race.e9en.P) { if (c.ers === 'overtake' && c.battery > 0) a += 0.35 * ersK(race, c).dmul; if (c.ers === 'harvest') a -= 0.25; } // the battery now works along the lap
  }
  // tyre model 2.0: thin tread and hot pressures, instead of the fixed cliff
  if (e9on('e9Tyre') && e5Heat() && c.e5 && 'SMH'.includes(c.tyre)) {
    a -= Math.max(0, c.wear - 0.8) * 30;
    a += c.wear > 0.7 ? Math.pow((c.wear - 0.7) / 0.3, 2) * 1.2 : 0;
    const over = e9HotPsi(race, c) - e9OptPsi(race, c); if (over > 0.8) a += Math.min(0.6, (over - 0.8) * 0.06);
  }
  return a;
});

// ---------------- tyre model 2.0 ----------------
function e9OptPsi(race, c) { const y = race.G.year; return (y >= 2011 ? 22 : 18) + 2.3; }
function e9HotPsi(race, c) { const y = race.G.year, p0 = (y >= 2011 ? 22 : 18) + ((c.e7 && c.e7.p) || 0) * 1.2; return p0 + ((c.e5 ? c.e5.tc : 90) - 25) * 0.03; }
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); if (!e9on('e9Tyre') || !c.e9) return r; return r * clamp(c.e9.r || 1, 0.7, 1.8); }; })(Race.prototype.wearRate);
// pit wall: battery and hot pressures in the tyre tooltip
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments); if (!h || !c) return h;
  try {
    const R = RACE; if (!R) return h;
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

// ----------------------------------------------------------------- [section: eng10.js]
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
const e10on = simOn;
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
  let h = 0; for (const c of this.cars) h = (h * 31 + (c.dist * 8 | 0) + (c.out ? 7 : 0) + (c.finished ? 13 : 0) + (c.laps | 0) + (c.finishT * 8 | 0)) | 0; // finishT too: at the flag the time penalties are added to it
  if (this._e10o && this._e10o.h === h) return this._e10o.o.slice();
  const o = prev.apply(this, arguments); this._e10o = { h, o: o.slice() }; return o;
}; })(Race.prototype.order);
// "sim to finish" in slices, and idle-time catch-up while watching
if (A.simend) { const _e10se = A.simend; A.simend = function () {
  if (!e10on('e10Speed') || !RACE || !RACE.started) return _e10se.apply(this, arguments);
  const R = RACE; const slice = () => { if (RACE !== R || R.done) return; const t0 = performance.now(); let n = 0; while (!R.done && performance.now() - t0 < 25 && n++ < 4000) R.step(0.25); R.events = []; if (!R.done) setTimeout(slice, 0); };
  slice();
}; }
(function e10Idle() {
  if (typeof requestIdleCallback !== 'function') return;
  const tick = dl => { try { if (e10on('e10Speed') && RACE && RACE.started && !RACE.done && (window.SIMDEBT || 0) > 0 && !PAUSED) { while ((window.SIMDEBT || 0) > 0 && dl.timeRemaining() > 2 && !RACE.done) { RACE.step(0.25); window.SIMDEBT -= 0.25; } } } catch (e) { } requestIdleCallback(tick, { timeout: 500 }); };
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
  const key = trackKey(G0, track) + ':' + (track.base || 90); if (E10_TW[key]) return E10_TW[key];
  let w = { brk: 0.34, ent: 0.33, trc: 0.33 };
  try { const T = e5Track(track), v = e5Lap(T, e5EraCar(G0.year)).v, N = T.N; let b = 0, f = 0, s = 0; for (let j = 0; j < N; j++) { const dt = T.ds / v[j]; if (v[(j + 1) % N] < v[j] * 0.97) b += dt; else if (T.R[j] < 90) s += dt; else if (T.R[j] < 400) f += dt; } const t = b + f + s || 1; w = { brk: b / t, ent: f / t, trc: s / t }; } catch (e) { }
  return E10_TW[key] = w;
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.d && track && track.base && e10on('e10Drv')) { const S = e10Skills(c.d), W = e10TrackW(G0, track), p = c.d.pace || 80; lt -= track.base * 0.0006 * 0.8 * (W.brk * (S.brk - p) + W.ent * (S.ent - p) + W.trc * (S.trc - p)); }
    if (o && G0 && track && track.id && e7('e7Tune')) { const T = CAL_TUNE ? CAL_TUNE[Math.floor(G0.year / 5) * 5 + '@' + track.id] : null; if (T && T.lt) lt *= T.lt; } // per-circuit lap time from Calibration 2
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
function e10StratR(G0, t) { if (G0.player && t.id === G0.player) return e8StratR(G0); if (!e10on('e10Rival')) return 75; return e10Staff(G0).t[t.id] ? e10Staff(G0).t[t.id].strat : 75; }
applyRaceResult = (function (prev) { return function (G0) {
  const out = prev.apply(this, arguments);
  try {
    if (e10on('e10Rival') && G0.player && G0.round % 4 === 2) { // a rival hires from the engineer market
      const L = e7Mkt(G0); if (L.length > 3) { const k = L.reduce((b, x, i) => x.rating > L[b].rating ? i : b, 0), c = L[k], rivals = rivalTeams(G0), t = rivals[Math.floor(e7R(G0.year + ':' + G0.round + ':rh') * rivals.length)];
        if (t) { L.splice(k, 1); const ds = Object.values(G0.drivers).filter(d => d.team === t.id), d = ds.sort((a, b) => e7EngRating(G0, a) - e7EngRating(G0, b))[0]; if (d && G0.e6eng) G0.e6eng[d.id] = { name: c.name, style: c.style, yrs: 0, rating: c.rating, team: t.id, hired: true }; news(G0, `🎧 ${t.name} sign race engineer ${c.name} (${c.rating})${d ? ` for ${d.name}` : ''}.`); } }
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
hqTeam = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !e10on('e10Rival')) return h;
  try {
    const S = e10Staff(G), rows = rivalTeams(G).map(t => { const ds = Object.values(G.drivers).filter(d => d.team === t.id); const er = ds.length ? Math.round(ds.reduce((a, d) => a + e7EngRating(G, d), 0) / ds.length) : '—'; return `<tr><td>${esc(t.name)}</td><td style="text-align:right">${S.t[t.id] ? S.t[t.id].strat : '—'}</td><td style="text-align:right">${er}</td></tr>`; }).join('');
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
    recOf(c).predicted = P.map(x => ({ k: x.k, pos: posOf(x.T) }));
  } catch (e) { }
});

// ---------------- height profiles for every circuit ----------------
e5TrackExtra = (function (prev) { return function (track, N, ds) {
  let ex = prev.apply(this, arguments);
  try {
    if (!e10on('e10Elev') || !simC('e8Elev') || !simC('e7Phys')) return ex;
    const id = String(track.geoKey || track.id).split('@')[0], street = E3_STREET.has(id);
    if (!ex || !ex.gr) { // a generated profile: gentle on street circuits, bigger on old road circuits
      const r = i => e7R(id + ':z' + i), amp = street ? 3 + r(0) * 5 : (String(track.era || '') === 'current' ? 6 + r(0) * 18 : 12 + r(0) * 35), K = 4 + Math.floor(r(1) * 3), W = [];
      for (let i = 0; i < K; i++) W.push([i / K + (r(10 + i) - 0.5) * 0.08, (r(20 + i) - 0.5) * 2 * amp]); W[0] = [0, 0];
      W.sort((a, b) => a[0] - b[0]);
      ex = Object.assign(ex || {}, e8Heights(W, N, ds), { gen: 1 });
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
  if (!c.e10) c.e10 = { st: { eng: 0, gbx: 0, hyd: 0, cool: 0, ers: 0 }, n: 0 };
  const T = race.e9t;
  const air = race.e3 ? race.e3.air : 22, street = E3_STREET.has(race.track.id), kerbs = race.e5 ? e8Kerbs(race.e5.T) : 10;
  let slow = 0; if (T) { let n = 0; for (let j = 0; j < T.cor.length; j++) if (T.cor[j] > 0.6) n++; slow = n / T.cor.length; }
  const push = c.mode === 'push' ? 1.3 : c.mode === 'save' ? 0.8 : 1, E9 = c.e9 || {};
  return { eng: push * (1 + Math.max(0, air - 28) * 0.02), gbx: (0.75 + slow * 1.2) * (0.8 + kerbs / 50), hyd: (street ? 1.4 : 1) * (0.8 + kerbs / 40), cool: (1 + Math.max(0, air - 26) * 0.05) * (1 + (E9.loss || 0) * 1.5) * (1 + slow * 0.8) / (c.mode === 'save' ? 1.15 : 1), ers: race.G.year >= 2009 ? (c.ers === 'overtake' ? 1.4 : c.ers === 'harvest' ? 0.8 : 1) * (race.G.year >= 2026 ? 1.2 : 1) : 0 };
}
hxChain('onLap', (race, c) => {
  if (!e10on('e10Rel') || c.out || c.finished) return; const S = e10Stress(race, c), X = c.e10; X.n++; for (const k in S) X.st[k] += S[k]; X.last = S;
  if (c.player && S.cool > 1.45 && !X.warn) { X.warn = 1; radio(race, c, 'Engine temperatures are high. Can we lift and coast?', [['Lift and coast', 'e2save'], ['Keep pushing', 'e2push']]); }
});
hxVal('relMul', 1, (m, race, c) => {
  if (!e10on('e10Rel') || !c.e10 || !c.e10.last) return m;
  const S = c.e10.last; let f = 0, w = 0; for (const k in E10_PART) { if (k === 'ers' && race.G.year < 2009) continue; f += E10_PART[k][1] * S[k]; w += E10_PART[k][1]; }
  return m * clamp(f / (w || 1), 0.4, 2.5);
});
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
hxMul('speedMul', (m, race, c, dt) => {
  if (m === 0 || race.sc || race.vsc || race.red) return m;
  const j = c._e9j != null ? c._e9j : (race.e5 ? e5Idx(race, c) : -1); if (j < 0) return m;
  if (race.e10w && e10on('e10Wx') && race.wet > 0.03) { const d = race.e10w.dev[j]; m *= 'IW'.includes(c.tyre) ? 1 + d * 0.08 : 1 - d * 0.25; }
  // marbles: off the racing line late in the race
  if (e10on('e10Marb') && c.e9 && race.e9t && race.e10mb > 0.05) { const off = Math.abs(c.e9.y - race.e9t.line[j]) - 2; if (off > 0) { m *= 1 - race.e10mb * 0.05 * Math.min(1, off / 2); recOf(c).passKick = race.t + 2; } else if (recOf(c).passKick > race.t) m *= 1 - race.e10mb * 0.012; }
  return m;
});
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
    const misjudge = fresh && Math.random() < 0.012 * (2 - ((a.d.craft || 80) + (c.d.craft || 80)) / 200) * (1 + race.wet) * ((e11Agg(a.d) + e11Agg(c.d)) / 2);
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
  const h = prev.apply(this, arguments); if (!h || !e10on('e10Share') || !WK || !WK.entries) return h;
  const m = WK.entries.find(x => x.t.id === e.t.id && x.d.id !== e.d.id); if (!m) return h;
  return h + `<button class="sm" data-a="e10copy" data-d="${e.d.id}" data-v="${m.d.id}" title="Use ${esc(m.d.name)}'s set-up direction and some of the set-up work. Costs time if your driver likes a different balance.">Copy ${esc(m.d.code || m.d.name)}'s set-up</button>`;
}; })(e8AimBtns);

// ---------------- plank wear checks ----------------
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  try {
    if (was || !e10on('e10Plank') || this.G.year < 1995 || !this.result || !this.e5 || !this.e2 || !this.e2.std) return r;
    const T = this.e5.T, kerbs = e8Kerbs(T), street = E3_STREET.has(this.track.id);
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
    if (c.player) radio(race, c, `Pressure dropping on the ${X.leak.tyre}. Slow puncture.`, [['Box now', 'box'], ['Nurse it', 'e10nurse']]);
    else if (c.fav) race.msg(`⚠️ ${c.d.code}: tyre sensors show a slow puncture (${X.leak.tyre})`, false);
    if (c.auto && !c.player && left > 3 && left * X.leak.rate > 5) c.pitReq = race.slick(c, left) || c.tyre;
  }
  if (X.leak) {
    X.leak.psi += X.leak.rate * (c.mode === 'save' ? 0.5 : 1);
    if (X.leak.psi > 7) { X.leak = null; if (Math.random() < 0.3) race.retire(c, 'Tyre failure (slow puncture)', 'vsc'); else { c.spin = Math.max(c.spin || 0, rnd(15, 25)); c.pitReq = c.pitReq || race.slick(c, left) || c.tyre; race.msg(`💥 ${c.d.code}'s tyre gives up — the slow puncture became a flat`, true); } }
  }
});
hxChain('onPit', (race, c) => { if (c.e10) c.e10.leak = null; });
hxVal('lapDelta', 0, (a, race, c) => { if (c.e10 && c.e10.leak) a += c.e10.leak.psi * 0.18; return a; });
radioAction = (function (prev) { return function (race, id, act) { const r = radioMsg(race, id); if (!r || act !== 'e10nurse') return prev.apply(this, arguments); r.actions = null; r.answer = act; r.c.mode = 'save'; radio(race, r.c, 'Copy, I\'ll go easy on it.'); }; })(radioAction);
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments) || ''; if (!c) return h;
  try {
    if (c.e10 && c.e10.leak) h += ` <span class="e9bt" style="color:#EF4444" title="Slow puncture: ${c.e10.leak.tyre} down ${c.e10.leak.psi.toFixed(1)} psi">⚠ ${c.e10.leak.tyre} −${c.e10.leak.psi.toFixed(1)}psi</span>`;
    if (!(RACE && RACE.short) && e10on('e10Pred') && !(RACE && RACE.short) && recOf(c).predicted && recOf(c).predicted.length) h += ` <span class="e9bt" style="color:#EAB308" title="Head of Strategy: predicted finishing position for each plan (simulated forward)">📋 ${recOf(c).predicted.map(x => `${x.k.replace('Box → ', 'box ')} P${x.pos}`).join(' · ')}</span>`;
  } catch (e) { }
  return h;
}; })(e5TempTxt);

// ---------------- calibration 2 (used by calib.html) ----------------
// one race weekend with the simulated and the real pole time (the real one from the history data)
if (A.startrace) { const _e10sr = A.startrace; A.startrace = function () {
  try { if (WK && WK.stage === 'grid') { const Q = WK.Q, top = Q && Q.top; const t = top && top.length ? Math.min(...top.map(r => r.t).filter(x => x != null)) : null; let real = null; try { const R = hxRound(G, G.round); real = R && R.p ? R.p[0] : null; } catch (e) { } WK.e10pole = { sim: isFinite(t) ? t : null, real, track: WK.track.id, short: WK.track.short }; } } catch (e) { }
  return _e10sr.apply(this, arguments);
}; }
// calRunRace leaves the weekend before we can read it: keep the last pole on the game object
{ const prev = calRunRace; calRunRace = function () { let pole = null; const _f = finishRace; finishRace = function () { try { pole = WK && WK.e10pole ? Object.assign({}, WK.e10pole) : null; } catch (e) { } return _f.apply(this, arguments); }; let r; try { r = prev.apply(this, arguments); } finally { finishRace = _f; } r.pole = pole; return r; }; }
// per-circuit multipliers from the self-tune
const e10TuneC = (race, k) => { if (!e7('e7Tune') || !race || !race.G) return 1; const T = CAL_TUNE ? CAL_TUNE[Math.floor(race.G.year / 5) * 5 + '@' + race.track.id] : null; return T && T[k] ? T[k] : 1; };
hxVal('crashMul', 1, (m, race, c) => m * e10TuneC(race, 'dnf'));
hxVal('relMul', 1, (m, race, c) => m * e10TuneC(race, 'dnf'));
hxMul('passMul', (m, race, c, a) => { if (m === Infinity || m === 0) return m; return m * e10TuneC(race, 'ps'); });

// ----------------------------------------------------------------- [section: eng11.js]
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
const e11on = simOn;
Object.assign(FIA_APPLIED, { 'C4.1': 'Minimum weight: a car found under the minimum weight after the race is disqualified.', 'C6.6.2': 'Fuel sample: at least one litre must be available for sampling after the race.' });

// ---------------- racing character ----------------
function e11Char(d) {
  const r = i => e7R(d.id + ':ch' + i), cr = ((d.craft || 80) - 80) / 40, cs = ((d.cons || 80) - 80) / 40;
  return { agg: clamp(0.5 + (r(1) - 0.5) * 0.8 + cr * 0.15, 0, 1), def: clamp(0.5 + (r(2) - 0.5) * 0.8 + cr * 0.2, 0, 1), risk: clamp(0.5 + (r(3) - 0.5) * 0.8 - cs * 0.3, 0, 1) };
}
function e11Agg(d) { return e11on('e11Char') ? 0.5 + e11Char(d).agg : 1; }
function e11Def(d) { return e11on('e11Char') ? 0.6 + 0.8 * e11Char(d).def : 1; }
hxMul('passMul', (m, race, c, a) => { if (m === Infinity || m === 0 || !e11on('e11Char')) return m; return m * (0.7 + 0.6 * e11Char(c.d).agg) / (0.8 + 0.4 * e11Char(a.d).def); });
hxVal('crashMul', 1, (m, race, c) => e11on('e11Char') ? m * (0.75 + 0.5 * e11Char(c.d).risk) : m);
const e11Word = (v, lo, mid, hi) => v < 0.35 ? lo : v > 0.65 ? hi : mid;
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments); if (!e11on('e11Char') || !d) return h;
  const C = e11Char(d); return `<div class="dp-sh" style="margin-top:8px">RACING CHARACTER</div><div class="small">${e11Word(C.agg, 'Patient', 'Opportunist', 'Aggressive')} attacker · ${e11Word(C.def, 'Gives room', 'Firm defender', 'Hard defender')} · ${e11Word(C.risk, 'Low risk', 'Calculated risk', 'Risk-taker')}</div>` + h;
}; })(e6EngLine);

// ---------------- Plan A, B and C ----------------
function e11Plans(race, c) {
  const left = race.laps - c.laps; if (left < 4) return null;
  const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':plan:' + c.d.id + ':' + c.laps)), r = e10StratR(race.G, c.t), n = r >= 85 ? 16 : r >= 70 ? 12 : 8;
  const lasts = (t, laps) => TYRES[t] && TYRES[t].wear * (0.5 + race.track.wear) * (1.35 - c.d.tyre / 150) * (race.rules.wearMul || 1) * laps < (e12on('e12Plan') ? 0.72 : 0.9); // the full tyre model (4.3) knows the cliff starts near 70%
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
    if (!c.player && !this.sc && !this.vsc && e13CommitOn(this)) { const r = e13CommitPit(this, c, comp, want, left); if (r !== undefined) return r; }
    const follow = (c.player && c.e11.choice) || this.sc || this.vsc; // AI cars re-plan around Safety Cars; between them their own wear-based stops stand
    if (follow && next != null && c.laps >= next && !comp) { const t = want.tyres[want.at.indexOf(next)] || this.slick(c, left) || c.tyre; if (c.player || c.fav) this.msg(`📋 ${c.d.code}: Plan ${want.k} — boxing for ${TYRES[t].name}s`, false); return t; }
    if (comp && want.tyres.length && follow) { const t = want.tyres[0]; if (t && TYRES[t]) return t; }
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
A.e11plan = el => { const R = RACE; if (!R) return; const c = R.cars.find(x => x.d.id === el.dataset.d); if (!c) return; c.e11 = c.e11 || {}; c.e11.choice = el.dataset.v; c.auto = true; R.msg(`📋 ${c.d.code} switches to Plan ${el.dataset.v}`, false); updateRaceUI(); };
e5TempTxt = (function (prev) { return function (c) {
  let h = prev.apply(this, arguments) || ''; if (!c || !e11on('e11Plan') || !c.player || !c.e11 || !c.e11.plans || (RACE && RACE.short)) return h;
  h = h.replace(/ <span class="e9bt" style="color:#EAB308"[^]*?<\/span>/, ''); // the plans replace the two-option prediction
  const ch = c.e11.choice || 'A';
  return h + ` <span class="e9bt" style="color:#EAB308" title="Head of Strategy: whole plans simulated forward, best first. Click to follow one (auto strategy).">📋 ${c.e11.plans.slice(0, 3).map(p => `<a data-a="e11plan" data-d="${c.d.id}" data-v="${p.k}" style="cursor:pointer;${p.k === ch ? 'text-decoration:underline;font-weight:700' : ''}">${p.k}: ${e11PlanTxt(p)}</a>`).join(' · ')}</span>`;
}; })(e5TempTxt);

// ---------------- ride height and wing level ----------------
const E11_LV = { '-1': 'Low', 0: 'Mid', 1: 'High' };
const e11GE = y => (y >= 1978 && y <= 1982) || y >= 2022; // ground-effect cars: ride height matters most
function e11Set(e) {
  if (!WK) return { wg: 0, rh: 0 }; WK.e11s = WK.e11s || {}; const id = e.d.id;
  if (!WK.e11s[id]) { const t = WK.track, street = E3_STREET.has(t.id); WK.e11s[id] = { wg: (t.pw || 0.5) > 0.62 ? -1 : (t.df || 0.5) > 0.65 ? 1 : 0, rh: street ? 1 : (t.wear || 0.5) < 0.45 ? -1 : 0 }; }
  return WK.e11s[id];
}
const e11Locked = () => WK && G && G.year >= 2003 && (WK.stage === 'grid' || WK.stage === 'race');
A.e11set = el => { if (e11Locked() && !confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.e11s = WK.e11s || {}; const s = e11Set({ d: { id: el.dataset.d } }); s[el.dataset.k] = +el.dataset.v; if (e11Locked()) { WK.pfPit = WK.pfPit || {}; WK.pfPit[el.dataset.d] = 1; } render(); };
function e11SetBtns(e) {
  if (!e11on('e11Setup') || !e7('e7Phys') || !WK) return ''; const s = e11Set(e);
  const seg = (k, lab) => `<span class="dk-mut" style="margin-left:6px">${lab}</span>${[-1, 0, 1].map(v => `<button class="${s[k] === v ? 'on' : ''}" data-a="e11set" data-d="${e.d.id}" data-k="${k}" data-v="${v}">${E11_LV[v]}</button>`).join('')}`;
  return `<span class="dk-seg" title="Wing: more is quicker in corners, slower on the straights. Ride height: lower is faster${e11GE(G.year) ? ' (a lot, with ground-effect cars)' : ''} but bottoms out on bumps and wears the plank. Locked by parc fermé after qualifying from 2003.">${seg('wg', 'Wing')}${seg('rh', 'Ride')}</span>`;
}
e8AimBtns = (function (prev) { return function (e) { return (prev.apply(this, arguments) || '') + e11SetBtns(e); }; })(e8AimBtns);
const E11_LT = new Map();
function e11SetDelta(G0, d, t, track) {
  if (!e11on('e11Setup') || !e7('e7Phys') || !WK || WK.track !== track) return 0;
  const s = e11Set({ d }), key = trackKey(G0, track) + ':' + (track.base || 90) + ':' + t.id + ':' + s.wg + ':' + s.rh + ':' + e8CarKey(G0, t);
  if (!E11_LT.has(key)) {
    let dl = 0;
    try { const T = e5Track(track), car = e5CarOf(G0, t), a = e5Lap(T, car).t, ge = e11GE(G0.year) ? 1.6 : 1; car.kL *= (1 + 0.07 * s.wg) * (1 - 0.04 * s.rh * ge); car.kD *= 1 + 0.06 * s.wg; dl = (e5Lap(T, car).t - a) * track.base / Math.max(1, a);
      const street = E3_STREET.has(track.id); let comp = 0; if (T.kz) for (let j = 0; j < T.N; j++) if (T.kz[j] > 0.0008) comp++;
      if (s.rh < 0 && (street || comp > 8)) dl += 0.12 * ge; // bottoming out on bumps and compressions
    } catch (e) { }
    E11_LT.set(key, clamp(dl, -0.8, 0.8)); if (E11_LT.size > 3000) E11_LT.clear();
  }
  return E11_LT.get(key);
}
// ---------------- what the drivers say about the set-up ----------------
// After a set-up session each of your drivers comments on the balance, the wing and the ride height and says what he would
// change. A driver with little feel for the car, or a weak engineering staff, sometimes points you the wrong way.
const FP_SAY = {
  bal: { rear: "The rear steps out on entry. I can't lean on it.", front: "It understeers in the slow corners, the front won't bite." },
  wg: { 1: "It's loose in the fast corners. I'd like more wing.", '-1': "We're slow on the straights, there's too much drag." },
  rh: { 1: "It's bottoming out over the bumps. Raise it.", '-1': "The car feels lazy, we're losing downforce. Try it lower." }
};
function fpTalk(G0, wk, e, session) {
  const rng = e9Mulberry(e9SeedOf(G0, 'fpTalk' + session + e.d.id)), staff = (G0.xp && G0.xp.staff && G0.xp.staff.eng) || {}, say = [];
  const off = clamp(0.34 - (e10Skills(e.d).fb - 40) / 300 - ((staff.rating || 60) - 40) / 400, 0.04, 0.35), wrong = () => rng() < off;
  if (e8('e8Bal') && e7('e7Phys')) {
    const x = e8CarBal(G0, e.d, e.t) - e8Pref(e.d); let v = x > 0.02 ? 'rear' : x < -0.02 ? 'front' : null; // more front grip than he likes, or less
    if (wrong()) v = v === 'rear' ? 'front' : v || rng() < 0.5 ? 'rear' : 'front';
    if (v) say.push({ txt: FP_SAY.bal[v], a: 'e8aim', v, lab: E8_AIM[v] });
  }
  if (e11on('e11Setup') && e7('e7Phys')) [['wg', 'Wing'], ['rh', 'Ride']].forEach(([k, nm]) => {
    const s = e11Set(e), now = s[k], lap = v => { s[k] = v; const t = e11SetDelta(G0, e.d, e.t, wk.track); s[k] = now; return t; };
    const best = [-1, 0, 1].reduce((b, v) => lap(v) < lap(b) - 0.001 ? v : b, now); let dir = lap(now) - lap(best) > 0.03 ? Math.sign(best - now) : 0;
    if (wrong()) dir = dir ? -dir : rng() < 0.5 ? 1 : -1;
    if (dir && Math.abs(now + dir) <= 1) say.push({ txt: FP_SAY[k][dir], a: 'e11set', k, v: now + dir, lab: `${nm}: ${E11_LV[now + dir]}` });
  });
  return say;
}
runPractice = (function (prev) { return function (G0, wk, session) {
  const rows = prev.apply(this, arguments);
  try {
    if (G0.player) rows.forEach(r => { if (r.e.t.id === G0.player && !r.sub && r.prog === 'setup' && r.laps > 3) (wk.fpSay = wk.fpSay || {})[r.e.d.id] = { s: session, say: fpTalk(G0, wk, r.e, session) }; });
  } catch (e) { }
  return rows;
}; })(runPractice);
function fpTalkHtml(e, done) {
  const T = WK.fpSay && WK.fpSay[e.d.id], on = x => x.a === 'e8aim' ? e8Aim(e) === x.v : e11Set(e)[x.k] === x.v;
  if (!T) return done || WK.fp.length ? '' : `<span class="dk-fptalk dk-mut">Run a session with the ${PROGRAMS.setup.name} plan to hear what he thinks of the car.</span>`;
  const say = T.say.filter(x => !done || x.a === 'e11set'); // the balance can only be worked on in practice
  return `<span class="dk-fptalk"><b>📻 After ${WK.sprint ? 'practice' : 'FP' + T.s}</b>${say.length ? say.map(x => `<span>“${esc(x.txt)}” <button class="${on(x) ? 'on' : ''}" data-a="${x.a}" data-d="${e.d.id}" ${x.k ? `data-k="${x.k}" ` : ''}data-v="${x.v}">${esc(x.lab)}</button></span>`).join('') : T.say.length ? '' : "<span>“The car feels fantastic. Don't touch anything!”</span>"}</span>`;
}
hxMul('speedMul', (m, race, c, dt) => { if (m === 0 || !e11on('e11Setup') || !race.e9t || c._e9j == null || !recOf(c).setup) return m; return m * (1 - 0.012 * recOf(c).setup.wg * (race.e9t.sw[c._e9j] - 0.4)); }); // top speed against cornering speed
hxChain('raceInit', race => { if (WK && race.G === G) race.cars.forEach(c => { recOf(c).setup = Object.assign({}, e11Set(c)); }); });

// ---------------- weekend track evolution and weather fronts ----------------
function e11SessWet(F, h0, h1) { let w = 0; for (const f of F) { const a = Math.max(h0, f.from), b = Math.min(h1, f.to); if (b > a) w = Math.max(w, f.k * (b - a) / Math.max(0.5, h1 - h0)); } return clamp(w, 0, 1); }
const E11_H = { fp1: 3, fp2: 7, fp3: 27, q: 30, race: 53 }; // hours after Friday 09:00
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!WK || !WK.track || !G) return r;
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
FP_COND.push((G0, wk, session) => { if (!e11on('e11Wx') || !wk.e11fp || !wk.weather) return; const q0 = wk.weather.quali; wk.weather.quali = wk.e11fp[(session || 1) - 1] || 0; return () => { wk.weather.quali = q0; }; });
runPractice = (function (prev) { return function (G0, wk, session) {
  const rows = prev.apply(this, arguments);
  try { if (wk && e11on('e11Evo') && e55on('e55Trk')) e55TrkSess(wk, 'FP' + (session || 1), wk.e11fp ? wk.e11fp[(session || 1) - 1] || 0 : 0); else if (wk && e11on('e11Evo')) { const w = wk.e11fp ? wk.e11fp[(session || 1) - 1] || 0 : 0; wk.e11ev = clamp((wk.e11ev || 0.05) + (w > 0.3 ? -0.25 : 0.15) + 0.03, 0, 1); } } catch (e) { }
  return rows;
}; })(runPractice);
if (A.startrace) { const _e11sr = A.startrace; A.startrace = function () {
  try { if (WK && e11on('e11Evo') && !WK.e11q && e55on('e55Trk')) { WK.e11q = 1; e55TrkSess(WK, 'Qualifying', WK.weather ? WK.weather.quali || 0 : 0); }
    else if (WK && e11on('e11Evo') && !WK.e11q) { WK.e11q = 1; const wq = WK.weather ? WK.weather.quali || 0 : 0; WK.e11ev = clamp((WK.e11ev || 0.05) + (wq > 0.3 ? -0.2 : 0.1) + 0.05, 0, 1); } } catch (e) { }
  return _e11sr.apply(this, arguments);
}; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && WK && WK.track === track && e11on('e11Evo') && WK.e11ev != null) lt -= (WK.e11ev - 0.5) * 0.9; // rubber on the track this weekend
    if (o && G0 && c && c.d && c.t && track) lt += e11SetDelta(G0, c.d, c.t, track);
    if (o && G0 && c && c.t && e11on('e11Team') && CAL_TUNE) { const T = CAL_TUNE[G0.year + '#' + c.t.id]; if (T && T.lt) lt *= T.lt; }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
hxChain('raceInit', race => {
  if (!WK || race.G !== G || race.sprint) return;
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
      const pFuel = !this.refuel && this.G.year >= 1990 ? Math.max(0, -f - 3) * 0.03 + (recOf(c).fuelTight ? 0.004 : 0) : 0;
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
  race.cars.forEach(c => { const X = c.e10; if (!X || !X.n) return; const eng = X.st.eng / X.n, gbx = X.st.gbx / X.n; c.puStress = (c.puStress || 1) * eng; recOf(c).gearbox = gbx; });
});
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (e11on('e11Wear') && race && race.cars) race.cars.forEach(c => { if (recOf(c).gearbox == null) return; const g = e2Gb(G0, c.d.id); g.n += clamp(recOf(c).gearbox - 1, -0.5, 1) * 0.8; g.stress = (g.stress || 0) + recOf(c).gearbox; });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments); if (!e11on('e11Wear') || !G || !d) return h;
  try { const pu = G.xp && G.xp.pu && G.xp.pu[d.id], g = G.e2gb && G.e2gb[d.id] && G.e2gb[d.id].y === G.year ? G.e2gb[d.id] : null; if (pu || g) h += `<div class="small" style="margin-top:4px">🔩 ${pu ? `Power unit ${pu.units} · wear ${Math.round(pu.wear * 100)}%` : ''}${pu && g ? ' · ' : ''}${g ? `gearbox ${g.n.toFixed(1)} race-equivalents` : ''}</div>`; } catch (e) { }
  return h;
}; })(e6EngLine);

// ---------------- team pace calibration (used by calib.html) ----------------
function calTeamPace() {
  const r = calSeason(), pts = {}, real = {};
  Object.values(G.teams).forEach(t => { pts[t.id] = t.pts || 0; try { const T = HX.tp[hxCid(G, t.id)], row = T && T[3] ? T[3].find(x => x[0] === G.year) : null; real[t.id] = row ? row[8] : null; } catch (e) { real[t.id] = null; } });
  return { year: G.year, champ: r.champ, pts, real, names: Object.fromEntries(Object.values(G.teams).map(t => [t.id, t.name])) };
}

// ----------------------------------------------------------------- [section: eng12.js]
// ===================== RACE ENGINE 4.3 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.3".
//  · Plans with the full tyre model: Plan A/B/C now simulate the heat model's thin-tread heating, the emerging cliff and
//    the faster wear of a worn tyre, so AI cars follow their plans all race.
//  · Split strategies between team-mates: a team puts its trailing car on a different plan when that plan is close, and
//    late in the race (where team orders are allowed) the car on the plan that's working is let through.
//  · Wet set-up: a practice choice: quicker in the rain, slower in the dry; the AI picks it when a front is forecast.
//  · Track temperature over the weekend: cool mornings, hot afternoons and cloud from the weather fronts change the
//    track temperature session by session; tyres feel it in practice and qualifying, and the race starts from its own.
//  · Aero efficiency upgrades: low-drag or high-downforce packages in the design office; rivals pick theirs too.
//  · Background race skipping: "Sim to finish" hands the race to a background thread with its full state and seed and
//    takes the finished race back, so the page doesn't pause.
//  · Strategy explanations: a log of each team's calls and why, on the Predictions tab.
//  · Appeals and right of review: after a penalty you can ask the stewards to review it; most requests are refused.
//  · Team pace for every season: built-in team pace multipliers for every season from 1950 to 2025, from background
//    replays of each real season.

Object.assign(SIM_DEF, { e12Plan: true, e12Split: true, e12Wet: true, e12Temp: true, e12Aero: true, e12Bg: true, e12Log: true, e12Rev: true, e12TP: true, e12Commit: false });
SIM_UI.push(['Race engine 4.3', [
  ['e12Plan', 'Plans with the full tyre model (AI follows plans all race)', 'bool'], ['e12Split', 'Split strategies between team-mates', 'bool'], ['e12Wet', 'Wet set-up', 'bool'],
  ['e12Temp', 'Track temperature over the weekend', 'bool'], ['e12Aero', 'Aero efficiency upgrades', 'bool'], ['e12Bg', 'Background race skipping', 'bool'],
  ['e12Log', 'Strategy explanations', 'bool'], ['e12Rev', 'Appeals and right of review', 'bool'], ['e12TP', 'Built-in team pace for every season', 'bool'], ['e12Commit', 'AI cars commit to a whole-race plan (experimental: wider winning margins)', 'bool']]]);
const e12on = simOn;
const e12Log = (race, c, s) => { if (!race || !e12on('e12Log')) return; const L = race.e12log || (race.e12log = []); L.unshift({ lap: race.leaderLap, t: c.t.name, code: c.d.code, s }); if (L.length > 60) L.pop(); };

// ---------------- plans with the full tyre model ----------------
function e12Pen(w, heat) { // lap time lost to wear, as the full tyre model sees it
  let p = 2.8 * w * w;
  if (heat) { p += w > 0.7 ? Math.pow((w - 0.7) / 0.3, 2) * 1.2 : 0; const thin = Math.max(0, w - 0.55); p += Math.min(1.5, Math.max(0, thin * 60 - 10) * 0.02); } // thin tread: hotter, out of the window
  else p += Math.max(0, w - 0.8) * 30;
  return p;
}
const e12RateK = (w, heat) => heat ? 1 + Math.max(0, w - 0.55) * 0.8 + Math.max(0, w - 0.75) * 0.6 : 1; // a worn tyre slides and blisters more
function e11PlanSim(race, c, stops, tyres, rng, n, atAbs) {
  const left = race.laps - c.laps; if (left <= 0) return 0;
  const heat = e12on('e12Plan') && e5Heat() && e9on('e9Tyre');
  const base = (c.e2 && c.e2.ema) || c.curLT || race.track.base, loss = e10PitLoss(race), pSC = race.rules && race.rules.sc ? 0.012 : 0;
  const rate0 = race.wearRate(c), rel = t => (TYRES[t] ? TYRES[t].wear : 1) / Math.max(0.01, TYRES[c.tyre] ? TYRES[c.tyre].wear : 1), off = t => (TYRES[t] ? TYRES[t].off : 0) - (TYRES[c.tyre] ? TYRES[c.tyre].off : 0);
  const at = atAbs ? atAbs.map(l => l - c.laps) : []; if (!atAbs) for (let s = 1; s <= stops; s++) at.push(Math.round(left * s / (stops + 1)));
  const ord = raceOrd(race), i = ord.indexOf(c); let traf = 0;
  for (let k = i + 1; k < ord.length && k < i + 6; k++) { const g = e2Gap(race, c, ord[k]); if (g < loss) traf += 0.35; }
  let tot = 0;
  for (let k = 0; k < n; k++) {
    let w = c.wear, t = 0, si = 0, rate = rate0 / e12RateK(c.wear, heat), o = 0;
    for (let L = 0; L < left; L++) {
      const sc = rng() < pSC;
      if (si < at.length && (L >= at[si] || (sc && L >= at[si] - 4))) { t += loss * (sc ? 0.55 : 1) + traf * (sc ? 0.3 : 1); const ty = tyres[si] || c.tyre; rate = rate0 * rel(ty) / e12RateK(c.wear, heat); o = off(ty); w = 0; si++; }
      t += base + o + e12Pen(w, heat) - e12Pen(c.wear, heat) * 0 + (rng() - 0.5) * 0.6; w += rate * e12RateK(w, heat);
    }
    tot += t;
  }
  return tot / n;
}

// ---------------- split strategies between team-mates ----------------
const e12Orders = y => !(y >= 2002 && y <= 2010); // team orders banned 2002–2010
hxChain('onLap', (race, c, n) => {
  if (!e12on('e12Split') || c.player || c.out || c.finished || !c.e11 || !c.e11.plans || race.sprint) return;
  const mate = race.cars.find(x => x !== c && x.t.id === c.t.id && !x.out && !x.finished); if (!mate || !mate.e11 || !mate.e11.plans) return;
  const ord = race._ord || race.order(), behind = ord.indexOf(c) > ord.indexOf(mate);
  // the trailing car covers the other strategy when it is close to the best one
  if (behind && !c.e11.aiChoice && n % 5 === 0) {
    const A = c.e11.plans[0], mA = (mate.e11.aiChoice && mate.e11.plans.find(p => p.k === mate.e11.aiChoice)) || mate.e11.plans[0], alt = c.e11.plans.find(p => p.stops !== mA.stops && p.T - A.T < 2.5);
    if (alt && A.stops === mA.stops) { c.e11.aiChoice = alt.k; e12Log(race, c, `splits strategy from ${mate.d.code}: Plan ${alt.k}, ${e11PlanTxt(alt)} (only ${(alt.T - A.T).toFixed(1)}s slower on paper)`); }
  }
  // late on, the plan that's working gets the track position
  const left = race.laps - n;
  if (!behind && left <= 12 && left > 2 && e12Orders(race.G.year) && c.e2 && !c.e2.letgo && mate.curLT < c.curLT - 0.3 && e2Gap(race, c, mate) < 1.2 && (mate.e11.aiChoice || 'A') !== (c.e11.aiChoice || 'A')) {
    c.e2.letgo = mate.d.id; e12Log(race, c, `lets ${mate.d.code} through — the other strategy is working better`); if (c.fav || mate.fav) race.msg(`📻 ${c.t.name}: ${c.d.code} is told to let ${mate.d.code} by`, false);
  }
});
hxChain('onPit', (race, c) => { if (c.e11 && c.e11.aiChoice && c.e11.plans) { const p = c.e11.plans.find(x => x.k === c.e11.aiChoice); if (p && !p.at.some(l => l > c.laps)) c.e11.aiChoice = null; } });

// ---------------- strategy explanations ----------------
e10Decide = (function (prev) { return function (race, c) { const D = prev.apply(this, arguments); if (D) recOf(c).drv = { lap: c.laps, diff: D.diff, sc: !!(race.sc || race.vsc) }; return D; }; })(e10Decide);
// no second dry stop within a few laps of the last one on barely used tyres (a Safety Car looked like a free stop every lap)
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  if (comp && e12on('e12Plan') && !c.player && 'SMH'.includes(comp) && 'SMH'.includes(c.tyre) && recOf(c).pitLane != null && c.laps - recOf(c).pitLane < 6 && c.wear < 0.35 && !(c.damage > 0.3)) return null;
  return comp;
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { recOf(c).pitLane = c.laps; });
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!e12on('e12Log')) return comp; const D = recOf(c).drv && recOf(c).drv.lap === c.laps ? recOf(c).drv : null;
    if (comp && 'SMH'.includes(comp)) { const why = D ? (D.sc ? `boxes under the ${this.sc ? 'Safety Car' : 'VSC'}: worth ${Math.max(0, D.diff).toFixed(1)}s in the simulation` : `boxes: the simulation says ${Math.max(0, D.diff).toFixed(1)}s faster than staying out`) : c.e11 && c.e11.plans ? `boxes on plan (${e11PlanTxt((c.e11.aiChoice && c.e11.plans.find(p => p.k === c.e11.aiChoice)) || c.e11.plans[0])})` : `boxes: tyres at ${Math.round(c.wear * 100)}% wear`; e12Log(this, c, `${why} → ${TYRES[comp].name}s`); }
    else if (comp && 'IW'.includes(comp)) e12Log(this, c, `switches to ${TYRES[comp].name}s for the conditions`);
    else if (D && D.diff < -1.2 && c.wear > 0.5) e12Log(this, c, `stays out: boxing now would cost ${(-D.diff).toFixed(1)}s`);
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
dkOrderTable = (function (prev) { return function (kind, S, ord) {
  const html = prev.apply(this, arguments);
  try {
    if (kind !== 'race' || DK.tab !== 'pred' || !e12on('e12Log') || !RACE || !RACE.e12log || !RACE.e12log.length) return html;
    return html + `<div class="dk-h" style="margin-top:8px"><b>STRATEGY LOG</b> <span class="dk-mut">why each team made its call</span></div><div class="small" style="max-height:220px;overflow:auto">${RACE.e12log.slice(0, 25).map(x => `<div>L${x.lap} · <b>${esc(x.code)}</b> (${esc(x.t)}) ${esc(x.s)}</div>`).join('')}</div>`;
  } catch (e) { return html; }
}; })(dkOrderTable);

// ---------------- wet set-up ----------------
function e12WetSet(e) { if (!WK) return false; WK.e12w = WK.e12w || {}; const id = e.d.id; if (WK.e12w[id] == null) { const F = WK.e11f || [], lapH = (WK.track.base || 90) * WK.track.laps / 3600; WK.e12w[id] = !!(e.t.id !== (G && G.player) && F.some(f => f.k > 0.5 && f.from < 53 + lapH && f.to > 53)); } return WK.e12w[id]; }
A.e12wet = el => { const id = el.dataset.d; if (e11Locked() && !confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.e12w = WK.e12w || {}; WK.e12w[id] = !e12WetSet({ d: { id }, t: { id: G.player } }); if (e11Locked()) { WK.pfPit = WK.pfPit || {}; WK.pfPit[id] = 1; } render(); };
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; if (!e12on('e12Wet') || !WK) return h; return h + `<button class="sm ${e12WetSet(e) ? 'on' : ''}" data-a="e12wet" data-d="${e.d.id}" title="Wet set-up: about 0.6s a lap quicker in the rain, 0.3s slower in the dry. Locked after qualifying from 2003.">🌧️ Wet set-up</button>`; }; })(e8AimBtns);
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && c && c.d && e12on('e12Wet') && WK && WK.track === track && WK.e12w && WK.e12w[c.d.id]) lt += 0.3 - 0.9 * Math.min(1, (o.wet || 0) / 0.6);
    // tyre grip against track temperature in practice and qualifying (the race uses the heat model)
    if (o && o.quali !== undefined && e12on('e12Temp') && WK && WK.track === track && WK.e12tt && (WK.stage === 'fp' || WK.stage === 'quali' || WK.stage === 'squali')) { const tt = WK.stage === 'fp' ? (WK.e12tt.fp[(WK.e12fpi || 1) - 1] || WK.e12tt.q) : WK.e12tt.q; lt += Math.abs(tt - 38) * 0.012; }
    // built-in team pace for every season (a tune from calib.html takes priority)
    if (o && G0 && c && c.t && e12on('e12TP') && !(CAL_TUNE && CAL_TUNE[G0.year + '#' + c.t.id])) { const k = E12_TP[G0.year + '#' + c.t.id]; if (k) lt *= k; }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- track temperature over the weekend ----------------
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e12on('e12Temp') || !WK || !WK.track) return r;
    const R = e9Mulberry(e9SeedOf(G, 'temps')), F = WK.e11f || [], cloud = h => F.some(f => h > f.from - 3 && h < f.to + 1) ? 1 : 0;
    const base = dkEnv(0, 0), at = (h, sun) => base.track + sun - 7 * cloud(h) + (R() - 0.5) * 4; // sun: morning cooler, afternoon hotter
    WK.e12tt = { fp: [at(3, -3), at(7, 2), at(27, -3)], q: at(30, 1), race: at(53, 0) }; WK.e12tt.raceD = WK.e12tt.race - base.track;
  } catch (e) { }
  return r;
}; })(startWeekend);
dkEnv = (function (prev) { return function (wet, prog, tr, rd) { const e = prev.apply(this, arguments); try { if (e12on('e12Temp') && WK && WK.e12tt && !tr && rd == null) { e.track += WK.e12tt.raceD; e.air += WK.e12tt.raceD * 0.35; } } catch (er) { } return e; }; })(dkEnv);
FP_COND.push((G0, wk, session) => { wk.e12fpi = session || 1; });
hxChain('raceInit', race => { if (e12on('e12Temp') && WK && WK.e12tt && race.G === G && !race.sprint) race.msg(`🌡️ Track ${Math.round(race.e3 ? race.e3.tT : WK.e12tt.race)}°C at the start (qualifying ${Math.round(WK.e12tt.q)}°C, practice ${WK.e12tt.fp.map(x => Math.round(x)).join('/')}°C)`, false); });

// ---------------- aero efficiency upgrades ----------------
const E12_AERO = { lowdrag: { name: 'Low-drag package', kL: 0.985, kD: 0.96 }, highdf: { name: 'High-downforce package', kL: 1.04, kD: 1.035 } };
function e12Aero(G0, t) { const A = G0.e12aero && G0.e12aero.y === G0.year ? G0.e12aero : null; return A && A[t.id] ? A[t.id] : { kL: 1, kD: 1 }; }
e5CarOf = (function (prev) { return function (G0, t) { const o = prev.apply(this, arguments); if (e12on('e12Aero') && G0 && t) { const a = e12Aero(G0, t); o.kL *= a.kL; o.kD *= a.kD; } return o; }; })(e5CarOf);
function e12AeroApply(G0, tid, k) { const A = G0.e12aero && G0.e12aero.y === G0.year ? G0.e12aero : (G0.e12aero = { y: G0.year }); const cur = A[tid] || { kL: 1, kD: 1 }, p = E12_AERO[k]; A[tid] = { kL: +(cur.kL * p.kL).toFixed(4), kD: +(cur.kD * p.kD).toFixed(4), last: k }; try { Object.keys(E5_CS).forEach(x => delete E5_CS[x]); E8_LT.clear(); E11_LT.clear(); } catch (e) { } }
A.e12aero = el => { const me = G.teams[G.player], k = el.dataset.v; if (G.projects.length >= 3 || me.money < 3 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 3; me.spent += 3; G.projects.push({ area: 'aero', size: 'minor', left: 3, e12a: k }); toast(`${E12_AERO[k].name} started`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const pend = (G0.projects || []).filter(p => p.e12a); const out = prev.apply(this, arguments);
  try {
    if (!e12on('e12Aero')) return out;
    pend.filter(p => !(G0.projects || []).includes(p)).forEach(p => { e12AeroApply(G0, G0.player, p.e12a); news(G0, `🛩️ ${E12_AERO[p.e12a].name} delivered: ${p.e12a === 'lowdrag' ? 'less drag, a little less downforce' : 'more downforce, more drag'}.`); });
    if (race && !race.sprint && (G0.round === 6 || G0.round === 12)) Object.values(G0.teams).forEach(t => { if (t.id === G0.player) return; const k = e7R(t.id + ':aero:' + G0.year + ':' + G0.round) < 0.5 ? 'lowdrag' : 'highdf'; e12AeroApply(G0, t.id, k); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e12on('e12Aero') || !e7('e7Phys')) return h;
  const me = G.teams[G.player], a = e12Aero(G, me), busy = G.projects.length >= 3 || me.money < 3 || G.round >= G.cal.length, run = G.projects.filter(p => p.e12a);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero efficiency</h3><div class="small mut">Downforce ×${a.kL.toFixed(3)} · drag ×${a.kD.toFixed(3)} this season. A low-drag car is quicker on the straights and at power circuits; a high-downforce car in the corners.</div>
    <div class="row" style="margin-top:8px">${Object.entries(E12_AERO).map(([k, p]) => `<button class="sm" data-a="e12aero" data-v="${k}" ${busy ? 'disabled' : ''}>${p.name} $3M · 3r</button>`).join('')}</div>${run.length ? `<div class="small mut" style="margin-top:4px">In progress: ${run.map(p => `${E12_AERO[p.e12a].name} (${p.left}r)`).join(', ')}.</div>` : ''}</div></div>`);
}; })(hqCar);

// ---------------- appeals and right of review ----------------
// A changed classification. rsRank sorts the finishers again and returns what moved: old position → the row's new values.
// rsSave writes that into the saved result, which the results page, the archive and the championship tables read. A driver
// keeps his bonus points (pole); position points, fastest lap points, wins, podiums and prize money follow the new order.
function rsRank(R) {
  const was = new Map(R.result.map(r => [r, r.pos])), dq = r => /Disqualified/i.test(r.out || '') ? 1 : 0;
  R.result = R.result.filter(r => r.time != null).sort((a, b) => (b.laps - a.laps) || (a.time - b.time)).concat(R.result.filter(r => r.time == null).sort((a, b) => dq(a) - dq(b)));
  return new Map(R.result.map((r, i) => { r.pos = i + 1; return [was.get(r), r]; }));
}
function rsSave(G0, s, moves) {
  if (!s || !s.rows) return;
  const PT = resPoints(G0, s), fl = G0.rules ? G0.rules.fl : null, place = r => r.out ? 99 : r.pos, one2 = () => s.rows.filter(r => !r.sharedPart && place(r) <= 2).map(r => r.team);
  const worth = (r, pos, out) => { if (out) return 0; const p = (PT[pos - 1] || 0) + (fl && s.fastest && s.fastest.id === r.id && (fl === 'any' || pos <= 10) ? 1 : 0); return r.shared ? Math.round(p / (r.shared.length + 1) * 100) / 100 : p; }; // a shared car splits its points
  const add = (stats, id, k, v) => { if (v && stats) { const o = stats[id] || (stats[id] = {}); o[k] = Math.max(0, (o[k] || 0) + v); } }, was2 = one2();
  s.rows.forEach(r => {
    const m = moves.get(r.pos); if (!m) return;
    const p0 = place(r), p1 = place(m), pts0 = r.pts || 0, pts = worth(r, m.pos, m.out) + Math.max(0, pts0 - worth(r, r.pos, r.out)), dp = Math.round((pts - pts0) * 100) / 100;
    const d = G0.drivers[r.id], t = G0.teams[r.team], win = (p1 === 1) - (p0 === 1), pod = (p1 <= 3) - (p0 <= 3);
    if (dp && d) {
      const i = G0.results.filter(q => q.year === s.year && q.round < s.round && q.rows.some(x => x.id === r.id)).length; // his results so far this season, one per Grand Prix
      d.pts = Math.round((d.pts + dp) * 100) / 100; if (d.res && d.res[i] != null) d.res[i] += dp;
    }
    if (dp && t) { t.pts = Math.round((t.pts + dp) * 100) / 100; t.money += dp * 0.12; }
    if (d) { d.wins += win; d.careerWins += win; d.pods += pod; }
    add(G0.cst, r.id, 'w', win); add(G0.cst, r.id, 'pod', pod); if (!r.sharedPart) { add(G0.tst, r.team, 'w', win); add(G0.tst, r.team, 'pod', pod); }
    Object.assign(r, { pos: m.pos, out: m.out, time: m.time, laps: m.laps, pts });
  });
  s.rows.sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || a.pos - b.pos || (a.sharedPart ? 1 : 0) - (b.sharedPart ? 1 : 0));
  const now2 = one2(), dbl = L => L.length === 2 && L[0] === L[1] ? L[0] : null; if (dbl(was2) !== dbl(now2)) { add(G0.tst, dbl(was2), 'one2', dbl(was2) ? -1 : 0); add(G0.tst, dbl(now2), 'one2', dbl(now2) ? 1 : 0); }
  s.amended = (s.amended || 0) + 1;
  if (G0.rules && G0.rules.bestN) recomputePoints(G0);
  if (s === G0.results[G0.results.length - 1]) { if (s.clinched && G0.xp) G0.xp.clinchedYear = null; if (G0.xp) s.clinched = titleClinched(G0); }
  if (G0 === G) { if (WK && WK.applied && WK.applied.summary && WK.applied.summary.round === s.round) WK.applied.summary = s; dkArchiveSeason(G0); docAmend(s); }
}
const rsOf = R => R.G.results[R.G.results.length - 1]; // the saved result of the race just finished
A.e12review = el => {
  const R = RACE, id = el.dataset.d; if (!R || !R.result) return; const row = R.result.find(x => x.id === id), c = row && row.c; if (!c || !c.penalty || R.e12rev) return;
  R.e12rev = 1; R.e12txt = `The stewards refused the review of ${c.d.name}'s ${c.penalty}s penalty: no significant new element.`; const rng = e9Mulberry(e9HashU((R.e9seed || 1) + ':rev:' + id)), x = rng();
  if (x < e17RevRef()) { news(G, `⚖️ Right of review refused: the stewards found no significant new element in ${c.t.name}'s request about ${c.d.name}'s ${c.penalty}s penalty.`); toast('Right of review refused'); render(); return; }
  const cut = x < 0.95 ? c.penalty : Math.min(c.penalty, 5);
  if (row.time != null) row.time -= cut; c.penalty -= cut; c.finishT -= cut;
  rsSave(G, rsOf(R), rsRank(R));
  R.e12txt = `Review granted: ${c.d.name}'s penalty is ${c.penalty ? `cut by ${cut}s` : 'withdrawn'}. ${c.d.code} is now P${row.pos}.`;
  news(G, `⚖️ Right of review granted: ${c.d.name}'s penalty is ${cut === c.penalty + cut && c.penalty === 0 ? 'withdrawn' : `reduced by ${cut}s`} after new evidence. The classification has been amended — ${c.d.code} now P${row.pos}.`);
  toast('Right of review granted — classification amended'); autosave(); render();
};
wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e12on('e12Rev') || !RACE || !RACE.result || G.spectator) return h;
  const mine = RACE.result.filter(r => r.c && r.c.player && r.c.penalty > 0);
  if (!mine.length && !RACE.e12txt) return h;
  return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' decisions</b><div class="small ${RACE.e12txt ? '' : 'mut'}">${RACE.e12txt ? esc(RACE.e12txt) : "Time penalties can't be appealed under the International Sporting Code, but you can ask the stewards for a right of review if you have a significant new element. Most requests are refused."}</div>${mine.map(r => `<div class="row" style="margin-top:6px"><span class="sp">${esc(r.c.d.name)}: ${r.c.penalty}s penalty${r.c.penWhy ? ` (${esc(r.c.penWhy)})` : ''}</span>${RACE.e12rev ? '' : `<button class="sm" data-a="e12review" data-d="${r.id}">Request a right of review</button>`}</div>`).join('')}</div>` + h;
}; })(wkResults);
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e12on('e12Rev') && race && race.result && !race.sprint) { const pen = race.result.filter(r => r.c && !r.c.player && r.c.penalty >= 5); if (pen.length && e7R(G0.year + ':' + G0.round + ':ar') < 0.3) { const r = pen[0]; news(G0, `⚖️ ${r.c.t.name} asked for a right of review of ${r.c.d.name}'s ${r.c.penalty}s penalty — refused, no significant new element.`); } } } catch (e) { } return out; }; })(applyRaceResult);

// a committed plan moves on to its next stop, or is dropped after an unplanned stop or when a Safety Car changes the race
hxChain('onPit', (race, c) => { const X = c.e11; if (!X || !X.cm) return; const nx = X.cm.at[X.cm.i]; const W = e13Win(race.G.year); if (nx != null && nx - c.laps <= W.early + 1 && c.laps - nx <= W.late + 2 && !race.sc && !race.vsc) X.cm.i++; else X.cm = null; });
hxChain('onLap', race => { if (!(race.sc || race.vsc)) return; for (const c of race.cars) if (c.e11 && c.e11.cm && !c.e11.cmSC) { c.e11.cm = null; c.e11.cmSC = 1; } });
hxChain('onLap', race => { if (race.sc || race.vsc) return; for (const c of race.cars) if (c.e11) c.e11.cmSC = 0; });

// sound effects draw their noise from the browser's own random numbers, never the race's: with sound on, a cheer at the flag
// used to consume the race's seeded numbers, so the same race could end differently with sound on and off
if (typeof SND === 'object' && SND) Object.keys(SND).forEach(k => { const f = SND[k]; if (typeof f === 'function') SND[k] = function () { const r = Math.random; Math.random = E9_RAND0; try { return f.apply(this, arguments); } finally { Math.random = r; } }; });

// ---------------- background race skipping ----------------
const E12_SHIM = "(function(){const S=new Proxy(function(){},{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='length')return 0;if(k==='style'||k==='dataset'||k==='classList')return S;if(k==='innerHTML'||k==='textContent'||k==='value')return '';if(k==='getContext')return()=>S;if(k==='nextNode'||k==='previousNode')return()=>null;if(['firstChild','nextSibling','parentNode','parentElement','lastChild','firstElementChild','nextElementSibling'].includes(k))return null;if(k==='closest')return()=>null;if(k==='children'||k==='childNodes')return[];if(k==='then')return undefined;if(k==='querySelectorAll'||k==='getElementsByTagName')return()=>[];if(k==='getBoundingClientRect')return()=>({left:0,top:0,width:800,height:600});return S;},set(){return true;},apply(){return S;},construct(){return S;}});self.window=self;self.document=S;self.location={search:'?calib=1',href:'',hash:''};self.requestAnimationFrame=()=>0;self.cancelAnimationFrame=()=>{};self.requestIdleCallback=undefined;self.alert=()=>{};self.confirm=()=>true;self.prompt=()=>null;self.Image=function(){return S;};self.Audio=function(){return S;};self.AudioContext=function(){return S;};self.webkitAudioContext=self.AudioContext;self.matchMedia=()=>({matches:false,addEventListener(){}});self.getComputedStyle=()=>S;self.innerWidth=1400;self.innerHeight=900;self.devicePixelRatio=1;self.HTMLElement=function(){};self.Node=function(){};self.scrollTo=()=>{};self.NodeFilter={SHOW_TEXT:4,SHOW_ELEMENT:1,SHOW_ALL:0xFFFFFFFF,FILTER_ACCEPT:1,FILTER_REJECT:2,FILTER_SKIP:3};const Obs=function(){return{observe(){},disconnect(){},unobserve(){},takeRecords(){return[];}};};self.MutationObserver=Obs;self.ResizeObserver=Obs;self.IntersectionObserver=Obs;self.CustomEvent=function(){return S;};self.Event=function(){return S;};self.KeyboardEvent=self.Event;self.MouseEvent=self.Event;self.DOMParser=function(){return{parseFromString(){return S;}};};self.XMLSerializer=function(){return{serializeToString(){return '';}};};self.speechSynthesis=S;self.SpeechSynthesisUtterance=function(){return S;};self.FontFace=function(){return{load(){return Promise.resolve();}};};self.history={replaceState(){},pushState(){}};self.screen={width:1400,height:900};self.Element=function(){};self.SVGElement=function(){};self.HTMLCanvasElement=function(){};const m={};function Storage(){}Storage.prototype.getItem=function(k){return k in m?m[k]:null;};Storage.prototype.setItem=function(k,v){m[k]=String(v);};Storage.prototype.removeItem=function(k){delete m[k];};Storage.prototype.clear=function(){Object.keys(m).forEach(k=>delete m[k]);};Storage.prototype.key=function(i){return Object.keys(m)[i]||null;};Object.defineProperty(Storage.prototype,'length',{get(){return Object.keys(m).length;}});self.Storage=Storage;self.localStorage=new Storage();self.sessionStorage=new Storage();})();";
let E12_W = null;
const noThreads = () => toast('Background threads are not available in this browser');
function e12Worker() {
  if (E12_W) return E12_W; if (typeof Worker !== 'function' || typeof document === 'undefined' || !document.querySelector) return null;
  try {
    const sc = [...document.querySelectorAll('script')].map(s => s.textContent).find(t => t && t.includes('RACE ENGINE 4.3')); if (!sc) return null;
    const src = E12_SHIM + '\n' + sc + '\n;render=function(){};if(typeof updateRaceUI==="function")updateRaceUI=function(){};if(typeof drawRace==="function")drawRace=function(){};toast=function(){};\nself.onmessage=e=>{const{id,code,data}=e.data;self.D=data;try{const out=(0,eval)(code);postMessage({id,ok:true,out});}catch(err){postMessage({id,ok:false,err:String(err&&err.stack||err).slice(0,600)});}};';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); w.q = {}; w.seq = 0;
    w.onmessage = e => { const r = w.q[e.data.id]; delete w.q[e.data.id]; if (r) e.data.ok ? r.res(e.data.out) : r.rej(new Error(e.data.err)); };
    w.onerror = e => { Object.values(w.q).forEach(r => r.rej(new Error(e.message || 'worker error'))); w.q = {}; };
    w.ev = (code, data) => new Promise((res, rej) => { const id = ++w.seq; w.q[id] = { res, rej }; w.postMessage({ id, code, data }); setTimeout(() => { if (w.q[id]) { delete w.q[id]; rej(new Error('timeout')); } }, 180000); });
    return E12_W = w;
  } catch (e) { return null; }
}
// a restored race gets back the per-race message hook that race control uses (pitwall.js), which a save can't hold
function e12Rewire(R) { if (R && !Object.hasOwn(R, 'msg')) { const m0 = Race.prototype.msg; R.msg = function (s, imp) { const r = m0.call(this, s, imp); try { p3OnMsg(this, s, true); } catch (e) { } return r; }; } R.replay = R.replay || []; R.pendingClips = R.pendingClips || []; if (R.e9st != null) R.e9rng = e9RngAt(R.e9st); return R; }
// the code the background thread runs: restore the game and the live race, finish it, send it back
const E12_RUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = e12Rewire(o.race); let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: RACE })), n }; })()";
function e12Skip(R) {
  const w = e12Worker(); if (!w) return null;
  const data = { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: R })) };
  return w.ev(E12_RUN, data);
}
if (A.simend) { const _e12se = A.simend; A.simend = function () {
  const R = RACE;
  if (!e12on('e12Bg') || !R || !R.started || R.done || R.e12bg) return _e12se.apply(this, arguments);
  const p = e12Skip(R); if (!p) return _e12se.apply(this, arguments);
  R.e12bg = 1; const wasP = PAUSED; PAUSED = true; const t0 = performance.now();
  R.msg('⏩ Simulating the rest of the race in the background…', true); try { toast('Simulating the rest of the race in the background…'); } catch (e) { }
  p.then(res => {
    if (RACE !== R) return; // the player left the race meanwhile
    G = JSON.parse(res.g); const o = wkUnpack(JSON.parse(res.w)); WK = o.wk; RACE = e12Rewire(o.race);
    RACE.e12bgMs = Math.round(performance.now() - t0); PAUSED = wasP; RACE.events = [];
    try { if (raf == null) { updateRaceUI(true); finishRace(); } } catch (e) { }
  }).catch(err => { console.warn('background skip failed, finishing on the page', err); R.e12bg = 0; PAUSED = wasP; _e12se.apply(this, []); });
}; }

// ---------------- team pace for every season (from background replays, Race engine 4.3) ----------------
// measured by running every season 1950–2025 once with the same seed and comparing each team's share of the points with the real share
const E12_TP = {"1950#alfa-romeo":0.998,"1950#ferrari":1.0025,"1950#talbot-lago":1.0008,"1950#maserati":0.9919,"1950#simca-gordini":1.0077,"1950#cooper":1.0168,"1951#ferrari":0.9968,"1951#alfa-romeo":0.9956,"1951#talbot-lago":1.0021,"1951#simca-gordini":1.0157,"1951#brm":1.0127,"1951#hwm":1.0195,"1951#veritas":1.0123,"1951#era":1.0157,"1951#osca":1.0063,"1952#ferrari":0.9969,"1952#gordini":1.0025,"1952#cooper":1.0075,"1952#maserati":0.9919,"1952#connaught":1.0058,"1952#frazer-nash":0.9981,"1952#hwm":1.0019,"1952#aston-butterworth":1.0063,"1952#era":1.0149,"1953#ferrari":0.9967,"1953#maserati":0.9936,"1953#gordini":1.0096,"1953#cooper":1.0174,"1953#hwm":1.0135,"1953#connaught":1.0163,"1953#osca":1.02,"1953#veritas":1.0093,"1954#ferrari":0.9965,"1954#mercedes":1.0006,"1954#maserati":0.994,"1954#gordini":1.0039,"1954#vanwall":1.02,"1954#cooper":1.014,"1954#connaught":1.009,"1954#lancia":1.0106,"1955#mercedes":0.9958,"1955#ferrari":0.9984,"1955#lancia":1.005,"1955#gordini":1.0177,"1955#cooper":1.0161,"1955#connaught":1.0161,"1956#ferrari":0.998,"1956#maserati":0.9964,"1956#connaught":1.0026,"1956#vanwall":1.0092,"1956#gordini":1.0117,"1956#brm":1.0142,"1956#cooper":1.0123,"1956#emeryson":1.0083,"1956#bugatti":1.0063,"1957#maserati":0.9949,"1957#ferrari":0.9945,"1957#vanwall":1.0053,"1957#cooper":1.0099,"1957#brm":1.0109,"1957#connaught":1.0063,"1957#porsche":1.0135,"1958#ferrari":0.9988,"1958#vanwall":1.0005,"1958#cooper":1.0011,"1958#brm":0.9987,"1958#maserati":0.9985,"1958#lotus":1.0073,"1959#cooper":0.9921,"1959#ferrari":0.9964,"1959#brm":1.0051,"1959#lotus":1.0047,"1959#porsche":1.0184,"1959#aston-martin":1.0144,"1959#maserati":1.02,"1959#jbw":1.0093,"1959#tec-mec":1.0059,"1959#connaught":1.0078,"1960#cooper":0.9988,"1960#lotus":0.9993,"1960#ferrari":0.9974,"1960#brm":0.996,"1960#scarab":1.0054,"1960#maserati":1.0134,"1960#jbw":1.0148,"1960#behra-porsche":1.0109,"1960#aston-martin":1.0118,"1960#porsche":1.0023,"1961#ferrari":0.9956,"1961#lotus":0.9973,"1961#porsche":1.003,"1961#cooper":1.0021,"1961#brm":1.0044,"1961#de-tomaso":1.0032,"1961#gilby":1.013,"1961#ferguson":1.0173,"1961#jbw":1.0088,"1962#brm":1.0032,"1962#cooper":0.9951,"1962#lotus":0.9991,"1962#ferrari":0.9949,"1962#porsche":1.0056,"1962#lola":0.9917,"1962#emeryson":1.0085,"1962#brabham":0.9966,"1963#lotus":0.9974,"1963#brm":0.9965,"1963#brabham":1.0013,"1963#cooper":1.0021,"1963#ferrari":0.9973,"1963#brp":1.0073,"1963#porsche":1.0083,"1963#lola":1.0079,"1963#scirocco":1.0049,"1963#stebro":1.0065,"1963#lds":1.0065,"1964#brm":0.9982,"1964#ferrari":0.9947,"1964#brabham":1.0041,"1964#cooper":0.9958,"1964#brp":1.0095,"1964#honda":1.0079,"1965#brm":1.0006,"1965#lotus":0.997,"1965#ferrari":1.0008,"1965#honda":0.9953,"1965#alfa-special":1.0163,"1965#lds":1.0027,"1966#brabham":0.9973,"1966#cooper":0.9967,"1966#ferrari":0.9941,"1966#brm":1.0012,"1966#lotus":1.0055,"1966#eagle":1.0066,"1966#mclaren":1.0026,"1966#honda":1.0132,"1967#brabham":0.9979,"1967#lotus":0.9992,"1967#cooper":0.9949,"1967#ferrari":1.004,"1967#brm":0.9854,"1967#honda":1.0044,"1967#eagle":1.0079,"1967#mclaren":1.0051,"1967#matra":1.0044,"1967#lds":1.0025,"1968#lotus":0.992,"1968#mclaren":0.9989,"1968#matra":1.0017,"1968#ferrari":1.0023,"1968#cooper":0.9926,"1968#honda":1.0029,"1968#brabham":1.0043,"1968#eagle":1.0185,"1969#brabham":0.998,"1969#lotus":0.9994,"1969#mclaren":1.0014,"1969#brm":1.0005,"1969#ferrari":1.0027,"1969#eagle":1.0063,"1970#lotus":0.9983,"1970#march":0.998,"1970#mclaren":1.0011,"1970#brabham":1.0035,"1970#brm":0.9973,"1970#matra":1.0011,"1970#de-tomaso":1.0038,"1970#tyrrell":1.0052,"1971#tyrrell":0.9982,"1971#ferrari":0.9974,"1971#brm":1.0037,"1971#march":0.9962,"1971#mclaren":1.0018,"1971#matra":1.0071,"1971#brabham":0.9971,"1972#mclaren":0.9982,"1972#lotus":0.9873,"1972#tyrrell":1.0018,"1972#ferrari":1.0006,"1972#surtees":1.0026,"1972#march":1.0032,"1972#brm":0.9929,"1972#matra":1.0079,"1972#brabham":1.0043,"1972#eifelland":1.0088,"1973#tyrrell":1.0008,"1973#mclaren":0.9981,"1973#brabham":0.999,"1973#march":0.9895,"1973#ferrari":1.0041,"1973#shadow":0.997,"1973#surtees":1.0045,"1973#iso-marlboro":1.0042,"1973#tecno":1.0028,"1974#ferrari":0.9944,"1974#tyrrell":0.9959,"1974#lotus":1.0018,"1974#brabham":1.0027,"1974#hesketh":1.0072,"1974#brm":1.002,"1974#shadow":0.9984,"1974#march":1.0008,"1974#surtees":1.0044,"1974#lola":0.9981,"1974#parnelli":1.0019,"1975#ferrari":0.9961,"1975#brabham":0.9993,"1975#hesketh":0.9975,"1975#tyrrell":1.0018,"1975#shadow":1.001,"1975#lotus":1.0008,"1975#march":1.0101,"1975#frank-williams-racing-cars":0.9937,"1975#parnelli":0.9962,"1975#hill":1.0089,"1975#penske":1.0011,"1975#ensign":0.9979,"1975#surtees":1.0061,"1976#tyrrell":0.9976,"1976#mclaren":1.0006,"1976#lotus":0.9957,"1976#penske":0.9962,"1976#march":1.0056,"1976#brabham":0.9989,"1976#shadow":1.0043,"1976#surtees":0.9964,"1976#fittipaldi":1.0011,"1976#ensign":1.0062,"1976#wolf-williams":1.0056,"1976#hesketh":1.0018,"1977#lotus":0.9926,"1977#mclaren":1.0017,"1977#wolf":1.0014,"1977#brabham":1.0014,"1977#tyrrell":1.0012,"1977#shadow":0.9892,"1977#ligier":1.0041,"1977#fittipaldi":0.9929,"1977#ensign":1.0046,"1977#surtees":1.0058,"1977#penske":1.0036,"1977#hesketh":1.0031,"1978#brabham":0.9944,"1978#ferrari":0.9973,"1978#tyrrell":0.9959,"1978#wolf":1.0048,"1978#ligier":0.9976,"1978#fittipaldi":1.005,"1978#mclaren":1.0093,"1978#williams":0.9968,"1978#arrows":0.9982,"1978#shadow":0.9927,"1978#renault":1.0029,"1978#ensign":0.9982,"1978#martini":1.0018,"1979#williams":0.9982,"1979#ligier":0.9994,"1979#lotus":1.0017,"1979#tyrrell":1.0007,"1979#renault":0.9971,"1979#mclaren":0.993,"1979#brabham":1.0007,"1979#arrows":0.999,"1979#shadow":0.9987,"1979#ats-wheels":0.9985,"1979#fittipaldi":1.0049,"1979#wolf":1.0152,"1980#williams":0.9993,"1980#ligier":0.9994,"1980#brabham":0.9982,"1980#renault":0.9955,"1980#lotus":1.008,"1980#tyrrell":1.003,"1980#fittipaldi":0.9947,"1980#mclaren":0.9988,"1980#arrows":1.0039,"1980#ferrari":1.0042,"1980#ats-wheels":1.002,"1981#williams":1.0011,"1981#brabham":1.0031,"1981#renault":0.991,"1981#ligier":0.9944,"1981#ferrari":0.996,"1981#mclaren":0.9989,"1981#alfa-romeo":1.004,"1981#tyrrell":0.9973,"1981#arrows":1.005,"1981#ensign":0.999,"1981#ats-wheels":1.0028,"1981#osella":1.0058,"1981#fittipaldi":1.0104,"1981#march":1.0047,"1982#ferrari":0.9992,"1982#renault":0.9966,"1982#williams":0.9949,"1982#brabham":1.0039,"1982#lotus":1.0011,"1982#tyrrell":1.0061,"1982#ligier":0.9875,"1982#alfa-romeo":1.0039,"1982#arrows":0.9968,"1982#ats-wheels":0.9945,"1982#osella":1.0011,"1982#fittipaldi":1.0056,"1982#march":1.0032,"1982#toleman":1.0018,"1982#ensign":1.0045,"1983#renault":0.9964,"1983#brabham":1.0007,"1983#williams":0.9991,"1983#mclaren":0.9918,"1983#alfa-romeo":1.0015,"1983#lotus":1.0055,"1983#arrows":1.0066,"1983#theodore":1.0049,"1983#ligier":1.0077,"1983#ats-wheels":1.011,"1984#mclaren":0.9986,"1984#ferrari":0.9985,"1984#lotus":1.001,"1984#brabham":0.9985,"1984#renault":0.997,"1984#williams":1.0047,"1984#toleman":1.0021,"1984#alfa-romeo":1.0032,"1984#arrows":0.9969,"1984#ligier":1.0035,"1984#ram":1.0018,"1984#ats-wheels":1.0088,"1984#tyrrell":1.0018,"1985#mclaren":0.9976,"1985#ferrari":0.9993,"1985#lotus":0.9969,"1985#williams":0.9977,"1985#brabham":1.0025,"1985#ligier":1.0021,"1985#renault":1.0063,"1985#arrows":1.0029,"1985#tyrrell":0.9919,"1985#alfa-romeo":1.0116,"1985#osella":1.0018,"1985#ram":1.0074,"1985#toleman":1.0095,"1985#zakspeed":1.0018,"1986#mclaren":0.9909,"1986#lotus":1.0028,"1986#ferrari":0.9975,"1986#ligier":1.0023,"1986#benetton":1.0029,"1986#tyrrell":1.0005,"1986#brabham":1.0105,"1986#arrows":1.0083,"1986#zakspeed":1.0056,"1986#minardi":1.0033,"1987#williams":0.9965,"1987#mclaren":0.9989,"1987#lotus":1.0022,"1987#ferrari":0.9979,"1987#benetton":0.9973,"1987#tyrrell":0.9982,"1987#arrows":1.0058,"1987#brabham":1.0055,"1987#lola":1.0049,"1987#zakspeed":1.0068,"1987#march":1.007,"1987#ligier":1.0047,"1987#ags":0.9982,"1987#minardi":1.0088,"1987#osella":1.0045,"1988#mclaren":0.9981,"1988#ferrari":0.9965,"1988#lotus":0.9968,"1988#march":1.0033,"1988#williams":1.0045,"1988#tyrrell":1.0051,"1988#rial":1.0037,"1988#minardi":1.0071,"1988#lola":1.0112,"1988#ligier":1.0082,"1988#dallara":1.0056,"1988#coloni":1.0018,"1989#mclaren":0.9952,"1989#williams":0.9979,"1989#ferrari":0.9969,"1989#benetton":1.0075,"1989#tyrrell":0.9992,"1989#lotus":1.0034,"1989#arrows":1.0021,"1989#dallara":1.0049,"1989#brabham":1.0012,"1989#minardi":1.0067,"1989#onyx":0.9982,"1989#march":1.0018,"1989#ligier":0.9955,"1989#lola":1.0056,"1989#ags":1.0015,"1989#rial":0.9955,"1990#mclaren":0.9976,"1990#ferrari":0.9949,"1990#benetton":0.9985,"1990#williams":0.9984,"1990#tyrrell":1.0069,"1990#lola":1.001,"1990#leyton-house":0.9919,"1990#lotus":1.0085,"1990#brabham":1.0079,"1990#arrows":1.0084,"1990#minardi":1.0175,"1990#dallara":1.0095,"1990#ligier":1.0089,"1990#ags":1.0018,"1990#onyx":1.0056,"1991#mclaren":0.9944,"1991#williams":0.9986,"1991#ferrari":0.9977,"1991#jordan":1.0051,"1991#tyrrell":1.004,"1991#minardi":1.0098,"1991#dallara":1.0066,"1991#brabham":1.0074,"1991#lotus":0.9973,"1991#lola":1.0094,"1991#leyton-house":1.0081,"1991#ligier":1.0072,"1991#footwork":1.0031,"1991#modena":1.0017,"1991#ags":1.0063,"1991#fondmetal":1.0017,"1992#williams":0.9983,"1992#mclaren":0.9987,"1992#benetton":0.9977,"1992#lotus":1.0009,"1992#tyrrell":1.0006,"1992#ligier":1.0047,"1992#footwork":1.0095,"1992#march":1.002,"1992#dallara":1.0072,"1992#jordan":1.0014,"1992#venturi":1.0087,"1992#minardi":1.0087,"1992#fondmetal":1.0079,"1993#williams":0.9957,"1993#mclaren":0.9976,"1993#benetton":0.9945,"1993#ferrari":1.0027,"1993#ligier":1.0081,"1993#sauber":0.9995,"1993#lotus":1.006,"1993#minardi":1.0082,"1993#footwork":1.006,"1993#larrousse":1.0036,"1993#jordan":1.002,"1993#tyrrell":1.0109,"1993#lola":1.0093,"1994#williams":0.9952,"1994#benetton":0.9993,"1994#ferrari":0.995,"1994#mclaren":0.9966,"1994#ligier":1.0062,"1994#sauber":1.0097,"1994#footwork":1.0067,"1994#minardi":1.0074,"1994#larrousse":1.0055,"1994#lotus":1.0135,"1994#simtek":1.0031,"1995#williams":0.9969,"1995#ligier":1.0011,"1995#jordan":0.999,"1995#sauber":1.0037,"1995#tyrrell":1.0062,"1995#footwork":0.9991,"1995#minardi":1.0103,"1995#pacific":1.0083,"1995#simtek":1.003,"1996#williams":0.9962,"1996#ferrari":0.9979,"1996#mclaren":1.0013,"1996#jordan":1.0047,"1996#ligier":0.9986,"1996#sauber":1.0052,"1996#tyrrell":1.0119,"1996#footwork":1.0046,"1996#minardi":1.0063,"1996#forti":1.0063,"1997#williams":0.998,"1997#ferrari":0.9982,"1997#benetton":1.0014,"1997#mclaren":0.9968,"1997#jordan":0.9991,"1997#prost":1.0029,"1997#sauber":1.0044,"1997#arrows":1.0048,"1997#stewart":1.0086,"1997#tyrrell":1.0039,"1998#mclaren":0.9982,"1998#ferrari":0.9987,"1998#benetton":1.0033,"1998#sauber":1.0093,"1998#arrows":0.9992,"1998#stewart":0.9937,"1998#prost":1.0062,"1998#tyrrell":1.0044,"1998#minardi":1.0044,"1999#ferrari":0.9979,"1999#mclaren":0.9975,"1999#jordan":0.9948,"1999#stewart":1.0031,"1999#benetton":1.0008,"1999#prost":1.0072,"1999#sauber":1.0113,"1999#arrows":1.0046,"1999#minardi":1.0062,"1999#bar":1.0138,"2000#ferrari":0.9988,"2000#mclaren":0.9979,"2000#williams":0.9972,"2000#bar":1.0057,"2000#benetton":1.003,"2000#jordan":1.004,"2000#arrows":0.9954,"2000#sauber":1.0058,"2000#jaguar":1.0037,"2000#prost":1.0115,"2001#ferrari":0.9984,"2001#mclaren":0.9956,"2001#williams":1.0011,"2001#sauber":0.999,"2001#jordan":1.0044,"2001#bar":1.0033,"2001#benetton":1.0028,"2001#jaguar":1.0048,"2001#prost":1.0067,"2001#arrows":1.006,"2001#minardi":1.0076,"2002#ferrari":0.9981,"2002#williams":0.9985,"2002#mclaren":0.9957,"2002#renault":1.0008,"2002#sauber":1.0067,"2002#jordan":1.0108,"2002#jaguar":0.9993,"2002#bar":1.007,"2002#minardi":0.9986,"2002#toyota":1.0065,"2002#arrows":1.0075,"2003#ferrari":0.9994,"2003#williams":0.9979,"2003#mclaren":0.9927,"2003#renault":0.9991,"2003#bar":1.0053,"2003#sauber":1.0033,"2003#jaguar":1.0093,"2003#toyota":1.0088,"2003#jordan":1.0015,"2003#minardi":1.0022,"2004#ferrari":0.9989,"2004#renault":0.999,"2004#williams":0.9965,"2004#mclaren":1.002,"2004#sauber":1.0016,"2004#jaguar":1.0087,"2004#toyota":1.0074,"2004#jordan":0.9985,"2004#minardi":1.0009,"2005#renault":0.9975,"2005#mclaren":0.9951,"2005#toyota":1.0026,"2005#williams":0.9992,"2005#bar":1.0062,"2005#red-bull":1.0034,"2005#sauber":1.0058,"2005#jordan":1.0036,"2006#renault":0.9981,"2006#mclaren":0.996,"2006#honda":1.0022,"2006#toyota":0.9992,"2006#red-bull":1.0036,"2006#williams":1.0075,"2006#toro-rosso":1.0073,"2006#midland":1.0108,"2006#super-aguri":1.0029,"2007#mclaren":0.9971,"2007#ferrari":0.9969,"2007#bmw-sauber":0.9943,"2007#williams":1.007,"2007#red-bull":1.0049,"2007#toyota":1.0119,"2007#toro-rosso":1.0024,"2007#honda":1.0105,"2007#spyker":1.0027,"2008#ferrari":0.9949,"2008#mclaren":0.9955,"2008#bmw-sauber":1.0011,"2008#toyota":1.0007,"2008#toro-rosso":0.9993,"2008#red-bull":1.0061,"2008#williams":1.0074,"2008#honda":1.0074,"2008#force-india":1.0036,"2009#brawn":0.9995,"2009#red-bull":0.9967,"2009#mclaren":0.9988,"2009#toyota":1.0019,"2009#bmw-sauber":1.0021,"2009#williams":1.0029,"2009#renault":1.001,"2009#force-india":1.0051,"2009#toro-rosso":1.0044,"2010#red-bull":0.9982,"2010#mclaren":0.9952,"2010#ferrari":0.9976,"2010#mercedes":1.0009,"2010#renault":1.0019,"2010#williams":1.005,"2010#force-india":1.0035,"2010#sauber":1.0042,"2010#toro-rosso":1.0098,"2010#lotus-racing":1.0104,"2010#hrt":1.0059,"2010#virgin":1.0082,"2011#red-bull":0.9982,"2011#mclaren":0.9941,"2011#ferrari":0.9958,"2011#mercedes":1.005,"2011#renault":1.0047,"2011#force-india":1.006,"2011#sauber":1.0006,"2011#toro-rosso":1.0066,"2011#williams":1.0115,"2011#lotus-racing":1.0072,"2011#virgin":1.0053,"2011#hrt":1.0077,"2012#red-bull":0.9967,"2012#ferrari":0.9992,"2012#lotus-f1":0.998,"2012#mercedes":1.0028,"2012#sauber":0.9986,"2012#force-india":1.0015,"2012#williams":1.0038,"2012#toro-rosso":1.0073,"2012#marussia":1.007,"2012#caterham":1.0095,"2012#hrt":1.0053,"2013#red-bull":0.9966,"2013#mercedes":0.9992,"2013#ferrari":0.9983,"2013#lotus-f1":0.9984,"2013#force-india":1.0045,"2013#sauber":1.0081,"2013#toro-rosso":1.0076,"2013#williams":1.0075,"2013#marussia":1.0076,"2013#caterham":1.0074,"2014#mercedes":0.9986,"2014#red-bull":0.9965,"2014#williams":0.9995,"2014#ferrari":1.0022,"2014#mclaren":0.9986,"2014#force-india":0.9993,"2014#toro-rosso":1.0043,"2014#lotus-f1":1.0086,"2014#marussia":1.0073,"2014#sauber":1.0139,"2014#caterham":1.0093,"2015#mercedes":0.9983,"2015#ferrari":0.9963,"2015#red-bull":0.9964,"2015#force-india":1.001,"2015#lotus-f1":1.0059,"2015#toro-rosso":1.0035,"2015#sauber":1.009,"2015#mclaren":1.0053,"2015#marussia":1.0097,"2016#mercedes":0.9983,"2016#red-bull":0.9985,"2016#ferrari":0.9986,"2016#force-india":0.9989,"2016#mclaren":1.0014,"2016#toro-rosso":1.0043,"2016#haas":1.0062,"2016#renault":1.0059,"2016#sauber":1.0113,"2016#manor":1.012,"2017#mercedes":0.9987,"2017#ferrari":0.998,"2017#red-bull":0.9979,"2017#force-india":0.9959,"2017#williams":1.0042,"2017#renault":1.0047,"2017#toro-rosso":1.0055,"2017#haas":1.0071,"2017#mclaren":1.0048,"2017#sauber":1.0094,"2018#mercedes":0.9983,"2018#ferrari":0.9983,"2018#red-bull":0.9953,"2018#renault":1.0018,"2018#force-india":1.0024,"2018#haas":1.0066,"2018#mclaren":1.004,"2018#sauber":1.0078,"2018#toro-rosso":0.9984,"2018#williams":1.0087,"2019#mercedes":0.9982,"2019#ferrari":0.9978,"2019#red-bull":0.9989,"2019#mclaren":0.9981,"2019#renault":1.0017,"2019#toro-rosso":1.0025,"2019#racing-point":1.0012,"2019#alfa-romeo":1.0063,"2019#haas":1.0113,"2019#williams":1.0087,"2020#mercedes":0.9977,"2020#racing-point":0.9976,"2020#mclaren":0.9991,"2020#alphatauri":1.0025,"2020#alfa-romeo":1.0113,"2020#haas":1.0092,"2020#williams":1.013,"2021#mercedes":0.9973,"2021#red-bull":0.9973,"2021#ferrari":0.9969,"2021#mclaren":1.0012,"2021#alpine":0.998,"2021#alphatauri":1.0055,"2021#aston-martin":1.0017,"2021#williams":1.011,"2021#alfa-romeo":1.0106,"2021#haas":1.0089,"2022#red-bull":0.9973,"2022#ferrari":0.9984,"2022#mercedes":0.9988,"2022#alpine":1.0015,"2022#mclaren":1.002,"2022#aston-martin":0.9992,"2022#alfa-romeo":1.0058,"2022#alphatauri":1.0078,"2022#haas":1.0057,"2022#williams":1.0101,"2023#red-bull":0.9948,"2023#mercedes":0.9994,"2023#ferrari":0.9988,"2023#mclaren":1.0005,"2023#alpine":1.0035,"2023#williams":1.0097,"2023#alphatauri":1.0111,"2023#alfa-romeo":1.0083,"2023#haas":1.0097,"2024#mclaren":0.9981,"2024#ferrari":0.9969,"2024#red-bull":0.9966,"2024#mercedes":0.998,"2024#aston-martin":1.0047,"2024#alpine":1.0032,"2024#haas":1.0087,"2024#rb":1.0098,"2024#williams":1.0105,"2024#kick-sauber":1.0108,"2025#mclaren":0.9967,"2025#mercedes":0.9974,"2025#ferrari":0.9987,"2025#williams":1.0015,"2025#racing-bulls":1.0046,"2025#aston-martin":1.0079,"2025#kick-sauber":1.002,"2025#alpine":1.0104};

// ----------------------------------------------------------------- [section: eng13.js]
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
const e13on = simOn;
// informational code never draws from the race's seeded random numbers, so switching it on or off can't change a race
const e13Quiet = f => { const r = Math.random; Math.random = E9_RAND0; try { return f(); } finally { Math.random = r; } };

// ---------------- committed plans tuned per era ----------------
// early: how many laps before the planned lap a stop the tyres ask for is allowed; late: how long a car may run past it
// emerg: tyre wear at which the plan gives way. Measured per era against the median winning margins (see the document).
const E13_WIN = [[1950, { early: 8, late: 6, emerg: 0.85 }], [1994, { early: 6, late: 4, emerg: 0.85 }], [2010, { early: 5, late: 3, emerg: 0.84 }], [2014, { early: 5, late: 3, emerg: 0.84 }], [2022, { early: 5, late: 3, emerg: 0.84 }]];
function e13Win(y) { let w = E13_WIN[0][1]; for (const [a, v] of E13_WIN) if (y >= a) w = v; return w; }
function e13CommitOn(race) { return !!(race && race.e2 && race.e2.std && !race.sprint && ((e12on('e12Plan') && e12on('e12Commit')) || (e13on('e13Commit') && e12on('e12Plan')))); }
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
FP_COND.push((G0, wk) => { if (!e13on('e13Tyres') || !wk.sets) return; const S = wk.sets; wk.sets = null; return () => { wk.sets = S; }; }); // the laps take no sets; what the run plan used is booked after the session
runPractice = (function (prev) { return function (G0, wk, session, programs) {
  const rows = prev.apply(this, arguments), S = wk && wk.sets; if (!e13on('e13Tyres') || !S) return rows;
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
    if (!e13on('e13Tyres') || !WK || !WK.sets || race.sprint || !race.e2 || !race.e2.std) return;
    const y = race.G.year, rule = y >= 2010 && y <= 2021 && race.wet < 0.2;
    const rng = e9Mulberry(e9SeedOf(race.G, 'e13start'));
    race.cars.forEach(c => {
      const S = WK.sets[c.d.id]; if (!S || 'IW'.includes(c.tyre)) return;
      if (rule && c.grid <= 10) {
        const q = y >= 2019 && race.track.wear > 0.45 && rng() < 0.3 ? 'M' : 'S'; // a few teams get through Q2 on mediums from 2019
        returnSet(c.d.id, c.tyre, c.wear || 0); // the set taken at the start goes back; the qualifying set goes on
        if (c.tyre !== q) { c.tyre = q; c.used = new Set([q]); if (c.stints && c.stints[0]) c.stints[0].tyre = q; }
        const arr = S[q] || []; let i = -1; arr.forEach((w, j) => { if (w > 0 && (i < 0 || w < arr[i])) i = j; }); c.wear = i >= 0 ? arr.splice(i, 1)[0] : 0.12;
        recOf(c).qtyre = 1;
      }
    });
    if (rule && race.G === G) race.msg(`🛞 The top ten start on the used tyres of their ${y <= 2013 ? 'Q3' : 'Q2'} time`, false);
  } catch (e) { }
});
// strategy that knows the sets: a compound with a new set left is preferred when it lasts nearly as well
Race.prototype.slick = (function (prev) { return function (c, lapsLeft, forceNew) {
  const s = prev.apply(this, arguments);
  try {
    if (!s || !e13on('e13Tyres') || !WK || !WK.sets || !WK.sets[c.d.id] || this.G !== G) return s;
    const L = setsLeft(c.d.id, s); if (!L || L.fresh > 0) return s;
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
  const r = e10StratR(race.G, c.t), see = r >= 85 ? 6 : r >= 70 ? 4 : 3, H = Math.min(left, 8);
  const path = e13WetPath(race, H, see), line = race.e4 ? race.e4.line || 0 : 0, loss = e10PitLoss(race);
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
    if (recOf(c).xLap === c.laps && recOf(c).xDef) { const D = recOf(c).xDef; return D.box ? D.comp : (comp && ('IW'.includes(comp) || ('IW'.includes(c.tyre) && 'SMH'.includes(comp)) || ('SMH'.includes(c.tyre) && 'SMH'.includes(comp) && this.wet > 0.15)) ? null : comp); }
    const D = e13Cross(this, c); recOf(c).xLap = c.laps; recOf(c).xDef = D; if (!D) return comp;
    if (D.box && D.comp !== c.tyre) { e12Log(this, c, `crossover: ${TYRES[D.comp].name}s now — worth ${D.gain.toFixed(1)}s over the next ${D.path.length} laps (radar ${D.see} laps ahead)`); return D.comp; }
    // the simulation says wait: hold a weather stop the thresholds asked for
    if (comp && ('IW'.includes(comp) || ('IW'.includes(c.tyre) && 'SMH'.includes(comp)))) { if (recOf(c).xHold !== this.leaderLap) { recOf(c).xHold = this.leaderLap; e12Log(this, c, `stays on ${TYRES[c.tyre].name}s: the crossover isn't there yet`); } return null; }
    if (comp && 'SMH'.includes(c.tyre) && 'SMH'.includes(comp) && this.wet > 0.15) return null; // no new slicks just before inters
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);

// ---------------- track temperature during the race ----------------
hxChain('raceInit', race => { try { if (race.e3) { race.e13t0 = race.e3.tT; race.e13air0 = race.e3.air; } } catch (e) { } });
hxChain('onLap', race => {
  try {
    if (!e13on('e13RTemp') || !race.e3 || race.e13t0 == null || !race.started) return;
    const E = race.e3, h = race.t / 3600, night = E3_NIGHT.has(race.track.id);
    const F = (WK && WK.track === race.track && WK.e11f) || [], hr = 53 + h;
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
  const fac = tid === G0.player ? (facLevel(G0, 'tunnel') - 1) * 0.02 : 0;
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
{ const _e13aa = e12AeroApply; e12AeroApply = function (G0, tid, k) {
  if (!e13on('e13Corr') || !E12_AERO[k]) return _e13aa.apply(this, arguments);
  const r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':aecorr:' + tid + ':' + G0.year + ':' + G0.round))(), ok = r < e13Corr(G0, tid), f = ok ? 1 : 0.25 + r * 0.3, p = E12_AERO[k], save = { kL: p.kL, kD: p.kD };
  p.kL = 1 + (save.kL - 1) * f; p.kD = 1 + (save.kD - 1) * f;
  try { _e13aa.apply(this, arguments); } finally { p.kL = save.kL; p.kD = save.kD; }
  if (!ok && (tid === G0.player || e7R(tid + ':ann') < 0.5)) news(G0, `📉 ${tid === G0.player ? 'Your' : (G0.teams[tid] ? G0.teams[tid].name + "'s" : 'A')} ${p.name.toLowerCase()} delivers only ${Math.round(f * 100)}% of what the wind tunnel promised.`);
  else if (ok && tid !== G0.player && G0.teams[tid] && G0.teams[G0.player]) (G0.e13copy = G0.e13copy || []).push({ from: tid, g: 0.4, at: G0.round + 3, y: G0.year });
}; }
A.e13corr = () => { const me = G.teams[G.player]; if (G.projects.length >= 3 || me.money < 4 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 4; me.spent += 4; G.projects.push({ area: 'aero', size: 'minor', left: 4, e13: 1 }); toast('Correlation programme started'); autosave(); render(); };
A.e13copy = () => { const me = G.teams[G.player], L = rivalTeams(G).sort((a, b) => b.aero - a.aero)[0]; if (!L || L.aero <= me.aero || G.projects.length >= 3 || me.money < 2.5 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 2.5; me.spent += 2.5; G.projects.push({ area: 'aero', size: 'minor', left: 3, e13cp: { id: L.id, name: L.name, aero: L.aero } }); toast(`Copying ${L.name}'s concept`); autosave(); render(); };
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e13on('e13Corr')) return h;
  const me = G.teams[G.player], L = rivalTeams(G).sort((a, b) => b.aero - a.aero)[0], busy = G.projects.length >= 3 || G.round >= G.cal.length, run = G.projects.filter(p => p.e13 || p.e13cp);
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
function e13EngLog(race, c, s, radioToo) { const L = race.e13eng || (race.e13eng = []); L.unshift({ lap: race.leaderLap, code: c.d.code, s }); if (L.length > 40) L.pop(); if (radioToo && race.radio) radio(race, c, s); }
hxChain('onLap', race => {
  if (!e13on('e13Eng') || !race.started || race.G !== G || !G.player || race.done) return;
  e13Quiet(() => {
    try {
      const ord = raceOrd(race), loss = e10PitLoss(race);
      race.cars.filter(c => c.player && !c.out && !c.finished).forEach(c => {
        const X = recOf(c).engineer || (recOf(c).engineer = { last: '', lap: -9 }), left = race.laps - c.laps, i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
        if (c.laps === X.lap) return; X.lap = c.laps;
        const gA = a ? e2Gap(race, a, c) : 99, gB = b ? e2Gap(race, c, b) : 99;
        // where a stop now would put us: count the cars within the pit loss behind
        let drop = 0; for (let k = i + 1; k < ord.length; k++) { const g = e2Gap(race, c, ord[k]); if (g < loss) drop++; else break; }
        const P = c.e11 && c.e11.plans && c.e11.plans[0], ch = c.e11 && c.e11.choice && c.e11.plans ? c.e11.plans.find(p => p.k === c.e11.choice) : null, plan = ch || P;
        const nx = plan && plan.at ? plan.at.find(l => l >= c.laps) : null;
        let key = '', msg = '';
        const W = race.weatherOn ? e13Cross(race, c) : null;
        if (W && W.box && W.comp !== c.tyre) { key = 'x' + W.comp; msg = `Box for ${TYRES[W.comp].name}s: the radar says ${W.gain.toFixed(1)}s better over the next ${W.path.length} laps.`; }
        else if (W && W.wait && W.comp !== c.tyre) { key = 'w' + W.comp; msg = `Stay out: ${TYRES[W.comp].name}s will be quicker in about ${W.wait} lap${W.wait > 1 ? 's' : ''}, not yet.`; }
        else if (race.sc || race.vsc) { key = 'sc' + race.leaderLap; const P52 = e52On(race) && e52Plan(race, c), D = P52 ? (P52.gain == null ? null : { diff: P52.gain }) : e10Decide(race, c); msg = D ? (D.diff > 0.8 ? `${race.sc ? 'Safety Car' : 'VSC'}: box, it's worth ${D.diff.toFixed(1)}s — the stop costs about ${(loss * (race.sc ? 0.55 : 0.65)).toFixed(0)}s instead of ${loss.toFixed(0)}s.` : `${race.sc ? 'Safety Car' : 'VSC'}: stay out, a stop would cost ${Math.max(0, -D.diff).toFixed(1)}s with these tyres.`) : ''; }
        else if (b && gB < 1.6 && b.wear > c.wear - 0.05 && c.wear > (c.planStop || 0.6) - 0.2 && left > 8) { key = 'uc' + b.d.code; msg = `${b.d.code} is ${gB.toFixed(1)}s behind and could try the undercut — we'd cover if he boxes.`; }
        else if (nx != null && nx - c.laps <= 2 && nx >= c.laps) { key = 'win' + nx; msg = `Pit window opens: Plan ${plan.k} boxes on lap ${nx}. Tyres at ${Math.round(c.wear * 100)}%; we'd rejoin ${drop ? `behind ${drop} car${drop > 1 ? 's' : ''}` : 'in clear air'}.`; }
        else if (c.wear > 0.68 && left > 3) { key = 'cliff'; msg = `Tyres at ${Math.round(c.wear * 100)}% — the drop-off starts around 70%. ${nx ? `Plan says lap ${nx}.` : 'Box soon.'}`; }
        else if (c.laps % 12 === 0 && plan) { key = 'sum' + c.laps; msg = `Plan ${plan.k}: ${e11PlanTxt(plan)}. Gap ahead ${gA > 0 && gA < 60 ? gA.toFixed(1) + 's' : '—'}, behind ${gB > 0 && gB < 60 ? gB.toFixed(1) + 's' : '—'}; tyres ${Math.round(c.wear * 100)}%.`; }
        if (msg && key !== X.last) { X.last = key; e13EngLog(race, c, msg, !key.startsWith('sum')); }
      });
    } catch (e) { }
  });
});
dkOrderTable = (function (prev) { return function (kind, S, ord) {
  const html = prev.apply(this, arguments);
  try {
    if (kind !== 'race' || DK.tab !== 'pred' || !e13on('e13Eng') || !RACE || !RACE.e13eng || !RACE.e13eng.length) return html;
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
    const s = G0.results.find(q => q.year === x.y && q.round === x.r + 1); if (!s) return;
    const own = s.rows.filter(q => !q.sharedPart), row = own.find(q => q.id === x.id && q.out); if (!row) return;
    const like = { result: own.map(q => q === row ? { pos: q.pos, out: null, time: x.t, laps: x.laps } : { pos: q.pos, out: q.out, time: q.out ? null : q.time, laps: q.laps }) }, moves = rsRank(like), at = moves.get(row.pos).pos;
    rsSave(G0, s, moves);
    news(G0, `⚖️ International Court of Appeal upholds the appeal: ${d.name} is reinstated in P${at} at ${x.track}. The championship points have been corrected.`);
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
wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e13on('e13ICA') || !RACE || !RACE.result || G.spectator) return h;
  const dq = RACE.result.filter(r => r.c && r.c.player && /Disqualified/i.test(r.c.out || ''));
  if (!dq.length) return h;
  const done = id => (G.e13ica || []).some(x => x.y === G.year && x.r === G.round - 1 && x.id === id);
  return `<div class="card" style="margin-bottom:10px"><b>🏛️ International Court of Appeal</b><div class="small mut">Disqualifications can be appealed (legal costs $0.5M; hearing in 2–4 races; most appeals are dismissed).</div>${dq.map(r => `<div class="row" style="margin-top:6px"><span class="sp">${esc(r.c.d.name)}: ${esc(r.c.out)}</span>${done(r.id) ? '<span class="chip">Appeal lodged</span>' : `<button class="sm" data-a="e13ica" data-d="${r.id}">Appeal to the ICA</button>`}</div>`).join('')}</div>` + h;
}; })(wkResults);

// ---------------- highlights from skipped races ----------------
// "Sim to end": the background thread gets the replay buffer and the clips in progress too, so their highlights survive
const E13_RUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = e12Rewire(o.race); if (D.rp) { RACE.replay = D.rp.replay || []; RACE.pendingClips = D.rp.pc || []; } let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: RACE })), n }; })()";
{ const _e13sk = e12Skip; e12Skip = function (R) {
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
  R.cars = H.cars.map((x, i) => ({ d: G.drivers[x.id] || { id: x.id, code: x.code || '???', name: x.code || '' }, t: x.col ? Object.assign({}, G.teams[x.team] || { id: x.team, name: x.team }, { color: x.col, color2: x.col2 }) : G.teams[x.team] || { id: x.team, name: x.team, color: '#8B949E' }, dist: 0, laps: 0, out: null, finished: false, pitT: 0, grid: i + 1, curLT: 90, tyre: 'M', wear: 0 }));
  return R;
}
A.e13hl = el => {
  const H = E13_HL[+el.dataset.r], clip = H && H.clips[+el.dataset.v]; if (!clip) return;
  E13_VIEW = { prev: RACE }; RACE = e13Stub(H);
  modal(`<div class="row"><h2 class="sp">🎬 R${H.round + 1} ${esc(H.short)} · ${esc(clip.label)}</h2><button class="sm" data-a="xpreplayclose">✕</button></div><div class="cvbox"><canvas id="cv"></canvas><div class="replaybadge" id="replaybadge"><span>⟲ REPLAY</span></div></div>`);
  sizeCanvas(); REPLAY = { clip, start: performance.now() }; const loop = () => { if (!REPLAY || !document.getElementById('cv')) { if (E13_VIEW) { RACE = E13_VIEW.prev; E13_VIEW = null; } return; } drawRace(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
};
if (A.xpreplayclose) { const _e13rc = A.xpreplayclose; A.xpreplayclose = function () { const r = _e13rc.apply(this, arguments); if (E13_VIEW) { RACE = E13_VIEW.prev; E13_VIEW = null; } return r; }; }

// ---------------- rest of the season in the background ----------------
const E13_SEASON = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; const HL = []; let k = 0; const of = finishRace; finishRace = function () { try { if (RACE && !RACE.sprint && D.hl) HL.push({ round: G.round, short: RACE.track.short, track: JSON.parse(JSON.stringify(RACE.track)), L: RACE.L, laps: RACE.laps, cars: RACE.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code })), clips: (RACE.highlights || []).slice(-6), win: RACE.result && RACE.result[0] ? RACE.result[0].c.d.name : '' }); } catch (e) { } return of.apply(this, arguments); }; try { while (k < D.n && G.round < G.cal.length) { calRunRace(); k++; } } finally { finishRace = of; } return { g: JSON.stringify(G), hl: HL, k }; })()";
let E13_BUSY = false;
A.e13season = el => {
  if (E13_BUSY) return; const n = el.dataset.v === 'all' ? G.cal.length - G.round : +el.dataset.v; if (!n || G.round >= G.cal.length) return;
  const w = e12Worker(); if (!w) return noThreads();
  E13_BUSY = true; const t0 = performance.now(), g0 = JSON.stringify(G);
  modal(`<h2>⏩ Simulating ${n} round${n > 1 ? 's' : ''} in the background…</h2><div class="small mut">Every weekend runs in full with the same seeds as on this page. The page stays responsive; the season continues when it's done.</div><div class="bar" style="margin-top:10px"><i id="e13bar" style="width:15%"></i></div>`);
  w.ev(E13_SEASON, { g: g0, n, hl: e13on('e13HL') }).then(res => {
    E13_BUSY = false; G = JSON.parse(res.g); WK = null; RACE = null; try { hxEnsure(G); } catch (e) { }
    if (res.hl && res.hl.length) { E13_HL = E13_HL.concat(res.hl).slice(-30); }
    news(G, `⏩ ${res.k} round${res.k > 1 ? 's' : ''} simulated in the background (${((performance.now() - t0) / 1000).toFixed(0)}s).`);
    closeModal(); VIEW = 'hq'; autosave(); render();
  }).catch(e => { E13_BUSY = false; closeModal(); toast('Background simulation failed: ' + String(e && e.message || e).slice(0, 80)); });
};
hqHome = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || G.needTeam) return h;
  let card = '';
  try {
    const left = G.cal.length - G.round;
    if (e13on('e13Season') && left > 0 && typeof Worker === 'function') card += `<div class="card"><h3>⏩ Simulate ahead</h3><div class="small mut">Run whole weekends in a background thread (practice, qualifying and the race, with your auto-strategy). Same result as simulating them here.</div><div class="row" style="margin-top:8px">${left > 1 ? `<button class="sm" data-a="e13season" data-v="1">Next round</button>` : ''}${left > 3 ? `<button class="sm" data-a="e13season" data-v="3">Next 3 rounds</button>` : ''}<button class="sm" data-a="e13season" data-v="all">Rest of the season (${left})</button></div></div>`;
    if (e13on('e13HL') && E13_HL.length) card += `<div class="card"><h3>🎬 Highlights from simulated rounds</h3>${E13_HL.slice().reverse().slice(0, 8).map(H => { const ri = E13_HL.indexOf(H); return `<div class="small" style="margin-top:4px"><b>R${H.round + 1} ${esc(H.short)}</b>${H.win ? ` · ${esc(H.win)} won` : ''}</div>${H.clips.length ? H.clips.map((c, i) => `<div class="row news"><span class="sp">L${c.lap} · ${esc(c.label)}</span><button class="sm" data-a="e13hl" data-r="${ri}" data-v="${i}">▶ Watch</button></div>`).join('') : '<div class="small mut">No clips.</div>'}`; }).join('')}<div class="small mut" style="margin-top:4px">Kept for this session.</div></div>`;
  } catch (e) { }
  return card + h;
}; })(hqHome);

// ----------------------------------------------------------------- [section: eng14.js]
// ===================== RACE ENGINE 4.5 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.5".
//  · Stop counts that match each era: the plan simulation charges an era-measured cost per stop, so committed plans
//    make about as many stops as the real races of each era.
//  · Compounds chosen per circuit: the tyre supplier nominates a harder or softer range for each circuit by its tyre
//    wear (three compounds from 2016, two in 2007–2015), which changes wear and pace in the race.
//  · HQ open during background seasons: a progress bar and a cancel button on HQ; HQ stays usable for viewing.
//  · Wet tyre allocation: intermediates and wets are allocated too, used in wet practice and qualifying, with an extra
//    set of intermediates after a wet session.
//  · Track rubber and temperature in qualifying: each run sees the rubber of its session (Q2 and Q3 quicker than Q1)
//    and the track temperature at its minute (cloud from the weather fronts cools it).
//  · Aero development token race: each team's concept has a ceiling for the season, development slows as it gets near,
//    copying the leader raises it (worth more early than late), and you have 4 major aero upgrades (tokens) a season.
//  · Season highlights reel: the best clips of the season, from watched and simulated races, to play at the review.
//  · Engineer advice you can answer: box, stay out, extend the stint or cover a rival straight from the radio.
//  · Protests by rival teams: after the race a team can protest a car ahead; the stewards decide before the result is
//    final. You can protest a rival too.
//  · Weather radar quality by era: how far ahead teams see rain, and how reliable that view is, depends on the era.

Object.assign(SIM_DEF, { e14Stops: true, e14Cmp: true, e14HQ: true, e14Wet: true, e14Quali: true, e14Tok: true, e14Reel: true, e14Ans: true, e14Prot: true, e14Radar: true });
SIM_UI.push(['Race engine 4.5', [
  ['e14Stops', 'Stop counts that match each era', 'bool'], ['e14Cmp', 'Compounds chosen per circuit', 'bool'], ['e14HQ', 'HQ open during background seasons', 'bool'],
  ['e14Wet', 'Wet tyre allocation', 'bool'], ['e14Quali', 'Track rubber and temperature in qualifying', 'bool'], ['e14Tok', 'Aero development token race', 'bool'],
  ['e14Reel', 'Season highlights reel', 'bool'], ['e14Ans', 'Engineer advice you can answer', 'bool'], ['e14Prot', 'Protests by rival teams', 'bool'], ['e14Radar', 'Weather radar quality by era', 'bool']]]);
const e14on = simOn;
const e14Era = (T, y) => { let v = T[0][1]; for (const [a, b] of T) if (y >= a) v = b; return v; };

// ---------------- stop counts that match each era ----------------
// seconds the plan simulation adds per stop, measured so committed plans match each era's real stops per car
const E14_SPEN = [[1950, 15]];
let E14_PENX = null; // calibration override
// and how fast each era's tyres wore: the 1950s–70s tyres usually lasted a race; modern ones are built for one or two stops
const E14_WEAR = [[1950, 0.38], [1982, 0.8], [1994, 0.85], [2004, 0.55], [2010, 0.38], [2011, 1.0], [2012, 0.72], [2013, 1.05], [2014, 0.75], [2017, 0.55], [2022, 0.6]];
let E14_WX = null; // calibration override
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); try { if (e14on('e14Stops') && 'SMH'.includes(c.tyre)) return r * (E14_WX != null ? E14_WX : e14Era(E14_WEAR, this.G.year)); } catch (e) { } return r; }; })(Race.prototype.wearRate);
{ const _e14ps = e11PlanSim; e11PlanSim = function (race, c, stops) {
  let T = _e14ps.apply(this, arguments);
  try { if (e14on('e14Stops') && stops > 0) T += stops * (E14_PENX != null ? E14_PENX : e14Era(E14_SPEN, race.G.year)); } catch (e) { }
  return T;
}; }

// ---------------- compounds chosen per circuit ----------------
// the supplier's range for the circuit: hard (C1–C3), middle (C2–C4) or soft (C3–C5); the middle range is the base model
function e14Range(track, y) { if (y < 2007 || !track) return null; const w = track.wear != null ? track.wear : 0.5; const r = w >= 0.7 ? 'hard' : w < 0.45 ? 'soft' : 'mid'; return r; }
const E14_RNG = { hard: { wear: 0.8, off: 0.3, names: ['C1', 'C2', 'C3'] }, mid: { wear: 1, off: 0, names: ['C2', 'C3', 'C4'] }, soft: { wear: 1.25, off: -0.3, names: ['C3', 'C4', 'C5'] } };
function e14Pair(track, y) { if (y < 2007 || y > 2015) return null; return (track.wear || 0.5) >= 0.6 ? ['M', 'H'] : ['S', 'M']; } // two compounds a weekend, 2007–2015
function e14CmpTxt(track, y) {
  const r = e14Range(track, y); if (!r) return '';
  if (y <= 2015) { const p = e14Pair(track, y); return `${y <= 2010 ? 'Bridgestone' : 'Pirelli'} brings two compounds: ${p.map(k => TYRES[k].name.toLowerCase()).join(' and ')}${r !== 'mid' ? ` (${r === 'hard' ? 'a harder' : 'a softer'} pair for this circuit)` : ''}`; }
  const R = E14_RNG[r]; return `Pirelli brings ${R.names.join(', ')} (${r === 'hard' ? 'the hardest range — high tyre wear' : r === 'soft' ? 'the softest range — low tyre wear' : 'the middle range'}): hard ${R.names[0]} · medium ${R.names[1]} · soft ${R.names[2]}`;
}
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); try { if (e14on('e14Cmp') && 'SMH'.includes(c.tyre)) { const g = e14Range(this.track, this.G.year); if (g) return r * E14_RNG[g].wear; } } catch (e) { } return r; }; })(Race.prototype.wearRate);
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && !o.quali && G0 && c && 'SMH'.includes(c.tyre) && e14on('e14Cmp')) { const g = e14Range(track, G0.year); if (g) lt += E14_RNG[g].off; } } catch (e) { }
  return lt;
}; })(lapTimeFor);
Race.prototype.slick = (function (prev) { return function (c, lapsLeft) {
  const s = prev.apply(this, arguments);
  try {
    if (!s || !e14on('e14Cmp')) return s; const P = e14Pair(this.track, this.G.year); if (!P || P.includes(s)) return s;
    const alt = s === 'S' ? 'M' : s === 'H' ? 'M' : (P[0] === 'S' ? 'S' : 'H'); return P.includes(alt) ? alt : P[0];
  } catch (e) { return s; }
}; })(Race.prototype.slick);
hxChain('raceInit', race => {
  try {
    if (!e14on('e14Cmp') || race.sprint === undefined && false) return;
    const P = e14Pair(race.track, race.G.year); if (!P) return;
    race.cars.forEach(c => { if (!'SMH'.includes(c.tyre) || P.includes(c.tyre)) return; const t = c.tyre === 'H' ? 'M' : c.tyre === 'S' ? (P.includes('S') ? 'S' : 'M') : P[1]; const to = P.includes(t) ? t : P[0];
      if (WK && WK.sets && WK.sets[c.d.id]) { returnSet(c.d.id, c.tyre, c.wear || 0); c.wear = takeSet(c.d.id, to); }
      c.tyre = to; c.used = new Set([to]); if (c.stints && c.stints[0]) c.stints[0].tyre = to; });
  } catch (e) { }
});
// every route to a pit stop (plans, the strategy simulation, your calls) ends here: only the weekend's compounds go on
Race.prototype.doPit = (function (prev) { return function (c, comp) {
  try {
    if (comp && 'SMH'.includes(comp) && e14on('e14Cmp')) { const P = e14Pair(this.track, this.G.year);
      if (P && !P.includes(comp)) { comp = comp === 'S' ? P[0] : comp === 'H' ? P[1] : (P.includes('M') ? 'M' : P[0]); }
      if (P && comp === c.tyre && this.rules && this.rules.twoCompound && !this.anyWetUsed(c) && c.used.size < 2 && 'SMH'.includes(c.tyre)) comp = P.find(x => x !== c.tyre) || comp; }
  } catch (e) { }
  return prev.call(this, c, comp);
}; })(Race.prototype.doPit);
hxChain('raceInit', race => { try { if (e14on('e14Cmp') && race.G === G && !race.sprint) { const t = e14CmpTxt(race.track, race.G.year); if (t) race.msg('🛞 ' + t, false); } } catch (e) { } });
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (e14on('e14Cmp') && WK && WK.track && G && e.t && e.t.id === G.player && !WK.e14shown) { const t = e14CmpTxt(WK.track, G.year); if (t) { WK.e14shown = 1; return h + `<div class="small mut" style="margin-top:4px">🛞 ${esc(t)}.</div>`; } } } catch (er) { } return h; }; })(e8AimBtns);
startWeekend = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (WK) delete WK.e14shown; } catch (e) { } return r; }; })(startWeekend);
render = (function (prev) { return function () { try { if (WK) delete WK.e14shown; } catch (e) { } return prev.apply(this, arguments); }; })(render);

// ---------------- wet tyre allocation ----------------
const e14WetAl = y => y >= 2007 ? { I: 4, W: 3 } : null;
tyreAllocation = (function (prev) { return function (G0, sprint) { const a = prev.apply(this, arguments); try { if (a && e14on('e14Wet')) { const w = e14WetAl(G0.year); if (w) return Object.assign({}, a, w); } } catch (e) { } return a; }; })(tyreAllocation);
runPractice = (function (prev) { return function (G0, wk, session) {
  const rows = prev.apply(this, arguments);
  try {
    if (!e14on('e14Wet') || !wk || !wk.sets) return rows;
    const w = wk.e11fp ? wk.e11fp[(session || 1) - 1] || 0 : 0; if (w < 0.25) return rows;
    const comp = w > 0.62 ? 'W' : 'I', rng = e9Mulberry(e9SeedOf(G0, 'e14wet' + session));
    wk.entries.forEach(e => { const S = wk.sets[e.d.id]; if (!S || !S[comp]) return; const n = rng() < 0.5 ? 1 : 2; for (let k = 0; k < n; k++) { const i = S[comp].indexOf(0); if (i >= 0) S[comp][i] = +(0.3 + rng() * 0.25).toFixed(2); }
      if (S.I) { let j = -1; S.I.forEach((x, q) => { if (x > 0 && (j < 0 || x > S.I[j])) j = q; }); if (j >= 0) S.I.splice(j, 1); S.I.push(0); } }); // a wet session: one used set of intermediates swapped for a new one
    if (G0.player) news(G0, `🌧️ FP${session} was wet: every driver hands back a used set of intermediates for a new one.`);
  } catch (e) { }
  return rows;
}; })(runPractice);
if (typeof XPH.qualiSetPenalty === 'function') { const _e14qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  if (!e14on('e14Wet') || wet <= 0.25 || !WK || !WK.sets || !WK.sets[e.d.id]) return _e14qp(e, wet);
  const c = wet > 0.65 ? 'W' : 'I'; if (!WK.sets[e.d.id][c]) return 0; const w = takeSet(e.d.id, c); returnSet(e.d.id, c, Math.max(w, 0.15)); return w * 1.5;
}; }

// ---------------- track rubber and temperature in qualifying ----------------
const E14_QRUB = { Q1: 0, Q2: 0.12, Q3: 0.22, SQ1: 0, SQ2: 0.1, SQ3: 0.18 };
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e14on('e14Quali') || !wk) return;
      const lab = String(opts.label || ''), m = lab.match(/S?Q[123]/), key = m ? m[0] : null, rub = (key && E14_QRUB[key] || 0) * (0.6 + (wk.track.evo != null ? wk.track.evo : 0.5) * 0.8) * (this.wet > 0.25 ? 0.2 : 1);
      const F = wk.e11f || [], tq = wk.e12tt ? wk.e12tt.q : null, h0 = 30 + (key === 'Q2' ? 0.4 : key === 'Q3' ? 0.7 : 0);
      this.cars.forEach(c => c.runs.forEach(r => {
        let d = -rub;
        if (tq != null) { const h = h0 + r.start / 3600, cl = F.some(f => h > f.from - 0.75 && h < f.to + 0.5) ? 1 : 0, tt = tq - 1.5 * (h - 30) - 7 * cl; d += (Math.abs(tt - 38) - Math.abs(tq - 38)) * 0.012; r.e14tt = tt; }
        r.fly += d;
      }));
      this.e14rub = rub; if (rub > 0.05 && G0 === G) this.msg(`🛞 The track has rubbered in: about ${rub.toFixed(2)}s quicker than in Q1`, false);
    } catch (e) { }
  }
};

// ---------------- aero development token race ----------------
const E14_TOK = 4;
function e14Ar(G0) {
  if (!G0 || !G0.teams) return null;
  if (!G0.e14ar || G0.e14ar.y !== G0.year) { G0.e14ar = { y: G0.year, t: {} }; Object.values(G0.teams).forEach(t => { const r = e7R(t.id + ':ceil:' + G0.year); G0.e14ar.t[t.id] = { base: t.aero, ceil: +(t.aero + 2 + r * 6 * clamp(t.dev || 1, 0.6, 1.4)).toFixed(2), tok: 0 }; }); }
  Object.values(G0.teams).forEach(t => { if (!G0.e14ar.t[t.id]) G0.e14ar.t[t.id] = { base: t.aero, ceil: t.aero + 4, tok: 0 }; });
  return G0.e14ar;
}
const e14Head = (A, t, a) => { const X = A.t[t.id]; if (!X) return 1; const span = Math.max(0.5, X.ceil - X.base); return clamp((X.ceil - a) / span, 0.1, 1); };
applyRaceResult = (function (prev) { return function (G0, race) {
  if (!e14on('e14Tok') || !race || race.sprint) return prev.apply(this, arguments);
  const A = e14Ar(G0), pre = {}; Object.values(G0.teams).forEach(t => pre[t.id] = t.aero);
  const pend = (G0.projects || []).filter(p => p.area === 'aero'), lead = rivalTeams(G0).sort((a, b) => (A.t[b.id] ? A.t[b.id].ceil : 0) - (A.t[a.id] ? A.t[a.id].ceil : 0))[0];
  const out = prev.apply(this, arguments);
  try {
    const done = pend.filter(p => !(G0.projects || []).includes(p)), me = G0.teams[G0.player], prog = G0.cal.length ? G0.round / G0.cal.length : 0;
    let major = 0; done.forEach(p => { if (!p.e13 && !p.e13cp) major++; });
    Object.values(G0.teams).forEach(t => {
      const d = t.aero - pre[t.id]; if (!(d > 0)) return;
      let f = e14Head(A, t, pre[t.id]);
      if (t.id === G0.player) { const X = A.t[t.id]; if (major) { const over = Math.max(0, X.tok + major - E14_TOK); X.tok += major; if (over) f *= 0.4; } if (done.some(p => p.e13cp)) f *= 1 - 0.6 * prog; }
      t.aero = pre[t.id] + d * f;
    });
    if (done.some(p => p.e13cp) && lead && A.t[G0.player]) { const X = A.t[G0.player], L = A.t[lead.id]; if (L.ceil > X.ceil) { X.ceil = +(X.ceil + (L.ceil - X.ceil) * 0.5 * (1 - 0.6 * prog)).toFixed(2); news(G0, `📐 Copying ${lead.name}'s concept raises your aero ceiling to ${X.ceil.toFixed(1)}.`); } }
    if (me && major && A.t[me.id].tok === E14_TOK) news(G0, `🎟️ That was your last major aero upgrade (token) of the season: further aero parts only bring small gains.`);
  } catch (e) { }
  return out;
}; })(applyRaceResult);
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e14on('e14Tok')) return h;
  const A = e14Ar(G), X = A.t[G.player], me = G.teams[G.player]; if (!X) return h;
  const pct = clamp((me.aero - X.base) / Math.max(0.5, X.ceil - X.base), 0, 1), L = rivalTeams(G).sort((a, b) => A.t[b.id].ceil - A.t[a.id].ceil)[0];
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero development race</h3><div class="small mut">This season's concept: ${Math.round(pct * 100)}% developed (aero ${me.aero.toFixed(1)} of a ceiling near ${X.ceil.toFixed(1)}). Gains slow as you get closer. Major aero upgrades: ${Math.min(X.tok, E14_TOK)} of ${E14_TOK} tokens used${X.tok >= E14_TOK ? ' — further parts bring only small gains' : ''}.${L ? ` The strongest concept looks like ${esc(L.name)}'s: copying it raises your ceiling, worth more early in the season.` : ''}</div></div></div>`);
}; })(hqCar);

// ---------------- season highlights reel ----------------
let E14_REEL = { y: null, items: [] };
function e14ClipScore(c, laps) { let s = 1; if (/Lead change/.test(c.label)) s = 3 + (laps && c.lap >= laps - 5 ? 4 : 0); else if (/crash/i.test(c.label)) s = 2.5; return s + (laps ? c.lap / laps : 0) * 0.5; }
function e14ReelAdd(H) {
  if (!e14on('e14Reel') || !H || !H.clips || !H.clips.length) return;
  if (E14_REEL.y !== G.year) E14_REEL = { y: G.year, items: [] };
  H.clips.forEach((c, i) => E14_REEL.items.push({ H, i, score: e14ClipScore(c, H.laps) }));
  E14_REEL.items.sort((a, b) => b.score - a.score); E14_REEL.items = E14_REEL.items.slice(0, 12);
}
const e14Pack = R => ({ round: G.round, short: R.track.short, track: R.track, L: R.L, laps: R.laps, cars: R.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code, col: c.t.color, col2: c.t.color2 })), clips: (R.highlights || []).slice(), win: R.result && R.result[0] ? R.result[0].c.d.name : '' });
finishRace = (function (prev) { return function () { try { if (RACE && !RACE.sprint && RACE.G === G && e14on('e14Reel')) e14ReelAdd(e14Pack(RACE)); } catch (e) { } return prev.apply(this, arguments); }; })(finishRace);
A.e14reel = el => {
  const list = E14_REEL.items.slice(0, el && el.dataset && el.dataset.v ? +el.dataset.v : 8); if (!list.length) return; let k = 0, prevR = RACE;
  const play = () => {
    if (k >= list.length || !document.getElementById('cv')) { REPLAY = null; RACE = prevR; return; }
    const it = list[k++], clip = it.H.clips[it.i]; RACE = e13Stub(it.H); const lab = document.getElementById('e14lab'); if (lab) lab.textContent = `${k}/${list.length} · R${it.H.round + 1} ${it.H.short} · L${clip.lap} · ${clip.label}`;
    REPLAY = { clip, start: performance.now() };
  };
  modal(`<div class="row"><h2 class="sp">🎞️ ${G.year} season highlights</h2><button class="sm" data-a="xpreplayclose">✕</button></div><div class="small" id="e14lab"></div><div class="cvbox"><canvas id="cv"></canvas><div class="replaybadge" id="replaybadge"><span>⟲ REEL</span></div></div>`);
  sizeCanvas(); E13_VIEW = { prev: prevR }; play();
  const loop = () => { if (!document.getElementById('cv')) { REPLAY = null; RACE = prevR; E13_VIEW = null; return; } if (!REPLAY) play(); if (!REPLAY) { closeModal(); RACE = prevR; E13_VIEW = null; return; } try { drawRace(); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
};
const e14ReelCard = () => !e14on('e14Reel') || !E14_REEL.items.length || E14_REEL.y !== G.year ? '' : `<div class="card"><h3>🎞️ Season highlights reel</h3>${E14_REEL.items.slice(0, 8).map(it => { const c = it.H.clips[it.i]; return `<div class="small">R${it.H.round + 1} ${esc(it.H.short)} · L${c.lap} · ${esc(c.label)}</div>`; }).join('')}<button class="sm" data-a="e14reel" data-v="8" style="margin-top:6px">▶ Play the reel</button><div class="small mut" style="margin-top:4px">From the races of this session, watched or simulated.</div></div>`;
viewSeasonEnd = (function (prev) { return function () { const h = prev.apply(this, arguments); try { return h + e14ReelCard(); } catch (e) { return h; } }; })(viewSeasonEnd);
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string' && G && !G.needTeam && G.round >= G.cal.length) return e14ReelCard() + h; } catch (e) { } return h; }; })(hqHome);

// ---------------- HQ open during background seasons ----------------
const E14_SEASON = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; const HL = []; let k = 0; const of = finishRace; finishRace = function () { try { if (RACE && !RACE.sprint && D.hl) HL.push({ round: G.round, short: RACE.track.short, track: JSON.parse(JSON.stringify(RACE.track)), L: RACE.L, laps: RACE.laps, cars: RACE.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code })), clips: (RACE.highlights || []).slice(-6), win: RACE.result && RACE.result[0] ? RACE.result[0].c.d.name : '' }); } catch (e) { } return of.apply(this, arguments); }; try { while (k < D.n && G.round < G.cal.length) { calRunRace(); k++; postMessage({ prog: k, n: D.n, round: G.round }); } } finally { finishRace = of; } return { g: JSON.stringify(G), hl: HL, k }; })()";
let E14_BG = null; // { n, k, t0 }
function e14Banner() { if (!E14_BG) return ''; const p = Math.round(E14_BG.k / E14_BG.n * 100); return `<div class="card hl" id="e14bg"><h3>⏩ Simulating ${E14_BG.n} round${E14_BG.n > 1 ? 's' : ''} in the background</h3><div class="small mut">${E14_BG.k} of ${E14_BG.n} done. You can look around HQ; changes wait until it finishes.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, p)}%"></i></div><button class="sm" data-a="e14cancel" style="margin-top:8px">Cancel</button></div>`; }
const E14_OK = new Set(['tab', 'e14cancel', 'e13hl', 'xpreplayclose', 'e14reel', 'closemodal', 'modalclose']);
document.addEventListener('click', e => { if (!E14_BG) return; const el = e.target.closest && e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a; if (E14_OK.has(a) || /^(hx|dk|prof|tprof|dprof|show|view|open)/i.test(a)) return; e.stopPropagation(); e.preventDefault(); toast('Wait for the background simulation to finish (or cancel it)'); }, true);
A.e14cancel = () => { if (!E14_BG) return; try { if (E12_W) E12_W.terminate(); } catch (e) { } E12_W = null; E14_BG = null; E13_BUSY = false; toast('Background simulation cancelled — nothing changed'); render(); };
if (A.e13season) { const _e14ss = A.e13season; A.e13season = el => {
  if (!e14on('e14HQ')) return _e14ss(el);
  if (E13_BUSY || E14_BG) return; const n = el.dataset.v === 'all' ? G.cal.length - G.round : +el.dataset.v; if (!n || G.round >= G.cal.length) return;
  const w = e12Worker(); if (!w) return noThreads();
  if (!w.e14p) { const om = w.onmessage; w.onmessage = e => { if (e.data && e.data.prog != null) { if (E14_BG) { E14_BG.k = e.data.prog; const b = document.getElementById('e14bg'); if (b) b.outerHTML = e14Banner(); } return; } om(e); }; w.e14p = 1; }
  E13_BUSY = true; E14_BG = { n, k: 0, t0: performance.now() }; const g0 = JSON.stringify(G); render();
  w.ev(E14_SEASON, { g: g0, n, hl: e13on('e13HL') }).then(res => {
    const t0 = E14_BG ? E14_BG.t0 : performance.now(); E13_BUSY = false; E14_BG = null; G = JSON.parse(res.g); WK = null; RACE = null; try { hxEnsure(G); } catch (e) { }
    if (res.hl && res.hl.length) { E13_HL = E13_HL.concat(res.hl).slice(-30); res.hl.forEach(e14ReelAdd); }
    news(G, `⏩ ${res.k} round${res.k > 1 ? 's' : ''} simulated in the background (${((performance.now() - t0) / 1000).toFixed(0)}s).`);
    autosave(); render();
  }).catch(e => { E13_BUSY = false; const was = E14_BG; E14_BG = null; if (was) toast('Background simulation failed: ' + String(e && e.message || e).slice(0, 80)); render(); });
}; }
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); return E14_BG && typeof h === 'string' ? e14Banner() + h.replace(/<div class="card"><h3>⏩ Simulate ahead[\s\S]*?<\/div><\/div><\/div>/, '') : h; }; })(hqHome);

// ---------------- engineer advice you can answer ----------------
{ const _e14el = e13EngLog; e13EngLog = function (race, c, s, radioToo) {
  if (!e14on('e14Ans') || !radioToo || !c.player) return _e14el.apply(this, arguments);
  _e14el(race, c, s, false);
  let acts = null;
  if (/^Box for /.test(s)) acts = [['Box', 'e14box'], ['Stay out', 'e14stay']];
  else if (/^Stay out:/.test(s)) acts = [['Box anyway', 'e14box'], ['OK', 'e14ok']];
  else if (/Safety Car|VSC/.test(s)) acts = [['Box', 'e14box'], ['Stay out', 'e14stay']];
  else if (/undercut/.test(s)) acts = [['Cover him', 'e14cover'], ['Ignore', 'e14ok']];
  else if (/Pit window opens/.test(s)) acts = [['Box now', 'e14box'], ['Extend the stint', 'e14ext']];
  else if (/drop-off/.test(s)) acts = [['Box', 'e14box'], ['Extend', 'e14ext']];
  if (race.radio) { radio(race, c, s, acts); if (acts && race.radio[0]) race.radio[0].e14 = { cover: (s.match(/^(\w{3}) is/) || [])[1] || null }; }
}; }
// the engineer also calls the pit window by the tyres (once a stint), so there is always a call to answer
hxChain('onLap', race => {
  if (!e14on('e14Ans') || !e13on('e13Eng') || !race.started || race.G !== G || !G.player || race.done || race.sc || race.vsc) return;
  e13Quiet(() => { try {
    const ord = raceOrd(race), loss = e10PitLoss(race);
    race.cars.filter(c => c.player && !c.out && !c.finished && 'SMH'.includes(c.tyre)).forEach(c => {
      const left = race.laps - c.laps, X = recOf(c).wetSets || (recOf(c).wetSets = {}); if (X.st === c.stops || left < 6 || c.wear < (c.planStop || 0.6) - e15WinOff()) return; X.st = c.stops;
      const i = ord.indexOf(c); let drop = 0; for (let k = i + 1; k < ord.length; k++) { if (e2Gap(race, c, ord[k]) < loss) drop++; else break; }
      const nt = race.slick(c, left) || 'M';
      e13EngLog(race, c, `Pit window opens: tyres at ${Math.round(c.wear * 100)}%, ${TYRES[nt].name}s ready. We'd rejoin ${drop ? `behind ${drop} car${drop > 1 ? 's' : ''}` : 'in clear air'}; extending costs about ${(2.8 * (c.wear + 0.1) ** 2 - 2.8 * c.wear ** 2).toFixed(1)}s a lap more.`, true);
    });
  } catch (e) { } });
});
{ const _e14ra = radioAction; radioAction = function (race, id, act) {
  if (!String(act).startsWith('e14')) return _e14ra.apply(this, arguments);
  const r = race.radio.find(x => x.id === id); if (!r) return; const c = r.c; r.actions = null; r.answer = act; const left = race.laps - c.laps;
  const W = race.weatherOn ? e13Cross(race, c) : null, plan = c.e11 && c.e11.plans && (c.e11.choice ? c.e11.plans.find(p => p.k === c.e11.choice) : c.e11.plans[0]);
  if (act === 'e14box') { c.pitReq = W && W.comp !== c.tyre && (W.box || W.wait) ? W.comp : (plan && plan.tyres && plan.tyres[0]) || race.slick(c, left) || 'M'; race.msg(`📻 ${c.d.code}: "Box, box." (${TYRES[c.pitReq].name}s)`, false); }
  if (act === 'e14stay') { recOf(c).holdPace = c.laps + 3; race.msg(`📻 ${c.d.code}: "Staying out."`, false); }
  if (act === 'e14ext') { recOf(c).extend = (recOf(c).extend || 0) + 0.08; recOf(c).holdPace = c.laps + 2; race.msg(`📻 ${c.d.code}: "Extending the stint."`, false); }
  if (act === 'e14cover') { const b = race.cars.find(x => x.d.code === (r.e14 && r.e14.cover)); if (b) { recOf(c).cover = { id: b.d.id, stops: b.stops, until: c.laps + 4 }; race.msg(`📻 ${c.d.code}: "Copy, we'll cover ${b.d.code}."`, false); } }
};
}
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!c.player) return comp;
    if (recOf(c).cover) { const b = this.cars.find(x => x.d.id === recOf(c).cover.id); if (c.laps > recOf(c).cover.until || !b) recOf(c).cover = null; else if (b.stops > recOf(c).cover.stops || b.pitT > 0) { recOf(c).cover = null; return this.slick(c, this.laps - c.laps) || c.tyre; } }
    if (recOf(c).holdPace != null && c.laps < recOf(c).holdPace && comp && 'SMH'.includes(comp) && 'SMH'.includes(c.tyre) && c.wear < 0.9) return null;
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { if (recOf(c).extend) { recOf(c).extend = 0; } recOf(c).holdPace = null; });
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); return recOf(c).extend ? r * (1 - Math.min(0.15, recOf(c).extend)) : r; }; })(Race.prototype.wearRate); // nursing the tyres
lapTimeFor = (function (prev) { return function (G0, c, track, o) { const lt = prev.apply(this, arguments); return c && recOf(c).extend && o && !o.quali ? lt + recOf(c).extend * 2.5 : lt; }; })(lapTimeFor);

// ---------------- protests ----------------
const E14_PROT = [
  { k: 'yellow', why: 'overtaking under yellow flags', p: 0.3, pen: 10, tech: false },
  { k: 'limits', why: 'leaving the track and gaining an advantage', p: 0.35, pen: 5, tech: false },
  { k: 'release', why: 'an unsafe release from the pit stop', p: 0.25, pen: 5, tech: false },
  { k: 'flex', why: 'a rear wing that flexes at speed', p: 0.08, pen: 0, tech: true, y: 1980 },
  { k: 'fuel', why: 'exceeding the fuel-flow limit', p: 0.12, pen: 0, tech: true, y: 2014 },
  { k: 'floor', why: 'an illegal floor', p: 0.06, pen: 0, tech: true, y: 1983 }
];
const e14Fmt = () => { try { return WK && ['ld', 'ar', 'cc', 'kos', 'th', 'cw', 'wc', 'h2gp'].some(k => WK[k]); } catch (e) { return false; } }; // special formats keep their own results
function e14Amend(R, row, sec, dsq) { // apply a penalty after the race and re-sort the classification
  const c = row.c;
  if (dsq) { c.out = 'Disqualified (protest)'; row.out = c.out; row.time = null; }
  else { if (row.time != null) row.time += sec; c.penalty = (c.penalty || 0) + sec; c.finishT = (c.finishT || 0) + sec; }
  return rsRank(R);
}
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  try {
    if (was || !e14on('e14Prot') || !this.result || this.sprint || !this.e2 || !this.e2.std || e14Fmt()) return r;
    const rng = e9Mulberry(e9HashU((this.e9seed || 1) + ':protest')), gr = e55Grudge(this); if (rng() > 0.14 && gr < 1) return r;
    const fin = this.result.filter(x => x.time != null).slice(0, 10); if (fin.length < 3) return r;
    const i0 = 1 + Math.floor(rng() * (fin.length - 1)), i = gr > 0 ? gr : i0; if (gr <= 0 && e55Friend(this, fin[i], fin[i - 1])) return r; const tgt = fin[i - 1], by = fin[i]; if (!tgt || !by || tgt.c.t === by.c.t) return r;
    const opts = E14_PROT.filter(p => !p.y || this.G.year >= p.y), P = opts[Math.floor(rng() * opts.length)];
    const odds = P.p * (P.k === 'limits' ? 1 + (tgt.c.p3tl || 0) * 0.3 : 1), up = rng() < odds;
    this.e14prot = { by: by.c.t.name, byC: by.c.d.code, tgt: tgt.c.d.code, tgtId: tgt.id, why: P.why, up, pen: P.tech ? 'dsq' : P.pen };
    this.msg(`📝 ${by.c.t.name} protests ${tgt.c.d.code} for ${P.why}`, tgt.c.player || by.c.player);
    if (tgt.c.player && this.G === G && e15on('e15Hear')) { this.e15hear = { by: by.c.t.name, tgt: tgt.c.d.code, tgtId: tgt.id, k: P.k }; this.e14prot.pending = 1; this.msg(`⚖️ The stewards will hear the protest against ${tgt.c.d.code} after the race`, true); return r; }
    if (up) { e14Amend(this, tgt, P.pen, P.tech); this.msg(`⚖️ Protest upheld: ${tgt.c.d.code} ${P.tech ? 'is DISQUALIFIED' : `gets a ${P.pen}-second time penalty`}`, true); }
    else this.msg(`⚖️ Protest dismissed: ${tgt.c.d.code}'s result stands`, false);
  } catch (e) { }
  return r;
}; })(Race.prototype.finish);
wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e14on('e14Prot') || !RACE || !RACE.result || RACE.sprint) return h;
  let card = '';
  const P = RACE.e14prot; if (P && !P.pending) card += `<div class="small" style="margin-top:4px">📝 ${esc(P.by)} protested ${esc(P.tgt)} for ${esc(P.why)} — <b>${P.up ? (P.pen === 'dsq' ? 'upheld: disqualified' : `upheld: +${P.pen}s`) : 'dismissed'}</b>.</div>`;
  if (!G.spectator && !RACE.e14mine && !(RACE.e15hear && !RACE.e15hear.done)) { // one hearing at a time
    const fin = RACE.result.filter(r => r.time != null), mine = fin.findIndex(r => r.c && r.c.player);
    if (mine > 0) { const a = fin[mine - 1]; if (a && !a.c.player) card += `<div class="row" style="margin-top:6px"><span class="sp small">Protest ${esc(a.c.d.name)} (ahead of your best car) — fee $0.1M:</span>${E14_PROT.filter(p => !p.y || G.year >= p.y).slice(0, 4).map(p => `<button class="sm" data-a="e14protest" data-d="${a.id}" data-v="${p.k}" title="${esc(p.why)}">${p.k === 'yellow' ? 'Yellow flags' : p.k === 'limits' ? 'Track limits' : p.k === 'release' ? 'Unsafe release' : p.k === 'flex' ? 'Flexi-wing' : p.k === 'fuel' ? 'Fuel flow' : 'Floor'}</button>`).join('')}</div>`; }
  }
  return card ? `<div class="card" style="margin-bottom:10px"><b>📝 Protests</b>${card}</div>` + h : h;
}; })(wkResults);

// ---------------- weather radar quality by era ----------------
const E14_RAD = [[1950, { see: 1, err: 0.25 }], [1980, { see: 2, err: 0.2 }], [1995, { see: 3, err: 0.12 }], [2005, { see: 4, err: 0.07 }], [2013, { see: 6, err: 0.03 }]];
{ const _e14wp = e13WetPath; e13WetPath = function (race, H, see) {
  if (!e14on('e14Radar')) return _e14wp.apply(this, arguments);
  const R = e14Era(E14_RAD, race.G.year), s = Math.min(see, R.see);
  const P0 = race.plan; const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':radar:' + race.leaderLap)); // an older forecast misjudges how hard and when
  race.plan = (P0 || []).map(p => ({ lap: p.lap + (R.err > 0.1 && rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0), target: clamp(p.target + (rng() - 0.5) * 2 * R.err, 0, 1) }));
  try { return _e14wp.call(this, race, H, s); } finally { race.plan = P0; }
}; }
{ const _e14r = e6Radar; e6Radar = function (race) { const o = _e14r.apply(this, arguments); try { if (o && e14on('e14Radar') && o.incoming) { const s = e14Era(E14_RAD, race.G.year).see; if (o.incoming > s) { o.incoming = 0; o.show = race.wet > 0.03; } } } catch (e) { } return o; }; }

// ----------------------------------------------------------------- [section: eng15.js]
// ===================== RACE ENGINE 4.6 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.6".
//  · Winning margins per era: the spread of car performance in the race (not qualifying) is scaled per era, measured
//    with background threads so median winning margins match each era.
//  · Saved highlights: the season's best clips are kept in the save in a compact form, so the reel survives a restart.
//  · First-lap damage by era: cars in older eras drive on with light damage instead of pitting for a new nose.
//  · Qualifying on the race compounds: qualifying runs use the softest compound the supplier brought, and the top ten
//    start the race on it (2010–2021); pole times stay anchored to the real ones.
//  · Stewards' hearings: a protest against your car, or one you lodge, is heard with the evidence you choose.
//  · Engineer trust: following (or ignoring) your engineer's calls, and how they turn out, changes how early and how
//    confidently the calls come.
//  · Development directions: evolve this year's concept or start a new one for next season.
//  · Driver fatigue in long races: late in long or hot races drivers lose consistency, most in the eras without power
//    steering.
//  · Team radio restrictions by era: pit boards before 1985, restricted coaching in 2016, full radio otherwise.
//  · Background championship what-ifs: the rest of the season run many times in background threads for title odds.

Object.assign(SIM_DEF, { e15Margin: true, e15Save: true, e15L1: true, e15QCmp: true, e15Hear: true, e15Trust: true, e15Dir: true, e15Fat: true, e15Radio: true, e15What: true });
SIM_UI.push(['Race engine 4.6', [
  ['e15Margin', 'Winning margins per era', 'bool'], ['e15Save', 'Saved highlights', 'bool'], ['e15L1', 'First-lap damage by era', 'bool'],
  ['e15QCmp', 'Qualifying on the race compounds', 'bool'], ['e15Hear', "Stewards' hearings", 'bool'], ['e15Trust', 'Engineer trust', 'bool'],
  ['e15Dir', 'Development directions', 'bool'], ['e15Fat', 'Driver fatigue in long races', 'bool'], ['e15Radio', 'Team radio restrictions by era', 'bool'], ['e15What', 'Background championship what-ifs', 'bool']]]);
const e15on = simOn;

// ---------------- winning margins per era ----------------
// A leader with a big lead manages the pace (tyres, engine, fuel) instead of pushing to the flag, so the final
// margin settles near what each era's winners actually took home. The threshold is per era, measured with
// background threads against the median winning margins of the calibration targets; the slowdown grows with the lead.
const E15_LEAD = [[1950, 45], [1960, 28], [1965, 24], [1970, 15], [1975, 13], [1980, 11], [1985, 15], [1990, 15], [1995, 17], [2000, 14], [2005, 13], [2010, 4.5], [2015, 7], [2020, 5.5]];
let E15_TX = null; // calibration override (multiplier on the table; a large value switches it off)
function e15Cruise(race, c) {
  if (!e15on('e15Margin') || !race.started || race.sc || race.vsc || c.out || c.finished || !race.e2 || !race.e2.std) return 0;
  const ord = raceOrd(race); if (ord[0] !== c || !ord[1]) return 0;
  const T = e14Era(E15_LEAD, race.G.year) * (E15_TX != null ? E15_TX : 1), gap = e2Gap(race, c, ord[1]), left = race.laps - c.laps;
  if (gap <= T || left > Math.max(12, race.laps * 0.45)) return 0;
  return Math.min(1.2, (gap - T) * 0.12);
}
hxVal('lapDelta', 0, (v, race, c) => { try { const k = e15Cruise(race, c); if (k > 0) { v += k; if (!race.e15cr && race.G === G) { race.e15cr = 1; race.msg(`🧘 ${c.d.code} has a big lead and is managing the pace to the flag`, false); } } } catch (e) { } return v; });

// ---------------- first-lap damage by era ----------------
// how often a car hit on the opening laps drives on instead of pitting (older cars had no nose to change, and
// the cut tyre often held); recent cars nearly always pit for a new front wing or tyre
const E15_L1 = [[1950, 0.75], [1982, 0.55], [1994, 0.3], [2010, 0.12]];
hxChain('onStep', race => {
  try {
    if (!e15on('e15L1') || !race.started || race.leaderLap > 2 || race.wet > 0.2 || !race.e2 || !race.e2.std) return;
    for (const c of race.cars) {
      const had = recOf(c).pressed; recOf(c).pressed = c.pitReq || null; if (!c.pitReq || had || c.out || !'SMH'.includes(c.tyre) || c.wear > 0.25 || recOf(c).lap1) continue;
      recOf(c).lap1 = 1; const r = e9Mulberry(e9HashU((race.e9seed || 1) + ':l1:' + c.d.id))();
      if (r < e14Era(E15_L1, race.G.year)) { c.pitReq = null; recOf(c).pressed = null; c.dmg = Math.max(c.dmg || 0, 0.08); if (c.e2) c.e2.floor = Math.min(0.35, (c.e2.floor || 0) + 0.08); race.msg(`🔧 ${c.d.code}: the damage turns out to be light — drives on, about 0.2s a lap slower`, c.player || c.fav); }
    }
  } catch (e) { }
});

// ---------------- qualifying on the race compounds ----------------
// 2007–2015: the allocation follows the two compounds brought (the softer one is the option, the harder the prime)
{ const _e15is = initSets; initSets = function (wk) {
  const r = _e15is.apply(this, arguments);
  try {
    if (!e15on('e15QCmp') || !wk || !wk.sets || !wk.track) return r;
    const P = e14Pair(wk.track, G.year); if (!P) return r;
    Object.values(wk.sets).forEach(S => { const nS = (S.S || []).length, nM = (S.M || []).length, nH = (S.H || []).length;
      if (P[0] === 'M') { S.M = Array(nS).fill(0); S.H = Array(nM + nH).fill(0); S.S = []; } else { S.M = Array(nM + nH).fill(0); S.H = []; } });
  } catch (e) { }
  return r;
}; }
if (typeof XPH.qualiSetPenalty === 'function') { const _e15qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  try {
    if (e15on('e15QCmp') && wet <= 0.25 && WK && WK.sets && WK.sets[e.d.id]) {
      const P = e14Pair(WK.track, G.year); if (P && P[0] === 'M') { const w = takeSet(e.d.id, 'M'); returnSet(e.d.id, 'M', Math.max(w, 0.18)); return w * 3; }
    }
  } catch (er) { }
  return _e15qp(e, wet);
}; }
hxChain('raceInit', race => {
  try {
    if (!e15on('e15QCmp') || !WK || !WK.sets || race.sprint) return;
    const y = race.G.year, P = e14Pair(race.track, y); if (!P || P[0] !== 'M' || y < 2010 || race.wet >= 0.2) return;
    race.cars.forEach(c => { if (c.grid > 10 || c.tyre !== 'M') return; returnSet(c.d.id, 'M', c.wear || 0); c.wear = takeSet(c.d.id, 'M', 'used'); recOf(c).qtyre = 1; });
  } catch (e) { }
});

// ---------------- stewards' hearings ----------------
const E15_EV = { onboard: { name: 'Onboard video', m: { limits: 0.5, yellow: 0.75, release: 0.8, flex: 1, floor: 1, fuel: 1 } }, telemetry: { name: 'Telemetry', m: { limits: 0.9, yellow: 0.5, release: 0.6, flex: 0.6, floor: 0.8, fuel: 0.5 } }, statement: { name: 'Team manager statement', m: { limits: 0.9, yellow: 0.9, release: 0.9, flex: 0.9, floor: 0.9, fuel: 0.9 } }, none: { name: 'No evidence', m: {} } };
function e15Hearing(R, H, ev) {
  if (!R || !H || H.done) return; H.done = 1; H.ev = ev;
  const P = E14_PROT.find(p => p.k === H.k); if (!P) return; const mm = (E15_EV[ev] && E15_EV[ev].m[H.k]) || 1;
  let odds = H.mine ? Math.min(0.9, P.p * 0.8 / mm) : P.p * mm; odds = e17Odds(R, H, ev, P, odds); // your evidence helps your own case: as the accused it lowers the odds, as the accuser it raises them
  const up = e9Mulberry(e9HashU((R.e9seed || 1) + ':hear:' + H.tgtId + ':' + H.k + ':' + ev))() < odds; H.up = up; H.odds = odds;
  const row = R.result.find(x => x.id === H.tgtId); if (!row) return;
  if (!up) { if (R.G === G) news(G, `⚖️ Hearing: the stewards dismiss ${H.by}'s protest against ${row.c.d.name} (${P.why})${ev !== 'none' ? ` after seeing the ${E15_EV[ev].name.toLowerCase()}` : ''}.`); return; }
  const moves = e14Amend(R, row, P.pen, P.tech);
  if (R.e15applied) rsSave(R.G, rsOf(R), moves);
  if (R.G === G) news(G, `⚖️ Hearing: ${H.by}'s protest against ${row.c.d.name} is upheld (${P.why}) — ${P.tech ? 'disqualified' : `+${P.pen}s`}. The classification has been amended.`);
}
applyRaceResult = (function (prev) { return function (G0, race) { const o = prev.apply(this, arguments); try { if (race) race.e15applied = 1; } catch (e) { } return o; }; })(applyRaceResult);
A.e15ev = el => { const R = RACE; if (!R || !R.e15hear) return; e15Hearing(R, R.e15hear, el.dataset.v); autosave(); render(); };
const e15Pending = () => { try { if (RACE && RACE.e15hear && !RACE.e15hear.done) e15Hearing(RACE, RACE.e15hear, 'none'); } catch (e) { } };
if (A.tohq) { const _e15th = A.tohq; A.tohq = function () { e15Pending(); return _e15th.apply(this, arguments); }; }
startWeekend = (function (prev) { return function () { e15Pending(); return prev.apply(this, arguments); }; })(startWeekend);
// your own protests go to a hearing
A.e14protest = el => {
  const R = RACE, id = el.dataset.d, k = el.dataset.v; if (!R || !R.result || R.e14mine) return; const row = R.result.find(x => x.id === id); if (!row || row.time == null) return;
  const me = G.teams[G.player]; if (!me) return; R.e14mine = 1; me.money -= 0.1;
  if (!e15on('e15Hear')) { const H = { by: me.name, tgtId: id, k, mine: 1 }; R.e15hear = H; e15Hearing(R, H, 'statement'); autosave(); render(); return; }
  if (R.e15hear) R.e15old = R.e15hear;
  R.e15hear = { by: me.name, tgt: row.c.d.code, tgtId: id, k, mine: 1, why: (E14_PROT.find(p => p.k === k) || {}).why };
  toast('Protest lodged — choose your evidence for the hearing'); autosave(); render();
};
wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e15on('e15Hear') || !RACE || !RACE.e15hear) return h;
  const H = RACE.e15hear, P = E14_PROT.find(p => p.k === H.k) || {}, over = X => `<div class="small">${esc(X.by)} vs ${esc(X.tgt || '')}: ${esc((E14_PROT.find(p => p.k === X.k) || {}).why || '')} — evidence: ${esc((E15_EV[X.ev] || {}).name || '')} — <b>${X.up ? 'upheld, the classification has been amended' : 'dismissed'}</b>.</div>`;
  if (H.done) return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' hearing</b>${RACE.e15old ? over(RACE.e15old) : ''}${over(H)}</div>` + h;
  return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' hearing</b><div class="small mut">${H.mine ? `Your protest against ${esc(H.tgt)}` : `${esc(H.by)} protests your car ${esc(H.tgt)}`} for ${esc(P.why || '')}. Choose what to show the stewards: it changes the odds. If you leave without choosing, the case is heard without evidence.</div><div class="row" style="margin-top:6px">${Object.keys(E15_EV).map(k => `<button class="sm" data-a="e15ev" data-v="${k}">${E15_EV[k].name}</button>`).join('')}</div></div>` + h;
}; })(wkResults);

// ---------------- engineer trust ----------------
function e15Tr(G0) { G0 = G0 || G; if (!G0.e15tr) G0.e15tr = { v: 60, n: 0 }; return G0.e15tr; }
function e15WinOff() { if (!e15on('e15Trust') || !G) return 0.08; const v = e15Tr().v; return v >= 70 ? 0.12 : v < 40 ? 0.03 : 0.08; }
function e15Adv(txt) { return /^(Box|Pit window|.*: box)/.test(txt) || /Safety Car: box|VSC: box/.test(txt) ? 'box' : /^Stay out|stay out/.test(txt) ? 'stay' : /undercut/.test(txt) ? 'cover' : /drop-off/.test(txt) ? 'box' : null; }
{ const _e15ra = radioAction; radioAction = function (race, id, act) {
  const r = race.radio.find(x => x.id === id), txt = r ? r.txt : '', c = r ? r.c : null, pos0 = c ? race.order().indexOf(c) : -1;
  const out = _e15ra.apply(this, arguments);
  try {
    if (e15on('e15Trust') && c && c.player && String(act).startsWith('e14')) {
      const adv = e15Adv(txt); if (adv) { const fol = (adv === 'box' && act === 'e14box') || (adv === 'stay' && (act === 'e14stay' || act === 'e14ok' || act === 'e14ext')) || (adv === 'cover' && act === 'e14cover');
        (race.e15ev = race.e15ev || []).push({ id: c.d.id, pos0, lap: c.laps, fol, adv }); }
    }
  } catch (e) { }
  return out;
}; }
hxChain('onLap', race => {
  try {
    if (!e15on('e15Trust') || !race.e15ev || !race.e15ev.length || race.G !== G) return;
    const ord = race.order();
    race.e15ev = race.e15ev.filter(E => {
      const c = race.cars.find(x => x.d.id === E.id); if (!c || c.out) return false; if (c.laps < E.lap + 6 && !c.finished) return true;
      const pos1 = ord.indexOf(c), good = pos1 <= E.pos0, T = e15Tr(), d = E.fol ? (good ? 3 : -3) : (good ? -2 : 2);
      T.v = clamp(T.v + d, 0, 100); T.n++;
      (race.e13eng = race.e13eng || []).unshift({ lap: race.leaderLap, code: c.d.code, s: `${E.fol ? 'You followed the call' : 'You went against the call'}: ${good ? 'it worked' : 'it cost places'} — engineer trust ${T.v}/100` });
      return false;
    });
  } catch (e) { }
});
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; return h; }; })(e8AimBtns);

// ---------------- team radio restrictions by era ----------------
function e15RadioMode(y) { if (!e15on('e15Radio')) return 'full'; return y < 1985 ? 'board' : y === 2016 ? 'restricted' : 'full'; }
{ const _e15el = e13EngLog; e13EngLog = function (race, c, s, radioToo) {
  const m = e15RadioMode(race.G.year), T = e15on('e15Trust') && c.player ? e15Tr().v : 60;
  if (m === 'board') { if (!radioToo) return _e15el(race, c, s, false); const box = /^(Box|Pit window|.*: box)/i.test(s) || /drop-off/.test(s); if (!box) return _e15el(race, c, '📋 (no radio — noted for the next pit board) ' + s, false); return _e15el(race, c, `📋 PIT BOARD: ${/Box for (\w+)/.test(s) ? 'IN — ' + s.match(/Box for (\w+)/)[1].toUpperCase() : 'IN NEXT LAP?'}`, true); }
  if (m === 'restricted') { const box = /^(Box|Pit window)|: box/i.test(s); if (!box) return _e15el(race, c, '🔇 (radio restrictions: not allowed to tell the driver) ' + s, false); return _e15el(race, c, 'Box this lap.', radioToo); }
  return _e15el(race, c, T >= 75 && radioToo ? s + ' (High confidence.)' : T < 35 && radioToo ? s + " (Your call.)" : s, radioToo);
}; }
{ const _e15r = radio; radio = function (race, c, txt, actions) {
  try {
    if (race && c && c.player && race.G && e15RadioMode(race.G.year) === 'board' && !/^📋/.test(txt) && !(actions && /^e16inv/.test(actions[0][1]))) { // no radio before the mid-1980s: the driver signals, the team answers with the pit board
      txt = '✋ (signals from the cockpit) ' + txt; if (actions) actions = actions.filter(a => ['box', 'stay', 'e14box', 'e14stay', 'inter', 'slick'].includes(a[1])); if (actions && !actions.length) actions = null;
    }
  } catch (e) { }
  return _e15r.call(this, race, c, txt, actions);
}; }

// ---------------- development directions ----------------
A.e15dir = el => { const k = el.dataset.v; G.e15dir = { y: G.year, k }; if (k === 'new') { const X = e14Ar(G).t[G.player]; if (X && !X.e15new) { X.tok += 1; X.e15new = 1; } } toast(k === 'new' ? 'A new concept for next season: one aero token goes to the project this year' : 'Next season evolves this concept'); autosave(); render(); };
{ const _e15ar = e14Ar; e14Ar = function (G0) {
  const fresh = G0 && G0.teams && (!G0.e14ar || G0.e14ar.y !== G0.year); const A = _e15ar.apply(this, arguments);
  try {
    if (fresh && A && e15on('e15Dir')) Object.values(G0.teams).forEach(t => {
      const X = A.t[t.id]; if (!X) return; const r = e7R(t.id + ':dir:' + G0.year);
      const k = t.id === G0.player ? (G0.e15dir && G0.e15dir.y === G0.year - 1 ? G0.e15dir.k : null) : (r < 0.3 ? 'new' : 'evolve');
      if (k === 'new') { t.aero = clamp(t.aero - 1.5, 40, 99); X.base = t.aero; X.ceil = +(t.aero + 5 + e7R(t.id + ':nc:' + G0.year) * 6).toFixed(2); if (t.id === G0.player || r < 0.1) news(G0, `🆕 ${t.id === G0.player ? 'Your' : t.name + "'s"} new concept starts slower, with more room to develop (ceiling ${X.ceil.toFixed(1)}).`); }
      else if (k === 'evolve') { X.ceil = +(X.base + 1.5 + e7R(t.id + ':ec:' + G0.year) * 3).toFixed(2); }
    });
  } catch (e) { }
  return A;
}; }
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player) return h;
  let add = '';
  if (e15on('e15Dir')) { const cur = G.e15dir && G.e15dir.y === G.year ? G.e15dir.k : null; add += `<div class="card"><h3>Development direction for ${G.year + 1}</h3><div class="small mut">Evolve this concept (a safe start, a lower ceiling) or start a new one (about 1.5 aero points slower at first, a much higher ceiling; it uses one aero token this season).</div><div class="row" style="margin-top:8px"><button class="sm ${cur === 'evolve' ? 'on' : ''}" data-a="e15dir" data-v="evolve">Evolve</button><button class="sm ${cur === 'new' ? 'on' : ''}" data-a="e15dir" data-v="new">New concept</button></div></div>`; }
  if (e15on('e15Trust')) { const T = e15Tr(); add += `<div class="card"><h3>Engineer trust</h3><div class="small mut">${T.v}/100 after ${T.n} call${T.n === 1 ? '' : 's'} judged. ${T.v >= 70 ? 'High: your engineer calls the window early and with confidence.' : T.v < 40 ? 'Low: calls come late and are left to you.' : 'Average.'} It moves with whether you follow the calls and how they turn out.</div></div>`; }
  return add ? h.replace(/<\/div>\s*$/, add + '</div>') : h;
}; })(hqCar);

// ---------------- driver fatigue in long races ----------------
function e15Fat(race, c) {
  if (!e15on('e15Fat') || !race.started || !c || !c.d) return 0; const min = race.t / 60; if (min < 70) return 0;
  const y = race.G.year, era = y < 1990 ? 1 : y < 2006 ? 0.6 : 0.35, heat = race.e3 && race.e3.air > 30 ? 1.4 : 1, age = (c.d.age || 28) > 36 ? 1.2 : 1;
  return clamp((min - 70) / 50, 0, 1.5) * era * heat * age * (1.25 - (c.d.cons || 80) / 200);
}
hxVal('lapDelta', 0, (v, race, c) => { try { const f = e15Fat(race, c); if (f > 0) { v += 0.08 * f + gauss() * 0.22 * f; if (f > 0.5 && (c.player || c.fav) && !recOf(c).tired) { recOf(c).tired = 1; race.msg(`🥵 ${c.d.code} is tiring: the lap times are getting less consistent`, false); } } } catch (e) { } return v; });
hxMul('crashMul', (v, race, c) => { try { const f = e15Fat(race, c); if (f > 0) v *= 1 + 0.6 * f; } catch (e) { } return v; });

// ---------------- saved highlights ----------------
// a clip is stored as whole metres per car once a second, against the first frame, with its circuit and grid
function e15Pack(H, clip, score) {
  const fr = clip.frames.filter((f, i) => i % 2 === 0 || i === clip.frames.length - 1); if (!fr.length) return null;
  const base = fr[0].d.map(x => x == null ? 0 : x < -1e8 ? x + 1e9 : x);
  return { y: G.year, round: H.round, short: H.short, track: H.track, L: H.L, laps: H.laps, cars: H.cars.map(c => c.col ? [c.id, c.team, c.code, c.col, c.col2 || 0] : [c.id, c.team, c.code]), label: clip.label, lap: clip.lap, score, t0: fr[0].t, ts: fr.map(f => +(f.t - fr[0].t).toFixed(1)), b: base.map(x => Math.round(x)), d: fr.map(f => f.d.map((x, i) => x == null ? null : x < -1e8 ? 'p' + Math.round(x + 1e9 - base[i]) : Math.round(x - base[i]))) };
}
function e15Unpack(P) {
  const frames = P.d.map((row, k) => ({ t: P.t0 + P.ts[k], d: row.map((x, i) => x == null ? null : typeof x === 'string' ? -1e9 + P.b[i] + +x.slice(1) : P.b[i] + x) }));
  return { H: { round: P.round, short: P.short, track: P.track, L: P.L, laps: P.laps, cars: P.cars.map(([id, team, code, col, col2]) => ({ id, team, code, col, col2: col2 || undefined })), clips: [{ label: P.label, lap: P.lap, frames }] }, i: 0, score: P.score };
}
function e15Save() {
  if (!e15on('e15Save') || !E14_REEL || E14_REEL.y !== G.year) return;
  const tracks = {}; const items = E14_REEL.items.slice(0, 10).map(it => { const p = e15Pack(it.H, it.H.clips[it.i], it.score); if (p) { const k = p.short + ':' + p.round; tracks[k] = p.track; p.track = k; } return p; }).filter(Boolean);
  G.e15hl = { y: G.year, items, tracks };
}
function e15Load() {
  try { if (!e15on('e15Save') || !G || !G.e15hl || G.e15hl.y !== G.year || (E14_REEL.y === G.year && E14_REEL.items.length)) return;
    E14_REEL = { y: G.year, items: G.e15hl.items.map(p => e15Unpack(Object.assign({}, p, { track: G.e15hl.tracks[p.track] }))).filter(x => x.H.track) }; } catch (e) { }
}
{ const _e15ra2 = e14ReelAdd; e14ReelAdd = function () { e15Load(); const r = _e15ra2.apply(this, arguments); try { e15Save(); } catch (e) { } return r; }; }
viewSeasonEnd = (function (prev) { return function () { e15Load(); return prev.apply(this, arguments); }; })(viewSeasonEnd);
hqHome = (function (prev) { return function () { e15Load(); return prev.apply(this, arguments); }; })(hqHome);
if (A.e14reel) { const _e15rl = A.e14reel; A.e14reel = el => { e15Load(); return _e15rl(el); }; }
// last season's reel stays one more season
viewSeasonEnd = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (G.e15hl && G.e15hl.items.length) G.e15prev = JSON.parse(JSON.stringify(G.e15hl)); } catch (e) { } return h; }; })(viewSeasonEnd);

// ---------------- background championship what-ifs ----------------
const E15_RUN = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; G.e9seed = D.seed; let n = 0; while (G.round < G.cal.length && n++ < 40) calRunRace(); const dr = Object.values(G.drivers).filter(d => d.pts != null).sort((a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0)).slice(0, 6).map(d => [d.id, d.pts]); const tm = Object.values(G.teams).filter(t => t.pts != null).sort((a, b) => b.pts - a.pts).slice(0, 4).map(t => [t.id, t.pts]); return { dr, tm }; })()";
let E15_W = null; // { n, done, runs: [], workers: [] }
function e15Workers(k) { const out = []; const keep = E12_W; for (let i = 0; i < k; i++) { E12_W = null; const w = e12Worker(); if (w) out.push(w); } E12_W = keep; return out; }
A.e15what = el => {
  if (E15_W || G.round >= G.cal.length || (WK && WK.stage && WK.stage !== 'results')) return toast(G.round >= G.cal.length ? 'The season is over' : 'Available from HQ between races');
  const n = +el.dataset.v || 8, W = e15Workers(Math.min(2, n)); if (!W.length) return noThreads();
  const g = JSON.stringify(G), base = e9GameSeed(G); E15_W = { n, done: 0, runs: [], workers: W, r: G.round, t0: performance.now() };
  let next = 0; const go = w => { if (!E15_W || next >= n) return; const k = next++; w.ev(E15_RUN, { g, seed: e9HashU(base + ':whatif:' + G.round + ':' + k) }).then(res => { if (!E15_W) return; E15_W.runs.push(res); E15_W.done++; const b = document.getElementById('e15bg'); if (b) b.outerHTML = e15Card(); if (E15_W.done >= n) e15Finish(); else go(w); }).catch(e => { toast('What-if run failed'); e15Stop(); }); };
  W.forEach(go); render();
};
const endWorker = w => { try { w.terminate(); } catch (e) { } };
function e15Stop() { if (!E15_W) return; E15_W.workers.forEach(endWorker); E15_W = null; render(); }
A.e15stop = () => { e15Stop(); toast('What-ifs stopped'); };
function e15Finish() {
  const R = E15_W; if (!R) return; const n = R.runs.length, dc = {}, tc = {}, dp = {};
  R.runs.forEach(x => { if (x.dr[0]) dc[x.dr[0][0]] = (dc[x.dr[0][0]] || 0) + 1; if (x.tm[0]) tc[x.tm[0][0]] = (tc[x.tm[0][0]] || 0) + 1; x.dr.forEach(([id, p]) => { (dp[id] = dp[id] || []).push(p); }); });
  G.e15odds = { y: G.year, r: R.r, n, sec: Math.round((performance.now() - R.t0) / 1000), dr: Object.entries(dc).sort((a, b) => b[1] - a[1]).map(([id, c]) => [id, Math.round(c / n * 100), Math.round(dp[id].reduce((a, b) => a + b, 0) / dp[id].length)]), tm: Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([id, c]) => [id, Math.round(c / n * 100)]) };
  E15_W.workers.forEach(endWorker); E15_W = null; autosave(); render();
}
function e15Card() {
  if (!e15on('e15What') || !G || G.needTeam) return '';
  if (E15_W) return `<div class="card" id="e15bg"><h3>🔮 Championship what-ifs</h3><div class="small mut">Running the rest of the season ${E15_W.n} times with different luck: ${E15_W.done} of ${E15_W.n} done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E15_W.done / E15_W.n * 100))}%"></i></div><button class="sm" data-a="e15stop" style="margin-top:8px">Stop</button></div>`;
  if (G.round >= G.cal.length) return '';
  const O = G.e15odds && G.e15odds.y === G.year ? G.e15odds : null, nm = id => (G.drivers[id] && G.drivers[id].name) || (G.teams[id] && G.teams[id].name) || id;
  return `<div class="card"><h3>🔮 Championship what-ifs</h3>${O ? `<div class="small">After round ${O.r} (${O.n} runs of the rest of the season${O.r !== G.round ? ' — before the latest results' : ''}):</div>${O.dr.slice(0, 5).map(([id, p, avg]) => `<div class="row small"><span class="sp">${esc(nm(id))}</span><b>${p}%</b><span class="mut" style="margin-left:6px">~${avg} pts</span></div>`).join('')}<div class="small mut" style="margin-top:4px">Constructors: ${O.tm.slice(0, 3).map(([id, p]) => `${esc(nm(id))} ${p}%`).join(' · ')}</div>` : '<div class="small mut">How likely is each title? Run the rest of the season many times in background threads, with different luck each time.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e15what" data-v="8">8 runs</button><button class="sm" data-a="e15what" data-v="20">20 runs</button></div></div>`;
}
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string' && G && !G.needTeam && !E14_BG) return h + e15Card(); } catch (e) { } return h; }; })(hqHome);
['e15stop', 'e15what', 'e15ev'].forEach(k => E14_OK.add(k));

// ----------------------------------------------------------------- [section: eng16.js]
// ===================== RACE ENGINE 4.7 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.7".
//  · Gaps through the field per era: the spread of car performance in the race is scaled per era so the gaps behind
//    the winner and the share of lapped finishers land near each era's (approximate) real values.
//  · Hearings for in-race investigations: while the stewards investigate your car you can send evidence.
//  · Wet qualifying timing: rain can arrive during a qualifying session; choose when your drivers go out.
//  · Driver replies on the radio: drivers answer the engineer's calls by their morale and character, and sometimes refuse.
//  · Staff moves carry concepts: when aerodynamicists change teams, part of the concept goes with them.
//  · Single-race what-ifs: on the grid, the race is run many times in background threads for win and points chances.
//  · Highlight clips as video: save a highlight, or the season reel, as a video file.
//  · Driver fitness training: a fitness programme between races reduces fatigue, at some cost.
//  · Pit board messages by era: before team radio, the classic pit-board codes on the timing screen.
//  · Cost of appeals and hearings: legal costs depend on the case and the team's budget; as in the Financial
//    Regulations, they are excluded from the cost cap.

Object.assign(SIM_DEF, { e16Gaps: true, e16Inv: true, e16WetQ: true, e16Reply: true, e16Staff: true, e16Race: true, e16Video: true, e16Fit: true, e16Board: true, e16Legal: true });
SIM_UI.push(['Race engine 4.7', [
  ['e16Gaps', 'Gaps through the field per era', 'bool'], ['e16Inv', 'Hearings for in-race investigations', 'bool'], ['e16WetQ', 'Wet qualifying timing', 'bool'],
  ['e16Reply', 'Driver replies on the radio', 'bool'], ['e16Staff', 'Staff moves carry concepts', 'bool'], ['e16Race', 'Single-race what-ifs', 'bool'],
  ['e16Video', 'Highlight clips as video', 'bool'], ['e16Fit', 'Driver fitness training', 'bool'], ['e16Board', 'Pit board messages by era', 'bool'], ['e16Legal', 'Cost of appeals and hearings', 'bool']]]);
const e16on = simOn;

// ---------------- gaps through the field per era ----------------
const E16_SPREAD = [[1950, 1], [2010, 0.7], [2014, 0.75], [2022, 0.85]];
let E16_KX = null; // calibration override
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && !o.quali && G0 && c && c.t && track && track.base && e16on('e16Gaps')) {
      const k = E16_KX != null ? E16_KX : e14Era(E16_SPREAD, G0.year); if (k !== 1) lt += e8SpreadLT(G0, track, c.t.id) * (k - 1);
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- cost of appeals and hearings ----------------
// Legal costs grow with the case and with the team's means (a richer team hires bigger firms). The Financial
// Regulations exclude legal costs from the cost cap, so they come out of the bank, not the capped spending.
const E16_LEGAL = { review: [0.05, 0.1], protest: [0.02, 0.05], ica: [0.3, 0.6], onboard: [0.01, 0.02], telemetry: [0.03, 0.04], statement: [0.01, 0.01], none: [0, 0] };
function e16Tier(G0) { const ts = Object.values(G0.teams || {}), me = G0.teams[G0.player]; if (!me || !ts.length) return 0.5; const m = t => (t.budget || 0) + (t.money || 0); const s = ts.map(m).sort((a, b) => a - b); return s.length > 1 ? s.indexOf(m(me)) / (s.length - 1) : 0.5; }
function e16Legal(kind, why) {
  if (!G || !G.player || !e16on('e16Legal')) return 0; const me = G.teams[G.player], c = E16_LEGAL[kind]; if (!me || !c) return 0;
  const cost = +(c[0] + c[1] * e16Tier(G)).toFixed(3); if (!cost) return 0; me.money -= cost;
  const L = G.e16legal && G.e16legal.y === G.year ? G.e16legal : (G.e16legal = { y: G.year, total: 0, items: [] }); L.total = +(L.total + cost).toFixed(3); L.items.unshift({ r: G.round, kind, why: why || '', cost }); L.items = L.items.slice(0, 20);
  return cost;
}
// the flat fees of 4.3–4.5 give way to the legal costs
const e16Refund = (me, m0, flat) => { if (me && Math.abs((m0 - me.money) - flat) < 1e-6) me.money += flat; };
if (A.e13ica) { const _f = A.e13ica; A.e13ica = el => { const me = G.teams[G.player], m0 = me ? me.money : 0, n0 = (G.e13ica || []).length; _f(el); if (e16on('e16Legal') && (G.e13ica || []).length > n0) { e16Refund(me, m0, 0.5); e16Legal('ica', 'International Court of Appeal'); autosave(); render(); } }; }
if (A.e14protest) { const _f = A.e14protest; A.e14protest = el => { const me = G.teams[G.player], m0 = me ? me.money : 0, had = RACE && RACE.e14mine; _f(el); if (e16on('e16Legal') && RACE && RACE.e14mine && !had) { e16Refund(me, m0, 0.1); e16Legal('protest', 'protest'); autosave(); render(); } }; }
if (A.e12review) { const _f = A.e12review; A.e12review = el => { const had = RACE && RACE.e12rev; _f(el); if (RACE && RACE.e12rev && !had) { e16Legal('review', 'right of review'); autosave(); render(); } }; }
if (A.e15ev) { const _f = A.e15ev; A.e15ev = el => { const had = RACE && RACE.e15hear && RACE.e15hear.done; _f(el); if (RACE && RACE.e15hear && RACE.e15hear.done && !had) { e16Legal(el.dataset.v === 'telemetry' ? 'telemetry' : el.dataset.v, 'hearing evidence'); autosave(); render(); } }; }
hqFinance = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e16on('e16Legal') || typeof h !== 'string') return h; const L = G.e16legal && G.e16legal.y === G.year ? G.e16legal : null; return h.replace(/<\/div>\s*$/, `<div class="card"><h3>⚖️ Legal costs</h3><div class="small mut">${L ? `${fmtM(L.total)} this season: ${L.items.slice(0, 5).map(x => `R${x.r} ${esc(x.why)} ${fmtM(x.cost)}`).join(' · ')}` : 'None this season.'} Legal costs are excluded from the cost cap (Financial Regulations), so they don't use up your cap.</div></div></div>`); } catch (e) { return h; } }; })(hqFinance);

// ---------------- hearings for in-race investigations ----------------
const E16_IEV = { onboard: { name: 'Onboard video', re: /COLLISION|TRACK|ADVANTAGE|FORCING|DRIVING/, m: 0.72 }, tele: { name: 'Telemetry', re: /RELEASE|YELLOW|BLUE|SPEED|PIT/, m: 0.7 }, stmt: { name: 'Driver statement', re: /./, m: 0.9 } };
function e16InvR(S, v, r) { if (!v.e16ev || !e16on('e16Inv')) return r; const E = E16_IEV[v.e16ev]; const m = E && E.re.test(v.why || '') ? E.m : 0.95; return r * m; }
function e16InvSec(S, v, sec) { if (!v.e16ev || !e16on('e16Inv') || !sec || v.fixed == null) return sec; const E = E16_IEV[v.e16ev], good = E && E.re.test(v.why || ''); const x = e9Mulberry(e9HashU((S.e9seed || 1) + ':inv:' + (v.c && v.c.d.id) + ':' + v.t0))(); return x < (good ? 0.3 : 0.1) ? 0 : sec; }
hxChain('onStep', race => {
  if (!e16on('e16Inv') || !race.p3inv || race.G !== G || !G.player) return;
  e13Quiet(() => { try { race.p3inv.forEach((v, i) => { if (v.stage !== 1 || v.done || v.e16off || !v.c || !v.c.player) return; v.e16off = 1;
    if (race.radio) radio(race, v.c, `Under investigation for ${String(v.why || '').toLowerCase()}. What do we send the stewards?`, [['Onboard video', 'e16inv:onboard:' + i], ['Telemetry', 'e16inv:tele:' + i], ['Driver statement', 'e16inv:stmt:' + i]]); }); } catch (e) { } });
});

// ---------------- driver replies on the radio ----------------
const E16_YES = ['Copy.', 'Understood.', 'OK, copy that.', 'Yep.'];
const E16_NO = { e14box: ["No, I'm not boxing — I can hold him!", 'Negative, tyres are fine, staying out.'], e14stay: ["I'm coming in, these tyres are gone!", 'No, box me, box me!'], e14ext: ["I can't make these last, I need to stop."], e14cover: ["I'm not reacting to him, let's run our race."] };
{ const _e16ra = radioAction; radioAction = function (race, id, act) {
  const a = String(act);
  if (a.startsWith('e16inv:')) { const [, ev, idx] = a.split(':'), r = race.radio.find(x => x.id === id), v = race.p3inv && race.p3inv[+idx]; if (r) { r.actions = null; r.answer = act; } if (v && !v.done) { v.e16ev = ev; e16Legal(ev === 'tele' ? 'telemetry' : ev === 'stmt' ? 'statement' : 'onboard', 'in-race investigation evidence'); race.msg(`📨 ${G.teams[G.player].name} sends the stewards ${E16_IEV[ev].name.toLowerCase()}`, false); } return; }
  const r = race.radio.find(x => x.id === id), c = r ? r.c : null, out = _e16ra.apply(this, arguments);
  try {
    if (!e16on('e16Reply') || !c || !c.player || !a.startsWith('e14') || a === 'e14ok') return out;
    const d = c.d, mor = d.morale != null ? d.morale : 70, agg = e11Agg(d), ord = race._ord || race.order(), i = ord.indexOf(c), gA = i > 0 ? e2Gap(race, ord[i - 1], c) : 99;
    let p = 0.04 + Math.max(0, 60 - mor) / 150 + (a === 'e14box' && gA < 1.5 ? 0.12 * agg : 0) + (a === 'e14ext' && c.wear > 0.6 ? 0.1 : 0);
    if (e15on('e15Trust')) p *= 1.4 - e15Tr().v / 100; // a driver trusts a team whose calls work
    const x = e9Mulberry(e9HashU((race.e9seed || 1) + ':reply:' + d.id + ':' + c.laps + ':' + a))(), say = (L) => L[Math.floor(x * 997) % L.length];
    if (x < clamp(p, 0, 0.45)) {
      if (a === 'e14box') c.pitReq = null; if (a === 'e14stay') recOf(c).holdPace = null; if (a === 'e14ext') { recOf(c).extend = Math.max(0, (recOf(c).extend || 0) - 0.08); recOf(c).holdPace = null; } if (a === 'e14cover') recOf(c).cover = null;
      e13Quiet(() => radio(race, c, say(E16_NO[a] || ['No.']))); race.msg(`📻 ${d.code} refuses the call`, false);
    } else e13Quiet(() => radio(race, c, say(E16_YES)));
  } catch (e) { }
  return out;
}; }

// ---------------- staff moves carry concepts ----------------
function e16Mv(G0) { return G0.e16mv && G0.e16mv.y === G0.year ? G0.e16mv : (G0.e16mv = { y: G0.year, list: [] }); }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e16on('e16Staff') || !race || race.sprint) return out;
    const A = e14Ar(G0), M = e16Mv(G0), r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':staff:' + G0.year + ':' + G0.round));
    // concepts arrive after gardening leave
    M.list.filter(m => !m.done && G0.round >= m.at).forEach(m => { m.done = 1; const a = A.t[m.from], b = A.t[m.to], tb = G0.teams[m.to]; if (!a || !b || !tb) return;
      const gain = Math.max(0, a.ceil - b.ceil) * 0.25; b.ceil = +(b.ceil + gain).toFixed(2); a.ceil = +(a.ceil - 0.3).toFixed(2); const g = Math.min(0.5, gain * 0.3); tb.aero = clamp(tb.aero + g, 40, 99);
      if (m.to === G0.player || m.from === G0.player || gain > 0.8) news(G0, `🧑‍🔬 ${G0.teams[m.from].name}'s former aerodynamicist starts work at ${tb.name}: their concept knowledge raises ${m.to === G0.player ? 'your' : tb.name + "'s"} ceiling by ${gain.toFixed(1)}${m.from === G0.player ? ', and yours drops a little' : ''}.`); });
    // now and then a senior aerodynamicist moves between rival teams (or is poached from yours)
    if (r() < 0.07) { const ts = Object.values(G0.teams).filter(t => A.t[t.id]); if (ts.length > 3) {
      const from = ts.sort((x, y) => A.t[y.id].ceil - A.t[x.id].ceil)[Math.floor(r() * Math.min(5, ts.length))], cand = ts.filter(t => t.id !== from.id), to = cand[Math.floor(r() * cand.length)];
      if (to.id !== G0.player) { M.list.push({ from: from.id, to: to.id, at: G0.round + 3, y: G0.year }); news(G0, `🧑‍🔬 ${to.name} hires a senior aerodynamicist from ${from.name}${from.id === G0.player ? ' — your concept knowledge goes with them after gardening leave' : ''}. Gardening leave: three races.`); } } }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e16hire = el => { const me = G.teams[G.player], src = G.teams[el.dataset.v]; if (!me || !src || me.money < 2.5 || G.round >= G.cal.length) return toast('Not possible right now'); const M = e16Mv(G); if (M.list.some(m => m.to === G.player && !m.done)) return toast('Someone is already on gardening leave to join you'); me.money -= 2.5; M.list.push({ from: src.id, to: G.player, at: G.round + 3, y: G.year }); news(G, `🧑‍🔬 You hire a senior aerodynamicist from ${src.name}: three races of gardening leave, then their concept knowledge arrives.`); autosave(); render(); };
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e16on('e16Staff')) return h;
  const A = e14Ar(G), me = A.t[G.player]; const best = Object.values(G.teams).filter(t => t.id !== G.player && A.t[t.id] && A.t[t.id].ceil > (me ? me.ceil : 0)).sort((a, b) => A.t[b.id].ceil - A.t[a.id].ceil).slice(0, 3); const pend = e16Mv(G).list.filter(m => !m.done && (m.to === G.player || m.from === G.player));
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aerodynamicists</h3><div class="small mut">Staff carry concept knowledge: hiring from a team with a stronger concept raises your ceiling by a quarter of the difference after three races of gardening leave ($2.5M).${pend.length ? ' Pending: ' + pend.map(m => m.to === G.player ? `joining from ${esc(G.teams[m.from].name)} (R${m.at + 1})` : `leaving for ${esc(G.teams[m.to].name)} (R${m.at + 1})`).join(', ') + '.' : ''}</div>${best.length ? `<div class="row" style="margin-top:8px">${best.map(t => `<button class="sm" data-a="e16hire" data-v="${t.id}">Hire from ${esc(t.name)}</button>`).join('')}</div>` : ''}</div></div>`);
}; })(hqCar);

// ---------------- driver fitness training ----------------
function e16Fit(G0, d) {
  if (d.e16fit == null) { const y = G0.year, base = y < 1990 ? 62 : y < 2006 ? 72 : 82; d.e16fit = Math.round(clamp(base + (e7R(d.id + ':fit') - 0.5) * 16 - Math.max(0, (d.age || 28) - 32) * 1.5, 40, 95)); }
  return d.e16fit;
}
{ const _e16f = e15Fat; e15Fat = function (race, c) { const f = _e16f.apply(this, arguments); if (!f || !e16on('e16Fit') || !c || !c.d) return f; return f * clamp(1.6 - e16Fit(race.G, c.d) / 100 * 1.2, 0.4, 1.3); }; }
A.e16fit = el => { const id = el.dataset.d; G.e16train = G.e16train || {}; G.e16train[id] = !G.e16train[id]; toast(G.e16train[id] ? 'Fitness programme on' : 'Fitness programme off'); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (!e16on('e16Fit') || !race || race.sprint || !G0.player) return out; const me = G0.teams[G0.player];
    myDriversOf(G0).forEach(d => { const f = e16Fit(G0, d); if (G0.e16train && G0.e16train[d.id]) { d.e16fit = Math.min(97, f + 2.5); if (me) me.money -= 0.15; } else d.e16fit = Math.max(40, f - 0.5); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
runPractice = (function (prev) { return function (G0, wk) { const rows = prev.apply(this, arguments); try { if (e16on('e16Fit') && G0.e16train && wk) wk.entries.forEach(e => { if (G0.e16train[e.d.id]) e.setup = Math.max(0, (e.setup || 0) - 0.02); }); } catch (er) { } return rows; }; })(runPractice); // less simulator time
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e16on('e16Fit')) return h;
  const ds = myDriversOf(G);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Driver fitness</h3><div class="small mut">Fitter drivers tire less in long and hot races. A programme adds about 2.5 fitness a race ($0.15M per driver a race) but takes simulator time (a little less set-up gain in practice).</div>${ds.map(d => `<div class="row small" style="margin-top:4px"><span class="sp">${esc(d.name)}: fitness ${Math.round(e16Fit(G, d))}</span><button class="sm ${G.e16train && G.e16train[d.id] ? 'on' : ''}" data-a="e16fit" data-d="${d.id}">${G.e16train && G.e16train[d.id] ? 'Programme on' : 'Start programme'}</button></div>`).join('')}</div></div>`);
}; })(hqCar);

// ---------------- wet qualifying timing ----------------
// wetness through the qualifying hour from the weekend's weather fronts (hour 30 = Saturday's qualifying)
const E16_QH = { Q1: 30, Q2: 30.4, Q3: 30.7, SQ1: 30, SQ2: 30.3, SQ3: 30.55 };
function e16QWet(F, h) { let w = 0; for (const f of F) if (h > f.from && h < f.to) w = Math.max(w, f.k * Math.min(1, (h - f.from) / 0.3) * Math.min(1, (f.to - h) / 0.3 + 0.3)); return clamp(w, 0, 1); }
const e16QT = w => w > 0.62 ? 'W' : w > 0.22 ? 'I' : 'S';
function e16RainSoon(wk, key) { const F = (wk && wk.e11f) || [], h0 = E16_QH[key] || 30; for (let m = 0; m <= 60; m += 3) { const w = e16QWet(F, h0 + m / 60); if (w > 0.15) return m; } return null; }
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e16on('e16WetQ') || !wk || !wk.e11f || !wk.e11f.length) return;
      const m = String(opts.label || '').match(/S?Q[123]/), key = m ? m[0] : 'Q1', h0 = E16_QH[key] || 30, F = wk.e11f, base = this.wet, dur = this.dur;
      const soon = e16RainSoon(wk, key), see = e14Era(E14_RAD, G0.year).see; // laps of radar warning, about 1.5 minutes each
      this.cars.forEach(c => {
        const pref = (wk.e16qt && wk.e16qt[c.d.id]) || (!c.player && soon != null && soon * 60 < dur && soon <= see * 1.5 + 4 ? 'early' : 'normal'); recOf(c).quote = pref;
        c.runs.forEach((r, k) => {
          if (pref === 'early') r.start = Math.max(5, r.start * 0.35); else if (pref === 'late') r.start = Math.min(dur - r.OL - 8, r.start + (dur - r.start) * 0.5);
          const w = e16QWet(F, h0 + (r.start + r.OL) / 3600); if (Math.abs(w - base) < 0.03) return;
          const d = e13CompLT(e16QT(w), w, 0) - e13CompLT(e16QT(base), base, 0); r.fly = Math.max(r.fly * 0.97, r.fly + d); r.e16w = w;
        });
      });
      if (soon != null && soon * 60 < dur && G0 === G) this.msg(`🌧️ Rain is expected about ${soon} minute${soon === 1 ? '' : 's'} into ${key}: the early runners have the best track`, true);
    } catch (e) { }
  }
};
// your drivers still in qualifying, and the session coming up (1, 2, 3; 0 when it is one session)
const qMine = () => { const Q = curQS(); return Q && Q.stage <= 3 ? myEntries().filter(e => !Q.alive || Q.alive.includes(e)) : []; };
const qNext = key => { const I = qualiInfo(key); return I.single ? 0 : I.stage; };
A.e16qt = el => { WK.e16qt = WK.e16qt || {}; WK.e16qt[el.dataset.d] = el.dataset.v; render(); };
wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try {
    if (!e16on('e16WetQ') || !WK || G.spectator || !WK.e11f || !WK.e11f.length) return h; const L = curQS(); if (L && L.live && !L.live.done) return h;
    const soon = e16RainSoon(WK, key + (qNext(key) || 1)), mine = qMine(); if (soon == null) return h; // on a dry day the early, standard and late runs above are enough
    return `<div class="card"><h3>🌦️ Qualifying timing</h3><div class="small mut">The radar shows rain ${soon ? `about ${soon} minutes after the start of the session` : 'at the start of the session'}. Early runners get the driest track.</div>${mine.map(e => { const v = (WK.e16qt && WK.e16qt[e.d.id]) || 'normal'; return `<div class="row small" style="margin-top:4px"><span class="sp">${esc(e.d.name)}</span>${['early', 'normal', 'late'].map(k => `<button class="sm ${v === k ? 'on' : ''}" data-a="e16qt" data-d="${e.d.id}" data-v="${k}">${k === 'early' ? 'Go early' : k === 'late' ? 'Go late' : 'Normal'}</button>`).join('')}</div>`; }).join('')}</div>` + h;
  } catch (e) { return h; }
}; })(wkQuali);

// ---------------- single-race what-ifs ----------------
const E16_RACE = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.started = true; let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return RACE.result.slice(0, 10).map(r => r.time != null ? r.id : null); })()";
let E16_RW = null;
A.e16race = el => {
  if (E16_RW || !WK || WK.stage !== 'grid') return; const n = +el.dataset.v || 12, W = e15Workers(2); if (!W.length) return noThreads();
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G); E16_RW = { n, done: 0, res: [], workers: W, r: G.round };
  let next = 0; const go = wk => { if (!E16_RW || next >= n) return; const k = next++; wk.ev(E16_RACE, { g, w, seed: e9HashU(base + ':racewhatif:' + G.round + ':' + k) }).then(res => { if (!E16_RW) return; E16_RW.res.push(res); E16_RW.done++; if (E16_RW.done >= n) e16RaceDone(); else { const b = document.getElementById('e16rw'); if (b) b.outerHTML = e16RaceCard(); go(wk); } }).catch(() => { toast('What-if run failed'); e16RaceStop(); }); };
  W.forEach(go); render();
};
function e16RaceStop() { if (!E16_RW) return; E16_RW.workers.forEach(endWorker); E16_RW = null; render(); }
A.e16racestop = () => e16RaceStop();
function e16RaceDone() {
  const R = E16_RW, n = R.res.length, st = {}; R.res.forEach(o => o.forEach((id, i) => { if (!id) return; const s = st[id] || (st[id] = { w: 0, p: 0, pts: 0 }); if (i === 0) s.w++; if (i < 3) s.p++; s.pts++; }));
  WK.e16odds = { r: R.r, n, rows: Object.entries(st).map(([id, s]) => [id, Math.round(s.w / n * 100), Math.round(s.p / n * 100), Math.round(s.pts / n * 100)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]) };
  R.workers.forEach(endWorker); E16_RW = null; render();
}
function e16RaceCard() {
  if (!e16on('e16Race') || !WK || WK.stage !== 'grid') return '';
  if (E16_RW) return `<div class="card" id="e16rw"><h3>🔮 Race what-ifs</h3><div class="small mut">Running this race ${E16_RW.n} times from this grid with different luck: ${E16_RW.done} of ${E16_RW.n} done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E16_RW.done / E16_RW.n * 100))}%"></i></div><button class="sm" data-a="e16racestop" style="margin-top:8px">Stop</button></div>`;
  const O = WK.e16odds, nm = id => (G.drivers[id] && G.drivers[id].name) || id, mine = new Set(myEntries().map(e => e.d.id));
  return `<div class="card"><h3>🔮 Race what-ifs</h3>${O ? `<div class="small">${O.n} runs from this grid — win · podium · points:</div>${O.rows.filter((r, i) => i < 6 || mine.has(r[0])).map(([id, w, p, pts]) => `<div class="row small"><span class="sp">${mine.has(id) ? '<b>' : ''}${esc(nm(id))}${mine.has(id) ? '</b>' : ''}</span><span>${w}% · ${p}% · ${pts}%</span></div>`).join('')}` : '<div class="small mut">Run the race many times in background threads before the start, with different luck each time, for each driver\'s chances.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e16race" data-v="12">12 runs</button><button class="sm" data-a="e16race" data-v="30">30 runs</button></div></div>`;
}

// ---------------- highlight clips as video ----------------
function e16Rec(list, name) { // list: [{H, i}] — plays the clips on a canvas and records them with MediaRecorder
  if (!list.length) return; if (typeof MediaRecorder !== 'function') return toast('This browser cannot record video');
  const prevR = RACE; let k = 0, rec = null, chunks = [];
  modal(`<div class="row"><h2 class="sp">🎥 Recording ${list.length} clip${list.length > 1 ? 's' : ''}…</h2></div><div class="small" id="e16lab"></div><div class="cvbox"><canvas id="cv"></canvas></div>`);
  sizeCanvas(); const cv = document.getElementById('cv'); let stream; try { stream = cv.captureStream(30); rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' }); } catch (e) { closeModal(); return toast('Recording failed: ' + e.message); }
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = () => { RACE = prevR; E13_VIEW = null; REPLAY = null; const blob = new Blob(chunks, { type: 'video/webm' }); window.E16_LAST = blob; const url = URL.createObjectURL(blob); modal(`<h2>🎥 Video ready</h2><div class="small mut">${(blob.size / 1e6).toFixed(1)} MB · WebM</div><div class="row" style="margin-top:10px"><a class="btn pri" href="${url}" download="${name}.webm">Download ${esc(name)}.webm</a><button class="sm" data-a="xpreplayclose">Close</button></div>`); };
  const play = () => { if (k >= list.length) return false; const it = list[k++], clip = it.H.clips[it.i]; RACE = e13Stub(it.H); const lab = document.getElementById('e16lab'); if (lab) lab.textContent = `${k}/${list.length} · R${it.H.round + 1} ${it.H.short} · L${clip.lap} · ${clip.label}`; REPLAY = { clip, start: performance.now() }; return true; };
  E13_VIEW = { prev: prevR }; rec.start(500); play();
  const loop = () => { if (!document.getElementById('cv')) { if (rec.state !== 'inactive') rec.stop(); return; } if (!REPLAY && !play()) { rec.stop(); return; } try { drawRace(); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
A.e16vid = el => { e15Load && e15Load(); const v = el.dataset.v; let list = [];
  if (v === 'reel') list = E14_REEL.items.slice(0, 8);
  else if (v === 'race' && RACE && RACE.highlights) { const H = e14Pack(RACE); list = H.clips.map((c, i) => ({ H, i })); }
  else if (v === 'hl') { const H = E13_HL[+el.dataset.r]; if (H) list = [{ H, i: +el.dataset.i }]; }
  e16Rec(list, v === 'reel' ? `season-${G.year}-highlights` : v === 'race' ? `${(RACE && RACE.track.short || 'race').replace(/\W+/g, '-')}-${G.year}-highlights` : 'highlight'); };
const e16VidBtn = h => typeof h === 'string' && e16on('e16Video') ? h.replace(/(<button class="sm" data-a="e14reel" data-v="8"[^>]*>[^<]*<\/button>)/, '$1 <button class="sm" data-a="e16vid" data-v="reel" style="margin-top:6px">🎥 Save as video</button>') : h;
viewSeasonEnd = (function (prev) { return function () { return e16VidBtn(prev.apply(this, arguments)); }; })(viewSeasonEnd);
hqHome = (function (prev) { return function () { return e16VidBtn(prev.apply(this, arguments)); }; })(hqHome);
// the race's clips, to watch again or save, on the results page
function rsClips() {
  const H = RACE && !RACE.sprint && RACE.highlights; if (!H || !H.length) return '';
  return `<div class="card"><b>🎬 Highlights</b>${H.map((c, i) => `<div class="row small" style="margin-top:4px"><span class="sp">Lap ${c.lap} · ${esc(c.label)}</span><button class="sm" data-a="xpreplaypost" data-v="${i}">▶ Watch</button></div>`).join('')}${e16on('e16Video') ? '<button class="sm" data-a="e16vid" data-v="race" style="margin-top:8px" title="Recorded in your browser as a WebM file">🎥 Save as video</button>' : ''}</div>`;
}

// ---------------- pit board messages by era ----------------
// before team radio the pit board was the only message: position, gap, laps to go, and the classic codes
// (IN = pit this lap, EZ = take it easy, GO / PUSH = attack or defend, OK = all good)
hxChain('onLap', race => {
  if (!e16on('e16Board') || !race.started || race.G !== G || e15RadioMode(race.G.year) !== 'board') return;
  e13Quiet(() => { try {
    const ord = raceOrd(race);
    race.cars.filter(c => (c.player || (G.spectator && c.fav)) && !c.out && !c.finished).forEach(c => {
      const i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null, gA = a ? e2Gap(race, a, c) : null, gB = b ? e2Gap(race, c, b) : null, left = race.laps - c.laps;
      const code = c.pitReq || (recOf(c).engineer && /IN/.test(recOf(c).engineer.last || '')) ? 'IN' : e15Cruise(race, c) > 0 || (i === 0 && gB > 15) ? 'EZ' : (gB != null && gB < 1.2) || (gA != null && gA < 1.2) ? (gA != null && gA < 1.2 ? 'GO' : 'PUSH') : 'OK';
      recOf(c).board = { lap: c.laps, lines: [`P${i + 1}`, gA != null && gA > 0 && gA < 99 ? `+${gA.toFixed(1)} ${a.d.code}` : (gB != null && gB < 99 ? `-${gB.toFixed(1)} ${b.d.code}` : 'LEAD'), `L${left}`, code] };
    });
  } catch (e) { } });
});
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e16on('e16Board') || !RACE || e15RadioMode(RACE.G.year) !== 'board') return r;
    const rl = document.getElementById('rl'), cv = document.getElementById('cv'); if (!rl && !cv) return r; let el = document.getElementById('e16pb'); if (!el) { el = document.createElement('div'); el.id = 'e16pb'; if (rl) rl.parentNode.insertBefore(el, rl); else { const wl = window.innerWidth < 900 && document.querySelector('.s5-wall'), p = wl || cv.parentNode; if (getComputedStyle(p).position === 'static') p.style.position = 'relative'; el.style.cssText = wl ? 'padding:4px 12px 12px' : 'position:absolute;left:12px;top:52px;z-index:5;max-width:55%'; p.appendChild(el); } }
    const cs = RACE.cars.filter(c => recOf(c).board && !c.out); el.innerHTML = cs.length ? `<div class="small mut" style="margin-bottom:4px">📋 Pit board (no team radio before 1985)</div><div class="row" style="gap:8px;flex-wrap:wrap">${cs.map(c => `<div style="background:#0E1116;border:3px solid ${c.t.color};font:700 15px/1.15 var(--mono);color:#fff;padding:5px 9px;letter-spacing:1px;min-width:92px">${esc(c.d.code)}<br>${recOf(c).board.lines.map(esc).join('<br>')}</div>`).join('')}</div>` : '';
  } catch (e) { }
  return r;
}; })(updateRaceUI);
// while a stored clip plays in a window, the race-day pit wall must not take over the drawing
drawRace = (function (prev) { return function () {
  if (!E13_VIEW) return prev.apply(this, arguments);
  const dk = document.getElementById('dk'); if (dk) dk.id = 'dk_e16'; try { return prev.apply(this, arguments); } finally { if (dk) dk.id = 'dk'; }
}; })(drawRace);

// ----------------------------------------------------------------- [section: eng17.js]
// ===================== RACE ENGINE 4.8 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.8".
//  · Qualifying gaps per era: the spread of car performance in qualifying is scaled per era so the gap from pole to
//    tenth lands near each era's (approximate) real value; pole times stay on the 4.4 calibration.
//  · Evidence from the race data: hearings judge what the race recorded (track-limit warnings, passes under yellow,
//    who was behind in a collision, plank wear, fuel left), and the right evidence shows it — for or against you.
//  · Video captions: replays and saved videos show the round, lap, the top three and the race messages of the moment.
//  · Morale from refused calls: a driver proved right or wrong after refusing a call gains or loses morale, and the
//    relationship with the race engineer changes.
//  · Named aerodynamicists: senior aerodynamicists with names, ratings, salaries and contracts; a contract protects
//    against poaching, a buyout breaks it.
//  · Strategy what-ifs before the start: your plans compared in background runs from the grid, same luck for each.
//  · Heat and humidity: humid, hot races tire drivers more and are harder on engines and cooling.
//  · Legal team: hire a legal team that improves the odds at hearings, reviews and appeals (outside the cost cap).
//  · Championship what-ifs from any round: replay the title from any round of the season with different luck.
//  · Onboard camera with the pit board: a cockpit view of the car you follow; the pit board shows as it passes the pits.

Object.assign(SIM_DEF, { e17QGap: true, e17Ev: true, e17Cap: true, e17Mor: true, e17Aero: true, e17Strat: true, e17Heat: true, e17Law: true, e17Any: true, e17Onb: true });
SIM_UI.push(['Race engine 4.8', [
  ['e17QGap', 'Qualifying gaps per era', 'bool'], ['e17Ev', 'Evidence from the race data', 'bool'], ['e17Cap', 'Video captions', 'bool'],
  ['e17Mor', 'Morale from refused calls', 'bool'], ['e17Aero', 'Named aerodynamicists', 'bool'], ['e17Strat', 'Strategy what-ifs before the start', 'bool'],
  ['e17Heat', 'Heat and humidity', 'bool'], ['e17Law', 'Legal team', 'bool'], ['e17Any', 'Championship what-ifs from any round', 'bool'], ['e17Onb', 'Onboard camera with the pit board', 'bool']]]);
const e17on = simOn;

// ---------------- qualifying gaps per era ----------------
// Scaling the car and driver spread in qualifying hardly moved the gaps (measured): most of the gap from pole to
// tenth comes from each run's own variation (traffic, mistakes, used tyre sets). So every session's run times are
// drawn towards the session's fastest run by an era factor; the pole time itself stays on the 4.4 calibration.
const E17_QK = [[1950, 0.75], [1994, 0.55], [2006, 0.45], [2010, 0.8], [2014, 0.5], [2022, 0.3]];
let E17_QX = null; // calibration override
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e17on('e17QGap') || this.wet > 0.25) return;
      const k = E17_QX != null ? E17_QX : e14Era(E17_QK, G0.year); if (k >= 1) return;
      let best = Infinity; this.cars.forEach(c => c.runs.forEach(r => { if (!r.crash && r.fly < best) best = r.fly; })); if (!isFinite(best)) return;
      this.cars.forEach(c => c.runs.forEach(r => { if (!r.crash) r.fly = best + (r.fly - best) * k; }));
    } catch (e) { }
  }
};

// ---------------- evidence from the race data ----------------
// what the race recorded about each car: passes under yellow and pit releases next to another car (track-limit
// warnings, kerb use and fuel are already recorded by earlier engines)
hxChain('onStep', race => {
  try {
    if (!e17on('e17Ev') || !race.started || !race.e2) return; race._e17k = (race._e17k || 0) + 1; if (race._e17k % 4) return;
    const Y = race.e2.yel, on = Y && race.t < Y.until, ord = raceOrd(race);
    if (on && race.e17pos) ord.forEach((c, i) => { const p0 = race.e17pos.get(c); if (p0 != null && i < p0 && !(c.pitT > 0)) { const passed = ord.slice(i + 1, p0 + 1).filter(x => !(x.pitT > 0) && !x.out); if (passed.length) recOf(c).spec = (recOf(c).spec || 0) + 1; } });
    race.e17pos = new Map(ord.map((c, i) => [c, i]));
    (race.p3inv || []).forEach(v => { if (v.e17p == null && v.c) v.e17p = v.other ? (v.c.dist < v.other.dist ? 0.65 : 0.3) : null; });
  } catch (e) { }
});
hxChain('onPit', (race, c) => { try { if (!e17on('e17Ev')) return; const n = race.cars.filter(x => x !== c && !x.out && x.pitT > 0 && Math.abs(x.dist - c.dist) < 40).length; if (n) recOf(c).relief = (recOf(c).relief || 0) + n; } catch (e) { } });
function e17Truth(kind, c, v) { // the chance the offence really happened, from the race data
  if (!c) return 0.35; const k = String(kind || '').toLowerCase();
  if (/limit|track|advantage/.test(k)) return clamp(0.12 + 0.18 * (c.p3tl || 0), 0.05, 0.95);
  if (/yellow/.test(k)) return clamp(0.1 + 0.4 * (recOf(c).spec || 0), 0.05, 0.95);
  if (/release|pit/.test(k)) return clamp(0.15 + 0.35 * (recOf(c).relief || 0), 0.05, 0.95);
  if (/collision|contact/.test(k)) return v && v.e17p != null ? v.e17p : 0.45;
  if (/floor|plank/.test(k)) return clamp(0.15 + ((c.e8 && c.e8.k) || 0) * 2, 0.05, 0.9);
  if (/fuel/.test(k)) return clamp(0.15 + Math.max(0, -((c.e2 && c.e2.fuel) || 0) - 2) * 0.15, 0.05, 0.9);
  return 0.35;
}
const E17_SEES = { onboard: /limit|track|advantage|yellow|collision|contact/, telemetry: /yellow|release|pit|fuel|flex|floor|plank/, tele: /yellow|release|pit|fuel|flex|floor|plank|blue|speed/ };
function e17Guilty(seed, kind, c, v) { return e9Mulberry(e9HashU(seed + ':truth:' + (c && c.d.id) + ':' + kind))() < e17Truth(kind, c, v); }
function e17Odds(R, H, ev, P, odds) {
  try {
    if (!e17on('e17Ev')) return odds * e17LawK(H.mine);
    const row = R.result.find(x => x.id === H.tgtId), c = row && row.c, kind = H.k + ' ' + (P.why || ''), sees = E17_SEES[ev];
    H.e17truth = +e17Truth(kind, c).toFixed(2);
    if (sees && sees.test(kind)) { const g = e17Guilty(R.e9seed || 1, kind, c); H.e17shown = g ? 'guilty' : 'clear'; return clamp((g ? 0.85 : 0.08) * e17LawK(H.mine), 0, 0.95); } // the evidence shows what happened — for or against you
    return clamp(odds * e17LawK(H.mine), 0, 0.95);
  } catch (e) { return odds; }
}
{ const _r = e16InvR; e16InvR = function (S, v, r) {
  if (!v.e16ev || !e17on('e17Ev')) return _r.apply(this, arguments);
  const why = String(v.why || '').toLowerCase(), sees = E17_SEES[v.e16ev];
  if (!sees || !sees.test(why)) return _r.apply(this, arguments);
  const g = e17Guilty(S.e9seed || 1, why, v.c, v); v.e17shown = g ? 'guilty' : 'clear'; return g ? Math.max(r, 0.5 + r * 0.5) : Math.min(r, r * 0.4); }; }
{ const _s = e16InvSec; e16InvSec = function (S, v, sec) { if (v.e17shown === 'clear' && v.fixed != null) return 0; if (v.e17shown === 'guilty') return sec; return _s.apply(this, arguments); }; }

// ---------------- legal team ----------------
const E17_LAW = [{ name: 'No legal team', fee: 0 }, { name: 'Standard legal team', fee: 0.6 }, { name: 'Top legal firm', fee: 1.5 }];
function e17Tier() { return e17on('e17Law') && G && G.e17law && G.e17law.y === G.year ? G.e17law.t : 0; }
function e17LawK(mine) { const t = e17Tier(); return mine ? [1, 1.15, 1.3][t] : [1, 0.85, 0.7][t]; }
function e17RevRef() { return [0.8, 0.75, 0.68][e17Tier()]; }
A.e17law = el => { const t = +el.dataset.v; G.e17law = { y: G.year, t }; toast(E17_LAW[t].name + (t ? ` — ${fmtM(E17_LAW[t].fee)} a season, outside the cost cap` : '')); autosave(); render(); };
{ const _l = e16Legal; e16Legal = function (kind, why) { const c = _l.apply(this, arguments); try { const t = e17Tier(); if (c && t) { const back = +(c * (t === 1 ? 0.2 : 0.4)).toFixed(3), me = G.teams[G.player], L = G.e16legal; me.money += back; L.total = +(L.total - back).toFixed(3); if (L.items[0]) L.items[0].cost = +(L.items[0].cost - back).toFixed(3); return c - back; } } catch (e) { } return c; }; }
{ const _ica = e13IcaResolve; e13IcaResolve = function (G0) { const t = e17Tier(), k = [1, 1.3, 1.6][t], save = Object.assign({}, E13_ICA_P); if (t) Object.keys(E13_ICA_P).forEach(x => E13_ICA_P[x] = Math.min(0.6, E13_ICA_P[x] * k)); try { return _ica.apply(this, arguments); } finally { Object.assign(E13_ICA_P, save); } }; }
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (race && !race.sprint && G0 === G && e17Tier() && G0.cal.length) { const fee = E17_LAW[e17Tier()].fee / G0.cal.length, me = G0.teams[G0.player]; if (me) { me.money -= fee; const L = G0.e16legal && G0.e16legal.y === G0.year ? G0.e16legal : (G0.e16legal = { y: G0.year, total: 0, items: [] }); L.total = +(L.total + fee).toFixed(3); L.retainer = +((L.retainer || 0) + fee).toFixed(3); } } } catch (e) { } return out; }; })(applyRaceResult);
hqFinance = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e17on('e17Law') || typeof h !== 'string' || G.spectator) return h; const t = e17Tier();
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>🧑‍⚖️ Legal team</h3><div class="small mut">${E17_LAW[t].name}. A legal team improves your odds at hearings (as the accused and as the accuser), right-of-review requests and the Court of Appeal, and does much of the work in house (lower costs per case). The retainer is a legal cost, so it is outside the cost cap.</div><div class="row" style="margin-top:8px">${E17_LAW.map((L, i) => `<button class="sm ${i === t ? 'on' : ''}" data-a="e17law" data-v="${i}">${L.name}${L.fee ? ` ${fmtM(L.fee)}/season` : ''}</button>`).join('')}</div></div></div>`); } catch (e) { return h; } }; })(hqFinance);

// ---------------- video captions ----------------
hxChain('onStep', race => { try { if (!e17on('e17Cap') || !race.highlights || !race.highlights.length) return; const h = race.highlights[race.highlights.length - 1]; if (h.msgs || !h.frames || !h.frames.length) return; const a = h.frames[0].t, b = h.frames[h.frames.length - 1].t; h.msgs = (race.log || []).filter(x => x.t >= a - 2 && x.t <= b + 2).slice(0, 8).map(x => ({ t: x.t, s: String(x.s).slice(0, 90) })).reverse(); } catch (e) { } });
{ const _p = e15Pack; e15Pack = function (H, clip, score) { const p = _p.apply(this, arguments); try { if (p && clip.msgs && clip.frames && clip.frames.length) p.m = clip.msgs.slice(0, 6).map(x => [+(x.t - clip.frames[0].t).toFixed(1), x.s]); } catch (e) { } return p; }; }
{ const _u = e15Unpack; e15Unpack = function (P) { const o = _u.apply(this, arguments); try { if (P.m && o.H.clips[0]) o.H.clips[0].msgs = P.m.map(([dt, s]) => ({ t: P.t0 + dt, s })); } catch (e) { } return o; }; }
function e17Caption() {
  const cv = document.getElementById('cv'); if (!cv || !REPLAY || !REPLAY.clip || !RACE) return; const ctx = cv.getContext('2d'), w = cv._w, h = cv._h, clip = REPLAY.clip, fr = clip.frames; if (!fr || !fr.length) return;
  const t = Math.min(fr[fr.length - 1].t, fr[0].t + (performance.now() - REPLAY.start) / 1000 * 4); let f = fr[0]; for (const x of fr) if (x.t <= t) f = x;
  const ix = f.d.map((v, i) => [v, i]).filter(x => x[0] != null && x[0] > -1e8).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => RACE.cars[x[1]] ? RACE.cars[x[1]].d.code : '?');
  const msgs = (clip.msgs || []).filter(m => m.t <= t + 1 && m.t >= t - 10).slice(-2);
  ctx.save(); ctx.setTransform(cv._dpr || 1, 0, 0, cv._dpr || 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(0, h - 58 - msgs.length * 16, w, 58 + msgs.length * 16);
  ctx.fillStyle = '#fff'; ctx.font = '700 13px "JetBrains Mono",ui-monospace,monospace'; ctx.fillText(`${RACE.track.short || ''} ${RACE.G ? RACE.G.year : ''} · LAP ${clip.lap} · ${clip.label}`, 12, h - 38 - msgs.length * 16);
  ctx.font = '600 12px "JetBrains Mono",ui-monospace,monospace'; ctx.fillStyle = '#EAB308'; ctx.fillText(`P1 ${ix[0] || ''}   P2 ${ix[1] || ''}   P3 ${ix[2] || ''}`, 12, h - 20 - msgs.length * 16);
  ctx.font = '12px "JetBrains Mono",ui-monospace,monospace'; ctx.fillStyle = '#E4E7EC'; msgs.forEach((m, i) => ctx.fillText(m.s, 12, h - 10 - (msgs.length - 1 - i) * 16));
  ctx.restore();
}
drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (e17on('e17Cap') && E13_VIEW && REPLAY && !e55on('e55Com')) e17Caption(); } catch (e) { } return r; }; })(drawRace);

// ---------------- morale from refused calls ----------------
{ const _f = e6Fit; e6Fit = function (G0, d) { const v = _f.apply(this, arguments); try { if (e17on('e17Mor') && G0 && G0.e6eng && G0.e6eng[d.id] && G0.e6eng[d.id].e17rel) return clamp(v + G0.e6eng[d.id].e17rel, 0, 1); } catch (e) { } return v; }; }
{ const _ra = radioAction; radioAction = function (race, id, act) {
  const r = race && race.radio ? race.radio.find(x => x.id === id) : null, c = r ? r.c : null, pos0 = c ? race.order().indexOf(c) : -1;
  const out = _ra.apply(this, arguments);
  try {
    if (e17on('e17Mor') && c && c.player && race.radio[0] && race.radio[0].c === c && Object.values(E16_NO).some(L => L.includes(race.radio[0].txt)))
      (race.e17ref = race.e17ref || []).push({ id: c.d.id, pos0, lap: c.laps, act: String(act) });
  } catch (e) { }
  return out;
}; }
hxChain('onLap', race => {
  try {
    if (!e17on('e17Mor') || !race.e17ref || !race.e17ref.length || race.G !== G) return; const ord = race.order();
    race.e17ref = race.e17ref.filter(E => {
      const c = race.cars.find(x => x.d.id === E.id); if (!c || c.out) return false; if (c.laps < E.lap + 6 && !c.finished) return true;
      const right = ord.indexOf(c) <= E.pos0, d = c.d, Eng = e6Eng(race.G, d);
      d.morale = clamp((d.morale != null ? d.morale : 70) + (right ? 3 : -3), 0, 100);
      if (Eng) Eng.e17rel = clamp((Eng.e17rel || 0) + (right ? -0.03 : 0.02), -0.15, 0.15);
      (race.e13eng = race.e13eng || []).unshift({ lap: race.leaderLap, code: d.code, s: right ? `${d.code} refused the call and was proved right: morale +3, but the bond with the engineer suffers` : `${d.code} refused the call and it cost places: morale −3; next time the engineer's word carries more weight` });
      return false;
    });
  } catch (e) { }
});

// ---------------- named aerodynamicists ----------------
const E17_FN = ['Marco', 'Elena', 'James', 'Sofia', 'Henrik', 'Aiko', 'Paolo', 'Claire', 'Tomás', 'Ingrid', 'Rafael', 'Mei', 'Oliver', 'Nadia', 'Lukas', 'Priya', 'Andrés', 'Hannah', 'Kenji', 'Amélie'];
const E17_LN = ['Bertolini', 'Hargreaves', 'Lindqvist', 'Moreau', 'Castellano', 'Okafor', 'Varga', 'Whitcombe', 'Takahashi', 'Delacroix', 'Novak', 'Ferreira', 'Halvorsen', 'Rossetti', 'Kowalski', 'Brandt', 'Ishikawa', 'Mendoza', 'Fairclough', 'Dubois'];
function e17Aero(G0) {
  if (!G0 || !G0.teams) return null; const S = G0.e17aero || (G0.e17aero = { y: G0.year, list: [] });
  Object.values(G0.teams).forEach(t => { if (S.list.some(s => s.team === t.id)) return; const r = e7R(t.id + ':aerostaff'), i = S.list.length;
    const rating = Math.round(clamp(60 + ((t.aero || 70) - 70) * 0.8 + r * 15, 55, 97)); S.list.push({ id: 'ae' + t.id + i, name: `${E17_FN[Math.floor(e7R(t.id + 'fn') * E17_FN.length)]} ${E17_LN[Math.floor(e7R(t.id + 'ln') * E17_LN.length)]}`, team: t.id, rating, salary: +(0.5 + rating / 50).toFixed(2), years: 1 + Math.floor(r * 3) }); });
  if (S.y !== G0.year) { S.y = G0.year; S.list.forEach(s => { s.years = Math.max(0, s.years - 1); if (!s.years && s.team !== G0.player && e7R(s.id + ':renew:' + G0.year) < 0.7) s.years = 2; }); }
  return S;
}
const e17StaffOf = (G0, tid) => (e17Aero(G0) || { list: [] }).list.filter(s => s.team === tid);
// a move needs someone whose contract is running out; a contract of two years or more protects (a buyout breaks it)
applyRaceResult = (function (prev) { return function (G0, race) {
  const M0 = G0.e16mv && G0.e16mv.y === G0.year ? G0.e16mv.list.length : 0; const out = prev.apply(this, arguments);
  try {
    if (!e17on('e17Aero') || !G0.e16mv || G0.e16mv.y !== G0.year) return out; const S = e17Aero(G0);
    G0.e16mv.list.slice(M0).forEach(m => { if (m.sid) return; const s = S.list.filter(x => x.team === m.from && x.years <= 1).sort((a, b) => b.rating - a.rating)[0];
      if (!s) { m.done = 1; m.blocked = 1; if (m.from === G0.player) news(G0, `📝 ${G0.teams[m.to].name} tried to hire your senior aerodynamicist, but the contract protects you.`); return; } m.sid = s.id; s.moving = m.to;
      if (m.from === G0.player) news(G0, `🧑‍🔬 ${s.name} (rating ${s.rating}) is leaving for ${G0.teams[m.to].name}: the contract was running out.`); });
    G0.e16mv.list.filter(m => m.done && m.sid && !m.e17done).forEach(m => { m.e17done = 1; const s = S.list.find(x => x.id === m.sid); if (s) { s.team = m.to; s.moving = null; s.years = 3; const A = e14Ar(G0); if (A && A.t[m.to]) A.t[m.to].ceil = +(A.t[m.to].ceil + (s.rating - 75) * 0.03).toFixed(2); } });
    if (G0.player && G0.cal.length) { const me = G0.teams[G0.player]; if (me) e17StaffOf(G0, G0.player).forEach(s => me.money -= s.salary / G0.cal.length); }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
{ const _ar = e14Ar; e14Ar = function (G0) { const fresh = G0 && G0.teams && (!G0.e14ar || G0.e14ar.y !== G0.year); const A = _ar.apply(this, arguments); try { if (fresh && A && e17on('e17Aero')) Object.values(G0.teams).forEach(t => { const X = A.t[t.id]; const st = e17StaffOf(G0, t.id); if (X && st.length) X.ceil = +(X.ceil + (Math.max(...st.map(s => s.rating)) - 75) * 0.05).toFixed(2); }); } catch (e) { } return A; }; }
const e17Buyout = s => +(s.years > 0 ? 1 + s.rating / 40 + s.years * 1.2 : s.rating / 50).toFixed(2);
A.e17hire = el => { const S = e17Aero(G), s = S.list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me || s.moving || s.team === G.player) return; const cost = e17Buyout(s); if (me.money < cost) return toast('Not enough money for the buyout'); const M = e16Mv(G); if (M.list.some(m => m.to === G.player && !m.done)) return toast('Someone is already on gardening leave to join you');
  me.money -= cost; M.list.push({ from: s.team, to: G.player, at: G.round + 3, y: G.year, sid: s.id }); s.moving = G.player; news(G, `🧑‍🔬 You sign ${s.name} (rating ${s.rating}) from ${G.teams[s.team].name} for ${fmtM(cost)}${s.years ? ' (a contract buyout)' : ''}: three races of gardening leave.`); autosave(); render(); };
A.e17ext = el => { const s = e17Aero(G).list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me) return; const cost = +(s.salary * 0.6).toFixed(2); if (me.money < cost) return toast('Not enough money'); me.money -= cost; s.years += 2; s.salary = +(s.salary * 1.08).toFixed(2); news(G, `✍️ ${s.name} signs a two-year extension.`); autosave(); render(); };
hqCar = (function (prev) { return function () {
  let h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e17on('e17Aero')) return h;
  h = h.replace(/<div class="card"><h3>Aerodynamicists<\/h3>[\s\S]*?<\/div><\/div>(?=<div class="card">|<\/div>\s*$)/, '');
  const S = e17Aero(G), mine = S.list.filter(s => s.team === G.player), rivals = S.list.filter(s => s.team !== G.player && !s.moving).sort((a, b) => b.rating - a.rating).slice(0, 5);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aerodynamicists</h3><div class="small mut">Senior aerodynamicists carry concept knowledge. A contract of two years or more protects against poaching. Hiring one brings a quarter of the concept difference, plus more for a high rating, after three races of gardening leave.</div>${mine.map(s => `<div class="row small" style="margin-top:4px"><span class="sp"><b>${esc(s.name)}</b> · rating ${s.rating} · ${fmtM(s.salary)}/season · ${s.years} year${s.years === 1 ? '' : 's'} left${s.moving ? ' · leaving' : ''}</span><button class="sm" data-a="e17ext" data-v="${s.id}">Extend 2 years ${fmtM(s.salary * 0.6)}</button></div>`).join('')}<div class="small" style="margin-top:8px">Rivals' senior aerodynamicists:</div>${rivals.map(s => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.name)} (${esc(G.teams[s.team] ? G.teams[s.team].name : s.team)}) · rating ${s.rating} · ${s.years ? s.years + ' yr contract' : 'free at season end'}</span><button class="sm" data-a="e17hire" data-v="${s.id}">Sign ${fmtM(e17Buyout(s))}</button></div>`).join('')}</div></div>`);
}; })(hqCar);

// ---------------- heat and humidity ----------------
const E17_HUMID = /Singapore|Malaysia|Miami|Brazil|São Paulo|Japan|Japanese|China|Chinese|Hungar|Korea|India|Vietnam|Pacific|Mexico City|Dallas|Detroit|Australian/i, E17_DRY = /Bahrain|Abu Dhabi|Saudi|Qatar|Las Vegas|Mexican|South African|Argentine|Spanish/i;
function e17Hum(race) { if (race.e17hum != null) return race.e17hum; const n = (race.track.short || '') + ' ' + (race.track.name || ''); const base = E17_HUMID.test(n) ? 75 : E17_DRY.test(n) ? 35 : 55; return race.e17hum = Math.round(clamp(base + (e7R(race.track.id + ':hum:' + race.G.year) - 0.5) * 20 + race.wet * 25, 15, 98)); }
hxChain('onLap', race => { try { if (!e17on('e17Heat') || !race.e3 || race.e17hm) return; race.e17hm = 1; const h = e17Hum(race); if (race.G === G && !race.sprint) race.msg(`💧 Air ${Math.round(race.e3.air)}°C, humidity ${h}%${h >= 70 && race.e3.air >= 28 ? ' — a tough day for drivers and cooling' : ''}`, false); } catch (e) { } });
{ const _f = e15Fat; e15Fat = function (race, c) { const f = _f.apply(this, arguments); if (!f || !e17on('e17Heat')) return f; const h = e17Hum(race); return f * (1 + Math.max(0, h - 60) * 0.012); }; }
hxVal('relMul', 1, (m, race, c) => { try { if (e17on('e17Heat') && race.e3) { const h = e17Hum(race), air = race.e3.air || 25, era = race.G.year < 2006 ? 1.2 : 1; m *= 1 + (Math.max(0, air - 30) * 0.025 + Math.max(0, h - 70) * 0.008) * era; } } catch (e) { } return m; });
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e17on('e17Heat') && RACE && RACE.track === track && RACE.e3 && RACE.e17hum != null) lt += Math.max(0, RACE.e3.air - 30) * 0.01 + Math.max(0, RACE.e17hum - 75) * 0.003; } catch (e) { } return lt; }; })(lapTimeFor); // thinner, hotter air: a little less power for everyone

// ---------------- strategy what-ifs before the start ----------------
const E17_SRUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; WK.e17plan = {}; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.cars.forEach(c => { if (c.player) { c.auto = true; c.e11 = c.e11 || {}; c.e11.choice = D.plan; } }); RACE.started = true; let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } const P = (G.rules && G.rules.points) || POINTS; return RACE.cars.filter(c => c.player).map(c => { const i = RACE.result.findIndex(r => r.c === c); const row = RACE.result[i]; return [c.d.id, row && row.time != null ? i + 1 : 99, row && row.time != null && i < P.length ? P[i] : 0]; }); })()";
let E17_SW = null;
A.e17strat = el => {
  if (E17_SW || E16_RW || !WK || WK.stage !== 'grid') return; const n = +el.dataset.v || 6, plans = ['A', 'B', 'C'], W = e15Workers(2); if (!W.length) return noThreads();
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G), jobs = []; plans.forEach(p => { for (let k = 0; k < n; k++) jobs.push({ p, seed: e9HashU(base + ':stratwhatif:' + G.round + ':' + k) }); }); // the same luck for every plan
  E17_SW = { n: jobs.length, done: 0, res: [], workers: W };
  let next = 0; const go = wk => { if (!E17_SW || next >= jobs.length) return; const J = jobs[next++]; wk.ev(E17_SRUN, { g, w, seed: J.seed, plan: J.p }).then(r => { if (!E17_SW) return; E17_SW.res.push({ p: J.p, r }); E17_SW.done++; if (E17_SW.done >= E17_SW.n) e17StratDone(); else { const b = document.getElementById('e17sw'); if (b) b.outerHTML = e17StratCard(); go(wk); } }).catch(() => { toast('Strategy what-if failed'); e17StratStop(); }); };
  W.forEach(go); render();
};
function e17StratStop() { if (!E17_SW) return; E17_SW.workers.forEach(endWorker); E17_SW = null; render(); }
A.e17stratstop = () => e17StratStop();
function e17StratDone() {
  const R = E17_SW, S = {}; R.res.forEach(({ p, r }) => r.forEach(([id, pos, pts]) => { const k = id + ':' + p, s = S[k] || (S[k] = { id, p, pos: 0, pts: 0, n: 0, fin: 0 }); s.n++; s.pts += pts; if (pos < 99) { s.pos += pos; s.fin++; } }));
  WK.e17strat = Object.values(S).map(s => [s.id, s.p, s.fin ? +(s.pos / s.fin).toFixed(1) : null, +(s.pts / s.n).toFixed(1)]);
  R.workers.forEach(endWorker); E17_SW = null; render();
}
A.e17plan = el => { WK.e17plan = WK.e17plan || {}; WK.e17plan[el.dataset.d] = el.dataset.v; toast(`${G.drivers[el.dataset.d].name} starts on Plan ${el.dataset.v}`); render(); };
hxChain('raceInit', race => { try { if (WK && WK.e17plan && race.G === G && !race.sprint) race.cars.forEach(c => { const k = WK.e17plan[c.d.id]; if (c.player && k) { c.e11 = c.e11 || {}; c.e11.choice = k; } }); } catch (e) { } });
function e17StratCard() {
  if (!e17on('e17Strat') || !WK || WK.stage !== 'grid' || G.spectator) return '';
  if (E17_SW) return `<div class="card" id="e17sw"><h3>🧮 Strategy what-ifs</h3><div class="small mut">Racing Plans A, B and C from this grid with the same luck for each: ${E17_SW.done} of ${E17_SW.n} runs done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E17_SW.done / E17_SW.n * 100))}%"></i></div><button class="sm" data-a="e17stratstop" style="margin-top:8px">Stop</button></div>`;
  const O = WK.e17strat, mine = myEntries();
  return `<div class="card"><h3>🧮 Strategy what-ifs</h3>${O ? mine.map(e => { const rows = O.filter(x => x[0] === e.d.id).sort((a, b) => b[3] - a[3]); const pick = WK.e17plan && WK.e17plan[e.d.id]; return `<div class="small" style="margin-top:4px"><b>${esc(e.d.name)}</b></div>${rows.map(([id, p, pos, pts]) => `<div class="row small"><span class="sp">Plan ${p}: average P${pos == null ? '—' : pos}, ${pts} pts</span><button class="sm ${pick === p ? 'on' : ''}" data-a="e17plan" data-d="${id}" data-v="${p}">Use Plan ${p}</button></div>`).join('')}`; }).join('') : '<div class="small mut">Race your cars on Plan A, B and C from this grid, several times each with the same luck for every plan, to see which plan pays.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e17strat" data-v="4">4 runs a plan</button><button class="sm" data-a="e17strat" data-v="10">10 runs a plan</button></div></div>`;
}

// ---------------- championship what-ifs from any round ----------------
let E17_SNAP = {}; // the season at the start of each round, kept for this session
startWeekend = (function (prev) { return function () { try { if (e17on('e17Any') && G && !G.needTeam && !(WK && WK.round === G.round)) { E17_SNAP[G.year + ':' + G.round] = JSON.stringify(G); } } catch (e) { } return prev.apply(this, arguments); }; })(startWeekend);
function e17FromRound(r) { // the season as it stood before round r: a snapshot from this session, or rebuilt from the results
  const snap = E17_SNAP[G.year + ':' + r]; if (snap) return { g: snap, exact: true };
  const g = JSON.parse(JSON.stringify(G)), P = (g.rules && g.rules.points) || POINTS; g.round = r;
  Object.values(g.drivers).forEach(d => { if (!d.res) return; d.res = d.res.slice(0, r); d.pts = d.res.reduce((a, b) => a + (b || 0), 0); d.wins = d.res.filter(x => x === P[0]).length; });
  Object.values(g.teams).forEach(t => { t.pts = Object.values(g.drivers).filter(d => d.team === t.id).reduce((a, d) => a + (d.pts || 0), 0); });
  return { g: JSON.stringify(g), exact: false };
}
A.e17what = el => {
  if (E15_W) return; const sel = document.getElementById('e17r'), r = sel ? +sel.value : 0, n = +el.dataset.v || 8; if (r >= G.round) return A.e15what(el);
  const W = e15Workers(Math.min(2, n)); if (!W.length) return noThreads();
  const F = e17FromRound(r), base = e9GameSeed(G); E15_W = { n, done: 0, runs: [], workers: W, r, t0: performance.now(), e17: F.exact ? 'exact' : 'approx' };
  let next = 0; const go = w => { if (!E15_W || next >= n) return; const k = next++; w.ev(E15_RUN, { g: F.g, seed: e9HashU(base + ':whatiffrom:' + r + ':' + k) }).then(res => { if (!E15_W) return; E15_W.runs.push(res); E15_W.done++; if (E15_W.done >= n) { const kind = E15_W.e17; e15Finish(); if (G.e15odds) { G.e15odds.from = r; G.e15odds.kind = kind; } render(); } else { const b = document.getElementById('e15bg'); if (b) b.outerHTML = e15Card(); go(w); } }).catch(() => { toast('What-if run failed'); e15Stop(); }); };
  W.forEach(go); render();
};
{ const _c = e15Card; e15Card = function () {
  let h = _c.apply(this, arguments); if (!h || !e17on('e17Any') || E15_W || G.round < 1) return h;
  const O = G.e15odds && G.e15odds.y === G.year ? G.e15odds : null;
  if (O && O.from != null) h = h.replace(/After round \d+ \(/, `From round ${O.from + 1}, replayed (${O.kind === 'exact' ? 'exact season state' : 'points rebuilt from the results; cars as they are now'}; `);
  const opts = Array.from({ length: G.round + 1 }, (_, i) => `<option value="${i}" ${i === G.round ? 'selected' : ''}>${i === G.round ? 'Now (round ' + (i + 1) + ')' : 'From round ' + (i + 1) + (E17_SNAP[G.year + ':' + i] ? '' : ' ≈')}</option>`).join('');
  return h.replace(/<div class="row" style="margin-top:8px"><button class="sm" data-a="e15what" data-v="8">8 runs<\/button><button class="sm" data-a="e15what" data-v="20">20 runs<\/button><\/div>/, `<div class="row" style="margin-top:8px"><select id="e17r" class="sm">${opts}</select><button class="sm" data-a="e17what" data-v="8">8 runs</button><button class="sm" data-a="e17what" data-v="20">20 runs</button></div><div class="small mut" style="margin-top:3px">≈ = rebuilt from the results (no snapshot from this session): points are exact, the cars are as they are now.</div>`);
}; }
['e17what', 'e17strat', 'e17stratstop', 'e17plan', 'e17onb'].forEach(k => E14_OK.add(k));

// ---------------- onboard camera with the pit board ----------------
let E17_ONB = false;
function e17Box() { const cv = document.getElementById('cv'); if (!cv || !cv.parentNode) return null; const p = cv.parentNode; if (!p._e17) { p._e17 = 1; if (getComputedStyle(p).position === 'static') p.style.position = 'relative'; } return p; }   // looked up once: asking for the style makes the browser work out the whole page
A.e17onb = () => { E17_ONB = !E17_ONB; CAM.mode = E17_ONB ? 'onboard' : null; try { if (E17_ONB) { BC.mode = 'follow'; } } catch (e) { } try { updateRaceUI(); } catch (e) { } };
function e17BoardLines(race, c) {
  if (recOf(c).board && recOf(c).board.lap >= c.laps - 1) return recOf(c).board.lines;
  const ord = raceOrd(race), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null, gA = a ? e2Gap(race, a, c) : null, gB = b ? e2Gap(race, c, b) : null;
  return [`P${i + 1}`, gA != null && gA > 0 && gA < 99 ? `+${gA.toFixed(1)} ${a.d.code}` : gB != null && gB < 99 ? `-${gB.toFixed(1)} ${b.d.code}` : 'LEAD', `L${race.laps - c.laps}`, c.pitReq ? 'IN' : 'OK'];
}
function e17Cockpit(id, car) {
  const cv = document.getElementById(id || 'cv'); if (!cv || !RACE || !cv._w) return; const ctx = cv.getContext('2d'), w = cv._w, h = cv._h, y = RACE.G.year;
  const c = car || RACE.cars.find(x => x.fav) || RACE.cars.find(x => x.player) || RACE.order()[0]; if (!c) return;
  ctx.save(); ctx.setTransform(cv._dpr || 1, 0, 0, cv._dpr || 1, 0, 0);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = c.t.color || '#28303D'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w * 0.18, h * 0.78); ctx.lineTo(w * 0.82, h * 0.78); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); // the cockpit sides
  ctx.fillStyle = '#0E1116'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.93, w * 0.13, h * 0.1, 0, Math.PI, 0); ctx.fill(); // steering wheel
  ctx.fillStyle = y >= 2004 ? '#22C55E' : '#EAB308'; ctx.font = '700 12px "JetBrains Mono",ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(y >= 2004 ? `${Math.round((c.curLT || 90) * 10) / 10}s  L${c.laps}` : `${c.d.code}`, w / 2, h * 0.9);
  if (y >= 2018) { ctx.strokeStyle = '#1C2330'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(w * 0.3, h * 0.8); ctx.quadraticCurveTo(w / 2, h * 0.52, w * 0.7, h * 0.8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w / 2, h * 0.6); ctx.lineTo(w / 2, h * 0.78); ctx.stroke(); } // the halo
  ctx.fillStyle = '#1C2330'; ctx.fillRect(w * 0.06, h * 0.66, w * 0.08, h * 0.05); ctx.fillRect(w * 0.86, h * 0.66, w * 0.08, h * 0.05); // mirrors
  const L = RACE.L, f = ((c.dist % L) + L) % L / L;
  if (f > 0.975 || f < 0.012) { const lines = e17BoardLines(RACE, c), bw = 118, bh = 22 + lines.length * 20, bx = w * 0.72 - (f > 0.5 ? (f - 0.975) : (f + 0.025)) / 0.037 * w * 0.35, by = h * 0.32; // the board slides past
    ctx.fillStyle = '#0E1116'; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = c.t.color || '#fff'; ctx.lineWidth = 4; ctx.strokeRect(bx, by, bw, bh); ctx.fillStyle = '#fff'; ctx.font = '700 16px "JetBrains Mono",ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText(c.d.code, bx + 10, by + 20); lines.forEach((s, i) => ctx.fillText(s, bx + 10, by + 40 + i * 20)); }
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 11px "JetBrains Mono",ui-monospace,monospace'; ctx.fillText(`🎥 ONBOARD · ${c.d.name}`, 10, (cv.id === 'bccam' ? 40 : 18));
  ctx.restore();
}
drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E17_ONB && e17on('e17Onb') && RACE && !REPLAY && !E13_VIEW && !document.getElementById('dk')) e17Cockpit('cv'); } catch (e) { } return r; }; })(drawRace);
bcDraw = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E17_ONB && e17on('e17Onb') && RACE && !BC.replay) e17Cockpit('bccam'); } catch (e) { } return r; }; })(bcDraw); // the pit wall's broadcast camera
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (!e17on('e17Onb') || !RACE) return r; const box = e17Box(); if (!box) return r; let b = document.getElementById('e17ob'); if (!b) { b = document.createElement('div'); b.id = 'e17ob'; b.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:5'; box.appendChild(b); } setHtml(b, `<button class="sm ${E17_ONB ? 'on' : ''}" data-a="e17onb" style="margin-bottom:6px">🎥 ${E17_ONB ? 'Leave the onboard camera' : 'Onboard camera'}</button>`); } catch (e) { } return r; }; })(updateRaceUI);

// ----------------------------------------------------------------- [section: eng18.js]
// ===================== RACE ENGINE 4.9 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.9".
//  · Saving new tyres for Q3: run used softs in Q1/Q2 to keep new sets for Q3, at the risk of going out early.
//  · Stewards' precedent: the stewards follow their own earlier decisions in the season.
//  · Season snapshots in the save: a compact snapshot of standings and car performance at every round, so
//    championship what-ifs from any round stay exact after a restart.
//  · Aerodynamicist specialties: floors, wings or cooling, which shape the circuits the car suits.
//  · Cooling levels: open or tight bodywork each weekend — reliability in the heat against drag.
//  · Driver–engineer pairings: drivers ask for a new race engineer when the chemistry is poor; review the pairings.
//  · Director cuts to onboards: the broadcast director cuts to onboard views of battles and overtakes.
//  · Fan and media reactions: refusals, protests, appeals and lawyers make the news and move fan support.
//  · Your own pit board messages: write the board yourself in the pre-radio eras.
//  · Rivals' likely plans: before the start, the plans the rival teams are most likely to run.

Object.assign(SIM_DEF, { e18Save: true, e18Prec: true, e18Snap: true, e18Spec: true, e18Cool: true, e18Pair: true, e18Dir: true, e18Media: true, e18Board: true, e18Rivals: true });
SIM_UI.push(['Race engine 4.9', [
  ['e18Save', 'Saving new tyres for Q3', 'bool'], ['e18Prec', "Stewards' precedent", 'bool'], ['e18Snap', 'Season snapshots in the save', 'bool'],
  ['e18Spec', 'Aerodynamicist specialties', 'bool'], ['e18Cool', 'Cooling levels', 'bool'], ['e18Pair', 'Driver–engineer pairings', 'bool'],
  ['e18Dir', 'Director cuts to onboards', 'bool'], ['e18Media', 'Fan and media reactions', 'bool'], ['e18Board', 'Your own pit board messages', 'bool'], ['e18Rivals', "Rivals' likely plans", 'bool']]]);
const e18on = simOn;

// ---------------- saving new tyres for Q3 ----------------
let E18_QST = null; // the qualifying session being set up
QualiLive = class extends QualiLive { constructor(G0, wk, list, opts) { E18_QST = String((opts && opts.label) || ''); try { super(G0, wk, list, opts); } finally { E18_QST = null; } } };
function e18SavePref(e) {
  if (!WK) return 'normal'; if (WK.e18save && WK.e18save[e.d.id]) return WK.e18save[e.d.id];
  if (G && e.t && e.t.id === G.player) return 'normal';
  try { const S = e5Scores(G, WK.track); if (S && S[e.t.id]) { const rank = Object.values(S).filter(x => x && x.model > S[e.t.id].model).length; return rank < 3 ? 'q1' : 'normal'; } } catch (er) { } // the front-runners use one set in Q1
  return 'normal';
}
if (typeof XPH.qualiSetPenalty === 'function') { const _qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  try {
    if (!e18on('e18Save') || wet > 0.25 || !E18_QST || !WK || !WK.sets || !WK.sets[e.d.id]) return _qp(e, wet);
    const st = (E18_QST.match(/S?Q([123])/) || [])[1], pref = e18SavePref(e); if (!st || st === '3' || pref === 'normal' || (pref === 'q1' && st !== '1')) return _qp(e, wet);
    const P = e14Pair(WK.track, G.year), soft = P && P[0] === 'M' ? 'M' : 'S';
    if (!(WK.sets[e.d.id][soft] || []).some(w => w > 0)) return _qp(e, wet); // no used set to run
    const w = takeSet(e.d.id, soft, 'used'); returnSet(e.d.id, soft, Math.min(0.6, w + 0.06)); return w * 3; // a used set: slower, but the new ones wait for Q3
  } catch (er) { return _qp(e, wet); }
}; }
A.e18save = el => { WK.e18save = WK.e18save || {}; WK.e18save[el.dataset.d] = el.dataset.v; render(); };
wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try {
    const n = qNext(key); if (!e18on('e18Save') || !WK || !WK.sets || G.spectator || (n !== 1 && n !== 2)) return h; const L = curQS(); if (L && L.live && !L.live.done) return h;
    const mine = qMine(), P = e14Pair(WK.track, G.year), soft = P && P[0] === 'M' ? 'M' : 'S';
    return `<div class="card"><h3>🛞 Qualifying tyres</h3><div class="small mut">New ${TYRES[soft].name.toLowerCase()}s are about ${(0.18 * 3).toFixed(1)}s a lap quicker than used ones. Run used sets in Q1 (and Q2) to keep new sets for Q3 — at the risk of going out early.</div>${mine.map(e => { const v = (WK.e18save && WK.e18save[e.d.id]) || 'normal', s = setsLeft(e.d.id, soft); return `<div class="row small" style="margin-top:4px"><span class="sp">${esc(e.d.name)}${s ? `<br><span class="mut">${s.fresh} new, ${s.used} used</span>` : ''}</span>${[['normal', 'New'], ['q1', 'Save in Q1'], ['q12', 'Save in Q1, Q2']].filter(x => n === 1 || x[0] !== 'q1').map(([k, lab]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e18save" data-d="${e.d.id}" data-v="${k}">${lab}</button>`).join('')}</div>`; }).join('')}</div>` + h;
  } catch (er) { return h; }
}; })(wkQuali);

// ---------------- stewards' precedent ----------------
const e18Key = why => String(why || '').toUpperCase().replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
function e18PrecLog(G0) { return G0.e18prec && G0.e18prec.y === G0.year ? G0.e18prec : (G0.e18prec = { y: G0.year, k: {} }); }
function e18Prec(S, v, sec) {
  try {
    if (!e18on('e18Prec') || !S || !S.G || !v || v.fixed != null || v.e17shown) { e18Record(S, v, sec); return sec; }
    const P = e18PrecLog(S.G), k = e18Key(v.why), past = P.k[k] || [];
    if (past.length >= 2) { const cnt = {}; past.forEach(x => cnt[x.s] = (cnt[x.s] || 0) + 1); const mode = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
      const r = e9Mulberry(e9HashU((S.e9seed || 1) + ':prec:' + k + ':' + (v.t0 || 0)))(); if (r < 0.65 && mode !== sec) { const ref = past.filter(x => x.s === mode).slice(-1)[0]; sec = mode; v.e18prec = ref; if (typeof S.msg === 'function') S.msg(`⚖️ The stewards follow their decision from R${ref.r + 1} ${ref.trk}: ${mode ? mode + ' seconds' : 'no further action'} for ${String(v.why || '').toLowerCase()}`, !!(v.c && v.c.player)); } }
    e18Record(S, v, sec);
  } catch (e) { }
  return sec;
}
function e18Record(S, v, sec) { try { if (!S || !S.G || !v || !e18on('e18Prec')) return; const P = e18PrecLog(S.G), k = e18Key(v.why); (P.k[k] = P.k[k] || []).push({ s: sec || 0, r: S.G.round, trk: S.track ? S.track.short : '' }); if (P.k[k].length > 12) P.k[k].shift(); } catch (e) { } }
// protests too: a kind of protest upheld before is more likely to be upheld again, and the other way round
{ const _o = e17Odds; e17Odds = function (R, H, ev, P, odds) {
  let o = _o.apply(this, arguments);
  try { if (e18on('e18Prec') && !H.e17shown) { const L = e18PrecLog(R.G).k['PROTEST ' + H.k] || []; if (L.length) { const up = L.filter(x => x.s).length / L.length; o = clamp(o * (0.75 + up * 0.6), 0, 0.95); H.e18prec = L.length; } } } catch (e) { }
  return o;
}; }
{ const _h = e15Hearing; e15Hearing = function (R, H, ev) { const was = H && H.done; const r = _h.apply(this, arguments); try { if (!was && H && H.done && e18on('e18Prec')) { const P = e18PrecLog(R.G), k = 'PROTEST ' + H.k; (P.k[k] = P.k[k] || []).push({ s: H.up ? 1 : 0, r: R.G.round, trk: R.track.short }); } } catch (e) { } return r; }; }

// ---------------- season snapshots in the save ----------------
function e18Snap(G0) {
  const E = G0.engines || {};
  return { d: Object.fromEntries(Object.values(G0.drivers).filter(d => d.team).map(d => [d.id, [d.team, d.pts || 0, d.wins || 0, d.morale != null ? Math.round(d.morale) : null]])),
    t: Object.fromEntries(Object.values(G0.teams).map(t => [t.id, [t.pts || 0, +(t.aero || 0).toFixed(2), +(t.chassis || 0).toFixed(2), +(t.rel || 0).toFixed(2), +(t.money || 0).toFixed(2)]])),
    e: Object.fromEntries(Object.entries(E).map(([k, e]) => [k, [+(e.power || 0).toFixed(2), +(e.rel || 0).toFixed(2)]])), ar: G0.e14ar && G0.e14ar.y === G0.year ? JSON.parse(JSON.stringify(G0.e14ar)) : null };
}
startWeekend = (function (prev) { return function () {
  try { if (e18on('e18Snap') && G && !G.needTeam && !(WK && WK.round === G.round)) { const S = G.e18snap && G.e18snap.y === G.year ? G.e18snap : (G.e18snap = { y: G.year, r: {} }); if (!S.r[G.round]) S.r[G.round] = e18Snap(G); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(startWeekend);
{ const _f = e17FromRound; e17FromRound = function (r) {
  const o = _f.apply(this, arguments); if (o.exact || !e18on('e18Snap') || !G.e18snap || G.e18snap.y !== G.year || !G.e18snap.r[r]) return o;
  const S = G.e18snap.r[r], g = JSON.parse(o.g);
  Object.entries(S.d).forEach(([id, [team, pts, wins, mor]]) => { const d = g.drivers[id]; if (!d) return; d.team = team; d.pts = pts; d.wins = wins; if (mor != null) d.morale = mor; });
  Object.entries(S.t).forEach(([id, [pts, aero, ch, rel, money]]) => { const t = g.teams[id]; if (!t) return; t.pts = pts; t.aero = aero; t.chassis = ch; t.rel = rel; t.money = money; });
  Object.entries(S.e).forEach(([id, [p, rel]]) => { const e = g.engines && g.engines[id]; if (e) { e.power = p; e.rel = rel; } }); if (S.ar) g.e14ar = S.ar;
  return { g: JSON.stringify(g), exact: true, saved: true };
}; }
{ const _c = e15Card; e15Card = function () { let h = _c.apply(this, arguments); try { if (h && e18on('e18Snap') && G.e18snap && G.e18snap.y === G.year) { const S = G.e18snap.r; h = h.replace(/(<option value="(\d+)"[^>]*>From round \d+) ≈/g, (m, a, r) => S[+r] ? a : m); if (!/≈<\/option>/.test(h)) h = h.replace(/<div class="small mut" style="margin-top:3px">≈ = rebuilt[^<]*<\/div>/, '<div class="small mut" style="margin-top:3px">Every round is replayed from its saved snapshot: standings and car performance as they were.</div>'); } } catch (e) { } return h; }; }

// ---------------- aerodynamicist specialties ----------------
const E18_SPEC = { floor: 'floors — fast, flowing circuits', wings: 'wings — slow, twisty circuits', cooling: 'cooling — hot races' };
function e18SpecOf(s) { if (!s.spec) s.spec = ['floor', 'wings', 'cooling'][Math.floor(e7R(s.id + ':spec') * 3)]; return s.spec; }
const E18_FAST = {};
function e18Fast(track) { const k = track.geoKey || track.id; if (E18_FAST[k] != null) return E18_FAST[k]; let f = 0.5; try { const T = e5Track(track); const n = T.R.length; f = T.R.filter(r => r > 180).length / n; } catch (e) { } return E18_FAST[k] = clamp((f - 0.35) / 0.4, 0, 1); }
function e18TeamSpec(G0, tid) { if (!e18on('e18Spec') || !G0.e17aero) return null; const st = G0.e17aero.list.filter(s => s.team === tid && !s.moving); return st.length ? e18SpecOf(st.sort((a, b) => b.rating - a.rating)[0]) : null; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.t && track && e18on('e18Spec') && !e50()) { const sp = e18TeamSpec(G0, c.t.id); if (sp) { const f = e18Fast(track);
      if (sp === 'floor') lt -= 0.1 * f - 0.03; else if (sp === 'wings') lt -= 0.1 * (1 - f) - 0.03; else if (sp === 'cooling' && !o.quali && RACE && RACE.e3 && RACE.track === track) lt -= Math.max(0, RACE.e3.air - 26) * 0.012 - 0.02; } }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
hxVal('relMul', 1, (m, race, c) => { try { if (e18on('e18Spec') && race.e3 && race.e3.air > 28 && e18TeamSpec(race.G, c.t.id) === 'cooling') m *= 0.9; } catch (e) { } return m; });

// ---------------- cooling levels ----------------
const E18_COOL = { open: { name: 'Open (more cooling)', lt: 0.08, rel: 0.8 }, std: { name: 'Standard', lt: 0, rel: 1 }, tight: { name: 'Tight (less drag)', lt: -0.06, rel: 1.3 } };
function e18Cool(c) { if (!WK || !c || !c.d) return 'std'; const v = WK.e18cool && WK.e18cool[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; const air = WK.e12tt ? WK.e12tt.race - 10 : 25; return air > 31 ? 'open' : air < 20 ? 'tight' : 'std'; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e18on('e18Cool') && !e50() && WK && WK.track === track) lt += E18_COOL[e18Cool(c)].lt; } catch (e) { } return lt; }; })(lapTimeFor);
hxVal('relMul', 1, (m, race, c) => { try { if (e18on('e18Cool') && race.e3) { const k = E18_COOL[e18Cool(c)].rel, heat = clamp((race.e3.air - 18) / 15, 0, 1.5); m *= 1 + (k - 1) * heat; } } catch (e) { } return m; });
A.e18cool = el => { WK.e18cool = WK.e18cool || {}; WK.e18cool[el.dataset.d] = el.dataset.v; render(); };
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e18on('e18Cool') || !WK || !e.t || e.t.id !== G.player) return h; const v = e18Cool(e); return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Cooling:</span>${Object.entries(E18_COOL).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e18cool" data-d="${e.d.id}" data-v="${k}" title="${x.lt > 0 ? '+' : ''}${x.lt}s a lap; engine failures ×${x.rel} in the heat">${k === 'open' ? 'Open' : k === 'tight' ? 'Tight' : 'Standard'}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);

// ---------------- driver–engineer pairings ----------------
function e18Req(G0) { return G0.e18req || (G0.e18req = {}); }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e18on('e18Pair') || !race || race.sprint || !G0.player) return out;
    const R = e18Req(G0);
    myDriversOf(G0).forEach(d => {
      const f = e6Fit(G0, d), q = R[d.id];
      if (q) { q.n = (q.n || 0) + 1; if (q.n >= 3 && !q.warned) { q.warned = 1; d.morale = clamp((d.morale || 70) - 4, 0, 100); news(G0, `🎧 ${d.name} is unhappy that nothing has changed with the race engineer (morale −4).`); } if (f >= 0.5) delete R[d.id]; return; }
      if (f < 0.38 && e9Mulberry(e9HashU(e9GameSeed(G0) + ':pair:' + d.id + ':' + G0.round))() < 0.25) { R[d.id] = { r: G0.round, n: 0 }; news(G0, `🎧 ${d.name} asks for a different race engineer: the chemistry with ${e6Eng(G0, d).name} is only ${Math.round(f * 100)}%.`); }
    });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e18talk = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); E.e17rel = clamp((E.e17rel || 0) + 0.04, -0.15, 0.15); d.morale = clamp((d.morale || 70) - 1, 0, 100); delete e18Req(G)[d.id]; news(G, `🎧 You sit ${d.name} and ${E.name} down to work it out: chemistry +4, morale −1.`); autosave(); render(); };
A.e18swap = el => { const a = el.dataset.d, b = el.dataset.v; if (A.e6swap) A.e6swap({ dataset: { d: a, v: b } }); delete e18Req(G)[a]; delete e18Req(G)[b]; render(); };
hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e18on('e18Pair')) return h;
  const ds = myDriversOf(G); if (ds.length < 1) return h; const R = e18Req(G);
  const cur = ds.map(d => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(d.name)} ↔ ${esc(e6Eng(G, d).name)}: chemistry ${Math.round(e6Fit(G, d) * 100)}%${R[d.id] ? ' · <b class="warn">asks for a change</b>' : ''}</span>${R[d.id] ? `<button class="sm" data-a="e18talk" data-d="${d.id}">Work it out</button>` : ''}</div>`).join('');
  let sw = '';
  if (ds.length === 2) { const [a, b] = ds, E = G.e6eng || {}, ea = e6Eng(G, a), eb = e6Eng(G, b); const now = e6Fit(G, a) + e6Fit(G, b); E[a.id] = eb; E[b.id] = ea; const alt = e6Fit(G, a) + e6Fit(G, b); E[a.id] = ea; E[b.id] = eb;
    sw = `<div class="small" style="margin-top:6px">Swapping the engineers would give ${Math.round(alt * 50)}% average chemistry (now ${Math.round(now * 50)}%).${alt > now + 0.04 ? ` <button class="sm" data-a="e18swap" data-d="${a.id}" data-v="${b.id}">Swap engineers</button>` : ''}</div>`; }
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Driver–engineer pairings</h3>${cur}${sw}<div class="small mut" style="margin-top:4px">Engineers can also be hired from the engineer market on the Team page.</div></div></div>`);
}; })(hqCar);

// ---------------- director cuts to onboards ----------------
let E18_ONB = null; // { car, until }
{ const _cut = bcCut; bcCut = function (cam) { const r = _cut.apply(this, arguments); try { if (e18on('e18Dir') && BC.cam === cam && BC.mode !== 'follow' && cam.cars && cam.cars.length && /pass|overtake|battle/i.test(cam.kind + ' ' + (cam.tag || '')) && Math.random() < 0.5) E18_ONB = { car: cam.cars[cam.cars.length > 1 ? 1 : 0], until: bcNow() + Math.min(5000, cam.hold || 4000) }; } catch (e) { } return r; }; }
{ const _dir = bcDirect; bcDirect = function () { const prevCam = BC.cam; const r = _dir.apply(this, arguments); try { if (e18on('e18Dir') && BC.cam && BC.cam !== prevCam && BC.cam.kind === 'battle' && BC.mode !== 'follow' && Math.random() < 0.35) E18_ONB = { car: BC.cam.cars[1], until: bcNow() + 4500 }; } catch (e) { } return r; }; }
bcDraw = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E18_ONB && !E17_ONB && e18on('e18Dir') && RACE && !BC.replay) { if (bcNow() > E18_ONB.until || E18_ONB.car.out) E18_ONB = null; else e17Cockpit('bccam', E18_ONB.car); } } catch (e) { } return r; }; })(bcDraw);

// ---------------- fan and media reactions ----------------
function e18Media(G0, s, fans, mor) {
  if (!e18on('e18Media') || !G0 || !G0.player) return; const M = G0.e18media || (G0.e18media = { fans: 50, list: [] });
  M.fans = clamp(M.fans + (fans || 0), 0, 100); M.list.unshift({ y: G0.year, r: G0.round, s, f: fans || 0 }); M.list = M.list.slice(0, 20);
  if (mor) myDriversOf(G0).forEach(d => d.morale = clamp((d.morale || 70) + mor, 0, 100));
}
// the stories: hook the moments of 4.3–4.8
if (A.e14protest) { const _f = A.e14protest; A.e14protest = el => { const had = RACE && RACE.e14mine; _f(el); if (RACE && RACE.e14mine && !had) e18Media(G, `📰 "${G.teams[G.player].name} take the fight to the stewards' room" — a protest against ${(RACE.result.find(x => x.id === el.dataset.d) || { c: { d: { name: 'a rival' } } }).c.d.name}`, -1); }; }
{ const _h = e15Hearing; e15Hearing = function (R, H, ev) { const was = H && H.done; const r = _h.apply(this, arguments); try { if (!was && H && H.done && R.G === G) { if (H.mine) e18Media(G, H.up ? '📰 "Won in the stewards\' room": the protest is upheld' : '📰 "Sore losers?" — the protest is thrown out', H.up ? -1 : -2); else e18Media(G, H.up ? '📰 The protest against your car is upheld — fans are angry' : '📰 Cleared! The stewards dismiss the protest against your car', H.up ? -1 : 1, H.up ? -1 : 1); } } catch (e) { } return r; }; }
if (A.e13ica) { const _f = A.e13ica; A.e13ica = el => { const n0 = (G.e13ica || []).length; _f(el); if ((G.e13ica || []).length > n0) e18Media(G, '📰 "Off to the Court of Appeal": the team takes the disqualification further', -1); }; }
{ const _r = e13IcaResolve; e13IcaResolve = function (G0) { const pend = (G0.e13ica || []).filter(x => !x.done).length; const r = _r.apply(this, arguments); try { const now = (G0.e13ica || []).filter(x => !x.done).length; if (now < pend && G0 === G) { const last = (G0.news || [])[0]; if (last && /upholds the appeal/.test(last.s)) e18Media(G0, '📰 Justice! The Court of Appeal reinstates your driver', 2, 2); else e18Media(G0, '📰 Appeal dismissed: "a waste of everyone\'s time"', -1); } } catch (e) { } return r; }; }
if (A.e17law) { const _f = A.e17law; A.e17law = el => { const was = e17Tier(); _f(el); if (+el.dataset.v === 2 && was !== 2) e18Media(G, '📰 "Lawyering up": the team hires a top legal firm', -1); }; }
hxChain('onLap', race => { try { if (!e18on('e18Media') || race.G !== G || !race.e13eng) return; race.e13eng.forEach(x => { if (x.e18 || !/refused the call/.test(x.s)) return; x.e18 = 1; const right = /proved right/.test(x.s); e18Media(G, right ? `📰 "${x.code} knows best": the driver defies the pit wall and is proved right` : `📰 "${x.code} ignores his team — and pays for it"`, right ? 1 : -2); }); } catch (e) { } });
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e18on('e18Media') && G0 === G && G0.e18media && race && !race.sprint) { const me = G0.teams[G0.player]; if (me) me.money += (G0.e18media.fans - 50) * 0.004; } } catch (e) { } return out; }; })(applyRaceResult); // fan support moves the sponsors a little
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e18on('e18Media') || typeof h !== 'string' || !G || !G.player || !G.e18media || !G.e18media.list.length) return h; const M = G.e18media;
  return h + `<div class="card"><h3>📰 Media & fans</h3><div class="small">Fan support <b>${Math.round(M.fans)}</b>/100 · sponsors ${M.fans >= 50 ? '+' : ''}${fmtM((M.fans - 50) * 0.004)} a race</div><div class="bar" style="margin-top:4px"><i style="width:${M.fans}%"></i></div>${M.list.slice(0, 5).map(x => `<div class="small" style="margin-top:3px">R${x.r + 1} ${esc(x.s)} <span class="mut">${x.f > 0 ? '+' : ''}${x.f}</span></div>`).join('')}</div>`; } catch (e) { return h; } }; })(hqHome);

// ---------------- your own pit board messages ----------------
const E18_CODES = { IN: 'pit this lap', EZ: 'take it easy', GO: 'attack', PUSH: 'push', OK: 'all good', 'FUEL': 'save fuel' };
A.e18board = el => {
  const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (!c) return; let txt = el.dataset.v; if (txt === 'custom') { const inp = document.getElementById('e18in_' + c.d.id); txt = inp ? String(inp.value || '').toUpperCase().replace(/[^A-Z0-9 +\-.]/g, '').slice(0, 10) : ''; if (!txt) return; }
  recOf(c).boardMsg = { txt, lap: c.laps }; if (txt === 'IN') c.pitReq = RACE.slick(c, RACE.laps - c.laps) || c.tyre; if (txt === 'EZ' || txt === 'FUEL') c.mode = 'save'; if (txt === 'GO' || txt === 'PUSH') c.mode = 'push'; if (txt === 'OK') c.mode = 'normal';
  RACE.msg(`📋 Pit board for ${c.d.code}: ${txt}${E18_CODES[txt] ? ' (' + E18_CODES[txt] + ')' : ''}`, false); try { updateRaceUI(); } catch (e) { }
};
hxChain('onLap', race => { try { race.cars.forEach(c => { if (!recOf(c).boardMsg) return; if (recOf(c).board && recOf(c).board.lap >= recOf(c).boardMsg.lap) { const L = recOf(c).board.lines.slice(0, 3); L.push(recOf(c).boardMsg.txt); recOf(c).board.lines = L; } if (c.laps > recOf(c).boardMsg.lap + 1) recOf(c).boardMsg = null; }); } catch (e) { } });
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e18on('e18Board') || !RACE || e15RadioMode(RACE.G.year) !== 'board' || G.spectator) return r;
    const pb = document.getElementById('e16pb'); if (!pb) return r; let el = document.getElementById('e18pb'); if (!el) { el = document.createElement('div'); el.id = 'e18pb'; pb.appendChild(el); }
    if (document.activeElement && /^e18in_/.test(document.activeElement.id || '')) return r; // don't redraw while you type
    el.innerHTML = RACE.cars.filter(c => c.player && !c.out && !c.finished).map(c => `<div class="row small" style="margin-top:4px;gap:3px;background:rgba(0,0,0,.55);padding:3px 5px;border-radius:4px"><b>${esc(c.d.code)}</b>${['IN', 'EZ', 'GO', 'PUSH', 'OK'].map(k => `<button class="sm" data-a="e18board" data-d="${c.d.id}" data-v="${k}" title="${E18_CODES[k]}">${k}</button>`).join('')}<input id="e18in_${c.d.id}" maxlength="10" placeholder="your text" style="width:78px;font:12px var(--mono)"><button class="sm" data-a="e18board" data-d="${c.d.id}" data-v="custom">Show</button></div>`).join('');
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------------- rivals' likely plans ----------------
const E18_RPLAN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.started = true; let n = 0; const lim = Math.min(RACE.laps, 3); while (!RACE.done && RACE.leaderLap < lim && n++ < 60000) { RACE.step(0.25); RACE.events.length = 0; } return RACE.cars.filter(c => !c.player && !c.out).map(c => { const X = c.e11 || {}, p = X.cm ? X.cm : (X.plans && X.plans[0]); return [c.d.id, p ? p.stops : null, p ? (p.tyres || []).join('') : '', p ? (p.at || []).join('/') : '', c.tyre]; }); })()";
let E18_RW = null;
A.e18rivals = el => {
  if (E18_RW || !WK || WK.stage !== 'grid') return; const n = 6, W = e15Workers(2); if (!W.length) return noThreads();
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G); E18_RW = { n, done: 0, res: [], workers: W };
  let next = 0; const go = wk => { if (!E18_RW || next >= n) return; const k = next++; wk.ev(E18_RPLAN, { g, w, seed: e9HashU(base + ':rivalplans:' + G.round + ':' + k) }).then(r => { if (!E18_RW) return; E18_RW.res.push(r); E18_RW.done++; if (E18_RW.done >= n) { const S = {}; E18_RW.res.forEach(rows => rows.forEach(([id, st, ty, at, t0]) => { const s = S[id] || (S[id] = { id, k: {}, t0 }); const key = st == null ? '?' : `${st}|${ty}|${at}`; s.k[key] = (s.k[key] || 0) + 1; })); WK.e18riv = Object.values(S).map(s => { const top = Object.entries(s.k).sort((a, b) => b[1] - a[1])[0]; return [s.id, top[0], Math.round(top[1] / n * 100), s.t0]; }); E18_RW.workers.forEach(x => { try { x.terminate(); } catch (e) { } }); E18_RW = null; render(); } else go(wk); }).catch(() => { E18_RW.workers.forEach(x => { try { x.terminate(); } catch (e) { } }); E18_RW = null; toast('Rival plans failed'); render(); }); };
  W.forEach(go); render();
};
function e18RivalCard() {
  if (!e18on('e18Rivals') || !WK || WK.stage !== 'grid' || G.spectator) return '';
  if (E18_RW) return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">Reading the rival pit walls (${E18_RW.done}/${E18_RW.n})…</div></div>`;
  const O = WK.e18riv, grid = (WK.grid || []).map(g => g.d ? g.d.id : g.id), nm = id => (G.drivers[id] && G.drivers[id].code) || id;
  if (!O) return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">Run the opening laps a few times in background threads to read the plans each rival team is most likely to run.</div><button class="sm" data-a="e18rivals" style="margin-top:6px">Read the rival plans</button></div>`;
  const rows = O.slice().sort((a, b) => grid.indexOf(a[0]) - grid.indexOf(b[0])).slice(0, 12).map(([id, key, pct, t0]) => { const [st, ty, at] = key.split('|'); return `<div class="row small"><span class="sp">${esc(nm(id))} · starts on ${TYRES[t0] ? TYRES[t0].name.toLowerCase() + 's' : t0}</span><span>${st === '?' ? '—' : st === '0' ? 'no stop' : `${st} stop${st > 1 ? 's' : ''} (${ty ? ty.split('').map(x => TYRES[x] ? TYRES[x].name[0] : x).join('-') : ''}${at ? ', lap ' + at : ''})`} <span class="mut">${pct}%</span></span></div>`; }).join('');
  return `<div class="card"><h3>🕵️ Rivals' likely plans</h3><div class="small mut">From 6 runs of the opening laps: the plan each car's pit wall chose most often.</div>${rows}</div>`;
}
['e18rivals', 'e18save', 'e18cool', 'e18board'].forEach(k => E14_OK.add(k));
hqCar = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h !== 'string' || !G || !G.player || !e18on('e18Spec')) return h; const sp = e18TeamSpec(G, G.player); const rows = (G.e17aero ? G.e17aero.list : []).filter(s => !s.moving).sort((a, b) => b.rating - a.rating).slice(0, 6).map(s => `${esc(s.name)} (${esc(G.teams[s.team] ? G.teams[s.team].name : s.team)}): ${e18SpecOf(s)}`).join(' · ');
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero specialty</h3><div class="small mut">${sp ? `Your senior aerodynamicist specialises in ${E18_SPEC[sp]}: up to about 0.1s a lap there, a little slower elsewhere.` : 'No senior aerodynamicist.'} Rivals: ${rows}.</div></div></div>`); } catch (e) { return h; } }; })(hqCar);

// ----------------------------------------------------------------- [section: core50.js]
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
    { const sp = e18TeamSpec(G0, t.id), m = sp && E50_SPEC[sp]; if (m) { if (m.kL) o.kL *= m.kL; if (m.kD) o.kD *= m.kD; } }
    if (!E50_CARRAW) { const s = e50TeamCal(G0, t); if (s) { o.mu *= 1 + s; o.P *= 1 + s * 1.2; o.kL *= 1 + s * 0.8; } }
  } catch (e) { }
  return o;
}; })(e5CarOf);
function e50Cool(G0, c) { if (!e50() || !simC('e18Cool')) return 1; try { return E50_COOL[e18Cool(c)] || 1; } catch (e) { return 1; } }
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
    const TP = E12_TP, haveTP = teams.filter(t => TP[G0.year + '#' + t.id]).length >= teams.length * 0.6;
    let tgt;
    // 5.0.2: the 4.3 pace table is a correction on top of the rating gap (it was fitted to each season's points with the
    // ratings in place), so the target is the rating gap of the Classic engine (with the 4.7 field spread) times the table
    const cs = teams.map(t => trk.reduce((a, tr) => a + carScore(G0, t, tr), 0) / trk.length), mcs = cs.reduce((a, b) => a + b, 0) / cs.length;
    const kS = e14Era(E16_SPREAD, G0.year);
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
  const key = trackKey(G0, track) + ':' + (track.base || 90) + ':' + teams.map(t => { const k = e5CarOf(G0, t); return t.id + ':' + k.mu.toFixed(4) + ':' + k.P.toFixed(1) + ':' + k.kL.toFixed(3) + ':' + k.kD.toFixed(3); }).join(',');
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
    if (o && !o.quali && e50() && c && c.t && track && WK && WK.track === track) {
      const k = e50Cool(G0, c); if (k !== 1) {
        const key = trackKey(G0, track) + ':' + c.t.id + ':' + k; let d = E50_CL.get(key);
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
e15Cruise = (function (prev) { return function (race, c) {
  if (!e50()) return prev.apply(this, arguments);
  if (!simC('e15Margin') || !race.started || race.sc || race.vsc || c.out || c.finished || !race.e2 || !race.e2.std) return 0;
  const ord = raceOrd(race); if (ord[0] !== c || !ord[1]) return 0;
  const y = race.G.year, T = (y >= 2014 && y <= 2019 ? E50_K.save14 : y >= 2010 ? E50_K.save : y >= 2004 ? E50_K.save04 : simC('pitLoss') * (race.track.pit || 21) / 21 + E50_K.cruise + (y < 1960 ? 40 : 0)), gap = e2Gap(race, c, ord[1]), left = race.laps - c.laps;
  if (gap <= T || left > Math.max(12, race.laps * 0.45)) return 0;
  return Math.min(1.2, (gap - T) * 0.12);
}; })(e15Cruise);
var E50_DBG = null, E50_ATT = null;
const E50_K = { save: 6, save14: 8, save04: 20, cruise: 4, gain: 1, need: 3.5, cover: 0.8, repass: 12, sling: 1, pull: 60, drs: 0.45 };
// how much later than usual a driver can brake to pass: the most metres he finds, and that as a share of the braking zone.
// The fading drum brakes to 1957 leave the most; the figures are set in calibration (passes per race in each era)
const E50_LATE = [[1950, [18, 0.07]], [1958, [15, 0.07]], [1966, [13, 0.06]], [1970, [7, 0.06]], [1983, [8.5, 0.06]], [1989, [7, 0.06]], [2014, [3.8, 0.06]], [2020, [7, 0.06]]];
// DRS: a 10–15 km/h gain at the end of a straight (about 3.5%), less than the 3.2 wake model gave
e9DrsK = (function (prev) { return function (y) { const v = prev.apply(this, arguments); return e50() ? v * E50_K.drs : v; }; })(e9DrsK); // the few physical constants, set in calibration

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
  [2017, { n: 'Pirelli (wide tyres)', gap: 0.55, deg: 0.47, lin: 0.5, quad: 1.6, at: 0.85, steep: 28, grain: 0.55 }],
  [2022, { n: 'Pirelli (18-inch)', gap: 0.55, deg: 0.68, lin: 0.7, quad: 1.7, at: 0.85, steep: 28, grain: 0.65 }]];
function e50Sup(y) { let v = E50_SUP[0][1]; for (const [a, b] of E50_SUP) if (y >= a) v = b; return v; }
const E50_OLD_TYRE = w => 2.8 * w * w + Math.max(0, w - 0.8) * 30; // the Classic grip loss with wear
function e50Grip(S, w) { return S.lin * w + S.quad * w * w + Math.max(0, w - S.at) * S.steep; }
// the energy each circuit puts through the tyres, from the lap simulation (cornering load and braking), against the era average
const E50_EN = {};
function e50Energy(G0, track) {
  const key = trackKey(G0, track) + ':' + (track.base || 90); if (E50_EN[key] != null) return E50_EN[key];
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
      if (recOf(c).grain) lt += recOf(c).grain * 0.6;                               // graining
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
Race.prototype.wearRate = (function (prev) { return function (c) {
  let r = prev.apply(this, arguments);
  try {
    if (e50() && 'SMH'.includes(c.tyre)) {
      const S = e50Sup(this.G.year), old = simC('e14Stops') ? e14Era(E14_WEAR, this.G.year) : 1;
      r *= S.deg / old;                                            // the supplier's wear rate in place of the era table
      r *= Math.sqrt(e50EnergyRel(this.G, this.track));            // the circuit's energy, from the lap simulation
      if (recOf(c).grain) r *= 1 + 0.15 * recOf(c).grain;                          // a grained tread wears faster
    }
  } catch (e) { }
  return r;
}; })(Race.prototype.wearRate);
// graining: a cold, fresh tread tears; it cleans up after a few laps
hxChain('onLap', (race, c) => {
  try {
    if (!e50() || !'SMH'.includes(c.tyre) || race.sc || race.wet > 0.2) { if (recOf(c).grain) recOf(c).grain = Math.max(0, recOf(c).grain - 0.4); return; }
    const S = e50Sup(race.G.year), C = c.e5, win = E5_WIN[c.tyre] || 100, cold = C ? win - C.tsE : 0;
    if (c.age >= 1 && c.age <= 5 && cold > 15) { const was = recOf(c).grain || 0; recOf(c).grain = Math.min(1, was + S.grain * (cold - 15) / 20); if (!was && recOf(c).grain > 0.3 && (c.player || c.fav)) race.msg(`🧽 ${c.d.code}: the ${TYRES[c.tyre].name}s are graining — it should clean up in a few laps`, false); }
    else if (recOf(c).grain) recOf(c).grain = Math.max(0, recOf(c).grain - 0.3);
  } catch (e) { }
});
hxChain('onPit', (race, c) => { recOf(c).grain = 0; });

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
  let q = 1;
  for (; q <= E50_K.pull; q++) if (T.brk[(jn + q) % N] && T.sw[(jn + q) % N] > 0.3) break; // the next braking zone off a fast section
  if (q > E50_K.pull) return nd;
  let ahd = -1; for (let k = q; k < q + 20; k++) if (T.cor[(jn + k) % N] > 0.6) { ahd = k; break; } if (ahd < 0) return nd;
  const key = (jn + q) % N; if (C.e50z === key && C.e50zl === c.laps) return nd; // one decision per braking zone
  const ds = race.L / N, Ls = q * ds; let Lsw = 0; for (let k = 0; k < q; k++) Lsw += T.sw[(jn + k) % N] * ds; // the fast part of the straight, where the tow works
  let Lb = 0; for (let k = q; k < q + 30 && T.brk[(jn + k) % N]; k++) Lb += ds; // the braking zone: longer with less grip and downforce
  // speed on the straight once out of the wake: the tow carries on for a moment (slingshot), DRS if open, power
  const y = race.G.year, gapT = Math.max(0, (a.dist - c.dist) / Math.max(1, v));
  const tow = e9SlipK(y) * Math.exp(-gapT / 0.6) * 0.15, drs = c.drsOn && e9DrsK(y) && e2InZone(race, e2Frac(race, c)) ? e9DrsK(y) * 0.25 : 0;
  const pace = pace0, vA = race.L / Math.max(30, a.curLT);
  // 5.0.1: speed on the straight from each car's own speed trace (power and drag), not the lap average; and when the
  // defender has DRS from the car ahead of him too, the attacker's DRS gain mostly cancels (the DRS train)
  const relS = e50StraightRel(race, c, a, jn, q), drsA = a.drsOn && e9DrsK(y) && e2InZone(race, e2Frac(race, a)) ? e9DrsK(y) * 0.25 : 0;
  const gainM = (tow + Math.max(0, drs - drsA)) * E50_K.gain * Lsw + relS * Lsw + pace * (Ls - Lsw) - e52OffPen(race, Ls); // metres made up by the braking zone (5.2: less off a drying line)
  const gapM = fg, craft = (e51Att(c.d) - e51Def(a.d)) / 20; // 5.1: attack against defence
  const agg = simC('e11Char') ? e11Char(c.d).agg : 0.5, fresh = (a.wear || 0) - (c.wear || 0);
  // braking later: a bolder and better driver than the man he attacks finds more, and so do fresher tyres
  const [lateM, lateS] = e14Era(E50_LATE, y), late = Math.min(lateM, Lb * lateS) * (0.6 + 0.8 * agg) * (1 + craft * 0.5) + fresh * 6;
  C.e50z = key; C.e50zl = c.laps;
  if (E50_DBG) E50_DBG.push([+(gainM + late - gapM - E50_K.need).toFixed(1), +gainM.toFixed(1), +late.toFixed(1), +gapM.toFixed(1), Math.round(Ls), Math.round(Lb)]);
  if (gainM + late < gapM + E50_K.need) return nd;
  // pull out to the inside of the corner after the braking zone
  let s = T.dir ? T.dir[(jn + ahd) % N] : 1; if (Math.abs(Aa.y + s * 3) > 5.5) s = -s;
  if (E50_DBG) (E50_ATT = E50_ATT || []).push({ c, a, t: race.t, dy0: dy });
  C.side = s; C.vs = a; C.tgt = clamp(Aa.y + s * 3, -5.5, 5.5); C.tu = race.t + 6; C.bat = { id: a.d.id, t0: race.t, res: 0 }; C.sling = race.t + Math.min(8, Ls / vA + E50_K.sling);
  // 5.0.1: the defender covers the inside more often when the run is marginal; a big run can't be covered
  const margin = gainM + late - gapM - E50_K.need, pCov = clamp(E50_K.cover - margin / 12, 0.1, 0.9);
  if ((Aa.cov || -99) < race.t - 8 && Math.random() < pCov * (e51Def(a.d) / 85) * (a.e2 && a.e2.hard ? 1.5 : 1) * e11Def(a.d)) { Aa.tgt = clamp(Aa.y + s * 2.5, -5.5, 5.5); Aa.tu = race.t + 2.5; Aa.cov = race.t; } // the defender covers (once)
  return nd;
}; }

// ---------------- the car page: parts ----------------
function e50PartsCard() {
  if (!e50() || !G || !G.player) return '';
  const t = G.teams[G.player]; let car, era; try { car = e5CarOf(G, t); era = e5EraCar(G.year); } catch (e) { return ''; }
  const S = e50Sup(G.year), pct = (a, b) => { const d = (a / b - 1) * 100; return (d >= 0 ? '+' : '') + d.toFixed(1) + '%'; };
  const rows = [['Downforce', car.kL, era.kL], ['Drag', car.kD, era.kD], ['Mechanical grip', car.mu, era.mu], ['Power', car.P, era.P], ['Braking', car.b, era.b], ['Mass', car.m, era.m]].filter(r => r[2] > 0);
  return `<div class="card"><h3>🔩 Car parts</h3><div class="small mut">Against the ${G.year} reference car. Upgrades move these; the lap simulation turns them into lap time at each circuit.</div>${rows.map(r => `<div class="row small"><span class="sp">${r[0]}</span><b>${pct(r[1], r[2])}</b></div>`).join('')}<div class="small mut" style="margin-top:6px">Tyres: ${esc(S.n)}.</div></div>`;
}
// more cards at the end of the HQ's car page
function hqCarCards(cards) {
  hqCar = (function (prev) { return function () {
    const h = prev.apply(this, arguments);
    try { const k = typeof h === 'string' && cards(); if (k) return h.replace(/<\/div>\s*$/, k + '</div>'); } catch (e) { }
    return h;
  }; })(hqCar);
}
hqCarCards(() => e50PartsCard());
// a guard on the racing: the same two cars can't swap places more than four times in 30 seconds (it stops a rare
// side-by-side ping-pong); both drivers settle in line for a moment
e9SetPass = (function (prev) { return function (race, c, a) {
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
e9WakeK = (function (prev) { return function (y) { const v = prev.apply(this, arguments); if (!e50()) return v; if (y >= 2014 && y <= 2016) return 0.36; if (y >= 1970 && y <= 1977) return 0.23; if (y >= 1983 && y <= 1988) return 0.24; if (y >= 2001 && y <= 2004) return 0.36; if (y >= 2005 && y <= 2008) return 0.45; if (y >= 2017 && y <= 2021) return 0.45; if (y === 2022) return 0.3; if (y < 2023 || y > 2025) return v; return y === 2023 ? 0.34 : y === 2024 ? 0.37 : 0.39; }; })(e9WakeK);
// damaged cars: the team pits for repairs only when the time the damage costs over the laps left is more than the
// stop would cost. If a tyre stop is due anyway, only the repair time counts. With 1970s stops (about 45 s and no
// planned stops) most drivers carried light damage to the flag; today the wing is changed at the next tyre stop.
function e50DmgPit(race, c, n) {
  if (!e50()) return true;
  try {
    const left = race.laps - n, perLap = (c.dmg || 0) * 3 * e51DmgK(race.G.year), repair = 6 + (c.dmg || 0) * 20;
    const due = c.wear + race.wearRate(c) * left > (c.planStop || 0.7);
    const loss = due ? 0 : simC('pitLoss') * (race.track.pit || 21) / 21 * (race.sc ? 0.55 : race.vsc ? 0.65 : 1) + 2.6 + (e3EraSvc(race.G.year, race) || 0);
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
  if (!WK || WK.track !== track || !c || !c.d) return 0;
  const F = WK.e50f || (WK.e50f = {}); if (F[c.d.id] != null) return F[c.d.id];
  const r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':form:' + G0.year + ':' + G0.round + ':' + c.d.id)), u = Math.max(1e-9, r()), v = r();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return F[c.d.id] = z * e14Era(E50_FORM, G0.year) * (track.base || 90);
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e50() && G0) lt += e50Form(G0, c, track); } catch (e) { } return lt; }; })(lapTimeFor);

// 5.0.2: a late stop for fresh tyres to chase the fastest-lap point only pays if the gap behind covers the whole stop,
// service included (in the 1950s, with refuelling and wheels changed by hand, it never did)
function e50FlStop(race, c, gB, pl) { if (!e50()) return true; const y = race.G.year; return gB > pl + (e3EraSvc(y, race) || 0) + (y < 1960 ? 40 : 0) + 1; }

// ----------------------------------------------------------------- [section: core51.js]
// ===================== RACE ENGINE 5.1 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.1". The three core models need the 5.0 core switch on.
// Core models
//  · Driver model: one-lap pace and race pace are separate skills, and so are attack and defence; composure decides
//    how often a driver makes a mistake under pressure. Young drivers lean to one-lap speed, older ones to race pace.
//  · Reliability by part: engine, gearbox, hydraulics, electrics and brakes, each wearing with distance and heat. Engines
//    and gearboxes follow each era's allocation, with grid penalties when a team needs more.
//  · Fuel and energy: each era's fuel limit (the turbo limits of 1984–88, 100 kg from 2014, 110 kg from 2019) and teams
//    starting light, so lift and coast comes from the real fuel left. Running dry retires the car.
// Game engine
//  · Top-ten start tyre rule (2010–21) · Penalty guidelines · Save export and import · Brake cooling · Engineer careers
//  · Tyre history graphic · Specialist hiring · Media by era · Reading rival pit boards · Counter-strategy alerts

Object.assign(SIM_DEF, { e51Drv: true, e51Part: true, e51Fuel: true, e51Top10: true, e51Guide: true, e51File: true, e51Brk: true, e51Eng: true, e51TyreG: true, e51Hire: true, e51Media: true, e51Read: true, e51Alert: true });
SIM_UI.push(['Race engine 5.1', [
  ['e51Drv', 'Driver model (core)', 'bool'], ['e51Part', 'Reliability by part (core)', 'bool'], ['e51Fuel', 'Fuel and energy (core)', 'bool'],
  ['e51Top10', 'Top-ten start tyre rule', 'bool'], ['e51Guide', 'Penalty guidelines', 'bool'], ['e51File', 'Save export and import', 'bool'],
  ['e51Brk', 'Brake cooling', 'bool'], ['e51Eng', 'Engineer careers', 'bool'], ['e51TyreG', 'Tyre history graphic', 'bool'],
  ['e51Hire', 'Specialist hiring', 'bool'], ['e51Media', 'Media by era', 'bool'], ['e51Read', 'Reading rival pit boards', 'bool'], ['e51Alert', 'Counter-strategy alerts', 'bool']]]);
const e51on = simOn;
const e51core = k => e51on(k) && e50();
const e51R = key => e9Mulberry(e9HashU('e51:' + key))();

// ================= DRIVER MODEL =================
// skills on the same 0–100 scale as the ratings: q (one lap), r (race pace), att, def, comp (composure). Seeded per
// driver, so they stay the same from season to season; the season-end development of the ratings still moves them.
function e51Skills(d) {
  if (!d) return null; const ag = d.age || 27;
  const oq = (e51R(d.id + ':q') - 0.5) * 3 + clamp((27 - ag) * 0.15, -1.2, 1.2); // young: one lap; older: race pace
  const oa = (e51R(d.id + ':a') - 0.5) * 8, craft = d.craft || 80, cons = d.cons || 80;
  return { q: d.pace + oq, r: d.pace - oq * 0.6, att: craft + oa, def: craft - oa, comp: clamp(cons + (e51R(d.id + ':c') - 0.5) * 24, 40, 99) };
}
const e51Att = d => { const s = e51core('e51Drv') && e51Skills(d); return s ? s.att : (d.craft || 80); };
const e51Def = d => { const s = e51core('e51Drv') && e51Skills(d); return s ? s.def : (d.craft || 80); };
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && c && c.d && track && e51core('e51Drv')) { const s = e51Skills(c.d); lt += (c.d.pace - (o.quali ? s.q : s.r)) * 0.0006 * (track.base || 90); } } catch (e) { }
  return lt;
}; })(lapTimeFor);
// mistakes under pressure: in a close fight near the front or late in the race
hxChain('onLap', race => {
  if (!e51core('e51Drv') || !race.started || race.sc || race.vsc || race.red || !race.e2 || !race.e2.std) return;
  const ord = raceOrd(race), left = race.laps - race.leaderLap;
  ord.forEach((c, i) => {
    if (c.pitT > 0 || recOf(c).mood) return;
    const a = ord[i - 1], b = ord[i + 1], gA = a ? e2Gap(race, a, c) : 99, gB = b ? e2Gap(race, c, b) : 99;
    if (Math.min(gA, gB) > 1.0 || !(i < 6 || left <= 10)) return;
    const s = e51Skills(c.d), p = E51_K.err * Math.pow((100 - s.comp) / 30, 2) * (left <= 3 ? 1.6 : 1) * (race.e52gust || 1);
    if (Math.random() < p) { recOf(c).mood = 0.8 + Math.random() * 1.7; recOf(c).mistakes = (recOf(c).mistakes || 0) + 1; if (c.player || c.fav || i < 3) race.msg(`⚠️ ${c.d.code} makes a mistake under pressure — runs wide (−${recOf(c).mood.toFixed(1)}s)`, c.player || i < 3); }
  });
});
hxVal('lapDelta', 0, (v, race, c) => { if (recOf(c).mood) { v += recOf(c).mood; recOf(c).mood = 0; } return v; });
const E51_K = { err: 0.003 };

// ================= RELIABILITY BY PART =================
// share of mechanical failures by part, and how each part's hazard grows with its wear
const E51_PART = { eng: { n: 'Engine', s: 0.38 }, gb: { n: 'Gearbox', s: 0.24 }, hyd: { n: 'Hydraulics', s: 0.16 }, ele: { n: 'Electrical', s: 0.14 }, brk: { n: 'Brakes', s: 0.08 } };
// races a unit is meant to last: engines (2014 on: the game's power-unit allocation) and gearboxes
function e51Life(G0, k) {
  const y = G0.year, n = Math.max(1, (G0.cal || []).length);
  if (k === 'eng') return y < 2004 ? 1 : y === 2004 ? 1 : y < 2009 ? 2 : y < 2014 ? n / 8 : (puRules(G0) ? puRules(G0).life : n / 4);
  if (k === 'gb') return y < 2008 ? 1 : y < 2015 ? 4 : y < 2022 ? 6 : n / 4;
  return 1;
}
function e51PU(G0, did) { const S = G0.e51pu && G0.e51pu.y === G0.year ? G0.e51pu : (G0.e51pu = { y: G0.year, d: {} }); return S.d[did] || (S.d[did] = { eng: { u: 1, w: 0 }, gb: { u: 1, w: 0 } }); }
function e51EngWear(G0, did) { if (G0.year >= 2014 && G0.xp && G0.xp.pu && puRules(G0)) { try { return puState(G0, did).wear || 0; } catch (e) { } } return e51PU(G0, did).eng.w; }
// hazard factor of each part (1 = average): engines and gearboxes by unit wear, hydraulics and electrics by race distance
// and heat (electrics also in the wet), brakes by the circuit's braking and the ducts fitted
function e51Haz(race, c) {
  const G0 = race.G, pu = e51PU(G0, c.d.id), fr = clamp(c.laps / Math.max(1, race.laps), 0, 1), air = race.e3 ? race.e3.air : 22, heat = clamp((air - 22) / 15, -0.4, 1);
  const wf = w => 0.55 + 0.9 * Math.pow(clamp(w, 0, 1.6), 2);
  return { eng: wf(e51EngWear(G0, c.d.id) + fr / Math.max(1, e51Life(G0, 'eng'))) * (1 + 0.3 * heat), gb: wf(pu.gb.w + fr / Math.max(1, e51Life(G0, 'gb'))),
    hyd: (0.6 + 0.8 * fr) * (1 + 0.25 * heat), ele: (0.6 + 0.8 * fr) * (1 + 0.2 * heat) * (race.wet > 0.2 ? 1.6 : 1), brk: e51BrkHaz(race, c) };
}
hxVal('relMul', 1, (m, race, c) => {
  if (!e51core('e51Part')) return m;
  try { const H = e51Haz(race, c); let s = 0; for (const k in E51_PART) s += E51_PART[k].s * H[k]; recOf(c).parts = H; return m * s; } catch (e) { return m; }
});
// a mechanical retirement names the part, picked by its share of the hazard
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  try {
    if (e51core('e51Part') && c && recOf(c).parts && /^(Engine|Gearbox|Hydraulics|Electrical|Brakes|Mechanical|Transmission|Oil|Water|Fuel pressure|Suspension|Turbo|Clutch|Overheating)/i.test(String(why || ''))) {
      const H = recOf(c).parts; let tot = 0; for (const k in E51_PART) tot += E51_PART[k].s * H[k]; let v = Math.random() * tot, pk = 'eng';
      for (const k in E51_PART) { v -= E51_PART[k].s * H[k]; if (v <= 0) { pk = k; break; } }
      why = E51_PART[pk].n; recOf(c).partFail = pk; if (pk === 'eng' || pk === 'gb') { const pu = e51PU(this.G, c.d.id); if (pk === 'gb' || this.G.year < 2014) pu[pk].w = Math.max(pu[pk].w, 1.2); }
    }
  } catch (e) { }
  return prev.call(this, c, why, flag);
}; })(Race.prototype.retire);
// after each race: unit wear; before each race: computer teams fit new units when theirs are used up (grid penalty
// once over the allocation); the Car page lets you do the same for your cars
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (e51core('e51Part') && race && !race.sprint && race.cars) race.cars.forEach(c => { if (!c.d || c.laps < 1) return; const pu = e51PU(G0, c.d.id), f = clamp(c.laps / Math.max(1, race.laps), 0, 1.2) * (race.e3 && race.e3.air > 30 ? 1.08 : 1);
      if (G0.year < 2014) pu.eng.w += f / Math.max(1, e51Life(G0, 'eng')); pu.gb.w += f / Math.max(1, e51Life(G0, 'gb')); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
const E51_ALLOC = y => y < 2009 ? null : y < 2014 ? 8 : null; // engines per season 2009–13 (from 2014 the game's PU allocation applies)
function e51Fit(G0, e, k, why) {
  const pu = e51PU(G0, e.d.id), u = pu[k], early = u.w < 0.98; u.u++; u.w = 0; const y = G0.year;
  // a unit that has done its races is replaced freely; changing one early (or going over the season's allocation) costs places
  let pen = 0; if (k === 'gb' && y >= 2008 && early) pen = 5; if (k === 'eng' && y >= 2004 && y < 2009 && early) pen = 10; if (k === 'eng' && E51_ALLOC(y) && u.u > E51_ALLOC(y)) pen = 10;
  if (pen) applyGridPenalty(e, pen, why || `new ${E51_PART[k].n.toLowerCase()}`);
  return pen;
}
function e51PreRace() {
  if (!e51core('e51Part') || !G || !WK || !WK.grid || WK.e51done || WK.sprint) return; WK.e51done = true;
  WK.grid.slice().forEach(e => { if (!e.d) return; const pu = e51PU(G, e.d.id), mine = e.t && e.t.id === G.player;
    ['gb', 'eng'].forEach(k => { if (k === 'eng' && G.year >= 2014) return; const life = e51Life(G, k); if (life <= 1) { pu[k].w = 0; return; } // a new unit every race
      if (!mine && pu[k].w >= 0.98) e51Fit(G, e, k, `${E51_PART[k].n.toLowerCase()} change`); }); });
}
{ const _st = A.startrace; A.startrace = function () { try { if (WK && WK.stage === 'grid') e51PreRace(); } catch (e) { } return _st.apply(this, arguments); }; }
A.e51fit = el => { const e = (WK && WK.grid || []).find(x => x.d.id === el.dataset.d) || { d: G.drivers[el.dataset.d], t: G.teams[G.player] }; const pen = e51Fit(G, e, el.dataset.v, 'new ' + E51_PART[el.dataset.v].n.toLowerCase()); toast(pen ? `New ${E51_PART[el.dataset.v].n.toLowerCase()} fitted: ${pen}-place grid penalty` : 'New unit fitted'); autosave(); render(); };
function e51PartCard() {
  if (!e51core('e51Part') || !G || !G.player) return '';
  const ds = myDriversOf(G); if (!ds.length) return '';
  const row = (d, k) => { const pu = e51PU(G, d.id), life = e51Life(G, k), w = k === 'eng' ? e51EngWear(G, d.id) : pu[k].w; if (life <= 1) return `<span class="mut">${E51_PART[k].n}: new every race</span>`; return `${E51_PART[k].n} ${Math.round(w * 100)}% used (unit ${pu[k].u}${k === 'eng' && E51_ALLOC(G.year) ? ' of ' + E51_ALLOC(G.year) : ''}) ${k === 'eng' && G.year >= 2014 ? '' : `<button class="sm" data-a="e51fit" data-d="${d.id}" data-v="${k}">Fit new</button>`}`; };
  return `<div class="card"><h3>⚙️ Parts</h3><div class="small mut">Worn engines and gearboxes fail more often. Hydraulics and electrics are rebuilt every race; heat and rain wear them. ${G.year >= 2014 ? 'Engines follow the power-unit allocation.' : ''}</div>${ds.map(d => `<div class="small" style="margin-top:4px"><b>${esc(d.name)}</b><br>${row(d, 'eng')}<br>${row(d, 'gb')}</div>`).join('')}</div>`;
}

// ================= FUEL AND ENERGY =================
// how much lighter than the full race distance cars start: the fuel limit of the era (turbo limits 1984–88; 100 kg from
// 2014; 110 kg from 2019) plus, from 2014, starting a little light on purpose
const E51_SHORT = y => y >= 1984 && y <= 1984 ? 0.02 : y >= 1985 && y <= 1987 ? 0.04 : y === 1988 ? 0.05 : y >= 2014 && y <= 2018 ? 0.025 : y >= 2019 && y <= 2025 ? 0.015 : 0;
hxChain('raceInit', race => {
  try {
    if (!e51core('e51Fuel') || race.refuel || race.sprint || race.short || !race.e2 || !race.e2.std) return;
    const s = E51_SHORT(race.G.year); if (!s) return;
    race.cars.forEach(c => { const X = e9C(c); if (!X.kgLap) return; X.fuel = X.kgLap * race.laps * (1 - s * (0.7 + 0.6 * e51R(c.d.id + ':fuel:' + race.G.round))); X.e51f = 1; });
    race.e51fuel = s;
  } catch (e) { }
});
// the fuel margin the driver works to (laps of fuel left over at the flag) comes from the kilograms in the tank
hxChain('onLap', (race, c) => {
  try {
    if (!race.e51fuel || !c.e2 || c.out || c.finished) return; const X = e9C(c); if (!X.e51f) return;
    const left = race.laps - c.laps; c.e2.fuel = X.fuel / X.kgLap - left;
    if (X.fuel <= 0 && left > 0) race.retire(c, 'Out of fuel', null);
  } catch (e) { }
});

// ================= TOP-TEN START TYRE RULE =================
// 2010–13: the top ten start on the tyres they set their Q3 time on; 2014–21: their Q2 time
{ const prev = XPH.qualiSetPenalty; if (typeof prev === 'function') XPH.qualiSetPenalty = (e, wet) => {
  const r = prev(e, wet);
  try { const y = G.year, st = typeof E18_QST === 'string' ? (E18_QST.match(/^Q([123])/) || [])[1] : null; if (e51on('e51Top10') && y >= 2010 && y <= 2021 && st && wet <= 0.25 && WK) {
    const want = y <= 2013 ? '3' : '2'; if (st === want) { const P = e14Pair(WK.track, y); const q2 = (WK.e51q2c && WK.e51q2c[e.d.id]) || e51Q2Pick(e, P); (WK.e51q2 = WK.e51q2 || {})[e.d.id] = { t: q2, w: 0.08 + r / 3 }; } } } catch (er) { }
  return r;
}; }
function e51Q2Pick(e, P) { const hard = P ? P[P.length - 1] : 'M', soft = P ? P[0] : 'S'; if (!G || !e.t) return soft; if (e.t.id === G.player) return soft;
  try { const S = e5Scores(G, WK.track), rk = Object.values(S).filter(x => x && x.model > S[e.t.id].model).length; return rk < 2 && hard !== soft ? hard : soft; } catch (er) { return soft; } } // the two fastest teams try the harder tyre
A.e51q2 = el => { WK.e51q2c = WK.e51q2c || {}; WK.e51q2c[el.dataset.d] = el.dataset.v; render(); };
hxChain('raceInit', race => {
  try {
    const y = race.G.year; if (!e51on('e51Top10') || y < 2010 || y > 2021 || race.sprint || race.wet >= 0.2 || !WK || !WK.e51q2) return;
    race.cars.forEach(c => { const q = WK.e51q2[c.d.id]; if (c.grid > 10 || !q || !'SMH'.includes(q.t)) return; c.tyre = q.t; c.wear = Math.max(c.wear || 0, q.w); recOf(c).startTyre10 = 1; });
    race.msg(`🛞 Top ten start on the tyres of their ${y <= 2013 ? 'Q3' : 'Q2'} times`, false);
  } catch (e) { }
});

// ================= PENALTY GUIDELINES =================
// the standard penalty the stewards start from, by offence and era (then your evidence and the 4.9 precedent can move it).
// p3Stewards asks for it once a penalty is decided, so a fixed penalty is only the fallback; a stop-and-go (v.kind) is not a time penalty
const E51_GUIDE = [
  [/COLLISION/i, 'Causing a collision', [0, 10, 5]], [/TRACK LIMITS|LEAVING THE TRACK/i, 'Leaving the track and gaining an advantage', [0, 5, 5]],
  [/UNSAFE RELEASE/i, 'Unsafe release', [0, 10, 5]], [/SPEEDING/i, 'Pit lane speeding', [0, 10, 5]], [/BLUE FLAG/i, 'Ignoring blue flags', [0, 10, 5]],
  [/PIT EXIT/i, 'Crossing the pit exit line', [0, 5, 5]], [/FALSE START/i, 'False start', [10, 10, 10]], [/YELLOW/i, 'Not slowing for yellow flags', [0, 10, 10]], [/PRESSURE/i, 'Tyre pressure below the minimum', [0, 0, 10]]];
const e51Era = y => y < 1994 ? 0 : y < 2014 ? 1 : 2;
function e51Guide(S, v, sec) {
  if (!e51on('e51Guide') || !v || v.kind) return sec;
  const g = E51_GUIDE.find(x => x[0].test(v.why || '')); if (!g) return sec;
  let base = g[2][e51Era(S.G.year)]; if (/COLLISION/i.test(v.why) && base === 5 && v.other && (v.other.dmg || 0) > 0.3) base = 10;
  return Math.random() < 0.75 ? base : sec; // the stewards keep some discretion
}
function e51GuideCard() {
  if (!e51on('e51Guide') || !G) return ''; const i = e51Era(G.year);
  return `<div class="card"><h3>⚖️ Penalty guidelines (${G.year})</h3><div class="small mut">Where the stewards start; earlier decisions this season can move them.</div>${E51_GUIDE.map(g => `<div class="row small"><span class="sp">${g[1]}</span><b>${g[2][i] ? g[2][i] + ' s' : 'usually none'}</b></div>`).join('')}</div>`;
}

// ================= SAVE EXPORT AND IMPORT =================
// one file with the save and everything the game keeps beside it (saved highlights, season history, archives)
A.e51export = () => {
  try {
    const extra = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^pitwall_(hist|full|bc)/.test(k)) extra[k] = localStorage.getItem(k); }
    const blob = new Blob([JSON.stringify({ app: 'chequered-decades', v: '5.1', at: new Date().toISOString(), save: JSON.parse(exportCodeRaw()), extra })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `chequered-decades-${G.year}-r${(G.round || 0) + 1}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Save file downloaded');
  } catch (e) { toast('Could not export the save'); }
};
function exportCodeRaw() { G.trackLib = Object.assign({}, LIB, { defaults: linkedDefaults() }); return JSON.stringify(G); }
A.e51import = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => e51Load(String(rd.result)); rd.readAsText(f); }; inp.click(); };
function e51Load(txt) {
  try { const o = JSON.parse(txt); const s = o && o.save ? o.save : o; if (!s || !s.teams || !s.drivers) throw new Error('not a save');
    if (o.extra) Object.entries(o.extra).forEach(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) { } });
    G = s; fixSave(G); VIEW = 'hq'; TAB = 'home'; autosave(); render(); toast('Save loaded'); return true;
  } catch (e) { toast('That file is not a Chequered Decades save'); return false; }
}
function e51FileCard() { if (!e51on('e51File') || !G) return ''; return `<div class="card"><h3>💾 Save file</h3><div class="small mut">Download the whole save (with saved highlights and season history) as one file, and load it on any device.</div><div class="row" style="margin-top:6px;gap:6px"><button class="sm" data-a="e51export">Download save file</button><button class="sm" data-a="e51import">Load save file</button></div></div>`; }

// ================= BRAKE COOLING =================
const E51_BRK = { small: { n: 'Small ducts', kD: 0.99 }, std: { n: 'Standard', kD: 1 }, large: { n: 'Large ducts', kD: 1.015 } };
const E51_BS = {};
function e51BrkSev(G0, track) { // braking energy per km against the season's average circuit
  const key = trackKey(G0, track); if (E51_BS[key] != null) return E51_BS[key];
  const one = t => { try { const T = e5Track(t), r = e5Lap(T, e5EraCar(G0.year)); let br = 0; for (let j = 0; j < T.N; j++) { const d = r.v[j] * r.v[j] - r.v[(j + 1) % T.N] * r.v[(j + 1) % T.N]; if (d > 0) br += d; } return br / T.L; } catch (e) { return 1; } };
  const cal = (G0.cal || []).map(id => TRACK_BY_ID[id]).filter(Boolean), mk = 'm:' + G0.year; if (E51_BS[mk] == null) E51_BS[mk] = cal.length ? cal.reduce((a, t) => a + one(t), 0) / cal.length : one(track);
  return E51_BS[key] = clamp(one(track) / E51_BS[mk], 0.5, 1.8);
}
function e51Brk(c) { if (!WK || !c || !c.d) return 'std'; const v = WK.e51brk && WK.e51brk[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; const s = e51BrkSev(G, WK.track); return s > 1.2 ? 'large' : s < 0.85 ? 'small' : 'std'; }
function e51BrkHaz(race, c) { if (!e51on('e51Brk')) return 1; const s = e51BrkSev(race.G, race.track), k = e51Brk(c); return k === 'small' ? 1 + Math.max(0, s - 0.9) * 6 : k === 'large' ? 0.6 + Math.max(0, s - 1) * 0.5 : 0.8 + Math.max(0, s - 1.1) * 2; }
const E51_BL = new Map();
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && !o.quali && e51on('e51Brk') && e50() && c && c.t && WK && WK.track === track) {
      const k = e51Brk(c); if (k !== 'std') { const key = trackKey(G0, track) + ':' + c.t.id + ':' + k; let d = E51_BL.get(key);
        if (d == null) { const T = e5Track(track), car = e5CarOf(G0, c.t), a = e5Lap(T, car).t; d = (e5Lap(T, Object.assign({}, car, { kD: car.kD * E51_BRK[k].kD })).t - a) * track.base / a; E51_BL.set(key, d); if (E51_BL.size > 2000) E51_BL.clear(); }
        lt += d; if (k === 'small') lt += Math.max(0, e51BrkSev(G0, track) - 1.05) * 0.25; } // hot, glazing brakes on a heavy-braking circuit
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
A.e51brk = el => { WK.e51brk = WK.e51brk || {}; WK.e51brk[el.dataset.d] = el.dataset.v; render(); };
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e51on('e51Brk') || !WK || !e.t || e.t.id !== G.player) return h; const v = e51Brk(e), s = e51BrkSev(G, WK.track);
  return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Brakes (${s > 1.2 ? 'heavy' : s < 0.85 ? 'light' : 'medium'} braking):</span>${Object.entries(E51_BRK).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e51brk" data-d="${e.d.id}" data-v="${k}">${x.n}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);

// ================= ENGINEER CAREERS =================
function e51EngC(E, d) { if (E.r == null) { E.r = Math.round(62 + e51R(d.id + ':engr:' + E.name) * 20); E.xp = E.xp || 0; } return E; }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e51on('e51Eng') || !race || race.sprint || !G0.player) return out;
    myDriversOf(G0).forEach(d => { const E = e51EngC(e6Eng(G0, d), d); E.xp++;
      if (E.xp % 15 === 0 && E.r < 92) { E.r++; }
      if (E.xp >= 30 && E.r >= 76 && !E.ask && !E.pro) { E.ask = G0.round; news(G0, `🎧 ${E.name}, ${d.name}'s race engineer, asks for a promotion to Head of Strategy.`); } });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e51pro = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); ensureXP(G);
  if (G.xp && G.xp.staff) { const old = G.xp.staff.strat; G.xp.staff.strat = { role: 'strat', name: E.name, rating: Math.min(95, E.r + 3), salary: +(Math.pow((E.r + 3) / 60, 3) * 1.2).toFixed(1) }; news(G, `📋 ${E.name} is your new Head of Strategy${old ? ` (replacing ${old.name})` : ''}.`); }
  const r = e51R(d.id + ':neweng:' + G.year + ':' + G.round); G.e6eng[d.id] = { name: `${E6_ENG_NAMES[Math.floor(r * E6_ENG_NAMES.length)]} ${E6_LAST[Math.floor(e51R(d.id + ':newl:' + G.round) * E6_LAST.length)]}`, style: ['calm', 'direct', 'technical'][Math.floor(r * 3)], yrs: 0, xp: 0, r: Math.round(60 + r * 15) };
  news(G, `🎧 ${G.e6eng[d.id].name} becomes ${d.name}'s race engineer.`); autosave(); render(); };
A.e51keep = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); E.ask = 0; E.no = (E.no || 0) + 1; E.xp = Math.max(0, E.xp - 10); if (E.no >= 2 || e51R(d.id + ':leave:' + G.round) < 0.35) { E.leaving = G.year; news(G, `🎧 ${E.name} will leave for a rival team at the end of the season.`); } else news(G, `🎧 ${E.name} stays on as race engineer — for now.`); autosave(); render(); };
endSeason = (function (prev) { return function (G0) { try { if (G0 && G0.e6eng) Object.entries(G0.e6eng).forEach(([id, E]) => { if (E.leaving && E.leaving <= G0.year) delete G0.e6eng[id]; }); } catch (e) { } return prev.apply(this, arguments); }; })(endSeason);
function e51EngCard() {
  if (!e51on('e51Eng') || !G || !G.player) return '';
  const ds = myDriversOf(G); if (!ds.length) return '';
  return `<div class="card"><h3>🎧 Race engineers</h3>${ds.map(d => { const E = e51EngC(e6Eng(G, d), d); return `<div class="row small" style="margin-top:3px"><span class="sp">${esc(E.name)} (${esc(d.code)}) · rating ${E.r} · ${E.xp} races${E.leaving ? ' · <span class="warn">leaving</span>' : ''}</span>${E.ask ? `<button class="sm" data-a="e51pro" data-d="${d.id}">Promote</button><button class="sm" data-a="e51keep" data-d="${d.id}">Keep</button>` : ''}</div>`; }).join('')}<div class="small mut" style="margin-top:4px">Engineers improve with races. An experienced one asks to become Head of Strategy; turn him down and he may leave for a rival.</div></div>`;
}

// ================= TYRE HISTORY GRAPHIC =================
hxChain('raceInit', race => { race.cars.forEach(c => { recOf(c).start = [{ t: c.tyre, l: 0 }]; recOf(c).aggr = c.age || 0; }); });
hxChain('onLap', (race, c) => { try { const L = recOf(c).start || (recOf(c).start = [{ t: c.tyre, l: 0 }]); const last = L[L.length - 1]; if (last.t !== c.tyre || (c.age || 0) < recOf(c).aggr) L.push({ t: c.tyre, l: c.laps }); recOf(c).aggr = c.age || 0; } catch (e) { } });
let E51_TG = false;
A.e51tg = () => { E51_TG = !E51_TG; try { updateRaceUI(); } catch (e) { } };
function e51TyreGraphic() {
  if (!RACE) return ''; const ord = RACE.order().filter(c => !c.out).slice(0, 12), N = Math.max(1, RACE.laps), col = k => (TYRES[k] && TYRES[k].col) || '#8B949E';
  return `<div style="background:rgba(10,12,18,.88);border-radius:6px;padding:6px 8px;min-width:250px"><div class="small" style="margin-bottom:4px"><b>🛞 Tyre history</b> <span class="mut">stints so far · sets left (new/used)</span></div>${ord.map((c, i) => { const L = recOf(c).start || [], segs = L.map((s, j) => { const to = j + 1 < L.length ? L[j + 1].l : c.laps; return `<i title="${TYRES[s.t] ? TYRES[s.t].name : s.t}: laps ${s.l + 1}–${to}" style="display:inline-block;height:8px;width:${Math.max(2, (to - s.l) / N * 140)}px;background:${col(s.t)};margin-right:1px;border-radius:2px"></i>`; }).join('');
    const sl = WK && WK.sets ? ['S', 'M', 'H'].map(k => { const v = setsLeft(c.d.id, k); return v ? `<span style="color:${col(k)}">${v.fresh}/${v.used}</span>` : ''; }).join(' ') : '';
    return `<div class="row small" style="gap:6px;line-height:13px"><span style="width:18px">${i + 1}</span><span style="width:34px">${esc(c.d.code)}</span><span style="width:146px">${segs}</span><span class="mut">${sl}</span></div>`; }).join('')}</div>`;
}

// ================= MEDIA BY ERA =================
const E51_MEDIA = [[1950, { n: 'newspapers', p: '📰 The papers:', k: 0.6, back: 0.04 }], [1970, { n: 'magazines and television', p: '📺 TV:', k: 0.8, back: 0.06 }], [1995, { n: 'rolling news and the internet', p: '🌐 Online:', k: 1.0, back: 0.08 }], [2010, { n: 'social media', p: '💬 Trending:', k: 1.4, back: 0.15 }]];
const e51Media = y => e14Era(E51_MEDIA, y);
e18Media = (function (prev) { return function (G0, s, fans, mor) {
  if (!e51on('e51Media') || !G0) return prev.apply(this, arguments);
  const M = e51Media(G0.year); return prev.call(this, G0, String(s).replace(/^📰\s*/, M.p + ' '), Math.round((fans || 0) * M.k), mor);
}; })(e18Media);
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e51on('e51Media') && G0.e18media && race && !race.sprint) { const M = e51Media(G0.year); G0.e18media.fans += (50 - G0.e18media.fans) * M.back; } } catch (e) { } return out; }; })(applyRaceResult); // stories fade: fast on social media, slowly in print

// ================= SPECIALIST HIRING =================
const E51_RULES = [1961, 1966, 1983, 1989, 1994, 1998, 2009, 2014, 2017, 2022, 2026]; // big rule changes
const e51Demand = y => E51_RULES.includes(y) || E51_RULES.includes(y + 1) ? 1.5 : 1;
function e51Buyout(s) { return +(e17Buyout(s) * (e51on('e51Hire') && G ? e51Demand(G.year) : 1)).toFixed(2); }
A.e51hire = el => { const S = e17Aero(G), s = S.list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me) return; const extra = +(e51Buyout(s) - e17Buyout(s)).toFixed(2);
  if (me.money < e51Buyout(s)) return toast('Not enough money for the buyout'); me.money -= extra; A.e17hire(el); if (s.moving !== G.player) me.money += extra; else if (extra > 0) news(G, `🔎 Rule-change demand added ${fmtM(extra)} to the buyout.`); };
function e51Weak() { // which part of your car is furthest behind the field, and the specialty that fixes it
  try { const me = e5CarOf(G, G.teams[G.player]), all = Object.values(G.teams).map(t => e5CarOf(G, t)), avg = k => all.reduce((a, c) => a + c[k], 0) / all.length;
    const dl = me.kL / avg('kL') - 1, dd = avg('kD') / me.kD - 1; return dl < dd ? { k: 'downforce', spec: e51BrkSev(G, TRACK_BY_ID[G.cal[G.round] || G.cal[0]]) > 1 ? 'wings' : 'floor', d: dl } : { k: 'drag', spec: 'floor', d: dd }; } catch (e) { return null; }
}
function e51HireCard() {
  if (!e51on('e51Hire') || !G || !G.player) return '';
  const W = e51Weak(), S = e17Aero(G), dem = e51Demand(G.year); if (!S) return '';
  const pool = S.list.filter(s => s.team !== G.player && !s.moving).map(s => ({ s, sp: e18SpecOf(s) })).sort((a, b) => (W && b.sp === W.spec) - (W && a.sp === W.spec) || b.s.rating - a.s.rating).slice(0, 5);
  return `<div class="card"><h3>🔎 Specialist hiring</h3><div class="small mut">${W ? `Your car is weakest in ${W.k} (${(W.d * 100).toFixed(1)}% off the field): a ${W.spec} specialist helps most.` : ''}${dem > 1 ? ' Rule change: specialists are in demand, so buyouts cost 50% more.' : ''}</div>${pool.map(({ s, sp }) => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.name)} · ${sp || '—'} · ${s.rating} (${esc(G.teams[s.team] ? G.teams[s.team].name : 'free')})</span><button class="sm" data-a="e51hire" data-v="${s.id}">Hire ${fmtM(e51Buyout(s))}</button></div>`).join('')}</div>`;
}

// ================= READING RIVAL PIT BOARDS =================
// in the pit board era you can read the boards rival teams hang out for the cars around yours (not always clearly)
function e51RivalBoards() {
  if (!e51on('e51Read') || !RACE || e15RadioMode(RACE.G.year) !== 'board') return '';
  const ord = raceOrd(RACE), me = RACE.cars.filter(c => c.player && !c.out && !c.finished); if (!me.length) return '';
  const near = new Set(); me.forEach(c => { const i = ord.indexOf(c); [ord[i - 1], ord[i + 1]].forEach(x => { if (x && !x.player) near.add(x); }); });
  const cards = [...near].map(c => { const i = ord.indexOf(c), b = ord[i + 1], gB = b ? e2Gap(RACE, c, b) : null, clear = e51R(c.d.id + ':read:' + c.laps) < 0.75;
    const code = c.pitReq ? 'IN' : c.mode === 'save' ? 'EZ' : c.mode === 'push' ? 'GO' : 'OK';
    return `<div style="background:#0E1116;border:1px solid #28303D;padding:3px 6px;font:11px var(--mono);color:#E4E7EC">${esc(c.d.code)} board<br>${clear ? `P${i + 1}<br>${gB != null && gB < 99 ? '-' + gB.toFixed(1) : '—'}<br>${code}` : '<span class="mut">(can\'t read it)</span>'}</div>`; });
  return cards.length ? `<div class="small mut" style="margin-top:4px">Rival boards</div><div class="row" style="gap:6px">${cards.join('')}</div>` : '';
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE) return r;
    const pb = document.getElementById('e16pb'); if (pb) { let el = document.getElementById('e51rb'); const h = e51RivalBoards(); if (h) { if (!el) { el = document.createElement('div'); el.id = 'e51rb'; pb.appendChild(el); } el.innerHTML = h; } else if (el) el.remove(); }
    if (e51on('e51TyreG')) { const cv = document.getElementById('cv'); const host = cv && cv.parentNode; if (host) { if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      let b = document.getElementById('e51tgb'); if (!b) { b = document.createElement('button'); b.id = 'e51tgb'; b.className = 'sm'; b.dataset.a = 'e51tg'; b.textContent = '🛞 Tyres'; b.style.cssText = 'position:absolute;right:8px;top:8px;z-index:6'; host.appendChild(b); }
      let o = document.getElementById('e51tg'); if (E51_TG) { if (!o) { o = document.createElement('div'); o.id = 'e51tg'; o.style.cssText = 'position:absolute;right:8px;top:36px;z-index:6'; host.appendChild(o); } if (!RACE._e51tgT || RACE.t - RACE._e51tgT > 2) { o.innerHTML = e51TyreGraphic(); RACE._e51tgT = RACE.t; } } else if (o) o.remove(); } }
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// ================= COUNTER-STRATEGY ALERTS =================
// the engineer warns when a rival close to your car pits early (an undercut) or switches plan, and suggests a reply
hxChain('onPit', (race, c) => {
  try {
    if (!e51on('e51Alert') || c.player || !race.started || race.sc || race.vsc || race.G !== G) return;
    const ord = raceOrd(race);
    race.cars.filter(m => m.player && !m.out && !m.finished && m.pitT <= 0).forEach(m => {
      const gap = Math.abs(m.dist - c.dist) / Math.max(1, race.L / Math.max(30, m.curLT)); const left = race.laps - m.laps;
      if (gap > 3.5 || left < 6 || (m.age || 0) < 6) return; const ahead = ord.indexOf(c) < ord.indexOf(m);
      const msg = ahead ? `${c.d.code} ahead has pitted — he's going long on the next set. We can stay out and overcut, or box to keep the gap.` : `${c.d.code} behind has pitted — undercut threat. Box this lap to cover?`;
      if (race.e51al && race.e51al[m.d.id] && race.t - race.e51al[m.d.id] < 60) return; (race.e51al = race.e51al || {})[m.d.id] = race.t;
      radio(race, m, msg, [['Box to cover', 'box'], ['Stay out', 'e51stay']]);
    });
  } catch (e) { }
});
hxChain('onLap', race => { // a rival near your car switches to a different plan
  try {
    if (!e51on('e51Alert') || race.G !== G || !race.started) return;
    race.cars.forEach(c => { if (c.player || c.out || !c.e11) return; const k = c.e11.aiChoice || (c.e11.plans && c.e11.plans[0] && c.e11.plans[0].k); if (recOf(c).pressure && k && k !== recOf(c).pressure) {
      const m = race.cars.find(x => x.player && !x.out && !x.finished && Math.abs(x.dist - c.dist) < race.L * 0.06); if (m && (!race.e51al || !race.e51al['p' + m.d.id] || race.t - race.e51al['p' + m.d.id] > 120)) { (race.e51al = race.e51al || {})['p' + m.d.id] = race.t; radio(race, m, `${c.d.code} has switched strategy (${String(k)}). Do we react?`, [['Box earlier', 'box'], ['Stay on plan', 'e51stay']]); } }
      recOf(c).pressure = k; });
  } catch (e) { }
});
radioAction = (function (prev) { return function (race, id, act) { if (act === 'e51stay') { const r = race.radio.find(x => x.id === id); if (r) { r.actions = null; r.answer = act; } return; } return prev.apply(this, arguments); }; })(radioAction);

// ================= CARDS =================
hqCarCards(() => e51PartCard() + e51HireCard() + e51EngCard());
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') return h + e51GuideCard() + e51FileCard(); } catch (e) { } return h; }; })(hqHome);
wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try { const y = G.year; if (!e51on('e51Top10') || y < 2010 || y > 2021 || !WK || G.spectator || key !== 'Q' || qNext(key) < 1 || (y > 2013 && qNext(key) > 2)) return h; const P = e14Pair(WK.track, y) || ['S', 'M', 'H'];
    return `<div class="card"><h3>🛞 Top-ten start tyre</h3><div class="small mut">If you make the top ten, you start the race on the set you used for your best ${y <= 2013 ? 'Q3' : 'Q2'} lap.</div>${qMine().map(e => { const v = (WK.e51q2c && WK.e51q2c[e.d.id]) || P[0]; return `<div class="row small" style="margin-top:3px"><span class="sp">${esc(e.d.name)}</span>${[...new Set(P)].map(k => `<button class="sm ${v === k ? 'on' : ''}" data-a="e51q2" data-d="${e.d.id}" data-v="${k}">${TYRES[k].name}</button>`).join('')}</div>`; }).join('')}</div>` + h; } catch (er) { return h; }
}; })(wkQuali);
['e51hire', 'e51export', 'e51import', 'e51brk', 'e51q2', 'e51fit', 'e51pro', 'e51keep', 'e51tg'].forEach(k => E14_OK.add(k));

// 5.1: damage is mostly lost downforce, so a bent car costs less time in the low-downforce eras (the 1950s–70s) than today
const E51_DK = {};
function e51DmgK(y) { if (!e51core('e51Part')) return 1; if (E51_DK[y] != null) return E51_DK[y]; let k = 1; try { k = clamp(0.25 + 0.75 * e5EraCar(y).kL / e5EraCar(2024).kL, 0.3, 1); } catch (e) { } return E51_DK[y] = k; }

// ----------------------------------------------------------------- [section: core52.js]
// ===================== RACE ENGINE 5.2 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.2". The two core models need the 5.0 core switch on.
// Core models
//  · One AI strategist: one decision engine for every car on auto. Each lap it works out the fastest way to the flag
//    from here — how many more stops, when, on which compounds — from the tyre supplier's grip loss, each compound's
//    wear, the pit loss (cheaper under a Safety Car), the traffic the car would rejoin in and a rival's undercut, and
//    boxes when the best plan says now. The same engine gives your engineer's advice, the counter-strategy alerts and
//    the rivals' likely plans. Weather calls (slicks, inters, wets) and refuelling stops keep their own models.
//  · Weather and track: rain falls harder on part of the lap and the shower moves round the circuit with the wind; a
//    dry line forms as the track dries, so going off line to pass costs more; wind blows along or against each straight;
//    rubber builds more slowly on a very hot or cold track and the rain washes it away.
// Game engine
//  · Engine mileage management · Penalty tactics · Fuel targets on the radio · Brake temperatures · Staff contracts
//  · Composure coaching · Mistake replays · Press conferences · Decoy pit boards · Custom penalty tables

Object.assign(SIM_DEF, { e52Strat: true, e52Wx: true, e52Mile: true, e52PenT: true, e52Fuel: true, e52Brk: true, e52Staff: true, e52Coach: true, e52Rep: true, e52Press: true, e52Decoy: true, e52Pen: true });
SIM_UI.push(['Race engine 5.2', [
  ['e52Strat', 'One AI strategist (core)', 'bool'], ['e52Wx', 'Weather and track (core)', 'bool'], ['e52Mile', 'Engine mileage management', 'bool'], ['e52PenT', 'Penalty tactics', 'bool'],
  ['e52Fuel', 'Fuel targets on the radio', 'bool'], ['e52Brk', 'Brake temperatures', 'bool'], ['e52Staff', 'Staff contracts', 'bool'], ['e52Coach', 'Composure coaching', 'bool'],
  ['e52Rep', 'Mistake replays', 'bool'], ['e52Press', 'Press conferences', 'bool'], ['e52Decoy', 'Decoy pit boards', 'bool'], ['e52Pen', 'Custom penalty tables', 'bool']]]);
const e52on = simOn;
const e52core = k => e52on(k) && e50();
const e52R = key => e9Mulberry(e9HashU('e52:' + key))();

// ================= ONE AI STRATEGIST =================
const E52_K = { traffic: 0.5, cover: 2, spen: 15, margin: 1 };
function e52PitCost(race, cheap) { const y = race.G.year; return simC('pitLoss') * (race.track.pit || 21) / 21 * (cheap ? (race.sc ? 0.55 : 0.65) : 1) + 2.6 + (e3EraSvc(y, race) || 0) + (cheap ? 0 : E52_K.spen); }
// grip loss for a tyre at wear w (seconds a lap), from the 5.0 tyre suppliers; worn out = impossible
function e52Deg(S, w) { return w >= 0.88 ? 99 : e50Grip(S, w); } // past 0.88 a worn tyre punctures (18% a lap): not a plan
// the best plan from here: returns { stops, next (laps until the next stop, 0 = box now), comps, t }
function e52Plan(race, c) {
  const left = race.laps - c.laps; if (left <= 1) return null;
  const S = e50Sup(race.G.year), gapK = S.gap / 0.5, r0 = Math.max(0.002, race.wearRate(c));
  const rate = s => r0 * TYRES[s].wear / Math.max(0.005, TYRES[c.tyre] ? TYRES[c.tyre].wear : 0.03), off = s => (TYRES[s].off || 0) * gapK;
  const cheap = !!(race.sc || race.vsc), pit = e52PitCost(race, false), pitNow = e52PitCost(race, cheap);
  const need2 = race.rules && race.rules.twoCompound && !race.sprint && c.used && c.used.size < 2 && !(typeof race.anyWetUsed === 'function' && race.anyWetUsed(c));
  const avail = ['S', 'M', 'H'].filter(s => !WK || !WK.sets || !WK.sets[c.d.id] || !WK.sets[c.d.id][s] || WK.sets[c.d.id][s].length); if (!avail.length) avail.push('M');
  const cur = c.tyre, wc = c.wear || 0, rc = rate(cur), oc = off(cur);
  // traffic: a stop on lap k rejoins among the cars that are then a pit loss behind; cost per car close by
  const ord = raceOrd(race), i = ord.indexOf(c);
  const gapAt = x => e2Gap(race, c, x);
  const traffic = ord.slice(i + 1, i + 8).filter(x => { const g = gapAt(x); return g > pit - 1.5 && g < pit + 1.5; }).length * E52_K.traffic * 3;
  // stint costs by length, once per call: fresh sets of each compound, and the set on the car now
  const CS = {}; avail.forEach(x => { const o = off(x), r = rate(x), A = [0]; let t = 0, w = 0; for (let j = 0; j < left; j++) { t += w >= 0.88 ? 1e9 : o + e52Deg(S, w); w += r; A.push(t); } CS[x] = A; });
  const F = [0]; { let t = 0, w = wc; for (let j = 0; j < left; j++) { t += w >= 0.88 ? 1e9 : oc + e52Deg(S, w); w += rc; F.push(t); } }
  let best = { t: 1e12, stops: 0, next: left, comps: [] };
  let bestNow = { t: 1e12 };
  if (!need2 && F[left] < 1e9) best = { t: F[left], stops: 0, next: left, comps: [] };
  const maxK = Math.min(left - 1, Math.ceil((0.9 - wc) / rc));
  for (let n = 1; n <= 3; n++) {
    for (let k = 0; k <= maxK; k++) {
      if (F[k] >= 1e9 || (need2 && k && left - k < 4)) break; // the compulsory stop can't wait for the last laps
      const rest = left - k, per = rest / n; let t = F[k] + (k === 0 ? pitNow : pit) + (n - 1) * pit + (k <= 1 ? traffic : 0), alt = { v: 1e9 }; const comps = []; let ok = true;
      for (let q = 0; q < n; q++) { const len = Math.round(per * (q + 1)) - Math.round(per * q); let bt = 1e12, bc = null; avail.forEach(x => { const v = CS[x][len]; if (v < bt) { bt = v; bc = x; } }); if (bt >= 1e9) { ok = false; break; } t += bt; comps.push(bc);
        if (need2) avail.forEach(x => { const v = CS[x][len] - bt; if (x !== cur && v < alt.v) alt = { v, q, x }; }); }
      if (!ok) continue;
      if (need2 && comps.every(x => x === cur)) { if (alt.x) { t += alt.v; comps[alt.q] = alt.x; } else t += 30; } // a second compound is compulsory: run it in the stint where it costs least
      if (k === 0) { if (t < bestNow.t) bestNow = { t, stops: n, next: 0, comps }; } else if (t < best.t) best = { t, stops: n, next: k, comps };
    }
  }
  const gain = best.t < 1e9 && bestNow.t < 1e9 ? best.t - bestNow.t - E52_K.spen * (best.stops - (bestNow.stops - (cheap ? 1 : 0))) : null; // seconds saved by boxing now (spen is a preference, not time)
  if (bestNow.t + E52_K.margin < best.t) best = bestNow; // box now only when it is clearly the best
  best.gain = gain;
  // a rival just behind has pitted for fresh tyres: covering him now is worth a little
  const b = ord[i + 1]; if (best.stops && best.next <= 3 && b && b.age <= 1 && b.stops > (recOf(c).planStops || 0) && gapAt(b) < 3) { best.next = 0; best.why = 'cover'; }
  return best;
}
function e52On(race) { return e52core('e52Strat') && race && race.e2 && race.e2.std && !race.refuel && !race.sprint && !race.ar && !race.cw && !race.cc && race.wet < 0.12; }
Race.prototype.aiPit = (function (prev) { return function (c) {
  const def = prev.apply(this, arguments);
  try {
    if (!e52On(this) || !c.auto || !'SMH'.includes(c.tyre)) return def;
    if (def && !'SMH'.includes(def)) return def; // weather calls stay with the weather models
    if (c.pitReq) return def;
    if (recOf(c).planLap !== c.laps || this.sc !== recOf(c).planSC) { recOf(c).plan = e52Plan(this, c); recOf(c).planLap = c.laps; recOf(c).planSC = this.sc; }
    const P = recOf(c).plan; if (!P) return def;
    if (P.next === 0 && P.stops > 0 && this.laps - c.laps > 2) return (P.comps && P.comps[0]) || this.slick(c, this.laps - c.laps);
    if (c.wear > 0.86) return this.slick(c, this.laps - c.laps, this.rules.twoCompound && c.used.size < 2 && !this.anyWetUsed(c)); // never into puncture territory
    return null;
  } catch (e) { return def; }
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { recOf(c).planStops = c.stops; recOf(c).planLap = -1; });
// your engineer's advice when you call your own stops
hxChain('onLap', (race, c) => {
  try {
    if (!e52On(race) || !c.player || c.auto || c.out || c.finished || race.G !== G) return;
    const P = e52Plan(race, c); recOf(c).plan = P; if (!P || !P.stops || P.next > 0 || (recOf(c).planTold && c.laps - recOf(c).planTold < 4)) return; recOf(c).planTold = c.laps;
    radio(race, c, `Box now — best plan from here: ${P.stops} more stop${P.stops > 1 ? 's' : ''} on ${P.comps.map(x => TYRES[x].name.toLowerCase()).join(', then ')}${P.why === 'cover' ? ' (covering the car behind)' : ''}.`, [['Box', 'box'], ['Stay out', 'e51stay']]);
  } catch (e) { }
});
// the rivals' likely plans card reads the strategist directly once the race is set up
e18RivalCard = (function (prev) { return function () {
  try { if (e52core('e52Strat') && WK && WK.stage === 'grid' && G && !G.spectator) { const h = prev.apply(this, arguments); return h.replace(/<\/div>$/, `<div class="small mut" style="margin-top:4px">From 5.2 the same strategist runs every car, so these are its plans.</div></div>`); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(e18RivalCard);

// ================= WEATHER AND TRACK =================
// rain cell: how much harder it rains on part of the lap, where that part is (lap fraction) and how fast it moves
hxChain('raceInit', race => {
  try {
    if (!e52core('e52Wx')) return;
    const r = e9Mulberry(e9HashU((race.e9seed || 1) + ':wx52')), wind = { dir: r() * Math.PI * 2, v: Math.pow(r(), 1.6) * 9 };
    race.e52 = { wind, cell: { pos: r(), amp: 0.5 + r() * 0.4, spd: (0.002 + r() * 0.006) * (1 + wind.v / 6) * (r() < 0.5 ? 1 : -1) }, wetPrev: race.wet, drying: 0, rubT: null };
    // wind along each piece of the lap, from the circuit's headings (+ = headwind), centred so the lap time stays put
    const g = trackGeometry(race.track), N = E5_N, H = []; for (let j = 0; j < N; j++) { const hd = pointAt(g, j / N)[2]; H.push(Math.cos(hd - wind.dir)); }
    const T = race.e5 && race.e5.T, sw = j => T && T.R ? (T.R[j] > 400 ? 1 : 0) : 1; let s = 0, n = 0; for (let j = 0; j < N; j++) if (sw(j)) { s += H[j]; n++; }
    const m = n ? s / n : 0; race.e52.head = H.map((h, j) => sw(j) ? (h - m) * wind.v : 0);
  } catch (e) { race.e52 = null; }
});
function e52LocalWet(race, frac) { const W = race.e52; if (!W || race.wet < 0.03) return race.wet; const d = Math.cos(2 * Math.PI * (frac - W.cell.pos)); return clamp(race.wet * (1 + W.cell.amp * d), 0, 1); }
hxChain('onLap', (race, c) => { // once a lap (on the leader): move the shower, track the drying, link rubber to temperature
  try {
    const W = race.e52; if (!W || !race.started) return; const ord = race._ord || race.order(); if (ord[0] !== c) return;
    W.cell.pos = (W.cell.pos + W.cell.spd * (race.track.km || 5) + 1) % 1;
    W.drying = race.wet < W.wetPrev - 0.005 && race.wet < 0.5 ? Math.min(1, W.drying + 0.25) : Math.max(0, W.drying - 0.15); W.wetPrev = race.wet;
    const E = race.e2; if (E && E.rub != null) { const tt = race.e13tt || (race.e3 && race.e3.tT) || 35; if (W.rubT != null && E.rub > W.rubT) { const k = tt > 48 ? 0.6 : tt < 22 ? 0.75 : 1; E.rub = W.rubT + (E.rub - W.rubT) * k; } W.rubT = E.rub; }
  } catch (e) { }
});
hxMul('speedMul', (m, race, c, dt) => {
  try {
    const W = race.e52; if (!W || race.sc) return m; const N = E5_N, j = e5Idx(race, c);
    if (race.wet >= 0.03) { const lw = e52LocalWet(race, j / N) - race.wet; m *= 'SMH'.includes(c.tyre) ? 1 - 0.25 * lw : 1 + 0.08 * lw * (c.tyre === 'I' ? 1 : 0.5); }
    if (W.head && W.head[j]) m *= 1 - 0.0022 * W.head[j];
  } catch (e) { }
  return m;
});
// drying line: off the dry line the track is wetter, so pulling out to pass costs more (used by the 5.0 passing decision)
function e52OffPen(race, Ls) { const W = race.e52; if (!W || !W.drying || race.wet < 0.04 || race.wet > 0.6) return 0; return W.drying * race.wet * 1.6 * Ls * 0.12; }
// a gusty day unsettles drivers: more mistakes under pressure
hxChain('onLap', (race, c) => { try { const W = race.e52; if (!W || c !== (race._ord || race.order())[0]) return; race.e52gust = 1 + Math.max(0, W.wind.v - 4) / 8; } catch (e) { } });

// ================= ENGINE MILEAGE MANAGEMENT =================
const E52_MILE = { save: { n: 'Save', lt: 0.15, w: 0.75 }, std: { n: 'Normal', lt: 0, w: 1 }, push: { n: 'Push', lt: -0.1, w: 1.3 } };
function e52Mile(c) { if (!WK || !c || !c.d) return 'std'; const v = WK.e52mile && WK.e52mile[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; try { return e51EngWear(G, c.d.id) > 0.85 ? 'save' : 'std'; } catch (e) { return 'std'; } }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e52on('e52Mile') && WK && WK.track === track) lt += E52_MILE[e52Mile(c)].lt; } catch (e) { } return lt; }; })(lapTimeFor);
applyRaceResult = (function (prev) { return function (G0, race) {
  const before = {}; try { if (e52on('e52Mile') && race && !race.sprint && race.cars) race.cars.forEach(c => { if (c.d) before[c.d.id] = e52Mile(c); }); } catch (e) { }
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Mile') && race && !race.sprint && race.cars) race.cars.forEach(c => { const k = before[c.d.id]; if (!k || k === 'std' || c.laps < 1) return; const f = (E52_MILE[k].w - 1) * clamp(c.laps / race.laps, 0, 1);
    if (G0.year >= 2014 && G0.xp && G0.xp.pu && puRules(G0)) { const st = puState(G0, c.d.id); st.wear = Math.max(0, (st.wear || 0) + f / Math.max(1, puRules(G0).life)); }
    else { const pu = e51PU(G0, c.d.id); pu.eng.w = Math.max(0, pu.eng.w + f / Math.max(1, e51Life(G0, 'eng'))); } }); } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e52mile = el => { WK.e52mile = WK.e52mile || {}; WK.e52mile[el.dataset.d] = el.dataset.v; render(); };

// ================= PENALTY TACTICS =================
// passing at each coming circuit, from its overtaking spots in the lap simulation: where a grid penalty hurts least
function e52PassEase(G0, track) { try { const T = e5Track(track), r = e5Lap(T, e5EraCar(G0.year)), sp = e5Spots(T, r.v); return sp.reduce((a, b) => a + b, 0) / T.N; } catch (e) { return 0; } }
function e52TakeAt(G0) { return G0.e52take && G0.e52take.y === G0.year ? G0.e52take : (G0.e52take = { y: G0.year, d: {} }); }
A.e52take = el => { const T = e52TakeAt(G); T.d[el.dataset.d] = +el.dataset.v; news(G, `🔧 New engine planned for ${G.drivers[el.dataset.d].name} at round ${+el.dataset.v + 1}.`); autosave(); render(); };
function e52PenCard() {
  if (!e52on('e52PenT') || !G || !G.player) return '';
  const nx = (G.cal || []).slice(G.round, G.round + 6).map((id, k) => ({ r: G.round + k, t: TRACK_BY_ID[id] })).filter(x => x.t); if (!nx.length) return '';
  const E = nx.map(x => ({ ...x, e: e52PassEase(G, x.t) })), mx = Math.max(...E.map(x => x.e), 0.001), ds = myDriversOf(G), T = e52TakeAt(G);
  return `<div class="card"><h3>🧮 Penalty tactics</h3><div class="small mut">Passing at the coming circuits (from their overtaking spots). Take a new engine and its grid penalty where passing is easiest.</div>${E.map(x => `<div class="row small"><span class="sp">R${x.r + 1} ${esc(x.t.short || x.t.name)}</span><span class="bar" style="width:80px;display:inline-block"><i style="width:${Math.round(x.e / mx * 100)}%"></i></span>${ds.map(d => `<button class="sm ${T.d[d.id] === x.r ? 'on' : ''}" data-a="e52take" data-d="${d.id}" data-v="${x.r}">${esc(d.code)}</button>`).join('')}</div>`).join('')}</div>`;
}
// fitting at the planned round, and computer teams picking the easiest circuit of the next three when an engine is nearly done
{ const _st = A.startrace; A.startrace = function () {
  try { if (e52on('e52PenT') && WK && WK.stage === 'grid' && !WK.sprint && !WK.e52pt) { WK.e52pt = 1; const T = e52TakeAt(G);
    (WK.grid || []).forEach(e => { if (!e.d) return; const mine = e.t && e.t.id === G.player;
      if (mine && T.d[e.d.id] === G.round) { delete T.d[e.d.id]; if (G.year >= 2014 && puRules(G)) { const st = puState(G, e.d.id); st.units++; st.wear = 0; if (st.units > puRules(G).limit) applyGridPenalty(e, 10, 'new power unit (planned)'); } else e51Fit(G, e, 'eng', 'new engine (planned)'); }
      if (!mine && G.year >= 2009) { const w = e51EngWear(G, e.d.id); if (w > 0.8) { const here = e52PassEase(G, WK.track), nxt = (G.cal || []).slice(G.round + 1, G.round + 3).map(id => TRACK_BY_ID[id]).filter(Boolean).map(t => e52PassEase(G, t));
        if (!nxt.length || here >= Math.max(...nxt)) { if (G.year >= 2014 && puRules(G)) { const st = puState(G, e.d.id); st.units++; st.wear = 0; if (st.units > puRules(G).limit) applyGridPenalty(e, 10, 'new power unit'); } else e51Fit(G, e, 'eng', 'new engine'); } } } }); } } catch (er) { }
  return _st.apply(this, arguments);
}; }

// ================= FUEL TARGETS ON THE RADIO =================
// in fuel-limited races the engineer gives a target every five laps; how well the driver hits it depends on his consistency
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Fuel') || !race.e51fuel || c.out || c.finished) return; const X = e9C(c); if (!X.e51f || !X.kgLap) return;
    const left = race.laps - c.laps; if (left < 2) return;
    if (c.player && race.G === G && c.laps % 5 === 0) {
      const tgt = X.fuel / left, lc = Math.max(0, Math.round((X.kgLap - tgt) / X.kgLap * 2500)); recOf(c).fuelTalk = tgt;
      radio(race, c, lc > 0 ? `Fuel target ${tgt.toFixed(2)} kg a lap — lift and coast about ${lc} m into the big stops.` : `Fuel target ${tgt.toFixed(2)} kg a lap — we're fine, no lift and coast needed.`, lc > 0 ? [['Copy', 'e51stay'], ['Push instead', 'e2push']] : null);
    }
    if (recOf(c).fuelTalk && c.mode === 'save') { const dev = (100 - (c.d.cons || 80)) / 20 * 0.02 * (Math.random() * 2 - 1); X.fuel -= X.kgLap * dev; } // hitting the target, more or less well
  } catch (e) { }
});

// ================= BRAKE TEMPERATURES =================
// the heaviest braking zone of the lap: temperature from its energy, the ducts, the air and following another car;
// above 1000 °C the pads glaze (slower) and wear fast; past 1150 °C the brakes may fail
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Brk') || c.out || c.finished) return;
    const sev = e51BrkSev(race.G, race.track), duct = e51Brk(c), air = race.e3 ? race.e3.air : 22;
    const ord = race._ord || race.order(), i = ord.indexOf(c), a = ord[i - 1], close = a && e2Gap(race, a, c) < 1.2 ? 1 : 0;
    const tgt = 520 + sev * 380 + (air - 22) * 4 + close * 70 + (c.mode === 'push' ? 30 : c.mode === 'save' ? -40 : 0) + (duct === 'small' ? 110 : duct === 'large' ? -90 : 0) - (race.wet > 0.2 ? 150 : 0);
    recOf(c).brakeT = recOf(c).brakeT == null ? tgt : recOf(c).brakeT * 0.6 + tgt * 0.4; recOf(c).brakeWarn = (recOf(c).brakeWarn || 0) + Math.max(0, recOf(c).brakeT - 900) / 4000;
    if (recOf(c).brakeT > 1000 && !recOf(c).brakeGlaze) { recOf(c).brakeGlaze = 1; if (c.player || c.fav) race.msg(`🔥 ${c.d.code}: brakes at ${Math.round(recOf(c).brakeT)} °C — the pads are glazing`, c.player); }
    if (recOf(c).brakeT < 960) recOf(c).brakeGlaze = 0;
  } catch (e) { }
});
hxVal('lapDelta', 0, (v, race, c) => { if (recOf(c).brakeGlaze) v += 0.25 + Math.min(0.6, (recOf(c).brakeWarn || 0) * 0.5); return v; });
hxVal('relMul', 1, (m, race, c) => { if (!e52on('e52Brk') || recOf(c).brakeT == null) return m; return m * (recOf(c).brakeT > 1150 ? 1.6 : 1) * (1 + Math.min(0.5, (recOf(c).brakeWarn || 0) * 0.3)); });

// ================= STAFF CONTRACTS =================
// engineers and staff have contracts (years left) and salaries; staff out of contract may leave at the season's end unless
// renewed (the renewal asks a raise); rivals can poach anyone in the last year
function e52Contract(o, key) { if (o.yrs == null) { o.yrs = 1 + Math.floor(e52R(key + ':yrs') * 3); } if (o.sal == null) o.sal = +(o.salary || (0.4 + (o.r || o.rating || 70) / 80)).toFixed(2); return o; }
function e52StaffList(G0) {
  const L = []; ensureXP(G0);
  if (G0.xp && G0.xp.staff) Object.entries(G0.xp.staff).forEach(([k, s]) => { if (s) L.push({ kind: 'staff', key: k, o: e52Contract(s, 'st:' + k + ':' + s.name), title: (XP_ROLES[k] || {}).name || k, name: s.name }); });
  myDriversOf(G0).forEach(d => { const E = e6Eng(G0, d); L.push({ kind: 'eng', key: d.id, o: e52Contract(E, 'eng:' + E.name), title: `Race engineer (${d.code})`, name: E.name }); });
  return L;
}
A.e52renew = el => { const x = e52StaffList(G).find(s => s.kind === el.dataset.k && s.key === el.dataset.v); if (!x) return; x.o.yrs += 2; x.o.sal = +(x.o.sal * 1.15).toFixed(2); x.o.poach = 0; news(G, `✍️ ${x.name} signs for two more years (${fmtM(x.o.sal)} a season).`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Staff') && G0.player && race && !race.sprint) { const me = G0.teams[G0.player], L = e52StaffList(G0), n = Math.max(1, (G0.cal || []).length);
    if (me) me.money -= L.reduce((a, s) => a + s.o.sal, 0) / n * 0.25; // a share of the payroll the team budget didn't already count
    L.forEach(s => { if (s.o.yrs <= 1 && !s.o.poach && e52R('poach:' + s.name + ':' + G0.year + ':' + G0.round) < 0.02 * ((s.o.r || s.o.rating || 70) / 75)) { s.o.poach = G0.year; news(G0, `📨 A rival team has approached ${s.name} (${s.title}) — renew the contract or lose them at the end of the season.`); } }); } } catch (e) { }
  return out;
}; })(applyRaceResult);
endSeason = (function (prev) { return function (G0) {
  try { if (e52on('e52Staff') && G0 && G0.player) e52StaffList(G0).forEach(s => { s.o.yrs--; if (s.o.yrs <= 0 && (s.o.poach || e52R('leave:' + s.name + ':' + G0.year) < 0.4)) { if (s.kind === 'staff') G0.xp.staff[s.key] = makeStaff(s.key, 65 + e52R('rep:' + s.key + G0.year) * 15); else delete G0.e6eng[s.key]; news(G0, `👋 ${s.name} leaves at the end of the contract.`); } else if (s.o.yrs <= 0) s.o.yrs = 1; }); } catch (e) { }
  return prev.apply(this, arguments);
}; })(endSeason);
function e52StaffCard() {
  if (!e52on('e52Staff') || !G || !G.player) return ''; const L = e52StaffList(G); if (!L.length) return '';
  return `<div class="card"><h3>📝 Staff contracts</h3>${L.map(s => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.title)}: ${esc(s.name)} · ${s.o.yrs} yr${s.o.yrs === 1 ? '' : 's'} left · ${fmtM(s.o.sal)}/season${s.o.poach ? ' · <b class="warn">approached by a rival</b>' : ''}</span>${s.o.yrs <= 1 ? `<button class="sm" data-a="e52renew" data-k="${s.kind}" data-v="${s.key}">Renew (+15%)</button>` : ''}</div>`).join('')}<div class="small mut" style="margin-top:4px">Out-of-contract staff may leave at the end of the season. Anyone in the last year can be poached.</div></div>`;
}

// ================= COMPOSURE COACHING =================
// a mental coach for a driver: composure rises about half a point a race, up to 10 points, at a cost per race
A.e52coach = el => { const d = G.drivers[el.dataset.d]; d.e52coach = !d.e52coach; news(G, d.e52coach ? `🧠 ${d.name} starts work with a performance coach.` : `🧠 ${d.name} stops the coaching.`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e52on('e52Coach') && race && !race.sprint && G0.player) { const me = G0.teams[G0.player];
  Object.values(G0.drivers).filter(d => d.team === G0.player && d.e52coach).forEach(d => { d.e52comp = Math.min(10, (d.e52comp || 0) + 0.5); if (me) me.money -= 0.05; }); } } catch (e) { } return out; }; })(applyRaceResult);
e51Skills = (function (prev) { return function (d) { const s = prev.apply(this, arguments); if (s && d && d.e52comp && e52on('e52Coach')) s.comp = Math.min(99, s.comp + d.e52comp); return s; }; })(e51Skills);
function e52CoachCard() {
  if (!e52on('e52Coach') || !G || !G.player) return ''; const ds = myDriversOf(G);
  return `<div class="card"><h3>🧠 Composure coaching</h3><div class="small mut">Composure decides how often a driver cracks in a close fight. A coach adds about half a point a race (up to 10), for ${fmtM(0.05)} a race.</div>${ds.map(d => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(d.name)} · composure ${Math.round(e51Skills(d).comp)}${d.e52comp ? ` (+${d.e52comp.toFixed(1)} coached)` : ''}</span><button class="sm ${d.e52coach ? 'on' : ''}" data-a="e52coach" data-d="${d.id}">${d.e52coach ? 'Coaching' : 'Hire coach'}</button></div>`).join('')}</div>`;
}

// ================= MISTAKE REPLAYS =================
hxChain('onLap', (race, c) => { try { if (!e52on('e52Rep')) return; if ((recOf(c).mistakes || 0) > (recOf(c).mileage || 0)) { recOf(c).mileage = recOf(c).mistakes; const ord = race._ord || race.order(); if (c.player || c.fav || ord.indexOf(c) < 6) clipLater(race, `⚠️ ${c.d.code} mistake under pressure`); } } catch (e) { } });

// ================= PRESS CONFERENCES =================
// after a race with a podium, a win or a big incident for your team, the press wants answers
const E52_ANS = { humble: { n: 'Credit the team', f: 1, m: 1 }, bold: { n: 'Talk up the title', f: 2, m: 2, risk: 1 }, deflect: { n: 'Blame bad luck / the stewards', f: -1, m: 1 } };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Press') && race && !race.sprint && G0.player && race.result) { const mine = race.result.filter(r => r.c && r.c.t && r.c.t.id === G0.player), top = mine.length ? race.result.indexOf(mine[0]) : 99, dnf = mine.some(r => r.c.out);
    if (top < 3 || dnf) G0.e52press = { r: G0.round, y: G0.year, top, dnf, q: top === 0 ? 'A win! Is this the start of a title charge?' : top < 3 ? 'A podium today — can you fight for wins?' : 'A difficult day. What went wrong?' }; } } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e52press = el => { const P = G.e52press, a = E52_ANS[el.dataset.v]; if (!P || !a) return; let f = a.f; if (a.risk && P.top > 0) f = -2; // big words without the results backfire
  e18Media(G, `📰 ${a.n === 'Credit the team' ? '"It was the team" — a modest answer after the race' : a.n === 'Talk up the title' ? '"We can win this" — bold words from the team' : '"Not our fault" — the team points elsewhere'}`, f, a.m - 1);
  G.e52press = null; autosave(); render(); };
function e52PressCard() { if (!e52on('e52Press') || !G || !G.e52press || G.e52press.y !== G.year) return ''; const P = G.e52press;
  return `<div class="card"><h3>🎤 Press conference</h3><div class="small">${esc(P.q)}</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${Object.entries(E52_ANS).map(([k, a]) => `<button class="sm" data-a="e52press" data-v="${k}">${a.n}</button>`).join('')}</div><div class="small mut" style="margin-top:4px">Answers move fan support and team morale; bold words without results backfire.</div></div>`; }

// ================= DECOY PIT BOARDS =================
// teams sometimes hang out a misleading IN board for rivals to read; you can do the same. In the pit board era the
// strategist reads the boards of the car ahead, and may pit to cover an IN it sees
let E52_DEC = {};
function e52Board(c) { // what a rival reads on this car's board
  if (c.player) return E52_DEC[c.d.id] && E52_DEC[c.d.id].lap >= c.laps - 1 ? 'IN' : null;
  return e52R(c.d.id + ':decoy:' + c.laps) < 0.08 ? 'IN' : null;
}
A.e52decoy = el => { E52_DEC[el.dataset.d] = { lap: RACE ? (RACE.cars.find(x => x.d.id === el.dataset.d) || {}).laps || 0 : 0 }; if (RACE) RACE.msg(`📋 Decoy board: IN shown for ${el.dataset.d.split('-').pop().toUpperCase()} — but he stays out`, false); };
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Decoy') || c.player || !c.auto || c.out || c.finished || e15RadioMode(race.G.year) !== 'board') return;
    const ord = race._ord || race.order(), i = ord.indexOf(c), a = ord[i - 1]; if (!a || !a.player || e2Gap(race, a, c) > 4) return;
    if (e52Board(a) === 'IN' && (c.wear || 0) > 0.35 && race.laps - c.laps > 6 && e52R(c.d.id + ':react:' + c.laps) < 0.3) { c.pitReq = race.slick(c, race.laps - c.laps) || c.tyre; if (a.player) race.msg(`📋 ${c.d.code} saw your IN board and pits to cover`, true); }
  } catch (e) { }
});
e51RivalBoards = (function (prev) { return function () { let h = prev.apply(this, arguments); try { if (h && e52on('e52Decoy') && RACE) { const me = RACE.cars.filter(c => c.player && !c.out && !c.finished);
  h += `<div class="row small" style="gap:4px;margin-top:4px">${me.map(c => `<button class="sm" data-a="e52decoy" data-d="${c.d.id}" title="Show IN without pitting">Decoy IN (${esc(c.d.code)})</button>`).join('')}</div>`;
  RACE.cars.forEach(c => { if (!c.player && e52Board(c) === 'IN') h = h.replace(new RegExp(`(${c.d.code} board<br>P\\d+<br>[^<]*<br>)(OK|EZ|GO)`), '$1IN'); }); } } catch (e) { } return h; }; })(e51RivalBoards);

// ================= CUSTOM PENALTY TABLES =================
function e52PenOv(G0) { return G0.e52pen || (G0.e52pen = {}); }
e51Guide = (function (prev) { return function (S, v, sec) {
  if (!e52on('e52Pen') || !S || !S.G || !v || v.kind) return prev.apply(this, arguments);
  const g = E51_GUIDE.find(x => x[0].test(v.why || '')), ov = g && e52PenOv(S.G)[g[1]]; if (ov == null) return prev.apply(this, arguments);
  return Math.random() < 0.75 ? ov : sec;
}; })(e51Guide);
A.e52pen = el => { const O = e52PenOv(G), g = E51_GUIDE[+el.dataset.i], cur = O[g[1]] != null ? O[g[1]] : g[2][e51Era(G.year)], steps = [0, 5, 10, 15, 20, 30]; let k = steps.indexOf(cur); if (k < 0) k = 0; k = clamp(k + +el.dataset.v, 0, steps.length - 1); O[g[1]] = steps[k]; autosave(); render(); };
A.e52penreset = () => { G.e52pen = {}; autosave(); render(); };
e51GuideCard = (function (prev) { return function () {
  if (!e52on('e52Pen') || !G) return prev.apply(this, arguments); const i = e51Era(G.year), O = e52PenOv(G);
  return `<div class="card"><h3>⚖️ Penalty guidelines (${G.year})</h3><div class="small mut">Where the stewards start; earlier decisions this season can move them. Edit them for your own rule set.</div>${E51_GUIDE.map((g, k) => { const v = O[g[1]] != null ? O[g[1]] : g[2][i]; return `<div class="row small"><span class="sp">${g[1]}${O[g[1]] != null ? ' <span class="mut">(custom)</span>' : ''}</span><button class="sm" data-a="e52pen" data-i="${k}" data-v="-1">−</button><b style="min-width:58px;text-align:center">${v ? v + ' s' : 'none'}</b><button class="sm" data-a="e52pen" data-i="${k}" data-v="1">+</button></div>`; }).join('')}${Object.keys(O).length ? '<button class="sm" data-a="e52penreset" style="margin-top:4px">Back to the era guidelines</button>' : ''}</div>`;
}; })(e51GuideCard);

// ================= CARDS AND BUTTONS =================
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e52on('e52Mile') || !WK || !e.t || e.t.id !== G.player) return h; const v = e52Mile(e);
  return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Engine:</span>${Object.entries(E52_MILE).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e52mile" data-d="${e.d.id}" data-v="${k}" title="${x.lt > 0 ? '+' : ''}${x.lt}s a lap; engine wear ×${x.w}">${x.n}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);
hqCarCards(() => e52PenCard() + e52StaffCard() + e52CoachCard());
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') return e52PressCard() + h; } catch (e) { } return h; }; })(hqHome);
['e52mile', 'e52take', 'e52renew', 'e52coach', 'e52press', 'e52decoy', 'e52pen', 'e52penreset'].forEach(k => E14_OK.add(k));

// ----------------------------------------------------------------- [section: 5.3]
// ===================== RACE ENGINE 5.3 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.3".
//  · One engine core: the race engine is one file (core.js) and every car's engine state can be read in one place
//    (coreOf). · Strategist personalities · Live rain map · Qualifying engine modes · Brake bias · Contract negotiations
//  · Staff morale · Standing water · Sponsor appearances · Commentary by era · Radio leaks

Object.assign(SIM_DEF, { e53Pers: true, e53Map: true, e53QMode: true, e53Bias: true, e53Neg: true, e53Mor: true, e53Water: true, e53Spon: true, e53Com: true, e53Leak: true });
SIM_UI.push(['Race engine 5.3', [
  ['e53Pers', 'Strategist personalities', 'bool'], ['e53Map', 'Live rain map', 'bool'], ['e53QMode', 'Qualifying engine modes', 'bool'], ['e53Bias', 'Brake bias', 'bool'],
  ['e53Neg', 'Contract negotiations', 'bool'], ['e53Mor', 'Staff morale', 'bool'], ['e53Water', 'Standing water', 'bool'], ['e53Spon', 'Sponsor appearances', 'bool'],
  ['e53Com', 'Commentary by era', 'bool'], ['e53Leak', 'Radio leaks', 'bool']]]);
const e53on = simOn;
const e53R = key => e9Mulberry(e9HashU('e53:' + key))();

// ================= ONE ENGINE CORE: one view of a car's engine state =================
// every layer keeps its own fields on the car; coreOf gathers them under one name, for the new systems and for checks
function coreOf(c) {
  if (!c) return null; const X = e9C(c);
  return { id: c.d && c.d.id, pos: null, lap: c.laps, tyre: c.tyre, wear: c.wear, age: c.age, stops: c.stops, mode: c.mode,
    fuelKg: X.fuel, fuelMargin: c.e2 && c.e2.fuel, ers: X.soc, temps: c.e5 ? { surface: c.e5.tsE, carcass: c.e5.tc } : null, grain: recOf(c).grain || 0,
    brakes: recOf(c).brakeT != null ? Math.round(recOf(c).brakeT) : null, bias: recOf(c).bias, plan: recOf(c).plan || null, parts: recOf(c).parts || null, mistakes: recOf(c).mistakes || 0, dmg: c.dmg || 0 };
}

// ================= STRATEGIST PERSONALITIES =================
const E53_PERS = { aggressive: { n: 'Aggressive', margin: 0.7, spen: 13.5, traffic: 0.45, cover: 1 }, balanced: { n: 'Balanced', margin: 1, spen: 15, traffic: 0.5, cover: 1 }, cautious: { n: 'Cautious', margin: 1.4, spen: 16.5, traffic: 0.55, cover: 0 } };
function e53Pers(G0, tid) { if (!e53on('e53Pers') || !G0) return 'balanced'; if (G0.e53p && G0.e53p[tid]) return G0.e53p[tid]; const r = e53R(tid + ':pers:' + Math.floor(G0.year / 3)); return r < 0.3 ? 'aggressive' : r > 0.72 ? 'cautious' : 'balanced'; }
e52Plan = (function (prev) { return function (race, c) {
  if (!e53on('e53Pers') || !c || !c.t) return prev.apply(this, arguments);
  const P = E53_PERS[e53Pers(race.G, c.t.id)], keep = { margin: E52_K.margin, spen: E52_K.spen, traffic: E52_K.traffic };
  const LA = e54LearnAdj(race, c); E52_K.margin = Math.max(0.2, P.margin + LA.margin); E52_K.spen = P.spen + LA.spen; E52_K.traffic = P.traffic;
  try { const r = prev.apply(this, arguments); if (r && !P.cover && r.why === 'cover') { r.next = Math.max(1, r.next); r.why = null; } return r; } finally { Object.assign(E52_K, keep); }
}; })(e52Plan);
A.e53pers = el => { G.e53p = G.e53p || {}; G.e53p[G.player] = el.dataset.v; autosave(); render(); };
function e53PersCard() { if (!e53on('e53Pers') || !G) return ''; const T = Object.values(G.teams); const mine = G.player ? e53Pers(G, G.player) : null;
  return `<div class="card"><h3>🧠 Strategists</h3><div class="small mut">Aggressive strategists stop earlier and chase undercuts; cautious ones run longer and don't cover. ${G.player ? 'Set your own:' : ''}</div>${G.player ? `<div class="row small" style="gap:4px;margin:4px 0">${Object.entries(E53_PERS).map(([k, p]) => `<button class="sm ${mine === k ? 'on' : ''}" data-a="e53pers" data-v="${k}">${p.n}</button>`).join('')}</div>` : ''}${e55on('e55Read') ? '<div class="small mut">Rivals keep theirs to themselves: see what you have learnt under Rival strategists.</div></div>' : T.filter(t => t.id !== G.player).slice(0, 12).map(t => `<span class="small" style="display:inline-block;width:49%">${esc(t.name)}: ${E53_PERS[e53Pers(G, t.id)].n}</span>`).join('') + '</div>'}`; }

// ================= STANDING WATER =================
// two or three puddles per circuit, at the low, slow points of the lap (seeded per circuit); in heavy rain they slow
// cars on slicks and inters and can make them aquaplane
function e53Puddles(race) { if (race.e53pd) return race.e53pd; const N = E5_N, T = race.e5 && race.e5.T, k = race.track.geoKey || race.track.id, out = []; const n = 2 + Math.floor(e53R(k + ':pn') * 2);
  for (let i = 0; i < n; i++) { let j = Math.floor(e53R(k + ':p' + i) * N); if (T && T.R) { let best = j, br = 1e9; for (let q = -10; q <= 10; q++) { const jj = (j + q + N) % N; if (T.R[jj] < br) { br = T.R[jj]; best = jj; } } j = best; } out.push(j); }
  return race.e53pd = out; }
function e53InWater(race, j) { if (!e53on('e53Water') || race.wet < 0.6) return 0; const P = e53Puddles(race), N = E5_N; let v = 0; P.forEach(p => { const d = Math.min(Math.abs(j - p), N - Math.abs(j - p)); if (d <= 2) v = Math.max(v, 1 - d / 3); }); return v * clamp((race.wet - 0.6) / 0.3, 0, 1); }
hxMul('speedMul', (m, race, c, dt) => {
  try {
    if (race.wet < 0.6 || race.sc) return m;
    const w = e53InWater(race, e5Idx(race, c)); if (!(w > 0) || c.tyre === 'W') return m;
    m *= 1 - 0.18 * w * (c.tyre === 'I' ? 0.6 : 1);
    if (recOf(c).aquaplane && race.t - recOf(c).aquaplane <= 20) return m;
    if (Math.random() >= w * dt * (c.tyre === 'I' ? 0.06 : 0.15)) return m;
    recOf(c).aquaplane = race.t; c.spin = Math.max(c.spin || 0, 4 + Math.random() * 6);
    if (c.player || c.fav) race.msg(`🌊 ${c.d.code} aquaplanes in the standing water!`, c.player);
  } catch (e) { }
  return m;
});

// ================= LIVE RAIN MAP =================
// the lap as a strip: rain (from the 5.2 shower), puddles, cars, and how fast the shower is moving; detail and the
// warning time follow the radar of the era (4.5): none before the 1980s
let E53_MAP = false;
A.e53map = () => { const on = !!document.getElementById('e53m'); E53_MAP = !on; if (RACE) RACE.e53hide = on; try { updateRaceUI(); } catch (e) { } };
function e53RainMap() {
  if (!RACE || !RACE.e52) return ''; const y = RACE.G.year, R = e14Era(E14_RAD, y), N = 48;
  if (y < 1980) return `<div style="background:rgba(10,12,18,.88);border-radius:6px;padding:6px 8px;width:300px" class="small"><b>🌧️ Rain</b> <span class="mut">No weather radar in ${y}: the pit wall goes by the sky and the drivers.</span></div>`;
  const bins = Math.max(8, Math.round(N * R.see / 6)), cells = []; for (let b = 0; b < bins; b++) { const f = (b + 0.5) / bins, w = e52LocalWet(RACE, f); cells.push(w); }
  const col = w => w < 0.03 ? '#28303D' : w < 0.25 ? '#1E4E9C' : w < 0.55 ? '#3B82F6' : '#E4E7EC';
  const P = RACE.wet >= 0.6 && e53on('e53Water') ? e53Puddles(RACE) : [], me = RACE.cars.filter(c => c.player && !c.out);
  const W = RACE.e52, eta = me.length && RACE.wet > 0.03 ? (() => { const f = (me[0].dist % RACE.L) / RACE.L; let d = (W.cell.pos - f + 1) % 1; if (W.cell.spd < 0) d = 1 - d; return Math.round(d / Math.max(0.0005, Math.abs(W.cell.spd) * (RACE.track.km || 5)) ); })() : null;
  return `<div style="background:rgba(10,12,18,.88);border-radius:6px;padding:6px 8px;width:300px"><div class="small"><b>🌧️ Rain map</b> <span class="mut">${RACE.wet < 0.03 ? 'dry' : `${Math.round(RACE.wet * 100)}% wet · shower moving ${W.cell.spd > 0 ? 'forward' : 'back'} round the lap${eta != null ? `, heaviest rain reaches you in about ${eta} lap${eta === 1 ? '' : 's'}` : ''}`} · wind ${W.wind.v.toFixed(1)} m/s</span></div>
    <div style="position:relative;height:16px;margin-top:4px;display:flex">${cells.map(w => `<i style="flex:1;background:${col(w)}"></i>`).join('')}${P.map(p => `<b style="position:absolute;left:${p / E5_N * 100}%;top:-2px;font-size:11px">💧</b>`).join('')}${RACE.order().filter(c => !c.out).slice(0, 20).map(c => `<i title="${esc(c.d.code)}" style="position:absolute;left:${((c.dist % RACE.L) / RACE.L * 100).toFixed(1)}%;top:${c.player ? 10 : 12}px;width:${c.player ? 4 : 2}px;height:${c.player ? 6 : 4}px;background:${c.player ? '#EAB308' : '#fff'}"></i>`).join('')}</div>
    <div class="small mut" style="margin-top:2px">Start/finish → lap → start/finish. ${R.see < 4 ? 'Coarse radar for the era.' : ''}</div></div>`;
}

// ================= QUALIFYING ENGINE MODES =================
// 2014–20: a one-lap engine mode in qualifying, worth about 0.25 s, that costs power-unit life
A.e53qm = el => { WK.e53qm = WK.e53qm || {}; WK.e53qm[el.dataset.d] = !WK.e53qm[el.dataset.d]; render(); };
function e53QM(c) { if (!WK || !c || !c.d || !G) return false; const y = G.year; if (!e53on('e53QMode') || y < 2014 || y > 2020) return false; if (WK.e53qm && WK.e53qm[c.d.id] != null) return WK.e53qm[c.d.id]; if (c.t && c.t.id === G.player) return false;
  try { return e51EngWear(G, c.d.id) < 0.6; } catch (e) { return false; } }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && o.quali && e53QM(c)) { lt -= 0.25; (WK.e53qu = WK.e53qu || {})[c.d.id] = 1; } } catch (e) { } return lt; }; })(lapTimeFor);
{ const _st = A.startrace; A.startrace = function () { try { if (WK && WK.e53qu && !WK.e53qw && G.xp && G.xp.pu && puRules(G)) { WK.e53qw = 1; Object.keys(WK.e53qu).forEach(id => { const st = puState(G, id); st.wear = (st.wear || 0) + 0.15 / Math.max(1, puRules(G).life); }); } } catch (e) { } return _st.apply(this, arguments); }; }

// ================= BRAKE BIAS =================
// share of braking on the front axle. The best setting moves rearward as fuel burns off; away from it the car is
// slower, a front-heavy bias wears the fronts and locks up, a rear-heavy one is unstable on the brakes
function e53BiasOpt(race, c) { const fr = clamp(c.laps / Math.max(1, race.laps), 0, 1), sev = e51BrkSev(race.G, race.track); return 57.5 + (sev - 1) * 1.5 - fr * 1.2 + (race.wet > 0.3 ? -1.5 : 0); }
hxChain('raceInit', race => { if (!e53on('e53Bias')) return; race.cars.forEach(c => { recOf(c).bias = +(e53BiasOpt(race, c) + (e53R(c.d.id + ':bb:' + race.G.round) - 0.5) * 0.8).toFixed(1); }); });
hxChain('onLap', (race, c) => { if (!e53on('e53Bias') || c.out || c.player && !c.auto) return; const o = e53BiasOpt(race, c); if (Math.abs(recOf(c).bias - o) > 0.4) recOf(c).bias = +(recOf(c).bias + Math.sign(o - recOf(c).bias) * 0.2).toFixed(1); }); // drivers on auto keep it near the best
hxVal('lapDelta', 0, (v, race, c) => { try { if (e53on('e53Bias') && recOf(c).bias != null) { const d = recOf(c).bias - e53BiasOpt(race, c); v += 0.06 * d * d; if (Math.abs(d) > 1.5 && Math.random() < 0.02 * (Math.abs(d) - 1.5)) { v += 0.8; if (c.player) race.msg(`🛑 ${c.d.code} ${d > 0 ? 'locks the fronts' : 'gets the rear loose'} on the brakes`, true); } } } catch (e) { } return v; });
Race.prototype.wearRate = (function (prev) { return function (c) { let r = prev.apply(this, arguments); try { if (e53on('e53Bias') && recOf(c).bias != null) { const d = recOf(c).bias - e53BiasOpt(this, c); if (d > 0) r *= 1 + 0.03 * d; } } catch (e) { } return r; }; })(Race.prototype.wearRate);
A.e53bb = el => { const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (!c) return; recOf(c).bias = +(recOf(c).bias + +el.dataset.v).toFixed(1); try { updateRaceUI(); } catch (e) { } };

// ================= STAFF MORALE =================
// 0–100 for each member of staff (race engineers included). Results, pay rises and promotions lift it; points-less
// races, refused promotions and rivals' approaches lower it. It scales how well they work and decides whether they stay
function e53Mor(G0, key) { const M = G0.e53mor || (G0.e53mor = {}); if (M[key] == null) M[key] = 65 + Math.round(e53R(key + ':m0') * 15); return M[key]; }
function e53MorAdd(G0, key, d) { const M = G0.e53mor || (G0.e53mor = {}); M[key] = clamp(e53Mor(G0, key) + d, 5, 100); }
staffMul = (function (prev) { return function (G0, role) { const v = prev.apply(this, arguments); try { if (e53on('e53Mor') && G0 && G0.xp && G0.xp.staff && G0.xp.staff[role]) return v * (0.92 + 0.16 * e53Mor(G0, 'st:' + role) / 100); } catch (e) { } return v; }; })(staffMul);
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e53on('e53Mor') && G0.player && race && !race.sprint && race.result) { const mine = race.result.filter(r => r.c && r.c.t && r.c.t.id === G0.player), best = mine.length ? race.result.indexOf(mine[0]) : 99;
    const d = best === 0 ? 3 : best < 3 ? 2 : best < 10 ? 0.5 : -1; const keys = e52StaffList(G0).map(s => s.kind === 'staff' ? 'st:' + s.key : 'eng:' + s.key);
    keys.forEach(k => e53MorAdd(G0, k, d)); } } catch (e) { }
  return out;
}; })(applyRaceResult);
// a happy race engineer gets a little more from the car
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e53on('e53Mor') && G0 && c && c.t && c.t.id === G0.player && c.d) lt -= (e53Mor(G0, 'eng:' + c.d.id) - 65) * 0.002; } catch (e) { } return lt; }; })(lapTimeFor);

// ================= CONTRACT NEGOTIATIONS =================
// offer +5%, +15% or +30% for two more years. They accept depending on the offer, their morale and any rival bid; a
// low offer may bring a counter-offer. Rivals bid for staff who are in their last year
function e53Bid(G0, s) { return s.o.poach ? 0.2 + e53R('bid:' + s.name + ':' + G0.year) * 0.25 : 0; }
A.e53offer = el => {
  const L = e52StaffList(G), s = L.find(x => x.kind === el.dataset.k && x.key === el.dataset.v); if (!s) return;
  const raise = +el.dataset.r, key = s.kind === 'staff' ? 'st:' + s.key : 'eng:' + s.key, mor = e53on('e53Mor') ? e53Mor(G, key) : 70, bid = e53Bid(G, s);
  const want = 0.08 + bid - (mor - 60) / 400; // the raise they hope for
  if (raise >= want) { s.o.yrs += 2; s.o.sal = +(s.o.sal * (1 + raise)).toFixed(2); s.o.poach = 0; s.o.counter = null; if (e53on('e53Mor')) e53MorAdd(G, key, raise * 40); news(G, `✍️ ${s.name} accepts: two more years at ${fmtM(s.o.sal)} a season.`); }
  else if (raise + 0.12 >= want && !s.o.counter) { s.o.counter = +(Math.ceil(want * 20) / 20).toFixed(2); news(G, `💬 ${s.name} turns down +${Math.round(raise * 100)}% and asks for +${Math.round(s.o.counter * 100)}%.`); }
  else { if (e53on('e53Mor')) e53MorAdd(G, key, -8); s.o.counter = null; news(G, `💬 ${s.name} turns the offer down${bid ? ' — a rival team is offering more' : ''}.`); }
  autosave(); render();
};
e52StaffCard = (function (prev) { return function () {
  if (!e53on('e53Neg') || !G || !G.player) return prev.apply(this, arguments);
  const L = e52StaffList(G); if (!L.length) return '';
  return `<div class="card"><h3>📝 Staff contracts</h3>${L.map(s => { const key = s.kind === 'staff' ? 'st:' + s.key : 'eng:' + s.key, mor = e53on('e53Mor') ? Math.round(e53Mor(G, key)) : null;
    return `<div class="small" style="margin-top:4px"><b>${esc(s.title)}:</b> ${esc(s.name)} · ${s.o.yrs} yr${s.o.yrs === 1 ? '' : 's'} left · ${fmtM(s.o.sal)}/season${mor != null ? ` · morale ${mor}` : ''}${s.o.poach ? ' · <b class="warn">a rival is bidding</b>' : ''}${s.o.counter ? ` · <b>asks +${Math.round(s.o.counter * 100)}%</b>` : ''}${s.o.yrs <= 1 ? `<div class="row" style="gap:4px;margin-top:2px">${[0.05, 0.15, 0.3].concat(s.o.counter ? [s.o.counter] : []).map(r => `<button class="sm" data-a="e53offer" data-k="${s.kind}" data-v="${s.key}" data-r="${r}">Offer +${Math.round(r * 100)}%</button>`).join('')}</div>` : ''}</div>`; }).join('')}<div class="small mut" style="margin-top:4px">Out-of-contract staff may leave at the end of the season. Happy staff accept less; a rival bid raises the price.</div></div>`;
}; })(e52StaffCard);

// ================= SPONSOR APPEARANCES =================
// before each race: a sponsor day (money and fans, but less time in the simulator and with the coach), simulator work
// (a little faster this weekend) or rest
const E53_SP = { sponsor: { n: 'Sponsor day', money: 0.25, fans: 1, lt: 0.04 }, sim: { n: 'Simulator', money: 0, fans: 0, lt: -0.05 }, rest: { n: 'Rest', money: 0, fans: 0, lt: 0 } };
A.e53sp = el => { G.e53sp = G.e53sp || {}; G.e53sp[el.dataset.d] = el.dataset.v; autosave(); render(); };
const e53Sp = d => (G && G.e53sp && G.e53sp[d.id]) || 'rest';
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && e53on('e53Spon') && G0 && c && c.t && c.t.id === G0.player && c.d) lt += E53_SP[e53Sp(c.d)].lt; } catch (e) { } return lt; }; })(lapTimeFor);
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e53on('e53Spon') && G0.player && race && !race.sprint) { const me = G0.teams[G0.player];
  myDriversOf(G0).forEach(d => { const k = e53Sp(d), S = E53_SP[k]; if (me) me.money += S.money; if (S.fans) e18Media(G0, `📰 ${d.name} meets the fans at a sponsor event`, S.fans); if (k === 'sponsor' && d.e52coach) d.e52comp = Math.max(0, (d.e52comp || 0) - 0.3); }); } } catch (e) { } return out; }; })(applyRaceResult);
function e53SponCard() { if (!e53on('e53Spon') || !G || !G.player) return ''; const ds = myDriversOf(G);
  return `<div class="card"><h3>🤝 Driver time this weekend</h3><div class="small mut">A sponsor day brings ${fmtM(0.25)} and fans but costs simulator and coaching time (+0.04 s a lap); simulator work is worth about 0.05 s.</div>${ds.map(d => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(d.name)}</span>${Object.entries(E53_SP).map(([k, s]) => `<button class="sm ${e53Sp(d) === k ? 'on' : ''}" data-a="e53sp" data-d="${d.id}" data-v="${k}">${s.n}</button>`).join('')}</div>`).join('')}</div>`; }

// ================= COMMENTARY BY ERA =================
// lines in the manner of each era's broadcasts (written for the game), on passes for the lead and the podium, stops,
// retirements, the last lap and the finish
const E53_COM = [
  [1950, { pass: ['And {a} goes by {b} — a splendid piece of driving!', '{a} has the measure of {b} and slips past.'], pit: ['{a} comes in to the pits — the mechanics are busy.'], out: ['Oh dear — {a} is out, {why}.'], last: ['The last lap now, and {a} leads.'], win: ['{a} takes the chequered flag — what a drive!'] }],
  [1970, { pass: ['{a} is through on {b}! Into the lead for the place!', 'Look at this — {a} dives inside {b}!'], pit: ['{a} is in — they\'re changing tyres.'], out: ['And that\'s the end of {a}\'s race — {why}.'], last: ['Last lap! {a} with one lap to go.'], win: ['{a} wins it!'] }],
  [1995, { pass: ['{a} gets past {b} — that\'s a big move for position!', 'Down the inside goes {a} and {b} can\'t answer.'], pit: ['{a} pits — fuel and tyres.'], out: ['Retirement for {a}: {why}.'], last: ['Into the final lap, {a} in front.'], win: ['{a} takes the win!'] }],
  [2010, { pass: ['{a} makes the move on {b}! DRS doing its job.', 'Into the braking zone — and {a} is through on {b}!'], pit: ['{a} boxes — a quick stop.'], out: ['{a} is out of the race, {why}.'], last: ['Final lap — {a} leads.'], win: ['{a} wins the Grand Prix!'] }]];
function e53Com(race, kind, vars) {
  if (!e53on('e53Com') || race.G !== G) return; const T = e14Era(E53_COM, race.G.year)[kind]; if (!T) return;
  const s = T[Math.floor(e53R(kind + ':' + race.t + ':' + (vars.a || '')) * T.length)].replace(/\{(\w+)\}/g, (m, k) => vars[k] || '');
  (race.e53com = race.e53com || []).unshift({ t: race.t, s }); race.e53com.length = Math.min(race.e53com.length, 6);
}
hxChain('onLap', (race, c) => {
  try { if (!e53on('e53Com') || race.G !== G || !race.started) return; const ord = race._ord || race.order(), i = ord.indexOf(c);
    if (c.lastPassT && recOf(c).comPass !== c.lastPassT && i >= 0 && i < 3 && ord[i + 1]) { recOf(c).comPass = c.lastPassT; e53Com(race, 'pass', { a: c.d.name, b: ord[i + 1].d.name }); }
    if (i === 0 && c.laps === race.laps - 1 && !race.e53last) { race.e53last = 1; e53Com(race, 'last', { a: c.d.name }); }
  } catch (e) { }
});
hxChain('onPit', (race, c) => { try { const ord = race._ord || race.order(); if (ord.indexOf(c) < 5) e53Com(race, 'pit', { a: c.d.name }); } catch (e) { } });
Race.prototype.retire = (function (prev) { return function (c, why, flag) { const r = prev.apply(this, arguments); try { if (c && c.d) { const ord = this._ord || this.order(); if (c.player || ord.indexOf(c) < 6) e53Com(this, 'out', { a: c.d.name, why: String(why || '').toLowerCase() }); } } catch (e) { } return r; }; })(Race.prototype.retire);
hxChain('onLap', (race, c) => { try { if (c.finished && !race.e53win && (race._ord || race.order())[0] === c) { race.e53win = 1; e53Com(race, 'win', { a: c.d.name }); } } catch (e) { } });

// ================= RADIO LEAKS =================
// from 2010, some team radio is broadcast. When you box from the radio, the car behind may hear it and cover; and now
// and then you hear a rival's call a lap before he makes it
radioAction = (function (prev) { return function (race, id, act) {
  const r = prev.apply(this, arguments);
  try { if (e53on('e53Leak') && act === 'box' && race.G.year >= 2010 && race.G === G) { const R = race.radio.find(x => x.id === id), c = R && race.cars.find(x => x.d.id === R.d); if (c && Math.random() < 0.35) {
    const ord = race._ord || race.order(), b = ord[ord.indexOf(c) + 1]; race.msg(`📻 Broadcast: your call to box ${c.d.code} went out on the world feed`, true);
    if (b && !b.player && b.auto && e2Gap(race, c, b) < 3 && Math.random() < 0.5) { b.pitReq = b.pitReq || race.slick(b, race.laps - b.laps) || b.tyre; race.msg(`📻 ${b.d.code}'s team heard it and calls him in to cover`, true); } } } } catch (e) { }
  return r;
}; })(radioAction);
hxChain('onLap', (race, c) => {
  try { if (!e53on('e53Leak') || race.G.year < 2010 || race.G !== G || c.player || !recOf(c).plan || recOf(c).plan.next !== 1 || recOf(c).leakLap === c.laps) return; recOf(c).leakLap = c.laps;
    const me = race.cars.find(x => x.player && !x.out && Math.abs(x.dist - c.dist) < race.L * 0.08); if (me && Math.random() < 0.2) race.msg(`📻 Broadcast: ${c.d.code}'s engineer — "Box next lap, ${TYRES[(recOf(c).plan.comps && recOf(c).plan.comps[0]) || 'M'].name.toLowerCase()}s"`, true); } catch (e) { }
});

// ================= RACE SCREEN AND CARDS =================
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE) return r; const cv = document.getElementById('cv'), host = cv && cv.parentNode; if (!host) return r;
    if (e53on('e53Map') && RACE.e52) { let b = document.getElementById('e53mb'); if (!b) { b = document.createElement('button'); b.id = 'e53mb'; b.className = 'sm'; b.dataset.a = 'e53map'; b.textContent = '🌧️ Rain'; b.style.cssText = 'position:absolute;right:86px;top:8px;z-index:6'; host.appendChild(b); }
      const show = E53_MAP || (RACE.wet > 0.03 && !RACE.e53hide); let o = document.getElementById('e53m');
      if (show) { if (!o) { o = document.createElement('div'); o.id = 'e53m'; o.style.cssText = 'position:absolute;left:8px;top:56px;z-index:6'; host.appendChild(o); } if (!RACE._e53mT || RACE.t - RACE._e53mT > 2) { o.innerHTML = e53RainMap(); RACE._e53mT = RACE.t; } } else if (o) o.remove(); }
    if (e53on('e53Com') && RACE.e53com && RACE.e53com.length) { let o = document.getElementById('e53c'); if (!o) { o = document.createElement('div'); o.id = 'e53c'; o.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:8px;z-index:6;max-width:60%;background:rgba(0,0,0,.65);padding:3px 10px;border-radius:4px;font-style:italic'; o.className = 'small'; host.appendChild(o); } const L = RACE.e53com[0]; o.textContent = RACE.t - L.t < 12 ? `🎙️ ${L.s}` : ''; o.style.display = o.textContent ? '' : 'none'; }
    if (e53on('e53Bias')) { const me = RACE.cars.filter(c => c.player && !c.out && !c.finished); let o = document.getElementById('e53bbx'); if (me.length) { if (!o) { o = document.createElement('div'); o.id = 'e53bbx'; o.style.cssText = 'position:absolute;right:8px;bottom:8px;z-index:6;background:rgba(10,12,18,.85);padding:3px 6px;border-radius:4px'; o.className = 'small'; host.appendChild(o); }
      const h = me.map(c => `<div class="row" style="gap:3px">${esc(c.d.code)} bias <b>${recOf(c).bias.toFixed(1)}%</b> <span class="mut">(best ${e53BiasOpt(RACE, c).toFixed(1)})</span><button class="sm" data-a="e53bb" data-d="${c.d.id}" data-v="-0.5">−</button><button class="sm" data-a="e53bb" data-d="${c.d.id}" data-v="0.5">+</button></div>`).join(''); if (o.innerHTML !== h) o.innerHTML = h; } else if (o) o.remove(); }
  } catch (e) { }
  return r;
}; })(updateRaceUI);
wkQuali = (function (prev) { return function (key) { const h = prev.apply(this, arguments); try { const y = G.year; if (!e53on('e53QMode') || y < 2014 || y > 2020 || !WK || G.spectator) return h;
  return `<div class="card"><h3>⚡ Qualifying engine mode</h3><div class="small mut">About 0.25 s a lap in qualifying, at the cost of some power-unit life.</div>${qMine().map(e => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(e.d.name)}</span><button class="sm ${e53QM(e) ? 'on' : ''}" data-a="e53qm" data-d="${e.d.id}">${e53QM(e) ? 'Quali mode on' : 'Quali mode off'}</button></div>`).join('')}</div>` + h; } catch (er) { return h; } }; })(wkQuali);
hqCarCards(() => e53PersCard() + e53SponCard());
['e53pers', 'e53map', 'e53qm', 'e53bb', 'e53offer', 'e53sp'].forEach(k => E14_OK.add(k));
// ----------------------------------------------------------------- [section: 5.4]
// ===================== RACE ENGINE 5.4 =====================
//  · One state record per car: c.rec — every engine value of a car under one name, read and written in one place
//  · Strategists who learn: undercut strength and Safety Car odds remembered through the season and by circuit
//  · Team orders by era: open before 2002, banned (coded messages, fines) 2002–10, allowed again from 2011; AI teams too
//  · Pit crew practice: light / normal / heavy practice between races, fatigue, fumbles under pressure
//  · Drying by sector: open, windy sectors dry first; sheltered ones stay wet
//  · Parc fermé by era: free race set-up before 2003; from 2003 parc fermé with the "change in climatic conditions" release
//  · Sponsor targets: season deals with targets and bonuses
//  · Driver of the Day: a fan vote from 2016, a press vote before
//  · Archive-style replays: highlight replays styled like each era's footage
//  · Team principals' war of words: rival bosses answer you in the media
Object.assign(SIM_DEF, { e54Rec: true, e54Learn: true, e54Ord: true, e54Crew: true, e54Dry: true, e54Pf: true, e54SpT: true, e54Dotd: true, e54Arch: true, e54War: true });
SIM_UI.push(['Race engine 5.4', [['e54Rec', 'One state record per car', 'bool'], ['e54Learn', 'Strategists who learn', 'bool'], ['e54Ord', 'Team orders by era', 'bool'],
  ['e54Crew', 'Pit crew practice', 'bool'], ['e54Dry', 'Drying by sector', 'bool'], ['e54Pf', 'Parc fermé by era', 'bool'], ['e54SpT', 'Sponsor targets', 'bool'],
  ['e54Dotd', 'Driver of the Day', 'bool'], ['e54Arch', 'Archive-style replays', 'bool'], ['e54War', "Team principals' war of words", 'bool']]]);
const e54on = simOn;
const e54R = key => e9Mulberry(e9HashU('e54:' + key))();
const e54Era = y => (y >= 2002 && y <= 2010) ? 'banned' : y >= 2011 ? 'open' : 'old';

// ================= ONE STATE RECORD PER CAR =================
// c.rec is the car's single state record. Each field has one name and one place it is read and written; the
// older layers' storage sits behind it, and everything new in 5.4 lives in it (saved with the car as c.e54).
// Since 5.5 the record itself (rec.js) holds the values; e54Rec and e54Data stay as names for older code.
const e54Rec = c => c ? recOf(c) : null;
function e54Data(c) { const R = recOf(c); if (R.stopLaps === undefined) { R.passes = 0; R.stopLaps = []; R.services = []; R.lap1Pos = null; R.order = null; R.passT = null; } return R; }
coreOf = (function (prev) { return function (c) { if (!e54on('e54Rec') || !c) return prev.apply(this, arguments); return Object.assign(prev.apply(this, arguments), recOf(c).snap()); }; })(coreOf);
function e54State(race) { return race.cars.map(c => e54Rec(c).snap()); } // the whole race as one list of records
hxChain('raceInit', race => { race.cars.forEach(c => { e54Data(c); }); race.e54 = { sc: 0, ord: false, inv: 0 }; });
hxChain('onLap', (race, c, n) => { if (!race.e54) race.e54 = { sc: 0, ord: false, inv: 0 }; const R = e54Data(c); const ord = race._ord || race.order(); if (n === 1 && R.lap1Pos == null) R.lap1Pos = ord.indexOf(c) + 1; if (race.sc || race.vsc) race.e54.sc = 1;
  if (c.lastPassT != null && c.lastPassT !== R.passT) { R.passT = c.lastPassT; R.passes++; } });
hxChain('onPit', (race, c) => { e54Data(c).stopLaps.push(c.laps); });

// ================= STRATEGISTS WHO LEARN =================
// after each race every strategist looks at what worked: did the cars that stopped early gain places (the undercut),
// and was there a Safety Car? They remember it for the season and for the next visit to that circuit.
const E54_RATE = { aggressive: 0.45, balanced: 0.3, cautious: 0.2 };
function e54L(G0) { const L = G0.e54L || (G0.e54L = { y: G0.year, team: {}, trk: {} }); if (L.y !== G0.year) { L.y = G0.year; Object.values(L.team).forEach(m => { m.uc *= 0.4; m.sc *= 0.5; m.n = 0; }); } return L; }
function e54Learnt(G0, tid, trk) { if (!e54on('e54Learn') || !G0) return { uc: 0, sc: 0.4 }; const L = e54L(G0), m = L.team[tid] || { uc: 0, sc: 0.4 }, k = trk && L.trk[trk] && L.trk[trk][tid];
  return k ? { uc: m.uc * 0.5 + k.uc * 0.5, sc: m.sc * 0.4 + k.sc * 0.6 } : { uc: m.uc, sc: m.sc }; }
function e54LearnAdj(race, c) { if (!e54on('e54Learn') || !race || !race.G || !c || !c.t) return { spen: 0, margin: 0 }; const k = e54Learnt(race.G, c.t.id, race.track && race.track.id);
  return { spen: -clamp(k.uc, -1, 1) * 0.5, margin: clamp(k.sc - 0.4, -0.4, 0.6) * 0.25 }; }
function e54Corr(a, b) { const n = a.length; if (n < 5) return 0; const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let sab = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return sa && sb ? sab / Math.sqrt(sa * sb) : 0; }
function e54LearnRace(G0, race) {
  if (!e54on('e54Learn') || !race || !race.cars || race.sprint) return; const L = e54L(G0), f = [], g = [];
  (race.result || []).forEach(r => { const D = r.c && recOf(r.c); if (!D || r.out || !D.stopLaps || !D.stopLaps.length || D.lap1Pos == null) return; f.push(D.stopLaps[0] / Math.max(1, race.laps)); g.push(D.lap1Pos - r.pos); });
  const uc = clamp(-e54Corr(f, g) * 1.5, -1, 1), sc = race.e54 && race.e54.sc ? 1 : 0, trk = race.track && race.track.id;
  Object.values(G0.teams).forEach(t => { const rate = E54_RATE[e53Pers(G0, t.id)] || 0.3, m = L.team[t.id] || (L.team[t.id] = { uc: 0, sc: 0.4, n: 0 });
    if (f.length >= 5) m.uc += rate * (uc - m.uc); m.sc += rate * 0.6 * (sc - m.sc); m.n++;
    if (trk) { const T = L.trk[trk] || (L.trk[trk] = {}); const k = T[t.id] || (T[t.id] = { uc: 0, sc: 0.4 }); if (f.length >= 5) k.uc = k.uc * 0.5 + uc * 0.5; k.sc = k.sc * 0.5 + sc * 0.5; } });
  L.last = { trk, uc, sc, n: f.length };
}
function e54LearnCard() { if (!e54on('e54Learn') || !G || !G.player) return ''; const L = e54L(G), m = L.team[G.player] || { uc: 0, sc: 0.4, n: 0 };
  const w = v => v > 0.35 ? 'strong' : v > 0.1 ? 'useful' : v < -0.35 ? 'poor (running long works better)' : v < -0.1 ? 'weak' : 'neutral';
  const tr = G.cal && G.cal[G.round] ? (TRACKS[G.cal[G.round]] || null) : null, nx = tr && L.trk[tr.id] && L.trk[tr.id][G.player];
  return `<div class="card"><h3>📒 Strategist's notebook</h3><div class="small mut">Your strategist learns from every race: how well the undercut has worked and how often the Safety Car comes out. It shifts the timing of stops a little.</div>
  <div class="small" style="margin-top:4px">This season (${m.n} race${m.n === 1 ? '' : 's'}): undercut <b>${w(m.uc)}</b> · Safety Car expected <b>${Math.round(m.sc * 100)}%</b></div>${nx ? `<div class="small">Last visit to ${esc(tr.short || tr.name || '')}: undercut <b>${w(nx.uc)}</b> · Safety Car <b>${Math.round(nx.sc * 100)}%</b></div>` : ''}</div>`; }

// ================= TEAM ORDERS BY ERA =================
// before 2002: orders were open (a number one driver was often waved through late in a title year);
// 2002–2010: orders that change the result are banned, so they go out as coded messages and the stewards can fine the team;
// from 2011: allowed again and given openly. AI teams follow the same rules.
const E54_FINE = y => y < 2007 ? 1 : 0.1; // $M (Austria 2002 fine, Germany 2010 fine)
function e54Ahead(G0, a, b) { return (b.d.pts || 0) - (a.d.pts || 0); } // + if b is ahead in the drivers' standings
hxChain('onLap', (race, c, n) => { try {
  recOf(c).hold = null; if (!e54on('e54Ord') || c.out || c.finished || c.player || race.sc || race.vsc || race.sprint) return; const G0 = race.G, y = G0.year, left = race.laps - n, era = e54Era(y);
  const ord = race._ord || race.order(), i = ord.indexOf(c), b = ord[i + 1]; if (!b || b.t.id !== c.t.id || b.player || b.out) return;
  const gap = (c.dist - b.dist) / (race.L / Math.max(1, b.curLT));
  if (left <= 5 && gap < 1.0 && era !== 'banned') { recOf(c).hold = b.d.id; } // hold position: teammates don't fight in the last laps
  const late = G0.cal && G0.round >= G0.cal.length * 0.55, lead = e54Ahead(G0, c, b);
  race.e54.cand = (race.e54.cand || 0) + (gap < 2 && left <= 20 ? 1 : 0); if (late && lead >= 12 && gap < 1.5 && left > 2 && left <= 15 && !recOf(c).yielded) {
    if (era === 'banned') { if (e54R(c.d.id + ':cd:' + G0.round + ':' + y) < 0.3) { recOf(c).yielded = 1; c.yieldTo = b.d.id; c.yieldLap = c.laps; recOf(c).yieldFor = b.d.id; race.e54.inv = race.e54.inv || (e54R('inv' + c.t.id + G0.round) < 0.25 ? c.t.id : 0);
      race.msg(`📻 ${c.t.name}: "${b.d.name.split(' ').pop()} is faster than you." ${c.d.code} lets ${b.d.code} through`, false); } }
    else { recOf(c).yielded = 1; c.yieldTo = b.d.id; c.yieldLap = c.laps; recOf(c).yieldFor = b.d.id; race.msg(`📻 Team orders at ${c.t.name}: ${c.d.code} lets ${b.d.code} through`, false); }
  } } catch (e) { } });
hxMul('passMul', (m, race, c, ahead) => { try {
  if (e54on('e54Ord') && ahead && !c.player && !ahead.player && ahead.t.id === c.t.id) { if (recOf(ahead).yieldFor === c.d.id && ahead.yieldTo === c.d.id) return Infinity; if (recOf(ahead).hold === c.d.id && m !== Infinity && ahead.curLT - c.curLT < 0.6) m *= 0.15; }
  if (e54on('e54War') && G && G.e54war && G.e54war.tension >= 50 && ahead && race.G === G && ((c.player && ahead.t.id === G.e54war.team) || (ahead.player && c.t.id === G.e54war.team)) && m !== Infinity) m *= 1.08;
} catch (e) { } return m; });
teamOrderSwap = (function (prev) { return function (race) { const r = prev.apply(this, arguments); try {
  if (r === 'ok' && e54on('e54Ord') && e54Era(race.G.year) === 'banned') { const mine = race.order().filter(c => c.player && !c.out && !c.finished), a = mine[0], b = mine[1];
    if (a && b) race.msg(`📻 Coded message to ${a.d.code}: "${b.d.name.split(' ').pop()} is faster than you. Can you confirm you understood that message?"`, true);
    race.e54.mine = 1; } } catch (e) { } return r; }; })(teamOrderSwap);
function e54OrdersAfter(G0, race) { if (!e54on('e54Ord') || !race || !race.e54) return; const y = G0.year;
  const hit = tid => { const t = G0.teams[tid]; if (!t) return; const f = E54_FINE(y) * (y < 1990 ? 0.2 : 1); t.money = (t.money || 0) - f;
    news(G0, `⚖️ Stewards: ${t.name} fined ${fmtM(f)} for team orders that changed the result (banned 2002–2010)`); };
  if (race.e54.mine && G0.player && e54R('pinv' + G0.round + y) < 0.35) hit(G0.player); else if (race.e54.mine && G0.player) news(G0, '📻 The stewards looked at your team radio but took no action');
  if (race.e54.inv) hit(race.e54.inv); }
function e54OrdCard() { if (!e54on('e54Ord') || !G) return ''; const y = G.year, e = e54Era(y);
  return `<div class="card"><h3>📻 Team orders in ${y}</h3><div class="small">${e === 'banned' ? 'Banned: orders that change the result are against the rules (2002–2010). A swap goes out as a coded message, and the stewards may fine the team.' : e === 'open' ? 'Allowed (since 2011): you can swap your cars or tell them to hold position.' : 'Allowed: before 2002 teams gave orders openly, and a number one driver was often waved through late in a title year.'}</div><div class="small mut" style="margin-top:3px">AI teams follow the same rules: late in the season they let a teammate who is ahead in the title race through, and their cars hold position in the last laps.</div></div>`; }

// ================= PIT CREW PRACTICE =================
// between races each crew practises: light (cheaper, slowly loses the edge), normal or heavy (faster stops, costs money,
// and three heavy weeks in a row tire the crew). Under pressure — fighting for the podium or with a rival close
// behind — a crew can fumble.
const E54_PR = { light: { n: 'Light', p: 0, cost: -0.05 }, normal: { n: 'Normal', p: 1, cost: 0 }, heavy: { n: 'Heavy', p: 2.5, cost: 0.15 } };
function e54Crew(G0, tid) { const S = G0.e54crew || (G0.e54crew = {}); const s = S[tid]; if (!s || s.y !== G0.year) S[tid] = { y: G0.year, pts: 0, r: 0, run: 0, lvl: s ? s.lvl : 'normal' }; return S[tid]; }
function e54CrewBonus(G0, tid) { const s = e54Crew(G0, tid); return clamp((s.pts - s.r) * 0.012, -0.25, 0.3); } // s vs a crew on normal practice
function e54CrewAfter(G0) { if (!e54on('e54Crew')) return; Object.values(G0.teams).forEach(t => { const s = e54Crew(G0, t.id), L = E54_PR[t.id === G0.player ? s.lvl : 'normal'] || E54_PR.normal;
  s.pts += L.p; s.r += 1; s.run = s.lvl === 'heavy' && t.id === G0.player ? s.run + 1 : 0; if (t.id === G0.player && L.cost) t.money = (t.money || 0) - L.cost * (G0.year < 1980 ? 0.2 : G0.year < 2000 ? 0.6 : 1); }); }
{ const prev = XPH.pitService; XPH.pitService = function (race, c) { let s = prev ? prev.apply(this, arguments) : undefined; try {
  if (!e54on('e54Crew') || s == null || !c.t) return s; const cr = e54Crew(race.G, c.t.id); s = Math.max(1.8, s - e54CrewBonus(race.G, c.t.id));
  const ord = race._ord || race.order(), i = ord.indexOf(c), b = ord[i + 1], close = b && !b.out && (c.dist - b.dist) / (race.L / Math.max(1, b.curLT)) < 2;
  const press = (i >= 0 && i < 3 ? 1 : 0) + (close ? 1 : 0) + (race.laps - c.laps < 15 ? 0.5 : 0), fat = 1 + 0.12 * Math.max(0, (cr.run || 0) - 2), rate = e3Crew(race.G, c.t).r;
  if (press && Math.random() < 0.006 * press * fat * (1.5 - rate / 100)) { const x = rnd(1.5, 5); s += x; race.msg(`😬 ${c.d.code}'s crew fumbles under pressure — ${x.toFixed(1)}s lost`, c.player || c.fav || i < 6); }
  e54Data(c).services.push(+s.toFixed(2));
} catch (e) { } return s; }; }
A.e54crew = el => { const s = e54Crew(G, G.player); s.lvl = el.dataset.v; autosave(); render(); };
function e54CrewCard() { if (!e54on('e54Crew') || !G || !G.player) return ''; const s = e54Crew(G, G.player), b = e54CrewBonus(G, G.player);
  return `<div class="card"><h3>🔧 Pit crew practice</h3><div class="small mut">Between races. Heavy practice makes stops quicker but costs money, and after three heavy weeks in a row the crew gets tired and fumbles more under pressure.</div><div class="row small" style="gap:4px;margin:4px 0">${Object.entries(E54_PR).map(([k, p]) => `<button class="sm ${s.lvl === k ? 'on' : ''}" data-a="e54crew" data-v="${k}">${p.n}</button>`).join('')}</div><div class="small">Against a crew on normal practice: <b>${b >= 0 ? '−' : '+'}${Math.abs(b).toFixed(2)} s</b> a stop${s.run > 2 ? ' · <span style="color:#EAB308">crew tired</span>' : ''}</div></div>`; }

// ================= DRYING BY SECTOR =================
// each sector has its exposure (sun and wind, or shade under trees). As the track dries, exposed sectors dry first.
function e54Exp(race) { if (race.e54exp) return race.e54exp; const t = race.track && race.track.id || 'x'; return race.e54exp = [0, 1, 2].map(i => 0.25 + e54R(t + ':exp' + i) * 0.75); }
hxChain('onLap', (race, c) => { try { const E = race.e4; if (!e54on('e54Dry') || !E || !E.sec || c.out) return; const ord = race._ord || race.order(); if (ord[0] !== c) return;
  if (!(race.wet > 0.03 && race.wet < (E.wetPeak || 0) - 0.05)) return; const X = e54Exp(race), avg = (X[0] + X[1] + X[2]) / 3, wind = (race.e52 && race.e52.wind && +race.e52.wind.v) || 4, k = 0.25 * (1 + wind / 12);
  for (let i = 0; i < 3; i++) { const tgt = clamp((avg - X[i]) * 0.45, -0.2, 0.2); E.sec[i] += (tgt - E.sec[i]) * Math.min(0.8, k); }
  if (!race.e54dryA && race.wet < (E.wetPeak || 0) - 0.12) { race.e54dryA = 1; const dr = X.indexOf(Math.max(...X)), wt = X.indexOf(Math.min(...X)); race.msg(`🌤️ Sector ${dr + 1} is drying fastest (open and windy); sector ${wt + 1}${X[wt] < 0.45 ? ', in the shade,' : ''} stays wet longest`, true); }
} catch (e) { } });

// ================= PARC FERMÉ BY ERA =================
// before 2003 the race set-up was free: chosen after qualifying (from the morning warm-up, in its years) with no penalty.
// From 2003 the qualifying set-up is kept, unless the FIA declares a change in climatic conditions — then teams may adjust.
function e54PfEra(y) { return y >= 2003 ? 'pf' : 'free'; }
function e54Climatic(W) { if (!W) return false; const qWet = (W.quali || 0) > 0.15, rWet = (W.start || 0) > 0.25; return qWet !== rWet; }
if (A.e4pf) { const _pf = A.e4pf; A.e4pf = function (el) { try { if (e54on('e54Pf') && WK && WK.stage === 'grid' && (G.year < 2003 || (WK.weather && e54Climatic(WK.weather)))) { WK.pfSet = WK.pfSet || {}; WK.pfSet[el.dataset.d] = el.dataset.v; if (WK.pfPit) delete WK.pfPit[el.dataset.d]; render(); return; } } catch (e) { } return _pf.apply(this, arguments); }; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try {
  if (e54on('e54Pf') && G0 && G0.year >= 1970 && G0.year < 2003 && o && !o.quali && c && c.d && WK && WK.entries && WK.stage !== 'fp' && typeof e4('e4Parc') !== 'undefined' && e4('e4Parc')) lt += e4PfDelta(e4PfOf(c), o.wet || 0);
} catch (e) { } return lt; }; })(lapTimeFor);
function e54PfCard() { if (!e54on('e54Pf') || !G || !WK || G.spectator) return ''; const y = G.year, era = e54PfEra(y), cc = era === 'pf' && WK.weather && e54Climatic(WK.weather);
  const btns = (era === 'free' && y >= 1970) || cc ? myEntries().map(e => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(e.d.name)}</span>${Object.entries(E4_PF).map(([k, n]) => `<button class="sm ${e4PfOf(e) === k ? 'on' : ''}" data-a="e4pf" data-d="${e.d.id}" data-v="${k}">${n}</button>`).join('')}</div>`).join('') : '';
  return `<div class="card"><h3>🔒 Parc fermé in ${y}</h3><div class="small">${era === 'free' ? `No parc fermé yet (it starts in 2003): the race set-up is chosen after qualifying${y >= 1981 ? ', checked in the morning warm-up,' : ''} and can be changed freely.` : cc ? 'The FIA has declared a <b>change in climatic conditions</b>: teams may change the set-up for the race without starting from the pit lane.' : 'The set-up used in qualifying is kept for the race. Changing it means starting from the pit lane.'}</div>${btns}</div>`; }

// ================= SPONSOR TARGETS =================
const E54_SPN = ['Halcyon Oils', 'Vantor Watches', 'Nordline Telecom', 'Brightwell Bank', 'Kestrel Air', 'Solenne Fragrance', 'Arcadia Tyres', 'Meridian Logistics', 'Pinecrest Beverages', 'Orbis Computing'];
function e54SpT(G0) { if (!G0 || !G0.player) return null; let S = G0.e54spt; if (S && S.y === G0.year) return S;
  const T = Object.values(G0.teams), sc = t => { try { return carScore(G0, t, null); } catch (e) { return 75; } }, rk = T.slice().sort((a, b) => sc(b) - sc(a)).findIndex(t => t.id === G0.player), n = G0.cal ? G0.cal.length : 16;
  const share = rk < 2 ? 0.85 : rk < 4 ? 0.6 : rk < 6 ? 0.35 : 0.15, era = G0.year < 1980 ? 0.2 : G0.year < 2000 ? 0.6 : 1, pick = i => E54_SPN[Math.floor(e54R(G0.player + G0.year + ':sp' + i) * E54_SPN.length)];
  const deals = [{ n: pick(0), k: 'pts', tgt: Math.max(2, Math.round(n * share * 1.4)), b: 3 * era }, rk < 4 ? { n: pick(1), k: 'pod', tgt: Math.max(1, Math.round(n * (rk < 2 ? 0.5 : 0.15))), b: 2 * era } : { n: pick(1), k: 'fin', tgt: Math.round(n * 0.7), b: 1.5 * era }];
  if (e53on('e53Spon')) deals.push({ n: pick(2), k: 'app', tgt: Math.round(n * 0.4), b: 1 * era });
  deals.forEach((d, i) => { let k = E54_SPN.indexOf(d.n); while (deals.some((x, j) => j < i && x.n === d.n)) { k = (k + 1) % E54_SPN.length; d.n = E54_SPN[k]; } d.got = 0; d.paid = false; });
  return G0.e54spt = { y: G0.year, deals }; }
const E54_SPK = { pts: 'points finishes', pod: 'podiums', fin: 'both cars finishing', app: 'sponsor days' };
function e54SpAfter(G0, race) { if (!e54on('e54SpT') || !G0.player || !race || race.sprint) return; const S = e54SpT(G0); if (!S) return; const PT = (G0.rules && G0.rules.points) || POINTS, mine = (race.result || []).filter(r => r.c.t.id === G0.player), me = G0.teams[G0.player];
  S.deals.forEach(d => { if (d.paid) return; if (d.k === 'pts') d.got += mine.filter(r => !r.out && r.pos <= PT.length).length; else if (d.k === 'pod') d.got += mine.filter(r => !r.out && r.pos <= 3).length; else if (d.k === 'fin') d.got += mine.length && mine.every(r => !r.out) ? 1 : 0;
    else if (d.k === 'app') d.got += Object.values(G0.drivers).filter(x => x.team === G0.player && e53Sp(x) === 'sponsor').length;
    if (d.got >= d.tgt) { d.paid = true; if (me) me.money += d.b; news(G0, `💰 ${d.n} target met (${d.tgt} ${E54_SPK[d.k]}): bonus ${fmtM(d.b)}`); } });
  if (G0.cal && G0.round + 1 >= G0.cal.length) S.deals.filter(d => !d.paid).forEach(d => news(G0, `📉 ${d.n} target missed (${d.got} of ${d.tgt} ${E54_SPK[d.k]}): no bonus, and the sponsor won't renew`)); }
function e54SpCard() { if (!e54on('e54SpT') || !G || !G.player) return ''; const S = e54SpT(G); if (!S) return '';
  return `<div class="card"><h3>🎯 Sponsor targets ${G.year}</h3>${S.deals.map(d => `<div class="small" style="margin-top:3px"><b>${esc(d.n)}</b>: ${d.tgt} ${E54_SPK[d.k]} → ${fmtM(d.b)} bonus <span class="mut">(${Math.min(d.got, d.tgt)}/${d.tgt}${d.paid ? ' · paid ✓' : ''})</span><div class="bar"><i style="width:${Math.round(100 * Math.min(1, d.got / d.tgt))}%"></i></div></div>`).join('')}</div>`; }

// ================= DRIVER OF THE DAY =================
// from 2016 a fan vote; before, a press vote for the driver of the race. Places gained, passes, the result and the
// fans' favourites decide it.
function e54Dotd(G0, race) { if (!e54on('e54Dotd') || !race || !race.result || race.sprint) return null; const fan = G0.year >= 2016, M = G0.e18media;
  const rows = race.result.map(r => { const c = r.c, D = recOf(c), gain = r.out ? -4 : (r.grid || r.pos) - r.pos; let s = gain * 0.55 + (D.passes || 0) * 0.25 + (r.out ? 0 : r.pos === 1 ? 2 : r.pos <= 3 ? 1 : 0) + (e54R(c.d.id + ':dd:' + G0.round + G0.year) - 0.5) * 2;
    if (fan && c.t.id === G0.player && M) s += (M.fans - 50) / 25; if (fan) s += ((c.d.pop || c.d.rating || 80) - 80) / 15; return { id: c.d.id, name: c.d.name, team: c.t.id, s }; });
  const ex = rows.map(r => Math.exp(r.s / 1.7)), tot = ex.reduce((a, b) => a + b, 0); rows.forEach((r, i) => r.v = ex[i] / tot * 100); rows.sort((a, b) => b.v - a.v);
  const top = rows.slice(0, 3).map(r => ({ id: r.id, name: r.name, team: r.team, v: +r.v.toFixed(1) })), D = { fan, top }; race.e54dotd = D;
  (G0.e54dotd = G0.e54dotd || []).push({ y: G0.year, r: G0.round, id: top[0].id }); if (G0.e54dotd.length > 200) G0.e54dotd.shift();
  const d = G0.drivers[top[0].id]; if (d) { if (d.team === G0.player) d.morale = clamp((d.morale || 70) + 2, 0, 100); news(G0, `🗳️ ${fan ? 'Driver of the Day' : 'Driver of the race (press vote)'}: ${d.name} (${top[0].v.toFixed(0)}%)`); if (d.team === G0.player) e18Media(G0, `📰 ${d.name} is voted ${fan ? 'Driver of the Day' : 'driver of the race'}`, 1); }
  return D; }

// ================= TEAM PRINCIPALS' WAR OF WORDS =================
// after your press conference answers, the boss of your closest rival answers back. You can fire back, stay calm or
// ignore it. Tension makes battles between the two teams a little fiercer; too much and the FIA steps in.
const E54_WAR = { bold: ['"Let them talk. We answer on the track."', '"Big words. We\'ll see who\'s ahead in Abu Dhabi."'], deflect: ['"Excuses don\'t win races."', '"Blaming the stewards? Look closer to home."'], humble: ['"A good team. We respect them — and we\'ll beat them."'] };
function e54Rival(G0) { const T = Object.values(G0.teams), me = G0.teams[G0.player]; if (!me) return null; return T.filter(t => t.id !== G0.player).sort((a, b) => Math.abs((a.pts || 0) - (me.pts || 0)) - Math.abs((b.pts || 0) - (me.pts || 0)))[0]; }
function e54War(G0) { const W = G0.e54war || (G0.e54war = { team: null, tension: 10, list: [], pend: null }); return W; }
if (A.e52press) { const _p = A.e52press; A.e52press = function (el) { const v = el && el.dataset && el.dataset.v; const r = _p.apply(this, arguments); try {
  if (e54on('e54War') && G && G.player && v) { const W = e54War(G), t = e54Rival(G); if (t) { if (W.team !== t.id) { W.team = t.id; W.tension = 10; } const TP = e55Boss(G, t.id); if (TP) { e55Feel(G, t.id, v === 'bold' ? TP.T.bold : v === 'deflect' ? -4 : 4, v === 'bold' ? 'your big words' : v === 'deflect' ? 'your excuses' : 'your kind words'); if (e54R(t.id + G.round + v + 'spk') > TP.T.speak[v === 'humble' ? 1 : 0]) { news(G, `🤐 The ${t.name} team boss has no comment`); autosave(); render(); return r; } } const L = TP ? TP.T.q[v] || TP.T.q.humble : E54_WAR[v] || E54_WAR.humble, q = L[Math.floor(e54R(t.id + G.round + v) * L.length)];
    W.tension = clamp(W.tension + (v === 'bold' ? 18 : v === 'deflect' ? 12 : -6) * (TP ? TP.T.k : 1), 0, 100); W.pend = { t: t.id, q, r: G.round }; W.list.unshift({ y: G.year, r: G.round, s: `${t.name} boss: ${q}` }); W.list = W.list.slice(0, 12);
    news(G, `🗞️ The ${t.name} team boss answers back: ${q}`); autosave(); render(); } } } catch (e) { } return r; }; }
A.e54war = el => { const W = e54War(G), v = el.dataset.v, t = G.teams[W.team]; if (!W.pend || !t) return; if (e55Boss(G, t.id)) e55Feel(G, t.id, v === 'fire' ? -12 : v === 'calm' ? 8 : e55Boss(G, t.id).k === 'showman' ? -6 : 0, v === 'fire' ? 'you fired back' : v === 'calm' ? 'you stayed calm' : 'you ignored him');
  if (v === 'fire') { W.tension = clamp(W.tension + 12, 0, 100); e18Media(G, `📰 The war of words with ${t.name} goes on`, 1, 1); }
  else if (v === 'calm') { W.tension = clamp(W.tension - 12, 0, 100); e18Media(G, `📰 The team refuses to be drawn into a war of words with ${t.name}`, 0); }
  else W.tension = clamp(W.tension - 4, 0, 100);
  if (W.tension > 80 && e54R('fia' + G.round + G.year) < 0.5) { const f = G.year < 1990 ? 0.02 : 0.05; G.teams[G.player].money -= f; W.tension -= 25; news(G, `⚖️ The FIA warns both teams about their comments and fines you ${fmtM(f)} for bringing the sport into disrepute`); }
  W.pend = null; autosave(); render(); };
function e54WarCard() { if (!e54on('e54War') || !G || !G.player || !G.e54war || !G.e54war.team) return ''; const W = G.e54war, t = G.teams[W.team]; if (!t) return '';
  return `<div class="card"><h3>🗞️ War of words: ${esc(t.name)}</h3><div class="small">Tension <b>${Math.round(W.tension)}</b>/100${W.tension >= 50 ? ' — battles between the two teams get fiercer' : ''}${W.tension > 80 ? ' · the FIA is watching' : ''}</div><div class="bar"><i style="width:${Math.round(W.tension)}%"></i></div>${W.pend ? `<div class="small" style="margin-top:4px">${esc(t.name)} boss: <i>${esc(W.pend.q)}</i></div><div class="row" style="gap:4px;margin-top:4px"><button class="sm" data-a="e54war" data-v="fire">Fire back</button><button class="sm" data-a="e54war" data-v="calm">Stay calm</button><button class="sm" data-a="e54war" data-v="ignore">Ignore it</button></div>` : W.list.slice(0, 2).map(x => `<div class="small mut">R${x.r + 1}: ${esc(x.s)}</div>`).join('')}</div>`; }

// ================= ARCHIVE-STYLE REPLAYS =================
// replays look like each era's footage: black-and-white film (before 1968), faded colour film (to 1979), video tape
// (1980–96), standard definition 4:3 (1997–2007) and clean HD after.
function e54ArchStyle(y) { return y < 1968 ? 'bw' : y < 1980 ? 'film' : y < 1997 ? 'tape' : y < 2008 ? 'sd' : 'hd'; }
function e54Arch(cv, y) { const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, st = e54ArchStyle(y); if (st === 'hd' || !w || !h) return st;
  const off = e54Arch.off || (e54Arch.off = document.createElement('canvas')); off.width = w; off.height = h; const o = off.getContext('2d'); o.drawImage(cv, 0, 0);
  ctx.save(); ctx.filter = st === 'bw' ? 'grayscale(1) contrast(1.15) brightness(0.95)' : st === 'film' ? 'sepia(0.35) saturate(0.7) contrast(1.05)' : st === 'tape' ? 'saturate(1.25) blur(0.6px)' : 'blur(0.4px) saturate(0.9)';
  if (st === 'tape') { ctx.globalAlpha = 1; ctx.drawImage(off, 0, 0); ctx.globalAlpha = 0.25; ctx.filter = 'hue-rotate(40deg)'; ctx.drawImage(off, 2, 0); } else ctx.drawImage(off, 0, 0);
  ctx.restore(); ctx.save();
  if (st === 'bw' || st === 'film') { ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 140; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 140; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    if (Math.random() < 0.3) { ctx.strokeStyle = 'rgba(230,230,230,0.25)'; ctx.beginPath(); const x = Math.random() * w; ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 10, h); ctx.stroke(); }
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.04 + Math.random() * 0.04; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
  else if (st === 'tape') { ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let yy = 0; yy < h; yy += 3) ctx.fillRect(0, yy, w, 1); if (Math.random() < 0.06) { ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(0, Math.random() * h, w, 3); }
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(h / 22)}px "JetBrains Mono",ui-monospace,monospace`; ctx.fillText('▶ PLAY', 14, h / 22 + 12); }
  else if (st === 'sd') { const bw = Math.max(0, (w - h * 4 / 3) / 2); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, bw, h); ctx.fillRect(w - bw, 0, bw, h); }
  ctx.restore(); return st; }
drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (e54on('e54Arch') && REPLAY) { const cv = document.getElementById('cv'); if (cv && !cv.closest('#dk')) REPLAY.e54st = e54Arch(cv, (RACE && RACE.G && RACE.G.year) || G.year); } } catch (e) { } return r; }; })(drawRace);

// ================= AFTER THE RACE =================
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (race && !race.sprint) {
  try { e54LearnRace(G0, race); } catch (e) { } try { e54OrdersAfter(G0, race); } catch (e) { } try { e54CrewAfter(G0); } catch (e) { } try { e54SpAfter(G0, race); } catch (e) { } try { e54Dotd(G0, race); } catch (e) { }
  try { const W = G0.e54war; if (e54on('e54War') && W && W.team && !W.pend && W.tension >= 40 && G0.player && e54R('jab' + G0.round + G0.year) < (e55Boss(G0, W.team) ? e55Boss(G0, W.team).T.jab : 0.3)) { const t = G0.teams[W.team]; if (t) { const q = e55Boss(G0, W.team) ? e55Boss(G0, W.team).T.q.jab : '"They should worry about their own car."'; W.pend = { t: t.id, q, r: G0.round }; W.list.unshift({ y: G0.year, r: G0.round, s: `${t.name} boss: ${q}` }); news(G0, `🗞️ ${t.name} boss: ${q}`); } } } catch (e) { }
} } catch (e) { } return out; }; })(applyRaceResult);
hqCarCards(() => e54LearnCard() + e54OrdCard() + e54CrewCard() + e54SpCard() + e54WarCard());
['e54crew', 'e54war'].forEach(k => E14_OK.add(k));
// ----------------------------------------------------------------- [section: 5.5]
// ===================== RACE ENGINE 5.5 =====================
//  · Layers that read the record: see rec.js – 56 values from the 4.x and 5.x layers now live in recOf(c)
//  · Car sharing in the 1950s: a team's number one whose car fails can take over a teammate's car; the points are split
//  · Pit stop choreography: jacks, wheel guns and release, each with its own crew member and its own way to go wrong
//  · Track evolution through the weekend: rubber per sector from first practice to the race, rain, nights, support races
//  · Sponsor liveries: a title partner changes the car's colours on track, in the tables and in replays
//  · Rival strategists you can read: their habits from the calls you have seen, and what they'll likely do next
//  · Fan polls by era: letters, postcards, phone-ins, website votes and social media; and a rating for every race
//  · Archive commentary in replays: the era's commentary lines and on-screen graphics over each clip
//  · Team principal personalities: rival bosses with a temperament and a memory
//  · Crew strikes and travel trouble: late freight, missing parts, tired crews and strikes
const E55_L = [['e55Share', 'Car sharing in the 1950s'], ['e55Pit', 'Pit stop choreography'], ['e55Trk', 'Track evolution through the weekend'], ['e55Liv', 'Sponsor liveries'], ['e55Read', 'Rival strategists you can read'], ['e55Poll', 'Fan polls by era'], ['e55Com', 'Archive commentary in replays'], ['e55Boss', 'Team principal personalities'], ['e55Trav', 'Crew strikes and travel trouble']];
E55_L.forEach(([k]) => { SIM_DEF[k] = true; });
SIM_UI.push(['Race engine 5.5', E55_L.map(([k, n]) => [k, n, 'bool'])]);
const e55on = simOn;
const e55R = key => e9Mulberry(e9HashU('e55:' + key))();
const e55Std = race => race && !race.sprint && race.e2 && race.e2.std;
const e55EraM = y => y < 1980 ? 0.2 : y < 2000 ? 0.6 : 1; // money by era
const e55K = m => m < 0.1 ? `$${Math.round(m * 1000)}k` : fmtM(m);
const e55Card = (h, sub, body) => `<div class="card"><h3>${h}</h3>${sub ? `<div class="small mut">${sub}</div>` : ''}${body}</div>`;
hxChain('raceInit', race => { race.e55 = { lc: 0, lead: null, hits: [], cov: [], obs: {}, share: 0 }; });

// ================= CAR SHARING IN THE 1950S =================
// until 1957 a team could call a car in and put another driver in it. When the number one's car fails early enough and he
// isn't hurt, the team may take a lower-ranked teammate's car for him. The points are split between the drivers (hx.js).
const E55_HURT = /accident|crash|collision|wall|fire|barrier|spun|contact|injur|disq/i;
function e55Rank(G0, d) { return (d.titles || 0) * 6 + (d.pts || 0) * 0.5 + (d.pace || 75) + (d.craft || 75) * 0.3; }
function e55Donor(race, own) { // the running teammate who would give up his car
  const L = race.cars.filter(c => c !== own && c.t.id === own.t.id && !c.out && !c.finished && !(c.share && c.share.length) && !c.prevD); if (!L.length) return null;
  const c = L.sort((a, b) => e55Rank(race.G, a.d) - e55Rank(race.G, b.d))[0]; return e55Rank(race.G, c.d) < e55Rank(race.G, own.d) - 1.5 ? c : null;
}
hxChain('onLap', race => { try {
  if (!e55on('e55Share') || race.G.year > 1957 || race.laps < 15 || !e55Std(race) || !race.e55 || race.chequered) return;
  race.cars.forEach(own => { if (!own.out || own.e55chk || own.handed) return; own.e55chk = 1;
    if (E55_HURT.test(String(own.out)) || race.leaderLap < 2 || race.leaderLap > race.laps * 0.78 || race.cars.some(c => c.t.id === own.t.id && c.share && c.share.length)) return;
    const c = e55Donor(race, own); if (!c) return;
    if (own.player && !own.auto && race.G === G) { race.e55.ask = { own: race.cars.indexOf(own), c: race.cars.indexOf(c), lap: race.leaderLap }; race.msg(`🔄 ${own.d.name} is walking back to the pits. He could take over ${c.d.name}'s car`, true); return; }
    if (Math.random() < 0.35) e55Call(race, own, c); });
} catch (e) { } });
function e55Call(race, own, c) { recOf(c).shared = own.d.id; c.e55own = race.cars.indexOf(own); c.pitReq = c.pitReq || race.slick(c, race.laps - c.laps) || c.tyre; race.msg(`🔄 ${c.t.name} call in ${c.d.name}: ${own.d.name} will take over his car`, true); }
A.e55give = el => { const K = RACE && RACE.e55 && RACE.e55.ask; if (!K) return; const own = RACE.cars[K.own], c = RACE.cars[K.c]; RACE.e55.ask = null; if (el.dataset.v === 'yes' && own && c && own.out && !c.out && !c.finished) e55Call(RACE, own, c); try { updateRaceUI(); } catch (e) { } };
// there was no radio to ask you over in those years, so the choice is a bar on the race screen; it lapses after six laps
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { const R = RACE, K = R && R.e55 && R.e55.ask, dk = document.getElementById('dk'); let el = document.getElementById('e55ask'); const own = K && R.cars[K.own], c = K && R.cars[K.c];
  if (K && (R.done || c.out || c.finished || R.leaderLap > K.lap + 6)) R.e55.ask = null; if (!R || !R.e55 || !R.e55.ask || !dk) { if (el) el.remove(); return r; }
  if (!el || el.parentNode !== dk) { if (el) el.remove(); el = document.createElement('div'); el.id = 'e55ask'; el.innerHTML = `<span><b>${esc(own.d.name)}'s car is finished.</b> Give him ${esc(c.d.name)}'s car? The change costs about 20 seconds, and they share the points.</span><button data-a="e55give" data-v="yes" class="on">Give him the car</button><button data-a="e55give" data-v="no">Leave ${esc(c.d.name.split(' ').slice(-1)[0])} in</button>`; dk.appendChild(el); } } catch (e) { } return r; }; })(updateRaceUI);
// the retired car keeps a stand-in entry, so buttons and tables that look a driver up by name find the car he is racing now
function e55Hand(race, own, c) { const nd = own.d, old = c.d; c.prevD = (c.prevD || []).concat([{ d: old, laps: c.laps }]); c.d = nd; own.handed = true; own.e55d = nd.id; own.d = Object.assign({}, nd, { id: nd.id + '#out' }); if (own.fav) { own.fav = false; c.fav = true; } race.e55.share++; }
hxChain('onPit', (race, c) => { try { const id = c.rec && c.rec.shared; if (!id || c.prevD || !e55on('e55Share')) return; const own = race.cars[c.e55own]; if (!own || !own.out || own.handed) return; const lost = rnd(12, 26); c.pitT += lost; const was = c.d; e55Hand(race, own, c);
  race.msg(`🔄 ${was.name} hands his ${c.t.name} over to ${c.d.name} (${lost.toFixed(0)}s to change over). They share the points`, true); } catch (e) { } });
Race.prototype.finish = (function (prev) { return function () { try { if (!this.done) this.cars.forEach(o => { if (o.e55d && this.G.drivers[o.e55d]) { o.d = this.G.drivers[o.e55d]; o.e55d = null; } }); } catch (e) { } return prev.apply(this, arguments); }; })(Race.prototype.finish);

// ================= PIT STOP CHOREOGRAPHY =================
// the stop is a sequence: car up on the jacks, wheels changed (the slowest one decides), car down, release. Every crew
// member has a rating; each job can go wrong in its own way. The crew's average stop stays what the older models say.
const E55_JOBS = y => y < 1965 ? [['jack', 'Jack'], ['w', 'Left-side wheels'], ['w', 'Right-side wheels'], ['rel', 'Release']] : [['jack', 'Front jack'], ['jack', 'Rear jack'], ['w', 'Front-left gun'], ['w', 'Front-right gun'], ['w', 'Rear-left gun'], ['w', 'Rear-right gun'], ['rel', y < 2008 ? 'Lollipop' : 'Release lights']];
function e55Men(G0, t) { const S = G0.e55men || (G0.e55men = {}), y = G0.year; let s = S[t.id]; const J = E55_JOBS(y);
  if (!s || s.y !== y) { const r = e3Crew(G0, t).r, keep = s && s.r.length === J.length ? s.r : null; s = S[t.id] = { y, r: J.map((j, i) => Math.round(clamp(keep ? keep[i] * 0.7 + (r + (e55R(t.id + y + ':m' + i) - 0.5) * 22) * 0.3 : r + (e55R(t.id + y + ':m' + i) - 0.5) * 22, 30, 98))), f: s ? s.f : null }; }
  return s; }
const e55SvcFat = (G0, tid) => e55on('e55Trav') ? e55Fat(G0, tid) : 0;
{ const prev = XPH.pitService; XPH.pitService = function (race, c) { let s = prev ? prev.apply(this, arguments) : undefined; try {
  if (!e55on('e55Pit') || s == null || !c.t || !race.e55) return s;
  const y = race.G.year, J = E55_JOBS(y), M = e55Men(race.G, c.t), fat = e55SvcFat(race.G, c.t.id), avg = M.r.reduce((a, b) => a + b, 0) / M.r.length, base = Math.min(s, s < 8 ? s : 8 + (s - 8) * 0.25), W = base * 0.72, sd = 0.035 * base;
  const wi = J.map((j, i) => j[0] === 'w' ? W + gauss() * sd - (M.r[i] - avg) * 0.0009 * base * 3 : null), ws = wi.filter(v => v != null), mx = Math.max(...ws), slow = wi.indexOf(mx), exp = W + sd * (ws.length > 2 ? 1.03 : 0.56);
  const ji = J.map((j, i) => i).filter(i => J[i][0] === 'jack'), jack = base * 0.16 - ji.reduce((a, i) => a + M.r[i] - avg, 0) / ji.length * 0.002 * base * 0.5, ri = J.length - 1, rel = base * 0.12 - (M.r[ri] - avg) * 0.001 * base * 0.5;
  s += (mx - exp) + (jack - base * 0.16) + (rel - base * 0.12); const P = { jack, wheels: ws, rel, slow: J[slow][1], bad: null }, k = i => (1.6 - M.r[i] / 100) * (1 + fat / 120), me = c.player || c.fav;
  J.forEach((j, i) => { if (P.bad) return; const x = Math.random();
    if (j[0] === 'w' && x < 0.012 / ws.length * k(i)) { const l = rnd(3, 13); s += l; P.bad = [J[i][1], l]; race.msg(y < 1965 ? `🐢 ${c.d.code}: a wheel sticks on the ${J[i][1].toLowerCase().replace(' wheels', '')} — ${l.toFixed(1)}s lost` : `🐢 ${c.d.code}: the ${J[i][1].toLowerCase().replace(' gun', '')} nut is cross-threaded — ${l.toFixed(1)}s lost`, true); }
    else if (j[0] === 'jack' && x < 0.0016 * k(i)) { const l = rnd(2, 7); s += l; P.bad = [J[i][1], l]; race.msg(`🐢 ${c.d.code}: the ${J[i][1].toLowerCase()} slips and the car has to be lifted again — ${l.toFixed(1)}s lost`, me); }
    else if (j[0] === 'rel' && x < 0.004 * k(i)) { const l = rnd(0.8, 2.5); s += l; P.bad = [J[i][1], l]; if (me) race.msg(`🐢 ${c.d.code} is held too long at the release — ${l.toFixed(1)}s lost`, true); } });
  s = Math.max(1.8, s); P.s = +s.toFixed(2); recOf(c).stopParts = P; recOf(c).svc = s; } catch (e) { } return s; }; }
// the release man sends the car out into another car's path
hxChain('onPit', (race, c) => { try { if (!e55on('e55Pit') || !e55Std(race) || c.out) return; const M = e55Men(race.G, c.t), r = M.r[M.r.length - 1], x = race.cars.find(o => o !== c && o.t.id !== c.t.id && o.pitT > 0 && recOf(o).pitAt != null && Math.abs(race.t - recOf(o).pitAt) < 6); if (!x || Math.random() > 0.02 * (1.6 - r / 100) * (1 + e55SvcFat(race.G, c.t.id) / 120)) return;
  const P = recOf(c).stopParts; if (P && !P.bad) P.bad = [E55_JOBS(race.G.year).slice(-1)[0][1], 0]; race.msg(`🚨 ${c.d.code} is released into the path of ${x.d.code}`, true); x.pitT += rnd(0.5, 1.5);
  if (race.G.year >= 2004 && race.p3inv) race.p3inv.push({ c, other: x, why: 'UNSAFE RELEASE', what: 'UNSAFE RELEASE', at: race.t + rnd(60, 140), stage: 0, t0: race.t, fixed: 5 }); } catch (e) { } });
A.e55man = el => { const s = e55Men(G, G.teams[G.player]); s.f = s.f === +el.dataset.v ? null : +el.dataset.v; autosave(); render(); };
function e55PitAfter(G0) { if (!e55on('e55Pit') || !G0.player) return; const s = e55Men(G0, G0.teams[G0.player]); if (s.f != null && s.r[s.f] != null) { s.r[s.f] = Math.min(97, s.r[s.f] + 2); G0.teams[G0.player].money -= 0.04 * e55EraM(G0.year); } }
function e55PitCard() { if (!e55on('e55Pit') || !G || !G.player) return ''; const s = e55Men(G, G.teams[G.player]), J = E55_JOBS(G.year);
  return e55Card('🛞 Pit crew, job by job', `The slowest wheel decides the stop. Pick one job for extra training: +2 a race, ${e55K(0.04 * e55EraM(G.year))} each time.`, J.map((j, i) => `<div class="row small" style="margin-top:3px"><span class="sp">${j[1]}</span><span class="bar" style="width:90px"><i style="width:${s.r[i]}%"></i></span><b style="width:2em;text-align:right">${s.r[i]}</b><button class="sm ${s.f === i ? 'on' : ''}" data-a="e55man" data-v="${i}">${s.f === i ? 'Training' : 'Train'}</button></div>`).join('')); }

// ================= TRACK EVOLUTION THROUGH THE WEEKEND =================
// each sector starts green on Friday. Every session lays rubber, most where cars brake and turn; rain washes it off;
// nights bring dust (and road cars, on street circuits); support races add rubber of their own, which doesn't suit the
// Formula 1 tyre until a few laps have been run on it.
const E55_STREET = /mon|sgp|bak|jed|lvg|lbh|det|dal|phx|ade|val|mia|street/i;
const E55_SUP = y => y < 1967 ? null : y < 1985 ? ['Formula 2 and Formula 3', 0.03] : y < 2005 ? ['Formula 3000', 0.04] : y < 2017 ? ['GP2 and GP3', 0.05] : ['Formula 2 and Formula 3', 0.05];
function e55Trk(wk) { if (wk.e55trk) return wk.e55trk; const id = wk.track.id, st = E55_STREET.test(id + ' ' + (wk.track.name || '')); return wk.e55trk = { st, s: [0, 1, 2].map(i => (st ? 0 : 0.05) + e55R(id + ':g' + i) * 0.04), k: [0, 1, 2].map(i => 0.8 + e55R(id + ':r' + i) * 0.4), alien: 0, log: [] }; }
function e55TrkSess(wk, name, wet) { const T = e55Trk(wk), av = () => T.s.reduce((a, b) => a + b, 0) / 3, a0 = av(), evo = wk.track.evo != null ? wk.track.evo : 0.5, H = E55_SUP(G ? G.year : 2024), notes = [];
  if (wet > 0.3) { T.s = T.s.map((v, i) => clamp(v - 0.28 * wet / T.k[i], 0, 1)); T.alien *= 0.3; notes.push('rain washed rubber away'); }
  else { T.s = T.s.map((v, i) => clamp(v + (0.2 + (evo - 0.5) * 0.08) * T.k[i] * (T.st ? 1.15 : 1) * (1 - v * 0.35), 0, 1)); T.alien *= 0.5; }
  const last = name === 'FP3' || name === 'Qualifying' || name === 'FP2' || wk.sprint; if (last) { const n = T.st ? 0.09 : 0.035; T.s = T.s.map(v => clamp(v - n, 0, 1)); notes.push(T.st ? 'road traffic overnight' : 'dust overnight'); }
  if (H && e55R(wk.track.id + (G ? G.year : 0) + name) < (name === 'FP1' ? 0.4 : 0.75)) { T.s = T.s.map(v => clamp(v + (wet > 0.3 ? 0 : H[1]), 0, 1)); if (wet <= 0.3) { T.alien = Math.min(1, T.alien + 0.5); notes.push(H[0] + ' cars ran too'); } }
  wk.e11ev = av(); T.log.push({ n: name, d: +(av() - a0).toFixed(3), v: +av().toFixed(3), w: notes.join(', ') }); }
hxChain('raceInit', race => { try { if (!e55on('e55Trk') || !WK || race.G !== G || race.sprint || !WK.e55trk) return; const T = e55Trk(WK), a = T.s.reduce((x, y) => x + y, 0) / 3; race.e55trk = { d: T.s.map(v => v - a), alien: T.alien }; if (T.alien > 0.3) race.msg(`🛣️ Rubber from the support races doesn't suit these tyres: less grip in the opening laps`, false); } catch (e) { } });
hxVal('lapDelta', 0, (v, race, c) => { const T = race.e55trk; if (T && T.alien && race.leaderLap < 8 && race.wet < 0.1) v += 0.35 * T.alien * (1 - race.leaderLap / 8); return v; });
hxMul('speedMul', (m, race, c) => { const T = race.e55trk; if (T && race.wet < 0.1 && race.L) { const f = c.dist / race.L, i = Math.min(2, Math.max(0, Math.floor((f - Math.floor(f)) * 3))); m *= 1 + T.d[i] * 0.02; } return m; });
function e55TrkCard() { if (!e55on('e55Trk') || !WK || !WK.track) return ''; const T = e55Trk(WK), w = v => v < 0.25 ? 'green' : v < 0.5 ? 'some rubber' : v < 0.7 ? 'good grip' : 'well rubbered in';
  return e55Card('🛣️ Track this weekend', `${T.st ? 'Street circuit: very green on Friday, and road traffic takes some rubber off each night. ' : ''}Rubber by sector.`, T.s.map((v, i) => `<div class="row small" style="margin-top:3px"><span style="width:5em">Sector ${i + 1}</span><span class="bar sp"><i style="width:${Math.round(v * 100)}%"></i></span><span class="mut" style="width:11em;text-align:right;white-space:nowrap">${w(v)}</span></div>`).join('') + T.log.slice(-3).map(l => `<div class="small mut">${l.n}: ${l.d >= 0 ? 'faster' : 'slower'} by about ${Math.abs(l.d * 0.9).toFixed(2)} s a lap${l.w ? ` (${esc(l.w)})` : ''}</div>`).join('')); }

// ================= SPONSOR LIVERIES =================
// from 1968 (the first year of sponsor colours) you can sign a title partner for the season: money, but the car runs in
// their colours, and some fans mind. Teams beyond real history sign partners too.
const E55_PART = [['Halcyon Oils', '#C8102E', '#FFD100'], ['Vantor Watches', '#0B3D2E', '#D4AF37'], ['Nordline Telecom', '#5B2BE0', '#00E5FF'], ['Brightwell Bank', '#0A2463', '#F2F2F2'], ['Kestrel Air', '#F2F2F2', '#E4002B'], ['Solenne', '#D6336C', '#FFE3EC'], ['Meridian Logistics', '#E85D04', '#1B1B1B'], ['Pinecrest Beverages', '#1B7F3B', '#FFFFFF'], ['Orbis Computing', '#2B2D42', '#EF8354'], ['Castell Tobacco', '#111111', '#D4AF37'], ['Aurora Energy', '#7AC943', '#0B0C10'], ['Lumen Games', '#FF4FD8', '#16F2B3']];
const e55Rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), e55Far = (a, b) => { const x = e55Rgb(a), y = e55Rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
function e55LivOffers(G0, tid) { const y = G0.year, others = Object.values(G0.teams).filter(t => t.id !== tid).map(t => t.color), rk = Object.values(G0.teams).sort((a, b) => { try { return carScore(G0, b, WK && WK.track || { df: 0.5, pw: 0.5 }) - carScore(G0, a, WK && WK.track || { df: 0.5, pw: 0.5 }); } catch (e) { return 0; } }).findIndex(t => t.id === tid);
  return E55_PART.filter(p => !(p[0] === 'Castell Tobacco' && y > 2005) && !(p[0] === 'Lumen Games' && y < 1985) && !(p[0] === 'Nordline Telecom' && y < 1990) && !(p[0] === 'Orbis Computing' && y < 1978) && others.every(o => !/^#[0-9a-f]{6}$/i.test(o) || e55Far(o, p[1]) > 60)).map(p => [e55R(tid + y + p[0]), p]).sort((a, b) => a[0] - b[0]).slice(0, 3)
    .map(([r, p], i) => ({ n: p[0], c: p[1], c2: p[2], m: +((0.25 + r * 0.25 + Math.max(0, 6 - rk) * 0.06) * e55EraM(y) * (1 + i * 0.12)).toFixed(2), f: -Math.round(1 + i * 2) })); }
function e55LivSet(G0, tid, o) { const t = G0.teams[tid]; if (!t) return; if (o) { if (!t.color0) t.color0 = t.color; t.color = o.c; t.color2 = o.c2; t.liv = { y: G0.year, n: o.n, m: o.m }; } else { if (t.color0) t.color = t.color0; delete t.color0; delete t.color2; delete t.liv; } }
function e55LivSync(G0) { if (!G0 || !G0.teams) return; const on = e55on('e55Liv'); Object.values(G0.teams).forEach(t => { if (t.liv && (!on || t.liv.y !== G0.year)) { const o = t.liv; e55LivSet(G0, t.id, null); if (on && t.id === G0.player) news(G0, `🎨 The title deal with ${o.n} is over: the car is back in its own colours`); } });
  if (on && G0.e55ai !== G0.year && !(G0.timeline ? G0.year <= HIST_LAST : G0.timeline || G0.year <= 2026)) { G0.e55ai = G0.year; Object.values(G0.teams).forEach(t => { if (t.id === G0.player || t.liv || e55R(t.id + ':ailiv' + G0.year) > 0.2) return; const o = e55LivOffers(G0, t.id)[0]; if (o) { e55LivSet(G0, t.id, o); news(G0, `🎨 ${t.name} will race in the colours of ${o.n} this season`); } }); } }
startWeekend = (function (prev) { return function () { try { e55LivSync(G); } catch (e) { } return prev.apply(this, arguments); }; })(startWeekend);
A.e55liv = el => { const v = el.dataset.v, t = G.teams[G.player]; if (v === 'own') { if (!t.liv) return; t.money -= t.liv.m * 2; news(G, `🎨 You end the deal with ${t.liv.n} early (${fmtM(t.liv.m * 2)}) and go back to the team's own colours`); e55LivSet(G, G.player, null); e18Media(G, '📰 The old colours are back, and the fans are delighted', 3); }
  else { const o = e55LivOffers(G, G.player)[+v]; if (!o || t.liv) return; e55LivSet(G, G.player, o); news(G, `🎨 ${o.n} becomes title partner: the car races in new colours, ${fmtM(o.m)} a race`); e18Media(G, `📰 A new look: ${t.name} in the colours of ${o.n}`, o.f); } autosave(); render(); };
function e55Car(c, c2) { return `<svg viewBox="0 0 120 34" style="width:120px;height:34px;vertical-align:middle" aria-hidden="true"><rect x="6" y="12" width="92" height="11" rx="4" fill="${c}"/><rect x="6" y="12" width="30" height="11" rx="3" fill="${c2}"/><path d="M70 12h28l14 6v5H70z" fill="${c}"/><path d="M82 14h14l8 4H82z" fill="${c2}"/><rect x="2" y="6" width="10" height="10" fill="${c2}"/><circle cx="26" cy="24" r="8" fill="#0E1116" stroke="#8B949E"/><circle cx="92" cy="24" r="7" fill="#0E1116" stroke="#8B949E"/></svg>`; }
function e55LivCard() { if (!e55on('e55Liv') || !G || !G.player) return ''; const t = G.teams[G.player]; if (G.year < 1968) return e55Card('🎨 Car colours', '', `<div class="small">Cars race in team or national colours. Sponsor liveries arrive in 1968.</div>`);
  if (t.liv) return e55Card('🎨 Car colours', '', `<div class="row small">${e55Car(t.color, t.color2)}<span class="sp">Title partner <b>${esc(t.liv.n)}</b>: ${e55K(t.liv.m)} a race until the end of ${t.liv.y}</span><button class="sm" data-a="e55liv" data-v="own">End the deal (${e55K(t.liv.m * 2)})</button></div>`);
  return e55Card('🎨 Car colours', 'A title partner pays every race, and the car runs in their colours on track, in the tables and in replays. Some fans prefer the old ones.', e55LivOffers(G, G.player).map((o, i) => `<div class="row small" style="margin-top:4px">${e55Car(o.c, o.c2)}<span class="sp"><b>${esc(o.n)}</b><br><span class="mut">${e55K(o.m)} a race · fans ${o.f}</span></span><button class="sm" data-a="e55liv" data-v="${i}">Sign</button></div>`).join('')); }

// ================= RIVAL STRATEGISTS YOU CAN READ =================
// every call you see is noted against that team: when they first stop, whether they cover a stop behind them, stop under a
// Safety Car or go for the undercut. The reading uses only these notes, never the engine's own settings, so it can be wrong.
const e55ObsKey = G0 => Math.floor(G0.year / 3);
function e55Obs(G0, tid) { const S = G0.e55obs || (G0.e55obs = {}), k = e55ObsKey(G0); let o = S[tid]; if (!o || o.k !== k) o = S[tid] = { k, n: 0, first: [0, 0], cov: [0, 0], sc: [0, 0], uc: [0, 0] }; return o; }
function e55Note(race, tid, k, did) { const O = race.e55.obs[tid] || (race.e55.obs[tid] = { first: [0, 0], cov: [0, 0], sc: [0, 0], uc: [0, 0] }); O[k][0] += did; O[k][1]++; }
const e55Gap = (race, a, b) => (a.dist - b.dist) / (race.L / Math.max(1, b.curLT));
hxChain('onPit', (race, c) => { try { if (!e55on('e55Read') || !race.e55 || !e55Std(race) || race.wet > 0.15) return; const ord = race._ord || race.order(), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, under = !!(race.sc || race.vsc);
  if (!c.stops && c.laps > 2 && !under) e55Note(race, c.t.id, 'first', c.laps / race.laps);
  if (under) { if (!c.e55sc) { c.e55sc = 1; e55Note(race, c.t.id, 'sc', 1); } }
  else e55Note(race, c.t.id, 'uc', a && !a.out && a.t.id !== c.t.id && a.stops <= c.stops && a.age > 4 && e55Gap(race, a, c) < 2.5 ? 1 : 0);
  const w = race.e55.cov.find(x => x.c === c.d.id && !x.done); if (w) { w.done = 1; e55Note(race, c.t.id, 'cov', 1); }
  if (!under && a && !a.out && a.t.id !== c.t.id && a.stops <= c.stops && a.age > 4 && race.laps - a.laps > 8 && e55Gap(race, a, c) < 3) race.e55.cov.push({ c: a.d.id, t: a.t.id, l: a.laps, done: 0 });
} catch (e) { } });
hxChain('onLap', (race, c) => { try { if (!e55on('e55Read') || !race.e55 || c.out) return; race.e55.cov.forEach(x => { if (!x.done && x.c === c.d.id && c.laps > x.l + 2) { x.done = 1; e55Note(race, x.t, 'cov', 0); } });
  if ((race.sc || race.vsc) && !c.finished) c.e55sl = (c.e55sl || 0) + 1; else if (c.e55sl) { if (!c.e55sc && c.wear > 0.25 && race.laps - c.laps > 8) e55Note(race, c.t.id, 'sc', 0); c.e55sl = 0; c.e55sc = 0; } } catch (e) { } });
function e55ReadAfter(G0, race) { if (!e55on('e55Read') || !race.e55) return; Object.entries(race.e55.obs).forEach(([tid, O]) => { const o = e55Obs(G0, tid); o.n++; ['first', 'cov', 'sc', 'uc'].forEach(k => { o[k][0] = +(o[k][0] * 0.96 + O[k][0]).toFixed(3); o[k][1] = +(o[k][1] * 0.96 + O[k][1]).toFixed(3); }); }); }
function e55Habit(G0, race, tid) { const o = e55Obs(G0, tid), L = race && race.e55 && race.G === G0 && !race.done ? race.e55.obs[tid] : null, g = (k, prior, w) => { const d = o[k][0] + (L ? L[k][0] : 0), n = o[k][1] + (L ? L[k][1] : 0); return { p: (d + prior * w) / (n + w), n: Math.round(n) }; };
  return { races: o.n, first: g('first', 0.42, 0.7), cov: g('cov', 0.4, 2), sc: g('sc', 0.5, 2), uc: g('uc', 0.25, 3) }; }
const e55Sure = n => n < 2 ? 'a guess' : n < 5 ? 'fairly sure' : 'sure', e55Pct = p => Math.round(p * 20) * 5 + '%';
function e55Word(H) { const w = []; if (H.uc.n >= 3) w.push(H.uc.p > 0.4 ? 'goes for the undercut' : H.uc.p < 0.15 ? 'rarely tries the undercut' : ''); if (H.cov.n >= 2) w.push(H.cov.p > 0.55 ? 'covers a stop behind him' : H.cov.p < 0.3 ? "doesn't cover" : ''); if (H.sc.n >= 2) w.push(H.sc.p > 0.6 ? 'dives in under a Safety Car' : H.sc.p < 0.35 ? 'stays out under a Safety Car' : ''); if (H.first.n >= 2) w.push(H.first.p < 0.33 ? 'stops early' : H.first.p > 0.5 ? 'runs long' : ''); return w.filter(Boolean).join(', ') || 'no clear habits yet'; }
// what he'll likely do next: from his usual first stop, how worn the tyres look, and the laps left
function e55Next(race, c) { const left = race.laps - c.laps, H = e55Habit(race.G, race, c.t.id); if (left < 4) return { t: 'to the finish', H }; const rate = c.age >= 3 ? c.wear / c.age : race.wearRate(c), byWear = c.laps + Math.max(0, (0.72 - c.wear) / Math.max(0.004, rate)); if (byWear > race.laps - 2 && c.stops > 0) return { t: 'to the finish', H };
  let l = byWear; if (!c.stops && H.first.n) { const k = clamp(H.first.n / 6, 0.15, 0.7); l = byWear * (1 - k) + H.first.p * race.laps * k; } l = Math.max(c.laps + 1, l); const e = Math.max(1, Math.round((H.first.n >= 5 ? 2 : 4) * (c.stops ? 1.2 : 1))); const a = Math.max(c.laps + 1, Math.round(l - e)), b = Math.min(race.laps - 2, Math.max(a, Math.round(l + e))); return a >= race.laps - 2 ? { t: 'to the finish', H } : { t: `stop on lap ${a}–${b}`, a, b, H }; }
function e55Near(race, ord) { const me = ord.filter(c => (c.player || (!G.player && c.fav)) && !c.out && !c.finished), S = new Set(); me.forEach(c => { const i = ord.indexOf(c); [i - 2, i - 1, i + 1, i + 2].forEach(j => { const x = ord[j]; if (x && !x.out && !x.finished && x.t.id !== c.t.id) S.add(x); }); }); const L = [...S]; return L.length ? L : ord.filter(c => !c.out && !c.finished).slice(0, 5); }
function e55ReadHtml(race, ord) { if (!e55on('e55Read') || !race || !race.e55 || !e55Std(race)) return ''; return `<table class="dkt s5t e55rd"><thead><tr><th class="l">Rival pit wall</th><th class="l">Likely next</th><th class="l cv">Covers</th><th class="l">Habits seen</th></tr></thead><tbody>${e55Near(race, ord).slice(0, 6).map(c => { const N = e55Next(race, c), H = N.H; return `<tr style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}"><td class="l"><b>P${ord.indexOf(c) + 1} ${esc(c.d.code)}</b></td><td class="w l">${N.t} <small>${e55Sure(H.first.n)}</small></td><td class="w l cv">${H.cov.n ? e55Pct(H.cov.p) : '?'}</td><td class="w l">${esc(e55Word(H))}</td></tr>`; }).join('')}</tbody></table>`; }
function e55CardRows(c, ord, row) { let h = ''; const P = c.rec && c.rec.stopParts; if (P && e55on('e55Pit')) h += row('Last stop', `${P.s.toFixed(1)} s, ${P.bad ? 'trouble: ' + esc(P.bad[0].toLowerCase()) : 'slowest: ' + esc(P.slow.toLowerCase())}`);
  const b = ord[ord.indexOf(c) + 1]; if (e55on('e55Read') && e55Std(RACE) && b && !b.out && !b.finished && b.t.id !== c.t.id && RACE.e55) h += row('Car behind', `${esc(b.d.code)}: ${e55Next(RACE, b).t}`); return h; }
hxChain('onLap', (race, c) => { try { if (!e55on('e55Read') || !c.player || c.out || c.finished || race.G !== G || race.sc || race.vsc || race.wet > 0.15 || !e55Std(race)) return; const ord = race._ord || race.order(), b = ord[ord.indexOf(c) + 1]; if (!b || b.out || b.t.id === c.t.id || e55Gap(race, c, b) > 2.5 || c.e55wa === c.stops || c.wear < 0.3 || b.stops > c.stops) return;
  const N = e55Next(race, b); if (N.H.uc.n < 3 || N.H.uc.p < 0.35 || !N.a || N.a > b.laps + 2) return; c.e55wa = c.stops; radio(race, c, `${b.t.name} like the undercut (${e55Pct(N.H.uc.p)} of their stops). I expect ${b.d.code} in soon. Shall we go first?`, c.auto ? null : [['Box', 'box'], ['Stay out', 'stay']]); } catch (e) { } });
function e55ReadCard() { if (!e55on('e55Read') || !G) return ''; const T = rivalTeams(G).map(t => ({ t, H: e55Habit(G, null, t.id) })).filter(x => x.H.races).sort((a, b) => (b.t.pts || 0) - (a.t.pts || 0)).slice(0, 10);
  return e55Card('🔍 Rival strategists', 'What you have seen of their calls so far. It fades a little each race, and strategists change jobs every few years.', T.length ? T.map(({ t, H }) => `<div class="small" style="margin-top:3px"><b>${esc(t.name)}</b> <span class="mut">(${H.races} race${H.races === 1 ? '' : 's'})</span>: ${esc(e55Word(H))}${H.first.n >= 2 ? `; first stop around ${Math.round(H.first.p * 100)}% of the race` : ''}</div>`).join('') : '<div class="small" style="margin-top:4px">Nothing yet. Your notes start with the first race.</div>'); }

// ================= FAN POLLS BY ERA =================
// every race gets a rating out of ten from the fans; every fourth race and at the end of the season there is a poll, run the
// way it was done in its time. Popularity follows results, passes and awards, and your drivers' places move fans and sponsors.
const E55_MED = [[1950, { n: "Readers' letters", by: 'letters to the motoring weeklies', v: 'letters', k: 400 }], [1965, { n: 'Magazine postcard vote', by: 'postcards sent to the racing magazines', v: 'postcards', k: 4000 }], [1985, { n: 'TV phone-in', by: 'calls to the Sunday race programme', v: 'calls', k: 25000 }], [1998, { n: 'Website vote', by: 'votes on the fan sites', v: 'votes', k: 60000 }], [2010, { n: 'Social media poll', by: 'votes on social media', v: 'votes', k: 400000 }], [2020, { n: 'Fan app poll', by: 'votes in the official app', v: 'votes', k: 900000 }]];
const E55_QS = [['fav', 'Who is your favourite driver?'], ['champ', 'Who will be champion?'], ['race', 'Which race has been the best so far?'], ['look', 'Which is the best-looking car?']];
function e55Pop(G0) { const P = G0.e55pop || (G0.e55pop = {}); Object.values(G0.drivers).forEach(d => { if (d.team && P[d.id] == null) P[d.id] = +(30 + ((d.pace || 75) - 75) * 1.2 + (d.titles || 0) * 6 + (d.careerWins || 0) * 0.4 + e55R(d.id + ':pop') * 12).toFixed(1); }); return P; }
function e55Rate(G0, race) { const fin = race.result.filter(r => r.time != null), gap = fin[1] ? fin[1].time - fin[0].time : 60, ps = race.e2 && race.e2.ps || 0, lc = race.e55 ? race.e55.lc : 0; return +clamp(4.4 + Math.min(1.8, lc * 0.22) + Math.min(1.5, ps / 40) + (gap < 1 ? 1.4 : gap < 5 ? 0.8 : gap > 25 ? -0.7 : 0) + (race.e54 && race.e54.sc ? 0.3 : 0) + (race.e4 && race.e4.wetPeak > 0.3 ? 0.8 : 0) + (e55R(G0.year + ':rate' + G0.round) - 0.5) * 0.8, 1, 9.9).toFixed(1); }
hxChain('onLap', (race, c) => { if (!race.e55 || race.sprint) return; const o = race._ord || race.order(); if (o[0] === c) { if (race.e55.lead && race.e55.lead !== c.d.id && c.laps > 1) race.e55.lc++; race.e55.lead = c.d.id; } });
function e55PollAfter(G0, race) { if (!e55on('e55Poll') || !race || race.sprint || !race.result) return; const P = e55Pop(G0), rate = e55Rate(G0, race); race.e55.rate = rate; const s = G0.results[G0.results.length - 1]; if (s) s.fan = rate;
  Object.keys(P).forEach(id => { P[id] += (40 - P[id]) * 0.012; }); race.result.forEach(r => { const id = r.c.d.id; if (P[id] == null) return; P[id] = +clamp(P[id] + (r.out ? -0.2 : r.pos === 1 ? 2.2 : r.pos <= 3 ? 1.1 : r.pos <= 6 ? 0.4 : 0) + (race.e54dotd && race.e54dotd.top[0].id === id ? 1.5 : 0) + (recOf(r.c).passes || 0) * 0.08, 5, 100).toFixed(1); });
  const n = G0.cal.length, k = G0.round + 1; if (k % 4 && k !== n) return; const M = e14Era(E55_MED, G0.year), q = k === n ? E55_QS[0] : E55_QS[Math.floor(k / 4) % 4]; let L = [];
  if (q[0] === 'fav') L = Object.values(G0.drivers).filter(d => d.team && P[d.id] != null).map(d => [d.name, Math.exp(P[d.id] / 11), d.team]);
  else if (q[0] === 'champ') { const D = standingsDrivers(G0).slice(0, 8), m = D[0] ? D[0].pts : 1; L = D.map(d => [d.name, Math.exp((d.pts / Math.max(1, m)) * 4 + (P[d.id] || 30) / 40), d.team]); }
  else if (q[0] === 'race') L = G0.results.filter(r => r.fan).map(r => [r.gp || r.track, Math.exp(r.fan * 1.3), null]); else L = Object.values(G0.teams).map(t => [t.name + (t.liv ? ` (${t.liv.n})` : ''), Math.exp(e55R(t.id + (t.liv ? t.liv.n : t.color) + ':look') * 3 + (t.pts || 0) * 0.002), t.id]);
  if (!L.length) return; const tot = L.reduce((a, x) => a + x[1], 0); L = L.map(x => [x[0], x[1] / tot * 100, x[2]]).sort((a, b) => b[1] - a[1]); const votes = Math.round(M.k * (0.6 + e55R(G0.year + ':v' + k) * 0.8));
  const poll = { y: G0.year, r: G0.round, m: M.n, by: M.by, v: votes, w: M.v, q: q[1], top: L.slice(0, 5).map(x => [x[0], +x[1].toFixed(1), x[2]]) }; (G0.e55polls = G0.e55polls || []).unshift(poll); G0.e55polls.length = Math.min(8, G0.e55polls.length); news(G0, `🗳️ ${M.n}: "${q[1]}" ${L[0][0]} (${L[0][1].toFixed(0)}%)`);
  if (G0.player) { const i = L.findIndex(x => x[2] === G0.player); if (i >= 0 && i < 3) { e18Media(G0, `📰 ${L[i][0]} ${i ? 'does well' : 'comes first'} in the ${M.n.toLowerCase()}`, 3 - i); G0.teams[G0.player].money += 0.2 * (3 - i) * e55EraM(G0.year); } } }
function e55PollCard() { if (!e55on('e55Poll') || !G) return ''; const L = G.e55polls || [], P = L[0]; if (!P) return ''; const last = (G.results || []).filter(r => r.fan).slice(-3).reverse(), m = P.top[0] ? P.top[0][1] : 1;
  return e55Card(`🗳️ ${esc(P.m)}`, `${P.v.toLocaleString('en-GB')} ${esc(P.w)} · round ${P.r + 1}, ${P.y}`, `<div class="small" style="margin:4px 0"><b>${esc(P.q)}</b></div>${P.top.map(([n, v, t]) => `<div class="row small" style="margin-top:3px"><span style="width:13em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n)}</span><span class="bar sp"><i style="width:${v / m * 100}%;background:${t && G.teams[t] ? G.teams[t].color : 'var(--tc)'}"></i></span><span style="width:3.4em;text-align:right">${v.toFixed(0)}%</span></div>`).join('')}${last.length ? `<div class="small mut" style="margin-top:6px">Race ratings: ${last.map(r => `${esc(r.gp || r.track)} ${r.fan}`).join(' · ')}</div>` : ''}`); }

// ================= ARCHIVE COMMENTARY IN REPLAYS =================
// each clip keeps the lines said over it. Replays show them with the graphics of the time: a newsreel title and narration,
// plain white captions, blocky video text with a lap counter, a lower-third strip, and a timing tower.
const E55_CL = [[1950, { lead: ['{a} goes to the front, and how the crowd enjoys it!', 'And there goes {a}, into the lead!'], crash: ['A nasty moment! {a} is off the road, and his race is run.'], mid: ['The leaders press on, lap after lap.'], pass: ['{a} slips by, neatly done.'], err: ['Oh, {a} has made a mess of that corner!'] }], [1968, { lead: ['{a} leads! {a} is through into the lead!', "He's done it! {a} takes the lead!"], crash: ["Oh, and {a} has gone off! That's a big one!"], mid: ['Look how close they are through here.'], pass: ["{a} is alongside... and he's through!"], err: ['{a} is all over the road there!'] }], [1980, { lead: ['And {a} takes the lead! Fantastic stuff!', "{a} has got him! He's in the lead of the Grand Prix!"], crash: ["{a} is out of the race! He's in the wall!"], mid: ["There's nothing between these two."], pass: ['Up the inside, and {a} makes it stick!'], err: ["And {a}'s got it wrong! He's locked it up!"] }], [1997, { lead: ['{a} is the new race leader!', 'What a move, and {a} leads!'], crash: ['Off goes {a}, and that will bring out the marshals.'], mid: ['Watch the gap on the straight here.'], pass: ['{a} dives down the inside and gets the place.'], err: ['A mistake from {a}, and it will cost him.'] }], [2008, { lead: ['{a} into the lead of the Grand Prix!', 'He sends it, and {a} leads the race!'], crash: ["{a} is in the barriers. That's race over."], mid: ["He's within a second and lining it up."], pass: ['Late on the brakes, and {a} gets it done.'], err: ['Oh, {a} has a moment! That will hurt his lap.'] }]];
hxChain('onStep', race => { try { if (!e55on('e55Com') || !race.highlights || !race.highlights.length) return; const h = race.highlights[race.highlights.length - 1]; if (h.com || !h.frames || !h.frames.length) return; e55Lines(race, h); } catch (e) { } });
function e55Lines(race, h) { const y = race.G.year, T = e14Era(E55_CL, y), a = h.frames[0].t, nm = code => { const c = race.cars.find(x => x.d.code === code); return c ? c.d.name.replace(/ Jr\.?$/, '').split(' ').slice(-1)[0] : code; }, m = /: (\w+) takes P1/.exec(h.label), cr = /^(\w+) crashes/.exec(h.label), k = m ? 'lead' : cr ? 'crash' : /mistake|spin|wide|lock/i.test(h.label) ? 'err' : 'pass', who = nm(m ? m[1] : cr ? cr[1] : (/\b([A-Z]{3})\b/.exec(h.label) || [0, 'the leader'])[1]), P = L => L[Math.floor(e55R(h.label + a.toFixed(1)) * L.length)];
  h.com = [[0.12, P(T.mid)], [0.62, P(T[k]).replace(/\{a\}/g, who)]]; h.y = y; h.gp = race.track.name || race.track.short; }
{ const _p = e15Pack; e15Pack = function (H, clip) { const p = _p.apply(this, arguments); try { if (p && clip.com) p.cm = clip.com; } catch (e) { } return p; }; const _u = e15Unpack; e15Unpack = function (P) { const o = _u.apply(this, arguments); try { if (o.H.clips[0]) { if (P.cm) o.H.clips[0].com = P.cm; o.H.clips[0].y = P.y; } } catch (e) { } return o; }; }
function e55Graphics() { const cv = document.getElementById('cv'); if (!cv || cv.closest('#dk') || !REPLAY || !REPLAY.clip || !RACE) return; const clip = REPLAY.clip, fr = clip.frames; if (!fr || !fr.length) return; const ctx = cv.getContext('2d'), d = cv._dpr || 1, w = cv._w || cv.width / d, h = cv._h || cv.height / d, y = clip.y || (RACE.G && RACE.G.year) || 2024, el = (performance.now() - REPLAY.start) / 1000 * 4, t0 = fr[0].t, len = Math.max(1, fr[fr.length - 1].t - t0), t = Math.min(fr[fr.length - 1].t, t0 + el), f = (t - t0) / len;
  let F = fr[0]; for (const x of fr) if (x.t <= t) F = x; const ord = F.d.map((v, i) => [v, i]).filter(x => x[0] != null).map(([v, i]) => [v < -1e8 ? v + 1e9 : v, i]).sort((a, b) => b[0] - a[0]).map(x => RACE.cars[x[1]]).filter(Boolean), sn0 = c => c.d.name.replace(/ Jr\.?$/, '').split(' ').slice(-1)[0].toUpperCase(), sn = c => (RACE.cars.some(x => x !== c && sn0(x) === sn0(c)) ? c.d.name[0] + '. ' : '') + sn0(c), line = (clip.com || []).filter(c => f >= c[0] && f < c[0] + 0.34).slice(-1)[0], st = e54ArchStyle(y), gp = String(clip.gp || (RACE.track && (RACE.track.name || RACE.track.short)) || '').toUpperCase(), lap = `${clip.lap || 0}`, laps = RACE.laps || '';
  const fit = (s, px, wt, mw, it) => { let p = px; do { ctx.font = `${it ? 'italic ' : ''}${wt} ${p}px "JetBrains Mono",ui-monospace,monospace`; p -= 1; } while (ctx.measureText(s).width > mw && p > 8); };
  ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.textBaseline = 'middle'; const said = line ? `“${line[1]}”` : '';
  if (st === 'bw') { if (f < 0.1) { ctx.fillStyle = 'rgba(12,12,12,.92)'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.strokeRect(w * 0.08, h * 0.2, w * 0.84, h * 0.6); ctx.fillStyle = '#eee'; ctx.textAlign = 'center'; fit(gp, 26, 700, w * 0.74); ctx.fillText(gp, w / 2, h * 0.44); fit(`${y}  ·  LAP ${lap}`, 16, 400, w * 0.7); ctx.fillText(`${y}  ·  LAP ${lap}`, w / 2, h * 0.58); }
    else if (said) { ctx.textAlign = 'center'; fit(said, 16, 500, w * 0.9, true); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, h - 38, w, 30); ctx.fillStyle = '#eee'; ctx.fillText(said, w / 2, h - 22); } }
  else if (st === 'film') { ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3; ctx.textAlign = 'left'; const s = ord.slice(0, 3).map((c, i) => `${i + 1} ${sn(c)}`).join('   '); fit(s, 17, 700, w - 28); ctx.fillText(s, 14, 20); ctx.textAlign = 'center'; if (said) { fit(said, 15, 500, w * 0.92, true); ctx.fillText(said, w / 2, h - 18); } }
  else if (st === 'tape') { const sh = (s, x, yy) => { ctx.fillStyle = '#000'; ctx.fillText(s, x + 2, yy + 2); ctx.fillStyle = '#FFE500'; ctx.fillText(s, x, yy); }; ctx.textAlign = 'right'; ctx.font = '700 16px "JetBrains Mono",ui-monospace,monospace'; sh(`LAP ${lap}/${laps}`, w - 14, 22); ctx.textAlign = 'left'; ord.slice(0, 4).forEach((c, i) => { ctx.font = '700 14px "JetBrains Mono",ui-monospace,monospace'; sh(`${i + 1} ${sn(c)}`, 14, h - 58 - (3 - i) * 18); }); if (said) { fit(said, 14, 500, w - 28, true); ctx.fillStyle = 'rgba(0,0,60,.7)'; ctx.fillRect(0, h - 40, w, 28); ctx.fillStyle = '#fff'; ctx.fillText(said, 14, h - 26); } }
  else if (st === 'sd') { const bw = Math.max(0, (w - h * 4 / 3) / 2) + 12, iw = w - 2 * bw; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(20,40,90,.85)'; ctx.fillRect(bw, h - 66, iw, 24); const n = Math.min(ord.length, iw > 420 ? 4 : 3); ord.slice(0, n).forEach((c, i) => { const x = bw + i * iw / n; ctx.fillStyle = c.t.color; ctx.fillRect(x, h - 66, 5, 24); ctx.fillStyle = '#fff'; fit(`${i + 1} ${sn(c)}`, 13, 700, iw / n - 14); ctx.fillText(`${i + 1} ${sn(c)}`, x + 10, h - 54); }); ctx.fillStyle = 'rgba(230,230,235,.92)'; ctx.fillRect(bw + iw - 92, 12, 92, 22); ctx.fillStyle = '#14285A'; ctx.font = '700 12px "JetBrains Mono",ui-monospace,monospace'; ctx.fillText(`LAP ${lap}/${laps}`, bw + iw - 86, 23); if (said) { fit(said, 13, 500, iw, true); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bw, h - 38, iw, 26); ctx.fillStyle = '#fff'; ctx.fillText(said, bw + 8, h - 25); } }
  else { const n = Math.min(8, ord.length, Math.floor((h - 90) / 20)); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(14,17,22,.86)'; ctx.fillRect(10, 10, 96, 24 + n * 20); ctx.fillStyle = '#fff'; ctx.font = '700 12px "JetBrains Mono",ui-monospace,monospace'; ctx.fillText(`LAP ${lap}/${laps}`, 17, 23); ord.slice(0, n).forEach((c, i) => { const yy = 44 + i * 20; ctx.fillStyle = c.t.color; ctx.fillRect(34, yy - 7, 4, 14); ctx.fillStyle = '#fff'; ctx.fillText(String(i + 1).padStart(2), 14, yy); ctx.fillText(c.d.code, 44, yy); }); if (said) { fit(said, 14, 500, w - 40, true); ctx.fillStyle = 'rgba(14,17,22,.86)'; ctx.fillRect(10, h - 42, w - 20, 30); ctx.fillStyle = '#FF2A4B'; ctx.fillRect(10, h - 42, 4, 30); ctx.fillStyle = '#fff'; ctx.fillText(said, 22, h - 27); } }
  ctx.restore(); return st; }
drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (e55on('e55Com') && REPLAY) e55Graphics(); } catch (e) { } return r; }; })(drawRace);

// ================= TEAM PRINCIPAL PERSONALITIES =================
// each rival boss has a temperament, and remembers how you treated him. It decides how often he speaks, how hot the war of
// words gets, and whether he protests your car. A quiet word can mend things, depending on the man.
const E55_TP = {
  hothead: { n: 'Hothead', d: 'quick to anger, slow to forget', k: 1.5, bold: -14, speak: [0.95, 0.5], jab: 0.5, word: [-6, 14], prot: 0.35, q: { bold: ['"Say that to my face!"', '"They\'ll eat those words."'], deflect: ['"Always somebody else\'s fault with them."'], humble: ['"Fine. But we\'re coming for them."'], jab: '"I\'ve had enough of them. We\'ll settle it on track."' } },
  diplomat: { n: 'Diplomat', d: 'calm, prefers a phone call to a headline', k: 0.6, bold: -5, speak: [0.6, 0.8], jab: 0.1, word: [10, 18], prot: 0.02, q: { bold: ['"I wish them well. The season is long."'], deflect: ['"The stewards have a hard job. Let\'s respect it."'], humble: ['"A fine team, and good people."'], jab: '"I\'d rather talk about our own car."' } },
  schemer: { n: 'Schemer', d: 'smiles in public, acts in private', k: 0.9, bold: -9, speak: [0.5, 0.6], jab: 0.25, word: [4, 14], prot: 0.3, q: { bold: ['"Interesting. Has anyone looked at their floor?"'], deflect: ['"I\'m sure the stewards have noted that."'], humble: ['"Very kind of them. We\'ll remember it."'], jab: '"People are asking questions about that car. Not me, of course."' } },
  quiet: { n: 'Quiet one', d: 'says little and works', k: 0.7, bold: -4, speak: [0.2, 0.3], jab: 0.05, word: [5, 9], prot: 0.05, q: { bold: ['"We\'ll see."'], deflect: ['"No comment on that."'], humble: ['"Thank you."'], jab: '"They have their work, we have ours."' } },
  showman: { n: 'Showman', d: 'loves a microphone and hates being ignored', k: 1.2, bold: 2, speak: [1, 0.95], jab: 0.45, word: [2, 12], prot: 0.08, q: { bold: ['"Now that\'s what the sport needs! See you on Sunday!"', '"Big words. I like it. We\'ll still beat them."'], deflect: ['"Somebody get them a violin!"'], humble: ['"So polite! Where\'s the fun in that?"'], jab: '"I hear they\'re worried about us. They should be."' } }
};
function e55Boss(G0, tid) { if (!e55on('e55Boss') || !G0 || !G0.teams[tid]) return null; const S = G0.e55tp || (G0.e55tp = {}), k = Object.keys(E55_TP)[Math.floor(e55R(tid + ':boss' + Math.floor((G0.year + e55R(tid) * 6) / 6)) * 5)]; let o = S[tid]; if (!o || o.k !== k) { o = S[tid] = { k, rel: 0, mem: [], nw: o ? G0.year : 0 }; } return { k, T: E55_TP[k], rel: o.rel, mem: o.mem, o }; }
function e55Feel(G0, tid, d, why) { const B = e55Boss(G0, tid); if (!B || !d) return; B.o.rel = clamp(B.o.rel + d, -100, 100); if (Math.abs(d) >= 3) { B.o.mem.unshift({ y: G0.year, r: G0.round, s: why, d: Math.round(d) }); B.o.mem.length = Math.min(5, B.o.mem.length); } }
Race.prototype.msg = (function (prev) { return function (s) { const r = prev.apply(this, arguments); if (this.e55 && this.G && this.G.player && typeof s === 'string' && s.startsWith('💥')) { const m = s.match(/\b[A-Z]{3}\b/g); if (m && m.length > 1) this.e55.hits.push(m.slice(0, 2)); } return r; }; })(Race.prototype.msg);
function e55Grudge(race) { try { if (!e55on('e55Boss') || race.G !== G || !G.player) return -1; const fin = race.result.filter(x => x.time != null).slice(0, 10); for (let i = 1; i < fin.length; i++) if (fin[i - 1].c.player && !fin[i].c.player) { const B = e55Boss(G, fin[i].c.t.id); if (B && B.rel < -35 && e55R('gr' + G.round + G.year + fin[i].c.t.id) < B.T.prot) return i; } } catch (e) { } return -1; }
function e55Friend(race, by, tgt) { try { if (!by || !tgt || !tgt.c.player || race.G !== G) return false; const B = e55Boss(G, by.c.t.id); return !!B && B.rel > 35; } catch (e) { return false; } }
function e55BossAfter(G0, race) { if (!e55on('e55Boss') || !G0.player || !race.result) return; const code = c => race.cars.find(x => x.d.code === c); const seen = new Set(); race.e55.hits.forEach(([a, b]) => { const x = code(a), y = code(b); if (!x || !y || x.player === y.player) return; const o = x.player ? y : x; if (seen.has(o.t.id)) return; seen.add(o.t.id); e55Feel(G0, o.t.id, o.out ? -10 : -4, `your car touched ${o.d.name}'s`); });
  const fin = race.result.filter(r => r.time != null); fin.forEach((r, i) => { const n = fin[i + 1]; if (r.c.player && n && !n.c.player && n.time - r.time < 1.5) { const B = e55Boss(G0, n.c.t.id); if (B && B.k === 'hothead') e55Feel(G0, n.c.t.id, -3, 'you beat him by a nose'); } });
  Object.keys(G0.e55tp || {}).forEach(t => { const o = G0.e55tp[t]; o.rel *= o.k === 'hothead' ? 0.99 : 0.96; }); if (race.e14prot && race.e14prot.tgtId && code(race.e14prot.tgt) && code(race.e14prot.tgt).player) { const b = code(race.e14prot.byC); if (b) e55Feel(G0, b.t.id, -4, 'his protest against you'); }
  const T = rivalTeams(G0), x = e55R('feud' + G0.year + G0.round); if (x < 0.06 && T.length > 2) { const a = T[Math.floor(x / 0.06 * T.length)], b = T.filter(t => t !== a)[Math.floor(e55R('fd2' + G0.round + G0.year) * (T.length - 1))], B = e55Boss(G0, a.id); if (b && B && ['hothead', 'showman', 'schemer'].includes(B.k)) news(G0, `🗞️ ${a.name} boss about ${b.name}: ${B.T.q.jab}`); } }
A.e55word = el => { const t = el.dataset.v, B = e55Boss(G, t), k = G.year + ':' + G.round; if (!B || G.e55wd === k) return; G.e55wd = k; const d = Math.round(B.T.word[0] + e55R('word' + t + k) * (B.T.word[1] - B.T.word[0])); e55Feel(G, t, d, d > 0 ? 'a quiet word from you' : 'he took your call badly'); if (G.e54war && G.e54war.team === t && d > 0) G.e54war.tension = clamp(G.e54war.tension - d, 0, 100); toast(d > 0 ? `${G.teams[t].name}: the talk went well (+${d})` : `${G.teams[t].name}: he hung up on you (${d})`); autosave(); render(); };
const e55RelW = v => v < -50 ? 'hates you' : v < -20 ? 'annoyed with you' : v < 20 ? 'neutral' : v < 50 ? 'friendly' : 'an ally';
function e55BossCard() { if (!e55on('e55Boss') || !G || !G.player) return ''; const used = G.e55wd === G.year + ':' + G.round, L = rivalTeams(G).map(t => ({ t, B: e55Boss(G, t.id) })).sort((a, b) => Math.abs(b.B.rel) - Math.abs(a.B.rel) || (b.t.pts || 0) - (a.t.pts || 0)).slice(0, 8);
  return e55Card('🎩 Rival team bosses', `A boss who dislikes you is more likely to protest your car; a friendly one never does. One quiet word per race${used ? ' (used)' : ''}.`, L.map(({ t, B }) => `<div class="row small" style="margin-top:4px;align-items:flex-start"><span class="sp"><b>${esc(t.name)}</b>: ${B.T.n.toLowerCase()} <span class="mut">(${B.T.d})</span><br><span style="color:${B.rel < -20 ? '#FF7A7A' : B.rel > 20 ? '#22C55E' : '#8B949E'}">${e55RelW(B.rel)} (${Math.round(B.rel)})</span>${B.mem[0] ? `<span class="mut"> · remembers ${esc(B.mem[0].s)}</span>` : ''}</span><button class="sm" data-a="e55word" data-v="${t.id}" ${used ? 'disabled' : ''}>Quiet word</button></div>`).join('')); }

// ================= CREW STRIKES AND TRAVEL TROUBLE =================
// the distance from the last round and the days in between tire the crews. Freight can arrive late (less practice) or with
// parts missing (a slower car this weekend). An overworked crew of yours may strike.
const E55_POS = { AU: [-37, 145], CN: [31, 121], JP: [35, 137], BH: [26, 50], SA: [21, 39], US: [32, -96], CA: [45, -74], MC: [44, 7], ES: [41, 2], AT: [47, 15], GB: [52, -1], BE: [50, 6], HU: [47, 19], NL: [52, 5], IT: [45, 9], AZ: [40, 50], SG: [1, 104], MX: [19, -99], BR: [-23, -47], QA: [25, 51], AE: [24, 54], TR: [41, 29], MY: [3, 102], DE: [50, 7], PT: [37, -8], RU: [43, 40], KR: [35, 126], IN: [28, 77], FR: [47, 3], ZA: [-26, 28], AR: [-34, -58], SE: [57, 14], CH: [47, 7], MA: [34, -8] };
function e55Km(a, b) { const p = E55_POS[a], q = E55_POS[b]; if (!p || !q) return a === b ? 200 : 3000; const r = Math.PI / 180, x = Math.sin((q[0] - p[0]) * r / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin((q[1] - p[1]) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(x))); }
function e55Fat(G0, tid) { return G0.e55fat && G0.e55fat[tid] || 0; }
function e55Trip(G0, k) { const b = roundTrack(G0, k), a = k ? roundTrack(G0, k - 1) : null, from = a ? a.cc : 'GB', dd = a && a.date && b.date ? Math.round((new Date(b.date) - new Date(a.date)) / 864e5) : k ? 10 : 40; return { from, to: b.cc, km: from === b.cc ? 200 : e55Km(from, b.cc), days: dd > 0 && dd < 200 ? dd : 10 }; }
function e55Travel(G0, wk) { if (G0.e55tr && G0.e55tr.y === G0.year && G0.e55tr.r === G0.round) return G0.e55tr; const T = e55Trip(G0, G0.round), F = G0.e55fat || (G0.e55fat = {}), y = G0.year, old = y < 1965 ? 1.8 : y < 1985 ? 1.3 : 1, o = G0.e55tr = { y, r: G0.round, km: T.km, days: T.days, from: T.from, to: T.to, t: {} };
  Object.values(G0.teams).forEach(t => { const cr = e54on('e54Crew') ? e54Crew(G0, t.id) : null, me = t.id === G0.player; if (G0.round === 0) F[t.id] = 0; F[t.id] = Math.round(clamp((F[t.id] || 0) + (T.km / 1000 * (T.days <= 8 ? 2.1 : 1.15) + (T.days <= 8 ? 6 : 0)) * (0.75 + e55R(t.id + ':stam' + y) * 0.5) + (me && cr && cr.lvl === 'heavy' ? 5 : 0) - T.days * 0.55, 0, 100));
    const x = e55R(t.id + ':tr' + y + ':' + G0.round), long = clamp(T.km / 9000, 0, 1), tight = T.days <= 8 ? 1.6 : 1, pl = 0.004 + 0.02 * long * tight * old, pp = 0.008 + 0.018 * long * tight * old; const k = x < pl ? 'late' : x < pl + pp ? 'parts' : null; if (k) o.t[t.id] = { k };
    else if (F[t.id] > 45 && e55R(t.id + ':st' + y + ':' + G0.round) < (me ? 0.12 : 0.04) * F[t.id] / 60 && !(G0.e55stk && G0.e55stk[t.id] === y)) { (G0.e55stk = G0.e55stk || {})[t.id] = y; o.t[t.id] = { k: 'strike' }; } });
  Object.entries(o.t).forEach(([tid, e]) => { const t = G0.teams[tid]; news(G0, e.k === 'late' ? `🚚 ${t.name}'s freight is late: they start the weekend behind` : e.k === 'parts' ? `📦 ${t.name} arrive with parts missing` : `✊ ${t.name}'s mechanics strike over the workload`); });
  if (wk) e55TrApply(G0, wk); return o; }
function e55TrApply(G0, wk) { const o = G0.e55tr; if (!o) return; wk.entries.forEach(e => { const x = o.t[e.t.id]; if (x && x.k === 'late' && !x.ok && !x.ap) { e.setup = clamp(e.setup - 0.14, 0, 1); e.tyreKnow = clamp((e.tyreKnow || 0) - 0.12, 0, 1); } }); Object.values(o.t).forEach(x => { x.ap = 1; }); }
startWeekend = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (e55on('e55Trav') && WK && G) e55Travel(G, WK); if (e55on('e55Trk') && WK && WK.track) { const T = e55Trk(WK); WK.e11ev = T.s.reduce((a, b) => a + b, 0) / 3; } if (VIEW === 'weekend') render(); } catch (e) { } return r; }; })(startWeekend);
const e55TrOf = tid => { const o = G && G.e55tr; return e55on('e55Trav') && o && o.y === G.year && o.r === G.round && o.t[tid] && !o.t[tid].ok ? o.t[tid].k : null; };
lapTimeFor = (function (prev) { return function (G0, c) { let lt = prev.apply(this, arguments); if (G0 === G && c && c.t && G.e55tr && G.e55tr.t[c.t.id] && e55TrOf(c.t.id) === 'parts') lt += 0.09; return lt; }; })(lapTimeFor);
{ const prev = XPH.pitService; XPH.pitService = function (race, c) { let s = prev ? prev.apply(this, arguments) : undefined; try { if (s != null && race.G === G && e55on('e55Trav') && c.t) { s += Math.max(0, e55Fat(G, c.t.id) - 15) * 0.004; if (e55TrOf(c.t.id) === 'strike') s += rnd(0.6, 1.6); } } catch (e) { } return s; }; }
A.e55tr = el => { const o = G.e55tr, x = o && o.t[G.player], v = el.dataset.v, t = G.teams[G.player], m = e55EraM(G.year); if (!x || x.ok || x.done) return; x.done = v;
  if (v === 'pay') { const c = (x.k === 'strike' ? 0.6 : x.k === 'late' ? 0.5 : 0.35) * m; t.money -= c; x.ok = 1; if (x.k === 'late') WK.entries.filter(e => e.t.id === G.player).forEach(e => { e.setup = clamp(e.setup + 0.11, 0, 1); e.tyreKnow = clamp((e.tyreKnow || 0) + 0.09, 0, 1); }); if (x.k === 'strike') G.e55fat[G.player] = Math.max(0, e55Fat(G, G.player) - 15); news(G, x.k === 'late' ? `✈️ A charter flight gets the freight in overnight (${fmtM(c)})` : x.k === 'parts' ? `✈️ A courier brings the missing parts (${fmtM(c)})` : `🤝 The strike is over: a bonus for the mechanics (${fmtM(c)})`); }
  else if (v === 'rest') { x.ok = 1; G.e55fat[G.player] = Math.max(0, e55Fat(G, G.player) - 35); { const s = e54Crew(G, G.player); s.lvl = 'light'; s.pts -= 4; s.run = 0; } news(G, '🤝 The strike is over: you promise the mechanics rest, and practice goes down to light'); }
  else if (x.k === 'strike') { news(G, '✊ You refuse to talk. Volunteers will do the stops this weekend'); e52StaffList(G).forEach(s => e53MorAdd(G, (s.kind === 'staff' ? 'st:' : 'eng:') + s.key, -4)); }
  autosave(); render(); };
function e55TrCard() { if (!e55on('e55Trav') || !G || !G.player || !G.e55tr || G.e55tr.y !== G.year || G.e55tr.r !== G.round) return ''; const o = G.e55tr, x = o.t[G.player], m = e55EraM(G.year), fat = e55Fat(G, G.player), b = (v, s) => `<button class="sm" data-a="e55tr" data-v="${v}">${s}</button>`, open = x && !x.ok && !x.done && (x.k === 'strike' || !WK || WK.stage === 'fp' && (WK.fp || []).length === 0);
  const txt = !x ? '' : x.k === 'late' ? 'Your freight is late. The mechanics lose the first morning, so both cars start with a worse set-up.' : x.k === 'parts' ? 'A crate is missing. Without the parts the cars are about 0.09 s a lap slower all weekend.' : 'Your mechanics are on strike: too many races, too little sleep. Without a deal, volunteers do the pit stops.';
  return e55Card('🚚 Travel', `${o.km.toLocaleString('en-GB')} km from the last round, ${o.days} days in between.`, `<div class="row small" style="margin-top:4px"><span style="width:8em">Crew fatigue</span><span class="bar sp"><i style="width:${fat}%;background:${fat > 45 ? '#EF4444' : fat > 25 ? '#EAB308' : '#22C55E'}"></i></span><b style="width:2.4em;text-align:right">${fat}</b></div>${x ? `<div class="small" style="margin-top:5px"><b>${txt}</b> ${x.ok ? '<span style="color:#22C55E">Solved.</span>' : ''}</div>` : ''}${open ? `<div class="row" style="gap:6px;margin-top:5px;flex-wrap:wrap">${x.k === 'strike' ? b('pay', `Pay a bonus (${e55K(0.6 * m)})`) + b('rest', 'Promise rest') + b('no', 'Refuse') : b('pay', x.k === 'late' ? `Charter a flight (${e55K(0.5 * m)})` : `Send a courier (${e55K(0.35 * m)})`) + b('no', 'Do without')}</div>` : ''}`); }

// ================= CARDS AND THE END OF THE RACE =================
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (race && !race.sprint && race.e55) { [() => e55ReadAfter(G0, race), () => e55PollAfter(G0, race), () => e55BossAfter(G0, race), () => e55PitAfter(G0)].forEach(f => { try { f(); } catch (e) { } });
  if (e55on('e55Liv')) Object.values(G0.teams).forEach(t => { if (t.liv) t.money += t.liv.m; }); } } catch (e) { } return out; }; })(applyRaceResult);
hqCarCards(() => e55TrCard() + e55LivCard() + e55PitCard() + e55ReadCard() + e55BossCard());
hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') return h + e55PollCard() + (G && !G.player ? e55ReadCard() : ''); } catch (e) { } return h; }; })(hqHome);
const e55Box = cards => cards ? `<section class="e55box"><div class="dk-h"><b>BEFORE THE START</b></div><div class="dkg-body">${cards}</div></section>` : '';
deskPractice = (function (prev) { return function () { const h = prev.apply(this, arguments); try { const k = e55TrCard() + e55TrkCard(); return k ? h.replace('<div class="dk-fpbox">', `<div class="e55row">${k}</div><div class="dk-fpbox">`) : h; } catch (e) { return h; } }; })(deskPractice);
// the results page of a normal Grand Prix: hearings, protests and appeals first in the side column, the race's clips last
deskRaceRes = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  try {
    if (sprint || !G || e14Fmt()) return h; const cards = wkResults(), clips = rsClips();
    return h.replace('<div class="dk-resside">', m => m + (cards ? `<section class="rsbox"><div class="s5-hd"><h2>Stewards' room</h2></div>${cards}</section>` : ''))
      .replace(/<\/div><\/div>(\s*<div class="dk-fpfoot">)/, (m, z) => `${clips ? `<section class="rsbox">${clips}</section>` : ''}</div></div>${z}`);
  } catch (e) { return h; }
}; })(deskRaceRes);
// the qualifying page: what your drivers can choose before the next session
deskQualiRes = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try {
    if (!G || !G.player || !qMine().length || !h.includes('<div class="dk-fpplan">')) return h; const k = wkQuali(key);
    return k ? h.replace('<div class="dk-fpbox">', `<div class="e55row">${k}</div><div class="dk-fpbox">`) : h;
  } catch (e) { return h; }
}; })(deskQualiRes);
// the starting-grid page of the desk also shows the engine's pre-race cards, which until now only the older grid page had
deskGrid = (function (prev) { return function (sprint) { const h = prev.apply(this, arguments); try { if (sprint) return h; const T = f => { try { return typeof f === 'function' ? f() || '' : ''; } catch (e) { return ''; } }, k = T(e55TrkCard) + T(e55TrCard) + T(e54PfCard) + T(e18RivalCard) + T(e17StratCard) + T(e16RaceCard); return k ? h.replace(/<\/div><\/div>\s*<div class="dk-fpfoot">/, `${e55Box(k)}</div></div>\n  <div class="dk-fpfoot">`) : h; } catch (e) { return h; } }; })(deskGrid);
['e55man', 'e55liv', 'e55word', 'e55tr', 'e55give'].forEach(k => E14_OK.add(k));
