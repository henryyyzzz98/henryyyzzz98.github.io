// ===================== FIA RULEBOOK, PART 3 =====================
// Post-race scrutineering, pit lane speeding, weighbridge calls, driver changes, rookie practice sessions,
// the overnight curfew and pit lane closures. Only when fiaOn() (fiareg.js).
Object.assign(FIA_APPLIED, {
  'B3.2.3': 'Post-race scrutineering: a car found underweight is disqualified.',
  'C3.6.2': 'Plank (skid block) wear is checked after the race; too much wear means disqualification.',
  'C6.5.2': 'Every car must be able to give a 0.70 litre fuel sample after the race, or it is disqualified.',
  'B1.6.3': 'Pit lane speed limit 80 km/h: €100 per km/h over (up to €1,000) in practice and qualifying, a 5-second penalty in the race.',
  'B3.2.1': 'Cars are called to the weighbridge in qualifying; missing the call means starting from the pit lane.',
  'B1.7.2': 'A replacement driver can only come in before qualifying (before Sprint Qualifying at Sprint weekends).',
  'B1.7.5': 'A replacement driver uses the original driver\'s power unit and tyres.',
  'B1.7.3': 'Each car must run a driver with no more than two Grands Prix in FP1 or FP2 at two Competitions a season; that session\'s running doesn\'t help the race driver.',
  'B9.5.3': 'Overnight curfew: five exceptions a season for Friday night work; breaking it beyond that means both cars start from the pit lane.',
  'B1.6.4': 'The pit entry can be closed (here: sometimes when the Safety Car comes out for a crash near it). Entering when closed brings a stop-and-go penalty, unless for repairs.',
  'A2.1.4': 'Championship ties are broken on the most wins, then second places, and so on (countback).'
});
const FIA_WHAT = { 'WEIGHBRIDGE': 'Weighbridge', 'PIT SPEED': 'Pit lane speeding', 'PIT LANE SPEEDING': 'Pit lane speeding', 'DSQ': 'Technical infringement', 'PIT CLOSED': 'Pit entry closed' };
// decision papers for the new offences
function fiaPaper(e, x, sess) {
  if (e.what === 'WEIGHBRIDGE') return { fact: 'Failed to stop when signalled to proceed to the FIA garage (weighbridge).', inf: 'Breach of Article B3.2.1 of the FIA F1 Regulations.', dec: 'The car must start the Race from the Pit Lane.', why: `Car ${x.no} was signalled to go to the weighbridge during ${sess === 'sq' ? 'Sprint Qualifying' : 'Qualifying'} but did not stop. The Stewards impose the standard penalty for this offence.` };
  if (e.what === 'PIT SPEED') return { fact: `Pit lane speeding: ${80 + e.kmh} km/h in the 80 km/h zone.`, inf: 'Breach of Article B1.6.3a of the FIA F1 Regulations.', dec: `A fine of €${Math.min(1000, e.kmh * 100)}.`, why: `Car ${x.no} exceeded the pit lane speed limit by ${e.kmh} km/h. The fine follows the scale in Article B1.6.3a.i.` };
  if (e.what === 'PIT LANE SPEEDING') return { fact: 'Speeding in the pit lane during the race.', inf: 'Breach of Article B1.6.3a of the FIA F1 Regulations.', dec: `${e.sec} second time penalty.`, why: `Car ${x.no} exceeded the 80 km/h pit lane speed limit. The Stewards impose the standard penalty under Article B1.6.3a.iii.` };
  if (e.what === 'PIT CLOSED') return { fact: 'Entered the pit lane while the pit entry was closed.', inf: 'Breach of Article B1.6.4 of the FIA F1 Regulations.', dec: 'Ten second stop-and-go penalty.', why: `Car ${x.no} entered the pit lane while it was closed, without a need for repairs. A stop-and-go penalty is mandatory under Article B1.6.4b.` };
  if (e.what === 'DSQ') return { fact: e.fact, inf: e.inf, dec: 'Disqualification from the Race classification.', why: e.why2 };
  return null;
}

