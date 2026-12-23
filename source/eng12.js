// ===================== RACE ENGINE 4.3 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.3".
//  · Plans with the full tyre model: Plan A/B/C now simulate the heat model's thin-tread heating, the emerging cliff and
//    the faster wear of a worn tyre, so AI cars follow their plans all race.
//  · Split strategies between team-mates: a team puts its trailing car on a different plan when that plan is close, and
//    late in the race (where team orders are allowed) the car on the plan that's working is let through.
//  · Wet set-up: a practice choice: quicker in the rain, slower in the dry; the AI picks it when a front is forecast.
//  · Track temperature over the weekend: cool mornings, hot afternoons and cloud from the weather fronts change the
//    track temperature session by session; tyres feel it in practice and qualifying, and the race starts from its own.
//  · Aero efficiency upgrades: low-drag or high-downforce packages in the design office; rivals pick theirs too.
//  · Background race skipping: "Sim to finish" hands the race to a background thread with its full state and seed and
//    takes the finished race back, so the page doesn't pause.
//  · Strategy explanations: a log of each team's calls and why, on the Predictions tab.
//  · Appeals and right of review: after a penalty you can ask the stewards to review it; most requests are refused.
//  · Team pace for every season: built-in team pace multipliers for every season from 1950 to 2025, from background
//    replays of each real season.

Object.assign(SIM_DEF, { e12Plan: true, e12Split: true, e12Wet: true, e12Temp: true, e12Aero: true, e12Bg: true, e12Log: true, e12Rev: true, e12TP: true, e12Commit: false });
SIM_UI.push(['Race engine 4.3', [
  ['e12Plan', 'Plans with the full tyre model (AI follows plans all race)', 'bool'], ['e12Split', 'Split strategies between team-mates', 'bool'], ['e12Wet', 'Wet set-up', 'bool'],
  ['e12Temp', 'Track temperature over the weekend', 'bool'], ['e12Aero', 'Aero efficiency upgrades', 'bool'], ['e12Bg', 'Background race skipping', 'bool'],
  ['e12Log', 'Strategy explanations', 'bool'], ['e12Rev', 'Appeals and right of review', 'bool'], ['e12TP', 'Built-in team pace for every season', 'bool'], ['e12Commit', 'AI cars commit to a whole-race plan (experimental: wider winning margins)', 'bool']]]);
const e12on = k => { try { return !!simC(k); } catch (e) { return false; } };
const e12Log = (race, c, s) => { if (!race || !e12on('e12Log')) return; const L = race.e12log || (race.e12log = []); L.unshift({ lap: race.leaderLap, t: c.t.name, code: c.d.code, s }); if (L.length > 60) L.pop(); };

// ---------------- plans with the full tyre model ----------------
function e12Pen(w, heat) { // lap time lost to wear, as the full tyre model sees it
  let p = 2.8 * w * w;
  if (heat) { p += w > 0.7 ? Math.pow((w - 0.7) / 0.3, 2) * 1.2 : 0; const thin = Math.max(0, w - 0.55); p += Math.min(1.5, Math.max(0, thin * 60 - 10) * 0.02); } // thin tread: hotter, out of the window
  else p += Math.max(0, w - 0.8) * 30;
  return p;
}
const e12RateK = (w, heat) => heat ? 1 + Math.max(0, w - 0.55) * 0.8 + Math.max(0, w - 0.75) * 0.6 : 1; // a worn tyre slides and blisters more
e11PlanSim = function (race, c, stops, tyres, rng, n, atAbs) {
  const left = race.laps - c.laps; if (left <= 0) return 0;
  const heat = e12on('e12Plan') && typeof e5Heat === 'function' && e5Heat() && e9on('e9Tyre');
  const base = (c.e2 && c.e2.ema) || c.curLT || race.track.base, loss = typeof e10PitLoss === 'function' ? e10PitLoss(race) : 23, pSC = race.rules && race.rules.sc ? 0.012 : 0;
  const rate0 = race.wearRate(c), rel = t => (TYRES[t] ? TYRES[t].wear : 1) / Math.max(0.01, TYRES[c.tyre] ? TYRES[c.tyre].wear : 1), off = t => (TYRES[t] ? TYRES[t].off : 0) - (TYRES[c.tyre] ? TYRES[c.tyre].off : 0);
  const at = atAbs ? atAbs.map(l => l - c.laps) : []; if (!atAbs) for (let s = 1; s <= stops; s++) at.push(Math.round(left * s / (stops + 1)));
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c); let traf = 0;
  for (let k = i + 1; k < ord.length && k < i + 6; k++) { const g = typeof e2Gap === 'function' ? e2Gap(race, c, ord[k]) : 99; if (g < loss) traf += 0.35; }
  let tot = 0;
  for (let k = 0; k < n; k++) {
    let w = c.wear, t = 0, si = 0, rate = rate0 / e12RateK(c.wear, heat), o = 0;
    for (let L = 0; L < left; L++) {
      const sc = rng() < pSC;
      if (si < at.length && (L >= at[si] || (sc && L >= at[si] - 4))) { t += loss * (sc ? 0.55 : 1) + traf * (sc ? 0.3 : 1); const ty = tyres[si] || c.tyre; rate = rate0 * rel(ty) / e12RateK(c.wear, heat); o = off(ty); w = 0; si++; }
      t += base + o + e12Pen(w, heat) - e12Pen(c.wear, heat) * 0 + (rng() - 0.5) * 0.6; w += rate * e12RateK(w, heat);
    }
    tot += t;
  }
  return tot / n;
};

// ---------------- split strategies between team-mates ----------------
const e12Orders = y => !(y >= 2002 && y <= 2010); // team orders banned 2002–2010
hxChain('onLap', (race, c, n) => {
  if (!e12on('e12Split') || c.player || c.out || c.finished || !c.e11 || !c.e11.plans || race.sprint) return;
  const mate = race.cars.find(x => x !== c && x.t.id === c.t.id && !x.out && !x.finished); if (!mate || !mate.e11 || !mate.e11.plans) return;
  const ord = race._ord || race.order(), behind = ord.indexOf(c) > ord.indexOf(mate);
  // the trailing car covers the other strategy when it is close to the best one
  if (behind && !c.e11.aiChoice && n % 5 === 0) {
    const A = c.e11.plans[0], mA = (mate.e11.aiChoice && mate.e11.plans.find(p => p.k === mate.e11.aiChoice)) || mate.e11.plans[0], alt = c.e11.plans.find(p => p.stops !== mA.stops && p.T - A.T < 2.5);
    if (alt && A.stops === mA.stops) { c.e11.aiChoice = alt.k; e12Log(race, c, `splits strategy from ${mate.d.code}: Plan ${alt.k}, ${typeof e11PlanTxt === 'function' ? e11PlanTxt(alt) : alt.stops + ' stops'} (only ${(alt.T - A.T).toFixed(1)}s slower on paper)`); }
  }
  // late on, the plan that's working gets the track position
  const left = race.laps - n;
  if (!behind && left <= 12 && left > 2 && e12Orders(race.G.year) && c.e2 && !c.e2.letgo && mate.curLT < c.curLT - 0.3 && typeof e2Gap === 'function' && e2Gap(race, c, mate) < 1.2 && (mate.e11.aiChoice || 'A') !== (c.e11.aiChoice || 'A')) {
    c.e2.letgo = mate.d.id; e12Log(race, c, `lets ${mate.d.code} through — the other strategy is working better`); if (c.fav || mate.fav) race.msg(`📻 ${c.t.name}: ${c.d.code} is told to let ${mate.d.code} by`, false);
  }
});
hxChain('onPit', (race, c) => { if (c.e11 && c.e11.aiChoice && c.e11.plans) { const p = c.e11.plans.find(x => x.k === c.e11.aiChoice); if (p && !p.at.some(l => l > c.laps)) c.e11.aiChoice = null; } });

