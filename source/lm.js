// ===================== Land Monopoly (a season-long championship format, switched on in the Season Planner) =====================
// A map of hexagonal spaces, N x N of them (N odd), is drawn for every season. Every driver gets a colour of his own (not his
// team's) and, before Round 1, picks a starting space on the outermost row. Race weekends are ordinary ones; after each Grand
// Prix every driver gets movement points (MP), the front of the grid the most, and they move in finishing order. One MP moves a driver from the
// space he entered last to a neighbouring one that nobody owns, and that space is his. He can't go back to a space he owns; only
// when his pawn is surrounded, one MP puts it on another space of his ("branching"), which claims nothing. On the way: Swamps (nobody can enter), 1v1 Battle Spaces and Mystery Boxes (2 more MP, or a 1v2 duel), and the Golden
// Chest in the centre (5 more MP). A duel is raced at once, in the middle of the move: an out lap and five timed laps, the best
// average wins and takes half of the spaces of each loser. When every space is taken, a new map is drawn in the middle of the
// round: everybody keeps his spaces and picks a new starting space. Whoever owns the most spaces after the last round is world
// champion; a constructor scores the spaces of its active drivers.
//
// All state is in G.land, so it is saved in one piece with the season:
//   map { runs: [[row, first q, cells]], ty: one letter a cell }   . space  # swamp  B battle  M mystery box  G golden chest
//       ({ n, ty } is the square board of version 2; a map that was begun on one is played to its end)
//   own[cell] = driver number or -1 · pool[driver number] = id · col[id] = colour · pos[driver number] = the cell of his pawn
//   bank[driver number] = his spaces on earlier maps (a total is the bank plus the spaces on this map)
//   old: the maps that are full { map, b0: the bank when it was opened, log, r: the round in which it filled up } · b0: of this map
//   line { driver id: team id }: who drove for whom at the latest weekend (the "active" drivers)
//   log: every round's starts (s), moves (m), land transfers (x) and bank transfers (k) on this map; the map after any round can be
//        drawn from it (a move of -1 - cell is a branch: only the pawn moved) · hist: every round's account
//   names: every driver's name and team at the end of the season, for the review page (by then the next season's grid is in place)
//   auto: the other drivers' picks and moves play by themselves (if not, you play them one by one)
//   phase: new → start → idle → (move ⇄ battle, and start again on a new map) → idle … → over · cur: the round being settled
// MP by finishing position, for a grid of n cars: the positions go in groups of five, the last group gets 1 and every group in
// front of it 1 more (22 cars: P1-P5 5, P6-P10 4, P11-P15 3, P16-P20 2, P21-P22 1)
const lmPay = (pos, n) => pos >= 1 && pos <= n ? Math.ceil(n / 5) - Math.floor((pos - 1) / 5) : 0;
const lmPayText = n => { const a = []; for (let p = 1; p <= n; p += 5) a.push(`P${p}${Math.min(n, p + 4) > p ? `–P${Math.min(n, p + 4)}` : ''}${p > 1 ? '' : ' get'} ${lmPay(p, n)}${p > 1 ? '' : ' moves'}`); return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; };
const LM_CHEST = 5, LM_BOX = 2, LM_TL = 5, LM_MIN = 2;   // LM_MIN: a driver can be challenged once he owns this many spaces
const lmOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.land === G0.year);
const lmL = () => lmOn() && G.land && G.land.year === G.year ? G.land : null;
const lmNm = id => (G.drivers[id] || {}).name || id;
const lmCd = id => (G.drivers[id] || {}).code || id;
const lmOpt = k => ((G && G.land && G.land.opt) || {})[k];
isCW = notWhen(lmOn, isCW);
isAR = notWhen(lmOn, isAR);
isCC = notWhen(lmOn, isCC);
isWC = notWhen(lmOn, isWC);
isH2GP = notWhen(lmOn, isH2GP);
isSprintRound = notWhen(lmOn, isSprintRound);

// ---------- colours: as far apart from each other as possible, and never close to the driver's own team colour ----------
function lmLab(hex) {
  const f = i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, r = f(1), g = f(3), b = f(5);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function lmHex(L, C, h) {
  const a = C * Math.cos(h), b = C * Math.sin(h), l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (v.some(x => x < -0.0005 || x > 1.0005)) return null;
  return '#' + v.map(x => { x = clamp(x, 0, 1); x = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; return Math.round(x * 255).toString(16).padStart(2, '0'); }).join('');
}
const lmDist = (a, b) => Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1], a[2] - b[2]);
let LM_CAND = null;
function lmCands() {
  if (LM_CAND) return LM_CAND;
  const out = ['#ffffff'];
  for (const L of [0.52, 0.6, 0.68, 0.76, 0.84, 0.91]) for (const C of [0.07, 0.13, 0.19, 0.25]) for (let h = 0; h < 360; h += 8) { const x = lmHex(L, C, h * Math.PI / 180); if (x) out.push(x); }
  return LM_CAND = out.map(x => [x, lmLab(x)]);
}
// n new colours, each as far as possible from those already used and from the map's own colours
function lmColours(n, used) {
  const far = used.concat(['#1d2744', '#10151f']).map(lmLab), out = [];
  for (let k = 0; k < n; k++) {
    let best = null, bd = -1;
    for (const [x, lab] of lmCands()) { let d = 9; for (const f of far) { const y = lmDist(lab, f); if (y < d) d = y; } if (d > bd) { bd = d; best = [x, lab]; } }
    out.push(best[0]); far.push(best[1]);
  }
  return out;
}
function lmGiveColours(ids) {
  const L = G.land, cs = lmColours(ids.length, Object.values(L.col)).map(x => [x, lmLab(x)]);
  ids.forEach(id => {
    const d = G.drivers[id], e = WK && WK.entries && WK.entries.find(x => x.d.id === id), t = (e && e.t) || (d && G.teams[d.team]), tl = t && /^#[0-9a-f]{6}$/i.test(t.color || '') ? lmLab(t.color) : null;
    const ok = tl ? cs.filter(c => lmDist(c[1], tl) > 0.2) : cs, from = ok.length ? ok : cs.slice().sort((a, b) => lmDist(b[1], tl) - lmDist(a[1], tl)).slice(0, 1);
    const c = pick(from); L.col[id] = c[0]; cs.splice(cs.indexOf(c), 1);
  });
}

// ---------- the map ----------
// N = the odd whole number closest to √(rounds × 10 × 3.2), from 11 to 35; the map has N × N spaces
function lmSize(rounds) { const raw = Math.sqrt(rounds * 10 * 3.2); return clamp(2 * Math.round((raw - 1) / 2) + 1, 11, 35); }
const LM_DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const lmShuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// an island with a ragged coast around the Golden Chest
function lmIsland(want) {
  const key = (q, r) => q + ',' + r, waves = [2, 3, 4, 5, 7].map(k => [k, rnd(0.015, 0.045), rnd(0, 6.283)]), rim = a => waves.reduce((s, w) => s + w[1] * Math.cos(w[0] * a + w[2]), 1);
  const shape = R => { const S = new Set(), n = Math.ceil(R * 1.6) + 2; for (let r = -n; r <= n; r++) for (let q = -2 * n; q <= 2 * n; q++) { const x = (q + r / 2) / 1.3, y = r * 0.8660254; if (Math.hypot(x, y) <= R * rim(Math.atan2(y, x))) S.add(key(q, r)); } return S; };
  let lo = 4, hi = 40; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (shape(m).size < want * 1.06) lo = m; else hi = m; }
  const S = shape(hi), nb = k => { const [q, r] = k.split(',').map(Number); return LM_DIR.map(d => key(q + d[0], r + d[1])).filter(x => S.has(x)); };
  // spaces of the coast are taken away until the size is right, but never so many that a space hangs on by one side
  for (let t = 0; t < 9 && S.size > want; t++) for (const k of lmShuffle([...S].filter(k => nb(k).length < 6))) { if (S.size <= want) break; if (nb(k).every(x => nb(x).length > 3)) S.delete(k); }
  const rows = new Map(), runs = []; S.forEach(k => { const [q, r] = k.split(',').map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(q); });
  [...rows.keys()].sort((a, b) => a - b).forEach(r => rows.get(r).sort((a, b) => a - b).forEach(q => { const l = runs[runs.length - 1]; if (l && l[0] === r && l[1] + l[2] === q) l[2]++; else runs.push([r, q, 1]); }));
  return { runs, ty: '.'.repeat(S.size) };
}
// of all spaces: 4% Swamps, 3% Battle Spaces, 3% Mystery Boxes (never two of a kind side by side), all inside the outermost row, and the Golden Chest in
// the centre
function lmMake(N) {
  const M = lmIsland(N * N), g = lmGeo(M), k = r => Math.round(g.n * r), inside = []; for (let i = 0; i < g.n; i++) if (g.co[i] > 0 && i !== g.mid) inside.push(i);
  let ty; do {   // a Swamp is only put where it leaves no space with three Swamps around it; the flood fill then checks the whole map
    ty = new Array(g.n).fill('.'); ty[g.mid] = 'G'; let left = k(0.04); const wet = i => g.nb[i].reduce((s, x) => s + (ty[x] === '#'), 0);
    for (const i of lmShuffle(inside)) { if (!left) break; if (g.nb[i].every(x => ty[x] === '#' || wet(x) < 2)) { ty[i] = '#'; left--; } }
  } while (!lmValid(g, ty));
  const land = lmShuffle(inside.filter(i => ty[i] === '.')), n = k(0.03); land.slice(0, n).forEach(i => { ty[i] = 'B'; }); land.slice(n, 2 * n).forEach(i => { ty[i] = 'M'; }); lmApart(g, ty, () => true);
  M.ty = ty.join(''); return M;
}
// no two Mystery Boxes and no two Battle Spaces side by side: one that touches another of its kind moves to a plain space that
// touches none (free: can still be entered)
function lmApart(g, ty, free) {
  const spots = lmShuffle([...ty.keys()].filter(i => ty[i] === '.' && g.co[i] > 0 && free(i)));
  for (const t of 'MB') {
    const is = i => ty[i] === t && free(i);
    for (let i = 0; i < g.n; i++) if (is(i) && g.nb[i].some(is)) { ty[i] = '.'; const k = spots.findIndex(j => !g.nb[j].some(is)); if (k >= 0) ty[spots.splice(k, 1)[0]] = t; }
  }
}
// flood fill from the Golden Chest: every space that is no Swamp must be reachable, and none may have Swamps on three sides or more
function lmValid(g, ty) {
  const seen = new Uint8Array(g.n), Q = [g.mid]; seen[g.mid] = 1; let land = 0;
  for (let h = 0; h < Q.length; h++) for (const x of g.nb[Q[h]]) if (!seen[x] && ty[x] !== '#') { seen[x] = 1; Q.push(x); }
  for (let i = 0; i < g.n; i++) if (ty[i] !== '#') { land++; let s = 0; for (const x of g.nb[i]) if (ty[x] === '#') s++; if (s >= 3) return false; }
  return Q.length === land;
}
// positions, neighbours and the distance from the edge (0 = the outermost row) of the cells of a map, worked out once for each map
const LM_GEO = new WeakMap();
function lmGeo(M) {
  let g = LM_GEO.get(M); if (g) return g;
  g = { sq: !M.runs, x: [], y: [], q: [], r: [], nb: [], co: [] }; const ix = new Map(), key = (q, r) => q + ',' + r;
  (M.runs || Array.from({ length: M.n }, (_, r) => [r, 0, M.n])).forEach(([r, q0, n]) => { for (let q = q0; q < q0 + n; q++) { ix.set(key(q, r), g.q.length); g.q.push(q); g.r.push(r); g.x.push(g.sq ? q : q + r / 2); g.y.push(g.sq ? r : r * 0.8660254); } });
  g.n = g.q.length; g.mid = g.sq ? (g.n - 1) / 2 : ix.get('0,0'); g.at = (q, r) => { const i = ix.get(key(q, r)); return i === undefined ? -1 : i; };
  const D = g.sq ? [[0, -1], [1, 0], [0, 1], [-1, 0]] : LM_DIR;
  for (let i = 0; i < g.n; i++) g.nb.push(D.map(d => g.at(g.q[i] + d[0], g.r[i] + d[1])).filter(x => x >= 0));
  g.co = new Array(g.n).fill(-1); let ring = []; for (let i = 0; i < g.n; i++) if (g.sq ? g.q[i] % (M.n - 1) === 0 || g.r[i] % (M.n - 1) === 0 : g.nb[i].length < 6) { g.co[i] = 0; ring.push(i); }
  for (let d = 1; ring.length; d++) { const nx = []; ring.forEach(i => g.nb[i].forEach(j => { if (g.co[j] < 0) { g.co[j] = d; nx.push(j); } })); ring = nx; }
  g.x0 = Math.min(...g.x); g.x1 = Math.max(...g.x); g.y0 = Math.min(...g.y); g.y1 = Math.max(...g.y);
  LM_GEO.set(M, g); return g;
}
// steps between two cells, whatever lies between them
const lmGap = (g, a, b) => { const q = Math.abs(g.q[a] - g.q[b]), r = Math.abs(g.r[a] - g.r[b]); return g.sq ? q + r : Math.max(q, r, Math.abs(g.q[a] - g.q[b] + g.r[a] - g.r[b])); };
// shortest paths from a cell to every other over the cells that pass the test (Infinity: no way there)
function lmBfs(g, from, ok) { const d = new Array(g.n).fill(Infinity), Q = [from]; d[from] = 0; for (let h = 0; h < Q.length; h++) for (const x of g.nb[Q[h]]) if (d[x] === Infinity && ok(x)) { d[x] = d[Q[h]] + 1; Q.push(x); } return d; }