// ---------- B3.2.3 / C3.6.2 / C6.5.2 post-race scrutineering ----------
const FIA_DSQ = [
  { w: 0.45, fact: n => `The skid block (plank) of Car ${n} was found to be ${(rnd(0.1, 0.6)).toFixed(1)} mm below the minimum thickness at the measured points.`, inf: 'Breach of Article C3.6.2 of the FIA F1 Regulations.', why: n => `The Technical Delegate's report shows the plank of Car ${n} was worn below the permitted thickness. The team accepted the measurements; there are no mitigating circumstances.`, msg: 'excessive plank wear' },
  { w: 0.35, fact: n => `Car ${n} weighed ${(rnd(0.3, 1.5)).toFixed(1)} kg below the Minimum Mass after the Race.`, inf: 'Breach of Articles C4.1 and B3.2.3 of the FIA F1 Regulations.', why: n => `Car ${n} was found underweight at the post-race weighing. No component was lost accidentally, so disqualification follows.`, msg: 'underweight' },
  { w: 0.20, fact: n => `It was not possible to extract a 0.70 litre fuel sample from Car ${n} after the Race.`, inf: 'Breach of Article C6.5.2 of the FIA F1 Regulations.', why: n => `The team could not provide the required fuel sample from Car ${n}.`, msg: 'no fuel sample' }];
function fiaScrutineer(race) {
  if (!race.result || race._fiaScr || race.h2gp || race.wcDone) return; race._fiaScr = true;
  const cls = race.result.filter(r => !r.out);
  const hit = cls.filter(r => Math.random() < 0.003 + (r.c && r.c.dmg > 0 ? 0.01 : 0) + (r.c && r.c.mode === 'push' ? 0.002 : 0));
  if (!hit.length) return;
  hit.slice(0, 2).forEach(r => {
    let k = Math.random(), pick0 = FIA_DSQ.find(x => (k -= x.w) < 0) || FIA_DSQ[0];
    const no = r.c.d.num || r.c.d.code;
    r.out = `Disqualified (${pick0.msg})`; r.dsq = true; r.c.dsq = true;
    race.msg(`⛔ ${r.c.d.name} DISQUALIFIED after post-race scrutineering — ${pick0.msg} (Art. ${pick0.inf.match(/[BC]\d+(\.\d+)+/)[0]})`, true);
    try { const st = stwStore(); if (st) { const w = stwWhere(race); st.ev.push({ k: 'dec', sess: w.sess, day: w.day, tod: w.tod + 3600, at: w.tod + 3600, id: r.c.d.id, other: null, turn: null, why: pick0.msg.toUpperCase(), what: 'DSQ', sec: 0, fact: pick0.fact(no), inf: pick0.inf, why2: pick0.why(no), ppAdd: 0, ppTot: fiaPPTot(r.c.d.id) }); } } catch (e) { console.error(e); }
    try { news(G, `⛔ ${r.c.d.name} disqualified from the ${race.track.short} ${race.sprint ? 'Sprint' : 'Grand Prix'} — ${pick0.msg}.`); } catch (e) { }
  });
  // everyone behind moves up
  const keep = race.result.filter(r => !r.dsq), dq = race.result.filter(r => r.dsq);
  race.result = keep.concat(dq); race.result.forEach((r, i) => r.pos = i + 1);
}
applyRaceResult = (function (prev) { return function (G0, race) { if (fiaOn(G0) && race) try { fiaScrutineer(race); } catch (e) { console.error(e); } return prev.apply(this, arguments); }; })(applyRaceResult);
applySprintResult = (function (prev) { return function (G0, race) { if (fiaOn(G0) && race) try { fiaScrutineer(race); } catch (e) { console.error(e); } return prev.apply(this, arguments); }; })(applySprintResult);

