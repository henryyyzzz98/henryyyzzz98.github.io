// ===================== RACE ENGINE 3.3 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 3.3".
//  · Elevation and banking: approximate height profiles for hilly circuits (Spa, Monaco, Austin, Red Bull Ring,
//    Interlagos, Imola, Suzuka, Portimão, Mugello, the Nordschleife and others) and banked corners (Zandvoort,
//    Indianapolis, AVUS). Climbs slow acceleration and help braking; compressions add grip, crests take it away; banking
//    lets a car carry more speed. Uphill braking zones are better places to pass.
//  · Balance set-up in practice: practice moves each car's balance towards a chosen aim; the right balance trades lap time
//    against the limiting tyre.
//  · Driver balance preference: every driver likes a front- or rear-led car; the further the car is from it, the slower.
//  · Tyre pressure checks (2021+): the FIA checks starting pressures; a car found below the minimum is investigated.
//  · Aborted starts: a car stalls on the grid, the start is aborted, an extra formation lap follows and the race is a lap
//    shorter; the stalled car starts from the back.
//  · Kerb damage: riding the kerbs slowly damages floors and suspension (stiff cars most); sausage kerbs can launch a car;
//    more track-limits breaches at kerb-heavy circuits.
//  · Weekend illness and late replacements: a driver can fall ill after qualifying; he races unwell or is replaced with
//    the stewards' consent, the stand-in starting from the back.
//  · Head of strategy: a new staff role whose rating decides how well your auto-strategy reacts to Safety Cars, rain and
//    undercuts.
//  · Balance upgrades: design-office packages that cure understeer or oversteer; rival teams develop their balance too.
//  · Self-tune for Safety Cars and margins: calib.html also tunes Safety Car and VSC rates and the spread of car
//    performance (winning margins), and checks the result with a final round.

Object.assign(SIM_DEF, { e8Elev: true, e8Bal: true, e8Pref: true, e8Press: true, e8Abort: true, e8Kerb: true, e8Ill: true, e8Strat: true, e8BalUp: true });
SIM_UI.push(['Race engine 3.3', [
  ['e8Elev', 'Elevation and banking', 'bool'], ['e8Bal', 'Balance set-up in practice', 'bool'], ['e8Pref', 'Driver balance preference', 'bool'],
  ['e8Press', 'Tyre pressure checks (2021+)', 'bool'], ['e8Abort', 'Aborted starts', 'bool'], ['e8Kerb', 'Kerb damage and kerb track limits', 'bool'],
  ['e8Ill', 'Weekend illness and late replacements', 'bool'], ['e8Strat', 'Head of strategy', 'bool'], ['e8BalUp', 'Balance upgrades', 'bool']]]);
const e8 = k => typeof simC === 'function' && !!simC(k);
const E8_P = { abort: 0.03, ill: 0.0015, press: 0.012 }; // event rates (per race / per driver)
Object.assign(FIA_APPLIED, { 'B5.10': FIA_APPLIED['B5.10'] || 'Start procedure: an aborted start means an extra formation lap and a race one lap shorter.' });

