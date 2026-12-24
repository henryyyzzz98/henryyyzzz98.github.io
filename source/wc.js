// ===================== World Cup Grand Prix (weekend format, chosen in the Season Planner) =====================
// Thursday: FP1, a one-lap seeding session, then a live pot draw into Groups A–D (seeded pots of four, each drawn at random).
// Friday: FP2 and Group Heat 1. Saturday: Group Heats 2 and 3 and the Last Chance Qualifier. Sunday: the knockouts.
// Every session is decided by BEST AVERAGE LAP, like the Head To Head Grand Prix: one out lap, then timed laps with all
// the session's cars on track together (Heats 1–2: 7, Heat 3: 9, LCQ: 8, duels: 10). Pit stops are banned except
// emergencies. Mini-points go n+1, n−1, n−2… 1 for an n-car group, 0 for a retirement. A mechanical retirement in Heat 1
// or 2 puts the car out of the group stage only if the Lottery Draw rolled its constructor a 1 (Design Flaw).
// The top two of each group go to Sunday: QF1 A1–B2 · QF2 C1–D2 · QF3 B1–A2 · QF4 D1–C2 · SF1 QF1–QF2 · SF2 QF3–QF4 ·
// Bronze duel (P3/P4) · Grand Final (P1/P2). The four 3rd-place finishers run the LCQ: the winner takes the quarterfinal
// seed of the lowest-scoring runner-up (P8) only if their LCQ average beats P8's best heat average; otherwise P8 keeps it. In every duel each driver takes one Joker Lap (+2.5 s) on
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
const WC_TL = { h12: 7, h3: 9, lcq: 8, ko: 10, sd: 1 };   // timed laps (two-heat weekends: Heat 1 7, Heat 2 9)
const wcLastH = () => Math.max(1, ...WK.wc.seq.filter(x => x.t === 'heat').map(x => x.h));
const wcShuf = a => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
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
// the group draw and the weekend's running order
// Thursday night: four seeded pots (seeds 1–4, 5–8, 9–12…), each drawn at random into Groups A–D, ball by ball
function wcDraw() {
  const W = WK.wc, ids = WK.grid.map(e => e.d.id);
  W.seed = {}; ids.forEach((id, i) => W.seed[id] = i + 1);
  W.v2 = 1; W.groups = [[], [], [], []]; W.pots = []; W.drawLog = []; W.drawn = 0; W.comm = [];
  for (let p = 0; p * 4 < ids.length; p++) {
    const pot = ids.slice(p * 4, p * 4 + 4), gs = wcShuf([0, 1, 2, 3]).slice(0, pot.length);
    W.pots.push(pot);
    wcShuf(pot.slice()).forEach((id, i) => { W.groups[gs[i]].push(id); W.drawLog.push({ pot: p, id, g: gs[i] }); });
  }
  W.seq = [];
  [1, 2].forEach(h => [0, 1, 2, 3].forEach(g => W.seq.push({ t: 'heat', g, h, day: h === 1 ? 'Fri' : 'Sat' })));
  W.seq.push({ t: 'lcq', day: 'Sat' });    // Saturday evening: the four 3rd-place finishers
  W.seq.push({ t: 'pick', day: 'Sat' });   // Saturday night: the Winner's Choice ceremony
  WC_KO.forEach(key => W.seq.push({ t: 'ko', key, day: 'Sun' }));
  W.k = 0;
}
const wcDrawDone = () => { const W = WK.wc; return !W.v2 || W.drawn >= W.drawLog.length; };
function wcDrawAll() { const W = WK.wc; if (wcDrawDone()) return; W.drawn = W.drawLog.length; wcDrawComm(); }
const wcShown = id => { const W = WK.wc; return wcDrawDone() || W.drawLog.slice(0, W.drawn).some(x => x.id === id); };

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
  if (key.startsWith('QF') && W.v2) {   // Winner's Choice: #1 → QF1, #4 → QF2, #2 → QF3, #3 → QF4 (semis #1 v #4, #2 v #3)
    if (!wcGroupsDone()) return [null, null];
    const wid = (W.picks ? W.picks.order : wcWinners())[WC_QFI[key]];
    return [wid || null, (W.picks && wid && W.picks.ch[wid]) || null];
  }
  if (key.startsWith('QF')) {
    if (!wcGroupsDone()) return [null, null]; const P = { QF1: [0, 1], QF2: [2, 3], QF3: [1, 0], QF4: [3, 2] }[key], L = W.lcq;
    return [t(P[0])[0].id, t(P[1])[1].id].map(id => L && L.w && id === L.bump ? L.w : id);   // the LCQ winner takes the bumped seed
  }
  const src = { SF1: ['QF1', 'QF2', w], SF2: ['QF3', 'QF4', w], BR: ['SF1', 'SF2', l], F: ['SF1', 'SF2', w] }[key];
  const a = src[2](src[0]), b = src[2](src[1]);
  return a && b ? bySeed(a, b) : [a || null, b || null];
}
const wcTag = id => WK.wc.lcq && WK.wc.lcq.w === id ? 'LCQ' : wcGTag(id);
// ---------- Saturday night: the Winner's Choice ----------
const WC_QFI = { QF1: 0, QF3: 1, QF4: 2, QF2: 3 };
function wcWinners() { return [0, 1, 2, 3].map(g => wcTable(g)[0]).filter(Boolean).sort((a, b) => b.pts - a.pts || (a.best ?? 1e9) - (b.best ?? 1e9) || a.seed - b.seed).map(r => r.id); }
function wcPool() { const L = WK.wc.lcq; return [0, 1, 2, 3].map(g => wcTable(g)[1]).filter(Boolean).map(r => L && L.w && r.id === L.bump ? L.w : r.id); }
function wcBestOf(id) { const W = WK.wc; let b = null; W.seq.forEach((x, k) => { if ((x.t === 'heat' || x.t === 'lcq') && W.res[k]) { const r = W.res[k].rows.find(y => y.id === id); if (r && r.avg != null && !r.out && (b == null || r.avg < b)) b = r.avg; } }); return b; }
function wcPicksInit() { const W = WK.wc; if (!W.picks) W.picks = { order: wcWinners(), ch: {}, log: [] }; return W.picks; }
const wcAvail = () => { const P = wcPicksInit(), used = new Set(Object.values(P.ch)); return wcPool().filter(id => !used.has(id)); };
const wcPickNow = () => { const P = wcPicksInit(); return P.order.find(id => !P.ch[id]) || null; };
const wcPickMine = id => { const e = id && wcEnt(id); return !!(e && isMine(e)); };
const wcPickDone = () => { const W = WK.wc; return !!(W.picks && !wcPickNow()); };
function wcDoPick(wid, oid, how) {
  const P = wcPicksInit(); if (!wid || !oid || P.ch[wid]) return;
  P.ch[wid] = oid; P.log.push({ w: wid, o: oid, how, n: P.order.indexOf(wid) + 1 });
  wcPickComm(wid, oid, how);
  const left = P.order.filter(id => !P.ch[id]), av = wcAvail();
  if (left.length === 1 && av.length === 1) wcDoPick(left[0], av[0], 'last');   // the last group winner gets whoever is left
}
function wcAiPick(wid) {   // mostly dodge the fastest rival, sometimes call them out
  const av = wcAvail().sort((a, b) => (wcBestOf(a) ?? 1e9) - (wcBestOf(b) ?? 1e9)); if (!av.length) return;
  if (av.length > 1 && Math.random() < 0.25) wcDoPick(wid, av[0], 'callout'); else wcDoPick(wid, av[av.length - 1], 'dodge');
}
function wcPickRun() { let p, g = 0; while ((p = wcPickNow()) && g++ < 8) { if (wcPickMine(p)) return false; wcAiPick(p); } return true; }
function wcPickFinish() { const W = WK.wc, it = W.seq[W.k]; if (!it || it.t !== 'pick' || !wcPickDone()) return; W.res[W.k] = { rows: [], laps: 0 }; W.k++; WK.stage = 'wbreak'; }
A.wcpick = el => wcKeepScroll(() => wcPickAct(el));
function wcPickAct(el) {
  const W = WK.wc; wcPicksInit(); const p = wcPickNow(), id = el && el.dataset.d, v = el && el.dataset.v;
  if (p && id && wcPickMine(p) && wcAvail().includes(id)) wcDoPick(p, id, 'player');
  else if (v === 'all') wcPickRun();
  else if (p && !wcPickMine(p)) wcAiPick(p);
  wcPickFinish(); autosave(); render();
}
const wcGTag = id => { const W = WK.wc; if (!W.groups) return ''; const g = W.groups.findIndex(x => x.includes(id)); if (g < 0) return ''; if (!wcGroupsDone()) return WC_G[g]; const i = wcTable(g).findIndex(r => r.id === id); return WC_G[g] + (i + 1); };
// ---------- Saturday evening: the Last Chance Qualifier ----------
// The four 3rd-place finishers race 5 laps. The winner steals the quarterfinal seed of the lowest-scoring group runner-up;
// the other three are classified P9, P10 and P11 in their LCQ order. Fairer rule: the winner only takes the seed if their LCQ
// average (a full, valid run) beats the benchmark — P8's best heat average. Otherwise P8 keeps it and the LCQ is P9–P12.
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
function wcBench() {   // P8 — the lowest-scoring runner-up — and the average the LCQ winner must beat
  const id = wcBumpId(); if (!id) return null;
  const r = wcTable(WK.wc.groups.findIndex(g => g.includes(id))).find(x => x.id === id);
  return { id, avg: r ? r.best : null };
}
function wcMig() {   // weekends drawn before the LCQ existed get it, if the knockouts have not started
  const W = WK && WK.wc; if (!W || !W.groups || wcHasLcq()) return;
  const i = W.seq.findIndex(x => x.t === 'ko'); if (i >= W.k) W.seq.splice(i, 0, { t: 'lcq', day: 'Sat' });
}
function wcRaceIds(it) {
  const W = WK.wc;
  if (it.t === 'lcq') return wcLcqIds().sort((a, b) => W.seed[a] - W.seed[b]);
  if (it.t === 'heat') {
    const base = W.groups[it.g].filter(id => !W.elim[id]).sort((a, b) => W.seed[a] - W.seed[b]);
    if (W.v2 && it.h > 1) {   // Heat 2 starts on the reverse order of Heat 1
      const k1 = W.seq.findIndex(x => x.t === 'heat' && x.g === it.g && x.h === it.h - 1), R1 = W.res[k1];
      if (R1) { const o = R1.rows.map(r => r.id).reverse().filter(id => base.includes(id)); return o.concat(base.filter(id => !o.includes(id))); }
    }
    return base;
  }
  return wcPair(it.key).filter(Boolean);
}
const WC_LCQ_LAPS = WC_TL.lcq;   // timed laps
const wcLabel = it => it.t === 'heat' ? `Group ${WC_G[it.g]} · Heat ${it.h}` : it.t === 'lcq' ? 'Last Chance Qualifier' : it.t === 'pick' ? "Winner's Choice" : it.t === 'sd' ? `Sudden Death · ${WC_KON[it.key]}` : WC_KON[it.key];
const wcTimedOf = it => it.t === 'heat' ? (it.h === wcLastH() ? WC_TL.h3 : WC_TL.h12) : it.t === 'lcq' ? WC_TL.lcq : it.t === 'sd' ? WC_TL.sd : WC_TL.ko;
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
  wcMig(); wcDrawAll(); wcGKRevert(); const W = WK.wc, it = W.seq[W.k]; if (!it) return;
  if (it.t === 'pick') { wcPicksInit(); wcPickRun(); wcPickFinish(); if (!q) { autosave(); render(); } return; }
  const ids = wcRaceIds(it); if (ids.length < (it.t === 'lcq' ? 2 : 1)) { W.res[W.k] = { rows: [], laps: 0 }; if (it.t === 'lcq') W.lcq = { skip: 1 }; W.k++; WK.stage = 'wbreak'; return render(); }
  const keep = WK.grid; W.cur = W.k;
  if (it.t === 'ko' || it.t === 'sd') wcGKApply(ids);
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
  race.msg(it.t === 'heat' ? `🏆 World Cup · ${WC_DAYN[it.day]} · Group ${WC_G[it.g]}, Heat ${it.h} of ${wcLastH()}${W.v2 && it.h > 1 ? ' (reverse grid of Heat 1)' : ''}: ${race.cars.length} cars, 1 out lap + ${tl} timed laps — best average lap wins. Mini-points ${pts}. Pit stops banned except emergencies.${it.h === wcLastH() ? ' Tyre Cliff: tyre management 70–84 from lap 10, 55–69 from lap 8, under 55 from lap 7 (the out lap is lap 1); 85+ survives.' : ''}`
    : it.t === 'lcq' ? `🏆 World Cup · Saturday evening · Last Chance Qualifier: ${race.cars.map(c => `${c.d.code} (${wcGTag(c.d.id)})`).join(', ')} — 1 out lap + ${tl} timed laps, best average wins. ${(b => b && b.avg != null ? `The winner takes ${wcEnt(b.id).d.code}'s quarterfinal seed only by beating their best heat average of ${fmtTime(b.avg)}; otherwise ${wcEnt(b.id).d.code} keeps it.` : 'The winner takes the lowest runner-up’s quarterfinal seed.')(wcBench())} The others are classified from P9.`
    : `🏆 World Cup · ${WC_KON[it.key]}: ${race.cars.map(c => `${c.d.name} (${wcTag(c.d.id)})`).join(' v ')} — 1 out lap + ${tl} timed laps on track together, best average wins. One Joker Lap (+${WC_JOKER} s) each, on the timed lap the d10 rolled.`, true);
  if (it.t === 'sd') race.msg(`⚡ SUDDEN DEATH — ${race.cars.map(c => c.d.code).join(' v ')} were within a tenth on average. One out lap, one flying lap, winner takes all. No Joker Lap; the lock-up risk is doubled.`, true);
  if (it.t === 'heat' && it.h === 1 && W.v2) race.cars.forEach(c => { if (wcFlaw(c.t.id)) c.wcFlawLap = 2 + Math.floor(Math.random() * tl); });   // Design Flaw: a forced DNF in Heat 1
  race.cars.forEach(c => { if (W.gkb && W.gkb[c.d.id]) race.msg(`🗡 Giant-Killer momentum: ${c.d.code} +${W.gkb[c.d.id].b} Racecraft & Consistency`, true); });
  if (it.t === 'ko') {   // the pre-duel d10 roll fixes the Joker Lap (a timed lap: race lap = roll + 1)
    const roll = wcRollKO(it.key) || {};
    race.cars.forEach(c => { const r = roll[c.d.id] || { jk: wcD10() }; c.wcJoker = null; c.wcJokPlan = Math.min(r.jk, tl) + 1; });
    race.msg(`🎲 Pre-duel d10 — ${race.cars.map(c => `${c.d.code}: Joker on timed lap ${c.wcJokPlan - 1}`).join(' · ')}`, true);
  }
});
const _wc_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  if (this.wc && c) c.wcMech = !/accident|collision|crash|spun|spin|contact/i.test(String(why || ''));
  const r = _wc_retire.apply(this, arguments);
  if (this.wc && c && c.wcMech && !/design flaw/i.test(String(why || ''))) wcRF(this, c, /overheat/i.test(String(why)) ? 'Overheating' : 'Mechanical failure');
  return r;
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
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; out.push({ t: c.cross[i] - c.cross[i - 1], del: !!(c.p3del && c.p3del.has(i)), jk: c.wcJoker === i, neu: c.wcNeutral === i, str: c.wcStruck === i }); }
  return out;
}
function wcStat(R, c) {   // neutralised (red flag / VSC) and struck laps are excused: they neither count nor count against
  const L = wcTimed(R, c), ok = L.filter(x => !x.del && !x.neu && !x.str), v = ok.map(x => x.t), exc = L.filter(x => x.neu || x.str).length;
  return { n: R.laps - 1, done: L.length, valid: v.length, exc, cnt: v.length + exc, avg: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, best: v.length ? Math.min(...v) : null, laps: L };
}
const wcKey = s => [-(s.cnt != null ? s.cnt : s.valid), s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9];
function wcRank(R) {
  const S = new Map(R.cars.map(c => [c, wcStat(R, c)]));
  return R.cars.slice().sort((a, b) => { const x = wcKey(S.get(a)), y = wcKey(S.get(b)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return R.order().indexOf(a) - R.order().indexOf(b); }).map(c => ({ c, s: S.get(c) }));
}
// ---------- pit stops: banned in every session except emergencies ----------
const wcKOr = r => r.wc && r.wc.t === 'ko', wcBan = r => !!r.wc;
const wcDuel = r => !!(r && r.wc && (r.wc.t === 'ko' || r.wc.t === 'sd'));
const WC_JOKER = 2.5;
let WC_SD_GAP = 0.100;   // a duel this close on average goes to a one-lap Sudden Death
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
  if (this.wc && this.wc.t === 'heat' && this.wc.h === wcLastH() && c.stops === 0) {
    const k = wcCliff(c.d.tyre);
    if (k && lap + 1 >= k.lap) {   // lap n+1 is the one being driven
      lt += k.s * this.track.base / 90;
      if (!c.wcCliff) { c.wcCliff = 1; this.msg(`💥 Tyre Cliff: ${c.d.code}'s tyres delaminate from lap ${k.lap} (−${k.p} Pace, ${k.nm})`, true); wcSay('friday_saturday_group_heats', 'tyre_cliff', wcV(this, c, { LAPS_LEFT: Math.max(1, this.laps - k.lap + 1) })); }
    }
  }
  if (wcDuel(this)) {
    if (wcKOr(this) && c.wcJoker === lap + 1) lt += WC_JOKER;   // the Joker Lap: the slower alternative route
    if (wcDirty(this, c)) lt += c.wcAir === 'push' ? -0.05 : c.wcAir === 'cool' ? 0.2 : 0.25;   // dirty air: push (+0.3 s found, double the risk) or back off to cool (0.2 s, no risk)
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
    if (wcDuel(race) && x) race.msg(`⏱ ${c.d.code} timed lap ${n - 1}: ${x.del ? 'DELETED' : x.neu ? 'NEUTRALISED' : x.str ? 'STRUCK' : fmtTime(x.t)}${x.jk ? ' (Joker)' : ''}${s.avg != null ? ` · average ${fmtTime(s.avg)}` : ''}`, c.player || c.fav);
  }
  if (c.wcFlawLap && !c.finished && n + 1 >= c.wcFlawLap) {   // Heat 1: the Design Flaw strikes
    c.wcFlawLap = 0; race.retire(c, 'Design flaw');
    wcSay('friday_saturday_group_heats', 'design_flaw_elimination', wcV(race, c, { GROUP: WC_G[race.wc.g] }), { feed: 1 });
    return;
  }
  if (race.wcRFd && !race.wcRFgo && c.wcNeutral && n === c.wcNeutral) {   // the first car back to green after the neutral lap
    race.wcRFgo = 1; wcSay('red_flag_and_vsc_resets', 'red_flag_restart_dash', { VICTIM: race.wcRFv, LAPS_LEFT: Math.max(1, race.laps - n) }, { prio: 3 });
  }
  wcLapComm(race, c, n);
  if (!wcDuel(race) || c.finished) return;
  if (wcKOr(race) && !c.wcJoker) {
    const nx = n + 1;
    if (nx >= (c.wcJokPlan || 99)) {
      c.wcJoker = nx; race.msg(`🃏 ${c.d.code} takes the Joker Lap on timed lap ${nx - 1} (+${WC_JOKER} s)`, true);
      const o = race.cars.find(x => x !== c), t = nx - 1;
      if (o && t <= 4) wcSay('sunday_knockouts', 'joker_lap_early', { DRIVER_1: bcName(c), DRIVER_2: bcName(o), LAP: t });
      else if (o && t >= 7) wcSay('sunday_knockouts', 'joker_lap_late', { DRIVER_2: bcName(c), DRIVER_1: bcName(o), LAP: t });
    }
  }
  const sd = race.wc.t === 'sd';
  if (sd && n === 1) {   // the one flying lap: lock-up risk doubled
    const p = 2 * 0.035 * Math.max(0.15, 1 - (c.d.cons || 75) / 110);
    if (Math.random() < p) { c.spin = rnd(1.2, 2.5); race.msg(`😱 ${c.d.code} locks up on the sudden-death lap!`, true); }
  }
  const dirty = wcDirty(race, c); c.wcWasDirty = dirty;
  if (dirty) {
    // the trailing car chooses: push in the dirty air or back off to cool (the AI decides unless you have)
    if (!c.wcAirMan) { const left = race.laps - n - 1, r = Math.random(); c.wcAir = left <= 3 ? 'push' : r < 0.4 ? 'push' : r < 0.75 ? 'cool' : null; }
    const o0 = race.cars.find(x => x !== c), av = wcV(race, c, { RIVAL: o0 ? bcName(o0) : 'the car ahead', LAP: Math.max(1, n - 1), DELTA: '0.300' });
    if (c.wcAir === 'cool') { c.wear = Math.max(0, (c.wear || 0) - 0.01); if (c.wcAirSaid !== 'cool') { c.wcAirSaid = 'cool'; wcSay('sunday_knockouts', 'pit_wall_backoff_cool', av); } return; }
    const k = (c.wcAir === 'push' ? 2 : 1) * (sd ? 2 : 1);
    const p = k * 0.05 * Math.max(0.1, 1 - (c.d.cons || 75) / 110) * (c.mode === 'push' ? 1.6 : 1);
    const o = race.cars.find(x => x !== c);
    if (Math.random() < p) {
      c.spin = rnd(1.5, 3); race.msg(`😬 ${c.d.code} locks up in the dirty air and runs wide`, true);
      if (race.wet > 0.3) wcSay('weather_events', 'aquaplaning_moment', wcV(race, c, { LAP: Math.max(1, n) }));
      else if (c.wcAir === 'push') wcSay('sunday_knockouts', 'pit_wall_push_backfire', Object.assign({}, av, { DELTA: (1 + Math.random() * 1.5).toFixed(3) }));
      else wcSay('friday_saturday_group_heats', 'dirty_air_lockup', wcV(race, c, { RIVAL: o ? bcName(o) : 'the car ahead', LAP: Math.max(1, n) }), { i: 0 });
      wcRF(race, c, 'Severe lock-up');
    } else if (Math.random() < 0.002 * k * (c.mode === 'push' ? 2 : 1)) {
      if (c.wcAir === 'push') wcSay('sunday_knockouts', 'pit_wall_push_backfire', Object.assign({}, av, { DELTA: '—' }), { i: 1 });
      else wcSay('friday_saturday_group_heats', 'dirty_air_lockup', wcV(race, c, { RIVAL: o ? bcName(o) : 'the car ahead', LAP: Math.max(1, n) }), { i: 1 });
      race.retire(c, 'Overheating in dirty air');
    } else if (c.wcAir === 'push' && c.wcAirSaid !== 'push') { c.wcAirSaid = 'push'; wcSay('sunday_knockouts', 'pit_wall_push_success', av); }
  } else if (!c.wcAirMan) c.wcAir = null;
});
// ---------- Red Flag / VSC reset (Heat 2 and the duels, once a session) ----------
// A severe lock-up, a mechanical failure or overheating: the victim's ruined lap is struck from their average and the
// next lap is neutralised for every car; the laps that remain are a dash for the average.
function wcRF(race, c, why) {
  const it = race.wc; if (!it || race.wcRFd) return;
  if (!((it.t === 'heat' && WK.wc.v2 && it.h === wcLastH()) || it.t === 'ko')) return;
  const maxL = Math.max(...race.cars.map(x => x.laps)); if (race.laps - maxL < 3 || maxL < 1) return;
  race.wcRFd = { id: c.d.id, why, lap: c.laps + 1 };
  if (!c.out) c.wcStruck = c.laps + 1;
  race.cars.forEach(x => { if (!x.out && !x.finished) x.wcNeutral = x.laps + 2; });
  race.msg(`🚩 RED FLAG / VSC RESET — ${why} for ${c.d.code}. ${c.out ? '' : `${c.d.code}'s timed lap ${c.laps} is struck from the average. `}Every car's next lap is neutralised, then a dash to the flag.`, true);
  race.wcRFv = bcName(c);
  wcSay('red_flag_and_vsc_resets', 'red_flag_triggered', { VICTIM: bcName(c), LAP: Math.max(1, c.laps) }, { feed: 1, prio: 3 });
}
A.wcair = el => {
  const c = RACE && RACE.cars.find(x => x.d.id === el.dataset.d); if (!c || !wcDuel(RACE)) return;
  const v = el.dataset.v; c.wcAir = c.wcAir === v ? null : v; c.wcAirMan = true; updateRaceUI();
};
// the Pit Wall shows the driver's Joker Lap and their run
function wcJokBtn(c) {
  if (!RACE || !RACE.wc || c.out || c.finished) return '';
  const s = wcStat(RACE, c), av = s.avg != null ? `<span class="wc-jk done">⏱ avg ${fmtTime(s.avg)} · ${s.valid}/${s.n}</span>` : `<span class="wc-jk done">${c.laps < 1 ? '⏱ Out lap' : '⏱ Timing…'}</span>`;
  if (!wcDuel(RACE)) return av;
  const air = `<span class="wc-airb${c.wcWasDirty ? ' dirty' : ''}" title="Only matters while you are within a second of the other car">${c.wcWasDirty ? '💨 Dirty air' : '💨'}<button class="wc-jk ${c.wcAir === 'push' ? 'on' : ''}" data-a="wcair" data-d="${c.d.id}" data-v="push" title="Find 0.3 s in the dirty air — double lock-up and overheating risk">🔥 Push</button><button class="wc-jk ${c.wcAir === 'cool' ? 'on' : ''}" data-a="wcair" data-d="${c.d.id}" data-v="cool" title="Drop 0.2 s back to cool tyres and engine — no lock-up or overheating risk">❄ Back off</button></span>`;
  if (!wcKOr(RACE)) return av + air;
  const st = RACE.started, jDone = c.wcJoker && st && c.laps >= c.wcJoker, jNow = c.wcJoker && st && !jDone;
  return air + `<span class="dk-mut" title="Rolled on a d10 before the duel">🎲</span>${jDone ? `<span class="wc-jk done">🃏 Joker taken · T${c.wcJoker - 1}</span>` : `<span class="wc-jk ${jNow ? 'on' : ''}">🃏 Joker ${jNow ? 'lap now' : 'on'} · T${(c.wcJokPlan || 1) - 1}</span>`}${av}`;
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
  cancelAnimationFrame(raf); wcGKRevert();
  const it = R.wc, k = W.cur, rows = wcRank(R).map(({ c, s }, i) => ({ id: c.d.id, pos: i + 1, laps: c.laps, time: s.avg, avg: s.avg, valid: s.valid, exc: s.exc, cnt: s.cnt, n: s.n, tl: s.laps.map(x => x.del ? -x.t : x.t), tf: s.laps.map(x => x.neu ? 'n' : x.str ? 's' : x.del ? 'd' : ''), flaw: !!(c.out && /design flaw/i.test(String(c.out))), out: c.out || null, mech: !!c.wcMech, best: s.best, stops: c.stops, jk: c.wcJoker ? c.wcJoker - 1 : null }));
  if (it.t === 'heat') {
    const n = W.groups[it.g].length; let p = 0;
    rows.forEach(r => { if (r.out) { r.pts = 0; if (!W.v2 && r.mech && it.h < 3) { const e = wcEnt(r.id); if (e && wcFlaw(e.t.id)) { W.elim[r.id] = it.h; r.flaw = true; } } } else r.pts = wcPts(n, ++p); });
    if (W.v2 && it.h === wcLastH()) {
      const T = wcTable(it.g); W.res[k] = { rows, laps: R.laps };   // (provisional, so the table counts this heat)
      const T2 = wcTable(it.g), nm = x => x && bcName(wcEnt(x.id));
      if (T2[1]) wcSay('friday_saturday_group_heats', 'group_advancement', { DRIVER_1: nm(T2[0]), DRIVER_2: nm(T2[1]), DRIVER_3: T2[2] ? nm(T2[2]) : null, GROUP: WC_G[it.g], POINTS: T2[0].pts }, { feed: 1, i: T2[2] ? null : 1 });
    }
  } else if (it.t === 'lcq') {
    const b = wcBench(), r0 = rows[0];
    const steal = !!(b && r0 && !r0.out && r0.avg != null && r0.valid === r0.n && (b.avg == null || r0.avg < b.avg));
    W.lcq = { w: steal ? r0.id : null, cand: r0 && r0.id, wAvg: r0 && r0.avg, order: rows.map(r => r.id), bump: steal ? b.id : null, risk: b && b.id, target: b && b.avg };
    if (r0 && b) wcSay('saturday_lcq', steal ? 'lcq_steal_success' : 'lcq_steal_fail', { LCQ_DRIVER: bcName(wcEnt(r0.id)), P8_DRIVER: bcName(wcEnt(b.id)), LCQ_AVG: r0.avg != null ? fmtTime(r0.avg) : '—', GAP: r0.avg != null && b.avg != null ? Math.abs(b.avg - r0.avg).toFixed(3) : null }, { feed: 1 });
    R.msg(steal ? `🎟 ${wcEnt(r0.id).d.code} beats ${wcEnt(b.id).d.code}'s benchmark (${fmtTime(r0.avg)} v ${fmtTime(b.avg)}) and takes the quarterfinal seed!` : `🛡 ${r0 ? wcEnt(r0.id).d.code : 'The LCQ winner'} misses ${b ? wcEnt(b.id).d.code + "'s benchmark" : 'the benchmark'}${r0 && r0.avg != null && b && b.avg != null ? ` (${fmtTime(r0.avg)} v ${fmtTime(b.avg)})` : ''} — the original P8 keeps the seed`, true);
  } else if (it.t === 'sd') {
    const base = (W.kop && W.kop[it.key]) || {}, a = rows[0], b = rows[1];
    W.ko[it.key] = Object.assign({}, base, { w: a && a.id, l: b && b.id, gap: base.gap != null ? Math.abs(base.gap) : null, sd: Object.fromEntries(rows.map(r => [r.id, r.avg])) });
    wcKOComm(it.key, a, b);
  } else {
    const a = rows[0], b = rows[1];
    const KO = { avg: Object.fromEntries(rows.map(r => [r.id, r.avg])), roll: (W.roll && W.roll[it.key]) || null, jk: Object.fromEntries(R.cars.map(c => [c.d.id, c.wcJoker ? c.wcJoker - 1 : null])), pit: {}, a: R.cars[0] && R.cars[0].d.id, b: R.cars[1] && R.cars[1].d.id, w: a && a.id, l: b && b.id, gap: a && b && a.avg != null && b.avg != null && (a.cnt ?? a.valid) === (b.cnt ?? b.valid) ? b.avg - a.avg : null, lout: b && b.out, llaps: b && (b.cnt ?? b.valid) };
    const close = W.v2 && a && b && !a.out && !b.out && a.cnt === b.cnt && a.avg != null && b.avg != null && Math.abs(b.avg - a.avg) < WC_SD_GAP;
    if (close) {   // a photo finish: both cars go back out for one winner-takes-all flying lap
      W.kop = W.kop || {}; W.kop[it.key] = KO;
      W.seq.splice(k + 1, 0, { t: 'sd', key: it.key, day: 'Sun' });
      R.msg(`⚡ ${(b.avg - a.avg).toFixed(3)} s on average — SUDDEN DEATH! One flying lap decides ${WC_KON[it.key]}.`, true);
      wcSay('sunday_knockouts', 'sudden_death_overtime', { DRIVER_1: bcName(wcEnt(a.id)), DRIVER_2: bcName(wcEnt(b.id)) }, { feed: 1 });
    } else { W.ko[it.key] = KO; wcKOComm(it.key, a, b); }
  }
  W.res[k] = { rows, laps: R.laps, fl: R.fastest ? { id: R.fastest.c.d.id, t: R.fastest.t } : null, rf: R.wcRFd || null };
  if (R.wcRFd) {   // the red-flag victim survived: won the duel, or made the top two of the group
    const v = R.wcRFd.id, vr = rows.find(r => r.id === v);
    const ok = vr && !vr.out && (it.t === 'heat' ? wcTable(it.g).findIndex(x => x.id === v) < 2 : rows[0] && rows[0].id === v && it.t !== 'sd' && !(W.kop && W.kop[it.key] && !W.ko[it.key]));
    if (ok) wcSay('red_flag_and_vsc_resets', 'red_flag_miracle_escape', { VICTIM: bcName(wcEnt(v)) }, { feed: 1 });
  }
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null; W.k++;
  if (W.seq[W.k] && W.seq[W.k].t === 'ko' && W.seq[W.k].key === 'F') wcFinalDie();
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
    const ord = n => ['1st', '2nd', '3rd', '4th', '5th'][n - 1] || n + 'th';
    if (L.w) { L.order.slice(1).forEach((id, i) => add(id, `Last Chance Qualifier · ${ord(i + 2)}`)); if (L.bump) add(L.bump, `Group ${wcGTag(L.bump)} · seed taken by the LCQ winner`); }
    else L.order.forEach((id, i) => add(id, `Last Chance Qualifier · ${ord(i + 1)}${i === 0 ? ' (missed the benchmark)' : ''}`));
  }
  const rest = [];
  W.groups.forEach((g, gi) => wcTable(gi).forEach(r => { if (!used.has(r.id)) rest.push(Object.assign({ g: gi }, r)); }));
  rest.sort((a, b) => b.pts - a.pts || (a.best ?? 1e9) - (b.best ?? 1e9) || a.seed - b.seed).forEach(r => add(r.id, `Group ${WC_G[r.g]} · ${r.pts} pts${W.elim[r.id] ? ' · out (design flaw)' : ''}`));
  return out;
}

