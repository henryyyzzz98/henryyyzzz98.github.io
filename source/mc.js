// ===================== MasterChef Grand Prix (weekend format, chosen in the Season Planner) =====================
// Every challenge is decided by best average lap (one out lap, then timed laps, all active cars together); pit stops
// are banned except emergencies and weather changes.
// Thursday FP1 + Taste-Test Qualifying (one flying lap; pole earns the Mystery Box Veto) · Friday FP2 + the Mystery Box
// (6 laps, all cars, three random setup constraints; the bottom are eliminated so that 16 remain, the top 3 skip to the
// Immunity Pin and the winner picks Saturday's Core Ingredient) · Saturday AM the Invention Test (7 laps, +50% weight on
// the Core Ingredient; top 9 safe, bottom 4 handed Black Aprons) · Saturday Mid the Immunity Pin Challenge (3 laps, the
// Mystery Box top 3 against the Pro Benchmark) · Saturday PM the Black Apron Pressure Test (8 laps, Consistency and Tyre
// Management, doubled mistakes, a Tyre Cliff on laps 6–8; 2 survive) · Sunday the Two-Course Grand Finale (14 finalists:
// Course 1, 6 laps of sprint pace, then P11–P14 are cut unless the Immunity Pin is played; Course 2, 6 laps of
// endurance, classified on the 12-lap aggregate average). Points 25–18–15–12–10–8–6–4–2–1.
const MC_TL = { mb: 6, inv: 7, pin: 3, pt: 8, c1: 6, c2: 6 };
const MC_NAME = { mb: 'The Mystery Box', inv: 'The Invention Test', pin: 'Immunity Pin Challenge', pt: 'Black Apron Pressure Test', c1: 'Grand Finale · Course 1', c2: 'Grand Finale · Course 2' };
const MC_DAYN = { Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const MC_STATN = { pace: 'Pace', cons: 'Consistency', tyre: 'Tyre Management', wet: 'Wet Weather', craft: 'Racecraft', aero: 'Aero', chassis: 'Chassis', power: 'Power', rel: 'Reliability' };
let MC_QUIET = false, MC_SAYING = false, MC_ARCH = false;
const mcPossible = () => !!(G && G.timeline);
function isMC(G0, i) {
  if (!G0 || !G0.timeline) return false;
  if ((typeof dkAcad === 'function' && dkAcad(G0)) || (G0.regs && G0.regs.format === 'exempt')) return false;
  const r = G0.cr || {};
  return Array.isArray(r.mcR) && G0.sprPlanY === G0.year && r.mcR.includes(i + 1);
}
isAR = (function (prev) { return function (G0, i) { if (isMC(G0, i)) return false; return prev.apply(this, arguments); }; })(isAR);
isCC = (function (prev) { return function (G0, i) { if (isMC(G0, i)) return false; return prev.apply(this, arguments); }; })(isCC);
isWC = (function (prev) { return function (G0, i) { if (isMC(G0, i)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (isMC(G0, i)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (isMC(G0, i)) return false; return prev.apply(this, arguments); }; })(isSprintRound);
const mcOn = () => !!(WK && WK.mc);
const mcQ = () => mcOn() && WK.stage === 'quali';
const mcEnt = id => WK.entries.find(e => e.d.id === id);
const mcCode = id => { const e = mcEnt(id); return e ? e.d.code : id; };
const mcNm = id => { const e = mcEnt(id); return e ? bcName(e) : id; };
const mcTeam = id => { const e = mcEnt(id); return e ? e.t.name : ''; };
const mcMine = id => { const e = mcEnt(id); return !!(e && isMine(e)); };
const mcDice = () => !MC_ARCH && typeof lotOn === 'function' && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;
const mcYips = id => mcDice() && G.lot.last.eff.d && G.lot.last.eff.d[id] && G.lot.last.eff.d[id].r === 1;
const mcSix = id => { const e = mcEnt(id); return !!(e && mcDice() && G.lot.last.eff.t && G.lot.last.eff.t[e.t.id] && G.lot.last.eff.t[e.t.id].r === 6); };
// a driver's or car's rating (works for a live car and for an entry)
function mcSt(x, k) {
  if (!x) return 75; const d = x.d, t = x.t;
  if (k === 'aero') return t.aero || 80; if (k === 'chassis') return t.chassis || 80; if (k === 'rel') return t.rel || 80;
  if (k === 'power') { try { return teamPower(G, t) || 80; } catch (e) { return 80; } }
  return d[k] || 75;
}
const mcSt0 = (id, k) => mcSt(mcEnt(id), k);

// ---------- the Mystery Box constraints (seconds on a 90 s lap; relative to the field's average rating) ----------
const MC_CON = [
  { id: 'hdf', g: 'aero', ic: '🪽', name: 'High Downforce', desc: 'rewards Aero, blunts Power on the straights', up: ['aero'], dn: ['power'], fx: (r, T, c) => 0.25 - r('aero') * 0.03 + r('power') * 0.015 },
  { id: 'ldr', g: 'aero', ic: '💨', name: 'Low Drag · Aero Cap', desc: 'rewards Power; Aero above 85 is capped', up: ['power'], dn: ['aero'], fx: (r, T, c) => -0.1 - r('power') * 0.03 + Math.max(0, mcSt(c, 'aero') - 85) * 0.04 },
  { id: 'hard', g: 'tyre', ic: '⚪', name: 'Hard Tyres', desc: 'slow and slippery: rewards Consistency', up: ['cons'], fx: (r, T, c) => 0.5 - r('cons') * 0.025 },
  { id: 'soft', g: 'tyre', ic: '🔴', name: 'Soft Tyres', desc: 'fast, but they fade from lap 3 unless Tyre Management is high', up: ['tyre'], fx: (r, T, c) => -0.4 + (T >= 3 ? 0.1 * (T - 2) * clamp((95 - mcSt(c, 'tyre')) / 20, 0.2, 1.5) : 0) },
  { id: 'lean', g: 'fuel', ic: '⛽', name: 'Lean Fuel', desc: 'half the Power advantage; rewards Chassis', up: ['chassis'], dn: ['power'], fx: (r, T, c) => 0.35 + r('power') * 0.015 - r('chassis') * 0.02 },
  { id: 'rich', g: 'fuel', ic: '🔥', name: 'Rich Mixture', desc: 'more Power, more heat: overheating risk under 80 Reliability', up: ['power'], fx: (r, T, c) => -0.2 - r('power') * 0.02 },
  { id: 'bal', g: 'bal', ic: '🧱', name: 'Heavy Ballast', desc: 'rewards Racecraft', up: ['craft'], fx: (r, T, c) => 0.6 - r('craft') * 0.025 },
  { id: 'bias', g: 'brk', ic: '🛑', name: 'Rearward Brake Bias', desc: 'twice the lock-ups; rewards Consistency', up: ['cons'], fx: (r, T, c) => 0.15 - r('cons') * 0.015 },
  { id: 'stiff', g: 'susp', ic: '🪨', name: 'Stiff Suspension', desc: 'rewards Chassis', up: ['chassis'], fx: (r, T, c) => 0.2 - r('chassis') * 0.03 }
];
const MC_CB = Object.fromEntries(MC_CON.map(x => [x.id, x]));
const mcConName = id => MC_CB[id] ? MC_CB[id].name : id;
function mcDrawCons(n, keep) {
  const out = (keep || []).slice(), used = new Set(out.map(id => MC_CB[id].g));
  const pool = MC_CON.filter(x => !used.has(x.g) && !out.includes(x.id));
  while (out.length < n && pool.length) { const x = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; if (used.has(x.g)) continue; used.add(x.g); out.push(x.id); }
  return out;
}
// the Pole's veto: a constraint that cuts its strongest rating (≥ 88) or leans on its weakest (< 70)
function mcConflict(id, cid) {
  const C = MC_CB[cid], hi = (C.dn || []).find(k => mcSt0(id, k) >= 88), lo = (C.up || []).find(k => mcSt0(id, k) < 70);
  return hi ? { k: hi, v: mcSt0(id, hi), why: 'cuts' } : lo ? { k: lo, v: mcSt0(id, lo), why: 'leans on' } : null;
}
function mcAiVeto(id) {
  const W = WK.mc, bad = W.cons.map(cid => ({ cid, x: mcConflict(id, cid) })).filter(o => o.x);
  return bad.length ? bad.sort((a, b) => (b.x.why === 'cuts' ? b.x.v - 88 : 70 - b.x.v) - (a.x.why === 'cuts' ? a.x.v - 88 : 70 - a.x.v))[0].cid : 'keep';
}
// the Core Ingredient: play to peak strength; with two ratings within 3, a 25% chance of targeting the closest rival's weakness
function mcAiCore(id) {
  const ks = ['pace', 'cons', 'tyre'].map(k => ({ k, v: mcSt0(id, k) })).sort((a, b) => b.v - a.v);
  const tied = ks.filter(x => ks[0].v - x.v <= 3);
  if (tied.length > 1 && Math.random() < 0.25) {
    const st = standingsDrivers(G).map(d => d.id), me = st.indexOf(id), riv = st.filter(x => x !== id && mcEnt(x)).sort((a, b) => Math.abs(st.indexOf(a) - me) - Math.abs(st.indexOf(b) - me))[0];
    if (riv) return tied.slice().sort((a, b) => mcSt0(riv, a.k) - mcSt0(riv, b.k))[0].k;
  }
  return ks[0].k;
}

// ---------- Thursday: Taste-Test Qualifying (the season's qualifying rules are put back afterwards) ----------
function mcRestore() {
  const r0 = G && G.mcR0; if (!r0 || !G.rules) return;
  if (r0.quali === undefined) delete G.rules.quali; else G.rules.quali = r0.quali;
  if (r0.qfmt === undefined) delete G.rules.qfmt; else G.rules.qfmt = r0.qfmt;
  delete G.mcR0;
}
startWeekend = (function (prev) {
  return function () {
    mcRestore();
    const r = prev.apply(this, arguments);
    if (WK && isMC(G, G.round)) {
      if (WK.entries.length < 12) { toast('Too few cars for a MasterChef weekend — a standard weekend runs instead'); return r; }
      WK.mc = { k: 0, seq: [], res: {}, alive: [], out: {}, elim: [], cons: [], veto: null, pole: null, pin: null, pinUsed: null, pinPre: null, pinBonus: null, core: null, mbWin: null, top3: [], aprons: [], c2ids: [], cut: null, fp2: false, comm: [], dec: {}, cur: null, wet: null, plan0: null, lapOff: 0, fin: false };
      WK.sessions = 1;
      WK.stages = [['fp', 'FP1'], ['quali', 'Qualifying'], ['grid', 'Challenges'], ['race', 'Grand Finale'], ['results', 'Results']];
      G.mcR0 = { quali: G.rules ? G.rules.quali : undefined, qfmt: G.rules ? G.rules.qfmt : undefined };
      if (G.rules) { G.rules.quali = 'single'; G.rules.qfmt = 'wc'; }
      WK.docs = null;
      render();
    }
    return r;
  };
})(startWeekend);
render = (function (prev) { return function () { if (G && G.mcR0 && !mcQ() && !(mcOn() && WK.stage === 'fp')) mcRestore(); return prev.apply(this, arguments); }; })(render);
qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key === 'Q' && mcQ()) { I.label = 'Taste-Test Qualifying'; I.runs = 1; I.dur = WK.entries.length * 100 + 300; I.cut = 0; }
  return I;
}; })(qualiInfo);
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) { super(G0, wk, list, opts); if (mcQ()) this.mcSolo(); }
  mcSolo() {
    const gap = 100, order = this.cars.slice().reverse();
    order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; });
    this.dur = 20 + order.length * gap + this.base * 2.8;
    this.log = []; this.msg('🍳 Taste-Test Qualifying: one flying lap each. Pole earns the Mystery Box Veto; the order seeds the weekend.');
  }
}; })(QualiLive);
runQualiSession = (function (prev) { return function (G0, wk, list) {
  if (!mcQ()) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: WK.risks || {} }); let n = 0;
  while (!Q.done && n++ < 80000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
applyQualiStage = (function (prev) { return function (QS) {
  const r = prev.apply(this, arguments);
  if (mcQ() && QS === WK.Q && QS.stage > 3 && !WK.mc.seq.length) { mcRestore(); mcBuild(); }
  return r;
}; })(applyQualiStage);
function mcQTimes() {
  const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
  return qt;
}
// the weekend plan: Friday trims the field to 16 so that 14 reach Sunday (smaller grids: nobody goes on Friday)
function mcBuild() {
  const W = WK.mc, ids = WK.grid.map(e => e.d.id), qt = mcQTimes();
  W.seed = {}; ids.forEach((id, i) => W.seed[id] = i + 1);
  W.qorder = ids.slice(); W.alive = ids.slice(); W.poleT = qt.get(ids[0]) ?? null; W.pole = ids[0];
  W.mbOut = Math.max(0, ids.length - 16);
  W.nFin = Math.min(14, ids.length - 2);
  W.seq = [{ t: 'pre', n: 'box', day: 'Fri' }, { t: 'mb', day: 'Fri' }, { t: 'pre', n: 'ing', day: 'Sat' }, { t: 'inv', day: 'Sat' }, { t: 'pin', day: 'Sat' }, { t: 'pt', day: 'Sat' }, { t: 'c1', day: 'Sun' }, { t: 'c2', day: 'Sun' }];
  W.k = 0;
  mcSay('thursday_qualifying_and_veto', 'taste_test_pole', { DRIVER: mcNm(W.pole), TEAM: mcTeam(W.pole), LAP_TIME: W.poleT ? fmtTime(W.poleT) : null }, { feed: 1, day: 'Thu' });
}
const mcItemLabel = it => it.t === 'pre' ? (it.n === 'box' ? 'Mystery Box reveal' : 'Core Ingredient') : MC_NAME[it.t];
// Friday FP2, then the Mystery Box is drawn
function mcFP2() {
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  WK.fp.push(runPractice(G, WK, 2, progs)); const W = WK.mc; W.fp2 = true;
  if (!W.cons.length) W.cons = mcDrawCons(3);
}
// the reveal: the pole sitter vetoes (re-rolls) one constraint or banks the veto
function mcResolveBox() {
  const W = WK.mc, D = W.dec, p = W.pole;
  if (W.boxDone) return true;
  const v = mcMine(p) ? D.veto : mcAiVeto(p);
  if (v === undefined) return false;
  if (v && v !== 'keep' && W.cons.includes(v)) {
    const keep = W.cons.filter(x => x !== v), ug = new Set(keep.map(x => MC_CB[x].g)), pool = MC_CON.filter(x => x.id !== v && !ug.has(x.g)), nu = pool.length ? pool[Math.floor(Math.random() * pool.length)].id : v, i = W.cons.indexOf(v);
    W.cons[i] = nu; W.veto = { id: p, from: v, to: nu };
    mcSay('thursday_qualifying_and_veto', 'mystery_box_veto_used', { TEAM: mcTeam(p), DRIVER: mcNm(p), VETOED_CONSTRAINT: mcConName(v) }, { feed: 1 });
  } else {
    W.veto = { id: p, keep: 1 };
    mcSay('thursday_qualifying_and_veto', 'mystery_box_veto_saved', { TEAM: mcTeam(p), DRIVER: mcNm(p) }, { feed: 1 });
  }
  mcSay('friday_mystery_box', 'mystery_box_reveal', { CONSTRAINT_1: mcConName(W.cons[0]), CONSTRAINT_2: mcConName(W.cons[1]), CONSTRAINT_3: mcConName(W.cons[2]) }, { feed: 1 });
  W.boxDone = 1; return true;
}
function mcResolveIng() {
  const W = WK.mc, D = W.dec, w = W.mbWin;
  if (W.core) return true;
  const v = mcMine(w) ? D.core : mcAiCore(w);
  if (!v) return false;
  W.core = v; W.coreBy = w;
  mcSay('saturday_invention_test', 'core_ingredient_selected', { WINNER: mcNm(w), CORE_STAT: MC_STATN[v] }, { feed: 1 });
  return true;
}
// ---------- the sessions ----------
function mcNext() {
  const W = WK.mc; let g = 0;
  while (W.k < W.seq.length && g++ < 20) {
    const it = W.seq[W.k];
    if (it.t === 'pt' && W.aprons.length < 2) { W.res[W.k] = { skip: 1 }; W.k++; continue; }
    if (it.t === 'pin' && !W.top3.length) { W.res[W.k] = { skip: 1 }; W.k++; continue; }
    return it;
  }
  return null;
}
const mcKOf = t => WK.mc.seq.findIndex(x => x.t === t);
const mcOrder = t => { const R = WK.mc.res[mcKOf(t)]; return R && R.rows ? R.rows.map(r => r.id) : []; };
function mcIds(it) {
  const W = WK.mc, mb = mcOrder('mb');
  if (it.t === 'mb') return W.qorder.filter(id => W.alive.includes(id));
  if (it.t === 'inv') return mb.filter(id => W.alive.includes(id) && !W.top3.includes(id));
  if (it.t === 'pin') return W.top3.slice();
  if (it.t === 'pt') return mcOrder('inv').filter(id => W.aprons.includes(id));
  if (it.t === 'c1') return mb.filter(id => W.alive.includes(id));
  if (it.t === 'c2') return W.c2ids.slice();
  return [];
}
function mcWaiting() {
  const W = WK.mc, it = mcNext(); if (!it || it.t !== 'pre') return false;
  if (it.n === 'box') return !W.boxDone && mcMine(W.pole) && W.dec.veto === undefined;
  return !W.core && mcMine(W.mbWin) && !W.dec.core;
}
A.startrace = (function (prev) { return function (q) {
  if (!mcOn() || !WK.mc.seq.length || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const W = WK.mc, it = mcNext(); if (!it) return;
  if (it.t === 'pre') {
    if (!W.fp2) mcFP2();
    const ok = it.n === 'box' ? mcResolveBox() : mcResolveIng();
    if (ok) { W.res[W.k] = { pre: 1 }; W.k++; WK.stage = 'wbreak'; } else if (!q) toast(it.n === 'box' ? 'Choose a constraint to veto, or keep the box' : 'Choose the Core Ingredient first');
    if (!q) { autosave(); render(); } return;
  }
  W.cur = W.k;
  const keep = WK.grid; WK.grid = mcIds(it).map(mcEnt).filter(Boolean);
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.mc || WK.mc.cur == null) return;
  const W = WK.mc, it = W.seq[W.cur];
  race.mc = { t: it.t }; race.laps = 1 + MC_TL[it.t];
  race.rules = Object.assign({}, race.rules, { twoCompound: false });
  if (W.wet != null) {
    race.wet = race.wetTarget = W.wet;
    race.plan = (W.plan0 || []).filter(p => p.lap > W.lapOff).map(p => Object.assign({}, p, { lap: p.lap - W.lapOff }));
    race.cars.forEach(c => { if (race.wet > 0.6) c.tyre = 'W'; else if (race.wet > 0.22) c.tyre = 'I'; c.used = new Set([c.tyre]); });
  } else W.plan0 = race.plan.slice();
  race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } });
  race.mcWet0 = arWet(race);
  race.mcMean = {}; ['pace', 'cons', 'tyre', 'craft', 'wet', 'aero', 'chassis', 'power', 'rel'].forEach(k => { race.mcMean[k] = race.cars.reduce((s, c) => s + mcSt(c, k), 0) / race.cars.length; });
  race.cars.forEach(c => {
    const id = c.d.id;
    c.mcVeto = it.t === 'mb' && W.veto && W.veto.keep && W.veto.id === id;
    c.mcPinB = it.t === 'c2' && W.pinBonus === id;
  });
  race.log = [];
  const tl = MC_TL[it.t], n = race.cars.length;
  if (it.t === 'mb') {
    race.msg(`🍳 MasterChef · The Mystery Box · ${n} cars, 1 out lap + ${tl} timed laps — best average lap. ${race.mcWet0 ? 'RAIN: the constraints are washed out — Wet Weather carries 70% of the lap.' : 'Constraints: ' + W.cons.map(mcConName).join(' + ') + '.'} ${W.mbOut ? `The slowest ${W.mbOut} are eliminated; ` : ''}the top 3 go straight to the Immunity Pin Challenge.`, true);
  } else if (it.t === 'inv') {
    race.msg(`🍳 The Invention Test · ${n} cars, ${tl} timed laps. Core Ingredient: ${MC_STATN[W.core] || '—'} (+50% weight)${race.mcWet0 ? ', with Wet Weather as a mandatory co-ingredient' : ''}. The top ${n - 4} are safe; the bottom 4 get Black Aprons.`, true);
  } else if (it.t === 'pin') {
    const ref = Math.min(...race.cars.map(c => { let s = 0; for (let i = 0; i < 4; i++) s += _mc_lapTime.call(race, c, 2); return s / 4; }));
    race.mcRec = ref * 0.9925; race.mcD6 = 1 + Math.floor(Math.random() * 6); race.mcBench = race.mcRec + race.mcD6 * 0.06 * arS(race);
    W.bench = { rec: race.mcRec, d6: race.mcD6, t: race.mcBench };
    race.msg(`📌 Immunity Pin Challenge · ${race.cars.map(c => c.d.code).join(', ')} · 3 timed laps in clean air. Pro Benchmark ${fmtTime(race.mcBench)} (era track record ${fmtTime(race.mcRec)} + d6 roll of ${race.mcD6}). The fastest driver to beat it wins the Pin.`, true);
  } else if (it.t === 'pt') {
    race.msg(`🖤 Black Apron Pressure Test · ${race.cars.map(c => c.d.code).join(', ')} · 8 timed laps. Consistency and Tyre Management carry the lap; lock-ups and overheating cost double; ${race.mcWet0 ? 'rain: no Tyre Cliff, but Wet Weather under 72 means double aquaplaning losses on laps 6–8' : 'a severe Tyre Cliff on laps 6–8'}. The top 2 survive.`, true);
  } else if (it.t === 'c1') {
    race.msg(`🍽 The Grand Finale · Course 1 · ${n} finalists, 6 laps of sprint pace (Pace + Power/Aero). After lap 6, P11${n > 11 ? '–P' + n : ''} are cut — unless the Immunity Pin is played.`, true);
  } else race.msg(`🍽 The Grand Finale · Course 2 · ${n} cars, 6 endurance laps (Consistency + Tyre Management, a late Tyre Cliff). Classified on the 12-lap aggregate average.`, true);
});
// every car runs all its laps
const _mc_onLap = Race.prototype.onLap;
Race.prototype.onLap = function (c) {
  if (!this.mc) return _mc_onLap.apply(this, arguments);
  const ch = this.chequered;
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _mc_onLap.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
const _mc_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (!this.mc) return _mc_aiPit.apply(this, arguments); return wcEmergency(this, c) ? _mc_aiPit.apply(this, arguments) : null; };
const _mc_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.mc && !wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: pit stops are banned in the MasterChef Grand Prix except emergencies and weather changes`, true); return; }
  if (this.mc) { c.mcPit = c.mcPit || new Set(); c.mcPit.add(c.laps + 1); c.mcPit.add(c.laps + 2); }
  return _mc_doPit.apply(this, arguments);
};
// ---------- the average ----------
function mcLaps(R, c) {
  const L = [];
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; L.push({ t: c.cross[i] - c.cross[i - 1], lap: i - 1, pit: !!(c.mcPit && c.mcPit.has(i)), del: !!(c.p3del && c.p3del.has(i)) }); }
  return L;
}
// Course 2 is classified on the 12-lap aggregate: Course 1's laps count too
function mcPrev(id) {
  const R = WK.mc.res[mcKOf('c1')], r = R && R.rows && R.rows.find(x => x.id === id); if (!r) return [];
  return (r.tl || []).map((t, i) => ({ t: Math.abs(t), lap: i + 1, pit: (r.tf || [])[i] === 'p', del: (r.tf || [])[i] === 'd', c1: 1 }));
}
function mcStat(R, c) {
  const own = mcLaps(R, c), pre = R.mc && R.mc.t === 'c2' ? mcPrev(c.d.id) : [];
  const laps = pre.concat(own.map(x => Object.assign({}, x, { lap: x.lap + pre.length })));
  const ok = laps.filter(x => !x.pit && !x.del), sum = ok.reduce((s, x) => s + x.t, 0), exc = laps.filter(x => x.pit).length;
  const oo = own.filter(x => !x.pit && !x.del);
  return { n: R.laps - 1 + (pre.length ? MC_TL.c1 : 0), done: laps.length, valid: ok.length, cnt: ok.length + exc, avg: ok.length ? sum / ok.length : null, best: oo.length ? Math.min(...oo.map(x => x.t)) : null, laps: own, agg: !!pre.length };
}
function mcRank(R) {
  const S = new Map(R.cars.map(c => [c, mcStat(R, c)]));
  const key = s => [-(s.cnt), s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9];
  return R.cars.slice().sort((a, b) => { const x = key(S.get(a)), y = key(S.get(b)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }).map(c => ({ c, s: S.get(c) }));
}
// ---------- the lap ----------
const _mc_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _mc_lapTime.apply(this, arguments);
  if (!this.mc) return lt;
  const s = arS(this), T = lap, it = this.mc, W = WK.mc, wet = arWet(this);
  if (T < 1) return lt;   // the out lap
  if (this.mcRef == null) { const xs = this.cars.map(x => _mc_lapTime.call(this, x, 1)); this.mcRef = xs.reduce((a, b) => a + b, 0) / xs.length; }
  const ref = this.mcRef, term = (st, anchor) => ref + ((anchor || 75) - st) * 0.05 * s, rel = k => mcSt(c, k) - this.mcMean[k];
  if (it.t === 'mb') {
    if (this.mcWet0 || wet) lt = 0.3 * lt + 0.7 * term(mcSt(c, 'wet') + (c.mcVeto ? 3 : 0));
    else {
      W.cons.forEach(cid => { const C = MC_CB[cid]; lt += C.fx(rel, T, c) * s; if (mcSix(c.d.id) && C.up.some(k => k === 'aero' || k === 'power')) lt -= 0.1 * s; });
      if (c.mcVeto) lt -= 0.025 * s;   // the banked veto: +1 Consistency
    }
  } else if (it.t === 'inv') {
    const core = mcSt(c, W.core || 'pace');
    lt = this.mcWet0 || wet ? 0.2 * lt + 0.4 * term(mcSt(c, 'wet')) + 0.4 * term(core) : 0.5 * lt + 0.5 * term(core);
  } else if (it.t === 'pt') {
    lt = 0.2 * lt + 0.4 * term(mcSt(c, 'cons')) + 0.4 * term(mcSt(c, 'tyre'));
    if (!(this.mcWet0 || wet) && T >= 6) {
      lt += 0.6 * s * (T - 5) * clamp((92 - mcSt(c, 'tyre')) / 12, 0.3, 1.6);
      if (!c.mcCliff) { c.mcCliff = 1; if (c === this.cars[0] || Math.random() < 0.4) this.msg(`💥 Tyre Cliff: ${c.d.code}'s tyres start to go in the Pressure Test`, true); }
    }
  } else if (it.t === 'c1') {
    lt = 0.5 * lt + 0.25 * term(mcSt(c, 'pace')) + 0.25 * term((mcSt(c, 'aero') + mcSt(c, 'power')) / 2, 85);
  } else if (it.t === 'c2') {
    lt = wet ? 0.5 * lt + 0.25 * term(mcSt(c, 'wet')) + 0.25 * term(mcSt(c, 'cons')) : 0.5 * lt + 0.25 * term(mcSt(c, 'cons')) + 0.25 * term(mcSt(c, 'tyre'));
    if (!wet && T >= 4) {
      lt += 0.25 * s * (T - 3) * clamp((92 - mcSt(c, 'tyre')) / 15, 0.2, 1.5);
      if (T === 4 && !this.mcCliffSaid) { this.mcCliffSaid = 1; const w = this.cars.slice().sort((a, b) => mcSt(a, 'tyre') - mcSt(b, 'tyre'))[0]; if (w) mcSay('sunday_two_course_finale', 'course_2_tyre_cliff', { DRIVER: bcName(w), LAP: MC_TL.c1 + T }); }
    }
    if (c.mcPinB) lt -= 0.05 * s;   // the unused Pin: +2 Consistency
  }
  if (mcYips(c.d.id)) lt += (it.t === 'pt' ? 0.7 : 0.4) * arNoise(c.d.id, T + 1);
  if (it.t !== 'pin' && arDirty(this, c)) lt += 0.2 * s;
  return lt;
};
// mistakes: lock-ups in dirty air (doubled in the Pressure Test, and again for the Weekend Yips), heat, aquaplaning
hxChain('onLap', (race, c, n) => {
  if (!race.mc || c.out || c.finished) return;
  const it = race.mc, wet = arWet(race), W = WK.mc, T = n;
  if (n >= 1 && n < race.laps) {
    const pt = it.t === 'pt', bias = it.t === 'mb' && !race.mcWet0 && W.cons.includes('bias');
    const f = (pt ? 2 : 1) * (pt && mcYips(c.d.id) ? 2 : 1) * (bias ? 2 : 1), cons = mcSt(c, 'cons') + (c.mcPinB ? 2 : 0) + (c.mcVeto ? 1 : 0);
    const dirty = it.t !== 'pin' && arDirty(race, c), p = (dirty ? 0.035 : pt ? 0.012 : 0.004) * f * Math.max(0.1, 1 - cons / 110);
    if (Math.random() < p) {
      c.spin = rnd(1.2, 2.6) * (pt ? 2 : 1); race.msg(`😬 ${c.d.code} ${wet ? 'aquaplanes' : 'locks up'}${pt ? ' — double the cost in the Pressure Test' : ''}`, true);
      if (pt) mcSay('saturday_pressure_test', 'pressure_test_mistake', { LAP: T, DRIVER: bcName(c) }, { i: 0 });
    } else if (pt && !wet && T >= 4 && Math.random() < 0.02 * f * Math.max(0.2, (90 - mcSt(c, 'tyre')) / 20)) {
      c.spin = rnd(0.6, 1.2) * 2; race.msg(`🔥 ${c.d.code} overheats the tyres`, true); mcSay('saturday_pressure_test', 'pressure_test_mistake', { LAP: T, DRIVER: bcName(c) }, { i: 1 });
    }
    if (pt && wet && T >= 6 && mcSt(c, 'wet') < 72 && Math.random() < 0.12) { c.spin = rnd(0.8, 1.6) * 2; race.msg(`🌊 ${c.d.code} aquaplanes — double the loss (Wet Weather under 72)`, true); mcSay('weather_events', 'aquaplaning_pressure', { LAP: T, DRIVER: bcName(c) }); }
    if (it.t === 'mb' && !race.mcWet0 && W.cons.includes('rich') && mcSt(c, 'rel') < 80 && Math.random() < 0.004 * (1 + (80 - mcSt(c, 'rel')) / 5)) race.retire(c, 'Overheating (Rich Mixture)');
    if (it.t === 'c1' && n === 5) mcPinCheck(race);
  }
  mcLapComm(race, c, n);
});
// Sunday, Lap 5: a Pin holder on the bubble may play it pre-emptively
function mcPinCheck(race) {
  const W = WK.mc, h = W.pin; if (!h || W.pinUsed || W.pinPre != null) return;
  const rk = mcRank(race), i = rk.findIndex(x => x.c.d.id === h); if (i < 0) return;
  const c = rk[i].c, p11 = rk[10]; if (!(i === 8 || i === 9) || !p11) { return; }
  const gap = p11.s.avg != null && rk[i].s.avg != null ? p11.s.avg - rk[i].s.avg : 9;
  if (gap >= 0.25) return;
  const ok = mcMine(h) ? !!W.dec.pre : ((mcSt(c, 'tyre') < 80 || mcYips(h)) && Math.random() < 0.3);
  W.pinPre = ok ? 1 : 0;
  if (ok) race.msg(`📌 ${c.d.code} plays the Immunity Pin pre-emptively (P${i + 1}, ${gap.toFixed(3)} s clear of P11)`, true);
}