// ---------------- elevation and banking ----------------
// relative heights in metres at fractions of the lap (approximate, from published circuit profiles)
const E8_ELEV = {
  bel: [[0, 0], [0.03, 2], [0.07, -38], [0.1, -2], [0.22, 3], [0.3, -8], [0.45, -45], [0.6, -62], [0.75, -55], [0.88, -28], [0.96, -6]],
  spa2: [[0, 0], [0.05, -38], [0.08, 0], [0.25, -40], [0.45, -90], [0.65, -60], [0.85, -20]],
  mon: [[0, 0], [0.07, 0], [0.13, 20], [0.2, 42], [0.27, 32], [0.33, 16], [0.45, 8], [0.55, 1], [0.8, 0]],
  usa: [[0, 0], [0.04, 30], [0.08, 18], [0.2, 12], [0.4, 6], [0.55, -8], [0.75, -2], [0.9, 0]],
  aut: [[0, 0], [0.07, 32], [0.22, 63], [0.35, 50], [0.5, 30], [0.7, 15], [0.9, 4]],
  ost: [[0, 0], [0.1, 35], [0.4, 60], [0.7, 20]],
  bra: [[0, 0], [0.08, -18], [0.18, -24], [0.35, -30], [0.55, -38], [0.7, -34], [0.85, -20], [0.95, -5]],
  imo: [[0, 0], [0.12, -6], [0.25, 4], [0.38, 25], [0.5, 8], [0.62, 0], [0.8, -10], [0.92, -4]],
  jpn: [[0, 0], [0.12, 12], [0.25, 20], [0.4, 26], [0.55, 35], [0.7, 18], [0.85, 8]],
  por: [[0, 0], [0.1, -12], [0.25, 18], [0.4, -6], [0.55, -18], [0.72, 22], [0.85, 5], [0.95, -4]],
  mug: [[0, 0], [0.15, 15], [0.35, 35], [0.55, 41], [0.75, 15], [0.9, 3]],
  bra2: [[0, 0], [0.05, -14], [0.1, 0], [0.15, 8], [0.4, -5], [0.7, -12], [0.9, -4]],
  kya: [[0, 0], [0.15, -25], [0.4, -35], [0.65, -10], [0.85, 5]],
  wat: [[0, 0], [0.1, 15], [0.3, 30], [0.6, 10], [0.8, -5]],
  mos: [[0, 0], [0.15, -25], [0.4, -30], [0.7, -5]],
  nor: [[0, 0], [0.15, -90], [0.35, -150], [0.55, -60], [0.75, -120], [0.9, -20]],
  ist: [[0, 0], [0.06, -25], [0.2, -10], [0.45, 10], [0.7, -15], [0.9, -5]],
  ned: [[0, 0], [0.11, 6], [0.3, -4], [0.6, 8], [0.94, 4]],
  cle: [[0, 0], [0.25, -45], [0.5, -20], [0.75, -60]],
  bhr: [[0, 0], [0.3, -12], [0.6, 8]],
  hun: [[0, 0], [0.1, -12], [0.35, 10], [0.6, -5], [0.85, 4]],
  can: [[0, 0]], sgp: [[0, 0]]
};
const E8_BANK = { ned: [[0.11, 18, 0.025], [0.94, 18, 0.025]], ind: [[0.95, 9, 0.035]], avu: [[0.47, 43, 0.05]] }; // fraction, degrees, half-width
function e8Prof(track) { const id = String(track.geoKey || track.id).split('@')[0]; return { z: E8_ELEV[id], b: E8_BANK[id] }; }
function e5TrackExtra(track, N, ds) {
  if (typeof simC !== 'function' || !simC('e8Elev') || !simC('e7Phys')) return null;
  const P = e8Prof(track); if (!P.z && !P.b) return null;
  const ex = {};
  if (P.z && P.z.length > 1) {
    const W = P.z.slice().sort((a, b) => a[0] - b[0]), zs = new Float64Array(N);
    for (let j = 0; j < N; j++) {
      const f = j / N; let i = W.length - 1; for (let k = 0; k < W.length; k++) if (W[k][0] <= f) i = k;
      const a = W[i], b = W[(i + 1) % W.length], span = ((b[0] - a[0]) + 1) % 1 || 1, u = (((f - a[0]) + 1) % 1) / span, s = (1 - Math.cos(Math.PI * Math.min(1, u))) / 2;
      zs[j] = a[1] + (b[1] - a[1]) * s;
    }
    const gr = new Float64Array(N), kz = new Float64Array(N);
    for (let j = 0; j < N; j++) { const p = zs[(j - 1 + N) % N], c = zs[j], n = zs[(j + 1) % N]; gr[j] = clamp((n - p) / (2 * ds), -0.2, 0.2); kz[j] = clamp((n - 2 * c + p) / (ds * ds), -0.004, 0.004); }
    ex.z = zs; ex.gr = gr; ex.kz = kz;
  }
  if (P.b) { const bk = new Float64Array(N); P.b.forEach(([f, deg, w]) => { for (let j = 0; j < N; j++) { const d = Math.min(Math.abs(j / N - f), 1 - Math.abs(j / N - f)); if (d <= w) bk[j] = Math.max(bk[j], deg * Math.PI / 180 * (1 - d / w * 0.5)); } }); ex.bk = bk; }
  return ex;
}
// uphill braking zones: shorter stops, better places to pass
{ const prev = XPH.passMul; XPH.passMul = function (race, c, ahead) {
  let m = prev ? prev.apply(this, arguments) : 1; if (m == null) m = 1; if (m === Infinity || m === 0) return m;
  const E = race.e5; if (!E || !E.T.gr || !e8('e8Elev')) return m; const j = e5Idx(race, c);
  if (E.spots[j] && E.T.gr[j] > 0.02) m *= 1.15; return m;
}; }
function e8ElevTxt(track) { const P = e8Prof(track); if (!P.z && !P.b) return ''; const zs = (P.z || [[0, 0]]).map(x => x[1]), r = Math.round(Math.max(...zs) - Math.min(...zs)); return `${r ? `${r} m of height change` : ''}${P.b ? `${r ? ', ' : ''}banked corners` : ''}`; }
hxChain('raceInit', race => { if (e8('e8Elev') && race.e5 && (race.e5.T.gr || race.e5.T.bk)) race.msg(`⛰️ ${race.track.short}: ${e8ElevTxt(race.track)} in the lap model`, false); });

