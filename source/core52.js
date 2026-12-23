// ===================== RACE ENGINE 5.2 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.2". The two core models need the 5.0 core switch on.
// Core models
//  · One AI strategist: one decision engine for every car on auto. Each lap it works out the fastest way to the flag
//    from here — how many more stops, when, on which compounds — from the tyre supplier's grip loss, each compound's
//    wear, the pit loss (cheaper under a Safety Car), the traffic the car would rejoin in and a rival's undercut, and
//    boxes when the best plan says now. The same engine gives your engineer's advice, the counter-strategy alerts and
//    the rivals' likely plans. Weather calls (slicks, inters, wets) and refuelling stops keep their own models.
//  · Weather and track: rain falls harder on part of the lap and the shower moves round the circuit with the wind; a
//    dry line forms as the track dries, so going off line to pass costs more; wind blows along or against each straight;
//    rubber builds more slowly on a very hot or cold track and the rain washes it away.
// Game engine
//  · Engine mileage management · Penalty tactics · Fuel targets on the radio · Brake temperatures · Staff contracts
//  · Composure coaching · Mistake replays · Press conferences · Decoy pit boards · Custom penalty tables

Object.assign(SIM_DEF, { e52Strat: true, e52Wx: true, e52Mile: true, e52PenT: true, e52Fuel: true, e52Brk: true, e52Staff: true, e52Coach: true, e52Rep: true, e52Press: true, e52Decoy: true, e52Pen: true });
SIM_UI.push(['Race engine 5.2', [
  ['e52Strat', 'One AI strategist (core)', 'bool'], ['e52Wx', 'Weather and track (core)', 'bool'], ['e52Mile', 'Engine mileage management', 'bool'], ['e52PenT', 'Penalty tactics', 'bool'],
  ['e52Fuel', 'Fuel targets on the radio', 'bool'], ['e52Brk', 'Brake temperatures', 'bool'], ['e52Staff', 'Staff contracts', 'bool'], ['e52Coach', 'Composure coaching', 'bool'],
  ['e52Rep', 'Mistake replays', 'bool'], ['e52Press', 'Press conferences', 'bool'], ['e52Decoy', 'Decoy pit boards', 'bool'], ['e52Pen', 'Custom penalty tables', 'bool']]]);
const e52on = k => { try { return !!simC(k); } catch (e) { return false; } };
const e52core = k => e52on(k) && typeof e50 === 'function' && e50();
const e52R = key => e9Mulberry(e9HashU('e52:' + key))();

