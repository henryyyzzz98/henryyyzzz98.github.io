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
crCells = (function (prev) {
  return function (r, ctx, defs) {
    const had = (defs || []).some(D => PLAN_KEYS[D.k]);
    const html = prev.call(this, r, ctx, (defs || []).filter(D => !PLAN_KEYS[D.k]));
    if (!had || ctx !== 'g' || !G || !G.timeline) return html;
    const cell = `<div class="cr-cell on"><label class="cr-h"><b>🗓️ Weekend formats</b></label>
      <div class="small cr-note">Set in the Season Planner before each season. Rounds still to run can be changed here.</div>
      <div class="small" style="margin-top:6px"><b>⚡ Sprint weekends</b></div>${sprPicker(r, 'g')}
      <div class="small" style="margin-top:8px"><b>⚔️ Head To Head Grand Prix</b></div>${typeof h2gpPicker === 'function' ? h2gpPicker(r) : ''}
      <div class="small" style="margin-top:8px"><b>🏆 World Cup weekends</b></div>${typeof wcPicker === 'function' ? wcPicker(r) : ''}
      <div class="small" style="margin-top:8px"><b>🎓 Constructor's Challenge</b></div>${fmtPicker(r, 'ccR', 'ccr', "Constructor's Challenge weekend")}
      <div class="small" style="margin-top:8px"><b>🧭 Amazing Race</b></div>${fmtPicker(r, 'arR', 'arr', 'Amazing Race weekend')}
      <div class="small" style="margin-top:8px"><b>🍳 MasterChef</b></div>${fmtPicker(r, 'mcR', 'mcr', 'MasterChef weekend')}</div>`;
    const k = html.lastIndexOf('</div>');
    return k >= 0 ? html.slice(0, k) + cell + html.slice(k) : html + cell;
  };
})(crCells);

// ---------- HQ pickers for the Constructor's Challenge and the Amazing Race; every format is exclusive per round ----------
const FMT_KEYS = ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'mcR'];
function fmtPicker(r, key, cls, label) {
  const cal = sprCal('g'), on = new Set(Array.isArray(r[key]) && G.sprPlanY === G.year ? r[key] : []), done = G ? G.round : 0;
  return `<div class="spr-pick">${cal.map((x, i) => `<button type="button" class="spr-r ${cls} ${on.has(i + 1) ? 'on' : ''}" data-a="crfmt" data-k="${key}" data-v="${i + 1}" ${i < done ? 'disabled title="Already run"' : ''}><small>R${i + 1}</small>${esc(x.name)}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:4px">${on.size} ${label}${on.size === 1 ? '' : 's'} chosen</div>`;
}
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
