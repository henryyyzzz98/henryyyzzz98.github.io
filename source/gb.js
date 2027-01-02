// ===================== Golden Brain Championship (a season format, switched on in the Season Planner) =====================
// After the rulebook "F1: Golden Brain Championship" (the Chinese text counts). The pages, the sessions on the track and the planner
// are in sfkit.js.
// G  Group Stage: new groups in every race, 10-7-5-3-1 for qualifying, the fastest lap and the race. Every race gives out Golden Passes.
// R  Repechage: who has no pass opens an envelope with a hidden condition or goes into a buzzer pod.
// B  Buzzer Pods: pods of three. The first who hits the buzzer is through, and the other two duel for the second seat.
// K  PK Duels: the best of Stage 3 pick their opponents. Who finishes ahead more often is in the Grand Finale.
// F  Grand Finale in equal cars: briefcases and one flying lap, the Data Kings, and a best of three for the title.
const GB_ST = { G: 'Group Stage', R: 'Repechage', B: 'Buzzer Pods', K: 'PK Duels', F: 'Grand Finale' }, GB_RK = { G: 0, R: 1, B: 2, K: 3, F: 4 }, GB_PT = [10, 7, 5, 3, 1], GB_SL = 3, GB_DL = 4;
const gbOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.gb === G0.year), gbL = () => gbOn() && G.gold && G.gold.year === G.year ? G.gold : null;
const gbSum = a => a.reduce((s, x) => s + x, 0), gbTwo = n => String(n).padStart(2, '0');

