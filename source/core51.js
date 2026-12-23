// ===================== RACE ENGINE 5.1 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 5.1". The three core models need the 5.0 core switch on.
// Core models
//  · Driver model: one-lap pace and race pace are separate skills, and so are attack and defence; composure decides
//    how often a driver makes a mistake under pressure. Young drivers lean to one-lap speed, older ones to race pace.
//  · Reliability by part: engine, gearbox, hydraulics, electrics and brakes, each wearing with distance and heat. Engines
//    and gearboxes follow each era's allocation, with grid penalties when a team needs more.
//  · Fuel and energy: each era's fuel limit (the turbo limits of 1984–88, 100 kg from 2014, 110 kg from 2019) and teams
//    starting light, so lift and coast comes from the real fuel left. Running dry retires the car.
// Game engine
//  · Top-ten start tyre rule (2010–21) · Penalty guidelines · Save export and import · Brake cooling · Engineer careers
//  · Tyre history graphic · Specialist hiring · Media by era · Reading rival pit boards · Counter-strategy alerts

Object.assign(SIM_DEF, { e51Drv: true, e51Part: true, e51Fuel: true, e51Top10: true, e51Guide: true, e51File: true, e51Brk: true, e51Eng: true, e51TyreG: true, e51Hire: true, e51Media: true, e51Read: true, e51Alert: true });
SIM_UI.push(['Race engine 5.1', [
  ['e51Drv', 'Driver model (core)', 'bool'], ['e51Part', 'Reliability by part (core)', 'bool'], ['e51Fuel', 'Fuel and energy (core)', 'bool'],
  ['e51Top10', 'Top-ten start tyre rule', 'bool'], ['e51Guide', 'Penalty guidelines', 'bool'], ['e51File', 'Save export and import', 'bool'],
  ['e51Brk', 'Brake cooling', 'bool'], ['e51Eng', 'Engineer careers', 'bool'], ['e51TyreG', 'Tyre history graphic', 'bool'],
  ['e51Hire', 'Specialist hiring', 'bool'], ['e51Media', 'Media by era', 'bool'], ['e51Read', 'Reading rival pit boards', 'bool'], ['e51Alert', 'Counter-strategy alerts', 'bool']]]);
const e51on = k => { try { return !!simC(k); } catch (e) { return false; } };
const e51core = k => e51on(k) && typeof e50 === 'function' && e50();
const e51R = key => e9Mulberry(e9HashU('e51:' + key))();

// ================= DRIVER MODEL =================
// skills on the same 0–100 scale as the ratings: q (one lap), r (race pace), att, def, comp (composure). Seeded per
// driver, so they stay the same from season to season; the season-end development of the ratings still moves them.
function e51Skills(d) {
  if (!d) return null; const ag = d.age || 27;
  const oq = (e51R(d.id + ':q') - 0.5) * 3 + clamp((27 - ag) * 0.15, -1.2, 1.2); // young: one lap; older: race pace
  const oa = (e51R(d.id + ':a') - 0.5) * 8, craft = d.craft || 80, cons = d.cons || 80;
  return { q: d.pace + oq, r: d.pace - oq * 0.6, att: craft + oa, def: craft - oa, comp: clamp(cons + (e51R(d.id + ':c') - 0.5) * 24, 40, 99) };
}
const e51Att = d => { const s = e51core('e51Drv') && e51Skills(d); return s ? s.att : (d.craft || 80); };
const e51Def = d => { const s = e51core('e51Drv') && e51Skills(d); return s ? s.def : (d.craft || 80); };
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && c && c.d && track && e51core('e51Drv')) { const s = e51Skills(c.d); lt += (c.d.pace - (o.quali ? s.q : s.r)) * 0.0006 * (track.base || 90); } } catch (e) { }
  return lt;
}; })(lapTimeFor);
// mistakes under pressure: in a close fight near the front or late in the race
hxChain('onLap', race => {
  if (!e51core('e51Drv') || !race.started || race.sc || race.vsc || race.red || !race.e2 || !race.e2.std) return;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), left = race.laps - race.leaderLap;
  ord.forEach((c, i) => {
    if (c.pitT > 0 || c.e51m) return;
    const a = ord[i - 1], b = ord[i + 1], gA = a ? e2Gap(race, a, c) : 99, gB = b ? e2Gap(race, c, b) : 99;
    if (Math.min(gA, gB) > 1.0 || !(i < 6 || left <= 10)) return;
    const s = e51Skills(c.d), p = E51_K.err * Math.pow((100 - s.comp) / 30, 2) * (left <= 3 ? 1.6 : 1) * (race.e52gust || 1);
    if (Math.random() < p) { c.e51m = 0.8 + Math.random() * 1.7; c.e51mn = (c.e51mn || 0) + 1; if (c.player || c.fav || i < 3) race.msg(`⚠️ ${c.d.code} makes a mistake under pressure — runs wide (−${c.e51m.toFixed(1)}s)`, c.player || i < 3); }
  });
});
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { let v = prev ? prev.apply(this, arguments) || 0 : 0; if (c.e51m) { v += c.e51m; c.e51m = 0; } return v; }; }
const E51_K = { err: 0.003 };