// ---------------- balance: team base + practice set-up, driver preference ----------------
const E8_AIM = { auto: 'Auto', front: 'Front grip', neutral: 'Neutral', rear: 'Rear grip' };
function e8Pref(d) { return Math.round((e7R(d.id + ':pref') - 0.5) * 0.12 * 1000) / 1000; } // − likes a front-led (understeer) car · + likes a rear-led (oversteer) car
function e8PrefTxt(p) { return p < -0.02 ? 'a stable, front-led car (understeer)' : p > 0.02 ? 'a pointy, rear-led car (oversteer)' : 'a neutral car'; }
// team balance this season: the base from Race engine 3.2 plus development (balance upgrades)
e7Bal = (function (prev) { return function (G0, t) { let b = prev.apply(this, arguments); try { if (e8('e8BalUp') && G0.e8bal && G0.e8bal.y === G0.year && G0.e8bal[t.id]) b += G0.e8bal[t.id]; } catch (e) { } return Math.round(clamp(b, -0.12, 0.12) * 1000) / 1000; }; })(e7Bal);
function e8Ideal(G0, d, t, track) { // the engineers' pick: halfway to the driver's liking, and away from the limiting tyre
  const tb = e7Bal(G0, t); let aim = e8('e8Pref') ? (e8Pref(d) - tb) * 0.5 : -tb * 0.3;
  try { const T = e5Track(track), dir = e7Dir(track, T), ref = e7Shares(T, e5Lap(T, e5EraCar(G0.year)).v, dir, 0), fr = ref[0] + ref[1] - ref[2] - ref[3]; aim += clamp(fr * 0.05, -0.02, 0.02); } catch (e) { }
  return clamp(aim, -0.06, 0.06);
}
function e8Aim(e) { if (typeof WK === 'undefined' || !WK) return 'auto'; WK.e8aim = WK.e8aim || {}; return WK.e8aim[e.d.id] || 'auto'; }
function e8Shift(G0, d) { if (!e8('e8Bal') || typeof WK === 'undefined' || !WK || !WK.e8set) return 0; return WK.e8set[d.id] || 0; }
function e8CarBal(G0, d, t) { return clamp(e7Bal(G0, t) + e8Shift(G0, d), -0.15, 0.15); }
A.e8aim = el => { WK.e8aim = WK.e8aim || {}; WK.e8aim[el.dataset.d] = el.dataset.v; render(); };
function e8AimBtns(e) {
  if (typeof G === 'undefined' || !e8('e8Bal') || !e7('e7Phys')) return '';
  const b = e8CarBal(G, e.d, e.t), aim = e8Aim(e);
  return `<span class="dk-seg" title="Balance aim for set-up runs. Front grip cures understeer, rear grip cures oversteer. Auto = the engineers' pick for this driver and circuit.">${Object.entries(E8_AIM).map(([k, v]) => `<button class="${aim === k ? 'on' : ''}" data-a="e8aim" data-d="${e.d.id}" data-v="${k}">${v}</button>`).join('')}</span><span class="dk-mut" title="Car balance now (team base plus this weekend's set-up). The driver prefers ${e8PrefTxt(e8Pref(e.d))}.">Balance ${b > 0.005 ? '+' : ''}${(b * 100).toFixed(0)} · likes ${e8Pref(e.d) > 0.02 ? 'rear' : e8Pref(e.d) < -0.02 ? 'front' : 'neutral'}</span>`;
}
// practice runs move the set-up towards the aim (set-up runs most)
runPractice = (function (prev) { return function (G0, wk, session, programs) {
  const rows = prev.apply(this, arguments);
  try {
    if (e8('e8Bal') && e7('e7Phys') && wk && rows && rows.forEach) {
      wk.e8set = wk.e8set || {}; wk.e8aim = wk.e8aim || {};
      rows.forEach(r => { const e = r.e; if (!e || !e.d) return; const tb = e7Bal(G0, e.t), aim = wk.e8aim[e.d.id] || 'auto';
        const tgt = aim === 'front' ? 0.06 : aim === 'rear' ? -0.06 : aim === 'neutral' ? clamp(-tb, -0.06, 0.06) : e8Ideal(G0, e.d, e.t, wk.track);
        const cur = wk.e8set[e.d.id] || 0, step = (r.prog === 'setup' ? 0.03 : 0.012) * Math.min(1, (r.laps || 15) / 15) * (0.8 + (e.d.craft || 80) / 400);
        wk.e8set[e.d.id] = cur + clamp(tgt - cur, -step, step); });
    }
  } catch (err) { }
  return rows;
}; })(runPractice);
// lap time: the set-up's effect from the lap model, and the driver's comfort
const E8_LT = new Map();
function e8BalDelta(G0, d, t, track) {
  if (!e7('e7Phys') || !track || !track.base) return 0;
  const tb0 = e7Bal(G0, t), cb = e8CarBal(G0, d, t), tb = Math.round(tb0 * 400) / 400, cq = Math.round(cb * 400) / 400; let dl = 0; // quantised so the cached value never depends on which car asked first
  if (e8('e8Bal') && Math.abs(cb - tb0) > 0.002) {
    const key = G0.year + ':' + (track.geoKey || track.id) + ':' + (track.base || 90) + ':' + t.id + ':' + Math.round(cb * 400) + ':' + Math.round(tb * 400) + ':' + (() => { try { const k = e5CarOf(G0, t); return [k.m, k.P, k.kD, k.kL, k.mu, k.b, k.h, k.wb, k.wr, k.kc, k.bal].join(':'); } catch (e) { return 0; } })();
    if (!E8_LT.has(key)) { const T = e5Track(track), car = e5CarOf(G0, t), a = e5Lap(T, car).t; car.bal = cq; const b = e5Lap(T, car).t; E8_LT.set(key, clamp((b - a) * track.base / Math.max(1, a), -0.6, 0.6)); if (E8_LT.size > 3000) E8_LT.clear(); }
    dl += E8_LT.get(key);
  }
  if (e8('e8Pref')) dl += Math.abs(cb - e8Pref(d)) * 1.5; // a car that doesn't suit the driver
  return dl;
}
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && G0 && c && c.d && c.t && track && (e8('e8Bal') || e8('e8Pref'))) lt += e8BalDelta(G0, c.d, c.t, track);
    if (o && G0 && c && c.d && c.d.e8sick === (G0.year + ':' + G0.round)) lt += 0.3; // racing unwell
    if (o && G0 && c && c.t && track && track.base) { const k = e8TuneY(G0.year, 'spread'); if (k !== 1 && typeof e5Scores === 'function') { const S = e5Scores(G0, track); if (S && S[c.t.id]) { if (S._m == null) { const v = Object.values(S).filter(x => x && x.model != null); Object.defineProperty(S, '_m', { value: v.reduce((a, x) => a + x.model, 0) / Math.max(1, v.length), enumerable: false }); } lt += track.base * (S._m - S[c.t.id].model) * 0.0011 * (k - 1); } } }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);
