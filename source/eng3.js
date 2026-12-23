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
  const G0 = typeof G !== 'undefined' ? G : null, S = G0 ? (G0.e3tr || (G0.e3tr = {})) : {};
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
  const G0 = race.G, env = (() => { try { return dkEnv(race.wet || 0, 0); } catch (e) { return { air: 22, track: 34, wind: 8, dir: 0 }; } })();
  const hz = typeof WK !== 'undefined' && WK && WK.fiaHeat;
  race.e3 = { tT: env.track, tgt: env.track, air: env.air, wind: env.wind, dir: env.dir, head: e3R(race.track.id + 'str') * 360, debris: null, fcN: 0, pred: null, predT: -99, heat: !!hz };
  if (race.e2) { race.e2.trackT = race.e3.tT; race.e2.airT = race.e3.air; }
  if (typeof WK !== 'undefined' && WK && race.G === G) e3ReturnFP();
  race.cars.forEach(c => { c.e3 = { brk: 0.4, eng: 0.4, fat: 0, issue: null, manage: false, rd: {}, flS: false }; });
  if (e3('e3Wind') && (race.e3.wind > 14 || e3Alt(race.track) > 600)) race.msg(`🌬️ ${e3Alt(race.track) > 600 ? `${e3Alt(race.track)} m above sea level — thin air: less downforce and cooling. ` : ''}Wind ${Math.round(race.e3.wind)} km/h, ${e3Head(race) > 3 ? 'a headwind' : e3Head(race) < -3 ? 'a tailwind' : 'a crosswind'} on the main straight`, false);
});
const e3Head = race => race.e3 ? race.e3.wind * Math.cos((race.e3.dir - race.e3.head) * Math.PI / 180) : 0; // + headwind on the main straight
// the live weather panels show the same temperatures and wind the race uses
dkEnv = (function (prev) { return function (wet, prog, tr, rd) {
  const e = prev.apply(this, arguments);
  try { if (tr == null && rd == null && typeof RACE !== 'undefined' && RACE && RACE.e3 && dkStage && dkStage() === 'race') { e.track = RACE.e3.tT; e.wind = RACE.e3.wind; e.dir = RACE.e3.dir; } } catch (x) { }
  return e;
}; })(dkEnv);

// ---------------- lap time ----------------
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) {
  let a = prev ? prev.apply(this, arguments) || 0 : 0; const E = race.e3, C = c.e3; if (!E || !C) return a;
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
}; }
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
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : null; if (m == null) m = 1; if (m === 0 || !race.e3 || !c.e3) return m;
  if (e3('e3Traits') && e3Has(c.d, 'starter') && race.leaderLap === 0 && c.dist < 260) m *= 1.02;
  return m;
}; }
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0 || !race.e3) return m;
  if (e3('e3Traits')) { if (e3Has(ahead.d, 'defender')) m *= 0.7; if (e3Has(c.d, 'overtaker')) m *= 1.35; }
  if (e3('e3Wind')) { const h = e3Head(race); m *= clamp(1 + h / 60, 0.75, 1.4); m *= 1 + (1 - e3Rho(race.track)) * 0.8; }
  if (e3('e3Rival')) { const h = e3RivH(race.G, c.d.id, ahead.d.id); if (h) m *= 1 + h * 0.25; }
  return m;
}; }
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1; const C = c.e3; if (!C || !race.e3) return m;
  if (e3('e3Fatigue')) m *= 1 + Math.max(0, C.fat - 0.3) * 1.2;
  if (e3('e3Wind') && race.e3.wind > 25) m *= 1 + (race.e3.wind - 25) * 0.02;
  if (e3('e3Brakes') && C.brk > 0.95) m *= 1.4;
  if (C.issue && C.issue.k === 'hyd') m *= 1.6;
  if (e3('e3Traits') && e3Has(c.d, 'nervy') && c.e2 && c.e2.def) m *= 1.3;
  if (race.G.year >= 2000) m *= race.G.year >= 2010 ? 0.65 : 0.8; // keeps the era retirement calibration with these extra risks on
  if (e3('e3Rival') && race._ord) { const i = race._ord.indexOf(c), a = race._ord[i - 1], b = race._ord[i + 1]; const h = Math.max(a ? e3RivH(race.G, c.d.id, a.d.id) : 0, b ? e3RivH(race.G, c.d.id, b.d.id) : 0); if (h) m *= 1 + h * 0.5; }
  return m;
}; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  let m = prev ? prev.apply(this, arguments) || 1 : 1; const C = c.e3; if (!C || !race.e3) return m;
  if (e3('e3Brakes') && C.eng > 0.95) m *= 2.2;
  if (e3('e3Wind')) m *= 1 + (1 - e3Rho(race.track)) * 0.6; // engines and cooling work harder in thin air
  if (race.G.year >= 2000) m *= 0.8; // keeps the era retirement calibration with these extra failure sources
  if (e3('e3Fail')) m *= 1.05; // a share of failures now limp on instead (keeps the era's retirement totals)
  return m;
}; }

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
      if (e3('e3Debris') && !race.sc && !race.red) { const f = Math.random(); race.e3.debris = { f, until: race.t + rnd(60, 160), turn: typeof e2Turn === 'function' ? e2Turn(race, f) : 1 }; race.msg(`🚦[YEL] DEBRIS ON TRACK AT TURN ${race.e3.debris.turn}`, false); if (race.rules.vsc && !race.vsc && Math.random() < 0.3) race.startVSC(); }
    }
  } catch (e) { }
  return r;
}; })(simCollision);

