// ===================== Amazing Race Season (a season format, switched on in the Season Planner) =====================
// Every Grand Prix is a leg; the pages, the sessions on the track and the planner are in sfkit.js.
// The check-in: 5 seconds for every place behind the first driver who is still in the race, plus the tasks. The Detour (one of two skills, every
// leg) and the Roadblock (one drawn skill, every third leg) take half of what the driver lacks to 100, plus a die times 2. The slowest go out;
// how many is not known before the check-in, and on some legs nobody does. The first breakdown (or missed race, or no place on the grid) of the
// season is free, but costs a Speed Bump on the next leg; an accident is never free. The last safe driver and the first one out within 2 seconds:
// one flying lap decides. Helpers and traps: Express Pass, Fast Forward, Yield, U-Turn. Halfway, the best placed driver in the Grand Prix of
// those who are out comes back. The last four race on the track after the last Grand Prix: 10 timed laps in equal cars.
const AS_F = 4, AS_PL = 5, AS_SB = 15, AS_YD = 10, AS_FL = 15, AS_MAT = 2, AS_LAPS = 10, AS_HS = 0.5;
const AS_SK = { craft: 'Racecraft', cons: 'Consistency', wet: 'Wet weather', tyre: 'Tyre management' };
const asOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.as === G0.year), asL = () => asOn() && G.amz && G.amz.year === G.year ? G.amz : null;

// ---------- the plan of the season ----------
function asInit() {
  if (!asOn()) return null; if (asL()) return G.amz; let pool = sfRegulars(); if (pool.length < 8) pool = Object.values(G.drivers).filter(d => d.team && !d.retired).map(d => d.id);
  pool.sort((a, b) => sfStr(b) - sfStr(a)); const n = G.cal.length - 1, half = Math.floor(n / 2), one = (a, b) => a + Math.floor(Math.random() * Math.max(1, b - a));
  const L = G.amz = { v: 1, year: G.year, plan: Array.from({ length: n }, (_, i) => ({ st: 'L', i, n, last: i === n - 1, road: i % 3 === 2 })).concat({ st: 'F', i: 0, n: 1, last: true }), pool, str: Object.fromEntries(pool.map(id => [id, Math.round(sfStr(id) * 10) / 10])), st: {}, outAt: {}, n: 0,
    pass: {}, yl: {}, ep: {}, bump: {}, ut: null, ffw: null, ffs: [one(0, half), one(half, n)], uts: [...new Set([Math.round(n / 3), Math.round(2 * n / 3)])].filter(x => x >= 1 && x < n), cb: G.cal.length >= 12 ? half : null, last: pool.slice(), leg: null, took: {}, sub: [], todo: [], done: 0, hist: [], ev: [], fin: null };
  pool.forEach(id => { L.st[id] = 'in'; }); return L;
}
const asP = () => { const L = G.amz; return L.plan[Math.min(L.done, L.plan.length - 1)]; }, asInn = () => { const L = G.amz; return L.pool.filter(id => L.st[id] === 'in'); };
const asSay = (s, big) => { const L = G.amz; s = s.replace(/\.\.(?= |$)/g, '.'); L.ev.push({ r: L.open ? L.open.round : Math.min(G.cal.length, L.done + 1), s }); if (L.ev.length > 200) L.ev.shift(); if (big) news(G, '🧭 ' + s); };
const asSkill = (id, k) => (G.drivers[id] || {})[k] || 75, asLack = (id, k) => Math.round((100 - asSkill(id, k)) * 5) / 10;   // the seconds a task takes without the die
const asMates = (a, b) => sfTeam(a).id === sfTeam(b).id;

// ---------- a leg: what it asks for, and what everybody decides before qualifying ----------
function asLeg(p) {
  const L = G.amz, s = wcShuf(Object.keys(AS_SK)), inn = asInn().filter(sfEntered), left = p.n - p.i, F = p.st === 'F';
  const X = { r: L.done + 1, a: [s[0], s[1]], road: p.road ? s[2] : null, ff: !F && L.ffs.includes(p.i), back: !F && L.cb === p.i, ch: {}, claim: [], got: null, y: {}, ut: F ? null : L.ut, bump: F ? {} : L.bump }; L.bump = {}; L.ut = null;
  asInn().forEach(id => { X.ch[id] = asLack(id, s[0]) <= asLack(id, s[1]) ? s[0] : s[1]; }); if (F) return X;
  const ord = inn.slice().sort((a, b) => L.str[b] - L.str[a]), rank = id => ord.indexOf(id) / Math.max(1, ord.length - 1);
  if (X.ff) X.claim = inn.filter(id => !sfMine(id) && L.ffw !== id && Math.random() < 0.06 + 0.22 * rank(id));
  // the others give their Yields themselves: to a rival who is about as strong, mostly later in the season
  wcShuf(inn.filter(id => !sfMine(id) && !L.yl[id])).forEach(id => { if (Math.random() > 0.9 / Math.max(2, left)) return; const o = inn.filter(x => x !== id && !X.y[x] && !asMates(x, id)).sort((a, b) => Math.abs(L.str[a] - L.str[id]) - Math.abs(L.str[b] - L.str[id])).slice(0, 4); if (o.length) { X.y[wcShuf(o)[0]] = id; L.yl[id] = X.r; } });
  Object.entries(X.y).forEach(([t, by]) => asSay(`${sfNm(by)} gives his Yield to ${sfNm(t)}, who waits ${AS_YD} seconds.`)); return X;
}
const asCan = id => !!(asL() && WK && WK.as && sfBefore() && sfMine(id) && sfEntered(id) && G.amz.st[id] === 'in' && G.amz.leg && G.amz.leg.r === G.amz.done + 1);
const ASV = { y: null };   // whose list of rivals is open on the weekend page
A.asdet = el => { const X = asCan(el.dataset.d) && G.amz.leg; if (!X || !X.a.includes(el.dataset.v)) return; X.ch[el.dataset.d] = el.dataset.v; wcKeepScroll(() => { autosave(); render(); }); };
A.asff = el => { const id = el.dataset.d, X = asCan(id) && G.amz.leg; if (!X || !X.ff || G.amz.ffw === id) return; X.claim = X.claim.includes(id) ? X.claim.filter(x => x !== id) : X.claim.concat(id); wcKeepScroll(() => { autosave(); render(); }); };
A.asylist = el => { ASV.y = ASV.y === el.dataset.d ? null : el.dataset.d; wcKeepScroll(render); };
const asYTargets = id => { const X = G.amz.leg; return asInn().filter(x => x !== id && sfEntered(x) && !X.y[x] && !asMates(x, id)); };
A.asyield = el => { const id = el.dataset.d, t = el.dataset.v, L = asL(); if (!asCan(id) || L.yl[id] || !asYTargets(id).includes(t)) return; L.leg.y[t] = id; L.yl[id] = L.leg.r; ASV.y = null; asSay(`${sfNm(id)} gives his Yield to ${sfNm(t)}, who waits ${AS_YD} seconds.`); wcKeepScroll(() => { autosave(); render(); }); };