// ---------- B1.6.3 pit lane speeding (race: 5 s) ----------
hxChain('onPit', (race, c) => {
  if (!fiaOn(race.G) || !race.p3inv || Math.random() >= 0.006) return;
  race.p3inv.push({ c, why: 'PIT LANE SPEEDING', what: 'PIT LANE SPEEDING', at: race.t + rnd(40, 120), stage: 0, t0: race.t, fixed: 5 });
});
// practice and qualifying: fines; qualifying: missing the weighbridge call
stwDocs = (function (prev) { return function (sess) {
  try {
    const st = stwStore();
    if (fiaOn() && st && !st.made[sess] && !st['fia_' + sess]) {
      st['fia_' + sess] = 1;
      const ents = WK.entries;
      if ((/^fp|^q|^sq/.test(sess)) && Math.random() < 0.22) {
        const e = pick(ents), kmh = rint(1, 9), base = (docSched(WK)[sess === 'q' ? 'q' : sess === 'sq' ? 'sq' : 'fp'] || []);
        const sc = Array.isArray(base[0]) ? base[+sess.slice(2) - 1] || base[0] : base;
        st.ev.push({ k: 'dec', sess, day: sc[0] || 0, tod: ((sc[1] || 720) + rint(10, 50)) * 60, id: e.d.id, other: null, turn: null, why: 'PIT LANE SPEEDING', what: 'PIT SPEED', sec: 0, kmh, ppAdd: 0, ppTot: fiaPPTot(e.d.id) });
      }
      if ((sess === 'q' || sess === 'sq') && Math.random() < 0.05) {
        const e = pick(ents), sc = docSched(WK)[sess] || [0, 900, 60];
        st.ev.push({ k: 'dec', sess, day: sc[0], tod: (sc[1] + rint(5, 40)) * 60, id: e.d.id, other: null, turn: null, why: 'WEIGHBRIDGE', what: 'WEIGHBRIDGE', sec: 0, ppAdd: 0, ppTot: fiaPPTot(e.d.id) });
        const g = sess === 'q' ? WK.grid : WK.sgrid, en = g && g.find(x => x.d.id === e.d.id);
        if (en && sess === 'q') fiaPitStartAdd(en, 'missed the weighbridge call (Art. B3.2.1)');
        else if (en && WK.sgrid) { WK.sgrid = WK.sgrid.filter(x => x !== en).concat([en]); }
        news(G, `⚖️ ${e.d.name} missed the weighbridge call in ${sess === 'q' ? 'qualifying' : 'Sprint Qualifying'} — starts the ${sess === 'q' ? 'Race' : 'Sprint'} from the ${sess === 'q' ? 'pit lane' : 'back'} (Art. B3.2.1).`);
      }
    }
  } catch (e) { console.error(e); }
  return prev.apply(this, arguments);
}; })(stwDocs);

// ---------- B1.7.5 a stand-in uses the original driver's power unit ----------
puState = (function (prev) { return function (G0, did) {
  const d = G0.drivers && G0.drivers[did], s = d && d.fiaStandIn;
  if (s && s.y === G0.year && s.r === G0.round && fiaOn(G0)) return prev.call(this, G0, s.for);
  return prev.apply(this, arguments);
}; })(puState);

