// ===================== Tier Breakout (a season-long championship format, switched on in the Season Planner) =====================
// The rules are the user's own rulebook. No championship points: every driver scores an efficiency score from 0 to 100 in each
// Grand Prix and sits in one of four tiers (S 10%, A 20%, B 30%, C 40% of the field; S has at least 2 seats). Five stages:
//   1 Seeding: round 1 sets the tiers, and a zero-error trial decides who gets Tier S
//   2 Wipeout: after every race drivers are knocked out, Tier C first and then Tier B, until 12 are left (8 in a short season)
//   3 Tier-break duels: Tier B and C drivers call out a rival of Tier A or S; the better finish in the race takes the seat
//   4 Squads: the four best are captains and draft squads; a squad scores the finish of its weakest driver
//   5 The finale: 20% of the laps, then up to 75%, then a new start for the last two in equal cars. From the second season on the
//     surviving squad meets a Boss squad of three from the Hall of Brain Kings
// Knocked-out drivers race on as ghosts. A Brain King picked for the Boss squad sits out the regular season.
//
// G.tb: the season { year, plan, target, line: the locked line-up [[driver, team]], pool, tier, st: in or out, outAt, sc: total score,
//   trial, set: Tier S is decided, pen: grid places to serve, sq: the squads, draft, boss, fz: who is in the finale, fin, hist, comm }
// G.tbHall: year → the Brain King of a season run in this format · WK.tb: the weekend · race.tb and car.tb: the race
const TB_T = ['S', 'A', 'B', 'C'], TB_COL = { S: '#EAB308', A: '#22C55E', B: '#60A5FA', C: '#FF7A7A' };
const TB_TN = { S: 'Golden Glory Seats', A: 'Core Contenders', B: 'High-Pressure Zone', C: 'Elimination Fringe' };
const TB_TX = { S: 'Start at the front, most development, safe from the wipeout. Must defend the seat in every race.', A: 'Free choice of pit stops and good development. Can be overtaken from below.', B: 'Part of the set-up is locked, little development.', C: 'Least development, and an old engine in qualifying or hard tyres at the start. First to be knocked out.' };
const TB_ST = { 1: 'Seeding', 2: 'Wipeout', 3: 'Tier-break duels', 4: 'Squad breakout', 5: 'The finale' };
const TB_DIM = [['sp', 'Speed'], ['ca', 'Calculation'], ['sa', 'Spatial'], ['ob', 'Observation'], ['me', 'Memory'], ['re', 'Reasoning']];
const TB_BOSS = 'tbboss', TB_GHOST = 30, TB_CRISIS = y => y < 1990 ? 4 : 1.5;
const TB_PACE = { S: -0.001, A: -0.0005, B: 0.0004, C: 0.0008 };   // development, as a share of the lap time
const TB_PAY = { S: 3, A: 2, B: 1, C: 0.4 };                       // development money for each driver after a race, $M
const tbOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.tb === G0.year);
const tbS = () => tbOn() && G.tb && G.tb.year === G.year ? G.tb : null;
const tbNm = id => (G.drivers[id] || {}).name || (HIST.drivers.find(d => d[0] === id) || [])[1] || id;
const tbCd = id => (G.drivers[id] || {}).code || id;
const tbSur = id => wpSur(tbNm(id));
const tbJoin = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
const tbTeam = id => { const e = WK && WK.entries && WK.entries.find(x => x.d.id === id), l = G.tb && G.tb.line && G.tb.line.find(x => x[0] === id); return (e && e.t) || (l && G.teams[l[1]]) || G.teams[(G.drivers[id] || {}).team] || { color: '#28303D', name: '' }; };
const tbMine = id => G.player ? tbTeam(id).id === G.player : id === G.follow, tbCall = id => !!G.player && tbMine(id);   // tbCall: you decide for him
const tbAlive = () => { const T = G.tb; return T ? T.pool.filter(id => T.st[id] === 'in') : []; };
[isCW, isAR, isCC, isWC, isH2GP, isSprintRound] = [isCW, isAR, isCC, isWC, isH2GP, isSprintRound].map(f => notWhen(tbOn, f));

// ---------- the season plan ----------
// rounds of each stage, by the number of rounds
function tbSplit(N) { return N <= 8 ? (N >= 5 ? [1, 1, 1, N - 4, 1] : [N > 1 ? 1 : 0, N > 2 ? 1 : 0, 0, N > 3 ? 1 : 0, 1]) : N <= 13 ? [2, 3, 2, N - 8, 1] : N <= 18 ? [2, 5, 3, N - 11, 1] : [3, 7, 4, N - 15, 1]; }
const tbPlan = N => tbSplit(N).flatMap((n, k) => Array.from({ length: n }, (_, i) => ({ st: k + 1, i, n })));
// how many are left for the squads: 12, or 8 in a short season and in a field of no more than 12 cars
const tbTarget = (n, N) => Math.min(n, N <= 8 || n <= 12 ? 8 : 12);
function tbSeats(n) { const S = Math.max(2, Math.round(n * 0.1)), A = Math.round(n * 0.2), B = Math.round(n * 0.3); return { S, A, B, C: Math.max(0, n - S - A - B) }; }
const tbP = i => (G.tb && G.tb.plan[i]) || { st: 5, i: 0, n: 1 };
const tbSpan = k => { const P = (G.tb ? G.tb.plan : tbPlan(G.cal.length)), a = P.findIndex(p => p.st === k); if (a < 0) return ''; const b = a + P[a].n; return b > a + 1 ? `${a + 1} to ${b}` : `${a + 1}`; };

// ---------- the six dimensions ----------
const tbDims = d => ({ sp: d.pace, ca: d.tyre * 0.6 + d.cons * 0.4, sa: d.craft, ob: d.wet * 0.6 + d.craft * 0.4, me: d.cons * 0.6 + Math.min(99, 70 + Math.max(0, (d.age || 25) - 20) * 1.6) * 0.4, re: d.cons * 0.4 + d.tyre * 0.3 + d.craft * 0.3 });
// what a circuit asks for, in percent
function tbWeights(t) {
  const w = { sp: 0.6 + 1.4 * (t.pw ?? 0.5), ca: 0.5 + 1.4 * (t.wear ?? 0.5), sa: 0.5 + 1.3 * (1 - (t.ot ?? 0.5)), ob: 0.5 + 1.8 * (t.rain ?? 0.2), me: 0.5 + 1.2 * clamp((t.km || 5) / 14, 0, 1), re: 0.5 + 1.1 * (t.df ?? 0.5) }, s = Object.values(w).reduce((a, x) => a + x, 0);
  Object.keys(w).forEach(k => { w[k] = w[k] / s * 100; }); return w;
}
const tbFit = (d, W) => { const v = tbDims(d); return TB_DIM.reduce((s, [k]) => s + v[k] * W[k], 0) / 100; };
function tbFits() { const W = WK.tb; if (!W.fit) { const w = tbWeights(WK.track), L = WK.entries.map(e => [e.d.id, tbFit(e.d, w)]), m = L.reduce((s, x) => s + x[1], 0) / Math.max(1, L.length); W.fit = Object.fromEntries(L.map(([id, v]) => [id, v - m])); } return W.fit; }

// ---------- the Hall of Brain Kings ----------
// who won each season before year y: in this save, or in reality before the save began
const TB_REAL = { 1950: ['juan-manuel-fangio', 'luigi-fagioli', 'louis-rosier', 'alberto-ascari'], 1951: ['alberto-ascari', 'jose-froilan-gonzalez', 'nino-farina', 'luigi-villoresi'] };   // second to fifth, for a save that begins in 1951 or 1952
function tbHall(y = G.year) {
  const out = [], first = G.startYear || y;
  for (let x = HIST_FIRST; x < y; x++) {
    const own = G.tbHall && G.tbHall[x], h = x >= first && (G.history || []).find(q => q.year === x);
    if (own) { out.push(Object.assign({ y: x, own: 1 }, own)); continue; }
    if (h && h.champ) { let ord = []; try { const S = dkSeasonData(x); ord = S.drivers.map(d => d.id).filter(id => id !== h.champ.id).slice(0, 8); } catch (e) { } out.push({ y: x, id: h.champ.id, name: h.champ.name, ru: ord[0], eff: ord[1], ord }); continue; }
    const c = HIST.years[x] && HIST.years[x].champ; if (c >= 0) out.push({ y: x, id: HIST.drivers[c][0], name: HIST.drivers[c][1], real: 1, ru: (TB_REAL[x] || [])[0], eff: (TB_REAL[x] || [])[1], ord: TB_REAL[x] || [] });
  }
  return out;
}
function tbKings(H) { const K = new Map(); H.forEach(h => { const k = K.get(h.id) || { id: h.id, name: h.name, n: 0, ys: [] }; k.n++; k.ys.push(h.y); K.set(h.id, k); }); return [...K.values()]; }
// wins at a circuit for every race a driver could have started there
function tbRate(id, tid) {
  let w = 0, n = 0; const first = G.startYear || G.year;
  for (let x = HIST_FIRST; x < Math.min(first, G.year); x++) { const H = HIST.years[x]; if (!H || !H.drivers.some(r => HIST.drivers[r[0]][0] === id)) continue; H.cal.forEach(c => { if (c[0] === tid) { n++; if (c[7] >= 0 && HIST.drivers[c[7]][0] === id) w++; } }); }
  (G.tbWins || []).forEach(x => { if (x[0] === tid && x[2].includes(id)) { n++; if (x[1] === id) w++; } });
  return n ? w / n : 0;
}
// the Boss squad of this season: three names with the reason, and who comes next if one of them can't
function tbPickBoss() {
  const H = tbHall(), K = tbKings(H), L = [], has = id => L.some(x => x.id === id), king = id => K.some(k => k.id === id), add = (id, why) => { if (id && !has(id) && L.length < 3) L.push({ id, why, king: king(id) }); };
  if (!H.length) return null;
  const last = H[H.length - 1], tid = G.cal[G.cal.length - 1], racing = id => { const d = G.drivers[id]; return !!(d && (d.team || d.crTeam)); };
  if (H.length === 1) { add(last.id, `the first Brain King, ${last.y}`); add(last.ru, `second in ${last.y}`); add(last.eff, last.own ? `best single race of ${last.y}` : `third in ${last.y}`); }
  else if (H.length === 2) { add(H[0].id, `Brain King of ${H[0].y}`); add(H[1].id, `Brain King of ${H[1].y}`); const sum = {}; H.forEach(h => { if (h.sc) Object.entries(h.sc).forEach(([id, v]) => { if (!king(id)) sum[id] = (sum[id] || 0) + v; }); }); add(Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0], `best rating without a crown, ${H[0].y} and ${H[1].y}`); }
  else {
    add(last.id, `Brain King of ${last.y}`);
    const m = K.filter(k => !has(k.id)).sort((a, b) => b.n - a.n || racing(a.id) - racing(b.id) || a.ys[0] - b.ys[0])[0]; if (m) add(m.id, `${m.n} crown${m.n > 1 ? 's' : ''}, the most of all`);
    const r = K.filter(k => !has(k.id)).map(k => [k, tbRate(k.id, tid)]).sort((a, b) => b[1] - a[1] || b[0].n - a[0].n)[0]; if (r) add(r[0].id, r[1] > 0 ? `won ${Math.round(r[1] * 100)}% of his races at ${roundTrack(G, G.cal.length - 1).name}` : `${r[0].n} crown${r[0].n > 1 ? 's' : ''}`);
  }
  const next = [...new Set(H.slice().reverse().flatMap(h => [h.ru, h.eff, ...(h.ord || [])]).concat(K.slice().sort((a, b) => b.n - a.n).map(k => k.id)))].filter(id => id && !has(id));
  while (L.length < 3 && next.length) { const id = next.shift(), k = K.find(x => x.id === id); add(id, k ? `${k.n} crown${k.n > 1 ? 's' : ''}` : 'next in the rating'); }
  return { L, next, no: H.length };
}
// a driver at his peak: his best season against the best of that season, measured on the best of this season
function tbPeak(id) {
  let b = null; HIST_YEARS.forEach(y => { const H = HIST.years[y]; H.drivers.map(r => [r[0], r.slice(3)]).concat((H.free || []).map(r => [r[0], r.slice(1)])).forEach(([i, v]) => { if (HIST.drivers[i][0] !== id) return; const o = overall({ pace: v[0], craft: v[1], cons: v[2], wet: v[3], tyre: v[4] }); if (!b || o > b.o) b = { y, o, v }; }); });
  if (!b) return null; const top = HIST.years[b.y].drivers, D = ['pace', 'craft', 'cons', 'wet', 'tyre'], now = G.tb.pool.map(x => G.drivers[x]).filter(Boolean);
  return { y: b.y, v: Object.fromEntries(D.map((k, i) => [k, Math.round(clamp(b.v[i] / Math.max(...top.map(r => r[3 + i])) * Math.max(...now.map(d => d[k])), 40, 99) * 10) / 10])) };
}