// ---------- after the race ----------
const asPending = () => { const L = asL(); return !!L && (L.open || (G.results || []).length > L.done); };
const asAcc = o => /accident|collision|spun|spin|crash|disq|excluded|launched/i.test(o);
// the order of the drivers in the Grand Prix: [place in the list, why he is out, did he start]
function asRes(rows) { const M = new Map(); rows.forEach((r, i) => { const no = /did not (start|qualify)/i.test(r.out || ''), x = { i, pos: r.pos, out: r.out || null, none: no }, o = M.get(r.id); if (!o || o.out && !x.out) M.set(r.id, x); }); return id => M.get(id) || { i: 1e3, out: null, none: true }; }
const asRace = q => q.none ? 'Away' : q.out ? 'Out' : 'P' + q.pos;
function asOpenRound() {
  const L = asL(); if (!L || L.open || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { } const s = sfRes(L.done + 1), p = L.plan[L.done]; if (!L.leg || L.leg.r !== L.done + 1) L.leg = asLeg(p);
  const R = asRes(s ? s.rows : []), Q = s ? sfQuali(s) : new Map(), X = L.leg, H = L.open = { round: L.done + 1, st: p.st, i: p.i, n: p.n, leg: X, pts: {}, out: [], ses: [], rows: [], k: null, shown: 0 }, inn = asInn().sort((a, b) => (R(a).none - R(b).none) || (!!R(a).out - !!R(b).out) || R(a).i - R(b).i || L.str[b] - L.str[a]);
  if (p.st === 'F') return asFinOpen(H, inn, R);
  // the first breakdown, missed race or failed qualifying of the season is free
  inn.forEach(id => { const q = R(id), acc = q.out && asAcc(q.out), free = (q.none || q.out && !acc) && !L.pass[id]; H.rows.push({ id, race: asRace(q), why: q.out && !q.none ? q.out : null, free, t: [], x: [], T: null }); });
  H.rows.filter(r => r.free).forEach(r => { L.pass[r.id] = H.round; L.bump[r.id] = 1; }); H.rows.filter(r => !r.free).forEach((r, i) => { r.pl = i; });
  if (X.ff) { const c = X.claim.filter(id => L.st[id] === 'in' && Q.has(id)).sort((a, b) => Q.get(a).pos - Q.get(b).pos); X.got = c[0] || null; if (X.got) { L.ffw = X.got; asSay(`${sfNm(X.got)} takes the Fast Forward${c.length > 1 ? `. ${sfList(c.slice(1).map(sfNm))} went for it too and lose${c.length > 2 ? '' : 's'} ${AS_FL} seconds` : ''}.`); } }
  if (H.round === 1) { const id = [...Q.keys()].find(x => L.st[x] === 'in'); if (id) { L.ep[id] = 1; H.pole = id; asSay(`${sfNm(id)} was the best in qualifying and wins the Express Pass.`, true); } }
  const n = H.rows.filter(r => !r.free).length; H.rows.filter(r => !r.free && L.ep[r.id] && r.id !== X.got && !(H.round === 1)).forEach(r => { if (sfMine(r.id)) L.todo.push({ t: 'ep', id: r.id }); else if (p.last || r.pl >= n - 3) r.ep = 1; });
  L.todo.push({ t: 'mat' }); asNext();
}
// who drops out of the list when the tasks are done: the times of everybody
function asRoll(H) {
  const L = G.amz, X = H.leg; H.rows.filter(r => !r.free).forEach(r => {
    const id = r.id, T = X.got === id ? [] : (X.ut === id ? X.a : [X.ch[id] || X.a[0]]).concat(X.road ? [X.road] : []); if (r.ep && T.length) { const w = T.slice().sort((a, b) => asLack(id, b) - asLack(id, a))[0]; T.splice(T.indexOf(w), 1); r.x.push(['Express Pass', 0]); delete L.ep[id]; asSay(`${sfNm(id)} plays the Express Pass and skips a task: ${AS_SK[w]}.`); }
    r.t = T.map(k => { const d = 1 + Math.floor(Math.random() * 6); return [k, Math.round((asLack(id, k) + d * 2) * 10) / 10, d]; });
    if (X.got === id) r.x.push(['Fast Forward', 0]); else if (X.ff && X.claim.includes(id)) r.x.push(['Fast Forward missed', AS_FL]); if (X.bump[id]) r.x.push(['Speed Bump', AS_SB]); if (X.y[id]) r.x.push([`Yield by ${sfCd(X.y[id])}`, AS_YD]); if (X.ut === id) r.x.push(['U-Turn', 0]);
    r.T = Math.round((r.pl * AS_PL + r.t.reduce((a, t) => a + t[1], 0) + r.x.reduce((a, x) => a + x[1], 0)) * 10) / 10;
  });
  H.rows.sort((a, b) => a.free - b.free || (a.free ? 0 : a.T - b.T || a.pl - b.pl));
  // how many go: the drivers who are too many are spread over the legs that are left
  const inn = H.rows.length, c = H.rows.filter(r => !r.free).length, left = H.n - H.i, E = Math.max(0, inn - AS_F + (L.cb != null && L.cb >= H.i ? 1 : 0)), k = left <= 1 ? E : Math.floor(E / left) + (Math.random() < (E % left) / left ? 1 : 0);
  H.k = Math.min(k, inn - 1); H.c = c; if (H.k > 0 && H.k < c) { const a = H.rows[c - H.k - 1], b = H.rows[c - H.k]; if (b.T - a.T < AS_MAT) H.du = [a.id, b.id]; }
}
const asMatN = H => H.rows.filter(r => !r.free).length;
function asMat(all) {   // the drivers arrive at the Pit Stop Mat: first everybody but the last four, then one by one
  const L = asL(), H = L && L.open, T = L && L.todo[0]; if (!T || T.t !== 'mat') return; if (H.k == null) asRoll(H); const n = asMatN(H); H.shown = all ? n : H.shown < n - 4 ? n - 4 : H.shown + 1; if (H.shown < n) return;
  L.todo.shift(); if (H.du) L.todo.unshift({ t: 'duel', ids: H.du }); else asSettle(); asNext();
}
// the end of the check-in: who goes, who comes back, who gets something
function asSettle(w) {
  const L = G.amz, H = L.open, c = H.c, X = H.leg, p = L.plan[L.done]; if (H.du) { if (w === H.du[1]) { const i = c - H.k; [H.rows[i - 1], H.rows[i]] = [H.rows[i], H.rows[i - 1]]; } asSay(`Pit Mat duel: ${sfNm(w)} beats ${sfNm(H.du.find(x => x !== w))} and stays in the race.`); }
  const mat = H.rows.slice(0, c), go = mat.slice(Math.max(0, c - H.k)).reverse(); if (go.length < H.k) go.push(...H.rows.slice(c).reverse().slice(0, H.k - go.length));   // (hardly ever: more free passes than places)
  const f = mat[0]; if (f && !go.includes(f)) { H.win = f.id; asSay(`${sfNm(f.id)} wins leg ${H.round} in ${f.T.toFixed(1)} seconds.`); }
  const fr = H.rows.filter(r => r.free && !go.includes(r)); if (fr.length) asSay(`${sfList(fr.map(r => sfNm(r.id)))} stay${fr.length > 1 ? '' : 's'} in with a free pass and start${fr.length > 1 ? '' : 's'} the next leg with a Speed Bump.`);
  go.forEach(r => { L.st[r.id] = 'out'; L.outAt[r.id] = { st: 'L', r: H.round, k: L.n++, how: r.T != null ? `${r.T.toFixed(1)} s` : r.why || 'away' }; r.go = 1; H.out.push(r.id); delete L.bump[r.id]; delete L.ep[r.id]; });
  if (go.length) asSay(`${sfList(go.slice().reverse().map(r => sfNm(r.id)))} ${go.length > 1 ? 'are' : 'is'} out of the race.`, true); else if (mat.length) { const l = mat[c - 1]; l.last = 1; if (!p.last) L.bump[l.id] = 1; asSay(`A non-elimination leg: ${sfNm(l.id)} is last and stays in${p.last ? '' : ', but gets a Speed Bump'}.`, true); }
  if (L.cb === H.i) {   // the second chance: the best placed in this Grand Prix of those who were out before it
    const R = asRes((sfRes(H.round) || { rows: [] }).rows), O = L.pool.filter(id => L.st[id] === 'out' && L.outAt[id].r < H.round && !R(id).none && (sfBack(id) || G.round >= G.cal.length - 1)).sort((a, b) => (!!R(a).out - !!R(b).out) || R(a).i - R(b).i), b = O[0];
    if (b) { L.st[b] = 'in'; delete L.outAt[b]; H.back = b; L.cb = null; asSay(`Second chance: ${sfNm(b)} was the best placed of the drivers who are out (${asRace(R(b))}) and is back in the race.`, true); } else L.cb = H.i + 1 < H.n - 1 ? H.i + 1 : null;
  }
  L.last = H.rows.filter(r => L.st[r.id] === 'in').map(r => r.id).concat(H.back ? [H.back] : []);
  if (L.uts.includes(H.i + 1) && H.win && !p.last) { if (sfMine(H.win)) L.todo.push({ t: 'ut', id: H.win }); else { const o = asInn().filter(x => x !== H.win && !asMates(x, H.win) && (sfBack(x) || true)).sort((a, b) => L.str[b] - L.str[a]).slice(0, 5); if (o.length) asUTurn(H.win, wcShuf(o)[0]); } }
  if (H.pole && L.st[H.pole] === 'in') { if (sfMine(H.pole)) L.todo.push({ t: 'give', id: H.pole }); else { const o = asGiveTo(H.pole); if (o.length) asGive(H.pole, wcShuf(o.slice(-Math.ceil(o.length / 2)))[0]); } }
  if (p.last) { const I = asInn(); asSay(`${sfList(L.last.filter(id => I.includes(id)).map(sfNm))} reach the Final Leg.`, true); }
}
const asGiveTo = id => asInn().filter(x => x !== id && !L_ep(x) && !asMates(x, id)).sort((a, b) => G.amz.str[b] - G.amz.str[a]), L_ep = x => !!G.amz.ep[x];
function asGive(id, to) { G.amz.ep[to] = 1; asSay(`${sfNm(id)} gives the second Express Pass to ${sfNm(to)}.`); }
function asUTurn(id, to) { G.amz.ut = to; asSay(`${sfNm(id)} won the leg and U-Turns ${sfNm(to)}, who has to do both Detour tasks on the next leg.`, true); }
const asUtTo = id => asInn().filter(x => x !== id && !asMates(x, id)).sort((a, b) => G.amz.str[b] - G.amz.str[a]);

// ---------- the Final Leg ----------
function asFinOpen(H, inn, R) {
  const L = G.amz, X = H.leg; H.rows = inn.map(id => { const k = X.ch[id] || X.a[0], d = 1 + Math.floor(Math.random() * 6); return { id, race: asRace(R(id)), t: [[k, Math.round((asLack(id, k) + d * 2) * 10) / 10, d]], x: [], T: null }; });
  const o = H.rows.slice().sort((a, b) => a.t[0][1] - b.t[0][1] || asSkill(b.id, 'pace') - asSkill(a.id, 'pace')), f = H.rows.find(r => r.race !== 'Away'); o.forEach((r, i) => { r.hs = (o.length - 1 - i) * AS_HS; }); H.first = f ? f.id : null;
  if (f) asSay(`${sfNm(f.id)} is the best of the four in the Grand Prix and has no Joker Lap in the Final Leg.`); L.todo.push({ t: 'final', jk: Object.fromEntries(H.rows.map(r => [r.id, r.id === H.first ? 0 : wcD10()])) }); asNext();
}
function asCrown(ids) {
  const L = G.amz, H = L.open; L.fin = ids.concat(asInn().filter(id => !ids.includes(id))); L.last = L.fin.slice(); L.names = Object.fromEntries(asOrder().map(id => [id, [sfNm(id), sfTeam(id).name, sfTeam(id).color]])); H.win = ids[0];
  asSay(`${sfNm(L.fin[0])} wins the Final Leg${L.fin[1] ? ` ahead of ${sfNm(L.fin[1])}` : ''} and the Amazing Race of ${G.year}.`, true);
}

// ---------- what follows by itself ----------
function asNext() {
  const L = G.amz; let g = 0;
  while (g++ < 40) {
    const T = L.todo[0]; if (!T) break; if (T.t === 'mat' || T.t === 'ep') return;
    if (T.t === 'ut') { if (asUtTo(T.id).length) return; L.todo.shift(); continue; } if (T.t === 'give') { if (asGiveTo(T.id).length) return; L.todo.shift(); continue; }
    if (T.t === 'duel') { const f = T.ids.map(sfFit); if (f[0] && f[1]) return; L.todo.shift(); asSettle(T.ids[f[0] || !f[1] ? 0 : 1]); continue; }
    if (T.t === 'final') { const ids = L.open.rows.map(r => r.id), f = ids.filter(sfFit); if (f.length > 1) return; L.todo.shift(); asCrown((f.length ? f : ids.slice(0, 1)).concat(ids.filter(x => !f.includes(x) && (f.length || x !== ids[0])))); continue; }
    L.todo.shift();
  }
  if (L.todo.length || !L.open) return; const H = L.open; H.P = Object.fromEntries(L.pool.map(id => [id, L.outAt[id] ? L.outAt[id].r - 1 : H.round])); H.rows.forEach(r => { H.pts[r.id] = L.st[r.id] === 'in' ? 1 : 0; }); H.ord = asOrder(); L.hist.push(H); L.open = null; L.leg = null; L.done = H.round;
}
// the order of the season: who is still in, by the last check-in, then the later exit
function asOrder() {
  const L = G.amz, fin = L.fin || [], at = id => { const i = L.last.indexOf(id); return i < 0 ? 999 : i; }, by = s => L.pool.filter(id => L.st[id] === s && !fin.includes(id)).sort((a, b) => L.outAt[b].k - L.outAt[a].k);
  return fin.concat(asInn().filter(id => !fin.includes(id)).sort((a, b) => at(a) - at(b) || L.str[b] - L.str[a]), by('out'), by('gone'));
}

// ---------- the sessions on the track ----------
function asSession(T) {
  const L = G.amz, H = L.open; if (T.t === 'duel') return { k: 'as', t: 'mat', key: 'm' + H.round, ids: T.ids, laps: 1, two: true, joker: null, title: 'Pit Mat duel', say: `Amazing Race · Pit Mat duel · ${T.ids.map(sfNm).join(' against ')} · an out lap and one flying lap. The faster driver stays in the race.` };
  const ids = H.rows.map(r => r.id).filter(sfFit); return { k: 'as', t: 'final', key: 'F', ids, laps: AS_LAPS, two: false, eq: true, joker: Object.fromEntries(ids.map(id => [id, T.jk[id]])), bonus: Object.fromEntries(H.rows.map(r => [r.id, r.hs])), title: 'Final Leg', say: `Amazing Race · Final Leg · ${ids.map(sfNm).join(', ')} · an out lap and ${AS_LAPS} timed laps in equal cars, the best average wins. ${ids.map(id => T.jk[id] ? `${sfCd(id)}: Joker Lap on timed lap ${T.jk[id]}` : `${sfCd(id)}: no Joker Lap`).join('. ')}.` };
}
function asDone(X, rows) {
  const L = asL(), T = L && L.todo[0]; if (!T || !L.open) return; L.todo.shift(); L.open.ses.push({ n: X.title, rows }); if (X.t === 'mat') asSettle(rows[0].id); else asCrown(rows.map(r => r.id)); asNext();
}
function asDry(T) { const X = asSession(T), v = id => (X.eq ? (G.drivers[id].pace || 75) * 0.6 : sfStr(id)) + ((X.bonus ? X.bonus[id] : 0) - (X.joker && X.joker[id] ? WC_JOKER : 0)) * 0.6 + (Math.random() + Math.random() + Math.random() - 1.5) * 9, o = X.ids.map(id => [id, v(id)]).sort((a, b) => b[1] - a[1]); asDone(X, o.map(([id]) => ({ id, avg: null, best: null, cnt: X.laps, n: X.laps, out: null, jk: 0, tl: [], tf: [] }))); }
function asRunTask(sim) { const L = asL(), T = L && L.todo[0]; if (!T || !['duel', 'final'].includes(T.t)) return; if (!sfRun(asSession(T), sim)) { WK.sx = null; asDry(T); } }
// the decision about the Express Pass, the U-Turn and the second pass
function asPass(use) { const L = asL(), T = L && L.todo[0]; if (!T || T.t !== 'ep') return; L.todo.shift(); if (use) L.open.rows.find(r => r.id === T.id).ep = 1; asNext(); }
function asChoose(o) { const L = asL(), T = L && L.todo[0]; if (!T || !['ut', 'give'].includes(T.t)) return; const O = T.t === 'ut' ? asUtTo(T.id) : asGiveTo(T.id); if (!O.includes(o)) return; L.todo.shift(); (T.t === 'ut' ? asUTurn : asGive)(T.id, o); asNext(); }
function asChooseAi() { const L = asL(), T = L.todo[0], O = T.t === 'ut' ? asUtTo(T.id).slice(0, 5) : asGiveTo(T.id).slice(-6); asChoose(wcShuf(O.slice())[0]); }
function asAuto(real) {
  const L = asL(); if (!L) return; let k = 0;
  while (asPending() && k++ < 400) {
    if (!L.open) { asOpenRound(); continue; } const T = L.todo[0]; if (!T) { asNext(); continue; } if (T.t === 'ep') { const r = L.open.rows.find(x => x.id === T.id); asPass(L.plan[L.done].last || r.pl >= asMatN(L.open) - 3); } else if (T.t === 'mat') asMat(true); else if (T.t === 'ut' || T.t === 'give') asChooseAi();
    else if (real && WK && WK.stage === 'results' && WK.round + 1 === L.open.round) asRunTask(true); else asDry(T);
  }
}

// ---------- the weekend: drivers who come and go ----------
function asWeekend() {
  const L = asInit(), p = asP(); WK.as = { r: G.round }; WK.done107 = WK.done107s = true;   // the grid limit stays, the 107% rule is off
  asInn().filter(id => !sfEntered(id) && !sfBack(id)).forEach(id => {   // he does not come back: the new driver of his team takes over his place, with everything that belongs to it
    const to = sfHeir(id, x => L.pool.includes(x)); if (!to) return; L.pool.push(to); L.str[to] = Math.round(sfStr(to) * 10) / 10; L.st[to] = 'in'; ['pass', 'yl', 'ep', 'bump'].forEach(k => { if (L[k][id]) { L[k][to] = L[k][id]; delete L[k][id]; } }); if (L.ut === id) L.ut = to; L.last = L.last.map(x => x === id ? to : x); L.took[to] = id;
    L.st[id] = 'gone'; L.outAt[id] = { st: 'L', r: L.done + 1, k: L.n++, how: `left; ${sfNm(to)} took over` }; asSay(`${sfNm(to)} takes over the place of ${sfNm(id)} in the race.`, true);
  });
  if (p.st === 'F') asInn().filter(id => !sfEntered(id)).forEach(id => { const c = asOrder().find(o => L.st[o] === 'out' && sfEntered(o)); if (!c) return; L.st[c] = 'in'; delete L.outAt[c]; L.st[id] = 'out'; L.outAt[id] = { st: 'L', r: L.done + 1, k: L.n++, how: 'missed the Final Leg' }; L.last = L.last.map(x => x === id ? c : x); L.sub.push([L.done + 1, id, c]); asSay(`${sfNm(id)} can't race. ${sfNm(c)}, the last driver who went out, steps into the Final Leg.`, true); });
  if (!L.leg || L.leg.r !== L.done + 1) L.leg = asLeg(p);
}

// ---------- on the screen ----------
const asS = v => v.toFixed(1), asOutN = H => H.out.length;
// the route: a box for every leg, with how many went out there
function asRoute() {
  const L = G.amz, now = L.open ? L.open.round : L.done + 1; return `<div class="as-rt">${L.plan.map((p, i) => { const H = L.hist.find(h => h.round === i + 1), F = p.st === 'F'; return `<div class="${F ? 'f' : ''} ${L.fin || i + 1 < now ? 'done' : i + 1 === now ? 'on' : ''}" title="${esc(roundTrack(G, i).name)}${H && !F ? `, ${asOutN(H) || 'nobody'} out${H.back ? ', one back' : ''}` : L.cb === i ? ', one driver comes back' : ''}"><b>${F ? 'Final' : i + 1}</b><small>${F ? '' : H ? `${asOutN(H) ? '−' + asOutN(H) : H.back ? '' : '0'}${H.back ? ' +1' : ''}` : L.cb === i ? '+1' : ''}</small></div>`; }).join('')}</div>`;
}
const asTasks = r => r.t.map(t => `${AS_SK[t[0]]} ${asS(t[1])}`).join(', '), asXs = r => r.x.map(x => x[1] ? `${x[0]} +${x[1]}` : x[0]).join(', ');
function asCheck(H, all) {
  if (H.st === 'F') return pgBox('The Detour of the Final Leg', pgTable([['#', 8, 'n'], ['Driver', 32], ['Grand Prix', 14, 'ra'], ['Detour', 30, 'ra hm'], ['Head start', 16, 'ra']], H.rows.slice().sort((a, b) => b.hs - a.hs).map((r, i) => ({ col: sfTeam(r.id).color, prof: r.id, me: sfMine(r.id), c: [i + 1, pgDrv(G.drivers[r.id]), r.race, asTasks(r) + ' s', `<b>${asS(r.hs)} s</b>`] }))), 'The Grand Prix, then the task', 'ws-pl');
  const L = G.amz, wait = L.open === H && L.todo.some(t => t.t === 'mat' || t.t === 'ep'), n = asMatN(H), M = H.rows.filter(r => !r.free), D = H.k == null ? M : M.slice(0, wait && !all ? H.shown : n), fr = H.rows.filter(r => r.free), dec = !wait && !(L.open === H && L.todo.some(t => t.t === 'duel'));
  const row = (r, i) => ({ col: sfTeam(r.id).color, prof: r.id, me: sfMine(r.id), cls: `${dec && H.k && i === n - H.k ? 'cut' : ''} ${dec && r.go ? 'gone' : ''}`, c: [H.k == null ? '' : i + 1, pgDrv(G.drivers[r.id]), r.race, H.k == null ? '' : asTasks(r) || 'None', H.k == null ? '' : asXs(r), H.k == null ? `${r.pl * AS_PL} s` : `<b>${asS(r.T)}</b>`, dec ? r.go ? 'Out' : r.last ? 'Last' : i ? '' : 'First' : ''] });
  const cols = [['#', 5, 'n'], ['Driver', 23], ['Race', 8, 'ra'], ['Tasks', 25, 'ra hm'], ['Extras', 20, 'ra hm'], [H.k == null ? 'So far' : 'Time', 10, 'ra'], ['', 9, 'ra']];
  return pgBox(H.k == null ? `The Grand Prix, leg ${H.round}` : `The check-in, leg ${H.round}`, pgTable(cols, D.map(row)) + (wait && H.k != null && D.length < n ? pgTx(`${n - D.length === 1 ? 'One driver is' : wpNum(n - D.length).replace(/^./, c => c.toUpperCase()) + ' drivers are'} still on the way.`) : '') + (fr.length ? `<h4 class="as-h">Free pass</h4><div class="as-nh">${pgTable(cols.map(c => ['', ...c.slice(1)]), fr.map(r => ({ col: sfTeam(r.id).color, prof: r.id, me: sfMine(r.id), cls: r.go ? 'gone' : '', c: ['', pgDrv(G.drivers[r.id]), r.race, r.why ? esc(r.why) : 'Not in the race', r.go ? '' : 'Speed Bump next', '', r.go ? 'Out' : 'In'] })))}</div>` : ''), `${AS_PL} seconds a place, then the tasks`, 'ws-pl');
}
// who is still in, and what everybody still has
function asField() {
  const L = G.amz, I = asOrder().filter(id => L.st[id] === 'in'); return L.fin || asP().st === 'F' && L.open ? '' : pgBox('Still in the race', pgTable([['#', 6, 'n'], ['Driver', 30], ['Free pass', 15, 'ra'], ['Yield', 13, 'ra'], ['Next leg', 36, 'ra hm']], I.map((id, i) => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), c: [i + 1, pgDrv(G.drivers[id]), L.pass[id] ? 'Used' : 'Left', L.yl[id] ? 'Used' : 'Left', [L.ep[id] ? 'Express Pass' : '', L.bump[id] || L.leg && L.leg.bump[id] ? 'Speed Bump' : '', L.ut === id || L.leg && L.leg.ut === id ? 'U-Turned' : ''].filter(Boolean).join(', ')] }))), `${I.length} drivers`, 'ws-pl');
}
function asOuts() { const L = G.amz, O = asOrder().filter(id => L.st[id] !== 'in' || L.fin), at = asOrder(); return O.length ? pgBox(L.fin ? 'The final order' : 'Out of the race', pgTable([['#', 8, 'n'], ['Driver', 42], ['How', 50, 'ra']], O.map(id => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), c: [at.indexOf(id) + 1, pgDrv(G.drivers[id]), esc(asHow(id))] }))), L.cb != null && L.plan[L.cb] ? `Round ${L.cb + 1} brings one of them back` : '', 'ws-pl') : ''; }
const asHow = id => { const L = G.amz, o = L.outAt[id]; if (L.fin && L.fin.includes(id)) return ['Amazing Race champion', 'Second in the Final Leg', 'Third in the Final Leg', 'Fourth in the Final Leg'][L.fin.indexOf(id)] || 'Final Leg'; return !o ? '' : /^(left|missed)/.test(o.how) ? o.how[0].toUpperCase() + o.how.slice(1) : `Leg ${o.r}, ${o.how}`; };
const asCrownBox = () => { const L = G.amz; return L.fin ? `<div class="tb-crown">${esc(sfNm(L.fin[0]))} wins the Amazing Race of ${G.year}</div>` : ''; };
function asLegText(X, p) { return p.st === 'F' ? `Detour: ${AS_SK[X.a[0]]} or ${AS_SK[X.a[1]]}.` : `Detour: ${AS_SK[X.a[0]]} or ${AS_SK[X.a[1]]}.${X.road ? ` Roadblock: ${AS_SK[X.road]}.` : ''}${X.ff ? ' There is a Fast Forward on this leg.' : ''}${X.back ? ' The best placed driver of those who are out comes back today.' : ''}`; }
function asTaskHtml(T) {
  const L = G.amz, H = L.open, X = H.leg;
  if (T.t === 'ep') { const r = H.rows.find(x => x.id === T.id), n = asMatN(H), T0 = (X.ut === T.id ? X.a : [X.ch[T.id]]).concat(X.road ? [X.road] : []), w = T0.slice().sort((a, b) => asLack(T.id, b) - asLack(T.id, a))[0]; return `<h3>Express Pass</h3><p>${esc(sfNm(T.id))} is ${fiaOrd(r.pl + 1)} of the ${n} drivers who check in. The Express Pass skips ${T0.length > 1 ? 'his harder task' : 'his task'}: ${AS_SK[w]}, ${asS(asLack(T.id, w) + 2)} to ${asS(asLack(T.id, w) + 12)} seconds.${L.plan[L.done].last ? ' This is the last leg where he can use it.' : ''}</p>${sfTile(T.id, `<small>${r.race}, ${r.pl * AS_PL} s</small>`)}`; }
  if (T.t === 'mat') return `<h3>The Pit Stop Mat</h3><p>${H.k == null ? `Every place behind the first driver costs ${AS_PL} seconds. The tasks come on top. The last to check in may be out.` : H.shown < asMatN(H) ? 'Nobody knows yet how many go out today.' : ''}</p>${pgTx(asLegText(X, L.plan[L.done]))}${asInn().filter(sfMine).map(id => { const r = H.rows.find(x => x.id === id); return r ? pgKv(esc(sfNm(id)), r.free ? 'Free pass' : `${r.race}, ${r.pl * AS_PL} s`) : ''; }).join('')}`;
  if (T.t === 'duel') return `<h3>Pit Mat duel</h3><p>${esc(sfNm(T.ids[0]))} and ${esc(sfNm(T.ids[1]))} are ${asS(H.rows.find(r => r.id === T.ids[1]).T - H.rows.find(r => r.id === T.ids[0]).T)} seconds apart. An out lap, then one flying lap in their own cars. The slower driver is out.</p><div class="hr-vs">${T.ids.map(id => sfTile(id)).join('<em>v</em>')}</div>`;
  if (T.t === 'final') return `<h3>The Final Leg</h3><p>An out lap, then ${wpNum(AS_LAPS)} timed laps in equal cars, all together. The best average wins the Amazing Race. The head start comes from the Detour, and the Joker Lap costs ${WC_JOKER} seconds.${H.first ? ` ${esc(sfNm(H.first))} was the best of them in the Grand Prix and doesn’t have to take it.` : ''}</p>${H.rows.map(r => sfTile(r.id, `<small>${asS(r.hs)} s, ${T.jk[r.id] ? 'Joker lap ' + T.jk[r.id] : 'no Joker'}</small>`)).join('')}`;
  const O = T.t === 'ut' ? asUtTo(T.id) : asGiveTo(T.id); return `<h3>${T.t === 'ut' ? 'U-Turn' : 'The second Express Pass'}</h3><p>${T.t === 'ut' ? `${esc(sfNm(T.id))} won the leg. Pick a rival: he has to do both Detour tasks on the next leg.` : `${esc(sfNm(T.id))} has to give the second Express Pass to a rival. It skips one task, once.`} The number is driver and car on paper.</p><div class="ws-opts">${O.map(id => sfTile(id, `<small>${L.str[id].toFixed(0)}</small>`, '', `data-a="aspick" data-v="${id}"`)).join('')}</div>`;
}
function asToday(H) {
  const L = G.amz, nx = L.plan[H.round], M = L.pool.filter(id => sfMine(id) && L.st[id] !== 'gone' && (H.rows.some(r => r.id === id) || L.st[id] === 'in')), F = H.st === 'F', big = H.back ? [H.back] : [];
  return `<h3>${F ? 'Final Leg' : `Leg ${H.i + 1} of ${H.n}`}</h3>${F ? sfTile(L.fin[0], '<small>champion</small>') : `${H.win ? sfTile(H.win, '<small>first at the Mat</small>') : ''}${H.out.map(id => sfTile(id, `<small>${L.st[id] === 'in' ? 'back' : 'out'}</small>`, 'l')).join('')}${big.map(id => sfTile(id, '<small>back in the race</small>')).join('')}`}${M.length ? `<h3>Your drivers</h3>${M.map(id => pgKv(esc(sfNm(id)), esc(asWhere(id)))).join('')}` : ''}${nx && !L.fin ? `<h3>Next</h3>${pgTx(`${esc(roundTrack(G, H.round).name)}: ${nx.st === 'F' ? 'the Final Leg' : `leg ${nx.i + 1} of ${nx.n}${L.cb === nx.i ? ', the second chance' : ''}`}.`)}` : ''}`;
}
function asPageHtml() {
  const L = G.amz, T = L.open ? L.todo[0] : null, H = L.open || L.hist[L.hist.length - 1], main = asRoute() + asCrownBox() + (H ? asCheck(H) : '') + (T && T.t === 'mat' ? '' : asField() + asOuts());
  const ses = H ? H.ses.slice().reverse().map(x => `<h3>${esc(x.n)}</h3>${x.rows[0] && x.rows[0].avg != null ? sfSess(x.rows) : x.rows.map((r, i) => sfTile(r.id, i ? '' : '<em>Won</em>', i ? 'l' : 'w')).join('')}`).join('') : '', side = (T ? asTaskHtml(T) : H ? asToday(H) : '') + (H ? sfFeed(L, 12, H.round) : '') + ses, sp = '<span class="sp"></span>', skip = sfBt('asskip', 'Skip to the end of the round');
  const foot = !T ? '' : T.t === 'ep' ? sp + sfBt('asep', 'Keep it', 'data-v="0"') + sfBt('asep', 'Play the Express Pass', `data-v="1" ${SF_PRI}`) : T.t === 'mat' ? sp + sfBt('asmat', 'Show everybody', 'data-v="all"') + sfBt('asmat', H.k == null ? 'To the check-in' : 'Next driver', SF_PRI) : ['ut', 'give'].includes(T.t) ? sp + sfBt('asai', 'Let the AI choose') : sp + skip + sfBt('asrun', 'Simulate it', 'data-v="sim"') + sfBt('asrun', 'Watch it', SF_PRI);
  return { main, side, foot };
}
A.asep = el => { if (!asL()) return; asPass(el.dataset.v === '1'); sfDraw(); };
A.asmat = el => { if (!asL()) return; asMat(el && el.dataset.v === 'all'); sfDraw(); };
A.aspick = el => { const T = asL() && G.amz.todo[0]; if (!T || !sfMine(T.id)) return; asChoose(el.dataset.v); sfDraw(); };
A.asai = () => { if (!asL() || !G.amz.todo[0]) return; asChooseAi(); sfDraw(); };
A.asrun = el => { const sim = el && el.dataset.v === 'sim'; asRunTask(sim); if (sim) sfDraw(); };
A.asskip = () => { asAuto(true); render(); window.scrollTo(0, 0); };

