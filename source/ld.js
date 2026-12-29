// ===================== The Ladder (a season-long championship format, switched on in the Season Planner) =====================
// Exact ruleset v2.0 ("F1 The Brain S8 Exact Ladder Championship"): replaces the normal championship with a 5-stage
// competition. Stage 1 Mass Points Scramble · Stage 2 Risk Challenge (quota tracks) · Stage 3 Apex Guard & Attack (paired
// 2-round blocks: Guard Defense duels, Attack Raids, the Losers' Scramble) · Stage 4 Points Hunter (two sessions; the top half take 20% from the bottom half; cut to the
// top 6) · Final Stage the Brain King Grand Finale (one Grand Prix in three segments). Stages 1-3 cut the field gradually (even numbers) to 10 at the end of
// Stages 1–3. Eliminated drivers keep racing as Spoilers unless the Spoiler pool is switched off.
const LD_RISK = [{ k: 'low', n: 'Low-Risk', ic: '🟢' }, { k: 'med', n: 'Medium-Risk', ic: '🟡' }, { k: 'high', n: 'High-Risk', ic: '🔴' }];
const LD_STN = { 1: 'Mass Points Scramble', 2: 'Risk Challenge', 3: 'Apex Guard & Attack', 4: 'Points Hunter', 5: 'Brain King Grand Finale' };
const LD_COMM = {
  s1: ['[STAGE 1: MASS SCRAMBLE] All {N} cars launch into the season opener! P1 carries a massive {max_pts} Ladder Points, dropping by 2 points per position!', '[STAGE 1: DNF ZERO] Disaster for {driver}—retiring in the Mass Scramble means walking away with 0 points!'],
  s2: ['[STAGE 2: RISK CHALLENGE] The one-shot Risk Challenge is live! Track quotas are locked at {quota} cars per tier—once full, latecomers are forced into whatever remains!', '[HIGH-RISK JACKPOT] Sensational drive! {driver} conquers the High-Risk Track to claim {pts} Ladder Points!', '[HIGH-RISK CATASTROPHE] Nightmare on the High-Risk Track! {driver} retires and takes a devastating {penalty} point hit—dropping straight to the 0-point floor!'],
  s3: ['[STAGE 3: APEX GUARD & ATTACK — ROUND {round_num}/2] The Top 6 split into 3 Guards and 3 Attackers! Guard {guard} accepts a 1v1 challenge from {challenger}!', '[GUARD DEFENSE UPSET] Giant-killing drive! {challenger} outpaces Guard {guard} and strips 50 Ladder Points straight from their total!', '[ATTACK RAID] Attacker {attacker} targets {target} for 50% of their cumulative Ladder Points—winner takes half the target\'s entire season bank!', '[LOSERS SCRAMBLE] The duel losers and unengaged drivers battle in the 100-point Mass Scramble for survival!'],
  s4: ['[STAGE 4: POINTS HUNTER] Every driver on the Ladder is on track at once! Finish in the top half and you hunt 20% of a rival\'s points; finish in the bottom half and you are the prey!', '[POINTS HUNTER] {driver_1} finishes {pos} and hunts down {driver_2}, taking 20% of their points (+{pts})!', '[FINALE CUT] Stage 4 is complete! The Top 6 drivers on the Ladder advance to the Brain King Grand Finale!'],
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
isCW = notWhen(ldOn, isCW);
isAR = notWhen(ldOn, isAR);
isCC = notWhen(ldOn, isCC);
isWC = notWhen(ldOn, isWC);
isH2GP = notWhen(ldOn, isH2GP);
isSprintRound = notWhen(ldOn, isSprintRound);

// ---------- custom regulation: one-off entries (stand-ins, privateer cameos) banned ----------
if (!CR_DEF.some(d => d.k === 'oneoff')) CR_DEF.push({ sec: 'A', k: 'oneoff', name: 'One-off entries & stand-ins', desc: 'Whether the real-life one-off entries, privateer cameos and stand-in drivers of each round take part.', opts: [
  ['allow', 'Allowed — as in history', 'Each round brings the real one-off entries and stand-ins of that Grand Prix.'],
  ['ban', 'Banned — the season line-up only', 'No one-off entries or stand-ins: the drivers who start the season race every round to the end.']] });
// with one-off entries banned, the line-up of the season's first Grand Prix races every round to the end (only the
// player's own team keeps its choices); no stand-ins: an injured or suspended driver's car misses the round
weekendEntries = (function (prev) { return function (G0) {
  const L = prev.apply(this, arguments);
  if (!G0 || !G0.timeline || crOf(G0).oneoff !== 'ban') return L;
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
hxChain('raceInit', race => { if (crOf(G).oneoff !== 'ban') return; const ids = new Set(race.cars.map(c => c.d.id)); race.cars.forEach(c => { if (c.share) c.share = c.share.filter(id => ids.has(id)); }); });
// the Spoiler pool can be switched off: an eliminated driver is then out for the rest of the season (their car sits out)
const ldSpoilOff = (G0 = G) => !!(G0 && G0.cr && G0.cr.ldSpoil === 'off');
weekendEntries = (function (prev) { return function (G0) {
  const L = prev.apply(this, arguments);
  if (!ldOn(G0) || !ldSpoilOff(G0) || !G0.ladder || G0.ladder.year !== G0.year) return L;
  const M = G0.ladder, on = L.filter(e => M.st[e.d.id] !== 'out'), need = (M.plan[G0.round] || {}).st === 5 ? 6 - on.length : 0;   // the Finale: the substitutes of the finalists who can't race come back
  if (need <= 0) return on; const sub = ldOrder().filter(id => M.st[id] === 'out' && L.some(e => e.d.id === id)).slice(0, need);
  return L.filter(e => on.includes(e) || sub.includes(e.d.id));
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
// for the graphs and the archive: every driver's total after each round
const ldTotals = G0 => { const H = ((G0.ladder || {}).hist || []).filter(h => h.Psnap); return H.length === (G0.results || []).length && H.length ? { pts: 1, d: Object.fromEntries(G0.ladder.pool.map(id => [id, H.map(h => ldR1(h.Psnap[id] || 0))])) } : null; };
// keep every driver's championship points equal to their Ladder points; the race's points become the Ladder change
function ldSyncPts(G0, wk) {
  const L = G0.ladder, s = G0.results[G0.results.length - 1], hst = L.hist[L.hist.length - 1];
  const dl = new Map(hst ? hst.rows.map(r => [r.id, ldR1(r.after - r.before)]) : []);
  if (s) s.rows.forEach(r => { const D = G0.drivers[r.id]; if (!D) return; const v = dl.get(r.id) || 0; r.pts = v; if (D.res && D.res.length) D.res[D.res.length - 1] = v; r.ldOn = L.st[r.id] === 'in' || dl.has(r.id); });
  Object.values(G0.drivers).forEach(D => { if (L.P[D.id] != null) D.pts = ldR1(L.P[D.id]); else if (s && s.rows.some(r => r.id === D.id)) D.pts = 0; });
  if (hst) { hst.Psnap = Object.assign({}, L.P); hst.ord = ldOrder(); }
}
// ---------- drivers who come and go in the real season ----------
// does he race again this season? The player's team keeps its own drivers, the others follow history
function ldBack(id) {
  const d = ldD(id), was = i => HIST.drivers[i][0] === id; if (!d || d.retired || (G.simDead || []).includes(id)) return false; if (d.team && d.team === G.player) return true;
  for (let i = G.round + 1; i < G.cal.length; i++) { const r = crOf(G).oneoff === 'ban' ? null : hxRound(G, i); if (r && (r.a || []).some(a => was(a[0])) || d.team && !(r && (r.x || []).some(was))) return true; }
  return false;
}
const ldLastTeam = id => { for (let i = G.results.length - 1; i >= 0; i--) { const r = G.results[i].rows.find(x => x.id === id); if (r) return r.team; } return (ldD(id) || {}).team; };
// a Ladder driver who does not come back this season: a new driver in his team takes over the place with half the points (not a stand-in for
// an ill, injured or banned driver)
function ldTake() {
  const L = G.ladder, st = (L.plan[G.round] || {}).st; if (!WK || !st) return;
  ldRankIds().filter(id => !ldEntered(id) && !ldBack(id)).forEach(id => {
    const tid = ldLastTeam(id), e = WK.entries.filter(x => x.t.id === tid && !L.pool.includes(x.d.id) && !x.simFor && !x.d.fiaStandIn).sort((a, b) => ldBack(b.d.id) - ldBack(a.d.id))[0]; if (!e) return;
    const to = e.d.id, p = ldR1(L.P[id] / 2); ldSeed(to); L.P[to] = e.d.pts = p; L.joined[to] = G.round + 1; (L.took = L.took || {})[to] = id; ldOut(id, st, `Left the team: ${ldNm(to)} took over the place`);
    news(G, `🪜 ${ldNm(to)} takes over the place of ${ldNm(id)} on The Ladder with half of the points (${p}).`); ldSay(null, null, null, `${ldNm(to)} takes over the place of ${ldNm(id)} with half of the points: ${p}.`);
  });
}
// the Finale has six cars: for a finalist who cannot race, the best driver of the last cut who can steps in
function ldSix() {
  const L = G.ladder; let n = ldActive().filter(ldEntered).length;
  ldOrder().filter(id => L.st[id] === 'out' && ldEntered(id)).forEach(id => { if (n >= 6) return; n++; L.st[id] = 'in'; delete L.outAt[id]; (L.sub = L.sub || {})[id] = 1; news(G, `🪜 ${ldNm(id)} steps into the Grand Finale for a finalist who can't race.`); ldSay(null, null, null, `${ldNm(id)} steps into the Grand Finale for a finalist who can't race.`); });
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
  const outs = L.pool.filter(id => L.st[id] === 'out' && !fin.includes(id)).sort((a, b) => (L.outAt[b].round - L.outAt[a].round) || (L.outAt[b].st - L.outAt[a].st) || (L.P[b] - L.P[a]) || (L.outAt[a].k - L.outAt[b].k));   // a later cut ranks higher; in the same cut the higher total does
  return fin.concat(act, outs);
}
fmtSeasonOrder(G0 => ldOn(G0) && G0.ladder && G0.ladder.year === G0.year, () => ldOrder());
// the HQ home page: the Ladder's own standings in place of the title fight and the championship tables
function ldHqCard(n) {
  const L = G.ladder; if (!L || L.year !== G.year) return ''; const ord = ldOrder().filter(ldD), inn = id => L.st[id] === 'in' || (L.fin && L.fin.includes(id));
  return pgBox('The Ladder', pgTable([['#', 11, 'n'], ['Driver', 60], ['Ladder', 29, 'ra']], ord.slice(0, Math.max(n, 10)).map((id, i) => { const d = ldD(id); return { col: teamCol(d.team), prof: id, me: pgMe(d), cls: inn(id) ? '' : 'gone', c: [i + 1, pgNm(d.name), L.st[id] === 'in' ? ldR1(L.P[id] || 0) : L.fin && L.fin[0] === id ? 'Champion' : L.fin && L.fin.includes(id) ? 'Finalist' : 'Out'] }; })), `${ldActive().length} drivers left`);
}
// a driver's strength on paper (driver + car): AI choices and tie-breaks
function ldProjS(id) { const d = ldD(id); if (!d) return 0; const t = G.teams[d.team] || (WK && (WK.entries.find(e => e.d.id === id) || {}).t) || {}; return (d.pace || 75) * 0.6 + ldCarAvg(t) * 0.4; }
// ---------- the season planner: a whole-season toggle ----------
PLAN_FMT.push({ k: 'ld', ic: 'ladder', name: 'The Ladder', text: 'A 5-stage competition in place of the championship.', a: 'ldtog', when: () => G.timeline, init: () => { if (SPRP.ld == null) SPRP.ld = !!(G.cr && (G.cr.ladder === G.year || G.cr.ladder === G.year - 1)); },
  lock: 'While The Ladder is on there are no other weekend formats and no qualifying: every grid follows the Ladder standings. The Lottery Draw pauses for the season.',
  more: () => { const P = ldPlan(G.cal.length), n = Object.values(G.drivers).filter(d => d.team && !d.retired && d.crOut !== G.year).length, ban = (G.cr || {}).oneoff === 'ban', off = ldSpoilOff();
    return `<p>Every round is a standard Grand Prix. Stage 1 is the Mass Points Scramble, stage 2 the Risk Challenge, stage 3 Apex Guard and Attack, stage 4 the Points Hunter, and the last round is the Brain King Grand Finale. The first three stages cut the field step by step to 10 drivers, the best Spoiler comes back as a wildcard, and stage 4 cuts it to 6. With ${n} drivers: ${esc(ldCutTxt(n, P))}, then stage 4, then the top 6.</p>
    <div class="ld-chips">${P.map((p, i) => `<span class="ld-chip s${p.st}" title="Round ${i + 1}: ${esc(ldSubLabel(p))}">${i + 1}<small>${p.st === 5 ? 'Finale' : 'S' + p.st}${p.st === 3 ? ' ' + p.half + '/2' : ''}</small></span>`).join('')}</div>
    ${pgAct('One-off entries and stand-ins', ban ? 'Banned: the same drivers race every round' : 'Allowed: new names can appear from round to round', pgBt(ban ? 'Allow them' : 'Ban them', 'ldoo'))}${pgAct('Knocked-out drivers', off ? 'Out for the rest of the season' : 'They keep racing as Spoilers: no Ladder points, but the best one gets a wildcard for stage 4 and the fastest of each round earns constructors’ points', pgBt(off ? 'Let them race' : 'Send them home', 'ldsp'))}`; } });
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
    const L = ldInit(), p = L.plan[G.round]; WK.crLim = 0; WK.done107 = true;   // no qualifying: everybody starts, also with more cars than the grid limit
    ldTake(); if (p && p.st === 5) ldSix(); if (p && p.st === 1) ldJoin();
    if ((G.cr || {}).oneoff === 'ban' && !L.hist.length && !L.lineFix) { L.lineFix = 1; const ent = new Set(WK.entries.map(e => e.d.id)); L.pool.filter(id => !ent.has(id)).forEach(id => { L.pool = L.pool.filter(x => x !== id); delete L.st[id]; delete L.P[id]; delete L.P0[id]; if (ldD(id)) ldD(id).pts = 0; }); L.joined = {}; }
    if (p) {
      WK.ld = { r: G.round, st: p.st, blk: p.blk || 0, half: p.half || 0, last: p.last, pref: {}, role: {}, tgt: {}, seg: {}, lock: false, res: null };
      if (p.st === 2) { WK.ld.order = ldRankIds().filter(ldEntered).reverse(); }
      WK.ld.seq = ldSeqFor(p.st); WK.ld.k = 0; WK.ld.sres = {};
    }
  }
  return r;
}; })(startWeekend);
const ldMine = id => { const e = WK && WK.entries.find(x => x.d.id === id); return !!(e && isMine(e)); };
const ldEntered = id => !!(WK && WK.entries.some(e => e.d.id === id));
function ldOut(id, st, how) { const L = G.ladder; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { k: (L.hist.length + 1) * 100 + Object.keys(L.outAt).length, st, round: G.round + 1, how }; }
// ---------- Stage 2: the risk tracks (quota; last place on the Ladder picks first, the leader last) ----------
function ldQuota(n) { const b = Math.floor(n / 3), r = n % 3; return [b + (r > 0 ? 1 : 0), b + (r > 1 ? 1 : 0), b]; }
function ldAiRisk(id) {
  const W = WK && WK.ld; if (W && W.aiR && W.aiR[id] != null) return W.aiR[id];
  const d = ldD(id), t = G.teams[d.team] || {}, r = ldRankIds(), i = r.indexOf(id), n = r.length, cut = ldCutNow(2) || 2;
  let s = 0.4 * d.pace + 0.3 * (t.rel || 80) + 0.3 * d.craft + (Math.random() * 20 - 10);
  if (i >= n - cut - 2) s += 18;                                  // in or near the elimination zone: gamble
  if (i >= 0 && i < 3 && r[3] && G.ladder.P[id] - G.ladder.P[r[3]] > 25) s -= 15;   // protect a lead
  s -= clamp((LD_LOSS * G.ladder.P[id] - 16) / 2, 0, 25);         // the more points in the bank, the more the High-Risk Track can cost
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
  const ar = [], worth = (a, t) => { const p = pr(a, t), h = G.ladder.P[t] * 0.5; return p * Math.max(LD_WIN, h) - (1 - p) * Math.min(h, G.ladder.P[a]); };
  atts.forEach(a => {
    if (!free.length) return;
    let t = ldMine(a) && W.tgt[a] && free.includes(W.tgt[a]) ? W.tgt[a] : free.slice().sort((x, y) => worth(a, y) - worth(a, x))[0];
    free.splice(free.indexOf(t), 1); ar.push({ a, t });
  });
  W.apex = { guards, atts, gd, ar, unengaged: free, idle: atts.filter(a => !ar.some(x => x.a === a)) };
  return W.apex;
}
// ---------- Stage 4: Points Hunter ----------
// the Ladder drivers in session order: the top half are hunters, the bottom half prey. The k-th hunter takes 20% of the
// points of the prey with the k-th highest total. With an odd number, the driver in the middle neither gains nor loses.
const LD_HUNT = 0.2;
function ldHunt(order, P) {
  const n = order.length, h = Math.floor(n / 2), hunters = order.slice(0, h), prey = order.slice(n - h).sort((a, b) => (P[b] || 0) - (P[a] || 0) || order.indexOf(a) - order.indexOf(b));
  return { pairs: hunters.map((w, i) => ({ w, l: prey[i], amt: ldR1((P[prey[i]] || 0) * LD_HUNT) })), mid: n % 2 ? order[h] : null };
}
// ---------- the Grand Finale: Segment 1 or 2 (three each) ----------
function ldLockSeg(W) {
  if (W.segs) return W.segs; ldSix();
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
  try { if (this.ld && c.ldIn && this === RACE) { if (this.ld.st === 1) ldSayRace(this, 's1', 1, { driver: c.d.name }); if (this.ld.st === 2 && c.ldRisk === 2) { const n = this.cars.filter(x => x.ldIn && x.ldRisk === 2).length, pen = -ldRiskVal(2, n, 4 * n - 8 * (n - 1), G.ladder.P[c.d.id]); if (pen > 0) ldSayRace(this, 's2', 2, { driver: c.d.name, penalty: pen }); } } } catch (e) { }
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
  const t = race.ld.sess, first = !W.seq || W.cur === 0;   // a stage's opening line plays once, in the round's first session
  if (W.st === 1 && first) ldSayRace(race, 's1', 0, { N: n, max_pts: 2 * n });
  if (W.st === 2 && first) ldSayRace(race, 's2', 0, { quota: (W.quota || ldQuota(n)).join(' / ') });
  if (t === 'gd' && W.apex) { const g = W.apex.gd[0]; if (g) ldSayRace(race, 's3', 0, { round_num: W.half, guard: ldNm(g.g), challenger: ldNm(g.c) }); }
  if (t === 'ar' && W.apex) { const a = W.apex.ar[0]; if (a) ldSayRace(race, 's3', 2, { attacker: ldNm(a.a), target: ldNm(a.t) }); }
  if (t === 'scr') ldSayRace(race, 's3', 3, {});
  if (W.st === 4 && first) ldSayRace(race, 's4', 0, {});
  if (t === 'seg1') ldSayRace(race, 's5', 0, {});
  if (t === 'seg2') ldSayRace(race, 's5', 1, {});
  if (t === 'seg3' && race.ldShow && race.ldShow.length === 2) ldSayRace(race, 's5', 2, { finalist_1: ldNm(race.ldShow[0]), finalist_2: ldNm(race.ldShow[1]) });
}

// ---------- sessions: every Ladder round runs as timed sessions, classified on best average lap ----------
// Stage 1: two half-distance sessions (each scored) · Stage 2: one session per risk track (a third of the distance each)
// Stage 3: Guard Defense duels, Attack Raid duels, the Losers' Scramble (a third each) · Stage 4: one full-distance session
// Grand Finale: Segment 1, Segment 2, the 1v1 (a third each). The standing-start lap and pit in/out laps don't count.
const LD_SN = { s1a: 'Mass Scramble · Session 1', s1b: 'Mass Scramble · Session 2', rlow: 'Risk Challenge · Low-Risk Track', rmed: 'Risk Challenge · Medium-Risk Track', rhigh: 'Risk Challenge · High-Risk Track', gd: 'Guard Defense Duels', ar: 'Attack Raid Duels', scr: "Losers' Scramble", pair: 'Balanced Partner Challenge', ph1: 'Points Hunter · Session 1', ph2: 'Points Hunter · Session 2', seg1: 'Grand Finale · Segment 1', seg2: 'Grand Finale · Segment 2', seg3: 'Grand Finale · Segment 3 (1v1)' };
const LD_SHORT = { s1a: 'Session 1', s1b: 'Session 2', rlow: '🟢 Low', rmed: '🟡 Medium', rhigh: '🔴 High', gd: 'Guard duels', ar: 'Raid duels', scr: 'Scramble', pair: 'Partner race', ph1: 'Hunt 1', ph2: 'Hunt 2', seg1: 'Segment 1', seg2: 'Segment 2', seg3: '1v1' };
const LD_WIN = 90;                  // the winner of a duel gets at least this much: the game adds what the loser's points leave open
const LD_GUARD = 50;                // Guard Defense stake (reduced from 100 to keep the gaps close)
const LD_RT = ['rlow', 'rmed', 'rhigh'];
function ldSeqFor(st) { return ({ 1: ['s1a', 's1b'], 2: LD_RT, 3: ['gd', 'ar', 'scr'], 4: ['ph1', 'ph2'], 5: ['seg1', 'seg2', 'seg3'] })[st].map(t => ({ t })); }
const ldThird = L0 => Math.max(3, Math.round(L0 / 3));
function ldSessLaps(W, t) {
  const L0 = W.L0 || (WK && WK.track && WK.track.laps) || 60;
  if (t === 's1a' || t === 's1b' || t === 'ph1' || t === 'ph2') return Math.max(3, Math.round(L0 / 2));
  if (t === 'pair') return L0;
  if (t === 'seg3') return Math.max(3, L0 - 2 * ldThird(L0));
  return ldThird(L0);
}
function ldDuelWinners(W) { const D = W.duelOut; return D ? Object.values(D.w) : []; }
function ldSessIds(W, t) {
  const ent = WK.entries.map(e => e.d.id), X = W.apex;
  if (t === 's1a' || t === 's1b' || t === 'pair' || t === 'ph1' || t === 'ph2') return ent;
  if (LD_RT.includes(t)) { const k = LD_RT.indexOf(t); return ent.filter(id => W.risk && W.risk[id] === k); }
  if (t === 'gd') return X ? X.gd.flatMap(m => [m.g, m.c]) : [];
  if (t === 'ar') return X ? X.ar.flatMap(m => [m.a, m.t]) : [];
  if (t === 'scr') { const w = new Set(ldDuelWinners(W)); return ent.filter(id => !w.has(id)); }
  if (t === 'seg1') return (W.segs || {})[1] || [];
  if (t === 'seg2') return (W.segs || {})[2] || [];
  if (t === 'seg3') return W.duo || [];
  return [];
}
function ldNext(W) {
  let g = 0;
  while (W.seq && W.k < W.seq.length && g++ < 12) {
    const t = W.seq[W.k].t;
    if (W.lock && !ldSessIds(W, t).length) { W.sres[t] = []; W.k++; continue; }
    return W.seq[W.k];
  }
  return null;
}
function ldLockSess(W) {
  if (W.lock) return;
  if (W.st === 2) ldLockRisk();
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
  race.ld.sess = t; race.laps = ldSessLaps(W, t); race.ld.timed = true;
  fmtNoDns(race);
  if (t === 'seg3') race.ldShow = (W.duo || []).slice();
  const X = W.apex, n = race.cars.length, base = `${race.laps} laps · positions on best average lap (the standing-start lap and pit laps don't count)`;
  const txt = {
    s1a: `🪜 The Ladder · ${LD_SN.s1a} · ${n} cars · ${base}. Each session scores 2N for P1, 2 fewer a place.`,
    s1b: `🪜 The Ladder · ${LD_SN.s1b} · ${n} cars · ${base}. A second full set of points is on offer.`,
    gd: () => `🛡 The Ladder · ${LD_SN.gd} · ${base}. ${X.gd.map(m => `${ldCd(m.g)} v ${ldCd(m.c)}`).join(' · ')} — the loser pays ${LD_GUARD}, the winner gets at least ${LD_WIN}.`,
    ar: () => `🗡 The Ladder · ${LD_SN.ar} · ${base}. ${X.ar.map(m => `${ldCd(m.a)} → ${ldCd(m.t)} (stake ${ldR1(G.ladder.P[m.t] * 0.5)})`).join(' · ')}. The winner gets at least ${LD_WIN}.`,
    scr: `🔀 The Ladder · ${LD_SN.scr} · ${n} cars · ${base}. 100, 98, 96… for the Ladder drivers; Spoilers race too. Duel winners sit this one out.`,
    ph1: () => `🎯 The Ladder · ${LD_SN.ph1} · ${base}. The top half of the Ladder drivers each take 20% of a bottom-half driver's points: 1st from the highest total, 2nd from the next…`,
    ph2: () => `🎯 The Ladder · ${LD_SN.ph2} · ${base}. A second hunt, on the totals after Session 1.`,
    pair: () => `🤝 The Ladder · ${LD_SN.pair} · ${base}. Pairs: ${(W.pairs || []).map(p => p.map(ldCd).join('+')).join(' · ')}.`,
    seg1: `🏁 The Ladder · ${LD_SN.seg1} · ${race.cars.map(c => c.d.code).join(', ')} · ${base}. The best average goes through to the 1v1.`,
    seg2: `🏁 The Ladder · ${LD_SN.seg2} · ${race.cars.map(c => c.d.code).join(', ')} · ${base}. The best average goes through to the 1v1.`,
    seg3: () => `🏆 The Ladder · ${LD_SN.seg3} · ${race.ldShow.map(ldCd).join(' v ')} · ${base}, in 100% equalized cars. The better average is World Champion.`
  };
  if (LD_RT.includes(t)) { const k = LD_RT.indexOf(t); race.msg(`${LD_RISK[k].ic} The Ladder · ${LD_SN[t]} · ${n} cars · ${base}. ${ldRiskTxt(k, n)}`, true); }
  else { const m = txt[t]; race.msg(typeof m === 'function' ? m() : m, true); }
}
// the points on offer on a risk track of n drivers, by finishing place
function ldRiskPts(k, n) {
  const out = [];
  for (let j = 0; j < n; j++) out.push(k === 0 ? Math.max(0, n - j) : k === 1 ? (j >= n - Math.floor(n / 2) ? 0 : Math.max(0, 2 * n - 4 * j)) : (4 * n - 8 * j));
  return { pos: out, dnf: k === 0 ? 1 : k === 1 ? 0 : 4 * n - 8 * (n - 1) };   // High: a DNF scores what last place scores
}
// what a place on the High-Risk Track costs a driver with p points: last place and a retirement 20% of the points, the other minus places
// their share of that; never less than the table says
const LD_LOSS = 0.2, ldLossPct = (v, n) => Math.round(LD_LOSS * 100 * v / (4 * n - 8 * (n - 1)));
const ldRiskVal = (k, n, v, p) => k === 2 && v < 0 ? ldR1(Math.min(v, -LD_LOSS * (p || 0) * v / (4 * n - 8 * (n - 1)))) : v;
const ldRiskTxt = (k, n) => { const p = ldRiskPts(k, n); const t = v => `${v > 0 ? '+' : ''}${v}${v < 0 ? ` or ${ldLossPct(v, n)}%` : ''}`; return `At stake: ${p.pos.map((v, j) => `P${j + 1} ${t(v)}`).join(', ')}; DNF ${t(p.dnf)}.${p.dnf < 0 ? ' The larger loss counts; the % is of the driver\'s own points.' : ''}`; };
function ldRiskTable(W, hi) {
  const cnt = k => W.risk ? Object.values(W.risk).filter(v => v === k).length : ((W.quota || ldQuota(ldActive().filter(ldEntered).length))[k] || 0);
  const nMax = Math.max(...[0, 1, 2].map(cnt), 1), tx = (v, n) => `${v > 0 ? '+' : ''}${v}${v < 0 ? `<br><small>or ${ldLossPct(v, n)}%</small>` : ''}`;
  const head = `<tr><th class="l">Track</th>${Array.from({ length: nMax }, (_, j) => `<th>P${j + 1}</th>`).join('')}<th>DNF</th></tr>`;
  const rows = [0, 1, 2].map(k => { const n = cnt(k), p = ldRiskPts(k, n), drv = W.risk ? Object.entries(W.risk).filter(([, v]) => v === k).map(([id]) => ldCd(id)).join(', ') : ''; return `<tr class="${hi === k ? 'ld-next' : ''}" style="--tc:#1C2330;--ti:#E4E7EC"><td class="l">${LD_RISK[k].ic} <b>${LD_RISK[k].n}</b> <small class="dk-mut">N = ${n}${drv ? ' · ' + esc(drv) : ''}</small></td>${Array.from({ length: nMax }, (_, j) => j < n ? `<td class="${p.pos[j] < 0 ? 'ld-dn' : p.pos[j] > 0 ? 'ld-up' : ''}">${tx(p.pos[j], n)}</td>` : '<td class="dim">·</td>').join('')}<td class="${p.dnf < 0 ? 'ld-dn' : ''}">${tx(p.dnf, n)}</td></tr>`; }).join('');
  return `<div class="ld-res"><h3 class="grp-h">🎲 Points at stake on each risk track <span class="dk-mut small">N = the drivers on that track · of two losses the larger one counts, the % is of the driver’s own points</span></h3><table class="dkfp ld-tab ld-risktab"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}
fmtAllLaps(r => r.ld && r.ld.timed);
const _ld_doPitT = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.ld && this.ld.timed) { c.cwPit = c.cwPit || new Set(); c.cwPit.add(c.laps + 1); c.cwPit.add(c.laps + 2); }   // pit laps don't count towards the average
  return _ld_doPitT.apply(this, arguments);
};
// a session's ranked rows → classified ids, retirements
const ldCls = rows => (rows || []).filter(r => !r.out);
const ldSessPos = (rows, id) => { const c = ldCls(rows), i = c.findIndex(r => r.id === id); return i < 0 ? null : i + 1; };
const ldAvgKey = (rows, id) => { const r = (rows || []).find(x => x.id === id); if (!r) return 1e9; const full = Math.max(...rows.map(x => x.done || 0)); return r.out ? 1e8 + (1000 - (r.done || 0)) : (r.avg == null ? 1e7 : r.avg) + (full - (r.done || 0)) * 1e4; };
// a live or finished session, ranked: retirements last, then laps completed, then the average lap
function ldRankR(R) { const S = R.cars.map(c => ({ c, s: cwStat(R, c) })); const k = x => (x.c.out ? 1e8 : 0) - x.s.done * 1e4 + (x.s.avg != null ? x.s.avg : 9999); return S.sort((a, b) => k(a) - k(b)); }
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.ld;
  if (!R || R.sprint || !R.ld || !R.ld.sess || !W || W.cur == null) return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const t = R.ld.sess, rows = R.cars.map(c => { const s = cwStat(R, c); return { id: c.d.id, avg: s.avg, best: s.best, cnt: s.cnt, done: s.done, n: s.n, out: c.out || null, valid: s.valid, tl: s.laps.map(x => ldR1(x.t * 100) / 100 * (x.pit ? -1 : 1)), tf: s.laps.map(x => x.pit ? 'p' : x.del ? 'd' : '') }; });
  (W.sesEnd = W.sesEnd || {})[t] = (R.tOff || 0) + (R.t || 0); W.sesLaps = W.sesLaps || {}; W.sesLaps[t] = R.laps;
  rows.sort((a, b) => ldAvgKey(rows, a.id) - ldAvgKey(rows, b.id));
  W.sres[t] = rows; R.cars.forEach(c => (c.prevD || []).forEach(p => (W.gave = W.gave || []).push(p.d.id)));   // who gave his car to another driver did race
  if (t === 'gd' || t === 'ar') {
    const X = W.apex, D = W.duelOut = W.duelOut || { w: {}, avg: {} }, win = (a, b) => ldAvgKey(rows, a) <= ldAvgKey(rows, b) ? a : b;
    rows.forEach(r => D.avg[r.id] = r.avg);
    if (t === 'gd') X.gd.forEach(m => { const w = D.w[m.g + '|' + m.c] = win(m.g, m.c); R.msg(`🛡 ${ldCd(m.g)} v ${ldCd(m.c)}: ${ldCd(w)} wins on average`, true); if (w === m.c) ldSay('s3', 1, { challenger: ldNm(m.c), guard: ldNm(m.g) }); });
    else X.ar.forEach(m => { const w = D.w[m.a + '|' + m.t] = win(m.a, m.t); R.msg(`🗡 ${ldCd(m.a)} → ${ldCd(m.t)}: ${ldCd(w)} wins on average`, true); });
  }
  if (t === 'seg1' || t === 'seg2') { const o = ldCls(rows).map(r => r.id).concat(rows.filter(r => r.out).map(r => r.id)); (W.duo = W.duo || [])[t === 'seg1' ? 0 : 1] = o[0]; ldSay(null, null, null, `🏁 ${LD_SN[t]}: ${ldNm(o[0])} has the best average and goes through to the 1v1.`); }
  try { ldSettleSess(R, t); } catch (e) { console.error('ladder', e); }   // this session's points go on the Ladder now
  W.k++; W.cur = null;
  if (ldNext(W)) { WK.stage = 'wbreak'; RACE = null; autosave(); render(); window.scrollTo(0, 0); return; }
  // the last session: settle the round and build the weekend's classification
  if (!W.res) { try { ldSettle(R, WK); } catch (e) { console.error('ladder', e); } }
  const ents = id => WK.entries.find(e => e.d.id === id), all = W.seq.flatMap(x => W.sres[x.t] || []);
  const laps = id => all.filter(r => r.id === id).reduce((s, r) => s + (r.cnt || 0), 0), best = id => { const b = all.filter(r => r.id === id && r.best != null).map(r => r.best); return b.length ? Math.min(...b) : null; };
  R.result = (W.res.order || []).map((id, i) => { const e = ents(id); if (!e) return null; return { pos: i + 1, c: { d: e.d, t: e.t, e }, id, team: e.t.id, out: null, laps: laps(id), time: null, grid: i + 1, best: best(id), stops: 0, ldHow: W.res.how[id] || '' }; }).filter(Boolean).map((r, i) => Object.assign(r, { pos: i + 1 }));
  return prev.apply(this, arguments);
}; })(finishRace);
function ldSimOne() {
  const W = WK.ld, k0 = W.k; A.startrace(true);
  if (!RACE || !RACE.ld) return W.k !== k0;
  raceToFlag(); return true;
}
A.ldsim = el => {
  const v = el && el.dataset ? el.dataset.v : 'all'; let g = 0;
  do { if (!ldSimOne()) break; } while (v === 'all' && WK.ld && WK.stage === 'wbreak' && g++ < 12);
  wcKeepScroll(render);
};
A.skipgp = (function (prev) { return function () {
  if (WK && WK.ld && WK.ld.seq && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A.ldsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);
A.autorace = (function (prev) { return function () {
  if (!WK || !WK.ld || !WK.ld.seq) return prev.apply(this, arguments);
  fmtSkipToSessions(() => {      // Ladder weekends stop at the session screen, before the first session
    if (WK.stage !== 'squali' && WK.stage !== 'quali') return false;
    const QS = WK[WK.stage === 'squali' ? 'SQ' : 'Q']; if (QS.stage <= 3) A.runq(true); else A.togrid(true);
  });
}; })(A.autorace);
function ldSessRes(W) {
  const fmt = v => v == null || v > 1e6 ? '—' : fmtTime(v), out = [];
  W.seq.slice(0, W.k).forEach(({ t }) => {
    const r = W.sres[t]; if (!r || !r.length) return;
    if ((t === 'gd' || t === 'ar') && W.duelOut && W.apex) {
      const D = W.duelOut, a = id => fmt(D.avg[id]), ms = t === 'gd' ? W.apex.gd.map(m => [m.g, m.c, '🛡', '⚔️']) : W.apex.ar.map(m => [m.a, m.t, '🗡', '🎯']);
      out.push(`<div class="ld-pairs"><span class="cw-chip">${esc(LD_SN[t])}:</span>${ms.map(([x, y, i1, i2]) => { const w = D.w[x + '|' + y]; return `<span class="cw-chip ${w === y ? 'w' : ''}">${i1} ${esc(ldCd(x))} ${a(x)} v ${i2} ${esc(ldCd(y))} ${a(y)} → <b>${esc(ldCd(w))}</b></span>`; }).join('')}</div>`);
      return;
    }
    out.push(`<div class="ld-pairs"><span class="cw-chip">${esc(LD_SHORT[t])}:</span>${r.slice(0, 8).map((x, i) => `<span class="cw-chip ${i === 0 && !x.out ? 'w' : ''}">${x.out ? 'DNF' : i + 1 + '.'} ${esc(ldCd(x.id))} ${x.out ? '' : fmt(x.avg)}</span>`).join('')}${r.length > 8 ? `<span class="cw-chip">+${r.length - 8} more</span>` : ''}</div>`);
  });
  return out.join('');
}
function ldTab() {
  const W = WK.ld, it = W.seq && ldNext(W);
  return `${ldPanel()}${W.seq && W.st === 2 ? ldRiskTable(W, it && LD_RT.includes(it.t) ? LD_RT.indexOf(it.t) : null) : ''}${W.seq ? ldSessRes(W) : ''}`;
}
const LD_CHIP = { s1a: 'S1', s1b: 'S2', rlow: 'LOW', rmed: 'MED', rhigh: 'HIGH', gd: 'GUARD', ar: 'RAID', scr: 'LAST', pair: 'PAIR', ph1: 'H1', ph2: 'H2', seg1: 'S1', seg2: 'S2', seg3: '1V1' };
WKF.ld = {
  on: () => !!(WK && WK.ld && ldOn()), own: true, nopts: true, name: 'The Ladder', tab: 'The Ladder', get first() { const t = this.codes()[0]; return [t[0], 'The first Ladder session', '']; },
  at: () => [WK.ld.k, WK.ld.lock].join(), codes: () => (WK.ld.seq || ldSeqFor(WK.ld.st)).map(x => [LD_CHIP[x.t], null]),
  next() {
    const W = WK.ld, it = W.seq && fmtBreak() ? ldNext(W) : null; if (!it) return null; const ids = W.lock ? ldSessIds(W, it.t) : [], n = ldSessLaps(W, it.t), p = ldPanel(), nm = LD_SN[it.t].split(' · ');
    return { code: LD_CHIP[it.t], title: nm[nm.length - 1].toUpperCase(), long: nm[nm.length - 1].toUpperCase(), name: LD_SN[it.t].replace(' · ', ': '), prepHtml: !W.lock && p.includes('ar-decs') ? p : '', watch: ['startrace'], sim: ['ldsim', 'one'], to: W.k < W.seq.length - 1 ? [['END', 'The end of the weekend', '', 'all', 'ldsim']] : [],
      text: ['The best average lap wins the session. The Ladder tab shows what each place is worth.', W.lock ? fmtMine(ids) : 'Your calls are locked in when the first session starts.'], rows: [['lap', 'Distance', `1 out lap, ${n - 1} timed`], ids.length ? ['flag', 'Cars', ids.length] : null, ...wpCond(2, WK.weather.start, (WK.e12tt || {}).race)].filter(Boolean) };
  },
  results: () => WK.ld.seq ? WK.ld.seq.map(x => { const R = (WK.ld.sres || {})[x.t]; return R && R.length ? { id: 'S' + x.t, code: LD_CHIP[x.t], name: LD_SN[x.t].replace(' · ', ': '), rows: R } : null; }).filter(Boolean) : [],
  html: ldTab
};
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (RACE && RACE.ld && RACE.ld.sess) { fmtSessTitle(`🪜 THE LADDER · ${esc(LD_SN[RACE.ld.sess].toUpperCase())} · ${RACE.cars.length} CARS`); } } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- settlement ----------
function ldRedBracket(race) {
  const lead = Math.max(...race.cars.map(c => c.laps)), sched = race.laps0 || race.laps, R = race.rtFlag ? Math.min(1, lead / sched) : 1;
  return R < 0.25 ? { R, f: 0, void: true } : R < 0.5 ? { R, f: 0.5 } : R < 0.75 ? { R, f: 0.75 } : { R, f: 1 };
}
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try { if (wk && wk.ld && race && !race.sprint && ldOn(G0)) { if (!wk.ld.res) ldSettle(race, wk); if (!wk.ld.synced) { const s0 = G0.results[G0.results.length - 1]; if (s0) s0.rows.forEach(r => { r.cp = r.pts || 0; });   // what the row earned for the constructors, before its points become the Ladder change
      ldSyncPts(G0, wk); wk.ld.synced = true; const x = wk.ld.res.ex.sp; if (x && G0.teams[x.t]) { G0.teams[x.t].pts += x.v; const r = s0 && s0.rows.find(y => y.id === x.id); if (r) r.cp += x.v; } } } } catch (e) { console.error('ladder', e); }
  try { const s = G0.results[G0.results.length - 1], hw = new Map((race.result || []).filter(r => r.ldHow).map(r => [r.id, r.ldHow])); if (s && hw.size) s.rows.forEach(r => { if (hw.has(r.id)) r.ldHow = hw.get(r.id); }); } catch (e) { }
  return out;
}; })(applyRaceResult);
const ldOrd = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
// Stage 2 and the Grand Finale: the player's team does not race when none of its drivers is on the Ladder any more. Then the weekend has no
// targets, and the board does not count it as a race without a finisher
const ldIdle = () => !!(G.player && WK && WK.ld && (WK.ld.st === 2 || WK.ld.st === 5) && !myEntries().some(e => G.ladder.st[e.d.id] === 'in'));
boardUpdateRace = (function (prev) { return function (G0, s) { return prev.call(this, G0, WK && WK.ld && !s.rows.some(r => r.team === G0.player) ? { rows: [{ team: G0.player, pos: 99 }] } : s); }; })(boardUpdateRace);
// the round's running account: the Ladder before the round, each driver's scoring lines, the extras and the summaries
function ldAcc(W) {
  if (W.acc) return W.acc;
  const L = G.ladder, A0 = W.acc = { before: {}, parts: {}, ex: {}, how: {}, el: [], seen: [], void: {} };
  ldActive().forEach(id => { A0.before[id] = L.P[id]; A0.parts[id] = []; });
  if (L.defer) { const d = L.defer; L.defer = null; ldEliminate(d, A0.el); }   // a stage end held over from a round voided by a red flag
  return A0;
}
// one session's points, settled as soon as it ends
function ldSettleSess(race, t) {
  const W = WK.ld, L = G.ladder, A0 = ldAcc(W), R0 = (W.sres || {})[t] || [], RB = ldRedBracket(race), f = RB.f, ex = A0.ex;
  const act = ldActive(), actS = new Set(act);
  R0.forEach(r => { if (!A0.seen.includes(r.id)) A0.seen.push(r.id); });
  if (RB.f < 1) ldSay('wx', 3, { completion_pct: Math.round(RB.R * 100), settlement_ratio: Math.round(RB.f * 100) });
  if (RB.void) { A0.void[t] = 1; race.msg && race.msg(`🟥 ${LD_SN[t]}: red flag before 25% distance — no points for this session`, true); return; }
  const P = id => (A0.parts[id] = A0.parts[id] || []);
  const add = (id, label, v) => { if (!actS.has(id)) return; v = ldR1(v * f); P(id).push([label, v]); L.P[id] = ldR1(L.P[id] + v); };
  const move = (from, to, amt, label) => { amt = ldR1(Math.min(Math.max(0, L.P[from]), amt * f)); if (amt <= 0) return 0; L.P[from] = ldR1(L.P[from] - amt); L.P[to] = ldR1(L.P[to] + amt); P(from).push([label, -amt]); P(to).push([label, amt]); return amt; };
  const topUp = (id, amt) => { const v = ldR1(LD_WIN * f - amt); if (v <= 0) return amt; L.P[id] = ldR1(L.P[id] + v); P(id).push([`Topped up to ${ldR1(LD_WIN * f)}`, v]); return ldR1(amt + v); };
  const H = (id, x) => { A0.how[id] = A0.how[id] ? A0.how[id] + ' · ' + x : x; };
  const label = (id, x) => H(id, x);
  if (t === 's1a' || t === 's1b') {
    const si = t === 's1a' ? 1 : 2, N = R0.filter(r => actS.has(r.id)).length;
    R0.forEach(r => { const k = ldSessPos(R0, r.id); label(r.id, `S${si} ${r.out ? 'DNF' : 'P' + k}`); if (!actS.has(r.id)) return; if (r.out) add(r.id, `Session ${si} · DNF`, 0); else add(r.id, `Session ${si} · P${k}`, Math.max(0, 2 * N - 2 * (k - 1))); });
  } else if (LD_RT.includes(t)) {
    const k = LD_RT.indexOf(t), n = R0.length, Pp = ldRiskPts(k, n), cls = ldCls(R0);
    cls.forEach((r, j) => { const v = ldRiskVal(k, n, Pp.pos[j], L.P[r.id]); label(r.id, `${LD_RISK[k].ic} ${LD_RISK[k].n} ${ldOrd(j + 1)}`); if (k === 2 && v > 0 && j === 0) { ex.jackpot = { id: r.id, v }; ldSay('s2', 1, { driver: ldNm(r.id), pts: v }); } add(r.id, `${LD_RISK[k].n} · ${ldOrd(j + 1)} of ${n}` + (k === 1 && v === 0 ? ' (bottom half)' : ''), v); });
    R0.filter(r => r.out).forEach(r => { label(r.id, `${LD_RISK[k].ic} ${LD_RISK[k].n} DNF`); add(r.id, `${LD_RISK[k].n} · DNF`, ldRiskVal(k, n, Pp.dnf, L.P[r.id])); });
    R0.forEach(r => { if (actS.has(r.id) && L.P[r.id] < 0) { P(r.id).push(['Floor: reset to 0', ldR1(-L.P[r.id])]); L.P[r.id] = 0; } });
    ex.quota = W.quota; ex.risk = Object.assign({}, W.risk);
  } else if (t === 'gd' && W.apex) {
    const DO = W.duelOut || { w: {} };
    ex.gd = W.apex.gd.map(m => { const w = DO.w[m.g + '|' + m.c] || m.g, l = w === m.g ? m.c : m.g; const amt = move(l, w, LD_GUARD, `Guard Defense duel ${w === m.c ? 'upset' : 'held'} (${ldCd(m.g)} v ${ldCd(m.c)}, best average)`); const won = topUp(w, amt); label(w, '🛡 Won guard duel'); label(l, '🛡 Lost guard duel'); return { g: m.g, c: m.c, w, amt, won }; });
    ex.avg = Object.assign(ex.avg || {}, DO.avg || {});
  } else if (t === 'ar' && W.apex) {
    const DO = W.duelOut || { w: {} };
    ex.ar = W.apex.ar.map(m => { const stake = ldR1(L.P[m.t] * 0.5), w = DO.w[m.a + '|' + m.t] || m.t, l = w === m.a ? m.t : m.a; const amt = move(l, w, stake, `Attack Raid duel (${ldCd(m.a)} → ${ldCd(m.t)}, stake ${stake}, best average)`), won = topUp(w, amt); label(w, '🗡 Won raid duel'); label(l, '🗡 Lost raid duel'); return { a: m.a, t: m.t, stake, w, amt, won }; });
    ex.avg = Object.assign(ex.avg || {}, DO.avg || {});
  } else if (t === 'scr') {
    const grp = R0.filter(r => actS.has(r.id)); let j = 0;
    R0.forEach(r => { if (!actS.has(r.id)) label(r.id, `Scramble ${r.out ? 'DNF' : 'P' + ldSessPos(R0, r.id)}`); });
    grp.forEach(r => { if (r.out) { label(r.id, 'Scramble DNF'); add(r.id, 'Losers\' Scramble · DNF', 0); return; } label(r.id, `Scramble ${ldOrd(j + 1)}`); add(r.id, `Losers' Scramble · ${ldOrd(j + 1)} of ${grp.length}`, Math.max(0, 100 - 2 * j)); j++; });
    ex.scr = grp.map(r => r.id); ex.spo = R0.filter(r => !actS.has(r.id) && L.pool.includes(r.id)).map(r => r.id);
  } else if (t === 'ph1' || t === 'ph2') {
    const si = t === 'ph1' ? 1 : 2, ord = R0.filter(r => actS.has(r.id)).map(r => r.id), Hh = ldHunt(ord, L.P);
    R0.forEach(r => { if (!actS.has(r.id)) label(r.id, `H${si} ${r.out ? 'DNF' : 'P' + ldSessPos(R0, r.id)}`); });
    const res = Hh.pairs.map(m => { const amt = move(m.l, m.w, m.amt, `Hunt ${si}: ${ldCd(m.w)} (${ldOrd(ord.indexOf(m.w) + 1)}) took 20% from ${ldCd(m.l)}`); label(m.w, `H${si} P${ord.indexOf(m.w) + 1} +${amt}`); label(m.l, `H${si} P${ord.indexOf(m.l) + 1} −${amt}`); return { w: m.w, l: m.l, amt }; });
    if (Hh.mid) { label(Hh.mid, `H${si} P${ord.indexOf(Hh.mid) + 1} safe`); P(Hh.mid).push([`Hunt ${si}: middle place, no change`, 0]); }
    (ex.hunt = ex.hunt || []).push({ s: si, pairs: res, mid: Hh.mid });
    const top = res[0]; if (top && top.amt > 0) ldSay('s4', 1, { driver_1: ldNm(top.w), pos: 'first', driver_2: ldNm(top.l), pts: top.amt });
  }
  ldLiveSync();
}
// keep the championship standings in step with the Ladder between sessions
function ldLiveSync() { const L = G.ladder; Object.values(G.drivers).forEach(D => { if (L.P[D.id] != null) D.pts = ldR1(L.P[D.id]); }); }
// the end of the round: the Grand Finale, the stage-end cut, the round's classification and its history line
function ldSettle(race, wk) {
  const W = wk.ld, L = G.ladder, A0 = ldAcc(W), S = W.sres || {}, ex = A0.ex, how = A0.how, el = A0.el;
  const lastT = W.seq && W.seq.length ? W.seq[W.seq.length - 1].t : null, RB = ldRedBracket(race), voidEnd = !!(lastT && A0.void[lastT]);
  const seen = new Set(A0.seen), act = Object.keys(A0.before);
  act.filter(id => !seen.has(id)).forEach(id => (A0.parts[id] = A0.parts[id] || []).push([(() => { const si = wk.entries.find(e => (e.standin || e.d.fiaStandIn) && e.t.id === (ldD(id) || {}).team); return si ? `Not entered: stand-in ${si.d.name} drove the car` : (W.gave || []).includes(id) ? 'Handed the car over' : 'Did not start'; })(), 0]));
  if (W.st === 5 && !voidEnd) { ex.fin = ldFinaleSettle(race, W, el); ex.seg = { seg1: S.seg1 || [], seg2: S.seg2 || [], seg3: S.seg3 || [] }; }
  if (W.last && W.st < 5) { if (voidEnd) L.defer = W.st; else ldEliminate(W.st, el); }
  const RR = act.map(id => ({ id, before: A0.before[id], parts: A0.parts[id] || [], pos: null, out: null, after: L.P[id] }));
  let order;
  if (W.st === 5 && ex.fin) order = L.fin.slice();
  else if (W.st === 4) {   // the places of both hunts added up (among the Ladder drivers), level: the lower average laps
    const T = Object.keys(S).filter(t => !A0.void[t]), G4 = (T.length ? T : Object.keys(S)).map(t => S[t].filter(r => act.includes(r.id))), sum = id => G4.reduce((a, L0) => { const i = L0.findIndex(r => r.id === id); return a + (i < 0 ? L0.length : i) + 1; }, 0), av = id => G4.reduce((a, L0) => a + ((L0.find(r => r.id === id) || {}).avg ?? 1e6), 0);
    order = act.filter(id => seen.has(id)).sort((a, b) => sum(a) - sum(b) || av(a) - av(b));
  }
  else { const dv = new Map(RR.map(r => [r.id, r.after - r.before])); order = RR.filter(r => seen.has(r.id)).sort((a, b) => dv.get(b.id) - dv.get(a.id) || b.after - a.after).map(r => r.id); }
  const others = wk.entries.map(e => e.d.id).filter(id => !order.includes(id)), bestAvg = id => Math.min(...Object.values(S).map(R0 => ldAvgKey(R0, id)));
  order = order.concat(others.filter(id => seen.has(id)).sort((a, b) => bestAvg(a) - bestAvg(b)), others.filter(id => !seen.has(id) && (W.gave || []).includes(id)));   // who does not race gets no place
  others.forEach(id => { if (!how[id]) how[id] = seen.has(id) ? '' : (W.gave || []).includes(id) ? 'Handed the car over' : (W.st === 5 ? 'Not in the Finale' : 'Did not take part'); if (seen.has(id) && !act.includes(id)) how[id] = (L.pool.includes(id) ? 'Spoiler' : 'Guest') + (how[id] ? ' · ' + how[id] : ''); });
  if (W.st === 5 && ex.fin) { const sg = id => (S.seg1 || []).some(r => r.id === id) ? 'seg1' : 'seg2'; L.fin.forEach((id, i) => { const r = (S[i < 2 ? 'seg3' : sg(id)] || []).find(x => x.id === id); how[id] = (i === 0 ? '🏆 Champion' : i === 1 ? 'Runner-up' : sg(id) === 'seg1' ? 'Seg 1' : 'Seg 2') + (r && r.avg != null ? ' · avg ' + fmtTime(r.avg) : ''); }); }
  // the fastest Spoiler of the round (best average) earns his team the constructors' points of sixth place
  const fs = act.length ? order.find(id => seen.has(id) && !act.includes(id) && L.pool.includes(id) && Object.values(S).some(R0 => R0.some(r => r.id === id && !r.out && r.avg != null))) : null, fe = fs && wk.entries.find(e => e.d.id === fs), PT = (G.rules && G.rules.points) || POINTS;
  if (fe) { ex.sp = { id: fs, t: fe.t.id, v: PT[Math.min(5, PT.length - 1)] }; how[fs] = 'Fastest Spoiler' + how[fs].replace(/^Spoiler/, ''); }
  if (L.wild && W.st === 3 && W.last) ex.wild = L.wild;
  RR.forEach(r => { const i = order.indexOf(r.id); r.pos = i < 0 ? null : i + 1; });
  W.res = { rows: RR, el, ex, red: RB, rain: !!race.ldRain, order, how };
  L.hist.push({ round: W.r + 1, track: wk.track.short, st: W.st, blk: W.blk, half: W.half, rows: RR.map(x => ({ id: x.id, before: x.before, after: x.after, parts: x.parts, pos: x.pos, out: x.out })), el: el.slice(), ex: JSON.parse(JSON.stringify(ex)), risk: W.risk ? Object.assign({}, W.risk) : null, apex: W.apex ? JSON.parse(JSON.stringify(W.apex)) : null, pairs: W.pairs || null, segs: W.segs || null, void: voidEnd, how: Object.assign({}, how) });
}
// the cut at the end of a stage: who is away for the rest of the season goes out first, then the lowest totals
function ldEliminate(st, el) {
  const r = ldRankIds(), away = r.filter(id => !ldEntered(id) && !ldBack(id)), k = st < 4 ? ldCutPlan(r.length, G.ladder.plan, st)[st] || 0 : Math.max(0, r.length - 6), go = away.slice().reverse().concat(r.filter(id => !away.includes(id)).reverse()).slice(0, k);
  r.filter(id => go.includes(id)).forEach(id => { ldOut(id, st, away.includes(id) ? `Does not come back this season (end of Stage ${st})` : st < 4 ? `Eliminated at the end of Stage ${st} (gradual cut to 10 for Stage 4)` : 'Missed the Grand Finale cut (top 6)'); el.push(id); });
  if (st === 4) ldSay('s4', 2, {});
  if (el.length) ldSay('el', 0, { stage: st, drivers: el.map(ldNm).join(', ') });
  if (st === 3) ldWild(el);
}
// the wildcard: the best Spoiler of the Stage 3 Scrambles (average place among the Spoilers, a missed one counts as last) comes back for Stage 4,
// level with the last driver on the Ladder
function ldWild(el) {
  const L = G.ladder, A = L.hist.filter(h => h.st === 3).map(h => (h.ex || {}).spo).concat([((WK.ld.acc || {}).ex || {}).spo]).filter(Boolean); if (!A.length || ldSpoilOff() || !L.plan.some(p => p.st === 4)) return;
  const av = id => A.reduce((a, o) => a + (o.includes(id) ? o.indexOf(id) : o.length) + 1, 0) / A.length, left = ldRankIds();
  const id = L.pool.filter(x => L.st[x] === 'out' && !el.includes(x) && ldEntered(x) && ldBack(x) && A.filter(o => o.includes(x)).length >= A.length / 2).sort((a, b) => av(a) - av(b) || ldProjS(b) - ldProjS(a))[0]; if (!id || !left.length) return;
  L.st[id] = 'in'; delete L.outAt[id]; L.P[id] = L.P[left[left.length - 1]]; L.wild = { id, p: L.P[id], av: ldR1(av(id)) };
  news(G, `🃏 ${ldNm(id)} was the best Spoiler of Stage 3 and comes back to The Ladder with ${L.P[id]} points.`); ldSay(null, null, null, `Wildcard: ${ldNm(id)}, the best Spoiler of Stage 3, comes back for Stage 4 with ${L.P[id]} points.`);
}
function ldFinaleSettle(race, W, el) {
  const L = G.ladder, S = W.segs || { 1: [], 2: [] }, SR = W.sres || {}, ord = (k, ids) => ids.slice().sort((a, b) => ldAvgKey(SR[k], a) - ldAvgKey(SR[k], b));
  const o1 = ord('seg1', S[1]), o2 = ord('seg2', S[2]), duel = W.duo || [o1[0], o2[0]].filter(Boolean);
  const champ = ord('seg3', duel), av = k => id => ldAvgKey(SR[k], id), rest = o1.slice(1).concat(o2.slice(1)).sort((a, b) => (S[1].includes(a) ? av('seg1') : av('seg2'))(a) - (S[1].includes(b) ? av('seg1') : av('seg2'))(b));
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
}

// ---------- the live board (the right-hand panel in the broadcast view) ----------
FMT_BOARD_IDS.push('ldsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.ld && !R.sprint) return 'The Ladder'; return prev.apply(this, arguments); }; })(fmtOfRace);
// the projected change for an active driver, from the running order
function ldLive(R, c, live) {
  const W = WK.ld, L = G.ladder, id = c.d.id, act = live.act, t = R.ld.sess, cls = live.ord.filter(x => !x.out), p = cls.indexOf(c) + 1;
  if (t === 's1a' || t === 's1b') { const N = act.length; return c.out ? 0 : Math.max(0, 2 * N - 2 * (p - 1)); }
  if (LD_RT.includes(t)) { const k = LD_RT.indexOf(t), n = R.cars.length, P = ldRiskPts(k, n); return ldRiskVal(k, n, c.out ? P.dnf : P.pos[p - 1], L.P[id]); }
  if (t === 'ph1' || t === 'ph2') { const ord = cls.concat(live.ord.filter(x => x.out)).map(x => x.d.id).filter(x => act.includes(x)), Hh = ldHunt(ord, L.P), w = Hh.pairs.find(m => m.w === id), l = Hh.pairs.find(m => m.l === id); return w ? w.amt : l ? -l.amt : 0; }
  if (t === 'scr') { const grp = cls.filter(x => act.includes(x.d.id)), j = grp.indexOf(c); return c.out ? 0 : Math.max(0, 100 - 2 * j); }
  if ((t === 'gd' || t === 'ar') && W.apex) {
    const X = W.apex, ix = x => { const k = live.ord.findIndex(y => y.d.id === x); return k < 0 ? 999 : k; }, ahead = (a, b) => ix(a) < ix(b);
    const g = X.gd.find(m => m.g === id || m.c === id); if (t === 'gd' && g) { const o = g.g === id ? g.c : g.g; return ahead(id, o) ? LD_WIN : -Math.min(LD_GUARD, L.P[id]); }
    const a = X.ar.find(m => m.a === id || m.t === id); if (t === 'ar' && a) { const o = a.a === id ? a.t : a.a, st = L.P[a.t] * 0.5; return ahead(id, o) ? Math.max(LD_WIN, Math.min(st, L.P[o])) : -Math.min(st, L.P[id]); }
  }
  return null;
}
function ldBoard() {
  const el = RACE && RACE.ld && fmtBoardEl('ldsb', 'ar-sb ld-sb'); if (!el) return;
  const R = RACE, W = WK.ld, L = G.ladder, TM = !!R.ld.timed, rk = TM ? ldRankR(R) : null, avg = new Map(rk ? rk.map(x => [x.c.d.id, x.s]) : []), ord = TM ? rk.map(x => x.c) : R.order(), actS = new Set(ldActive()), live = { ord, act: ldActive().filter(id => R.cars.some(c => c.d.id === id)) };
  let sub = `Stage ${W.st}: ${ldSubLabel(L.plan[W.r])}`;
  if (W.st === 2 && W.risk) { const cnt = [0, 1, 2].map(x => Object.values(W.risk).filter(v => v === x).length); sub += ` · 🟢${cnt[0]} 🟡${cnt[1]} 🔴${cnt[2]} (quotas ${(W.quota || []).join('/')})`; }
  if (R.ld.sess) sub = `${LD_SN[R.ld.sess]}${TM ? ' · best average lap' : ''}`;
  if (W.st === 5 && !R.ld.sess) sub = `Grand Finale · Seg 1: ${(W.segs || { 1: [] })[1].map(ldCd).join(', ')} · Seg 2: ${(W.segs || { 2: [] })[2].map(ldCd).join(', ')}${R.ldShow ? ' · 1v1: ' + R.ldShow.map(ldCd).join(' v ') : ''}`;
  const role = c => {
    const id = c.d.id; if (!actS.has(id)) return L.pool.includes(id) ? '<small class="ld-sp">SPOILER</small>' : '<small class="ld-sp" title="A first-time entry after Stage 1: not on the Ladder">GUEST</small>';
    if (W.st === 2) { const k = LD_RISK[c.ldRisk || 0]; return `<small>${k.ic} ${k.n.split('-')[0]}</small>`; }
    const sc = (a, b) => { const x = avg.get(a), y = avg.get(b); const k = s => !s ? 1e9 : s.avg == null ? 1e8 : s.avg - s.done * 1e4; return k(x) <= k(y); };
    if (R.ld.sess === 'gd' || R.ld.sess === 'ar') { const X = W.apex, g = X.gd.find(m => m.g === id || m.c === id), a = X.ar.find(m => m.a === id || m.t === id), o = g ? (g.g === id ? g.c : g.g) : a ? (a.a === id ? a.t : a.a) : null; return `<small>${g ? (g.g === id ? '🛡 v ' : '⚔️ v ') : '🗡 v '}${o ? ldCd(o) : ''} ${o ? (sc(id, o) ? '▲' : '▼') : ''}</small>`; }
    if (R.ld.sess === 'scr') return '<small>🔀 Scramble</small>';
    if (R.ld.sess === 'seg1' || R.ld.sess === 'seg2') return `<small>${ord.filter(x => !x.out)[0] === c ? '▲ going through' : ''}</small>`;
    if (W.st === 3 && W.apex) { const X = W.apex, g = X.gd.find(m => m.g === id || m.c === id), a = X.ar.find(m => m.a === id || m.t === id); return `<small>${g ? (g.g === id ? '🛡 Guard v ' + ldCd(g.c) : '⚔️ v Guard ' + ldCd(g.g)) : a ? (a.a === id ? '🗡 Raid on ' + ldCd(a.t) : '🎯 Raided by ' + ldCd(a.a)) : '🔀 Scramble'}</small>`; }
    if (R.ld.sess === 'ph1' || R.ld.sess === 'ph2') { const ordI = ord.filter(x => !x.out).concat(ord.filter(x => x.out)).map(x => x.d.id).filter(x => actS.has(x)), Hh = ldHunt(ordI, L.P), w = Hh.pairs.find(m => m.w === id), l = Hh.pairs.find(m => m.l === id); return `<small>${w ? '🎯 hunting ' + ldCd(w.l) : l ? '🦌 prey of ' + ldCd(l.w) : 'safe'}</small>`; }
    if (W.st === 4) { const p = (W.pairs || []).find(x => x.includes(id)); return `<small>🤝 ${p && p.length === 2 ? ldCd(p[0] === id ? p[1] : p[0]) : 'solo'}</small>`; }
    if (W.st === 5) { const S = W.segs || { 1: [], 2: [] }, s = S[1].includes(id) ? 1 : S[2].includes(id) ? 2 : 0; const inDuel = R.ldShow && R.ldShow.includes(id); return `<small>${inDuel ? '🏆 1v1' : s ? 'Seg ' + s : ''}</small>`; }
    return '';
  };
  const rows = ord.map((c, i) => {
    const id = c.d.id, on = actS.has(id), v = on ? ldLive(R, c, live) : null, st = avg.get(id);
    return `<div class="wc-avr ld-r ${on ? '' : 'ld-off'}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${W.st === 5 ? ((W.segs || {})[1] || []).includes(id) ? 'Seg 1' : ((W.segs || {})[2] || []).includes(id) ? 'Seg 2' : '' : on ? ldR1(L.P[id]) : '—'}</em><small>${TM ? (st && st.avg != null ? fmtTime(st.avg) : '—') : v != null ? (v >= 0 ? '+' : '') + ldR1(v) : ''}</small><small class="st">${c.out ? 'OUT ' : ''}${role(c)}${v != null ? ` <b class="${v >= 0 ? 'ld-up' : 'ld-dn'}">${v >= 0 ? '+' : ''}${ldR1(v)}</b>` : ''}</small></div>`;
  }).join('');
  const html = `<div class="wc-avh">🪜 THE LADDER · ROUND ${W.r + 1} · ${actS.size} ON THE LADDER</div><div class="ar-rb">${esc(sub)}</div><div class="ld-colh"><span>POS</span><span>DRIVER</span><span>${W.st === 5 ? 'GROUP' : 'LADDER'}</span><span>${TM ? 'AVG' : 'LIVE Δ'}</span><span>ROLE · LIVE Δ</span></div>${rows}`;
  setHtml(el, html);
}
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (RACE && RACE.ld) { ldBoard(); fmtDock(); } } catch (e) { } return r; }; })(updateRaceUI);

