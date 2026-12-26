// ===================== Music =====================
// Four files sit in the audio folder next to index.html; the game plays the ones that are there and leaves the rest out:
//   race-weekend.m4a          everywhere in the game except in a session
//   practice-qualifying.m4a   while a practice or qualifying session runs
//   race.m4a                  while a race, a sprint or a session of a special format runs, from lights out
//   5-lights.m4a              the start: each of its beeps comes with one light
// A track starts from the beginning for every new session, fades out on a pause and carries on after it.
// gain: brings the files to one loudness · end: where the silence at the end begins (s), so that a loop has no gap
const MUS_TRK = {
  w: { src: 'audio/race-weekend.m4a', gain: 0.3, end: 160.8, credit: '“Lights Out” by Vincent Welch' }, q: { src: 'audio/practice-qualifying.m4a', gain: 0.266, end: 96.2, credit: '“Practice & Qualifying” by Andrew Barnabas and Paul Arnold' },
  r: { src: 'audio/race.m4a', gain: 0.288, end: 547.5, credit: '“Race Day” by Andrew Barnabas and Paul Arnold' }, l: { src: 'audio/5-lights.m4a', gain: 1.2, credit: '' }
};
const MUS_BEEP = [0.93, 1.90, 2.94, 3.93, 4.93];   // when the beeps come in 5-lights.m4a (s)
// els: the players · curs: their volume now (0 to vol) · fail: files that are not there · key: the session a track last played for
const MUS = { els: {}, curs: { w: 0, q: 0, r: 0 }, key: {}, on: true, vol: 0.4, fail: {}, unlocked: false, btn: null, ses: null, n: 0, ctx: null };
try { if (localStorage.getItem('cdMusic') === 'off') MUS.on = false; } catch (e) { }
function musEl(k) {
  if (MUS.els[k] || MUS.fail[k]) return MUS.els[k] || null;
  const a = new Audio(), T = MUS_TRK[k]; a.preload = 'auto'; a.volume = 0; a.src = T.src;
  a.addEventListener('error', () => { MUS.fail[k] = true; delete MUS.els[k]; musBtn(); });
  if (k !== 'l') a.addEventListener('ended', () => { a.currentTime = 0; if (MUS.curs[k] > 0) musPlay(a); });
  return MUS.els[k] = a;
}
const musPlay = a => { const p = a.play(); if (p && p.catch) p.catch(() => { }); return p; };
// an iPhone ignores the volume of a player, so there it goes through a gain of its own
function musVol(a, v) {
  v = clamp(v, 0, 1); if (a._g) { a._g.gain.value = v; return; } a.volume = v; if (v === 0 || Math.abs(a.volume - v) < 0.01) return;
  try { MUS.ctx = MUS.ctx || new (window.AudioContext || window.webkitAudioContext)(); a._g = MUS.ctx.createGain(); MUS.ctx.createMediaElementSource(a).connect(a._g); a._g.connect(MUS.ctx.destination); a._g.gain.value = v; if (MUS.ctx.state === 'suspended') MUS.ctx.resume(); } catch (e) { a._g = null; }
}
// what should be playing: [track, the session it belongs to, playing now]
function musNow() {
  const s = WK && VIEW === 'weekend' ? dkStage() : null, S = s === 'race' ? RACE : s ? curQS().live : null;
  if (S !== MUS.ses) { MUS.ses = S; if (!S) MUS.n++; }   // back from a session: the weekend music starts again too
  return !S ? ['w', MUS.n, true] : [s === 'race' || WK.h2gp && WK.stage === 'quali' ? 'r' : 'q', S, !PAUSED && !S.done && (s !== 'race' || S.started)];
}
function musBtn() {
  let b = MUS.btn;
  if (!b) { b = document.createElement('button'); b.className = 'mus-btn'; b.type = 'button'; b.dataset.a = 'mustog'; b.onclick = e => { e.stopPropagation(); A.mustog(); }; document.body.appendChild(b); MUS.btn = b; }
  const k = musNow()[0], show = !MUS.fail[k]; if (MUS.seen === (MUS.seen = [show, MUS.on, k].join())) return;   // this runs ten times a second
  b.style.display = show ? '' : 'none'; b.textContent = MUS.on ? 'Music on' : 'Music off'; b.title = MUS.on ? `${MUS_TRK[k].credit}. Click to mute.` : 'Click to turn the music on'; b.classList.toggle('off', !MUS.on);
  document.querySelectorAll('.wp-mus').forEach(x => x.classList.toggle('off', !MUS.on));
}
A.mustog = () => { MUS.on = !MUS.on; try { localStorage.setItem('cdMusic', MUS.on ? 'on' : 'off'); } catch (e) { } if (!MUS.on && MUS.els.l) MUS.els.l.pause(); musBtn(); musTick(); };
function musTick() {
  const [k, ses, go] = musNow(), play = MUS.on && go && !document.hidden, duck = MUS.els.l && !MUS.els.l.paused ? 0.25 : 1;   // the lights are heard over the music
  ['w', 'q', 'r'].forEach(t => {
    const want = play && t === k ? MUS.vol : 0, a = want > 0 || MUS.curs[t] > 0 ? musEl(t) : MUS.els[t]; if (!a) return;
    if (want > 0 && MUS.key[t] !== ses) { MUS.key[t] = ses; MUS.curs[t] = 0; try { a.currentTime = 0; } catch (e) { } }
    MUS.curs[t] = want > MUS.curs[t] ? Math.min(want, MUS.curs[t] + 0.04) : Math.max(want, MUS.curs[t] - 0.08);   // about a second in, half a second out
    musVol(a, MUS.curs[t] * MUS_TRK[t].gain * duck);
    if (a.currentTime >= MUS_TRK[t].end) a.currentTime = 0;
    if (MUS.curs[t] > 0 && a.paused) musPlay(a); if (MUS.curs[t] <= 0 && !a.paused) a.pause();
  });
  musBtn();
}
setInterval(musTick, 100);
// some browsers only allow sound after a tap: every track is started once, unheard, on the first one
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
  if (MUS.ctx && MUS.ctx.state === 'suspended') MUS.ctx.resume(); if (MUS.unlocked) return; MUS.unlocked = true;
  Object.keys(MUS_TRK).forEach(k => {
    const a = musEl(k); if (!a || MUS.curs[k] > 0) return;
    a.muted = true; const p = a.play(), done = () => { if (!(MUS.curs[k] > 0) && !a._on) a.pause(); a.muted = false; };
    if (p && p.then) p.then(done, () => { a.muted = false; if (!MUS.fail[k]) MUS.unlocked = false; }); else done();
  });
}, { capture: true }));

// ---------- the start lights ----------
// play the five beeps, the first one now; false when the file is not there or the music is off (the lights then have the game's own beep)
function musLights() {
  const a = MUS.on ? musEl('l') : null; if (!a || a.readyState < 2 || document.hidden) return false;
  a.muted = false; a._on = 1; try { a.currentTime = MUS_BEEP[0] - 0.02; } catch (e) { return false; }
  musVol(a, MUS.vol * MUS_TRK.l.gain); const p = musPlay(a); if (p && p.finally) p.finally(() => { a._on = 0; }).catch(() => { }); return true;
}
// how many lights are on: as many as beeps have been heard; null when the file isn't playing
const musLamps = () => { const a = MUS.els.l; return a && !a.paused && !a.muted ? MUS_BEEP.filter(b => a.currentTime >= b - 0.03).length : null; };
