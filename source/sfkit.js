// ===================== Season formats on normal weekends: the shared parts =====================
// In these formats every round is a normal Grand Prix weekend, and the format is played on a page of its own after the race: tables,
// draws and picks, and sometimes a session on the track. World Cup: ws.js.
// Every format is one entry of SF: k (its key on G.cr and SPRP) · on(): it runs this season · st(): its state of the season, or null
// open(): settle the race that has just been run · pending(): something is still open · auto(real): do all of it without asking
// (real: sessions may run on the engine) · page(): the page · done(X, rows, R): a session is over · go(): the red button of the
// results page · order(): the drivers, best first · where(id): where a driver stands, in a few words (card(id): shorter, next to his place) · raw(G0): the state of any season
// live(R): its own board of a session on the track
// The state of a season has plan (the rounds), pool, st, ev (what happened), hist (per round: pts, P, ord, ses), names and fin
const SF = {}, sfOf = () => { for (const k in SF) if (SF[k].on()) return SF[k]; return null; };
const sfL = () => { const F = sfOf(); return F ? F.st() : null; };

// ---------- who races when ----------
// the entry lists of the rounds from now on (driver → team), as history and the entry rules make them
let SF_LS = null;
function sfLists() {
  const k = [G.year, G.round, G.results.length, G.player, crOf(G).entMax, crOf(G).oneoff, G.player ? myDriversOf(G).map(d => d.id).join() : ''].join('|'); if (SF_LS && SF_LS.g === G && SF_LS.k === k) return SF_LS.L;
  const r0 = G.round, lim = CR_LIM, L = []; try { for (let i = r0; i < G.cal.length; i++) { G.round = i; L[i] = new Map(CR_WE(G).map(e => [e.d.id, e.t.id])); } } finally { G.round = r0; CR_LIM = lim; } SF_LS = { g: G, k, L }; return L;
}
const sfIn = (id, i) => { const d = G.drivers[id], L = sfLists()[i]; return !!(d && L && L.has(id)) && !d.retired && !(G.simDead || []).includes(id); };
const sfBack = id => { for (let i = G.round + 1; i < G.cal.length; i++) if (sfIn(id, i)) return true; return false; };   // does he race again this season?
// the drivers who race at least half of the season (asked before the first race)
function sfRegulars() { const L = sfLists(), n = {}; L.forEach(m => m.forEach((t, id) => { n[id] = (n[id] || 0) + 1; })); return Object.keys(n).filter(id => n[id] * 2 >= G.cal.length); }
// the team he drives for, also when he only comes in during the season
function sfTeam(id) {
  const d = G.drivers[id] || {}, e = WK && WK.entries && WK.entries.find(x => x.d.id === id); if (e) return e.t; if (d.team && G.teams[d.team]) return G.teams[d.team];
  for (let i = G.results.length - 1; i >= 0; i--) { const r = G.results[i].rows.find(x => x.id === id); if (r && G.teams[r.team]) return G.teams[r.team]; }
  const l = sfLists().find(m => m && m.has(id)); if (l && G.teams[l.get(id)]) return G.teams[l.get(id)];
  return { id: '', name: '', color: '#28303D' };
}
const sfStr = id => { const d = G.drivers[id] || {}; return (d.pace || 75) * 0.6 + ldCarAvg(sfTeam(id)) * 0.4; };   // driver and car on paper
const sfEntered = id => !!(WK && WK.entries.some(e => e.d.id === id));
const sfFit = id => !!sfEntry(id) && !(G.simDead || []).includes(id) && !(G.simInj && G.simInj[id]);   // can he drive a session on Sunday after the race?
const sfMine = id => { const e = WK && WK.entries && WK.entries.find(x => x.d.id === id); return e ? isMine(e) : !!(G.player && !G.spectator && (G.drivers[id] || {}).team === G.player); };
const sfNm = id => (G.drivers[id] || { name: id }).name, sfCd = id => (G.drivers[id] || { code: id }).code, sfSur = id => wpSur(sfNm(id));
const sfList = L => L.length < 2 ? L[0] || '' : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
// a new driver in the team of one who does not come back this season (not a stand-in for an ill, injured or banned one)
const sfHeir = (id, not) => { const t = ldLastTeam(id); return (WK.entries.filter(x => x.t.id === t && !not(x.d.id) && !x.simFor && !x.d.fiaStandIn && (sfBack(x.d.id) || G.round >= G.cal.length - 1))[0] || { d: {} }).d.id || null; };

