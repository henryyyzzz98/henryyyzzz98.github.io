// ===================== RACE ENGINE 4.6 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.6".
//  · Winning margins per era: the spread of car performance in the race (not qualifying) is scaled per era, measured
//    with background threads so median winning margins match each era.
//  · Saved highlights: the season's best clips are kept in the save in a compact form, so the reel survives a restart.
//  · First-lap damage by era: cars in older eras drive on with light damage instead of pitting for a new nose.
//  · Qualifying on the race compounds: qualifying runs use the softest compound the supplier brought, and the top ten
//    start the race on it (2010–2021); pole times stay anchored to the real ones.
//  · Stewards' hearings: a protest against your car, or one you lodge, is heard with the evidence you choose.
//  · Engineer trust: following (or ignoring) your engineer's calls, and how they turn out, changes how early and how
//    confidently the calls come.
//  · Development directions: evolve this year's concept or start a new one for next season.
//  · Driver fatigue in long races: late in long or hot races drivers lose consistency, most in the eras without power
//    steering.
//  · Team radio restrictions by era: pit boards before 1985, restricted coaching in 2016, full radio otherwise.
//  · Background championship what-ifs: the rest of the season run many times in background threads for title odds.

Object.assign(SIM_DEF, { e15Margin: true, e15Save: true, e15L1: true, e15QCmp: true, e15Hear: true, e15Trust: true, e15Dir: true, e15Fat: true, e15Radio: true, e15What: true });
SIM_UI.push(['Race engine 4.6', [
  ['e15Margin', 'Winning margins per era', 'bool'], ['e15Save', 'Saved highlights', 'bool'], ['e15L1', 'First-lap damage by era', 'bool'],
  ['e15QCmp', 'Qualifying on the race compounds', 'bool'], ['e15Hear', "Stewards' hearings", 'bool'], ['e15Trust', 'Engineer trust', 'bool'],
  ['e15Dir', 'Development directions', 'bool'], ['e15Fat', 'Driver fatigue in long races', 'bool'], ['e15Radio', 'Team radio restrictions by era', 'bool'], ['e15What', 'Background championship what-ifs', 'bool']]]);
const e15on = k => { try { return !!simC(k); } catch (e) { return false; } };

// ---------------- winning margins per era ----------------
// A leader with a big lead manages the pace (tyres, engine, fuel) instead of pushing to the flag, so the final
// margin settles near what each era's winners actually took home. The threshold is per era, measured with
// background threads against the median winning margins of the calibration targets; the slowdown grows with the lead.
const E15_LEAD = [[1950, 45], [1960, 28], [1965, 24], [1970, 15], [1975, 13], [1980, 11], [1985, 15], [1990, 15], [1995, 17], [2000, 14], [2005, 13], [2010, 4.5], [2015, 7], [2020, 5.5]];
let E15_TX = null; // calibration override (multiplier on the table; a large value switches it off)
function e15Cruise(race, c) {
  if (!e15on('e15Margin') || !race.started || race.sc || race.vsc || c.out || c.finished || !race.e2 || !race.e2.std) return 0;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished); if (ord[0] !== c || !ord[1] || typeof e2Gap !== 'function') return 0;
  const T = e14Era(E15_LEAD, race.G.year) * (E15_TX != null ? E15_TX : 1), gap = e2Gap(race, c, ord[1]), left = race.laps - c.laps;
  if (gap <= T || left > Math.max(12, race.laps * 0.45)) return 0;
  return Math.min(1.2, (gap - T) * 0.12);
}
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { let v = prev ? prev.apply(this, arguments) || 0 : 0; try { const k = e15Cruise(race, c); if (k > 0) { v += k; if (!race.e15cr && race.G === G) { race.e15cr = 1; race.msg(`🧘 ${c.d.code} has a big lead and is managing the pace to the flag`, false); } } } catch (e) { } return v; }; }