// ---------- a session is over ----------
function mcRows(R) {
  return mcRank(R).map(({ c, s }, i) => ({ id: c.d.id, pos: i + 1, avg: s.avg, best: s.best, valid: s.valid, cnt: s.cnt, n: s.n, out: c.out || null, agg: s.agg,
    tl: s.laps.map(x => x.pit ? -x.t : x.t), tf: s.laps.map(x => x.pit ? 'p' : x.del ? 'd' : '') }));
}
function mcEliminate(id, st, how) {
  const W = WK.mc; if (!W.alive.includes(id)) return;
  W.alive = W.alive.filter(x => x !== id); W.out[id] = st; W.elim.push({ id, st, how });
}
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.mc;
  if (!R || R.sprint || !R.mc || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const it = W.seq[W.cur], k = W.cur, rows = mcRows(R), ids = rows.map(r => r.id);
  W.res[k] = { rows, laps: R.laps, wet: !!R.mcWet0 || arWet(R), fl: R.fastest ? { id: R.fastest.c.d.id, t: R.fastest.t } : null };
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null;
  if (it.t === 'mb') {
    W.top3 = ids.slice(0, 3); W.mbWin = ids[0];
    const dns = W.alive.filter(id => !ids.includes(id)), need = Math.max(0, W.alive.length - 16);   // a grid limit: those who could not start go first
    const kk = Math.max(0, need - dns.length), ranOut = kk ? ids.slice(-kk) : [], out = ranOut.concat(dns);
    out.slice().reverse().forEach(id => mcEliminate(id, 'mb', ids.includes(id) ? 'Eliminated in the Mystery Box' : 'Did not start the Mystery Box (grid limit)'));
    W.res[k].out = out; W.res[k].top3 = W.top3.slice();
    if (R.mcWet0) { const best = R.cars.slice().sort((a, b) => mcSt(b, 'wet') - mcSt(a, 'wet'))[0]; mcSay('weather_events', 'wet_mystery_box_override', { DRIVER: best ? bcName(best) : null }, { feed: 1, i: 1 }); }
    mcSay('friday_mystery_box', 'mystery_box_top3', { DRIVER: mcNm(ids[0]), DRIVER_2: mcNm(ids[1]), DRIVER_3: mcNm(ids[2]) }, { feed: 1, i: 0 });
    ranOut.slice(-2).forEach(id => mcSay('friday_mystery_box', 'mystery_box_elimination', { DRIVER: mcNm(id), POS: ids.indexOf(id) + 1 }, { feed: 1 }));
  } else if (it.t === 'inv') {
    const na = Math.min(4, Math.max(2, ids.length - 2)); W.aprons = ids.slice(-na);
    W.res[k].aprons = W.aprons.slice();
    const r0 = rows[0]; if (r0) mcSay('saturday_invention_test', 'invention_test_safe', { DRIVER: mcNm(r0.id), CORE_STAT: MC_STATN[W.core], AVG_TIME: r0.avg != null ? fmtTime(r0.avg) : null }, { feed: 1 });
    W.aprons.forEach((id, j) => { if (j < 2 || mcMine(id)) mcSay('saturday_invention_test', 'black_apron_assigned', { DRIVER: mcNm(id), CORE_STAT: MC_STATN[W.core] }, { feed: 1 }); });
  } else if (it.t === 'pin') {
    const bench = W.bench ? W.bench.t : null, win = rows.find(r => !r.out && r.avg != null && bench != null && r.avg < bench && r.cnt === MC_TL.pin);
    W.pin = win ? win.id : null; W.res[k].pin = W.pin; W.res[k].bench = W.bench;
    const best = rows[0];
    if (win) mcSay('saturday_immunity_pin', 'immunity_pin_won', { DRIVER: mcNm(win.id), TEAM: mcTeam(win.id), AVG_TIME: fmtTime(win.avg), GAP: (bench - win.avg).toFixed(3) }, { feed: 1 });
    else mcSay('saturday_immunity_pin', 'immunity_pin_unclaimed', { PRO_AVG: bench ? fmtTime(bench) : null, DRIVER: best ? mcNm(best.id) : null, GAP: best && best.avg != null && bench ? (best.avg - bench).toFixed(3) : null }, { feed: 1 });
  } else if (it.t === 'pt') {
    const nOut = Math.min(2, Math.max(0, ids.length - 2)), out = nOut ? ids.slice(-nOut) : [];
    W.res[k].out = out;
    const surv = ids.filter(id => !out.includes(id));
    if (surv.length >= 2) mcSay('saturday_pressure_test', 'pressure_test_survival', { DRIVER_1: mcNm(surv[0]), DRIVER_2: mcNm(surv[1]) }, { feed: 1, i: 0 });
    out.slice().reverse().forEach(id => { const pos = W.alive.length; mcEliminate(id, 'pt', 'Eliminated in the Pressure Test'); mcSay('saturday_pressure_test', 'pressure_test_eliminated', { DRIVER: mcNm(id), POS: pos }, { feed: 1 }); });
  } else if (it.t === 'c1') {
    const nAdv = Math.min(10, ids.length), h = W.pin && !W.pinUsed && ids.includes(W.pin) ? W.pin : null;
    let adv = ids.slice(0, nAdv), cut = ids.slice(nAdv), bumped = null;
    const hi = h ? ids.indexOf(h) : -1;
    if (h && hi >= nAdv) {   // the Pin is played (automatically in the cut zone; pre-emptively it was already spent)
      bumped = adv[adv.length - 1]; adv = adv.slice(0, -1).concat([h]); cut = [bumped].concat(cut.filter(x => x !== h));
      W.pinUsed = W.pinPre ? 'Pre-emptive (Lap 5)' : 'Lap 6 cut';
      mcSay('sunday_two_course_finale', 'immunity_pin_played', { ORIG_POS: hi + 1, DRIVER: mcNm(h), BUMPED_DRIVER: mcNm(bumped) }, { feed: 1 });
    } else if (h && W.pinPre) W.pinUsed = 'Pre-emptive (Lap 5), not needed';
    else if (h) { W.pinUsed = 'Expired (+2 Consistency for Course 2)'; W.pinBonus = h; }
    W.c2ids = adv; W.cut = { bumped, ids: cut.slice() }; W.res[k].cut = cut.slice(); W.res[k].bumped = bumped;
    if (cut.length) mcSay('sunday_two_course_finale', 'lap_6_cut_standard', { ELIMINATED_DRIVER: mcNm(cut[cut.length - 1]), POS: ids.length }, { feed: 1, i: cut.length === 4 && !bumped ? 0 : 1 });
    cut.slice().reverse().forEach(id => mcEliminate(id, 'c1', id === bumped ? 'Bumped out by the Immunity Pin at the Lap 6 cut' : 'Cut after Course 1 (Lap 6)'));
  } else if (it.t === 'c2') {
    W.final = ids; W.k++;
    return mcFinish(R, prev);
  }
  W.k++;
  if (!mcNext()) return mcFinish(R, prev);
  WK.stage = 'wbreak'; RACE = null; autosave(); render();
}; })(finishRace);
// the final classification: the Finale order, then the Lap 6 cut, the Pressure Test and the Mystery Box
function mcClassify() {
  const W = WK.mc, out = [], used = new Set(), add = (id, how) => { if (!id || used.has(id) || !mcEnt(id)) return; used.add(id); out.push({ id, how }); };
  const FR = W.res[mcKOf('c2')];
  (W.final || []).forEach((id, i) => { const r = FR && FR.rows.find(x => x.id === id); add(id, `Grand Finale · ${i === 0 ? 'winner' : 'P' + (i + 1)}${r && r.avg != null ? ' · 12-lap avg ' + fmtTime(r.avg) : ''}${r && r.out ? ' · DNF' : ''}`); });
  const c1 = mcOrder('c1');
  if (W.cut && W.cut.bumped) add(W.cut.bumped, 'Bumped out by the Immunity Pin at the Lap 6 cut');
  W.elim.filter(x => x.st === 'c1').map(x => x.id).sort((a, b) => c1.indexOf(a) - c1.indexOf(b)).forEach(id => add(id, 'Cut after Course 1 (Lap 6)'));
  const pt = mcOrder('pt'); W.elim.filter(x => x.st === 'pt').map(x => x.id).sort((a, b) => pt.indexOf(a) - pt.indexOf(b)).forEach(id => add(id, 'Eliminated in the Pressure Test'));
  const mb = mcOrder('mb'), mi = id => mb.includes(id) ? mb.indexOf(id) : 999; W.elim.filter(x => x.st === 'mb').map(x => x.id).sort((a, b) => mi(a) - mi(b)).forEach(id => add(id, W.elim.find(x => x.id === id).how));
  W.alive.forEach(id => add(id, 'Finalist'));
  WK.entries.forEach(e => add(e.d.id, 'Did not take part'));
  return out;
}
function mcFinish(R, prev) {
  const W = WK.mc; if (W.cls) return;
  const cls = mcClassify(); W.cls = cls;
  const laps = {}, best = {};
  W.seq.forEach((x, i) => (W.res[i] && W.res[i].rows || []).forEach(r => { laps[r.id] = (laps[r.id] || 0) + (x.t === 'c2' ? MC_TL.c2 : r.n || 0) + 1; if (r.best != null && (best[r.id] == null || r.best < best[r.id])) best[r.id] = r.best; }));
  R.result = cls.map((x, i) => {
    const e = mcEnt(x.id), live = R.cars.find(c => c.d.id === x.id);
    return { pos: i + 1, c: live || { d: e.d, t: e.t, e }, id: x.id, team: e.t.id, out: null, laps: laps[x.id] || 0, time: null, grid: W.seed[x.id] || i + 1, best: best[x.id] ?? null, stops: 0, mcHow: x.how };
  });
  let fl = null; W.seq.forEach((x, i) => { const f = W.res[i] && W.res[i].fl; if (f && (!fl || f.t < fl.t)) fl = f; });
  if (fl) { const row = R.result.find(r => r.id === fl.id); if (row) R.fastest = { c: row.c, t: fl.t, lap: 0 }; }
  R.wcDone = true;
  const FR = W.res[mcKOf('c2')], a = FR && FR.rows[0], b = FR && FR.rows[1];
  if (cls[0]) mcSay('sunday_two_course_finale', 'finale_winner', { WINNER: mcNm(cls[0].id), RUNNER_UP: cls[1] ? mcNm(cls[1].id) : null, TEAM: mcTeam(cls[0].id), GAP: a && b && a.avg != null && b.avg != null ? (b.avg - a.avg).toFixed(3) : null }, { feed: 1, day: 'Sun' });
  return (prev || finishRace).apply(this, []);
}
// no pole or fastest-lap bonus point; points on the universal 25–18–15–12–10–8–6–4–2–1 scale whatever the era
if (typeof crBonus === 'function') crBonus = (function (prev) { return function (G0, race, wk) { if (wk && wk.mc) return; return prev.apply(this, arguments); }; })(crBonus);
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  if (!(wk && wk.mc && race && race.wcDone)) return out;
  try {
    const s = G0.results[G0.results.length - 1];
    s.rows.forEach(r => {
      const want = r.pos >= 1 && r.pos <= AR_PTS.length ? AR_PTS[r.pos - 1] : 0, d = want - (r.pts || 0); if (!d) return;
      r.pts = want; const D = G0.drivers[r.id]; if (D) { D.pts += d; if (D.res && D.res.length) D.res[D.res.length - 1] += d; }
      if (G0.teams[r.team]) G0.teams[r.team].pts += d;
    });
  } catch (e) { console.error('mcPoints', e); }
  return out;
}; })(applyRaceResult);
// ---------- quick-sims, skipping ----------
function mcSimOne() {
  const W = WK.mc, k0 = W.k; A.startrace(true);
  if (!RACE || !RACE.mc) return W.k !== k0;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace(); return true;
}
A.mcfp2 = () => { mcFP2(); autosave(); render(); };
A.mcsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all', W = WK.mc;
  MC_QUIET = true;
  try {
    if (!W.fp2) mcFP2();
    const it0 = mcNext(), day0 = it0 && it0.day; let g = 0;
    do { if (!mcSimOne()) break; }
    while (WK.mc && WK.stage === 'wbreak' && g++ < 40 && (v === 'all' || (v === 'day' && mcNext() && mcNext().day === day0)));
  } finally { MC_QUIET = false; }
  if (WK.mc && WK.stage === 'wbreak' && mcWaiting()) toast('Your call first — see the decision box');
  wcKeepScroll(render);
};
A.skipgp = (function (prev) { return function () {
  if (mcOn() && WK.mc.seq.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.mcsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!mcOn()) return prev.apply(this, arguments);
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'quali') { if (WK.Q.stage <= 3) A.runq(true); else A.togrid(true); }
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);
// your decisions
A.mcdec = el => {
  const D = WK.mc.dec, ty = el.dataset.k, v = el.dataset.v;
  if (ty === 'veto') D.veto = v;
  else if (ty === 'core') D.core = v;
  else if (ty === 'pre') D.pre = !D.pre;
  wcKeepScroll(() => { autosave(); render(); });
};

// ---------- the live broadcast ----------
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE || !RACE.mc || !WK.mc) return r;
    const h = `🍳 MASTERCHEF · ${esc(MC_NAME[RACE.mc.t].toUpperCase())} · ${RACE.cars.length} CARS`;
    const ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; }
    mcBoard();
  } catch (e) { }
  return r;
}; })(updateRaceUI);
function mcCutAt(R) {
  const W = WK.mc, t = R.mc.t, n = R.cars.length;
  if (t === 'mb') return W.mbOut ? [n - W.mbOut, 'ELIMINATION'] : null;
  if (t === 'inv') return [n - Math.min(4, Math.max(2, n - 2)), 'BLACK APRONS'];
  if (t === 'pt') return [Math.max(0, n - 2), 'ELIMINATED'];
  if (t === 'c1') return n > 10 ? [10, 'LAP 6 CUT'] : null;
  return null;
}
function mcBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host) return;
  let el = document.getElementById('mcsb'); if (!el) { el = document.createElement('div'); el.id = 'mcsb'; el.className = 'ar-sb mc-sb'; host.appendChild(el); }
  const R = RACE, W = WK.mc, it = R.mc, rk = mcRank(R), lead = rk[0] && rk[0].s, nT = R.laps - 1, cu = mcCutAt(R);
  const rows = rk.map(({ c, s }, i) => {
    const gap = i === 0 || s.avg == null || !lead || lead.avg == null ? '' : s.cnt < lead.cnt ? `${lead.cnt - s.cnt}L` : '+' + (s.avg - lead.avg).toFixed(3);
    const tags = [W.pin === c.d.id && !W.pinUsed ? '📌' : '', c.mcVeto ? '🛡' : '', c.mcPinB ? '📌+2' : '', it.t === 'pt' ? '🖤' : ''].filter(Boolean).join(' ');
    const bench = it.t === 'pin' && R.mcBench && (i === rk.length - 1 || (s.avg != null && s.avg < R.mcBench && !(rk[i + 1] && rk[i + 1].s.avg != null && rk[i + 1].s.avg < R.mcBench))) ? `<div class="ar-cut mc-bench">PRO BENCHMARK ${fmtTime(R.mcBench)}</div>` : '';
    return `${cu && i === cu[0] ? `<div class="ar-cut">${cu[1]}</div>` : ''}<div class="wc-avr ${cu && i >= cu[0] ? 'ar-out' : ''}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${s.avg != null ? fmtTime(s.avg) : '—'}</em><small>${gap}</small><small class="st">${c.out ? 'OUT' : c.laps < 1 ? 'OUT LAP' : c.finished ? '✓' : 'T' + Math.min(nT, c.laps)} ${tags}</small></div>${bench}`;
  }).join('');
  const sub = it.t === 'mb' ? (R.mcWet0 ? '🌧 Wet override: Wet Weather 70%' : '📦 ' + W.cons.map(mcConName).join(' · ')) : it.t === 'inv' ? `🥕 Core Ingredient: ${MC_STATN[W.core] || '—'}${R.mcWet0 ? ' + Wet Weather' : ''}` : it.t === 'pt' ? (R.mcWet0 ? '🌧 Wet: aquaplaning ×2 on laps 6–8 under 72' : '💥 Tyre Cliff laps 6–8') : it.t === 'c1' ? '⚡ Course 1: Pace + Power/Aero' : it.t === 'c2' ? '🛞 Course 2: 12-lap aggregate · Tyre Cliff laps 10–12' : `🎲 Record ${R.mcRec ? fmtTime(R.mcRec) : ''} + d6 (${R.mcD6 || ''})`;
  const html = `<div class="wc-avh">🍳 ${esc(MC_NAME[it.t].toUpperCase())} · ${nT} TIMED LAPS</div><div class="ar-rb">${esc(sub)}</div>${rows}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
// ---------- the hub between sessions ----------
function mcConChip(cid, on) { const C = MC_CB[cid]; return `<span class="mc-con ${on ? 'on' : ''}" title="${esc(C.desc)}">${C.ic} ${esc(C.name)}</span>`; }
function mcDecBox() {
  const W = WK.mc, it = mcNext(), D = W.dec, parts = [];
  if (!W.fp2) return '';
  if (it && it.t === 'pre' && it.n === 'box' && !W.boxDone) {
    const rec = mcAiVeto(W.pole);
    if (mcMine(W.pole)) parts.push(`<div class="ar-dec"><b>🛡 Mystery Box Veto</b> (${esc(mcEnt(W.pole).d.name)}, pole): re-roll one constraint, or keep the box and bank +1 Consistency (+3 Wet Weather if it rains).<div class="ar-tgts">${W.cons.map(cid => { const x = mcConflict(W.pole, cid); return `<button class="wc-jk ${D.veto === cid ? 'on' : ''}" data-a="mcdec" data-k="veto" data-v="${cid}" title="${esc(MC_CB[cid].desc)}${x ? ` — ${x.why} your ${MC_STATN[x.k]} (${Math.round(x.v)})` : ''}">Veto ${MC_CB[cid].ic} ${esc(MC_CB[cid].name)}${x ? ' ⚠️' : ''}</button>`; }).join('')}<button class="wc-jk ${D.veto === 'keep' ? 'on' : ''}" data-a="mcdec" data-k="veto" data-v="keep">Keep the box (+1 Consistency)</button></div><span class="dk-mut">Suggested: ${rec === 'keep' ? 'keep the box' : 'veto ' + esc(mcConName(rec))}.</span></div>`);
  }
  if (it && it.t === 'pre' && it.n === 'ing' && !W.core && mcMine(W.mbWin)) {
    const id = W.mbWin, rec = ['pace', 'cons', 'tyre'].map(k => ({ k, v: mcSt0(id, k) })).sort((a, b) => b.v - a.v)[0].k;
    parts.push(`<div class="ar-dec"><b>🥕 Core Ingredient</b> — ${esc(mcEnt(id).d.name)} won the Mystery Box. The Invention Test puts +50% weight on:<div class="ar-tgts">${['pace', 'cons', 'tyre'].map(k => `<button class="wc-jk ${D.core === k ? 'on' : ''}" data-a="mcdec" data-k="core" data-v="${k}">${MC_STATN[k]} <small>(you ${Math.round(mcSt0(id, k))})</small></button>`).join('')}</div><span class="dk-mut">Your top-3 driver skips the Invention Test, so this is about whom it hurts. Your strongest: ${MC_STATN[rec]}.</span></div>`);
  }
  if (W.pin && !W.pinUsed && mcMine(W.pin) && W.alive.includes(W.pin) && it && (it.t === 'c1' || it.t === 'pt')) {
    parts.push(`<div class="ar-dec"><b>📌 Immunity Pin</b> (${esc(mcEnt(W.pin).d.name)}): played automatically if you are P11–P14 at the Lap 6 cut. <button class="wc-jk ${D.pre ? 'on' : ''}" data-a="mcdec" data-k="pre">Play it pre-emptively if P9–P10 within 0.25 s on Lap 5</button><span class="dk-mut">Unused, it expires after Lap 6 and gives +2 Consistency for Course 2.</span></div>`);
  }
  if (!parts.length) return '';
  return `<div class="wc-ceremony ar-decs mc-decs"><div class="wc-ch">🍳 Your calls</div>${parts.join('')}</div>`;
}
function mcStandBox() {
  const W = WK.mc, cols = ['mb', 'inv', 'pin', 'pt', 'c1', 'c2'].map(t => ({ t, k: mcKOf(t) })).filter(x => W.res[x.k] && W.res[x.k].rows);
  const rank = id => W.alive.includes(id) ? 0 : { c1: 1, pt: 2, mb: 3 }[W.out[id]] || 4;
  const all = W.qorder.slice().sort((a, b) => rank(a) - rank(b) || W.seed[a] - W.seed[b]);
  const pos = {}; cols.forEach(L => W.res[L.k].rows.forEach(r => (pos[r.id] = pos[r.id] || {})[L.t] = r));
  const short = { mb: 'Mystery Box', inv: 'Invention', pin: 'Immunity', pt: 'Pressure', c1: 'Course 1', c2: 'Course 2 (agg)' };
  return `<table class="dkfp ar-st"><thead><tr><th>Q</th><th class="l">Driver</th><th class="l hm">Team</th>${cols.map(L => `<th class="ra">${short[L.t]}</th>`).join('')}<th class="l">Status</th></tr></thead><tbody>${all.map(id => {
    const e = mcEnt(id); if (!e) return '';
    const st = W.alive.includes(id) ? [W.pole === id && W.veto == null ? '🛡 Veto' : '', W.top3.includes(id) ? '⭐ Top 3' : '', W.pin === id ? (W.pinUsed ? `📌 Pin: ${W.pinUsed}` : '📌 Immunity Pin') : '', W.aprons.includes(id) && !W.res[mcKOf('pt')] ? '🖤 Black Apron' : '', W.c2ids.includes(id) ? '🍽 Course 2' : ''].filter(Boolean).join(' · ') || 'In the kitchen' : `Out · ${{ mb: 'Mystery Box', pt: 'Pressure Test', c1: 'Lap 6 cut' }[W.out[id]]}`;
    return `<tr class="${isMine(e) ? 'me' : ''} ${W.alive.includes(id) ? '' : 'ar-gone'}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">${W.seed[id]}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td>${cols.map(L => { const r = pos[id] && pos[id][L.t]; return `<td class="ra">${r ? `P${r.pos} <small>${r.avg != null ? fmtTime(r.avg) : 'DNF'}</small>` : ''}</td>`; }).join('')}<td class="l small">${st}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function mcCommBox() {
  const c = (WK.mc.comm || []).slice(-7).reverse(); if (!c.length) return '';
  return `<div class="wc-comm ar-comm mc-comm"><div class="wc-ch">🎙 Commentary</div>${c.map(x => `<div class="wc-cl"><small>${(MC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>`;
}
function mcLotNote() {
  if (!mcDice()) return '';
  const y = WK.mc.qorder.filter(mcYips), f = [...new Set(WK.mc.qorder.filter(mcSix).map(id => mcEnt(id).t.name))];
  if (!y.length && !f.length) return '';
  return `<div class="wc-dice">🎲 ${f.length ? `<b>Constructor 6:</b> ${f.map(esc).join(', ')} — an extra 0.1 s a lap when a Mystery Box constraint favours Aero or Power. ` : ''}${y.length ? `<b>Weekend Yips:</b> ${y.map(id => esc(mcEnt(id).d.name)).join(', ')} — double the mistakes in the Pressure Test.` : ''}</div>`;
}
function mcHub() {
  const W = WK.mc, t = WK.track, it = mcNext(), day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(mcEnt(W.pole).d.name)} takes pole in Taste-Test Qualifying and the <b>🛡 Mystery Box Veto</b>. <b>Friday</b> opens with FP2, then the Mystery Box is lifted.`;
    btn = `<button data-a="mcsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="mcfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else if (it) {
    const n = it.t === 'pre' ? 0 : mcIds(it).length;
    step = `<b>${MC_DAYN[it.day]}</b> — Next: <b>${esc(mcItemLabel(it))}</b>${it.t === 'pre' ? (it.n === 'box' ? ' · the pole sitter may veto one constraint' : ` · ${esc(mcEnt(W.mbWin).d.name)} picks Pace, Consistency or Tyre Management`) : ` · 1 out lap + ${MC_TL[it.t]} timed laps · ${n} cars`}${it.t === 'mb' && W.mbOut ? ` · ${W.mbOut} to be eliminated` : ''}${it.t === 'pin' ? ` · ${W.top3.map(mcCode).join(', ')} v the Pro Benchmark` : ''}${it.t === 'pt' ? ` · ${W.aprons.map(mcCode).join(', ')} · 2 go home` : ''}${it.t === 'c1' && n > 10 ? ` · ${n - 10} cut after lap 6` : ''}`;
    const wait = mcWaiting();
    btn = `<button data-a="mcsim" data-v="one">${it.t === 'pre' ? 'Reveal' : 'Sim this session'}</button><button data-a="mcsim" data-v="day">Sim the rest of ${MC_DAYN[it.day]}</button><button data-a="mcsim" data-v="all">⏭ Sim the weekend</button><button class="pri" data-a="startrace" data-enter="1" ${wait ? 'title="Make your call first"' : ''}>${it.t === 'pre' ? (it.n === 'box' ? 'Lift the Mystery Box →' : 'Set the Invention Test →') : 'Form up →'}</button>`;
    if (wait) step += ' · <b>make your call below first</b>';
  } else { step = 'The Grand Finale is over.'; btn = ''; }
  const plan = W.seq.length ? `${W.mbOut} out on Friday · 4 Black Aprons, 2 out on Saturday · ${W.nFin} finalists · ${Math.max(0, W.nFin - 10)} cut after Course 1` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🍳 MasterChef Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${MC_DAYN[day].toUpperCase()} · ${W.alive.length} STILL IN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${mcLotNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${MC_DAYN[d]}<small>${{ Thu: 'FP1 · Taste-Test Qualifying', Fri: 'FP2 · The Mystery Box', Sat: 'Invention Test · Immunity Pin · Pressure Test', Sun: 'Two-Course Grand Finale' }[d]}</small></span>`).join('')}</div>
  ${W.fp2 && W.cons.length ? `<div class="mc-box">📦 <b>Mystery Box${W.boxDone ? '' : ' (to be revealed)'}:</b> ${W.cons.map(c => mcConChip(c, W.boxDone)).join(' ')}${W.veto && W.veto.from ? ` <span class="dk-mut">· ${esc(mcCode(W.veto.id))} vetoed ${esc(mcConName(W.veto.from))}</span>` : W.veto && W.veto.keep ? ` <span class="dk-mut">· ${esc(mcCode(W.veto.id))} kept the box (+1 Consistency)</span>` : ''}${W.core ? ` · 🥕 <b>Core Ingredient:</b> ${MC_STATN[W.core]} <span class="dk-mut">(${esc(mcCode(W.coreBy))})</span>` : ''}${W.bench ? ` · 📌 <b>Pro Benchmark:</b> ${fmtTime(W.bench.t)} → ${W.pin ? esc(mcEnt(W.pin).d.name) + ' holds the Pin' : 'unclaimed'}` : ''}</div>` : ''}
  ${mcDecBox()}${mcCommBox()}
  <h3 class="grp-h">The kitchen so far <span class="dk-mut small">${plan}</span></h3>${mcStandBox()}
  <div class="dk-mut wc-rules">Every challenge is decided by <b>best average lap</b> (one out lap, then timed laps, all cars together); pit stops only for emergencies and weather. <b>The Mystery Box</b> (Friday, ${MC_TL.mb} laps, all cars) runs under three random setup constraints — the pole sitter's <b>🛡 Veto</b> re-rolls one, or is banked for +1 Consistency (+3 Wet Weather if it rains; rain replaces the constraints with a Wet Weather test). The field is trimmed to 16; the <b>top 3</b> skip to the Immunity Pin and the winner picks Saturday's <b>Core Ingredient</b>. <b>The Invention Test</b> (${MC_TL.inv} laps): +50% weight on the Core Ingredient (in the rain 40% Wet Weather, 40% Core, 20% car); the bottom 4 get <b>Black Aprons</b>. <b>The Immunity Pin Challenge</b> (${MC_TL.pin} laps): the fastest of the top 3 to beat the Pro Benchmark (era track record + a d6 roll) wins the <b>📌 Pin</b>. <b>The Pressure Test</b> (${MC_TL.pt} laps): Consistency and Tyre Management carry the lap, mistakes cost double, a Tyre Cliff on laps 6–8; 2 survive. <b>The Grand Finale</b> (Sunday): Course 1 (${MC_TL.c1} laps, Pace + Power/Aero), then P11 onwards are cut — the Pin saves its holder and bumps P10; Course 2 (${MC_TL.c2} laps, Consistency + Tyre Management, a late Tyre Cliff), classified on the 12-lap aggregate average. Points 25–18–15–12–10–8–6–4–2–1.</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'the next step'}.</span><span class="sp"></span>${btn}</div></div>`;
}
viewWeekend = (function (prev) { return function () {
  if (mcOn() && WK.mc.seq.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return mcHub();
  return prev.apply(this, arguments);
}; })(viewWeekend);
deskRaceRes = (function (prev) { return function (sprint) {
  if (sprint || !mcOn() || !WK.mc.cls || !WK.applied) return prev.apply(this, arguments);
  const S = WK.applied.summary, last = G.round >= G.cal.length, pts = new Map(S.rows.map(r => [r.id, r.pts]));
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${WK.mc.cls.map((x, i) => {
    const e = mcEnt(x.id); return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="dk dk-fp dk-res" id="dk"><div class="dk-fptitle">🍳 ${esc(WK.track.short)} Grand Prix — MasterChef<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · CHAMPIONSHIP: ${standingsDrivers(G).slice(0, 3).map((d, i) => `${i + 1}. ${esc(d.code)} ${d.pts}`).join(' · ')}</span></div>
    <div class="dk-fpbox">${tbl}<h3 class="grp-h">The weekend, challenge by challenge</h3>${mcStandBox()}${mcCommBox()}</div>
    <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER or Continue to ${last ? 'see the season review' : 'return to HQ'}.</span><span class="sp"></span><button class="pri" data-a="${last ? 'endseason' : 'tohq'}" data-enter="1">Continue</button></div></div>`;
}; })(deskRaceRes);

// ===================== MasterChef commentary (masterchef_gp_commentary v1.1) =====================
const MC_COMM = {"schema_version": "1.1", "format": "masterchef_grand_prix", "supported_eras": ["1950-1969", "1970-1989", "1990-2009", "2010-2026"], "modular_tokens": {"ERA_PHRASE": {"1950-1969": ["fighting heavy steering and bias-ply tyres", "nursing fading drum brakes", "wrestling the front-engined machine through the corners"], "1970-1989": ["riding the ground-effect skirts on the limit", "managing brutal turbo lag out of the hairpins", "taming raw mechanical grip"], "1990-2009": ["pushing screaming V10 revs to the limiter", "dancing over the kerbs on grooved rubber", "extracting every millisecond in clean air"], "2010-2026": ["harvesting and deploying battery energy", "battling turbulent dirty air", "trimming active aero down the straights"]}, "TRACK_SECTOR": ["through the opening sequence", "across the middle sector", "out of the final corner", "down the main straight", "through the high-speed sweepers", "under heavy braking into Turn 1"], "PACE_FEEL": ["like metronomic clockwork", "right on the ragged edge", "with surgical precision", "extracting every last tenth", "holding a blistering rhythm", "looking completely at ease"], "CAR_REACTION": ["the chassis planted firmly on the apex", "slight twitch on corner exit", "sparks flying over the kerbs", "not a single wheel out of place", "carrying huge minimum speed", "pushing the grip limit to the maximum"], "WET_CONDITION": ["throwing up a blinding rooster tail of spray", "tiptoeing across glistening asphalt", "searching off-line for wet-weather grip", "fighting aquaplaning over standing water", "tipping the car delicately into standing puddles", "dancing on the edge of traction in the rain"], "CULINARY_METAPHOR": ["serving up a masterclass on track", "turning up the heat in the cockpit", "cooking up a purple sector", "balancing the setup recipe to perfection", "feeling the pressure in the kitchen"]}, "events": {"thursday_qualifying_and_veto": {"taste_test_pole": ["{DRIVER} slices through the one-lap Taste-Test Qualifying in {LAP_TIME} to claim Pole and the Mystery Box Veto!", "Perfection over a single flying tour! {DRIVER} tops Thursday seeding for {TEAM}, earning the power to veto a bad Mystery Box constraint tomorrow."], "mystery_box_veto_used": ["{TEAM} plays their Thursday Pole Veto! They reject the {VETOED_CONSTRAINT} restriction and force a fresh draw before Friday's Mystery Box begins.", "Tactical veto from {DRIVER}! {TEAM} refuses to race under {VETOED_CONSTRAINT}, re-rolling the final setup constraint!"], "mystery_box_veto_saved": ["{DRIVER} likes the look of the Mystery Box constraints and pockets their Veto for a +1 Consistency boost!", "No changes needed for {TEAM}—{DRIVER} keeps the Mystery Box recipe untouched."]}, "friday_mystery_box": {"mystery_box_reveal": ["The Mystery Box is lifted! Drivers must tackle 6 timed laps under three surprise constraints: {CONSTRAINT_1}, {CONSTRAINT_2}, and {CONSTRAINT_3}!", "Random setup chaos on Friday! {CONSTRAINT_1}, {CONSTRAINT_2}, and {CONSTRAINT_3} will test every driver's adaptability!"], "mystery_box_top3": ["{DRIVER} wins the Mystery Box challenge! Along with {DRIVER_2} and {DRIVER_3}, they advance straight to Saturday's Immunity Pin Challenge!", "Adaptability rewarded! {DRIVER} masters the Mystery Box constraints and gets to pick the Core Ingredient for tomorrow's Invention Test."], "mystery_box_elimination": ["Disaster in the Mystery Box! {DRIVER} fails to dial in the surprise constraints and is eliminated in P{POS}.", "The box claims its first victims—{DRIVER} drops out at the bottom of the timing screens in P{POS}."]}, "saturday_invention_test": {"core_ingredient_selected": ["Mystery Box winner {WINNER} has chosen {CORE_STAT} as today's Core Ingredient—putting a +50% weighting on {CORE_STAT} across 7 timed laps!", "Strategic call from {WINNER}! Selecting {CORE_STAT} as the Core Ingredient puts rivals on the back foot in the Invention Test."], "invention_test_safe": ["{DRIVER} nails the {CORE_STAT} brief, posting a {AVG_TIME} average to punch their ticket safely into Sunday's Grand Finale!", "Top marks in the Invention Test for {DRIVER}—safe from the Black Apron and straight through to Sunday!"], "black_apron_assigned": ["Trouble for {DRIVER}! Struggling with the {CORE_STAT} weighting, they finish in the bottom four and are handed a dreaded Black Apron for tonight's Pressure Test!", "Black Apron alert! {DRIVER} misses the cut in the Invention Test and faces sudden-death elimination tonight."]}, "saturday_immunity_pin": {"pro_benchmark_set": ["Three timed laps against the clock! {DRIVER_1}, {DRIVER_2}, and {DRIVER_3} must beat the Pro Benchmark average of {PRO_AVG} to claim the Immunity Pin!", "The Immunity Pin is on the line—can anyone beat the era benchmark of {PRO_AVG} over three clean-air flying laps?"], "immunity_pin_won": ["IMMUNITY PIN SECURED! {DRIVER} beats the Pro Benchmark with a blistering {AVG_TIME} average—earning a golden lifeline they can play to escape elimination!", "Sensational driving from {DRIVER}! Beating the Pro target by {GAP}s locks in the Immunity Pin for {TEAM}!"], "immunity_pin_unclaimed": ["The Pro Benchmark holds firm! None of the Mystery Box top three beat {PRO_AVG}—the Immunity Pin goes unclaimed this weekend!", "So close, yet short of the Pro target! {DRIVER} tops the shootout but misses {PRO_AVG} by {GAP}s—no Immunity Pin will be awarded."]}, "saturday_pressure_test": {"pressure_test_start": ["Four Black Aprons, eight grueling laps, zero margin for error! Lock-up and overheating penalties are doubled in the Pressure Test!", "Survival on the line under the Saturday lights—only two of these four Black Apron drivers will make it to Sunday's Finale."], "pressure_test_mistake": ["Lap {LAP}: Costly lock-up from {DRIVER} under Pressure Test intensity! Doubled mistake penalties deal a massive blow to their average!", "Lap {LAP}: {DRIVER} overheats the tyres pushing too hard {TRACK_SECTOR}—can they recover before the Tyre Cliff hits?"], "pressure_test_survival": ["The Black Apron comes off! {DRIVER_1} and {DRIVER_2} survive the 8-lap Pressure Test gauntlet and claim the final two spots in Sunday's Finale!", "Nerves of steel from {DRIVER}! Surviving the Pressure Test in {AVG_TIME} keeps their weekend alive!"], "pressure_test_eliminated": ["Heartbreak in the Pressure Test—{DRIVER} falls short over the final laps and is eliminated in P{POS}.", "The Pressure Test claims {DRIVER} in P{POS}, ending their MasterChef Grand Prix run."]}, "weather_events": {"wet_mystery_box_override": ["Rain replaces the Mystery Box constraints! Wet-weather adaptability takes center stage—{DRIVER} thrives as grip disappears!", "The heavens open before Friday's session! Standard setup constraints are washed out in favor of a pure wet-weather survival test."], "mid_session_cloudburst": ["Lap {LAP}: Sudden cloudburst! Rain hits {TRACK_SECTOR} mid-run, triggering an untimed emergency pit stop for wet tyres!", "Lap {LAP}: Downpour on Lap {LAP}! Cars dive into the pits for wet rubber as track conditions flip overnight."], "aquaplaning_pressure": ["Lap {LAP}: Huge aquaplaning snap for {DRIVER} {TRACK_SECTOR}! In the wet Pressure Test, that slide costs double time!", "Lap {LAP}: Blinded by spray, {DRIVER} runs wide over standing water, bleeding crucial tenths!"]}, "sunday_two_course_finale": {"course_1_start": ["Fourteen finalists, twelve laps, two courses! Course 1 begins—six laps of flat-out sprint pace before the Lap 6 elimination cut!", "Lights out for the MasterChef Grand Finale! Drivers must stay inside the Top 10 by Lap 6 or face the mid-race cut!"], "lap_6_cut_standard": ["Course 1 complete! P11 through P14 are eliminated at the halfway cut—while the Top 10 advance into Course 2 to fight for championship points!", "Halfway axe falls on Lap 6! {ELIMINATED_DRIVER} drops out in P{POS} as the remaining ten drivers enter the Course 2 endurance showdown!"], "immunity_pin_played": ["THE IMMUNITY PIN IS PLAYED! Sitting in P{ORIG_POS} at the Lap 6 cut, {DRIVER} cashes in the Pin to stay alive—shockingly eliminating {BUMPED_DRIVER} in P11!", "DRAMA ON LAP 6! {DRIVER} plays their Immunity Pin right on the elimination bubble, surviving into Course 2 and bumping {BUMPED_DRIVER} out of the points!"], "course_2_tyre_cliff": ["Course 2 endurance bite! The Tyre Cliff hits hard in the final three laps—{DRIVER}'s Tyre Management and Consistency are being tested to the limit!", "Late-finale drama on Lap {LAP}! Rubber is fading fast as {DRIVER} tries to protect their 12-lap aggregate average!"], "finale_winner": ["CHEQUERED FLAG! {WINNER} masters both courses of the MasterChef Grand Prix to beat {RUNNER_UP} by {GAP}s and claim 25 points for {TEAM}!", "CULINARY PERFECTION ON WHEELS! {WINNER} conquers the 12-lap Two-Course Finale ahead of {RUNNER_UP} to take P1!"]}}, "lap_by_lap_commentary": {"lap_1_launch": ["Lap 1: Clean getaway off the out lap as {DRIVER} immediately hooks up {TRACK_SECTOR}, {CULINARY_METAPHOR}!", "Lap 1: {DRIVER} wastes zero time building session average, attacking {TRACK_SECTOR} with {CAR_REACTION}.", "Lap 1: Strong opening tour from {DRIVER}—crossing the stripe at {LAP_TIME} to set the early benchmark.", "Lap 1: {DRIVER} settles into the run {PACE_FEEL}, already putting pressure on {RIVAL} on the timing screens.", "Lap 1: {DRIVER} explodes onto the first timed lap, {ERA_PHRASE} and clocking a rapid {LAP_TIME}!"], "clean_air_rhythm": ["Lap {LAP}: Uninterrupted clean air for {DRIVER}, clicking off another {LAP_TIME} {PACE_FEEL}.", "Lap {LAP}: {DRIVER} finds a sweet spot {TRACK_SECTOR}, shaving {DELTA}s off their rolling average.", "Lap {LAP}: Textbook stuff from {DRIVER}—{CAR_REACTION} while {CULINARY_METAPHOR}.", "Lap {LAP}: {DRIVER} strings together three purple mini-sectors {TRACK_SECTOR} to tighten their grip on the session.", "Lap {LAP}: {DRIVER} is in a league of their own right now, {ERA_PHRASE} and posting {LAP_TIME}."], "elimination_bubble_pressure": ["Lap {LAP}: Knife-edge tension on the elimination bubble! {DRIVER} is only {GAP}s clear of the drop zone as they attack {TRACK_SECTOR}!", "Lap {LAP}: Watch the timing tower—{DRIVER} is {CULINARY_METAPHOR}, finding {DELTA}s to claw out of the elimination zone!", "Lap {LAP}: Every thousandth counts for {DRIVER} on Lap {LAP}, throwing the {TEAM} into the corners with {CAR_REACTION}.", "Lap {LAP}: {DRIVER} is right on the cut line—one tiny lock-up {TRACK_SECTOR} could end their weekend immediately!"], "dirty_air_and_traffic": ["Lap {LAP}: {DRIVER} gets a faceful of dirty air behind {RIVAL} {TRACK_SECTOR}, costing {DELTA}s on the stopwatch.", "Lap {LAP}: Tricky traffic for {DRIVER}—forced off the ideal line {TRACK_SECTOR} while trying to protect their average.", "Lap {LAP}: {DRIVER} is right on {RIVAL}'s gearbox, {ERA_PHRASE}, losing crucial aerodynamic load through the fast bends.", "Lap {LAP}: Slight hesitation from {DRIVER} in turbulent wake—a {LAP_TIME} pops up, giving {RIVAL} breathing room."], "course_2_tyre_management": ["Lap {LAP}: Course 2 discipline from {DRIVER} {TRACK_SECTOR}, avoiding harsh kerbs to keep the tyres alive for the finish.", "Lap {LAP}: {DRIVER} balances speed with rubber preservation, keeping the rolling 12-lap average at {AVG_TIME}.", "Lap {LAP}: Engineers on the {TEAM} pit wall will love that—{DRIVER} hits their target delta to the thousandth on Lap {LAP}.", "Lap {LAP}: Subtle adjustment from {DRIVER} {TRACK_SECTOR}, smoothing out inputs as fuel burns off and tyres wear down."], "wet_weather_laps": ["Lap {LAP}: {DRIVER} threads the needle {TRACK_SECTOR}, {WET_CONDITION} to post a brave {LAP_TIME}!", "Lap {LAP}: Blinded by spray behind {RIVAL}, {DRIVER} brakes early {TRACK_SECTOR} to keep the car out of the barriers.", "Lap {LAP}: Supreme feel for grip from {DRIVER}—{WET_CONDITION} and slicing {DELTA}s off their rolling wet average!", "Lap {LAP}: {DRIVER} is {ERA_PHRASE} in torrential conditions, holding a steady {AVG_TIME} average while others slide wide."], "final_lap_dash": ["Final Lap: Everything left on the table! {DRIVER} throws the car {TRACK_SECTOR} with {CAR_REACTION} to lock in the average!", "Final Lap: No holding back now—{DRIVER} is {ERA_PHRASE} in one last all-out assault on the stopwatch!", "Final Lap: {DRIVER} nails the exit {TRACK_SECTOR}—will this final flyer be enough to survive the cut?", "Final Lap: {DRIVER} crosses the line with a final {LAP_TIME}—all eyes turn to the timing screens to see where the average lands!"]}};
function mcFill(t, v) { return t.replace(/\{([A-Z0-9_]+)\}/g, (m, k) => v[k] != null ? v[k] : k === 'ERA_PHRASE' ? pick(MC_COMM.modular_tokens.ERA_PHRASE[wcEra()]) : MC_COMM.modular_tokens[k] ? pick(MC_COMM.modular_tokens[k]) : m); }
const mcCanFill = (t, v) => (t.match(/\{([A-Z0-9_]+)\}/g) || []).every(m => { const k = m.slice(1, -1); return v[k] != null || MC_COMM.modular_tokens[k]; });
function mcLine(cat, ev, v, i) {
  const pool = (cat === 'lap' ? MC_COMM.lap_by_lap_commentary[ev] : (MC_COMM.events[cat] || {})[ev]) || [];
  const list = i != null && pool[i] && mcCanFill(pool[i], v) ? [pool[i]] : pool.filter(t => mcCanFill(t, v));
  return list.length ? mcFill(pick(list), v) : null;
}
function mcSay(cat, ev, v, o = {}) {
  const s = mcLine(cat, ev, v || {}, o.i); if (!s) return null;
  const W = WK && WK.mc;
  if (o.feed && W) { const it = W.seq[W.cur != null ? W.cur : W.k]; W.comm.push({ s, day: o.day || (!W.fp2 ? 'Thu' : it ? it.day : 'Sun') }); if (W.comm.length > 150) W.comm.shift(); }
  if (typeof RACE !== 'undefined' && RACE && RACE.mc && typeof bcComm === 'function' && !MC_QUIET) { MC_SAYING = true; try { bcComm(o.who || 'pbp', s, o.prio || 2); } finally { MC_SAYING = false; } }
  return s;
}
if (typeof bcComm === 'function') bcComm = (function (prev) { return function () { if (typeof RACE !== 'undefined' && RACE && RACE.mc && !MC_SAYING) return; return prev.apply(this, arguments); }; })(bcComm);
// lap by lap: one line for each timed lap
function mcLapComm(race, c, n) {
  if (MC_QUIET || race !== RACE || n < 1) return;
  race.mcLL = race.mcLL || {}; if (race.mcLL[n]) return; race.mcLL[n] = 1;
  const W = WK.mc, it = race.mc, rk = mcRank(race), i = rk.findIndex(x => x.c === c), s = rk[i].s, nT = race.laps - 1, T = n, cu = mcCutAt(race);
  const riv = rk[i === 0 ? 1 : i - 1], last = s.laps[s.laps.length - 1];
  const gap = riv && riv.s.avg != null && s.avg != null ? Math.abs(s.avg - riv.s.avg) : null;
  const L = it.t === 'c2' ? MC_TL.c1 + T : T;
  const v = { DRIVER: bcName(c), TEAM: c.t.name, LAP: L, LAP_TIME: last ? fmtTime(last.t) : null, AVG_TIME: s.avg != null ? fmtTime(s.avg) : null, RIVAL: riv ? bcName(riv.c) : null, GAP: gap != null ? gap.toFixed(3) : null, DELTA: gap != null ? gap.toFixed(3) : (0.1 + Math.random() * 0.3).toFixed(3) };
  if (n === 1) {
    const ids = race.cars.map(x => x.d.id);
    if (it.t === 'pin') mcSay('saturday_immunity_pin', 'pro_benchmark_set', { DRIVER_1: bcName(race.cars[0]), DRIVER_2: race.cars[1] ? bcName(race.cars[1]) : null, DRIVER_3: race.cars[2] ? bcName(race.cars[2]) : null, PRO_AVG: race.mcBench ? fmtTime(race.mcBench) : null }, { prio: 3 });
    else if (it.t === 'pt') mcSay('saturday_pressure_test', 'pressure_test_start', {}, { prio: 3 });
    else if (it.t === 'c1') mcSay('sunday_two_course_finale', 'course_1_start', {}, { prio: 3, i: ids.length === 14 ? null : 1 });
    else if (it.t === 'mb' && race.mcWet0) mcSay('weather_events', 'wet_mystery_box_override', { DRIVER: bcName(c) }, { prio: 3 });
    else if (it.t === 'mb') mcSay('friday_mystery_box', 'mystery_box_reveal', { CONSTRAINT_1: mcConName(W.cons[0]), CONSTRAINT_2: mcConName(W.cons[1]), CONSTRAINT_3: mcConName(W.cons[2]) }, { prio: 3 });
    else if (it.t === 'inv') mcSay('saturday_invention_test', 'core_ingredient_selected', { WINNER: W.coreBy ? mcNm(W.coreBy) : null, CORE_STAT: MC_STATN[W.core] }, { prio: 3 });
    if (it.t !== 'c2') return;
  }
  const w = race.wet || 0, w0 = race.mcW0 != null ? race.mcW0 : w; race.mcW0 = w;
  if (w0 < 0.25 && w > 0.4 && !race.mcCB) { race.mcCB = 1; mcSay('weather_events', 'mid_session_cloudburst', { LAP: L, TRACK_SECTOR: null }, { feed: 1 }); return; }
  let ev;
  if (n === race.laps - 1) ev = 'final_lap_dash';
  else if (T === 2 && it.t !== 'c2') { ev = 'lap_1_launch'; const l1 = s.laps[0]; v.LAP_TIME = l1 ? fmtTime(l1.t) : v.LAP_TIME; }
  else if (arWet(race) && Math.random() < 0.5) ev = 'wet_weather_laps';
  else if (cu && Math.abs(i - cu[0]) <= 1) ev = 'elimination_bubble_pressure';
  else if (it.t === 'c2' && Math.random() < 0.5) ev = 'course_2_tyre_management';
  else if (it.t !== 'pin' && arDirty(race, c)) ev = 'dirty_air_and_traffic';
  else ev = 'clean_air_rhythm';
  mcSay('lap', ev, v, { prio: 1 });
}

// ===================== FIA documents =====================
docSched = (function (prev) { return function (wk) {
  if (wk && wk.mc) return { fp: [[-1, 750, 60], [0, 690, 60]], q: [-1, 960, 60], race: [2, 840] };
  return prev.apply(this, arguments);
}; })(docSched);
const MC_DOCAT = { box: [0, 840], mb: [0, 870], ing: [1, 570], inv: [1, 600], pin: [1, 780], pt: [1, 1140], c1: [2, 840], c2: [2, 870] };
function mcDocsSessions() {
  const W = WK.mc, have = k => docState().list.some(d => d.key === k);
  if (!W.seq.length) return;
  if (!have('mcveto')) docAdd('mcveto', 'Decision - Mystery Box Veto', 'Decision', -1, 1060, { kind: 'mcnote', title: 'Mystery Box Veto', lines: [`Pole position in Taste-Test Qualifying: Car ${mcEnt(W.pole).d.num ?? ''} - ${mcEnt(W.pole).d.name} (${mcTeam(W.pole)}), ${W.poleT ? docLap(W.poleT) : ''}.`, 'The pole sitter holds one Mystery Box Veto: before Friday\'s Mystery Box it may re-roll one of the three setup constraints. An unused Veto is converted into a +1 Consistency bonus for the Mystery Box (+3 Wet Weather if the session is wet).', `Elimination plan: ${W.mbOut} driver(s) eliminated in the Mystery Box; the top 3 proceed to the Immunity Pin Challenge; 4 Black Aprons in the Invention Test, 2 eliminated in the Pressure Test; ${W.nFin} finalists on Sunday, ${Math.max(0, W.nFin - 10)} cut after Course 1.`] });
  W.seq.forEach((it, k) => {
    const R = W.res[k]; if (!R || R.skip) return;
    const at = MC_DOCAT[it.t === 'pre' ? it.n : it.t] || [1, 900], end = at[1] + Math.round(((R.laps || 2) * (WK.track.base || 90)) / 60) + 6;
    if (it.t === 'pre') {
      const key = 'mcpre' + it.n; if (have(key)) return;
      if (it.n === 'box') {
        const L = [`Constraints drawn: ${W.veto && W.veto.from ? W.cons.map(c => c === W.veto.to ? mcConName(W.veto.from) : mcConName(c)).join(', ') : W.cons.map(mcConName).join(', ')}.`,
          W.veto && W.veto.from ? `${mcEnt(W.veto.id).d.name} used the Mystery Box Veto on ${mcConName(W.veto.from)}; it was re-drawn as ${mcConName(W.veto.to)}.` : `${mcEnt(W.pole).d.name} did not use the Mystery Box Veto (+1 Consistency for the session).`,
          `Constraints in force: ${W.cons.map(c => `${mcConName(c)} (${MC_CB[c].desc})`).join('; ')}.`, 'Should the session be wet, the constraints are replaced by a Wet Weather test (70% of the lap).'];
        docAdd(key, 'Decision - Mystery Box Constraints', 'Decision', at[0], at[1] - 15, { kind: 'mcnote', title: 'The Mystery Box', lines: L });
      } else if (W.core) docAdd(key, 'Decision - Core Ingredient', 'Decision', at[0], at[1] - 15, { kind: 'mcnote', title: 'The Invention Test - Core Ingredient', lines: [`The Mystery Box winner, ${mcEnt(W.coreBy).d.name} (${mcTeam(W.coreBy)}), has chosen ${MC_STATN[W.core]} as the Core Ingredient: it carries +50% weight in the Invention Test (in wet conditions 40% Wet Weather, 40% ${MC_STATN[W.core]}, 20% car).`, `The Mystery Box top 3 (${W.top3.map(mcCode).join(', ')}) do not take part and proceed to the Immunity Pin Challenge.`] });
      return;
    }
    if (!R.rows || have('mcr' + k)) return;
    const st = {}, note = {};
    (R.out || []).forEach(id => st[id] = 'ELIMINATED');
    if (it.t === 'mb') (R.top3 || []).forEach((id, i) => st[id] = i === 0 ? 'WINNER · TOP 3' : 'TOP 3');
    if (it.t === 'inv') R.rows.forEach(r => st[r.id] = (R.aprons || []).includes(r.id) ? 'BLACK APRON' : 'SAFE');
    if (it.t === 'pin') R.rows.forEach(r => st[r.id] = r.id === R.pin ? 'IMMUNITY PIN' : R.bench && r.avg != null && r.avg < R.bench.t ? 'BEAT BENCHMARK' : 'MISSED');
    if (it.t === 'pt') R.rows.forEach(r => { if (!st[r.id]) st[r.id] = 'SURVIVES'; });
    if (it.t === 'c1') R.rows.forEach(r => st[r.id] = (R.cut || []).includes(r.id) ? (r.id === R.bumped ? 'BUMPED (PIN)' : 'CUT') : 'TO COURSE 2');
    if (it.t === 'c1' && W.pin && R.rows.some(r => r.id === W.pin)) note[W.pin] = 'PIN';
    const rule = { mb: `Best average over ${MC_TL.mb} timed laps. ${R.wet ? 'Wet session: the constraints were replaced by a Wet Weather test (70% of the lap).' : 'Constraints: ' + W.cons.map(mcConName).join(', ') + '.'} The slowest ${W.mbOut} are eliminated; the top 3 proceed to the Immunity Pin Challenge.`,
      inv: `Best average over ${MC_TL.inv} timed laps with +50% weight on the Core Ingredient (${MC_STATN[W.core] || '-'})${R.wet ? ', with Wet Weather as a co-ingredient' : ''}. The bottom ${(R.aprons || []).length} receive Black Aprons.`,
      pin: `Best average over ${MC_TL.pin} timed laps in clean air. Pro Benchmark ${R.bench ? docLap(R.bench.t) : '-'} = era track record ${R.bench ? docLap(R.bench.rec) : '-'} + d6 roll of ${R.bench ? R.bench.d6 : '-'} (${R.bench ? (R.bench.d6 * 0.06).toFixed(2) : '-'} s). The fastest driver to beat it ${R.pin ? 'wins' : 'would have won'} the Immunity Pin.`,
      pt: `Best average over ${MC_TL.pt} timed laps; Consistency and Tyre Management carry the lap, lock-up and overheating penalties doubled, ${R.wet ? 'wet: no Tyre Cliff, double aquaplaning losses under 72 Wet Weather on laps 6-8' : 'a severe Tyre Cliff on laps 6-8'}. The top 2 survive.`,
      c1: `Course 1: ${MC_TL.c1} timed laps weighted toward Pace and Power/Aero. Positions 11 and below at the Lap 6 cut are eliminated; the holder of the Immunity Pin may play it to survive, bumping the 10th-placed driver.${W.pinUsed ? ' Immunity Pin: ' + W.pinUsed + '.' : ''}`,
      c2: `Course 2: ${MC_TL.c2} timed laps weighted toward Consistency and Tyre Management with a late Tyre Cliff. AVERAGE is the 12-lap aggregate over both courses.` }[it.t];
    docAdd('mcr' + k, `${MC_NAME[it.t]} Classification`, 'Timing Sheet', at[0], end, { kind: 'mcses', t: it.t, label: `${MC_NAME[it.t]} Classification`, rows: R.rows, st, note, tln: (R.laps || 2) - 1, rule });
  });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.mc || !WK.entries) return prev.apply(this, arguments);
  const S = docState();
  if (!S.mcDates) { const a = docDay(WK, -1), b = docDay(WK, 2); S.dates = (a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()).padStart(2, '0') : docDateStr(a).replace(/ \d{4}$/, '')) + ' - ' + docDateStr(b); S.mcDates = 1; S.mc = 1; }
  if (!S.list.some(d => d.key === 'entry')) docAdd('entry', 'Entry List', 'Entry List', -1, 630, { kind: 'entry' });
  const oQ = docQuali, oG = docGrid, oR = docRace; let fin = null;
  docQuali = (sprint, final) => {
    const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
    const sc = docSched(WK).q, prov = docState().list.find(d => d.key === 'qP');
    const body = prov ? { kind: 'quali', final, ref: 'qP', mcSeed: 1 } : Object.assign({ kind: 'quali', final, mcSeed: 1 }, docQRows(QS, false));
    docAdd(final ? 'qF' : 'qP', `${final ? 'Final' : 'Provisional'} Taste-Test Qualifying Classification`, 'Timing Sheet', sc[0], sc[1] + sc[2] + (final ? rint(30, 45) : rint(3, 9)), body);
  };
  docGrid = () => { };
  docRace = s => { fin = s; };
  try { prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
  mcDocsSessions();
  if (fin) mcDocFinal(fin);
  docTab();
}; })(docsSync);
function mcDocFinal(s) {
  const S = docState(); if (S.list.some(d => d.key === 'rF') || !WK.mc.cls) return;
  const D = docRaceData(s), end = 870 + 20, pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const mc = { rows: WK.mc.cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })) };
  docAdd('rP', 'Provisional MasterChef Classification', 'Timing Sheet', 2, end + rint(4, 9), { kind: 'race', final: false, data: D, mc });
  docAdd('rF', 'Final MasterChef Classification', 'Timing Sheet', 2, end + rint(90, 120), { kind: 'race', final: true, ref: 'rP' });
  docAdd('champ', 'Championship Points', 'Championship Points', 2, end + rint(95, 130), { kind: 'champ', upto: WK.round + 1 });
}
function mcPaper(doc) {
  const D = DOCV.set || WK.docs, B = doc.body;
  const E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
  const foot = `<div class="fd-foot">Simulated in Chequered Decades — MasterChef weekend.</div>`;
  const drv = x => `<td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>`;
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'mcnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>`);
  if (B.kind === 'mcses') {
    const nT = B.tln, lead = B.rows[0], two = nT > 5;
    const tr = r => { const x = E(r.id), tl = r.tl || [], sp = two ? ' rowspan="2"' : '';
      const lc = i => { const t = tl[i], f = (r.tf || [])[i]; return i >= nT ? '<td></td>' : `<td class="fd-lap${f === 'p' ? ' fd-neu' : f === 'd' ? ' fd-del' : ''}">${t == null ? '' : `<small>${i + 1}</small>${docLap(Math.abs(t))}`}${f === 'p' ? '<sup>P</sup>' : ''}</td>`; };
      const gap = r === lead || r.avg == null || lead.avg == null ? '' : r.cnt < lead.cnt ? `${lead.cnt - r.cnt} LAP${lead.cnt - r.cnt > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
      const tail = `<td${sp}>${(B.note || {})[r.id] || ''}</td><td${sp}><b>${r.out ? 'DNF' : ''}${r.avg != null ? (r.out ? ' · ' : '') + docLap(r.avg) : ''}</b></td><td${sp}>${gap}</td><td${sp}><b>${(B.st || {})[r.id] || ''}</b></td>`;
      const head = `<td${sp}>${r.pos}</td>` + drv(x).replace(/<td/g, '<td' + sp);
      return two ? `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr><tr class="fd-l2">${[5, 6, 7, 8, 9].map(lc).join('')}</tr>` : `<tr class="fd-l1">${head}${Array.from({ length: 5 }, (_, i) => lc(i)).join('')}${tail}</tr>`; };
    return page(B.label, `<table class="fd-tab fd-time fd-rt fd-wcav"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th colspan="5" class="fd-lapsh">TIMED LAPS${nT > 5 ? ` (1–5 · 6–${nT})` : ''}</th><th></th><th>${B.t === 'c2' ? '12-LAP AVG' : 'AVERAGE'}</th><th>GAP</th><th>STATUS</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table><div class="fd-pens"><h4>RULES</h4><div>${esc(B.rule || '')} Laps with an emergency pit stop (P) are untimed.</div></div>`);
  }
  return '';
}
function mcPaperFinal(doc, B) {
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '' };
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${B.final ? 'Final' : 'Provisional'} MasterChef Classification`)}
    <table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l">RESULT</th><th>PTS</th></tr></thead><tbody>${B.mc.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td class="l">${esc(r.how)}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</tbody></table>
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>The Grand Finale on the 12-lap aggregate average, then the drivers cut after Course 1 (a driver bumped by the Immunity Pin first), the drivers eliminated in the Pressure Test and in the Mystery Box. Points 25-18-15-12-10-8-6-4-2-1.</div></div>
    <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — MasterChef weekend.</div></div>`;
}
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || (WK && WK.docs), raw = doc && doc.body;
  if (!raw) return prev.apply(this, arguments);
  if (/^mc/.test(raw.kind || '')) return mcPaper(doc);
  const src = raw.ref && D ? (D.list.find(d => d.key === raw.ref) || {}).body : null;
  if (raw.kind === 'race' && (raw.mc || (src && src.mc))) return mcPaperFinal(doc, Object.assign({}, src || {}, raw, { mc: raw.mc || src.mc }));
  let out = prev.apply(this, arguments);
  if (raw.kind === 'quali' && (raw.mcSeed || (src && src.mcSeed))) out = out.replace(/Qualifying Session/g, 'Taste-Test Qualifying Session').replace('POLE POSITION LAP', 'MYSTERY BOX VETO');
  return out;
}; })(docPaper);

// ===================== The calendar archive =====================
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    const s = G0.results[G0.results.length - 1], W = wk && wk.mc;
    if (s && W && W.cls) {
      const keys = ['seq', 'res', 'alive', 'out', 'elim', 'cons', 'veto', 'pole', 'poleT', 'pin', 'pinUsed', 'pinPre', 'pinBonus', 'core', 'coreBy', 'mbWin', 'top3', 'aprons', 'c2ids', 'cut', 'seed', 'qorder', 'mbOut', 'nFin', 'bench', 'final', 'cls', 'comm'];
      s.mc = JSON.parse(JSON.stringify(Object.fromEntries(keys.map(k => [k, W[k] === undefined ? null : W[k]]))));
      Object.assign(s.mc, { k: W.seq.length, fp2: 1, boxDone: 1, dec: {} });
      s.mc.ent = Object.fromEntries(wk.entries.map(e => [e.d.id, e.t.id]));
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
dkArchive = (function (prev) { return function () {
  const k = DK2.arch && DK2.arch.k, r = k != null && G.results[k];
  if (!r || !r.mc) return prev.apply(this, arguments);
  const A0 = r.arch || {}, fps = (A0.fp || []).map((_, i) => ['fp' + i, 'FP' + (i + 1)]);
  const S = r.mc, tabs = [...fps, ['mcq', 'Qualifying'], ['mcfri', 'Mystery Box'], ['mcsat', 'Saturday'], ['mcsun', 'Grand Finale'], ['race', 'Final Classification']];
  const want = DK2.arch.tab, tab = tabs.some(x => x[0] === want) ? want : 'race';
  DK2.arch.tab = tab.startsWith('fp') ? tab : 'race';
  let html; try { html = prev.apply(this, arguments); } finally { DK2.arch.tab = tab; }
  const tabsH = `<span class="dk-tabs2">${tabs.map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="dkarchtab" data-v="${v}">${l}</button>`).join('')}</span>`;
  html = html.replace(/<span class="dk-tabs2">[\s\S]*?<\/span><span class="sp"><\/span>/, tabsH + '<span class="sp"></span>');
  if (tab.startsWith('fp')) return html;
  const nav = (html.match(/<div class="dk-pagebar">[\s\S]*?<button class="dk-backbtn"[^>]*>Back<\/button><\/div>/) || [''])[0];
  const t = TRACK_BY_ID[r.track] || roundTrack(G, k);
  const head = `<div class="dk-reshead">${dkFlag(t.cc, 'lg')}<div><h1>🍳 MasterChef Grand Prix - ${esc(t.short)}</h1><div class="dk-mut">${esc(t.name)} | Round ${k + 1} of ${G.cal.length} | ${G.year} | ${tabs.find(x => x[0] === tab)[1]}</div></div></div>`;
  const ents = Object.entries(S.ent || {}).map(([id, tid]) => ({ d: G.drivers[id], t: G.teams[tid] })).filter(e => e.d && e.t);
  const keep = WK, keepA = MC_ARCH; WK = { mc: S, entries: ents, track: t, round: k, stage: 'results', docs: null }; MC_ARCH = true;
  let body;
  try {
    const pts = new Map((r.rows || []).map(x => [x.id, x.pts]));
    const sesTable = (t0, R) => `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">${t0 === 'c2' ? '12-lap avg' : 'Average'}</th><th class="ra">Best</th><th class="l">Status</th></tr></thead><tbody>${R.rows.map(x => { const e = mcEnt(x.id); if (!e) return ''; const st = (R.out || []).includes(x.id) ? '❌ Eliminated' : t0 === 'mb' && (R.top3 || []).includes(x.id) ? '⭐ Top 3' : t0 === 'inv' ? ((R.aprons || []).includes(x.id) ? '🖤 Black Apron' : '✅ Safe') : t0 === 'pin' ? (R.pin === x.id ? '📌 Immunity Pin' : '') : t0 === 'c1' ? ((R.cut || []).includes(x.id) ? (R.bumped === x.id ? '📌 Bumped by the Pin' : '✂️ Cut') : '🍽 Course 2') : t0 === 'pt' ? '✅ Survives' : ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(x.pos).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra"><b>${x.avg != null ? fmtTime(x.avg) : 'DNF'}</b></td><td class="ra">${x.best != null ? fmtTime(x.best) : ''}</td><td class="l">${st}</td></tr>`; }).join('')}</tbody></table>`;
    const ses = t0 => { const kk = S.seq.findIndex(x => x.t === t0), R = S.res[kk]; return R && R.rows ? `<h3 class="grp-h">${esc(MC_NAME[t0])}</h3>${sesTable(t0, R)}` : ''; };
    if (tab === 'mcq') { const Q = A0.q && A0.q.rounds && A0.q.rounds[0], qt = new Map(Q ? Q.res.map(x => [x[0], x[2]]) : []); body = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Lap</th></tr></thead><tbody>${S.qorder.map((id, i) => { const e = mcEnt(id); if (!e) return ''; return `<tr style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}${i === 0 ? ' 🛡' : ''}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra">${qt.get(id) != null ? fmtTime(qt.get(id)) : ''}</td></tr>`; }).join('')}</tbody></table>`; }
    else if (tab === 'mcfri') body = `<div class="mc-box">📦 ${(S.cons || []).map(c => mcConChip(c, 1)).join(' ')}${S.veto && S.veto.from ? ` · ${esc(mcCode(S.veto.id))} vetoed ${esc(mcConName(S.veto.from))}` : S.veto && S.veto.keep ? ` · ${esc(mcCode(S.veto.id))} kept the box` : ''}</div>${ses('mb')}`;
    else if (tab === 'mcsat') body = `<div class="mc-box">🥕 Core Ingredient: <b>${MC_STATN[S.core] || '—'}</b>${S.coreBy ? ` (${esc(mcCode(S.coreBy))})` : ''}${S.bench ? ` · 📌 Pro Benchmark ${fmtTime(S.bench.t)} → ${S.pin ? esc(mcCode(S.pin)) + ' won the Pin' : 'unclaimed'}` : ''}</div>${ses('inv')}${ses('pin')}${ses('pt')}`;
    else if (tab === 'mcsun') body = `<div class="mc-box">📌 Immunity Pin: ${S.pin ? `${esc(mcCode(S.pin))} — ${esc(S.pinUsed || 'unused')}` : 'not awarded'}</div>${ses('c1')}${ses('c2')}`;
    else body = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${S.cls.map((x, i) => { const e = mcEnt(x.id); if (!e) return ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>${(S.comm || []).length ? `<div class="wc-comm ar-comm mc-comm"><div class="wc-ch">🎙 The weekend in commentary</div>${S.comm.map(x => `<div class="wc-cl"><small>${(MC_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>` : ''}`;
  } finally { WK = keep; MC_ARCH = keepA; }
  return `<div class="dk dk-fp dk-res dk-arch" id="dk">${nav}${head}<div class="dk-fpbox wc-archbox">${body}</div></div>`;
}; })(dkArchive);
// the Pit Wall: the challenge's twist for each of your cars
function mcWallLine(c) {
  if (!RACE || !RACE.mc) return '';
  const W = WK.mc, t = RACE.mc.t, bits = [t === 'mb' && !RACE.mcWet0 ? W.cons.map(x => `<span class="wc-jk">${MC_CB[x].ic} ${esc(MC_CB[x].name)}</span>`).join('') : '', c.mcVeto ? '<span class="wc-jk on">🛡 +1 Consistency</span>' : '', t === 'inv' ? `<span class="wc-jk on">🥕 ${MC_STATN[W.core] || ''}</span>` : '', t === 'pt' ? '<span class="wc-jk on">🖤 Black Apron</span>' : '', W.pin === c.d.id && !W.pinUsed ? '<span class="wc-jk on">📌 Immunity Pin</span>' : '', c.mcPinB ? '<span class="wc-jk on">📌 +2 Consistency</span>' : ''].filter(Boolean).join('');
  return bits;
}
dkWall = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.mc) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = mcWallLine(c); return x ? `<div class="dk-cmd1 wc-jkr"><b style="--tc:${c.t.color}">${esc(c.d.code)}</b>${x}</div>` : ''; }).join('');
}; })(dkWall);
if (typeof mgCards === 'function') mgCards = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.mc) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = mcWallLine(c); return x ? `<div class="wc-jkr mg">${esc(c.d.code)} ${x}</div>` : ''; }).join('');
}; })(mgCards);
// the HQ picker for MasterChef rounds keeps every format exclusive (the older pickers are wrapped in ar.js)
