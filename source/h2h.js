// ===================== HEAD TO HEAD qualifying (custom format) =====================
// A single-elimination bracket. Before qualifying, each team's drivers are split at random between Pot A and Pot B and the
// host draws one from each pot to form every opening matchup. A head-to-head is 1 out lap + 3 timed laps with no return to
// the pits; the better average of the three wins. Only one matchup is on track at a time. Winners go on; from Round 2
// they are paired on their average (fastest v 2nd fastest, 3rd v 4th...). There are no byes: with an odd number of winners
// the fastest loser of that round is brought back. With an odd field, the driver left over after the draw races the fastest
// Round 1 loser in a playoff at the end of Round 1. When four or fewer are left, the losers race for P3 (if there are two), the winners for P1. Losers of each round
// are placed on the grid by their average, fastest first. Day 1 (Saturday morning, in place of FP3) runs the opening round;
// Day 2 runs the rest.
(function () {
  const Q = CR_DEF.find(d => d.k === 'quali'); if (!Q) return;
  Q.opts = Q.opts.filter(o => o[0] !== 'se'); // Sector Elimination has been retired
  const txt = 'A single-elimination bracket over two days. Each team\'s drivers are split at random into Pot A and Pot B, and you draw one from each pot to form every opening matchup. A head-to-head is one out lap then three timed laps with no return to the pits; the better average wins. One matchup on track at a time. From Round 2, winners are paired on their average: fastest v 2nd fastest, 3rd v 4th, and so on; there are no byes: with an odd number of winners the fastest loser of that round is brought back, and with an odd field the driver left over after the draw races the fastest Round 1 loser in a playoff at the end of Round 1. Day 1 (in place of FP3) runs the opening round, Day 2 the rest through to the P1 Position Match. Losers line up by their average time.';
  if (!Q.opts.some(o => o[0] === 'h2h')) Q.opts.push(['h2h', 'Head To Head (custom)', txt]);
})();
// saves that picked Sector Elimination go back to the default format
crApply = (function (prev) { return function (G0) { if (G0 && G0.cr && G0.cr.quali === 'se') delete G0.cr.quali; return prev.apply(this, arguments); }; })(crApply);

const qH2Hfmt = () => typeof qFmt === 'function' && qFmt() === 'h2h';
const qH2H = () => !!WK && WK.stage === 'quali' && (qH2Hfmt() || !!WK.h2gp);
const h2Day = d => WK && WK.h2gp ? (d === 1 ? 'Saturday' : 'Sunday') : 'Day ' + d;
const h2Ent = id => WK.entries.find(e => e.d.id === id);
// timed laps in a head-to-head: 3; in the Head To Head Grand Prix 3 in Round 1 and one more every round after
// (the P3 Position Match runs the same number as the P1 Position Match)
function h2NLaps(H, R) { if (!WK || !WK.h2gp || !H || !R) return 3; const i = H.rounds.indexOf(R); return 2 + H.rounds.slice(0, i < 0 ? H.rounds.length : i).filter(x => !x.p3).length + 1; }
const h2RoundName = (k, n) => k <= 2 ? 'P1 Position Match' : 'Round ' + n;
function h2Stat(side) {
  if (!side) return null;
  const v = side.laps.filter(t => t != null);
  return { n: side.laps.length || 3, valid: v.length, avg: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, best: v.length ? Math.min(...v) : null, crash: !!side.crash };
}
// more valid laps first (a crash always loses), then the lower average, then the best single lap
const h2Key = s => s ? [s.crash ? 1 : -s.valid, s.avg != null ? s.avg : 1e9, s.best != null ? s.best : 1e9] : [2, 1e9, 1e9];
const h2Cmp = (x, y) => { const a = h2Key(x), b = h2Key(y); for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
const h2Side = (m, id) => m.a === id ? m.ra : m.b === id ? m.rb : null;

// ---------- pots and the draw ----------
function h2Ensure() {
  const QS = WK.Q; if (QS.h2h) return QS.h2h;
  const teams = new Map(); WK.entries.forEach(e => { const k = e.t.id || e.t.name; if (!teams.has(k)) teams.set(k, []); teams.get(k).push(e.d.id); });
  const A = [], B = [];
  teams.forEach(ids => { ids = ids.slice().sort(() => Math.random() - 0.5); ids.forEach((id, i) => { const toA = i === 0 ? Math.random() < 0.5 : i === 1 ? !A.includes(ids[0]) : A.length < B.length || (A.length === B.length && Math.random() < 0.5); (toA ? A : B).push(id); }); });
  QS.h2h = { pots: { A: A.slice(), B: B.slice() }, potsAll: { A, B }, pick: null, drawn: [], rounds: [], done: false };
  return QS.h2h;
}
const h2Drawn = H => !H.pots.A.length && !H.pots.B.length && H.pick == null;
function h2DrawOne(H) {
  if (h2Drawn(H)) return null;
  const take = p => H.pots[p].splice(Math.floor(Math.random() * H.pots[p].length), 1)[0];
  if (H.pick == null) { const p = H.pots.A.length ? 'A' : 'B'; H.pick = take(p); H.pickPot = p; if (!H.pots.A.length && !H.pots.B.length) { H.drawn.push({ a: H.pick, b: null, po: true }); H.pick = null; } }
  else { const p = H.pots.B.length && H.pickPot === 'A' ? 'B' : H.pots.A.length ? 'A' : 'B'; H.drawn.push({ a: H.pick, b: take(p) }); H.pick = null; }
  if (h2Drawn(H) && !H.rounds.length) h2BuildR1(H);
  return H.drawn[H.drawn.length - 1];
}
function h2BuildR1(H) {
  const n = H.drawn.reduce((s, m) => s + (m.b ? 2 : 1), 0);
  H.rounds = [{ name: h2RoundName(n, 1), day: 1, semi: n > 2 && n <= 4, final: n <= 2, matches: H.drawn.map(m => m.bye ? { a: m.a, b: null, bye: true, done: true, w: m.a } : m.po ? { a: m.a, b: null, po: true } : { a: m.a, b: m.b }) }];
}
// winners ranked by their most recent head-to-head: more valid laps first, then the better average, then the best lap
function h2Seed(H, ids) {
  const st = id => { let m = null; H.rounds.forEach(R => R.matches.forEach(x => { if (x.done && !x.bye && (x.a === id || x.b === id)) m = x; })); return m ? h2Stat(h2Side(m, id)) : null; };
  const S = new Map(ids.map(id => [id, st(id)]));
  return ids.slice().sort((a, b) => h2Cmp(S.get(a), S.get(b)) || ids.indexOf(a) - ids.indexOf(b));
}
// the fastest loser of a round: more valid laps first, then the better average (anyone may come back more than once)
function h2FastLoser(R, skip, still) {
  const L = R.matches.filter(m => m.done && !m.bye && m.l && m !== skip && !(still && still.includes(m.l))).map(m => ({ id: m.l, s: h2Stat(h2Side(m, m.l)) }));
  L.sort((x, y) => h2Cmp(x.s, y.s));
  return L.length ? L[0].id : null;
}
// Round 1 playoff: once every other Round 1 match is done, the leftover driver meets the fastest loser
function h2FillPO(R, m) {
  if (!m.po || m.b || R.matches.some(x => x !== m && !x.done)) return false;
  m.b = h2FastLoser(R, m); m.ll = m.b;
  return !!m.b;
}
// next round from the winners, seeded on their average
function h2Next(H) {
  const last = H.rounds[H.rounds.length - 1];
  if (last.final || last.p3) { H.done = true; return; }
  const W = last.matches.map(m => m.w), L = last.matches.filter(m => !m.bye).map(m => m.l);
  // no byes: an odd number of winners brings back the fastest loser of the round just run
  let ll = null;
  if (!last.semi && W.length > 2 && W.length % 2) { ll = h2FastLoser(last, null, W); if (ll) W.push(ll); }
  const k = W.length;
  if (last.semi) {
    if (L.length >= 2) H.rounds.push({ name: 'P3 Position Match', day: 2, p3: true, matches: [{ a: L[0], b: L[1] }] });
    H.rounds.push({ name: 'P1 Position Match', day: 2, final: true, matches: [{ a: W[0], b: W[1] }] });
    return;
  }
  if (k <= 1) { H.done = true; return; }
  if (k === 2) { H.rounds.push({ name: 'P1 Position Match', day: 2, final: true, matches: [{ a: W[0], b: W[1] }] }); return; }
  // from Round 2 the winners are seeded on their average (more valid laps first, then the better average; a driver coming
  // brought back as the fastest loser uses that losing average): fastest v 2nd, 3rd v 4th...
  const seed = h2Seed(H, W), ms = [];
  for (let j = 0; j < seed.length; j += 2) { const m = { a: seed[j], b: seed[j + 1] }; if (ll && (m.a === ll || m.b === ll)) m.ll = ll; ms.push(m); }
  H.rounds.push({ name: h2RoundName(k, H.rounds.filter(R => !R.p3 && !R.final).length + 1), day: 2, semi: k <= 4, ll, matches: ms });
}
// classification: placed (P1/P3 matches), then drivers still in, then each round's losers (latest round first) by average
function h2Classify(H) {
  const out = [], seen = new Set();
  const lastM = id => { let m = null; H.rounds.forEach(R => R.matches.forEach(x => { if (x.done && !x.bye && (x.a === id || x.b === id)) m = x; })); return m; };
  const add = (id, how) => { if (id && !seen.has(id)) { seen.add(id); const m = lastM(id); out.push({ id, m, s: m ? h2Stat(h2Side(m, id)) : null, how }); } };
  const F = H.rounds.find(R => R.final), T = H.rounds.find(R => R.p3);
  if (F && F.matches[0].done) { add(F.matches[0].w, 'P1 Position Match · won'); add(F.matches[0].l, 'P1 Position Match · lost'); }
  if (T && T.matches[0].done) { add(T.matches[0].w, 'P3 Position Match · won'); add(T.matches[0].l, 'P3 Position Match · lost'); }
  const losers = new Set(); H.rounds.forEach(R => R.matches.forEach(m => { if (m.done && m.l) losers.add(m.l); if (m.done && m.w) losers.delete(m.w); }));
  const inn = []; H.rounds.forEach(R => R.matches.forEach(m => [m.a, m.b].forEach(id => { if (id && !losers.has(id) && !seen.has(id) && !inn.includes(id)) inn.push(id); })));
  inn.map(id => ({ id, m: lastM(id) })).sort((x, y) => h2Cmp(x.m ? h2Stat(h2Side(x.m, x.id)) : null, y.m ? h2Stat(h2Side(y.m, y.id)) : null)).forEach(x => add(x.id, 'still in'));
  for (let i = H.rounds.length - 1; i >= 0; i--) {
    const R = H.rounds[i]; if (R.final || R.p3) continue;
    R.matches.filter(m => m.done && m.l && !seen.has(m.l)).map(m => ({ id: m.l, s: h2Stat(h2Side(m, m.l)) })).sort((x, y) => h2Cmp(x.s, y.s)).forEach(x => add(x.id, R.name + ' · lost'));
  }
  WK.entries.forEach(e => add(e.d.id, 'no run'));
  return out;
}

qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key !== 'Q' || !qH2H()) return I;
  const day = Math.min(2, I.QS.stage);
  return Object.assign(I, { label: WK.h2gp ? `Head To Head Grand Prix · ${h2Day(day)}` : `Head To Head · Day ${day}`, dur: 1e7, cut: 0, runs: 1, single: true, h2h: true, day });
}; })(qualiInfo);
// Day 1 takes FP3's place on a normal weekend
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (WK && G && typeof isH2GP === 'function' && isH2GP(G, G.round)) { WK.h2gp = true; WK.sprint = false; WK.sessions = Math.min(2, WK.sessions); }
  else if (WK && G && qH2Hfmt() && !WK.sprint && WK.sessions >= 3) { WK.sessions = 2; WK.h2hFP3 = true; }
  return r;
}; })(startWeekend);