// ---------------- first-lap damage by era ----------------
// how often a car hit on the opening laps drives on instead of pitting (older cars had no nose to change, and
// the cut tyre often held); recent cars nearly always pit for a new front wing or tyre
const E15_L1 = [[1950, 0.75], [1982, 0.55], [1994, 0.3], [2010, 0.12]];
hxChain('onStep', race => {
  try {
    if (!e15on('e15L1') || !race.started || race.leaderLap > 2 || race.wet > 0.2 || !race.e2 || !race.e2.std) return;
    for (const c of race.cars) {
      const had = c.e15pr; c.e15pr = c.pitReq || null; if (!c.pitReq || had || c.out || !'SMH'.includes(c.tyre) || c.wear > 0.25 || c.e15l1) continue;
      c.e15l1 = 1; const r = e9Mulberry(e9HashU((race.e9seed || 1) + ':l1:' + c.d.id))();
      if (r < e14Era(E15_L1, race.G.year)) { c.pitReq = null; c.e15pr = null; c.dmg = Math.max(c.dmg || 0, 0.08); if (c.e2) c.e2.floor = Math.min(0.35, (c.e2.floor || 0) + 0.08); race.msg(`🔧 ${c.d.code}: the damage turns out to be light — drives on, about 0.2s a lap slower`, c.player || c.fav); }
    }
  } catch (e) { }
});

// ---------------- qualifying on the race compounds ----------------
// 2007–2015: the allocation follows the two compounds brought (the softer one is the option, the harder the prime)
if (typeof initSets === 'function') { const _e15is = initSets; initSets = function (wk) {
  const r = _e15is.apply(this, arguments);
  try {
    if (!e15on('e15QCmp') || !wk || !wk.sets || !wk.track || typeof e14Pair !== 'function') return r;
    const P = e14Pair(wk.track, G.year); if (!P) return r;
    Object.values(wk.sets).forEach(S => { const nS = (S.S || []).length, nM = (S.M || []).length, nH = (S.H || []).length;
      if (P[0] === 'M') { S.M = Array(nS).fill(0); S.H = Array(nM + nH).fill(0); S.S = []; } else { S.M = Array(nM + nH).fill(0); S.H = []; } });
  } catch (e) { }
  return r;
}; }
if (typeof XPH.qualiSetPenalty === 'function') { const _e15qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  try {
    if (e15on('e15QCmp') && wet <= 0.25 && typeof WK !== 'undefined' && WK && WK.sets && WK.sets[e.d.id] && typeof e14Pair === 'function') {
      const P = e14Pair(WK.track, G.year); if (P && P[0] === 'M') { const w = takeSet(e.d.id, 'M'); returnSet(e.d.id, 'M', Math.max(w, 0.18)); return w * 3; }
    }
  } catch (er) { }
  return _e15qp(e, wet);
}; }
hxChain('raceInit', race => {
  try {
    if (!e15on('e15QCmp') || typeof WK === 'undefined' || !WK || !WK.sets || race.sprint || typeof e14Pair !== 'function') return;
    const y = race.G.year, P = e14Pair(race.track, y); if (!P || P[0] !== 'M' || y < 2010 || race.wet >= 0.2) return;
    race.cars.forEach(c => { if (c.grid > 10 || c.tyre !== 'M') return; returnSet(c.d.id, 'M', c.wear || 0); c.wear = takeSet(c.d.id, 'M', 'used'); c.e13qt = 1; });
  } catch (e) { }
});