// ---------- the season ----------
function lmInit() {
  if (!lmOn()) return null;
  const L = G.land; if (L && L.year === G.year && !(L.phase === 'new' && L.v < 5)) {
    if (L.phase === 'new' && !L.top) L.top = LM_TOP;
    if (L.v < 5) { const ty = L.map.ty.split(''); lmApart(lmGeo(L.map), ty, i => L.own[i] < 0); L.map.ty = ty.join(''); L.v = 5; }   // a season that began before this rule
    return L;
  }
  const map = lmMake(lmSize(G.cal.length));
  return G.land = { v: 5, top: LM_TOP, year: G.year, opt: Object.assign({ car: 'own' }, G.cr.landOpt || {}), map, own: new Array(map.ty.length).fill(-1), pool: [], col: {}, pos: [], bank: [], b0: [], old: [], line: null, log: [{ r: 0, s: [], m: [], x: [], k: [] }], hist: [], ev: [], order: [], pk: 0, phase: 'new', cur: null, done: 0, fin: null, auto: !!(G.land && G.land.auto) };
}
const lmIx = id => G.land.pool.indexOf(id);
const lmFree = i => G.land.own[i] < 0 && G.land.map.ty[i] !== '#';
// everybody's spaces: on this map (here) or with those kept from earlier maps. S: another moment of the season (see lmShown)
function lmCounts(S = G.land, here = false) { const c = G.land.pool.map((_, p) => here ? 0 : (S.bank || [])[p] || 0); S.own.forEach(o => { if (o >= 0) c[o]++; }); return c; }
const lmHas = id => { const p = lmIx(id); return p < 0 ? 0 : G.land.own.reduce((s, o) => s + (o === p), (G.land.bank || [])[p] || 0); };
const lmSp = n => `${n} space${n === 1 ? '' : 's'}`;
function lmEv(s, id) { const L = G.land; s = s.replace(/\.\.$/, '.'); L.ev.push({ r: L.cur ? L.cur.round : L.done || 1, s, id }); if (L.ev.length > 80) L.ev.shift(); }
const lmLog = () => G.land.log[G.land.log.length - 1];
// the drivers' order: spaces, then the better race results, then who joined first
function lmOrder() {
  const L = G.land, n = lmCounts(), cb = new Map(), cbOf = id => { if (!cb.has(id)) cb.set(id, countback(G, x => x.id === id)); return cb.get(id); };
  return L.pool.map((id, i) => [id, n[i], i]).sort((a, b) => b[1] - a[1] || cbCompare(cbOf(a[0]), cbOf(b[0])) || a[2] - b[2]).map(x => x[0]);
}
// a constructor's total: the land of its two biggest owners. A driver counts for the last team he raced for, also when he misses a race;
// before his first race, for the team that entered him (L.top; a season that began before this rule counts all drivers entered at the latest weekend)
const lmLine = () => G.land.line || Object.fromEntries(Object.values(G.drivers).filter(d => d.team).map(d => [d.id, d.team]));
function lmTeamLine() {
  const L = G.land, h = L.hist[L.hist.length - 1]; if (!L.top) return Object.assign({}, lmLine());
  const o = Object.assign({}, h && h.line, lmLine());
  (G.results || []).forEach(s => { if (s.year == null || s.year === G.year) s.rows.slice().reverse().forEach(x => { if (x.team) o[x.id] = x.team; }); });   // the better place last: it decides if he raced for two teams on one day
  return o;
}
const LM_TOP = 2, lmTop2 = () => G.land.top || 99;
function lmTeamIds(line, val) { const s = {}; Object.entries(line).forEach(([id, t]) => { (s[t] = s[t] || []).push([id, val(id)]); }); Object.keys(s).forEach(t => { s[t] = s[t].sort((x, y) => y[1] - x[1]).filter((x, j) => j < LM_TOP || x[1] > 0); }); return s; }
function lmTeamSum(line, val) { const s = lmTeamIds(line, val), k = lmTop2(); return Object.fromEntries(Object.entries(s).map(([t, a]) => [t, a.slice(0, k).reduce((x, y) => x + y[1], 0)])); }
// the championship totals are the number of spaces: drivers and constructors
function lmSync() {
  const L = lmL(); if (!L || !L.pool.length) return; const n = lmCounts(), of = id => { const p = lmIx(id); return p < 0 ? 0 : n[p]; };
  Object.values(G.drivers).forEach(d => { d.pts = of(d.id); d.dropped = 0; }); const T = lmTeamSum(lmTeamLine(), of); Object.values(G.teams).forEach(t => { t.pts = T[t.id] || 0; });
}
fmtSeasonOrder(G0 => G0 === G && !!lmL(), () => lmOrder());
recomputePoints = (function (prev) { return function (G0) { const r = prev.apply(this, arguments); if (G0 === G) lmSync(); return r; }; })(recomputePoints);
titleClinched = (function (prev) { return function (G0) { return lmOn(G0) ? null : prev.apply(this, arguments); }; })(titleClinched);   // half of a leader's land can change hands in a duel, so nothing is decided before the last round
function lmClaim(p, cell) { G.land.own[cell] = p; G.land.pos[p] = cell; }
function lmJoin(ids) { const L = G.land, nw = ids.filter(id => G.drivers[id] && !L.pool.includes(id)); nw.forEach(id => { L.pool.push(id); L.pos.push(-1); }); if (nw.length) lmGiveColours(nw); }
const lmCoast = () => { const g = lmGeo(G.land.map), a = []; for (let i = 0; i < g.n; i++) if (g.co[i] === 0 && lmFree(i)) a.push(i); return a; };
function lmPick(cell) {   // the driver whose turn it is takes his starting space
  LMV.sel = null; const L = G.land; if (cell >= 0) lmPlace(lmIx(L.order[L.pk]), cell, L.log[0]); L.pk++;
  if (L.pk >= L.order.length) { lmEv(`🏁 All ${L.order.length} drivers have a starting space${L.cur ? ' on the new map' : ''}.`); if (L.cur) L.phase = 'move'; else { L.phase = 'idle'; delete L.pace; } lmSync(); autosave(); }
}
// a starting space is a driver's first space of the season; on a later map it stands for one of those he already has
function lmPlace(p, cell, log) {
  const L = G.land; lmClaim(p, cell); log.s.push([p, cell]);
  if ((L.bank || [])[p] > 0) { L.bank[p]--; (log.k = log.k || []).push([-1, p, 1]); } else if (L.cur) lmPart(L.pool[p], 'Starting space', 1);
}
// every space is taken: a new map of the same size, in the middle of the round. All totals stay as they are
function lmFresh() {
  const L = G.land, C = L.cur, T = lmTurn(), n = lmCounts(), on = new Set(WK && WK.entries ? WK.entries.map(e => e.d.id) : Object.keys(lmLine())); C.q.forEach(x => { if (!x.done) on.add(x.id); });
  L.old = (L.old || []).concat({ map: L.map, b0: L.b0 || [], log: L.log, r: C.round }); L.map = lmMake(lmSize(G.cal.length)); L.own = new Array(L.map.ty.length).fill(-1); L.pos = L.pool.map(() => -1);
  L.bank = n; L.b0 = n.slice(); L.log = [{ r: C.round, s: [], m: [], x: [], k: [] }]; L.order = lmShuffle(L.pool.filter(id => on.has(id))); L.pk = 0; L.phase = 'start'; T.back = [];
  LMV.zoom = 1; LMV.sel = LMV.hi = null; lmEv(`🗺️ Every space is taken. Map ${L.old.length + 1} is drawn; everybody keeps his spaces.`); news(G, `🗺️ The Land Monopoly map is full in Round ${C.round}: a new one is drawn, and everybody keeps his spaces.`); lmSync(); autosave();
}
function lmStartsAuto() { const L = lmL(); if (!L) return; let k = 0; while (L.phase === 'start' && k++ < 200) lmPick(lmAiStart(L.order[L.pk])); }

// ---------- moving ----------
// what a driver can do with one MP. open: free neighbours of his pawn (while there are any, he can only go forward) · branch: his
// pawn is surrounded: the other spaces of his with a free neighbour, where he can put it · edge: all his land is enclosed: the free
// spaces of the outermost row, or any free space once that row is full
function lmMoves(p) {
  const L = G.land, g = lmGeo(L.map), at = L.pos[p], open = at >= 0 ? g.nb[at].filter(lmFree) : [], branch = [], out = (o, b, e) => ({ open: o, branch: b, edge: e });
  if (open.length) return out(open, [], []);
  L.own.forEach((o, i) => { if (o === p && i !== at && g.nb[i].some(lmFree)) branch.push(i); }); if (branch.length) return out([], branch, []);
  const row = lmCoast(); return out([], [], row.length ? row : L.own.map((_, i) => i).filter(lmFree));
}
const lmTurn = () => { const L = lmL(); return L && L.phase === 'move' && L.cur ? L.cur.q[L.cur.qi] || null : null; };
// your own drivers are moved by you, unless you hand a driver over to his engineer
const lmPn = t => t === 'Branching' ? 'Pawn relocated' : t;
const lmMine = id => !!(G && G.player && !G.spectator && ((WK && WK.entries && WK.entries.some(e => e.d.id === id && e.t.id === G.player)) || (G.drivers[id] && G.drivers[id].team === G.player)));
const lmPart = (id, label, v) => { const P = G.land.cur.parts, a = P[id] = P[id] || [], x = a.find(y => y[0] === label && label === 'Branching'); if (x) x[1] += v; else a.push([label, v]); };
function lmLogMove(p, pos, v) { const m = lmLog().m; let x = m[m.length - 1]; if (!x || x[0] !== p || x[2] !== pos) m.push(x = [p, [], pos]); x[1].push(v); }
function lmStep(cell) {   // one MP: on to a free space, or the pawn to another space of his
  const L = G.land, C = L.cur, T = lmTurn(), p = lmIx(T.id), nm = lmNm(T.id), ty = L.map.ty[cell], from = L.pos[p]; T.back = T.back || []; T.left--;
  if (L.own[cell] === p) { L.pos[p] = cell; lmLogMove(p, T.pos, -1 - cell); lmPart(T.id, 'Branching', -1); T.back.push([-1 - cell, from]); T.re = (T.re || 0) + 1; LMV.rel = { id: T.id, cell, map: L.map, t: Date.now() }; return; }
  T.won = (T.won || 0) + 1; LMV.rel = LMV.rel && Date.now() - LMV.rel.t < LM_REL && LMV.rel.id !== T.id ? LMV.rel : null;
  if (lmMoves(p).edge.length) lmEv(`🚧 ${nm}'s land is enclosed: he goes on from ${lmCoast().length ? 'the outermost row' : 'another free space'}.`, T.id);
  lmClaim(p, cell); lmLogMove(p, T.pos, cell); if (ty === '.') T.back.push([cell, from]); else T.back = [];   // a step on to a special space can't be taken back
  if (ty === 'G') { T.left += LM_CHEST; T.n += LM_CHEST; lmPart(T.id, 'Golden Chest', LM_CHEST); lmEv(`🏆 ${nm} reaches the Golden Chest: ${LM_CHEST} more spaces.`, T.id); news(G, `🗺️ ${nm} opens the Golden Chest in the centre of the Land Monopoly map: ${LM_CHEST} extra spaces.`); }
  const rv = 'BM'.includes(ty) ? lmRivals(T.id).length : 0;
  if (ty === 'M' && (Math.random() < 0.5 || rv < 2)) { T.left += LM_BOX; T.n += LM_BOX; lmPart(T.id, 'Mystery Box', LM_BOX); lmEv(`📦 ${nm} opens a Mystery Box: ${LM_BOX} more spaces.`, T.id); }
  else if (ty === 'M' || (ty === 'B' && rv)) { const k = ty === 'M' ? 2 : 1; C.b.push({ id: T.id, k, opp: null, done: false }); lmEv(k > 1 ? `📦 ${nm} opens a Mystery Box: a 1v2 duel.` : `⚔️ ${nm} reaches a Battle Space.`, T.id); lmDuelNext(); }
  else if (ty === 'B') lmEv(`⚔️ ${nm} reaches a Battle Space, but nobody else owns ${LM_MIN} spaces yet: no duel.`, T.id);
}
function lmUndo() {
  const L = G.land, T = lmTurn(); if (!T || !T.back || !T.back.length) return; const p = lmIx(T.id), [v, from] = T.back.pop(), m = lmLog().m, x = m[m.length - 1];
  x[1].pop(); if (!x[1].length) m.pop(); T.left++; L.pos[p] = from; LMV.rel = null; if (v >= 0) { L.own[v] = -1; T.won--; } else { T.re--; const a = L.cur.parts[T.id], b = a.find(y => y[0] === 'Branching'); if (b && ++b[1] === 0) a.splice(a.indexOf(b), 1); }
}
// start the turn of the driver at the head of the queue (a driver new to the season first picks a starting space)
function lmTurnOpen() {
  const L = G.land, T = lmTurn(); if (!T || T.go) return; T.go = 1; let p = lmIx(T.id);
  if (p < 0) { lmJoin([T.id]); p = lmIx(T.id); }
  if (L.pos[p] < 0) { const row = lmCoast().length, c = lmAiStart(T.id); if (c >= 0) { lmPlace(p, c, lmLog()); lmEv(`🚩 ${lmNm(T.id)} joins the map with a starting space${row ? '' : '; the outermost row is full, so it is further in'}.`, T.id); } }
}
// moves left, but no free space on the whole map
const lmFull = T => !!T && T.left > 0 && !G.land.own.some((_, i) => lmFree(i));
function lmTurnEnd() {
  const L = G.land, C = L.cur, T = lmTurn(); if (!T) return;
  if (T.re > 0 && !T.won) lmEv(`↪️ ${lmNm(T.id)} was surrounded: his pawn is relocated to the open border. No new space now, but he goes on from there.`, T.id);
  T.done = true; C.qi++; if (C.qi < C.q.length) lmTurnOpen(); else lmFinishRound(); lmSync(); autosave();
}

// ===================== the AI (the "Complete AI Pathfinding & Decision Logic Specification", version 1.0) =====================
// Everyone at this weekend with the lap time expected of him: the average of five laps on fresh tyres in the weather of the duels.
// The order of these times is the "Pace Rating". It is worked out once a round and kept in cur.pace.
function lmPace() {
  const L = G.land, W = WK && WK.entries && WK.track ? WK : null, s = lmRes(L.done + 1), track = W ? W.track : TRACKS.find(t => s && t.id === s.track) || TRACKS[0], wet = W && W.weather ? W.weather.start || 0 : 0, tyre = wet > 0.62 ? 'W' : wet > 0.22 ? 'I' : 'S';
  const F = W ? W.entries.map(e => ({ d: e.d, t: e.t, setup: e.setup })) : Object.entries(lmLine()).map(([id, t]) => ({ d: G.drivers[id], t: G.teams[t] })).filter(x => x.d && x.t), out = {}, eq = lmOpt('car') === 'eq' && F.length ? F.reduce((a, x) => a + carScore(G, x.t, track), 0) / F.length : null;
  const noise = gauss; gauss = () => 0;   // the expected time: without the chance in every lap
  try { F.forEach(x => { let t = 0; for (let lap = 2; lap <= LM_TL + 1; lap++) t += lapTimeFor(G, { d: x.d, t: x.t, tyre, wear: 0, mode: 'push', setup: x.setup }, track, { lap, wet, laps: LM_TL + 1 }); out[x.d.id] = t / LM_TL + (eq != null ? track.base * 0.0011 * (carScore(G, x.t, track) - eq) : 0); }); } finally { gauss = noise; }
  return out;
}
const lmPaceOf = () => { const L = G.land, C = L.cur || L; return C.pace || (C.pace = lmPace()); };
// place in the Pace Rating (1 = fastest), the number of drivers rated, and whether he is faster than the grid average
function lmRating(id) { const P = lmPaceOf(), v = Object.values(P), me = P[id]; return me == null ? { r: 99, n: v.length || 1, up: false } : { r: 1 + v.filter(x => x < me).length, n: v.length, up: me < v.reduce((a, b) => a + b, 0) / v.length }; }