// ================= ONE AI STRATEGIST =================
const E52_K = { traffic: 0.5, cover: 2, spen: 15, margin: 1 };
function e52PitCost(race, cheap) { const y = race.G.year; return simC('pitLoss') * (race.track.pit || 21) / 21 * (cheap ? (race.sc ? 0.55 : 0.65) : 1) + 2.6 + (typeof e3EraSvc === 'function' ? e3EraSvc(y, race) || 0 : 0) + (cheap ? 0 : E52_K.spen); }
// grip loss for a tyre at wear w (seconds a lap), from the 5.0 tyre suppliers; worn out = impossible
function e52Deg(S, w) { return w >= 0.88 ? 99 : e50Grip(S, w); } // past 0.88 a worn tyre punctures (18% a lap): not a plan
function e52Stint(S, off, w0, r, n) { let t = 0, w = w0; for (let j = 0; j < n; j++) { t += off + e52Deg(S, w); w += r; if (w >= 1.05) return 1e9; } return t; }
// the best plan from here: returns { stops, next (laps until the next stop, 0 = box now), comps, t }
function e52Plan(race, c) {
  const left = race.laps - c.laps; if (left <= 1) return null;
  const S = e50Sup(race.G.year), gapK = S.gap / 0.5, r0 = Math.max(0.002, race.wearRate(c));
  const rate = s => r0 * TYRES[s].wear / Math.max(0.005, TYRES[c.tyre] ? TYRES[c.tyre].wear : 0.03), off = s => (TYRES[s].off || 0) * gapK;
  const cheap = !!(race.sc || race.vsc), pit = e52PitCost(race, false), pitNow = e52PitCost(race, cheap);
  const need2 = race.rules && race.rules.twoCompound && !race.sprint && c.used && c.used.size < 2 && !(typeof race.anyWetUsed === 'function' && race.anyWetUsed(c));
  const avail = ['S', 'M', 'H'].filter(s => !WK || !WK.sets || !WK.sets[c.d.id] || !WK.sets[c.d.id][s] || WK.sets[c.d.id][s].length); if (!avail.length) avail.push('M');
  const cur = c.tyre, wc = c.wear || 0, rc = rate(cur), oc = off(cur);
  // traffic: a stop on lap k rejoins among the cars that are then a pit loss behind; cost per car close by
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c);
  const gapAt = x => (typeof e2Gap === 'function' ? e2Gap(race, c, x) : 99);
  const traffic = ord.slice(i + 1, i + 8).filter(x => { const g = gapAt(x); return g > pit - 1.5 && g < pit + 1.5; }).length * E52_K.traffic * 3;
  // stint costs by length, once per call: fresh sets of each compound, and the set on the car now
  const CS = {}; avail.forEach(x => { const o = off(x), r = rate(x), A = [0]; let t = 0, w = 0; for (let j = 0; j < left; j++) { t += w >= 0.88 ? 1e9 : o + e52Deg(S, w); w += r; A.push(t); } CS[x] = A; });
  const F = [0]; { let t = 0, w = wc; for (let j = 0; j < left; j++) { t += w >= 0.88 ? 1e9 : oc + e52Deg(S, w); w += rc; F.push(t); } }
  let best = { t: 1e12, stops: 0, next: left, comps: [] };
  let bestNow = { t: 1e12 };
  if (!need2 && F[left] < 1e9) best = { t: F[left], stops: 0, next: left, comps: [] };
  const maxK = Math.min(left - 1, Math.ceil((0.9 - wc) / rc));
  for (let n = 1; n <= 3; n++) {
    for (let k = 0; k <= maxK; k++) {
      if (F[k] >= 1e9) break;
      const rest = left - k, per = rest / n; let t = F[k] + (k === 0 ? pitNow : pit) + (n - 1) * pit + (k <= 1 ? traffic : 0); const comps = []; let ok = true;
      for (let q = 0; q < n; q++) { const len = Math.round(per * (q + 1)) - Math.round(per * q); let bt = 1e12, bc = null; avail.forEach(x => { const v = CS[x][len]; if (v < bt) { bt = v; bc = x; } }); if (bt >= 1e9) { ok = false; break; } t += bt; comps.push(bc); }
      if (!ok) continue;
      if (need2 && !comps.some(x => x !== cur) && !comps.some((x, j) => j > 0 && x !== comps[0])) t += 30; // must use a second compound
      if (k === 0) { if (t < bestNow.t) bestNow = { t, stops: n, next: 0, comps }; } else if (t < best.t) best = { t, stops: n, next: k, comps };
    }
  }
  if (bestNow.t + E52_K.margin < best.t) best = bestNow; // box now only when it is clearly the best
  // a rival just behind has pitted for fresh tyres: covering him now is worth a little
  const b = ord[i + 1]; if (best.stops && best.next <= 3 && b && b.age <= 1 && b.stops > (c.e52bs || 0) && gapAt(b) < 3) { best.next = 0; best.why = 'cover'; }
  return best;
}
function e52On(race) { return e52core('e52Strat') && race && race.e2 && race.e2.std && !race.refuel && !race.sprint && !race.endu && !race.ar && !race.cw && !race.cc && !race.elimr && race.wet < 0.12; }
Race.prototype.aiPit = (function (prev) { return function (c) {
  const def = prev.apply(this, arguments);
  try {
    if (!e52On(this) || !c.auto || !'SMH'.includes(c.tyre)) return def;
    if (def && !'SMH'.includes(def)) return def; // weather calls stay with the weather models
    if (c.pitReq) return def;
    if (c.e52at !== c.laps || this.sc !== c.e52sc) { c.e52p = e52Plan(this, c); c.e52at = c.laps; c.e52sc = this.sc; }
    const P = c.e52p; if (!P) return def;
    if (P.next === 0 && P.stops > 0 && this.laps - c.laps > 2) return (P.comps && P.comps[0]) || this.slick(c, this.laps - c.laps);
    if (c.wear > 0.86) return this.slick(c, this.laps - c.laps); // never into puncture territory
    return null;
  } catch (e) { return def; }
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { c.e52bs = c.stops; c.e52at = -1; });
// your engineer's advice when you call your own stops
hxChain('onLap', (race, c) => {
  try {
    if (!e52On(race) || !c.player || c.auto || c.out || c.finished || race.G !== G || typeof radio !== 'function') return;
    const P = e52Plan(race, c); c.e52p = P; if (!P || !P.stops || P.next > 0 || (c.e52adv && c.laps - c.e52adv < 4)) return; c.e52adv = c.laps;
    radio(race, c, `Box now — best plan from here: ${P.stops} more stop${P.stops > 1 ? 's' : ''} on ${P.comps.map(x => TYRES[x].name.toLowerCase()).join(', then ')}${P.why === 'cover' ? ' (covering the car behind)' : ''}.`, [['Box', 'box'], ['Stay out', 'e51stay']]);
  } catch (e) { }
});
// the rivals' likely plans card reads the strategist directly once the race is set up
function e52PlanText(P, c) { if (!P) return '—'; return P.stops ? `${P.stops} stop${P.stops > 1 ? 's' : ''}, first in ${P.next} laps (${P.comps.map(x => TYRES[x].name[0]).join('-')})` : 'no more stops'; }
if (typeof e18RivalCard === 'function') e18RivalCard = (function (prev) { return function () {
  try { if (e52core('e52Strat') && WK && WK.stage === 'grid' && typeof Race === 'function' && G && !G.spectator) { const h = prev.apply(this, arguments); return h.replace(/<\/div>$/, `<div class="small mut" style="margin-top:4px">From 5.2 the same strategist runs every car, so these are its plans.</div></div>`); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(e18RivalCard);

// ================= WEATHER AND TRACK =================
// rain cell: how much harder it rains on part of the lap, where that part is (lap fraction) and how fast it moves
hxChain('raceInit', race => {
  try {
    if (!e52core('e52Wx')) return;
    const r = e9Mulberry(e9HashU((race.e9seed || 1) + ':wx52')), wind = { dir: r() * Math.PI * 2, v: Math.pow(r(), 1.6) * 9 };
    race.e52 = { wind, cell: { pos: r(), amp: 0.5 + r() * 0.4, spd: (0.002 + r() * 0.006) * (1 + wind.v / 6) * (r() < 0.5 ? 1 : -1) }, wetPrev: race.wet, drying: 0, rubT: null };
    // wind along each piece of the lap, from the circuit's headings (+ = headwind), centred so the lap time stays put
    const g = trackGeometry(race.track), N = E5_N, H = []; for (let j = 0; j < N; j++) { const hd = pointAt(g, j / N)[2]; H.push(Math.cos(hd - wind.dir)); }
    const T = race.e5 && race.e5.T, sw = j => T && T.R ? (T.R[j] > 400 ? 1 : 0) : 1; let s = 0, n = 0; for (let j = 0; j < N; j++) if (sw(j)) { s += H[j]; n++; }
    const m = n ? s / n : 0; race.e52.head = H.map((h, j) => sw(j) ? (h - m) * wind.v : 0);
  } catch (e) { race.e52 = null; }
});
function e52LocalWet(race, frac) { const W = race.e52; if (!W || race.wet < 0.03) return race.wet; const d = Math.cos(2 * Math.PI * (frac - W.cell.pos)); return clamp(race.wet * (1 + W.cell.amp * d), 0, 1); }
hxChain('onLap', (race, c) => { // once a lap (on the leader): move the shower, track the drying, link rubber to temperature
  try {
    const W = race.e52; if (!W || !race.started) return; const ord = race._ord || race.order(); if (ord[0] !== c) return;
    W.cell.pos = (W.cell.pos + W.cell.spd * (race.track.km || 5) + 1) % 1;
    W.drying = race.wet < W.wetPrev - 0.005 && race.wet < 0.5 ? Math.min(1, W.drying + 0.25) : Math.max(0, W.drying - 0.15); W.wetPrev = race.wet;
    const E = race.e2; if (E && E.rub != null) { const tt = race.e13tt || (race.e3 && race.e3.tT) || 35; if (W.rubT != null && E.rub > W.rubT) { const k = tt > 48 ? 0.6 : tt < 22 ? 0.75 : 1; E.rub = W.rubT + (E.rub - W.rubT) * k; } W.rubT = E.rub; }
  } catch (e) { }
});
{ const prev = XPH.speedMul; XPH.speedMul = function (race, c, dt) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1;
  try {
    const W = race.e52; if (!W || race.sc) return m; const N = E5_N, j = typeof e5Idx === 'function' ? e5Idx(race, c) : 0;
    if (race.wet >= 0.03) { const lw = e52LocalWet(race, j / N) - race.wet; m *= 'SMH'.includes(c.tyre) ? 1 - 0.25 * lw : 1 + 0.08 * lw * (c.tyre === 'I' ? 1 : 0.5); }
    if (W.head && W.head[j]) m *= 1 - 0.0022 * W.head[j];
  } catch (e) { }
  return m;
}; }
// drying line: off the dry line the track is wetter, so pulling out to pass costs more (used by the 5.0 passing decision)
function e52OffPen(race, Ls) { const W = race.e52; if (!W || !W.drying || race.wet < 0.04 || race.wet > 0.6) return 0; return W.drying * race.wet * 1.6 * Ls * 0.12; }
// a gusty day unsettles drivers: more mistakes under pressure
if (typeof E51_K !== 'undefined') hxChain('onLap', (race, c) => { try { const W = race.e52; if (!W || c !== (race._ord || race.order())[0]) return; race.e52gust = 1 + Math.max(0, W.wind.v - 4) / 8; } catch (e) { } });

// ================= ENGINE MILEAGE MANAGEMENT =================
const E52_MILE = { save: { n: 'Save', lt: 0.15, w: 0.75 }, std: { n: 'Normal', lt: 0, w: 1 }, push: { n: 'Push', lt: -0.1, w: 1.3 } };
function e52Mile(c) { if (typeof WK === 'undefined' || !WK || !c || !c.d) return 'std'; const v = WK.e52mile && WK.e52mile[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; try { return (typeof e51EngWear === 'function' ? e51EngWear(G, c.d.id) : 0) > 0.85 ? 'save' : 'std'; } catch (e) { return 'std'; } }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e52on('e52Mile') && typeof WK !== 'undefined' && WK && WK.track === track) lt += E52_MILE[e52Mile(c)].lt; } catch (e) { } return lt; }; })(lapTimeFor);
applyRaceResult = (function (prev) { return function (G0, race) {
  const before = {}; try { if (e52on('e52Mile') && race && !race.sprint && race.cars) race.cars.forEach(c => { if (c.d) before[c.d.id] = e52Mile(c); }); } catch (e) { }
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Mile') && race && !race.sprint && race.cars) race.cars.forEach(c => { const k = before[c.d.id]; if (!k || k === 'std' || c.laps < 1) return; const f = (E52_MILE[k].w - 1) * clamp(c.laps / race.laps, 0, 1);
    if (G0.year >= 2014 && typeof puState === 'function' && G0.xp && G0.xp.pu && puRules(G0)) { const st = puState(G0, c.d.id); st.wear = Math.max(0, (st.wear || 0) + f / Math.max(1, puRules(G0).life)); }
    else if (typeof e51PU === 'function') { const pu = e51PU(G0, c.d.id); pu.eng.w = Math.max(0, pu.eng.w + f / Math.max(1, e51Life(G0, 'eng'))); } }); } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e52mile = el => { WK.e52mile = WK.e52mile || {}; WK.e52mile[el.dataset.d] = el.dataset.v; render(); };

// ================= PENALTY TACTICS =================
// passing at each coming circuit, from its overtaking spots in the lap simulation: where a grid penalty hurts least
function e52PassEase(G0, track) { try { const T = e5Track(track), r = e5Lap(T, e5EraCar(G0.year)), sp = e5Spots(T, r.v); return sp.reduce((a, b) => a + b, 0) / T.N; } catch (e) { return 0; } }
function e52TakeAt(G0) { return G0.e52take && G0.e52take.y === G0.year ? G0.e52take : (G0.e52take = { y: G0.year, d: {} }); }
A.e52take = el => { const T = e52TakeAt(G); T.d[el.dataset.d] = +el.dataset.v; news(G, `🔧 New engine planned for ${G.drivers[el.dataset.d].name} at round ${+el.dataset.v + 1}.`); autosave(); render(); };
function e52PenCard() {
  if (!e52on('e52PenT') || !G || !G.player || typeof e51Fit !== 'function') return '';
  const nx = (G.cal || []).slice(G.round, G.round + 6).map((id, k) => ({ r: G.round + k, t: TRACK_BY_ID[id] })).filter(x => x.t); if (!nx.length) return '';
  const E = nx.map(x => ({ ...x, e: e52PassEase(G, x.t) })), mx = Math.max(...E.map(x => x.e), 0.001), ds = Object.values(G.drivers).filter(d => d.team === G.player), T = e52TakeAt(G);
  return `<div class="card"><h3>🧮 Penalty tactics</h3><div class="small mut">Passing at the coming circuits (from their overtaking spots). Take a new engine and its grid penalty where passing is easiest.</div>${E.map(x => `<div class="row small"><span class="sp">R${x.r + 1} ${esc(x.t.short || x.t.name)}</span><span class="bar" style="width:80px;display:inline-block"><i style="width:${Math.round(x.e / mx * 100)}%"></i></span>${ds.map(d => `<button class="sm ${T.d[d.id] === x.r ? 'on' : ''}" data-a="e52take" data-d="${d.id}" data-v="${x.r}">${esc(d.code)}</button>`).join('')}</div>`).join('')}</div>`;
}
// fitting at the planned round, and computer teams picking the easiest circuit of the next three when an engine is nearly done
{ const _st = A.startrace; A.startrace = function () {
  try { if (e52on('e52PenT') && WK && WK.stage === 'grid' && !WK.sprint && !WK.e52pt && typeof e51Fit === 'function') { WK.e52pt = 1; const T = e52TakeAt(G);
    (WK.grid || []).forEach(e => { if (!e.d) return; const mine = e.t && e.t.id === G.player;
      if (mine && T.d[e.d.id] === G.round) { delete T.d[e.d.id]; if (G.year >= 2014 && typeof puState === 'function' && puRules(G)) { const st = puState(G, e.d.id); st.units++; st.wear = 0; if (st.units > puRules(G).limit) applyGridPenalty(e, 10, 'new power unit (planned)'); } else e51Fit(G, e, 'eng', 'new engine (planned)'); }
      if (!mine && G.year >= 2009) { const w = typeof e51EngWear === 'function' ? e51EngWear(G, e.d.id) : 0; if (w > 0.8) { const here = e52PassEase(G, WK.track), nxt = (G.cal || []).slice(G.round + 1, G.round + 3).map(id => TRACK_BY_ID[id]).filter(Boolean).map(t => e52PassEase(G, t));
        if (!nxt.length || here >= Math.max(...nxt)) { if (G.year >= 2014 && typeof puState === 'function' && puRules(G)) { const st = puState(G, e.d.id); st.units++; st.wear = 0; if (st.units > puRules(G).limit) applyGridPenalty(e, 10, 'new power unit'); } else e51Fit(G, e, 'eng', 'new engine'); } } } }); } } catch (er) { }
  return _st.apply(this, arguments);
}; }

// ================= FUEL TARGETS ON THE RADIO =================
// in fuel-limited races the engineer gives a target every five laps; how well the driver hits it depends on his consistency
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Fuel') || !race.e51fuel || c.out || c.finished) return; const X = e9C(c); if (!X.e51f || !X.kgLap) return;
    const left = race.laps - c.laps; if (left < 2) return;
    if (c.player && race.G === G && typeof radio === 'function' && c.laps % 5 === 0) {
      const tgt = X.fuel / left, lc = Math.max(0, Math.round((X.kgLap - tgt) / X.kgLap * 2500)); c.e52ft = tgt;
      radio(race, c, lc > 0 ? `Fuel target ${tgt.toFixed(2)} kg a lap — lift and coast about ${lc} m into the big stops.` : `Fuel target ${tgt.toFixed(2)} kg a lap — we're fine, no lift and coast needed.`, lc > 0 ? [['Copy', 'e51stay'], ['Push instead', 'e2push']] : null);
    }
    if (c.e52ft && c.mode === 'save') { const dev = (100 - (c.d.cons || 80)) / 20 * 0.02 * (Math.random() * 2 - 1); X.fuel -= X.kgLap * dev; } // hitting the target, more or less well
  } catch (e) { }
});