// ---------------- every lap ----------------
hxChain('onLap', (race, c, n) => {
  const E = race.e3, C = c.e3; if (!E || !C || c.out || c.finished) return;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null;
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
    if ((C.brk > 0.85 || C.eng > 0.85) && !C.rd.hot) { C.rd.hot = 1; if (c.player && typeof radio === 'function') radio(race, c, C.brk > 0.85 ? 'Brake temperatures are too high. Lift and coast, or get out of the dirty air.' : 'Engine temps are critical — we need clean air.', [['Drop back and cool', 'e3cool'], ['Keep attacking', 'e3atk']]); else if (c.fav) race.msg(`🔥 ${c.d.code}: ${C.brk > 0.85 ? 'brakes' : 'engine'} overheating — has to lift`, false); }
    if (C.brk < 0.7 && C.eng < 0.7) C.rd.hot = 0;
    if (C.brk > 1.0 && Math.random() < 0.05) { race.msg(`💥 ${c.d.code}: brake failure!`, true); race.retire(c, 'Brakes', 'auto'); return; }
    if (c.auto && (C.brk > 0.9 || C.eng > 0.9)) C.cool = n + 2;
  }
  // fatigue
  if (e3('e3Fatigue')) {
    const heat = Math.max(0, E.air - 26) / 14 * (E.heat ? 0.7 : 1), g = (race.track.df || 0.5), age = Math.max(0, (c.d.age || 28) - 32) / 20;
    C.fat = clamp(C.fat + (0.25 + heat + g * 0.4 + age) / race.laps * (e3Has(c.d, 'fit') ? 0.5 : 1) * (1.2 - (c.d.cons || 80) / 250) * 0.9, 0, 1.2);
    if (C.fat > 0.7 && !C.rd.fat && (c.player || c.fav)) { C.rd.fat = 1; race.msg(`🥵 ${c.d.code} is struggling physically — lap times dropping`, false); if (c.player && typeof radio === 'function') radio(race, c, 'I\'m cooked, the heat is brutal in here.'); }
  }
  // partial failures getting worse or fixed
  if (C.issue) {
    if (Math.random() < C.issue.fail / Math.max(6, race.laps - n)) { const w = C.issue.why; C.issue = null; race.msg(`🔧 ${c.d.code} retires in the pits (${w})`, c.player || c.fav); race.retire(c, w + ' (retired in the pits)', null); return; }
  }
  // race management
  if (e3('e3Manage') && c.auto && !c.player) {
    const left = race.laps - n;
    C.manage = !race.sc && gA > 3 && gB > 3.5 && left > 3 && c.wear < 0.8 && !(C.cool && n <= C.cool);
    if (gB < 1.5 && b && b.curLT < c.curLT && left < 15) C.manage = false;
    // free stop for the fastest-lap point
    const fl = race.G.rules && race.G.rules.fl, pl = (race.track.pit || 21) + 3;
    if (fl && left === 2 && !C.flS && i < 10 && gB > pl + 1 && !race.sc && race.slick && 'SMH'.includes(c.tyre) && (typeof e50FlStop !== 'function' || e50FlStop(race, c, gB, pl))) { C.flS = true; c.pitReq = 'S'; race.msg(`⏱️ ${c.d.code} pits for softs — going for the fastest lap`, c.player || c.fav || i < 3); }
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
  if (e3('e3Pred') && race.t - E.predT > 4 && race.started && race.leaderLap >= 1 && typeof DK !== 'undefined' && DK.tab === 'pred' && typeof RACE !== 'undefined' && RACE === race) { E.predT = race.t; try { E.pred = e3Predict(race); } catch (e) { } } // only while the tab is on screen (speed budget)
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
      if (c.player && typeof radio === 'function') radio(this, c, `I've got a ${kind} issue, car feels terrible.`, fix ? [['Box — try to fix it', 'e3fix'], ['Stay out and nurse it', 'stay']] : null);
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
    if (bad < 0.012 * (1.6 - cr.r / 100)) { const x = rnd(4, 14); s += x; race.msg(`🐢 ${c.d.code}: problem with the ${pick(['front-left', 'front-right', 'rear-left', 'rear-right'])} wheel nut — ${x.toFixed(1)}s lost`, true); }
    else if (bad < 0.014 * (1.6 - cr.r / 100) && race.e2 && race.e2.std) c.e3.loose = true; // released with a loose wheel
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
  const r = race && race.radio && race.radio.find(x => x.id === id); if (!r || !/^e3/.test(act || '')) return prev.apply(this, arguments);
  const c = r.c; r.actions = null; r.answer = act; if (!c.e3) return;
  if (act === 'e3cool') { c.e3.cool = c.laps + 2; c.e3.manage = true; radio(race, c, 'Copy, backing off for a couple of laps.'); }
  if (act === 'e3atk') { if (c.e2) c.e2.hard = c.laps + 2; radio(race, c, 'Copy, staying on him.'); }
  if (act === 'e3fix') { c.e3.tryFix = true; c.pitReq = c.pitReq || race.slick(c, race.laps - c.laps) || c.tyre; radio(race, c, 'Boxing.'); }
}; })(radioAction);
// teammates who feud ignore team orders more often
radioAction = (function (prev) { return function (race, id, act) {
  const r = race && race.radio && race.radio.find(x => x.id === id);
  if (r && act === 'swap' && e3('e3Rival')) { const c = r.c, m = race.cars.find(x => x !== c && x.t.id === c.t.id); if (m && e3RivH(race.G, c.d.id, m.d.id) >= 0.5 && Math.random() < 0.5) { r.actions = null; r.answer = act; r.e3ref = true; radio(race, c, pick(['No way. I\'m not letting him by.', 'Forget it — not after what he did.'])); race.msg(`📻 ${c.d.code} refuses the team order — the feud with ${m.d.code} goes on`, true); return; } }
  return prev.apply(this, arguments);
}; })(radioAction);