// ---------- the season begins ----------
function tbInit() {
  if (!tbOn()) return null; if (G.tb && G.tb.year === G.year) return G.tb;
  const T = G.tb = { v: 1, year: G.year, plan: tbPlan(G.cal.length), target: 0, line: null, pool: [], tier: {}, st: {}, outAt: {}, sc: {}, trial: {}, set: false, pen: {}, sq: null, draft: null, boss: null, fz: null, fin: null, hist: [], comm: [], best: null };
  try { T.boss = tbPickBoss(); } catch (e) { console.error('tb', e); }
  tbExempt(); return T;
}
const tbExIds = () => { const T = G.tb; return T && T.boss ? T.boss.L.filter(x => x.king).map(x => x.id) : []; };
// a Brain King who is in the Boss squad has no place in the regular season; another driver gets his car
function tbExempt() {
  const T = G.tb; if (!T || T.line) return;
  tbExIds().forEach(id => {
    const d = G.drivers[id]; if (!d) return; const tid = d.team || (d.crOut === G.year && d.crTeam) || null, x = T.boss.L.find(b => b.id === id);
    if (d.team) { x.left = tid; news(G, `👑 ${d.name} is a Brain King and in the Boss squad. He sits out the regular season and only races in the finale.`); }
    d.team = null; d.crOut = G.year; delete d.crTeam;
    if (tid && tid === G.player && teamDrivers(G, tid).length < 2) { const n = tbFill(tid, new Set()); if (n) news(G, `🔁 ${n.name} drives for ${G.teams[tid].name} this season.`); }
  });
}
// the best driver without a seat for a team: its own reserve first, then who was free in that season
function tbFill(tid, used) {
  const no = new Set([...used, ...tbExIds()]), ok = d => d && !d.retired && !no.has(d.id), own = Object.values(G.drivers).filter(d => ok(d) && d.crOut === G.year && d.crTeam === tid).sort((a, b) => overall(b) - overall(a))[0];
  const P = crPool(G, no).filter(ok), d = own || P.find(x => !x.crGen) || P[0]; if (!d) return null; d.team = tid; delete d.crOut; delete d.crTeam; crNum(G, d); return d;
}
// the line-up of the season: two drivers for every registered constructor, the same from the first round to the last
function tbLock(L) {
  const T = G.tb, used = new Set(tbExIds()), by = {}; T.line = [];
  L.filter(e => !used.has(e.d.id)).forEach(e => (by[e.t.id] = by[e.t.id] || []).push(e));
  const TM = Object.values(G.teams).filter(t => !t.xt); TM.forEach(t => {
    const want = (t.id === G.player ? teamDrivers(G, t.id) : (by[t.id] || []).sort((a, b) => (a.standin ? 1 : 0) - (b.standin ? 1 : 0)).map(e => e.d)).filter(d => !used.has(d.id)).slice(0, 2); want.forEach(d => used.add(d.id)); by[t.id] = want;
  });
  TM.forEach(t => { const w = by[t.id]; while (w.length < 2) { const d = tbFill(t.id, used); if (!d) break; used.add(d.id); w.push(d); } w.forEach(d => { if (!d.team) d.team = t.id; delete d.crOut; delete d.crTeam; crNum(G, d); T.line.push([d.id, t.id]); }); });
  const own = Object.fromEntries(T.line); Object.values(G.drivers).forEach(d => { if (d.team && !own[d.id] && !(d.res && d.res.length)) { d.crOut = G.year; d.crTeam = d.team; d.team = null; } });
  T.pool = T.line.map(x => x[0]); T.pool.forEach(id => { T.st[id] = 'in'; T.sc[id] = 0; }); T.target = tbTarget(T.pool.length, G.cal.length); const z = tbSeats(T.pool.length);
  tbSay(`${T.pool.length} drivers in ${TM.length} teams start the season. ${T.target} of them will reach the squads. Tier S has ${z.S} seats, Tier A ${z.A}, Tier B ${z.B} and Tier C ${z.C}.`);
}
weekendEntries = (function (prev) { return function (G0) {
  const T = G0 === G ? tbS() : null; if (!T) return prev.apply(this, arguments);
  if (!T.line) return prev.apply(this, arguments).filter(e => !tbExIds().includes(e.d.id));
  const mk = ([id, tid]) => { const d = G.drivers[id], t = G.teams[tid], me = tid === G.player; return d && t ? { d, t, setup: rnd(0.35, 0.5) + (me ? 0 : rnd(0.1, 0.3)), tyreKnow: me ? 0 : rnd(0.2, 0.5), qualiPrep: me ? 0 : rnd(0.2, 0.5) } : null; };
  const F = T.fz && G.round === G.cal.length - 1 ? T.fz : null, B = F ? F.boss : [];
  return T.line.filter(x => !B.includes(x[0])).concat(B.map(id => [id, TB_BOSS])).map(mk).filter(Boolean);
}; })(weekendEntries);
// nobody is replaced: no injuries, no suspensions, no transfers and no car handed over during the season
simInjury = (function (prev) { return function (race) { return tbOn(race.G) ? undefined : prev.apply(this, arguments); }; })(simInjury);
fiaPPAdd = (function (prev) { return function (id) { if (!tbOn()) return prev.apply(this, arguments); const B = G.fiaBan = G.fiaBan || {}, had = B[id]; B[id] = B[id] || {}; try { return prev.apply(this, arguments); } finally { if (!had) delete B[id]; } }; })(fiaPPAdd);
['offer', 'release'].forEach(a => { A[a] = (function (prev) { return function (el) { const T = tbS(); if (T && T.line && G.round < G.cal.length && !(document.getElementById('ng_when') && document.getElementById('ng_when').value === 'next') && !(el && el.dataset.mode === 'renew')) return toast('The line-ups are locked until the season is over'); return prev.apply(this, arguments); }; })(A[a]); });

// ---------- the season planner ----------
PLAN_FMT.push({ k: 'tb', ic: 'tier', name: 'Tier Breakout', text: 'Four tiers, wipeouts, squads and a Boss squad of past champions.', a: 'tbtog', when: () => G.timeline, init: () => { if (SPRP.tb == null) SPRP.tb = !!(G.cr && G.cr.tb === G.year); },
  lock: 'While Tier Breakout is on, every round is a standard weekend and the other formats are off. The Lottery Draw pauses for the season.', more: () => tbRulesHtml() });
function tbRulesHtml() {
  const N = G.cal.length, n = 2 * Object.values(G.teams).filter(t => !t.xt && t.id !== TB_BOSS).length, z = tbSeats(n), tg = tbTarget(n, N), P = tbPlan(N), sz = Math.floor(tg / 4), sp = k => { const a = P.findIndex(p => p.st === k); return a < 0 ? '' : P[a].n > 1 ? `Rounds ${a + 1} to ${a + P[a].n}` : `Round ${a + 1}`; }, H = tbHall(), B = H.length ? tbPickBoss() : null;
  const li = [
    `<b>Four tiers instead of points.</b> With ${n} drivers, Tier S has ${z.S} seats, A ${z.A}, B ${z.B} and C ${z.C}. A higher tier brings more development money and a better car. Tier S starts at the front.`,
    `<b>${sp(1)}: seeding.</b> ${P[0].n > 1 ? 'Round 1 sets the tiers. Then the top 3 of qualifying and the top 3 of the race fight for the Tier S seats' : 'The top 2 of qualifying and the top 2 of the race fight for the Tier S seats'} on their efficiency score: result, qualifying, and driving without errors.`,
    `<b>${sp(2)}: wipeout.</b> ${n > tg ? `${n - tg} drivers go out, Tier C first and then Tier B, until ${tg} are left.` : 'Nobody has to go: the field is small enough.'} A driver in the danger zone whose pressure reaches 100% goes first. The best of a tier can take a seat one tier up.`,
    `<b>${sp(3)}: tier-break duels.</b> Every driver in Tier B and C calls out a rival in Tier A or S. Whoever finishes higher in the race gets the higher seat.`,
    `<b>${sp(4)}: squads.</b> The four best drivers pick squads of ${sz}. A squad scores the finish of its weakest driver. The worst squads go out until ${H.length ? 'one is' : 'two are'} left.`,
    `<b>${sp(5)}: the finale.</b> ${H.length ? 'The last squad races a Boss squad of three Brain Kings at their peak.' : 'There is no Brain King yet, so the last two squads and the best driver of Tier S race each other.'} Some go out after 20% of the laps, more at 75%. Then the last two start again side by side in equal cars.`,
    `Knocked-out drivers race on as <b>ghosts</b>. They can’t win anything, but getting stuck behind one raises the pressure. The line-ups are locked: nobody is replaced during the season.`];
  return `<ul class="lm-rules tb-rules">${li.map(x => `<li>${x}</li>`).join('')}</ul>${B ? `<h4>The Boss squad of ${G.year}</h4>${tbBossHtml(B.L)}${B.L.some(x => x.king && G.drivers[x.id] && G.drivers[x.id].team) ? `<p>${tbJoin(B.L.filter(x => x.king && G.drivers[x.id] && G.drivers[x.id].team).map(x => `<b>${esc(tbNm(x.id))}</b>`))} would normally race in ${G.year}. A Brain King in the Boss squad sits out the regular season, and another driver gets his car.</p>` : ''}` : ''}`;
}
A.tbtog = () => { if (!SPRP.tb && G.cal.length < 5) return toast('Tier Breakout needs at least 5 rounds'); SPRP.tb = !SPRP.tb; if (SPRP.tb) { SPRP.ld = false; SPRP.hr = false; sprClearAll(); } render(); };
['ldtog', 'hrtog'].forEach(a => { A[a] = (function (prev) { return function () { prev.apply(this, arguments); if ((SPRP.ld || SPRP.hr) && SPRP.tb) { SPRP.tb = false; render(); } }; })(A[a]); });
fmtPlannerBlock('tb', 'Tier Breakout is on: every round is a standard weekend');
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.tb && G.cal.length >= 5; if (on) { SPRP.ld = false; SPRP.hr = false; }
  const r = prev.apply(this, arguments); G.cr = G.cr || {};
  if (on) { G.cr.tb = G.year; ['ladder', 'bg'].forEach(k => { if (G.cr[k] === G.year) delete G.cr[k]; }); ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => { G.cr[k] = []; }); G.sprPlanY = G.year; tbInit(); ldModesOff(); }
  else if (G.cr.tb === G.year) delete G.cr.tb;
  SPRP.tb = null; autosave(); if (on) render(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function (i) { if (!tbOn()) return prev.apply(this, arguments); const p = tbP(i); return { k: 'tb', ic: '🧠', s: p.st === 5 ? 'FINAL' : 'S' + p.st, l: `Tier Breakout · ${p.st === 5 ? 'The finale' : `Stage ${p.st}, ${TB_ST[p.st].toLowerCase()}`}` }; }; })(rdFmt);