// ---------- the plan of the season ----------
function gbShape(N, n) {   // N rounds, n drivers
  const f = N >= 20 ? 2 : 1, w = [0.35, 0.2, 0.2, 0.15], s = ({ 6: [2, 1, 1, 1], 7: [2, 2, 1, 1], 8: [3, 2, 1, 1], 9: [3, 2, 2, 1] })[N] || w.map((x, i) => Math.max([3, 2, 2, 1][i], Math.floor(N * x + 1e-9)));
  while (gbSum(s) + f < N) { const r = [1, 2, 3].map(i => N * w[i] - s[i]); s[1 + r.indexOf(Math.max(...r))]++; }   // Stage 1 is rounded down, what is left goes to the stages that are furthest below their share
  while (gbSum(s) + f > N) s[s.indexOf(Math.max(...s))]--;
  const T = n >= 24 ? 18 : n >= 20 ? 15 : n >= 16 ? 12 : n >= 11 ? 9 : 6, P = n >= 30 ? T / 2 : T * 2 / 3, plan = [], E = s[1] > 1 ? Math.floor(s[1] / 2) : 1;
  ['G', 'R', 'B', 'K'].forEach((st, j) => { for (let i = 0; i < s[j]; i++) { const p = { st, i, n: s[j], last: i === s[j] - 1 }; if (st === 'G') p.k = Math.round(P * (i + 1) / s[0]); if (st === 'R') { if (i < E) p.e = 1; if (s[1] === 1 || i >= E) p.b = 1; } plan.push(p); } });
  for (let i = 0; i < f; i++) plan.push({ st: 'F', i, n: f, last: i === f - 1 }); return { plan, T, P, E, F: T >= 15 ? 6 : T >= 9 ? 4 : 2 };
}
function gbInit() {
  if (!gbOn()) return null; if (gbL()) return G.gold; let pool = sfRegulars(); if (pool.length < 8) pool = Object.values(G.drivers).filter(d => d.team && !d.retired).map(d => d.id);
  pool.sort((a, b) => sfStr(b) - sfStr(a)); const S = gbShape(G.cal.length, pool.length);
  const L = G.gold = { v: 1, year: G.year, plan: S.plan, T: S.T, P: S.P, E: S.E, F: S.F, pool, str: {}, st: {}, outAt: {}, n: 0, q: {}, pass: {}, ex: {}, miss: {}, grp: null, qn: null, rep: null, pods: null, picks: null, pairs: null, f: null, chaos: [], took: {}, sub: [], todo: [], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(id => gbAdd(id)); return L;
}
function gbAdd(id) { const L = G.gold; L.st[id] = 'in'; L.q[id] = { n: 0, p: 0 }; L.str[id] = Math.round(sfStr(id) * 10) / 10; }
const gbP = () => { const L = G.gold; return L.plan[Math.min(L.done, L.plan.length - 1)]; }, gbIn = () => { const L = G.gold; return L.pool.filter(id => L.st[id] === 'in'); }, gbAvg = id => { const q = G.gold.q[id]; return q && q.n ? q.p / q.n : 0; };
const gbSay = (s, big) => { const L = G.gold; s = s.replace(/\.\.(?= |$)/g, '.'); L.ev.push({ r: L.open ? L.open.round : Math.min(G.cal.length, L.done + 1), s }); if (L.ev.length > 220) L.ev.shift(); if (big) news(G, '🔔 ' + s); };
function gbOut(id, st, how) { const L = G.gold; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { st, r: L.open ? L.open.round : L.done + 1, k: L.n++, how }; if (L.open) L.open.out.push(id); }
const gbByAvg = ids => ids.slice().sort((a, b) => gbAvg(b) - gbAvg(a) || G.gold.str[b] - G.gold.str[a]);
// the bench: the drivers who went out, those of the latest stage first, then by their quiz points per race
const gbBench = () => { const L = G.gold; return gbByAvg(L.pool.filter(id => L.st[id] === 'out' && !(L.fin || []).includes(id))).sort((a, b) => GB_RK[L.outAt[b].st] - GB_RK[L.outAt[a].st]); };
function gbOrder() {
  const L = G.gold, fin = L.fin || [], F = L.f && L.f.ids ? L.f.ids : [], at = id => F.indexOf(id) < 0 ? 99 : F.indexOf(id), rk = L.rank || [], ri = id => rk.indexOf(id) < 0 ? 99 : rk.indexOf(id), inn = gbIn().filter(id => !fin.includes(id)).sort((a, b) => at(a) - at(b) || ri(a) - ri(b) || !!L.pass[b] - !!L.pass[a] || gbAvg(b) - gbAvg(a) || L.str[b] - L.str[a]);
  const by = s => L.pool.filter(id => L.st[id] === s && !fin.includes(id)).sort((a, b) => GB_RK[L.outAt[b].st] - GB_RK[L.outAt[a].st] || L.outAt[b].k - L.outAt[a].k); return fin.concat(inn, by('out'), by('gone'));
}
// what an AI driver goes by, 0 to 100
const gbVec = id => { const d = G.drivers[id] || {}; return { pace: d.pace || 75, race: d.craft || 75, cons: d.cons || 75, wet: d.wet || 75, aggro: Math.round(e11Char(d).agg * 100) }; };

// ---------- the quiz of a race: 10-7-5-3-1 for qualifying, the fastest lap and the race ----------
function gbQuiz(ids, R, Q, B) {
  const o = {}, rank = v => { const L = ids.filter(id => v(id) != null).sort((a, b) => v(a) - v(b)), r = {}; L.forEach((id, i) => { r[id] = GB_PT[Math.min(i, 4)]; }); return r; };
  const q = rank(id => Q.has(id) ? Q.get(id).pos : null), f = rank(id => R(id).none ? null : B.get(id)), r = rank(id => R(id).none || R(id).out ? null : R(id).i);
  ids.forEach(id => { const a = [q[id] || 0, f[id] || 0, r[id] || 0], dnf = !R(id).none && !!R(id).out; o[id] = { q: a[0], f: a[1], r: a[2], dnf: dnf ? 1 : 0, none: R(id).none && !Q.has(id) ? 1 : 0, t: Math.max(0, gbSum(a) - (dnf ? 3 : 0)) }; }); return o;
}
// groups for the next race: pots by strength and form, drawn into the groups so that team-mates meet as rarely as possible
function gbDraw(ids) {
  const L = G.gold, g = Math.max(ids.length > 6 ? 2 : 1, Math.floor((ids.length + 2) / 5)), v = id => L.str[id] + (L.q[id].n ? (gbAvg(id) - 12) * 0.35 : 0), o = ids.slice().sort((a, b) => v(b) - v(a)); let best = null;
  for (let t = 0; t < 90 && !(best && !best.c); t++) { const A = Array.from({ length: g }, () => []); for (let i = 0; i < o.length; i += g) { const S = wcShuf(A.map((_, k) => k)); o.slice(i, i + g).forEach((id, k) => A[S[k]].push(id)); } const c = gbSum(A.map(x => x.length - new Set(x.map(id => sfTeam(id).id)).size)); if (!best || c < best.c) best = { A, c }; }
  return best.A;
}

// ---------- the buzzer ----------
const GB_BZ = {
  fast: { n: 'Purple lap', t: 'Set the fastest lap of the race, from lap 6 on.', s: 'pace' },
  pass: { n: 'Two overtakes', t: 'Overtake two cars on the track, from lap 2 on.', s: 'race' },
  gain: { n: 'Three places up', t: 'Run three places above your grid slot, from lap 5 on.', s: 'race' },
  calm: { n: 'Five steady laps', t: 'Drive five laps in a row within half a second.', s: 'cons' }
};
const gbBz = () => { const L = G.gold; return L.qn && GB_BZ[L.qn.k]; };
// the pods that race for the buzzer in round r (index)
function gbLivePods(L) { const p = gbP(); return p.st === 'R' && p.b && L.rep && L.rep.pods ? L.rep.pods.map(x => x.ids) : p.st === 'B' && p.i === 0 && L.pods ? L.pods.map(x => x.ids) : []; }
function gbHit(race, c, n) {   // does he trigger it on this lap?
  const X = race.gb, D = X.d[c.d.id] || (X.d[c.d.id] = { p: 0, t: null, l: [] }); if (c.lastPassT != null && c.lastPassT !== D.t) { D.t = c.lastPassT; if (n > 1) D.p++; }
  const lt = c.lastLap, ok = !race.sc && !race.vsc && !c.outLap && c.pitT <= 0 && n > 1 && lt; D.l = ok ? D.l.concat(lt).slice(-5) : [];
  if (X.k === 'fast') return n > 5 && !!race.fastest && race.fastest.c === c; if (X.k === 'pass') return D.p >= 2;
  if (X.k === 'gain') return n >= 5 && (race._ord || race.order()).indexOf(c) + 1 <= c.grid - 3; return D.l.length === 5 && Math.max(...D.l) - Math.min(...D.l) < 0.5;
}

// ---------- the envelopes: a hidden condition and a target that fits the driver ----------
// each: what it costs in the race (share of a lap per lap, or what the engine does in gbRaceStart), h: the same on the scale of sfStr
const GB_EV = {
  slip: { n: 'Slippery start', t: 'The first two laps are driven on a wet line and cost 3% each.', h: 0.6 }, hard: { n: 'Hard tyres', t: 'He saves his tyres for a longer stint and stops as late as possible. 0.3% slower on every lap.', h: 1.6 },
  fuel: { n: '20 kg extra', t: 'He qualifies with 20 kg more in the car.', h: 3, q: 1 }, wing: { n: 'Low downforce', t: 'A small rear wing, good on the straights only. 0.35% slower on every lap.', h: 1.9 },
  brake: { n: 'Weak brakes', t: 'Little brake cooling. 0.25% slower on every lap and more mistakes.', h: 1.6 }, back: { n: 'From the back', t: 'He starts from the last place on the grid.', h: 2.5 },
  radio: { n: 'Radio silence', t: 'No calls from the pit wall. He drives the standard plan, 0.15% slower on every lap.', h: 0.8 }, heat: { n: 'Engine limit', t: 'Fewer revs, to keep the engine cool. 0.4% slower on every lap.', h: 2.2 },
  inter: { n: 'Drying track', t: 'He starts on a wet set-up. The first five laps cost 1.5% each.', h: 0.8 }, frail: { n: 'Fragile car', t: 'The car is likely to break down.', h: 0, f: 1 }
};
const gbCost = (k, c, b) => k === 'slip' ? c.laps < 2 ? b * 0.03 : 0 : k === 'inter' ? c.laps < 5 ? b * 0.015 : 0 : b * ({ hard: 0.003, wing: 0.0035, brake: 0.0025, radio: 0.0015, heat: 0.004 }[k] || 0);
// how likely a car retires, and how far a race can turn out from what is on paper: measured on real races of the game
const gbDnf = y => y < 1955 ? 0.42 : y < 1960 ? 0.55 : y < 1977 ? 0.52 : y < 1984 ? 0.45 : y < 1990 ? 0.5 : y < 2002 ? 0.45 : y < 2009 ? 0.24 : y < 2016 ? 0.17 : 0.14, GB_SIG = 3, GB_GOAL = 0.5;
const gbGs = () => Math.random() + Math.random() + Math.random() + Math.random() - 2;   // about 0.58 wide
function gbTarget(id, k, round) {
  const L = G.gold, m = sfLists()[round - 1], V = GB_EV[k], y = G.year, lim = CR_LIM || 99; let F = m ? [...m.keys()] : L.pool.slice(); if (!F.includes(id)) F.push(id); F.sort((a, b) => sfStr(b) - sfStr(a)); F = F.filter((x, i) => i < lim || x === id).slice(0, lim + 1);
  if (V.f) return { m: 'f' }; const n = F.length, s = F.map(x => sfStr(x) - (x === id ? V.h : 0)), me = F.indexOf(id), sg = GB_SIG / 0.58 * (V.q ? 0.7 : 1), pd = V.q ? 0 : gbDnf(y), at = new Array(n + 2).fill(0), M = 700;
  for (let t = 0; t < M; t++) { if (Math.random() < pd) { at[n + 1]++; continue; } const v = s[me] + gbGs() * sg; let p = 1; for (let i = 0; i < n; i++) if (i !== me && Math.random() >= pd && s[i] + gbGs() * sg > v) p++; at[p]++; }
  let a = 0, x = 1, d = 9; for (let p = 1; p <= n; p++) { a += at[p] / M; if (Math.abs(a - GB_GOAL) < d - 1e-9) { d = Math.abs(a - GB_GOAL); x = p; } } return { m: V.q ? 'q' : 'r', x, n };
}
// the target in words
const gbAim = T => T.m === 'f' ? 'Finish the race' : T.m === 'q' ? T.x === 1 ? 'Take pole position' : `Qualify in the top ${T.x}` : T.x === 1 ? 'Win the race' : `Finish in the top ${T.x}`;

// ---------- during the Grand Prix ----------
function gbRaceStart(race) {
  const L = gbL(); if (!L || race.sprint || race.wk !== WK || WK.sx || !WK.gb) return; const p = gbP(), X = race.gb = WK.gb.run = { st: p.st, k: L.qn && (p.b || p.st === 'B' && p.i === 0) ? L.qn.k : null, pods: gbLivePods(L), hit: {}, d: {}, env: {}, foe: {}, risk: {}, grp: null }; fmtNoDns(race);
  const has = id => race.cars.some(c => c.d.id === id);
  if (p.e && L.rep) Object.entries(L.rep.env).forEach(([id, e]) => { if (e.r !== L.done + 1 || e.res || !has(id)) return; X.env[id] = e.k; });
  const back = race.cars.filter(c => X.env[c.d.id] === 'back'); if (back.length) { const o = race.cars.filter(c => !back.includes(c)).concat(back), ds = race.cars.map(c => c.dist).sort((a, b) => b - a); o.forEach((c, i) => { c.grid = i + 1; c.dist = ds[i]; }); race.cars.sort((a, b) => a.grid - b.grid); }
  race.cars.forEach(c => { const k = X.env[c.d.id]; if (k === 'hard') c.planStop *= 1.3; if (k === 'radio') c.auto = true; });
  if (p.st === 'G' && L.grp) X.grp = L.grp.g; if (p.st === 'B') L.pods.forEach(q => { const v = q.one ? q.ids.filter(id => id !== q.one.id) : []; if (v.length === 2) { X.foe[v[0]] = v[1]; X.foe[v[1]] = v[0]; } }); if (p.st === 'K') L.pairs.forEach(q => { X.foe[q.a] = q.b; X.foe[q.b] = q.a; });
  if (X.k) race.msg(`🔔 Buzzer question: ${GB_BZ[X.k].n}. ${GB_BZ[X.k].t}`, true);
}
hxChain('raceInit', race => gbRaceStart(race));
hxVal('lapDelta', 0, (v, race, c) => { const X = race.gb; if (!X) return v; const k = X.env[c.d.id]; return v + (k ? gbCost(k, c, race.track.base || 90) : 0) + (X.risk[c.d.id] === 'safe' ? 0.06 : 0); });
hxVal('relMul', 1, (m, race, c) => { const X = race.gb; if (!X) return m; if (X.env[c.d.id] === 'frail') m *= race.G.year < 2002 ? 1.15 : race.G.year < 2009 ? 3.2 : race.G.year < 2016 ? 5.4 : 6.4; return X.risk[c.d.id] === 'safe' ? m * 0.85 : m; });
hxVal('crashMul', 1, (m, race, c) => { const X = race.gb; if (!X) return m; if (X.env[c.d.id] === 'brake') m *= 1.5; return X.risk[c.d.id] === 'safe' ? m * 0.7 : X.risk[c.d.id] === 'push' ? m * 1.15 : m; });
// c attacks a: a driver who needs the place tries harder, and one with a Golden Pass defends 15% less, except for a podium
hxMul('passMul', (m, race, c, a) => { const X = race.gb, L = X && gbL(); if (!L || !m || m === Infinity) return m; if (X.risk[c.d.id] === 'push') m *= 1.15; if (X.st === 'G' && L.pass[a.d.id] && !a.player && (race._ord || []).indexOf(a) > 2) m *= 1.15; return m; });
hxVal('qualiSetPenalty', 0, (v, e) => { const L = WK && WK.gb && gbL(), x = L && L.rep && !WK.sx && L.rep.env[e.d.id]; return v + (x && x.k === 'fuel' && !x.res && x.r === L.done + 1 ? (WK.track.base || 90) * 0.0055 : 0); });
hxChain('onLap', (race, c, n) => {
  const X = race.gb; if (!X) { if (race.sx && race.sx.k === 'gb') gbSlip(race, c, n); return; } const id = c.d.id;
  if (!WK.gb.chaos && (race.wet > 0.25 || race.sc || race.redFlag)) WK.gb.chaos = 1;
  if (X.k) { const i = X.pods.findIndex(q => q.includes(id)); if (i >= 0) { const H = X.hit[i] || (X.hit[i] = []); if (!H.some(h => h[0] === id) && gbHit(race, c, n)) { H.push([id, n, Math.round(race.t)]); if (H.length === 1) { race.msg(`🔔 ${c.d.name} hits the buzzer first in pod ${i + 1}: ${GB_BZ[X.k].n.toLowerCase()} on lap ${n}.`, true); if (race === RACE && !E14_BG && !SF_BATCH && race.started) gbRing(id, i, n); } } } }
  if (X.env[id] === 'radio' && c.player) { c.pitReq = null; c.mode = 'std'; }
  if (c.auto && !c.player) gbPlan(race, c, n);
});
// the buzzer on the live screen: a sound and a banner over the map, for six seconds
let GB_BN = [];
function gbRing(id, i, n) { const t = Date.now(); if (!GB_BN.length || t - GB_BN[GB_BN.length - 1].t > 700) { try { SND.buzz(); } catch (e) { } } GB_BN.push({ t, id, i, n }); }
function gbBanner() { const t = Date.now(), m = document.querySelector('.s5-map'); GB_BN = GB_BN.filter(x => t - x.t < 6000); let el = document.getElementById('gbban'); if (!m || !GB_BN.length) { if (el) el.remove(); return; } if (!el || el.parentNode !== m) { if (el) el.remove(); el = document.createElement('div'); el.id = 'gbban'; m.appendChild(el); } setHtml(el, GB_BN.slice(-3).map(x => { const c = sfTeam(x.id).color; return `<div style="--tc:${c};--ti:${dkInk(c)}"><b>${esc(sfSur(x.id))}</b><span>hits the buzzer, pod ${x.i + 1}, lap ${x.n}</span></div>`; }).join('')); }
// the plan of an AI driver, lap by lap
function gbPlan(race, c, n) {
  const X = race.gb, L = gbL(), id = c.d.id, left = race.laps - n, V = X.v && X.v[id] || ((X.v = X.v || {})[id] = gbVec(id)), ord = race._ord || race.order(), stops = race.G.year >= 1994; X.risk[id] = null; if (!L || L.st[id] !== 'in') return;
  if (X.st === 'G' && X.grp && !L.pass[id]) {
    const g = X.grp.find(q => q.includes(id)); if (!g) return; const run = ord.filter(x => g.includes(x.d.id)), at = run.indexOf(c), str = g.slice().sort((a, b) => L.str[b] - L.str[a]);
    if (str.indexOf(id) < 2 && str[2] && L.str[id] - L.str[str[2]] > 2.5) X.risk[id] = 'safe'; else if (gbP().last && at >= 2) X.risk[id] = 'push';   // safe points, or all or nothing in the last race of the stage
    if (stops && at === 2 && n === Math.round(race.laps * 0.82) && left > 3 && race.wet < 0.2 && !race.sc && (!run[3] || (c.dist - run[3].dist) / (race.L || 5000) * (c.curLT || 90) > 24)) c.pitReq = 'S';   // new soft tyres for the fastest lap of the group
  } else if (X.k && X.pods.some(q => q.includes(id))) { const i = X.pods.findIndex(q => q.includes(id)); if (!(X.hit[i] || []).length) { if (V[GB_BZ[X.k].s] >= 80 || V.aggro >= 70) X.risk[id] = 'push'; } }
  const foe = X.foe[id], r = foe && race.cars.find(x => x.d.id === foe); if (!r || r.out) { if (r && r.out) X.risk[id] = 'safe'; return; }
  const gap = (c.dist - r.dist) / (race.L || 5000) * (c.curLT || 90); if (gap > 5 && left < race.laps * 0.15) X.risk[id] = 'safe'; else if (gap < 0 && left < 12) X.risk[id] = 'push';
  const S = X.fs || (X.fs = {}); if (stops && gap > 0 && gap < 25 && r.stops > (S[id] || 0) && c.stops < r.stops && c.wear > 0.3 && left > 8 && race.wet < 0.2 && !c.pitReq) c.pitReq = r.tyre && 'SMH'.includes(r.tyre) ? r.tyre : 'M'; S[id] = r.stops;   // he covers the stop of the man behind him
}
// a mistake in a session of the finale: the next lap costs time. Pushing doubles the risk, saving halves it
function gbSlip(race, c, n) {
  const X = race.sx; c.sxLoss = 0; if (!X.err || n >= race.laps) return; const v = gbVec(c.d.id);
  if (!c.player || c.auto && race !== RACE) { const o = X.two || X.line ? race.cars.find(x => x !== c) : null, lead = o ? X.line ? (c.dist - o.dist) / (race.L || 5000) * (c.curLT || 90) : ((o.cross[n] || 0) - (o.cross[1] || 0)) - ((c.cross[n] || 0) - (c.cross[1] || 0)) : 0; c.mode = !o || n < 2 ? v.aggro >= 62 ? 'push' : v.aggro <= 40 ? 'save' : 'std' : lead > 0.8 ? 'save' : lead < 0 ? 'push' : 'std'; }
  const p = (0.02 + (100 - v.cons) * 0.0035) * (X.err || 1) * (c.mode === 'push' ? 2 : c.mode === 'save' ? 0.5 : 1) * (race.wet > 0.3 ? 1 + (90 - v.wet) * 0.02 : 1); if (Math.random() < p) { c.sxMis = (c.sxMis || 0) + 1; c.sxLoss = rnd(0.45, 1.2); race.msg(`⚠️ ${c.d.name} runs wide.`, true); }
}
// a lap in an equal car: only the driver, his skill for the conditions, his briefcase, a mistake and a little luck count
const gbLap = (X, d, b) => b * (X.wet > 0.3 ? 1.12 : X.tyre === 'H' ? 1.045 : 1.03) + (100 - (d.pace || 75)) * 0.0006 * b + (X.add && X.add[d.id] || 0) + (X.sk ? X.sk.f * (80 - (d[X.sk.k] || 75)) : 0) + gauss() * (0.07 + (100 - (d.cons || 75)) * 0.006);
setTimeout(() => { const prev = Race.prototype.lapTime; Race.prototype.lapTime = function (c) { return this.sx && this.sx.pure ? gbLap(this.sx, c.d, this.track.base || 90) + (c.sxLoss || 0) + (c.mode === 'push' ? -0.12 : c.mode === 'save' ? 0.12 : 0) : prev.apply(this, arguments); };
  hxChain('raceInit', race => { const X = race.sx; if (X && X.pure) race.cars.forEach(c => { c.tyre = X.wet > 0.6 ? 'W' : X.tyre || 'S'; c.used = new Set([c.tyre]); }); }); }, 0);   // after every other step of the lap time, which the later files add
hxMul('passMul', (m, race, c, a) => race.sx && race.sx.pure && !race.sx.line ? Infinity : m);   // nobody is held up on a lap against the clock
hxChain('raceInit', race => { const X = race.sx; if (X && X.pure && !X.line) race.cars.forEach((c, i) => { c.dist = -5 - i * (X.two ? 1.5 : 4) * (race.L || 5000) / (race.track.base || 90); }); });

// ---------- after the race ----------
const gbPending = () => { const L = gbL(); return !!L && (L.open || (G.results || []).length > L.done); };
const gbRun = () => WK && WK.gb && WK.gb.run && WK.gb.r === G.gold.done ? WK.gb.run : null;
function gbOpenRound() {
  const L = gbL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } const s = sfRes(L.done + 1), rows = s ? s.rows : [], p = L.plan[L.done], R = asRes(rows), Q = s ? sfQuali(s) : new Map(), st = p.st, B = new Map(), T = gbRun(); rows.forEach(r => { if (r.best && !(B.get(r.id) <= r.best)) B.set(r.id, r.best); });
  const H = L.open = { round: L.done + 1, st, i: p.i, n: p.n, pts: {}, out: [], ses: [] }, ord = ids => ids.slice().sort((a, b) => (R(a).none - R(b).none) || (!!R(a).out - !!R(b).out) || R(a).i - R(b).i || L.str[b] - L.str[a]);
  if (WK && WK.gb && WK.gb.chaos && WK.gb.r === L.done) L.chaos.push(H.round);
  const bench = gbBench().filter(id => !R(id).none); if (bench.length) { const z = gbQuiz(bench, R, Q, B); bench.forEach(id => { L.q[id].n++; L.q[id].p += z[id].t; H.pts[id] = z[id].t; }); }
  const hits = i => (T && T.hit[i] || []).slice().sort((a, b) => a[2] - b[2]); if (T && T.k) H.qn = T.k;
  const z = {}; if (['G', 'R'].includes(st) && L.grp) { L.grp.g.forEach(g => Object.assign(z, gbQuiz(g, R, Q, B))); L.grp.res = z; Object.entries(z).forEach(([id, x]) => { if (x.none) return; L.q[id].n++; L.q[id].p += x.t; H.pts[id] = x.t; }); }
  if (st === 'B') { const n = rows.length + 1; L.sum = L.sum || {}; gbIn().forEach(id => { const x = rows.filter(q => q.id === id).sort((a, b) => a.pos - b.pos)[0]; L.sum[id] = (L.sum[id] || 0) + (x ? x.pos : n); }); }
  if (st === 'G') {
    const by = (a, b) => z[b].t - z[a].t || R(a).i - R(b).i, C = L.grp.g.flatMap(g => g.filter(id => !L.pass[id] && !z[id].none && L.st[id] === 'in').sort(by).slice(0, 2).map((id, i) => [i, id])).sort((a, b) => a[0] - b[0] || by(a[1], b[1])), k = Math.max(0, p.k - Object.keys(L.pass).length), go = C.slice(0, k).map(x => x[1]);
    go.forEach(id => { L.pass[id] = H.round; }); L.grp.pass = H.pass = go; if (go.length) gbSay(`Golden Pass${go.length > 1 ? 'es' : ''} for ${sfList(go.map(sfNm))}.`, true); if (p.last) gbRepInit();
  } else if (st === 'R') {
    if (p.e) { gbEnvRace(H, R, Q); if (!L.rep.pods && L.plan[H.round].b) gbRepPods(); } if (p.b && L.rep.pods) gbPodRace(H, R, hits, ord); if (p.last) { if (!L.rep.pods) gbRepPods(); gbRepEnd(); }
  } else if (st === 'B') {
    L.pods.forEach((P, i) => {
      if (!P.one) { const h = hits(i)[0], f = ord(P.ids).find(id => !R(id).none && !R(id).out) || ord(P.ids)[0]; P.one = { id: h ? h[0] : f, lap: h ? h[1] : null, r: H.round }; H.pts[P.one.id] = 1; gbSay(h ? `Pod ${i + 1}: ${sfNm(h[0])} hits the buzzer on lap ${h[1]} and has the first seat.` : `Pod ${i + 1}: nobody hits the buzzer. ${sfNm(f)} finishes first of the pod and has the first seat.`); }
      const v = P.ids.filter(id => id !== P.one.id); if (v.length === 2) { const g = gbLeg(rows, v[0], v[1], H.round); P.legs.push(g); if (g.w) H.pts[g.w] = 1; } else if (v.length < 2) P.two = { id: v[0] || null };
    });
    if (p.last) L.pods.forEach((P, i) => { if (P.two) return; const v = P.ids.filter(id => id !== P.one.id), d = gbWon(P.legs, v[0]) - gbWon(P.legs, v[1]); if (d) gbPodEnd(P, d > 0 ? v[0] : v[1]); else L.todo.push({ t: 'level', k: 'B', i, ids: v }); });
  } else if (st === 'K') {
    L.pairs.forEach(P => { const g = gbLeg(rows, P.a, P.b, H.round); P.legs.push(g); if (g.w) H.pts[g.w] = 1; });
    if (p.last) L.pairs.forEach((P, i) => { const d = gbWon(P.legs, P.a) - gbWon(P.legs, P.b); if (d) gbPairEnd(P, d > 0 ? P.a : P.b); else L.todo.push({ t: 'level', k: 'K', i, ids: [P.a, P.b] }); });
  } else if (p.i === 0) gbFinOpen(ord(gbIn()));
  if (st === 'F' && p.last) L.todo.push({ t: 'ask', n: 1 });
  gbNext();
}
// one race of a duel: the better place wins, then the later retirement. Both out in the same accident or both broken down in the first quarter: nobody wins
const gbWon = (legs, id) => legs.filter(g => g.w === id).length;
function gbLeg(rows, a, b, round) {
  const L = G.gold, M = sfRows(rows), x = M.get(a), y = M.get(b), r = id => rows.find(q => q.id === id) || {}, n = Math.max(1, ...rows.map(q => q.laps || 0)), la = r(a).laps || 0, lb = r(b).laps || 0, oa = r(a).out, ob = r(b).out;
  if (!x && !y) return { r: round, w: null, how: 'both away' }; if (!x || !y) { const m = x ? b : a; return L.ex[m] === round ? { r: round, w: null, how: `${sfSur(m)} away, his one free miss` } : { r: round, w: x ? a : b, how: 'the other driver was not in the race' }; }
  if (!x.out || !y.out) return { r: round, w: x.out ? b : y.out ? a : x.pos === y.pos ? null : x.pos < y.pos ? a : b };
  if (la === lb && bgCrash(oa) && bgCrash(ob)) return { r: round, w: null, how: 'both out in the same accident' }; if (la < n / 4 && lb < n / 4 && !bgCrash(oa) && !bgCrash(ob)) return { r: round, w: null, how: 'both broke down early' };
  return { r: round, w: la === lb ? null : la > lb ? a : b, how: 'both out, the later one wins' };
}

