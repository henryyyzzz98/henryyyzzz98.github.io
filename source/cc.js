// ===================== Constructor's Challenge Grand Prix (weekend format, chosen in the Season Planner) =====================
// Inspired by University Challenge. Every tie is two constructors, two cars each, playing "Starter for 10" + "Three Bonuses":
//  · Starter (all four cars, out lap + 1 flying lap): the fastest clean lap wins +10 and the Bonus Stint. A lock-up, spin or
//    track-limits lap is an Interrupt: -5, and the Starter and the Bonus go to the other constructor. All four wrong: no points.
//  · Bonus Stint (only the Starter winners, out lap + 3 laps in clean air): +5 each for Pace (2-car average beats the tie
//    target), Consistency (teammates within 0.35 s, 0.60 s wet) and Slipstream Synergy (a tow exchange that sets the tie's
//    fastest lap; in the wet, Wet Line Mastery: three clean laps each on the wet target).
// Thursday FP1 + team seeding (2-car aggregate lap) · Friday FP2 + Round 1 ties (best of 5 Starters, #1 v #N…) · Saturday
// Repechage (the two highest-scoring Friday losers) · Sunday knockouts on a 12-lap Gong (a tie at the Gong goes to a one-lap
// Sudden Death Starter). Single-car entrants are paired into Privateer Alliances; an odd Friday field gives #1 a bye, and a
// Sunday field short of 8 gives the top seeds byes. Pit stops are banned except weather emergencies.
// Points: P1/P2 the Final winners (by Starters won in the Final), P3/P4 the runners-up, P5–P8 the semifinal losers, P9–P10
// the best Starter laps among the quarterfinal losers.
const CC_KON = { QF1: 'Quarterfinal 1', QF2: 'Quarterfinal 2', QF3: 'Quarterfinal 3', QF4: 'Quarterfinal 4', SF1: 'Semifinal 1', SF2: 'Semifinal 2', F: 'Grand Final', REP: 'Repechage' };
const CC_GONG = 12, CC_BO = 5, CC_BONUS_LAPS = 3, CC_SPREAD = 0.35, CC_SPREAD_WET = 0.60;
let CC_QUIET = false, CC_SAYING = false, CC_ARCH = false;
const ccPossible = () => !!(G && G.timeline);
function isCC(G0, i) {
  if (!G0 || !G0.timeline) return false;
  if ((typeof dkAcad === 'function' && dkAcad(G0)) || (G0.regs && G0.regs.format === 'exempt')) return false;
  const r = G0.cr || {};
  return Array.isArray(r.ccR) && G0.sprPlanY === G0.year && r.ccR.includes(i + 1);
}
isWC = (function (prev) { return function (G0, i) { if (isCC(G0, i)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (isCC(G0, i)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (isCC(G0, i)) return false; return prev.apply(this, arguments); }; })(isSprintRound);
const ccOn = () => !!(WK && WK.cc);
const ccQ = () => ccOn() && WK.stage === 'quali';
const ccEnt = id => WK.entries.find(e => e.d.id === id);
const ccTeam = key => WK.cc.teams.find(t => t.key === key);
const ccTie = key => WK.cc.ties[key];
const ccWet = r => (r && r.wet || 0) > 0.3;
const ccDice = () => !CC_ARCH && typeof lotOn === 'function' && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;
const ccYips = id => ccDice() && G.lot.last.eff.d && G.lot.last.eff.d[id] && G.lot.last.eff.d[id].r === 1;
const ccSurge = tid => ccDice() && G.lot.last.eff.t && G.lot.last.eff.t[tid] && G.lot.last.eff.t[tid].r === 6;

// ---------- the season's qualifying rules are put back after the seeding session ----------
function ccRestore() {
  const r0 = G && G.ccR0; if (!r0 || !G.rules) return;
  if (r0.quali === undefined) delete G.rules.quali; else G.rules.quali = r0.quali;
  if (r0.qfmt === undefined) delete G.rules.qfmt; else G.rules.qfmt = r0.qfmt;
  delete G.ccR0;
}
function ccTeamsPossible(entries) {
  const by = {}; entries.forEach(e => (by[e.t.id] = by[e.t.id] || []).push(e));
  const two = Object.values(by).filter(x => x.length >= 2).length, one = Object.values(by).filter(x => x.length === 1).length;
  return two + Math.floor(one / 2);
}
startWeekend = (function (prev) {
  return function () {
    ccRestore();
    const r = prev.apply(this, arguments);
    if (WK && isCC(G, G.round)) {
      if (ccTeamsPossible(WK.entries) < 4) { toast("Too few constructors for a Constructor's Challenge — a standard weekend runs instead"); return r; }
      WK.cc = { k: 0, order: [], ties: {}, teams: [], res: [], cur: null, fp2: false, comm: [], wet: null, plan0: null, lapOff: 0, mode: {} };
      WK.sessions = 1;
      WK.stages = [['fp', 'FP1'], ['quali', 'Seeding'], ['grid', 'Ties'], ['race', 'Knockouts'], ['results', 'Results']];
      G.ccR0 = { quali: G.rules ? G.rules.quali : undefined, qfmt: G.rules ? G.rules.qfmt : undefined };
      if (G.rules) { G.rules.quali = 'single'; G.rules.qfmt = 'wc'; }
      WK.docs = null;
      render();
    }
    return r;
  };
})(startWeekend);
render = (function (prev) { return function () { if (G && G.ccR0 && !ccQ() && !(ccOn() && WK.stage === 'fp')) ccRestore(); return prev.apply(this, arguments); }; })(render);

// ---------- Thursday: one flying lap each; the two laps of a constructor are added together ----------
qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key === 'Q' && ccQ()) { I.label = "Constructor's Challenge Seeding"; I.runs = 1; I.dur = WK.entries.length * 100 + 300; I.cut = 0; }
  return I;
}; })(qualiInfo);
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) { super(G0, wk, list, opts); if (ccQ()) this.ccSolo(); }
  ccSolo() {
    const gap = 100, order = this.cars.slice().reverse();
    order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; });
    this.dur = 20 + order.length * gap + this.base * 2.8;
    this.log = []; this.msg("🎓 Constructor's Challenge Seeding: one flying lap each — each constructor's two laps are added together to seed the ties.");
  }
}; })(QualiLive);
runQualiSession = (function (prev) { return function (G0, wk, list) {
  if (!ccQ()) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: WK.risks || {} }); let n = 0;
  while (!Q.done && n++ < 80000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
applyQualiStage = (function (prev) { return function (QS) {
  const r = prev.apply(this, arguments);
  if (ccQ() && QS === WK.Q && QS.stage > 3 && !WK.cc.teams.length) { ccRestore(); ccBuild(); }
  return r;
}; })(applyQualiStage);
function ccSeedTimes() {
  const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
  return qt;
}
// teams, nominations, alliances, seeding, Friday ties
function ccBuild() {
  const W = WK.cc, qt = ccSeedTimes(), slow = Math.max(0, ...qt.values()) + 3, lap = id => qt.has(id) ? qt.get(id) : slow;
  const order = WK.grid.map(e => e.d.id), pos = id => { const i = order.indexOf(id); return i < 0 ? 99 : i; };
  const by = {}; WK.entries.forEach(e => (by[e.t.id] = by[e.t.id] || []).push(e));
  const teams = [], bench = [], singles = [];
  Object.entries(by).forEach(([tid, es]) => {
    es.sort((a, b) => pos(a.d.id) - pos(b.d.id));
    if (es.length >= 2) { const T = G.teams[tid]; teams.push({ key: tid, name: T.name, color: T.color, cc: T.cc, tids: [tid], ids: es.slice(0, 2).map(e => e.d.id), ally: 0, nom: es.length > 2 }); es.slice(2).forEach(e => bench.push(e.d.id)); }
    else singles.push(es[0]);
  });
  singles.sort((a, b) => pos(a.d.id) - pos(b.d.id));
  for (let i = 0; i + 1 < singles.length; i += 2) {
    const a = singles[i], b = singles[i + 1];
    teams.push({ key: 'ally:' + a.t.id + '+' + b.t.id, name: `Privateer Alliance (${a.t.name} / ${b.t.name})`, short: `${a.t.name.split(' ')[0]} / ${b.t.name.split(' ')[0]}`, color: a.t.color, color2: b.t.color, cc: a.t.cc, tids: [a.t.id, b.t.id], ids: [a.d.id, b.d.id], ally: 1 });
  }
  if (singles.length % 2) bench.push(singles[singles.length - 1].d.id);
  teams.forEach(t => { t.agg = lap(t.ids[0]) + lap(t.ids[1]); t.laps = t.ids.map(id => qt.get(id) ?? null); });
  teams.sort((a, b) => a.agg - b.agg); teams.forEach((t, i) => t.seed = i + 1);
  W.teams = teams; W.bench = bench;
  // Friday: #1 v #N, #2 v #N-1… (an odd field gives #1 a bye to Sunday)
  const list = teams.map(t => t.key); W.bye = list.length % 2 ? list.shift() : null;
  W.order = []; W.ties = {};
  for (let i = 0; i < list.length / 2; i++) ccAddTie('R1-' + (i + 1), `Round 1 · Tie ${i + 1}`, 'Fri', 'bo5', list[i], list[list.length - 1 - i]);
  W.order.push('REP');   // its teams are known on Friday night
  W.k = 0; W.comm = W.comm || [];
  ccSeedComm();
}
function ccAddTie(key, name, day, fmt, a, b) {
  const W = WK.cc;
  W.ties[key] = { key, name, day, fmt, a, b, sc: { [a]: 0, [b]: 0 }, st: 0, laps: 0, ph: [], pend: null, sd: false, done: false, w: null, l: null, tgt: null, best: null, sw: {} };
  if (!W.order.includes(key)) W.order.push(key);
  return W.ties[key];
}
const ccTieName = T => T.key in CC_KON ? CC_KON[T.key] : T.name;
const ccTn = key => { const t = ccTeam(key); return t ? (t.short || t.name) : key; };

// ---------- the running order: one tie after another, phase by phase ----------
function ccCurTie() {
  const W = WK.cc; let g = 0;
  while (W.k < W.order.length && g++ < 30) {
    const key = W.order[W.k];
    if (key === 'REP' && !W.ties.REP) { if (!ccSetRep()) { W.k++; continue; } }
    if (key === 'SUN') { ccSetSunday(); continue; }
    const T = W.ties[key];
    if (!T) { const p = ccKOPair(key); if (!p) { W.k++; continue; } if (p.length === 1) { W.adv = W.adv || {}; W.adv[key] = p[0]; W.k++; continue; } ccAddTie(key, CC_KON[key], 'Sun', 'gong', p[0], p[1]); continue; }
    if (T.done) { W.k++; continue; }
    return T;
  }
  return null;
}
function ccPhase(T) {   // what this tie plays next
  if (!T || T.done) return null;
  if (T.pend) return { t: 'bn', team: T.pend };
  if (T.sd) return { t: 'sd' };
  if (T.fmt === 'gong' ? T.laps >= CC_GONG : T.st >= CC_BO) {
    if (T.sc[T.a] === T.sc[T.b]) {
      T.sd = true;
      if (T.fmt === 'gong') ccSay('sunday_knockouts_and_gong', 'gong_tie_sudden_death', {}, { feed: 1 });
      else ccFeed(`⚖️ ${ccTieName(T)}: ${ccTn(T.a)} and ${ccTn(T.b)} are level on ${T.sc[T.a]} after ${CC_BO} Starters — a one-lap Sudden Death Starter decides it!`, T.day);
      return { t: 'sd' };
    }
    ccEndTie(T); return null;
  }
  return { t: 'st' };
}
function ccEndTie(T, w) {
  if (T.done) return;
  w = w || (T.sc[T.a] >= T.sc[T.b] ? T.a : T.b);
  T.w = w; T.l = w === T.a ? T.b : T.a; T.done = true;
  const fs = `${T.sc[T.w]}–${T.sc[T.l]}`;
  if (T.fmt === 'gong' && T.key !== 'F') ccSay('sunday_knockouts_and_gong', 'gong_sounds_finish', { WINNER_TEAM: ccTn(T.w), LOSER_TEAM: ccTn(T.l), FINAL_SCORE: fs }, { feed: 1 });
  else if (T.key === 'REP') ccSay('saturday_repechage', 'repechage_winner', { TEAM: ccTn(T.w), DRIVER_1: bcName(ccEnt(ccTeam(T.w).ids[0])), DRIVER_2: bcName(ccEnt(ccTeam(T.w).ids[1])) }, { feed: 1 });
  else if (T.key !== 'F') ccFeed(`🎓 ${ccTieName(T)}: ${ccTn(T.w)} beat ${ccTn(T.l)} ${fs}${T.day === 'Fri' ? ' and go straight to Sunday' : ''}.`, T.day);
}
// Saturday: the two highest-scoring Friday losers
function ccSetRep() {
  const W = WK.cc, L = W.order.filter(k => /^R1-/.test(k)).map(k => W.ties[k]).filter(T => T && T.done).map(T => ({ key: T.l, sc: T.sc[T.l], seed: ccTeam(T.l).seed })).sort((a, b) => b.sc - a.sc || a.seed - b.seed);
  if (L.length < 2) { W.repSkip = 1; W.order.splice(W.order.indexOf('REP') + 1, 0, 'SUN'); return false; }
  const [a, b] = L[0].seed < L[1].seed ? [L[0], L[1]] : [L[1], L[0]];
  W.rep = { a: a.key, b: b.key, pool: L.map(x => [x.key, x.sc]) };
  ccAddTie('REP', 'Repechage', 'Sat', 'bo5', a.key, b.key);
  W.order.splice(W.order.indexOf('REP') + 1, 0, 'SUN');
  ccSay('saturday_repechage', 'repechage_intro', { TEAM_1: ccTn(a.key), TEAM_2: ccTn(b.key) }, { feed: 1 });
  return true;
}
// Sunday: Friday winners (+ the bye) + the Repechage winner, seeded by Thursday; byes for the top seeds when short of 8
function ccSetSunday() {
  const W = WK.cc, i = W.order.indexOf('SUN'), F = [];
  W.order.filter(k => /^R1-/.test(k)).forEach(k => { const T = W.ties[k]; if (T && T.done) F.push(T.w); });
  if (W.bye) F.push(W.bye);
  if (W.ties.REP && W.ties.REP.done) F.push(W.ties.REP.w);
  const S = [...new Set(F)].sort((a, b) => ccTeam(a).seed - ccTeam(b).seed).slice(0, 8);
  const B = S.length > 4 ? 8 : S.length > 2 ? 4 : 2;
  W.sun = { S, B };
  const keys = B === 8 ? ['QF1', 'QF2', 'QF3', 'QF4', 'SF1', 'SF2', 'F'] : B === 4 ? ['SF1', 'SF2', 'F'] : ['F'];
  W.order.splice(i, 1, ...keys);
  W.sunKeys = keys;
  ccFeed(`🔔 Sunday's knockouts are set: ${S.map((k, n) => `#${n + 1} ${ccTn(k)}`).join(', ')}${S.length < B ? ` — ${B - S.length} bye${B - S.length > 1 ? 's' : ''} for the top seed${B - S.length > 1 ? 's' : ''}` : ''}.`, 'Sat');
}
const CC_SLOTS = { 8: { QF1: [1, 8], QF2: [4, 5], QF3: [2, 7], QF4: [3, 6] }, 4: { SF1: [1, 4], SF2: [2, 3] }, 2: { F: [1, 2] } };
const ccWinOf = key => { const W = WK.cc; return W.ties[key] && W.ties[key].done ? W.ties[key].w : W.adv && W.adv[key] ? W.adv[key] : null; };
// the two teams of a knockout tie ([one] = a bye; null = not known yet)
function ccKOPair(key) {
  const W = WK.cc; if (!W.sun) return null;
  const { S, B } = W.sun, sl = CC_SLOTS[B] && CC_SLOTS[B][key];
  if (sl) return sl.map(n => S[n - 1]).filter(Boolean);
  const from = { SF1: ['QF1', 'QF2'], SF2: ['QF3', 'QF4'], F: ['SF1', 'SF2'] }[key]; if (!from) return null;
  const p = from.map(ccWinOf); if (p.some(x => !x)) return null; return p;
}

// ---------- each phase is a short session ----------
function ccPhaseCars(T, ph) {
  if (ph.t === 'bn') return ccTeam(ph.team).ids.slice();
  const ids = [...ccTeam(T.a).ids, ...ccTeam(T.b).ids], qt = ccSeedTimes();
  return ids.sort((x, y) => (qt.get(x) ?? 999) - (qt.get(y) ?? 999));
}
const ccPhaseLaps = (T, ph) => ph.t === 'bn' ? 1 + (T.fmt === 'gong' ? Math.max(1, Math.min(CC_BONUS_LAPS, CC_GONG - T.laps)) : CC_BONUS_LAPS) : 2;
const ccPhaseName = (T, ph) => ph.t === 'st' ? `Starter ${T.st + 1}${T.fmt === 'bo5' ? ` of ${CC_BO}` : ''}` : ph.t === 'sd' ? 'Sudden Death Starter' : `Bonus Stint · ${ccTn(ph.team)}`;
A.startrace = (function (prev) { return function (q) {
  if (!ccOn() || !WK.cc.teams.length || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const W = WK.cc, T = ccCurTie(); if (!T) return;
  const ph = ccPhase(T); if (!ph) { if (!q) { autosave(); render(); } return; }
  W.cur = { tie: T.key, ph };
  const keep = WK.grid; WK.grid = ccPhaseCars(T, ph).map(ccEnt).filter(Boolean);
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.cc || !WK.cc.cur) return;
  const W = WK.cc, T = ccTie(W.cur.tie), ph = W.cur.ph;
  race.cc = { tie: T.key, t: ph.t, team: ph.team || null, n: T.st + 1 }; race.laps = ccPhaseLaps(T, ph);
  race.rules = Object.assign({}, race.rules, { twoCompound: false });
  if (W.wet != null) {
    race.wet = race.wetTarget = W.wet;
    race.plan = (W.plan0 || []).filter(p => p.lap > W.lapOff).map(p => Object.assign({}, p, { lap: p.lap - W.lapOff }));
    race.cars.forEach(c => { if (race.wet > 0.6) c.tyre = 'W'; else if (race.wet > 0.22) c.tyre = 'I'; c.used = new Set([c.tyre]); });
  } else W.plan0 = race.plan.slice();
  race.ccWet0 = ccWet(race);
  race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } });   // no non-starters in a two-lap session
  race.log = [];
  const sc = `${ccTn(T.a)} ${T.sc[T.a]} – ${T.sc[T.b]} ${ccTn(T.b)}`;
  if (ph.t === 'bn') race.msg(`🎓 ${ccTieName(T)} · Bonus Stint for ${ccTn(ph.team)} (${sc}): ${race.laps - 1} lap${race.laps > 2 ? 's' : ''} in clean air. +5 Pace (beat ${T.tgt ? fmtTime(T.tgt) : 'the target'}), +5 ${race.ccWet0 ? `Spray Consistency (within ${CC_SPREAD_WET.toFixed(2)} s)` : `Consistency (within ${CC_SPREAD.toFixed(2)} s)`}, +5 ${race.ccWet0 ? 'Wet Line Mastery (no errors)' : 'Slipstream Synergy (a tow exchange that sets the tie record)'}.`, true);
  else race.msg(`🎓 ${ccTieName(T)} · ${ph.t === 'sd' ? 'SUDDEN DEATH STARTER' : `Starter for 10 (${T.st + 1}${T.fmt === 'bo5' ? `/${CC_BO}` : ` · Gong ${T.laps}/${CC_GONG}`})`} (${sc}): out lap, then one flying lap. Fastest clean lap +10${ph.t === 'sd' ? ' and the tie' : ' and the Bonus Stint'}; a lock-up, spin or track-limits lap is an Interrupt (−5).`, true);
  // who pushes on a Starter: your call, or the AI's
  if (ph.t !== 'bn') race.cars.forEach(c => {
    const m = W.mode[c.d.id];
    if (m) { c.ccMode = m; return; }
    const mine = ccTeam(T.a).ids.includes(c.d.id) ? T.a : T.b, behind = T.sc[mine] < T.sc[mine === T.a ? T.b : T.a], r = Math.random();
    c.ccMode = m || (behind ? (r < 0.5 ? 'push' : r < 0.6 ? 'safe' : null) : (r < 0.25 ? 'push' : r < 0.45 ? 'safe' : null));
  });
});
// every car runs its laps
const _cc_onLap = Race.prototype.onLap;
Race.prototype.onLap = function (c) {
  if (!this.cc) return _cc_onLap.apply(this, arguments);
  const ch = this.chequered;
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _cc_onLap.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
// no retirements in these short sessions: a failure is ignored; an accident on a Starter's flying lap is an Interrupt
const _cc_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  if (!this.cc || !c) return _cc_retire.apply(this, arguments);
  if (/accident|collision|crash|spun|spin|contact/i.test(String(why || '')) && this.cc.t !== 'bn' && c.laps >= 1 && !c.ccInt) { c.ccInt = 'spin'; c.spin = rnd(1.5, 3); this.msg(`🔔 INTERRUPT! ${c.d.code} spins on the Starter lap (−5)`, true); }
  else if (this.cc.t === 'bn' && /accident|collision|crash|spun|spin|contact/i.test(String(why || ''))) { c.ccErr = (c.ccErr || 0) + 1; c.spin = rnd(1, 2); }
};
// pit stops: weather emergencies only
const _cc_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) {
  if (!this.cc) return _cc_aiPit.apply(this, arguments);
  return wcEmergency(this, c) ? _cc_aiPit.apply(this, arguments) : null;
};
const _cc_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.cc && !wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: pit stops are banned in the Constructor's Challenge except for weather emergencies`, true); return; }
  if (this.cc) { c.ccPit = c.ccPit || new Set(); c.ccPit.add(c.laps + 1); c.ccPit.add(c.laps + 2); }   // the stop paused the stint: those laps are not timed
  return _cc_doPit.apply(this, arguments);
};
// lap time: Push/Safe on the flying lap, Wet Weather as the Starter speed weight, the Yips, the tow in a Bonus Stint
const ccNoise = (id, lap) => { let h = 0; const s = id + ':' + lap; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; };
const _cc_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _cc_lapTime.apply(this, arguments);
  if (!this.cc) return lt;
  const flying = lap + 1 >= 2;
  if (this.cc.t !== 'bn' && flying) {
    if (c.ccMode === 'push') lt -= 0.3; else if (c.ccMode === 'safe') lt += 0.3;
    if (ccWet(this)) lt += ((c.d.pace || 75) - (c.d.wet || 75)) * 0.025;   // in the wet the Wet Weather rating carries the lap
  }
  if (ccYips(c.d.id) && flying) lt += 0.4 * ccNoise(c.d.id, lap + 1);      // Weekend Yips: an unsettled driver
  if (this.cc.t === 'bn' && flying) {
    const o = this.cars.find(x => x !== c);
    if (o && !o.out) { const d = o.dist - c.dist, g = d > 0 && d < this.L / 2 ? d / (this.L / (c.curLT || this.track.base)) : 99;
      if (g < 1.0) { if (ccWet(this)) lt += 0.15; else { lt -= 0.2; c.ccTow = c.ccTow || new Set(); c.ccTow.add(lap + 1); } } }
  }
  return lt;
};
// the Interrupt roll as the flying lap begins, and errors in a Bonus Stint
hxChain('onLap', (race, c, n) => {
  if (!race.cc || c.out || c.finished) return;
  const W = WK.cc, T = ccTie(race.cc.tie), wet = ccWet(race);
  if (wet) race.ccWetSeen = 1;
  if (race.cc.t !== 'bn' && n === 1) {
    let p = 0.06 * Math.max(0.2, 1 - (c.d.cons || 75) / 115);
    if (c.ccMode === 'push') p *= 2; else if (c.ccMode === 'safe') p *= 0.4;
    if (wet) p *= 1.5; if (wet && (c.d.wet || 75) < 70 && c.ccMode !== 'safe') p *= 2;
    if (ccYips(c.d.id)) p *= 2;
    if (Math.random() < p) {
      c.ccInt = wet ? 'aquaplaning' : pick(['lock-up', 'spin', 'off-track']); c.spin = rnd(1.5, 3);
      race.msg(`🔔 INTERRUPT! ${c.d.code} — ${c.ccInt} on the Starter lap (−5)`, true);
      const mine = ccTeam(T.a).ids.includes(c.d.id) ? T.a : T.b, riv = mine === T.a ? T.b : T.a;
      ccSay('starter_for_10', wet ? 'wet_starter_aquaplane_interrupt' : 'starter_interrupt_penalty', { DRIVER: bcName(c), TEAM: ccTn(mine), RIVAL_TEAM: ccTn(riv) }, wet ? {} : { i: c.ccInt === 'lock-up' ? 0 : 1 });
    }
    if (!race.ccLL1) { race.ccLL1 = 1; ccLapLine('starter_lap_build_up', race, pick(race.cars)); }
  }
  if (race.cc.t === 'bn' && n >= 1 && n < race.laps) {
    let p = 0.018 * Math.max(0.2, 1 - (c.d.cons || 75) / 115) * (wet ? 2 : 1) * (wet && (c.d.wet || 75) < 70 ? 2 : 1) * (ccYips(c.d.id) ? 2 : 1);
    if (Math.random() < p) { c.ccErr = (c.ccErr || 0) + 1; c.spin = rnd(0.8, 1.6); race.msg(`😬 ${c.d.code} ${wet ? 'slides wide in the spray' : 'locks up'} on Bonus lap ${n}`, true); }
    if (!race.ccCB && !race.ccWet0 && wet) {   // a cloudburst mid-stint: pause, wet tyres, wet targets
      race.ccCB = 1; race.msg('🌧 CLOUDBURST — the Bonus Stint is paused: both cars pit for wet tyres and the Wet Bonus targets apply.', true);
      ccSay('wet_weather_events', 'mid_stint_cloudburst_pause', { TEAM: ccTn(race.cc.team) }, { feed: 1 });
    }
    if (race.ccLLb !== n && race.cars.indexOf(c) === 0) { race.ccLLb = n; ccLapLine(wet ? 'wet_bonus_laps' : ['bonus_lap_1_launch', 'bonus_lap_2_sync_and_tow', 'bonus_lap_3_clincher'][Math.min(2, n - 1)], race, c, { LAP: n }); }
  }
  if (T.fmt === 'gong' && race.cc.t === 'st' && n === 1 && T.laps + 1 >= CC_GONG - 3) ccLapLine('gong_countdown_laps', race, pick(race.cars), { LAP: T.laps + 1 });
});
// the flying lap of a Starter
function ccStarterLap(R, c) {
  const t = c.cross[2] != null && c.cross[1] != null ? c.cross[2] - c.cross[1] : null;
  const int = c.ccInt || (c.p3del && c.p3del.has(2) ? 'track limits' : null) || (c.out ? 'retired' : null) || (t == null ? 'no lap' : null);
  return { t, int };
}
function ccBonusLaps(R, c) {
  const L = [];
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; if (c.ccPit && c.ccPit.has(i)) continue; L.push({ t: c.cross[i] - c.cross[i - 1], tow: !!(c.ccTow && c.ccTow.has(i)), lap: i - 1 }); }
  return L;
}
const ccAvg = L => L.length ? L.reduce((s, x) => s + x.t, 0) / L.length : null;
const ccTeamOf = (T, id) => ccTeam(T.a).ids.includes(id) ? T.a : T.b;
// a phase is over: score it
function ccScore(R) {
  const W = WK.cc, T = ccTie(R.cc.tie), ph = R.cc, rec = { t: ph.t, n: ph.n };
  if (ph.t !== 'bn') {
    const laps = {}; R.cars.forEach(c => laps[c.d.id] = ccStarterLap(R, c));
    rec.laps = laps; rec.modes = Object.fromEntries(R.cars.map(c => [c.d.id, c.ccMode || null])); rec.wet = !!R.ccWetSeen;
    const bad = new Set(R.cars.filter(c => laps[c.d.id].int).map(c => ccTeamOf(T, c.d.id)));
    const clean = R.cars.filter(c => !laps[c.d.id].int).sort((a, b) => laps[a.d.id].t - laps[b.d.id].t);
    T.laps += 1; if (ph.t === 'st') T.st++;
    clean.forEach(c => { const t = laps[c.d.id].t; if (T.best == null || t < T.best) T.best = t; });
    if (!clean.length) { rec.res = 'unans'; rec.pen = []; ccSay('starter_for_10', 'starter_unanswered', {}); }
    else {
      let win;
      if (bad.size === 1) { const good = [T.a, T.b].find(k => !bad.has(k)); win = clean.find(c => ccTeamOf(T, c.d.id) === good) || clean[0]; }
      else win = clean[0];
      const wt = ccTeamOf(T, win.d.id);
      rec.pen = [...bad]; rec.pen.forEach(k => T.sc[k] -= 5);
      rec.win = win.d.id; rec.team = wt; rec.res = bad.size === 1 ? 'int' : 'won';
      T.sc[wt] += 10; T.sw[win.d.id] = (T.sw[win.d.id] || 0) + 1;
      if (ph.t === 'sd') { ccEndTie(T, wt); }
      else { T.pend = wt; const m = clean.map(c => laps[c.d.id].t).slice(0, 2); T.tgt = m.reduce((s, x) => s + x, 0) / m.length + 0.3; }   // the target: the two fastest clean Starter laps, plus 0.3 s
      ccSay('starter_for_10', 'starter_won', { DRIVER: bcName(win), TEAM: ccTn(wt), LAP_TIME: fmtTime(laps[win.d.id].t) });
    }
  } else {
    const team = ph.team, cars = R.cars, wet = !!(R.ccWetSeen || R.ccWet0);
    const L = cars.map(c => ccBonusLaps(R, c)), av = L.map(ccAvg), mean = av.every(x => x != null) ? (av[0] + av[1]) / 2 : null;
    const spread = av.every(x => x != null) ? Math.abs(av[0] - av[1]) : null, tgt = T.tgt || (mean != null ? mean - 0.01 : null);
    const errs = cars.reduce((s, c) => s + (c.ccErr || 0) + (c.out ? 1 : 0), 0), allL = L.flat();
    const tows = allL.filter(x => x.tow).length, both = L.every(l => l.some(x => x.tow)), bestL = allL.length ? Math.min(...allL.map(x => x.t)) : null;
    const b1 = mean != null && tgt != null && mean < tgt;
    const b2 = spread != null && spread <= (wet ? CC_SPREAD_WET : CC_SPREAD);
    const b3 = wet ? (errs === 0 && mean != null && tgt != null && mean < tgt + 0.4) : (tows >= 2 && bestL != null && (T.best == null || bestL <= T.best + 0.15));
    const pts = (b1 ? 5 : 0) + (b2 ? 5 : 0) + (b3 ? 5 : 0);
    T.sc[team] += pts; T.laps += R.laps - 1; T.pend = null;
    if (bestL != null && (T.best == null || bestL < T.best)) T.best = bestL;
    Object.assign(rec, { team, wet, cb: !!R.ccCB, ids: cars.map(c => c.d.id), avg: av, laps: L.map(l => l.map(x => [x.t, x.tow ? 1 : 0])), tgt, spread, tows, errs, b: [b1, b2, b3], pts });
    const v = { TEAM: ccTn(team), DRIVER_1: bcName(cars[0]), DRIVER_2: bcName(cars[1] || cars[0]), DELTA: mean != null && tgt != null ? Math.abs(tgt - mean).toFixed(3) : null, SPREAD: spread != null ? spread.toFixed(3) : null, STINT_POINTS: pts };
    ccSay('three_bonuses_stint', b1 ? 'bonus_1_pace_hit' : 'bonus_1_pace_miss', v, { feed: 1 });
    if (b2) ccSay(wet ? 'wet_weather_events' : 'three_bonuses_stint', wet ? 'wet_bonus_2_spray_hit' : 'bonus_2_consistency_hit', Object.assign({}, v, { SPREAD: (wet ? CC_SPREAD_WET : CC_SPREAD).toFixed(2) }), { feed: 1 });
    else ccSay('three_bonuses_stint', 'bonus_2_consistency_miss', v, { feed: 1 });
    if (b3 && wet) ccSay('wet_weather_events', 'wet_bonus_3_line_mastery_hit', v, { feed: 1 });
    else if (b3 && b1 && b2) ccSay('three_bonuses_stint', 'bonus_3_synergy_hit', v, { feed: 1 });
    else if (b3) ccFeed(`🌀 Bonus 3 (Slipstream Synergy) for ${ccTn(team)}: a clean tow exchange sets the tie's fastest lap — +5!`);
    else ccSay('three_bonuses_stint', 'bonus_3_synergy_miss', v, { feed: 1, i: 0 });
  }
  T.ph.push(rec);
  return rec;
}
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.cc;
  if (!R || R.sprint || !R.cc || !W || !W.cur) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  ccScore(R);
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null;
  ccPhase(ccTie(R.cc.tie));   // settles the tie if it is over (or sends it to Sudden Death)
  const T = ccCurTie();
  if (!T) return ccFinishWeekend(R, prev);
  WK.stage = 'wbreak'; RACE = null; autosave(); render();
}; })(finishRace);
// the weekend is over: the classification becomes the Grand Prix result
function ccFinishWeekend(R, prev) {
  const W = WK.cc; if (W.cls) return;
  const cls = ccClassify(); W.cls = cls;
  const laps = {}, best = {};
  Object.values(W.ties).forEach(T => T.ph.forEach(p => { if (p.t !== 'bn') Object.entries(p.laps).forEach(([id, x]) => { laps[id] = (laps[id] || 0) + 2; if (!x.int && x.t != null && (best[id] == null || x.t < best[id])) best[id] = x.t; }); else p.ids.forEach((id, i) => { laps[id] = (laps[id] || 0) + p.laps[i].length + 1; p.laps[i].forEach(([t]) => { if (best[id] == null || t < best[id]) best[id] = t; }); }); }));
  R.result = cls.map((x, i) => {
    const e = ccEnt(x.id), live = R.cars.find(c => c.d.id === x.id);
    return { pos: i + 1, c: live || { d: e.d, t: e.t, e }, id: x.id, team: e.t.id, out: null, laps: laps[x.id] || 0, time: null, grid: i + 1, best: best[x.id] ?? null, stops: 0, ccHow: x.how };
  });
  let fl = null; Object.entries(best).forEach(([id, t]) => { if (!fl || t < fl.t) fl = { id, t }; });
  if (fl) { const row = R.result.find(r => r.id === fl.id); if (row) R.fastest = { c: row.c, t: fl.t, lap: 0 }; }
  R.wcDone = true;   // the FIA distance and scrutineering rules do not apply to a tie format
  const F = W.ties.F;
  if (F && F.done) {
    const P = cls.slice(0, 2), PT = (G.rules && G.rules.points) || POINTS;
    const s = ccLine('sunday_knockouts_and_gong', 'grand_final_team_victory', { WINNER_TEAM: ccTn(F.w), RUNNER_UP_TEAM: ccTn(F.l), P1_DRIVER: bcName(ccEnt(P[0].id)), P2_DRIVER: bcName(ccEnt(P[1].id)) });
    if (s) ccFeed(s.replace(/\b25 points\b/, `${PT[0]} points`).replace(/\b18 points\b/, `${PT[1] ?? 0} points`), 'Sun');
  }
  return (prev || finishRace).apply(this, []);
}
// P1–P10 from the ties (the rest are classified behind)
function ccClassify() {
  const W = WK.cc, out = [], used = new Set();
  const add = (id, how) => { if (!id || used.has(id) || !ccEnt(id)) return; used.add(id); out.push({ id, how }); };
  const avgIn = (T, id) => { const L = []; T.ph.forEach(p => { if (p.t !== 'bn') { const x = p.laps[id]; if (x && !x.int && x.t != null) L.push(x.t); } else { const i = p.ids.indexOf(id); if (i >= 0) p.laps[i].forEach(([t]) => L.push(t)); } }); return L.length ? L.reduce((s, x) => s + x, 0) / L.length : 1e9; };
  const bestSt = (T, id) => { let b = 1e9; T.ph.forEach(p => { if (p.t !== 'bn') { const x = p.laps[id]; if (x && !x.int && x.t != null && x.t < b) b = x.t; } }); return b; };
  const pair = (T, key, how) => ccTeam(key).ids.slice().sort((a, b) => (T.sw[b] || 0) - (T.sw[a] || 0) || avgIn(T, a) - avgIn(T, b)).forEach(id => add(id, how(id)));
  const F = W.ties.F;
  if (F && F.done) {
    pair(F, F.w, id => `Grand Final · won ${F.sc[F.w]}–${F.sc[F.l]} · ${F.sw[id] || 0} Starter${(F.sw[id] || 0) === 1 ? '' : 's'}`);
    pair(F, F.l, id => `Grand Final · lost ${F.sc[F.l]}–${F.sc[F.w]} · ${F.sw[id] || 0} Starter${(F.sw[id] || 0) === 1 ? '' : 's'}`);
  }
  const lostIn = keys => keys.map(k => W.ties[k]).filter(T => T && T.done);
  // semifinal losers: by their team's semifinal score, then their lap average
  lostIn(['SF1', 'SF2']).flatMap(T => ccTeam(T.l).ids.map(id => ({ id, T, sc: T.sc[T.l], av: avgIn(T, id) }))).sort((a, b) => b.sc - a.sc || a.av - b.av).forEach(x => add(x.id, `${ccTieName(x.T)} · lost ${x.T.sc[x.T.l]}–${x.T.sc[x.T.w]}`));
  // quarterfinal losers: by the best single Starter lap
  lostIn(['QF1', 'QF2', 'QF3', 'QF4']).flatMap(T => ccTeam(T.l).ids.map(id => ({ id, T, b: bestSt(T, id) }))).sort((a, b) => a.b - b.b).forEach(x => add(x.id, `${ccTieName(x.T)} · lost ${x.T.sc[x.T.l]}–${x.T.sc[x.T.w]}${x.b < 1e9 ? ` · best Starter ${fmtTime(x.b)}` : ''}`));
  // the Repechage loser, then the other Friday losers, by tie score and best Starter lap
  lostIn(['REP']).flatMap(T => ccTeam(T.l).ids.map(id => ({ id, T, b: bestSt(T, id) }))).sort((a, b) => a.b - b.b).forEach(x => add(x.id, `Repechage · lost ${x.T.sc[x.T.l]}–${x.T.sc[x.T.w]}`));
  W.order.filter(k => /^R1-/.test(k)).map(k => W.ties[k]).filter(T => T && T.done).flatMap(T => ccTeam(T.l).ids.map(id => ({ id, T, sc: T.sc[T.l], b: bestSt(T, id) }))).sort((a, b) => b.sc - a.sc || a.b - b.b).forEach(x => add(x.id, `${ccTieName(x.T)} · lost ${x.T.sc[x.T.l]}–${x.T.sc[x.T.w]}`));
  W.teams.forEach(t => t.ids.forEach(id => add(id, 'Constructor\'s Challenge')));
  (W.bench || []).forEach(id => add(id, 'Not nominated'));
  WK.entries.forEach(e => add(e.d.id, 'Not nominated'));
  return out;
}