// ---------------- stewards' hearings ----------------
const E15_EV = { onboard: { name: 'Onboard video', m: { limits: 0.5, yellow: 0.75, release: 0.8, flex: 1, floor: 1, fuel: 1 } }, telemetry: { name: 'Telemetry', m: { limits: 0.9, yellow: 0.5, release: 0.6, flex: 0.6, floor: 0.8, fuel: 0.5 } }, statement: { name: 'Team manager statement', m: { limits: 0.9, yellow: 0.9, release: 0.9, flex: 0.9, floor: 0.9, fuel: 0.9 } }, none: { name: 'No evidence', m: {} } };
function e15Hearing(R, H, ev) {
  if (!R || !H || H.done) return; H.done = 1; H.ev = ev;
  const P = E14_PROT.find(p => p.k === H.k); if (!P) return; const mm = (E15_EV[ev] && E15_EV[ev].m[H.k]) || 1;
  let odds = H.mine ? Math.min(0.9, P.p * 0.8 / mm) : P.p * mm; if (typeof e17Odds === 'function') odds = e17Odds(R, H, ev, P, odds); // your evidence helps your own case: as the accused it lowers the odds, as the accuser it raises them
  const up = e9Mulberry(e9HashU((R.e9seed || 1) + ':hear:' + H.tgtId + ':' + H.k + ':' + ev))() < odds; H.up = up; H.odds = odds;
  const row = R.result.find(x => x.id === H.tgtId); if (!row) return;
  if (!up) { if (R.G === G) news(G, `⚖️ Hearing: the stewards dismiss ${H.by}'s protest against ${row.c.d.name} (${P.why})${ev !== 'none' ? ` after seeing the ${E15_EV[ev].name.toLowerCase()}` : ''}.`); return; }
  const before = R.result.filter(r => r.time != null).map(r => r.id); e14Amend(R, row, P.pen, P.tech); const after = R.result.filter(r => r.time != null).map(r => r.id);
  if (R.e15applied) { const Pts = (R.G.rules && R.G.rules.points) || POINTS, pts = (a, i) => { const j = a.indexOf(i); return j >= 0 && j < Pts.length ? Pts[j] : 0; };
    new Set(before.concat(after)).forEach(i => { const dp = pts(after, i) - pts(before, i); if (!dp) return; const d = R.G.drivers[i]; if (d) { d.pts = (d.pts || 0) + dp; const t = R.G.teams[d.team]; if (t) t.pts = (t.pts || 0) + dp; } }); }
  if (R.G === G) news(G, `⚖️ Hearing: ${H.by}'s protest against ${row.c.d.name} is upheld (${P.why}) — ${P.tech ? 'disqualified' : `+${P.pen}s`}. The classification has been amended.`);
}
applyRaceResult = (function (prev) { return function (G0, race) { const o = prev.apply(this, arguments); try { if (race) race.e15applied = 1; } catch (e) { } return o; }; })(applyRaceResult);
A.e15ev = el => { const R = RACE; if (!R || !R.e15hear) return; e15Hearing(R, R.e15hear, el.dataset.v); autosave(); render(); };
const e15Pending = () => { try { if (typeof RACE !== 'undefined' && RACE && RACE.e15hear && !RACE.e15hear.done) e15Hearing(RACE, RACE.e15hear, 'none'); } catch (e) { } };
if (A.tohq) { const _e15th = A.tohq; A.tohq = function () { e15Pending(); return _e15th.apply(this, arguments); }; }
startWeekend = (function (prev) { return function () { e15Pending(); return prev.apply(this, arguments); }; })(startWeekend);
// your own protests go to a hearing too
if (A.e14protest) A.e14protest = el => {
  const R = RACE, id = el.dataset.d, k = el.dataset.v; if (!R || !R.result || R.e14mine) return; const row = R.result.find(x => x.id === id); if (!row || row.time == null) return;
  const me = G.teams[G.player]; if (!me) return; R.e14mine = 1; me.money -= 0.1;
  if (!e15on('e15Hear')) { const H = { by: me.name, tgtId: id, k, mine: 1 }; R.e15hear = H; e15Hearing(R, H, 'statement'); autosave(); render(); return; }
  R.e15hear = { by: me.name, tgt: row.c.d.code, tgtId: id, k, mine: 1, why: (E14_PROT.find(p => p.k === k) || {}).why };
  toast('Protest lodged — choose your evidence for the hearing'); autosave(); render();
};
if (typeof wkResults === 'function') wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e15on('e15Hear') || typeof RACE === 'undefined' || !RACE || !RACE.e15hear) return h;
  const H = RACE.e15hear, P = E14_PROT.find(p => p.k === H.k) || {};
  if (H.done) return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' hearing</b><div class="small">${esc(H.by)} vs ${esc(H.tgt || '')}: ${esc(P.why || '')} — evidence: ${esc((E15_EV[H.ev] || {}).name || '')} — <b>${H.up ? 'upheld' : 'dismissed'}</b>.</div></div>` + h;
  return `<div class="card" style="margin-bottom:10px"><b>⚖️ Stewards' hearing</b><div class="small mut">${H.mine ? `Your protest against ${esc(H.tgt)}` : `${esc(H.by)} protests your car ${esc(H.tgt)}`} for ${esc(P.why || '')}. Choose what to show the stewards: it changes the odds. If you leave without choosing, the case is heard without evidence.</div><div class="row" style="margin-top:6px">${Object.keys(E15_EV).map(k => `<button class="sm" data-a="e15ev" data-v="${k}">${E15_EV[k].name}</button>`).join('')}</div></div>` + h;
}; })(wkResults);

