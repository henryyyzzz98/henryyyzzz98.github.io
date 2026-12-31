// ===================== Head to Head Season (a season format, switched on in the Season Planner) =====================
// Every race is a duel against one opponent; the pages, the sessions on the track and the planner are in sfkit.js.
// The League: 1 point for being ahead in qualifying, 2 for the Grand Prix (nobody, if both are out). Round 1 is drawn from two pots, then
// neighbours in the table meet. A Call-out (one for every 8 races of the League) challenges a driver up to 5 places higher and counts double.
// The playoffs: the top 4, 8 or 16; the better half pick their opponents. A tie is best of three: qualifying, the Grand Prix, and as long as
// nobody has two wins a duel on the track (5 timed laps). The Grand Final always goes to the track: 10 laps in equal cars, and who was
// ahead in qualifying and in the Grand Prix has a head start of 1 second for each. Everybody else plays on in the League.
const HS_ST = { L: 'League', R16: 'Round of 16', QF: 'Quarterfinals', SF: 'Semifinals', F: 'Final' }, HS_RK = { L: 0, R16: 1, QF: 2, SF: 3, F: 4 }, HS_DL = 5, HS_FL = 10, HS_HS = 1, HS_UP = 5;
const HS_KEYS = { R16: [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'R' + i), QF: ['QF1', 'QF2', 'QF3', 'QF4'], SF: ['SF1', 'SF2'], F: ['F', 'BR'] };
const HS_FROM = { QF1: ['R1', 'R2'], QF2: ['R3', 'R4'], QF3: ['R5', 'R6'], QF4: ['R7', 'R8'], SF1: ['QF1', 'QF2'], SF2: ['QF3', 'QF4'], F: ['SF1', 'SF2'], BR: ['SF1', 'SF2'] };
const HS_POS = { 8: ['R1', 'R5', 'R7', 'R3', 'R4', 'R8', 'R6', 'R2'], 4: ['QF1', 'QF3', 'QF4', 'QF2'], 2: ['SF1', 'SF2'] };   // where the first, second … to pick plays: the best two can only meet in the final
const hsOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.hs === G0.year), hsL = () => hsOn() && G.duels && G.duels.year === G.year ? G.duels : null;

