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
      <div class="small" style="margin-top:8px"><b>🏆 World Cup weekends</b></div>${typeof wcPicker === 'function' ? wcPicker(r) : ''}</div>`;
    const k = html.lastIndexOf('</div>');
    return k >= 0 ? html.slice(0, k) + cell + html.slice(k) : html + cell;
  };
})(crCells);
