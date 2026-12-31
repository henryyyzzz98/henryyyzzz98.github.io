// ===================== World Cup Season (a season format, switched on in the Season Planner) =====================
// Groups first, then knockouts, over the whole calendar. Every Grand Prix is a match day; the pages, the sessions on the track and the
// planner are in sfkit.js. Regulars (at least half of the season's races) are drawn into groups from pots, other drivers are guests.
//   11-14 drivers: 2 groups, the top 2 go to the semifinals · fewer than 14 rounds: 4 groups, the top 2 go to the quarterfinals
//   from 14 rounds: 4 groups (top 3) or, with 24 drivers and more, 6 groups (top 2), then 3 new groups of 4: the top 2 and two best thirds
// A group of n: n+1, n-1, n-2 … 1 for its cars at the flag, 0 for a retirement. After a group stage the weakest driver who got through
// defends his place in the Last Chance Qualifier. The best half pick their opponents. A tie takes one or two races; level: a duel on the
// track. The last race: the bronze duel and the Grand Final in equal cars. Knocked-out drivers play on in the Plate.
const WS_ST = { G1: 'First groups', G2: 'Second groups', QF: 'Quarterfinals', SF: 'Semifinals', F: 'Final' }, WS_RK = { G1: 0, G2: 1, QF: 2, SF: 3, F: 4 }, WS_GL = 'ABCDEF', WS_LCQ = 8, WS_DL = 10;
const WS_QF = ['QF1', 'QF3', 'QF4', 'QF2'], WS_FROM = { SF1: ['QF1', 'QF2'], SF2: ['QF3', 'QF4'], F: ['SF1', 'SF2'], BR: ['SF1', 'SF2'] };   // who picks first plays QF1; 1 and 4 are in one half, 2 and 3 in the other
const wsOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.ws === G0.year), wsL = () => wsOn() && G.cup && G.cup.year === G.year ? G.cup : null;
const wsStName = (L, st) => st === 'G1' && !L.g2 ? 'Group stage' : WS_ST[st];