// tyre shares follow each car's own balance
hxChain('raceInit', race => {
  if (!race.e7 || !race.e5 || !e8('e8Bal')) return;
  const T = race.e5.T, G0 = race.G;
  race.cars.forEach(c => { if (!c.e7 || !c.e5) return; const b = e8CarBal(G0, c.d, c.t); if (Math.abs(b - c.e7.bal) < 0.002) return; c.e7.bal = b; c.e7.sh = e7Shares(T, c.e5.v, race.e7.dir, b); c.e7.mx = Math.max(...c.e7.sh); });
  const mean = race.cars.reduce((a, c) => a + (c.e7 ? c.e7.mx : 1), 0) / Math.max(1, race.cars.length);
  race.cars.forEach(c => { if (c.e7) c.e7.wm = Math.pow(c.e7.mx / mean, 1.5); });
});
e6EngLine = (function (prev) { return function (d) {
  let h = prev.apply(this, arguments);
  try { if (e8('e8Pref') && d) h += `<div class="small" style="margin-top:4px">🎚️ Prefers ${e8PrefTxt(e8Pref(d))}${typeof G !== 'undefined' && G && d.team && G.teams[d.team] ? ` · ${esc(G.teams[d.team].name)} is ${e7BalTxt(e7Bal(G, G.teams[d.team]))}` : ''}</div>`; } catch (e) { }
  return h;
}; })(e6EngLine);

