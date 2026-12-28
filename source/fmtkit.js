// ===================== Shared parts of the special race weekends =====================
// World Cup (wc.js), Constructor's Challenge (cc.js), Amazing Race (ar.js) and Class Wars (cw.js) weekends are built
// the same way: one flying lap each on Thursday, a string of short sessions on the real race engine, a classification
// of their own, their own FIA papers and a page in the calendar archive. The steps they share are here; every rule of
// a format stays in its own file. "key" is the format's name on WK, on a race and on a saved result: wc, cc, ar or cw.

const bcName = c => dkShort(c.d);   // a car's driver, as the reports name him
const fmtEnt = id => WK.entries.find(e => e.d.id === id);

// ---------- the seeding session ----------
// the season's qualifying rules are set aside in G.<key>R0 for the seeding session and put back after it
function fmtRestore(key) {
  const k = key + 'R0', r0 = G && G[k]; if (!r0 || !G.rules) return;
  ['quali', 'qfmt'].forEach(f => { if (r0[f] === undefined) delete G.rules[f]; else G.rules[f] = r0[f]; });
  delete G[k];
}
// is(G0, i): round i has this format · ok(entries): enough cars · few: the message if not · state(): the weekend's fresh state
// stages: the steps between FP1 and the results · label: name of the session · order(cars, G0): who runs when (default: the
// list reversed) · note(order): the opening message · built(W): the weekend plan exists · build(): make it from the result
function fmtSeeding(o) {
  const key = o.key, on = () => !!(WK && WK[key]), q = () => on() && WK.stage === 'quali';
  startWeekend = (function (prev) { return function () {
    fmtRestore(key);
    const r = prev.apply(this, arguments);
    if (!WK || !o.is(G, G.round)) return r;
    if (!o.ok(WK.entries)) { toast(o.few + ' — a standard weekend runs instead'); return r; }
    WK[key] = o.state();
    WK.sessions = 1;
    WK.stages = [['fp', 'FP1'], ...o.stages, ['results', 'Results']];
    // one flying lap each, on the plain single-session machinery
    G[key + 'R0'] = { quali: G.rules ? G.rules.quali : undefined, qfmt: G.rules ? G.rules.qfmt : undefined };
    if (G.rules) { G.rules.quali = 'single'; G.rules.qfmt = 'wc'; }
    WK.docs = null;   // the paperwork starts again on the format's own timetable (Thursday first)
    render();
    return r;
  }; })(startWeekend);
  render = (function (prev) { return function () { if (G && G[key + 'R0'] && !q() && !(on() && WK.stage === 'fp')) fmtRestore(key); return prev.apply(this, arguments); }; })(render);
  qualiInfo = (function (prev) { return function (k) {
    const I = prev.apply(this, arguments);
    if (k === 'Q' && q()) { I.label = o.label; I.runs = 1; I.dur = WK.entries.length * 100 + 300; I.cut = 0; }
    return I;
  }; })(qualiInfo);
  QualiLive = (function (P) { return class extends P {
    constructor(G0, wk, list, opts) {
      super(G0, wk, list, opts); if (!q()) return;
      const gap = 100, order = o.order ? o.order(this.cars, G0) : this.cars.slice().reverse();   // one car at a time
      order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; });
      this.dur = 20 + order.length * gap + this.base * 2.8;
      this.log = []; this.msg(o.note(order));
    }
  }; })(QualiLive);
  runQualiSession = (function (prev) { return function (G0, wk, list) {
    if (!q()) return prev.apply(this, arguments);
    const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: WK.risks || {} }); let n = 0;
    while (!Q.done && n++ < 80000) Q.step(0.5);
    return Q.result;
  }; })(runQualiSession);
  applyQualiStage = (function (prev) { return function (QS) {
    const r = prev.apply(this, arguments);
    if (q() && QS === WK.Q && QS.stage > 3 && !o.built(WK[key])) { fmtRestore(key); o.build(); }
    return r;
  }; })(applyQualiStage);
}
// the seeding order: the seeds, who is still in, and the best lap; returns the ids
function fmtSeedStart(W) {
  const ids = WK.grid.map(e => e.d.id);
  W.seed = {}; ids.forEach((id, i) => W.seed[id] = i + 1);
  W.qorder = ids.slice(); W.alive = ids.slice(); W.poleT = fmtSeedTimes().get(ids[0]) ?? null;
  return ids;
}
// every driver's seeding lap (none for a car that crashed or never set a time)
function fmtSeedTimes() {
  const qt = new Map(); ((WK.Q && WK.Q.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e.d.id, x.t); }));
  return qt;
}

