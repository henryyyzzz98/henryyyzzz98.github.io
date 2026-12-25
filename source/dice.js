// ===================== Stat Dice Roll (a season option in the Season Planner; works with every other format) =====================
// Every driver and constructor starts the season at 0 in every stat. Before each round, each driver rolls 1d6+1 (2–7) for
// Pace, Racecraft, Consistency, Wet Weather and Tyre Management, and each constructor for Aero, Chassis, Power and
// Reliability; the rolls add up through the season and are the ONLY source of stats (no R&D, no development), used literally
// by the race engine. A new season starts from a clean slate of 0; the real ratings come back when the season ends.
const DICE_DS = [['pace', 'Pace', 'PAC'], ['craft', 'Racecraft', 'RAC'], ['cons', 'Consistency', 'CON'], ['wet', 'Wet Weather', 'WET'], ['tyre', 'Tyre Management', 'TYR']];
const DICE_TS = [['aero', 'Aero', 'AER'], ['chassis', 'Chassis', 'CHA'], ['power', 'Power', 'POW'], ['rel', 'Reliability', 'REL']];
const diceOn = (G0 = G) => !!(G0 && G0.cr && G0.cr.dice === G0.year);
const d6p1 = () => 2 + Math.floor(Math.random() * 6);
function diceInit() {
  if (!diceOn()) return null;
  if (!G.dice || G.dice.year !== G.year) G.dice = { year: G.year, d: {}, t: {}, orig: { d: {}, t: {} }, rolls: {}, seen: {} };
  return G.dice;
}
// the real ratings are put aside for the season and come back at the end of it
function diceKeepD(d) { const S = G.dice; if (!S.orig.d[d.id]) { S.orig.d[d.id] = {}; DICE_DS.forEach(([k]) => S.orig.d[d.id][k] = d[k]); } if (!S.d[d.id]) { S.d[d.id] = {}; DICE_DS.forEach(([k]) => S.d[d.id][k] = 0); } }
function diceKeepT(t) { const S = G.dice; if (!S.orig.t[t.id]) S.orig.t[t.id] = { aero: t.aero, chassis: t.chassis, rel: t.rel }; if (!S.t[t.id]) { S.t[t.id] = {}; DICE_TS.forEach(([k]) => S.t[t.id][k] = 0); } }
function diceRollD(d, R) { diceKeepD(d); const r = DICE_DS.map(([k]) => { const v = d6p1(); G.dice.d[d.id][k] += v; return v; }); R.d[d.id] = r; }
function diceRollT(t, R) { diceKeepT(t); const r = DICE_TS.map(([k]) => { const v = d6p1(); G.dice.t[t.id][k] += v; return v; }); R.t[t.id] = r; }
function diceRoll(i) {
  const S = diceInit(); if (!S || S.rolls[i]) return;
  const R = S.rolls[i] = { d: {}, t: {} };
  Object.values(G.teams).forEach(t => diceRollT(t, R));
  Object.values(G.drivers).filter(d => d.team && !d.retired).forEach(d => diceRollD(d, R));
}
// everybody who drives in a round rolls for it, with or without a contract (privateers, one-off entries, stand-ins); a driver who
// was not there before starts from 0. ids: the drivers of round i
function diceDrivers(i, ids) { const R = G.dice.rolls[i]; if (R) ids.forEach(id => { const d = G.drivers[id]; if (d && !R.d[id]) diceRollD(d, R); }); }
// rounds of this season in which somebody raced without a roll (seasons that began before this rule): the rolls are made up for
function diceMakeUp() { (G.results || []).forEach(x => { if (x.year === G.year && x.rows && x.round <= G.round) diceDrivers(x.round - 1, x.rows.map(q => q.id)); }); }
function diceApply() {
  const S = G.dice; if (!S || !diceOn()) return;
  Object.entries(S.d).forEach(([id, v]) => { const d = G.drivers[id]; if (d) DICE_DS.forEach(([k]) => d[k] = v[k]); });
  Object.entries(S.t).forEach(([id, v]) => { const t = G.teams[id]; if (t) { t.aero = v.aero; t.chassis = v.chassis; t.rel = v.rel; } });
}
// the clean slate: every driver and constructor at 0 from the moment the option is switched on (profiles included)
function diceZero() {
  if (!diceInit()) return;
  Object.values(G.teams).forEach(diceKeepT);
  Object.values(G.drivers).filter(d => d.team && !d.retired).forEach(diceKeepD);
  diceApply();
}
// the manager screens' stat bars run from 0 to the season's maximum (7 a round) instead of 60–100
statBar = (function (prev) { return function (label, v, max, min, col) { if (diceOn() && G.dice && !G.dice.restored) return prev.call(this, label, v, 7 * Math.max(1, G.cal.length), 0, col); return prev.apply(this, arguments); }; })(statBar);
function diceRestore() {
  const S = G && G.dice; if (!S || S.restored) return;
  Object.entries(S.orig.d).forEach(([id, v]) => { const d = G.drivers[id]; if (d) Object.assign(d, v); });
  Object.entries(S.orig.t).forEach(([id, v]) => { const t = G.teams[id]; if (t) Object.assign(t, v); });
  S.restored = true;
}
// the car's power and reliability come from the constructor's dice (not the engine supplier) while the option is on
teamPower = (function (prev) { return function (G0, team) { const S = G0 && G0.dice; if (diceOn(G0) && S && !S.restored && team && S.t[team.id]) return S.t[team.id].power; return prev.apply(this, arguments); }; })(teamPower);
teamRel = (function (prev) { return function (G0, team) { const S = G0 && G0.dice; if (diceOn(G0) && S && !S.restored && team && S.t[team.id]) return S.t[team.id].rel; return prev.apply(this, arguments); }; })(teamRel);
const diceSum = (v, ks) => ks.reduce((s, [k]) => s + (v[k] || 0), 0);
const diceOvr = v => v.pace * 0.45 + v.craft * 0.2 + v.cons * 0.15 + v.wet * 0.1 + v.tyre * 0.1;