fmtWholeSeason(tbOn, 'Tier Breakout', 'The Lottery Draw is paused while Tier Breakout runs');

// ---------- the order ----------
// the finalists, then everybody who is still in (by tier, then by total score), then the ghosts, the last one out first
function tbOrder() {
  const T = G.tb; if (!T) return []; const f = T.fin || [], v = id => (T.tier[id] ? TB_T.indexOf(T.tier[id]) : 4) * 1e6 - (T.sc[id] || 0), rest = T.pool.filter(id => !f.includes(id));
  return f.concat(rest.filter(id => T.st[id] === 'in').sort((a, b) => v(a) - v(b)), rest.filter(id => T.st[id] !== 'in').sort((a, b) => T.outAt[b].k - T.outAt[a].k));
}
const tbRank = () => { const o = tbOrder(), T = G.tb; return o.filter(id => T.st[id] === 'in'); };
fmtSeasonOrder(G0 => tbOn(G0) && G0 === G && !!tbS() && !!G.tb.line, tbOrder);
standingsTeams = (function (prev) { return function () { const L = prev.apply(this, arguments); return tbOn(arguments[0]) ? L.filter(t => t.id !== TB_BOSS) : L; }; })(standingsTeams);
thStandLD = (function (prev) { return function (S) { const r = prev.apply(this, arguments), T = tbS(); return r || !T || T.year !== S.year ? r : { v: 2, col: 'Score', tip: 'Efficiency score of the round', tcol: 'Score', hist: T.hist.map(h => ({ round: h.round, st: 0, rows: h.rows.map(x => ({ id: x.id, before: 0, after: x.live ? x.v : 0 })) })) }; }; })(thStandLD);

// ---------- the weekend ----------
// no points: the score of the round takes their place. The season rules are rebuilt at every weekend and result, so this is put back on top
crApply = (function (prev) { return function (G0) { const r = prev.apply(this, arguments); if (G0 && G0 === G && tbOn()) tbRules(); return r; }; })(crApply);
function tbRules() { if (!G.rules) return; G.rules.points = [0]; G.rules.fl = null; G.rules.bestN = 0; }
crBonus = (function (prev) { return function (G0, race, wk) { if (wk && wk.tb) return; return prev.apply(this, arguments); }; })(crBonus);
startWeekend = (function (prev) { return function () {
  if (!tbOn()) return prev.apply(this, arguments);
  const T = tbInit(); tbRules(); if (!T.line) tbLock(weekendEntries(G)); if (G.round === G.cal.length - 1) tbFinalists();
  const r = prev.apply(this, arguments); if (WK) { tbRules(); tbWeekend(); render(); } return r;
}; })(startWeekend);
function tbWeekend() {
  const T = G.tb, p = tbP(G.round), W = WK.tb = { r: G.round, st: p.st, i: p.i, n: p.n, q: null, pick: {}, pairs: null, settled: false, cur: null, duel: null, over: [] };
  WK.crLim = 0; WK.done107 = WK.done107s = true;   // everybody starts
  if (W.st === 4 && !T.sq && !T.draft) tbDraftStart();
  if (W.st === 2 || W.st === 3 && !tbToAsk().length) tbPairs();
}
// a Tier S driver starts at the front, and a driver pays for the retirement of his team-mate in a lower tier
A.togrid = (function (prev) { return function (q) {
  const r = prev.apply(this, arguments), W = WK && WK.tb;
  if (W && WK.stage === 'grid' && WK.grid && !W.q) {
    const T = G.tb; W.q = WK.grid.map(e => e.d.id);
    if (T.set && W.st < 5) { const top = e => T.st[e.d.id] === 'in' && T.tier[e.d.id] === 'S'; WK.grid = WK.grid.filter(top).concat(WK.grid.filter(e => !top(e))); }
    Object.keys(T.pen).forEach(id => { const e = WK.entries.find(x => x.d.id === id); if (e) applyGridPenalty(e, T.pen[id], 'his team-mate in a lower tier retired in the last race'); }); T.pen = {};
    if (q !== true) render();
  }
  return r;
}; })(A.togrid);
// what is still open is decided without you when a session starts
function tbAuto() { const W = WK && WK.tb; if (!W) return; if (G.tb.draft) tbDraftRun(true); if ((W.st === 2 || W.st === 3) && !W.pairs) tbPairs(); }
['runfp', 'skipfp', 'toquali', 'autorace', 'skipgp', 'startrace', 'wpsimto'].forEach(a => { if (A[a]) A[a] = (function (prev) { return function () { tbAuto(); return prev.apply(this, arguments); }; })(A[a]); });
const tbPerk = id => { const T = G.tb, W = WK && WK.tb; return T && W && W.st < 5 && T.st[id] === 'in' ? T.tier[id] || null : null; };
const tbMate = id => { const l = G.tb.line.find(x => x[0] === id), m = l && G.tb.line.find(x => x[1] === l[1] && x[0] !== id); return m ? m[0] : null; };
XPH.qualiSetPenalty = (function (prev) { return function (e) {
  let v = prev ? prev.apply(this, arguments) || 0 : 0; if (!WK || !WK.tb || !e || !tbS()) return v;
  const b = WK.track.base || 90, k = tbPerk(e.d.id); v -= (tbFits()[e.d.id] || 0) * b * 0.00012; if (k) v += b * TB_PACE[k]; if (k === 'C' && G.year >= 2014) v += b * 0.003;   // an old engine
  return v;
}; })(XPH.qualiSetPenalty);

// ---------- the call-outs of stages 2 and 3 ----------
// in both stages a Tier S driver has to defend his seat in every race. In stage 3 Tier B and C choose their rivals themselves
const tbToAsk = () => { const T = G.tb; return tbAlive().filter(id => 'BC'.includes(T.tier[id]) && tbCall(id)); };
const tbAvg = id => (G.tb.sc[id] || 0) / Math.max(1, G.tb.hist.filter(h => h.rows.some(x => x.id === id && x.live)).length);
const tbWin = (a, b) => 1 / (1 + Math.exp(-(tbAvg(a) - tbAvg(b)) / 11));   // how likely a finishes in front of b
function tbPairs() {
  const T = G.tb, W = WK.tb, R = tbRank(), L = [], free = id => !L.some(x => x.a === id || x.b === id), mates = (a, b) => tbMate(a) === b, tier = k => R.filter(id => T.tier[id] === k);
  if (W.st === 3) {
    const who = tier('B').concat(tier('C')); who.filter(id => W.pick[id]).forEach(a => { const b = W.pick[a]; if (free(b) && !mates(a, b)) L.push({ a, b, you: 1 }); });
    who.filter(free).forEach(a => { const b = tier('S').concat(tier('A')).filter(x => free(x) && !mates(a, x)).sort((x, y) => tbWin(a, y) * (T.tier[y] === 'S' ? 1.4 : 1) - tbWin(a, x) * (T.tier[x] === 'S' ? 1.4 : 1))[0]; if (b) L.push({ a, b }); });
  }
  tier('S').filter(free).forEach(b => { const a = tier('A').find(x => free(x) && !mates(x, b)); if (a) L.push({ a, b, def: 1 }); });
  L.forEach(x => { x.ta = T.tier[x.a]; x.tb = T.tier[x.b]; }); W.pairs = L;
}
A.tbpick = el => { const W = WK.tb, { d, v } = el.dataset; if (!W || W.pairs) return; if (W.pick[d] === v) delete W.pick[d]; else { Object.keys(W.pick).forEach(k => { if (W.pick[k] === v) delete W.pick[k]; }); W.pick[d] = v; } wcKeepScroll(() => { autosave(); render(); }); };
// after your own choice the page stays on the tiers, so you see what came of it
const tbShow = () => wcKeepScroll(() => { autosave(); render(); if (WP.tab !== 'fmt') { WP.tab = 'fmt'; render(); } });
A.tbcall = () => { tbPairs(); tbShow(); };

// ---------- the squads of stage 4 ----------
function tbDraftStart() {
  const T = G.tb, R = tbRank(), k = Math.max(1, Math.floor(R.length / 4)), cap = R.slice(0, 4), seq = []; for (let r = 0; r < k - 1; r++) (r % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]).forEach(i => { if (cap[i]) seq.push(i); });
  T.draft = { seq, k: 0, sq: cap.map(id => [id]), left: R.slice(4) }; tbSay(`The captains of the squads: ${tbJoin(cap.map(tbNm))}.`); tbDraftRun(false);
}
// who a squad can take: no team-mates in one squad, as long as there is a choice
function tbDraftOk() { const D = G.tb.draft, S = D.sq[D.seq[D.k]], L = D.left.filter(id => !S.includes(tbMate(id))); return L.length ? L : D.left; }
function tbDraftTake(id) { const D = G.tb.draft; D.sq[D.seq[D.k]].push(id); D.left = D.left.filter(x => x !== id); D.k++; }
function tbDraftRun(all) {
  const T = G.tb, D = T.draft; if (!D) return; const top = L => L.slice().sort((a, b) => (T.sc[b] || 0) - (T.sc[a] || 0))[0];
  while (D.k < D.seq.length && D.left.length) { if (!all && tbCall(D.sq[D.seq[D.k]][0])) return; tbDraftTake(top(tbDraftOk())); }
  T.sq = D.sq.map(ids => ({ ids, d: 0, out: null, ps: [] })); T.draft = null; T.sq.forEach(s => tbSay(`${tbSqN(s)}: ${tbJoin(s.ids.map(tbNm))}.`));
}
A.tbdraft = el => { const D = G.tb.draft; if (!D || !tbDraftOk().includes(el.dataset.v)) return; tbDraftTake(el.dataset.v); tbDraftRun(false); tbShow(); };
const tbSqN = s => 'Squad ' + tbSur(s.ids[0]), tbSqOf = id => (G.tb.sq || []).find(s => s.ids.includes(id));
const tbSqLeft = () => (G.tb.sq || []).filter(s => s.out == null), tbSqKeep = () => G.tb.boss ? 1 : 2;   // two squads reach the first finale of all