// ---------- the sessions ----------
// one compound is enough, and the weather carries on from the last session
function fmtCarryOn(race, W) {
  race.rules = Object.assign({}, race.rules, { twoCompound: false });
  if (W.wet == null) { W.plan0 = race.plan.slice(); return; }
  race.wet = race.wetTarget = W.wet;
  race.plan = (W.plan0 || []).filter(p => p.lap > W.lapOff).map(p => Object.assign({}, p, { lap: p.lap - W.lapOff }));
  race.cars.forEach(c => { if (race.wet > 0.6) c.tyre = 'W'; else if (race.wet > 0.22) c.tyre = 'I'; c.used = new Set([c.tyre]); });
}
// timed sessions: every car runs all its laps after the leader has finished. on(race): it is one of them
// (fmtByLaps: is this one of them? They are decided by the average lap, so a car in front has no lead to manage)
const FMT_LAPS = [], fmtByLaps = race => FMT_LAPS.some(on => on(race));
function fmtAllLaps(on) {
  FMT_LAPS.push(on);
  const prev = Race.prototype.onLap;
  Race.prototype.onLap = function (c) {
    if (!on(this)) return prev.apply(this, arguments);
    const ch = this.chequered; if (ch && c.laps < this.laps) this.chequered = false;
    try { return prev.apply(this, arguments); } finally { if (ch) this.chequered = true; }
  };
}
// nobody misses the start of a short session
function fmtNoDns(race) { race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } }); }
// the timed laps of a car; pit: the set of its pit-stop laps, which are untimed
function fmtLaps(R, c, pit) {
  const L = [];
  for (let i = 2; i <= R.laps; i++) { if (c.cross[i] == null || c.cross[i - 1] == null) break; L.push({ t: c.cross[i] - c.cross[i - 1], lap: i - 1, pit: !!(pit && pit.has(i)), del: !!(c.p3del && c.p3del.has(i)) }); }
  return L;
}
// the average of the timed laps (pit-stop and deleted laps left out; a pit-stop lap still counts as run); pen: seconds added
function fmtAvg(R, laps, pen = 0) {
  const ok = laps.filter(x => !x.pit && !x.del), sum = ok.reduce((s, x) => s + x.t, 0) + pen, exc = laps.filter(x => x.pit).length;
  return { n: R.laps - 1, done: laps.length, valid: ok.length, cnt: ok.length + exc, avg: ok.length ? sum / ok.length : null, best: ok.length ? Math.min(...ok.map(x => x.t)) : null };
}
// a line of the live board: its gap to the leader, and what the car is doing
const fmtBoardGap = (s, i, lead) => i === 0 || s.avg == null || !lead || lead.avg == null ? '' : s.cnt < lead.cnt ? `${lead.cnt - s.cnt}L` : '+' + (s.avg - lead.avg).toFixed(3);
const fmtBoardSt = (c, nT) => c.out ? 'OUT' : c.laps < 1 ? 'OUT LAP' : c.finished ? '✓' : 'T' + Math.min(nT, c.laps);
// best average lap wins: most counting laps first, then the average, then the best lap; tie(a, b) decides what is left
const fmtKey = s => [-(s.cnt != null ? s.cnt : s.valid), s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9];
function fmtRank(R, stat, tie = () => 0) {
  const S = new Map(R.cars.map(c => [c, stat(R, c)]));
  return R.cars.slice().sort((a, b) => { const x = fmtKey(S.get(a)), y = fmtKey(S.get(b)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return tie(a, b); }).map(c => ({ c, s: S.get(c) }));
}
// Friday practice
function fmtFP2(key) {
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  WK.fp.push(runPractice(G, WK, 2, progs)); WK[key].fp2 = true;
}
// the rows of a finished session, from fmtRank; own(c, s): what the format adds to a row
const fmtRows = (rk, own) => rk.map(({ c, s }, i) => Object.assign({ id: c.d.id, pos: i + 1, avg: s.avg, best: s.best, valid: s.valid, cnt: s.cnt, n: s.n }, own(c, s),
  { tl: s.laps.map(x => x.pit ? -x.t : x.t), tf: s.laps.map(x => x.pit ? 'p' : x.del ? 'd' : '') }));
// run the next session to its flag in the background; false if it never started
function fmtSimSession(key) {
  A.startrace(true); if (!RACE || !RACE[key]) return false;
  raceToFlag(); return true;
}
// the skip buttons: practice and qualifying run in the background and the weekend stops at the session screen;
// quali() moves qualifying on, and returns false at a stage it does not know
function fmtSkipToSessions(quali) {
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (quali() === false) break;
  }
  render(); window.scrollTo(0, 0);
}
// "Simulate the race" runs every session that is left; ready(W): the plan of the weekend is made
function fmtSkipButtons(key, ready) {
  A.skipgp = (function (prev) { return function () {
    if (WK && WK[key] && ready(WK[key]) && (WK.stage === 'grid' || WK.stage === 'wbreak')) return A[key + 'sim']({ dataset: { v: 'all' } });
    return prev.apply(this, arguments);
  }; })(A.skipgp);
  A.autorace = (function (prev) { return function () {
    if (!WK || !WK[key]) return prev.apply(this, arguments);
    fmtSkipToSessions(() => { if (WK.stage === 'quali') { if (WK.Q.stage <= 3) A.runq(true); else A.togrid(true); } });
  }; })(A.autorace);
}
// a line for each of your cars on the pit wall
function fmtWall(key, line) {
  dkWall = (function (prev) { return function (kind) {
    const r = prev.apply(this, arguments);
    if (kind !== 'race' || !RACE || !RACE[key]) return r;
    return r + RACE.cars.filter(c => c.player).map(c => { const x = line(c); return x ? `<div class="dk-cmd1 wc-jkr"><b style="--tc:${c.t.color}">${esc(c.d.code)}</b>${x}</div>` : ''; }).join('');
  }; })(dkWall);
}