// ---------- the plan of the season ----------
function wsShape(N, n) {   // N rounds, n drivers in the draw
  const two = n < 15, K = two || N < 12 ? 3 : 5, g = Math.max(1, N - K), g2 = !two && g >= 9 ? g - Math.ceil(g * 0.55) : 0, out = [], add = (st, k) => { for (let i = 0; i < k; i++) out.push({ st, i, n: k, last: i === k - 1 }); };
  add('G1', g - g2); add('G2', g2); if (!two) add('QF', K === 5 ? 2 : 1); add('SF', two || K === 5 ? 2 : 1); add('F', 1); return { plan: out, k: two ? 2 : g2 && n >= 24 ? 6 : 4, g2: g2 > 0, two };
}
function wsInit() {
  if (!wsOn()) return null; if (wsL()) return G.cup; let pool = sfRegulars(); if (pool.length < 8) pool = Object.values(G.drivers).filter(d => d.team && !d.retired).map(d => d.id);
  const S = wsShape(G.cal.length, pool.length); pool.sort((a, b) => sfStr(b) - sfStr(a));
  const L = G.cup = { v: 1, year: G.year, plan: S.plan, k: S.k, g2: S.g2, two: S.two, pool, str: Object.fromEntries(pool.map(id => [id, Math.round(sfStr(id) * 10) / 10])), st: {}, outAt: {}, n: 0, draw: {}, grp: {}, day: { G1: [], G2: [] }, PL: {}, lcq: {}, picks: null, ko: {}, seed: [], took: {}, sub: [], todo: [{ t: 'draw', s: 'G1' }], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(id => { L.st[id] = 'in'; }); wsMakeDraw('G1', pool, S.k); return L;
}
// the pots, best first, and where every ball goes: team-mates (and, in the second draw, drivers who have already met) are kept apart as far as possible
function wsMakeDraw(s, ids, k) {
  const L = G.cup, gr = Array.from({ length: k }, () => []), pots = [], log = [], old = id => s === 'G2' ? L.grp.G1.findIndex(g => g.includes(id)) : -1;
  for (let i = 0; i < ids.length; i += k) pots.push(ids.slice(i, i + k));
  pots.forEach((pot, p) => {
    let best = null; for (let t = 0; t < 200 && !(best && !best.c); t++) { const at = wcShuf(gr.map((_, i) => i)).slice(0, pot.length); let c = 0; pot.forEach((id, i) => gr[at[i]].forEach(o => { if (sfTeam(o).id === sfTeam(id).id) c += 2; if (s === 'G2' && old(o) === old(id)) c += 1; })); if (!best || c < best.c) best = { c, at }; }
    pot.forEach((id, i) => gr[best.at[i]].push(id)); wcShuf(pot.map((_, i) => i)).forEach(i => log.push({ id: pot[i], g: best.at[i], p }));
  });
  L.draw[s] = { pots, log, shown: 0 }; L.grp[s] = gr;
}
const wsP = () => { const L = G.cup; return L.plan[Math.min(L.done, L.plan.length - 1)]; };   // what the round to settle, or the next one, is
const wsSay = (s, big) => { const L = G.cup; L.ev.push({ r: L.open ? L.open.round : L.done || L.n ? Math.min(G.cal.length, L.done + 1) : 0, s }); L.ev[L.ev.length - 1].s = s = s.replace(/\.\.(?= |$)/g, '.'); if (L.ev.length > 160) L.ev.shift(); if (big) news(G, '🏆 ' + s); };

// ---------- the groups ----------
const wsDayPts = (M, g) => { const o = g.filter(id => M.has(id) && !M.get(id).out).sort((a, b) => M.get(a).pos - M.get(b).pos); return Object.fromEntries(o.map((id, i) => { const k = o.findIndex(x => M.get(x).pos === M.get(id).pos); return [id, [wcPts(g.length, k + 1), k + 1, M.get(id).pos]]; })); };
// a table: points, then match days won, then the best place in a race, then the strength in the draw. extra: a match day that is not settled yet
function wsTable(s, g, extra) {
  const L = G.cup, days = L.day[s].concat(extra ? [extra] : []);
  return L.grp[s][g].map(id => { const D = days.map(d => d[id]).filter(Boolean), base = (L.half || {})[s + id] || 0; return { id, g, pts: base + D.reduce((a, d) => a + d[0], 0), w: D.filter(d => d[1] === 1).length, best: Math.min(99, ...D.map(d => d[2])), form: days.map(d => d[id] ? d[id][1] : 0) }; })
    .sort((a, b) => b.pts - a.pts || b.w - a.w || a.best - b.best || L.str[b.id] - L.str[a.id]);
}
const wsShare = (s, r) => r.pts / Math.max(1, (G.cup.grp[s][r.g].length + 1) * Math.max(1, G.cup.day[s].length));   // groups of different sizes: the share of all the points on offer
// who is through after a stage, best first, and the best of the others in every group
function wsThrough(s, extra) {
  const L = G.cup, T = L.grp[s].map((_, g) => wsTable(s, g, extra)), k = s === 'G2' ? 2 : L.g2 ? L.k === 6 ? 2 : 3 : 2, at = (i) => T.map(t => t[i]).filter(Boolean).sort((a, b) => wsShare(s, b) - wsShare(s, a) || b.w - a.w || a.best - b.best || L.str[b.id] - L.str[a.id]);
  const inn = []; for (let i = 0; i < k; i++) inn.push(...at(i)); if (s === 'G2') inn.push(...at(2).slice(0, 2));
  const ids = inn.map(r => r.id), rest = []; for (let i = 0; i < 40; i++) rest.push(...at(i).filter(r => !ids.includes(r.id)));
  return { ids, next: T.map(t => (t.find(r => !ids.includes(r.id)) || {}).id).filter(Boolean).sort((a, b) => rest.findIndex(r => r.id === a) - rest.findIndex(r => r.id === b)), rest: rest.map(r => r.id) };
}
// out: later is better; in the same stage the Plate decides
function wsOut(id, st, how) { const L = G.cup; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { st, r: L.done + 1, k: L.n++, how }; L.PL[id] = 0; if (L.open) L.open.out.push(id); }
const wsOuts = () => { const L = G.cup, o = id => L.outAt[id]; return L.pool.filter(id => L.st[id] === 'out').sort((a, b) => WS_RK[o(b).st] - WS_RK[o(a).st] || L.PL[b] - L.PL[a] || o(a).k - o(b).k); };
const wsPlate = () => { const L = G.cup, o = id => L.outAt[id]; return wsOuts().sort((a, b) => L.PL[b] - L.PL[a] || o(b).r - o(a).r || o(a).k - o(b).k); };   // by Plate points alone: who leads it
// the order of the season
function wsOrder() {
  const L = G.cup, fin = L.fin || [], s = wsP().st, gone = L.pool.filter(id => L.st[id] === 'gone').sort((a, b) => L.outAt[b].k - L.outAt[a].k); let inn = L.pool.filter(id => L.st[id] === 'in' && !fin.includes(id));
  if (L.grp[s] && !(L.todo[0] && L.todo[0].t === 'pick')) { const T = wsThrough(s), a = T.ids.concat(T.rest); inn.sort((x, y) => a.indexOf(x) - a.indexOf(y)); }
  else { const f = L.ko.F && !fin.length ? [L.ko.F.a, L.ko.F.b] : [], v = id => (f.includes(id) ? 0 : 100) + L.seed.indexOf(id); inn.sort((x, y) => v(x) - v(y)); }
  return fin.concat(inn, wsOuts().filter(id => !fin.includes(id)), gone);
}

// ---------- after the race ----------
const wsPending = () => { const L = wsL(); return !!L && (L.open || (G.results || []).length > L.done); };
function wsOpenRound() {
  const L = wsL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } wsDrawAll();
  const p = L.plan[L.done], s = sfRes(L.done + 1), M = sfRows(s ? s.rows : []), st = p.st, H = L.open = { round: L.done + 1, st, i: p.i, n: p.n, pts: {}, out: [], ses: [], line: Object.fromEntries((s ? s.rows : []).map(r => [r.id, r.team])) };
  // the Plate: everybody who is already out, by the same points as in a group
  const pl = wsOuts().filter(id => M.has(id)), pd = wsDayPts(M, pl); pl.forEach(id => { const v = (pd[id] || [0])[0]; L.PL[id] += v; H.pts[id] = v; }); H.pl = pd;
  if (L.grp[st]) {
    const day = {}; L.grp[st].forEach(g => { Object.assign(day, wsDayPts(M, g)); g.forEach(id => { if (M.has(id)) H.pts[id] = (day[id] || [0])[0]; }); }); L.day[st].push(day);
    L.grp[st].forEach((g, i) => { const w = g.find(id => day[id] && day[id][1] === 1); if (w && p.n - p.i <= 2) { const T = wsTable(st, i); wsSay(`Group ${WS_GL[i]}: ${sfNm(w)} wins match day ${p.i + 1}. ${sfNm(T[0].id)} leads with ${T[0].pts} points.`); } });
    if (p.last) { const T = wsThrough(st), d = T.ids[T.ids.length - 1], wild = st === 'G2' ? wsPlate()[0] : null, C = T.next.concat(wild ? [wild] : []).filter((id, i, a) => sfFit(id) && a.indexOf(id) === i); L.todo.push({ t: 'lcq', s: st, d, ids: C, wild: wild && C.includes(wild) ? wild : null }); }
  } else if (st === 'F') {
    const [a, b] = [L.ko.F.a, L.ko.F.b], w = sfBeat(M, a, b); L.ko.F.gp = w > 0 ? a : w < 0 ? b : null; if (L.ko.BR) L.todo.push({ t: 'duel', key: 'BR' }); L.todo.push({ t: 'duel', key: 'F' });
  } else wsKeys(st).forEach(key => {
    const T = L.ko[key]; if (T.w) return; const w = sfBeat(M, T.a, T.b), id = w > 0 ? T.a : w < 0 ? T.b : null, x = d => { const r = M.get(d); return !r ? 'DNS' : r.out ? 'Out' : 'P' + r.pos; }; T.legs.push({ r: H.round, w: id, a: x(T.a), b: x(T.b) }); [T.a, T.b].forEach(d => { H.pts[d] = d === id ? 1 : 0; });
    if (!p.last) return; const n = d => T.legs.filter(l => l.w === d).length, d = n(T.a) - n(T.b); if (d) wsTieEnd(key, d > 0 ? T.a : T.b); else L.todo.push({ t: 'duel', key });
  });
  wsNext();
}
const wsKeys = st => st === 'QF' ? ['QF1', 'QF2', 'QF3', 'QF4'].filter(k => G.cup.ko[k]) : st === 'SF' ? ['SF1', 'SF2'] : ['BR', 'F'].filter(k => G.cup.ko[k]);
const wsTieNm = k => ({ QF: 'Quarterfinal ', SF: 'Semifinal ' })[k.slice(0, 2)] ? ({ QF: 'Quarterfinal ', SF: 'Semifinal ' })[k.slice(0, 2)] + k[2] : k === 'BR' ? 'Bronze duel' : 'Grand Final';
function wsTieEnd(key, w, how) { const L = G.cup, T = L.ko[key], l = w === T.a ? T.b : T.a, n = d => T.legs.filter(x => x.w === d).length; T.w = w; T.l = l; if (how) T.how = how; if (!/^(F|BR)$/.test(key)) wsSay(`${wsTieNm(key)}: ${sfNm(w)} beats ${sfNm(l)}${T.duel ? ' in a duel on the track' : how ? ` (${how})` : T.legs.length > 1 ? ` ${n(w)}\u2060–\u2060${n(l)}` : ''}.`, true); }
// what follows by itself: a session nobody has to drive, the next stage, the end of the round
function wsNext() {
  const L = G.cup; let g = 0;
  while (g++ < 30) {
    const T = L.todo[0]; if (!T) break;
    if (T.t === 'lcq') { const def = sfFit(T.d), n = T.ids.length; if (n > (def ? 0 : 1)) return; wsLcqEnd(T, def || !n ? T.d : T.ids[0], null); continue; }
    if (T.t === 'duel') { const K = L.ko[T.key], f = [K.a, K.b].map(sfFit); if (f[0] && f[1]) return; const w = f[0] === f[1] ? (L.str[K.a] >= L.str[K.b] ? K.a : K.b) : f[0] ? K.a : K.b; L.todo.shift(); wsDuelEnd(T.key, w, null, 'the other driver could not race'); continue; }
    if (T.t === 'draw') return; if (T.t === 'pick') { if (wsPickNow()) return; L.todo.shift(); continue; } L.todo.shift();
  }
  if (L.todo.length || !L.open) return; const H = L.open, st = H.st, p = L.plan[L.done];
  if (p.last && st === 'QF' && !L.ko.SF1) { wsStage('SF'); } else if (p.last && st === 'SF' && !L.ko.F) { wsStage('F'); }
  H.P = wsSnap(); H.ord = wsOrder(); L.hist.push(H); L.open = null; L.done = H.round;
}
// the drivers of the next round of ties
function wsStage(st) {
  const L = G.cup;
  if (st === 'SF') wsKeys('QF').forEach(k => wsOut(L.ko[k].l, 'QF', `lost to ${sfNm(L.ko[k].w)}`));
  (st === 'SF' ? ['SF1', 'SF2'] : ['BR', 'F']).forEach(key => { const [x, y] = WS_FROM[key].map(k => L.ko[k][key === 'BR' ? 'l' : 'w']), o = [x, y].sort((a, b) => L.seed.indexOf(a) - L.seed.indexOf(b)); L.ko[key] = { a: o[0], b: o[1], legs: [] }; });
  wsSay(st === 'SF' ? `The semifinals: ${['SF1', 'SF2'].map(k => `${sfNm(L.ko[k].a)} against ${sfNm(L.ko[k].b)}`).join(', and ')}.` : `${sfNm(L.ko.F.a)} and ${sfNm(L.ko.F.b)} race for the World Cup. ${sfNm(L.ko.BR.a)} and ${sfNm(L.ko.BR.b)} race for third place.`, true);
}
// the points everyone has in what he is playing now (ties: races won)
function wsSnap() { const L = G.cup, s = wsP().st, o = {}; if (L.grp[s]) L.grp[s].forEach((_, g) => wsTable(s, g).forEach(r => { o[r.id] = r.pts; })); else wsKeys(s).forEach(k => { const T = L.ko[k]; [T.a, T.b].forEach(d => { o[d] = T.legs.filter(l => l.w === d).length; }); }); wsOuts().forEach(id => { o[id] = L.PL[id]; }); return o; }