// ---------- the finale ----------
function tbFinalists() {
  const T = G.tb; if (T.fz) return; let ch = T.sq ? tbSqLeft().flatMap(s => s.ids) : tbRank().slice(0, T.boss ? 3 : 4), lone = null, boss = [];
  if (!T.boss) { const s = T.pool.filter(id => T.tier[id] === 'S').sort((a, b) => T.sc[b] - T.sc[a])[0]; if (s && !ch.includes(s)) { lone = s; T.st[s] = 'in'; delete T.outAt[s]; } }
  else {
    const next = T.boss.next.concat(tbOrder().filter(id => !ch.includes(id))).filter(id => !T.boss.L.some(x => x.id === id)); boss = T.boss.L.map(x => { let id = x.id; while (id && ch.includes(id)) id = next.shift(); if (id && id !== x.id) { x.for = x.id; x.id = id; x.why = T.boss.next.includes(id) ? 'next in the Hall' : 'best rating outside the last squad'; x.king = false; } return id; }).filter(Boolean);
    tbBossTeam(ch); boss.forEach(tbBossDriver);
  }
  T.fz = { ch, lone, boss, all: ch.concat(lone ? [lone] : [], boss) };
  tbSay(boss.length ? `The Boss squad enters: ${tbJoin(boss.map(tbNm))} against ${tbJoin(ch.map(tbNm))}.` : `No Brain King yet: ${tbJoin(T.fz.all.map(tbNm))} race for the first crown.`);
}
// their cars: this season's, as good as the average car of the surviving squad
function tbBossTeam(ch) {
  const L = ch.map(id => tbTeam(id)).filter(t => t.engine), av = f => +(L.reduce((s, t) => s + f(t), 0) / Math.max(1, L.length)).toFixed(2);
  G.engines['e:' + TB_BOSS] = { name: 'Brain Kings', power: av(t => G.engines[t.engine].power), rel: av(t => G.engines[t.engine].rel) };
  G.teams[TB_BOSS] = { id: TB_BOSS, name: 'Brain Kings', full: 'Hall of Brain Kings', color: '#C9A227', engine: 'e:' + TB_BOSS, works: false, aero: av(t => t.aero), chassis: av(t => t.chassis), rel: av(t => t.rel), cars: 3, xt: true, money: 50, sponsor: 0, dev: 0, pts: 0, spent: 0 };
}
function tbBossDriver(id) {
  const T = G.tb, P = tbPeak(id); let d = G.drivers[id];
  if (!d) { const D = HIST.drivers.find(x => x[0] === id); d = G.drivers[id] = { id, name: D[1], code: D[2], num: 0, nat: D[3], age: (P ? P.y : G.year) - D[4], pace: 85, craft: 85, cons: 85, wet: 85, tyre: 85, salary: 0, until: G.year, pot: 0, team: null, pts: 0, res: [], wins: 0, pods: 0, poles: 0, careerWins: 0, titles: 0, next: null, crOut: G.year, tbLeg: 1 }; }
  crNum(G, d); (T.keep = T.keep || {})[id] = { pace: d.pace, craft: d.craft, cons: d.cons, wet: d.wet, tyre: d.tyre }; if (P) Object.keys(P.v).forEach(k => { d[k] = Math.max(d[k], P.v[k]); });
  if (T.sc[id] == null) T.sc[id] = 0;
}
// how many go out after the first and the second part
const tbCuts = n => { const a = n >= 6 ? 2 : n > 2 ? 1 : 0; return [a, Math.max(0, n - 2 - a)]; };
function tbPart1(race) {   // after 20% of the laps: places in qualifying and on the road, added up
  const W = WK.tb, F = G.tb.fz.all, q = W.q.filter(id => F.includes(id)), o = race.order().map(c => c.d.id).filter(id => F.includes(id)), L = F.map(id => ({ id, q: q.indexOf(id) + 1, o: o.indexOf(id) + 1 })).sort((a, b) => a.q + a.o - b.q - b.o || a.o - b.o);
  const out = L.slice(L.length - tbCuts(F.length)[0]).map(x => x.id).reverse(); W.p1 = { tab: L, out }; race.cars.forEach(c => { if (out.includes(c.d.id) && c.tb) { c.tb.in = 0; c.tb.go = 1; } });
  const s = `Part 1 is over: ${tbJoin(out.map(tbNm))} ${out.length > 1 ? 'are' : 'is'} out of the finale.`; race.msg('🧠 ' + s, true); tbSay(s);
}

// ---------- the race ----------
// every era has its own trouble, and it tests two of the six dimensions
const TB_ERA = y => y < 1970 ? { k: ['re', 'me'], ev: ['the engine is overheating', 'the drum brakes are fading', 'the long distance takes its toll'] } : y < 1994 ? { k: ['ca', 'ob'], ev: ['the fuel is running short', 'the turbo lag catches him out', 'a sudden shower surprises him'] } : { k: ['sa', 'sp'], ev: [y >= 2011 && y < 2026 ? 'the DRS fails' : 'the rear wing gives trouble', 'the tyres fall off the cliff', 'the pit wall guesses wrong on the pit window'] };
hxChain('raceInit', race => {
  const W = WK && WK.tb, T = tbS(); if (!W || !T || race.wk !== WK || race.sprint) return; race.cars.forEach(c => { c.share = null; });
  if (W.cur === 'duel') {
    const D = W.duel, cs = race.cars.map(c => carScore(G, c.t, race.track)); race.laps = D.laps; race.short = true; race.rules = Object.assign({}, race.rules, { twoCompound: false, sc: false, vsc: false });
    race.tb = { duel: [D.a, D.b], eq: cs.reduce((s, x) => s + x, 0) / Math.max(1, cs.length) }; fmtNoDns(race);
    race.cars.forEach((c, i) => { c.tyre = race.wet > 0.6 ? 'W' : race.wet > 0.22 ? 'I' : 'M'; c.used = new Set([c.tyre]); c.wear = 0; c.dist = -5 - i * 0.5; });
    race.msg(`🧠 Tier Breakout · the last part of the finale · ${tbNm(D.a)} against ${tbNm(D.b)} · ${D.laps} laps in equal cars, side by side. The winner is the F1 Brain King of ${G.year}.`, true); return;
  }
  tbAuto(); const F = W.st === 5 ? T.fz.all : null, z = tbSeats(T.pool.length); race.tb = { st: W.st, n: race.cars.length, zone: [], said: {} };
  if (F) { const L = W.L0 = race.laps; race.laps = W.L2 = Math.max(2, Math.round(L * 0.75)); W.L1 = clamp(Math.round(L * 0.2), 1, W.L2 - 1); race.tb.wet = Math.random() < 0.5;
    if (race.tb.wet && race.wet < 0.2 && !race.plan.some(p => p.target > 0.05)) { const a = W.L1 + 1 + Math.floor((W.L2 - W.L1) * rnd(0.1, 0.4)); race.plan = race.plan.concat([{ lap: a, target: rnd(0.4, 0.7) }, { lap: Math.min(race.laps - 1, a + rint(5, 12)), target: 0 }]).sort((x, y) => x.lap - y.lap); } }
  race.cars.forEach(c => { const id = c.d.id, live = F ? F.includes(id) : T.st[id] === 'in', k = live ? T.tier[id] || '' : '', m = live ? tbMate(id) : null, low = m && T.st[m] === 'in' && k && T.tier[m] && TB_T.indexOf(k) > TB_T.indexOf(T.tier[m]); c.tb = { in: live ? 1 : 0, k, P: live ? { S: 10, A: 5, B: 10, C: 20 }[k] || 10 : 0, slow: 0, err: 0, sp: 0, gid: null, gn: 0, gt: 0, low: low && W.st < 5 ? 1 : 0, cc: k === 'C' && m && T.st[m] === 'in' && T.tier[m] === 'C' && W.st < 5 ? 1 : 0 }; });
  const s = { 1: W.n === 1 ? `the race sets the tiers. The top 2 of qualifying and of the race fight for the ${z.S} seats in Tier S` : W.i ? `the zero-error trial for the ${z.S} seats in Tier S: the top 3 of qualifying and of the race` : 'the race sets the tiers', 2: `${tbCutN()} go out after this race`, 3: `${(W.pairs || []).length} duels for a seat`, 4: `${tbSqLeft().length} squads are left. The worst finish in a squad counts`, 5: `part 1 ends after lap ${W.L1}, and the race stops after lap ${W.L2} of ${W.L0} for the last two to start again` }[W.st];
  race.msg(`🧠 Tier Breakout · ${W.st === 5 ? 'The finale' : `Stage ${W.st}, ${TB_ST[W.st].toLowerCase()}`} · ${s}.`, true);
});
// a Tier C car starts on hard tyres in the years before engines are counted
A.startrace = (function (prev) { return function () { const W = WK && WK.tb, T = tbS(); if (W && T && W.cur !== 'duel' && W.st < 5 && G.year < 2014 && WK.grid) WK.entries.forEach(e => { if (tbPerk(e.d.id) === 'C') e.startTyre = 'H'; }); return prev.apply(this, arguments); }; })(A.startrace);
const _tb_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c) {
  let lt = _tb_lapTime.apply(this, arguments); const R = this.tb; if (!R) return lt; const b = this.track.base || 90;
  if (R.duel) return lt + b * 0.0011 * (carScore(this.G, c.t, this.track) - R.eq); const x = c.tb; if (!x || !WK || !WK.tb) return lt;
  lt -= (tbFits()[c.d.id] || 0) * b * 0.00012; if (x.k && R.st < 5 && x.in) lt += b * TB_PACE[x.k]; if (x.low) lt -= b * 0.0007; if (x.slow > 0) lt += b * 0.005; if (x.P >= 70) lt += b * 0.0007; return lt;
};
hxMul('passMul', (m, race, c) => race.tb && c.tb && c.tb.low ? m * 1.15 : m);   // the tow of his team-mate
hxVal('relMul', 1, (m, race, c) => race.tb && race.tb.st === 5 && !race.tb.wet && c.tb && c.tb.in && c.laps >= (WK.tb || {}).L1 ? m * 1.6 : m);   // part 2 of the finale is an endurance test
XPH.pitService = (function (prev) { return function (race, c) { const p = prev ? prev.apply(this, arguments) : undefined; return race.tb && c.tb && c.tb.cc ? (p == null ? rnd(2.1, 3.2) : p) + TB_CRISIS(race.G.year) : p; }; })(XPH.pitService);   // both cars of a team in Tier C
['doPit', 'aiPit'].forEach(f => { const prev = Race.prototype[f]; Race.prototype[f] = function (c) { if (this.tb && this.tb.duel && !wcEmergency(this, c)) { c.pitReq = null; return null; } return prev.apply(this, arguments); }; });
const tbAdd = (c, v) => { c.tb.P = Math.max(0, c.tb.P + v); };
const tbSee = c => c.player || c.fav;
const _tb_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  const was = !c.out, r = _tb_retire.apply(this, arguments), x = c.tb; if (!was || !x || !x.in || !this.tb) return r;
  if (/collision|contact/i.test(String(why || ''))) { const g = this.cars.filter(o => o !== c && o.tb && Math.abs(o.dist - c.dist) < 60).sort((a, b) => Math.abs(a.dist - c.dist) - Math.abs(b.dist - c.dist))[0]; if (g && !g.tb.in) { tbAdd(c, TB_GHOST); this.msg(`😰 ${c.d.code} is taken out by the ghost car of ${g.d.code}: pressure +${TB_GHOST}`, true); } x.err++; }
  else if (/accident|crash|spun|spin|wall|barrier/i.test(String(why || ''))) x.err++;
  return r;
};
// the best of a tier takes the seat of the worst of the tier above if he is in front of him: one seat a race, or every seat in a short
// season, where there is only one wipeout. Changes the tiers it is given and returns the pairs
function tbBreak(tier, was, posOf, all) {
  const out = [], al = tbAlive(); [['B', 'C'], ['A', 'B']].forEach(([hi, lo]) => { for (let g = 0; g < (all ? 20 : 1); g++) { const at = k => al.filter(id => tier[id] === k && was[id] === k).sort((a, b) => posOf(a) - posOf(b)), a = at(lo)[0], b = at(hi).pop(); if (!a || !b || posOf(a) > posOf(b)) break; tier[a] = hi; tier[b] = lo; out.push([a, b]); } }); return out;
}
// who is in danger with this order: [the zone, everybody in the order they would go], for stage 2
function tbZone(posOf, P, tier) {
  const al = tbAlive(), L = k => al.filter(id => tier[id] === k).sort((a, b) => posOf(a) - posOf(b)), E = tbCutN(), Z = [], Q = [];
  if (E) ['C', 'B', 'A'].forEach(k => { const l = L(k); if (!l.length || Z.length >= E) return; const h = Math.floor(l.length / 2), low = l.slice(h).reverse(), over = low.filter(id => P(id) >= 100).sort((a, b) => P(b) - P(a)); Z.push(...low); Q.push(...over, ...low.filter(id => !over.includes(id))); if (Z.length < E) { const up = l.slice(0, h).reverse(); Z.push(...up); Q.push(...up); } });
  return [Z, Q];
}
function tbCutN() { const T = G.tb, W = WK.tb; return W.st === 2 ? Math.max(0, Math.ceil((tbAlive().length - T.target) / Math.max(1, W.n - W.i))) : 0; }
hxChain('onLap', (race, c, n) => {
  const R = race.tb, x = c.tb; if (!R || R.duel || !x || c.out || !WK || !WK.tb) return; const W = WK.tb, L = race.laps, ord = race.order(), i = ord.indexOf(c); if (x.slow > 0) x.slow--;
  if (i === 0) {
    if (R.st === 2) { const p = new Map(ord.map((o, k) => [o.d.id, k])), car = id => race.cars.find(o => o.d.id === id); const at = id => p.get(id) ?? 99, tier = Object.assign({}, G.tb.tier); tbBreak(tier, G.tb.tier, at, W.n === 1); R.zone = tbZone(at, id => { const o = car(id); return o && o.tb ? o.tb.P : 0; }, tier)[0]; }
    if (R.st === 5 && !W.p1 && n >= W.L1) tbPart1(race);
    if (R.st === 5 && n === W.L1 + 1) race.msg(R.wet ? '🧠 Part 2: rain is on the way.' : '🧠 Part 2: an endurance test. The finalists\' cars are under more strain.', true);
  }
  if (!x.in) return;
  if (R.zone.includes(c.d.id)) tbAdd(c, 24 / L);
  const pr = (W.pairs || []).find(p => p.a === c.d.id || p.b === c.d.id); if (pr) { const o = race.cars.find(y => y.d.id === (pr.a === c.d.id ? pr.b : pr.a)); if (o && !o.out && ord.indexOf(o) < i) tbAdd(c, 10 / L); }
  // stuck behind a ghost for more than 3 laps
  const a = ord[i - 1], near = a && a.tb && !a.tb.in && !a.out && !race.sc && !race.vsc && (a.dist - c.dist) / (race.L / Math.max(60, c.curLT || 90)) < 1.3;
  if (near) { x.gn = x.gid === a.d.id ? x.gn + 1 : 1; x.gid = a.d.id; if (x.gn === 4 && x.gt < 2) { x.gt++; tbAdd(c, TB_GHOST); race.msg(`😰 ${c.d.code} is stuck behind the ghost car of ${a.d.code}: pressure +${TB_GHOST}`, tbSee(c)); } } else { x.gn = 0; x.gid = null; }
  // the trouble of the era
  if (n < L && Math.random() < 1.7 / L) {
    const E = TB_ERA(race.G.year), v = tbDims(c.d), m = (v[E.k[0]] + v[E.k[1]]) / 2, ok = Math.random() < clamp((m - 62) / 38, 0.1, 0.88), ev = race.wet > 0.3 && race.G.year >= 1970 && race.G.year < 1994 ? E.ev[2] : pick(E.ev); tbAdd(c, ok ? 5 : rnd(20, 34)); if (!ok) x.slow = 3;
    if (tbSee(c) || !ok && x.P >= 85) race.msg(`😰 ${c.d.code}: ${ev}. ${ok ? 'He keeps his head.' : `It costs him time and nerves: pressure ${Math.round(Math.min(100, x.P))}%`}`, tbSee(c));
  }
  if (x.P >= 100 && !x.full) { x.full = 1; race.msg(`🧠 ${c.d.code}'s pressure is at 100%${R.st === 2 ? '. If he ends up in the danger zone, he goes first' : ''}`, tbSee(c)); }
});
// a spin or a lock-up is an error, and being passed from a lower tier hurts
hxChain('onStep', race => {
  if (!race.tb || race.tb.duel || race.t < 0) return;
  for (const c of race.cars) { const x = c.tb; if (!x) continue; if (c.spin > 1.2) { if (!x.sp) { x.sp = 1; x.err++; if (x.in) tbAdd(c, 9); } } else if (!(c.spin > 0)) x.sp = 0;
    if (c.lastPassT != null && x.pt !== c.lastPassT) { x.pt = c.lastPassT; const o = race.cars.find(y => y.d.id === c.lastPassOver); if (x.in && o && o.tb && o.tb.in && x.k && o.tb.k && x.k > o.tb.k && x.k !== 'S') { if (TB_T.indexOf(x.k) > TB_T.indexOf(o.tb.k)) tbAdd(o, 4); tbAdd(c, -2); } } }
});