const WC_COMM = {"schema_version": "1.3.1", "format": "world_cup_grand_prix", "supported_eras": ["1950-1969", "1970-1989", "1990-2009", "2010-2026"], "modular_tokens": {"ERA_PHRASE": {"1950-1969": ["fighting heavy steering and bias-ply tyres", "nursing fading drum brakes", "wrestling the front-engined machine through the corners"], "1970-1989": ["riding the ground-effect skirts on the limit", "managing brutal turbo lag out of the hairpins", "taming raw mechanical grip"], "1990-2009": ["pushing screaming V10 revs to the limiter", "dancing over the kerbs on grooved rubber", "extracting every millisecond in clean air"], "2010-2026": ["harvesting and deploying battery energy", "battling turbulent dirty air", "trimming active aero down the straights"]}, "TRACK_SECTOR": ["through the opening sequence", "across the middle sector", "out of the final corner", "down the main straight", "through the high-speed sweepers", "under heavy braking into Turn 1"], "PACE_FEEL": ["like metronomic clockwork", "right on the ragged edge", "with surgical precision", "extracting every last tenth", "holding a blistering rhythm", "looking completely at ease"], "CAR_REACTION": ["the chassis planted firmly on the apex", "slight twitch on corner exit", "sparks flying over the kerbs", "not a single wheel out of place", "carrying huge minimum speed", "pushing the grip limit to the maximum"], "WET_CONDITION": ["throwing up a blinding rooster tail of spray", "tiptoeing across glistening asphalt", "searching off-line for wet-weather grip", "fighting aquaplaning over standing water", "tipping the car delicately into standing puddles", "dancing on the edge of traction in the rain"]}, "events": {"thursday_seeding_and_draw": {"lottery_surge": ["Word from the paddock is that {TEAM} have arrived with a major breakthrough on {STAT}—{DRIVER} looks dialed in before a wheel has even turned.", "Huge boost for {TEAM}! Pre-weekend checks show a massive surge in {STAT}, putting {DRIVER} firmly in contention this weekend."], "lottery_design_flaw": ["Disaster strikes {TEAM} before the weekend even begins! A fundamental design flaw has crippled their {STAT}, leaving {DRIVER} facing a battle just to survive the group stage.", "Alarm bells in the {TEAM} garage—a severe {STAT} setback threatens to derail {DRIVER}'s entire World Cup weekend."], "seeding_pole": ["{DRIVER} lays down a blistering one-lap benchmark of {LAP_TIME} to claim top seeding and lead Pot 1 into the group draw!", "Perfection over a single flying lap! {DRIVER} tops Thursday seeding for {TEAM} ahead of the pot draw."], "group_of_death": ["The Thursday pot draw has delivered fireworks—{DRIVER_1}, {DRIVER_2}, and {DRIVER_3} are all locked into Group {GROUP}! One heavyweight is guaranteed to go home early.", "Circle Group {GROUP} on your schedule! The pot draw has thrown {DRIVER_1} and {DRIVER_2} into a brutal early collision course."]}, "friday_saturday_group_heats": {"heat_start": ["Lights out for Group {GROUP} Heat {HEAT_NUM}! {LAPS} timed laps on the clock—every tenth counts toward the session average.", "Group {GROUP} hits the track together for Heat {HEAT_NUM}, with {DRIVER} leading the pack onto their out lap."], "dirty_air_lockup": ["Lap {LAP}: {DRIVER} is trapped in the turbulent wake of {RIVAL}! Pushing hard to protect their average while {ERA_PHRASE}, they lock a wheel and lose vital tenths!", "Overheating warning on {DRIVER}'s dashboard! Sitting right in {RIVAL}'s dirty air is costing lap time on Lap {LAP}."], "tyre_cliff": ["The rubber has fallen completely off the cliff for {DRIVER}! With {LAPS_LEFT} laps remaining, lap times are tumbling—can they nurse the car home and hold onto a top-two spot?", "Severe degradation hits {DRIVER} late in the run! Their tyre management is being pushed to the absolute limit."], "design_flaw_elimination": ["Heartbreak in the {TEAM} garage! That pre-weekend design flaw strikes in Heat 1 and forces {DRIVER} into a DNF—zero mini-points, and Group {GROUP} is blown wide open! Heat 2 is now a must-win.", "Mechanical retirement for {DRIVER}! {TEAM}'s design flaw wipes out their Heat 1—only a big Heat 2 or the Last Chance Qualifier can save their weekend now."], "group_advancement": ["{DRIVER_1} and {DRIVER_2} survive Group {GROUP} and punch their tickets to Sunday's Quarterfinals, while {DRIVER_3} heads to tonight's Last Chance Qualifier!", "Group {GROUP} is in the books! {DRIVER_1} tops the group on {POINTS} mini-points to secure a high Quarterfinal seed."]}, "red_flag_and_vsc_resets": {"red_flag_triggered": ["RED FLAG / VSC! {VICTIM} suffers a severe incident on Lap {LAP}! That ruined lap is struck from {VICTIM}'s record—all cars enter an untimed neutral lap before a flat-out dash to the chequered flag!", "Neutralization on Lap {LAP}! {VICTIM}'s compromised lap is wiped from the timing sheets as the field cools temperatures on an untimed reset lap!"], "red_flag_restart_dash": ["Green flag flies again! With {LAPS_LEFT} timed laps remaining and {VICTIM} handed a dramatic lifeline, it is an all-out sprint to protect the session average!", "Back to full speed! Temperatures are reset and {VICTIM} gets a second shot at survival in this {LAPS_LEFT}-lap shootout to the finish!"], "red_flag_miracle_escape": ["What a reprieve for {VICTIM}! Rescued by the mid-session neutralization, {VICTIM} nails the restart laps to salvage their average and survive!", "From the brink of elimination to surviving the cut—{VICTIM} makes the absolute most of that neutral lap reset!"]}, "weather_events": {"rain_arrives_session": ["The heavens open ahead of the session! Rain is falling across the circuit—wet-weather specialists like {DRIVER} suddenly hold all the cards!", "Wet track declared! Grip levels plummet as {TEAM} scrambles to adjust setup for the downpour."], "mid_session_cloudburst": ["Lap {LAP}: Sudden cloudburst! Rain hits {TRACK_SECTOR} mid-run, forcing an emergency pit stop for wet tyres and throwing the session averages into chaos!", "Lap {LAP}: Standing water appears out of nowhere! Drivers dive into the pits for emergency wet rubber as conditions turn treacherous."], "wet_masterclass_surge": ["Rain-master clinic from {DRIVER}! While rivals tip-toe through the spray, {DRIVER} carves {DELTA}s out of the field with supreme wet-weather car control!", "Pure artistry in the wet from {DRIVER}—{WET_CONDITION} and tearing up the timing screens!"], "aquaplaning_moment": ["Lap {LAP}: Huge snap on standing water for {DRIVER} {TRACK_SECTOR}! They catch a massive tank-slapper in the spray, losing {DELTA}s on that tour!", "Lap {LAP}: {DRIVER} aquaplanes wide over the kerbs in heavy spray—lucky to keep it out of the barriers, though the lap time takes a hit!"], "drying_line_crossover": ["Lap {LAP}: A dry racing line is emerging {TRACK_SECTOR}! {DRIVER} is bravery personified, pushing hard on damp asphalt as lap times tumble!", "Lap {LAP}: Track conditions are evolving fast—{DRIVER} hunts for every dry patch to slash their rolling average!"]}, "saturday_lcq": {"lcq_intro": ["Eight timed laps, four 3rd-place finishers, one lifeline! {LCQ_DRIVER} needs to beat {P8_DRIVER}'s {TARGET_AVG} heat average to steal the final Quarterfinal berth.", "It's all or nothing in the Last Chance Qualifier—{P8_DRIVER} watches anxiously from the pit wall as the benchmark sits at {TARGET_AVG}."], "lcq_steal_success": ["THEY'VE DONE IT! {LCQ_DRIVER} crosses the line with a {LCQ_AVG} average—beating {P8_DRIVER} by just {GAP}s to snatch P8 and crash Sunday's knockouts!", "A Saturday night heist! {LCQ_DRIVER} smashes the benchmark by {GAP}s, knocking {P8_DRIVER} out of the Quarterfinals!"], "lcq_steal_fail": ["So close, yet so far! {LCQ_DRIVER} wins the Last Chance Qualifier, but falls {GAP}s shy of {P8_DRIVER}'s benchmark. {P8_DRIVER} survives!", "{P8_DRIVER} breathes a huge sigh of relief! {LCQ_DRIVER} tops the LCQ session but misses the target average by {GAP}s, settling for P9 points."]}, "winners_choice_ceremony": {"ceremony_intro": ["Saturday night mind games! Group winners step up to the podium to hand-pick their Sunday Quarterfinal opponents!", "The Winner's Choice board is live—will top seeds play it safe or call out their fiercest rival for a blockbuster Quarterfinal?"], "ai_tactical_dodge": ["Calculated move from {PICKER_DRIVER} and {PICKER_TEAM}—they play the percentage game and select {CHOSEN_OPPONENT}, locking in the safest statistical path to the Semifinals.", "No unnecessary risks from {PICKER_DRIVER}: they bypass the heavy hitters and pick {CHOSEN_OPPONENT} for tomorrow's Quarterfinal duel."], "ai_rival_callout": ["SCENES AT THE DRAW! {PICKER_DRIVER} ignores the safer options and publicly calls out {CHOSEN_OPPONENT}! Box-office fireworks guaranteed on Sunday!", "STATEMENT OF INTENT! {PICKER_DRIVER} looks straight at {CHOSEN_OPPONENT} and picks them head-to-head—sending shockwaves through the paddock!"], "player_pick_confirmed": ["The gauntlet is thrown! {PICKER_DRIVER} locks in {CHOSEN_OPPONENT} for Sunday's Quarterfinal showdown—ten timed laps to settle the score!", "Bracket set! {PICKER_DRIVER} chooses to face {CHOSEN_OPPONENT} in the Quarterfinals as Sunday's knockout path takes shape."]}, "sunday_knockouts": {"duel_intro": ["Ten timed laps, head-to-head! {DRIVER_1} takes on {DRIVER_2} in {ROUND_NAME}—both drivers armed with a compulsory +2.5s Joker Lap.", "One-on-one elimination pressure in {ROUND_NAME}: {DRIVER_1} vs. {DRIVER_2}, {ERA_PHRASE} for a spot in the next round."], "pit_wall_push_success": ["Lap {LAP}: Bold call from the {TEAM} pit wall! {DRIVER} pushes flat-out in {RIVAL}'s dirty air, slicing {DELTA}s off the gap without overheating!", "Lap {LAP}: High-risk, high-reward! {DRIVER} stays pinned in the turbulent wake of {RIVAL} and pulls off a blistering sector!"], "pit_wall_push_backfire": ["Lap {LAP}: Too hot in the dirty air! {DRIVER} pushes hard behind {RIVAL}, triggers an overheating spike, and locks up {TRACK_SECTOR}—losing {DELTA}s!", "Lap {LAP}: The pit wall gamble bites back! Pushing in {RIVAL}'s wake cooks {DRIVER}'s front tyres and ruins Lap {LAP}!"], "pit_wall_backoff_cool": ["Lap {LAP}: Smart discipline from the {TEAM} pit wall—{DRIVER} drops back slightly out of {RIVAL}'s dirty air to cool temperatures and save tyres for the final push.", "Lap {LAP}: Playing the long game! {DRIVER} backs off into clean air on Lap {LAP}, trading a couple of tenths now to keep the car in its optimal window."], "joker_lap_early": ["Strategic roll of the dice! {DRIVER_1} takes their +2.5s Joker Lap early on Lap {LAP}, banking on clean air to undercut {DRIVER_2} later in the duel.", "{DRIVER_1} serves their compulsory Joker Lap on Lap {LAP}—now the chase begins to reel in {DRIVER_2}'s virtual lead!"], "joker_lap_late": ["It all comes down to this! {DRIVER_2} finally takes their +2.5s Joker Lap on Lap {LAP}—is their buffer big enough to stay ahead of {DRIVER_1}'s average?", "Late-duel drama on Lap {LAP} as {DRIVER_2} serves the Joker penalty right at the climax of the 10-lap run!"], "giant_killer_upset": ["MASSIVE UPSET! Underdog {UNDERDOG} knocks out {FAVORITE} by {GAP}s on average pace! The paddock is stunned!", "Giant-killer alert! {UNDERDOG} shocks {FAVORITE} in a 10-lap thriller to march deeper into Sunday's bracket!"], "bronze_duel_finish": ["{WINNER} edges out {RUNNER_UP} by {GAP}s in the Bronze Duel to claim P3 on the podium and 15 valuable championship points!", "Podium secured! {WINNER} holds off {RUNNER_UP} in the 3rd-place playoff to lock in P3."], "sudden_death_overtime": ["DEAD HEAT! Less than a tenth separates {DRIVER_1} and {DRIVER_2} after ten laps! We are going to a one-lap Sudden Death shootout!", "Unbelievable! {DRIVER_1} and {DRIVER_2} are virtually tied on average time—engines fire back up for a winner-takes-all flying lap!"]}, "grand_final": {"fresh_form_roll_high": ["Pre-Final Form Check: {DRIVER} looks ice-cold and locked in—the fresh roll shows peak confidence heading into the Grand Final!", "Big-stage energy from {DRIVER}! The pre-final form die lands high, giving {TEAM} a timely surge for the championship decider."], "fresh_form_roll_low": ["Pre-Final Form Check: Tension in the {TEAM} garage! A poor pre-final roll puts {DRIVER} on the back foot before the Grand Final begins.", "Nerves at the worst possible moment—{DRIVER} takes a form dip right before the 10-lap Grand Final!"], "grand_final_winner": ["CHEQUERED FLAG! {WINNER} wins the World Cup Grand Prix by {GAP}s over {RUNNER_UP} to claim 25 championship points for {TEAM}!", "WORLD CUP GLORY! {WINNER} masters the 10-lap duel, the Joker Lap, and the pressure to defeat {RUNNER_UP} and take P1!"]}}, "lap_by_lap_commentary": {"lap_1_launch": ["Lap 1: Clean getaway off the out lap as {DRIVER} immediately hooks up {TRACK_SECTOR} to bank an early flyer!", "Lap 1: {DRIVER} wastes zero time building session average, attacking {TRACK_SECTOR} with {CAR_REACTION}.", "Lap 1: Strong opening tour from {DRIVER}—crossing the stripe at {LAP_TIME} to set the early benchmark.", "Lap 1: {DRIVER} settles into the run {PACE_FEEL}, already putting pressure on {RIVAL} on the timing screens.", "Lap 1: Cautious opening lap from {DRIVER}, leaving a tiny margin {TRACK_SECTOR} as tyres come up to temperature.", "Lap 1: {DRIVER} explodes onto the first timed lap, {ERA_PHRASE} and clocking a rapid {LAP_TIME}!"], "clean_air_rhythm": ["Lap {LAP}: Uninterrupted clean air for {DRIVER}, clicking off another {LAP_TIME} {PACE_FEEL}.", "Lap {LAP}: {DRIVER} finds a sweet spot {TRACK_SECTOR}, shaving {DELTA}s off their rolling average.", "Lap {LAP}: Textbook stuff from {DRIVER}—{CAR_REACTION} as {TEAM}'s package hums along.", "Lap {LAP}: {DRIVER} strings together three purple mini-sectors {TRACK_SECTOR} to tighten their grip on the session.", "Lap {LAP}: Quietly effective lap from {DRIVER}, keeping the average steady at {AVG_TIME} with zero drama.", "Lap {LAP}: {DRIVER} is in a league of their own right now, {ERA_PHRASE} and posting {LAP_TIME}."], "closing_gap_chase": ["Lap {LAP}: {DRIVER} is on a charge! Another personal best {TRACK_SECTOR} cuts {RIVAL}'s average lead down to {GAP}s!", "Lap {LAP}: Watch the timing tower—{DRIVER} is reeling in {RIVAL} tenth by tenth, looking {PACE_FEEL}.", "Lap {LAP}: Huge response from {DRIVER} on Lap {LAP}, finding {DELTA}s {TRACK_SECTOR} to keep this battle alive!", "Lap {LAP}: {DRIVER} refuses to back down, throwing the {TEAM} into the corners with {CAR_REACTION} to close the gap.", "Lap {LAP}: The momentum is swinging toward {DRIVER}—three consecutive laps faster than {RIVAL}'s rolling pace!"], "dirty_air_and_traffic": ["Lap {LAP}: {DRIVER} gets a faceful of dirty air behind {RIVAL} {TRACK_SECTOR}, costing {DELTA}s on the stopwatch.", "Lap {LAP}: Tricky traffic for {DRIVER}—forced off the ideal line {TRACK_SECTOR} while trying to protect their average.", "Lap {LAP}: {DRIVER} is right on {RIVAL}'s gearbox, {ERA_PHRASE}, losing crucial aerodynamic load through the fast bends.", "Lap {LAP}: Slight hesitation from {DRIVER} in turbulent wake—a {LAP_TIME} pops up, giving {RIVAL} breathing room.", "Lap {LAP}: {DRIVER} tries to muscle past {RIVAL} {TRACK_SECTOR}, scrub-sliding the front tyres and bleeding a couple of tenths."], "mid_stint_management": ["Lap {LAP}: Halfway home—{DRIVER} balances raw speed with tyre preservation, keeping the rolling average at {AVG_TIME}.", "Lap {LAP}: Discipline from {DRIVER} {TRACK_SECTOR}, avoiding kerbs to keep temperatures in the green window.", "Lap {LAP}: {DRIVER} trades a fraction of peak pace for consistency, banking a solid {LAP_TIME} without overworking the rubber.", "Lap {LAP}: Engineers on the {TEAM} pit wall will love that—{DRIVER} hits their target delta to the thousandth on Lap {LAP}.", "Lap {LAP}: Subtle adjustment from {DRIVER} {TRACK_SECTOR}, smoothing out inputs as fuel burns off and the car gets lighter."], "wet_weather_laps": ["Lap {LAP}: {DRIVER} threads the needle {TRACK_SECTOR}, {WET_CONDITION} to post a brave {LAP_TIME}!", "Lap {LAP}: Blinded by spray behind {RIVAL}, {DRIVER} brakes early {TRACK_SECTOR} to keep the car out of the barriers.", "Lap {LAP}: Supreme feel for grip from {DRIVER}—{WET_CONDITION} and slicing {DELTA}s off their rolling wet average!", "Lap {LAP}: Heart-stopping moment for {DRIVER} {TRACK_SECTOR} as the rear steps out on a painted kerb, recovering just in time!", "Lap {LAP}: {DRIVER} is {ERA_PHRASE} in torrential conditions, holding a steady {AVG_TIME} average while others slide wide.", "Lap {LAP}: Clear vision at the front allows {DRIVER} to pick the grippiest wet line {TRACK_SECTOR} {PACE_FEEL}."], "final_lap_push": ["Final Lap: Everything left on the table! {DRIVER} throws the car {TRACK_SECTOR} with {CAR_REACTION} to lock in the average!", "Final Lap: No holding back now—{DRIVER} is {ERA_PHRASE} in one last all-out assault on the stopwatch!", "Final Lap: {DRIVER} nails the exit {TRACK_SECTOR}—will this final flyer be enough to hold off {RIVAL}'s {AVG_TIME}?", "Final Lap: Heart-in-mouth moment for {DRIVER} {TRACK_SECTOR}, catching a slide at 100 mph to keep the lap alive!", "Final Lap: {DRIVER} crosses the line with a final {LAP_TIME}—now all eyes turn to the timing screens to see where the average lands!"]}};
// ===================== World Cup commentary (from world_cup_gp_commentary v1.3.1) =====================
// The World Cup replaces the generic broadcast commentary: lines are drawn from WC_COMM and filled with live data.
// Live lines go to the broadcast captions; the weekend's big moments also go to the hub's commentary feed.
let WC_SAYING = false;
const wcEra = () => { const y = (G && G.year) || 2026; return y < 1970 ? '1950-1969' : y < 1990 ? '1970-1989' : y < 2010 ? '1990-2009' : '2010-2026'; };
function wcFill(t, v) {
  return t.replace(/\{([A-Z0-9_]+)\}/g, (m, k) => {
    if (v[k] != null) return v[k];
    if (k === 'ERA_PHRASE') return pick(WC_COMM.modular_tokens.ERA_PHRASE[wcEra()]);
    const tok = WC_COMM.modular_tokens[k]; return tok ? pick(tok) : m;
  });
}
const wcCanFill = (t, v) => (t.match(/\{([A-Z0-9_]+)\}/g) || []).every(m => { const k = m.slice(1, -1); return v[k] != null || WC_COMM.modular_tokens[k]; });
function wcLine(cat, ev, v, i) {
  const pool = (cat === 'lap' ? WC_COMM.lap_by_lap_commentary[ev] : (WC_COMM.events[cat] || {})[ev]) || [];
  let list = i != null && pool[i] ? [pool[i]] : pool.filter(t => wcCanFill(t, v));
  if (!list.length) return null;
  let s = wcFill(pick(list), v);
  if (v.PTS != null) s = s.replace(/\b\d+( valuable)? championship points/, m => m.replace(/^\d+/, v.PTS));
  return s;
}
// o: { feed: also log it in the hub feed, who: 'pbp' | 'ana', prio, i: a fixed template }
function wcSay(cat, ev, v, o = {}) {
  const s = wcLine(cat, ev, v || {}, o.i); if (!s) return null;
  const W = WK && WK.wc;
  if (o.feed && W) { W.comm = W.comm || []; W.comm.push({ s, day: !W.fp2 ? 'Thu' : (W.seq[W.cur != null ? W.cur : W.k] || {}).day || 'Thu' }); if (W.comm.length > 60) W.comm.shift(); }
  if (!o.noLive && typeof RACE !== 'undefined' && RACE && RACE.wc && typeof bcComm === 'function' && !WC_QUIET) { WC_SAYING = true; try { bcComm(o.who || 'pbp', s, o.prio || 2); } finally { WC_SAYING = false; } }
  return s;
}
if (typeof bcComm === 'function') bcComm = (function (prev) { return function () {   // the World Cup has its own commentary
  if (typeof RACE !== 'undefined' && RACE && RACE.wc && !WC_SAYING) return; return prev.apply(this, arguments);
}; })(bcComm);
function wcV(race, c, extra) {
  const s = wcStat(race, c), last = s.laps[s.laps.length - 1];
  return Object.assign({ DRIVER: bcName(c), TEAM: c.t.name, LAP_TIME: last ? fmtTime(last.t) : null, AVG_TIME: s.avg != null ? fmtTime(s.avg) : null }, extra || {});
}
// lap by lap: one line for each timed lap, about the car that completes it first (in a duel, either car)
function wcLapComm(race, c, n) {
  if (WC_QUIET || race !== RACE || n < 2 || race.wc.t === 'sd') return;
  race.wcLL = race.wcLL || {}; if (race.wcLL[n]) return;
  if (wcDuel(race) && Math.random() < 0.5) { const o = race.cars.find(x => x !== c && !x.out); if (o && o.laps >= n) c = o; }
  race.wcLL[n] = 1;
  const t = n - 1, nT = race.laps - 1, s = wcStat(race, c), rk = wcRank(race), i = rk.findIndex(x => x.c === c);
  const riv = rk[i === 0 ? 1 : i - 1], rs = riv && riv.s;
  const gap = s.avg != null && rs && rs.avg != null ? Math.abs(s.avg - rs.avg) : null, prevAvg = c.wcPrevAvg; c.wcPrevAvg = s.avg;
  const prevGap = c.wcPrevGap; c.wcPrevGap = gap;
  const v = wcV(race, c, { LAP: t, RIVAL: riv ? bcName(riv.c) : null, GAP: gap != null ? gap.toFixed(3) : null,
    DELTA: prevAvg != null && s.avg != null && Math.abs(prevAvg - s.avg) > 0.001 ? Math.abs(prevAvg - s.avg).toFixed(3) : gap != null ? gap.toFixed(3) : (0.1 + Math.random() * 0.3).toFixed(3) });
  let ev;
  if (n === race.laps - 1 && nT > 1) { ev = 'final_lap_push'; const last = s.laps[s.laps.length - 1]; v.LAP_TIME = last ? fmtTime(last.t) : null; }
  else if (t === 1) ev = 'lap_1_launch';
  else if (race.wet > 0.3 && Math.random() < 0.6) ev = 'wet_weather_laps';
  else if (c.wcWasDirty) ev = 'dirty_air_and_traffic';
  else if (i > 0 && prevGap != null && gap != null && gap < prevGap - 0.02) ev = 'closing_gap_chase';
  else if (t === Math.ceil(nT / 2)) ev = 'mid_stint_management';
  else ev = 'clean_air_rhythm';
  wcSay('lap', ev, v, { prio: 1 });
  // weather turns
  const w = race.wet || 0, w0 = race.wcW0 != null ? race.wcW0 : w; race.wcW0 = w;
  if (w0 < 0.25 && w > 0.4 && !race.wcCB) { race.wcCB = 1; wcSay('weather_events', 'mid_session_cloudburst', wcV(race, c, { LAP: t })); }
  if (w0 > 0.4 && w < 0.25 && !race.wcDL) { race.wcDL = 1; wcSay('weather_events', 'drying_line_crossover', wcV(race, c, { LAP: t })); }
  if (w > 0.35 && t === Math.ceil(nT / 2) && !race.wcWM && rk[1] && rk[0].s.avg != null && rk[1].s.avg != null && rk[1].s.avg - rk[0].s.avg > 0.5) {
    race.wcWM = 1; wcSay('weather_events', 'wet_masterclass_surge', wcV(race, rk[0].c, { DELTA: (rk[1].s.avg - rk[0].s.avg).toFixed(3) }));
  }
}
// the start of each session
hxChain('onStep', race => {
  if (!race.wc || race.wcIntro || !race.started || race !== RACE) return; race.wcIntro = 1;
  const it = race.wc, ord = race.order(), lead = ord[0], tl = race.laps - 1;
  if (it.t === 'heat') wcSay('friday_saturday_group_heats', 'heat_start', { GROUP: WC_G[it.g], HEAT_NUM: it.h, LAPS: tl, DRIVER: lead ? bcName(lead) : null }, { prio: 3 });
  else if (it.t === 'lcq') { const b = wcBench(); if (b) wcSay('saturday_lcq', 'lcq_intro', { LCQ_DRIVER: lead ? bcName(lead) : null, P8_DRIVER: bcName(wcEnt(b.id)), TARGET_AVG: b.avg != null ? fmtTime(b.avg) : null }, { prio: 3 }); }
  else if (it.t === 'ko') wcSay('sunday_knockouts', 'duel_intro', { DRIVER_1: race.cars[0] ? bcName(race.cars[0]) : null, DRIVER_2: race.cars[1] ? bcName(race.cars[1]) : null, ROUND_NAME: `the ${WC_KON[it.key]}` }, { prio: 3 });
  if (race.wet > 0.3) { const best = race.cars.slice().sort((a, b) => (b.d.wet || 0) - (a.d.wet || 0))[0]; wcSay('weather_events', 'rain_arrives_session', { DRIVER: best ? bcName(best) : null, TEAM: best ? best.t.name : null }, { who: 'ana' }); }
});
// after a duel: upsets, the Bronze and the Grand Final
function wcKOComm(key, a, b) {
  const W = WK.wc; if (!a || !b) return;
  const ea = wcEnt(a.id), eb = wcEnt(b.id); if (!ea || !eb) return;
  const gap = a.avg != null && b.avg != null ? Math.abs(b.avg - a.avg).toFixed(3) : null, PT = (G.rules && G.rules.points) || POINTS;
  if (key === 'F') wcSay('grand_final', 'grand_final_winner', { WINNER: bcName(ea), RUNNER_UP: bcName(eb), GAP: gap, TEAM: ea.t.name, PTS: PT[0] }, { feed: 1 });
  else if (key === 'BR') wcSay('sunday_knockouts', 'bronze_duel_finish', { WINNER: bcName(ea), RUNNER_UP: bcName(eb), GAP: gap, PTS: PT[2] }, { feed: 1 });
  if ((W.seed[a.id] || 0) - (W.seed[b.id] || 0) >= 5) wcSay('sunday_knockouts', 'giant_killer_upset', { UNDERDOG: bcName(ea), FAVORITE: bcName(eb), GAP: gap }, { feed: 1 });
}
// Thursday night, once the last ball is drawn: the seeding, the group of death and the lottery
function wcDrawComm() {
  const W = WK.wc; if (W.drawC) return; W.drawC = 1;
  const top = WK.grid[0], tg = top ? W.groups.findIndex(g => g.includes(top.d.id)) : -1;
  const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
  if (top) wcSay('thursday_seeding_and_draw', 'seeding_pole', { DRIVER: bcName(top), TEAM: top.t.name, LAP_TIME: qt.has(top.d.id) ? fmtTime(qt.get(top.d.id)) : null }, { feed: 1 });
  const str = id => { const d = G.drivers[id]; return d ? (d.pace || 0) + (d.craft || 0) : 0; };
  const gd = W.groups.map((g, gi) => ({ gi, s: g.slice().sort((a, b) => str(b) - str(a)) })).sort((a, b) => b.s.slice(0, 3).reduce((x, id) => x + str(id), 0) - a.s.slice(0, 3).reduce((x, id) => x + str(id), 0))[0];
  if (gd && gd.s.length >= 3) wcSay('thursday_seeding_and_draw', 'group_of_death', { DRIVER_1: bcName(wcEnt(gd.s[0])), DRIVER_2: bcName(wcEnt(gd.s[1])), DRIVER_3: bcName(wcEnt(gd.s[2])), GROUP: WC_G[gd.gi] }, { feed: 1 });
  if (wcDice()) Object.entries(G.lot.last.eff.t).forEach(([tid, e]) => {
    const T = G.teams[tid], de = WK.entries.find(x => x.t.id === tid); if (!T || !de) return;
    const ks = Object.keys(Object.assign({}, e.perm || {}, e.tmp || {})), stat = ks.length ? ks.map(k => (LOT_TA.find(x => x[0] === k) || [k, k])[1].toLowerCase()).join(' and ') : 'performance';
    if (e.r === 6 && e.how !== 'cap') wcSay('thursday_seeding_and_draw', 'lottery_surge', { TEAM: T.name, STAT: stat, DRIVER: bcName(de) }, { feed: 1 });
    if (e.r === 1 && e.how !== 'life') wcSay('thursday_seeding_and_draw', 'lottery_design_flaw', { TEAM: T.name, STAT: stat, DRIVER: bcName(de) }, { feed: 1 });
  });
}
// the Winner's Choice is announced in the feed (the file has no lines for it, so these are written here)
function wcPickComm(wid, oid, how) {
  const W = WK.wc, a = wcEnt(wid), b = wcEnt(oid); if (!a || !b) return;
  if (!W.pickIntro) { W.pickIntro = 1; wcSay('winners_choice_ceremony', 'ceremony_intro', {}, { feed: 1 }); }
  const v = { PICKER_DRIVER: bcName(a), PICKER_TEAM: a.t.name, CHOSEN_OPPONENT: `${bcName(b)} (${wcTag(oid)})` };
  if (how === 'callout') wcSay('winners_choice_ceremony', 'ai_rival_callout', v, { feed: 1 });
  else if (how === 'dodge') wcSay('winners_choice_ceremony', 'ai_tactical_dodge', v, { feed: 1 });
  else if (how === 'player') wcSay('winners_choice_ceremony', 'player_pick_confirmed', v, { feed: 1 });
  else { W.comm = W.comm || []; W.comm.push({ s: `🎟 That leaves ${bcName(b)} (${wcTag(oid)}) for group winner #${W.picks.order.indexOf(wid) + 1}, ${bcName(a)}.`, day: 'Sat' }); }
}
// ===================== Giant-Killer =====================
// A driver seeded P13 or lower on Thursday who reaches the quarterfinals wears the Giant-Killer badge; every knockout round
// they survive adds +2 Racecraft and +2 Consistency for their next duel (put back after the duel).
function wcGK(id) {
  const W = WK && WK.wc; if (!W || !W.v2 || !id || (W.seed[id] || 0) < 13 || !wcPickDone()) return false;
  return ['QF1', 'QF2', 'QF3', 'QF4'].some(q => wcPair(q).includes(id));
}
const wcGKWins = id => Object.values(WK.wc.ko).filter(m => m && m.w === id).length;
function wcGKApply(ids) {
  const W = WK.wc; wcGKRevert(); W.gkb = {};
  ids.forEach(id => {
    if (!wcGK(id)) return; const b = 2 * wcGKWins(id), D = G.drivers[id]; if (!b || !D) return;
    const ch = {}; ['craft', 'cons'].forEach(k => { const to = Math.min(99, (D[k] || 0) + b); ch[k] = to - (D[k] || 0); D[k] = to; });
    W.gkb[id] = { b, ch };
  });
}
function wcGKRevert() {
  const W = WK && WK.wc; if (!W || !W.gkb) return;
  Object.entries(W.gkb).forEach(([id, x]) => { const D = G.drivers[id]; if (D && x.ch) Object.entries(x.ch).forEach(([k, v]) => D[k] = (D[k] || 0) - v); });
  W.gkb = null;
}
const wcGKBadge = id => wcGK(id) ? `<span class="wc-gk" title="Giant-Killer: seeded P${WK.wc.seed[id]} on Thursday${wcGKWins(id) ? ` · momentum +${2 * wcGKWins(id)} Racecraft & Consistency` : ''}">🗡GK</span>` : '';
dkOrderTable = (function (prev) { return function (kind, S, ord) {
  let r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.wc || !WK || !WK.wc || !WK.wc.v2) return r;
  RACE.cars.forEach(c => { if (!wcGK(c.d.id)) return; r = r.replace(new RegExp(`(data-v="${c.d.id}">[\\s\\S]*?<td class="l">[\\s\\S]*?)(</td>)`), `$1 ${wcGKBadge(c.d.id)}$2`); });
  return r;
}; })(dkOrderTable);