// ---------- the result of a race ----------
const sfRes = round => (G.results || []).find(r => r.round === round && r.year === G.year) || null;
// by driver: { pos, out }. A shared car counts for everyone who drove it, and a driver with two cars keeps the better one
function sfRows(rows) {
  const M = new Map(); rows.forEach(r => { if (!(r.pos >= 1) && !r.out) return; const x = { pos: r.out ? 900 : r.pos, out: !!r.out }, o = M.get(r.id); if (!o || x.pos < o.pos) M.set(r.id, x); }); return M;
}
// who beat whom: 1 the first, -1 the second, 0 nobody (both are out, or they shared the car). Who misses the race loses to who starts it
const sfBeat = (M, a, b) => { const v = id => { const r = M.get(id); return !r ? 1000 : r.pos; }, x = v(a), y = v(b); return x === y ? 0 : x < y ? 1 : -1; };

// the order of qualifying, before any grid penalty
function sfQuali(s) { const Q = WK && WK.round + 1 === s.round ? WK.Q : null, L = Q && Q.stage > 3 && Q.top ? Q.top.concat(Q.out2 || [], Q.out1 || []).map(x => x.e.d.id) : s.rows.filter(r => r.grid > 0).sort((a, b) => a.grid - b.grid).map(r => r.id), M = new Map(); L.forEach(id => { if (!M.has(id)) M.set(id, { pos: M.size + 1 }); }); return M; }
const sfBefore = () => !!WK && (WK.stage === 'fp' || WK.stage === 'quali' && curQS().stage === 1 && !curQS().live);   // until qualifying starts