// ---------- the commentary: each format has its own lines (WC_COMM, CC_COMM, AR_COMM, CW_COMM) ----------
// C: the format's lines, v: the values for the {TOKENS} of a line
const fmtFill = (C, t, v) => t.replace(/\{([A-Z0-9_]+)\}/g, (m, k) => {
  if (v[k] != null) return v[k];
  const T = C.modular_tokens; return k === 'ERA_PHRASE' ? pick(T.ERA_PHRASE[wcEra()]) : T[k] ? pick(T[k]) : m;
});
const fmtCanFill = (C, t, v) => (t.match(/\{([A-Z0-9_]+)\}/g) || []).every(m => { const k = m.slice(1, -1); return v[k] != null || C.modular_tokens[k]; });
const fmtPool = (C, cat, ev) => (cat === 'lap' ? C.lap_by_lap_commentary[ev] : (C.events[cat] || {})[ev]) || [];
// a random line that can be filled (i: this one, if it can), or null
function fmtLine(C, cat, ev, v, i) {
  const pool = fmtPool(C, cat, ev), can = t => fmtCanFill(C, t, v), list = i != null && pool[i] && can(pool[i]) ? [pool[i]] : pool.filter(can);
  return list.length ? fmtFill(C, pick(list), v) : null;
}
// keep a line for the format's tab: comm: the list, day: its day, max: how many lines are kept
function fmtFeed(comm, s, day, max) { comm.push({ s, day }); if (comm.length > max) comm.shift(); }
const fmtCommLines = (L, days) => L.map(x => `<div class="wc-cl"><small>${(days[x.day] || '').slice(0, 3).toUpperCase()}</small>${esc(x.s)}</div>`).join('');
function fmtCommBox(key, n, days, cls) {   // the last n lines on the tab
  const c = (WK[key].comm || []).slice(-n).reverse(); if (!c.length) return '';
  return `<div class="wc-comm${cls}"><div class="wc-ch">🎙 Commentary</div>${fmtCommLines(c, days)}</div>`;
}