// ---------- the result ----------
// the efficiency score: 50 for the result, 20 for qualifying, 30 for driving without errors (10 off for each)
function tbEff(r, n, q, err, laps) { const f = k => n > 1 ? clamp((n - k) / (n - 1), 0, 1) : 1, a = r.out ? 0 : 50 * f(r.pos), b = 20 * f(q), c = Math.max(0, 30 - 10 * err) * (r.out ? clamp((r.laps || 0) / Math.max(1, laps), 0, 1) : 1); return [Math.round(a + b + c), Math.round(a), Math.round(b), Math.round(c)]; }
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  if (G0 === G && wk && wk.tb && race && race.tb && !race.tb.duel && !race.sprint && tbS() && !wk.tb.settled) { try { tbSettle(wk.tb, race, G.results[G.results.length - 1], out); } catch (e) { console.error('tb', e); } }
  return out;
}; })(applyRaceResult);
function tbOut(id, how) { const T = G.tb; if (T.st[id] !== 'in') return; T.st[id] = 'out'; T.outAt[id] = { r: WK.tb.r + 1, how, k: (WK.tb.r + 1) * 100 + Object.keys(T.outAt).length }; }
const tbSwap = (a, b) => { const T = G.tb, x = T.tier[a]; T.tier[a] = T.tier[b]; T.tier[b] = x; };
function tbSettle(W, race, s, out) {
  W.settled = true; const T = G.tb, rows = s.rows, n = rows.length, car = id => race.cars.find(c => c.d.id === id), Q = W.q || WK.grid.map(e => e.d.id), F = W.st === 5 ? T.fz.all : null, al = F || tbAlive(), row = id => rows.find(r => r.id === id), pos = id => (row(id) || { pos: 999 }).pos, prs = id => { const c = car(id); return c && c.tb ? Math.min(100, Math.round(c.tb.P)) : 0; };
  const h = { round: W.r + 1, st: W.st, i: W.i, track: WK.track.short, rows: [], ch: [], out: [], over: [], zone: [], swap: [], tier: Object.assign({}, T.tier) };
  // the score takes the place of the points
  rows.forEach(r => {
    const c = car(r.id), live = al.includes(r.id), [v, a, b, d] = tbEff(r, n, Math.max(1, Q.indexOf(r.id) + 1), (c && c.tb ? c.tb.err : 0) + (c && c.penalty > 0 ? 1 : 0), race.laps); h.rows.push({ id: r.id, pos: r.pos, out: r.out || null, v, p: [a, b, d], live: live ? 1 : 0, P: live ? prs(r.id) : 0 });
    r.pts = live ? v : 0; if (live) T.sc[r.id] = (T.sc[r.id] || 0) + v; const D = G.drivers[r.id], t = G.teams[r.team]; if (D) { D.pts = T.sc[r.id] || 0; if (D.res && D.res.length) D.res[D.res.length - 1] = r.pts; } if (t) t.pts += r.pts;
    const m = F ? 0.4 : live ? TB_PAY[T.tier[r.id]] || 1 : 0.3; if (t && t.id !== TB_BOSS) { t.money += m; if (out && out.moneyLog && out.moneyLog.player && t.id === G.player) out.moneyLog.player.income += m; }
    if (live && (!T.best || v > T.best.v)) T.best = { id: r.id, v, r: W.r + 1 };
  });
  const eff = id => (h.rows.find(x => x.id === id) || { v: 0 }).v, byPos = L => L.slice().sort((a, b) => pos(a) - pos(b));
  if (W.st === 1) {
    const z = tbSeats(al.length), last = W.i === W.n - 1, k = W.n === 1 ? 2 : 3, fin = byPos(al), cand = [...new Set(Q.filter(id => al.includes(id)).slice(0, k).concat(fin.slice(0, k)))];
    const seat = L => { const o = [z.S, z.A, z.B, z.C]; let i = 0; L.forEach(id => { while (i < 3 && !o[i]) i++; T.tier[id] = TB_T[i]; o[i]--; }); };
    if (W.n === 1 || W.i) cand.forEach(id => { T.trial[id] = Math.max(T.trial[id] || 0, eff(id)); });
    if (W.i === 0) seat(fin);   // round 1: by the result
    if (last && Object.keys(T.trial).length) { const top = Object.keys(T.trial).sort((a, b) => T.trial[b] - T.trial[a] || pos(a) - pos(b)).slice(0, z.S), rest = (W.n === 1 ? fin : tbRank()).filter(id => !top.includes(id)); seat(top.concat(rest)); }
    h.cand = W.n === 1 || W.i ? cand.map(id => [id, eff(id)]).sort((a, b) => b[1] - a[1]) : null; if (last) { T.set = true; tbSay(`Tier S is decided: ${tbJoin(tbTierIds('S').map(tbNm))}.`); }
  }
  // the duels: the better finish wins the seat
  if (W.st === 2 || W.st === 3) (W.pairs || []).forEach(p => { const w = pos(p.a) < pos(p.b) ? p.a : p.b; h.ch.push(Object.assign({}, p, { w })); if (w === p.a) { tbSwap(p.a, p.b); h.swap.push([p.a, p.b]); if (p.tb === 'S') tbSay(`${tbNm(p.a)} beats ${tbNm(p.b)} and takes his seat in Tier S.`); } });
  if (W.st === 2) {
    const E = tbCutN(); h.swap.push(...tbBreak(T.tier, h.tier, pos, W.n === 1)); const [Z, L] = tbZone(pos, prs, T.tier); h.zone = Z;   // break out, or go out
    h.over = L.slice(0, E).filter(id => Z.includes(id) && prs(id) >= 100);
    L.slice(0, E).reverse().forEach(id => { tbOut(id, h.over.includes(id) ? `pressure at 100% in the danger zone of Tier ${T.tier[id]}` : `knocked out of Tier ${T.tier[id]}`); h.out.unshift(id); });
    if (h.out.length) { tbSay(`${tbJoin(h.out.map(tbNm))} ${h.out.length > 1 ? 'are' : 'is'} knocked out${h.over.length ? ` (${tbJoin(h.over.map(tbSur))} with the pressure at 100%)` : ''}. ${tbAlive().length} are left.`); news(G, `🧠 Tier Breakout: ${tbJoin(h.out.map(tbNm))} ${h.out.length > 1 ? 'are' : 'is'} knocked out.`); }
  }
  if (W.st === 4 && T.sq) {
    const S = tbSqLeft(); h.sq = S.map(q => { const w = q.ids.map(id => ({ id, v: row(id) && !row(id).out ? pos(id) : n })).sort((a, b) => b.v - a.v)[0]; q.d += w.v; q.ps.push(w.v); return { c: q.ids[0], w: w.id, v: w.v, d: q.d }; });
    const K = T.sq.length - tbSqKeep(), gone = T.sq.length - S.length, due = Math.min(K, Math.floor((W.i + 1) * K / W.n)) - gone;
    S.slice().sort((a, b) => b.d - a.d || b.ps[b.ps.length - 1] - a.ps[a.ps.length - 1]).slice(0, Math.max(0, due)).reverse().forEach(q => { q.out = W.r + 1; q.ids.slice().reverse().forEach(id => { tbOut(id, `${tbSqN(q)} went out`); h.out.unshift(id); }); tbSay(`${tbSqN(q)} is out: ${tbJoin(q.ids.map(tbNm))}.`); news(G, `🧠 Tier Breakout: ${tbSqN(q)} is out.`); });
  }
  if (W.st === 5) {
    if (!W.p1) tbPart1(race); const L = byPos(F.filter(id => !W.p1.out.includes(id))), b = L.slice(2).reverse(); W.p2 = { out: b, tab: L.map(id => [id, pos(id)]) }; W.duel = { a: L[0], b: L[1], laps: Math.max(3, W.L0 - W.L2) };
    tbSay(`${b.length ? `Part 2 is over: ${tbJoin(b.map(tbNm))} ${b.length > 1 ? 'are' : 'is'} out. ` : ''}${tbNm(L[0])} and ${tbNm(L[1])} start again for the crown.`);
  }
  // a retirement hurts the team-mate in a higher tier: 3 places on the next grid
  if (W.st < 4 && T.set) al.forEach(id => { const m = tbMate(id), r = row(id); if (r && r.out && m && T.st[m] === 'in' && T.st[id] === 'in' && h.tier[m] && h.tier[id] && TB_T.indexOf(h.tier[id]) > TB_T.indexOf(h.tier[m])) { T.pen[m] = 3; h.pen = (h.pen || []).concat(m); } });
  T.hist.push(h); (G.tbWins = G.tbWins || []).push([WK.track.id, rows[0].id, rows.map(r => r.id)]); if (G.tbWins.length > 120) G.tbWins.shift(); autosave();
}
const tbTierIds = k => tbRank().filter(id => G.tb.tier[id] === k);

