// ===================== FIA RULEBOOK, PART 2 =====================
// Stewards (penalty points, race bans, reprimands, drive-through and stop-and-go), race classification,
// red flag and Safety Car procedures, wet and aborted starts, Heat Hazard, parc fermé, cost cap breaches
// and testing limits. Everything here only runs when fiaOn() (see fiareg.js).
Object.assign(FIA_APPLIED, {
  'A3.3.1': 'Penalty points go on the driver\'s Super Licence for 12 months; 12 points means a ban from the next Competition, after which 12 points are removed.',
  'B1.9.5': 'Stewards hand out 5/10-second, drive-through and ten-second stop-and-go penalties, reprimands and grid drops. A fifth reprimand in a season (four for driving) brings a 10 grid place penalty.',
  'B1.9.6': '5/10-second penalties are served at the next stop or added to the time; drive-through and stop-and-go are served within two crossings of the line (not under SC/VSC), or become 20 / 30 seconds in the last three laps.'
});
const fiaOrd = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th');
const fiaIsRace = S => !!S && S.leaderLap !== undefined && !S.elim;

// ---------- A3.3.1 penalty points and race bans ----------
function fiaPPList(id) { G.fiaPP = G.fiaPP || {}; return G.fiaPP[id] = G.fiaPP[id] || []; }
function fiaPPTot(id) { const Y = G.year, R = G.round; return fiaPPList(id).filter(p => !p.gone && (p.y > Y - 1 || (p.y === Y - 1 && p.r >= R))).reduce((a, p) => a + p.n, 0); }
function fiaNextComp() { return G.round + 1 < G.cal.length ? { y: G.year, r: G.round + 1 } : { y: G.year + 1, r: 0 }; }
function fiaPPAdd(id, n, why) {
  if (!n || !fiaOn()) return fiaPPTot(id);
  fiaPPList(id).push({ y: G.year, r: G.round, n, why });
  let tot = fiaPPTot(id); const d = G.drivers[id];
  if (tot >= 12 && !(G.fiaBan && G.fiaBan[id])) {
    const nx = fiaNextComp(); (G.fiaBan = G.fiaBan || {})[id] = nx;
    // 12 points come off once the ban is set (oldest first)
    let left = 12; for (const p of fiaPPList(id)) { if (left <= 0) break; if (p.gone) continue; const k = Math.min(p.n, left); p.n -= k; left -= k; if (!p.n) p.gone = true; }
    try { news(G, `⛔ ${d ? d.name : id} reaches ${tot} penalty points and is suspended from the next Competition${nx.y === G.year ? ` (Round ${nx.r + 1})` : ''} — Art. A3.3.1. A reserve driver will race instead.`); } catch (e) { }
  }
  return tot;
}
function fiaPPTxt(e) { return e.ppAdd ? `${e.ppAdd} penalty point${e.ppAdd > 1 ? 's' : ''} (total ${e.ppTot} point${e.ppTot === 1 ? '' : 's'} for the 12-month period).` : 'No penalty points.'; }
// a banned driver sits the weekend out; the best free driver (or the team's reserve) stands in
weekendEntries = (function (prev) { return function (G0) {
  const list = prev.apply(this, arguments);
  if (!fiaOn(G0) || !G0.fiaBan) return list;
  Object.entries(G0.fiaBan).forEach(([id, b]) => {
    if (b.y !== G0.year || b.r !== G0.round) return;
    const en = list.find(e => e.d.id === id); if (!en) { delete G0.fiaBan[id]; return; }
    const used = new Set(list.map(e => e.d.id));
    let sub = Object.values(G0.drivers).filter(x => !x.team && !x.retired && !used.has(x.id) && (x.age || 25) < 42).sort((a, b) => ((b.pace || 0) + (b.craft || 0)) - ((a.pace || 0) + (a.craft || 0)))[0];
    if (!sub) {
      const rid = en.t.id + '-reserve';
      sub = G0.drivers[rid] || (G0.drivers[rid] = Object.assign({}, en.d, { id: rid, name: `${en.t.name} reserve`, code: 'RES', num: 99, team: null, pts: 0, wins: 0, pods: 0, poles: 0, res: [], salary: 0, contract: 0 }));
      ['pace', 'craft', 'tyre', 'wet', 'cons'].forEach(k => { if (typeof sub[k] === 'number') sub[k] = Math.max(40, en.d[k] - 6); });
    }
    sub.fiaStandIn = { team: en.t.id, for: id, y: G0.year, r: G0.round };
    en.d = sub; b.done = true;
    try { news(G0, `🔁 ${sub.name} replaces the suspended ${G0.drivers[id].name} at ${en.t.name} this weekend (Art. A3.3.1).`); } catch (e) { }
  });
  return list;
}; })(weekendEntries);
applyRaceResult = (function (prev) { return function (G0) {
  const out = prev.apply(this, arguments);
  if (G0.fiaBan) Object.keys(G0.fiaBan).forEach(id => { if (G0.fiaBan[id].done) delete G0.fiaBan[id]; });
  return out;
}; })(applyRaceResult);

