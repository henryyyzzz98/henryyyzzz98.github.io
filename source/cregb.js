// ===================== CUSTOM REGULATIONS · SECTION B: TECHNICAL RULES =====================
const CRB_CAR = { slow: { corner: 0.95, accel: 0.93, brake: 0.9, drag: 1.04 }, std: { corner: 1, accel: 1, brake: 1, drag: 1 }, fast: { corner: 1.05, accel: 1.07, brake: 1.1, drag: 0.96 } };
const CRB_REL = { bullet: 0.0006, high: 0.0010, good: 0.0020, meddle: 0.0030, bad: 0.0045 };
const CRB_HAND = { stab: 1, drv: 1.5, prec: 0.5 };
const CRB_TYRE = { bal: 1, aggr: 1.2, endu: 0.8 };
const CRB_CONCEPTS = { highRake: 'High Rake', lowRake: 'Low Rake', outwash: 'Extreme Outwash', sizeZero: 'Size Zero', conservative: 'Conservative', brakeDuct: 'Aggressive Brake Duct' };
// era → concept rating shift (car-rating points; scaled by how much the circuit rewards downforce or straight-line speed)
const CRB_ERA = { bal: {}, hdf: { highRake: 1.2, outwash: 1.0, lowRake: -0.8 }, ldrag: { lowRake: 1.2, sizeZero: 1.0, highRake: -0.8, outwash: -0.8 }, cons: { conservative: 1.0, brakeDuct: -0.8 } };
const CRB_AIDS = { as: 'Active Suspension', tc: 'Traction Control', abs: 'ABS', aa: 'Active Aero', tpms: 'Advanced TPMS' };
const CRB_BAN = { legacy: ['as', 'tc', 'abs'], total: ['as', 'tc', 'abs', 'aa', 'tpms'], modern: [], asus: ['as'], aero: ['aa'], tc: ['tc'], abs: ['abs'], tpms: ['tpms'], elec: ['tc', 'abs', 'tpms'], split: ['as', 'aa'] };
const CRB_WMIN = { '620': 620, '640': 640, '660': 660 };