// ---- 1. the starting space ----
function lmAiStart(id) {
  const L = G.land, g = lmGeo(L.map), R = lmRating(id), taken = L.own.map((o, i) => o >= 0 ? i : -1).filter(i => i >= 0), pawns = L.pos.filter(c => c >= 0);
  let T = lmCoast(); if (!T.length) T = L.own.map((_, i) => i).filter(lmFree); if (!T.length) return -1;
  const clear = T.filter(i => taken.every(j => lmGap(g, i, j) >= 2)); if (clear.length) T = clear;
  const cd = T.map(i => lmGap(g, i, g.mid)), lo = Math.min(...cd), hi = Math.max(...cd), front = R.r <= 6, land = i => L.map.ty[i] !== '#';
  const W = { G: R.r <= Math.ceil(R.n * 0.3) ? 25 : 0, M: 8, B: R.up ? 10 : -5 };
  let best = -1, bs = -Infinity;
  T.forEach((i, k) => {
    let open = 0; for (let j = 0; j < g.n; j++) if (land(j) && lmGap(g, i, j) <= 4) open++;
    const d = lmBfs(g, i, land); let near = 0; for (let j = 0; j < g.n; j++) if (d[j] <= 6 && lmFree(j)) near += W[L.map.ty[j]] || 0;
    const room = pawns.length ? Math.min(...pawns.map(j => lmGap(g, i, j))) * 2.5 : 0, many = front ? 1 : 1.5;   // the midfield puts open land and distance from its rivals first
    let s = -cd[k] + open * many + near + room * many + (front ? 15 * (hi > lo ? (hi - cd[k]) / (hi - lo) : 1) : 0);   // the front-runners the middle of an edge: the short way to the chest
    s += Math.abs(s) * rnd(-0.05, 0.05); if (s > bs) { bs = s; best = i; }
  });
  return best;
}

// ---- 2. the moves ----
// the strategic mode: Gold Rush, Hunter or Expansionist
function lmAiMode(id, toChest) {
  const R = lmRating(id), n = lmCounts(), chest = toChest < Infinity;
  if (chest && toChest <= 10 && R.r <= Math.ceil(R.n / 2)) return 'gold';
  return R.r <= 5 && (!lmFree(lmGeo(G.land.map).mid) || (n[lmIx(id)] || 0) < Math.max(...n)) ? 'hunt' : 'grow';
}
const LM_MODE = { gold: 'Gold Rush', hunt: 'Hunter', grow: 'Expansionist' };
// the best thing to do with the next MP: { cell, u, mode }
function lmAiMove(T) {
  const L = G.land, g = lmGeo(L.map), p = lmIx(T.id), at = L.pos[p], m = lmMoves(p), chest = lmFree(g.mid), D = chest ? lmBfs(g, g.mid, lmFree) : null, way = i => i < 0 ? Infinity : Math.min(...g.nb[i].map(x => D[x]), Infinity) + 1;
  const mode = lmAiMode(T.id, chest ? way(at) : Infinity), n = lmCounts(), left = G.cal.length - L.cur.round + 1; let vB, vM;
  const special = t => {
    if (t === 'B') { if (vB === undefined) { const x = lmAiRivals(T.id)[0]; vB = !x ? 0 : x.p >= 0.6 && x.get >= 4 ? 35 * x.p * (mode === 'hunt' ? 1.5 : 1) : x.p < 0.45 ? -25 : 2; } return vB; }
    if (t === 'M') { if (vM === undefined) { const x = lmAiPair(T.id), w = x ? x.p : 0; vM = 0.5 * 15 + 0.5 * (w * 30 - (1 - w) * 20) + (left <= 4 && n[p] < Math.max(...n) / 2 ? 12 : 0); } return vM; }   // far behind in the last four rounds: a gamble
    return 0;
  };
  // the value of stepping from a cell of his to a free cell, with so many MP left
  const U = (from, to, mp) => {
    const t = L.map.ty[to], sv = special(t), dof = Math.min(3, g.nb[to].filter(lmFree).length);
    const pull = !chest ? 0 : t === 'G' ? 100 : D[to] < way(from) ? (mode === 'gold' ? 18 : 8) : -4;
    const room = dof === 3 ? 6 : dof === 2 ? 4 : dof === 1 ? 1 : mp <= 1 || t === 'G' || sv >= 15 ? 0 : -15;   // a dead end, unless it is the last MP or worth it
    const cut = from >= 0 && g.nb[from].some(x => x !== to && lmFree(x) && !g.nb[x].some(y => y !== to && lmFree(y))) ? 5 : 0;   // a single space left behind that nobody can reach
    return 10 + pull + sv + room - cut;
  };
  let best = null; const say = (cell, u) => { u += Math.random() * 1e-6; if (!best || u > best.u) best = { cell, u, mode }; };
  m.open.forEach(c => say(c, U(at, c, T.left)));
  // branching (only when surrounded): the space of his with the best step after it
  m.branch.forEach(b => say(b, Math.max(...g.nb[b].filter(lmFree).map(c => U(b, c, T.left - 1) - 10))));
  m.edge.forEach(c => say(c, U(-1, c, T.left)));
  return best;
}
// one MP of a driver who is not moved by you; everything is weighed again after every step
function lmAiStep() {
  const T = lmTurn(); if (!T) return false; lmTurnOpen(); if (T.left <= 0) { lmTurnEnd(); return true; }
  if (lmFull(T)) { lmFresh(); return true; }
  const m = lmAiMove(T);
  T.mode = m.mode; lmStep(m.cell); return true;
}

// ---- 3. the rivals in a duel ----
// a driver may challenge anyone at this Grand Prix who owns at least two spaces
function lmRivals(id) { const L = G.land, n = lmCounts(), on = WK && WK.entries ? new Set(WK.entries.map(e => e.d.id)) : new Set(Object.keys(lmLine())); return L.pool.filter((x, i) => x !== id && n[i] >= LM_MIN && on.has(x)); }
const lmHalf = n => Math.floor(n / 2);
// the chance to beat a rival, from the difference between their expected lap times; a little less in an unreliable car
function lmWinP(id, rival) {
  const P = lmPaceOf(), a = P[id], b = P[rival]; if (a == null || b == null) return 0.5;
  const line = lmLine(), rel = Object.values(G.teams).filter(t => Object.values(line).includes(t.id)).map(t => teamRel(G, t)).sort((x, y) => x - y), t = G.teams[line[id]];
  return (t && rel.length > 3 && teamRel(G, t) <= rel[Math.floor(rel.length / 4)] ? 0.95 : 1) / (1 + Math.exp(-2.2 * (b - a)));
}
// every rival for a 1v1 with the gain to be expected, best first
function lmAiRivals(id) {
  const n = lmCounts(), risk = lmHalf(n[lmIx(id)] || 0), top = lmOrder().slice(0, 2);
  return lmRivals(id).map(o => { const w = lmWinP(id, o), get = lmHalf(n[lmIx(o)]); return { id: o, p: w, get, risk, v: w * get * 4 - (1 - w) * risk * 3.5 + (top.includes(o) ? 15 : 0) }; }).sort((a, b) => b.v - a.v);
}
// the best pair for a 1v2
function lmAiPair(id) {
  const A = lmAiRivals(id); let best = null;
  A.forEach((a, i) => A.slice(i + 1).forEach(b => { const w = a.p * b.p * 0.92, v = w * (a.get + b.get) * 4 - (1 - w) * a.risk * 4; if (!best || v > best.v) best = { ids: [a.id, b.id], p: w, v }; }));
  return best;
}

// ---- 4. the spaces a winner takes ----
// half of the loser's spaces, rounded down: half of his land on this map and half of what he keeps from earlier ones. On the map
// never the space his pawn stands on: first those next to the winner's own land; if
// there are none, the one closest to the Golden Chest while it is still there, or the one that splits the loser's largest area
function lmTake(w, l) {
  const L = G.land, g = lmGeo(L.map), W = lmIx(w), P = lmIx(l), pawn = L.pos[P], out = []; let his = L.own.map((o, i) => o === P ? i : -1).filter(i => i >= 0); const B = L.bank = L.bank || [], n = lmHalf(his.length), kept = lmHalf(his.length + (B[P] || 0)) - n;
  for (let k = 0; k < n; k++) {
    const can = his.filter(i => i !== pawn), by = f => can.reduce((a, i) => { const v = f(i); return !a || v > a[1] ? [i, v] : a; }, null)[0], next = i => g.nb[i].filter(x => L.own[x] === W).length;
    const c = can.some(next) ? by(next) : lmFree(g.mid) ? by(i => -lmGap(g, i, g.mid)) : lmSplit(g, his, pawn) ?? by(i => -Math.min(99, ...L.own.map((o, j) => o === W ? lmGap(g, i, j) : 99)));
    L.own[c] = W; out.push(c); his = his.filter(i => i !== c);
  }
  if (out.length) lmLog().x.push([W, out]);
  if (kept) { B[P] -= kept; B[W] = (B[W] || 0) + kept; const g0 = lmLog(); (g0.k = g0.k || []).push([W, P, kept]); }
  return out.length + kept;
}
// the space whose loss breaks the largest connected area into the most even pieces (none: null)
function lmSplit(g, his, pawn) {
  const parts = set => { const left = new Set(set), out = []; while (left.size) { const [s] = left, Q = [s]; left.delete(s); for (let h = 0; h < Q.length; h++) g.nb[Q[h]].forEach(x => { if (left.delete(x)) Q.push(x); }); out.push(Q); } return out.sort((a, b) => b.length - a.length); };
  const big = parts(his)[0] || []; let best = null, bs = 0;
  big.forEach(i => { if (i === pawn) return; const q = parts(big.filter(x => x !== i)); if (q.length > 1) { const s = big.length - q[0].length; if (s > bs) { bs = s; best = i; } } });
  return best;
}