// ---------- B1.9.5f reprimands ----------
function fiaRepAdd(id, driving) {
  const L = (G.fiaRep = G.fiaRep || {})[id] = (G.fiaRep[id] || []).filter(x => x.y === G.year);
  L.push({ y: G.year, r: G.round, driving }); G.fiaRep[id] = L;
  const n = L.length, drv = L.filter(x => x.driving).length, grid = n === 5 && drv >= 4;
  return { n, grid };
}
function fiaRepGrid(id, now) {
  const d = G.drivers[id];
  if (now && WK && WK.grid && WK.stage !== 'race' && WK.stage !== 'results') { const en = WK.grid.find(x => x.d.id === id); if (en) { applyGridPenalty(en, 10, 'fifth reprimand of the season (Art. B1.9.5f)'); return; } }
  (G.fiaNextGrid = G.fiaNextGrid || {})[id] = (G.fiaNextGrid[id] || 0) + 10;
  try { news(G, `⚠️ ${d ? d.name : id}: fifth reprimand of the season — 10 grid place penalty at the next Race (Art. B1.9.5f).`); } catch (e) { }
}
// carried-over grid penalties are applied when the next race grid is formed
fiaGridInit = (function (prev) { return function (WK0) {
  const fresh = !WK0.gridQ; prev.apply(this, arguments);
  if (!fresh || !WK0.gridQ || !G.fiaNextGrid) return;
  Object.entries(G.fiaNextGrid).forEach(([id, n]) => { const en = WK0.grid.find(x => x.d.id === id); if (en) { delete G.fiaNextGrid[id]; applyGridPenalty(en, n, 'fifth reprimand of the season (Art. B1.9.5f)'); } });
}; })(fiaGridInit);