// ---------- the plan of the season ----------
function hsShape(N, n, y) {   // N rounds, n drivers in the League
  const P = N <= 8 || n < 15 ? 2 : N <= 15 || y >= 1996 || n < 24 ? 3 : 4, out = [], g = Math.max(1, N - P); for (let i = 0; i < g; i++) out.push({ st: 'L', i, n: g, last: i === g - 1 });
  ['R16', 'QF', 'SF', 'F'].slice(4 - P).forEach(st => out.push({ st, i: 0, n: 1, last: true })); return { plan: out, top: 1 << P, co: Math.ceil(g / 8) };
}
function hsInit() {
  if (!hsOn()) return null; if (hsL()) return G.duels; let pool = sfRegulars(); if (pool.length < 8) pool = Object.values(G.drivers).filter(d => d.team && !d.retired).map(d => d.id);
  pool.sort((a, b) => sfStr(b) - sfStr(a)); const S = hsShape(G.cal.length, pool.length, G.year);
  const L = G.duels = { v: 1, year: G.year, plan: S.plan, top: S.top, co: S.co, pool, str: Object.fromEntries(pool.map(id => [id, Math.round(sfStr(id) * 10) / 10])), st: {}, outAt: {}, T: {}, n: 0, met: [], byes: {}, now: null, draw: null, picks: null, ko: {}, seed: [], took: {}, sub: [], todo: [{ t: 'draw' }], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(hsNew); hsDraw(); return L;
}
const hsNew = id => { const L = G.duels; L.st[id] = 'in'; L.T[id] = { p: 0, w: 0, l: 0, q: 0, best: 99, co: 0, f: [] }; };   // points, races won and lost, qualifyings won, best finish, Call-outs used, the last results
const hsP = () => { const L = G.duels; return L.plan[Math.min(L.done, L.plan.length - 1)]; };
const hsSay = (s, big) => { const L = G.duels; s = s.replace(/\.\.(?= |$)/g, '.'); L.ev.push({ r: L.open ? L.open.round : L.done || L.n ? Math.min(G.cal.length, L.done + 1) : 0, s }); if (L.ev.length > 200) L.ev.shift(); if (big) news(G, '⚔️ ' + s); };

// ---------- the table ----------
const hsMet = (a, b) => G.duels.met.filter(m => m[1] === a && m[2] === b || m[1] === b && m[2] === a);
// points, then races won; two level drivers: who won more races of their duels; then qualifyings won, the best finish and the strength on paper
function hsTable(ids) {
  const L = G.duels, T = L.T, L0 = (ids || L.pool.filter(id => T[id] && L.st[id] !== 'gone')).slice().sort((a, b) => T[b].p - T[a].p || T[b].w - T[a].w || T[b].q - T[a].q || T[a].best - T[b].best || L.str[b] - L.str[a]);
  for (let i = 0; i + 1 < L0.length; i++) { const [a, b] = [L0[i], L0[i + 1]], same = (x, y) => x && y && T[x].p === T[y].p && T[x].w === T[y].w; if (!same(a, b) || same(L0[i - 1], a) || same(b, L0[i + 2])) continue; const d = hsMet(a, b).reduce((s, m) => s + (m[3] === b ? 1 : m[3] === a ? -1 : 0), 0); if (d > 0) { L0[i] = b; L0[i + 1] = a; } }
  return L0;
}
// the drivers who are not in a running tie: they play for the places in the League
const hsFree = () => { const L = G.duels, busy = hsKeys(hsP().st).flatMap(k => [L.ko[k].a, L.ko[k].b]); return hsTable().filter(id => !busy.includes(id)); };
function hsOut(id, st, how) { const L = G.duels; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { st, r: L.done + 1, k: L.n++, how }; if (L.open) L.open.out.push(id); }
// the order of the season: the finalists, who is still in a tie, then by the stage a driver went out in and the table
function hsOrder() {
  const L = G.duels, fin = L.fin || [], tab = hsTable(), gone = L.pool.filter(id => L.st[id] === 'gone').sort((a, b) => L.outAt[b].k - L.outAt[a].k), st = hsP().st, rk = id => L.st[id] === 'in' ? 9 : HS_RK[L.outAt[id].st]; if (st === 'L' && !L.seed.length) return tab.concat(gone);
  const f = L.ko.F && !fin.length ? [L.ko.F.a, L.ko.F.b] : [], v = id => (f.includes(id) ? 0 : 100) + (L.seed.includes(id) ? L.seed.indexOf(id) : 50);
  return fin.concat(tab.filter(id => !fin.includes(id)).sort((a, b) => rk(b) - rk(a) || (rk(a) === 9 ? v(a) - v(b) : tab.indexOf(a) - tab.indexOf(b))), gone);
}

// ---------- who meets whom ----------
// round 1: the better half of the field against the other half, team-mates never against each other
function hsDraw() {
  const L = G.duels, m = sfLists()[0] || new Map(), ids = L.pool.filter(id => m.has(id)), odd = ids.length % 2 ? ids[ids.length - 1] : null, F = ids.filter(id => id !== odd), h = F.length / 2, A1 = F.slice(0, h), B1 = F.slice(h);
  let best = null; for (let t = 0; t < 200 && !(best && !best.c); t++) { const o = wcShuf(B1.slice()), c = A1.filter((id, i) => sfTeam(id).id === sfTeam(o[i]).id).length; if (!best || c < best.c) best = { c, o }; }
  L.draw = { pots: [A1, B1], log: wcShuf(A1.map((id, i) => [id, best.o[i]])), bye: odd, shown: 0 };
}
// neighbours in the table: nobody meets the same driver again within 8 races if it can be avoided, and team-mates only if there is nobody else
function hsMatch(ids, r) {
  const L = G.duels, n = ids.length, gap = Math.max(0, Math.min(8, Math.floor((n - 1) * 0.6))), last = (a, b) => Math.max(-99, ...hsMet(a, b).map(m => m[0]));
  for (let g = gap; g >= -1; g--) for (const list of [ids, ids.slice().reverse()]) {   // from the top of the table, or else from the bottom
    let steps = 0; const ok = (a, b) => (g < 0 || r - last(a, b) > g) && (g < 0 || sfTeam(a).id !== sfTeam(b).id);
    const go = R => { if (!R.length) return []; if (steps++ > 6000) return null; const a = R[0]; for (let i = 1; i < R.length; i++) if (ok(a, R[i])) { const x = go(R.slice(1, i).concat(R.slice(i + 1))); if (x) return [[a, R[i]]].concat(x); } return null; };
    const x = go(list); if (x) { x.g = g; return x; }
  }
  return [];
}
// the duels of this round. pr: [a, b, double (who called out)] · bye: the driver without an opponent, against the middle of the field
function hsPairs() {
  const L = G.duels, r = L.done + 1, ids = hsFree().filter(sfEntered); let P = [], bye = null, F = ids;
  if (r === 1 && L.draw) { P = L.draw.log.filter(p => p.every(sfEntered)).map(p => [p[0], p[1], null]); const used = P.flatMap(p => p); F = ids.filter(id => !used.includes(id)); }
  else if (hsP().st === 'L') {   // the rivals of the player's team are called out by hand
    const seq = wcShuf(ids.slice()), left = L.plan.filter(p => p.st === 'L').length - r + 1; seq.forEach(id => { const u = L.co - L.T[id].co; if (u <= 0 || sfMine(id) || P.some(p => p.includes(id))) return; const o = hsTargets(id, ids, P); if (!o.length || Math.random() > u / Math.max(1, left) * 1.15) return; const x = o.map(t => [t, hsChance(id, t)]).sort((a, b) => b[1] - a[1])[0]; if (x[1] >= 0.5 || left <= u && x[1] > 0.35) P.push([id, x[0], id]); });
  }
  // the others meet each other. If that only works with a rematch after a few races, the last Call-out waits for another weekend
  const least = Math.min(5, Math.floor((ids.length - 1) * 0.4)); let M;
  for (;;) { F = ids.filter(id => !P.some(p => p.includes(id))); bye = null; if (F.length % 2) { bye = F.slice().reverse().sort((x, y) => (L.byes[x] || 0) - (L.byes[y] || 0))[0]; F = F.filter(id => id !== bye); } M = hsMatch(F, r); if (!F.length || M.g >= least || !P.length || !P[P.length - 1][2]) break; P.pop(); }
  P.filter(p => p[2]).forEach(p => { L.T[p[2]].co++; hsCallSay(p[0], p[1]); });
  return { r, P: P.concat(M.map(p => [p[0], p[1], null])), bye };
}
const hsChance = (a, b) => 1 / (1 + Math.exp(-(sfStr(a) - sfStr(b)) / 4));
// who a driver can call out: up to 5 places above him, not a team-mate, and nobody who is in a Call-out already
const hsTargets = (id, ids, P) => { const L = G.duels, i = ids.indexOf(id), dbl = P.filter(p => p[2]).flatMap(p => p.slice(0, 2)); return i < 1 ? [] : ids.slice(Math.max(0, i - HS_UP), i).filter(t => !dbl.includes(t) && sfTeam(t).id !== sfTeam(id).id); };
const hsCallSay = (id, t) => hsSay(`${sfNm(id)} calls out ${sfNm(t)}. Their duel counts double.`);
function hsCall(P, id, t) { P.push([id, t, id]); G.duels.T[id].co++; hsCallSay(id, t); }
const hsPairOf = id => { const N = G.duels && G.duels.now; return N ? N.P.find(p => p.includes(id)) || null : null; };
// a Call-out by hand: his opponent and the opponent of the rival meet each other
const hsCanCall = id => { const L = hsL(), N = L && L.now; return !!(N && sfBefore() && hsP().st === 'L' && L.done > 0 && sfMine(id) && sfEntered(id) && L.T[id] && L.st[id] === 'in' && L.T[id].co < L.co && !(hsPairOf(id) || [])[2] && hsTargets(id, hsTable().filter(sfEntered), N.P).length); };
function hsCallMine(id, t) {
  const L = hsL(), N = L.now; if (!hsCanCall(id) || !hsTargets(id, hsTable().filter(sfEntered), N.P).includes(t)) return; const a = hsPairOf(id), b = hsPairOf(t), oa = a ? a.find(x => x !== id) : null, ob = b ? b.find(x => x !== t) : null; if (a && a === b) { a[2] = id; L.T[id].co++; hsCallSay(id, t); return; }
  N.P = N.P.filter(p => p !== a && p !== b); if (N.bye === id || N.bye === t) N.bye = null; hsCall(N.P, id, t); if (oa && ob) N.P.push([oa, ob, null]); else if (oa || ob) N.bye = oa || ob;
}
A.hscall = el => { hsCallMine(el.dataset.d, el.dataset.v); wcKeepScroll(() => { autosave(); render(); }); };

// ---------- after the race ----------
const hsPending = () => { const L = hsL(); return !!L && (L.open || (G.results || []).length > L.done); };
const hsKeys = st => (HS_KEYS[st] || []).filter(k => G.duels.ko[k]);
function hsOpenRound() {
  const L = hsL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } hsDrawAll(); const s = sfRes(L.done + 1), p = L.plan[L.done];
  if (!L.now || L.now.r !== L.done + 1) L.now = { r: L.done + 1, P: hsMatch(hsFree(), L.done + 1).map(x => [x[0], x[1], null]), bye: null };
  const M = sfRows(s ? s.rows : []), Q = s ? sfQuali(s) : new Map(), N = L.now, H = L.open = { round: L.done + 1, st: p.st, i: p.i, n: p.n, pts: {}, out: [], ses: [], du: [], bye: null };
  const pos = id => { const r = M.get(id); return !r ? 'DNS' : r.out ? 'Out' : 'P' + r.pos; }, qp = id => Q.has(id) ? 'P' + Q.get(id).pos : '-';
  N.P.forEach(([a, b, dbl]) => {
    const k = dbl ? 2 : 1, q = sfBeat(Q, a, b), g = sfBeat(M, a, b), pt = x => (q === x ? k : 0) + (g === x ? 2 * k : 0), w = q => q > 0 ? a : q < 0 ? b : null; H.du.push({ a, b, dbl, q: w(q), g: w(g), qa: qp(a), qb: qp(b), ga: pos(a), gb: pos(b), pa: pt(1), pb: pt(-1) }); L.met.push([H.round, a, b, w(g)]);
    [[a, 1], [b, -1]].forEach(([id, x]) => { const T = L.T[id]; T.p += pt(x); H.pts[id] = pt(x); if (q === x) T.q++; if (g === x) T.w++; else if (g) T.l++; T.f.push(pt(x) / k); });
  });
  if (N.bye) { const id = N.bye, q = Q.has(id) && Q.get(id).pos <= Q.size / 2 ? 1 : 0, r = M.get(id), g = r && !r.out && r.pos <= M.size / 2 ? 2 : 0; H.bye = { id, q: qp(id), g: pos(id), p: q + g }; L.T[id].p += q + g; H.pts[id] = q + g; L.T[id].f.push(q + g); if (g) L.T[id].w++; L.byes[id] = (L.byes[id] || 0) + 1; }
  L.pool.forEach(id => { const r = M.get(id); if (r && !r.out && L.T[id]) L.T[id].best = Math.min(L.T[id].best, r.pos); });
  if (L.met.length > 700) L.met.splice(0, L.met.length - 700);
  H.du.filter(d => d.dbl).forEach(d => { const [x, y] = [d.dbl, d.dbl === d.a ? d.b : d.a], [m, n] = d.dbl === d.a ? [d.pa, d.pb] : [d.pb, d.pa]; hsSay(m > n ? `The Call-out pays off: ${sfNm(x)} takes ${m} points against ${sfNm(y)}.` : m < n ? `The Call-out backfires: ${sfNm(y)} takes ${n} points against ${sfNm(x)}.` : `The Call-out of ${sfNm(x)} against ${sfNm(y)} ends ${m} to ${n}.`); });
  if (p.st === 'L') { const t = hsTable()[0]; hsSay(`${sfNm(t)} leads the League with ${L.T[t].p} points after ${H.round} of ${p.n} races.`, p.last); if (p.last) hsCut(); }
  else hsKeys(p.st).forEach(key => { const K = L.ko[key], w = x => x > 0 ? K.a : x < 0 ? K.b : null; if (K.w) return; const q = w(sfBeat(Q, K.a, K.b)), g = w(sfBeat(M, K.a, K.b)); K.legs = [{ n: 'Q', w: q, a: qp(K.a), b: qp(K.b) }, { n: 'GP', w: g, a: pos(K.a), b: pos(K.b) }]; hsTieCheck(key); });
  hsNext();
}
// the end of the League: the top 4, 8 or 16 go on
function hsCut() {
  const L = G.duels, T = hsTable(), q = T.filter(id => L.st[id] === 'in').slice(0, L.top); L.seed = q; T.filter(id => !q.includes(id)).forEach(id => hsOut(id, 'L', `${fiaOrd(T.indexOf(id) + 1)} in the League`));
  L.picks = { ord: q.slice(0, q.length / 2), opp: q.slice(q.length / 2), ch: {} }; L.todo.push({ t: 'pick' }); hsSay(`The League is over. ${sfNm(q[0])} wins it, and the top ${wpNum(q.length)} go to the playoffs.`, true);
}
const hsWins = (K, id) => K.legs.filter(l => l.w === id).length;
// best of three: a duel on the track as long as nobody has won twice
function hsTieCheck(key, front) { const L = G.duels, K = L.ko[key]; if (key === 'F') return L.todo.push({ t: 'duel', key }); if (hsWins(K, K.a) >= 2) return hsTieEnd(key, K.a); if (hsWins(K, K.b) >= 2) return hsTieEnd(key, K.b); const T = { t: 'duel', key }; if (front) L.todo.unshift(T); else L.todo.push(T); }
function hsTieEnd(key, w, how) {
  const L = G.duels, K = L.ko[key], l = w === K.a ? K.b : K.a, sc = `${hsWins(K, w)}\u2060–\u2060${hsWins(K, l)}`; K.w = w; K.l = l; if (how) K.how = how;
  if (key === 'F') { L.fin = [w, l].concat(L.ko.BR && L.ko.BR.w ? [L.ko.BR.w, L.ko.BR.l] : []); return hsSay(`${sfNm(w)} beats ${sfNm(l)} ${how ? `(${how}) ` : ''}in the Grand Final and is the Head to Head champion of ${G.year}.`, true); }
  hsSay(key === 'BR' ? `${sfNm(w)} beats ${sfNm(l)} ${how ? `(${how})` : sc} and takes third place.` : `${hsTieNm(key)}: ${sfNm(w)} beats ${sfNm(l)} ${how ? `(${how})` : sc}.`, true);
}
const hsTieNm = k => k === 'F' ? 'Grand Final' : k === 'BR' ? 'Third place' : ({ R: 'Round of 16, tie ', Q: 'Quarterfinal ', S: 'Semifinal ' })[k[0]] + k.slice(-1);
function hsNext() {
  const L = G.duels; let g = 0;
  while (g++ < 60) {
    const T = L.todo[0]; if (!T) break; if (T.t === 'draw') return; if (T.t === 'pick') { if (hsPickNow()) return; L.todo.shift(); continue; }
    if (T.key === 'F' && L.todo.some(x => x.key === 'BR')) { L.todo.push(L.todo.shift()); continue; }   // third place first, the title last
    const K = L.ko[T.key], f = [K.a, K.b].map(sfFit); if (f[0] && f[1]) return; const w = f[0] === f[1] ? (hsWins(K, K.b) > hsWins(K, K.a) || hsWins(K, K.a) === hsWins(K, K.b) && L.str[K.b] > L.str[K.a] ? K.b : K.a) : f[0] ? K.a : K.b; L.todo.shift(); hsTieEnd(T.key, w, 'the other driver could not race');
  }
  if (L.todo.length || !L.open) return; const H = L.open, st = H.st, nx = L.plan[H.round];
  if (st === 'F') { if (L.ko.F.w && L.ko.BR && L.ko.BR.w && L.fin.length < 4) L.fin.push(L.ko.BR.w, L.ko.BR.l); L.names = Object.fromEntries(hsOrder().map(id => [id, [sfNm(id), sfTeam(id).name, sfTeam(id).color]])); }
  else if (st !== 'L' && nx) hsStage(nx.st);
  H.P = Object.fromEntries(L.pool.map(id => [id, (L.T[id] || { p: 0 }).p])); H.ord = hsOrder(); L.hist.push(H); L.open = null; L.now = null; L.done = H.round;
}
function hsStage(st) {
  const L = G.duels, prev = { QF: 'R16', SF: 'QF', F: 'SF' }[st]; if (L.ko[HS_KEYS[st][0]]) return;
  if (st !== 'F') hsKeys(prev).forEach(k => hsOut(L.ko[k].l, prev, `lost to ${sfNm(L.ko[k].w)}`));
  HS_KEYS[st].forEach(key => { const o = HS_FROM[key].map(k => L.ko[k][key === 'BR' ? 'l' : 'w']).sort((a, b) => L.seed.indexOf(a) - L.seed.indexOf(b)); L.ko[key] = { a: o[0], b: o[1], legs: [] }; });
  hsSay(st === 'F' ? `${sfNm(L.ko.F.a)} and ${sfNm(L.ko.F.b)} race for the title. ${sfNm(L.ko.BR.a)} and ${sfNm(L.ko.BR.b)} race for third place.` : `The ${HS_ST[st].toLowerCase()}: ${sfList(HS_KEYS[st].map(k => `${sfNm(L.ko[k].a)} against ${sfNm(L.ko[k].b)}`))}.`, true);
}

