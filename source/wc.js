// ===================== World Cup Grand Prix (weekend format, chosen in the Season Planner) =====================
// Thursday: FP1, a one-lap seeding session, then a snake draw into Groups A–D (A: 1, 8, 9, 16… B: 2, 7, 10, 15…).
// Friday: FP2 and Group Heat 1. Saturday: Group Heats 2 and 3. Every heat is 8–10 laps inside the group; mini-points go
// n+1, n−1, n−2… 1 for an n-car group (5-3-2-1 for four cars), 0 for a retirement. A mechanical retirement in Heat 1 or 2
// costs nothing more — unless the Lottery Draw rolled that constructor a 1 (Design Flaw): then the car is out of the
// remaining heats. The top two of each group go to Sunday's knockouts, 10-lap one-on-one duels:
// QF1 A1–B2 · QF2 C1–D2 · QF3 B1–A2 · QF4 D1–C2 · SF1 QF1–QF2 · SF2 QF3–QF4 · Bronze duel (P3/P4) · Grand Final (P1/P2).
// Before the Grand Final the two finalists roll a fresh Lottery Draw form die (when the mod is on).
// Classification: Final, Bronze, then the quarterfinal losers by how close they finished to their winner (P5–P8),
// then everyone out in the groups by group points, best heat time, seed.
const WC_G = ['A', 'B', 'C', 'D'];
const WC_KO = ['QF1', 'QF2', 'QF3', 'QF4', 'SF1', 'SF2', 'BR', 'F'];
const WC_KON = { QF1: 'Quarterfinal 1', QF2: 'Quarterfinal 2', QF3: 'Quarterfinal 3', QF4: 'Quarterfinal 4', SF1: 'Semifinal 1', SF2: 'Semifinal 2', BR: 'Bronze Duel', F: 'Grand Final' };
const WC_DAYN = { Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
let WC_QUIET = false;
const wcPossible = () => !!(G && G.timeline);
function isWC(G0, i) {
  if (!G0 || !G0.timeline) return false;
  if ((typeof dkAcad === 'function' && dkAcad(G0)) || (G0.regs && G0.regs.format === 'exempt')) return false;
  const r = G0.cr || {};
  return Array.isArray(r.wcR) && G0.sprPlanY === G0.year && r.wcR.includes(i + 1);
}
isH2GP = (function (prev) { return function (G0, i) { if (isWC(G0, i)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (isWC(G0, i)) return false; return prev.apply(this, arguments); }; })(isSprintRound);
const wcOn = () => !!(WK && WK.wc);
const wcQ = () => wcOn() && WK.stage === 'quali';
const wcEnt = id => WK.entries.find(e => e.d.id === id);
const wcHeatLaps = t => t.km < 4 ? 10 : t.km < 5.5 ? 9 : 8;
const wcDuelLaps = 10;
const wcPts = (n, pos) => pos < 1 ? 0 : pos === 1 ? n + 1 : Math.max(1, n - pos + 1);

// ---------- the season's rules are put back after the seeding session ----------
function wcRestore() {
  const r0 = G && G.wcR0; if (!r0 || !G.rules) return;
  if (r0.quali === undefined) delete G.rules.quali; else G.rules.quali = r0.quali;
  if (r0.qfmt === undefined) delete G.rules.qfmt; else G.rules.qfmt = r0.qfmt;
  delete G.wcR0;
}
startWeekend = (function (prev) {
  return function () {
    wcRestore();
    const r = prev.apply(this, arguments);
    if (WK && isWC(G, G.round)) {
      if (WK.entries.length < 8) { toast('Too few cars for a World Cup weekend — a standard weekend runs instead'); return r; }
      WK.wc = { k: 0, seq: [], res: {}, ko: {}, elim: {}, fdie: {}, fp2: false, cur: null, lapOff: 0, wet: null, plan0: null };
      WK.sessions = 1;
      WK.stages = [['fp', 'FP1'], ['quali', 'Seeding'], ['grid', 'Groups'], ['race', 'Knockouts'], ['results', 'Results']];
      // one flying lap each, on the plain single-session machinery
      G.wcR0 = { quali: G.rules ? G.rules.quali : undefined, qfmt: G.rules ? G.rules.qfmt : undefined };
      if (G.rules) { G.rules.quali = 'single'; G.rules.qfmt = 'wc'; }
      WK.docs = null;   // the paperwork starts again on the World Cup timetable (Thursday first)
      render();
    }
    return r;
  };
})(startWeekend);
render = (function (prev) { return function () { if (G && G.wcR0 && !wcQ() && !(wcOn() && WK.stage === 'fp')) wcRestore(); return prev.apply(this, arguments); }; })(render);

// ---------- Thursday: one-lap seeding ----------
qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key === 'Q' && wcQ()) { I.label = 'World Cup Seeding'; I.runs = 1; I.dur = WK.entries.length * 100 + 300; I.cut = 0; }
  return I;
}; })(qualiInfo);
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) { super(G0, wk, list, opts); if (wcQ()) this.wcSolo(G0); }
  wcSolo(G0) { // one car at a time, the championship leader last
    const rank = new Map(standingsDrivers(G0).map((d, i) => [d.id, i])), gap = 100;
    const order = this.cars.slice().sort((a, b) => (rank.has(b.d.id) ? rank.get(b.d.id) : 99) - (rank.has(a.d.id) ? rank.get(a.d.id) : 99));
    order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; c.qfOrder = i + 1; });
    this.dur = 20 + order.length * gap + this.base * 2.8;
    this.log = []; this.msg(`🏆 World Cup Seeding: one flying lap each, one car at a time — ${order[0].d.name} is first out. The order decides the group draw.`);
  }
}; })(QualiLive);
runQualiSession = (function (prev) { return function (G0, wk, list) {
  if (!wcQ()) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: WK.risks || {} }); let n = 0;
  while (!Q.done && n++ < 80000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
applyQualiStage = (function (prev) { return function (QS) {
  const r = prev.apply(this, arguments);
  if (wcQ() && QS === WK.Q && QS.stage > 3 && !WK.wc.groups) { wcRestore(); wcDraw(); }
  return r;
}; })(applyQualiStage);
// the snake draw and the weekend's running order
function wcDraw() {
  const W = WK.wc, ids = WK.grid.map(e => e.d.id);
  W.seed = {}; ids.forEach((id, i) => W.seed[id] = i + 1);
  W.groups = [[], [], [], []];
  ids.forEach((id, i) => { const r = Math.floor(i / 4), p = i % 4; W.groups[r % 2 ? 3 - p : p].push(id); });
  W.seq = [];
  [1, 2, 3].forEach(h => [0, 1, 2, 3].forEach(g => W.seq.push({ t: 'heat', g, h, day: h === 1 ? 'Fri' : 'Sat' })));
  WC_KO.forEach(key => W.seq.push({ t: 'ko', key, day: 'Sun' }));
  W.k = 0;
}

// ---------- group tables and knockout pairs ----------
function wcTable(g) {
  const W = WK.wc, rows = W.groups[g].map(id => ({ id, pts: 0, hp: [null, null, null], best: null, seed: W.seed[id] }));
  W.seq.forEach((it, k) => {
    if (it.t !== 'heat' || it.g !== g || !W.res[k]) return;
    W.res[k].rows.forEach(r => { const x = rows.find(y => y.id === r.id); if (!x) return; x.hp[it.h - 1] = r; x.pts += r.pts || 0; if (r.time != null && (x.best == null || r.time < x.best)) x.best = r.time; });
  });
  return rows.sort((a, b) => b.pts - a.pts || (a.best ?? 1e9) - (b.best ?? 1e9) || a.seed - b.seed);
}
const wcGroupsDone = () => { const W = WK.wc; return W.seq.every((it, k) => it.t !== 'heat' || W.res[k]); };
function wcPair(key) {
  const W = WK.wc, t = g => wcTable(g), w = k => W.ko[k] && W.ko[k].w, l = k => W.ko[k] && W.ko[k].l;
  const bySeed = (a, b) => [a, b].sort((x, y) => (W.seed[x] || 99) - (W.seed[y] || 99));
  if (key.startsWith('QF')) { if (!wcGroupsDone()) return [null, null]; const P = { QF1: [0, 1], QF2: [2, 3], QF3: [1, 0], QF4: [3, 2] }[key]; return [t(P[0])[0].id, t(P[1])[1].id]; }
  const src = { SF1: ['QF1', 'QF2', w], SF2: ['QF3', 'QF4', w], BR: ['SF1', 'SF2', l], F: ['SF1', 'SF2', w] }[key];
  const a = src[2](src[0]), b = src[2](src[1]);
  return a && b ? bySeed(a, b) : [a || null, b || null];
}
const wcTag = id => { const W = WK.wc; if (!W.groups) return ''; const g = W.groups.findIndex(x => x.includes(id)); if (g < 0) return ''; if (!wcGroupsDone()) return WC_G[g]; const i = wcTable(g).findIndex(r => r.id === id); return WC_G[g] + (i + 1); };
function wcRaceIds(it) {
  const W = WK.wc;
  if (it.t === 'heat') return W.groups[it.g].filter(id => !W.elim[id]).sort((a, b) => W.seed[a] - W.seed[b]);
  return wcPair(it.key).filter(Boolean);
}
const wcLabel = it => it.t === 'heat' ? `Group ${WC_G[it.g]} · Heat ${it.h}` : WC_KON[it.key];
const wcLapsOf = it => it.t === 'heat' ? (it.h === 3 ? 12 : wcHeatLaps(WK.track)) : wcDuelLaps;
// the Lottery Draw rolled this constructor a 1 (Design Flaw, not softened by the lifeline)
function wcFlaw(tid) {
  if (typeof lotOn !== 'function' || !lotOn(G) || G.lot.applied !== lotKey(G) || !G.lot.last || !G.lot.last.eff) return false;
  const e = G.lot.last.eff.t[tid]; return !!(e && e.r === 1 && e.how !== 'life');
}
const wcDice = () => typeof lotOn === 'function' && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;

// ---------- the Grand Final form die ----------
function wcFinalDie() {
  const W = WK.wc; if (!wcDice() || Object.keys(W.fdie).length) return;
  const [a, b] = wcPair('F'); if (!a || !b) return;
  G.lot.tmp = G.lot.tmp || { key: lotKey(G), d: {}, t: {} };
  [a, b].forEach(id => {
    const D = G.drivers[id]; if (!D) return;
    const old = G.lot.tmp.d[id]; if (old) { Object.entries(old).forEach(([k, v]) => D[k] = lotR2(D[k] - v)); delete G.lot.tmp.d[id]; }
    const r = lotD6(), cur = {}, want = {}; LOT_DK.forEach(k => cur[k] = D[k]);
    if (r === 1) LOT_DK.forEach(k => want[k] = -3); else if (r === 2) want[lotLo(cur, LOT_DK)] = -3; else if (r === 5) want[lotHi(cur, LOT_DK)] = 3; else if (r === 6) LOT_DK.forEach(k => want[k] = 3);
    const ch = lotChange(cur, LOT_DK, want);
    Object.entries(ch).forEach(([k, v]) => D[k] = lotR2(D[k] + v));
    if (Object.keys(ch).length) G.lot.tmp.d[id] = ch;
    W.fdie[id] = { r, ch, was: old || null };
  });
}

// ---------- each heat and duel is a short race on the real engine ----------
A.startrace = (function (prev) { return function (q) {
  if (!wcOn() || !WK.wc.groups || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const W = WK.wc, it = W.seq[W.k]; if (!it) return;
  const ids = wcRaceIds(it); if (ids.length < 1) { W.res[W.k] = { rows: [], laps: 0 }; W.k++; return render(); }
  const keep = WK.grid; W.cur = W.k;
  WK.grid = ids.map(wcEnt).filter(Boolean);
  WK.grid.forEach(e => { if (!(G.player && e.t.id === G.player)) e.startTyre = pick(['S', 'S', 'M']); });
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.wc || WK.wc.cur == null) return;
  const W = WK.wc, it = W.seq[W.cur];
  race.wc = it; race.laps = wcLapsOf(it);
  race.rules = Object.assign({}, race.rules, { twoCompound: false });
  if (W.wet != null) { // the weather carries on from the last session
    race.wet = race.wetTarget = W.wet;
    race.plan = (W.plan0 || []).filter(p => p.lap > W.lapOff).map(p => Object.assign({}, p, { lap: p.lap - W.lapOff }));
    race.cars.forEach(c => { if (race.wet > 0.6) c.tyre = 'W'; else if (race.wet > 0.22) c.tyre = 'I'; c.used = new Set([c.tyre]); });
  } else W.plan0 = race.plan.slice();
  race.log = [];
  race.msg(it.t === 'heat' ? `🏆 World Cup · ${WC_DAYN[it.day]} · Group ${WC_G[it.g]}, Heat ${it.h} of 3: ${race.laps} laps, ${race.cars.length} cars. Mini-points ${race.cars.length ? Array.from({ length: W.groups[it.g].length }, (_, i) => wcPts(W.groups[it.g].length, i + 1)).join('-') : ''}. ${it.h < 3 ? 'Pit stops banned except emergency repairs and weather changes.' : 'The 12-lap decider: no mandatory stop, but the Tyre Cliff hits anyone who has not pitted — tyre management 70–84 from lap 10 (−22 Pace), 55–69 from lap 8 (−45), under 55 from lap 7 (−60); 85+ survives.'}`
    : `🏆 World Cup · ${WC_KON[it.key]}: ${race.cars.map(c => `${c.d.name} (${wcTag(c.d.id)})`).join(' v ')} — ${race.laps} laps, one on one, one mandatory pit stop. The pit crew rolls a die at every stop.`, true);
});
const _wc_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  if (this.wc && c) c.wcMech = !/accident|collision|crash|spun|spin|contact/i.test(String(why || ''));
  return _wc_retire.apply(this, arguments);
};
const _wc_onLap = Race.prototype.onLap;
Race.prototype.onLap = function (c) { // heats and duels: every car runs the full distance
  if (!this.wc) return _wc_onLap.apply(this, arguments);
  const ch = this.chequered;
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _wc_onLap.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
// ---------- pit stop rules ----------
// Heats 1–2: stops banned except emergencies (damage, a puncture, the wrong tyres for the weather).
// Heat 3: free to stop; the Tyre Cliff costs drivers under 70 tyre management 3 Pace on laps 10–12 on tyres 9+ laps old.
// Knockout duels: one mandatory stop, and the pit crew rolls a die: 1 botched (+4 s), 2–5 clean, 6 lightning (−2 s).
const wcKOr = r => r.wc && r.wc.t === 'ko', wcBan = r => r.wc && r.wc.t === 'heat' && r.wc.h < 3;
function wcEmergency(race, c) {
  const ideal = race.idealTyre(), wetT = c.tyre === 'I' || c.tyre === 'W';
  return c.dmg >= 0.2 || c.spin > 0 || (ideal && c.tyre !== ideal) || (!ideal && wetT && race.wet < 0.18);
}
const _wc_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) {
  if (!this.wc) return _wc_aiPit.apply(this, arguments);
  const em = wcEmergency(this, c);
  if (wcKOr(this)) {
    if (c.stops > 0) return em ? _wc_aiPit.apply(this, arguments) : null;
    if (c.wcStopLap == null) c.wcStopLap = 3 + Math.floor(Math.random() * 5);
    const opp = this.cars.find(x => x !== c), cover = opp && opp.stops > 0 && c.laps >= 2;   // answer the undercut
    if (em || cover || c.laps >= c.wcStopLap || c.laps >= this.laps - 2) return this.idealTyre() || 'S';
    return null;
  }
  if (this.wc.h === 3 && c.stops === 0 && !em) {   // Heat 3: stop for fresh tyres just before the cliff when it pays
    const k = wcCliff(c.d.tyre);
    if (k && c.laps === k.lap - 1) {
      if (c.wcGamble == null) {
        const o = this.order(), i = o.indexOf(c), b = o.slice(i + 1).find(x => !x.out), gapB = b ? (c.dist - b.dist) / (this.L / c.curLT) : 99;
        c.wcGamble = k.p >= 60 ? true : k.p >= 45 ? (gapB > 20 || Math.random() < 0.5) : false;
      }
      if (c.wcGamble) { this.msg(`🔧 ${c.d.code} dives in for fresh tyres before the cliff`, true); return this.idealTyre() || 'S'; }
    }
    return null;
  }
  return em ? _wc_aiPit.apply(this, arguments) : null;
};
const _wc_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (wcBan(this) && !wcEmergency(this, c)) { c.pitReq = null; if (c.player || c.fav) this.msg(`🚫 ${c.d.code}: pit stops are banned in Heat ${this.wc.h} except for emergencies`, true); return; }
  const r = _wc_doPit.apply(this, arguments);
  if (wcKOr(this)) {
    const d = 1 + Math.floor(Math.random() * 6); c.wcPit = d;
    if (d === 1) { c.pitT += 4; this.msg(`🎲 ${c.d.code} pit crew rolls 1 — botched wheel nut! +4 s`, true); }
    else if (d === 6) { c.pitT = Math.max(1, c.pitT - 2); this.msg(`🎲 ${c.d.code} pit crew rolls 6 — lightning stop! −2 s`, true); }
    else this.msg(`🎲 ${c.d.code} pit crew rolls ${d} — clean stop`, c.player || c.fav);
  }
  return r;
};
// Heat 3 Tyre Cliff, for cars still on their starting tyres: [from lap, Pace penalty, seconds a lap on a 90-second lap]
function wcCliff(tm) { return tm >= 85 ? null : tm >= 70 ? { lap: 10, p: 22, s: 1.35, nm: 'Average' } : tm >= 55 ? { lap: 8, p: 45, s: 3.25, nm: 'Tyre Shredder' } : { lap: 7, p: 60, s: 4.2, nm: 'Severe Degradation' }; }
const _wc_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _wc_lapTime.apply(this, arguments);
  if (this.wc && this.wc.t === 'heat' && this.wc.h === 3 && c.stops === 0) {
    const k = wcCliff(c.d.tyre);
    if (k && lap + 1 >= k.lap) {   // lap n+1 is the one being driven
      lt += k.s * this.track.base / 90;
      if (!c.wcCliff) { c.wcCliff = 1; this.msg(`💥 Tyre Cliff: ${c.d.code}'s tyres delaminate from lap ${k.lap} (−${k.p} Pace, ${k.nm})`, true); }
    }
  }
  return lt;
};
// a player's car that is not on auto still has to make its knockout stop
hxChain('onLap', (race, c) => {
  if (!wcKOr(race) || c.auto || c.stops > 0 || c.pitReq || c.out || c.finished) return;
  if (c.laps >= race.laps - 2) { c.pitReq = race.idealTyre() || 'S'; race.msg(`📣 ${c.d.code} must make the mandatory stop — boxing next lap`, true); }
});
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.wc;
  if (!R || R.sprint || !R.wc || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const it = R.wc, k = W.cur, rows = R.order().map((c, i) => ({ id: c.d.id, pos: i + 1, laps: c.laps, time: c.finished ? c.finishT : null, out: c.out || null, mech: !!c.wcMech, best: c.best, stops: c.stops, pit: c.wcPit || null }));
  if (it.t === 'heat') {
    const n = W.groups[it.g].length; let p = 0;
    rows.forEach(r => { if (r.out) { r.pts = 0; if (r.mech && it.h < 3) { const e = wcEnt(r.id); if (e && wcFlaw(e.t.id)) { W.elim[r.id] = it.h; r.flaw = true; } } } else r.pts = wcPts(n, ++p); });
  } else {
    const a = rows[0], b = rows[1];
    W.ko[it.key] = { pit: Object.fromEntries(R.cars.map(c => [c.d.id, c.wcPit || null])), a: R.cars[0] && R.cars[0].d.id, b: R.cars[1] && R.cars[1].d.id, w: a && a.id, l: b && b.id, gap: a && b && a.time != null && b.time != null ? b.time - a.time : null, lout: b && b.out, llaps: b && b.laps };
  }
  W.res[k] = { rows, laps: R.laps, fl: R.fastest ? { id: R.fastest.c.d.id, t: R.fastest.t } : null };
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null; W.k++;
  if (W.seq[W.k] && W.seq[W.k].key === 'F') wcFinalDie();
  if (W.k < W.seq.length) {
    WK.stage = 'wbreak'; RACE = null;
    autosave(); raceBanner = ''; PAUSED = false; LIGHTS = null; TW.fl = null; TW.flKey = null; TW.greenUntil = 0; TW.prev = 'green';
    if (!WC_QUIET) { render(); window.scrollTo(0, 0); }
    return;
  }
  // the Grand Final is run: the World Cup classification becomes the Grand Prix result
  const cls = wcClassify(), laps = {}, best = {};
  W.seq.forEach((x, i) => (W.res[i] ? W.res[i].rows : []).forEach(r => { laps[r.id] = (laps[r.id] || 0) + r.laps; if (r.best != null && (best[r.id] == null || r.best < best[r.id])) best[r.id] = r.best; }));
  R.result = cls.map((x, i) => {
    const e = wcEnt(x.id), live = R.cars.find(c => c.d.id === x.id);
    return { pos: i + 1, c: live || { d: e.d, t: e.t, e }, id: x.id, team: e.t.id, out: null, laps: laps[x.id] || 0, time: null, grid: W.seed[x.id] || i + 1, best: best[x.id] ?? null, stops: 0, wcHow: x.how };
  });
  let fl = null; W.seq.forEach((x, i) => { const f = W.res[i] && W.res[i].fl; if (f && (!fl || f.t < fl.t)) fl = f; });
  if (fl) { const row = R.result.find(r => r.id === fl.id); if (row) R.fastest = { c: row.c, t: fl.t, lap: 0 }; }
  R.wcDone = true;
  W.cls = cls;
  return prev.apply(this, arguments);
}; })(finishRace);
function wcClassify() {
  const W = WK.wc, ko = W.ko, out = [], used = new Set();
  const add = (id, how) => { if (id && !used.has(id)) { used.add(id); out.push({ id, how }); } };
  add(ko.F && ko.F.w, 'Grand Final · won'); add(ko.F && ko.F.l, 'Grand Final · lost');
  add(ko.BR && ko.BR.w, 'Bronze Duel · won'); add(ko.BR && ko.BR.l, 'Bronze Duel · lost');
  ['QF1', 'QF2', 'QF3', 'QF4'].map(k => ko[k]).filter(Boolean).map(m => ({ id: m.l, gap: m.gap != null ? m.gap : 1e6 - (m.llaps || 0), m }))
    .sort((a, b) => a.gap - b.gap).forEach(x => add(x.id, `Quarterfinal · lost ${x.m.gap != null ? '+' + x.m.gap.toFixed(3) : x.m.lout ? '(DNF)' : ''}`));
  const rest = [];
  W.groups.forEach((g, gi) => wcTable(gi).forEach(r => { if (!used.has(r.id)) rest.push(Object.assign({ g: gi }, r)); }));
  rest.sort((a, b) => b.pts - a.pts || (a.best ?? 1e9) - (b.best ?? 1e9) || a.seed - b.seed).forEach(r => add(r.id, `Group ${WC_G[r.g]} · ${r.pts} pts${W.elim[r.id] ? ' · out (design flaw)' : ''}`));
  return out;
}

