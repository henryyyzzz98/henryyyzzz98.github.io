// ===================== The Ladder (a season-long championship format, switched on in the Season Planner) =====================
// Replaces the normal championship: a 4-stage survival ladder. Stage 1 Three-Risk Tracks (risk multipliers, DNF
// deductions) · Stage 2 Ladder Storm (reverse grid for the top 6, secret wagers) · Stage 3 Guard Arena and Balanced Snake
// Pairing (cross-team pairs, anchors) · Stage 4 the "Brain King" Finale (Maze Forest, Shadow Shape, the 1v1 Showdown).
// Drivers knocked off the Ladder become Spoilers: they keep racing, score nothing and block the positions they take.
const LD_B = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const LD_RISK = [{ k: 'low', n: 'Low-Risk', m: 1.0, wet: 0, K: 0.05, ic: '🟢' }, { k: 'med', n: 'Medium-Risk', m: 1.8, wet: 0.4, K: 0.15, ic: '🟡' }, { k: 'high', n: 'High-Risk', m: 3.0, wet: 1.0, K: 0.30, ic: '🔴' }];
const LD_TIER = { t10: { n: 'Top 10', max: 10, w: 0.5, l: 0.5 }, t6: { n: 'Top 6', max: 6, w: 1.2, l: 1.0 }, t3: { n: 'Podium', max: 3, w: 2.5, l: 1.5 }, t1: { n: 'Race Win', max: 1, w: 4.0, l: 2.0 } };
const LD_STN = { 1: 'Three-Risk Tracks', 2: 'Ladder Storm', 3: 'Guard Arena & Snake Pairing', 4: 'Brain King Finale' };
const LD_SUBN = { arena: 'Guard Arena', snake: 'Balanced Snake Pairing', both: 'Guard Arena (first half) + Snake Pairing (second half)', maze: 'Maze Forest', shadow: 'Shadow Shape', show: 'Hair-Trigger 1v1 Showdown', all: 'Maze Forest → Shadow Shape → 1v1 Showdown' };
const LD_COMM = {
  risk: ['[RISK GAMBLE] {driver} has locked into the 3.0x High-Risk Track! With driver aids banned and heavy mechanical penalties active, it is all or nothing!', '[CONSERVATIVE PLAY] Ladder leader {driver} opts for the 1.0x Low-Risk Track, refusing to give rivals any opening on a treacherous circuit.', '[HIGH-RISK DISASTER] Catastrophe! {driver} retires while running the 3.0x High-Risk Track, losing {penalty_pts} Ladder Points and plummeting down the standings!'],
  storm: ['[LADDER STORM] Pre-qualifying secret wagers revealed: {driver} has staked {wager_pts} points on finishing inside {bet_tier}!', '[WAGER PAYOUT] Sensational drive! {driver} delivers on their {bet_tier} wager, surging up the Ladder with +{gain_pts} bonus points!', '[WAGER BUST] Heartbreak! {driver} falls short of their {bet_tier} target, scoring zero and forfeiting {loss_pts} Ladder Points!'],
  s3: ['[GUARD ARENA] Constructor allegiances are shattered! {guard_1} and {guard_2} team up as Ladder Guards to defend against challengers {chal_1} & {chal_2}!', '[UPSET VICTORY] Giant-killing performance! {chal_1} and {chal_2} outscore the Guards in tandem and steal 15% of their Ladder Points!', '[BALANCED SNAKE PAIRING] The brutal snake pairing is live: Ladder leader {leader} is tethered to bottom-ranked {anchor}, with pit windows locked within 3 laps!', '[ANCHOR PENALTY] {anchor} has crashed out! Leader {leader} is hit with the Solo Pressure Debuff and must now carry the squad alone!'],
  fin: ['[FINALE: MAZE FOREST] Total radio and pit-board blackout! The six finalists must rely purely on instinct and dashboard telemetry to call their pit stops!', '[FINALE: SHADOW SHAPE] Track position means nothing in this round—only the fastest average clean-lap pace excluding pit laps will advance!', '[GRAND FINAL: HAIR-TRIGGER 1V1] Two 100% equalized spec cars sit on the grid! {finalist_1} versus {finalist_2} in a winner-take-all 1v1 duel for the World Championship!'],
  wx: ['[RAIN STORM MULTIPLIER] Wet weather hits the circuit! Dynamic rain multipliers are active, boosting the High-Risk Track payout to a massive 4.0x!', '[OPEN-COCKPIT VISIBILITY LOSS] Torrential spray is blinding {driver} in the open cockpit, causing lap times to drop every 10 laps!', '[SAFETY CAR PIT LOCK] Safety Car deployed! Drivers on Medium and High-Risk Tracks are banned from pitting for the first 2 laps!', '[SAFETY CAR FINISH] The race finishes behind the Safety Car—successful wagers are settled at 75% payout!', '[RED FLAG TERMINATION] Red flag thrown and the race will not resume! At {completion_pct}% distance, points and wagers settle at {settlement_ratio}%!', '[FINALE RED FLAG MANDATE] The 1v1 Grand Final cannot end under a red flag! Racing will resume once conditions clear until at least 80% of the distance is completed!'],
  spoil: ['[SPOILER BOUNTY] {driver} finishes ahead of every Spoiler and lands the {bet_tier} wager — a +10% Bounty Bonus!', '[GIANT-KILLER BLOCK] Spoiler {spoiler} wrecks {driver}\'s {bet_tier} wager — without the Spoilers ahead, it would have paid!']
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
// ---------- the season plan: any number of rounds ----------
function ldPlan(N) {
  const out = [];
  if (N < 1) return out;
  const s4 = N <= 8 ? 1 : 3; let s1, s2, s3; const rem = Math.max(0, N - s4);
  if (N < 6) { s2 = 0; s1 = Math.max(1, Math.round(rem * 0.5)); s3 = Math.max(0, rem - s1); }
  else { s1 = Math.max(1, Math.round(rem * 0.35)); s2 = Math.max(1, Math.round(rem * 0.35)); s3 = rem - s1 - s2; }
  for (let i = 0; i < s1; i++) out.push({ st: 1, sub: '', last: i === s1 - 1 });
  for (let i = 0; i < s2; i++) out.push({ st: 2, sub: '', last: i === s2 - 1 });
  const ga = s3 === 1 ? 0 : Math.ceil(s3 / 2);
  for (let i = 0; i < s3; i++) out.push({ st: 3, sub: s3 === 1 ? 'both' : i < ga ? 'arena' : 'snake', last: i === s3 - 1 });
  if (s4 === 1) out.push({ st: 4, sub: 'all', last: true }); else ['maze', 'shadow', 'show'].forEach((s, i) => out.push({ st: 4, sub: s, last: i === 2 }));
  return out.slice(0, N);
}
const ldStageCount = (plan, st) => plan.filter(p => p.st === st).length;
// ---------- seeding ----------
function ldCarAvg(t) { let p = 80; try { p = teamPower(G, t) || 80; } catch (e) { } return ((t.aero || 80) + (t.chassis || 80) + p) / 3; }
function ldRelPow(t) { let p = 80; try { p = teamPower(G, t) || 80; } catch (e) { } return ((t.rel || 80) + p) / 2; }
function ldRating(d) {
  const t = G.teams[d.team] || {};
  return G.year >= 1966 ? 0.25 * d.pace + 0.20 * d.craft + 0.20 * d.cons + 0.15 * d.tyre + 0.10 * d.wet + 0.10 * ldCarAvg(t)
    : 0.25 * d.pace + 0.20 * d.craft + 0.20 * d.cons + 0.10 * d.tyre + 0.15 * d.wet + 0.10 * ldRelPow(t);
}
function ldInit() {
  if (!ldOn()) return null;
  if (G.ladder && G.ladder.year === G.year) return G.ladder;
  const pool = Object.values(G.drivers).filter(d => d.team && !d.retired && d.crOut !== G.year).map(d => d.id);   // contracted drivers with a seat under the entry rules
  const L = { year: G.year, plan: ldPlan(G.cal.length), pool, P: {}, rating: {}, P0: {}, st: {}, outAt: {}, hist: [], comm: [], snake: {}, fin: null, out4: [], defer: null };
  G.ladder = L;
  pool.forEach(ldSeed); ldElimPlan(L);
  ldSay('fin', null, null, null, `🪜 The Ladder ${G.year}: ${pool.length} drivers seeded across six dimensions. ${L.plan.length} rounds — Stage 1 ×${ldStageCount(L.plan, 1)}, Stage 2 ×${ldStageCount(L.plan, 2)}, Stage 3 ×${ldStageCount(L.plan, 3)}, Stage 4 ×${ldStageCount(L.plan, 4)}.`);
  return L;
}
// seeding a driver onto the Ladder (the championship table shows Ladder points: P0 to start)
function ldSeed(id) { const L = G.ladder, d = ldD(id); if (!d) return; if (!L.pool.includes(id)) L.pool.push(id); const r = ldRating(d); L.rating[id] = ldR1(r); L.P0[id] = Math.max(10, Math.round((r - 50) * 2)); L.P[id] = L.P0[id]; L.st[id] = 'in'; d.pts = L.P[id]; }
function ldElimPlan(L) { const A0 = L.pool.length, total = Math.max(0, A0 - 12), has2 = ldStageCount(L.plan, 2) > 0; L.elim = { 1: has2 ? Math.ceil(total / 2) : total, 2: has2 ? total - Math.ceil(total / 2) : 0 }; }
// keep every driver's championship points equal to their Ladder points; the race's points become the Ladder change
function ldSyncPts(G0, wk) {
  const L = G0.ladder, s = G0.results[G0.results.length - 1], hst = L.hist[L.hist.length - 1];
  const dl = new Map(hst ? hst.rows.map(r => [r.id, ldR1(r.after - r.before)]) : []);
  if (s) s.rows.forEach(r => { const D = G0.drivers[r.id]; if (!D) return; const v = dl.get(r.id) || 0; r.pts = v; if (D.res && D.res.length) D.res[D.res.length - 1] = v; r.ldOn = L.st[r.id] === 'in' || dl.has(r.id); });
  Object.values(G0.drivers).forEach(D => { if (L.P[D.id] != null) D.pts = ldR1(L.P[D.id]); else if (s && s.rows.some(r => r.id === D.id)) D.pts = 0; });
  if (hst) { hst.Psnap = Object.assign({}, L.P); hst.ord = ldOrder(); }
}
function ldJoin(ids) {
  const L = G.ladder; if (!L || !WK || !WK.ld && !L.plan[G.round] || (L.plan[G.round] || {}).st !== 1) return;
  const src = ids || WK.entries.map(e => e.d.id), add = src.filter(id => !L.pool.includes(id) && G.drivers[id]);
  if (!add.length) return; add.forEach(id => { ldSeed(id); (L.joined = L.joined || {})[id] = G.round + 1; }); ldElimPlan(L);
}
const ldActive = () => { const L = G.ladder; return L ? L.pool.filter(id => L.st[id] === 'in') : []; };
const ldRankIds = () => { const L = G.ladder; return ldActive().sort((a, b) => L.P[b] - L.P[a] || L.rating[b] - L.rating[a]); };
// the classification order: the Finale, then the active drivers by points, then the eliminated (latest first)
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
// ---------- the season planner: a whole-season toggle ----------
viewSprintPlanner = (function (prev) { return function () {
  const h = prev.apply(this, arguments);
  if (!G || !G.timeline) return h;
  if (SPRP.ld == null) SPRP.ld = !!(G.cr && (G.cr.ladder === G.year || G.cr.ladder === G.year - 1));   // a Ladder season carries on into the next one unless switched off
  const P = ldPlan(G.cal.length), chips = P.map((p, i) => `<span class="ld-chip s${p.st}" title="Round ${i + 1}: Stage ${p.st}${p.sub ? ' · ' + LD_SUBN[p.sub] : ''}">R${i + 1}<small>S${p.st}${p.sub ? ' ' + LD_SUBN[p.sub].split(' ')[0] : ''}</small></span>`).join('');
  const card = `<div class="ld-plan ${SPRP.ld ? 'on' : ''}"><div class="ld-ph"><b>🪜 The Ladder</b><span class="dk-mut">a season-long survival ladder that replaces the championship</span><span class="sp"></span><button class="${SPRP.ld ? 'pri' : ''}" data-a="ldtog">${SPRP.ld ? '✓ The Ladder is ON' : 'Turn The Ladder on'}</button></div>${SPRP.ld ? `<div class="dk-mut small">Every round runs as a standard Grand Prix (the round formats below are ignored). Stage 1 Three-Risk Tracks → Stage 2 Ladder Storm → Stage 3 Guard Arena &amp; Snake Pairing → Stage 4 Brain King Finale. ${ldSpoilOff() ? 'Knocked-out drivers are out for the rest of the season.' : 'Knocked-out drivers keep racing as Spoilers.'}</div><div class="ld-chips">${chips}</div><div class="ld-oo">${(G.cr || {}).oneoff === 'ban' ? '✓ One-off entries &amp; stand-ins are <b>banned</b>: the season line-up races every round.' : '⚠️ One-off entries &amp; stand-ins are allowed: new names can appear round by round.'} <button class="sm" data-a="ldoo">${(G.cr || {}).oneoff === 'ban' ? 'Allow them' : 'Ban them (recommended)'}</button></div><div class="ld-oo">${ldSpoilOff() ? '🚪 Spoiler pool <b>off</b>: an eliminated driver is out for the rest of the season and their car sits out.' : '🎭 Spoiler pool <b>on</b>: eliminated drivers keep racing as Spoilers (no Ladder points, but they block positions).'} <button class="sm" data-a="ldsp">${ldSpoilOff() ? 'Turn the Spoiler pool on' : 'Turn the Spoiler pool off'}</button></div>` : ''}</div>`;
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
  autosave();   // the Ladder choice is part of the save straight away
  return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function (i) {
  if (ldOn() && G.ladder) { const p = G.ladder.plan[i]; if (p) return { k: 'ld', ic: '🪜', s: 'S' + p.st, l: `The Ladder · Stage ${p.st} · ${p.sub ? LD_SUBN[p.sub] : LD_STN[p.st]}` }; }
  return prev.apply(this, arguments);
}; })(rdFmt);

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (WK && ldOn()) {
    const L = ldInit(), p = L.plan[G.round];
    // every driver on the round's entry list is on the Ladder while Stage 1 runs (one-offs, privateers and stand-ins
    // included): a first-time entrant is seeded at P0 when they first appear; from Stage 2 the Ladder is closed
    if (p && p.st === 1) ldJoin();
    if ((G.cr || {}).oneoff === 'ban' && !L.hist.length && !L.lineFix) { L.lineFix = 1; const ent = new Set(WK.entries.map(e => e.d.id)); L.pool.filter(id => !ent.has(id)).forEach(id => { L.pool = L.pool.filter(x => x !== id); delete L.st[id]; delete L.P[id]; delete L.P0[id]; if (ldD(id)) ldD(id).pts = 0; }); L.joined = {}; ldElimPlan(L); }
    if (p) {
      WK.ld = { r: G.round, st: p.st, sub: p.sub, last: p.last, risk: {}, wager: {}, maze: {}, lockR: false, lockW: false, res: null };
      if (p.st === 3) ldPairs3(WK.ld);
      if (p.st === 4) ldStartFinale(WK.ld);
    }
  }
  return r;
}; })(startWeekend);
const ldMine = id => { const e = WK && WK.entries.find(x => x.d.id === id); return !!(e && isMine(e)); };
const ldEntered = id => !!(WK && WK.entries.some(e => e.d.id === id));
// the elimination zone at the end of the current stage
function ldZone() {
  const L = G.ladder, W = WK && WK.ld; if (!W) return null;
  const k = W.st === 1 ? L.elim[1] : W.st === 2 ? L.elim[2] : 0; if (!k) return null;
  const r = ldRankIds(); if (r.length <= k) return null;
  return { k, top: L.P[r[r.length - k]], ids: r.slice(-k) };
}
function ldInDanger(id) { const z = ldZone(); if (!z) return false; return z.ids.includes(id) || G.ladder.P[id] - z.top <= 15; }
function ldAiRisk(id) {
  const W = WK && WK.ld; if (W && W.aiR && W.aiR[id] != null) return W.aiR[id];
  const v = ldAiRisk0(id); if (W) (W.aiR = W.aiR || {})[id] = v; return v;
}
function ldAiRisk0(id) {
  const d = ldD(id), t = G.teams[d.team] || {}, L = G.ladder, r = ldRankIds();
  let s = 0.4 * d.pace + 0.3 * (t.rel || 80) + 0.3 * d.craft + (Math.random() * 20 - 10);
  if (ldInDanger(id)) s += 18;
  const i = r.indexOf(id); if (i >= 0 && i < 3 && r[3] && L.P[id] - L.P[r[3]] > 25) s -= 15;
  return s >= 82 ? 2 : s >= 65 ? 1 : 0;
}
function ldProj(id) {   // a projected finish: driver + car among the entries
  const sc = e => e.d.pace * 0.6 + ldCarAvg(e.t) * 0.4, all = WK.entries.slice().sort((a, b) => sc(b) - sc(a));
  return all.findIndex(e => e.d.id === id) + 1;
}
function ldAiWager(id) {
  const P = G.ladder.P[id], pj = ldProj(id);
  if (ldInDanger(id)) return { tier: pj <= 4 ? 't3' : 't6', ratio: 0.25 };
  const tier = pj <= 1 ? 't3' : pj <= 3 ? 't6' : 't10';
  return { tier, ratio: 0.10 + Math.random() * 0.05 };
}
function ldLockWagers() {
  const W = WK.ld; if (!W || W.st !== 2 || W.lockW) return; W.lockW = true;
  ldActive().filter(ldEntered).forEach(id => {
    const P = G.ladder.P[id], mine = ldMine(id) && W.wager[id] && W.wager[id].tier;
    const x = mine ? W.wager[id] : ldAiWager(id);
    W.wager[id] = { tier: x.tier, ratio: x.ratio, W: ldR1(P * Math.min(0.25, x.ratio)), by: mine ? 'you' : 'AI' };
  });
}
function ldLockRisk() {
  const W = WK.ld; if (!W || W.st !== 1 || W.lockR) return; W.lockR = true;
  // each track takes at most a third of the drivers: your calls first, then the AI in Ladder order (leader first);
  // a driver whose track is full drops to the nearest track with room (lower risk first)
  const ids = ldRankIds().filter(ldEntered), cap = ldRiskCap(ids.length), cnt = [0, 0, 0], mine = id => ldMine(id) && W.risk[id] != null && W.riskBy && W.riskBy[id];
  ids.filter(mine).forEach(id => cnt[W.risk[id]]++);
  W.riskMoved = {};
  ids.filter(id => !mine(id)).forEach(id => {
    const want = ldAiRisk(id); let got = want;
    if (cnt[want] >= cap) { const alt = [want - 1, want + 1, want - 2, want + 2].filter(x => x >= 0 && x <= 2 && cnt[x] < cap); got = alt.length ? alt[0] : want; if (got !== want) W.riskMoved[id] = want; }
    W.risk[id] = got; cnt[got]++;
  });
  W.riskCap = cap;
}
const ldRiskCap = n => Math.ceil(n / 3);
// how many places are left on each track for your call (before the lock)
function ldRiskLeft() { const W = WK.ld, ids = ldActive().filter(ldEntered), cap = ldRiskCap(ids.length), c = [0, 0, 0]; ids.forEach(id => { if (ldMine(id) && W.riskBy && W.riskBy[id]) c[W.risk[id]]++; }); return { cap, c }; }
// the wager locks before qualifying
A.toquali = (function (prev) { return function () { if (WK && WK.ld) ldLockWagers(); return prev.apply(this, arguments); }; })(A.toquali);
// Stage 3: Guard Arena pairs and Snake pairs
function ldPairs3(W) {
  const r = ldRankIds(), n = r.length, g = Math.min(3, Math.floor(n / 4));
  W.arena = []; for (let i = 0; i < g; i++) W.arena.push({ g: [r[i], r[2 * g - 1 - i]], c: [r[2 * g + i], r[4 * g - 1 - i]] });
  W.standby = r.slice(4 * g);
  W.snake = []; for (let i = 0; i < Math.floor(n / 2); i++) W.snake.push([r[i], r[n - 1 - i]]);
  if (n % 2) W.snake.push([r[Math.floor(n / 2)]]);
}
// Stage 4: points compression on the first Finale round
function ldStartFinale(W) {
  const L = G.ladder;
  if (!L.comp) {
    const r = ldRankIds(), top = r.slice(0, 6), avg = top.reduce((s, id) => s + L.P[id], 0) / Math.max(1, top.length);
    r.slice(6).forEach(id => ldOut(id, 3, 'Did not make the Finale'));
    L.comp = {}; top.forEach(id => { L.comp[id] = [L.P[id], 50 + Math.round((L.P[id] - avg) * 0.4)]; L.P[id] = L.comp[id][1]; if (ldD(id)) ldD(id).pts = L.P[id]; });
  }
  W.fin = ldActive().slice();
}
function ldOut(id, st, how) { const L = G.ladder; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { k: (L.hist.length + 1) * 100 + Object.keys(L.outAt).length, st, round: G.round + 1, how }; }
// your decisions
A.lddec = el => {
  const W = WK.ld, id = el.dataset.d, k = el.dataset.k, v = el.dataset.v;
  if (k === 'risk' && !W.lockR) { W.risk[id] = +v; (W.riskBy = W.riskBy || {})[id] = 1; }
  if (k === 'tier' && !W.lockW) W.wager[id] = Object.assign(W.wager[id] || { ratio: 0.15 }, { tier: v });
  if (k === 'stake' && !W.lockW) W.wager[id] = Object.assign(W.wager[id] || { tier: 't6' }, { ratio: +v });
  if (k === 'mlap') W.maze[id] = Object.assign(W.maze[id] || { tyre: null }, { lap: +v });
  if (k === 'mtyre') W.maze[id] = Object.assign(W.maze[id] || { lap: null }, { tyre: v });
  wcKeepScroll(() => { autosave(); render(); });
};