// ================= BRAKE TEMPERATURES =================
// the heaviest braking zone of the lap: temperature from its energy, the ducts, the air and following another car;
// above 1000 °C the pads glaze (slower) and wear fast; past 1150 °C the brakes may fail
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Brk') || c.out || c.finished || typeof e51BrkSev !== 'function') return;
    const sev = e51BrkSev(race.G, race.track), duct = typeof e51Brk === 'function' ? e51Brk(c) : 'std', air = race.e3 ? race.e3.air : 22;
    const ord = race._ord || race.order(), i = ord.indexOf(c), a = ord[i - 1], close = a && typeof e2Gap === 'function' && e2Gap(race, a, c) < 1.2 ? 1 : 0;
    const tgt = 520 + sev * 380 + (air - 22) * 4 + close * 70 + (c.mode === 'push' ? 30 : c.mode === 'save' ? -40 : 0) + (duct === 'small' ? 110 : duct === 'large' ? -90 : 0) - (race.wet > 0.2 ? 150 : 0);
    c.e52bt = c.e52bt == null ? tgt : c.e52bt * 0.6 + tgt * 0.4; c.e52bw = (c.e52bw || 0) + Math.max(0, c.e52bt - 900) / 4000;
    if (c.e52bt > 1000 && !c.e52glz) { c.e52glz = 1; if (c.player || c.fav) race.msg(`🔥 ${c.d.code}: brakes at ${Math.round(c.e52bt)} °C — the pads are glazing`, c.player); }
    if (c.e52bt < 960) c.e52glz = 0;
  } catch (e) { }
});
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { let v = prev ? prev.apply(this, arguments) || 0 : 0; if (c.e52glz) v += 0.25 + Math.min(0.6, (c.e52bw || 0) * 0.5); return v; }; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; if (!e52on('e52Brk') || c.e52bt == null) return m; return m * (c.e52bt > 1150 ? 1.6 : 1) * (1 + Math.min(0.5, (c.e52bw || 0) * 0.3)); }; }

