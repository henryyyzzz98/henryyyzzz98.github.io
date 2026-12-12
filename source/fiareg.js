// ===================== FIA 2026 FORMULA 1 REGULATIONS =====================
// The full published rulebook (Sections A–F) ships with the game and can be read in-game (📖 Regulations).
// From the 2026 season on the simulation follows it wherever the game models the thing it regulates.
// Each rule below names its article; FIA_APPLIED lists them for the rulebook's "In Chequered Decades" badges.
(function () {
  if (typeof CR_DEF === 'undefined' || CR_DEF.some(d => d.k === 'fia')) return;
  CR_DEF.unshift({ sec: 'A', k: 'fia', name: 'FIA Regulations (2026 rulebook)', opts: [
    ['on', 'Follow the FIA rulebook', 'From 2026 the sim follows the published FIA F1 Regulations wherever it models them: shortened-race points, Q3 length, Sprint distance, 107% and grid-penalty order, power unit element limits, Overtake (no DRS), serving time penalties at a stop, tyre allocation, minimum mass, cost cap and wind tunnel limits. Where they overlap, these take precedence over the custom options below. Read them in 📖 Regulations.'],
    ['all', 'FIA rulebook in every season', 'The 2026 FIA rules in any season, wherever that season has what they regulate: 2026 points (no fastest-lap point) and grid procedure everywhere; power unit element limits and Overtake instead of DRS from the hybrid era (2014); cost cap and wind tunnel limits from 2021; the 13-minute Q3 with knockout qualifying.'],
    ['off', 'Game simplifications', 'The older, simpler Chequered Decades handling of these rules.']] });
  if (typeof CR_START !== 'undefined') CR_START.fia = 'on';
})();
const fiaMode = G0 => (G0 && G0.cr && G0.cr.fia) || 'on';
const fiaOn = (G0 = G) => !!G0 && !G0.mix && (fiaMode(G0) === 'all' || (fiaMode(G0) === 'on' && G0.year >= 2026));
const fiaPast = G0 => fiaOn(G0) && G0.year < 2026; // 'all seasons' mode in an older season
const FIA_APPLIED = {
  'A2.2.1': 'Race points scale with the distance the leader completed (four columns); no points under two laps.',
  'A2.2.2': 'Sprint points only when the leader completed at least half the Sprint.',
  'B2.3.2': 'Sprint distance: the fewest complete laps over 100 km.',
  'B2.4.2': 'Qualifying: Q1 18 min, Q2 15 min, Q3 13 min, six cars out in Q1 and Q2.',
  'B2.4.3': 'Q1 eliminees slower than 107% of the fastest Q1 lap (or without a time) are unclassified and start behind the classified cars.',
  'B2.5.2': 'Race distance: the fewest complete laps over 305 km (260 km at Monaco) — with the two-hour regulation on.',
  'B2.5.3': 'Two hours of racing, three hours in total including suspensions.',
  'B2.5.4': 'Grid: penalties up to 15 places go to qualifying position + penalty, ties resolved slowest-keeps; over 15 places start behind every other classified car.',
  'B1.9.5': 'Stewards hand out 5- and 10-second penalties.',
  'B1.9.6': '5/10-second penalties are served stationary at the next pit stop, or added to the race time if the car does not stop again.',
  'B5.12': 'Virtual Safety Car.', 'B5.13': 'Safety Car.', 'B5.14': 'Red flag suspensions (minimum 10 minutes in Chequered Decades).',
  'B6.2.4': 'Tyre allocation: 8 soft, 3 medium, 2 hard (Sprint weekends 6/4/2).',
  'B7.2.2': 'Overtake is disabled at the start, under the Safety Car and in low grip (wet), and comes back the lap after.',
  'B7.2.3': 'Overtake activates for a lap only when the car crossed the detection line less than 1.0 s behind another car.',
  'B8.2.2': 'Power unit elements per driver: 3 ICE, TC and exhaust sets; 2 energy stores, control electronics and MGU-Ks.',
  'B8.2.3': 'One extra of each element in the 2026 Championship.',
  'B8.2.8': 'Each extra element: 10 grid places the first time for that element type, 5 after that.',
  'D4.1.2': 'Cost cap USD 215M, plus USD 1.8M for every Competition over 24.',
  'F4.6.1': 'Wind tunnel / CFD allowance by Constructors\' position (70% for P1 up to 115% for P10); previous year\'s position until mid-season, then the current one.',
  'C5.2.8': 'ERS-K power: modelled by the battery and Harvest / Balanced / Overtake modes.'
};
const fiaNews = s => { try { news(G, s); } catch (e) { } };