// ---------- the live session: one matchup on track at a time ----------
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    this.h2h = null;
    if (qH2H()) this.h2Init();
  }
  h2Init() {
    const QS = WK.Q, day = QS.stage === 1 ? 1 : 2, H0 = h2Ensure();
    while (!h2Drawn(H0)) h2DrawOne(H0);
    const H = JSON.parse(JSON.stringify(H0));
    if (day === 2 && H.rounds.length === 1) h2Next(H);
    this.h2h = { H, day, cur: null, hold: 25, red: 0 };
    this.elapsed = true; this.dur = 1e7; this.cut = 0; this.elim = null; this.log = []; this.events = [];
    this.cars.forEach(c => { c.runs = []; c.h2 = null; });
    const todo = H.rounds.filter(R => R.day === day || day === 2).reduce((s, R) => s + R.matches.filter(m => !m.done).length, 0);
    this.msg(`🟢 ${WK.h2gp ? 'Head To Head Grand Prix' : 'Head To Head'} · ${h2Day(day)} is under way — ${day === 1 ? H.rounds[0].name + ', ' + todo + ' matches' : H.rounds[H.rounds.length - 1].name + ' to the P1 Position Match'}. One matchup on track at a time: an out lap, then three timed laps with no return to the pits; the better average goes through.`, true);
  }
  h2Car(id) { return this.cars.find(c => c.d.id === id); }
  h2Pending() {
    const H = this.h2h.H;
    for (let guard = 0; guard < 20; guard++) {
      for (const R of H.rounds) { const m = R.matches.find(m => !m.done); if (m) { if (m.po && !m.b && h2FillPO(R, m)) this.msg(`↩️ Round 1 playoff: ${h2Ent(m.a).d.name} v ${h2Ent(m.b).d.name}, the fastest Round 1 loser`, true); if (!m.b) { m.done = true; m.w = m.a; continue; } return { R, m }; } }
      if (this.h2h.day === 1 || H.done) return null;
      const n0 = H.rounds.length; h2Next(H); if (H.rounds.length === n0) { H.done = true; return null; }
      const R = H.rounds[H.rounds.length - 1];
      this.msg(`🔁 ${R.p3 ? 'P3 and P1 Position Matches' : R.name}: ${H.rounds.slice(n0).map(R => R.matches.map(m => m.bye ? `${h2Ent(m.a).d.code} (bye)` : `${h2Ent(m.a).d.code} v ${h2Ent(m.b).d.code}`).join(', ')).join(' · ')}${R.ll ? ` · ↩️ ${h2Ent(R.ll).d.name} is back as the fastest loser` : ''}`, true);
    }
    return null;
  }
  h2Plan(c, t0, n = 3) {
    const base = this.base; let st = t0; c.runs = [];
    for (let i = 0; i < n; i++) {
      const q = qualiLap(this.G, c.e, this.track, this.wet, c.risk), crash = q.crash && Math.random() < 0.35;
      let pace = q.crash ? null : q.t; if (pace == null) { const q2 = qualiLap(this.G, c.e, this.track, this.wet, 'safe'); pace = q2.t || base * 1.01; }
      const fly = pace + 0.09 * i + 0.03 * i * i; // the tyres fade over the run
      const OL = i === 0 ? base * 1.4 * rnd(0.97, 1.03) : 0.001, IL = i === n - 1 ? base * 1.45 * rnd(0.97, 1.03) : 0.001;
      const r = { start: st, OL, IL, fly, crash, crashAt: rnd(0.15, 0.95), done: false, aborted: false, h2i: i };
      r._sp = dkSplit(this.track, fly, c.d.id + ':h2' + this.h2h.day + ':' + st.toFixed(1));
      c.runs.push(r); st += OL + fly + IL;
      if (crash) break;
    }
  }
  h2Start(R, m) {
    const a = this.h2Car(m.a), b = this.h2Car(m.b), t0 = this.t + 1, aFirst = Math.random() < 0.5;
    const n = m.n = R.n = h2NLaps(this.h2h.H || (WK.Q && WK.Q.h2h), R);
    m.ra = { laps: Array(n).fill(null), del: Array(n).fill(false), crash: false }; m.rb = { laps: Array(n).fill(null), del: Array(n).fill(false), crash: false }; m.day = this.h2h.day;
    a.h2 = { m, side: m.ra }; b.h2 = { m, side: m.rb };
    this.h2Plan(a, t0 + (aFirst ? 0 : 3), n); this.h2Plan(b, t0 + (aFirst ? 3 : 0), n);
    this.h2h.cur = { R, m, a, b };
    const no = R.matches.filter(x => !x.bye).indexOf(m) + 1, of = R.matches.filter(x => !x.bye).length;
    this.msg(`🚦 ${R.name}${of > 1 ? ` · match ${no}/${of}` : ''}: ${a.d.name} v ${b.d.name}`, a.fav || a.player || b.fav || b.player || R.final || R.p3);
  }
  lapDone(c, lt) {
    if (!this.h2h) return super.lapDone(c, lt);
    const r = c.runs.find(r => r.timed && !r._h2); if (r) r._h2 = 1;
    const res = super.lapDone(c, lt);
    if (r && c.h2) {
      const i = r.h2i, side = c.h2.side, del = !!(c.p3del && c.p3del.has(c.laps));
      if (del) side.del[i] = true; else side.laps[i] = lt;
      const s = h2Stat(side), o = this.h2h.cur && (this.h2h.cur.a === c ? this.h2h.cur.b : this.h2h.cur.a), os = o && o.h2 ? h2Stat(o.h2.side) : null;
      this.msg(`⏱ ${c.d.code} lap ${i + 1}: ${del ? 'DELETED' : fmtTime(lt)}${s.avg != null ? ` · average ${fmtTime(s.avg)}` : ''}${os && os.valid === s.valid && os.avg != null && s.avg != null ? ` (${s.avg <= os.avg ? '−' : '+'}${Math.abs(s.avg - os.avg).toFixed(3)} on ${o.d.code})` : ''}`, c.fav || c.player);
    }
    return res;
  }
  crash(c, r) {
    if (!this.h2h) return super.crash(c, r);
    c.out = true; c.phase = 'crashed';
    if (c.h2) c.h2.side.crash = true;
    const cur = this.h2h.cur, o = cur ? (cur.a === c ? cur.b : cur.b === c ? cur.a : null) : null;
    this.msg(`🟥 RED FLAG — ${c.d.name} crashes and loses the head-to-head${o ? `; ${o.d.name} goes through` : ''}`, true);
    if (o && !o.out) o.runs.forEach(rr => { if (rr.done || rr.aborted) return; if (this.t < rr.start + rr.OL) rr.done = true; else if (this.t < rr.start + rr.OL + rr.fly) { rr.aborted = true; rr.abortT = this.t; } });
    this.h2h.red = this.t + 90; this.h2h.hold = this.t + 90;
  }
  h2End(cur) {
    const m = cur.m; m.sa = h2Stat(m.ra); m.sb = h2Stat(m.rb);
    let c = h2Cmp(m.sa, m.sb); if (c === 0) c = Math.random() < 0.5 ? -1 : 1;
    m.w = c < 0 ? m.a : m.b; m.l = c < 0 ? m.b : m.a; m.done = true; m.at = this.t;
    const W = this.h2Car(m.w), L = this.h2Car(m.l), sw = c < 0 ? m.sa : m.sb, sl = c < 0 ? m.sb : m.sa;
    const why = sl.crash ? `${L.d.code} crashed` : sl.valid < sw.valid ? `${L.d.code} had ${sl.n - sl.valid} lap${sl.n - sl.valid > 1 ? 's' : ''} deleted` : `average ${fmtTime(sw.avg)} v ${fmtTime(sl.avg)}, ${(sl.avg - sw.avg).toFixed(3)}s`;
    this.msg(`🏁 ${cur.R.final ? '🏆 ' : ''}${W.d.name} beats ${L.d.name} — ${why}${cur.R.final ? (WK.h2gp ? ' · WINS THE GRAND PRIX' : ' · POLE POSITION') : cur.R.p3 ? ' · P3' : ''}`, true);
    cur.a.h2 = null; cur.b.h2 = null;
  }
  clock() { return this.h2h ? this.t : super.clock(); }
  nextElim() { return this.h2h ? null : super.nextElim(); }
  order() {
    if (!this.h2h) return super.order();
    return h2Classify(this.h2h.H).map(x => this.h2Car(x.id)).filter(Boolean);
  }
  step(dt) {
    if (!this.h2h) return super.step(dt);
    if (this.done) return;
    super.step(dt);
    if (this.done) return;
    const X = this.h2h, cur = X.cur;
    if (cur) {
      const fin = c => c.out || c.runs.every(r => r.done);
      if (fin(cur.a) && fin(cur.b)) { this.h2End(cur); X.cur = null; X.hold = Math.max(X.hold, this.t + 15); }
      return;
    }
    if (this.t < X.hold) return;
    const nx = this.h2Pending();
    if (!nx) return this.h2Final();
    this.h2Start(nx.R, nx.m);
  }
  h2Final() {
    this.chequered = true; const H = this.h2h.H;
    if (this.h2h.day === 1) { const R = H.rounds[0], W = R.matches.map(m => h2Ent(m.w).d.code); this.msg(`📋 ${h2Day(1)} complete — through to ${h2Day(2)}: ${W.join(', ')}`, true); }
    else { const c = h2Classify(H); this.msg(`🏆 ${WK.h2gp ? 'WINNER' : 'POLE POSITION'}: ${h2Ent(c[0].id).d.name} · P2 ${h2Ent(c[1].id).d.code}${c[2] ? ' · P3 ' + h2Ent(c[2].id).d.code : ''}${c[3] ? ' · P4 ' + h2Ent(c[3].id).d.code : ''}`, true); }
    this.finish();
  }
  finish() {
    if (!this.h2h) return super.finish();
    if (this.done) return;
    super.finish();
    const H = this.h2h.H, cls = h2Classify(H), byId = new Map(this.result.map(r => [r.e.d.id, r]));
    const res = cls.map(x => { const r = byId.get(x.id) || { e: h2Ent(x.id), laps: 0 }; return Object.assign(r, { t: x.s ? x.s.avg : null, lap: x.s ? x.s.best : null, crash: !!(x.s && x.s.crash && x.s.valid === 0), h2: { how: x.how, valid: x.s ? x.s.valid : 0, n: x.s ? x.s.n : 3, avg: x.s ? x.s.avg : null } }); });
    this.result = res; this.result.h2h = H;
  }
};
A.h2skip = () => { const Q = curQS() && curQS().live; if (!Q || !Q.h2h || Q.done) return; const m0 = Q.h2h.cur && Q.h2h.cur.m; let n = 0;
  if (m0) while (!Q.done && !m0.done && n++ < 100000) Q.step(0.5);
  else { while (!Q.done && !Q.h2h.cur && n++ < 100000) Q.step(0.5); const m1 = Q.h2h.cur && Q.h2h.cur.m; while (m1 && !Q.done && !m1.done && n++ < 100000) Q.step(0.5); }
  if (typeof dkUpdate === 'function') dkUpdate(); };

