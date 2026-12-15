// ===================== The Ladder (a season-long championship format, switched on in the Season Planner) =====================
// Exact ruleset v2.0 ("F1 The Brain S8 Exact Ladder Championship"): replaces the normal championship with a 5-stage
// competition. Stage 1 Mass Points Scramble · Stage 2 Risk Challenge (quota tracks) · Stage 3 Apex Guard & Attack (paired
// 2-round blocks: Guard Defense duels, Attack Raids, the Losers' Scramble) · Stage 4 Balanced Partner Challenge (cut to the
// top 6) · Final Stage the Brain King Grand Finale (one Grand Prix in three segments). Stages 1-3 cut the field gradually (even numbers) to 10 at the end of
// Stages 1–3. Eliminated drivers keep racing as Spoilers unless the Spoiler pool is switched off.
const LD_RISK = [{ k: 'low', n: 'Low-Risk', ic: '🟢' }, { k: 'med', n: 'Medium-Risk', ic: '🟡' }, { k: 'high', n: 'High-Risk', ic: '🔴' }];
const LD_STN = { 1: 'Mass Points Scramble', 2: 'Risk Challenge', 3: 'Apex Guard & Attack', 4: 'Balanced Partner Challenge', 5: 'Brain King Grand Finale' };
const LD_PAIR = [60, 50, 40, 30, 20, 10];
const LD_COMM = {
  s1: ['[STAGE 1: MASS SCRAMBLE] All {N} cars launch into the season opener! P1 carries a massive {max_pts} Ladder Points, dropping by 2 points per position!', '[STAGE 1: DNF ZERO] Disaster for {driver}—retiring in the Mass Scramble means walking away with 0 points!'],
  s2: ['[STAGE 2: RISK CHALLENGE] The one-shot Risk Challenge is live! Track quotas are locked at {quota} cars per tier—once full, latecomers are forced into whatever remains!', '[HIGH-RISK JACKPOT] Sensational drive! {driver} conquers the High-Risk Track to claim {pts} Ladder Points!', '[HIGH-RISK CATASTROPHE] Nightmare on the High-Risk Track! {driver} retires and takes a devastating {penalty} point hit—dropping straight to the 0-point floor!'],
  s3: ['[STAGE 3: APEX GUARD & ATTACK — ROUND {round_num}/2] The Top 6 split into 3 Guards and 3 Attackers! Guard {guard} accepts a 100-point 1v1 challenge from {challenger}!', '[GUARD DEFENSE UPSET] Giant-killing drive! {challenger} outpaces Guard {guard} and strips 100 Ladder Points straight from their total!', '[ATTACK RAID] Attacker {attacker} targets {target} for 50% of their cumulative Ladder Points—winner takes half the target\'s entire season bank!', '[LOSERS SCRAMBLE] The 6 duel losers and unengaged drivers battle in the 100-point Mass Scramble for survival!'],
  s4: ['[STAGE 4: BALANCED PARTNER CHALLENGE] Ranks 1 through 6 have drawn their random partners from the lower grid! Only the Top 6 pairs will score points!', '[PAIR VICTORY] {driver_1} and {driver_2} combine for the lowest team rank sum, splitting the 60-point top prize (+30 pts each)!', '[FINALE CUT] Stage 4 is complete! The Top 6 drivers on the Ladder advance to the Brain King Grand Finale!'],
  s5: ['[BRAIN KING FINALE: SEGMENT 1] The first trio of finalists battles over the opening 1/3 laps—only the segment leader advances!', '[BRAIN KING FINALE: SEGMENT 2] The second trio hits the track for the middle 1/3 laps to claim the final championship berth!', '[CHAMPIONSHIP 1V1: SEGMENT 3] {finalist_1} versus {finalist_2} in 100% equalized spec cars over the final 1/3 distance for the World Championship!'],
  wx: ['[RAIN STORM] Wet weather has covered a quarter of the race — Wet Weather skill now decides overtakes and mistakes!', '[OPEN-COCKPIT VISIBILITY LOSS] Torrential spray is blinding {driver} in the open cockpit, causing lap times to drop every 10 laps!', '[SAFETY CAR PIT LOCK] Safety Car deployed! Drivers on Medium and High-Risk Tracks are banned from pitting for the first 2 laps!', '[RED FLAG TERMINATION] Red flag thrown and the race will not resume! At {completion_pct}% distance, all stage points and transfers settle at {settlement_ratio}%!'],
  el: ['[ELIMINATION] Stage {stage} is over: {drivers} drop off the Ladder.']
};
const ldOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.ladder === G0.year);
const ldR1 = x => Math.round(x * 10) / 10;
const ldD = id => G.drivers[id];
const ldNm = id => { const d = ldD(id); return d ? d.name : id; };
const ldCd = id => { const d = ldD(id); return d ? d.code : id; };
// every other weekend format is off in a Ladder season: every round is a standard Grand Prix
isCW = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isCW);
isAR = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isAR);
isCC = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isCC);
isWC = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (ldOn(G0)) return false; return prev.apply(this, arguments); }; })(isSprintRound);

// ---------- custom regulation: one-off entries (stand-ins, privateer cameos) banned ----------
if (typeof CR_DEF !== 'undefined' && !CR_DEF.some(d => d.k === 'oneoff')) CR_DEF.push({ sec: 'A', k: 'oneoff', name: 'One-off entries & stand-ins', desc: 'Whether the real-life one-off entries, privateer cameos and stand-in drivers of each round take part.', opts: [
  ['allow', 'Allowed — as in history', 'Each round brings the real one-off entries and stand-ins of that Grand Prix.'],
  ['ban', 'Banned — the season line-up only', 'No one-off entries or stand-ins: the drivers who start the season race every round to the end. Recommended for The Ladder.']] });
// with one-off entries banned, the line-up of the season's first Grand Prix races every round to the end (only the
// player's own team keeps its choices); no stand-ins: an injured or suspended driver's car misses the round
weekendEntries = (function (prev) { return function (G0) {
  const L = prev.apply(this, arguments);
  if (!G0 || !G0.timeline || G0.mix || !(typeof crOf === 'function' && crOf(G0).oneoff === 'ban')) return L;
  try {
    if (!G0.ooLine || G0.ooLine.y !== G0.year) { G0.ooLine = { y: G0.year, ids: L.map(e => [e.d.id, e.t.id]) }; return L; }
    const mk = (d, t) => ({ d, t, setup: rnd(0.35, 0.5) + rnd(0.1, 0.3), tyreKnow: rnd(0.2, 0.5), qualiPrep: rnd(0.2, 0.5) });
    const out = [], used = new Set(), byT = {};
    G0.ooLine.ids.forEach(([did, tid]) => (byT[tid] = byT[tid] || []).push(did));
    L.filter(e => e.t.id === G0.player).forEach(e => { out.push(e); used.add(e.d.id); });
    Object.entries(byT).forEach(([tid, ids]) => {
      if (tid === G0.player) return; const t = G0.teams[tid]; if (!t) return;
      const mine = [];
      ids.forEach(did => { if (used.has(did)) return; const ex = L.find(e => e.d.id === did), d = G0.drivers[did]; if (ex) mine.push(ex); else if (d && !d.retired && !(G0.simInj && G0.simInj[did]) && !(G0.simDead || []).includes(did) && !(G0.fiaBan && G0.fiaBan[did] && G0.fiaBan[did].y === G0.year && G0.fiaBan[did].r === G0.round)) mine.push(mk(d, t)); });
      // a seat whose driver has left for good (retired or killed) gets the team's new driver; an injured or suspended
      // driver's car sits the round out — no stand-ins
      const gone = ids.filter(did => { const d = G0.drivers[did]; return !d || d.retired || (G0.simDead || []).includes(did); }).length;
      L.filter(e => e.t.id === tid && !mine.includes(e) && !ids.includes(e.d.id) && !e.standin && !e.d.fiaStandIn && !e.simFor).forEach(e => { if (gone > 0 && mine.length < ids.length) mine.push(e); });
      mine.slice(0, ids.length).forEach(e => { if (!used.has(e.d.id)) { e.t = t; out.push(e); used.add(e.d.id); } });
    });
    return out;
  } catch (e) { console.error('oneoff', e); return L; }
}; })(weekendEntries);
// no mid-race takeovers by drivers outside the line-up (the 1950s shared drives) when one-off entries are banned
hxChain('raceInit', race => { if (!(typeof crOf === 'function' && crOf(G).oneoff === 'ban')) return; const ids = new Set(race.cars.map(c => c.d.id)); race.cars.forEach(c => { if (c.share) c.share = c.share.filter(id => ids.has(id)); }); });
// the Spoiler pool can be switched off: an eliminated driver is then out for the rest of the season (their car sits out)
const ldSpoilOff = (G0 = G) => !!(G0 && G0.cr && G0.cr.ldSpoil === 'off');
weekendEntries = (function (prev) { return function (G0) {
  const L = prev.apply(this, arguments);
  if (!ldOn(G0) || !ldSpoilOff(G0) || !G0.ladder || G0.ladder.year !== G0.year) return L;
  return L.filter(e => G0.ladder.st[e.d.id] !== 'out');
}; })(weekendEntries);
// ---------- the season plan: N rounds ----------
function ldPlan(N) {
  const out = []; if (N < 1) return out;
  if (N === 1) return [{ st: 5, last: true }];
  const R = N - 1;
  let s1 = Math.max(1, Math.round(R * 0.20)), s2 = Math.max(1, Math.round(R * 0.15)), r3 = Math.round(R * 0.40);
  let s3 = Math.max(2, r3 % 2 ? r3 + 1 : r3);
  let s4 = R - s1 - s2 - s3;
  while (s4 < 1 && s3 > 2) { s3 -= 2; s4 += 2; }
  while (s4 < 1 && s1 > 1) { s1--; s4++; }
  while (s4 < 1 && s2 > 0) { s2--; s4++; }        // very short seasons: the Risk Challenge goes first
  if (s1 + s2 + s3 > R) { s3 = Math.max(0, R - s1 - s2); s4 = 0; }
  if (s4 < 0) s4 = 0;
  const push = (st, n, f) => { for (let i = 0; i < n; i++) out.push(Object.assign({ st, last: i === n - 1 }, f ? f(i) : {})); };
  push(1, s1); push(2, s2); push(3, s3, i => ({ blk: Math.floor(i / 2) + 1, half: (i % 2) + 1 })); push(4, s4); push(5, 1);
  return out.slice(0, N);
}
const ldStageCount = (plan, st) => plan.filter(p => p.st === st).length;
// ---------- the elimination schedule: a gradual cut to 10 for Stage 4, always an even number ----------
const LD_S4 = 10;
// how many go at the end of each of Stages 1-3, from a field of n (stages missing from a short calendar are skipped)
function ldCutPlan(n, plan, from) {
  const sts = [1, 2, 3].filter(st => plan.some(p => p.st === st) && st >= (from || 1)), out = {};
  let left = n, first = !from || from === 1;
  sts.forEach((st, i) => {
    const total = Math.max(0, left - LD_S4), k = sts.length - i; let e;
    if (k === 1) e = total;
    else e = Math.min(total, Math.ceil(total / k / 2) * 2);                // the share rounded up to an even number: bigger cuts early
    if (first && i === 0 && total % 2) e = Math.max(1, e - 1);              // an odd starting field: the first cut is one smaller, so the field is even from then on
    out[st] = Math.max(0, Math.min(e, total)); left -= out[st];
  });
  return out;
}
const ldCutNow = st => { const L = G.ladder; return L ? (ldCutPlan(ldActive().length, L.plan, st)[st] || 0) : 0; };
const ldCutTxt = (n, plan) => { const c = ldCutPlan(n, plan); let x = n; return [1, 2, 3].filter(st => c[st] != null).map(st => { x -= c[st]; return `S${st} −${c[st]} → ${x}`; }).join(' · '); };

