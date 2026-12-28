// ===================== Highway Rollers (a season-long championship format, switched on in the Season Planner) =====================
// The rules are the user's own rulebook (version 1.1) with his answers to the open points. No championship points: after every
// Grand Prix each car rolls dice, more of them for a better result, and drives along a road of 301 spaces. The last car rolls
// first and the winner last. Three gates stop everybody: the Weighbridge on 100, the Pit Stop on 200 and the Chequered Flag on
// 301, where a car needs one strong roll in a later round to win the title. The next cars to clear it take second, third and so on.
//
// G.road: the season { year, pool: driver ids in the order they joined, pos: space, gate: gates passed (0 to 2), miss: failed tries at a gate,
//   att: failed title rolls, near: how close the best of them came, fin: who has cleared the Chequered Flag, best first, swap: team → { r, a, b }, rv: duels so far "a|b",
//   line: driver → team at the latest weekend, tm: the last team of everybody, full: the drivers of round 1, phase: idle, move, duel, title or over, cur: the round
//   being played, done: rounds played, td: the title duel, hist, ev: what happened }
// G.road.cur: { round, before, q: [{ id, pos, out, n: dice, parts, done, b: what happened in his turn, step by step }], qi, du: the duel { a, b, laps, in: b has the inside of the front row, w, l, gap }, dus, clr }
// WK.hr: the weekend · race.hr: the race or the duel
const HR_ROAD = 'S..a..x.a..o.y.b.d.x.r.a..d.x.b..o.y..d.a.z.s.x.c.a..o.y.d.s.a.x.r.c.y.u.x..y.d.b.x.o.z.a.s.y.d.x..C.a.x.o.y.d.b.z.s.a.y.o.x..z.b.d.x.s.y.u.x.a.d.z.o..b.y.d.o.x.c.z.s.y.d.u.x.z.c.s.y.d.o.x.a.z.b.y.x.C.b.y.d.o.z.a.x.s.u.y.d.b..d.z.c.x.s.y.u.d.z.b.x.o..c.y.d.z.o.x.s.b.y.d.o.x.z.u.s.y.d.b.z.o.x.d.y.z..C';
const HR_N = 301, HR_GATE = [100, 200, 301], HR_GN = ['the Weighbridge', 'the Pit Stop', 'the Chequered Flag'];
// what the letters of the road stand for: [what it does, its size, name, label on the road]
const HR_SP = { a: ['go', 10, 'DRS', '+10'], b: ['go', 15, 'DRS', '+15'], c: ['go', 20, 'DRS', '+20'], x: ['go', -5, 'Track limits', '−5'], y: ['go', -10, 'Gravel', '−10'], z: ['go', -15, 'Spin', '−15'], o: ['roll', 5, 'Overcut', '5d6'], u: ['roll', 10, 'Undercut', '10d6'], d: ['duel', 15, '1v1 duel', '1v1'], s: ['sc', 10, 'Safety Car', 'SC'], r: ['warp', 190, 'Wind Tunnel Rocket', ''] };
const HR_NEAR = 30, HR_STEAL = 15, HR_TOW = 3, HR_DL = 3, HR_TL = 5;   // reach of a duel, what the winner steals, the tow, laps of a duel and of the title duel
const hrOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.hr === G0.year);
const hrL = () => hrOn() && G.road && G.road.year === G.year ? G.road : null;
const hrNm = id => (G.drivers[id] || {}).name || id, hrCd = id => (G.drivers[id] || {}).code || id, hrSur = id => wpSur(hrNm(id));
const hrUp = x => Math.floor(x + 0.5), hrD6 = n => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)), hrSum = a => a.reduce((s, x) => s + x, 0);
const hrDice = n => n === 1 ? '1 die' : `${n} dice`, hrSpc = n => n === 1 ? '1 space' : `${n} spaces`;
[isCW, isAR, isCC, isWC, isH2GP, isSprintRound] = [isCW, isAR, isCC, isWC, isH2GP, isSprintRound].map(f => notWhen(hrOn, f));

// ---------- the numbers of the era ----------
// by the number of rounds: how much bigger the dice pools are, and how many green lights the Pit Stop asks for
const HR_ERA = [[22, 0.75, 2], [20, 1, 2], [15, 1.3, 1], [10, 1.8, 1], [8, 2.5, 1], [0, 3.5, 1]];
const hrEra = (N = G.cal.length) => { const e = HR_ERA.find(x => N >= x[0]); return { m: e[1], green: e[2] }; };
const HR_POOL = [[1, 10], [2, 8], [3, 7], [5, 6], [8, 5], [10, 4], [15, 3], [99, 2]];   // up to this place: dice
const hrCrash = o => /collision|contact|accident|crash|spun|spin|wall|barrier/i.test(String(o || '')), hrDsq = o => /disq/i.test(String(o || ''));
const hrBase = (pos, m) => hrUp(HR_POOL.find(x => pos <= x[0])[1] * m);
// the dice of one car: [number, what they are for]
function hrPool(r, s, m = hrEra().m) {
  if (r.out) return hrCrash(r.out) ? [0, [['Crash', 0]], 1] : hrDsq(r.out) ? [0, [['Disqualified', 0]]] : hrBonus(r, s, m, hrUp(m), 'Retired');
  return hrBonus(r, s, m, hrBase(r.pos, m), 'P' + r.pos);
}
function hrBonus(r, s, m, n, why) {
  const P = [[why, n]], one = hrUp(m); if (s.poleId === r.id) { n += one; P.push(['Pole position', one]); }
  if (!r.out && r.pos <= 10 && s.fastest && s.fastest.id === r.id) { n += one; P.push(['Fastest lap', one]); } return [n, P];
}
// the title roll: 35 times the era number, 5 less for every title roll that has failed
const hrTarget = id => Math.max(1, hrUp((35 - 5 * ((G.road.att || {})[id] || 0)) * hrEra().m));

// ---------- the season ----------
function hrInit() {
  if (!hrOn()) return null; if (G.road && G.road.year === G.year) return G.road;
  return G.road = { v: 1, year: G.year, pool: [], pos: {}, gate: {}, miss: {}, att: {}, near: {}, fin: [], swap: {}, rv: [], tm: {}, line: null, full: null, phase: 'idle', cur: null, done: 0, td: null, hist: [], ev: [], over: null, auto: false };
}
function hrSay(s, id) { const L = G.road; L.ev.push({ r: L.cur ? L.cur.round : L.done + (L.phase === 'title' || L.phase === 'over' ? 0 : 1), s, id }); if (L.ev.length > 140) L.ev.shift(); }
// who is off the road: he has cleared the Chequered Flag
const hrGone = id => G.road.fin.includes(id) || !!(G.road.cur && G.road.cur.clr.some(x => x[0] === id));
// a driver who comes in during the season starts level with the last car of those who have been there from the start, or on space 1
// while that car has not reached the Weighbridge
function hrJoin(ids) {
  const L = G.road, nw = ids.filter(id => G.drivers[id] && !L.pool.includes(id)); if (!nw.length) return;
  const F = L.full ? L.full.filter(id => ids.includes(id) && !hrGone(id)) : [], low = F.length ? Math.min(...F.map(id => L.pos[id])) : 1, at = low < 100 ? 1 : low;
  nw.forEach(id => { L.pool.push(id); L.pos[id] = at; L.gate[id] = at > 200 ? 2 : at > 100 ? 1 : 0; L.miss[id] = 0; if (L.full && at > 1) hrSay(`${hrNm(id)} joins on space ${at}.`, id); });
  if (!L.full) L.full = nw.slice();
}
// the order: who has cleared the flag, then by space, on 301 by the closest title roll, then by the better race results
function hrOrder() {
  const L = G.road, cb = new Map(), of = id => { if (!cb.has(id)) cb.set(id, countback(G, x => x.id === id)); return cb.get(id); }, top = L.fin.concat(L.cur ? L.cur.clr.slice().sort((a, b) => b[1] - a[1]).map(x => x[0]) : []);
  return top.concat(L.pool.filter(id => !top.includes(id)).sort((a, b) => L.pos[b] - L.pos[a] || (L.pos[a] === HR_N ? (L.near[a] ?? 999) - (L.near[b] ?? 999) : 0) || cbCompare(of(a), of(b)) || L.pool.indexOf(a) - L.pool.indexOf(b)));
}
const hrLine = () => G.road.line || Object.fromEntries(Object.values(G.drivers).filter(d => d.team).map(d => [d.id, d.team]));
const hrTm = id => G.teams[hrLine()[id] || G.road.tm[id] || (G.drivers[id] || {}).team] || { color: '#28303D', name: '' };
const hrMate = id => { const l = hrLine(), t = l[id]; return Object.keys(l).filter(x => x !== id && l[x] === t && G.road.pos[x] != null); };
const hrMine = id => !!(G.player && !G.spectator && hrLine()[id] === G.player);
// championship totals: the space of a driver, and for a constructor the spaces of its cars added up
function hrSync() {
  const L = hrL(); if (!L || !L.pool.length) return; Object.values(G.drivers).forEach(d => { d.pts = L.pos[d.id] || 0; d.dropped = 0; });
  const l = hrLine(); Object.values(G.teams).forEach(t => { t.pts = Object.keys(l).filter(id => l[id] === t.id).map(id => L.pos[id] || 0).sort((a, b) => b - a).slice(0, 2).reduce((s, x) => s + x, 0); });
}
fmtSeasonOrder(G0 => G0 === G && !!hrL(), hrOrder);
// for the standings pages and the archive: where every driver (d) and every constructor (t) stood after each round, and the two cars of a constructor (two)
function hrSpaces(G0) {
  const L = G0.road, H = L ? L.hist.slice() : [], top = (l, t, of) => Object.keys(l).filter(id => l[id] === t).map(id => [id, of(id) || 0]).sort((a, b) => b[1] - a[1]).slice(0, 2); if (!H.length) return null;
  while (H.length < G0.results.length) H.push(H[H.length - 1]);   // a race whose dice are not rolled yet
  const at = H.map(h => new Map(h.rows.map(r => [r.id, r.after]))), acc = {}, ln = H.map(h => Object.assign({}, Object.assign(acc, h.line))), T = Object.keys(G0.teams), l = L.line || acc;
  return { d: Object.fromEntries(L.pool.map(id => [id, at.map(m => m.get(id) || 0)])), t: Object.fromEntries(T.map(t => [t, at.map((m, i) => top(ln[i], t, id => m.get(id)).reduce((s, x) => s + x[1], 0))])), two: Object.fromEntries(T.map(t => [t, top(l, t, id => L.pos[id])])) };
}
// teams with the same number of spaces: more cars past the Chequered Flag, then the car that is further up the order
standingsTeams = (function (prev) { return function (G0) {
  const T = prev.apply(this, arguments); if (G0 !== G || !hrL() || !G.road.pool.length) return T; const l = hrLine(), o = hrOrder(), at = Object.fromEntries(T.map((t, i) => { const p = o.map((id, k) => l[id] === t.id ? k : -1).filter(k => k >= 0); return [t.id, [-p.filter(k => G.road.fin.includes(o[k])).length, p.length ? p[0] : 99, i]]; }));
  return T.slice().sort((a, b) => b.pts - a.pts || at[a.id][0] - at[b.id][0] || at[a.id][1] - at[b.id][1] || at[a.id][2] - at[b.id][2]);
}; })(standingsTeams);
recomputePoints = (function (prev) { return function (G0) { const r = prev.apply(this, arguments); if (G0 === G) hrSync(); return r; }; })(recomputePoints);
titleClinched = (function (prev) { return function (G0) { return hrOn(G0) ? null : prev.apply(this, arguments); }; })(titleClinched);