// ---------- A2.2.1 / A2.2.2 points for shortened races ----------
const FIA_PTS = [[6, 4, 3, 2, 1], [13, 10, 8, 6, 5, 4, 3, 2, 1], [19, 14, 12, 10, 8, 6, 4, 3, 2, 1], [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]];
const fiaStdPts = P => !P || String(P) === '25,18,15,12,10,8,6,4,2,1';
function fiaLeaderLaps(race) { const r = race.result && race.result.find(x => x.pos === 1); return r ? r.laps : 0; }
function fiaSched(race) { return race.laps0 || race.laps; }
function fiaRepoint(G0, rows, table, noFl) {
  // other modules re-apply the points table during the result chain, so correct the awarded points afterwards
  rows.forEach(r => { const d = G0.drivers[r.id], t = G0.teams[r.team]; const nw = (!r.out && r.pos <= table.length) ? table[r.pos - 1] : 0, dl = nw - (r.pts || 0);
    if (!dl) return; r.pts = nw; if (d) { d.pts += dl; if (d.res && d.res.length && !rows.sprintRows) d.res[d.res.length - 1] += dl; } if (t) t.pts += dl; });
  if (G0.rules && G0.rules.bestN && typeof recomputePoints === 'function') recomputePoints(G0);
}
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    if (!fiaOn(G0) || !G0.rules || race.sprint || (!fiaStdPts(G0.rules.points) && !fiaPast(G0))) return out;
    const L = (race.h2gp || race.wcDone) ? fiaSched(race) : fiaLeaderLaps(race), f = L / Math.max(1, fiaSched(race)), col = L < 2 ? -1 : f < 0.25 ? 0 : f < 0.5 ? 1 : f < 0.75 ? 2 : 3;
    const S = G0.results[G0.results.length - 1]; if (!S || !S.rows) return out;
    if (col === 3) { if (fiaPast(G0)) fiaRepoint(G0, S.rows, FIA_PTS[3]); return out; }
    fiaRepoint(G0, S.rows, col < 0 ? [] : FIA_PTS[col]);
    S.fiaCol = col; fiaNews(col < 0 ? `📕 Fewer than two laps were completed — no points awarded (Art. A2.2.1).` : `📕 Shortened race: ${Math.round(f * 100)}% of the distance completed — points awarded on the ${['two-lap', '25%', '50%'][col]} scale (Art. A2.2.1).`);
  } catch (e) { console.error('fia points', e); }
  return out;
}; })(applyRaceResult);
applySprintResult = (function (prev) { return function (G0, race) {
  const rows = prev.apply(this, arguments);
  try {
    if (!fiaOn(G0) || !Array.isArray(rows)) return rows;
    const L = fiaLeaderLaps(race), f = L / Math.max(1, race.laps0 || race.laps);
    rows.sprintRows = true;
    if (L >= 2 && f >= 0.5) { if (fiaPast(G0)) fiaRepoint(G0, rows, [8, 7, 6, 5, 4, 3, 2, 1]); delete rows.sprintRows; return rows; }
    fiaRepoint(G0, rows, []); delete rows.sprintRows;
    fiaNews(`📕 The Sprint was not completed past half distance — no points awarded (Art. A2.2.2).`);
  } catch (e) { console.error('fia sprint points', e); }
  return rows;
}; })(applySprintResult);

// ---------- B2.3.2 Sprint distance ----------
sprintLaps = (function (prev) { return function (track) { return fiaOn() ? Math.max(1, Math.min(track.laps, Math.floor(100 / track.km) + 1)) : prev.apply(this, arguments); }; })(sprintLaps);

// ---------- B2.4.2 Q3 lasts 13 minutes ----------
qualiInfo = (function (prev) { return function (key) {
  const I = prev.apply(this, arguments);
  if (fiaOn() && key === 'Q' && !I.single && I.stage === 3 && I.dur === 720) I.dur = 780;
  return I;
}; })(qualiInfo);