CR_DEF.push(
  { sec: 'B', k: 'car', name: 'Car profile', opts: [['slow', 'Slower Cars', 'Lower corner speed 0.95x, weaker base acceleration 0.93x and braking 0.9x, and more drag 1.04x. Lap-time effects vary by circuit.'], ['std', 'Standard Cars', 'All values set at 1x.'], ['fast', 'Faster Cars', 'Higher corner speed 1.05x, stronger base acceleration 1.07x and braking 1.1x, and less drag 0.96x. Lap-time effects vary by circuit.']] },
  { sec: 'B', k: 'rel', name: 'Reliability profile', opts: [['bullet', 'Bulletproof Machinery', 'Mechanical DNFs are almost unheard of with a 0.06% per-lap failure chance.'], ['high', 'High Reliability', 'Baseline 0.10% per-lap mechanical failure chance remains in force.'], ['good', 'Good Reliability', 'Teams face a 0.20% per-lap mechanical failure chance.'], ['meddle', 'Meddling Reliability', 'Mechanical trouble creeps up to a 0.30% per-lap failure chance.'], ['bad', 'Bad Reliability', 'Reliability nosedives to a 0.45% per-lap mechanical failure chance.']] },
  { sec: 'B', k: 'tank', name: 'Fuel tank capacity', desc: 'Maximum N kg on board. Active only when race refuelling is allowed.', need: r => r.refuel === 'allow', needTxt: '⚠️ Inactive until Race refuelling is set to Refuelling Allowed.', opts: [['60', '60 kg Tank', 'Maximum 60 kg on board. Active only when race refuelling is allowed.'], ['80', '80 kg Tank', 'Maximum 80 kg on board. Active only when race refuelling is allowed.'], ['100', '100 kg Tank', 'Maximum 100 kg on board. Active only when race refuelling is allowed.']] },
  { sec: 'B', k: 'era', name: 'Technical regulation era', opts: [['bal', 'Balanced Era', 'Neutral technical rules leave concept strengths largely untouched. Affected concepts: none — neutral environment.'], ['hdf', 'High Downforce Era', 'High-downforce concepts gain extra value while slippery, conservative ideas lose some edge. Affected concepts: High Rake, Extreme Outwash, Low Rake.'], ['ldrag', 'Low-Drag Era', 'Low-drag concepts gain extra value while higher-downforce solutions become less rewarding. Affected concepts: Low Rake, Size Zero, High Rake, Extreme Outwash.'], ['cons', 'Conservative Packaging Era', 'Stable, robust packaging concepts gain some value while aggressive brake-duct ideas lose some edge. Affected concepts: Conservative, Aggressive Brake Duct.']] },
  { sec: 'B', k: 'hand', name: 'Handling rules', opts: [['stab', 'Stability-Assisted Era', 'Cornering and braking skill translate to the usual 0.05 s per point. Driver skill effect 1.00x · cornering gain/point 0.150 km/h · braking gain/point 0.120 m/s².'], ['drv', 'Driver Dominant Era', 'Driver technique shines with a 50% larger cornering/braking impact. Driver skill effect 1.50x · cornering gain/point 0.200 km/h · braking gain/point 0.160 m/s².'], ['prec', 'Precision Assisted Era', 'Advanced stability tools halve the per-point lap-time gain to 0.025 s. Driver skill effect 0.50x · cornering gain/point 0.120 km/h · braking gain/point 0.080 m/s².']] },
  { sec: 'B', k: 'weight', name: 'Minimum chassis weight', opts: [['620', '620 kg', 'Teams may develop chassis mass down to 620.0 kg, but no lower.'], ['640', '640 kg', 'The baseline 640.0 kg minimum chassis weight remains in force.'], ['660', '660 kg', 'Cars must weigh at least 660.0 kg, forcing heavier chassis into the next season.']] },
  { sec: 'B', k: 'aids', name: 'Driver aid rules', opts: [['legacy', 'Legacy Electronics Ban', 'Traditional bans keep suspension trickery and launch aids illegal. Banned: Active Suspension, Traction Control, ABS.'], ['total', 'Total Driver Aid Prohibition', 'All electronic driver assists are outlawed across the grid. Banned: Active Suspension, Traction Control, ABS, Active Aero, Advanced TPMS.'], ['modern', 'Modern Relaxation', 'Electronics arms race allowed; no driver aids are banned.'], ['asus', 'Active Suspension Clampdown', 'Active suspension remains outlawed while other aids slipped through. Banned: Active Suspension.'], ['aero', 'Active Aero Restriction', 'Movable aero surfaces are deemed illegal driver assists. Banned: Active Aero.'], ['tc', 'Traction Control Crackdown', 'Electronics that tame wheelspin are once again outlawed. Banned: Traction Control.'], ['abs', 'ABS Clampdown', 'Brake modulation systems are prohibited to keep braking skill central. Banned: ABS.'], ['tpms', 'Thermal Management Limits', 'Advanced TPMS packages are outlawed to spice up tyre wear. Banned: Advanced TPMS.'], ['elec', 'Electronics Clampdown', 'Launch and braking aids are removed alongside tyre telemetry. Banned: Traction Control, ABS, Advanced TPMS.'], ['split', 'Aero & Suspension Split', 'Movable aero and platform tricks are both outlawed this era. Banned: Active Suspension, Active Aero.']] },
  { sec: 'B', k: 'tyreP', name: 'Tyre profile', opts: [['bal', 'Balanced Compounds', 'Base compound wear stays unchanged across the tyre range. Base tyre wear +0% · expected effect: balanced baseline.'], ['aggr', 'Aggressive Compounds', 'Base compound wear rises 20% across the tyre range. Base tyre wear +20% · expected effect: shorter tyre life.'], ['endu', 'Endurance Focus', 'Base compound wear falls 20% across the tyre range. Base tyre wear −20% · expected effect: longer tyre life.']] },
);

// which driver aids are legal (null = regulation not set: aids are not modelled, as before)
function crbAids(G0) { const v = crOf(G0).aids; if (!v) return null; const ban = CRB_BAN[v] || []; return Object.fromEntries(Object.keys(CRB_AIDS).map(k => [k, !ban.includes(k)])); }