// ---------- the last two ----------
let TB_GP = null;   // the Grand Prix, put back after the 1v1
const tbOpen = () => { const W = WK && WK.tb, T = tbS(); return !!(W && T && W.st === 5 && W.settled && W.duel && !T.fin); };
A.startrace = (function (prev) { return function () {
  const W = WK && WK.tb; if (!W || W.cur !== 'duel') return prev.apply(this, arguments);
  const keep = WK.grid; WK.grid = [W.duel.a, W.duel.b].map(id => WK.entries.find(e => e.d.id === id)).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak'; WK.salt = 'tb1v1';
  try { return prev.apply(this, arguments); } finally { WK.grid = keep; delete WK.salt; }
}; })(A.startrace);
A.tbduel = () => { if (!tbOpen()) return; WK.tb.cur = 'duel'; A.startrace(); };
function tbDuelSim() { if (!tbOpen()) return; WK.tb.cur = 'duel'; A.startrace(true); if (RACE && RACE.tb && RACE.tb.duel) raceToFlag(); else { const D = WK.tb.duel; WK.tb.cur = null; tbCrown(D.a, D.b, ''); } }
A.tbduelsim = () => { tbDuelSim(); render(); window.scrollTo(0, 0); };
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.tb; if (!R || R.sprint || !R.tb || !W) return prev.apply(this, arguments);
  if (!R.tb.duel) { TB_GP = R; return prev.apply(this, arguments); }
  cancelAnimationFrame(raf); const o = R.order(), c = o.filter(x => !x.out).concat(o.filter(x => x.out)), w = c[0].d.id, l = w === W.duel.a ? W.duel.b : W.duel.a;
  tbCrown(w, l, c[1] && !c[1].out && c[0].finishT != null && c[1].finishT != null ? (c[1].finishT - c[0].finishT).toFixed(3) + ' s' : 'the other car retired');
  W.cur = null; RACE = TB_GP && TB_GP.wk === WK ? TB_GP : null; WK.stage = 'results'; autosave(); if (!E14_BG) { render(); window.scrollTo(0, 0); }
}; })(finishRace);
function tbCrown(w, l, gap) {
  const T = G.tb, W = WK.tb; if (T.fin) return; Object.assign(W.duel, { w, l, gap }); T.fin = [w, l].concat(W.p2.out.slice().reverse(), W.p1.out.slice().reverse());
  const n = id => Math.max(1, T.hist.filter(h => h.rows.some(x => x.id === id && x.live)).length), sc = Object.fromEntries(T.pool.map(id => [id, Math.round((T.sc[id] || 0) / n(id) * 10) / 10]));
  G.tbHall = G.tbHall || {}; G.tbHall[G.year] = { id: w, name: tbNm(w), ru: l, eff: (T.best || {}).id || l, best: T.best ? T.best.v : 0, ord: tbOrder().filter(id => id !== w).slice(0, 8), sc, boss: T.fz.boss.includes(w) ? 1 : 0 };
  Object.entries(T.keep || {}).forEach(([id, v]) => Object.assign(G.drivers[id], v)); T.fin.forEach(id => { const d = G.drivers[id]; if (d) { if (!(d.pts > 0)) d.pts = 1; if (d.tbLeg) d.retired = true; if (!d.team) d.team = TB_BOSS; } });
  T.names = Object.fromEntries(T.fin.map(id => [id, [tbNm(id), tbTeam(id).name, tbTeam(id).color]]));
  const t = `${tbNm(w)} beats ${tbNm(l)}${gap && /\d/.test(gap) ? ` by ${gap}` : ''} and is the F1 Brain King of ${G.year}.`; tbSay(t); news(G, '👑 ' + t); autosave();
}
// nobody leaves the last weekend before the crown is decided
const tbGate = prev => function (el) { if (tbOpen()) { if (el && el.dataset) return A.tbduel(); tbDuelSim(); } return prev.apply(this, arguments); };
A.tohq = tbGate(A.tohq); A.endseason = tbGate(A.endseason);
endSeasonTimeline = (function (prev) { return function () { const s = prev.apply(this, arguments); if (s && s.champ && s.champ.team === TB_BOSS) s.champ.color = '#C9A227'; return s; }; })(endSeasonTimeline);
// the team of the Boss squad goes when the season is over; after the last real season it must be gone before the teams hire
A.endseason = (function (prev) { return function () {
  const gone = () => { delete G.teams[TB_BOSS]; delete G.engines['e:' + TB_BOSS]; };
  if (tbOn() && !HIST.years[G.year + 1] && G.tb && G.tb.boss) { Object.values(G.drivers).forEach(d => { if (d.team === TB_BOSS) d.team = (G.tb.boss.L.find(x => x.id === d.id) || {}).left || null; }); gone(); }
  const r = prev.apply(this, arguments); if (G && G.teams[TB_BOSS] && !tbOn()) gone(); return r;
}; })(A.endseason);
WK_GO.push(() => tbOpen() ? ['Start the 1v1', 'tbduel'] : '');

// ---------- what is said ----------
function tbSay(s) { const T = G.tb; if (!T) return; T.comm.push({ r: G.round + (WK && WK.tb && WK.tb.settled ? 0 : 1), s }); if (T.comm.length > 120) T.comm.shift(); }