// ===================== a round is settled: the awards, the moves, the duels =====================
// MP by place in the classification; a retired car gets 1, whatever its place. Drivers who shared a car
// share its MP (at least 1 each); a driver with two cars in the results counts once, with his best place
function lmAwards(rows) {
  const N = Math.max(0, ...rows.map(r => r.pos || 0)), by = new Map(), seen = new Set(), out = [];
  rows.filter(r => r.pos >= 1).sort((a, b) => a.pos - b.pos).forEach(r => { if (seen.has(r.id)) return; seen.add(r.id); if (!by.has(r.pos)) by.set(r.pos, []); by.get(r.pos).push(r); });
  by.forEach((R, pos) => { const n = R[0].out ? 1 : lmPay(pos, N), k = R.length; R.forEach((r, i) => out.push({ id: r.id, pos, n: Math.max(1, Math.floor(n / k) + (i < n % k ? 1 : 0)), sh: k > 1 })); });
  return out;
}
const lmRes = round => (G.results || []).find(r => r.round === round && r.year === G.year) || (G.results || [])[round - 1] || null;
const lmPending = () => { const L = lmL(); return !!(L && (L.cur || (G.results || []).length > L.done)); };
function lmOpenRound() {   // the race result is final from here on
  const L = lmL(); if (!L || L.cur || (G.results || []).length <= L.done) return;
  try { e15Pending(); } catch (e) { }
  lmStartsAuto();
  const round = L.done + 1, s = lmRes(round), aw = lmAwards(s ? s.rows : []);
  L.cur = { round, before: Object.fromEntries(lmCounts().map((n, i) => [L.pool[i], n])), aw: aw.map(x => [x.id, x.pos, x.n]), q: aw.map(x => ({ id: x.id, pos: x.pos, n: x.n, left: x.n })), qi: 0, b: [], bi: 0, parts: {} };
  L.log.push({ r: round, s: [], m: [], x: [], k: [] });
  aw.forEach(x => lmPart(x.id, `P${x.pos}${x.sh ? ' (shared car)' : ''}`, x.n));
  L.phase = 'move'; if (L.cur.q.length) lmTurnOpen(); else lmFinishRound();
}
// ---------- duels ----------
// a duel interrupts the move of the driver who set it off; he goes on with the MP he has left
const lmDuel = () => { const L = lmL(); return L && L.phase === 'battle' && L.cur ? L.cur.b[L.cur.bi] || null : null; };
function lmDuelNext() {
  const L = G.land, C = L.cur, b = C.b[C.bi], T = C.q[C.qi];
  if (!b) { L.phase = 'move'; if (!T) lmFinishRound(); else if (T.left <= 0) lmTurnEnd(); return; }
  L.phase = 'battle'; const rv = lmRivals(b.id).length;
  if (!b.opp && rv < b.k) { if (!rv) { b.done = b.void = true; lmEv(`⚔️ ${lmNm(b.id)}'s duel is off: there is nobody to race.`, b.id); C.bi++; return lmDuelNext(); } b.k = rv; }
  if (!b.opp && (!lmMine(b.id) || (T && T.ai))) lmRivalsAI(b);
}
function lmRivalsAI(b) { const x = b.k > 1 ? lmAiPair(b.id) : null; lmRivalsSet(b, x ? x.ids : lmAiRivals(b.id).slice(0, b.k).map(y => y.id)); }
function lmRivalsSet(b, ids) { b.opp = ids; lmEv(`⚔️ ${lmNm(b.id)} challenges ${ids.map(lmNm).join(' and ')}.`, b.id); }
// rows: the duel's classification, winner first ({ id, avg, … })
function lmDuelSettle(rows) {
  const L = G.land, C = L.cur, b = C.b[C.bi], w = rows[0].id; b.res = rows; b.w = w; b.take = {};
  rows.slice(1).forEach(r => { const n = lmTake(w, r.id); b.take[r.id] = n; lmPart(w, `Duel won against ${lmCd(r.id)}`, n); lmPart(r.id, `Duel lost to ${lmCd(w)}`, -n); });
  b.done = true; const all = Object.values(b.take).reduce((s, x) => s + x, 0), t = `${lmNm(w)} beats ${rows.slice(1).map(r => lmNm(r.id)).join(' and ')} and takes ${lmSp(all)}`;
  lmEv(`🏁 ${t}.`, w); if (all >= 8) news(G, `🗺️ Land Monopoly: ${t} in ${b.k === 1 ? 'a 1v1' : 'a Mystery Box'} duel.`);
  C.bi++; lmDuelNext(); lmSync(); autosave();
}
// a duel without cars, for a round that has to be settled after its weekend is gone
function lmDuelDry(b) { const P = lmPaceOf(); return [b.id].concat(b.opp).map(id => ({ id, v: (P[id] || 90) + gauss() * 0.15 })).sort((x, y) => x.v - y.v).map(x => ({ id: x.id, avg: null, dry: 1 })); }
function lmFinishRound() {
  const L = G.land, C = L.cur, now = lmCounts(), s = lmRes(C.round), last = C.round >= G.cal.length;
  const rows = L.pool.map((id, i) => ({ id, before: C.before[id] || 0, after: now[i], parts: C.parts[id] || [] }));
  L.hist.push({ round: C.round, track: s ? s.track : null, aw: C.aw, rows, line: lmTeamLine(), duels: C.b.filter(b => !b.void).map(b => ({ id: b.id, k: b.k, opp: b.opp, w: b.w, take: b.take, res: b.res })) });
  L.done = C.round; L.cur = null; L.phase = last ? 'over' : 'idle';
  if (s) { const dl = new Map(rows.map(r => [r.id, r.after - r.before])); s.rows.forEach(r => { const v = r.sharedPart && s.rows.some(x => x !== r && x.id === r.id) ? 0 : dl.get(r.id) || 0; r.pts = v; const d = G.drivers[r.id]; if (d && d.res && d.res.length) d.res[d.res.length - 1] = v; }); }
  lmSync();
  if (last) {
    L.fin = lmOrder(); L.names = Object.fromEntries(L.pool.map(id => { const r = s && s.rows.find(x => x.id === id), t = G.teams[(G.drivers[id] || {}).team || (r && r.team) || (G.drivers[id] || {}).hteam]; return [id, [lmNm(id), t ? t.name : '—']]; }));
    const n = lmHas(L.fin[0]), t = standingsTeams(G)[0]; lmEv(`👑 ${lmNm(L.fin[0])} owns the most spaces (${n}) and is the ${G.year} world champion.`, L.fin[0]); if (t) lmEv(`🏭 ${t.name} is the constructors' champion with ${lmSp(t.pts)}.`); news(G, `👑 ${lmNm(L.fin[0])} wins the ${G.year} Land Monopoly World Championship with ${lmSp(n)}.`);
  } else { const o = lmOrder(); lmEv(`📋 After Round ${L.done}: ${o.slice(0, 3).map(id => `${lmNm(id)} ${lmHas(id)}`).join(', ')}.`); }
  autosave();
}
// settle everything that is still open without asking: used when a round is skipped, simulated in the background or left behind
function lmAuto(real) {
  const L = lmL(); if (!L) return; let k = 0; lmStartsAuto();
  while (lmPending() && k++ < 4000) {
    if (L.phase === 'start') { lmStartsAuto(); continue; }
    if (!L.cur) { lmOpenRound(); continue; }
    if (L.phase === 'move') { if (!lmTurn()) lmFinishRound(); else lmAiStep(); continue; }
    const b = lmDuel(); if (!b) { lmDuelNext(); continue; } if (!b.opp) lmRivalsAI(b);
    if (!(real && WK && WK.lm && WK.stage === 'results' && lmDuelRun(true))) lmDuelSettle(lmDuelDry(b));
  }
}

// ---------- the season planner ----------
PLAN_FMT.push({ k: 'lm', ic: 'map', name: 'Land Monopoly', text: 'Results win land on a map. The biggest owner is champion.', a: 'lmtog', when: () => G.timeline, init: () => { if (SPRP.lm == null) { SPRP.lm = !!(G.cr && G.cr.land === G.year); SPRP.lmo = { car: (G.cr && G.cr.landOpt && G.cr.landOpt.car) || 'own' }; } },
  lock: 'While Land Monopoly is on every round is a standard weekend, and the other formats are off.', more: () => `${lmRules()}<h4>Cars in a duel</h4>${pgSeg([['own', 'Their own cars'], ['eq', 'Equal cars']], SPRP.lmo.car, 'lmopt', 'v', { k: 'car' })}` });