applyQualiStage = (function (prev) { return function (QS, res) {
  if (!qH2H() || QS !== WK.Q) return prev.apply(this, arguments);
  if (res.h2h) QS.h2h = res.h2h;
  if (QS.stage === 1) { QS.h2d1 = res; QS.stage = 2; return; }
  const d1 = new Map((QS.h2d1 || []).map(r => [r.e.d.id, r.laps || 0]));
  res.forEach(r => { r.laps = (r.laps || 0) + (d1.get(r.e.d.id) || 0); });
  QS.rounds = [{ stage: 1, res }]; QS.top = res; QS.stage = 4; WK.grid = res.map(r => r.e);
}; })(applyQualiStage);
runQualiSession = (function (prev) { return function (G0, wk, list, stage, risks) {
  if (!qH2H() || wk !== WK) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: risks || {} }); let n = 0;
  while (!Q.done && n++ < 100000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
A.qskip = (function (prev) { return function () { const Q = curQS() && curQS().live; if (!Q || !Q.h2h) return prev.apply(this, arguments); let n = 0; while (!Q.done && n++ < 100000) Q.step(0.5); }; })(A.qskip);
A.qlive = (function (prev) { return function () { if (qH2H() && WK.Q.stage === 1) { const H = h2Ensure(); while (!h2Drawn(H)) h2DrawOne(H); } return prev.apply(this, arguments); }; })(A.qlive);
A.h2draw = () => { if (!qH2H()) return; const H = h2Ensure(); h2DrawOne(H); if (typeof autosave === 'function') autosave(); render(); };
A.h2drawall = () => { if (!qH2H()) return; const H = h2Ensure(); while (!h2Drawn(H)) h2DrawOne(H); if (typeof autosave === 'function') autosave(); render(); };

// ---------- shared pieces: driver chip, bracket ----------
function h2Chip(id, extra) {
  const e = h2Ent(id); if (!e) return '<span class="h2c q">Fastest R1 loser</span>';
  return `<span class="h2c ${isMine(e) || (G.follow === id) ? 'me' : ''} ${extra || ''}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}" data-prof="${id}"><i></i><b>${e.d.num || ''}</b>${esc(e.d.name)}</span>`;
}
// live lap counter for a driver in the matchup on track: one dot per timed lap (done, deleted, running, to come)
function h2LapCtr(cur, m, id) {
  const sd = h2Side(m, id), c = cur.a && cur.a.d.id === id ? cur.a : cur.b && cur.b.d.id === id ? cur.b : null;
  if (!sd || !c) return '';
  const n = sd.laps.length, done = sd.laps.filter((x, i) => x != null || sd.del[i]).length;
  const run = c.phase === 'flying' ? done : -1;
  const dots = sd.laps.map((x, i) => `<i class="${sd.del[i] ? 'x' : x != null ? 'd' : i === run ? 'c' : ''}"></i>`).join('');
  const txt = sd.crash || c.phase === 'crashed' ? 'CRASH' : c.phase === 'out' ? 'OUT LAP' : c.phase === 'flying' ? `LAP ${done + 1}/${n}` : c.phase === 'in' || done >= n ? `IN · ${done}/${n}` : `${done}/${n}`;
  return `<span class="h2lc ${sd.crash ? 'r' : ''}" title="${done} of ${n} timed laps done"><b>${txt}</b><span class="h2dots">${dots}</span></span>`;
}
function h2BracketHTML(H, live) {
  if (!H.rounds.length) return '';
  const cur = live && live.cur ? live.cur.m : null;
  const side = (m, id) => {
    if (!id) return m.po ? `<div class="h2p"><span class="h2c q">Fastest R1 loser</span></div>` : `<div class="h2p bye"><span class="h2c bye">BYE</span></div>`;
    const s = m.done && !m.bye ? h2Stat(h2Side(m, id)) : cur === m ? h2Stat(h2Side(m, id)) : null;
    return `<div class="h2p ${m.done && m.w === id && !m.bye ? 'w' : ''} ${m.done && m.l === id ? 'l' : ''}">${h2Chip(id)}${m.ll === id ? '<span class="h2ll" title="Brought back as the fastest loser">↩ LL</span>' : ''}${cur === m ? h2LapCtr(live.cur, m, id) : ''}<em>${s ? (s.crash ? 'CRASH' : s.avg != null ? fmtTime(s.avg) + (s.valid < s.n && m.done ? '*' : '') : '—') : m.bye ? 'BYE' : ''}</em></div>`;
  };
  return `<div class="h2b">${H.rounds.map(R => `<div class="h2col ${R.final ? 'fin' : R.p3 ? 'p3' : ''}"><div class="h2rt">${esc(R.name)}<small>${h2Day(R.day || 2)}</small></div><div class="h2ms">${R.matches.map(m => `<div class="h2m ${cur === m ? 'live' : ''} ${m.bye ? 'isbye' : ''}">${side(m, m.a)}${m.bye ? '' : side(m, m.b)}</div>`).join('')}</div></div>`).join('')}</div>
  <div class="dk-mut h2note">* fewer valid laps than the match had (deleted or crashed). More valid laps beats fewer; then the better average. ↩ LL = brought back as the fastest loser.</div>`;
}
function h2DrawHTML(H) {
  const pot = (p, nm) => `<div class="h2pot"><div class="h2rt">Pot ${p}<small>${H.pots[p].length} left</small></div><div class="h2balls">${H.potsAll[p].map(id => `<span class="h2ball ${H.pots[p].includes(id) ? '' : 'gone'}">${h2Chip(id)}</span>`).join('')}</div></div>`;
  const mt = H.drawn.map((m, i) => `<div class="h2dm"><span class="n">${m.bye ? 'BYE' : m.po ? 'Playoff' : 'Match ' + (i + 1)}</span>${h2Chip(m.a)}${m.bye ? '<span class="vs">through to the next round</span>' : m.po ? '<span class="vs">v the fastest Round 1 loser, after the other matches</span>' : `<span class="vs">v</span>${h2Chip(m.b)}`}</div>`).join('');
  const pend = H.pick != null ? `<div class="h2dm pend"><span class="n">Match ${H.drawn.length + 1}</span>${h2Chip(H.pick)}<span class="vs">v</span><span class="h2c q">?</span></div>` : '';
  return `<div class="h2draw"><div class="h2pots">${pot('A')}${pot('B')}</div><div class="h2dl"><div class="h2rt">The draw<small>${H.drawn.length} drawn</small></div>${mt}${pend}${!mt && !pend ? '<div class="dk-mut">Draw a driver from Pot A, then one from Pot B, to form each head-to-head.</div>' : ''}</div></div>`;
}
function h2ResTable(QS) {
  const res = QS.rounds[QS.rounds.length - 1].res, p = res[0];
  return `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l">Result</th><th class="ra">Average</th><th class="ra hm">Best</th></tr></thead><tbody>${res.map((r, i) => {
    const e = r.e; return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l">${esc(r.h2 ? r.h2.how : '')}</td><td class="ra">${r.t != null ? fmtTime(r.t) + (r.h2 && r.h2.valid < 3 ? '*' : '') : 'NO TIME'}</td><td class="ra hm">${r.lap != null ? fmtTime(r.lap) : ''}</td></tr>`; }).join('')}</tbody></table>`;
}

// ---------- qualifying page (draw, Day 1, Day 2, result) ----------
function h2Page(QS) {
  const H = h2Ensure(), st = QS.stage, done = st > 3, drawing = st === 1 && !h2Drawn(H), t = WK.track;
  let title, box, foot;
  if (drawing) {
    title = `${WK.h2gp ? 'Head To Head Grand Prix Draw' : 'Head To Head Draw'} - ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${G.spectator ? 'YOU ARE THE HOST' : 'THE HOST DRAWS'} · ${H.potsAll.A.length + H.potsAll.B.length} DRIVERS</span>`;
    box = h2DrawHTML(H);
    foot = `<span class="dk-mut kbhint">Draw one driver from Pot A, then one from Pot B, for each matchup.</span><span class="sp"></span><button data-a="h2drawall">Draw the rest</button><button class="pri" data-a="h2draw" data-enter="1">Draw from Pot ${H.pick == null ? (H.pots.A.length ? 'A' : 'B') : (H.pots.B.length ? 'B' : 'A')}</button>`;
  } else if (!done) {
    title = `${WK.h2gp ? 'Head To Head Grand Prix' : 'Head To Head'} · ${h2Day(st)} - ${esc(t.short)}<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${st === 1 ? (WK.h2hFP3 ? 'SATURDAY MORNING · IN PLACE OF FP3 · ' : '') + H.rounds[0].name.toUpperCase() : 'ROUND 2 TO THE P1 POSITION MATCH'} · ONE MATCHUP ON TRACK AT A TIME</span>`;
    box = (st === 2 ? `<div class="h2sub">${h2Day(1)} results — the bracket so far</div>` : `<div class="h2sub">The draw is made — 1 out lap + ${WK.h2gp ? '3 timed laps in Round 1 and one more every round' : '3 timed laps'}, no return to the pits, the better average goes through</div>`) + h2BracketHTML(H);
    foot = `<span class="dk-mut kbhint">Press ENTER/SPACE or click Watch live.</span><span class="sp"></span><button data-a="runq">Skip ${h2Day(st)}</button><button class="pri" data-a="qlive" data-enter="1">Watch ${h2Day(st)} live</button>`;
  } else {
    title = `${WK.h2gp ? 'Head To Head Grand Prix — Final Bracket' : 'Head To Head Results'} - ${esc(t.short)}<span class="dk-mut">${WK.h2gp ? 'This is the Grand Prix result: losers of each round are classified by their average time' : 'Losers of each round line up by their average time'}</span>`;
    box = h2ResTable(QS) + `<div class="h2sub">The bracket</div>` + h2BracketHTML(H);
    foot = `<span class="dk-mut kbhint">Press ENTER/SPACE or click Continue.</span><span class="sp"></span><button data-a="dkqexport">Export Logs</button><button class="pri" data-a="togrid" data-enter="1">${WK.h2gp ? 'Confirm the result' : 'Continue'}</button>`;
  }
  return { title, box, foot };
}
deskQualiRes = (function (prev) { return function (key) {
  const html = prev.apply(this, arguments);
  if (key !== 'Q' || !qH2H()) return html;
  const P = h2Page(WK.Q);
  return html.replace(/<div class="dk-fptitle">[\s\S]*?<\/span><\/div>/, `<div class="dk-fptitle">${P.title}</div>`)
    .replace(/<div class="dk-fpbox">[\s\S]*$/, `<div class="dk-fpbox h2box">${P.box}</div><div class="dk-fpfoot">${P.foot}</div></div>`);
}; })(deskQualiRes);
wkQuali = (function (prev) { return function (key) {
  if (key !== 'Q' || !qH2H() || (WK.Q.live && !WK.Q.live.done)) return prev.apply(this, arguments);
  const P = h2Page(WK.Q);
  return `<div class="card hl h2card"><h3>${P.title.replace(/<span class="dk-mut">/, '<div class="small mut">').replace(/<\/span>$/, '</div>')}</h3><div class="h2box">${P.box}</div><div class="row" style="margin-top:10px">${P.foot.replace(/<span class="dk-mut kbhint">[\s\S]*?<\/span>/, '')}</div></div>`;
}; })(wkQuali);

// ---------- broadcast: match, bracket, results ----------
function h2Sess(S) {
  const X = S.h2h, cur = X.cur, R = cur ? cur.R : null;
  const DD = h2Day(X.day).toUpperCase();
  if (S.chequered) return `HEAD TO HEAD · ${DD} · COMPLETE`;
  if (!R) return `HEAD TO HEAD · ${DD} · NEXT MATCHUP · ${fmtClock(S.t)}`;
  const real = R.matches.filter(m => !m.bye), no = real.indexOf(cur.m) + 1;
  return `${DD} · ${esc(R.name.toUpperCase())}${real.length > 1 ? ` · MATCH ${no}/${real.length}` : ''} · ${fmtClock(S.t)}`;
}
function h2Status(S, c) {
  if (!c) return ['', ''];
  if (c.phase === 'crashed') return ['CRASHED', 'r'];
  if (S.t < S.h2h.red) return ['RED FLAG', 'r'];
  if (c.phase === 'out') return ['OUT LAP', 'g'];
  if (c.phase === 'flying') { const r = dkQRun(S, c); return [`LAP ${r ? r.h2i + 1 : '?'} · ${Math.round(c.frac * 100)}%`, 'pu']; }
  if (c.phase === 'in') return ['IN LAP', 'y'];
  return ['PIT', 'dim'];
}
function h2Upcoming(S, n) {
  const H = S.h2h.H, list = [];
  H.rounds.forEach(R => R.matches.forEach(m => { if (!m.done && (!S.h2h.cur || S.h2h.cur.m !== m)) list.push({ R, m }); }));
  return list.slice(0, n);
}
function h2MatchPanel(S, tele) {
  const X = S.h2h, cur = X.cur, H = X.H;
  const last = (() => { let r = null; H.rounds.forEach(R => R.matches.forEach(m => { if (m.done && !m.bye && (!r || (m.day || 1) * 1e7 + m.at > (r.m.day || 1) * 1e7 + r.m.at)) r = { R, m }; /* Sunday's clock restarts at zero, so the day counts first */ })); return r; })();
  let main = '';
  if (cur) {
    const rows = [cur.a, cur.b].map(c => {
      const side = c === cur.a ? cur.m.ra : cur.m.rb, s = h2Stat(side), o = c === cur.a ? cur.b : cur.a, os = h2Stat(o === cur.a ? cur.m.ra : cur.m.rb), [st, sc] = h2Status(S, c);
      const lead = s.avg != null && os.avg != null && s.valid >= os.valid ? s.avg - os.avg : null;
      const r = c.phase === 'flying' ? dkQRun(S, c) : null;
      const lap = i => side.del[i] ? '<span class="h2del">DELETED</span>' : side.laps[i] != null ? dkT(side.laps[i]) : r && r.h2i === i ? `<span class="dk-mut">${[0, 1, 2].map(k => c.frac >= (k + 1) / 3 ? r._sp[k].toFixed(1) : '').filter(Boolean).join(' · ') || '···'}</span>` : '—';
      // three laps to a line: a longer match takes more lines; name, status, average and gap sit on the first
      const n = side.laps.length, lines = Math.ceil(n / 3), multi = lines > 1, span = '';
      const cell = i => i < n ? `<td>${multi ? `<small class="h2ln">L${i + 1}</small>` : ''}${lap(i)}</td>` : '<td></td>';
      const attrs = `class="${isMine(c.e) || c.fav ? 'me' : ''} ${multi ? 'h2ml' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}"`;
      let html = `<tr ${attrs}><td class="l"${span}>${esc(dkShort(c.d))}</td><td${span}><span class="se-st ${sc}">${st}</span></td>${cell(0)}${cell(1)}${cell(2)}<td class="h2avg"${span}>${s.crash ? 'CRASH' : s.avg != null ? dkT(s.avg) : '—'}</td><td${span}>${lead == null ? '' : lead <= 0 ? '<span class="h2up">AHEAD</span>' : '+' + lead.toFixed(3)}</td></tr>`;
      for (let L = 1; L < lines; L++) html += `<tr ${attrs.replace('h2ml', 'h2ml h2cont')}><td class="l"></td><td></td>${cell(L * 3)}${cell(L * 3 + 1)}${cell(L * 3 + 2)}<td></td><td></td></tr>`;
      return html;
    }).join('');
    const n = cur.m.n || 3, lapHead = n > 3 ? `<th colspan="3">Timed laps · ${n}</th>` : Array.from({ length: n }, (_, i) => `<th>Lap ${i + 1}</th>`).join('');
    main = `<div class="h2tw"><table class="dkt h2t"><thead><tr><th class="l">${esc(cur.R.name)}</th><th>Status</th>${lapHead}<th>Average</th><th>Δ</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  } else if (!S.chequered) {
    const nx = h2Upcoming(S, 1)[0];
    main = `<div class="h2wait">${X.red > S.t ? '🟥 Red flag — the track is being cleared' : 'Next matchup heading out'}${nx ? `<div class="h2vs">${h2Chip(nx.m.a)}<span>v</span>${h2Chip(nx.m.b)}</div><div class="dk-mut">${esc(nx.R.name)}</div>` : ''}</div>`;
  } else main = `<div class="h2wait">Day ${X.day} complete</div>`;
  if (tele) return main;
  const lr = last ? `<div class="h2last"><span class="dk-mut">Last result · ${esc(last.R.name)}</span>${h2Chip(last.m.w, 'win')}<span>beat</span>${h2Chip(last.m.l)}<span class="dk-mut">${(() => { const a = h2Stat(h2Side(last.m, last.m.w)), b = h2Stat(h2Side(last.m, last.m.l)); return b.crash ? 'crash' : a.avg != null && b.avg != null && a.valid === b.valid ? '+' + (b.avg - a.avg).toFixed(3) : 'deleted lap'; })()}</span></div>` : '';
  const up = h2Upcoming(S, 4).map(x => `<div class="h2up1"><span class="dk-mut">${esc(x.R.name)}</span>${h2Chip(x.m.a)}<span>v</span>${h2Chip(x.m.b)}</div>`).join('');
  return main + lr + (up ? `<div class="h2sub">Up next</div>${up}` : '');
}
function h2ResList(S) {
  const H = S.h2h.H, done = []; H.rounds.forEach(R => R.matches.forEach(m => { if (m.done && !m.bye) done.push({ R, m }); }));
  if (!done.length) return '<div class="dk-mut se-none">No results yet.</div>';
  return `<table class="dkt h2t"><thead><tr><th class="l">Round</th><th class="l">Winner</th><th>Average</th><th class="l">Loser</th><th>Average</th><th>Margin</th></tr></thead><tbody>${done.reverse().map(({ R, m }) => {
    const a = h2Stat(h2Side(m, m.w)), b = h2Stat(h2Side(m, m.l)), W = h2Ent(m.w), L = h2Ent(m.l);
    return `<tr style="--tc:${W.t.color};--ti:${dkInk(W.t.color)}"><td class="l">${esc(R.name.replace('Position Match', 'Match'))}</td><td class="l">${esc(dkShort(W.d))}</td><td>${a.avg != null ? dkT(a.avg) : '—'}</td><td class="l h2lose">${esc(dkShort(L.d))}</td><td>${b.crash ? 'CRASH' : b.avg != null ? dkT(b.avg) + (b.valid < b.n ? '*' : '') : '—'}</td><td>${a.avg != null && b.avg != null && a.valid === b.valid && !b.crash ? '+' + (b.avg - a.avg).toFixed(3) : '—'}</td></tr>`; }).join('')}</tbody></table>`;
}
function h2OrderTable(S) {
  const tab = /^h2/.test(DK.tab) ? DK.tab : 'h2match', X = S.h2h;
  const head = `<div class="se-head"><b>${h2Day(X.day).toUpperCase()}</b><span class="se-k s2">${X.cur ? esc(X.cur.R.name.toUpperCase()) : 'HEAD TO HEAD'}</span><span class="dk-mut">1 out lap + ${X.cur ? X.cur.m.n || 3 : WK.h2gp ? '3+' : 3} timed laps${WK.h2gp ? ' (one more each round)' : ''} · better average goes through</span><span class="sp"></span>${S.chequered ? '' : '<button data-a="h2skip" title="Simulate to the end of this matchup">Next match ⏩</button>'}</div>`;
  return head + (tab === 'h2brk' ? `<div class="h2wrap">${h2BracketHTML(X.H, X)}</div>` : tab === 'h2res' ? h2ResList(S) : h2MatchPanel(S));
}
function h2RunBox(S) {
  const X = S.h2h, up = h2Upcoming(S, 12);
  return `<div class="dk-mut dkrun-h">${h2Day(X.day).toUpperCase()} · RUNNING ORDER</div>` + (X.cur ? `<div class="dkx first"><span>NOW</span><i style="background:${X.cur.a.t.color}"></i><span class="nm">${esc(X.cur.a.d.code)} v ${esc(X.cur.b.d.code)}</span><span class="lp">${esc(X.cur.R.name.replace('Position Match', 'Match'))}</span></div>` : '') +
    up.map((x, i) => `<div class="dkx"><span>${i + 1}</span><i style="background:${h2Ent(x.m.a).t.color}"></i><span class="nm">${esc(h2Ent(x.m.a).d.code)} v ${x.m.b ? esc(h2Ent(x.m.b).d.code) : 'LL'}</span><span class="lp">${esc(x.R.name.replace('Position Match', 'Match'))}</span></div>`).join('');
}
// tower value (manager view / classic tower)
function h2TowerVal(S, c) {
  const X = S.h2h; if (X.cur && (X.cur.a === c || X.cur.b === c)) { const s = h2Stat(c === X.cur.a ? X.cur.m.ra : X.cur.m.rb); return s.avg != null ? fmtTime(s.avg) : h2Status(S, c)[0]; }
  const x = h2Classify(X.H).find(y => y.id === c.d.id); return x ? (/lost/.test(x.how) ? 'OUT' : x.s && x.s.avg != null ? fmtTime(x.s.avg) : 'IN') : '';
}
dkFlagState = (function (prev) { return function (kind, S) { if (kind !== 'race' && S && S.h2h) return S.chequered ? ['CHEQUERED FLAG', 'chq'] : S.t < S.h2h.red ? ['RED FLAG', 'red'] : ['GREEN FLAG', 'green']; return prev.apply(this, arguments); }; })(dkFlagState);