// ---------- the pages ----------
const tbTag = k => `<i class="tb-k" style="--k:${TB_COL[k] || '#8B949E'}">${k || '–'}</i>`;
// a driver as a tile in his team's colours
function tbTile(id, o = {}) {
  const t = tbTeam(id), d = G.drivers[id] || {}; return `<${o.a ? `button data-a="${o.a}" data-v="${id}"${o.d ? ` data-d="${o.d}"` : ''}` : `div data-prof="${id}"`} class="tb-d ${tbMine(id) ? 'me' : ''} ${o.cls || ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><span>${dkFlag(d.nat)}<b>${esc(tbSur(id))}</b></span><small>${o.x != null ? o.x : G.tb.sc[id] || 0}</small></${o.a ? 'button' : 'div'}>`;
}
function tbSteps() {
  const p = tbP(Math.min(G.round, G.cal.length - 1)), now = WK && WK.tb ? WK.tb.st : p.st;
  return `<div class="tb-steps">${[1, 2, 3, 4, 5].filter(tbSpan).map(k => `<div class="${G.tb && G.tb.fin || k < now ? 'done' : k === now ? 'now' : ''}"><small>${/to/.test(tbSpan(k)) ? 'Rounds' : 'Round'} ${tbSpan(k)}</small><b>${TB_ST[k]}</b></div>`).join('')}</div>`;
}
function tbPyr() {
  const T = G.tb; if (!T.line || !Object.keys(T.tier).length) return `<p class="dk-mut">The tiers are set after round 1.</p>`;
  const h = T.hist[T.hist.length - 1], z = WK && WK.tb && WK.tb.st === 2 && !WK.tb.settled ? tbCutN() : 0;
  return `<div class="tb-pyr">${TB_T.map(k => { const L = tbTierIds(k); if (!L.length && k !== 'C') return ''; const up = id => h && h.tier[id] && h.tier[id] !== T.tier[id] ? TB_T.indexOf(h.tier[id]) > TB_T.indexOf(k) ? ' up' : ' dn' : '';
    return `<section class="tb-t ${k}" style="--k:${TB_COL[k]}"><h4><i>${k}</i><span><b>${TB_TN[k]}</b><small>${TB_TX[k]}</small></span></h4><div>${L.map(id => tbTile(id, { cls: up(id) })).join('') || '<p class="dk-mut">Nobody is left in Tier C.</p>'}</div></section>`; }).join('')}</div>${z ? `<p class="dk-mut">${z === 1 ? 'One driver goes' : `${wpNum(z).replace(/^./, c => c.toUpperCase())} drivers go`} out after this race. ${tbAlive().length} are left, and ${T.target} will reach the squads.</p>` : ''}`;
}
function tbDimsHtml(t) { const w = tbWeights(t), m = Math.max(...Object.values(w)); return `<div class="tb-dims">${TB_DIM.map(([k, n]) => `<div><span>${n}</span><i><i style="width:${(w[k] / m * 100).toFixed(0)}%"></i></i><b>${Math.round(w[k])}%</b></div>`).join('')}</div>`; }
const tbH = (t, x = '') => `<h3 class="grp-h">${t}${x ? ` <span class="dk-mut small">${x}</span>` : ''}</h3>`;
// duels: a v b, with the winner once the race is over
const tbVs = L => `<div class="tb-vsl">${L.map(p => `<div class="tb-vs">${tbTag(p.ta)}${tbTile(p.a, { x: p.w ? p.w === p.a ? 'takes the seat' : '' : 'attacks', cls: p.w && p.w !== p.a ? 'lost' : '' })}<em>v</em>${tbTag(p.tb)}${tbTile(p.b, { x: p.w ? p.w === p.b ? 'keeps the seat' : '' : 'defends', cls: p.w && p.w !== p.b ? 'lost' : '' })}</div>`).join('')}</div>`;
function tbSqHtml() {
  const T = G.tb, D = T.draft, L = D ? D.sq.map(ids => ({ ids, d: 0, out: null, ps: [] })) : T.sq || []; if (!L.length) return '';
  return `<div class="tb-sqs">${L.map((s, i) => `<section class="${s.out != null ? 'gone' : ''} ${D && D.k < D.seq.length && D.seq[D.k] === i ? 'now' : ''}"><h4><b>${esc(tbSqN(s))}</b><span>${s.out != null ? `Out, round ${s.out}` : D ? '' : `${s.d} danger`}</span></h4>${s.ids.map((id, j) => tbTile(id, { x: [j ? '' : 'Captain', T.tier[id] ? 'Tier ' + T.tier[id] : ''].filter(Boolean).join(', ') })).join('')}</section>`).join('')}</div>`;
}
const tbBossHtml = L => `<div class="tb-sqs">${L.map(x => { const d = G.drivers[x.id], h = d || HIST.drivers.find(q => q[0] === x.id); return `<section class="boss"><h4><b>${dkFlag(d ? d.nat : h ? h[3] : '')} ${esc(tbNm(x.id))}</b></h4><p>${esc(x.why.charAt(0).toUpperCase() + x.why.slice(1))}${x.left ? '. Sits out the regular season' : ''}.</p></section>`; }).join('')}</div>`;
// what you have to decide before the weekend starts
function tbAskHtml() {
  const T = G.tb, W = WK.tb, D = T.draft;
  if (D && D.k < D.seq.length) { const c = D.sq[D.seq[D.k]][0]; return `${tbH(`${esc(tbNm(c))} picks a driver`, 'team-mates can’t be in the same squad')}<div class="tb-pool">${tbDraftOk().map(id => tbTile(id, { a: 'tbdraft' })).join('')}</div>`; }
  if (W.st === 3 && !W.pairs) return tbToAsk().map(a => `${tbH(`${esc(tbNm(a))} calls out…`, 'a win in the race takes the seat')}<div class="tb-pool w">${tbTierIds('S').concat(tbTierIds('A')).filter(b => tbMate(a) !== b).map(b => tbTile(b, { a: 'tbpick', d: a, x: `Tier ${T.tier[b]}, chance ${Math.round(clamp(tbWin(a, b), 0.03, 0.97) * 100)}%`, cls: W.pick[a] === b ? 'on' : '' })).join('')}</div>`).join('');
  return '';
}
function tbFinHtml() {
  const T = G.tb, F = T.fz, W = WK && WK.tb && WK.tb.st === 5 ? WK.tb : null; if (!F) return ''; const st = id => T.fin ? T.fin[0] === id ? 'Brain King' : T.fin[1] === id ? 'Second' : W && W.p1.out.includes(id) ? 'Out in part 1' : 'Out in part 2' : W && W.p1 && W.p1.out.includes(id) ? 'Out in part 1' : W && W.p2 && W.p2.out.includes(id) ? 'Out in part 2' : W && W.duel ? 'In the 1v1' : '', box = (n, L) => `<section><h4><b>${n}</b></h4>${L.map(id => tbTile(id, { x: st(id), cls: /^Out/.test(st(id)) ? 'lost' : '' })).join('')}</section>`;
  return `<div class="tb-sqs">${F.boss.length ? box('The surviving squad', F.ch) + box('The Boss squad', F.boss) : tbSqLeft().map(s => box(esc(tbSqN(s)), s.ids)).join('') + (F.lone ? box('Best of Tier S', [F.lone]) : '')}</div>`;
}
const tbCommHtml = n => { const L = G.tb.comm.slice(-n).reverse(); return L.length ? `<div class="wc-comm ld-comm"><div class="wc-ch">What happened</div>${L.map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('')}</div>` : ''; };
function tbTab() {
  const T = G.tb, W = WK.tb, ask = tbAskHtml(); let h = tbSteps() + ask;
  if (T.draft || W.st === 4) h += tbH('The squads', T.draft ? '' : 'every race adds the worst finish of a squad to its danger. A retirement counts as last') + tbSqHtml();
  if (W.st === 5) h += tbH('The finale', W.L0 ? `part 1 to lap ${W.L1}, part 2 to lap ${W.L2}, then ${W.L0 - W.L2} laps for the last two` : 'part 1 is qualifying and 20% of the laps, part 2 goes to 75%, then the last two start again') + tbFinHtml();
  if (W.pairs && W.pairs.length && !W.settled) h += tbH('The duels in this race', 'the better finish gets the higher seat') + tbVs(W.pairs);
  if (W.st < 4) h += tbH('The tiers', 'the number is the total efficiency score') + tbPyr();
  return h + tbH('What this circuit asks for') + tbDimsHtml(WK.track) + tbCommHtml(6);
}
WKF.tb = {
  on: () => !!(WK && WK.tb && tbS()), nopts: true, name: 'Tier Breakout', tab: 'Tiers', at: () => [!!G.tb.draft, !!WK.tb.pairs, !!G.tb.fin].join(), html: tbTab,
  next() {
    const W = WK.tb, T = G.tb, D = T.draft; if (WK.stage === 'fp' && WK.session === 1 && !fpLive()) {
      if (D && D.k < D.seq.length) return { code: 'PICK', title: 'THE DRAFT', long: 'THE DRAFT', name: 'The squad draft', text: ['The four best drivers are captains and pick their squads in turn.', 'Your driver is a captain. The weakest finish in a squad is the one that counts, so pick someone who gets home.'], rows: [['flag', 'Still to pick', D.left.length]], act: { label: '' } };
      if (W.st === 3 && !W.pairs) { const n = tbToAsk(); return { code: 'CALL', title: 'THE CALL-OUTS', long: 'THE CALL-OUTS', name: 'The call-outs', text: ['Drivers in Tier B and C name a rival in Tier A or S. Whoever finishes higher in the race gets the higher seat.', `${esc(tbJoin(n.map(tbNm)))} can call somebody out. If you don’t choose, the best chance is taken.`], rows: [['flag', 'Challengers', tbTierIds('B').length + tbTierIds('C').length]], act: { a: 'tbcall', label: 'Send the call-outs' } }; }
    }
    if (WK.stage !== 'grid') return null;
    const f = WKF.tb.next; let x; WKF.tb.next = null; try { x = wpNow(); } finally { WKF.tb.next = f; } if (!x || !x.text) return x;
    const E = tbCutN(); x.text = [x.text[0].replace(' for the points.', '.'), { 1: W.n === 1 || W.i ? 'The best efficiency scores of the race earn a seat in Tier S. Errors cost 10 points each.' : 'The result sets the four tiers.', 2: E ? `${E === 1 ? 'One driver goes' : `${wpNum(E).replace(/^./, c => c.toUpperCase())} drivers go`} out after the race.` : 'Nobody goes out after this race.', 3: 'Whoever finishes higher in a duel gets the higher seat.', 4: 'The worst finish in a squad counts.', 5: 'The race stops at 75%. The last two finalists then start again side by side.' }[W.st]]; return x;
  }
};
// after the race
function tbPost() {
  const T = tbS(), W = WK && WK.tb, h = T && W && W.settled ? T.hist[T.hist.length - 1] : null; if (!h) return ''; let o = '';
  const tiles = (L, x) => `<div class="tb-pool">${L.map(id => tbTile(id, { x: x(id) })).join('')}</div>`, r = id => h.rows.find(q => q.id === id) || {};
  if (W.st === 5) {
    const D = W.duel; o += tbH('The finale') + tbFinHtml(); if (T.fin) o += `<div class="tb-crown">${esc(tbNm(T.fin[0]))} is the F1 Brain King of ${G.year}<small>${T.fz.boss.includes(T.fin[0]) ? 'The Boss squad keeps the crown.' : G.tb.boss ? 'The Hall has a new name.' : 'The first name in the Hall of Brain Kings.'}${D.gap && /\d/.test(D.gap) ? ` He won the 1v1 by ${D.gap}.` : ''}</small></div>`;
    else o += `<p>${esc(tbNm(D.a))} and ${esc(tbNm(D.b))} start again side by side: ${D.laps} laps in equal cars for the crown.</p>${pgBts([pgBt('Start the 1v1', 'tbduel', {}, { cls: 'red' }), pgBt('Simulate it', 'tbduelsim')])}`;
  }
  if (h.cand) o += tbH('The fight for Tier S', T.set ? 'the best efficiency scores get the seats' : 'the best score of the trial rounds counts') + tiles(h.cand.map(x => x[0]), id => `${h.cand.find(x => x[0] === id)[1]}${T.set && T.tier[id] === 'S' ? ', Tier S' : ''}`);
  if (h.out.length) o += tbH('Knocked out', W.st === 4 ? 'the whole squad goes' : h.over.length ? `${esc(tbJoin(h.over.map(tbSur)))} went first, with the pressure at 100%` : 'they race on as ghosts') + tiles(h.out, id => W.st === 4 ? `P${r(id).pos}` : `${r(id).out ? 'Retired' : 'P' + r(id).pos}, pressure ${r(id).P}%`);
  if (h.sq) o += tbH('The squads', 'danger is the worst finish of each race, added up') + tbSqHtml();
  if (h.ch.length) o += tbH('The duels') + tbVs(h.ch);
  if (W.st < 4) o += tbH('The tiers now') + tbPyr() + (h.pen ? `<p class="dk-mut">${esc(tbJoin(h.pen.map(tbNm)))} will start the next race 3 places further back, because the team-mate in a lower tier retired.</p>` : '');
  const top = h.rows.filter(x => x.live).sort((a, b) => b.v - a.v);
  o += tbH('Efficiency scores') + pgTable([['#', 6, 'n'], ['Driver', 34], ['Tier', 8, 'c'], ['Race', 11, 'ra hm'], ['Qualifying', 13, 'ra hm'], ['No errors', 13, 'ra hm'], ['Score', 15, 'ra']], top.map((x, i) => { const d = G.drivers[x.id]; return { col: tbTeam(x.id).color, prof: x.id, me: tbMine(x.id), c: [i + 1, pgDrv(d), W.st < 5 && T.tier[x.id] ? tbTag(T.tier[x.id]) : '', ...x.p, `<b>${x.v}</b>`] }; }));
  return `<div class="tb">${o}</div>`;
}
WK_MORE.push(tbPost);
// the headquarters
function tbHQ() {
  const T = tbInit(); if (!T) return '<p>Tier Breakout is not running this season.</p>'; if (!T.line) return tbSteps() + `<p class="dk-mut">The line-ups are locked when the first weekend begins. The tiers are set after round 1.</p>${T.boss ? tbH(`The Boss squad of ${G.year}`) + tbBossHtml(T.boss.L) : ''}${tbHallHtml()}`;
  const nt = G.round < G.cal.length ? roundTrack(G, G.round) : null, gone = T.pool.filter(id => T.st[id] === 'out').sort((a, b) => T.outAt[b].k - T.outAt[a].k), lw = nt ? tbWeights(nt) : null;
  const dims = pgTable([['#', 5, 'n'], ['Driver', 28], ['Tier', 7, 'c'], ...TB_DIM.map(x => [x[1], 10, 'ra hm']), ['Score', 10, 'ra']], tbRank().map((id, i) => { const d = G.drivers[id], v = tbDims(d); return { col: tbTeam(id).color, prof: id, me: tbMine(id), c: [i + 1, pgDrv(d), T.tier[id] ? tbTag(T.tier[id]) : '', ...TB_DIM.map(x => Math.round(v[x[0]])), `<b>${T.sc[id] || 0}</b>`] }; }));
  return `<div class="tb">${tbSteps()}${T.fin ? `<div class="tb-crown">${esc(tbNm(T.fin[0]))} is the F1 Brain King of ${G.year}</div>` : ''}${T.fz ? tbH('The finale') + tbFinHtml() : ''}${T.sq ? tbH('The squads') + tbSqHtml() : ''}${T.sq ? '' : tbH('The tiers', 'the number is the total efficiency score') + tbPyr()}
    ${nt ? tbH(`What ${esc(nt.name)} asks for`) + tbDimsHtml(nt) : ''}${tbH('Still in', `${tbAlive().length} of ${T.pool.length} drivers`)}${dims}${gone.length ? tbH('Ghosts', 'they race on, but they can’t win anything') + pgTable([['Driver', 40], ['Out in', 14], ['Why', 46]], gone.map(id => ({ col: tbTeam(id).color, prof: id, me: tbMine(id), c: [pgDrv(G.drivers[id]), `Round ${T.outAt[id].r}`, esc(T.outAt[id].how.replace(/^./, c => c.toUpperCase()))] }))) : ''}
    ${T.boss ? tbH(`The Boss squad of ${G.year}`, 'in this season’s cars, at their peak') + tbBossHtml(T.boss.L) : ''}${tbHallHtml()}${tbCommHtml(14)}</div>`;
}
function tbHallHtml() {
  const H = tbHall(G.year + (G.tbHall && G.tbHall[G.year] ? 1 : 0)), K = tbKings(H).sort((a, b) => b.n - a.n || a.ys[0] - b.ys[0]); if (!K.length) return tbH('The Hall of Brain Kings') + '<p class="dk-mut">Nobody yet. The winner of this season is the first.</p>';
  return tbH('The Hall of Brain Kings', H.some(h => h.real) ? 'the seasons before your save began count with their real champions' : '') + `<div class="tb-hall">${K.map(k => `<div><b>${esc(k.name)}</b><span>${k.n > 1 ? k.n + ' crowns' : '1 crown'}</span><small>${k.ys.join(', ')}</small></div>`).join('')}</div>`;
}
function tbHqCard(n) {
  const T = tbS(); if (!T || !T.line) return T ? pgBox('Tier Breakout', pgTx('The tiers are set after round 1.')) : ''; const L = tbOrder().filter(id => G.drivers[id]);
  return pgBox('Tier Breakout', (T.fin ? pgTx(`${esc(tbNm(T.fin[0]))} is the Brain King of ${G.year}.`) : '') + pgTable([['#', 11, 'n'], ['Driver', 52], ['Tier', 13, 'c'], ['Score', 24, 'ra']], L.slice(0, Math.max(n, 12)).map((id, i) => ({ col: tbTeam(id).color, prof: id, me: pgMe(G.drivers[id]), cls: T.st[id] === 'in' || T.fin && T.fin.includes(id) ? '' : 'gone', c: [i + 1, pgNm(tbNm(id)), T.st[id] === 'in' && T.tier[id] ? tbTag(T.tier[id]) : '', T.sc[id] || 0] }))), T.fin ? '' : `${tbAlive().length} drivers left`);
}
hqTabs = (function (prev) { return function () { const t = prev.apply(this, arguments); if (tbOn() && !t.includes('tier')) t.splice(t.indexOf('standings') + 1, 0, 'tier'); return t; }; })(hqTabs);
TAB_NAMES.tier = 'Tier Breakout'; HQ_FMT.tier = tbHQ;
SEASON_X.push(s => { const h = G.tbHall && G.tbHall[s.year], T = G.tb; if (!h || !T || T.year !== s.year || !T.names) return ''; return pgBox(`F1 Brain King of ${s.year}`, `<div class="tb-crown">${esc(h.name)}<small>${h.boss ? 'The Boss squad keeps the crown.' : 'A new name in the Hall of Brain Kings.'}</small></div>` + pgTable([['#', 12, 'n'], ['The finale', 48], ['', 40]], T.fin.map((id, i) => { const [n, t, c] = T.names[id]; return { col: c, c: [i + 1, pgNm(n), esc(t)] }; }))); });

