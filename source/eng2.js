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
const e2Std = r => !!r && !(r.wc || r.cc || r.ar || r.cw || r.th || r.yd || r.fk || r.pe || r.elimR || r.elim || r.h2h || (r.kos && r.kos.duel) || (r.ld && r.ld.duel));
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
const e2Car = c => typeof p3Car === 'function' ? p3Car(c) : `CAR ${c.d.num || ''} (${c.d.code})`;

Object.assign(FIA_APPLIED, {
  'B1.8.4': 'Local yellow flags: cars passing a single waved yellow slow down, a double waved yellow slows them a lot; no overtaking in that marshalling sector. Ignoring a double yellow is investigated.',
  'B1.8.6': 'A pass completed off the track must be given back (the Race Director lets the driver return the place) or the stewards investigate leaving the track and gaining an advantage.',
  'B1.8.7': 'A car with significant damage (a loose front wing) is shown the black-and-orange flag and must come into the pits.',
  'B5.11.1': 'False start: a car moving before the lights go out is investigated and given a time penalty.',
  'B5.12.2': 'No overtaking while the VSC is in use.',
  'B6.3.6': 'Two different dry compounds in a dry race — the strategy AI plans around it (undercuts and covers still respect it).'
});

// ---------- race set-up ----------
const e2Temp = track => { const C = typeof FIA_CLIMATE !== 'undefined' && FIA_CLIMATE[track.id]; return (C ? C[0] : 23) + gauss() * 2.5; };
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
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const E = race.e2, C = c.e2; if (!E || !C) return a;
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
}; }
// set-up window, form and home race also count in practice and qualifying, so they go on the base lap time
function e2Concept(G0, t) {
  const S = G0.e2con || (G0.e2con = {}); const k = t.id;
  if (!S[k] || S[k].y !== G0.year) {
    let h = 0; String(k + G0.year).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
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
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0) return m;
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
}; }

// ---------- overtaking ----------
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m;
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
}; }

// ---------- incident risk: pressure ----------
function e2TitleFight(G0, d) {
  if (!G0 || !G0.cal || G0.round < G0.cal.length - 3) return false;
  const pts = Object.values(G0.drivers).filter(x => x.team).map(x => x.pts || 0).sort((a, b) => b - a); return pts.length && (d.pts || 0) >= pts[0] - 26 && (d.pts || 0) > 0;
}
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1; const C = c.e2; if (!C || !race.e2) return m;
  if (e2('e2Driver')) { if (C.def) m *= 1 + (100 - c.d.cons) / 120; if (e2Home(c, race.track)) m *= 1.08; if (e2TitleFight(race.G, c.d)) m *= 1.18; }
  if (C.hard) m *= 1.25;
  if (e2('e2Era')) m *= e2EraMul('c', race.G.year);
  return m;
}; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1;
  if (e2('e2Comp')) { const g = e2Gb(race.G, c.d.id); m *= 1 + Math.max(0, g.n - e2GbLife(race.G) + 1) * 0.15; }
  if (e2('e2Era')) m *= e2EraMul('m', race.G.year);
  return m;
}; }