// ---------- the screens ----------
// the name of the session, under the name of the Grand Prix on the live screen
function fmtSessTitle(h) { const el = document.getElementById('s5sub'); if (el && el._h !== h) { setHtml(el, h); el.title = el.textContent; } }
// what comes next, for the weekend page: code: its chip · name, text · dist: its length · rows: more details · day · prep: its
// own Preparation page · sims: what else can be simulated [chip, name, value] · watch: false when it cannot be watched
const fmtDay = d => ({ Thu: -1, Fri: 0, Sat: 1, Sun: 2 })[d], fmtBreak = () => !!WK && (WK.stage === 'grid' || WK.stage === 'wbreak');
function fmtNext(key, o) {
  const d = fmtDay(o.day), W = WK[key], T = (o.title || o.name).toUpperCase();
  return { code: o.code, title: T, long: T, name: o.name, text: o.text, prepHtml: o.prep || '', watch: ['startrace'], sim: [key + 'sim', 'one'],
    to: (o.sims || []).concat([[o.day.toUpperCase(), 'The end of ' + WC_DAYN[o.day], 'day'], ['END', 'The end of the weekend', 'all']].filter(x => o.day !== 'Sun' || x[2] === 'all')).map(([c, n, v]) => [c, n, '', v, key + 'sim']),
    rows: [['lap', 'Distance', o.dist], ...(o.rows || []), ...wpCond(d, W.wet != null ? W.wet : WK.weather.start, null)] };
}
// Friday's practice in the formats that start with a one-lap session on Thursday
const fmtFp2Next = (key, text) => ({ code: 'P2', title: 'P2', long: 'PRACTICE 2', name: 'Practice 2', prep: 'fp', watch: null, sim: [key + 'fp2'], to: [['END', 'The end of the weekend', '', 'all', key + 'sim']], text, rows: wpCond(0, WK.e11fp ? WK.e11fp[1] : 0, (WK.e12tt || { fp: [] }).fp[1], 7, 8) });
// the results of the sessions so far: [id, day, code, name, rows] for the Results tab
const fmtResults = (W, f) => W.seq.map((it, i) => { const R = W.res[i], x = R && R.rows && R.rows.length ? f(it) : null; return x && { id: 'S' + i, day: fmtDay(it.day), code: x[0], name: x[1], rows: R.rows }; }).filter(Boolean);
const fmtMine = ids => { const L = ids.map(fmtEnt).filter(e => e && isMine(e)).map(e => esc(e.d.name)); return L.length ? `${L.join(' and ')} ${L.length > 1 ? 'take' : 'takes'} part.` : G.player ? 'None of your cars takes part.' : ''; };
// the final result of a weekend format. inner(): the panels under the classification · ptsCell: how a driver's points are written
function fmtFinal({ key, inner, ptsCell }) {
  WK_FIN[key] = () => { if (!WK || !WK[key] || !WK[key].cls || !WK.applied) return null; const pts = new Map(WK.applied.summary.rows.map(r => [r.id, ptsCell ? ptsCell(r.pts || 0) : r.pts || 0]));
    return { table: wpFinTable(WK[key].cls.map(x => ({ e: fmtEnt(x.id), how: x.how })), pts), more: inner() }; };
}

// the live board, in its tab beside the driver list (none on a page without one)
function fmtBoardEl(id, cls) {
  const host = document.getElementById('dkfmt'); if (!host) return null;
  let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; el.className = cls; host.appendChild(el); }
  return el;
}