// ---------------- balance upgrades ----------------
A.e8balup = el => {
  const me = G.teams[G.player], dir = +el.dataset.v, cost = 2;
  if (G.projects.length >= 3 || me.money < cost || G.round >= G.cal.length) return toast('Not possible right now');
  me.money -= cost; me.spent += cost; G.projects.push({ area: 'chassis', size: 'minor', left: 2, e8b: dir });
  toast(`${dir > 0 ? 'Front-grip' : 'Rear-grip'} balance package started`); autosave(); render();
};
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const pend = (G0.projects || []).filter(p => p.e8b);
  const out = prev.apply(this, arguments);
  try {
    if (!e8('e8BalUp')) return out;
    const B = G0.e8bal && G0.e8bal.y === G0.year ? G0.e8bal : (G0.e8bal = { y: G0.year });
    pend.filter(p => !(G0.projects || []).includes(p)).forEach(p => { const was = B[G0.player] || 0; B[G0.player] = clamp(was + 0.03 * p.e8b, -0.1, 0.1); news(G0, `🎚️ Balance package delivered: the car now has ${p.e8b > 0 ? 'more front grip (less understeer)' : 'more rear grip (less oversteer)'} — ${e7BalTxt(e7Bal(G0, G0.teams[G0.player]))}.`); });
    Object.values(G0.teams).forEach(t => { if (t.id === G0.player) return; const base = e7Bal(G0, t); if (Math.abs(base) > 0.02) B[t.id] = (B[t.id] || 0) - Math.sign(base) * 0.004; }); // rivals work their balance towards neutral
    Object.keys(E5_CS).forEach(k => delete E5_CS[k]); E8_LT.clear();
  } catch (e) { }
  return out;
}; })(applyRaceResult);
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e8('e8BalUp') || !e7('e7Phys')) return h;
  const me = G.teams[G.player], b = e7Bal(G, me), busy = G.projects.length >= 3 || me.money < 2 || G.round >= G.cal.length, run = G.projects.filter(p => p.e8b);
  const card = `<div class="card"><h3>Car balance</h3><div class="big" style="font-size:20px">${b > 0.005 ? '+' : ''}${(b * 100).toFixed(0)}</div><div class="small mut">${e7BalTxt(b)} · − is understeer, + is oversteer. Your drivers prefer: ${Object.values(G.drivers).filter(d => d.team === G.player).map(d => `${esc(d.code || d.name)} ${e8Pref(d) > 0.02 ? 'rear-led' : e8Pref(d) < -0.02 ? 'front-led' : 'neutral'}`).join(', ')}.</div>
    <div class="row" style="margin-top:8px"><button class="sm" data-a="e8balup" data-v="1" ${busy ? 'disabled' : ''}>Front-grip package $2M · 2r</button><button class="sm" data-a="e8balup" data-v="-1" ${busy ? 'disabled' : ''}>Rear-grip package $2M · 2r</button></div>
    <div class="small mut" style="margin-top:4px">Each package moves the balance by 3 points and uses a design-office slot.${run.length ? ` In progress: ${run.map(p => `${p.e8b > 0 ? 'front' : 'rear'} grip (${p.left}r)`).join(', ')}.` : ''}</div></div>`;
  return h.replace(/<\/div>\s*$/, card + '</div>');
}; })(hqCar);