// ---------- the draw and the picks ----------
function hsDraw1() { const L = hsL(), T = L && L.todo[0]; if (!T || T.t !== 'draw') return; if (L.draw.shown < L.draw.log.length) L.draw.shown++; if (L.draw.shown >= L.draw.log.length) hsDrawEnd(); }
function hsDrawAll() { const L = hsL(), T = L && L.todo[0]; if (!T || T.t !== 'draw') return; L.draw.shown = L.draw.log.length; hsDrawEnd(); }
function hsDrawEnd() { const L = G.duels, x = L.draw.log.map(p => [p, L.str[p[0]] + L.str[p[1]] - 2 * Math.abs(L.str[p[0]] - L.str[p[1]])]).sort((a, b) => b[1] - a[1])[0]; L.todo.shift(); if (x) hsSay(`The duels of round 1 are drawn. The closest on paper: ${sfNm(x[0][0])} against ${sfNm(x[0][1])}.`, true); if (L.open) hsNext(); }
const hsPickNow = () => { const P = G.duels.picks; return P ? P.ord.find(id => !P.ch[id]) || null : null; }, hsPickOpts = () => { const P = G.duels.picks; return P.opp.filter(id => !Object.values(P.ch).includes(id)); };
function hsPick(o) {
  const L = G.duels, P = L.picks, me = hsPickNow(); if (!me || !hsPickOpts().includes(o)) return; const only = hsPickOpts().length === 1; P.ch[me] = o; hsSay(only ? `${sfNm(o)} is left for ${sfNm(me)}.` : `${sfNm(me)} picks ${sfNm(o)}.`);
  const O = hsPickOpts(); if (O.length === 1) return hsPick(O[0]); if (hsPickNow()) return; const pos = HS_POS[P.ord.length]; P.ord.forEach((id, i) => { L.ko[pos[i]] = { a: id, b: P.ch[id], legs: [] }; }); hsNext();
}
function hsPickAi() { const L = G.duels, O = hsPickOpts().sort((a, b) => L.str[b] - L.str[a]); if (O.length) hsPick(Math.random() < 0.2 ? O[0] : O[O.length - 1]); }