// ---------- the season planner ----------
viewSprintPlanner = (function (prev) { return function () {
  let h = prev.apply(this, arguments);
  if (!G) return h;
  if (SPRP.dice == null) SPRP.dice = !!(G.cr && G.cr.dice === G.year);
  const card = `<div class="ld-plan dice-plan ${SPRP.dice ? 'on' : ''}"><div class="ld-ph"><b>🎲 Stat Dice Roll</b><span class="dk-mut">every stat starts at 0 and grows by dice rolls</span><span class="sp"></span><button class="${SPRP.dice ? 'pri' : ''}" data-a="dicetog">${SPRP.dice ? '✓ Stat Dice Roll is ON' : 'Turn Stat Dice Roll on'}</button></div>${SPRP.dice ? `<div class="dk-mut small">All drivers start at 0 for Pace, Racecraft, Consistency, Wet Weather and Tyre Management (overall rating 0), and all constructors at 0 for Aero, Chassis, Power and Reliability. Before every round each of those stats rolls 1d6 + 1 (2 to 7) and adds to a running total. The totals are used literally by the race engine: early-season cars are slow and fragile and get faster and stronger as the totals climb. R&D projects and development are off — the dice are the only source of stats. Works alongside every other format. Everything wipes back to 0 when a new season begins.</div>` : ''}</div>`;
  const i = h.indexOf('<div class="ld-plan'), j = i >= 0 ? i : h.indexOf('<div class="row spp-tools">');
  return j >= 0 ? h.slice(0, j) + card + h.slice(j) : card + h;
}; })(viewSprintPlanner);
A.dicetog = () => { SPRP.dice = !SPRP.dice; render(); };
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.dice;
  const r = prev.apply(this, arguments);
  G.cr = G.cr || {};
  if (on) { G.cr.dice = G.year; diceZero(); } else if (G.cr.dice === G.year) delete G.cr.dice;
  SPRP.dice = null; autosave(); return r;
}; })(A.sprdone);
A.rd = (function (prev) { return function () { if (diceOn()) return toast('🎲 Stat Dice Roll is on: the dice are the only source of car stats this season'); return prev.apply(this, arguments); }; })(A.rd);

