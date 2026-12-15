// ===================== Red flags by severity, race time limits, ideal-lap elimination =====================

// ---------- race red flags: length depends on what happened (never less than 10 minutes) ----------
const RF_MIN = 600;
function rfDur(race, sev) {
  let d = rnd(RF_MIN, 960);                                   // a single car in the barriers
  if (sev.n > 1) d += (sev.n - 1) * rnd(180, 420);            // more cars, more barrier and debris work
  if (sev.inj) d += rnd(900, 1800);                           // a driver needs medical attention
  if (sev.fatal) d += rnd(1800, 2700);
  if (race.wet > 0.5) d += rnd(120, 480);                     // repairs in the rain take longer
  return Math.max(RF_MIN, Math.round(d / 30) * 30);
}
const rfHM = (race, t) => typeof p3Wall === 'function' && WK && race === RACE ? p3HM(p3Wall('race', race, t)) : null;
function rfAnnounce(race, why) {
  const m = Math.round((race.red.until - race.t) / 60), at = rfHM(race, race.red.until);
  race.msg(`🕒 ${why} — the resumption time will be confirmed with at least 10 minutes' notice`, true);
}
const _rf_crash = simCrashIncident;
simCrashIncident = function (race, cars, flagCar) {
  const G0 = race.G, inj0 = Object.keys(G0.simInj || {}).length, dead0 = (G0.simDead || []).length;
  race._rfSev = { n: cars.length, inj0, dead0 };
  try { return _rf_crash.apply(this, arguments); } finally { race._rfSev = null; }
};
const _rf_red = simRedFlag;
simRedFlag = function (race) {
  const ok = _rf_red.apply(this, arguments);
  if (ok && race.red) {
    const s = race._rfSev || { n: 1, inj0: 0, dead0: 0 }, G0 = race.G;
    const sev = { n: s.n, inj: Object.keys(G0.simInj || {}).length > s.inj0, fatal: (G0.simDead || []).length > s.dead0 };
    race.red.kind = 'crash'; race.red.until = race.t + rfDur(race, sev);
    rfAnnounce(race, sev.fatal || sev.inj ? 'Medical intervention and barrier repairs' : sev.n > 1 ? 'Multi-car accident, barrier repairs' : 'Barrier repairs');
  }
  return ok;
};
// heavy rain can stop a race too; it restarts once the rain eases
function rfWeather(race) {
  if (race.red || race.chequered || race.redN >= simC('redMax') || race.leaderLap < 1) return;
  race.redN++; race.sc = 0; race.vsc = 0; race.flag = 'red';
  race.red = { until: race.t + rnd(RF_MIN, 1500), kind: 'weather' };
  race.msg(`🟥 RED FLAG — the race is stopped: too much standing water (${race.redN}/${simC('redMax')})`, true);
  const ord = race.order().filter(c => !c.out && !c.finished);
  for (let i = 1; i < ord.length; i++) { const c = ord[i], p = ord[i - 1], tgt = Math.min(p.dist - 14, (c.laps + 1) * race.L - 1); if (tgt > c.dist) c.dist = tgt; }
  ord.forEach(c => { c.pitT = 0; c.spin = 0; c.tyre = 'W'; c.wear = 0; c.age = 0; c.used.add('W'); c.pitReq = null; });
  rfAnnounce(race, 'Heavy rain');
}
const _rf_restart = simRestart;
simRestart = function (race) {
  const r = race.red;
  if (r && r.kind === 'weather' && race.wet > 0.78) {
    // still too wet: the rain may ease, otherwise the restart is pushed back
    if (Math.random() < 0.55) { race.wetTarget = rnd(0.45, 0.7); race.msg('🌦️ The rain is easing', true); }
    r.until = race.t + rnd(300, 600); rfAnnounce(race, 'Restart delayed, still too wet'); return;
  }
  _rf_restart.apply(this, arguments);
  if (r && r.kind === 'weather' && race.rules && race.rules.sc !== false) race.startSC(); // wet restarts go behind the safety car
};

