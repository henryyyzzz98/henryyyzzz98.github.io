// ===================== CUSTOM REGULATIONS (batch 1) =====================
// Each regulation can be switched on or off. Off = the real rules of each season. On = the chosen option.
// State: SETUP.cr (new game) / G.cr (in game) = { key: value } for every regulation that is switched on.
const CR_PTS_SETS = [['p50', '1950–59 · 8-6-4-3-2', [8, 6, 4, 3, 2]], ['p60', '1960 · 8-6-4-3-2-1', [8, 6, 4, 3, 2, 1]], ['p61', '1961–90 · 9-6-4-3-2-1', [9, 6, 4, 3, 2, 1]],
  ['p91', '1991–2002 · 10-6-4-3-2-1', [10, 6, 4, 3, 2, 1]], ['p03', '2003–09 · 10-8-6-5-4-3-2-1', [10, 8, 6, 5, 4, 3, 2, 1]], ['p10', '2010–today · 25-18-15-12-10-8-6-4-2-1', [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]]];
const CR_ERS_LIM = { cap: 8.0, mul: 2.5, rel: 100 }, CR_ERS_SPEC = { cap: 4.0, mul: 1.6, rel: 85 };
const CR_DEF = [
  { k: 'entMax', name: 'Maximum entries per team', desc: 'A constructor may register at most N cars.', opts: [['1', '1 car'], ['2', '2 cars'], ['3', '3 cars']] },
  { k: 'entReq', name: 'Entry count requirement', opts: [['upto', 'Up to the maximum', 'Each constructor registers between one car and the maximum.'], ['exact', 'Exactly the maximum', 'Every constructor registers exactly the maximum. DNS and DNQ remain possible.']] },
  { k: 'share', name: 'Shared drives', opts: [['ban', 'Banned', 'A driver may only race the car he started in. No handing cars over to team-mates during a race.'], ['allow', 'Allowed', 'A driver whose car is out may take over a team-mate\'s car mid-race; the points are split.']] },
  { k: 'reserve', name: 'Compulsory reserve sessions', desc: 'Each team must field a reserve in N completed practice sessions per season.', opts: [['0', 'Off']].concat([...Array(10)].map((_, i) => [String(i + 1), `On — ${i + 1}`])) },
  { k: 'sc', name: 'Safety cars', opts: [['none', 'No Safety Cars', 'Race control never deploys a physical or virtual safety car.'], ['phys', 'Physical Safety Cars', 'Only the physical safety car may neutralise a race.'], ['all', 'All Safety Car Types', 'Race control may deploy either a physical or virtual safety car.']] },
  { k: 'refuel', name: 'Race refuelling', opts: [['ban', 'Banned', 'Cars start with race fuel. No tank limit or refuelling controls apply.'], ['allow', 'Refuelling Allowed', 'Teams plan fuel stints. Refuelling adds 1.5 seconds per 10 kg after tyre service.']] },
  { k: 'tyre', name: 'Mandatory tyre compound usage', opts: [['on', 'Enabled', 'Use two different dry compounds. Track wetness above 0.5 mm exempts the entire field.'], ['off', 'Disabled', 'No compound-change requirement. Zero-stop races are permitted.']] },
  { k: 'drs', name: 'DRS policy', opts: [['on', 'Enabled', 'Available in designated zones from lap 3 onward.'], ['off', 'Disabled', 'DRS is banned for all race sessions.']] },
  { k: 'ers', name: 'ERS deployment', opts: [['spec', 'Spec ERS', 'Standardised battery deployment and harvest systems are legal.'], ['open', 'Open ERS Development', 'Teams develop and manufacture their own ERS units within legal limits: capacity cap 8.0 MJ, acceleration multiplier cap 2.5x, reliability cap 100.'], ['off', 'Disabled', 'No battery deployment is allowed in race sessions.']] },
  { k: 'pts', name: 'Points system', opts: CR_PTS_SETS.map(([v, l]) => [v, l]).concat([['custom', 'Custom…', 'Type the points for each position, best first.']]) },
  { k: 'pole', name: 'Pole point', opts: [['off', 'Off'], ['on', 'On', '+1 point for the qualifying pole winner before grid penalties, credited once after the race.']] },
  { k: 'fl', name: 'Fastest lap point', opts: [['off', 'Off'], ['on', 'On', "+1 point for the race's final fastest-lap holder, credited once after the race."]] },
  { k: 'quali', name: 'Qualifying format', opts: [
    ['twoday', 'Two-day timed qualifying (1950–1995)', 'Friday and Saturday sessions; each driver\'s best time from either day sets the grid.'],
    ['single', 'One-hour session (1996–2002)', 'A single 60-minute session with a 12-lap limit; the fastest lap takes pole.'],
    ['onelap', 'Single-lap qualifying (2003–2004)', 'Each driver runs alone for one flying lap. A first lap in championship order sets the running order; the second lap, run slowest-first, sets the grid.'],
    ['agg', 'Aggregate single-lap (2005)', 'Two single-lap sessions, one car on track at a time; both times added together set the grid.'],
    ['kofuel', 'Knockout with race-fuel Q3 (2006–2009)', 'Q1, Q2 and Q3; the top 10 run Q3 with their race fuel on board, so the fastest car doesn\'t always take pole.'],
    ['knockout', 'Knockout qualifying (2010–present)', 'Q1, Q2 and Q3: the slowest cars drop out each round, the top 10 shoot out for pole.'],
    ['elim', 'Elimination qualifying (2016)', 'Q1, Q2 and Q3 with the slowest car knocked out every 90 seconds.']] },
];
const crOf = G0 => typeof fiaCrOf === 'function' ? fiaCrOf(G0) : (G0 && G0.cr) || {};
const crAny = G0 => Object.keys(crOf(G0)).some(k => k !== 'ptsC' && k !== 'sprintR' && k !== 'bestNv');