const lmConsRule = () => G.land && !G.land.top ? 'A constructor scores the spaces of all drivers it entered at the latest race.' : `A constructor scores the spaces of its ${LM_TOP === 2 ? 'two' : LM_TOP} biggest owners. A driver counts for the last team he raced for, also when he misses a race.`;
function lmRules() {
  const s = lmRes(G.round), n = s && s.rows && s.year === G.year ? Math.max(...s.rows.map(r => r.pos || 0)) : clamp(Object.values(G.drivers).filter(d => d.team).length, 5, 26), N = lmSize(G.cal.length), li = [`The map has ${N} × ${N} = ${N * N} hexagonal spaces for ${G.cal.length} rounds. Everyone gets a colour of his own and picks a starting space on the outermost row before Round 1.`, `After each Grand Prix every driver gets moves, in finishing order: 1 for the last group of positions, and 1 more for every five positions further up. With ${n} drivers, ${lmPayText(n)}. Retired drivers always get 1.`, `One move takes a driver to a neighbouring space nobody owns, and it is his. He can't go back to a space he owns.`, `<b>Surrounded</b>: only when no space next to his pawn is free, 1 move relocates it to another space of his at the open border. That claims nothing, but he goes on from there, also after the next race.`, `If all his land is enclosed, he goes on from any free space on the outermost row, or anywhere once that row is full.`, `<b>Map full</b>: a new map is drawn at once. Everybody keeps his spaces and picks a new starting space, which adds nothing to his total.`, `<b>New driver</b> during the season: after his first race he gets a starting space on the outermost row, or on any free space once that row is full.`, `<b>Swamp</b>: nobody can enter.`, `<b>1v1 Battle Space</b>: challenge any driver who owns at least ${LM_MIN} spaces to a duel (out lap + ${LM_TL} timed laps, best average wins; level averages: the fastest lap, then the challenged driver). The winner takes half of the loser's spaces, those from earlier maps included.`, `<b>Mystery Box</b>: ${LM_BOX} more moves, or a 1v2 duel against two drivers of your choice. The winner takes half of the spaces of both losers.`, `<b>Golden Chest</b> in the centre: ${LM_CHEST} more moves for the first driver there.`, `Whoever owns the most spaces after the last round is world champion. ${lmConsRule()}`];
  return `<ul class="lm-rules">${li.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
const lmPlanOff = () => { SPRP.ld = false; SPRP.hr = false; SPRP.tb = false; };
A.lmtog = () => { SPRP.lm = !SPRP.lm; if (SPRP.lm) { lmPlanOff(); sprClearAll(); } render(); };
A.lmopt = el => { SPRP.lmo[el.dataset.k] = el.dataset.v; render(); };
['ldtog', 'hrtog', 'tbtog'].forEach(a => { A[a] = (function (prev) { return function () { prev.apply(this, arguments); if ((SPRP.ld || SPRP.hr || SPRP.tb) && SPRP.lm) { SPRP.lm = false; render(); } }; })(A[a]); });
fmtPlannerBlock('lm', '🗺️ Land Monopoly is on: every round is a standard weekend');
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.lm; if (on) lmPlanOff();
  const o = SPRP.lmo, r = prev.apply(this, arguments);
  G.cr = G.cr || {};
  if (on) { G.cr.land = G.year; G.cr.landOpt = { car: o.car }; ['ladder', 'bg', 'tb'].forEach(k => { if (G.cr[k] === G.year) delete G.cr[k]; }); ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => G.cr[k] = []); G.sprPlanY = G.year; lmInit(); lmView(); if (VIEW === 'hq') TAB = 'land'; }   // the season opens on the blank map
  else if (G.cr.land === G.year) delete G.cr.land;
  SPRP.lm = null; autosave(); if (on) render(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function () { if (lmOn()) return { k: 'lm', ic: '🗺️', s: 'LAND', l: 'Land Monopoly · every driver moves on the map after the race' }; return prev.apply(this, arguments); }; })(rdFmt);
fmtWholeSeason(lmOn, 'Land Monopoly');

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  if (lmL() && lmPending()) lmAuto(true);   // a round left behind is settled before the next one begins
  const r = prev.apply(this, arguments);
  if (WK && lmOn()) {
    const L = lmInit(); WK.lm = { r: G.round, open: 0, cur: null }; L.line = Object.fromEntries(WK.entries.map(e => [e.d.id, e.t.id]));
    if (L.phase === 'new') { lmJoin(WK.entries.map(e => e.d.id)); L.order = L.pool.slice().sort(() => Math.random() - 0.5); L.pk = 0; L.phase = 'start'; }
    if (L.phase === 'start') { WK.lm.open = 1; lmView(); }
    lmSync(); render();
  }
  return r;
}; })(startWeekend);
// nobody drives before the starting spaces are taken (the skip buttons fill in the rest)
['autorace', 'skipgp', 'startrace', 'runfp', 'skipfp', 'toquali'].forEach(a => { A[a] = (function (prev) { return function () { const L = WK && WK.lm && lmL(); if (L && L.phase === 'start') { lmStartsAuto(); WK.lm.open = 0; } return prev.apply(this, arguments); }; })(A[a]); });
applyRaceResult = (function (prev) { return function (G0, race, wk) { const out = prev.apply(this, arguments); if (G0 === G && wk && wk.lm) lmSync(); return out; }; })(applyRaceResult);
// Continue on the results page opens the map; without a click (a round run in the background) everything is settled at once
const lmGate = prev => function (el) {
  const L = WK && WK.lm && WK.stage === 'results' ? lmL() : null;
  if (L && lmPending()) {
    if (el && el.dataset) { if (!L.cur) { lmView(); lmOpenRound(); } WK.lm.open = 1; render(); window.scrollTo(0, 0); return; }
    lmAuto(true);
  }
  if (L) lmView();   // the land page opens on the whole map
  return prev.apply(this, arguments);
};
A.tohq = lmGate(A.tohq);
A.endseason = (function (prev) { return function () { if (lmL() && lmPending()) lmAuto(false); return prev.apply(this, arguments); }; })(A.endseason);   // the season can't close on an open round
A.endseason = lmGate(A.endseason);

// ---------- the duel on the track ----------
let LM_GP = null;   // the Grand Prix, put back after a duel
A.startrace = (function (prev) { return function () {
  const W = WK && WK.lm, b = W && W.cur === 'duel' ? lmDuel() : null; if (!b || !b.opp) return prev.apply(this, arguments);
  const keep = WK.grid; WK.grid = [b.id].concat(b.opp).map(id => WK.entries.find(e => e.d.id === id)).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak'; WK.salt = 'duel' + lmL().cur.bi;
  try { return prev.apply(this, arguments); } finally { WK.grid = keep; delete WK.salt; }
}; })(A.startrace);
hxChain('raceInit', race => {
  const W = WK && WK.lm; if (!W || race.wk !== WK || race.sprint || !lmL()) return;
  if (W.cur !== 'duel') { race.lm = {}; DK._fmt = race; race.msg(`🗺️ Land Monopoly · on the map after the race: ${lmPayText(race.cars.length)}; retired cars get 1.`, true); return; }
  const b = lmDuel(), n = race.cars.length, cs = race.cars.map(c => carScore(G, c.t, race.track));
  race.laps = LM_TL + 1; race.short = true; race.rules = Object.assign({}, race.rules, { twoCompound: false, sc: false, vsc: false });   // no pit stops, no Safety Car: it is about the average of five laps
  race.lm = { duel: [b.id].concat(b.opp), k: b.k, no: lmL().cur.bi, eq: lmOpt('car') === 'eq' ? cs.reduce((s, x) => s + x, 0) / Math.max(1, n) : null };
  fmtNoDns(race);
  race.cars.forEach((c, i) => { if (race.wet <= 0.22) { c.tyre = 'S'; c.used = new Set(['S']); } c.wear = 0; c.pitT = i * race.track.base / n; });   // released one after another: nobody spoils a rival's laps, and everyone has the same out lap
  race.msg(`⚔️ Land Monopoly · ${b.k === 1 ? '1v1 Battle Space' : 'Mystery Box'} duel · ${race.lm.duel.map(lmCd).join(' v ')} · an out lap and ${LM_TL} timed laps, the best average wins${race.lm.eq != null ? ' · equal cars' : ''}. The winner takes half of the ${b.k === 1 ? "loser's spaces" : 'spaces of both losers'}.`, true);
});
const _lm_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c) { const lt = _lm_lapTime.apply(this, arguments); return this.lm && this.lm.eq != null ? lt + (this.track.base || 90) * 0.0011 * (carScore(this.G, c.t, this.track) - this.lm.eq) : lt; };
fmtAllLaps(r => r.lm && r.lm.duel);
const _lm_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why, flag) { return _lm_retire.call(this, c, this.short && why === 'Out of fuel' ? 'Fuel system' : why, flag); };   // nobody runs dry in six laps
const _lm_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c) { if (this.lm && this.lm.duel && !wcEmergency(this, c)) { c.pitReq = null; return; } return _lm_doPit.apply(this, arguments); };
const _lm_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (this.lm && this.lm.duel && !wcEmergency(this, c)) return null; return _lm_aiPit.apply(this, arguments); };
// most counting laps first (a retired car has fewer, so it loses), then the best average, then the fastest lap, both to the thousandth as
// they are shown. Still level: the driver who was challenged is ahead of the challenger, the one he chose first ahead of the other
const lmStat = (R, c) => { const s = cwStat(R, c), ms = v => v == null ? v : Math.round(v * 1000) / 1000; return Object.assign(s, { avg: ms(s.avg), best: ms(s.best) }); };
const lmRank = R => { const at = c => R.lm.duel.indexOf(c.d.id) || 99; return fmtRank(R, lmStat, (a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || at(a) - at(b)); };
const lmDuelRows = R => lmRank(R).map(({ c, s }) => ({ id: c.d.id, avg: s.avg, cnt: s.valid, out: c.out || null, tl: s.laps.map(x => Math.round(x.t * 1000) / 1000), del: s.laps.map(x => x.del ? 1 : 0) }));
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.lm;
  if (!R || R.sprint || !R.lm || !W) return prev.apply(this, arguments);
  if (!R.lm.duel) { LM_GP = R; return prev.apply(this, arguments); }
  cancelAnimationFrame(raf);
  const b = lmDuel(); W.cur = null; RACE = LM_GP && LM_GP.wk === WK ? LM_GP : null; WK.stage = 'results'; W.open = 1;
  if (b && b.opp && !b.done) lmDuelSettle(lmDuelRows(R));
  if (!LMV.batch) { autosave(); render(); window.scrollTo(0, 0); }
}; })(finishRace);
// run the duel that is next: on the track, or straight to its result
function lmDuelRun(sim) {
  const b = lmDuel(); if (!b || !b.opp || !WK || !WK.lm) return false; WK.lm.cur = 'duel';
  if (!sim) { A.startrace(); return true; }
  const was = LMV.batch; LMV.batch = true; try { A.startrace(true); if (!RACE || !RACE.lm || !RACE.lm.duel) return false; raceToFlag(); } finally { LMV.batch = was; WK.lm.cur = null; }
  return !!b.done;
}

// ---------- the map on screen ----------
// LMV: how the map is shown (not saved): zoom, the driver whose land stands out, the moment shown (at: a place in lmStops), the
// map drawn on screen, the driver whose whole turn is being played (run), the pawn that has just moved (mv)
const LMV = { map: null, zoom: 1, hi: null, at: null, run: null, mv: null, t: null, batch: false, sel: null, shown: 0 };
function lmView() { LMV.hi = null; LMV.at = null; LMV.run = null; LMV.zoom = 1; }
const LM_U = 20, LM_K = 0.82, LM_DROP = 6, LM_Z = 5;   // width of a space, how much the view is tilted, thickness of the map, height of a pawn
const lmF = v => Math.round(v * 100) / 100;
const lmTop = 18;   // room above the first row for a pawn
const lmXY = (g, i) => [lmF((g.x[i] - g.x0 + 1) * LM_U), lmF((g.y[i] - g.y0) * LM_U * LM_K + lmTop)];
// the outline of a space: a square, or a hexagon. h: from the middle to the lowest point · k: to the lower corners at the sides
const lmShape = g => { const h = g.sq ? LM_U * LM_K / 2 : LM_U / Math.sqrt(3) * LM_K, k = g.sq ? h : h / 2, p = (z, d = '') => g.sq ? `M-10-${lmF(k + z)}H10V${lmF(k - z)}H-10Z` : `M0-${lmF(h + z)}L10-${lmF(k + z)}V${lmF(k - z)}L0 ${lmF(h - z)}L-10 ${lmF(k - z)}V-${lmF(k + z)}Z`; return { h: lmF(h), k: lmF(k), top: p }; };
// all maps of the season, the one in use last
const lmMaps = () => { const L = G.land; return (L.old || []).concat({ map: L.map, b0: L.b0 || [], log: L.log, r: null }); };
// owners, pawns and bank of a map after a round, from its log
function lmOwnAt(round, M = lmMaps().pop()) {
  const L = G.land, own = new Array(M.map.ty.length).fill(-1), pos = new Array(L.pool.length).fill(-1), bank = M.b0.slice();
  M.log.filter(x => x.r <= round).forEach(x => { x.s.forEach(([p, c]) => { own[c] = p; pos[p] = c; }); x.m.forEach(([p, cs]) => cs.forEach(c => { if (c < 0) pos[p] = -1 - c; else { own[c] = p; pos[p] = c; } })); x.x.forEach(([w, cs]) => cs.forEach(c => { own[c] = w; })); (x.k || []).forEach(([w, p, n]) => { bank[p] -= n; if (w >= 0) bank[w] = (bank[w] || 0) + n; }); });
  return { own, pos, bank, map: M.map };
}
// the moments that can be shown: the starting spaces, the end of every round, and every map at the moment it was full
function lmStops() {
  const L = G.land, out = []; let from = 0;
  lmMaps().forEach((M, i) => { for (let r = from; r <= (M.r == null ? L.done : M.r - 1); r++) out.push({ M, r, end: r, t: r ? `After Round ${r}` : 'Starting spaces' }); if (M.r != null) { out.push({ M, r: M.r, t: `Map ${i + 1} full · Round ${M.r}` }); from = M.r; } });
  return out;
}
// the moment chosen on the land page (null: now)
const lmStop = () => { if (LMV.at == null || G.land.cur) return null; const S = lmStops(); return LMV.at < S.length - 1 ? S[LMV.at] : null; };
const lmShown = () => { const L = G.land, x = lmStop(); return x ? lmOwnAt(x.r, x.M) : L; };
const LM_ART = {
  '#': `<path class="lm-ink" d="M-6.2-1.4c1.6-1.7 3-1.7 4.4 0s2.8 1.7 4.4 0M-3.4 2.6c1.6-1.6 3-1.6 4.4 0s2.8 1.6 4.4 0M1.4-4.2c1.2-1.1 2.3-1.1 3.4 0"/>`,
  B: `<g class="lm-sw"><path d="M-6 3.6L4.2-7.4 5.8-8 5.4-6.4-4.8 4.6M6 3.6L-4.2-7.4-5.8-8-5.4-6.4 4.8 4.6"/><path class="g" d="M-6.8.6l3.6 3.4M6.8.6L3.2 4M-5.4 3l-1.8 2M5.4 3l1.8 2"/></g>`,
  M: `<g><path fill="#7d4a45" d="M-6.4-6V1L0 4.4V-2.4Z"/><path fill="#5a3336" d="M6.4-6V1L0 4.4V-2.4Z"/><path fill="#e9ecf5" d="M0-9.6L6.4-6 0-2.4-6.4-6Z"/><text class="lm-q" x="-3.3" y="1.6">?</text><text class="lm-q" x="3.3" y="1.6">?</text></g>`,
  G: `<g><path fill="#8a4b16" d="M-7-3.4h14V4.2h-14Z"/><path fill="#b4661f" d="M-7-3.4C-7-7.6-4.6-9 0-9s7 1.4 7 5.6Z"/><path fill="#ffe08a" d="M-7-4.2h14v1.6h-14ZM-7.4 3.4h14.8v1.4h-14.8ZM-4.8-8.2h1.5V4.4h-1.5ZM3.3-8.2h1.5V4.4H3.3Z"/><path fill="#fff6cf" stroke="#7a3f10" stroke-width=".6" d="M-1.7-4.8h3.4v3.6h-3.4Z"/></g>` };
// o: mini (the small map on the HQ home page) · opt: the cells that can be clicked
function lmSvg(o = {}) {
  const L = G.land, S = lmShown(), g = lmGeo(LMV.map = S.map), F = lmShape(g), { h, k } = F, W = lmF((g.x1 - g.x0 + 2) * LM_U), H = lmF((g.y1 - g.y0) * LM_U * LM_K + lmTop + h + LM_DROP + 4);
  let side = '', tiles = '', art = ''; const drop = (x0, y0, x1, y1) => { side += `M${lmF(x0)} ${lmF(y0)}L${lmF(x1)} ${lmF(y1)}v${LM_DROP}L${lmF(x0)} ${lmF(y0 + LM_DROP)}Z`; };
  for (let i = 0; i < g.n; i++) {
    const [x, y] = lmXY(g, i), q = g.q[i], r = g.r[i], gone = (a, b) => g.at(a, b) < 0;   // the front edge of the map, where no space follows
    if (g.sq) { if (gone(q, r + 1)) drop(x - 10, y + k, x + 10, y + k); } else { if (gone(q - 1, r + 1)) drop(x - 10, y + k, x, y + h); if (gone(q, r + 1)) drop(x, y + h, x + 10, y + k); }
    const [c, st] = lmTileSt(i, S.own);
    tiles += `<use href="#lmhx" x="${x}" y="${y}" class="${c}"${o.mini ? '' : ` id="lt${i}" data-lm="${i}"`}${st ? ` style="fill:${st}"` : ''}/>`;
    const t = S.map.ty[i]; if (t !== '.') art += `<g class="lma${S.own[i] >= 0 ? ' own' : ''}"${o.mini ? '' : ` id="la${i}"`} transform="translate(${x} ${y})">${LM_ART[t]}</g>`;
  }
  return `<svg ${o.mini ? 'class="lm-svg mini"' : 'id="lmsvg" class="lm-svg"'} viewBox="0 0 ${W} ${H}" role="img" aria-label="The Land Monopoly map"><defs><path id="lmhx" d="${F.top(0)}"/></defs><path class="lm-side0" d="${side}"/><g>${tiles}</g><g class="lm-art">${art}</g><g ${o.mini ? '' : 'id="lmpawn"'}>${lmPawns(S.pos, o.mini)}</g></svg>`;
}
// class and colour of a space
function lmTileSt(i, own) {
  const L = G.land, t = LMV.map.ty[i], p = own[i]; if (p >= 0) return ['lmt own' + (LMV.hi && L.pool[p] !== LMV.hi ? ' dim' : '') + (LMV.br && LMV.br.has(i) ? ' br' : ''), L.col[L.pool[p]]];
  return ['lmt ' + ({ '#': 'sw', B: 'bt', M: 'my', G: 'gd' }[t] || '') + (L.phase === 'start' || L.phase === 'new' ? lmGeo(LMV.map).co[i] === 0 && t === '.' ? ' co' : '' : '') + (LMV.opt && LMV.opt.has(i) ? ' op' : '') + (LMV.sel === i ? ' sel' : ''), LMV.sel === i && L.phase === 'start' ? L.col[L.order[L.pk]] : ''];
}
// the drivers: a raised tile in their colour with their code
function lmPawns(pos, mini) {
  const L = G.land, g = lmGeo(LMV.map), T = lmTurn(), F = lmShape(g), { h, k } = F, z = LM_Z, mv = mini ? null : LMV.mv; if (!mini) LMV.mv = null;
  return L.pool.map((id, p) => [id, p, pos[p]]).filter(x => x[2] >= 0).sort((a, b) => g.y[a[2]] - g.y[b[2]]).map(([id, p, c]) => {
    const [x, y] = lmXY(g, c), col = L.col[id], on = T && T.id === id;
    return `<g class="lmp ${on ? 'on' : ''} ${LMV.hi && LMV.hi !== id ? 'dim' : ''}" transform="translate(${x} ${y})"${mini ? '' : ` data-lm="${c}"`}><g${mv === id ? ' class="mv"' : ''}><path fill="${col}" d="M-10-${lmF(k + z)}V${k}L0 ${h}L10 ${k}V-${lmF(k + z)}Z"/><path fill="#0E1116" opacity=".38" d="M-10 ${lmF(k - z)}V${k}L0 ${h}L10 ${k}V${lmF(k - z)}L0 ${lmF(h - z)}Z"/><path class="top" fill="${col}" d="${F.top(z)}"/>${mini ? '' : `<text y="${lmF(3.3 - z)}" style="fill:${dkInk(col)}">${esc(lmCd(id))}</text>`}</g></g>`;
  }).join('');
}
// redraw only what changed
function lmPaint() {
  const svg = document.getElementById('lmsvg'), L = lmL(); if (!svg || !L) return;
  if (LMV.map !== L.map) { render(); return true; }   // a new map
  lmOptions(); const S = lmShown();
  for (let i = 0; i < S.own.length; i++) { const e = document.getElementById('lt' + i); if (!e) continue; const [c, st] = lmTileSt(i, S.own); if (e.getAttribute('class') !== c) e.setAttribute('class', c); if ((e._st || '') !== st || (e._st === undefined && st)) { e.style.fill = st; e._st = st; } const a = L.map.ty[i] !== '.' && document.getElementById('la' + i); if (a) a.setAttribute('class', 'lma' + (S.own[i] >= 0 ? ' own' : '')); }
  document.getElementById('lmpawn').innerHTML = lmPawns(S.pos); lmRelTip();
  const sd = document.getElementById('lmside'), ft = document.getElementById('lmfoot'), tt = document.getElementById('lmttl'); if (tt) setHtml(tt, lmTitle()); if (sd) setHtml(sd, lmSide()); if (ft) setHtml(ft, lmFoot());
}
// what your driver can do now: the spaces he can take, and the spaces of his he can put his pawn on
function lmOptions() {
  const L = lmL(); LMV.opt = LMV.br = null; if (!L || !WK || !WK.lm || !WK.lm.open) return;
  if (L.phase === 'start' && lmMine(L.order[L.pk])) LMV.opt = new Set(lmCoast());
  const T = lmTurn(); if (T && lmMine(T.id) && !T.ai && T.left > 0) { const m = lmMoves(lmIx(T.id)); LMV.opt = new Set(m.open.concat(m.edge)); LMV.br = new Set(m.branch); }
}
// one pick or one move of a driver who is not moved by you; after his last move the next driver is up. false: it is your turn
function lmPlayOne() {
  const L = lmL(); if (!L) return false;
  if (L.phase === 'start') { const id = L.order[L.pk]; if (lmMine(id)) return false; lmPick(lmAiStart(id)); LMV.mv = id; return true; }
  const T = lmTurn(); if (!T || (lmMine(T.id) && !T.ai)) return false;
  lmAiStep(); LMV.mv = T.id; if (lmTurn() === T && T.left <= 0) lmTurnEnd(); return true;
}
// show what has changed. wait: the pause before the next automatic step
function lmShow(wait) {
  const L = lmL(), T = lmTurn(); clearTimeout(LMV.t); LMV.t = null;
  if (L.phase !== 'start' && L.phase !== 'move') { LMV.run = null; return render(); }   // a duel, or the end of the round
  if (T && LMV.run !== T.id) LMV.run = null;
  if (T && lmMine(T.id) && !T.ai && lmFull(T)) lmFresh();
  if (lmPaint()) return; lmFocus(); lmNear(); if (LMV.rel) lmRelTip(); if (L.auto || LMV.run) LMV.t = setTimeout(lmTick, wait);
}
// the automatic play: everything until it is your turn (Auto play), or the rest of one driver's turn (Whole turn)
function lmTick() {
  clearTimeout(LMV.t); LMV.t = null; const L = lmL(); if (!L || !document.getElementById('lmsvg') || !WK || !WK.lm || !WK.lm.open) return;
  const T = lmTurn(); if (T && lmMine(T.id) && !T.ai && lmFull(T)) return lmShow(0);
  if (!L.auto && !(T && LMV.run === T.id)) return; if (!lmPlayOne()) return;
  const all = L.cur ? L.cur.q.reduce((s, x) => s + x.n, 0) : 30;   // the more moves a round has, the shorter the pause after each
  lmShow(!L.cur || L.phase === 'start' ? 170 : LMV.run ? 330 : lmTurn() !== T ? clamp(3800 / L.cur.q.length, 190, 380) : clamp(6900 / all, 90, 230));
}
// your driver's turn on a small touch screen: zoom in on the space he stands on
function lmNear() { const T = lmTurn(); if (T && lmMine(T.id) && !T.ai && T.left > 0 && lmSmall()) { const p = lmGeoAt(T.id); if (p >= 0) { LMV.zoom = 2.5; lmZoomTo(p); } } }
const lmGeoAt = id => { const p = lmIx(id); return p < 0 ? -1 : G.land.pos[p]; };
// keep the driver whose turn it is in view when the map is zoomed in
function lmFocus(force) {
  const box = document.getElementById('lmbox'), svg = document.getElementById('lmsvg'); if (!box || !svg || (LMV.zoom <= 1 && !force)) return;
  const L = lmL(), T = lmTurn(), p = T ? L.pos[lmIx(T.id)] : -1; if (p == null || p < 0) return; const e = document.getElementById('lt' + p); if (!e) return;
  const b = box.getBoundingClientRect(), r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - b.left - b.width / 2, dy = r.top + r.height / 2 - b.top - b.height / 2;
  if (force || Math.abs(dx) > b.width * 0.3 || Math.abs(dy) > b.height * 0.3) { box.scrollLeft += dx; box.scrollTop += dy; }
}
// the label at a pawn that has just been relocated: during that driver's turn, and for a moment after it
const LM_REL = 2600;
function lmRelTip() {
  const inn = document.querySelector('#lmbox > .lm-in'), L = lmL(), r = LMV.rel, T = lmTurn(); let e = document.getElementById('lmrel'); clearTimeout(LMV.relT);
  const mine = r && T && T.id === r.id, left = r ? LM_REL - (Date.now() - r.t) : 0, tile = r && L && r.map === L.map && !lmStop() && (mine || left > 0) && document.getElementById('lt' + r.cell);
  if (!inn || !tile) { if (e) e.remove(); return; }
  if (!e || e.parentNode !== inn) { if (e) e.remove(); e = document.createElement('div'); e.id = 'lmrel'; e.className = 'lm-rel'; e.setAttribute('role', 'status'); inn.appendChild(e); }
  e.textContent = `${lmCd(r.id)}: relocated pawn to open border`;
  const a = inn.getBoundingClientRect(), b = tile.getBoundingClientRect(), w = e.offsetWidth / 2 + 4, up = b.top - a.top > e.offsetHeight + b.height;
  const box = inn.parentNode, x0 = box.scrollLeft + w;   // always inside the part of the map that is in view
  e.style.left = clamp(b.left - a.left + b.width / 2, x0, Math.max(x0, box.scrollLeft + box.clientWidth - w)) + 'px'; e.style.top = (up ? b.top - a.top - b.height * 0.45 - e.offsetHeight : b.bottom - a.top + 6) + 'px';
  if (!mine) LMV.relT = setTimeout(lmRelTip, left + 30);
}
function lmMapBox() {
  return `<div class="lm-map"><div class="lm-box" id="lmbox"><div class="lm-in" style="--z:${LMV.zoom}">${lmSvg()}</div></div>
    <div class="lm-tools"><span class="lm-tip" id="lmtip">${lmLegend()}</span><button class="sm" data-a="lmzoom" data-v="-1" aria-label="Zoom out" ${LMV.zoom <= 1 ? 'disabled' : ''}>−</button><button class="sm" data-a="lmzoom" data-v="1" aria-label="Zoom in" ${LMV.zoom >= 4 ? 'disabled' : ''}>+</button></div></div>`;
}
const lmLegend = () => `<span class="lm-lg"><i class="bt"></i>1v1 Battle</span><span class="lm-lg"><i class="my"></i>Mystery Box</span><span class="lm-lg"><i class="gd"></i>Golden Chest</span><span class="lm-lg"><i class="sw"></i>Swamp</span>`;
A.lmzoom = el => { const z = [1, 1.6, 2.5, 4], i = clamp(z.indexOf(LMV.zoom) + +el.dataset.v, 0, 3), box = document.getElementById('lmbox'), inn = box && box.firstElementChild; if (!inn) return; const cx = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth, cy = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight; LMV.zoom = z[i]; inn.style.setProperty('--z', z[i]); box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2; el.parentNode.querySelectorAll('button').forEach((b, j) => { b.disabled = j ? i >= 3 : i <= 0; }); lmFocus(); lmRelTip(); };
// zoom so that a space is in the middle; on a touch screen spaces under 20 px are too small to hit
const lmSmall = () => { const e = document.getElementById('lt0'); return !!e && LMV.zoom < 2.5 && e.getBoundingClientRect().width < 20 && !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); };
function lmZoomTo(i) {
  const box = document.getElementById('lmbox'), e = document.getElementById('lt' + i); if (!box || !e) return; box.firstElementChild.style.setProperty('--z', LMV.zoom);
  const b = box.getBoundingClientRect(), r = e.getBoundingClientRect(); box.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2; box.scrollTop += r.top + r.height / 2 - b.top - b.height / 2;
  document.querySelectorAll('.lm-tools button').forEach((x, j) => { x.disabled = j ? LMV.zoom >= 4 : LMV.zoom <= 1; }); lmRelTip();
}
A.lmhi = el => { LMV.hi = LMV.hi === el.dataset.v ? null : el.dataset.v; if (document.getElementById('lmsvg')) { if (document.getElementById('lmside')) lmPaint(); else { const y = window.scrollY; render(); window.scrollTo(0, y); } } };
A.lmat = el => { const L = lmL(); if (!L) return; const n = lmStops().length - 1, v = clamp((LMV.at == null ? n : LMV.at) + +el.dataset.v, 0, n); LMV.at = v >= n ? null : v; const y = window.scrollY; render(); window.scrollTo(0, y); };
// a click on the map: your starting space, your next space, or whose land it is
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-lm]'), L = t && lmL(); if (!L) return; const i = +t.dataset.lm; lmOptions();
  const free = LMV.opt && LMV.opt.has(i);
  if (free || (LMV.br && LMV.br.has(i))) {
    if (lmSmall()) { LMV.zoom = 2.5; lmZoomTo(i); return; }   // too small to hit with a finger: the first tap zooms in there
    if (L.phase === 'start') { LMV.sel = i; lmPaint(); return; }
    LMV.mv = lmTurn().id; lmStep(i); return lmShow(300);
  }
  const o = lmShown().own[i]; if (o >= 0 && document.getElementById('lmsvg')) A.lmhi({ dataset: { v: L.pool[o] } });
});
document.addEventListener('pointerover', e => {
  const tip = document.getElementById('lmtip'), t = tip && e.target.closest && e.target.closest('[data-lm]'), L = tip && lmL(); if (!L) return;
  if (!t) { if (tip._i != null) { tip._i = null; tip.innerHTML = lmLegend(); } return; } const i = +t.dataset.lm; if (tip._i === i) return; tip._i = i;
  const S = lmShown(), o = S.own[i], n = { '#': 'Swamp: nobody can enter', B: `1v1 Battle Space: challenge any driver with ${LM_MIN} spaces or more`, M: `Mystery Box: ${LM_BOX} more moves, or a 1v2 duel`, G: `Golden Chest: ${LM_CHEST} more moves`, '.': o >= 0 ? '' : 'Free space' }[S.map.ty[i]];
  tip.innerHTML = o >= 0 ? `<i class="lm-c" style="background:${L.col[L.pool[o]]}"></i><b>${esc(lmNm(L.pool[o]))}</b>${n ? ' · ' + n.split(':')[0] : ''}` : n;
});

// ---------- the land page ----------
const lmSg = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
const lmChip = id => `<i class="lm-c" style="background:${G.land.col[id] || '#555'}"></i>`;
// who owns what; n: only the first n
function lmTable(n) {
  const L = G.land, S = lmShown(), at = lmStop(), c = lmCounts(S), on = (L.old || []).length && (!at || at.M !== lmMaps()[0]) ? lmCounts(S, true) : null, h = at ? L.hist.find(x => x.round === at.end) : L.cur ? null : L.hist[L.hist.length - 1];
  const ids = at ? L.pool.map((id, i) => [id, c[i], i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]) : lmOrder(), dl = id => { if (L.cur) return c[lmIx(id)] - (L.cur.before[id] || 0); const r = h && h.rows.find(x => x.id === id); return r ? r.after - r.before : 0; };
  const list = ids.filter(id => c[lmIx(id)] > 0 || !at).slice(0, n || 99);
  return `<table class="dkfp lm-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Round</th>${on ? '<th class="ra" title="Spaces on this map">Map</th>' : ''}<th class="ra">${on ? 'Total' : 'Spaces'}</th></tr></thead><tbody>${list.map((id, i) => { const d = G.drivers[id] || {}, t = G.teams[d.team] || G.teams[d.hteam], [nm, tn] = (L.year !== G.year && L.names && L.names[id]) || [d.name || id, t ? t.name : '—'], v = dl(id), k = c[lmIx(id)]; return `<tr class="${lmMine(id) || (!G.player && id === G.follow) ? 'me' : ''} ${LMV.hi === id ? 'hi' : ''}" data-a="lmhi" data-v="${id}" title="Show ${esc(nm)}'s land on the map"><td>${i + 1}</td><td class="l">${lmChip(id)}<b>${esc(nm)}</b>${L.fin && L.fin[0] === id && !at ? ' 👑' : ''}</td><td class="l hm">${esc(tn)}</td><td class="ra ${v > 0 ? 'ld-up' : v < 0 ? 'ld-dn' : 'dim'}">${v ? lmSg(v) : '–'}</td>${on ? `<td class="ra">${on[lmIx(id)] || '–'}</td>` : ''}<td class="ra"><b>${k}</b></td></tr>`; }).join('')}</tbody></table>`;
}
// the constructors: the spaces of their active drivers
function lmTeams() {
  const at = lmStop(), c = lmCounts(lmShown()), h = at ? G.land.hist.find(x => x.round === (at.end || at.r)) : null, line = (h && h.line) || lmTeamLine(), of = id => { const p = lmIx(id); return p < 0 ? 0 : c[p]; }, by = lmTeamIds(line, of), sum = lmTeamSum(line, of), k = lmTop2(), over = Object.values(by).some(a => a.length > k);
  const T = (at ? Object.values(G.teams).sort((a, b) => (sum[b.id] || 0) - (sum[a.id] || 0)) : standingsTeams(G)).filter(t => Object.values(line).includes(t.id));
  return `<table class="dkfp lm-tab"><thead><tr><th>#</th><th class="l">Constructor</th><th class="l">Drivers</th><th class="ra">Spaces</th></tr></thead><tbody>${T.map((t, i) => `<tr class="${t.id === G.player ? 'me' : ''}"><td>${i + 1}</td><td class="l"><b>${esc(t.name)}</b></td><td class="l small lm-ads">${by[t.id].slice(0, k + 3).map(([id, v], j) => `<span class="lm-ad ${j < k ? '' : 'off'}">${lmChip(id)}${esc(lmCd(id))} ${v}</span>`).join(' ')}${by[t.id].length > k + 3 ? ` <span class="lm-ad off" title="${esc(by[t.id].slice(k + 3).map(([id, v]) => `${lmNm(id)} ${v}`).join(', '))}">+${by[t.id].length - k - 3} more</span>` : ''}</td><td class="ra"><b>${sum[t.id] || 0}</b></td></tr>`).join('')}</tbody></table>${over ? `<div class="dk-mut small" style="margin-top:6px">Only a team's ${k} biggest owners count; the others are grey.</div>` : ''}`;
}
const lmFeed = (n, r) => { const a = G.land.ev.filter(x => r == null || x.r === r).slice(-n).reverse(); return a.length ? `<div class="lm-ev">${a.map(x => `<div>${esc(x.s)}</div>`).join('')}</div>` : ''; };
function lmQueue() {   // everybody in finishing order with the moves he has left
  const C = G.land.cur; return `<div class="lm-q0">${C.q.map((x, i) => `<div class="${i === C.qi ? 'now' : x.done ? 'done' : ''} ${lmMine(x.id) ? 'me' : ''}" title="${esc(lmNm(x.id))}: ${x.done ? 'moved' : `${x.left} of ${x.n} moves left`}"><small>P${x.pos}</small>${G.land.col[x.id] ? lmChip(x.id) : ''}<b>${esc(lmCd(x.id))}</b><em>${x.done ? '✓' : x.left}</em></div>`).join('')}</div>`;
}
function lmDuelHtml(b, live) {
  const L = G.land, nm = b.k === 1 ? '1v1 Battle Space' : 'Mystery Box · 1v2', ids = b.opp ? [b.id].concat(b.opp) : [b.id];
  if (b.done && b.res) return `<div class="lm-duel"><div class="lm-dh"><b>${nm}</b><span class="dk-mut">${ids.map(id => esc(lmCd(id))).join(' v ')}</span></div>${b.res.map((r, i) => `<div class="lm-dr ${i ? '' : 'w'}"><span>${i + 1}</span>${lmChip(r.id)}<b>${esc(lmNm(r.id))}</b><span class="t">${r.avg != null ? 'avg ' + fmtTime(r.avg) : r.out ? 'out' : ''}</span><em class="${i ? 'ld-dn' : 'ld-up'}">${lmSg(i ? -((b.take || {})[r.id] || 0) : Object.values(b.take || {}).reduce((s, x) => s + x, 0))}</em></div>${r.tl && r.tl.length ? `<div class="lm-tl">${r.tl.map((t, j) => `<span class="${r.del && r.del[j] ? 'del' : ''}">${fmtTime(t)}</span>`).join('')}</div>` : ''}`).join('')}</div>`;
  if (b.opp) return `<div class="lm-duel ${live ? 'now' : ''}"><div class="lm-dh"><b>${nm}</b><span class="dk-mut">out lap + ${LM_TL} timed laps, best average wins</span></div>${ids.map(id => `<div class="lm-dr">${lmChip(id)}<b>${esc(lmNm(id))}</b><span class="t">${lmSp(lmHas(id))}</span><em class="dk-mut">stakes ${lmHalf(lmHas(id))}</em></div>`).join('')}</div>`;
  if (!live || !lmMine(b.id)) return `<div class="lm-duel"><div class="lm-dh"><b>${nm}</b><span class="dk-mut">${esc(lmNm(b.id))}</span></div></div>`;
  const sel = b.sel || [], me = lmHas(b.id);
  return `<div class="lm-duel now"><div class="lm-dh"><b>${nm}</b><span class="dk-mut">${esc(lmNm(b.id))} challenges…${b.k > 1 ? ` (choose ${b.k})` : ''}</span></div><table class="dkfp lm-tab"><thead><tr><th class="l">Rival</th><th class="ra">You win</th><th class="ra">Chance</th><th></th></tr></thead><tbody>${lmAiRivals(b.id).map(x => `<tr><td class="l">${lmChip(x.id)}<b>${esc(lmNm(x.id))}</b></td><td class="ra ld-up">${lmSg(x.get)}</td><td class="ra">${Math.round(clamp(x.p, 0.01, 0.99) * 100)}%</td><td class="ra"><button class="sm ${sel.includes(x.id) ? 'on' : ''}" data-a="lmrival" data-v="${x.id}">${sel.includes(x.id) ? 'Chosen' : 'Choose'}</button></td></tr>`).join('')}</tbody></table><div class="dk-mut small">If you are beaten, you lose ${lmHalf(me)} of your ${lmSp(me)}. The chance compares the lap times expected of both cars${b.k > 1 ? '; in a 1v2 you have to beat both rivals' : ''}.</div></div>`;
}
A.lmrival = el => { const b = lmDuel(); if (!b || b.opp || !lmMine(b.id)) return; const s = b.sel = b.sel || [], i = s.indexOf(el.dataset.v); if (i >= 0) s.splice(i, 1); else s.push(el.dataset.v); if (s.length >= b.k) { const ids = s.slice(0, b.k); delete b.sel; lmRivalsSet(b, ids); autosave(); } lmPaint(); };
// what you can do, in words
function lmHint(T) {
  if (T.left <= 0) return T.re > 0 && !T.won ? 'Pawn relocated to the open border. It wins no space now, but you go on from here after the next race. Confirm the move.' : 'Done: confirm the move.'; const m = lmMoves(lmIx(T.id));
  if (m.edge.length) return `Your land is enclosed: go on from ${lmCoast().length ? 'a free space on the outermost row' : 'any free space'}.`;
  if (!m.open.length) return 'Your pawn is surrounded: tap one of the outlined spaces of yours to relocate it to the open border (1 move, no new space).';
  return 'Tap a highlighted space to take it.';
}
function lmSide() {
  const L = G.land, C = L.cur; let top = '';
  if (L.phase === 'start') {
    const id = L.order[L.pk];
    top = `<h3>${C ? `Map ${L.old.length + 1}: starting spaces` : 'Starting spaces'}</h3><div class="lm-now">${lmChip(id)}<div><b>${esc(lmNm(id))}</b><small>${lmMine(id) ? LMV.sel != null ? 'Confirm with Start here, or choose another space' : 'Your pick: choose a space on the outermost row' : `picks ${L.pk + 1} of ${L.order.length}`}</small></div></div><div class="dk-mut small">${C ? 'The map was full. Everybody keeps his spaces; the starting space on the new map adds nothing to the total. ' : ''}The order was drawn by lot.</div><div class="lm-pk">${L.order.map((x, i) => `<span class="${i < L.pk ? 'done' : i === L.pk ? 'now' : ''} ${lmMine(x) ? 'me' : ''}"><small>${i + 1}</small>${lmChip(x)}${esc(lmCd(x))}</span>`).join('')}</div>`;
  } else if (L.phase === 'move') {
    const T = lmTurn(), m = T && lmMine(T.id) && !T.ai;
    top = `<h3>Moves after the race</h3>${T ? `<div class="lm-now">${lmChip(T.id)}<div><b>${esc(lmNm(T.id))}</b><small>P${T.pos} · ${T.left} of ${T.n} moves left${m ? '' : T.mode && !lmMine(T.id) ? ` · ${LM_MODE[T.mode]}` : ''}</small></div></div>${m ? `<div class="dk-mut small lm-hint">${lmHint(T)}</div>` : ''}` : ''}${lmQueue()}${lmFeed(6, C.round)}${C.b.slice(0, C.bi).reverse().filter(b => !b.void).map(b => lmDuelHtml(b)).join('')}`;
  } else if (L.phase === 'battle') top = `<h3>Duel</h3>${C.b.slice(C.bi).map((b, i) => lmDuelHtml(b, i === 0)).join('')}${lmQueue()}${lmFeed(6, C.round)}${C.b.slice(0, C.bi).reverse().filter(b => !b.void).map(b => lmDuelHtml(b)).join('')}`;
  else {
    const h = L.hist[L.hist.length - 1], cur = h && WK && WK.lm && h.round === WK.lm.r + 1 ? h : null;
    if (L.fin) top += `<div class="ld-champ">👑 ${esc(lmNm(L.fin[0]))} owns ${lmHas(L.fin[0])} spaces and is the ${G.year} world champion</div>`;
    if (cur) top += `<h3>Round ${cur.round} settled</h3><div class="lm-acc">${cur.rows.filter(r => r.parts.length).sort((a, b) => (b.after - b.before) - (a.after - a.before)).map(r => `<div>${lmChip(r.id)}<b>${esc(lmCd(r.id))}</b><span>${r.parts.map(([t, v]) => esc(lmPn(t)) + (v ? ' ' + lmSg(v) : '')).join(' · ')}</span><em>${r.after}</em></div>`).join('')}</div>${cur.duels.map(b => lmDuelHtml(Object.assign({ done: true }, b))).join('')}`;
    else top += `<h3>Starting spaces</h3><div class="dk-mut small">All ${L.pool.length} drivers are on the map. Round 1 can begin.</div>`;
  }
  return top + `<h3>Land register</h3>${lmTable()}${L.phase === 'start' ? '' : `<h3>Constructors</h3>${lmTeams()}`}`;
}
function lmFoot() {
  const L = G.land, b = (a, t, x = '') => `<button data-a="${a}" ${x}>${t}</button>`, pri = 'class="pri" data-enter="1"', sp = '<span class="sp"></span>';
  // the other drivers: one by one, or by themselves
  const others = (next, skip, turn) => L.auto ? sp + b('lmplay', 'Pause') + skip : `<span class="dk-mut kbhint">ENTER for the next ${turn ? 'move' : 'pick'}.</span>${sp}${b('lmplay', 'Play by itself')}${turn ? b('lmturn', 'Whole turn') : ''}${skip}${b('lmnext', next, pri)}`;
  if (L.phase === 'start') { const m = lmMine(L.order[L.pk]), skip = b('lmskip', 'Fill in all picks'); return m ? sp + b('lmauto', 'Let the AI pick') + skip + (LMV.sel != null ? b('lmok', 'Start here', pri) : '') : others('Next pick', skip); }
  if (L.phase === 'move') { const T = lmTurn(), m = T && lmMine(T.id) && !T.ai, skip = b('lmskip', 'Skip to the end of the round'); return m ? `${sp}${T.back && T.back.length ? b('lmundo', 'Undo') : ''}${T.left > 0 ? b('lmauto', 'Let the AI move') : ''}${skip}${T.left <= 0 ? b('lmok', 'Confirm the move', pri) : ''}` : others('Next move', skip, true); }
  if (L.phase === 'battle') { const d = lmDuel(); return `<span class="sp"></span>${b('lmskip', 'Skip to the end of the round')}${d && d.opp ? b('lmduel', 'Simulate this duel', 'data-v="sim"') + b('lmduel', 'Watch the duel', pri) : d ? b('lmauto', 'Let the AI choose') : ''}`; }
  const last = G.round >= G.cal.length, res = WK && WK.stage === 'results';
  return `<span class="sp"></span>${res ? b('lmres', 'Race results') : ''}${res ? b(last ? 'endseason' : 'tohq', 'Continue', pri) : b('lmgo', 'On to the weekend', pri)}`;
}
const lmTitle = () => { const L = G.land, n = (L.old || []).length + 1; return L.phase === 'start' && !L.cur ? 'Before round 1, starting spaces' : `${esc(WK.track.short)}, round ${WK.lm.r + 1} of ${G.cal.length}${n > 1 ? `, map ${n}` : ''}${L.phase === 'start' ? ', starting spaces' : ''}`; };
function lmPage() {
  lmOptions();
  clearTimeout(LMV.t); LMV.t = setTimeout(lmTick, 500); LMV.shown = Date.now(); setTimeout(() => { if (LMV.zoom > 1) lmFocus(true); else lmNear(); lmRelTip(); }, 0);
  return pgFrame({ cls: 'land', flag: WK.track.cc, title: 'LAND MONOPOLY', code: String(G.year), sub: `<span id="lmttl">${lmTitle()}</span>`, track: WK.track, body: `<div class="wp-fmt dk"><div class="lm-grid">${lmMapBox()}<div class="lm-side" id="lmside">${lmSide()}</div></div></div><div class="dk-fpfoot" id="lmfoot">${lmFoot()}</div>` });
}
A.lmnext = () => { LMV.run = null; if (lmPlayOne()) lmShow(300); };
A.lmturn = () => { const T = lmTurn(); if (!T) return; LMV.run = T.id; lmTick(); };
A.lmplay = () => { const L = lmL(); if (!L) return; L.auto = !L.auto; LMV.run = null; autosave(); lmPaint(); lmTick(); };
// Enter pressed too long or too fast must not run past a duel or the end of the round
function lmHold(e, b) { return !!document.getElementById('lmside') && b.dataset.a !== 'lmnext' && (e.repeat || Date.now() - LMV.shown < 400); }
A.lmundo = () => { lmUndo(); lmPaint(); };
A.lmok = () => {
  const L = lmL(), T = lmTurn(); if (!L) return;
  if (L.phase === 'start') { const id = L.order[L.pk]; if (LMV.sel == null || !lmMine(id) || !lmFree(LMV.sel)) return; lmPick(LMV.sel); LMV.mv = id; return lmShow(300); }
  if (!T || T.left > 0) return; lmTurnEnd(); lmShow(300);
};
A.lmauto = () => {   // the AI does it for you: a pick, the rest of this turn, or the choice of rivals
  const L = lmL(); if (!L) return; const T = lmTurn();
  if (L.phase === 'start') { const id = L.order[L.pk]; lmPick(lmAiStart(id)); LMV.mv = id; return lmShow(300); }
  if (T) { T.ai = true; LMV.run = T.id; return lmTick(); }
  const b = lmDuel(); if (b && !b.opp) { delete b.sel; lmRivalsAI(b); autosave(); } lmPaint();
};
A.lmskip = () => { const L = lmL(); if (!L) return; if (L.phase === 'start') lmStartsAuto(); else lmAuto(true); render(); };
A.lmduel = el => { const b = lmDuel(); if (!b || !b.opp) return; if (el.dataset.v === 'sim') { lmDuelRun(true); render(); } else lmDuelRun(false); };
A.lmres = () => { WK.lm.open = 0; render(); window.scrollTo(0, 0); };
A.lmgo = () => { WK.lm.open = 0; render(); window.scrollTo(0, 0); };
// the weekend page: the map and who owns what
WKF.lm = { on: () => !!(WK && WK.lm && lmL()), nopts: true, name: 'Land Monopoly', tab: 'Land map', html: () => `<div class="lm-grid">${lmMapBox()}<div class="lm-side"><h3>Land register</h3>${lmTable()}<h3>Constructors</h3>${lmTeams()}</div></div>` };
viewWeekend = (function (prev) { return function () {
  const W = WK && WK.lm, L = W && lmL();
  if (L && W.open && (WK.stage === 'results' || (WK.stage === 'fp' && !WK.fp.length))) return lmPage();
  return prev.apply(this, arguments);
}; })(viewWeekend);

