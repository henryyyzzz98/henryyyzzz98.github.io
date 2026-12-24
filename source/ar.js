// ===================== Amazing Race Grand Prix (weekend format, chosen in the Season Planner) =====================
// Every session is decided by best average lap (one out lap, then timed laps, all active cars together). Pit stops are
// banned except weather emergencies and repairs.
// Thursday FP1 + one-lap Qualifying (pole earns the Express Pass) · Friday FP2 + Leg 1 (6 laps, all cars) · Saturday AM
// Leg 2 (7 laps: the Yield, the Fast Forward, a Detour and a Consistency/Wet Roadblock) · Saturday PM Leg 3 (7 laps: the
// U-Turn, the Intersection, a Detour and a Tyre Roadblock) · Sunday the Final Leg (10 laps: a Detour and a d10 Joker Lap).
// The slowest are eliminated at the Pit Stop Mat after Legs 1–3 so that 8 finalists reach Sunday; the field is trimmed
// evenly whatever its size. One of Legs 2 and 3 is secretly a Non-Elimination Leg: the last driver is saved but carries a
// +2.5 s Speed Bump into the next leg (on Leg 3 that means 9 finalists). After Legs 2 and 3 the last safe car and the first
// one out run a one-lap Pit Mat Head-to-Head for survival. Points 25–18–15–12–10–8–6–4–2–1 on the final classification.
const AR_TL = { 1: 6, 2: 7, 3: 7, 4: 10, ff: 2, mat: 1 };
const AR_LEGN = { 1: 'Leg 1 · The Starting Line', 2: 'Leg 2', 3: 'Leg 3', 4: 'The Final Leg' };
const AR_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const AR_DAYN = { Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
let AR_QUIET = false, AR_ARCH = false;
const arPossible = () => !!(G && G.timeline);
function isAR(G0, i) { return planHas(G0, 'arR', i); }
isCC = notWhen((G0, i) => isAR(G0, i), isCC);
isWC = notWhen((G0, i) => isAR(G0, i), isWC);
isH2GP = notWhen((G0, i) => isAR(G0, i), isH2GP);
isSprintRound = notWhen((G0, i) => isAR(G0, i), isSprintRound);
const arOn = () => !!(WK && WK.ar);
const arEnt = fmtEnt;
const arCode = id => { const e = arEnt(id); return e ? e.d.code : id; };
const arNm = id => { const e = arEnt(id); return e ? bcName(e) : id; };
const arDice = () => !AR_ARCH && lotOn(G) && G.lot.applied === lotKey(G) && !!G.lot.last;
const arYips = id => arDice() && G.lot.last.eff.d && G.lot.last.eff.d[id] && G.lot.last.eff.d[id].r === 1;
const arFlaw = id => { const e = arEnt(id); return !!(e && arDice() && G.lot.last.eff.t && G.lot.last.eff.t[e.t.id] && G.lot.last.eff.t[e.t.id].r === 1 && G.lot.last.eff.t[e.t.id].how !== 'life'); };
const arWet = r => (r && r.wet || 0) > 0.3;
const arS = r => ((r && r.track && r.track.base) || 90) / 90;

// ---------- the season's qualifying rules are put back after Thursday ----------
fmtSeeding({
  key: 'ar', is: (G0, i) => isAR(G0, i), ok: L => L.length >= 10, few: 'Too few cars for an Amazing Race weekend',
  state: () => ({ k: 0, seq: [], res: {}, alive: [], out: {}, elim: [], nel: Math.random() < 0.5 ? 2 : 3, pass: null, passUsed: null, fp2: false, comm: [], dec: { det: {}, ff: {}, passDet: {} }, board: {}, cur: null, wet: null, plan0: null, lapOff: 0, bump: {}, tpen: {}, ffSkip: {}, fin: false }),
  stages: [['quali', 'Qualifying'], ['grid', 'Legs'], ['race', 'Final Leg']], label: 'Express Pass Qualifying',
  note: () => '🧭 Express Pass Qualifying: one flying lap each. Pole earns the Express Pass; the order seeds the race.',
  built: W => W.seq.length, build: () => arBuild()
});
// the weekend plan: how many go at each Pit Mat (the field trimmed evenly to 8 finalists)
function arBuild() {
  const W = WK.ar, ids = fmtSeedStart(W);
  W.pass = ids[0];
  const E = Math.max(0, ids.length - 8), e1 = Math.ceil(E / 3), e2 = Math.ceil((E - e1) / 2), e3 = E - e1 - e2;
  W.plan = { 1: ids.length - e1, 2: ids.length - e1 - e2, 3: 8 };   // the field still in the race after each leg
  W.planE = [e1, e2, e3];
  W.seq = [{ t: 'leg', n: 1, day: 'Fri' }, { t: 'pre', n: 2, day: 'Sat' }, { t: 'ff', day: 'Sat' }, { t: 'leg', n: 2, day: 'Sat' }, { t: 'mat', n: 2, day: 'Sat' },
    { t: 'pre', n: 3, day: 'Sat' }, { t: 'leg', n: 3, day: 'Sat' }, { t: 'mat', n: 3, day: 'Sat' }, { t: 'pre', n: 4, day: 'Sun' }, { t: 'leg', n: 4, day: 'Sun' }];
  W.k = 0;
  arSay('thursday_starting_line', 'express_pass_pole', { DRIVER: arNm(W.pass), TEAM: arEnt(W.pass).t.name, LAP_TIME: W.poleT ? fmtTime(W.poleT) : null }, { feed: 1, day: 'Thu' });
}
const arLegLabel = n => AR_LEGN[n];
const arItemLabel = it => it.t === 'leg' ? arLegLabel(it.n) : it.t === 'pre' ? (it.n === 4 ? 'Final Leg clue box' : `Leg ${it.n} clue box`) : it.t === 'ff' ? 'Fast Forward' : `Pit Mat Head-to-Head (Leg ${it.n})`;
// who runs a leg: the field still in, less a Fast Forward driver (Leg 2 always; Leg 3 if they made it)
function arRunners(n) {
  const W = WK.ar;
  return W.alive.filter(id => !(n === 2 && W.ffSkip[id]) && !(n === 3 && W.ffSkip[id] === 'ok'));
}
// ---------- the average: timed laps (pit-stop laps untimed), the Intersection, the U-Turn and Fast Forward deficits ----------
function arStat(R, c) {
  const L = fmtLaps(R, c, c.arPit), W = WK.ar;
  let laps = L.map(x => ({ ...x }));
  if (R.ar && R.ar.n === 3 && c.arMate) {   // the Intersection: laps 1–3 shared with the partner
    const m = R.cars.find(x => x.d.id === c.arMate);
    if (m) { const ML = fmtLaps(R, m, m.arPit); laps.forEach(x => { if (x.lap <= 3) { const y = ML.find(z => z.lap === x.lap); if (y) x.t = (x.t + y.t) / 2; } }); }
  }
  const pen = (R.ar && R.ar.t === 'leg' && W.tpen[c.d.id] && R.ar.n === 3) ? W.tpen[c.d.id] : 0;
  return Object.assign(fmtAvg(R, laps, pen), { pen, laps });
}
function arRank(R) { return fmtRank(R, arStat); }

// ---------- the clue box before Legs 2, 3 and the Final: the boards, the Fast Forward, the Detours ----------
const arMine = id => { const e = arEnt(id); return !!(e && isMine(e)); };
const arStat0 = (id, k) => { const e = arEnt(id); if (!e) return 75; if (k === 'rel') return e.t.rel || 80; return e.d[k] || 75; };
const arLegOrder = n => { const W = WK.ar, k = W.seq.findIndex(x => x.t === 'leg' && x.n === n), R = W.res[k]; return R && R.rows ? R.rows.map(r => r.id) : W.qorder.slice(); };
const arHasPass = id => { const W = WK.ar; return W.pass === id && !W.passUsed; };
// AI: the Detour (rulebook §5)
function arAiDet(id, n) {
  const W = WK.ar, dry = !(W.wet > 0.3);
  if (dry && arStat0(id, 'rel') >= 78 && arStat0(id, 'tyre') >= 75) return 'pg';
  if (W.bump[id] === n || (n === 2 && W.board[2] && W.board[2].yield && W.board[2].yield.t === id && !W.board[2].yield.blocked)) return 'pg';
  return 'ss';
}
// AI: the Fast Forward
function arAiFF(id) {
  const W = WK.ar, p = W.seed[id] || 99, dry = !(W.wet > 0.3);
  if (p <= 3) return arYips(id) && Math.random() < 0.35;
  if (p <= 10) return dry && (arStat0(id, 'pace') + arStat0(id, 'cons') + arStat0(id, 'rel')) / 3 >= 82 && Math.random() < 0.35;
  if (p <= 16) return arStat0(id, 'cons') >= 80 && Math.random() < 0.6;
  return false;
}
// AI: the Yield and U-Turn targets — rivals sitting on the elimination bubble
function arAiTarget(att, n) {
  const W = WK.ar, runners = arRunners(n).filter(id => id !== att), order = arLegOrder(n - 1).filter(id => runners.includes(id));
  const cut = Math.max(1, W.plan[n] - (W.alive.length - runners.length)), win = order.slice(Math.max(0, cut - 5), cut + 1);
  let pool = win.length ? win : order;
  if (n === 3 && pool.some(arHasPass) && Math.random() < 0.75) pool = pool.filter(id => !arHasPass(id)) .length ? pool.filter(id => !arHasPass(id)) : pool;
  const st = standingsDrivers(G).map(d => d.id), ai = st.indexOf(att);
  return pool.slice().sort((a, b) => Math.abs(st.indexOf(a) - ai) - Math.abs(st.indexOf(b) - ai))[0] || null;
}
// resolve the clue box (false = waiting for your Fast Forward answer)
function arResolvePre(n) {
  const W = WK.ar, B = W.board[n] = W.board[n] || { det: {}, clean: {}, jk: {} }, D = W.dec;
  if (n === 2 && !B.ffDone) {   // the Fast Forward, offered in qualifying order until claimed
    for (const id of W.qorder.filter(x => W.alive.includes(x))) {
      const ans = arMine(id) ? D.ff[id] : (D.ffAi = D.ffAi || {}, D.ffAi[id] != null ? D.ffAi[id] : (D.ffAi[id] = arAiFF(id)));
      if (ans === undefined) return false;
      if (ans) { B.ff = id; W.ffSkip[id] = 'run'; arSay('fast_forward', 'fast_forward_attempt', { DRIVER: arNm(id), TEAM: arEnt(id).t.name }, { feed: 1 }); break; }
    }
    B.ffDone = 1;
  }
  const runners = arRunners(n);
  if ((n === 2 || n === 3) && !B.board) {   // the Yield / the U-Turn
    const att = W.legWin && W.legWin[n - 1];
    if (att && W.alive.includes(att)) {
      const tgt0 = arMine(att) ? (D['tgt' + n] && runners.includes(D['tgt' + n]) && D['tgt' + n] !== att ? D['tgt' + n] : arAiTarget(att, n)) : arAiTarget(att, n);
      if (tgt0) {
        const prot = arHasPass(tgt0) && !(W.ffSkip[tgt0] === 'fail');
        const block = prot && (arMine(tgt0) ? !!D['block' + n] : Math.random() < (n === 2 ? 0.6 : 0.85));
        B.board = { a: att, t: tgt0, blocked: block, kind: n === 2 ? 'yield' : 'uturn' };
        if (block) W.passUsed = n === 2 ? 'Yield' : 'U-Turn';
        else if (n === 3) W.tpen[tgt0] = (W.tpen[tgt0] || 0) + 3.0;
        const v = { ATTACKER: arNm(att), TARGET: arNm(tgt0) };
        arSay('yield_and_uturn_board', n === 2 ? 'yield_played' : 'uturn_played', v, { feed: 1 });
        if (block) arSay('yield_and_uturn_board', 'express_pass_block', v, { feed: 1 });
      }
    }
    B.board = B.board || { none: 1 };
  }
  // the Detours
  if (n >= 2) runners.forEach(id => {
    const d = arMine(id) ? (D.det[id] || arAiDet(id, n)) : arAiDet(id, n); B.det[id] = d;
    const usePass = arHasPass(id) && W.ffSkip[id] !== 'fail' && (arMine(id) ? !!D.passDet[id] : n === 4 && d === 'pg');
    if (usePass) { B.clean[id] = 1; W.passUsed = 'Detour'; }
    if (arMine(id) || Math.random() < 0.25) arSay('detour_and_roadblock', d === 'pg' ? 'detour_power_and_glory' : 'detour_smooth_and_steady', { DRIVER: arNm(id), TEAM: arEnt(id).t.name }, { feed: 1 });
  });
  if (n === 4) runners.forEach(id => { B.jk[id] = B.jk[id] || 1 + Math.floor(Math.random() * AR_TL[4]); });
  if (n === 3) {   // the Intersection: 1+12, 2+11… in Leg 2 order (a Fast Forward driver who failed starts from the back)
    const o = arLegOrder(2).filter(id => runners.includes(id)); runners.forEach(id => { if (!o.includes(id)) o.push(id); });
    B.pairs = []; for (let i = 0; i < Math.floor(o.length / 2); i++) B.pairs.push([o[i], o[o.length - 1 - i]]);
  }
  B.done = 1;
  return true;
}
// the Fast Forward target: the pole pace at race speed — the fastest lap of Leg 1, plus 0.4% (qualifying and race laps
// are timed on different models, so Thursday's raw pole time cannot be compared with a race lap)
function arFFTarget() {
  const W = WK.ar; if (W.ffT != null) return W.ffT;
  const k1 = W.seq.findIndex(x => x.t === 'leg' && x.n === 1), L1 = W.res[k1];
  const lb = L1 && L1.rows ? L1.rows.map(r => r.best).filter(x => x != null) : [];
  W.ffT = lb.length ? Math.min(...lb) * 1.004 : null; return W.ffT;
}
// ---------- the sessions ----------
function arNext() {   // the next item, skipping what does not apply
  const W = WK.ar; let g = 0;
  while (W.k < W.seq.length && g++ < 20) {
    const it = W.seq[W.k];
    if (it.t === 'ff' && !(W.board[2] && W.board[2].ff)) { W.res[W.k] = { skip: 1 }; W.k++; continue; }
    if (it.t === 'mat' && !(W.matPair && W.matPair[it.n])) { W.res[W.k] = { skip: 1 }; W.k++; continue; }
    return it;
  }
  return null;
}
function arIds(it) {
  const W = WK.ar;
  if (it.t === 'ff') { arFFTarget(); return [W.board[2].ff]; }
  if (it.t === 'mat') return W.matPair[it.n].slice();
  const r = arRunners(it.n), o = it.n === 1 ? W.qorder : arLegOrder(it.n - 1);
  return o.filter(id => r.includes(id)).concat(r.filter(id => !o.includes(id)));
}
A.startrace = (function (prev) { return function (q) {
  if (!arOn() || !WK.ar.seq.length || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const W = WK.ar, it = arNext(); if (!it) return;
  if (it.t === 'pre') { if (arResolvePre(it.n)) { W.res[W.k] = { pre: 1 }; W.k++; WK.stage = 'wbreak'; } if (!q) { autosave(); render(); } return; }
  W.cur = W.k;
  const keep = WK.grid; WK.grid = arIds(it).map(arEnt).filter(Boolean);
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.ar || WK.ar.cur == null) return;
  const W = WK.ar, it = W.seq[W.cur], B = W.board[it.n] || { det: {}, clean: {}, jk: {} };
  race.ar = { t: it.t, n: it.n || 2 }; race.laps = 1 + (it.t === 'leg' ? AR_TL[it.n] : AR_TL[it.t]);
  fmtCarryOn(race, W);
  if (it.t !== 'leg') fmtNoDns(race);
  race.arWet0 = arWet(race);
  race.cars.forEach(c => {
    const id = c.d.id;
    if (it.t === 'leg') {
      c.arDet = it.n >= 2 ? B.det[id] || 'ss' : null; c.arClean = !!B.clean[id];
      c.arYield = it.n === 2 && B.board && B.board.kind === 'yield' && B.board.t === id && !B.board.blocked;
      c.arBump = W.bump[id] === it.n; c.arJk = it.n === 4 ? B.jk[id] : null;
      if (it.n === 3 && B.pairs) { const p = B.pairs.find(x => x.includes(id)); if (p) { c.arMate = p[0] === id ? p[1] : p[0]; const me = arStat0(id, 'pace'), mt = arStat0(c.arMate, 'pace'); if (Math.abs(me - mt) >= 8) c.arTow = me > mt ? 'give' : 'get'; } }
    }
    if (it.t === 'ff') c.arFF = 1;
  });
  race.log = [];
  const tl = race.laps - 1;
  if (it.t === 'leg') {
    const out = it.n < 4 ? Math.max(0, W.alive.length - W.plan[it.n]) : 0;
    race.msg(`🧭 Amazing Race · ${arLegLabel(it.n)} · ${race.cars.length} cars, 1 out lap + ${tl} timed laps — best average lap. ${it.n < 4 ? `The slowest ${out} ${out === 1 ? 'is' : 'are'} eliminated at the Pit Stop Mat.` : 'First to the Finish Mat wins.'}${it.n === 2 || it.n === 3 ? ` ROADBLOCK on timed laps 1–3: ${race.arWet0 ? 'Wet Weather' : it.n === 2 ? 'Consistency' : 'Tyre Management'} carries 80% of the lap.` : ''}${it.n === 3 ? ' THE INTERSECTION: laps 1–3 shared with a partner.' : ''}${it.n === 4 ? ' Each finalist has a d10 Joker Lap (+2.5 s).' : ''} Pit stops banned except emergencies.`, true);
  } else if (it.t === 'ff') race.msg(`⏩ FAST FORWARD — ${race.cars[0].d.name}: two flying laps, triple risk. Beat the pole time at race pace (${arFFTarget() ? fmtTime(W.ffT) : '—'}; ${W.poleT ? fmtTime(W.poleT) : '—'} on Thursday) cleanly to skip to Sunday; fail and Leg 3 starts with +4.0 s.`, true);
  else race.msg(`⚔️ PIT MAT HEAD-TO-HEAD — ${race.cars.map(c => c.d.code).join(' v ')}: one flying lap, the winner survives.`, true);
});
// every car runs all its laps
fmtAllLaps(r => r.ar);
// pit stops: emergencies and repairs only (those laps are untimed)
const _ar_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (!this.ar) return _ar_aiPit.apply(this, arguments); return wcEmergency(this, c) ? _ar_aiPit.apply(this, arguments) : null; };
const _ar_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.ar && !wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: pit stops are banned in the Amazing Race except emergencies and repairs`, true); return; }
  if (this.ar) { c.arPit = c.arPit || new Set(); c.arPit.add(c.laps + 1); c.arPit.add(c.laps + 2); }
  return _ar_doPit.apply(this, arguments);
};
// ---------- the lap: Detours, Roadblocks, the boards, the Intersection, dirty air ----------
const arNoise = (id, lap) => { let h = 7; const s = id + '#' + lap; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; };
function arDirty(race, c) {
  let best = 99;
  race.cars.forEach(o => { if (o === c || o.out || o.finished || o.pitT > 0) return; const d = o.dist - c.dist; if (d > 0 && d < race.L / 2) best = Math.min(best, d / (race.L / (c.curLT || race.track.base))); });
  return best < 1.0;
}
const _ar_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _ar_lapTime.apply(this, arguments);
  if (!this.ar) return lt;
  const s = arS(this), L = lap + 1, T = L - 1, it = this.ar, wet = arWet(this);
  if (T < 1) return lt;   // the out lap
  if (it.t === 'ff') lt -= 0.008 * (this.track.base || 90);   // two ultra-high-risk laps: everything on the limit
  if (c.arDet === 'pg') { lt -= 0.35 * s; if (!c.arClean && T >= 4) lt += 0.07 * s * (T - 3); }
  else if (c.arDet === 'ss') { lt += 0.05 * s; if (wet) lt -= 0.15 * s; }
  if (it.t === 'leg' && (it.n === 2 || it.n === 3) && T <= 3) {   // the Roadblock: one stat carries 80% of the lap
    if (this.arRef == null) { const xs = this.cars.map(x => _ar_lapTime.call(this, x, 1)); this.arRef = xs.reduce((a, b) => a + b, 0) / xs.length; }
    let st = wet ? (c.d.wet || 75) : it.n === 2 ? (c.d.cons || 75) : (c.d.tyre || 75);
    if (c.arDet === 'ss') st += wet ? 5 : 8;
    lt = 0.2 * lt + 0.8 * (this.arRef + (75 - st) * 0.05 * s);
  }
  if (it.t === 'leg' && it.n === 3 && !wet && (c.d.tyre || 75) < 70 && c.arDet !== 'ss' && T >= 5 && T <= 7) {
    lt += 2.0 * s;
    if (!c.arCliff) { c.arCliff = 1; this.msg(`💥 Roadblock Tyre Cliff: ${c.d.code}'s tyres give up (Tyre Management under 70)`, true); arSay('detour_and_roadblock', 'roadblock_tyre_cliff', { DRIVER: bcName(c), LAP: T }); }
  }
  if (T === 1 && c.arYield) lt += 1.5;
  if (T === 1 && c.arBump) lt += 2.5;
  if (c.arJk && T === c.arJk) lt += 2.5;
  if (c.arMate && T <= 3) { lt -= 0.15 * s; if (c.arTow === 'give') lt += 0.08 * s; else if (c.arTow === 'get') lt -= 0.2 * s; }
  if (arYips(c.d.id)) lt += 0.4 * arNoise(c.d.id, L);
  if (it.t !== 'ff' && arDirty(this, c)) { let k = 0.25 * s; if (c.arDet === 'ss') k *= 0.5; if (c.arMate && T <= 3) k *= 0.5; lt += k; }
  return lt;
};
// risks: lock-ups and overheating in dirty air (Power & Glory ×2, a Design Flaw ×2 more), the Fast Forward ×3
hxChain('onLap', (race, c, n) => {
  if (!race.ar || c.out || c.finished) return;
  const it = race.ar, wet = arWet(race);   // n laps done: the car starts timed lap n
  if (it.t === 'ff' && n >= 1) {
    const f = 3 * (arFlaw(c.d.id) ? 2 : 1);
    if (Math.random() < f * 0.05 * Math.max(0.15, 1 - (c.d.cons || 75) / 110)) { c.arErr = (c.arErr || 0) + 1; c.spin = rnd(1.2, 2.5); race.msg(`😱 ${c.d.code} locks up on the Fast Forward!`, true); }
    else if (Math.random() < f * 0.004 * (1 + Math.max(0, 85 - (c.t.rel || 80)) / 10)) { c.arErr = (c.arErr || 0) + 1; race.retire(c, 'Overheating on the Fast Forward'); }
    return;
  }
  if (it.t === 'mat' && n === 1 && Math.random() < 0.05 * Math.max(0.15, 1 - (c.d.cons || 75) / 110)) { c.spin = rnd(1, 2); race.msg(`😬 ${c.d.code} locks up on the Head-to-Head lap!`, true); }
  if (it.t === 'leg' && n >= 1 && n < race.laps) {
    if (n === 1 && c.arBump) { race.msg(`🐢 ${c.d.code} serves the Speed Bump (+2.5 s)`, true); arSay('leg_eliminations_and_nel', 'speed_bump_served', { DRIVER: bcName(c), TEAM: c.t.name }); }
    if (c.arJk && n === c.arJk) { race.msg(`🃏 ${c.d.code} takes the Joker Lap (+2.5 s)`, true); arSay('sunday_final_leg', 'joker_lap_final', { DRIVER: bcName(c), LAP: n }); }
    if (arDirty(race, c)) {
      const pg = c.arDet === 'pg' && !c.arClean, f = (pg ? 2 : 1) * (pg && arFlaw(c.d.id) ? 2 : 1) * (wet && pg && (c.d.wet || 75) < 75 ? 2 : 1) * (c.arDet === 'ss' ? 0.6 : 1);
      if (Math.random() < f * 0.035 * Math.max(0.1, 1 - (c.d.cons || 75) / 110)) { c.spin = rnd(1.2, 2.6); race.msg(`😬 ${c.d.code} ${wet ? 'aquaplanes' : 'locks up'} in the dirty air`, true); }
      else if (Math.random() < f * 0.0015) race.retire(c, 'Overheating in dirty air');
    }
  }
  arLapComm(race, c, n);
});

