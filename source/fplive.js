// ===================== Free Practice, simulated in full =====================
// Every practice session is now a real timed session, run lap by lap like qualifying: the era's session length, cars going
// out on run plans (installation laps, set-up runs, qualifying simulations, long runs on race fuel), the clock, red flags
// for crashes (the clock keeps running in practice, nothing is added back), the chequered flag. You can watch it live on
// the broadcast view (with the Practice & Qualifying music) or skip it; skipping simulates exactly the same session.
// Session lengths by era (minutes, FP1 / FP2 / FP3):
//   2021+ 60/60/60 · 2007–2020 90/90/60 · 2006 60/60/60 · 1996–2005 60/60/45 · before 1996 90/90/90
function fpRegs(y) {
  if (y >= 2021) return [60, 60, 60];
  if (y >= 2007) return [90, 90, 60];
  if (y === 2006) return [60, 60, 60];
  if (y >= 1996) return [60, 60, 45];
  return [90, 90, 90];
}
const fpMins = (wk, i) => { const r = fpRegs(G.year); return wk && wk.sprint ? r[0] : (r[i] || r[r.length - 1]); };
const fpLabel = (wk, n) => wk && wk.sprint ? 'Practice' : 'FP' + n;
// the timetable and the session tabs follow the era's session lengths
docSched = (function (prev) { return function (wk) {
  const s = prev.apply(this, arguments); try { if (s && s.fp) s.fp = s.fp.map((f, i) => [f[0], f[1], fpMins(wk, i)]); } catch (e) { } return s;
}; })(docSched);