// ---------- official document: Head To Head classification ----------
docQRows = (function (prev) { return function (QS, sprint) {
  const o = prev.apply(this, arguments);
  if (QS && QS.h2h && QS.stage > 3 && !sprint) {
    const H = QS.h2h, res = QS.rounds[QS.rounds.length - 1].res;
    o.h2h = { gp: !!WK.h2gp, round: WK.round + 1, year: G.year, days: WK.h2gp ? ['Saturday', 'Sunday'] : ['Day 1', 'Day 2'], rounds: H.rounds.map(R => ({ name: R.name, day: R.day || 2, matches: R.matches.map(m => ({ a: m.a, b: m.b || null, bye: !!m.bye, w: m.w || null, ra: m.ra || null, rb: m.rb || null })) })),
      rows: res.map(r => ({ id: r.e.d.id, how: r.h2 ? r.h2.how : '', avg: r.t != null ? r.t : null, best: r.lap != null ? r.lap : null, valid: r.h2 ? r.h2.valid : 0, n: r.h2 ? r.h2.n : 3, laps: r.laps || 0 })) };
  }
  return o;
}; })(docQRows);
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || WK.docs, raw = doc.body; let B = raw;
  if (raw && raw.ref) { const src = D.list.find(d => d.key === raw.ref); B = src ? Object.assign({}, src.body, { final: raw.final }) : raw; }
  if (!B || B.kind !== 'quali' || !B.h2h) return prev.apply(this, arguments);
  return docCover(doc, D) + h2DocSheet(doc, D, B);
}; })(docPaper);
const h2DocN = R => Math.max(3, ...R.matches.map(m => Math.max(m.ra ? m.ra.laps.length : 0, m.rb ? m.rb.laps.length : 0)));
function h2DocSheet(doc, D, B) {
  const E = id => docEntOf(id) || { no: '', name: id, nat: '', team: '' }, X = B.h2h, gp = !!X.gp, dayN = d => (X.days || ['Day 1', 'Day 2'])[(d || 2) - 1].toUpperCase();
  const S = gp ? (G.results || []).find(r => r.year === X.year && r.round === X.round) : null, ptsOf = id => { const r = S && S.rows.find(x => x.id === id); return r ? r.pts : ''; };
  const accAt = side => side && side.crash ? side.laps.findIndex((t, i) => t == null && !side.del[i]) : -1;
  const lapC = (side, i) => !side ? '<td></td>' : side.del[i] ? '<td>DEL</td>' : side.laps[i] != null ? `<td>${docLap(side.laps[i])}</td>` : `<td>${accAt(side) === i ? 'ACC' : ''}</td>`;
  const st = side => side ? h2Stat(side) : null;
  const main = `<table class="fd-tab fd-time fd-qt h2dt"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="l fd-q">RESULT</th><th class="fd-q">AVERAGE</th><th>BEST LAP</th><th class="fd-q">VALID</th><th>LAPS</th>${gp ? '<th class="fd-q">PTS</th>' : ''}</tr></thead><tbody>
    ${X.rows.map((r, i) => { const x = E(r.id), p = X.rows[0]; return `<tr class="${i === 3 ? 'fd-cut' : ''}"><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td><td class="l fd-q">${esc(r.how.toUpperCase())}</td><td class="fd-q"><b>${r.avg != null ? docLap(r.avg) : 'NO TIME'}</b></td><td>${r.best != null ? docLap(r.best) : ''}</td><td class="fd-q">${r.valid}/${r.n || 3}</td><td>${r.laps}</td>${gp ? `<td class="fd-q"><b>${ptsOf(r.id)}</b></td>` : ''}</tr>`; }).join('')}</tbody></table>`;
  const rounds = X.rounds.map(R => `<h4 class="fd-h4">${esc(R.name.toUpperCase())} · ${dayN(R.day)}</h4><table class="fd-tab fd-time h2dt h2dm2"><thead><tr><th>MATCH</th><th>NO</th><th class="l">DRIVER</th>${Array.from({ length: h2DocN(R) }, (_, i) => `<th>LAP ${i + 1}</th>`).join('')}<th>AVERAGE</th><th>MARGIN</th><th class="l">RESULT</th></tr></thead><tbody>
    ${R.matches.map((m, i) => { if (m.bye) { const x = E(m.a); return `<tr class="h2dbye"><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td colspan="${h2DocN(R) + 2}">BYE</td><td class="l">THROUGH</td></tr>`; }
      const sa = st(m.ra), sb = st(m.rb), ws = m.w === m.a ? sa : sb, ls = m.w === m.a ? sb : sa, mar = ws && ls && ws.avg != null && ls.avg != null && ws.valid === ls.valid && !ls.crash ? (ls.avg - ws.avg).toFixed(3) : '';
      return [[m.a, m.ra, sa], [m.b, m.rb, sb]].map(([id, side, s], k) => { const x = E(id), won = m.w === id; return `<tr class="${k === 1 ? 'h2dsep' : ''}"><td>${k === 0 ? i + 1 : ''}</td><td><b>${x.no}</b></td><td class="l">${won ? '<b>' : ''}${esc(docName(x.name))}${won ? '</b>' : ''}</td>${Array.from({ length: h2DocN(R) }, (_, i) => lapC(side, i)).join('')}<td>${won ? '<b>' : ''}${s && s.avg != null ? docLap(s.avg) : s && s.crash ? 'ACCIDENT' : ''}${won ? '</b>' : ''}</td><td>${won ? '' : mar ? '+' + mar : ''}</td><td class="l">${m.w ? (won ? 'WON' : 'LOST') : ''}</td></tr>`; }).join(''); }).join('')}</tbody></table>`).join('');
  return `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${gp ? 'Grand Prix' : 'Qualifying Session'} ${B.final ? 'Final' : 'Provisional'} Classification - Head To Head`)}
    <div class="se-dnote">Single-elimination bracket. Each head-to-head: one out lap and ${gp ? 'three timed laps in Round 1, one more in every round after (the P3 Position Match runs as many as the P1 Position Match),' : 'three timed laps'} with no return to the pits; the better average wins (more valid laps beats fewer). From Round 2, winners are paired on their average from their previous match: fastest v 2nd fastest, 3rd v 4th, and so on; there are no byes: with an odd number of winners the fastest loser of that round is brought back (↩ LL), and with an odd field the driver left over after the draw races the fastest Round 1 loser in a playoff at the end of Round 1. The P1 Position Match (and the P3 Position Match, when there is one) decides the top places; the losers of each earlier round are classified by their average time.${gp ? ' This classification is the Grand Prix result and scores the season\'s race points.' : ''}</div>
    ${main}${rounds}
    <div class="fd-sigs fd-sigs2"><b>${B.final ? 'The Stewards' : 'Clerk of the Course'}</b></div><div class="fd-foot">Simulated in Chequered Decades — timing produced by the game for this weekend.</div></div>`;
}

// ===================== HEAD TO HEAD GRAND PRIX (custom weekend format) =====================
// Friday: practice. Saturday: the draw and Round 1. Sunday: Round 2 to the P1 Position Match. There is no qualifying and no
// race: the bracket's classification is the Grand Prix result and scores the season's normal race points (plus any
// fastest-lap point for the weekend's best single lap). Chosen for every round in the regulations, or per round in the
// Season Planner / the HQ regulations picker.
(function () {
  if (CR_DEF.some(d => d.k === 'h2gp')) return;
  const at = CR_DEF.findIndex(d => d.k === 'sprint');
  CR_DEF.splice(at >= 0 ? at + 1 : CR_DEF.length, 0, { k: 'h2gp', sec: 'A', name: 'Head To Head Grand Prix', opts: [
    ['none', 'None', 'Every Grand Prix is a normal race.'],
    ['pick', 'Season Planner', 'Before every season starts, the calendar planner lets you make any round a Head To Head Grand Prix: Friday practice, then a single-elimination bracket over Saturday (Round 1) and Sunday (Round 2 to the P1 Position Match) instead of qualifying and the race. The bracket\'s classification scores normal race points.'],
    ['all', 'Every Round', 'Every Grand Prix is a Head To Head Grand Prix.']],
    extra: (r, ctx, v) => v === 'pick' && ctx === 'g' ? h2gpPicker(r) : '' });
  if (typeof CR_START !== 'undefined') CR_START.h2gp = CR_START.h2gp || 'none';
})();
function isH2GP(G0, i) {
  if (!G0) return false;
  if ((typeof dkAcad === 'function' && dkAcad(G0)) || (G0.regs && G0.regs.format === 'exempt')) return false;
  const r = crOf(G0), v = r.h2gp;
  if (v === 'all') return true;
  if (v === 'pick') return Array.isArray(r.h2R) && G0.sprPlanY === G0.year && r.h2R.includes(i + 1);
  return false;
}
// a round can't be both: a Head To Head Grand Prix is never a sprint weekend
isSprintRound = (function (prev) { return function (G0, i) { if (isH2GP(G0, i)) return false; return prev.apply(this, arguments); }; })(isSprintRound);
function h2gpPicker(r) {
  const cal = sprCal('g'), on = new Set(Array.isArray(r.h2R) && G.sprPlanY === G.year ? r.h2R : []), done = G ? G.round : 0;
  return `<div class="spr-pick">${cal.map((x, i) => `<button type="button" class="spr-r h2r ${on.has(i + 1) ? 'on' : ''}" data-a="crh2r" data-v="${i + 1}" ${i < done ? 'disabled title="Already run"' : ''}><small>R${i + 1}</small>${esc(x.name)}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:4px">${on.size} Head To Head Grand Prix${on.size === 1 ? '' : 's'} chosen</div>`;
}
A.crh2r = el => {
  const r = crTarget('g'), n = +el.dataset.v, set = new Set(Array.isArray(r.h2R) && G.sprPlanY === G.year ? r.h2R : []);
  set.has(n) ? set.delete(n) : set.add(n); r.h2R = [...set].sort((a, b) => a - b);
  if (G.sprPlanY !== G.year) { r.sprintR = r.sprintR || G.cal.map((c, i) => isSprintRound(G, i) ? i + 1 : 0).filter(Boolean); G.sprPlanY = G.year; }
  if (Array.isArray(r.sprintR)) r.sprintR = r.sprintR.filter(x => !set.has(x));
  crChanged('g');
};

// ---------- the weekend ----------
// "Straight to the race" stops at the draw: the bracket is the Grand Prix
A.autorace = (function (prev) { return function () {
  if (!WK || !WK.h2gp) return prev.apply(this, arguments);
  let g = 0; while (WK.stage === 'fp' && g++ < 10) { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);
// after Sunday's P1 Position Match, the bracket becomes the race result
function h2gpFinish() {
  const QS = WK.Q, res = QS.rounds[QS.rounds.length - 1].res, H = QS.h2h;
  WK.grid = res.map(r => r.e);
  WK.entries.forEach(e => { if (!e.startTyre) e.startTyre = 'M'; });
  RACE = new Race(G, WK, WK.grid);
  Object.assign(RACE, { h2gp: true, started: true, chequered: true, done: true, log: [], events: [] }); RACE.leaderLap = RACE.laps;
  const st = {};
  H.rounds.forEach(R => R.matches.forEach(m => [[m.a, m.ra], [m.b, m.rb]].forEach(([id, s]) => { if (!id || !s) return; const o = st[id] = st[id] || { laps: 0, best: null }; s.laps.forEach((t, i) => { if (t != null || s.del[i]) o.laps++; if (t != null && (o.best == null || t < o.best)) o.best = t; }); })));
  let fl = null;
  RACE.result = res.map((r, i) => {
    const c = RACE.cars.find(x => x.e === r.e) || RACE.cars.find(x => x.d.id === r.e.d.id), o = st[c.d.id] || { laps: 0, best: null };
    c.laps = RACE.laps; c.finished = true; c.best = o.best; if (o.best != null && (!fl || o.best < fl.t)) fl = { c, t: o.best };
    return { pos: i + 1, c, id: c.d.id, team: c.t.id, out: null, laps: o.laps, time: null, grid: i + 1, best: o.best, stops: 0 };
  });
  RACE.fastest = fl;
  WK.stage = 'race';
  finishRace();
  if (WK.applied && WK.applied.summary) WK.applied.summary.h2gp = true;
  if (WK.grid[0] && WK.grid[0].d.poles > 0) WK.grid[0].d.poles--; // no pole position in a bracket
}
A.togrid = (function (prev) { return function (q) { if (WK && WK.h2gp && WK.stage === 'quali' && WK.Q && WK.Q.stage > 3) return h2gpFinish(); return prev.apply(this, arguments); }; })(A.togrid);
// results screen
deskRaceRes = (function (prev) { return function (sprint) {
  if (sprint || !WK || !WK.h2gp || !WK.Q || !WK.Q.h2h || !WK.applied) return prev.apply(this, arguments);
  const S = WK.applied.summary, last = G.round >= G.cal.length, H = WK.Q.h2h, res = WK.Q.rounds[WK.Q.rounds.length - 1].res, pts = new Map(S.rows.map(r => [r.id, r.pts]));
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="l hm">Result</th><th class="ra">Average</th><th class="ra hm">Best</th><th class="ra">Pts</th></tr></thead><tbody>${res.map((r, i) => {
    const e = r.e; return `<tr class="${isMine(e) ? 'me' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td><td class="l hm">${esc(r.h2 ? r.h2.how : '')}</td><td class="ra">${r.t != null ? fmtTime(r.t) + (r.h2 && r.h2.valid < 3 ? '*' : '') : 'NO TIME'}</td><td class="ra hm">${r.lap != null ? fmtTime(r.lap) : ''}</td><td class="ra"><b>${pts.get(e.d.id) || ''}</b></td></tr>`; }).join('')}</tbody></table>`;
  return `<div class="dk dk-fp dk-res" id="dk"><div class="dk-fptitle">${esc(WK.track.short)} Grand Prix — Head To Head<span class="dk-mut">ROUND ${WK.round + 1} · ${G.year} · ${S.fastest ? `FASTEST LAP ${esc(S.fastest.code)} ${fmtTime(S.fastest.t)} · ` : ''}CHAMPIONSHIP: ${standingsDrivers(G).slice(0, 3).map((d, i) => `${i + 1}. ${esc(d.code)} ${d.pts}`).join(' · ')}</span></div>
    <div class="dk-fpbox h2box">${tbl}<div class="h2sub">The bracket</div>${h2BracketHTML(H)}</div>
    <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER or Continue to ${last ? 'see the season review' : 'return to HQ'}.</span><span class="sp"></span><button class="pri" data-a="${last ? 'endseason' : 'tohq'}" data-enter="1">Continue</button></div></div>`;
}; })(deskRaceRes);
// documents: the bracket classification is the Grand Prix classification; no grid, no race timing sheets
docsSync = (function (prev) { return function () {
  if (!WK || !WK.h2gp) return prev.apply(this, arguments);
  const oQ = docQuali, oG = docGrid, oR = docRace;
  docQuali = (sprint, final) => {
    const QS = WK.Q; if (sprint || !QS || !QS.rounds.length) return;
    const sc = docSched(WK).race, key = final ? 'gF' : 'gP', prov = docState().list.find(d => d.key === 'gP');
    const body = prov ? { kind: 'quali', sprint: false, final, ref: 'gP' } : Object.assign({ kind: 'quali', sprint: false, final }, docQRows(QS, false));
    docAdd(key, `${final ? 'Final' : 'Provisional'} Grand Prix Classification`, 'Timing Sheet', sc[0], sc[1] + 200 + (final ? rint(110, 150) : rint(3, 9)), body);
  };
  docGrid = () => { };
  docRace = () => { if (docState().list.some(d => d.key === 'champ')) return; const sc = docSched(WK).race; docAdd('champ', 'Championship Points', 'Championship Points', sc[0], sc[1] + 200 + rint(155, 200), { kind: 'champ', upto: WK.round + 1 }); };
  try { return prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docRace = oR; }
}; })(docsSync);
// regulations screen: with every round a Head To Head Grand Prix there is no qualifying, so its options are switched off;
// with Season Planner picks they still apply to the normal rounds
const H2GP_OFF = { quali: 'Qualifying format', sqfmt: 'Sprint qualifying format', sprint: 'Sprint weekends', pole: 'Pole point' };
crCells = (function (prev) { return function (r, ctx, defs) {
  const html = prev.apply(this, arguments), v = r && r.h2gp;
  if (v !== 'all' && v !== 'pick') return html;
  return html.split('<div class="cr-cell').map((part, i) => {
    if (!i) return part;
    const m = part.match(/data-crt="([^"]+)"/), k = m && m[1];
    if (!k || !H2GP_OFF[k]) return '<div class="cr-cell' + part;
    if (v === 'pick') { if (k !== 'quali') return '<div class="cr-cell' + part; return ('<div class="cr-cell' + part).replace('</label>', '</label><div class="small cr-note h2note2">⚔️ Applies to normal rounds only — Head To Head Grand Prix rounds have no qualifying.</div>'); }
    // the cell ends where its own <div> closes; anything after belongs to the surrounding layout
    const full = '<div class="cr-cell' + part, re = /<div\b|<\/div>/g; let dep = 0, end = full.length, mm;
    while ((mm = re.exec(full))) { dep += mm[0] === '</div>' ? -1 : 1; if (dep === 0) { end = mm.index + 6; break; } }
    const D = CR_DEF.find(x => x.k === k);
    return `<div class="cr-cell cr-lock"><label class="cr-h"><input type="checkbox" disabled aria-disabled="true"><b>${esc(D ? D.name : H2GP_OFF[k])}</b></label><div class="small cr-note">🔒 Switched off: every round is a Head To Head Grand Prix, so there is ${k === 'sprint' ? 'no sprint weekend' : k === 'pole' ? 'no pole position' : 'no qualifying'}.</div></div>${full.slice(end)}`;
  }).join('');
}; })(crCells);