// ---------------- strategy explanations ----------------
e10Decide = (function (prev) { return function (race, c) { const D = prev.apply(this, arguments); if (D) c.e12d = { lap: c.laps, diff: D.diff, sc: !!(race.sc || race.vsc) }; return D; }; })(e10Decide);
// no second dry stop within a few laps of the last one on barely used tyres (a Safety Car looked like a free stop every lap)
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  if (comp && e12on('e12Plan') && !c.player && 'SMH'.includes(comp) && 'SMH'.includes(c.tyre) && c.e12pl != null && c.laps - c.e12pl < 6 && c.wear < 0.35 && !(c.damage > 0.3)) return null;
  return comp;
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { c.e12pl = c.laps; });
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!e12on('e12Log')) return comp; const D = c.e12d && c.e12d.lap === c.laps ? c.e12d : null;
    if (comp && 'SMH'.includes(comp)) { const why = D ? (D.sc ? `boxes under the ${this.sc ? 'Safety Car' : 'VSC'}: worth ${Math.max(0, D.diff).toFixed(1)}s in the simulation` : `boxes: the simulation says ${Math.max(0, D.diff).toFixed(1)}s faster than staying out`) : c.e11 && c.e11.plans ? `boxes on plan (${typeof e11PlanTxt === 'function' ? e11PlanTxt((c.e11.aiChoice && c.e11.plans.find(p => p.k === c.e11.aiChoice)) || c.e11.plans[0]) : 'plan'})` : `boxes: tyres at ${Math.round(c.wear * 100)}% wear`; e12Log(this, c, `${why} → ${TYRES[comp].name}s`); }
    else if (comp && 'IW'.includes(comp)) e12Log(this, c, `switches to ${TYRES[comp].name}s for the conditions`);
    else if (D && D.diff < -1.2 && c.wear > 0.5) e12Log(this, c, `stays out: boxing now would cost ${(-D.diff).toFixed(1)}s`);
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
if (typeof dkOrderTable === 'function') dkOrderTable = (function (prev) { return function (kind, S, ord) {
  const html = prev.apply(this, arguments);
  try {
    if (kind !== 'race' || typeof DK === 'undefined' || DK.tab !== 'pred' || !e12on('e12Log') || !RACE || !RACE.e12log || !RACE.e12log.length) return html;
    return html + `<div class="dk-h" style="margin-top:8px"><b>STRATEGY LOG</b> <span class="dk-mut">why each team made its call</span></div><div class="small" style="max-height:220px;overflow:auto">${RACE.e12log.slice(0, 25).map(x => `<div>L${x.lap} · <b>${esc(x.code)}</b> (${esc(x.t)}) ${esc(x.s)}</div>`).join('')}</div>`;
  } catch (e) { return html; }
}; })(dkOrderTable);

// ---------------- wet set-up ----------------
function e12WetSet(e) { if (typeof WK === 'undefined' || !WK) return false; WK.e12w = WK.e12w || {}; const id = e.d.id; if (WK.e12w[id] == null) { const F = WK.e11f || [], lapH = (WK.track.base || 90) * WK.track.laps / 3600; WK.e12w[id] = !!(e.t.id !== (G && G.player) && F.some(f => f.k > 0.5 && f.from < 53 + lapH && f.to > 53)); } return WK.e12w[id]; }
A.e12wet = el => { const id = el.dataset.d; if (typeof e11Locked === 'function' && e11Locked() && !confirm('Changing the set-up after qualifying breaks parc fermé: the car starts from the pit lane. Go ahead?')) return; WK.e12w = WK.e12w || {}; WK.e12w[id] = !e12WetSet({ d: { id }, t: { id: G.player } }); if (typeof e11Locked === 'function' && e11Locked()) { WK.pfPit = WK.pfPit || {}; WK.pfPit[id] = 1; } render(); };
e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; if (!e12on('e12Wet') || typeof WK === 'undefined' || !WK) return h; return h + `<button class="sm ${e12WetSet(e) ? 'on' : ''}" data-a="e12wet" data-d="${e.d.id}" title="Wet set-up: about 0.6s a lap quicker in the rain, 0.3s slower in the dry. Locked after qualifying from 2003.">🌧️ Wet set-up</button>`; }; })(e8AimBtns);
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && c && c.d && e12on('e12Wet') && typeof WK !== 'undefined' && WK && WK.track === track && WK.e12w && WK.e12w[c.d.id]) lt += 0.3 - 0.9 * Math.min(1, (o.wet || 0) / 0.6);
    // tyre grip against track temperature in practice and qualifying (the race uses the heat model)
    if (o && o.quali !== undefined && e12on('e12Temp') && typeof WK !== 'undefined' && WK && WK.track === track && WK.e12tt && (WK.stage === 'fp' || WK.stage === 'quali' || WK.stage === 'squali')) { const tt = WK.stage === 'fp' ? (WK.e12tt.fp[(WK.e12fpi || 1) - 1] || WK.e12tt.q) : WK.e12tt.q; lt += Math.abs(tt - 38) * 0.012; }
    // built-in team pace for every season (a tune from calib.html takes priority)
    if (o && G0 && c && c.t && e12on('e12TP') && !(typeof CAL_TUNE !== 'undefined' && CAL_TUNE && CAL_TUNE[G0.year + '#' + c.t.id])) { const k = E12_TP[G0.year + '#' + c.t.id]; if (k) lt *= k; }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- track temperature over the weekend ----------------
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e12on('e12Temp') || typeof WK === 'undefined' || !WK || !WK.track || typeof dkEnv !== 'function') return r;
    const R = e9Mulberry(e9SeedOf(G, 'temps')), F = WK.e11f || [], cloud = h => F.some(f => h > f.from - 3 && h < f.to + 1) ? 1 : 0;
    const base = dkEnv(0, 0), at = (h, sun) => base.track + sun - 7 * cloud(h) + (R() - 0.5) * 4; // sun: morning cooler, afternoon hotter
    WK.e12tt = { fp: [at(3, -3), at(7, 2), at(27, -3)], q: at(30, 1), race: at(53, 0) }; WK.e12tt.raceD = WK.e12tt.race - base.track;
  } catch (e) { }
  return r;
}; })(startWeekend);
dkEnv = (function (prev) { return function (wet, prog, tr, rd) { const e = prev.apply(this, arguments); try { if (e12on('e12Temp') && typeof WK !== 'undefined' && WK && WK.e12tt && !tr && rd == null) { e.track += WK.e12tt.raceD; e.air += WK.e12tt.raceD * 0.35; } } catch (er) { } return e; }; })(dkEnv);
runPractice = (function (prev) { return function (G0, wk, session) { if (wk) wk.e12fpi = session || 1; return prev.apply(this, arguments); }; })(runPractice);
hxChain('raceInit', race => { if (e12on('e12Temp') && typeof WK !== 'undefined' && WK && WK.e12tt && race.G === G && !race.sprint) race.msg(`🌡️ Track ${Math.round(race.e3 ? race.e3.tT : WK.e12tt.race)}°C at the start (qualifying ${Math.round(WK.e12tt.q)}°C, practice ${WK.e12tt.fp.map(x => Math.round(x)).join('/')}°C)`, false); });

