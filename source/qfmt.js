// ===================== QUALIFYING FORMATS FROM EVERY ERA =====================
// Two-day timed (1950–95), single-lap (2003–04), aggregate single-lap (2005) and race-fuel Q3 (2006–09),
// on top of the one-hour session, knockout and 2016 elimination the game already runs.
const qFmt = () => (G && G.rules && G.rules.qfmt) || null;
const qTwoStage = () => ['twoday', 'onelap', 'agg'].includes(qFmt()) && WK && WK.stage === 'quali';
const qSolo = () => ['onelap', 'agg'].includes(qFmt()) && WK && WK.stage === 'quali';
const QF_LABEL = { twoday: ['Friday Qualifying', 'Saturday Qualifying'], onelap: ['Single-Lap Qualifying 1', 'Single-Lap Qualifying 2'], agg: ['Qualifying 1 (aggregate)', 'Qualifying 2 (aggregate)'] };

qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (key !== 'Q' || !['twoday', 'onelap', 'agg'].includes(qFmt())) return I;
  const st = Math.min(2, I.QS.stage);
  I.label = QF_LABEL[qFmt()][st - 1];
  if (qFmt() === 'twoday') { I.dur = 3600; I.runs = 3; }
  else { I.runs = 1; I.dur = WK.entries.length * 100 + 300; }
  I.cut = 0;
  return I;
}; })(qualiInfo);
// the quali page names the session properly
wkQuali = (function (prev) { return function (key) {
  let h = prev.apply(this, arguments);
  if (key === 'Q' && ['twoday', 'onelap', 'agg'].includes(qFmt()) && WK.Q.stage <= 2) {
    const I = qualiInfo('Q'), what = { twoday: 'best time from either day counts', onelap: WK.Q.stage === 1 ? 'one flying lap each — sets the running order' : 'one flying lap each, slowest first — sets the grid', agg: WK.Q.stage === 1 ? 'one flying lap each — first half of the aggregate' : 'one flying lap each — both times added together' }[qFmt()];
    h = h.replace(/Qualifying · one session \(\d+ format\)/, `${esc(I.label)} · ${qFmt() === 'twoday' ? '60 minutes' : 'one car at a time'}`).replace(' · fastest lap takes pole', ' · ' + what).replace(/Watch Qualifying live/, `Watch ${esc(I.label)} live`);
  }
  return h;
}; })(wkQuali);

// one car on track at a time: each driver gets an out lap, one flying lap and an in lap, in running order
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    if (qSolo() && WK.Q && WK.Q.stage <= 2) this.qfSolo(G0);
    if (qFmt() === 'kofuel' && WK && WK.stage === 'quali' && WK.Q && WK.Q.stage === 3) this.qfFuel();
  }
  qfSolo(G0) {
    const QS = WK.Q, st = QS.stage, gap = 100;
    let order;
    if (st === 1) { const rank = new Map(standingsDrivers(G0).map((d, i) => [d.id, i])); order = this.cars.slice().sort((a, b) => (rank.has(a.d.id) ? rank.get(a.d.id) : 99) - (rank.has(b.d.id) ? rank.get(b.d.id) : 99)); if (qFmt() === 'agg') order.reverse(); }
    else { const t1 = new Map((QS.qf1 || []).map(r => [r.e.d.id, r.t == null ? 1e9 : r.t])); order = this.cars.slice().sort((a, b) => (t1.get(b.d.id) || 1e9) - (t1.get(a.d.id) || 1e9)); }
    order.forEach((c, i) => { const r = c.runs[0] || { fly: this.base, crash: false, crashAt: 0.5 }; c.runs = [Object.assign({}, r, { start: 20 + i * gap, OL: this.base * 1.3, IL: this.base * 1.35, done: false, aborted: false, timed: false })]; c.qfOrder = i + 1; });
    this.dur = 20 + order.length * gap + this.base * 2.8;
    this.log = []; this.msg(`🟢 ${this.label}: one car at a time, ${order.length} flying laps — ${order[0].d.name} is first out`);
  }
  qfFuel() { // race fuel on board in Q3
    WK.qfuel = WK.qfuel || {};
    this.cars.forEach(c => { const kg = Math.round(rnd(22, 72)); WK.qfuel[c.d.id] = kg; c.runs.forEach(r => { r.fly += kg * 0.035; }); });
    this.msg('⛽ Q3 runs on race fuel — light cars will stop early in the race');
  }
}; })(QualiLive);