// ---------- the Last Chance Qualifier ----------
function wsLcqEnd(T, w, rows) {
  const L = G.cup, s = T.s, R = wsThrough(s), swap = w !== T.d; L.lcq[s] = { d: T.d, ids: T.ids, w, rows, wild: T.wild }; L.todo.shift(); if (L.open && rows) L.open.ses.push({ n: 'Last Chance Qualifier', rows });
  const q = R.ids.filter(id => id !== T.d).concat(w), ord = rows ? rows.map(r => r.id) : T.ids; if (T.wild === w && L.st[w] === 'out') { L.st[w] = 'in'; delete L.outAt[w]; }
  wsSay(rows ? swap ? `Last Chance Qualifier: ${sfNm(w)} takes the place of ${sfNm(T.d)}${w === T.wild ? ' and is back in the Cup' : ''}.` : `Last Chance Qualifier: ${sfNm(w)} defends his place.` : swap ? `${sfNm(T.d)} can't race in the Last Chance Qualifier. ${sfNm(w)} takes his place.` : `${sfNm(w)} keeps his place without a Last Chance Qualifier.`, true);
  const go = ord.concat(R.ids.concat(R.rest)).filter((id, i, a) => a.indexOf(id) === i && !q.includes(id) && L.st[id] === 'in'); go.forEach(id => { const g = L.grp[s].findIndex(x => x.includes(id)); wsOut(id, s, id === T.d ? 'Last Chance Qualifier' : `${fiaOrd(wsTable(s, g).findIndex(r => r.id === id) + 1)} in group ${WS_GL[g]}`); });
  if (s === 'G1' && L.g2) { wsMakeDraw('G2', q, 3); L.todo.push({ t: 'draw', s: 'G2' }); wsSay(`${q.length} drivers go on to the second groups. Everyone starts on 0 again.`); }
  else { L.seed = q; wsPickInit(q); L.todo.push({ t: 'pick' }); }
  wsNext();
}
// ---------- the draw ----------
function wsDraw1() { const L = G.cup, T = L.todo[0]; if (!T || T.t !== 'draw') return; const D = L.draw[T.s]; if (D.shown < D.log.length) D.shown++; if (D.shown >= D.log.length) wsDrawEnd(); }
function wsDrawAll() { const L = wsL(), T = L && L.todo[0]; if (!T || T.t !== 'draw') return; const D = L.draw[T.s]; D.shown = D.log.length; wsDrawEnd(); }
function wsDrawEnd() {
  const L = G.cup, s = L.todo[0].s, S = L.grp[s].map((g, i) => ({ i, v: g.map(id => L.str[id]).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0), g })).sort((a, b) => b.v - a.v)[0]; L.todo.shift();
  wsSay(`The draw is made. Group ${WS_GL[S.i]} is the toughest: ${sfList(S.g.slice(0, 3).map(sfNm))}.`, true); if (L.open) wsNext();
}
// ---------- the pick: the best half choose their opponents ----------
function wsPickInit(q) { const L = G.cup, h = q.length / 2; L.picks = { ord: q.slice(0, h), opp: q.slice(h), ch: {}, how: {} }; }
const wsGrpOf = id => { const L = G.cup, s = L.g2 ? 'G2' : 'G1'; return L.grp[s].findIndex(g => g.includes(id)); };
const wsPickNow = () => { const P = G.cup.picks; return P ? P.ord.find(id => !P.ch[id]) || null : null; };
// who can be picked: nobody from the own group, and the others must still find one
function wsPickOpts() {
  const P = G.cup.picks, me = wsPickNow(); if (!me) return []; const free = P.opp.filter(id => !Object.values(P.ch).includes(id)), left = P.ord.filter(id => !P.ch[id] && id !== me), ok = (a, b) => wsGrpOf(a) < 0 || wsGrpOf(a) !== wsGrpOf(b);
  const fit = (L0, F) => !L0.length || F.some(o => ok(L0[0], o) && fit(L0.slice(1), F.filter(x => x !== o))), L1 = free.filter(o => ok(me, o) && fit(left, free.filter(x => x !== o))); return L1.length ? L1 : free;
}
function wsPick(o, how) {
  const L = G.cup, P = L.picks, me = wsPickNow(); if (!me || !wsPickOpts().includes(o)) return; P.ch[me] = o; P.how[me] = how; wsSay(how === 'only' ? `${sfNm(o)} is left for ${sfNm(me)}.` : `${sfNm(me)} picks ${sfNm(o)}.`);
  const n = wsPickNow(), O = n ? wsPickOpts() : []; if (n && O.length === 1) return wsPick(O[0], 'only'); if (n) return;
  P.ord.forEach((id, i) => { const key = L.two ? 'SF' + (i + 1) : WS_QF[i]; L.ko[key] = { a: id, b: P.ch[id], legs: [] }; }); wsNext();
}
function wsPickAi() { const O = wsPickOpts().sort((a, b) => G.cup.str[b] - G.cup.str[a]); if (O.length) wsPick(Math.random() < 0.25 ? O[0] : O[O.length - 1], O.length === 1 ? 'only' : 'ai'); }   // mostly the weakest, sometimes the strongest

