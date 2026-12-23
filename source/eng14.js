// ===================== RACE ENGINE 4.5 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.5".
//  · Stop counts that match each era: the plan simulation charges an era-measured cost per stop, so committed plans
//    make about as many stops as the real races of each era.
//  · Compounds chosen per circuit: the tyre supplier nominates a harder or softer range for each circuit by its tyre
//    wear (three compounds from 2016, two in 2007–2015), which changes wear and pace in the race.
//  · HQ open during background seasons: a progress bar and a cancel button on HQ; HQ stays usable for viewing.
//  · Wet tyre allocation: intermediates and wets are allocated too, used in wet practice and qualifying, with an extra
//    set of intermediates after a wet session.
//  · Track rubber and temperature in qualifying: each run sees the rubber of its session (Q2 and Q3 quicker than Q1)
//    and the track temperature at its minute (cloud from the weather fronts cools it).
//  · Aero development token race: each team's concept has a ceiling for the season, development slows as it gets near,
//    copying the leader raises it (worth more early than late), and you have 4 major aero upgrades (tokens) a season.
//  · Season highlights reel: the best clips of the season, from watched and simulated races, to play at the review.
//  · Engineer advice you can answer: box, stay out, extend the stint or cover a rival straight from the radio.
//  · Protests by rival teams: after the race a team can protest a car ahead; the stewards decide before the result is
//    final. You can protest a rival too.
//  · Weather radar quality by era: how far ahead teams see rain, and how reliable that view is, depends on the era.

Object.assign(SIM_DEF, { e14Stops: true, e14Cmp: true, e14HQ: true, e14Wet: true, e14Quali: true, e14Tok: true, e14Reel: true, e14Ans: true, e14Prot: true, e14Radar: true });
SIM_UI.push(['Race engine 4.5', [
  ['e14Stops', 'Stop counts that match each era', 'bool'], ['e14Cmp', 'Compounds chosen per circuit', 'bool'], ['e14HQ', 'HQ open during background seasons', 'bool'],
  ['e14Wet', 'Wet tyre allocation', 'bool'], ['e14Quali', 'Track rubber and temperature in qualifying', 'bool'], ['e14Tok', 'Aero development token race', 'bool'],
  ['e14Reel', 'Season highlights reel', 'bool'], ['e14Ans', 'Engineer advice you can answer', 'bool'], ['e14Prot', 'Protests by rival teams', 'bool'], ['e14Radar', 'Weather radar quality by era', 'bool']]]);
const e14on = k => { try { return !!simC(k); } catch (e) { return false; } };
const e14Era = (T, y) => { let v = T[0][1]; for (const [a, b] of T) if (y >= a) v = b; return v; };

// ---------------- stop counts that match each era ----------------
// seconds the plan simulation adds per stop, measured so committed plans match each era's real stops per car
const E14_SPEN = [[1950, 15]];
let E14_PENX = null; // calibration override
const E14_REAL = [[1950, 0.3], [1975, 0.5], [1982, 1.0], [1984, 1.0], [1994, 2.0], [2004, 2.1], [2010, 1.2], [2011, 2.7], [2012, 2.3], [2013, 2.5], [2014, 2.0], [2017, 1.3], [2019, 1.4], [2023, 1.6]];
// and how fast each era's tyres wore: the 1950s–70s tyres usually lasted a race; modern ones are built for one or two stops
const E14_WEAR = [[1950, 0.38], [1982, 0.8], [1994, 0.85], [2004, 0.55], [2010, 0.38], [2011, 1.0], [2012, 0.72], [2013, 1.05], [2014, 0.75], [2017, 0.55], [2022, 0.6]];
let E14_WX = null; // calibration override
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); try { if (e14on('e14Stops') && 'SMH'.includes(c.tyre)) return r * (E14_WX != null ? E14_WX : e14Era(E14_WEAR, this.G.year)); } catch (e) { } return r; }; })(Race.prototype.wearRate);
if (typeof e11PlanSim === 'function') { const _e14ps = e11PlanSim; e11PlanSim = function (race, c, stops) {
  let T = _e14ps.apply(this, arguments);
  try { if (e14on('e14Stops') && stops > 0) T += stops * (E14_PENX != null ? E14_PENX : e14Era(E14_SPEN, race.G.year)); } catch (e) { }
  return T;
}; }

