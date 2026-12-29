// ===================== Constructor's Challenge Season (a season format, switched on in the Season Planner) =====================
// Two constructors meet every weekend. The format decides the constructors' title; the drivers' championship stays a normal one by points.
// A tie has five Starters for 10 points and a bonus of 5: the first and the second car in qualifying, the first and the second car in the
// Grand Prix, the fastest race lap. A car that goes out in an accident costs 5 points. Twice in the League a team can double one Starter.
// The League is drawn before race 1. The top 4 (from 10 teams and 9 races on the top 8) reach the knockouts; from 9 races on the last team
// through and the first one out race for the place. A knockout tie: the weekend first, and half of the lead is the head start on the track.
// There every timed lap is a Starter (8 laps, 12 in the final, which is in equal cars). The others play on for the places.
const CH_ST = { L: 'League', QF: 'Quarterfinals', SF: 'Semifinals', F: 'Final' }, CH_RK = { L: 0, QF: 1, SF: 2, F: 3 }, CH_KEYS = { QF: ['QF1', 'QF2', 'QF3', 'QF4'], SF: ['SF1', 'SF2'], F: ['F', 'BR'] }, CH_FROM = { SF1: ['QF1', 'QF2'], SF2: ['QF3', 'QF4'], F: ['SF1', 'SF2'], BR: ['SF1', 'SF2'] };
const CH_SN = ['Quali, first car', 'Quali, second car', 'Race, first car', 'Race, second car', 'Fastest lap'], CH_BT = ['Team-mates within 0.35 seconds, 0.60 in the wet', 'Both cars in the top half of the grid', 'Both cars finish', 'No accident in the team', 'The other car’s best lap is within 1%'];
const CH_P = 10, CH_B = 5, CH_JK = 2, CH_LAPS = 8, CH_FL = 12, CH_NEAR = [0.35, 0.6];
const chOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.ch === G0.year), chL = () => chOn() && G.chal && G.chal.year === G.year ? G.chal : null;