// ================= STAFF CONTRACTS =================
// engineers and staff have contracts (years left) and salaries; staff out of contract may leave at the season's end unless
// renewed (the renewal asks a raise); rivals can poach anyone in the last year
function e52Contract(o, key) { if (o.yrs == null) { o.yrs = 1 + Math.floor(e52R(key + ':yrs') * 3); } if (o.sal == null) o.sal = +(o.salary || (0.4 + (o.r || o.rating || 70) / 80)).toFixed(2); return o; }
function e52StaffList(G0) {
  const L = []; if (typeof ensureXP === 'function') ensureXP(G0);
  if (G0.xp && G0.xp.staff) Object.entries(G0.xp.staff).forEach(([k, s]) => { if (s) L.push({ kind: 'staff', key: k, o: e52Contract(s, 'st:' + k + ':' + s.name), title: (XP_ROLES[k] || {}).name || k, name: s.name }); });
  if (typeof e6Eng === 'function') Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => { const E = e6Eng(G0, d); L.push({ kind: 'eng', key: d.id, o: e52Contract(E, 'eng:' + E.name), title: `Race engineer (${d.code})`, name: E.name }); });
  return L;
}
A.e52renew = el => { const x = e52StaffList(G).find(s => s.kind === el.dataset.k && s.key === el.dataset.v); if (!x) return; x.o.yrs += 2; x.o.sal = +(x.o.sal * 1.15).toFixed(2); x.o.poach = 0; news(G, `✍️ ${x.name} signs for two more years (${fmtM(x.o.sal)} a season).`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Staff') && G0.player && race && !race.sprint) { const me = G0.teams[G0.player], L = e52StaffList(G0), n = Math.max(1, (G0.cal || []).length);
    if (me) me.money -= L.reduce((a, s) => a + s.o.sal, 0) / n * 0.25; // a share of the payroll the team budget didn't already count
    L.forEach(s => { if (s.o.yrs <= 1 && !s.o.poach && e52R('poach:' + s.name + ':' + G0.year + ':' + G0.round) < 0.02 * ((s.o.r || s.o.rating || 70) / 75)) { s.o.poach = G0.year; news(G0, `📨 A rival team has approached ${s.name} (${s.title}) — renew the contract or lose them at the end of the season.`); } }); } } catch (e) { }
  return out;
}; })(applyRaceResult);
endSeason = (function (prev) { return function (G0) {
  try { if (e52on('e52Staff') && G0 && G0.player) e52StaffList(G0).forEach(s => { s.o.yrs--; if (s.o.yrs <= 0 && (s.o.poach || e52R('leave:' + s.name + ':' + G0.year) < 0.4)) { if (s.kind === 'staff') G0.xp.staff[s.key] = makeStaff(s.key, 65 + e52R('rep:' + s.key + G0.year) * 15); else delete G0.e6eng[s.key]; news(G0, `👋 ${s.name} leaves at the end of the contract.`); } else if (s.o.yrs <= 0) s.o.yrs = 1; }); } catch (e) { }
  return prev.apply(this, arguments);
}; })(endSeason);
function e52StaffCard() {
  if (!e52on('e52Staff') || !G || !G.player) return ''; const L = e52StaffList(G); if (!L.length) return '';
  return `<div class="card"><h3>📝 Staff contracts</h3>${L.map(s => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.title)}: ${esc(s.name)} · ${s.o.yrs} yr${s.o.yrs === 1 ? '' : 's'} left · ${fmtM(s.o.sal)}/season${s.o.poach ? ' · <b class="warn">approached by a rival</b>' : ''}</span>${s.o.yrs <= 1 ? `<button class="sm" data-a="e52renew" data-k="${s.kind}" data-v="${s.key}">Renew (+15%)</button>` : ''}</div>`).join('')}<div class="small mut" style="margin-top:4px">Out-of-contract staff may leave at the end of the season. Anyone in the last year can be poached.</div></div>`;
}

// ================= COMPOSURE COACHING =================
// a mental coach for a driver: composure rises about half a point a race, up to 10 points, at a cost per race
A.e52coach = el => { const d = G.drivers[el.dataset.d]; d.e52coach = !d.e52coach; news(G, d.e52coach ? `🧠 ${d.name} starts work with a performance coach.` : `🧠 ${d.name} stops the coaching.`); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e52on('e52Coach') && race && !race.sprint && G0.player) { const me = G0.teams[G0.player];
  Object.values(G0.drivers).filter(d => d.team === G0.player && d.e52coach).forEach(d => { d.e52comp = Math.min(10, (d.e52comp || 0) + 0.5); if (me) me.money -= 0.05; }); } } catch (e) { } return out; }; })(applyRaceResult);
if (typeof e51Skills === 'function') e51Skills = (function (prev) { return function (d) { const s = prev.apply(this, arguments); if (s && d && d.e52comp && e52on('e52Coach')) s.comp = Math.min(99, s.comp + d.e52comp); return s; }; })(e51Skills);
function e52CoachCard() {
  if (!e52on('e52Coach') || !G || !G.player || typeof e51Skills !== 'function') return ''; const ds = Object.values(G.drivers).filter(d => d.team === G.player);
  return `<div class="card"><h3>🧠 Composure coaching</h3><div class="small mut">Composure decides how often a driver cracks in a close fight. A coach adds about half a point a race (up to 10), for ${fmtM(0.05)} a race.</div>${ds.map(d => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(d.name)} · composure ${Math.round(e51Skills(d).comp)}${d.e52comp ? ` (+${d.e52comp.toFixed(1)} coached)` : ''}</span><button class="sm ${d.e52coach ? 'on' : ''}" data-a="e52coach" data-d="${d.id}">${d.e52coach ? 'Coaching' : 'Hire coach'}</button></div>`).join('')}</div>`;
}

