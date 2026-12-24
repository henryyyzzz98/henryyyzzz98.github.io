// ===================== Class Wars Grand Prix (weekend format, chosen in the Season Planner) =====================
// Inspired by Culinary Class Wars. Every round is decided by best average lap (one out lap, then timed laps, all the
// session's cars together); pit stops are banned except emergencies and weather changes.
// Thursday FP1 + Class Seeding (one flying lap): the top 8 are White Spoons (a Friday bye), the rest Black Spoons, masked
// under codenames · Friday FP2 + the Black Spoon Gauntlet (7 laps; the top 8 survive) · Saturday AM the 1v1 Blind Class
// Duels (8 laps; car performance 50% equalized; a Black Spoon who wins sheds the codename and gains +3 Consistency; the
// 8 losers are classified P9–P16 by duel average) · Saturday PM the 4v4 Squad Battle (9 laps, snake-drafted squads, a
// Tyre Cliff on laps 7–9; the winning squad goes through) + the losing squad's 4-lap Survival Shootout (top 2 go
// through) · Sunday the Infinite Gauntlet (6 finalists, back-to-back 3-lap waves on the same tyres, the slowest out
// each wave) and the 10-lap Grand Final (fresh tyres, a fresh form roll, a d10 Joker Lap). Points 25–18–15–12–10–8–6–4–2–1.
// Smaller grids: 14–15 cars → 7 White Spoons, 7 duels, the best survivor gets a Sunday bye, 3v3 squads; 12–13 cars →
// 6 White Spoons, 6 duels, 3v3 squads, 5 finalists. Under 12 cars a standard weekend runs.
const CW_TL = { bg: 7, duel: 8, sq: 9, sv: 4, w: 3, gf: 10 };
const CW_NAME = { bg: 'Black Spoon Gauntlet', duel: 'Blind Class Duels', sq: 'Squad Battle', sv: 'Survival Shootout', w1: 'Infinite Gauntlet · Wave 1', w2: 'Infinite Gauntlet · Wave 2', w3: 'Infinite Gauntlet · Wave 3', w4: 'Infinite Gauntlet · Wave 4', gf: 'Grand Final' };
const CW_DAYN = { Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const CW_CODES = ['The Underdog', 'Apex Bandit', 'Late Braker', 'Kerb Crusher', 'Night Owl', 'Slipstream Thief', 'Tyre Whisperer', 'Grid Ghost', 'Rookie Rocket', 'Pit Lane Poet', 'Throttle Monk', 'The Outsider', 'Gravel Gambler', 'Dark Horse', 'Spice Merchant', 'Red Mist', 'Silent Assassin', 'Hairpin Hero', 'Back Marker', 'The Apprentice', 'Midnight Runner', 'Chequered Shadow', 'Wildcard', 'The Sous Chef', 'Smoke Signal', 'Last Chance', 'Fresh Blood', 'The Challenger', 'Cold Tyres', 'Blind Spot', 'Iron Stomach', 'Second Helping'];
let CW_QUIET = false, CW_SAYING = false, CW_ARCH = false;
const cwPossible = () => !!(G && G.timeline);
function isCW(G0, i) {
  if (!G0 || !G0.timeline) return false;
  if ((typeof dkAcad === 'function' && dkAcad(G0)) || (G0.regs && G0.regs.format === 'exempt')) return false;
  const r = G0.cr || {};
  return Array.isArray(r.cwR) && G0.sprPlanY === G0.year && r.cwR.includes(i + 1);
}
isAR = (function (prev) { return function (G0, i) { if (isCW(G0, i)) return false; return prev.apply(this, arguments); }; })(isAR);
isCC = (function (prev) { return function (G0, i) { if (isCW(G0, i)) return false; return prev.apply(this, arguments); }; })(isCC);
isWC = (function (prev) { return function (G0, i) { if (isCW(G0, i)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (isCW(G0, i)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (isCW(G0, i)) return false; return prev.apply(this, arguments); }; })(isSprintRound);
const cwOn = () => !!(WK && WK.cw);
const cwQ = () => cwOn() && WK.stage === 'quali';
const cwEnt = id => WK.entries.find(e => e.d.id === id);
const cwCode = id => { const e = cwEnt(id); return e ? e.d.code : id; };
const cwNm = id => { const e = cwEnt(id); return e ? bcName(e) : id; };
const cwTeam = id => { const e = cwEnt(id); return e ? e.t.name : ''; };
const cwMine = id => { const e = cwEnt(id); return !!(e && isMine(e)); };
const cwDice = () => !CW_ARCH && typeof lotOn === 'function' && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;
const cwRoll = id => cwDice() && G.lot.last.eff.d && G.lot.last.eff.d[id] ? G.lot.last.eff.d[id].r : null;
// the Grand Final's fresh form roll replaces the weekend roll for the two finalists
const cwForm = id => { const W = WK.cw; return W && W.gfRoll && W.gfRoll[id] != null && W.curT === 'gf' ? W.gfRoll[id] : cwRoll(id); };
const cwYips = id => cwForm(id) === 1;
// masked: a Black Spoon who is still in and has not beaten a White Spoon
const cwMasked = id => { const W = WK.cw; return !!(W && W.black.includes(id) && !W.rev.includes(id) && W.alive.includes(id)); };
const cwCodeName = id => (WK.cw.codes || {})[id] || '';
const cwShow = id => cwMasked(id) ? `“${cwCodeName(id)}”` : cwCode(id);
const cwShowL = id => cwMasked(id) ? `🥄 “${cwCodeName(id)}”` : cwEnt(id) ? cwEnt(id).d.name : id;
function cwSt(x, k) {
  if (!x) return 75; const d = x.d, t = x.t;
  if (k === 'aero') return t.aero || 80; if (k === 'chassis') return t.chassis || 80; if (k === 'rel') return t.rel || 80;
  if (k === 'power') { try { return teamPower(G, t) || 80; } catch (e) { return 80; } }
  const v = d[k] || 75;
  return k === 'cons' && WK && WK.cw && WK.cw.rev.includes(d.id) ? v + 3 : v;   // the Class Reveal: +3 Consistency
}
const cwSt0 = (id, k) => cwSt(cwEnt(id), k);
const cwDrv = x => (cwSt(x, 'pace') + cwSt(x, 'craft') + cwSt(x, 'cons') + cwSt(x, 'tyre')) / 4;
const cwCar = x => (cwSt(x, 'aero') + cwSt(x, 'power') + cwSt(x, 'chassis')) / 3;

function cwRestore() {
  const r0 = G && G.cwR0; if (!r0 || !G.rules) return;
  if (r0.quali === undefined) delete G.rules.quali; else G.rules.quali = r0.quali;
  if (r0.qfmt === undefined) delete G.rules.qfmt; else G.rules.qfmt = r0.qfmt;
  delete G.cwR0;
}
startWeekend = (function (prev) {
  return function () {
    cwRestore();
    const r = prev.apply(this, arguments);
    if (WK && isCW(G, G.round)) {
      if (WK.entries.length < 12) { toast('Too few cars for a Class Wars weekend — a standard weekend runs instead'); return r; }
      WK.cw = { k: 0, seq: [], res: {}, alive: [], out: {}, elim: [], white: [], black: [], rev: [], codes: {}, pairs: null, fin: [], wear: {}, fp2: false, comm: [], dec: {}, cur: null, curT: null, wet: null, plan0: null, lapOff: 0 };
      WK.sessions = 1;
      WK.stages = [['fp', 'FP1'], ['quali', 'Qualifying'], ['grid', 'Class Wars'], ['race', 'Grand Final'], ['results', 'Results']];
      G.cwR0 = { quali: G.rules ? G.rules.quali : undefined, qfmt: G.rules ? G.rules.qfmt : undefined };
      if (G.rules) { G.rules.quali = 'single'; G.rules.qfmt = 'wc'; }
      WK.docs = null;
      render();
    }
    return r;
  };
})(startWeekend);
render = (function (prev) { return function () { if (G && G.cwR0 && !cwQ() && !(cwOn() && WK.stage === 'fp')) cwRestore(); return prev.apply(this, arguments); }; })(render);
qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key === 'Q' && cwQ()) { I.label = 'Class Seeding'; I.runs = 1; I.dur = WK.entries.length * 100 + 300; I.cut = 0; }
  return I;
}; })(qualiInfo);
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) { super(G0, wk, list, opts); if (cwQ()) this.cwSolo(); }
  cwSolo() {
    const gap = 100, order = this.cars.slice().reverse();
    order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; });
    this.dur = 20 + order.length * gap + this.base * 2.8;
    this.log = []; this.msg('🥄 Class Seeding: one flying lap each. The top ' + (WK.entries.length >= 16 ? 8 : WK.entries.length >= 14 ? 7 : 6) + ' become White Spoons; the rest go into Friday as masked Black Spoons.');
  }
}; })(QualiLive);
runQualiSession = (function (prev) { return function (G0, wk, list) {
  if (!cwQ()) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: WK.risks || {} }); let n = 0;
  while (!Q.done && n++ < 80000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
applyQualiStage = (function (prev) { return function (QS) {
  const r = prev.apply(this, arguments);
  if (cwQ() && QS === WK.Q && QS.stage > 3 && !WK.cw.seq.length) { cwRestore(); cwBuild(); }
  return r;
}; })(applyQualiStage);
function cwQTimes() {
  const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
  return qt;
}
// the weekend plan: Friday trims the field to 16 so that 14 reach Sunday (smaller grids: nobody goes on Friday)
// the class split and the weekend plan (scaled to the grid)
function cwBuild() {
  const W = WK.cw, ids = WK.grid.map(e => e.d.id), qt = cwQTimes(), N = ids.length;
  W.seed = {}; ids.forEach((id, i) => W.seed[id] = i + 1);
  W.qorder = ids.slice(); W.alive = ids.slice(); W.poleT = qt.get(ids[0]) ?? null;
  W.D = N >= 16 ? 8 : N >= 14 ? 7 : 6;                 // White Spoons = duels
  W.white = ids.slice(0, W.D); W.black = ids.slice(W.D);
  W.bye = W.D === 7;                                    // 14–15 cars: the best survivor goes straight to Sunday
  W.nFin = W.D === 6 ? 5 : 6;
  const pool = CW_CODES.slice().sort(() => Math.random() - 0.5); W.codes = {}; W.black.forEach((id, i) => W.codes[id] = pool[i % pool.length] + (i >= pool.length ? ' ' + (Math.floor(i / pool.length) + 1) : ''));
  const waves = W.nFin - 2;
  W.seq = [{ t: 'bg', day: 'Fri' }, { t: 'pre', n: 'call', day: 'Sat' }, { t: 'duel', day: 'Sat' }, { t: 'sq', day: 'Sat' }, { t: 'sv', day: 'Sat' }]
    .concat(Array.from({ length: waves }, (_, i) => ({ t: 'w' + (i + 1), w: i + 1, day: 'Sun' }))).concat([{ t: 'gf', day: 'Sun' }]);
  W.k = 0;
  cwSay('thursday_class_split', 'white_spoon_seeded', { DRIVER: cwNm(ids[0]), TEAM: cwTeam(ids[0]), LAP_TIME: W.poleT ? fmtTime(W.poleT) : null }, { feed: 1, day: 'Thu', i: 0 });
  const bs = W.black.filter((id, i) => i === 0 || cwMine(id)).slice(0, 3);
  bs.forEach(id => cwSay('thursday_class_split', 'black_spoon_assigned', { DRIVER: cwNm(id), POS: W.seed[id], CODENAME: W.codes[id] }, { feed: 1, day: 'Thu' }));
  W.white.filter(cwMine).forEach(id => { if (id !== ids[0]) cwSay('thursday_class_split', 'white_spoon_seeded', { DRIVER: cwNm(id) }, { feed: 1, day: 'Thu', i: 1 }); });
}
const cwItemLabel = it => it.t === 'pre' ? 'The Call-Outs' : CW_NAME[it.t];
function cwFP2() {
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  WK.fp.push(runPractice(G, WK, 2, progs)); WK.cw.fp2 = true;
}
// ---------- Saturday's call-outs: the Gauntlet's survivors pick, #1 first ----------
function cwAiCall(id, avail, wet) {
  const r6 = cwRoll(id) === 6, aggr = cwSt0(id, 'pace') >= 84 || r6;
  const opts = [];
  if (aggr) opts.push(['giant', 30]); opts.push(['hunt', 50]); if (wet) opts.push(['snipe', 20]);
  let x = Math.random() * opts.reduce((s, o) => s + o[1], 0), kind = 'hunt';
  for (const o of opts) { if ((x -= o[1]) < 0) { kind = o[0]; break; } }
  const bySeed = avail.slice().sort((a, b) => WK.cw.seed[a] - WK.cw.seed[b]);
  if (kind === 'giant') return { w: bySeed[Math.random() < 0.5 || bySeed.length < 2 ? 0 : 1], how: 'Giant-Killer call-out' };
  if (kind === 'snipe') return { w: avail.slice().sort((a, b) => cwSt0(a, 'wet') - cwSt0(b, 'wet'))[0], how: 'Weather snipe' };
  return { w: avail.slice().sort((a, b) => cwDrv(cwEnt(a)) - cwDrv(cwEnt(b)))[0], how: 'Stat-mismatch hunt' };
}
function cwResolveCall() {
  const W = WK.cw, D = W.dec, order = W.bgSurv;
  W.pairs = W.pairs || [];
  const wet = W.wet != null && W.wet > 0.3;
  for (const b of order) {
    if (W.pairs.some(p => p.b === b)) continue;
    const avail = W.white.filter(w => !W.pairs.some(p => p.w === w));
    if (!avail.length) break;
    let pick;
    if (cwMine(b)) { if (!D.call || !avail.includes(D.call)) return false; pick = { w: D.call, how: 'Your call-out' }; D.call = null; }
    else pick = cwAiCall(b, avail, wet);
    W.pairs.push({ b, w: pick.w, how: pick.how });
    if (W.pairs.length <= 3 || cwMine(b) || cwMine(pick.w)) cwSay('saturday_blind_class_duels', 'opponent_callout', { CODENAME: W.codes[b], WHITE_DRIVER: cwNm(pick.w) }, { feed: 1 });
  }
  W.byes = W.white.filter(w => !W.pairs.some(p => p.w === w));   // a White Spoon nobody called out walks through
  return true;
}
// ---------- the sessions ----------
function cwNext() {
  const W = WK.cw; let g = 0;
  while (W.k < W.seq.length && g++ < 20) {
    const it = W.seq[W.k];
    if (it.t[0] === 'w' && W.fin.length <= 2) { W.res[W.k] = { skip: 1 }; W.k++; continue; }
    return it;
  }
  return null;
}
const cwKOf = t => WK.cw.seq.findIndex(x => x.t === t);
const cwOrder = t => { const R = WK.cw.res[cwKOf(t)]; return R && R.rows ? R.rows.map(r => r.id) : []; };
function cwIds(it) {
  const W = WK.cw;
  if (it.t === 'bg') return W.black.filter(id => W.alive.includes(id));
  if (it.t === 'duel') return W.qorder.filter(id => W.pairs.some(p => p.w === id || p.b === id));
  if (it.t === 'sq') return W.sqA.concat(W.sqB).sort((a, b) => W.seed[a] - W.seed[b]);
  if (it.t === 'sv') return W.sqLose.slice();
  if (it.t[0] === 'w') return W.fin.slice();
  if (it.t === 'gf') return W.fin.slice(0, 2);
  return [];
}
function cwWaiting() {
  const W = WK.cw, it = cwNext(); if (!it || it.t !== 'pre') return false;
  const avail = W.white.filter(w => !(W.pairs || []).some(p => p.w === w));
  const next = (W.bgSurv || []).find(b => !(W.pairs || []).some(p => p.b === b));
  return !!(next && avail.length && cwMine(next) && !(W.dec.call && avail.includes(W.dec.call)) && (W.bgSurv.slice(0, W.bgSurv.indexOf(next)).every(b => (W.pairs || []).some(p => p.b === b)) || true));
}
A.startrace = (function (prev) { return function (q) {
  if (!cwOn() || !WK.cw.seq.length || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const W = WK.cw, it = cwNext(); if (!it) return;
  if (!W.fp2) cwFP2();
  if (it.t === 'pre') {
    const ok = cwResolveCall();
    if (ok) { W.res[W.k] = { pre: 1 }; W.k++; WK.stage = 'wbreak'; } else if (!q) toast('Pick the White Spoon your Black Spoon calls out');
    if (!q) { autosave(); render(); } return;
  }
  if (it.t === 'gf' && !W.gfRoll) { W.gfRoll = {}; W.fin.slice(0, 2).forEach(id => W.gfRoll[id] = 1 + Math.floor(Math.random() * 6)); W.joker = {}; W.fin.slice(0, 2).forEach(id => W.joker[id] = 1 + Math.floor(Math.random() * 10)); }
  W.cur = W.k; W.curT = it.t;
  const keep = WK.grid; WK.grid = cwIds(it).map(cwEnt).filter(Boolean);
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.cw || WK.cw.cur == null) return;
  const W = WK.cw, it = W.seq[W.cur];
  race.cw = { t: it.t, w: it.w || 0 }; race.laps = 1 + (it.t[0] === 'w' ? CW_TL.w : CW_TL[it.t]);
  race.rules = Object.assign({}, race.rules, { twoCompound: false });
  if (W.wet != null) {
    race.wet = race.wetTarget = W.wet;
    race.plan = (W.plan0 || []).filter(p => p.lap > W.lapOff).map(p => Object.assign({}, p, { lap: p.lap - W.lapOff }));
    race.cars.forEach(c => { if (race.wet > 0.6) c.tyre = 'W'; else if (race.wet > 0.22) c.tyre = 'I'; c.used = new Set([c.tyre]); });
  } else W.plan0 = race.plan.slice();
  race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } });
  race.cwWet0 = arWet(race);
  race.cwMean = { car: race.cars.reduce((s, c) => s + cwCar(c), 0) / race.cars.length };
  W.wear = W.wear || {};
  if (it.t[0] === 'w') race.cars.forEach(c => { c.cwMode = cwPace(c.d.id); });
  race.log = [];
  const tl = race.laps - 1, n = race.cars.length, L = id => cwShow(id);
  if (it.t === 'bg') race.msg(`🥄 Class Wars · Black Spoon Gauntlet · ${n} masked Black Spoons, 1 out lap + ${tl} timed laps — best average lap. The top ${W.D} survive to call out a White Spoon${n > W.D ? `; ${n - W.D} go home` : ''}.`, true);
  else if (it.t === 'duel') race.msg(`⚔️ Blind Class Duels · ${W.pairs.length} duels, ${tl} timed laps, car performance 50% equalized${race.cwWet0 ? ', Wet Weather 65% of the driver weighting' : ''}: ${W.pairs.map(p => `${L(p.b)} v ${cwCode(p.w)}`).join(' · ')}. A Black Spoon who wins sheds the codename and gains +3 Consistency.`, true);
  else if (it.t === 'sq') race.msg(`👥 Squad Battle · Squad A ${W.sqA.map(L).join(', ')} v Squad B ${W.sqB.map(L).join(', ')} · ${tl} laps on the squad's average${race.cwWet0 ? ' · rain: no Tyre Cliff, double spray in dirty air' : ' · Tyre Cliff on laps 7–9'}. The winning squad goes through to Sunday.`, true);
  else if (it.t === 'sv') race.msg(`🔥 Survival Shootout · ${W.sqLose.map(L).join(', ')} · ${tl} laps. The top 2 go through to Sunday.`, true);
  else if (it.t[0] === 'w') race.msg(`♾ Infinite Gauntlet · Wave ${it.w} · ${n} drivers, ${tl} laps on the same tyres (laps ${(it.w - 1) * 3 + 1}–${it.w * 3} without service)${it.w === 3 ? ' · TYRE CLIFF: Tyre Management under 75 hits severe degradation' : it.w === 4 ? ' · Dead Rubber Showdown' : ''}. The slowest 3-lap average goes home.`, true);
  else race.msg(`🏆 Grand Final · ${W.fin.slice(0, 2).map(cwCode).join(' v ')} · fresh tyres, a fresh form roll (${W.fin.slice(0, 2).map(id => `${cwCode(id)} ${W.gfRoll[id]}`).join(', ')}) and a compulsory +2.5 s Joker Lap (${W.fin.slice(0, 2).map(id => `${cwCode(id)} lap ${W.joker[id]}`).join(', ')}). ${tl} laps.`, true);
});
const _cw_onLap = Race.prototype.onLap;
Race.prototype.onLap = function (c) {
  if (!this.cw) return _cw_onLap.apply(this, arguments);
  const ch = this.chequered;
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _cw_onLap.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
const _cw_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (!this.cw) return _cw_aiPit.apply(this, arguments); return wcEmergency(this, c) ? _cw_aiPit.apply(this, arguments) : null; };
const _cw_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.cw && !wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: pit stops are banned in Class Wars except emergencies and weather changes`, true); return; }
  if (this.cw) { c.cwPit = c.cwPit || new Set(); c.cwPit.add(c.laps + 1); c.cwPit.add(c.laps + 2); }
  return _cw_doPit.apply(this, arguments);
};
// ---------- the average ----------
function cwLaps(R, c) {
  const L = [];
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; L.push({ t: c.cross[i] - c.cross[i - 1], lap: i - 1, pit: !!(c.cwPit && c.cwPit.has(i)), del: !!(c.p3del && c.p3del.has(i)) }); }
  return L;
}
function cwStat(R, c) {
  const laps = cwLaps(R, c), ok = laps.filter(x => !x.pit && !x.del), sum = ok.reduce((s, x) => s + x.t, 0), exc = laps.filter(x => x.pit).length;
  return { n: R.laps - 1, done: laps.length, valid: ok.length, cnt: ok.length + exc, avg: ok.length ? sum / ok.length : null, best: ok.length ? Math.min(...ok.map(x => x.t)) : null, laps };
}
function cwRank(R) {
  const S = new Map(R.cars.map(c => [c, cwStat(R, c)]));
  const key = s => [-(s.cnt), s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9];
  return R.cars.slice().sort((a, b) => { const x = key(S.get(a)), y = key(S.get(b)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }).map(c => ({ c, s: S.get(c) }));
}
// squads: the squad average is the mean of its drivers' averages (a car short of laps counts its average plus 3 s a missing lap)
function cwSquads(R) {
  const W = WK.cw, rk = cwRank(R), m = new Map(rk.map(x => [x.c.d.id, x.s])), full = rk[0] ? rk[0].s.n : 9;
  const v = id => { const s = m.get(id); return !s || s.avg == null ? 999 : s.avg + Math.max(0, Math.min(full, s.done) - s.cnt) * 3 + (s.done < full && R.done ? (full - s.cnt) * 3 : 0); };
  const ag = ids => ids.reduce((a, id) => a + v(id), 0) / ids.length;
  return { A: ag(W.sqA), B: ag(W.sqB) };
}
// ---------- Infinite Gauntlet pacing ----------
function cwPace(id) {
  const W = WK.cw, D = W.dec, t = cwSt0(id, 'tyre');
  if (cwMine(id) && D.pace && D.pace !== 'auto') return D.pace;
  return t >= 82 ? 'conserve' : t < 72 ? 'push' : 'normal';
}
// ---------- the lap ----------
const _cw_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _cw_lapTime.apply(this, arguments);
  if (!this.cw) return lt;
  const s = arS(this), T = lap, it = this.cw, W = WK.cw, wet = arWet(this), id = c.d.id;
  if (T < 1) return lt;
  if (this.cwRef == null) { const xs = this.cars.map(x => _cw_lapTime.call(this, x, 1)); this.cwRef = xs.reduce((a, b) => a + b, 0) / xs.length; }
  const term = (st, anchor) => this.cwRef + ((anchor || 75) - st) * 0.05 * s;
  if (it.t === 'duel') {
    lt += 0.5 * (cwCar(c) - this.cwMean.car) * 0.06 * s;   // half the car's advantage taken away
    const drv = this.cwWet0 || wet ? 0.65 * cwSt(c, 'wet') + 0.35 * cwDrv(c) : cwDrv(c);
    lt = 0.6 * lt + 0.4 * term(drv);
  } else if (it.t === 'sq') {
    if (!(this.cwWet0 || wet) && T >= 7) {
      lt += 0.3 * s * (T - 6) * clamp((92 - cwSt(c, 'tyre')) / 15, 0.2, 1.5);
      if (!this.cwCliffSaid) { this.cwCliffSaid = 1; this.msg('💥 Squad Battle: the Tyre Cliff arrives on lap 7', true); }
    }
  } else if (it.t[0] === 'w') {
    let wr = W.wear[id] || 0; for (let t = 1; t < T; t++) wr += (c.cwR && c.cwR[t]) || 1;
    const f = clamp((95 - cwSt(c, 'tyre')) / 20, 0.3, 1.5);
    if (this.cwWet0 || wet) lt += 0.015 * s * Math.pow(wr, 1.5) * clamp((95 - cwSt(c, 'cons')) / 20, 0.3, 1.5);   // heat instead of wear
    else {
      lt += 0.02 * s * Math.pow(wr, 1.6) * f;
      if (it.w === 3 && cwSt(c, 'tyre') < 75) {
        lt += 0.5 * s * T;
        if (!c.cwCliff) { c.cwCliff = 1; cwSay('sunday_infinite_gauntlet_and_final', 'infinite_wave_tyre_cliff', { WAVE_NUM: 3, CUMULATIVE_LAPS: (it.w - 1) * 3 + T - 1, DRIVER: bcName(c), LAP: (it.w - 1) * 3 + T }, { i: 0 }); }
      }
    }
    if (c.cwEase) lt += 0.25 * s; else if (c.cwMode === 'push') lt -= 0.1 * s;
  } else if (it.t === 'gf') {
    const r = cwForm(id);
    if (r && r !== 1) lt += (3.5 - r) * 0.03 * s;
    if (W.joker && W.joker[id] === T) lt += 2.5;
  }
  if (W.rev.includes(id) && it.t !== 'duel') lt -= 0.03 * s;   // +3 Consistency after the Class Reveal
  if (cwYips(id)) lt += 0.4 * arNoise(id, T + 1 + (it.w || 0) * 20);
  if (arDirty(this, c)) lt += (it.t === 'sq' && (this.cwWet0 || wet) ? 0.4 : 0.2) * s;
  return lt;
};
hxChain('onLap', (race, c, n) => {
  if (!race.cw || c.out) return;
  const it = race.cw, wet = arWet(race), W = WK.cw, T = n, id = c.d.id;
  if (c.finished) return;
  if (n >= 1 && n < race.laps) {
    // conservation pacing in Waves 1–2: ease off unless at (or near) the bottom
    if (it.t[0] === 'w') {
      c.cwEase = false;
      if (c.cwMode === 'conserve' && it.w <= 2) { const rk = cwRank(race), i = rk.findIndex(x => x.c === c), last = rk[rk.length - 1]; c.cwEase = n === 1 || (i < rk.length - 2 && last.s.avg != null && rk[i].s.avg != null && last.s.avg - rk[i].s.avg >= 0.4); }
      c.cwR = c.cwR || {}; c.cwR[n] = c.cwEase ? 0.5 : c.cwMode === 'push' ? 1.25 : 1;   // the wear this timed lap will put on the tyres
    }
    const dirty = arDirty(race, c), p = (dirty ? 0.035 : 0.004) * Math.max(0.1, 1 - cwSt(c, 'cons') / 110) * (cwYips(id) ? 1.5 : 1);
    if (Math.random() < p) { c.spin = rnd(1.2, 2.6); race.msg(`😬 ${cwShow(id)} ${wet ? 'aquaplanes' : 'locks up'}`, true); if (wet) cwSay('weather_events', 'aquaplaning_slide', { LAP: T, DRIVER: bcName(c), DELTA: c.spin.toFixed(1) }); }
    if (it.t[0] === 'w' && wet && Math.random() < 0.01 * (W.wear[id] || 0) * clamp((90 - cwSt(c, 'wet')) / 15, 0.2, 1.5)) { c.spin = rnd(0.8, 1.8); race.msg(`🌊 ${c.d.code} aquaplanes on worn tyres`, true); cwSay('weather_events', 'aquaplaning_slide', { LAP: (it.w - 1) * 3 + T, DRIVER: bcName(c), DELTA: c.spin.toFixed(1) }); }
    if (it.t === 'gf' && W.joker && W.joker[id] === T) race.msg(`🃏 ${c.d.code} takes the Joker Lap (+2.5 s)`, true);
  }
  cwLapComm(race, c, n);
});
// ---------- a session is over ----------
function cwRows(R) {
  return cwRank(R).map(({ c, s }, i) => ({ id: c.d.id, pos: i + 1, avg: s.avg, best: s.best, valid: s.valid, cnt: s.cnt, n: s.n, out: c.out || null,
    tl: s.laps.map(x => x.pit ? -x.t : x.t), tf: s.laps.map(x => x.pit ? 'p' : x.del ? 'd' : '') }));
}
function cwEliminate(id, st, how) {
  const W = WK.cw; if (!W.alive.includes(id)) return;
  W.alive = W.alive.filter(x => x !== id); W.out[id] = st; W.elim.push({ id, st, how });
}
const cwRowAvg = (R, id) => { const r = R.rows.find(x => x.id === id); return !r ? 1e9 : r.avg == null ? 1e8 : r.avg + (R.rows[0].cnt - r.cnt) * 50; };
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.cw;
  if (!R || R.sprint || !R.cw || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const it = W.seq[W.cur], k = W.cur, rows = cwRows(R), ids = rows.map(r => r.id);
  const RR = W.res[k] = { rows, laps: R.laps, wet: !!R.cwWet0 || arWet(R), fl: R.fastest ? { id: R.fastest.c.d.id, t: R.fastest.t } : null };
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null; W.curT = null;
  if (it.t === 'bg') {
    const dns = W.alive.filter(x => W.black.includes(x) && !ids.includes(x));   // a grid limit: those who could not start go first
    W.bgSurv = ids.slice(0, W.D); const out = ids.slice(W.D).concat(dns);
    RR.out = out; RR.surv = W.bgSurv.slice();
    W.bgSurv.forEach((id, i) => { if (i === 0 || cwMine(id)) cwSay('friday_black_spoon_gauntlet', 'black_spoon_survives', { CODENAME: W.codes[id], DRIVER: cwNm(id), AVG_TIME: rows[i].avg != null ? fmtTime(rows[i].avg) : null, POS: i + 1 }, { feed: 1 }); });
    out.slice().reverse().forEach(id => cwEliminate(id, 'bg', ids.includes(id) ? 'Eliminated in the Black Spoon Gauntlet' : 'Did not start the Black Spoon Gauntlet (grid limit)'));
    out.filter(id => ids.includes(id)).slice(-1).concat(out.filter(cwMine)).forEach(id => cwSay('friday_black_spoon_gauntlet', 'black_spoon_eliminated', { CODENAME: W.codes[id], DRIVER: cwNm(id), POS: ids.indexOf(id) + W.D + 1 }, { feed: 1 }));
  } else if (it.t === 'duel') {
    const losers = [];
    W.pairs.forEach(p => {
      const ab = cwRowAvg(RR, p.b), aw = cwRowAvg(RR, p.w), bw = ab < aw, gap = Math.abs(ab - aw);
      p.win = bw ? p.b : p.w; p.gap = gap < 40 ? gap : null; losers.push(bw ? p.w : p.b);
      if (bw) { W.rev.push(p.b); cwSay('saturday_blind_class_duels', 'black_spoon_upset_reveal', { CODENAME: W.codes[p.b], WHITE_DRIVER: cwNm(p.w), DRIVER: cwNm(p.b), GAP: p.gap != null ? p.gap.toFixed(3) : null }, { feed: 1 }); }
      else if (cwMine(p.b) || cwMine(p.w) || Math.random() < 0.3) cwSay('saturday_blind_class_duels', 'white_spoon_defends', { WHITE_DRIVER: cwNm(p.w), CODENAME: W.codes[p.b], GAP: p.gap != null ? p.gap.toFixed(3) : null, POS: '9–' + (8 + W.pairs.length) }, { feed: 1, i: 0 });
    });
    RR.pairs = JSON.parse(JSON.stringify(W.pairs)); RR.losers = losers.slice();
    losers.sort((a, b) => cwRowAvg(RR, b) - cwRowAvg(RR, a)).forEach(id => cwEliminate(id, 'duel', 'Lost a Blind Class Duel'));
    // the squads: a snake draft by Thursday seed (14–15 cars: the best seed gets a Sunday bye)
    let surv = W.white.concat(W.black).filter(id => W.alive.includes(id)).sort((a, b) => W.seed[a] - W.seed[b]);
    W.byeId = W.bye ? surv[0] : null; if (W.byeId) surv = surv.slice(1);
    const snake = surv.length === 8 ? [0, 1, 1, 0, 0, 1, 1, 0] : [0, 1, 1, 0, 0, 1];
    W.sqA = surv.filter((_, i) => snake[i] === 0); W.sqB = surv.filter((_, i) => snake[i] === 1);
  } else if (it.t === 'sq') {
    const sq = cwSquads(R); RR.sq = sq; RR.sqA = W.sqA.slice(); RR.sqB = W.sqB.slice();
    const aWin = sq.A <= sq.B; W.sqWin = aWin ? 'A' : 'B'; W.sqLose = (aWin ? W.sqB : W.sqA).slice(); W.fin = (aWin ? W.sqA : W.sqB).slice(); if (W.byeId) W.fin.unshift(W.byeId);
    const wn = aWin ? W.sqA : W.sqB;
    cwSay('saturday_squad_battle', 'squad_victory', { SQUAD_ID: W.sqWin, DRIVER_1: cwNm(wn[0]), DRIVER_2: cwNm(wn[1]), DRIVER_3: cwNm(wn[2]), DRIVER_4: wn[3] ? cwNm(wn[3]) : null }, { feed: 1 });
  } else if (it.t === 'sv') {
    const adv = ids.slice(0, 2), out = ids.slice(2).concat(W.sqLose.filter(id => !ids.includes(id)));
    RR.out = out; W.fin = W.fin.concat(adv);
    cwSay('saturday_squad_battle', 'losing_squad_survival', { SURVIVOR_1: cwNm(adv[0]), SURVIVOR_2: adv[1] ? cwNm(adv[1]) : null, ELIM_1: out[0] ? cwNm(out[0]) : null, ELIM_2: out[1] ? cwNm(out[1]) : null, DRIVER: cwNm(adv[1] || adv[0]) }, { feed: 1, i: out.length === 2 ? 0 : 1 });
    out.slice().reverse().forEach(id => cwEliminate(id, 'sv', 'Eliminated in the Survival Shootout'));
    // Sunday's order: by Saturday's squad average
    const SQ = W.res[cwKOf('sq')]; W.fin.sort((a, b) => (a === W.byeId ? -1 : b === W.byeId ? 1 : cwRowAvg(SQ, a) - cwRowAvg(SQ, b)));
  } else if (it.t[0] === 'w') {
    const out = ids[ids.length - 1], pos = W.alive.length;
    R.cars.forEach(c => { const done = cwStat(R, c).done; for (let t = 1; t <= done; t++) W.wear[c.d.id] = (W.wear[c.d.id] || 0) + ((c.cwR && c.cwR[t]) || 1); });
    RR.out = [out]; RR.wear = Object.fromEntries(ids.map(id => [id, +(W.wear[id] || 0).toFixed(2)]));
    W.fin = W.fin.filter(id => id !== out).sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
    cwEliminate(out, it.t, `Eliminated in Wave ${it.w} of the Infinite Gauntlet`);
    cwSay('sunday_infinite_gauntlet_and_final', 'infinite_wave_eliminated', { WAVE_NUM: it.w, DRIVER: cwNm(out), POS: pos }, { feed: 1 });
    if (ids[0]) cwSay('sunday_infinite_gauntlet_and_final', 'infinite_wave_survived', { WAVE_NUM: it.w, DRIVER: cwNm(ids.slice().reverse().find(x => x !== out) || ids[0]) }, { feed: 1, i: it.w >= 3 ? 0 : null });
  } else if (it.t === 'gf') {
    RR.gfRoll = Object.assign({}, W.gfRoll); RR.joker = Object.assign({}, W.joker);
    W.final = ids; W.k++;
    return cwFinish(R, prev);
  }
  W.k++;
  if (!cwNext()) return cwFinish(R, prev);
  WK.stage = 'wbreak'; RACE = null; autosave(); render();
}; })(finishRace);
// the final classification: the Grand Final, then the waves (last out first), the Survival Shootout, the duel losers
// by duel average (P9 and P10 score), then the Gauntlet
function cwClassify() {
  const W = WK.cw, out = [], used = new Set(), add = (id, how) => { if (!id || used.has(id) || !cwEnt(id)) return; used.add(id); out.push({ id, how }); };
  const GF = W.res[cwKOf('gf')];
  (W.final || []).forEach((id, i) => { const r = GF && GF.rows.find(x => x.id === id); add(id, `Grand Final · ${i === 0 ? 'winner' : 'runner-up'}${r && r.avg != null ? ' · avg ' + fmtTime(r.avg) : ''}`); });
  W.seq.filter(x => x.t[0] === 'w').reverse().forEach(x => W.elim.filter(e => e.st === x.t).forEach(e => add(e.id, e.how)));
  const sv = cwOrder('sv'); W.elim.filter(e => e.st === 'sv').map(e => e.id).sort((a, b) => sv.indexOf(a) - sv.indexOf(b)).forEach(id => add(id, 'Eliminated in the Survival Shootout'));
  const DU = W.res[cwKOf('duel')]; W.elim.filter(e => e.st === 'duel').map(e => e.id).sort((a, b) => cwRowAvg(DU, a) - cwRowAvg(DU, b)).forEach(id => { const p = (W.pairs || []).find(x => x.w === id || x.b === id); add(id, `Lost the Blind Class Duel to ${p ? cwCode(p.win) : '—'}`); });
  const bg = cwOrder('bg'), bi = id => bg.includes(id) ? bg.indexOf(id) : 999; W.elim.filter(e => e.st === 'bg').map(e => e.id).sort((a, b) => bi(a) - bi(b)).forEach(id => add(id, W.elim.find(e => e.id === id).how));
  W.alive.forEach(id => add(id, 'Finalist'));
  WK.entries.forEach(e => add(e.d.id, 'Did not take part'));
  return out;
}
function cwFinish(R, prev) {
  const W = WK.cw; if (W.cls) return;
  const cls = cwClassify(); W.cls = cls;
  const laps = {}, best = {};
  W.seq.forEach((x, i) => (W.res[i] && W.res[i].rows || []).forEach(r => { laps[r.id] = (laps[r.id] || 0) + (r.n || 0) + 1; if (r.best != null && (best[r.id] == null || r.best < best[r.id])) best[r.id] = r.best; }));
  R.result = cls.map((x, i) => {
    const e = cwEnt(x.id), live = R.cars.find(c => c.d.id === x.id);
    return { pos: i + 1, c: live || { d: e.d, t: e.t, e }, id: x.id, team: e.t.id, out: null, laps: laps[x.id] || 0, time: null, grid: W.seed[x.id] || i + 1, best: best[x.id] ?? null, stops: 0, cwHow: x.how };
  });
  let fl = null; W.seq.forEach((x, i) => { const f = W.res[i] && W.res[i].fl; if (f && (!fl || f.t < fl.t)) fl = f; });
  if (fl) { const row = R.result.find(r => r.id === fl.id); if (row) R.fastest = { c: row.c, t: fl.t, lap: 0 }; }
  R.wcDone = true;
  const GF = W.res[cwKOf('gf')], a = GF && GF.rows[0], b = GF && GF.rows[1];
  if (cls[0]) cwSay('sunday_infinite_gauntlet_and_final', 'grand_final_winner', { WINNER: cwNm(cls[0].id), RUNNER_UP: cls[1] ? cwNm(cls[1].id) : null, TEAM: cwTeam(cls[0].id), GAP: a && b && a.avg != null && b.avg != null ? (b.avg - a.avg).toFixed(3) : null }, { feed: 1, day: 'Sun' });
  return (prev || finishRace).apply(this, []);
}
if (typeof crBonus === 'function') crBonus = (function (prev) { return function (G0, race, wk) { if (wk && wk.cw) return; return prev.apply(this, arguments); }; })(crBonus);
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  if (!(wk && wk.cw && race && race.wcDone)) return out;
  try {
    const s = G0.results[G0.results.length - 1];
    s.rows.forEach(r => {
      const want = r.pos >= 1 && r.pos <= AR_PTS.length ? AR_PTS[r.pos - 1] : 0, d = want - (r.pts || 0); if (!d) return;
      r.pts = want; const D = G0.drivers[r.id]; if (D) { D.pts += d; if (D.res && D.res.length) D.res[D.res.length - 1] += d; }
      if (G0.teams[r.team]) G0.teams[r.team].pts += d;
    });
  } catch (e) { console.error('cwPoints', e); }
  return out;
}; })(applyRaceResult);
// ---------- quick-sims, skipping ----------
function cwSimOne() {
  const W = WK.cw, k0 = W.k; A.startrace(true);
  if (!RACE || !RACE.cw) return W.k !== k0;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace(); return true;
}
A.cwfp2 = () => { cwFP2(); autosave(); render(); };
A.cwsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all', W = WK.cw;
  CW_QUIET = true;
  try {
    if (!W.fp2) cwFP2();
    const it0 = cwNext(), day0 = it0 && it0.day; let g = 0;
    do { if (!cwSimOne()) break; }
    while (WK.cw && WK.stage === 'wbreak' && g++ < 40 && (v === 'all' || (v === 'day' && cwNext() && cwNext().day === day0)));
  } finally { CW_QUIET = false; }
  if (WK.cw && WK.stage === 'wbreak' && cwWaiting()) toast('Your call first — see the decision box');
  wcKeepScroll(render);
};
A.skipgp = (function (prev) { return function () {
  if (cwOn() && WK.cw.seq.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.cwsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!cwOn()) return prev.apply(this, arguments);
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'quali') { if (WK.Q.stage <= 3) A.runq(true); else A.togrid(true); }
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);
A.cwdec = el => {
  const D = WK.cw.dec, ty = el.dataset.k, v = el.dataset.v;
  if (ty === 'call') D.call = v;
  else if (ty === 'pace') D.pace = v;
  wcKeepScroll(() => { autosave(); render(); });
};
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE || !RACE.cw || !WK.cw) return r;
    const h = `🥄 CLASS WARS · ${esc(CW_NAME[RACE.cw.t].toUpperCase())} · ${RACE.cars.length} CARS`;
    const ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; }
    cwBoard();
  } catch (e) { }
  return r;
}; })(updateRaceUI);
function cwCutAt(R) {
  const W = WK.cw, t = R.cw.t, n = R.cars.length;
  if (t === 'bg') return n > W.D ? [W.D, 'ELIMINATION'] : null;
  if (t === 'sv') return [2, 'ELIMINATED'];
  if (t[0] === 'w') return [n - 1, 'ELIMINATED'];
  return null;
}
function cwRowH(R, c, s, i, lead, cu, extra) {
  const nT = R.laps - 1, id = c.d.id;
  const gap = i === 0 || s.avg == null || !lead || lead.avg == null ? '' : s.cnt < lead.cnt ? `${lead.cnt - s.cnt}L` : '+' + (s.avg - lead.avg).toFixed(3);
  const tags = [WK.cw.black.includes(id) && !cwMasked(id) && WK.cw.rev.includes(id) ? '🔓' : '', cwMasked(id) ? '🥄' : WK.cw.white.includes(id) ? '🤍' : '', c.cwEase ? '🐢' : c.cwMode === 'push' && R.cw.t[0] === 'w' ? '🔥' : ''].filter(Boolean).join('');
  return `${cu && i === cu[0] ? `<div class="ar-cut">${cu[1]}</div>` : ''}<div class="wc-avr ${cu && i >= cu[0] ? 'ar-out' : ''}${c.player ? ' me' : ''}"><span>${extra != null ? extra : i + 1}</span><i style="background:${cwMasked(id) && !c.player ? '#8B949E' : c.t.color}"></i><b>${esc(cwMasked(id) ? cwCodeName(id).slice(0, 14) : c.d.code)}</b><em>${s.avg != null ? fmtTime(s.avg) : '—'}</em><small>${gap}</small><small class="st">${c.out ? 'OUT' : c.laps < 1 ? 'OUT LAP' : c.finished ? '✓' : 'T' + Math.min(nT, c.laps)} ${tags}</small></div>`;
}
function cwBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host) return;
  let el = document.getElementById('cwsb'); if (!el) { el = document.createElement('div'); el.id = 'cwsb'; el.className = 'ar-sb cw-sb'; host.appendChild(el); }
  const R = RACE, W = WK.cw, it = R.cw, rk = cwRank(R), lead = rk[0] && rk[0].s, nT = R.laps - 1, cu = cwCutAt(R), by = new Map(rk.map(x => [x.c.d.id, x]));
  let rows;
  if (it.t === 'duel') rows = W.pairs.map((p, j) => { const b = by.get(p.b), w = by.get(p.w); if (!b || !w) return ''; const bl = b.s.avg != null && w.s.avg != null && b.s.cnt >= w.s.cnt && (b.s.cnt > w.s.cnt || b.s.avg < w.s.avg); return `<div class="ar-cut cw-pair">DUEL ${j + 1}${bl ? ' · UPSET ON' : ''}</div>` + cwRowH(R, b.c, b.s, bl ? 0 : 1, null, null, bl ? '▲' : '') + cwRowH(R, w.c, w.s, bl ? 1 : 0, null, null, bl ? '' : '▲'); }).join('');
  else if (it.t === 'sq') { const sq = cwSquads(R), sec = (nm, ids, v) => `<div class="ar-cut cw-pair">SQUAD ${nm} · ${v < 900 ? fmtTime(v) : '—'}</div>` + rk.filter(x => ids.includes(x.c.d.id)).map((x, i) => cwRowH(R, x.c, x.s, i, lead, null, rk.indexOf(x) + 1)).join(''); rows = sq.A <= sq.B ? sec('A', W.sqA, sq.A) + sec('B', W.sqB, sq.B) : sec('B', W.sqB, sq.B) + sec('A', W.sqA, sq.A); }
  else rows = rk.map(({ c, s }, i) => cwRowH(R, c, s, i, lead, cu)).join('');
  const sub = it.t === 'bg' ? `🥄 Masked Black Spoons · top ${W.D} survive` : it.t === 'duel' ? `⚖️ Car performance 50% equalized${R.cwWet0 ? ' · 🌧 Wet Weather 65%' : ''}` : it.t === 'sq' ? (R.cwWet0 ? '🌧 Spray: dirty air ×2' : '💥 Tyre Cliff laps 7–9') : it.t === 'sv' ? '🔥 Top 2 to Sunday' : it.t[0] === 'w' ? `♾ Cumulative laps ${(it.w - 1) * 3 + 1}–${it.w * 3} · no service${it.w === 3 ? ' · TYRE CLIFF' : ''}` : `🃏 Joker: ${Object.entries(W.joker || {}).map(([id, l]) => `${cwCode(id)} L${l}`).join(' · ')} · 🎲 ${Object.entries(W.gfRoll || {}).map(([id, r]) => `${cwCode(id)} ${r}`).join(' · ')}`;
  const html = `<div class="wc-avh">🥄 ${esc(CW_NAME[it.t].toUpperCase())} · ${nT} TIMED LAPS</div><div class="ar-rb">${esc(sub)}</div>${rows}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