// ---------------- aero efficiency upgrades ----------------
const E12_AERO = { lowdrag: { name: 'Low-drag package', kL: 0.985, kD: 0.96 }, highdf: { name: 'High-downforce package', kL: 1.04, kD: 1.035 } };
function e12Aero(G0, t) { const A = G0.e12aero && G0.e12aero.y === G0.year ? G0.e12aero : null; return A && A[t.id] ? A[t.id] : { kL: 1, kD: 1 }; }
e5CarOf = (function (prev) { return function (G0, t) { const o = prev.apply(this, arguments); if (e12on('e12Aero') && G0 && t) { const a = e12Aero(G0, t); o.kL *= a.kL; o.kD *= a.kD; } return o; }; })(e5CarOf);
function e12AeroApply(G0, tid, k) { const A = G0.e12aero && G0.e12aero.y === G0.year ? G0.e12aero : (G0.e12aero = { y: G0.year }); const cur = A[tid] || { kL: 1, kD: 1 }, p = E12_AERO[k]; A[tid] = { kL: +(cur.kL * p.kL).toFixed(4), kD: +(cur.kD * p.kD).toFixed(4), last: k }; try { Object.keys(E5_CS).forEach(x => delete E5_CS[x]); if (typeof E8_LT !== 'undefined') E8_LT.clear(); if (typeof E11_LT !== 'undefined') E11_LT.clear(); } catch (e) { } }
A.e12aero = el => { const me = G.teams[G.player], k = el.dataset.v; if (G.projects.length >= 3 || me.money < 3 || G.round >= G.cal.length) return toast('Not possible right now'); me.money -= 3; me.spent += 3; G.projects.push({ area: 'aero', size: 'minor', left: 3, e12a: k }); toast(`${E12_AERO[k].name} started`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const pend = (G0.projects || []).filter(p => p.e12a); const out = prev.apply(this, arguments);
  try {
    if (!e12on('e12Aero')) return out;
    pend.filter(p => !(G0.projects || []).includes(p)).forEach(p => { e12AeroApply(G0, G0.player, p.e12a); news(G0, `🛩️ ${E12_AERO[p.e12a].name} delivered: ${p.e12a === 'lowdrag' ? 'less drag, a little less downforce' : 'more downforce, more drag'}.`); });
    if (race && !race.sprint && (G0.round === 6 || G0.round === 12)) Object.values(G0.teams).forEach(t => { if (t.id === G0.player) return; const k = e7R(t.id + ':aero:' + G0.year + ':' + G0.round) < 0.5 ? 'lowdrag' : 'highdf'; e12AeroApply(G0, t.id, k); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e12on('e12Aero') || !e7('e7Phys')) return h;
  const me = G.teams[G.player], a = e12Aero(G, me), busy = G.projects.length >= 3 || me.money < 3 || G.round >= G.cal.length, run = G.projects.filter(p => p.e12a);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero efficiency</h3><div class="small mut">Downforce ×${a.kL.toFixed(3)} · drag ×${a.kD.toFixed(3)} this season. A low-drag car is quicker on the straights and at power circuits; a high-downforce car in the corners.</div>
    <div class="row" style="margin-top:8px">${Object.entries(E12_AERO).map(([k, p]) => `<button class="sm" data-a="e12aero" data-v="${k}" ${busy ? 'disabled' : ''}>${p.name} $3M · 3r</button>`).join('')}</div>${run.length ? `<div class="small mut" style="margin-top:4px">In progress: ${run.map(p => `${E12_AERO[p.e12a].name} (${p.left}r)`).join(', ')}.</div>` : ''}</div></div>`);
}; })(hqCar);

// ---------------- appeals and right of review ----------------
A.e12review = el => {
  const R = RACE, id = el.dataset.d; if (!R || !R.result) return; const row = R.result.find(x => x.id === id), c = row && row.c; if (!c || !c.penalty || R.e12rev) return;
  R.e12rev = 1; const rng = e9Mulberry(e9HashU((R.e9seed || 1) + ':rev:' + id)), x = rng();
  if (x < (typeof e17RevRef === 'function' ? e17RevRef() : 0.8)) { news(G, `⚖️ Right of review refused: the stewards found no significant new element in ${c.t.name}'s request about ${c.d.name}'s ${c.penalty}s penalty.`); toast('Right of review refused'); render(); return; }
  const cut = x < 0.95 ? c.penalty : Math.min(c.penalty, 5), before = R.result.filter(r => r.time != null).map(r => r.id);
  if (row.time != null) row.time -= cut; c.penalty -= cut; c.finishT -= cut;
  const fin = R.result.filter(r => r.time != null).sort((a, b) => (b.laps - a.laps) || (a.time - b.time)), rest = R.result.filter(r => r.time == null);
  R.result = fin.concat(rest); R.result.forEach((r, i) => r.pos = i + 1);
  const P = (G.rules && G.rules.points) || POINTS, ptsAt = (arr, rid) => { const i = arr.indexOf(rid); return i >= 0 && i < P.length ? P[i] : 0; }, after = fin.map(r => r.id);
  new Set(before.concat(after)).forEach(rid => { const dp = ptsAt(after, rid) - ptsAt(before, rid); if (!dp) return; const d = G.drivers[rid]; if (d) { d.pts = (d.pts || 0) + dp; const t = G.teams[d.team]; if (t) t.pts = (t.pts || 0) + dp; } });
  news(G, `⚖️ Right of review granted: ${c.d.name}'s penalty is ${cut === c.penalty + cut && c.penalty === 0 ? 'withdrawn' : `reduced by ${cut}s`} after new evidence. The classification has been amended — ${c.d.code} now P${row.pos}.`);
  toast('Right of review granted — classification amended'); autosave(); render();
};
if (typeof wkResults === 'function') wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e12on('e12Rev') || typeof RACE === 'undefined' || !RACE || !RACE.result || G.spectator) return h;
  const mine = RACE.result.filter(r => r.c && r.c.player && r.c.penalty > 0);
  if (!mine.length) return h;
  return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' decisions</b><div class="small mut">You can ask the stewards for a right of review if you have a significant new element. Most requests are refused.</div>${mine.map(r => `<div class="row" style="margin-top:6px"><span class="sp">${esc(r.c.d.name)}: ${r.c.penalty}s penalty${r.c.penWhy ? ` (${esc(r.c.penWhy)})` : ''}</span><button class="sm" data-a="e12review" data-d="${r.id}" ${RACE.e12rev ? 'disabled' : ''}>Request a right of review</button></div>`).join('')}</div>` + h;
}; })(wkResults);
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e12on('e12Rev') && race && race.result && !race.sprint) { const pen = race.result.filter(r => r.c && !r.c.player && r.c.penalty >= 5); if (pen.length && e7R(G0.year + ':' + G0.round + ':ar') < 0.3) { const r = pen[0]; news(G0, `⚖️ ${r.c.t.name} asked for a right of review of ${r.c.d.name}'s ${r.c.penalty}s penalty — refused, no significant new element.`); } } } catch (e) { } return out; }; })(applyRaceResult);

