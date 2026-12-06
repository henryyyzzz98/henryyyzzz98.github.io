// ===================== SECTOR ELIMINATION qualifying (custom format) =====================
// The whole field runs continuously and every lap is a round: once every driver has crossed the line on a new lap,
// the slowest in the judged sector of his latest lap is out (lap 1 judges S1, lap 2 S2, lap 3 S3, then round again)
// until three remain, ranked on best S1 + S2 + S3 from all their laps. Tyres fade lap by lap; a driver who boxes for
// fresh ones is judged on his last lap until he is back.
(function () {
  const Q = CR_DEF.find(d => d.k === 'quali');
  const txt = 'The whole field runs flat out, lap after lap, and every lap is a round: once everyone has crossed the line, the slowest in Sector 1 is out; the next lap judges Sector 2, then Sector 3, and the cycle repeats until three drivers remain. Tyres fade every lap; a driver who pits for fresh ones is judged on his last lap until he is back. The final three are ranked on their best S1 + S2 + S3 from all their laps.';
  const o = Q && Q.opts.find(o => o[0] === 'se');
  if (o) o[2] = txt; else if (Q) Q.opts.push(['se', 'Sector Elimination (custom)', txt]);
})();
const SE_SEC = ['S1', 'S2', 'S3'];
const qSE = () => typeof qFmt === 'function' && qFmt() === 'se' && !!WK && (WK.stage === 'quali' || (WK.stage === 'squali' && sqSameOn()));
const seIdeal = c => c && c.seB && c.seB.every(x => x != null) ? c.seB[0] + c.seB[1] + c.seB[2] : null;
const seRec = (c, rd) => c.seL ? c.seL.find(l => l.round === rd) : null;

qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (!qSE() || (key === 'SQ') !== (WK.stage === 'squali')) return I;
  return Object.assign(I, { single: true, se: true, dur: 1e7, label: key === 'SQ' ? 'SQ Sector Elimination' : 'Sector Elimination', cut: 0, runs: 1 });
}; })(qualiInfo);
wkQuali = (function (prev) { return function (key) {
  let h = prev.apply(this, arguments);
  if (!qSE() || (key === 'SQ') !== (WK.stage === 'squali')) return h;
  return h.replace(/Qualifying · one session \(\d+ format\)/, 'Sector Elimination qualifying · every lap is a round')
    .replace(' · fastest lap takes pole', ' · the slowest in S1, then S2, then S3 is out lap after lap until 3 remain · best S1 + S2 + S3 decides pole')
    .replace('Knockout qualifying decides the grid. Watch every flying lap live.', 'Sector Elimination decides the grid: every lap is a round, one sector judged per lap.');
}; })(wkQuali);