// ---------- the weekend: roll before every round ----------
startWeekend = (function (prev) { return function () {
  if (diceOn()) { diceInit(); diceMakeUp(); diceRoll(G.round); diceApply(); }
  const r = prev.apply(this, arguments);
  if (WK && diceOn() && G.dice) {
    const R = G.dice.rolls[G.round], ent = WK.entries || [];
    diceDrivers(G.round, ent.map(e => e.d.id)); ent.forEach(e => { if (e.t && !R.t[e.t.id]) diceRollT(e.t, R); });
    diceApply();
    WK.diceR = G.round; WK.diceStage = WK.stage; WK.diceShow = !G.dice.seen[G.round];
    render();
  }
  return r;
}; })(startWeekend);
// the drivers who join on race day roll when the race starts: a 1950s driver without a car of his own who may take over a team-mate's,
// and a reserve for a driver who fell ill after qualifying (called from core.js, after the reserves have been put in the cars)
function diceRace(race) {
  if (race.G !== G || !WK || !diceOn() || !G.dice || G.dice.restored) return;
  diceDrivers(WK.diceR != null ? WK.diceR : G.round, race.cars.flatMap(c => [c.d.id].concat(c.share || []))); diceApply();
}
// practice: the rookies and reserves who borrow a car for a session roll too; a junior who is in no driver list keeps his total in G.dice.j
fpSubs = (function (prev) { return function (G0) {
  const L = prev.apply(this, arguments); if (!L.length || G0 !== G || !diceOn() || !G.dice || G.dice.restored) return L;
  const i = WK && WK.diceR != null ? WK.diceR : G.round, J = G.dice.j = G.dice.j || {};
  diceDrivers(i, L.map(x => x.r.d.id)); diceApply();
  L.forEach(({ r }) => {
    const d = r.d; if (G.drivers[d.id]) return;
    const v = J[d.id] = J[d.id] || { r: -1, s: DICE_DS.map(() => 0) }; if (v.r !== i) { v.r = i; v.s = v.s.map(x => x + d6p1()); }
    r.d = Object.assign({}, d); DICE_DS.forEach(([k], n) => r.d[k] = v.s[n]);
  });
  return L;
}; })(fpSubs);
// development after a race doesn't touch the dice totals
applyRaceResult = (function (prev) { return function (G0) { const out = prev.apply(this, arguments); try { if (G0 === G && diceOn()) diceApply(); } catch (e) { } return out; }; })(applyRaceResult);
A.endseason = (function (prev) { return function () { if (G && G.dice && G.dice.year === G.year) diceRestore(); return prev.apply(this, arguments); }; })(A.endseason);
A.diceroll = () => { if (!WK) return; WK.diceRev = true; render(); window.scrollTo(0, 0); };
A.dicego = () => { if (!WK) return; WK.diceShow = false; if (G.dice) G.dice.seen[WK.diceR] = 1; try { docsSync(); } catch (e) { } autosave(); render(); window.scrollTo(0, 0); };
viewWeekend = (function (prev) { return function () {
  if (WK && WK.diceShow && diceOn() && G.dice && WK.stage === WK.diceStage) return diceScreen();
  return prev.apply(this, arguments);
}; })(viewWeekend);
function diceCell(v, rev, k) { return rev ? `<b class="dz" style="--dl:${(k % 40) * 18}ms">+${v}</b>` : '<b class="dz q">?</b>'; }
function diceTables(i, rev, all) {
  const S = G.dice, R = S.rolls[i] || { d: {}, t: {} }, ent = WK && WK.entries ? WK.entries : [];
  const teams = all ? Object.keys(S.t).map(id => G.teams[id]).filter(Boolean) : [...new Set(ent.map(e => e.t.id))].map(id => G.teams[id]).filter(Boolean);
  const drivers = all ? Object.keys(S.d).map(id => G.drivers[id]).filter(Boolean) : ent.map(e => e.d);
  const tm = {}; if (all) (G.results || []).forEach(x => { if (x.year === G.year) (x.rows || []).forEach(q => { if (q.team) tm[q.id] = q.team; }); }); ent.forEach(e => { tm[e.d.id] = e.t.id; });   // a driver without a contract: the team he drives for
  teams.sort((a, b) => diceSum(S.t[b.id], DICE_TS) - diceSum(S.t[a.id], DICE_TS));
  drivers.sort((a, b) => diceOvr(S.d[b.id]) - diceOvr(S.d[a.id]));
  let k = 0;
  const th = `<table class="dkfp dice-tab"><thead><tr><th class="l">Constructor</th>${DICE_TS.map(([, n, s]) => `<th class="ra" title="${n}">${s}</th>`).join('')}<th class="ra">Total</th></tr></thead><tbody>${teams.map(t => { const v = S.t[t.id], r = R.t[t.id]; return `<tr style="--tc:${t.color || '#555'};--ti:${dkInk(t.color || '#555')}"><td class="l">${esc(t.name)}</td>${DICE_TS.map(([kk], j) => `<td class="ra">${r ? diceCell(r[j], rev, k++) : ''}<span class="dt">${rev || all ? v[kk] : v[kk] - (r ? r[j] : 0)}</span></td>`).join('')}<td class="ra"><b>${rev || all ? diceSum(v, DICE_TS) : diceSum(v, DICE_TS) - (r ? r.reduce((s, x) => s + x, 0) : 0)}</b></td></tr>`; }).join('')}</tbody></table>`;
  const dh = `<table class="dkfp dice-tab"><thead><tr><th class="l">Driver</th>${DICE_DS.map(([, n, s]) => `<th class="ra" title="${n}">${s}</th>`).join('')}<th class="ra">OVR</th></tr></thead><tbody>${drivers.map(d => { const v = S.d[d.id], r = R.d[d.id], t = G.teams[d.team] || G.teams[tm[d.id]] || {}, pre = {}; DICE_DS.forEach(([kk], j) => pre[kk] = v[kk] - (r && !(rev || all) ? r[j] : 0)); return `<tr style="--tc:${t.color || '#555'};--ti:${dkInk(t.color || '#555')}"><td class="l">${esc(d.name)}</td>${DICE_DS.map(([kk], j) => `<td class="ra">${r ? diceCell(r[j], rev, k++) : ''}<span class="dt">${pre[kk]}</span></td>`).join('')}<td class="ra"><b>${diceOvr(pre).toFixed(1)}</b></td></tr>`; }).join('')}</tbody></table>`;
  return { th, dh };
}
function diceScreen() {
  const i = WK.diceR, rev = !!WK.diceRev, tr = WK.track || {}, { th, dh } = diceTables(i, rev, false);
  return `<div class="card dice-screen"><div class="row"><h3 class="sp">🎲 Stat Dice Roll — Round ${i + 1} of ${G.cal.length}${tr.name ? ' · ' + esc(tr.name) : ''}</h3>${rev ? '' : '<button class="pri" data-a="diceroll">🎲 Roll the dice</button>'}<button class="${rev ? 'pri' : ''}" data-a="dicego">${rev ? 'Continue to the weekend →' : 'Skip'}</button></div><div class="dk-mut small">Every stat rolls 1d6 + 1 (2–7) and adds to its season total. ${rev ? 'These totals are what the cars and drivers race with this weekend.' : 'Season totals before this round:'}</div><h4>🏎️ Constructors</h4>${th}<h4>👤 Drivers</h4>${dh}${rev ? '<div class="row" style="margin-top:10px"><button class="pri" data-a="dicego">Continue to the weekend →</button></div>' : ''}</div>`;
}