// ---------- every lap ----------
hxChain('onLap', (race, c, n) => {
  const E = race.e2, C = c.e2; if (!E || !C || c.out || c.finished) return;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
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
    else if (!e5Heat() && c.age === 2 && E.trackT < 34 && Math.random() < (c.tyre === 'S' ? 0.28 : 0.14) * (1 - (c.d.tyre - 60) / 80)) { C.grain = rint(3, 5); if (e2Loud(c)) { race.msg(`🛞 ${c.d.code}: front graining on the ${TYRES[c.tyre].name}s`, false); if (c.player && typeof radio === 'function') radio(race, c, pick(['Fronts are graining, I\'m sliding everywhere.', 'Graining on the front-left, give me a few laps.'])); } }
  }
  // fuel
  if (e2('e2Fuel') && !race.refuel) {
    C.fuel += race.sc ? 0.3 : race.vsc ? 0.22 : c.mode === 'push' ? -0.17 : c.mode === 'save' ? 0.12 : -0.035;
    if (c.ers === 'overtake') C.fuel -= 0.03;
    if (C.fuel < 0 && !C.rd.fuel && race.laps - n > 2) { C.rd.fuel = 1; if (c.player && typeof radio === 'function' && e2('e2Radio')) radio(race, c, 'We\'re marginal on fuel. We need lift and coast.', [['Lift and coast', 'e2save'], ['Keep pushing', 'e2push']]); }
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
  if (c.player && e2('e2Radio') && typeof radio === 'function' && !c.pitReq && race.laps - n > 6 && 'SMH'.includes(c.tyre)) {
    if (a && gA < 2.2 && c.wear > c.planStop - 0.13 && c.wear < c.planStop && !C.rd.uc && a.stops <= c.stops && !a.player) { C.rd.uc = c.stops + 1; radio(race, c, `Box now and we can undercut ${a.d.code}.`, [['Box for the undercut', 'box'], ['Stay out', 'stay']]); }
    if (b && b.stops > c.stops && b.age <= 1 && gB < 3.5 && !C.rd.cov && !b.player) { C.rd.cov = c.stops + 1; radio(race, c, `${b.d.code} has pitted. Do we cover?`, [['Box to cover', 'box'], ['Stay out (overcut)', 'stay']]); }
  }
  if (C.rd.uc && C.rd.uc <= c.stops) C.rd.uc = 0;
  if (C.rd.cov && C.rd.cov <= c.stops) C.rd.cov = 0;
  // defend-or-let-go call for the player
  if (c.player && e2('e2Radio') && e2('e2Battle') && typeof radio === 'function' && b && b.e2 && b.e2.atk === c.d.id && b.e2.atkN === 2 && !b.player) radio(race, c, `${b.d.code} is all over me!`, [['Defend hard', 'e2def'], ['Let him go', 'e2let']]);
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
        if (pack.length) { const x = pick(pack), y = ord[ord.indexOf(x) - 1]; if (y && typeof simCollision === 'function') { race.msg(`⚠️ Turn 1 scramble: ${x.d.code} and ${y.d.code} make contact!`, true); simCollision(race, x, y); } }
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
  const ord = this._ord || this.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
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
  const r = race && race.radio && race.radio.find(x => x.id === id); if (!r || !/^e2/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act; const ign = Math.random() < clamp(0.04 + (70 - (c.d.morale ?? 70)) / 300, 0.02, 0.2);
  if (ign) { r.e2ign = true; radio(race, c, pick(['Negative. I\'m staying on it.', 'Not now!', 'Let me race!'])); race.msg(`📻 ${c.d.code} ignores the call`, true); return; }
  if (act === 'e2save') { c.mode = 'save'; radio(race, c, 'Copy, lifting.'); }
  if (act === 'e2push') { c.mode = 'push'; }
  if (act === 'e2def' && c.e2) { c.e2.hard = c.laps + 3; radio(race, c, 'Copy, he\'s not getting by.'); }
  if (act === 'e2let' && c.e2) { const ord = race.order(), b = ord[ord.indexOf(c) + 1]; if (b) { c.e2.letgo = b.d.id; c.e2.letgoL = c.laps; radio(race, c, 'OK, I\'ll let him through and save the tyres.'); } }
}; })(radioAction);
// Safety Car call for the player (any car that isn't on auto)
hxChain('onStep', race => {
  if (!race.e2 || !e2('e2Radio') || typeof radio !== 'function') return;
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
if (typeof _q16_QualiLive !== 'undefined' && _q16_QualiLive !== QualiLive) _q16_QualiLive.prototype.step = (function (prev) { return function () { const r = prev.apply(this, arguments); try { e2QualiStep(this); } catch (e) { } return r; }; })(_q16_QualiLive.prototype.step);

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
  const d = e.kind === 'DT' ? `Drive-through penalty${e.conv ? `, converted to ${e.conv} seconds added to the elapsed race time (Article B1.9.6c)` : ''}.` : e.kind === 'SG' ? `Ten second stop-and-go penalty${e.conv ? `, converted to ${e.conv} seconds added to the elapsed race time (Article B1.9.6c)` : ''}.` : e.kind === 'REP' ? 'Reprimand (Driving).' : e.sec ? `${e.sec} second time penalty.` : 'No further action.';
  return d + (e.ppTot != null && typeof fiaPPTxt === 'function' && (e.sec || e.kind) ? `<br>${fiaPPTxt(e)}` : '');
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
