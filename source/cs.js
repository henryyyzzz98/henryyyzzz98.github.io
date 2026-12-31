// ===================== Class Wars Season (a season format, switched on in the Season Planner) =====================
// The pages, the sessions on the track and the planner are in sfkit.js; the code names are those of the weekend version (cw.js).
// S  Class Seeding: 2 points for every place gained on the last car. The best 8 are White Spoons (7, 6 or 5 in small fields), the others Black Spoons.
// G  Black Spoon Gauntlet: the Black Spoons score against each other, and the lowest go out until they are as many as the White Spoons.
// D  Blind Class Duels: every White Spoon picks a code name with three clues. 1, 3 or 5 races; level: a duel on the track.
// Q  Squad Battle: two captains pick squads, and the lower total of finishing places goes on. The others and the leader of the Second Kitchen
//    (the drivers who are out, by their average points) race the Survival Shootout for two places.
// W  Infinite Gauntlet: the places in qualifying and in the race are added up, and the highest total goes out until two are left.
// F  Grand Final after the last Grand Prix: 10 timed laps in equal cars, one Joker Lap, not for the one who was ahead in the Grand Prix.
const CS_ST = { S: 'Class Seeding', G: 'Black Spoon Gauntlet', D: 'Blind Class Duels', Q: 'Squad Battle', W: 'Infinite Gauntlet', F: 'Grand Final' }, CS_RK = { G: 0, D: 1, Q: 2, W: 3, F: 4 }, CS_KP = [10, 8, 6, 5, 4, 3, 2, 1], CS_DL = 5, CS_SL = 4, CS_FL = 10, CS_CONS = 3;
const csOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.cs === G0.year), csL = () => csOn() && G.cwar && G.cwar.year === G.year ? G.cwar : null;

// ---------- the plan of the season ----------
function csShape(N, n) {   // N rounds, n drivers
  const w = N === 18 ? 3 : clamp(Math.round((N - 1) * 0.2 + 1e-9), 1, 4), d = N <= 10 ? 1 : N <= 16 ? 3 : 5, q = N <= 9 ? 1 : N <= 13 ? 2 : N <= 21 ? 3 : 5, s = N <= 11 ? 1 : N <= 17 ? 2 : 3, out = [];
  [['S', s], ['G', Math.max(0, N - 1 - w - d - q - s)], ['D', d], ['Q', q], ['W', w], ['F', 1]].forEach(([st, k]) => { for (let i = 0; i < k; i++) out.push({ st, i, n: k, last: i === k - 1 }); }); return { plan: out, W: n >= 16 ? 8 : n >= 14 ? 7 : n >= 12 ? 6 : Math.max(2, Math.min(5, n >> 1)) };
}
function csInit() {
  if (!csOn()) return null; if (csL()) return G.cwar; let pool = sfRegulars(); if (pool.length < 8) pool = Object.values(G.drivers).filter(d => d.team && !d.retired).map(d => d.id);
  pool.sort((a, b) => sfStr(b) - sfStr(a)); const S = csShape(G.cal.length, pool.length);
  const L = G.cwar = { v: 1, year: G.year, plan: S.plan, W: S.W, pool, str: Object.fromEntries(pool.map(id => [id, Math.round(sfStr(id) * 10) / 10])), st: {}, outAt: {}, n: 0, sc: {}, gp: {}, wp: {}, K: {}, white: null, black: null, codes: {}, clue: {}, rev: {}, cons: {}, picks: null, pairs: [], bye: null, sq: null, wild: null, wave: [], took: {}, sub: [], todo: [], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(id => { L.st[id] = 'in'; L.sc[id] = 0; }); return L;
}
const csP = () => { const L = G.cwar; return L.plan[Math.min(L.done, L.plan.length - 1)]; }, csIn = () => { const L = G.cwar; return L.pool.filter(id => L.st[id] === 'in'); };
const csSay = (s, big) => { const L = G.cwar; s = s.replace(/\.\.(?= |$)/g, '.'); L.ev.push({ r: L.open ? L.open.round : Math.min(G.cal.length, L.done + 1), s }); if (L.ev.length > 200) L.ev.shift(); if (big) news(G, '🥄 ' + s); };
// a Black Spoon hides behind his code name until his duel is decided; your own drivers are always shown
const csMask = id => { const L = G.cwar; return !!(L.black && L.black.includes(id) && L.st[id] === 'in' && !L.rev[id] && !sfMine(id)); }, csShow = id => csMask(id) ? G.cwar.codes[id] : sfNm(id), csTag = id => G.cwar.codes[id] ? `${sfNm(id)} (${G.cwar.codes[id]})` : sfNm(id);
const csTop = (ids, P) => { const L = G.cwar; return ids.slice().sort((a, b) => ((P || L.sc)[b] || 0) - ((P || L.sc)[a] || 0) || L.sc[b] - L.sc[a] || L.str[b] - L.str[a]); };   // best first: by these points, then by the results of the season, then on paper
function csOut(id, st, how) { const L = G.cwar; if (L.st[id] !== 'in') return; L.st[id] = 'out'; L.outAt[id] = { st, r: L.open ? L.open.round : L.done + 1, k: L.n++, how }; L.K[id] = L.K[id] || { n: 0, p: 0 }; if (L.open) L.open.out.push(id); }
const csAvg = id => { const k = G.cwar.K[id]; return k && k.n ? k.p / k.n : 0; }, csKit = () => { const L = G.cwar; return L.pool.filter(id => L.st[id] === 'out' && L.outAt[id].st < 'Q').sort((a, b) => csAvg(b) - csAvg(a) || L.outAt[b].k - L.outAt[a].k); };
// the order of the season
function csOrder() {
  const L = G.cwar, fin = L.fin || [], st = csP().st, last = L.wave[L.wave.length - 1], inn = csIn().filter(id => !fin.includes(id)), v = id => last ? last[id] ? last[id][2] : 99 : 0, o = L.white && !['Q', 'W', 'F'].includes(st) ? csTop(inn.filter(id => L.white.includes(id)), L.wp).concat(csTop(inn.filter(id => !L.white.includes(id)), L.gp)) : csTop(inn).sort((a, b) => v(a) - v(b));
  const by = s => L.pool.filter(id => L.st[id] === s && !fin.includes(id)).sort((a, b) => CS_RK[L.outAt[b].st] - CS_RK[L.outAt[a].st] || (L.outAt[a].st < 'Q' ? csAvg(b) - csAvg(a) : 0) || L.outAt[b].k - L.outAt[a].k); return fin.concat(o, by('out'), by('gone'));
}

// ---------- after the race ----------
const csPending = () => { const L = csL(); return !!L && (L.open || (G.results || []).length > L.done); };
function csOpenRound() {
  const L = csL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } const s = sfRes(L.done + 1), p = L.plan[L.done], R = asRes(s ? s.rows : []), M = sfRows(s ? s.rows : []), Q = s ? sfQuali(s) : new Map(), st = p.st;
  const H = L.open = { round: L.done + 1, st, i: p.i, n: p.n, pts: {}, out: [], ses: [] }, ord = ids => ids.slice().sort((a, b) => (R(a).none - R(b).none) || (!!R(a).out - !!R(b).out) || R(a).i - R(b).i || L.str[b] - L.str[a]), ok = id => !R(id).none && !R(id).out;
  // the results of the season, for everybody: 2 points for every place gained on the last car
  const all = ord(L.pool.filter(id => L.st[id] !== 'gone' && !R(id).none)); all.forEach((id, i) => { if (ok(id)) { L.sc[id] += 2 * (all.length - i); if (st === 'S') H.pts[id] = 2 * (all.length - i); } });
  const kit = ord(L.pool.filter(id => L.st[id] === 'out' && !R(id).none)); if (st !== 'W' && st !== 'F') kit.forEach((id, i) => { const v = ok(id) ? CS_KP[i] || 0 : 0, k = L.K[id]; k.n++; k.p += v; H.pts[id] = v; });
  if (st === 'S') { const t = csTop(csIn())[0]; csSay(`${sfNm(t)} leads the Class Seeding with ${L.sc[t]} points.`); if (p.last) csClass(); }
  else if (st === 'G') {
    const bl = ord(csIn().filter(id => L.black.includes(id))), wh = ord(csIn().filter(id => L.white.includes(id))), left = p.n - p.i; bl.forEach((id, i) => { const v = ok(id) ? bl.length - i : 0; L.gp[id] = (L.gp[id] || 0) + v; H.pts[id] = v; }); wh.forEach((id, i) => { const v = ok(id) ? wh.length - i : 0; L.wp[id] = (L.wp[id] || 0) + v; H.pts[id] = v; });
    csGauntCut(Math.ceil(Math.max(0, bl.length - L.W) / left)); if (p.last) csPickInit();
  } else if (st === 'D') {
    L.pairs.forEach(P => { const w = sfBeat(M, P.a, P.b), id = w > 0 ? P.a : w < 0 ? P.b : null; P.legs.push(id); if (id) H.pts[id] = 1; });
    if (p.last) L.pairs.forEach((P, i) => { const n = d => P.legs.filter(x => x === d).length, d = n(P.a) - n(P.b); if (d) csPairEnd(P, d > 0 ? P.a : P.b); else L.todo.push({ t: 'duel', i }); });
  } else if (st === 'Q') {
    const o = ord(csIn().filter(id => id !== L.bye)), S = L.sq; o.forEach((id, i) => { H.pts[id] = i + 1; }); H.sq = S.m.map(q => q.reduce((a, id) => a + (H.pts[id] || o.length), 0)); H.sq.forEach((v, i) => { S.t[i] += v; }); H.best = o[0];
    csSay(`${sfNm(o[0])} is the best of the ${o.length}. The squad of ${sfNm(S.m[S.t[0] <= S.t[1] ? 0 : 1][0])} is ahead with a total of ${Math.min(...S.t)} against ${Math.max(...S.t)}.`); if (p.last) csSquadEnd(o);
  } else if (st === 'W') {
    const inn = csIn(), n = inn.length, r = new Map(ord(inn).map((id, i) => [id, i + 1])), q = new Map(inn.slice().sort((a, b) => (Q.has(a) ? Q.get(a).pos : 900) - (Q.has(b) ? Q.get(b).pos : 900) || L.str[b] - L.str[a]).map((id, i) => [id, i + 1])), T = {}; inn.forEach(id => { T[id] = [q.get(id), r.get(id), q.get(id) + r.get(id) + r.get(id) / 100]; H.pts[id] = q.get(id) + r.get(id); }); L.wave.push(T); H.wave = T;
    const o = inn.slice().sort((a, b) => T[a][2] - T[b][2]), k = Math.ceil(Math.max(0, n - 2) / (p.n - p.i)); if (k) { const go = o.slice(n - k).reverse(); go.forEach(id => csOut(id, 'W', `Wave ${p.i + 1}, total ${T[id][0] + T[id][1]}`)); csSay(`Wave ${p.i + 1}: ${sfList(go.map(sfNm))} ${k > 1 ? 'are' : 'is'} out with the highest total${k > 1 ? 's' : ''}.`, true); } if (p.last) csSay(`${sfList(csIn().map(sfNm))} race for the title.`, true);
  } else { const [a, b] = csTop(csIn()), w = b ? sfBeat(M, a, b) : 1; L.gf = { a, b, gp: w > 0 ? a : w < 0 ? b : null }; H.gf = L.gf; L.todo.push({ t: 'final', jk: Object.fromEntries([a, b].filter(Boolean).map(id => [id, L.gf.gp === id ? 0 : wcD10()])) }); }
  csNext();
}
// the classes after the Seeding
function csClass() {
  const L = G.cwar, o = csTop(csIn()); L.white = o.slice(0, L.W); L.black = o.slice(L.W); const N = wcShuf(CW_CODES.slice()); L.black.forEach((id, i) => { L.codes[id] = N[i] || `Black Spoon ${i + 1}`; L.gp[id] = 0; }); L.white.forEach(id => { L.wp[id] = 0; });
  csSay(`The White Spoons: ${sfList(L.white.map(sfNm))}. The other ${L.black.length} are Black Spoons and race under code names.`, true); if (L.plan[L.open.round] && L.plan[L.open.round].st === 'D') { csGauntCut(Math.max(0, L.black.length - L.W)); csPickInit(); }
}
function csGauntCut(k) { const L = G.cwar, b = csTop(csIn().filter(id => L.black.includes(id)), L.gp), go = k > 0 ? b.slice(b.length - k).reverse() : []; go.forEach(id => csOut(id, 'G', L.codes[id])); if (go.length) csSay(`Out of the Gauntlet: ${sfList(go.map(csTag))}.`, true); }