// ---------- the weekend panel: the stage, your calls ----------
function ldTable(ids, cols) {
  const L = G.ladder;
  return `<table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Ladder</th>${cols.map(c => `<th class="${c.cls || ''}">${c.h}</th>`).join('')}</tr></thead><tbody>${ids.map((id, i) => { const d = ldD(id), t = G.teams[d.team] || { color: '#555', name: '' }; return `<tr class="${ldMine(id) || (G.player && d.team === G.player) ? 'me' : ''} ${L.st[id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="l hm">${esc(t.name)}</td><td class="ra"><b>${ldR1(L.P[id])}</b></td>${cols.map(c => `<td class="${c.cls || ''}">${c.f(id)}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
}
function ldPanel() {
  const W = WK.ld, L = G.ladder, mn = v => v < 0 ? '−' + -v : v; if (!W || !L) return '';
  const r = ldRankIds().filter(ldEntered), N = r.length, mine = r.filter(ldMine), parts = [];
  let info = '';
  if (W.st === 1) info = `<div class="dk-mut small">Mass Points Scramble: two sessions of half the race distance, positions on best average lap. In each, P1 scores 2N = ${2 * N}, then 2 fewer per place; a retirement scores 0. ${ldCutNow(1)} go at the end of the stage.</div>`;
  if (W.st === 2) {
    const q = ldQuota(N), ord = (W.order || []).filter(ldEntered);
    mine.forEach(id => { const ai = ldAiRisk(id), cur = W.pref[id]; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — risk track</b> <span class="dk-mut">(pick ${ord.indexOf(id) + 1} of ${ord.length}, last place on the Ladder picks first; quotas ${q.join(' / ')}: if your track is full when your turn comes, you get the nearest one with room; AI suggestion: ${LD_RISK[ai].n})</span><div class="ar-tgts">${LD_RISK.map((k, i) => `<button class="wc-jk ${cur === i ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="risk" data-v="${i}" ${W.lock ? 'disabled' : ''}>${k.ic} ${k.n} <small>${(n => i === 0 ? `1st ${n}, −1 a place · DNF +1` : i === 1 ? `1st ${2 * n}, −4 a place · bottom half 0 · DNF 0` : `1st ${4 * n}, −8 a place · last place or DNF ${mn(ldRiskVal(2, n, 4 * n - 8 * (n - 1), L.P[id]))}`)(q[i])}</small></button>`).join('')}</div></div>`); });
    info = `<div class="dk-mut small">Pick order: ${ord.map((id, i) => `${i + 1}. ${esc(ldCd(id))}`).join(' · ')}. Points are ranked inside each track, and N is the number of drivers on that track (up to its quota). On the High-Risk Track, last place and a DNF cost at least ${LD_LOSS * 100}% of the driver’s points, the other minus places their share of that. Nobody's total drops below 0.</div>`;
  }
  if (W.st === 3) {
    const X = W.lock && W.apex ? W.apex : ldApex(W);
    mine.filter(id => X.guards.includes(id) || X.atts.includes(id)).forEach(id => {
      parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — Top 6 role</b><div class="ar-tgts"><button class="wc-jk ${X.guards.includes(id) ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="role" data-v="G">🛡 Guard (the winner gets ${LD_WIN}, the loser pays ${LD_GUARD})</button><button class="wc-jk ${X.atts.includes(id) ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="role" data-v="A">🗡 Attacker (raid half of a lower driver's points, a win pays at least ${LD_WIN})</button></div>${X.atts.includes(id) ? `<div class="ar-tgts">${X.ar.filter(m => m.a === id).concat([]).length ? '' : ''}${r.slice(6).filter(t => !X.gd.some(m => m.c === t) && !X.ar.some(m => m.a !== id && m.t === t)).map(t => `<button class="wc-jk ${(X.ar.find(m => m.a === id) || {}).t === t ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="tgt" data-v="${t}">🎯 ${esc(ldCd(t))} <small>${ldR1(L.P[t])} pts · stake ${ldR1(L.P[t] * 0.5)}</small></button>`).join('')}</div>` : ''}</div>`);
    });
    info = `<div class="ld-pairs">${X.gd.map(m => `<span class="cw-chip">🛡 ${esc(ldCd(m.g))} v ⚔️ ${esc(ldCd(m.c))} <small>${LD_GUARD}</small></span>`).join('')}${X.ar.map(m => `<span class="cw-chip">🗡 ${esc(ldCd(m.a))} → 🎯 ${esc(ldCd(m.t))} <small>${ldR1(L.P[m.t] * 0.5)}</small></span>`).join('')}${X.unengaged.length ? `<span class="cw-chip">🔀 Scramble: ${X.unengaged.map(ldCd).map(esc).join(', ')} + the 6 losers</span>` : ''}</div><div class="dk-mut small">Three sessions, each a third of the race distance and classified on best average lap: the Guard Defense duels (the loser pays ${LD_GUARD}), then the Attack Raid duels (the loser pays half the target's points; the winner of any duel gets at least ${LD_WIN}), then the Losers' Scramble (100, 98, 96…).</div>`;
  }
  if (W.st === 4) info = `<div class="dk-mut small">Points Hunter: two sessions of half the race distance, every Ladder driver on track together, positions on best average lap. In each session the top half are hunters and the bottom half prey: the 1st-placed hunter takes 20% of the points of the prey with the highest total, the 2nd-placed hunter from the next highest, and so on${N % 2 ? ' (with an odd number, the driver in the middle is safe)' : ''}. The round’s result, and with it the constructors’ points, goes by the places of both sessions added up. After Stage 4 only the top 6 on the Ladder go to the Grand Finale.</div>`;
  if (W.st === 5) {
    const fin = r.slice(0, 6), S = W.segs || null;
    fin.filter(ldMine).forEach(id => { const cur = W.seg[id]; const n1 = fin.filter(x => x !== id && ldMine(x) && W.seg[x] === 1).length, n2 = fin.filter(x => x !== id && ldMine(x) && W.seg[x] === 2).length; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — Grand Finale segment</b> <span class="dk-mut">(three drivers per segment; the AI finalists fill the rest)</span><div class="ar-tgts"><button class="wc-jk ${cur === 1 ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="seg" data-v="1" ${n1 >= 3 || W.lock ? 'disabled' : ''}>Segment 1 — lead the trio at lap ⅓</button><button class="wc-jk ${cur === 2 ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="seg" data-v="2" ${n2 >= 3 || W.lock ? 'disabled' : ''}>Segment 2 — lead the trio at lap ⅔</button></div></div>`); });
    info = `<div class="dk-mut small">Finalists: ${fin.map(ldCd).map(esc).join(', ')}. Three sessions, each a third of the distance and decided on best average lap: Segment 1, Segment 2, then the two winners 1v1 in 100% equalized cars for the title.${S ? ` Segment 1: ${S[1].map(ldCd).join(', ')} · Segment 2: ${S[2].map(ldCd).join(', ')}.` : ''}</div>`;
  }
  return `<div class="ld-wk"><div class="ld-wkh"><b>🪜 The Ladder · Round ${W.r + 1} · ${W.st === 5 ? 'the Brain King Grand Finale' : 'Stage ' + W.st + ': ' + esc(ldSubLabel(L.plan[W.r]))}</b><span class="dk-mut">${ldActive().length} on the Ladder${W.last && W.st < 4 ? ` · last round of the stage: ${ldCutNow(W.st)} go` : W.last && W.st === 4 ? ' · last round of the stage: cut to the top 6' : ''}</span></div>${parts.length ? `<div class="ar-decs ld-decs">${parts.join('')}</div>` : ''}${info}</div>`;
}
// the race result page: the Ladder after this round
function ldNoPts(k) { const L = G && G.ladder; if (!ldOn() || !L || L.year !== G.year) return false; const h = L.hist.find(x => x.round === k + 1); return !!(h && h.st === 5); }
// the finalists in their final places
const ldFinOrd = h => { const f = h.ex.fin, at = new Map(h.rows.map(r => [r.id, r.pos || 99])); return f.order.concat(f.s1.concat(f.s2).filter(id => !f.order.includes(id)).sort((a, b) => at.get(a) - at.get(b))); };
// the Grand Finale: a classification without points
function ldFinHtml(hst) {
  const ex = hst.ex || {}, f = ex.fin; if (!f) return '';
  const seg = k => ((ex.seg || {})[k] || []), segOf = id => seg('seg1').some(x => x.id === id) ? 'seg1' : 'seg2';
  const ord = ldFinOrd(hst);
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
  if (ex.gd || ex.ar) extra = `<div class="ld-pairs">${(ex.gd || []).map(m => `<span class="cw-chip ${m.w === m.c ? 'w' : ''}">🛡 ${esc(ldCd(m.g))}${av(m.g)} v ⚔️ ${esc(ldCd(m.c))}${av(m.c)} → <b>${esc(ldCd(m.w))}</b> +${m.won ?? m.amt}</span>`).join('')}${(ex.ar || []).map(m => `<span class="cw-chip ${m.w === m.a ? 'w' : ''}">🗡 ${esc(ldCd(m.a))}${av(m.a)} → 🎯 ${esc(ldCd(m.t))}${av(m.t)} → <b>${esc(ldCd(m.w))}</b> +${m.won ?? m.amt}</span>`).join('')}</div>`;
  if (ex.hunt) extra = ex.hunt.map(h => `<div class="ld-pairs"><span class="cw-chip">🎯 Hunt ${h.s}:</span>${h.pairs.map(m => `<span class="cw-chip w">${esc(ldCd(m.w))} took <b>${m.amt}</b> from ${esc(ldCd(m.l))}</span>`).join('')}${h.mid ? `<span class="cw-chip">${esc(ldCd(h.mid))} safe</span>` : ''}</div>`).join('');
  if (ex.pairs) extra = `<div class="ld-pairs">${ex.pairs.map(x => `<span class="cw-chip ${x.tot ? 'w' : ''}">${x.rank}. ${x.p.map(ldCd).map(esc).join(' + ')} <small>sum ${x.sum}</small> ${x.tot ? '+' + x.tot : ''}</span>`).join('')}</div>`;
  if (ex.risk) extra = `<div class="ld-pairs">${[0, 1, 2].map(k => `<span class="cw-chip">${LD_RISK[k].ic} ${LD_RISK[k].n}: ${Object.entries(ex.risk).filter(([, v]) => v === k).map(([id]) => ldCd(id)).map(esc).join(', ')}</span>`).join('')}</div>`;
  if (ex.fin) extra = `<div class="ld-pairs">${['seg1', 'seg2'].map((k, j) => `<span class="cw-chip">Seg ${j + 1} (best average): ${((ex.seg || {})[k] || []).length ? ex.seg[k].map(x => `${esc(ldCd(x.id))}${x.avg != null ? ' ' + fmtTime(x.avg) : ''}`).join(' › ') : (j ? ex.fin.s2 : ex.fin.s1).map(ldCd).map(esc).join(' › ')}</span>`).join('')}<span class="cw-chip w">1v1: ${ex.fin.order.map(ldCd).map(esc).join(' beat ')}</span></div>`;
  if (ex.sp || ex.wild) extra += `<div class="ld-pairs">${ex.sp ? `<span class="cw-chip">Fastest Spoiler: ${esc(ldNm(ex.sp.id))}, ${ex.sp.v} constructors’ points for ${esc((G.teams[ex.sp.t] || {}).name || '')}</span>` : ''}${ex.wild ? `<span class="cw-chip w">Wildcard: ${esc(ldNm(ex.wild.id))} comes back with ${ex.wild.p} points</span>` : ''}</div>`;
  return `<div class="ld-res"><h3 class="grp-h">🪜 The Ladder after Round ${hst.round} <span class="dk-mut small">${hst.st === 5 ? 'Grand Finale' : 'Stage ' + hst.st}${hst.void ? ' · red flag before 25%: round voided' : ''}</span></h3>${extra}
  <table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="ra">Before</th><th class="l">This round</th><th class="ra">Δ</th><th class="ra">Ladder</th></tr></thead><tbody>${rows.map((x, i) => { const d = ldD(x.id), t = G.teams[d.team] || { color: '#555' }, dv = ldR1(x.after - x.before); return `<tr class="${G.player && d.team === G.player ? 'me' : ''} ${L.st[x.id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="ra">${x.before}</td><td class="l small">${x.parts.map(p => `${esc(p[0])} <b>${p[1] >= 0 ? '+' : ''}${p[1]}</b>`).join(' · ')}</td><td class="ra"><b class="${dv >= 0 ? 'ld-up' : 'ld-dn'}">${dv >= 0 ? '+' : ''}${dv}</b></td><td class="ra"><b>${x.after}</b></td></tr>`; }).join('')}</tbody></table>${hst.el && hst.el.length ? `<div class="ld-elim">❌ Off the Ladder: ${hst.el.map(id => `<b>${esc(ldNm(id))}</b> <small>(${esc((L.outAt[id] || {}).how || '')})</small>`).join(', ')}</div>` : ''}</div>`;
}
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
  const tbl = ldTable(ord, [{ h: 'Status', cls: 'l', f: id => L.fin && L.fin[0] === id ? '🏆 Champion' : L.st[id] === 'in' ? '🪜 On the Ladder' : `${ldSpoilOff() ? 'Out' : 'Spoiler'} · ${esc(L.outAt[id] ? `R${L.outAt[id].round}: ${L.outAt[id].how}` : '')}${(L.took || {})[id] ? ` <small class="dk-mut">(took over from ${esc(ldNm(L.took[id]))}, R${L.joined[id]})</small>` : L.joined[id] ? ` <small class="dk-mut">(joined R${L.joined[id]})</small>` : ''}${L.wild && L.wild.id === id ? ' <small class="dk-mut">(wildcard)</small>' : ''}` }]);
  const comm = L.comm.slice(-8).reverse().map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('');
  return `<div class="card ld-hq"><h3>🪜 The Ladder — ${G.year}</h3><div class="dk-mut small">${nx ? `Next: Round ${G.round + 1}, ${nx.st === 5 ? 'the Grand Finale' : 'Stage ' + nx.st + ' · ' + esc(ldSubLabel(nx))}` : 'Season complete'} · ${ldActive().length} of ${L.pool.length} still on the Ladder · elimination plan: ${esc(ldCutTxt(L.pool.length, L.plan))} → Stage 4 with a wildcard for the best Spoiler, then a cut to 6 for the Finale. At a cut, drivers who don't come back this season go out first.</div><div class="ld-chips">${chips}</div><div class="ld-oo">${ldSpoilOff() ? '🚪 Spoiler pool off: eliminated drivers sit out the rest of the season.' : '🎭 Spoiler pool on: eliminated drivers keep racing as Spoilers.'} <button class="sm" data-a="ldsp">${ldSpoilOff() ? 'Turn it on' : 'Turn it off'}</button> <span class="dk-mut">(applies from the next round)</span></div>${tbl}${last ? ldResHtml(last) : ''}${comm ? `<div class="wc-comm ld-comm"><div class="wc-ch">🎙 Ladder commentary</div>${comm}</div>` : ''}</div>`;
}
const _ld_hqTabs = hqTabs;
hqTabs = function () { const t = _ld_hqTabs.apply(this, arguments); if (ldOn() && !t.includes('ladder')) { const i = t.indexOf('standings'); t.splice(i + 1, 0, 'ladder'); } return t; };
TAB_NAMES.ladder = 'The Ladder'; HQ_FMT.ladder = ldHQ;
WK_MORE.push(() => { if (!WK || !WK.ld || !WK.ld.res || !G.ladder) return ''; const h = G.ladder.hist[G.ladder.hist.length - 1]; return ldResHtml(h) + (G.ladder.fin && WK.ld.st === 5 ? `<div class="ld-champ">${esc(ldNm(G.ladder.fin[0]))} wins The Ladder and the ${G.year} World Championship</div>` : ''); });

// ---------- FIA documents ----------
function ldDocs() {
  const W = WK.ld, L = G.ladder, have = k => docState().list.some(d => d.key === k); if (!W || !L) return;
  const sc = docSched(WK).race, P = id => ldR1(L.P[id]);
  if (!have('ldpre') && W.lock) {
    const ids = ldRankIds().filter(ldEntered), N = ids.length;
    const lines = [`Round ${W.r + 1} of The Ladder: ${W.st === 5 ? 'the Brain King Grand Finale' : 'Stage ' + W.st + ' - ' + ldSubLabel(L.plan[W.r])}. ${ldActive().length} drivers remain on the Ladder; ${W.st === 5 ? 'only the finalists take part.' : W.st === 3 ? 'Spoilers race only in the Losers\' Scramble (no Ladder points).' : 'all other drivers race as Spoilers (no Ladder points).'}`];
    let rows = ids.map(id => ({ id, P: P(id), t: '' }));
    if (W.st === 1) lines.push(`Mass Points Scramble with N = ${N}: two sessions of ${ldSessLaps(W, 's1a')} laps (half the distance each), classified on best average lap and scored separately. In each session P1 scores ${2 * N}, each further classified finisher 2 fewer; a retirement scores 0.${W.last ? ` The bottom ${ldCutNow(1)} are eliminated after this round.` : ''}`);
    if (W.st === 2 && W.risk) { lines.push(`Risk Challenge: three sessions of ${ldSessLaps(W, 'rlow')} laps (a third of the distance each), one risk track on track at a time, classified on best average lap. Tracks chosen in reverse Ladder order, last place first, with quotas ${(W.quota || []).join(' / ')} (Low / Medium / High). N is the number of drivers on each track${(() => { const c = [0, 1, 2].map(k => Object.values(W.risk).filter(v => v === k).length); return ` (${c.join(' / ')})`; })()}. Low: 1st N, -1 a place, DNF +1. Medium: 1st 2N, -4 a place, bottom half of the track's drivers 0, DNF 0. High: 1st 4N, -8 a place; a DNF scores the same as last place (4N - 8(N-1)). Last place and a DNF on the High-Risk Track cost at least ${LD_LOSS * 100}% of the driver's points, the other minus places their share of that. Totals cannot fall below 0.`); if (Object.keys(W.riskMoved || {}).length) lines.push('Moved because their choice was full: ' + Object.entries(W.riskMoved).map(([id, w]) => `${ldCd(id)} (wanted ${LD_RISK[w].n})`).join(', ') + '.'); rows = (W.order || []).filter(ldEntered).map((id, i) => ({ id, P: P(id), t: `Pick ${i + 1}: ${LD_RISK[W.risk[id] || 0].n} Track` })); }
    if (W.st === 3 && W.apex) { const X = W.apex; lines.push(`Apex Guard & Attack (block ${W.blk}, round ${W.half}/2). Guards: ${X.guards.map(ldCd).join(', ')}. Attackers: ${X.atts.map(ldCd).join(', ')}.`); lines.push(`Three sessions of ${ldSessLaps(W, 'gd')} laps each (a third of the distance), every result on best average lap. Session 1 - Guard Defense duels (the loser pays ${LD_GUARD} points): ` + X.gd.map(m => `${ldCd(m.g)} v ${ldCd(m.c)}`).join('; ') + '.'); lines.push('Session 2 - Attack Raid duels (the loser pays 50% of the target\'s points): ' + X.ar.map(m => `${ldCd(m.a)} on ${ldCd(m.t)} (stake ${ldR1(L.P[m.t] * 0.5)})`).join('; ') + '.'); lines.push('Session 3 - the Losers\' Scramble: the duel losers and the unengaged drivers score 100, 98, 96 ... in their finishing order. Duel winners do not take part: they get at least ' + LD_WIN + ' points, topped up where the loser pays less.'); }
    if (W.st === 4) lines.push(`Points Hunter: two sessions of ${ldSessLaps(W, 'ph1')} laps (half the distance each), all Ladder drivers on track together, classified on best average lap. In each session the top half (hunters) each take 20% of the points of one bottom-half driver (prey): the 1st-placed hunter from the prey with the highest total, the 2nd from the next highest, and so on. Each session is settled on the totals going into it. The result of the round adds up the places of both sessions.${N % 2 ? ' With an odd number of drivers, the one in the middle is safe.' : ''}`);
    if (W.st === 5 && W.segs) rows = rows.map(r => Object.assign(r, { t: W.segs[1].includes(r.id) ? 'Segment 1' : W.segs[2].includes(r.id) ? 'Segment 2' : '' }));
    if (W.st === 5 && W.segs) lines.push(`The Grand Finale runs as three separate sessions, each a third of the race distance. Segment 1: ${W.segs[1].map(ldCd).join(', ')}. Segment 2: ${W.segs[2].map(ldCd).join(', ')}. In each, the best average lap (the standing-start lap excluded) goes through. Segment 3: the two winners go 1v1 in 100% equalized cars; the better average is champion.`);
    docAdd('ldpre', 'Decision - The Ladder: Race Declarations', 'Decision', sc[0], sc[1] - 45, { kind: 'ldnote', title: `The Ladder - Round ${W.r + 1} Declarations`, lines, rows, noPts: W.st === 5 });
  }
  if (W.res && !have('ldpost')) {
    const hst = L.hist[L.hist.length - 1];
    docAdd('ldpost', 'The Ladder - Classification after the Round', 'Timing Sheet', sc[0], sc[1] + Math.round(Math.max(0, ...Object.values(W.sesEnd || { x: 0 })) / 60) + rint(12, 20), { kind: 'ldtab', hst: JSON.parse(JSON.stringify(hst)), order: ldOrder(), st: JSON.parse(JSON.stringify(L.st)), P: JSON.parse(JSON.stringify(L.P)), outAt: JSON.parse(JSON.stringify(L.outAt)), fin: L.fin ? L.fin.slice() : null });
  }
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.ld || !WK.entries || !ldOn()) return prev.apply(this, arguments);
  const oQ = docQuali, oG = docGrid, oR = docRace; let r;
  docQuali = () => { }; docGrid = () => { }; docRace = () => { };   // no qualifying; each session's grid follows the Ladder; the round's classification is the Ladder's own
  try { r = prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
  try { ldDocsSess(); ldDocs(); docTab(); } catch (e) { console.error(e); }
  return r;
}; })(docsSync);
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body; if (!B || !/^ld/.test(B.kind || '')) return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: (ldD(id) || {}).name || id, nat: '', team: '' };
  const foot = '<div class="fd-foot">Simulated in Chequered Decades — The Ladder.</div>';
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'ldnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>${B.rows && B.rows.length ? `<table class="fd-tab fd-time"><thead><tr><th>LADDER</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th>${B.noPts ? '' : '<th>PTS</th>'}<th class="l">DECLARATION</th></tr></thead><tbody>${B.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>${B.noPts ? '' : `<td><b>${r.P}</b></td>`}<td class="l">${esc(r.t)}</td></tr>`; }).join('')}</tbody></table>` : ''}`);
  const h = B.hst, bef = new Map(h.rows.map(r => [r.id, r]));
  if (h.st === 5 && h.ex && h.ex.fin) {      // the Grand Finale: a classification without points
    const f = h.ex.fin, seg = k => ((h.ex.seg || {})[k] || []), sg = id => seg('seg1').some(x => x.id === id) ? 1 : 2, av = id => { const x = seg('seg' + sg(id)).find(y => y.id === id); return x && x.avg != null ? fmtTime(x.avg) : ''; };
    const ord = ldFinOrd(h);
    return page('The Ladder - Grand Finale Classification', `<table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>SEGMENT</th><th>AVERAGE</th><th class="l">RESULT</th></tr></thead><tbody>${ord.map((id, i) => { const x = E(id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td>${sg(id)}</td><td>${av(id)}</td><td class="l">${i === 0 ? 'CHAMPION - WON THE 1V1' : i === 1 ? 'RUNNER-UP - LOST THE 1V1' : 'ELIMINATED IN SEGMENT ' + sg(id)}</td></tr>`; }).join('')}</tbody></table><div class="fd-pens"><h4>FORMAT</h4><div>Three sessions, each a third of the race distance. Segments 1 and 2: the best average lap goes through. Segment 3: a 1v1 in 100% equalized cars; the better average lap is World Champion. No points are awarded in the Grand Finale.</div></div>`);
  }
  return page(`The Ladder - Classification after Round ${h.round}`, `<table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>RACE</th><th class="l">LADDER SCORING</th><th>BEFORE</th><th>AFTER</th><th class="l">STATUS</th></tr></thead><tbody>${B.order.map((id, i) => { const x = E(id), r = bef.get(id), o = B.outAt[id]; return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td>${r ? (r.out ? 'DNF' : r.pos != null ? 'P' + r.pos : '') : ''}</td><td class="l">${r ? esc(r.parts.map(p => `${p[0]} ${p[1] >= 0 ? '+' : ''}${p[1]}`).join('; ')) : ''}</td><td>${r ? r.before : ''}</td><td><b>${ldR1(B.P[id])}</b></td><td class="l">${B.fin && B.fin[0] === id ? 'CHAMPION' : B.st[id] === 'in' ? 'ON THE LADDER' : esc((ldSpoilOff() ? 'OUT - ' : 'SPOILER - ') + (o ? o.how : ''))}</td></tr>`; }).join('')}</tbody></table><div class="fd-pens"><h4>SCORING</h4><div>All sessions are classified on best average lap. Stage 1 Mass Points Scramble: two sessions, each 2N for P1, -2 a place, DNF 0. Stage 2 Risk Challenge: ranked inside each track, N = the drivers on that track (Low N/-1/DNF +1; Medium 2N/-4, bottom half 0; High 4N/-8, DNF = last place; last place and DNF cost at least ${LD_LOSS * 100}% of the driver's points, the other minus places their share of that), floor 0. Stage 3 Apex Guard &amp; Attack: Guard Defense ${LD_GUARD}-point duels, Attack Raids for 50% of the target's points, every duel winner topped up to at least ${LD_WIN}, the Losers' Scramble 100/98/96... Stage 4 Points Hunter: two sessions; in each the top half take 20% of the points of the bottom half (1st from the highest total, 2nd from the next, and so on). The lowest totals are eliminated at the end of Stages 1 to 3, step by step down to ${LD_S4} drivers, drivers who don't come back this season first; the best Spoiler of Stage 3 comes back as the wildcard; after Stage 4 the top 6 go to the Grand Finale. The fastest Spoiler of a round earns his team the constructors' points of sixth place.${h.ex && h.ex.sp ? ` This round: ${ldNm(h.ex.sp.id)} (${h.ex.sp.v}).` : ''} ${h.el && h.el.length ? 'Eliminated this round: ' + h.el.map(ldNm).join(', ') + '.' : ''}</div></div>`);
}; })(docPaper);

// ---------- a Ladder season: no qualifying, every other format and game mode off ----------
// No qualifying on a Ladder weekend: practice goes straight to the session screen, and every session's grid is set
// by the Ladder standings (Spoilers and guests behind).
A.toquali = (function (prev) { return function (q) {
  if (!WK || !WK.ld || !ldOn()) return prev.apply(this, arguments);
  fmtGridBy(ldOrder(), (a, b) => ldProjS(b.d.id) - ldProjS(a.d.id));
  WK.ldNoQ = true; WK.stage = 'grid';
  if (q !== true) { render(); window.scrollTo(0, 0); }
}; })(A.toquali);
// the Lottery Draw would clash with The Ladder: it is paused while The Ladder runs and comes back in the first season without it
function ldModesOff() {
  const keep = G.ldKeep || { lot: false };
  if (G.lot && G.lot.on) { keep.lot = true; G.lot.on = false; if (G.lot.opt) G.lot.opt.on = false; }
  G.ldKeep = keep;
}
function ldModesBack() {
  const K = G.ldKeep; if (!K) return; delete G.ldKeep;
  if (K.lot && G.lot) { G.lot.on = true; if (G.lot.opt) G.lot.opt.on = true; }
}
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.ld; const r = prev.apply(this, arguments);
  if (on) ldModesOff(); else ldModesBack();
  autosave(); return r;
}; })(A.sprdone);
// the season planner: the other formats are locked while The Ladder is on
fmtPlannerBlock('ld', '🪜 The Ladder is on: every round is a Ladder round');
A.ldtog = (function (prev) { return function () {
  prev.apply(this, arguments);
  if (SPRP.ld && G) { sprClearAll(); render(); }
}; })(A.ldtog);
// HQ: the weekend-format pickers and the clashing game-mode settings are locked during a Ladder season
fmtWholeSeason(ldOn, 'The Ladder', 'The Lottery Draw is paused while The Ladder runs');