// ---------- the result ----------
// the format's classification becomes the Grand Prix result; laps and best: by driver, over the whole weekend
function fmtResult(R, key, cls, laps, best, fl) {
  const seed = WK[key].seed || {};
  R.result = cls.map((x, i) => {
    const e = fmtEnt(x.id), live = R.cars.find(c => c.d.id === x.id);
    return { pos: i + 1, c: live || { d: e.d, t: e.t, e }, id: x.id, team: e.t.id, out: null, laps: laps[x.id] || 0, time: null, grid: seed[x.id] || i + 1, best: best[x.id] ?? null, stops: 0, [key + 'How']: x.how };
  });
  if (fl) { const row = R.result.find(r => r.id === fl.id); if (row) R.fastest = { c: row.c, t: fl.t, lap: 0 }; }
  R.wcDone = true;   // the FIA distance and scrutineering rules do not apply to a weekend of short sessions
}
// the same from W.seq and W.res; lapsOf(row): the laps a driver did in one session
function fmtResultOfSessions(R, key, cls, lapsOf) {
  const W = WK[key], laps = {}, best = {}; let fl = null;
  W.seq.forEach((x, i) => {
    const S = W.res[i]; if (!S) return;
    (S.rows || []).forEach(r => { laps[r.id] = (laps[r.id] || 0) + lapsOf(r); if (r.best != null && (best[r.id] == null || r.best < best[r.id])) best[r.id] = r.best; });
    if (S.fl && (!fl || S.fl.t < fl.t)) fl = S.fl;
  });
  fmtResult(R, key, cls, laps, best, fl);
}
// points on the universal 25–18–15–12–10–8–6–4–2–1 scale, whatever the era, without a pole or fastest-lap bonus point
// (applied to the finished result, so no era table, fastest-lap or pole point can creep in)
function fmtPoints(key) {
  crBonus = (function (prev) { return function (G0, race, wk) { if (wk && wk[key]) return; return prev.apply(this, arguments); }; })(crBonus);
  applyRaceResult = (function (prev) { return function (G0, race, wk) {
    const out = prev.apply(this, arguments);
    if (!(wk && wk[key] && race && race.wcDone)) return out;
    try {
      const s = G0.results[G0.results.length - 1];
      s.rows.forEach(r => {
        const want = r.pos >= 1 && r.pos <= AR_PTS.length ? AR_PTS[r.pos - 1] : 0, d = want - (r.pts || 0); if (!d) return;
        r.pts = want; const D = G0.drivers[r.id]; if (D) { D.pts += d; if (D.res && D.res.length) D.res[D.res.length - 1] += d; }
        if (G0.teams[r.team]) G0.teams[r.team].pts += d;
      });
    } catch (e) { console.error(key + 'Points', e); }
    return out;
  }; })(applyRaceResult);
}