// ---------- Friday practice, quick-sims, skipping ----------
function ccFP2() {
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  WK.fp.push(runPractice(G, WK, 2, progs)); WK.cc.fp2 = true;
}
function ccSimOne() {
  A.startrace(true); if (!RACE || !RACE.cc) return false;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace(); return true;
}
A.ccfp2 = () => { ccFP2(); autosave(); render(); };
A.ccmode = el => { const W = WK.cc, id = el.dataset.d, v = el.dataset.v; W.mode[id] = W.mode[id] === v ? null : v; const c = RACE && RACE.cars.find(x => x.d.id === id); if (c && c.laps < 1) c.ccMode = W.mode[id]; if (RACE) updateRaceUI(); else wcKeepScroll(render); };
A.ccsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all', W = WK.cc;
  CC_QUIET = true;
  try {
    if (!W.fp2) ccFP2();
    const T0 = ccCurTie(), tie0 = T0 && T0.key, day0 = T0 && T0.day; let g = 0;
    do { if (!ccSimOne()) break; }
    while (WK.cc && WK.stage === 'wbreak' && g++ < 400 && (v === 'all' || (v === 'tie' && ccCurTie() && ccCurTie().key === tie0) || (v === 'day' && ccCurTie() && ccCurTie().day === day0)));
  } finally { CC_QUIET = false; }
  wcKeepScroll(render);
};
A.skipgp = (function (prev) { return function () {
  if (ccOn() && WK.cc.teams.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.ccsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!ccOn()) return prev.apply(this, arguments);
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'quali') { if (WK.Q.stage <= 3) A.runq(true); else A.togrid(true); }
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);

// ---------- the live broadcast: header, scoreboard, your Push / Safe calls ----------
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE || !RACE.cc || !WK.cc) return r;
    const T = ccTie(RACE.cc.tie), ph = RACE.cc;
    const h = `🎓 CONSTRUCTOR'S CHALLENGE · ${esc(ccTieName(T).toUpperCase())} · ${ph.t === 'bn' ? 'BONUS STINT · ' + esc(ccTn(ph.team).toUpperCase()) : ph.t === 'sd' ? 'SUDDEN DEATH STARTER' : `STARTER ${ph.n}${T.fmt === 'bo5' ? '/' + CC_BO : ''}`} · ${esc(ccTn(T.a))} ${T.sc[T.a]}–${T.sc[T.b]} ${esc(ccTn(T.b))}${T.fmt === 'gong' ? ` · GONG ${T.laps}/${CC_GONG}` : ''}`;
    const ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; }
    ccBoard();
  } catch (e) { }
  return r;
}; })(updateRaceUI);
function ccBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host) return;
  let el = document.getElementById('ccsb'); if (!el) { el = document.createElement('div'); el.id = 'ccsb'; el.className = 'cc-sb'; host.appendChild(el); }
  const R = RACE, T = ccTie(R.cc.tie), ph = R.cc, A0 = ccTeam(T.a), B0 = ccTeam(T.b);
  const team = t => `<div class="cc-sbt ${R.cc.team === t.key ? 'on' : ''}"><i style="background:${t.color}"></i><b>${esc(t.short || t.name)}</b><em>${T.sc[t.key]}</em></div>`;
  let body = '';
  if (ph.t !== 'bn') body = R.cars.map(c => { const x = ccStarterLap(R, c), st = c.out ? 'OUT' : c.ccInt ? '⚠ ' + c.ccInt : c.laps < 1 ? 'out lap' : c.laps < 2 ? 'FLYING' : x.int ? '⚠ ' + x.int : fmtTime(x.t);
    return `<div class="cc-sbr ${c.ccInt ? 'int' : ''}"><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><span>${st}</span><small>${c.ccMode === 'push' ? '🔥' : c.ccMode === 'safe' ? '🛡' : ''}</small></div>`; }).join('');
  else {
    const L = R.cars.map(c => ccBonusLaps(R, c)), av = L.map(ccAvg), wet = !!(R.ccWetSeen || R.ccWet0), mean = av.every(x => x != null) ? (av[0] + av[1]) / 2 : null, spread = av.every(x => x != null) ? Math.abs(av[0] - av[1]) : null;
    const tows = L.flat().filter(x => x.tow).length, errs = R.cars.reduce((s, c) => s + (c.ccErr || 0), 0);
    body = R.cars.map((c, i) => `<div class="cc-sbr"><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><span>${av[i] != null ? fmtTime(av[i]) : c.laps < 1 ? 'out lap' : '—'}</span><small>${L[i].length}/${R.laps - 1}</small></div>`).join('')
      + `<div class="cc-bon"><span class="${mean != null && T.tgt && mean < T.tgt ? 'ok' : ''}">B1 Pace ${mean != null ? fmtTime(mean) : '—'} / ${T.tgt ? fmtTime(T.tgt) : '—'}</span><span class="${spread != null && spread <= (wet ? CC_SPREAD_WET : CC_SPREAD) ? 'ok' : ''}">B2 spread ${spread != null ? spread.toFixed(3) : '—'} / ${(wet ? CC_SPREAD_WET : CC_SPREAD).toFixed(2)}</span><span>${wet ? `B3 Wet Line · errors ${errs}` : `B3 Synergy · tows ${tows}`}</span></div>`;
  }
  const html = `<div class="cc-sbh">${ph.t === 'bn' ? 'BONUS STINT' : ph.t === 'sd' ? 'SUDDEN DEATH' : `STARTER FOR 10 · ${ph.n}${T.fmt === 'bo5' ? '/' + CC_BO : ''}`}${T.fmt === 'gong' ? ` · GONG ${T.laps}/${CC_GONG}` : ''}${ccWet(R) ? ' · 🌧 WET' : ''}</div><div class="cc-sbs">${team(A0)}${team(B0)}</div>${body}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
function ccCallBtns(c) {
  if (!RACE || !RACE.cc || RACE.cc.t === 'bn' || c.out) return '';
  if (c.laps >= 1) return `<span class="wc-jk done">${c.ccMode === 'push' ? '🔥 Pushing' : c.ccMode === 'safe' ? '🛡 Safe' : '⏱ Flying lap'}</span>`;
  return `<button class="wc-jk ${c.ccMode === 'push' ? 'on' : ''}" data-a="ccmode" data-d="${c.d.id}" data-v="push" title="0.3 s quicker on the flying lap — double the Interrupt risk">🔥 Push</button><button class="wc-jk ${c.ccMode === 'safe' ? 'on' : ''}" data-a="ccmode" data-d="${c.d.id}" data-v="safe" title="0.3 s slower — much less Interrupt risk">🛡 Safe</button>`;
}
dkWall = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.cc) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = ccCallBtns(c); return x ? `<div class="dk-cmd1 wc-jkr"><b style="--tc:${c.t.color}">${esc(c.d.code)}</b>${x}</div>` : ''; }).join('');
}; })(dkWall);
if (typeof mgCards === 'function') mgCards = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.cc) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = ccCallBtns(c); return x ? `<div class="wc-jkr mg">${esc(c.d.code)} ${x}</div>` : ''; }).join('');
}; })(mgCards);

// ---------- the hub between sessions ----------
function ccTeamName(key, extra) {
  const t = ccTeam(key); if (!t) return '<span class="dk-mut">—</span>';
  const mine = t.ids.some(id => { const e = ccEnt(id); return e && isMine(e); });
  return `<span class="cc-tn ${mine ? 'me' : ''}"><i style="background:${t.color}"></i>${t.ally ? `<i style="background:${t.color2}"></i>` : ''}<b>${esc(t.short || t.name)}</b><small class="dk-mut">#${t.seed} · ${t.ids.map(id => esc((ccEnt(id) || { d: { code: id } }).d.code)).join(' · ')}</small>${extra || ''}</span>`;
}
function ccChips(T) {
  return T.ph.map(p => {
    if (p.t === 'bn') return `<span class="cc-chip bn" style="--tc:${ccTeam(p.team).color}" title="Bonus Stint ${ccTn(p.team)}: Pace ${p.b[0] ? '✓' : '✗'} · ${p.wet ? 'Spray' : 'Consistency'} ${p.b[1] ? '✓' : '✗'} · ${p.wet ? 'Wet Line' : 'Synergy'} ${p.b[2] ? '✓' : '✗'}">${p.b.map(x => x ? '●' : '○').join('')} +${p.pts}</span>`;
    if (p.res === 'unans') return `<span class="cc-chip un" title="Unanswered">${p.t === 'sd' ? 'SD' : 'S' + p.n} ✗</span>`;
    const e = ccEnt(p.win);
    return `<span class="cc-chip st ${p.res === 'int' ? 'int' : ''}" style="--tc:${ccTeam(p.team).color}" title="${p.t === 'sd' ? 'Sudden Death' : 'Starter ' + p.n}: ${e ? e.d.name : ''} ${p.laps[p.win] && p.laps[p.win].t ? fmtTime(p.laps[p.win].t) : ''}${p.pen.length ? ' · Interrupt −5 ' + p.pen.map(ccTn).join(', ') : ''}">${p.t === 'sd' ? 'SD' : 'S' + p.n} ${e ? esc(e.d.code) : ''} +10${p.pen.length ? ' ⚠' : ''}</span>`;
  }).join('');
}
function ccTieCard(key, label) {
  const W = WK.cc, T = W.ties[key], cur = ccCurTie(), live = cur && cur.key === key;
  if (!T) {
    const p = ccKOPair(key), bye = p && p.length === 1;
    const ph = { QF1: ['#1 seed', '#8 seed'], QF2: ['#4 seed', '#5 seed'], QF3: ['#2 seed', '#7 seed'], QF4: ['#3 seed', '#6 seed'], SF1: [W.sun && W.sun.B === 4 ? '#1 seed' : 'Winner QF1', W.sun && W.sun.B === 4 ? '#4 seed' : 'Winner QF2'], SF2: [W.sun && W.sun.B === 4 ? '#2 seed' : 'Winner QF3', W.sun && W.sun.B === 4 ? '#3 seed' : 'Winner QF4'], F: ['Winner SF1', 'Winner SF2'], REP: ['Best Friday loser', '2nd best Friday loser'] }[key] || ['', ''];
    return `<div class="cc-tie tbd"><div class="cc-th">${label || CC_KON[key] || key}</div>${bye ? `<div class="cc-row">${ccTeamName(p[0])}<span class="cc-sc dk-mut">BYE</span></div>` : (p && p.length === 2 ? p : [null, null]).map((k, i) => `<div class="cc-row">${k ? ccTeamName(k) : `<span class="dk-mut">${ph[i]}</span>`}<span class="cc-sc"></span></div>`).join('')}</div>`;
  }
  return `<div class="cc-tie ${live ? 'live' : ''} ${T.done ? 'done' : ''} ${key === 'F' ? 'fin' : ''}"><div class="cc-th">${esc(label || ccTieName(T))}<span class="dk-mut">${T.fmt === 'gong' ? `Gong ${T.laps}/${CC_GONG}` : `Starters ${T.st}/${CC_BO}`}${T.sd ? ' · ⚡ SD' : ''}</span></div>
    ${[T.a, T.b].map(k => `<div class="cc-row ${T.done ? (T.w === k ? 'w' : 'l') : ''}">${ccTeamName(k)}<span class="cc-sc">${T.sc[k]}</span></div>`).join('')}
    ${T.ph.length ? `<div class="cc-chips">${ccChips(T)}</div>` : ''}</div>`;
}
function ccSeedTable() {
  const W = WK.cc;
  return `<table class="dkfp cc-seedt"><thead><tr><th>#</th><th class="l">Constructor</th><th class="l">Nominated drivers</th><th class="ra">Laps</th><th class="ra">Aggregate</th></tr></thead><tbody>${W.teams.map(t => `<tr style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${t.seed}</td><td class="l">${esc(t.name)}${t.ally ? ' <em class="dk-mut">alliance</em>' : ''}${W.bye === t.key ? ' <em class="dk-mut">bye to Sunday</em>' : ''}</td><td class="l">${t.ids.map(id => { const e = ccEnt(id); return e ? `${dkFlag(e.d.nat)} ${esc(e.d.name)}${ccYips(id) ? ' <span class="cc-yips" title="Lottery: Weekend Yips (a 1) — more Interrupts, less consistency">YIPS</span>' : ''}` : id; }).join(' · ')}${t.tids.some(ccSurge) ? ' <span class="cc-surge" title="Lottery: a 6 for the constructor">⚡6</span>' : ''}</td><td class="ra">${t.laps.map(x => x != null ? fmtTime(x) : 'NO TIME').join(' + ')}</td><td class="ra"><b>${fmtTime(t.agg)}</b></td></tr>`).join('')}</tbody></table>
    ${(W.bench || []).length ? `<div class="dk-mut small">Not nominated: ${W.bench.map(id => esc((ccEnt(id) || { d: { name: id } }).d.name)).join(', ')}</div>` : ''}`;
}
function ccCommBox() {
  const c = (WK.cc.comm || []).slice(-6).reverse(); if (!c.length) return '';
  return `<div class="wc-comm cc-comm"><div class="wc-ch">🎙 Commentary</div>${c.map(x => `<div class="wc-cl"><small>${(WC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>`;
}
function ccBracket() {
  const W = WK.cc; if (!W.sun) return `<div class="dk-mut small">Sunday's bracket is drawn once the Repechage is over: Friday's winners${W.bye ? ', the bye' : ''} and the Repechage winner, seeded by Thursday; the top seeds get byes if there are fewer than eight.</div>`;
  const col = (h, ks) => ks.length ? `<div class="wc-col"><div class="wc-colh">${h}</div>${ks.map(k => ccTieCard(k)).join('')}</div>` : '';
  const K = W.sunKeys;
  return `<div class="wc-bracket">${col('Quarterfinals', K.filter(k => /^QF/.test(k)))}${col('Semifinals', K.filter(k => /^SF/.test(k)))}${col('Grand Final', K.filter(k => k === 'F'))}</div>`;
}
function ccHub() {
  const W = WK.cc, t = WK.track, T = ccCurTie(), ph = T && ccPhase(T), day = !W.fp2 ? 'Thu' : T ? T.day : 'Sun';
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(ccTn(W.teams[0].key))} top the team seeding. ${W.teams.some(x => x.ally) ? 'Single-car entrants race as Privateer Alliances. ' : ''}<b>Friday</b> opens with FP2, then the Round 1 ties.`;
    btn = `<button data-a="ccsim" data-v="all" title="Simulate every tie">⏭ Sim the whole weekend</button><button class="pri" data-a="ccfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else if (T && ph) {
    const nm = ccPhaseName(T, ph), sc = `${esc(ccTn(T.a))} ${T.sc[T.a]}–${T.sc[T.b]} ${esc(ccTn(T.b))}`;
    step = `<b>${WC_DAYN[T.day]}</b> — Next: <b>${esc(ccTieName(T))}</b> · ${esc(nm)} · ${sc}${T.fmt === 'gong' ? ` · Gong ${T.laps}/${CC_GONG}` : ''} · ${ph.t === 'bn' ? `out lap + ${ccPhaseLaps(T, ph) - 1} laps in clean air` : 'out lap + 1 flying lap, all four cars'}`;
    btn = `<button data-a="ccsim" data-v="one">Sim this ${ph.t === 'bn' ? 'stint' : 'Starter'}</button><button data-a="ccsim" data-v="tie">Sim the tie</button><button data-a="ccsim" data-v="day">Sim the rest of ${WC_DAYN[T.day]}</button><button data-a="ccsim" data-v="all">⏭ Sim the weekend</button><button class="pri" data-a="startrace" data-enter="1">Form up →</button>`;
  } else { step = 'All ties are done.'; btn = ''; }
  const myCalls = T && ph && ph.t !== 'bn' ? [T.a, T.b].flatMap(k => ccTeam(k).ids).map(ccEnt).filter(e => e && isMine(e)).map(e => `<span class="cc-call"><b>${esc(e.d.code)}</b><button class="wc-jk ${W.mode[e.d.id] === 'push' ? 'on' : ''}" data-a="ccmode" data-d="${e.d.id}" data-v="push">🔥 Push</button><button class="wc-jk ${W.mode[e.d.id] === 'safe' ? 'on' : ''}" data-a="ccmode" data-d="${e.d.id}" data-v="safe">🛡 Safe</button></span>`).join('') : '';
  const fri = W.order.filter(k => /^R1-/.test(k));
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🎓 Constructor's Challenge — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${WC_DAYN[day].toUpperCase()} · ${W.teams.length} CONSTRUCTORS</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${myCalls ? `<div class="cc-calls"><span class="dk-mut">Your Starter calls:</span>${myCalls}</div>` : ''}${ccLotNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${WC_DAYN[d]}<small>${{ Thu: 'FP1 · Team Seeding', Fri: 'FP2 · Round 1 Ties', Sat: 'Repechage', Sun: 'Gong Knockouts' }[d]}</small></span>`).join('')}</div>
  ${ccCommBox()}
  <h3 class="grp-h">Friday · Round 1 ties (best of ${CC_BO} Starters)${W.bye ? ` · ${esc(ccTn(W.bye))} have a bye to Sunday` : ''}</h3><div class="cc-ties">${fri.map(k => ccTieCard(k)).join('')}</div>
  <h3 class="grp-h">Saturday · Repechage</h3><div class="cc-ties">${W.repSkip ? '<div class="dk-mut small">No Repechage: fewer than two Friday losers.</div>' : ccTieCard('REP', 'Repechage')}</div>
  <h3 class="grp-h">Sunday · knockouts on a ${CC_GONG}-lap Gong</h3>${ccBracket()}
  <h3 class="grp-h">Thursday · team seeding</h3>${ccSeedTable()}
  <div class="dk-mut wc-rules">Every tie is two constructors, two cars each. <b>Starter for 10</b>: all four cars, out lap + one flying lap — the fastest clean lap scores +10 and wins the Bonus Stint. A lock-up, spin or track-limits lap is an <b>Interrupt</b>: −5, and the Starter and Bonus go to the other team; if all four err, nobody scores. <b>Three Bonuses</b>: only the Starter winners run three laps in clean air — +5 Pace (two-car average under the tie target), +5 Consistency (teammates within ${CC_SPREAD.toFixed(2)} s; ${CC_SPREAD_WET.toFixed(2)} s wet), +5 ${ccEraB3()} (in the wet: Wet Line Mastery, no errors). Friday and the Repechage are best of ${CC_BO} Starters; Sunday's ties run until ${CC_GONG} timed laps, the Gong. A tie that is level goes to a one-lap Sudden Death Starter. In the wet, the Wet Weather rating carries the Starter lap and drivers under 70 risk twice the Interrupts. Pit stops are banned except weather emergencies. Points: P1/P2 the Final winners (by Starters won in the Final), P3/P4 the runners-up, P5–P8 the semifinal losers, P9–P10 the best Starter laps among the quarterfinal losers.</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'form up the next session'}.</span><span class="sp"></span>${btn}</div></div>`;
}
const ccEraB3 = () => { const y = G.year; return y < 1970 ? 'Slipstream Synergy (drafting and tow-breaking on the long straights)' : y >= 2010 ? 'Slipstream Synergy (a synchronised DRS / active-aero and battery swap)' : 'Slipstream Synergy (a straight-line tow exchange)'; };
function ccLotNote() {
  if (!ccDice()) return '';
  const W = WK.cc, y = W.teams.flatMap(t => t.ids).filter(ccYips), s = W.teams.filter(t => t.tids.some(ccSurge));
  if (!y.length && !s.length) return '';
  return `<div class="wc-dice">🎲 ${s.length ? `<b>Lottery 6:</b> ${s.map(t => esc(t.short || t.name)).join(', ')} — lethal in Bonus 1 (Pace). ` : ''}${y.length ? `<b>Weekend Yips (a 1):</b> ${y.map(id => esc(ccEnt(id).d.name)).join(', ')} — twice the Interrupt risk on Starters and shaky in Bonus 2.` : ''}</div>`;
}
viewWeekend = (function (prev) { return function () {
  if (ccOn() && WK.cc.teams.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return ccHub();
  return prev.apply(this, arguments);
}; })(viewWeekend);
// the results screen
deskRaceRes = (function (prev) { return function (sprint) {
  if (sprint || !ccOn() || !WK.cc.cls || !WK.applied) return prev.apply(this, arguments);
  const S = WK.applied.summary, last = G.round >= G.cal.length, pts = new Map(S.rows.map(r => [r.id, r.pts]));
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${WK.cc.cls.map((x, i) => {
    const e = ccEnt(x.id); return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="dk dk-fp dk-res" id="dk"><div class="dk-fptitle">🎓 ${esc(WK.track.short)} Grand Prix — Constructor's Challenge<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · CHAMPIONSHIP: ${standingsDrivers(G).slice(0, 3).map((d, i) => `${i + 1}. ${esc(d.code)} ${d.pts}`).join(' · ')}</span></div>
    <div class="dk-fpbox">${tbl}<h3 class="grp-h">Sunday knockouts</h3>${ccBracket()}<h3 class="grp-h">Friday and Saturday</h3><div class="cc-ties">${WK.cc.order.filter(k => /^R1-|^REP$/.test(k)).map(k => ccTieCard(k)).join('')}</div>${ccCommBox()}</div>
    <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER or Continue to ${last ? 'see the season review' : 'return to HQ'}.</span><span class="sp"></span><button class="pri" data-a="${last ? 'endseason' : 'tohq'}" data-enter="1">Continue</button></div></div>`;
}; })(deskRaceRes);

// ===================== Constructor's Challenge commentary (university_challenge_gp_commentary v1.2) =====================
const CC_COMM = {"schema_version": "1.2", "format": "constructor_challenge_grand_prix", "inspiration": "university_challenge", "supported_eras": ["1950-1969", "1970-1989", "1990-2009", "2010-2026"], "modular_tokens": {"ERA_PHRASE": {"1950-1969": ["fighting heavy steering and bias-ply tyres", "nursing fading drum brakes", "wrestling the front-engined machine through the corners"], "1970-1989": ["riding the ground-effect skirts on the limit", "managing brutal turbo lag out of the hairpins", "taming raw mechanical grip"], "1990-2009": ["pushing screaming V10 revs to the limiter", "dancing over the kerbs on grooved rubber", "extracting every millisecond in clean air"], "2010-2026": ["harvesting and deploying battery energy", "managing aerodynamic load and active aero", "trimming active aero down the straights"]}, "TRACK_SECTOR": ["through the opening sequence", "across the middle sector", "out of the final corner", "down the main straight", "through the high-speed sweepers", "under heavy braking into Turn 1"], "PACE_FEEL": ["like metronomic clockwork", "right on the ragged edge", "with surgical precision", "extracting every last tenth", "holding a blistering rhythm", "looking completely in sync"], "TEAMWORK_ACTION": ["running in lockstep formation", "trading clean-air tow down the straight", "mirroring each other's braking points", "holding a razor-tight delta", "executing the pit wall script to perfection", "working together like a two-car convoy"], "WET_CONDITION": ["throwing up a blinding rooster tail of spray", "tiptoeing across glistening asphalt", "searching off-line for wet-weather grip", "fighting aquaplaning over standing water", "tipping the car delicately into standing puddles", "dancing on the edge of traction in the rain"]}, "events": {"thursday_seeding": {"team_seeding_pole": ["{TEAM} set the gold standard in Thursday seeding! {DRIVER_1} and {DRIVER_2} combine for a blistering aggregate lap to claim the #1 seed.", "Synchronized speed from {TEAM}—both drivers nail their flying laps to top Thursday's Constructor Challenge seeding table!"], "three_car_nomination": ["Selection headache resolved at {TEAM}: they officially nominate {DRIVER_1} and {DRIVER_2} as their two point-scorers for this weekend's Constructor Challenge.", "{TEAM} lock in their two-car lineup for the ties ahead, entrusting {DRIVER_1} and {DRIVER_2} with carrying the banner."]}, "starter_for_10": {"starter_buzzer_intro": ["Fingers on the buzzers! {TEAM_1} and {TEAM_2} roll out for a one-lap Starter for 10—whoever sets the fastest clean flying lap unlocks the three-lap Bonus Stint!", "Four cars, one flying lap, ten points and control of the track on the line—here we go for the Starter!"], "starter_won": ["{DRIVER} buzzes in first on the stopwatch! A rapid {LAP_TIME} wins the Starter for 10 for {TEAM} and unlocks the Bonus Stint!", "Fastest on the draw! {DRIVER} beats everyone across the stripe with a {LAP_TIME} to claim +10 points and the track for {TEAM}!"], "starter_interrupt_penalty": ["INTERRUPT! {DRIVER} pushes too early and locks up {TRACK_SECTOR}! That mistake costs {TEAM} -5 points and hands control straight to {RIVAL_TEAM}!", "Costly error on the Starter lap! {DRIVER} runs wide over the kerbs—a 5-point interrupt penalty for {TEAM}, and {RIVAL_TEAM} inherit the Bonus Stint!"], "starter_unanswered": ["Neither constructor keeps it clean on that Starter lap! Zero points awarded, and we move immediately to the next Starter for 10.", "Sloppy lap from all four cars—no one claims the Starter, keeping the scoreboard frozen!"]}, "three_bonuses_stint": {"bonus_stint_intro": ["{TEAM} have the track to themselves for three clean-air Bonus Laps—up to 15 points on the table for {DRIVER_1} and {DRIVER_2}!", "Clean air, zero traffic, pure teamwork: {DRIVER_1} and {DRIVER_2} begin their three-lap Bonus Stint for {TEAM}."], "bonus_1_pace_hit": ["Bonus 1 (Pace) secured! {DRIVER_1} and {DRIVER_2} beat the target average by {DELTA}s to bank +5 points for {TEAM}!", "Blistering combined speed from {TEAM}—they smash the Bonus 1 pace benchmark for +5 points!"], "bonus_1_pace_miss": ["Just shy on Bonus 1—{TEAM} miss the combined pace target by {DELTA}s, leaving five points on the table.", "Not quite enough raw speed on that stint; {TEAM} come up short on the Bonus 1 target."], "bonus_2_consistency_hit": ["Bonus 2 (Consistency) nailed! {DRIVER_1} and {DRIVER_2} finish within {SPREAD}s of each other's average—another +5 points for {TEAM}!", "Mirror-image driving from {TEAM}! A tiny {SPREAD}s spread between teammates locks in Bonus 2!"], "bonus_2_consistency_miss": ["Teammate disconnect on Bonus 2—{DRIVER_1} and {DRIVER_2} finish {SPREAD}s apart, missing the consistency window.", "One car flies while the other struggles—{TEAM} miss out on the Bonus 2 consistency points."], "bonus_3_synergy_hit": ["Bonus 3 (Slipstream Synergy) completed! {DRIVER_1} and {DRIVER_2} execute a textbook straight-line tow to sweep all 15 Bonus Points for {TEAM}!", "FULL HOUSE! {TEAM} nail the slipstream exchange on Bonus 3—taking a maximum 25-point swing from that Starter and Bonus sequence!"], "bonus_3_synergy_miss": ["Timing slightly off on the tow exchange—{TEAM} miss Bonus 3, finishing the stint with {STINT_POINTS} points.", "No joy on Bonus 3 for {TEAM}, though there's no penalty as they hand the track back for the next Starter."]}, "wet_weather_events": {"wet_starter_intro": ["Rain falls across the circuit as four cars line up for a treacherous wet Starter for 10—aquaplaning risk is high and Wet Weather skill rules all!", "Spray fills the air for this wet Starter lap! One slide costs -5 points on an Interrupt—who dares push hardest?"], "wet_starter_aquaplane_interrupt": ["WET INTERRUPT! {DRIVER} hits standing water {TRACK_SECTOR} and slides off line! That costs {TEAM} -5 points and hands the wet Bonus Stint to {RIVAL_TEAM}!", "Caught out by a puddle on the Starter! {DRIVER} loses traction in the spray—a costly -5 interrupt penalty for {TEAM}!"], "wet_bonus_2_spray_hit": ["Wet Bonus 2 (Spray Consistency) secured! Despite blinding spray, {DRIVER_1} and {DRIVER_2} stay within the widened {SPREAD}s spread for +5 points!", "Superb wet-weather discipline from {TEAM}—both drivers keep their averages within {SPREAD}s in the rain!"], "wet_bonus_3_line_mastery_hit": ["Wet Bonus 3 (Wet Line Mastery) conquered! Zero lock-ups, zero excursions, and supreme wet grip from {DRIVER_1} and {DRIVER_2} to sweep the wet bonuses!", "Rain-master teamwork from {TEAM}! Both cars tiptoe through the puddles without a single error to claim +5 on Bonus 3!"], "mid_stint_cloudburst_pause": ["CLOUDBURST! Sudden downpour halts {TEAM}'s Bonus Stint mid-run! Both cars dive in for emergency wet tyres before resuming under wet bonus targets!", "The skies open mid-Bonus! Session paused for an emergency wet-tyre swap as conditions turn treacherous!"]}, "saturday_repechage": {"repechage_intro": ["Second-chance drama on Saturday! Highest-scoring Friday losers {TEAM_1} and {TEAM_2} clash in the Repechage playoff for the final Sunday Quarterfinal berth!", "It's the University Challenge Repechage! {TEAM_1} vs. {TEAM_2}—win here and you're back in the hunt for the Grand Final!"], "repechage_winner": ["{TEAM} seize their second life! Winning the Repechage tie books {DRIVER_1} and {DRIVER_2} into Sunday's Quarterfinals!", "Resurrection complete! {TEAM} survive the Saturday Repechage and march into Sunday's knockout bracket!"]}, "sunday_knockouts_and_gong": {"gong_warning": ["Approaching the 12-lap Gong! {TEAM_1} leads {TEAM_2} by {POINT_DIFF} points—every Starter and Bonus counts before time runs out!", "Final laps before the Gong sounds! {TEAM_2} needs a Starter and a Bonus sweep right now to overturn {TEAM_1}'s lead!"], "gong_sounds_finish": ["THERE'S THE GONG! Twelve timed laps are up, and {WINNER_TEAM} defeat {LOSER_TEAM} by {FINAL_SCORE} to advance!", "Saved by the Gong! {WINNER_TEAM} hold off a late surge from {LOSER_TEAM} as the 12-lap clock expires!"], "gong_tie_sudden_death": ["TIED AT THE GONG! Level on points after twelve laps—we go to a one-lap Sudden Death Starter for 10 to decide the tie!", "Deadlock when the Gong sounds! One flying lap, four cars, sudden death—whoever buzzes in fastest wins the tie!"], "grand_final_team_victory": ["CONSTRUCTOR CHALLENGE CHAMPIONS! {WINNER_TEAM} triumph in the Grand Final over {RUNNER_UP_TEAM}! {P1_DRIVER} takes 25 points for P1, with teammate {P2_DRIVER} locking out P2 for 18 points!", "TOTAL TEAM DOMINANCE! {WINNER_TEAM} master the Starters, sweep the Bonuses, and secure a 1-2 championship points haul for {P1_DRIVER} and {P2_DRIVER}!"]}}, "lap_by_lap_commentary": {"starter_lap_build_up": ["Starter Lap: Four cars charge off the out lap—{DRIVER} attacks {TRACK_SECTOR} {PACE_FEEL}, trying to buzz in first on the stopwatch!", "Starter Lap: Maximum commitment from {DRIVER} {TRACK_SECTOR}, {ERA_PHRASE} to snatch the +10 Starter for {TEAM}!", "Starter Lap: {DRIVER} threads the car cleanly {TRACK_SECTOR}—no mistakes allowed with a -5 Interrupt penalty hanging over every braking zone!", "Starter Lap: Watch {DRIVER} on the split timers! Lighting up {TRACK_SECTOR} and putting {RIVAL_TEAM} under immediate pressure!", "Starter Lap: Knife-edge stuff from {DRIVER}—pushing right to the white lines {TRACK_SECTOR} to clock a rapid {LAP_TIME}!"], "bonus_lap_1_launch": ["Bonus Lap 1: {DRIVER_1} and {DRIVER_2} roll out in clean air for {TEAM}, {TEAMWORK_ACTION} as they open their three-lap Bonus Stint.", "Bonus Lap 1: Strong opening tour from {TEAM}—{DRIVER_1} posts {LAP_TIME} while {DRIVER_2} stays right on target {TRACK_SECTOR}.", "Bonus Lap 1: Clean air advantage in full effect! {TEAM} begin their Bonus run {PACE_FEEL}, eyeing all 15 bonus points.", "Bonus Lap 1: {DRIVER_1} leads the {TEAM} convoy {TRACK_SECTOR}, {ERA_PHRASE} to establish the Bonus 1 pace benchmark.", "Bonus Lap 1: Smooth launch into the Bonus Stint for {TEAM}—both cars hit their opening sector deltas within a tenth of each other!"], "bonus_lap_2_sync_and_tow": ["Bonus Lap 2: Textbook coordination from {TEAM}—{DRIVER_1} and {DRIVER_2} are {TEAMWORK_ACTION} {TRACK_SECTOR}!", "Bonus Lap 2: Look at that slipstream timing down the straight! {DRIVER_2} tucks into {DRIVER_1}'s wake to boost {TEAM}'s Bonus 3 synergy!", "Bonus Lap 2: {DRIVER_1} and {DRIVER_2} click off nearly identical {LAP_TIME} tours—keeping Bonus 2 consistency firmly in the green!", "Bonus Lap 2: {TEAM}'s pit wall will love that split—both drivers stay disciplined {TRACK_SECTOR} with zero errors.", "Bonus Lap 2: {DRIVER_1} stretches the pace {TRACK_SECTOR} while {DRIVER_2} mirrors the line {PACE_FEEL} to protect the two-car average."], "bonus_lap_3_clincher": ["Bonus Lap 3: Final lap of the Bonus Stint! {DRIVER_1} and {DRIVER_2} push flat-out {TRACK_SECTOR} to lock in the combined target!", "Bonus Lap 3: One lap left to seal the sweep—{TEAM} are {TEAMWORK_ACTION} as they charge toward the stripe!", "Bonus Lap 3: {DRIVER_2} digs deep {TRACK_SECTOR} to stay inside the spread window behind {DRIVER_1}'s {LAP_TIME}!", "Bonus Lap 3: Everything on the line in the final sector—{DRIVER_1} and {DRIVER_2} cross the line together to complete {TEAM}'s Bonus Stint!", "Bonus Lap 3: Precision under pressure from {TEAM}, {ERA_PHRASE} on the final Bonus lap to bank crucial team points!"], "wet_bonus_laps": ["Wet Bonus Lap {LAP}: {DRIVER_1} and {DRIVER_2} navigate the spray {TRACK_SECTOR}, {WET_CONDITION} while keeping their spread intact!", "Wet Bonus Lap {LAP}: Supreme wet-weather poise from {TEAM}—both cars avoid standing puddles {TRACK_SECTOR} to protect Bonus 3 line mastery.", "Wet Bonus Lap {LAP}: {DRIVER_1} carves through the wet {PACE_FEEL} while {DRIVER_2} tracks their wet line {TRACK_SECTOR} to post {LAP_TIME}!", "Wet Bonus Lap {LAP}: Tricky aquaplaning patches {TRACK_SECTOR}, but {DRIVER_1} and {DRIVER_2} stay remarkably composed in the downpour!", "Wet Bonus Lap {LAP}: {TEAM}'s duo are {ERA_PHRASE} in glistening conditions, holding a disciplined two-car rhythm in the rain."], "gong_countdown_laps": ["Lap {LAP} (Gong Countdown): Time is ticking down toward the 12-lap Gong! {DRIVER} throws the {TEAM} machine {TRACK_SECTOR} {PACE_FEEL}!", "Lap {LAP} (Gong Countdown): Urgent pace from {DRIVER} {TRACK_SECTOR}—every tenth matters with the Gong looming!", "Lap {LAP} (Gong Countdown): High-wire act from {DRIVER}, {ERA_PHRASE} as both constructors race the clock!", "Lap {LAP} (Gong Countdown): {DRIVER} leaves nothing in reserve {TRACK_SECTOR}, clocking {LAP_TIME} before the final bell sounds!"]}};
function ccFill(t, v) {
  return t.replace(/\{([A-Z0-9_]+)\}/g, (m, k) => {
    if (v[k] != null) return v[k];
    if (k === 'ERA_PHRASE') return pick(CC_COMM.modular_tokens.ERA_PHRASE[wcEra()]);
    const tok = CC_COMM.modular_tokens[k]; return tok ? pick(tok) : m;
  });
}
const ccCanFill = (t, v) => (t.match(/\{([A-Z0-9_]+)\}/g) || []).every(m => { const k = m.slice(1, -1); return v[k] != null || CC_COMM.modular_tokens[k]; });
function ccLine(cat, ev, v, i) {
  const pool = (cat === 'lap' ? CC_COMM.lap_by_lap_commentary[ev] : (CC_COMM.events[cat] || {})[ev]) || [];
  const list = i != null && pool[i] && ccCanFill(pool[i], v || {}) ? [pool[i]] : pool.filter(t => ccCanFill(t, v || {}));
  return list.length ? ccFill(pick(list), v || {}) : null;
}
function ccFeed(s, day) {
  const W = WK && WK.cc; if (!W || !s) return;
  const T = ccCurTie && W.teams.length ? (W.cur ? ccTie(W.cur.tie) : null) : null;
  W.comm = W.comm || []; W.comm.push({ s, day: day || (T && T.day) || (W.fp2 ? 'Fri' : 'Thu') }); if (W.comm.length > 120) W.comm.shift();
}
// o: { feed, who, prio, i }
function ccSay(cat, ev, v, o = {}) {
  const s = ccLine(cat, ev, v || {}, o.i); if (!s) return null;
  if (o.feed) ccFeed(s);
  if (typeof RACE !== 'undefined' && RACE && RACE.cc && typeof bcComm === 'function' && !CC_QUIET) { CC_SAYING = true; try { bcComm(o.who || 'pbp', s, o.prio || 2); } finally { CC_SAYING = false; } }
  return s;
}
if (typeof bcComm === 'function') bcComm = (function (prev) { return function () {
  if (typeof RACE !== 'undefined' && RACE && RACE.cc && !CC_SAYING) return; return prev.apply(this, arguments);
}; })(bcComm);
function ccLapLine(ev, race, c, extra) {
  if (CC_QUIET || race !== RACE || !c) return;
  const T = ccTie(race.cc.tie), tk = ccTeamOf(T, c.d.id), riv = tk === T.a ? T.b : T.a, tm = ccTeam(tk), last = c.cross[c.laps] != null && c.cross[c.laps - 1] != null ? c.cross[c.laps] - c.cross[c.laps - 1] : null;
  const v = Object.assign({ DRIVER: bcName(c), TEAM: ccTn(tk), RIVAL_TEAM: ccTn(riv), DRIVER_1: bcName(ccEnt(tm.ids[0])), DRIVER_2: bcName(ccEnt(tm.ids[1])), LAP_TIME: last ? fmtTime(last) : null }, extra || {});
  ccSay('lap', ev, v, { prio: 1 });
}
function ccSeedComm() {
  const W = WK.cc, t = W.teams[0]; if (!t) return;
  ccSay('thursday_seeding', 'team_seeding_pole', { TEAM: ccTn(t.key), DRIVER_1: bcName(ccEnt(t.ids[0])), DRIVER_2: bcName(ccEnt(t.ids[1])) }, { feed: 1 });
  W.teams.filter(x => x.nom).forEach(x => ccSay('thursday_seeding', 'three_car_nomination', { TEAM: ccTn(x.key), DRIVER_1: bcName(ccEnt(x.ids[0])), DRIVER_2: bcName(ccEnt(x.ids[1])) }, { feed: 1 }));
  W.comm.forEach(x => x.day = 'Thu');
}
// the start of each phase
hxChain('onStep', race => {
  if (!race.cc || race.ccIntro || !race.started || race !== RACE) return; race.ccIntro = 1;
  const T = ccTie(race.cc.tie), ph = race.cc;
  if (ph.t === 'bn') { const tm = ccTeam(ph.team); ccSay('three_bonuses_stint', 'bonus_stint_intro', { TEAM: ccTn(ph.team), DRIVER_1: bcName(ccEnt(tm.ids[0])), DRIVER_2: bcName(ccEnt(tm.ids[1])) }, { prio: 3 }); return; }
  if (T.fmt === 'gong' && T.laps >= CC_GONG - 4 && T.sc[T.a] !== T.sc[T.b]) { const [l, t2] = T.sc[T.a] > T.sc[T.b] ? [T.a, T.b] : [T.b, T.a]; ccSay('sunday_knockouts_and_gong', 'gong_warning', { TEAM_1: ccTn(l), TEAM_2: ccTn(t2), POINT_DIFF: Math.abs(T.sc[T.a] - T.sc[T.b]) }, { prio: 3 }); }
  else ccSay('starter_for_10', ccWet(race) ? 'wet_starter_intro' : 'starter_buzzer_intro', { TEAM_1: ccTn(T.a), TEAM_2: ccTn(T.b) }, { prio: 3 });
});

// ===================== FIA documents =====================
// Thursday: entry list, FP1, the seeding sheets, Team Seeding & Nominations, the Round 1 draw · Friday: FP2 and each tie's
// result sheet · Saturday: the Repechage selection and result, Sunday's bracket · Sunday: every knockout tie, the
// classification and the championship points.
docSched = (function (prev) { return function (wk) {
  if (wk && wk.cc) return { fp: [[-1, 750, 60], [0, 690, 60]], q: [-1, 960, 60], race: [2, 1080] };
  return prev.apply(this, arguments);
}; })(docSched);
function ccDocAt(key) {
  const W = WK.cc;
  if (/^R1-/.test(key)) return [0, 840 + (+key.slice(3) - 1) * 55];
  if (key === 'REP') return [1, 870];
  return [2, { QF1: 720, QF2: 775, QF3: 830, QF4: 885, SF1: 960, SF2: 1015, F: 1080 }[key] || 1080];
}
// a tie, phase by phase, as rows (documents, the archive)
function ccTieRows(T) {
  const sc = { [T.a]: 0, [T.b]: 0 }, nm = id => { const e = ccEnt(id) || docEntOf(id); return e ? (e.d ? e.d.code : e.code) : id; };
  return T.ph.map(p => {
    let phase, detail, result;
    if (p.t !== 'bn') {
      phase = p.t === 'sd' ? 'Sudden Death' : `Starter ${p.n}`;
      detail = Object.entries(p.laps).sort((a, b) => (a[1].int ? 1 : 0) - (b[1].int ? 1 : 0) || (a[1].t || 0) - (b[1].t || 0)).map(([id, x]) => `${nm(id)} ${x.int ? 'INTERRUPT (' + x.int + ')' : fmtTime(x.t)}${p.modes && p.modes[id] === 'push' ? ' [P]' : p.modes && p.modes[id] === 'safe' ? ' [S]' : ''}`).join(' · ');
      p.pen.forEach(k => sc[k] -= 5); if (p.team) sc[p.team] += 10;
      result = p.res === 'unans' ? 'Unanswered - no points' : `${nm(p.win)} +10 for ${ccTn(p.team)}${p.res === 'int' ? ' (handed over by an Interrupt)' : ''}${p.pen.length ? ' · Interrupt −5 ' + p.pen.map(ccTn).join(', ') : ''}`;
    } else {
      phase = `Bonus Stint`;
      detail = `${p.ids.map((id, i) => `${nm(id)} ${p.avg[i] != null ? fmtTime(p.avg[i]) : '-'}`).join(' · ')} · target ${p.tgt ? fmtTime(p.tgt) : '-'} · spread ${p.spread != null ? p.spread.toFixed(3) : '-'}${p.wet ? ' · WET' : ` · tows ${p.tows}`}${p.cb ? ' · cloudburst' : ''}`;
      sc[p.team] += p.pts;
      result = `${ccTn(p.team)} +${p.pts} (Pace ${p.b[0] ? '✓' : '✗'} · ${p.wet ? 'Spray' : 'Consistency'} ${p.b[1] ? '✓' : '✗'} · ${p.wet ? 'Wet Line' : 'Synergy'} ${p.b[2] ? '✓' : '✗'})`;
    }
    return { phase, detail, result, score: `${sc[T.a]}–${sc[T.b]}` };
  });
}
function ccDocsSessions() {
  const W = WK.cc, have = k => docState().list.some(d => d.key === k);
  if (!W.teams.length) return;
  if (!have('ccseed')) docAdd('ccseed', 'Team Seeding and Nominations', 'Team Seeding', -1, 1080 + rint(10, 25), { kind: 'ccseed', teams: W.teams.map(t => ({ key: t.key, name: t.name, ally: t.ally, seed: t.seed, ids: t.ids, laps: t.laps, agg: t.agg, nom: !!t.nom })), bench: W.bench || [], bye: W.bye });
  if (!have('ccdraw')) docAdd('ccdraw', "Round 1 Ties - Friday", 'Tie Draw', -1, 1110 + rint(5, 15), { kind: 'ccties', title: 'Round 1 Ties (best of 5 Starters)', ties: W.order.filter(k => /^R1-/.test(k)).map(k => ({ key: k, a: W.ties[k].a, b: W.ties[k].b })), bye: W.bye });
  Object.values(W.ties).forEach(T => {
    if (!T.done || have('cct' + T.key)) return;
    const [day, at] = ccDocAt(T.key), end = at + Math.round((T.laps + T.ph.length) * (WK.track.base || 90) / 60) + 10;
    docAdd('cct' + T.key, `${ccTieName(T)} - ${ccTn(T.a)} v ${ccTn(T.b)} - Result`, 'Tie Result', day, end, { kind: 'cctie', name: ccTieName(T), fmt: T.fmt, a: T.a, b: T.b, sc: T.sc, w: T.w, rows: ccTieRows(T), sw: T.sw });
  });
  if (W.rep && !have('ccrep')) docAdd('ccrep', 'Decision - Repechage Selection', 'Decision', 0, 1230, { kind: 'ccnote', title: 'Repechage Selection', lines: ['The two highest-scoring constructors among the Friday losers contest the Repechage on Saturday for the final place in Sunday\'s knockouts.', ...W.rep.pool.map(([k, s], i) => `${i + 1}. ${ccTeam(k).name} - ${s} points${i < 2 ? ' (selected)' : ''}`)] });
  if (W.sun && !have('ccbr')) docAdd('ccbr', "Sunday Knockouts - Bracket", 'Knockout Draw', 1, 1080, { kind: 'ccbr', S: W.sun.S, B: W.sun.B, keys: W.sunKeys });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.cc || !WK.entries) return prev.apply(this, arguments);
  const S = docState();
  if (!S.ccDates) { const a = docDay(WK, -1), b = docDay(WK, 2); S.dates = (a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()).padStart(2, '0') : docDateStr(a).replace(/ \d{4}$/, '')) + ' - ' + docDateStr(b); S.ccDates = 1; S.cc = 1; }
  if (!S.list.some(d => d.key === 'entry')) docAdd('entry', 'Entry List', 'Entry List', -1, 630, { kind: 'entry' });
  const oQ = docQuali, oG = docGrid, oR = docRace; let fin = null;
  docQuali = (sprint, final) => {
    const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
    const sc = docSched(WK).q, prov = docState().list.find(d => d.key === 'qP');
    const body = prov ? { kind: 'quali', final, ref: 'qP', ccSeed: 1 } : Object.assign({ kind: 'quali', final, ccSeed: 1 }, docQRows(QS, false));
    docAdd(final ? 'qF' : 'qP', `${final ? 'Final' : 'Provisional'} Constructor's Challenge Seeding Classification`, 'Timing Sheet', sc[0], sc[1] + sc[2] + (final ? rint(30, 45) : rint(3, 9)), body);
  };
  docGrid = () => { };
  docRace = s => { fin = s; };
  try { prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
  ccDocsSessions();
  if (fin) ccDocFinal(fin);
  docTab();
}; })(docsSync);
function ccDocFinal(s) {
  const S = docState(); if (S.list.some(d => d.key === 'rF') || !WK.cc.cls) return;
  const D = docRaceData(s), end = 1080 + 70, pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const cc = { rows: WK.cc.cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })), ties: (WK.cc.sunKeys || []).map(k => WK.cc.ties[k]).filter(Boolean).map(T => ({ name: ccTieName(T), a: T.a, b: T.b, sc: T.sc, w: T.w })), names: Object.fromEntries(WK.cc.teams.map(t => [t.key, t.name])) };
  docAdd('rP', "Provisional Constructor's Challenge Classification", 'Timing Sheet', 2, end + rint(4, 9), { kind: 'race', final: false, data: D, cc });
  docAdd('rF', "Final Constructor's Challenge Classification", 'Timing Sheet', 2, end + rint(90, 120), { kind: 'race', final: true, ref: 'rP' });
  docAdd('champ', 'Championship Points', 'Championship Points', 2, end + rint(95, 130), { kind: 'champ', upto: WK.round + 1 });
}
function ccPaper(doc) {
  const D = DOCV.set || WK.docs, B = doc.body;
  const E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
  const TN = k => (B.names && B.names[k]) || (WK && WK.cc && ccTeam(k) ? ccTeam(k).name : k);
  const foot = `<div class="fd-foot">Simulated in Chequered Decades — Constructor's Challenge weekend.</div>`;
  const drv = x => `<td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>`;
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'ccseed') return page("Constructor's Challenge - Team Seeding (Two-Car Aggregate) and Nominations", `<table class="fd-tab fd-time"><thead><tr><th>SEED</th><th class="l">CONSTRUCTOR</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th>LAP</th><th>AGGREGATE</th></tr></thead><tbody>${B.teams.map(t => t.ids.map((id, i) => { const x = E(id); return `<tr>${i ? '<td></td><td></td>' : `<td rowspan="1">${t.seed}</td><td class="l"><b>${esc(t.name)}</b>${t.ally ? ' (alliance)' : ''}</td>`}<td><b>${x.no}</b></td><td class="l">${esc(docName(x.name))}</td><td>${docFlag(x.nat)}</td><td>${t.laps[i] != null ? docLap(t.laps[i]) : 'NO TIME'}</td><td>${i ? '' : `<b>${docLap(t.agg)}</b>`}</td></tr>`; }).join('')).join('')}</tbody></table>
    <div class="fd-pens"><h4>NOMINATIONS</h4><div>Each constructor nominates its two point-scoring drivers. ${B.teams.filter(t => t.nom).map(t => `${esc(t.name)}: ${t.ids.map(id => esc(docName(E(id).name))).join(' and ')}.`).join(' ')} ${B.teams.some(t => t.ally) ? 'Single-car entrants are paired by seeding into Privateer Alliances.' : ''} ${B.bench.length ? `Not nominated: ${B.bench.map(id => esc(docName(E(id).name))).join(', ')}.` : ''} ${B.bye ? `With an odd number of constructors, ${esc(TN(B.bye))} (seed 1) receive a bye to Sunday.` : ''}</div></div>`);
  if (B.kind === 'ccties') return page(B.title, `<table class="fd-tab fd-time"><thead><tr><th>TIE</th><th class="l">CONSTRUCTOR</th><th></th><th class="l">CONSTRUCTOR</th></tr></thead><tbody>${B.ties.map((t, i) => `<tr><td>${i + 1}</td><td class="l"><b>${esc(TN(t.a))}</b></td><td>v</td><td class="l"><b>${esc(TN(t.b))}</b></td></tr>`).join('')}</tbody></table>${B.bye ? `<div class="fd-pens"><h4>BYE</h4><div>${esc(TN(B.bye))} - straight to Sunday's knockouts.</div></div>` : ''}`);
  if (B.kind === 'cctie') return page(`${B.name} - ${TN(B.a)} ${B.sc[B.a]} v ${B.sc[B.b]} ${TN(B.b)}`, `<table class="fd-tab fd-time cc-fdt"><thead><tr><th class="l">PHASE</th><th class="l">LAPS</th><th class="l">RESULT</th><th>SCORE</th></tr></thead><tbody>${B.rows.map(r => `<tr><td class="l"><b>${esc(r.phase)}</b></td><td class="l">${esc(r.detail)}</td><td class="l">${esc(r.result)}</td><td><b>${r.score}</b></td></tr>`).join('')}</tbody></table>
    <div class="fd-pens"><h4>RESULT</h4><div><b>${esc(TN(B.w))}</b> win ${B.sc[B.w]}–${B.sc[B.w === B.a ? B.b : B.a]}. Starters won: ${Object.entries(B.sw || {}).map(([id, n]) => `${esc(docName(E(id).name))} ${n}`).join(', ') || 'none'}. ${B.fmt === 'gong' ? `Played to a ${CC_GONG}-lap Gong.` : `Best of ${CC_BO} Starters.`} [P] push, [S] safe on the Starter lap. Interrupt: a lock-up, spin or track-limits lap (−5, the Starter goes to the other constructor).</div></div>`);
  if (B.kind === 'ccnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>`);
  if (B.kind === 'ccbr') { const P = { 8: [['QF1', 1, 8], ['QF2', 4, 5], ['QF3', 2, 7], ['QF4', 3, 6]], 4: [['SF1', 1, 4], ['SF2', 2, 3]], 2: [['F', 1, 2]] }[B.B] || [];
    return page("Sunday Knockouts - Bracket (12-Lap Gong)", `<table class="fd-tab fd-time"><thead><tr><th>TIE</th><th class="l">SEED</th><th class="l">CONSTRUCTOR</th><th></th><th class="l">SEED</th><th class="l">CONSTRUCTOR</th></tr></thead><tbody>${P.map(([k, x, y]) => `<tr><td>${CC_KON[k]}</td><td>${x}</td><td class="l"><b>${esc(TN(B.S[x - 1]))}</b></td><td>v</td><td>${y}</td><td class="l">${B.S[y - 1] ? `<b>${esc(TN(B.S[y - 1]))}</b>` : 'BYE'}</td></tr>`).join('')}</tbody></table><div class="fd-pens"><h4>FORMAT</h4><div>Friday's winners and the Repechage winner, seeded by Thursday's team seeding. Each tie alternates Starters and Bonus Stints until 12 timed laps (the Gong); a tie level at the Gong goes to a one-lap Sudden Death Starter.</div></div>`); }
  return '';
}
function ccPaperFinal(doc, B) {
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '' }, C = B.cc;
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${B.final ? 'Final' : 'Provisional'} Constructor's Challenge Classification`)}
    <table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l">RESULT</th><th>PTS</th></tr></thead><tbody>${C.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td class="l">${esc(r.how)}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</tbody></table>
    <h4 class="fd-h4">SUNDAY KNOCKOUTS</h4><table class="fd-tab fd-time"><tbody>${C.ties.map(t => `<tr><td class="l">${esc(t.name)}</td><td class="l"><b>${esc(C.names[t.a] || t.a)}</b></td><td><b>${t.sc[t.a]}–${t.sc[t.b]}</b></td><td class="l"><b>${esc(C.names[t.b] || t.b)}</b></td><td class="l">${esc(C.names[t.w] || t.w)}</td></tr>`).join('')}</tbody></table>
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>P1–P2 the Grand Final winners (by Starters won in the Final, then the faster Final average), P3–P4 the runners-up, P5–P8 the semifinal losers (team semifinal score, then lap average), P9 onward the quarterfinal losers by best Starter lap, then the Repechage and Friday losers.</div></div>
    <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — Constructor's Challenge weekend.</div></div>`;
}
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || (WK && WK.docs), raw = doc && doc.body;
  if (!raw) return prev.apply(this, arguments);
  if (/^cc/.test(raw.kind || '')) return ccPaper(doc);
  const src = raw.ref && D ? (D.list.find(d => d.key === raw.ref) || {}).body : null;
  if (raw.kind === 'race' && (raw.cc || (src && src.cc))) return ccPaperFinal(doc, Object.assign({}, src || {}, raw, { cc: raw.cc || src.cc }));
  let out = prev.apply(this, arguments);
  if (raw.kind === 'quali' && (raw.ccSeed || (src && src.ccSeed))) out = out.replace(/Qualifying Session/g, "Constructor's Challenge Seeding Session").replace('POLE POSITION LAP', 'FASTEST SEEDING LAP');
  return out;
}; })(docPaper);