// ---------- B2.4.3 + B2.5.4 forming the race grid ----------
function fiaQ1Uncl(WK0) {
  const Q = WK0.Q; if (!Q || !Q.rounds || Q.rounds.length < 2 || typeof r107On === 'function' && r107On()) return new Set();
  if ((WK0.weather && WK0.weather.quali) > 0.3) return new Set(); // track declared wet: no 107%
  const q1 = Q.rounds[0].res, best = Math.min(...q1.map(r => r.t).filter(t => t != null));
  const through = new Set(Q.rounds[1].res.map(r => r.e.d.id));
  return new Set(q1.filter(r => !through.has(r.e.d.id) && (r.t == null || r.t > best * 1.07)).map(r => r.e.d.id));
}
function fiaFormGrid(WK0) {
  const base = WK0.gridQ, pen = WK0.gpen || {}, uncl = WK0.uncl || new Set();
  const cls = base.filter(e => !uncl.has(e.d.id)), big = cls.filter(e => (pen[e.d.id] || 0) > 15), mid = cls.filter(e => (pen[e.d.id] || 0) > 0 && (pen[e.d.id] || 0) <= 15);
  const slot = [];
  mid.slice().sort((a, b) => cls.indexOf(b) - cls.indexOf(a)).forEach(e => { let p = cls.indexOf(e) + pen[e.d.id]; while (slot[p]) p--; while (p < 0 || slot[p]) p++; slot[p] = e; });
  let k = 0; cls.filter(e => !(pen[e.d.id] > 0)).forEach(e => { while (slot[k]) k++; slot[k] = e; });
  const front = slot.filter(Boolean);
  const tail = big.slice().sort((a, b) => (pen[a.d.id] - pen[b.d.id]) || cls.indexOf(a) - cls.indexOf(b));
  return front.concat(tail, base.filter(e => uncl.has(e.d.id)));
}
function fiaGridInit(WK0) {
  if (WK0.gridQ || !WK0.grid) return;
  WK0.gridQ = WK0.grid.slice(); WK0.gpen = WK0.gpen || {};
  WK0.uncl = fiaQ1Uncl(WK0);
  if (WK0.uncl.size) { WK0.grid = fiaFormGrid(WK0); fiaNews(`📕 ${WK0.grid.filter(e => WK0.uncl.has(e.d.id)).map(e => e.d.name).join(', ')} outside 107% of the fastest Q1 time — unclassified, starting from the back (Art. B2.4.3).`); }
}
// ---------- B8.2 power unit elements ----------
const fiaPuLim = G0 => ({ ice: 3 + (G0.year === 2026 ? 1 : 0), es: 2 + (G0.year === 2026 ? 1 : 0) });
puRules = (function (prev) { return function (G0) {
  const r = prev.apply(this, arguments); if (!r || !fiaOn(G0)) return r;
  const L = fiaPuLim(G0); return { limit: L.ice, life: G0.cal.length / L.ice, es: L.es };
}; })(puRules);
const fiaEsUsed = (G0, n) => Math.ceil(n * fiaPuLim(G0).es / fiaPuLim(G0).ice - 1e-9);
applyGridPenalty = (function (prev) { return function (e, n, why) {
  if (!fiaOn() || !WK || !WK.grid) return prev.apply(this, arguments);
  fiaGridInit(WK);
  let txt = why;
  if (why === 'new power unit') {
    const st = puState(G, e.d.id), L = fiaPuLim(G), k = st.units - L.ice, parts = [];
    n = 0;
    if (k >= 1) { const p = k === 1 ? 10 : 5; n += 3 * p; parts.push(`ICE ${st.units}, TC ${st.units}, EXH ${st.units} (${p} places each)`); }
    const es = fiaEsUsed(G, st.units); if (es > fiaEsUsed(G, st.units - 1) && es > L.es) { const p = es - L.es === 1 ? 10 : 5; n += 3 * p; parts.push(`ES ${es}, CE ${es}, MGU-K ${es} (${p} places each)`); }
    if (!n) return;
    txt = `new power unit elements: ${parts.join('; ')} — Art. B8.2.8`;
  }
  WK.gpen[e.d.id] = (WK.gpen[e.d.id] || 0) + n;
  WK.grid = fiaFormGrid(WK);
  (WK.penalties = WK.penalties || []).push({ code: e.d.code, n, why: txt });
  fiaNews(`⚠️ ${e.d.name}: ${n}-place grid penalty (${txt})${WK.gpen[e.d.id] > 15 ? ' — more than 15 places, starts behind all other classified cars (Art. B2.5.4)' : ''}.`);
}; })(applyGridPenalty);
A.startrace = (function (prev) { return function () { if (fiaOn() && WK && WK.stage === 'grid') fiaGridInit(WK); return prev.apply(this, arguments); }; })(A.startrace);