// ---------- B1.9.5 / B1.9.6 race decisions ----------
function fiaDecide(S, v) {
  if (!fiaIsRace(S) || !fiaOn(S.G)) return null;
  if (v.fixed != null) return { sec: v.fixed };
  const c = v.c; if (c.out) return { sec: 0 };
  const r = Math.random(), kind = r < 0.42 ? 0 : r < 0.52 ? 'REP' : r < 0.82 ? 5 : r < 0.92 ? 10 : r < 0.98 ? 'DT' : 'SG';
  if (typeof kind === 'number') return { sec: kind };
  v.fiaKind = kind;
  const car = p3Car(c), why = v.why;
  if (kind === 'REP') {
    if (typeof stwDec === 'function') stwDec(S, v, 0);
    p3RC(S, 'STW', `FIA STEWARDS: REPRIMAND FOR ${car} — ${why}`, { c, why, tag: 'REP', cls: 'nfa' });
    return { handled: true };
  }
  // in the last three laps (or after the flag) the penalty becomes 20 / 30 seconds
  const lead = S.order()[0], late = c.finished || (lead && S.laps - lead.laps <= 3);
  if (late) { v.fiaConv = kind === 'DT' ? 20 : 30; c.penalty = (c.penalty || 0) + v.fiaConv; c.penWhy = why.charAt(0) + why.slice(1).toLowerCase(); }
  else c.fiaServe = { kind, why, given: c.laps };
  if (typeof stwDec === 'function') stwDec(S, v, late ? v.fiaConv : 0);
  const nm = kind === 'DT' ? 'DRIVE-THROUGH PENALTY' : 'TEN SECOND STOP-AND-GO PENALTY';
  p3RC(S, 'STW', `FIA STEWARDS: ${nm} FOR ${car} — ${why}${late ? ` (CONVERTED TO ${v.fiaConv} SECONDS)` : ''}`, { c, why, tag: kind === 'DT' ? 'DT' : 'S&G', cls: 'pen' });
  S.msg(`⚖️ ${c.d.code}: ${kind === 'DT' ? 'drive-through' : 'stop-and-go'} penalty${late ? ` — converted to +${v.fiaConv}s` : ' — must be served within two laps'}`, c.player || c.fav);
  return { handled: true };
}
// stewards' decisions carry penalty points; reprimands count towards the fifth
stwDec = (function (prev) { return function (S, v, sec) {
  prev.apply(this, arguments);
  if (!fiaOn()) return;
  const st = typeof stwStore === 'function' ? stwStore() : null, ev = st && st.ev[st.ev.length - 1];
  const kind = v.fiaKind || null, what = v.what || 'INCIDENT';
  const team = what === 'UNSAFE RELEASE' || what === 'TYRE' || what === 'TL' || what === 'PIT LANE SPEEDING';
  const pp = team || !(sec || kind) || kind === 'REP' ? 0 : kind === 'DT' || kind === 'SG' ? 3 : sec >= 10 ? 2 : 1;
  const tot = pp ? fiaPPAdd(v.c.d.id, pp, what) : fiaPPTot(v.c.d.id);
  let rep = null; if (kind === 'REP') { rep = fiaRepAdd(v.c.d.id, true); if (rep.grid) fiaRepGrid(v.c.d.id, false); }
  if (ev && ev.id === v.c.d.id) Object.assign(ev, { kind, ppAdd: pp, ppTot: tot, conv: v.fiaConv || null }, rep ? { repN: rep.n, repGrid: rep.grid } : {});
}; })(stwDec);
// qualifying hearings (impeding): the grid drop carries a point, reprimands count too
function fiaStwOut(sess, e) {
  if (!fiaOn() || e.fiaDone) return; e.fiaDone = true;
  if (e.k !== 'imp') return;
  if (e.out === 'grid') { e.ppAdd = 1; e.ppTot = fiaPPAdd(e.id, 1, 'Impeding'); }
  else if (e.out === 'rep') { const r = fiaRepAdd(e.id, true); e.repN = r.n; e.repGrid = r.grid; if (r.grid) fiaRepGrid(e.id, sess === 'q'); }
}
// serving: the next time the car crosses the line it goes through the pit lane (not under SC/VSC)
hxChain('onLap', (race, c, n) => {
  const P = c.fiaServe; if (!P || c.out || c.finished) return;
  if (race.sc || race.vsc || race.red) return;
  const lane = Math.max(12, (race.track.pit || 21) - 2.5) * (typeof simC === 'function' ? simC('pitLoss') : 1);
  c.pitT += lane + (P.kind === 'SG' ? 10 : 0); c.fiaServe = null; c.penServed = (c.penServed || 0) + (P.kind === 'SG' ? 10 : 0);
  race.msg(`🚦 ${c.d.code} serves the ${P.kind === 'DT' ? 'drive-through' : 'stop-and-go'} penalty (Art. B1.9.6)`, c.player || c.fav);
  if (typeof p3RC === 'function') p3RC(race, 'STW', `${p3Car(c)} HAS SERVED THE ${P.kind === 'DT' ? 'DRIVE-THROUGH' : 'STOP-AND-GO'} PENALTY`, { c, why: P.why, tag: 'SERVED', cls: 'nfa' });
});

