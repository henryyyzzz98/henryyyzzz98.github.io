// ===================== CUSTOM REGULATIONS · SECTION C: COMMERCIAL RULES =====================
const CRC_PRIZE = {
  bal: [250, 200, 165, 135, 115, 100, 85, 75, 65, 55, 45, 40, 30, 30],
  top: [400, 260, 180, 135, 130, 95, 80, 70, 60, 50, 45, 35, 10, 10],
  trophy: [300, 200, 150, 100, 100, 100, 75, 75, 75, 58, 58, 58, 30, 30],
  even: [130, 128, 126, 124, 122, 121, 120, 119, 118, 116, 114, 112, 110, 100],
};
const CRC_TEST = { none: Infinity, gen: 1000, strict: 250, show: 100 };
const CRC_COMP = { x6: 6, x8: 8, x10: 10, none: Infinity };
const CRC_TYRES = { none: null, light: { S: 9, M: 4, H: 2, I: 4, W: 3 }, strict: { S: 7, M: 3, H: 2, I: 4, W: 3 } };
const crcList = a => a.map((v, i) => `P${i + 1} $${v}M`).join(', ');
CR_DEF.push(
  { sec: 'C', k: 'prize', name: 'Prize distribution', opts: [
    ['bal', 'Balanced Payout', `Current balanced payout curve used as the baseline. Constructor prize money: ${crcList(CRC_PRIZE.bal)}.`],
    ['top', 'Top-Heavy Purse', `Championship leaders claim the lion's share of the prize pot. Constructor prize money: ${crcList(CRC_PRIZE.top)}.`],
    ['trophy', 'Trophy Style', `Smaller gap between first and last, supporting the whole field. Constructor prize money: ${crcList(CRC_PRIZE.trophy)}.`],
    ['even', 'Even Spread', `Smaller gap between first and last, supporting the whole field. Constructor prize money: ${crcList(CRC_PRIZE.even)}.`]] },
  { sec: 'C', k: 'test', name: 'Private testing limits', opts: [['none', 'No Testing Limits', 'Teams may run unlimited private test laps, constrained only by budget.'], ['gen', 'Generous Testing Limits', 'Teams may run up to 1,000 private test laps per season.'], ['strict', 'Strict Testing Limits', 'Teams may run up to 250 private test laps per season.'], ['show', 'Only Showruns', 'Teams may run up to 100 private test laps per season.']] },
  { sec: 'C', k: 'comp', name: 'Component limits', opts: [['x6', 'Extreme Cap', 'Hard cap of 6 engines and 6 gearboxes per season.'], ['x8', 'Moderate Cap', 'Cap of 8 engines and 8 gearboxes per season.'], ['x10', 'Generous Cap', 'Cap of 10 engines and 10 gearboxes per season.'], ['none', 'No Cap', 'No seasonal allocation cap; teams may negotiate any supply.']] },
  { sec: 'C', k: 'wtyre', name: 'Weekend tyres', opts: [['none', 'No Tyre Allocation Rules', 'Teams may fit a fresh set whenever required. Dry sets per driver: unlimited · intermediate sets: 0 · wet sets: 0.'], ['light', 'Light Tyre Allocation', 'Each driver receives 15 chosen dry sets for the complete weekend. Dry sets per driver: 15 · intermediate sets: 4 · wet sets: 3.'], ['strict', 'Strict Tyre Allocation', 'Each driver receives only 12 chosen dry sets for the complete weekend. Dry sets per driver: 12 · intermediate sets: 4 · wet sets: 3.']] },
);