// ---------- the HQ tab ----------
function diceHQ() {
  const S = diceInit(); if (!S) return '<div class="card">Stat Dice Roll is not on this season.</div>';
  const done = Object.keys(S.rolls).map(Number), last = done.length ? Math.max(...done) : null;
  if (last == null) return '<div class="card"><h3>🎲 Stat Dice Roll</h3><div class="dk-mut">The first roll happens before Round 1. Every stat is 0 until then.</div></div>';
  const { th, dh } = diceTables(last, true, true), n = done.length;
  return `<div class="card dice-hq"><h3>🎲 Stat Dice Roll ${G.year}</h3><div class="dk-mut small">${n} roll${n > 1 ? 's' : ''} so far (Rounds 1–${last + 1}). Each stat has gained 1d6 + 1 per roll (average 4.5, so about ${(n * 4.5).toFixed(0)} by now). Highlighted: the latest roll. Totals are used literally by the race engine; everything wipes to 0 next season.</div><h4>🏎️ Constructors</h4>${th}<h4>👤 Drivers</h4>${dh}</div>`;
}
const _dice_hqTabs = hqTabs;
hqTabs = function () { const t = _dice_hqTabs.apply(this, arguments); if (diceOn() && !t.includes('dice')) { const i = t.indexOf('standings'); t.splice(i + 1, 0, 'dice'); } return t; };
TAB_NAMES.dice = '🎲 Dice';
const _dice_viewHQ = viewHQ;
viewHQ = function () { if (TAB === 'dice' && diceOn()) return diceHQ(); return _dice_viewHQ.apply(this, arguments); };