// ---------- the hub between sessions ----------
function cwDecBox() {
  const W = WK.cw, it = cwNext(), D = W.dec, parts = [];
  if (it && it.t === 'pre' && W.bgSurv) {
    const next = W.bgSurv.find(b => !(W.pairs || []).some(p => p.b === b)), mine = W.bgSurv.filter(cwMine).filter(b => !(W.pairs || []).some(p => p.b === b));
    if (mine.length) {
      const b = mine[0], avail = W.white.filter(w => !(W.pairs || []).some(p => p.w === w));
      parts.push(`<div class="ar-dec"><b>📣 Your call-out</b> — “${esc(W.codes[b])}” (${esc(cwEnt(b).d.name)}, P${W.bgSurv.indexOf(b) + 1} on Friday${next !== b ? `; ${W.bgSurv.indexOf(b)} pick${W.bgSurv.indexOf(b) === 1 ? 's' : ''} before you` : ''}) picks a White Spoon. Car performance is 50% equalized, so driver ratings decide.<div class="ar-tgts">${W.white.map(w => { const taken = !avail.includes(w) && next === b; return `<button class="wc-jk ${D.call === w ? 'on' : ''}" data-a="cwdec" data-k="call" data-v="${w}" ${taken ? 'disabled' : ''} title="Driver ${Math.round(cwDrv(cwEnt(w)))} · Wet ${Math.round(cwSt0(w, 'wet'))} · Car ${Math.round(cwCar(cwEnt(w)))}">#${W.seed[w]} ${esc(cwCode(w))} <small>drv ${Math.round(cwDrv(cwEnt(w)))} · wet ${Math.round(cwSt0(w, 'wet'))}</small></button>`; }).join('')}</div><span class="dk-mut">You: driver ${Math.round(cwDrv(cwEnt(b)))} · wet ${Math.round(cwSt0(b, 'wet'))}. Weakest driver among the White Spoons: ${esc(cwCode(W.white.slice().sort((a, c) => cwDrv(cwEnt(a)) - cwDrv(cwEnt(c)))[0]))}.${next !== b ? ' If your pick is taken first, pick again.' : ''}</span></div>`);
    }
  }
  const mineFin = (W.fin || []).filter(cwMine);
  if (it && (it.t[0] === 'w' || it.t === 'sv' || it.t === 'sq') && it.t !== 'gf' && (mineFin.length || (it.t !== 'pre' && W.alive.some(cwMine)))) {
    const id = mineFin[0] || W.alive.find(cwMine), auto = cwSt0(id, 'tyre') >= 82 ? 'conserve' : cwSt0(id, 'tyre') < 72 ? 'flat out' : 'normal';
    parts.push(`<div class="ar-dec"><b>♾ Infinite Gauntlet pacing</b> (${esc(cwEnt(id).d.name)}, Tyre Management ${Math.round(cwSt0(id, 'tyre'))}): the same tyres for up to 12 laps.<div class="ar-tgts">${[['auto', `Auto (${auto})`], ['conserve', 'Conserve in Waves 1–2'], ['normal', 'Normal'], ['push', 'Flat out every wave']].map(([v, l]) => `<button class="wc-jk ${(D.pace || 'auto') === v ? 'on' : ''}" data-a="cwdec" data-k="pace" data-v="${v}">${l}</button>`).join('')}</div><span class="dk-mut">Conserving runs about 0.25 s a lap slower at half the wear (but pushes whenever it nears the bottom); flat out is 0.1 s faster at 125% wear.</span></div>`);
  }
  if (!parts.length) return '';
  return `<div class="wc-ceremony ar-decs cw-decs"><div class="wc-ch">🥄 Your calls</div>${parts.join('')}</div>`;
}
function cwStandBox() {
  const W = WK.cw, cols = W.seq.map((x, k) => ({ t: x.t, k })).filter(x => W.res[x.k] && W.res[x.k].rows);
  const order = { gf: 0, w4: 1, w3: 2, w2: 3, w1: 4, sv: 5, duel: 6, bg: 7 };
  const all = W.qorder.slice().sort((a, b) => (W.alive.includes(a) ? -1 : order[W.out[a]] ?? 9) - (W.alive.includes(b) ? -1 : order[W.out[b]] ?? 9) || W.seed[a] - W.seed[b]);
  const pos = {}; cols.forEach(L => W.res[L.k].rows.forEach(r => (pos[r.id] = pos[r.id] || {})[L.t] = r));
  const short = { bg: 'Gauntlet', duel: 'Duels', sq: 'Squads', sv: 'Survival', w1: 'W1', w2: 'W2', w3: 'W3', w4: 'W4', gf: 'Final' };
  return `<table class="dkfp ar-st"><thead><tr><th>Q</th><th class="l">Driver</th><th class="l hm">Team</th>${cols.map(L => `<th class="ra">${short[L.t]}</th>`).join('')}<th class="l">Status</th></tr></thead><tbody>${all.map(id => {
    const e = cwEnt(id); if (!e) return '';
    const p = (W.pairs || []).find(x => x.w === id || x.b === id);
    const st = W.alive.includes(id) ? [W.white.includes(id) ? '🤍 White Spoon' : W.rev.includes(id) ? '🔓 Revealed (+3 Consistency)' : '🥄 Black Spoon', p && !p.win ? `v ${cwShow(p.w === id ? p.b : p.w)}` : '', W.byeId === id ? '⏭ Sunday bye' : '', W.sqA && W.sqA.includes(id) ? 'Squad A' : W.sqB && W.sqB.includes(id) ? 'Squad B' : '', (W.fin || []).includes(id) ? '🏁 Finalist' : ''].filter(Boolean).join(' · ') : `Out · ${{ bg: 'Gauntlet', duel: 'Class Duel', sv: 'Survival', w1: 'Wave 1', w2: 'Wave 2', w3: 'Wave 3', w4: 'Wave 4' }[W.out[id]] || ''}`;
    const nm = cwMasked(id) && !isMine(e) ? `🥄 “${esc(cwCodeName(id))}”` : `${dkFlag(e.d.nat)} ${esc(e.d.name)}${W.black.includes(id) ? ` <small class="dk-mut">“${esc(cwCodeName(id))}”</small>` : ''}`;
    const col = cwMasked(id) && !isMine(e) ? '#28303D' : e.t.color;
    return `<tr class="${isMine(e) ? 'me' : ''} ${W.alive.includes(id) ? '' : 'ar-gone'}" style="--tc:${col};--ti:${dkInk(col)}"><td class="pos">${W.seed[id]}</td><td class="l">${nm}</td><td class="l hm">${cwMasked(id) && !isMine(e) ? '—' : esc(e.t.name)}</td>${cols.map(L => { const r = pos[id] && pos[id][L.t]; return `<td class="ra">${r ? `P${r.pos} <small>${r.avg != null ? fmtTime(r.avg) : 'DNF'}</small>` : ''}</td>`; }).join('')}<td class="l small">${st}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function cwCommBox() {
  const c = (WK.cw.comm || []).slice(-7).reverse(); if (!c.length) return '';
  return `<div class="wc-comm ar-comm cw-comm"><div class="wc-ch">🎙 Commentary</div>${c.map(x => `<div class="wc-cl"><small>${(CW_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>`;
}
function cwLotNote() {
  if (!cwDice()) return '';
  const W = WK.cw, six = W.black.filter(id => cwRoll(id) === 6 && W.alive.includes(id)), y = W.qorder.filter(id => cwRoll(id) === 1 && W.alive.includes(id));
  if (!six.length && !y.length) return '';
  return `<div class="wc-dice">🎲 ${six.length ? `<b>Black Spoons on a 6:</b> ${six.map(id => esc(cwShowL(id))).join(', ')} — with cars 50% equalized in the duels, a real threat to the White Spoons. ` : ''}${y.length ? `<b>Weekend Yips:</b> ${y.map(id => esc(cwShowL(id))).join(', ')}.` : ''}${W.gfRoll ? ` <b>Grand Final form roll:</b> ${Object.entries(W.gfRoll).map(([id, r]) => `${esc(cwCode(id))} ${r}`).join(', ')}.` : ''}</div>`;
}
function cwSpoons() {
  const W = WK.cw;
  const chip = (id, cls) => { const e = cwEnt(id); const m = cwMasked(id) && !isMine(e); return `<span class="cw-chip ${cls} ${W.alive.includes(id) ? '' : 'gone'} ${isMine(e) ? 'me' : ''}" title="${m ? 'Masked Black Spoon' : esc(e.d.name)}">${m ? '🥄 ' + esc(cwCodeName(id)) : esc(e.d.code)}${W.black.includes(id) && !m ? ` <small>“${esc(cwCodeName(id))}”</small>` : ''}</span>`; };
  return `<div class="cw-spoons"><div><b>🤍 White Spoons</b> ${W.white.map(id => chip(id, 'w')).join('')}</div><div><b>🖤 Black Spoons</b> ${W.black.map(id => chip(id, W.rev.includes(id) ? 'w rv' : 'b')).join('')}</div>${W.pairs && W.pairs.length ? `<div><b>⚔️ Duels</b> ${W.pairs.map(p => `<span class="cw-chip ${p.win ? '' : 'pair'}">${esc(cwShow(p.b))} v ${esc(cwCode(p.w))}${p.win ? ` → <b>${esc(cwCode(p.win))}</b>` : ''} <small>${esc(p.how)}</small></span>`).join('')}</div>` : ''}${W.sqA ? `<div><b>👥 Squads</b> <span class="cw-chip">A: ${W.sqA.map(cwShow).map(esc).join(', ')}</span><span class="cw-chip">B: ${W.sqB.map(cwShow).map(esc).join(', ')}</span>${W.sqWin ? ` → Squad ${W.sqWin} through` : ''}${W.byeId ? ` · ⏭ ${esc(cwCode(W.byeId))} has a Sunday bye` : ''}</div>` : ''}${W.fin && W.fin.length ? `<div><b>🏁 Sunday</b> ${W.fin.map(id => chip(id, 'w')).join('')}</div>` : ''}</div>`;
}
function cwHub() {
  const W = WK.cw, t = WK.track, it = cwNext(), day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> the class split is set — ${W.D} White Spoons (a Friday bye) and ${W.black.length} masked Black Spoons. <b>Friday</b>: FP2, then the Black Spoon Gauntlet.`;
    btn = `<button data-a="cwsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="cwfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else if (it) {
    const n = it.t === 'pre' ? 0 : cwIds(it).length, lap = it.t[0] === 'w' ? CW_TL.w : CW_TL[it.t];
    step = `<b>${CW_DAYN[it.day]}</b> — Next: <b>${esc(cwItemLabel(it))}</b>${it.t === 'pre' ? ` · the ${W.bgSurv.length} Gauntlet survivors pick their White Spoon, #1 first` : ` · 1 out lap + ${lap} timed laps · ${n} cars`}${it.t === 'bg' && n > W.D ? ` · ${n - W.D} go home` : ''}${it.t === 'sv' ? ' · top 2 to Sunday' : ''}${it.t[0] === 'w' ? ' · the slowest goes home' : ''}`;
    const wait = cwWaiting();
    btn = `<button data-a="cwsim" data-v="one">${it.t === 'pre' ? 'Make the call-outs' : 'Sim this session'}</button><button data-a="cwsim" data-v="day">Sim the rest of ${CW_DAYN[it.day]}</button><button data-a="cwsim" data-v="all">⏭ Sim the weekend</button><button class="pri" data-a="startrace" data-enter="1">${it.t === 'pre' ? 'Make the call-outs →' : 'Form up →'}</button>`;
    if (wait) step += ' · <b>make your call below first</b>';
  } else { step = 'The Grand Final is over.'; btn = ''; }
  const plan = `${Math.max(0, W.black.length - W.D)} out on Friday · ${W.D} duels · ${W.bye ? 'a Sunday bye, 3v3 squads' : W.D === 8 ? '4v4 squads' : '3v3 squads'} · ${W.nFin} finalists, ${W.nFin - 2} waves`;
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🥄 Class Wars Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${CW_DAYN[day].toUpperCase()} · ${W.alive.length} STILL IN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${cwLotNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${CW_DAYN[d]}<small>${{ Thu: 'FP1 · Class Seeding', Fri: 'FP2 · Black Spoon Gauntlet', Sat: 'Blind Class Duels · Squad Battle · Survival', Sun: 'Infinite Gauntlet · Grand Final' }[d]}</small></span>`).join('')}</div>
  ${cwSpoons()}${cwDecBox()}${cwCommBox()}
  <h3 class="grp-h">The kitchen so far <span class="dk-mut small">${plan}</span></h3>${cwStandBox()}
  <div class="dk-mut wc-rules">Every round is decided by <b>best average lap</b> (one out lap, then timed laps, all the session's cars together); pit stops only for emergencies and weather. <b>Thursday</b>: one flying lap; the top ${W.D} are <b>🤍 White Spoons</b> (a Friday bye), the rest <b>🖤 Black Spoons</b> under codenames. <b>The Black Spoon Gauntlet</b> (Friday, ${CW_TL.bg} laps): the top ${W.D} survive. <b>The Blind Class Duels</b> (${CW_TL.duel} laps): the survivors call out a White Spoon, #1 first; car performance is <b>50% equalized</b> (in the rain Wet Weather carries 65% of the driver weighting); a Black Spoon who wins sheds the codename and gains <b>+3 Consistency</b>; the losers are classified P9 down by duel average. <b>The Squad Battle</b> (${CW_TL.sq} laps): snake-drafted squads on the squad's average, a Tyre Cliff on laps 7–9 (rain: no cliff, double spray); the winning squad goes through, the losers run a ${CW_TL.sv}-lap <b>Survival Shootout</b> (top 2 through). <b>The Infinite Gauntlet</b> (Sunday): back-to-back ${CW_TL.w}-lap waves on the same tyres, the slowest average out each wave; Wave 3's Tyre Cliff hits Tyre Management under 75. <b>The Grand Final</b>: ${CW_TL.gf} laps, fresh tyres, a fresh d6 form roll and a d10 Joker Lap (+2.5 s). Points 25–18–15–12–10–8–6–4–2–1.</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'the next step'}.</span><span class="sp"></span>${btn}</div></div>`;
}
viewWeekend = (function (prev) { return function () {
  if (cwOn() && WK.cw.seq.length && (WK.stage === 'grid' || WK.stage === 'wbreak')) return cwHub();
  return prev.apply(this, arguments);
}; })(viewWeekend);
deskRaceRes = (function (prev) { return function (sprint) {
  if (sprint || !cwOn() || !WK.cw.cls || !WK.applied) return prev.apply(this, arguments);
  const S = WK.applied.summary, last = G.round >= G.cal.length, pts = new Map(S.rows.map(r => [r.id, r.pts]));
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${WK.cw.cls.map((x, i) => {
    const e = cwEnt(x.id); return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="dk dk-fp dk-res" id="dk"><div class="dk-fptitle">🥄 ${esc(WK.track.short)} Grand Prix — Class Wars<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · CHAMPIONSHIP: ${standingsDrivers(G).slice(0, 3).map((d, i) => `${i + 1}. ${esc(d.code)} ${d.pts}`).join(' · ')}</span></div>
    <div class="dk-fpbox">${tbl}<h3 class="grp-h">The weekend, session by session</h3>${cwStandBox()}${cwCommBox()}</div>
    <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER or Continue to ${last ? 'see the season review' : 'return to HQ'}.</span><span class="sp"></span><button class="pri" data-a="${last ? 'endseason' : 'tohq'}" data-enter="1">Continue</button></div></div>`;
}; })(deskRaceRes);
// ===================== Class Wars commentary (culinary_class_wars_gp_commentary v1.1) =====================
const CW_COMM = {"schema_version": "1.1", "format": "culinary_class_wars_grand_prix", "supported_eras": ["1950-1969", "1970-1989", "1990-2009", "2010-2026"], "modular_tokens": {"ERA_PHRASE": {"1950-1969": ["fighting heavy steering and bias-ply tyres", "nursing fading drum brakes", "wrestling the front-engined machine through the corners"], "1970-1989": ["riding the ground-effect skirts on the limit", "managing brutal turbo lag out of the hairpins", "taming raw mechanical grip"], "1990-2009": ["pushing screaming V10 revs to the limiter", "dancing over the kerbs on grooved rubber", "extracting every millisecond in clean air"], "2010-2026": ["harvesting and deploying battery energy", "battling turbulent dirty air", "trimming active aero down the straights"]}, "TRACK_SECTOR": ["through the opening sequence", "across the middle sector", "out of the final corner", "down the main straight", "through the high-speed sweepers", "under heavy braking into Turn 1"], "PACE_FEEL": ["like metronomic clockwork", "right on the ragged edge", "with surgical precision", "extracting every last tenth", "holding a blistering rhythm", "looking completely at ease"], "CAR_REACTION": ["the chassis planted firmly on the apex", "slight twitch on corner exit", "sparks flying over the kerbs", "not a single wheel out of place", "carrying huge minimum speed", "pushing the grip limit to the maximum"], "WET_CONDITION": ["throwing up a blinding rooster tail of spray", "tiptoeing across glistening asphalt", "searching off-line for wet-weather grip", "fighting aquaplaning over standing water", "tipping the car delicately into standing puddles", "dancing on the edge of traction in the rain"], "CLASS_METAPHOR": ["proving that pure speed has no pedigree", "defending the White Spoon establishment", "fighting to earn their true name on the timing tower", "turning up the heat in the Class Warfare cauldron", "surviving the relentless 12-lap elimination gauntlet"]}, "events": {"thursday_class_split": {"white_spoon_seeded": ["{DRIVER} locks into the Top 8 with a {LAP_TIME} flyer—securing White Spoon status and a Friday bye for {TEAM}!", "Establishment intact: {DRIVER} claims a White Spoon berth and watches Friday's Black Spoon gauntlet from the pit wall."], "black_spoon_assigned": ["Seeded P{POS}, {DRIVER} enters the Black Spoon ranks under the codename '{CODENAME}'—they must survive Friday just to earn a shot at the elites!", "No reputation shields here: {DRIVER} wears the Black Spoon badge as '{CODENAME}' heading into Friday's survival run."]}, "friday_black_spoon_gauntlet": {"gauntlet_start": ["Lights out for the Black Spoon Survival Gauntlet! Seven timed laps—only the top eight underdogs survive to challenge the White Spoons tomorrow!", "Hunger and desperation on track as the Black Spoons fight over seven laps for the right to call out a White Spoon!"], "black_spoon_survives": ["'{CODENAME}' ({DRIVER}) survives the gauntlet in {AVG_TIME} and earns the right to pick a White Spoon rival for Saturday morning!", "Through to the Class Duels! '{CODENAME}' finishes P{POS} in the Black Spoon session to stay alive!"], "black_spoon_eliminated": ["Eliminated without ever revealing their name—'{CODENAME}' ({DRIVER}) misses the Top 8 cut and exits the weekend in P{POS}.", "End of the road on Friday for '{CODENAME}', falling short in the Black Spoon gauntlet."]}, "saturday_blind_class_duels": {"opponent_callout": ["'{CODENAME}' steps up and calls out White Spoon {WHITE_DRIVER}! With car performance 50% equalized, pure driver skill decides this 8-lap duel!", "Bold challenge! Black Spoon '{CODENAME}' targets {WHITE_DRIVER} for a head-to-head Blind Taste-Test duel!"], "black_spoon_upset_reveal": ["CLASS UPSET! '{CODENAME}' defeats White Spoon {WHITE_DRIVER} by {GAP}s! The codename comes off—{DRIVER} claims their true name and a +3 Consistency boost!", "GIANT-KILLER REVEAL! Black Spoon '{CODENAME}' topples {WHITE_DRIVER} on equalized machinery—{DRIVER} marches into the Top 8!"], "white_spoon_defends": ["Class holds firm! White Spoon {WHITE_DRIVER} fends off '{CODENAME}' by {GAP}s over eight equalized laps to advance!", "Pedigree prevails as {WHITE_DRIVER} shuts down '{CODENAME}'s upset bid and eliminates the challenger in P{POS}."]}, "saturday_squad_battle": {"squad_battle_start": ["Eight survivors split into two mixed 4-car squads! Nine timed laps with a late Tyre Cliff—the winning squad advances straight to Sunday!", "Alliances formed across class lines! Squad A vs. Squad B over nine laps—the losing four face a sudden-death survival shootout!"], "squad_victory": ["Squad {SQUAD_ID} dominates the aggregate average! {DRIVER_1}, {DRIVER_2}, {DRIVER_3}, and {DRIVER_4} advance straight to Sunday's Final 6!", "Teamwork delivers! Squad {SQUAD_ID} survives the late Tyre Cliff to lock in four Sunday berths."], "losing_squad_survival": ["Four-lap sudden death for the losing squad! {SURVIVOR_1} and {SURVIVOR_2} snatch the final two Sunday tickets, while {ELIM_1} and {ELIM_2} exit in P7 and P8!", "Survival secured! {DRIVER} claws out of the losing squad shootout to claim the final spot in Sunday's Infinite Gauntlet!"]}, "weather_events": {"wet_equalizer_rain": ["Rain hits the circuit! Natural wet-weather grip takes over—Black Spoons with high Wet Weather ratings smell blood in the spray!", "Downpour declared! Standing water turns every class duel into a pure wet-weather nerve test!"], "mid_session_cloudburst": ["Lap {LAP}: Sudden cloudburst! Rain lashes {TRACK_SECTOR}, forcing an untimed emergency pit stop for wet rubber!", "Lap {LAP}: Torrential rain arrives mid-stint! Cars dive into the pits for wet tyres as grip vanishes!"], "aquaplaning_slide": ["Lap {LAP}: Massive aquaplaning moment for {DRIVER} {TRACK_SECTOR}! Fighting standing water, they lose {DELTA}s on that tour!", "Lap {LAP}: Blinded by spray, {DRIVER} runs wide over a wet kerb, bleeding precious tenths!"]}, "sunday_infinite_gauntlet_and_final": {"infinite_wave_start": ["Wave {WAVE_NUM} of the Infinite Gauntlet gets underway! Three timed laps on cumulative rubber—slowest 3-lap average goes home!", "Six become five, five become four—Wave {WAVE_NUM} begins with zero tyre service allowed between rounds!"], "infinite_wave_tyre_cliff": ["WAVE {WAVE_NUM} TYRE CLIFF! After {CUMULATIVE_LAPS} consecutive laps without service, {DRIVER}'s rubber hits the cliff—pure Tyre Management and Consistency needed now!", "Blistered tyres on Lap {LAP} of Wave {WAVE_NUM}! {DRIVER} is sliding through every corner trying to avoid the elimination drop!"], "infinite_wave_eliminated": ["WAVE {WAVE_NUM} COMPLETE! On cumulative tyre wear with zero service, {DRIVER} posts the slowest 3-lap average and is eliminated in P{POS}!", "The Infinite Gauntlet claims another victim! Worn rubber finally catches up with {DRIVER} over the 3-lap Wave {WAVE_NUM} run—classified P{POS}!"], "infinite_wave_survived": ["Nerves of steel! {DRIVER} nurses heavily degraded tyres across all three laps of Wave {WAVE_NUM} to survive into the next round!", "Relentless endurance from {DRIVER}—{CLASS_METAPHOR} to survive Wave {WAVE_NUM}!"], "grand_final_winner": ["CHEQUERED FLAG! {WINNER} conquers the 12-lap Infinite Gauntlet and defeats {RUNNER_UP} by {GAP}s in the 10-lap Grand Final to claim 25 points for {TEAM}!", "NAME ETCHED ON THE TROPHY! {WINNER} triumphs over {RUNNER_UP} in a dramatic Grand Final duel to take P1!"]}}, "lap_by_lap_commentary": {"lap_1_launch": ["Lap 1: Clean getaway off the out lap as {DRIVER} immediately hooks up {TRACK_SECTOR}, {CLASS_METAPHOR}!", "Lap 1: {DRIVER} wastes zero time building session average, attacking {TRACK_SECTOR} with {CAR_REACTION}.", "Lap 1: Strong opening tour from {DRIVER}—crossing the stripe at {LAP_TIME} to set the early benchmark.", "Lap 1: {DRIVER} settles into the run {PACE_FEEL}, already putting pressure on {RIVAL} on the timing screens.", "Lap 1: {DRIVER} explodes onto the first timed lap, {ERA_PHRASE} and clocking a rapid {LAP_TIME}!"], "clean_air_rhythm": ["Lap {LAP}: Uninterrupted clean air for {DRIVER}, clicking off another {LAP_TIME} {PACE_FEEL}.", "Lap {LAP}: {DRIVER} finds a sweet spot {TRACK_SECTOR}, shaving {DELTA}s off their rolling average.", "Lap {LAP}: Textbook stuff from {DRIVER}—{CAR_REACTION} while {CLASS_METAPHOR}.", "Lap {LAP}: {DRIVER} strings together three purple mini-sectors {TRACK_SECTOR} to tighten their grip on the session.", "Lap {LAP}: {DRIVER} is in a league of their own right now, {ERA_PHRASE} and posting {LAP_TIME}."], "equalized_duel_tension": ["Lap {LAP}: With machinery 50% equalized, {DRIVER} and {RIVAL} are separated by just {GAP}s {TRACK_SECTOR}!", "Lap {LAP}: Pure driver craft on display—{DRIVER} throws the car into the apex with {CAR_REACTION} to match {RIVAL} tenth for tenth!", "Lap {LAP}: Neither driver yielding an inch! {DRIVER} is {ERA_PHRASE} in this head-to-head class showdown!", "Lap {LAP}: Huge commitment from {DRIVER} {TRACK_SECTOR}, slicing {DELTA}s out of {RIVAL}'s advantage!"], "dirty_air_and_traffic": ["Lap {LAP}: {DRIVER} gets a faceful of dirty air behind {RIVAL} {TRACK_SECTOR}, costing {DELTA}s on the stopwatch.", "Lap {LAP}: Tricky traffic for {DRIVER}—forced off the ideal line {TRACK_SECTOR} while trying to protect their average.", "Lap {LAP}: {DRIVER} is right on {RIVAL}'s gearbox, {ERA_PHRASE}, losing crucial aerodynamic load through the fast bends.", "Lap {LAP}: Slight hesitation from {DRIVER} in turbulent wake—a {LAP_TIME} pops up, giving {RIVAL} breathing room."], "infinite_gauntlet_wear": ["Lap {LAP}: Zero tyre changes across this 12-lap gauntlet—{DRIVER} is nursing blistered rubber {TRACK_SECTOR} just to stay ahead of the Wave {WAVE_NUM} cut!", "Lap {LAP}: Car sliding on every exit now, {DRIVER} relies on pure Consistency and Tyre Management to keep the 3-lap wave average alive!", "Lap {LAP}: Survival mode in Wave {WAVE_NUM}—{DRIVER} tips the car delicately into Turn 1 to avoid a fatal lock-up!", "Lap {LAP}: Every tenth is pure agony on worn tyres as {DRIVER} clings to survival by {GAP}s!"], "wet_weather_laps": ["Lap {LAP}: {DRIVER} threads the needle {TRACK_SECTOR}, {WET_CONDITION} to post a brave {LAP_TIME}!", "Lap {LAP}: Blinded by spray behind {RIVAL}, {DRIVER} brakes early {TRACK_SECTOR} to keep the car out of the barriers.", "Lap {LAP}: Supreme feel for grip from {DRIVER}—{WET_CONDITION} and slicing {DELTA}s off their rolling wet average!", "Lap {LAP}: {DRIVER} is {ERA_PHRASE} in torrential conditions, holding a steady {AVG_TIME} average while others slide wide."], "final_lap_dash": ["Final Lap: Everything left on the table! {DRIVER} throws the car {TRACK_SECTOR} with {CAR_REACTION} to lock in the average!", "Final Lap: No holding back now—{DRIVER} is {ERA_PHRASE} in one last all-out assault on the stopwatch!", "Final Lap: {DRIVER} nails the exit {TRACK_SECTOR}—will this final flyer be enough to survive?", "Final Lap: {DRIVER} crosses the line with a final {LAP_TIME}—all eyes turn to the timing screens to see where the average lands!"]}};
function cwFill(t, v) { return t.replace(/\{([A-Z0-9_]+)\}/g, (m, k) => v[k] != null ? v[k] : k === 'ERA_PHRASE' ? pick(CW_COMM.modular_tokens.ERA_PHRASE[wcEra()]) : CW_COMM.modular_tokens[k] ? pick(CW_COMM.modular_tokens[k]) : m); }
const cwCanFill = (t, v) => (t.match(/\{([A-Z0-9_]+)\}/g) || []).every(m => { const k = m.slice(1, -1); return v[k] != null || CW_COMM.modular_tokens[k]; });
function cwLine(cat, ev, v, i) {
  const pool = (cat === 'lap' ? CW_COMM.lap_by_lap_commentary[ev] : (CW_COMM.events[cat] || {})[ev]) || [];
  const list = i != null && pool[i] && cwCanFill(pool[i], v) ? [pool[i]] : pool.filter(t => cwCanFill(t, v));
  return list.length ? cwFill(pick(list), v) : null;
}
function cwSay(cat, ev, v, o = {}) {
  const s = cwLine(cat, ev, v || {}, o.i); if (!s) return null;
  const W = WK && WK.cw;
  if (o.feed && W) { const it = W.seq[W.cur != null ? W.cur : W.k]; W.comm.push({ s, day: o.day || (!W.fp2 ? 'Thu' : it ? it.day : 'Sun') }); if (W.comm.length > 150) W.comm.shift(); }
  if (typeof RACE !== 'undefined' && RACE && RACE.cw && typeof bcComm === 'function' && !CW_QUIET) { CW_SAYING = true; try { bcComm(o.who || 'pbp', s, o.prio || 2); } finally { CW_SAYING = false; } }
  return s;
}
if (typeof bcComm === 'function') bcComm = (function (prev) { return function () { if (typeof RACE !== 'undefined' && RACE && RACE.cw && !CW_SAYING) return; return prev.apply(this, arguments); }; })(bcComm);
function cwLapComm(race, c, n) {
  if (CW_QUIET || race !== RACE || n < 1) return;
  race.cwLL = race.cwLL || {}; if (race.cwLL[n]) return; race.cwLL[n] = 1;
  const W = WK.cw, it = race.cw, rk = cwRank(race), i = rk.findIndex(x => x.c === c), s = rk[i].s, T = n, cu = cwCutAt(race);
  let riv = rk[i === 0 ? 1 : i - 1];
  if (it.t === 'duel') { const p = W.pairs.find(x => x.b === c.d.id || x.w === c.d.id); const o = p && rk.find(x => x.c.d.id === (p.b === c.d.id ? p.w : p.b)); if (o) riv = o; }
  const last = s.laps[s.laps.length - 1], gap = riv && riv.s.avg != null && s.avg != null ? Math.abs(s.avg - riv.s.avg) : null;
  const L = it.t[0] === 'w' ? (it.w - 1) * 3 + T : T;
  const nm = x => cwMasked(x.d.id) ? `“${cwCodeName(x.d.id)}”` : bcName(x);
  const v = { DRIVER: nm(c), TEAM: c.t.name, LAP: L, LAP_TIME: last ? fmtTime(last.t) : null, AVG_TIME: s.avg != null ? fmtTime(s.avg) : null, RIVAL: riv ? nm(riv.c) : null, GAP: gap != null ? gap.toFixed(3) : null, DELTA: gap != null ? gap.toFixed(3) : (0.1 + Math.random() * 0.3).toFixed(3), WAVE_NUM: it.w || null };
  if (n === 1) {
    if (it.t === 'bg') cwSay('friday_black_spoon_gauntlet', 'gauntlet_start', {}, { prio: 3, i: race.cars.length > W.D ? null : 1 });
    else if (it.t === 'duel' && race.cwWet0) cwSay('weather_events', 'wet_equalizer_rain', {}, { prio: 3 });
    else if (it.t === 'sq') cwSay('saturday_squad_battle', 'squad_battle_start', {}, { prio: 3, i: W.sqA.length === 4 ? null : 1 });
    else if (it.t[0] === 'w') cwSay('sunday_infinite_gauntlet_and_final', 'infinite_wave_start', { WAVE_NUM: it.w }, { prio: 3 });
    return;
  }
  const w = race.wet || 0, w0 = race.cwW0 != null ? race.cwW0 : w; race.cwW0 = w;
  if (w0 < 0.25 && w > 0.4 && !race.cwCB) { race.cwCB = 1; cwSay('weather_events', 'mid_session_cloudburst', { LAP: L }, { feed: 1 }); return; }
  let ev;
  if (n === race.laps - 1) ev = 'final_lap_dash';
  else if (T === 2 && it.t[0] !== 'w') { ev = 'lap_1_launch'; const l1 = s.laps[0]; v.LAP_TIME = l1 ? fmtTime(l1.t) : v.LAP_TIME; }
  else if (arWet(race) && Math.random() < 0.5) ev = 'wet_weather_laps';
  else if (it.t === 'duel' && Math.random() < 0.6) ev = 'equalized_duel_tension';
  else if (it.t[0] === 'w' && Math.random() < 0.6) ev = 'infinite_gauntlet_wear';
  else if (arDirty(race, c)) ev = 'dirty_air_and_traffic';
  else ev = 'clean_air_rhythm';
  cwSay('lap', ev, v, { prio: 1 });
}

// ===================== FIA documents =====================
docSched = (function (prev) { return function (wk) {
  if (wk && wk.cw) return { fp: [[-1, 750, 60], [0, 690, 60]], q: [-1, 960, 60], race: [2, 840] };
  return prev.apply(this, arguments);
}; })(docSched);
const CW_DOCAT = { bg: [0, 870], pre: [1, 570], duel: [1, 600], sq: [1, 900], sv: [1, 1080], w1: [2, 780], w2: [2, 800], w3: [2, 820], w4: [2, 840], gf: [2, 870] };
function cwDocsSessions() {
  const W = WK.cw, have = k => docState().list.some(d => d.key === k);
  if (!W.seq.length) return;
  if (!have('cwsplit')) docAdd('cwsplit', 'Decision - Class Seeding', 'Decision', -1, 1060, { kind: 'cwnote', title: 'Class Seeding - White and Black Spoons', lines: [`White Spoons (seeds 1-${W.D}, a bye to Saturday): ${W.white.map(id => `${cwEnt(id).d.name} (${cwTeam(id)})`).join('; ')}.`, `Black Spoons (seeds ${W.D + 1}-${W.qorder.length}) enter the Black Spoon Gauntlet under codenames, published here for the record: ${W.black.map(id => `"${W.codes[id]}" - Car ${cwEnt(id).d.num ?? ''}`).join('; ')}.`, `Plan: ${Math.max(0, W.black.length - W.D)} Black Spoon(s) eliminated on Friday; ${W.D} Blind Class Duels on Saturday morning; ${W.bye ? 'the best-seeded survivor receives a Sunday bye; two 3-car squads' : W.D === 8 ? 'two 4-car squads' : 'two 3-car squads'} in the Squad Battle; ${W.nFin} finalists in the Infinite Gauntlet (${W.nFin - 2} waves).`] });
  W.seq.forEach((it, k) => {
    const R = W.res[k]; if (!R || R.skip) return;
    const at = CW_DOCAT[it.t] || [1, 900], end = at[1] + Math.round(((R.laps || 2) * (WK.track.base || 90)) / 60) + 6;
    if (it.t === 'pre') {
      if (have('cwcall') || !W.pairs) return;
      docAdd('cwcall', 'Decision - Class Duel Call-Outs', 'Decision', at[0], at[1] - 15, { kind: 'cwnote', title: 'Blind Class Duels - Call-Outs', lines: [`The Black Spoon Gauntlet survivors called out their opponents in order of their Friday finish.`].concat(W.pairs.map((p, i) => `${i + 1}. "${W.codes[p.b]}" (Car ${cwEnt(p.b).d.num ?? ''}) calls out ${cwEnt(p.w).d.name} (White Spoon seed ${W.seed[p.w]}) - ${p.how}.`)).concat((W.byes || []).length ? [`Not called out (walk through to the Squad Battle): ${W.byes.map(id => cwEnt(id).d.name).join(', ')}.`] : []).concat(['Car performance is 50% equalized in the duels. A Black Spoon who wins sheds the codename and gains +3 Consistency for the rest of the weekend.']) });
      return;
    }
    if (!R.rows || have('cwr' + k)) return;
    const st = {}, note = {};
    (R.out || []).forEach(id => st[id] = 'ELIMINATED');
    if (it.t === 'bg') { (R.surv || []).forEach(id => st[id] = 'SURVIVES'); R.rows.forEach(r => note[r.id] = W.codes[r.id] ? `"${W.codes[r.id]}"` : ''); }
    if (it.t === 'duel') (R.pairs || []).forEach((p, i) => { note[p.b] = `D${i + 1} B`; note[p.w] = `D${i + 1} W`; st[p.win] = p.win === p.b ? 'WINS · REVEALED' : 'WINS'; st[p.win === p.b ? p.w : p.b] = 'ELIMINATED'; });
    if (it.t === 'sq') { (R.sqA || []).forEach(id => note[id] = 'SQUAD A'); (R.sqB || []).forEach(id => note[id] = 'SQUAD B'); R.rows.forEach(r => st[r.id] = note[r.id] === 'SQUAD ' + W.sqWin ? 'TO SUNDAY' : 'SURVIVAL'); }
    if (it.t === 'sv' || it.t[0] === 'w') R.rows.forEach(r => { if (!st[r.id]) st[r.id] = 'ADVANCES'; });
    if (it.t[0] === 'w') R.rows.forEach(r => note[r.id] = R.wear ? 'WEAR ' + R.wear[r.id] : '');
    if (it.t === 'gf') R.rows.forEach((r, i) => { st[r.id] = i === 0 ? 'WINNER' : 'RUNNER-UP'; note[r.id] = `d6 ${(R.gfRoll || {})[r.id] || '-'} · J${(R.joker || {})[r.id] || '-'}`; });
    const rule = { bg: `Black Spoons only. Best average over ${CW_TL.bg} timed laps; the top ${W.D} survive to the Blind Class Duels.`,
      duel: `Best average over ${CW_TL.duel} timed laps; each duel is decided between its two drivers (D = duel, B = Black Spoon, W = White Spoon). Car performance 50% equalized${R.wet ? '; wet: Wet Weather 65% of the driver weighting' : ''}. Losers are classified by duel average.`,
      sq: `Best average over ${CW_TL.sq} timed laps; the squad's average is the mean of its drivers' averages (A ${R.sq ? fmtTime(R.sq.A) : '-'}, B ${R.sq ? fmtTime(R.sq.B) : '-'}). ${R.wet ? 'Wet: no Tyre Cliff, dirty-air spray doubled.' : 'Tyre Cliff on laps 7-9.'} Squad ${W.sqWin} advances to Sunday.`,
      sv: `The losing squad. Best average over ${CW_TL.sv} timed laps; the top 2 advance to Sunday.`,
      gf: `${CW_TL.gf} timed laps on fresh tyres. Each finalist rolled a fresh d6 form roll and a d10 Joker Lap (+2.5 s on that lap).` }[it.t] || `Wave ${it.w}: best average over ${CW_TL.w} timed laps on the tyres used since Wave 1 (no service between waves); WEAR is the cumulative tyre wear (laps). ${it.w === 3 ? 'Tyre Cliff: Tyre Management under 75 suffers severe degradation. ' : ''}The slowest is eliminated.`;
    docAdd('cwr' + k, `${CW_NAME[it.t]} Classification`, 'Timing Sheet', at[0], end, { kind: 'cwses', t: it.t, label: `${CW_NAME[it.t]} Classification`, rows: R.rows, st, note, tln: (R.laps || 2) - 1, rule, codes: W.codes });
  });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.cw || !WK.entries) return prev.apply(this, arguments);
  const S = docState();
  if (!S.cwDates) { const a = docDay(WK, -1), b = docDay(WK, 2); S.dates = (a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()).padStart(2, '0') : docDateStr(a).replace(/ \d{4}$/, '')) + ' - ' + docDateStr(b); S.cwDates = 1; S.cw = 1; }
  if (!S.list.some(d => d.key === 'entry')) docAdd('entry', 'Entry List', 'Entry List', -1, 630, { kind: 'entry' });
  const oQ = docQuali, oG = docGrid, oR = docRace; let fin = null;
  docQuali = (sprint, final) => {
    const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
    const sc = docSched(WK).q, prov = docState().list.find(d => d.key === 'qP');
    const body = prov ? { kind: 'quali', final, ref: 'qP', cwSeed: 1 } : Object.assign({ kind: 'quali', final, cwSeed: 1 }, docQRows(QS, false));
    docAdd(final ? 'qF' : 'qP', `${final ? 'Final' : 'Provisional'} Class Seeding Classification`, 'Timing Sheet', sc[0], sc[1] + sc[2] + (final ? rint(30, 45) : rint(3, 9)), body);
  };
  docGrid = () => { };
  docRace = s => { fin = s; };
  try { prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
  cwDocsSessions();
  if (fin) cwDocFinal(fin);
  docTab();
}; })(docsSync);
function cwDocFinal(s) {
  const S = docState(); if (S.list.some(d => d.key === 'rF') || !WK.cw.cls) return;
  const D = docRaceData(s), end = 870 + 20, pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const cw = { rows: WK.cw.cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })) };
  docAdd('rP', 'Provisional Class Wars Classification', 'Timing Sheet', 2, end + rint(4, 9), { kind: 'race', final: false, data: D, cw });
  docAdd('rF', 'Final Class Wars Classification', 'Timing Sheet', 2, end + rint(90, 120), { kind: 'race', final: true, ref: 'rP' });
  docAdd('champ', 'Championship Points', 'Championship Points', 2, end + rint(95, 130), { kind: 'champ', upto: WK.round + 1 });
}
function cwPaper(doc) {
  const D = DOCV.set || WK.docs, B = doc.body;
  const E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
  const foot = `<div class="fd-foot">Simulated in Chequered Decades — Class Wars weekend.</div>`;
  const drv = x => `<td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>`;
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'cwnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>`);
  if (B.kind === 'cwses') {
    const nT = B.tln, lead = B.rows[0], two = nT > 5;
    const tr = r => { const x = E(r.id), tl = r.tl || [], sp = two ? ' rowspan="2"' : '';
      const lc = i => { const t = tl[i], f = (r.tf || [])[i]; return i >= nT ? '<td></td>' : `<td class="fd-lap${f === 'p' ? ' fd-neu' : f === 'd' ? ' fd-del' : ''}">${t == null ? '' : `<small>${i + 1}</small>${docLap(Math.abs(t))}`}${f === 'p' ? '<sup>P</sup>' : ''}</td>`; };
      const gap = r === lead || r.avg == null || lead.avg == null ? '' : r.cnt < lead.cnt ? `${lead.cnt - r.cnt} LAP${lead.cnt - r.cnt > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
      const tail = `<td${sp}>${esc((B.note || {})[r.id] || '')}</td><td${sp}><b>${r.out ? 'DNF' : ''}${r.avg != null ? (r.out ? ' · ' : '') + docLap(r.avg) : ''}</b></td><td${sp}>${gap}</td><td${sp}><b>${(B.st || {})[r.id] || ''}</b></td>`;
      const head = `<td${sp}>${r.pos}</td>` + drv(x).replace(/<td/g, '<td' + sp);
      return two ? `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr><tr class="fd-l2">${[5, 6, 7, 8, 9].map(lc).join('')}</tr>` : `<tr class="fd-l1">${head}${Array.from({ length: 5 }, (_, i) => lc(i)).join('')}${tail}</tr>`; };
    return page(B.label, `<table class="fd-tab fd-time fd-rt fd-wcav"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th colspan="5" class="fd-lapsh">TIMED LAPS${nT > 5 ? ` (1–5 · 6–${nT})` : ''}</th><th></th><th>AVERAGE</th><th>GAP</th><th>STATUS</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table><div class="fd-pens"><h4>RULES</h4><div>${esc(B.rule || '')} Laps with an emergency pit stop (P) are untimed.</div></div>`);
  }
  return '';
}
function cwPaperFinal(doc, B) {
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '' };
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${B.final ? 'Final' : 'Provisional'} Class Wars Classification`)}
    <table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l">RESULT</th><th>PTS</th></tr></thead><tbody>${B.cw.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td class="l">${esc(r.how)}</td><td><b>${r.pts}</b></td></tr>`; }).join('')}</tbody></table>
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>The Grand Final, then the Infinite Gauntlet waves (last eliminated first), the Survival Shootout, the losers of the Blind Class Duels by duel average and the Black Spoon Gauntlet. Points 25-18-15-12-10-8-6-4-2-1.</div></div>
    <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — Class Wars weekend.</div></div>`;
}
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || (WK && WK.docs), raw = doc && doc.body;
  if (!raw) return prev.apply(this, arguments);
  if (/^cw/.test(raw.kind || '')) return cwPaper(doc);
  const src = raw.ref && D ? (D.list.find(d => d.key === raw.ref) || {}).body : null;
  if (raw.kind === 'race' && (raw.cw || (src && src.cw))) return cwPaperFinal(doc, Object.assign({}, src || {}, raw, { cw: raw.cw || src.cw }));
  let out = prev.apply(this, arguments);
  if (raw.kind === 'quali' && (raw.cwSeed || (src && src.cwSeed))) out = out.replace(/Qualifying Session/g, 'Class Seeding Session').replace('POLE POSITION LAP', 'TOP WHITE SPOON');
  return out;
}; })(docPaper);

// ===================== The calendar archive =====================
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    const s = G0.results[G0.results.length - 1], W = wk && wk.cw;
    if (s && W && W.cls) {
      const keys = ['seq', 'res', 'alive', 'out', 'elim', 'seed', 'qorder', 'white', 'black', 'rev', 'codes', 'D', 'bye', 'byeId', 'nFin', 'bgSurv', 'pairs', 'byes', 'sqA', 'sqB', 'sqWin', 'sqLose', 'fin', 'gfRoll', 'joker', 'final', 'cls', 'comm', 'wear'];
      s.cw = JSON.parse(JSON.stringify(Object.fromEntries(keys.map(k => [k, W[k] === undefined ? null : W[k]]))));
      Object.assign(s.cw, { k: W.seq.length, fp2: 1, dec: {} });
      s.cw.ent = Object.fromEntries(wk.entries.map(e => [e.d.id, e.t.id]));
    }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
dkArchive = (function (prev) { return function () {
  const k = DK2.arch && DK2.arch.k, r = k != null && G.results[k];
  if (!r || !r.cw) return prev.apply(this, arguments);
  const A0 = r.arch || {}, fps = (A0.fp || []).map((_, i) => ['fp' + i, 'FP' + (i + 1)]);
  const S = r.cw, tabs = [...fps, ['cwq', 'Class Seeding'], ['cwfri', 'Black Spoon Gauntlet'], ['cwsat', 'Saturday'], ['cwsun', 'Sunday'], ['race', 'Final Classification']];
  const want = DK2.arch.tab, tab = tabs.some(x => x[0] === want) ? want : 'race';
  DK2.arch.tab = tab.startsWith('fp') ? tab : 'race';
  let html; try { html = prev.apply(this, arguments); } finally { DK2.arch.tab = tab; }
  const tabsH = `<span class="dk-tabs2">${tabs.map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="dkarchtab" data-v="${v}">${l}</button>`).join('')}</span>`;
  html = html.replace(/<span class="dk-tabs2">[\s\S]*?<\/span><span class="sp"><\/span>/, tabsH + '<span class="sp"></span>');
  if (tab.startsWith('fp')) return html;
  const nav = (html.match(/<div class="dk-pagebar">[\s\S]*?<button class="dk-backbtn"[^>]*>Back<\/button><\/div>/) || [''])[0];
  const t = TRACK_BY_ID[r.track] || roundTrack(G, k);
  const head = `<div class="dk-reshead">${dkFlag(t.cc, 'lg')}<div><h1>🥄 Class Wars Grand Prix - ${esc(t.short)}</h1><div class="dk-mut">${esc(t.name)} | Round ${k + 1} of ${G.cal.length} | ${G.year} | ${tabs.find(x => x[0] === tab)[1]}</div></div></div>`;
  const ents = Object.entries(S.ent || {}).map(([id, tid]) => ({ d: G.drivers[id], t: G.teams[tid] })).filter(e => e.d && e.t);
  const keep = WK, keepA = CW_ARCH; WK = { cw: Object.assign({}, S, { alive: [] }), entries: ents, track: t, round: k, stage: 'results', docs: null }; CW_ARCH = true;
  let body;
  try {
    const pts = new Map((r.rows || []).map(x => [x.id, x.pts]));
    const nmC = id => { const e = cwEnt(id); return `${dkFlag(e.d.nat)} ${esc(e.d.name)}${S.black.includes(id) ? ` <small class="dk-mut">“${esc(S.codes[id])}”</small>` : ''}`; };
    const sesTable = (it, R) => `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Average</th><th class="ra">Best</th><th class="l">Status</th></tr></thead><tbody>${R.rows.map(x => { const e = cwEnt(x.id); if (!e) return ''; const p = (R.pairs || []).find(q => q.b === x.id || q.w === x.id); const st = (R.out || []).includes(x.id) ? '❌ Eliminated' : it.t === 'duel' && p ? (p.win === x.id ? (p.b === x.id ? '🔓 Wins · revealed' : '✅ Wins') : `❌ Lost to ${esc(cwCode(p.win))}`) + ` <small class="dk-mut">v ${esc(cwCode(p.b === x.id ? p.w : p.b))}</small>` : it.t === 'sq' ? ((R.sqA || []).includes(x.id) ? 'Squad A' : 'Squad B') : '✅ Through'; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(x.pos).padStart(2, '0')}</td><td class="l">${nmC(x.id)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra"><b>${x.avg != null ? fmtTime(x.avg) : 'DNF'}</b></td><td class="ra">${x.best != null ? fmtTime(x.best) : ''}</td><td class="l">${st}</td></tr>`; }).join('')}</tbody></table>`;
    const ses = t0 => S.seq.map((it, kk) => ({ it, R: S.res[kk] })).filter(x => (t0 === 'w' ? x.it.t[0] === 'w' : x.it.t === t0) && x.R && x.R.rows).map(x => `<h3 class="grp-h">${esc(CW_NAME[x.it.t])}${x.it.t === 'sq' && x.R.sq ? ` <span class="dk-mut small">A ${fmtTime(x.R.sq.A)} · B ${fmtTime(x.R.sq.B)}</span>` : ''}</h3>${sesTable(x.it, x.R)}`).join('');
    if (tab === 'cwq') { const Q = A0.q && A0.q.rounds && A0.q.rounds[0], qt = new Map(Q ? Q.res.map(x => [x[0], x[2]]) : []); body = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Lap</th><th class="l">Class</th></tr></thead><tbody>${S.qorder.map((id, i) => { const e = cwEnt(id); if (!e) return ''; return `<tr style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${nmC(id)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra">${qt.get(id) != null ? fmtTime(qt.get(id)) : ''}</td><td class="l">${S.white.includes(id) ? '🤍 White Spoon' : '🖤 Black Spoon'}</td></tr>`; }).join('')}</tbody></table>`; }
    else if (tab === 'cwfri') body = ses('bg');
    else if (tab === 'cwsat') body = `${(S.pairs || []).length ? `<div class="cw-spoons"><div><b>⚔️ Call-outs</b> ${S.pairs.map(p => `<span class="cw-chip">“${esc(S.codes[p.b])}” (${esc(cwCode(p.b))}) v ${esc(cwCode(p.w))} → <b>${esc(cwCode(p.win))}</b> <small>${esc(p.how)}</small></span>`).join('')}</div></div>` : ''}${ses('duel')}${ses('sq')}${ses('sv')}`;
    else if (tab === 'cwsun') body = `${S.byeId ? `<div class="cw-spoons"><div>⏭ Sunday bye: <b>${esc(cwCode(S.byeId))}</b></div></div>` : ''}${ses('w')}${ses('gf')}`;
    else body = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${S.cls.map((x, i) => { const e = cwEnt(x.id); if (!e) return ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${nmC(x.id)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>${(S.comm || []).length ? `<div class="wc-comm ar-comm cw-comm"><div class="wc-ch">🎙 The weekend in commentary</div>${S.comm.map(x => `<div class="wc-cl"><small>${(CW_DAYN[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('')}</div>` : ''}`;
  } finally { WK = keep; CW_ARCH = keepA; }
  return `<div class="dk dk-fp dk-res dk-arch" id="dk">${nav}${head}<div class="dk-fpbox wc-archbox">${body}</div></div>`;
}; })(dkArchive);
// the Pit Wall: the session's twist for each of your cars
function cwWallLine(c) {
  if (!RACE || !RACE.cw) return '';
  const W = WK.cw, t = RACE.cw.t, id = c.d.id, p = (W.pairs || []).find(x => x.b === id || x.w === id);
  return [cwMasked(id) ? `<span class="wc-jk on">🥄 “${esc(cwCodeName(id))}”</span>` : W.white.includes(id) ? '<span class="wc-jk">🤍 White Spoon</span>' : '', W.rev.includes(id) ? '<span class="wc-jk on">🔓 +3 Consistency</span>' : '', t === 'duel' && p ? `<span class="wc-jk">⚔️ v ${esc(cwShow(p.b === id ? p.w : p.b))} · cars 50% equalized</span>` : '', t === 'sq' ? `<span class="wc-jk">👥 Squad ${W.sqA.includes(id) ? 'A' : 'B'}</span>` : '', t[0] === 'w' ? `<span class="wc-jk ${c.cwEase ? 'on' : ''}">♾ ${c.cwEase ? 'Conserving' : c.cwMode === 'push' ? 'Flat out' : 'Normal'} · wear ${(W.wear[id] || 0).toFixed(1)}</span>` : '', t === 'gf' ? `<span class="wc-jk on">🎲 ${W.gfRoll[id]} · 🃏 lap ${W.joker[id]}</span>` : ''].filter(Boolean).join('');
}
dkWall = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.cw) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = cwWallLine(c); return x ? `<div class="dk-cmd1 wc-jkr"><b style="--tc:${c.t.color}">${esc(c.d.code)}</b>${x}</div>` : ''; }).join('');
}; })(dkWall);
if (typeof mgCards === 'function') mgCards = (function (prev) { return function (kind) {
  const r = prev.apply(this, arguments);
  if (kind !== 'race' || !RACE || !RACE.cw) return r;
  return r + RACE.cars.filter(c => c.player).map(c => { const x = cwWallLine(c); return x ? `<div class="wc-jkr mg">${esc(c.d.code)} ${x}</div>` : ''; }).join('');
}; })(mgCards);