// ===================== The calendar archive =====================
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    const s = G0.results[G0.results.length - 1], W = wk && wk.cc;
    if (s && W && W.cls) {
      s.cc = JSON.parse(JSON.stringify({ teams: W.teams, bench: W.bench || [], bye: W.bye, order: W.order, k: W.order.length, ties: W.ties, rep: W.rep || null, repSkip: W.repSkip || 0, sun: W.sun || null, sunKeys: W.sunKeys || [], adv: W.adv || {}, cls: W.cls, comm: W.comm || [], fp2: 1, mode: {} }));
      s.cc.ent = Object.fromEntries(wk.entries.map(e => [e.d.id, e.t.id]));
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
dkArchive = (function (prev) { return function () {
  const k = DK2.arch && DK2.arch.k, r = k != null && G.results[k];
  if (!r || !r.cc) return prev.apply(this, arguments);
  const A0 = r.arch || {}, fps = (A0.fp || []).map((_, i) => ['fp' + i, 'FP' + (i + 1)]);
  const tabs = [...fps, ['ccseed', 'Team Seeding'], ['ccties', 'Friday & Saturday'], ['ccko', 'Knockouts'], ['race', 'Final Classification']];
  const want = DK2.arch.tab, tab = tabs.some(x => x[0] === want) ? want : 'race';
  DK2.arch.tab = tab.startsWith('fp') ? tab : 'race';
  let html; try { html = prev.apply(this, arguments); } finally { DK2.arch.tab = tab; }
  const tabsH = `<span class="dk-tabs2">${tabs.map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="dkarchtab" data-v="${v}">${l}</button>`).join('')}</span>`;
  html = html.replace(/<span class="dk-tabs2">[\s\S]*?<\/span><span class="sp"><\/span>/, tabsH + '<span class="sp"></span>');
  if (tab.startsWith('fp')) return html;
  const nav = (html.match(/<div class="dk-pagebar">[\s\S]*?<button class="dk-backbtn"[^>]*>Back<\/button><\/div>/) || [''])[0];
  const t = TRACK_BY_ID[r.track] || roundTrack(G, k);
  const head = `<div class="dk-reshead">${dkFlag(t.cc, 'lg')}<div><h1>🎓 Constructor's Challenge - ${esc(t.short)}</h1><div class="dk-mut">${esc(t.name)} | Round ${k + 1} of ${G.cal.length} | ${G.year} | ${tabs.find(x => x[0] === tab)[1]}</div></div></div>`;
  const S = r.cc, ents = Object.entries(S.ent || {}).map(([id, tid]) => ({ d: G.drivers[id], t: G.teams[tid] })).filter(e => e.d && e.t);
  const keep = WK, keepD = CC_ARCH; WK = { cc: S, entries: ents, track: t, round: k, stage: 'results', docs: null }; CC_ARCH = true;
  let body;
  try {
    const pts = new Map((r.rows || []).map(x => [x.id, x.pts]));
    const log = T => `<table class="dkfp cc-logt"><thead><tr><th class="l">Phase</th><th class="l">Laps</th><th class="l">Result</th><th class="ra">Score</th></tr></thead><tbody>${ccTieRows(T).map(x => `<tr><td class="l"><b>${esc(x.phase)}</b></td><td class="l small">${esc(x.detail)}</td><td class="l small">${esc(x.result)}</td><td class="ra"><b>${x.score}</b></td></tr>`).join('')}</tbody></table>`;
    const tieBlock = key => S.ties[key] ? `<div class="cc-arch">${ccTieCard(key)}${log(S.ties[key])}</div>` : '';
    if (tab === 'ccseed') body = ccSeedTable();
    else if (tab === 'ccties') body = `${S.order.filter(x => /^R1-/.test(x)).map(tieBlock).join('')}${S.ties.REP ? `<h3 class="grp-h">Saturday · Repechage</h3>${tieBlock('REP')}` : ''}`;
    else if (tab === 'ccko') body = `${ccBracket()}${(S.sunKeys || []).map(tieBlock).join('')}`;
    else body = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${S.cls.map((x, i) => { const e = ccEnt(x.id); if (!e) return ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>${(S.comm || []).length ? `<div class="wc-comm cc-comm"><div class="wc-ch">🎙 The weekend in commentary</div>${S.comm.map(x => `<div class="wc-cl"><small>${(WC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>` : ''}`;
  } finally { WK = keep; CC_ARCH = keepD; }
  return `<div class="dk dk-fp dk-res dk-arch" id="dk">${nav}${head}<div class="dk-fpbox wc-archbox">${body}</div></div>`;
}; })(dkArchive);