// ---------- the FIA papers ----------
// the documents of the weekend: the entry list on Thursday, the seeding classification (name), then the format's own
// papers (sessions()) and its final classification (final(result)) in place of the grid and race sheets.
// race: when Sunday's last sessions start, in minutes after midnight
function fmtDocs(key, name, race, sessions, final) {
  docSched = (function (prev) { return function (wk) {
    return wk && wk[key] ? { fp: [[-1, 750, 60], [0, 690, 60]], q: [-1, 960, 60], race: [2, race] } : prev.apply(this, arguments);
  }; })(docSched);
  docsSync = (function (prev) { return function () {
    if (!G || !WK || !WK[key] || !WK.entries) return prev.apply(this, arguments);
    const S = docState();
    if (!S[key + 'Dates']) { const a = docDay(WK, -1), b = docDay(WK, 2); S.dates = (a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()).padStart(2, '0') : docDateStr(a).replace(/ \d{4}$/, '')) + ' - ' + docDateStr(b); S[key + 'Dates'] = 1; S[key] = 1; }
    if (!S.list.some(d => d.key === 'entry')) docAdd('entry', 'Entry List', 'Entry List', -1, 630, { kind: 'entry' });   // Thursday, before FP1
    const oQ = docQuali, oG = docGrid, oR = docRace; let fin = null;
    docQuali = (sprint, final) => {
      const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
      const sc = docSched(WK).q, prov = docState().list.find(d => d.key === 'qP'), seed = { [key + 'Seed']: 1 };
      const body = prov ? Object.assign({ kind: 'quali', final, ref: 'qP' }, seed) : Object.assign({ kind: 'quali', final }, seed, docQRows(QS, false));
      docAdd(final ? 'qF' : 'qP', `${final ? 'Final' : 'Provisional'} ${name} Classification`, 'Timing Sheet', sc[0], sc[1] + sc[2] + (final ? rint(30, 45) : rint(3, 9)), body);
    };
    docGrid = () => { };
    docRace = s => { fin = s; };
    try { prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
    sessions();
    if (fin) final(fin);
    docTab();
  }; })(docsSync);
}
// the final papers; end: minutes after midnight on Sunday when the last session is over, more: the format's own entries
function fmtDocFinal(s, key, name, end, more) {
  const S = docState(), cls = WK[key].cls; if (S.list.some(d => d.key === 'rF') || !cls) return;
  const D = docRaceData(s), pts = new Map(s.rows.map(r => [r.id, r.pts]));
  const body = Object.assign({ rows: cls.map(x => ({ id: x.id, how: x.how, pts: pts.get(x.id) || 0 })) }, more);
  docAdd('rP', `Provisional ${name} Classification`, 'Timing Sheet', 2, end + rint(4, 9), { kind: 'race', final: false, data: D, [key]: body });
  docAdd('rF', `Final ${name} Classification`, 'Timing Sheet', 2, end + rint(90, 120), { kind: 'race', final: true, ref: 'rP' });
  docAdd('champ', 'Championship Points', 'Championship Points', 2, end + rint(95, 130), { kind: 'champ', upto: WK.round + 1 });
}
const fmtDocEnt = id => docEntOf(id) || { no: '', name: id || '', nat: '', team: '', code: '' };
const fmtDocDrv = x => `<td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>`;
const fmtDocFoot = name => `<div class="fd-foot">Simulated in Chequered Decades — ${name} weekend.</div>`;
const fmtDocPage = (doc, name, title, inner) => { const D = DOCV.set || WK.docs; return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, title)}${inner}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${fmtDocFoot(name)}</div>`; };
const fmtDocNote = B => `<div class="fd-pens"><div>${B.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>`;
// a session sheet: the timed laps (two lines from the sixth lap on), the average and the gap. note(r): the first column
// after the laps (its heading: noteHead), extra(r): added under the average, status(r): the last column
function fmtDocLaps(B, noteHead, note, extra, status) {
  const nT = B.tln, lead = B.rows[0], two = nT > 5, sp = two ? ' rowspan="2"' : '';
  const tr = r => {
    const tl = r.tl || [];
    const lc = i => { const t = tl[i], f = (r.tf || [])[i]; return i >= nT ? '<td></td>' : `<td class="fd-lap${f === 'p' ? ' fd-neu' : f === 'd' ? ' fd-del' : ''}">${t == null ? '' : `<small>${i + 1}</small>${docLap(Math.abs(t))}`}${f === 'p' ? '<sup>P</sup>' : ''}</td>`; };
    const gap = r === lead || r.avg == null || lead.avg == null ? '' : r.cnt < lead.cnt ? `${lead.cnt - r.cnt} LAP${lead.cnt - r.cnt > 1 ? 'S' : ''} FEWER` : '+' + (r.avg - lead.avg).toFixed(3);
    const tail = `<td${sp}>${note(r)}</td><td${sp}><b>${r.out ? 'DNF' : ''}${r.avg != null ? (r.out ? ' · ' : '') + docLap(r.avg) : ''}</b>${extra(r)}</td><td${sp}>${gap}</td><td${sp}><b>${status(r)}</b></td>`;
    const head = `<td${sp}>${r.pos}</td>` + fmtDocDrv(fmtDocEnt(r.id)).replace(/<td/g, '<td' + sp);
    return two ? `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr><tr class="fd-l2">${[5, 6, 7, 8, 9].map(lc).join('')}</tr>` : `<tr class="fd-l1">${head}${[0, 1, 2, 3, 4].map(lc).join('')}${tail}</tr>`;
  };
  return `<table class="fd-tab fd-time fd-rt fd-wcav"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th colspan="5" class="fd-lapsh">TIMED LAPS${nT > 5 ? ` (1–5 · 6–${nT})` : ''}</th><th>${noteHead}</th><th>AVERAGE</th><th>GAP</th><th>STATUS</th></tr></thead><tbody>${B.rows.map(tr).join('')}</tbody></table>`;
}
// the final classification sheet; text: how it was decided, inner: the format's own tables
function fmtDocClass(doc, B, key, name, text, inner = '') {
  const D = DOCV.set || WK.docs;
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${B.final ? 'Final' : 'Provisional'} ${name} Classification`)}
    <table class="fd-tab fd-time"><thead><tr><th>POS</th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l">RESULT</th><th>PTS</th></tr></thead><tbody>${B[key].rows.map((r, i) => `<tr><td>${i + 1}</td>${fmtDocDrv(fmtDocEnt(r.id))}<td class="l">${esc(r.how)}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table>${inner}
    <div class="fd-pens"><h4>CLASSIFICATION</h4><div>${text}</div></div>
    <div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>${fmtDocFoot(name)}</div>`;
}
// a plain sheet of the season formats and the dice: body.kind, title, head (column names), rows and notes.
// left(column, i): left-aligned · bold(column, i): a driver's name · emoji: leave them in
function fmtDocTable(kind, name, left, bold = h => h === 'DRIVER', emoji = false) {
  const cell = c => esc(emoji ? String(c) : String(c).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s?/gu, ''));
  docPaper = (function (prev) { return function (doc) {
    const B = doc && doc.body; if (!B || B.kind !== kind) return prev.apply(this, arguments);
    const D = DOCV.set || WK.docs;
    return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time th-doc"><thead><tr>${B.head.map((h, i) => `<th class="${left(h, i) ? 'l' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${B.rows.map(r => `<tr>${r.map((c, i) => `<td class="${left(B.head[i], i) ? 'l' : ''}">${bold(B.head[i], i) ? `<b>${esc(docName(String(c)))}</b>` : cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${(B.notes || []).map(n => `<div class="fd-pens"><div>${esc(n)}</div></div>`).join('')}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — ${name}.</div></div>`;
  }; })(docPaper);
}
// which sheet a document opens: the format's own (paper), its final classification (final), or the seeding session under
// its own name (session) and with its own name for the fastest lap (pole)
function fmtDocOpen(key, paper, final, session, pole) {
  const own = new RegExp('^' + key), seed = key + 'Seed';
  docPaper = (function (prev) { return function (doc) {
    const D = DOCV.set || (WK && WK.docs), raw = doc && doc.body;
    if (!raw) return prev.apply(this, arguments);
    if (own.test(raw.kind || '')) return paper(doc);
    const src = raw.ref && D ? (D.list.find(d => d.key === raw.ref) || {}).body : null;
    if (raw.kind === 'race' && (raw[key] || (src && src[key]))) return final(doc, Object.assign({}, src || {}, raw, { [key]: raw[key] || src[key] }));
    let out = prev.apply(this, arguments);
    if (raw.kind === 'quali' && (raw[seed] || (src && src[seed]))) out = out.replace(/Qualifying Session/g, session + ' Session').replace('POLE POSITION LAP', pole);
    return out;
  }; })(docPaper);
}