// ---------- the teams and the plan of the season ----------
const chNm = t => (G.teams[t] || { name: t }).name, chMine = t => !!G.player && !G.spectator && t === G.player, chStr = t => { const D = Object.values(G.drivers).filter(d => d.team === t).map(d => d.pace || 75).sort((a, b) => b - a).slice(0, 2); return (D.length ? D.reduce((a, b) => a + b, 0) / D.length : 75) * 0.6 + ldCarAvg(G.teams[t] || {}) * 0.4; };
function chTeams() { const n = {}; sfLists().forEach(m => new Set(m.values()).forEach(t => { n[t] = (n[t] || 0) + 1; })); return Object.keys(n).filter(t => G.teams[t] && n[t] * 2 >= G.cal.length); }
function chShape(N, n) { const K = N <= 8 || n < 10 ? 2 : 3, g = N - K; return { plan: Array.from({ length: g }, (_, i) => ({ st: 'L', i, n: g, last: i === g - 1 })).concat(['QF', 'SF', 'F'].slice(3 - K).map(st => ({ st, i: 0, n: 1, last: true }))), top: 1 << K, rep: N >= 9 && n > 1 << K }; }
function chInit() {
  if (!chOn()) return null; if (chL()) return G.chal; const pool = chTeams().sort((a, b) => chStr(b) - chStr(a)), S = chShape(G.cal.length, pool.length), no = wcShuf(pool.slice());
  const L = G.chal = { v: 1, year: G.year, plan: S.plan, top: S.top, rep: S.rep, pool, str: Object.fromEntries(pool.map(t => [t, Math.round(chStr(t) * 10) / 10])), st: {}, outAt: {}, n: 0, T: {}, no, shown: 0, sched: chSched(no, S.plan.filter(p => p.st === 'L').length), jk: {}, now: null, ko: {}, seed: [], todo: [{ t: 'draw' }], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(t => { L.st[t] = 'in'; L.T[t] = { p: 0, w: 0, d: 0, l: 0, s: 0, jk: 0, f: [] }; }); return L;
}
// everyone meets everyone: the start numbers go round in a circle; a second and third time round the order of the rounds changes
function chSched(no, g) { const o = no.length % 2 ? no.concat(null) : no.slice(), m = o.length, R = Array.from({ length: m - 1 }, (_, k) => { const r = [o[0]].concat(Array.from({ length: m - 1 }, (_, j) => o[1 + (j + k) % (m - 1)])); return Array.from({ length: m / 2 }, (_, j) => [r[j], r[m - 1 - j]]); }); return Array.from({ length: g }, (_, i) => R[i % (m - 1)].map(p => Math.floor(i / (m - 1)) % 2 ? [p[1], p[0]] : p.slice()).sort((a, b) => (a.includes(null) ? 1 : 0) - (b.includes(null) ? 1 : 0))); }
const chP = () => { const L = G.chal; return L.plan[Math.min(L.done, L.plan.length - 1)]; }, chKeys = st => (CH_KEYS[st] || []).filter(k => G.chal.ko[k]);
const chSay = (s, big) => { const L = G.chal; s = s.replace(/\.\.(?= |$)/g, '.'); L.ev.push({ r: L.open ? L.open.round : L.done || L.shown >= L.no.length ? Math.min(G.cal.length, L.done + 1) : 0, s }); if (L.ev.length > 200) L.ev.shift(); if (big) news(G, '🎓 ' + s); };
const chTable = () => { const L = G.chal, T = L.T; return L.pool.slice().sort((a, b) => T[b].p - T[a].p || T[b].s - T[a].s || L.str[b] - L.str[a]); };
function chOut(t, st) { const L = G.chal; if (L.st[t] !== 'in') return; L.st[t] = 'out'; L.outAt[t] = { st, r: L.open ? L.open.round : L.done + 1, k: L.n++ }; if (L.open) L.open.out.push(t); }
// the order of the season
function chOrder() { const L = G.chal, fin = L.fin || [], tab = chTable(), rk = t => L.st[t] === 'in' ? 9 : CH_RK[L.outAt[t].st], f = L.ko.F && !fin.length ? [L.ko.F.a, L.ko.F.b] : []; return fin.concat(tab.filter(t => !fin.includes(t)).sort((a, b) => rk(b) - rk(a) || (rk(a) === 9 && L.seed.length ? (f.includes(b) ? 1 : 0) - (f.includes(a) ? 1 : 0) || L.seed.indexOf(a) - L.seed.indexOf(b) : tab.indexOf(a) - tab.indexOf(b)))); }
standingsTeams = (function (prev) { return function (G0, upto, ptsOf) { const T = prev.apply(this, arguments); if (upto != null || ptsOf || G0 !== G || !chL()) return T; const o = new Map(chOrder().map((t, i) => [t, i])); return T.slice().sort((a, b) => (o.has(a.id) ? o.get(a.id) : 99) - (o.has(b.id) ? o.get(b.id) : 99)); }; })(standingsTeams);

// ---------- a tie of the weekend ----------
// what counts: the qualifying and the race of a round (live: the race as it stands now)
function chCtx(s, R) {
  const W = WK && WK.round + 1 === s.round ? WK : null, cars = {}, add = (t, id) => { if (t && id) { cars[t] = cars[t] || []; if (!cars[t].includes(id)) cars[t].push(id); } }; if (W) W.entries.forEach(e => add(e.t.id, e.d.id)); s.rows.forEach(r => add(r.team, r.id));
  const QT = new Map(), Q = sfQuali(s); if (W && W.Q && W.Q.rounds) W.Q.rounds.forEach(q => q.res.forEach(x => { if (x.t && x.t < 1e5) QT.set(x.e.d.id, Math.min(x.t, QT.get(x.e.d.id) || 1e9)); })); const B = new Map(); s.rows.forEach(r => { if (r.best) B.set(r.id, Math.min(r.best, B.get(r.id) || 1e9)); });
  return { cars, Q, QT, B, R: R || asRes(s.rows), near: CH_NEAR[W && W.weather && W.weather.quali > 0.3 ? 1 : 0], half: Math.ceil(Math.min(Q.size, s.rows.length || Q.size) / 2) };
}
function chScore(a, b, X, jk = {}) {
  const qp = id => X.Q.has(id) ? X.Q.get(id).pos : 1e3, rp = id => { const q = X.R(id); return q.none ? 3e3 : q.out ? 1e3 + q.i : q.i; }, bl = id => X.B.get(id) || 1e9, by = (t, f) => (X.cars[t] || []).slice().sort((x, y) => f(x) - f(y)).slice(0, 2), acc = t => (X.cars[t] || []).filter(id => { const q = X.R(id); return q.out && !q.none && asAcc(q.out); }).length;
  const w = (f, k, lim) => { const v = [a, b].map(t => { const c = by(t, f); return c[k] ? f(c[k]) : 1e9; }); return v[0] === v[1] || Math.min(...v) >= lim ? null : v[0] < v[1] ? a : b; }, two = (t, f) => { const c = by(t, f); return c.length > 1 ? c : null; };
  const bon = [t => { const c = two(t, qp); return !!c && X.QT.has(c[0]) && X.QT.has(c[1]) && Math.abs(X.QT.get(c[0]) - X.QT.get(c[1])) <= X.near; }, t => { const c = two(t, qp); return !!c && c.every(id => qp(id) <= X.half); }, t => { const c = two(t, rp); return !!c && c.every(id => rp(id) < 1e3); }, t => !acc(t), t => { const c = two(t, bl); return !!c && bl(c[1]) <= bl(c[0]) * 1.01; }];
  const S = [w(qp, 0, 1e3), w(qp, 1, 1e3), w(rp, 0, 1e3), w(rp, 1, 1e3), w(bl, 0, 1e9)].map((t, i) => { if (!t) return [null, 0, 0, 0]; const m = jk[t] === i ? 2 : 1; return [t, CH_P * m, bon[i](t) ? CH_B * m : 0, m > 1 ? 1 : 0]; }), sum = t => S.reduce((s, x) => s + (x[0] === t ? x[1] + x[2] : 0), 0) - CH_B * acc(t); return { a, b, S, acc: [acc(a), acc(b)], sc: [sum(a), sum(b)] };
}

// ---------- the ties of a round and the Jokers ----------
// from the knockouts on, the teams that are out meet their neighbours in the table
function chPairs() {
  const L = G.chal, p = chP(), r = L.done + 1; if (p.st === 'L') return { r, P: L.sched[L.done].filter(x => !x.includes(null)), bye: (L.sched[L.done].find(x => x.includes(null)) || []).find(Boolean) || null, jk: {} };
  const busy = chKeys(p.st).flatMap(k => [L.ko[k].a, L.ko[k].b]), F = chTable().filter(t => !busy.includes(t)), P = [], last = L.hist.length ? L.hist[L.hist.length - 1].ties.map(t => [t.a, t.b]) : [], met = (a, b) => last.some(x => x.includes(a) && x.includes(b)); while (F.length > 1) { const a = F.shift(), i = Math.max(0, F.length > 1 ? F.findIndex(b => !met(a, b)) : 0); P.push([a, F.splice(i, 1)[0]]); } return { r, P, bye: F[0] || null, jk: {} };
}
const chCanJk = () => { const L = chL(); return !!(L && WK && WK.ch && sfBefore() && G.player && !G.spectator && L.T[G.player] && chP().st === 'L' && L.now && L.now.bye !== G.player && (L.T[G.player].jk < CH_JK || L.now.jk[G.player] != null)); };
A.chjk = el => { if (!chCanJk()) return; const N = G.chal.now, v = +el.dataset.v; if (N.jk[G.player] === v) delete N.jk[G.player]; else N.jk[G.player] = v; wcKeepScroll(() => { autosave(); render(); }); };

// ---------- after the race ----------
const chPending = () => { const L = chL(); return !!L && (L.open || (G.results || []).length > L.done); };
function chOpenRound() {
  const L = chL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } chDrawAll(); const s = sfRes(L.done + 1), p = L.plan[L.done]; if (!L.now || L.now.r !== L.done + 1) L.now = chPairs();
  const N = L.now, X = chCtx(s || { round: L.done + 1, rows: [] }), H = L.open = { round: L.done + 1, st: p.st, i: p.i, n: p.n, out: [], ses: [], pts: {}, ties: [], bye: null }; N.P.forEach(([a, b]) => H.ties.push(Object.assign(chScore(a, b, X, N.jk), { jk: [N.jk[a] != null ? N.jk[a] : null, N.jk[b] != null ? N.jk[b] : null] }))); Object.keys(N.jk).forEach(t => { L.T[t].jk++; });
  chKeys(p.st).forEach(k => { const K = L.ko[k], t = chScore(K.a, K.b, X); K.wk = t; const d = (t.sc[0] - t.sc[1]) / 2; K.hs = [Math.max(0, d), Math.max(0, -d)]; });
  const all = H.ties.flatMap(t => t.sc).concat(chKeys(p.st).flatMap(k => L.ko[k].wk.sc)), avg = all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length * 10) / 10 : 0, put = (t, me, he) => { const T = L.T[t], v = me > he ? 2 : me === he ? 1 : 0; T.p += v; T.s += me; T[v === 2 ? 'w' : v ? 'd' : 'l']++; T.f.push(v === 2 ? 'W' : v ? 'D' : 'L'); H.pts[t] = v; };
  H.ties.forEach(t => { put(t.a, ...t.sc); put(t.b, t.sc[1], t.sc[0]); }); if (N.bye) { const o = chScore(N.bye, '', X); H.bye = { id: N.bye, sc: o.sc[0], avg, S: o.S }; put(N.bye, o.sc[0], avg); }
  const big = H.ties.slice().sort((a, b) => Math.abs(b.sc[0] - b.sc[1]) - Math.abs(a.sc[0] - a.sc[1]))[0]; if (big && p.st === 'L') { const i = big.sc[0] >= big.sc[1] ? 0 : 1; chSay(`The clearest win of the round: ${chNm(i ? big.b : big.a)} beat ${chNm(i ? big.a : big.b)} ${big.sc[i]} to ${big.sc[1 - i]}.`); }
  if (p.st === 'L') { const t = chTable()[0]; chSay(`${chNm(t)} lead the League with ${L.T[t].p} points after ${H.round} of ${p.n} races.`, p.last); if (p.last) chCut(); } else chKeys(p.st).forEach(key => L.todo.push({ t: 'tie', key })); if (p.st === 'F') L.todo.sort((a, b) => (a.key === 'F' ? 1 : 0) - (b.key === 'F' ? 1 : 0)); chNext();
}
// the end of the League: who goes on, and the race for the last place
function chCut() { const L = G.chal, T = chTable(), k = L.top; if (L.rep && T[k]) { L.ko.REP = { a: T[k - 1], b: T[k], wk: null, hs: [0, 0] }; L.todo.push({ t: 'tie', key: 'REP' }); chSay(`${chNm(T[k - 1])} and ${chNm(T[k])} race for the last place in the knockouts.`, true); } else chSeed(T.slice(0, k)); }
function chSeed(q) {
  const L = G.chal; L.seed = q; chTable().filter(t => !q.includes(t)).forEach(t => chOut(t, 'L')); const P = q.length === 8 ? { QF1: [0, 7], QF2: [3, 4], QF3: [1, 6], QF4: [2, 5] } : { SF1: [0, 3], SF2: [1, 2] }; Object.entries(P).forEach(([k, [x, y]]) => { L.ko[k] = { a: q[x], b: q[y], wk: null, hs: [0, 0] }; }); chSay(`The knockouts: ${sfList(Object.keys(P).map(k => `${chNm(L.ko[k].a)} against ${chNm(L.ko[k].b)}`))}.`, true);
}
const chTieNm = k => k === 'F' ? 'Grand Final' : k === 'BR' ? 'Third place' : k === 'REP' ? 'Race for the last place' : (k[0] === 'Q' ? 'Quarterfinal ' : 'Semifinal ') + k[2];
function chTieEnd(key, w, how) {
  const L = G.chal, K = L.ko[key], l = w === K.a ? K.b : K.a, t = K.tot, sc = t ? ` ${Math.max(...t)} to ${Math.min(...t)}` : ''; K.w = w; K.l = l; if (how) K.how = how; const tx = how ? ` (${how})` : sc;
  if (key === 'REP') { chSay(`${chNm(w)} beat ${chNm(l)}${tx} and take the last place in the knockouts.`, true); const T = chTable().slice(0, L.top); T[L.top - 1] = w; return chSeed(T); }
  if (key === 'F') { L.fin = [w, l].concat(L.ko.BR && L.ko.BR.w ? [L.ko.BR.w, L.ko.BR.l] : []); L.names = chOrder().map(x => [x, chNm(x), (G.teams[x] || {}).color]); return chSay(`${chNm(w)} beat ${chNm(l)}${tx} in the Grand Final and are the constructors’ champions of ${G.year}.`, true); }
  chSay(key === 'BR' ? `${chNm(w)} beat ${chNm(l)}${tx} and take third place.` : `${chTieNm(key)}: ${chNm(w)} beat ${chNm(l)}${tx}.`, true);
}
const chFit = (t, n = 2) => { const E = WK ? WK.entries.filter(e => e.t.id === t && sfFit(e.d.id)).map(e => e.d.id) : []; return E.sort((a, b) => sfStr(b) - sfStr(a)).slice(0, n); };
function chNext() {
  const L = G.chal; let g = 0;
  while (g++ < 40) {
    const T = L.todo[0]; if (!T || T.t === 'draw') break; const K = L.ko[T.key], f = [chFit(K.a), chFit(K.b)]; if (f[0].length && f[1].length) return; L.todo.shift(); chTieEnd(T.key, f[0].length || !f[1].length && (K.hs[0] - K.hs[1] || L.str[K.a] - L.str[K.b]) >= 0 ? K.a : K.b, 'the other team had no car');
  }
  if (L.todo.length || !L.open) return; const H = L.open, nx = L.plan[H.round];
  if (H.st !== 'L' && nx) { chKeys(H.st).forEach(k => { if (H.st !== 'SF') chOut(L.ko[k].l, H.st); }); CH_KEYS[nx.st].forEach(k => { const o = CH_FROM[k].map(q => L.ko[q][k === 'BR' ? 'l' : 'w']).sort((a, b) => L.seed.indexOf(a) - L.seed.indexOf(b)); L.ko[k] = { a: o[0], b: o[1], wk: null, hs: [0, 0] }; }); chSay(nx.st === 'F' ? `${chNm(L.ko.F.a)} and ${chNm(L.ko.F.b)} race for the constructors’ title, ${chNm(L.ko.BR.a)} and ${chNm(L.ko.BR.b)} for third place.` : `The semifinals: ${chNm(L.ko.SF1.a)} against ${chNm(L.ko.SF1.b)}, and ${chNm(L.ko.SF2.a)} against ${chNm(L.ko.SF2.b)}.`, true); }
  H.P = Object.fromEntries(L.pool.map(t => [t, L.T[t].p])); H.ord = chOrder(); if (H.st !== 'L') H.kt = chKeys(H.st); L.hist.push(H); L.open = null; L.now = null; L.done = H.round;
}