// ---------- the headquarters ----------
let AS_RN = null;
function asRulesHtml() {
  const L = asL(), N = G.cal.length, n = L ? L.pool.length : (AS_RN && AS_RN[0] === G.year + ':' + N ? AS_RN : AS_RN = [G.year + ':' + N, sfRegulars().length])[1], g = N - 1, E = Math.max(0, n - AS_F + (N >= 12 ? 1 : 0)), a = Math.floor(E / g), sec = v => `${v} seconds`;
  const li = [`<b>The legs, rounds 1 to ${g}.</b> All ${n} regular drivers of ${G.year} start. The slowest at the check-in go out, until four are left. ${E % g ? `That is ${a ? `${a} or ${a + 1} drivers` : 'one driver or nobody'}` : `That is ${a === 1 ? 'one driver' : a + ' drivers'}`} a leg, and nobody knows how many before the check-in. Drivers who race less than half of the season are guests.`,
    `<b>The check-in.</b> Every place in the Grand Prix behind the first driver who is still in the race costs ${sec(AS_PL)}. The tasks come on top.`,
    '<b>Detour, every leg.</b> Two skills are drawn, and each driver picks one until qualifying starts. The task takes half of what he lacks to 100, in seconds, plus a die times 2. With 90 and a 3, that is 5 + 6 = 11 seconds.', '<b>Roadblock, every third leg.</b> A second task with a skill that is drawn.',
    `<b>Free pass.</b> The first time a driver breaks down, misses a race or doesn’t make the grid, he stays in and gets a Speed Bump: ${sec(AS_SB)} on the next leg. After that he checks in behind the finishers. An accident is never free.`,
    `<b>No elimination.</b> If nobody goes out, the last driver gets a Speed Bump.`, `<b>Pit Mat duel.</b> If the last safe driver and the first one out are less than ${sec(AS_MAT)} apart, one flying lap on the track decides.`,
    '<b>Express Pass.</b> It skips one task, once. The best in the first qualifying gets it and gives a second one to a rival.', `<b>Fast Forward.</b> It waits on one leg in each half of the season and skips all tasks. Of all who go for it, the best in qualifying gets it. The others lose ${sec(AS_FL)}.`,
    `<b>Yield.</b> Every driver has one. The rival who gets it waits ${sec(AS_YD)}.`, `<b>U-Turn.</b> The winner of the legs after one third and two thirds of the race picks a rival, who has to do both Detour tasks on the next leg.`,
    N >= 12 ? `<b>Second chance, round ${Math.floor(g / 2) + 1}.</b> The best placed driver in the Grand Prix of those who are already out comes back.` : '',
    `<b>Final Leg, round ${N}.</b> After the Grand Prix the last four race on the track together: ${wpNum(AS_LAPS)} timed laps in equal cars. The quickest in a last Detour gets a head start of ${asS(3 * AS_HS)} seconds, the next ${asS(2 * AS_HS)} and ${asS(AS_HS)}. Everyone takes one Joker Lap, except the best of the four in the Grand Prix.`, 'The constructors score their normal points. The 107% rule is off, the grid limit stays.'];
  return `<ul class="lm-rules tb-rules">${li.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function asHQ() { const L = asInit(); if (!L) return '<p>The Amazing Race is not running this season.</p>'; const H = L.open || L.hist[L.hist.length - 1]; return `${asRoute()}${asCrownBox()}${asField()}${L.fin && H ? asCheck(H) : ''}${asOuts()}${H && !L.fin ? asCheck(H) : ''}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${sfFeed(L, 14)}` : ''}<h3 class="grp-h">Rules</h3>${asRulesHtml()}`; }
