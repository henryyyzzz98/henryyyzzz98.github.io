// ===================== Real rules only =====================
// Also removed: the Competition choice (survival season) and the mix-eras option (line-up of one year, calendar of another).
// The first alternative-history regulations panel has been removed. Every game runs on the real rules of its season;
// any rule changes stored in an older save are cleared when it is loaded. (The rule code is kept outside the game in
// parked/, so individual options can be brought back one at a time.)
// the points the races of this season would have given
function nrPoints(G0) {
  if (G0.timeline) G0.rules = rulesFor(dkRulesYear(G0)); const P = (G0.rules && G0.rules.points) || [], res = {}, sum = {};
  (G0.results || []).forEach(s => s.rows.forEach(r => { r.pts = r.out ? 0 : P[r.pos - 1] || 0; delete r.thHow; (res[r.id] = res[r.id] || []).push(r.pts); sum[r.team] = (sum[r.team] || 0) + r.pts; }));
  Object.values(G0.drivers).forEach(d => { d.res = res[d.id] || []; }); recomputePoints(G0); Object.values(G0.teams).forEach(t => { t.pts = sum[t.id] || 0; });
}
function nrClear(G0) {
  if (!G0) return G0;
  if (G0.survival) { G0.survival = false; G0.exSeason = false; G0.exSurv = false; delete G0.sv; } // survival season removed: back to the points championship
  if (G0.mix) { delete G0.mix; delete G0.lineYear; }                                             // mix eras removed: next season uses its own line-up
  if (G0.kos || (G0.cr && G0.cr.kos)) { delete G0.kos; delete G0.kosR0; if (G0.cr) delete G0.cr.kos; if (G0.timeline) G0.rules = rulesFor(dkRulesYear(G0)); if (G0 === G && WK && WK.kos) { if (WK.kos.cur) { WK.stage = 'results'; RACE = null; } delete WK.kos; } }   // King of Survival removed: the season goes on as a normal championship
  if (G0.hotel || (G0.cr && G0.cr.hotel)) {   // The Time Hotel removed: the season goes on as a normal championship, with the points its races would have given
    const on = G0.cr && G0.cr.hotel === G0.year; delete G0.hotel; if (G0.cr) delete G0.cr.hotel; if (G0 === G && WK && WK.th) { if (WK.th.settled) { WK.stage = 'results'; RACE = null; delete WK.th; } else { WK = null; RACE = null; VIEW = 'hq'; } }   // a weekend whose race is still to come starts again
    if (on) nrPoints(G0);
  }
  if (G0.road || (G0.cr && G0.cr.hr)) {       // Highway Rollers removed, in the same way
    const on = G0.cr && G0.cr.hr === G0.year; delete G0.road; if (G0.cr) delete G0.cr.hr; if (on) nrPoints(G0);
  }
  if (G0 === G && WK && WK.hr) { if (WK.hr.cur) { WK.stage = 'results'; RACE = null; } delete WK.hr; }   // its weekends were normal ones, so they simply go on
  if (G0.chal || G0.ccR0 || (G0.cr && (G0.cr.ch || G0.cr.ccR))) {   // Constructor's Challenge removed, the season and the weekend: the constructors count their normal points
    if (G0.ccR0 && G0.rules) ['quali', 'qfmt'].forEach(f => { if (G0.ccR0[f] === undefined) delete G0.rules[f]; else G0.rules[f] = G0.ccR0[f]; }); delete G0.ccR0; delete G0.chal; if (G0.cr) { delete G0.cr.ch; delete G0.cr.ccR; }
  }
  if (G0 === G && WK && WK.ch) { if (WK.sx && WK.sx.k === 'ch') { WK.stage = 'results'; RACE = null; WK.sx = null; } delete WK.ch; WK.sfo = 0; }
  if (G0 === G && WK && WK.cc) { if (WK.stage === 'results') delete WK.cc; else { WK = null; RACE = null; VIEW = 'hq'; } }   // a weekend of ties that is not over starts again as a normal one
  if (!G0.regs) return G0;
  const ex = G0.regs.format === 'exempt';
  delete G0.regs;
  G0.rules = G0.timeline ? rulesFor(dkRulesYear(G0)) : (G0.rules && G0.rules.year === G0.year ? Object.assign({}, G0.rules, { polePts: 0 }) : G0.rules);
  if (G0.rules) ['endu', 'elimRace', 'heats', 'hybrid', 'intruder', 'poleElim', 'groups', 'academy', 'forkRace', 'yieldRace', 'endlessGP', 'polePts'].forEach(k => delete G0.rules[k]);
  if (ex) { G0.exSeason = false; G0.exSurv = false; } // an exemption-weekend season carries on as a plain survival season
  return G0;
}
const _nr_render = render; render = function () { if (G && (G.regs || G.survival || G.mix || G.kos || G.hotel || G.road || G.cr && (G.cr.hr || G.cr.ch || G.cr.ccR) || G.chal || G.ccR0 || WK && (WK.hr || WK.ch || WK.cc))) nrClear(G); return _nr_render.apply(this, arguments); };