// ---------- Stage 2 ----------
function gbRepInit() {
  const L = G.gold, D = gbByAvg(gbIn().filter(id => !L.pass[id])), seats = Math.max(0, L.T - Object.keys(L.pass).filter(id => L.st[id] === 'in').length); if (D.length <= seats) { D.forEach(id => { L.pass[id] = L.open.round; }); L.rep = { ord: [], seats: 0, env: {}, pods: [], ch: {} }; return; }
  const one = L.plan[L.done + 1].b; let e = Math.min(10, seats - 1, Math.round(D.length * 0.4)); while (e > 1 && D.length - e > 6.5 * (seats - 0.8 * e)) e--;   // everyone who reaches his target finds a seat, and the pods stay small
  const B = one ? D.length >= 8 ? 2 : 1 : null; if (B) e = Math.max(1, Math.min(e, seats - B));
  L.rep = { ord: D, seats, e, pl: D.length - e, B, one: one ? 1 : 0, ch: {}, env: {}, no: wcShuf(Object.keys(GB_EV)), pods: null, back: [] };
  gbSay(`${D.length} drivers have no Golden Pass and go into the Repechage. ${seats} can still come back.`, true); L.todo.push({ t: 'rep' });
}
const gbRepNow = () => { const X = G.gold.rep; return X ? X.ord.find(id => !X.ch[id]) || null : null; }, gbFree = () => { const X = G.gold.rep, n = Object.keys(X.env).length; return { e: X.e - n, p: X.pl - (Object.keys(X.ch).length - n), no: X.no.map((_, i) => i + 1).filter(i => !Object.values(X.env).some(v => v.no === i)) }; };
function gbChoose(v) {   // 'p' or the number of an envelope
  const L = G.gold, X = L.rep, id = gbRepNow(), F = id && gbFree(); if (!id || (v === 'p' ? F.p < 1 : F.e < 1 || !F.no.includes(+v))) return; X.ch[id] = v === 'p' ? 'p' : 'e';
  if (v !== 'p') { const k = X.no[v - 1], r = L.done + 2 + Object.keys(X.env).length % L.E; X.env[id] = { no: +v, k, r, T: gbTarget(id, k, r) }; gbSay(`${sfNm(id)} opens envelope #${gbTwo(v)}: ${GB_EV[k].n}. ${gbAim(X.env[id].T)} in round ${r}.`); } else gbSay(`${sfNm(id)} goes into a buzzer pod.`);
  if (!gbRepNow()) { if (X.one) gbRepPods(); gbNext(); }
}
// the pods of the Repechage: one for every seat that is left, with three drivers or more. They are made after the last envelope, or at once if everything is one race
function gbRepPods() {
  const L = G.gold, X = L.rep, P = X.ord.filter(q => X.ch[q] === 'p' && L.st[q] === 'in' && !L.pass[q]), B = X.B = X.B || clamp(X.seats - X.back.length, 1, Math.max(1, Math.floor(P.length / 3))), A = Array.from({ length: B }, () => []);
  P.sort((a, b) => L.str[b] - L.str[a]).forEach((q, i) => { const w = Math.floor(i / B), j = i % B; A[w % 2 ? B - 1 - j : j].push(q); }); X.pods = A.filter(a => a.length).map(ids => ({ ids, pt: {}, pl: {}, win: null })); X.pods.forEach((q, i) => gbSay(`Repechage, pod ${i + 1}: ${sfList(q.ids.map(sfNm))}.`));
}
function gbChooseAi() { const F = gbFree(), id = gbRepNow(), a = gbVec(id).aggro; gbChoose(F.e > 0 && (F.p < 1 || Math.random() < 0.15 + a * 0.009) ? pick(F.no) : 'p'); }
function gbBack(id, how) { const L = G.gold; if (L.pass[id]) return; L.pass[id] = L.open.round; L.rep.back.push(id); gbSay(`${sfNm(id)} is back: ${how}.`, true); }
function gbEnvRace(H, R, Q) {
  const L = G.gold, X = L.rep, E = Object.entries(X.env).filter(([id, e]) => e.r === H.round && !e.res && L.st[id] === 'in'), ok = []; H.env = [];
  E.forEach(([id, e]) => {
    const r = R(id), T = e.T; if (r.none && !(T.m === 'q' && Q.has(id)) && !sfEntered(id)) { e.r = 0; e.res = 'away'; if (X.one) { gbOut(id, 'R', 'missed the race of his envelope'); return; } X.ch[id] = 'p'; gbSay(`${sfNm(id)} misses the race and goes into a buzzer pod instead.`); return; }
    const pos = T.m === 'q' ? Q.has(id) ? Q.get(id).pos : 99 : r.none || r.out ? 99 : r.pos; e.pos = pos; if (T.m === 'f' ? pos < 99 : pos <= T.x) ok.push([id, T.m === 'f' ? 0 : T.x - pos]); else { e.res = 'no'; }
  });
  ok.sort((a, b) => b[1] - a[1] || R(a[0]).i - R(b[0]).i); ok.forEach(([id]) => { const e = X.env[id]; e.res = 'yes'; gbBack(id, `envelope #${gbTwo(e.no)}, ${gbAim(e.T).toLowerCase()}`); });
  E.slice().sort((a, b) => L.str[a[0]] - L.str[b[0]]).forEach(([id, e]) => { if (e.res === 'no') { gbOut(id, 'R', `envelope #${gbTwo(e.no)}, target missed`); gbSay(`${sfNm(id)} misses the target of envelope #${gbTwo(e.no)} and is out.`); } H.env.push([id, e.no, e.res, e.pos]); });
}
function gbPodRace(H, R, hits, ord) {   // the first who hits the buzzer and finishes gets the point; if nobody does, the best finisher
  const L = G.gold; L.rep.pods.forEach((P, i) => { const fin = id => !R(id).none && !R(id).out, h = hits(i).find(x => fin(x[0])), o = ord(P.ids), w = h ? h[0] : o.find(fin) || null; o.forEach((id, j) => { P.pl[id] = (P.pl[id] || 0) + (fin(id) ? j + 1 : P.ids.length + 1); }); if (!w) { gbSay(`Pod ${i + 1}: nobody finishes, no point.`); return; } P.pt[w] = (P.pt[w] || 0) + 1; H.pts[w] = 1; gbSay(h ? `Pod ${i + 1}: ${sfNm(w)} hits the buzzer on lap ${h[1]} and finishes.` : `Pod ${i + 1}: no buzzer that counts. The point goes to ${sfNm(w)}, the best finisher.`); });
}
const gbPodOrd = P => P.ids.slice().sort((a, b) => (P.pt[b] || 0) - (P.pt[a] || 0) || (P.pl[a] || 99) - (P.pl[b] || 99) || G.gold.str[b] - G.gold.str[a]);
function gbRepEnd() { const L = G.gold; L.rep.pods.forEach((P, i) => { const o = gbPodOrd(P), T = o.filter(id => (P.pt[id] || 0) === (P.pt[o[0]] || 0)); if (T.length > 1) L.todo.push({ t: 'level', k: 'R', i, ids: T }); else P.win = o[0]; }); L.todo.push({ t: 'repend' }); }
function gbRepClose() {
  const L = G.gold, X = L.rep; X.pods.forEach((P, i) => { if (P.win) gbBack(P.win, `first in pod ${i + 1}`); }); const rest = X.pods.flatMap(P => gbPodOrd(P).filter(id => id !== P.win && L.st[id] === 'in')), pt = id => X.pods.find(P => P.ids.includes(id)).pt[id] || 0, pl = id => { const P = X.pods.find(q => q.ids.includes(id)); return (P.pl[id] || 99) / P.ids.length; };
  rest.sort((a, b) => pt(b) - pt(a) || pl(a) - pl(b) || gbAvg(b) - gbAvg(a)); const k = Math.max(0, X.seats - X.back.length); rest.slice(0, k).forEach(id => gbBack(id, 'an empty seat for the best of the rest')); rest.slice(k).reverse().forEach(id => gbOut(id, 'R', 'buzzer pod')); if (rest.length > k) gbSay(`Out of the Repechage: ${sfList(rest.slice(k).map(sfNm))}.`, true); X.over = 1; gbPodsInit();
}

// ---------- Stage 3 ----------
// the best quiz averages head the pods. Each head picks one opponent, and the third driver is drawn
function gbPodsInit() {
  const L = G.gold; for (const id of gbBench()) { if (gbIn().length % 3 === 0) break; L.st[id] = 'in'; delete L.outAt[id]; if (L.open) L.open.out = L.open.out.filter(x => x !== id); gbSay(`${sfNm(id)} comes back to fill the last pod.`); }   // a pod always has three drivers
  const I = gbByAvg(gbIn()), m = Math.max(1, Math.ceil(I.length / 3)); L.pods = I.slice(0, m).map(id => ({ ids: [id], head: id, one: null, two: null, legs: [] })); L.free = I.slice(m); gbSay(`The heads of the Buzzer Pods: ${sfList(I.slice(0, m).map(sfNm))}.`, true); if (L.free.length > m) L.todo.push({ t: 'pod' }); else gbPodsDraw();
}
const gbHeadNow = () => { const L = G.gold, P = L.free && L.free.length && L.pods.find(q => q.ids.length < 2); return P ? P.head : null; };
function gbHead(o) { const L = G.gold, id = gbHeadNow(), P = id && L.pods.find(q => q.head === id); if (!P || !L.free.includes(o)) return; P.ids.push(o); L.free = L.free.filter(x => x !== o); gbSay(`${sfNm(id)} picks ${sfNm(o)}.`); if (!gbHeadNow()) { gbPodsDraw(); gbNext(); } }
function gbPodsDraw() {   // the third drivers, team-mates apart if it can be done
  const L = G.gold; let best = null; for (let t = 0; t < 60 && !(best && !best.c); t++) { const a = wcShuf(L.free.slice()), c = gbSum(a.map((id, i) => L.pods[i % L.pods.length].ids.some(q => asMates(q, id)) ? 1 : 0)); if (!best || c < best.c) best = { a, c }; }
  best.a.forEach((id, i) => L.pods[i % L.pods.length].ids.push(id)); L.free = []; L.pods.forEach((P, i) => gbSay(`Pod ${i + 1}: ${sfList(P.ids.map(sfNm))}.`));
}
function gbPodEnd(P, w, how) { const L = G.gold, l = P.ids.find(id => id !== P.one.id && id !== w), i = L.pods.indexOf(P) + 1, n = id => gbWon(P.legs, id); P.two = { id: w, how: how || null }; gbSay(`Pod ${i}: ${sfNm(w)} takes the second seat from ${sfNm(l)}${how ? ` (${how})` : P.legs.length > 1 ? ` ${n(w)}\u2060–\u2060${n(l)}` : ''}.`, true); gbOut(l, 'B', `lost the second seat of pod ${i} to ${sfNm(w)}`); }
// the ranking after Stage 3: the lowest sum of finishing places in its races picks first
const gbRank = () => { const L = G.gold, v = id => (L.sum || {})[id] || 1e3; return gbIn().sort((a, b) => v(a) - v(b) || gbAvg(b) - gbAvg(a) || L.str[b] - L.str[a]); };

// ---------- Stage 4 ----------
function gbPickInit() { const L = G.gold; L.rank = gbRank(); if (L.rank.length % 2) { const b = L.rank[0]; L.bye = b; gbSay(`${sfNm(b)} is the best of Stage 3 and goes straight to the Grand Finale.`, true); } L.picks = { ord: L.rank.filter(id => id !== L.bye) }; L.pairs = []; gbSay(`${sfNm(L.picks.ord[0])} has the lowest sum of finishing places in Stage 3 and picks his opponent first.`, true); L.todo.push({ t: 'pk' }); }
const gbFreeK = () => { const L = G.gold; return L.picks.ord.filter(id => !L.pairs.some(P => P.a === id || P.b === id)); }, gbPkNow = () => gbFreeK()[0] || null;
function gbPk(o) { const L = G.gold, F = gbFreeK(), me = F[0]; if (!me || o === me || !F.includes(o)) return; L.pairs.push({ a: me, b: o, legs: [], win: null }); gbSay(F.length === 2 ? `${sfNm(o)} is left for ${sfNm(me)}.` : `${sfNm(me)} picks ${sfNm(o)}.`); const N = gbFreeK(); if (N.length === 2) return gbPk(N[1]); if (!N.length) gbNext(); }
// the pick of an AI driver: Score = win · chance + rivalry − team-mate + noise
const gbWinP = (a, b) => { const L = G.gold; return 1 / (1 + Math.exp((L.str[b] - L.str[a]) * 0.17)); };
function gbPkAi() { const F = gbFreeK(); gbPk(gbFoeAi(F[0], F.slice(1))); }
function gbFoeAi(me, O) {
  const a = gbVec(me).aggro, hot = a >= 80, pos = standingsDrivers(G).map(d => d.id), riv = j => { const i = pos.indexOf(j); return i < 0 ? 0 : 1 - i / Math.max(1, pos.length); };
  const sc = j => (hot ? 0.7 : a < 65 ? 1 : 0.85) * gbWinP(me, j) + (hot ? 0.35 : a < 65 ? 0.05 : 0.18) * riv(j) - (asMates(me, j) ? 0.4 : 0) + rnd(-0.05, 0.05); return O.map(j => [j, sc(j)]).sort((x, y) => y[1] - x[1])[0][0];
}
function gbPairEnd(P, w, how) { const l = w === P.a ? P.b : P.a, n = id => gbWon(P.legs, id); P.win = w; if (how) P.how = how; gbSay(`${sfNm(w)} beats ${sfNm(l)}${how ? ` (${how})` : P.legs.length > 1 ? ` ${n(w)}\u2060–\u2060${n(l)}` : ''} and is in the Grand Finale.`, true); gbOut(l, 'K', `lost the PK duel to ${sfNm(w)}`); }
function gbPairsClose() {   // three or five duels: the best loser comes along, so that the finale starts with four or six
  const L = G.gold; L.pkEnd = 1; const k = (L.F || 4) - gbIn().length; if (k < 1) return; const ps = id => { const v = L.hist.concat(L.open).filter(h => h.st === 'K').map(h => { const r = (sfRes(h.round) || { rows: [] }).rows.find(x => x.id === id); return !r || r.out ? 25 : r.pos; }); return gbSum(v) / Math.max(1, v.length); };
  L.pairs.map(P => [P.win === P.a ? P.b : P.a, P]).filter(([id]) => L.st[id] === 'out').sort((a, b) => gbWon(b[1].legs, b[0]) - gbWon(a[1].legs, a[0]) || ps(a[0]) - ps(b[0]) || L.str[b[0]] - L.str[a[0]]).slice(0, k).forEach(([id]) => { L.st[id] = 'in'; delete L.outAt[id]; L.open.out = L.open.out.filter(x => x !== id); L.lucky = (L.lucky || []).concat(id); gbSay(`${sfNm(id)} is the best loser and gets the last seat in the Grand Finale.`, true); });
}