// ---------- the pick: the White Spoons choose a code name ----------
const CS_EU = 'AT BE CH CZ DE DK ES FI FR GB HU IE IT LI LU MC NL NO PL PT RU SE SM'.split(' ');
// three true sentences about a Black Spoon: one about how strong he is, two about who he is
function csClues(id, B) {
  const L = G.cwar, d = G.drivers[id] || {}, a = d.age || 28, sk = Object.keys(AS_SK).sort((x, y) => asSkill(id, y) - asSkill(id, x))[0], ts = [...new Set(L.pool.map(x => sfTeam(x).id))].sort((x, y) => ldCarAvg(G.teams[y] || {}) - ldCarAvg(G.teams[x] || {})), R = G.results.flatMap(s => s.rows.filter(r => r.id === id)), best = Math.min(99, ...R.filter(r => !r.out).map(r => r.pos)), ret = R.filter(r => r.out).length, sp = B.slice().sort((x, y) => asSkill(y, 'pace') - asSkill(x, 'pace')).indexOf(id);
  const s1 = [ts.indexOf(sfTeam(id).id) < ts.length / 2 ? 'His car is in the better half of the grid.' : 'His car is in the weaker half of the grid.', sp < B.length / 2 ? 'He is one of the faster Black Spoons on paper.' : 'He is one of the slower Black Spoons on paper.', best <= 6 ? 'He has finished in the top six this season.' : best < 99 ? 'He has not finished in the top six this season.' : 'He has not finished a race this season.', ret ? `He has retired ${ret === 1 ? 'once' : wpNum(ret) + ' times'} this season.` : 'He has not retired this season.'];
  const s2 = [a < 25 ? 'He is younger than 25.' : a < 30 ? 'He is 25 to 29 years old.' : a < 35 ? 'He is 30 to 34 years old.' : 'He is 35 or older.', CS_EU.includes(d.nat) ? 'He comes from Europe.' : 'He comes from outside Europe.', `His best skill is ${AS_SK[sk].toLowerCase()}.`, L.white.some(w => asMates(w, id)) ? 'His team-mate is a White Spoon.' : 'He has no White Spoon as a team-mate.'];
  return [wcShuf(s1)[0], ...wcShuf(s2).slice(0, 2)];
}
function csPickInit() { const L = G.cwar, w = csTop(csIn().filter(id => L.white.includes(id)), L.wp), b = csIn().filter(id => L.black.includes(id)); b.forEach(id => { L.clue[id] = csClues(id, b); }); L.picks = { ord: w.slice(0, b.length), opp: b.sort((x, y) => (L.codes[x] < L.codes[y] ? -1 : 1)), ch: {} }; L.todo.push({ t: 'pick' }); }
const csPickNow = () => { const P = G.cwar.picks; return P ? P.ord.find(id => !P.ch[id]) || null : null; }, csPickOpts = () => { const P = G.cwar.picks; return P.opp.filter(id => !Object.values(P.ch).includes(id)); };
function csPick(o) {
  const L = G.cwar, P = L.picks, me = csPickNow(); if (!me || !csPickOpts().includes(o)) return; const only = csPickOpts().length === 1; P.ch[me] = o; csSay(only ? `${csShow(o)} is left for ${sfNm(me)}.` : `${sfNm(me)} picks ${csShow(o)}.`); const O = csPickOpts(); if (O.length === 1 && csPickNow()) return csPick(O[0]); if (csPickNow()) return;
  L.pairs = P.ord.map(a => ({ a, b: P.ch[a], legs: [], win: null })); csNext();
}
const csPickAi = () => { const O = csPickOpts(); if (O.length) csPick(wcShuf(O.slice())[0]); };
function csPairEnd(P, w, how) {
  const L = G.cwar, l = w === P.a ? P.b : P.a, n = d => P.legs.filter(x => x === d).length, sc = how ? ` (${how})` : ` ${n(w)}\u2060–\u2060${n(l)}`, code = L.codes[P.b]; P.win = w; if (how) P.how = how;
  if (w === P.b) { L.rev[w] = 1; const d = G.drivers[w]; if (d) { L.cons[w] = Math.min(CS_CONS, Math.max(0, 99 - d.cons)); d.cons = Math.round((d.cons + L.cons[w]) * 10) / 10; } csSay(`${code} beats ${sfNm(P.a)}${sc}, and the mask comes off: it is ${sfNm(w)}!`, true); } else csSay(`${sfNm(w)} beats ${code}${sc}. Behind the name was ${sfNm(l)}.`, true);
  csOut(l, 'D', `lost to ${sfNm(w)}`);
}
// the extra consistency is only for this season
function csUndo() { const L = G && G.cwar; if (!L || !L.cons) return; Object.entries(L.cons).forEach(([id, v]) => { const d = G.drivers[id]; if (d && v) d.cons = Math.round((d.cons - v) * 10) / 10; }); L.cons = {}; }

