// ===================== Red flag procedure: back to the pit lane, a confirmed resumption time, a proper restart =====================
// On a red flag every car drives slowly back to the pit lane and waits at its team's box (a free tyre change is allowed).
// The restart order is the order at the red flag. Race control confirms the resumption time with at least 10 minutes'
// notice, then gives the 5, 3 and 1 minute and 15 second signals. At resumption the FIA's call is:
//   · standing restart: the Safety Car leads the cars round to the grid and pulls in, the cars line up on the grid and
//     start again from a standstill with the 5 lights, exactly like the start of the race;
//   · rolling restart: the cars are released from behind the Safety Car while still moving — only when a standing start
//     is judged unsafe, which in practice means a wet track.
// The same FIA procedure is used in every era (the Safety Car leads it even in years before it raced).
const RF_SIGNALS = [[600, '10 MINUTE SIGNAL'], [300, '5 MINUTE SIGNAL'], [180, '3 MINUTE SIGNAL'], [60, '1 MINUTE SIGNAL'], [15, '15 SECOND SIGNAL']];
const RF_LEAD = 180;                       // time for the cars to get back to the pit lane before the 10-minute signal can come
const rfClock = (race, t) => typeof p3HMS === 'function' ? p3HMS(p3Wall('race', race, t)) : fmtClock(t);
const rfRC = (race, tag, txt) => race.msg(`🚦[${tag}] ${txt}`, true);
const rfHasSC = race => !race.endu && !(typeof xr === 'function' && race.G && xr(race.G, 'scr') === 'none');   // every era; only a custom 'no Safety Car' rule set swaps the lap to the grid for a formation lap
function rfMode(race) {
  if (!rfHasSC(race)) return 'standing';
  return (race.wet || 0) > 0.45 || (race.red && race.red.kind === 'weather') ? 'rolling' : 'standing';   // a standing start is judged unsafe in the wet
}
// a new red flag: note the restart order, send everyone to the pits, set a resumption time that leaves room for the 10-minute notice
function rfBegin(race) {
  const R = race.red; if (!R || R.t0 != null) return;
  R.t0 = race.t; R.sig = {};
  const run = race.order().filter(c => !c.out && !c.finished);
  R.order = run.map(c => c.d.id);
  const lead = run[0]; R.down = {}; run.forEach(c => { R.down[c.d.id] = lead ? Math.max(0, Math.floor((lead.dist - c.dist) / race.L + 1e-6)) : 0; });   // laps behind the leader at the red flag
  const base = race.track.base || 90;
  run.forEach(c => { const left = Math.ceil(c.dist / race.L + 1e-6) * race.L - c.dist; c.rfRet = Math.max(8, left / race.L * base * 1.7); c.rfIn = false; c.pitReq = null; });
  R.until = Math.max(R.until || 0, race.t + RF_LEAD + 600);
  rfRC(race, 'RED', 'ALL CARS TO RETURN SLOWLY TO THE PIT LANE');
  rfRC(race, 'RED', `RESTART ORDER (ORDER AT THE RED FLAG): ${run.slice(0, 10).map((c, i) => `${i + 1} ${c.d.code}`).join(', ')}${run.length > 10 ? ' …' : ''}`);
}
const _rf2_red = simRedFlag;
simRedFlag = function (race) { const ok = _rf2_red.apply(this, arguments); if (ok && race.red) rfBegin(race); return ok; };
const _rf2_weather = rfWeather;
rfWeather = function (race) { const had = race.red; const r = _rf2_weather.apply(this, arguments); if (race.red && race.red !== had) rfBegin(race); return r; };
// the signals, and the cars reaching the pit lane
hxChain('onStep', (race, dt) => {
  const R = race.red; if (!R) return;
  if (R.t0 == null) rfBegin(race);
  if (R.phase === 'form') return;
  race.cars.forEach(c => { if (!c.rfIn && !c.out && !c.finished && race.t - R.t0 >= (c.rfRet || 0)) c.rfIn = true; });
  const left = R.until - race.t;
  RF_SIGNALS.forEach(([s, name]) => {
    if (R.sig[s] || left > s) return;
    R.sig[s] = 1;
    if (s === 600) {
      R.mode = rfMode(race);
      rfRC(race, 'RED', `THE RACE WILL RESUME AT ${rfClock(race, R.until)} — ${name}`);
      rfRC(race, 'RED', R.mode === 'rolling' ? 'THE RACE WILL RESUME BEHIND THE SAFETY CAR (ROLLING START)' : rfHasSC(race) ? 'CARS WILL FOLLOW THE SAFETY CAR TO THE GRID FOR A STANDING START' : 'CARS WILL COMPLETE A FORMATION LAP FOR A STANDING START');
    } else rfRC(race, 'RED', name);
  });
});
// the restart grid: the order at the red flag, every car on its own lap just past the line
function rfGrid(race) {
  const R = race.red, ids = (R.order || []).concat(race.cars.map(c => c.d.id).filter(id => !(R.order || []).includes(id)));
  const run = ids.map(id => race.cars.find(c => c.d.id === id)).filter(c => c && !c.out && !c.finished), n = run.length;
  // a car on the leader's lap that had not yet reached the line when the red flag came restarts on the leader's lap, not a lap down
  const ll = run.length ? Math.max(...run.map(c => c.laps)) : 0;
  run.forEach(c => { const want = ll - ((R.down || {})[c.d.id] || 0); if (c.laps < want) c.laps = want; });
  run.forEach((c, i) => { c.dist = c.laps * race.L + 2 + (n - 1 - i) * 8; c.pitT = 0; c.spin = 0; c.pitInfo = null; });
  return run;
}
// the first lap after the restart is timed from the restart and never counts as a best lap
function rfGo(race, run) {
  run.forEach(c => {
    c.cross[c.laps] = race.t; c.outLap = true; c.rfIn = false;
    if (race.ld || race.cw || c.cwPit) { c.cwPit = c.cwPit || new Set(); c.cwPit.add(c.laps + 1); }
  });
}
const _rf2_restart = simRestart;
simRestart = function (race) {
  const R = race.red; if (!R) return;
  if (R.phase === 'form' && !R.lights) {                      // the Safety Car pulls in, the cars line up on the grid: the 5 lights
    R.lights = { t0: race.t, hold: Math.round(rnd(0.2, 3) * 10) / 10, n: 0 };
    R.until = race.t + 4 + R.lights.hold;
    rfRC(race, 'GRN', rfHasSC(race) ? 'SAFETY CAR IN — CARS LINE UP ON THE GRID FOR A STANDING START' : 'CARS LINE UP ON THE GRID FOR A STANDING START');
    rfGantry(race, 0);
    return;
  }
  if (R.phase === 'form') {                                   // lights out
    const run = race.order().filter(c => !c.out && !c.finished);
    R.kind = 'done'; rfGantry(race, -1);
    _rf2_restart.apply(this, arguments);
    if (!race.red) rfGo(race, run);
    return;
  }
  // the resumption time: still too wet? then a new time, again with 10 minutes' notice
  if (R.kind === 'weather' && race.wet > 0.78) {
    if (Math.random() < 0.55) { race.wetTarget = rnd(0.45, 0.7); race.msg('🌦️ The rain is easing', true); }
    R.until = race.t + 600 + Math.round(rnd(0, 300) / 30) * 30; R.sig = {};
    rfRC(race, 'RED', `RESUMPTION DELAYED — TRACK CONDITIONS. A NEW RESUMPTION TIME WILL FOLLOW`);
    return;
  }
  const mode = R.mode || rfMode(race), run = rfGrid(race);
  if (mode === 'rolling') {
    race.red = null; race.flag = 'sc'; race.sc = 1; race.vsc = 0; race.scLapsLeft = 1; race.redLap = race.leaderLap;
    rfGo(race, run);
    rfRC(race, 'SC', 'PIT EXIT OPEN — CARS FOLLOW THE SAFETY CAR');
    race.msg('🟢 Race resumed behind the Safety Car — rolling restart, the Safety Car comes in at the end of this lap', true);
    return;
  }
  R.phase = 'form'; R.formT0 = race.t; R.until = race.t + Math.max(45, (race.track.base || 90) * 1.35);
  rfRC(race, 'GRN', rfHasSC(race) ? 'PIT EXIT OPEN — CARS FOLLOW THE SAFETY CAR TO THE GRID' : 'PIT EXIT OPEN — FORMATION LAP');
};
// the start gantry on the broadcast view, driven by race time: n lamps lit, -1 = lights out
function rfGantry(race, n) {
  if (typeof document === 'undefined' || race !== RACE) return;
  const gy = document.getElementById('gantry'); if (!gy) return;
  if (n >= 0) { gy.classList.remove('gone'); gy.querySelectorAll('.glamp').forEach((el, i) => el.classList.toggle('on', i < n)); if (n > 0) try { SND.light(); } catch (e) { } return; }
  gy.querySelectorAll('.glamp').forEach(el => el.classList.remove('on')); try { SND.go(); } catch (e) { }
  const m = document.getElementById('lomsg'); if (m) { m.textContent = 'LIGHTS OUT — THE RACE RESUMES!'; m.classList.add('show'); }
  setTimeout(() => { const g = document.getElementById('gantry'); if (g && !(RACE && RACE.red)) g.classList.add('gone'); const mm = document.getElementById('lomsg'); if (mm) mm.classList.remove('show'); }, 2200);
}
hxChain('onStep', race => {
  const R = race.red; if (!R || !R.lights) return;
  const n = Math.min(5, Math.floor(race.t - R.lights.t0) + 1);
  if (n !== R.lights.n) { R.lights.n = n; rfGantry(race, n); }
});
// where to draw a car during the suspension: driving back to the pit lane, at its box, or on the lap to the grid
function rfMapPos(race, c) {
  const R = race.red; if (!R || R.t0 == null || c.out || c.finished) return null;
  if (R.lights) return { frac: ((c.dist / race.L % 1) + 1) % 1 };
  if (R.phase === 'form') { const p = Math.max(0, Math.min(1, (race.t - R.formT0) / Math.max(1, R.until - R.formT0))), f = c.dist / race.L - (1 - p); return { frac: ((f % 1) + 1) % 1 }; }
  const el = race.t - R.t0, ret = c.rfRet || 30, f0 = c.dist / race.L, f1 = Math.ceil(f0 + 1e-6);
  if (el < ret) return { frac: f0 + (f1 - f0) * (el / ret) };
  const mates = race.cars.filter(x => x.t.id === c.t.id), k = Math.max(0, mates.indexOf(c));
  return { frac: f1, box: Math.min(0.97, pitBox(race, c) + k * 0.012) };
}
// the flag panel: the lap to the grid runs under the Safety Car (or as a formation lap before it existed)
dkFlagState = (function (prev) { return function (kind) {
  if (kind === 'race' && RACE && RACE.red && RACE.red.lights) return ['STANDING START · LIGHTS ' + RACE.red.lights.n + '/5', 'red'];
  if (kind === 'race' && RACE && RACE.red && RACE.red.phase === 'form') return rfHasSC(RACE) ? ['SAFETY CAR · TO THE GRID', 'yellow'] : ['FORMATION LAP', 'grey'];
  return prev.apply(this, arguments);
}; })(dkFlagState);
