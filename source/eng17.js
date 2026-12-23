// ===================== RACE ENGINE 4.8 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.8".
//  · Qualifying gaps per era: the spread of car performance in qualifying is scaled per era so the gap from pole to
//    tenth lands near each era's (approximate) real value; pole times stay on the 4.4 calibration.
//  · Evidence from the race data: hearings judge what the race recorded (track-limit warnings, passes under yellow,
//    who was behind in a collision, plank wear, fuel left), and the right evidence shows it — for or against you.
//  · Video captions: replays and saved videos show the round, lap, the top three and the race messages of the moment.
//  · Morale from refused calls: a driver proved right or wrong after refusing a call gains or loses morale, and the
//    relationship with the race engineer changes.
//  · Named aerodynamicists: senior aerodynamicists with names, ratings, salaries and contracts; a contract protects
//    against poaching, a buyout breaks it.
//  · Strategy what-ifs before the start: your plans compared in background runs from the grid, same luck for each.
//  · Heat and humidity: humid, hot races tire drivers more and are harder on engines and cooling.
//  · Legal team: hire a legal team that improves the odds at hearings, reviews and appeals (outside the cost cap).
//  · Championship what-ifs from any round: replay the title from any round of the season with different luck.
//  · Onboard camera with the pit board: a cockpit view of the car you follow; the pit board shows as it passes the pits.

Object.assign(SIM_DEF, { e17QGap: true, e17Ev: true, e17Cap: true, e17Mor: true, e17Aero: true, e17Strat: true, e17Heat: true, e17Law: true, e17Any: true, e17Onb: true });
SIM_UI.push(['Race engine 4.8', [
  ['e17QGap', 'Qualifying gaps per era', 'bool'], ['e17Ev', 'Evidence from the race data', 'bool'], ['e17Cap', 'Video captions', 'bool'],
  ['e17Mor', 'Morale from refused calls', 'bool'], ['e17Aero', 'Named aerodynamicists', 'bool'], ['e17Strat', 'Strategy what-ifs before the start', 'bool'],
  ['e17Heat', 'Heat and humidity', 'bool'], ['e17Law', 'Legal team', 'bool'], ['e17Any', 'Championship what-ifs from any round', 'bool'], ['e17Onb', 'Onboard camera with the pit board', 'bool']]]);
const e17on = k => { try { return !!simC(k); } catch (e) { return false; } };

// ---------------- qualifying gaps per era ----------------
// Scaling the car and driver spread in qualifying hardly moved the gaps (measured): most of the gap from pole to
// tenth comes from each run's own variation (traffic, mistakes, used tyre sets). So every session's run times are
// drawn towards the session's fastest run by an era factor; the pole time itself stays on the 4.4 calibration.
const E17_QK = [[1950, 0.75], [1994, 0.55], [2006, 0.45], [2010, 0.8], [2014, 0.5], [2022, 0.3]];
let E17_QX = null; // calibration override
if (typeof QualiLive === 'function') QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e17on('e17QGap') || this.wet > 0.25) return;
      const k = E17_QX != null ? E17_QX : e14Era(E17_QK, G0.year); if (k >= 1) return;
      let best = Infinity; this.cars.forEach(c => c.runs.forEach(r => { if (!r.crash && r.fly < best) best = r.fly; })); if (!isFinite(best)) return;
      this.cars.forEach(c => c.runs.forEach(r => { if (!r.crash) r.fly = best + (r.fly - best) * k; }));
    } catch (e) { }
  }
};