// ================= MISTAKE REPLAYS =================
hxChain('onLap', (race, c) => { try { if (!e52on('e52Rep') || typeof clipLater !== 'function') return; if ((c.e51mn || 0) > (c.e52mr || 0)) { c.e52mr = c.e51mn; const ord = race._ord || race.order(); if (c.player || c.fav || ord.indexOf(c) < 6) clipLater(race, `⚠️ ${c.d.code} mistake under pressure`); } } catch (e) { } });

// ================= PRESS CONFERENCES =================
// after a race with a podium, a win or a big incident for your team, the press wants answers
const E52_ANS = { humble: { n: 'Credit the team', f: 1, m: 1 }, bold: { n: 'Talk up the title', f: 2, m: 2, risk: 1 }, deflect: { n: 'Blame bad luck / the stewards', f: -1, m: 1 } };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (e52on('e52Press') && race && !race.sprint && G0.player && race.result) { const mine = race.result.filter(r => r.c && r.c.t && r.c.t.id === G0.player), top = mine.length ? race.result.indexOf(mine[0]) : 99, dnf = mine.some(r => r.c.out);
    if (top < 3 || dnf) G0.e52press = { r: G0.round, y: G0.year, top, dnf, q: top === 0 ? 'A win! Is this the start of a title charge?' : top < 3 ? 'A podium today — can you fight for wins?' : 'A difficult day. What went wrong?' }; } } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e52press = el => { const P = G.e52press, a = E52_ANS[el.dataset.v]; if (!P || !a) return; let f = a.f; if (a.risk && P.top > 0) f = -2; // big words without the results backfire
  if (typeof e18Media === 'function') e18Media(G, `📰 ${a.n === 'Credit the team' ? '"It was the team" — a modest answer after the race' : a.n === 'Talk up the title' ? '"We can win this" — bold words from the team' : '"Not our fault" — the team points elsewhere'}`, f, a.m - 1);
  G.e52press = null; autosave(); render(); };