// ---------- B7.2 Overtake: only within 1.0 s at the detection line, not at the start, under the SC or in low grip ----------
function fiaOvt(race) { return fiaOn(race.G) && ersOn(race.G); }
hxChain('onLap', (race, c, n) => {
  if (!fiaOvt(race) || c.out || c.finished) return;
  const ord = race.order(), pos = ord.indexOf(c), ahead = ord[pos - 1];
  const gap = ahead && !ahead.out ? (ahead.dist - c.dist) / (race.L / c.curLT) : 99;
  const lead = ord[0], scNow = race.sc > 0 || race.vsc > 0 || race.flag === 'red';
  if (scNow) race._fiaScLap = (lead ? lead.laps : 0) + 1; // re-enabled once everyone has crossed the line after the SC came in
  const blocked = scNow || (lead && lead.laps < 1) || (race._fiaScLap && n <= race._fiaScLap) || race.wet > 0.35;
  const was = c.ovtArm; c.ovtArm = !blocked && gap < 1.0;
  if (!c.ovtArm && c.ers === 'overtake') { c.ers = 'balanced'; if (c.player && was) try { radio(race, c, blocked ? 'Overtake is disabled for now.' : 'More than a second behind at the detection line — no Overtake this lap.'); } catch (e) { } }
  if (c.ovtArm && (!c.player || c.auto) && c.battery > 40) c.ers = 'overtake';
});
XPH.lapDelta = (function (prev) { return function (race, c) { if (fiaOvt(race) && c.ers === 'overtake' && !c.ovtArm) return 0; return prev.apply(this, arguments); }; })(XPH.lapDelta);
XPH.passMul = (function (prev) { return function (race, c, ahead) {
  if (!fiaOvt(race)) return prev.apply(this, arguments);
  const e1 = c.ers, e2 = ahead.ers; if (e1 === 'overtake' && !c.ovtArm) c.ers = 'balanced'; if (e2 === 'overtake' && !ahead.ovtArm) ahead.ers = 'balanced';
  try { return prev.apply(this, arguments); } finally { c.ers = e1; ahead.ers = e2; }
}; })(XPH.passMul);

// ---------- B1.9.6 5/10-second penalties are served at the next pit stop ----------
hxChain('onPit', (race, c) => {
  if (!fiaOn(race.G) || !(c.penalty > 0) || race.chequered) return;
  const s = c.penalty; c.pitT += s; c.penServed = (c.penServed || 0) + s; c.penalty = 0;
  race.msg(`⏱ ${c.d.code} serves a ${s}-second penalty at the pit stop (Art. B1.9.6)`, c.player || c.fav);
});

// ---------- D4.1.2 cost cap ----------
capFor = (function (prev) { return function (G0) { const c = prev.apply(this, arguments); if (c === Infinity || !fiaOn(G0)) return c; return c + Math.max(0, ((G0 && G0.cal) || []).length - 24) * 1.8; }; })(capFor);

// ---------- F4.6.1 aerodynamic testing restrictions ----------
atrFactor = (function (prev) { return function (G0) {
  if (!fiaOn(G0) || (G0.rules && !G0.rules.capOn)) return prev.apply(this, arguments);
  const half = G0.round < Math.ceil(G0.cal.length / 2), pos = half ? (G0.xp.lastPos || 6) : teamRank(G0, G0.player);
  return [70, 75, 80, 85, 90, 95, 100, 105, 110, 115][Math.min(10, Math.max(1, pos)) - 1] / 100;
}; })(atrFactor);

// ---------- the FIA rulebook takes precedence over overlapping custom regulations ----------
// B6.2.4 tyre allocation (instead of the custom "Weekend tyres" option)
tyreAllocation = (function (prev) { return function (G0, sprint) { if (fiaOn(G0)) return sprint ? { S: 6, M: 4, H: 2 } : { S: 8, M: 3, H: 2 }; return prev.apply(this, arguments); }; })(tyreAllocation);
// B8.2 power unit elements (instead of the custom "Component limits" option)
if (typeof crcCompOn === 'function') crcCompOn = (function (prev) { return function (G0) { return !fiaOn(G0 || G) && prev.apply(this, arguments); }; })(crcCompOn);
// B7.1: no DRS from 2026 — Driver Adjustable Bodywork (straight mode) is open to everyone, and Overtake replaces the DRS boost
drsOn = (function (prev) { return function (G0) { if (fiaOn(G0 || G)) return false; return prev.apply(this, arguments); }; })(drsOn);
// C4.1: every car runs at the minimum mass, so chassis weight development can't take a car below it
if (typeof crbWmin === 'function') crbWmin = (function (prev) { return function (G0) { return fiaOn(G0 || G) ? 640 : prev.apply(this, arguments); }; })(crbWmin);
Object.assign(FIA_APPLIED, {
  'B6.2': 'Tyre allocation per driver: 8 soft, 3 medium, 2 hard (Sprint weekends 6/4/2) — overrides the custom Weekend tyres option.',
  'B7.1.1': 'Driver Adjustable Bodywork (straight / corner mode) for everyone; no DRS — overrides the custom DRS option from 2026.',
  'C4.1': 'Minimum mass 724 kg (726 kg in qualifying): every car runs at it, so chassis weight development cannot go below it.'
});