// ---------- 2-hour racing limit and 3-hour overall clock (Grands Prix) ----------
const RT_RACE = 7200, RT_TOTAL = 10800;
hxChain('raceInit', race => { race.rtRed = 0; race.rtFlag = null; race.laps0 = race.laps; });
hxChain('onStep', (race, dt) => {
  if (!race.red && !race.chequered && race.leaderLap >= 1 && race.wet > 0.86 && race.wetTarget >= 0.85 && simC('red') > 0 && Math.random() < 0.0012 * (dt || 0.5)) rfWeather(race);
  if (race.sprint || race.endless || race.chequered || race.done || race.rtRed == null || (typeof tlimOn === 'function' && !tlimOn(race.G))) return;
  if (race.red) race.rtRed += dt || 0;
  const total = race.t, racing = total - race.rtRed;
  const lead = race.order().find(c => !c.out && !c.finished); if (!lead) return;
  if (total >= RT_TOTAL && race.red) { // the 3-hour mark during a stoppage: the race is over
    race.red = null; race.flag = 'chq'; race.chequered = true; race.rtFlag = '3h'; race.rtNoTyre = true;
    race.msg('⏱ The 3-hour limit has been reached during the suspension — the race will not resume. Result taken as the race stood.', true);
    race.order().filter(c => !c.out && !c.finished).forEach((c, i) => { c.finished = true; c.finishT = race.t + i * 0.001; });
    return;
  }
  if (!race.rtFlag && (racing >= RT_RACE || total >= RT_TOTAL)) {
    race.rtFlag = racing >= RT_RACE ? '2h' : '3h';
    const n = Math.min(race.laps, lead.laps + 1);
    if (n < race.laps) {
      race.laps = n;
      race.msg(`⏱ ${race.rtFlag === '2h' ? 'Two hours of racing' : 'The 3-hour limit'} reached — the chequered flag will be shown at the end of lap ${n}`, true);
    }
  }
});

// ---------- qualifying red flags: the clock stops, at least 10 minutes ----------
(function () {
  let P = QualiLive.prototype; while (Object.getPrototypeOf(P) && Object.getPrototypeOf(P).crash) P = Object.getPrototypeOf(P);
  P.crash = function (c, r) {
    c.out = true; c.phase = 'crashed';
    const R = Math.max(RF_MIN, Math.round(rnd(RF_MIN, 1080) + (this.wet > 0.5 ? rnd(120, 420) : 0)));
    this.rf = { from: this.t, until: this.t + R };
    this.msg(`🟥 RED FLAG — ${c.d.name} crashes${c.best ? '' : ' without setting a time'}!`, true);
    const at = typeof p3Wall === 'function' && WK ? p3HM(p3Wall('quali', this, this.rf.until)) : null;
    this.msg(`🕒 Session suspended, the clock is stopped — restart expected in about ${Math.round(R / 60)} minutes${at ? ` (${at})` : ''}`, true);
    this.dur += R; if (this.elim) this.elim.next += R; if (this.due != null) this.due += R; if (this.lastE != null) this.lastE += R;
    // planned runs move back by the stoppage; laps in progress are aborted; cars on an out-lap go again after the restart
    this.cars.forEach(o => { if (o === c || o.out) return; o.runs.forEach(rr => {
      if (rr.done || rr.aborted) return;
      const t1 = rr.start + rr.OL;
      if (this.t < rr.start) rr.start += R;
      else if (this.t < t1) rr.start = this.rf.until + rnd(0, 90);
      else if (this.t < t1 + rr.fly) { rr.aborted = true; rr.abortT = this.t; }
    }); });
  };
  const clk = P.clock;
  P.clock = function () { const h = this.rf && this.t < this.rf.until ? this.rf.until - this.t : 0; return Math.max(0, clk.call(this) - h); };
})();
const _rf_flag = dkFlagState;
dkFlagState = function (kind, S) {
  if (kind === 'race' && S && S.red && !S.chequered) return ['RED FLAG', 'red'];
  if (kind !== 'race' && S && !S.chequered) return S.rf && S.t < S.rf.until ? ['RED FLAG', 'red'] : ['GREEN FLAG', 'green'];
  return _rf_flag.apply(this, arguments);
};