// ---------- prize money ----------
function crcPrize(G0, i) { const L = CRC_PRIZE[crOf(G0).prize]; return L ? L[Math.min(i, L.length - 1)] : null; }
function crcPrizeWrap(fn, oldP) {
  return function (G0) {
    if (!crOf(G0).prize || G0._crcIn) return fn.apply(this, arguments);
    if (typeof recomputePoints === 'function' && G0.rules && G0.rules.bestN) recomputePoints(G0);
    const ts = standingsTeams(G0), np = {};
    ts.forEach((t, i) => { np[t.id] = crcPrize(G0, i); t.money += np[t.id] - oldP(i); }); // the season code then adds its own amount on top
    let s; G0._crcIn = true; try { s = fn.apply(this, arguments); } finally { delete G0._crcIn; }
    if (s && s.prizes) { Object.keys(s.prizes).forEach(k => { if (np[k] != null) s.prizes[k] = np[k]; }); if (s.myPrize != null && G0.player) s.myPrize = np[G0.player] ?? s.myPrize; }
    news(G0, `💰 Prize money (${CR_DEF.find(d => d.k === 'prize').opts.find(o => o[0] === crOf(G0).prize)[1]}): ${ts.slice(0, 3).map((t, i) => `${t.name} $${np[t.id]}M`).join(', ')}…`);
    return s;
  };
}
endSeason = crcPrizeWrap(endSeason, i => 140 - i * 9);
endSeasonTimeline = crcPrizeWrap(endSeasonTimeline, i => Math.max(20, 140 - i * 9));

// ---------- private testing ----------
function crcTest(G0) { if (!G0.crTest || G0.crTest.y !== G0.year) G0.crTest = { y: G0.year, laps: {} }; return G0.crTest; }
function crcTestLeft(G0, tid) { const lim = CRC_TEST[crOf(G0).test]; return lim === Infinity ? Infinity : Math.max(0, lim - (crcTest(G0).laps[tid] || 0)); }
const CRC_LAPCOST = 0.04; // $M per test lap
// gains shrink as a team piles on laps in a season
function crcRunTest(G0, t, laps) {
  const T = crcTest(G0), done = T.laps[t.id] || 0; T.laps[t.id] = done + laps;
  const eff = laps / 100 * 0.55 / (1 + done / 400);
  const g = { aero: rnd(0.2, 1) * eff, chassis: rnd(0.2, 1) * eff, rel: rnd(0.4, 1.4) * eff };
  Object.keys(g).forEach(k => { t[k] = Math.min(99, t[k] + g[k] * (typeof devMult === 'function' ? devMult(t[k]) : 1)); });
  if (G0.timeline && t.id === G0.player && G0.bonus) Object.keys(g).forEach(k => { G0.bonus[k] = (G0.bonus[k] || 0) + g[k]; });
  t.money -= laps * CRC_LAPCOST; t.spent = (t.spent || 0) + laps * CRC_LAPCOST;
  return g;
}
A.crtest = function (el) {
  const me = G.teams[G.player], laps = Math.min(+el.dataset.v, crcTestLeft(G, me.id)), cost = laps * CRC_LAPCOST;
  if (laps <= 0 || me.money < cost || me.spent + cost > (typeof capHard === 'function' ? capHard(G) : capFor(G))) return toast('Not possible right now');
  const g = crcRunTest(G, me, laps);
  news(G, `🧪 Private test: ${laps} laps for $${cost.toFixed(1)}M — aero +${g.aero.toFixed(2)}, chassis +${g.chassis.toFixed(2)}, reliability +${g.rel.toFixed(2)}`);
  toast(`${laps} test laps done`); autosave(); render();
};
// computer-run teams test between races as budget (and the limit) allows
function crcAiTest(G0) {
  if (!crOf(G0).test) return;
  const left = Math.max(1, G0.cal.length - G0.round);
  Object.values(G0.teams).forEach(t => {
    if (t.id === G0.player || t.xt) return;
    const lim = crcTestLeft(G0, t.id), want = Math.round(rnd(0.6, 1.4) * Math.max(0, t.money - 40) * 0.5 * (t.dev || 1));
    const laps = Math.max(0, Math.min(lim === Infinity ? want : Math.ceil(lim / left * rnd(0.7, 1.3)), want, 150));
    if (laps >= 10) crcRunTest(G0, t, laps);
  });
}