// ---------- practice on Friday, quick-sims, skipping ----------
function wcFP2() {
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  WK.fp.push(runPractice(G, WK, 2, progs)); WK.wc.fp2 = true;
}
function wcSimOne() {
  A.startrace(true); if (!RACE) return;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace();
}
A.wcfp2 = () => { wcFP2(); autosave(); render(); };
A.wcsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all', W = WK.wc;
  WC_QUIET = true;
  try {
    if (!W.fp2) wcFP2();
    const day0 = W.seq[W.k] && W.seq[W.k].day; let g = 0;
    do { wcSimOne(); } while (WK.wc && WK.stage === 'wbreak' && g++ < 40 && (v === 'all' || (v === 'day' && W.seq[W.k] && W.seq[W.k].day === day0)));
  } finally { WC_QUIET = false; }
  render(); window.scrollTo(0, 0);
};
A.skipgp = (function (prev) { return function () {
  if (wcOn() && WK.wc.groups && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.wcsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!wcOn()) return prev.apply(this, arguments);
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'quali') { if (WK.Q.stage <= 3) A.runq(true); else A.togrid(true); }
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);

// ---------- live header ----------
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE || !RACE.wc || !WK.wc) return r;
    const it = RACE.wc, lead = RACE.order().find(x => !x.out), lap = lead ? Math.min(RACE.laps, lead.laps + (lead.finished ? 0 : 1)) : 0;
    const h = `🏆 WORLD CUP · ${it.t === 'heat' ? `GROUP ${WC_G[it.g]} · HEAT ${it.h}/3` : WC_KON[it.key].toUpperCase() + ' · ' + RACE.cars.map(c => `${esc(c.d.code)} (${wcTag(c.d.id)})`).join(' v ')} · LAP ${lap}/${RACE.laps}`;
    const ds = document.getElementById('dksess'); if (ds && (ds._x !== h || ds._xsrc !== ds._h)) { ds.innerHTML = h; ds._x = h; ds._xsrc = ds._h; ds.title = ds.textContent; }
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- the hub between sessions ----------
function wcRowName(id, extra = '', short) {
  const e = wcEnt(id); if (!e) return '<span class="dk-mut">—</span>';
  return `<span class="wc-nm${isMine(e) ? ' me' : ''}" style="--tc:${e.t.color}" title="${esc(e.d.name)} · ${esc(e.t.name)}"><i></i>${esc(e.d.code)}${short ? '' : `<small>${esc(e.d.name)}</small>`}${extra}</span>`;
}
function wcGroupCard(g) {
  const W = WK.wc, rows = wcTable(g), done = wcGroupsDone(), n = W.groups[g].length;
  const cell = (r, h) => { const x = r.hp[h]; if (W.elim[r.id] && W.elim[r.id] < h + 1) return '<td class="wc-out">OUT</td>'; if (!x) return '<td class="dk-mut">·</td>'; return `<td class="${x.out ? 'wc-dnf' : ''}" title="${x.out ? esc(String(x.out)) : 'P' + x.pos}">${x.out ? 'DNF' : 'P' + x.pos}<b>${x.pts}</b></td>`; };
  return `<div class="wc-grp"><div class="wc-gh"><span class="wc-gl">${WC_G[g]}</span>Group ${WC_G[g]}<span class="dk-mut">${n} cars · ${Array.from({ length: n }, (_, i) => wcPts(n, i + 1)).join('-')}</span></div>
    <table class="dkfp wc-t"><thead><tr><th>#</th><th class="l">Driver</th><th>H1</th><th>H2</th><th>H3</th><th class="ra">Pts</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${i < 2 ? (done ? 'wc-q' : 'wc-qp') : ''}" data-prof="${r.id}"><td class="pos">${i + 1}</td><td class="l">${wcRowName(r.id, `<em>S${r.seed}</em>`, true)}</td>${cell(r, 0)}${cell(r, 1)}${cell(r, 2)}<td class="ra wc-pts">${r.pts}</td></tr>`).join('')}</tbody></table></div>`;
}
function wcKOBox(key) {
  const W = WK.wc, m = W.ko[key], [a, b] = m ? [m.a, m.b] : wcPair(key), live = W.seq[W.k] && W.seq[W.k].key === key;
  const line = (id, s) => { if (!id) return `<div class="wc-kl tbd"><span class="dk-mut">${key.startsWith('QF') ? { QF1: ['A1', 'B2'], QF2: ['C1', 'D2'], QF3: ['B1', 'A2'], QF4: ['D1', 'C2'] }[key][s] : { SF1: ['Winner QF1', 'Winner QF2'], SF2: ['Winner QF3', 'Winner QF4'], BR: ['Loser SF1', 'Loser SF2'], F: ['Winner SF1', 'Winner SF2'] }[key][s]}</span></div>`;
    const win = m && m.w === id, fd = W.fdie[id];
    return `<div class="wc-kl ${win ? 'w' : m ? 'l' : ''}">${wcRowName(id, ` <em>${wcTag(id)}</em>`)}${key === 'F' && fd ? `<span class="wc-die" title="${LOT_DRV[fd.r].name}">${typeof lotDie === 'function' ? lotDie(fd.r, LOT_DRV[fd.r].cls + ' sm') : fd.r}</span>` : ''}${m && m.pit && m.pit[id] ? `<span class="wc-pit" title="Pit crew roll">🔧${m.pit[id]}</span>` : ''}<span class="wc-r">${m ? (win ? 'WIN' : m.gap != null ? '+' + m.gap.toFixed(3) : m.lout ? 'DNF' : '') : ''}</span></div>`; };
  return `<div class="wc-ko ${live ? 'live' : ''} ${key === 'F' ? 'fin' : ''}"><div class="wc-kh">${WC_KON[key]}</div>${line(a, 0)}${line(b, 1)}</div>`;
}
function wcBracket() {
  return `<div class="wc-br"><div class="wc-bc"><div class="wc-bt">Quarterfinals</div>${['QF1', 'QF2', 'QF3', 'QF4'].map(wcKOBox).join('')}</div>
    <div class="wc-bc"><div class="wc-bt">Semifinals</div>${['SF1', 'SF2'].map(wcKOBox).join('')}</div>
    <div class="wc-bc"><div class="wc-bt">Finals</div>${wcKOBox('F')}${wcKOBox('BR')}</div></div>`;
}
function wcDiceNote() {
  if (!wcDice()) return '';
  const W = WK.wc, flaw = Object.keys(G.lot.last.eff.t).filter(wcFlaw).map(t => G.teams[t] ? esc(G.teams[t].name) : t);
  const fd = Object.entries(W.fdie).map(([id, x]) => `${esc(G.drivers[id] ? G.drivers[id].code : id)} ${typeof lotDie === 'function' ? lotDie(x.r, LOT_DRV[x.r].cls + ' sm') : x.r} <b>${LOT_DRV[x.r].name}</b>`).join(' · ');
  return `<div class="wc-dice">🎲 ${flaw.length ? `<b>Design Flaw:</b> ${flaw.join(', ')} — a mechanical DNF in Heat 1 or 2 puts that car out of the group stage.` : 'No constructor rolled a Design Flaw this weekend.'}${fd ? `<div style="margin-top:4px"><b>Grand Final form die:</b> ${fd}</div>` : ''}</div>`;
}
function wcHub() {
  const W = WK.wc, t = WK.track, it = W.seq[W.k], day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  const ids = it ? wcRaceIds(it) : [];
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(WK.grid[0] ? WK.grid[0].d.name : '')} tops the seeding and the snake draw has filled Groups A–D. <b>Friday</b> opens with FP2, then Group Heat 1.`;
    btn = `<button data-a="wcsim" data-v="all" title="Simulate every heat and duel">⏭ Sim the whole weekend</button><button class="pri" data-a="wcfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else {
    const last = W.k > 0 && W.seq[W.k - 1].day !== it.day;
    step = `${last ? `<b>${WC_DAYN[it.day]}</b> — ` : ''}Next: <b>${wcLabel(it)}</b> · ${wcLapsOf(it)} laps · ${it.t === 'heat' ? ids.length + ' cars' : ids.map(id => esc(wcEnt(id).d.code) + ' (' + wcTag(id) + ')').join(' v ')}${it.key === 'F' ? ' · the finalists have rolled a fresh form die' : ''}`;
    btn = `<button data-a="wcsim" data-v="one">Sim this ${it.t === 'heat' ? 'heat' : 'duel'}</button><button data-a="wcsim" data-v="day">Sim the rest of ${WC_DAYN[it.day]}</button><button data-a="wcsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="startrace" data-enter="1">Form up ${wcLabel(it)} →</button>`;
  }
  const fp2 = W.fp2 && WK.fp[WK.fp.length - 1];
  const side = !W.fp2 ? `<div class="wc-side"><h3 class="grp-h">Seeding (one lap)</h3>${WK.grid.map((e, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(e.d.id)} <em>${wcTag(e.d.id)}</em></div>`).join('')}</div>`
    : fp2 && W.k === 0 ? `<div class="wc-side"><h3 class="grp-h">FP2 (Friday)</h3>${fp2.slice(0, 12).map((r, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(r.e.d.id)} <span class="dk-mut">${r.t != null ? fmtTime(r.t) : ''}</span></div>`).join('')}</div>` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🏆 World Cup Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${WC_DAYN[day].toUpperCase()} · ${W.k}/${W.seq.length} SESSIONS RUN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${wcDiceNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${WC_DAYN[d]}<small>${{ Thu: 'FP1 · Seeding · Draw', Fri: 'FP2 · Heat 1', Sat: 'Heats 2 & 3', Sun: 'Knockouts' }[d]}</small></span>`).join('')}</div>
  <div class="wc-main"><div class="wc-groups">${[0, 1, 2, 3].map(wcGroupCard).join('')}</div>${side}</div>
  <h3 class="grp-h">Sunday knockouts</h3>${wcBracket()}
  <div class="dk-mut wc-rules">Heats 1–2 ${wcHeatLaps(t)} laps with pit stops banned except emergencies; Heat 3 is a 12-lap decider with the Tyre Cliff for cars that have not pitted (tyre management 85+ safe · 70–84 from lap 10, −22 Pace · 55–69 from lap 8, −45 · under 55 from lap 7, −60). Duels ${wcDuelLaps} laps with one mandatory stop and a pit crew die (1: +4 s, 6: −2 s). Top two of each group go through (points, then best heat time). Quarterfinal losers are ranked P5–P8 by how close they finished; the rest by group points.</div></div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'form up the next session'}.</span><span class="sp"></span>${btn}</div></div>`;
}
viewWeekend = (function (prev) { return function () {
  if (wcOn() && WK.wc.groups && (WK.stage === 'grid' || WK.stage === 'wbreak')) return wcHub();
  return prev.apply(this, arguments);
}; })(viewWeekend);

// ---------- the results screen ----------
deskRaceRes = (function (prev) { return function (sprint) {
  if (sprint || !wcOn() || !WK.wc.cls || !WK.applied) return prev.apply(this, arguments);
  const S = WK.applied.summary, last = G.round >= G.cal.length, pts = new Map(S.rows.map(r => [r.id, r.pts]));
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${WK.wc.cls.map((x, i) => {
    const e = wcEnt(x.id); return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra">${pts.get(e.d.id) || 0}</td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="dk dk-fp dk-res" id="dk"><div class="dk-fptitle">🏆 ${esc(WK.track.short)} Grand Prix — World Cup<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${S.fastest ? `FASTEST LAP ${esc(S.fastest.code)} ${fmtTime(S.fastest.t)} · ` : ''}CHAMPIONSHIP: ${standingsDrivers(G).slice(0, 3).map((d, i) => `${i + 1}. ${esc(d.code)} ${d.pts}`).join(' · ')}</span></div>
    <div class="dk-fpbox">${tbl}${wcDiceNote()}<h3 class="grp-h">Sunday knockouts</h3>${wcBracket()}<h3 class="grp-h">Group stage</h3><div class="wc-groups">${[0, 1, 2, 3].map(wcGroupCard).join('')}</div></div>
    <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER or Continue to ${last ? 'see the season review' : 'return to HQ'}.</span><span class="sp"></span><button class="pri" data-a="${last ? 'endseason' : 'tohq'}" data-enter="1">Continue</button></div></div>`;
}; })(deskRaceRes);

// ---------- HQ: switch rounds still to run ----------
function wcPicker(r) {
  const cal = sprCal('g'), on = new Set(Array.isArray(r.wcR) && G.sprPlanY === G.year ? r.wcR : []), done = G ? G.round : 0;
  return `<div class="spr-pick">${cal.map((x, i) => `<button type="button" class="spr-r wcr ${on.has(i + 1) ? 'on' : ''}" data-a="crwcr" data-v="${i + 1}" ${i < done ? 'disabled title="Already run"' : ''}><small>R${i + 1}</small>${esc(x.name)}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:4px">${on.size} World Cup weekend${on.size === 1 ? '' : 's'} chosen</div>`;
}
A.crwcr = el => {
  const r = crTarget('g'), n = +el.dataset.v, set = new Set(Array.isArray(r.wcR) && G.sprPlanY === G.year ? r.wcR : []);
  if (G.sprPlanY !== G.year) { r.sprintR = r.sprintR || G.cal.map((c, i) => isSprintRound(G, i) ? i + 1 : 0).filter(Boolean); G.sprPlanY = G.year; }
  set.has(n) ? set.delete(n) : set.add(n); r.wcR = [...set].sort((a, b) => a - b);
  if (set.has(n)) { if (Array.isArray(r.h2R)) r.h2R = r.h2R.filter(x => x !== n); if (Array.isArray(r.sprintR)) r.sprintR = r.sprintR.filter(x => x !== n); }
  if (G._fiaCr) G._fiaCr = null;
  const y = window.scrollY; render(); window.scrollTo(0, y);
};

// ===================== FIA documents for the World Cup weekend =====================
// Thursday FP1 + Seeding + Group Draw · Friday FP2 + Heat 1 + standings · Saturday Heats 2–3 + final group standings + the
// quarterfinal line-up · Sunday every duel (with the pit crew rolls), the Grand Final form die, the classification, points.
if (typeof DOC_ORDER !== 'undefined' && !DOC_ORDER.includes('wbreak')) DOC_ORDER.splice(DOC_ORDER.indexOf('race'), 0, 'wbreak');
docSched = (function (prev) { return function (wk) {
  if (wk && wk.wc) return { fp: [[-1, 750, 60], [0, 690, 60]], q: [-1, 960, 60], race: [2, 1080] };
  return prev.apply(this, arguments);
}; })(docSched);
// [day (−1 Thu, 0 Fri, 1 Sat, 2 Sun), start minute] for each heat and duel
function wcDocAt(it) {
  if (it.t === 'heat') return it.h === 1 ? [0, 840 + it.g * 35] : it.h === 2 ? [1, 720 + it.g * 35] : [1, 900 + it.g * 40];
  return [2, { QF1: 720, QF2: 755, QF3: 790, QF4: 825, SF1: 885, SF2: 920, BR: 980, F: 1040 }[it.key]];
}
const wcDocEnd = (it, laps) => wcDocAt(it)[1] + Math.round(laps * (WK.track.base || 90) / 60) + 4;
function wcStandBody(final) {
  const W = WK.wc;
  return { kind: 'wcgroups', final, groups: W.groups.map((g, gi) => ({ g: WC_G[gi], n: g.length, rows: wcTable(gi).map(r => ({ id: r.id, pts: r.pts, seed: r.seed, best: r.best, elim: W.elim[r.id] || 0, hp: r.hp.map(x => x ? [x.pos, x.pts || 0, x.out ? 1 : 0] : null) })) })) };
}
function wcDocsSessions() {
  const W = WK.wc; if (!W || !W.groups) return;
  const S = docState(), have = k => S.list.some(d => d.key === k);
  const heatsDone = h => W.seq.every((it, k) => it.t !== 'heat' || it.h !== h || W.res[k]);
  // Thursday: the draw
  if (!have('wcdraw')) {
    const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
    docAdd('wcdraw', 'World Cup Group Draw', 'Group Draw', -1, 960 + 60 + rint(40, 60), { kind: 'wcdraw', groups: W.groups.map((g, gi) => ({ g: WC_G[gi], rows: g.map(id => ({ id, seed: W.seed[id], t: qt.get(id) })) })) });
  }
  W.seq.forEach((it, k) => {
    const R = W.res[k]; if (!R) return;
    const key = it.t === 'heat' ? 'wch' + k : 'wck' + it.key, end = wcDocEnd(it, R.laps), day = wcDocAt(it)[0];
    if (!have(key)) {
      docAdd(key, `${it.t === 'heat' ? `Group ${WC_G[it.g]} Heat ${it.h}` : WC_KON[it.key]} Classification`, 'Timing Sheet', day, end + rint(3, 7),
        { kind: 'wcrace', label: it.t === 'heat' ? `Group ${WC_G[it.g]} - Heat ${it.h}` : WC_KON[it.key], ko: it.t === 'ko', heat: it.h || 0, n: it.t === 'heat' ? W.groups[it.g].length : 2, laps: R.laps, fl: R.fl,
          rows: R.rows.map(r => ({ id: r.id, pos: r.pos, laps: r.laps, time: r.time, out: r.out, best: r.best, pts: r.pts, stops: r.stops, pit: r.pit, flaw: r.flaw ? 1 : 0, tag: it.t === 'ko' ? wcTag(r.id) : '' })) });
      R.rows.filter(r => r.flaw).forEach(r => { const e = wcEnt(r.id);
        docAdd('wce' + r.id, 'Decision - Exclusion from the Group Stage (Design Flaw)', 'Decision', day, end + rint(15, 25), { kind: 'wcnote', title: 'Exclusion from the Group Stage', lines: [`Car ${e && e.d.num != null ? e.d.num : ''} - ${e ? e.d.name : r.id} (${e ? e.t.name : ''})`, `Retired with a mechanical failure in Heat ${it.h} (${r.out}). The constructor rolled a 1 (Design Flaw) in the pre-weekend Lottery Draw, so the car cannot be repaired for the remaining group heats.`, 'The driver keeps the points already scored and is classified on group points.'] }); });
    }
    if (it.t === 'heat' && it.h === 1 && it.g === 3 && heatsDone(1) && !have('wcs1')) docAdd('wcs1', 'Group Standings after Heat 1', 'Group Standings', 0, end + rint(25, 35), wcStandBody(false));
    if (it.t === 'heat' && it.h === 3 && it.g === 3 && heatsDone(3) && !have('wcs3')) {
      docAdd('wcs3', 'Final Group Stage Standings', 'Group Standings', 1, end + rint(25, 35), wcStandBody(true));
      docAdd('wcko', 'Sunday Knockouts - Quarterfinal Line-Up', 'Knockout Draw', 1, end + rint(40, 55), { kind: 'wcbracket', title: 'Quarterfinal Line-Up', pairs: ['QF1', 'QF2', 'QF3', 'QF4'].map(q => { const [a, b] = wcPair(q); return { key: q, name: WC_KON[q], a, b, ta: wcTag(a), tb: wcTag(b) }; }) });
    }
    if (it.key === 'BR' && Object.keys(W.fdie).length && !have('wcfd')) docAdd('wcfd', 'Grand Final - Form Die', 'Lottery Draw', 2, end + rint(8, 14), { kind: 'wcnote', title: 'Grand Final Form Die', lines: Object.entries(W.fdie).map(([id, x]) => { const e = wcEnt(id); return `${e ? e.d.name : id}: rolled ${x.r} - ${LOT_DRV[x.r].name} (${LOT_DRV[x.r].txt}). Replaces the weekend form roll for the Grand Final.`; }) });
  });
}
function wcDocFinal(s) {
  const S = docState(); if (S.list.some(d => d.key === 'rF') || !WK.wc.cls) return;
  const D = docRaceData(s), Sc = docSched(WK), end = wcDocEnd({ t: 'ko', key: 'F' }, wcDuelLaps), pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const wc = { rows: WK.wc.cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })), pairs: WC_KO.map(q => { const m = WK.wc.ko[q] || {}; return { key: q, name: WC_KON[q], a: m.a, b: m.b, w: m.w, gap: m.gap, ta: wcTag(m.a), tb: wcTag(m.b), pit: m.pit || {} }; }) };
  docAdd('rP', 'Provisional World Cup Classification', 'Timing Sheet', Sc.race[0], end + rint(4, 9), { kind: 'race', final: false, data: D, wc });
  docAdd('rF', 'Final World Cup Classification', 'Timing Sheet', Sc.race[0], end + rint(90, 120), { kind: 'race', final: true, ref: 'rP' });
  docAdd('champ', 'Championship Points', 'Championship Points', Sc.race[0], end + rint(95, 130), { kind: 'champ', upto: WK.round + 1 });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.wc || !WK.entries) return prev.apply(this, arguments);
  const S = docState();
  if (!S.wcDates) { const a = docDay(WK, -1), b = docDay(WK, 2); S.dates = (a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()).padStart(2, '0') : docDateStr(a).replace(/ \d{4}$/, '')) + ' - ' + docDateStr(b); S.wcDates = 1; S.wc = 1; }
  if (!S.list.some(d => d.key === 'entry')) docAdd('entry', 'Entry List', 'Entry List', -1, 630, { kind: 'entry' });   // Thursday, before FP1
  const oQ = docQuali, oG = docGrid, oR = docRace; let fin = null;
  docQuali = (sprint, final) => {
    const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
    const sc = docSched(WK).q, prov = docState().list.find(d => d.key === 'qP');
    const body = prov ? { kind: 'quali', final, ref: 'qP', wcSeed: 1 } : Object.assign({ kind: 'quali', final, wcSeed: 1 }, docQRows(QS, false));
    docAdd(final ? 'qF' : 'qP', `${final ? 'Final' : 'Provisional'} World Cup Seeding Classification`, 'Timing Sheet', sc[0], sc[1] + sc[2] + (final ? rint(30, 45) : rint(3, 9)), body);
  };
  docGrid = () => { };
  docRace = s => { fin = s; };
  try { prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
  wcDocsSessions();
  if (fin) wcDocFinal(fin);
  docTab();
}; })(docsSync);

// ---------- the papers ----------
function wcPaper(doc) {
  const D = DOCV.set || WK.docs, B = doc.body;
  const E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
  const foot = `<div class="fd-foot">Simulated in Chequered Decades — World Cup weekend.</div>`;
  const drv = x => `<td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>`;
  if (B.kind === 'wcdraw') {
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, 'World Cup Group Draw - Snake Seeding from the One-Lap Session')}
      ${B.groups.map(g => `<h4 class="fd-h4">GROUP ${g.g}</h4><table class="fd-tab fd-time"><thead><tr><th>SEED</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEEDING LAP</th></tr></thead><tbody>
      ${g.rows.map(r => `<tr><td>${r.seed}</td>${drv(E(r.id))}<td>${docLap(r.t) || 'NO TIME'}</td></tr>`).join('')}</tbody></table>`).join('')}
      <div class="fd-pens"><h4>DRAW</h4><div>Group A: seeds 1, 8, 9, 16, 17… · Group B: 2, 7, 10, 15, 18… · Group C: 3, 6, 11, 14, 19… · Group D: 4, 5, 12, 13, 20…</div></div>${docSigs()}${foot}</div>`;
  }
  if (B.kind === 'wcrace') {
    const fin = B.rows.filter(r => !r.out && r.time != null), lead = fin[0];
    const tr = r => { const x = E(r.id), gap = r.out ? (r.flaw ? 'DNF - DESIGN FLAW' : 'DNF') : r === lead ? docHMSms(r.time) : r.time != null && lead ? (r.laps < lead.laps ? `+${lead.laps - r.laps} LAP${lead.laps - r.laps > 1 ? 'S' : ''}` : '+' + (r.time - lead.time).toFixed(3)) : '';
      return `<tr><td>${r.out ? 'NC' : r.pos}</td>${drv(x)}${B.ko ? `<td>${esc(r.tag || '')}</td>` : ''}<td>${r.laps}</td><td>${gap}</td><td>${docLap(r.best)}</td><td>${r.stops || 0}${B.ko && r.pit ? ` (crew ${r.pit}${r.pit === 1 ? ': +4 s' : r.pit === 6 ? ': −2 s' : ''})` : ''}</td><td><b>${B.ko ? (r.pos === 1 && !r.out ? 'WIN' : '') : r.pts || 0}</b></td></tr>`; };
    const fl = B.fl ? E(B.fl.id) : null;
    const rule = B.ko ? 'One mandatory pit stop; pit crew die at every stop: 1 = +4 s, 2–5 clean, 6 = −2 s.' : B.heat === 3 ? 'Twelve-lap decider. No mandatory stop. Tyre Cliff for cars that have not pitted: tyre management 70–84 from lap 10, 55–69 from lap 8, under 55 from lap 7.' : 'Pit stops banned except for emergency repairs and weather changes.';
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `World Cup ${B.label} Classification - ${B.laps} Laps - ${(B.laps * D.km).toFixed(3)} km`)}
      <table class="fd-tab fd-time fd-rt"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th>${B.ko ? '<th>SEED</th>' : ''}<th>LAPS</th><th>TIME / GAP</th><th>FASTEST</th><th>STOPS</th><th>${B.ko ? 'RESULT' : 'PTS'}</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table>
      ${fl ? `<h4 class="fd-h4">FASTEST LAP</h4><div class="fd-fl"><b>${fl.no}</b> <b>${esc(docName(fl.name))}</b> ${docFlag(fl.nat)} ${esc(fl.team)}<span>${docLap(B.fl.t)}</span><span>${docKmh(D.km, B.fl.t)} KM/H</span></div>` : ''}
      <div class="fd-pens"><h4>RULES</h4><div>${rule}${B.ko ? '' : ` Mini-points ${Array.from({ length: B.n }, (_, i) => wcPts(B.n, i + 1)).join('-')}; 0 for a retirement.`}</div></div>
      <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  }
  if (B.kind === 'wcgroups') {
    const cell = h => h ? `${h[2] ? 'DNF' : 'P' + h[0]} · ${h[1]}` : '';
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.final ? 'Final Group Stage Standings - Top Two Qualify for the Quarterfinals' : 'Group Standings after Heat 1')}
      ${B.groups.map(g => `<h4 class="fd-h4">GROUP ${g.g}</h4><table class="fd-tab fd-time"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEED</th><th>HEAT 1</th><th>HEAT 2</th><th>HEAT 3</th><th>BEST HEAT</th><th>PTS</th></tr></thead><tbody>
      ${g.rows.map((r, i) => `<tr class="${B.final && i === 1 ? 'fd-cut' : ''}"><td>${i + 1}</td>${drv(E(r.id))}<td>${r.seed}</td>${r.hp.map(cell).map(c => `<td>${c}</td>`).join('')}<td>${docHMSms(r.best)}</td><td><b>${r.pts}</b>${r.elim ? ' *' : ''}</td></tr>`).join('')}</tbody></table>`).join('')}
      <div class="fd-pens"><h4>NOTES</h4><div>Ties are split by the best single heat time, then the seed.${B.groups.some(g => g.rows.some(r => r.elim)) ? ' * Out of the remaining group heats after a mechanical failure (Design Flaw).' : ''}</div></div>${B.final ? docSigs() : ''}${foot}</div>`;
  }
  if (B.kind === 'wcbracket') {
    return docCover(doc, D) + `<div class="fd-page">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time"><thead><tr><th class="l">DUEL</th><th class="l">DRIVER</th><th></th><th class="l">DRIVER</th></tr></thead><tbody>
      ${B.pairs.map(p => `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(docName(E(p.a).name))} (${esc(p.ta)})</td><td>v</td><td class="l">${esc(docName(E(p.b).name))} (${esc(p.tb)})</td></tr>`).join('')}</tbody></table>
      <div class="fd-pens"><h4>FORMAT</h4><div>Ten-lap one-on-one duels with one mandatory pit stop. Semifinals: QF1 v QF2, QF3 v QF4. The semifinal losers race the Bronze Duel for P3; the winners the Grand Final.</div></div>${docSigs()}${foot}</div>`;
  }
  if (B.kind === 'wcnote') {
    return `<div class="fd-page">${docBrand()}${docHeadTable(doc, D)}<table class="fd-tt"><tr><td><b>Title</b></td><td>${esc(B.title)}</td></tr></table><div class="fd-note">${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>${docSigs()}</div>`;
  }
  return '';
}
function wcPaperFinal(doc, B) {
  const D = DOCV.set || WK.docs, W = B.wc;
  const E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
  const foot = `<div class="fd-foot">Simulated in Chequered Decades — World Cup weekend.</div>`;
  const fl = B.data && B.data.fl ? E(B.data.fl.id) : null;
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `World Cup ${B.final ? 'Final' : 'Provisional'} Classification`)}
    <table class="fd-tab fd-time fd-rt"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l">RESULT</th><th>PTS</th></tr></thead><tbody>
    ${W.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td class="l">${esc(r.how)}</td><td><b>${r.pts || ''}</b></td></tr>`; }).join('')}</tbody></table>
    <h4 class="fd-h4">SUNDAY KNOCKOUTS</h4><table class="fd-tab fd-time"><thead><tr><th class="l">DUEL</th><th class="l">WINNER</th><th class="l">BEATEN</th><th>MARGIN</th><th>PIT CREW</th></tr></thead><tbody>
    ${W.pairs.filter(p => p.w).map(p => { const l = p.w === p.a ? p.b : p.a; return `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(docName(E(p.w).name))} (${esc(p.w === p.a ? p.ta : p.tb)})</td><td class="l">${esc(docName(E(l).name))} (${esc(p.w === p.a ? p.tb : p.ta)})</td><td>${p.gap != null ? '+' + p.gap.toFixed(3) : 'DNF'}</td><td>${[p.w, l].map(id => p.pit && p.pit[id] ? p.pit[id] : '–').join(' / ')}</td></tr>`; }).join('')}</tbody></table>
    ${fl ? `<h4 class="fd-h4">FASTEST LAP OF THE WEEKEND</h4><div class="fd-fl"><b>${fl.no}</b> <b>${esc(docName(fl.name))}</b> ${docFlag(fl.nat)} ${esc(fl.team)}<span>${docLap(B.data.fl.t)}</span></div>` : ''}
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>P1–P2 Grand Final · P3–P4 Bronze Duel · P5–P8 quarterfinal losers by losing margin · P9 onward by group points, then best heat time.</div></div>
    <div class="fd-sigs fd-sigs2"><b>${B.final ? 'The Stewards' : 'Clerk of the Course'}</b></div>${foot}</div>`;
}
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || (WK && WK.docs), raw = doc && doc.body;
  if (!raw) return prev.apply(this, arguments);
  if (/^wc/.test(raw.kind || '')) return wcPaper(doc);
  const src = raw.ref && D ? (D.list.find(d => d.key === raw.ref) || {}).body : null;
  if (raw.kind === 'race' && (raw.wc || (src && src.wc))) return wcPaperFinal(doc, Object.assign({}, src || {}, raw, { wc: raw.wc || src.wc, data: raw.data || (src && src.data) }));
  let out = prev.apply(this, arguments);
  if (raw.kind === 'quali' && (raw.wcSeed || (src && src.wcSeed))) out = out.replace(/Qualifying Session/g, 'World Cup Seeding Session').replace('POLE POSITION LAP', 'TOP SEED');
  return out;
}; })(docPaper);