// ---------------- compounds chosen per circuit ----------------
// the supplier's range for the circuit: hard (C1–C3), middle (C2–C4) or soft (C3–C5); the middle range is the base model
function e14Range(track, y) { if (y < 2007 || !track) return null; const w = track.wear != null ? track.wear : 0.5; const r = w >= 0.7 ? 'hard' : w < 0.45 ? 'soft' : 'mid'; return r; }
const E14_RNG = { hard: { wear: 0.8, off: 0.3, names: ['C1', 'C2', 'C3'] }, mid: { wear: 1, off: 0, names: ['C2', 'C3', 'C4'] }, soft: { wear: 1.25, off: -0.3, names: ['C3', 'C4', 'C5'] } };
function e14Pair(track, y) { if (y < 2007 || y > 2015) return null; return (track.wear || 0.5) >= 0.6 ? ['M', 'H'] : ['S', 'M']; } // two compounds a weekend, 2007–2015
function e14CmpTxt(track, y) {
  const r = e14Range(track, y); if (!r) return '';
  if (y <= 2015) { const p = e14Pair(track, y); return `${y <= 2010 ? 'Bridgestone' : 'Pirelli'} brings two compounds: ${p.map(k => TYRES[k].name.toLowerCase()).join(' and ')}${r !== 'mid' ? ` (${r === 'hard' ? 'a harder' : 'a softer'} pair for this circuit)` : ''}`; }
  const R = E14_RNG[r]; return `Pirelli brings ${R.names.join(', ')} (${r === 'hard' ? 'the hardest range — high tyre wear' : r === 'soft' ? 'the softest range — low tyre wear' : 'the middle range'}): hard ${R.names[0]} · medium ${R.names[1]} · soft ${R.names[2]}`;
}
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); try { if (e14on('e14Cmp') && 'SMH'.includes(c.tyre)) { const g = e14Range(this.track, this.G.year); if (g) return r * E14_RNG[g].wear; } } catch (e) { } return r; }; })(Race.prototype.wearRate);
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try { if (o && !o.quali && G0 && c && 'SMH'.includes(c.tyre) && e14on('e14Cmp')) { const g = e14Range(track, G0.year); if (g) lt += E14_RNG[g].off; } } catch (e) { }
  return lt;
}; })(lapTimeFor);
Race.prototype.slick = (function (prev) { return function (c, lapsLeft) {
  const s = prev.apply(this, arguments);
  try {
    if (!s || !e14on('e14Cmp')) return s; const P = e14Pair(this.track, this.G.year); if (!P || P.includes(s)) return s;
    const alt = s === 'S' ? 'M' : s === 'H' ? 'M' : (P[0] === 'S' ? 'S' : 'H'); return P.includes(alt) ? alt : P[0];
  } catch (e) { return s; }
}; })(Race.prototype.slick);
hxChain('raceInit', race => {
  try {
    if (!e14on('e14Cmp') || race.sprint === undefined && false) return;
    const P = e14Pair(race.track, race.G.year); if (!P) return;
    race.cars.forEach(c => { if (!'SMH'.includes(c.tyre) || P.includes(c.tyre)) return; const t = c.tyre === 'H' ? 'M' : c.tyre === 'S' ? (P.includes('S') ? 'S' : 'M') : P[1]; const to = P.includes(t) ? t : P[0];
      if (typeof returnSet === 'function' && typeof WK !== 'undefined' && WK && WK.sets && WK.sets[c.d.id]) { returnSet(c.d.id, c.tyre, c.wear || 0); c.wear = takeSet(c.d.id, to); }
      c.tyre = to; c.used = new Set([to]); if (c.stints && c.stints[0]) c.stints[0].tyre = to; });
  } catch (e) { }
});
// every route to a pit stop (plans, the strategy simulation, your calls) ends here: only the weekend's compounds go on
Race.prototype.doPit = (function (prev) { return function (c, comp) {
  try {
    if (comp && 'SMH'.includes(comp) && e14on('e14Cmp')) { const P = e14Pair(this.track, this.G.year);
      if (P && !P.includes(comp)) { comp = comp === 'S' ? P[0] : comp === 'H' ? P[1] : (P.includes('M') ? 'M' : P[0]); }
      if (P && comp === c.tyre && this.rules && this.rules.twoCompound && !this.anyWetUsed(c) && c.used.size < 2 && 'SMH'.includes(c.tyre)) comp = P.find(x => x !== c.tyre) || comp; }
  } catch (e) { }
  return prev.call(this, c, comp);
}; })(Race.prototype.doPit);
hxChain('raceInit', race => { try { if (e14on('e14Cmp') && race.G === G && !race.sprint) { const t = e14CmpTxt(race.track, race.G.year); if (t) race.msg('🛞 ' + t, false); } } catch (e) { } });
if (typeof e8AimBtns === 'function') e8AimBtns = (function (prev) { return function (e) { const h = prev.apply(this, arguments) || ''; try { if (e14on('e14Cmp') && WK && WK.track && G && e.t && e.t.id === G.player && !WK.e14shown) { const t = e14CmpTxt(WK.track, G.year); if (t) { WK.e14shown = 1; return h + `<div class="small mut" style="margin-top:4px">🛞 ${esc(t)}.</div>`; } } } catch (er) { } return h; }; })(e8AimBtns);
startWeekend = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (WK) delete WK.e14shown; } catch (e) { } return r; }; })(startWeekend);
render = (function (prev) { return function () { try { if (typeof WK !== 'undefined' && WK) delete WK.e14shown; } catch (e) { } return prev.apply(this, arguments); }; })(render);