// ---------- the draw: every team gets a start number ----------
function chDraw1() { const L = chL(), T = L && L.todo[0]; if (!T || T.t !== 'draw') return; if (++L.shown >= L.no.length) chDrawEnd(); }
function chDrawAll() { const L = chL(), T = L && L.todo[0]; if (!T || T.t !== 'draw') return; L.shown = L.no.length; chDrawEnd(); }
function chDrawEnd() { const L = G.chal, P = L.sched[0].filter(x => !x.includes(null)), b = P.slice().sort((x, y) => L.str[y[0]] + L.str[y[1]] - Math.abs(L.str[y[0]] - L.str[y[1]]) * 2 - L.str[x[0]] - L.str[x[1]] + Math.abs(L.str[x[0]] - L.str[x[1]]) * 2)[0]; L.todo.shift(); chSay(`The League is drawn. The best tie of round 1 on paper: ${chNm(b[0])} against ${chNm(b[1])}.`, true); if (L.open) chNext(); }

// ---------- the sessions on the track: every timed lap is a Starter ----------
function chSession(T) { const L = G.chal, K = L.ko[T.key], F = T.key === 'F', sd = T.t === 'sd', n = sd ? 1 : F ? CH_FL : CH_LAPS, ids = chFit(K.a).concat(chFit(K.b)); return { k: 'ch', t: sd ? 'sd' + (T.n || 1) : 'tie', key: T.key, ids, laps: n, two: false, eq: F, joker: null, title: chTieNm(T.key) + (sd ? ', the last Starter' : ''), say: `Constructor’s Challenge · ${chTieNm(T.key)} · ${chNm(K.a)} against ${chNm(K.b)} · ${sd ? 'It is level. One more flying lap: the fastest car wins the tie.' : `an out lap and ${n} timed laps${F ? ' in equal cars' : ''}. The fastest car of every lap wins ${CH_P} points, plus ${CH_B} if its team-mate is close.${K.hs[0] || K.hs[1] ? ` Head start: ${chNm(K.hs[0] ? K.a : K.b)}, ${Math.max(...K.hs)} points.` : ''}`}` }; }
// the Starters of a session: [team, driver, bonus] for every lap. rows: { id, tl: the timed laps, tf: d deleted, n and s not counted }
function chLaps(rows, K, n, wet) {
  const tm = id => { const e = sfEntry(id); return e && [K.a, K.b].includes(e.t.id) ? e.t.id : (sfTeam(id) || {}).id; }; return Array.from({ length: n }, (_, i) => { const C = rows.filter(r => r.tl[i] != null && !(r.tf && r.tf[i])).map(r => [tm(r.id), r.id, r.tl[i]]).sort((a, b) => a[2] - b[2]); if (!C.length) return null; const m = C.find(c => c !== C[0] && c[0] === C[0][0]); return [C[0][0], C[0][1], m && m[2] - C[0][2] <= CH_NEAR[wet ? 1 : 0] ? 1 : 0]; });
}
const chTrack = (K, S) => [K.a, K.b].map(t => S.reduce((s, x) => s + (x && x[0] === t ? CH_P + (x[2] ? CH_B : 0) : 0), 0));
function chDone(X, rows, R) {
  const L = chL(), T = L && L.todo[0]; if (!T || T.key !== X.key || !L.open) return; const K = L.ko[X.key], S = chLaps(rows, K, X.laps, R ? R.wet > 0.3 : 0), sd = T.t === 'sd'; L.todo.shift(); L.open.ses.push({ n: X.title, rows, key: X.key });
  if (sd) { const w = S[0] ? S[0][0] : sfTeam(rows[0].id).id; K.sd = S[0] ? S[0][1] : rows[0].id; chTieEnd(X.key, w === K.b ? K.b : K.a); return chNext(); }
  K.S = S; K.tr = chTrack(K, S); K.tot = K.tr.map((v, i) => v + K.hs[i]); if (K.tot[0] === K.tot[1]) L.todo.unshift({ t: 'sd', key: X.key }); else chTieEnd(X.key, K.tot[0] > K.tot[1] ? K.a : K.b); chNext();
}
function chDry(T) { const X = chSession(T), ln = X.laps, rows = X.ids.map(id => { const b = 90 - (X.eq ? (G.drivers[id].pace || 75) * 0.6 : sfStr(id)) * 0.1; return { id, avg: null, best: null, cnt: ln, n: ln, out: null, jk: 0, tl: Array.from({ length: ln }, () => b + (Math.random() + Math.random() + Math.random() - 1.5) * 0.7), tf: [] }; }); chDone(X, rows.sort((a, b) => a.tl.reduce((s, t) => s + t, 0) - b.tl.reduce((s, t) => s + t, 0)), null); }
function chRunTask(sim) { const L = chL(), T = L && L.todo[0]; if (!T || !['tie', 'sd'].includes(T.t)) return; if (!sfRun(chSession(T), sim)) { WK.sx = null; chDry(T); } }
function chAuto(real) { const L = chL(); if (!L) return; let k = 0; while (chPending() && k++ < 400) { if (!L.open) { chOpenRound(); continue; } const T = L.todo[0]; if (!T) { chNext(); continue; } if (T.t === 'draw') chDrawAll(); else if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) chRunTask(true); else chDry(T); } }