// a committed plan moves on to its next stop, or is dropped after an unplanned stop or when a Safety Car changes the race
hxChain('onPit', (race, c) => { const X = c.e11; if (!X || !X.cm) return; const nx = X.cm.at[X.cm.i]; const W = typeof e13Win === 'function' ? e13Win(race.G.year) : { early: 4, late: 4 }; if (nx != null && nx - c.laps <= W.early + 1 && c.laps - nx <= W.late + 2 && !race.sc && !race.vsc) X.cm.i++; else X.cm = null; });
hxChain('onLap', race => { if (!(race.sc || race.vsc)) return; for (const c of race.cars) if (c.e11 && c.e11.cm && !c.e11.cmSC) { c.e11.cm = null; c.e11.cmSC = 1; } });
hxChain('onLap', race => { if (race.sc || race.vsc) return; for (const c of race.cars) if (c.e11) c.e11.cmSC = 0; });

// sound effects draw their noise from the browser's own random numbers, never the race's: with sound on, a cheer at the flag
// used to consume the race's seeded numbers, so the same race could end differently with sound on and off
if (typeof SND === 'object' && SND) Object.keys(SND).forEach(k => { const f = SND[k]; if (typeof f === 'function') SND[k] = function () { const r = Math.random; Math.random = E9_RAND0; try { return f.apply(this, arguments); } finally { Math.random = r; } }; });

// ---------------- background race skipping ----------------
const E12_SHIM = "(function(){const S=new Proxy(function(){},{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='length')return 0;if(k==='style'||k==='dataset'||k==='classList')return S;if(k==='innerHTML'||k==='textContent'||k==='value')return '';if(k==='getContext')return()=>S;if(k==='nextNode'||k==='previousNode')return()=>null;if(['firstChild','nextSibling','parentNode','parentElement','lastChild','firstElementChild','nextElementSibling'].includes(k))return null;if(k==='closest')return()=>null;if(k==='children'||k==='childNodes')return[];if(k==='then')return undefined;if(k==='querySelectorAll'||k==='getElementsByTagName')return()=>[];if(k==='getBoundingClientRect')return()=>({left:0,top:0,width:800,height:600});return S;},set(){return true;},apply(){return S;},construct(){return S;}});self.window=self;self.document=S;self.location={search:'?calib=1',href:'',hash:''};self.requestAnimationFrame=()=>0;self.cancelAnimationFrame=()=>{};self.requestIdleCallback=undefined;self.alert=()=>{};self.confirm=()=>true;self.prompt=()=>null;self.Image=function(){return S;};self.Audio=function(){return S;};self.AudioContext=function(){return S;};self.webkitAudioContext=self.AudioContext;self.matchMedia=()=>({matches:false,addEventListener(){}});self.getComputedStyle=()=>S;self.innerWidth=1400;self.innerHeight=900;self.devicePixelRatio=1;self.HTMLElement=function(){};self.Node=function(){};self.scrollTo=()=>{};self.NodeFilter={SHOW_TEXT:4,SHOW_ELEMENT:1,SHOW_ALL:0xFFFFFFFF,FILTER_ACCEPT:1,FILTER_REJECT:2,FILTER_SKIP:3};const Obs=function(){return{observe(){},disconnect(){},unobserve(){},takeRecords(){return[];}};};self.MutationObserver=Obs;self.ResizeObserver=Obs;self.IntersectionObserver=Obs;self.CustomEvent=function(){return S;};self.Event=function(){return S;};self.KeyboardEvent=self.Event;self.MouseEvent=self.Event;self.DOMParser=function(){return{parseFromString(){return S;}};};self.XMLSerializer=function(){return{serializeToString(){return '';}};};self.speechSynthesis=S;self.SpeechSynthesisUtterance=function(){return S;};self.FontFace=function(){return{load(){return Promise.resolve();}};};self.history={replaceState(){},pushState(){}};self.screen={width:1400,height:900};self.Element=function(){};self.SVGElement=function(){};self.HTMLCanvasElement=function(){};const m={};function Storage(){}Storage.prototype.getItem=function(k){return k in m?m[k]:null;};Storage.prototype.setItem=function(k,v){m[k]=String(v);};Storage.prototype.removeItem=function(k){delete m[k];};Storage.prototype.clear=function(){Object.keys(m).forEach(k=>delete m[k]);};Storage.prototype.key=function(i){return Object.keys(m)[i]||null;};Object.defineProperty(Storage.prototype,'length',{get(){return Object.keys(m).length;}});self.Storage=Storage;self.localStorage=new Storage();self.sessionStorage=new Storage();})();";
let E12_W = null;
function e12Worker() {
  if (E12_W) return E12_W; if (typeof Worker !== 'function' || typeof document === 'undefined' || !document.querySelector) return null;
  try {
    const sc = [...document.querySelectorAll('script')].map(s => s.textContent).find(t => t && t.includes('RACE ENGINE 4.3')); if (!sc) return null;
    const src = E12_SHIM + '\n' + sc + '\n;render=function(){};if(typeof updateRaceUI==="function")updateRaceUI=function(){};if(typeof drawRace==="function")drawRace=function(){};toast=function(){};\nself.onmessage=e=>{const{id,code,data}=e.data;self.D=data;try{const out=(0,eval)(code);postMessage({id,ok:true,out});}catch(err){postMessage({id,ok:false,err:String(err&&err.stack||err).slice(0,600)});}};';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); w.q = {}; w.seq = 0;
    w.onmessage = e => { const r = w.q[e.data.id]; delete w.q[e.data.id]; if (r) e.data.ok ? r.res(e.data.out) : r.rej(new Error(e.data.err)); };
    w.onerror = e => { Object.values(w.q).forEach(r => r.rej(new Error(e.message || 'worker error'))); w.q = {}; };
    w.ev = (code, data) => new Promise((res, rej) => { const id = ++w.seq; w.q[id] = { res, rej }; w.postMessage({ id, code, data }); setTimeout(() => { if (w.q[id]) { delete w.q[id]; rej(new Error('timeout')); } }, 180000); });
    return E12_W = w;
  } catch (e) { return null; }
}
// a restored race gets back the per-race message hook that race control uses (pitwall.js), which a save can't hold
function e12Rewire(R) { if (R && typeof p3OnMsg === 'function' && !Object.prototype.hasOwnProperty.call(R, 'msg')) { const m0 = Race.prototype.msg; R.msg = function (s, imp) { const r = m0.call(this, s, imp); try { p3OnMsg(this, s, true); } catch (e) { } return r; }; } R.replay = R.replay || []; R.pendingClips = R.pendingClips || []; if (R.e9st != null) R.e9rng = e9RngAt(R.e9st); return R; }
// the code the background thread runs: restore the game and the live race, finish it, send it back
const E12_RUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = e12Rewire(o.race); let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: RACE })), n }; })()";
function e12Skip(R) {
  const w = e12Worker(); if (!w) return null;
  const data = { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: R })) };
  return w.ev(E12_RUN, data);
}
if (typeof A !== 'undefined' && A.simend) { const _e12se = A.simend; A.simend = function () {
  const R = typeof RACE !== 'undefined' ? RACE : null;
  if (!e12on('e12Bg') || !R || !R.started || R.done || R.e12bg) return _e12se.apply(this, arguments);
  const p = e12Skip(R); if (!p) return _e12se.apply(this, arguments);
  R.e12bg = 1; const wasP = PAUSED; PAUSED = true; const t0 = performance.now();
  R.msg('⏩ Simulating the rest of the race in the background…', true); try { toast('Simulating the rest of the race in the background…'); } catch (e) { }
  p.then(res => {
    if (RACE !== R) return; // the player left the race meanwhile
    G = JSON.parse(res.g); const o = wkUnpack(JSON.parse(res.w)); WK = o.wk; RACE = e12Rewire(o.race);
    RACE.e12bgMs = Math.round(performance.now() - t0); PAUSED = wasP; RACE.events = [];
    try { if (typeof raf !== 'undefined' && raf == null && typeof updateRaceUI === 'function') { updateRaceUI(true); finishRace(); } } catch (e) { }
  }).catch(err => { console.warn('background skip failed, finishing on the page', err); R.e12bg = 0; PAUSED = wasP; _e12se.apply(this, []); });
}; }

