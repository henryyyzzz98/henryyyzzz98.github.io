// lap-time formatting m:ss.sss (moved here from the removed exemption-weekend code)
function fmtLap(t) { if (t == null || !isFinite(t)) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); }
// ===================== Race time limit + sprint weekends (Section A regulations) =====================
(function () {
  const at = CR_DEF.findIndex(d => d.k === 'refuel'), add = [
    { k: 'tlim', name: 'Two-hour race limit', opts: [
      ['on', 'Enabled', 'Races are limited to 2 hours of racing (3 hours overall including red flags). Race distance is capped at 305 km, or 260 km at Monaco.'],
      ['off', 'Disabled', 'No time limit: every race runs its original number of laps.']] },
    { k: 'sprint', name: 'Sprint weekends', opts: [
      ['none', 'No Sprints', 'Every round is a standard weekend, even in seasons that had sprints.'],
      ['pick', 'Season Planner', 'Before every season starts, a calendar planner lets you choose which rounds are sprint weekends. Remaining rounds can still be changed from HQ.'],
      ['all', 'Every Round', 'Every round is a sprint weekend.']],
      extra: (r, ctx, v) => v === 'pick' && ctx === 'g' ? sprPicker(r, ctx) : '' }];
  add.forEach((d, j) => { if (!CR_DEF.some(x => x.k === d.k)) CR_DEF.splice(at >= 0 ? at + 1 + j : CR_DEF.length, 0, Object.assign({ sec: 'A' }, d)); });
  Object.assign(CR_START, { tlim: 'on', sprint: 'pick' });
})();
// race distance: the fewest laps that reach 305 km (260 km at Monaco)
const tlimOn = G0 => crOf(G0).tlim === 'on';
const RF_CAP = t => (t.id === 'mon' || /monaco/i.test(t.name || '')) ? 260 : 305;
const _rf_rt = roundTrack;
roundTrack = function (G0, i) {
  const t = _rf_rt.apply(this, arguments);
  if (!t || !tlimOn(G0) || !t.km) return t;
  const cap = Math.ceil(RF_CAP(t) / t.km);
  return cap < t.laps ? Object.assign(Object.create(Object.getPrototypeOf(t)), t, { laps: cap, lapsOrig: t.laps }) : t;
};
// sprint rounds chosen by the player (round numbers); none chosen yet = the season's real sprints
function sprCal(ctx) { // [{ name, real }] for the season being set up or played
  if (ctx === 'g' && G) return G.cal.map((c, i) => { const t = roundTrack(G, i); return { name: t.short || t.name, real: !!(G.calInfo ? G.calInfo[i] && G.calInfo[i].sprint : (G.sprints || []).includes(c)) }; });
  const Y = HIST.years[(SETUP && SETUP.year) || 2026]; if (!Y) return [];
  return Y.cal.map(c => ({ name: (TRACK_BY_ID[c[0]] && TRACK_BY_ID[c[0]].short) || c[1], real: !!c[5] }));
}
const sprPicked = (r, cal) => Array.isArray(r.sprintR) && G && G.sprPlanY === G.year ? r.sprintR : cal.map((x, i) => x.real ? i + 1 : 0).filter(Boolean);
function sprPicker(r, ctx) { const cal = sprCal(ctx); return pgPick(cal, new Set(sprPicked(r, cal)), ctx === 'g' && G ? G.round : 0, 'crspr', { ctx }); }
A.crspr = el => {
  const ctx = el.dataset.ctx, r = crTarget(ctx), cal = sprCal(ctx), set = new Set(sprPicked(r, cal)), n = +el.dataset.v;
  set.has(n) ? set.delete(n) : set.add(n); r.sprintR = [...set].sort((a, b) => a - b); if (ctx === 'g' && G) G.sprPlanY = G.year; crChanged(ctx);
};
const _rf_spr = isSprintRound;
isSprintRound = function (G0, i) {
  const r = crOf(G0), v = r.sprint;
  if (!v) return _rf_spr.apply(this, arguments);
  if (v === 'none') return false;
  if (v === 'all') return true;
  if (v === 'pick') return Array.isArray(r.sprintR) && G0.sprPlanY === G0.year ? r.sprintR.includes(i + 1) : _rf_spr.apply(this, arguments);
  return _rf_spr.apply(this, arguments);
};