// ---------- the weekend ----------
function chWeekend() {
  const L = chInit(); chDrawAll(); WK.ch = { r: G.round }; WK.done107 = WK.done107s = true; if (L.now && L.now.r === L.done + 1) return; L.now = chPairs(); const p = chP(); if (p.st !== 'L') return;
  // the other teams play their Jokers themselves: more often against a team of about their strength, on a Starter they can win
  L.now.P.forEach(([a, b]) => [[a, b], [b, a]].forEach(([t, o]) => { const u = CH_JK - L.T[t].jk, left = p.n - p.i; if (u <= 0 || chMine(t)) return; const near = Math.abs(L.str[t] - L.str[o]) < 4 ? 1.5 : 0.8; if (Math.random() < u / left * near || left <= u) L.now.jk[t] = wcShuf(L.str[t] >= L.str[o] ? [0, 1, 2, 4] : [0, 2, 3, 4])[0]; }));
}

// ---------- on the screen ----------
const chCol = t => (G.teams[t] || {}).color || '#28303D', chTile = (t, x = '', cls = '', a = '') => { const c = chCol(t), k = a ? 'button' : 'div'; return `<${k} class="ws-t ${chMine(t) ? 'me' : ''} ${cls}" style="--tc:${c};--ti:${dkInk(c)}" ${a} title="${esc(chNm(t))}"><b>${esc(chNm(t))}</b><span>${x}</span></${k}>`; };
const chSteps = () => sfSteps(G.chal, st => CH_ST[st]), chN = v => String(Math.round(v * 10) / 10), CHV = { sel: null };
const chCrownBox = () => { const L = G.chal; return L.fin ? `<div class="tb-crown">${esc(chNm(L.fin[0]))}, constructors’ champions of ${G.year}</div>` : ''; };
function chTabBox() {
  const L = G.chal, T = L.T, lg = !L.seed.length; return pgBox('The League', pgTable([['#', 8, 'n'], ['Constructor', 34], ['Last ties', 20, 'ra hm'], ['W-D-L', 14, 'ra'], ['Score', 12, 'ra'], ['Pts', 12, 'ra']], chTable().map((t, i) => ({ col: chCol(t), tprof: t, me: chMine(t), cls: `${lg && i === L.top ? 'cut' : ''}`, c: [i + 1, `<b>${esc(chNm(t))}</b>`, T[t].f.slice(-5).join(' '), `${T[t].w}-${T[t].d}-${T[t].l}`, chN(T[t].s), `<b>${T[t].p}</b>`] }))) + pgTx(lg ? `A win is worth 2 points, a draw 1. Level teams are ranked by the score of all their ties.${L.rep ? ` ${fiaOrd(L.top)} and ${fiaOrd(L.top + 1)} race for the last place after the League.` : ''}` : 'The knockouts decide the first places, the League all others.'), lg ? `The top ${wpNum(L.top)} reach the knockouts` : '', 'ws-pl');
}
// the five Starters of a tie, and where the points went
function chCard(t, names) {
  const nm = x => chNm(x), row = t.S.map((s, i) => ({ col: s[0] ? chCol(s[0]) : '#28303D', c: [i + 1, `<span title="Bonus: ${CH_BT[i].toLowerCase()}">${CH_SN[i]}</span>`, s[0] ? `<b>${esc(nm(s[0]))}</b>` : 'Nobody', s[0] ? `${s[1]}${s[2] ? ' + ' + s[2] : ''}${s[3] ? ', Joker' : ''}` : ''] })); return pgTable([['#', 7, 'n'], ['Starter', 41], ['Winner', 26], ['Points', 26, 'ra']], row) + [t.a, t.b].filter(Boolean).map((x, i) => t.acc[i] ? pgTx(`${esc(nm(x))} lose ${t.acc[i] * CH_B} points: ${t.acc[i] > 1 ? 'two cars' : 'a car'} out in an accident.`) : '').join('');
}
// the ties of a round that has been run, or of the one to come
function chTies(H) {
  const L = G.chal, N = L.now, T0 = chTable(), key = t => (t.some(chMine) ? 0 : 100) + Math.min(...t.map(x => T0.indexOf(x))), pos = t => `<small>${fiaOrd(T0.indexOf(t) + 1)}, ${L.T[t].p} pts</small>`, P = H ? H.ties.map(t => ({ k: [t.a, t.b], t })) : N ? N.P.map(k => ({ k })) : []; if (!P.length && !(H ? H.bye : N && N.bye)) return '';
  const bye = H ? H.bye && H.bye.id : N.bye; return pgBox(L.seed.length && !(H && H.st === 'L') ? 'Ties for the places' : 'The ties', `<div class="hs-ds">${P.sort((x, y) => key(x.k) - key(y.k)).map(({ k: [a, b], t }) => { const j = i => t && t.jk && t.jk[i] != null ? '<small>Joker</small>' : ''; return `<div class="hs-du">${chTile(a, t ? j(0) + `<em>${t.sc[0]}</em>` : pos(a), t && t.sc[0] < t.sc[1] ? 'l' : '', t ? `data-a="chsel" data-v="${H.round}:${a}"` : '')}<em>v</em>${chTile(b, t ? j(1) + `<em>${t.sc[1]}</em>` : pos(b), t && t.sc[1] < t.sc[0] ? 'l' : '', t ? `data-a="chsel" data-v="${H.round}:${a}"` : '')}</div>`; }).join('')}${bye ? `<div class="hs-du">${chTile(bye, H ? `<em>${H.bye.sc}</em>` : pos(bye))}<em>v</em><div class="ws-t e">The average${H ? `: ${chN(H.bye.avg)}` : ''}</div></div>` : ''}</div>`, H ? `Round ${H.round}, tap a tie to see its Starters` : `Round ${N.r}`, 'ws-pl');
}
A.chsel = el => { CHV.sel = el.dataset.v; if (document.querySelector('.sf-main')) sfDraw(); else wcKeepScroll(render); };
const chSel = H => { const L = G.chal, id = CHV.sel && +CHV.sel.split(':')[0] === H.round ? CHV.sel.split(':')[1] : null; return H.ties.find(t => id ? t.a === id : chMine(t.a) || chMine(t.b)) || (H.st === 'L' ? H.ties.slice().sort((a, b) => chTable().indexOf(a.a) - chTable().indexOf(b.a))[0] : null); };
function chBracket() {
  const L = G.chal, sts = L.top === 8 ? ['QF', 'SF', 'F'] : ['SF', 'F'], box = k => { const T = L.ko[k], F = CH_FROM[k], o = F && k !== 'QF1' && !(L.top === 4 && k[0] === 'S') ? F.map(q => `${k === 'BR' ? 'Loser' : 'Winner'} of ${chTieNm(q).toLowerCase()}`) : ['Open', 'Open'], x = i => `${T.wk && !T.tr ? `<small>${T.wk.sc[i]}</small>` : ''}${T.tr ? `<small>${chN(T.hs[i])} + ${T.tr[i]}</small><em>${chN(T.tot[i])}</em>` : ''}`; return `<div class="ws-tie ${k === 'F' ? 'f' : ''}"><h5>${chTieNm(k)}${T && (T.how || T.sd) ? `<small>${T.sd ? 'one more Starter' : esc(T.how)}</small>` : ''}</h5>${T ? [T.a, T.b].map((t, i) => chTile(t, x(i), T.w ? T.w === t ? 'w' : 'l' : '')).join('') : o.map(q => `<div class="ws-t e">${q}</div>`).join('')}</div>`; };
  return `${L.ko.REP ? `<div class="ch-rep">${box('REP')}</div>` : ''}${L.seed.length ? `<div class="ws-br n${sts.length}">${sts.map(st => `<div><h4>${CH_ST[st]}</h4><div>${CH_KEYS[st].map(box).join('')}</div></div>`).join('')}</div>` : ''}`;
}
const chDrawHtml = () => { const L = G.chal, sh = new Map(L.no.slice(0, L.shown).map((t, i) => [t, i + 1])), l = L.no[L.shown - 1]; return `<p>${l ? `<b>${esc(chNm(l))}</b> draw number ${L.shown}.` : 'Every team draws a start number. The numbers decide who meets whom in every round of the League.'}</p><div class="ws-opts">${L.pool.map(t => chTile(t, sh.has(t) ? `<em>${sh.get(t)}</em>` : '', sh.has(t) ? '' : 'l')).join('')}</div>`; };
// the schedule of the League: your team, or every round
function chSchedBox() {
  const L = G.chal; if (L.shown < L.no.length) return ''; const me = G.player && !G.spectator && L.T[G.player] ? G.player : null, tr = i => esc(roundTrack(G, i).short); if (me) return pgBox(`The League of ${esc(chNm(me))}`, pgTable([['#', 8, 'n'], ['Race', 34], ['Opponent', 38], ['', 20, 'ra']], L.sched.map((P, i) => { const p = P.find(x => x.includes(me)), o = p.find(x => x && x !== me) || null, H = L.hist.find(h => h.round === i + 1), t = H && H.ties.find(x => x.a === me || x.b === me), sc = t ? t.a === me ? t.sc : [t.sc[1], t.sc[0]] : H && H.bye && H.bye.id === me ? [H.bye.sc, chN(H.bye.avg)] : null; return { col: o ? chCol(o) : '#28303D', tprof: o || '', c: [i + 1, tr(i), o ? `<b>${esc(chNm(o))}</b>` : 'The average of the round', sc ? `<b>${sc[0]} to ${sc[1]}</b>` : ''] }; })), '', 'ws-pl');
  return pgBox('The League, round by round', `<div class="ch-sch">${L.sched.map((P, i) => `<div><small>${i + 1}. ${tr(i)}</small><span>${P.map(p => p.includes(null) ? `${esc(chNm(p.find(Boolean)))} v the average` : `${esc(chNm(p[0]))} v ${esc(chNm(p[1]))}`).join(', ')}</span></div>`).join('')}</div>`, '', 'ws-pl');
}
const chLapHtml = K => `<div class="ch-lp">${K.S.map((x, i) => `<div style="--tc:${x ? chCol(x[0]) : '#28303D'};--ti:${dkInk(x ? chCol(x[0]) : '#28303D')}"><small>${i + 1}</small><b>${x ? esc(sfCd(x[1])) : '-'}</b><small>${x ? CH_P + (x[2] ? CH_B : 0) : 0}</small></div>`).join('')}</div>`;
function chTaskHtml(T) {
  const L = G.chal; if (T.t === 'draw') return `<h3>The draw of the League</h3>${chDrawHtml()}`; const K = L.ko[T.key], F = T.key === 'F', X = chSession(T), D = [chFit(K.a), chFit(K.b)], lead = K.hs[0] ? 0 : K.hs[1] ? 1 : -1;
  if (T.t === 'sd') return `<h3>${chTieNm(T.key)}: one more Starter</h3><p>It is ${chN(K.tot[0])} to ${chN(K.tot[1])}. One more flying lap for all cars, and the fastest wins the tie for its team.</p><div class="hr-vs">${chTile(K.a)}<em>v</em>${chTile(K.b)}</div>${chLapHtml(K)}`;
  return `<h3>${chTieNm(T.key)}</h3><p>${K.wk ? `The weekend ended ${K.wk.sc[0]} to ${K.wk.sc[1]}. ${lead < 0 ? 'Nobody has a head start.' : `Half of the lead is the head start: ${chN(K.hs[lead])} points for ${esc(chNm(lead ? K.b : K.a))}.`} ` : 'Both teams start on 0. '}An out lap, then ${wpNum(X.laps)} timed laps with all cars together${F ? ', in equal cars' : ''}. Every lap is a Starter: the fastest car wins ${CH_P} points, plus ${CH_B} if its team-mate is within ${CH_NEAR[0].toFixed(2)} seconds.</p><div class="hr-vs">${chTile(K.a, `<em>${K.hs[0] ? chN(K.hs[0]) : 0}</em>`)}<em>v</em>${chTile(K.b, `<em>${K.hs[1] ? chN(K.hs[1]) : 0}</em>`)}</div>${D.map((d, i) => pgKv(esc(chNm(i ? K.b : K.a)), esc(sfList(d.map(sfSur))))).join('')}${K.wk ? `<h3>The weekend</h3>${chCard(K.wk)}` : ''}`;
}
function chToday(H) {
  const L = G.chal, nx = L.plan[H.round], me = G.player && !G.spectator && L.T[G.player] ? G.player : null, ks = H.st === 'L' ? (L.ko.REP && L.ko.REP.w && H.i === H.n - 1 ? ['REP'] : []) : chKeys(H.st).filter(k => L.ko[k].w), t = chSel(H), kt = ks.filter(k => L.ko[k].S);
  return `<h3>${H.st === 'L' ? `League, race ${H.i + 1} of ${H.n}` : CH_ST[H.st]}</h3>${ks.map(k => chTile(L.ko[k].w, `<small>${k === 'F' ? 'champions' : k === 'BR' ? 'third' : k === 'REP' ? 'last place' : 'go on'}</small>`)).join('')}${me ? pgKv(esc(chNm(me)), esc(chWhere(me))) : ''}${t ? `<h3>${esc(chNm(t.a))} ${t.sc[0]}, ${esc(chNm(t.b))} ${t.sc[1]}</h3>${chCard(t)}` : ''}${kt.map(k => `<h3>${chTieNm(k)}, lap by lap</h3>${chLapHtml(L.ko[k])}`).join('')}${nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${nx.st === 'L' ? `League, race ${nx.i + 1} of ${nx.n}` : CH_ST[nx.st].toLowerCase()}.${me && nx.st === 'L' ? ` ${esc(chNm(me))} meet ${esc(((x) => x ? chNm(x) : 'the average of the round')(L.sched[H.round].find(p => p.includes(me)).find(x => x && x !== me)))}.` : ''}`)}` : ''}`;
}
function chPageHtml() {
  const L = G.chal, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], ko = Object.keys(L.ko).length, main = chSteps() + chCrownBox() + (ko ? chBracket() : '') + (H ? chTies(H) : '') + chTabBox() + chSchedBox(), side = (T ? chTaskHtml(T) : H ? chToday(H) : '') + (H ? sfFeed(L, 12, H.round) : ''), sp = '<span class="sp"></span>', skip = sfBt('chskip', 'Skip to the end of the round');
  return { main, side, foot: !T ? '' : T.t === 'draw' ? sp + sfBt('chdraw', 'Draw the rest', 'data-v="all"') + sfBt('chdraw', 'Draw the next number', SF_PRI) : sp + skip + sfBt('chrun', 'Simulate it', 'data-v="sim"') + sfBt('chrun', 'Watch it', SF_PRI) };
}
A.chdraw = el => { if (!chL()) return; if (el && el.dataset.v === 'all') chDrawAll(); else chDraw1(); sfDraw(); };
A.chrun = el => { const sim = el && el.dataset.v === 'sim'; chRunTask(sim); if (sim) sfDraw(); };
A.chskip = () => { chAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
let CH_RN = null;
function chRulesHtml() {
  const L = chL(), N = G.cal.length, n = L ? L.pool.length : (CH_RN && CH_RN[0] === G.year + ':' + N ? CH_RN : CH_RN = [G.year + ':' + N, chTeams().length])[1], S = chShape(N, n), g = S.plan.filter(p => p.st === 'L').length, tms = Math.floor(g / Math.max(1, (n % 2 ? n : n - 1)));
  const li = [`<b>What it decides.</b> The constructors’ title. The drivers’ championship is a normal one by points.`, `<b>The League, rounds 1 to ${g}.</b> The ${n} regular teams of ${G.year} draw start numbers, and the numbers decide every tie. ${tms > 1 ? `Everyone meets everyone at least ${tms === 2 ? 'twice' : wpNum(tms) + ' times'}.` : tms === 1 ? 'Everyone meets everyone at least once.' : 'There are more teams than races, so some never meet.'} A win is worth 2 points, a draw 1.${n % 2 ? ' The field is odd, so one team a round plays against the average score.' : ''}`,
    `<b>A tie.</b> Five Starters for ${CH_P} points: the first and the second car in qualifying, the first and the second car in the Grand Prix, and the fastest race lap. If both cars that count are out, nobody gets the points.`, `<b>The bonus.</b> The winner of a Starter gets ${CH_B} more: for team-mates within ${CH_NEAR[0].toFixed(2)} seconds in qualifying (${CH_NEAR[1].toFixed(2)} in the wet), for both cars in the top half of the grid, for both cars at the finish, for a race without an accident, and for a second car within 1% of the best lap.`,
    `<b>Interrupt.</b> A car that goes out in an accident costs ${CH_B} points.`, `<b>Joker.</b> Twice in the League a team can double one Starter. You pick it on the page of the weekend, until qualifying starts.`, `<b>The knockouts, rounds ${g + 1} to ${N}.</b> The top ${wpNum(S.top)} go on, first against last.${S.rep ? ` ${fiaOrd(S.top)} and ${fiaOrd(S.top + 1)} race on the track for the last place.` : ''}`,
    `<b>A knockout tie.</b> The weekend is a tie as in the League, without Jokers. Half of the lead is the head start for the track. There all four cars run ${wpNum(CH_LAPS)} timed laps, and every lap is a Starter: ${CH_P} points for the fastest car, plus ${CH_B} if its team-mate is close. If it is level, one more Starter decides.`, `<b>Grand Final, round ${N}.</b> ${CH_FL} timed laps in equal cars.`, '<b>Everybody else</b> plays on for the places below.', 'The 107% rule is off, the grid limit stays.'];
  return `<ul class="lm-rules tb-rules">${li.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function chHQ() {
  const L = chInit(); if (!L) return '<p>The Constructor’s Challenge is not running this season.</p>'; const T = L.todo[0], dr = T && T.t === 'draw', H = L.open || L.hist[L.hist.length - 1];
  return `${chSteps()}${chCrownBox()}${dr ? `<div class="ws-dr"><div class="hr-sw"><p>The draw makes the schedule of the whole League. If the weekend starts first, the rest is drawn by itself.</p>${pgBts([pgBt('Draw the next number', 'chdraw', {}, { cls: 'red' }), pgBt('Draw the rest', 'chdraw', { v: 'all' })])}</div>${chDrawHtml()}</div>` : ''}${Object.keys(L.ko).length ? chBracket() : ''}${chTabBox()}${H ? chTies(H) : ''}${H && chSel(H) ? pgBox('The Starters', chCard(chSel(H)), `${esc(chNm(chSel(H).a))} against ${esc(chNm(chSel(H).b))}`, 'ws-pl') : ''}${chSchedBox()}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(L, 14)}` : ''}<h3 class="grp-h">Rules</h3>${chRulesHtml()}`;
}
// where a team stands, in a few words
function chWhere(t) {
  const L = G.chal; if (L.fin && L.fin.includes(t)) return ['Champions', 'Second', 'Third', 'Fourth'][L.fin.indexOf(t)]; if (!L.T[t]) return 'Guest'; const k = chKeys(chP().st).find(x => [L.ko[x].a, L.ko[x].b].includes(t)); if (k && !L.fin) return k === 'F' ? 'Grand Final' : k === 'BR' ? 'For third place' : k[0] === 'Q' ? 'Quarterfinal' : 'Semifinal'; return `${fiaOrd(chTable().indexOf(t) + 1)} in the League, ${L.T[t].p} pts`;
}
function chHeadline() {
  const L = G.chal, st = chP().st, T = chTable(); if (L.done < G.results.length) return null; if (L.fin) return { ic: '🎓', title: `${chNm(L.fin[0])} win the Constructor’s Challenge!`, text: `They beat ${chNm(L.fin[1])} in the Grand Final.`, hot: true }; if (st === 'L') return { ic: '🎓', title: `Constructor’s Challenge: ${chNm(T[0])} lead the League`, text: `${L.T[T[0]].p} points, ${L.T[T[1]].p} for ${chNm(T[1])}. ${chNm(T[L.top - 1])} hold the last place in the knockouts.`, hot: true };
  return { ic: '🎓', title: `Constructor’s Challenge: ${st === 'F' ? `${chNm(L.ko.F.a)} against ${chNm(L.ko.F.b)} for the title` : `the ${CH_ST[st].toLowerCase()}`}`, text: `${chKeys(st).map(k => `${chNm(L.ko[k].a)} against ${chNm(L.ko[k].b)}`).join(', ')}.`, hot: true };
}
function chHqCard(n) {
  const L = chInit(); if (!L) return ''; const D = standingsDrivers(G).slice(0, n), H = [['', 12, 'n'], ['', 66], ['', 22, 'ra']]; return `<div class="pg-two">${pgBox('Drivers’ championship', pgTable(H, D.map((d, i) => ({ col: teamCol(d.team), prof: d.id, me: pgMe(d), c: [i + 1, pgNm(d.name), d.pts] }))), '', 'nh')}${pgBox('Constructor’s Challenge', pgTable([['', 12, 'n'], ['', 50], ['', 38, 'ra']], chOrder().slice(0, n).map((t, i) => ({ col: chCol(t), tprof: t, me: chMine(t), cls: L.st[t] === 'out' ? 'gone' : '', c: [i + 1, `<b>${esc(chNm(t))}</b>`, esc(chWhere(t).replace(/^.* in the League, /, ''))] }))), '', 'nh')}</div>`;
}