// ---------------- tyre pressure checks (2021+) ----------------
hxChain('raceInit', race => {
  if (!e8('e8Press') || !e7('e7Tyre4') || race.G.year < 2021 || race.sprint || !race.e2 || !race.e2.std) return;
  race.cars.forEach(c => {
    const p = c.e7 ? c.e7.p || 0 : 0; if (p > 0) return; // running above the minimum: no risk
    if (Math.random() < E8_P.press) {
      if (Math.random() < 0.6) race.msg(`🛞 FIA check on the grid: ${c.d.code}'s tyres are below the minimum pressure — the team corrects them before the start`, c.player || c.fav);
      else { race.msg(`🛞 FIA: ${c.d.code}'s starting tyre pressures were below Pirelli's minimum — noted for the stewards`, true); if (race.p3inv) race.p3inv.push({ c, why: 'TYRE PRESSURE BELOW THE MINIMUM', what: 'TYRE PRESSURE', at: race.t + rnd(300, 900), stage: 0, t0: race.t, fixed: 10 }); }
    }
  });
});
fiaPaper = (function (prev) { return function (e, x, sess) {
  const r = prev.apply(this, arguments); if (r) return r; if (e.what !== 'TYRE PRESSURE') return null; const pen = !!(e.sec || (e.kind && e.kind !== 'REP'));
  return { fact: 'Starting tyre pressure below the minimum prescribed by the tyre supplier.', inf: `${pen ? 'Breach' : 'Alleged breach'} of Article B6 (tyres) of the FIA F1 Regulations.`, dec: typeof e2DecTxt === 'function' ? e2DecTxt(e) : (e.sec ? `${e.sec} second time penalty.` : 'No further action.'),
    why: pen ? `The FIA tyre check found car ${x.no}'s starting pressures below the prescribed minimum. The team did not correct them before the start.` : `The measured shortfall was within the measuring tolerance. No further action.` };
}; })(fiaPaper);

// ---------------- aborted starts ----------------
hxChain('raceInit', race => {
  if (!e8('e8Abort') || race.G.year < 1980 || race.sprint || !race.e2 || !race.e2.std || race.laps < 10 || race.e8ab) return;
  race.e8ab = 1; if (Math.random() > E8_P.abort) return;
  const c = pick(race.cars.filter(x => !x.out)); if (!c) return;
  race.laps -= 1; const back = Math.min(...race.cars.map(x => x.dist)) - 16; c.dist = back; c.spin = Math.max(c.spin || 0, 3);
  race.msg(`🚦 START ABORTED — ${c.d.code} stalled on the grid. EXTRA FORMATION LAP: the race is shortened to ${race.laps} laps and ${c.d.code} starts from the back (B5.10)`, true);
});

