// ===================== The session clock across split race sessions =====================
// The race clock counts up from 00:00:00. When a weekend runs its race as several sessions (The Ladder, Class Wars,
// heats…), each new session carries on from where the last one stopped instead of resetting.
hxChain('raceInit', race => { if (race.wk === WK && WK && !race.sprint) race.tOff = WK.clockOff || 0; });
finishRace = (function (prev) { return function () {
  const R = RACE, off = R && !R.sprint && R.wk === WK ? (R.tOff || 0) + (R.t || 0) : null;
  const r = prev.apply(this, arguments);
  if (off != null && WK) { WK.clockOff = WK.stage === 'wbreak' ? off : 0; }
  return r;
}; })(finishRace);