// ---------- Stage 5 ----------
// the briefcases: what they cost on the flying lap (seconds on a lap of 90 s) and the skill that helps
const GB_CS = { cold: ['Cold tyres', 0.45, 'cons'], load: ['15 kg extra', 0.5, 'pace'], damp: ['Light drizzle', 0.8, 'wet'], used: ['Used soft tyres', 0.4, 'tyre'], grip: ['Low grip set-up', 0.7, 'craft'], wing: ['Big rear wing', 0.3, 'pace'], brake: ['Worn brakes', 0.6, 'craft'], rev: ['Lower revs', 0.35, 'cons'] };
const GB_DK = { Q: ['Qualifying King', 'pace', 'Dry track, new soft tyres'], R: ['Racecraft Master', 'craft', 'Dry track, close racing'], C: ['Consistency Ace', 'cons', 'Dry track, worn hard tyres'], W: ['Chaos King', 'wet', 'Heavy rain'] };
const gbDom = k => { const L = G.gold; return k === 'W' && L.f && L.f.king && L.f.king.W.fl ? ['Fastest Lap King', 'pace', 'Dry track, new soft tyres'] : GB_DK[k]; };
function gbFinOpen(ord) { const L = G.gold, ids = ord; L.f = { ids, no: wcShuf(Object.keys(GB_CS)), cs: {}, lap: null, king: null, kp: {}, duel: {}, ask: {}, win: {}, left: ids.slice() }; gbSay(`${sfNm(ids[0])} finishes best of the ${wpNum(ids.length)} finalists and picks his briefcase first.`, true); if (ids.length > 2) L.todo.push({ t: 'case' }, { t: 'lap' }, { t: 'kings' }); }
const gbCaseNow = () => { const F = G.gold.f; return F ? F.ids.find(id => !F.cs[id] && sfFit(id)) || null : null; }, gbCasesLeft = () => { const F = G.gold.f; return F.no.map((_, i) => i + 1).filter(i => !Object.values(F.cs).some(c => c.no === i)); };
function gbCase(n) { const L = G.gold, F = L.f, id = gbCaseNow(); if (!id || !gbCasesLeft().includes(+n)) return; const k = F.no[n - 1], C = GB_CS[k]; F.cs[id] = { no: +n, k, s: Math.round(((WK && WK.track.base || 90) / 90 * C[1] + (80 - ((G.drivers[id] || {})[C[2]] || 75)) * 0.012) * 1000) / 1000 }; gbSay(`${sfNm(id)} opens briefcase ${n}: ${C[0].toLowerCase()}.`); if (!gbCaseNow()) gbNext(); }
function gbLapEnd(rows, dry) {
  const L = G.gold, F = L.f, o = rows.map(r => r.id).concat(F.ids.filter(id => !rows.some(r => r.id === id))), k = o.length >= 6 ? o.length - 4 : o.length > 3 ? 1 : o.length - 2, no = o.slice(o.length - k); F.lap = o; F.left = o.slice(0, o.length - k); no.slice().reverse().forEach(id => gbOut(id, 'F', 'slowest flying lap')); gbSay(`The flying lap: ${sfNm(o[0])} is the fastest. ${sfList(no.map(sfNm))} ${no.length > 1 ? 'are' : 'is'} out.`, true); return dry;
}
// the Data Kings of the season: the best of a statistic who is not in the finale himself
function gbKings() {
  const L = G.gold, D = {}, n = G.results.length; G.results.forEach((s, i) => { const B = s.rows.map(r => r.best || 1e9).sort((a, b) => a - b); s.rows.forEach(r => { const d = D[r.id] || (D[r.id] = { n: 0, pole: 0, g: 0, net: 0, fin: 0, pos: 0, ch: 0, fl: 0, lr: 0 }); d.n++; if (r.grid === 1) d.pole++; d.g += r.grid || 24; if (!r.out) { d.fin++; d.pos += r.pos; if (r.grid) d.net += r.grid - r.pos; if (L.chaos.includes(i + 1)) d.ch += Math.max(0, 11 - r.pos); } d.lr += r.best ? B.indexOf(r.best) + 1 : B.length; if (r.best && r.best <= B[0]) d.fl++; }); });
  const ids = Object.keys(D).filter(id => G.drivers[id] && D[id].n * 2 >= n && sfTeam(id).id && !(G.simDead || []).includes(id)), by = f => ids.slice().sort((a, b) => f(D[b]) - f(D[a])), avg = d => d.g / d.n, wet = by(d => d.ch), fl = !wet.some(id => D[id].ch && !L.f.ids.includes(id)), s = (v, x) => `${v} ${x}${v === 1 ? '' : 's'}`;
  const ord = { Q: by(d => d.pole * 100 - avg(d)), R: by(d => d.net * 10 - avg(d) / 10), C: by(d => d.fin / d.n * 1000 - d.pos / Math.max(1, d.fin)), W: fl ? by(d => d.fl * 100 - d.lr / d.n) : wet }, tx = { Q: d => d.pole ? s(d.pole, 'pole') : `average grid ${avg(d).toFixed(1)}`, R: d => `${d.net > 0 ? '+' : ''}${d.net} places won`, C: d => `${d.fin} of ${d.n} races finished`, W: d => fl ? d.fl ? s(d.fl, 'fastest lap') : `best lap ${(d.lr / d.n).toFixed(1)} on average` : `${d.ch} points in ${s(L.chaos.length, 'chaos race')}` };
  const used = new Set(L.f.ids), K = {}; ['Q', 'R', 'C', 'W'].forEach(k => { const id = ord[k].find(x => !used.has(x)) || ord[k][0]; used.add(id); K[k] = { id, v: tx[k](D[id]), top: ord[k][0], n: 0 }; if (k === 'W' && fl) K[k].fl = 1; }); L.f.king = K; gbSay(`The Data Kings of ${G.year}: ${['Q', 'R', 'C', 'W'].map(k => `${sfNm(K[k].id)} (${gbDom(k)[0]})`).join(', ')}.`, true);
}
const gbSkill = (id, k) => (G.drivers[id] || {})[gbDom(k)[1]] || 75, gbKingFree = () => { const K = G.gold.f.king; return ['Q', 'R', 'C', 'W'].filter(k => K[k].n < 2 && K[k].id); };
function gbKing(id, k) { const L = G.gold, F = L.f; if (F.kp[id] || !gbKingFree().includes(k)) return; F.kp[id] = k; F.king[k].n++; gbSay(`${sfNm(id)} challenges ${sfNm(F.king[k].id)}, the ${gbDom(k)[0]}.`); gbNext(); }
function gbKingAi(id) { const K = G.gold.f.king, e = k => gbSkill(id, k) - gbSkill(K[k].id, k) * (K[k].top !== K[k].id ? 0.95 : 1) + (K[k].top === id ? 15 : 0) + rnd(-1, 1); gbKing(id, gbKingFree().sort((a, b) => e(b) - e(a))[0]); }
// beating the king: 100 points and 1 for every tenth; losing: 60 minus 1 for every tenth. 10 less for a mistake, 0 for a retirement
function gbScore(rows, id) { const a = rows.find(r => r.id === id), b = rows.find(r => r.id !== id), n = r => r.tl && r.tl.length ? gbSum(r.tl) : null; if (!a || a.out || a.avg == null) return { s: 0, d: null, mis: a ? a.mis || 0 : 0 }; const t = b.out || b.avg == null ? 2 : a.tl && b.tl && a.tl.length === b.tl.length && n(a) ? n(b) - n(a) : (b.avg - a.avg) * GB_DL, m = a.mis || 0; return { s: Math.max(0, Math.round((t > 0 ? 100 + t * 10 : 60 + t * 10) - m * 10)), d: Math.round(t * 1000) / 1000, mis: m }; }
function gbKingsEnd() {
  const L = G.gold, F = L.f, o = F.left.slice().sort((a, b) => F.duel[b].s - F.duel[a].s || F.lap.indexOf(a) - F.lap.indexOf(b)), no = o.slice(2); F.score = o; F.left = o.slice(0, 2); no.slice().reverse().forEach(id => gbOut(id, 'F', `${F.duel[id].s} points against the Data Kings`)); gbSay(`${sfNm(o[0])} (${F.duel[o[0]].s}) and ${sfNm(o[1])} (${F.duel[o[1]].s}) race for the title.`, true);
}
const gbAsker = n => G.gold.f.left[n === 1 ? 0 : 1], gbAskFree = () => { const A = G.gold.f.ask; return ['Q', 'R', 'C', 'W'].filter(k => !Object.values(A).includes(k)); };
function gbAsk(n, k) { const F = G.gold.f; if (F.ask[n] || !gbAskFree().includes(k)) return; F.ask[n] = k; gbSay(n < 3 ? `${sfNm(gbAsker(n))} picks the ${gbDom(k)[0]} for race ${n}: ${gbDom(k)[2].toLowerCase()}.` : `The draw picks the ${gbDom(k)[0]} for the deciding race: ${gbDom(k)[2].toLowerCase()}.`); gbNext(); }
function gbAskAi(n) { const me = gbAsker(n), you = G.gold.f.left.find(x => x !== me), e = k => (gbSkill(me, k) - gbSkill(you, k)) * 1.5 + gbSkill(me, k) * 0.5; gbAsk(n, gbAskFree().sort((a, b) => e(b) - e(a))[0]); }
function gbCrown(w, how) { const L = G.gold, F = L.f, l = F.left.find(x => x !== w), n = id => Object.values(F.win).filter(x => x === id).length; L.fin = [w, l].filter(Boolean).concat(); L.names = Object.fromEntries(gbOrder().map(id => [id, [sfNm(id), sfTeam(id).name, sfTeam(id).color]])); L.todo = []; gbSay(`${sfNm(w)} beats ${sfNm(l)}${how ? ` (${how})` : ` ${n(w)}\u2060–\u2060${n(l)}`} and is the Golden Brain champion of ${G.year}.`, true); }

// ---------- what follows by itself ----------
function gbNext() {
  const L = G.gold; let g = 0;
  while (g++ < 80) {
    const T = L.todo[0], F = L.f; if (!T) break;
    if (T.t === 'rep') { if (gbRepNow()) return; L.todo.shift(); continue; } if (T.t === 'pk') { if (gbPkNow()) return; L.todo.shift(); continue; } if (T.t === 'pod') { if (gbHeadNow()) return; L.todo.shift(); continue; } if (T.t === 'repend') { L.todo.shift(); gbRepClose(); continue; }
    if (T.t === 'level') { const f = T.ids.filter(sfFit); if (f.length > 1) { T.ids = f; return; } L.todo.shift(); gbLevelEnd(T, f[0] || T.ids.slice().sort((a, b) => L.str[b] - L.str[a])[0], 'the other driver could not race'); continue; }
    if (T.t === 'case') { if (gbCaseNow()) return; L.todo.shift(); continue; }
    if (T.t === 'lap') { const f = F.ids.filter(sfFit); if (f.length > 2) return; L.todo.shift(); F.lap = f.concat(F.ids.filter(x => !f.includes(x))); F.left = F.lap.slice(0, 2); F.lap.slice(2).reverse().forEach(id => gbOut(id, 'F', 'could not race')); continue; }
    if (T.t === 'kings') { L.todo.shift(); gbKings(); if (F.left.length > 2) L.todo.unshift(...F.left.flatMap(id => [{ t: 'king', id }, { t: 'duel', id }]), { t: 'kend' }); continue; } if (T.t === 'kend') { L.todo.shift(); gbKingsEnd(); continue; }
    if (T.t === 'king') { if (!F.kp[T.id]) return; L.todo.shift(); continue; } if (T.t === 'duel') { if (sfFit(T.id)) return; L.todo.shift(); F.duel[T.id] = { s: 0, d: null, mis: 0 }; continue; }
    if (T.t === 'ask' || T.t === 'race') { if (!F.king) gbKings(); const f = F.left.filter(sfFit); if (F.left.length < 2 || f.length < 2) { gbCrown(f[0] || F.left[0], 'the other driver could not race'); continue; } if (T.t === 'race') return; if (!F.ask[T.n]) { if (T.n < 3) return; F.ask[3] = pick(gbAskFree()); gbSay(`It is 1\u2060–\u20601. The draw picks the ${gbDom(F.ask[3])[0]} for the deciding race: ${gbDom(F.ask[3])[2].toLowerCase()}.`); } L.todo.shift(); L.todo.unshift({ t: 'race', n: T.n }); continue; } L.todo.shift();
  }
  if (L.todo.length || !L.open) return; const H = L.open, nx = L.plan[H.round];
  if (H.st === 'B' && nx && nx.st === 'K' && !L.picks) { gbPickInit(); return gbNext(); } if (H.st === 'K' && nx && nx.st === 'F' && !L.pkEnd) gbPairsClose();
  if (nx && nx.st === 'B' && !L.pods) { gbPodsInit(); if (L.todo.length) return gbNext(); } H.P = Object.fromEntries(L.pool.map(id => [id, L.q[id].p])); H.ord = gbOrder(); L.hist.push(H); L.open = null; L.done = H.round;
}
function gbLevelEnd(T, w, how) { const L = G.gold; if (T.k === 'R') { L.rep.pods[T.i].win = w; gbSay(`Pod ${T.i + 1} was level: ${sfNm(w)} wins the sprint${how && how !== 'sprint' ? ` (${how})` : ''}.`); } else if (T.k === 'B') gbPodEnd(L.pods[T.i], w, how); else gbPairEnd(L.pairs[T.i], w, how); }

// ---------- the sessions on the track ----------
const gbCond = k => k === 'W' && !gbDom('W')[0].startsWith('Fast') ? { wet: 0.72, sk: { k: 'wet', f: 0.03 } } : k === 'C' ? { wet: 0, tyre: 'H', wear: 0.35, sk: { k: 'cons', f: 0.03 } } : k === 'R' ? { wet: 0, tyre: 'M', sk: { k: 'craft', f: 0.03 } } : { wet: 0, tyre: 'S' };
function gbSession(T) {
  const L = G.gold, F = L.f; if (T.t === 'level') return { k: 'gb', t: 'level', key: T.k + T.i, ids: T.ids.slice(), laps: GB_SL, line: true, title: '3-lap sprint', say: `Golden Brain · ${GB_ST[T.k]} · ${sfList(T.ids.map(sfNm))} are level. ${GB_SL} laps side by side, the first over the line goes through.` };
  if (T.t === 'lap') { const ids = F.ids.filter(sfFit); return { k: 'gb', t: 'lap', key: 'L', ids, laps: 1, wet: 0, pure: true, err: 1, add: Object.fromEntries(ids.map(id => [id, F.cs[id] ? F.cs[id].s : 0.5])), title: 'The flying lap', say: `Golden Brain · The flying lap in equal cars. ${ids.map(id => `${sfCd(id)}: ${F.cs[id] ? GB_CS[F.cs[id].k][0].toLowerCase() : 'standard'}`).join(', ')}.` }; }
  if (T.t === 'duel') { const k = F.kp[T.id], K = F.king[k].id; return Object.assign({ k: 'gb', t: 'duel', key: 'K' + T.id, ids: [T.id, K], laps: GB_DL, two: true, any: true, pure: true, err: 1, title: gbDom(k)[0], say: `Golden Brain · ${sfNm(T.id)} against ${sfNm(K)}, the ${gbDom(k)[0]} · an out lap and ${GB_DL} timed laps in equal cars. ${gbDom(k)[2]}.` }, gbCond(k)); }
  const k = F.ask[T.n]; return Object.assign({ k: 'gb', t: 'race', key: 'T' + T.n, ids: F.left.slice(), laps: GB_SL, line: true, any: true, pure: true, err: 1, title: `Title race ${T.n}`, say: `Golden Brain · Title race ${T.n} · ${F.left.map(sfNm).join(' against ')} · ${GB_SL} laps side by side in equal cars. ${gbDom(k)[2]}. The first over the line wins.` }, gbCond(k));
}
function gbDone(X, rows) {
  const L = gbL(), T = L && L.todo[0]; if (!T || !L.open || T.t !== X.t) return; L.todo.shift(); const F = L.f, w = rows[0].id, n = X.t === 'level' ? `3-lap sprint, ${sfList(X.ids.map(sfSur))}` : X.t === 'duel' ? `${sfSur(T.id)} against the ${gbDom(F.kp[T.id])[0]}` : X.title; L.open.ses.push({ n, t: X.t, rows });
  if (X.t === 'level') gbLevelEnd(T, w, 'sprint'); else if (X.t === 'lap') gbLapEnd(rows);
  else if (X.t === 'duel') { const S = F.duel[T.id] = gbScore(rows, T.id), k = F.kp[T.id]; gbSay(`${sfNm(T.id)} ${S.d == null ? 'retires' : S.d > 0 ? 'beats' : 'loses to'} ${S.d == null ? 'against ' : ''}${sfNm(F.king[k].id)}${S.d == null ? '' : ` by ${Math.abs(S.d).toFixed(1)} s`}: ${S.s} points.`); }
  else { F.win[T.n] = w; const c = Object.values(F.win).filter(x => x === w).length; gbSay(`Title race ${T.n}: ${sfNm(w)} wins${rows[1] && rows[1].gap ? ` by ${rows[1].gap.slice(1)} s` : ''}.`); if (c > 1) gbCrown(w); else L.todo.unshift({ t: 'ask', n: T.n + 1 }); } gbNext();
}
function gbDry(T) {   // the same without the track
  const X = gbSession(T), b = WK && WK.track && WK.track.base || 90, v = id => { const d = G.drivers[id] || {}, mis = X.err && Math.random() < 0.12 ? 1 : 0; let t = 0; for (let i = 0; i < X.laps; i++) t += X.pure ? gbLap(X, d, b) : b * (1 + (100 - ldCarAvg(sfTeam(id))) * 0.0011 + (100 - (d.pace || 75)) * 0.0006) + gauss() * 0.4; return { id, mis, avg: (t + mis * 0.8) / X.laps }; }, o = X.ids.map(v).sort((x, y) => x.avg - y.avg);
  gbDone(X, o.map((r, i) => ({ id: r.id, avg: Math.round(r.avg * 1000) / 1000, best: null, cnt: X.laps, n: X.laps, out: null, jk: 0, mis: r.mis, gap: X.line && i ? '+' + ((r.avg - o[0].avg) * X.laps).toFixed(3) : '', tl: [], tf: [] })));
}
const GB_SES = ['level', 'lap', 'duel', 'race'];
function gbRunTask(sim) { const L = gbL(), T = L && L.todo[0]; if (!T || !GB_SES.includes(T.t)) return; if (!sfRun(gbSession(T), sim)) { WK.sx = null; gbDry(T); } }
function gbAiStep(T) { if (T.t === 'rep') gbChooseAi(); else if (T.t === 'pk') gbPkAi(); else if (T.t === 'pod') gbHead(gbFoeAi(gbHeadNow(), G.gold.free.slice())); else if (T.t === 'case') gbCase(pick(gbCasesLeft())); else if (T.t === 'king') gbKingAi(T.id); else if (T.t === 'ask') gbAskAi(T.n); else return false; return true; }
function gbAuto(real) {
  const L = gbL(); if (!L) return; let k = 0;
  while (gbPending() && k++ < 500) { if (!L.open) { gbOpenRound(); continue; } const T = L.todo[0]; if (!T) { gbNext(); continue; } if (gbAiStep(T)) continue; if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) gbRunTask(true); else gbDry(T); }
}