// ---------- the live board, in its tab beside the driver list ----------
FMT_BOARD_IDS.push('tbsb');
fmtOfRace = (function (prev) { return function (R) { return R && R.tb && !R.sprint ? 'Tier Breakout' : prev.apply(this, arguments); }; })(fmtOfRace);
function tbBoard() {
  const el = fmtBoardEl('tbsb', 'ar-sb tb-sb'); if (!el) return; const R = RACE, X = R.tb, W = WK.tb, T = G.tb, ord = R.order(), at = id => ord.findIndex(c => c.d.id === id) + 1; let strip = '', head = '';
  if (X.duel) head = `The last two · ${R.laps} laps in equal cars`;
  else if (X.st === 1) head = W.n === 1 || W.i ? 'The fight for Tier S' : 'The race sets the tiers';
  else if (X.st === 2) head = `${tbCutN()} go out · danger zone: ${X.zone.map(tbCd).join(', ') || 'after lap 1'}`;
  else if (X.st === 3) head = 'The better finish gets the higher seat';
  else if (X.st === 4) { head = 'The worst finish in a squad counts'; const L = tbSqLeft().map(s => { const w = Math.max(...s.ids.map(id => { const c = ord[at(id) - 1]; return !c || c.out ? R.cars.length : at(id); })); return [s, w, s.d + w]; }).sort((a, b) => a[2] - b[2]); strip = `<div class="tb-strip">${L.map(([s, w, d]) => `<span><b>${esc(tbSur(s.ids[0]))}</b><small>worst P${w}</small><em>${d}</em></span>`).join('')}</div>`; }
  else head = W.p1 ? `Part 2, to lap ${W.L2}` : `Part 1, to lap ${W.L1}`;
  const rows = ord.map((c, i) => {
    const id = c.d.id, x = c.tb || {}, pr = !X.duel && x.in && (W.pairs || []).find(p => p.a === id || p.b === id), ri = pr && (pr.a === id ? pr.b : pr.a), s = X.st === 4 && tbSqOf(id), zone = X.st === 2 && X.zone.includes(id);
    const st = c.out ? 'OUT' : X.duel ? '' : !x.in ? x.go ? 'OUT OF THE FINALE' : 'GHOST' : zone ? '<b class="ld-dn">DANGER</b>' : ri ? `<b class="${at(id) < at(ri) ? 'ld-up' : 'ld-dn'}">${at(id) < at(ri) ? 'BEATS' : 'BEHIND'} ${esc(tbCd(ri))}</b>` : s ? esc(tbSur(s.ids[0]).toUpperCase()) : X.st === 5 ? T.fz.boss.includes(id) ? 'BOSS' : 'FINALIST' : '';
    return `<div class="wc-avr ${c.player ? 'me' : ''} ${x.in || X.duel ? '' : 'gh'}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${x.in && x.k && X.st < 5 ? tbTag(x.k) : ''}</em>${x.in ? `<small class="pr ${x.P >= 85 ? 'hi' : x.P >= 60 ? 'mid' : ''}"><i style="width:${Math.min(100, x.P)}%"></i><u>${Math.round(Math.min(100, x.P))}</u></small>` : '<small></small>'}<small class="st">${st}</small></div>`;
  }).join('');
  setHtml(el, `<div class="wc-avh">TIER BREAKOUT${X.duel || X.st === 5 ? ' · THE FINALE' : ` · STAGE ${X.st}`}</div><div class="ar-rb">${esc(head)}</div>${strip}<div class="ld-colh"><span>POS</span><span>DRIVER</span><span>${X.duel || X.st === 5 ? '' : 'TIER'}</span><span>${X.duel ? '' : 'PRESSURE'}</span><span>STATUS</span></div>${rows}`);
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments); if (RACE && RACE.tb && WK && WK.tb && tbS()) { tbBoard(); fmtDock(); fmtSessTitle(`TIER BREAKOUT · ${RACE.tb.duel ? 'THE LAST TWO' : RACE.tb.st === 5 ? 'THE FINALE' : `STAGE ${RACE.tb.st}: ${TB_ST[RACE.tb.st].toUpperCase()}`}`); } return r;
}; })(updateRaceUI);

// ---------- the FIA papers ----------
function tbDocs() {
  const W = WK.tb, T = G.tb, have = k => docState().list.some(d => d.key === k), race = docSched(WK).race, E = id => tbNm(id), h = T.hist[T.hist.length - 1], now = h && h.round === W.r + 1 ? h : null;
  const add = (k, title, desc, min, head, rows, notes) => { if (!have(k)) docAdd(k, title, desc, race[0], race[1] + min, { kind: 'tbtab', title, head, rows, notes }); };
  if (!T.hist.length && !have('tbplan')) docAdd('tbplan', 'Tier Breakout - Season Plan', 'Decision', 0, 700, { kind: 'tbtab', title: 'Tier Breakout - Season Plan', head: ['STAGE', 'ROUNDS', 'DRIVERS'], rows: [1, 2, 3, 4, 5].filter(tbSpan).map(k => [`${k}. ${TB_ST[k]}`, tbSpan(k), k < 3 ? T.pool.length : k < 5 ? T.target : T.boss ? 'The last squad and the Boss squad' : 'The last two squads']), notes: ['The line-ups are locked: ' + T.line.length + ' drivers, two for each constructor, from the first round to the last. Drivers who are knocked out keep racing as ghosts.'] });
  if (W.pairs && W.pairs.length) add('tbcall', 'Tier Breakout - Duels for a Seat', 'Decision', -60, ['CHALLENGER', 'TIER', 'DEFENDER', 'TIER'], W.pairs.map(p => [E(p.a), p.ta, E(p.b), p.tb]), ['The better finishing position in the Grand Prix wins the higher seat. If both retire, the driver who got further wins.']);
  if (W.st === 4 && T.sq && W.i === 0) add('tbsq', 'Tier Breakout - The Squads', 'Decision', -300, ['SQUAD', 'DRIVERS'], T.sq.map(s => [tbSqN(s), s.ids.map(E).join(', ')]), ['A squad scores the finishing position of its weakest driver in every race. A retirement counts as last place.']);
  if (W.st === 5 && T.fz) add('tbfin', 'Tier Breakout - The Finalists', 'Decision', -300, ['DRIVER', 'STATUS'], T.fz.all.map(id => [E(id), T.fz.boss.includes(id) ? 'BOSS SQUAD' : T.fz.lone === id ? 'BEST OF TIER S' : 'SURVIVING SQUAD']), ['Part 1 ends after 20% of the laps, part 2 at 75%. The last two start again for the rest of the distance in equal cars.']);
  if (!now) return;
  add('tbeff', 'Tier Breakout - Efficiency Scores', 'Timing Sheet', 140, ['POS', 'DRIVER', 'RACE', 'QUALIFYING', 'NO ERRORS', 'SCORE'], now.rows.filter(x => x.live).sort((a, b) => b.v - a.v).map((x, i) => [i + 1, E(x.id), ...x.p, x.v]), ['Up to 50 for the result, 20 for qualifying and 30 for driving without errors. Each error costs 10.']);
  if (W.st < 5) add('tbtier', 'Tier Breakout - The Tiers', 'Decision', 150, ['TIER', 'DRIVERS'], TB_T.map(k => [k, tbTierIds(k).map(E).join(', ') || '-']), now.swap.length ? ['Seats taken: ' + now.swap.map(([a, b]) => `${E(a)} from ${E(b)}`).join(', ') + '.'] : []);
  if (now.out.length) add('tbout', 'Tier Breakout - Knocked Out', 'Decision', 155, ['DRIVER', 'REASON'], now.out.map(id => [E(id), T.outAt[id] ? T.outAt[id].how : '']), []);
  if (W.st === 5 && T.fin) add('tbking', `Tier Breakout - The Brain King of ${G.year}`, 'Decision', 220, ['POS', 'DRIVER'], T.fin.map((id, i) => [i + 1, E(id)]), []);
}
docsSync = (function (prev) { return function () { const r = prev.apply(this, arguments); if (G && WK && WK.tb && WK.entries && tbS()) { try { tbDocs(); docTab(); } catch (e) { console.error(e); } } return r; }; })(docsSync);
fmtDocTable('tbtab', 'Tier Breakout', h => !/^(POS|RACE|QUALIFYING|NO ERRORS|SCORE|ROUNDS)$/.test(h), h => /^(DRIVER|CHALLENGER|DEFENDER)$/.test(h));