// ---------- the sessions on the track ----------
function wsSession(T) {   // the session of a task
  const L = G.cup; if (T.t === 'lcq') { const ids = (sfFit(T.d) ? [T.d] : []).concat(T.ids); return { k: 'ws', t: 'lcq', ids, laps: WS_LCQ, two: false, title: 'Last Chance Qualifier', say: `World Cup · Last Chance Qualifier · ${ids.map(sfCd).join(', ')} · an out lap and ${WS_LCQ} timed laps, the best average wins.${sfFit(T.d) ? ` ${sfNm(T.d)} defends his place.` : ''}` }; }
  const K = L.ko[T.key], ids = [K.a, K.b], F = T.key === 'F'; T.jk = T.jk || Object.fromEntries(ids.map(id => [id, F && K.gp === id ? 0 : wcD10()]));
  return { k: 'ws', t: 'duel', key: T.key, ids, laps: WS_DL, two: true, eq: F, joker: T.jk, title: wsTieNm(T.key), say: `World Cup · ${wsTieNm(T.key)} · ${ids.map(sfNm).join(' against ')} · an out lap and ${WS_DL} timed laps${F ? ' in equal cars' : ''}, the best average wins. ${ids.map(id => T.jk[id] ? `${sfCd(id)}: Joker Lap on timed lap ${T.jk[id]}` : `${sfCd(id)}: no Joker Lap`).join('. ')}.` };
}
function wsDone(X, rows) {
  const L = wsL(), T = L && L.todo[0]; if (!T) return; if (X.t === 'lcq' && T.t === 'lcq') wsLcqEnd(T, rows[0].id, rows); else if (X.t === 'duel' && T.t === 'duel' && T.key === X.key) { L.todo.shift(); wsDuelEnd(T.key, rows[0].id, rows); wsNext(); }
}
function wsDuelEnd(key, w, rows, how) {
  const L = G.cup, K = L.ko[key]; if (rows) K.duel = rows; if (rows && L.open) L.open.ses.push({ n: wsTieNm(key), rows }); wsTieEnd(key, w, how); const by = rows && rows[1] && !rows[1].out && rows[0].cnt === rows[1].cnt ? ` by ${(rows[1].avg - rows[0].avg).toFixed(3)} s a lap` : '';
  if (key === 'BR') wsSay(`${sfNm(w)} beats ${sfNm(K.l)}${by} and takes third place.`, true);
  if (key === 'F') { L.fin = [w, K.l].concat(L.ko.BR ? [L.ko.BR.w, L.ko.BR.l] : []); L.names = Object.fromEntries(wsOrder().map(id => [id, [sfNm(id), sfTeam(id).name, sfTeam(id).color]])); wsSay(`${sfNm(w)} beats ${sfNm(K.l)}${by} in the Grand Final and wins the World Cup of ${G.year}.`, true); }
}
// a session without the track: by driver and car on paper (the final: by the driver), and luck
function wsDry(T) {
  const X = wsSession(T), v = id => (X.eq ? (G.drivers[id].pace || 75) * 0.6 : sfStr(id)) + (X.joker && X.joker[id] ? -0.6 : 0) + (Math.random() + Math.random() + Math.random() - 1.5) * 9; const o = X.ids.map(id => [id, v(id)]).sort((a, b) => b[1] - a[1]); const rows = o.map(([id, s]) => ({ id, avg: null, best: null, cnt: X.laps, n: X.laps, out: null, jk: 0, tl: [], tf: [] }));
  wsDone(X, rows);
}
function wsRunTask(sim) { const L = wsL(), T = L && L.todo[0]; if (!T || !['lcq', 'duel'].includes(T.t)) return; if (!sfRun(wsSession(T), sim)) { WK.sx = null; wsDry(T); } }
function wsAuto(real) {
  const L = wsL(); if (!L) return; let k = 0;
  while (wsPending() && k++ < 400) {
    if (!L.open) { wsOpenRound(); continue; } const T = L.todo[0]; if (!T) { wsNext(); continue; }
    if (T.t === 'draw') wsDrawAll(); else if (T.t === 'pick') wsPickAi(); else if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) wsRunTask(true); else wsDry(T);
  }
}

// ---------- the weekend: drivers who come and go ----------
function wsWeekend() {
  const L = wsInit(); wsDrawAll(); WK.done107 = WK.done107s = true;   // the grid limit stays, the 107% rule is off
  const p = wsP(), ko = !L.grp[p.st];
  L.pool.filter(id => (L.st[id] === 'out' || !ko && L.st[id] === 'in') && !sfEntered(id) && !sfBack(id)).forEach(id => {   // he does not come back: the new driver of his team takes over with half of the points
    const to = sfHeir(id, x => L.pool.includes(x)); if (!to) return; L.pool.push(to); L.str[to] = Math.round(sfStr(to) * 10) / 10; L.took[to] = id; let h;
    if (L.st[id] === 'in') { const s = p.st, g = L.grp[s].findIndex(x => x.includes(id)), r = wsTable(s, g).find(x => x.id === id); h = Math.floor(r.pts / 2); L.half = L.half || {}; L.half[s + to] = h; L.grp[s][g][L.grp[s][g].indexOf(id)] = to; if (s === 'G2') L.grp.G1.forEach(x => { if (x.includes(id)) x[x.indexOf(id)] = to; }); L.st[to] = 'in'; } else { h = Math.floor(L.PL[id] / 2); L.st[to] = 'out'; L.outAt[to] = Object.assign({}, L.outAt[id]); L.PL[to] = h; }
    L.st[id] = 'gone'; L.outAt[id] = { st: p.st, r: L.done + 1, k: L.n++, how: `left; ${sfNm(to)} took over` }; wsSay(`${sfNm(to)} takes over the place of ${sfNm(id)}${L.st[to] === 'in' ? '' : ' in the Plate'} with half of the points (${h}).`, true);
  });
  if (!ko || p.i) return;
  // a tie begins: for a driver who misses all of it, the best driver who has just missed out steps in
  const K = wsKeys(p.st), here = id => sfEntered(id) || p.n > 1 && sfIn(id, G.round + 1), busy = () => K.flatMap(k => [L.ko[k].a, L.ko[k].b]);
  const put = (k, x, id, to) => { L.ko[k][x] = to; L.sub.push([L.done + 1, id, to]); if (L.st[to] === 'out') { L.st[to] = 'in'; delete L.outAt[to]; } if (!L.seed.includes(to)) L.seed.push(to); wsSay(`${sfNm(id)} can't race. ${sfNm(to)} steps into ${k === 'F' ? 'the Grand Final' : wsTieNm(k).toLowerCase()}.`, true); };
  (p.st === 'F' ? ['F', 'BR'] : K).forEach(k => ['a', 'b'].forEach(x => { const id = L.ko[k][x]; if (!L.ko[k] || here(id)) return;
    if (k === 'F' && L.ko.BR) { const c = ['a', 'b'].map(y => L.ko.BR[y]).filter(here).sort((a, b) => L.seed.indexOf(a) - L.seed.indexOf(b))[0]; if (c) { const y = L.ko.BR.a === c ? 'a' : 'b'; put('F', x, id, c); L.ko.BR[y] = id; return; } }
    const c = wsOuts().find(o => sfEntered(o) && !busy().includes(o)); if (c) { put(k, x, id, c); wsOut(id, p.st === 'F' ? 'SF' : p.st, `missed ${wsTieNm(k).toLowerCase()}`); } }));
}