// ---------------- wet tyre allocation ----------------
const e14WetAl = y => y >= 2007 ? { I: 4, W: 3 } : null;
tyreAllocation = (function (prev) { return function (G0, sprint) { const a = prev.apply(this, arguments); try { if (a && e14on('e14Wet')) { const w = e14WetAl(G0.year); if (w) return Object.assign({}, a, w); } } catch (e) { } return a; }; })(tyreAllocation);
runPractice = (function (prev) { return function (G0, wk, session) {
  const rows = prev.apply(this, arguments);
  try {
    if (!e14on('e14Wet') || !wk || !wk.sets) return rows;
    const w = wk.e11fp ? wk.e11fp[(session || 1) - 1] || 0 : 0; if (w < 0.25) return rows;
    const comp = w > 0.62 ? 'W' : 'I', rng = e9Mulberry(e9SeedOf(G0, 'e14wet' + session));
    wk.entries.forEach(e => { const S = wk.sets[e.d.id]; if (!S || !S[comp]) return; const n = rng() < 0.5 ? 1 : 2; for (let k = 0; k < n; k++) { const i = S[comp].indexOf(0); if (i >= 0) S[comp][i] = +(0.3 + rng() * 0.25).toFixed(2); }
      if (S.I) { let j = -1; S.I.forEach((x, q) => { if (x > 0 && (j < 0 || x > S.I[j])) j = q; }); if (j >= 0) S.I.splice(j, 1); S.I.push(0); } }); // a wet session: one used set of intermediates swapped for a new one
    if (G0.player) news(G0, `🌧️ FP${session} was wet: every driver hands back a used set of intermediates for a new one.`);
  } catch (e) { }
  return rows;
}; })(runPractice);
if (typeof XPH.qualiSetPenalty === 'function') { const _e14qp = XPH.qualiSetPenalty; XPH.qualiSetPenalty = (e, wet) => {
  if (!e14on('e14Wet') || wet <= 0.25 || typeof WK === 'undefined' || !WK || !WK.sets || !WK.sets[e.d.id]) return _e14qp(e, wet);
  const c = wet > 0.65 ? 'W' : 'I'; if (!WK.sets[e.d.id][c]) return 0; const w = takeSet(e.d.id, c); returnSet(e.d.id, c, Math.max(w, 0.15)); return w * 1.5;
}; }

// ---------------- track rubber and temperature in qualifying ----------------
const E14_QRUB = { Q1: 0, Q2: 0.12, Q3: 0.22, SQ1: 0, SQ2: 0.1, SQ3: 0.18 };
if (typeof QualiLive === 'function') QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e14on('e14Quali') || !wk) return;
      const lab = String(opts.label || ''), m = lab.match(/S?Q[123]/), key = m ? m[0] : null, rub = (key && E14_QRUB[key] || 0) * (0.6 + (wk.track.evo != null ? wk.track.evo : 0.5) * 0.8) * (this.wet > 0.25 ? 0.2 : 1);
      const F = wk.e11f || [], tq = wk.e12tt ? wk.e12tt.q : null, h0 = 30 + (key === 'Q2' ? 0.4 : key === 'Q3' ? 0.7 : 0);
      this.cars.forEach(c => c.runs.forEach(r => {
        let d = -rub;
        if (tq != null) { const h = h0 + r.start / 3600, cl = F.some(f => h > f.from - 0.75 && h < f.to + 0.5) ? 1 : 0, tt = tq - 1.5 * (h - 30) - 7 * cl; d += (Math.abs(tt - 38) - Math.abs(tq - 38)) * 0.012; r.e14tt = tt; }
        r.fly += d;
      }));
      this.e14rub = rub; if (rub > 0.05 && G0 === G) this.msg(`🛞 The track has rubbered in: about ${rub.toFixed(2)}s quicker than in Q1`, false);
    } catch (e) { }
  }
};