// ---------- the weekend page and the live board ----------
const chVs = t => { const L = G.chal, k = chKeys(chP().st).find(x => [L.ko[x].a, L.ko[x].b].includes(t)); if (k) return L.ko[k].a === t ? L.ko[k].b : L.ko[k].a; const p = L.now && L.now.P.find(x => x.includes(t)); return p ? p.find(x => x !== t) : null; };
function chMineHtml() {
  const L = G.chal, me = G.player && !G.spectator && L.T[G.player] ? G.player : null, N = L.now; if (!me || !N) return ''; const o = chVs(me), lg = chP().st === 'L', jk = N.jk[me], can = chCanJk(), left = CH_JK - L.T[me].jk;
  return pgBox('Your tie', `${o ? `<div class="hs-du">${chTile(me, `<small>${esc(chWhere(me).replace(' in the League', ''))}</small>`)}<em>v</em>${chTile(o, `<small>${esc(chWhere(o).replace(' in the League', ''))}</small>`)}</div>` : pgTx('No opponent this time: you play against the average score of the round.')}${lg && (can || jk != null) ? `<p>${can ? `Joker: double one Starter, until qualifying starts. You have ${left} left in the League.` : `Your Joker is on: ${CH_SN[jk]}.`}</p>${pgBts(CH_SN.map((s, i) => pgBt(s, 'chjk', { v: i }, { on: jk === i, off: !can })))}` : ''}`, lg ? `Jokers left: ${left - (jk != null ? 1 : 0)}` : 'No Jokers in the knockouts', 'ws-pl');
}
WKF.ch = {
  on: () => !!(WK && WK.ch && chL()), name: 'Constructor’s Challenge', tab: 'Challenge', html: () => { const L = G.chal, H = L.open || L.hist[L.hist.length - 1], over = WK.stage === 'results' && H && H.round === WK.round + 1; return chSteps() + (Object.keys(L.ko).length ? chBracket() : '') + (over ? '' : chMineHtml()) + chTies(over ? H : null) + (over && chSel(H) ? pgBox('The Starters', chCard(chSel(H)), `${esc(chNm(chSel(H).a))} against ${esc(chNm(chSel(H).b))}`, 'ws-pl') : '') + chTabBox(); },
  next() {
    if (!['fp', 'grid'].includes(WK.stage) || WK.stage === 'fp' && WK.session > 1) return null; const f = WKF.ch.next; let x; WKF.ch.next = null; try { x = wpNow(); } finally { WKF.ch.next = f; } if (!x || !x.text) return x; const L = G.chal, p = chP(), me = G.player && !G.spectator && L.T[G.player] ? G.player : null, o = me ? chVs(me) : null;
    x.text = x.text.slice(0, 1).concat(`${p.st === 'L' ? `Race ${p.i + 1} of ${p.n} in the League of the Constructor’s Challenge.` : `${CH_ST[p.st]}: half of the lead of this weekend is the head start on the track.`}${me ? o ? ` ${esc(chNm(me))} meet ${esc(chNm(o))}.` : ' Your team has no opponent and plays against the average.' : ''}${chCanJk() && L.now.jk[me] == null ? ' You can still double a Starter on the Challenge page.' : ''}`); return x;
  }
};
// a tie as it stands now: the qualifying is known, the race and the fastest lap change
function chBoard(R) {
  const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = chL(), N = L && L.now; if (!el || !N) return; const run = R.order(), at = new Map(run.map((c, i) => [c.d.id, { i, pos: i + 1, out: c.out ? String(c.out) : null, none: false }])), X = chCtx({ round: WK.round + 1, rows: run.map((c, i) => ({ id: c.d.id, team: c.t.id, pos: i + 1, out: c.out, grid: 0, best: c.best && c.best < 1e5 ? c.best : null })) }, id => at.get(id) || { i: 1e3, none: true, out: null });
  const tr = (t, i, a, b) => `<tr class="${chMine(t) ? 'me' : ''}"><td class="d"><div><b>${i + 1}</b><i style="background:${chCol(t)}"></i><span class="cs-cn">${esc(chNm(t))}</span></div></td><td>${a}</td><td>${b[0]}</td><td><b>${b[1]}</b></td></tr>`, pl = t => run.map((c, i) => c.t.id === t ? c.out ? 'Out' : 'P' + (i + 1) : null).filter(Boolean).slice(0, 2).join(' '), box = (a, b, h, jk) => { const s = chScore(a, b, X, jk), q = t => s.S.slice(0, 2).reduce((v, x) => v + (x[0] === t ? x[1] + x[2] : 0), 0), o = s.sc[0] >= s.sc[1] ? [0, 1] : [1, 0]; return `<tr class="sf-h"><td colspan="4"><b>${h}</b></td></tr>` + o.map((i, j) => { const t = i ? b : a; return tr(t, j, pl(t) || 'Away', [q(t), s.sc[i]]); }).join(''); };
  const T0 = chTable(), ky = p => (p.some(chMine) ? 0 : 100) + Math.min(...p.map(t => T0.indexOf(t))), h = chKeys(chP().st).slice().sort((a, b) => (a === 'F' ? -1 : 0) - (b === 'F' ? -1 : 0)).map(k => box(L.ko[k].a, L.ko[k].b, chTieNm(k), {})).join('') + N.P.slice().sort((a, b) => ky(a) - ky(b)).map(([a, b]) => box(a, b, `${esc(chNm(a))} v ${esc(chNm(b))}${[a, b].filter(t => N.jk[t] != null).length ? `</b><small>Joker: ${[a, b].filter(t => N.jk[t] != null).map(t => esc(chNm(t))).join(', ')}</small><b>` : ''}`, N.jk)).join('') + (N.bye ? (() => { const s = chScore(N.bye, '', X); return `<tr class="sf-h"><td colspan="4"><b>${esc(chNm(N.bye))} v the average</b></td></tr>` + tr(N.bye, 0, pl(N.bye), [s.S.slice(0, 2).reduce((v, x) => v + (x[0] ? x[1] + x[2] : 0), 0), s.sc[0]]); })() : '');
  setHtml(el, `<table class="s5t"><thead><tr><th>Team</th><th>Race</th><th>Quali</th><th>If it ends now</th></tr></thead><tbody>${h}</tbody></table>`);
}
// the board of a session on the track: the score and who won which lap
function chLive(R) {
  const el = fmtBoardEl('wcavg', 'wc-avg'), L = chL(), T = L && L.todo[0]; if (!el || !T || !L.ko[T.key]) return; const K = L.ko[T.key], sd = T.t === 'sd', done = Math.max(0, Math.min(...R.cars.filter(c => !c.out).map(c => c.laps - 1).concat(R.laps - 1))), rows = R.cars.map(c => { const s = wcStat(R, c); return { id: c.d.id, tl: s.laps.map(x => x.t), tf: s.laps.map(x => x.neu ? 'n' : x.str ? 's' : x.del ? 'd' : '') }; }), S = chLaps(rows, K, R.laps - 1, R.wet > 0.3).map((x, i) => i < done ? x : null), tr = chTrack(K, S), hs = sd ? [0, 0] : K.hs, o = tr[0] + hs[0] >= tr[1] + hs[1] ? [0, 1] : [1, 0];
  setHtml(el, `<div class="wc-avh">${sd ? 'ONE MORE STARTER' : `EVERY LAP IS A STARTER · ${R.laps - 1} TIMED LAPS`}</div>${o.map((i, j) => { const t = i ? K.b : K.a; return `<div class="wc-avr${chMine(t) ? ' me' : ''}"><span>${j + 1}</span><i style="background:${chCol(t)}"></i><b class="cs-cn">${esc(chNm(t))}</b><em>${sd ? '' : chN(tr[i] + hs[i])}</em><small>${sd ? '' : hs[i] ? `${chN(hs[i])} head start` : ''}</small><small class="st"></small></div>`; }).join('')}<div class="ch-lp">${Array.from({ length: R.laps - 1 }, (_, i) => { const x = S[i]; return `<div style="--tc:${x ? chCol(x[0]) : '#1C2330'};--ti:${dkInk(x ? chCol(x[0]) : '#1C2330')}"><small>${i + 1}</small><b>${x ? esc(sfCd(x[1])) : ''}</b><small>${x ? CH_P + (x[2] ? CH_B : 0) : ''}</small></div>`; }).join('')}</div>`);
}

