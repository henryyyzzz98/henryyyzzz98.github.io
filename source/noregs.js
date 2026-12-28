// ===================== Real rules only =====================
// Also removed: the Competition choice (survival season) and the mix-eras option (line-up of one year, calendar of another).
// The first alternative-history regulations panel has been removed. Every game runs on the real rules of its season;
// any rule changes stored in an older save are cleared when it is loaded. (The rule code is kept outside the game in
// parked/, so individual options can be brought back one at a time.)
function nrClear(G0) {
  if (!G0) return G0;
  if (G0.survival) { G0.survival = false; G0.exSeason = false; G0.exSurv = false; delete G0.sv; } // survival season removed: back to the points championship
  if (G0.mix) { delete G0.mix; delete G0.lineYear; }                                             // mix eras removed: next season uses its own line-up
  if (G0.kos || (G0.cr && G0.cr.kos)) { delete G0.kos; delete G0.kosR0; if (G0.cr) delete G0.cr.kos; if (G0.timeline) G0.rules = rulesFor(dkRulesYear(G0)); if (G0 === G && WK && WK.kos) { if (WK.kos.cur) { WK.stage = 'results'; RACE = null; } delete WK.kos; } }   // King of Survival removed: the season goes on as a normal championship
  if (!G0.regs) return G0;
  const ex = G0.regs.format === 'exempt';
  delete G0.regs;
  G0.rules = G0.timeline ? rulesFor(dkRulesYear(G0)) : (G0.rules && G0.rules.year === G0.year ? Object.assign({}, G0.rules, { polePts: 0 }) : G0.rules);
  if (G0.rules) ['endu', 'elimRace', 'heats', 'hybrid', 'intruder', 'poleElim', 'groups', 'academy', 'forkRace', 'yieldRace', 'endlessGP', 'polePts'].forEach(k => delete G0.rules[k]);
  if (ex) { G0.exSeason = false; G0.exSurv = false; } // an exemption-weekend season carries on as a plain survival season
  return G0;
}
const _nr_render = render; render = function () { if (G && (G.regs || G.survival || G.mix || G.kos)) nrClear(G); return _nr_render.apply(this, arguments); };
