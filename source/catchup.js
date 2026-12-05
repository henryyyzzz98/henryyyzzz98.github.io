// ===================== CATCH UP qualifying (custom format) =====================
// A pursuit. Q1, Q2 and Q3 have no clock. Cars leave the pit lane slowest first, fastest last, each held back
// by its pace advantage over the slowest car (10 s for every second a lap quicker, at least 1 s apart), so the quick cars have to chase.
// CAUGHT = OUT: a car that is caught on the road by a car behind it is eliminated on the spot.
// Backstop: if nobody is caught for 2 × the ideal lap (session-best S1 + S2 + S3), the car with the slowest
// average lap goes. A retirement counts as an elimination. Q3 runs down to the last car: that's pole.
(function () {
  const Q = CR_DEF.find(d => d.k === 'quali');
  const txt = 'A pursuit: Q1, Q2 and Q3 with no clock. Cars leave the pits slowest first, fastest last, each held back 10 s for every second a lap it was quicker (at least 1 s apart) (Q1 by practice pace, Q2 and Q3 by the session before). Caught = out: once it has completed a flying lap, a car caught on the road by a car behind it is eliminated on the spot. If nobody is caught for 2 × the ideal lap (session-best S1 + S2 + S3), the slowest average lap goes. A retirement counts as an elimination. Q3 runs down to the last car.';
  const o = Q && Q.opts.find(o => o[0] === 'cu');
  if (o) o[2] = txt; else if (Q) Q.opts.push(['cu', 'Catch Up (custom)', txt]);
})();
const CU_K = 10, CU_MIN = 1.0; // seconds of start delay per second of pace advantage; minimum spacing between cars
const qCU = () => typeof qFmt === 'function' && qFmt() === 'cu' && !!WK && (WK.stage !== 'squali' || sqSameOn());
const cuIdeal = S => S._bs && S._bs.every(x => x != null) ? S._bs[0] + S._bs[1] + S._bs[2] : null;
// gap text between two cars on the road
function cuGap(c, ref, S) {
  if (c.elim || c.out) return 'OUT';
  if (c === ref) return 'LEADER';
  if (!c.cuGo) return 'PIT';
  const d = (ref.cuD || 0) - (c.cuD || 0);
  if (d >= 1) { const n = Math.floor(d); return `+${n} LAP${n > 1 ? 'S' : ''}`; }
  return '+' + Math.max(0, d * ((S && (cuIdeal(S) || S.base)) || 90)).toFixed(2);
}

// interval to the car directly in front on the road (Catch Up shows intervals, not gaps to the leader)
function cuInt(ord, i, S) {
  const c = ord[i]; if (c.elim || c.out) return 'OUT'; if (i === 0) return 'LEADER';
  return cuGap(c, ord[i - 1], S);
}

QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    this.cu = !!(this.lapMode && qCU());
    if (!this.cu) return;
    this.noSO = true;
    const E = this.elim, self = this;
    Object.defineProperty(E, 'gap', { configurable: true, get() { const i = cuIdeal(self); return 2 * (i || self.base); }, set() { } });
    this.elimPick = pool => { // backstop: slowest average lap among the cars still running
      const run = pool.filter(c => !c.out && c.cuCnt);
      return run.length ? run.reduce((a, b) => b.cuSum / b.cuCnt > a.cuSum / a.cuCnt ? b : a) : pool[pool.length - 1];
    };
    this.elimWhy = c => ` · nobody caught for ${fmtTime(E.gap)}: slowest average lap${c.cuCnt ? ` (${fmtTime(c.cuSum / c.cuCnt)})` : ''}`;
    this.log = this.log.filter(l => !/under way/.test(l.s)); this.events = [];
    // pursuit start: slowest first; each car waits CU_K seconds for every second it is quicker than the slowest
    const pace = this.cuPace(), slow = Math.max(...this.cars.map(c => pace.get(c)));
    const q = this.cars.slice().sort((a, b) => pace.get(b) - pace.get(a));
    let prevRel = -CU_MIN;
    q.forEach((c, i) => {
      c.runs = []; c.cuI = i; c.cuL = 0; c.cuT = null; c.cuN = 0; c.cuBase = 0; c.cuIx = 0; c.cuD = 0; c.cuSum = 0; c.cuCnt = 0;
      c.cuRel = Math.max(prevRel + CU_MIN, Math.min(this.base * 0.9, (slow - pace.get(c)) * CU_K)); prevRel = c.cuRel; // never a full lap behind
      this.planCU(c, c.cuRel, 4, true);
    });
    this.cuPrev = new Map();
    const n = this.cars.length, st = this.lapStage;
    this.msg(`🟢 ${this.label} is under way — Catch Up pursuit, no time limit. Slowest away first, fastest last: ${q.map(c => `${c.d.code} ${c.cuRel < 0.1 ? '0.0' : '+' + c.cuRel.toFixed(1)}`).join(' · ')}. Caught on the road = eliminated, until ${st < 3 ? (n - E.left) + ' remain' : 'one remains: that\'s pole'}. Backstop: nobody caught for 2 × the ideal lap → the slowest average lap goes.`, true);
  }
  // reference pace: Q1 from practice, Q2/Q3 from the session before; no time = treated as the slowest
  cuPace() {
    const m = new Map(), QS = curQS(), prev = QS && QS.rounds && QS.rounds.length ? QS.rounds[QS.rounds.length - 1].res : null;
    if (prev && this.lapStage > 1) prev.forEach(r => { if (r.t != null) m.set(r.e.d.id, r.t); });
    else (WK.fp || []).forEach(s => (s || []).forEach(r => { if (r.t != null && (!m.has(r.e.d.id) || r.t < m.get(r.e.d.id))) m.set(r.e.d.id, r.t); }));
    const est = c => { let s = 0; for (let k = 0; k < 3; k++) { const x = qualiLap(this.G, c.e, this.track, this.wet, 'normal'); s += x.t || this.base; } return s / 3; };
    if (!m.size) this.cars.forEach(c => m.set(c.d.id, est(c)));
    const worst = Math.max(...m.values());
    return new Map(this.cars.map(c => [c, m.has(c.d.id) ? m.get(c.d.id) : worst + 0.5]));
  }
  // back-to-back laps: an out lap (only when leaving the pits), then push laps with no in lap in between
  planCU(c, t0, n, out) {
    const base = this.base; let t = t0;
    for (let k = 0; k < n; k++) {
      const q = qualiLap(this.G, c.e, this.track, this.wet, 'normal'), crash = q.crash && Math.random() < 0.05;
      const evo = Math.min(0.6, t / 600 * 0.15), fade = Math.min(2.2, c.cuN * 0.06), traffic = Math.random() < 0.12 ? rnd(0.2, 1.0) : rnd(0, 0.25);
      const ol = k === 0 && out;
      const OL = ol ? base * 1.4 : 0.001; // out laps at a fixed pace so the start gaps hold
      const fly = crash ? base * rnd(1, 1.02) : (q.crash ? q.t || base : q.t) - evo + fade + traffic;
      c.runs.push({ start: t, OL, IL: 0.001, fly, crash, crashAt: rnd(0.2, 0.9), done: false, aborted: false, cuOut: ol });
      t += OL + fly + 0.001; c.cuN++;
    }
    c.cuEnd = t;
  }
  // distance covered in laps since the start (out laps count as a lap)
  cuDist(c) {
    const t = this.t;
    while (c.cuIx < c.runs.length) { const r = c.runs[c.cuIx]; if (r.aborted || t < r.start + r.OL + r.fly) break; c.cuBase += (r.cuOut ? 1 : 0) + 1; c.cuIx++; }
    let d = c.cuBase;
    for (let k = c.cuIx; k < c.runs.length; k++) {
      const r = c.runs[k]; if (t < r.start) break;
      if (r.cuOut) d += Math.min(1, (t - r.start) / r.OL);
      const t1 = r.start + r.OL; if (t < t1) break;
      const end = r.aborted ? r.abortT : t1 + r.fly; d += Math.max(0, Math.min(1, (Math.min(t, end) - t1) / r.fly));
      if (r.aborted) break;
    }
    return d;
  }
  schedule() {
    if (!this.cu) return super.schedule();
    if (this.rf && this.t < this.rf.until) return;
    this.cars.forEach(c => { if (!c.elim && !c.out && c.cuEnd - this.t < this.base * 2) this.planCU(c, c.cuEnd, 4, false); });
  }
  order() {
    if (!this.cu) return super.order();
    const out = this.elim.order.slice().reverse();
    return this.cars.filter(c => !c.elim).sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (b.cuD || 0) - (a.cuD || 0) || a.cuI - b.cuI).concat(out);
  }
  lapDone(c, lt) {
    if (this.cu) { const r = c.runs.find(r => r.timed && !r._cu); if (r) { r._cu = 1; c.cuL = (c.cuL || 0) + 1; c.cuT = r.start + r.OL + r.fly; c.cuSum += lt; c.cuCnt++; } }
    return super.lapDone(c, lt);
  }
  crash(c, r) {
    if (this.cu) this.cars.forEach(o => { if (!o.elim && !o.out) o.cuD = this.cuDist(o); });
    super.crash(c, r);
    if (!this.cu) return;
    // red flag: everyone returns to the pits; at the restart they leave in road order, held back by their gap on the road
    const from = (this.rf && this.rf.until) || this.t + 60, run = this.order().filter(o => !o.elim && !o.out);
    const lead = run.length ? run[0].cuD : 0, lap = cuIdeal(this) || this.base;
    run.forEach((o, i) => {
      o.runs.forEach(rr => { if (!rr.done && !rr.aborted) { if (this.t >= rr.start + rr.OL && this.t < rr.start + rr.OL + rr.fly) { rr.aborted = true; rr.abortT = this.t; } else if (this.t < rr.start + rr.OL) rr.done = true; } });
      o.cuBase = o.cuD; o.cuIx = o.runs.length;
      this.planCU(o, from + Math.min(this.base * 1.5, (lead - o.cuD) * lap) + i * 0.05, 4, true);
    });
    this.cuPrev = new Map();
    this.msg(`🕒 Pursuit restart: cars leave in road order, held back by their gaps (${run.slice(0, 6).map(o => o.d.code).join(', ')}${run.length > 6 ? '…' : ''})`, false);
  }
  step(dt) {
    if (!this.cu) return super.step(dt);
    if (this.done) return;
    const E = this.elim, left0 = E.left, gap0 = cuIdeal(this);
    if (this.lapStage === 3) this.lapStage = 2.999; // no shootout: Q3 runs down to the last car
    super.step(dt);
    if (this.lapStage === 2.999) this.lapStage = 3;
    if (this.done) return;
    // out laps count as laps
    this.cars.forEach(c => c.runs.forEach(r => { if (r.cuOut && !r.oc && !r.done && !c.out && this.t >= r.start + r.OL) { r.oc = 1; c.cuL = (c.cuL || 0) + 1; c.cuT = r.start + r.OL; } }));
    const red = this.rf && this.t < this.rf.until;
    const live = this.cars.filter(c => !c.elim && !c.out);
    if (!red) live.forEach(c => { c.cuD = this.cuDist(c); if (!c.cuGo && c.runs.length && this.t >= (c.runs[c.cuIx] || {}).start) c.cuGo = true; });
    // CAUGHT = OUT: a car that was behind on the road is now level or ahead
    if (!red && E.left > 0) {
      const P = this.cuPrev, caught = [];
      live.forEach(x => {
        if (!P.has(x) || !x.cuGo || !x.cuCnt) return; // safe until it has completed a flying lap
        const y = live.find(y => y !== x && y.cuGo && P.has(y) && P.get(y) < P.get(x) && y.cuD >= x.cuD);
        if (y) caught.push([x, y]);
      });
      caught.sort((a, b) => a[0].cuD - b[0].cuD).forEach(([x, y]) => {
        if (E.left <= 0 || x.elim) return;
        const pos = this.order().filter(c => !c.elim).indexOf(x) + 1;
        x.elim = true; x.out = true; x.phase = 'garage'; E.order.push(x); E.left--; this.pend = null;
        this.msg(`⛔ ${x.d.name} is eliminated — P${pos}, caught by ${y.d.code} 🎯`, true);
      });
      this.cuPrev = new Map(live.filter(c => !c.elim).map(c => [c, c.cuD]));
    } else if (red) this.cuPrev = new Map();
    const gi = cuIdeal(this);
    if (this.armed && gi != null && gap0 != null && gi < gap0 - 1e-6) this.msg(`📐 New ideal lap ${fmtTime(gi)} — backstop now ${fmtTime(2 * gi)}`, false);
    if (E.left < left0) this.lastE = this.t; // any elimination restarts the backstop
    // a retirement counts as an elimination
    this.cars.forEach(c => {
      if (c.elim || !c.out || c.phase !== 'crashed' || E.left <= 0) return;
      const pos = this.cars.filter(x => !x.elim).length;
      c.elim = true; E.order.push(c); E.left--; this.pend = null; this.lastE = Math.max(this.t, (this.rf && this.rf.until) || 0);
      this.msg(`⛔ ${c.d.name} is eliminated — P${pos}, the retirement counts as this elimination`, true);
    });
    if (E.left === 0) { this.chequered = true; this.finish(); }
  }
};