// ---------- a session on the track, on Sunday after the Grand Prix ----------
// X: { k: the format, t, key: its name, ids: who drives, laps: timed laps, two: a duel, joker: { id: timed lap or 0 }, eq: equal cars, title, say }
// bonus: { id: seconds of head start over all timed laps } · add: { id: seconds added to every lap } · wet: this much water on the track, whatever
// the weather (0: dry) · tyre, wear: the tyres everybody starts on · sk: { k: a skill, f: seconds a lap for every point below 80 } · any: drivers
// who are not in this weekend's race may drive too
// pure: the format works out the lap times itself · line: true: no averages. They start side by side, and after laps laps the first over the line wins
// It runs on the engine of the World Cup weekend (R.wc): an out lap, then timed laps, and the best average wins
let SF_GP = null, SF_BATCH = false;   // the Grand Prix, put back after the session · sessions run without the screen
const sfCarOf = (id, X) => sfEntry(id) || (X.any && G.drivers[id] && sfTeam(id).id ? { d: G.drivers[id], t: sfTeam(id), setup: 0.6, tyreKnow: 0.3, qualiPrep: 0.3 } : null);
const sfEntry = id => { const e = WK && WK.entries.find(x => x.d.id === id); if (e) return e; const d = G.drivers[id], t = sfTeam(id), s = sfRes(WK ? WK.round + 1 : 0); return d && t.id && s && s.rows.some(r => r.id === id) ? { d, t, setup: 0.6, tyreKnow: 0.3, qualiPrep: 0.3 } : null; };   // (one who took over a car during the race drives one of its team)
function sfRun(X, sim) {
  if (!WK || WK.stage !== 'results' || X.ids.length < 2 || !X.ids.every(id => sfCarOf(id, X))) return false; WK.sx = X; if (!sim) { A.startrace(); return true; }
  const was = SF_BATCH; SF_BATCH = true; try { A.startrace(true); if (!RACE || !RACE.sx) { WK.sx = null; return false; } raceToFlag(); } finally { SF_BATCH = was; } return true;
}
A.startrace = (function (prev) { return function () {
  const X = WK && WK.sx; if (!X || !['results', 'wbreak'].includes(WK.stage)) return prev.apply(this, arguments);
  const keep = WK.grid; WK.grid = (X.line ? wcShuf(X.ids.slice()) : X.ids).map(id => sfCarOf(id, X)); WK.clockOff = 0; WK.stage = 'wbreak'; WK.salt = 'sx' + X.t + (X.key || '');
  try { return prev.apply(this, arguments); } finally { WK.grid = keep; delete WK.salt; }
}; })(A.startrace);
hxChain('raceInit', race => {
  const X = WK && WK.sx; if (!X || race.wk !== WK || race.sprint) return;
  race.sx = X; if (!X.line) race.wc = { t: X.two || X.joker ? 'ko' : 'lq', key: X.key }; race.laps = X.laps + (X.line ? 0 : 1); race.short = true; race.rules = Object.assign({}, race.rules, { twoCompound: false, sc: false, vsc: false }); fmtNoDns(race);
  if (X.eq) { const v = race.cars.map(c => carScore(G, c.t, race.track)); race.sxEq = v.reduce((a, b) => a + b, 0) / v.length; }
  if (X.wet != null) { race.wet = race.wetTarget = X.wet; race.plan = []; race.weatherOn = false; }
  race.cars.forEach((c, i) => { c.share = null; if (X.line) c.dist = -5 - i * 0.5; const ty = race.wet > 0.62 ? 'W' : race.wet > 0.22 ? X.wet != null ? 'I' : null : X.tyre || 'S'; if (ty) { c.tyre = ty; c.used = new Set([ty]); } c.wear = race.wet <= 0.22 && X.wear || 0; c.wcJoker = null; c.wcJokPlan = X.joker && X.joker[c.d.id] ? X.joker[c.d.id] + 1 : 99; });
  race.log = []; race.msg(X.say, true);
});
Race.prototype.lapTime = (function (prev) { return function (c) { let lt = prev.apply(this, arguments); const X = this.sx; if (this.sxEq != null) lt += (this.track.base || 90) * 0.0011 * (carScore(this.G, c.t, this.track) - this.sxEq); if (X && X.add) lt += X.add[c.d.id] || 0; if (X && X.sk) lt += X.sk.f * (80 - (c.d[X.sk.k] || 75)); return lt; }; })(Race.prototype.lapTime);
hxMul('passMul', (m, race, c, a) => race.sx && race.sx.line ? c.curLT < a.curLT * 0.998 ? Infinity : m * 2 : m);   // a clearly faster car is not held up for three laps
['doPit', 'aiPit'].forEach(f => { const prev = Race.prototype[f]; Race.prototype[f] = function (c) { if (this.sx && this.sx.line && !wcEmergency(this, c)) { c.pitReq = null; return null; } return prev.apply(this, arguments); }; });
finishRace = (function (prev) { return function () {
  const R = RACE; if (!R || R.sprint || !R.sx) { if (R && !R.sprint && sfOf()) SF_GP = R; return prev.apply(this, arguments); }
  cancelAnimationFrame(raf); const X = R.sx, O = X.line ? R.order() : null, w = O && O[0], rows = O ? O.map((c, i) => ({ id: c.d.id, avg: c.finishT && !c.out ? c.finishT / R.laps : null, best: c.best, cnt: c.laps, n: R.laps, out: c.out || null, jk: 0, mis: c.sxMis || 0, gap: !i || c.out || !c.finishT || !w.finishT ? '' : '+' + (c.finishT - w.finishT).toFixed(3), tl: [], tf: [] })) : wcRank(R).map(({ c, s }) => ({ id: c.d.id, avg: s.avg, best: s.best, cnt: s.cnt, n: s.n, out: c.out || null, jk: c.wcJoker ? c.wcJoker - 1 : 0, mis: c.sxMis || 0, tl: s.laps.map(x => Math.round(x.t * 1000) / 1000), tf: s.laps.map(x => x.neu ? 'n' : x.str ? 's' : x.del ? 'd' : '') }));
  WK.sx = null; RACE = SF_GP && SF_GP.wk === WK ? SF_GP : null; WK.stage = 'results'; WK.sfo = 1; SF[X.k].done(X, rows, R);
  if (!E14_BG && !SF_BATCH) { autosave(); render(); window.scrollTo(0, 0); }
}; })(finishRace);
// the live screen: the name of the session and the board of the averages
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments), R = RACE;
  try { if (R && R.sx) { const l = R.order().find(x => !x.out); fmtSessTitle(`${esc(R.sx.title.toUpperCase())}${R.sx.two ? ' · ' + R.cars.map(c => esc(c.d.code)).join(' V ') : ''} · LAP ${l ? Math.min(R.laps, l.laps + (l.finished ? 0 : 1)) : 0}/${R.laps}`); if (SF[R.sx.k].live) SF[R.sx.k].live(R); else if (!R.sx.line) wcAvgBox(); fmtDock(); } else if (R && !R.sprint && sfOf() && sfOf().board) sfOf().board(R); } catch (e) { console.warn(e); }
  return r;
}; })(updateRaceUI);
// the laps of a finished session: average, gap, the timed laps
const sfSess = (rows, how) => pgTable([['#', how ? 6 : 8, 'n'], ['Driver', how ? 34 : 42], ['Average', how ? 17 : 26, 'ra'], ['Gap', how ? 15 : 24, 'ra'], ...(how ? [['Result', 28, 'ra']] : [])], rows.map((r, i) => ({ col: sfTeam(r.id).color, prof: r.id, me: sfMine(r.id), cls: r.out ? 'gone' : '', c: [i + 1, how ? pgDrv(G.drivers[r.id]) : `<b>${esc(sfSur(r.id).toUpperCase())}</b>`, r.avg != null ? fmtTime(r.avg) : '', r.out ? 'Out' : r.gap ? r.gap : i && r.avg != null && rows[0].avg != null ? r.cnt < rows[0].cnt ? `−${rsLaps(rows[0].cnt - r.cnt)}` : '+' + (r.avg - rows[0].avg).toFixed(3) : '', ...(how ? [how(r, i)] : [])] })));