// ---------------- evidence from the race data ----------------
// what the race recorded about each car: passes under yellow and pit releases next to another car (track-limit
// warnings, kerb use and fuel are already recorded by earlier engines)
hxChain('onStep', race => {
  try {
    if (!e17on('e17Ev') || !race.started || !race.e2) return; race._e17k = (race._e17k || 0) + 1; if (race._e17k % 4) return;
    const Y = race.e2.yel, on = Y && race.t < Y.until, ord = race._ord || race.order().filter(x => !x.out && !x.finished);
    if (on && race.e17pos) ord.forEach((c, i) => { const p0 = race.e17pos.get(c); if (p0 != null && i < p0 && !(c.pitT > 0)) { const passed = ord.slice(i + 1, p0 + 1).filter(x => !(x.pitT > 0) && !x.out); if (passed.length) c.e17yp = (c.e17yp || 0) + 1; } });
    race.e17pos = new Map(ord.map((c, i) => [c, i]));
    (race.p3inv || []).forEach(v => { if (v.e17p == null && v.c) v.e17p = v.other ? (v.c.dist < v.other.dist ? 0.65 : 0.3) : null; });
  } catch (e) { }
});
hxChain('onPit', (race, c) => { try { if (!e17on('e17Ev')) return; const n = race.cars.filter(x => x !== c && !x.out && x.pitT > 0 && Math.abs(x.dist - c.dist) < 40).length; if (n) c.e17rel = (c.e17rel || 0) + n; } catch (e) { } });
function e17Truth(kind, c, v) { // the chance the offence really happened, from the race data
  if (!c) return 0.35; const k = String(kind || '').toLowerCase();
  if (/limit|track|advantage/.test(k)) return clamp(0.12 + 0.18 * (c.p3tl || 0), 0.05, 0.95);
  if (/yellow/.test(k)) return clamp(0.1 + 0.4 * (c.e17yp || 0), 0.05, 0.95);
  if (/release|pit/.test(k)) return clamp(0.15 + 0.35 * (c.e17rel || 0), 0.05, 0.95);
  if (/collision|contact/.test(k)) return v && v.e17p != null ? v.e17p : 0.45;
  if (/floor|plank/.test(k)) return clamp(0.15 + ((c.e8 && c.e8.k) || 0) * 2, 0.05, 0.9);
  if (/fuel/.test(k)) return clamp(0.15 + Math.max(0, -((c.e2 && c.e2.fuel) || 0) - 2) * 0.15, 0.05, 0.9);
  return 0.35;
}
const E17_SEES = { onboard: /limit|track|advantage|yellow|collision|contact/, telemetry: /yellow|release|pit|fuel|flex|floor|plank/, tele: /yellow|release|pit|fuel|flex|floor|plank|blue|speed/ };
function e17Guilty(seed, kind, c, v) { return e9Mulberry(e9HashU(seed + ':truth:' + (c && c.d.id) + ':' + kind))() < e17Truth(kind, c, v); }
function e17Odds(R, H, ev, P, odds) {
  try {
    if (!e17on('e17Ev')) return odds * e17LawK(H.mine);
    const row = R.result.find(x => x.id === H.tgtId), c = row && row.c, kind = H.k + ' ' + (P.why || ''), sees = E17_SEES[ev];
    H.e17truth = +e17Truth(kind, c).toFixed(2);
    if (sees && sees.test(kind)) { const g = e17Guilty(R.e9seed || 1, kind, c); H.e17shown = g ? 'guilty' : 'clear'; return clamp((g ? 0.85 : 0.08) * e17LawK(H.mine), 0, 0.95); } // the evidence shows what happened — for or against you
    return clamp(odds * e17LawK(H.mine), 0, 0.95);
  } catch (e) { return odds; }
}
if (typeof e16InvR === 'function') { const _r = e16InvR; e16InvR = function (S, v, r) {
  if (!v.e16ev || !e17on('e17Ev')) return _r.apply(this, arguments);
  const why = String(v.why || '').toLowerCase(), sees = E17_SEES[v.e16ev];
  if (!sees || !sees.test(why)) return _r.apply(this, arguments);
  const g = e17Guilty(S.e9seed || 1, why, v.c, v); v.e17shown = g ? 'guilty' : 'clear'; return g ? Math.max(r, 0.5 + r * 0.5) : Math.min(r, r * 0.4); }; }
if (typeof e16InvSec === 'function') { const _s = e16InvSec; e16InvSec = function (S, v, sec) { if (v.e17shown === 'clear' && v.fixed != null) return 0; if (v.e17shown === 'guilty') return sec; return _s.apply(this, arguments); }; }