const ldSubLabel = p => !p ? '' : p.st === 3 ? `${LD_STN[3]} · block ${p.blk}, round ${p.half}/2` : LD_STN[p.st];
// ---------- the pool ----------
function ldCarAvg(t) { let p = 80; try { p = teamPower(G, t) || 80; } catch (e) { } return ((t.aero || 80) + (t.chassis || 80) + p) / 3; }
function ldInit() {
  if (!ldOn()) return null;
  if (G.ladder && G.ladder.year === G.year && G.ladder.v === 2) return G.ladder;
  if (G.ladder && G.ladder.year === G.year) {   // a season saved under the old Ladder rules: keep the points and history, switch to the new plan
    const O = G.ladder; O.v = 2; O.plan = ldPlan(G.cal.length); O.joined = O.joined || {}; O.comm = O.comm || []; O.hist.forEach(h => { h.ex = h.ex || {}; }); delete O.elim; delete O.snake; delete O.comp; delete O.out4; return O;
  }
  const pool = Object.values(G.drivers).filter(d => d.team && !d.retired && d.crOut !== G.year).map(d => d.id);   // contracted drivers with a seat under the entry rules
  const L = { v: 2, year: G.year, plan: ldPlan(G.cal.length), pool: [], P: {}, P0: {}, st: {}, outAt: {}, hist: [], comm: [], fin: null, defer: null, joined: {} };
  G.ladder = L;
  pool.forEach(ldSeed);
  ldSay(null, null, null, `🪜 The Ladder ${G.year}: ${pool.length} drivers start on 0 points. ${L.plan.length} rounds — Stage 1 ×${ldStageCount(L.plan, 1)}, Stage 2 ×${ldStageCount(L.plan, 2)}, Stage 3 ×${ldStageCount(L.plan, 3)}, Stage 4 ×${ldStageCount(L.plan, 4)}, Grand Finale ×1.`);
  return L;
}
function ldSeed(id) { const L = G.ladder, d = ldD(id); if (!d) return; if (!L.pool.includes(id)) L.pool.push(id); L.P0[id] = 0; L.P[id] = 0; L.st[id] = 'in'; d.pts = 0; }
// keep every driver's championship points equal to their Ladder points; the race's points become the Ladder change
function ldSyncPts(G0, wk) {
  const L = G0.ladder, s = G0.results[G0.results.length - 1], hst = L.hist[L.hist.length - 1];
  const dl = new Map(hst ? hst.rows.map(r => [r.id, ldR1(r.after - r.before)]) : []);
  if (s) s.rows.forEach(r => { const D = G0.drivers[r.id]; if (!D) return; const v = dl.get(r.id) || 0; r.pts = v; if (D.res && D.res.length) D.res[D.res.length - 1] = v; r.ldOn = L.st[r.id] === 'in' || dl.has(r.id); });
  Object.values(G0.drivers).forEach(D => { if (L.P[D.id] != null) D.pts = ldR1(L.P[D.id]); else if (s && s.rows.some(r => r.id === D.id)) D.pts = 0; });
  if (hst) { hst.Psnap = Object.assign({}, L.P); hst.ord = ldOrder(); }
}
// Stage 1 is open: every driver on a round's entry list is on the Ladder while it runs
function ldJoin(ids) {
  const L = G.ladder; if (!L || !WK || (L.plan[G.round] || {}).st !== 1) return;
  const src = ids || WK.entries.map(e => e.d.id), add = src.filter(id => !L.pool.includes(id) && G.drivers[id]);
  add.forEach(id => { ldSeed(id); L.joined[id] = G.round + 1; });
}
const ldActive = () => { const L = G.ladder; return L ? L.pool.filter(id => L.st[id] === 'in') : []; };
const ldRankIds = () => { const L = G.ladder; return ldActive().sort((a, b) => L.P[b] - L.P[a] || ldProjS(b) - ldProjS(a)); };
function ldOrder() {
  const L = G.ladder; if (!L) return [];
  const fin = L.fin ? L.fin.slice() : [];
  const act = ldRankIds().filter(id => !fin.includes(id));
  const outs = L.pool.filter(id => L.st[id] === 'out' && !fin.includes(id)).sort((a, b) => (L.outAt[b].k - L.outAt[a].k) || (L.P[b] - L.P[a]));
  return fin.concat(act, outs);
}
standingsDrivers = (function (prev) { return function (G0, upto, ptsOf) {
  if (ptsOf || !ldOn(G0) || !G0.ladder || G0.ladder.year !== G0.year) return prev.apply(this, arguments);
  const ord = ldOrder(), idx = new Map(ord.map((id, i) => [id, i]));
  return prev.call(this, G0, upto, d => idx.has(d.id) ? 1e7 - idx.get(d.id) : -1e7 + (d.pts || 0));
}; })(standingsDrivers);
// a driver's strength on paper (driver + car): AI choices and tie-breaks
function ldProjS(id) { const d = ldD(id); if (!d) return 0; const t = G.teams[d.team] || (WK && (WK.entries.find(e => e.d.id === id) || {}).t) || {}; return (d.pace || 75) * 0.6 + ldCarAvg(t) * 0.4; }
// ---------- the season planner: a whole-season toggle ----------
viewSprintPlanner = (function (prev) { return function () {
  const h = prev.apply(this, arguments);
  if (!G || !G.timeline) return h;
  if (SPRP.ld == null) SPRP.ld = !!(G.cr && (G.cr.ladder === G.year || G.cr.ladder === G.year - 1));
  const P = ldPlan(G.cal.length), chips = P.map((p, i) => `<span class="ld-chip s${p.st}" title="Round ${i + 1}: ${esc(ldSubLabel(p))}">R${i + 1}<small>${p.st === 5 ? 'Finale' : 'S' + p.st}${p.st === 3 ? ' ' + p.half + '/2' : ''}</small></span>`).join('');
  const card = `<div class="ld-plan ${SPRP.ld ? 'on' : ''}"><div class="ld-ph"><b>🪜 The Ladder</b><span class="dk-mut">a 5-stage competition that replaces the championship</span><span class="sp"></span><button class="${SPRP.ld ? 'pri' : ''}" data-a="ldtog">${SPRP.ld ? '✓ The Ladder is ON' : 'Turn The Ladder on'}</button></div>${SPRP.ld ? `<div class="dk-mut small">Every round runs as a standard Grand Prix (the round formats below are ignored). Stage 1 Mass Points Scramble → Stage 2 Risk Challenge → Stage 3 Apex Guard &amp; Attack → Stage 4 Balanced Partner Challenge (cut to 6) → the Brain King Grand Finale. Stages 1–3 cut the field gradually (always an even number) to 10 for Stage 4. ${ldSpoilOff() ? 'Knocked-out drivers are out for the rest of the season.' : 'Knocked-out drivers keep racing as Spoilers.'}</div><div class="ld-chips">${chips}</div><div class="dk-mut small">Elimination plan for ${(() => { const n = Object.values(G.drivers).filter(d => d.team && !d.retired && d.crOut !== G.year).length; return n + ' drivers: ' + esc(ldCutTxt(n, P)); })()} → Stage 4 → top 6 to the Finale.</div><div class="ld-oo">${(G.cr || {}).oneoff === 'ban' ? '✓ One-off entries &amp; stand-ins are <b>banned</b>: the season line-up races every round.' : '⚠️ One-off entries &amp; stand-ins are allowed: new names can appear round by round.'} <button class="sm" data-a="ldoo">${(G.cr || {}).oneoff === 'ban' ? 'Allow them' : 'Ban them (recommended)'}</button></div><div class="ld-oo">${ldSpoilOff() ? '🚪 Spoiler pool <b>off</b>: an eliminated driver is out for the rest of the season and their car sits out.' : '🎭 Spoiler pool <b>on</b>: eliminated drivers keep racing as Spoilers (no Ladder points, but they take positions).'} <button class="sm" data-a="ldsp">${ldSpoilOff() ? 'Turn the Spoiler pool on' : 'Turn the Spoiler pool off'}</button></div>` : ''}</div>`;
  const i = h.indexOf('<div class="row spp-tools">');
  return i >= 0 ? h.slice(0, i) + card + h.slice(i) : card + h;
}; })(viewSprintPlanner);
A.ldtog = () => { SPRP.ld = !SPRP.ld; render(); };
A.ldsp = () => { G.cr = G.cr || {}; if (G.cr.ldSpoil === 'off') delete G.cr.ldSpoil; else G.cr.ldSpoil = 'off'; render(); };
A.ldoo = () => { G.cr = G.cr || {}; if (G.cr.oneoff === 'ban') delete G.cr.oneoff; else G.cr.oneoff = 'ban'; render(); };
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.ld; const r = prev.apply(this, arguments);
  G.cr = G.cr || {};
  if (on) { G.cr.ladder = G.year; ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => G.cr[k] = []); G.sprPlanY = G.year; ldInit(); }
  else if (G.cr.ladder === G.year) delete G.cr.ladder;
  SPRP.ld = null;
  autosave();
  return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function (i) {
  if (ldOn() && G.ladder) { const p = G.ladder.plan[i]; if (p) return { k: 'ld', ic: '🪜', s: p.st === 5 ? 'FIN' : 'S' + p.st, l: `The Ladder · ${p.st === 5 ? 'Grand Finale' : 'Stage ' + p.st} · ${ldSubLabel(p)}` }; }
  return prev.apply(this, arguments);
}; })(rdFmt);

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (WK && ldOn()) {
    const L = ldInit(), p = L.plan[G.round];
    if (p && p.st === 1) ldJoin();
    if ((G.cr || {}).oneoff === 'ban' && !L.hist.length && !L.lineFix) { L.lineFix = 1; const ent = new Set(WK.entries.map(e => e.d.id)); L.pool.filter(id => !ent.has(id)).forEach(id => { L.pool = L.pool.filter(x => x !== id); delete L.st[id]; delete L.P[id]; delete L.P0[id]; if (ldD(id)) ldD(id).pts = 0; }); L.joined = {}; }
    if (p) {
      WK.ld = { r: G.round, st: p.st, blk: p.blk || 0, half: p.half || 0, last: p.last, pref: {}, role: {}, tgt: {}, seg: {}, lock: false, res: null };
      if (p.st === 2) { WK.ld.order = ldActive().filter(ldEntered).sort(() => Math.random() - 0.5); }
      if (p.st === 4) ldDrawPairs(WK.ld);
      if (p.st === 3) { WK.ld.seq = [{ t: 'duel' }, { t: 'scr' }]; WK.ld.k = 0; WK.ld.sres = {}; }
      if (p.st === 5) { WK.ld.seq = [{ t: 'seg1' }, { t: 'seg2' }, { t: 'seg3' }]; WK.ld.k = 0; WK.ld.sres = {}; }
    }
  }
  return r;
}; })(startWeekend);
const ldMine = id => { const e = WK && WK.entries.find(x => x.d.id === id); return !!(e && isMine(e)); };
const ldEntered = id => !!(WK && WK.entries.some(e => e.d.id === id));
function ldOut(id, st, how) { const L = G.ladder; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { k: (L.hist.length + 1) * 100 + Object.keys(L.outAt).length, st, round: G.round + 1, how }; }
// ---------- Stage 2: the risk tracks (quota, a random draw order) ----------
function ldQuota(n) { const b = Math.floor(n / 3), r = n % 3; return [b + (r > 0 ? 1 : 0), b + (r > 1 ? 1 : 0), b]; }
function ldAiRisk(id) {
  const W = WK && WK.ld; if (W && W.aiR && W.aiR[id] != null) return W.aiR[id];
  const d = ldD(id), t = G.teams[d.team] || {}, r = ldRankIds(), i = r.indexOf(id), n = r.length, cut = ldCutNow(2) || 2;
  let s = 0.4 * d.pace + 0.3 * (t.rel || 80) + 0.3 * d.craft + (Math.random() * 20 - 10);
  if (i >= n - cut - 2) s += 18;                                  // in or near the elimination zone: gamble
  if (i >= 0 && i < 3 && r[3] && G.ladder.P[id] - G.ladder.P[r[3]] > 25) s -= 15;   // protect a lead
  const v = s >= 90 ? 2 : s >= 76 ? 1 : 0; if (W) (W.aiR = W.aiR || {})[id] = v; return v;
}
function ldLockRisk() {
  const W = WK.ld; if (!W || W.st !== 2 || W.risk) return;
  const ids = (W.order || []).filter(id => ldEntered(id) && G.ladder.st[id] === 'in'), q = ldQuota(ids.length), cnt = [0, 0, 0];
  W.risk = {}; W.riskMoved = {}; W.quota = q;
  ids.forEach(id => {
    const want = ldMine(id) && W.pref[id] != null ? W.pref[id] : ldAiRisk(id);
    let got = want; if (cnt[want] >= q[want]) { const alt = [want - 1, want + 1, want - 2, want + 2].filter(x => x >= 0 && x <= 2 && cnt[x] < q[x]); got = alt.length ? alt[0] : want; if (got !== want) W.riskMoved[id] = want; }
    W.risk[id] = got; cnt[got]++;
  });
}
// ---------- Stage 3: Apex Guard & Attack (re-drawn before each round) ----------
function ldApex(W) {
  const r = ldRankIds().filter(ldEntered), top = r.slice(0, 6), below = r.slice(6);
  const guardScore = id => (ldD(id).pace || 75) + (ldD(id).cons || 75) * 0.5 + (ldD(id).tyre || 75) * 0.3;
  // your calls first, then the AI: the best pace/defence take Guard
  const nG = Math.min(3, Math.ceil(top.length / 2)), nA = top.length - nG;
  const want = id => ldMine(id) && W.role[id] ? W.role[id] : null;
  let guards = top.filter(id => want(id) === 'G').slice(0, nG), atts = top.filter(id => want(id) === 'A').slice(0, nA);
  top.filter(id => !guards.includes(id) && !atts.includes(id)).sort((a, b) => guardScore(b) - guardScore(a)).forEach(id => { if (guards.length < nG) guards.push(id); else atts.push(id); });
  const pr = (a, b) => 1 / (1 + Math.exp(-(ldProjS(a) - ldProjS(b)) / 3));   // a rough chance that a beats b
  // Guard Defense: ranks 7, 8, 9 each pick the Guard they fancy most
  const gd = [], free = below.slice(), gLeft = guards.slice();
  below.slice(0, guards.length).forEach(c => { if (!gLeft.length) return; const g = gLeft.sort((a, b) => pr(c, b) - pr(c, a))[0]; gLeft.splice(gLeft.indexOf(g), 1); free.splice(free.indexOf(c), 1); gd.push({ g, c }); });
  // Attack Raids: each Attacker nominates an unengaged driver ranked 7th or lower (the biggest expected haul)
  const ar = [];
  atts.forEach(a => {
    if (!free.length) return;
    let t = ldMine(a) && W.tgt[a] && free.includes(W.tgt[a]) ? W.tgt[a] : free.slice().sort((x, y) => (G.ladder.P[y] * pr(a, y) - G.ladder.P[y] * 0.5 * (1 - pr(a, y))) - (G.ladder.P[x] * pr(a, x) - G.ladder.P[x] * 0.5 * (1 - pr(a, x))))[0];
    free.splice(free.indexOf(t), 1); ar.push({ a, t });
  });
  W.apex = { guards, atts, gd, ar, unengaged: free, idle: atts.filter(a => !ar.some(x => x.a === a)) };
  return W.apex;
}
// ---------- Stage 4: Balanced Partner pairs (a random draw) ----------
function ldDrawPairs(W) {
  const r = ldRankIds().filter(ldEntered), top = r.slice(0, 6), pool = r.slice(6).sort(() => Math.random() - 0.5), pairs = [];
  const rest = [];
  top.forEach(id => { if (pool.length) pairs.push([id, pool.shift()]); else rest.push(id); });   // too few lower drivers: the rest of the top 6 are paired among themselves
  rest.push(...pool); rest.sort(() => Math.random() - 0.5); while (rest.length >= 2) pairs.push([rest.shift(), rest.shift()]); if (rest.length) pairs.push([rest.shift()]);
  W.pairs = pairs;
}
// ---------- the Grand Finale: Segment 1 or 2 (three each) ----------
function ldLockSeg(W) {
  if (W.segs) return W.segs;
  const fin = ldRankIds().filter(ldEntered).slice(0, 6), s = { 1: [], 2: [] };
  fin.filter(id => ldMine(id) && W.seg[id]).forEach(id => { const k = W.seg[id]; if (s[k].length < 3) s[k].push(id); });
  const avg = k => s[k].length ? s[k].reduce((a, id) => a + ldProjS(id), 0) / s[k].length : 0;
  fin.filter(id => !s[1].includes(id) && !s[2].includes(id)).forEach(id => { const k = s[1].length >= 3 ? 2 : s[2].length >= 3 ? 1 : (avg(1) <= avg(2) ? 1 : 2); s[k].push(id); });
  W.segs = s; return s;
}
// your decisions
A.lddec = el => {
  const W = WK.ld, id = el.dataset.d, k = el.dataset.k, v = el.dataset.v;
  if (W.lock) return;
  if (k === 'risk') W.pref[id] = +v;
  if (k === 'role') W.role[id] = v;
  if (k === 'tgt') W.tgt[id] = v;
  if (k === 'seg') W.seg[id] = +v;
  wcKeepScroll(() => { autosave(); render(); });
};

