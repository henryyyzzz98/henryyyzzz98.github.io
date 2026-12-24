// ===================== Smooth session clocks =====================
// The timing screens are redrawn a few times a second, so at 16× and faster the clocks jumped 3–4 seconds at a time.
// This updates just the clock texts on every animation frame, so they tick through every second.
(function () {
  const set = (id, v) => { const el = document.getElementById(id); if (el && el._ck !== v) { el.textContent = v; el._ck = v; } };
  const update = () => {
    if (document.hidden || !WK || VIEW !== 'weekend') return;
    const kind = dkStage(), S = kind === 'race' ? RACE : kind === 'quali' ? curQS().live : null; if (!S || S.done) return;
    const w = p3HMS(p3Wall(kind, S, S.t));
    set('dkclk', w); set('p3clk', w);
    if (kind !== 'quali' || S.h2h || S.lapMode || S.cu || typeof S.clock !== 'function') return;
    const el = document.getElementById('dksess'), pre = `${S.label} · TIME `;
    if (!el || !el.textContent.startsWith(pre) || !/^\d+:\d\d$/.test(el.textContent.slice(pre.length))) return;   // only the plain countdown text (formats that write their own line are left alone)
    const v = pre + fmtClock(S.clock()); if (el.textContent !== v) el.textContent = v;
  };
  const tick = () => {
    try { update(); } catch (e) { }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