// ---------- moving ----------
// forward: a gate that has not been passed stops the car. Returns the space reached
function hrFwd(id, k) { const L = G.road, a = L.pos[id], g = HR_GATE[Math.min(2, L.gate[id])]; return L.pos[id] = a >= g ? a : Math.min(a + k, g); }
const hrBack = (id, k) => { const L = G.road; return L.pos[id] = Math.max(1, L.pos[id] - k); };
// the best quarter of the teams: their reliability at the Weighbridge, their pit crew at the Pit Stop
function hrTop(kind) {
  const ids = [...new Set(Object.values(hrLine()))].filter(t => G.teams[t]), v = t => kind === 'crew' ? e3Crew(G, G.teams[t]).r : teamRel(G, G.teams[t]);
  return ids.sort((a, b) => v(b) - v(a)).slice(0, Math.max(1, Math.round(ids.length / 4)));
}
const hrTurn = () => { const L = hrL(); return L && L.phase === 'move' && L.cur ? L.cur.q[L.cur.qi] || null : null; };
// the whole turn of the car that is next, up to a duel. x.b collects the steps for the screen:
// ['gate', dice, passed, note] ['pit', lights, passed, needed] ['title', dice, sum, target, cleared] ['dice', dice, sum, label]
// ['go', from, to, why] ['sc', [[id, from, to]…]] ['txt', words]
function hrRoll() {
  const L = G.road, C = L.cur, x = hrTurn(); if (!x || x.b) return x; const id = x.id, b = x.b = [], dnf = !!x.out; let n = x.n, stop = false;
  const move = (k, why) => { const a = L.pos[id], t = k > 0 ? hrFwd(id, k) : hrBack(id, -k); if (t !== a) b.push(['go', a, t, why]); return t; };
  if (x.crash) { if (L.pos[id] > 1) move(-5, 'Crash'); else b.push(['txt', 'Crash: no dice']); }
  else if (!n) b.push(['txt', x.parts[0][0] + ': no dice']);
  const at = L.pos[id], g = L.gate[id];
  if (!x.crash && g < 2 && at === HR_GATE[g]) {
    if (g === 1 && dnf) { b.push(['txt', 'Retired: no try at the Pit Stop']); stop = true; }
    else {
      const top = hrTop(g ? 'crew' : 'rel').includes(hrLine()[id]); let ok;
      if (g) { const v = Array.from({ length: top ? 4 : 3 }, () => Math.random() < 2 / 3 ? 1 : 0), need = hrEra().green; ok = hrSum(v) >= need; b.push(['pit', v, ok, need, top]); }
      else { const v = hrD6(1); ok = v[0] % 2 === 1; const auto = !ok && L.miss[id] >= 2; if (!ok && !auto && top) { v.push(hrD6(1)[0]); ok = v[1] % 2 === 1; } b.push(['gate', v, ok || auto, auto ? 'third try' : v.length > 1 ? 'second roll for a reliable car' : '']); ok = ok || auto; }
      if (ok) { L.gate[id]++; L.miss[id] = 0; } else { L.miss[id]++; stop = true; hrSay(`${hrNm(id)} is held at ${HR_GN[g]}.`, id); }
    }
  } else if (!x.crash && at === HR_N && n) {
    const v = hrD6(n), s = hrSum(v), t = hrTarget(id), ok = s >= t; b.push(['title', v, s, t, ok]); stop = true; x.sum = s;
    if (ok) { C.clr.push([id, s - t]); hrSay(`${hrNm(id)} rolls ${s} and clears the Chequered Flag (${t} needed).`, id); } else { L.att[id] = (L.att[id] || 0) + 1; L.near[id] = Math.min(L.near[id] ?? 999, t - s); hrSay(`${hrNm(id)} rolls ${s} on the Chequered Flag, ${t} needed.`, id); }
  }
  if (!stop && n) {
    const v = hrD6(n), s = x.sum = hrSum(v); b.push(['dice', v, s, 'Race dice']); const t = move(s, ''), k = HR_ROAD[t - 1], S = HR_SP[k];
    if (S) {
      if (S[0] === 'go') move(S[1], S[2]);
      else if (S[0] === 'roll') { const w = hrD6(S[1]), q = hrSum(w); b.push(['dice', w, q, S[2]]); move(q, S[2]); }
      else if (S[0] === 'warp') { L.gate[id] = Math.max(1, L.gate[id]); L.pos[id] = S[1]; b.push(['go', t, S[1], S[2]]); hrSay(`${hrNm(id)} hits the Wind Tunnel Rocket and flies from space ${t} to 190.`, id); news(G, `🚀 Highway Rollers: ${hrNm(id)} flies from space ${t} to space 190.`); }
      else if (S[0] === 'sc') { const W = L.pool.filter(q => q !== id && !hrGone(q) && L.pos[q] > L.pos[id] && L.pos[q] < HR_N).map(q => { const a = L.pos[q]; return [q, a, hrBack(q, S[1])]; }); b.push(['sc', W]); hrSay(`Safety Car: ${W.length ? `${W.length === 1 ? hrNm(W[0][0]) + ' is' : W.length + ' cars are'} pulled back 10 spaces` : 'nobody is ahead'}. ${hrNm(id)} sets it off.`, id); }
      else if (S[0] === 'duel') { if (hrDuelOpen(id)) return x; b.push(['go', t, hrFwd(id, 5), 'Clean air: no rival within 30 spaces']); }
    }
  }
  hrTail(); return x;
}
// the end of a turn: a tow from the team-mate, then the next car
function hrTail() {
  const L = G.road, C = L.cur, x = C.q[C.qi], id = x.id, moved = x.b.some(s => s[0] === 'go' || s[0] === 'duel');
  if (moved && !hrGone(id)) { const p = L.pos[id], m = hrMate(id).filter(q => !hrGone(q)).map(q => [q, L.pos[q] - p]).filter(q => q[1] >= 1 && q[1] <= 5).sort((a, b) => a[1] - b[1])[0]; if (m) { const t = hrFwd(id, HR_TOW); if (t !== p) x.b.push(['go', p, t, `Tow from ${hrSur(m[0])}`]); } }
  x.done = true; C.qi++; L.phase = 'move'; if (C.qi >= C.q.length) hrEndRound();
}

// ---------- the duels ----------
// a rating for driver and car together, on this circuit
const hrRate = id => { const d = G.drivers[id] || {}, t = hrTm(id), tr = WK && WK.track || roundTrack(G, Math.min(G.round, G.cal.length - 1)); let c = 75; try { c = carScore(G, t, tr); } catch (e) { } return 0.6 * c + 0.25 * (d.pace || 75) + 0.15 * (d.craft || 75); };
const hrWinP = (a, b) => 1 / (1 + Math.exp(-(hrRate(a) - hrRate(b)) * (G.year < 1975 ? 0.22 : G.year < 2006 ? 0.42 : 0.7)));   // measured on 260 simulated duels in each of five seasons
const hrRound = () => G.road.cur ? G.road.cur.round : G.round + 1;
// the rivals he can call out, with the AI's score of each: best first
function hrRivals(id) {
  const L = G.road, me = L.pos[id], on = new Set(Object.keys(hrLine())), all = L.pool.filter(q => q !== id && on.has(q) && !hrGone(q) && L.pos[q] > 1 && Math.abs(L.pos[q] - me) <= HR_NEAR), mates = hrMate(id), rank = hrOrder().filter(q => !hrGone(q)), top = rank[0], N = G.cal.length;
  const free = q => !mates.includes(q) || (hrRound() > N * 0.8 && rank.indexOf(id) < 3 && L.pos[top] - L.pos[q] > 60 * hrEra().m), ok = all.filter(free), R = ok.length ? ok : all;
  return R.map(q => ({ id: q, p: hrWinP(id, q), u: (rank.indexOf(q) === 0 ? 40 : rank.indexOf(q) < 3 ? 25 : 0) + (L.pos[q] > me ? 20 : 5) + (HR_GATE[L.gate[q]] === L.pos[q] ? 35 : 0) + (hrRate(id) - hrRate(q)) * 5 + Math.min(HR_STEAL, L.pos[q] - 1) * 1.5 + (L.rv.includes(q + '|' + id) ? 15 : 0) })).sort((a, b) => b.u - a.u);
}
// the AI's choice: the highest score, each blurred by up to 15%. A rival he beats less than one time in five is left out, unless there is
// nobody else
const hrRivalAI = id => { const A0 = hrRivals(id), A1 = A0.filter(x => x.p >= 0.2), R = (A1.length ? A1 : A0).map(x => [x.id, x.u + Math.abs(x.u) * rnd(-0.15, 0.15)]).sort((a, b) => b[1] - a[1]); return R.length ? R[0][0] : null; };
const hrDuel = () => { const L = hrL(); return L ? L.phase === 'duel' && L.cur ? L.cur.du : L.phase === 'title' ? L.td : null : null; };
function hrDuelOpen(id) {
  const L = G.road; if (!hrRivals(id).length) return false; L.phase = 'duel'; const D = L.cur.du = { a: id, b: null, ai: hrRivalAI(id), laps: HR_DL };
  if (!hrMine(id)) hrDuelSet(D.ai); return true;
}
function hrDuelSet(q) { const L = G.road, D = L.cur.du; D.b = q; D.in = Math.random() < 0.5 ? 1 : 0; L.rv.push(D.a + '|' + q); hrSay(`${hrNm(D.a)} calls out ${hrNm(q)} for a duel.`, D.a); }
// w has won. gap: the margin, or what happened to the loser
function hrDuelEnd(w, l, gap) {
  const L = G.road, D = hrDuel(); if (!D) return; Object.assign(D, { w, l, gap });
  if (L.phase === 'title') { L.fin = [w]; hrSay(`${hrNm(w)} wins the title duel against ${hrNm(l)}${/\d/.test(gap || '') ? ` by ${gap}` : ''}.`, w); return hrCrown(); }
  const x = L.cur.q[L.cur.qi], a0 = L.pos[w], b0 = L.pos[l], a1 = hrFwd(w, HR_STEAL), b1 = hrBack(l, HR_STEAL); D.mv = [[w, a0, a1], [l, b0, b1]]; x.b.push(['duel', w, l, D.mv, gap]);
  hrSay(`${hrNm(w)} beats ${hrNm(l)} and takes 15 spaces from him: ${hrSur(w)} is on ${a1}, ${hrSur(l)} on ${b1}.`, w); L.cur.dus.push(D); L.cur.du = null; hrTail(); hrSync(); autosave();
}
// a duel without cars, for a round that is settled after its weekend is gone
function hrDuelDry() { const D = hrDuel(), a = Math.random() < hrWinP(D.a, D.b); hrDuelEnd(a ? D.a : D.b, a ? D.b : D.a, ''); }

