// ===================== World Cup Grand Prix (weekend format, chosen in the Season Planner) =====================
// Thursday: FP1, a one-lap seeding session, then a snake draw into Groups A–D (A: 1, 8, 9, 16… B: 2, 7, 10, 15…).
// Friday: FP2 and Group Heat 1. Saturday: Group Heats 2 and 3 and the Last Chance Qualifier. Sunday: the knockouts.
// Every session is decided by BEST AVERAGE LAP, like the Head To Head Grand Prix: one out lap, then timed laps with all
// the session's cars on track together (Heats 1–2: 7, Heat 3: 9, LCQ: 5, duels: 10). Pit stops are banned except
// emergencies. Mini-points go n+1, n−1, n−2… 1 for an n-car group, 0 for a retirement. A mechanical retirement in Heat 1
// or 2 puts the car out of the group stage only if the Lottery Draw rolled its constructor a 1 (Design Flaw).
// The top two of each group go to Sunday: QF1 A1–B2 · QF2 C1–D2 · QF3 B1–A2 · QF4 D1–C2 · SF1 QF1–QF2 · SF2 QF3–QF4 ·
// Bronze duel (P3/P4) · Grand Final (P1/P2). The four 3rd-place finishers run the LCQ: the winner steals the quarterfinal
// seed of the lowest-scoring runner-up, the rest are P9–P11. In every duel each driver takes one Joker Lap (+2.5 s) on
// the timed lap a d10 rolls before the duel. Before the Grand Final the finalists roll a fresh form die (mod on).
// Classification: Final, Bronze, quarterfinal losers by the margin of their average (P5–P8), LCQ, then group points.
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
// Every session is decided by best average lap: one out lap, then timed laps, all cars on track together.
const WC_TL = { h12: 7, h3: 9, lcq: 5, ko: 10 };   // timed laps
const wcHeatLaps = () => WC_TL.h12;
const wcDuelLaps = WC_TL.ko;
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
  W.seq.push({ t: 'lcq', day: 'Sat' });   // Saturday evening: the four 3rd-place finishers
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
  if (key.startsWith('QF')) {
    if (!wcGroupsDone()) return [null, null]; const P = { QF1: [0, 1], QF2: [2, 3], QF3: [1, 0], QF4: [3, 2] }[key], L = W.lcq;
    return [t(P[0])[0].id, t(P[1])[1].id].map(id => L && L.w && id === L.bump ? L.w : id);   // the LCQ winner takes the bumped seed
  }
  const src = { SF1: ['QF1', 'QF2', w], SF2: ['QF3', 'QF4', w], BR: ['SF1', 'SF2', l], F: ['SF1', 'SF2', w] }[key];
  const a = src[2](src[0]), b = src[2](src[1]);
  return a && b ? bySeed(a, b) : [a || null, b || null];
}
const wcTag = id => WK.wc.lcq && WK.wc.lcq.w === id ? 'LCQ' : wcGTag(id);
const wcGTag = id => { const W = WK.wc; if (!W.groups) return ''; const g = W.groups.findIndex(x => x.includes(id)); if (g < 0) return ''; if (!wcGroupsDone()) return WC_G[g]; const i = wcTable(g).findIndex(r => r.id === id); return WC_G[g] + (i + 1); };
// ---------- Saturday evening: the Last Chance Qualifier ----------
// The four 3rd-place finishers race 5 laps. The winner steals the quarterfinal seed of the lowest-scoring group runner-up;
// the other three are classified P9, P10 and P11 in their LCQ order.
const wcHasLcq = () => WK.wc.seq.some(x => x.t === 'lcq');
function wcLcqIds() {
  const W = WK.wc; if (!wcGroupsDone()) return [];
  return [0, 1, 2, 3].map(g => wcTable(g)[2]).filter(r => r && !W.elim[r.id]).map(r => r.id);
}
function wcBumpId() {   // the weakest runner-up: fewest points, then the slower best heat, then the lower seed
  if (!wcGroupsDone()) return null;
  const s = [0, 1, 2, 3].map(g => wcTable(g)[1]).filter(Boolean).sort((a, b) => a.pts - b.pts || (b.best ?? 1e9) - (a.best ?? 1e9) || b.seed - a.seed);
  return s[0] ? s[0].id : null;
}
const wcLcqPend = () => wcHasLcq() && !WK.wc.lcq;
function wcMig() {   // weekends drawn before the LCQ existed get it, if the knockouts have not started
  const W = WK && WK.wc; if (!W || !W.groups || wcHasLcq()) return;
  const i = W.seq.findIndex(x => x.t === 'ko'); if (i >= W.k) W.seq.splice(i, 0, { t: 'lcq', day: 'Sat' });
}
function wcRaceIds(it) {
  const W = WK.wc;
  if (it.t === 'lcq') return wcLcqIds().sort((a, b) => W.seed[a] - W.seed[b]);
  if (it.t === 'heat') return W.groups[it.g].filter(id => !W.elim[id]).sort((a, b) => W.seed[a] - W.seed[b]);
  return wcPair(it.key).filter(Boolean);
}
const WC_LCQ_LAPS = 5;   // timed laps
const wcLabel = it => it.t === 'heat' ? `Group ${WC_G[it.g]} · Heat ${it.h}` : it.t === 'lcq' ? 'Last Chance Qualifier' : WC_KON[it.key];
const wcTimedOf = it => it.t === 'heat' ? (it.h === 3 ? WC_TL.h3 : WC_TL.h12) : it.t === 'lcq' ? WC_TL.lcq : WC_TL.ko;
const wcLapsOf = it => wcTimedOf(it) + 1;   // race laps: the out lap plus the timed laps
// the Lottery Draw rolled this constructor a 1 (Design Flaw, not softened by the lifeline)
function wcFlaw(tid) {
  if (typeof lotOn !== 'function' || !lotOn(G) || G.lot.applied !== lotKey(G) || !G.lot.last || !G.lot.last.eff) return false;
  const e = G.lot.last.eff.t[tid]; return !!(e && e.r === 1 && e.how !== 'life');
}
const wcDice = () => typeof lotOn === 'function' && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;