// ---------- the weekend: groups, drivers who miss a race ----------
function gbSwap(id, to) {   // to takes the place of id everywhere
  const L = G.gold, sw = a => a && a.map(x => x === id ? to : x); if (L.pass[id]) { L.pass[to] = L.pass[id]; } if (L.rep && !L.rep.over) { const X = L.rep; X.ord = sw(X.ord); [X.ch, X.env].forEach(o => { if (o[id]) { o[to] = o[id]; delete o[id]; } }); (X.pods || []).forEach(P => { P.ids = sw(P.ids); [P.pt, P.pl].forEach(o => { if (o[id] != null) { o[to] = o[id]; delete o[id]; } }); }); }
  (L.pods || []).forEach(P => { if (P.two || L.picks) return; P.ids = sw(P.ids); if (P.one && P.one.id === id) P.one.id = to; P.legs.forEach(g => { if (g.w === id) g.w = to; }); }); (L.pairs || []).forEach(P => { if (P.win) return; if (P.a === id) P.a = to; if (P.b === id) P.b = to; P.legs.forEach(g => { if (g.w === id) g.w = to; }); });
  if (L.rank) L.rank = sw(L.rank); if (L.bye === id) L.bye = to; if (L.lucky) L.lucky = sw(L.lucky); if (L.f) { ['ids', 'left', 'lap', 'score'].forEach(k => { L.f[k] = sw(L.f[k]); }); ['cs', 'kp', 'duel'].forEach(k => { if (L.f[k][id]) { L.f[k][to] = L.f[k][id]; delete L.f[k][id]; } }); }
}
function gbWeekend() {
  const L = gbInit(), p = gbP(), r = G.round + 1; WK.gb = { r: G.round }; WK.done107 = WK.done107s = true;   // the grid limit stays, the 107% rule is off
  gbIn().filter(id => !sfEntered(id)).forEach(id => {
    if (p.st === 'G' || p.st === 'R') {   // nobody is out yet who could step in: if he does not come back, the new driver of his team takes over
      if (sfBack(id) || L.pass[id] && p.st === 'R') return; const to = sfHeir(id, x => L.pool.includes(x)); if (!to) return; L.pool.push(to); gbAdd(to); L.q[to] = { n: L.q[id].n, p: Math.floor(L.q[id].p / 2) }; gbSwap(id, to); delete L.pass[id]; L.took[to] = id; L.st[id] = 'gone'; L.outAt[id] = { st: p.st, r, k: L.n++, how: `left; ${sfNm(to)} took over` }; gbSay(`${sfNm(to)} takes over the place of ${sfNm(id)} with half of his quiz points.`, true); return;
    }
    const rest = []; for (let i = G.round; i < L.plan.length && L.plan[i].st === p.st; i++) rest.push(i); const never = !rest.some(i => sfIn(id, i)), again = L.miss[id] === r - 1; L.miss[id] = r;
    if (!never && !again && !L.ex[id]) { L.ex[id] = r; gbSay(`${sfNm(id)} misses this race. He uses his one free miss and keeps his place.`, true); return; }
    const B = gbBench().filter(sfEntered), to = B.find(x => sfIn(x, Math.min(G.round + 1, G.cal.length - 1))) || B[0]; if (!to) return; L.st[to] = 'in'; delete L.outAt[to]; gbSwap(id, to); if (L.pass[id]) delete L.pass[id]; L.pass[to] = L.pass[to] || r; L.st[id] = 'out'; L.outAt[id] = { st: p.st, r, k: L.n++, how: `missed ${never ? 'the stage' : again ? 'two races in a row' : 'a second race'}` }; L.sub.push([r, id, to]); gbSay(`${sfNm(id)} ${never ? 'can’t race in this stage' : again ? 'misses a second race in a row' : 'misses another race'}. ${sfNm(to)}, the best driver on the bench, steps in.`, true);
  });
  if (p.st === 'G' || p.st === 'R') L.grp = { r, g: gbDraw(L.pool.filter(id => L.st[id] === 'in' && sfEntered(id) && (p.st === 'G' || L.pass[id]))), res: null, pass: [] };   // in Stage 2 the drivers with a pass race on for the head of a pod
  L.qn = p.b || p.st === 'B' && p.i === 0 ? { r, k: gbAskQ() } : null;
}
function gbAskQ() {   // never the same question twice in a row, and fewer overtakes and steady laps where the race is short or passing is hard
  const L = G.gold, t = WK.track, w = k => k === 'pass' ? ((t.ot || 0.3) < 0.3 || t.laps < 30 ? 0.3 : 1) : k === 'calm' ? t.laps < 30 ? 0.3 : 1 : 1, F = Object.keys(GB_BZ).filter(k => k !== L.lastQ); let v = Math.random() * gbSum(F.map(w)), k = F[0]; for (const x of F) { v -= w(x); if (v <= 0) { k = x; break; } } L.lastQ = k; return k;
}
const gbKnown = () => !!WK && ['grid', 'race', 'results', 'wbreak'].includes(WK.stage);   // the question is announced after qualifying