// ---------- the sessions on the track ----------
const hsStart = K => { const a = hsWins(K, K.a) * HS_HS, b = hsWins(K, K.b) * HS_HS; return a === b ? a ? `${a} second each` : 'none' : `${sfNm(a > b ? K.a : K.b)}, ${Math.abs(a - b)} second${Math.abs(a - b) > 1 ? 's' : ''}`; };   // what both have cancels out
function hsSession(T) { const K = G.duels.ko[T.key], F = T.key === 'F', n = F ? HS_FL : HS_DL; return { k: 'hs', t: 'duel' + K.legs.length, key: T.key, ids: [K.a, K.b], laps: n, two: true, eq: F, joker: null, bonus: F ? Object.fromEntries([K.a, K.b].map(id => [id, hsWins(K, id) * HS_HS])) : null, title: hsTieNm(T.key), say: `Head to Head · ${hsTieNm(T.key)} · ${sfNm(K.a)} against ${sfNm(K.b)}${F ? `, head start: ${hsStart(K)}` : `, ${hsWins(K, K.a)} to ${hsWins(K, K.b)} so far`} · an out lap and ${n} timed laps${F ? ' in equal cars' : ''}, the best average wins.` }; }
function hsDone(X, rows) { const L = hsL(), T = L && L.todo[0]; if (!T || T.key !== X.key) return; const K = L.ko[X.key], at = id => { const r = rows.find(q => q.id === id); return r.out ? 'Out' : r.avg != null ? fmtTime(r.avg) : 'Duel'; }; L.todo.shift(); K.legs.push({ n: 'Duel', w: rows[0].id, a: at(K.a), b: at(K.b) }); if (L.open) L.open.ses.push({ n: hsTieNm(X.key) + ', duel', rows }); if (X.key === 'F') hsTieEnd('F', rows[0].id); else hsTieCheck(X.key, true); hsNext(); }
function hsDry(T) { const X = hsSession(T), v = id => (X.eq ? (G.drivers[id].pace || 75) * 0.6 : sfStr(id)) + (Math.random() + Math.random() + Math.random() - 1.5) * 9 + (X.bonus ? X.bonus[id] : 0), o = X.ids.map(id => [id, v(id)]).sort((a, b) => b[1] - a[1]); hsDone(X, o.map(([id]) => ({ id, avg: null, best: null, cnt: X.laps, n: X.laps, out: null, jk: 0, tl: [], tf: [] }))); }
function hsRunTask(sim) { const L = hsL(), T = L && L.todo[0]; if (!T || T.t !== 'duel') return; if (!sfRun(hsSession(T), sim)) { WK.sx = null; hsDry(T); } }
function hsAuto(real) {
  const L = hsL(); if (!L) return; let k = 0;
  while (hsPending() && k++ < 400) { if (!L.open) { hsOpenRound(); continue; } const T = L.todo[0]; if (!T) { hsNext(); continue; } if (T.t === 'draw') hsDrawAll(); else if (T.t === 'pick') hsPickAi(); else if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) hsRunTask(true); else hsDry(T); }
}

// ---------- the weekend ----------
function hsWeekend() {
  const L = hsInit(); hsDrawAll(); WK.hs = { r: G.round }; WK.done107 = WK.done107s = true; const p = hsP();   // the grid limit stays, the 107% rule is off
  const busy = () => hsKeys(p.st).flatMap(k => [L.ko[k].a, L.ko[k].b]);
  L.pool.filter(id => L.st[id] !== 'gone' && !busy().includes(id) && !sfEntered(id) && !sfBack(id)).forEach(id => {   // he does not come back: the new driver of his team takes over with half of the points
    const to = sfHeir(id, x => L.pool.includes(x)); if (!to) return; const T = L.T[id], h = Math.floor(T.p / 2); L.pool.push(to); hsNew(to); L.str[to] = Math.round(sfStr(to) * 10) / 10; Object.assign(L.T[to], { p: h, w: Math.floor(T.w / 2), l: Math.floor(T.l / 2), q: Math.floor(T.q / 2), co: T.co }); L.took[to] = id; if (L.st[id] === 'out') { L.st[to] = 'out'; L.outAt[to] = Object.assign({}, L.outAt[id]); }
    L.st[id] = 'gone'; L.outAt[id] = { st: p.st, r: L.done + 1, k: L.n++, how: `left; ${sfNm(to)} took over` }; hsSay(`${sfNm(to)} takes over the place of ${sfNm(id)} in the League with half of the points (${h}).`, true);
  });
  // a tie is one weekend: for a driver who misses it the best driver who is out steps in
  hsKeys(p.st).forEach(k => ['a', 'b'].forEach(x => { const id = L.ko[k][x]; if (sfEntered(id)) return;
    if (k === 'F' && L.ko.BR) { const c = ['a', 'b'].map(y => L.ko.BR[y]).filter(sfEntered).sort((a, b) => L.seed.indexOf(a) - L.seed.indexOf(b))[0]; if (c) { L.ko.BR[L.ko.BR.a === c ? 'a' : 'b'] = id; L.ko.F[x] = c; L.sub.push([L.done + 1, id, c]); hsSay(`${sfNm(id)} can't race. ${sfNm(c)} steps into the Grand Final.`, true); return; } }
    const c = hsOrder().find(o => L.st[o] === 'out' && sfEntered(o) && !busy().includes(o)); if (!c) return; L.ko[k][x] = c; L.st[c] = 'in'; delete L.outAt[c]; if (!L.seed.includes(c)) L.seed.push(c); L.sub.push([L.done + 1, id, c]); hsSay(`${sfNm(id)} can't race. ${sfNm(c)} steps into the ${hsTieNm(k).toLowerCase()}.`, true); hsOut(id, p.st === 'F' ? 'SF' : p.st, `missed the ${hsTieNm(k).toLowerCase()}`);
  }));
  if (!L.now || L.now.r !== L.done + 1) L.now = hsPairs();
}