// where a driver stands, in a few words
function asWhere(id) {
  const L = G.amz; if (L.fin && L.fin.includes(id)) return ['Champion', 'Second', 'Third', 'Fourth'][L.fin.indexOf(id)] || 'Final Leg'; if (L.st[id] === 'gone') return 'Left'; if (!L.st[id]) return 'Guest'; if (L.st[id] === 'out') return `Out on leg ${L.outAt[id].r}`;
  return asP().st === 'F' ? 'In the Final Leg' : L.bump[id] || L.leg && L.leg.bump[id] ? 'In, with a Speed Bump' : 'Still in';
}
function asHeadline() {
  const L = G.amz; if (L.done < G.results.length) return null; if (L.fin) return { ic: '🧭', title: `${sfNm(L.fin[0])} wins the Amazing Race!`, text: `He beat ${sfNm(L.fin[1])} in the Final Leg.`, hot: true }; const H = L.hist[L.hist.length - 1], I = asInn(); if (!H) return { ic: '🧭', title: 'The Amazing Race is about to start', text: `${I.length} drivers at the starting line, four places in the Final Leg.`, hot: true };
  return { ic: '🧭', title: H.back ? `Amazing Race: ${sfNm(H.back)} is back` : H.out.length ? `Amazing Race: ${sfList(H.out.slice().reverse().map(sfSur))} ${H.out.length > 1 ? 'are' : 'is'} out` : 'Amazing Race: nobody goes out', text: asP().st === 'F' ? `${sfList(I.map(sfSur))} are in the Final Leg.` : `${H.win ? `${sfNm(H.win)} won leg ${H.round}. ` : ''}${I.length} drivers are still in.`, hot: true };
}