// ---------------- aero development token race ----------------
const E14_TOK = 4;
function e14Ar(G0) {
  if (!G0 || !G0.teams) return null;
  if (!G0.e14ar || G0.e14ar.y !== G0.year) { G0.e14ar = { y: G0.year, t: {} }; Object.values(G0.teams).forEach(t => { const r = e7R(t.id + ':ceil:' + G0.year); G0.e14ar.t[t.id] = { base: t.aero, ceil: +(t.aero + 2 + r * 6 * clamp(t.dev || 1, 0.6, 1.4)).toFixed(2), tok: 0 }; }); }
  Object.values(G0.teams).forEach(t => { if (!G0.e14ar.t[t.id]) G0.e14ar.t[t.id] = { base: t.aero, ceil: t.aero + 4, tok: 0 }; });
  return G0.e14ar;
}
const e14Head = (A, t, a) => { const X = A.t[t.id]; if (!X) return 1; const span = Math.max(0.5, X.ceil - X.base); return clamp((X.ceil - a) / span, 0.1, 1); };
applyRaceResult = (function (prev) { return function (G0, race) {
  if (!e14on('e14Tok') || !race || race.sprint) return prev.apply(this, arguments);
  const A = e14Ar(G0), pre = {}; Object.values(G0.teams).forEach(t => pre[t.id] = t.aero);
  const pend = (G0.projects || []).filter(p => p.area === 'aero'), lead = Object.values(G0.teams).filter(t => t.id !== G0.player).sort((a, b) => (A.t[b.id] ? A.t[b.id].ceil : 0) - (A.t[a.id] ? A.t[a.id].ceil : 0))[0];
  const out = prev.apply(this, arguments);
  try {
    const done = pend.filter(p => !(G0.projects || []).includes(p)), me = G0.teams[G0.player], prog = G0.cal.length ? G0.round / G0.cal.length : 0;
    let major = 0; done.forEach(p => { if (!p.e13 && !p.e13cp) major++; });
    Object.values(G0.teams).forEach(t => {
      const d = t.aero - pre[t.id]; if (!(d > 0)) return;
      let f = e14Head(A, t, pre[t.id]);
      if (t.id === G0.player) { const X = A.t[t.id]; if (major) { const over = Math.max(0, X.tok + major - E14_TOK); X.tok += major; if (over) f *= 0.4; } if (done.some(p => p.e13cp)) f *= 1 - 0.6 * prog; }
      t.aero = pre[t.id] + d * f;
    });
    if (done.some(p => p.e13cp) && lead && A.t[G0.player]) { const X = A.t[G0.player], L = A.t[lead.id]; if (L.ceil > X.ceil) { X.ceil = +(X.ceil + (L.ceil - X.ceil) * 0.5 * (1 - 0.6 * prog)).toFixed(2); news(G0, `📐 Copying ${lead.name}'s concept raises your aero ceiling to ${X.ceil.toFixed(1)}.`); } }
    if (me && major && A.t[me.id].tok === E14_TOK) news(G0, `🎟️ That was your last major aero upgrade (token) of the season: further aero parts only bring small gains.`);
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e14on('e14Tok')) return h;
  const A = e14Ar(G), X = A.t[G.player], me = G.teams[G.player]; if (!X) return h;
  const pct = clamp((me.aero - X.base) / Math.max(0.5, X.ceil - X.base), 0, 1), L = Object.values(G.teams).filter(t => t.id !== G.player).sort((a, b) => A.t[b.id].ceil - A.t[a.id].ceil)[0];
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aero development race</h3><div class="small mut">This season's concept: ${Math.round(pct * 100)}% developed (aero ${me.aero.toFixed(1)} of a ceiling near ${X.ceil.toFixed(1)}). Gains slow as you get closer. Major aero upgrades: ${Math.min(X.tok, E14_TOK)} of ${E14_TOK} tokens used${X.tok >= E14_TOK ? ' — further parts bring only small gains' : ''}.${L ? ` The strongest concept looks like ${esc(L.name)}'s: copying it raises your ceiling, worth more early in the season.` : ''}</div></div></div>`);
}; })(hqCar);

// ---------------- season highlights reel ----------------
let E14_REEL = { y: null, items: [] };
function e14ClipScore(c, laps) { let s = 1; if (/Lead change/.test(c.label)) s = 3 + (laps && c.lap >= laps - 5 ? 4 : 0); else if (/crash/i.test(c.label)) s = 2.5; return s + (laps ? c.lap / laps : 0) * 0.5; }
function e14ReelAdd(H) {
  if (!e14on('e14Reel') || !H || !H.clips || !H.clips.length) return;
  if (E14_REEL.y !== G.year) E14_REEL = { y: G.year, items: [] };
  H.clips.forEach((c, i) => E14_REEL.items.push({ H, i, score: e14ClipScore(c, H.laps) }));
  E14_REEL.items.sort((a, b) => b.score - a.score); E14_REEL.items = E14_REEL.items.slice(0, 12);
}
const e14Pack = R => ({ round: G.round, short: R.track.short, track: R.track, L: R.L, laps: R.laps, cars: R.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code })), clips: (R.highlights || []).slice(), win: R.result && R.result[0] ? R.result[0].c.d.name : '' });
finishRace = (function (prev) { return function () { try { if (typeof RACE !== 'undefined' && RACE && !RACE.sprint && RACE.G === G && e14on('e14Reel')) e14ReelAdd(e14Pack(RACE)); } catch (e) { } return prev.apply(this, arguments); }; })(finishRace);
A.e14reel = el => {
  const list = E14_REEL.items.slice(0, el && el.dataset && el.dataset.v ? +el.dataset.v : 8); if (!list.length) return; let k = 0, prevR = typeof RACE !== 'undefined' ? RACE : null;
  const play = () => {
    if (k >= list.length || !document.getElementById('cv')) { REPLAY = null; RACE = prevR; return; }
    const it = list[k++], clip = it.H.clips[it.i]; RACE = e13Stub(it.H); const lab = document.getElementById('e14lab'); if (lab) lab.textContent = `${k}/${list.length} · R${it.H.round + 1} ${it.H.short} · L${clip.lap} · ${clip.label}`;
    REPLAY = { clip, start: performance.now() };
  };
  modal(`<div class="row"><h2 class="sp">🎞️ ${G.year} season highlights</h2><button class="sm" data-a="xpreplayclose">✕</button></div><div class="small" id="e14lab"></div><div class="cvbox"><canvas id="cv"></canvas><div class="replaybadge" id="replaybadge"><span>⟲ REEL</span></div></div>`);
  sizeCanvas(); E13_VIEW = { prev: prevR }; play();
  const loop = () => { if (!document.getElementById('cv')) { REPLAY = null; RACE = prevR; E13_VIEW = null; return; } if (!REPLAY) play(); if (!REPLAY) { closeModal(); RACE = prevR; E13_VIEW = null; return; } try { drawRace(); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
};
const e14ReelCard = () => !e14on('e14Reel') || !E14_REEL.items.length || E14_REEL.y !== G.year ? '' : `<div class="card"><h3>🎞️ Season highlights reel</h3>${E14_REEL.items.slice(0, 8).map(it => { const c = it.H.clips[it.i]; return `<div class="small">R${it.H.round + 1} ${esc(it.H.short)} · L${c.lap} · ${esc(c.label)}</div>`; }).join('')}<button class="sm" data-a="e14reel" data-v="8" style="margin-top:6px">▶ Play the reel</button><div class="small mut" style="margin-top:4px">From the races of this session, watched or simulated.</div></div>`;
if (typeof viewSeasonEnd === 'function') viewSeasonEnd = (function (prev) { return function () { const h = prev.apply(this, arguments); try { return h + e14ReelCard(); } catch (e) { return h; } }; })(viewSeasonEnd);
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (typeof h === 'string' && G && !G.needTeam && G.round >= G.cal.length) return e14ReelCard() + h; } catch (e) { } return h; }; })(hqHome);

