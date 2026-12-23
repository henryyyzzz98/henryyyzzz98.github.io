// ===================== RACE ENGINE 4.7 =====================
// Switches: HQ ▸ Menu ▸ Simulation settings ▸ "Race engine 4.7".
//  · Gaps through the field per era: the spread of car performance in the race is scaled per era so the gaps behind
//    the winner and the share of lapped finishers land near each era's (approximate) real values.
//  · Hearings for in-race investigations: while the stewards investigate your car you can send evidence.
//  · Wet qualifying timing: rain can arrive during a qualifying session; choose when your drivers go out.
//  · Driver replies on the radio: drivers answer the engineer's calls by their morale and character, and sometimes refuse.
//  · Staff moves carry concepts: when aerodynamicists change teams, part of the concept goes with them.
//  · Single-race what-ifs: on the grid, the race is run many times in background threads for win and points chances.
//  · Highlight clips as video: save a highlight, or the season reel, as a video file.
//  · Driver fitness training: a fitness programme between races reduces fatigue, at some cost.
//  · Pit board messages by era: before team radio, the classic pit-board codes on the timing screen.
//  · Cost of appeals and hearings: legal costs depend on the case and the team's budget; as in the Financial
//    Regulations, they are excluded from the cost cap.

Object.assign(SIM_DEF, { e16Gaps: true, e16Inv: true, e16WetQ: true, e16Reply: true, e16Staff: true, e16Race: true, e16Video: true, e16Fit: true, e16Board: true, e16Legal: true });
SIM_UI.push(['Race engine 4.7', [
  ['e16Gaps', 'Gaps through the field per era', 'bool'], ['e16Inv', 'Hearings for in-race investigations', 'bool'], ['e16WetQ', 'Wet qualifying timing', 'bool'],
  ['e16Reply', 'Driver replies on the radio', 'bool'], ['e16Staff', 'Staff moves carry concepts', 'bool'], ['e16Race', 'Single-race what-ifs', 'bool'],
  ['e16Video', 'Highlight clips as video', 'bool'], ['e16Fit', 'Driver fitness training', 'bool'], ['e16Board', 'Pit board messages by era', 'bool'], ['e16Legal', 'Cost of appeals and hearings', 'bool']]]);
const e16on = k => { try { return !!simC(k); } catch (e) { return false; } };

// ---------------- gaps through the field per era ----------------
const E16_SPREAD = [[1950, 1], [2010, 0.7], [2014, 0.75], [2022, 0.85]];
let E16_KX = null; // calibration override
lapTimeFor = (function (prev) { return function (G0, c, track, o) {
  let lt = prev.apply(this, arguments);
  try {
    if (o && !o.quali && G0 && c && c.t && track && track.base && e16on('e16Gaps')) {
      const k = E16_KX != null ? E16_KX : e14Era(E16_SPREAD, G0.year); if (k !== 1 && typeof e5Scores === 'function') { const S = e5Scores(G0, track); if (S && S[c.t.id]) {
        if (S._m == null) { const v = Object.values(S).filter(x => x && x.model != null); Object.defineProperty(S, '_m', { value: v.reduce((a, x) => a + x.model, 0) / Math.max(1, v.length), enumerable: false }); }
        lt += track.base * (S._m - S[c.t.id].model) * 0.0011 * (k - 1); } }
    }
  } catch (e) { }
  return lt;
}; })(lapTimeFor);