// ---------- B2.5.5 / B2.3.5 classification: 90% of the winner's laps ----------
Object.assign(FIA_APPLIED, {
  'B2.5.5': 'Cars covering less than 90% of the winner\'s laps (rounded down) are not classified and score nothing; a car that retires after covering 90% is still classified.',
  'B2.3.5': 'Sprint classification: the same 90% rule.',
  'B5.13.4': 'Before the Safety Car comes in, lapped cars are told to overtake, unlap themselves and join the back of the queue.',
  'B5.13.5': 'Once lapped cars may overtake, the Safety Car comes in at the end of the following lap.',
  'B5.13.6': 'SAFETY CAR IN THIS LAP: the leader controls the pace to the restart.',
  'B5.14': 'Red flag: cars wait in the pit lane, may change tyres and repair damage; at least 10 minutes in Chequered Decades.',
  'B5.15': 'Resumption from a standing start in the running order; wet resumptions behind the Safety Car.',
  'B5.8.3': 'An aborted start adds a formation lap and shortens the race by one lap.',
  'B5.10.8': 'Heavy rain at the start: the race starts behind the Safety Car, then a standing start once the track allows (rolling start if it stays wet).',
  'B5.10.9': 'Rolling start behind the Safety Car when the track stays too wet for a standing start.',
  'B1.5.10': 'Heat Hazard declared when the forecast Heat Index exceeds 31°C: cooling systems fitted and the minimum mass rises 5 kg (about 0.15 s a lap).',
  'C4.6': 'Heat Hazard Mass Increase: 5 kg.',
  'B3.5': 'Parc fermé from qualifying: setups are locked. Breaking parc fermé (a setup change or new parts) means starting from the pit lane.',
  'D9': 'Overspending the cost cap is a breach: under 5% a Minor Overspend (fine, cut to wind tunnel time), 5% or more a Material Overspend (bigger fine and cut, and a constructors\' points deduction).',
  'B11.2.7': 'Testing of current cars only in the official opportunities: private running is limited to pre-season; no in-season private testing.'
});
function fiaClassify(race) {
  const res = race.result; if (!res || !res.length || race.h2gp || race.wcDone) return;
  const W = Math.max(...res.filter(r => !r.out).map(r => r.laps), 0), need = Math.floor(W * 0.9);
  res.forEach(r => {
    if (!r.out && r.laps < need) { r.out = 'Not classified (under 90% distance)'; r.nc = true; if (r.c) r.c.nc = true; }
    else if (r.out && !r.nc && r.laps >= need && W > 0 && !/disq|DSQ/i.test(String(r.out))) { r.retCls = r.out; r.out = null; }
  });
}
applyRaceResult = (function (prev) { return function (G0, race) { if (fiaOn(G0) && race && !race.sprint) { try { fiaClassify(race); } catch (e) { console.error(e); } } return prev.apply(this, arguments); }; })(applyRaceResult);
applySprintResult = (function (prev) { return function (G0, race) { if (fiaOn(G0) && race) { try { fiaClassify(race); } catch (e) { console.error(e); } } return prev.apply(this, arguments); }; })(applySprintResult);

// ---------- B5.13.4-6 Safety Car: lapped cars may overtake, SC in at the end of the following lap ----------
hxChain('onLap', (race, c) => {
  if (!fiaOn(race.G) || !race.sc || race.scLapsLeft !== 1 || race._fiaUnlap || c.laps !== race.leaderLap) return;
  race._fiaUnlap = true;
  const ord = race.order().filter(x => !x.out && !x.finished), lead = ord[0];
  const lapped = race.leaderLap >= 2 ? ord.filter(x => lead.dist - x.dist > race.L * 0.98 && x.pitT <= 0) : [];
  if (lapped.length) {
    const tail = ord.filter(x => !lapped.includes(x)).pop(); let back = tail ? tail.dist : lead.dist;
    lapped.forEach(x => { back -= 14; x.dist = Math.max(x.dist, back); const nl = Math.floor(x.dist / race.L); if (nl > x.laps) { x.laps = nl; x.cross[nl] = race.t; } });
    race.msg(`🟨 LAPPED CARS MAY NOW OVERTAKE (${lapped.map(x => x.d.code).join(', ')}) — Art. B5.13.4`, true);
  }
  race.msg('🟨 SAFETY CAR IN THIS LAP — the leader controls the pace to the restart (Art. B5.13.6)', true);
});
hxChain('onStep', race => { if (!race.sc && race._fiaUnlap) race._fiaUnlap = false; });