// ---------- the session ----------
const FP_BASE = _q16_QualiLive;
class FPLive extends FP_BASE {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, { dur: opts.dur, label: opts.label, cut: 0, runs: 1, windows: [[0, 1e-6]], risks: {} });
    this.fp = true; this.session = opts.session; this.progs = {};
    this.wet = Math.max(0, Math.min(1, opts.wet != null ? opts.wet : wk.weather.quali));
    this.log = []; this.events = [];
    this.cars.forEach(c => { const p = (opts.programs && opts.programs[c.d.id]) || pick(['setup', 'setup', 'long', 'quali']); this.progs[c.d.id] = p; c.prog = p; c.runs = this.fpPlan(c, p); c.tyre = c.runs[0] ? c.runs[0].ty : 'M'; });
    this.msg(`🟢 ${this.label} is under way — ${Math.round(this.dur / 60)} minutes on the clock${this.wet > 0.25 ? ' · the track is wet' : ''}`);
  }
  fpLap(e, kind, ty, i, t0) {
    const evo = Math.min(0.6, t0 / this.dur * 0.45) + this.session * 0.08;
    if (kind === 'quali') { const q = qualiLap(this.G, e, this.track, this.wet, 'normal'); return { t: (q.t != null ? q.t : this.base) + rnd(0.15, 0.55) + (ty !== 'S' && this.wet <= 0.25 ? 0.6 : 0) - evo, crash: q.crash && Math.random() < 0.4 }; }
    const c0 = { d: e.d, t: e.t, tyre: ty, wear: Math.min(0.85, i * (kind === 'long' ? 0.03 : 0.02)), mode: 'std', setup: e.setup };
    const lt = lapTimeFor(this.G, c0, this.track, { lap: kind === 'long' ? i : this.track.laps * 0.7, wet: this.wet, quali: false }) - evo - (kind === 'long' ? 0 : 0.4);
    const crash = Math.random() < 0.0012 * (1 + this.wet * 3) * (1 + Math.max(0, 100 - e.d.cons) / 60) ;
    return { t: lt, crash };
  }
  fpPlan(c, prog) {
    const D = this.dur, base = this.base, e = c.e, runs = [], wetTy = this.wet > 0.65 ? 'W' : this.wet > 0.25 ? 'I' : null;
    let t = rnd(0.005, 0.1) * D, k = 0;
    const want = prog === 'quali' ? rint(4, 6) : prog === 'long' ? rint(4, 5) : rint(5, 8);
    for (; k < want; k++) {
      let kind = prog;
      if (k === 0) kind = 'inst';                                                     // installation run
      else if (prog === 'setup' && k === want - 1 && Math.random() < 0.5) kind = 'quali';
      else if (prog === 'quali' && k === want - 1 && Math.random() < 0.5) kind = 'long';
      else if (prog === 'long' && k === 1 && Math.random() < 0.6) kind = 'setup';
      const n = kind === 'inst' ? 1 : kind === 'long' ? rint(10, 18) : kind === 'quali' ? rint(2, 3) : rint(3, 6);
      const ty = wetTy || (kind === 'quali' ? 'S' : kind === 'long' ? pick(['M', 'H', 'M', 'S']) : pick(['M', 'S', 'H', 'M']));
      const OL0 = base * 1.4 * rnd(0.97, 1.05), IL0 = base * 1.45 * rnd(0.97, 1.05);
      // the whole run has to start before the flag
      if (t + OL0 > D - 20) break;
      let cur = t; const laps = kind === 'inst' ? [] : Array.from({ length: n }, (_, i) => this.fpLap(e, kind, ty, i, t));
      if (kind === 'inst') { runs.push({ start: cur, OL: OL0, fly: base * rnd(1.08, 1.15), IL: IL0, crash: false, crashAt: 0.5, done: false, aborted: false, ty, slow: true, kind }); cur += OL0 + runs[runs.length - 1].fly + IL0; }
      else for (let i = 0; i < laps.length; i++) {
        const OL = i === 0 ? OL0 : 0.01, IL = i === laps.length - 1 || laps[i].crash ? IL0 : 0.01;
        runs.push({ start: cur, OL, fly: laps[i].t, IL, crash: laps[i].crash, crashAt: rnd(0.2, 0.9), done: false, aborted: false, ty, kind });
        cur += OL + laps[i].t + IL; if (laps[i].crash) break;
      }
      if (runs.some(r => r.crash)) break;
      t = cur + rnd(2, 7) * 60 * Math.max(0.6, D / 3600);                            // back in the garage between runs
    }
    return runs;
  }
  step(dt) {
    if (this.done) return;
    if (this.t >= this.dur) this.cars.forEach(c => c.runs.forEach(r => { if (!r.done && r.start >= this.dur) r.done = true; }));   // nobody starts a new lap after the flag
    // the tyre each car is on right now
    for (const c of this.cars) {
      const r = c.out ? null : c.runs.find(r => !r.done && this.t >= r.start); if (!r) continue;
      c.tyre = r.ty; c.tyHist = c.tyHist || [];
      if (r.OL > 1 && !r._h) { r._h = 1; c.tyHist.push(r.ty); }
    }
    super.step(dt);
  }
  lapDone(c, lt) {
    const r = c.runs.find(x => !x.done && x.timed && !x._seen); if (r) r._seen = true;
    if (r && r.slow) { c.laps++; c.last = lt; return; }                              // an installation lap isn't timed for the classification
    super.lapDone(c, lt);
    if (c.best === lt) c.bestTy = c.tyre;
  }
  crash(c, r) {
    // in practice the clock keeps running through a red flag: the stoppage just eats into everyone's running
    c.out = true; c.phase = 'crashed';
    this.msg(`🟥 RED FLAG — ${c.d.name} crashes${c.best ? '' : ' without setting a time'}! The clock keeps running`, true);
    this.abortLaps(c);
    const pause = rnd(240, 480); this.red = (this.red || 0) + 1;
    this.cars.forEach(o => o.runs.forEach(rr => { if (this.t < rr.start) rr.start += pause; }));
    this.msg(`🟢 The session resumes${this.t + pause < this.dur ? ` with ${fmtClock(this.dur - this.t - pause)} left` : ''}`, false);
  }
  finish() {
    if (this.done) return;
    super.finish();
    // laps actually driven (every lap of a run counts)
    const T = this.t;
    const lapsOf = c => c.runs.reduce((n, r) => { if (T < r.start) return n; let k = 0; const t1 = r.start + r.OL, t2 = t1 + r.fly; if (r.OL > 1 && T >= t1) k++; if (!r.aborted && !(r.crash && T >= t1 + r.fly * r.crashAt) && T >= t2) k++; if (r.IL > 1 && T >= t2 + r.IL && !r.crash) k++; return n + k; }, 0);
    this.result.forEach(x => { const c = this.cars.find(y => y.e === x.e); x.laps = lapsOf(c); x.tyre = c.bestTy || c.tyre || 'M'; x.prog = c.prog; });
  }
}
// The conditions a session runs in (weather, track temperature, tyre sets), set while its laps are worked out.
// Each function (G0, wk, session, programs) may return another one that puts things back afterwards.
const FP_COND = [];
// Who drives in place of a race driver: rookies in FP1 (fiareg3.js) and compulsory reserve sessions (creg.js).
// The substitute's own entry learns from the session; the race driver's stays as it was.
function fpSubs(G0, wk, session) {
  const subs = fiaRookSubs(G0, wk, session);
  return subs.concat(crResSubs(G0, wk, session, subs.map(s => s.e))).filter((s, i, L) => L.findIndex(x => x.d.id === s.d.id) === i && !wk.entries.some(e => e.d.id === s.d.id)).map(({ e, d, kind }) => ({ e, r: { d, t: e.t, setup: e.setup * 0.85, tyreKnow: e.tyreKnow, qualiPrep: e.qualiPrep, sub: { kind, out: e.d.id, code: e.d.code } } }));
}
const FP_SUB_ICON = { rook: '🎓', res: '🧢' };
function fpMake(G0, wk, session, programs) {
  const subs = fpSubs(G0, wk, session), list = wk.entries.map(e => { const s = subs.find(x => x.e === e); return s ? s.r : e; });
  const plan = Object.assign({}, programs); subs.forEach(({ e, r }) => { if (plan[e.d.id]) plan[r.d.id] = plan[e.d.id]; });
  const undo = FP_COND.map(f => f(G0, wk, session, programs)).filter(u => typeof u === 'function').reverse();
  const part = session === 2 ? 1 : rnd(0, 1), wet = wk.weather.quali * (wk.e11fp ? 1 : part); // the weather fronts give each session its own weather
  let F; try { F = new FPLive(G0, wk, list, { dur: fpMins(wk, session - 1) * 60, label: fpLabel(wk, session), session, programs: plan, wet }); } finally { undo.forEach(u => u()); }
  F.asked = programs || {};
  subs.forEach(({ e, r }) => F.msg(`${FP_SUB_ICON[r.sub.kind]} ${r.d.name} drives ${e.d.name}'s ${e.t.name}`, false));
  return F;
}
// run a session start to finish (used when you skip it, and by every format that runs a practice session)
function fpSimulate(G0, wk, session, programs) {
  const F = fpMake(G0, wk, session, programs);
  let n = 0; while (!F.done && n++ < 40000) F.step(1);
  if (!F.done) F.finish();
  return F;
}
// what each driver learnt (the run plan's gains, as before), and the classification rows
function fpApply(wk, F) {
  const rows = F.result.map(x => ({ e: x.e, sub: x.e.sub, t: x.t, prog: F.progs[x.e.d.id], laps: x.laps, tyre: x.tyre, crash: x.crash, bestAt: x.bestAt }));
  rows.forEach(r => {
    const e = r.e, prog = r.prog, done = Math.min(1, r.laps / 18), gain = rnd(0.10, 0.2) * (0.8 + e.d.craft / 400) * (0.4 + 0.6 * done);
    if (prog === 'setup') e.setup = clamp(e.setup + gain, 0, 1);
    if (prog === 'long') e.tyreKnow = clamp(e.tyreKnow + gain * 0.9, 0, 1);
    if (prog === 'quali') e.qualiPrep = clamp(e.qualiPrep + gain, 0, 1);
  });
  wk.fpLog = wk.fpLog || []; wk.fpLog.push({ red: F.red || 0, dur: Math.round(F.dur / 60), log: F.log.slice(0, 40) });
  return rows;
}
// a practice session with everything that follows from it: the engine files add set-up work, tyre sets and track evolution
function runPractice(G0, wk, session, programs) {
  const rows = fpApply(wk, FP_HELD || fpSimulate(G0, wk, session, programs));
  fiaRookRan(G0, wk, rows, session); crResRan(G0, wk, rows, session); fiaNightAI(G0, wk, session);
  return rows;
}
// a session you watched goes through the same chain once it is over
let FP_HELD = null;
function fpWatch(G0, wk, session, programs) { return fpMake(G0, wk, session, programs); }
function fpWatched(F) {
  WK.FPS.live = null; FP_HELD = F;
  try { WK.fp.push(runPractice(G, WK, F.session, F.asked || {})); } finally { FP_HELD = null; }
  WK.session++;
}