// ---------------- cost of appeals and hearings ----------------
// Legal costs grow with the case and with the team's means (a richer team hires bigger firms). The Financial
// Regulations exclude legal costs from the cost cap, so they come out of the bank, not the capped spending.
const E16_LEGAL = { review: [0.05, 0.1], protest: [0.02, 0.05], ica: [0.3, 0.6], onboard: [0.01, 0.02], telemetry: [0.03, 0.04], statement: [0.01, 0.01], none: [0, 0] };
function e16Tier(G0) { const ts = Object.values(G0.teams || {}), me = G0.teams[G0.player]; if (!me || !ts.length) return 0.5; const m = t => (t.budget || 0) + (t.money || 0); const s = ts.map(m).sort((a, b) => a - b); return s.length > 1 ? s.indexOf(m(me)) / (s.length - 1) : 0.5; }
function e16Legal(kind, why) {
  if (!G || !G.player || !e16on('e16Legal')) return 0; const me = G.teams[G.player], c = E16_LEGAL[kind]; if (!me || !c) return 0;
  const cost = +(c[0] + c[1] * e16Tier(G)).toFixed(3); if (!cost) return 0; me.money -= cost;
  const L = G.e16legal && G.e16legal.y === G.year ? G.e16legal : (G.e16legal = { y: G.year, total: 0, items: [] }); L.total = +(L.total + cost).toFixed(3); L.items.unshift({ r: G.round, kind, why: why || '', cost }); L.items = L.items.slice(0, 20);
  return cost;
}
// the flat fees of 4.3–4.5 give way to the legal costs
const e16Refund = (me, m0, flat) => { if (me && Math.abs((m0 - me.money) - flat) < 1e-6) me.money += flat; };
if (A.e13ica) { const _f = A.e13ica; A.e13ica = el => { const me = G.teams[G.player], m0 = me ? me.money : 0, n0 = (G.e13ica || []).length; _f(el); if (e16on('e16Legal') && (G.e13ica || []).length > n0) { e16Refund(me, m0, 0.5); e16Legal('ica', 'International Court of Appeal'); autosave(); render(); } }; }
if (A.e14protest) { const _f = A.e14protest; A.e14protest = el => { const me = G.teams[G.player], m0 = me ? me.money : 0, had = RACE && RACE.e14mine; _f(el); if (e16on('e16Legal') && RACE && RACE.e14mine && !had) { e16Refund(me, m0, 0.1); e16Legal('protest', 'protest'); autosave(); render(); } }; }
if (A.e12review) { const _f = A.e12review; A.e12review = el => { const had = RACE && RACE.e12rev; _f(el); if (RACE && RACE.e12rev && !had) { e16Legal('review', 'right of review'); autosave(); render(); } }; }
if (A.e15ev) { const _f = A.e15ev; A.e15ev = el => { const had = RACE && RACE.e15hear && RACE.e15hear.done; _f(el); if (RACE && RACE.e15hear && RACE.e15hear.done && !had) { e16Legal(el.dataset.v === 'telemetry' ? 'telemetry' : el.dataset.v, 'hearing evidence'); autosave(); render(); } }; }
if (typeof hqFinance === 'function') hqFinance = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (!e16on('e16Legal') || typeof h !== 'string') return h; const L = G.e16legal && G.e16legal.y === G.year ? G.e16legal : null; return h.replace(/<\/div>\s*$/, `<div class="card"><h3>⚖️ Legal costs</h3><div class="small mut">${L ? `${fmtM(L.total)} this season: ${L.items.slice(0, 5).map(x => `R${x.r} ${esc(x.why)} ${fmtM(x.cost)}`).join(' · ')}` : 'None this season.'} Legal costs are excluded from the cost cap (Financial Regulations), so they don't use up your cap.</div></div></div>`); } catch (e) { return h; } }; })(hqFinance);

// ---------------- hearings for in-race investigations ----------------
const E16_IEV = { onboard: { name: 'Onboard video', re: /COLLISION|TRACK|ADVANTAGE|FORCING|DRIVING/, m: 0.72 }, tele: { name: 'Telemetry', re: /RELEASE|YELLOW|BLUE|SPEED|PIT/, m: 0.7 }, stmt: { name: 'Driver statement', re: /./, m: 0.9 } };
function e16InvR(S, v, r) { if (!v.e16ev || !e16on('e16Inv')) return r; const E = E16_IEV[v.e16ev]; const m = E && E.re.test(v.why || '') ? E.m : 0.95; return r * m; }
function e16InvSec(S, v, sec) { if (!v.e16ev || !e16on('e16Inv') || !sec || v.fixed == null) return sec; const E = E16_IEV[v.e16ev], good = E && E.re.test(v.why || ''); const x = e9Mulberry(e9HashU((S.e9seed || 1) + ':inv:' + (v.c && v.c.d.id) + ':' + v.t0))(); return x < (good ? 0.3 : 0.1) ? 0 : sec; }
hxChain('onStep', race => {
  if (!e16on('e16Inv') || !race.p3inv || race.G !== G || !G.player) return;
  e13Quiet(() => { try { race.p3inv.forEach((v, i) => { if (v.stage !== 1 || v.done || v.e16off || !v.c || !v.c.player) return; v.e16off = 1;
    if (typeof radio === 'function' && race.radio) radio(race, v.c, `The stewards are investigating ${v.c.d.code}: ${String(v.why || '').toLowerCase()}. What do we send them?`, [['Onboard video', 'e16inv:onboard:' + i], ['Telemetry', 'e16inv:tele:' + i], ['Driver statement', 'e16inv:stmt:' + i]]); }); } catch (e) { } });
});