// ---------------- engineer trust ----------------
function e15Tr(G0) { G0 = G0 || G; if (!G0.e15tr) G0.e15tr = { v: 60, n: 0 }; return G0.e15tr; }
function e15WinOff() { if (!e15on('e15Trust') || !G) return 0.08; const v = e15Tr().v; return v >= 70 ? 0.12 : v < 40 ? 0.03 : 0.08; }
function e15Adv(txt) { return /^(Box|Pit window|.*: box)/.test(txt) || /Safety Car: box|VSC: box/.test(txt) ? 'box' : /^Stay out|stay out/.test(txt) ? 'stay' : /undercut/.test(txt) ? 'cover' : /drop-off/.test(txt) ? 'box' : null; }
if (typeof radioAction === 'function') { const _e15ra = radioAction; radioAction = function (race, id, act) {
  const r = race.radio.find(x => x.id === id), txt = r ? r.txt : '', c = r ? r.c : null, pos0 = c ? race.order().indexOf(c) : -1;
  const out = _e15ra.apply(this, arguments);
  try {
    if (e15on('e15Trust') && c && c.player && String(act).startsWith('e14')) {
      const adv = e15Adv(txt); if (adv) { const fol = (adv === 'box' && act === 'e14box') || (adv === 'stay' && (act === 'e14stay' || act === 'e14ok' || act === 'e14ext')) || (adv === 'cover' && act === 'e14cover');
        (race.e15ev = race.e15ev || []).push({ id: c.d.id, pos0, lap: c.laps, fol, adv }); }
    }
  } catch (e) { }
  return out;
}; }
hxChain('onLap', race => {
  try {
    if (!e15on('e15Trust') || !race.e15ev || !race.e15ev.length || race.G !== G) return;
    const ord = race.order();
    race.e15ev = race.e15ev.filter(E => {
      const c = race.cars.find(x => x.d.id === E.id); if (!c || c.out) return false; if (c.laps < E.lap + 6 && !c.finished) return true;
      const pos1 = ord.indexOf(c), good = pos1 <= E.pos0, T = e15Tr(), d = E.fol ? (good ? 3 : -3) : (good ? -2 : 2);
      T.v = clamp(T.v + d, 0, 100); T.n++;
      if (typeof e13EngLog === 'function') (race.e13eng = race.e13eng || []).unshift({ lap: race.leaderLap, code: c.d.code, s: `${E.fol ? 'You followed the call' : 'You went against the call'}: ${good ? 'it worked' : 'it cost places'} — engineer trust ${T.v}/100` });
      return false;
    });
  } catch (e) { }
});
if (typeof e8AimBtns === 'function') e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; return h; }; })(e8AimBtns);

// ---------------- team radio restrictions by era ----------------
function e15RadioMode(y) { if (!e15on('e15Radio')) return 'full'; return y < 1985 ? 'board' : y === 2016 ? 'restricted' : 'full'; }
if (typeof e13EngLog === 'function') { const _e15el = e13EngLog; e13EngLog = function (race, c, s, radioToo) {
  const m = e15RadioMode(race.G.year), T = e15on('e15Trust') && c.player ? e15Tr().v : 60;
  if (m === 'board') { if (!radioToo) return _e15el(race, c, s, false); const box = /^(Box|Pit window|.*: box)/i.test(s) || /drop-off/.test(s); if (!box) return _e15el(race, c, '📋 (no radio — noted for the next pit board) ' + s, false); return _e15el(race, c, `📋 PIT BOARD: ${/Box for (\w+)/.test(s) ? 'IN — ' + s.match(/Box for (\w+)/)[1].toUpperCase() : 'IN NEXT LAP?'}`, true); }
  if (m === 'restricted') { const box = /^(Box|Pit window)|: box/i.test(s); if (!box) return _e15el(race, c, '🔇 (radio restrictions: not allowed to tell the driver) ' + s, false); return _e15el(race, c, 'Box this lap.', radioToo); }
  return _e15el(race, c, T >= 75 && radioToo ? s + ' (High confidence.)' : T < 35 && radioToo ? s + " (Your call.)" : s, radioToo);
}; }
if (typeof radio === 'function') { const _e15r = radio; radio = function (race, c, txt, actions) {
  try {
    if (race && c && c.player && race.G && e15RadioMode(race.G.year) === 'board' && !/^📋/.test(txt)) { // no radio before the mid-1980s: the driver signals, the team answers with the pit board
      txt = '✋ (signals from the cockpit) ' + txt; if (actions) actions = actions.filter(a => ['box', 'stay', 'e14box', 'e14stay', 'inter', 'slick'].includes(a[1])); if (actions && !actions.length) actions = null;
    }
  } catch (e) { }
  return _e15r.call(this, race, c, txt, actions);
}; }