// ---------- team orders ----------
// F.noTO(): pairs of drivers who race each other for a place in the format: no team orders between the two
const sfNoTO = (race, a, b) => { const F = race && !race.sprint && a && b && a.t.id === b.t.id ? sfOf() : null; return !!F && !!race.sx || !!(F && F.noTO && F.noTO().some(p => p.includes(a.d.id) && p.includes(b.d.id))); };
const sfNoMine = () => { const M = RACE ? RACE.cars.filter(c => c.player && !c.out && !c.finished) : []; return M.some((a, i) => M.slice(i + 1).some(b => sfNoTO(RACE, a, b))); };
teamOrderSwap = (function (prev) { return function (race) { return race === RACE && sfNoMine() ? 'No team orders: your drivers race each other for a place.' : prev.apply(this, arguments); }; })(teamOrderSwap);
A.xporder = (function (prev) { return function (el) { if (el.dataset.v !== 'free' && RACE && sfNoMine()) return toast('No team orders: your drivers race each other for a place.'); return prev.apply(this, arguments); }; })(A.xporder);

// ---------- the page after the race ----------
// Continue on the results page opens the page of the format; without a click (a round run in the background) everything is settled at once
const sfGate = prev => function (el) {
  const F = WK && WK.stage === 'results' ? sfOf() : null;
  if (F && F.st() && F.pending()) { if (el && el.dataset) { F.open(); WK.sfo = 1; render(); window.scrollTo(0, 0); return; } F.auto(true); }
  return prev.apply(this, arguments);
};
A.tohq = sfGate(A.tohq);
A.endseason = (function (prev) { return function () { const F = sfOf(); if (F && F.st() && F.pending()) F.auto(false); return prev.apply(this, arguments); }; })(A.endseason);   // the season can't close on an open round
A.endseason = sfGate(A.endseason);
WK_GO.push(() => { const F = sfOf(); return F && F.st() && F.pending() ? F.go() : ''; });
const sfOpen = () => !!(WK && WK.sfo && WK.stage === 'results' && sfL());
viewWeekend = (function (prev) { return function () { return sfOpen() ? sfPage() : prev.apply(this, arguments); }; })(viewWeekend);
const SFV = { at: 0 }, sfBt = (a, t, x = '') => `<button data-a="${a}" ${x}>${t}</button>`, SF_PRI = 'class="pri" data-enter="1"';
function sfPage() {
  const F = sfOf(), P = F.page(), last = G.round >= G.cal.length; SFV.at = Date.now();
  const foot = P.foot || `<span class="sp"></span>${sfBt('sfres', 'Race results')}${sfBt(last ? 'endseason' : 'tohq', last ? 'Season review' : 'Continue', SF_PRI)}`;
  return pgFrame({ cls: 'land sfp', flag: WK.track.cc, title: F.name.toUpperCase(), code: String(G.year), sub: `${esc(wpGP())}, round ${WK.round + 1} of ${G.cal.length}`, track: WK.track, body: `<div class="wp-fmt dk"><div class="sf-grid"><div class="sf-main">${P.main}</div><div class="sf-side" id="sfside">${P.side}</div></div></div><div class="dk-fpfoot">${foot}</div>` });
}
A.sfres = () => { WK.sfo = 0; render(); window.scrollTo(0, 0); };
// redraw without losing the place
function sfDraw() { const m = document.querySelector('.sf-main'), s = document.querySelector('.sf-side'), a = m ? m.scrollTop : 0, b = s ? s.scrollTop : 0, y = window.scrollY; autosave(); render(); const m2 = document.querySelector('.sf-main'), s2 = document.querySelector('.sf-side'); if (m2) m2.scrollTop = a; if (s2) s2.scrollTop = b; window.scrollTo(0, y); }
// Enter held down must not run past a session or the end of the round
lmHold = (function (prev) { return function (e, b) { return prev.apply(this, arguments) || !!document.getElementById('sfside') && (e.repeat || Date.now() - SFV.at < 400); }; })(lmHold);
startWeekend = (function (prev) { return function () {
  const F = sfOf(); if (F && F.st() && F.pending()) F.auto(true);   // a round left behind is settled before the next one begins
  const r = prev.apply(this, arguments); if (WK && sfOf()) { sfOf().weekend(); render(); } return r;
}; })(startWeekend);