// ---------- live sessions ----------
curQS = (function (prev) { return function () { if (WK && WK.stage === 'fp') return WK.FPS || (WK.FPS = { rounds: [], live: null, stage: 1 }); return prev.apply(this, arguments); }; })(curQS);
const fpLive = () => !!(WK && WK.stage === 'fp' && WK.FPS && WK.FPS.live && !WK.FPS.live.done);
A.runfp = (function (prev) { return function (el) {
  if (!WK || WK.stage !== 'fp' || WK.session > WK.sessions) return prev.apply(this, arguments);
  if (el === true || fpLive()) {   // skipping: the same session, simulated in full
    if (fpLive()) { const F = WK.FPS.live; let n = 0; while (!F.done && n++ < 40000) F.step(1); if (!F.done) F.finish(); fpWatched(F); }
    else return prev.apply(this, arguments);
    if (el !== true) render(); return;
  }
  const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
  const s = WK.session;
  WK.FPS = { rounds: [], stage: 1, live: fpWatch(G, WK, s, progs) };
  PAUSED = false; SPEED = 16; render(); window.scrollTo(0, 0);
}; })(A.runfp);
// leaving practice early (skip practice, skip to qualifying or the race) finishes a running session first
['skipfp', 'toquali', 'autorace'].forEach(k => { const p = A[k]; if (typeof p !== 'function') return; A[k] = function () { if (fpLive()) { cancelAnimationFrame(raf); A.runfp(true); } return p.apply(this, arguments); }; });
finishQualiLive = (function (prev) { return function () {
  if (!WK || WK.stage !== 'fp') return prev.apply(this, arguments);
  cancelAnimationFrame(raf);
  const F = WK.FPS && WK.FPS.live; if (F) fpWatched(F);
  PAUSED = false; autosave(); render(); window.scrollTo(0, 0);
}; })(finishQualiLive);
dkStage = (function (prev) { return function () { if (VIEW === 'weekend' && fpLive()) return 'quali'; return prev.apply(this, arguments); }; })(dkStage);
render = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (VIEW === 'weekend' && fpLive()) startQualiLoop(); } catch (e) { console.error(e); } return r; }; })(render);