// ---------- the pre-duel d10 roll: which timed lap is the Joker Lap ----------
const wcD10 = () => 1 + Math.floor(Math.random() * 10);
function wcRollKO(key) {
  const W = WK.wc; W.roll = W.roll || {};
  if (W.roll[key]) return W.roll[key];
  const ids = wcPair(key); if (!ids[0] || !ids[1]) return null;
  W.roll[key] = Object.fromEntries(ids.map(id => [id, { jk: wcD10() }]));
  return W.roll[key];
}
const wcD10Html = (n, t) => `<span class="wc-d10" title="${t}">${n}</span>`;
function wcRollTxt(key, id, short) {
  const r = WK.wc.roll && WK.wc.roll[key] && WK.wc.roll[key][id]; if (!r) return '';
  return short ? `<span class="wc-rl">🃏${wcD10Html(r.jk, 'Joker Lap roll (d10): timed lap ' + r.jk)}</span>` : `Joker on timed lap ${r.jk}`;
}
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
  wcMig(); const W = WK.wc, it = W.seq[W.k]; if (!it) return;
  const ids = wcRaceIds(it); if (ids.length < (it.t === 'lcq' ? 2 : 1)) { W.res[W.k] = { rows: [], laps: 0 }; if (it.t === 'lcq') W.lcq = { skip: 1 }; W.k++; WK.stage = 'wbreak'; return render(); }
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
  const tl = race.laps - 1, pts = it.t === 'heat' ? Array.from({ length: W.groups[it.g].length }, (_, i) => wcPts(W.groups[it.g].length, i + 1)).join('-') : '';
  race.msg(it.t === 'heat' ? `🏆 World Cup · ${WC_DAYN[it.day]} · Group ${WC_G[it.g]}, Heat ${it.h} of 3: ${race.cars.length} cars, 1 out lap + ${tl} timed laps — best average lap wins. Mini-points ${pts}. Pit stops banned except emergencies.${it.h === 3 ? ' Tyre Cliff: tyre management 70–84 from lap 10, 55–69 from lap 8, under 55 from lap 7 (the out lap is lap 1); 85+ survives.' : ''}`
    : it.t === 'lcq' ? `🏆 World Cup · Saturday evening · Last Chance Qualifier: ${race.cars.map(c => `${c.d.code} (${wcGTag(c.d.id)})`).join(', ')} — 1 out lap + ${tl} timed laps, best average wins. The winner steals a quarterfinal seed; the rest are classified P9–P${8 + race.cars.length}.`
    : `🏆 World Cup · ${WC_KON[it.key]}: ${race.cars.map(c => `${c.d.name} (${wcTag(c.d.id)})`).join(' v ')} — 1 out lap + ${tl} timed laps on track together, best average wins. One Joker Lap (+${WC_JOKER} s) each, on the timed lap the d10 rolled.`, true);
  if (it.t === 'ko') {   // the pre-duel d10 roll fixes the Joker Lap (a timed lap: race lap = roll + 1)
    const roll = wcRollKO(it.key) || {};
    race.cars.forEach(c => { const r = roll[c.d.id] || { jk: wcD10() }; c.wcJoker = null; c.wcJokPlan = Math.min(r.jk, tl) + 1; });
    race.msg(`🎲 Pre-duel d10 — ${race.cars.map(c => `${c.d.code}: Joker on timed lap ${c.wcJokPlan - 1}`).join(' · ')}`, true);
  }
});
const _wc_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  if (this.wc && c) c.wcMech = !/accident|collision|crash|spun|spin|contact/i.test(String(why || ''));
  return _wc_retire.apply(this, arguments);
};
const _wc_onLap = Race.prototype.onLap;
Race.prototype.onLap = function (c) { // every car runs all its timed laps
  if (!this.wc) return _wc_onLap.apply(this, arguments);
  const ch = this.chequered;
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _wc_onLap.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
// ---------- best average lap ----------
// Lap 1 is the out lap. Timed laps deleted for track limits do not count; more valid timed laps beats fewer (so a
// retirement loses to anyone who completes the run), then the lower average, then the best single timed lap.
function wcTimed(R, c) {
  const out = [];
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; out.push({ t: c.cross[i] - c.cross[i - 1], del: !!(c.p3del && c.p3del.has(i)), jk: c.wcJoker === i }); }
  return out;
}
function wcStat(R, c) {
  const L = wcTimed(R, c), v = L.filter(x => !x.del).map(x => x.t);
  return { n: R.laps - 1, done: L.length, valid: v.length, avg: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, best: v.length ? Math.min(...v) : null, laps: L };
}
const wcKey = s => [-s.valid, s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9];
function wcRank(R) {
  const S = new Map(R.cars.map(c => [c, wcStat(R, c)]));
  return R.cars.slice().sort((a, b) => { const x = wcKey(S.get(a)), y = wcKey(S.get(b)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return R.order().indexOf(a) - R.order().indexOf(b); }).map(c => ({ c, s: S.get(c) }));
}
// ---------- pit stops: banned in every session except emergencies ----------
const wcKOr = r => r.wc && r.wc.t === 'ko', wcBan = r => !!r.wc;
const WC_JOKER = 2.5;
function wcEmergency(race, c) {
  const ideal = race.idealTyre(), wetT = c.tyre === 'I' || c.tyre === 'W';
  return c.dmg >= 0.2 || c.spin > 0 || (ideal && c.tyre !== ideal) || (!ideal && wetT && race.wet < 0.18);
}
const _wc_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) {
  if (!this.wc) return _wc_aiPit.apply(this, arguments);
  return wcEmergency(this, c) ? _wc_aiPit.apply(this, arguments) : null;
};
const _wc_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (wcBan(this) && !wcEmergency(this, c)) { c.pitReq = null; if (c.player || c.fav) this.msg(`🚫 ${c.d.code}: pit stops are banned in the World Cup except for emergencies`, true); return; }
  return _wc_doPit.apply(this, arguments);
};
// Heat 3 Tyre Cliff, for cars still on their starting tyres: [from lap (the out lap is lap 1), Pace penalty, seconds a lap on a 90-second lap]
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
  if (wcKOr(this)) {
    if (c.wcJoker === lap + 1) lt += WC_JOKER;   // the Joker Lap: the slower alternative route
    if (wcDirty(this, c)) lt += 0.25;           // dirty air behind the other car
  }
  return lt;
};
// ---------- Sunday duels: the Joker Lap and dirty air ----------
// Each driver takes one Joker Lap (+2.5 s, counted in the average) on the timed lap a d10 rolled before the duel.
// Running within a second of the other car costs 0.25 s a lap in dirty air and brings the risk of a Consistency error
// (more when pushing) and, rarely, an overheating failure — so the car in front has the cleaner run at the average.
function wcDirty(race, c) {
  const o = race.cars.find(x => x !== c); if (!o || o.out || o.finished || c.out || o.pitT > 0) return false;
  const d = o.dist - c.dist; if (d <= 0 || d > race.L / 2) return false;
  return d / (race.L / (c.curLT || race.track.base)) < 1.0;
}
hxChain('onLap', (race, c, n) => {
  if (!race.wc || c.out) return;
  // timing: every timed lap of a duel is called out with the running average
  if (n >= 2) {
    const s = wcStat(race, c), x = s.laps[s.laps.length - 1];
    if (wcKOr(race) && x) race.msg(`⏱ ${c.d.code} timed lap ${n - 1}: ${x.del ? 'DELETED' : fmtTime(x.t)}${x.jk ? ' (Joker)' : ''}${s.avg != null ? ` · average ${fmtTime(s.avg)}` : ''}`, c.player || c.fav);
  }
  if (!wcKOr(race) || c.finished) return;
  if (!c.wcJoker) {
    const nx = n + 1;
    if (nx >= (c.wcJokPlan || 99)) { c.wcJoker = nx; race.msg(`🃏 ${c.d.code} takes the Joker Lap on timed lap ${nx - 1} (+${WC_JOKER} s)`, true); }
  }
  if (wcDirty(race, c)) {
    const p = 0.05 * Math.max(0.1, 1 - (c.d.cons || 75) / 110) * (c.mode === 'push' ? 1.6 : 1);
    if (Math.random() < p) { c.spin = rnd(1.5, 3); race.msg(`😬 ${c.d.code} locks up in the dirty air and runs wide`, true); }
    else if (Math.random() < 0.002 * (c.mode === 'push' ? 2 : 1)) race.retire(c, 'Overheating in dirty air');
  }
});
// the Pit Wall shows the driver's Joker Lap and their run
function wcJokBtn(c) {
  if (!RACE || !RACE.wc || c.out || c.finished) return '';
  const s = wcStat(RACE, c), av = s.avg != null ? `<span class="wc-jk done">⏱ avg ${fmtTime(s.avg)} · ${s.valid}/${s.n}</span>` : `<span class="wc-jk done">${c.laps < 1 ? '⏱ Out lap' : '⏱ Timing…'}</span>`;
  if (!wcKOr(RACE)) return av;
  const st = RACE.started, jDone = c.wcJoker && st && c.laps >= c.wcJoker, jNow = c.wcJoker && st && !jDone;
  return `<span class="dk-mut" title="Rolled on a d10 before the duel">🎲</span>${jDone ? `<span class="wc-jk done">🃏 Joker taken · T${c.wcJoker - 1}</span>` : `<span class="wc-jk ${jNow ? 'on' : ''}">🃏 Joker ${jNow ? 'lap now' : 'on'} · T${(c.wcJokPlan || 1) - 1}</span>`}${av}`;
}
dkWall = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.wc) return r;
  const b = RACE.cars.filter(c => c.player).map(c => { const x = wcJokBtn(c); return x ? `<div class="dk-cmd1 wc-jkr"><b style="--tc:${c.t.color}">${esc(c.d.code)}</b>${x}</div>` : ''; }).join('');
  return r + b;
}; })(dkWall);
if (typeof mgCards === 'function') mgCards = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.wc) return r;
  const b = RACE.cars.filter(c => c.player).map(c => { const x = wcJokBtn(c); return x ? `<div class="wc-jkr mg">${esc(c.d.code)} ${x}</div>` : ''; }).join('');
  return r + b;
}; })(mgCards);
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.wc;
  if (!R || R.sprint || !R.wc || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const it = R.wc, k = W.cur, rows = wcRank(R).map(({ c, s }, i) => ({ id: c.d.id, pos: i + 1, laps: c.laps, time: s.avg, avg: s.avg, valid: s.valid, n: s.n, tl: s.laps.map(x => x.del ? -x.t : x.t), out: c.out || null, mech: !!c.wcMech, best: s.best, stops: c.stops, jk: c.wcJoker ? c.wcJoker - 1 : null }));
  if (it.t === 'heat') {
    const n = W.groups[it.g].length; let p = 0;
    rows.forEach(r => { if (r.out) { r.pts = 0; if (r.mech && it.h < 3) { const e = wcEnt(r.id); if (e && wcFlaw(e.t.id)) { W.elim[r.id] = it.h; r.flaw = true; } } } else r.pts = wcPts(n, ++p); });
  } else if (it.t === 'lcq') {
    const bump = wcBumpId();
    W.lcq = { w: rows[0] && rows[0].id, order: rows.map(r => r.id), bump };
  } else {
    const a = rows[0], b = rows[1];
    W.ko[it.key] = { avg: Object.fromEntries(rows.map(r => [r.id, r.avg])), roll: (W.roll && W.roll[it.key]) || null, jk: Object.fromEntries(R.cars.map(c => [c.d.id, c.wcJoker ? c.wcJoker - 1 : null])), pit: {}, a: R.cars[0] && R.cars[0].d.id, b: R.cars[1] && R.cars[1].d.id, w: a && a.id, l: b && b.id, gap: a && b && a.avg != null && b.avg != null && a.valid === b.valid ? b.avg - a.avg : null, lout: b && b.out, llaps: b && b.valid };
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
    .sort((a, b) => a.gap - b.gap).forEach(x => add(x.id, `Quarterfinal · lost ${x.m.gap != null ? 'by ' + x.m.gap.toFixed(3) + ' s average' : x.m.lout ? '(DNF)' : '(fewer valid laps)'}`));
  const L = W.lcq;
  if (L && L.order) {
    L.order.slice(1).forEach((id, i) => add(id, `Last Chance Qualifier · ${['2nd', '3rd', '4th', '5th'][i] || (i + 2) + 'th'}`));
    if (L.bump) add(L.bump, `Group ${wcGTag(L.bump)} · seed taken by the LCQ winner`);
  }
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
  wcMig(); const v = el && el.dataset ? el.dataset.v : 'all', W = WK.wc;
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
    const h = `🏆 WORLD CUP · ${it.t === 'heat' ? `GROUP ${WC_G[it.g]} · HEAT ${it.h}/3` : it.t === 'lcq' ? 'LAST CHANCE QUALIFIER' : WC_KON[it.key].toUpperCase() + ' · ' + RACE.cars.map(c => `${esc(c.d.code)} (${wcTag(c.d.id)})`).join(' v ')} · LAP ${lap}/${RACE.laps}`;
    const ds = document.getElementById('dksess'); if (ds && (ds._x !== h || ds._xsrc !== ds._h)) { ds.innerHTML = h; ds._x = h; ds._xsrc = ds._h; ds.title = ds.textContent; }
    wcAvgBox();
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// live best-average standings over the track map
function wcAvgBox() {
  const host = document.querySelector('.dk-mapbox'); if (!host) return;
  let el = document.getElementById('wcavg');
  if (!el) { el = document.createElement('div'); el.id = 'wcavg'; el.className = 'wc-avg'; host.appendChild(el); }
  const rk = wcRank(RACE), lead = rk[0] && rk[0].s, it = RACE.wc, nT = RACE.laps - 1;
  const html = `<div class="wc-avh">BEST AVERAGE · ${nT} TIMED LAPS${it.t === 'heat' ? '' : it.t === 'lcq' ? ' · WINNER TO THE QF' : ''}</div>` + rk.map(({ c, s }, i) => {
    const gap = i === 0 || s.avg == null || lead.avg == null ? '' : s.valid < lead.valid ? `${lead.valid - s.valid}L` : '+' + (s.avg - lead.avg).toFixed(3);
    const st = c.out ? 'OUT' : c.laps < 1 ? 'OUT LAP' : c.finished ? '✓' : `T${Math.min(nT, Math.max(1, c.laps))}`;
    return `<div class="wc-avr${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${s.avg != null ? fmtTime(s.avg) : '—'}</em><small>${gap}</small><small class="st">${st}${c.wcJoker && c.laps >= c.wcJoker ? ' 🃏' : ''}</small></div>`;
  }).join('');
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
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
    ${rows.map((r, i) => `<tr class="${W.lcq && W.lcq.bump === r.id ? 'wc-bump' : W.lcq && W.lcq.w === r.id ? 'wc-q' : i < 2 ? (done ? 'wc-q' : 'wc-qp') : i === 2 && wcHasLcq() && !W.elim[r.id] ? 'wc-lc' : ''}" data-prof="${r.id}"><td class="pos">${i + 1}</td><td class="l">${wcRowName(r.id, `<em>S${r.seed}</em>`, true)}</td>${cell(r, 0)}${cell(r, 1)}${cell(r, 2)}<td class="ra wc-pts">${r.pts}</td></tr>`).join('')}</tbody></table></div>`;
}
function wcKOBox(key) {
  const W = WK.wc, m = W.ko[key], [a, b] = m ? [m.a, m.b] : wcPair(key), live = W.seq[W.k] && W.seq[W.k].key === key;
  const line = (id, s) => { if (!id) return `<div class="wc-kl tbd"><span class="dk-mut">${key.startsWith('QF') ? { QF1: ['A1', 'B2'], QF2: ['C1', 'D2'], QF3: ['B1', 'A2'], QF4: ['D1', 'C2'] }[key][s] : { SF1: ['Winner QF1', 'Winner QF2'], SF2: ['Winner QF3', 'Winner QF4'], BR: ['Loser SF1', 'Loser SF2'], F: ['Winner SF1', 'Winner SF2'] }[key][s]}</span></div>`;
    const win = m && m.w === id, fd = W.fdie[id];
    return `<div class="wc-kl ${win ? 'w' : m ? 'l' : ''}">${wcRowName(id, ` <em>${wcTag(id)}</em>`)}${key === 'F' && fd ? `<span class="wc-die" title="${LOT_DRV[fd.r].name}">${typeof lotDie === 'function' ? lotDie(fd.r, LOT_DRV[fd.r].cls + ' sm') : fd.r}</span>` : ''}${m && m.jk && m.jk[id] ? `<span class="wc-pit" title="Joker Lap: timed lap ${m.jk[id]}">🃏T${m.jk[id]}</span>` : ''}${!m ? wcRollTxt(key, id, true) : ''}${!m && key.startsWith('QF') && wcLcqPend() && id === wcBumpId() ? `<span class="wc-risk" title="Lowest-scoring runner-up: loses this seed if the Last Chance Qualifier is won">⚠ LCQ</span>` : ''}<span class="wc-r">${m ? (m.avg && m.avg[id] != null ? `<small class="dk-mut">${fmtTime(m.avg[id])}</small> ` : '') + (win ? 'WIN' : m.gap != null ? '+' + m.gap.toFixed(3) : m.lout ? 'DNF' : '') : ''}</span></div>`; };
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
function wcLcqBox() {
  const W = WK.wc; if (!wcHasLcq() || (W.lcq && W.lcq.skip)) return '';
  const done = !!W.lcq, ids = done ? W.lcq.order : wcLcqIds(), bump = done ? W.lcq.bump : wcBumpId();
  const k = W.seq.findIndex(x => x.t === 'lcq'), R = W.res[k], live = W.seq[W.k] && W.seq[W.k].t === 'lcq';
  const rows = ids.length ? ids.map((id, i) => { const r = R && R.rows.find(x => x.id === id);
    return `<div class="wc-kl ${done ? (i === 0 ? 'w' : 'l') : ''}">${wcRowName(id, ` <em>${wcGTag(id)}</em>`)}<span class="wc-r">${done ? (i === 0 ? '→ QF' : r && r.out ? 'DNF · P' + (9 + i - 1) : 'P' + (9 + i - 1)) : ''}</span></div>`; }).join('')
    : `<div class="wc-kl tbd"><span class="dk-mut">The four 3rd-place finishers (A3 · B3 · C3 · D3)</span></div>`;
  return `<h3 class="grp-h">Saturday evening · Last Chance Qualifier</h3><div class="wc-ko wc-lcq ${live ? 'live' : ''}"><div class="wc-kh">${WC_LCQ_LAPS} timed laps · best average · winner steals a quarterfinal seed · P9 2 pts · P10 1 pt · P11 0</div>${rows}
    ${bump ? `<div class="wc-lcqn">${done && W.lcq.w ? `🎟 ${esc(wcEnt(W.lcq.w).d.code)} takes the quarterfinal seed of <b>${esc(wcEnt(bump).d.code)}</b> (${wcGTag(bump)}), who is out of Sunday's knockouts.` : `⚠ At risk: <b>${esc(wcEnt(bump).d.code)}</b> (${wcGTag(bump)}), the lowest-scoring runner-up.`}</div>` : ''}</div>`;
}
function wcHub() {
  const W = WK.wc, t = WK.track, it = W.seq[W.k], day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  if (it && it.t === 'ko') wcRollKO(it.key);
  const ids = it ? wcRaceIds(it) : [];
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(WK.grid[0] ? WK.grid[0].d.name : '')} tops the seeding and the snake draw has filled Groups A–D. <b>Friday</b> opens with FP2, then Group Heat 1.`;
    btn = `<button data-a="wcsim" data-v="all" title="Simulate every heat and duel">⏭ Sim the whole weekend</button><button class="pri" data-a="wcfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else {
    const last = W.k > 0 && W.seq[W.k - 1].day !== it.day;
    step = `${last ? `<b>${WC_DAYN[it.day]}</b> — ` : ''}Next: <b>${wcLabel(it)}</b> · 1 out lap + ${wcTimedOf(it)} timed laps · ${it.t === 'heat' ? ids.length + ' cars' : it.t === 'lcq' ? ids.map(id => esc(wcEnt(id).d.code) + ' (' + wcGTag(id) + ')').join(', ') + ' — the winner steals ' + esc((wcEnt(wcBumpId()) || { d: { code: '?' } }).d.code) + '’s quarterfinal seed' : ids.map(id => esc(wcEnt(id).d.code) + ' (' + wcTag(id) + ')').join(' v ')}${it.t === 'ko' && WK.wc.roll && WK.wc.roll[it.key] ? ` · 🎲 d10: ${ids.map(id => `${esc(wcEnt(id).d.code)} ${wcRollTxt(it.key, id)}`).join(' · ')}` : ''}${it.key === 'F' ? ' · the finalists have rolled a fresh form die' : ''}`;
    btn = `<button data-a="wcsim" data-v="one">Sim this ${it.t === 'heat' ? 'heat' : it.t === 'lcq' ? 'LCQ' : 'duel'}</button><button data-a="wcsim" data-v="day">Sim the rest of ${WC_DAYN[it.day]}</button><button data-a="wcsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="startrace" data-enter="1">Form up ${wcLabel(it)} →</button>`;
  }
  const fp2 = W.fp2 && WK.fp[WK.fp.length - 1];
  const side = !W.fp2 ? `<div class="wc-side"><h3 class="grp-h">Seeding (one lap)</h3>${WK.grid.map((e, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(e.d.id)} <em>${wcTag(e.d.id)}</em></div>`).join('')}</div>`
    : fp2 && W.k === 0 ? `<div class="wc-side"><h3 class="grp-h">FP2 (Friday)</h3>${fp2.slice(0, 12).map((r, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(r.e.d.id)} <span class="dk-mut">${r.t != null ? fmtTime(r.t) : ''}</span></div>`).join('')}</div>` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🏆 World Cup Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${WC_DAYN[day].toUpperCase()} · ${W.k}/${W.seq.length} SESSIONS RUN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${wcDiceNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${WC_DAYN[d]}<small>${{ Thu: 'FP1 · Seeding · Draw', Fri: 'FP2 · Heat 1', Sat: 'Heats 2 & 3 · LCQ', Sun: 'Knockouts' }[d]}</small></span>`).join('')}</div>
  <div class="wc-main"><div class="wc-groups">${[0, 1, 2, 3].map(wcGroupCard).join('')}</div>${side}</div>
  ${wcLcqBox()}<h3 class="grp-h">Sunday knockouts</h3>${wcBracket()}
  <div class="dk-mut wc-rules">Every session is decided by <b>best average lap</b>: one out lap, then timed laps with every car on track together (more valid laps first, then the lower average, then the best lap; laps deleted for track limits do not count). Pit stops are banned except emergencies. Heats 1–2 ${WC_TL.h12} timed laps; Heat 3 ${WC_TL.h3} timed laps with the Tyre Cliff (tyre management 85+ safe · 70–84 from lap 10, −22 Pace · 55–69 from lap 8, −45 · under 55 from lap 7, −60; the out lap is lap 1). Top two of each group go through (points, then best heat average); the four 3rd-place finishers run a ${WC_LCQ_LAPS}-lap Last Chance Qualifier on Saturday evening — the winner steals the quarterfinal seed of the lowest-scoring runner-up, the others are P9–P11. Duels ${wcDuelLaps} timed laps, one on one, with one compulsory Joker Lap (+${WC_JOKER} s) on the timed lap a d10 rolls before the duel. Quarterfinal losers are ranked P5–P8 by how close their average was; the rest by group points.</div></div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'form up the next session'}.</span><span class="sp"></span>${btn}</div></div>`;
}
viewWeekend = (function (prev) { return function () {
  if (wcOn() && WK.wc.groups && (WK.stage === 'grid' || WK.stage === 'wbreak')) { wcMig(); return wcHub(); }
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
  if (it.t === 'lcq') return [1, 1110];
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
    if (it.t === 'lcq' && !R.rows.length) return;
    const key = it.t === 'heat' ? 'wch' + k : it.t === 'lcq' ? 'wclcq' : 'wck' + it.key, end = wcDocEnd(it, R.laps), day = wcDocAt(it)[0];
    if (!have(key)) {
      docAdd(key, `${it.t === 'heat' ? `Group ${WC_G[it.g]} Heat ${it.h}` : wcLabel(it)} Classification`, 'Timing Sheet', day, end + rint(3, 7),
        { kind: 'wcrace', label: it.t === 'heat' ? `Group ${WC_G[it.g]} - Heat ${it.h}` : wcLabel(it), ko: it.t === 'ko', lcq: it.t === 'lcq' ? 1 : 0, heat: it.h || 0, n: it.t === 'heat' ? W.groups[it.g].length : 2, laps: R.laps, fl: R.fl,
          tln: R.laps - 1, rows: R.rows.map(r => ({ id: r.id, pos: r.pos, laps: r.laps, time: r.time, avg: r.avg, valid: r.valid, n: r.n, tl: r.tl, out: r.out, best: r.best, pts: r.pts, stops: r.stops, pit: r.pit, flaw: r.flaw ? 1 : 0, jk: r.jk || null, roll: it.t === 'ko' && W.roll && W.roll[it.key] ? W.roll[it.key][r.id] || null : null, tag: it.t === 'ko' ? wcTag(r.id) : it.t === 'lcq' ? wcGTag(r.id) : '' })) });
      R.rows.filter(r => r.flaw).forEach(r => { const e = wcEnt(r.id);
        docAdd('wce' + r.id, 'Decision - Exclusion from the Group Stage (Design Flaw)', 'Decision', day, end + rint(15, 25), { kind: 'wcnote', title: 'Exclusion from the Group Stage', lines: [`Car ${e && e.d.num != null ? e.d.num : ''} - ${e ? e.d.name : r.id} (${e ? e.t.name : ''})`, `Retired with a mechanical failure in Heat ${it.h} (${r.out}). The constructor rolled a 1 (Design Flaw) in the pre-weekend Lottery Draw, so the car cannot be repaired for the remaining group heats.`, 'The driver keeps the points already scored and is classified on group points.'] }); });
    }
    if (it.t === 'heat' && it.h === 1 && it.g === 3 && heatsDone(1) && !have('wcs1')) docAdd('wcs1', 'Group Standings after Heat 1', 'Group Standings', 0, end + rint(25, 35), wcStandBody(false));
    if (it.t === 'heat' && it.h === 3 && it.g === 3 && heatsDone(3) && !have('wcs3')) docAdd('wcs3', 'Final Group Stage Standings', 'Group Standings', 1, end + rint(25, 35), wcStandBody(true));
    if (it.t === 'lcq' && W.lcq && W.lcq.w && W.lcq.bump && !have('wclcqd')) {
      const a = wcEnt(W.lcq.w), b = wcEnt(W.lcq.bump);
      docAdd('wclcqd', 'Decision - Quarterfinal Seed Reallocation (Last Chance Qualifier)', 'Decision', 1, end + rint(10, 18), { kind: 'wcnote', title: 'Quarterfinal Seed Reallocation', lines: [
        `Car ${a.d.num != null ? a.d.num : ''} - ${a.d.name} (${a.t.name}) won the Last Chance Qualifier.`,
        `Car ${b.d.num != null ? b.d.num : ''} - ${b.d.name} (${b.t.name}), Group ${wcGTag(W.lcq.bump)}, was the lowest-scoring group runner-up and loses the quarterfinal seed.`,
        `${a.d.name} takes that seed in Sunday's knockouts. The remaining LCQ finishers are classified P9 to P${8 + W.lcq.order.length - 1} in their LCQ order.`] });
    }
    if (((it.t === 'heat' && it.h === 3 && it.g === 3 && heatsDone(3) && !wcHasLcq()) || it.t === 'lcq') && !have('wcko')) {
      docAdd('wcko', 'Sunday Knockouts - Quarterfinal Line-Up', 'Knockout Draw', 1, end + rint(40, 55), { kind: 'wcbracket', title: 'Quarterfinal Line-Up', pairs: ['QF1', 'QF2', 'QF3', 'QF4'].map(q => { const [a, b] = wcPair(q); return { key: q, name: WC_KON[q], a, b, ta: wcTag(a), tb: wcTag(b) }; }) });
    }
    if (it.key === 'BR' && Object.keys(W.fdie).length && !have('wcfd')) docAdd('wcfd', 'Grand Final - Form Die', 'Lottery Draw', 2, end + rint(8, 14), { kind: 'wcnote', title: 'Grand Final Form Die', lines: Object.entries(W.fdie).map(([id, x]) => { const e = wcEnt(id); return `${e ? e.d.name : id}: rolled ${x.r} - ${LOT_DRV[x.r].name} (${LOT_DRV[x.r].txt}). Replaces the weekend form roll for the Grand Final.`; }) });
  });
}
function wcDocFinal(s) {
  const S = docState(); if (S.list.some(d => d.key === 'rF') || !WK.wc.cls) return;
  const D = docRaceData(s), Sc = docSched(WK), end = wcDocEnd({ t: 'ko', key: 'F' }, wcDuelLaps), pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const wc = { rows: WK.wc.cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })), pairs: WC_KO.map(q => { const m = WK.wc.ko[q] || {}; return { key: q, name: WC_KON[q], a: m.a, b: m.b, w: m.w, gap: m.gap, ta: wcTag(m.a), tb: wcTag(m.b), pit: m.pit || {}, jk: m.jk || {} }; }) };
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
    const nT = Math.max(B.tln || 0, ...B.rows.map(r => (r.tl || []).length)), lead = B.rows[0];
    const old = !B.rows.some(r => r.avg !== undefined);   // sheets from before the average-lap format
    const tr = r => { const x = E(r.id), tl = r.tl || [];
      const gap = r === lead ? '' : r.avg == null || !lead || lead.avg == null ? '' : (r.valid || 0) < (lead.valid || 0) ? `${lead.valid - r.valid} LAP${lead.valid - r.valid > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
      // the timed laps sit five to a line: a 7-, 9- or 10-lap run takes two lines, the other columns span both
      const lc = i => { const t = tl[i]; return i >= nT ? '<td></td>' : `<td class="fd-lap${t != null && t < 0 ? ' fd-del' : ''}">${t == null ? '' : `<small>${i + 1}</small>${docLap(Math.abs(t))}`}${r.jk === i + 1 ? '<sup>J</sup>' : ''}</td>`; };
      const sp = old || nT <= 5 ? '' : ' rowspan="2"', z = (k, cls) => `<td${sp}${cls ? ` class="${cls}"` : ''}>${k}</td>`;
      const head = `<td${sp}>${r.pos}</td>` + drv(x).replace(/<td/g, '<td' + sp) + (B.ko || B.lcq ? z(esc(r.tag || '')) : '');
      const tail = z(old ? r.laps : `${r.valid || 0}/${r.n || nT}`) + z(`<b>${r.out ? (r.flaw ? 'DNF - DESIGN FLAW' : 'DNF') : ''}${r.avg != null ? (r.out ? ' · ' : '') + docLap(r.avg) : ''}</b>`) + z(gap) + z(docLap(r.best)) + (B.ko ? z(r.roll ? r.roll.jk : '') : '') + z(`<b>${B.ko ? (r.pos === 1 ? 'WIN' : '') : B.lcq ? (r.pos === 1 ? 'TO QF' : 'P' + (7 + r.pos)) : r.pts || 0}</b>`);
      if (old) return `<tr>${head}${tail}</tr>`;
      if (nT <= 5) return `<tr class="fd-l1">${head}${Array.from({ length: 5 }, (_, i) => lc(i)).join('')}${tail}</tr>`;
      return `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr><tr class="fd-l2">${[5, 6, 7, 8, 9].map(lc).join('')}</tr>`; };
    const fl = B.fl ? E(B.fl.id) : null;
    const rule = 'Decided by best average lap: one out lap, then the timed laps with all cars on track together. More valid timed laps first, then the lower average, then the best timed lap. Laps deleted for track limits (struck through) do not count. Pit stops banned except for emergency repairs and weather changes.'
      + (B.ko ? ` One compulsory Joker Lap (+${WC_JOKER} s, marked J), taken on the timed lap rolled on a d10 before the duel.` : B.lcq ? ' Last Chance Qualifier for the four 3rd-place group finishers: the winner takes the quarterfinal seed of the lowest-scoring group runner-up; the others are classified P9 onward in this order.' : B.heat === 3 ? ' Tyre Cliff for cars that have not pitted: tyre management 70–84 from lap 10, 55–69 from lap 8, under 55 from lap 7 (the out lap is lap 1).' : '');
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `World Cup ${B.label} Classification - Best Average Lap - 1 Out Lap + ${nT} Timed Laps`)}
      <table class="fd-tab fd-time fd-rt fd-wcav"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th>${B.ko || B.lcq ? '<th>SEED</th>' : ''}${old ? '' : `<th colspan="5" class="fd-lapsh">TIMED LAPS${nT > 5 ? ` (1–5 · 6–${nT})` : ''}</th>`}<th>${old ? 'LAPS' : 'VALID'}</th><th>AVERAGE</th><th>GAP</th><th>BEST</th>${B.ko ? '<th>D10</th>' : ''}<th>${B.ko || B.lcq ? 'RESULT' : 'PTS'}</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table>
      ${fl ? `<h4 class="fd-h4">FASTEST LAP</h4><div class="fd-fl"><b>${fl.no}</b> <b>${esc(docName(fl.name))}</b> ${docFlag(fl.nat)} ${esc(fl.team)}<span>${docLap(B.fl.t)}</span><span>${docKmh(D.km, B.fl.t)} KM/H</span></div>` : ''}
      <div class="fd-pens"><h4>RULES</h4><div>${rule}${B.ko || B.lcq ? '' : ` Mini-points ${Array.from({ length: B.n }, (_, i) => wcPts(B.n, i + 1)).join('-')}; 0 for a retirement.`}</div></div>
      <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  }
  if (B.kind === 'wcgroups') {
    const cell = h => h ? `${h[2] ? 'DNF' : 'P' + h[0]} · ${h[1]}` : '';
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.final ? 'Final Group Stage Standings - Top Two Qualify for the Quarterfinals, Third Places to the Last Chance Qualifier' : 'Group Standings after Heat 1')}
      ${B.groups.map(g => `<h4 class="fd-h4">GROUP ${g.g}</h4><table class="fd-tab fd-time"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEED</th><th>HEAT 1</th><th>HEAT 2</th><th>HEAT 3</th><th>BEST HEAT</th><th>PTS</th></tr></thead><tbody>
      ${g.rows.map((r, i) => `<tr class="${B.final && i === 1 ? 'fd-cut' : ''}"><td>${i + 1}</td>${drv(E(r.id))}<td>${r.seed}</td>${r.hp.map(cell).map(c => `<td>${c}</td>`).join('')}<td>${docHMSms(r.best)}</td><td><b>${r.pts}</b>${r.elim ? ' *' : ''}</td></tr>`).join('')}</tbody></table>`).join('')}
      <div class="fd-pens"><h4>NOTES</h4><div>Ties are split by the best single heat time, then the seed.${B.groups.some(g => g.rows.some(r => r.elim)) ? ' * Out of the remaining group heats after a mechanical failure (Design Flaw).' : ''}</div></div>${B.final ? docSigs() : ''}${foot}</div>`;
  }
  if (B.kind === 'wcbracket') {
    return docCover(doc, D) + `<div class="fd-page">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time"><thead><tr><th class="l">DUEL</th><th class="l">DRIVER</th><th></th><th class="l">DRIVER</th></tr></thead><tbody>
      ${B.pairs.map(p => `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(docName(E(p.a).name))} (${esc(p.ta)})</td><td>v</td><td class="l">${esc(docName(E(p.b).name))} (${esc(p.tb)})</td></tr>`).join('')}</tbody></table>
      <div class="fd-pens"><h4>FORMAT</h4><div>One-on-one duels over one out lap and ten timed laps, decided by best average lap, with one compulsory Joker Lap on the timed lap rolled on a d10. Semifinals: QF1 v QF2, QF3 v QF4. The semifinal losers race the Bronze Duel for P3; the winners the Grand Final.</div></div>${docSigs()}${foot}</div>`;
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
    <h4 class="fd-h4">SUNDAY KNOCKOUTS</h4><table class="fd-tab fd-time"><thead><tr><th class="l">DUEL</th><th class="l">WINNER</th><th class="l">BEATEN</th><th>MARGIN (AVG)</th><th>JOKER</th></tr></thead><tbody>
    ${W.pairs.filter(p => p.w).map(p => { const l = p.w === p.a ? p.b : p.a; return `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(docName(E(p.w).name))} (${esc(p.w === p.a ? p.ta : p.tb)})</td><td class="l">${esc(docName(E(l).name))} (${esc(p.w === p.a ? p.tb : p.ta)})</td><td>${p.gap != null ? '+' + p.gap.toFixed(3) : 'DNF'}</td><td>${[p.w, l].map(id => p.jk && p.jk[id] ? 'T' + p.jk[id] : '–').join(' / ')}</td></tr>`; }).join('')}</tbody></table>
    ${fl ? `<h4 class="fd-h4">FASTEST LAP OF THE WEEKEND</h4><div class="fd-fl"><b>${fl.no}</b> <b>${esc(docName(fl.name))}</b> ${docFlag(fl.nat)} ${esc(fl.team)}<span>${docLap(B.data.fl.t)}</span></div>` : ''}
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>P1–P2 Grand Final · P3–P4 Bronze Duel · P5–P8 quarterfinal losers by the margin of their average · P9–P11 Last Chance Qualifier · then the runner-up who lost the seed · the rest by group points, then best heat time.</div></div>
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