// ---------- B1.7.3 rookies in FP1 at two Competitions per car ----------
function fiaRook(G0) { if (!G0.fiaRook || G0.fiaRook.y !== G0.year) G0.fiaRook = { y: G0.year, n: {} }; return G0.fiaRook; }
const fiaRookLeft = (G0, id) => Math.max(0, 2 - (fiaRook(G0).n[id] || 0));
// The rookie for a car, kept for the season: a free driver with no more than two starts (the team's reserve first), or a
// made-up junior who only drives in practice and never joins the driver market
function fiaRookieOf(G0, e) {
  const R = fiaRook(G0), W = R.who || (R.who = {}), key = e.d.id, kept = W[key] && (W[key].id ? W[key] : G0.drivers[W[key]]);
  if (kept && !kept.team && !kept.retired) return kept;
  const res = Object.entries(G0.crRes || {}).filter(([k]) => k !== '_y'), used = new Set(Object.values(W).filter(x => typeof x === 'string').concat(res.filter(([k]) => k !== e.t.id).map(x => x[1])));
  const free = crPool(G0, used).filter(d => hxTotal('d', d.id, G0).st <= 2), mine = G0.crRes && G0.crRes[e.t.id], d = free.find(x => x.id === mine) || free[0];
  if (d) { crNum(G0, d); W[key] = d.id; return d; }
  const all = Object.values(G0.drivers).concat(Object.values(W).filter(x => x && x.id)), has = (k, v) => all.some(x => x[k] === v), nat = pick(Object.keys(NAME_POOL));
  let name, n = 0; do { name = pick(NAME_POOL[nat][0]) + ' ' + pick(NAME_POOL[nat][1]); } while (has('name', name) && n++ < 30);
  const last = name.split(' ').pop().normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().padEnd(3, 'X'); let code = last.slice(0, 3); for (let i = 3; has('code', code) && i < 29; i++) code = last.slice(0, 2) + (last[i] || String.fromCharCode(62 + i));
  let num = rint(30, 98); while (has('num', num)) num = 30 + (num - 29) % 69;
  const p = rnd(74, 80);
  return W[key] = { id: 'fp1-' + key, name, code, num, nat, age: rint(18, 22), pace: +p.toFixed(1), craft: +(p - rnd(0, 3)).toFixed(1), cons: +(p - rnd(0, 3)).toFixed(1), wet: +(p + rnd(-3, 2)).toFixed(1), tyre: +(p - rnd(0, 2)).toFixed(1), team: null, rookie: true };
}
// practice (fplive.js): who gives up the car in FP1. The computer's teams spread the two sessions a car needs over the season
function fiaRookSubs(G0, wk, session) {
  if (session !== 1 || !fiaOn(G0)) return [];
  const left = G0.cal.length - G0.round, P = wk.fiaRookies || (wk.fiaRookies = {});
  if (!wk.fiaRookDone) wk.entries.forEach(e => {
    if (e.t.id === G0.player) return; // you decide on the practice screen
    const need = fiaRookLeft(G0, e.d.id); if (need && (need >= left || Math.random() < need / Math.max(1, left) * 1.3)) P[e.d.id] = true;
  });
  wk.fiaRookDone = true;
  return wk.entries.filter(e => P[e.d.id]).map(e => ({ e, d: fiaRookieOf(G0, e), kind: 'rook' }));
}
function fiaRookRan(G0, wk, rows, session) {
  const ran = rows.filter(r => r.sub && r.sub.kind === 'rook'); if (!ran.length) return;
  const R = fiaRook(G0); ran.forEach(({ sub }) => { R.n[sub.out] = (R.n[sub.out] || 0) + 1; });
  news(G0, `🎓 Rookies in FP1 at ${wk.track.short}: ${ran.map(({ e, sub }) => `${e.d.name} (${e.t.name}, ${sub.code}'s car)`).join(', ')} (Art. B1.7.3).`);
}
A.fiarook = function (el) { const id = el.dataset.v; WK.fiaRookies = WK.fiaRookies || {}; WK.fiaRookies[id] = !WK.fiaRookies[id]; render(); };
// the player's choices, on both practice screens
function fiaPracticeCard(dk) {
  if (!fiaOn() || !G.player || !WK || WK.stage !== 'fp') return '';
  const mine = myEntries(); if (!mine.length) return '';
  let h = '';
  if (WK.session === 1 && !WK.fiaRookDone) h += `<div class="${dk ? 'dk-fpd' : 'row'}" style="flex-wrap:wrap;gap:6px"><b>🎓 Rookie FP1 (Art. B1.7.3):</b>${mine.map(e => `<button class="${WK.fiaRookies && WK.fiaRookies[e.d.id] ? 'on' : ''}" data-a="fiarook" data-v="${e.d.id}">${esc(e.d.code)}'s car — ${2 - fiaRookLeft(G, e.d.id)}/2 done${WK.fiaRookies && WK.fiaRookies[e.d.id] ? `: ${esc(fiaRookieOf(G, e).name)} ✓` : ''}</button>`).join('')}<span class="${dk ? 'dk-mut' : 'small mut'}">A rookie drives instead: no setup gains for that car in FP1.</span></div>`;
  const night = WK.sprint ? WK.session === 2 : WK.session === 3;
  if (night && !WK.fiaNight) { const L = fiaCurfewLeft(G, G.player); h += `<div class="${dk ? 'dk-fpd' : 'row'}" style="flex-wrap:wrap;gap:6px"><b>🌙 Friday night (Art. B9.5.3):</b><button data-a="fianight">${L > 0 ? `Overnight work — ${L} of 5 exceptions left` : 'Break the curfew — both cars start from the pit lane'}</button><span class="${dk ? 'dk-mut' : 'small mut'}">Both cars +6% setup, +4% tyre knowledge.</span></div>`; }
  else if (WK.fiaNight) h += `<div class="${dk ? 'dk-mut' : 'small mut'}">🌙 The team worked through the night${WK.fiaCurfewBreach ? ' — curfew breached, both cars will start from the pit lane' : ''}.</div>`;
  return h ? (dk ? `<div class="dk-fpplan">${h}</div>` : `<div class="card" style="margin-top:12px">${h}</div>`) : '';
}
deskPractice = (function (prev) { return function () { const h = prev.apply(this, arguments), c = fiaPracticeCard(true); return c ? h.replace('<div class="dk-fpbox">', c + '<div class="dk-fpbox">') : h; }; })(deskPractice);
endSeason = (function (prev) { return function (G0) {
  try { if (fiaOn(G0)) { const R = fiaRook(G0); const short = Object.values(G0.drivers).filter(d => d.team && (R.n[d.id] || 0) < 2); if (short.length) news(G0, `🎓 Rookie FP1 sessions not completed for ${short.map(d => d.code).join(', ')} — teams fined (Art. B1.7.3).`); short.forEach(d => { const t = G0.teams[d.team]; if (t) t.money -= 0.05; }); } } catch (e) { }
  return prev.apply(this, arguments);
}; })(endSeason);

// ---------- B9.5.3 curfew ----------
function fiaCurfew(G0) { if (!G0.fiaCurf || G0.fiaCurf.y !== G0.year) G0.fiaCurf = { y: G0.year, n: {} }; return G0.fiaCurf; }
const fiaCurfewLeft = (G0, tid) => Math.max(0, 5 - (fiaCurfew(G0).n[tid] || 0));
// the computer's teams work through some Friday nights too
function fiaNightAI(G0, wk, session) {
  if (!fiaOn(G0) || session !== (wk.sprint ? 1 : 2)) return; const C = fiaCurfew(G0);
  Object.values(G0.teams).forEach(t => {
    if (t.id === G0.player || fiaCurfewLeft(G0, t.id) <= 0 || Math.random() > 0.2) return;
    C.n[t.id] = (C.n[t.id] || 0) + 1;
    wk.entries.filter(e => e.t.id === t.id).forEach(e => { e.setup = clamp(e.setup + 0.06, 0, 1); e.tyreKnow = clamp(e.tyreKnow + 0.04, 0, 1); });
  });
}
A.fianight = function () {
  if (WK.fiaNight) return; WK.fiaNight = true;
  const tid = G.player, C = fiaCurfew(G), left = fiaCurfewLeft(G, tid);
  myEntries().forEach(e => { e.setup = clamp(e.setup + 0.06, 0, 1); e.tyreKnow = clamp(e.tyreKnow + 0.04, 0, 1); });
  if (left > 0) { C.n[tid] = (C.n[tid] || 0) + 1; news(G, `🌙 ${G.teams[tid].name} work through Friday night — curfew exception ${C.n[tid]} of 5 (Art. B9.5.3).`); }
  else { WK.fiaCurfewBreach = true; news(G, `🌙 ${G.teams[tid].name} broke the curfew with no exceptions left — both cars start from the pit lane (Art. B9.5.3).`); }
  render();
};
// a curfew breach turns into pit lane starts at the grid
fiaGridInit = (function (prev) { return function (WK0) {
  const fresh = !WK0.gridQ; prev.apply(this, arguments);
  if (fresh && WK0.gridQ && WK0.fiaCurfewBreach && WK0.stage !== 'sgrid') WK0.grid.filter(e => e.t.id === G.player).forEach(e => fiaPitStartAdd(e, 'curfew breach (Art. B9.5.3)'));
}; })(fiaGridInit);

// ---------- B1.6.4 pit entry closed ----------
Race.prototype.startSC = (function (prev) { return function () {
  const was = this.sc; prev.apply(this, arguments);
  if (!was && this.sc && fiaOn(this.G) && Math.random() < 0.12) { this.fiaPitClosed = this.t + this.track.base * rnd(0.8, 1.4); this.msg('🚧 PIT ENTRY CLOSED (Art. B1.6.4)', true); }
}; })(Race.prototype.startSC);
Race.prototype.doPit = (function (prev) { return function (c, comp) {
  if (this.fiaPitClosed && this.t < this.fiaPitClosed && !(c.dmg > 0)) {
    if (!c.player || c.auto) return; // the teams know: they wait for the pit entry to open
    prev.apply(this, arguments);
    c.fiaServe = { kind: 'SG', why: 'PIT ENTRY CLOSED', given: c.laps };
    const v = { c, why: 'PIT ENTRY CLOSED', what: 'PIT CLOSED', t0: this.t, fiaKind: 'SG' };
    stwDec(this, v, 0);
    p3RC(this, 'STW', `FIA STEWARDS: TEN SECOND STOP-AND-GO PENALTY FOR ${p3Car(c)} — ENTERED THE PIT LANE WHILE CLOSED`, { c, why: 'Pit entry closed', tag: 'S&G', cls: 'pen' });
    this.msg(`⚖️ ${c.d.code}: stop-and-go penalty — the pit entry was closed`, true);
    return;
  }
  return prev.apply(this, arguments);
}; })(Race.prototype.doPit);
hxChain('onStep', race => { if (race.fiaPitClosed && race.t >= race.fiaPitClosed) { race.fiaPitClosed = 0; race.msg('🟢 PIT ENTRY OPEN', true); } });

// ---------- the regulation settings: options the FIA rulebook covers are locked while it is followed ----------
// [article, value forced while the rulebook applies (null = the season's real rule)]
const FIA_LOCK = {
  entMax: ['B8.1.1', '2'], entReq: ['B8.1.1', 'exact'], share: ['B1.7', 'ban'], reserve: ['B1.7.3', null],
  sc: ['B5.12 / B5.13', 'all'], refuel: ['B1.5.9', 'ban'], tlim: ['B2.5.2 / B2.5.3', 'on'], tyre: ['B6.3.6', 'on'],
  drs: ['B7.1', 'off'], ers: ['B7.2 / C5', null], pts: ['A2.2.1', 'p10'], best: ['A2.1.4', 'all'], pole: ['A2.2.1', 'off'], fl: ['A2.2.1', 'off'],
  tank: ['B1.5.9', null], weight: ['C4.1', null], aids: ['C9.8.1', 'modern'], test: ['B11.2.7', 'gen'], comp: ['B8.2', null], wtyre: ['B6.2', null]
};
// options the rulebook sets but the player may still change: the player's own choice wins, otherwise the rulebook's value
const FIA_OPEN = { entMax: 1, entReq: 1 };
const fiaPicked = r => !!r && (r.fia === 'on' || r.fia === 'all');
// what the rest of the game reads: the rulebook's values (2026 on, or every season), or the real rules of older seasons
function fiaCrOf(G0) {
  const r = (G0 && G0.cr) || {};
  if (!fiaPicked(r)) return r;
  const live = fiaOn(G0), key = (live ? 1 : 0) + ':' + G0.year;
  if (G0._fiaCr && G0._fiaCr.src === r && G0._fiaCr.key === key) return G0._fiaCr.v;
  const lk = k => Object.hasOwn(FIA_LOCK, k) && !(FIA_OPEN[k] && r[k] != null);
  const lv = k => live ? FIA_LOCK[k][1] : null;
  const v = new Proxy(r, {
    get: (t, k) => typeof k === 'string' && lk(k) ? (lv(k) != null ? lv(k) : undefined) : t[k],
    has: (t, k) => typeof k === 'string' && lk(k) ? lv(k) != null : k in t,
    set: (t, k, x) => { if (!(typeof k === 'string' && lk(k))) t[k] = x; return true; },
    deleteProperty: (t, k) => { delete t[k]; return true; },
    ownKeys: t => { const s = new Set(Reflect.ownKeys(t).filter(k => !lk(k))); Object.keys(FIA_LOCK).forEach(k => { if (lk(k) && lv(k) != null) s.add(k); }); return [...s]; },
    getOwnPropertyDescriptor: (t, k) => { if (typeof k === 'string' && lk(k)) return lv(k) != null ? { value: lv(k), writable: true, enumerable: true, configurable: true } : undefined; return Reflect.getOwnPropertyDescriptor(t, k); }
  });
  Object.defineProperty(G0, '_fiaCr', { value: { src: r, key, v }, writable: true, configurable: true, enumerable: false });
  return v;
}
// picking the rulebook unticks the options it covers straight away
crChanged = (function (prev) { return function (ctx) {
  const r = crTarget(ctx);
  if (fiaPicked(r)) Object.keys(FIA_LOCK).forEach(k => { if (FIA_OPEN[k]) return; delete r[k]; if (k === 'pts') delete r.ptsC; });
  if (G && G._fiaCr) G._fiaCr = null;
  return prev.apply(this, arguments);
}; })(crChanged);
crCells = (function (prev) { return function (r, ctx, defs) {
  const html = prev.apply(this, arguments);
  if (!fiaPicked(r)) return html;
  // swap each covered option's cell for a locked one, in place
  return html.split('<div class="cr-cell').map((part, i) => {
    if (!i) return part;
    const m = part.match(/data-crt="([^"]+)"/), k = m && m[1];
    if (k && FIA_OPEN[k] && FIA_LOCK[k]) { const fv = FIA_LOCK[k][1], D = CR_DEF.find(x => x.k === k), o = D && D.opts.find(x => x[0] === fv); const note = `<div class="small cr-note">📘 FIA rulebook (Art. ${FIA_LOCK[k][0]})${r.fia === 'on' ? ' from 2026' : ''}: ${o ? esc(o[1]) : esc(fv)}${r[k] != null ? ' — your choice replaces it' : ' unless you tick this'}.</div>`; const t = part.indexOf('</label>'); return '<div class="cr-cell' + (t >= 0 ? part.slice(0, t + 8) + note + part.slice(t + 8) : part); }
    if (!k || !FIA_LOCK[k]) return '<div class="cr-cell' + part;
    const D = CR_DEF.find(x => x.k === k), tail = part.lastIndexOf('</div></div>'), rest = tail >= 0 ? part.slice(tail + 12) : '';
    return `<div class="cr-cell cr-lock"><label class="cr-h"><input type="checkbox" disabled aria-disabled="true"><b>${esc(D.name)}</b></label><div class="small cr-note">🔒 Set by the FIA rulebook (Art. ${FIA_LOCK[k][0]})${r.fia === 'on' ? ' from 2026; earlier seasons follow their real rules' : ''}.</div></div>` + rest;
  }).join('');
}; })(crCells);