// ===================== The calendar archive: a World Cup round has its own results pages =====================
// When the Grand Final is applied the whole weekend is kept with the round's result (seeding, draw, every heat, the LCQ,
// the Winner's Choice, every duel and the commentary), and the calendar's past-results view shows it in World Cup tabs.
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    const s = G0.results[G0.results.length - 1], W = wk && wk.wc;
    if (s && W && W.groups && W.cls) {
      s.wc = JSON.parse(JSON.stringify({ v2: W.v2 || 0, seed: W.seed, groups: W.groups, pots: W.pots || null, drawLog: W.drawLog || null, drawn: W.drawLog ? W.drawLog.length : 0,
        seq: W.seq, k: W.seq.length, res: W.res, ko: W.ko, kop: W.kop || null, lcq: W.lcq || null, picks: W.picks || null, cls: W.cls, elim: W.elim || {}, roll: W.roll || null, fdie: W.fdie || {}, gkb: null, comm: W.comm || [], fp2: 1 }));
      s.wc.ent = Object.fromEntries(wk.entries.map(e => [e.d.id, e.t.id]));
      s.wc.seedOrder = Object.keys(W.seed).sort((a, b) => W.seed[a] - W.seed[b]);
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
function wcArchWK(r, k) {   // a stand-in WK so the hub's panels can draw a finished weekend
  const S = r.wc; ['ko', 'res', 'elim', 'seed', 'fdie'].forEach(x => { if (!S[x]) S[x] = {}; });
  const ents = Object.entries(S.ent || {}).map(([id, tid]) => ({ d: G.drivers[id], t: G.teams[tid] })).filter(e => e.d && e.t);
  const by = new Map(ents.map(e => [e.d.id, e]));
  return { wc: S, entries: ents, track: TRACK_BY_ID[r.track] || roundTrack(G, k), round: k, grid: (S.seedOrder || []).map(id => by.get(id)).filter(Boolean), stage: 'results', docs: null };
}
function wcArchTable(it, R) {
  const W = WK.wc, lead = R.rows[0], cn = x => x.cnt != null ? x.cnt : x.valid;
  const steal = it.t === 'lcq' && W.lcq && W.lcq.w;
  return `<table class="dkfp wc-art"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Average</th><th class="ra">Gap</th><th class="ra hm">Best lap</th><th class="ra">Valid</th>${it.t === 'ko' ? '<th class="ra hm">Joker</th>' : ''}<th class="ra">${it.t === 'heat' ? 'Pts' : 'Result'}</th></tr></thead><tbody>${R.rows.map((x, i) => {
    const e = wcEnt(x.id); if (!e) return '';
    const gap = i === 0 || x.avg == null || !lead || lead.avg == null ? '' : cn(x) < cn(lead) ? `${cn(lead) - cn(x)}L` : '+' + (x.avg - lead.avg).toFixed(3);
    const res = it.t === 'heat' ? (x.out ? `DNF${x.flaw ? ' ⚙' : ''} · 0` : x.pts || 0) : it.t === 'lcq' ? (i === 0 && steal ? '→ QF' : 'P' + (8 + i + (steal ? 0 : 1))) : i === 0 ? 'WIN' : x.out ? 'DNF' : '';
    return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)} <em class="dk-mut">${it.t === 'heat' ? 'S' + (W.seed[x.id] || '') : wcTag(x.id)}</em>${wcGKBadge(x.id)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra"><b>${x.avg != null ? fmtTime(x.avg) : '—'}</b></td><td class="ra">${gap}</td><td class="ra hm">${x.best != null ? fmtTime(x.best) : ''}</td><td class="ra">${x.valid != null ? `${x.valid}/${(x.n || 0) - (x.exc || 0)}` : ''}</td>${it.t === 'ko' ? `<td class="ra hm">${x.jk ? 'T' + x.jk : ''}</td>` : ''}<td class="ra"><b>${res}</b></td></tr>`;
  }).join('')}</tbody></table>${R.rf ? `<div class="dk-mut small">🚩 Red flag reset: ${esc(R.rf.why)} for ${esc((wcEnt(R.rf.id) || { d: { name: R.rf.id } }).d.name)} — that lap struck, the next lap neutralised.</div>` : ''}`;
}
function wcArchBody(r, k, tab) {
  const S = r.wc, W = S, t = WK.track, A0 = r.arch || {};
  const sess = (f) => W.seq.map((it, i) => ({ it, i, R: W.res[i] })).filter(x => x.R && x.R.rows && x.R.rows.length && f(x.it));
  if (tab === 'wcseed') {
    const Q = A0.q && A0.q.rounds && A0.q.rounds[0], qt = new Map(Q ? Q.res.map(x => [x[0], x[2]]) : []), p1 = qt.get(S.seedOrder[0]);
    const gOf = id => W.groups.findIndex(g => g.includes(id));
    return `<h3 class="grp-h">Thursday · one-lap seeding</h3><table class="dkfp wc-art"><thead><tr><th>Seed</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Lap</th><th class="ra">Gap</th><th class="ra">Pot</th><th class="ra">Group</th></tr></thead><tbody>${S.seedOrder.map((id, i) => { const e = wcEnt(id); if (!e) return ''; const lt = qt.get(id);
      return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">S${i + 1}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra">${lt != null ? fmtTime(lt) : 'NO TIME'}</td><td class="ra">${i && lt != null && p1 != null ? '+' + (lt - p1).toFixed(3) : ''}</td><td class="ra">${W.v2 ? Math.floor(i / 4) + 1 : ''}</td><td class="ra"><b>${gOf(id) >= 0 ? WC_G[gOf(id)] : ''}</b></td></tr>`; }).join('')}</tbody></table>
      ${W.drawLog ? `<h3 class="grp-h">The draw, ball by ball</h3><div class="wc-drawlog">${W.drawLog.map((x, i) => `<span>${i + 1}. ${esc((wcEnt(x.id) || { d: { code: x.id } }).d.code)} → <b>${WC_G[x.g]}</b></span>`).join('')}</div>` : ''}`;
  }
  if (tab === 'wcgrp') {
    const hs = sess(it => it.t === 'heat'), lq = sess(it => it.t === 'lcq');
    return `<div class="wc-groups">${[0, 1, 2, 3].map(wcGroupCard).join('')}</div>
      ${[...new Set(hs.map(x => x.it.h))].map(h => `<h3 class="grp-h">Heat ${h} · ${WC_DAYN[hs.find(x => x.it.h === h).it.day]}</h3><div class="wc-arch2">${hs.filter(x => x.it.h === h).map(x => `<div><h4 class="wc-ah">Group ${WC_G[x.it.g]}</h4>${wcArchTable(x.it, x.R)}</div>`).join('')}</div>`).join('')}
      ${wcLcqBox()}${lq.map(x => wcArchTable(x.it, x.R)).join('')}`;
  }
  if (tab === 'wcko') {
    const ds = sess(it => it.t === 'ko' || it.t === 'sd');
    return `${wcPickBox()}<h3 class="grp-h">Sunday knockouts</h3>${wcBracket()}
      <div class="wc-arch2">${ds.map(x => `<div><h4 class="wc-ah">${wcLabel(x.it)}${x.it.t === 'ko' && W.roll && W.roll[x.it.key] ? ` <span class="dk-mut">· 🎲 d10 ${x.R.rows.map(rr => `${esc((wcEnt(rr.id) || { d: { code: '' } }).d.code)} ${W.roll[x.it.key][rr.id] ? W.roll[x.it.key][rr.id].jk : ''}`).join(' · ')}</span>` : ''}</h4>${wcArchTable(x.it, x.R)}</div>`).join('')}</div>`;
  }
  // the final classification
  const pts = new Map((r.rows || []).map(x => [x.id, x.pts]));
  const pod = W.cls.slice(0, 3).map((x, i) => { const e = wcEnt(x.id); return e ? `<div class="wc-podc p${i + 1}"><b>${i + 1}</b>${dkFlag(e.d.nat, 'lg')}<span>${esc(e.d.name)}</span><small>${esc(e.t.name)}</small></div>` : ''; });
  return `<div class="wc-podium">${[pod[1], pod[0], pod[2]].join('')}</div>
    <table class="dkfp wc-art"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">How</th><th class="ra">Pts</th></tr></thead><tbody>${W.cls.map((x, i) => { const e = wcEnt(x.id); if (!e) return '';
      return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)} <em class="dk-mut">S${W.seed[x.id] || ''}</em>${wcGKBadge(x.id)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how || '')}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>
    ${(W.comm || []).length ? `<div class="wc-comm"><div class="wc-ch">🎙 The weekend in commentary</div>${W.comm.map(x => `<div class="wc-cl"><small>${(WC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>` : ''}`;
}
dkArchive = (function (prev) { return function () {
  const k = DK2.arch && DK2.arch.k, r = k != null && G.results[k];
  let wasWC = false; try { wasWC = !!(r && (r.wc || isWC(G, k))); } catch (e) { }
  if (!r || !wasWC) return prev.apply(this, arguments);
  const A0 = r.arch || {}, fps = (A0.fp || []).map((_, i) => ['fp' + i, 'FP' + (i + 1)]);
  const tabs = r.wc ? [...fps, ['wcseed', 'Seeding & Draw'], ['wcgrp', 'Group Stage'], ['wcko', 'Knockouts'], ['race', 'Final Classification']] : [...fps, ['race', 'Final Classification']];
  const want = DK2.arch.tab, tab = tabs.some(x => x[0] === want) ? want : 'race';
  DK2.arch.tab = tab.startsWith('fp') ? tab : 'race';
  let html; try { html = prev.apply(this, arguments); } finally { DK2.arch.tab = tab; }
  const tabsH = `<span class="dk-tabs2">${tabs.map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="dkarchtab" data-v="${v}">${l}</button>`).join('')}</span>`;
  html = html.replace(/<span class="dk-tabs2">[\s\S]*?<\/span><span class="sp"><\/span>/, tabsH + '<span class="sp"></span>');
  if (tab.startsWith('fp')) return html;
  const nav = (html.match(/<div class="dk-pagebar">[\s\S]*?<button class="dk-backbtn"[^>]*>Back<\/button><\/div>/) || [''])[0];
  const t = TRACK_BY_ID[r.track] || roundTrack(G, k), head = `<div class="dk-reshead">${dkFlag(t.cc, 'lg')}<div><h1>🏆 World Cup Grand Prix - ${esc(t.short)}</h1><div class="dk-mut">${esc(t.name)} | Round ${k + 1} of ${G.cal.length} | ${G.year} | ${tabs.find(x => x[0] === tab)[1]}</div></div></div>`;
  let body;
  if (!r.wc) {   // a World Cup round run before the weekend was kept: the classification only
    body = `<div class="dk-mut small">The full World Cup weekend (seeding, groups, LCQ and knockouts) is kept for rounds run from this update on. For this round, the FIA documents have the details.</div>
      <table class="dkfp wc-art"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Pts</th></tr></thead><tbody>${(r.rows || []).map((x, i) => { const d = G.drivers[x.id], tm = G.teams[x.team] || { color: '#28303D', name: '' }; return `<tr style="--tc:${tm.color};--ti:${dkInk(tm.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${d ? dkFlag(d.nat) + ' ' + esc(d.name) : esc(x.name || x.id)}</td><td class="l hm">${esc(tm.name)}</td><td class="ra"><b>${x.pts || 0}</b></td></tr>`; }).join('')}</tbody></table>`;
  } else {
    const keep = WK; WK = wcArchWK(r, k);
    try { body = wcArchBody(r, k, tab); } finally { WK = keep; }
  }
  return `<div class="dk dk-fp dk-res dk-arch" id="dk">${nav}${head}<div class="dk-fpbox wc-archbox">${body}</div></div>`;
}; })(dkArchive);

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
A.wcfp2 = () => { wcDrawAll(); wcFP2(); autosave(); render(); };
// re-render the hub without jumping back to the top
function wcKeepScroll(fn) {
  const box = document.querySelector('#dk .dk-fpbox'), top = box ? box.scrollTop : 0, wy = window.scrollY;
  fn();
  const go = () => { const b2 = document.querySelector('#dk .dk-fpbox'); if (b2) b2.scrollTop = top; window.scrollTo(0, wy); };
  go(); requestAnimationFrame(go);
}
A.wcdraw = el => wcKeepScroll(() => { const W = WK.wc; if (el && el.dataset.v === 'all') wcDrawAll(); else { W.drawn = Math.min(W.drawLog.length, W.drawn + 1); if (wcDrawDone()) wcDrawComm(); } autosave(); render(); });
A.wcsim = el => {
  wcMig(); const v = el && el.dataset ? el.dataset.v : 'all', W = WK.wc;
  WC_QUIET = true;
  try {
    wcDrawAll(); if (!W.fp2) wcFP2();
    const day0 = W.seq[W.k] && W.seq[W.k].day; let g = 0;
    const halt = () => W.seq[W.k] && W.seq[W.k].t === 'pick' && W.picks && wcPickNow() && wcPickMine(wcPickNow());
    do { wcSimOne(); } while (WK.wc && WK.stage === 'wbreak' && !halt() && g++ < 60 && (v === 'all' || (v === 'day' && W.seq[W.k] && W.seq[W.k].day === day0)));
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
    const h = `🏆 WORLD CUP · ${it.t === 'heat' ? `GROUP ${WC_G[it.g]} · HEAT ${it.h}/${wcLastH()}` : it.t === 'lcq' ? 'LAST CHANCE QUALIFIER' : it.t === 'sd' ? '⚡ SUDDEN DEATH · ' + WC_KON[it.key].toUpperCase() : WC_KON[it.key].toUpperCase() + ' · ' + RACE.cars.map(c => `${esc(c.d.code)} (${wcTag(c.d.id)})`).join(' v ')} · LAP ${lap}/${RACE.laps}`;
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
  let html = `<div class="wc-avh">${it.t === 'sd' ? '⚡ SUDDEN DEATH · ONE FLYING LAP' : `BEST AVERAGE · ${nT} TIMED LAPS`}${RACE.wcRFd ? ' · 🚩 RESET' : ''}</div>` + (it.t === 'lcq' ? (b => b && b.avg != null ? `<div class="wc-avr wc-bm"><span>⚑</span><i></i><b>${esc(wcEnt(b.id).d.code)}</b><em>${fmtTime(b.avg)}</em><small>P8 benchmark — beat it for the QF</small><small></small></div>` : '')(wcBench()) : '') + rk.map(({ c, s }, i) => {
    const lc = lead.cnt != null ? lead.cnt : lead.valid, sc = s.cnt != null ? s.cnt : s.valid;
    const gap = i === 0 || s.avg == null || lead.avg == null ? '' : sc < lc ? `${lc - sc}L` : '+' + (s.avg - lead.avg).toFixed(3);
    const st = c.out ? 'OUT' : c.laps < 1 ? 'OUT LAP' : c.finished ? '✓' : `T${Math.min(nT, Math.max(1, c.laps))}`;
    return `<div class="wc-avr${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}${wcGK(c.d.id) ? ' 🗡' : ''}</b><em>${s.avg != null ? fmtTime(s.avg) : '—'}</em><small>${gap}</small><small class="st">${st}${c.wcJoker && c.laps >= c.wcJoker ? ' 🃏' : ''}${c.wcWasDirty ? ' 💨' : ''}</small></div>`;
  }).join('');
  if (wcKOr(RACE) && RACE.cars.length === 2) html += wcVirt(RACE);
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
// the cat-and-mouse graphic: the gap on the clock over the laps both have run, and the gap once both Jokers are paid
function wcVirt(R) {
  const [A, B] = R.cars, sa = wcStat(R, A), sb = wcStat(R, B), ok = x => !x.del && !x.neu && !x.str;
  const la = sa.laps.filter(ok), lb = sb.laps.filter(ok), k = Math.min(la.length, lb.length);
  const strip = (c, s) => `<div class="wc-vs"><b>${esc(c.d.code)}</b>${Array.from({ length: s.n }, (_, i) => { const x = s.laps[i], plan = (c.wcJokPlan || 0) - 1 === i + 1, o = (c === A ? sb : sa).laps[i];
    const cls = !x ? (plan ? 'jp' : '') : x.neu ? 'neu' : x.str ? 'str' : x.del ? 'del' : x.jk ? 'jk' : o && ok(o) && !o.jk && x.t < o.t ? 'win' : '';
    return `<span class="${cls}" title="T${i + 1}${x ? ' ' + fmtTime(x.t) : ''}${plan && !x ? ' · Joker planned' : ''}">${x && x.jk ? '🃏' : plan && !x ? '🃏' : i + 1}</span>`; }).join('')}</div>`;
  if (!k) return `<div class="wc-virt">${strip(A, sa)}${strip(B, sb)}<div class="wc-vt dk-mut">Jokers: ${esc(A.d.code)} T${(A.wcJokPlan || 1) - 1} · ${esc(B.d.code)} T${(B.wcJokPlan || 1) - 1}</div></div>`;
  const sum = (L, n) => L.slice(0, n).reduce((s, x) => s + x.t, 0), ta = sum(la, k), tb = sum(lb, k);
  const owe = (c, L) => L.slice(0, k).some(x => x.jk) ? 0 : WC_JOKER;   // the Joker still to come
  const clk = tb - ta, vir = (tb + owe(B, lb)) - (ta + owe(A, la));
  const say = (d, what) => Math.abs(d) < 0.0005 ? `${what}: dead level` : `${what}: <b>${esc((d > 0 ? A : B).d.code)}</b> by ${Math.abs(d).toFixed(3)} s`;
  const pend = [A, B].filter(c => !(c === A ? la : lb).slice(0, k).some(x => x.jk)).map(c => `${esc(c.d.code)} T${(c.wcJokPlan || 1) - 1}`);
  return `<div class="wc-virt">${strip(A, sa)}${strip(B, sb)}<div class="wc-vt">⏱ ${say(clk, `On the clock (${k} lap${k > 1 ? 's' : ''})`)}</div><div class="wc-vt v">🃏 ${say(vir, 'After both Jokers')}${pend.length ? ` <small class="dk-mut">(still to come: ${pend.join(', ')})</small>` : ''}</div></div>`;
}
// ---------- the hub between sessions ----------
function wcRowName(id, extra = '', short) {
  const e = wcEnt(id); if (!e) return '<span class="dk-mut">—</span>';
  return `<span class="wc-nm${isMine(e) ? ' me' : ''}" style="--tc:${e.t.color}" title="${esc(e.d.name)} · ${esc(e.t.name)}"><i></i>${esc(e.d.code)}${short ? '' : `<small>${esc(e.d.name)}</small>`}${extra}</span>`;
}
function wcGroupCard(g) {
  const W = WK.wc, rows = wcTable(g).filter(r => wcShown(r.id)), done = wcGroupsDone(), n = W.groups[g].length, nh = wcLastH();
  const cell = (r, h) => { const x = r.hp[h]; if (x && x.flaw && W.v2) return `<td class="wc-dnf" title="Design Flaw: forced DNF">DNF⚙<b>0</b></td>`; if (W.elim[r.id] && W.elim[r.id] < h + 1) return '<td class="wc-out">OUT</td>'; if (!x) return '<td class="dk-mut">·</td>'; return `<td class="${x.out ? 'wc-dnf' : ''}" title="${x.out ? esc(String(x.out)) : 'P' + x.pos}">${x.out ? 'DNF' : 'P' + x.pos}<b>${x.pts}</b></td>`; };
  return `<div class="wc-grp"><div class="wc-gh"><span class="wc-gl">${WC_G[g]}</span>Group ${WC_G[g]}<span class="dk-mut">${n} cars · ${Array.from({ length: n }, (_, i) => wcPts(n, i + 1)).join('-')}</span></div>
    <table class="dkfp wc-t"><thead><tr><th>#</th><th class="l">Driver</th>${Array.from({ length: nh }, (_, i) => `<th>H${i + 1}</th>`).join('')}<th class="ra">Pts</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${W.lcq && W.lcq.bump === r.id ? 'wc-bump' : W.lcq && W.lcq.w === r.id ? 'wc-q' : i < 2 ? (done ? 'wc-q' : 'wc-qp') : i === 2 && wcHasLcq() && !W.elim[r.id] ? 'wc-lc' : ''}" data-prof="${r.id}"><td class="pos">${i + 1}</td><td class="l">${wcRowName(r.id, `<em>S${r.seed}</em>${wcGKBadge(r.id)}`, true)}</td>${Array.from({ length: nh }, (_, h) => cell(r, h)).join('')}<td class="ra wc-pts">${r.pts}</td></tr>`).join('')}</tbody></table></div>`;
}
function wcKOBox(key) {
  const W = WK.wc, m = W.ko[key], [a, b] = m ? [m.a, m.b] : wcPair(key), live = W.seq[W.k] && W.seq[W.k].key === key;
  const line = (id, s) => { if (!id) return `<div class="wc-kl tbd"><span class="dk-mut">${key.startsWith('QF') && W.v2 ? (s === 0 ? `Group winner #${WC_QFI[key] + 1}` : `#${WC_QFI[key] + 1}'s pick`) : key.startsWith('QF') ? { QF1: ['A1', 'B2'], QF2: ['C1', 'D2'], QF3: ['B1', 'A2'], QF4: ['D1', 'C2'] }[key][s] : { SF1: ['Winner QF1', 'Winner QF2'], SF2: ['Winner QF3', 'Winner QF4'], BR: ['Loser SF1', 'Loser SF2'], F: ['Winner SF1', 'Winner SF2'] }[key][s]}</span></div>`;
    const win = m && m.w === id, fd = W.fdie[id];
    return `<div class="wc-kl ${win ? 'w' : m ? 'l' : ''}">${wcRowName(id, ` <em>${wcTag(id)}</em>${wcGKBadge(id)}`)}${m && m.sd && m.sd[id] !== undefined ? `<span class="wc-pit" title="Sudden death lap">⚡${m.sd[id] != null ? fmtTime(m.sd[id]) : 'DNF'}</span>` : ''}${key === 'F' && fd ? `<span class="wc-die" title="${LOT_DRV[fd.r].name}">${typeof lotDie === 'function' ? lotDie(fd.r, LOT_DRV[fd.r].cls + ' sm') : fd.r}</span>` : ''}${m && m.jk && m.jk[id] ? `<span class="wc-pit" title="Joker Lap: timed lap ${m.jk[id]}">🃏T${m.jk[id]}</span>` : ''}${!m ? wcRollTxt(key, id, true) : ''}${!m && key.startsWith('QF') && wcLcqPend() && id === wcBumpId() ? `<span class="wc-risk" title="Lowest-scoring runner-up: loses this seed if the Last Chance Qualifier is won">⚠ LCQ</span>` : ''}<span class="wc-r">${m ? (m.avg && m.avg[id] != null ? `<small class="dk-mut">${fmtTime(m.avg[id])}</small> ` : '') + (win ? 'WIN' : m.gap != null ? '+' + m.gap.toFixed(3) : m.lout ? 'DNF' : '') : ''}</span></div>`; };
  const pend = !m && W.kop && W.kop[key];
  return `<div class="wc-ko ${live ? 'live' : ''} ${key === 'F' ? 'fin' : ''}"><div class="wc-kh">${WC_KON[key]}${pend ? ' · ⚡ SUDDEN DEATH' : ''}${key.startsWith('QF') && W.v2 && W.picks && W.picks.ch[a] ? ` · ${{ dodge: '🧊 dodge', callout: '📣 call-out', player: '🎯 pick', last: '' }[(W.picks.log.find(x => x.w === a) || {}).how] || ''}` : ''}</div>${line(a, 0)}${line(b, 1)}</div>`;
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
  return `<div class="wc-dice">🎲 ${flaw.length ? `<b>Design Flaw:</b> ${flaw.join(', ')} ${W.v2 ? ' — a forced DNF in Heat 1 (0 mini-points); Heat 2 and the LCQ are still open.' : ' — a mechanical DNF in Heat 1 or 2 puts that car out of the group stage.'}` : 'No constructor rolled a Design Flaw this weekend.'}${fd ? `<div style="margin-top:4px"><b>Grand Final form die:</b> ${fd}</div>` : ''}</div>`;
}
function wcLcqBox() {
  const W = WK.wc; if (!wcHasLcq() || (W.lcq && W.lcq.skip)) return '';
  const done = !!W.lcq, ids = done ? W.lcq.order : wcLcqIds(), steal = done && !!W.lcq.w;
  const bm = done ? (W.lcq.risk ? { id: W.lcq.risk, avg: W.lcq.target } : null) : wcBench();
  const k = W.seq.findIndex(x => x.t === 'lcq'), R = W.res[k], live = W.seq[W.k] && W.seq[W.k].t === 'lcq';
  const rows = ids.length ? ids.map((id, i) => { const r = R && R.rows.find(x => x.id === id), cls = 8 + i + (steal ? 0 : 1);
    return `<div class="wc-kl ${done ? (i === 0 && steal ? 'w' : 'l') : ''}">${wcRowName(id, ` <em>${wcGTag(id)}</em>`)}<span class="wc-r">${r && r.avg != null ? `<small class="dk-mut">${fmtTime(r.avg)}</small> ` : ''}${done ? (i === 0 && steal ? '→ QF' : (r && r.out ? 'DNF · ' : '') + 'P' + cls) : ''}</span></div>`; }).join('')
    : `<div class="wc-kl tbd"><span class="dk-mut">The four 3rd-place finishers (A3 · B3 · C3 · D3)</span></div>`;
  const bmTxt = bm ? `<b>${esc(wcEnt(bm.id).d.code)}</b> (${wcGTag(bm.id)})${bm.avg != null ? `, best heat average ${fmtTime(bm.avg)}` : ''}` : '';
  return `<h3 class="grp-h">Saturday evening · Last Chance Qualifier</h3><div class="wc-ko wc-lcq ${live ? 'live' : ''}"><div class="wc-kh">${WC_LCQ_LAPS} timed laps · best average · the winner must beat P8's best heat average to take the seed · P9 2 pts · P10 1 pt</div>${rows}
    ${bm ? `<div class="wc-lcqn">${!done ? `⚑ Benchmark — P8: ${bmTxt}. The LCQ winner takes the seed only with a faster average.` : steal ? `🎟 ${esc(wcEnt(W.lcq.w).d.code)} beat the benchmark (${fmtTime(W.lcq.wAvg)}) and takes the quarterfinal seed of ${bmTxt}, who is out of Sunday's knockouts.` : `🛡 ${W.lcq.cand ? esc(wcEnt(W.lcq.cand).d.code) : 'The winner'} missed the benchmark${W.lcq.wAvg != null ? ` (${fmtTime(W.lcq.wAvg)})` : ''}: ${bmTxt} keeps the quarterfinal seed. The LCQ is classified P9–P${8 + ids.length}.`}</div>` : ''}</div>`;
}
function wcDrawBox() {   // Thursday night: the live pot draw
  const W = WK.wc, shown = W.drawLog.slice(0, W.drawn), last = shown[shown.length - 1];
  return `<div class="wc-ceremony"><div class="wc-ch">🎱 Group Draw — Thursday night <span class="dk-mut">${W.drawn}/${W.drawLog.length} balls</span><span class="sp"></span><button data-a="wcdraw" data-v="all">Draw the rest</button><button class="pri" data-a="wcdraw">🎱 Draw the next ball</button></div>
    <div class="wc-pots">${W.pots.map((pot, p) => `<div class="wc-pot"><b>Pot ${p + 1}</b><small>seeds ${p * 4 + 1}–${p * 4 + pot.length}</small>${pot.map(id => { const d = shown.find(x => x.id === id); return `<div class="wc-ball ${d ? 'out' : ''}">${wcRowName(id, d ? ` <em>→ ${WC_G[d.g]}</em>` : ` <em>S${W.seed[id]}</em>`, true)}</div>`; }).join('')}</div>`).join('')}</div>
    ${last ? `<div class="wc-lastball">${esc(wcEnt(last.id).d.name)} is drawn into <b>Group ${WC_G[last.g]}</b></div>` : ''}</div>`;
}
function wcPickBox() {   // Saturday night: the Winner's Choice
  const W = WK.wc; if (!W.v2 || !wcGroupsDone() || wcLcqPend()) return '';
  const P = W.picks, order = P ? P.order : wcWinners(), cur = P ? wcPickNow() : order[0], mine = cur && wcPickMine(cur), av = P ? wcAvail() : wcPool();
  const opp = id => { const b = wcBestOf(id); return `<span class="wc-opp">${wcRowName(id, ` <em>${wcTag(id)}</em>${wcGKBadge(id)}`, true)}<small class="dk-mut">${b != null ? 'best avg ' + fmtTime(b) : ''}</small></span>`; };
  return `<div class="wc-ceremony"><div class="wc-ch">🎯 Winner's Choice — Saturday night <span class="dk-mut">group winners pick their quarterfinal opponents · semis #1 v #4 · #2 v #3</span></div>
    <div class="wc-picks">${order.map((wid, i) => { const o = P && P.ch[wid], lg = P && P.log.find(x => x.w === wid), t = wcTable(W.groups.findIndex(g => g.includes(wid)))[0];
      return `<div class="wc-pk ${wid === cur ? 'on' : ''}"><b>#${i + 1}</b>${wcRowName(wid, ` <em>${wcTag(wid)}</em>`, true)}<small class="dk-mut">${t ? t.pts + ' pts' : ''}${wcBestOf(wid) != null ? ' · ' + fmtTime(wcBestOf(wid)) : ''}</small><span class="wc-pkv">${o ? `→ ${wcRowName(o, ` <em>${wcTag(o)}</em>`, true)} <small>${{ dodge: '🧊 dodge', callout: '📣 call-out', player: '🎯', last: '' }[lg && lg.how] || ''}</small>` : wid === cur ? '<i>choosing…</i>' : ''}</span></div>`; }).join('')}</div>
    ${cur ? `<div class="wc-avail"><span class="dk-mut">${mine ? `<b>Your pick</b> — choose ${esc(wcEnt(cur).d.code)}'s quarterfinal opponent:` : 'Still available:'}</span>${av.map(id => mine ? `<button class="wc-oppb" data-a="wcpick" data-d="${id}">${opp(id)}</button>` : opp(id)).join('')}</div>` : ''}</div>`;
}
function wcCommBox() {
  const W = WK.wc, c = (W.comm || []).slice(-6).reverse(); if (!c.length) return '';
  return `<div class="wc-comm"><div class="wc-ch">🎙 Commentary</div>${c.map(x => `<div class="wc-cl"><small>${(WC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>`;
}
function wcHub() {
  const W = WK.wc, t = WK.track, it = W.seq[W.k], day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  if (it && it.t === 'ko') wcRollKO(it.key);
  if (it && it.t === 'pick') wcPicksInit();
  const ids = it && it.t !== 'pick' ? wcRaceIds(it) : [];
  let step, btn, cer = '';
  if (!wcDrawDone()) {
    step = `<b>Thursday night:</b> ${esc(WK.grid[0] ? WK.grid[0].d.name : '')} tops the seeding. The field goes into four seeded pots and each pot is drawn at random into Groups A–D.`;
    btn = `<button data-a="wcdraw" data-v="all">Draw the rest</button><button class="pri" data-a="wcdraw" data-enter="1">🎱 Draw the next ball</button>`;
    cer = wcDrawBox();
  } else if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(WK.grid[0] ? WK.grid[0].d.name : '')} tops the seeding and the pot draw has filled Groups A–D. <b>Friday</b> opens with FP2, then Group Heat 1.`;
    btn = `<button data-a="wcsim" data-v="all" title="Simulate every heat and duel">⏭ Sim the whole weekend</button><button class="pri" data-a="wcfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else if (it.t === 'pick') {
    const cur = wcPickNow(), mine = cur && wcPickMine(cur);
    step = `<b>Saturday night — Winner's Choice:</b> the group winners, ranked by mini-points then best average, pick their quarterfinal opponents from the runners-up${W.lcq && W.lcq.w ? ' and the LCQ wildcard' : ''}.`;
    btn = mine ? `<span class="dk-mut">Pick an opponent above ↑</span>` : `<button data-a="wcpick" data-v="all">Run the whole ceremony</button><button class="pri" data-a="wcpick" data-enter="1">Reveal #${W.picks.order.indexOf(cur) + 1}'s pick →</button>`;
  } else {
    const last = W.k > 0 && W.seq[W.k - 1].day !== it.day;
    step = `${last ? `<b>${WC_DAYN[it.day]}</b> — ` : ''}Next: <b>${wcLabel(it)}</b> · 1 out lap + ${wcTimedOf(it)} timed lap${wcTimedOf(it) > 1 ? 's' : ''} · ${it.t === 'heat' ? ids.length + ' cars' + (W.v2 && it.h > 1 ? ' · reverse grid of Heat 1' : '') : it.t === 'lcq' ? ids.map(id => esc(wcEnt(id).d.code) + ' (' + wcGTag(id) + ')').join(', ') + (b => b ? ' — the winner takes ' + esc(wcEnt(b.id).d.code) + '’s quarterfinal seed only by beating ' + (b.avg != null ? fmtTime(b.avg) : 'their best heat average') : '')(wcBench()) : ids.map(id => `${esc(wcEnt(id).d.code)} (${wcTag(id)})${wcGKBadge(id)}`).join(' v ')}${it.t === 'ko' && WK.wc.roll && WK.wc.roll[it.key] ? ` · 🎲 d10: ${ids.map(id => `${esc(wcEnt(id).d.code)} ${wcRollTxt(it.key, id)}`).join(' · ')}` : ''}${it.t === 'sd' ? ' · ⚡ within a tenth on average — one flying lap decides it' : ''}${it.key === 'F' && it.t === 'ko' ? ' · the finalists have rolled a fresh form die' : ''}`;
    btn = `<button data-a="wcsim" data-v="one">Sim this ${it.t === 'heat' ? 'heat' : it.t === 'lcq' ? 'LCQ' : it.t === 'sd' ? 'shootout' : 'duel'}</button><button data-a="wcsim" data-v="day">Sim the rest of ${WC_DAYN[it.day]}</button><button data-a="wcsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="startrace" data-enter="1">Form up ${wcLabel(it)} →</button>`;
  }
  const fp2 = W.fp2 && WK.fp[WK.fp.length - 1];
  const side = !W.fp2 ? `<div class="wc-side"><h3 class="grp-h">Seeding (one lap)</h3>${WK.grid.map((e, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(e.d.id)} <em>${wcShown(e.d.id) ? wcTag(e.d.id) : 'Pot ' + (Math.floor(i / 4) + 1)}</em></div>`).join('')}</div>`
    : fp2 && W.k === 0 ? `<div class="wc-side"><h3 class="grp-h">FP2 (Friday)</h3>${fp2.slice(0, 12).map((r, i) => `<div class="wc-sd">${i + 1}. ${wcRowName(r.e.d.id)} <span class="dk-mut">${r.t != null ? fmtTime(r.t) : ''}</span></div>`).join('')}</div>` : '';
  const nh = wcLastH(), satL = W.v2 ? "Heat 2 · LCQ · Winner's Choice" : 'Heats 2 & 3 · LCQ';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🏆 World Cup Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${WC_DAYN[day].toUpperCase()} · ${W.k}/${W.seq.length} SESSIONS RUN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${wcDiceNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${WC_DAYN[d]}<small>${{ Thu: 'FP1 · Seeding · Draw', Fri: 'FP2 · Heat 1', Sat: satL, Sun: 'Knockouts' }[d]}</small></span>`).join('')}</div>
  ${cer}${wcCommBox()}
  <div class="wc-main"><div class="wc-groups">${[0, 1, 2, 3].map(wcGroupCard).join('')}</div>${side}</div>
  ${wcLcqBox()}${wcPickBox()}<h3 class="grp-h">Sunday knockouts</h3>${wcBracket()}
  <div class="dk-mut wc-rules">${W.v2 ? `Every session is decided by <b>best average lap</b>: one out lap, then timed laps with every car on track together (more valid laps first, then the lower average, then the best lap; laps deleted for track limits do not count). Pit stops are banned except emergencies. <b>Heat 1</b> (Friday): ${WC_TL.h12} timed laps from the seeding order. <b>Heat 2</b> (Saturday): ${WC_TL.h3} timed laps on the reverse grid of Heat 1, with the Tyre Cliff (tyre management 85+ safe · 70–84 from lap 10 · 55–69 from lap 8 · under 55 from lap 7; the out lap is lap 1). A Lottery Design Flaw is a forced DNF in Heat 1. Top two of each group go through; the 3rd-place finishers run an ${WC_LCQ_LAPS}-lap Last Chance Qualifier — the winner takes P8's seed only by beating P8's best heat average. Then the Winner's Choice: group winners #1, #2 and #3 pick their quarterfinal opponents; semis are #1 v #4 and #2 v #3. Duels: ${wcDuelLaps} timed laps with a compulsory Joker Lap (+${WC_JOKER} s) on the timed lap a d10 rolls; the trailing car can push in dirty air (0.3 s quicker, double the lock-up and overheating risk) or back off to cool (0.2 s, no risk). A duel within 0.100 s on average goes to a one-lap Sudden Death. A severe lock-up, mechanical failure or overheating in Heat 2 or a duel brings a Red Flag reset: the ruined lap is struck and the next lap neutralised. Drivers seeded 13th or lower who reach the quarterfinals are Giant-Killers: +2 Racecraft & Consistency for each round they survive.` : 'Three-heat World Cup weekend (drawn before the update): the earlier rules apply.'}</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!wcDrawDone() ? 'draw the next ball' : !W.fp2 ? 'run FP2' : it && it.t === 'pick' ? 'reveal the next pick' : 'form up the next session'}.</span><span class="sp"></span>${btn}</div></div>`;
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
  if (it.t === 'heat') return it.h === 1 ? [0, 840 + it.g * 35] : it.h === 2 ? [1, (WK.wc.v2 ? 780 + it.g * 45 : 720 + it.g * 35)] : [1, 900 + it.g * 40];
  if (it.t === 'lcq') return [1, 1110];
  if (it.t === 'pick') return [1, 1200];
  if (it.t === 'sd') return [2, { QF1: 720, QF2: 755, QF3: 790, QF4: 825, SF1: 885, SF2: 920, BR: 980, F: 1040 }[it.key] + 20];
  return [2, { QF1: 720, QF2: 755, QF3: 790, QF4: 825, SF1: 885, SF2: 920, BR: 980, F: 1040 }[it.key]];
}
const wcDocEnd = (it, laps) => wcDocAt(it)[1] + Math.round(laps * (WK.track.base || 90) / 60) + 4;
function wcStandBody(final) {
  const W = WK.wc;
  return { kind: 'wcgroups', final, groups: W.groups.map((g, gi) => ({ g: WC_G[gi], n: g.length, nh: wcLastH(), rows: wcTable(gi).map(r => ({ id: r.id, pts: r.pts, seed: r.seed, best: r.best, elim: W.elim[r.id] || 0, hp: r.hp.slice(0, wcLastH()).map(x => x ? [x.pos, x.pts || 0, x.out ? 1 : 0, x.flaw ? 1 : 0] : null) })) })) };
}
function wcDocsSessions() {
  const W = WK.wc; if (!W || !W.groups) return;
  const S = docState(), have = k => S.list.some(d => d.key === k);
  const heatsDone = h => W.seq.every((it, k) => it.t !== 'heat' || it.h !== h || W.res[k]);
  // Thursday: the draw
  if (!have('wcdraw') && wcDrawDone()) {
    const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
    docAdd('wcdraw', 'World Cup Group Draw', 'Group Draw', -1, 960 + 60 + rint(40, 60), { kind: 'wcdraw', pots: W.v2 ? W.pots.map(p => p.slice()) : null, order: W.v2 ? W.drawLog.map(x => [x.id, x.g]) : null, groups: W.groups.map((g, gi) => ({ g: WC_G[gi], rows: g.map(id => ({ id, seed: W.seed[id], t: qt.get(id) })) })) });
  }
  W.seq.forEach((it, k) => {
    const R = W.res[k]; if (!R) return;
    if (it.t === 'pick') {
      if (W.picks && !have('wcpick')) docAdd('wcpick', "Decision - Winner's Choice Quarterfinal Draw", 'Knockout Draw', 1, 1200 + rint(20, 35), { kind: 'wcnote', title: "Winner's Choice - Quarterfinal Draw", lines: [
        'The group winners, ranked by mini-points and then best average, chose their quarterfinal opponents in turn from the group runners-up' + (W.lcq && W.lcq.w ? ' and the Last Chance Qualifier winner.' : '.'),
        ...W.picks.log.map(x => { const a = wcEnt(x.w), b = wcEnt(x.o); return `#${x.n} ${a ? a.d.name : x.w} (Group ${wcGTag(x.w)}) - ${b ? b.d.name : x.o} (${wcTag(x.o)})${x.how === 'last' ? ' (the remaining driver)' : ''}.`; }),
        'Semifinals: the winner of #1 v the winner of #4, and the winner of #2 v the winner of #3.'] });
      if (!have('wcko')) docAdd('wcko', 'Sunday Knockouts - Quarterfinal Line-Up', 'Knockout Draw', 1, 1200 + rint(40, 55), { kind: 'wcbracket', v2: 1, title: 'Quarterfinal Line-Up', pairs: ['QF1', 'QF2', 'QF3', 'QF4'].map(q => { const [a, b] = wcPair(q); return { key: q, name: WC_KON[q], a, b, ta: wcTag(a), tb: wcTag(b) }; }) });
      return;
    }
    if (it.t === 'lcq' && !R.rows.length) return;
    const key = it.t === 'heat' ? 'wch' + k : it.t === 'lcq' ? 'wclcq' : it.t === 'sd' ? 'wcsd' + it.key : 'wck' + it.key, end = wcDocEnd(it, R.laps), day = wcDocAt(it)[0];
    if (!have(key)) {
      docAdd(key, `${it.t === 'heat' ? `Group ${WC_G[it.g]} Heat ${it.h}` : wcLabel(it)} Classification`, 'Timing Sheet', day, end + rint(3, 7),
        { kind: 'wcrace', label: it.t === 'heat' ? `Group ${WC_G[it.g]} - Heat ${it.h}` : wcLabel(it), ko: it.t === 'ko', sd: it.t === 'sd' ? 1 : 0, lastH: wcLastH(), rf: R.rf ? { id: R.rf.id, why: R.rf.why, lap: R.rf.lap } : null, lcq: it.t === 'lcq' ? 1 : 0, steal: it.t === 'lcq' && W.lcq && !W.lcq.w ? 0 : 1, bm: it.t === 'lcq' && W.lcq && W.lcq.risk ? { id: W.lcq.risk, t: W.lcq.target } : null, heat: it.h || 0, n: it.t === 'heat' ? W.groups[it.g].length : 2, laps: R.laps, fl: R.fl,
          tln: R.laps - 1, rows: R.rows.map(r => ({ id: r.id, pos: r.pos, laps: r.laps, time: r.time, avg: r.avg, valid: r.valid, n: r.n, tl: r.tl, tf: r.tf || null, exc: r.exc || 0, out: r.out, best: r.best, pts: r.pts, stops: r.stops, pit: r.pit, flaw: r.flaw ? 1 : 0, jk: r.jk || null, roll: it.t === 'ko' && W.roll && W.roll[it.key] ? W.roll[it.key][r.id] || null : null, tag: it.t === 'ko' ? wcTag(r.id) : it.t === 'lcq' ? wcGTag(r.id) : '' })) });
      if (W.v2) R.rows.filter(r => r.flaw).forEach(r => { const e = wcEnt(r.id);
        docAdd('wce' + r.id, 'Decision - Design Flaw (Heat 1)', 'Decision', day, end + rint(15, 25), { kind: 'wcnote', title: 'Design Flaw - Heat 1', lines: [`Car ${e && e.d.num != null ? e.d.num : ''} - ${e ? e.d.name : r.id} (${e ? e.t.name : ''})`, 'The constructor rolled a 1 (Design Flaw) in the Lottery Draw. The car is classified DNF in Heat 1 and scores 0 mini-points.', 'The driver remains eligible for Heat 2 and, if placed third in the group, the Last Chance Qualifier.'] }); });
      if (R.rf && !have('wcrf' + k)) { const e = wcEnt(R.rf.id);
        docAdd('wcrf' + k, `Decision - Red Flag Reset (${it.t === 'heat' ? `Group ${WC_G[it.g]} Heat ${it.h}` : wcLabel(it)})`, 'Decision', day, end + rint(8, 14), { kind: 'wcnote', title: 'Red Flag / VSC Reset', lines: [`Incident: ${R.rf.why} - Car ${e && e.d.num != null ? e.d.num : ''} - ${e ? e.d.name : R.rf.id}, timed lap ${R.rf.lap - 1}.`, `The session was neutralised. ${e ? e.d.name : 'The driver'}'s timed lap ${R.rf.lap - 1} is struck from the average, and every car's following lap is neutralised and not counted.`, 'The remaining timed laps decide the session average. Struck and neutralised laps do not count against the number of valid laps.'] }); }
      if (!W.v2) R.rows.filter(r => r.flaw).forEach(r => { const e = wcEnt(r.id);
        docAdd('wce' + r.id, 'Decision - Exclusion from the Group Stage (Design Flaw)', 'Decision', day, end + rint(15, 25), { kind: 'wcnote', title: 'Exclusion from the Group Stage', lines: [`Car ${e && e.d.num != null ? e.d.num : ''} - ${e ? e.d.name : r.id} (${e ? e.t.name : ''})`, `Retired with a mechanical failure in Heat ${it.h} (${r.out}). The constructor rolled a 1 (Design Flaw) in the pre-weekend Lottery Draw, so the car cannot be repaired for the remaining group heats.`, 'The driver keeps the points already scored and is classified on group points.'] }); });
    }
    if (it.t === 'heat' && it.h === 1 && it.g === 3 && heatsDone(1) && wcLastH() > 1 && !have('wcs1')) docAdd('wcs1', 'Group Standings after Heat 1', 'Group Standings', 0, end + rint(25, 35), wcStandBody(false));
    if (it.t === 'heat' && it.h === wcLastH() && it.g === 3 && heatsDone(wcLastH()) && !have('wcs3')) docAdd('wcs3', 'Final Group Stage Standings', 'Group Standings', 1, end + rint(25, 35), wcStandBody(true));
    if (it.t === 'lcq' && W.lcq && !W.lcq.w && W.lcq.risk && W.lcq.cand && !have('wclcqd')) {
      const a = wcEnt(W.lcq.cand), b = wcEnt(W.lcq.risk);
      docAdd('wclcqd', 'Decision - Quarterfinal Seed Retained (Last Chance Qualifier)', 'Decision', 1, end + rint(10, 18), { kind: 'wcnote', title: 'Quarterfinal Seed Retained', lines: [
        `Car ${a.d.num != null ? a.d.num : ''} - ${a.d.name} (${a.t.name}) won the Last Chance Qualifier with an average of ${W.lcq.wAvg != null ? docLap(W.lcq.wAvg) : 'no complete run'}.`,
        `The benchmark was the best heat average of Car ${b.d.num != null ? b.d.num : ''} - ${b.d.name} (${b.t.name}), Group ${wcGTag(W.lcq.risk)}, the lowest-scoring group runner-up: ${W.lcq.target != null ? docLap(W.lcq.target) : '-'}.`,
        `The benchmark was not beaten. ${b.d.name} keeps the quarterfinal seed. The Last Chance Qualifier finishers are classified P9 to P${8 + W.lcq.order.length} in their LCQ order.`] });
    }
    if (it.t === 'lcq' && W.lcq && W.lcq.w && W.lcq.bump && !have('wclcqd')) {
      const a = wcEnt(W.lcq.w), b = wcEnt(W.lcq.bump);
      docAdd('wclcqd', 'Decision - Quarterfinal Seed Reallocation (Last Chance Qualifier)', 'Decision', 1, end + rint(10, 18), { kind: 'wcnote', title: 'Quarterfinal Seed Reallocation', lines: [
        `Car ${a.d.num != null ? a.d.num : ''} - ${a.d.name} (${a.t.name}) won the Last Chance Qualifier with an average of ${docLap(W.lcq.wAvg)}, beating the benchmark of ${docLap(W.lcq.target)}.`,
        `Car ${b.d.num != null ? b.d.num : ''} - ${b.d.name} (${b.t.name}), Group ${wcGTag(W.lcq.bump)}, was the lowest-scoring group runner-up and loses the quarterfinal seed.`,
        `${a.d.name} takes that seed in Sunday's knockouts. The remaining LCQ finishers are classified P9 to P${8 + W.lcq.order.length - 1} in their LCQ order.`] });
    }
    if (!W.v2 && ((it.t === 'heat' && it.h === 3 && it.g === 3 && heatsDone(3) && !wcHasLcq()) || it.t === 'lcq') && !have('wcko')) {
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
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.pots ? 'World Cup Group Draw - Seeded Pots from the One-Lap Session' : 'World Cup Group Draw - Snake Seeding from the One-Lap Session')}
      ${B.groups.map(g => `<h4 class="fd-h4">GROUP ${g.g}</h4><table class="fd-tab fd-time"><thead><tr><th>SEED</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEEDING LAP</th></tr></thead><tbody>
      ${g.rows.map(r => `<tr><td>${r.seed}</td>${drv(E(r.id))}<td>${docLap(r.t) || 'NO TIME'}</td></tr>`).join('')}</tbody></table>`).join('')}
      <div class="fd-pens"><h4>DRAW</h4><div>${B.pots ? `Four seeded pots from the one-lap session, each drawn at random into Groups A to D. ${B.pots.map((p, i) => `Pot ${i + 1}: ${p.map(id => esc(docName(E(id).name))).join(', ')}`).join(' · ')}.${B.order ? ` Order of the draw: ${B.order.map(([id, g], i) => `${i + 1}. ${esc(docName(E(id).name))} - ${WC_G[g]}`).join(', ')}.` : ''}` : 'Group A: seeds 1, 8, 9, 16, 17… · Group B: 2, 7, 10, 15, 18… · Group C: 3, 6, 11, 14, 19… · Group D: 4, 5, 12, 13, 20…'}</div></div>${docSigs()}${foot}</div>`;
  }
  if (B.kind === 'wcrace') {
    const nT = Math.max(B.tln || 0, ...B.rows.map(r => (r.tl || []).length)), lead = B.rows[0];
    const old = !B.rows.some(r => r.avg !== undefined);   // sheets from before the average-lap format
    const tr = r => { const x = E(r.id), tl = r.tl || [];
      const cn = x => (x.valid || 0) + (x.exc || 0), dl = lead ? cn(lead) - cn(r) : 0;
      const gap = r === lead ? '' : r.avg == null || !lead || lead.avg == null ? '' : dl > 0 ? `${dl} LAP${dl > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
      // the timed laps sit five to a line: a 7-, 9- or 10-lap run takes two lines, the other columns span both
      const lc = i => { const t = tl[i], f = (r.tf || [])[i] || ''; return i >= nT ? '<td></td>' : `<td class="fd-lap${t != null && t < 0 ? ' fd-del' : ''}${f === 'n' ? ' fd-neu' : f === 's' ? ' fd-str' : ''}">${t == null ? '' : `<small>${i + 1}</small>${docLap(Math.abs(t))}`}${r.jk === i + 1 ? '<sup>J</sup>' : ''}${f === 'n' ? '<sup>N</sup>' : f === 's' ? '<sup>R</sup>' : ''}</td>`; };
      const sp = old || nT <= 5 ? '' : ' rowspan="2"', z = (k, cls) => `<td${sp}${cls ? ` class="${cls}"` : ''}>${k}</td>`;
      const head = `<td${sp}>${r.pos}</td>` + drv(x).replace(/<td/g, '<td' + sp) + (B.ko || B.lcq ? z(esc(r.tag || '')) : '');
      const tail = z(old ? r.laps : `${r.valid || 0}/${(r.n || nT) - (r.exc || 0)}`) + z(`<b>${r.out ? (r.flaw ? 'DNF - DESIGN FLAW' : 'DNF') : ''}${r.avg != null ? (r.out ? ' · ' : '') + docLap(r.avg) : ''}</b>`) + z(gap) + z(docLap(r.best)) + (B.ko ? z(r.roll ? r.roll.jk : '') : '') + z(`<b>${B.ko ? (r.pos === 1 ? 'WIN' : '') : B.lcq ? (r.pos === 1 && B.steal !== 0 ? 'TO QF' : 'P' + (7 + r.pos + (B.steal === 0 ? 1 : 0))) : r.pts || 0}</b>`);
      if (old) return `<tr>${head}${tail}</tr>`;
      if (nT <= 5) return `<tr class="fd-l1">${head}${Array.from({ length: 5 }, (_, i) => lc(i)).join('')}${tail}</tr>`;
      return `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr><tr class="fd-l2">${[5, 6, 7, 8, 9].map(lc).join('')}</tr>`; };
    const fl = B.fl ? E(B.fl.id) : null;
    const rule = 'Decided by best average lap: one out lap, then the timed laps with all cars on track together. More valid timed laps first, then the lower average, then the best timed lap. Laps deleted for track limits (struck through) do not count. Pit stops banned except for emergency repairs and weather changes.'
      + (B.rf ? ` RED FLAG / VSC RESET: ${esc(B.rf.why)} for ${esc(docName(E(B.rf.id).name))} on timed lap ${B.rf.lap - 1} - that lap is struck (R) and every car's next lap neutralised (N); neither counts.` : '')
      + (B.sd ? ' SUDDEN DEATH: the duel finished within 0.100 s on average. One out lap and one flying lap, winner takes all; no Joker Lap.' : B.ko ? ` One compulsory Joker Lap (+${WC_JOKER} s, marked J), taken on the timed lap rolled on a d10 before the duel.` : B.lcq ? ` Last Chance Qualifier for the four 3rd-place group finishers: the winner takes the quarterfinal seed of the lowest-scoring group runner-up only if their average beats that driver's best heat average${B.bm ? ` (${esc(docName(E(B.bm.id).name))}, ${docLap(B.bm.t)})` : ''}; otherwise the runner-up keeps the seed. ${B.steal === 0 ? 'The benchmark was not beaten: all LCQ finishers are classified from P9.' : 'The others are classified from P9 in this order.'}` : B.heat && B.heat === (B.lastH || 3) ? ' Tyre Cliff for cars that have not pitted: tyre management 70–84 from lap 10, 55–69 from lap 8, under 55 from lap 7 (the out lap is lap 1).' : '');
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `World Cup ${B.label} Classification - Best Average Lap - 1 Out Lap + ${nT} Timed Laps`)}
      <table class="fd-tab fd-time fd-rt fd-wcav"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th>${B.ko || B.lcq ? '<th>SEED</th>' : ''}${old ? '' : `<th colspan="5" class="fd-lapsh">TIMED LAPS${nT > 5 ? ` (1–5 · 6–${nT})` : ''}</th>`}<th>${old ? 'LAPS' : 'VALID'}</th><th>AVERAGE</th><th>GAP</th><th>BEST</th>${B.ko ? '<th>D10</th>' : ''}<th>${B.ko || B.lcq ? 'RESULT' : 'PTS'}</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table>
      ${fl ? `<h4 class="fd-h4">FASTEST LAP</h4><div class="fd-fl"><b>${fl.no}</b> <b>${esc(docName(fl.name))}</b> ${docFlag(fl.nat)} ${esc(fl.team)}<span>${docLap(B.fl.t)}</span><span>${docKmh(D.km, B.fl.t)} KM/H</span></div>` : ''}
      <div class="fd-pens"><h4>RULES</h4><div>${rule}${B.ko || B.lcq ? '' : ` Mini-points ${Array.from({ length: B.n }, (_, i) => wcPts(B.n, i + 1)).join('-')}; 0 for a retirement.`}</div></div>
      <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  }
  if (B.kind === 'wcgroups') {
    const cell = h => h ? `${h[2] ? (h[3] ? 'DNF (FLAW)' : 'DNF') : 'P' + h[0]} · ${h[1]}` : '';
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.final ? 'Final Group Stage Standings - Top Two Qualify for the Quarterfinals, Third Places to the Last Chance Qualifier' : 'Group Standings after Heat 1')}
      ${B.groups.map(g => `<h4 class="fd-h4">GROUP ${g.g}</h4><table class="fd-tab fd-time"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEED</th>${Array.from({ length: g.nh || B.nh || 3 }, (_, i) => `<th>HEAT ${i + 1}</th>`).join('')}<th>BEST HEAT</th><th>PTS</th></tr></thead><tbody>
      ${g.rows.map((r, i) => `<tr class="${B.final && i === 1 ? 'fd-cut' : ''}"><td>${i + 1}</td>${drv(E(r.id))}<td>${r.seed}</td>${r.hp.map(cell).map(c => `<td>${c}</td>`).join('')}<td>${docHMSms(r.best)}</td><td><b>${r.pts}</b>${r.elim ? ' *' : ''}</td></tr>`).join('')}</tbody></table>`).join('')}
      <div class="fd-pens"><h4>NOTES</h4><div>Ties are split by the best heat average, then the seed.${B.groups.some(g => g.rows.some(r => r.elim)) ? ' * Out of the remaining group heats after a mechanical failure (Design Flaw).' : ''}</div></div>${B.final ? docSigs() : ''}${foot}</div>`;
  }
  if (B.kind === 'wcbracket') {
    return docCover(doc, D) + `<div class="fd-page">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time"><thead><tr><th class="l">DUEL</th><th class="l">DRIVER</th><th></th><th class="l">DRIVER</th></tr></thead><tbody>
      ${B.pairs.map(p => `<tr><td class="l"><b>${esc(p.name)}</b></td><td class="l">${esc(docName(E(p.a).name))} (${esc(p.ta)})</td><td>v</td><td class="l">${esc(docName(E(p.b).name))} (${esc(p.tb)})</td></tr>`).join('')}</tbody></table>
      <div class="fd-pens"><h4>FORMAT</h4><div>One-on-one duels over one out lap and ten timed laps, decided by best average lap, with one compulsory Joker Lap on the timed lap rolled on a d10. ${B.v2 ? "Pairings by the Winner's Choice. A duel within 0.100 s on average goes to a one-lap Sudden Death. Semifinals: #1 v #4 (QF1 v QF2), #2 v #3 (QF3 v QF4)." : 'Semifinals: QF1 v QF2, QF3 v QF4.'} The semifinal losers race the Bronze Duel for P3; the winners the Grand Final.</div></div>${docSigs()}${foot}</div>`;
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