// ---------- rules: tyre wear ----------
crApply = (function (prev) { return function (G0) {
  prev.apply(this, arguments);
  if (!G0 || !G0.rules || !crAny(G0)) return;
  const r = crOf(G0), a = crbAids(G0);
  let m = r.tyreP ? CRB_TYRE[r.tyreP] : 1;
  if (a && a.tpms) m *= 0.92;
  G0.rules.wearMul = (G0.rules.wearMul || 1) * m;
}; })(crApply);
XR_TANK = race => { const r = crOf(race.G); return r.refuel === 'allow' && r.tank ? +r.tank : Infinity; };

// ---------- lap time: car profile, handling, driver aids, concepts, chassis weight ----------
function crbTrackMix(track) { const s = (track.df || 0.5) + (track.pw || 0.5); return { df: (track.df || 0.5) / s, pw: (track.pw || 0.5) / s }; }
const _crb_lapTimeFor = lapTimeFor;
lapTimeFor = function (G0, c, track, o) {
  let lt = _crb_lapTimeFor.apply(this, arguments);
  const r = crOf(G0); if (!crAny(G0) || !c || !c.d || !c.t) return lt;
  const mx = crbTrackMix(track), base = track.base;
  if (r.car && r.car !== 'std') { const P = CRB_CAR[r.car];
    lt *= 1 - (0.30 * mx.df * (P.corner - 1) + 0.10 * (P.accel - 1) + 0.05 * (P.brake - 1) - 0.20 * mx.pw * (P.drag - 1)); }
  const a = crbAids(G0);
  let k = r.hand ? CRB_HAND[r.hand] : 1;
  if (a) k *= (a.tc ? 0.9 : 1) * (a.abs ? 0.9 : 1); // traction control and ABS take some of the driver's skill out of it
  if (k !== 1) lt += (k - 1) * (85 - c.d.pace) * 0.0006 * base;
  if (a) lt *= 1 - ((a.as ? 0.0035 : 0) + (a.aa ? 0.003 * (0.5 + mx.pw) : 0) + (a.tc ? 0.001 : 0) + (a.abs ? 0.001 : 0));
  if (r.era && r.era !== 'bal') { const con = crbConcept(G0, c.t.id), v = (CRB_ERA[r.era] || {})[con] || 0;
    if (v) lt -= v * (r.era === 'hdf' ? 0.5 + mx.df : r.era === 'ldrag' ? 0.5 + mx.pw : 1) * 0.0011 * base; }
  if (r.weight) lt += (crbWeight(G0, c.t.id) - 640) * 0.03 * base / 90;
  return lt;
};
// traction control and ABS make spins and lock-ups less likely
{ const prev = XPH.crashMul; XPH.crashMul = function (race, c) { const m = prev ? prev.apply(this, arguments) || 1 : 1; const a = crbAids(race.G); return a ? m * (a.tc ? 0.8 : 1) * (a.abs ? 0.9 : 1) : m; }; }
// reliability profile: the field's average per-lap mechanical failure chance is set; better teams still fail less
{ const prev = XPH.relMul; XPH.relMul = function (race, c) {
  const m = prev ? prev.apply(this, arguments) || 1 : 1, p = CRB_REL[crOf(race.G).rel]; if (!p) return m;
  if (race.crRelAvg == null) { const f = race.cars.map(x => Math.pow(Math.max(1, 100 - teamRel(race.G, x.t)) / 15, 1.6)); race.crRelAvg = f.reduce((s, x) => s + x, 0) / Math.max(1, f.length); }
  return m * p / (simC('mech') * race.crRelAvg);
}; }

// ---------- car concepts ----------
function crbConcepts(G0) {
  if (!G0.crCon || G0.crCon.y !== G0.year) {
    const prev = (G0.crCon && G0.crCon.map) || {}, keys = Object.keys(CRB_CONCEPTS), map = {};
    Object.values(G0.teams).forEach(t => { map[t.id] = prev[t.id] && Math.random() < 0.55 ? prev[t.id] : pick(keys); });
    G0.crCon = { y: G0.year, map };
  }
  return G0.crCon.map;
}
function crbConcept(G0, tid) { const m = crbConcepts(G0); if (!m[tid]) m[tid] = pick(Object.keys(CRB_CONCEPTS)); return m[tid]; }
A.crcon = function (el) { if (!G || G.round > 0 || !G.teams[G.player]) return; crbConcepts(G)[G.player] = el.value; autosave(); render(); };

