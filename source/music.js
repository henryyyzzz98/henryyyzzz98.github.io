// ===================== Background music: plays while a qualifying session or a race is running =====================
// The track (audio/race.m4a, "Race" by ultracomfy) sits next to index.html. It fades in when a session goes live,
// fades out on pause, at the flag or when you leave the session, and loops. A 🎵 button toggles it (remembered).
const MUS = { el: null, on: true, vol: 0.4, cur: 0, failed: false, unlocked: false, btn: null };
try { const v = localStorage.getItem('cdMusic'); if (v === 'off') MUS.on = false; } catch (e) { }
function musEl() {
  if (MUS.el || MUS.failed) return MUS.el;
  const a = new Audio(), srcs = ['audio/race.m4a', 'audio/race.mp4']; let si = 0;   // the .mp4 copy is the same AAC audio (some hosts don't serve .m4a)
  a.src = srcs[0]; a.loop = true; a.preload = 'auto'; a.volume = 0;
  a.addEventListener('error', () => { if (++si < srcs.length) { a.src = srcs[si]; a.load(); if (MUS.cur > 0) { const p = a.play(); if (p && p.catch) p.catch(() => { }); } } else { MUS.failed = true; musBtn(); } });
  MUS.el = a; return a;
}
// is a session running right now (and not paused)?
function musLive() {
  if (!WK || VIEW !== 'weekend' || document.hidden) return false;
  try {
    if ((WK.stage === 'quali' || WK.stage === 'squali') && typeof curQS === 'function') { const Q = curQS(); return !!(Q && Q.live && !Q.live.done && !PAUSED); }
    if (RACE && RACE.wk === WK && RACE.started && !RACE.done && !PAUSED) return true;
  } catch (e) { }
  return false;
}
function musShown() {
  if (!WK || VIEW !== 'weekend') return false;
  try { if ((WK.stage === 'quali' || WK.stage === 'squali') && curQS() && curQS().live) return true; if (RACE && RACE.wk === WK && !RACE.done && ['race', 'sprint'].includes(WK.stage)) return true; } catch (e) { }
  return !!(RACE && RACE.wk === WK && RACE.started && !RACE.done);
}
function musBtn() {
  let b = MUS.btn;
  if (!b) { b = document.createElement('button'); b.className = 'mus-btn'; b.type = 'button'; b.onclick = e => { e.stopPropagation(); MUS.on = !MUS.on; try { localStorage.setItem('cdMusic', MUS.on ? 'on' : 'off'); } catch (x) { } musBtn(); musTick(); }; document.body.appendChild(b); MUS.btn = b; }
  const show = musShown() && !MUS.failed;
  b.style.display = show ? '' : 'none';
  b.textContent = MUS.on ? '🎵 Music on' : '🔇 Music off';
  b.title = MUS.on ? 'Background music: "Race" by ultracomfy. Click to mute.' : 'Click to turn the background music on';
  b.classList.toggle('off', !MUS.on);
}
function musTick() {
  const want = MUS.on && musLive() ? MUS.vol : 0, a = want > 0 || MUS.cur > 0 ? musEl() : MUS.el;
  if (!a) { musBtn(); return; }
  const step = 0.04;                                         // ~2.5 s fade in, quicker fade out
  MUS.cur = want > MUS.cur ? Math.min(want, MUS.cur + step) : Math.max(want, MUS.cur - step * 2);
  try { a.volume = Math.max(0, Math.min(1, MUS.cur)); } catch (e) { }
  if (MUS.cur > 0 && a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => { }); }
  if (MUS.cur <= 0 && !a.paused) a.pause();
  musBtn();
}
setInterval(musTick, 100);
// some browsers (iPhone Safari) only allow sound after a tap: unlock on the first one
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
  if (MUS.unlocked || MUS.failed) return; MUS.unlocked = true;
  const a = musEl(); if (!a) return; if (MUS.cur > 0) return;
  a.muted = true; const p = a.play(); const done = () => { if (MUS.cur <= 0) a.pause(); a.muted = false; };
  if (p && p.then) p.then(done, () => { a.muted = false; MUS.unlocked = false; }); else done();
}, { capture: true }));