// ---------- the FIA papers ----------
function chDocs(add) {
  const L = chL(), r = WK.round + 1, H = L.hist.find(h => h.round === r); if (r === 1 && L.shown >= L.no.length) add('chsched', 'Schedule of the League', 'Decision', 0, 600, ['ROUND', 'CONSTRUCTOR', 'VS', 'OTHER CONSTRUCTOR'], L.sched.flatMap((P, i) => P.map(p => p.includes(null) ? [i + 1, chNm(p.find(Boolean)), 'v', 'The average of the round'] : [i + 1, chNm(p[0]), 'v', chNm(p[1])])), ['Teams that race less than half of the season take part outside the Challenge.']);
  if (!H || L.open) return; const J = j => j == null ? '-' : String(j + 1), ks = H.st === 'L' ? (H.i === H.n - 1 && L.ko.REP ? ['REP'] : []) : chKeys(H.st);
  add('chres', `Results of the Ties, Round ${r}`, 'Championship Points', null, 185, ['CONSTRUCTOR', 'JOKER', 'RESULT', 'OTHER CONSTRUCTOR', 'JOKER'], H.ties.map(t => [chNm(t.a), J(t.jk[0]), `${t.sc[0]}-${t.sc[1]}`, chNm(t.b), J(t.jk[1])]).concat(H.bye ? [[chNm(H.bye.id), '-', `${H.bye.sc}-${chN(H.bye.avg)}`, 'The average of the round', '-']] : []), ['The number of a Joker is the Starter it doubled: 1 and 2 qualifying, 3 and 4 the Grand Prix, 5 the fastest lap.']);
  ks.filter(k => L.ko[k].S).forEach((k, i) => { const K = L.ko[k]; add('chtrk' + i, `${chTieNm(k)}, Lap by Lap`, 'Timing Sheet', null, 160 + i * 6, ['LAP', 'CONSTRUCTOR', 'DRIVER', 'POINTS'], K.S.map((x, j) => x ? [j + 1, chNm(x[0]), sfNm(x[1]), CH_P + (x[2] ? CH_B : 0)] : [j + 1, 'Nobody', '-', 0]), [`${chNm(K.a)} ${chN(K.tot[0])}, ${chNm(K.b)} ${chN(K.tot[1])}${K.hs[0] || K.hs[1] ? `, with a head start of ${chN(Math.max(...K.hs))} for ${chNm(K.hs[0] ? K.a : K.b)}` : ''}.`]); });
  add('chtab', `League Table after Round ${r}`, 'Championship Points', null, 195, ['POS', 'CONSTRUCTOR', 'WON', 'DRAWN', 'LOST', 'SCORE', 'POINTS'], chTable().map((t, i) => [i + 1, chNm(t), L.T[t].w, L.T[t].d, L.T[t].l, chN(L.T[t].s), L.T[t].p]), [L.seed.length ? 'The knockouts decide the first places, the League all others.' : `The top ${wpNum(L.top)} reach the knockouts.`]);
  if (L.seed.length) add('chko', 'Knockout Ties', 'Championship Points', null, 210, ['TIE', 'CONSTRUCTOR', 'OTHER CONSTRUCTOR', 'RESULT', 'WINNER'], ['QF', 'SF', 'F'].flatMap(chKeys).map(k => { const K = L.ko[k]; return [chTieNm(k), chNm(K.a), chNm(K.b), K.tot ? `${chN(K.tot[0])}-${chN(K.tot[1])}` : '-', K.w ? chNm(K.w) : '-']; }), L.fin ? [`${chNm(L.fin[0])} are the Constructors’ Champions of ${G.year}.`] : ['Half of the lead of the weekend is the head start on the track.']);
}