// ---------- season planner: between seasons, the player sets this year's sprint weekends ----------
const sprNeedPlan = () => G && G.timeline && (crOf(G).sprint === 'pick' || crOf(G).h2gp === 'pick') && G.sprPlanY !== G.year && G.round === 0 && !(G.results && G.results.length)
  && !(G.player && !seatsOK());
const SPRP = { y: null, set: null };
function sprPlanSet() {
  if (SPRP.y !== G.year || !SPRP.set) {
    SPRP.y = G.year; const v = crOf(G).sprint;
    SPRP.set = new Set(v === 'none' ? [] : G.cal.map((c, i) => v === 'all' || (G.calInfo && G.calInfo[i] && G.calInfo[i].sprint) ? i + 1 : 0).filter(Boolean));
    SPRP.h2 = new Set(crOf(G).h2gp === 'all' ? G.cal.map((c, i) => i + 1) : []);
    SPRP.h2.forEach(n => SPRP.set.delete(n));
    SPRP.wc = new Set(); SPRP.cc = new Set(); SPRP.ar = new Set(); SPRP.cw = new Set();
  }
  return SPRP.set;
}
const sprH2Set = () => { sprPlanSet(); return SPRP.h2; };
const sprWCSet = () => { sprPlanSet(); return SPRP.wc || (SPRP.wc = new Set()); };
const sprCCSet = () => { sprPlanSet(); return SPRP.cc || (SPRP.cc = new Set()); };
const sprARSet = () => { sprPlanSet(); return SPRP.ar || (SPRP.ar = new Set()); };
const sprCWSet = () => { sprPlanSet(); return SPRP.cw || (SPRP.cw = new Set()); };
// which weekend types the planner can switch between, from the regulations
const sprKinds = () => ['std'].concat(crOf(G).sprint === 'pick' ? ['sp'] : []).concat(crOf(G).h2gp === 'pick' ? ['h2'] : []).concat(wcPossible() ? ['wc'] : []).concat(ccPossible() ? ['cc'] : []).concat(arPossible() ? ['ar'] : []).concat(cwPossible() ? ['cw'] : []);
// expected dry race lap for the whole field at round i: the lap model with average fuel, wear and setup
let SPP_LAP = null;
function sppAvgLap(i) {
  const key = G.year + ':' + i + ':' + G.cal.length;
  SPP_LAP = SPP_LAP && SPP_LAP.y === G.year ? SPP_LAP : { y: G.year, m: {} };
  if (SPP_LAP.m[key] != null) return SPP_LAP.m[key];
  let v = null;
  try {
    const t = roundTrack(G, i), ent = weekendEntries(G).filter(e => e.d && e.t);
    if (ent.length && t.base) {
      const ty = (TYRES.M || TYRES.H || Object.values(TYRES)[0]).off || 0;
      v = ent.reduce((s, e) => s + t.base * (1 + (100 - carScore(G, e.t, t)) * 0.0011 + (100 - e.d.pace) * 0.0006), 0) / ent.length + ty + SPP_ADJ
      v *= 0.995 + 0.055 * Math.max(0, Math.min(1, (G.year - 1960) / 35));   // pit stops and tyre wear grow with the eras (calibrated on simulated races)
    }
  } catch (err) { v = null; }
  return (SPP_LAP.m[key] = v);
}
let SPP_ADJ = 1.6;   // fuel, tyre wear and setup over a race, on average
A.sprtog = el => {
  const s = sprPlanSet(), h = sprH2Set(), w = sprWCSet(), c = sprCCSet(), a = sprARSet(), m = sprCWSet(), n = +el.dataset.v, K = sprKinds(), cur = m.has(n) ? 'cw' : a.has(n) ? 'ar' : c.has(n) ? 'cc' : w.has(n) ? 'wc' : h.has(n) ? 'h2' : s.has(n) ? 'sp' : 'std';
  let nx = K[(K.indexOf(cur) + 1) % K.length]; if (!K.includes(cur)) nx = 'std';
  s.delete(n); h.delete(n); w.delete(n); c.delete(n); a.delete(n); m.delete(n); if (nx === 'cw') m.add(n); if (nx === 'ar') a.add(n); if (nx === 'sp') s.add(n); if (nx === 'h2') h.add(n); if (nx === 'wc') w.add(n); if (nx === 'cc') c.add(n); render();
};
A.sprall = el => {
  const v = el.dataset.v, h = sprH2Set();
  const w = sprWCSet(), c = sprCCSet(), a = sprARSet(), m = sprCWSet();
  if (v === 'cwall') { G.cal.forEach((_, i) => m.add(i + 1)); a.clear(); c.clear(); h.clear(); w.clear(); sprPlanSet().clear(); return render(); }
  if (v === 'cwnone') { m.clear(); return render(); }
  if (v === 'arall') { G.cal.forEach((_, i) => a.add(i + 1)); m.clear(); c.clear(); h.clear(); w.clear(); sprPlanSet().clear(); return render(); }
  if (v === 'arnone') { a.clear(); return render(); }
  if (v === 'ccall') { G.cal.forEach((_, i) => c.add(i + 1)); m.clear(); a.clear(); h.clear(); w.clear(); sprPlanSet().clear(); return render(); }
  if (v === 'ccnone') { c.clear(); return render(); }
  if (v === 'wcall') { G.cal.forEach((_, i) => w.add(i + 1)); h.clear(); c.clear(); a.clear(); m.clear(); sprPlanSet().clear(); return render(); }
  if (v === 'wcnone') { w.clear(); return render(); }
  if (v === 'h2all') { G.cal.forEach((_, i) => h.add(i + 1)); sprPlanSet().clear(); w.clear(); c.clear(); a.clear(); m.clear(); return render(); }
  if (v === 'h2none') { h.clear(); return render(); }
  const keep = new Set([...h, ...w, ...c, ...a, ...m]), kh = new Set(h), kw = new Set(w), kc = new Set(c), ka = new Set(a), km = new Set(m); SPRP.set = null; const s = sprPlanSet(); SPRP.h2 = kh; SPRP.wc = kw; SPRP.cc = kc; SPRP.ar = ka; SPRP.cw = km; if (v === 'all') G.cal.forEach((_, i) => { if (!keep.has(i + 1)) s.add(i + 1); }); if (v === 'none') s.clear(); keep.forEach(x => s.delete(x)); render();
};
A.sprdone = () => { G.cr = G.cr || {}; const mcr = [...sprCWSet()].sort((a, b) => a - b), arr = [...sprARSet()].filter(x => !mcr.includes(x)).sort((a, b) => a - b), cc = [...sprCCSet()].filter(x => !arr.includes(x) && !mcr.includes(x)).sort((a, b) => a - b), wc = [...sprWCSet()].filter(x => !cc.includes(x) && !arr.includes(x) && !mcr.includes(x)).sort((a, b) => a - b), h2 = [...sprH2Set()].filter(x => !wc.includes(x) && !cc.includes(x) && !arr.includes(x) && !mcr.includes(x)).sort((a, b) => a - b); G.cr.cwR = mcr; G.cr.arR = arr; G.cr.ccR = cc; G.cr.wcR = wc; G.cr.h2R = h2; G.cr.sprintR = [...sprPlanSet()].filter(x => !h2.includes(x) && !wc.includes(x) && !cc.includes(x) && !arr.includes(x) && !mcr.includes(x)).sort((a, b) => a - b); G.sprPlanY = G.year; SPRP.set = null; VIEW = 'hq'; TAB = 'home'; autosave(); render(); };
const _spp_render = render;
render = function () {
  if (VIEW === 'hq' && sprNeedPlan()) VIEW = 'sprplan';
  if (VIEW === 'sprplan' && !sprNeedPlan()) VIEW = 'hq';
  return _spp_render.apply(this, arguments);
};
const _spp_start = A.startgame;
A.startgame = function () { const r = _spp_start.apply(this, arguments); if (VIEW === 'hq' && sprNeedPlan()) render(); return r; };
// best-N seasons rebuild driver points from Grand Prix results only; sprint points always count on top
const _spt_recompute = recomputePoints;
recomputePoints = function (G0) {
  const r = _spt_recompute.apply(this, arguments), sp = {};
  (G0.results || []).forEach(res => (res.sprint || []).forEach(x => { sp[x.id] = (sp[x.id] || 0) + (x.pts || 0); }));
  if (WK && WK.sprintRows && !(G0.results || []).some(res => res.sprint === WK.sprintRows)) WK.sprintRows.forEach(x => { sp[x.id] = (sp[x.id] || 0) + (x.pts || 0); });
  Object.values(G0.drivers).forEach(d => { if (sp[d.id]) d.pts += sp[d.id]; });
  return r;
};
// ---------- dropped scores: all results count, or only each driver's best N ----------
(function () {
  if (CR_DEF.some(d => d.k === 'best')) return;
  const at = CR_DEF.findIndex(d => d.k === 'pts');
  CR_DEF.splice(at >= 0 ? at + 1 : CR_DEF.length, 0, { sec: 'A', k: 'best', name: 'Scores that count', opts: [
    ['all', 'All Scores', 'Every Grand Prix result counts towards the championship.'],
    ['best', 'Best Scores Only', 'Only each driver\'s best N Grand Prix results count; the rest are dropped. Sprint points always count.']],
    extra: (r, ctx, v) => v === 'best' ? `<label class="small" style="display:flex;gap:6px;align-items:center;margin-top:4px">Best <input type="number" min="1" max="30" data-crc="bestNv" data-ctx="${ctx}" value="${esc(r.bestNv || '8')}" style="width:64px"> results count</label>` : '' });
  CR_START.best = 'all';
})();
const _bn_apply = crApply;
crApply = function (G0) {
  const r = _bn_apply.apply(this, arguments);
  if (!G0) return r;
  const c = crOf(G0);
  if (G0.rules && c.best) G0.rules.bestN = c.best === 'best' ? Math.max(1, Math.round(+c.bestNv || 8)) : 0;
  const now = (G0.rules && G0.rules.bestN) || 0;
  if (G0._bnWas != null && G0._bnWas !== now && G0.results && G0.results.length) recomputePoints(G0);
  G0._bnWas = now;
  return r;
};
// ---------- one driver profile everywhere: the Grid tab and market open the full profile, with the actions underneath ----------
function openDriver(id) {
  const d = G && G.drivers[id]; if (!d) return; closeModal(); hxOpen(hxDriverProfile(id));
  const host = document.querySelector('#dkx-ov .dp-right'); if (host) { host.insertAdjacentHTML('afterbegin', driverDeal(d)); host.firstElementChild.dataset.id = id; }
}
// after an action from the profile: show any reply, otherwise refresh the profile
document.addEventListener('click', ev => {
  const box = ev.target.closest && ev.target.closest('.dp-act'), b = ev.target.closest && ev.target.closest('[data-a]');
  if (!box || !b) return; const id = box.dataset.id;
  setTimeout(() => { if (document.getElementById('modal')) { hxClose(); return; } if (document.getElementById('dkx-ov') && G && G.drivers[id]) openDriver(id); }, 0);
});
// ---------- sprint qualifying format ----------
(function () {
  if (CR_DEF.some(d => d.k === 'sqfmt')) return;
  const at = CR_DEF.findIndex(d => d.k === 'quali');
  CR_DEF.splice(at >= 0 ? at + 1 : CR_DEF.length, 0, { sec: 'A', k: 'sqfmt', name: 'Sprint qualifying format', opts: [
    ['std', 'Standard Sprint Qualifying', 'SQ1, SQ2 and SQ3 knockout sessions of 12, 10 and 8 minutes, whatever the qualifying format.'],
    ['same', 'Same as Qualifying, Shorter', 'Sprint qualifying uses the qualifying format with sessions about a third shorter: knockout 12/10/8 min, a single 40-minute session, or 2016 elimination at 11/10/9 min. Formats with no clock run the same way. Two-day, one-lap and aggregate formats become a single 40-minute session.']] });
  CR_START.sqfmt = 'std';
})();
const sqSingle = () => sqSameOn() && G.rules && G.rules.quali === 'single';
const _sq_info = qualiInfo;
qualiInfo = function (key) {
  const I = _sq_info.apply(this, arguments);
  if (key === 'SQ' && sqSingle()) Object.assign(I, { single: true, dur: 2400, label: 'Sprint Qualifying', cut: 0, runs: 3 });
  return I;
};
const _sq_apply = applyQualiStage;
applyQualiStage = function (QS, res) {
  if (WK.stage === 'squali' && sqSingle()) { QS.rounds.push({ stage: QS.stage, res }); QS.top = res; QS.single = true; QS.stage = 4; WK.sgrid = res.map(r => r.e); return; }
  return _sq_apply.apply(this, arguments);
};