// ---------- component limits: engines and gearboxes ----------
const CRC_LIFE = { eng: 4, gb: 5 }; // races a unit lasts on average
function crcCompOn(G0) { return !!crOf(G0).comp; }
function crcComp(G0, did) {
  if (!G0.crComp || G0.crComp.y !== G0.year) G0.crComp = { y: G0.year, d: {} };
  if (!G0.crComp.d[did]) G0.crComp.d[did] = { eng: { units: 1, wear: 0 }, gb: { units: 1, wear: 0 } };
  return G0.crComp.d[did];
}
// the game's own power-unit allocation steps aside while this regulation is set
puRules = (function (prev) { return function (G0) { return crcCompOn(G0 || G) ? null : prev.apply(this, arguments); }; })(puRules);
function crcPreRace() {
  if (!G || !WK || !WK.grid || WK.crcDone || !crcCompOn(G)) return; WK.crcDone = true;
  const cap = CRC_COMP[crOf(G).comp], pens = [];
  WK.grid.slice().forEach(e => {
    const st = crcComp(G, e.d.id);
    [['eng', 'engine', 10], ['gb', 'gearbox', 5]].forEach(([k, name, n]) => {
      const u = st[k]; if (u.wear < 0.92 + rnd(-0.05, 0.05)) return;
      u.units++; u.wear = 0;
      if (u.units > cap) { applyGridPenalty(e, n, `${name} ${u.units} of ${cap}`); pens.push(e.d.code); }
    });
  });
}
const _crc_startrace = A.startrace; A.startrace = function () { if (WK && WK.stage !== 'sgrid') crcPreRace(); return _crc_startrace.apply(this, arguments); };
const _crc_deskGrid = deskGrid;
deskGrid = function (sprint) { if (!sprint) crcPreRace(); return _crc_deskGrid.apply(this, arguments); };
// worn units fail more often
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  const m = prev ? prev.apply(this, arguments) || 1 : 1; if (!crcCompOn(race.G)) return m;
  const st = crcComp(race.G, c.d.id);
  return m * (1 + Math.max(0, st.eng.wear - 0.85) * 6) * (1 + Math.max(0, st.gb.wear - 0.9) * 5);
}; }

// ---------- weekend tyres ----------
tyreAllocation = (function (prev) { return function (G0, sprint) { const v = crOf(G0).wtyre; if (!v) return prev.apply(this, arguments); return CRC_TYRES[v] ? Object.assign({}, CRC_TYRES[v]) : null; }; })(tyreAllocation);

// ---------- after each race: component wear, AI testing ----------
const _crc_applyRaceResult = applyRaceResult;
applyRaceResult = function (G0, race) {
  const out = _crc_applyRaceResult.apply(this, arguments);
  try {
    if (crcCompOn(G0) && !race.sprint) race.cars.forEach(c => { const st = crcComp(G0, c.d.id), f = (race.laps / 58) * (c.puStress || 1);
      st.eng.wear = clamp(st.eng.wear + f / CRC_LIFE.eng * rnd(0.85, 1.15), 0, 1.3); st.gb.wear = clamp(st.gb.wear + f / CRC_LIFE.gb * rnd(0.85, 1.15), 0, 1.3); });
    if (!race.sprint) crcAiTest(G0);
  } catch (e) { console.error('crc', e); }
  return out;
};