// ---------- ideal-lap elimination qualifying (custom format) ----------
(function () {
  const Q = CR_DEF.find(d => d.k === 'quali');
  if (Q && !Q.opts.some(o => o[0] === 'ielim')) Q.opts.push(['ielim', 'Ideal-lap elimination (custom)', 'Q1, Q2 and Q3 with no clock, ranked by ideal lap (own best S1 + S2 + S3). Once everyone has a time, a driver is knocked out every <session-best ideal lap>; the interval shortens whenever a faster ideal lap is set. Eliminations wait for every lap in progress to finish; a retirement counts as an elimination. Q3 runs down to the last car.']);
})();
const qIdeal = () => typeof qFmt === 'function' && qFmt() === 'ielim' && WK && (WK.stage !== 'squali' || sqSameOn());
const qIdealOf = c => { const b = c._bs; return b && b.every(x => x != null) ? b[0] + b[1] + b[2] : null; };
// runs on top of the open-ended (no clock) elimination session: ranking, interval, waiting and retirements are changed here
QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    this.ideal = !!(this.lapMode && qIdeal());
    if (!this.ideal) return;
    this.noSO = true; // no shootout: Q3 runs down to the last car
    const E = this.elim, self = this;
    Object.defineProperty(E, 'gap', { configurable: true, get() { return self.bestIdeal || self.base; }, set() { } });
    this.log = this.log.filter(l => !/under way/.test(l.s)); this.events = [];
    const n = this.cars.length, st = this.lapStage;
    this.msg(`🟢 ${this.label} is under way — no time limit. Drivers are ranked by their ideal lap (own best S1 + S2 + S3). Once everyone has a time, the slowest is out every <best ideal lap> until ${st < 3 ? (n - E.left) + ' remain' : 'one remains: that\'s pole'}. Eliminations wait for every lap in progress; a retirement counts as an elimination.`, true);
  }
  schedule() { if (this.rf && this.t < this.rf.until) return; return super.schedule(); } // nobody goes out under a red flag
  order() {
    if (!this.ideal) return super.order();
    const out = this.elim.order.slice().reverse(), v = c => qIdealOf(c) ?? 1e9;
    return this.cars.filter(c => !c.elim).sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || v(a) - v(b)).concat(out);
  }
  step(dt) {
    if (this.rf && this.t < this.rf.until) this.redT = (this.redT || 0) + (dt || 0);
    if (!this.ideal) return super.step(dt);
    if (this.done) return;
    const E = this.elim;
    // the interval is the session's best ideal lap, refreshed whenever someone sets a faster one
    const bi = Math.min(...this.cars.map(c => qIdealOf(c) ?? Infinity));
    if (isFinite(bi)) { if (this.bestIdeal != null && bi < this.bestIdeal - 1e-6 && this.armed) this.msg(`📐 New best ideal lap ${fmtTime(bi)} — eliminations now every ${fmtTime(bi)}`, false); this.bestIdeal = bi; }
    // wait for every lap in progress, including laps started while waiting (up to two intervals)
    if (this.pend && this.pend.wait && this.t - this.pend.due < 2 * E.gap) this.cars.forEach(c => { if (!c.elim && !c.out && (c.phase === 'flying' || c.phase === 'out')) this.pend.wait.add(c); });
    if (this.lapStage === 3 && this.noSO) this.lapStage = 2.999; // keeps the shootout from starting
    const left0 = E.left;
    super.step(dt);
    if (this.lapStage === 2.999) this.lapStage = 3;
    if (E.left < left0 && this.lastE != null) this.lastE = this.t; // next interval counts from the actual elimination
    // a retirement counts as an elimination
    if (!this.done) this.cars.forEach(c => {
      if (c.elim || !c.out || c.phase !== 'crashed' || E.left <= 0) return;
      const pos = this.cars.filter(x => !x.elim).length;
      c.elim = true; E.order.push(c); E.left--; this.pend = null; this.lastE = Math.max(this.t, (this.rf && this.rf.until) || 0);
      this.msg(`⛔ ${c.d.name} is eliminated — P${pos}, the retirement counts as this elimination`, true);
    });
    if (!this.done && E.left === 0) { this.chequered = true; this.finish(); }
  }
  finish() {
    if (!this.ideal) return super.finish();
    if (this.done) return;
    super.finish();
    if (this.result) this.result = this.order().map(c => ({ e: c.e, t: qIdealOf(c) ?? c.best, crash: c.out && c.best == null, risk: c.risk }));
  }
};