// ---------- B5.7-B5.10 starts: heavy rain behind the Safety Car, aborted starts ----------
hxChain('raceInit', race => {
  if (!fiaOn(race.G)) return;
  const say = (m, imp) => (race._fiaQ = race._fiaQ || []).push([m, imp]); // the grid screen clears the log after the race is created: post these once it starts
  if (race.wet >= 0.6 && race.rules && race.rules.sc !== false) {
    race.cars.forEach(c => { if (c.stalled) { c.pitT = 0; c.stalled = false; } });
    race.startSC(); race.scLapsLeft = rint(2, 4); race._fiaWetStart = true;
    say('🌧️ START BEHIND THE SAFETY CAR — track too wet for a standing start (Art. B5.10)', true);
  } else if (Math.random() < 0.02) {
    race.laps = Math.max(2, race.laps - 1); if (race.laps0) race.laps0 = Math.max(2, race.laps0 - 1);
    say(`🟧 ABORTED START — extra formation lap, race shortened to ${race.laps} laps (Art. B5.8.3)`, true);
  }
  // Heat Hazard: 5 kg more minimum mass
  const hh = WK && WK.fiaHeat; if (hh && (race.sprint ? hh.sprint : hh.race)) { race._fiaHeat = true; say(`🌡️ HEAT HAZARD in force (Heat Index ${hh.hi.toFixed(1)}°C) — cooling systems fitted, minimum mass +5 kg (Art. B1.5.10)`, true); }
  // parc fermé breaches start from the pit lane
  if (!race.sprint && WK && WK.fiaPitStart) {
    const minD = Math.min(...race.cars.map(c => c.dist));
    race.cars.filter(c => WK.fiaPitStart[c.d.id]).forEach((c, i) => { c.dist = minD - 30 - i * 10; c.pitT = Math.max(c.pitT, 4 + i * 1.5); c.pitLaneStart = true; say(`🔧 ${c.d.code} starts from the pit lane (parc fermé changes, Art. B3.5)`, c.player || c.fav); });
  }
});
hxChain('onStep', race => { if (race._fiaQ && race.t > 0) { const q = race._fiaQ; race._fiaQ = null; q.forEach(([m, imp]) => race.msg(m, imp)); } });
// once the Safety Car comes in after a wet start: standing start if the track allows, otherwise a rolling start
hxChain('onStep', race => {
  if (!race._fiaWetStart || race.sc) return;
  race._fiaWetStart = false;
  if (race.wet < 0.6) {
    const ord = race.order().filter(c => !c.out && !c.finished);
    for (let i = 1; i < ord.length; i++) { const c = ord[i], p = ord[i - 1], tgt = Math.min(p.dist - 14, (c.laps + 1) * race.L - 1); if (tgt > c.dist) c.dist = tgt; }
    race.msg('🟢 STANDING START — the cars line up on the grid in the running order (Art. B5.10.8)', true);
  } else race.msg('🟢 ROLLING START — the Safety Car comes in and the race starts on the move (Art. B5.10.9)', true);
});
// ---------- B1.5.10 / C4.6 Heat Hazard ----------
const FIA_CLIMATE = { sgp: [29, 78], qat: [28, 62], mia: [30, 65], sep: [32, 70], bhr: [25, 50], sau: [27, 62], abu: [27, 55], hun: [29, 45], mex: [21, 40], bra: [24, 60], usa: [28, 50], aze: [24, 55], jpn: [22, 60], chn: [20, 55], aus: [21, 50], ita: [27, 45], bcn: [26, 55], mad: [30, 30], aut: [24, 50], gbr: [20, 60], bel: [19, 65], ned: [19, 70], can: [24, 55], mon: [23, 60], lvg: [12, 30], imo: [22, 55], dal: [33, 55], phx: [24, 30], kya: [24, 50], jac: [30, 70], bai: [25, 55], bud: [30, 55], yeo: [22, 60], ind: [27, 55], val: [29, 60], ist: [25, 50], por: [24, 50], soc: [20, 60], nur: [18, 60], hok: [24, 55], mug: [26, 50], ric: [27, 45], mag: [24, 55], est: [24, 55], jer: [24, 50], ade: [26, 40], det: [27, 60], fuj: [20, 70] };
function fiaHeatIndex(T, RH) { // Rothfusz regression, in °C
  const F = T * 9 / 5 + 32; if (F < 80) return T;
  const HI = -42.379 + 2.04901523 * F + 10.14333127 * RH - 0.22475541 * F * RH - 0.00683783 * F * F - 0.05481717 * RH * RH + 0.00122874 * F * F * RH + 0.00085282 * F * RH * RH - 0.00000199 * F * F * RH * RH;
  return (HI - 32) * 5 / 9;
}
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (WK && fiaOn() && typeof dkEnv === 'function') {
      // typical race-time air temperature and humidity by venue, ±3°C / ±10% from year to year
      const cl = FIA_CLIMATE[WK.track.id] || FIA_CLIMATE[(WK.track.id || '').replace(/\d+$/, '')], rr = seeded('heat:' + WK.track.id + ':' + G.year + ':' + WK.round);
      const e = cl ? { air: cl[0] + (rr() - 0.5) * 6 } : dkEnv(0, 0.45, WK.track, WK.round), hum = cl ? Math.min(95, Math.max(15, cl[1] + (rr() - 0.5) * 20)) : 35 + rr() * 30;
      const hi = fiaHeatIndex(e.air, hum);
      if (hi > 31) { WK.fiaHeat = { hi, race: true, sprint: !!WK.sprint }; news(G, `🌡️ Heat Hazard declared for ${WK.track.short}: forecast Heat Index ${hi.toFixed(1)}°C — cooling systems and +5 kg minimum mass (Art. B1.5.10)`); }
    }
  } catch (e) { console.error(e); }
  return r;
}; })(startWeekend);
XPH.lapDelta = (function (prev) { return function (race, c) { const d = prev.apply(this, arguments) || 0; return race._fiaHeat ? d + 0.15 : d; }; })(XPH.lapDelta);