// ---------- the weekend page and the live board ----------
function asMineHtml() {
  const L = G.amz, X = L.leg, p = asP(); if (!X) return ''; const F = p.st === 'F';
  return asInn().filter(id => sfMine(id) && sfEntered(id)).map(id => {
    const can = asCan(id), est = k => `${asS(asLack(id, k) + 2)} to ${asS(asLack(id, k) + 12)} s`, by = X.y[id], mine = Object.keys(X.y).find(t => X.y[t] === id), list = ASV.y === id && can && !L.yl[id];
    return pgBox(esc(sfNm(id)), `<p>Detour${can ? ': pick one until qualifying starts' : ''}</p>${pgBts(X.a.map(k => pgBt(`${AS_SK[k]} ${Math.round(asSkill(id, k))}, ${est(k)}`, 'asdet', { d: id, v: k }, { on: X.ch[id] === k, off: !can })))}${F ? '' : `${X.road ? pgKv('Roadblock', `${AS_SK[X.road]} ${Math.round(asSkill(id, X.road))}, ${est(X.road)}`) : ''}${X.bump[id] ? pgKv('Speed Bump', `+${AS_SB} s`) : ''}${by ? pgKv(`Yield by ${esc(sfNm(by))}`, `+${AS_YD} s`) : ''}${X.ut === id ? pgKv('U-Turned', 'Both Detour tasks') : ''}${X.claim.includes(id) ? pgKv('Fast Forward', 'He goes for it') : ''}${mine ? pgKv('His Yield', esc(sfNm(mine))) : ''}${pgKv('Free pass', L.pass[id] ? 'Used' : 'Left')}${L.ep[id] ? pgKv('Express Pass', 'After the race you decide if he plays it') : ''}${can ? pgBts([X.ff && L.ffw !== id ? pgBt(X.claim.includes(id) ? 'Don’t go for the Fast Forward' : 'Go for the Fast Forward', 'asff', { d: id }, { on: X.claim.includes(id) }) : '', L.yl[id] ? '' : pgBt(list ? 'Keep the Yield' : 'Give his Yield', 'asylist', { d: id }, { on: list })]) : ''}${list ? `<p>Who has to wait ${AS_YD} seconds? The number is driver and car on paper.</p><div class="ws-opts">${asYTargets(id).sort((a, b) => L.str[b] - L.str[a]).map(t => sfTile(t, `<small>${L.str[t].toFixed(0)}</small>`, '', `data-a="asyield" data-d="${id}" data-v="${t}"`)).join('')}</div>` : ''}`}`, '', 'ws-pl');
  }).join('');
}
WKF.as = {
  on: () => !!(WK && WK.as && asL()), name: 'Amazing Race', tab: 'Amazing Race', html: () => { const L = G.amz, H = L.open || L.hist[L.hist.length - 1], X = L.leg, p = asP(), over = WK.stage === 'results'; return asRoute() + (over ? H && H.round === WK.round + 1 ? asCheck(H) : '' : X ? pgBox(p.st === 'F' ? 'The Final Leg' : `Leg ${p.i + 1} of ${p.n}`, pgTx(asLegText(X, p)) + (X.claim.length ? pgTx(`Going for the Fast Forward: ${esc(sfList(X.claim.map(sfNm)))}.`) : '') + (Object.keys(X.y).length ? pgTx(`Yields: ${esc(sfList(Object.entries(X.y).map(([t, b]) => `${sfNm(b)} to ${sfNm(t)}`)))}.`) : '') + (X.ut ? pgTx(`U-Turned: ${esc(sfNm(X.ut))}.`) : ''), '', 'ws-pl') + asMineHtml() : '') + asField() + asOuts(); },
  next() {
    if (!['fp', 'grid'].includes(WK.stage) || WK.stage === 'fp' && WK.session > 1) return null; const f = WKF.as.next; let x; WKF.as.next = null; try { x = wpNow(); } finally { WKF.as.next = f; } const L = G.amz, X = L.leg, p = asP(); if (!x || !x.text || !X) return x; const my = asInn().filter(id => sfMine(id) && sfEntered(id)), bad = my.filter(id => X.bump[id] || X.y[id] || X.ut === id);
    x.text = x.text.slice(0, 1).concat(p.st === 'F' ? `The Final Leg: ${esc(sfList(asInn().map(sfNm)))}. The best of them in the Grand Prix has no Joker Lap on the track after the race.` : `Leg ${p.i + 1} of ${p.n}, ${asInn().length} drivers. ${asLegText(X, p)}${bad.length ? ' ' + bad.map(id => `${esc(sfSur(id))}: ${[X.bump[id] ? 'Speed Bump' : '', X.y[id] ? 'Yield' : '', X.ut === id ? 'U-Turn' : ''].filter(Boolean).join(', ')}`).join('. ') + '.' : ''}`, ...(my.length && WK.stage === 'fp' ? ['Your choices are on the Amazing Race page, until qualifying starts.'] : [])); return x;
  }
};
// the time a driver would check in with: his place now and the tasks with an average die
function asBoard(R) {
  const el = fmtBoardEl('sfsb', 'ar-sb sf-sb'), L = asL(), X = L && L.leg; if (!el || !X) return; const run = R.order(), at = new Map(run.map((c, i) => [c.d.id, [c, i]])), hd = (t, x = '') => `<tr class="sf-h"><td colspan="4"><b>${t}</b>${x ? `<small>${x}</small>` : ''}</td></tr>`, F = asP().st === 'F', I = asInn().filter(id => at.has(id)).sort((a, b) => (!!at.get(a)[0].out - !!at.get(b)[0].out) || at.get(a)[1] - at.get(b)[1]);
  const row = (id, i, a, b) => { const x = at.get(id); return `${s5Tr(x[0])}${s5Drv(x[0], i)}<td>${x[0].out ? 'Out' : 'P' + (x[1] + 1)}</td><td>${a}</td><td><b>${b}</b></td></tr>`; };
  if (F) return void setHtml(el, `<table class="s5t"><thead><tr><th>Driver</th><th>Race</th><th></th><th>Final Leg</th></tr></thead><tbody>${I.map((id, i) => row(id, i, '', i ? 'Joker Lap' : 'no Joker')).join('')}</tbody></table>`);
  const free = id => { const c = at.get(id)[0]; return c.out && !asAcc(String(c.out)) && !L.pass[id]; }, V = I.filter(id => !free(id)), W = I.filter(free);
  const tk = id => (X.ut === id ? X.a : [X.ch[id] || X.a[0]]).concat(X.road ? [X.road] : []).reduce((a, k) => a + asLack(id, k) + 7, 0), ex = id => (X.bump[id] ? AS_SB : 0) + (X.y[id] ? AS_YD : 0), S = V.map((id, i) => [id, i * AS_PL + tk(id) + ex(id), ex(id)]).sort((a, b) => a[1] - b[1]);
  const left = asP().n - asP().i, risk = Math.min(S.length - 1, Math.max(1, Math.ceil(Math.max(0, asInn().length - AS_F + (L.cb != null && L.cb >= asP().i ? 1 : 0)) / left))); let h = ''; S.forEach(([id, t, e], i) => { if (i === S.length - risk) h += hd('In danger', 'the last to check in'); h += row(id, i, e ? '+' + e : '', Math.round(t)); }); if (W.length) h += hd('Free pass', 'a Speed Bump on the next leg') + W.map((id, i) => row(id, i, '', 'In')).join('');
  if (X.back) { const O = L.pool.filter(id => L.st[id] === 'out' && at.has(id)).sort((a, b) => (!!at.get(a)[0].out - !!at.get(b)[0].out) || at.get(a)[1] - at.get(b)[1]).slice(0, 3); if (O.length) h += hd('Second chance', 'the best placed is back') + O.map((id, i) => row(id, i, '', i ? '' : 'Back')).join(''); }
  setHtml(el, `<table class="s5t"><thead><tr><th>Driver</th><th>Race</th><th>Extra</th><th>Check-in</th></tr></thead><tbody>${h}</tbody></table>`);
}