// ---------- on the screen ----------
const gbSteps = () => sfSteps(G.gold, st => ({ G: 'Groups', R: 'Repechage', B: 'Buzzer Pods', K: 'PK Duels', F: 'Grand Finale' })[st]), gbCrownBox = () => { const L = G.gold; return L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} is the Golden Brain champion of ${G.year}</div>` : ''; };
const gbRow = (id, c, x = '') => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), cls: x, c }), gbDrv = id => pgDrv(G.drivers[id]), gbMark = (t, k = '') => `<span class="gb-mk ${k}">${t}</span>`, gbA1 = n => `${n === 1 ? 'seat' : 'seats'}`;
function gbGroupBox() {
  const L = G.gold, X = L.grp; if (!X) return ''; if (!X.g.length || !X.g[0].length) return ''; const Z = X.res, two = L.plan[X.r - 1].st === 'R'; return `<h3 class="grp-h">${two ? `The drivers with a pass, groups of round ${X.r}` : `The groups of round ${X.r}`}</h3><div class="ws-gs ${X.g.length === 3 ? '' : 'n2'} gb-gs">${X.g.map((g, i) => pgBox(`Group ${i + 1}`, pgTable([['Driver', Z ? 40 : 62], ...(Z ? [['Quali', 14, 'ra'], ['Lap', 12, 'ra'], ['Race', 14, 'ra'], ['Total', 20, 'ra']] : [['', 38, 'ra']])], (Z ? g.slice().sort((a, b) => Z[b].t - Z[a].t) : g).map(id => gbRow(id, [gbDrv(id), ...(Z ? Z[id].none ? ['', '', 'Away', ''] : [Z[id].q, Z[id].f, Z[id].dnf ? '<small>Out −3</small>' : Z[id].r, `<b>${Z[id].t}</b>${X.pass.includes(id) ? gbMark('pass', 'g') : ''}`] : [L.pass[id] && !two ? gbMark('has a pass') : ''])]))), '', 'ws-pl')).join('')}</div>`;
}
function gbTableBox() {
  const L = G.gold, I = L.pool.filter(id => L.st[id] === 'in').sort((a, b) => !!L.pass[b] - !!L.pass[a] || (L.pass[a] || 0) - (L.pass[b] || 0) || gbAvg(b) - gbAvg(a) || L.str[b] - L.str[a]), n = I.filter(id => L.pass[id]).length, p = gbP(), left = p.st === 'G' ? p.k - n : 0;
  return pgBox('Golden Passes', pgTable([['#', 8, 'n'], ['Driver', 44], ['Races', 12, 'ra hm'], ['Points', 16, 'ra'], ['Golden Pass', 20, 'ra']], I.map((id, i) => gbRow(id, [i + 1, gbDrv(id), L.q[id].n, L.q[id].p, L.pass[id] ? `<b>Round ${L.pass[id]}</b>` : ''], i === n && n ? 'cut' : ''))), `${n} of ${L.P} given${left > 0 ? `, ${wpNum(left)} in the next race` : ''}`, 'ws-pl');
}
// Stage 2: who will head a pod
function gbHeadBox() {
  const L = G.gold, I = gbByAvg(gbIn().filter(id => L.pass[id])), m = Math.ceil(L.T / 3); return !I.length || L.pods ? '' : pgBox('The race for the heads of the pods', pgTable([['#', 8, 'n'], ['Driver', 50], ['Races', 20, 'ra'], ['Average', 22, 'ra']], I.map((id, i) => gbRow(id, [i + 1, gbDrv(id), L.q[id].n, `<b>${gbAvg(id).toFixed(1)}</b>`], i === m ? 'cut' : ''))), `The best ${wpNum(m)} quiz averages pick an opponent`, 'ws-pl');
}
function gbEnvWall(mine) {
  const L = G.gold, X = L.rep, by = Object.fromEntries(Object.entries(X.env).map(([id, e]) => [e.no, [id, e]])); return `<div class="gb-en">${X.no.map((_, i) => { const n = i + 1, o = by[n]; if (!o) return mine ? `<button data-a="gbrep" data-v="${n}"><b>#${gbTwo(n)}</b><small>closed</small></button>` : `<div class="c"><b>#${gbTwo(n)}</b><small>closed</small></div>`; const [id, e] = o, t = sfTeam(id); return `<div class="o ${e.res === 'yes' ? 'y' : e.res ? 'n' : ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><b>#${gbTwo(n)} ${esc(GB_EV[e.k].n)}</b><i>${esc(sfSur(id))}</i><small>${e.res === 'yes' ? 'back' : e.res === 'away' ? 'missed the race' : e.res ? 'out' : gbAim(e.T)}</small></div>`; }).join('')}</div>`;
}
function gbRepBox() {
  const L = G.gold, X = L.rep; if (!X || !X.ord.length) return ''; const wait = X.ord.filter(id => !X.ch[id]), now = X.seats - X.back.length, pods = X.pods;
  const ch = L.todo[0] && L.todo[0].t === 'rep', env = ch && !Object.keys(X.env).length ? '' : pgBox('The envelopes', (ch ? '' : gbEnvWall(false)) + (Object.values(X.env).some(e => !e.res) ? pgTable([['Driver', 30], ['Condition', 24, 'hm'], ['Target', 30], ['Round', 16, 'ra']], Object.entries(X.env).filter(([, e]) => !e.res).map(([id, e]) => gbRow(id, [gbDrv(id), esc(GB_EV[e.k].n), gbAim(e.T), e.r]))) : ''), `${wpNum(X.e)} drivers, one try each`, 'ws-pl');
  const wp = !pods && X.ord.filter(id => X.ch[id] === 'p'), pod = wp && wp.length ? pgBox('In the buzzer pods', `<div class="ws-opts">${wp.map(id => sfTile(id)).join('')}</div>`, X.one ? '' : 'The pods are made after the envelopes', 'ws-pl') : pods ? `<h3 class="grp-h">The buzzer pods of the Repechage</h3><div class="ws-gs ${pods.length === 3 ? '' : 'n2'} gb-gs">${pods.map((P, i) => pgBox(`Pod ${i + 1}`, pgTable([['Driver', 56], ['Points', 20, 'ra'], ['', 24, 'ra']], gbPodOrd(P).map(id => gbRow(id, [gbDrv(id), P.pt[id] || 0, L.pass[id] ? gbMark('back', 'g') : L.st[id] !== 'in' ? 'out' : ''], L.st[id] !== 'in' && !L.pass[id] ? 'gone' : ''))), '', 'ws-pl')).join('')}</div>` : '';
  return env + (wait.length ? pgBox('Still to choose', `<div class="ws-opts">${wait.map((id, i) => sfTile(id, `<small>${i ? '' : 'chooses now'}</small>`)).join('')}</div>`, 'The best of Stage 1 first', 'ws-pl') : '') + pod + (X.over ? '' : pgTx(`${now > 0 ? `${wpNum(now).replace(/^./, c => c.toUpperCase())} ${gbA1(now)} left in Stage 3.` : 'All seats are taken.'} Who reaches his target is back, and one driver of every pod comes back. A seat that stays empty goes to the best of the rest.`));
}
function gbPodBox() {
  const L = G.gold; if (!L.pods) return ''; const w = (P, id) => gbWon(P.legs, id), hd = (P, id) => P.head === id && !P.one ? '<small>head</small>' : ''; return `<h3 class="grp-h">The Buzzer Pods</h3><div class="ws-gs ${L.pods.length % 3 ? 'n2' : ''} gb-gs">${L.pods.map((P, i) => pgBox(`Pod ${i + 1}`, P.ids.slice().sort((a, b) => P.one ? (P.one.id === b) - (P.one.id === a) || ((P.two || {}).id === b) - ((P.two || {}).id === a) || w(P, b) - w(P, a) : (P.head === b) - (P.head === a)).map(id => { const one = P.one && P.one.id === id, two = P.two && P.two.id === id; return sfTile(id, one ? `<small>${P.one.lap ? `buzzer, lap ${P.one.lap}` : 'best finisher'}</small><em>1st seat</em>` : two ? `<small>${P.two.how ? 'sprint' : P.legs.length ? `won ${w(P, id)}` : ''}</small><em>2nd seat</em>` : P.one ? `<small>${P.two ? 'out' : ''}</small>${P.two ? '' : `<em>${w(P, id)}</em>`}` : hd(P, id), P.two && !one && !two ? 'l' : ''); }).join(''), P.two ? '' : P.one ? 'Duel for the second seat' : 'Open', 'ws-pl')).join('')}</div>${L.free && L.free.length ? pgBox('Still free', `<div class="ws-opts">${L.free.map(id => sfTile(id, `<small>${gbAvg(id).toFixed(1)}</small>`)).join('')}</div>`, 'Quiz average', 'ws-pl') : ''}${L.sum && !L.pairs ? gbSumBox() : ''}`;
}
// the order of the PK picks as it stands
const gbSumBox = () => { const L = G.gold, o = gbRank(); return pgBox('The order of the PK picks', pgTable([['#', 8, 'n'], ['Driver', 62], ['Sum of places', 30, 'ra']], o.map((id, i) => gbRow(id, [i + 1, gbDrv(id), `<b>${L.sum[id] || ''}</b>`]))), 'The lowest sum of finishing places in Stage 3 picks first', 'ws-pl'); };
function gbPairBox() {
  const L = G.gold; if (!L.pairs) return ''; const n = (P, d) => gbWon(P.legs, d), k = L.plan.filter(p => p.st === 'K').length, free = L.picks && !L.pkEnd && L.pairs.length * 2 < L.picks.ord.length ? gbFreeK() : []; return pgBox('PK Duels', `<div class="hs-ds">${L.pairs.map(P => `<div class="hs-du">${sfTile(P.a, `${(L.lucky || []).includes(P.a) ? '<small>best loser</small>' : ''}<em>${n(P, P.a)}</em>`, P.win && P.win !== P.a ? 'l' : '')}<em>v</em>${sfTile(P.b, `${(L.lucky || []).includes(P.b) ? '<small>best loser</small>' : ''}<em>${n(P, P.b)}</em>`, P.win && P.win !== P.b ? 'l' : '')}</div>`).join('')}</div>${free.length ? `<h4 class="as-h">Still free, in the order of the pick</h4><div class="ws-opts">${free.map((id, i) => sfTile(id, `<small>${fiaOrd(L.rank.indexOf(id) + 1)}${L.sum && L.sum[id] ? `, sum ${L.sum[id]}` : ''}</small>`)).join('')}</div>` : ''}${L.bye ? pgTx(`${esc(sfNm(L.bye))} goes straight to the Grand Finale.`) : ''}`, `${k > 1 ? `${wpNum(k).replace(/^./, c => c.toUpperCase())} races` : 'One race'}, then a 3-lap sprint if it is level`, 'ws-pl');
}
function gbCaseWall(mine) { const F = G.gold.f, by = Object.fromEntries(Object.entries(F.cs).map(([id, c]) => [c.no, [id, c]])); return `<div class="gb-en cs">${F.no.map((_, i) => { const n = i + 1, o = by[n]; if (!o) return mine ? `<button data-a="gbcase" data-v="${n}"><b>${n}</b><small>closed</small></button>` : `<div class="c"><b>${n}</b><small>closed</small></div>`; const t = sfTeam(o[0]); return `<div class="o" style="--tc:${t.color};--ti:${dkInk(t.color)}"><b>${n} ${GB_CS[o[1].k][0]}</b><i>${esc(sfSur(o[0]))}</i><small>+${o[1].s.toFixed(3)} s</small></div>`; }).join('')}</div>`; }
function gbKingBox() {
  const F = G.gold.f; if (!F || !F.king) return ''; return pgBox('The Data Kings', `<div class="hs-ds gb-kg">${['Q', 'R', 'C', 'W'].map(k => { const K = F.king[k]; return `<div><h4 class="as-h">${gbDom(k)[0]}<small>${K.v}</small></h4>${sfTile(K.id, `<small>${K.top !== K.id ? 'steps in' : ''}</small>`)}${pgTx(gbDom(k)[2] + '.')}</div>`; }).join('')}</div>`, 'The best of the season who are not in the finale', 'ws-pl');
}
function gbFinBox() {
  const L = G.gold, F = L.f; if (!F) { const I = gbIn(); return pgBox('The finalists', `<div class="ws-opts">${I.sort((a, b) => (L.rank || []).indexOf(a) - (L.rank || []).indexOf(b)).map(id => sfTile(id)).join('')}</div>`, `${I.length} drivers`, 'ws-pl'); }
  const won = id => Object.values(F.win).filter(x => x === id).length, [a, b] = F.left, T = (F.score || !L.todo.some(t => ['case', 'lap', 'kings', 'king', 'duel', 'kend'].includes(t.t))) && a && b;
  const title = T ? pgBox('The title fight', `<div class="hs-du">${sfTile(a, `<em>${won(a)}</em>`, L.fin && L.fin[0] !== a ? 'l' : '')}<em>v</em>${sfTile(b, `<em>${won(b)}</em>`, L.fin && L.fin[0] !== b ? 'l' : '')}</div>${Object.keys(F.ask).length ? pgTable([['Race', 10, 'n'], ['Chosen by', 26, 'hm'], ['Data King', 30], ['Winner', 34, 'ra']], Object.entries(F.ask).map(([n, k]) => ({ col: F.win[n] ? sfTeam(F.win[n]).color : '#28303D', c: [n, n < 3 ? esc(sfSur(gbAsker(+n))) : 'the draw', gbDom(k)[0], F.win[n] ? esc(sfNm(F.win[n])) : ''] }))) : ''}`, 'Best of three sprints', 'ws-pl') : '';
  const duel = F.score || Object.keys(F.duel).length ? pgBox('Against the Data Kings', pgTable([['#', 7, 'n'], ['Driver', 33], ['Data King', 26, 'hm'], ['Gap', 14, 'ra'], ['Mistakes', 10, 'ra hm'], ['Points', 10, 'ra']], Object.keys(F.duel).sort((x, y) => F.duel[y].s - F.duel[x].s).map((id, i) => gbRow(id, [i + 1, gbDrv(id), esc(sfSur(F.king[F.kp[id]].id)), F.duel[id].d == null ? 'Out' : (F.duel[id].d > 0 ? '+' : '−') + Math.abs(F.duel[id].d).toFixed(1) + ' s', F.duel[id].mis, `<b>${F.duel[id].s}</b>`], F.score && i === 2 ? 'cut' : ''))), 'The best two race for the title', 'ws-pl') : '';
  const lap = F.lap ? (() => { const H = L.hist.concat(L.open || []).flatMap(h => h.ses || []).find(x => x.t === 'lap'); return H ? pgBox('The flying lap', pgTable([['#', 7, 'n'], ['Driver', 40], ['Briefcase', 31, 'hm'], ['Lap', 22, 'ra']], F.lap.map((id, i) => { const r = H.rows.find(x => x.id === id); return gbRow(id, [i + 1, gbDrv(id), F.cs[id] ? GB_CS[F.cs[id].k][0] : '', r && r.avg != null ? fmtTime(r.avg) : 'Out'], L.outAt[id] && L.outAt[id].how === 'slowest flying lap' ? 'gone' : ''); })), 'Equal cars', 'ws-pl') : ''; })() : '';
  return title + duel + (L.fin ? '' : gbKingBox()) + lap + (F.ids.length > 2 ? pgBox('The briefcases', gbCaseWall(false), 'The best finisher of the Grand Prix picks first', 'ws-pl') : '');
}
function gbBenchBox() { const L = G.gold, B = gbBench(); return !B.length || L.fin ? '' : pgBox('The bench', pgTable([['#', 8, 'n'], ['Driver', 40], ['Went out', 26, 'hm'], ['Races', 12, 'ra'], ['Average', 14, 'ra']], B.map((id, i) => gbRow(id, [i + 1, gbDrv(id), GB_ST[L.outAt[id].st], L.q[id].n, `<b>${gbAvg(id).toFixed(1)}</b>`]))) + pgTx('The drivers who are out still score 10, 7, 5, 3 and 1 against each other. If a driver misses two races in a row, the best one of the last stage takes his place.'), 'Quiz points per race', 'ws-pl'); }
const gbHow = id => { const L = G.gold, o = L.outAt[id]; return L.fin && L.fin[0] === id ? 'Golden Brain champion' : L.fin && L.fin[1] === id ? 'Lost the title fight' : !o ? '' : /^(left|missed|lost)/.test(o.how) ? o.how[0].toUpperCase() + o.how.slice(1) : `${GB_ST[o.st]}, ${o.how}`; };
const gbOutBox = () => { const L = G.gold; return L.fin ? pgBox('The final order', pgTable([['#', 8, 'n'], ['Driver', 38], ['How', 54, 'ra']], gbOrder().map((id, i) => gbRow(id, [i + 1, gbDrv(id), esc(gbHow(id))]))), '', 'ws-pl') : ''; };
function gbStage(st) { const L = G.gold; return st === 'G' ? gbTableBox() + gbGroupBox() : st === 'R' ? gbRepBox() + gbHeadBox() + gbGroupBox() : st === 'B' ? gbPodBox() : st === 'K' ? gbPairBox() + gbPodBox() : gbFinBox() + gbPairBox(); }

// ---------- the page after the race ----------
const gbTaskMine = T => { const L = G.gold; return !!T && (T.t === 'rep' ? gbRepNow() && sfMine(gbRepNow()) : T.t === 'pk' ? gbPkNow() && sfMine(gbPkNow()) : T.t === 'pod' ? gbHeadNow() && sfMine(gbHeadNow()) : T.t === 'case' ? gbCaseNow() && sfMine(gbCaseNow()) : T.t === 'king' ? sfMine(T.id) : T.t === 'ask' ? sfMine(gbAsker(T.n)) : false); };
function gbTaskHtml(T) {
  const L = G.gold, mine = gbTaskMine(T), tip = ids => ids.some(sfMine) ? ' Push saves about a tenth a lap and doubles the risk of a mistake, Save halves it.' : '';
  if (T.t === 'rep') { const id = gbRepNow(), F = gbFree(); return `<h3>${mine ? `Your choice for ${esc(sfSur(id))}` : `${esc(sfNm(id))} chooses`}</h3><p>An envelope hides a condition for one race and a target that fits the driver. Who reaches it is back, who misses it is out. In a pod only one driver comes back: the first who hits the buzzer and finishes.</p>${pgKv('Envelopes left', F.e) + pgKv('Places in the pods', F.p)}${F.e > 0 ? gbEnvWall(mine) : ''}${mine && F.p > 0 ? `<div class="gb-po">${sfBt('gbrep', 'Go into a buzzer pod', 'data-v="p"')}</div>` : ''}`; }
  if (T.t === 'pk') { const id = gbPkNow(), O = gbFreeK().slice(1); return `<h3>${mine ? `Your pick for ${esc(sfSur(id))}` : `${esc(sfNm(id))} picks`}</h3><p>The lowest sum of finishing places in Stage 3 picks first. The number is the chance to win on paper.</p><div class="ws-opts">${O.map(j => sfTile(j, `<em>${Math.round(gbWinP(id, j) * 100)}%</em>`, '', mine ? `data-a="gbpk" data-v="${j}"` : '')).join('')}</div>`; }
  if (T.t === 'pod') { const id = gbHeadNow(); return `<h3>${mine ? `Your pick for ${esc(sfSur(id))}` : `${esc(sfNm(id))} picks`}</h3><p>The head of a pod picks one of his two opponents, the other one is drawn. Two of the three go through. The number is the chance to finish ahead on paper.</p><div class="ws-opts">${L.free.map(j => sfTile(j, `<em>${Math.round(gbWinP(id, j) * 100)}%</em>`, '', mine ? `data-a="gbhead" data-v="${j}"` : '')).join('')}</div>`; }
  if (T.t === 'level') return `<h3>3-lap sprint</h3><p>${T.k === 'R' ? `Pod ${T.i + 1} is level.` : T.k === 'B' ? `The second seat of pod ${T.i + 1} is level.` : 'The PK duel is level.'} They start side by side in their own cars. The first over the line ${T.k === 'R' ? 'comes back' : 'goes through'}.</p>${T.ids.map(id => sfTile(id)).join('')}`;
  if (T.t === 'case') { const id = gbCaseNow(); return `<h3>${mine ? `Your briefcase for ${esc(sfSur(id))}` : `${esc(sfNm(id))} picks a briefcase`}</h3><p>Every briefcase hides a condition for one flying lap in equal cars. Some cost more than others.</p>${gbCaseWall(mine)}`; }
  if (T.t === 'lap') { const F = L.f; return `<h3>The flying lap</h3><p>An out lap and one flying lap in equal cars. ${F.ids.length >= 6 ? 'The slowest two are out.' : 'The slowest is out.'}${tip(F.ids)}</p>${F.ids.map(id => sfTile(id, F.cs[id] ? `<small>${GB_CS[F.cs[id].k][0]}</small><em>+${F.cs[id].s.toFixed(1)}</em>` : '')).join('')}`; }
  if (T.t === 'king') { const F = L.f, O = gbKingFree(); return `<h3>${mine ? `Your Data King for ${esc(sfSur(T.id))}` : `${esc(sfNm(T.id))} picks a Data King`}</h3><p>${wpNum(GB_DL).replace(/^./, c => c.toUpperCase())} timed laps against him in equal cars. Beating him gives 100 points and 1 more for every tenth, losing 60 points and 1 less for every tenth. A mistake costs 10.</p>${O.map(k => `<div class="cs-cl">${sfTile(F.king[k].id, `<small>${gbDom(k)[0]}</small>`, '', mine ? `data-a="gbking" data-v="${k}"` : '')}<p>${F.king[k].v.replace(/^./, c => c.toUpperCase())}. ${gbDom(k)[2]}. ${AS_SK_N(gbDom(k)[1])}: ${Math.round(gbSkill(T.id, k))} against ${Math.round(gbSkill(F.king[k].id, k))}.</p></div>`).join('')}`; }
  if (T.t === 'duel') { const F = L.f, k = F.kp[T.id]; return `<h3>${gbDom(k)[0]}</h3><p>${gbDom(k)[2]}. An out lap, then ${wpNum(GB_DL)} timed laps in equal cars.${tip([T.id])}</p><div class="sf-vs">${sfTile(T.id)}<em>v</em>${sfTile(F.king[k].id)}</div>${Object.keys(F.duel).length ? '<h3>Points so far</h3>' + Object.keys(F.duel).sort((a, b) => F.duel[b].s - F.duel[a].s).map(id => pgKv(esc(sfNm(id)), F.duel[id].s)).join('') : ''}`; }
  if (T.t === 'ask') { const id = gbAsker(T.n), you = L.f.left.find(x => x !== id); return `<h3>${mine ? `Your conditions for race ${T.n}` : `${esc(sfNm(id))} picks the conditions of race ${T.n}`}</h3><p>The Data King he names sets the conditions of the next 3-lap sprint.</p>${gbAskFree().map(k => `<div class="cs-cl">${mine ? `<button class="gb-pk" data-a="gbask" data-v="${k}"><b>${gbDom(k)[0]}</b></button>` : `<div class="gb-pk"><b>${gbDom(k)[0]}</b></div>`}<p>${gbDom(k)[2]}. ${AS_SK_N(gbDom(k)[1])}: ${Math.round(gbSkill(id, k))} against ${Math.round(gbSkill(you, k))}.</p></div>`).join('')}`; }
  const F = L.f, k = F.ask[T.n]; return `<h3>Title race ${T.n}</h3><p>${gbDom(k)[0]}: ${gbDom(k)[2].toLowerCase()}. ${wpNum(GB_SL).replace(/^./, c => c.toUpperCase())} laps side by side in equal cars. The first to win two races is the champion.${tip(F.left)}</p><div class="sf-vs">${sfTile(F.left[0])}<em>v</em>${sfTile(F.left[1])}</div>`;
}
const AS_SK_N = k => ({ pace: 'Pace', craft: 'Racecraft', cons: 'Consistency', wet: 'Wet weather', tyre: 'Tyre management' })[k];
function gbToday(H) {
  const L = G.gold, nx = L.plan[H.round], M = L.pool.filter(id => sfMine(id) && L.st[id] !== 'gone'), k = H.out.filter(id => L.st[id] === 'out').map(id => sfTile(id, '<small>out</small>', 'l')).join('');
  return `<h3>${GB_ST[H.st]}${H.n > 1 ? `, race ${H.i + 1} of ${H.n}` : ''}</h3>${L.fin ? sfTile(L.fin[0], '<small>champion</small>') : ''}${H.qn ? pgKv('Buzzer question', GB_BZ[H.qn].n) : ''}${H.pass && H.pass.length ? `<p>New Golden Passes:</p>${H.pass.map(id => sfTile(id, H.pts[id] != null ? `<em>${H.pts[id]}</em>` : '')).join('')}` : ''}${k && !L.fin ? `<p>Out today:</p>${k}` : ''}${M.length ? `<h3>Your drivers</h3>${M.map(id => pgKv(esc(sfNm(id)), esc(gbWhere(id)))).join('')}` : ''}${nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${GB_ST[nx.st]}${nx.n > 1 ? `, race ${nx.i + 1} of ${nx.n}` : ''}.`)}` : ''}`;
}
function gbPageHtml() {
  const L = G.gold, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], st = !T ? H ? L.fin ? 'F' : L.plan[L.done] ? L.plan[L.done].st : H.st : 'G' : T.t === 'rep' ? 'R' : T.t === 'pk' ? 'K' : T.t === 'pod' ? 'B' : H.st, main = gbSteps() + gbCrownBox() + gbOutBox() + gbStage(st) + gbBenchBox();
  const ses = H ? H.ses.slice().reverse().map(x => `<h3>${esc(x.n)}</h3>${sfSess(x.rows)}`).join('') : '', side = (T ? gbTaskHtml(T) : H ? gbToday(H) : '') + (H ? sfFeed(L, 14, H.round) : '') + ses, sp = '<span class="sp"></span>', skip = sfBt('gbskip', 'Skip to the end of the round'), mine = gbTaskMine(T), many = T && ['rep', 'pod', 'pk', 'case'].includes(T.t);
  return { main, side, foot: !T ? '' : GB_SES.includes(T.t) ? sp + skip + sfBt('gbrun', 'Simulate it', 'data-v="sim"') + sfBt('gbrun', 'Watch it', SF_PRI) : sp + skip + (many && !mine ? sfBt('gbai', 'Show all', 'data-v="all"') : '') + sfBt('gbai', mine ? 'Let the AI choose' : 'Show the next choice', mine ? '' : SF_PRI) };
}
const gbOwn = t => { const T = gbL() && G.gold.todo[0]; return T && T.t === t && gbTaskMine(T) ? T : null; };
A.gbrep = el => { if (!gbOwn('rep')) return; gbChoose(el.dataset.v); sfDraw(); };
A.gbpk = el => { if (!gbOwn('pk')) return; gbPk(el.dataset.v); sfDraw(); };
A.gbhead = el => { if (!gbOwn('pod')) return; gbHead(el.dataset.v); sfDraw(); };
A.gbcase = el => { if (!gbOwn('case')) return; gbCase(el.dataset.v); sfDraw(); };
A.gbking = el => { const T = gbOwn('king'); if (!T) return; gbKing(T.id, el.dataset.v); sfDraw(); };
A.gbask = el => { const T = gbOwn('ask'); if (!T) return; gbAsk(T.n, el.dataset.v); sfDraw(); };
A.gbai = el => { const L = gbL(); let T = L && L.todo[0]; if (!T) return; const t = T.t; gbAiStep(T); if (el && el.dataset.v === 'all') { let k = 0; while ((T = L.todo[0]) && T.t === t && !gbTaskMine(T) && k++ < 60) gbAiStep(T); } sfDraw(); };
A.gbrun = el => { const sim = el && el.dataset.v === 'sim'; gbRunTask(sim); if (sim) sfDraw(); };
A.gbskip = () => { gbAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
let GB_RN = null;
function gbRulesHtml() {
  const L = gbL(), N = G.cal.length, n = L ? L.pool.length : (GB_RN && GB_RN[0] === G.year + ':' + N ? GB_RN : GB_RN = [G.year + ':' + N, sfRegulars().length])[1], S = gbShape(N, n), rd = st => { const a = S.plan.findIndex(p => p.st === st), k = S.plan.filter(p => p.st === st).length; return k > 1 ? `rounds ${a + 1} to ${a + k}` : `round ${a + 1}`; }, k = st => S.plan.filter(p => p.st === st).length;
  const li = [`<b>Group Stage, ${rd('G')}.</b> All ${n} regular drivers of ${G.year} start. Before every race they are drawn into new groups of four to six. In each group, qualifying, the fastest lap of the race and the race give 10, 7, 5, 3 and 1 points. Who retires gets nothing for the race and loses 3 points.`,
    `<b>Golden Passes.</b> Every race gives some of the ${S.P} passes, to the group winners first and then to the best second places. A driver with a pass is in Stage 3, and his place in the group goes to the next driver. He races on for his quiz average: the best ${wpNum(S.T / 3)} averages head the pods of Stage 3.`,
    `<b>Repechage, ${rd('R')}.</b> The others race for the last ${wpNum(S.T - S.P)} seats. The best of Stage 1 chooses first: an envelope with a hidden condition and a target of his own, or a buzzer pod. Who reaches the target is back, who misses it is out. In a pod the first who hits the buzzer and finishes the race gets the point${k('R') > 2 ? '. The most points win' : ''}.`,
    `<b>The buzzer.</b> The question is announced after qualifying: ${Object.values(GB_BZ).map(b => b.n.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1')}. If nobody hits the buzzer, the best finisher of the pod gets the seat.`,
    `<b>Buzzer Pods, ${rd('B')}.</b> ${S.T} drivers in pods of three. Each head picks one opponent, the third driver is drawn. The buzzer decides the first seat${k('B') > 1 ? ' in the first race' : ''}. The other two duel for the second seat: who finishes ahead ${k('B') > 1 ? 'more often, in all races of the stage' : 'in the same race'}.`,
    `<b>PK Duels, ${rd('K')}.</b> The lowest sum of finishing places in Stage 3 picks an opponent first. Who finishes ahead ${k('K') > 1 ? 'more often ' : ''}is in the Grand Finale. If both retire, the later one wins. If both are out in the same accident or break down in the first quarter, nobody wins.${S.T % 2 ? ' The best loser gets the last seat.' : ''}`,
    `<b>Level?</b> A sprint over ${wpNum(GB_SL)} laps, side by side after the Grand Prix.`,
    `<b>Grand Finale, ${rd('F')}.</b> ${wpNum(S.F).replace(/^./, c => c.toUpperCase())} drivers in equal cars. ${S.F > 2 ? `First a briefcase with a hidden condition and one flying lap: ${S.F >= 6 ? 'the slowest two are' : 'the slowest is'} out. Then everyone challenges one of the four Data Kings, the best of the season in qualifying, racecraft, consistency and chaos, over ${wpNum(GB_DL)} laps. ` : ''}The best two race for the title in up to three sprints, and the Data Kings they name set the conditions.`,
    `<b>Missed races.</b> From Stage 3 on every driver has one free miss. Who misses two races in a row, or the rest of a stage, loses his place to the best driver on the bench.`, 'The constructors score their normal points. The 107% rule is off, the grid limit stays.'];
  return `<ul class="lm-rules tb-rules">${li.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function gbHQ() { const L = gbInit(); if (!L) return '<p>The Golden Brain Championship is not running this season.</p>'; const st = gbP().st; return `${gbSteps()}${gbCrownBox()}${gbOutBox()}${gbStage(st)}${st === 'B' && L.rep && L.rep.ord.length ? gbRepBox() : ''}${gbBenchBox()}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(L, 16)}` : ''}<h3 class="grp-h">Rules</h3>${gbRulesHtml()}`; }