// ---------- B3.5 parc fermé ----------
function fiaPitStartAdd(e, why) {
  (WK.fiaPitStart = WK.fiaPitStart || {})[e.d.id] = why;
  fiaGridInit(WK);
  WK.grid = fiaFormGrid(WK);
  (WK.penalties = WK.penalties || []).push({ code: e.d.code, n: 0, why: 'pit lane start — ' + why });
}
fiaFormGrid = (function (prev) { return function (WK0) {
  const g = prev.apply(this, arguments), ps = WK0.fiaPitStart || {};
  return g.filter(e => !ps[e.d.id]).concat(g.filter(e => ps[e.d.id]));
}; })(fiaFormGrid);
// computer-run teams occasionally break parc fermé (new parts, a setup change)
fiaGridInit = (function (prev) { return function (WK0) {
  const fresh = !WK0.gridQ; prev.apply(this, arguments);
  if (!fresh || !WK0.gridQ || WK0.stage === 'sgrid') return;
  WK0.grid.slice().forEach(e => { if (e.t.id !== G.player && Math.random() < 0.025) { fiaPitStartAdd(e, 'changes under parc fermé'); try { news(G, `🔧 ${e.d.name} will start from the pit lane after ${e.t.name} made changes under parc fermé (Art. B3.5).`); } catch (er) { } } });
}; })(fiaGridInit);
A.fiapf = function (el) {
  const e = WK.grid.find(x => x.d.id === el.dataset.v); if (!e || (WK.fiaPitStart && WK.fiaPitStart[e.d.id])) return;
  e.setup = Math.min(0.95, (e.setup || 0.5) + 0.15);
  fiaPitStartAdd(e, 'setup change under parc fermé');
  news(G, `🔧 ${e.d.name}: setup changed under parc fermé — starts from the pit lane (Art. B3.5).`); render();
};
wkGrid = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !fiaOn() || !G.player || WK.stage !== 'grid') return h;
  const mine = myEntries(); if (!mine.length) return h;
  return h + `<div class="card" style="margin-top:12px"><h3>Parc fermé</h3><div class="small mut" style="margin-bottom:8px">Setups are locked from qualifying (Art. B3.5). Re-work a car's setup now (+15% setup quality) and it must start from the pit lane.</div>
    <div class="row" style="flex-wrap:wrap;gap:8px">${mine.map(e => WK.fiaPitStart && WK.fiaPitStart[e.d.id] ? `<span class="chip">${esc(e.d.code)}: pit lane start</span>` : `<button data-a="fiapf" data-v="${e.d.id}">🔧 Change ${esc(e.d.code)}'s setup — start from the pit lane</button>`).join('')}</div></div>`;
}; })(wkGrid);