function e52PressCard() { if (!e52on('e52Press') || !G || !G.e52press || G.e52press.y !== G.year) return ''; const P = G.e52press;
  return `<div class="card"><h3>🎤 Press conference</h3><div class="small">${esc(P.q)}</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${Object.entries(E52_ANS).map(([k, a]) => `<button class="sm" data-a="e52press" data-v="${k}">${a.n}</button>`).join('')}</div><div class="small mut" style="margin-top:4px">Answers move fan support and team morale; bold words without results backfire.</div></div>`; }

// ================= DECOY PIT BOARDS =================
// teams sometimes hang out a misleading IN board for rivals to read; you can do the same. In the pit board era the
// strategist reads the boards of the car ahead, and may pit to cover an IN it sees
let E52_DEC = {};
function e52Board(c) { // what a rival reads on this car's board
  if (c.player) return E52_DEC[c.d.id] && E52_DEC[c.d.id].lap >= c.laps - 1 ? 'IN' : null;
  return e52R(c.d.id + ':decoy:' + c.laps) < 0.08 ? 'IN' : null;
}
A.e52decoy = el => { E52_DEC[el.dataset.d] = { lap: RACE ? (RACE.cars.find(x => x.d.id === el.dataset.d) || {}).laps || 0 : 0 }; if (RACE) RACE.msg(`📋 Decoy board: IN shown for ${el.dataset.d.split('-').pop().toUpperCase()} — but he stays out`, false); };
hxChain('onLap', (race, c) => {
  try {
    if (!e52on('e52Decoy') || c.player || !c.auto || c.out || c.finished || typeof e15RadioMode !== 'function' || e15RadioMode(race.G.year) !== 'board') return;
    const ord = race._ord || race.order(), i = ord.indexOf(c), a = ord[i - 1]; if (!a || !a.player || typeof e2Gap !== 'function' || e2Gap(race, a, c) > 4) return;
    if (e52Board(a) === 'IN' && (c.wear || 0) > 0.35 && race.laps - c.laps > 6 && e52R(c.d.id + ':react:' + c.laps) < 0.3) { c.pitReq = race.slick(c, race.laps - c.laps) || c.tyre; if (a.player) race.msg(`📋 ${c.d.code} saw your IN board and pits to cover`, true); }
  } catch (e) { }
});
if (typeof e51RivalBoards === 'function') e51RivalBoards = (function (prev) { return function () { let h = prev.apply(this, arguments); try { if (h && e52on('e52Decoy') && RACE) { const me = RACE.cars.filter(c => c.player && !c.out && !c.finished);
  h += `<div class="row small" style="gap:4px;margin-top:4px">${me.map(c => `<button class="sm" data-a="e52decoy" data-d="${c.d.id}" title="Show IN without pitting">Decoy IN (${esc(c.d.code)})</button>`).join('')}</div>`;
  RACE.cars.forEach(c => { if (!c.player && e52Board(c) === 'IN') h = h.replace(new RegExp(`(${c.d.code} board<br>P\\d+<br>[^<]*<br>)(OK|EZ|GO)`), '$1IN'); }); } } catch (e) { } return h; }; })(e51RivalBoards);