// ================= RELIABILITY BY PART =================
// share of mechanical failures by part, and how each part's hazard grows with its wear
const E51_PART = { eng: { n: 'Engine', s: 0.38 }, gb: { n: 'Gearbox', s: 0.24 }, hyd: { n: 'Hydraulics', s: 0.16 }, ele: { n: 'Electrical', s: 0.14 }, brk: { n: 'Brakes', s: 0.08 } };
// races a unit is meant to last: engines (2014 on: the game's power-unit allocation) and gearboxes
function e51Life(G0, k) {
  const y = G0.year, n = Math.max(1, (G0.cal || []).length);
  if (k === 'eng') return y < 2004 ? 1 : y === 2004 ? 1 : y < 2009 ? 2 : y < 2014 ? n / 8 : (typeof puRules === 'function' && puRules(G0) ? puRules(G0).life : n / 4);
  if (k === 'gb') return y < 2008 ? 1 : y < 2015 ? 4 : y < 2022 ? 6 : n / 4;
  return 1;
}
function e51PU(G0, did) { const S = G0.e51pu && G0.e51pu.y === G0.year ? G0.e51pu : (G0.e51pu = { y: G0.year, d: {} }); return S.d[did] || (S.d[did] = { eng: { u: 1, w: 0 }, gb: { u: 1, w: 0 } }); }
function e51EngWear(G0, did) { if (G0.year >= 2014 && typeof puState === 'function' && G0.xp && G0.xp.pu && puRules(G0)) { try { return puState(G0, did).wear || 0; } catch (e) { } } return e51PU(G0, did).eng.w; }
// hazard factor of each part (1 = average): engines and gearboxes by unit wear, hydraulics and electrics by race distance
// and heat (electrics also in the wet), brakes by the circuit's braking and the ducts fitted
function e51Haz(race, c) {
  const G0 = race.G, pu = e51PU(G0, c.d.id), fr = clamp(c.laps / Math.max(1, race.laps), 0, 1), air = race.e3 ? race.e3.air : 22, heat = clamp((air - 22) / 15, -0.4, 1);
  const wf = w => 0.55 + 0.9 * Math.pow(clamp(w, 0, 1.6), 2);
  return { eng: wf(e51EngWear(G0, c.d.id) + fr / Math.max(1, e51Life(G0, 'eng'))) * (1 + 0.3 * heat), gb: wf(pu.gb.w + fr / Math.max(1, e51Life(G0, 'gb'))),
    hyd: (0.6 + 0.8 * fr) * (1 + 0.25 * heat), ele: (0.6 + 0.8 * fr) * (1 + 0.2 * heat) * (race.wet > 0.2 ? 1.6 : 1), brk: e51BrkHaz(race, c) };
}
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  const m = prev ? prev.apply(this, arguments) || 1 : 1; if (!e51core('e51Part')) return m;
  try { const H = e51Haz(race, c); let s = 0; for (const k in E51_PART) s += E51_PART[k].s * H[k]; c.e51h = H; return m * s; } catch (e) { return m; }
}; }
// a mechanical retirement names the part, picked by its share of the hazard
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  try {
    if (e51core('e51Part') && c && c.e51h && /^(Engine|Gearbox|Hydraulics|Electrical|Brakes|Mechanical|Transmission|Oil|Water|Fuel pressure|Suspension|Turbo|Clutch|Overheating)/i.test(String(why || ''))) {
      const H = c.e51h; let tot = 0; for (const k in E51_PART) tot += E51_PART[k].s * H[k]; let v = Math.random() * tot, pk = 'eng';
      for (const k in E51_PART) { v -= E51_PART[k].s * H[k]; if (v <= 0) { pk = k; break; } }
      why = E51_PART[pk].n; c.e51part = pk; if (pk === 'eng' || pk === 'gb') { const pu = e51PU(this.G, c.d.id); if (pk === 'gb' || this.G.year < 2014) pu[pk].w = Math.max(pu[pk].w, 1.2); }
    }
  } catch (e) { }
  return prev.call(this, c, why, flag);
}; })(Race.prototype.retire);
// after each race: unit wear; before each race: computer teams fit new units when theirs are used up (grid penalty
// once over the allocation); the Car page lets you do the same for your cars
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (e51core('e51Part') && race && !race.sprint && race.cars) race.cars.forEach(c => { if (!c.d || c.laps < 1) return; const pu = e51PU(G0, c.d.id), f = clamp(c.laps / Math.max(1, race.laps), 0, 1.2) * (race.e3 && race.e3.air > 30 ? 1.08 : 1);
      if (G0.year < 2014) pu.eng.w += f / Math.max(1, e51Life(G0, 'eng')); pu.gb.w += f / Math.max(1, e51Life(G0, 'gb')); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
const E51_ALLOC = y => y < 2009 ? null : y < 2014 ? 8 : null; // engines per season 2009–13 (from 2014 the game's PU allocation applies)
function e51Fit(G0, e, k, why) {
  const pu = e51PU(G0, e.d.id), u = pu[k], early = u.w < 0.98; u.u++; u.w = 0; const y = G0.year;
  // a unit that has done its races is replaced freely; changing one early (or going over the season's allocation) costs places
  let pen = 0; if (k === 'gb' && y >= 2008 && early) pen = 5; if (k === 'eng' && y >= 2004 && y < 2009 && early) pen = 10; if (k === 'eng' && E51_ALLOC(y) && u.u > E51_ALLOC(y)) pen = 10;
  if (pen && typeof applyGridPenalty === 'function') applyGridPenalty(e, pen, why || `new ${E51_PART[k].n.toLowerCase()}`);
  return pen;
}
function e51PreRace() {
  if (!e51core('e51Part') || !G || !WK || !WK.grid || WK.e51done || WK.sprint) return; WK.e51done = true;
  WK.grid.slice().forEach(e => { if (!e.d) return; const pu = e51PU(G, e.d.id), mine = e.t && e.t.id === G.player;
    ['gb', 'eng'].forEach(k => { if (k === 'eng' && G.year >= 2014) return; const life = e51Life(G, k); if (life <= 1) { pu[k].w = 0; return; } // a new unit every race
      if (!mine && pu[k].w >= 0.98) e51Fit(G, e, k, `${E51_PART[k].n.toLowerCase()} change`); }); });
}
{ const _st = A.startrace; A.startrace = function () { try { if (WK && WK.stage === 'grid') e51PreRace(); } catch (e) { } return _st.apply(this, arguments); }; }
A.e51fit = el => { const e = (WK && WK.grid || []).find(x => x.d.id === el.dataset.d) || { d: G.drivers[el.dataset.d], t: G.teams[G.player] }; const pen = e51Fit(G, e, el.dataset.v, 'new ' + E51_PART[el.dataset.v].n.toLowerCase()); toast(pen ? `New ${E51_PART[el.dataset.v].n.toLowerCase()} fitted: ${pen}-place grid penalty` : 'New unit fitted'); autosave(); render(); };
function e51PartCard() {
  if (!e51core('e51Part') || !G || !G.player) return '';
  const ds = Object.values(G.drivers).filter(d => d.team === G.player); if (!ds.length) return '';
  const row = (d, k) => { const pu = e51PU(G, d.id), life = e51Life(G, k), w = k === 'eng' ? e51EngWear(G, d.id) : pu[k].w; if (life <= 1) return `<span class="mut">${E51_PART[k].n}: new every race</span>`; return `${E51_PART[k].n} ${Math.round(w * 100)}% used (unit ${pu[k].u}${k === 'eng' && E51_ALLOC(G.year) ? ' of ' + E51_ALLOC(G.year) : ''}) ${k === 'eng' && G.year >= 2014 ? '' : `<button class="sm" data-a="e51fit" data-d="${d.id}" data-v="${k}">Fit new</button>`}`; };
  return `<div class="card"><h3>⚙️ Parts</h3><div class="small mut">Worn engines and gearboxes fail more often. Hydraulics and electrics are rebuilt every race; heat and rain wear them. ${G.year >= 2014 ? 'Engines follow the power-unit allocation.' : ''}</div>${ds.map(d => `<div class="small" style="margin-top:4px"><b>${esc(d.name)}</b><br>${row(d, 'eng')}<br>${row(d, 'gb')}</div>`).join('')}</div>`;
}

// ================= FUEL AND ENERGY =================
// how much lighter than the full race distance cars start: the fuel limit of the era (turbo limits 1984–88; 100 kg from
// 2014; 110 kg from 2019) plus, from 2014, starting a little light on purpose
const E51_SHORT = y => y >= 1984 && y <= 1984 ? 0.02 : y >= 1985 && y <= 1987 ? 0.04 : y === 1988 ? 0.05 : y >= 2014 && y <= 2018 ? 0.025 : y >= 2019 && y <= 2025 ? 0.015 : 0;
hxChain('raceInit', race => {
  try {
    if (!e51core('e51Fuel') || race.refuel || race.sprint || !race.e2 || !race.e2.std || typeof e9C !== 'function') return;
    const s = E51_SHORT(race.G.year); if (!s) return;
    race.cars.forEach(c => { const X = e9C(c); if (!X.kgLap) return; X.fuel = X.kgLap * race.laps * (1 - s * (0.7 + 0.6 * e51R(c.d.id + ':fuel:' + race.G.round))); X.e51f = 1; });
    race.e51fuel = s;
  } catch (e) { }
});
// the fuel margin the driver works to (laps of fuel left over at the flag) comes from the kilograms in the tank
hxChain('onLap', (race, c) => {
  try {
    if (!race.e51fuel || !c.e2 || c.out || c.finished) return; const X = e9C(c); if (!X.e51f) return;
    const left = race.laps - c.laps; c.e2.fuel = X.fuel / X.kgLap - left;
    if (X.fuel <= 0 && left > 0) race.retire(c, 'Out of fuel', null);
  } catch (e) { }
});

// ================= TOP-TEN START TYRE RULE =================
// 2010–13: the top ten start on the tyres they set their Q3 time on; 2014–21: their Q2 time
{ const prev = XPH.qualiSetPenalty; if (typeof prev === 'function') XPH.qualiSetPenalty = (e, wet) => {
  const r = prev(e, wet);
  try { const y = G.year, st = typeof E18_QST === 'string' ? (E18_QST.match(/^Q([123])/) || [])[1] : null; if (e51on('e51Top10') && y >= 2010 && y <= 2021 && st && wet <= 0.25 && WK) {
    const want = y <= 2013 ? '3' : '2'; if (st === want) { const P = typeof e14Pair === 'function' ? e14Pair(WK.track, y) : null; const q2 = (WK.e51q2c && WK.e51q2c[e.d.id]) || e51Q2Pick(e, P); (WK.e51q2 = WK.e51q2 || {})[e.d.id] = { t: q2, w: 0.08 + r / 3 }; } } } catch (er) { }
  return r;
}; }
function e51Q2Pick(e, P) { const hard = P ? P[P.length - 1] : 'M', soft = P ? P[0] : 'S'; if (!G || !e.t) return soft; if (e.t.id === G.player) return soft;
  try { const S = e5Scores(G, WK.track), rk = Object.values(S).filter(x => x && x.model > S[e.t.id].model).length; return rk < 2 && hard !== soft ? hard : soft; } catch (er) { return soft; } } // the two fastest teams try the harder tyre
A.e51q2 = el => { WK.e51q2c = WK.e51q2c || {}; WK.e51q2c[el.dataset.d] = el.dataset.v; render(); };
hxChain('raceInit', race => {
  try {
    const y = race.G.year; if (!e51on('e51Top10') || y < 2010 || y > 2021 || race.sprint || race.wet >= 0.2 || !WK || !WK.e51q2) return;
    race.cars.forEach(c => { const q = WK.e51q2[c.d.id]; if (c.grid > 10 || !q || !'SMH'.includes(q.t)) return; c.tyre = q.t; c.wear = Math.max(c.wear || 0, q.w); c.e51t10 = 1; });
    race.msg(`🛞 Top ten start on the tyres of their ${y <= 2013 ? 'Q3' : 'Q2'} times`, false);
  } catch (e) { }
});

// ================= PENALTY GUIDELINES =================
// the standard penalty the stewards start from, by offence and era (then the 4.9 precedent can move it)
const E51_GUIDE = [
  [/COLLISION/i, 'Causing a collision', [0, 10, 5]], [/TRACK LIMITS|LEAVING THE TRACK/i, 'Leaving the track and gaining an advantage', [0, 5, 5]],
  [/UNSAFE RELEASE/i, 'Unsafe release', [0, 10, 5]], [/SPEEDING/i, 'Pit lane speeding', [0, 10, 5]], [/BLUE FLAG/i, 'Ignoring blue flags', [0, 10, 5]],
  [/PIT EXIT/i, 'Crossing the pit exit line', [0, 5, 5]], [/FALSE START/i, 'False start', [10, 10, 10]], [/YELLOW/i, 'Not slowing for yellow flags', [0, 10, 10]], [/PRESSURE/i, 'Tyre pressure below the minimum', [0, 0, 10]]];
const e51Era = y => y < 1994 ? 0 : y < 2014 ? 1 : 2;
function e51Guide(S, v, sec) {
  if (!e51on('e51Guide') || !v || v.fixed != null) return sec;
  const g = E51_GUIDE.find(x => x[0].test(v.why || '')); if (!g) return sec;
  let base = g[2][e51Era(S.G.year)]; if (/COLLISION/i.test(v.why) && base === 5 && v.other && (v.other.dmg || 0) > 0.3) base = 10;
  return Math.random() < 0.75 ? base : sec; // the stewards keep some discretion
}
function e51GuideCard() {
  if (!e51on('e51Guide') || !G) return ''; const i = e51Era(G.year);
  return `<div class="card"><h3>⚖️ Penalty guidelines (${G.year})</h3><div class="small mut">Where the stewards start; earlier decisions this season can move them.</div>${E51_GUIDE.map(g => `<div class="row small"><span class="sp">${g[1]}</span><b>${g[2][i] ? g[2][i] + ' s' : 'usually none'}</b></div>`).join('')}</div>`;
}

// ================= SAVE EXPORT AND IMPORT =================
// one file with the save and everything the game keeps beside it (saved highlights, season history, archives)
A.e51export = () => {
  try {
    const extra = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^pitwall_(hist|full|bc)/.test(k)) extra[k] = localStorage.getItem(k); }
    const blob = new Blob([JSON.stringify({ app: 'chequered-decades', v: '5.1', at: new Date().toISOString(), save: JSON.parse(exportCodeRaw()), extra })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `chequered-decades-${G.year}-r${(G.round || 0) + 1}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Save file downloaded');
  } catch (e) { toast('Could not export the save'); }
};
function exportCodeRaw() { G.trackLib = Object.assign({}, LIB, { defaults: typeof linkedDefaults === 'function' ? linkedDefaults() : {} }); return JSON.stringify(G); }
A.e51import = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => e51Load(String(rd.result)); rd.readAsText(f); }; inp.click(); };
function e51Load(txt) {
  try { const o = JSON.parse(txt); const s = o && o.save ? o.save : o; if (!s || !s.teams || !s.drivers) throw new Error('not a save');
    if (o.extra) Object.entries(o.extra).forEach(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) { } });
    G = s; fixSave(G); VIEW = 'hq'; TAB = 'home'; autosave(); render(); toast('Save loaded'); return true;
  } catch (e) { toast('That file is not a Chequered Decades save'); return false; }
}
function e51FileCard() { if (!e51on('e51File') || !G) return ''; return `<div class="card"><h3>💾 Save file</h3><div class="small mut">Download the whole save (with saved highlights and season history) as one file, and load it on any device.</div><div class="row" style="margin-top:6px;gap:6px"><button class="sm" data-a="e51export">Download save file</button><button class="sm" data-a="e51import">Load save file</button></div></div>`; }

// ================= BRAKE COOLING =================
const E51_BRK = { small: { n: 'Small ducts', kD: 0.99 }, std: { n: 'Standard', kD: 1 }, large: { n: 'Large ducts', kD: 1.015 } };
const E51_BS = {};
function e51BrkSev(G0, track) { // braking energy per km against the season's average circuit
  const key = G0.year + ':' + (track.geoKey || track.id); if (E51_BS[key] != null) return E51_BS[key];
  const one = t => { try { const T = e5Track(t), r = e5Lap(T, e5EraCar(G0.year)); let br = 0; for (let j = 0; j < T.N; j++) { const d = r.v[j] * r.v[j] - r.v[(j + 1) % T.N] * r.v[(j + 1) % T.N]; if (d > 0) br += d; } return br / T.L; } catch (e) { return 1; } };
  const cal = (G0.cal || []).map(id => TRACK_BY_ID[id]).filter(Boolean), mk = 'm:' + G0.year; if (E51_BS[mk] == null) E51_BS[mk] = cal.length ? cal.reduce((a, t) => a + one(t), 0) / cal.length : one(track);
  return E51_BS[key] = clamp(one(track) / E51_BS[mk], 0.5, 1.8);
}
function e51Brk(c) { if (typeof WK === 'undefined' || !WK || !c || !c.d) return 'std'; const v = WK.e51brk && WK.e51brk[c.d.id]; if (v) return v; if (c.t && G && c.t.id === G.player) return 'std'; const s = e51BrkSev(G, WK.track); return s > 1.2 ? 'large' : s < 0.85 ? 'small' : 'std'; }
function e51BrkHaz(race, c) { if (!e51on('e51Brk')) return 1; const s = e51BrkSev(race.G, race.track), k = e51Brk(c); return k === 'small' ? 1 + Math.max(0, s - 0.9) * 6 : k === 'large' ? 0.6 + Math.max(0, s - 1) * 0.5 : 0.8 + Math.max(0, s - 1.1) * 2; }
const E51_BL = new Map();
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && !o.quali && e51on('e51Brk') && typeof e50 === 'function' && e50() && c && c.t && typeof WK !== 'undefined' && WK && WK.track === track) {
      const k = e51Brk(c); if (k !== 'std') { const key = G0.year + ':' + (track.geoKey || track.id) + ':' + c.t.id + ':' + k; let d = E51_BL.get(key);
        if (d == null) { const T = e5Track(track), car = e5CarOf(G0, c.t), a = e5Lap(T, car).t; d = (e5Lap(T, Object.assign({}, car, { kD: car.kD * E51_BRK[k].kD })).t - a) * track.base / a; E51_BL.set(key, d); if (E51_BL.size > 2000) E51_BL.clear(); }
        lt += d; if (k === 'small') lt += Math.max(0, e51BrkSev(G0, track) - 1.05) * 0.25; } // hot, glazing brakes on a heavy-braking circuit
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
A.e51brk = el => { WK.e51brk = WK.e51brk || {}; WK.e51brk[el.dataset.d] = el.dataset.v; render(); };
if (typeof e8AimBtns === 'function') e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (!e51on('e51Brk') || !WK || !e.t || e.t.id !== G.player) return h; const v = e51Brk(e), s = e51BrkSev(G, WK.track);
  return h + `<div class="row small" style="margin-top:4px;gap:4px"><span class="mut">Brakes (${s > 1.2 ? 'heavy' : s < 0.85 ? 'light' : 'medium'} braking):</span>${Object.entries(E51_BRK).map(([k, x]) => `<button class="sm ${v === k ? 'on' : ''}" data-a="e51brk" data-d="${e.d.id}" data-v="${k}">${x.n}</button>`).join('')}</div>`; } catch (er) { return h; } }; })(e8AimBtns);

// ================= ENGINEER CAREERS =================
function e51EngC(E, d) { if (E.r == null) { E.r = Math.round(62 + e51R(d.id + ':engr:' + E.name) * 20); E.xp = E.xp || 0; } return E; }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e51on('e51Eng') || !race || race.sprint || !G0.player || typeof e6Eng !== 'function') return out;
    Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => { const E = e51EngC(e6Eng(G0, d), d); E.xp++;
      if (E.xp % 15 === 0 && E.r < 92) { E.r++; }
      if (E.xp >= 30 && E.r >= 76 && !E.ask && !E.pro) { E.ask = G0.round; news(G0, `🎧 ${E.name}, ${d.name}'s race engineer, asks for a promotion to Head of Strategy.`); } });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e51pro = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); if (typeof ensureXP === 'function') ensureXP(G);
  if (G.xp && G.xp.staff) { const old = G.xp.staff.strat; G.xp.staff.strat = { role: 'strat', name: E.name, rating: Math.min(95, E.r + 3), salary: +(Math.pow((E.r + 3) / 60, 3) * 1.2).toFixed(1) }; news(G, `📋 ${E.name} is your new Head of Strategy${old ? ` (replacing ${old.name})` : ''}.`); }
  const r = e51R(d.id + ':neweng:' + G.year + ':' + G.round); G.e6eng[d.id] = { name: `${E6_ENG_NAMES[Math.floor(r * E6_ENG_NAMES.length)]} ${E6_LAST[Math.floor(e51R(d.id + ':newl:' + G.round) * E6_LAST.length)]}`, style: ['calm', 'direct', 'technical'][Math.floor(r * 3)], yrs: 0, xp: 0, r: Math.round(60 + r * 15) };
  news(G, `🎧 ${G.e6eng[d.id].name} becomes ${d.name}'s race engineer.`); autosave(); render(); };
A.e51keep = el => { const d = G.drivers[el.dataset.d], E = e6Eng(G, d); E.ask = 0; E.no = (E.no || 0) + 1; E.xp = Math.max(0, E.xp - 10); if (E.no >= 2 || e51R(d.id + ':leave:' + G.round) < 0.35) { E.leaving = G.year; news(G, `🎧 ${E.name} will leave for a rival team at the end of the season.`); } else news(G, `🎧 ${E.name} stays on as race engineer — for now.`); autosave(); render(); };
endSeason = (function (prev) { return function (G0) { try { if (G0 && G0.e6eng) Object.entries(G0.e6eng).forEach(([id, E]) => { if (E.leaving && E.leaving <= G0.year) delete G0.e6eng[id]; }); } catch (e) { } return prev.apply(this, arguments); }; })(endSeason);
function e51EngCard() {
  if (!e51on('e51Eng') || !G || !G.player || typeof e6Eng !== 'function') return '';
  const ds = Object.values(G.drivers).filter(d => d.team === G.player); if (!ds.length) return '';
  return `<div class="card"><h3>🎧 Race engineers</h3>${ds.map(d => { const E = e51EngC(e6Eng(G, d), d); return `<div class="row small" style="margin-top:3px"><span class="sp">${esc(E.name)} (${esc(d.code)}) · rating ${E.r} · ${E.xp} races${E.leaving ? ' · <span class="warn">leaving</span>' : ''}</span>${E.ask ? `<button class="sm" data-a="e51pro" data-d="${d.id}">Promote</button><button class="sm" data-a="e51keep" data-d="${d.id}">Keep</button>` : ''}</div>`; }).join('')}<div class="small mut" style="margin-top:4px">Engineers improve with races. An experienced one asks to become Head of Strategy; turn him down and he may leave for a rival.</div></div>`;
}

// ================= TYRE HISTORY GRAPHIC =================
hxChain('raceInit', race => { race.cars.forEach(c => { c.e51st = [{ t: c.tyre, l: 0 }]; c.e51ag = c.age || 0; }); });
hxChain('onLap', (race, c) => { try { const L = c.e51st || (c.e51st = [{ t: c.tyre, l: 0 }]); const last = L[L.length - 1]; if (last.t !== c.tyre || (c.age || 0) < c.e51ag) L.push({ t: c.tyre, l: c.laps }); c.e51ag = c.age || 0; } catch (e) { } });
let E51_TG = false;
A.e51tg = () => { E51_TG = !E51_TG; try { updateRaceUI(); } catch (e) { } };
function e51TyreGraphic() {
  if (!RACE) return ''; const ord = RACE.order().filter(c => !c.out).slice(0, 12), N = Math.max(1, RACE.laps), col = k => (TYRES[k] && TYRES[k].col) || '#888';
  return `<div style="background:rgba(10,12,18,.88);border-radius:6px;padding:6px 8px;min-width:250px"><div class="small" style="margin-bottom:4px"><b>🛞 Tyre history</b> <span class="mut">stints so far · sets left (new/used)</span></div>${ord.map((c, i) => { const L = c.e51st || [], segs = L.map((s, j) => { const to = j + 1 < L.length ? L[j + 1].l : c.laps; return `<i title="${TYRES[s.t] ? TYRES[s.t].name : s.t}: laps ${s.l + 1}–${to}" style="display:inline-block;height:8px;width:${Math.max(2, (to - s.l) / N * 140)}px;background:${col(s.t)};margin-right:1px;border-radius:2px"></i>`; }).join('');
    const sl = typeof setsLeft === 'function' && WK && WK.sets ? ['S', 'M', 'H'].map(k => { const v = setsLeft(c.d.id, k); return v ? `<span style="color:${col(k)}">${v.fresh}/${v.used}</span>` : ''; }).join(' ') : '';
    return `<div class="row small" style="gap:6px;line-height:13px"><span style="width:18px">${i + 1}</span><span style="width:34px">${esc(c.d.code)}</span><span style="width:146px">${segs}</span><span class="mut">${sl}</span></div>`; }).join('')}</div>`;
}

// ================= MEDIA BY ERA =================
const E51_MEDIA = [[1950, { n: 'newspapers', p: '📰 The papers:', k: 0.6, back: 0.04 }], [1970, { n: 'magazines and television', p: '📺 TV:', k: 0.8, back: 0.06 }], [1995, { n: 'rolling news and the internet', p: '🌐 Online:', k: 1.0, back: 0.08 }], [2010, { n: 'social media', p: '💬 Trending:', k: 1.4, back: 0.15 }]];
const e51Media = y => e14Era(E51_MEDIA, y);
if (typeof e18Media === 'function') e18Media = (function (prev) { return function (G0, s, fans, mor) {
  if (!e51on('e51Media') || !G0) return prev.apply(this, arguments);
  const M = e51Media(G0.year); return prev.call(this, G0, String(s).replace(/^📰\s*/, M.p + ' '), Math.round((fans || 0) * M.k), mor);
}; })(e18Media);
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (e51on('e51Media') && G0.e18media && race && !race.sprint) { const M = e51Media(G0.year); G0.e18media.fans += (50 - G0.e18media.fans) * M.back; } } catch (e) { } return out; }; })(applyRaceResult); // stories fade: fast on social media, slowly in print