// ---------- D9 cost cap breaches ----------
const capHard = G0 => { const c = capFor(G0); return c === Infinity || !fiaOn(G0) ? c : c * 1.10; };
render = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (G && G.player && fiaOn() && capFor(G) !== Infinity) { const me = G.teams[G.player], c = capFor(G); if (me && me.spent > c && G.fiaOverWarn !== G.year) { G.fiaOverWarn = G.year; news(G, `⚠️ ${me.name} is over the USD ${c.toFixed(1)}M cost cap — a ${me.spent > c * 1.05 ? 'Material' : 'Minor'} Overspend breach will be judged after the season (Art. D9).`); } } } catch (e) { }
  return r;
}; })(render);
function fiaCapVerdict(G0) {
  if (!G0.player || !fiaOn(G0)) return;
  const me = G0.teams[G0.player], c = capFor(G0); if (!me || c === Infinity || !(me.spent > c)) return;
  const over = me.spent - c, pct = over / c, material = pct >= 0.05;
  const fine = +(material ? 15 + over * 2 : 5 + over * 1.5).toFixed(1), cut = material ? 0.8 : 0.9;
  me.money -= fine; G0.fiaAtrCut = { y: G0.year + 1, f: cut };
  let ded = 0; if (material) { ded = Math.round(me.pts * 0.1); me.pts -= ded; }
  news(G0, `⚖️ Cost cap: ${me.name} overspent by USD ${over.toFixed(1)}M (${(pct * 100).toFixed(1)}%) — ${material ? 'Material' : 'Minor'} Overspend Breach. Fine USD ${fine}M, ${Math.round((1 - cut) * 100)}% less wind tunnel / CFD time next season${ded ? `, ${ded} Constructors' points deducted` : ''} (Art. D9).`);
}
endSeason = (function (prev) { return function (G0) { try { fiaCapVerdict(G0); } catch (e) { console.error(e); } return prev.apply(this, arguments); }; })(endSeason);
endSeasonTimeline = (function (prev) { return function (G0) { try { fiaCapVerdict(G0); } catch (e) { console.error(e); } return prev.apply(this, arguments); }; })(endSeasonTimeline);
atrFactor = (function (prev) { return function (G0) { const f = prev.apply(this, arguments); const k = G0 && G0.fiaAtrCut; return k && k.y === G0.year ? f * k.f : f; }; })(atrFactor);

// ---------- B11.2.7 testing: no private running of current cars once the season has started ----------
if (typeof crcTestLeft === 'function') crcTestLeft = (function (prev) { return function (G0, tid) {
  const v = prev.apply(this, arguments); if (!fiaOn(G0)) return v;
  if (G0.round > 0 || (G0.results || []).some(r => r.year === G0.year)) return 0;
  return Math.min(v, Math.max(0, 600 - ((crcTest(G0).laps[tid]) || 0))); // pre-season: three private + six collective days ≈ 600 laps
}; })(crcTestLeft);
// the broadcast-style starting grid screen gets the same parc fermé choice
if (typeof deskGrid === 'function') deskGrid = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !fiaOn() || !G.player || WK.stage !== 'grid') return h;
  const mine = myEntries(); if (!mine.length) return h;
  const card = `<section class="dkg-pf"><div class="dk-h"><b>PARC FERMÉ</b></div><div class="dkg-body"><div class="dk-mut" style="margin-bottom:6px">Setups are locked from qualifying (Art. B3.5). Re-work a setup now (+15% setup quality) and that car starts from the pit lane.</div>${mine.map(e => WK.fiaPitStart && WK.fiaPitStart[e.d.id] ? `<div class="dk-mut">${esc(e.d.code)}: pit lane start</div>` : `<button data-a="fiapf" data-v="${e.d.id}" style="margin:2px 0">🔧 Change ${esc(e.d.code)}'s setup → pit lane start</button>`).join('')}</div></section>`;
  return h.replace('<div class="dk-resside">', '<div class="dk-resside">' + card);
}; })(deskGrid);