// ---------------- kerb damage ----------------
const E8_SAUS = new Set(['aut', 'ita', 'mex', 'sgp', 'sau', 'bcn', 'lvg', 'qat']);
function e8Kerbs(T) { if (T.e8k != null) return T.e8k; let n = 0; for (let j = 0; j < T.N; j++) { const r = T.R[j]; if (r < 160 && r <= T.R[(j + 1) % T.N] && r <= T.R[(j - 1 + T.N) % T.N]) n++; } return T.e8k = n; }
hxChain('onLap', (race, c, n) => {
  if (!e8('e8Kerb') || !race.e5 || race.sc || race.vsc || c.out || c.finished || n < 1) return;
  const k = e8Kerbs(race.e5.T), kc = e7Kerb(race.G.year), push = c.mode === 'push' ? 1.6 : c.mode === 'save' ? 0.6 : 1;
  if (Math.random() < 0.0016 * k / 10 * (1.4 - kc) * push) { const d = rnd(0.03, 0.08); c.dmg = Math.min(0.6, (c.dmg || 0) + d); if (c.player || c.fav || d > 0.06) race.msg(`🪨 ${c.d.code} damages the ${pick(['floor', 'floor edge', 'front suspension', 'skid block'])} riding the kerbs`, c.player || c.fav); }
  if (E8_SAUS.has(race.track.id) && race.G.year >= 2000 && Math.random() < 0.0003 * push) { if (Math.random() < 0.4) race.retire(c, 'Launched by a sausage kerb', 'sc'); else { c.spin = Math.max(c.spin || 0, rnd(4, 9)); c.dmg = Math.min(0.6, (c.dmg || 0) + 0.1); race.msg(`🪨 ${c.d.code} is launched by a sausage kerb — lands heavily and carries on`, true); } }
});
{ const prev = XPH.tlMul; XPH.tlMul = function (race, c) { let m = prev ? prev.apply(this, arguments) || 1 : 1; if (e8('e8Kerb') && race.e5) m *= clamp(0.6 + e8Kerbs(race.e5.T) / 25, 0.6, 1.6) * (c.mode === 'push' ? 1.3 : 1); return m; }; }

// ---------------- weekend illness and late replacements ----------------
hxChain('raceInit', race => {
  if (!e8('e8Ill') || race.sprint || !race.e2 || !race.e2.std || typeof WK === 'undefined' || !WK || race.G !== G || WK.e8ill) return;
  WK.e8ill = 1; const G0 = race.G, key = G0.year + ':' + G0.round;
  race.cars.forEach(c => {
    if (Math.random() > E8_P.ill) return;
    if (Math.random() < 0.5 || typeof e7ResEnsure !== 'function') { c.d.e8sick = key; race.msg(`🤒 ${c.d.code} is unwell after qualifying but will race`, true); news(G0, `🤒 ${c.d.name} raced unwell at ${race.track.short}.`); return; }
    e7ResEnsure(G0); const rid = G0.crRes && G0.crRes[c.t.id], d = rid && G0.drivers[rid] && !race.cars.some(x => x.d.id === rid) ? G0.drivers[rid] : null; if (!d) { c.d.e8sick = key; return; }
    const was = c.d; if (typeof crNum === 'function') crNum(G0, d); c.d = d; G0.e7sub = G0.e7sub || {}; G0.e7sub[d.id] = G0.year;
    c.dist = Math.min(...race.cars.map(x => x.dist)) - 16;
    race.msg(`🔁 ${was.code} is too ill to race: with the stewards' consent, reserve ${d.name} takes the car and starts from the back (B1.7.2)`, true);
    news(G0, `🔁 ${was.name} fell ill after qualifying at ${race.track.short}; reserve ${d.name} raced instead, from the back of the grid.`);
  });
});