// ---------------- legal team ----------------
const E17_LAW = [{ name: 'No legal team', fee: 0 }, { name: 'Standard legal team', fee: 0.6 }, { name: 'Top legal firm', fee: 1.5 }];
function e17Tier() { return e17on('e17Law') && G && G.e17law && G.e17law.y === G.year ? G.e17law.t : 0; }
function e17LawK(mine) { const t = e17Tier(); return mine ? [1, 1.15, 1.3][t] : [1, 0.85, 0.7][t]; }
function e17RevRef() { return [0.8, 0.75, 0.68][e17Tier()]; }
A.e17law = el => { const t = +el.dataset.v; G.e17law = { y: G.year, t }; toast(E17_LAW[t].name + (t ? ` — ${fmtM(E17_LAW[t].fee)} a season, outside the cost cap` : '')); autosave(); render(); };
if (typeof e16Legal === 'function') { const _l = e16Legal; e16Legal = function (kind, why) { const c = _l.apply(this, arguments); try { const t = e17Tier(); if (c && t) { const back = +(c * (t === 1 ? 0.2 : 0.4)).toFixed(3), me = G.teams[G.player], L = G.e16legal; me.money += back; L.total = +(L.total - back).toFixed(3); if (L.items[0]) L.items[0].cost = +(L.items[0].cost - back).toFixed(3); return c - back; } } catch (e) { } return c; }; }
if (typeof e13IcaResolve === 'function') { const _ica = e13IcaResolve; e13IcaResolve = function (G0) { const t = e17Tier(), k = [1, 1.3, 1.6][t], save = Object.assign({}, E13_ICA_P); if (t) Object.keys(E13_ICA_P).forEach(x => E13_ICA_P[x] = Math.min(0.6, E13_ICA_P[x] * k)); try { return _ica.apply(this, arguments); } finally { Object.assign(E13_ICA_P, save); } }; }
applyRaceResult = (function (prev) { return function (G0, race) { const out = prev.apply(this, arguments); try { if (race && !race.sprint && G0 === G && e17Tier() && G0.cal.length) { const fee = E17_LAW[e17Tier()].fee / G0.cal.length, me = G0.teams[G0.player]; if (me) { me.money -= fee; const L = G0.e16legal && G0.e16legal.y === G0.year ? G0.e16legal : (G0.e16legal = { y: G0.year, total: 0, items: [] }); L.total = +(L.total + fee).toFixed(3); L.retainer = +((L.retainer || 0) + fee).toFixed(3); } } } catch (e) { } return out; }; })(applyRaceResult);
if (typeof hqFinance === 'function') hqFinance = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e17on('e17Law') || typeof h !== 'string' || G.spectator) return h; const t = e17Tier();
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>🧑‍⚖️ Legal team</h3><div class="small mut">${E17_LAW[t].name}. A legal team improves your odds at hearings (as the accused and as the accuser), right-of-review requests and the Court of Appeal, and does much of the work in house (lower costs per case). The retainer is a legal cost, so it is outside the cost cap.</div><div class="row" style="margin-top:8px">${E17_LAW.map((L, i) => `<button class="sm ${i === t ? 'on' : ''}" data-a="e17law" data-v="${i}">${L.name}${L.fee ? ` ${fmtM(L.fee)}/season` : ''}</button>`).join('')}</div></div></div>`); } catch (e) { return h; } }; })(hqFinance);

// ---------------- video captions ----------------
hxChain('onStep', race => { try { if (!e17on('e17Cap') || !race.highlights || !race.highlights.length) return; const h = race.highlights[race.highlights.length - 1]; if (h.msgs || !h.frames || !h.frames.length) return; const a = h.frames[0].t, b = h.frames[h.frames.length - 1].t; h.msgs = (race.log || []).filter(x => x.t >= a - 2 && x.t <= b + 2).slice(0, 8).map(x => ({ t: x.t, s: String(x.s).slice(0, 90) })).reverse(); } catch (e) { } });
if (typeof e15Pack === 'function') { const _p = e15Pack; e15Pack = function (H, clip, score) { const p = _p.apply(this, arguments); try { if (p && clip.msgs && clip.frames && clip.frames.length) p.m = clip.msgs.slice(0, 6).map(x => [+(x.t - clip.frames[0].t).toFixed(1), x.s]); } catch (e) { } return p; }; }
if (typeof e15Unpack === 'function') { const _u = e15Unpack; e15Unpack = function (P) { const o = _u.apply(this, arguments); try { if (P.m && o.H.clips[0]) o.H.clips[0].msgs = P.m.map(([dt, s]) => ({ t: P.t0 + dt, s })); } catch (e) { } return o; }; }
function e17Caption() {
  const cv = document.getElementById('cv'); if (!cv || !REPLAY || !REPLAY.clip || !RACE) return; const ctx = cv.getContext('2d'), w = cv._w, h = cv._h, clip = REPLAY.clip, fr = clip.frames; if (!fr || !fr.length) return;
  const t = Math.min(fr[fr.length - 1].t, fr[0].t + (performance.now() - REPLAY.start) / 1000 * 4); let f = fr[0]; for (const x of fr) if (x.t <= t) f = x;
  const ix = f.d.map((v, i) => [v, i]).filter(x => x[0] != null && x[0] > -1e8).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => RACE.cars[x[1]] ? RACE.cars[x[1]].d.code : '?');
  const msgs = (clip.msgs || []).filter(m => m.t <= t + 1 && m.t >= t - 10).slice(-2);
  ctx.save(); ctx.setTransform(cv._dpr || 1, 0, 0, cv._dpr || 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(0, h - 58 - msgs.length * 16, w, 58 + msgs.length * 16);
  ctx.fillStyle = '#fff'; ctx.font = '700 13px system-ui,sans-serif'; ctx.fillText(`${RACE.track.short || ''} ${RACE.G ? RACE.G.year : ''} · LAP ${clip.lap} · ${clip.label}`, 12, h - 38 - msgs.length * 16);
  ctx.font = '600 12px ui-monospace,monospace'; ctx.fillStyle = '#ffd400'; ctx.fillText(`P1 ${ix[0] || ''}   P2 ${ix[1] || ''}   P3 ${ix[2] || ''}`, 12, h - 20 - msgs.length * 16);
  ctx.font = '12px system-ui,sans-serif'; ctx.fillStyle = '#ddd'; msgs.forEach((m, i) => ctx.fillText(m.s, 12, h - 10 - (msgs.length - 1 - i) * 16));
  ctx.restore();
}
if (typeof drawRace === 'function') drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (e17on('e17Cap') && typeof E13_VIEW !== 'undefined' && E13_VIEW && REPLAY) e17Caption(); } catch (e) { } return r; }; })(drawRace);

// ---------------- morale from refused calls ----------------
if (typeof e6Fit === 'function') { const _f = e6Fit; e6Fit = function (G0, d) { const v = _f.apply(this, arguments); try { if (e17on('e17Mor') && G0 && G0.e6eng && G0.e6eng[d.id] && G0.e6eng[d.id].e17rel) return clamp(v + G0.e6eng[d.id].e17rel, 0, 1); } catch (e) { } return v; }; }
if (typeof radioAction === 'function') { const _ra = radioAction; radioAction = function (race, id, act) {
  const r = race && race.radio ? race.radio.find(x => x.id === id) : null, c = r ? r.c : null, pos0 = c ? race.order().indexOf(c) : -1;
  const out = _ra.apply(this, arguments);
  try {
    if (e17on('e17Mor') && c && c.player && race.radio[0] && race.radio[0].c === c && typeof E16_NO !== 'undefined' && Object.values(E16_NO).some(L => L.includes(race.radio[0].txt)))
      (race.e17ref = race.e17ref || []).push({ id: c.d.id, pos0, lap: c.laps, act: String(act) });
  } catch (e) { }
  return out;
}; }
hxChain('onLap', race => {
  try {
    if (!e17on('e17Mor') || !race.e17ref || !race.e17ref.length || race.G !== G) return; const ord = race.order();
    race.e17ref = race.e17ref.filter(E => {
      const c = race.cars.find(x => x.d.id === E.id); if (!c || c.out) return false; if (c.laps < E.lap + 6 && !c.finished) return true;
      const right = ord.indexOf(c) <= E.pos0, d = c.d, Eng = typeof e6Eng === 'function' ? e6Eng(race.G, d) : null;
      d.morale = clamp((d.morale != null ? d.morale : 70) + (right ? 3 : -3), 0, 100);
      if (Eng) Eng.e17rel = clamp((Eng.e17rel || 0) + (right ? -0.03 : 0.02), -0.15, 0.15);
      (race.e13eng = race.e13eng || []).unshift({ lap: race.leaderLap, code: d.code, s: right ? `${d.code} refused the call and was proved right: morale +3, but the bond with the engineer suffers` : `${d.code} refused the call and it cost places: morale −3; next time the engineer's word carries more weight` });
      return false;
    });
  } catch (e) { }
});