// ---------- results and standings ----------
// the race results page: spaces in place of points (before the moves: what each driver is awarded)
function lmRaceStand(k) {
  const L = lmL(); if (!L) return null; const h = L.hist.find(x => x.round === k + 1); let now, was, dl;
  if (h) { now = new Map(h.rows.map(r => [r.id, r.after])); was = new Map(h.rows.map(r => [r.id, r.before])); dl = new Map(h.rows.map(r => [r.id, r.after - r.before])); }
  else { const s = lmRes(k + 1), n = lmCounts(), C = L.cur && L.cur.round === k + 1 ? L.cur : null; if (!s) return null; was = new Map(L.pool.map((id, i) => [id, C ? C.before[id] || 0 : n[i]])); dl = new Map((C ? C.aw.map(x => [x[0], x[2]]) : lmAwards(s.rows).map(x => [x.id, x.n]))); now = new Map(L.pool.concat([...dl.keys()]).map(id => [id, (was.get(id) || 0) + (dl.get(id) || 0)])); }
  const line = (h && h.line) || lmTeamLine(), tm = m => new Map(Object.entries(lmTeamSum(line, id => m.get(id) || 0)));
  const ord = m => [...now.keys()].sort((a, b) => (m.get(b) || 0) - (m.get(a) || 0));
  return { now, was, dl, ordNow: ord(now), ordWas: ord(was), fD: lmSg, fT: v => v, no: '0', h: `<th class="c" title="${h ? 'Spaces won and lost in this round' : 'Spaces awarded for the race; the moves and duels follow on the map'}">Spaces</th>`, title: h ? 'LAND AFTER THE ROUND' : 'LAND WITH THE RACE AWARDS', col: 'Spaces', tNow: tm(now), tWas: tm(was), tTitle: 'CONSTRUCTORS: SPACES OF THEIR DRIVERS' };
}
thRaceStand = (function (prev) { return function (k) { return prev.apply(this, arguments) || lmRaceStand(k); }; })(thRaceStand);
thStandLD = (function (prev) { return function (S) { const r = prev.apply(this, arguments), L = lmL(); return r || !L || L.year !== S.year ? r : { v: 2, col: 'Spaces', tip: 'Spaces won or lost', tcol: 'Spaces', hist: L.hist.map(h => ({ round: h.round, st: 0, rows: h.rows })) }; }; })(thStandLD);