// ---------- shared pieces of the pages ----------
const sfTile = (id, x = '', cls = '', a = '') => { const t = sfTeam(id), k = a ? 'button' : 'div'; return `<${k} class="ws-t ${sfMine(id) ? 'me' : ''} ${cls}" style="--tc:${t.color};--ti:${dkInk(t.color)}" ${a} title="${esc(sfNm(id))}, ${esc(t.name)}">${dkFlag((G.drivers[id] || {}).nat)}<b>${esc(sfSur(id))}</b><span>${x}</span></${k}>`; };
// what happened: the last n lines, or those of round r
const sfFeed = (L, n, r) => { const E = L.ev.filter(x => r == null || x.r === r).slice(-n).reverse(); return E.length ? `<div class="ws-ev">${E.map(x => `<div>${r == null ? `<small>${x.r ? 'R' + x.r : ''}</small>` : ''}<span>${esc(x.s)}</span></div>`).join('')}</div>` : ''; };
// the stages of the season
function sfSteps(L, nm) {
  const S = []; L.plan.forEach((p, i) => { const l = S[S.length - 1]; if (l && l.st === p.st) l.b = i + 1; else S.push({ st: p.st, a: i + 1, b: i + 1 }); }); const now = L.open ? L.open.round : L.done + 1;
  return `<div class="ws-steps">${S.map(x => `<div class="${L.fin || x.b < now ? 'done' : x.a <= now ? 'on' : ''}" style="flex:${1.4 + (x.b - x.a) * 0.25} 1 0"><b>${nm(x.st)}</b><small>${x.a === x.b ? `Round ${x.a}` : `Rounds ${x.a}–${x.b}`}</small></div>`).join('')}</div>`;
}
// a tie of the bracket. from: who comes here while it is open · txt(id): what stands behind the name
const sfTie = (T, nm, from, txt, big) => { const o = from || ['Open', 'Open'], row = d => sfTile(d, txt(d), T.w ? T.w === d ? 'w' : 'l' : ''); return `<div class="ws-tie ${big ? 'f' : ''}"><h5>${nm}${T && T.how ? `<small>${esc(T.how)}</small>` : ''}</h5>${T ? row(T.a) + row(T.b) : o.map(x => `<div class="ws-t e">${x}</div>`).join('')}</div>`; };
const sfHqCard = (F, n) => { if (F.hqCard) return F.hqCard(n); const L = F.init(); return L ? pgBox(F.name, pgTable([['#', 11, 'n'], ['Driver', 49], [F.col, 40, 'ra']], F.order().slice(0, Math.max(n, 12)).map((id, i) => ({ col: sfTeam(id).color, prof: id, me: sfMine(id), cls: L.st[id] === 'in' ? '' : 'gone', c: [i + 1, pgDrv(G.drivers[id]), esc((F.card || F.where)(id))] }))), F.sub(L)) : ''; };
// the final order on the page of a season that is over
SEASON_X.push(s => Object.values(SF).map(F => { const L = G && F.raw(G); if (!L || !L.fin || L.year !== s.year || !L.names) return ''; if (F.season) return F.season(L); return pgBox(`${F.name} ${L.year}, the final order`, pgTable([['#', 9, 'n'], ['Driver', 38], ['Team', 27], ['How', 26, 'ra']], Object.keys(L.names).slice(0, 12).map((id, i) => { const [n, t, c] = L.names[id]; return { col: c, c: [i + 1, pgNm(n), esc(t), F.how(L, id, i)] }; }))); }).join(''));
// the standings on the race result page: the format in place of the drivers' points (the race itself keeps its points: they are the constructors')
function sfRaceStand(k) {
  const F = sfOf(), L = F && F.st(), s = L && sfRes(k + 1); if (!s) return null; const H = L.hist.find(h => h.round === k + 1), B = L.hist.find(h => h.round === k), T = r => new Map(standingsTeams(G).map(t => [t.id, G.results.slice(0, r).reduce((a, x) => a + x.rows.reduce((b, y) => b + (y.team === t.id ? y.pts || 0 : 0), 0), 0)]));
  const now = H ? H.P : L.hist.length ? L.hist[L.hist.length - 1].P : {}, ord = H ? H.ord : F.order(), was = B ? B.ord : ord;
  return { now: new Map(Object.entries(now)), was: new Map(), dl: new Map(s.rows.map(r => [r.id, r.pts || 0])), ordNow: ord, ordWas: was, fD: v => v, fT: v => v, no: 0, h: 'Points', title: `${F.the.toUpperCase()} ${H ? 'AFTER' : 'BEFORE'} THIS ROUND`, col: F.col, tNow: T(k + 1), tWas: T(k), tTitle: 'CONSTRUCTORS’ CHAMPIONSHIP' };
}
thRaceStand = (function (prev) { return function (k) { return prev.apply(this, arguments) || sfRaceStand(k); }; })(thRaceStand);
thStandLD = (function (prev) { return function (S) { const r = prev.apply(this, arguments), F = sfOf(), L = F && F.st(); return r || !L || L.year !== S.year ? r : { v: 2, tip: `${F.name} points of the round`, hist: L.hist.map(h => ({ round: h.round, st: 0, rows: Object.entries(h.pts).map(([id, v]) => ({ id, before: 0, after: v })) })) }; }; })(thStandLD);
WK_MORE.push(() => { const F = sfOf(), L = F && F.st(), H = L && WK && L.hist.find(h => h.round === WK.round + 1); return H ? `<div class="wp-fmt dk"><h3 class="grp-h">${F.name}, round ${H.round}</h3>${sfFeed(L, 12, H.round)}${H.ses.map(x => x.rows[0].avg != null ? `<h3 class="grp-h">${esc(x.n)}</h3>${sfSess(x.rows, r => F.rowHow ? F.rowHow(r) : '')}` : '').join('')}</div>` : ''; });