// ---------------- named aerodynamicists ----------------
const E17_FN = ['Marco', 'Elena', 'James', 'Sofia', 'Henrik', 'Aiko', 'Paolo', 'Claire', 'Tomás', 'Ingrid', 'Rafael', 'Mei', 'Oliver', 'Nadia', 'Lukas', 'Priya', 'Andrés', 'Hannah', 'Kenji', 'Amélie'];
const E17_LN = ['Bertolini', 'Hargreaves', 'Lindqvist', 'Moreau', 'Castellano', 'Okafor', 'Varga', 'Whitcombe', 'Takahashi', 'Delacroix', 'Novak', 'Ferreira', 'Halvorsen', 'Rossetti', 'Kowalski', 'Brandt', 'Ishikawa', 'Mendoza', 'Fairclough', 'Dubois'];
function e17Aero(G0) {
  if (!G0 || !G0.teams) return null; const S = G0.e17aero || (G0.e17aero = { y: G0.year, list: [] });
  Object.values(G0.teams).forEach(t => { if (S.list.some(s => s.team === t.id)) return; const r = e7R(t.id + ':aerostaff'), i = S.list.length;
    const rating = Math.round(clamp(60 + ((t.aero || 70) - 70) * 0.8 + r * 15, 55, 97)); S.list.push({ id: 'ae' + t.id + i, name: `${E17_FN[Math.floor(e7R(t.id + 'fn') * E17_FN.length)]} ${E17_LN[Math.floor(e7R(t.id + 'ln') * E17_LN.length)]}`, team: t.id, rating, salary: +(0.5 + rating / 50).toFixed(2), years: 1 + Math.floor(r * 3) }); });
  if (S.y !== G0.year) { S.y = G0.year; S.list.forEach(s => { s.years = Math.max(0, s.years - 1); if (!s.years && s.team !== G0.player && e7R(s.id + ':renew:' + G0.year) < 0.7) s.years = 2; }); }
  return S;
}
const e17StaffOf = (G0, tid) => (e17Aero(G0) || { list: [] }).list.filter(s => s.team === tid);
// a move needs someone whose contract is running out; a contract of two years or more protects (a buyout breaks it)
applyRaceResult = (function (prev) { return function (G0, race) {
  const M0 = G0.e16mv && G0.e16mv.y === G0.year ? G0.e16mv.list.length : 0; const out = prev.apply(this, arguments);
  try {
    if (!e17on('e17Aero') || !G0.e16mv || G0.e16mv.y !== G0.year) return out; const S = e17Aero(G0);
    G0.e16mv.list.slice(M0).forEach(m => { if (m.sid) return; const s = S.list.filter(x => x.team === m.from && x.years <= 1).sort((a, b) => b.rating - a.rating)[0];
      if (!s) { m.done = 1; m.blocked = 1; if (m.from === G0.player) news(G0, `📝 ${G0.teams[m.to].name} tried to hire your senior aerodynamicist, but the contract protects you.`); return; } m.sid = s.id; s.moving = m.to;
      if (m.from === G0.player) news(G0, `🧑‍🔬 ${s.name} (rating ${s.rating}) is leaving for ${G0.teams[m.to].name}: the contract was running out.`); });
    G0.e16mv.list.filter(m => m.done && m.sid && !m.e17done).forEach(m => { m.e17done = 1; const s = S.list.find(x => x.id === m.sid); if (s) { s.team = m.to; s.moving = null; s.years = 3; const A = typeof e14Ar === 'function' ? e14Ar(G0) : null; if (A && A.t[m.to]) A.t[m.to].ceil = +(A.t[m.to].ceil + (s.rating - 75) * 0.03).toFixed(2); } });
    if (G0.player && G0.cal.length) { const me = G0.teams[G0.player]; if (me) e17StaffOf(G0, G0.player).forEach(s => me.money -= s.salary / G0.cal.length); }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof e14Ar === 'function') { const _ar = e14Ar; e14Ar = function (G0) { const fresh = G0 && G0.teams && (!G0.e14ar || G0.e14ar.y !== G0.year); const A = _ar.apply(this, arguments); try { if (fresh && A && e17on('e17Aero')) Object.values(G0.teams).forEach(t => { const X = A.t[t.id]; const st = e17StaffOf(G0, t.id); if (X && st.length) X.ceil = +(X.ceil + (Math.max(...st.map(s => s.rating)) - 75) * 0.05).toFixed(2); }); } catch (e) { } return A; }; }
const e17Buyout = s => +(s.years > 0 ? 1 + s.rating / 40 + s.years * 1.2 : s.rating / 50).toFixed(2);
A.e17hire = el => { const S = e17Aero(G), s = S.list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me || s.moving || s.team === G.player) return; const cost = e17Buyout(s); if (me.money < cost) return toast('Not enough money for the buyout'); const M = e16Mv(G); if (M.list.some(m => m.to === G.player && !m.done)) return toast('Someone is already on gardening leave to join you');
  me.money -= cost; M.list.push({ from: s.team, to: G.player, at: G.round + 3, y: G.year, sid: s.id }); s.moving = G.player; news(G, `🧑‍🔬 You sign ${s.name} (rating ${s.rating}) from ${G.teams[s.team].name} for ${fmtM(cost)}${s.years ? ' (a contract buyout)' : ''}: three races of gardening leave.`); autosave(); render(); };
A.e17ext = el => { const s = e17Aero(G).list.find(x => x.id === el.dataset.v), me = G.teams[G.player]; if (!s || !me) return; const cost = +(s.salary * 0.6).toFixed(2); if (me.money < cost) return toast('Not enough money'); me.money -= cost; s.years += 2; s.salary = +(s.salary * 1.08).toFixed(2); news(G, `✍️ ${s.name} signs a two-year extension.`); autosave(); render(); };
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  let h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e17on('e17Aero')) return h;
  h = h.replace(/<div class="card"><h3>Aerodynamicists<\/h3>[\s\S]*?<\/div><\/div>(?=<div class="card">|<\/div>\s*$)/, '');
  const S = e17Aero(G), mine = S.list.filter(s => s.team === G.player), rivals = S.list.filter(s => s.team !== G.player && !s.moving).sort((a, b) => b.rating - a.rating).slice(0, 5);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aerodynamicists</h3><div class="small mut">Senior aerodynamicists carry concept knowledge. A contract of two years or more protects against poaching. Hiring one brings a quarter of the concept difference, plus more for a high rating, after three races of gardening leave.</div>${mine.map(s => `<div class="row small" style="margin-top:4px"><span class="sp"><b>${esc(s.name)}</b> · rating ${s.rating} · ${fmtM(s.salary)}/season · ${s.years} year${s.years === 1 ? '' : 's'} left${s.moving ? ' · leaving' : ''}</span><button class="sm" data-a="e17ext" data-v="${s.id}">Extend 2 years ${fmtM(s.salary * 0.6)}</button></div>`).join('')}<div class="small" style="margin-top:8px">Rivals' senior aerodynamicists:</div>${rivals.map(s => `<div class="row small" style="margin-top:3px"><span class="sp">${esc(s.name)} (${esc(G.teams[s.team] ? G.teams[s.team].name : s.team)}) · rating ${s.rating} · ${s.years ? s.years + ' yr contract' : 'free at season end'}</span><button class="sm" data-a="e17hire" data-v="${s.id}">Sign ${fmtM(e17Buyout(s))}</button></div>`).join('')}</div></div>`);
}; })(hqCar);

