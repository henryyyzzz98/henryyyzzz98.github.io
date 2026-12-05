// ===================== SECTOR ELIMINATION qualifying (custom format) =====================
// One car on track at a time: each driver runs out lap + one timed lap + in lap, and the next car only leaves the pits
// once the previous one is back in. When every remaining driver has run, the slowest in the sector being judged is out:
// round 1 judges Sector 1, round 2 Sector 2, round 3 Sector 3, then the cycle repeats until three drivers remain.
// The final three are ranked on their best S1 + best S2 + best S3 from all their laps.
(function () {
  const Q = CR_DEF.find(d => d.k === 'quali');
  const txt = 'One car on track at a time: each driver runs one timed lap, and the next car leaves only when the previous one is back in the pits. When everyone has run, the slowest driver in Sector 1 is out; the next lap judges Sector 2, then Sector 3, and the cycle repeats until three drivers remain. The final three are ranked on their best S1 + S2 + S3 from all their laps.';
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
  return h.replace(/Qualifying · one session \(\d+ format\)/, 'Sector Elimination qualifying · one car at a time')
    .replace(' · fastest lap takes pole', ' · one timed lap each per round; the slowest in S1, then S2, then S3 is out, round after round, until 3 remain · best S1 + S2 + S3 decides pole')
    .replace('Knockout qualifying decides the grid. Watch every flying lap live.', 'Sector Elimination decides the grid: one car at a time, one sector judged per round.');
}; })(wkQuali);

QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    this.se = null;
    if (qSE()) this.seInit();
  }
  seInit() {
    const n = this.cars.length;
    this.elapsed = true; this.dur = 1e7; this.cut = 0; this.log = []; this.events = []; this.seSB = [null, null, null];
    this.elim = n > 3 ? { left: n - 3, gap: 1e9, next: Infinity, order: [] } : null;
    const pace = this.sePace(), q = this.cars.slice().sort((a, b) => pace.get(b) - pace.get(a));
    q.forEach((c, i) => { c.runs = []; c.seB = [null, null, null]; c.seL = []; c.seQ = i; });
    this.se = { round: 1, sec: 0, queue: q, idx: 0, cur: null, run: null, hold: 20, rounds: [], target: Math.min(3, n) };
    this.msg(`🟢 ${this.label} is under way — one car on track at a time. Round 1: everyone runs one timed lap and the slowest in Sector 1 is out. Then Sector 2, Sector 3, and round again until ${this.se.target} remain, ranked on best S1 + S2 + S3.`, true);
    this.msg(`📋 Round 1 · S1 decides · running order, slowest first: ${q.map(c => c.d.code).join(', ')}`, false);
  }
  // round 1 runs in reverse order of practice pace (slowest first)
  sePace() {
    const m = new Map();
    (WK.fp || []).forEach(s => (s || []).forEach(r => { if (r.t != null && (!m.has(r.e.d.id) || r.t < m.get(r.e.d.id))) m.set(r.e.d.id, r.t); }));
    if (!m.size) this.cars.forEach(c => { const x = qualiLap(this.G, c.e, this.track, this.wet, 'normal'); m.set(c.d.id, x.t || this.base); });
    const worst = Math.max(...m.values());
    return new Map(this.cars.map(c => [c, m.has(c.d.id) ? m.get(c.d.id) : worst + 0.5]));
  }
  seRun(c, t0) {
    const base = this.base, S = this.se, q = qualiLap(this.G, c.e, this.track, this.wet, c.risk);
    const crash = q.crash && Math.random() < 0.3;
    let pace = q.crash ? null : q.t; if (pace == null) { const q2 = qualiLap(this.G, c.e, this.track, this.wet, 'safe'); pace = q2.t || base * 1.01; }
    const fly = pace - Math.min(0.8, (S.round - 1) * 0.05); // the track rubbers in round by round
    const r = { start: t0, OL: base * 1.4 * rnd(0.97, 1.03), IL: base * 1.45 * rnd(0.97, 1.03), fly, crash, crashAt: rnd(0.15, 0.95), done: false, aborted: false, seR: S.round };
    r._sp = dkSplit(this.track, fly, c.d.id + ':se' + S.round + ':' + this.G.year);
    c.runs.push(r);
    return r;
  }
  seSec(c, s, i) {
    if (c.seB[i] == null || s < c.seB[i]) c.seB[i] = s;
    if (this.seSB[i] == null || s < this.seSB[i]) this.seSB[i] = s;
  }
  lapDone(c, lt) {
    if (this.se) {
      const r = c.runs.find(r => r.timed && !r._se); if (r) r._se = 1;
      const res = super.lapDone(c, lt);
      const S = this.se, k = S.sec, L = r ? seRec(c, r.seR) : null;
      if (L && c.p3del && c.p3del.has(c.laps)) { L.del = true; L.t = null; return res; } // deleted lap: no sector times this round
      if (L) { L.s = r._sp.slice(); L.t = lt; r._sp.forEach((s, i) => this.seSec(c, s, i)); }
      if (L && L.s[k] != null) {
        const done = S.queue.map(x => seRec(x, S.round)).filter(l => l && l.s[k] != null).map(l => l.s[k]).sort((a, b) => a - b);
        const p = done.indexOf(L.s[k]) + 1;
        this.msg(`⏱ ${c.d.code} ${fmtTime(lt)} — ${SE_SEC[k]} ${L.s[k].toFixed(3)}: ${p === 1 ? 'fastest' : p + (p === 2 ? 'nd' : p === 3 ? 'rd' : 'th')} of ${done.length}${p === done.length && done.length > 1 ? ' ⚠️ slowest so far' : ''}`, c.fav || c.player);
      }
      return res;
    }
    return super.lapDone(c, lt);
  }
  crash(c, r) {
    super.crash(c, r);
    if (!this.se) return;
    const L = seRec(c, r.seR), k = Math.floor(r.crashAt * 3);
    if (L) { L.crash = true; if (r._sp) for (let i = 0; i < k; i++) { L.s[i] = r._sp[i]; this.seSec(c, r._sp[i], i); } }
    this.se.hold = this.t + 90; // red flag while the car is recovered
  }
  clock() { return this.se ? this.t : super.clock(); }
  nextElim() { return this.se ? null : super.nextElim(); }
  order() {
    if (!this.se) return super.order();
    const out = this.elim ? this.elim.order.slice().reverse() : [];
    return this.cars.filter(c => !c.elim).sort((a, b) => (seIdeal(a) ?? 1e9) - (seIdeal(b) ?? 1e9) || a.seQ - b.seQ).concat(out);
  }
  step(dt) {
    if (!this.se) return super.step(dt);
    if (this.done) return;
    super.step(dt);
    if (this.done) return;
    const S = this.se;
    if (S.cur) { const c = S.cur; if (c.out || S.run.done) { S.cur = null; S.run = null; S.hold = Math.max(S.hold, this.t + 4); } else return; }
    if (this.t < S.hold) return;
    while (S.idx < S.queue.length) {
      const c = S.queue[S.idx++], L = { round: S.round, sec: S.sec, s: [null, null, null], t: null };
      c.seL.push(L);
      if (c.out) { L.dns = true; continue; }
      S.cur = c; S.run = this.seRun(c, this.t + 1);
      if (c.fav || c.player) this.msg(`🚦 ${c.d.code} leaves the pits for round ${S.round}`, false);
      return;
    }
    this.seEndRound();
  }
  seEndRound() {
    const S = this.se, k = S.sec, alive = this.cars.filter(c => !c.elim);
    const val = c => { const L = seRec(c, S.round); return L && L.s[k] != null ? L.s[k] : Infinity; };
    const rank = alive.slice().sort((a, b) => val(a) - val(b) || (seIdeal(a) ?? 1e9) - (seIdeal(b) ?? 1e9) || a.seQ - b.seQ);
    const rec = { round: S.round, sec: k, out: null, t: null, margin: null, pos: null };
    if (this.elim && alive.length > S.target) {
      const x = rank[rank.length - 1], y = rank[rank.length - 2], vx = val(x), vy = y ? val(y) : Infinity;
      Object.assign(rec, { out: x.d.id, t: vx === Infinity ? null : vx, margin: vx !== Infinity && vy !== Infinity ? vx - vy : null, pos: alive.length, by: y ? y.d.id : null });
      x.elim = true; x.out = true; if (x.phase !== 'crashed') x.phase = 'garage'; x.seOut = { round: S.round, sec: k, t: rec.t, pos: alive.length };
      this.elim.order.push(x); this.elim.left--;
      this.msg(`⛔ ${x.d.name} is eliminated — slowest in ${SE_SEC[k]} in round ${S.round}${rec.t != null ? ` (${rec.t.toFixed(3)}${rec.margin != null ? `, +${rec.margin.toFixed(3)} to ${y.d.code}` : ''})` : (seRec(x, S.round) || {}).del ? ' (lap deleted)' : ' (no time)'} · classified P${alive.length}`, true);
    }
    S.rounds.push(rec);
    const left = this.cars.filter(c => !c.elim);
    if (left.length <= S.target || left.every(c => c.out)) return this.seFinal();
    S.round++; S.sec = (S.sec + 1) % 3; S.idx = 0; S.hold = this.t + 30;
    S.queue = left.slice().sort((a, b) => (seIdeal(b) ?? 1e9) - (seIdeal(a) ?? 1e9) || b.seQ - a.seQ); // slowest first
    this.msg(`🔁 Round ${S.round} · ${SE_SEC[S.sec]} decides · ${left.length} cars · running order: ${S.queue.map(c => c.d.code).join(', ')}`, true);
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
      r.se = { b: c.seB.slice(), out: c.seOut || null, n: c.seL.filter(l => l.t != null).length };
    });
    this.result.seRounds = this.se.rounds.map(r => Object.assign({}, r));
  }
};