// ---------- a round ----------
const hrRes = round => (G.results || []).find(r => r.round === round && r.year === G.year) || (G.results || [])[round - 1] || null;
const hrPending = () => { const L = hrL(); return !!(L && (L.cur || L.phase === 'title' || (G.results || []).length > L.done)); };
// everybody's dice. Drivers who shared a car share its dice (rounded up); a driver with two cars in the result keeps his better one
function hrPools(s) {
  const out = [], seen = new Set(), rows = s.rows.filter(r => r.pos >= 1).slice().sort((a, b) => a.pos - b.pos);
  rows.forEach(r => { const k = rows.filter(q => q.pos === r.pos).length, [n, parts, crash] = hrPool(r, s), v = Math.ceil(n / k); if (seen.has(r.id)) { const o = out.find(q => q.id === r.id); if (v <= o.n) return; out.splice(out.indexOf(o), 1); } seen.add(r.id); if (k > 1 && n) parts.push([`Shared by ${k}`, v - n]); out.push({ id: r.id, pos: r.pos, out: r.out || null, crash: crash ? 1 : 0, n: v, parts }); });
  return out;
}
function hrOpenRound() {
  const L = hrL(); if (!L || L.cur || L.phase === 'title' || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { }
  const round = L.done + 1, s = hrRes(round), P = s ? hrPools(s) : []; if (s) { L.line = Object.assign({}, hrLine(), Object.fromEntries(s.rows.map(r => [r.id, r.team]))); Object.assign(L.tm, L.line); hrJoin(P.map(x => x.id)); }
  // the last car rolls first, the winner last; who has cleared the flag has nothing left to roll for himself
  L.cur = { round, before: Object.assign({}, L.pos), q: P.filter(x => !hrGone0(L, x.id)).reverse(), qi: 0, du: null, dus: [], clr: [] }; L.phase = 'move'; if (!L.cur.q.length) hrEndRound();
}
const hrGone0 = (L, id) => L.fin.includes(id);
function hrEndRound() {
  const L = G.road, C = L.cur, s = hrRes(C.round), last = C.round >= G.cal.length, was = L.fin.length;
  C.clr.sort((a, b) => b[1] - a[1]); C.clr.forEach(([id, v]) => { L.fin.push(id); const p = L.fin.length; hrSay(p === 1 ? `${hrNm(id)} is the ${G.year} World Champion.` : `${hrNm(id)} takes ${fiaOrd(p)} place in the championship.`, id); if (p < 4) news(G, p === 1 ? `🏁 ${hrNm(id)} clears the Chequered Flag and is the ${G.year} Highway Rollers World Champion.` : `🏁 Highway Rollers: ${hrNm(id)} takes ${fiaOrd(p)} place in the championship.`); });
  const Q = new Map(C.q.map(x => [x.id, x])), rows = L.pool.map(id => { const x = Q.get(id) || {}; return { id, before: C.before[id] || 1, after: L.pos[id], n: x.n || 0, sum: x.sum || 0, parts: x.parts || [], b: x.b || [] }; });
  L.hist.push({ round: C.round, track: s ? s.track : null, rows, clr: C.clr, dus: C.dus.map(d => ({ a: d.a, b: d.b, w: d.w, gap: d.gap })), line: s ? Object.fromEntries(s.rows.map(r => [r.id, r.team])) : hrLine() });
  if (s) { const dl = new Map(rows.map(r => [r.id, r.after - r.before])); s.rows.forEach(r => { const v = r.sharedPart && s.rows.some(x => x !== r && x.id === r.id) ? 0 : dl.get(r.id) || 0; r.pts = v; const d = G.drivers[r.id]; if (d && d.res && d.res.length) d.res[d.res.length - 1] = v; }); }
  L.done = C.round; L.cur = null; L.phase = 'idle'; hrSync();
  if (last) { if (L.fin.length || L.pool.length < 2) hrCrown(); else { const [a, b] = hrOrder(); L.phase = 'title'; L.td = { a, b, laps: HR_TL, in: Math.random() < 0.5 ? 1 : 0 }; hrSay(`Nobody has cleared the Chequered Flag. ${hrNm(a)} and ${hrNm(b)}, the front two on the road, race for the title.`); } }
  autosave();
}
function hrCrown() {
  const L = G.road, o = hrOrder(); L.phase = 'over'; L.over = o; L.names = Object.fromEntries(o.map(id => [id, [hrNm(id), hrTm(id).name, hrTm(id).color]])); hrSync();
  const t = standingsTeams(G)[0]; if (L.td) news(G, `🏁 ${hrNm(o[0])} wins the title duel and is the ${G.year} Highway Rollers World Champion.`); if (t) hrSay(`${t.name} is the constructors’ champion with ${hrSpc(t.pts)}.`); autosave();
}
// settle everything that is open without asking: a round that is skipped, run in the background or left behind
function hrAuto(real) {
  const L = hrL(); if (!L) return; let k = 0;
  while (hrPending() && k++ < 900) {
    if (L.phase === 'move') { if (hrTurn()) hrRoll(); else hrEndRound(); continue; }
    if (L.phase === 'duel' || L.phase === 'title') { const D = hrDuel(); if (!D.b) hrDuelSet(D.ai); if (!(real && WK && WK.hr && WK.stage === 'results' && hrDuelRun(true))) hrDuelDry(); continue; }
    hrOpenRound();
  }
}

// ---------- team orders ----------
// once a season a team may swap two cars that are no more than 15 spaces apart, before a weekend. b: the car ahead
function hrSwaps(tid) {
  const L = G.road; if (!L || L.swap[tid]) return []; const l = hrLine(), T = Object.keys(l).filter(id => l[id] === tid && L.pos[id] != null && !hrGone(id)), out = [];
  T.forEach(a => T.forEach(b => { const d = L.pos[b] - L.pos[a]; if (d > 0 && d <= 15 && L.pos[b] < HR_N) out.push({ a, b }); })); return out;
}
const hrAvg = id => { const p = G.results.map(r => r.rows.find(x => x.id === id)).filter(Boolean).map(x => x.pos); return p.length ? hrSum(p) / p.length : 99; };
// what the AI would do: the swap and its reason, or null
function hrSwapAI(tid) {
  const L = G.road, N = G.cal.length, R = G.round + 1, ord = hrOrder().filter(id => !hrGone(id)), lead = ord[0]; if (!lead) return null;
  for (const { a, b } of hrSwaps(tid)) {
    if (b === lead && L.pos[b] - Math.max(0, ...ord.filter(q => q !== b).map(q => L.pos[q])) >= 20) continue;
    const ra = hrRate(a), rb = hrRate(b), one = hrAvg(a) < hrAvg(b) || ra >= rb + 4;
    if ([100, 200].includes(L.pos[b]) && L.miss[b] >= 1 && HR_GATE[L.gate[b]] === L.pos[b] && one) return { a, b, why: `${hrSur(b)} is stuck at ${HR_GN[L.gate[b]]}, and ${hrSur(a)} has the better season` };
    if (R < Math.ceil(N * 0.4)) continue;
    if (R > N - 2 && L.pos[b] >= 286 && ra > rb) return { a, b, why: `${hrSur(a)} is faster and could still reach the Chequered Flag` };
    if (one && L.pos[lead] - L.pos[a] <= 90) return { a, b, why: `${hrSur(a)} is the team’s title contender` };
  }
  return null;
}
function hrSwap(tid, a, b) {
  const L = G.road, x = L.pos[a], y = L.pos[b]; L.pos[a] = y; L.pos[b] = x; L.gate[a] = Math.max(L.gate[a], L.gate[b]); L.miss[a] = L.miss[b] = 0; L.swap[tid] = { r: G.round + 1, a, b };
  hrSay(`Team orders at ${G.teams[tid].name}: ${hrNm(a)} moves up to space ${y}, ${hrNm(b)} back to ${x}.`, a); hrSync();
}

// ---------- the road on screen ----------
// HRV: how the road is shown (not saved). While a turn is being played: id: the driver, x: his turn, step: the next step to show,
// pos: the spaces shown so far, busy. run: play by itself, t: timer, raf: the frame that is due, wait: [turn, step, spaces] to go on with
// when the page opens after a duel, at: when the page was drawn
const HRV = { pos: null, id: null, x: null, step: 0, run: false, busy: false, t: null, raf: 0, wait: null, at: 0 };
const HR_COL = { '.': ['#1C2330', '#5B6678'], S: ['#E4E7EC', '#0E1116'], a: ['#164A2E', '#8CF5B4'], b: ['#196238', '#A5FAC5'], c: ['#1E8248', '#D0FFE0'], x: ['#4B1F29', '#FFB1B1'], y: ['#6B2230', '#FFC2C2'], z: ['#8E2536', '#FFD6D6'], o: ['#2C3170', '#C3C9FF'], u: ['#3F45A8', '#DEE1FF'], d: ['#7A3F10', '#FFCB94'], s: ['#6E5D0E', '#FFEB85'], r: ['#0D6173', '#A5F3FF'], C: ['#E4E7EC', '#0E1116'] };
const HRG = {};
// the road as a long bend-to-bend line. ph: the narrow road for a phone. at(s): the point at a distance along it, s0(i): the middle of space i
function hrGeo(ph) {
  const key = ph ? 1 : 0; if (HRG[key]) return HRG[key];
  const [W, rows, p, rw] = ph ? [372, 28, 58, 38] : [1270, 10, 78, 50], r = p / 2, xa = r + rw / 2 + 5, xb = W - xa, len = xb - xa, arc = Math.PI * r, y0 = rw / 2 + 20, H = y0 + (rows - 1) * p + rw / 2 + 20, all = rows * len + (rows - 1) * arc, t = all / HR_N;
  const at = s => { s = clamp(s, 0, all - 0.01); const j = Math.floor(s / (len + arc)), q = s - j * (len + arc), y = y0 + j * p, R = j % 2 === 0; if (q <= len) return { x: R ? xa + q : xb - q, y, a: R ? 0 : 180, st: 1 }; const f = (q - len) / arc * 180, v = (f - 90) * Math.PI / 180; return { x: R ? xb + Math.cos(v) * r : xa - Math.cos(v) * r, y: y + r + Math.sin(v) * r, a: R ? f : 180 - f, st: 0 }; };
  const s0 = i => (i - 0.5) * t, off = (P, o) => { const a = P.a * Math.PI / 180; return (P.x - Math.sin(a) * o).toFixed(1) + ' ' + (P.y + Math.cos(a) * o).toFixed(1); };
  const quad = (a, b, w) => { const n = at((a + b) / 2).st && at(a + 0.1).st && at(b - 0.1).st ? 1 : 6, S = Array.from({ length: n + 1 }, (_, k) => at(a + (b - a) * k / n + (k === 0 ? 0.05 : k === n ? -0.05 : 0))); return 'M' + S.map(q => off(q, -w)).concat(S.slice().reverse().map(q => off(q, w))).join('L') + 'Z'; };
  return HRG[key] = { W, H, t, rw, p, at, s0, off, quad, all, ph: key };
}
const hrPh = () => window.innerWidth < 900;
// the tiles, the labels and the gates (this never changes)
function hrRoad(g) {
  if (g.svg) return g.svg; const by = {}, w = g.rw / 2; let txt = '', cut = '', nums = '', gates = '';
  for (let i = 1; i <= HR_N; i++) {
    const k = HR_ROAD[i - 1], a = (i - 1) * g.t, m = g.at(g.s0(i)), up = m.a > 90 && m.a < 270 ? m.a - 180 : m.a; (by[k] = by[k] || []).push(g.quad(a + 0.6, a + g.t - 0.6, w - 1.5));
    if (HR_SP[k] && k !== 'r') txt += `<text transform="translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${up.toFixed(1)})" y="4" fill="${HR_COL[k][1]}">${HR_SP[k][3]}</text>`;
    if (k === 'r') txt += `<g transform="translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${(m.a + 90).toFixed(1)}) scale(${g.ph ? 0.75 : 1})" fill="${HR_COL.r[1]}"><path d="M0-15C5-9 5-2 5 5H-5C-5-2-5-9 0-15ZM-5 1L-10 9L-5 7ZM5 1L10 9L5 7ZM-3 7L0 15L3 7Z"/></g>`;
    if (i % 10 === 0 && !HR_GATE.includes(i)) { const o = g.off(m, (m.a > 90 && m.a < 270 ? -1 : 1) * (w + 9)).split(' '); nums += `<text x="${o[0]}" y="${+o[1] + 3}">${i}</text>`; }
    if (k === 'C') { const n = HR_GATE.indexOf(i), c = g.t / 4; for (let q = 0; q < 4; q++) for (let z = 0; z < 6; z++) if ((q + z) % 2) cut += (() => { const A = g.at(a + q * c + 0.6), B = g.at(a + (q + 1) * c - 0.6), l = -w + 1.5 + z * (2 * w - 3) / 6, h = l + (2 * w - 3) / 6; return `M${g.off(A, l)}L${g.off(B, l)}L${g.off(B, h)}L${g.off(A, h)}Z`; })(); const lb = ['WEIGHBRIDGE', 'PIT STOP', 'CHEQUERED FLAG'][n] + ' ' + i, lw = lb.length * (g.ph ? 6.4 : 7.4) + 14, x = clamp(m.x, lw / 2 + 2, g.W - lw / 2 - 2), y = m.y - w - 10; gates += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${-lw / 2}" y="-9" width="${lw}" height="18" rx="3"/><text y="4">${lb}</text></g>`; }
  }
  const S = g.at(g.s0(1)); gates += `<g transform="translate(${(S.x + 18).toFixed(1)} ${(S.y - w - 10).toFixed(1)})"><rect x="-28" y="-9" width="56" height="18" rx="3"/><text y="4">START</text></g>`;
  const edge = o => { let d = ''; for (let s = 0; s <= g.all; s += 6) d += (s ? 'L' : 'M') + g.off(g.at(s), o); return d; };
  return g.svg = `<path class="rd" d="${edge(0)}" stroke-width="${g.rw + 5}"/><path class="ln" d="${edge(-w)}"/><path class="ln" d="${edge(w)}"/>${Object.entries(by).map(([k, d]) => `<path fill="${HR_COL[k][0]}" d="${d.join('')}"/>`).join('')}<path fill="#0E1116" d="${cut}"/><g class="tx">${txt}</g><g class="nu">${nums}</g><g class="gt">${gates}</g>`;
}
// a car from above, with the driver's code on it
function hrCarSvg(id) {
  const t = hrTm(id), i = dkInk(t.color); return `<g id="hc-${id}" class="hc ${hrMine(id) || !G.player && id === G.follow ? 'me' : ''}" data-prof="${id}"><g class="b"><path class="hw" d="M-15-9.500h8v4h-8zM-15 5.500h8v4h-8zM8-9.500h7v4h-7zM8 5.500h7v4h-7z"/><path class="hb" fill="${t.color}" d="M-20-6.500h4.500v1.500H8C13-5 16-3 17-2.500V-7h3.500V7H17V2.500C16 3 13 5 8 5H-15.500V6.500H-20Z"/></g><text class="cd" y="3.300" fill="${i}">${esc(hrCd(id))}</text></g>`;
}
const hrPosOf = id => (HRV.pos && HRV.pos[id]) || G.road.pos[id];
// where every car stands on its space: three lanes, then a second row, and a number for the rest
function hrPlaceAll() {
  const g = hrGeo(hrPh()), L = G.road, by = {}, ord = hrOrder().filter(id => !hrGoneShown(id)); ord.forEach(id => (by[hrPosOf(id)] = by[hrPosOf(id)] || []).push(id)); let more = '';
  Object.entries(by).forEach(([p, ids]) => {
    const n = ids.length, now = HRV.id; if (now && ids.includes(now)) { ids.splice(ids.indexOf(now), 1); ids.unshift(now); }
    ids.forEach((id, k) => { const el = document.getElementById('hc-' + id); if (!el) return; el.style.display = k > 5 ? 'none' : ''; hrPut(el, g, g.s0(+p) - Math.floor(k / 3) * g.t * 0.34, [0, -1, 1][k % 3] * (n > 1 ? g.rw * 0.31 : 0)); });
    if (n > 6) { const m = g.at(g.s0(+p) + g.t * 0.9); more += `<g transform="translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})"><rect x="-13" y="-9" width="26" height="18" rx="9"/><text y="4">+${n - 6}</text></g>`; }
  });
  const e = document.getElementById('hrmore'); if (e) e.innerHTML = more;
}
function hrPut(el, g, s, lane) {
  const m = g.at(s), a = m.a * Math.PI / 180, x = m.x - Math.sin(a) * lane, y = m.y + Math.cos(a) * lane, k = g.ph ? 0.78 : 1; el._s = s; el._l = lane;
  el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`); el.firstChild.setAttribute('transform', `rotate(${m.a.toFixed(1)})`); const up = m.a > 90 && m.a < 270 ? m.a - 180 : m.a; el.lastChild.setAttribute('transform', `rotate(${up.toFixed(1)})`);
}
const hrGoneShown = id => hrGone(id) && !(HRV.id === id && HRV.busy);
function hrSvg() {
  const g = hrGeo(hrPh()); return `<svg id="hrsvg" viewBox="0 0 ${g.W} ${g.H.toFixed(0)}" role="img" aria-label="The road with 301 spaces and the cars on it">${hrRoad(g)}<g id="hrcars">${hrOrder().slice().reverse().filter(id => !hrGone(id)).map(hrCarSvg).join('')}</g><g id="hrmore"></g></svg>`;
}

// ---------- the panel beside the road ----------
const HR_PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const hrDie = (v, c = '') => `<svg class="hr-die ${c}" viewBox="0 0 24 24"><rect x=".5" y=".5" width="23" height="23" rx="5"/>${HR_PIP[v].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.1"/>`).join('')}</svg>`;
const hrLight = ok => `<i class="hr-lt ${ok ? 'g' : 'r'}"></i>`;
function hrTile(id, o = {}) {
  const t = hrTm(id), d = G.drivers[id] || {}; return `<${o.a ? `button data-a="${o.a}" data-v="${id}"` : `div data-prof="${id}"`} class="tb-d ${hrMine(id) ? 'me' : ''} ${o.cls || ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><span>${dkFlag(d.nat)}<b>${esc(hrSur(id))}</b></span><small>${o.x != null ? o.x : hrPosOf(id)}</small></${o.a ? 'button' : 'div'}>`;
}
const hrPartsTx = P => P.map(([t, n], i) => i ? `${t} ${n > 0 ? '+' + n : '−' + -n}` : `${t}: ${n}`).join(', ');
// one step of a turn: in words, and with its dice
function hrStepHtml(s, id, big) {
  const c = big ? 'big' : '', w = t => `<p>${t}</p>`;
  if (s[0] === 'dice') return `<div class="hr-dice ${c} ${s[1].length > 24 ? 'xs' : s[1].length > 12 ? 'sm' : ''}">${s[1].map(v => hrDie(v)).join('')}<b>${s[2]}</b></div>${s[3] !== 'Race dice' ? w(`${s[3]}: ${s[1].length} extra dice`) : ''}`;
  if (s[0] === 'gate') return `<div class="hr-dice ${c}">${s[1].map(v => hrDie(v, v % 2 ? 'ok' : 'no')).join('')}</div>` + w(`${s[2] ? '<b class="ld-up">Weighbridge passed</b>' : '<b class="ld-dn">Held at the Weighbridge</b>'}${s[3] ? ', ' + s[3] : s[2] ? '' : ', an odd number is needed'}`);
  if (s[0] === 'pit') return `<div class="hr-dice ${c}">${s[1].map(hrLight).join('')}</div>` + w(`${s[2] ? '<b class="ld-up">Pit Stop done</b>' : '<b class="ld-dn">Held at the Pit Stop</b>'}, ${s[3]} green ${s[3] > 1 ? 'lights' : 'light'} needed${s[4] ? '. Fourth light for a top pit crew' : ''}`);
  if (s[0] === 'title') return `<div class="hr-dice ${c} ${s[1].length > 24 ? 'xs' : s[1].length > 12 ? 'sm' : ''}">${s[1].map(v => hrDie(v)).join('')}<b>${s[2]}</b></div>` + w(s[4] ? `<b class="ld-up">The Chequered Flag is cleared</b>, ${s[3]} needed` : `<b class="ld-dn">Not enough</b>, ${s[3]} needed`);
  if (s[0] === 'go') return w(`${s[3] ? `<b>${esc(s[3])}</b>: space` : 'Space'} ${s[1]} to ${s[2]}${HR_GATE.includes(s[2]) && s[2] > s[1] && !s[3].startsWith('Tow') ? ', stopped at the gate' : ''}`);
  if (s[0] === 'sc') return w(`<b>Safety Car</b>: ${s[1].length ? `${s[1].length === 1 ? '1 car' : s[1].length + ' cars'} ahead pulled back 10 spaces` : 'nobody is ahead'}`);
  if (s[0] === 'duel') return w(`<b>Duel</b>: ${esc(hrNm(s[1]))} beats ${esc(hrNm(s[2]))} and takes 15 spaces from him`);
  return w(esc(s[1]));
}
// who is next at a gate, or what he needs
function hrNeed(id) {
  const L = G.road, p = L.pos[id], g = L.gate[id]; if (p === HR_N) return `Title roll: ${hrTarget(id)} or more`; if (g < 2 && p === HR_GATE[g]) return g ? `Pit Stop: ${hrEra().green} green ${hrEra().green > 1 ? 'lights' : 'light'}` : L.miss[id] >= 2 ? 'Weighbridge: passes this time' : 'Weighbridge: an odd number'; return '';
}
function hrQueue() {
  const C = G.road.cur; return `<div class="hr-q">${C.q.map((x, i) => { const t = hrTm(x.id), dn = x.done && !(HRV.busy && i === C.qi - 1), v = dn ? G.road.pos[x.id] - (C.before[x.id] || 1) : 0; return `<div class="${i === C.qi && !HRV.busy || HRV.busy && x.id === HRV.id ? 'now' : dn ? 'done' : ''} ${hrMine(x.id) ? 'me' : ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><small>${x.out ? 'OUT' : 'P' + x.pos}</small><b>${esc(hrCd(x.id))}</b><em>${dn ? (v > 0 ? '+' + v : v < 0 ? '−' + -v : '0') : x.crash ? '−5' : x.n + 'd6'}</em></div>`; }).join('')}</div>`;
}
function hrTable(n) {
  const L = G.road, C = L.cur, h = C ? null : L.hist[L.hist.length - 1], ids = hrOrder().slice(0, n || 99); if (!L.pool.length) return pgTx('Everybody starts on space 1 when the round 1 weekend opens.');
  return pgTable([['#', 9, 'n'], ['Driver', 45], ['Round', 16, 'ra'], ['Space', 30, 'ra']], ids.map((id, i) => { const w = C ? C.before[id] || 1 : (h && h.rows.find(r => r.id === id) || {}).before, v = w != null ? hrPosOf(id) - w : 0, f = L.fin.indexOf(id), p = hrPosOf(id), g = !hrGone(id) && p === HR_GATE[Math.min(2, L.gate[id])] ? ['W', 'P', 'F'][Math.min(2, L.gate[id])] : ''; return { col: hrTm(id).color, prof: id, me: hrMine(id) || !G.player && id === G.follow, cls: f >= 0 ? 'fin' : '', c: [i + 1, pgNm(hrNm(id)), v ? (v > 0 ? '+' + v : '−' + -v) : '0', f >= 0 ? `<b>${f ? 'Cleared' : 'Champion'}</b>` : `${g ? `<i class="hr-at">${['Weighbridge', 'Pit Stop', 'Title roll'][Math.min(2, L.gate[id])]}</i> ` : ''}<b>${p}</b>`] }; }));
}
function hrTeams() {
  const l = hrLine(), T = standingsTeams(G).filter(t => Object.values(l).includes(t.id)); return pgTable([['#', 9, 'n'], ['Constructor', 41], ['Cars', 32], ['Spaces', 18, 'ra']], T.map((t, i) => ({ col: t.color, tprof: t.id, me: t.id === G.player, c: [i + 1, `<b>${esc(t.name)}</b>`, Object.keys(l).filter(id => l[id] === t.id).sort((a, b) => G.road.pos[b] - G.road.pos[a]).map(id => `${esc(hrCd(id))} ${G.road.pos[id] || 1}`).join(', '), t.pts] })));
}
const hrFeed = (n, r) => { const a = G.road.ev.filter(x => r == null || x.r === r).slice(-n).reverse(); return a.length ? `<div class="lm-ev">${a.map(x => `<div><small>R${x.r}</small> ${esc(x.s)}</div>`).join('')}</div>` : ''; };
function hrNowHtml(x) {
  const id = x.id, need = !x.b && hrNeed(id); return `${hrTile(id, { cls: 'hr-now' })}<p class="hr-why">${x.out ? esc(x.out) : `Finished P${x.pos}`}. ${x.crash ? 'No dice, and 5 spaces back.' : `${hrDice(x.n).replace(/^./, c => c.toUpperCase())}${x.parts.length > 1 ? ` (${hrPartsTx(x.parts)})` : ''}.`}${need ? ` <b>${need}.</b>` : ''}</p>`;
}

// ---------- a turn on the screen ----------
const hrEl = id => document.getElementById(id), hrQuick = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function hrStop() { clearTimeout(HRV.t); cancelAnimationFrame(HRV.raf); HRV.t = null; HRV.raf = 0; }
// drive cars along the road: L = [[id, from, to]…]
function hrDrive(L, ms, done) {
  const g = hrGeo(hrPh()), M = L.map(([id, a, b]) => ({ el: hrEl('hc-' + id), id, a: g.s0(a), b: g.s0(b), l: null })).filter(m => m.el), t0 = performance.now(); M.forEach(m => { m.l = m.el._l || 0; m.el.style.display = ''; m.el.parentNode.appendChild(m.el); });
  const f = now => { const u = clamp((now - t0) / ms, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; M.forEach(m => hrPut(m.el, g, m.a + (m.b - m.a) * e, m.l * (1 - Math.min(1, u * 4)))); if (M[0]) hrFollow(M[0].el); if (u < 1) HRV.raf = requestAnimationFrame(f); else done(); }; HRV.raf = requestAnimationFrame(f);
}
// on a phone the road is longer than the screen: keep the car in view
function hrFollow(el, soft) { const b = hrEl('hrbox'); if (!b || !el || b.scrollHeight <= b.clientHeight + 4) return; const r = el.getBoundingClientRect(), q = b.getBoundingClientRect(), y = b.scrollTop + r.top - q.top - q.height / 2; if (soft) b.scrollTo({ top: y, behavior: 'smooth' }); else b.scrollTop += (y - b.scrollTop) * 0.2; }
// play the steps of a turn from step k on. pos: where the cars stood before it
function hrPlay(x, k, pos) {
  hrStop(); Object.assign(HRV, { id: x.id, x, step: k, pos: Object.assign({}, pos), busy: true }); hrPaint(); if (hrQuick()) return hrPlayEnd(); hrFollow(hrEl('hc-' + x.id), true); HRV.t = setTimeout(hrStepNext, 200);
}
function hrStepNext() {
  const x = HRV.x, s = x.b[HRV.step], box = hrEl('hrsteps'); if (!s) { HRV.t = setTimeout(hrPlayEnd, HRV.run ? 350 : 60); return; } if (!box) return hrPlayEnd(); HRV.step++;
  const d = document.createElement('div'); d.innerHTML = hrStepHtml(s, x.id, 1); box.appendChild(d); const next = ms => { HRV.t = setTimeout(hrStepNext, ms); }, P = HRV.pos;
  if (['dice', 'gate', 'title', 'pit'].includes(s[0])) {   // the dice roll for a moment before they show the result
    const end = d.innerHTML, n = s[1].length, t0 = Date.now(), R = () => { if (Date.now() - t0 > 520) { d.innerHTML = end; return next(s[0] === 'title' ? 900 : 380); } d.innerHTML = `<div class="hr-dice big rl ${n > 24 ? 'xs' : n > 12 ? 'sm' : ''}">${s[1].map(() => s[0] === 'pit' ? hrLight(Math.random() < 0.5) : hrDie(1 + Math.floor(Math.random() * 6))).join('')}</div>`; HRV.t = setTimeout(R, 70); }; return R();
  }
  const M = s[0] === 'go' ? [[x.id, s[1], s[2]]] : s[0] === 'sc' ? s[1] : s[0] === 'duel' ? s[3] : []; if (!M.length) return next(600);
  const far = Math.max(...M.map(m => Math.abs(m[2] - m[1]))); hrDrive(M, clamp(280 + far * 13, 350, 1250), () => { M.forEach(m => { P[m[0]] = m[2]; }); hrPlaceAll(); next(s[0] === 'go' ? 160 : 500); });
}
function hrPlayEnd() {
  const L = hrL(), x = HRV.x; hrStop(); HRV.busy = false; HRV.pos = null; if (!L || !hrEl('hrsvg')) return;
  const box = hrEl('hrsteps'); if (box && x) box.innerHTML = x.b.map(s => hrStepHtml(s, x.id, 1)).join('');
  if (L.phase !== 'move') { HRV.run = HRV.run && L.phase === 'duel'; if (L.phase !== 'duel') return render(); }   // the round is over
  hrPaint(1); if (HRV.run && L.phase === 'move') HRV.t = setTimeout(() => A.hrgo(), 420);
}
// redraw what changes: the cars, the panel and the buttons. keep: leave the steps of the last turn where they are
function hrPaint(keep) {
  const L = hrL(), s = hrEl('hrside'), f = hrEl('hrfoot'); if (!L || !s) return; const st = keep && hrEl('hrsteps') ? hrEl('hrsteps').innerHTML : '';
  s.innerHTML = hrSide(); if (st && hrEl('hrsteps')) hrEl('hrsteps').innerHTML = st; f.innerHTML = noEmo(hrFoot()); const c = hrEl('hrcars'); if (c) { L.pool.forEach(id => { const e = hrEl('hc-' + id); if (e && hrGoneShown(id)) e.remove(); }); hrPlaceAll(); }
}
function hrSide() {
  const L = G.road, C = L.cur; let h = '';
  if (L.phase === 'move' || L.phase === 'duel') {
    const x = HRV.x && C.q.includes(HRV.x) ? HRV.x : null, nx = hrTurn(), show = HRV.busy ? x : L.phase === 'duel' ? C.q[C.qi] : null;
    if (L.phase === 'duel' && !HRV.busy) h += hrDuelHtml();
    if (show) h += `<h3>${hrMine(show.id) ? 'Your driver' : 'Rolling now'}</h3>${hrNowHtml(show)}<div id="hrsteps" class="hr-steps">${HRV.busy ? '' : show.b.map(s => hrStepHtml(s, show.id, 1)).join('')}</div>`;
    else { if (x) h += `<h3>${esc(hrNm(x.id))}, now on ${L.pos[x.id]}</h3><div id="hrsteps" class="hr-steps"></div>`; if (nx) h += `<h3>${hrMine(nx.id) ? 'Your driver is next' : 'Next'}</h3>${hrNowHtml(nx)}`; }
    h += `<h3>This round <span class="dk-mut small">the last car rolls first</span></h3>${hrQueue()}`;
  } else if (L.phase === 'title') h += hrDuelHtml();
  else {
    const r = L.hist[L.hist.length - 1]; if (L.phase === 'over') h += `<div class="tb-crown">${esc(hrNm(L.over[0]))} is the ${G.year} World Champion</div>`;
    if (r) h += `<h3>Round ${r.round} is over</h3>${hrFeed(10, r.round)}`;
  }
  return noEmo(h + `<h3>The road</h3>${hrTable()}<h3>Constructors <span class="dk-mut small">both cars’ spaces</span></h3>${hrTeams()}`);
}
function hrDuelHtml() {
  const L = G.road, D = hrDuel(); if (!D) return ''; const T = L.phase === 'title', vs = `<div class="hr-vs">${hrTile(D.a, { x: `on ${L.pos[D.a]}` })}<em>v</em>${D.b ? hrTile(D.b, { x: `on ${L.pos[D.b]}` }) : ''}</div>`;
  if (T) return `<h3>The title duel</h3><p>Nobody has cleared the Chequered Flag. The front two on the road race for the title: ${D.laps} laps side by side, in their own cars.</p>${vs}`;
  if (D.b) return `<h3>1v1 duel</h3>${vs}<p>${D.laps} laps side by side, in their own cars. The winner takes 15 spaces from the loser.</p>`;
  return `<h3>1v1 duel: ${esc(hrSur(D.a))} calls out…</h3><p>${D.laps} laps side by side, in your own cars. The winner takes 15 spaces from the loser.</p><div class="tb-pool w">${hrRivals(D.a).map(r => hrTile(r.id, { a: 'hrpick', cls: r.id === D.ai ? 'on' : '', x: `on ${L.pos[r.id]}, chance ${Math.round(clamp(r.p, 0.03, 0.97) * 100)}%${r.id === D.ai ? ', the AI’s choice' : ''}` })).join('')}</div>`;
}
function hrFoot() {
  const L = G.road, b = (a, t, x = '') => `<button data-a="${a}" ${x}>${t}</button>`, pri = 'class="pri" data-enter="1"', sp = '<span class="sp"></span>', skip = b('hrskip', 'Skip to the end of the round');
  if (L.phase === 'move' || HRV.busy) { const x = HRV.busy ? null : hrTurn(); return `<span class="dk-mut kbhint">ENTER to roll.</span>${sp}${skip}${b('hrrun', HRV.run ? 'Pause' : 'Play by itself')}${b('hrgo', x ? `Roll for ${esc(hrSur(x.id))}` : 'Show the result', pri)}`; }
  if (L.phase === 'duel' || L.phase === 'title') { const D = hrDuel(); return `${sp}${L.phase === 'duel' ? skip : ''}${D.b ? b('hrduel', 'Simulate it', 'data-v="sim"') + b('hrduel', L.phase === 'title' ? 'Start the title duel' : 'Watch the duel', pri) : ''}`; }
  const last = G.round >= G.cal.length; return `${sp}${b('hrres', 'Race results')}${b(last ? 'endseason' : 'tohq', 'Continue', pri)}`;
}
const hrLegend = () => `<div class="hr-lg">${[['b', 'DRS: forward'], ['y', 'Back 5, 10 or 15'], ['o', 'Extra dice'], ['d', 'Duel within 30 spaces'], ['s', 'Safety Car: cars ahead lose 10'], ['r', 'Rocket to 190']].map(([k, t]) => `<span><i style="background:${HR_COL[k][0]};border-color:${HR_COL[k][1]}"></i>${t}</span>`).join('')}</div>`;
const hrMap = () => `<div class="hr-map"><div class="hr-box" id="hrbox">${hrSvg()}</div>${hrLegend()}</div>`;
function hrPage() {
  const L = G.road; HRV.at = Date.now(); hrStop(); HRV.busy = false; HRV.pos = null;
  setTimeout(() => { if (!hrEl('hrsvg')) return; hrPlaceAll(); const w = HRV.wait; HRV.wait = null; if (w && L.year === G.year) return hrPlay(...w); const x = hrTurn(); if (x) hrFollow(hrEl('hc-' + x.id), true); if (HRV.run && x) HRV.t = setTimeout(() => A.hrgo(), 700); }, 0);
  return pgFrame({ cls: 'land hrp', flag: WK.track.cc, title: 'HIGHWAY ROLLERS', code: String(G.year), sub: `${esc(WK.track.short)}, round ${WK.hr.r + 1} of ${G.cal.length}`, track: WK.track, body: `<div class="wp-fmt dk tb"><div class="hr-grid">${hrMap()}<div class="hr-side" id="hrside">${hrSide()}</div></div></div><div class="dk-fpfoot" id="hrfoot">${hrFoot()}</div>` });
}
// a roll: the car that is next takes its whole turn, and the screen plays it
A.hrgo = () => { const L = hrL(); if (!L) return; if (HRV.busy) return hrPlayEnd(); const x = hrTurn(); if (!x) return; const pos = Object.assign({}, L.pos); hrRoll(); hrSync(); autosave(); hrPlay(x, 0, pos); };
A.hrrun = () => { HRV.run = !HRV.run; if (HRV.run && !HRV.busy && hrTurn()) return A.hrgo(); if (!HRV.run && !HRV.busy) hrStop(); const f = hrEl('hrfoot'); if (f) f.innerHTML = hrFoot(); };
A.hrskip = () => { HRV.run = false; hrStop(); HRV.wait = null; const L = hrL(), r = L && L.cur && L.cur.round; let k = 0; while (L && L.cur && L.cur.round === r && k++ < 400) { if (L.phase === 'move') { if (hrTurn()) hrRoll(); else hrEndRound(); } else { const D = hrDuel(); if (!D.b) hrDuelSet(D.ai); if (!hrDuelRun(true)) hrDuelDry(); } } HRV.wait = null; HRV.x = null; hrSync(); autosave(); render(); };
A.hrpick = el => { const D = hrDuel(); if (!D || D.b || !hrRivals(D.a).some(r => r.id === el.dataset.v)) return; hrDuelSet(el.dataset.v); autosave(); hrPaint(1); };
A.hrduel = el => { const D = hrDuel(); if (!D || !D.b) return; if (el.dataset.v === 'sim' || !hrDuelRun(false)) { if (!hrDuelRun(true)) hrDuelDry(); render(); } };
A.hrres = () => { WK.hr.open = 0; render(); window.scrollTo(0, 0); };
// Enter held down must not run past a duel or the end of the round
lmHold = (function (prev) { return function (e, b) { return prev.apply(this, arguments) || !!hrEl('hrside') && (e.repeat || b.dataset.a !== 'hrgo' && Date.now() - HRV.at < 400); }; })(lmHold);

// ---------- the season planner ----------
PLAN_FMT.push({ k: 'hr', ic: 'road', name: 'Highway Rollers', text: 'Results give dice, and the dice drive the cars down a road.', a: 'hrtog', when: () => G.timeline, init: () => { if (SPRP.hr == null) SPRP.hr = !!(G.cr && G.cr.hr === G.year); },
  lock: 'While Highway Rollers is on, every round is a standard weekend and the other formats are off.', more: () => hrRulesHtml() });
function hrRulesHtml() {
  const N = G.cal.length, { m, green } = hrEra(N), d = p => hrDice(hrBase(p, m)), li = [
    `<b>Dice instead of points.</b> After every race each car rolls dice and drives that many spaces along a road of 301. With ${N} rounds the winner gets ${d(1)}, second ${d(2)}, third ${d(3)}, P4 and P5 ${d(5)}, P6 to P8 ${d(8)}, P9 and P10 ${d(10)}, P11 to P15 ${d(15)} and the others ${d(16)}. A car that breaks down gets ${hrDice(hrUp(m))}. A crash gives no dice and costs 5 spaces.`,
    `Pole position gives ${hrDice(hrUp(m))} more, and so does the fastest lap in the top 10. Drivers who share a car share its dice.`,
    `<b>The last car rolls first, the winner last.</b> Every car stops at a gate, however much it has rolled.`,
    `<b>Weighbridge, space 100.</b> Before its race dice a car rolls one die and goes on with an odd number. The third try always passes. The most reliable quarter of the teams may roll twice.`,
    `<b>Pit Stop, space 200.</b> Three lights, ${green} must be green to go on. The best quarter of the pit crews gets a fourth light. A retired car has no try. A gate that has been passed stays passed.`,
    `<b>Chequered Flag, space 301.</b> From the round after it arrives, a car needs ${hrUp(35 * m)} or more with its race dice, and ${hrUp(5 * m) || 1} less after each failed roll. The first to clear it is champion, the next take second, third and so on. If several clear it in one round, the one furthest over his target comes first.`,
    `<b>On the road:</b> DRS takes a car 10, 15 or 20 spaces on, track limits, gravel and a spin 5, 10 or 15 back. Overcut and Undercut give 5 and 10 extra dice. The Safety Car pulls every car ahead back 10, except on 301. The Wind Tunnel Rocket flies to space 190. The space a car is moved to has no effect of its own.`,
    `<b>1v1 duel:</b> the driver calls out a rival within 30 spaces for ${HR_DL} laps side by side in their own cars. The winner takes 15 spaces from the loser, also from a car waiting on 301.`,
    `<b>Team-mates:</b> who ends his move up to 5 spaces behind his team-mate gets a tow of 3. Once a season a team may swap two cars that are up to 15 spaces apart, before a weekend.`,
    `If nobody has cleared the flag after the last race, the front two on the road race ${HR_TL} laps for the title. Constructors score the spaces of both cars. If they are level, the team with more cars past the flag comes first.`];
  return `<ul class="lm-rules tb-rules">${li.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
A.hrtog = () => { SPRP.hr = !SPRP.hr; if (SPRP.hr) { SPRP.ld = false; sprClearAll(); } render(); };
A.ldtog = (function (prev) { return function () { prev.apply(this, arguments); if (SPRP.ld && SPRP.hr) { SPRP.hr = false; render(); } }; })(A.ldtog);
fmtPlannerBlock('hr', 'Highway Rollers is on: every round is a standard weekend');
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.hr; if (on) SPRP.ld = false;
  const r = prev.apply(this, arguments); G.cr = G.cr || {};
  if (on) { G.cr.hr = G.year; if (G.cr.ladder === G.year) delete G.cr.ladder; ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => { G.cr[k] = []; }); G.sprPlanY = G.year; hrInit(); ldModesOff(); }
  else if (G.cr.hr === G.year) delete G.cr.hr;
  SPRP.hr = null; autosave(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function () { if (hrOn()) return { k: 'hr', ic: '🛣️', s: 'ROAD', l: 'Highway Rollers · every car rolls its dice after the race' }; return prev.apply(this, arguments); }; })(rdFmt);
fmtWholeSeason(hrOn, 'Highway Rollers');

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  if (hrL() && hrPending()) hrAuto(true);   // a round left behind is settled before the next one begins
  const r = prev.apply(this, arguments);
  if (WK && hrOn()) {
    const L = hrInit(); L.line = Object.fromEntries(WK.entries.map(e => [e.d.id, e.t.id])); Object.assign(L.tm, L.line); hrJoin(WK.entries.map(e => e.d.id)); WK.hr = { r: G.round, open: 0, cur: null, hint: null, dec: 0 }; HRV.x = null; HRV.id = null; HRV.wait = null;
    Object.keys(G.teams).forEach(t => { if (!Object.values(L.line).includes(t)) return; const s = hrSwapAI(t); if (!s) return; if (t === G.player && !G.spectator) { WK.hr.hint = s; return; } hrSwap(t, s.a, s.b); news(G, `🔁 Team orders at ${G.teams[t].name}: ${hrNm(s.a)} moves up to space ${L.pos[s.a]} on the road, ${hrNm(s.b)} back to ${L.pos[s.b]}.`); });
    hrSync(); render();
  }
  return r;
}; })(startWeekend);
// team orders are possible until the first session starts
const hrCanSwap = () => !!(WK && WK.hr && hrL() && G.player && !G.spectator && WK.stage === 'fp' && WK.session === 1 && !fpLive() && !WK.fp.length);
A.hrswap = el => { if (!hrCanSwap()) return; const { d, v } = el.dataset; if (!hrSwaps(G.player).some(x => x.a === d && x.b === v)) return; hrSwap(G.player, d, v); WK.hr.dec = 1; WK.hr.hint = null; wcKeepScroll(() => { autosave(); render(); if (WP.tab !== 'fmt') { WP.tab = 'fmt'; render(); } }); };
A.hrnoswap = () => { if (WK && WK.hr) { WK.hr.dec = 1; autosave(); render(); } };
function hrSwapHtml() {
  const L = G.road; if (!G.player || G.spectator) return ''; const sw = L.swap[G.player], n = G.teams[G.player].name; if (sw) return `<p class="dk-mut">${esc(n)} used its team orders before round ${sw.r}: ${esc(hrNm(sw.a))} and ${esc(hrNm(sw.b))} swapped places.</p>`;
  const S = hrCanSwap() ? hrSwaps(G.player) : [], ai = S.length ? hrSwapAI(G.player) : null; if (!S.length) return '';
  return `<h3 class="grp-h">Team orders <span class="dk-mut small">once a season, before the first session</span></h3>${S.map(x => `<div class="hr-sw"><p><b>${esc(hrNm(x.a))}</b> (space ${L.pos[x.a]}) and <b>${esc(hrNm(x.b))}</b> (space ${L.pos[x.b]}) can swap places. ${ai && ai.a === x.a && ai.b === x.b ? `The AI would do it: ${esc(ai.why)}.` : 'The AI would not do it now.'}</p>${pgBt('Swap the two cars', 'hrswap', { d: x.a, v: x.b })}</div>`).join('')}`;
}
WKF.hr = {
  on: () => !!(WK && WK.hr && hrL()), nopts: true, name: 'Highway Rollers', tab: 'Road', at: () => WK.hr.dec, html: () => { setTimeout(hrPlaceAll, 0); return `<div class="tb">${hrSwapHtml()}<div class="hr-grid tabv">${hrMap()}<div class="hr-side"><h3>The road</h3>${hrTable()}<h3>Constructors</h3>${hrTeams()}</div></div></div>`; },
  next() {
    const h = WK.hr.hint; if (h && !WK.hr.dec && hrCanSwap() && hrSwaps(G.player).some(x => x.a === h.a && x.b === h.b)) return { code: 'ORDERS', title: 'TEAM ORDERS', long: 'TEAM ORDERS', name: 'Team orders', text: ['Once a season your team may swap the places of its two cars on the road.', `The AI would swap ${esc(hrNm(h.a))} and ${esc(hrNm(h.b))} now: ${esc(h.why)}. You find the button in the Road tab.`], rows: [['flag', 'On the road', `${esc(hrCd(h.a))} ${G.road.pos[h.a]}, ${esc(hrCd(h.b))} ${G.road.pos[h.b]}`]], act: { a: 'hrnoswap', label: 'Go on without a swap' } };
    if (WK.stage !== 'grid') return null; const f = WKF.hr.next; let x; WKF.hr.next = null; try { x = wpNow(); } finally { WKF.hr.next = f; } if (!x || !x.text) return x;
    const { m } = hrEra(); x.text = [x.text[0].replace(' for the points.', '.'), `After the race every car rolls its dice on the road: ${hrBase(1, m)} for the winner, ${hrBase(10, m)} for P10 and ${hrUp(m)} for a car that breaks down.`]; return x;
  }
};
applyRaceResult = (function (prev) { return function (G0, race, wk) { const out = prev.apply(this, arguments); if (G0 === G && wk && wk.hr) hrSync(); return out; }; })(applyRaceResult);
// Continue on the results page opens the road; without a click (a round run in the background) everything is settled at once
const hrGate = prev => function (el) {
  const L = WK && WK.hr && WK.stage === 'results' ? hrL() : null;
  if (L && hrPending()) { if (el && el.dataset) { if (!L.cur && L.phase !== 'title') { HRV.x = null; hrOpenRound(); } WK.hr.open = 1; render(); window.scrollTo(0, 0); return; } hrAuto(true); }
  HRV.run = false; return prev.apply(this, arguments);
};
A.tohq = hrGate(A.tohq);
A.endseason = (function (prev) { return function () { if (hrL() && hrPending()) hrAuto(false); return prev.apply(this, arguments); }; })(A.endseason);   // the season can't close on an open round
A.endseason = hrGate(A.endseason);
WK_GO.push(() => { const L = WK && WK.hr && hrL(); return L && hrPending() ? L.cur || L.phase === 'title' ? 'Back to the road' : 'To the road' : ''; });
viewWeekend = (function (prev) { return function () { return WK && WK.hr && WK.hr.open && WK.stage === 'results' && hrL() ? hrPage() : prev.apply(this, arguments); }; })(viewWeekend);

// ---------- the duel on the track ----------
let HR_GP = null;   // the Grand Prix, put back after a duel
// the car he drives a duel in: his own of this weekend, or one of his team if he only took over a car during the race
const hrEntry = id => WK.entries.find(e => e.d.id === id) || (G.drivers[id] && G.teams[hrLine()[id]] ? { d: G.drivers[id], t: G.teams[hrLine()[id]], setup: 0.6, tyreKnow: 0.3, qualiPrep: 0.3 } : null);
A.startrace = (function (prev) { return function () {
  const W = WK && WK.hr, D = W && W.cur === 'duel' ? hrDuel() : null; if (!D || !D.b) return prev.apply(this, arguments);
  const keep = WK.grid; WK.grid = (D.in ? [D.b, D.a] : [D.a, D.b]).map(hrEntry).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak'; WK.salt = 'hr' + (G.road.cur ? G.road.cur.dus.length : 't');
  try { return prev.apply(this, arguments); } finally { WK.grid = keep; delete WK.salt; }
}; })(A.startrace);
hxChain('raceInit', race => {
  const W = WK && WK.hr; if (!W || race.wk !== WK || race.sprint || !hrL()) return; const { m } = hrEra();
  if (W.cur !== 'duel') { race.hr = {}; race.msg(`🛣️ Highway Rollers · after the race every car rolls its dice on the road: ${hrBase(1, m)} for the winner, ${hrBase(10, m)} for P10, ${hrUp(m)} for a breakdown. A crash costs 5 spaces.`, true); return; }
  const D = hrDuel(), T = G.road.phase === 'title'; race.laps = D.laps; race.short = true; race.rules = Object.assign({}, race.rules, { twoCompound: false, sc: false, vsc: false }); race.hr = { duel: [D.a, D.b], title: T ? 1 : 0 }; fmtNoDns(race);
  race.cars.forEach((c, i) => { c.share = null; if (race.wet <= 0.22) { c.tyre = 'S'; c.used = new Set(['S']); } c.wear = 0; c.dist = -5 - i * 0.5; });
  race.msg(`⚔️ Highway Rollers · ${T ? 'the title duel' : '1v1 duel'} · ${hrNm(D.a)} against ${hrNm(D.b)} · ${D.laps} laps side by side. ${T ? `The winner is the ${G.year} World Champion.` : 'The winner takes 15 spaces from the loser.'}`, true);
});
hxMul('passMul', (m, race, c, a) => race.hr && race.hr.duel ? c.curLT < a.curLT * 0.998 ? Infinity : m * 2 : m);   // a clearly faster car is not held up for three laps
['doPit', 'aiPit'].forEach(f => { const prev = Race.prototype[f]; Race.prototype[f] = function (c) { if (this.hr && this.hr.duel && !wcEmergency(this, c)) { c.pitReq = null; return null; } return prev.apply(this, arguments); }; });
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.hr; if (!R || R.sprint || !R.hr || !W) return prev.apply(this, arguments);
  if (!R.hr.duel) { HR_GP = R; return prev.apply(this, arguments); }
  cancelAnimationFrame(raf); const o = R.order(), c = o.filter(x => !x.out).concat(o.filter(x => x.out)), w = c[0].d.id, l = c[1] ? c[1].d.id : R.hr.duel.find(x => x !== w), L = hrL(), D = hrDuel(), x = L.cur && L.cur.q[L.cur.qi], k = x && x.b ? x.b.length : 0, pos = Object.assign({}, L.pos);
  W.cur = null; RACE = HR_GP && HR_GP.wk === WK ? HR_GP : null; WK.stage = 'results'; W.open = 1;
  if (D && D.b && !D.w) { hrDuelEnd(w, l, c[1] && !c[1].out && c[0].finishT != null && c[1].finishT != null ? (c[1].finishT - c[0].finishT).toFixed(3) + ' s' : c[1] && c[1].out ? 'the other car retired' : ''); if (x) HRV.wait = [x, k, pos]; }
  if (!E14_BG && !HRV.batch) { autosave(); render(); window.scrollTo(0, 0); }
}; })(finishRace);
// run the duel that is next: on the track, or straight to its result
function hrDuelRun(sim) {
  const D = hrDuel(); if (!D || !D.b || !WK || !WK.hr || ![D.a, D.b].every(hrEntry)) return false; WK.hr.cur = 'duel';
  if (!sim) { A.startrace(); return true; } const was = HRV.batch; HRV.batch = true; try { A.startrace(true); if (!RACE || !RACE.hr || !RACE.hr.duel) return false; raceToFlag(); } finally { HRV.batch = was; WK.hr.cur = null; } return !!D.w;
}

// ---------- results and standings ----------
const hrSg = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
// the race result page: the dice of every car, and once they are rolled the spaces won and lost
function hrRaceStand(k) {
  const L = hrL(), s = L && hrRes(k + 1); if (!s) return null; const h = L.hist.find(x => x.round === k + 1), line = (h && h.line) || Object.fromEntries(s.rows.map(r => [r.id, r.team])), tm = m => { const t = {}; Object.entries(line).forEach(([id, x]) => { t[x] = (t[x] || 0) + (m.get(id) || 0); }); return new Map(Object.entries(t)); };
  let now, was, dl; if (h) { now = new Map(h.rows.map(r => [r.id, r.after])); was = new Map(h.rows.map(r => [r.id, r.before])); dl = new Map(h.rows.map(r => [r.id, r.after - r.before])); }
  else { const C = L.cur && L.cur.round === k + 1 ? L.cur : null; was = new Map(L.pool.map(id => [id, C ? C.before[id] || 1 : L.pos[id]])); now = new Map(L.pool.map(id => [id, L.pos[id]])); dl = new Map(hrPools(s).map(x => [x.id, x.crash ? -5 : x.n])); }
  const f = L.hist.filter(x => x.round <= k + 1).flatMap(x => x.clr.map(c => c[0])), f0 = L.hist.filter(x => x.round <= k).flatMap(x => x.clr.map(c => c[0])), ord = (m, F) => F.concat([...now.keys()].filter(id => !F.includes(id)).sort((a, b) => (m.get(b) || 0) - (m.get(a) || 0)));
  return { now, was, dl, ordNow: ord(now, f), ordWas: ord(was, f0), fD: v => h ? hrSg(v) : v === -5 ? '−5' : v + 'd6', fT: v => v, no: '', h: h ? 'Spaces' : 'Dice', title: 'THE ROAD', col: 'Space', tNow: tm(now), tWas: tm(was), tTitle: 'CONSTRUCTORS: SPACES OF BOTH CARS' };
}
thRaceStand = (function (prev) { return function (k) { return prev.apply(this, arguments) || hrRaceStand(k); }; })(thRaceStand);
thStandLD = (function (prev) { return function (S) { const r = prev.apply(this, arguments), L = hrL(); return r || !L || L.year !== S.year ? r : { v: 2, col: 'Space', tip: 'Spaces won or lost', tcol: 'Spaces', hist: L.hist.map(h => ({ round: h.round, st: 0, rows: h.rows })) }; }; })(thStandLD);
// what a turn did, in a few words
const hrStepsTx = b => b.map((s, i) => s[0] === 'dice' ? s[3] === 'Race dice' ? `rolled ${s[2]}` : `${s[3]}: rolled ${s[2]}` : s[0] === 'gate' ? s[2] ? 'Weighbridge passed' : 'held at the Weighbridge' : s[0] === 'pit' ? s[2] ? 'Pit Stop done' : 'held at the Pit Stop' : s[0] === 'title' ? `title roll ${s[2]} of ${s[3]}${s[4] ? ', cleared' : ''}` : s[0] === 'go' ? [s[3] && !(b[i - 1] && b[i - 1][3] === s[3]) ? `${s[3]} ${hrSg(s[2] - s[1])}` : '', HR_GATE.includes(s[2]) && s[2] > s[1] && !s[3].startsWith('Tow') ? 'stopped at the gate' : ''].filter(Boolean).join(', ') : s[0] === 'sc' ? `Safety Car: ${s[1].length} pulled back` : s[0] === 'duel' ? `duel ${esc(hrCd(s[1]))} beats ${esc(hrCd(s[2]))}` : s[1]).filter(Boolean).join(', ');
function hrRoundTable(h) {
  return pgTable([['#', 6, 'n'], ['Driver', 26], ['Dice', 9, 'ra'], ['What happened', 41, 'hm'], ['Round', 9, 'ra'], ['Space', 9, 'ra']], h.rows.filter(r => r.b.length || r.after !== r.before).sort((a, b) => b.after - b.before - a.after + a.before).map((r, i) => ({ col: hrTm(r.id).color, prof: r.id, me: hrMine(r.id), c: [i + 1, pgDrv(G.drivers[r.id] || { name: r.id, nat: '' }), r.n ? r.n + 'd6' : '0', `<span class="hr-tx">${hrStepsTx(r.b)}</span>`, hrSg(r.after - r.before), `<b>${r.after}</b>`] })));
}
WK_MORE.push(() => { const L = hrL(), W = WK && WK.hr, h = L && W ? L.hist.find(x => x.round === W.r + 1) : null; if (!h) return ''; return `<div class="tb">${L.phase === 'over' ? `<div class="tb-crown">${esc(hrNm(L.over[0]))} is the ${G.year} World Champion</div>` : ''}<h3 class="grp-h">The road after round ${h.round} <span class="dk-mut small">${h.dus.length ? `${h.dus.length} duel${h.dus.length > 1 ? 's' : ''}` : 'no duels'}</span></h3>${hrRoundTable(h)}</div>`; });

// ---------- the board beside the track map ----------
FMT_BOARD_IDS.push('hrsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.hr && !R.sprint) return R.hr.duel ? 'Duel' : 'Highway Rollers'; return prev.apply(this, arguments); }; })(fmtOfRace);
// the road as a thin line with a dot for every car
function hrMini() {
  const g = hrGeo(false), L = G.road; if (!g.line) { g.line = ''; for (let i = 0; i <= g.all; i += 12) g.line += (i ? 'L' : 'M') + g.off(g.at(i), 0); }
  return `<svg class="hr-mini" viewBox="0 0 ${g.W} ${g.H.toFixed(0)}" role="img" aria-label="Where the cars are on the road"><path d="${g.line}" fill="none" stroke="#3A4454" stroke-width="30"/>${HR_GATE.map(i => { const m = g.at(g.s0(i)); return `<rect x="${(m.x - 9).toFixed(0)}" y="${(m.y - 24).toFixed(0)}" width="18" height="48" style="fill:#E4E7EC"/>`; }).join('')}${hrOrder().slice().reverse().map(id => { const m = g.at(g.s0(L.pos[id])); return `<circle cx="${m.x.toFixed(0)}" cy="${m.y.toFixed(0)}" r="21" fill="${hrTm(id).color}" stroke="${hrMine(id) ? '#fff' : '#0E1116'}" stroke-width="6"/>`; }).join('')}</svg>`;
}
function hrBoard() {
  const L = hrL(), el = RACE && RACE.hr && L && fmtBoardEl('hrsb', 'ar-sb hr-sb'); if (!el) return; const R = RACE, run = R.order();
  if (R.hr.duel) return setHtml(el, `<div class="ar-rb">${R.laps} laps side by side · ${R.hr.title ? `the winner is the ${G.year} World Champion` : 'the winner takes 15 spaces from the loser'}</div><table class="s5t"><thead><tr><th>Driver</th><th>On space</th><th>If it ends now</th></tr></thead><tbody>${run.map((c, i) => `${s5Tr(c)}${s5Drv(c, i)}<td>${L.pos[c.d.id]}</td><td class="${i ? 'r' : 'g'}">${R.hr.title ? i ? 'Second' : 'Champion' : i ? '−15' : '+15'}</td></tr>`).join('')}</tbody></table>`);
  const s = { poleId: WK.grid && WK.grid[0] ? WK.grid[0].d.id : null, fastest: R.fastest ? { id: R.fastest.c.d.id } : null }, mini = HRV.mini && HRV.mini.R === R ? HRV.mini.h : (HRV.mini = { R, h: hrMini() }).h;
  setHtml(el, `${mini}<table class="s5t"><thead><tr><th>Driver</th><th>Space</th><th>Dice now</th><th>Next on the road</th></tr></thead><tbody>${run.map((c, i) => { const id = c.d.id, [n, , crash] = hrPool({ id, pos: i + 1, out: c.out }, s); return `${s5Tr(c)}${s5Drv(c, i)}<td>${L.fin.includes(id) ? fiaOrd(L.fin.indexOf(id) + 1) : L.pos[id] || 1}</td><td class="${crash ? 'r' : 'g'}">${L.fin.includes(id) ? '' : crash ? '−5' : n}</td><td class="nx">${L.fin.includes(id) ? 'Cleared' : hrNeed(id).replace(' or more', '') || (HR_GATE[Math.min(2, L.gate[id] || 0)] - (L.pos[id] || 1)) + ' to ' + ['100', '200', '301'][Math.min(2, L.gate[id] || 0)]}</td></tr>`; }).join('')}</tbody></table>`);
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments); if (RACE && RACE.hr && WK && WK.hr && hrL()) { hrBoard(); fmtDock(); if (RACE.hr.duel) fmtSessTitle(`${RACE.hr.title ? 'TITLE DUEL' : '1V1 DUEL'} · ${RACE.hr.duel.map(hrCd).map(esc).join(' V ')}`); } return r;
}; })(updateRaceUI);

// ---------- the headquarters ----------
function hrHQ() {
  const L = hrInit(); if (!L) return '<p>Highway Rollers is not running this season.</p>'; setTimeout(hrPlaceAll, 0); const h = L.hist[L.hist.length - 1];
  return `<div class="tb">${L.phase === 'over' ? `<div class="tb-crown">${esc(hrNm(L.over[0]))} is the ${G.year} World Champion</div>` : ''}${hrMap()}<div class="hr-two"><div><h3 class="grp-h">The road</h3>${hrTable()}</div><div><h3 class="grp-h">Constructors</h3>${hrTeams()}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${hrFeed(14)}` : ''}</div></div>${h ? `<h3 class="grp-h">Round ${h.round}</h3>${hrRoundTable(h)}` : ''}<h3 class="grp-h">Rules</h3>${hrRulesHtml()}</div>`;
}
hqTabs = (function (prev) { return function () { const t = prev.apply(this, arguments); if (hrOn() && !t.includes('road')) t.splice(t.indexOf('standings') + 1, 0, 'road'); return t; }; })(hqTabs);
TAB_NAMES.road = 'The road'; HQ_FMT.road = hrHQ;
function hrHqCard(n) { const L = hrL(); if (!L) return ''; return pgBox('Highway Rollers', `${L.phase === 'over' ? pgTx(`${esc(hrNm(L.over[0]))} is the champion.`) : ''}${hrMini()}${hrTable(Math.max(n, 12))}`, L.fin.length ? `${L.fin.length} cleared the flag` : ''); }
SEASON_X.push(s => { const L = G && G.road; if (!L || L.phase !== 'over' || L.year !== s.year) return ''; return pgBox(`Highway Rollers ${L.year}, the final order`, pgTable([['#', 9, 'n'], ['Driver', 40], ['Team', 33], ['Space', 18, 'ra']], L.over.slice(0, 12).map((id, i) => { const [n, t, c] = L.names[id]; return { col: c, c: [i + 1, pgNm(n), esc(t), L.td && !i ? 'Won the title duel' : L.fin.includes(id) ? 'Cleared' : L.pos[id]] }; }))); });

// ---------- the FIA papers ----------
function hrDocs() {
  const L = hrL(), W = WK.hr, have = k => docState().list.some(d => d.key === k), race = docSched(WK).race, E = id => hrNm(id), add = (k, title, desc, d, m, head, rows, notes) => { if (!have(k)) docAdd(k, 'Highway Rollers - ' + title, desc, d, m, { kind: 'hrtab', title: 'Highway Rollers - ' + title, head, rows, notes }); };
  if (W.r === 0) { const { m, green } = hrEra(); add('hrplan', 'Dice of the Season', 'Decision', 0, 700, ['RESULT', 'DICE'], [['P1', 1], ['P2', 2], ['P3', 3], ['P4 and P5', 5], ['P6 to P8', 8], ['P9 and P10', 10], ['P11 to P15', 15], ['P16 and below', 16]].map(([a, p]) => [a, hrBase(p, m)]).concat([['Mechanical retirement', hrUp(m)], ['Collision or driver error', '0, and 5 spaces back'], ['Pole position', '+' + hrUp(m)], ['Fastest lap in the top 10', '+' + hrUp(m)]]), [`${G.cal.length} rounds: all pools are multiplied by ${m}. The Pit Stop on space 200 needs ${green} green ${green > 1 ? 'lights' : 'light'}. The title roll on space 301 needs ${hrUp(35 * m)}.`]); }
  Object.entries(L.swap).filter(([, s]) => s.r === W.r + 1).forEach(([t, s]) => add('hrswap' + t, `Team Orders ${G.teams[t] ? G.teams[t].name : ''}`, 'Decision', 0, 660, ['DRIVER', 'NEW SPACE'], [[E(s.a), L.hist.length > W.r ? '' : L.pos[s.a]], [E(s.b), L.hist.length > W.r ? '' : L.pos[s.b]]], ['The team has used its only swap of the season.']));
  const h = L.hist.find(x => x.round === W.r + 1); if (!h) return;
  add('hrroll', 'Dice Rolls', 'Timing Sheet', race[0], race[1] + 140, ['DRIVER', 'DICE', 'WHAT HAPPENED', 'SPACE'], h.rows.filter(r => r.b.length).map(r => [E(r.id), r.parts.map(([t, n]) => `${t} ${n}`).join(', ') || '-', hrStepsTx(r.b).replace(/&amp;/g, '&'), r.after]), ['The last classified car rolls first, the winner last.']);
  if (h.dus.length) add('hrdu', 'Duels', 'Timing Sheet', race[0], race[1] + 150, ['CHALLENGER', 'RIVAL', 'WINNER', 'MARGIN'], h.dus.map(d => [E(d.a), E(d.b), E(d.w), d.gap || '-']), [`${HR_DL} laps side by side. The winner takes 15 spaces from the loser.`]);
  add('hrpos', `The Road after Round ${h.round}`, 'Championship Points', race[0], race[1] + 200, ['POS', 'DRIVER', 'BEFORE', 'SPACE'], hrOrder().map((id, i) => [i + 1, E(id), (h.rows.find(r => r.id === id) || {}).before || 1, L.fin.includes(id) ? 'Chequered Flag cleared' : (h.rows.find(r => r.id === id) || {}).after || L.pos[id]]), [L.fin.length ? `${E(L.fin[0])} is the ${G.year} World Champion.` : 'The first driver to clear the Chequered Flag on space 301 is World Champion.']);
  add('hrcon', `Constructors after Round ${h.round}`, 'Championship Points', race[0], race[1] + 201, ['POS', 'CONSTRUCTOR', 'SPACES'], standingsTeams(G).filter(t => Object.values(h.line).includes(t.id)).map((t, i) => [i + 1, t.name, t.pts]), ['A constructor scores the spaces of both its cars.']);
  if (L.phase === 'over' && L.td) add('hrtd', 'Title Duel', 'Timing Sheet', race[0], race[1] + 190, ['POS', 'DRIVER', 'MARGIN'], [[1, E(L.td.w), L.td.gap || '-'], [2, E(L.td.l), '']], [`${HR_TL} laps side by side between the front two on the road, because nobody had cleared the Chequered Flag.`]);
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.hr || !WK.entries || !hrL()) return prev.apply(this, arguments); const oA = docAdd; let r; docAdd = function (key) { if (/^champ/.test(key)) return null; return oA.apply(this, arguments); };   // the road takes the place of the Championship Points
  try { r = prev.apply(this, arguments); } finally { docAdd = oA; } try { hrDocs(); docTab(); } catch (e) { console.error(e); } return r;
}; })(docsSync);
fmtDocTable('hrtab', 'Highway Rollers', h => !/^(POS|SPACE|SPACES|BEFORE|NEW SPACE)$/.test(h), h => /^(DRIVER|CHALLENGER|RIVAL|WINNER|CONSTRUCTOR)$/.test(h));