// ---------- the FIA papers ----------
function asDocs(add) {
  const L = asL(), r = WK.round + 1, H = L.hist.find(h => h.round === r), p = L.plan[r - 1], X = H ? H.leg : L.leg; if (!p) return;
  if (X && X.r === r) { const F = p.st === 'F', rows = [['Detour', `${AS_SK[X.a[0]]} or ${AS_SK[X.a[1]]}`]].concat(X.road ? [['Roadblock', AS_SK[X.road]]] : [], F ? [['Finalists', sfList((H ? H.rows.map(q => q.id) : asInn()).map(sfNm))]] : [], X.ff ? [['Fast Forward', 'On this leg']] : [], X.back ? [['Second chance', 'The best placed driver of those who are out comes back']] : [], X.ut ? [['U-Turn', sfNm(X.ut)]] : [], Object.keys(X.bump).filter(id => L.st[id]).map(id => ['Speed Bump', sfNm(id)])); add('asinfo', F ? 'Route Information, Final Leg' : `Route Information, Leg ${r}`, 'Decision', 0, 600, ['ITEM', 'RESULT'], rows, ['The choices close when qualifying starts.']); }
  if (!H || L.open) return; const F = H.st === 'F';
  H.ses.forEach((x, i) => add('asses' + i, `${x.n} Classification`, 'Timing Sheet', null, 160 + i * 14, ['POS', 'DRIVER', 'AVERAGE', 'LAPS', 'JOKER LAP'], x.rows.map((q, j) => [j + 1, sfNm(q.id), q.avg != null ? fmtTime(q.avg) : '-', q.cnt, q.jk || '-']), [F ? 'The averages include the head start from the Detour.' : 'One flying lap. The slower driver is out.']));
  if (F) add('asdet', 'Detour of the Final Leg', 'Decision', null, 150, ['DRIVER', 'RACE', 'TASK', 'SECONDS', 'HEAD START'], H.rows.map(q => [sfNm(q.id), q.race, AS_SK[q.t[0][0]], asS(q.t[0][1]), asS(q.hs)]), ['The quickest gets the longest head start.']);
  else add('aschk', `Check-In, Leg ${r}`, 'Championship Points', null, 190, ['POS', 'DRIVER', 'RACE', 'TASKS', 'EXTRAS', 'TIME', 'STATUS'], H.rows.map((q, i) => [q.free ? '-' : i + 1, sfNm(q.id), q.race, q.t.map(t => asS(t[1])).join(' + ') || '-', q.x.map(x => x[1] ? `${x[0]} ${x[1]}` : x[0]).join(', ') || '-', q.T != null ? asS(q.T) : '-', q.go ? 'Out' : q.free ? 'Free pass' : 'In']), [`Every place behind the first driver costs ${AS_PL} seconds.`]);
  add('asord', F ? 'Final Classification of the Amazing Race' : `Drivers in the Race after Leg ${r}`, 'Championship Points', null, 205, ['POS', 'DRIVER', 'STATUS'], asOrder().map((id, i) => [i + 1, sfNm(id), F ? asHow(id) : asWhere(id)]), L.fin ? [`${sfNm(L.fin[0])} is the World Champion of ${G.year}.`] : ['The last four reach the Final Leg.']);
}