// ---------- the race ----------
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.ld) return;
  const W = WK.ld, L = G.ladder;
  if (W.st === 1) ldJoin(race.cars.map(c => c.d.id));
  if (W.st === 2) ldLockRisk();
  if (W.st === 3 && !W.lock) ldApex(W);
  if (W.st === 5) ldLockSeg(W);
  W.lock = true;
  race.ld = { st: W.st }; race.ldWetLaps = 0; race.ldScLaps = {}; race.ldCP = {};
  if (W.seq && W.cur != null) ldSessInit(race, W.seq[W.cur].t);
  race.cars.forEach(c => { const id = c.d.id; c.ldIn = L.st[id] === 'in'; c.ldRisk = W.st === 2 && c.ldIn ? (W.risk[id] || 0) : 0; if (c.ldRisk === 2 && G.year >= 2011 && c.tyre !== 'W' && c.tyre !== 'I') { c.tyre = 'S'; c.used = new Set(['S']); } });
  const n = ldActive().filter(ldEntered).length;
  if (!race.ld.sess) race.msg(`🪜 The Ladder — Round ${W.r + 1} · ${W.st === 5 ? 'the Brain King Grand Finale' : 'Stage ' + W.st + ': ' + ldSubLabel(L.plan[W.r])}. ${n} drivers on the Ladder${ldActive().length > n ? '' : ''}; the rest race as Spoilers.`, true);
});
const _ld_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _ld_lapTime.apply(this, arguments);
  if (!this.ld) return lt;
  const id = c.d.id, wet = (this.wet || 0) > 0.3;
  if (c.ldRisk === 1) lt *= 1.0012;                                   // one stop fewer / fuel load & tyre wear +15%
  if (c.ldRisk === 2 && G.year >= 2011) lt *= 1.0018;                 // DRS disabled, soft-tyre start
  if (wet && G.year <= 1975 && (c.d.wet || 75) < 70) lt += 0.15;     // open-cockpit spray: 1.5 s every 10 wet laps
  if (wet && this.ldRain) lt += (75 - (c.d.wet || 75)) * 0.012;       // the rain storm: Wet Weather counts double
  if (this.ldShow && this.ldShow.includes(id)) {                       // Segment 3: 100% equalized spec cars
    const cs = this.ldShow.map(x => { const k = this.cars.find(y => y.d.id === x); return k ? ldCarAvg(k.t) : 80; }), avg = (cs[0] + (cs[1] ?? cs[0])) / 2;
    lt += (ldCarAvg(c.t) - avg) * 0.08 * (this.track.base || 90) / 90;
  }
  return lt;
};
const _ld_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.ld && this.ld.st === 2 && c.ldRisk >= 1 && this.sc && this.ldScStart != null && this.leaderLap - this.ldScStart < 2 && !wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: ${LD_RISK[c.ldRisk].n} Track — no pit stops in the first 2 laps of a Safety Car`, true); return; }
  return _ld_doPit.apply(this, arguments);
};
const _ld_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  const r = _ld_retire.apply(this, arguments);
  try { if (this.ld && c.ldIn && this === RACE) { if (this.ld.st === 1) ldSayRace(this, 's1', 1, { driver: c.d.name }); if (this.ld.st === 2 && c.ldRisk === 2) ldSayRace(this, 's2', 2, { driver: c.d.name, penalty: (this.cars.filter(x => x.ldIn && x.ldRisk === 2).length - 1) * 8 }); } } catch (e) { }
  return r;
};
hxChain('onLap', (race, c, n) => {
  if (!race.ld || c.out) return;
  const W = WK.ld, lead = race.order().find(x => !x.out);
  if (c !== lead) { if (n >= 1 && n < race.laps && c.ldRisk === 2 && G.year <= 2010 && Math.random() < 0.0016) race.retire(c, 'Mechanical failure (High-Risk Track: reliability −15)'); return; }
  if ((race.wet || 0) > 0.3) race.ldWetLaps++;
  if (race.sc && race.ldScStart == null) { race.ldScStart = race.leaderLap; if (W.st === 2) ldSayRace(race, 'wx', 2, {}); }
  if (!race.sc) race.ldScStart = null;
  if (!race.ldRain && n >= 4 && race.ldWetLaps / n >= 0.25) { race.ldRain = 1; ldSayRace(race, 'wx', 0, {}); }
  if (!race.ldGog && G.year <= 1975 && race.wet > 0.3 && n >= 10) { race.ldGog = 1; const v = race.cars.find(x => x.ldIn && !x.out && (x.d.wet || 75) < 70); if (v) ldSayRace(race, 'wx', 1, { driver: v.d.name }); }
  if (n === 1) ldRaceIntro(race);
  if (n >= 1 && n < race.laps && c.ldRisk === 2 && G.year <= 2010 && Math.random() < 0.0016) race.retire(c, 'Mechanical failure (High-Risk Track: reliability −15)');
});
function ldRaceIntro(race) {
  const W = WK.ld, n = ldActive().filter(ldEntered).length;
  if (W.st === 1) ldSayRace(race, 's1', 0, { N: n, max_pts: 2 * n });
  if (W.st === 2) ldSayRace(race, 's2', 0, { quota: (W.quota || ldQuota(n)).join(' / ') });
  const t = race.ld.sess;
  if (t === 'duel' && W.apex) { const g = W.apex.gd[0], a = W.apex.ar[0]; if (g) ldSayRace(race, 's3', 0, { round_num: W.half, guard: ldNm(g.g), challenger: ldNm(g.c) }); if (a) ldSayRace(race, 's3', 2, { attacker: ldNm(a.a), target: ldNm(a.t) }); }
  if (t === 'scr') ldSayRace(race, 's3', 3, {});
  if (W.st === 4) ldSayRace(race, 's4', 0, {});
  if (t === 'seg1') ldSayRace(race, 's5', 0, {});
  if (t === 'seg2') ldSayRace(race, 's5', 1, {});
  if (t === 'seg3' && race.ldShow && race.ldShow.length === 2) ldSayRace(race, 's5', 2, { finalist_1: ldNm(race.ldShow[0]), finalist_2: ldNm(race.ldShow[1]) });
}

// ---------- separate sessions: Stage 3 (the duels, then the Losers' Scramble) and the Grand Finale (three segments) ----------
const LD_SN = { duel: 'Guard & Attack Duels', scr: "Losers' Scramble", seg1: 'Grand Finale · Segment 1', seg2: 'Grand Finale · Segment 2', seg3: 'Grand Finale · Segment 3 (1v1)' };
const LD_DUEL_LAPS = 5;
const ldSegLaps = W => Math.max(3, Math.round((W.L0 || 60) / 3));
const ldSeg3Laps = W => Math.max(3, (W.L0 || 60) - 2 * ldSegLaps(W));
function ldSessLaps(W, t) { return t === 'duel' ? 1 + LD_DUEL_LAPS : t === 'seg1' || t === 'seg2' ? ldSegLaps(W) : t === 'seg3' ? ldSeg3Laps(W) : null; }
function ldNext(W) {
  let g = 0;
  while (W.seq && W.k < W.seq.length && g++ < 10) {
    const t = W.seq[W.k].t;
    if (t === 'duel' && W.lock && W.apex && !W.apex.gd.length && !W.apex.ar.length) { W.sres.duel = []; W.k++; continue; }
    if ((t === 'seg1' || t === 'seg2') && W.lock && W.segs && !(W.segs[t === 'seg1' ? 1 : 2] || []).length) { W.sres[t] = []; W.k++; continue; }
    return W.seq[W.k];
  }
  return null;
}
function ldDuelIds(W) { const X = W.apex; return X ? X.gd.flatMap(m => [m.g, m.c]).concat(X.ar.flatMap(m => [m.a, m.t])) : []; }
function ldDuelWinners(W) { const D = W.duelOut; return D ? Object.values(D.w) : []; }
function ldSessIds(W, t) {
  if (t === 'duel') return ldDuelIds(W);
  if (t === 'scr') { const w = new Set(ldDuelWinners(W)); return WK.entries.map(e => e.d.id).filter(id => !w.has(id)); }
  if (t === 'seg1') return (W.segs || {})[1] || [];
  if (t === 'seg2') return (W.segs || {})[2] || [];
  if (t === 'seg3') return W.duo || [];
  return [];
}
function ldLockSess(W) {
  if (W.lock) return;
  if (W.st === 3) ldApex(W);
  if (W.st === 5) ldLockSeg(W);
  W.lock = true;
}
A.startrace = (function (prev) { return function (q) {
  const W = WK && WK.ld;
  if (!W || !W.seq || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  ldLockSess(W);
  const it = ldNext(W); if (!it) return;
  W.cur = W.k;
  const ids = ldSessIds(W, it.t), gi = id => { const i = WK.grid.findIndex(e => e.d.id === id); return i < 0 ? 999 : i; };
  const keep = WK.grid; WK.grid = ids.slice().sort((a, b) => gi(a) - gi(b)).map(id => WK.entries.find(e => e.d.id === id)).filter(Boolean);
  if (it.t === 'seg3') WK.grid.sort((a, b) => (W.duo || []).indexOf(a.d.id) - (W.duo || []).indexOf(b.d.id));
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
function ldSessInit(race, t) {
  const W = WK.ld; if (W.L0 == null) W.L0 = race.laps;
  race.ld.sess = t; const n = ldSessLaps(W, t); if (n) race.laps = n;
  race.ld.timed = t === 'duel' || t === 'seg1' || t === 'seg2';
  race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } });
  if (t === 'seg3') race.ldShow = (W.duo || []).slice();
  const X = W.apex;
  if (t === 'duel') race.msg(`⚔️ The Ladder · ${LD_SN.duel} · ${race.cars.length} cars, 1 out lap + ${LD_DUEL_LAPS} timed laps; every duel is head to head on best average lap. ${X.gd.map(m => `🛡 ${ldCd(m.g)} v ${ldCd(m.c)}`).concat(X.ar.map(m => `🗡 ${ldCd(m.a)} → ${ldCd(m.t)}`)).join(' · ')}`, true);
  if (t === 'scr') race.msg(`🔀 The Ladder · ${LD_SN.scr} · the duel losers and the unengaged drivers race the Grand Prix for 100, 98, 96… (Spoilers race too). Duel winners sit this one out.`, true);
  if (t === 'seg1' || t === 'seg2') race.msg(`🏁 The Ladder · ${LD_SN[t]} · ${race.cars.map(c => c.d.code).join(', ')} · ${race.laps} laps (a third of the distance); the best average lap goes through to the 1v1.`, true);
  if (t === 'seg3') race.msg(`🏆 The Ladder · ${LD_SN.seg3} · ${race.ldShow.map(ldCd).join(' v ')} · ${race.laps} laps in 100% equalized cars. First across the line is the World Champion.`, true);
}
const _ld_onLapT = Race.prototype.onLap;
Race.prototype.onLap = function (c) {
  if (!this.ld || !this.ld.timed) return _ld_onLapT.apply(this, arguments);
  const ch = this.chequered;                       // timed sessions: every car runs all its laps
  if (ch && c.laps < this.laps) this.chequered = false;
  try { return _ld_onLapT.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
const _ld_doPitT = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.ld && this.ld.timed) {
    if (!wcEmergency(this, c)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: no pit stops in a timed Ladder session except emergencies and weather changes`, true); return; }
    c.cwPit = c.cwPit || new Set(); c.cwPit.add(c.laps + 1); c.cwPit.add(c.laps + 2);
  }
  return _ld_doPitT.apply(this, arguments);
};
const _ld_aiPitT = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (this.ld && this.ld.timed && !wcEmergency(this, c)) return null; return _ld_aiPitT.apply(this, arguments); };
// the session's average (the out lap and any pit laps don't count; fewer laps ranks lower)
const ldAvgOf = (rows, id) => { const r = rows.find(x => x.id === id); if (!r) return 1e9; return r.avg == null ? 1e8 : r.avg + ((rows[0] || r).cnt - r.cnt) * 50; };
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.ld;
  if (!R || R.sprint || !R.ld || !R.ld.sess || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const t = R.ld.sess;
  if (R.ld.timed) {
    const rows = cwRows(R); W.sres[t] = rows.map(r => ({ id: r.id, avg: r.avg, best: r.best, cnt: r.cnt, n: r.n, out: r.out }));
    if (t === 'duel') {
      const X = W.apex, D = W.duelOut = { w: {}, avg: {} };
      rows.forEach(r => D.avg[r.id] = r.avg);
      const res = (a, b) => { const w = ldAvgOf(rows, a) <= ldAvgOf(rows, b) ? a : b; D.w[a + '|' + b] = w; return w; };
      X.gd.forEach(m => { const w = res(m.g, m.c); R.msg(`⚔️ ${ldCd(m.g)} v ${ldCd(m.c)}: ${ldCd(w)} wins on average`, true); if (w === m.c) ldSay('s3', 1, { challenger: ldNm(m.c), guard: ldNm(m.g) }); });
      X.ar.forEach(m => { const w = res(m.a, m.t); R.msg(`🗡 ${ldCd(m.a)} → ${ldCd(m.t)}: ${ldCd(w)} wins on average`, true); });
    } else {
      const S = W.segs[t === 'seg1' ? 1 : 2], o = S.slice().sort((a, b) => ldAvgOf(rows, a) - ldAvgOf(rows, b));
      W.sres[t] = o.map(id => Object.assign({ id }, W.sres[t].find(x => x.id === id) || {}));
      (W.duo = W.duo || [])[t === 'seg1' ? 0 : 1] = o[0];
      ldSay(null, null, null, `🏁 ${LD_SN[t]}: ${ldNm(o[0])} has the best average and goes through to the 1v1.`);
    }
    W.k++; W.cur = null;
    if (ldNext(W)) { WK.stage = 'wbreak'; RACE = null; autosave(); render(); window.scrollTo(0, 0); return; }
    return prev.apply(this, arguments);
  }
  W.cur = null;
  const ents = id => WK.entries.find(e => e.d.id === id);
  if (t === 'scr') {        // the duel winners join the classification after the Scramble field
    let pos = R.result.length; const D = W.sres.duel || [];
    ldDuelWinners(W).forEach(id => { const e = ents(id); if (!e || R.result.some(r => r.id === id)) return; const d = D.find(x => x.id === id) || {}; R.result.push({ pos: ++pos, c: { d: e.d, t: e.t, e }, id, team: e.t.id, out: null, laps: 0, time: null, grid: pos, best: d.best ?? null, stops: 0, ldDuelW: true, ldHow: 'Duel winner' }); });
  }
  if (t === 'seg3') {       // the weekend's classification: the 1v1, then the other finalists by Ladder points, then the rest
    const segOf = id => ((W.segs || {})[1] || []).includes(id) ? 'seg1' : 'seg2';
    const L = G.ladder, duo = R.result.slice().sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || a.pos - b.pos).map(r => r.id);
    const rest = ((W.segs || {})[1] || []).concat((W.segs || {})[2] || []).filter(id => !duo.includes(id)).sort((a, b) => { const v = id => ((W.sres[segOf(id)] || []).find(x => x.id === id) || {}).avg ?? 1e9; return v(a) - v(b); });   // no points in the Finale: the other finalists by segment average
    const all = duo.concat(rest), out = [];
    all.concat(WK.entries.map(e => e.d.id).filter(id => !all.includes(id))).forEach((id, i) => {
      const e = ents(id); if (!e) return; const live = R.result.find(r => r.id === id), sr = (W.sres[segOf(id)] || []).find(x => x.id === id);
      out.push(live ? Object.assign({}, live, { pos: out.length + 1 }) : { pos: out.length + 1, c: { d: e.d, t: e.t, e }, id, team: e.t.id, out: null, laps: sr ? sr.cnt + 1 : 0, time: null, grid: out.length + 1, best: sr ? sr.best : null, stops: 0, ldHow: rest.includes(id) ? `${segOf(id) === 'seg1' ? 'Seg 1' : 'Seg 2'}${sr && sr.avg != null ? ' · avg ' + fmtTime(sr.avg) : ''}` : 'Not in the Finale' });
    });
    R.result = out;
  }
  return prev.apply(this, arguments);
}; })(finishRace);
function ldSimOne() {
  const W = WK.ld, k0 = W.k; A.startrace(true);
  if (!RACE || !RACE.ld) return W.k !== k0;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace(); return true;
}
A.ldsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all'; let g = 0;
  do { if (!ldSimOne()) break; } while (v === 'all' && WK.ld && WK.stage === 'wbreak' && g++ < 10);
  wcKeepScroll(render);
};
A.skipgp = (function (prev) { return function () {
  if (WK && WK.ld && WK.ld.seq && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.ldsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!WK || !WK.ld || !WK.ld.seq) return prev.apply(this, arguments);
  let guard = 0;      // sessions weekends stop at the hub, before the first session
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'squali' || WK.stage === 'quali') { const QS = WK[WK.stage === 'squali' ? 'SQ' : 'Q']; if (QS.stage <= 3) A.runq(true); else A.togrid(true); }
    else break;
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);
function ldSessRes(W) {
  const fmt = v => v == null || v > 1e7 ? '—' : fmtTime(v), out = [];
  if (W.duelOut && W.apex) {
    const D = W.duelOut, a = id => fmt(D.avg[id]), win = (x, y) => D.w[x + '|' + y];
    out.push(`<div class="ld-pairs">${W.apex.gd.map(m => { const w = win(m.g, m.c); return `<span class="cw-chip ${w === m.c ? 'w' : ''}">🛡 ${esc(ldCd(m.g))} ${a(m.g)} v ⚔️ ${esc(ldCd(m.c))} ${a(m.c)} → <b>${esc(ldCd(w))}</b></span>`; }).join('')}${W.apex.ar.map(m => { const w = win(m.a, m.t); return `<span class="cw-chip ${w === m.a ? 'w' : ''}">🗡 ${esc(ldCd(m.a))} ${a(m.a)} → 🎯 ${esc(ldCd(m.t))} ${a(m.t)} → <b>${esc(ldCd(w))}</b></span>`; }).join('')}</div>`);
  }
  ['seg1', 'seg2'].forEach(k => { const r = W.sres && W.sres[k]; if (r && r.length) out.push(`<div class="ld-pairs"><span class="cw-chip">${esc(LD_SN[k].replace('Grand Finale · ', ''))}:</span>${r.map((x, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''}">${i + 1}. ${esc(ldCd(x.id))} ${fmt(x.avg)}</span>`).join('')}</div>`); });
  return out.join('');
}
function ldHub() {
  const W = WK.ld, L = G.ladder, it = ldNext(W), t = WK.track;
  const items = W.seq.map((x, i) => { const st = i < W.k ? 'done' : i === W.k ? 'now' : ''; const laps = x.t === 'scr' ? 'Grand Prix distance' : x.t === 'duel' ? `1 out lap + ${LD_DUEL_LAPS} timed laps` : `${ldSessLaps(Object.assign({ L0: W.L0 || t.laps }, W), x.t)} laps`; return `<span class="${st === 'now' ? 'on' : ''} ${st}">${esc(LD_SN[x.t])}<small>${laps}${st === 'done' ? ' · done' : ''}</small></span>`; }).join('');
  const n = it ? ldSessIds(Object.assign({}, W, W.lock ? {} : { apex: W.st === 3 ? ldApex(Object.assign({}, W)) : W.apex }), it.t).length : 0;
  const step = it ? `Next: <b>${esc(LD_SN[it.t])}</b>${W.lock ? ` · ${n} cars` : ''}${!W.lock ? ' · your calls below are locked in when the first session starts' : ''}` : 'All sessions done.';
  const btn = it ? `<button data-a="ldsim" data-v="one">Sim this session</button><button data-a="ldsim" data-v="all">⏭ Sim the rest of the weekend</button><button class="pri" data-a="startrace" data-enter="1">Form up →</button>` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🪜 The Ladder — ${esc(t.short)}<span class="dk-mut">ROUND ${W.r + 1} · ${G.year} · ${W.st === 5 ? 'THE BRAIN KING GRAND FINALE' : 'STAGE 3 · APEX GUARD & ATTACK'}</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div><div class="wc-days">${items}</div>${ldPanel()}${ldSessRes(W)}</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = form up for the next session.</span><span class="sp"></span>${btn}</div></div>`;
}
viewWeekend = (function (prev) { return function () {
  if (WK && WK.ld && WK.ld.seq && (WK.stage === 'grid' || WK.stage === 'wbreak') && ldNext(WK.ld)) return ldHub();
  return prev.apply(this, arguments);
}; })(viewWeekend);
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (RACE && RACE.ld && RACE.ld.sess) { const h = `🪜 THE LADDER · ${esc(LD_SN[RACE.ld.sess].toUpperCase())} · ${RACE.cars.length} CARS`; const ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; } } } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- settlement ----------
function ldRedBracket(race) {
  const lead = Math.max(...race.cars.map(c => c.laps)), sched = race.laps0 || race.laps, R = race.rtFlag ? Math.min(1, lead / sched) : 1;
  return R < 0.25 ? { R, f: 0, void: true } : R < 0.5 ? { R, f: 0.5 } : R < 0.75 ? { R, f: 0.75 } : { R, f: 1 };
}
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try { if (wk && wk.ld && race && !race.sprint && ldOn(G0) && !wk.ld.res) { ldSettle(race, wk); ldSyncPts(G0, wk); } } catch (e) { console.error('ladder', e); }
  try { const s = G0.results[G0.results.length - 1], hw = new Map((race.result || []).filter(r => r.ldHow).map(r => [r.id, r.ldHow])); if (s && hw.size) s.rows.forEach(r => { if (hw.has(r.id)) r.ldHow = hw.get(r.id); }); } catch (e) { }
  return out;
}; })(applyRaceResult);
// finishing order helper: classified by position, then retirements by laps completed
function ldFinish(res, ids) { const m = new Map(res.map(r => [r.id, r])); return ids.slice().sort((a, b) => { const x = m.get(a), y = m.get(b); const kx = !x ? [2, 0] : x.out ? [1, -(x.laps || 0)] : [0, x.pos], ky = !y ? [2, 0] : y.out ? [1, -(y.laps || 0)] : [0, y.pos]; return kx[0] - ky[0] || kx[1] - ky[1]; }); }
function ldSettle(race, wk) {
  const W = wk.ld, L = G.ladder, res = race.result, pos = new Map(res.map(r => [r.id, r])), RB = ldRedBracket(race), f = RB.f;
  const act = ldActive(), raced = act.filter(id => pos.has(id)), N = raced.length, el = [], ex = {};
  const rows = new Map(act.map(id => [id, { id, before: L.P[id], parts: [], pos: pos.get(id) ? pos.get(id).pos : null, out: pos.get(id) ? pos.get(id).out || null : null }]));
  const add = (id, label, v) => { const r = rows.get(id); if (!r) return; v = ldR1(v * f); r.parts.push([label, v]); L.P[id] = ldR1(L.P[id] + v); };
  const move = (from, to, amt, label) => { amt = ldR1(Math.min(Math.max(0, L.P[from]), amt * f)); if (amt <= 0) return 0; L.P[from] = ldR1(L.P[from] - amt); L.P[to] = ldR1(L.P[to] + amt); rows.get(from) && rows.get(from).parts.push([label, -amt]); rows.get(to) && rows.get(to).parts.push([label, amt]); return amt; };
  if (RB.f < 1) ldSay('wx', 3, { completion_pct: Math.round(RB.R * 100), settlement_ratio: Math.round(RB.f * 100) });
  if (L.defer && !RB.void) { const d = L.defer; L.defer = null; ldEliminate(d, el); }
  act.filter(id => !pos.has(id)).forEach(id => rows.get(id).parts.push([(() => { const si = wk.entries.find(e => (e.standin || e.d.fiaStandIn) && e.t.id === (ldD(id) || {}).team); return si ? `Not entered: stand-in ${si.d.name} drove the car` : 'Did not start'; })(), 0]));
  if (!RB.void) {
    if (W.st === 1) {
      // Mass Points Scramble: P1 = 2N, −2 a place; a DNF scores 0
      raced.forEach(id => { const r = pos.get(id); if (r.out) add(id, 'DNF', 0); else add(id, `P${r.pos} (2N − 2·(k−1), N = ${N})`, Math.max(0, 2 * N - 2 * (r.pos - 1))); });
    } else if (W.st === 2) {
      const q = W.quota || ldQuota(N);
      [0, 1, 2].forEach(k => {
        const ids = raced.filter(id => (W.risk || {})[id] === k), ord = ldFinish(res, ids), cls = ord.filter(id => !pos.get(id).out), dnf = ord.filter(id => pos.get(id).out), n = ids.length;   // N for Stage 2 = the number of drivers on this risk track
        cls.forEach((id, j) => {
          let v, why = `${LD_RISK[k].n} · ${j + 1}${['st', 'nd', 'rd'][j] || 'th'} in track`;
          if (k === 0) v = Math.max(0, n - j);
          else if (k === 1) v = j >= cls.length - Math.floor(ids.length / 2) ? 0 : Math.max(0, 2 * n - 4 * j);
          else v = cls.length > 1 && j === cls.length - 1 ? -((n - 1) * 8) : 4 * n - 8 * j;
          if (k === 2 && v > 0 && j === 0) ex.jackpot = { id, v };
          add(id, why + (k === 2 && v < 0 ? ' (last classified)' : k === 1 && v === 0 ? ' (bottom half)' : ''), v);
        });
        dnf.forEach(id => { const v = k === 0 ? 1 : k === 1 ? 0 : -((n - 1) * 8); add(id, `${LD_RISK[k].n} · DNF`, v); });
      });
      raced.forEach(id => { if (L.P[id] < 0) { const r = rows.get(id); r.parts.push(['Floor: reset to 0', ldR1(-L.P[id])]); L.P[id] = 0; } });
      ex.quota = q; ex.risk = Object.assign({}, W.risk);
    } else if (W.st === 3 && W.apex) {
      const X = W.apex, won = new Set(), lost = new Set(), DO = W.duelOut || {}, beats = (a, b) => { const o = (DO.w || {})[a + '|' + b] ?? (DO.w || {})[b + '|' + a]; return o != null ? o === a : ldFinish(res, [a, b])[0] === a; };
      ex.gd = X.gd.map(m => { const cw = beats(m.c, m.g), w = cw ? m.c : m.g, l = cw ? m.g : m.c; const amt = move(l, w, 100, `Guard Defense duel ${cw ? 'upset' : 'held'} (${ldCd(m.g)} v ${ldCd(m.c)}, 5-lap average)`); won.add(w); lost.add(l); if (cw) ldSay('s3', 1, { challenger: ldNm(m.c), guard: ldNm(m.g) }); return { g: m.g, c: m.c, w, amt }; });
      ex.ar = X.ar.map(m => { const stake = ldR1(L.P[m.t] * 0.5), aw = beats(m.a, m.t), w = aw ? m.a : m.t, l = aw ? m.t : m.a; const amt = move(l, w, stake, `Attack Raid duel (${ldCd(m.a)} → ${ldCd(m.t)}, stake ${stake}, 5-lap average)`); won.add(w); lost.add(l); return { a: m.a, t: m.t, stake, w, amt }; });
      const grp = ldFinish(res, raced.filter(id => !won.has(id) && !pos.get(id).ldDuelW)); let j = 0;
      grp.forEach(id => { const r = pos.get(id); if (r.out) { add(id, 'Losers\' Scramble · DNF', 0); return; } add(id, `Losers' Scramble · ${j + 1}${['st', 'nd', 'rd'][j] || 'th'} of ${grp.length}`, Math.max(0, 100 - 2 * j)); j++; });
      ex.scr = grp; ex.avg = Object.assign({}, (W.duelOut || {}).avg || {});
    } else if (W.st === 4) {
      const Nc = race.cars.length, pp = id => { const r = pos.get(id); return !r || r.out ? Nc + 1 : r.pos; };
      const ranked = (W.pairs || []).filter(p => p.some(id => raced.includes(id))).map(p => ({ p, sum: p.length === 2 ? pp(p[0]) + pp(p[1]) : 2 * pp(p[0]), best: Math.min(...p.map(pp)) })).sort((a, b) => a.sum - b.sum || a.best - b.best);
      ranked.forEach((x, i) => { const tot = LD_PAIR[i] || 0; x.rank = i + 1; x.tot = tot; x.p.forEach(id => add(id, `Pair ${i + 1}${['st', 'nd', 'rd'][i] || 'th'} (${x.p.map(ldCd).join(' + ')}, sum ${x.sum})`, tot / 2)); });
      ex.pairs = ranked; if (ranked[0] && ranked[0].p.length === 2) ldSay('s4', 1, { driver_1: ldNm(ranked[0].p[0]), driver_2: ldNm(ranked[0].p[1]) });
    } else if (W.st === 5) { ex.fin = ldFinaleSettle(race, W, el); ex.seg = { seg1: (W.sres || {}).seg1 || [], seg2: (W.sres || {}).seg2 || [] }; }
  }
  // the end of a stage
  if (W.last && W.st < 5) { if (RB.void) L.defer = W.st; else ldEliminate(W.st, el); }
  const R = [...rows.values()].map(r => Object.assign(r, { after: L.P[r.id] }));
  W.res = { rows: R, el, ex, red: RB, rain: !!race.ldRain };
  L.hist.push({ round: W.r + 1, track: wk.track.short, st: W.st, blk: W.blk, half: W.half, rows: R.map(x => ({ id: x.id, before: x.before, after: x.after, parts: x.parts, pos: x.pos, out: x.out })), el: el.slice(), ex: JSON.parse(JSON.stringify(ex)), risk: W.risk ? Object.assign({}, W.risk) : null, apex: W.apex ? JSON.parse(JSON.stringify(W.apex)) : null, pairs: W.pairs || null, segs: W.segs || null, void: !!RB.void });
  if (ex.jackpot && ex.jackpot.v > 0) ldSay('s2', 1, { driver: ldNm(ex.jackpot.id), pts: ex.jackpot.v });
}
function ldEliminate(st, el) {
  const r = ldRankIds();
  if (st >= 1 && st <= 3) { const k = ldCutPlan(r.length, G.ladder.plan, st)[st] || 0; r.slice(r.length - k).forEach(id => { ldOut(id, st, `Eliminated at the end of Stage ${st} (gradual cut to 10 for Stage 4)`); el.push(id); }); }
  if (st === 4) { r.slice(6).forEach(id => { ldOut(id, 4, 'Missed the Grand Finale cut (top 6)'); el.push(id); }); ldSay('s4', 2, {}); }
  if (el.length) ldSay('el', 0, { stage: st, drivers: el.map(ldNm).join(', ') });
}
function ldFinaleSettle(race, W, el) {
  const L = G.ladder, S = W.segs || { 1: [], 2: [] }, SR = W.sres || {}, ord = (k, ids) => { const r = SR[k] ? SR[k].map(x => x.id) : []; return ids.slice().sort((a, b) => (r.includes(a) ? r.indexOf(a) : 99) - (r.includes(b) ? r.indexOf(b) : 99)); };
  const o1 = ord('seg1', S[1]), o2 = ord('seg2', S[2]), duel = W.duo || [o1[0], o2[0]].filter(Boolean);
  const champ = ldFinish(race.result, duel), av = id => (((SR.seg1 || []).concat(SR.seg2 || [])).find(x => x.id === id) || {}).avg ?? 1e9, rest = o1.slice(1).concat(o2.slice(1)).sort((a, b) => av(a) - av(b));
  L.fin = champ.concat(rest);
  ldActive().filter(id => !L.fin.includes(id)).forEach(id => { ldOut(id, 5, 'Did not start the Grand Finale'); el.push(id); });
  L.fin.slice(1).forEach(id => { ldOut(id, 5, id === champ[1] ? 'Runner-up in the Championship 1v1' : `Beaten on average in Segment ${S[1].includes(id) ? 1 : 2}`); el.push(id); });
  return { s1: o1, s2: o2, duel, order: champ };
}