// ---------- on the screen ----------
const wsForm = f => f.slice(-5).map(x => x || '–').join(' ');
function wsGrpBox(s, g, extra) {
  const L = G.cup, D = L.draw[s], sh = new Set(D.log.slice(0, D.shown).map(x => x.id)), all = D.shown >= D.log.length, T = wsTable(s, g, extra).filter(r => all || sh.has(r.id)), n = L.grp[s][g].length, k = s === 'G2' ? 2 : L.g2 && L.k === 4 ? 3 : 2, q = L.lcq[s] ? new Set(wsThroughIds(s)) : null;
  return `<section class="wp-pn ws-g"><h4><b>${WS_GL[g]}</b><span>Group ${WS_GL[g]}</span><small>${Array.from({ length: n }, (_, i) => wcPts(n, i + 1)).join(', ')} points</small></h4>${T.length ? pgTable([['#', 9, 'n'], ['Driver', 41], ['Form', 28, 'ra'], ['Won', 9, 'ra'], ['Pts', 13, 'ra']], T.map((r, i) => ({ col: sfTeam(r.id).color, prof: r.id, me: sfMine(r.id), cls: `${i === k ? 'cut' : ''} ${q && !q.has(r.id) ? 'gone' : ''}`, c: [i + 1, pgDrv(G.drivers[r.id]), wsForm(r.form), r.w, `<b>${r.pts}</b>`] }))) : '<p class="mu">Nobody yet</p>'}</section>`;
}
// who was through after a group stage that is over
const wsThroughIds = s => { const L = G.cup, Q = L.lcq[s]; return wsThrough(s).ids.filter(id => id !== Q.d).concat(Q.w); };
const wsGroups = (s, extra) => `<div class="ws-gs n${G.cup.grp[s].length}">${G.cup.grp[s].map((_, g) => wsGrpBox(s, g, extra)).join('')}</div>`;
const wsGrpNote = s => { const L = G.cup; return s === 'G2' ? 'The first two of each group and the two best third places reach the quarterfinals.' : L.g2 ? `The first ${L.k === 6 ? 'two' : 'three'} of each group go on to the second groups.` : L.two ? 'The first two of each group reach the semifinals.' : 'The first two of each group reach the quarterfinals.'; };
function wsTie(key) {
  const L = G.cup, T = L.ko[key], F = WS_FROM[key]; return sfTie(T, wsTieNm(key), F ? F.map(k => `${key === 'BR' ? 'Loser' : 'Winner'} of ${wsTieNm(k).toLowerCase()}`) : null, d => { const D = T.duel && T.duel.find(r => r.id === d); return `${T.legs.map(l => `<small>${d === T.a ? l.a : l.b}</small>`).join('')}${D ? `<small>${D.out ? 'Out' : D.avg != null ? fmtTime(D.avg) : 'Duel'}</small>` : ''}<em>${/^(F|BR)$/.test(key) ? T.w === d ? 'Won' : '' : T.legs.filter(l => l.w === d).length}</em>`; }, key === 'F');
}
const wsBracket = () => { const L = G.cup, col = (h, k) => `<div><h4>${h}</h4><div>${k.map(wsTie).join('')}</div></div>`; return `<div class="ws-br ${L.two ? 'two' : ''}">${L.two ? '' : col('Quarterfinals', ['QF1', 'QF2', 'QF3', 'QF4'])}${col('Semifinals', ['SF1', 'SF2'])}${col('Final', ['F', 'BR'])}</div>`; };
function wsPlateBox(n) {
  const L = G.cup, P = wsOuts(); if (!P.length) return ''; const lead = wsPlate()[0], from = L.pool.filter(id => L.st[id] === 'in').length + 1, open = L.g2 && !L.lcq.G2;
  return pgBox('The Plate', pgTable([['#', 8, 'n'], ['Driver', 40], ['Went out', 38, 'hm'], ['Pts', 14, 'ra']], P.slice(0, n || 99).map((id, i) => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), c: [from + i, pgDrv(G.drivers[id]), `${esc(wsStName(L, L.outAt[id].st))}, ${esc(L.outAt[id].how)}`, `<b>${L.PL[id]}</b>`] }))) + pgTx(open ? `${esc(sfNm(lead))} leads the Plate. The leader after the second groups gets a place in the Last Chance Qualifier.` : 'Who went out later is ahead. In the same stage the Plate points decide.'), `Places ${from} and below`, 'ws-pl');
}
const wsSteps = () => sfSteps(G.cup, st => wsStName(G.cup, st));
const wsDrawHtml = T => { const D = G.cup.draw[T.s], sh = D.log.slice(0, D.shown), l = sh[sh.length - 1], at = new Map(sh.map(x => [x.id, x.g])); return `${l ? `<p class="ws-ball"><b>${esc(sfNm(l.id))}</b> goes into group ${WS_GL[l.g]}.</p>` : `<p>${T.s === 'G2' ? 'Drivers who have already met in the first groups are kept apart as far as possible.' : 'The pots follow driver and car on paper, and team-mates are kept apart as far as possible.'}</p>`}<div class="ws-pots" style="--n:${D.pots.length}">${D.pots.map((p, i) => `<div><h5>Pot ${i + 1}</h5>${p.map(id => sfTile(id, at.has(id) ? `<em>${WS_GL[at.get(id)]}</em>` : '', at.has(id) ? 'l' : '')).join('')}</div>`).join('')}</div>`; };
function wsPickHtml() {
  const L = G.cup, P = L.picks, me = wsPickNow(), O = wsPickOpts(), mine = me && sfMine(me); return `<p>The best ${wpNum(P.ord.length)} choose their opponents, the best driver first. Nobody can pick a driver from his own group.</p>${P.ord.map(id => `<div class="sf-vs">${sfTile(id)}<em>v</em>${P.ch[id] ? sfTile(P.ch[id]) : `<div class="ws-t e">${id === me ? 'picks now' : 'Open'}</div>`}</div>`).join('')}${me ? `<h3>${mine ? `Your pick for ${esc(sfSur(me))}` : 'Still free'}</h3><div class="ws-opts">${P.opp.filter(id => !Object.values(P.ch).includes(id)).map(id => { const ok = O.includes(id); return sfTile(id, `<small>${ok ? `${L.str[id].toFixed(0)} on paper` : 'own group'}</small>`, ok ? '' : 'l', mine ? `data-a="wspick" data-v="${id}" ${ok ? '' : 'disabled'}` : ''); }).join('')}</div>` : ''}`;
}
function wsTaskHtml(T) {
  const L = G.cup; if (T.t === 'draw') return `<h3>${T.s === 'G2' ? 'The draw of the second groups' : 'The group draw'}</h3>${wsDrawHtml(T)}`; if (T.t === 'pick') return `<h3>${L.two ? 'The semifinal draw' : 'The quarterfinal draw'}</h3>${wsPickHtml()}`;
  if (T.t === 'lcq') return `<h3>Last Chance Qualifier</h3><p>${sfFit(T.d) ? `${esc(sfNm(T.d))} got through as the weakest driver and has to defend his place.` : `${esc(sfNm(T.d))} can’t defend his place.`} An out lap, then ${wpNum(WS_LCQ)} timed laps on track together. The best average ${T.s === 'G2' ? 'goes to the quarterfinals' : L.g2 ? 'goes to the second groups' : L.two ? 'goes to the semifinals' : 'goes to the quarterfinals'}.</p>${(sfFit(T.d) ? [T.d] : []).concat(T.ids).map(id => sfTile(id, `<small>${id === T.d ? 'defends his place' : id === T.wild ? 'leads the Plate' : `Group ${WS_GL[L.grp[T.s].findIndex(g => g.includes(id))]}`}</small>`)).join('')}`;
  const X = wsSession(T), K = L.ko[T.key], F = T.key === 'F'; return `<h3>${wsTieNm(T.key)}${/^(F|BR)$/.test(T.key) ? '' : ': duel on the track'}</h3><p>${F || T.key === 'BR' ? '' : 'The tie is level. '}An out lap, then ${wpNum(WS_DL)} timed laps${F ? ' in equal cars' : ' in their own cars'}. The best average wins${F ? ' the World Cup' : T.key === 'BR' ? ' third place' : ''}. The Joker Lap costs ${WC_JOKER} seconds.${F && K.gp ? ` ${esc(sfNm(K.gp))} finished ahead in the Grand Prix and doesn’t have to take it.` : ''}</p><div class="sf-vs">${X.ids.map(id => sfTile(id)).join('<em>v</em>')}</div>${X.ids.map(id => pgKv(`Joker Lap of ${esc(sfSur(id))}`, X.joker[id] ? `Lap ${X.joker[id]}` : 'None')).join('')}`;
}
// the round in short: who won his match day or his race of a tie, and your drivers
function wsToday(H) {
  const L = G.cup, s = H.st, nx = L.plan[H.round], M = L.pool.filter(id => sfMine(id) && L.st[id]), h = `<h3>${wsStName(L, s)}${H.n > 1 ? `, ${L.grp[s] ? 'match day' : 'race'} ${H.i + 1} of ${H.n}` : ''}</h3>`;
  const won = L.grp[s] ? L.grp[s].map((g, i) => { const w = g.find(id => H.pts[id] === g.length + 1); return w ? sfTile(w, `<small>group ${WS_GL[i]}</small>`) : ''; }).join('') : L.fin ? '' : wsKeys(s).map(k => { const l = (L.ko[k] || { legs: [] }).legs.find(x => x.r === H.round); return !l ? '' : l.w ? sfTile(l.w, `<small>${wsTieNm(k).toLowerCase()}</small>`) : `<div class="ws-t e">${wsTieNm(k)}: nobody</div>`; }).join('');
  const pl = !L.grp[s] || wsOuts().length ? Object.keys(H.pl || {}).find(id => H.pl[id][1] === 1) : null;
  return h + (won || pl ? `<p>${L.grp[s] ? 'The best of the day in every group:' : won ? 'Ahead in this race:' : 'The best of the day:'}</p>` : '') + won + (pl ? sfTile(pl, '<small>the Plate</small>') : '') + (M.length ? `<h3>Your drivers</h3>${M.map(id => pgKv(esc(sfNm(id)), esc(wsWhere(id)))).join('')}` : '') + (nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${WS_ST[nx.st] === wsStName(L, nx.st) ? WS_ST[nx.st].toLowerCase() : 'group stage'}${nx.n > 1 ? `, ${nx.st[0] === 'G' ? 'match day' : 'race'} ${nx.i + 1} of ${nx.n}` : ''}.`)}` : '');
}
function wsPageHtml() {
  const L = G.cup, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], st = H ? H.st : 'G1', grp = T && T.t === 'draw' ? T.s : T && T.t === 'pick' ? null : L.grp[st] ? !L.open && L.plan[L.done] && L.plan[L.done].st !== st && L.grp[L.plan[L.done].st] ? L.plan[L.done].st : !L.open && Object.keys(L.ko).length ? null : st : null;
  const main = wsSteps() + (L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} wins the World Cup of ${G.year}</div>` : '') + (grp ? wsGroups(grp) + pgTx(wsGrpNote(grp)) : wsBracket()) + wsPlateBox();
  const ses = H ? H.ses.slice().reverse().map(x => `<h3>${esc(x.n)}</h3>${x.rows[0] && x.rows[0].avg != null ? sfSess(x.rows) : x.rows.map((r, i) => sfTile(r.id, i ? '' : '<em>Won</em>', i ? 'l' : 'w')).join('')}`).join('') : '';
  const side = (T ? wsTaskHtml(T) : H ? wsToday(H) : '') + (H ? sfFeed(G.cup, 12, H.round) : '') + ses, sp = '<span class="sp"></span>', skip = sfBt('wsskip', 'Skip to the end of the round');
  const mine = T && T.t === 'pick' && wsPickNow() && sfMine(wsPickNow());
  const foot = !T ? '' : T.t === 'draw' ? sp + sfBt('wsdraw', 'Draw the rest', 'data-v="all"') + sfBt('wsdraw', 'Draw the next driver', SF_PRI) : T.t === 'pick' ? sp + skip + sfBt('wspickai', mine ? 'Let the AI pick' : 'Show the next pick', mine ? '' : SF_PRI) : sp + skip + sfBt('wsrun', 'Simulate it', 'data-v="sim"') + sfBt('wsrun', 'Watch it', SF_PRI);
  return { main, side, foot };
}
A.wsdraw = el => { if (!wsL()) return; if (el && el.dataset.v === 'all') wsDrawAll(); else wsDraw1(); sfDraw(); };
A.wspick = el => { const me = wsL() && wsPickNow(); if (!me || !sfMine(me)) return; wsPick(el.dataset.v, 'you'); sfDraw(); };
A.wspickai = () => { if (!wsL() || !wsPickNow()) return; wsPickAi(); sfDraw(); };
A.wsrun = el => { const sim = el && el.dataset.v === 'sim'; wsRunTask(sim); if (sim) sfDraw(); };
A.wsskip = () => { wsAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
function wsRulesHtml() {
  const L = wsL(), N = G.cal.length, n = L ? L.pool.length : (WS_RN && WS_RN[0] === G.year + ':' + N ? WS_RN : WS_RN = [G.year + ':' + N, sfRegulars().length])[1], S = wsShape(N, n), rd = st => { const a = S.plan.findIndex(p => p.st === st), k = S.plan.filter(p => p.st === st).length; return k > 1 ? `rounds ${a + 1} to ${a + k}` : `round ${a + 1}`; }, sz = Math.ceil(n / S.k);
  const li = [`<b>The draw.</b> The ${n} regular drivers of ${G.year} are drawn into ${wpNum(S.k)} groups. Pots by driver and car on paper keep the favourites apart. Drivers who race less than half of the season are guests.`,
    `<b>${S.g2 ? 'First groups' : 'Group stage'}, ${rd('G1')}.</b> Every Grand Prix is a match day. In a group of ${sz} the first scores ${sz + 1}, then ${Array.from({ length: sz - 1 }, (_, i) => wcPts(sz, i + 2)).join(', ')}. A retirement or a missed race scores 0. ${S.two ? 'The first two of each group reach the semifinals.' : S.g2 ? `The first ${S.k === 6 ? 'two' : 'three'} of each group go on.` : 'The first two of each group reach the quarterfinals.'}`,
    S.g2 ? `<b>Second groups, ${rd('G2')}.</b> Twelve drivers in three new groups, and everyone starts on 0. The first two and the two best third places reach the quarterfinals.` : '',
    `<b>Last Chance Qualifier.</b> After the last match day of a group stage the weakest driver who got through defends his place on the track, against the next of each group${S.g2 ? ' and, after the second groups, the leader of the Plate' : ''}.`,
    `<b>${S.two ? '' : `Quarterfinals, ${rd('QF')}. `}Semifinals, ${rd('SF')}.</b> The best ${S.two ? 'two' : 'four'} pick their opponents. Who finishes ahead wins a race of the tie. If it is level, ${WS_DL} timed laps on the track decide it. Who misses a race loses it.`,
    `<b>Final, round ${N}.</b> After the Grand Prix the bronze duel and the Grand Final run on the track, the final in equal cars. The finalist who was ahead in the Grand Prix has no Joker Lap.`,
    `<b>The Plate.</b> Knocked-out drivers race on for the places below.`, `The constructors score their normal points. The 107% rule is off, the grid limit stays.`];
  return `<ul class="lm-rules tb-rules">${li.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
}
let WS_RN = null;
function wsHQ() {
  const L = wsInit(); if (!L) return '<p>The World Cup is not running this season.</p>'; const T = L.todo[0], dr = T && T.t === 'draw' ? T : null, st = wsP().st, s = L.grp[st] ? st : null, ko = Object.keys(L.ko).length;
  return `${wsSteps()}${L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} wins the World Cup of ${G.year}</div>` : ''}${dr ? `<div class="ws-dr"><div class="sf-sw"><p>Every ball that is drawn puts a driver into a group. If the weekend starts first, the rest is drawn by itself.</p>${pgBts([pgBt('Draw the next driver', 'wsdraw', {}, { cls: 'red' }), pgBt('Draw the rest', 'wsdraw', { v: 'all' })])}</div>${wsDrawHtml(dr)}</div>` : ''}${ko ? wsBracket() : ''}${s && !L.fin ? wsGroups(s) + pgTx(wsGrpNote(s)) : ''}${wsPlateBox()}${!s || s === 'G2' ? ['G2', 'G1'].filter(x => x !== s && L.grp[x]).map(x => `<h3 class="grp-h">${wsStName(L, x)}</h3>${wsGroups(x)}`).join('') : ''}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(G.cup, 14)}` : ''}<h3 class="grp-h">Rules</h3>${wsRulesHtml()}`;
}
// where a driver stands, in a few words
function wsWhere(id) {
  const L = G.cup; if (L.fin && L.fin.includes(id)) return ['Champion', 'Second', 'Third', 'Fourth'][L.fin.indexOf(id)]; if (L.st[id] === 'gone') return 'Left'; if (L.st[id] !== 'in') return L.st[id] ? `Plate, ${L.PL[id]} pts` : 'Guest'; const s = wsP().st;
  if (L.grp[s]) { if (L.draw[s].shown < L.draw[s].log.length) return 'In the draw'; const g = L.grp[s].findIndex(x => x.includes(id)); if (g < 0) return ''; const T = wsTable(s, g), i = T.findIndex(r => r.id === id); return `Group ${WS_GL[g]} ${fiaOrd(i + 1)}, ${T[i].pts} pts`; }
  const k = wsKeys(s).find(x => [L.ko[x].a, L.ko[x].b].includes(id)); return k ? { QF: 'Quarterfinal', SF: 'Semifinal', BR: 'Bronze duel', F: 'Grand Final' }[k === 'BR' || k === 'F' ? k : s] : 'In';
}
function wsHeadline() {
  const L = G.cup, s = wsP().st, best = wsOrder(); if (L.done < G.results.length) return null; if (L.fin) return { ic: '🏆', title: `${sfNm(L.fin[0])} wins the World Cup!`, text: `He beat ${sfNm(L.fin[1])} in the Grand Final.`, hot: true };
  if (L.grp[s]) return { ic: '🏆', title: `World Cup: ${sfNm(best[0])} looks strongest`, text: `${L.grp[s].map((_, g) => `${sfSur(wsTable(s, g)[0].id)} leads group ${WS_GL[g]}`).join(', ')}.`, hot: true };
  return { ic: '🏆', title: `World Cup: ${s === 'F' ? `${sfSur(L.ko.F.a)} against ${sfSur(L.ko.F.b)} for the title` : `${WS_ST[s].toLowerCase()} under way`}`, text: `${wsKeys(s).map(k => `${sfSur(L.ko[k].a)} against ${sfSur(L.ko[k].b)}`).join(', ')}.`, hot: true };
}
// ---------- the weekend page and the live board ----------
WKF.ws = {
  on: () => !!(WK && wsL()), name: 'World Cup', tab: 'World Cup', html: () => { const L = G.cup, s = wsP().st; return wsSteps() + (L.grp[s] && !L.fin ? wsGroups(s) + pgTx(wsGrpNote(s)) : wsBracket()) + wsPlateBox(); },
  next() {
    if (WK.stage !== 'grid') return null; const f = WKF.ws.next; let x; WKF.ws.next = null; try { x = wpNow(); } finally { WKF.ws.next = f; } if (!x || !x.text) return x; const L = G.cup, p = wsP(), my = L.pool.filter(id => sfMine(id) && sfEntered(id));
    x.text = x.text.slice(0, 1).concat(L.grp[p.st] ? `Match day ${p.i + 1} of ${p.n} in the World Cup.${my.length ? ' ' + my.map(id => `${esc(sfNm(id))}: ${wsWhere(id)}`).join('. ') + '.' : ''}` : p.st === 'F' ? `${esc(sfNm(L.ko.F.a))} and ${esc(sfNm(L.ko.F.b))} are in the Grand Final. Who finishes ahead today has no Joker Lap in the duel after the race.` : `${WS_ST[p.st]}${p.n > 1 ? `, race ${p.i + 1} of ${p.n}` : ''}: ${wsKeys(p.st).map(k => `${esc(sfSur(L.ko[k].a))} against ${esc(sfSur(L.ko[k].b))}`).join(', ')}.`); return x;
  }
};
FMT_BOARD_IDS.push('sfsb');
fmtOfRace = (function (prev) { return function (R) { const F = R && !R.sprint && R.wk === WK && sfOf(); return F && F.board ? F.short : prev.apply(this, arguments); }; })(fmtOfRace);
function wsBoard(R) {
  const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = wsL(); if (!el || !L) return; const run = R.order(), M = new Map(run.map((c, i) => [c.d.id, { pos: c.out ? 900 : i + 1, out: !!c.out }])), at = new Map(run.map((c, i) => [c.d.id, [c, i]])), p = wsP(), hd = (t, x = '') => `<tr class="sf-h"><td colspan="4"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</td></tr>`;
  const row = (id, i, a, b) => { const x = at.get(id); return x ? `${s5Tr(x[0])}${s5Drv(x[0], i)}<td>${x[0].out ? 'Out' : 'P' + (x[1] + 1)}</td><td class="${a > 0 ? 'g' : ''}">${a > 0 ? '+' + a : a}</td><td><b>${b}</b></td></tr>` : `<tr class="out"><td class="d"><div><b>${i + 1}</b><i style="background:${sfTeam(id).color}"></i><span>${esc(sfCd(id))}</span></div></td><td>Away</td><td></td><td><b>${b}</b></td></tr>`; };
  let h = ''; if (L.grp[p.st]) { const day = {}; L.grp[p.st].forEach(g => Object.assign(day, wsDayPts(M, g))); L.grp[p.st].forEach((_, g) => { h += hd(`Group ${WS_GL[g]}`); wsTable(p.st, g, day).forEach((r, i) => { h += row(r.id, i, (day[r.id] || [0])[0], r.pts); }); }); }
  else (p.st === 'F' ? ['F', 'BR'].filter(k => L.ko[k]) : wsKeys(p.st)).forEach(k => { const T = L.ko[k], w = sfBeat(M, T.a, T.b), n = d => T.legs.filter(l => l.w === d).length, o = w < 0 ? [T.b, T.a] : [T.a, T.b]; h += hd(wsTieNm(k), p.n > 1 ? `race ${p.i + 1} of ${p.n}` : ''); o.forEach((id, i) => { h += row(id, i, p.st === 'F' ? '' : w && !i ? 1 : 0, p.st === 'F' ? w && !i && k === 'F' ? 'no Joker' : '' : n(id) + (w && !i ? 1 : 0)); }); });
  const P = wsOuts().filter(id => at.has(id)), pd = wsDayPts(M, P); if (P.length) { h += hd('The Plate'); P.map(id => [id, (pd[id] || [0])[0]]).sort((a, b) => WS_RK[L.outAt[b[0]].st] - WS_RK[L.outAt[a[0]].st] || L.PL[b[0]] + b[1] - L.PL[a[0]] - a[1]).forEach(([id, v], i) => { h += row(id, i, v, L.PL[id] + v); }); }
  setHtml(el, `<table class="s5t"><thead><tr><th>Driver</th><th>Race</th><th>Today</th><th>If it ends now</th></tr></thead><tbody>${h}</tbody></table>`);
}