SF.ch = {
  k: 'ch', teams: true, name: 'Constructor’s Challenge', short: 'Challenge', col: 'League', the: 'the Constructor’s Challenge', on: chOn, st: chL, raw: G0 => G0.chal, init: chInit, where: chWhere, hqCard: chHqCard, live: chLive,
  season: L => pgBox(`Constructor’s Challenge ${L.year}, the final order`, pgTable([['#', 9, 'n'], ['Constructor', 51], ['How', 40, 'ra']], L.names.slice(0, 12).map(([id, n, c], i) => ({ col: c, c: [i + 1, `<b>${esc(n)}</b>`, ['Won the Grand Final', 'Lost the Grand Final', 'Won the tie for third', 'Lost the tie for third'][i] || (L.outAt[id] ? CH_ST[L.outAt[id].st] : '')] })))),
  open: chOpenRound, pending: chPending, auto: chAuto, page: chPageHtml, done: chDone, go: () => chL().open ? 'Back to the Challenge' : 'To the Challenge', headline: chHeadline, order: chOrder, weekend: chWeekend, board: chBoard, docs: chDocs, hq: chHQ, noTO: () => []
};
sfPlanner({ k: 'ch', ic: 'flag', name: 'Constructor’s Challenge Season', text: 'Two teams meet every weekend. Decides the constructors’ title.', tab: 'challenge', min: 6, init: chInit, more: chRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = chL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i]; return { k: 'ch', ic: '🎓', s: p.st === 'L' ? 'L' + (p.i + 1) : p.st === 'F' ? 'FINAL' : p.st, l: `Challenge, ${p.st === 'L' ? `League ${p.i + 1} of ${p.n}` : CH_ST[p.st].toLowerCase()}` }; }; })(rdFmt);