// where a driver stands, in a few words
function gbWhere(id) {
  const L = G.gold, st = gbP().st; if (L.fin && L.fin.includes(id)) return L.fin[0] === id ? 'Champion' : 'Second'; if (L.st[id] === 'gone') return 'Left'; if (!L.st[id]) return 'Guest'; if (L.st[id] === 'out') return L.fin ? `Out, ${GB_ST[L.outAt[id].st]}` : `Out, bench ${fiaOrd(gbBench().indexOf(id) + 1)}`;
  if (L.f) return 'Grand Finale'; if (L.pkEnd) return 'Grand Finale'; if (L.pairs) { const P = L.pairs.find(q => q.a === id || q.b === id); if (L.bye === id) return 'Grand Finale'; return P ? P.win === id ? 'Grand Finale' : `Against ${sfSur(P.a === id ? P.b : P.a)}, ${gbWon(P.legs, id)}:${gbWon(P.legs, P.a === id ? P.b : P.a)}` : 'PK Duels'; }
  if (L.pods) { const i = L.pods.findIndex(P => P.ids.includes(id)), P = L.pods[i]; return !P ? 'Buzzer Pods, still free' : P.one && P.one.id === id ? 'First seat' : P.two && P.two.id === id ? 'Second seat' : `Pod ${i + 1}`; }
  if (L.pass[id]) return st === 'R' ? `Golden Pass, ${fiaOrd(gbByAvg(gbIn().filter(x => L.pass[x])).indexOf(id) + 1)} for the pods` : 'Golden Pass'; if (L.rep) { const e = L.rep.env[id]; if (e && e.T && !e.res) return `Envelope #${gbTwo(e.no)}, round ${e.r}`; const i = (L.rep.pods || []).findIndex(P => P.ids.includes(id)); return i >= 0 ? `Repechage, pod ${i + 1}` : L.rep.ch[id] === 'p' ? 'Repechage, buzzer pod' : 'Repechage'; }
  return st === 'G' ? 'No pass yet' : 'Repechage';
}
function gbHeadline() {
  const L = G.gold, st = gbP().st, I = gbIn(); if (L.done < G.results.length) return null; if (L.fin) return { ic: '🔔', title: `${sfNm(L.fin[0])} is the Golden Brain champion!`, text: `He beat ${sfNm(L.fin[1])} in the title fight.`, hot: true }; const n = Object.keys(L.pass).length;
  const tx = { G: n ? `${n} of ${L.P} Golden Passes are given.` : 'The first Golden Passes are given in the next race.', R: L.rep ? `${wpNum(Math.max(0, L.rep.seats - (L.rep.back || []).length)).replace(/^./, c => c.toUpperCase())} ${gbA1(L.rep.seats - (L.rep.back || []).length)} left in Stage 3.` : '', B: L.pods ? `${L.pods.length} pods, and one driver of each goes out.` : '', K: L.pairs ? L.pairs.slice(0, 3).map(P => `${sfSur(P.a)} against ${sfSur(P.b)}`).join(', ') + '.' : '', F: `${sfList((L.f && L.f.left.length ? L.f.left : I).map(sfSur))} are still in.` }; return { ic: '🔔', title: `Golden Brain: ${GB_ST[st]}`, text: tx[st] || '', hot: true };
}