// ---------------- driver replies on the radio ----------------
const E16_YES = ['Copy.', 'Understood.', 'OK, copy that.', 'Yep.'];
const E16_NO = { e14box: ["No, I'm not boxing — I can hold him!", 'Negative, tyres are fine, staying out.'], e14stay: ["I'm coming in, these tyres are gone!", 'No, box me, box me!'], e14ext: ["I can't make these last, I need to stop."], e14cover: ["I'm not reacting to him, let's run our race."] };
if (typeof radioAction === 'function') { const _e16ra = radioAction; radioAction = function (race, id, act) {
  const a = String(act);
  if (a.startsWith('e16inv:')) { const [, ev, idx] = a.split(':'), r = race.radio.find(x => x.id === id), v = race.p3inv && race.p3inv[+idx]; if (r) { r.actions = null; r.answer = act; } if (v && !v.done) { v.e16ev = ev; e16Legal(ev === 'tele' ? 'telemetry' : ev === 'stmt' ? 'statement' : 'onboard', 'in-race investigation evidence'); race.msg(`📨 ${G.teams[G.player].name} sends the stewards ${E16_IEV[ev].name.toLowerCase()}`, false); } return; }
  const r = race.radio.find(x => x.id === id), c = r ? r.c : null, out = _e16ra.apply(this, arguments);
  try {
    if (!e16on('e16Reply') || !c || !c.player || !a.startsWith('e14') || a === 'e14ok') return out;
    const d = c.d, mor = d.morale != null ? d.morale : 70, agg = typeof e11Agg === 'function' ? e11Agg(d) : 1, ord = race._ord || race.order(), i = ord.indexOf(c), gA = i > 0 && typeof e2Gap === 'function' ? e2Gap(race, ord[i - 1], c) : 99;
    let p = 0.04 + Math.max(0, 60 - mor) / 150 + (a === 'e14box' && gA < 1.5 ? 0.12 * agg : 0) + (a === 'e14ext' && c.wear > 0.6 ? 0.1 : 0);
    if (typeof e15Tr === 'function' && e15on('e15Trust')) p *= 1.4 - e15Tr().v / 100; // a driver trusts a team whose calls work
    const x = e9Mulberry(e9HashU((race.e9seed || 1) + ':reply:' + d.id + ':' + c.laps + ':' + a))(), say = (L) => L[Math.floor(x * 997) % L.length];
    if (x < clamp(p, 0, 0.45)) {
      if (a === 'e14box') c.pitReq = null; if (a === 'e14stay') c.e14hold = null; if (a === 'e14ext') { c.e14ext = Math.max(0, (c.e14ext || 0) - 0.08); c.e14hold = null; } if (a === 'e14cover') c.e14cov = null;
      e13Quiet(() => radio(race, c, say(E16_NO[a] || ['No.']))); race.msg(`📻 ${d.code} refuses the call`, false);
    } else e13Quiet(() => radio(race, c, say(E16_YES)));
  } catch (e) { }
  return out;
}; }