// one session decides the whole grid
applyQualiStage = (function (prev) { return function (QS, res) {
  if (!qSE()) return prev.apply(this, arguments);
  QS.rounds.push({ stage: QS.stage, res }); QS.top = res; QS.stage = 4; QS.seRounds = res.seRounds || QS.seRounds || [];
  if (WK.stage === 'squali') WK.sgrid = res.map(r => r.e); else WK.grid = res.map(r => r.e);
}; })(applyQualiStage);
runQualiSession = (function (prev) { return function (G0, wk, list, stage, risks) {
  if (!qSE() || wk !== WK) return prev.apply(this, arguments);
  const I = qualiInfo(wk.stage === 'squali' ? 'SQ' : 'Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 1, risks: risks || {} }); let n = 0;
  while (!Q.done && n++ < 400000) Q.step(1);
  return Q.result;
}; })(runQualiSession);
A.qskip = (function (prev) { return function () { const Q = curQS() && curQS().live; if (!Q || !Q.se) return prev.apply(this, arguments); let n = 0; while (!Q.done && n++ < 400000) Q.step(1); }; })(A.qskip);
A.seskip = () => { const Q = curQS() && curQS().live; if (!Q || !Q.se || Q.done) return; const r0 = Q.se.round; let n = 0; while (!Q.done && Q.se.round === r0 && n++ < 100000) Q.step(1); if (typeof dkUpdate === 'function') dkUpdate(); };

// ---------- broadcast: running order, sector timing, eliminations ----------
function seSess(S) {
  const E = S.se, left = S.cars.filter(c => !c.elim).length;
  return E.fin ? `${esc(S.label)} · FINAL · best S1 + S2 + S3` : `ROUND ${E.round} · <span class="se-k s${E.sec + 1}">${SE_SEC[E.sec]} DECIDES</span> · ${left} LEFT · ${fmtClock(S.t)}`;
}
// live sector value for the car on track this round
function seLive(S, c, i) {
  const E = S.se, L = seRec(c, E.round);
  if (L && L.s[i] != null) return { v: L.s[i] };
  if (E.cur === c && E.run && c.phase === 'flying') return c.frac >= (i + 1) / 3 ? { v: E.run._sp[i] } : { live: true };
  return {};
}
const SE_SHORT = { 'OUT LAP': 'OUT', 'IN LAP': 'IN', 'PIT EXIT': 'EXIT', CRASHED: 'CRASH', DELETED: 'DEL', 'NO RUN': 'DNS', WAITING: 'WAIT' };
function seStatus(S, c, qi) {
  const E = S.se, L = seRec(c, E.round);
  if (c.elim) return ['OUT', 'r'];
  if (E.cur === c) return c.phase === 'out' ? ['OUT LAP', 'g'] : c.phase === 'flying' ? [`FLYING ${Math.round(c.frac * 100)}%`, 'pu'] : c.phase === 'in' ? ['IN LAP', 'g'] : ['PIT EXIT', 'g'];
  if (L && L.crash) return ['CRASHED', 'r'];
  if (L && L.del) return ['DELETED', 'r'];
  if (L && L.dns) return ['NO RUN', 'r'];
  if (L && L.t != null) return ['DONE', 'dn'];
  if (L) return ['RUN', 'dn'];
  if (qi === E.idx) return ['NEXT', 'y'];
  return ['WAITING', 'dim'];
}
// current elimination candidate: slowest judged sector among the cars that have run
function seDanger(S) {
  const E = S.se, k = E.sec, ran = E.queue.filter(c => { const L = seRec(c, E.round); return L && (L.t != null || L.crash || L.dns || L.del); });
  if (!ran.length || E.fin) return null;
  const v = c => { const L = seRec(c, E.round); return L.s[k] != null ? L.s[k] : Infinity; };
  return ran.reduce((a, b) => v(b) > v(a) ? b : a);
}
const seCell = (v, cls) => v == null ? '<td>-.-</td>' : `<td><span class="dksec ${cls || ''}">${v.toFixed(3)}</span></td>`;
function seHead(S, tab) {
  const E = S.se, ran = E.queue.filter(c => { const L = seRec(c, E.round); return L && (L.t != null || L.crash || L.dns || L.del); }).length;
  return `<div class="se-head"><b>ROUND ${E.round}</b><span class="se-k s${E.sec + 1}">${SE_SEC[E.sec]} DECIDES</span><span class="dk-mut">${E.fin ? 'final three ranked on best S1 + S2 + S3' : `${Math.max(0, ran)}/${E.queue.length} run · ${S.cars.filter(c => !c.elim).length} left · ${E.target} go through`}</span><span class="sp"></span>${E.fin ? '' : '<button data-a="seskip" title="Simulate to the end of this round">Skip round ⏩</button>'}</div>`;
}
function seRunTable(S) {
  const E = S.se, k = E.sec, dz = seDanger(S);
  const vals = E.queue.map(c => seLive(S, c, k).v).filter(v => v != null).sort((a, b) => a - b);
  return `<table class="dkt se-t"><thead><tr><th>Run</th><th class="l">Driver</th><th class="l hm">Team</th><th>Status</th><th class="hm">Lap</th><th class="se-j">${SE_SEC[k]}</th><th>Rank</th></tr></thead><tbody>${E.queue.map((c, qi) => {
    const [st, sc] = seStatus(S, c, qi), L = seRec(c, E.round), j = seLive(S, c, k), rk = j.v != null ? vals.indexOf(j.v) + 1 : null;
    const cls = j.v != null && j.v === vals[0] ? 'pu' : dz === c ? 'rd' : 'ye';
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${dz === c ? 'se-dz' : ''} ${E.cur === c ? 'se-on' : ''} ${c.elim ? 'out' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}">
      <td>${qi + 1}</td><td class="l">${esc(dkShort(c.d))}</td><td class="l hm">${esc(c.t.name)}</td><td><span class="se-st ${sc}">${st}</span></td><td class="hm">${L && L.t != null ? dkT(L.t) : E.cur === c && c.phase === 'flying' ? '<span class="dk-mut">···</span>' : '—'}</td>
      ${j.v != null ? `<td class="se-j"><span class="dksec ${cls}">${j.v.toFixed(3)}</span></td>` : `<td class="se-j">${j.live ? '<span class="dk-mut">···</span>' : L && (L.crash || L.dns || L.del) ? 'NO TIME' : '-.-'}</td>`}
      <td>${dz === c ? '⚠ DROP' : rk ? rk + '/' + vals.length : ''}</td></tr>`; }).join('')}</tbody></table>`;
}
function seSecTable(S, ord) {
  const E = S.se, k = E.sec, SB = S.seSB, dz = seDanger(S), alive = ord.filter(c => !c.elim), p = alive[0], pi = seIdeal(p);
  return `<table class="dkt se-t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="hm">R${E.round} Lap</th><th class="se-j">R${E.round} ${SE_SEC[k]}</th>${[0, 1, 2].map(x => `<th class="${x === k ? '' : 'hm'}">Best ${SE_SEC[x]}</th>`).join('')}<th>Total</th><th>Gap</th></tr></thead><tbody>${ord.map((c, i) => {
    const id = seIdeal(c), j = seLive(S, c, k), L = seRec(c, E.round);
    const jc = c.elim ? '<td class="se-j"></td>' : j.v != null ? `<td class="se-j"><span class="dksec ${SB[k] != null && Math.abs(j.v - SB[k]) < 1e-9 ? 'pu' : dz === c ? 'rd' : Math.abs(j.v - c.seB[k]) < 1e-9 ? 'gr' : 'ye'}">${j.v.toFixed(3)}</span></td>` : `<td class="se-j">${j.live ? '<span class="dk-mut">···</span>' : L && (L.crash || L.dns || L.del) ? 'NO TIME' : '-.-'}</td>`;
    const bestC = x => { const v = c.seB[x], h = x === k ? '' : 'hm'; return v == null ? `<td class="${h}">-.-</td>` : `<td class="${h}"><span class="dksec ${SB[x] != null && Math.abs(v - SB[x]) < 1e-9 ? 'pu' : ''}">${v.toFixed(3)}</span></td>`; };
    const gap = c.elim ? `OUT R${c.seOut.round} ${SE_SEC[c.seOut.sec]}` : i === 0 ? (id != null ? 'POLE' : '—') : id != null && pi != null ? '+' + (id - pi).toFixed(3) : '—';
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${c.elim ? 'out' : ''} ${dz === c ? 'se-dz' : ''} ${E.fin && i === E.target - 1 ? 'se-cutl' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}">
      <td>${i + 1}</td><td class="l">${esc(dkShort(c.d))}</td><td class="hm">${c.elim ? '' : L && L.t != null ? dkT(L.t) : E.cur === c && c.phase === 'flying' ? '<span class="dk-mut">···</span>' : L && L.del ? 'DELETED' : '—'}</td>${jc}${bestC(0)}${bestC(1)}${bestC(2)}<td>${id != null ? dkT(id) : '--:--.---'}</td><td>${gap}</td></tr>`; }).join('')}</tbody></table>`;
}
function seOutTable(S) {
  const E = S.se, R = E.rounds.filter(r => r.out).slice().reverse(), nm = id => { const c = S.cars.find(x => x.d.id === id); return c ? c : null; };
  if (!R.length) return `<div class="dk-mut se-none">No one is out yet. The first elimination comes when every driver has run round 1 — the slowest in Sector 1 goes.</div>`;
  return `<table class="dkt se-t"><thead><tr><th>Round</th><th>Sector</th><th class="l">Eliminated</th><th>Time</th><th>Margin</th><th class="l hm">To</th><th>Classified</th></tr></thead><tbody>${R.map(r => {
    const c = nm(r.out), y = r.by ? nm(r.by) : null;
    return `<tr class="${c.player || c.fav ? 'me' : ''}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}"><td>R${r.round}</td><td><span class="se-k s${r.sec + 1}">${SE_SEC[r.sec]}</span></td><td class="l">${esc(dkShort(c.d))}</td><td>${r.t != null ? r.t.toFixed(3) : 'NO TIME'}</td><td>${r.margin != null ? '+' + r.margin.toFixed(3) : '—'}</td><td class="l hm">${y ? esc(y.d.code) : ''}</td><td>P${r.pos}</td></tr>`; }).join('')}</tbody></table>`;
}
function seOrderTable(S, ord) {
  const tab = /^se/.test(DK.tab) ? DK.tab : 'serun';
  return seHead(S, tab) + (tab === 'sesec' ? seSecTable(S, ord) : tab === 'seout' ? seOutTable(S) : seRunTable(S));
}
// telemetry page: running order box
function seRunBox(S) {
  const E = S.se, k = E.sec, dz = seDanger(S);
  return `<div class="dk-mut dkrun-h">ROUND ${E.round} · ${SE_SEC[k]} DECIDES · ${S.cars.filter(c => !c.elim).length} LEFT</div>` + E.queue.map((c, qi) => {
    const [st, sc] = seStatus(S, c, qi), j = seLive(S, c, k);
    return `<div class="dkx ${E.cur === c ? 'first' : ''} ${c.player || c.fav ? 'me' : ''}" data-a="follow" data-v="${c.d.id}"><span>${qi + 1}</span><i style="background:${c.t.color}"></i><b>${c.d.num || ''}</b><span class="nm">${esc(c.d.name)}</span><span class="lp se-st ${sc}">${/^FLYING/.test(st) ? 'FLY' : SE_SHORT[st] || st}</span><span class="${dz === c ? 'se-dzt' : ''}">${j.v != null ? j.v.toFixed(3) : ''}</span></div>`; }).join('');
}

