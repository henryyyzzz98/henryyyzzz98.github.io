// ===================== Background music: plays while a practice, qualifying session or race is running =====================
// Two tracks sit next to index.html: audio/qualifying.m4a ("Qualifying" by Popikaz) for practice and qualifying, and
// audio/race.m4a ("Race" by ultracomfy) for sprints and races. The right one fades in when a session goes live, fades
// out on pause, at the flag or when you leave the session, and loops. A 🎵 button toggles the music (remembered).
const MUS_TRK = { q: { srcs: ['audio/qualifying.m4a', 'audio/qualifying.mp4'], credit: '"Qualifying" by Popikaz' }, r: { srcs: ['audio/race.m4a', 'audio/race.mp4'], credit: '"Race" by ultracomfy' } };
const MUS = { el: null, els: {}, curs: { q: 0, r: 0 }, on: true, vol: 0.4, cur: 0, failed: false, fail: {}, unlocked: false, btn: null };
try { const v = localStorage.getItem('cdMusic'); if (v === 'off') MUS.on = false; } catch (e) { }
function musEl(k) {
  k = k || 'r'; if (MUS.els[k] || MUS.fail[k]) return MUS.els[k] || null;
  const a = new Audio(), srcs = MUS_TRK[k].srcs; let si = 0;   // the .mp4 copy is the same AAC audio (some hosts don't serve .m4a)
  a.src = srcs[0]; a.loop = true; a.preload = 'auto'; a.volume = 0;
  a.addEventListener('error', () => { if (++si < srcs.length) { a.src = srcs[si]; a.load(); if (MUS.curs[k] > 0) { const p = a.play(); if (p && p.catch) p.catch(() => { }); } } else { MUS.fail[k] = true; musBtn(); } });
  MUS.els[k] = a; if (k === 'r') MUS.el = a; return a;
}
// which track belongs to the session on screen: 'q' (practice, qualifying) or 'r' (sprint, race)
function musKind() {
  if (!WK) return null;
  if (['fp', 'quali', 'squali'].includes(WK.stage)) return 'q';
  if (RACE && RACE.wk === WK) return 'r';
  return null;
}
// is a session running right now (and not paused)?
function musLive() {
  if (!WK || VIEW !== 'weekend' || document.hidden) return false;
  try {
    if (['fp', 'quali', 'squali'].includes(WK.stage)) { const Q = curQS(); return !!(Q && Q.live && !Q.live.done && !PAUSED); }
    if (RACE && RACE.wk === WK && RACE.started && !RACE.done && !PAUSED) return true;
  } catch (e) { }
  return false;
}
function musShown() {
  if (!WK || VIEW !== 'weekend') return false;
  try { if (['fp', 'quali', 'squali'].includes(WK.stage) && curQS() && curQS().live) return true; if (RACE && RACE.wk === WK && !RACE.done && ['race', 'sprint'].includes(WK.stage)) return true; } catch (e) { }
  return !!(RACE && RACE.wk === WK && RACE.started && !RACE.done);
}
function musBtn() {
  let b = MUS.btn;
  if (!b) { b = document.createElement('button'); b.className = 'mus-btn'; b.type = 'button'; b.onclick = e => { e.stopPropagation(); MUS.on = !MUS.on; try { localStorage.setItem('cdMusic', MUS.on ? 'on' : 'off'); } catch (x) { } musBtn(); musTick(); }; document.body.appendChild(b); MUS.btn = b; }
  const k = musKind() || 'r', show = musShown() && !MUS.fail[k];
  if (MUS.seen === (MUS.seen = [show, MUS.on, k].join())) return;   // this runs ten times a second
  b.style.display = show ? '' : 'none';
  b.textContent = MUS.on ? '🎵 Music on' : '🔇 Music off';
  b.title = MUS.on ? `Background music: ${MUS_TRK[k].credit}. Click to mute.` : 'Click to turn the background music on';
  b.classList.toggle('off', !MUS.on);
}
function musTick() {
  const live = MUS.on && musLive(), kind = live ? musKind() : null, step = 0.04;   // ~2.5 s fade in, quicker fade out
  ['q', 'r'].forEach(k => {
    const want = kind === k ? MUS.vol : 0, a = want > 0 || MUS.curs[k] > 0 ? musEl(k) : MUS.els[k];
    if (!a) return;
    MUS.curs[k] = want > MUS.curs[k] ? Math.min(want, MUS.curs[k] + step) : Math.max(want, MUS.curs[k] - step * 2);
    try { a.volume = Math.max(0, Math.min(1, MUS.curs[k])); } catch (e) { }
    if (MUS.curs[k] > 0 && a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => { }); }
    if (MUS.curs[k] <= 0 && !a.paused) a.pause();
  });
  MUS.cur = Math.max(MUS.curs.q, MUS.curs.r);
  musBtn();
}
setInterval(musTick, 100);
// some browsers (iPhone Safari) only allow sound after a tap: unlock on the first one
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
  if (MUS.unlocked) return; MUS.unlocked = true;
  ['q', 'r'].forEach(k => {
    const a = musEl(k); if (!a || MUS.curs[k] > 0) return;
    a.muted = true; const p = a.play(); const done = () => { if (MUS.curs[k] <= 0) a.pause(); a.muted = false; };
    if (p && p.then) p.then(done, () => { a.muted = false; MUS.unlocked = false; }); else done();
  });
}, { capture: true }));