SF.as = {
  k: 'as', name: 'Amazing Race', short: 'Amazing Race', col: 'Race', the: 'the Amazing Race', on: asOn, st: asL, raw: G0 => G0.amz, init: asInit, where: asWhere, sub: L => `${L.pool.filter(id => L.st[id] === 'in').length} drivers ${L.fin ? 'in the Final Leg' : 'still in'}`, rowHow: r => r.jk ? `Joker on lap ${r.jk}` : '',
  how: (L, id, i) => ['Won the Final Leg', 'Second in the Final Leg', 'Third in the Final Leg', 'Fourth in the Final Leg'][i] || (L.outAt[id] ? `Out on leg ${L.outAt[id].r}` : ''),
  open: asOpenRound, pending: asPending, auto: asAuto, page: asPageHtml, done: asDone, go: () => asL().open ? 'Back to the Amazing Race' : 'To the Pit Stop', headline: asHeadline, order: asOrder, weekend: asWeekend, board: asBoard, docs: asDocs, hq: asHQ, noTO: () => { const F = asP().st === 'F' ? asInn() : []; return F.flatMap((a, i) => F.slice(i + 1).map(b => [a, b])); }
};
sfPlanner({ k: 'as', ic: 'route', name: 'Amazing Race Season', text: 'Every race is a leg. The last to check in go out, four reach the Final Leg.', tab: 'amazing', min: 4, init: asInit, more: asRulesHtml });
rdFmt = (function (prev) { return function (i) { const L = asL(); if (!L || !L.plan[i]) return prev.apply(this, arguments); const p = L.plan[i]; return { k: 'as', ic: '🧭', s: p.st === 'F' ? 'FINAL' : 'LEG ' + (p.i + 1), l: `Amazing Race, ${p.st === 'F' ? 'the Final Leg' : `leg ${p.i + 1} of ${p.n}`}` }; }; })(rdFmt);