// ---------- on the screen ----------
const hsRec = id => { const T = G.duels.T[id]; return `${T.w}\u2060–\u2060${T.l}`; };
// a League table. cut: the line below the places that go on
function hsTabBox(ids, o = {}) {
  const L = G.duels, T = L.T, busy = hsKeys(hsP().st).flatMap(k => [L.ko[k].a, L.ko[k].b]);
  return pgBox(o.title || 'The League', pgTable([['#', 8, 'n'], ['Driver', 33], ['Last results', 20, 'ra hm'], ['Races', 13, 'ra'], ['Quali', 12, 'ra'], ['Pts', 14, 'ra']], ids.map((id, i) => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), cls: `${o.cut && i === o.cut ? 'cut' : ''} ${o.dim && !busy.includes(id) && L.outAt[id] ? 'gone' : ''}`, c: [i + (o.from || 1), pgDrv(G.drivers[id]), T[id].f.slice(-5).join(' '), hsRec(id), T[id].q, `<b>${T[id].p}</b>`] }))) + (o.note ? pgTx(o.note) : ''), o.sub || '', 'ws-pl');
}
const hsLeague = () => { const L = G.duels, lg = !L.seed.length; return hsTabBox(hsTable(), lg ? { cut: L.top, sub: `The top ${wpNum(L.top)} reach the playoffs`, note: 'Races: won and lost. Quali: duels won in qualifying. Level on points: races won, then the duel between the two.' } : { sub: 'Everybody races on for the places', dim: false, note: 'The playoffs decide the first places, the League all others.' }); };
// one duel of a round: who meets whom, and what came out of it (d: an entry of hist)
function hsDuBox(p, d) {
  const L = G.duels, [a, b, dbl] = p, tab = hsDuBox.tab || hsTable(), at = id => fiaOrd(tab.indexOf(id) + 1), x = (id, i) => d ? `<small>${i ? d.qb : d.qa}</small><small>${i ? d.gb : d.ga}</small><em>${i ? d.pb : d.pa}</em>` : `<small>${at(id)}, ${L.T[id].p} pts</small>`;
  return `<div class="hs-du ${dbl ? 'x2' : ''}">${sfTile(a, x(a, 0), d && d.pb > d.pa ? 'l' : '')}<em>${dbl ? '2x' : 'v'}</em>${sfTile(b, x(b, 1), d && d.pa > d.pb ? 'l' : '')}</div>`;
}
function hsDuels(H) {   // the duels of the round that has been run, or of the one to come
  const L = G.duels, N = L.now, tab = hsDuBox.tab = H ? null : hsTable(), P = H ? H.du.map(d => [d.a, d.b, d.dbl, d]) : N.P, T0 = tab || hsTable(), key = p => (p.some((id, i) => i < 2 && sfMine(id)) ? 0 : p[2] ? 100 : 200) + Math.min(T0.indexOf(p[0]), T0.indexOf(p[1])), bye = H ? H.bye : N.bye ? { id: N.bye } : null; if (!P.length && !bye) return '';
  const r = pgBox(L.seed.length && !(H && H.st === 'L') ? 'Duels for the places' : 'The duels', `<div class="hs-ds">${P.slice().sort((a, b) => key(a) - key(b)).map(p => hsDuBox(p, p[3])).join('')}${bye ? `<div class="hs-du">${sfTile(bye.id, H ? `<small>${bye.q}</small><small>${bye.g}</small><em>${bye.p}</em>` : `<small>${fiaOrd(T0.indexOf(bye.id) + 1)}, ${L.T[bye.id].p} pts</small>`)}<em>v</em><div class="ws-t e">The middle of the field</div></div>` : ''}</div>`, `Round ${H ? H.round : N.r}${H ? ': qualifying, race, points' : ''}`, 'ws-pl');
  hsDuBox.tab = null; return r;
}
const hsLeg = (T, d) => T.legs.map(l => `<small>${d === T.a ? l.a : l.b}</small>`).join('') + `<em>${T === G.duels.ko.F ? T.w === d ? 'Won' : '' : hsWins(T, d)}</em>`;
function hsBracket() {
  const L = G.duels, sts = ['R16', 'QF', 'SF', 'F'].slice(L.top === 16 ? 0 : L.top === 8 ? 1 : 2), col = st => `<div><h4>${HS_ST[st]}</h4><div>${HS_KEYS[st].map(k => sfTie(L.ko[k], hsTieNm(k), HS_FROM[k] && (st !== sts[0]) ? HS_FROM[k].map(x => `${k === 'BR' ? 'Loser' : 'Winner'} of ${hsTieNm(x).replace('Round of 16, tie', 'tie').toLowerCase()}`) : null, d => hsLeg(L.ko[k], d), k === 'F')).join('')}</div></div>`; return `<div class="ws-br n${sts.length}">${sts.map(col).join('')}</div>`;
}
const hsSteps = () => sfSteps(G.duels, st => HS_ST[st]);
const hsDrawHtml = () => { const D = G.duels.draw, sh = D.log.slice(0, D.shown), l = sh[sh.length - 1], done = new Set(sh.flatMap(p => p)); return `<p>${l ? `<b>${esc(sfNm(l[0]))}</b> races <b>${esc(sfNm(l[1]))}</b> in round 1.` : 'The better half of the field on paper is in pot 1. Every driver gets an opponent from pot 2, and never his team-mate.'}</p><div class="ws-pots" style="--n:2">${D.pots.map((p, i) => `<div><h5>Pot ${i + 1}</h5>${p.map(id => { const x = sh.find(q => q.includes(id)); return sfTile(id, x ? `<small>${esc(sfSur(x[1 - i]))}</small>` : '', done.has(id) ? 'l' : ''); }).join('')}</div>`).join('')}</div>${D.bye ? pgTx(`${esc(sfNm(D.bye))} has no opponent in round 1: the field is odd. He races the middle of the field.`) : ''}`; };
function hsPickHtml() {
  const L = G.duels, P = L.picks, me = hsPickNow(), mine = me && sfMine(me); return `<p>The top ${wpNum(P.ord.length)} choose their opponents, the League winner first.</p>${P.ord.map((id, i) => `<div class="sf-vs">${sfTile(id, `<small>${fiaOrd(i + 1)}</small>`)}<em>v</em>${P.ch[id] ? sfTile(P.ch[id], `<small>${fiaOrd(L.seed.indexOf(P.ch[id]) + 1)}</small>`) : `<div class="ws-t e">${id === me ? 'picks now' : 'Open'}</div>`}</div>`).join('')}${me ? `<h3>${mine ? `Your pick for ${esc(sfSur(me))}` : 'Still free'}</h3><p>His place in the League, and driver and car on paper.</p><div class="ws-opts">${hsPickOpts().map(id => sfTile(id, `<small>${fiaOrd(L.seed.indexOf(id) + 1)}, ${L.str[id].toFixed(0)}</small>`, '', mine ? `data-a="hspick" data-v="${id}"` : '')).join('')}</div>` : ''}`;
}
function hsTaskHtml(T) {
  const L = G.duels; if (T.t === 'draw') return `<h3>The draw of round 1</h3>${hsDrawHtml()}`; if (T.t === 'pick') return `<h3>The playoff draw</h3>${hsPickHtml()}`;
  const X = hsSession(T), K = L.ko[T.key], F = T.key === 'F', a = hsWins(K, K.a), b = hsWins(K, K.b), ld = a === b ? null : a > b ? K.a : K.b;
  const how = l => ({ Q: 'Qualifying', GP: 'Grand Prix' }[l.n] || 'Duel on the track');
  if (F) return `<h3>Grand Final</h3><p>An out lap, then ${wpNum(HS_FL)} timed laps in equal cars. The best average wins the title. Being ahead in qualifying and in the Grand Prix is worth a head start of ${HS_HS} second each.</p><div class="sf-vs">${X.ids.map(id => sfTile(id)).join('<em>v</em>')}</div>${K.legs.map(l => pgKv(how(l), l.w ? esc(sfSur(l.w)) : 'Nobody')).join('')}${pgKv('Head start', esc(hsStart(K)))}`;
  return `<h3>${hsTieNm(T.key)}: duel on the track</h3><p>${ld ? `${esc(sfNm(ld))} leads ${Math.max(a, b)}\u2060–\u2060${Math.min(a, b)}.` : `It is ${a}\u2060–\u2060${b}.`} An out lap, then ${wpNum(X.laps)} timed laps in their own cars. The best average wins the duel, and two wins take ${T.key === 'BR' ? 'third place' : 'the tie'}.</p><div class="sf-vs">${X.ids.map(id => sfTile(id, `<em>${hsWins(K, id)}</em>`)).join('<em>v</em>')}</div>${K.legs.map(l => pgKv(how(l), l.w ? esc(sfSur(l.w)) : 'Nobody')).join('')}`;
}
// the round in short: your drivers, the biggest win of the day, and what is next
function hsToday(H) {
  const L = G.duels, nx = L.plan[H.round], M = L.pool.filter(id => sfMine(id) && L.st[id] !== 'gone'), ties = H.st === 'L' ? [] : hsKeys(H.st).filter(k => L.ko[k].w);
  const res = id => { const d = H.du.find(x => x.a === id || x.b === id); if (!d) return H.bye && H.bye.id === id ? `<p>${esc(sfNm(id))} had no opponent and scores ${H.bye.p}.</p>` : ''; const me = d.a === id; return `<p>${esc(sfNm(id))} ${(me ? d.pa : d.pb) > (me ? d.pb : d.pa) ? 'beats' : (me ? d.pa : d.pb) < (me ? d.pb : d.pa) ? 'loses to' : 'draws with'} ${esc(sfNm(me ? d.b : d.a))}, ${me ? d.pa : d.pb} to ${me ? d.pb : d.pa}.</p>`; };
  return `<h3>${H.st === 'L' ? `League, race ${H.i + 1} of ${H.n}` : HS_ST[H.st]}</h3>${ties.map(k => sfTile(L.ko[k].w, `<small>${k === 'F' ? 'champion' : k === 'BR' ? 'third' : 'goes on'}</small>`)).join('')}${M.length ? `<h3>Your drivers</h3>${M.map(id => res(id) + pgKv(esc(sfNm(id)), esc(hsWhere(id)))).join('')}` : ''}${nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${nx.st === 'L' ? `League, race ${nx.i + 1} of ${nx.n}` : HS_ST[nx.st].toLowerCase()}.`)}` : ''}`;
}
const hsCrown = () => { const L = G.duels; return L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} is the Head to Head champion of ${G.year}</div>` : ''; };
function hsPageHtml() {
  const L = G.duels, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], ko = Object.keys(L.ko).length;
  const main = hsSteps() + hsCrown() + (ko ? hsBracket() : '') + (H ? hsDuels(H) : '') + hsLeague(), ses = H ? H.ses.slice().reverse().map(x => `<h3>${esc(x.n)}</h3>${x.rows[0] && x.rows[0].avg != null ? sfSess(x.rows) : x.rows.map((r, i) => sfTile(r.id, i ? '' : '<em>Won</em>', i ? 'l' : 'w')).join('')}`).join('') : '';
  const side = (T ? hsTaskHtml(T) : H ? hsToday(H) : '') + (H ? sfFeed(L, 12, H.round) : '') + ses, sp = '<span class="sp"></span>', skip = sfBt('hsskip', 'Skip to the end of the round'), mine = T && T.t === 'pick' && hsPickNow() && sfMine(hsPickNow());
  const foot = !T ? '' : T.t === 'draw' ? sp + sfBt('hsdraw', 'Draw the rest', 'data-v="all"') + sfBt('hsdraw', 'Draw the next duel', SF_PRI) : T.t === 'pick' ? sp + skip + sfBt('hspickai', mine ? 'Let the AI pick' : 'Show the next pick', mine ? '' : SF_PRI) : sp + skip + sfBt('hsrun', 'Simulate it', 'data-v="sim"') + sfBt('hsrun', 'Watch it', SF_PRI);
  return { main, side, foot };
}
A.hsdraw = el => { if (!hsL()) return; if (el && el.dataset.v === 'all') hsDrawAll(); else hsDraw1(); sfDraw(); };
A.hspick = el => { const me = hsL() && hsPickNow(); if (!me || !sfMine(me)) return; hsPick(el.dataset.v); sfDraw(); };
A.hspickai = () => { if (!hsL() || !hsPickNow()) return; hsPickAi(); sfDraw(); };
A.hsrun = el => { const sim = el && el.dataset.v === 'sim'; hsRunTask(sim); if (sim) sfDraw(); };
A.hsskip = () => { hsAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
let HS_RN = null;
function hsRulesHtml() {
  const L = hsL(), N = G.cal.length, n = L ? L.pool.length : (HS_RN && HS_RN[0] === G.year + ':' + N ? HS_RN : HS_RN = [G.year + ':' + N, sfRegulars().length])[1], S = hsShape(N, n, G.year), g = S.plan.filter(p => p.st === 'L').length;
  const li = [`<b>The League, rounds 1 to ${g}.</b> Every regular driver of ${G.year} (${n}) meets one opponent per race: 1 point for being ahead in qualifying, 2 for the Grand Prix. If both retire, nobody gets the 2 points. Drivers who race less than half of the season are guests.`,
    '<b>Who meets whom.</b> Round 1 is drawn. After that, neighbours in the table meet. Nobody meets the same driver again soon, and team-mates only meet if there is nobody else.',
    n % 2 ? '<b>No opponent.</b> The field is odd, so one driver a round races the middle of the field: he scores for being in the top half.' : '',
    g > 1 ? `<b>Call-out.</b> ${S.co > 1 ? `${wpNum(S.co).replace(/^./, c => c.toUpperCase())} times` : 'Once'} in the League a driver can call out a rival up to ${wpNum(HS_UP)} places above him, until qualifying starts. The duel counts double for both.` : '',
    `<b>The playoffs, rounds ${g + 1} to ${N}.</b> The top ${wpNum(S.top)} of the League go on, and the top ${wpNum(S.top / 2)} pick their first opponents, the League winner first.`,
    `<b>A tie is best of three.</b> Qualifying, the Grand Prix, and if nobody has won both, a duel on the track after the race: an out lap and ${wpNum(HS_DL)} timed laps, the best average wins. In a race that both don’t finish nobody wins, and a duel takes its place. The semifinal losers race for third place.`,
    `<b>Grand Final, round ${N}.</b> It always goes to the track after the Grand Prix: ${wpNum(HS_FL)} timed laps in equal cars. Being ahead in qualifying and in the Grand Prix is worth a head start of ${HS_HS} second each.`, '<b>Everybody else</b> races on in the League for the places below.', 'The constructors score their normal points. The 107% rule is off, the grid limit stays, and there are no team orders between drivers who meet each other.'];
  return `<ul class="lm-rules tb-rules">${li.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function hsHQ() {
  const L = hsInit(); if (!L) return '<p>Head to Head is not running this season.</p>'; const T = L.todo[0], dr = T && T.t === 'draw', H = L.open || L.hist[L.hist.length - 1];
  return `${hsSteps()}${hsCrown()}${dr ? `<div class="ws-dr"><div class="sf-sw"><p>The draw decides who meets whom in round 1. If the weekend starts first, the rest is drawn by itself.</p>${pgBts([pgBt('Draw the next duel', 'hsdraw', {}, { cls: 'red' }), pgBt('Draw the rest', 'hsdraw', { v: 'all' })])}</div>${hsDrawHtml()}</div>` : ''}${Object.keys(L.ko).length ? hsBracket() : ''}${hsLeague()}${H ? hsDuels(H) : ''}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(L, 14)}` : ''}<h3 class="grp-h">Rules</h3>${hsRulesHtml()}`;
}
// where a driver stands, in a few words
function hsWhere(id) {
  const L = G.duels; if (L.fin && L.fin.includes(id)) return ['Champion', 'Second', 'Third', 'Fourth'][L.fin.indexOf(id)]; if (L.st[id] === 'gone') return 'Left'; if (!L.T[id]) return 'Guest';
  const k = hsKeys(hsP().st).find(x => [L.ko[x].a, L.ko[x].b].includes(id)); if (k && !L.fin) return k === 'F' ? 'Grand Final' : k === 'BR' ? 'For third place' : { R: 'Round of 16', Q: 'Quarterfinal', S: 'Semifinal' }[k[0]]; const i = hsTable().indexOf(id); return `${fiaOrd(i + 1)} in the League, ${L.T[id].p} pts`;
}
function hsHeadline() {
  const L = G.duels, st = hsP().st; if (L.done < G.results.length) return null; if (L.fin) return { ic: '⚔️', title: `${sfNm(L.fin[0])} is the Head to Head champion!`, text: `He beat ${sfNm(L.fin[1])} in the Grand Final.`, hot: true };
  if (st === 'L') { const T = hsTable(), c = T[L.top - 1], n = T[L.top]; return { ic: '⚔️', title: `Head to Head: ${sfNm(T[0])} leads the League`, text: `${L.T[T[0]].p} points, ${L.T[T[1]].p} for ${sfNm(T[1])}. ${sfNm(c)} holds the last playoff place, ${L.T[c].p - L.T[n].p ? `${L.T[c].p - L.T[n].p} ahead of` : 'level with'} ${sfNm(n)}.`, hot: true }; }
  return { ic: '⚔️', title: `Head to Head: ${st === 'F' ? `${sfSur(L.ko.F.a)} against ${sfSur(L.ko.F.b)} for the title` : `the ${HS_ST[st].toLowerCase()}`}`, text: `${hsKeys(st).map(k => `${sfSur(L.ko[k].a)} against ${sfSur(L.ko[k].b)}`).join(', ')}.`, hot: true };
}

// ---------- the weekend page and the live board ----------
const hsVs = id => { const L = G.duels, k = hsKeys(hsP().st).find(x => [L.ko[x].a, L.ko[x].b].includes(id)); if (k) return L.ko[k].a === id ? L.ko[k].b : L.ko[k].a; const p = hsPairOf(id); return p ? p.find((x, i) => i < 2 && x !== id) : null; };
// your drivers: whom they meet, and the Call-out
function hsMineHtml() {
  const L = G.duels, M = L.pool.filter(id => sfMine(id) && sfEntered(id) && L.T[id] && L.st[id] !== 'gone'); if (!M.length) return ''; const tab = hsTable().filter(sfEntered), sh = id => hsWhere(id).replace(' in the League', '');
  return M.map(id => { const o = hsVs(id), p = hsPairOf(id), lg = hsP().st === 'L', left = L.co - L.T[id].co, can = hsCanCall(id);
    return pgBox(esc(sfNm(id)), `${o ? `<div class="hs-du ${p && p[2] ? 'x2' : ''}">${sfTile(id, `<small>${sh(id)}</small>`)}<em>${p && p[2] ? '2x' : 'v'}</em>${sfTile(o, `<small>${sh(o)}</small>`)}</div>` : pgTx('He has no opponent this time and races the middle of the field.')}${!lg ? '' : p && p[2] ? pgTx(`${p[2] === id ? 'He called out his opponent.' : `${esc(sfNm(o))} called him out.`} The duel counts double.`) : can ? pgTx(`Call-out: pick a rival up to ${wpNum(HS_UP)} places above him, and the duel counts double for both. He has ${left > 1 ? wpNum(left) + ' Call-outs' : 'one Call-out'} left. You can do it until qualifying starts.`) + `<div class="ws-opts">${hsTargets(id, tab, L.now.P).map(t => sfTile(t, `<small>${sh(t)}</small>`, '', `data-a="hscall" data-d="${id}" data-v="${t}"`)).join('')}</div>` : L.done && left > 0 && sfBefore() ? pgTx('Nobody within reach can be called out this time.') : ''}`, lg && !can && L.done ? left > 0 ? `Call-outs left: ${left}` : 'No Call-out left' : '', 'ws-pl'); }).join('');
}
WKF.hs = {
  on: () => !!(WK && WK.hs && hsL()), name: 'Head to Head', tab: 'Head to Head', html: () => { const L = G.duels; return hsSteps() + (Object.keys(L.ko).length ? hsBracket() : '') + (WK.stage !== 'results' ? hsMineHtml() : '') + (L.now ? hsDuels() : L.hist.length ? hsDuels(L.open || L.hist[L.hist.length - 1]) : '') + hsLeague(); },
  next() {
    if (!['fp', 'grid'].includes(WK.stage) || WK.stage === 'fp' && WK.session > 1) return null; const f = WKF.hs.next; let x; WKF.hs.next = null; try { x = wpNow(); } finally { WKF.hs.next = f; } if (!x || !x.text) return x; const L = G.duels, p = hsP(), my = L.pool.filter(id => sfMine(id) && sfEntered(id) && L.T[id]);
    const vs = my.map(id => [id, hsVs(id)]).filter((v, i, V) => v[1] && !(L.ko.F && L.ko.F.a === v[0] || L.ko.F && L.ko.F.b === v[0]) && !V.slice(0, i).some(w => w[1] === v[0])).map(([id, o]) => `${esc(sfNm(id))} races ${esc(sfNm(o))}${(hsPairOf(id) || [])[2] ? ' for double points' : ''}`), can = my.filter(hsCanCall);
    x.text = x.text.slice(0, 1).concat(`${p.st === 'L' ? `Race ${p.i + 1} of ${p.n} in the League.` : p.st === 'F' ? `${esc(sfNm(L.ko.F.a))} and ${esc(sfNm(L.ko.F.b))} race for the title. Qualifying and the Grand Prix are worth ${HS_HS} second each in their duel after the race.` : `${HS_ST[p.st]}: qualifying is the first duel of every tie, the Grand Prix the second.`}${vs.length ? ' ' + vs.join('. ') + '.' : ''}${can.length ? ` ${sfList(can.map(id => esc(sfSur(id))))} can still call out a rival on the Head to Head page.` : ''}`); return x;
  }
};
function hsBoard(R) {
  const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = hsL(); if (!el || !L || !L.now) return; const run = R.order(), M = new Map(run.map((c, i) => [c.d.id, { pos: c.out ? 900 : i + 1, out: !!c.out }])), at = new Map(run.map((c, i) => [c.d.id, [c, i]])), Q = sfQuali({ round: WK.round + 1, rows: [] }), hd = (t, x = '') => `<tr class="sf-h"><td colspan="4"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</td></tr>`;
  const row = (id, i, a, b) => { const x = at.get(id); return x ? `${s5Tr(x[0])}${s5Drv(x[0], i)}<td>${x[0].out ? 'Out' : 'P' + (x[1] + 1)}</td><td>${a}</td><td><b>${b}</b></td></tr>` : `<tr class="out"><td class="d"><div><b>${i + 1}</b><i style="background:${sfTeam(id).color}"></i><span>${esc(sfCd(id))}</span></div></td><td>Away</td><td>${a}</td><td><b>${b}</b></td></tr>`; };
  let h = ''; hsKeys(hsP().st).sort((a, b) => (a === 'F' ? -1 : 0) - (b === 'F' ? -1 : 0)).forEach(k => { const T = L.ko[k], q = sfBeat(Q, T.a, T.b), g = sfBeat(M, T.a, T.b), w = s => (q === s ? 1 : 0) + (g === s ? 1 : 0); h += hd(hsTieNm(k), k === 'F' ? 'seconds of head start in the duel' : w(1) < 2 && w(-1) < 2 ? 'a duel would decide it' : ''); [[T.a, 1], [T.b, -1]].sort((x, y) => w(y[1]) - w(x[1]) || y[1] * g - x[1] * g).forEach(([id, s], i) => { h += row(id, i, q === s ? 1 : 0, w(s)); }); });
  const T0 = hsTable(), ky = p => (p.some((id, i) => i < 2 && sfMine(id)) ? 0 : 100) + Math.min(T0.indexOf(p[0]), T0.indexOf(p[1]));
  L.now.P.slice().sort((a, b) => ky(a) - ky(b)).forEach(([a, b, dbl]) => { const k = dbl ? 2 : 1, q = sfBeat(Q, a, b), g = sfBeat(M, a, b), pt = s => (q === s ? k : 0) + (g === s ? 2 * k : 0); h += hd(`${esc(sfSur(a))} v ${esc(sfSur(b))}`, dbl ? 'Call-out, counts double' : ''); [[a, 1], [b, -1]].sort((x, y) => pt(y[1]) - pt(x[1]) || y[1] * g - x[1] * g).forEach(([id, s], i) => { h += row(id, i, q === s ? k : 0, pt(s)); }); });
  if (L.now.bye) { const id = L.now.bye, q = Q.has(id) && Q.get(id).pos <= Q.size / 2 ? 1 : 0, r = M.get(id); h += hd(`${esc(sfSur(id))} v the middle of the field`) + row(id, 0, q, q + (r && !r.out && r.pos <= M.size / 2 ? 2 : 0)); }
  setHtml(el, `<table class="s5t"><thead><tr><th>Driver</th><th>Race</th><th>Quali</th><th>If it ends now</th></tr></thead><tbody>${h}</tbody></table>`);
}

// ---------- the FIA papers ----------
function hsDocs(add) {
  const L = hsL(), r = WK.round + 1, H = L.hist.find(h => h.round === r), N = L.now, sat = docSched(WK).race[0] - 1;
  if (r === 1 && L.draw.shown >= L.draw.log.length) add('hsdraw', 'Draw of Round 1', 'Decision', 0, 600, ['POT 1 DRIVER', 'VS', 'POT 2 DRIVER'], L.draw.log.map(p => [sfNm(p[0]), 'v', sfNm(p[1])]), ['Pots by driver and car on paper. Drivers who race less than half of the season take part as guests, outside the League.']);
  if (N && N.r === r && !sfBefore()) add('hsdu', `Duels of Round ${r}`, 'Decision', sat, 480, ['DRIVER', 'VS', 'OTHER DRIVER', 'NOTE'], hsKeys(hsP().st).map(k => [sfNm(L.ko[k].a), 'v', sfNm(L.ko[k].b), hsTieNm(k)]).concat(N.P.map(p => [sfNm(p[0]), 'v', sfNm(p[1]), p[2] ? `Call-out by ${sfNm(p[2])}` : '-'])).concat(N.bye ? [[sfNm(N.bye), 'v', 'The middle of the field', '-']] : []), ['1 point for qualifying, 2 for the Grand Prix. A Call-out counts double.']);
  if (!H || L.open) return;
  H.ses.forEach((x, i) => add('hsses' + i, `${x.n} Classification`, 'Timing Sheet', null, 150 + i * 14, ['POS', 'DRIVER', 'AVERAGE', 'LAPS'], x.rows.map((q, j) => [j + 1, sfNm(q.id), q.avg != null ? fmtTime(q.avg) : '-', q.cnt]), [/^Grand/.test(x.n) ? 'An out lap, then timed laps. The best average wins. The averages include the head start.' : 'An out lap, then timed laps. The best average wins.']));
  add('hsres', `Results of the Duels, Round ${r}`, 'Championship Points', null, 185, ['DRIVER', 'QUALI', 'RACE', 'RESULT', 'OTHER DRIVER', 'QUALI', 'RACE'], H.du.map(d => [sfNm(d.a), d.qa, d.ga, `${d.pa}-${d.pb}`, sfNm(d.b), d.qb, d.gb]), ['If both drivers retire, nobody gets the 2 points of the Grand Prix.']);
  add('hstab', `League Table after Round ${r}`, 'Championship Points', null, 190, ['POS', 'DRIVER', 'RACES WON', 'LOST', 'QUALI WON', 'POINTS'], hsTable().map((id, i) => [i + 1, sfNm(id), L.T[id].w, L.T[id].l, L.T[id].q, L.T[id].p]), [L.seed.length ? 'The playoffs decide the first places, the League all others.' : `The top ${wpNum(L.top)} reach the playoffs.`]);
  if (Object.keys(L.ko).length) add('hsko', 'Playoff Ties', 'Championship Points', null, 205, ['TIE', 'DRIVER', 'OTHER DRIVER', 'WINS', 'WINNER'], ['R16', 'QF', 'SF', 'F'].flatMap(hsKeys).map(k => { const T = L.ko[k]; return [hsTieNm(k), sfNm(T.a), sfNm(T.b), T.legs.length ? `${hsWins(T, T.a)}-${hsWins(T, T.b)}` : '-', T.w ? sfNm(T.w) : '-']; }), L.fin ? [`${sfNm(L.fin[0])} is the World Champion of ${G.year}.`] : ['Best of three: qualifying, the Grand Prix, and a duel on the track if it is needed. The Grand Final always goes to the track.']);
}

SF.hs = {
  k: 'hs', name: 'Head to Head', short: 'Head to Head', col: 'League', the: 'the Head to Head League', on: hsOn, st: hsL, raw: G0 => G0.duels, init: hsInit, where: hsWhere, card: id => hsWhere(id).replace(/^.* in the League, /, ''), sub: L => `${L.pool.filter(id => L.st[id] !== 'gone').length} drivers, the top ${L.top} reach the playoffs`,
  how: (L, id, i) => ['Won the Grand Final', 'Lost the Grand Final', 'Won the race for third', 'Lost the race for third'][i] || (L.outAt[id] ? L.outAt[id].st === 'L' ? 'League' : HS_ST[L.outAt[id].st] : ''),
  open: hsOpenRound, pending: hsPending, auto: hsAuto, page: hsPageHtml, done: hsDone, go: () => hsL().open ? 'Back to Head to Head' : 'To the duels', headline: hsHeadline, order: hsOrder, weekend: hsWeekend, board: hsBoard, docs: hsDocs, hq: hsHQ,
  noTO: () => { const L = G.duels; return hsKeys(hsP().st).map(k => [L.ko[k].a, L.ko[k].b]).concat(L.now ? L.now.P.map(p => p.slice(0, 2)) : []); }
};
sfPlanner({ k: 'hs', ic: 'duel', name: 'Head to Head Season', text: 'A league of duels, then playoffs for the title.', tab: 'duels', min: 4, init: hsInit, more: hsRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = hsL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i]; return { k: 'hs', ic: '⚔️', s: p.st === 'L' ? 'L' + (p.i + 1) : p.st === 'F' ? 'FINAL' : p.st, l: `Head to Head, ${p.st === 'L' ? `League race ${p.i + 1} of ${p.n}` : HS_ST[p.st].toLowerCase()}` }; }; })(rdFmt);