// ---------------- heat and humidity ----------------
const E17_HUMID = /Singapore|Malaysia|Miami|Brazil|São Paulo|Japan|Japanese|China|Chinese|Hungar|Korea|India|Vietnam|Pacific|Mexico City|Dallas|Detroit|Australian/i, E17_DRY = /Bahrain|Abu Dhabi|Saudi|Qatar|Las Vegas|Mexican|South African|Argentine|Spanish/i;
function e17Hum(race) { if (race.e17hum != null) return race.e17hum; const n = (race.track.short || '') + ' ' + (race.track.name || ''); const base = E17_HUMID.test(n) ? 75 : E17_DRY.test(n) ? 35 : 55; return race.e17hum = Math.round(clamp(base + (e7R(race.track.id + ':hum:' + race.G.year) - 0.5) * 20 + race.wet * 25, 15, 98)); }
hxChain('onLap', race => { try { if (!e17on('e17Heat') || !race.e3 || race.e17hm) return; race.e17hm = 1; const h = e17Hum(race); if (race.G === G && !race.sprint) race.msg(`💧 Air ${Math.round(race.e3.air)}°C, humidity ${h}%${h >= 70 && race.e3.air >= 28 ? ' — a tough day for drivers and cooling' : ''}`, false); } catch (e) { } });
if (typeof e15Fat === 'function') { const _f = e15Fat; e15Fat = function (race, c) { const f = _f.apply(this, arguments); if (!f || !e17on('e17Heat')) return f; const h = e17Hum(race); return f * (1 + Math.max(0, h - 60) * 0.012); }; }
{ const prev = XPH.relMul; XPH.relMul = function (race, c) { let m = prev ? prev.apply(this, arguments) || 1 : 1; try { if (e17on('e17Heat') && race.e3) { const h = e17Hum(race), air = race.e3.air || 25, era = race.G.year < 2006 ? 1.2 : 1; m *= 1 + (Math.max(0, air - 30) * 0.025 + Math.max(0, h - 70) * 0.008) * era; } } catch (e) { } return m; }; }
lapTimeFor = (function (prev) { return function (G0, c, track, o) { let lt = prev.apply(this, arguments); try { if (o && !o.quali && e17on('e17Heat') && typeof RACE !== 'undefined' && RACE && RACE.track === track && RACE.e3 && RACE.e17hum != null) lt += Math.max(0, RACE.e3.air - 30) * 0.01 + Math.max(0, RACE.e17hum - 75) * 0.003; } catch (e) { } return lt; }; })(lapTimeFor); // thinner, hotter air: a little less power for everyone