// ---------- the calendar archive ----------
// a finished weekend is kept on its result as result.<key>: pack(W) says what, after(kept, W) adds to it
function fmtKeep(key, pack, after) {
  applyRaceResult = (function (prev) { return function (G0, race, wk) {
    const out = prev.apply(this, arguments);
    try {
      const s = G0.results[G0.results.length - 1], W = wk && wk[key];
      if (s && W && W.cls) {
        s[key] = JSON.parse(JSON.stringify(pack(W)));
        s[key].ent = Object.fromEntries(wk.entries.map(e => [e.d.id, e.t.id]));
        if (after) after(s[key], W);
      }
    } catch (e) { }
    return out;
  }; })(applyRaceResult);
}
// a stand-in WK, so the panels of the weekend can draw a finished one
function fmtArchWK(r, k, key, S = r[key]) {
  const ents = Object.entries(S.ent || {}).map(([id, tid]) => ({ d: G.drivers[id], t: G.teams[tid] })).filter(e => e.d && e.t);
  return { [key]: S, entries: ents, track: TRACK_BY_ID[r.track] || roundTrack(G, k), round: k, stage: 'results', docs: null };
}
const fmtArchPts = r => new Map((r.rows || []).map(x => [x.id, x.pts]));
// the final classification; name(entry): the driver cell, days: day names of the commentary, cls: its extra classes
function fmtArchClass(r, S, days, cls, name = e => `${dkFlag(e.d.nat)} ${esc(e.d.name)}`) {
  const pts = fmtArchPts(r);
  return `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Pts</th></tr></thead><tbody>${S.cls.map((x, i) => { const e = fmtEnt(x.id); if (!e) return ''; return `<tr class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${name(e)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(x.how)}</td><td class="ra"><b>${pts.get(x.id) || 0}</b></td></tr>`; }).join('')}</tbody></table>${fmtArchComm(S, days, cls)}`;
}
const fmtArchComm = (S, days, cls) => (S.comm || []).length ? `<div class="wc-comm${cls}"><div class="wc-ch">🎙 The weekend in commentary</div>${fmtCommLines(S.comm, days)}</div>` : '';