// ---------- the FIA papers ----------
function wsDocs(add) {
  const L = wsL(), r = WK.round + 1, H = L.hist.find(h => h.round === r) || (L.open && L.open.round === r ? L.open : null), drawT = s => [L.draw[s].log.map(x => [x.p + 1, sfNm(x.id), WS_GL[x.g]]), ['POT', 'DRIVER', 'GROUP']];
  if (r === 1 && L.draw.G1.shown >= L.draw.G1.log.length) { const [rows, head] = drawT('G1'); add('wsdraw', 'Group Draw', 'Decision', 0, 600, head, rows, ['Pots by driver and car on paper. Drivers who race less than half of the season take part as guests, outside the World Cup.']); }
  if (!H || L.open) return; const s = H.st, last = L.plan[r - 1].last;
  if (L.grp[s]) add('wsgrp', `${wsStName(L, s)} after Match Day ${H.i + 1}`, 'Championship Points', null, 190, ['GROUP', 'POS', 'DRIVER', 'TODAY', 'POINTS'], L.grp[s].flatMap((_, g) => wsTable(s, g).map((x, i) => [WS_GL[g], i + 1, sfNm(x.id), H.pts[x.id] || 0, H.P[x.id] != null && !last ? H.P[x.id] : x.pts])), [wsGrpNote(s)]);
  H.ses.forEach((x, i) => add('wsses' + i, `${x.n} Classification`, 'Timing Sheet', null, 150 + i * 14, ['POS', 'DRIVER', 'AVERAGE', 'LAPS', 'JOKER LAP'], x.rows.map((q, j) => [j + 1, sfNm(q.id), q.avg != null ? fmtTime(q.avg) : '-', q.cnt, q.jk || '-']), ['An out lap, then timed laps. The best average wins.']));
  if (s === 'G1' && last && L.draw.G2) { const [rows, head] = drawT('G2'); add('wsdraw2', 'Draw of the Second Groups', 'Decision', null, 200, head, rows, ['Everyone starts on 0 points.']); }
  if (Object.keys(L.ko).length) add('wsko', 'Knockout Ties', 'Championship Points', null, 205, ['TIE', 'DRIVER', 'OTHER DRIVER', 'RACES WON', 'WINNER'], Object.keys(L.ko).sort((a, b) => 'QSBF'.indexOf(a[0]) - 'QSBF'.indexOf(b[0]) || (a < b ? -1 : 1)).map(k => { const T = L.ko[k], n = d => T.legs.filter(l => l.w === d).length; return [wsTieNm(k), sfNm(T.a), sfNm(T.b), T.legs.length ? `${n(T.a)}-${n(T.b)}` : '-', T.w ? sfNm(T.w) + (T.duel ? ' (duel)' : '') : '-']; }), L.fin ? [`${sfNm(L.fin[0])} is the World Champion of ${G.year}.`] : ['A level tie is decided by a duel on the track after the race.']);
  if (wsOuts().length) add('wspl', `The Plate after Round ${r}`, 'Championship Points', null, 210, ['POS', 'DRIVER', 'WENT OUT', 'POINTS'], wsOuts().map((id, i) => [L.pool.filter(x => L.st[x] === 'in').length + 1 + i, sfNm(id), wsStName(L, L.outAt[id].st), L.PL[id]]), ['Knocked-out drivers race on for the places below.']);
}