// ---------------- head of strategy ----------------
XP_ROLES.strat = { name: 'Head of Strategy', desc: 'Faster, better calls for your cars on auto: Safety Cars, rain, undercuts' };
ensureXP = (function (prev) { return function (G0) {
  const r = prev.apply(this, arguments);
  try { const X = G0 && G0.xp; if (X && X.staff && !X.staff.strat) { const me = G0.player && G0.teams[G0.player], base = me ? clamp((me.aero + me.chassis) / 2 - 8, 55, 88) : 70; X.staff.strat = makeStaff('strat', base + rnd(-6, 6)); }
    if (X && X.staffMarket && X.staffMarket.length && !X.staffMarket.some(s => s.role === 'strat')) for (let i = 0; i < 3; i++) X.staffMarket.push(makeStaff('strat', rnd(58, 94))); } catch (e) { }
  return r;
}; })(ensureXP);
function e8StratR(G0) { const s = G0 && G0.xp && G0.xp.staff && G0.xp.staff.strat; return s ? s.rating : 70; }
Race.prototype.aiPit = (function (prev) { return function (c) {
  let comp = prev.apply(this, arguments);
  try {
    if (!e8('e8Strat') || !c.player || c.auto === false || !this.G.xp) return comp;
    const r = e8StratR(this.G), S = c.e8 || (c.e8 = {}), left = this.laps - c.laps, wet = comp === 'I' || comp === 'W' || (comp && 'IW'.includes(c.tyre));
    // a weaker strategist is a lap late on Safety Car and weather calls
    if (comp && (this.sc || this.vsc || wet) && S.late !== this.leaderLap && S.lateDone !== (this.sc ? 'sc' : 'x') + this.leaderLap && Math.random() < clamp((80 - r) / 60, 0, 0.5)) { S.late = this.leaderLap; S.lateDone = (this.sc ? 'sc' : 'x') + (this.leaderLap + 1); this.msg(`📋 ${c.t.name} strategy is slow to react — ${c.d.code} stays out a lap too long`, true); return null; }
    // a strong one spots the undercut
    if (!comp && !this.sc && !this.vsc && r > 75 && left > 8 && !this.idealTyre() && this.G.year >= 1982) {
      const ord = this._ord || this.order().filter(x => !x.out && !x.finished), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null;
      if (a && a.stops <= c.stops && typeof e2Gap === 'function' && e2Gap(this, a, c) < 1.6 && c.wear > (c.planStop || 0.6) - 0.1 && Math.random() < (r - 75) / 250) { const s = this.slick(c, left); if (s && (typeof e2TyreLasts !== 'function' || e2TyreLasts(this, c, s, left))) { this.msg(`📋 ${c.t.name} strategy calls the undercut on ${a.d.code}`, true); return s; } }
    }
    // and calls the rain a lap early
    if (!comp && r > 82 && this.weatherOn && 'SMH'.includes(c.tyre) && this.wetTarget > 0.3 && this.wet > 0.16 && left > 2) return this.wet > 0.5 ? 'W' : 'I';
  } catch (e) { }
  return comp;
}; })(Race.prototype.aiPit);

// ---------------- self-tune: Safety Cars, VSCs and the spread (winning margins) ----------------
function e8TuneY(y, k) { if (!e7('e7Tune')) return 1; const T = (typeof CAL_TUNE !== 'undefined' && CAL_TUNE) ? CAL_TUNE[Math.floor(y / 5) * 5] : null; return T && T[k] ? T[k] : 1; }
Race.prototype.startSC = (function (prev) { return function () {
  const k = this.G ? e8TuneY(this.G.year, 'sc') : 1;
  if (k < 1 && !this.sc && !this.red && !this.e8force && Math.random() > k) { this.msg('🟨 Yellow flags — marshals clear it without a Safety Car', false); return; }
  return prev.apply(this, arguments);
}; })(Race.prototype.startSC);
Race.prototype.startVSC = (function (prev) { return function () {
  const k = this.G ? e8TuneY(this.G.year, 'vsc') : 1;
  if (k < 1 && !this.vsc && !this.sc && Math.random() > k) { this.msg('🟨 Yellow flags — marshals clear it without a VSC', false); return; }
  return prev.apply(this, arguments);
}; })(Race.prototype.startVSC);
Race.prototype.retire = (function (prev) { return function (c, why, flag) {
  const sc0 = this.sc, vsc0 = this.vsc, r = prev.apply(this, arguments);
  try {
    if (!flag || !this.G || this.sc || this.vsc || sc0 || vsc0 || !this.rules || !this.rules.sc || this.chequered) return r;
    const k = e8TuneY(this.G.year, 'sc'), kv = e8TuneY(this.G.year, 'vsc');
    if (k > 1 && Math.random() < (k - 1) * 0.5) { this.e8force = 1; this.startSC(); this.e8force = 0; }
    else if (kv > 1 && this.rules.vsc && Math.random() < (kv - 1) * 0.5) this.startVSC();
  } catch (e) { }
  return r;
}; })(Race.prototype.retire);