// ---------- the squads ----------
function csSquadInit() {
  const L = G.cwar, o = csTop(csIn()); if (o.length % 2) { L.bye = o.shift(); csSay(`${sfNm(L.bye)} has the best results of the ${o.length + 1} drivers who are left and goes straight to the Infinite Gauntlet.`, true); } L.sq = { m: [[o[0]], [o[1]]], free: o.slice(2), t: [0, 0] }; csSay(`${sfNm(o[0])} and ${sfNm(o[1])} are the captains of the Squad Battle.`, true); if (L.sq.free.length) L.todo.push({ t: 'draft' });
}
const csCap = () => { const S = G.cwar.sq; return S && S.free.length ? S.m[0].length <= S.m[1].length ? 0 : 1 : -1; };
function csDraft(id) { const L = G.cwar, S = L.sq, c = csCap(); if (c < 0 || !S.free.includes(id)) return; const cap = S.m[c][0], only = S.free.length === 1; S.m[c].push(id); S.free = S.free.filter(x => x !== id); csSay(only ? `${sfNm(id)} is left for the squad of ${sfNm(cap)}.` : `${sfNm(cap)} picks ${sfNm(id)}.`); if (S.free.length === 1) return csDraft(S.free[0]); if (!S.free.length) { L.todo.shift(); csNext(); } }
function csDraftAi() { const L = G.cwar, F = L.sq.free.slice().sort((a, b) => L.str[b] - L.str[a]); csDraft(Math.random() < 0.75 ? F[0] : F[Math.min(1, F.length - 1)]); }
function csSquadEnd(o) {
  const L = G.cwar, S = L.sq, w = S.t[0] !== S.t[1] ? S.t[0] < S.t[1] ? 0 : 1 : S.m[0].includes(o[0]) ? 0 : 1; S.win = w; csSay(`The squad of ${sfNm(S.m[w][0])} wins the Squad Battle ${S.t[w]} to ${S.t[1 - w]}. ${sfList(S.m[w].map(sfNm))} go on.`, true);
  const q = csP().n, wild = csKit().find(id => L.K[id].n >= Math.min(q, 2) && csAvg(id) > 0 && sfFit(id)); L.wild = wild || null; if (wild) csSay(`${sfNm(wild)} leads the Second Kitchen with ${csAvg(wild).toFixed(1)} points a race and gets a place in the Survival Shootout.`, true); L.todo.push({ t: 'shoot', ids: S.m[1 - w].concat(wild ? [wild] : []) });
}
function csShootEnd(ids, dry) { const L = G.cwar, go = ids.slice(0, 2), no = ids.slice(2); go.forEach(id => { if (L.st[id] === 'out') { L.st[id] = 'in'; delete L.outAt[id]; csSay(`${sfNm(id)} is back in the fight for the title.`, true); } }); csSay(`Survival Shootout: ${sfList(go.map(sfNm))} go on to the Infinite Gauntlet.`, true); no.slice().reverse().forEach(id => csOut(id, 'Q', dry ? 'could not race in the Survival Shootout' : 'Survival Shootout')); }

// ---------- what follows by itself ----------
function csNext() {
  const L = G.cwar; let g = 0;
  while (g++ < 60) {
    const T = L.todo[0]; if (!T) break; if (T.t === 'pick') { if (csPickNow()) return; L.todo.shift(); continue; } if (T.t === 'draft') { if (L.sq.free.length) return; L.todo.shift(); continue; }
    if (T.t === 'duel') { const P = L.pairs[T.i], f = [P.a, P.b].map(sfFit); if (f[0] && f[1]) return; L.todo.shift(); csPairEnd(P, f[0] || !f[1] ? P.a : P.b, 'the other driver could not race'); continue; }
    if (T.t === 'shoot') { const f = T.ids.filter(sfFit); if (f.length > 2) return; L.todo.shift(); csShootEnd(f.concat(T.ids.filter(x => !f.includes(x))), true); continue; }
    if (T.t === 'final') { const ids = [L.gf.a, L.gf.b].filter(Boolean), f = ids.filter(sfFit); if (f.length > 1) return; L.todo.shift(); csCrown(f.concat(ids.filter(x => !f.includes(x))), 'the other driver could not race'); continue; } L.todo.shift();
  }
  if (L.todo.length || !L.open) return; const H = L.open; if (H.st === 'D' && L.plan[H.round].st === 'Q' && !L.sq) { csSquadInit(); if (L.todo.length) return csNext(); }
  H.P = Object.fromEntries(L.pool.map(id => [id, L.sc[id]])); H.ord = csOrder(); L.hist.push(H); L.open = null; L.done = H.round;
}
function csCrown(ids, how) {
  const L = G.cwar; L.fin = ids; L.names = Object.fromEntries(csOrder().map(id => [id, [sfNm(id), sfTeam(id).name, sfTeam(id).color]])); csSay(`${sfNm(ids[0])}${L.codes[ids[0]] ? ', once a Black Spoon,' : ''} beats ${sfNm(ids[1])}${how ? ` (${how})` : ''} in the Grand Final and wins the Class Wars of ${G.year}.`, true); csUndo();
}