// ---------- official document: Sector Elimination classification ----------
docQRows = (function (prev) { return function (QS, sprint) {
  const o = prev.apply(this, arguments);
  if (QS && QS.seRounds && QS.rounds && QS.rounds.length) {
    const res = QS.rounds[QS.rounds.length - 1].res;
    o.se = { rounds: QS.seRounds.map(r => ({ round: r.round, sec: r.sec, out: r.out || null, by: r.by || null, t: r.t != null ? r.t : null, margin: r.margin != null ? r.margin : null, pos: r.pos || null })),
      rows: res.map(r => ({ id: r.e.d.id, b: r.se ? r.se.b : [null, null, null], tot: r.t != null ? r.t : null, lap: r.lap != null ? r.lap : null, laps: r.laps || 0, n: r.se ? r.se.n : 0, out: r.se ? r.se.out : null, crash: !!r.crash })) };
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
  const fmtS = (r) => r.out ? `R${r.out.round} · ${SE_SEC[r.out.sec]} · ${r.out.t != null ? r.out.t.toFixed(3) : 'NO TIME'}` : '';
  const main = `<table class="fd-tab fd-time fd-qt se-dt"><thead><tr><th></th><th>NO</th><th class="l">DRIVER</th><th>NAT</th><th class="l">ENTRANT</th><th class="fd-q">BEST S1</th><th>BEST S2</th><th>BEST S3</th><th class="fd-q">TOTAL</th><th>GAP</th><th class="fd-q">LAPS</th><th>TIMED</th><th class="fd-q l">ELIMINATED</th></tr></thead><tbody>
    ${rows.map((r, i) => { const x = E(r.id); return `<tr class="${i === top.length - 1 ? 'fd-cut' : ''}"><td>${i + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${docFlag(x.nat)}</td><td class="l">${esc(x.team)}</td>${sc(r, 0)}${sc(r, 1)}${sc(r, 2)}<td class="fd-q">${r.out ? (r.tot != null ? `<span class="se-dmut">${docLap(r.tot)}</span>` : '') : `<b>${docLap(r.tot)}</b>`}</td><td>${!r.out && i > 0 && pole && r.tot != null ? (r.tot - pole.tot).toFixed(3) : ''}</td><td class="fd-q">${r.laps}</td><td>${r.n}</td><td class="fd-q l">${fmtS(r)}</td></tr>`; }).join('')}</tbody></table>`;
  const outs = X.rounds.filter(r => r.out);
  const elim = outs.length ? `<h4 class="fd-h4">ELIMINATION SUMMARY</h4><table class="fd-tab fd-time se-dt"><thead><tr><th>ROUND</th><th>SECTOR JUDGED</th><th>NO</th><th class="l">DRIVER ELIMINATED</th><th>SECTOR TIME</th><th>MARGIN</th><th class="l">NEXT SLOWEST</th><th>CLASSIFIED</th></tr></thead><tbody>
    ${outs.map(r => { const x = E(r.out), y = r.by ? E(r.by) : null; return `<tr><td>${r.round}</td><td>SECTOR ${r.sec + 1}</td><td><b>${x.no}</b></td><td class="l"><b>${esc(docName(x.name))}</b></td><td>${r.t != null ? r.t.toFixed(3) : 'NO TIME'}</td><td>${r.margin != null ? '+' + r.margin.toFixed(3) : ''}</td><td class="l">${y ? esc(docName(y.name)) : ''}</td><td>${r.pos}</td></tr>`; }).join('')}</tbody></table>` : '';
  const pl = pole ? (() => { const x = E(pole.id); return `<div class="fd-pl"><h4>POLE POSITION · BEST S1 + S2 + S3</h4><div><b>${x.no}</b> <b>${esc(docName(x.name))}</b> ${docFlag(x.nat)} ${esc(x.team)}<span>${docLap(pole.tot)}</span><span>${pole.b.map(v => v.toFixed(3)).join(' + ')}</span></div></div>`; })() : '';
  const fs = SB.some(Boolean) ? `<div class="fd-pl"><h4>FASTEST SECTORS</h4>${SB.map((s, i) => { if (!s) return ''; const x = E(s.id); return `<div><b>S${i + 1}</b> <b>${x.no}</b> <b>${esc(docName(x.name))}</b> ${esc(x.team)}<span>${s.t.toFixed(3)}</span></div>`; }).join('')}</div>` : '';
  return `<div class="fd-page fd-wide">${docSheetHead(doc, D, `${nm} Session ${B.final ? 'Final' : 'Provisional'} Classification - Sector Elimination`)}
    <div class="se-dnote">One car on track at a time. Each round every remaining driver runs one timed lap; the slowest in the sector judged that round (S1, S2, S3 in turn) is eliminated, until ${top.length} remain. The final ${top.length} are ranked on the total of their best sectors.</div>
    ${main}${pl}${fs}${elim}
    ${B.final ? `<div class="fd-sigs fd-sigs2"><b>The Stewards</b></div>` : `<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div>`}<div class="fd-foot">Simulated in PitWall — timing produced by the game for this weekend.</div></div>`;
}

// qualifying results screen: best sectors, total and where each driver went out
deskQualiRes = (function (prev) { return function (key) {
  let html = prev.apply(this, arguments);
  if (!qSE() || (key === 'SQ') !== (WK.stage === 'squali')) return html;
  const QS = key === 'SQ' ? WK.SQ : WK.Q;
  html = html.replace(/ · \d+ MIN · /, ' · NO CLOCK · ').replace('One session · fastest lap takes pole', 'Sector Elimination · one car at a time · the slowest in S1, then S2, then S3 is out each round until 3 remain');
  if (!(QS.stage > 3 && QS.seRounds && QS.rounds.length)) return html;
  const res = QS.rounds[QS.rounds.length - 1].res, top = res.filter(r => !(r.se && r.se.out)), p = top[0];
  const SB = [0, 1, 2].map(i => Math.min(...res.map(r => r.se && r.se.b[i] != null ? r.se.b[i] : Infinity)));
  const sc = (r, i) => { const v = r.se && r.se.b[i]; return v == null ? '<td class="ra">-.-</td>' : `<td class="ra ${v === SB[i] ? 'pu' : ''}">${v.toFixed(3)}</td>`; };
  const tbl = `<table class="dkfp"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Best S1</th><th class="ra">Best S2</th><th class="ra">Best S3</th><th class="ra">Total</th><th class="ra">Gap</th></tr></thead><tbody>${res.map((r, i) => {
    const e = r.e, o = r.se && r.se.out, gap = o ? `OUT R${o.round} · ${SE_SEC[o.sec]}` : i === 0 ? 'POLE' : r.t != null && p && p.t != null ? '+' + (r.t - p.t).toFixed(3) : '--';
    return `<tr class="${isMine(e) ? 'me' : ''} ${i === top.length ? 'cut' : ''}" data-prof="${e.d.id}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><td class="pos">P${String(i + 1).padStart(2, '0')}</td><td class="l">${dkFlag(e.d.nat)} ${dkNm(e.d.name)}</td><td class="l hm">${esc(e.t.name)}</td>${sc(r, 0)}${sc(r, 1)}${sc(r, 2)}<td class="ra">${r.t != null ? fmtTime(r.t) : 'NO TIME'}</td><td class="ra">${gap}</td></tr>`; }).join('')}</tbody></table>`;
  return html.replace(/<table class="dkfp">[\s\S]*?<\/table>/, tbl);
}; })(deskQualiRes);