// ---------- the weekend page and the live board ----------
function gbNowText() {
  const L = G.gold, p = gbP(), of = p.n > 1 ? `, race ${p.i + 1} of ${p.n}` : '', my = gbIn().filter(id => sfMine(id) && sfEntered(id)), q = L.qn && gbKnown() ? ` Buzzer question: ${GB_BZ[L.qn.k].n}. ${GB_BZ[L.qn.k].t}` : L.qn ? ' The buzzer question is announced after qualifying.' : '', foe = id => { const P = (L.pairs || []).find(x => x.a === id || x.b === id); return P ? P.a === id ? P.b : P.a : null; };
  const n = p.st === 'G' ? p.k - Object.keys(L.pass).length : 0, e = id => L.rep && L.rep.env[id] && L.rep.env[id].r === L.done + 1 && !L.rep.env[id].res ? L.rep.env[id] : null;
  return `${GB_ST[p.st]}${of}. ${p.st === 'G' ? `${wpNum(Math.max(0, n)).replace(/^./, c => c.toUpperCase())} Golden Pass${n === 1 ? '' : 'es'} today.` : p.st === 'R' ? my.filter(e).map(id => `${esc(sfNm(id))} has envelope #${gbTwo(e(id).no)}: ${GB_EV[e(id).k].n}. ${gbAim(e(id).T)}.`).concat(my.filter(id => !e(id)).map(id => `${esc(sfNm(id))}: ${esc(gbWhere(id))}.`)).join(' ') + q : p.st === 'B' ? (my.map(id => `${esc(sfNm(id))}: ${esc(gbWhere(id))}.`).join(' ') + q) : p.st === 'K' ? my.filter(foe).map(id => `${esc(sfNm(id))} races ${esc(sfNm(foe(id)))}.`).join(' ') : p.i === 0 ? 'Who finishes best of the finalists picks his briefcase first.' : `${esc(sfList((L.f ? L.f.left : gbIn()).map(sfNm)))} race for the title after the Grand Prix.`}`;
}
WKF.gb = {
  on: () => !!(WK && WK.gb && gbL()), name: 'Golden Brain Championship', tab: 'Golden Brain', html: () => { const L = G.gold, H = L.hist[L.hist.length - 1], now = WK.stage === 'results' && H && H.round === WK.round + 1; return gbSteps() + (!now && L.qn ? `<div class="tb-crown gb-q">${gbKnown() ? `Buzzer question: ${GB_BZ[L.qn.k].n}. ${GB_BZ[L.qn.k].t}` : 'The buzzer question is announced after qualifying'}</div>` : '') + gbStage(now ? H.st : gbP().st) + gbBenchBox(); },
  next() { if (!['fp', 'grid'].includes(WK.stage) || WK.stage === 'fp' && WK.session > 1) return null; const f = WKF.gb.next; let x; WKF.gb.next = null; try { x = wpNow(); } finally { WKF.gb.next = f; } if (!x || !x.text) return x; x.text = x.text.slice(0, 1).concat(gbNowText()); return x; }
};
function gbBoard(R) {
  gbBanner(); const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = gbL(); if (!el || !L) return; const run = R.order(), at = new Map(run.map((c, i) => [c.d.id, [c, i]])), p = gbP(), st = p.st, X = R.gb || { hit: {}, d: {} }, hd = (t, x = '') => `<tr class="sf-h"><td colspan="4"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</td></tr>`;
  const row = (id, i, a, b) => { const x = at.get(id); return x ? `${s5Tr(x[0])}${s5Drv(x[0], i)}<td>${x[0].out ? 'Out' : 'P' + (x[1] + 1)}</td><td>${a}</td><td><b>${b}</b></td></tr>` : `<tr class="out"><td class="d"><div><b>${i + 1}</b><i style="background:${sfTeam(id).color}"></i><span>${esc(sfCd(id))}</span></div></td><td>Away</td><td>${a}</td><td><b>${b}</b></td></tr>`; };
  const ord = ids => ids.slice().sort((a, b) => (at.has(b) - at.has(a)) || (at.has(a) ? (!!at.get(a)[0].out - !!at.get(b)[0].out) || at.get(a)[1] - at.get(b)[1] : 0)), mineUp = (A, B) => (B.some(sfMine) ? 1 : 0) - (A.some(sfMine) ? 1 : 0), prog = id => { const c = at.get(id), d = X.d && X.d[id]; if (!c || c[0].out) return ''; if (X.k === 'pass') return `${d ? Math.min(2, d.p) : 0} of 2`; if (X.k === 'gain') { const v = c[0].grid - c[1] - 1; return v > 0 ? '+' + v : v < 0 ? '−' + -v : '0'; } if (X.k === 'fast') return c[0].best ? fmtTime(c[0].best) : ''; return d && d.l.length > 1 ? (Math.max(...d.l) - Math.min(...d.l)).toFixed(2) + ' s' : ''; }; let h = '', H = ['Driver', 'Race', '', 'If it ends now'];
  const Q = sfQuali({ round: WK.round + 1, rows: [] }), RR = id => { const x = at.get(id); return { none: !x, out: x ? x[0].out : null, i: x ? x[1] : 1e3 }; }, B = new Map(run.filter(c => c.best).map(c => [c.d.id, c.best]));
  const grps = (z, by, mk, nm = 'Group') => L.grp.g.map((g, i) => [g, i]).sort((a, b) => mineUp(a[0], b[0])).map(([g, i]) => hd(`${nm} ${i + 1}`) + g.slice().sort(by).map((id, j) => row(id, j, `${z[id].q} + ${z[id].f} + ${z[id].dnf ? '−3' : z[id].r}`, z[id].t + mk(id))).join('')).join('');
  if (st === 'G' && L.grp) {
    H = ['Driver', 'Race', 'Q + lap + race', 'Points']; const z = {}; L.grp.g.forEach(g => Object.assign(z, gbQuiz(g, RR, Q, B))); const by = (a, b) => z[b].t - z[a].t || RR(a).i - RR(b).i, C = L.grp.g.flatMap(g => g.filter(id => !L.pass[id] && !z[id].none).sort(by).slice(0, 2).map((id, i) => [i, id])).sort((a, b) => a[0] - b[0] || by(a[1], b[1])), k = Math.max(0, p.k - Object.keys(L.pass).length), go = C.slice(0, k).map(x => x[1]);
    h += grps(z, by, id => go.includes(id) ? ' pass' : L.pass[id] ? ' ✓' : '');
  } else if (st === 'R' && L.rep) {
    const E = Object.entries(L.rep.env).filter(([id, e]) => e.r === L.done + 1 && !e.res && L.st[id] === 'in'); if (E.length) { h += hd('Envelopes', 'target'); E.forEach(([id, e], j) => { const c = at.get(id), v = e.T.m === 'q' ? Q.has(id) ? Q.get(id).pos : 99 : c && !c[0].out ? e.T.m === 'f' ? 1 : c[1] + 1 : 99; h += row(id, j, gbAim(e.T).replace('Finish in the top ', 'Top ').replace('Qualify in the top ', 'Quali top ').replace(' the race', ''), v <= (e.T.m === 'f' ? 1 : e.T.x) ? 'back' : 'out'); }); }
    if (p.b && L.rep.pods) L.rep.pods.map((P, i) => [P.ids, i, P]).sort((a, b) => mineUp(a[0], b[0])).forEach(([ids, i, P]) => { const hit = (X.hit[i] || []).find(x => at.has(x[0]) && !at.get(x[0])[0].out), w = hit ? hit[0] : ord(ids).find(id => at.has(id) && !at.get(id)[0].out); h += hd(`Pod ${i + 1}`, hit ? `buzzer on lap ${hit[1]}` : X.k ? GB_BZ[X.k].n : '') + ord(ids).map((id, j) => row(id, j, prog(id), (P.pt[id] || 0) + (id === w ? 1 : 0))).join(''); });
    if (L.grp && L.grp.g[0] && L.grp.g[0].length) { const z = {}; L.grp.g.forEach(g => Object.assign(z, gbQuiz(g, RR, Q, B))); h += grps(z, (a, b) => z[b].t - z[a].t || RR(a).i - RR(b).i, () => '', 'With a pass, group'); }
  } else if (st === 'B' && L.pods) {
    L.pods.map((P, i) => [P.ids, i, P]).sort((a, b) => mineUp(a[0], b[0])).forEach(([ids, i, P]) => { const hit = P.one ? null : (X.hit[i] || [])[0], o = ord(ids), one = P.one ? P.one.id : hit ? hit[0] : o[0], v = o.filter(id => id !== one), M = new Map(run.map((c, j) => [c.d.id, { pos: c.out ? 900 - c.laps / 1e3 : j + 1 }])), w = v.length === 2 ? sfBeat(M, v[0], v[1]) >= 0 ? v[0] : v[1] : null; h += hd(`Pod ${i + 1}`, P.one ? 'duel for the second seat' : hit ? `buzzer on lap ${hit[1]}` : X.k ? GB_BZ[X.k].n : '') + [one, ...v].map((id, j) => row(id, j, P.one ? '' : prog(id), id === one ? '1st seat' : gbWon(P.legs, id) + (id === w ? 1 : 0))).join(''); });
  } else if (st === 'K' && L.pairs) { L.pairs.slice().sort((a, b) => mineUp([a.a, a.b], [b.a, b.b])).forEach(P => { const o = ord([P.a, P.b]); h += hd(`${esc(sfSur(P.a))} v ${esc(sfSur(P.b))}`, p.n > 1 ? `race ${p.i + 1} of ${p.n}` : '') + o.map((id, j) => row(id, j, j ? '' : 'ahead', gbWon(P.legs, id) + (j ? 0 : 1))).join(''); }); } else { H = ['Driver', 'Race', '', p.i ? 'Final' : 'Briefcase']; h = hd('The finalists') + ord(L.f && L.f.left.length ? L.f.left : gbIn()).map((id, i) => row(id, i, '', p.i ? '' : `picks ${fiaOrd(i + 1)}`)).join(''); }
  const K = ord(gbBench().filter(id => at.has(id))); if (K.length) { const z = gbQuiz(K, RR, Q, B); h += hd('The bench', 'quiz points') + K.sort((a, b) => z[b].t - z[a].t).map((id, i) => row(id, i, '', z[id].t)).join(''); }
  setHtml(el, `<table class="s5t"><thead><tr>${H.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table>`);
}
// the board of a sprint side by side
function gbLive(R) {
  const X = R.sx; if (!X.line) { if (typeof wcAvgBox === 'function') wcAvgBox(); return; } const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'); if (!el) return; const o = R.order(), F = gbL() && G.gold.f, won = id => X.t === 'race' && F ? Object.values(F.win).filter(x => x === id).length : '', a = o[0];
  setHtml(el, `<table class="s5t"><thead><tr><th>Driver</th><th>Lap</th><th>Gap</th><th>${X.t === 'race' ? 'Won' : ''}</th></tr></thead><tbody>${o.map((c, i) => `${s5Tr(c)}${s5Drv(c, i)}<td>${Math.min(R.laps, c.laps + 1)}</td><td>${c.out ? 'Out' : !i ? 'Leads' : '+' + Math.max(0, (c.finished && a.finished ? c.finishT - a.finishT : (a.dist - c.dist) / R.L * (c.curLT || 90))).toFixed(2)}</td><td><b>${won(c.d.id)}</b></td></tr>`).join('')}</tbody></table>`);
}

// ---------- the FIA papers ----------
const nxB = (L, r) => L.plan[r] && L.plan[r].st === 'B' && L.plan[r].i === 0 && L.pods.every(P => P.ids.length > 1);   // the pods are ready after the last race before Stage 3
function gbDocs(add) {
  const L = gbL(), r = WK.round + 1, p = L.plan[r - 1], H = L.hist.find(h => h.round === r), nm = sfNm; if (!p) return;
  if (L.grp && L.grp.r === r && L.grp.g[0] && L.grp.g[0].length) add('gbgrp', `Groups of Round ${r}`, 'Decision', 0, 560, ['GROUP', 'DRIVER', 'GOLDEN PASS'], L.grp.g.flatMap((g, i) => g.map(id => [i + 1, nm(id), L.pass[id] && L.pass[id] < r ? 'Yes' : '-'])), ['Drawn from pots by strength and form. Team-mates are kept apart where possible.']);
  if (L.qn && L.qn.r === r && gbKnown()) add('gbq', 'Buzzer Question', 'Decision', null, -60, ['BUZZER', 'RESULT'], [[GB_BZ[L.qn.k].n, GB_BZ[L.qn.k].t]], ['The first driver of each pod who does it hits the buzzer.']);
  if (!H || L.open) return; const st = H.st;
  if (L.grp && L.grp.r === r && L.grp.res && L.grp.g[0] && L.grp.g[0].length) add('gbquiz', `Group Results after Round ${r}`, 'Championship Points', null, 185, ['GROUP', 'DRIVER', 'QUALIFYING', 'FASTEST LAP', 'RACE', 'TOTAL', 'PASS'], L.grp.g.flatMap((g, i) => g.slice().sort((a, b) => L.grp.res[b].t - L.grp.res[a].t).map(id => { const z = L.grp.res[id]; return [i + 1, nm(id), z.q, z.f, z.none ? 'Away' : z.dnf ? '-3' : z.r, z.t, L.grp.pass.includes(id) ? 'Golden Pass' : L.pass[id] ? 'Has one' : '-']; })), ['10, 7, 5, 3 and 1 points in each group. A retirement gives no points for the race and costs 3.']);
  if (st === 'G' && p.last && L.rep && L.rep.ord.length) add('gbrep', 'Entry of the Repechage', 'Decision', null, 215, ['DRIVER', 'CHOICE', 'CONDITION', 'TARGET', 'ROUND'], L.rep.ord.map(id => { const e = L.rep.env[id]; return e ? [nm(id), `Envelope #${gbTwo(e.no)}`, GB_EV[e.k].n, gbAim(e.T), e.r] : [nm(id), 'Buzzer pod', '-', '-', '-']; }), [`${L.rep.seats} drivers can still reach Stage 3.`]);
  H.ses.forEach((x, i) => add('gbses' + i, `${x.n} Classification`, 'Timing Sheet', null, 150 + i * 9, ['POS', 'DRIVER', x.t === 'level' || x.t === 'race' ? 'AVERAGE LAP' : 'AVERAGE', 'LAPS', 'GAP'], x.rows.map((q, j) => [j + 1, nm(q.id), q.avg != null ? fmtTime(q.avg) : '-', q.cnt, q.out ? 'Out' : q.gap || (j && q.avg != null && x.rows[0].avg != null ? '+' + (q.avg - x.rows[0].avg).toFixed(3) : '-')]), [x.t === 'level' || x.t === 'race' ? 'Side by side. The first over the line wins.' : 'An out lap, then timed laps in equal cars.']));
  if (H.env && H.env.length) add('gbenv', 'Results of the Envelopes', 'Decision', null, 190, ['ENVELOPE', 'DRIVER', 'CONDITION', 'TARGET', 'RESULT'], H.env.map(([id, no, res]) => [`#${gbTwo(no)}`, nm(id), GB_EV[L.rep.env[id].k].n, gbAim(L.rep.env[id].T), res === 'yes' ? 'Back' : 'Out']), ['Who reaches the target is back in the championship.']);
  if (st === 'R' && p.b && L.rep.pods) add('gbrpod', `Repechage Pods after Round ${r}`, 'Championship Points', null, 200, ['POD', 'DRIVER', 'POINTS', 'STATUS'], L.rep.pods.flatMap((P, i) => gbPodOrd(P).map(id => [i + 1, nm(id), P.pt[id] || 0, L.pass[id] ? 'Back' : L.st[id] === 'in' ? 'In' : 'Out'])), ['One point for the buzzer, or for the best finisher if nobody hits it.']);
  if (L.pods && nxB(L, r)) add('gbhead', 'The Buzzer Pods', 'Decision', null, 218, ['POD', 'HEAD', 'DRIVER', 'OTHER DRIVER'], L.pods.map((P, i) => [i + 1, ...P.ids.map(nm)]), ['The best quiz averages head the pods. Each head picked one opponent, the third driver was drawn.']);
  if (st === 'B' && p.last && L.sum) add('gbsum', 'Order of the PK Picks', 'Decision', null, 203, ['POS', 'DRIVER', 'SUM OF PLACES'], L.rank.map((id, i) => [i + 1, nm(id), L.sum[id] || '-']), ['All finishing places in Stage 3 are added up. The lowest sum picks first.']);
  if (st === 'B') add('gbpod', `Buzzer Pods after Round ${r}`, 'Championship Points', null, 200, ['POD', 'DRIVER', 'RACES WON', 'STATUS'], L.pods.flatMap((P, i) => P.ids.map(id => [i + 1, nm(id), P.one && P.one.id === id ? '-' : gbWon(P.legs, id), P.one && P.one.id === id ? P.one.lap ? `First seat, lap ${P.one.lap}` : 'First seat' : P.two ? P.two.id === id ? 'Second seat' : 'Out' : 'Duel'])), ['The buzzer decides the first seat, a duel the second.']);
  if (st === 'K') add('gbpk', `PK Duels after Round ${r}`, 'Championship Points', null, 200, ['DRIVER', 'RACES WON', 'OTHER DRIVER', 'WINNER'], L.pairs.map(P => [nm(P.a), `${gbWon(P.legs, P.a)}-${gbWon(P.legs, P.b)}`, nm(P.b), P.win ? nm(P.win) : '-']), ['Level duels are decided in a 3-lap sprint.']);
  if (L.f && L.f.king && st === 'F') add('gbking', 'The Data Kings', 'Decision', null, 205, ['CATEGORY', 'DRIVER', 'RESULT', 'CONDITIONS'], ['Q', 'R', 'C', 'W'].map(k => [gbDom(k)[0], nm(L.f.king[k].id), L.f.king[k].v, gbDom(k)[2]]), ['Finalists can’t be a Data King. The next best driver steps in.']);
  if (L.f && Object.keys(L.f.duel).length && st === 'F' && H.i === 0) add('gbduel', 'Challenges of the Data Kings', 'Championship Points', null, 212, ['POS', 'DRIVER', 'DATA KING', 'GAP', 'MISTAKES', 'POINTS'], Object.keys(L.f.duel).sort((a, b) => L.f.duel[b].s - L.f.duel[a].s).map((id, i) => [i + 1, nm(id), nm(L.f.king[L.f.kp[id]].id), L.f.duel[id].d == null ? '-' : L.f.duel[id].d.toFixed(3), L.f.duel[id].mis, L.f.duel[id].s]), ['The best two race for the title.']);
  if (gbBench().length && !L.fin) add('gbben', `The Bench after Round ${r}`, 'Championship Points', null, 216, ['POS', 'DRIVER', 'RACES', 'AVERAGE'], gbBench().map((id, i) => [i + 1, nm(id), L.q[id].n, gbAvg(id).toFixed(1)]), ['The best driver of the last stage steps in when somebody misses two races in a row.']);
  if (L.fin) add('gbfin', 'Final Classification', 'Championship Points', null, 225, ['POS', 'DRIVER', 'STATUS'], gbOrder().map((id, i) => [i + 1, nm(id), gbHow(id)]), [`${nm(L.fin[0])} is the World Champion of ${G.year}.`]);
}

SF.gb = {
  k: 'gb', name: 'Golden Brain Championship', short: 'Golden Brain', col: 'Stage', the: 'the Golden Brain Championship', on: gbOn, st: gbL, raw: G0 => G0.gold, init: gbInit, where: gbWhere, sub: L => `${L.pool.filter(id => L.st[id] === 'in').length} drivers left`, rowHow: () => '',
  how: (L, id, i) => i === 0 ? 'Won the title fight' : i === 1 ? 'Lost the title fight' : L.outAt[id] ? GB_ST[L.outAt[id].st] : '', open: gbOpenRound, pending: gbPending, auto: gbAuto, page: gbPageHtml, done: gbDone, go: () => gbL().open ? 'Back to Golden Brain' : 'To Golden Brain', headline: gbHeadline, order: gbOrder, weekend: gbWeekend, board: gbBoard, live: gbLive, docs: gbDocs, hq: gbHQ,
  noTO: () => { const L = G.gold, st = gbP().st, two = a => a.flatMap((x, i) => a.slice(i + 1).map(y => [x, y])); return st === 'G' && L.grp ? L.grp.g.flatMap(two) : st === 'R' ? (L.rep && L.rep.pods ? L.rep.pods.flatMap(P => two(P.ids)) : []).concat(L.grp ? L.grp.g.flatMap(two) : []) : st === 'B' && L.pods ? L.pods.flatMap(P => two(P.ids)) : st === 'K' && L.pairs ? L.pairs.map(P => [P.a, P.b]) : st === 'F' ? two(gbIn()) : []; }
};
sfPlanner({ k: 'gb', ic: 'bell', name: 'Golden Brain Championship', the: 'the Golden Brain Championship', text: 'A quiz show on the track: groups, envelopes, buzzers and a grand finale.', tab: 'golden', min: 6, init: gbInit, more: gbRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = gbL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i], s = { G: 'GROUP', R: 'REPE', B: 'BUZZ', K: 'PK', F: 'FINAL' }[p.st]; return { k: 'gb', ic: '🔔', s: p.st === 'F' && p.n === 1 ? s : `${s} ${p.i + 1}`, l: `Golden Brain, ${{ G: 'Groups', B: 'Pods' }[p.st] || GB_ST[p.st]}${p.n > 1 ? ` ${p.i + 1} of ${p.n}` : ''}` }; }; })(rdFmt);