// ---------- chassis weight ----------
function crbWmin(G0) { return CRB_WMIN[crOf(G0).weight] || 640; }
function crbWeights(G0) {
  const min = crbWmin(G0);
  if (!G0.crWt || G0.crWt.y !== G0.year) { // a new car each season: starts a few kilos over the limit
    const prev = (G0.crWt && G0.crWt.w) || {}, w = {};
    Object.values(G0.teams).forEach(t => { w[t.id] = Math.max(min, (prev[t.id] || min) + rnd(3, 9) - (t.id === G0.player ? 0 : rnd(0, 2) * (t.dev || 1))); });
    G0.crWt = { y: G0.year, w };
  }
  Object.keys(G0.crWt.w).forEach(k => { if (G0.crWt.w[k] < min) G0.crWt.w[k] = min; });
  return G0.crWt.w;
}
function crbWeight(G0, tid) { const w = crbWeights(G0); if (w[tid] == null) w[tid] = crbWmin(G0) + rnd(3, 10); return w[tid]; }
const CRB_WSIZE = { minor: [0.8, 2.0, 0], major: [2.0, 5.0, 0.1], radical: [-2.0, 8.0, 0] };
function crbDev(G0) {
  const r = crOf(G0); if (!r.weight) return;
  const min = crbWmin(G0), w = crbWeights(G0);
  Object.values(G0.teams).forEach(t => { if (t.id === G0.player) return; const m = (t.dev || 1) * (t.money > 0 ? 1 : 0.5); w[t.id] = Math.max(min, crbWeight(G0, t.id) - rnd(0, 0.55) * m); });
  const P = G0.crWtProj; if (!P || --P.left > 0) return;
  G0.crWtProj = null; const me = G0.teams[G0.player]; if (!me) return;
  const [lo, hi, fail] = CRB_WSIZE[P.size], g = fail && Math.random() < fail ? 0 : rnd(lo, hi), before = crbWeight(G0, me.id);
  w[me.id] = Math.max(min, before - g);
  news(G0, `⚖️ Weight-saving ${RD_SIZES[P.size].name.toLowerCase()} project delivered: ${before.toFixed(1)} → ${w[me.id].toFixed(1)} kg${w[me.id] <= min ? ' (at the limit)' : ''}`);
}
A.crwt = function (el) {
  const s = RD_SIZES[el.dataset.size], me = G.teams[G.player];
  if (G.crWtProj || me.spent + s.cost > (typeof capHard === 'function' ? capHard(G) : capFor(G)) || me.money < s.cost) return toast('Not possible right now');
  me.money -= s.cost; me.spent += s.cost; G.crWtProj = { size: el.dataset.size, left: s.races };
  toast(`${s.name} weight-saving project started`); autosave(); render();
};

const _crb_startWeekend = startWeekend;
startWeekend = function () { if (G && crAny(G)) { if (crOf(G).era) crbConcepts(G); if (crOf(G).weight) crbWeights(G); } return _crb_startWeekend.apply(this, arguments); };
const _crb_applyRaceResult = applyRaceResult;
applyRaceResult = function (G0) { const out = _crb_applyRaceResult.apply(this, arguments); try { crbDev(G0); } catch (e) { console.error('crbDev', e); } return out; };