// ---------------- strategy what-ifs before the start ----------------
const E17_SRUN = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; WK.e17plan = {}; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.cars.forEach(c => { if (c.player) { c.auto = true; c.e11 = c.e11 || {}; c.e11.choice = D.plan; } }); RACE.started = true; let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } const P = (G.rules && G.rules.points) || POINTS; return RACE.cars.filter(c => c.player).map(c => { const i = RACE.result.findIndex(r => r.c === c); const row = RACE.result[i]; return [c.d.id, row && row.time != null ? i + 1 : 99, row && row.time != null && i < P.length ? P[i] : 0]; }); })()";
let E17_SW = null;
A.e17strat = el => {
  if (E17_SW || (typeof E16_RW !== 'undefined' && E16_RW) || !WK || WK.stage !== 'grid') return; const n = +el.dataset.v || 6, plans = ['A', 'B', 'C'], W = typeof e15Workers === 'function' ? e15Workers(2) : []; if (!W.length) return toast('Background threads are not available in this browser');
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G), jobs = []; plans.forEach(p => { for (let k = 0; k < n; k++) jobs.push({ p, seed: e9HashU(base + ':stratwhatif:' + G.round + ':' + k) }); }); // the same luck for every plan
  E17_SW = { n: jobs.length, done: 0, res: [], workers: W };
  let next = 0; const go = wk => { if (!E17_SW || next >= jobs.length) return; const J = jobs[next++]; wk.ev(E17_SRUN, { g, w, seed: J.seed, plan: J.p }).then(r => { if (!E17_SW) return; E17_SW.res.push({ p: J.p, r }); E17_SW.done++; if (E17_SW.done >= E17_SW.n) e17StratDone(); else { const b = document.getElementById('e17sw'); if (b) b.outerHTML = e17StratCard(); go(wk); } }).catch(() => { toast('Strategy what-if failed'); e17StratStop(); }); };
  W.forEach(go); render();
};
function e17StratStop() { if (!E17_SW) return; E17_SW.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E17_SW = null; render(); }
A.e17stratstop = () => e17StratStop();
function e17StratDone() {
  const R = E17_SW, S = {}; R.res.forEach(({ p, r }) => r.forEach(([id, pos, pts]) => { const k = id + ':' + p, s = S[k] || (S[k] = { id, p, pos: 0, pts: 0, n: 0, fin: 0 }); s.n++; s.pts += pts; if (pos < 99) { s.pos += pos; s.fin++; } }));
  WK.e17strat = Object.values(S).map(s => [s.id, s.p, s.fin ? +(s.pos / s.fin).toFixed(1) : null, +(s.pts / s.n).toFixed(1)]);
  R.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E17_SW = null; render();
}
A.e17plan = el => { WK.e17plan = WK.e17plan || {}; WK.e17plan[el.dataset.d] = el.dataset.v; toast(`${G.drivers[el.dataset.d].name} starts on Plan ${el.dataset.v}`); render(); };
hxChain('raceInit', race => { try { if (typeof WK !== 'undefined' && WK && WK.e17plan && race.G === G && !race.sprint) race.cars.forEach(c => { const k = WK.e17plan[c.d.id]; if (c.player && k) { c.e11 = c.e11 || {}; c.e11.choice = k; } }); } catch (e) { } });
function e17StratCard() {
  if (!e17on('e17Strat') || !WK || WK.stage !== 'grid' || G.spectator) return '';
  if (E17_SW) return `<div class="card" id="e17sw"><h3>🧮 Strategy what-ifs</h3><div class="small mut">Racing Plans A, B and C from this grid with the same luck for each: ${E17_SW.done} of ${E17_SW.n} runs done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E17_SW.done / E17_SW.n * 100))}%"></i></div><button class="sm" data-a="e17stratstop" style="margin-top:8px">Stop</button></div>`;
  const O = WK.e17strat, mine = myEntries();
  return `<div class="card"><h3>🧮 Strategy what-ifs</h3>${O ? mine.map(e => { const rows = O.filter(x => x[0] === e.d.id).sort((a, b) => b[3] - a[3]); const pick = WK.e17plan && WK.e17plan[e.d.id]; return `<div class="small" style="margin-top:4px"><b>${esc(e.d.name)}</b></div>${rows.map(([id, p, pos, pts]) => `<div class="row small"><span class="sp">Plan ${p}: average P${pos == null ? '—' : pos}, ${pts} pts</span><button class="sm ${pick === p ? 'on' : ''}" data-a="e17plan" data-d="${id}" data-v="${p}">Use Plan ${p}</button></div>`).join('')}`; }).join('') : '<div class="small mut">Race your cars on Plan A, B and C from this grid, several times each with the same luck for every plan, to see which plan pays.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e17strat" data-v="4">4 runs a plan</button><button class="sm" data-a="e17strat" data-v="10">10 runs a plan</button></div></div>`;
}
if (typeof wkGrid === 'function') wkGrid = (function (prev) { return function (sprint) { const h = prev.apply(this, arguments); try { if (!sprint) return e17StratCard() + h; } catch (e) { } return h; }; })(wkGrid);