// ---------- commentary ----------
function ldFill(t, v) { return t.replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) => v && v[k] != null ? v[k] : m); }
function ldSay(cat, i, v, raw) {
  const L = G && G.ladder; const s = raw || (LD_COMM[cat] && LD_COMM[cat][i] != null ? ldFill(LD_COMM[cat][i], v || {}) : null); if (!s || /\{[a-zA-Z_]+\}/.test(s)) return null;
  if (L) { L.comm.push({ r: WK && WK.ld ? WK.ld.r + 1 : G.round + 1, s }); if (L.comm.length > 300) L.comm.shift(); }
  return s;
}
function ldSayRace(race, cat, i, v) {
  const s = ldSay(cat, i, v); if (!s) return;
  race.msg('🪜 ' + s, true);
  if (race === RACE && typeof bcComm === 'function') { try { bcComm('pbp', s, 3); } catch (e) { } }
}

// ---------- the live board (the right-hand panel in the broadcast view) ----------
if (typeof FMT_BOARD_IDS !== 'undefined') FMT_BOARD_IDS.push('ldsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.ld && !R.sprint) return 'The Ladder'; return prev.apply(this, arguments); }; })(fmtOfRace);
// the projected change for an active driver, from the running order
function ldLive(R, c, live) {
  const W = WK.ld, L = G.ladder, id = c.d.id, act = live.act, N = act.length, p = live.ord.indexOf(c) + 1;
  if (W.st === 1) return c.out ? 0 : Math.max(0, 2 * N - 2 * (p - 1));
  if (W.st === 2) {
    const k = c.ldRisk || 0, mates = live.ord.filter(x => act.includes(x.d.id) && (x.ldRisk || 0) === k), cls = mates.filter(x => !x.out), j = cls.indexOf(c), n = mates.length;
    if (c.out) return k === 0 ? 1 : k === 1 ? 0 : -((n - 1) * 8);
    if (k === 0) return Math.max(0, n - j); if (k === 1) return j >= cls.length - Math.floor(mates.length / 2) ? 0 : Math.max(0, 2 * n - 4 * j);
    return cls.length > 1 && j === cls.length - 1 ? -((n - 1) * 8) : 4 * n - 8 * j;
  }
  if (R.ld.timed) return null;
  if (W.st === 3 && R.ld.sess === 'scr') { const grp = live.ord.filter(x => act.includes(x.d.id)), j = grp.filter(x => !x.out).indexOf(c); return c.out ? 0 : Math.max(0, 100 - 2 * j); }
  if (W.st === 3 && W.apex) {
    const X = W.apex, ahead = (a, b) => { const ca = R.cars.find(x => x.d.id === a), cb = R.cars.find(x => x.d.id === b); if (!ca || ca.out) return false; if (!cb || cb.out) return true; return live.ord.indexOf(ca) < live.ord.indexOf(cb); };
    const g = X.gd.find(m => m.g === id || m.c === id); if (g) { const o = g.g === id ? g.c : g.g; return ahead(id, o) ? Math.min(100, L.P[o]) : -Math.min(100, L.P[id]); }
    const a = X.ar.find(m => m.a === id || m.t === id); if (a) { const o = a.a === id ? a.t : a.a, st = L.P[a.t] * 0.5; return ahead(id, o) ? Math.min(st, L.P[o]) : -Math.min(st, L.P[id]); }
    return null;
  }
  if (W.st === 4) return null;
  return null;
}
function ldBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host || !RACE || !RACE.ld) return;
  let el = document.getElementById('ldsb'); if (!el) { el = document.createElement('div'); el.id = 'ldsb'; el.className = 'ar-sb ld-sb'; host.appendChild(el); }
  const R = RACE, W = WK.ld, L = G.ladder, TM = !!R.ld.timed, rk = TM ? cwRank(R) : null, avg = new Map(rk ? rk.map(x => [x.c.d.id, x.s]) : []), ord = TM ? rk.map(x => x.c) : R.order(), actS = new Set(ldActive()), live = { ord, act: ldActive().filter(id => R.cars.some(c => c.d.id === id)) };
  let sub = `Stage ${W.st}: ${ldSubLabel(L.plan[W.r])}`;
  if (W.st === 2 && W.risk) { const cnt = [0, 1, 2].map(x => Object.values(W.risk).filter(v => v === x).length); sub += ` · 🟢${cnt[0]} 🟡${cnt[1]} 🔴${cnt[2]} (quotas ${(W.quota || []).join('/')})`; }
  if (R.ld.sess) sub = `${LD_SN[R.ld.sess]}${TM ? ' · best average lap' : ''}`;
  if (W.st === 5 && !R.ld.sess) sub = `Grand Finale · Seg 1: ${(W.segs || { 1: [] })[1].map(ldCd).join(', ')} · Seg 2: ${(W.segs || { 2: [] })[2].map(ldCd).join(', ')}${R.ldShow ? ' · 1v1: ' + R.ldShow.map(ldCd).join(' v ') : ''}`;
  const role = c => {
    const id = c.d.id; if (!actS.has(id)) return L.pool.includes(id) ? '<small class="ld-sp">SPOILER</small>' : '<small class="ld-sp" title="A first-time entry after Stage 1: not on the Ladder">GUEST</small>';
    if (W.st === 2) { const k = LD_RISK[c.ldRisk || 0]; return `<small>${k.ic} ${k.n.split('-')[0]}</small>`; }
    const sc = (a, b) => { const x = avg.get(a), y = avg.get(b); const k = s => !s ? 1e9 : s.avg == null ? 1e8 : s.avg - s.cnt * 50; return k(x) <= k(y); };
    if (R.ld.sess === 'duel') { const X = W.apex, g = X.gd.find(m => m.g === id || m.c === id), a = X.ar.find(m => m.a === id || m.t === id), o = g ? (g.g === id ? g.c : g.g) : a ? (a.a === id ? a.t : a.a) : null; return `<small>${g ? (g.g === id ? '🛡 v ' : '⚔️ v ') : '🗡 v '}${o ? ldCd(o) : ''} ${o ? (sc(id, o) ? '▲' : '▼') : ''}</small>`; }
    if (R.ld.sess === 'scr') return '<small>🔀 Scramble</small>';
    if (R.ld.sess === 'seg1' || R.ld.sess === 'seg2') return `<small>${ord.filter(x => !x.out)[0] === c ? '▲ going through' : ''}</small>`;
    if (W.st === 3 && W.apex) { const X = W.apex, g = X.gd.find(m => m.g === id || m.c === id), a = X.ar.find(m => m.a === id || m.t === id); return `<small>${g ? (g.g === id ? '🛡 Guard v ' + ldCd(g.c) : '⚔️ v Guard ' + ldCd(g.g)) : a ? (a.a === id ? '🗡 Raid on ' + ldCd(a.t) : '🎯 Raided by ' + ldCd(a.a)) : '🔀 Scramble'}</small>`; }
    if (W.st === 4) { const p = (W.pairs || []).find(x => x.includes(id)); return `<small>🤝 ${p && p.length === 2 ? ldCd(p[0] === id ? p[1] : p[0]) : 'solo'}</small>`; }
    if (W.st === 5) { const S = W.segs || { 1: [], 2: [] }, s = S[1].includes(id) ? 1 : S[2].includes(id) ? 2 : 0; const inDuel = R.ldShow && R.ldShow.includes(id); return `<small>${inDuel ? '🏆 1v1' : s ? 'Seg ' + s : ''}</small>`; }
    return '';
  };
  const rows = ord.map((c, i) => {
    const id = c.d.id, on = actS.has(id), v = on && !TM ? ldLive(R, c, live) : null, st = avg.get(id);
    return `<div class="wc-avr ld-r ${on ? '' : 'ld-off'}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${W.st === 5 ? ((W.segs || {})[1] || []).includes(id) ? 'Seg 1' : ((W.segs || {})[2] || []).includes(id) ? 'Seg 2' : '' : on ? ldR1(L.P[id]) : '—'}</em><small>${TM ? (st && st.avg != null ? fmtTime(st.avg) : '—') : v != null ? (v >= 0 ? '+' : '') + ldR1(v) : ''}</small><small class="st">${c.out ? 'OUT ' : ''}${role(c)}</small></div>`;
  }).join('');
  const html = `<div class="wc-avh">🪜 THE LADDER · ROUND ${W.r + 1} · ${actS.size} ON THE LADDER</div><div class="ar-rb">${esc(sub)}</div><div class="ld-colh"><span>POS</span><span>DRIVER</span><span>${W.st === 5 ? 'GROUP' : 'LADDER'}</span><span>${TM ? 'AVG' : 'LIVE Δ'}</span><span>ROLE</span></div>${rows}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (RACE && RACE.ld) { ldBoard(); fmtDock(); } } catch (e) { } return r; }; })(updateRaceUI);

// ---------- the weekend panel: the stage, your calls ----------
function ldTable(ids, cols) {
  const L = G.ladder;
  return `<table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Ladder</th>${cols.map(c => `<th class="${c.cls || ''}">${c.h}</th>`).join('')}</tr></thead><tbody>${ids.map((id, i) => { const d = ldD(id), t = G.teams[d.team] || { color: '#555', name: '' }; return `<tr class="${ldMine(id) || (G.player && d.team === G.player) ? 'me' : ''} ${L.st[id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="l hm">${esc(t.name)}</td><td class="ra"><b>${ldR1(L.P[id])}</b></td>${cols.map(c => `<td class="${c.cls || ''}">${c.f(id)}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
}
function ldPanel() {
  const W = WK.ld, L = G.ladder; if (!W || !L) return '';
  const r = ldRankIds().filter(ldEntered), N = r.length, mine = r.filter(ldMine), parts = [];
  let info = '';
  if (W.st === 1) info = `<div class="dk-mut small">Mass Points Scramble: P1 scores 2N = ${2 * N}, then 2 fewer per place; a retirement scores 0. ${ldCutNow(1)} go at the end of the stage.</div>`;
  if (W.st === 2) {
    const q = ldQuota(N), ord = (W.order || []).filter(ldEntered);
    mine.forEach(id => { const ai = ldAiRisk(id), cur = W.pref[id]; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — risk track</b> <span class="dk-mut">(pick ${ord.indexOf(id) + 1} of ${ord.length} in the draw; quotas ${q.join(' / ')}: if your track is full when your turn comes, you get the nearest one with room; AI suggestion: ${LD_RISK[ai].n})</span><div class="ar-tgts">${LD_RISK.map((k, i) => `<button class="wc-jk ${cur === i ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="risk" data-v="${i}" ${W.lock ? 'disabled' : ''}>${k.ic} ${k.n} <small>${(n => i === 0 ? `1st ${n}, −1 a place · DNF +1` : i === 1 ? `1st ${2 * n}, −4 a place · bottom half 0 · DNF 0` : `1st ${4 * n}, −8 a place · last/DNF −${(n - 1) * 8}`)(q[i])}</small></button>`).join('')}</div></div>`); });
    info = `<div class="dk-mut small">Draw order: ${ord.map((id, i) => `${i + 1}. ${esc(ldCd(id))}`).join(' · ')}. Points are ranked inside each track, and N is the number of drivers on that track (up to its quota); nobody's total drops below 0.</div>`;
  }
  if (W.st === 3) {
    const X = W.lock && W.apex ? W.apex : ldApex(W);
    mine.filter(id => X.guards.includes(id) || X.atts.includes(id)).forEach(id => {
      parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — Top 6 role</b><div class="ar-tgts"><button class="wc-jk ${X.guards.includes(id) ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="role" data-v="G">🛡 Guard (defend 100 points against a challenger)</button><button class="wc-jk ${X.atts.includes(id) ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="role" data-v="A">🗡 Attacker (raid 50% of a lower driver's points)</button></div>${X.atts.includes(id) ? `<div class="ar-tgts">${X.ar.filter(m => m.a === id).concat([]).length ? '' : ''}${r.slice(6).filter(t => !X.gd.some(m => m.c === t) && !X.ar.some(m => m.a !== id && m.t === t)).map(t => `<button class="wc-jk ${(X.ar.find(m => m.a === id) || {}).t === t ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="tgt" data-v="${t}">🎯 ${esc(ldCd(t))} <small>${ldR1(L.P[t])} pts · stake ${ldR1(L.P[t] * 0.5)}</small></button>`).join('')}</div>` : ''}</div>`);
    });
    info = `<div class="ld-pairs">${X.gd.map(m => `<span class="cw-chip">🛡 ${esc(ldCd(m.g))} v ⚔️ ${esc(ldCd(m.c))} <small>100</small></span>`).join('')}${X.ar.map(m => `<span class="cw-chip">🗡 ${esc(ldCd(m.a))} → 🎯 ${esc(ldCd(m.t))} <small>${ldR1(L.P[m.t] * 0.5)}</small></span>`).join('')}${X.unengaged.length ? `<span class="cw-chip">🔀 Scramble: ${X.unengaged.map(ldCd).map(esc).join(', ')} + the 6 losers</span>` : ''}</div>`;
  }
  if (W.st === 4) info = `<div class="ld-pairs">${(W.pairs || []).map(p => `<span class="cw-chip">🤝 ${p.map(ldCd).map(esc).join(' + ')}</span>`).join('')}</div><div class="dk-mut small">Pairs are ranked by the sum of their finishing positions (a retirement counts ${N + 1}); the top 6 pairs share 60/50/40/30/20/10. After this stage only the top 6 on the Ladder go to the Grand Finale.</div>`;
  if (W.st === 5) {
    const fin = r.slice(0, 6), S = W.segs || null;
    fin.filter(ldMine).forEach(id => { const cur = W.seg[id]; const n1 = fin.filter(x => x !== id && ldMine(x) && W.seg[x] === 1).length, n2 = fin.filter(x => x !== id && ldMine(x) && W.seg[x] === 2).length; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — Grand Finale segment</b> <span class="dk-mut">(three drivers per segment; the AI finalists fill the rest)</span><div class="ar-tgts"><button class="wc-jk ${cur === 1 ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="seg" data-v="1" ${n1 >= 3 || W.lock ? 'disabled' : ''}>Segment 1 — lead the trio at lap ⅓</button><button class="wc-jk ${cur === 2 ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="seg" data-v="2" ${n2 >= 3 || W.lock ? 'disabled' : ''}>Segment 2 — lead the trio at lap ⅔</button></div></div>`); });
    info = `<div class="dk-mut small">Finalists: ${fin.map(ldCd).map(esc).join(', ')}. The Segment 1 and Segment 2 winners race the last third 1v1 in 100% equalized cars; first across the line is champion.${S ? ` Segment 1: ${S[1].map(ldCd).join(', ')} · Segment 2: ${S[2].map(ldCd).join(', ')}.` : ''}</div>`;
  }
  return `<div class="ld-wk"><div class="ld-wkh"><b>🪜 The Ladder · Round ${W.r + 1} · ${W.st === 5 ? 'the Brain King Grand Finale' : 'Stage ' + W.st + ': ' + esc(ldSubLabel(L.plan[W.r]))}</b><span class="dk-mut">${ldActive().length} on the Ladder${W.last && W.st < 4 ? ` · last round of the stage: ${ldCutNow(W.st)} go` : W.last && W.st === 4 ? ' · last round of the stage: cut to the top 6' : ''}</span></div>${parts.length ? `<div class="ar-decs ld-decs">${parts.join('')}</div>` : ''}${info}</div>`;
}
viewWeekend = (function (prev) { return function () {
  const h = prev.apply(this, arguments);
  if (!WK || !WK.ld || !['fp', 'quali', 'grid'].includes(WK.stage) || (WK.ld.seq && WK.stage === 'grid')) return h;
  const p = ldPanel(); if (!p) return h;
  for (const k of ['<div class="dk-fpbox">', '<div class="dk-resgrid">']) { const i = h.indexOf(k); if (i >= 0) return h.slice(0, i) + p + h.slice(i); }
  return h;
}; })(viewWeekend);
// the race result page: the Ladder after this round
function ldNoPts(k) { const L = G && G.ladder; if (!ldOn() || !L || L.year !== G.year) return false; const h = L.hist.find(x => x.round === k + 1); return !!(h && h.st === 5); }
// the Grand Finale: a classification without points
function ldFinHtml(hst) {
  const ex = hst.ex || {}, f = ex.fin; if (!f) return '';
  const seg = k => ((ex.seg || {})[k] || []), segOf = id => seg('seg1').some(x => x.id === id) ? 'seg1' : 'seg2';
  const ord = f.order.concat(f.s1.concat(f.s2).filter(id => !f.order.includes(id)).sort((a, b) => { const sa = seg(segOf(a)).find(x => x.id === a) || {}, sb = seg(segOf(b)).find(x => x.id === b) || {}; return (sa.avg ?? 1e9) - (sb.avg ?? 1e9); }));
  const row = (id, i) => { const d = ldD(id), t = G.teams[d.team] || { color: '#555', name: '' }, s1 = seg(segOf(id)).find(x => x.id === id); const how = i === 0 ? '🏆 Won the Championship 1v1' : i === 1 ? 'Runner-up · lost the 1v1' : `Beaten in ${segOf(id) === 'seg1' ? 'Segment 1' : 'Segment 2'}`; return `<tr class="${G.player && d.team === G.player ? 'me' : ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="l hm">${esc(t.name)}</td><td class="l">${how}</td><td class="ra">${s1 && s1.avg != null ? fmtTime(s1.avg) : '—'}</td></tr>`; };
  return `<div class="ld-res"><h3 class="grp-h">🏆 The Brain King Grand Finale <span class="dk-mut small">no points — the 1v1 decides the title</span></h3><div class="ld-pairs">${['seg1', 'seg2'].map((k, j) => `<span class="cw-chip">Segment ${j + 1} (best average): ${seg(k).map(x => `${esc(ldCd(x.id))}${x.avg != null ? ' ' + fmtTime(x.avg) : ''}`).join(' › ')}</span>`).join('')}<span class="cw-chip w">Segment 3 (1v1): ${f.order.map(ldCd).map(esc).join(' beat ')}</span></div>
  <table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Grand Finale</th><th class="ra">Segment average</th></tr></thead><tbody>${ord.map(row).join('')}</tbody></table></div>`;
}
function ldResHtml(hst) {
  if (hst && hst.st === 5 && hst.ex && hst.ex.fin) return ldFinHtml(hst);
  const L = G.ladder; if (!hst) return '';
  const fo = hst.st === 5 && hst.ex && hst.ex.fin ? hst.ex.fin.order : [], fi = id => fo.includes(id) ? fo.indexOf(id) : 99, rows = hst.rows.slice().sort((a, b) => fi(a.id) - fi(b.id) || b.after - a.after), ex = hst.ex || {};
  let extra = '';
  const av = id => ex.avg && ex.avg[id] != null ? ` <small>${fmtTime(ex.avg[id])}</small>` : '';
  if (ex.gd || ex.ar) extra = `<div class="ld-pairs">${(ex.gd || []).map(m => `<span class="cw-chip ${m.w === m.c ? 'w' : ''}">🛡 ${esc(ldCd(m.g))}${av(m.g)} v ⚔️ ${esc(ldCd(m.c))}${av(m.c)} → <b>${esc(ldCd(m.w))}</b> +${m.amt}</span>`).join('')}${(ex.ar || []).map(m => `<span class="cw-chip ${m.w === m.a ? 'w' : ''}">🗡 ${esc(ldCd(m.a))}${av(m.a)} → 🎯 ${esc(ldCd(m.t))}${av(m.t)} → <b>${esc(ldCd(m.w))}</b> +${m.amt}</span>`).join('')}</div>`;
  if (ex.pairs) extra = `<div class="ld-pairs">${ex.pairs.map(x => `<span class="cw-chip ${x.tot ? 'w' : ''}">${x.rank}. ${x.p.map(ldCd).map(esc).join(' + ')} <small>sum ${x.sum}</small> ${x.tot ? '+' + x.tot : ''}</span>`).join('')}</div>`;
  if (ex.risk) extra = `<div class="ld-pairs">${[0, 1, 2].map(k => `<span class="cw-chip">${LD_RISK[k].ic} ${LD_RISK[k].n}: ${Object.entries(ex.risk).filter(([, v]) => v === k).map(([id]) => ldCd(id)).map(esc).join(', ')}</span>`).join('')}</div>`;
  if (ex.fin) extra = `<div class="ld-pairs">${['seg1', 'seg2'].map((k, j) => `<span class="cw-chip">Seg ${j + 1} (best average): ${((ex.seg || {})[k] || []).length ? ex.seg[k].map(x => `${esc(ldCd(x.id))}${x.avg != null ? ' ' + fmtTime(x.avg) : ''}`).join(' › ') : (j ? ex.fin.s2 : ex.fin.s1).map(ldCd).map(esc).join(' › ')}</span>`).join('')}<span class="cw-chip w">1v1: ${ex.fin.order.map(ldCd).map(esc).join(' beat ')}</span></div>`;
  return `<div class="ld-res"><h3 class="grp-h">🪜 The Ladder after Round ${hst.round} <span class="dk-mut small">${hst.st === 5 ? 'Grand Finale' : 'Stage ' + hst.st}${hst.void ? ' · red flag before 25%: round voided' : ''}</span></h3>${extra}
  <table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="ra">Before</th><th class="l">This round</th><th class="ra">Δ</th><th class="ra">Ladder</th></tr></thead><tbody>${rows.map((x, i) => { const d = ldD(x.id), t = G.teams[d.team] || { color: '#555' }, dv = ldR1(x.after - x.before); return `<tr class="${G.player && d.team === G.player ? 'me' : ''} ${L.st[x.id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="ra">${x.before}</td><td class="l small">${x.parts.map(p => `${esc(p[0])} <b>${p[1] >= 0 ? '+' : ''}${p[1]}</b>`).join(' · ')}</td><td class="ra"><b class="${dv >= 0 ? 'ld-up' : 'ld-dn'}">${dv >= 0 ? '+' : ''}${dv}</b></td><td class="ra"><b>${x.after}</b></td></tr>`; }).join('')}</tbody></table>${hst.el && hst.el.length ? `<div class="ld-elim">❌ Off the Ladder: ${hst.el.map(id => `<b>${esc(ldNm(id))}</b> <small>(${esc((L.outAt[id] || {}).how || '')})</small>`).join(', ')}</div>` : ''}</div>`;
}
deskRaceRes = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !WK || !WK.ld || !WK.ld.res || !G.ladder) return h;
  const hst = G.ladder.hist[G.ladder.hist.length - 1]; let h2 = WK.ld.st === 5 ? h : h.replace(/>Pts<\/th>/i, ' title="The change in Ladder points this round">Ladder Δ</th>');
  const add = ldResHtml(hst) + (G.ladder.fin && WK.ld.st === 5 ? `<div class="ld-champ">🏆 ${esc(ldNm(G.ladder.fin[0]))} wins The Ladder and the ${G.year} World Championship</div>` : '');
  const i = h2.lastIndexOf('<div class="dk-fpfoot">');
  return i >= 0 ? h2.slice(0, i) + `<div class="dk-fpbox ld-resbox">${add}</div>` + h2.slice(i) : h2 + add;
}; })(deskRaceRes);
function ldRaceStand(k) {
  const L = G.ladder; if (!ldOn() || !L || L.year !== G.year) return null;
  const hi = L.hist.findIndex(h => h.round === k + 1); if (hi < 0) return null;
  const snap = i => { if (i < 0) return { P: Object.assign({}, L.P0), ord: L.pool.slice() }; const h = L.hist[i]; return { P: h.Psnap || Object.fromEntries(h.rows.map(r => [r.id, r.after])), ord: h.ord || h.rows.slice().sort((a, b) => b.after - a.after).map(r => r.id) }; };
  const a = snap(hi), b = snap(hi - 1), m = o => new Map(Object.entries(o).map(([id, v]) => [id, ldR1(v)]));
  return { now: m(a.P), was: m(b.P), ordNow: a.ord.filter(id => G.drivers[id]), ordWas: b.ord.filter(id => G.drivers[id]) };
}
// ---------- the HQ tab ----------
function ldHQ() {
  const L = ldInit(); if (!L) return '<div class="card">The Ladder is not running this season.</div>';
  const ord = ldOrder(), last = L.hist[L.hist.length - 1], nx = G.round < L.plan.length ? L.plan[G.round] : null;
  const chips = L.plan.map((p, i) => `<span class="ld-chip s${p.st} ${i < G.round ? 'done' : i === G.round ? 'now' : ''}" title="${esc(ldSubLabel(p))}">R${i + 1}<small>${p.st === 5 ? 'Finale' : 'S' + p.st}${p.st === 3 ? ' ' + p.half + '/2' : ''}</small></span>`).join('');
  const tbl = ldTable(ord, [{ h: 'Status', cls: 'l', f: id => L.fin && L.fin[0] === id ? '🏆 Champion' : L.st[id] === 'in' ? '🪜 On the Ladder' : `${ldSpoilOff() ? 'Out' : 'Spoiler'} · ${esc(L.outAt[id] ? `R${L.outAt[id].round}: ${L.outAt[id].how}` : '')}${L.joined[id] ? ` <small class="dk-mut">(joined R${L.joined[id]})</small>` : ''}` }]);
  const comm = L.comm.slice(-8).reverse().map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('');
  return `<div class="card ld-hq"><h3>🪜 The Ladder — ${G.year}</h3><div class="dk-mut small">${nx ? `Next: Round ${G.round + 1}, ${nx.st === 5 ? 'the Grand Finale' : 'Stage ' + nx.st + ' · ' + esc(ldSubLabel(nx))}` : 'Season complete'} · ${ldActive().length} of ${L.pool.length} still on the Ladder · elimination plan: ${esc(ldCutTxt(L.pool.length, L.plan))} → Stage 4, then a cut to 6 for the Finale.</div><div class="ld-chips">${chips}</div><div class="ld-oo">${ldSpoilOff() ? '🚪 Spoiler pool off: eliminated drivers sit out the rest of the season.' : '🎭 Spoiler pool on: eliminated drivers keep racing as Spoilers.'} <button class="sm" data-a="ldsp">${ldSpoilOff() ? 'Turn it on' : 'Turn it off'}</button> <span class="dk-mut">(applies from the next round)</span></div>${tbl}${last ? ldResHtml(last) : ''}${comm ? `<div class="wc-comm ld-comm"><div class="wc-ch">🎙 Ladder commentary</div>${comm}</div>` : ''}</div>`;
}
const _ld_hqTabs = hqTabs;
hqTabs = function () { const t = _ld_hqTabs.apply(this, arguments); if (ldOn() && !t.includes('ladder')) { const i = t.indexOf('standings'); t.splice(i + 1, 0, 'ladder'); } return t; };
TAB_NAMES.ladder = '🪜 The Ladder';
const _ld_viewHQ = viewHQ;
viewHQ = function () { if (TAB === 'ladder' && ldOn()) return ldHQ(); return _ld_viewHQ.apply(this, arguments); };

// ---------- FIA documents ----------
function ldDocs() {
  const W = WK.ld, L = G.ladder, have = k => docState().list.some(d => d.key === k); if (!W || !L) return;
  const sc = docSched(WK).race, P = id => ldR1(L.P[id]);
  if (!have('ldpre') && W.lock) {
    const ids = ldRankIds().filter(ldEntered), N = ids.length;
    const lines = [`Round ${W.r + 1} of The Ladder: ${W.st === 5 ? 'the Brain King Grand Finale' : 'Stage ' + W.st + ' - ' + ldSubLabel(L.plan[W.r])}. ${ldActive().length} drivers remain on the Ladder; ${W.st === 5 ? 'only the finalists take part.' : W.st === 3 ? 'Spoilers race only in the Losers\' Scramble (no Ladder points).' : 'all other drivers race as Spoilers (no Ladder points).'}`];
    let rows = ids.map(id => ({ id, P: P(id), t: '' }));
    if (W.st === 1) lines.push(`Mass Points Scramble with N = ${N}: P1 scores ${2 * N}, each further classified finisher 2 fewer; a retirement scores 0.${W.last ? ` The bottom ${ldCutNow(1)} are eliminated after this round.` : ''}`);
    if (W.st === 2 && W.risk) { lines.push(`Risk Challenge: tracks chosen in a random draw order with quotas ${(W.quota || []).join(' / ')} (Low / Medium / High). N is the number of drivers on each track${(() => { const c = [0, 1, 2].map(k => Object.values(W.risk).filter(v => v === k).length); return ` (${c.join(' / ')})`; })()}. Low: 1st N, -1 a place, DNF +1. Medium: 1st 2N, -4 a place, bottom half of the track's drivers 0, DNF 0. High: 1st 4N, -8 a place, last classified and DNF -(N-1)x8. Totals cannot fall below 0.`); if (Object.keys(W.riskMoved || {}).length) lines.push('Moved because their choice was full: ' + Object.entries(W.riskMoved).map(([id, w]) => `${ldCd(id)} (wanted ${LD_RISK[w].n})`).join(', ') + '.'); rows = (W.order || []).filter(ldEntered).map((id, i) => ({ id, P: P(id), t: `Draw ${i + 1}: ${LD_RISK[W.risk[id] || 0].n} Track` })); }
    if (W.st === 3 && W.apex) { const X = W.apex; lines.push(`Apex Guard & Attack (block ${W.blk}, round ${W.half}/2). Guards: ${X.guards.map(ldCd).join(', ')}. Attackers: ${X.atts.map(ldCd).join(', ')}.`); lines.push(`Session 1 - Guard & Attack Duels: 1 out lap + ${LD_DUEL_LAPS} timed laps, every duel decided head to head on best average lap. Guard Defense (100 points to the winner): ` + X.gd.map(m => `${ldCd(m.g)} v ${ldCd(m.c)}`).join('; ') + '.'); lines.push('Attack Raids (50% of the target\'s points to the winner): ' + X.ar.map(m => `${ldCd(m.a)} on ${ldCd(m.t)} (stake ${ldR1(L.P[m.t] * 0.5)})`).join('; ') + '.'); lines.push('Session 2 - the Losers\' Scramble, a separate race over the Grand Prix distance: the duel losers and the unengaged drivers score 100, 98, 96 ... in their finishing order. Duel winners do not take part.'); }
    if (W.st === 4) { lines.push('Balanced Partner pairs: ' + (W.pairs || []).map(p => p.map(ldCd).join(' + ')).join('; ') + `. Ranked by the sum of finishing positions (retirement = ${race0N() + 1}); the top 6 pairs share 60/50/40/30/20/10.`); }
    if (W.st === 5 && W.segs) rows = rows.map(r => Object.assign(r, { t: W.segs[1].includes(r.id) ? 'Segment 1' : W.segs[2].includes(r.id) ? 'Segment 2' : '' }));
    if (W.st === 5 && W.segs) lines.push(`The Grand Finale runs as three separate sessions, each a third of the race distance. Segment 1: ${W.segs[1].map(ldCd).join(', ')}. Segment 2: ${W.segs[2].map(ldCd).join(', ')}. In each, the best average lap (the standing-start lap excluded) goes through. Segment 3: the two winners race 1v1 in 100% equalized cars; first across the line is champion.`);
    docAdd('ldpre', 'Decision - The Ladder: Race Declarations', 'Decision', sc[0], sc[1] - 45, { kind: 'ldnote', title: `The Ladder - Round ${W.r + 1} Declarations`, lines, rows, noPts: W.st === 5 });
  }
  if (W.res && !have('ldpost')) {
    const hst = L.hist[L.hist.length - 1];
    docAdd('ldpost', 'The Ladder - Classification after the Round', 'Timing Sheet', sc[0], sc[1] + 150, { kind: 'ldtab', hst: JSON.parse(JSON.stringify(hst)), order: ldOrder(), st: JSON.parse(JSON.stringify(L.st)), P: JSON.parse(JSON.stringify(L.P)), outAt: JSON.parse(JSON.stringify(L.outAt)), fin: L.fin ? L.fin.slice() : null });
  }
}
const race0N = () => (RACE && RACE.cars ? RACE.cars.length : WK.entries.length);
docsSync = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (WK && WK.ld && WK.entries) { ldDocs(); docTab(); } } catch (e) { console.error(e); } return r; }; })(docsSync);
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body; if (!B || !/^ld/.test(B.kind || '')) return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: (ldD(id) || {}).name || id, nat: '', team: '' };
  const foot = '<div class="fd-foot">Simulated in Chequered Decades — The Ladder.</div>';
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'ldnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>${B.rows && B.rows.length ? `<table class="fd-tab fd-time"><thead><tr><th>LADDER</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th>${B.noPts ? '' : '<th>PTS</th>'}<th class="l">DECLARATION</th></tr></thead><tbody>${B.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>${B.noPts ? '' : `<td><b>${r.P}</b></td>`}<td class="l">${esc(r.t)}</td></tr>`; }).join('')}</tbody></table>` : ''}`);
  const h = B.hst, bef = new Map(h.rows.map(r => [r.id, r]));
  if (h.st === 5 && h.ex && h.ex.fin) {      // the Grand Finale: a classification without points
    const f = h.ex.fin, seg = k => ((h.ex.seg || {})[k] || []), sg = id => seg('seg1').some(x => x.id === id) ? 1 : 2, av = id => { const x = seg('seg' + sg(id)).find(y => y.id === id); return x && x.avg != null ? fmtTime(x.avg) : ''; };
    const avv = id => (seg('seg' + sg(id)).find(y => y.id === id) || {}).avg ?? 1e9, ord = f.order.concat(f.s1.concat(f.s2).filter(id => !f.order.includes(id)).sort((a, b) => avv(a) - avv(b)));
    return page('The Ladder - Grand Finale Classification', `<table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEGMENT</th><th>AVERAGE</th><th class="l">RESULT</th></tr></thead><tbody>${ord.map((id, i) => { const x = E(id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td>${sg(id)}</td><td>${av(id)}</td><td class="l">${i === 0 ? 'CHAMPION - WON THE 1V1' : i === 1 ? 'RUNNER-UP - LOST THE 1V1' : 'ELIMINATED IN SEGMENT ' + sg(id)}</td></tr>`; }).join('')}</tbody></table><div class="fd-pens"><h4>FORMAT</h4><div>Three sessions, each a third of the race distance. Segments 1 and 2: the best average lap goes through. Segment 3: a 1v1 race in 100% equalized cars; first across the line is World Champion. No points are awarded in the Grand Finale.</div></div>`);
  }
  return page(`The Ladder - Classification after Round ${h.round}`, `<table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>RACE</th><th class="l">LADDER SCORING</th><th>BEFORE</th><th>AFTER</th><th class="l">STATUS</th></tr></thead><tbody>${B.order.map((id, i) => { const x = E(id), r = bef.get(id), o = B.outAt[id]; return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td>${r ? (r.out ? 'DNF' : r.pos != null ? 'P' + r.pos : '') : ''}</td><td class="l">${r ? esc(r.parts.map(p => `${p[0]} ${p[1] >= 0 ? '+' : ''}${p[1]}`).join('; ')) : ''}</td><td>${r ? r.before : ''}</td><td><b>${ldR1(B.P[id])}</b></td><td class="l">${B.fin && B.fin[0] === id ? 'CHAMPION' : B.st[id] === 'in' ? 'ON THE LADDER' : esc((ldSpoilOff() ? 'OUT - ' : 'SPOILER - ') + (o ? o.how : ''))}</td></tr>`; }).join('')}</tbody></table><div class="fd-pens"><h4>SCORING</h4><div>Stage 1 Mass Points Scramble: 2N for P1, -2 a place, DNF 0. Stage 2 Risk Challenge: ranked inside each track, N = the drivers on that track (Low N/-1/DNF +1; Medium 2N/-4, bottom half 0; High 4N/-8, last classified and DNF -(N-1)x8), floor 0. Stage 3 Apex Guard &amp; Attack: Guard Defense 100-point duels, Attack Raids for 50% of the target's points, the Losers' Scramble 100/98/96... Stage 4 Balanced Partner: pairs by the sum of positions, 60/50/40/30/20/10 split equally. The bottom quarter are eliminated after Stages 1-3; the top 6 go to the Grand Finale. ${h.el && h.el.length ? 'Eliminated this round: ' + h.el.map(ldNm).join(', ') + '.' : ''}</div></div>`);
}; })(docPaper);