// ---------------- development directions ----------------
A.e15dir = el => { const k = el.dataset.v; G.e15dir = { y: G.year, k }; if (k === 'new' && typeof e14Ar === 'function') { const X = e14Ar(G).t[G.player]; if (X && !X.e15new) { X.tok += 1; X.e15new = 1; } } toast(k === 'new' ? 'A new concept for next season: one aero token goes to the project this year' : 'Next season evolves this concept'); autosave(); render(); };
if (typeof e14Ar === 'function') { const _e15ar = e14Ar; e14Ar = function (G0) {
  const fresh = G0 && G0.teams && (!G0.e14ar || G0.e14ar.y !== G0.year); const A = _e15ar.apply(this, arguments);
  try {
    if (fresh && A && e15on('e15Dir')) Object.values(G0.teams).forEach(t => {
      const X = A.t[t.id]; if (!X) return; const r = e7R(t.id + ':dir:' + G0.year);
      const k = t.id === G0.player ? (G0.e15dir && G0.e15dir.y === G0.year - 1 ? G0.e15dir.k : null) : (r < 0.3 ? 'new' : 'evolve');
      if (k === 'new') { t.aero = clamp(t.aero - 1.5, 40, 99); X.base = t.aero; X.ceil = +(t.aero + 5 + e7R(t.id + ':nc:' + G0.year) * 6).toFixed(2); if (t.id === G0.player || r < 0.1) news(G0, `🆕 ${t.id === G0.player ? 'Your' : t.name + "'s"} new concept starts slower, with more room to develop (ceiling ${X.ceil.toFixed(1)}).`); }
      else if (k === 'evolve') { X.ceil = +(X.base + 1.5 + e7R(t.id + ':ec:' + G0.year) * 3).toFixed(2); }
    });
  } catch (e) { }
  return A;
}; }
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player) return h;
  let add = '';
  if (e15on('e15Dir')) { const cur = G.e15dir && G.e15dir.y === G.year ? G.e15dir.k : null; add += `<div class="card"><h3>Development direction for ${G.year + 1}</h3><div class="small mut">Evolve this concept (a safe start, a lower ceiling) or start a new one (about 1.5 aero points slower at first, a much higher ceiling; it uses one aero token this season).</div><div class="row" style="margin-top:8px"><button class="sm ${cur === 'evolve' ? 'on' : ''}" data-a="e15dir" data-v="evolve">Evolve</button><button class="sm ${cur === 'new' ? 'on' : ''}" data-a="e15dir" data-v="new">New concept</button></div></div>`; }
  if (e15on('e15Trust')) { const T = e15Tr(); add += `<div class="card"><h3>Engineer trust</h3><div class="small mut">${T.v}/100 after ${T.n} call${T.n === 1 ? '' : 's'} judged. ${T.v >= 70 ? 'High: your engineer calls the window early and with confidence.' : T.v < 40 ? 'Low: calls come late and are left to you.' : 'Average.'} It moves with whether you follow the calls and how they turn out.</div></div>`; }
  return add ? h.replace(/<\/div>\s*$/, add + '</div>') : h;
}; })(hqCar);

// ---------------- driver fatigue in long races ----------------
function e15Fat(race, c) {
  if (!e15on('e15Fat') || !race.started || !c || !c.d) return 0; const min = race.t / 60; if (min < 70) return 0;
  const y = race.G.year, era = y < 1990 ? 1 : y < 2006 ? 0.6 : 0.35, heat = race.e3 && race.e3.air > 30 ? 1.4 : 1, age = (c.d.age || 28) > 36 ? 1.2 : 1;
  return clamp((min - 70) / 50, 0, 1.5) * era * heat * age * (1.25 - (c.d.cons || 80) / 200);
}
{ const prev = XPH.lapDelta; XPH.lapDelta = function (race, c) { let v = prev ? prev.apply(this, arguments) || 0 : 0; try { const f = e15Fat(race, c); if (f > 0) { v += 0.08 * f + gauss() * 0.22 * f; if (f > 0.5 && (c.player || c.fav) && !c.e15ft) { c.e15ft = 1; race.msg(`🥵 ${c.d.code} is tiring: the lap times are getting less consistent`, false); } } } catch (e) { } return v; }; }
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { let v = prev ? prev.apply(this, arguments) : 1; if (v == null) v = 1; try { const f = e15Fat(race, c); if (f > 0) v *= 1 + 0.6 * f; } catch (e) { } return v; }; }