// ================= SPECIALIST HIRING =================
const E51_RULES = [1961, 1966, 1983, 1989, 1994, 1998, 2009, 2014, 2017, 2022, 2026]; // big rule changes
const e51Demand = y => E51_RULES.includes(y) || E51_RULES.includes(y + 1) ? 1.5 : 1;
function e51Buyout(s) { return +(e17Buyout(s) * (e51on('e51Hire') && G ? e51Demand(G.year) : 1)).toFixed(2); }
A.e51hire = el => { const S = e17Aero(G), s = S.list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me) return; const extra = +(e51Buyout(s) - e17Buyout(s)).toFixed(2);
  if (me.money < e51Buyout(s)) return toast('Not enough money for the buyout'); me.money -= extra; A.e17hire(el); if (s.moving !== G.player) me.money += extra; else if (extra > 0) news(G, `🔎 Rule-change demand added ${fmtM(extra)} to the buyout.`); };
function e51Weak() { // which part of your car is furthest behind the field, and the specialty that fixes it
  try { const me = e5CarOf(G, G.teams[G.player]), all = Object.values(G.teams).map(t => e5CarOf(G, t)), avg = k => all.reduce((a, c) => a + c[k], 0) / all.length;
    const dl = me.kL / avg('kL') - 1, dd = avg('kD') / me.kD - 1; return dl < dd ? { k: 'downforce', spec: e51BrkSev(G, TRACK_BY_ID[G.cal[G.round] || G.cal[0]]) > 1 ? 'wings' : 'floor', d: dl } : { k: 'drag', spec: 'floor', d: dd }; } catch (e) { return null; }
}
function e51HireCard() {
  if (!e51on('e51Hire') || !G || !G.player || typeof e17Aero !== 'function') return '';
  const W = e51Weak(), S = e17Aero(G), dem = e51Demand(G.year); if (!S) return '';
  const pool = S.list.filter(s => s.team !== G.player && !s.moving).map(s => ({ s, sp: typeof e18SpecOf === 'function' ? e18SpecOf(s) : '' })).sort((a, b) => (W && b.sp === W.spec) - (W && a.sp === W.spec) || b.s.rating - a.s.rating).slice(0, 5);
  return `<div class="card"><h3>🔎 Specialist hiring</h3><div class="small mut">${W ? `Your car is weakest in ${W.k} (${(W.d * 100).toFixed(1)}% off the field): a ${W.spec} specialist helps most.` : ''}${dem > 1 ? ' Rule change: specialists are in demand, so buyouts cost 50% more.' : ''}</div>${pool.map(({ s, sp }) => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.name)} · ${sp || '—'} · ${s.rating} (${esc(G.teams[s.team] ? G.teams[s.team].name : 'free')})</span><button class="sm" data-a="e51hire" data-v="${s.id}">Hire ${fmtM(e51Buyout(s))}</button></div>`).join('')}</div>`;
}

// ================= READING RIVAL PIT BOARDS =================
// in the pit board era you can read the boards rival teams hang out for the cars around yours (not always clearly)
function e51RivalBoards() {
  if (!e51on('e51Read') || !RACE || typeof e15RadioMode !== 'function' || e15RadioMode(RACE.G.year) !== 'board') return '';
  const ord = RACE._ord || RACE.order().filter(x => !x.out && !x.finished), me = RACE.cars.filter(c => c.player && !c.out && !c.finished); if (!me.length) return '';
  const near = new Set(); me.forEach(c => { const i = ord.indexOf(c); [ord[i - 1], ord[i + 1]].forEach(x => { if (x && !x.player) near.add(x); }); });
  const cards = [...near].map(c => { const i = ord.indexOf(c), b = ord[i + 1], gB = b ? e2Gap(RACE, c, b) : null, clear = e51R(c.d.id + ':read:' + c.laps) < 0.75;
    const code = c.pitReq ? 'IN' : c.mode === 'save' ? 'EZ' : c.mode === 'push' ? 'GO' : 'OK';
    return `<div style="background:#111;border:1px solid #444;padding:3px 6px;font:11px monospace;color:#ddd">${esc(c.d.code)} board<br>${clear ? `P${i + 1}<br>${gB != null && gB < 99 ? '-' + gB.toFixed(1) : '—'}<br>${code}` : '<span class="mut">(can\'t read it)</span>'}</div>`; });
  return cards.length ? `<div class="small mut" style="margin-top:4px">Rival boards</div><div class="row" style="gap:6px">${cards.join('')}</div>` : '';
}
if (typeof updateRaceUI === 'function') updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!RACE) return r;
    const pb = document.getElementById('e16pb'); if (pb) { let el = document.getElementById('e51rb'); const h = e51RivalBoards(); if (h) { if (!el) { el = document.createElement('div'); el.id = 'e51rb'; pb.appendChild(el); } el.innerHTML = h; } else if (el) el.remove(); }
    if (e51on('e51TyreG')) { const cv = document.getElementById('cv'); const host = cv && cv.parentNode; if (host) { if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      let b = document.getElementById('e51tgb'); if (!b) { b = document.createElement('button'); b.id = 'e51tgb'; b.className = 'sm'; b.dataset.a = 'e51tg'; b.textContent = '🛞 Tyres'; b.style.cssText = 'position:absolute;right:8px;top:8px;z-index:6'; host.appendChild(b); }
      let o = document.getElementById('e51tg'); if (E51_TG) { if (!o) { o = document.createElement('div'); o.id = 'e51tg'; o.style.cssText = 'position:absolute;right:8px;top:36px;z-index:6'; host.appendChild(o); } if (!RACE._e51tgT || RACE.t - RACE._e51tgT > 2) { o.innerHTML = e51TyreGraphic(); RACE._e51tgT = RACE.t; } } else if (o) o.remove(); } }
  } catch (e) { }
  return r;
}; })(updateRaceUI);

// ================= COUNTER-STRATEGY ALERTS =================
// the engineer warns when a rival close to your car pits early (an undercut) or switches plan, and suggests a reply
hxChain('onPit', (race, c) => {
  try {
    if (!e51on('e51Alert') || c.player || !race.started || race.sc || race.vsc || race.G !== G || typeof radio !== 'function') return;
    const ord = race._ord || race.order().filter(x => !x.out && !x.finished);
    race.cars.filter(m => m.player && !m.out && !m.finished && m.pitT <= 0).forEach(m => {
      const gap = Math.abs(m.dist - c.dist) / Math.max(1, race.L / Math.max(30, m.curLT)); const left = race.laps - m.laps;
      if (gap > 3.5 || left < 6 || (m.age || 0) < 6) return; const ahead = ord.indexOf(c) < ord.indexOf(m);
      const msg = ahead ? `${c.d.code} ahead has pitted — he's going long on the next set. We can stay out and overcut, or box to keep the gap.` : `${c.d.code} behind has pitted — undercut threat. Box this lap to cover?`;
      if (race.e51al && race.e51al[m.d.id] && race.t - race.e51al[m.d.id] < 60) return; (race.e51al = race.e51al || {})[m.d.id] = race.t;
      radio(race, m, msg, [['Box to cover', 'box'], ['Stay out', 'e51stay']]);
    });
  } catch (e) { }
});
hxChain('onLap', race => { // a rival near your car switches to a different plan
  try {
    if (!e51on('e51Alert') || race.G !== G || typeof radio !== 'function' || !race.started) return;
    race.cars.forEach(c => { if (c.player || c.out || !c.e11) return; const k = c.e11.aiChoice || (c.e11.plans && c.e11.plans[0] && c.e11.plans[0].k); if (c.e51pk && k && k !== c.e51pk) {
      const m = race.cars.find(x => x.player && !x.out && !x.finished && Math.abs(x.dist - c.dist) < race.L * 0.06); if (m && (!race.e51al || !race.e51al['p' + m.d.id] || race.t - race.e51al['p' + m.d.id] > 120)) { (race.e51al = race.e51al || {})['p' + m.d.id] = race.t; radio(race, m, `${c.d.code} has switched strategy (${String(k)}). Do we react?`, [['Box earlier', 'box'], ['Stay on plan', 'e51stay']]); } }
      c.e51pk = k; });
  } catch (e) { }
});
radioAction = (function (prev) { return function (race, id, act) { if (act === 'e51stay') { const r = race.radio.find(x => x.id === id); if (r) { r.actions = null; r.answer = act; } return; } return prev.apply(this, arguments); }; })(radioAction);