// ---------------- HQ open during background seasons ----------------
const E14_SEASON = "(function(){ G = JSON.parse(D.g); WK = null; RACE = null; const HL = []; let k = 0; const of = finishRace; finishRace = function () { try { if (RACE && !RACE.sprint && D.hl) HL.push({ round: G.round, short: RACE.track.short, track: JSON.parse(JSON.stringify(RACE.track)), L: RACE.L, laps: RACE.laps, cars: RACE.cars.map(c => ({ id: c.d.id, team: c.t.id, code: c.d.code })), clips: (RACE.highlights || []).slice(-6), win: RACE.result && RACE.result[0] ? RACE.result[0].c.d.name : '' }); } catch (e) { } return of.apply(this, arguments); }; try { while (k < D.n && G.round < G.cal.length) { calRunRace(); k++; postMessage({ prog: k, n: D.n, round: G.round }); } } finally { finishRace = of; } return { g: JSON.stringify(G), hl: HL, k }; })()";
let E14_BG = null; // { n, k, t0 }
function e14Banner() { if (!E14_BG) return ''; const p = Math.round(E14_BG.k / E14_BG.n * 100); return `<div class="card hl" id="e14bg"><h3>⏩ Simulating ${E14_BG.n} round${E14_BG.n > 1 ? 's' : ''} in the background</h3><div class="small mut">${E14_BG.k} of ${E14_BG.n} done. You can look around HQ; changes wait until it finishes.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, p)}%"></i></div><button class="sm" data-a="e14cancel" style="margin-top:8px">Cancel</button></div>`; }
const E14_OK = new Set(['tab', 'e14cancel', 'e13hl', 'xpreplayclose', 'e14reel', 'closemodal', 'modalclose']);
document.addEventListener('click', e => { if (!E14_BG) return; const el = e.target.closest && e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a; if (E14_OK.has(a) || /^(hx|dk|prof|tprof|dprof|show|view|open)/i.test(a)) return; e.stopPropagation(); e.preventDefault(); toast('Wait for the background simulation to finish (or cancel it)'); }, true);
A.e14cancel = () => { if (!E14_BG) return; try { if (E12_W) E12_W.terminate(); } catch (e) { } E12_W = null; E14_BG = null; E13_BUSY = false; toast('Background simulation cancelled — nothing changed'); render(); };
if (A.e13season) { const _e14ss = A.e13season; A.e13season = el => {
  if (!e14on('e14HQ')) return _e14ss(el);
  if (E13_BUSY || E14_BG) return; const n = el.dataset.v === 'all' ? G.cal.length - G.round : +el.dataset.v; if (!n || G.round >= G.cal.length) return;
  const w = e12Worker(); if (!w) return toast('Background threads are not available in this browser');
  if (!w.e14p) { const om = w.onmessage; w.onmessage = e => { if (e.data && e.data.prog != null) { if (E14_BG) { E14_BG.k = e.data.prog; const b = document.getElementById('e14bg'); if (b) b.outerHTML = e14Banner(); } return; } om(e); }; w.e14p = 1; }
  E13_BUSY = true; E14_BG = { n, k: 0, t0: performance.now() }; const g0 = JSON.stringify(G); render();
  w.ev(E14_SEASON, { g: g0, n, hl: e13on('e13HL') }).then(res => {
    const t0 = E14_BG ? E14_BG.t0 : performance.now(); E13_BUSY = false; E14_BG = null; G = JSON.parse(res.g); WK = null; RACE = null; try { if (typeof hxEnsure === 'function') hxEnsure(G); } catch (e) { }
    if (res.hl && res.hl.length) { E13_HL = E13_HL.concat(res.hl).slice(-30); res.hl.forEach(e14ReelAdd); }
    news(G, `⏩ ${res.k} round${res.k > 1 ? 's' : ''} simulated in the background (${((performance.now() - t0) / 1000).toFixed(0)}s).`);
    autosave(); render();
  }).catch(e => { E13_BUSY = false; const was = E14_BG; E14_BG = null; if (was) toast('Background simulation failed: ' + String(e && e.message || e).slice(0, 80)); render(); });
}; }
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { const h = prev.apply(this, arguments); return E14_BG && typeof h === 'string' ? e14Banner() + h.replace(/<div class="card"><h3>⏩ Simulate ahead[\s\S]*?<\/div><\/div><\/div>/, '') : h; }; })(hqHome);