// ---------------- staff moves carry concepts ----------------
function e16Mv(G0) { return G0.e16mv && G0.e16mv.y === G0.year ? G0.e16mv : (G0.e16mv = { y: G0.year, list: [] }); }
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try {
    if (!e16on('e16Staff') || !race || race.sprint || typeof e14Ar !== 'function') return out;
    const A = e14Ar(G0), M = e16Mv(G0), r = e9Mulberry(e9HashU(e9GameSeed(G0) + ':staff:' + G0.year + ':' + G0.round));
    // concepts arrive after gardening leave
    M.list.filter(m => !m.done && G0.round >= m.at).forEach(m => { m.done = 1; const a = A.t[m.from], b = A.t[m.to], tb = G0.teams[m.to]; if (!a || !b || !tb) return;
      const gain = Math.max(0, a.ceil - b.ceil) * 0.25; b.ceil = +(b.ceil + gain).toFixed(2); a.ceil = +(a.ceil - 0.3).toFixed(2); const g = Math.min(0.5, gain * 0.3); tb.aero = clamp(tb.aero + g, 40, 99);
      if (m.to === G0.player || m.from === G0.player || gain > 0.8) news(G0, `🧑‍🔬 ${G0.teams[m.from].name}'s former aerodynamicist starts work at ${tb.name}: their concept knowledge raises ${m.to === G0.player ? 'your' : tb.name + "'s"} ceiling by ${gain.toFixed(1)}${m.from === G0.player ? ', and yours drops a little' : ''}.`); });
    // now and then a senior aerodynamicist moves between rival teams (or is poached from yours)
    if (r() < 0.07) { const ts = Object.values(G0.teams).filter(t => A.t[t.id]); if (ts.length > 3) {
      const from = ts.sort((x, y) => A.t[y.id].ceil - A.t[x.id].ceil)[Math.floor(r() * Math.min(5, ts.length))], cand = ts.filter(t => t.id !== from.id), to = cand[Math.floor(r() * cand.length)];
      if (to.id !== G0.player) { M.list.push({ from: from.id, to: to.id, at: G0.round + 3, y: G0.year }); news(G0, `🧑‍🔬 ${to.name} hires a senior aerodynamicist from ${from.name}${from.id === G0.player ? ' — your concept knowledge goes with them after gardening leave' : ''}. Gardening leave: three races.`); } } }
  } catch (e) { }
  return out;
}; })(applyRaceResult);
A.e16hire = el => { const me = G.teams[G.player], src = G.teams[el.dataset.v]; if (!me || !src || me.money < 2.5 || G.round >= G.cal.length) return toast('Not possible right now'); const M = e16Mv(G); if (M.list.some(m => m.to === G.player && !m.done)) return toast('Someone is already on gardening leave to join you'); me.money -= 2.5; M.list.push({ from: src.id, to: G.player, at: G.round + 3, y: G.year }); news(G, `🧑‍🔬 You hire a senior aerodynamicist from ${src.name}: three races of gardening leave, then their concept knowledge arrives.`); autosave(); render(); };
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e16on('e16Staff') || typeof e14Ar !== 'function') return h;
  const A = e14Ar(G), me = A.t[G.player]; const best = Object.values(G.teams).filter(t => t.id !== G.player && A.t[t.id] && A.t[t.id].ceil > (me ? me.ceil : 0)).sort((a, b) => A.t[b.id].ceil - A.t[a.id].ceil).slice(0, 3); const pend = e16Mv(G).list.filter(m => !m.done && (m.to === G.player || m.from === G.player));
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Aerodynamicists</h3><div class="small mut">Staff carry concept knowledge: hiring from a team with a stronger concept raises your ceiling by a quarter of the difference after three races of gardening leave ($2.5M).${pend.length ? ' Pending: ' + pend.map(m => m.to === G.player ? `joining from ${esc(G.teams[m.from].name)} (R${m.at + 1})` : `leaving for ${esc(G.teams[m.to].name)} (R${m.at + 1})`).join(', ') + '.' : ''}</div>${best.length ? `<div class="row" style="margin-top:8px">${best.map(t => `<button class="sm" data-a="e16hire" data-v="${t.id}">Hire from ${esc(t.name)}</button>`).join('')}</div>` : ''}</div></div>`);
}; })(hqCar);

// ---------------- driver fitness training ----------------
function e16Fit(G0, d) {
  if (d.e16fit == null) { const y = G0.year, base = y < 1990 ? 62 : y < 2006 ? 72 : 82; d.e16fit = Math.round(clamp(base + (e7R(d.id + ':fit') - 0.5) * 16 - Math.max(0, (d.age || 28) - 32) * 1.5, 40, 95)); }
  return d.e16fit;
}
if (typeof e15Fat === 'function') { const _e16f = e15Fat; e15Fat = function (race, c) { const f = _e16f.apply(this, arguments); if (!f || !e16on('e16Fit') || !c || !c.d) return f; return f * clamp(1.6 - e16Fit(race.G, c.d) / 100 * 1.2, 0.4, 1.3); }; }
A.e16fit = el => { const id = el.dataset.d; G.e16train = G.e16train || {}; G.e16train[id] = !G.e16train[id]; toast(G.e16train[id] ? 'Fitness programme on' : 'Fitness programme off'); autosave(); render(); };
applyRaceResult = (function (prev) { return function (G0, race) {
  const out = prev.apply(this, arguments);
  try { if (!e16on('e16Fit') || !race || race.sprint || !G0.player) return out; const me = G0.teams[G0.player];
    Object.values(G0.drivers).filter(d => d.team === G0.player).forEach(d => { const f = e16Fit(G0, d); if (G0.e16train && G0.e16train[d.id]) { d.e16fit = Math.min(97, f + 2.5); if (me) me.money -= 0.15; } else d.e16fit = Math.max(40, f - 0.5); });
  } catch (e) { }
  return out;
}; })(applyRaceResult);
runPractice = (function (prev) { return function (G0, wk) { const rows = prev.apply(this, arguments); try { if (e16on('e16Fit') && G0.e16train && wk) wk.entries.forEach(e => { if (G0.e16train[e.d.id]) e.setup = Math.max(0, (e.setup || 0) - 0.02); }); } catch (er) { } return rows; }; })(runPractice); // less simulator time
if (typeof hqCar === 'function') hqCar = (function (prev) { return function () {
  const h = prev.apply(this, arguments); if (typeof h !== 'string' || !G || !G.player || !e16on('e16Fit')) return h;
  const ds = Object.values(G.drivers).filter(d => d.team === G.player);
  return h.replace(/<\/div>\s*$/, `<div class="card"><h3>Driver fitness</h3><div class="small mut">Fitter drivers tire less in long and hot races. A programme adds about 2.5 fitness a race ($0.15M per driver a race) but takes simulator time (a little less set-up gain in practice).</div>${ds.map(d => `<div class="row small" style="margin-top:4px"><span class="sp">${esc(d.name)}: fitness ${Math.round(e16Fit(G, d))}</span><button class="sm ${G.e16train && G.e16train[d.id] ? 'on' : ''}" data-a="e16fit" data-d="${d.id}">${G.e16train && G.e16train[d.id] ? 'Programme on' : 'Start programme'}</button></div>`).join('')}</div></div>`);
}; })(hqCar);

// ---------------- wet qualifying timing ----------------
// wetness through the qualifying hour from the weekend's weather fronts (hour 30 = Saturday's qualifying)
const E16_QH = { Q1: 30, Q2: 30.4, Q3: 30.7, SQ1: 30, SQ2: 30.3, SQ3: 30.55 };
function e16QWet(F, h) { let w = 0; for (const f of F) if (h > f.from && h < f.to) w = Math.max(w, f.k * Math.min(1, (h - f.from) / 0.3) * Math.min(1, (f.to - h) / 0.3 + 0.3)); return clamp(w, 0, 1); }
const e16QT = w => w > 0.62 ? 'W' : w > 0.22 ? 'I' : 'S';
function e16RainSoon(wk, key) { const F = (wk && wk.e11f) || [], h0 = E16_QH[key] || 30; for (let m = 0; m <= 60; m += 3) { const w = e16QWet(F, h0 + m / 60); if (w > 0.15) return m; } return null; }
if (typeof QualiLive === 'function') QualiLive = class extends QualiLive {
  constructor(G0, wk, list, opts) {
    super(G0, wk, list, opts);
    try {
      if (!e16on('e16WetQ') || !wk || !wk.e11f || !wk.e11f.length) return;
      const m = String(opts.label || '').match(/S?Q[123]/), key = m ? m[0] : 'Q1', h0 = E16_QH[key] || 30, F = wk.e11f, base = this.wet, dur = this.dur;
      const soon = e16RainSoon(wk, key), see = typeof E14_RAD !== 'undefined' ? e14Era(E14_RAD, G0.year).see : 4; // laps of radar warning, about 1.5 minutes each
      this.cars.forEach(c => {
        const pref = (wk.e16qt && wk.e16qt[c.d.id]) || (!c.player && soon != null && soon * 60 < dur && soon <= see * 1.5 + 4 ? 'early' : 'normal'); c.e16q = pref;
        c.runs.forEach((r, k) => {
          if (pref === 'early') r.start = Math.max(5, r.start * 0.35); else if (pref === 'late') r.start = Math.min(dur - r.OL - 8, r.start + (dur - r.start) * 0.5);
          const w = e16QWet(F, h0 + (r.start + r.OL) / 3600); if (Math.abs(w - base) < 0.03) return;
          const d = e13CompLT(e16QT(w), w, 0) - e13CompLT(e16QT(base), base, 0); r.fly = Math.max(r.fly * 0.97, r.fly + d); r.e16w = w;
        });
      });
      if (soon != null && soon * 60 < dur && G0 === G) this.msg(`🌧️ Rain is expected about ${soon} minute${soon === 1 ? '' : 's'} into ${key}: the early runners have the best track`, true);
    } catch (e) { }
  }
};
A.e16qt = el => { WK.e16qt = WK.e16qt || {}; WK.e16qt[el.dataset.d] = el.dataset.v; render(); };
if (typeof wkQuali === 'function') wkQuali = (function (prev) { return function (key) {
  const h = prev.apply(this, arguments);
  try {
    if (!e16on('e16WetQ') || !WK || G.spectator || !WK.e11f || !WK.e11f.length) return h; const L = typeof curQS === 'function' ? curQS() : null; if (L && L.live && !L.live.done) return h;
    const soon = e16RainSoon(WK, key === 'SQ' ? 'SQ1' : 'Q1'), mine = myEntries();
    return `<div class="card"><h3>🌦️ Qualifying timing</h3><div class="small mut">${soon != null ? `The radar shows rain about ${soon} minutes after the start of the session.` : 'No rain on the radar for the start of qualifying, but fronts are around this weekend.'} Choose when your drivers go out: early runners beat the rain, late runners get the most rubber.</div>${mine.map(e => { const v = (WK.e16qt && WK.e16qt[e.d.id]) || 'normal'; return `<div class="row small" style="margin-top:4px"><span class="sp">${esc(e.d.name)}</span>${['early', 'normal', 'late'].map(k => `<button class="sm ${v === k ? 'on' : ''}" data-a="e16qt" data-d="${e.d.id}" data-v="${k}">${k === 'early' ? 'Go early' : k === 'late' ? 'Go late' : 'Normal'}</button>`).join('')}</div>`; }).join('')}</div>` + h;
  } catch (e) { return h; }
}; })(wkQuali);

// ---------------- single-race what-ifs ----------------
const E16_RACE = "(function(){ G = JSON.parse(D.g); const o = wkUnpack(JSON.parse(D.w)); WK = o.wk; RACE = null; G.e9seed = D.seed; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.started = true; let n = 0; while (!RACE.done && n++ < 400000) { RACE.step(0.25); RACE.events.length = 0; } return RACE.result.slice(0, 10).map(r => r.time != null ? r.id : null); })()";
let E16_RW = null;
A.e16race = el => {
  if (E16_RW || !WK || WK.stage !== 'grid') return; const n = +el.dataset.v || 12, W = typeof e15Workers === 'function' ? e15Workers(2) : []; if (!W.length) return toast('Background threads are not available in this browser');
  const g = JSON.stringify(G), w = JSON.stringify(wkPack({ wk: WK, race: null })), base = e9GameSeed(G); E16_RW = { n, done: 0, res: [], workers: W, r: G.round };
  let next = 0; const go = wk => { if (!E16_RW || next >= n) return; const k = next++; wk.ev(E16_RACE, { g, w, seed: e9HashU(base + ':racewhatif:' + G.round + ':' + k) }).then(res => { if (!E16_RW) return; E16_RW.res.push(res); E16_RW.done++; if (E16_RW.done >= n) e16RaceDone(); else { const b = document.getElementById('e16rw'); if (b) b.outerHTML = e16RaceCard(); go(wk); } }).catch(() => { toast('What-if run failed'); e16RaceStop(); }); };
  W.forEach(go); render();
};
function e16RaceStop() { if (!E16_RW) return; E16_RW.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E16_RW = null; render(); }
A.e16racestop = () => e16RaceStop();
function e16RaceDone() {
  const R = E16_RW, n = R.res.length, st = {}; R.res.forEach(o => o.forEach((id, i) => { if (!id) return; const s = st[id] || (st[id] = { w: 0, p: 0, pts: 0 }); if (i === 0) s.w++; if (i < 3) s.p++; s.pts++; }));
  WK.e16odds = { r: R.r, n, rows: Object.entries(st).map(([id, s]) => [id, Math.round(s.w / n * 100), Math.round(s.p / n * 100), Math.round(s.pts / n * 100)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]) };
  R.workers.forEach(w => { try { w.terminate(); } catch (e) { } }); E16_RW = null; render();
}
function e16RaceCard() {
  if (!e16on('e16Race') || !WK || WK.stage !== 'grid') return '';
  if (E16_RW) return `<div class="card" id="e16rw"><h3>🔮 Race what-ifs</h3><div class="small mut">Running this race ${E16_RW.n} times from this grid with different luck: ${E16_RW.done} of ${E16_RW.n} done.</div><div class="bar" style="margin-top:8px"><i style="width:${Math.max(4, Math.round(E16_RW.done / E16_RW.n * 100))}%"></i></div><button class="sm" data-a="e16racestop" style="margin-top:8px">Stop</button></div>`;
  const O = WK.e16odds, nm = id => (G.drivers[id] && G.drivers[id].name) || id, mine = new Set(myEntries().map(e => e.d.id));
  return `<div class="card"><h3>🔮 Race what-ifs</h3>${O ? `<div class="small">${O.n} runs from this grid — win · podium · points:</div>${O.rows.filter((r, i) => i < 6 || mine.has(r[0])).map(([id, w, p, pts]) => `<div class="row small"><span class="sp">${mine.has(id) ? '<b>' : ''}${esc(nm(id))}${mine.has(id) ? '</b>' : ''}</span><span>${w}% · ${p}% · ${pts}%</span></div>`).join('')}` : '<div class="small mut">Run the race many times in background threads before the start, with different luck each time, for each driver\'s chances.</div>'}<div class="row" style="margin-top:8px"><button class="sm" data-a="e16race" data-v="12">12 runs</button><button class="sm" data-a="e16race" data-v="30">30 runs</button></div></div>`;
}
if (typeof wkGrid === 'function') wkGrid = (function (prev) { return function (sprint) { const h = prev.apply(this, arguments); try { if (!sprint) return e16RaceCard() + h; } catch (e) { } return h; }; })(wkGrid);

// ---------------- highlight clips as video ----------------
function e16Rec(list, name) { // list: [{H, i}] — plays the clips on a canvas and records them with MediaRecorder
  if (!list.length) return; if (typeof MediaRecorder !== 'function') return toast('This browser cannot record video');
  const prevR = typeof RACE !== 'undefined' ? RACE : null; let k = 0, rec = null, chunks = [];
  modal(`<div class="row"><h2 class="sp">🎥 Recording ${list.length} clip${list.length > 1 ? 's' : ''}…</h2></div><div class="small" id="e16lab"></div><div class="cvbox"><canvas id="cv"></canvas></div>`);
  sizeCanvas(); const cv = document.getElementById('cv'); let stream; try { stream = cv.captureStream(30); rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' }); } catch (e) { closeModal(); return toast('Recording failed: ' + e.message); }
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = () => { RACE = prevR; E13_VIEW = null; REPLAY = null; const blob = new Blob(chunks, { type: 'video/webm' }); window.E16_LAST = blob; const url = URL.createObjectURL(blob); modal(`<h2>🎥 Video ready</h2><div class="small mut">${(blob.size / 1e6).toFixed(1)} MB · WebM</div><div class="row" style="margin-top:10px"><a class="btn pri" href="${url}" download="${name}.webm">Download ${esc(name)}.webm</a><button class="sm" data-a="xpreplayclose">Close</button></div>`); };
  const play = () => { if (k >= list.length) return false; const it = list[k++], clip = it.H.clips[it.i]; RACE = e13Stub(it.H); const lab = document.getElementById('e16lab'); if (lab) lab.textContent = `${k}/${list.length} · R${it.H.round + 1} ${it.H.short} · L${clip.lap} · ${clip.label}`; REPLAY = { clip, start: performance.now() }; return true; };
  E13_VIEW = { prev: prevR }; rec.start(500); play();
  const loop = () => { if (!document.getElementById('cv')) { if (rec.state !== 'inactive') rec.stop(); return; } if (!REPLAY && !play()) { rec.stop(); return; } try { drawRace(); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
A.e16vid = el => { e15Load && e15Load(); const v = el.dataset.v; let list = [];
  if (v === 'reel') list = E14_REEL.items.slice(0, 8);
  else if (v === 'race' && RACE && RACE.highlights) { const H = e14Pack(RACE); list = H.clips.map((c, i) => ({ H, i })); }
  else if (v === 'hl') { const H = E13_HL[+el.dataset.r]; if (H) list = [{ H, i: +el.dataset.i }]; }
  e16Rec(list, v === 'reel' ? `season-${G.year}-highlights` : v === 'race' ? `${(RACE && RACE.track.short || 'race').replace(/\W+/g, '-')}-${G.year}-highlights` : 'highlight'); };
const e16VidBtn = h => typeof h === 'string' && e16on('e16Video') ? h.replace(/(<button class="sm" data-a="e14reel" data-v="8"[^>]*>[^<]*<\/button>)/, '$1 <button class="sm" data-a="e16vid" data-v="reel" style="margin-top:6px">🎥 Save as video</button>') : h;
if (typeof viewSeasonEnd === 'function') viewSeasonEnd = (function (prev) { return function () { return e16VidBtn(prev.apply(this, arguments)); }; })(viewSeasonEnd);
if (typeof hqHome === 'function') hqHome = (function (prev) { return function () { return e16VidBtn(prev.apply(this, arguments)); }; })(hqHome);
if (typeof wkResults === 'function') wkResults = (function (prev) { return function () { const h = prev.apply(this, arguments); try { if (e16on('e16Video') && RACE && RACE.highlights && RACE.highlights.length && !RACE.sprint) return h + `<div class="card"><h3>🎥 Today's highlights as a video</h3><div class="small mut">${RACE.highlights.length} clip${RACE.highlights.length > 1 ? 's' : ''}, recorded in your browser as a WebM file.</div><button class="sm" data-a="e16vid" data-v="race" style="margin-top:6px">Save as video</button></div>`; } catch (e) { } return h; }; })(wkResults);