// ---------- a session is over ----------
const arRows = R => fmtRows(arRank(R), (c, s) => ({ pen: s.pen, out: c.out || null, det: c.arDet || null, clean: !!c.arClean, err: c.arErr || 0 }));
function arEliminate(id, n, how) {
  const W = WK.ar; if (!W.alive.includes(id)) return;
  W.alive = W.alive.filter(x => x !== id); W.out[id] = n; W.elim.push({ id, leg: n, how });
}
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.ar;
  if (!R || R.sprint || !R.ar || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const it = W.seq[W.cur], k = W.cur, rows = arRows(R);
  W.res[k] = { rows, laps: R.laps, wet: !!R.arWet0 || arWet(R), fl: R.fastest ? { id: R.fastest.c.d.id, t: R.fastest.t } : null };
  W.wet = R.wet; W.lapOff += R.laps; W.cur = null;
  if (it.t === 'leg' && it.n < 4) {
    W.legWin = W.legWin || {}; W.legWin[it.n] = rows[0] && rows[0].id;
    const ran = new Set(rows.map(r => r.id)), dns = arRunners(it.n).filter(id => !ran.has(id));   // a grid limit: those who could not start go out first
    dns.forEach(id => arEliminate(id, it.n, `Did not start Leg ${it.n} (grid limit)`));
    const need = Math.max(0, W.alive.length - W.plan[it.n]), nel = W.nel === it.n && need > 0;
    const order = rows.map(r => r.id);   // runners only (a Fast Forward driver is safe)
    let outIds = need ? order.slice(-need) : [];
    if (nel) {   // the secret Non-Elimination Leg: the last driver is saved, with a Speed Bump
      const last = order[order.length - 1]; outIds = outIds.filter(x => x !== last);
      W.bump[last] = it.n + 1; W.nelSaved = { leg: it.n, id: last };
      arSay('leg_eliminations_and_nel', 'non_elimination_save', { DRIVER: arNm(last), TEAM: arEnt(last).t.name }, { feed: 1 });
    }
    W.matPair = W.matPair || {};
    if ((it.n === 2 || it.n === 3) && !nel && outIds.length) {   // the Pit Mat Head-to-Head: last safe v first out
      const first = outIds[0], safe = order[order.indexOf(first) - 1];
      if (safe) { W.matPair[it.n] = [safe, first]; outIds = outIds.slice(1); W.res[k].mat = [safe, first]; }
    }
    const safe = rows.filter(r => !outIds.includes(r.id) && !(W.matPair[it.n] || []).includes(r.id)).pop();   // the last driver through
    outIds.slice().reverse().forEach((id, j) => {
      const r = rows.find(x => x.id === id), pos = W.alive.length;   // classified from the bottom up
      arEliminate(id, it.n, `Eliminated at the Leg ${it.n} Pit Mat`);
      const g = r && safe && r.avg != null && safe.avg != null && r.cnt === safe.cnt ? r.avg - safe.avg : null;
      if (j < 2) arSay('leg_eliminations_and_nel', 'pit_mat_elimination', { DRIVER: arNm(id), TEAM: arEnt(id).t.name, POS: pos, GAP: g != null && g > 0 ? g.toFixed(3) : null }, { feed: 1, i: g != null && g > 0 ? null : 0 });
    });
    W.res[k].out = outIds;
  } else if (it.t === 'ff') {
    const r = rows[0], c = R.cars[0], ok = !!(r && !r.out && !c.arErr && r.best != null && arFFTarget() != null && r.best < W.ffT);
    W.ffRes = { id: r.id, ok, best: r.best, laps: r.tl };
    W.ffSkip[r.id] = ok ? 'ok' : 'fail';
    if (!ok) { W.tpen[r.id] = (W.tpen[r.id] || 0) + 4.0; if (W.pass === r.id && !W.passUsed) W.passUsed = 'lost (Fast Forward)'; }
    arSay('fast_forward', ok ? 'fast_forward_success' : 'fast_forward_fail', { DRIVER: arNm(r.id), TEAM: arEnt(r.id).t.name }, { feed: 1 });
  } else if (it.t === 'mat') {
    const w = rows[0].id, l = rows[1].id, gap = rows[0].avg != null && rows[1].avg != null ? rows[1].avg - rows[0].avg : null;
    W.mat = W.mat || {}; W.mat[it.n] = { w, l, gap };
    arEliminate(l, it.n, `Lost the Leg ${it.n} Pit Mat Head-to-Head`);
    W.matPair[it.n] = null;
    arSay('pit_mat_head_to_head', 'h2h_mat_result', { WINNER: arNm(w), LOSER: arNm(l), GAP: gap != null ? gap.toFixed(3) : null }, { feed: 1 });
  } else if (it.t === 'leg' && it.n === 4) {
    W.legWin = W.legWin || {}; W.legWin[4] = rows[0] && rows[0].id;
    W.final = rows.map(r => r.id); W.k++;
    return arFinish(R, prev);
  }
  W.k++;
  if (!arNext()) return arFinish(R, prev);
  WK.stage = 'wbreak'; RACE = null; autosave(); render();
}; })(finishRace);
// the final classification: the Finish Mat order, then the eliminated from the last Pit Mat back to the first
function arClassify() {
  const W = WK.ar, out = [], used = new Set(), add = (id, how) => { if (!id || used.has(id) || !arEnt(id)) return; used.add(id); out.push({ id, how }); };
  const fk = W.seq.findIndex(x => x.t === 'leg' && x.n === 4), FR = W.res[fk];
  (W.final || []).forEach((id, i) => { const r = FR && FR.rows.find(x => x.id === id); add(id, `Final Leg · ${i === 0 ? 'first to the Finish Mat' : 'P' + (i + 1)}${r && r.avg != null ? ' · avg ' + fmtTime(r.avg) : ''}${r && r.out ? ' · DNF' : ''}`); });
  [3, 2, 1].forEach(n => {
    const legK = W.seq.findIndex(x => x.t === 'leg' && x.n === n), LR = W.res[legK], ord = LR && LR.rows ? LR.rows.map(r => r.id) : [];
    const ids = W.elim.filter(x => x.leg === n).map(x => x.id);
    const m = W.mat && W.mat[n]; if (m && ids.includes(m.l)) add(m.l, `Leg ${n} · lost the Pit Mat Head-to-Head`);
    const oi = id => ord.includes(id) ? ord.indexOf(id) : 999; ids.filter(id => !used.has(id)).sort((a, b) => oi(a) - oi(b)).forEach(id => add(id, ord.includes(id) ? `Eliminated at the Leg ${n} Pit Mat` : W.elim.find(x => x.id === id).how));
  });
  W.alive.forEach(id => add(id, 'Finalist'));
  WK.entries.forEach(e => add(e.d.id, 'Did not take part'));
  return out;
}
function arFinish(R, prev) {
  const W = WK.ar; if (W.cls) return;
  const cls = arClassify(); W.cls = cls;
  fmtResultOfSessions(R, 'ar', cls, r => (r.n || 0) + 1);
  const P = cls.slice(0, 2), FR = W.res[W.seq.findIndex(x => x.t === 'leg' && x.n === 4)];
  const a = FR && FR.rows[0], b = FR && FR.rows[1];
  if (P[0]) arSay('sunday_final_leg', 'finish_mat_winner', { WINNER: arNm(P[0].id), RUNNER_UP: P[1] ? arNm(P[1].id) : null, TEAM: arEnt(P[0].id).t.name, GAP: a && b && a.avg != null && b.avg != null ? (b.avg - a.avg).toFixed(3) : null }, { feed: 1, day: 'Sun' });
  return (prev || finishRace).apply(this, []);
}
// no pole or fastest-lap bonus point in an Amazing Race round
fmtPoints('ar');
// ---------- Friday practice, quick-sims, skipping ----------
const arFP2 = () => fmtFP2('ar');
function arSimOne() { const W = WK.ar, k0 = W.k; return fmtSimSession('ar') || W.k !== k0; }   // a step without a race of its own counts too
A.arfp2 = () => { arFP2(); autosave(); render(); };
A.arsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all', W = WK.ar;
  AR_QUIET = true;
  try {
    if (!W.fp2) arFP2();
    const it0 = arNext(), day0 = it0 && it0.day; let g = 0;
    do { if (!arSimOne()) break; }
    while (WK.ar && WK.stage === 'wbreak' && g++ < 40 && (v === 'all' || (v === 'day' && arNext() && arNext().day === day0)));
  } finally { AR_QUIET = false; }
  wcKeepScroll(render);
};
fmtSkipButtons('ar', W => W.seq.length);
// your decisions
A.ardec = el => {
  const W = WK.ar, D = W.dec, ty = el.dataset.k, id = el.dataset.d, v = el.dataset.v;
  if (ty === 'det') D.det[id] = v;
  else if (ty === 'passdet') D.passDet[id] = !D.passDet[id];
  else if (ty === 'ff') D.ff[id] = v === '1';
  else if (ty === 'tgt') D['tgt' + v] = el.value || id;
  else if (ty === 'block') D['block' + v] = !D['block' + v];
  wcKeepScroll(() => { autosave(); render(); });
};