// a practice session in progress is saved with the weekend checkpoint, and comes back paused where you left it
WK_CLASSES.FPLive = () => FPLive.prototype;
wkRestore = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (r && fpLive()) PAUSED = true; } catch (e) { } return r; }; })(wkRestore);

// ---------- the classification documents: real times of day, NO TIME for a car that never set one ----------
docFP = (function (prev) { return function (i) {
  const S = docState(); ((WK.fp && WK.fp[i]) || []).forEach(x => { if (x.sub && !S.ents.concat(S.subs || []).some(y => y.id === x.e.d.id)) (S.subs = S.subs || []).push(docEnt(x.e, 0)); }); // reserves and rookies are not on the entry list
  const r = prev.apply(this, arguments);
  try {
    const rows = WK.fp[i], d = docState().list.find(x => x.key === 'fp' + i); if (!rows || !d || !d.body || d.body._fx) return r;
    const sc = docSched(WK).fp[i] || [0, 750, 60], best = (rows.find(x => x.t != null) || {}).t;
    d.body._fx = 1; if (WK.sprint) d.body.label = 'Practice Session';
    d.body.rows.forEach((x, k) => { const R = rows[k]; if (!R) return; if (R.bestAt != null) x.tod = sc[1] * 60 + R.bestAt; x.gap = k && R.t != null && best != null ? R.t - best : null; x.int = k && R.t != null && rows[k - 1].t != null ? R.t - rows[k - 1].t : null; });
  } catch (e) { }
  return r;
}; })(docFP);