// ---------- the sessions on the track ----------
function csSession(T) {
  const L = G.cwar; if (T.t === 'duel') { const P = L.pairs[T.i], ids = [P.a, P.b]; return { k: 'cs', t: 'duel', key: 'd' + T.i, ids, laps: CS_DL, two: true, joker: null, title: 'Class Duel', say: `Class Wars · Class Duel · ${ids.map(sfNm).join(' against ')} · an out lap and ${CS_DL} timed laps, the best average wins.` }; }
  if (T.t === 'shoot') { const ids = T.ids.filter(sfFit); return { k: 'cs', t: 'shoot', key: 'S', ids, laps: CS_SL, two: false, joker: null, title: 'Survival Shootout', say: `Class Wars · Survival Shootout · ${ids.map(sfCd).join(', ')} · an out lap and ${CS_SL} timed laps. The best two averages go on.` }; }
  const ids = [L.gf.a, L.gf.b]; return { k: 'cs', t: 'final', key: 'F', ids, laps: CS_FL, two: true, eq: true, joker: T.jk, title: 'Grand Final', say: `Class Wars · Grand Final · ${ids.map(sfNm).join(' against ')} · an out lap and ${CS_FL} timed laps in equal cars, the best average wins. ${ids.map(id => T.jk[id] ? `${sfCd(id)}: Joker Lap on timed lap ${T.jk[id]}` : `${sfCd(id)}: no Joker Lap`).join('. ')}.` };
}
function csDone(X, rows) {
  const L = csL(), T = L && L.todo[0]; if (!T || !L.open || T.t !== X.t) return; L.todo.shift(); const ids = rows.map(r => r.id); L.open.ses.push({ n: X.t === 'duel' ? `Class Duel, ${sfSur(X.ids[0])} against ${sfSur(X.ids[1])}` : X.title, rows });
  if (X.t === 'duel') csPairEnd(L.pairs[T.i], ids[0], 'duel on the track'); else if (X.t === 'shoot') csShootEnd(ids.concat(T.ids.filter(x => !ids.includes(x)))); else csCrown(ids); csNext();
}
function csDry(T) { const X = csSession(T), v = id => (X.eq ? (G.drivers[id].pace || 75) * 0.6 : sfStr(id)) - (X.joker && X.joker[id] ? 0.6 : 0) + (Math.random() + Math.random() + Math.random() - 1.5) * 9, o = X.ids.map(id => [id, v(id)]).sort((a, b) => b[1] - a[1]); csDone(X, o.map(([id]) => ({ id, avg: null, best: null, cnt: X.laps, n: X.laps, out: null, jk: 0, tl: [], tf: [] }))); }
function csRunTask(sim) { const L = csL(), T = L && L.todo[0]; if (!T || !['duel', 'shoot', 'final'].includes(T.t)) return; if (!sfRun(csSession(T), sim)) { WK.sx = null; csDry(T); } }
function csAuto(real) {
  const L = csL(); if (!L) return; let k = 0;
  while (csPending() && k++ < 400) { if (!L.open) { csOpenRound(); continue; } const T = L.todo[0]; if (!T) { csNext(); continue; } if (T.t === 'pick') csPickAi(); else if (T.t === 'draft') csDraftAi(); else if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) csRunTask(true); else csDry(T); }
}

// ---------- the weekend: drivers who come and go ----------
function csWeekend() {
  const L = csInit(), p = csP(); WK.cs = { r: G.round }; WK.done107 = WK.done107s = true;   // the grid limit stays, the 107% rule is off
  const open = !(L.sq && L.sq.win != null); L.pool.filter(id => (L.st[id] === 'in' || open && L.st[id] === 'out') && !sfEntered(id) && !sfBack(id)).forEach(id => {   // he does not come back: the new driver of his team takes over his place, his class and half of his points
    const to = sfHeir(id, x => L.pool.includes(x)); if (!to) return; const sw = A0 => A0 ? A0.map(x => x === id ? to : x) : A0, half = o => { if (o[id] != null) o[to] = Math.floor(o[id] / 2); }; L.pool.push(to); L.str[to] = Math.round(sfStr(to) * 10) / 10; [L.sc, L.gp, L.wp].forEach(half); L.white = sw(L.white); L.black = sw(L.black); if (L.codes[id]) { L.codes[to] = L.codes[id]; L.clue[to] = L.clue[id]; }
    if (L.rev[id]) L.rev[to] = 1; L.pairs.forEach(P => { if (P.win) return; if (P.a === id) P.a = to; if (P.b === id) P.b = to; P.legs = sw(P.legs); }); if (L.sq) { L.sq.m = L.sq.m.map(sw); L.sq.free = sw(L.sq.free); } if (L.bye === id) L.bye = to; if (L.gf) ['a', 'b'].forEach(k => { if (L.gf[k] === id) L.gf[k] = to; });
    L.st[to] = L.st[id]; if (L.st[id] === 'out') { L.outAt[to] = Object.assign({}, L.outAt[id]); L.K[to] = { n: L.K[id].n, p: Math.floor(L.K[id].p / 2) }; } const m = csMask(id); L.took[to] = id; L.st[id] = 'gone'; L.outAt[id] = { st: L.outAt[id] ? L.outAt[id].st : p.st === 'S' ? 'G' : p.st, r: L.done + 1, k: L.n++, how: `left; ${sfNm(to)} took over` }; csSay(`${sfNm(to)} takes over the place of ${sfNm(id)}${m ? ' among the Black Spoons' : ''} with half of the points.`, true);
  });
  if (p.st === 'F') csIn().filter(id => !sfEntered(id)).forEach(id => { const c = csOrder().find(o => L.st[o] === 'out' && sfEntered(o)); if (!c) return; L.st[c] = 'in'; delete L.outAt[c]; L.st[id] = 'out'; L.outAt[id] = { st: 'W', r: L.done + 1, k: L.n++, how: 'missed the Grand Final' }; L.K[id] = L.K[id] || { n: 0, p: 0 }; L.sub.push([L.done + 1, id, c]); csSay(`${sfNm(id)} can't race. ${sfNm(c)}, the last driver who went out, steps into the Grand Final.`, true); });
}
A.endseason = (function (prev) { return function () { if (csOn() && csL() && csL().fin) csUndo(); return prev.apply(this, arguments); }; })(A.endseason);