// ---------- FIA documents ----------
function diceDocs() {
  const S = G.dice, i = WK.diceR, R = S && S.rolls[i]; if (!R) return;
  const have = k => docState().list.some(d => d.key === k), ent = WK.entries || [];
  if (!have('dicet')) {
    const ts = [...new Set(ent.map(e => e.t.id))].map(id => G.teams[id]).filter(t => t && R.t[t.id]).sort((a, b) => diceSum(S.t[b.id], DICE_TS) - diceSum(S.t[a.id], DICE_TS));
    docAdd('dicet', 'Stat Dice Roll - Constructors', 'Decision', 0, 540, { kind: 'dicetab', title: 'Stat Dice Roll - Constructors - Round ' + (i + 1), head: ['CONSTRUCTOR'].concat(DICE_TS.map(([, n]) => n.toUpperCase()), ['TOTAL']), rows: ts.map(t => [t.name].concat(DICE_TS.map(([k], j) => `+${R.t[t.id][j]} = ${S.t[t.id][k]}`), [diceSum(S.t[t.id], DICE_TS)])), notes: ['Each constructor stat rolls 1d6 + 1 (2 to 7) before every round; the roll is added to the season total shown. Power and Reliability come from the constructor\'s own dice this season, not the engine supplier. Totals started the season at 0 and are used as the car\'s ratings.'] });
  }
  if (!have('diced')) {
    const ds = ent.map(e => e.d).filter(d => R.d[d.id]).sort((a, b) => diceOvr(S.d[b.id]) - diceOvr(S.d[a.id]));
    docAdd('diced', 'Stat Dice Roll - Drivers', 'Decision', 0, 545, { kind: 'dicetab', title: 'Stat Dice Roll - Drivers - Round ' + (i + 1), head: ['DRIVER'].concat(DICE_DS.map(([, n]) => n.toUpperCase()), ['OVERALL']), rows: ds.map(d => [d.name].concat(DICE_DS.map(([k], j) => `+${R.d[d.id][j]} = ${S.d[d.id][k]}`), [diceOvr(S.d[d.id]).toFixed(1)])), notes: ['Each driver stat rolls 1d6 + 1 (2 to 7) before every round; the roll is added to the season total shown. Overall = Pace x 0.45 + Racecraft x 0.2 + Consistency x 0.15 + Wet Weather x 0.1 + Tyre Management x 0.1. A driver who joins mid-season starts from 0.'] });
  }
}
docsSync = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (G && WK && WK.entries && diceOn() && G.dice) { try { diceDocs(); docTab(); } catch (e) { console.error(e); } }
  return r;
}; })(docsSync);
fmtDocTable('dicetab', 'Stat Dice Roll', h => /DRIVER|CONSTRUCTOR/.test(h), undefined, true);

// no FIA documents for a round until its dice have been rolled (the weekend's paperwork, the dice sheets included, appears after)
function dicePending() {
  if (!diceOn() || !G.dice || !WK) return false;
  const r = WK.diceR != null ? WK.diceR : G.round; if (G.dice.seen[r]) return false;
  if (WK.diceStage != null && WK.stage !== WK.diceStage) { G.dice.seen[r] = 1; WK.diceShow = false; return false; }   // the weekend moved on (skipped)
  return true;
}
docsSync = (function (prev) { return function () { if (dicePending()) return; return prev.apply(this, arguments); }; })(docsSync);