// ---------- settings form ----------
const CR_SECS = [['A', 'Section A · Sporting rules'], ['B', 'Section B · Technical rules'], ['C', 'Section C · Commercial rules']];
function crForm(r, ctx) {
  return CR_SECS.map(([sk, sl]) => { const defs = CR_DEF.filter(D => (D.sec || 'A') === sk); return defs.length ? `<div class="cr-sec">${sl}</div>${crCells(r, ctx, defs)}` : ''; }).join('');
}
function crCells(r, ctx, defs) {
  const cells = defs.map(D => {
    const on = r[D.k] != null, v = on ? r[D.k] : D.opts[0][0], o = D.opts.find(x => x[0] === v) || D.opts[0];
    const sel = `<select data-crk="${D.k}" data-ctx="${ctx}" style="width:100%">${D.opts.map(([ov, ol]) => `<option value="${ov}" ${ov === v ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`;
    const custom = on && D.k === 'pts' && v === 'custom' ? `<input data-crc="ptsC" data-ctx="${ctx}" value="${esc(r.ptsC || '25,18,15,12,10,8,6,4,2,1')}" style="width:100%;margin-top:4px" placeholder="25,18,15,12,10,8,6,4,2,1">` : '';
    let note = on ? (o[2] || D.desc || '') : 'Real rules of each season';
    if (on && D.need && !D.need(r)) note = D.needTxt + ' ' + note;
    return `<div class="cr-cell ${on ? 'on' : ''}"><label class="cr-h"><input type="checkbox" data-crt="${D.k}" data-ctx="${ctx}" ${on ? 'checked' : ''}><b>${esc(D.name)}</b></label>
      ${on ? sel + custom + (D.extra ? D.extra(r, ctx, v) : '') : ''}<div class="small ${on ? '' : 'mut'} cr-note">${esc(note)}</div></div>`;
  }).join('');
  return `<div class="cr-grid">${cells}</div>`;
}
function crTarget(ctx) { if (ctx === 'g') { G.cr = G.cr || {}; return G.cr; } SETUP.cr = SETUP.cr || {}; return SETUP.cr; }
function crChanged(ctx) {
  if (ctx === 'g' && G) { crApply(G); G.crY = null; if (typeof autosave === 'function') autosave(); }
  render();
}
document.addEventListener('change', ev => {
  const el = ev.target; if (!el || !el.dataset || !el.dataset.ctx) return;
  if (el.dataset.crt) { const r = crTarget(el.dataset.ctx), D = CR_DEF.find(x => x.k === el.dataset.crt); if (el.checked) r[D.k] = D.opts[0][0]; else delete r[D.k]; crChanged(el.dataset.ctx); }
  else if (el.dataset.crk) { crTarget(el.dataset.ctx)[el.dataset.crk] = el.value; crChanged(el.dataset.ctx); }
  else if (el.dataset.crc) { crTarget(el.dataset.ctx)[el.dataset.crc] = el.value; crChanged(el.dataset.ctx); }
}, true);

const _cr_viewSetup = viewSetup;
viewSetup = function () {
  const html = _cr_viewSetup.apply(this, arguments);
  SETUP.cr = SETUP.cr || {};
  const card = `<div class="card" style="margin-top:12px"><h3>Regulations</h3><div class="small mut" style="margin-bottom:8px">Tick a regulation to change it; unticked regulations follow the real rules of each season. They can be changed again from HQ during the game.</div>${crForm(SETUP.cr, 's')}</div>`;
  return html.replace('<div class="row" style="margin:16px 0 40px">', card + '<div class="row" style="margin:16px 0 40px">');
};
const _cr_hqMenu = hqMenu;
hqMenu = function () {
  const n = Object.keys(crOf(G)).filter(k => k !== 'ptsC' && k !== 'sprintR' && k !== 'bestNv').length;
  return _cr_hqMenu.apply(this, arguments) + `<div class="card" style="margin-top:12px"><div class="row"><h3 class="sp" style="margin:0">Regulations</h3><span class="chip">${n ? n + ' custom' : 'Real rules'}</span></div><div class="small mut" style="margin:6px 0 8px">Changes apply from the next session onwards. Points already scored stay as they are.</div>${crForm(crOf(G), 'g')}${crErsTable()}</div>`;
};
const _cr_startgame = A.startgame;
A.startgame = function () {
  const r = _cr_startgame.apply(this, arguments);
  if (G && !(G.results || []).length) { G.cr = JSON.parse(JSON.stringify(SETUP.cr || {})); crApply(G); }
  return r;
};

// ---------- sporting rules ----------
function crBaseRules(G0) {
  return G0.timeline ? rulesFor(dkRulesYear(G0)) : { year: G0.year, points: POINTS, bestN: 0, fl: null, sprintPts: SPRINT_POINTS, twoCompound: true, sc: true, vsc: true, quali: 'knockout', capOn: true, constructors: true, wearMul: 1 };
}
function crApply(G0) {
  if (!G0) return;
  if (!crAny(G0)) { if (G0.crOn) { G0.rules = G0.timeline ? rulesFor(dkRulesYear(G0)) : undefined; G0.crOn = false; } return; }
  const r = crOf(G0), b = crBaseRules(G0);
  if (r.pts === 'custom') { const p = String(r.ptsC || '').split(/[^0-9.]+/).map(Number).filter(x => x > 0); if (p.length) b.points = p; }
  else if (r.pts) { const s = CR_PTS_SETS.find(x => x[0] === r.pts); if (s) b.points = s[2].slice(); }
  if (r.quali) { // the chosen format applies to every round, whatever the real season used
    const q = { hour: 'single', ko: 'knockout' }[r.quali] || r.quali;
    b.qfmt = q; b.quali = ['twoday', 'onelap', 'agg', 'single', 'se'].includes(q) ? 'single' : q === 'kofuel' ? 'knockout' : (q === 'ielim' || q === 'cu') ? 'lapelim' : q;
  }
  if (r.sc) { b.sc = r.sc !== 'none'; b.vsc = r.sc === 'all'; }
  if (r.tyre) b.twoCompound = r.tyre === 'on';
  if (r.refuel) b.refuel = r.refuel === 'allow';
  if (r.fl) b.fl = null; // credited by crBonus below
  b.polePts = 0;
  G0.rules = b; G0.crOn = true;
}
ersOn = (function (prev) { return function (G0) { const v = crOf(G0).ers; return v ? v !== 'off' : prev.apply(this, arguments); }; })(ersOn);
drsOn = (function (prev) { return function (G0) { const v = crOf(G0).drs; return v ? v === 'on' : prev.apply(this, arguments); }; })(drsOn);

const _cr_startWeekend = startWeekend;
startWeekend = function () {
  if (G) { crApply(G); try { crPrune(G); } catch (e) { console.warn('crPrune', e); } crSeason(G); }
  CR_LIM = 0;
  const r = _cr_startWeekend.apply(this, arguments);
  if (WK) { WK.crLim = CR_LIM || 0; crPlanWeekend(G, WK); }
  return r;
};
const _cr_applyRaceResult = applyRaceResult;
applyRaceResult = function (G0, race, wk) {
  crApply(G0);
  const out = _cr_applyRaceResult.apply(this, arguments);
  try { crBonus(G0, race, wk); } catch (e) { console.error('crBonus', e); }
  try { crErsDev(G0); } catch (e) { console.error('crErs', e); }
  return out;
};
// pole point (quali pole before grid penalties) and fastest-lap point (final holder), once after the race
function crBonus(G0, race, wk) {
  const r = crOf(G0); if (race.sprint || (r.pole !== 'on' && r.fl !== 'on')) return;
  const s = G0.results[G0.results.length - 1]; if (!s) return;
  const give = (d, what) => {
    if (!d) return; const row = s.rows.find(x => x.id === d.id); if (!row) return;
    row.pts += 1; row[what] = 1; d.pts += 1; if (d.res && d.res.length) d.res[d.res.length - 1] += 1;
    if (G0.teams[row.team]) G0.teams[row.team].pts += 1;
  };
  if (r.pole === 'on') { const q = wk.Q && wk.Q.top && wk.Q.top[0]; give(q ? q.e.d : (wk.grid[0] && wk.grid[0].d), 'pole'); }
  if (r.fl === 'on' && race.fastest && race.fastest.c) give(race.fastest.c.d, 'fl');
  if (G0.rules && G0.rules.bestN && typeof recomputePoints === 'function') recomputePoints(G0);
}

// ---------- tyre rule: a wet track (over 0.5 mm of water) lifts the two-compound rule for the whole field ----------
hxChain('onStep', race => {
  if (race.crWet || race.sprint || crOf(race.G).tyre !== 'on' || !(race.rules && race.rules.twoCompound)) return;
  if (race.wet * 9 > 0.5) { race.crWet = true; race.rules = Object.assign({}, race.rules, { twoCompound: false }); race.msg('🌧️ Track wetness over 0.5 mm — the two-compound rule no longer applies to anyone', true); }
});

// ---------- entries ----------
let CR_LIM = 0;
const CR_NEAR = y => [1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map(k => y + k);
function crHistDriver(G0, id) { // a driver from a neighbouring season, for reserve / extra seats
  for (const y of CR_NEAR(G0.year)) {
    const H = HIST.years[y]; if (!H) continue;
    const row = H.drivers.find(x => HIST.drivers[x[0]][0] === id) || (H.free || []).find(x => HIST.drivers[x[0]][0] === id); if (!row) continue;
    const D = HIST.drivers[row[0]], team = H.drivers.includes(row), q = team ? row.slice(3) : row.slice(1);
    return { id: D[0], name: D[1], code: D[2], num: 0, nat: D[3], age: G0.year - D[4], pace: q[0] - 1, craft: q[1], cons: q[2], wet: q[3], tyre: q[4], salary: 0, until: G0.year, pot: 0, team: null, pts: 0, res: [], wins: 0, pods: 0, poles: 0, careerWins: 0, titles: 0, next: null, crGen: true };
  }
  return null;
}
// drivers without a seat this season, best first (adds rookies / veterans from neighbouring seasons if the pool is thin)
function crPool(G0, used) {
  const L = () => Object.values(G0.drivers).filter(d => !d.team && !d.retired && !used.has(d.id) && !d.crSeat && d.crOut !== G0.year);
  if (G0.timeline && L().length < Object.keys(G0.teams).length + 6) {
    for (const y of CR_NEAR(G0.year)) {
      const H = HIST.years[y]; if (!H) continue;
      H.drivers.concat(H.free || []).forEach(row => { const id = HIST.drivers[row[0]][0]; if (G0.drivers[id]) return; const D = HIST.drivers[row[0]]; if (G0.year - D[4] < 17 || G0.year - D[4] > 45) return; const d = crHistDriver(G0, id); if (d) G0.drivers[id] = d; });
      if (L().length >= Object.keys(G0.teams).length + 6) break;
    }
  }
  return L().sort((a, b) => (b.pace + b.craft) - (a.pace + a.craft));
}
function crNum(G0, d) {
  if (d.num) return; const taken = new Set(Object.values(G0.drivers).map(x => x.num).filter(Boolean));
  let n = 40; while (taken.has(n)) n++; d.num = n;
}
const _cr_weekendEntries = weekendEntries;
weekendEntries = function (G0) {
  let L = _cr_weekendEntries.apply(this, arguments).filter(e => e.d.crOut !== G0.year);
  const r = crOf(G0); if (!r.entMax && r.entReq !== 'exact') return L;
  const base = L.length, byT = new Map();
  L.forEach(e => { if (!byT.has(e.t.id)) byT.set(e.t.id, []); byT.get(e.t.id).push(e); });
  if (r.entReq === 'exact') Object.values(G0.teams).forEach(t => { if (!t.xt && !byT.has(t.id)) byT.set(t.id, []); });
  const used = new Set(L.map(e => e.d.id)); let out = [];
  byT.forEach((list, tid) => {
    const t = G0.teams[tid]; if (!t) return;
    const max = r.entMax ? +r.entMax : Math.max(1, t.cars || list.length || 2);
    list = list.slice().sort((a, b) => (a.standin ? 1 : 0) - (b.standin ? 1 : 0)).slice(0, max);
    if (r.entReq === 'exact' && list.length < max) {
      const own = Object.values(G0.drivers).filter(d => d.team === tid && !used.has(d.id) && !d.retired);
      const res = G0.crRes && G0.drivers[G0.crRes[tid]] && !used.has(G0.crRes[tid]) ? [G0.drivers[G0.crRes[tid]]] : [];
      const cand = own.concat(res, crPool(G0, used).filter(d => d.hteam === tid), crPool(G0, used));
      for (const d of cand) { if (list.length >= max) break; if (used.has(d.id)) continue; used.add(d.id); crNum(G0, d);
        list.push({ d, t, setup: rnd(0.3, 0.45), tyreKnow: rnd(0.15, 0.4), qualiPrep: rnd(0.15, 0.4), crExtra: true }); }
    }
    out = out.concat(list);
  });
  if (out.length > base) CR_LIM = Math.max(base, 26);
  return out;
};
const CR_WE = weekendEntries; // entries after the per-team limits (used to find drivers with no seat)
// shared drives banned: nobody hands a car over mid-race
hxChain('raceInit', race => { if (crOf(race.G).share === 'ban') race.cars.forEach(c => { c.share = null; }); });
// drivers with no seat all season under the entry rules are taken out of the season (restored if the rules change)
function crPrune(G0) {
  const r = crOf(G0), key = G0.year + ':' + (r.entMax || '') + ':' + (r.entReq || '') + ':' + G0.cal.length;
  if (G0.crPruneK === key) return; G0.crPruneK = key;
  Object.values(G0.drivers).forEach(d => { if (d.crOut != null) { if (d.crOut === G0.year && d.crTeam && G0.teams[d.crTeam] && !d.team) d.team = d.crTeam; delete d.crOut; delete d.crTeam; } });
  if (!r.entMax && r.entReq !== 'exact') return;
  const used = new Set(), r0 = G0.round, lim = CR_LIM;
  try { for (let i = G0.round; i < G0.cal.length; i++) { G0.round = i; CR_WE(G0).forEach(e => used.add(e.d.id)); } } finally { G0.round = r0; CR_LIM = lim; }
  const out = Object.values(G0.drivers).filter(d => d.team && G0.teams[d.team] && !used.has(d.id) && !(d.res && d.res.length));
  out.forEach(d => { d.crOut = G0.year; d.crTeam = d.team; d.team = null; });
  if (out.length) news(G0, `📋 No seat under the entry rules — out of the ${G0.year} season: ${out.map(d => d.name).join(', ')}`);
}
// cars beyond the grid limit do not qualify (the slowest in qualifying)
function crCut() {
  if (!WK || !WK.crLim) return;
  ['grid', 'sgrid'].forEach(k => {
    const g = WK[k]; if (!g || g.length <= WK.crLim) return;
    const cut = g.slice(WK.crLim); WK[k] = g.slice(0, WK.crLim);
    if (k === 'grid') { WK.crDnq = cut.map(e => e.d.id); news(G, `🚫 DNQ at ${WK.track.short}: ${cut.map(e => e.d.name).join(', ')} (${WK.crLim}-car grid)`); }
  });
}
const _cr_togrid = A.togrid; A.togrid = function () { const r = _cr_togrid.apply(this, arguments); crCut(); return r; };
const _cr_startrace = A.startrace; A.startrace = function () { crCut(); return _cr_startrace.apply(this, arguments); };
const _cr_deskGrid = deskGrid;
deskGrid = function (sprint) {
  let html = _cr_deskGrid.apply(this, arguments);
  if (!sprint && WK.crDnq && WK.crDnq.length) html = html.replace(/(<div class="dk-mut dkg-note">)/, `<div class="dk-mut dkg-note bad">🚫 Did not qualify (${WK.crLim}-car grid): ${WK.crDnq.map(id => esc(G.drivers[id] ? G.drivers[id].name : id)).join(', ')}</div>$1`);
  return html;
};
// DNS: with every seat filled, a car occasionally fails to take the start
hxChain('raceInit', race => {
  if (race.sprint || crOf(race.G).entReq !== 'exact') return;
  race.cars.forEach(c => { const rel = (c.t.rel || 80); if (Math.random() < 0.004 + Math.max(0, 90 - rel) * 0.0006) { race.retire(c, 'Did not start'); } });
});

// ---------- compulsory reserve sessions ----------
function crSeason(G0) {
  if (G0.crY === G0.year + ':' + (crOf(G0).reserve || 0) + ':' + G0.cal.length) return;
  G0.crY = G0.year + ':' + (crOf(G0).reserve || 0) + ':' + G0.cal.length;
  const n = +(crOf(G0).reserve || 0);
  if (!n) { G0.crPlan = null; return; }
  // reserve driver for each team: one per team, nobody racing
  const keep = G0.crRes && G0.crRes._y === G0.year ? G0.crRes : { _y: G0.year };
  const taken = new Set(Object.values(G0.drivers).filter(d => d.team).map(d => d.id).concat(Object.values(keep)));
  Object.values(G0.teams).filter(t => !t.xt).forEach(t => {
    if (keep[t.id] && G0.drivers[keep[t.id]] && !G0.drivers[keep[t.id]].team) return;
    const pool = crPool(G0, taken), d = pool.find(x => x.hteam === t.id) || pool[0]; if (!d) return;
    keep[t.id] = d.id; taken.add(d.id); crNum(G0, d);
  });
  G0.crRes = keep;
  // spread the sessions over the season: FP1 first, more sessions only if there are more sessions than rounds
  const R = G0.cal.length, done = (G0.crPlan && G0.crPlan.y === G0.year && G0.crPlan.done) || {}, sched = {};
  Object.keys(keep).filter(k => k !== '_y').forEach((tid, ti) => {
    const left = Math.max(0, n - (done[tid] || 0)), from = Math.min(R - 1, G0.round), span = R - from, list = [];
    for (let j = 0; j < left; j++) {
      const lap = Math.floor(j / Math.max(1, span)), slot = j % Math.max(1, span);
      const k = Math.min(left, span);
      list.push([from + (Math.floor((slot + 0.5) * span / Math.max(1, k)) + ti) % span, 1 + lap]);
    }
    sched[tid] = list;
  });
  G0.crPlan = { y: G0.year, n, sched, done };
}
// at the start of each weekend: which team runs its reserve in which session (anything that doesn't fit moves on)
function crPlanWeekend(G0, wk) {
  const P = G0.crPlan; wk.crRes = {}; if (!P || wk.sprint && wk.sessions < 1) return;
  Object.entries(P.sched).forEach(([tid, list]) => {
    const here = list.filter(x => x[0] === wk.round); if (!here.length) return;
    const left = P.n - (P.done[tid] || 0);
    const fps = [...new Set(here.map(x => Math.min(x[1], wk.sessions)))].slice(0, Math.max(0, left));
    const lost = here.length - fps.length;
    P.sched[tid] = list.filter(x => x[0] !== wk.round);
    if (lost > 0 && wk.round + 1 < G0.cal.length) for (let i = 0; i < lost; i++) P.sched[tid].push([wk.round + 1, 1 + i]);
    if (!fps.length && left > 0 && wk.round + 1 >= G0.cal.length) fps.push(1);
    if (fps.length) wk.crRes[tid] = fps;
  });
  // last weekend of the season: anyone still short runs the reserve in every session needed
  if (wk.round === G0.cal.length - 1) Object.keys(P.sched).forEach(tid => { const left = P.n - (P.done[tid] || 0); if (left > 0) wk.crRes[tid] = [...Array(Math.min(left, wk.sessions))].map((_, i) => i + 1); });
}
const _cr_runPractice = runPractice;
runPractice = function (G0, wk, session) {
  const P = G0.crPlan, swaps = [];
  if (P && wk.crRes && G0.crRes) Object.entries(wk.crRes).forEach(([tid, fps]) => {
    if (!fps.includes(session)) return;
    const res = G0.drivers[G0.crRes[tid]]; if (!res || wk.entries.some(e => e.d.id === res.id)) return;
    const mine = wk.entries.filter(e => e.t.id === tid); if (!mine.length) return;
    const e = mine[(P.done[tid] || 0) % mine.length];
    swaps.push({ e, r: { d: res, t: e.t, setup: e.setup * 0.85, tyreKnow: e.tyreKnow, qualiPrep: e.qualiPrep, crReserve: e.d.id } });
  });
  if (!swaps.length) return _cr_runPractice.apply(this, arguments);
  const orig = wk.entries; wk.entries = orig.map(e => { const s = swaps.find(x => x.e === e); return s ? s.r : e; });
  let rows; try { rows = _cr_runPractice.apply(this, arguments); } finally { wk.entries = orig; }
  swaps.forEach(({ e, r }) => {
    P.done[e.t.id] = (P.done[e.t.id] || 0) + 1;
    (wk.crLog = wk.crLog || []).push({ session, tid: e.t.id, res: r.d.id, out: e.d.id });
  });
  news(G0, `🧢 FP${session} at ${wk.track.short}: ${swaps.map(({ e, r }) => `${r.d.name} in for ${e.d.name} (${e.t.name}, ${P.done[e.t.id]}/${P.n})`).join(' · ')}`);
  return rows;
};

// ---------- open ERS development ----------
function crErsU(G0, tid) {
  G0.crErs = G0.crErs || {};
  if (!G0.crErs[tid]) G0.crErs[tid] = Object.assign({}, CR_ERS_SPEC);
  return G0.crErs[tid];
}
XPH.ersUnit = (race, c) => {
  if (crOf(race.G).ers !== 'open') return null;
  const u = crErsU(race.G, c.t.id);
  return { drain: CR_ERS_SPEC.cap / u.cap, gain: CR_ERS_SPEC.cap / u.cap, dmul: u.mul / CR_ERS_SPEC.mul, pmul: u.mul / CR_ERS_SPEC.mul, rel: Math.max(0, (100 - u.rel) / (100 - CR_ERS_SPEC.rel)) };
};
const CR_ERS_K = { cap: { name: 'Battery capacity', unit: ' MJ', per: 0.25, dp: 2 }, mul: { name: 'Acceleration multiplier', unit: 'x', per: 0.06, dp: 2 }, rel: { name: 'ERS reliability', unit: '', per: 2, dp: 1 } };
function crErsDev(G0) {
  if (crOf(G0).ers !== 'open') return;
  Object.values(G0.teams).forEach(t => {
    const u = crErsU(G0, t.id);
    if (t.id === G0.player) return;
    const m = (t.dev || 1) * (t.money > 0 ? 1 : 0.5) * (t.works ? 1.15 : 0.9);
    u.cap = Math.min(CR_ERS_LIM.cap, u.cap + rnd(0, 0.09) * m * (CR_ERS_LIM.cap - u.cap) / 4);
    u.mul = Math.min(CR_ERS_LIM.mul, u.mul + rnd(0, 0.04) * m * (CR_ERS_LIM.mul - u.mul) / 0.9);
    u.rel = Math.min(CR_ERS_LIM.rel, u.rel + rnd(-0.4, 1.2) * m * (CR_ERS_LIM.rel - u.rel) / 15);
  });
  const P = G0.crErsProj; if (!P) return;
  if (--P.left > 0) return;
  G0.crErsProj = null;
  const me = G0.teams[G0.player]; if (!me) return;
  const sz = RD_SIZES[P.size], K = CR_ERS_K[P.k], u = crErsU(G0, me.id);
  const g = sz.fail && Math.random() < sz.fail ? 0 : rnd(sz.min, sz.max) * K.per, before = u[P.k];
  u[P.k] = clamp(u[P.k] + g, P.k === 'rel' ? 40 : P.k === 'cap' ? 1 : 1, CR_ERS_LIM[P.k]);
  news(G0, `🔋 ERS ${K.name.toLowerCase()} ${sz.name.toLowerCase()} project delivered: ${before.toFixed(K.dp)} → ${u[P.k].toFixed(K.dp)}${K.unit}`);
}
function crErsTable() {
  if (!G || crOf(G).ers !== 'open') return '';
  const rows = Object.values(G.teams).filter(t => !t.xt).map(t => ({ t, u: crErsU(G, t.id) })).sort((a, b) => (b.u.cap / 8 + b.u.mul / 2.5 + b.u.rel / 100) - (a.u.cap / 8 + a.u.mul / 2.5 + a.u.rel / 100));
  return `<div class="cr-ers"><div class="small" style="margin:10px 0 4px"><b>🔋 ERS units</b> <span class="mut">· caps 8.0 MJ · 2.5x · 100</span></div><table class="small"><tr><th></th><th>Team</th><th>Capacity</th><th>Multiplier</th><th>Reliability</th></tr>${rows.map(({ t, u }, i) => `<tr class="${t.id === G.player ? 'me' : ''}"><td>${i + 1}</td><td>${tbar(t.id)}${esc(t.name)}</td><td>${u.cap.toFixed(2)} MJ</td><td>${u.mul.toFixed(2)}x</td><td>${u.rel.toFixed(1)}</td></tr>`).join('')}</table></div>`;
}
// the player's design office gets an ERS card when open ERS development is allowed
function crErsCard() {
  if (!G || G.spectator || crOf(G).ers !== 'open' || !G.teams[G.player]) return '';
  const me = G.teams[G.player], u = crErsU(G, me.id), P = G.crErsProj, capLeft = capFor(G) - me.spent;
  const btns = k => Object.entries(RD_SIZES).map(([sk, s]) => `<button class="sm" data-a="crers" data-k="${k}" data-size="${sk}" ${P || capLeft < s.cost || me.money < s.cost || G.round >= G.cal.length || u[k] >= CR_ERS_LIM[k] ? 'disabled' : ''}>${s.name} ${fmtM(s.cost)} · ${s.races}r</button>`).join('');
  return `<div class="card" style="grid-column:1/-1"><div class="row"><h3 class="sp" style="margin:0">🔋 ERS development</h3><span class="chip">One ERS project at a time</span></div>
    <div class="small mut" style="margin:4px 0 8px">Open ERS: build your own unit within the legal limits. A bigger battery lasts longer in overtake mode, a higher multiplier gives more speed and passing power, reliability lowers the failure risk when deploying.</div>
    ${P ? `<div class="row news"><b class="sp">${RD_SIZES[P.size].name} ${CR_ERS_K[P.k].name}</b><span class="mut">${P.left} race${P.left > 1 ? 's' : ''} to go</span></div>` : ''}
    <div class="grid g3">${Object.entries(CR_ERS_K).map(([k, K]) => `<div class="card" style="background:var(--panel2);padding:10px"><div class="row"><b class="sp">${K.name}</b><span class="small">${u[k].toFixed(K.dp)}${K.unit} / ${CR_ERS_LIM[k].toFixed(k === 'rel' ? 0 : 1)}${K.unit}</span></div><div class="row" style="margin-top:6px">${btns(k)}</div></div>`).join('')}</div></div>`;
}
A.crers = function (el) {
  const s = RD_SIZES[el.dataset.size], me = G.teams[G.player];
  if (G.crErsProj || me.spent + s.cost > (typeof capHard === 'function' ? capHard(G) : capFor(G)) || me.money < s.cost) return toast('Not possible right now');
  me.money -= s.cost; me.spent += s.cost; G.crErsProj = { k: el.dataset.k, size: el.dataset.size, left: s.races };
  toast(`${s.name} ERS ${CR_ERS_K[el.dataset.k].name.toLowerCase()} project started`); autosave(); render();
};
if (typeof hqCar === 'function') { const _cr_hqCar = hqCar; hqCar = function () { const h = _cr_hqCar.apply(this, arguments), c = crErsCard(); return c ? h.replace(/<\/div>\s*$/, c + '</div>') : h; }; }
// every regulation starts ticked (first option) on a new game
const _cr_newgame = A.newgame;
// sensible starting values (closest to a modern championship); anything not listed takes its first option
const CR_START = { entMax: '2', entReq: 'exact', share: 'ban', reserve: '0', sc: 'all', refuel: 'ban', tyre: 'on', drs: 'on', ers: 'spec', pts: 'p10', pole: 'off', fl: 'off', quali: 'knockout',
  car: 'std', rel: 'good', tank: '100', era: 'bal', hand: 'drv', weight: '620', aids: 'modern', tyreP: 'bal', prize: 'bal', test: 'strict', comp: 'x8', wtyre: 'light' };
A.newgame = function () { const r = _cr_newgame.apply(this, arguments); if (SETUP) { SETUP.cr = {}; CR_DEF.forEach(D => { const v = CR_START[D.k]; SETUP.cr[D.k] = v != null && D.opts.some(o => o[0] === v) ? v : D.opts[0][0]; }); render(); } return r; };