// ---------------- pit board messages by era ----------------
// before team radio the pit board was the only message: position, gap, laps to go, and the classic codes
// (IN = pit this lap, EZ = take it easy, GO / PUSH = attack or defend, OK = all good)
hxChain('onLap', race => {
  if (!e16on('e16Board') || !race.started || race.G !== G || typeof e15RadioMode !== 'function' || e15RadioMode(race.G.year) !== 'board') return;
  e13Quiet(() => { try {
    const ord = race._ord || race.order().filter(x => !x.out && !x.finished);
    race.cars.filter(c => (c.player || (G.spectator && c.fav)) && !c.out && !c.finished).forEach(c => {
      const i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null, b = ord[i + 1] || null, gA = a ? e2Gap(race, a, c) : null, gB = b ? e2Gap(race, c, b) : null, left = race.laps - c.laps;
      const code = c.pitReq || (c.e13e && /IN/.test(c.e13e.last || '')) ? 'IN' : (typeof e15Cruise === 'function' && e15Cruise(race, c) > 0) || (i === 0 && gB > 15) ? 'EZ' : (gB != null && gB < 1.2) || (gA != null && gA < 1.2) ? (gA != null && gA < 1.2 ? 'GO' : 'PUSH') : 'OK';
      c.e16pb = { lap: c.laps, lines: [`P${i + 1}`, gA != null && gA > 0 && gA < 99 ? `+${gA.toFixed(1)} ${a.d.code}` : (gB != null && gB < 99 ? `-${gB.toFixed(1)} ${b.d.code}` : 'LEAD'), `L${left}`, code] };
    });
  } catch (e) { } });
});
if (typeof updateRaceUI === 'function') updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try {
    if (!e16on('e16Board') || !RACE || typeof e15RadioMode !== 'function' || e15RadioMode(RACE.G.year) !== 'board') return r;
    const rl = document.getElementById('rl'), cv = document.getElementById('cv'); if (!rl && !cv) return r; let el = document.getElementById('e16pb'); if (!el) { el = document.createElement('div'); el.id = 'e16pb'; if (rl) rl.parentNode.insertBefore(el, rl); else { const p = cv.parentNode; if (getComputedStyle(p).position === 'static') p.style.position = 'relative'; el.style.cssText = 'position:absolute;left:12px;top:52px;z-index:5;max-width:55%'; p.appendChild(el); } }
    const cs = RACE.cars.filter(c => c.e16pb && !c.out); el.innerHTML = cs.length ? `<div class="small mut" style="margin-bottom:4px">📋 Pit board (no team radio before 1985)</div><div class="row" style="gap:8px;flex-wrap:wrap">${cs.map(c => `<div style="background:#111;border:3px solid ${c.t.color};font:700 15px/1.15 ui-monospace,monospace;color:#fff;padding:5px 9px;letter-spacing:1px;min-width:92px">${esc(c.d.code)}<br>${c.e16pb.lines.map(esc).join('<br>')}</div>`).join('')}</div>` : '';
  } catch (e) { }
  return r;
}; })(updateRaceUI);
// while a stored clip plays in a window, the race-day pit wall must not take over the drawing
if (typeof drawRace === 'function') drawRace = (function (prev) { return function () {
  if (typeof E13_VIEW === 'undefined' || !E13_VIEW) return prev.apply(this, arguments);
  const dk = document.getElementById('dk'); if (dk) dk.id = 'dk_e16'; try { return prev.apply(this, arguments); } finally { if (dk) dk.id = 'dk'; }
}; })(drawRace);