// ---------- the live broadcast ----------
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE || !RACE.ar || !WK.ar) return r;
    const it = RACE.ar, h = `🧭 AMAZING RACE · ${it.t === 'leg' ? esc(arLegLabel(it.n).toUpperCase()) : it.t === 'ff' ? 'FAST FORWARD' : `PIT MAT HEAD-TO-HEAD · LEG ${it.n}`} · ${RACE.cars.length} CAR${RACE.cars.length > 1 ? 'S' : ''}`;
    fmtSessTitle(h);
    arBoard();
  } catch (e) { }
  return r;
}; })(updateRaceUI);
function arBoard() {
  const el = fmtBoardEl('arsb', 'ar-sb'); if (!el) return;
  const R = RACE, W = WK.ar, it = R.ar, rk = arRank(R), lead = rk[0] && rk[0].s, nT = R.laps - 1;
  const cut = it.t === 'leg' && it.n < 4 ? R.cars.length - Math.max(0, W.alive.length - W.plan[it.n]) : null;
  const rows = rk.map(({ c, s }, i) => {
    const gap = fmtBoardGap(s, i, lead);
    const tags = [c.arDet === 'pg' ? '⚡' : c.arDet === 'ss' ? '🌿' : '', c.arYield ? 'Y' : '', c.arBump ? '🐢' : '', W.tpen[c.d.id] && it.n === 3 ? '+' + W.tpen[c.d.id].toFixed(1) : '', c.arMate && c.laps <= 3 ? '🤝' + arCode(c.arMate) : '', c.arJk ? (c.laps >= c.arJk + 1 ? '🃏✓' : '🃏' + c.arJk) : ''].filter(Boolean).join(' ');
    return `${cut != null && i === cut ? '<div class="ar-cut">PIT MAT CUT</div>' : ''}<div class="wc-avr ${cut != null && i >= cut ? 'ar-out' : ''}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${s.avg != null ? fmtTime(s.avg) : '—'}</em><small>${gap}</small><small class="st">${fmtBoardSt(c, nT)} ${tags}</small></div>`;
  }).join('');
  const rb = it.t === 'leg' && (it.n === 2 || it.n === 3) && rk.some(x => x.c.laps < 4) ? `<div class="ar-rb">🚧 ROADBLOCK laps 1–3 · ${R.arWet0 ? 'Wet Weather' : it.n === 2 ? 'Consistency' : 'Tyre Management'}</div>` : '';
  const html = `<div class="wc-avh">${it.t === 'ff' ? `⏩ FAST FORWARD · BEAT ${W.ffT ? fmtTime(W.ffT) : '—'}` : it.t === 'mat' ? '⚔️ PIT MAT HEAD-TO-HEAD · ONE LAP' : `🧭 ${esc(arLegLabel(it.n).toUpperCase())} · ${nT} TIMED LAPS`}</div>${rb}${rows}`;
  setHtml(el, html);
}
// the hub between sessions
const arDetName = d => d === 'pg' ? '⚡ Power & Glory' : d === 'ss' ? '🌿 Smooth & Steady' : '—';
function arDecBox() {
  const W = WK.ar, it = arNext(); if (!it || it.t !== 'pre') return '';
  const n = it.n, D = W.dec, mine = W.alive.filter(arMine), runners = n === 2 ? W.alive : arRunners(n);
  const parts = [];
  if (n === 2) {   // the Fast Forward offer
    const order = W.qorder.filter(x => W.alive.includes(x));
    mine.forEach(id => { if (W.dec.ff[id] === undefined) parts.push(`<div class="ar-dec"><b>⏩ Fast Forward</b> for ${esc(arEnt(id).d.name)} (Q${W.seed[id]}): two triple-risk flying laps — beat the pole ${W.poleT ? fmtTime(W.poleT) : ''} cleanly to skip to Sunday, or start Leg 3 +4.0 s. <span class="dk-mut">Offered in qualifying order; ${order.indexOf(id)} driver${order.indexOf(id) === 1 ? '' : 's'} ahead of you get first refusal.</span><span class="sp"></span><button class="wc-jk" data-a="ardec" data-k="ff" data-d="${id}" data-v="1">Take it</button><button class="wc-jk" data-a="ardec" data-k="ff" data-d="${id}" data-v="0">Pass</button></div>`); else parts.push(`<div class="ar-dec dk-mut">⏩ Fast Forward for ${esc(arEnt(id).d.code)}: ${W.dec.ff[id] ? 'you will take it if it reaches you' : 'passed'} <button class="wc-jk" data-a="ardec" data-k="ff" data-d="${id}" data-v="${W.dec.ff[id] ? 0 : 1}">change</button></div>`); });
  }
  if (n === 2 || n === 3) {   // the Yield / U-Turn, if you won the last leg
    const att = W.legWin && W.legWin[n - 1];
    if (att && arMine(att)) {
      const sel = D['tgt' + n] || arAiTarget(att, n), cand = arLegOrder(n - 1).filter(id => runners.includes(id) && id !== att);
      parts.push(`<div class="ar-dec"><b>${n === 2 ? '✋ The Yield (+1.5 s on lap 1)' : '↩️ The U-Turn (+3.0 s on Leg 3)'}</b> — ${esc(arEnt(att).d.code)} won Leg ${n - 1}. Pick a rival:<div class="ar-tgts">${cand.map(id => `<button class="wc-jk ${sel === id ? 'on' : ''}" data-a="ardec" data-k="tgt" data-v="${n}" data-d="${id}">${esc(arCode(id))}${arHasPass(id) ? ' 🎫' : ''}</button>`).join('')}</div></div>`);
    }
    const pass = W.pass && !W.passUsed && arMine(W.pass) ? W.pass : null;
    if (pass) parts.push(`<div class="ar-dec"><b>🎫 Express Pass</b> (${esc(arEnt(pass).d.code)}): <button class="wc-jk ${D['block' + n] ? 'on' : ''}" data-a="ardec" data-k="block" data-v="${n}">Block a ${n === 2 ? 'Yield' : 'U-Turn'} on me</button><span class="dk-mut">or use it on this Detour (below).</span></div>`);
  }
  // the Detours
  const dets = mine.filter(id => runners.includes(id) && !(n === 2 && W.dec.ff[id]) && !(n === 3 && W.ffSkip[id] === 'ok'));
  dets.forEach(id => { const d = D.det[id] || arAiDet(id, n), cp = arHasPass(id) && W.ffSkip[id] !== 'fail';
    parts.push(`<div class="ar-dec"><b>🔀 Detour</b> · ${esc(arEnt(id).d.name)}:<button class="wc-jk ${d === 'pg' ? 'on' : ''}" data-a="ardec" data-k="det" data-d="${id}" data-v="pg" title="+8 Pace, +6 Power/Aero — twice the lock-up and overheating risk in dirty air, early tyre wear">⚡ Power & Glory</button><button class="wc-jk ${d === 'ss' ? 'on' : ''}" data-a="ardec" data-k="det" data-d="${id}" data-v="ss" title="+8 Consistency, +8 Tyre Management — immune to late tyre cliffs, half the dirty-air loss, slower on the straights">🌿 Smooth & Steady</button>${cp ? `<button class="wc-jk ${D.passDet[id] ? 'on' : ''}" data-a="ardec" data-k="passdet" data-d="${id}" title="Spend the Express Pass: the Detour's speed without its drawbacks">🎫 Use Express Pass</button>` : ''}</div>`); });
  if (!parts.length) return '';
  return `<div class="wc-ceremony ar-decs"><div class="wc-ch">🧭 ${n === 4 ? 'Final Leg' : 'Leg ' + n} clue box — your calls</div>${parts.join('')}</div>`;
}
function arStandBox() {
  const W = WK.ar, legs = [1, 2, 3, 4].map(n => ({ n, k: W.seq.findIndex(x => x.t === 'leg' && x.n === n) })).filter(x => W.res[x.k] && W.res[x.k].rows);
  const all = W.qorder.slice().sort((a, b) => (W.alive.includes(a) ? 0 : 1) - (W.alive.includes(b) ? 0 : 1) || (W.out[b] || 0) - (W.out[a] || 0) || W.seed[a] - W.seed[b]);
  const pos = {}; legs.forEach(L => W.res[L.k].rows.forEach(r => (pos[r.id] = pos[r.id] || {})[L.n] = r));
  return `<table class="dkfp ar-st"><thead><tr><th>Q</th><th class="l">Driver</th><th class="l hm">Team</th>${legs.map(L => `<th class="ra">${L.n === 4 ? 'Final' : 'Leg ' + L.n}</th>`).join('')}<th class="l">Status</th></tr></thead><tbody>${all.map(id => {
    const e = arEnt(id); if (!e) return '';
    const st = W.alive.includes(id) ? [W.pass === id && !W.passUsed ? '🎫 Express Pass' : '', W.ffSkip[id] === 'ok' ? '⏩ Fast Forward to Sunday' : W.ffSkip[id] === 'fail' ? '⏩ FF failed (+4.0 s)' : '', W.bump[id] && W.bump[id] > ((arNext() || {}).n || 0) - 1 ? '🐢 Speed Bump' : '', W.tpen[id] ? `↩️ +${W.tpen[id].toFixed(1)} s` : ''].filter(Boolean).join(' · ') || 'In the race' : `Out · Leg ${W.out[id]}`;
    return `<tr class="${isMine(e) ? 'me' : ''} ${W.alive.includes(id) ? '' : 'ar-gone'}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">${W.seed[id]}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td>${legs.map(L => { const r = pos[id] && pos[id][L.n]; return `<td class="ra">${r ? `P${r.pos} <small>${r.avg != null ? fmtTime(r.avg) : 'DNF'}</small>${r.det ? (r.det === 'pg' ? ' ⚡' : ' 🌿') : ''}` : ''}</td>`; }).join('')}<td class="l small">${st}</td></tr>`;
  }).join('')}</tbody></table>`;
}
const arCommBox = () => fmtCommBox('ar', 7, AR_DAYN, ' ar-comm');
function arHub() {
  const W = WK.ar, t = WK.track, it = arNext(), day = !W.fp2 ? 'Thu' : it ? it.day : 'Sun';
  let step, btn;
  if (!W.fp2) {
    step = `<b>Thursday done:</b> ${esc(arEnt(W.pass).d.name)} takes pole and the <b>🎫 Express Pass</b>. One of Legs 2 and 3 is secretly a Non-Elimination Leg. <b>Friday</b> opens with FP2, then Leg 1.`;
    btn = `<button data-a="arsim" data-v="all">⏭ Sim the whole weekend</button><button class="pri" data-a="arfp2" data-enter="1">Friday: run FP2 →</button>`;
  } else if (it) {
    const out = it.t === 'leg' && it.n < 4 ? Math.max(0, W.alive.length - W.plan[it.n]) : 0;
    step = `<b>${AR_DAYN[it.day]}</b> — Next: <b>${esc(arItemLabel(it))}</b>${it.t === 'leg' ? ` · 1 out lap + ${AR_TL[it.n]} timed laps · ${arIds(it).length} cars${it.n < 4 ? ` · ${out} to be eliminated` : ''}` : it.t === 'pre' ? ' · the boards are played, then the Detours' : it.t === 'ff' ? ` · ${esc(arEnt(W.board[2].ff).d.name)} goes for it` : ` · ${W.matPair[it.n].map(arCode).join(' v ')}`}`;
    const wait = it.t === 'pre' && it.n === 2 && W.alive.filter(arMine).some(id => W.dec.ff[id] === undefined);
    btn = `<button data-a="arsim" data-v="one">${it.t === 'pre' ? 'Open the clue box' : 'Sim this session'}</button><button data-a="arsim" data-v="day">Sim the rest of ${AR_DAYN[it.day]}</button><button data-a="arsim" data-v="all">⏭ Sim the weekend</button><button class="pri" data-a="startrace" data-enter="1" ${wait ? 'title="Answer the Fast Forward offer first"' : ''}>${it.t === 'pre' ? 'Open the clue box →' : 'Form up →'}</button>`;
    if (wait) step += ' · <b>answer the Fast Forward offer below first</b>';
  } else { step = 'The race is over.'; btn = ''; }
  const nf = W.plan ? `Pit Mats: ${W.planE.join(' · ')} out after Legs 1, 2 and 3 → 8 finalists${W.nelSaved && W.nelSaved.leg === 3 ? ' (9 this time — the NEL saved one)' : ''}.` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🧭 Amazing Race Grand Prix — ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${AR_DAYN[day].toUpperCase()} · ${W.alive.length} STILL IN</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div>${arLotNote()}
  <div class="wc-days">${['Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="${d === day ? 'on' : ''}">${AR_DAYN[d]}<small>${{ Thu: 'FP1 · Express Pass Qualifying', Fri: 'FP2 · Leg 1', Sat: 'Legs 2 & 3 · Pit Mat duels', Sun: 'The Final Leg' }[d]}</small></span>`).join('')}</div>
  ${arDecBox()}${arCommBox()}
  <h3 class="grp-h">The race so far <span class="dk-mut small">${nf}</span></h3>${arStandBox()}
  <div class="dk-mut wc-rules">Every session is decided by <b>best average lap</b> (one out lap, then timed laps, all cars together); pit stops only for emergencies and repairs. <b>Leg 1</b> (Friday, ${AR_TL[1]} laps). <b>Leg 2</b> (Saturday, ${AR_TL[2]} laps): the Leg 1 winner plays the <b>Yield</b> (+1.5 s on lap 1); the <b>Fast Forward</b> is offered in qualifying order (two triple-risk flying laps: beat the pole time cleanly to skip to Sunday, or start Leg 3 +4.0 s); a <b>Detour</b>; a <b>Roadblock</b> on laps 1–3 (Consistency, or Wet Weather in the rain, carries 80% of the lap). <b>Leg 3</b> (${AR_TL[3]} laps): the Leg 2 winner plays the <b>U-Turn</b> (+3.0 s); <b>the Intersection</b> pairs 1+12, 2+11… sharing laps 1–3; a Detour; a Tyre Management Roadblock (under 70: a tyre cliff on laps 5–7 unless Smooth & Steady). <b>The Final Leg</b> (Sunday, ${AR_TL[4]} laps): a Detour and a d10 Joker Lap (+2.5 s). <b>Detours</b>: ⚡ Power & Glory (+8 Pace, +6 Power/Aero; twice the dirty-air lock-up and overheating risk, early tyre wear) or 🌿 Smooth & Steady (+8 Consistency and Tyre Management, immune to late tyre cliffs, half the dirty-air loss; +5 Wet Weather in the rain). The pole sitter's <b>🎫 Express Pass</b> blocks one Yield or U-Turn, or takes the drawbacks off one Detour. After Legs 2 and 3 the last safe car and the first one out run a one-lap <b>Pit Mat Head-to-Head</b>. One of Legs 2 and 3 is a secret <b>Non-Elimination Leg</b>. Points 25–18–15–12–10–8–6–4–2–1.</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = ${!W.fp2 ? 'run FP2' : 'the next session'}.</span><span class="sp"></span>${btn}</div></div>`;
}
function arLotNote() {
  if (!arDice()) return '';
  const y = WK.ar.qorder.filter(arYips), f = [...new Set(WK.ar.qorder.filter(arFlaw).map(id => arEnt(id).t.name))];
  if (!y.length && !f.length) return '';
  return `<div class="wc-dice">🎲 ${f.length ? `<b>Design Flaw:</b> ${f.map(esc).join(', ')} — double overheating and reliability risk on Power & Glory and the Fast Forward. ` : ''}${y.length ? `<b>Weekend Yips:</b> ${y.map(id => esc(arEnt(id).d.name)).join(', ')}.` : ''}</div>`;
}
fmtScreens({
  key: 'ar', ready: W => W.seq.length, hub: () => arHub(), icon: '🧭', name: 'Amazing Race',
  inner: () => `<h3 class="grp-h">The race, leg by leg</h3>${arStandBox()}${arCommBox()}`
});

// ===================== Amazing Race commentary (amazing_race_gp_commentary v1.1) =====================
const AR_COMM = {"schema_version": "1.1", "format": "amazing_race_grand_prix", "supported_eras": ["1950-1969", "1970-1989", "1990-2009", "2010-2026"], "modular_tokens": {"ERA_PHRASE": {"1950-1969": ["fighting heavy steering and bias-ply tyres", "nursing fading drum brakes", "wrestling the front-engined machine through the corners"], "1970-1989": ["riding the ground-effect skirts on the limit", "managing brutal turbo lag out of the hairpins", "taming raw mechanical grip"], "1990-2009": ["pushing screaming V10 revs to the limiter", "dancing over the kerbs on grooved rubber", "extracting every millisecond in clean air"], "2010-2026": ["harvesting and deploying battery energy", "battling turbulent dirty air", "trimming active aero down the straights"]}, "TRACK_SECTOR": ["through the opening sequence", "across the middle sector", "out of the final corner", "down the main straight", "through the high-speed sweepers", "under heavy braking into Turn 1"], "PACE_FEEL": ["like metronomic clockwork", "right on the ragged edge", "with surgical precision", "extracting every last tenth", "holding a blistering rhythm", "looking completely at ease"], "CAR_REACTION": ["the chassis planted firmly on the apex", "slight twitch on corner exit", "sparks flying over the kerbs", "not a single wheel out of place", "carrying huge minimum speed", "pushing the grip limit to the maximum"], "WET_CONDITION": ["throwing up a blinding rooster tail of spray", "tiptoeing across glistening asphalt", "searching off-line for wet-weather grip", "fighting aquaplaning over standing water", "tipping the car delicately into standing puddles", "dancing on the edge of traction in the rain"], "CLUE_ACTION": ["ripping open the route marker at the pit wall", "decoding the strategy board on the fly", "charging toward the next Pit Stop Mat", "navigating the elimination bubble under intense pressure"]}, "events": {"thursday_starting_line": {"express_pass_pole": ["{DRIVER} claims Thursday Pole with a blistering {LAP_TIME}—securing the coveted Express Pass for {TEAM}!", "Clutch single-lap speed from {DRIVER}! Topping seeding earns {TEAM} the Express Pass to skip a Detour or block a U-Turn later this weekend."]}, "leg_eliminations_and_nel": {"leg_start": ["Clue boxes open for Leg {LEG_NUM}! {LAPS} timed laps stand between the field and the next Pit Stop Mat—the slowest {ELIM_COUNT} cars will be eliminated!", "Engines roar for Leg {LEG_NUM} as {DRIVER} leads the field out, {CLUE_ACTION}."], "pit_mat_elimination": ["'{DRIVER}, you are the last to arrive at the Pit Stop Mat—and I am sorry to tell you, you have been eliminated from the Grand Prix.' {TEAM}'s weekend ends at P{POS}!", "Heartbreak at the Pit Mat! {DRIVER} misses the cut by {GAP}s on rolling leg average and exits the race in P{POS}."], "non_elimination_save": ["STUNNING REPRIEVE! '{DRIVER}, you are the last to arrive... however, this is a Non-Elimination Leg!' {DRIVER} survives into the next leg, but will face a Speed Bump penalty!", "SAVED BY THE NON-ELIMINATION LEG! {DRIVER} avoids elimination at the Pit Mat, though a compulsory +2.5s Speed Bump awaits on Lap 1 of the next stint!"], "speed_bump_served": ["Lap 1: {DRIVER} serves their Non-Elimination Speed Bump (+2.5s) right off the line—now the fight begins to claw back that deficit before the next Pit Mat!", "Lap 1: Heavy handicap for {DRIVER} as the Speed Bump penalty kicks in—can {TEAM} recover enough pace to escape the drop zone?"]}, "detour_and_roadblock": {"detour_power_and_glory": ["Detour Decision: {DRIVER} and {TEAM} gamble on 'Power & Glory'—unleashing maximum engine and aero aggression at the risk of overheating and tyre wear!", "{DRIVER} takes the high-speed 'Power & Glory' branch of the Detour—all-out attack for raw lap average!"], "detour_smooth_and_steady": ["Detour Decision: {DRIVER} opts for 'Smooth & Steady'—prioritizing consistency and tyre life to survive traffic and late-leg degradation!", "Calculated call from {TEAM}: {DRIVER} selects 'Smooth & Steady' at the Detour to protect their rolling average from lock-ups and tyre cliffs."], "roadblock_start": ["ROADBLOCK! 'Who's feeling steady under pressure?' For the next 3 laps, raw car advantage is stripped away—{STAT} alone decides who survives!", "Roadblock active! {DRIVER} enters the 3-lap solo {STAT} test—any weakness here will be ruthlessly exposed on the stopwatch!"], "roadblock_tyre_cliff": ["Roadblock Tyre Cliff! {DRIVER}'s rubber falls apart on Lap {LAP}—without high Tyre Management, their rolling average is plummeting toward the elimination zone!", "The 'Rubber Whisperer' Roadblock claims another victim! {DRIVER} slides wide on worn tyres as rivals sweep past on the timing screens."]}, "fast_forward": {"fast_forward_attempt": ["BOLD GAMBLE! {DRIVER} abandons Leg 2 to go for the FAST FORWARD—two ultra-high-risk flying laps for a direct ticket straight to Sunday's Final Leg!", "All or nothing from {TEAM}! {DRIVER} commits to the Fast Forward challenge—beat Thursday's Pole time cleanly and skip straight to Sunday!"], "fast_forward_success": ["FAST FORWARD COMPLETE! {DRIVER} smashes the benchmark with zero errors, bypassing Legs 2 and 3 entirely to punch the very first ticket to Sunday's Finish Mat!", "SENSATIONAL! {DRIVER} pulls off the Fast Forward gamble in {TEAM}'s machine—straight into Sunday's Top 8 Finalists!"], "fast_forward_fail": ["FAST FORWARD DISASTER! {DRIVER} pushes over the edge, locks up {TRACK_SECTOR}, and misses the target—they are dumped into Leg 3 with a brutal +4.0s penalty!", "The Fast Forward backfires badly for {DRIVER}! Overheating and a messy sector cost them the shortcut and saddle {TEAM} with a massive time deficit!"]}, "yield_and_uturn_board": {"yield_played": ["YIELD ALERT! Leg 1 winner {ATTACKER} plays the Yield on {TARGET}—forcing {TARGET} to serve a +1.5s hold on Lap 1 right near the elimination bubble!", "Tactical precision from {ATTACKER}! They slap the +1.5s Yield penalty onto {TARGET} at the Leg 2 Clue Box to squeeze them toward the drop zone!"], "uturn_played": ["U-TURN DRAMA! Leg 2 winner {ATTACKER} slams {TARGET}'s portrait onto the U-Turn board—forcing {TARGET} to complete BOTH sides of the Detour (+3.0s penalty)!", "RIVALRY IGNITED! {ATTACKER} targets {TARGET} with the U-Turn at the Leg 3 Clue Box—a massive +3.0s blow to {TARGET}'s survival hopes!"], "express_pass_block": ["EXPRESS PASS PLAYED! {TARGET} rips out Thursday's Express Pass to block {ATTACKER}'s sabotage completely—escaping without a single tenth of penalty!", "DENIED! {TARGET} cashes in their Express Pass at the Clue Box, neutralizing the penalty and leaving {ATTACKER} empty-handed!"]}, "the_intersection": {"intersection_paired": ["THE INTERSECTION! For the next 3 laps, {DRIVER_1} and {DRIVER_2} are locked into a temporary two-car alliance—sharing clean-air slipstreams AND combined lap averages!", "Unlikely allies! The Intersection pairs {DRIVER_1} ({TEAM_1}) with {DRIVER_2} ({TEAM_2}) for Laps 1–3—they rise or fall together before breaking free!"], "intersection_synergy": ["Textbook Intersection teamwork! {DRIVER_1} tows {DRIVER_2} down the straight {TRACK_SECTOR}, boosting both drivers' averages clear of the drop zone!", "The Intersection pays off! {DRIVER_1} and {DRIVER_2} work in tandem through Laps 1–3 before splitting apart for the solo dash to the Mat!"], "intersection_anchor": ["Intersection frustration for {DRIVER_1}! Stuck sharing an average with a struggling {DRIVER_2}, {DRIVER_1} loses vital tenths before finally breaking free on Lap 4!", "Dragged down at the Intersection! {DRIVER_2}'s off-pace opening laps hurt {DRIVER_1}'s combined split—now {DRIVER_1} must push flat-out solo!"]}, "pit_mat_head_to_head": {"h2h_mat_intro": ["PIT MAT HEAD-TO-HEAD! {DRIVER_1} and {DRIVER_2} arrive deadlocked on the elimination bubble—one flying lap, winner survives, loser goes home!", "Sudden-death drama at the Pit Stop Mat! {DRIVER_1} vs. {DRIVER_2} in a one-lap Head-to-Head shootout for survival!"], "h2h_mat_result": ["HEAD-TO-HEAD WINNER! {WINNER} edges {LOSER} by {GAP}s on the final corner to check in safe at the Mat—'{LOSER}, you have been eliminated!'", "CLUTCH UNDER PRESSURE! {WINNER} survives the Pit Mat Head-to-Head duel, knocking {LOSER} out of the Grand Prix by just {GAP}s!"]}, "weather_events": {"rain_arrives_leg": ["Cloudburst over the circuit! The scheduled Roadblock converts immediately into a 3-Lap Wet-Weather Survival Test—rain masters take center stage!", "Rain hits the track! 'Smooth & Steady' Detour runners gain vital wet grip while aggressive setups risk aquaplaning!"], "mid_leg_cloudburst": ["Lap {LAP}: Sudden downpour {TRACK_SECTOR}! All active cars dive in for an untimed emergency wet-tyre stop as conditions turn chaotic!", "Lap {LAP}: Standing water floods the apex! Emergency wet tyres bolted on—now wet-weather instincts decide who makes the Pit Mat!"], "wet_masterclass_surge": ["Rain-master clinic from {DRIVER}! {WET_CONDITION} and slicing {DELTA}s off their leg average while rivals tiptoe through the spray!", "Unstoppable in the downpour! {DRIVER} turns wet asphalt into an advantage, surging clear of the elimination bubble!"]}, "sunday_final_leg": {"final_leg_start": ["Eight finalists remain—ten timed laps to the Finish Mat! Detour choices locked, d10 Joker Laps armed, and 25 championship points on the line!", "The Final Leg is underway! {DRIVER} leads the eight survivors onto their out lap for the ultimate race to the Finish Mat!"], "joker_lap_final": ["Lap {LAP}: {DRIVER} serves their compulsory +2.5s Joker Lap in the Final Leg—can their Detour pace make up the gap before Lap 10?", "Tactical Joker Lap on Lap {LAP} for {DRIVER}—every tenth counts now on the final charge to the Finish Mat!"], "finish_mat_winner": ["FIRST TO THE FINISH MAT! '{WINNER}, you are the winner of the Amazing Race Grand Prix!' {WINNER} claims 25 championship points for {TEAM} by {GAP}s over {RUNNER_UP}!", "WHAT A JOURNEY! Surviving Detours, Roadblocks, and sabotage boards, {WINNER} crosses the Finish Mat first to take P1 and 25 points!"]}}, "lap_by_lap_commentary": {"lap_1_clue_launch": ["Lap 1: Clue envelopes open—{DRIVER} launches off the out lap {TRACK_SECTOR} with {CAR_REACTION} to build an early buffer!", "Lap 1: Urgent opening tour from {DRIVER}, {CLUE_ACTION} and clocking a rapid {LAP_TIME}!", "Lap 1: {DRIVER} hits the ground running {PACE_FEEL}, immediately putting distance between {TEAM} and the elimination bubble.", "Lap 1: Measured start from {DRIVER} {TRACK_SECTOR}, keeping the car clean while rivals scramble for early position.", "Lap 1: {DRIVER} attacks the first timed lap, {ERA_PHRASE} and posting {LAP_TIME}!"], "clean_air_rhythm": ["Lap {LAP}: Clear track ahead for {DRIVER}, clicking off another {LAP_TIME} {PACE_FEEL}.", "Lap {LAP}: {DRIVER} nails every apex {TRACK_SECTOR}, shaving {DELTA}s off their rolling leg average.", "Lap {LAP}: Smooth execution from {DRIVER}—{CAR_REACTION} as {TEAM} stays comfortably clear of the Pit Mat cut.", "Lap {LAP}: {DRIVER} strings together personal-best sectors {TRACK_SECTOR}, holding a rock-solid {AVG_TIME} average.", "Lap {LAP}: Effortless rhythm from {DRIVER}, {ERA_PHRASE} and keeping full control of their leg pace."], "elimination_bubble_battle": ["Lap {LAP}: BUBBLE WATCH! Only {GAP}s separates {DRIVER} from the elimination zone—every corner {TRACK_SECTOR} is life or death!", "Lap {LAP}: {DRIVER} is fighting for survival on Lap {LAP}, finding {DELTA}s {TRACK_SECTOR} to climb out of the bottom drop zone!", "Lap {LAP}: Heart-rate spiking on the {TEAM} pit wall—{DRIVER} sits right on the Pit Mat cut line with {LAPS_LEFT} laps to go!", "Lap {LAP}: Huge lap under pressure! {DRIVER} throws the car in with {CAR_REACTION} to jump ahead of {RIVAL} above the cut!", "Lap {LAP}: {DRIVER} is bleeding tenths {TRACK_SECTOR}—if they don't respond next lap, they'll be heading to the Pit Mat early!"], "dirty_air_and_traffic": ["Lap {LAP}: {DRIVER} gets bottled up behind {RIVAL} {TRACK_SECTOR}, losing {DELTA}s in turbulent air!", "Lap {LAP}: Traffic frustration for {DRIVER}—forced off-line {TRACK_SECTOR} while trying to protect their leg average.", "Lap {LAP}: {DRIVER} is tucked right under {RIVAL}'s rear wing, {ERA_PHRASE}, watching temperatures climb.", "Lap {LAP}: Costly hesitation in dirty air for {DRIVER}—a {LAP_TIME} drops their rolling average closer to danger.", "Lap {LAP}: {DRIVER} lunges {TRACK_SECTOR} to clear {RIVAL}, scrubbing front tyre life in the process."], "wet_weather_laps": ["Lap {LAP}: {DRIVER} threads the needle {TRACK_SECTOR}, {WET_CONDITION} to post a brave {LAP_TIME}!", "Lap {LAP}: Blinded by rooster-tail spray behind {RIVAL}, {DRIVER} brakes cautiously {TRACK_SECTOR} to avoid a spin.", "Lap {LAP}: Supreme wet-weather touch from {DRIVER}—{WET_CONDITION} and slicing {DELTA}s off their rolling average!", "Lap {LAP}: Big tank-slapper for {DRIVER} {TRACK_SECTOR} on standing water, gathering it up just before the kerbs!", "Lap {LAP}: {DRIVER} is {ERA_PHRASE} in soaking conditions, holding a steady {AVG_TIME} while rivals slide wide."], "final_lap_mat_dash": ["Final Lap: SPRINT TO THE PIT MAT! {DRIVER} throws everything {TRACK_SECTOR} with {CAR_REACTION} to beat the elimination cut!", "Final Lap: Maximum commitment from {DRIVER}—{ERA_PHRASE} in an all-out dash for survival!", "Final Lap: {DRIVER} nails the final exit {TRACK_SECTOR}—now eyes snap to the Pit Mat clock to see who survives!", "Final Lap: On the absolute limit! {DRIVER} brushes the kerbs {TRACK_SECTOR}, crossing at {LAP_TIME} to lock in their final leg average!", "Final Lap: Dramatic dash to the stripe by {DRIVER}—have they done enough to avoid hearing the dreaded words at the Mat?"]}};
const arLine = (cat, ev, v, i) => fmtLine(AR_COMM, cat, ev, v, i);
function arSay(cat, ev, v, o = {}) {
  const s = arLine(cat, ev, v || {}, o.i); if (!s) return null;
  const W = WK && WK.ar;
  if (o.feed && W) { const it = W.seq[W.cur != null ? W.cur : W.k]; fmtFeed(W.comm, s, o.day || (!W.fp2 ? 'Thu' : it ? it.day : 'Sun'), 150); }
  if (RACE && RACE.ar && !AR_QUIET) fmtLive(s, o);
  return s;
}
// lap by lap: one line for each timed lap
function arLapComm(race, c, n) {
  if (AR_QUIET || race !== RACE || n < 1 || race.ar.t !== 'leg') return;
  race.arLL = race.arLL || {}; if (race.arLL[n]) return; race.arLL[n] = 1;
  const W = WK.ar, it = race.ar, rk = arRank(race), i = rk.findIndex(x => x.c === c), s = rk[i].s, nT = race.laps - 1, T = n;
  const cut = it.n < 4 ? race.cars.length - Math.max(0, W.alive.length - W.plan[it.n]) : null;
  const riv = rk[i === 0 ? 1 : i - 1], last = s.laps[s.laps.length - 1];
  const gap = riv && riv.s.avg != null && s.avg != null ? Math.abs(s.avg - riv.s.avg) : null;
  const v = { DRIVER: bcName(c), TEAM: c.t.name, LAP: T, LAP_TIME: last ? fmtTime(last.t) : null, AVG_TIME: s.avg != null ? fmtTime(s.avg) : null, RIVAL: riv ? bcName(riv.c) : null, GAP: gap != null ? gap.toFixed(3) : null, DELTA: gap != null ? gap.toFixed(3) : (0.1 + Math.random() * 0.3).toFixed(3), LAPS_LEFT: Math.max(1, nT - T + 1) };
  if (n === 1) {
    const lead = race.order()[0];
    arSay('leg_eliminations_and_nel', it.n === 4 ? 'leg_start' : 'leg_start', { LEG_NUM: it.n === 4 ? 'Final' : it.n, LAPS: nT, ELIM_COUNT: cut != null ? race.cars.length - cut : 0, DRIVER: lead ? bcName(lead) : null }, { prio: 3, i: it.n === 4 ? 1 : null });
    if (it.n === 4) arSay('sunday_final_leg', 'final_leg_start', { DRIVER: lead ? bcName(lead) : null }, { prio: 3 });
    if (it.n === 2 || it.n === 3) arSay('detour_and_roadblock', 'roadblock_start', { DRIVER: bcName(c), STAT: race.arWet0 ? 'Wet Weather' : it.n === 2 ? 'Consistency' : 'Tyre Management' }, { prio: 3 });
    if (race.arWet0) arSay('weather_events', 'rain_arrives_leg', {}, { who: 'ana' });
    if (it.n === 3) { const B = W.board[3]; const p = B && B.pairs && pick(B.pairs); if (p) arSay('the_intersection', 'intersection_paired', { DRIVER_1: arNm(p[0]), DRIVER_2: arNm(p[1]), TEAM_1: arEnt(p[0]).t.name, TEAM_2: arEnt(p[1]).t.name }, { who: 'ana' }); }
    return;
  }
  if (it.n === 3 && n === 4 && W.board[3] && W.board[3].pairs) {   // the Intersection breaks up
    const p = pick(W.board[3].pairs), a = race.cars.find(x => x.d.id === p[0]), b = race.cars.find(x => x.d.id === p[1]);
    if (a && b) { const fa = arStat(race, a), fb = arStat(race, b); arSay('the_intersection', Math.abs((fa.avg || 0) - (fb.avg || 0)) < 0.4 ? 'intersection_synergy' : 'intersection_anchor', { DRIVER_1: bcName((fa.best || 0) <= (fb.best || 0) ? a : b), DRIVER_2: bcName((fa.best || 0) <= (fb.best || 0) ? b : a) }); return; }
  }
  const w = race.wet || 0, w0 = race.arW0 != null ? race.arW0 : w; race.arW0 = w;
  if (w0 < 0.25 && w > 0.4 && !race.arCB) { race.arCB = 1; arSay('weather_events', 'mid_leg_cloudburst', { LAP: T }, { feed: 1 }); return; }
  let ev;
  if (n === race.laps - 1) ev = 'final_lap_mat_dash';
  else if (T === 1) ev = 'lap_1_clue_launch';
  else if (arWet(race) && Math.random() < 0.5) ev = 'wet_weather_laps';
  else if (cut != null && Math.abs(i - cut) <= 1) ev = 'elimination_bubble_battle';
  else if (c.arDet && arDirty(race, c)) ev = 'dirty_air_and_traffic';
  else ev = 'clean_air_rhythm';
  arSay('lap', ev, v, { prio: 1 });
}

// ===================== FIA documents =====================
const AR_DOCAT = { leg1: [0, 870], pre2: [1, 600], ff: [1, 640], leg2: [1, 690], mat2: [1, 790], pre3: [1, 880], leg3: [1, 930], mat3: [1, 1030], pre4: [2, 780], leg4: [2, 840] };
function arDocsSessions() {
  const W = WK.ar, have = k => docState().list.some(d => d.key === k);
  if (!W.seq.length) return;
  if (!have('arpass')) docAdd('arpass', 'Decision - Express Pass', 'Decision', -1, 1060, { kind: 'arnote', title: 'Express Pass', lines: [`Pole position in Express Pass Qualifying: Car ${arEnt(W.pass).d.num ?? ''} - ${arEnt(W.pass).d.name} (${arEnt(W.pass).t.name}), ${W.poleT ? docLap(W.poleT) : ''}.`, 'The holder may use the Express Pass once: to block a Yield or a U-Turn, or to run a Detour without its drawbacks.', `Elimination plan: ${W.planE.join(', ')} driver(s) out at the Pit Stop Mat after Legs 1, 2 and 3; 8 finalists on Sunday. One of Legs 2 and 3 has been designated a Non-Elimination Leg (sealed until it happens).`] });
  W.seq.forEach((it, k) => {
    const R = W.res[k]; if (!R || R.skip) return;
    const at = AR_DOCAT[(it.t === 'leg' ? 'leg' : it.t === 'pre' ? 'pre' : it.t) + (it.t === 'ff' ? '' : it.n)] || [1, 900], end = at[1] + Math.round(((R.laps || 2) * (WK.track.base || 90)) / 60) + 6;
    if (it.t === 'pre') {
      const B = W.board[it.n]; if (!B || have('arpre' + it.n)) return;
      const L = [];
      if (B.ff) L.push(`Fast Forward claimed by ${arEnt(B.ff).d.name} (offered in qualifying order).`); else if (it.n === 2) L.push('The Fast Forward was not taken.');
      if (B.board && !B.board.none) L.push(`${B.board.kind === 'yield' ? 'The Yield (+1.5 s on the first timed lap)' : 'The U-Turn (+3.0 s on the Leg 3 total)'}: ${arEnt(B.board.a).d.name} on ${arEnt(B.board.t).d.name}${B.board.blocked ? ' - BLOCKED with the Express Pass' : ''}.`);
      L.push('Detours: ' + Object.entries(B.det).map(([id, d]) => `${arCode(id)} ${d === 'pg' ? 'Power & Glory' : 'Smooth & Steady'}${B.clean[id] ? ' (Express Pass)' : ''}`).join(', ') + '.');
      if (B.pairs) L.push('The Intersection (laps 1-3): ' + B.pairs.map(p => p.map(arCode).join(' + ')).join(', ') + '.');
      if (it.n === 4) L.push('Joker Laps (d10): ' + Object.entries(B.jk).map(([id, j]) => `${arCode(id)} lap ${j}`).join(', ') + '.');
      Object.entries(W.bump).filter(([id, n]) => n === it.n).forEach(([id]) => L.push(`Speed Bump: ${arEnt(id).d.name} serves +2.5 s on the first timed lap.`));
      docAdd('arpre' + it.n, `${it.n === 4 ? 'Final Leg' : 'Leg ' + it.n} - Clue Box Decisions`, 'Decision', at[0], at[1], { kind: 'arnote', title: `${it.n === 4 ? 'Final Leg' : 'Leg ' + it.n} Clue Box`, lines: L });
      return;
    }
    if (!R.rows || have('arr' + k)) return;
    const title = it.t === 'leg' ? `${arLegLabel(it.n)} Classification` : it.t === 'ff' ? 'Fast Forward Classification' : `Leg ${it.n} Pit Mat Head-to-Head Classification`;
    docAdd('arr' + k, title, 'Timing Sheet', at[0], end, { kind: 'arleg', t: it.t, n: it.n, label: title, rows: R.rows, out: R.out || [], mat: R.mat || null, tln: (R.laps || 2) - 1, nel: W.nelSaved && W.nelSaved.leg === it.n && it.t === 'leg' ? W.nelSaved.id : null, pole: W.poleT, ff: it.t === 'ff' ? W.ffRes : null, ffT: W.ffT || null });
  });
}
fmtDocs('ar', 'Express Pass Qualifying', 1080, () => arDocsSessions(), s => arDocFinal(s));
const arDocFinal = s => fmtDocFinal(s, 'ar', 'Amazing Race', 840 + 30);
function arPaper(doc) {
  const B = doc.body, E = fmtDocEnt;
  if (B.kind === 'arnote') return fmtDocPage(doc, 'Amazing Race', B.title, fmtDocNote(B));
  if (B.kind !== 'arleg') return '';
  const nT = B.tln, status = r => B.out.includes(r.id) ? 'ELIMINATED' : B.nel === r.id ? 'SAVED (NEL)' : B.mat && B.mat.includes(r.id) ? 'HEAD-TO-HEAD' : B.t === 'ff' ? (B.ff && B.ff.ok ? 'TO SUNDAY' : 'LEG 3 +4.0 S') : '';
  const rule = B.t === 'leg' ? `Decided by best average lap: one out lap, then ${nT} timed laps, all cars together. Laps with an emergency pit stop (P) are untimed. ${B.n === 2 || B.n === 3 ? 'Roadblock on timed laps 1-3. ' : ''}${B.n === 3 ? 'The Intersection: laps 1-3 averaged with the partner; the U-Turn and a failed Fast Forward are included in the average. ' : ''}${B.n === 4 ? 'Each finalist ran a d10 Joker Lap (+2.5 s). ' : ''}P&G Power & Glory, S&S Smooth & Steady (* with the Express Pass).` : B.t === 'ff' ? `Two flying laps; the target was Thursday's pole time ${B.pole ? docLap(B.pole) : '-'} converted to race pace (${B.ffT ? docLap(B.ffT) : '-'}), to be beaten cleanly.` : 'One flying lap; the faster driver survives.';
  return fmtDocPage(doc, 'Amazing Race', B.label, `${fmtDocLaps(B, 'DETOUR', r => `${r.det === 'pg' ? 'P&G' : r.det === 'ss' ? 'S&S' : ''}${r.clean ? '*' : ''}`, r => r.pen ? `<br><small>incl. +${r.pen.toFixed(1)} s</small>` : '', status)}<div class="fd-pens"><h4>RULES</h4><div>${rule}${B.nel ? ` NON-ELIMINATION LEG: ${esc(docName(E(B.nel).name))} was last and is saved, with a +2.5 s Speed Bump in the next leg.` : ''}${B.mat ? ` The last safe car and the first one out go to a one-lap Pit Mat Head-to-Head.` : ''}</div></div>`);
}
const arPaperFinal = (doc, B) => fmtDocClass(doc, B, 'ar', 'Amazing Race', 'The finalists in their Final Leg order, then the drivers eliminated at the Leg 3, Leg 2 and Leg 1 Pit Mats (a Head-to-Head loser first, the rest by leg average). Points 25-18-15-12-10-8-6-4-2-1.');
fmtDocOpen('ar', arPaper, arPaperFinal, 'Express Pass Qualifying', 'EXPRESS PASS');

// ===================== The calendar archive =====================
fmtKeep('ar', W => ({ seq: W.seq, k: W.seq.length, res: W.res, alive: W.alive, out: W.out, elim: W.elim, nel: W.nel, nelSaved: W.nelSaved || null, pass: W.pass, passUsed: W.passUsed, board: W.board, seed: W.seed, qorder: W.qorder, poleT: W.poleT, plan: W.plan, planE: W.planE, mat: W.mat || {}, matPair: {}, ffRes: W.ffRes || null, ffSkip: W.ffSkip, tpen: W.tpen, bump: W.bump, legWin: W.legWin || {}, final: W.final || [], cls: W.cls, comm: W.comm || [], fp2: 1, dec: { det: {}, ff: {}, passDet: {} } }));
fmtArchive({
  title: '🧭 Amazing Race Grand Prix', has: r => r.ar,
  tabs: r => [['arq', 'Qualifying'], ...[1, 2, 3, 4].filter(n => r.ar.res[r.ar.seq.findIndex(x => x.t === 'leg' && x.n === n)]).map(n => ['arleg' + n, n === 4 ? 'Final Leg' : 'Leg ' + n])],
  body(r, k, tab) {
    const S = r.ar, A0 = r.arch || {}, keep = WK, was = AR_ARCH; WK = fmtArchWK(r, k, 'ar'); AR_ARCH = true;
    try {
      const sesTable = (it, R) => `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Average</th><th class="ra">Best</th><th class="l">Detour</th><th class="l">Status</th></tr></thead><tbody>${R.rows.map(x => { const e = arEnt(x.id); if (!e) return ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(x.pos).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra"><b>${x.avg != null ? fmtTime(x.avg) : 'DNF'}</b>${x.pen ? ` <small>(+${x.pen.toFixed(1)})</small>` : ''}</td><td class="ra">${x.best != null ? fmtTime(x.best) : ''}</td><td class="l">${arDetName(x.det)}</td><td class="l">${(R.out || []).includes(x.id) ? '❌ Eliminated' : R.mat && R.mat.includes(x.id) ? '⚔️ Head-to-Head' : S.nelSaved && S.nelSaved.id === x.id && it.n === S.nelSaved.leg ? '🛟 Saved by the NEL' : ''}</td></tr>`; }).join('')}</tbody></table>`;
      if (tab === 'arq') {
        const Q = A0.q && A0.q.rounds && A0.q.rounds[0], qt = new Map(Q ? Q.res.map(x => [x[0], x[2]]) : []);
        return `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Lap</th></tr></thead><tbody>${S.qorder.map((id, i) => { const e = arEnt(id); if (!e) return ''; return `<tr style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${esc(e.d.name)}${i === 0 ? ' 🎫' : ''}</td><td class="l hm">${esc(e.t.name)}</td><td class="ra">${qt.get(id) != null ? fmtTime(qt.get(id)) : ''}</td></tr>`; }).join('')}</tbody></table>`;
      }
      if (/^arleg/.test(tab)) {
        const n = +tab.slice(5), parts = [];
        S.seq.forEach((it, i) => { const R = S.res[i]; if (!R || R.skip || !R.rows) { if (it.t === 'pre' && it.n === n && S.board[n]) { const B = S.board[n]; parts.push(`<div class="dk-mut small">${B.board && !B.board.none ? `${B.board.kind === 'yield' ? '✋ Yield' : '↩️ U-Turn'}: ${esc(arCode(B.board.a))} → ${esc(arCode(B.board.t))}${B.board.blocked ? ' (blocked with the Express Pass)' : ''}. ` : ''}${B.ff ? `⏩ Fast Forward: ${esc(arCode(B.ff))}. ` : ''}${B.pairs ? `🤝 Intersection: ${B.pairs.map(p => p.map(arCode).join('+')).join(', ')}.` : ''}</div>`); } return; }
          if ((it.t === 'leg' && it.n === n) || (it.t === 'mat' && it.n === n) || (it.t === 'ff' && n === 2)) parts.push(`<h3 class="grp-h">${esc(arItemLabel(it))}</h3>${sesTable(it, R)}`); });
        return parts.join('');
      }
      return fmtArchClass(r, S, AR_DAYN, ' ar-comm');
    } finally { WK = keep; AR_ARCH = was; }
  }
});
// the Pit Wall shows each of your drivers' Detour and penalties for the leg
function arWallLine(c) {
  if (!RACE || !RACE.ar || RACE.ar.t !== 'leg') return '';
  const W = WK.ar, bits = [c.arDet ? `<span class="wc-jk on">${arDetName(c.arDet)}${c.arClean ? ' 🎫' : ''}</span>` : '', c.arYield ? '<span class="wc-jk">✋ Yield +1.5 s</span>' : '', c.arBump ? '<span class="wc-jk">🐢 Speed Bump +2.5 s</span>' : '', RACE.ar.n === 3 && W.tpen[c.d.id] ? `<span class="wc-jk">↩️ +${W.tpen[c.d.id].toFixed(1)} s</span>` : '', c.arMate ? `<span class="wc-jk ${c.laps < 4 ? 'on' : 'done'}">🤝 ${esc(arCode(c.arMate))} laps 1–3</span>` : '', c.arJk ? `<span class="wc-jk ${c.laps >= c.arJk + 1 ? 'done' : ''}">🃏 Joker lap ${c.arJk}</span>` : ''].filter(Boolean).join('');
  return bits;
}
fmtWall('ar', c => arWallLine(c));

// the older pickers: switching a round on there now also takes it off the Constructor's Challenge / Amazing Race (and the rest)
[['crspr', 'sprintR'], ['crh2r', 'h2R'], ['crwcr', 'wcR']].forEach(([act, key]) => {
  const prev = A[act]; if (!prev) return;
  A[act] = function (el) {
    if (el.dataset.ctx && el.dataset.ctx !== 'g') return prev.apply(this, arguments);
    const n = +el.dataset.v, y = window.scrollY;
    prev.apply(this, arguments);
    const r = crTarget('g');
    if (Array.isArray(r[key]) && r[key].includes(n)) { fmtExclusive(r, key, n); if (G._fiaCr) G._fiaCr = null; crChanged('g'); window.scrollTo(0, y); }
  };
});
