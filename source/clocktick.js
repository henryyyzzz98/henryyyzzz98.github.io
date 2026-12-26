// ===================== Smooth session clocks =====================
// The timing screens are redrawn a few times a second, so at 16× and faster the clocks jumped 3–4 seconds at a time.
// This updates just the clock texts on every animation frame, so they tick through every second.
(function () {
  const set = (id, v) => { const el = document.getElementById(id); if (el && el._ck !== v) { el.textContent = v; el._ck = v; } };
  const update = () => {
    if (document.hidden || !WK || VIEW !== 'weekend') return;
    const kind = dkStage(), S = kind === 'race' ? RACE : kind === 'quali' ? curQS().live : null; if (!S || S.done) return;
    set('dkclk', kind === 'quali' && s5Timed(S) ? s5HMS(S.clock()) : p3HMS(p3Wall(kind, S, S.t)));   // time left in a timed session, else time gone
  };
  const tick = () => {
    try { update(); } catch (e) { }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