// SE_TY: tyre fade (s) on the n-th flying lap of a set (0 = first lap on fresh tyres)
const SE_TY = n => 0.12 * n + 0.03 * n * n;
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    this.se = null;
    if (qSE()) this.seInit();
  }
  seInit() {
    const n = this.cars.length, base = this.base;
    this.elapsed = true; this.dur = 1e7; this.cut = 0; this.log = []; this.events = []; this.seSB = [null, null, null];
    this.elim = n > 3 ? { left: n - 3, gap: 1e9, next: Infinity, order: [] } : null;
    const pace = this.sePace(), q = this.cars.slice().sort((a, b) => pace.get(b) - pace.get(a));
    const gap = Math.min(3, base * 0.7 / Math.max(1, n)); // the whole field leaves inside one lap
    this.se = { round: 1, sec: 0, lastDec: 0, rounds: [], target: Math.min(3, n), red: 0, fin: false };
    q.forEach((c, i) => {
      Object.assign(c, { runs: [], seB: [null, null, null], seLast: null, seLapT: -1, seTy: 0, seSets: 6, seStops: 0, sePit: false, seN: 0, seQ: i, seBox: false });
      this.seStint(c, 20 + i * gap, true);
    });
    this.msg(`🟢 ${this.label} is under way — the whole field runs flat out, lap after lap. Every lap is a round: when the field has crossed the line, the slowest in that lap's judged sector is out (S1, then S2, then S3, and round again) until ${this.se.target} remain, ranked on best S1 + S2 + S3. A driver who pits is judged on his last lap until he's back.`, true);
  }
  sePace() {
    const m = new Map();
    (WK.fp || []).forEach(s => (s || []).forEach(r => { if (r.t != null && (!m.has(r.e.d.id) || r.t < m.get(r.e.d.id))) m.set(r.e.d.id, r.t); }));
    if (!m.size) this.cars.forEach(c => { const x = qualiLap(this.G, c.e, this.track, this.wet, 'normal'); m.set(c.d.id, x.t || this.base); });
    const worst = Math.max(...m.values());
    return new Map(this.cars.map(c => [c, m.has(c.d.id) ? m.get(c.d.id) : worst + 0.5]));
  }
  seLap(c, start, OL) {
    const base = this.base, q = qualiLap(this.G, c.e, this.track, this.wet, c.risk), crash = q.crash && Math.random() < 0.3;
    let pace = q.crash ? null : q.t; if (pace == null) { const q2 = qualiLap(this.G, c.e, this.track, this.wet, 'safe'); pace = q2.t || base * 1.01; }
    const fly = pace + SE_TY(c.seTy) - Math.min(0.5, (this.se ? this.se.round : 1) * 0.02);
    const r = { start, OL, IL: 0.001, fly, crash, crashAt: rnd(0.15, 0.95), done: false, aborted: false, ty: c.seTy };
    r._sp = dkSplit(this.track, fly, c.d.id + ':se' + c.runs.length + ':' + start.toFixed(1));
    c.runs.push(r); c.seTy++;
    return r;
  }
  // out of the pits: out lap + first flying lap on the set
  seStint(c, t0, fresh) { if (fresh) c.seTy = 0; return this.seLap(c, t0, this.base * 1.4 * rnd(0.97, 1.03)); }
  seFlyEnd(r) { return r.start + r.OL + r.fly; }
  // ranks of a car's latest sectors among the drivers still running (1 = fastest)
  seRank(c, k, v) {
    const alive = this.cars.filter(x => !x.elim), val = x => x === c ? v : x.seLast ? x.seLast.s[k] : Infinity;
    return alive.filter(x => val(x) < v).length + 1;
  }
  // AI: box for fresh tyres when the tyres have gone off and the lap just done keeps him out of the drop zone while he's in the pits
  seWantPit(c, r) {
    if (c.seSets <= 0) return false;
    if (c.seBox) return true;
    const age = c.seTy, n = this.cars.filter(x => !x.elim).length; if (age < 3 || n <= this.se.target + 1) return false;
    const safe = [1, 2].every(d => { const k = (this.se.sec + d) % 3; return this.seRank(c, k, r._sp[k]) <= n - 2; });
    return safe && (age >= 5 || Math.random() < 0.45);
  }
  seSec(c, s, i) {
    if (c.seB[i] == null || s < c.seB[i]) c.seB[i] = s;
    if (this.seSB[i] == null || s < this.seSB[i]) this.seSB[i] = s;
  }
  lapDone(c, lt) {
    if (!this.se) return super.lapDone(c, lt);
    const r = c.runs.find(r => r.timed && !r._se); if (r) r._se = 1;
    const res = super.lapDone(c, lt);
    c.seLapT = this.t; c.seN++;
    if (c.sePit && r && !r.pitIn) c.sePit = false; // back up to speed: from now on he must cross the line like everyone else
    if (c.p3del && c.p3del.has(c.laps)) return res; // deleted: the lap doesn't count, his previous lap stands
    if (r) { c.seLast = { s: r._sp.slice(), t: lt, at: this.t, ty: r.ty }; r._sp.forEach((s, i) => this.seSec(c, s, i)); }
    return res;
  }
  crash(c, r) {
    super.crash(c, r);
    if (!this.se) return;
    const S = this.se; S.red = this.t + 90;
    // red flag: everyone back to the pits; the session restarts with the field released again, same tyres
    const run = this.cars.filter(o => !o.elim && !o.out), gap = Math.min(3, this.base * 0.7 / Math.max(1, run.length));
    run.forEach((o, i) => {
      o.runs.forEach(rr => { if (rr.done || rr.aborted) return; if (this.t < rr.start + rr.OL) rr.done = true; else if (this.t < this.seFlyEnd(rr)) { rr.aborted = true; rr.abortT = this.t; } });
      o.runs = o.runs.filter(rr => rr.start <= this.t || !rr.done); o.sePit = false;
      this.seStint(o, S.red + i * gap, false);
    });
    this.msg(`🕒 Red flag — the session resumes in 1:30; everyone must set a new lap before the next elimination`, true);
  }
  clock() { return this.se ? this.t : super.clock(); }
  nextElim() { return this.se ? null : super.nextElim(); }
  order() {
    if (!this.se) return super.order();
    const out = this.elim ? this.elim.order.slice().reverse() : [];
    return this.cars.filter(c => !c.elim).sort((a, b) => (seIdeal(a) ?? 1e9) - (seIdeal(b) ?? 1e9) || a.seQ - b.seQ).concat(out);
  }
  seVal(c, k) { return c.seLast && c.phase !== 'crashed' ? c.seLast.s[k] : Infinity; } // a crashed car can't continue: no time
  step(dt) {
    if (!this.se) return super.step(dt);
    if (this.done) return;
    super.step(dt);
    if (this.done) return;
    const S = this.se, t = this.t, alive = this.cars.filter(c => !c.elim);
    // keep everyone lapping: plan the next lap (or a pit stop) just before the current one ends
    alive.forEach(c => {
      if (c.out) return;
      const r = c.runs[c.runs.length - 1]; if (!r || r._next || r.aborted || t < this.seFlyEnd(r) - 3) return;
      r._next = 1;
      if (this.seWantPit(c, r)) {
        r.IL = this.base * 1.45 * rnd(0.97, 1.03); r.pitIn = 1; c.sePit = true; c.seStops++; c.seSets--; c.seBox = false;
        this.seStint(c, this.seFlyEnd(r) + r.IL + rnd(20, 26), true);
        this.msg(`🛞 ${c.d.code} boxes for fresh tyres after ${r.ty + 1} lap${r.ty ? 's' : ''} — judged on his last lap until he's back (${c.seSets} set${c.seSets === 1 ? '' : 's'} left)`, c.fav || c.player);
      } else this.seLap(c, this.seFlyEnd(r) + 0.001, 0.001);
    });
    if (t < S.red) return;
    // a round is decided once every driver has crossed the line on a lap since the last decision (drivers in a pit stop are judged on their last lap)
    if (!this.elim || this.elim.left <= 0) return;
    const ready = alive.every(c => c.out || c.seLapT > S.lastDec || (c.sePit && c.seLast));
    if (!ready || !alive.some(c => c.seLapT > S.lastDec)) return;
    this.seDecide();
  }
  seDecide() {
    const S = this.se, k = S.sec, alive = this.cars.filter(c => !c.elim), val = c => this.seVal(c, k);
    const rank = alive.slice().sort((a, b) => val(a) - val(b) || (seIdeal(a) ?? 1e9) - (seIdeal(b) ?? 1e9) || a.seQ - b.seQ);
    const x = rank[rank.length - 1], y = rank[rank.length - 2], vx = val(x), vy = y ? val(y) : Infinity;
    const rec = { round: S.round, sec: k, out: x.d.id, t: vx === Infinity ? null : vx, margin: vx !== Infinity && vy !== Infinity ? vx - vy : null, pos: alive.length, by: y ? y.d.id : null, pit: !!x.sePit, at: this.t };
    x.elim = true; x.out = true; if (x.phase !== 'crashed') x.phase = 'garage'; x.seOut = { round: S.round, sec: k, t: rec.t, pos: alive.length };
    x.runs.forEach(r => { r.done = true; });
    this.elim.order.push(x); this.elim.left--;
    this.msg(`⛔ ${x.d.name} is eliminated — slowest in ${SE_SEC[k]} on lap ${S.round}${rec.t != null ? ` (${rec.t.toFixed(3)}${rec.margin != null ? `, +${rec.margin.toFixed(3)} to ${y.d.code}` : ''})` : ' (no time)'}${rec.pit ? ' while in the pits' : ''} · classified P${alive.length}`, true);
    S.rounds.push(rec); S.lastDec = this.t;
    const left = this.cars.filter(c => !c.elim);
    if (left.length <= S.target || left.every(c => c.out)) return this.seFinal();
    S.round++; S.sec = (S.sec + 1) % 3;
  }
  seFinal() {
    this.chequered = true; this.se.fin = true;
    const top = this.order().filter(c => !c.elim), p = top[0];
    if (p) this.msg(`🏆 POLE POSITION: ${p.d.name} — ${seIdeal(p) != null ? fmtTime(seIdeal(p)) : 'no time'} (best S1 + S2 + S3) · ${top.slice(1).map((c, i) => `P${i + 2} ${c.d.code}${seIdeal(c) != null && seIdeal(p) != null ? ' +' + (seIdeal(c) - seIdeal(p)).toFixed(3) : ''}`).join(' · ')}`, true);
    this.finish();
  }
  finish() {
    if (!this.se) return super.finish();
    if (this.done) return;
    super.finish();
    this.result.forEach(r => {
      const c = this.cars.find(x => x.e === r.e);
      r.lap = c.best; r.t = seIdeal(c); r.crash = r.t == null && c.phase === 'crashed';
      r.se = { b: c.seB.slice(), out: c.seOut || null, n: c.seN, stops: c.seStops };
    });
    this.result.seRounds = this.se.rounds.map(r => Object.assign({}, r));
  }
};
A.sebox = el => { const Q = curQS() && curQS().live; if (!Q || !Q.se) return; const c = Q.cars.find(x => x.d.id === el.dataset.v); if (!c || !c.player || c.elim || c.out) return; c.seBox = !c.seBox; Q.msg(c.seBox ? `📻 ${c.d.code}: box at the end of this lap` : `📻 ${c.d.code}: stay out`, true); if (typeof dkUpdate === 'function') dkUpdate(); };