// ---------- HQ: tables and the manager's cards ----------
function crcTable() {
  if (!G) return ''; const r = crOf(G); if (!r.test && !r.comp) return '';
  const cap = CRC_COMP[r.comp], lim = CRC_TEST[r.test];
  const rows = Object.values(G.teams).filter(t => !t.xt);
  const dr = t => Object.values(G.drivers).filter(d => d.team === t.id);
  return `<div class="cr-ers"><div class="small" style="margin:10px 0 4px"><b>💼 Commercial picture</b></div><table class="small"><tr><th>Team</th>${r.test ? `<th>Test laps${lim !== Infinity ? ' / ' + lim : ''}</th>` : ''}${r.comp ? `<th>Engines used${cap !== Infinity ? ' (cap ' + cap + ')' : ''}</th><th>Gearboxes used</th>` : ''}</tr>
    ${rows.map(t => `<tr class="${t.id === G.player ? 'me' : ''}"><td>${tbar(t.id)}${esc(t.name)}</td>${r.test ? `<td>${crcTest(G).laps[t.id] || 0}</td>` : ''}${r.comp ? `<td>${dr(t).map(d => `${esc(d.code)} ${crcComp(G, d.id).eng.units}`).join(' · ')}</td><td>${dr(t).map(d => `${esc(d.code)} ${crcComp(G, d.id).gb.units}`).join(' · ')}</td>` : ''}</tr>`).join('')}</table></div>`;
}
const _crc_hqMenu = hqMenu;
hqMenu = function () { const h = _crc_hqMenu.apply(this, arguments), t = crcTable(); return t ? h.replace(/<\/div>\s*$/, t + '</div>') : h; };
function crcCarCard() {
  if (!G || G.spectator || !G.teams[G.player]) return ''; const r = crOf(G); if (!r.test && !r.comp) return '';
  const me = G.teams[G.player], left = r.test ? crcTestLeft(G, me.id) : 0, capLeft = capFor(G) - me.spent, cap = CRC_COMP[r.comp];
  const test = r.test ? `<div class="card" style="background:var(--panel2);padding:10px"><div class="row"><b class="sp">🧪 Private testing</b><span class="small">${crcTest(G).laps[me.id] || 0} laps run${left === Infinity ? '' : ` · ${left} left`}</span></div>
      <div class="row" style="margin-top:6px">${[25, 50, 100].map(n => { const l = Math.min(n, left), c = l * CRC_LAPCOST; return `<button class="sm" data-a="crtest" data-v="${n}" ${l <= 0 || me.money < c || capLeft < c ? 'disabled' : ''}>${n} laps · ${fmtM(n * CRC_LAPCOST)}</button>`; }).join('')}</div>
      <div class="small mut" style="margin-top:6px">Small gains to aero, chassis and reliability. The more laps you've already run this season, the less each new lap teaches you.</div></div>` : '';
  const comp = r.comp ? `<div class="card" style="background:var(--panel2);padding:10px"><b>⚙️ Components</b> <span class="small mut">${cap === Infinity ? 'no cap' : `cap ${cap} engines · ${cap} gearboxes per driver`} · beyond the cap: engine 10 places, gearbox 5 places</span>
      ${Object.values(G.drivers).filter(d => d.team === me.id).map(d => { const st = crcComp(G, d.id); return `<div class="row" style="margin:5px 0"><span class="sp">${esc(d.name)}</span><span class="small">Engine ${st.eng.units} · wear <b class="${st.eng.wear > 0.8 ? 'bad' : ''}">${Math.round(st.eng.wear * 100)}%</b> &nbsp; Gearbox ${st.gb.units} · wear <b class="${st.gb.wear > 0.8 ? 'bad' : ''}">${Math.round(st.gb.wear * 100)}%</b></span></div>`; }).join('')}
      <div class="small mut">Worn-out units are swapped automatically before the race.</div></div>` : '';
  return `<div class="card" style="grid-column:1/-1"><h3>💼 Commercial regulations</h3><div class="grid g2">${test}${comp}</div></div>`;
}
if (typeof hqCar === 'function') { const _crc_hqCar = hqCar; hqCar = function () { const h = _crc_hqCar.apply(this, arguments), c = crcCarCard(); return c ? h.replace(/<\/div>\s*$/, c + '</div>') : h; }; }