// ---------------- championship what-ifs from any round ----------------
let E17_SNAP = {}; // the season at the start of each round, kept for this session
startWeekend = (function (prev) { return function () { try { if (e17on('e17Any') && G && !G.needTeam && typeof WK !== 'undefined' && !(WK && WK.round === G.round)) { E17_SNAP[G.year + ':' + G.round] = JSON.stringify(G); } } catch (e) { } return prev.apply(this, arguments); }; })(startWeekend);
function e17FromRound(r) { // the season as it stood before round r: a snapshot from this session, or rebuilt from the results
  const snap = E17_SNAP[G.year + ':' + r]; if (snap) return { g: snap, exact: true };
  const g = JSON.parse(JSON.stringify(G)), P = (g.rules && g.rules.points) || POINTS; g.round = r;
  Object.values(g.drivers).forEach(d => { if (!d.res) return; d.res = d.res.slice(0, r); d.pts = d.res.reduce((a, b) => a + (b || 0), 0); d.wins = d.res.filter(x => x === P[0]).length; });
  Object.values(g.teams).forEach(t => { t.pts = Object.values(g.drivers).filter(d => d.team === t.id).reduce((a, d) => a + (d.pts || 0), 0); });
  return { g: JSON.stringify(g), exact: false };
}
A.e17what = el => {
  if (typeof E15_W === 'undefined' || E15_W) return; const sel = document.getElementById('e17r'), r = sel ? +sel.value : 0, n = +el.dataset.v || 8; if (r >= G.round) return A.e15what(el);
  const W = e15Workers(Math.min(2, n)); if (!W.length) return toast('Background threads are not available in this browser');
  const F = e17FromRound(r), base = e9GameSeed(G); E15_W = { n, done: 0, runs: [], workers: W, r, t0: performance.now(), e17: F.exact ? 'exact' : 'approx' };
  let next = 0; const go = w => { if (!E15_W || next >= n) return; const k = next++; w.ev(E15_RUN, { g: F.g, seed: e9HashU(base + ':whatiffrom:' + r + ':' + k) }).then(res => { if (!E15_W) return; E15_W.runs.push(res); E15_W.done++; if (E15_W.done >= n) { const kind = E15_W.e17; e15Finish(); if (G.e15odds) { G.e15odds.from = r; G.e15odds.kind = kind; } render(); } else { const b = document.getElementById('e15bg'); if (b) b.outerHTML = e15Card(); go(w); } }).catch(() => { toast('What-if run failed'); e15Stop(); }); };
  W.forEach(go); render();
};
if (typeof e15Card === 'function') { const _c = e15Card; e15Card = function () {
  let h = _c.apply(this, arguments); if (!h || !e17on('e17Any') || typeof E15_W === 'undefined' || E15_W || G.round < 1) return h;
  const O = G.e15odds && G.e15odds.y === G.year ? G.e15odds : null;
  if (O && O.from != null) h = h.replace(/After round \d+ \(/, `From round ${O.from + 1}, replayed (${O.kind === 'exact' ? 'exact season state' : 'points rebuilt from the results; cars as they are now'}; `);
  const opts = Array.from({ length: G.round + 1 }, (_, i) => `<option value="${i}" ${i === G.round ? 'selected' : ''}>${i === G.round ? 'Now (round ' + (i + 1) + ')' : 'From round ' + (i + 1) + (E17_SNAP[G.year + ':' + i] ? '' : ' ≈')}</option>`).join('');
  return h.replace(/<div class="row" style="margin-top:8px"><button class="sm" data-a="e15what" data-v="8">8 runs<\/button><button class="sm" data-a="e15what" data-v="20">20 runs<\/button><\/div>/, `<div class="row" style="margin-top:8px"><select id="e17r" class="sm">${opts}</select><button class="sm" data-a="e17what" data-v="8">8 runs</button><button class="sm" data-a="e17what" data-v="20">20 runs</button></div><div class="small mut" style="margin-top:3px">≈ = rebuilt from the results (no snapshot from this session): points are exact, the cars are as they are now.</div>`);
}; }
if (typeof E14_OK !== 'undefined') ['e17what', 'e17strat', 'e17stratstop', 'e17plan', 'e17onb'].forEach(k => E14_OK.add(k));

// ---------------- onboard camera with the pit board ----------------
let E17_ONB = false;
function e17Box() { const cv = document.getElementById('cv'); if (!cv || !cv.parentNode) return null; const p = cv.parentNode; if (getComputedStyle(p).position === 'static') p.style.position = 'relative'; return p; }
A.e17onb = () => { E17_ONB = !E17_ONB; if (typeof CAM !== 'undefined') CAM.mode = E17_ONB ? 'onboard' : null; try { if (typeof BC !== 'undefined' && E17_ONB) { BC.mode = 'follow'; } } catch (e) { } try { updateRaceUI(); } catch (e) { } };
function e17BoardLines(race, c) {
  if (c.e16pb && c.e16pb.lap >= c.laps - 1) return c.e16pb.lines;
  const ord = race._ord || race.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null, gA = a ? e2Gap(race, a, c) : null, gB = b ? e2Gap(race, c, b) : null;
  return [`P${i + 1}`, gA != null && gA > 0 && gA < 99 ? `+${gA.toFixed(1)} ${a.d.code}` : gB != null && gB < 99 ? `-${gB.toFixed(1)} ${b.d.code}` : 'LEAD', `L${race.laps - c.laps}`, c.pitReq ? 'IN' : 'OK'];
}
function e17Cockpit(id, car) {
  const cv = document.getElementById(id || 'cv'); if (!cv || !RACE || !cv._w) return; const ctx = cv.getContext('2d'), w = cv._w, h = cv._h, y = RACE.G.year;
  const c = car || RACE.cars.find(x => x.fav) || RACE.cars.find(x => x.player) || RACE.order()[0]; if (!c) return;
  ctx.save(); ctx.setTransform(cv._dpr || 1, 0, 0, cv._dpr || 1, 0, 0);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = c.t.color || '#333'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w * 0.18, h * 0.78); ctx.lineTo(w * 0.82, h * 0.78); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); // the cockpit sides
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.93, w * 0.13, h * 0.1, 0, Math.PI, 0); ctx.fill(); // steering wheel
  ctx.fillStyle = y >= 2004 ? '#0f0' : '#f80'; ctx.font = '700 12px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(y >= 2004 ? `${Math.round((c.curLT || 90) * 10) / 10}s  L${c.laps}` : `${c.d.code}`, w / 2, h * 0.9);
  if (y >= 2018) { ctx.strokeStyle = '#222'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(w * 0.3, h * 0.8); ctx.quadraticCurveTo(w / 2, h * 0.52, w * 0.7, h * 0.8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w / 2, h * 0.6); ctx.lineTo(w / 2, h * 0.78); ctx.stroke(); } // the halo
  ctx.fillStyle = '#222'; ctx.fillRect(w * 0.06, h * 0.66, w * 0.08, h * 0.05); ctx.fillRect(w * 0.86, h * 0.66, w * 0.08, h * 0.05); // mirrors
  const L = RACE.L, f = ((c.dist % L) + L) % L / L;
  if (f > 0.975 || f < 0.012) { const lines = e17BoardLines(RACE, c), bw = 118, bh = 22 + lines.length * 20, bx = w * 0.72 - (f > 0.5 ? (f - 0.975) : (f + 0.025)) / 0.037 * w * 0.35, by = h * 0.32; // the board slides past
    ctx.fillStyle = '#111'; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = c.t.color || '#fff'; ctx.lineWidth = 4; ctx.strokeRect(bx, by, bw, bh); ctx.fillStyle = '#fff'; ctx.font = '700 16px ui-monospace,monospace'; ctx.textAlign = 'left'; ctx.fillText(c.d.code, bx + 10, by + 20); lines.forEach((s, i) => ctx.fillText(s, bx + 10, by + 40 + i * 20)); }
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 11px system-ui,sans-serif'; ctx.fillText(`🎥 ONBOARD · ${c.d.name}`, 10, (cv.id === 'bccam' ? 40 : 18));
  ctx.restore();
}
if (typeof drawRace === 'function') drawRace = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E17_ONB && e17on('e17Onb') && typeof RACE !== 'undefined' && RACE && !REPLAY && !(typeof E13_VIEW !== 'undefined' && E13_VIEW) && !document.getElementById('dk')) e17Cockpit('cv'); } catch (e) { } return r; }; })(drawRace);
if (typeof bcDraw === 'function') bcDraw = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (E17_ONB && e17on('e17Onb') && typeof RACE !== 'undefined' && RACE && !(typeof BC !== 'undefined' && BC.replay)) e17Cockpit('bccam'); } catch (e) { } return r; }; })(bcDraw); // the pit wall's broadcast camera
if (typeof updateRaceUI === 'function') updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (!e17on('e17Onb') || !RACE) return r; const box = e17Box(); if (!box) return r; let b = document.getElementById('e17ob'); if (!b) { b = document.createElement('div'); b.id = 'e17ob'; b.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:5'; box.appendChild(b); } b.innerHTML = `<button class="sm ${E17_ONB ? 'on' : ''}" data-a="e17onb" style="margin-bottom:6px">🎥 ${E17_ONB ? 'Leave the onboard camera' : 'Onboard camera'}</button>`; } catch (e) { } return r; }; })(updateRaceUI);