// ---------------- saved highlights ----------------
// a clip is stored as whole metres per car once a second, against the first frame, with its circuit and grid
function e15Pack(H, clip, score) {
  const fr = clip.frames.filter((f, i) => i % 2 === 0 || i === clip.frames.length - 1); if (!fr.length) return null;
  const base = fr[0].d.map(x => x == null ? 0 : x < -1e8 ? x + 1e9 : x);
  return { y: G.year, round: H.round, short: H.short, track: H.track, L: H.L, laps: H.laps, cars: H.cars.map(c => [c.id, c.team, c.code]), label: clip.label, lap: clip.lap, score, t0: fr[0].t, ts: fr.map(f => +(f.t - fr[0].t).toFixed(1)), b: base.map(x => Math.round(x)), d: fr.map(f => f.d.map((x, i) => x == null ? null : x < -1e8 ? 'p' + Math.round(x + 1e9 - base[i]) : Math.round(x - base[i]))) };
}
function e15Unpack(P) {
  const frames = P.d.map((row, k) => ({ t: P.t0 + P.ts[k], d: row.map((x, i) => x == null ? null : typeof x === 'string' ? -1e9 + P.b[i] + +x.slice(1) : P.b[i] + x) }));
  return { H: { round: P.round, short: P.short, track: P.track, L: P.L, laps: P.laps, cars: P.cars.map(([id, team, code]) => ({ id, team, code })), clips: [{ label: P.label, lap: P.lap, frames }] }, i: 0, score: P.score };
}
function e15Save() {
  if (!e15on('e15Save') || !E14_REEL || E14_REEL.y !== G.year) return;
  const tracks = {}; const items = E14_REEL.items.slice(0, 10).map(it => { const p = e15Pack(it.H, it.H.clips[it.i], it.score); if (p) { const k = p.short + ':' + p.round; tracks[k] = p.track; p.track = k; } return p; }).filter(Boolean);
  G.e15hl = { y: G.year, items, tracks };
}
function e15Load() {
  try { if (!e15on('e15Save') || !G || !G.e15hl || G.e15hl.y !== G.year || (E14_REEL.y === G.year && E14_REEL.items.length)) return;
    E14_REEL = { y: G.year, items: G.e15hl.items.map(p => e15Unpack(Object.assign({}, p, { track: G.e15hl.tracks[p.track] }))).filter(x => x.H.track) }; } catch (e) { }
}
if (typeof e14ReelAdd === 'function') { const _e15ra2 = e14ReelAdd; e14ReelAdd = function () { e15Load(); const r = _e15ra2.apply(this, arguments); try { e15Save(); } catch (e) { } return r; }; }
if (typeof viewSeasonEnd === 'function') viewSeasonEnd = (function (prev) { return function () { e15Load(); return prev.apply(this, arguments); }; })(viewSeasonEnd);
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { e15Load(); return prev.apply(this, arguments); }; })(hqHome);
if (A.e14reel) { const _e15rl = A.e14reel; A.e14reel = el => { e15Load(); return _e15rl(el); }; }
// last season's reel stays one more season
if (typeof viewSeasonEnd === 'function') viewSeasonEnd = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (G.e15hl && G.e15hl.items.length) G.e15prev = JSON.parse(JSON.stringify(G.e15hl)); } catch (e) { } return h; }; })(viewSeasonEnd);