// one session decides the whole grid
applyQualiStage = (function (prev) { return function (QS, res) {
  if (!qSE()) return prev.apply(this, arguments);
  QS.rounds.push({ stage: QS.stage, res }); QS.top = res; QS.stage = 4; QS.seRounds = res.seRounds || QS.seRounds || [];
  if (WK.stage === 'squali') WK.sgrid = res.map(r => r.e); else WK.grid = res.map(r => r.e);
}; })(applyQualiStage);
runQualiSession = (function (prev) { return function (G0, wk, list, stage, risks) {
  if (!qSE() || wk !== WK) return prev.apply(this, arguments);
  const I = qualiInfo(wk.stage === 'squali' ? 'SQ' : 'Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: risks || {} }); let n = 0;
  while (!Q.done && n++ < 100000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
A.qskip = (function (prev) { return function () { const Q = curQS() && curQS().live; if (!Q || !Q.se) return prev.apply(this, arguments); let n = 0; while (!Q.done && n++ < 100000) Q.step(0.5); }; })(A.qskip);
A.seskip = () => { const Q = curQS() && curQS().live; if (!Q || !Q.se || Q.done) return; const r0 = Q.se.round; let n = 0; while (!Q.done && Q.se.round === r0 && n++ < 100000) Q.step(0.5); if (typeof dkUpdate === 'function') dkUpdate(); };

// ---------- broadcast: running order, sector timing, eliminations ----------
function seSess(S) {
  const E = S.se, left = S.cars.filter(c => !c.elim).length;
  return E.fin ? `${esc(S.label)} · FINAL · best S1 + S2 + S3` : `LAP ${E.round} · <span class="se-k s${E.sec + 1}">${SE_SEC[E.sec]} DECIDES</span> · ${left} LEFT · ${fmtClock(S.t)}`;
}
// the judged sector for this car: latest valid lap, or the one being driven right now once he's through that sector
function seLive(S, c, k) {
  const r = c.phase === 'flying' && !c.elim ? dkQRun(S, c) : null;
  if (r && c.frac >= (k + 1) / 3) return { v: r._sp[k], now: true };
  if (c.seLast) return { v: c.seLast.s[k], now: false, live: !!r };
  return { live: !!r };
}
const SE_SHORT = { 'OUT LAP': 'OUT', 'IN LAP': 'IN', 'PIT STOP': 'PIT', CRASHED: 'CRS', GARAGE: 'GAR', 'RED FLAG': 'RED' };
function seStatus(S, c) {
  if (c.elim) return ['OUT', 'r'];
  if (c.phase === 'crashed' || c.out) return ['CRASHED', 'r'];
  if (S.t < S.se.red) return ['RED FLAG', 'r'];
  if (c.phase === 'flying') return [`FLYING ${Math.round(c.frac * 100)}%`, 'pu'];
  if (c.phase === 'in') return ['IN LAP', 'y'];
  if (c.phase === 'out') return ['OUT LAP', 'g'];
  return c.sePit ? ['PIT STOP', 'y'] : ['GARAGE', 'dim'];
}
// live standing in the judged sector (provisional: a lap still being driven replaces the old one)
function seStand(S) {
  const k = S.se.sec, alive = S.cars.filter(c => !c.elim), v = c => { const j = seLive(S, c, k); return j.v != null && c.phase !== 'crashed' ? j.v : Infinity; };
  return alive.map(c => ({ c, v: v(c), j: seLive(S, c, k) })).sort((a, b) => a.v - b.v || (seIdeal(a.c) ?? 1e9) - (seIdeal(b.c) ?? 1e9) || a.c.seQ - b.c.seQ);
}
function seDanger(S) { if (S.se.fin) return null; const st = seStand(S); return st.length > S.se.target ? st[st.length - 1].c : null; }
function seHead(S) {
  const E = S.se, alive = S.cars.filter(c => !c.elim), inn = alive.filter(c => c.out || c.seLapT > E.lastDec || (c.sePit && c.seLast)).length;
  return `<div class="se-head"><b>LAP ${E.round}</b><span class="se-k s${E.sec + 1}">${SE_SEC[E.sec]} DECIDES</span><span class="dk-mut">${E.fin ? 'final three ranked on best S1 + S2 + S3' : `${inn}/${alive.length} across the line · ${alive.length} left · ${E.target} go through`}</span><span class="sp"></span>${E.fin ? '' : '<button data-a="seskip" title="Simulate to the next elimination">Next elimination ⏩</button>'}</div>`;
}
const seTyC = c => `<span class="se-ty">${c.seTy}<i>L</i></span>${c.seSets < 6 ? `<em class="se-sets">${c.seSets}</em>` : ''}`;
function seRunTable(S) {
  const E = S.se, k = E.sec, st = seStand(S), dz = seDanger(S), fast = st.length ? st[0].v : null;
  const rows = st.map(({ c, v, j }, i) => {
    const [s, sc] = seStatus(S, c), crossed = c.seLapT > E.lastDec;
    const cls = v === fast && v !== Infinity ? 'pu' : dz === c ? 'rd' : 'ye';
    const box = c.player && !c.out ? `<button class="se-box ${c.seBox ? 'on' : ''}" data-a="sebox" data-v="${c.d.id}" title="Box for fresh tyres at the end of this lap">${c.seBox ? 'BOXING' : 'BOX'}</button>` : '';
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${dz === c ? 'se-dz' : ''} ${c.out ? 'out' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}">
      <td>${i + 1}</td><td class="l">${esc(dkShort(c.d))}</td><td><span class="se-st ${sc}">${s}</span>${box}</td><td class="hm">${seTyC(c)}</td><td class="hm">${c.seLast ? dkT(c.seLast.t) : '—'}</td>
      <td class="se-j">${c.phase === 'crashed' ? 'NO TIME' : v !== Infinity ? `<span class="dksec ${cls} ${j.now ? 'se-now' : ''}">${v.toFixed(3)}</span>` : j.live ? '<span class="dk-mut">···</span>' : 'NO TIME'}</td>
      <td>${dz === c ? '⚠ DROP' : crossed ? '✓' : c.sePit && c.phase !== 'flying' ? 'PIT' : '…'}</td></tr>`; }).join('');
  const out = E.rounds.filter(r => r.out).slice().reverse().map(r => { const c = S.cars.find(x => x.d.id === r.out);
    return `<tr class="out" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}"><td>${r.pos}</td><td class="l">${esc(dkShort(c.d))}</td><td><span class="se-st r">OUT</span></td><td class="hm"></td><td class="hm"></td><td class="se-j">L${r.round} ${SE_SEC[r.sec]}</td><td></td></tr>`; }).join('');
  return `<table class="dkt se-t"><thead><tr><th>Pos</th><th class="l">Driver</th><th>Status</th><th class="hm">Tyre</th><th class="hm">Last lap</th><th class="se-j">${SE_SEC[k]}</th><th>Lap ${E.round}</th></tr></thead><tbody>${rows}${out}</tbody></table>`;
}
function seSecTable(S, ord) {
  const E = S.se, k = E.sec, SB = S.seSB, dz = seDanger(S), alive = ord.filter(c => !c.elim), p = alive[0], pi = seIdeal(p);
  return `<table class="dkt se-t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="hm">Last lap</th><th class="se-j">Latest ${SE_SEC[k]}</th>${[0, 1, 2].map(x => `<th class="${x === k ? '' : 'hm'}">Best ${SE_SEC[x]}</th>`).join('')}<th>Total</th><th>Gap</th></tr></thead><tbody>${ord.map((c, i) => {
    const id = seIdeal(c), j = seLive(S, c, k);
    const jc = c.elim ? '<td class="se-j"></td>' : j.v != null ? `<td class="se-j"><span class="dksec ${SB[k] != null && Math.abs(j.v - SB[k]) < 1e-9 ? 'pu' : dz === c ? 'rd' : Math.abs(j.v - c.seB[k]) < 1e-9 ? 'gr' : 'ye'} ${j.now ? 'se-now' : ''}">${j.v.toFixed(3)}</span></td>` : `<td class="se-j">${j.live ? '<span class="dk-mut">···</span>' : 'NO TIME'}</td>`;
    const bestC = x => { const v = c.seB[x], h = x === k ? '' : 'hm'; return v == null ? `<td class="${h}">-.-</td>` : `<td class="${h}"><span class="dksec ${SB[x] != null && Math.abs(v - SB[x]) < 1e-9 ? 'pu' : ''}">${v.toFixed(3)}</span></td>`; };
    const gap = c.elim ? `OUT L${c.seOut.round} ${SE_SEC[c.seOut.sec]}` : i === 0 ? (id != null ? 'POLE' : '—') : id != null && pi != null ? '+' + (id - pi).toFixed(3) : '—';
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${c.elim ? 'out' : ''} ${dz === c ? 'se-dz' : ''} ${E.fin && i === E.target - 1 ? 'se-cutl' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}">
      <td>${i + 1}</td><td class="l">${esc(dkShort(c.d))}</td><td class="hm">${c.elim ? '' : c.seLast ? dkT(c.seLast.t) : '—'}</td>${jc}${bestC(0)}${bestC(1)}${bestC(2)}<td>${id != null ? dkT(id) : '--:--.---'}</td><td>${gap}</td></tr>`; }).join('')}</tbody></table>`;
}
function seOutTable(S) {
  const E = S.se, R = E.rounds.filter(r => r.out).slice().reverse(), nm = id => S.cars.find(x => x.d.id === id) || null;
  if (!R.length) return `<div class="dk-mut se-none">No one is out yet. The first elimination comes when the whole field has crossed the line on lap 1 — the slowest in Sector 1 goes.</div>`;
  return `<table class="dkt se-t"><thead><tr><th>Lap</th><th>Sector</th><th class="l">Eliminated</th><th>Time</th><th>Margin</th><th class="l hm">To</th><th>Classified</th></tr></thead><tbody>${R.map(r => {
    const c = nm(r.out), y = r.by ? nm(r.by) : null;
    return `<tr class="${c.player || c.fav ? 'me' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}"><td>L${r.round}</td><td><span class="se-k s${r.sec + 1}">${SE_SEC[r.sec]}</span></td><td class="l">${esc(dkShort(c.d))}${r.pit ? ' <small>(in pits)</small>' : ''}</td><td>${r.t != null ? r.t.toFixed(3) : 'NO TIME'}</td><td>${r.margin != null ? '+' + r.margin.toFixed(3) : '—'}</td><td class="l hm">${y ? esc(y.d.code) : ''}</td><td>P${r.pos}</td></tr>`; }).join('')}</tbody></table>`;
}
function seOrderTable(S, ord) {
  const tab = /^se/.test(DK.tab) ? DK.tab : 'serun';
  return seHead(S) + (tab === 'sesec' ? seSecTable(S, ord) : tab === 'seout' ? seOutTable(S) : seRunTable(S));
}
// telemetry page: live standing in the judged sector
function seRunBox(S) {
  const E = S.se, k = E.sec, dz = seDanger(S);
  return `<div class="dk-mut dkrun-h">LAP ${E.round} · ${SE_SEC[k]} DECIDES · ${S.cars.filter(c => !c.elim).length} LEFT</div>` + seStand(S).map(({ c, v }, i) => {
    const [s, sc] = seStatus(S, c);
    return `<div class="dkx ${i === 0 ? 'first' : ''} ${c.player || c.fav ? 'me' : ''}" data-a="follow" data-v="${c.d.id}"><span>P${i + 1}</span><i style="background:${c.t.color}"></i><b>${c.d.num || ''}</b><span class="nm">${esc(c.d.name)}</span><span class="lp se-st ${sc}">${/^FLYING/.test(s) ? 'FLY' : SE_SHORT[s] || s}</span><span class="${dz === c ? 'se-dzt' : ''}">${v !== Infinity ? v.toFixed(3) : '—'}</span></div>`; }).join('');
}

// ---------- official document: Sector Elimination classification ----------
docQRows = (function (prev) { return function (QS, sprint) {
  const o = prev.apply(this, arguments);
  if (QS && QS.seRounds && QS.rounds && QS.rounds.length) {
    const res = QS.rounds[QS.rounds.length - 1].res;
    o.se = { rounds: QS.seRounds.map(r => ({ round: r.round, sec: r.sec, out: r.out || null, by: r.by || null, t: r.t != null ? r.t : null, margin: r.margin != null ? r.margin : null, pos: r.pos || null, pit: !!r.pit })),
      rows: res.map(r => ({ id: r.e.d.id, b: r.se ? r.se.b : [null, null, null], tot: r.t != null ? r.t : null, lap: r.lap != null ? r.lap : null, laps: r.laps || 0, n: r.se ? r.se.n : 0, stops: r.se && r.se.stops != null ? r.se.stops : null, out: r.se ? r.se.out : null, crash: !!r.crash })) };
  }
  return o;
}; })(docQRows);
docPaper = (function (prev) { return function (doc) {
  const D = DOCV.set || WK.docs, raw = doc.body; let B = raw;
  if (raw && raw.ref) { const src = D.list.find(d => d.key === raw.ref); B = src ? Object.assign({}, src.body, { final: raw.final }) : raw; }
  if (!B || B.kind !== 'quali' || !B.se) return prev.apply(this, arguments);
  return docCover(doc, D) + seDocSheet(doc, D, B);
}; })(docPaper);
function seDocSheet(doc, D, B) {
  const E = id => docEntOf(id) || { no: '', name: id, nat: '', team: '', code: '' }, X = B.se, rows = X.rows, nm = B.sprint ? 'Sprint Qualifying' : 'Qualifying';
  const SB = [0, 1, 2].map(i => { let b = null; rows.forEach(r => { const v = r.b && r.b[i]; if (v != null && (!b || v < b.t)) b = { id: r.id, t: v }; }); return b; });
  const top = rows.filter(r => !r.out), pole = top[0] && top[0].tot != null ? top[0] : null;
  const sc = (r, i) => { const v = r.b && r.b[i]; if (v == null) return '<td></td>'; const best = SB[i] && SB[i].id === r.id; return `<td class="${i === 0 ? 'fd-q' : ''}">${best ? `<b class="se-dbest">${v.toFixed(3)}</b>` : v.toFixed(3)}</td>`; };
  const fmtS = (r) => r.out ? `LAP ${r.out.round} · ${SE_SEC[r.out.sec]} · ${r.out.t != null ? r.out.t.toFixed(3) : 'NO TIME'}` : '';
  const main = `<table class="fd-tab fd-time fd-qt se-dt"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="fd-q">BEST S1</th><th>BEST S2</th><th>BEST S3</th><th class="fd-q">TOTAL</th><th>GAP</th><th class="fd-q">LAPS</th><th>TIMED</th><th>STOPS</th><th class="fd-q l">ELIMINATED</th></tr></thead><tbody>
    ${rows.map((r, i) => { const x = E(r.id); return `<tr class="${i === top.length - 1 ? 'fd-cut' : ''}"><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>${sc(r, 0)}${sc(r, 1)}${sc(r, 2)}<td class="fd-q">${r.out ? (r.tot != null ? `<span class="se-dmut">${docLap(r.tot)}</span>` : '') : `<b>${docLap(r.tot)}</b>`}</td><td>${!r.out && i > 0 && pole && r.tot != null ? (r.tot - pole.tot).toFixed(3) : ''}</td><td class="fd-q">${r.laps}</td><td>${r.n}</td><td>${r.stops != null ? r.stops : ''}</td><td class="fd-q l">${fmtS(r)}</td></tr>`; }).join('')}</tbody></table>`;
  const outs = X.rounds.filter(r => r.out);
  const elim = outs.length ? `<h4 class="fd-h4">ELIMINATION SUMMARY</h4><table class="fd-tab fd-time se-dt"><thead><tr><th>LAP</th><th>SECTOR JUDGED</th><th>NO</th><th class="l">DRIVER ELIMINATED</th><th>SECTOR TIME</th><th>MARGIN</th><th class="l">NEXT SLOWEST</th><th>CLASSIFIED</th></tr></thead><tbody>
    ${outs.map(r => { const x = E(r.out), y = r.by ? E(r.by) : null; return `<tr><td>${r.round}</td><td>SECTOR ${r.sec + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${r.t != null ? r.t.toFixed(3) : 'NO TIME'}${r.pit ? ' (IN PITS)' : ''}</td><td>${r.margin != null ? '+' + r.margin.toFixed(3) : ''}</td><td class="l">${y ? esc(docName(y.name)) : ''}</td><td>${r.pos}</td></tr>`; }).join('')}</tbody></table>` : '';
  const pl = pole ? (() => { const x = E(pole.id); return `<div class="fd-pl"><h4>POLE POSITION · BEST S1 + S2 + S3</h4><div><b>${x.no}</b> <b>${esc(docName(x.name))}</b> ${docFlag(x.nat)} ${esc(x.team)}<span>${docLap(pole.tot)}</span><span>${pole.b.map(v => v.toFixed(3)).join(' + ')}</span></div></div>`; })() : '';
  const fs = SB.some(Boolean) ? `<div class="fd-pl"><h4>FASTEST SECTORS</h4>${SB.map((s, i) => { if (!s) return ''; const x = E(s.id); return `<div><b>S${i + 1}</b> <b>${x.no}</b> <b>${esc(docName(x.name))}</b> ${esc(x.team)}<span>${s.t.toFixed(3)}</span></div>`; }).join('')}</div>` : '';
  return `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${nm} Session ${B.final ? 'Final' : 'Provisional'} Classification - Sector Elimination`)}
    <div class="se-dnote">All cars on track together and every lap is a round: when every remaining driver has crossed the line, the slowest in the sector judged on that lap (S1, S2, S3 in turn) is eliminated, until ${top.length} remain. Drivers in the pits are judged on their last lap. The final ${top.length} are ranked on the total of their best sectors.</div>
    ${main}${pl}${fs}${elim}
    ${B.final ? `<div class="fd-sigs fd-sigs2"><b>The Stewards</b></div>` : `<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>`}<div class="fd-foot">Simulated in PitWall — timing produced by the game for this weekend.</div></div>`;
}

// qualifying results screen: best sectors, total and where each driver went out
deskQualiRes = (function (prev) { return function (key) {
  let html = prev.apply(this, arguments);
  if (!qSE() || (key === 'SQ') !== (WK.stage === 'squali')) return html;
  const QS = key === 'SQ' ? WK.SQ : WK.Q;
  html = html.replace(/ · \d+ MIN · /, ' · NO CLOCK · ').replace('One session · fastest lap takes pole', 'Sector Elimination · every lap is a round · the slowest in S1, then S2, then S3 is out until 3 remain');
  if (!(QS.stage > 3 && QS.seRounds && QS.rounds.length)) return html;
  const res = QS.rounds[QS.rounds.length - 1].res, top = res.filter(r => !(r.se && r.se.out)), p = top[0];
  const SB = [0, 1, 2].map(i => Math.min(...res.map(r => r.se && r.se.b[i] != null ? r.se.b[i] : Infinity)));
  const sc = (r, i) => { const v = r.se && r.se.b[i]; return v == null ? '<td class="ra">-.-</td>' : `<td class="ra ${v === SB[i] ? 'pu' : ''}">${v.toFixed(3)}</td>`; };
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Best S1</th><th class="ra">Best S2</th><th class="ra">Best S3</th><th class="ra">Total</th><th class="ra">Gap</th></tr></thead><tbody>${res.map((r, i) => {
    const e = r.e, o = r.se && r.se.out, gap = o ? `OUT L${o.round} · ${SE_SEC[o.sec]}` : i === 0 ? 'POLE' : r.t != null && p && p.t != null ? '+' + (r.t - p.t).toFixed(3) : '--';
    return `<tr class="${isMine(e) ? 'me' : ''} ${i === top.length ? 'cut' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td>${sc(r, 0)}${sc(r, 1)}${sc(r, 2)}<td class="ra">${r.t != null ? fmtTime(r.t) : 'NO TIME'}</td><td class="ra">${gap}</td></tr>`; }).join('')}</tbody></table>`;
  return html.replace(/<table class="dkfp">[\s\S]*?<\/table>/, tbl);
}; })(deskQualiRes);
// flag state: red only while the session is suspended
dkFlagState = (function (prev) { return function (kind, S) { if (kind !== 'race' && S && S.se) return S.chequered ? ['CHEQUERED FLAG', 'chq'] : S.t < S.se.red ? ['RED FLAG', 'red'] : ['GREEN FLAG', 'green']; return prev.apply(this, arguments); }; })(dkFlagState);