// ---------------- team pace for every season (from background replays, Race engine 4.3) ----------------
// measured by running every season 1950–2025 once with the same seed and comparing each team's share of the points with the real share
const E12_TP = {"1950#alfa-romeo":0.998,"1950#ferrari":1.0025,"1950#talbot-lago":1.0008,"1950#maserati":0.9919,"1950#simca-gordini":1.0077,"1950#cooper":1.0168,"1951#ferrari":0.9968,"1951#alfa-romeo":0.9956,"1951#talbot-lago":1.0021,"1951#simca-gordini":1.0157,"1951#brm":1.0127,"1951#hwm":1.0195,"1951#veritas":1.0123,"1951#era":1.0157,"1951#osca":1.0063,"1952#ferrari":0.9969,"1952#gordini":1.0025,"1952#cooper":1.0075,"1952#maserati":0.9919,"1952#connaught":1.0058,"1952#frazer-nash":0.9981,"1952#hwm":1.0019,"1952#aston-butterworth":1.0063,"1952#era":1.0149,"1953#ferrari":0.9967,"1953#maserati":0.9936,"1953#gordini":1.0096,"1953#cooper":1.0174,"1953#hwm":1.0135,"1953#connaught":1.0163,"1953#osca":1.02,"1953#veritas":1.0093,"1954#ferrari":0.9965,"1954#mercedes":1.0006,"1954#maserati":0.994,"1954#gordini":1.0039,"1954#vanwall":1.02,"1954#cooper":1.014,"1954#connaught":1.009,"1954#lancia":1.0106,"1955#mercedes":0.9958,"1955#ferrari":0.9984,"1955#lancia":1.005,"1955#gordini":1.0177,"1955#cooper":1.0161,"1955#connaught":1.0161,"1956#ferrari":0.998,"1956#maserati":0.9964,"1956#connaught":1.0026,"1956#vanwall":1.0092,"1956#gordini":1.0117,"1956#brm":1.0142,"1956#cooper":1.0123,"1956#emeryson":1.0083,"1956#bugatti":1.0063,"1957#maserati":0.9949,"1957#ferrari":0.9945,"1957#vanwall":1.0053,"1957#cooper":1.0099,"1957#brm":1.0109,"1957#connaught":1.0063,"1957#porsche":1.0135,"1958#ferrari":0.9988,"1958#vanwall":1.0005,"1958#cooper":1.0011,"1958#brm":0.9987,"1958#maserati":0.9985,"1958#lotus":1.0073,"1959#cooper":0.9921,"1959#ferrari":0.9964,"1959#brm":1.0051,"1959#lotus":1.0047,"1959#porsche":1.0184,"1959#aston-martin":1.0144,"1959#maserati":1.02,"1959#jbw":1.0093,"1959#tec-mec":1.0059,"1959#connaught":1.0078,"1960#cooper":0.9988,"1960#lotus":0.9993,"1960#ferrari":0.9974,"1960#brm":0.996,"1960#scarab":1.0054,"1960#maserati":1.0134,"1960#jbw":1.0148,"1960#behra-porsche":1.0109,"1960#aston-martin":1.0118,"1960#porsche":1.0023,"1961#ferrari":0.9956,"1961#lotus":0.9973,"1961#porsche":1.003,"1961#cooper":1.0021,"1961#brm":1.0044,"1961#de-tomaso":1.0032,"1961#gilby":1.013,"1961#ferguson":1.0173,"1961#jbw":1.0088,"1962#brm":1.0032,"1962#cooper":0.9951,"1962#lotus":0.9991,"1962#ferrari":0.9949,"1962#porsche":1.0056,"1962#lola":0.9917,"1962#emeryson":1.0085,"1962#brabham":0.9966,"1963#lotus":0.9974,"1963#brm":0.9965,"1963#brabham":1.0013,"1963#cooper":1.0021,"1963#ferrari":0.9973,"1963#brp":1.0073,"1963#porsche":1.0083,"1963#lola":1.0079,"1963#scirocco":1.0049,"1963#stebro":1.0065,"1963#lds":1.0065,"1964#brm":0.9982,"1964#ferrari":0.9947,"1964#brabham":1.0041,"1964#cooper":0.9958,"1964#brp":1.0095,"1964#honda":1.0079,"1965#brm":1.0006,"1965#lotus":0.997,"1965#ferrari":1.0008,"1965#honda":0.9953,"1965#alfa-special":1.0163,"1965#lds":1.0027,"1966#brabham":0.9973,"1966#cooper":0.9967,"1966#ferrari":0.9941,"1966#brm":1.0012,"1966#lotus":1.0055,"1966#eagle":1.0066,"1966#mclaren":1.0026,"1966#honda":1.0132,"1967#brabham":0.9979,"1967#lotus":0.9992,"1967#cooper":0.9949,"1967#ferrari":1.004,"1967#brm":0.9854,"1967#honda":1.0044,"1967#eagle":1.0079,"1967#mclaren":1.0051,"1967#matra":1.0044,"1967#lds":1.0025,"1968#lotus":0.992,"1968#mclaren":0.9989,"1968#matra":1.0017,"1968#ferrari":1.0023,"1968#cooper":0.9926,"1968#honda":1.0029,"1968#brabham":1.0043,"1968#eagle":1.0185,"1969#brabham":0.998,"1969#lotus":0.9994,"1969#mclaren":1.0014,"1969#brm":1.0005,"1969#ferrari":1.0027,"1969#eagle":1.0063,"1970#lotus":0.9983,"1970#march":0.998,"1970#mclaren":1.0011,"1970#brabham":1.0035,"1970#brm":0.9973,"1970#matra":1.0011,"1970#de-tomaso":1.0038,"1970#tyrrell":1.0052,"1971#tyrrell":0.9982,"1971#ferrari":0.9974,"1971#brm":1.0037,"1971#march":0.9962,"1971#mclaren":1.0018,"1971#matra":1.0071,"1971#brabham":0.9971,"1972#mclaren":0.9982,"1972#lotus":0.9873,"1972#tyrrell":1.0018,"1972#ferrari":1.0006,"1972#surtees":1.0026,"1972#march":1.0032,"1972#brm":0.9929,"1972#matra":1.0079,"1972#brabham":1.0043,"1972#eifelland":1.0088,"1973#tyrrell":1.0008,"1973#mclaren":0.9981,"1973#brabham":0.999,"1973#march":0.9895,"1973#ferrari":1.0041,"1973#shadow":0.997,"1973#surtees":1.0045,"1973#iso-marlboro":1.0042,"1973#tecno":1.0028,"1974#ferrari":0.9944,"1974#tyrrell":0.9959,"1974#lotus":1.0018,"1974#brabham":1.0027,"1974#hesketh":1.0072,"1974#brm":1.002,"1974#shadow":0.9984,"1974#march":1.0008,"1974#surtees":1.0044,"1974#lola":0.9981,"1974#parnelli":1.0019,"1975#ferrari":0.9961,"1975#brabham":0.9993,"1975#hesketh":0.9975,"1975#tyrrell":1.0018,"1975#shadow":1.001,"1975#lotus":1.0008,"1975#march":1.0101,"1975#frank-williams-racing-cars":0.9937,"1975#parnelli":0.9962,"1975#hill":1.0089,"1975#penske":1.0011,"1975#ensign":0.9979,"1975#surtees":1.0061,"1976#tyrrell":0.9976,"1976#mclaren":1.0006,"1976#lotus":0.9957,"1976#penske":0.9962,"1976#march":1.0056,"1976#brabham":0.9989,"1976#shadow":1.0043,"1976#surtees":0.9964,"1976#fittipaldi":1.0011,"1976#ensign":1.0062,"1976#wolf-williams":1.0056,"1976#hesketh":1.0018,"1977#lotus":0.9926,"1977#mclaren":1.0017,"1977#wolf":1.0014,"1977#brabham":1.0014,"1977#tyrrell":1.0012,"1977#shadow":0.9892,"1977#ligier":1.0041,"1977#fittipaldi":0.9929,"1977#ensign":1.0046,"1977#surtees":1.0058,"1977#penske":1.0036,"1977#hesketh":1.0031,"1978#brabham":0.9944,"1978#ferrari":0.9973,"1978#tyrrell":0.9959,"1978#wolf":1.0048,"1978#ligier":0.9976,"1978#fittipaldi":1.005,"1978#mclaren":1.0093,"1978#williams":0.9968,"1978#arrows":0.9982,"1978#shadow":0.9927,"1978#renault":1.0029,"1978#ensign":0.9982,"1978#martini":1.0018,"1979#williams":0.9982,"1979#ligier":0.9994,"1979#lotus":1.0017,"1979#tyrrell":1.0007,"1979#renault":0.9971,"1979#mclaren":0.993,"1979#brabham":1.0007,"1979#arrows":0.999,"1979#shadow":0.9987,"1979#ats-wheels":0.9985,"1979#fittipaldi":1.0049,"1979#wolf":1.0152,"1980#williams":0.9993,"1980#ligier":0.9994,"1980#brabham":0.9982,"1980#renault":0.9955,"1980#lotus":1.008,"1980#tyrrell":1.003,"1980#fittipaldi":0.9947,"1980#mclaren":0.9988,"1980#arrows":1.0039,"1980#ferrari":1.0042,"1980#ats-wheels":1.002,"1981#williams":1.0011,"1981#brabham":1.0031,"1981#renault":0.991,"1981#ligier":0.9944,"1981#ferrari":0.996,"1981#mclaren":0.9989,"1981#alfa-romeo":1.004,"1981#tyrrell":0.9973,"1981#arrows":1.005,"1981#ensign":0.999,"1981#ats-wheels":1.0028,"1981#osella":1.0058,"1981#fittipaldi":1.0104,"1981#march":1.0047,"1982#ferrari":0.9992,"1982#renault":0.9966,"1982#williams":0.9949,"1982#brabham":1.0039,"1982#lotus":1.0011,"1982#tyrrell":1.0061,"1982#ligier":0.9875,"1982#alfa-romeo":1.0039,"1982#arrows":0.9968,"1982#ats-wheels":0.9945,"1982#osella":1.0011,"1982#fittipaldi":1.0056,"1982#march":1.0032,"1982#toleman":1.0018,"1982#ensign":1.0045,"1983#renault":0.9964,"1983#brabham":1.0007,"1983#williams":0.9991,"1983#mclaren":0.9918,"1983#alfa-romeo":1.0015,"1983#lotus":1.0055,"1983#arrows":1.0066,"1983#theodore":1.0049,"1983#ligier":1.0077,"1983#ats-wheels":1.011,"1984#mclaren":0.9986,"1984#ferrari":0.9985,"1984#lotus":1.001,"1984#brabham":0.9985,"1984#renault":0.997,"1984#williams":1.0047,"1984#toleman":1.0021,"1984#alfa-romeo":1.0032,"1984#arrows":0.9969,"1984#ligier":1.0035,"1984#ram":1.0018,"1984#ats-wheels":1.0088,"1984#tyrrell":1.0018,"1985#mclaren":0.9976,"1985#ferrari":0.9993,"1985#lotus":0.9969,"1985#williams":0.9977,"1985#brabham":1.0025,"1985#ligier":1.0021,"1985#renault":1.0063,"1985#arrows":1.0029,"1985#tyrrell":0.9919,"1985#alfa-romeo":1.0116,"1985#osella":1.0018,"1985#ram":1.0074,"1985#toleman":1.0095,"1985#zakspeed":1.0018,"1986#mclaren":0.9909,"1986#lotus":1.0028,"1986#ferrari":0.9975,"1986#ligier":1.0023,"1986#benetton":1.0029,"1986#tyrrell":1.0005,"1986#brabham":1.0105,"1986#arrows":1.0083,"1986#zakspeed":1.0056,"1986#minardi":1.0033,"1987#williams":0.9965,"1987#mclaren":0.9989,"1987#lotus":1.0022,"1987#ferrari":0.9979,"1987#benetton":0.9973,"1987#tyrrell":0.9982,"1987#arrows":1.0058,"1987#brabham":1.0055,"1987#lola":1.0049,"1987#zakspeed":1.0068,"1987#march":1.007,"1987#ligier":1.0047,"1987#ags":0.9982,"1987#minardi":1.0088,"1987#osella":1.0045,"1988#mclaren":0.9981,"1988#ferrari":0.9965,"1988#lotus":0.9968,"1988#march":1.0033,"1988#williams":1.0045,"1988#tyrrell":1.0051,"1988#rial":1.0037,"1988#minardi":1.0071,"1988#lola":1.0112,"1988#ligier":1.0082,"1988#dallara":1.0056,"1988#coloni":1.0018,"1989#mclaren":0.9952,"1989#williams":0.9979,"1989#ferrari":0.9969,"1989#benetton":1.0075,"1989#tyrrell":0.9992,"1989#lotus":1.0034,"1989#arrows":1.0021,"1989#dallara":1.0049,"1989#brabham":1.0012,"1989#minardi":1.0067,"1989#onyx":0.9982,"1989#march":1.0018,"1989#ligier":0.9955,"1989#lola":1.0056,"1989#ags":1.0015,"1989#rial":0.9955,"1990#mclaren":0.9976,"1990#ferrari":0.9949,"1990#benetton":0.9985,"1990#williams":0.9984,"1990#tyrrell":1.0069,"1990#lola":1.001,"1990#leyton-house":0.9919,"1990#lotus":1.0085,"1990#brabham":1.0079,"1990#arrows":1.0084,"1990#minardi":1.0175,"1990#dallara":1.0095,"1990#ligier":1.0089,"1990#ags":1.0018,"1990#onyx":1.0056,"1991#mclaren":0.9944,"1991#williams":0.9986,"1991#ferrari":0.9977,"1991#jordan":1.0051,"1991#tyrrell":1.004,"1991#minardi":1.0098,"1991#dallara":1.0066,"1991#brabham":1.0074,"1991#lotus":0.9973,"1991#lola":1.0094,"1991#leyton-house":1.0081,"1991#ligier":1.0072,"1991#footwork":1.0031,"1991#modena":1.0017,"1991#ags":1.0063,"1991#fondmetal":1.0017,"1992#williams":0.9983,"1992#mclaren":0.9987,"1992#benetton":0.9977,"1992#lotus":1.0009,"1992#tyrrell":1.0006,"1992#ligier":1.0047,"1992#footwork":1.0095,"1992#march":1.002,"1992#dallara":1.0072,"1992#jordan":1.0014,"1992#venturi":1.0087,"1992#minardi":1.0087,"1992#fondmetal":1.0079,"1993#williams":0.9957,"1993#mclaren":0.9976,"1993#benetton":0.9945,"1993#ferrari":1.0027,"1993#ligier":1.0081,"1993#sauber":0.9995,"1993#lotus":1.006,"1993#minardi":1.0082,"1993#footwork":1.006,"1993#larrousse":1.0036,"1993#jordan":1.002,"1993#tyrrell":1.0109,"1993#lola":1.0093,"1994#williams":0.9952,"1994#benetton":0.9993,"1994#ferrari":0.995,"1994#mclaren":0.9966,"1994#ligier":1.0062,"1994#sauber":1.0097,"1994#footwork":1.0067,"1994#minardi":1.0074,"1994#larrousse":1.0055,"1994#lotus":1.0135,"1994#simtek":1.0031,"1995#williams":0.9969,"1995#ligier":1.0011,"1995#jordan":0.999,"1995#sauber":1.0037,"1995#tyrrell":1.0062,"1995#footwork":0.9991,"1995#minardi":1.0103,"1995#pacific":1.0083,"1995#simtek":1.003,"1996#williams":0.9962,"1996#ferrari":0.9979,"1996#mclaren":1.0013,"1996#jordan":1.0047,"1996#ligier":0.9986,"1996#sauber":1.0052,"1996#tyrrell":1.0119,"1996#footwork":1.0046,"1996#minardi":1.0063,"1996#forti":1.0063,"1997#williams":0.998,"1997#ferrari":0.9982,"1997#benetton":1.0014,"1997#mclaren":0.9968,"1997#jordan":0.9991,"1997#prost":1.0029,"1997#sauber":1.0044,"1997#arrows":1.0048,"1997#stewart":1.0086,"1997#tyrrell":1.0039,"1998#mclaren":0.9982,"1998#ferrari":0.9987,"1998#benetton":1.0033,"1998#sauber":1.0093,"1998#arrows":0.9992,"1998#stewart":0.9937,"1998#prost":1.0062,"1998#tyrrell":1.0044,"1998#minardi":1.0044,"1999#ferrari":0.9979,"1999#mclaren":0.9975,"1999#jordan":0.9948,"1999#stewart":1.0031,"1999#benetton":1.0008,"1999#prost":1.0072,"1999#sauber":1.0113,"1999#arrows":1.0046,"1999#minardi":1.0062,"1999#bar":1.0138,"2000#ferrari":0.9988,"2000#mclaren":0.9979,"2000#williams":0.9972,"2000#bar":1.0057,"2000#benetton":1.003,"2000#jordan":1.004,"2000#arrows":0.9954,"2000#sauber":1.0058,"2000#jaguar":1.0037,"2000#prost":1.0115,"2001#ferrari":0.9984,"2001#mclaren":0.9956,"2001#williams":1.0011,"2001#sauber":0.999,"2001#jordan":1.0044,"2001#bar":1.0033,"2001#benetton":1.0028,"2001#jaguar":1.0048,"2001#prost":1.0067,"2001#arrows":1.006,"2001#minardi":1.0076,"2002#ferrari":0.9981,"2002#williams":0.9985,"2002#mclaren":0.9957,"2002#renault":1.0008,"2002#sauber":1.0067,"2002#jordan":1.0108,"2002#jaguar":0.9993,"2002#bar":1.007,"2002#minardi":0.9986,"2002#toyota":1.0065,"2002#arrows":1.0075,"2003#ferrari":0.9994,"2003#williams":0.9979,"2003#mclaren":0.9927,"2003#renault":0.9991,"2003#bar":1.0053,"2003#sauber":1.0033,"2003#jaguar":1.0093,"2003#toyota":1.0088,"2003#jordan":1.0015,"2003#minardi":1.0022,"2004#ferrari":0.9989,"2004#renault":0.999,"2004#williams":0.9965,"2004#mclaren":1.002,"2004#sauber":1.0016,"2004#jaguar":1.0087,"2004#toyota":1.0074,"2004#jordan":0.9985,"2004#minardi":1.0009,"2005#renault":0.9975,"2005#mclaren":0.9951,"2005#toyota":1.0026,"2005#williams":0.9992,"2005#bar":1.0062,"2005#red-bull":1.0034,"2005#sauber":1.0058,"2005#jordan":1.0036,"2006#renault":0.9981,"2006#mclaren":0.996,"2006#honda":1.0022,"2006#toyota":0.9992,"2006#red-bull":1.0036,"2006#williams":1.0075,"2006#toro-rosso":1.0073,"2006#midland":1.0108,"2006#super-aguri":1.0029,"2007#mclaren":0.9971,"2007#ferrari":0.9969,"2007#bmw-sauber":0.9943,"2007#williams":1.007,"2007#red-bull":1.0049,"2007#toyota":1.0119,"2007#toro-rosso":1.0024,"2007#honda":1.0105,"2007#spyker":1.0027,"2008#ferrari":0.9949,"2008#mclaren":0.9955,"2008#bmw-sauber":1.0011,"2008#toyota":1.0007,"2008#toro-rosso":0.9993,"2008#red-bull":1.0061,"2008#williams":1.0074,"2008#honda":1.0074,"2008#force-india":1.0036,"2009#brawn":0.9995,"2009#red-bull":0.9967,"2009#mclaren":0.9988,"2009#toyota":1.0019,"2009#bmw-sauber":1.0021,"2009#williams":1.0029,"2009#renault":1.001,"2009#force-india":1.0051,"2009#toro-rosso":1.0044,"2010#red-bull":0.9982,"2010#mclaren":0.9952,"2010#ferrari":0.9976,"2010#mercedes":1.0009,"2010#renault":1.0019,"2010#williams":1.005,"2010#force-india":1.0035,"2010#sauber":1.0042,"2010#toro-rosso":1.0098,"2010#lotus-racing":1.0104,"2010#hrt":1.0059,"2010#virgin":1.0082,"2011#red-bull":0.9982,"2011#mclaren":0.9941,"2011#ferrari":0.9958,"2011#mercedes":1.005,"2011#renault":1.0047,"2011#force-india":1.006,"2011#sauber":1.0006,"2011#toro-rosso":1.0066,"2011#williams":1.0115,"2011#lotus-racing":1.0072,"2011#virgin":1.0053,"2011#hrt":1.0077,"2012#red-bull":0.9967,"2012#ferrari":0.9992,"2012#lotus-f1":0.998,"2012#mercedes":1.0028,"2012#sauber":0.9986,"2012#force-india":1.0015,"2012#williams":1.0038,"2012#toro-rosso":1.0073,"2012#marussia":1.007,"2012#caterham":1.0095,"2012#hrt":1.0053,"2013#red-bull":0.9966,"2013#mercedes":0.9992,"2013#ferrari":0.9983,"2013#lotus-f1":0.9984,"2013#force-india":1.0045,"2013#sauber":1.0081,"2013#toro-rosso":1.0076,"2013#williams":1.0075,"2013#marussia":1.0076,"2013#caterham":1.0074,"2014#mercedes":0.9986,"2014#red-bull":0.9965,"2014#williams":0.9995,"2014#ferrari":1.0022,"2014#mclaren":0.9986,"2014#force-india":0.9993,"2014#toro-rosso":1.0043,"2014#lotus-f1":1.0086,"2014#marussia":1.0073,"2014#sauber":1.0139,"2014#caterham":1.0093,"2015#mercedes":0.9983,"2015#ferrari":0.9963,"2015#red-bull":0.9964,"2015#force-india":1.001,"2015#lotus-f1":1.0059,"2015#toro-rosso":1.0035,"2015#sauber":1.009,"2015#mclaren":1.0053,"2015#marussia":1.0097,"2016#mercedes":0.9983,"2016#red-bull":0.9985,"2016#ferrari":0.9986,"2016#force-india":0.9989,"2016#mclaren":1.0014,"2016#toro-rosso":1.0043,"2016#haas":1.0062,"2016#renault":1.0059,"2016#sauber":1.0113,"2016#manor":1.012,"2017#mercedes":0.9987,"2017#ferrari":0.998,"2017#red-bull":0.9979,"2017#force-india":0.9959,"2017#williams":1.0042,"2017#renault":1.0047,"2017#toro-rosso":1.0055,"2017#haas":1.0071,"2017#mclaren":1.0048,"2017#sauber":1.0094,"2018#mercedes":0.9983,"2018#ferrari":0.9983,"2018#red-bull":0.9953,"2018#renault":1.0018,"2018#force-india":1.0024,"2018#haas":1.0066,"2018#mclaren":1.004,"2018#sauber":1.0078,"2018#toro-rosso":0.9984,"2018#williams":1.0087,"2019#mercedes":0.9982,"2019#ferrari":0.9978,"2019#red-bull":0.9989,"2019#mclaren":0.9981,"2019#renault":1.0017,"2019#toro-rosso":1.0025,"2019#racing-point":1.0012,"2019#alfa-romeo":1.0063,"2019#haas":1.0113,"2019#williams":1.0087,"2020#mercedes":0.9977,"2020#racing-point":0.9976,"2020#mclaren":0.9991,"2020#alphatauri":1.0025,"2020#alfa-romeo":1.0113,"2020#haas":1.0092,"2020#williams":1.013,"2021#mercedes":0.9973,"2021#red-bull":0.9973,"2021#ferrari":0.9969,"2021#mclaren":1.0012,"2021#alpine":0.998,"2021#alphatauri":1.0055,"2021#aston-martin":1.0017,"2021#williams":1.011,"2021#alfa-romeo":1.0106,"2021#haas":1.0089,"2022#red-bull":0.9973,"2022#ferrari":0.9984,"2022#mercedes":0.9988,"2022#alpine":1.0015,"2022#mclaren":1.002,"2022#aston-martin":0.9992,"2022#alfa-romeo":1.0058,"2022#alphatauri":1.0078,"2022#haas":1.0057,"2022#williams":1.0101,"2023#red-bull":0.9948,"2023#mercedes":0.9994,"2023#ferrari":0.9988,"2023#mclaren":1.0005,"2023#alpine":1.0035,"2023#williams":1.0097,"2023#alphatauri":1.0111,"2023#alfa-romeo":1.0083,"2023#haas":1.0097,"2024#mclaren":0.9981,"2024#ferrari":0.9969,"2024#red-bull":0.9966,"2024#mercedes":0.998,"2024#aston-martin":1.0047,"2024#alpine":1.0032,"2024#haas":1.0087,"2024#rb":1.0098,"2024#williams":1.0105,"2024#kick-sauber":1.0108,"2025#mclaren":0.9967,"2025#mercedes":0.9974,"2025#ferrari":0.9987,"2025#williams":1.0015,"2025#racing-bulls":1.0046,"2025#aston-martin":1.0079,"2025#kick-sauber":1.002,"2025#alpine":1.0104};
