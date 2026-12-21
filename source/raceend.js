// ===================== Race over when nobody is left running =====================
// If every car has retired before the chequered flag (the last runner drops out), the race used to keep going with an
// empty track until the long safety time-out. Now race control shows the chequered flag at once: the cars are
// classified on laps completed (those who covered 90% of the leader's laps are classified, Art. B2.5.5), and points are scaled to the share of the distance the leader completed (Art. A2.2.1: fewer than two
// laps — no points; under 25%, 25–50%, 50–75% — the reduced scales; 75% or more — full points).
Race.prototype.step = (function (prev) { return function (dt) {
  const r = prev.apply(this, arguments);
  if (!this.done && !this.chequered && this.cars.length && !this.elim && this.cars.every(c => c.out || c.finished)) reEnd(this);
  return r;
}; })(Race.prototype.step);
function reEnd(race) {
  const lead = Math.max(0, ...race.cars.map(c => c.laps || 0)), sched = race.laps0 || race.laps;
  race.reEnd = { lead, sched };
  race.chequered = true; race.flag = 'chq'; race.sc = 0; race.vsc = 0; race.red = null;
  race.msg(`🏁 CHEQUERED FLAG — no cars left running after ${lead} of ${sched} laps. The race is over; drivers are classified on laps completed`, true);
  race.finish();
}
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  if (!was && this.reEnd && this.result) {
    const L = this.reEnd.lead, need = Math.max(1, Math.ceil(L * 0.9));
    this.result.forEach(x => { if (x.out && x.laps >= need && L >= 1) { x.outWhy = x.out; x.out = null; x.cls = true; } });
  }
  return r;
}; })(Race.prototype.finish);
// points on the scale of laps completed
const RE_SCALE = [0.25, 0.5, 0.75];
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    if (!race || !race.reEnd || race.sprint) return out;
    const { lead: L, sched } = race.reEnd, f = L / Math.max(1, sched), col = L < 2 ? -1 : f < 0.25 ? 0 : f < 0.5 ? 1 : f < 0.75 ? 2 : 3;
    const S = G0.results[G0.results.length - 1]; if (!S || !S.rows) return out;
    S.rows.forEach(x => { const rr = race.result.find(y => y.id === x.id); if (rr && rr.cls) x.cls = rr.outWhy; });
    if (typeof fiaOn === 'function' && fiaOn(G0) && typeof fiaStdPts === 'function' && (fiaStdPts(G0.rules && G0.rules.points) || fiaPast(G0))) return out; // the FIA module already applied A2.2.1
    if (col === 3) return out;
    const P = (G0.rules && G0.rules.points) || POINTS, table = col < 0 ? [] : P.map(p => Math.round(p * RE_SCALE[col] * 2) / 2);
    if (typeof fiaRepoint === 'function') fiaRepoint(G0, S.rows, table);
    S.fiaCol = null; S.reScale = col; S.rePT = table;
    news(G0, col < 0 ? '📕 Every car retired before two laps were completed — no points awarded.' : `📕 Every car retired with ${Math.round(f * 100)}% of the distance completed — points awarded at ${RE_SCALE[col] * 100}% (scale by laps completed, Art. A2.2.1).`);
  } catch (e) { console.error('race end points', e); }
  return out;
}; })(applyRaceResult);
if (typeof FIA_APPLIED !== 'undefined') FIA_APPLIED['B2.5.5'] = 'Race classification by complete laps; a race in which every car retires ends at once and the cars covering 90% of the leader\'s laps are classified.';