// ---------- the board beside the track map ----------
FMT_BOARD_IDS.push('lmsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.lm && !R.sprint) return R.lm.duel ? 'Duel' : 'Land'; return prev.apply(this, arguments); }; })(fmtOfRace);
function lmBoard() {
  const L = lmL(), el = RACE && RACE.lm && L && fmtBoardEl('lmsb', 'ar-sb ld-sb lm-sb'); if (!el) return; const R = RACE;
  if (R.lm.duel) {
    const v = s => s.avg == null ? 1e9 : s.avg, all = R.cars.every(c => c.out || c.finished), rk = all ? lmRank(R) : R.cars.map(c => ({ c, s: cwStat(R, c) })).sort((a, b) => (a.c.out ? 1 : 0) - (b.c.out ? 1 : 0) || v(a.s) - v(b.s)), lead = rk[0] && rk[0].s;   // while it runs: by the average so far
    setHtml(el, `<div class="ar-rb">Out lap + ${LM_TL} timed laps · best average wins${R.lm.eq != null ? ' · equal cars' : ''}</div>${rk.map(({ c, s }, i) => `<div class="lm-dr ${i || s.avg == null ? '' : 'w'} ${c.player ? 'me' : ''}"><span>${i + 1}</span>${lmChip(c.d.id)}<b>${esc(c.d.name)}</b><span class="t">${s.avg != null ? 'avg ' + fmtTime(s.avg) : c.out ? 'out' : 'out lap'}</span><em>${i && s.avg != null && lead.avg != null && !c.out ? '+' + (s.avg - lead.avg).toFixed(3) : fmtBoardSt(c, LM_TL)}</em></div><div class="lm-tl">${Array.from({ length: LM_TL }, (_, j) => { const x = s.laps[j]; return `<span class="${x && x.del ? 'del' : ''}">${x ? fmtTime(x.t) : '–'}</span>`; }).join('')}</div><div class="dk-mut small lm-stk">${lmHas(c.d.id)} spaces, ${lmHalf(lmHas(c.d.id))} at stake</div>`).join('')}`);
    return;
  }
  const n = lmCounts(), run = R.order();
  setHtml(el, `<div class="lm-lv">${lmFlat()}<div><b>Before Round ${G.round + 1}</b>${lmLegend()}<span class="lm-lg"><i class="dr"></i>Driver</span></div></div>
    <table class="s5t lnd"><thead><tr><th>Driver</th><th>Spaces</th><th>Moves now</th><th>If it ends now</th></tr></thead><tbody>${run.map((c, i) => { const p = lmIx(c.d.id), h = p >= 0 ? n[p] : 0, k = c.out ? 1 : lmPay(i + 1, run.length); return `${s5Tr(c)}${s5Drv(c, i).replace('</div>', `<em style="background:${L.col[c.d.id] || '#555'}"></em></div>`)}<td>${h}</td><td class="g">+${k}</td><td><b>${h + k}</b></td></tr>`; }).join('')}</tbody></table>`);
}
// the land map drawn flat, for the live screen: it does not change during a race
function lmFlat() {
  const L = G.land; if (LMV.flat && LMV.flat.R === RACE) return LMV.flat.h;
  const g = lmGeo(L.map), P = g.sq ? [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] : [[0, -0.577], [0.5, -0.2887], [0.5, 0.2887], [0, 0.577], [-0.5, 0.2887], [-0.5, -0.2887]], C = { '#': '#10151F', B: '#F0A78F', M: '#F4DF5B', G: '#FFB92E', '.': '#1D2744' }, by = {}, S = 14, X = i => (g.x[i] - g.x0 + 0.6) * S, Y = i => (g.y[i] - g.y0 + 0.7) * S;
  for (let i = 0; i < g.n; i++) { const o = L.own[i], f = o >= 0 ? L.col[L.pool[o]] : C[L.map.ty[i]]; (by[f + (o >= 0 ? '' : '_')] = by[f + (o >= 0 ? '' : '_')] || []).push('M' + P.map(([a, b]) => (X(i) + a * S).toFixed(1) + ' ' + (Y(i) + b * S).toFixed(1)).join('L') + 'Z'); }
  const h = `<svg viewBox="0 0 ${((g.x1 - g.x0 + 1.2) * S).toFixed(0)} ${((g.y1 - g.y0 + 1.4) * S).toFixed(0)}" role="img" aria-label="The land map: every driver's spaces in his colour">${Object.entries(by).map(([f, d]) => `<path d="${d.join('')}" fill="${f.replace('_', '')}" stroke="${/_$/.test(f) ? '#43507F' : '#0E1116'}" stroke-width=".7"/>`).join('')}${L.pos.map(i => i == null || i < 0 ? '' : `<circle cx="${X(i).toFixed(1)}" cy="${Y(i).toFixed(1)}" r="${S * 0.36}" fill="#fff" stroke="#0E1116" stroke-width="1.4"/>`).join('')}</svg>`;
  LMV.flat = { R: RACE, h }; return h;
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (RACE && RACE.lm) { lmBoard(); fmtDock(); if (RACE.lm.duel) fmtSessTitle(`${RACE.lm.k === 1 ? '1V1' : '1V2'} DUEL · ${RACE.lm.duel.map(lmCd).map(esc).join(' V ')}`); } } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- the HQ ----------
function lmHQ() {
  const L = lmInit(); if (!L) return '<div class="card">Land Monopoly is not running this season.</div>';
  const at = lmStop(), S = lmShown(), own = S.own.filter(x => x >= 0).length, land = S.map.ty.replace(/#/g, '').length, left = t => S.map.ty.split('').filter((x, i) => x === t && S.own[i] < 0).length, stops = lmStops(), n = LMV.at == null || L.cur ? stops.length - 1 : LMV.at, maps = lmMaps(), no = at ? maps.indexOf(at.M) + 1 : maps.length;
  const nav = stops.length > 1 ? `<div class="lm-hist"><button class="sm" data-a="lmat" data-v="-1" ${n <= 0 ? 'disabled' : ''} aria-label="Earlier">◀</button><b>${stops[n].t}</b><button class="sm" data-a="lmat" data-v="1" ${n >= stops.length - 1 ? 'disabled' : ''} aria-label="Later">▶</button></div>` : '';
  return `<div class="card lm-hq"><h3>Land Monopoly ${G.year}</h3><div class="dk-mut small">${L.phase === 'new' ? `The map has ${S.map.ty.length} spaces, ${land} of them open. The drivers pick their starting spaces on the outermost row when the Round 1 weekend opens.` : `${L.fin ? `👑 ${esc(lmNm(L.fin[0]))} is the world champion with ${lmHas(L.fin[0])} spaces. ` : ''}${maps.length > 1 ? `Map ${no} of ${maps.length}: ` : ''}${own} of ${land} spaces are owned${own < land ? `; ${left('B')} Battle Spaces, ${left('M')} Mystery Boxes${left('G') ? ' and the Golden Chest' : ''} are left` : ''}.`}</div>
    <div class="lm-grid hq"><div class="lm-lc">${lmMapBox()}<div class="lm-und">${!at && L.ev.length ? `<div><h3>Latest</h3>${lmFeed(8)}</div>` : ''}<div><h3>Rules</h3>${lmRules()}</div></div></div><div class="lm-side">${nav}${L.pool.length ? `<h3>Land register</h3>${lmTable()}${L.phase === 'start' ? '' : `<h3>Constructors</h3>${lmTeams()}`}` : ''}</div></div></div>`;
}
const _lm_hqTabs = hqTabs;
hqTabs = function () { const t = _lm_hqTabs.apply(this, arguments); if (lmOn() && !t.includes('land')) t.splice(t.indexOf('standings') + 1, 0, 'land'); return t; };
TAB_NAMES.land = 'Land map'; HQ_FMT.land = lmHQ;
WK_GO.push(() => { const L = WK && WK.lm && lmL(); return L && lmPending() ? L.cur ? 'Back to the land map' : 'To the land map' : ''; });
// the HQ home page: the map and its biggest owners in place of the title fight
function lmHqCard(n) {
  const L = lmL(); if (!L) return ''; LMV.at = null; LMV.hi = null;
  return pgBox('Land Monopoly', `<div class="lm-home wp-fmt dk"><div data-a="tab" data-v="land" class="lm-mini" title="Open the land map">${lmSvg({ mini: true })}</div><div>${L.pool.length ? lmTable(Math.max(n, 10)) : pgTx('The drivers pick their starting spaces when the round 1 weekend opens.')}</div></div>`, pgBt('Open the land map', 'tab', { v: 'land' }));
}
SEASON_X.push(s => { const L = G && G.land; if (!L || !L.fin || L.year !== s.year) return ''; LMV.hi = null; LMV.at = null; return pgBox(`Land Monopoly ${L.year}, the final map`, `<div class="lm-home wp-fmt dk"><div class="lm-mini">${lmSvg({ mini: true })}</div><div>${lmTable(10)}</div></div>`); });

// ---------- FIA documents ----------
function lmDocs() {
  const L = lmL(), W = WK.lm, have = k => docState().list.some(d => d.key === k), race = docSched(WK).race, nm = id => lmNm(id); if (!L || !W) return;
  const maps = lmMaps(), start = (i, key, title, t, notes) => { const M = maps[i], g = lmGeo(M.map), at = c => `Row ${g.r[c] - Math.min(...g.r) + 1}, space ${g.r.slice(0, c + 1).filter(r => r === g.r[c]).length}`; docAdd(key, 'Land Monopoly - ' + title, 'Decision', t[0], t[1], { kind: 'lmtab', title: 'Land Monopoly - ' + (i ? title : 'Colours and Starting Spaces'), head: ['PICK', 'DRIVER', 'COLOUR', 'STARTING SPACE'], rows: M.log[0].s.map(([p, c], j) => [j + 1, nm(L.pool[p]), L.col[L.pool[p]].toUpperCase(), at(c)]), notes: [`The picking order was drawn by lot. The map has ${M.map.ty.length} spaces, ${M.map.ty.replace(/#/g, '').length} of them open. ` + notes] }); };
  if (W.r === 0 && !['new', 'start'].includes(L.phase) && !have('lmstart')) start(0, 'lmstart', 'Starting Spaces', [0, 600], `After each Grand Prix every driver gets moves by his place in the classification. With ${WK.entries.length} cars, ${lmPayText(WK.entries.length)}. Retired cars get 1.`);
  const h = L.hist[L.hist.length - 1]; if (!h || h.round !== W.r + 1) return;
  maps.forEach((M, i) => { if (i && maps[i - 1].r === h.round && !have('lmmap' + i)) start(i, 'lmmap' + i, `Map ${i + 1} and Starting Spaces`, [race[0], race[1] + 140 + i], 'It replaces a map on which every space was taken. All spaces won so far are kept; a starting space on this map adds nothing to the total.'); });
  h.duels.forEach((b, j) => { if (!have('lmduel' + j)) docAdd('lmduel' + j, `Land Monopoly - Duel ${h.duels.length > 1 ? j + 1 + ' ' : ''}Classification`, 'Timing Sheet', race[0], race[1] + 150 + j * 12, { kind: 'lmtab', title: `${b.k === 1 ? '1v1 Battle Space' : 'Mystery Box 1v2'} Duel - Classification`, head: ['POS', 'DRIVER'].concat([1, 2, 3, 4, 5].map(x => 'LAP ' + x), ['AVERAGE', 'SPACES']), rows: b.res.map((r, i) => [i + 1, nm(r.id)].concat([0, 1, 2, 3, 4].map(k => r.tl && r.tl[k] != null ? fmtTime(r.tl[k]) + (r.del && r.del[k] ? ' DEL' : '') : ''), [r.avg != null ? fmtTime(r.avg) : r.out ? 'DNF' : '-', i ? '-' + b.take[r.id] : '+' + Object.values(b.take).reduce((s, x) => s + x, 0)])), notes: ["An out lap and five timed laps. The best average of the timed laps wins, then the fastest lap; if both are level, the challenged driver wins. The winner takes half of each loser's spaces, rounded down."] }); });
  if (!have('lmcons')) { const line = h.line || lmTeamLine(), by = lmTeamIds(line, lmHas), sum = lmTeamSum(line, lmHas); docAdd('lmcons', `Land Monopoly - Constructors after Round ${h.round}`, 'Championship Points', race[0], race[1] + 201, { kind: 'lmtab', title: `Constructors after Round ${h.round}`, head: ['POS', 'CONSTRUCTOR', 'DRIVERS', 'SPACES'], rows: standingsTeams(G).filter(t => sum[t.id] != null).map((t, i) => [i + 1, t.name, by[t.id].slice(0, lmTop2() + 3).map(([id, v], j) => j < lmTop2() ? `${nm(id)} ${v}` : `(${nm(id)} ${v})`).join(', ') + (by[t.id].length > lmTop2() + 3 ? `, (${by[t.id].length - lmTop2() - 3} more)` : ''), sum[t.id]]), notes: [lmConsRule() + (Object.values(by).some(a => a.length > lmTop2()) ? ' Drivers in brackets do not count.' : '')] }); }
  if (!have('lmreg')) docAdd('lmreg', `Land Monopoly - Land Register after Round ${h.round}`, 'Championship Points', race[0], race[1] + 200, { kind: 'lmtab', title: `Land Register after Round ${h.round}`, head: ['POS', 'DRIVER', 'BEFORE', 'THIS ROUND', 'SPACES'], rows: lmOrder().map((id, i) => { const r = h.rows.find(x => x.id === id) || { before: 0, after: 0, parts: [] }; return [i + 1, nm(id), r.before, r.parts.map(([t, v]) => lmPn(t) + (v ? ` ${v > 0 ? '+' : ''}${v}` : '')).join(', ') || '-', r.after]; }), notes: L.fin ? [`${nm(L.fin[0])} owns the most spaces after the last round and is the ${G.year} World Champion.`] : ['The driver who owns the most spaces after the last round is World Champion.'] });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.lm || !WK.entries || !lmL()) return prev.apply(this, arguments);
  const oA = docAdd; let r; docAdd = function (key) { if (/^champ/.test(key)) return null; return oA.apply(this, arguments); };   // the Land Register takes the place of the Championship Points
  try { r = prev.apply(this, arguments); } finally { docAdd = oA; }
  try { lmDocs(); docTab(); } catch (e) { console.error(e); }
  return r;
}; })(docsSync);
fmtDocTable('lmtab', 'Land Monopoly', h => /DRIVER|CONSTRUCTOR|THIS ROUND|SPACE$/.test(h));