SF.ws = {
  k: 'ws', name: 'World Cup', short: 'World Cup', col: 'Cup', the: 'the World Cup', on: wsOn, st: wsL, raw: G0 => G0.cup, init: wsInit, where: wsWhere, sub: L => `${L.pool.filter(id => L.st[id] === 'in').length} drivers in the Cup`, rowHow: r => r.jk ? `Joker on lap ${r.jk}` : '',
  how: (L, id, i) => ['Won the Grand Final', 'Lost the Grand Final', 'Won the bronze duel', 'Lost the bronze duel'][i] || (L.outAt[id] ? wsStName(L, L.outAt[id].st) : ''),
  open: wsOpenRound, pending: wsPending, auto: wsAuto, page: wsPageHtml, done: wsDone, go: () => { const L = wsL(); return L.open ? 'Back to the World Cup' : 'To the World Cup'; }, headline: wsHeadline, order: wsOrder, weekend: wsWeekend, board: wsBoard, docs: wsDocs, hq: wsHQ, noTO: () => { const s = wsP().st; return G.cup.grp[s] ? [] : wsKeys(s).map(k => [G.cup.ko[k].a, G.cup.ko[k].b]); }
};
sfPlanner({ k: 'ws', ic: 'cup', name: 'World Cup Season', text: 'Groups, knockouts and a Grand Final over the whole season.', tab: 'cup', min: 4, init: wsInit, more: wsRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = wsL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i]; return { k: 'ws', ic: '🏆', s: L.grp[p.st] || p.st[0] === 'G' ? 'MD ' + (p.i + 1) : p.st === 'F' ? 'FINAL' : p.st, l: `World Cup, ${wsStName(L, p.st).toLowerCase()}${p.n > 1 ? ` ${p.i + 1} of ${p.n}` : ''}` }; }; })(rdFmt);