// ---------- repair: World Cup rounds scored before the FIA 90% rule was told to leave them alone ----------
function wcRepair(G0) {
  if (!G0 || !G0.results || G0._wcFixed === G0.results.length) return;
  G0._wcFixed = G0.results.length;
  const PT = (G0.rules && G0.rules.points) || POINTS; let n = 0;
  G0.results.forEach(s => {
    if (!s || s.wcFix || s.year !== G0.year || !isWC(G0, (s.round || 0) - 1)) return;
    if (!s.rows.some(r => /under 90% distance/.test(String(r.out || '')))) return;
    s.wcFix = 1;
    s.rows.forEach((r, i) => {
      if (!/under 90% distance/.test(String(r.out || ''))) return;
      const pts = i < PT.length ? PT[i] : 0, d = G0.drivers[r.id], T = G0.teams[r.team];
      r.out = null; r.pos = i + 1;
      if (pts) { r.pts = (r.pts || 0) + pts; if (d) d.pts += pts; if (T) T.pts += pts; }
      n++;
    });
  });
  if (n && typeof news === 'function') { news(G0, `🏆 World Cup classification corrected: ${n} drivers had been wrongly marked not classified by the 90% distance rule. Points restored.`); if (typeof autosave === 'function') autosave(); }
}
render = (function (prev) { return function () { try { if (G && G.timeline) wcRepair(G); } catch (e) { } return prev.apply(this, arguments); }; })(render);