// ================= CUSTOM PENALTY TABLES =================
function e52PenOv(G0) { return G0.e52pen || (G0.e52pen = {}); }
if (typeof e51Guide === 'function') e51Guide = (function (prev) { return function (S, v, sec) {
  if (!e52on('e52Pen') || !S || !S.G || !v || v.fixed != null || typeof E51_GUIDE === 'undefined') return prev.apply(this, arguments);
  const g = E51_GUIDE.find(x => x[0].test(v.why || '')), ov = g && e52PenOv(S.G)[g[1]]; if (ov == null) return prev.apply(this, arguments);
  return Math.random() < 0.75 ? ov : sec;
}; })(e51Guide);
A.e52pen = el => { const O = e52PenOv(G), g = E51_GUIDE[+el.dataset.i], cur = O[g[1]] != null ? O[g[1]] : g[2][e51Era(G.year)], steps = [0, 5, 10, 15, 20, 30]; let k = steps.indexOf(cur); if (k < 0) k = 0; k = clamp(k + +el.dataset.v, 0, steps.length - 1); O[g[1]] = steps[k]; autosave(); render(); };
A.e52penreset = () => { G.e52pen = {}; autosave(); render(); };
if (typeof e51GuideCard === 'function') e51GuideCard = (function (prev) { return function () {
  if (!e52on('e52Pen') || !G) return prev.apply(this, arguments); const i = e51Era(G.year), O = e52PenOv(G);
  return `<div class="card"><h3>⚖️ Penalty guidelines (${G.year})</h3><div class="small mut">Where the stewards start; earlier decisions this season can move them. Edit them for your own rule set.</div>${E51_GUIDE.map((g, k) => { const v = O[g[1]] != null ? O[g[1]] : g[2][i]; return `<div class="row small"><span class="sp">${g[1]}${O[g[1]] != null ? ' <span class="mut">(custom)</span>' : ''}</span><button class="sm" data-a="e52pen" data-i="${k}" data-v="-1">−</button><b style="min-width:58px;text-align:center">${v ? v + ' s' : 'none'}</b><button class="sm" data-a="e52pen" data-i="${k}" data-v="1">+</button></div>`; }).join('')}${Object.keys(O).length ? '<button class="sm" data-a="e52penreset" style="margin-top:4px">Back to the era guidelines</button>' : ''}</div>`;
}; })(e51GuideCard);

// ================= CARDS AND BUTTONS =================
if (typeof e8AimBtns === 'function') e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e52on('e52Mile') || !WK || !e.t || e.t.id !== G.player) return h; const v = e52Mile(e);
  return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Engine:</span>${Object.entries(E52_MILE).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e52mile" data-d="${e.d.id}" data-v="${k}" title="${x.lt > 0 ? '+' : ''}${x.lt}s a lap; engine wear ×${x.w}">${x.n}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') { const k = e52PenCard() + e52StaffCard() + e52CoachCard(); if (k) return h.replace(/<\/div>\s*$/, k + '</div>'); } } catch (e) { } return h; }; })(hqCar);
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') return e52PressCard() + h; } catch (e) { } return h; }; })(hqHome);
if (typeof E14_OK !== 'undefined') ['e52mile', 'e52take', 'e52renew', 'e52coach', 'e52press', 'e52decoy', 'e52pen', 'e52penreset'].forEach(k => E14_OK.add(k));