// ---------------- engineer advice you can answer ----------------
if (typeof e13EngLog === 'function') { const _e14el = e13EngLog; e13EngLog = function (race, c, s, radioToo) {
  if (!e14on('e14Ans') || !radioToo || !c.player) return _e14el.apply(this, arguments);
  _e14el(race, c, s, false);
  let acts = null;
  if (/^Box for /.test(s)) acts = [['Box', 'e14box'], ['Stay out', 'e14stay']];
  else if (/^Stay out:/.test(s)) acts = [['Box anyway', 'e14box'], ['OK', 'e14ok']];
  else if (/Safety Car|VSC/.test(s)) acts = [['Box', 'e14box'], ['Stay out', 'e14stay']];
  else if (/undercut/.test(s)) acts = [['Cover him', 'e14cover'], ['Ignore', 'e14ok']];
  else if (/Pit window opens/.test(s)) acts = [['Box now', 'e14box'], ['Extend the stint', 'e14ext']];
  else if (/drop-off/.test(s)) acts = [['Box', 'e14box'], ['Extend', 'e14ext']];
  if (typeof radio === 'function' && race.radio) { radio(race, c, s, acts); if (acts && race.radio[0]) race.radio[0].e14 = { cover: (s.match(/^(\w{3}) is/) || [])[1] || null }; }
}; }
// the engineer also calls the pit window by the tyres (once a stint), so there is always a call to answer
hxChain('onLap', race => {
  if (!e14on('e14Ans') || !e13on('e13Eng') || !race.started || race.G !== G || !G.player || race.done || race.sc || race.vsc) return;
  e13Quiet(() => { try {
    const ord = race._ord || race.order().filter(x => !x.out && !x.finished), loss = typeof e10PitLoss === 'function' ? e10PitLoss(race) : 23;
    race.cars.filter(c => c.player && !c.out && !c.finished && 'SMH'.includes(c.tyre)).forEach(c => {
      const left = race.laps - c.laps, X = c.e14w || (c.e14w = {}); if (X.st === c.stops || left < 6 || c.wear < (c.planStop || 0.6) - (typeof e15WinOff === 'function' ? e15WinOff() : 0.08)) return; X.st = c.stops;
      const i = ord.indexOf(c); let drop = 0; for (let k = i + 1; k < ord.length; k++) { if (e2Gap(race, c, ord[k]) < loss) drop++; else break; }
      const nt = race.slick(c, left) || 'M';
      e13EngLog(race, c, `Pit window opens: tyres at ${Math.round(c.wear * 100)}%, ${TYRES[nt].name}s ready. We'd rejoin ${drop ? `behind ${drop} car${drop > 1 ? 's' : ''}` : 'in clear air'}; extending costs about ${(2.8 * (c.wear + 0.1) ** 2 - 2.8 * c.wear ** 2).toFixed(1)}s a lap more.`, true);
    });
  } catch (e) { } });
});
if (typeof radioAction === 'function') { const _e14ra = radioAction; radioAction = function (race, id, act) {
  if (!String(act).startsWith('e14')) return _e14ra.apply(this, arguments);
  const r = race.radio.find(x => x.id === id); if (!r) return; const c = r.c; r.actions = null; r.answer = act; const left = race.laps - c.laps;
  const W = race.weatherOn && typeof e13Cross === 'function' ? e13Cross(race, c) : null, plan = c.e11 && c.e11.plans && (c.e11.choice ? c.e11.plans.find(p => p.k === c.e11.choice) : c.e11.plans[0]);
  if (act === 'e14box') { c.pitReq = W && W.comp !== c.tyre && (W.box || W.wait) ? W.comp : (plan && plan.tyres && plan.tyres[0]) || race.slick(c, left) || 'M'; race.msg(`📻 ${c.d.code}: "Box, box." (${TYRES[c.pitReq].name}s)`, false); }
  if (act === 'e14stay') { c.e14hold = c.laps + 3; race.msg(`📻 ${c.d.code}: "Staying out."`, false); }
  if (act === 'e14ext') { c.e14ext = (c.e14ext || 0) + 0.08; c.e14hold = c.laps + 2; race.msg(`📻 ${c.d.code}: "Extending the stint."`, false); }
  if (act === 'e14cover') { const b = race.cars.find(x => x.d.code === (r.e14 && r.e14.cover)); if (b) { c.e14cov = { id: b.d.id, stops: b.stops, until: c.laps + 4 }; race.msg(`📻 ${c.d.code}: "Copy, we'll cover ${b.d.code}."`, false); } }
};
}
Race.prototype.aiPit = (function (prev) { return function (c) {
  const comp = prev.apply(this, arguments);
  try {
    if (!c.player) return comp;
    if (c.e14cov) { const b = this.cars.find(x => x.d.id === c.e14cov.id); if (c.laps > c.e14cov.until || !b) c.e14cov = null; else if (b.stops > c.e14cov.stops || b.pitT > 0) { c.e14cov = null; return this.slick(c, this.laps - c.laps) || c.tyre; } }
    if (c.e14hold != null && c.laps < c.e14hold && comp && 'SMH'.includes(comp) && 'SMH'.includes(c.tyre) && c.wear < 0.9) return null;
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);
hxChain('onPit', (race, c) => { if (c.e14ext) { c.e14ext = 0; } c.e14hold = null; });
Race.prototype.wearRate = (function (prev) { return function (c) { const r = prev.apply(this, arguments); return c.e14ext ? r * (1 - Math.min(0.15, c.e14ext)) : r; }; })(Race.prototype.wearRate); // nursing the tyres
lapTimeFor = (function (prev) { return function (G0, c, track, o) { const lt = prev.apply(this, arguments); return c && c.e14ext && o && !o.quali ? lt + c.e14ext * 2.5 : lt; }; })(lapTimeFor);

// ---------------- protests ----------------
const E14_PROT = [
  { k: 'yellow', why: 'overtaking under yellow flags', p: 0.3, pen: 10, tech: false },
  { k: 'limits', why: 'leaving the track and gaining an advantage', p: 0.35, pen: 5, tech: false },
  { k: 'release', why: 'an unsafe release from the pit stop', p: 0.25, pen: 5, tech: false },
  { k: 'flex', why: 'a rear wing that flexes at speed', p: 0.08, pen: 0, tech: true, y: 1980 },
  { k: 'fuel', why: 'exceeding the fuel-flow limit', p: 0.12, pen: 0, tech: true, y: 2014 },
  { k: 'floor', why: 'an illegal floor', p: 0.06, pen: 0, tech: true, y: 1983 }
];
const e14Fmt = () => { try { return typeof WK !== 'undefined' && WK && ['ld', 'ar', 'cc', 'kos', 'th', 'grp', 'heats', 'h2h', 'elim', 'cw', 'pelim', 'q16', 'rot', 'pot', 'endu', 'mix', 'dice', 'gamble', 'lot'].some(k => WK[k]); } catch (e) { return false; } }; // special formats keep their own results
function e14Amend(R, row, sec, dsq) { // apply a penalty after the race and re-sort the classification
  const c = row.c;
  if (dsq) { c.out = 'Disqualified (protest)'; row.out = c.out; row.time = null; }
  else { if (row.time != null) row.time += sec; c.penalty = (c.penalty || 0) + sec; c.finishT = (c.finishT || 0) + sec; }
  const fin = R.result.filter(r => r.time != null).sort((a, b) => (b.laps - a.laps) || (a.time - b.time)), rest = R.result.filter(r => r.time == null);
  R.result = fin.concat(rest); R.result.forEach((r, i) => r.pos = i + 1);
}
Race.prototype.finish = (function (prev) { return function () {
  const was = this.done, r = prev.apply(this, arguments);
  try {
    if (was || !e14on('e14Prot') || !this.result || this.sprint || !this.e2 || !this.e2.std || e14Fmt()) return r;
    const rng = e9Mulberry(e9HashU((this.e9seed || 1) + ':protest')); if (rng() > 0.14) return r;
    const fin = this.result.filter(x => x.time != null).slice(0, 10); if (fin.length < 3) return r;
    const i = 1 + Math.floor(rng() * (fin.length - 1)), tgt = fin[i - 1], by = fin[i]; if (!tgt || !by || tgt.c.t === by.c.t) return r;
    const opts = E14_PROT.filter(p => !p.y || this.G.year >= p.y), P = opts[Math.floor(rng() * opts.length)];
    const odds = P.p * (P.k === 'limits' ? 1 + (tgt.c.p3tl || 0) * 0.3 : 1), up = rng() < odds;
    this.e14prot = { by: by.c.t.name, byC: by.c.d.code, tgt: tgt.c.d.code, tgtId: tgt.id, why: P.why, up, pen: P.tech ? 'dsq' : P.pen };
    this.msg(`📝 ${by.c.t.name} protests ${tgt.c.d.code} for ${P.why}`, tgt.c.player || by.c.player);
    if (tgt.c.player && this.G === G && typeof e15on === 'function' && e15on('e15Hear')) { this.e15hear = { by: by.c.t.name, tgt: tgt.c.d.code, tgtId: tgt.id, k: P.k }; this.e14prot.pending = 1; this.msg(`⚖️ The stewards will hear the protest against ${tgt.c.d.code} after the race`, true); return r; }
    if (up) { e14Amend(this, tgt, P.pen, P.tech); this.msg(`⚖️ Protest upheld: ${tgt.c.d.code} ${P.tech ? 'is DISQUALIFIED' : `gets a ${P.pen}-second time penalty`}`, true); }
    else this.msg(`⚖️ Protest dismissed: ${tgt.c.d.code}'s result stands`, false);
  } catch (e) { }
  return r;
}; })(Race.prototype.finish);
A.e14protest = el => {
  const R = RACE, id = el.dataset.d, k = el.dataset.v; if (!R || !R.result || R.e14mine) return; const row = R.result.find(x => x.id === id); if (!row || row.time == null) return;
  const P = E14_PROT.find(p => p.k === k); if (!P) return; const me = G.teams[G.player]; if (!me) return; R.e14mine = 1; me.money -= 0.1;
  const rng = e9Mulberry(e9HashU((R.e9seed || 1) + ':myprot:' + id + ':' + k)), up = rng() < P.p * 0.8;
  if (!up) { news(G, `📝 The stewards dismiss ${me.name}'s protest against ${row.c.d.name} (${P.why}). The protest fee is kept.`); toast('Protest dismissed'); autosave(); render(); return; }
  const before = R.result.filter(r => r.time != null).map(r => r.id); e14Amend(R, row, P.pen, P.tech); const after = R.result.filter(r => r.time != null).map(r => r.id);
  const Pts = (G.rules && G.rules.points) || POINTS, pts = (a, i) => { const j = a.indexOf(i); return j >= 0 && j < Pts.length ? Pts[j] : 0; };
  new Set(before.concat(after)).forEach(i => { const dp = pts(after, i) - pts(before, i); if (!dp) return; const d = G.drivers[i]; if (d) { d.pts = (d.pts || 0) + dp; const t = G.teams[d.team]; if (t) t.pts = (t.pts || 0) + dp; } });
  news(G, `📝 Protest upheld: ${row.c.d.name} ${P.tech ? 'is disqualified' : `gets ${P.pen} seconds`} after ${me.name}'s protest (${P.why}). The classification has been amended.`);
  toast('Protest upheld — classification amended'); autosave(); render();
};
if (typeof wkResults === 'function') wkResults = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (!e14on('e14Prot') || typeof RACE === 'undefined' || !RACE || !RACE.result || RACE.sprint) return h;
  let card = '';
  const P = RACE.e14prot; if (P && !P.pending) card += `<div class="small" style="margin-top:4px">📝 ${esc(P.by)} protested ${esc(P.tgt)} for ${esc(P.why)} — <b>${P.up ? (P.pen === 'dsq' ? 'upheld: disqualified' : `upheld: +${P.pen}s`) : 'dismissed'}</b>.</div>`;
  if (!G.spectator && !RACE.e14mine) {
    const fin = RACE.result.filter(r => r.time != null), mine = fin.findIndex(r => r.c && r.c.player);
    if (mine > 0) { const a = fin[mine - 1]; if (a && !a.c.player) card += `<div class="row" style="margin-top:6px"><span class="sp small">Protest ${esc(a.c.d.name)} (ahead of your best car) — fee $0.1M:</span>${E14_PROT.filter(p => !p.y || G.year >= p.y).slice(0, 4).map(p => `<button class="sm" data-a="e14protest" data-d="${a.id}" data-v="${p.k}" title="${esc(p.why)}">${p.k === 'yellow' ? 'Yellow flags' : p.k === 'limits' ? 'Track limits' : p.k === 'release' ? 'Unsafe release' : p.k === 'flex' ? 'Flexi-wing' : p.k === 'fuel' ? 'Fuel flow' : 'Floor'}</button>`).join('')}</div>`; }
  }
  return card ? `<div class="card" style="margin-bottom:10px"><b>📝 Protests</b>${card}</div>` + h : h;
}; })(wkResults);