// the two sessions combine into one result: best of two days / second single lap / sum of both
applyQualiStage = (function (prev) { return function (QS, res) {
  if (!qTwoStage() || WK.stage !== 'quali') return prev.apply(this, arguments);
  if (QS.stage === 1) { QS.qf1 = res; QS.stage = 2; return; }
  const one = new Map((QS.qf1 || []).map(r => [r.e.d.id, r.t])), f = qFmt();
  let fin = res.map(r => { const a = one.get(r.e.d.id), b = r.t;
    const t = f === 'twoday' ? (a == null ? b : b == null ? a : Math.min(a, b)) : f === 'agg' ? (a == null || b == null ? null : a + b) : b;
    return Object.assign({}, r, { t, q1: a, q2: b }); });
  fin.sort((x, y) => (x.t == null) - (y.t == null) || (x.t || 0) - (y.t || 0));
  QS.qf2 = res; QS.rounds = [{ stage: 1, res: fin }]; QS.top = fin; QS.stage = 4; WK.grid = fin.map(r => r.e);
}; })(applyQualiStage);
// skipping to the result: the solo formats still run one lap per driver
runQualiSession = (function (prev) { return function (G0, wk, list, stage, risks) {
  if (!qSolo() && !(qFmt() === 'kofuel' && wk.stage === 'quali' && WK.Q.stage === 3)) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: I.runs, risks: risks || {} }); let n = 0;
  while (!Q.done && n++ < 60000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);

// ---------- 1996–2002 one-hour session: 12 laps per car (out and in laps included) ----------
// 4 runs of out lap + 1 hot lap + in lap, or 3 runs with an extra warm-up lap when the tyres need it
const q12On = () => !!(G && WK && WK.stage === 'quali' && G.rules && G.rules.quali === 'single' && (qFmt() === 'single' || (!qFmt() && G.year >= 1996 && G.year <= 2002)));
QualiLive = (function (P) { return class extends P {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    if (q12On()) this.q12Plan(G0, wk);
  }
  q12Plan(G0, wk) {
    const base = this.base, dur = this.dur, cold = (wk.weather.quali > 0.1 ? 0.3 : 0) + (G0.year <= 1998 ? 0.05 : 0);
    const W4 = [[0.02, 0.14], [0.27, 0.4], [0.52, 0.64], [0.76, 0.85]], W3 = [[0.04, 0.2], [0.38, 0.54], [0.7, 0.82]];
    this.cars.forEach(c => {
      const warm = Math.random() < 0.2 + cold, W = warm ? W3 : W4, runs = []; let free = 0;
      W.forEach(([a, b], k) => {
        const OL1 = base * 1.4 * rnd(0.97, 1.05), OL = warm ? OL1 + base * 1.15 * rnd(0.98, 1.04) : OL1, IL = base * 1.45 * rnd(0.97, 1.05);
        const start = Math.min(Math.max(rnd(a, b) * dur, free + rnd(20, 90)), dur - OL - base * 1.05);
        const q = qualiLap(G0, c.e, this.track, this.wet, c.risk), evo = k * 0.12 + (start / dur) * 0.2;
        runs.push({ start, OL, OL1: warm ? OL1 : null, IL, fly: q.crash ? base * rnd(1, 1.02) : q.t - evo, crash: q.crash, crashAt: rnd(0.2, 0.9), done: false, aborted: false });
        free = start + OL + base + IL;
      });
      c.runs = runs; c.q12 = { runs: runs.length, per: warm ? 4 : 3, warm };
    });
    this.log = []; this.msg(`🟢 ${this.label}: 60 minutes, 12 laps per car — out laps and in laps count`);
  }
  step(dt) {
    const r0 = super.step(dt);
    if (this.cars && this.cars[0] && this.cars[0].q12) this.cars.forEach(c => {
      if (!c.q12 || c.out) return;
      const r = c.runs.find(r => !r.done && this.t >= r.start);
      if (r && c.phase === 'out' && r.OL1) { const el = this.t - r.start; c.frac = el < r.OL1 ? el / r.OL1 : (el - r.OL1) / (r.OL - r.OL1); c.warmLap = el >= r.OL1; } else c.warmLap = false;
      const used = c.runs.filter(x => x.done).length * c.q12.per;
      if (used >= 12 && !c.q12.told) { c.q12.told = true; this.msg(`🏁 ${c.d.code} has used all 12 laps`, c.player || c.fav); }
      c.q12.used = Math.min(12, used + (r ? (c.phase === 'out' ? (c.warmLap ? 1 : 0) : c.phase === 'flying' ? c.q12.per - 2 : c.phase === 'in' ? c.q12.per - 1 : 0) : 0));
    });
    return r0;
  }
}; })(QualiLive);
runQualiSession = (function (prev) { return function (G0, wk, list, stage, risks) {
  if (!q12On()) return prev.apply(this, arguments);
  const I = qualiInfo('Q'), Q = new QualiLive(G0, wk, list, { dur: I.dur, label: I.label, cut: 0, runs: 4, risks: risks || {} }); let n = 0;
  while (!Q.done && n++ < 60000) Q.step(0.5);
  return Q.result;
}; })(runQualiSession);
wkQuali = (function (prev) { return function (key) { const h = prev.apply(this, arguments); return key === 'Q' && q12On() ? h.replace(' · fastest lap takes pole', ' · 12 laps per car · fastest lap takes pole') : h; }; })(wkQuali);