// a line with its {tokens} filled from v, else from base; null if one is left
function fmtText(t, v, base) {
  const s = t.replace(/\{(\w+)\}/g, (m, k) => { const x = (v && v[k] != null) ? v[k] : base[k]; return x != null && x !== '' ? x : m; });
  return /\{\w+\}/.test(s) ? null : s;
}
// ---------- seasons where one format fills every round (Ladder, Time Hotel, Tier Breakout, Land Monopoly) ----------
// on(): the season runs · name · lottery: said when the
// Lottery Draw is ticked while the season runs (left out: the Lottery Draw may run too)
function fmtWholeSeason(on, name, lottery) {
  PLAN_WHOLE.push([on, name]);
  if (lottery) document.addEventListener('change', e => {
    const el = e.target; if (!el || !el.dataset || el.dataset.lot !== 'on' || el.dataset.lctx !== 'game' || !on()) return;
    if (el.checked) { e.stopImmediatePropagation(); el.checked = false; toast(lottery); }
  }, true);
}
// the starting grid in a given order (ids); drivers who are not in it go to the back, tie(a, b) decides between them
function fmtGridBy(order, tie = () => 0) {
  const ix = id => { const i = order.indexOf(id); return i < 0 ? 999 : i; };
  WK.grid = WK.entries.slice().sort((a, b) => ix(a.d.id) - ix(b.d.id) || tie(a, b));
}
// the switches of the season planner stop while a season format runs
function fmtPlannerBlock(key, text) {
  ['sprtog', 'sprall'].forEach(act => { const prev = A[act]; A[act] = function () { if (SPRP && SPRP[key]) return toast(text); return prev.apply(this, arguments); }; });
}
// every other weekend format is cleared
const sprClearAll = () => [sprPlanSet, sprH2Set, sprWCSet, sprCCSet, sprARSet, sprCWSet].forEach(f => { try { f().clear(); } catch (e) { } });
// the drivers' championship in the format's own order (order(): ids, best first); the others follow by points
const FMT_ORD = []; let FMT_LAST = null;
function fmtSeasonOrder(on, order) {
  FMT_ORD.push([on, order]);
  standingsDrivers = (function (prev) { return function (G0, upto, ptsOf) {
    const L = ptsOf ? null : on(G0) ? order() : FMT_LAST && FMT_LAST.on === on ? FMT_LAST.ids : null; if (!L) return prev.apply(this, arguments);
    const idx = new Map(L.map((id, i) => [id, i]));
    return prev.call(this, G0, upto, d => idx.has(d.id) ? 1e7 - idx.get(d.id) : -1e7 + (d.pts || 0));
  }; })(standingsDrivers);
}
// the last real season closes as a free career season, in which no format is on: its order is kept for the champion
endSeasonTimeline = (function (prev) { return function (G0) {
  const f = HIST.years[G0.year + 1] ? null : FMT_ORD.find(x => x[0](G0)); if (!f) return prev.apply(this, arguments);
  FMT_LAST = { on: f[0], ids: f[1]() }; try { return prev.apply(this, arguments); } finally { FMT_LAST = null; }
}; })(endSeasonTimeline);