// ---------------- weather radar quality by era ----------------
const E14_RAD = [[1950, { see: 1, err: 0.25 }], [1980, { see: 2, err: 0.2 }], [1995, { see: 3, err: 0.12 }], [2005, { see: 4, err: 0.07 }], [2013, { see: 6, err: 0.03 }]];
if (typeof e13WetPath === 'function') { const _e14wp = e13WetPath; e13WetPath = function (race, H, see) {
  if (!e14on('e14Radar')) return _e14wp.apply(this, arguments);
  const R = e14Era(E14_RAD, race.G.year), s = Math.min(see, R.see);
  const P0 = race.plan; const rng = e9Mulberry(e9HashU((race.e9seed || 1) + ':radar:' + race.leaderLap)); // an older forecast misjudges how hard and when
  race.plan = (P0 || []).map(p => ({ lap: p.lap + (R.err > 0.1 && rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0), target: clamp(p.target + (rng() - 0.5) * 2 * R.err, 0, 1) }));
  try { return _e14wp.call(this, race, H, s); } finally { race.plan = P0; }
}; }
if (typeof e6Radar === 'function') { const _e14r = e6Radar; e6Radar = function (race) { const o = _e14r.apply(this, arguments); try { if (o && e14on('e14Radar') && o.incoming) { const s = e14Era(E14_RAD, race.G.year).see; if (o.incoming > s) { o.incoming = 0; o.show = race.wet > 0.03; } } } catch (e) { } return o; }; }
