// ===================== Season Planner for every season =====================
// Sprint weekends and Head To Head Grand Prix are no longer regulation options: every new season opens with the
// Season Planner, where each round can be a standard weekend, a sprint weekend or a Head To Head Grand Prix.
const PLAN_KEYS = { sprint: 'pick', h2gp: 'pick' };
fiaCrOf = (function (prev) {
  const WM = new WeakMap();
  return function () {
    const r = prev.apply(this, arguments);
    if (!r || typeof r !== 'object') return r;
    let p = WM.get(r);
    if (!p) { p = new Proxy(r, { get: (t, k) => typeof k === 'string' && PLAN_KEYS[k] ? PLAN_KEYS[k] : t[k] }); WM.set(r, p); }
    return p;
  };
})(fiaCrOf);
// regulations screens: the two options are gone; in HQ the rounds still to run can be switched here

// ---------- HQ pickers for the Constructor's Challenge and the Amazing Race; every format is exclusive per round ----------
const FMT_KEYS = ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'];
function fmtPicker(r, key) { return pgPick(sprCal('g'), new Set(Array.isArray(r[key]) && G.sprPlanY === G.year ? r[key] : []), G ? G.round : 0, 'crfmt', { k: key }); }
// make sure this season has its own plan (the real sprints written out), then take round n away from every other format
function fmtOwn(r) {
  if (G.sprPlanY !== G.year) { r.sprintR = Array.isArray(r.sprintR) ? r.sprintR : G.cal.map((c, i) => isSprintRound(G, i) ? i + 1 : 0).filter(Boolean); FMT_KEYS.slice(1).forEach(k => { r[k] = []; }); G.sprPlanY = G.year; }
  if (!Array.isArray(r.sprintR)) r.sprintR = G.cal.map((c, i) => isSprintRound(G, i) ? i + 1 : 0).filter(Boolean);
}
function fmtExclusive(r, key, n) { FMT_KEYS.forEach(k => { if (k !== key && Array.isArray(r[k])) r[k] = r[k].filter(x => x !== n); }); }
A.crfmt = el => {
  const r = crTarget('g'), key = el.dataset.k, n = +el.dataset.v; fmtOwn(r);
  const set = new Set(Array.isArray(r[key]) ? r[key] : []);
  set.has(n) ? set.delete(n) : set.add(n); r[key] = [...set].sort((a, b) => a - b);
  if (set.has(n)) fmtExclusive(r, key, n);
  if (G._fiaCr) G._fiaCr = null;
  const y = window.scrollY; crChanged('g'); window.scrollTo(0, y);
};