// ---------- the season planner ----------
// o: k, ic, name, text, tab: its page in the headquarters, min: rounds it needs, more(): its rules, init(): start the season
const SF_PLAN = ['ld', 'bg', 'tb', 'lm'];
function sfPlanner(o) {
  const k = o.k, tog = k + 'tog', off = () => SF_PLAN.forEach(x => { if (x !== k) SPRP[x] = false; }); SF_PLAN.push(k);
  PLAN_FMT.push({ k, ic: o.ic, name: o.name, text: o.text, a: tog, when: () => G.timeline && G.cal.length >= o.min, init: () => { if (SPRP[k] == null) SPRP[k] = !!(G.cr && G.cr[k] === G.year); }, lock: `While ${o.the || o.name} is on, every round is a standard weekend and the other formats are off.`, more: o.more });
  A[tog] = () => { SPRP[k] = !SPRP[k]; if (SPRP[k]) { off(); sprClearAll(); } render(); };
  SF_PLAN.filter(x => x !== k).forEach(x => { const a = x + 'tog', prev = A[a]; if (prev) A[a] = function () { prev.apply(this, arguments); if (SPRP[x] && SPRP[k]) { SPRP[k] = false; render(); } }; });
  fmtPlannerBlock(k, `${o.name} is on: every round is a standard weekend`);
  A.sprdone = (function (prev) { return function () {
    const on = !!SPRP[k] && G.cal.length >= o.min; if (on) off(); const r = prev.apply(this, arguments); G.cr = G.cr || {};
    if (on) { G.cr[k] = G.year; ['ladder', 'bg', 'tb', 'land'].concat(Object.keys(SF)).forEach(x => { if (x !== k && G.cr[x] === G.year) delete G.cr[x]; }); ['sprintR', 'h2R', 'wcR', 'arR', 'cwR'].forEach(x => { G.cr[x] = []; }); G.sprPlanY = G.year; o.init(); if (VIEW === 'hq') TAB = o.tab; }
    else if (G.cr[k] === G.year) delete G.cr[k];
    SPRP[k] = null; autosave(); if (on) render(); return r;
  }; })(A.sprdone);
  fmtWholeSeason(SF[k].on, o.name); fmtSeasonOrder(G0 => G0 === G && !!SF[k].on(G0) && !!SF[k].st(), () => SF[k].order());
  TAB_NAMES[o.tab] = SF[k].name; HQ_FMT[o.tab] = SF[k].hq;
  hqTabs = (function (prev) { return function () { const t = prev.apply(this, arguments); if (SF[k].on() && !t.includes(o.tab)) t.splice(t.indexOf('standings') + 1, 0, o.tab); return t; }; })(hqTabs);
}
// the constructors score the normal points; the papers of the drivers' points give way to the format's own
docsSync = (function (prev) { return function () {
  const F = G && WK && WK.entries ? sfOf() : null; if (!F || !F.st()) return prev.apply(this, arguments); const oA = docAdd; let r; docAdd = function (key) { if (/^champ/.test(key)) return null; return oA.apply(this, arguments); };
  try { r = prev.apply(this, arguments); } finally { docAdd = oA; } try { sfDocs(F); docTab(); } catch (e) { console.error(e); } return r;
}; })(docsSync);
function sfDocs(F) {
  const have = k => docState().list.some(d => d.key === k), race = docSched(WK).race, add = (k, title, desc, day, min, head, rows, notes) => { if (!have(k)) docAdd(k, F.name + ' - ' + title, desc, day == null ? race[0] : day, day == null ? race[1] + min : min, { kind: 'sftab', title: F.name + ' - ' + title, head, rows, notes }); };
  F.docs(add); const s = sfRes(WK.round + 1);
  if (s && !F.pending() && !have('sfcon')) { const n = new Set(s.rows.map(r => r.team)); add('sfcon', `Constructors after Round ${WK.round + 1}`, 'Championship Points', null, 220, ['POS', 'CONSTRUCTOR', 'POINTS'], standingsTeams(G).filter(t => t.pts || n.has(t.id)).map((t, i) => [i + 1, t.name, t.pts]), ['Constructors score the normal points of the Grands Prix.']); }
}
fmtDocTable('sftab', 'season format', h => /DRIVER|CONSTRUCTOR|RESULT|GROUP |^VS$/.test(h), h => /DRIVER|CONSTRUCTOR/.test(h));