// ---------------- stewards' papers for the new offences ----------------
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r;
  const pen = !!(e.sec || (e.kind && e.kind !== 'REP')), dec = typeof e2DecTxt === 'function' ? e2DecTxt(e) : (e.sec ? `${e.sec} second time penalty.` : 'No further action.');
  if (e.what === 'PIT EXIT LINE') return { fact: 'Crossing the white line at the pit exit.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.8.6 of the FIA F1 Regulations (the pit-exit lines define the track) and the Race Director's Event Notes.`, dec,
    why: pen ? `Car ${x.no} crossed the line separating the pit exit road from the track. The Stewards impose the standard penalty.` : `Car ${x.no} touched the line at the pit exit but did not cross it with all four wheels. No further action.` };
  if (e.what === 'PIT EXIT RED') return { fact: 'Leaving the pit lane while the pit-exit light was red.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B1.6.3e of the FIA F1 Regulations.`, dec,
    why: `Car ${x.no} passed the end of the pit lane while the light was red.` };
  if (e.what === 'UNSAFE CONDITION') return { fact: 'Car released from the pit stop position in an unsafe condition (loose wheel).', inf: 'Breach of Article B1.6.2b of the FIA F1 Regulations.', dec: 'Ten second stop-and-go penalty, converted to a time penalty as the car retired. The Competitor is fined €5,000.',
    why: `Car ${x.no} was released with a wheel not correctly fitted. The wheel came off on the out-lap.` };
  return null;
}; })(fiaPaper);