// ---------- the reverse grid (Stage 2): the top 6 on the Ladder start P12 → P7 ----------
function ldRev(grid) {
  if (!WK || !WK.ld || WK.ld.st !== 2 || !Array.isArray(grid)) return grid;
  const top = ldRankIds().filter(id => grid.some(e => e.d.id === id)).slice(0, 6); if (!top.length) return grid;
  const rest = grid.filter(e => !top.includes(e.d.id)), at = Math.min(6, rest.length), mov = top.slice().reverse().map(id => grid.find(e => e.d.id === id));
  return rest.slice(0, at).concat(mov, rest.slice(at));
}
A.togrid = (function (prev) { return function () { const r = prev.apply(this, arguments); if (WK && WK.ld && WK.ld.st === 2 && WK.grid) WK.grid = ldRev(WK.grid); return r; }; })(A.togrid);
if (typeof fiaFormGrid === 'function') fiaFormGrid = (function (prev) { return function () { return ldRev(prev.apply(this, arguments)); }; })(fiaFormGrid);

// ---------- the race ----------
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.ld) return;
  const W = WK.ld; if (W.st === 1) ldJoin(race.cars.map(c => c.d.id)); ldLockRisk(); ldLockWagers();
  race.ld = { st: W.st, sub: W.sub }; race.ldWetLaps = 0; race.ldScLaps = {}; race.ldCP = {};
  const L = G.ladder, era = G.year;
  race.cars.forEach(c => {
    const id = c.d.id; c.ldIn = L.st[id] === 'in';
    c.ldRisk = W.st === 1 && c.ldIn ? (W.risk[id] || 0) : 0;
    c.ldPits = {};
    if (c.ldRisk === 2 && era >= 2011) { c.tyre = c.tyre === 'W' || c.tyre === 'I' ? c.tyre : 'S'; c.used = new Set([c.tyre]); }
  });
  if (W.st === 3) {
    const sn = W.snake || []; race.ldLead = {};
    sn.forEach(p => { if (p.length === 2) { race.ldLead[p[1]] = p[0]; } });
  }
  if (W.st === 4) race.ldFin = (W.fin || []).slice();
  const s = W.st === 1 ? 'Stage 1 · Three-Risk Tracks' : W.st === 2 ? 'Stage 2 · Ladder Storm (secret wagers, the top 6 start P7–P12)' : W.st === 3 ? `Stage 3 · ${LD_SUBN[W.sub]}` : `Stage 4 · ${LD_SUBN[W.sub]}`;
  race.msg(`🪜 The Ladder — Round ${W.r + 1} · ${s}. ${ldActive().length} drivers still on the Ladder; the rest race as Spoilers.`, true);
});
const ldScOn = race => !!(race.sc || race.vsc);
const _ld_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _ld_lapTime.apply(this, arguments);
  if (!this.ld) return lt;
  const id = c.d.id, W = WK.ld, wet = (this.wet || 0) > 0.3;
  if (c.ldRisk === 1) lt *= 1.0012;            // fuel load & tyre wear +15% / one stop fewer
  if (c.ldRisk === 2 && G.year >= 2011) lt *= 1.0018;   // DRS disabled, soft-tyre start
  if (wet && G.year <= 1975 && (c.d.wet || 75) < 70) lt += 0.15;   // open-cockpit spray: 1.5 s every 10 wet laps
  if (this.ldLead) {
    const anc = Object.keys(this.ldLead).find(a => this.ldLead[a] === id), ac = anc && this.cars.find(x => x.d.id === anc);
    if (ac && !ac.out && c.auto && c.dist > ac.dist && c.dist - ac.dist < 1.2 * (this.L / (c.curLT || 90))) lt *= 1.004;   // the escort: 2% less throttle to tow the anchor
    const lead = this.ldLead[id], lc = lead && this.cars.find(x => x.d.id === lead);
    if (lc && !lc.out && lc.dist > c.dist && lc.dist - c.dist < 1.2 * (this.L / (c.curLT || 90))) lt -= 0.15;   // the anchor in the tow
    if (c.ldChain) lt += 0.35;   // the chain DNF debuff: Consistency −10, Tyre Management −8
  }
  if (this.ld.st === 4 && this.ldShow) {   // the 1v1 Showdown: 100% equalized cars
    const pr = this.ldShow; if (pr.includes(id)) { const cs = pr.map(x => { const k = this.cars.find(y => y.d.id === x); return k ? ldCarAvg(k.t) : 80; }), avg = (cs[0] + cs[1]) / 2; lt += (ldCarAvg(c.t) - avg) * 0.08 * (this.track.base || 90) / 90; }
  }
  return lt;
};
const _ld_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.ld) {
    if (this.ld.st === 1 && c.ldRisk >= 1 && this.sc && this.ldScStart != null && this.leaderLap - this.ldScStart < 2 && !(c.out)) { c.pitReq = null; if (c.player) this.msg(`🚫 ${c.d.code}: ${LD_RISK[c.ldRisk].n} Track — no pit stops in the first 2 laps of a Safety Car`, true); return; }
    if (ldMaze(this) && c.player && !c.ldPlanned && !wcEmergency(this, c)) { c.pitReq = null; this.msg(`📵 ${c.d.code}: radio blackout in the Maze Forest — the driver calls the stop`, true); return; }
    c.ldPits[c.laps + 1] = 1; c.ldPits[c.laps + 2] = 1; c.ldPitN = (c.ldPitN || 0) + 1;
    if (this.ldLead && Object.values(this.ldLead).length) { const lead = this.ldLead[c.d.id]; if (lead) { const lc = this.cars.find(x => x.d.id === lead); if (lc && !lc.out) lc.ldTether = c.laps + 3; } }
    if (c.ldTether && c.laps <= c.ldTether) c.ldTether = null;
  }
  return _ld_doPit.apply(this, arguments);
};
const ldMaze = race => race.ld && race.ld.st === 4 && (race.ld.sub === 'maze' || (race.ld.sub === 'all' && !race.ldCP[1]));
const _ld_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  if (this.ld && !c.out) {
    c.ldWetDnf = (this.wet || 0) > 0.3;
    if (this.ldLead && this.ldLead[c.d.id] && /accident|crash|spin|collision|contact|barrier|off/i.test(String(why || ''))) {
      const lc = this.cars.find(x => x.d.id === this.ldLead[c.d.id]); if (lc && !lc.out) { lc.ldChain = true; ldSayRace(this, 's3', 3, { anchor: c.d.name, leader: lc.d.name }); }
    }
  }
  return _ld_retire.apply(this, arguments);
};
hxChain('onLap', (race, c, n) => {
  if (!race.ld || c.out) return;
  const W = WK.ld, lead = race.order().find(x => !x.out);
  if (c === lead) {
    if ((race.wet || 0) > 0.3) race.ldWetLaps++;
    if (ldScOn(race)) race.ldScLaps[n + 1] = 1;
    if (race.sc && race.ldScStart == null) { race.ldScStart = race.leaderLap; if (W.st === 1) ldSayRace(race, 'wx', 2, {}); }
    if (!race.sc) race.ldScStart = null;
    if (!race.ldRain && n >= 4 && race.ldWetLaps / n >= 0.25) { race.ldRain = 1; if (W.st === 1) ldSayRace(race, 'wx', 0, {}); }
    if (!race.ldGog && G.year <= 1975 && race.wet > 0.3 && n >= 10) { race.ldGog = 1; const v = race.cars.find(x => x.ldIn && !x.out && (x.d.wet || 75) < 70); if (v) ldSayRace(race, 'wx', 1, { driver: v.d.name }); }
    if (race.ldLateSc == null && race.laps - n <= 5) race.ldLateSc = 0;
    if (race.laps - n <= 5 && race.sc) race.ldLateSc = 1;
    // checkpoints: a single-round Stage 3 (arena at half distance) and a single-round Finale (thirds)
    if (W.st === 3 && W.sub === 'both' && !race.ldCP.a && n >= Math.floor(race.laps / 2)) { race.ldCP.a = race.order().map(x => ({ id: x.d.id, out: !!x.out })); race.msg('🪜 Half distance: the Guard Arena is settled on these positions; the Snake Pairing runs to the flag', true); }
    if (W.st === 4 && W.sub === 'all') ldFinaleCP(race, n);
  }
  if (n >= 1 && n < race.laps) {
    if (c.ldRisk === 2 && G.year <= 2010 && Math.random() < 0.0016) { race.retire(c, 'Mechanical failure (High-Risk Track: reliability −15)'); return; }
    if (c.ldTether && c.laps >= c.ldTether && !c.pitReq) { c.pitReq = c.tyre; race.msg(`🔗 ${c.d.code} must pit: the anchor stopped 3 laps ago (pit-window tether)`, true); c.ldTether = null; }
    if (ldMaze(race) && c.player) { const P = WK.ld.maze[c.d.id]; if (P && P.lap && c.laps + 1 === P.lap && !c.ldMazeDone) { c.ldMazeDone = 1; c.ldPlanned = 1; c.pitReq = P.tyre || c.tyre; race.msg(`📵 ${c.d.code} calls the stop from the dashboard`, true); } else c.ldPlanned = c.ldPlanned && c.pitReq ? 1 : 0; }
    if (race.ldShow && race.ldShow.includes(c.d.id) && !c.ldPitN && race.laps - n <= 3 && !c.pitReq && (W.sub === 'show')) { c.pitReq = c.tyre; c.ldPlanned = 1; race.msg(`🔧 ${c.d.code}: the Showdown's mandatory stop`, true); }
  }
  if (n === 1 && c === lead) ldRaceIntro(race);
});
function ldFinaleCP(race, n) {
  const W = WK.ld, L1 = Math.floor(race.laps / 3), L2 = Math.floor(2 * race.laps / 3);
  if (!race.ldCP[1] && n >= L1) {
    const ord = race.order().map(x => x.d.id), al = (race.ldFin || []).slice().sort((a, b) => ord.indexOf(a) - ord.indexOf(b));
    race.ldCP[1] = { order: al, out: al.slice(Math.max(2, al.length - 2)) };
    race.ldAlive = al.filter(id => !race.ldCP[1].out.includes(id)); race.ldCP1Lap = n;
    race.msg(`🌲 Maze Forest checkpoint (lap ${n}): ${race.ldCP[1].out.map(ldCd).join(', ')} out of the Finale`, true); ldSayRace(race, 'fin', 1, {});
  }
  if (race.ldCP[1] && !race.ldCP[2] && n >= L2) {
    const al = race.ldAlive.slice(), av = id => ldCleanAvg(race, race.cars.find(x => x.d.id === id), race.ldCP1Lap + 1, n);
    al.sort((a, b) => av(a) - av(b));
    race.ldCP[2] = { order: al, avg: Object.fromEntries(al.map(id => [id, av(id)])), out: al.slice(Math.max(2, al.length - 2)) };
    race.ldShow = al.slice(0, 2);
    race.msg(`👤 Shadow Shape checkpoint (lap ${n}): ${race.ldCP[2].out.map(ldCd).join(', ')} out — ${race.ldShow.map(ldCd).join(' v ')} race on in equalized cars`, true);
    ldSayRace(race, 'fin', 2, { finalist_1: ldNm(race.ldShow[0]), finalist_2: race.ldShow[1] ? ldNm(race.ldShow[1]) : '' });
  }
}
// clean laps: not lap 1, not pit laps, not under the Safety Car
function ldCleanAvg(race, c, from, to) {
  if (!c) return 1e9; const xs = [];
  for (let i = Math.max(2, from || 2); i <= (to || c.laps); i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; if (c.ldPits[i] || race.ldScLaps[i]) continue; xs.push(c.cross[i] - c.cross[i - 1]); }
  if (!xs.length) return 1e9;
  return xs.reduce((a, b) => a + b, 0) / xs.length + (c.out ? 1e6 : 0);
}
function ldRaceIntro(race) {
  const W = WK.ld, L = G.ladder, r = ldRankIds();
  if (W.st === 1) { const hi = r.find(id => W.risk[id] === 2 && ldEntered(id)), lo = r[0] && W.risk[r[0]] === 0 ? r[0] : null; if (hi) ldSayRace(race, 'risk', 0, { driver: ldNm(hi) }); if (lo) ldSayRace(race, 'risk', 1, { driver: ldNm(lo) }); }
  if (W.st === 2) { const big = Object.entries(W.wager).sort((a, b) => b[1].W - a[1].W)[0]; if (big) ldSayRace(race, 'storm', 0, { driver: ldNm(big[0]), wager_pts: big[1].W, bet_tier: LD_TIER[big[1].tier].n }); }
  if (W.st === 3 && (W.sub === 'arena' || W.sub === 'both') && W.arena[0]) ldSayRace(race, 's3', 0, { guard_1: ldNm(W.arena[0].g[0]), guard_2: ldNm(W.arena[0].g[1]), chal_1: ldNm(W.arena[0].c[0]), chal_2: ldNm(W.arena[0].c[1]) });
  if (W.st === 3 && (W.sub === 'snake') && W.snake[0] && W.snake[0][1]) ldSayRace(race, 's3', 2, { leader: ldNm(W.snake[0][0]), anchor: ldNm(W.snake[0][1]) });
  if (W.st === 4 && (W.sub === 'maze' || W.sub === 'all')) ldSayRace(race, 'fin', 0, {});
  if (W.st === 4 && W.sub === 'shadow') ldSayRace(race, 'fin', 1, {});
  if (W.st === 4 && W.sub === 'show' && W.fin.length >= 2) { race.ldShow = W.fin.slice(0, 2); ldSayRace(race, 'fin', 2, { finalist_1: ldNm(W.fin[0]), finalist_2: ldNm(W.fin[1]) }); }
}
// the 1v1 Showdown cars are equalized from the start in a three-round Finale
hxChain('raceInit', race => { if (race.ld && race.ld.st === 4 && race.ld.sub === 'show' && WK.ld.fin && WK.ld.fin.length >= 2) race.ldShow = WK.ld.fin.slice(0, 2); });

