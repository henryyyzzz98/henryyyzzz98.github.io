// ===================== "Eliminated" status and the 107% rule =====================
const isElimCar = c => !!(c && (c.elimd || /elim/i.test(c.out || '')));

// =====================================================================
// 107% RULE: cars whose best time in the first qualifying session is more than 107% of the fastest don't start.
// =====================================================================
const r107On = () => !!(G && simC('q107'));
function apply107(sq) {
  const QS = sq ? WK.SQ : WK.Q; if (!QS || !QS.rounds || !QS.rounds.length) return;
  const res = QS.rounds[0].res || [], times = res.filter(r => r.t != null && r.e), best = Math.min(...times.map(r => r.t));
  if (!isFinite(best)) return;
  const lim = best * 1.07, out = times.filter(r => r.t > lim).map(r => ({ e: r.e, t: r.t, pct: r.t / best * 100 }));
  const key = sq ? 'sgrid' : 'grid', grid = WK[key] || [];
  const keep = grid.filter(e => !out.some(x => x.e.d.id === e.d.id));
  if (keep.length < 2) return; // never wipe out the field
  WK[key] = keep;
  const tag = Object.assign(out, { sprint: !!sq, ref: G.rules && G.rules.quali === 'single' ? 'qualifying' : sq ? 'SQ1' : 'Q1' });
  WK.dnq107 = tag;
  if (out.length) toast(`🚫 107% rule: ${out.map(x => x.e.d.code).join(', ')} did not qualify`);
}
const _r107_togrid = A.togrid;
A.togrid = function (q) {
  if (r107On() && WK && (WK.stage === 'quali' || WK.stage === 'squali')) { const sq = WK.stage === 'squali'; if (!(sq ? WK.done107s : WK.done107)) { if (sq) WK.done107s = true; else WK.done107 = true; apply107(sq); } }
  return _r107_togrid.apply(this, arguments);
};
// the grid page names the cars that did not qualify
const _fy_deskGrid = deskGrid;
deskGrid = function (sprint) {
  let html = _fy_deskGrid.apply(this, arguments);
  if (WK.dnq107 && WK.dnq107.length && WK.dnq107.sprint === !!sprint) html = html.replace(/(<div class="dk-mut dkg-note">)/, `<div class="dk-mut dkg-note bad">🚫 107% rule: ${WK.dnq107.map(x => `${esc(x.e.d.name)} (${x.pct.toFixed(1)}%)`).join(', ')} did not qualify — over 107% of the fastest ${WK.dnq107.ref} time.</div>$1`);
  return html;
};