// ---------- on the screen ----------
const csTile = (id, x = '', cls = '', a = '') => { if (!csMask(id)) return sfTile(id, x, cls, a); const k = a ? 'button' : 'div'; return `<${k} class="ws-t cs-m ${cls}" style="--tc:#2B313C;--ti:#E4E7EC" ${a}><b>${esc(G.cwar.codes[id])}</b><span>${x}</span></${k}>`; };
const csSteps = () => sfSteps(G.cwar, st => ({ S: 'Seeding', G: 'Gauntlet', D: 'Class Duels' })[st] || CS_ST[st]), csCrownBox = () => { const L = G.cwar; return L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} wins the Class Wars of ${G.year}</div>` : ''; };
const csRow = (id, c, x = '') => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), cls: x, c });
// the two classes: the White Spoons by their points, the Black Spoons as two lists that nobody connects
function csSeedBox() { const L = G.cwar, o = csTop(csIn()); return pgBox('Class Seeding', pgTable([['#', 8, 'n'], ['Driver', 50], ['Best on paper', 22, 'ra hm'], ['Pts', 20, 'ra']], o.map((id, i) => csRow(id, [i + 1, pgDrv(G.drivers[id]), L.str[id].toFixed(0), `<b>${L.sc[id]}</b>`], i === L.W ? 'cut' : ''))), `The top ${wpNum(L.W)} become White Spoons`, 'ws-pl'); }
function csClassBox() {
  const L = G.cwar, w = csTop(csIn().filter(id => L.white.includes(id)), L.wp), b = csIn().filter(id => L.black.includes(id)), p = csP(), left = p.st === 'G' ? p.n - p.i : 0, k = left ? Math.ceil(Math.max(0, b.length - L.W) / left) : 0, mine = csTop(b, L.gp), my = b.filter(sfMine), pick = L.todo.some(t => t.t === 'pick');
  const W = pgBox('White Spoons', pgTable([['#', 10, 'n'], ['Driver', 64], ['Pts', 26, 'ra']], w.map((id, i) => csRow(id, [i + 1, pgDrv(G.drivers[id]), `<b>${L.wp[id] || 0}</b>`]))) + pgTx('They can’t go out in the Gauntlet. The points decide who picks his opponent first.'), 'The order of the pick', 'ws-pl'), B = pgBox('Black Spoons', `${my.map(id => pgKv(`${esc(sfNm(id))}, ${esc(L.codes[id])}`, `${fiaOrd(mine.indexOf(id) + 1)} of ${b.length}, ${L.gp[id] || 0} pts`)).join('')}${left && !pick ? pgTx(`${b.length} are left for ${wpNum(L.W)} places. After the next race ${k ? `${wpNum(k)} go${k > 1 ? '' : 'es'} out` : 'nobody goes out'}. Their points stay hidden.`) : ''}<h4 class="as-h">The names, from A to Z</h4><div class="ws-opts">${b.slice().sort((x, y) => sfSur(x).localeCompare(sfSur(y))).map(id => sfTile(id, `<small>${esc(s5First(sfNm(id)).trim())}</small>`)).join('')}</div><h4 class="as-h">The code names, from A to Z</h4><div class="ws-opts">${b.map(id => L.codes[id]).sort().map(c => `<div class="ws-t cs-m" style="--tc:#2B313C;--ti:#E4E7EC"><b>${esc(c)}</b><span></span></div>`).join('')}</div>`, `${b.length} left`, 'ws-pl'); return pick ? B + W : W + B;
}
function csPairBox() {
  const L = G.cwar, n = (P, d) => P.legs.filter(x => x === d).length, p = L.plan.find(x => x.st === 'D'); return pgBox('Blind Class Duels', `<div class="hs-ds">${L.pairs.map(P => `<div class="hs-du">${sfTile(P.a, `<em>${n(P, P.a)}</em>`, P.win && P.win !== P.a ? 'l' : '')}<em>v</em>${csTile(P.b, `${P.how ? '<small>duel</small>' : ''}<em>${n(P, P.b)}</em>`, P.win && P.win !== P.b ? 'l' : '')}</div>`).join('')}</div>`, `${p.n > 1 ? `${wpNum(p.n)} races` : 'One race'}, then a duel if it is level`, 'ws-pl');
}
function csSquadBox() {
  const L = G.cwar, S = L.sq, H = (L.open && L.open.st === 'Q' ? L.open : L.hist.slice().reverse().find(h => h.st === 'Q')) || null; if (!S) return ''; return pgBox('Squad Battle', `<div class="ws-gs n2">${S.m.map((q, i) => `<div><h4 class="as-h">Squad ${esc(sfSur(q[0]))}: ${S.t[i]}</h4>${q.map((id, j) => sfTile(id, `<small>${j ? '' : 'captain'}</small>${H && H.pts[id] && H.sq ? `<em>${H.pts[id]}</em>` : ''}`, S.win != null && S.win !== i ? 'l' : '')).join('')}</div>`).join('')}</div>${S.free.length ? `<h4 class="as-h">Still free</h4><div class="ws-opts">${S.free.map(id => sfTile(id)).join('')}</div>` : ''}${L.bye ? pgTx(`${esc(sfNm(L.bye))} goes straight to the Infinite Gauntlet.`) : ''}`, 'The lower total of places wins', 'ws-pl');
}
function csWaveBox() {
  const L = G.cwar, T = L.wave[L.wave.length - 1], I = csOrder().filter(id => L.st[id] === 'in' && !(L.fin || []).includes(id)); if (!T) return pgBox('Infinite Gauntlet', pgTable([['', 6, 'n'], ['Driver', 60], ['Season results', 34, 'ra']], I.map(id => csRow(id, ['', pgDrv(G.drivers[id]), `${L.sc[id]} pts`]))) + pgTx('The places in qualifying and in the race are added up. The highest total goes out.'), `${I.length} drivers`, 'ws-pl');
  const o = Object.keys(T).sort((a, b) => T[a][2] - T[b][2]), cut = o.findIndex(id => L.st[id] !== 'in' && !(L.fin || []).includes(id) && L.outAt[id] && L.outAt[id].st === 'W'); return pgBox(`Infinite Gauntlet, wave ${L.wave.length}`, pgTable([['#', 8, 'n'], ['Driver', 41], ['Qualifying', 18, 'ra'], ['Race', 14, 'ra'], ['Total', 19, 'ra']], o.map((id, i) => csRow(id, [i + 1, pgDrv(G.drivers[id]), T[id][0], T[id][1], `<b>${T[id][0] + T[id][1]}</b>`], `${i === cut ? 'cut' : ''} ${cut >= 0 && i >= cut ? 'gone' : ''}`))), 'Places among the drivers who were left', 'ws-pl');
}
const csFinBox = () => { const L = G.cwar, I = L.fin || csTop(csIn()); return pgBox('Grand Final', `<div class="hs-du">${sfTile(I[0], L.fin ? '<em>Won</em>' : '', '')}<em>v</em>${sfTile(I[1], '', L.fin ? 'l' : '')}</div>`, '', 'ws-pl'); };
function csKitBox() {
  const L = G.cwar, K = csKit(); if (!K.length) return ''; const open = L.wild == null && !(L.sq && L.sq.win != null); return pgBox('The Second Kitchen', pgTable([['#', 8, 'n'], ['Driver', 38], ['Went out', 28, 'hm'], ['Races', 11, 'ra'], ['Average', 15, 'ra']], K.map((id, i) => csRow(id, [i + 1, pgDrv(G.drivers[id]), esc(CS_ST[L.outAt[id].st]), L.K[id].n, `<b>${csAvg(id).toFixed(1)}</b>`]))) + pgTx(open ? 'The drivers who are out score 10, 8, 6, 5, 4, 3, 2 and 1 among themselves. The best average after the Squad Battle gets a place in the Survival Shootout.' : 'The Second Kitchen is closed. The average decides the places of those who went out in the same stage.'), 'Points per race', 'ws-pl');
}
function csOutBox() { const L = G.cwar, O = csOrder(); return L.fin ? pgBox('The final order', pgTable([['#', 8, 'n'], ['Driver', 42], ['How', 50, 'ra']], O.map((id, i) => csRow(id, [i + 1, pgDrv(G.drivers[id]), esc(csHow(id))]))), '', 'ws-pl') : ''; }
const csHow = id => { const L = G.cwar, o = L.outAt[id]; return L.fin && L.fin[0] === id ? 'Class Wars champion' : L.fin && L.fin[1] === id ? 'Lost the Grand Final' : !o ? '' : /^(left|missed)/.test(o.how) ? o.how[0].toUpperCase() + o.how.slice(1) : o.st === 'Q' ? 'Survival Shootout' : `${CS_ST[o.st]}, ${o.how}`; };
// the boxes of a stage
function csStage(st) { const L = G.cwar; return st === 'S' && !L.white ? csSeedBox() : st === 'S' || st === 'G' ? L.pairs.length ? csPairBox() : csClassBox() : st === 'D' ? csPairBox() : st === 'Q' ? csSquadBox() + (L.pairs.length ? csPairBox() : '') : st === 'W' ? csWaveBox() + csSquadBox() : csFinBox() + csWaveBox(); }
function csPickHtml() {
  const L = G.cwar, P = L.picks, me = csPickNow(), mine = me && sfMine(me); return `<p>The White Spoons pick a code name, the best of the Gauntlet first. You know the names that are left, but not who is who.</p>${P.ord.map((id, i) => `<div class="sf-vs">${sfTile(id, `<small>${fiaOrd(i + 1)}</small>`)}<em>v</em>${P.ch[id] ? csTile(P.ch[id]) : `<div class="ws-t e">${id === me ? 'picks now' : 'Open'}</div>`}</div>`).join('')}${me ? `<h3>${mine ? `Your pick for ${esc(sfSur(me))}` : 'Still free'}</h3>${csPickOpts().map(id => `<div class="cs-cl">${csTile(id, sfMine(id) ? `<small>${esc(L.codes[id])}, your driver</small>` : '', '', mine ? `data-a="cspick" data-v="${id}"` : '')}<p>${L.clue[id].map(esc).join(' ')}</p></div>`).join('')}` : ''}`;
}
function csTaskHtml(T) {
  const L = G.cwar; if (T.t === 'pick') return `<h3>The blind pick</h3>${csPickHtml()}`;
  if (T.t === 'draft') { const S = L.sq, c = csCap(), cap = S.m[c][0], mine = sfMine(cap); return `<h3>${mine ? `Your pick for the squad of ${esc(sfSur(cap))}` : `The squad of ${esc(sfSur(cap))} picks`}</h3><p>The captains pick in turn. In every race the finishing places of each squad are added up, and the lower total goes on. The number is driver and car on paper.</p><div class="ws-opts">${S.free.map(id => sfTile(id, `<small>${L.str[id].toFixed(0)}</small>`, '', mine ? `data-a="csdraft" data-v="${id}"` : '')).join('')}</div>`; }
  if (T.t === 'duel') { const P = L.pairs[T.i]; return `<h3>Class Duel on the track</h3><p>It is level.${csMask(P.b) ? ` The mask comes off for the duel: ${esc(L.codes[P.b])} is ${esc(sfNm(P.b))}.` : ''} An out lap, then ${wpNum(CS_DL)} timed laps in their own cars. The best average stays in.</p><div class="sf-vs">${sfTile(P.a)}<em>v</em>${sfTile(P.b)}</div>`; }
  if (T.t === 'shoot') return `<h3>Survival Shootout</h3><p>An out lap, then ${wpNum(CS_SL)} timed laps, all together in their own cars. The best two averages go on to the Infinite Gauntlet.</p>${T.ids.map(id => sfTile(id, `<small>${id === L.wild ? 'from the Second Kitchen' : ''}</small>`)).join('')}`;
  return `<h3>Grand Final</h3><p>An out lap, then ${wpNum(CS_FL)} timed laps in equal cars. The best average wins the Class Wars. The Joker Lap costs ${WC_JOKER} seconds.${L.gf.gp ? ` ${esc(sfNm(L.gf.gp))} finished ahead in the Grand Prix and doesn’t have to take it.` : ''}</p><div class="sf-vs">${sfTile(L.gf.a)}<em>v</em>${sfTile(L.gf.b)}</div>${[L.gf.a, L.gf.b].map(id => pgKv(`Joker Lap of ${esc(sfSur(id))}`, T.jk[id] ? `Lap ${T.jk[id]}` : 'None')).join('')}`;
}
function csToday(H) {
  const L = G.cwar, nx = L.plan[H.round], M = L.pool.filter(id => sfMine(id) && L.st[id] !== 'gone'), k = H.out.map(id => sfTile(id, `<small>${L.st[id] === 'in' ? 'back' : L.codes[id] ? esc(L.codes[id]) : 'out'}</small>`, 'l')).join('');
  return `<h3>${CS_ST[H.st]}${H.n > 1 ? `, race ${H.i + 1} of ${H.n}` : ''}</h3>${L.fin ? sfTile(L.fin[0], '<small>champion</small>') : k ? `<p>Out today:</p>${k}` : ''}${M.length ? `<h3>Your drivers</h3>${M.map(id => pgKv(esc(sfNm(id)), esc(csWhere(id)))).join('')}` : ''}${nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${CS_ST[nx.st]}${nx.n > 1 ? `, race ${nx.i + 1} of ${nx.n}` : ''}.`)}` : ''}`;
}
function csPageHtml() {
  const L = G.cwar, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], st = T && T.t === 'draft' ? 'Q' : T && T.t === 'pick' ? 'G' : H ? H.st : 'S', main = csSteps() + csCrownBox() + csOutBox() + csStage(!T && !L.fin && L.plan[L.done].st !== st && ['Q', 'W', 'F'].includes(L.plan[L.done].st) && st !== 'W' ? L.plan[L.done].st : st) + csKitBox();
  const ses = H ? H.ses.slice().reverse().map(x => `<h3>${esc(x.n)}</h3>${x.rows[0] && x.rows[0].avg != null ? sfSess(x.rows) : x.rows.map((r, i) => sfTile(r.id, i ? '' : '<em>Won</em>', i ? 'l' : 'w')).join('')}`).join('') : '', side = (T ? csTaskHtml(T) : H ? csToday(H) : '') + (H ? sfFeed(L, 12, H.round) : '') + ses, sp = '<span class="sp"></span>', skip = sfBt('csskip', 'Skip to the end of the round');
  const mine = T && (T.t === 'pick' ? csPickNow() && sfMine(csPickNow()) : T.t === 'draft' && sfMine(L.sq.m[csCap()][0])), foot = !T ? '' : T.t === 'pick' || T.t === 'draft' ? sp + skip + sfBt('csai', mine ? 'Let the AI pick' : 'Show the next pick', mine ? '' : SF_PRI) : sp + skip + sfBt('csrun', 'Simulate it', 'data-v="sim"') + sfBt('csrun', 'Watch it', SF_PRI);
  return { main, side, foot };
}
A.cspick = el => { const me = csL() && csPickNow(); if (!me || !sfMine(me)) return; csPick(el.dataset.v); sfDraw(); };
A.csdraft = el => { const c = csL() ? csCap() : -1; if (c < 0 || !sfMine(G.cwar.sq.m[c][0])) return; csDraft(el.dataset.v); sfDraw(); };
A.csai = () => { const T = csL() && G.cwar.todo[0]; if (!T) return; if (T.t === 'pick') csPickAi(); else if (T.t === 'draft') csDraftAi(); sfDraw(); };
A.csrun = el => { const sim = el && el.dataset.v === 'sim'; csRunTask(sim); if (sim) sfDraw(); };
A.csskip = () => { csAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
let CS_RN = null;
function csRulesHtml() {
  const L = csL(), N = G.cal.length, n = L ? L.pool.length : (CS_RN && CS_RN[0] === G.year + ':' + N ? CS_RN : CS_RN = [G.year + ':' + N, sfRegulars().length])[1], S = csShape(N, n), rd = st => { const a = S.plan.findIndex(p => p.st === st), k = S.plan.filter(p => p.st === st).length; return k > 1 ? `rounds ${a + 1} to ${a + k}` : `round ${a + 1}`; }, g = S.plan.some(p => p.st === 'G'), dn = S.plan.filter(p => p.st === 'D').length;
  const li = [`<b>Class Seeding, ${rd('S')}.</b> All ${n} regular drivers of ${G.year} start. The winner scores 2 points for every car, and each place below 2 fewer. The best ${wpNum(S.W)} become White Spoons, the others are Black Spoons and get a code name. Level drivers are ranked by driver and car on paper.`,
    g ? `<b>Black Spoon Gauntlet, ${rd('G')}.</b> The Black Spoons score against each other. After every race the lowest go out, until ${wpNum(S.W)} are left. The White Spoons can’t go out. They race for the order of the pick.` : '',
    `<b>Blind Class Duels, ${rd('D')}.</b> Each White Spoon picks a code name with three clues. The one who finishes ahead ${dn > 1 ? 'more often' : ''} goes on. If both retire, nobody wins the race. If it is level, ${wpNum(CS_DL)} timed laps on the track decide. A Black Spoon who wins takes off the mask and gets ${CS_CONS} points of consistency for the rest of the season.`,
    `<b>Squad Battle, ${rd('Q')}.</b> The two drivers with the best results are captains and pick their squads in turn. The finishing places are added up, and the lower total goes on. With an odd number the best driver goes straight through.`,
    `<b>The Second Kitchen.</b> The drivers who are out race on for the best average. After the Squad Battle its leader gets a place in the Survival Shootout.`, `<b>Survival Shootout.</b> The losing squad and the guest from the Second Kitchen race over ${wpNum(CS_SL)} timed laps on the track. The best two go on.`,
    `<b>Infinite Gauntlet, ${rd('W')}.</b> The places in qualifying and in the race are added up. The highest total goes out, until two are left.`, `<b>Grand Final, round ${N}.</b> After the Grand Prix, ${wpNum(CS_FL)} timed laps in equal cars. Each driver takes one Joker Lap, but not the one who finished ahead in the Grand Prix.`, 'Your own drivers are always shown by name.', 'The constructors score their normal points. The 107% rule is off, the grid limit stays.'];
  return `<ul class="lm-rules tb-rules">${li.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function csHQ() { const L = csInit(); if (!L) return '<p>The Class Wars are not running this season.</p>'; return `${csSteps()}${csCrownBox()}${csOutBox()}${csStage(csP().st)}${csKitBox()}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(L, 14)}` : ''}<h3 class="grp-h">Rules</h3>${csRulesHtml()}`; }
// where a driver stands, in a few words
function csWhere(id) {
  const L = G.cwar, st = csP().st; if (L.fin && L.fin.includes(id)) return L.fin[0] === id ? 'Champion' : 'Second'; if (L.st[id] === 'gone') return 'Left'; if (!L.st[id]) return 'Guest'; if (L.st[id] === 'out') return L.outAt[id].st < 'Q' ? `Out, Second Kitchen ${fiaOrd(csKit().indexOf(id) + 1)}` : L.outAt[id].st === 'Q' ? 'Out in the Survival Shootout' : 'Out in the Infinite Gauntlet'; if (!L.white) return `${fiaOrd(csTop(csIn()).indexOf(id) + 1)}, ${L.sc[id]} pts`;
  if (st === 'S' || st === 'G' || st === 'D') return L.white.includes(id) ? 'White Spoon' : L.rev[id] ? 'Black Spoon, unmasked' : 'Black Spoon'; if (st === 'Q') return L.bye === id ? 'Straight through' : L.sq && L.sq.m.findIndex(q => q.includes(id)) >= 0 ? `Squad ${sfSur(L.sq.m.find(q => q.includes(id))[0])}` : 'Squad Battle'; return st === 'W' ? 'Infinite Gauntlet' : 'Grand Final';
}
function csHeadline() {
  const L = G.cwar, st = csP().st, I = csIn(); if (L.done < G.results.length) return null; if (L.fin) return { ic: '🥄', title: `${sfNm(L.fin[0])} wins the Class Wars!`, text: `He beat ${sfNm(L.fin[1])} in the Grand Final.`, hot: true };
  if (!L.white) { const o = csTop(I); return { ic: '🥄', title: 'Class Wars: who becomes a White Spoon?', text: `${sfNm(o[0])} leads the Seeding. ${sfNm(o[L.W - 1])} holds the last place.`, hot: true }; }
  const tx = { G: `${I.filter(id => L.black.includes(id)).length} Black Spoons are left for ${wpNum(L.W)} places.`, D: `${L.pairs.filter(P => P.legs.filter(x => x === P.b).length > P.legs.filter(x => x === P.a).length).length} of ${L.pairs.length} Black Spoons are ahead.`, Q: L.sq ? `Squad ${sfSur(L.sq.m[0][0])} against squad ${sfSur(L.sq.m[1][0])}, ${L.sq.t[0]} to ${L.sq.t[1]}.` : '', W: `${I.length} drivers are left, and two reach the final.`, F: `${sfList(I.map(sfSur))} race for the title.` }; return { ic: '🥄', title: `Class Wars: ${CS_ST[st]}`, text: tx[st] || '', hot: true };
}

// ---------- the weekend page and the live board ----------
function csNowText() {
  const L = G.cwar, p = csP(), of = p.n > 1 ? `, race ${p.i + 1} of ${p.n}` : '', my = csIn().filter(id => sfMine(id) && sfEntered(id)), vs = id => { const P = L.pairs.find(q => !q.win && (q.a === id || q.b === id)); return P ? P.a === id ? P.b : P.a : null; };
  return `${CS_ST[p.st]}${of}. ${p.st === 'S' ? `The best ${wpNum(L.W)} become White Spoons.` : p.st === 'G' ? 'The White Spoons can’t go out here.' : p.st === 'D' ? my.filter(vs).map(id => `${esc(sfNm(id))} races ${esc(csShow(vs(id)))}.`).join(' ') : p.st === 'Q' ? L.sq ? `Squad ${esc(sfSur(L.sq.m[0][0]))} against squad ${esc(sfSur(L.sq.m[1][0]))}, ${L.sq.t[0]} to ${L.sq.t[1]}.` : '' : p.st === 'W' ? 'The places in qualifying and in the race are added up, and the highest total goes out.' : `${esc(sfList(csIn().map(sfNm)))} race for the title. Who finishes ahead today has no Joker Lap in the duel after the race.`}`;
}
WKF.cs = {
  on: () => !!(WK && WK.cs && csL()), name: 'Class Wars', tab: 'Class Wars', html: () => { const L = G.cwar, H = L.hist[L.hist.length - 1]; return csSteps() + csStage(WK.stage === 'results' && H && H.round === WK.round + 1 ? H.st : csP().st) + csKitBox(); },
  next() { if (!['fp', 'grid'].includes(WK.stage) || WK.stage === 'fp' && WK.session > 1) return null; const f = WKF.cs.next; let x; WKF.cs.next = null; try { x = wpNow(); } finally { WKF.cs.next = f; } if (!x || !x.text) return x; x.text = x.text.slice(0, 1).concat(csNowText()); return x; }
};
function csBoard(R) {
  const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = csL(); if (!el || !L) return; const run = R.order(), at = new Map(run.map((c, i) => [c.d.id, [c, i]])), p = csP(), st = p.st, hd = (t, x = '') => `<tr class="sf-h"><td colspan="4"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</td></tr>`, M = new Map(run.map((c, i) => [c.d.id, { pos: c.out ? 900 : i + 1, out: !!c.out }]));
  const row = (id, i, a, b) => { const x = at.get(id); if (csMask(id) && st === 'D') return `<tr><td class="d"><div><b>${i + 1}</b><i style="background:#5B6472"></i><span class="cs-cn">${esc(L.codes[id])}</span></div></td><td>?</td><td>${a}</td><td><b>${b}</b></td></tr>`; return x ? `${s5Tr(x[0])}${s5Drv(x[0], i)}<td>${x[0].out ? 'Out' : 'P' + (x[1] + 1)}</td><td>${a}</td><td><b>${b}</b></td></tr>` : `<tr class="out"><td class="d"><div><b>${i + 1}</b><i style="background:${sfTeam(id).color}"></i><span>${esc(sfCd(id))}</span></div></td><td>Away</td><td>${a}</td><td><b>${b}</b></td></tr>`; };
  const ord = ids => ids.slice().sort((a, b) => (at.has(b) - at.has(a)) || (at.has(a) ? (!!at.get(a)[0].out - !!at.get(b)[0].out) || at.get(a)[1] - at.get(b)[1] : 0)), up = id => at.has(id) && !at.get(id)[0].out; let h = '', H = ['Driver', 'Race', 'Today', 'If it ends now']; const inn = csIn();
  const tab = (ids, P0, mul, cut, sm) => { const o = ord(ids), n = o.filter(id => at.has(id)).length, v = {}; o.forEach((id, i) => { v[id] = up(id) ? mul * (n - i) : 0; }); return ids.slice().sort((a, b) => (P0[b] || 0) + v[b] - (P0[a] || 0) - v[a] || L.str[b] - L.str[a]).map((id, i) => (i === cut ? hd(sm) : '') + row(id, i, v[id] ? '+' + v[id] : 0, (P0[id] || 0) + v[id])).join(''); };
  if (st === 'S') h = tab(L.pool.filter(id => L.st[id] === 'in'), L.sc, 2, p.last ? L.W : -1, 'Black Spoons');
  else if (st === 'G') { const b = inn.filter(id => L.black.includes(id)); h = hd('White Spoons', 'the order of the pick') + tab(inn.filter(id => L.white.includes(id)), L.wp, 1, -1) + hd('Black Spoons', 'today, without their points') + ord(b).map((id, i) => row(id, i, up(id) ? '+' + (b.filter(x => at.has(x)).length - i) : 0, sfMine(id) ? (L.gp[id] || 0) + (up(id) ? b.filter(x => at.has(x)).length - i : 0) : '')).join(''); }
  else if (st === 'D') { H = ['Driver', 'Race', 'Now', 'If it ends now']; L.pairs.slice().sort((x, y) => ([y.a, y.b].some(sfMine) ? 1 : 0) - ([x.a, x.b].some(sfMine) ? 1 : 0)).forEach(P => { const w = sfBeat(M, P.a, P.b), n = d => P.legs.filter(x => x === d).length + ((w > 0 ? P.a : w < 0 ? P.b : null) === d ? 1 : 0), o = n(P.b) > n(P.a) ? [P.b, P.a] : [P.a, P.b]; h += hd(`${esc(sfSur(P.a))} v ${esc(csMask(P.b) ? L.codes[P.b] : sfSur(P.b))}`) + o.map((id, i) => row(id, i, w && (w > 0 ? P.a : P.b) === id ? 'ahead' : '', n(id))).join(''); }); }
  else if (st === 'Q' && L.sq) { H = ['Driver', 'Race', 'Place', 'Squad']; const o = ord(inn.filter(id => id !== L.bye)), s = L.sq.m.map((q, i) => L.sq.t[i] + q.reduce((a, id) => a + (o.indexOf(id) + 1), 0)); (s[0] <= s[1] ? [0, 1] : [1, 0]).forEach(i => { h += hd(`Squad ${esc(sfSur(L.sq.m[i][0]))}`, `total ${s[i]}`) + ord(L.sq.m[i]).map((id, j) => row(id, j, o.indexOf(id) + 1, '')).join(''); }); }
  else if (st === 'W') { H = ['Driver', 'Race', 'Quali', 'Total now']; const Q = sfQuali({ round: WK.round + 1, rows: [] }), q = inn.slice().sort((a, b) => (Q.has(a) ? Q.get(a).pos : 900) - (Q.has(b) ? Q.get(b).pos : 900)), o = ord(inn), t = id => q.indexOf(id) + 1 + (o.indexOf(id) + 1) * 1.01, k = Math.ceil(Math.max(0, inn.length - 2) / (p.n - p.i)); inn.slice().sort((a, b) => t(a) - t(b)).forEach((id, i) => { if (i === inn.length - k) h += hd('Out if it ends now'); h += row(id, i, q.indexOf(id) + 1, Math.floor(t(id))); }); }
  else if (st === 'F') { H = ['Driver', 'Race', '', 'Final']; h = ord(inn).map((id, i) => row(id, i, '', i ? 'Joker Lap' : 'no Joker')).join(''); }
  if (st !== 'W' && st !== 'F') { const K = ord(L.pool.filter(id => L.st[id] === 'out' && at.has(id))); if (K.length) h += hd('The Second Kitchen', 'average') + K.map((id, i) => { const v = up(id) ? CS_KP[i] || 0 : 0, k = L.K[id]; return row(id, i, v ? '+' + v : 0, ((k.p + v) / (k.n + 1)).toFixed(1)); }).join(''); }
  setHtml(el, `<table class="s5t"><thead><tr>${H.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table>`);
}

// ---------- the FIA papers ----------
function csDocs(add) {
  const L = csL(), r = WK.round + 1, H = L.hist.find(h => h.round === r); if (!H || L.open) return; const st = H.st, p = L.plan[r - 1], n = (P, d) => P.legs.filter(x => x === d).length;
  if (st === 'S') add('csseed', `Class Seeding after Race ${H.i + 1}`, 'Championship Points', null, 185, ['POS', 'DRIVER', 'TODAY', 'POINTS'], csTop(L.pool.filter(id => H.P[id] != null), H.P).map((id, i) => [i + 1, sfNm(id), H.pts[id] || 0, H.P[id]]), [`The best ${wpNum(L.W)} become White Spoons.`]);
  if (L.white && (st === 'S' && p.last || st === 'G')) add('cscls', `White Spoons and Black Spoons after Round ${r}`, 'Decision', null, 190, ['CLASS', 'NAME OF THE DRIVER', 'STATUS'], L.white.map(id => ['White Spoon', sfNm(id), 'In']).concat(L.black.filter(id => !L.outAt[id] || L.outAt[id].r >= r).map(id => L.outAt[id] && L.outAt[id].st === 'G' ? [2, sfNm(id), `Out, was ${L.codes[id]}`] : [1, csMask(id) || !sfMine(id) ? L.codes[id] : csTag(id), 'In']).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => ['Black Spoon', x[1], x[2]])), ['The code names hide the drivers until their duel is decided.']);
  H.ses.forEach((x, i) => add('csses' + i, `${x.n} Classification`, 'Timing Sheet', null, 150 + i * 14, ['POS', 'DRIVER', 'AVERAGE', 'LAPS', 'JOKER LAP'], x.rows.map((q, j) => [j + 1, sfNm(q.id), q.avg != null ? fmtTime(q.avg) : '-', q.cnt, q.jk || '-']), ['An out lap, then timed laps. The best average wins.']));
  if (L.pairs.length && st === 'D') add('csduel', `Blind Class Duels after Race ${H.i + 1}`, 'Championship Points', null, 195, ['WHITE SPOON DRIVER', 'RESULT', 'BLACK SPOON DRIVER', 'WINNER'], L.pairs.map(P => [sfNm(P.a), `${n(P, P.a)}-${n(P, P.b)}`, csShow(P.b), P.win ? sfNm(P.win) : '-']), ['Level duels are decided on the track.']);
  if (H.sq) add('cssq', `Squad Battle after Race ${H.i + 1}`, 'Championship Points', null, 195, ['SQUAD', 'DRIVER', 'PLACE TODAY', 'TOTAL'], L.sq.m.flatMap((q, i) => q.map(id => [sfSur(q[0]), sfNm(id), H.pts[id] || '-', L.sq.t[i]])), ['The lower total goes on.']);
  if (H.wave) add('cswave', `Infinite Gauntlet, Wave ${H.i + 1}`, 'Championship Points', null, 195, ['POS', 'DRIVER', 'QUALIFYING', 'RACE', 'TOTAL', 'STATUS'], Object.keys(H.wave).sort((a, b) => H.wave[a][2] - H.wave[b][2]).map((id, i) => [i + 1, sfNm(id), H.wave[id][0], H.wave[id][1], H.wave[id][0] + H.wave[id][1], H.out.includes(id) ? 'Out' : 'In']), ['Places among the drivers who were left.']);
  if (csKit().length && !['W', 'F'].includes(st)) add('cskit', `The Second Kitchen after Round ${r}`, 'Championship Points', null, 205, ['POS', 'DRIVER', 'RACES', 'AVERAGE'], csKit().map((id, i) => [i + 1, sfNm(id), L.K[id].n, csAvg(id).toFixed(1)]), ['Its leader after the Squad Battle gets a place in the Survival Shootout.']);
  if (L.fin) add('csfin', 'Final Classification of the Class Wars', 'Championship Points', null, 215, ['POS', 'DRIVER', 'STATUS'], csOrder().map((id, i) => [i + 1, sfNm(id), csHow(id)]), [`${sfNm(L.fin[0])} is the World Champion of ${G.year}.`]);
}

SF.cs = {
  k: 'cs', name: 'Class Wars', short: 'Class Wars', col: 'Class', the: 'the Class Wars', on: csOn, st: csL, raw: G0 => G0.cwar, init: csInit, where: csWhere, sub: L => `${L.pool.filter(id => L.st[id] === 'in').length} drivers left`, rowHow: r => r.jk ? `Joker on lap ${r.jk}` : '',
  how: (L, id, i) => i === 0 ? 'Won the Grand Final' : i === 1 ? 'Lost the Grand Final' : L.outAt[id] ? L.outAt[id].st === 'Q' ? 'Survival Shootout' : CS_ST[L.outAt[id].st] : '',
  open: csOpenRound, pending: csPending, auto: csAuto, page: csPageHtml, done: csDone, go: () => csL().open ? 'Back to the Class Wars' : 'To the Class Wars', headline: csHeadline, order: csOrder, weekend: csWeekend, board: csBoard, docs: csDocs, hq: csHQ,
  noTO: () => { const L = G.cwar, st = csP().st, I = csIn(); return st === 'D' ? L.pairs.map(P => [P.a, P.b]) : st === 'W' || st === 'F' ? I.flatMap((a, i) => I.slice(i + 1).map(b => [a, b])) : []; }
};
sfPlanner({ k: 'cs', ic: 'spoon', name: 'Class Wars Season', text: 'White Spoons against masked Black Spoons, until two are left.', tab: 'class', min: 6, init: csInit, more: csRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = csL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i]; return { k: 'cs', ic: '🥄', s: { S: 'SEED ', G: 'GAUNT ', D: 'DUEL ', Q: 'SQUAD ', W: 'WAVE ' }[p.st] ? { S: 'SEED ', G: 'GAUNT ', D: 'DUEL ', Q: 'SQUAD ', W: 'WAVE ' }[p.st] + (p.i + 1) : 'FINAL', l: `Class Wars, ${{ S: 'Seeding', G: 'Gauntlet', D: 'Duels', Q: 'Squads', W: 'Wave', F: 'Grand Final' }[p.st]}${p.n > 1 ? ` ${p.i + 1} of ${p.n}` : ''}` }; }; })(rdFmt);