// ---------- settlement ----------
function ldCause(c, why) { return /accident|crash|spin|collision|contact|barrier|off|driver/i.test(String(why || '')) ? (c && c.ldWetDnf ? 'wet' : 'dry') : 'mech'; }
const LD_KC = { mech: 0.60, dry: 1.20, wet: 0.85 };
const ldKEra = y => y <= 1969 ? 0.65 : y <= 1999 ? 0.85 : 1.0;
function ldRedBracket(race) {
  const lead = Math.max(...race.cars.map(c => c.laps)), sched = race.laps0 || race.laps, R = race.rtFlag ? Math.min(1, lead / sched) : 1;
  return R < 0.25 ? { R, pts: 0, wag: 0, refund: true, dnf: 0.5, defer: true } : R < 0.5 ? { R, pts: 0.5, wag: 0.5, dnf: 1 } : R < 0.75 ? { R, pts: 0.75, wag: 0.75, dnf: 1 } : { R, pts: 1, wag: 1, dnf: 1 };
}
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try { if (wk && wk.ld && race && !race.sprint && ldOn(G0) && !wk.ld.res) { ldSettle(race, wk); ldSyncPts(G0, wk); } } catch (e) { console.error('ladder', e); }
  return out;
}; })(applyRaceResult);
function ldSettle(race, wk) {
  const W = wk.ld, L = G.ladder, res = race.result, rows = [], el = [], ev = [];
  const B = W.st, RB = ldRedBracket(race), rain = race.ldRain || (race.ldWetLaps / Math.max(1, Math.max(...race.cars.map(c => c.laps)))) >= 0.25;
  const pos = new Map(res.map(r => [r.id, r])), act = ldActive();
  const base = r => !r || r.out ? 0 : r.pos <= 10 ? LD_B[r.pos - 1] : 0.5;
  const consF = id => 1 + ((ldD(id).cons || 75) - 75) / 200;
  if (RB.R < 1) ldSay('wx', 4, { completion_pct: Math.round(RB.R * 100), settlement_ratio: Math.round(RB.pts * 100) });
  // a deferred elimination from a red-flag-voided round
  if (L.defer && !RB.defer) { const d = L.defer; L.defer = null; ldEliminate(d, el); }
  act.forEach(id => {
    const r = pos.get(id), P0 = L.P[id], parts = [];
    if (!r) { const si = wk.entries.find(e => (e.standin || e.d.fiaStandIn) && e.t.id === (ldD(id) || {}).team); rows.push({ id, before: P0, parts: [[si ? `Not entered: stand-in ${si.d.name} drove the car` : 'Did not start', 0]], after: P0 }); return; }
    if (B === 1 || B === 2 || B === 3) {
      const rk = B === 1 ? LD_RISK[W.risk[id] || 0] : LD_RISK[0], M = rk.m + (rain ? rk.wet : 0);
      if (!r.out) { const v = base(r) * M * consF(id) * RB.pts; parts.push([`P${r.pos}${B === 1 ? ` · ${rk.n} ${M.toFixed(1)}x` : ''}`, ldR1(v)]); }
      else if (B === 1) { const kc = ldCause(race.cars.find(c => c.d.id === id), r.out), v = -P0 * rk.K * LD_KC[kc] * ldKEra(G.year) * RB.dnf; parts.push([`DNF (${kc === 'mech' ? 'mechanical' : 'driver error ' + kc}) · ${rk.n}`, ldR1(v)]); if (rk.k === 'high') ev.push(['risk', 2, { driver: ldNm(id), penalty_pts: Math.abs(ldR1(v)) }]); }
    }
    if (B === 2 && W.wager[id]) {
      const w = W.wager[id], T = LD_TIER[w.tier], hit = !r.out && r.pos <= T.max;
      const spoilAhead = res.filter(x => x.pos < r.pos && !act.includes(x.id)).length, aheadAll = res.filter(x => !act.includes(x.id) && !x.out).every(x => x.pos > r.pos);
      if (RB.refund) parts.push([`Wager refunded (${T.n})`, 0]);
      else if (hit) {
        let v = w.W * T.w * RB.wag * (race.ldLateSc ? 0.75 : 1); if (aheadAll) { v *= 1.1; ev.push(['spoil', 0, { driver: ldNm(id), bet_tier: T.n }]); }
        parts.push([`Wager won · ${T.n}${aheadAll ? ' · Spoiler Bounty +10%' : ''}${race.ldLateSc ? ' · SC finish 75%' : ''}`, ldR1(v)]); ev.push(['storm', 1, { driver: ldNm(id), bet_tier: T.n, gain_pts: ldR1(v) }]);
      } else {
        let v = -w.W * T.l * RB.wag;
        if (race.ldLateSc && !r.out) { const tgt = res[T.max - 1], me = race.cars.find(c => c.d.id === id), tc = tgt && race.cars.find(c => c.d.id === tgt.id); if (me && tc && me.finishT && tc.finishT && me.finishT - tc.finishT <= 1.5) v *= 0.5; }
        parts.push([`Wager lost · ${T.n}`, ldR1(v)]); ev.push(['storm', 2, { driver: ldNm(id), bet_tier: T.n, loss_pts: Math.abs(ldR1(v)) }]);
        if (r.out) parts.push(['DNF in a wager race', ldR1(-P0 * 0.05 * RB.dnf)]);
        if (!r.out && (T.max === 3 || T.max === 6) && r.pos - spoilAhead <= T.max && spoilAhead) { const sp = res.filter(x => x.pos < r.pos && !act.includes(x.id)).pop(); ev.push(['spoil', 1, { driver: ldNm(id), spoiler: ldNm(sp.id), bet_tier: T.n }]); }
      }
    }
    const tot = parts.reduce((s, p) => s + p[1], 0); L.P[id] = ldR1(P0 + tot);
    rows.push({ id, before: P0, parts, after: L.P[id], pos: r.pos, out: r.out || null });
  });
  // Stage 3: the Guard Arena and the Snake Pairing
  const extra = {};
  if (B === 3) {
    const pAt = x => { const r = (race.ldCP.a || null); if (!r) return pos.get(x); const i = r.findIndex(y => y.id === x); return i < 0 ? null : { pos: i + 1, out: r[i].out }; };
    const sb = (id, src) => { const r = src(id); return !r ? -5 : r.out ? -5 : r.pos <= 10 ? LD_B[r.pos - 1] : 1; };
    const team = (ids, src) => { const ps = ids.map(x => { const r = src(x); return r && !r.out ? r.pos : race.cars.length; }); return ids.reduce((s, x) => s + sb(x, src), 0) - (ids.length === 2 ? Math.max(0, (Math.abs(ps[0] - ps[1]) - 3) * 1.5) : 0); };
    if (W.sub === 'arena' || W.sub === 'both') {
      const src = W.sub === 'both' ? pAt : x => pos.get(x);
      extra.arena = W.arena.map(m => {
        const gs = team(m.g, src), cs = team(m.c, src), win = cs > gs;
        if (win) { m.c.forEach((cid, j) => { const gid = m.g[j], steal = ldR1(L.P[gid] * 0.15); L.P[cid] = ldR1(L.P[cid] + 25 + steal); L.P[gid] = ldR1(L.P[gid] - steal); ldAdd(rows, cid, `Guard Arena upset (+25, steals ${steal} from ${ldCd(gid)})`, 25 + steal); ldAdd(rows, gid, `Guard Arena: ${ldCd(cid)} steals 15%`, -steal); }); ev.push(['s3', 1, { chal_1: ldNm(m.c[0]), chal_2: ldNm(m.c[1]) }]); }
        else { m.g.forEach(g => { L.P[g] = ldR1(L.P[g] + 15); ldAdd(rows, g, 'Guard Arena: Guards hold (+15)', 15); }); m.c.forEach(c => { L.P[c] = ldR1(L.P[c] - 10); ldAdd(rows, c, 'Guard Arena: Challengers fail (−10)', -10); }); }
        return { g: m.g, c: m.c, gs: ldR1(gs), cs: ldR1(cs), win };
      });
    }
    if (W.sub === 'snake' || W.sub === 'both') {
      extra.snake = W.snake.map(p => { const s = ldR1(team(p, x => pos.get(x))), key = p.join('+'); L.snake[key] = ldR1((L.snake[key] || 0) + s); return { p, s, tot: L.snake[key] }; });
    }
  }
  // Stage 4: the Finale
  if (B === 4) extra.fin = ldFinaleSettle(race, W, pos, el);
  // the end of a stage
  if (W.last && B < 4) { if (RB.defer && (B === 1 || B === 2)) L.defer = B; else ldEliminate(B, el, W); }
  W.res = { rows, el, extra, rain: !!rain, red: RB, lateSc: !!race.ldLateSc };
  ev.forEach(e => ldSay(e[0], e[1], e[2]));
  if (race.ldLateSc && B === 2) ldSay('wx', 3, {});
  L.hist.push({ Psnap: null, ord: null, round: W.r + 1, track: wk.track.short, st: B, sub: W.sub, rows: rows.map(x => ({ id: x.id, before: x.before, after: x.after, parts: x.parts, pos: x.pos ?? null, out: x.out || null })), el: el.slice(), extra, risk: Object.assign({}, W.risk), wager: JSON.parse(JSON.stringify(W.wager)) });
}
// the Ladder table "after round k" for the race results screen (points and order), and before it
function ldRaceStand(k) {
  const L = G.ladder; if (!ldOn() || !L || L.year !== G.year) return null;
  const hi = L.hist.findIndex(h => h.round === k + 1); if (hi < 0) return null;
  const snap = i => { if (i < 0) return { P: Object.assign({}, L.P0), ord: L.pool.slice().sort((a, b) => L.P0[b] - L.P0[a]) }; const h = L.hist[i]; return { P: h.Psnap || Object.fromEntries(h.rows.map(r => [r.id, r.after])), ord: h.ord || h.rows.slice().sort((a, b) => b.after - a.after).map(r => r.id) }; };
  const a = snap(hi), b = snap(hi - 1), m = o => new Map(Object.entries(o).map(([id, v]) => [id, ldR1(v)]));
  return { now: m(a.P), was: m(b.P), ordNow: a.ord.filter(id => G.drivers[id]), ordWas: b.ord.filter(id => G.drivers[id]) };
}
function ldAdd(rows, id, label, v) { const r = rows.find(x => x.id === id); if (!r) return; r.parts.push([label, ldR1(v)]); r.after = G.ladder.P[id]; }
function ldEliminate(B, el, W) {
  const L = G.ladder;
  if (B === 1 || B === 2) { const k = L.elim[B], r = ldRankIds(); r.slice(Math.max(0, r.length - k)).forEach(id => { ldOut(id, B, `Eliminated at the end of Stage ${B}`); el.push(id); }); }
  if (B === 3) {
    const n = ldActive().length, nPairs = Math.ceil(Math.max(0, n - 6) / 2);
    const sn = (W && W.snake || []).map(p => ({ p, s: L.snake[p.join('+')] || 0, P: p.reduce((a, id) => a + L.P[id], 0) })).sort((a, b) => a.s - b.s || a.P - b.P);
    let cut = 0; for (const x of sn) { if (cut >= nPairs || ldActive().length <= 6) break; x.p.forEach(id => { ldOut(id, 3, `Eliminated with snake partner ${x.p.filter(y => y !== id).map(ldCd).join('') || '—'} (pair score ${ldR1(x.s)})`); el.push(id); }); cut++; }
    ldRankIds().slice(6).forEach(id => { ldOut(id, 3, 'Eliminated at the end of Stage 3'); el.push(id); });
  }
}
function ldFinaleSettle(race, W, pos, el) {
  const L = G.ladder, fin = W.fin.slice(), ord = id => { const r = pos.get(id); return !r ? 999 : r.out ? 500 - (r.laps || 0) / 1000 : r.pos; };
  const outN = (ids, n, label) => ids.slice(Math.max(0, ids.length - n)).forEach(id => { ldOut(id, 4, label); L.out4.unshift(id); el.push(id); });
  if (W.sub === 'maze') { const o = fin.slice().sort((a, b) => ord(a) - ord(b)); outN(o, Math.min(2, Math.max(0, o.length - 2)), 'Eliminated in the Maze Forest'); return { kind: 'maze', order: o }; }
  if (W.sub === 'shadow') { const av = Object.fromEntries(fin.map(id => [id, ldCleanAvg(race, race.cars.find(c => c.d.id === id))])); const o = fin.slice().sort((a, b) => av[a] - av[b]); outN(o, Math.min(2, Math.max(0, o.length - 2)), 'Eliminated in the Shadow Shape'); return { kind: 'shadow', order: o, avg: av }; }
  if (W.sub === 'show') { const o = fin.slice().sort((a, b) => ord(a) - ord(b)); L.fin = o.concat(L.out4); o.slice(1).forEach(id => ldOut(id, 4, 'Runner-up in the 1v1 Showdown')); return { kind: 'show', order: o }; }
  // a single-round Finale: the checkpoints
  const c1 = race.ldCP[1], c2 = race.ldCP[2];
  if (!c1 || !c2) { const o = fin.slice().sort((a, b) => ord(a) - ord(b)); L.fin = o; o.slice(1).forEach(id => ldOut(id, 4, 'Finale')); return { kind: 'all', order: o }; }
  const sh = race.ldShow.slice().sort((a, b) => ord(a) - ord(b));
  c1.out.forEach(id => { ldOut(id, 4, 'Eliminated in the Maze Forest'); L.out4.unshift(id); el.push(id); });
  c2.out.forEach(id => { ldOut(id, 4, 'Eliminated in the Shadow Shape'); L.out4.unshift(id); el.push(id); });
  L.fin = sh.concat(c2.out, c1.out); sh.slice(1).forEach(id => ldOut(id, 4, 'Runner-up in the 1v1 Showdown'));
  return { kind: 'all', c1, c2, order: sh };
}