// ================= CARDS =================
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') { const k = e51PartCard() + e51HireCard() + e51EngCard(); if (k) return h.replace(/<\/div>\s*$/, k + '</div>'); } } catch (e) { } return h; }; })(hqCar);
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string') return h + e51GuideCard() + e51FileCard(); } catch (e) { } return h; }; })(hqHome);
if (typeof wkQuali === 'function') wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try { const y = G.year; if (!e51on('e51Top10') || y < 2010 || y > 2021 || !WK || G.spectator) return h; const P = (typeof e14Pair === 'function' && e14Pair(WK.track, y)) || ['S', 'M', 'H'];
    return `<div class="card"><h3>🛞 Top-ten start tyre</h3><div class="small mut">If you make the top ten, you start the race on the set you used for your best ${y <= 2013 ? 'Q3' : 'Q2'} lap.</div>${myEntries().map(e => { const v = (WK.e51q2c && WK.e51q2c[e.d.id]) || P[0]; return `<div class="row small" style="margin-top:3px"><span class="sp">${esc(e.d.name)}</span>${[...new Set(P)].map(k => `<button class="sm ${v === k ? 'on' : ''}" data-a="e51q2" data-d="${e.d.id}" data-v="${k}">${TYRES[k].name}</button>`).join('')}</div>`; }).join('')}</div>` + h; } catch (er) { return h; }
}; })(wkQuali);
if (typeof E14_OK !== 'undefined') ['e51hire', 'e51export', 'e51import', 'e51brk', 'e51q2', 'e51fit', 'e51pro', 'e51keep', 'e51tg'].forEach(k => E14_OK.add(k));

// 5.1: damage is mostly lost downforce, so a bent car costs less time in the low-downforce eras (the 1950s–70s) than today
const E51_DK = {};
function e51DmgK(y) { if (!e51core('e51Part')) return 1; if (E51_DK[y] != null) return E51_DK[y]; let k = 1; try { k = clamp(0.25 + 0.75 * e5EraCar(y).kL / e5EraCar(2024).kL, 0.3, 1); } catch (e) { } return E51_DK[y] = k; }