// ---------- FIA documents: a timing sheet for every Ladder session (each timed lap, the average, the gap, what it scored) ----------
// what each driver's result in a session means: a note (role) and a status (points or outcome)
function ldSessNote(W, t, rows) {
  const L = G.ladder, act = new Set(ldActive().concat(Object.keys(L.outAt || {}).filter(id => (L.outAt[id] || {}).round === W.r + 1))), note = {}, st = {}, cls = ldCls(rows), on = rows.filter(r => act.has(r.id));
  const pts = v => (v > 0 ? '+' : '') + ldR1(v) + ' PTS';
  rows.forEach(r => { if (!act.has(r.id)) { note[r.id] = L.pool.includes(r.id) ? 'SPOILER' : 'GUEST'; st[r.id] = ''; } });
  if (t === 's1a' || t === 's1b') { const N = on.length; on.forEach(r => { const k = ldSessPos(rows, r.id); st[r.id] = r.out ? 'DNF · 0 PTS' : pts(Math.max(0, 2 * N - 2 * (k - 1))); }); }
  if (LD_RT.includes(t)) { const k = LD_RT.indexOf(t), n = rows.length, P = ldRiskPts(k, n), B0 = (W.acc || {}).before || {}; rows.forEach(r => { note[r.id] = LD_RISK[k].n.toUpperCase(); const j = cls.indexOf(r), v = ldRiskVal(k, n, r.out ? P.dnf : P.pos[j], B0[r.id]); st[r.id] = (r.out ? 'DNF · ' : '') + pts(v); }); }
  const EX = (W.acc && W.acc.ex) || {};
  if (t === 'gd' && EX.gd) EX.gd.forEach((m, i) => { const l = m.w === m.g ? m.c : m.g; note[m.g] = `GD${i + 1} GUARD v ${ldCd(m.c)}`; note[m.c] = `GD${i + 1} CHALLENGER v ${ldCd(m.g)}`; st[m.w] = `WINS +${m.won ?? m.amt} PTS`; st[l] = `LOSES −${m.amt} PTS`; });
  if (t === 'ar' && EX.ar) EX.ar.forEach((m, i) => { const l = m.w === m.a ? m.t : m.a; note[m.a] = `AR${i + 1} ATTACKER → ${ldCd(m.t)} (STAKE ${m.stake})`; note[m.t] = `AR${i + 1} TARGET ← ${ldCd(m.a)}`; st[m.w] = `WINS +${m.won ?? m.amt} PTS`; st[l] = `LOSES −${m.amt} PTS`; });
  if (t === 'scr') { let j = 0; ldCls(on).forEach(r => { st[r.id] = pts(Math.max(0, 100 - 2 * j)); j++; }); on.filter(r => r.out).forEach(r => st[r.id] = 'DNF · 0 PTS'); }
  if ((t === 'ph1' || t === 'ph2') && EX.hunt) {
    const Hh = EX.hunt.find(h => h.s === (t === 'ph1' ? 1 : 2));
    if (Hh) { Hh.pairs.forEach(m => { note[m.w] = 'HUNTER → ' + ldCd(m.l); note[m.l] = 'PREY ← ' + ldCd(m.w); st[m.w] = '+' + m.amt + ' PTS'; st[m.l] = '−' + m.amt + ' PTS'; }); if (Hh.mid) { note[Hh.mid] = 'MIDDLE PLACE'; st[Hh.mid] = 'SAFE'; } }
  }
  if (t === 'seg1' || t === 'seg2') rows.forEach((r, i) => { st[r.id] = i === 0 && !r.out ? 'TO THE 1V1' : 'ELIMINATED'; });
  if (t === 'seg3') rows.forEach((r, i) => { st[r.id] = i === 0 ? 'WORLD CHAMPION' : 'RUNNER-UP'; });
  return { note, st };
}
const LD_RULE = {
  s1: N => `Mass Points Scramble session. Best average lap; P1 scores 2N = ${2 * N}, then 2 fewer a place; a retirement scores 0. Spoilers take places but score nothing.`,
  risk: (k, n) => `${LD_RISK[k].n} Track, N = ${n}. Best average lap. ${ldRiskTxt(k, n)} Totals cannot drop below 0.`,
  gd: () => `Guard Defense duels. Each duel is decided on the two drivers' average lap; the winner takes ${LD_GUARD} points from the loser (no more than the loser has) and is topped up to ${LD_WIN}.`,
  ar: () => `Attack Raid duels. Each duel is decided on the two drivers' average lap; the winner takes 50% of the target's points from the loser (no more than the loser has) and is topped up to at least ${LD_WIN}.`,
  scr: () => `Losers' Scramble. Best average lap; the Ladder drivers score 100, 98, 96 ... in order; a retirement scores 0. Spoilers take places but score nothing.`,
  ph: s => `Points Hunter, session ${s}. Best average lap. The top half of the Ladder drivers each take 20% of the points of one bottom-half driver: the 1st-placed hunter from the prey with the highest total, the 2nd from the next highest, and so on${s === 2 ? ' (on the totals after Session 1)' : ''}.`,
  seg: s => `Grand Finale, Segment ${s}. Best average lap; the fastest goes through to the 1v1. No points are awarded in the Grand Finale.`,
  seg3: () => `Grand Finale, Segment 3: the 1v1 in 100% equalized cars. The better average lap is World Champion. No points are awarded.`
};
function ldDocsSess() {
  const W = WK.ld, have = k => docState().list.some(d => d.key === k); if (!W || !W.seq || !W.sres) return;
  const sc = docSched(WK).race;
  W.seq.forEach(({ t }, i) => {
    const rows = W.sres[t]; if (!rows || !rows.length || have('lds_' + t)) return;
    const { note, st } = ldSessNote(W, t, rows), n = rows.length;
    const rule = t === 's1a' || t === 's1b' ? LD_RULE.s1(rows.filter(r => !note[r.id]).length) : LD_RT.includes(t) ? LD_RULE.risk(LD_RT.indexOf(t), n) : t === 'ph1' || t === 'ph2' ? LD_RULE.ph(t === 'ph1' ? 1 : 2) : t === 'seg1' || t === 'seg2' ? LD_RULE.seg(t === 'seg1' ? 1 : 2) : LD_RULE[t] ? LD_RULE[t]() : '';
    const end = sc[1] + Math.round(((W.sesEnd || {})[t] || 0) / 60) + rint(3, 8);
    docAdd('lds_' + t, `The Ladder - ${LD_SN[t]} Classification`, 'Timing Sheet', sc[0], end, { kind: 'ldses', label: `${LD_SN[t]} - Session Classification`, rows: JSON.parse(JSON.stringify(rows)), note, st, laps: (W.sesLaps || {})[t] || ldSessLaps(W, t), rule });
  });
}
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body; if (!B || B.kind !== 'ldses') return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: (ldD(id) || {}).name || id, nat: '', team: '' };
  const nT = Math.max(1, (B.laps || 2) - 1), PER = 7, lines = Math.ceil(nT / PER), lead = B.rows.find(r => !r.out && r.avg != null) || B.rows[0], full = Math.max(...B.rows.map(r => r.done || 0));
  const tr = (r, i) => {
    const x = E(r.id), tl = r.tl || [], sp = lines > 1 ? ` rowspan="${lines}"` : '';
    const lc = j => { const v = tl[j], f = (r.tf || [])[j]; return j >= nT ? '<td class="fd-lap"></td>' : `<td class="fd-lap${f === 'p' ? ' fd-neu' : f === 'd' ? ' fd-del' : ''}">${v == null ? '' : `<small>${j + 1}</small>${docLap(Math.abs(v))}`}${f === 'p' ? '<sup>P</sup>' : f === 'd' ? '<sup>D</sup>' : ''}</td>`; };
    const gap = r === lead || r.avg == null || lead.avg == null || r.out ? '' : (r.done || 0) < full ? `${full - r.done} LAP${full - r.done > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
    const nt = (B.note || {})[r.id] || '', st = (B.st || {})[r.id] || '';
    const head = `<td${sp}>${r.out ? 'DNF' : i + 1}</td><td${sp}><b>${x.no}</b></td><td class="l ld-dn2"${sp}><b>${esc(docName(x.name))}</b><small>${esc(x.team)}</small></td><td${sp}>${docFlag(x.nat)}</td><td${sp}><b>${r.avg != null ? docLap(r.avg) : ''}</b></td><td${sp}>${gap}</td><td class="l ld-rs"${sp}>${nt ? `<small>${esc(nt)}</small>` : ''}<b>${esc(st)}</b></td>`;
    let out = '';
    for (let k = 0; k < lines; k++) { const cells = Array.from({ length: PER }, (_, q) => lc(k * PER + q)).join(''); out += k === 0 ? `<tr class="fd-l1">${head}${cells}</tr>` : `<tr class="fd-l2">${cells}</tr>`; }
    return out;
  };
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.label)}<table class="fd-tab fd-time fd-rt ld-ses"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th>AVERAGE</th><th>GAP</th><th class="l">RESULT</th><th colspan="${PER}" class="fd-lapsh">TIMED LAPS 1-${nT}${lines > 1 ? ` (${PER} A LINE)` : ''}</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table><div class="fd-pens"><h4>RULES</h4><div>${esc(B.rule || '')} The standing-start lap is not timed. Laps with a pit stop (P) and laps deleted for track limits (D) do not count towards the average; a retirement (DNF) is classified last.</div></div><div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — The Ladder.</div></div>`;
}; })(docPaper);