// ---------------- tyre sets: practice runs, returns, reservations ----------------
function e3SetsOk() { return e3('e3Sets') && typeof WK !== 'undefined' && WK && WK.sets; }
// keep one soft for Q3 and the two race sets: an AI driver won't use them early
function e3Reserve(did, comp, sess) {
  const s = setsLeft(did, comp); if (!s) return false;
  if (comp === 'S' && sess !== 'q3' && s.fresh <= 1) return true;
  if ((comp === 'M' || comp === 'H') && /^fp/.test(sess) && s.fresh <= 1) return true;
  return false;
}
if (typeof FPLive !== 'undefined') FPLive.prototype.step = (function (prev) { return function (dt) {
  const r = prev.apply(this, arguments);
  try {
    if (!e3SetsOk() || !this.cars) return r;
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
  const plan = (typeof WK !== 'undefined' && WK && WK.qtime) || {};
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
  const QS = typeof curQS === 'function' ? curQS() : null, stage = QS && QS.stage, final = !S.cut || /Q3|Shootout/i.test(S.label || '') || stage === 3;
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
  try { if (e3('e3Fcst') && typeof WK !== 'undefined' && WK && WK.weather === w && G && !G.spectator) { const F = e3Forecast(WK); if (!F.rows.length && F.start === 'dry') return track.rain > 0.25 ? '☁️ Dry, clouds about (radar shows no rain)' : '☀️ Dry all race'; const p = []; if (F.start !== 'dry') p.push(F.start === 'wet' ? '🌧️ Wet at the start' : '🌦️ Damp track at the start'); F.rows.forEach(x => p.push(`${x.rain ? '🌧️ Rain' : '🌤️ Drying'} ~lap ${x.lap} (±${x.err}, ${x.p}%)`)); return p.join(' · '); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(forecastText);

// ---------------- live race predictions ----------------
function e3Predict(race) {
  const ord = race.order().filter(c => !c.out), lead = ord[0]; if (!lead) return null;
  const left = Math.max(0, race.laps - lead.laps), pit = (race.track.pit || 21) + 2.5;
  const base = ord.map(c => {
    const gap = c === lead ? 0 : ((lead.laps - c.laps) * race.L + (lead.dist % race.L) - (c.dist % race.L)) / (race.L / Math.max(1, c.curLT));
    const pace = (c.e2 && c.e2.ema) || c.curLT, rate = race.wearRate ? race.wearRate(c) : 0.012;
    let need = !c.finished && left > 0 && 'SMH'.includes(c.tyre) && c.wear + rate * left > 0.85 ? Math.ceil((c.wear + rate * left - 0.85) / 0.75 + 0.01) : 0;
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
      const QS = typeof curQS === 'function' ? curQS() : null, st = QS && QS.stage, s = setsLeft(e.d.id, 'S');
      if (st && st < 3 && s && s.fresh <= 1 && s.used > 0) { const w = takeSet(e.d.id, 'S', 'used'); returnSet(e.d.id, 'S', Math.max(w, 0.18) + 0.1); return w * 3; }
    }
  } catch (x) { }
  return prev ? prev.apply(this, arguments) : 0;
}; }