// ---------- commentary ----------
function ldFill(t, v) { return t.replace(/\{([a-z0-9_]+)\}/g, (m, k) => v && v[k] != null ? v[k] : m); }
function ldSay(cat, i, v, o, raw) {
  const L = G && G.ladder; const s = raw || (LD_COMM[cat] && LD_COMM[cat][i] != null ? ldFill(LD_COMM[cat][i], v || {}) : null); if (!s || /\{[a-z_]+\}/.test(s)) return null;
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
function ldLive(race, c, rk) {   // the projected change for an active driver
  const W = WK.ld, L = G.ladder, id = c.d.id, p = rk.indexOf(c) + 1, P = L.P[id];
  const rain = race.ldRain; const b = c.out ? 0 : p <= 10 ? LD_B[p - 1] : 0.5, cf = 1 + ((c.d.cons || 75) - 75) / 200;
  if (W.st === 1) { const rkk = LD_RISK[c.ldRisk || 0], M = rkk.m + (rain ? rkk.wet : 0); return c.out ? -P * rkk.K * LD_KC[ldCause(c, c.out)] * ldKEra(G.year) : b * M * cf; }
  if (W.st === 2) { const w = W.wager[id]; let v = b * cf; if (w) { const T = LD_TIER[w.tier]; v += !c.out && p <= T.max ? w.W * T.w : -w.W * T.l; } return v; }
  if (W.st === 3) return b * cf;
  return null;
}
function ldBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host || !RACE || !RACE.ld) return;
  let el = document.getElementById('ldsb'); if (!el) { el = document.createElement('div'); el.id = 'ldsb'; el.className = 'ar-sb ld-sb'; host.appendChild(el); }
  const R = RACE, W = WK.ld, L = G.ladder, rk = R.order(), act = new Set(ldActive());
  let sub = '';
  if (W.st === 1) { const cnt = [0, 1, 2].map(x => R.cars.filter(c => c.ldIn && (c.ldRisk || 0) === x).length); sub = `Stage 1 · Three-Risk Tracks · 🟢${cnt[0]} 🟡${cnt[1]} 🔴${cnt[2]} (max ${WK.ld.riskCap || '—'} each)${R.ldRain ? ' · 🌧 rain multipliers ON' : ''}`; }
  else if (W.st === 2) sub = 'Stage 2 · Ladder Storm · secret wagers';
  else if (W.st === 3) sub = `Stage 3 · ${LD_SUBN[W.sub]}`;
  else sub = `Stage 4 · ${LD_SUBN[W.sub]}${R.ldShow ? ' · ' + R.ldShow.map(ldCd).join(' v ') : ''}`;
  const tag = c => {
    const id = c.d.id; if (!act.has(id)) return G.ladder.pool.includes(id) ? '<small class="ld-sp">SPOILER</small>' : '<small class="ld-sp" title="A first-time entry after Stage 1: the Ladder is closed from Stage 2, so a Guest scores nothing but blocks positions like a Spoiler">GUEST</small>';
    if (W.st === 1) { const k = LD_RISK[c.ldRisk || 0]; return `<small>${k.ic} ${k.n.split('-')[0]}</small>`; }
    if (W.st === 2) { const w = W.wager[id]; return w ? `<small>🎲 ${LD_TIER[w.tier].n} · ${w.W}</small>` : ''; }
    if (W.st === 3) { const pr = (W.snake || []).find(p => p.includes(id)), ar = (W.arena || []).find(m => m.g.includes(id) || m.c.includes(id)); return `<small>${ar && W.sub !== 'snake' ? (ar.g.includes(id) ? '🛡 Guard' : '⚔️ Chal.') : ''}${pr && pr.length === 2 && W.sub !== 'arena' ? ` 🔗 ${ldCd(pr[0] === id ? pr[1] : pr[0])}` : ''}${c.ldChain ? ' ⛓' : ''}</small>`; }
    const fin = R.ldShow ? R.ldShow.includes(id) : (R.ldAlive || W.fin || []).includes(id); return `<small>${fin ? '🏆 in' : 'out'}</small>`;
  };
  const rows = rk.map((c, i) => {
    const id = c.d.id, on = act.has(id), v = on ? ldLive(R, c, rk) : null;
    return `<div class="wc-avr ld-r ${on ? '' : 'ld-off'}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${on ? ldR1(L.P[id]) : '—'}</em><small>${v != null ? (v >= 0 ? '+' : '') + ldR1(v) : ''}</small><small class="st">${c.out ? 'OUT ' : ''}${tag(c)}</small></div>`;
  }).join('');
  const html = `<div class="wc-avh">🪜 THE LADDER · ROUND ${W.r + 1} · ${ldActive().length} ON THE LADDER</div><div class="ar-rb">${esc(sub)}</div><div class="ld-colh"><span>POS</span><span>DRIVER</span><span>LADDER</span><span>LIVE Δ</span><span>ROLE</span></div>${rows}`;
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
  const mine = ldActive().filter(id => ldMine(id) && ldEntered(id)), parts = [];
  if (W.st === 1 && !W.lockR) mine.forEach(id => { const ai = ldAiRisk(id), cur = W.riskBy && W.riskBy[id] ? W.risk[id] : null, RL = ldRiskLeft(); parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — risk track</b> <span class="dk-mut">(locks when the race starts; each track takes at most ${RL.cap} drivers — your calls are guaranteed, the AI fills the rest in Ladder order; AI suggestion: ${LD_RISK[ai].n})</span><div class="ar-tgts">${LD_RISK.map((k, i) => `<button class="wc-jk ${cur === i ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="risk" data-v="${i}" ${cur !== i && RL.c[i] >= RL.cap ? 'disabled' : ''}>${k.ic} ${k.n} · ${k.m}x <small>(wet ${(k.m + k.wet).toFixed(1)}x · DNF ${Math.round(k.K * 100)}%)</small></button>`).join('')}</div></div>`); });
  if (W.st === 2 && !W.lockW) mine.forEach(id => { const w = W.wager[id] || {}, P = L.P[id]; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — secret wager</b> <span class="dk-mut">(locks when qualifying starts; up to 25% of ${ldR1(P)} points)</span><div class="ar-tgts">${Object.entries(LD_TIER).map(([k, T]) => `<button class="wc-jk ${w.tier === k ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="tier" data-v="${k}">${T.n} <small>+${T.w}x / −${T.l}x</small></button>`).join('')}</div><div class="ar-tgts">${[0.10, 0.15, 0.20, 0.25].map(x => `<button class="wc-jk ${w.ratio === x ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="stake" data-v="${x}">Stake ${Math.round(x * 100)}% <small>(${ldR1(P * x)})</small></button>`).join('')}</div>${!w.tier ? '<span class="dk-mut">No choice made: the AI picks for you.</span>' : ''}</div>`); });
  if (W.st === 4 && (W.sub === 'maze' || W.sub === 'all')) mine.filter(id => (W.fin || []).includes(id)).forEach(id => { const m = W.maze[id] || {}, laps = WK.track.laps || 50, opts = [0.25, 0.35, 0.45, 0.55, 0.65].map(f => Math.max(2, Math.round(laps * f))), comps = G.year >= 2007 ? ['S', 'M', 'H'] : ['S', 'H']; parts.push(`<div class="ar-dec"><b>${esc(ldNm(id))} — Maze Forest pit call</b> <span class="dk-mut">(radio blackout: no pit-wall calls during the race; only emergencies)</span><div class="ar-tgts">${opts.map(l => `<button class="wc-jk ${m.lap === l ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="mlap" data-v="${l}">Stop on lap ${l}</button>`).join('')}<button class="wc-jk ${m.lap === 0 ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="mlap" data-v="0">No stop</button></div><div class="ar-tgts">${comps.map(t => `<button class="wc-jk ${m.tyre === t ? 'on' : ''}" data-a="lddec" data-d="${id}" data-k="mtyre" data-v="${t}">${t === 'S' ? 'Soft' : t === 'M' ? 'Medium' : 'Hard'} tyres</button>`).join('')}</div></div>`); });
  const r = ldRankIds(), z = ldZone();
  let info = '';
  if (W.st === 2 && W.lockW) info = ldTable(r.filter(ldEntered), [{ h: 'Wager', f: id => W.wager[id] ? `${LD_TIER[W.wager[id].tier].n} · ${W.wager[id].W}` : '', cls: 'l' }]);
  else if (W.st === 3) info = `<div class="ld-pairs">${(W.sub !== 'snake' ? (W.arena || []).map((m, i) => `<span class="cw-chip">🛡 ${m.g.map(ldCd).join(' + ')} v ⚔️ ${m.c.map(ldCd).join(' + ')}</span>`).join('') : '')}${W.sub !== 'arena' ? (W.snake || []).map(p => `<span class="cw-chip">🔗 ${p.map(ldCd).join(' + ')} <small>${ldR1(L.snake[p.join('+')] || 0)}</small></span>`).join('') : ''}${(W.standby || []).length && W.sub !== 'snake' ? `<span class="cw-chip">Standby: ${W.standby.map(ldCd).join(', ')}</span>` : ''}</div>`;
  else if (W.st === 4) info = `<div class="ld-pairs">${(W.fin || []).map(id => `<span class="cw-chip w">🏆 ${esc(ldCd(id))} <small>${ldR1(L.P[id])}</small></span>`).join('')}</div>`;
  return `<div class="ld-wk"><div class="ld-wkh"><b>🪜 The Ladder · Round ${W.r + 1} · Stage ${W.st}: ${esc(W.sub ? LD_SUBN[W.sub] : LD_STN[W.st])}</b><span class="dk-mut">${ldActive().length} on the Ladder${z ? ` · ${z.k} out at the end of this stage` : ''}${W.last && W.st < 4 ? ' · <b>last round of the stage</b>' : ''}</span></div>${parts.length ? `<div class="ar-decs ld-decs">${parts.join('')}</div>` : ''}${info}</div>`;
}
viewWeekend = (function (prev) { return function () {
  const h = prev.apply(this, arguments);
  if (!WK || !WK.ld || !['fp', 'quali', 'grid'].includes(WK.stage)) return h;
  const p = ldPanel(); if (!p) return h;
  for (const k of ['<div class="dk-fpbox">', '<div class="dk-resgrid">']) { const i = h.indexOf(k); if (i >= 0) return h.slice(0, i) + p + h.slice(i); }
  return h;
}; })(viewWeekend);
// the race result page: the Ladder after this round
function ldResHtml(hst) {
  const L = G.ladder; if (!hst) return '';
  const rows = hst.rows.slice().sort((a, b) => b.after - a.after);
  const ex = hst.extra || {};
  const ar = ex.arena ? `<div class="ld-pairs">${ex.arena.map(m => `<span class="cw-chip ${m.win ? 'w' : ''}">🛡 ${m.g.map(ldCd).join('+')} ${m.gs} v ${m.cs} ${m.c.map(ldCd).join('+')} ⚔️ → ${m.win ? 'UPSET' : 'Guards hold'}</span>`).join('')}</div>` : '';
  const sn = ex.snake ? `<div class="ld-pairs">${ex.snake.map(x => `<span class="cw-chip">🔗 ${x.p.map(ldCd).join('+')} <b>${x.s}</b> <small>total ${x.tot}</small></span>`).join('')}</div>` : '';
  const fi = ex.fin ? `<div class="ld-pairs">${ex.fin.kind === 'shadow' ? ex.fin.order.map(id => `<span class="cw-chip">${esc(ldCd(id))} ${ex.fin.avg[id] < 1e5 ? fmtTime(ex.fin.avg[id]) : 'DNF'}</span>`).join('') : ex.fin.order.map((id, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''}">${i + 1}. ${esc(ldCd(id))}</span>`).join('')}</div>` : '';
  return `<div class="ld-res"><h3 class="grp-h">🪜 The Ladder after Round ${hst.round} <span class="dk-mut small">Stage ${hst.st}${hst.sub ? ' · ' + LD_SUBN[hst.sub] : ''}</span></h3>${ar}${sn}${fi}
  <table class="dkfp ld-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="ra">Before</th><th class="l">This round</th><th class="ra">Δ</th><th class="ra">Ladder</th></tr></thead><tbody>${rows.map((x, i) => { const d = ldD(x.id), t = G.teams[d.team] || { color: '#555' }, dv = ldR1(x.after - x.before); return `<tr class="${G.player && d.team === G.player ? 'me' : ''} ${L.st[x.id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="ra">${x.before}</td><td class="l small">${x.parts.map(p => `${esc(p[0])} <b>${p[1] >= 0 ? '+' : ''}${p[1]}</b>`).join(' · ')}</td><td class="ra"><b class="${dv >= 0 ? 'ld-up' : 'ld-dn'}">${dv >= 0 ? '+' : ''}${dv}</b></td><td class="ra"><b>${x.after}</b></td></tr>`; }).join('')}</tbody></table>${hst.el && hst.el.length ? `<div class="ld-elim">❌ Off the Ladder: ${hst.el.map(id => `<b>${esc(ldNm(id))}</b> <small>(${esc((L.outAt[id] || {}).how || '')})</small>`).join(', ')}</div>` : ''}</div>`;
}
deskRaceRes = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !WK || !WK.ld || !WK.ld.res || !G.ladder) return h;
  const hst = G.ladder.hist[G.ladder.hist.length - 1]; let h2 = h.replace(/>Pts<\/th>/i, ' title="The change in Ladder points this round">Ladder Δ</th>'); const add = ldResHtml(hst) + (G.ladder.fin && WK.ld.st === 4 && WK.ld.last ? `<div class="ld-champ">🏆 ${esc(ldNm(G.ladder.fin[0]))} wins The Ladder and the ${G.year} World Championship</div>` : '');
  const i = h2.lastIndexOf('<div class="dk-fpfoot">');
  return i >= 0 ? h2.slice(0, i) + `<div class="dk-fpbox ld-resbox">${add}</div>` + h2.slice(i) : h2 + add;
}; })(deskRaceRes);
// ---------- the HQ tab ----------
function ldHQ() {
  const L = ldInit(); if (!L) return '<div class="card">The Ladder is not running this season.</div>';
  const ord = ldOrder(), last = L.hist[L.hist.length - 1];
  const stIdx = G.round < L.plan.length ? L.plan[G.round] : null;
  const chips = L.plan.map((p, i) => `<span class="ld-chip s${p.st} ${i < G.round ? 'done' : i === G.round ? 'now' : ''}" title="${esc(G.cal[i] ? roundTrack(G, i).short : '')}">R${i + 1}<small>S${p.st}${p.sub ? ' ' + LD_SUBN[p.sub].split(' ')[0] : ''}</small></span>`).join('');
  const tbl = ldTable(ord, [{ h: 'Seed', f: id => `${L.rating[id]} <small class="dk-mut">P0 ${L.P0[id]}${L.joined && L.joined[id] ? ` · joined R${L.joined[id]}` : ''}</small>`, cls: 'ra' }, { h: 'Status', cls: 'l', f: id => L.fin && L.fin[0] === id ? '🏆 Champion' : L.st[id] === 'in' ? (L.fin ? '' : '🪜 On the Ladder') : `${ldSpoilOff() ? 'Out' : 'Spoiler'} · ${esc(L.outAt[id] ? `R${L.outAt[id].round}: ${L.outAt[id].how}` : '')}` }]);
  const comm = L.comm.slice(-8).reverse().map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('');
  return `<div class="card ld-hq"><h3>🪜 The Ladder — ${G.year}</h3><div class="dk-mut small">${stIdx ? `Next: Round ${G.round + 1}, Stage ${stIdx.st} · ${esc(stIdx.sub ? LD_SUBN[stIdx.sub] : LD_STN[stIdx.st])}` : 'Season complete'} · ${ldActive().length} of ${L.pool.length} still on the Ladder · eliminations: ${L.elim[1]} after Stage 1, ${L.elim[2]} after Stage 2, down to 6 after Stage 3.</div><div class="ld-chips">${chips}</div><div class="ld-oo">${ldSpoilOff() ? '🚪 Spoiler pool off: eliminated drivers sit out the rest of the season.' : '🎭 Spoiler pool on: eliminated drivers keep racing as Spoilers.'} <button class="sm" data-a="ldsp">${ldSpoilOff() ? 'Turn it on' : 'Turn it off'}</button> <span class="dk-mut">(applies from the next round)</span></div>${tbl}${last ? ldResHtml(last) : ''}${comm ? `<div class="wc-comm ld-comm"><div class="wc-ch">🎙 Ladder commentary</div>${comm}</div>` : ''}</div>`;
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
  if (!have('ldpre') && (W.lockR || W.lockW || WK.stage === 'race' || RACE)) {
    const lines = [`Round ${W.r + 1} of The Ladder: Stage ${W.st} — ${W.sub ? LD_SUBN[W.sub] : LD_STN[W.st]}. ${ldActive().length} drivers remain on the Ladder; all other drivers race as Spoilers (no Ladder points; their finishing positions block base points).`];
    const rows = ldRankIds().filter(ldEntered).map(id => {
      const t = W.st === 1 ? `${LD_RISK[W.risk[id] || 0].n} Track (${LD_RISK[W.risk[id] || 0].m}x, wet ${(LD_RISK[W.risk[id] || 0].m + LD_RISK[W.risk[id] || 0].wet).toFixed(1)}x, DNF coeff ${LD_RISK[W.risk[id] || 0].K})` : W.st === 2 && W.wager[id] ? `${LD_TIER[W.wager[id].tier].n} wager, ${W.wager[id].W} points (${Math.round(W.wager[id].ratio * 100)}%)` : W.st === 4 ? ((W.fin || []).includes(id) ? 'Finalist' : '') : '';
      return { id, P: P(id), t };
    });
    if (W.st === 1) { const cnt = [0, 1, 2].map(x => rows.filter(r => (W.risk[r.id] || 0) === x).length); lines.push(`Risk tracks are capped at one third of the drivers (${W.riskCap || ldRiskCap(rows.length)} each): Low ${cnt[0]}, Medium ${cnt[1]}, High ${cnt[2]}.${Object.keys(W.riskMoved || {}).length ? ' Moved because their choice was full: ' + Object.entries(W.riskMoved).map(([id, w]) => `${ldCd(id)} (wanted ${LD_RISK[w].n})`).join(', ') + '.' : ''}`); }
    if (W.st === 2) lines.push('Reverse grid handicap: the top 6 on the Ladder start from P7-P12 (the Ladder leader from P12).');
    if (W.st === 3) { if (W.sub !== 'snake') lines.push('Guard Arena: ' + (W.arena || []).map(m => `Guards ${m.g.map(ldCd).join(' & ')} v Challengers ${m.c.map(ldCd).join(' & ')}`).join('; ') + '.'); if (W.sub !== 'arena') lines.push('Balanced Snake Pairing (lead + anchor): ' + (W.snake || []).map(p => p.map(ldCd).join(' & ')).join('; ') + '. Pit-window tether: the lead partner must pit within 3 laps of the anchor.'); }
    if (W.st === 4 && L.comp) lines.push('Points compression: ' + Object.entries(L.comp).map(([id, v]) => `${ldCd(id)} ${v[0]} -> ${v[1]}`).join(', ') + '.');
    docAdd('ldpre', 'Decision - The Ladder: Race Declarations', 'Decision', sc[0], sc[1] - 45, { kind: 'ldnote', title: `The Ladder - Round ${W.r + 1} Declarations`, lines, rows });
  }
  if (W.res && !have('ldpost')) {
    const hst = L.hist[L.hist.length - 1];
    docAdd('ldpost', 'The Ladder - Classification after the Round', 'Timing Sheet', sc[0], sc[1] + 150, { kind: 'ldtab', hst: JSON.parse(JSON.stringify(hst)), order: ldOrder(), st: JSON.parse(JSON.stringify(L.st)), P: JSON.parse(JSON.stringify(L.P)), outAt: JSON.parse(JSON.stringify(L.outAt)), fin: L.fin ? L.fin.slice() : null });
  }
}
docsSync = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (WK && WK.ld && WK.entries) { ldDocs(); docTab(); } } catch (e) { console.error(e); } return r; }; })(docsSync);
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body; if (!B || !/^ld/.test(B.kind || '')) return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs, E = id => docEntOf(id) || { no: '', name: (ldD(id) || {}).name || id, nat: '', team: '' };
  const foot = '<div class="fd-foot">Simulated in Chequered Decades — The Ladder.</div>';
  const page = (title, inner) => docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${foot}</div>`;
  if (B.kind === 'ldnote') return page(B.title, `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>${B.rows && B.rows.length ? `<table class="fd-tab fd-time"><thead><tr><th>LADDER</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>PTS</th><th class="l">DECLARATION</th></tr></thead><tbody>${B.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td><b>${r.P}</b></td><td class="l">${esc(r.t)}</td></tr>`; }).join('')}</tbody></table>` : ''}`);
  const h = B.hst, bef = new Map(h.rows.map(r => [r.id, r]));
  return page(`The Ladder - Classification after Round ${h.round}`, `<table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th>RACE</th><th class="l">LADDER SCORING</th><th>BEFORE</th><th>AFTER</th><th class="l">STATUS</th></tr></thead><tbody>${B.order.map((id, i) => { const x = E(id), r = bef.get(id), o = B.outAt[id]; return `<tr><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td>${r ? (r.out ? 'DNF' : r.pos != null ? 'P' + r.pos : '') : ''}</td><td class="l">${r ? esc(r.parts.map(p => `${p[0]} ${p[1] >= 0 ? '+' : ''}${p[1]}`).join('; ')) : ''}</td><td>${r ? r.before : ''}</td><td><b>${ldR1(B.P[id])}</b></td><td class="l">${B.fin && B.fin[0] === id ? 'CHAMPION' : B.st[id] === 'in' ? 'ON THE LADDER' : esc('SPOILER - ' + (o ? o.how : ''))}</td></tr>`; }).join('')}</tbody></table><div class="fd-pens"><h4>SCORING</h4><div>Stage 1: base points (25-18-15-12-10-8-6-4-2-1, 0.5 for other classified finishers) x risk multiplier (rain bonus when 25% of the laps are wet) x (1 + (Consistency - 75) / 200); a retirement deducts current points x risk coefficient x cause (mechanical 0.60, driver error 1.20 dry / 0.85 wet) x era (${ldKEra(G.year)}). Stage 2: base points plus the wager (Top 10 +0.5/-0.5, Top 6 +1.2/-1.0, Podium +2.5/-1.5, Win +4.0/-2.0; +10% Spoiler Bounty). Stage 3: base points, the Guard Arena (+25 and 15% steal, or +15/-10) and the Snake Pairing team scores. Spoilers score nothing. ${h.el && h.el.length ? 'Eliminated this round: ' + h.el.map(ldNm).join(', ') + '.' : ''}</div></div>`);
}; })(docPaper);