// ---------------- background championship what-ifs ----------------
const E15_RUN = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; G.e9seed = D.seed; let n = 0; while (G.round < G.cal.length && n++ < 40) calRunRace(); const dr = Object.values(G.drivers).filter(d => d.pts != null).sort((a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0)).slice(0, 6).map(d => [d.id, d.pts]); const tm = Object.values(G.teams).filter(t => t.pts != null).sort((a, b) => b.pts - a.pts).slice(0, 4).map(t => [t.id, t.pts]); return { dr, tm }; })()";
let E15_W = null; // { n, done, runs: [], workers: [] }
function e15Workers(k) { const out = []; const keep = typeof E12_W !== 'undefined' ? E12_W : null; for (let i = 0; i < k; i++) { E12_W = null; const w = e12Worker(); if (w) out.push(w); } E12_W = keep; return out; }
A.e15what = el => {
  if (E15_W || G.round >= G.cal.length || (typeof WK !== 'undefined' && WK && WK.stage && WK.stage !== 'results')) return toast(G.round >= G.cal.length ? 'The season is over' : 'Available from HQ between races');
  const n = +el.dataset.v || 8, W = e15Workers(Math.min(2, n)); if (!W.length) return toast('Background threads are not available in this browser');
  const g = JSON.stringify(G), base = e9GameSeed(G); E15_W = { n, done: 0, runs: [], workers: W, r: G.round, t0: performance.now() };
  let next = 0; const go = w => { if (!E15_W || next >= n) return; const k = next++; w.ev(E15_RUN, { g, seed: e9HashU(base + ':whatif:' + G.round + ':' + k) }).then(res => { if (!E15_W) return; E15_W.runs.push(res); E15_W.done++; const b = document.getElementById('e15bg'); if (b) b.outerHTML = e15Card(); if (E15_W.done >= n) e15Finish(); else go(w); }).catch(e => { toast('What-if run failed'); e15Stop(); }); };
  W.forEach(go); render();
};
function e15Stop() { if (!E15_W) return; E15_W.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E15_W = null; render(); }
A.e15stop = () => { e15Stop(); toast('What-ifs stopped'); };
function e15Finish() {
  const R = E15_W; if (!R) return; const n = R.runs.length, dc = {}, tc = {}, dp = {};
  R.runs.forEach(x => { if (x.dr[0]) dc[x.dr[0][0]] = (dc[x.dr[0][0]] || 0) + 1; if (x.tm[0]) tc[x.tm[0][0]] = (tc[x.tm[0][0]] || 0) + 1; x.dr.forEach(([id, p]) => { (dp[id] = dp[id] || []).push(p); }); });
  G.e15odds = { y: G.year, r: R.r, n, sec: Math.round((performance.now() - R.t0) / 1000), dr: Object.entries(dc).sort((a, b) => b[1] - a[1]).map(([id, c]) => [id, Math.round(c / n * 100), Math.round(dp[id].reduce((a, b) => a + b, 0) / dp[id].length)]), tm: Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([id, c]) => [id, Math.round(c / n * 100)]) };
  E15_W.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E15_W = null; autosave(); render();
}
function e15Card() {
  if (!e15on('e15What') || !G || G.needTeam) return '';
  if (E15_W) return `<div class="card" id="e15bg"><h3>🔮 Championship what-ifs</h3><div class="small mut">Running the rest of the season ${E15_W.n} times with different luck: ${E15_W.done} of ${E15_W.n} done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E15_W.done / E15_W.n * 100))}%"></i></div><button class="sm" data-a="e15stop" style="margin-top:8px">Stop</button></div>`;
  if (G.round >= G.cal.length) return '';
  const O = G.e15odds && G.e15odds.y === G.year ? G.e15odds : null, nm = id => (G.drivers[id] && G.drivers[id].name) || (G.teams[id] && G.teams[id].name) || id;
  return `<div class="card"><h3>🔮 Championship what-ifs</h3>${O ? `<div class="small">After round ${O.r} (${O.n} runs of the rest of the season${O.r !== G.round ? ' — before the latest results' : ''}):</div>${O.dr.slice(0, 5).map(([id, p, avg]) => `<div class="row small"><span class="sp">${esc(nm(id))}</span><b>${p}%</b><span class="mut" style="margin-left:6px">~${avg} pts</span></div>`).join('')}<div class="small mut" style="margin-top:4px">Constructors: ${O.tm.slice(0, 3).map(([id, p]) => `${esc(nm(id))} ${p}%`).join(' · ')}</div>` : '<div class="small mut">How likely is each title? Run the rest of the season many times in background threads, with different luck each time.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e15what" data-v="8">8 runs</button><button class="sm" data-a="e15what" data-v="20">20 runs</button></div></div>`;
}
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string' && G && !G.needTeam && !(typeof E14_BG !== 'undefined' && E14_BG)) return h + e15Card(); } catch (e) { } return h; }; })(hqHome);
if (typeof E14_OK !== 'undefined') ['e15stop', 'e15what', 'e15ev'].forEach(k => E14_OK.add(k));
