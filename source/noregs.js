// ===================== Real rules only =====================
// Also removed: the Competition choice (survival season) and the mix-eras option (line-up of one year, calendar of another).
// The alternative-history regulations panel has been removed. Every game runs on the real rules of its season;
// any rule changes stored in an older save are cleared when it is loaded. (The rule code stays in the source,
// switched off, so individual options can be brought back one at a time.)
dkRegsActive = function () { return false; };
function nrClear(G0) {
  if (!G0) return G0;
  if (G0.survival) { G0.survival = false; G0.exSeason = false; G0.exSurv = false; delete G0.sv; } // survival season removed: back to the points championship
  if (G0.mix) { delete G0.mix; delete G0.lineYear; }                                             // mix eras removed: next season uses its own line-up
  if (!G0.regs) return G0;
  const ex = G0.regs.format === 'exempt';
  delete G0.regs;
  G0.rules = G0.timeline ? rulesFor(dkRulesYear(G0)) : (G0.rules && G0.rules.year === G0.year ? Object.assign({}, G0.rules, { polePts: 0 }) : G0.rules);
  if (G0.rules) ['endu', 'elimRace', 'heats', 'hybrid', 'intruder', 'poleElim', 'groups', 'academy', 'forkRace', 'yieldRace', 'endlessGP', 'polePts'].forEach(k => delete G0.rules[k]);
  if (ex) { G0.exSeason = false; G0.exSurv = false; } // an exemption-weekend season carries on as a plain survival season
  return G0;
}
if (typeof SETUP !== "undefined" && SETUP) { SETUP.regs = null; SETUP.comp = 'points'; SETUP.mixCal = null; SETUP.mixMode = 'advance'; }
const _nr_newGame = newGame; newGame = function () { if (SETUP) { SETUP.regs = null; SETUP.comp = 'points'; SETUP.mixCal = null; SETUP.mixMode = 'advance'; } return nrClear(_nr_newGame.apply(this, arguments)); };
const _nr_newTL = newTimelineGame; newTimelineGame = function () { if (SETUP) { SETUP.regs = null; SETUP.comp = 'points'; SETUP.mixCal = null; SETUP.mixMode = 'advance'; } return nrClear(_nr_newTL.apply(this, arguments)); };
const _nr_loadSeason = loadSeason; loadSeason = function (G0) { nrClear(G0); return _nr_loadSeason.apply(this, arguments); };
const _nr_startWeekend = startWeekend; startWeekend = function () { nrClear(G); return _nr_startWeekend.apply(this, arguments); };
A.dkreg = A.dkreg2 = function () { };
const _nr_render = render; render = function () { if (typeof G !== "undefined" && G && (G.regs || G.survival || G.mix)) nrClear(G); return _nr_render.apply(this, arguments); };

const _nr_startgame = A.startgame; A.startgame = function () { if (SETUP) { SETUP.regs = null; SETUP.comp = 'points'; SETUP.mixCal = null; SETUP.mixMode = 'advance'; } return _nr_startgame.apply(this, arguments); };
A.setcomp = A.mixcal = A.mixmode = function () { };