// ---------- HQ: technical overview table / manager's car page ----------
function crbTechTable() {
  if (!G) return '';
  const r = crOf(G), con = r.era, wt = r.weight; if (!con && !wt) return '';
  const rows = Object.values(G.teams).filter(t => !t.xt);
  return `<div class="cr-ers"><div class="small" style="margin:10px 0 4px"><b>🔧 Technical picture</b>${wt ? ` <span class="mut">· minimum weight ${crbWmin(G)} kg</span>` : ''}${con && con !== 'bal' ? ` <span class="mut">· ${esc(CR_DEF.find(d => d.k === 'era').opts.find(o => o[0] === con)[1])}</span>` : ''}</div>
    <table class="small"><tr><th>Team</th>${con ? '<th>Concept</th><th>Era effect</th>' : ''}${wt ? '<th>Chassis weight</th>' : ''}</tr>${rows.map(t => { const c = con ? crbConcept(G, t.id) : null, v = c ? (CRB_ERA[con] || {})[c] || 0 : 0;
      return `<tr class="${t.id === G.player ? 'me' : ''}"><td>${tbar(t.id)}${esc(t.name)}</td>${con ? `<td>${CRB_CONCEPTS[c]}</td><td class="${v > 0 ? 'good' : v < 0 ? 'bad' : 'mut'}">${v > 0 ? '▲ gains' : v < 0 ? '▼ loses' : '—'}</td>` : ''}${wt ? `<td>${crbWeight(G, t.id).toFixed(1)} kg</td>` : ''}</tr>`; }).join('')}</table></div>`;
}
const _crb_hqMenu = hqMenu;
hqMenu = function () { const h = _crb_hqMenu.apply(this, arguments), t = crbTechTable(); return t ? h.replace(/<\/div>\s*$/, t + '</div>') : h; };
function crbCarCard() {
  if (!G || G.spectator || !G.teams[G.player]) return '';
  const r = crOf(G), me = G.teams[G.player]; if (!r.era && !r.weight) return '';
  const capLeft = capFor(G) - me.spent, P = G.crWtProj;
  const con = r.era ? `<div class="card" style="background:var(--panel2);padding:10px"><div class="row"><b class="sp">Car concept</b>${r.era !== 'bal' ? `<span class="small mut">${esc(CR_DEF.find(d => d.k === 'era').opts.find(o => o[0] === r.era)[1])}</span>` : ''}</div>
      <select data-a="crcon" ${G.round > 0 ? 'disabled' : ''} style="width:100%;margin-top:6px">${Object.entries(CRB_CONCEPTS).map(([k, n]) => { const v = (CRB_ERA[r.era] || {})[k] || 0; return `<option value="${k}" ${crbConcept(G, me.id) === k ? 'selected' : ''}>${n}${v > 0 ? ' ▲' : v < 0 ? ' ▼' : ''}</option>`; }).join('')}</select>
      <div class="small mut" style="margin-top:6px">${G.round > 0 ? 'The concept is locked for this season — choose again before round 1 next year.' : 'Choose before round 1: the concept is locked once the season starts. ▲ gains / ▼ loses under the current era.'}</div></div>` : '';
  const wt = r.weight ? `<div class="card" style="background:var(--panel2);padding:10px"><div class="row"><b class="sp">Chassis weight</b><span class="small">${crbWeight(G, me.id).toFixed(1)} kg · limit ${crbWmin(G)} kg</span></div>
      ${P ? `<div class="small" style="margin-top:6px">${RD_SIZES[P.size].name} weight-saving project · ${P.left} race${P.left > 1 ? 's' : ''} to go</div>` : `<div class="row" style="margin-top:6px">${Object.entries(RD_SIZES).map(([sk, s]) => `<button class="sm" data-a="crwt" data-size="${sk}" ${capLeft < s.cost || me.money < s.cost || G.round >= G.cal.length || crbWeight(G, me.id) <= crbWmin(G) ? 'disabled' : ''}>${s.name} ${fmtM(s.cost)} · ${s.races}r</button>`).join('')}</div>`}
      <div class="small mut" style="margin-top:6px">Every kilo over the limit costs about 0.03 s a lap. Each new season's car starts a few kilos heavier.</div></div>` : '';
  return `<div class="card" style="grid-column:1/-1"><h3>🔧 Technical regulations</h3><div class="grid g2">${con}${wt}</div></div>`;
}
if (typeof hqCar === 'function') { const _crb_hqCar = hqCar; hqCar = function () { const h = _crb_hqCar.apply(this, arguments), c = crbCarCard(); return c ? h.replace(/<\/div>\s*$/, c + '</div>') : h; }; }
document.addEventListener('change', ev => { const el = ev.target; if (el && el.dataset && el.dataset.a === 'crcon') A.crcon(el); }, true);
