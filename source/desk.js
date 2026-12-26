// ===================== Desktop broadcast layout =====================
// The state of the live screen, the track model and the race data behind it (sectors, mini sectors, fuel, speed), the speed
// buttons and the hooks into the base game. The live screen itself is in live.js.
// tab: the open tab of the driver list · tip: the driver whose tyre table is open · ref: the driver the speed graph draws
const DK = { tab: 'lap', tip: null, ref: null, rsig: '' };
// The classic layout has been retired: the broadcast layout is always on.
try { localStorage.removeItem('pitwall_desk'); } catch (e) { }
function dkStage() {
  if (!WK || VIEW !== 'weekend') return null;
  if ((WK.stage === 'race' || WK.stage === 'sprint') && RACE) return 'race';
  if ((WK.stage === 'quali' || WK.stage === 'squali') && curQS().live && !curQS().live.done) return 'quali';
  return null;
}

// ---------- small helpers ----------
const tvSur = n => { const w = String(n).split(' ').filter(x => !/^(jr\.?|sr\.?|ii|iii)$/i.test(x)); return (w.slice(-1)[0] || n).toUpperCase(); };
function dkInk(hex) {
  let h = String(hex || '#8B949E').replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 140 ? '#0E1116' : '#fff';
}
function dkFlag(cc, cls = '') { return flagImg(cc, cls); }
const dkEngine = t => (G.engines[t.engine] && G.engines[t.engine].name) || '';
const dkShort = d => { const p = d.name.replace(/ Jr\.?$/, '').split(' '); return (p.length > 1 ? p[0][0] + '. ' : '') + p[p.length - 1]; };
const dkT = s => s == null ? '--:--.---' : fmtTime(s);

// ---------- track model: speed profile, corners, sector split ----------
function dkProf(track) {
  const g = trackGeometry(track); if (g._prof) return g._prof;
  const P = g.P, N = P.length, head = [], k = [];
  for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; head.push(Math.atan2(b[1] - a[1], b[0] - a[0])); }
  for (let i = 0; i < N; i++) { let d = head[(i + 1) % N] - head[i]; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; const ds = (g.cum[i + 1] - g.cum[i]) || 1e-6; k.push(Math.abs(d) / ds); }
  const sm = (arr, w) => arr.map((_, i) => { let s = 0; for (let j = -w; j <= w; j++) s += arr[(i + j + N) % N]; return s / (2 * w + 1); });
  const ks = sm(k, 4), kc = sm(k, 10);
  const v = ks.map(x => 0.27 + 0.73 * Math.exp(-x / 7));
  let T = 0; const seg = [0, 0, 0];
  for (let i = 0; i < N; i++) { const ds = g.cum[i + 1] - g.cum[i], dt = ds / v[i]; T += dt; seg[Math.min(2, Math.floor(g.cum[i] / g.len * 3))] += dt; }
  const mean = g.len / T; const p = v.map(x => x / mean);
  // corners = separate peaks of curvature
  let corners = 0, lastPeak = -1e9;
  for (let i = 0; i < N; i++) { const a = kc[(i - 1 + N) % N], b = kc[i], c = kc[(i + 1) % N]; if (b > 5 && b >= a && b > c && g.cum[i] - lastPeak > g.len * 0.018) { corners++; lastPeak = g.cum[i]; } }
  g._prof = { p, g, corners: Math.max(corners, 4), w: seg.map(x => x / T), max: Math.max(...p) };
  return g._prof;
}
function dkPAt(track, frac) {
  const pr = dkProf(track), g = pr.g; frac = ((frac % 1) + 1) % 1; const tgt = frac * g.len; let lo = 0, hi = g.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g.cum[m] <= tgt) lo = m; else hi = m; }
  return pr.p[lo % pr.p.length];
}
function dkSplit(track, lt, seedStr) {
  const w = dkProf(track).w, r = seeded(seedStr); const n1 = (r() - 0.5) * 0.008, n2 = (r() - 0.5) * 0.008;
  const s1 = lt * w[0] * (1 + n1), s2 = lt * w[1] * (1 + n2); return [s1, s2, lt - s1 - s2];
}
// real number of turns (F1DB) for this round, else for the circuit, else counted from the drawn layout
function dkTurns(t, rd) {
  rd = rd != null ? rd : WK ? WK.round : 0;
  const y = G && G.timeline && TURNS_Y[G.year]; if (y && y[rd] && G.cal[rd] === t.id) return y[rd];
  if (TURNS_T[t.id]) return TURNS_T[t.id];
  return dkProf(t).corners;
}
function dkEnv(wet, prog, tr, rd) {
  const t = tr || WK.track, r = seeded(t.id + ':' + G.year + ':' + (rd != null ? rd : WK.round));
  const air = 13 + r() * 16, sun = r(), wb = 4 + r() * 16, d0 = r() * 360;
  return { air: air - wet * 5, track: air + 5 + sun * 13 - wet * 12 + Math.sin(prog * 2.1) * 1.2, rain: wet > 0.05 ? wet * 9 : 0, wind: Math.max(1, wb + Math.sin(prog * 6 + sun * 4) * 3), dir: (d0 + Math.sin(prog * 4) * 25 + 360) % 360 };
}
const dkCompass = d => ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'][Math.round(d / 45) % 8];

// ---------- race data: sectors, fuel, speed ----------
const _dkRaceStep = Race.prototype.step;
Race.prototype.step = function (dt) {
  const pre = this.cars.map(c => c.dist), t0 = this.t;
  _dkRaceStep.call(this, dt);
  const S = this.L / 3, dtt = this.t - t0, M = s5Pieces(this.L) * 3, u = this.L / M, slow = this.red ? 'r' : this.sc || this.vsc ? 'y' : '';
  if (slow && this.started) { const F = this._lf || (this._lf = {}), n = this.leaderLap + 1; if (F[n] !== 'r') F[n] = slow; }   // the colour of the lap in the lap bar
  this.cars.forEach((c, i) => {
    const a = pre[i], b = c.dist; if (!this.started && !(b > a)) return; if (!(b > a) || c.out) return;
    if (this.started) { for (let k = Math.floor(a / u) + 1; k <= Math.floor(b / u); k++) s5Mark(this, c, k, this.t - dtt * (b - k * u) / (b - a), M, slow); const st = c.stints && c.stints[c.stints.length - 1]; if (st && st.w == null) st.w = c.laps > st.from ? 0 : +(c.wear || 0).toFixed(3); }
    for (let k = Math.floor(a / S) + 1; k <= Math.floor(b / S); k++) {
      const tx = this.t - dtt * (b - k * S) / (b - a);
      if (c._st == null || k <= 0) { c._st = tx; c._cs = [null, null, null]; continue; }
      const si = ((k - 1) % 3 + 3) % 3; let st = tx - c._st; c._st = tx;
      const w = dkProf(this.track).w, nz = seeded(c.d.id + ':' + k)(); st = st * 3 * w[si] * (1 + (nz - 0.5) * 0.004); c._cs[si] = st;
      c._bs = c._bs || [null, null, null]; if (c._bs[si] == null || st < c._bs[si]) c._bs[si] = st;
      this._bs = this._bs || [null, null, null]; if (this._bs[si] == null || st < this._bs[si]) this._bs[si] = st;
      if (si === 2) { c._ls = c._cs.slice(); c._cs = [null, null, null]; }
    }
  });
};
const _dkLapDone = QualiLive.prototype.lapDone;
QualiLive.prototype.lapDone = function (c, lt) {
  const r = c.runs.find(r => r.timed && !r._dk); if (r) r._dk = 1;
  const sp = (r && r._sp) || dkSplit(this.track, lt, c.d.id + ':' + c.laps);
  if (r && r.start != null) { r._sp = sp; s5QFill(this, c, r, s5Pieces(this.L) * 3); }
  c._ls = sp; c._bs = c._bs || [null, null, null]; this._bs = this._bs || [null, null, null];
  sp.forEach((s, i) => { if (c._bs[i] == null || s < c._bs[i]) c._bs[i] = s; if (this._bs[i] == null || s < this._bs[i]) this._bs[i] = s; });
  return _dkLapDone.call(this, c, lt);
};
function dkQRun(Q, c) { return c.runs.find(r => !r.done && !r.aborted && Q.t >= r.start + r.OL && Q.t < r.start + r.OL + r.fly); }
function dkFuel(c, R) {
  // fuel burn per lap, scaled so a full race distance always fits the 110 kg limit
  const fpl = Math.min(0.31 * R.track.km, 104 / R.laps);
  if (c._f0 == null) { const r = seeded(c.d.id + R.laps); c._f0 = Math.min(110, R.laps * fpl * (1.015 + r() * 0.035) + 1); }
  const used = Math.max(0, c.dist) / R.L * fpl * (c.mode === 'push' ? 1.04 : c.mode === 'save' ? 0.95 : 1);
  return Math.max(0.3, c._f0 - used);
}
function dkSpeed(c, kind, Q) {
  if (kind === 'race') {
    if (c.out || !RACE.started) return 0; if (c.finished) return 120; if (c.pitT > 0) return 80;
    return RACE.L / c.curLT * 3.6 * dkPAt(RACE.track, c.dist / RACE.L) * (RACE.sc ? 0.62 : RACE.vsc ? 0.7 : 1);
  }
  if (c.out || c.phase === 'garage' || c.phase === 'crashed') return 0;
  const r = c.runs.find(r => !r.done && Q.t >= r.start); if (!r) return 0;
  const lt = c.phase === 'flying' ? r.fly : c.phase === 'out' ? r.OL : r.IL;
  return Q.L / lt * 3.6 * dkPAt(Q.track, c.frac);
}
function dkLapTimes(c) { const o = []; for (let n = 1; n < c.cross.length; n++) if (c.cross[n] != null && c.cross[n - 1] != null) o.push(c.cross[n] - c.cross[n - 1]); return o; }

// ---------- shared pieces ----------
function dkSpd() {
  if (RACE && dkStage() === 'race' && !RACE.started) {
    return LIGHTS && LIGHTS.phase !== 'idle' ? '<button class="dk-go" disabled>LIGHTS…</button>' : '<button class="dk-go" data-a="lights" id="lightsbtn">● START THE LIGHTS</button>';
  }
  const sp = [[1, 1], [2, 4], [3, 16], [4, 64], [5, 256]];
  return sp.map(([n, v]) => `<button class="spd ${!PAUSED && SPEED === v ? 'on' : ''}" data-a="spd" data-v="${v}" title="${v === 1 ? 'Real time (1 second = 1 second)' : v + '× real time'} · key ${n}">${v}×</button>`).join('') + `<button class="spd ${PAUSED ? 'on' : ''}" data-a="spd" data-v="pause" title="Pause" aria-label="Pause">${s5Ico('pause')}</button>`
    + (dkStage() === 'race' ? '<button class="spd wide" data-a="simend" title="Simulate to the flag" aria-label="Simulate to the flag">' + s5Ico('skip') + '</button>' : '<button class="spd wide" data-a="qskip" title="Skip to the end of the session" aria-label="Skip to the end of the session">' + s5Ico('skip') + '</button>');
}
function dkFlagState(kind, S) {
  if (kind === 'race') return !RACE.started ? ['FORMATION', 'grey'] : RACE.chequered ? ['CHEQUERED FLAG', 'chq'] : RACE.redFlag ? ['RED FLAG', 'red'] : RACE.sc ? ['SAFETY CAR', 'yellow'] : RACE.vsc ? ['VIRTUAL SAFETY CAR', 'yellow'] : ['GREEN FLAG', 'green'];
  return S.chequered ? ['CHEQUERED FLAG', 'chq'] : S.cars.some(c => c.phase === 'crashed') && S.t - (S._redT || 0) < 60 ? ['RED FLAG', 'red'] : ['GREEN FLAG', 'green'];
}
// ---------- drawing ----------
function dkSize(cv) {
  if (!cv) return; const box = cv.parentElement; const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv._w = w; cv._h = h; cv._dpr = dpr;
}

// ---------- live update ----------
function dkDraw() {
  const kind = dkStage(); if (!kind) return;
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  const cv = document.getElementById('cv'); if (!cv) return; if (!cv._w) dkSize(cv); dkDrawMap(cv, kind, S);
}

// ---------- hooks into the base game ----------
const _dk_viewWeekend = viewWeekend;
viewWeekend = function () {
  const k = dkStage();
  document.body.classList.toggle('dk-on', !!k);
  if (k === 'race' || k === 'quali') return deskLive(k);
  return _dk_viewWeekend();
};
const _dk_render = render;
render = function () { _dk_render(); if (VIEW !== 'weekend') document.body.classList.remove('dk-on'); if (document.getElementById('dk')) { DK.rsig = ''; requestAnimationFrame(() => { dkSize(document.getElementById('cv')); dkUpdate(); }); } };
const _dk_drawRace = drawRace; drawRace = function () { if (document.getElementById('dk') && !REPLAY) return dkDraw(); return _dk_drawRace(); };   // (a highlight on the results page is drawn by the base game)
function drawQuali() { if (document.getElementById('dk')) dkDraw(); }
const _dk_sizeCanvas = sizeCanvas; sizeCanvas = function () { if (document.getElementById('dk')) { dkSize(document.getElementById('cv')); return; } return _dk_sizeCanvas(); };
const _dk_updRace = updateRaceUI; updateRaceUI = function (f) { _dk_updRace(f); if (document.getElementById('dk')) dkUpdate(); };
function updateQualiUI() { if (document.getElementById('dk')) dkUpdate(); }
window.addEventListener('resize', () => {
  // The layout never depends on the window size, so a resize only resizes the canvases. Re-rendering here rebuilt the
  // page on phones (a resize fires whenever the address bar shows or hides while scrolling) and threw the scroll to the top.
  const on = !!document.getElementById('dk');
  if (on) { DK._terr = null; dkSize(document.getElementById('cv')); }
});

Object.assign(A, {
  dkexport() {
    const rows = [['Session', 'Pos', 'Driver', 'Team', 'Engine', 'Tyre', 'Lap', 'Gap', 'Laps']];
    WK.fp.forEach((s, k) => s.forEach((r, i) => rows.push([WK.sprint ? 'Practice' : 'FP' + (k + 1), i + 1, r.e.d.name, r.e.t.name, dkEngine(r.e.t), TYRES[r.tyre || 'S'].name, fmtTime(r.t), i ? (r.t - s[0].t).toFixed(3) : '', r.laps])));
    dkCsv(`practice-${WK.track.id}-${G.year}.csv`, rows);
  },
  dkmodal(el) {
    const v = el.dataset.v, kind = dkStage(), S = kind === 'race' ? RACE : kind === 'quali' ? curQS().live : null;
    if (v === 'settings') {
      modal(`<h3>Display settings</h3><label class="row" style="margin:8px 0"><input type="checkbox" data-a="dkautop" ${G.autoPause ? 'checked' : ''}> Auto-pause for safety cars and my car's problems</label>
      ${G.player ? `<label class="row" style="margin:8px 0"><input type="checkbox" data-a="dkaskp" ${G.askPause ? 'checked' : ''}> Pause when my drivers or engineers ask me something</label>` : ''}
      <div class="small mut">Keyboard: <b>Space</b> pause · <b>1–5</b> speed</div>
      ${kind === 'race' || kind === 'quali' ? `<div class="dk-homebox"><b>Leave this session?</b><div class="small mut">The ${kind === 'race' ? (RACE && RACE.sprint ? 'sprint' : 'race') : 'session'} is saved exactly where it is. Press <b>Continue</b> on the main menu to pick it up again.</div><button data-a="dkhome">🏠 Back to main menu</button></div>` : ''}
      <div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Close</button></div>`); return;
    }
    if (v === 'weather') {
      const env = dkEnv(S ? S.wet || 0 : 0, S ? S.t / 3000 : 0);
      const plan = (kind === 'race' ? RACE.plan : WK.weather.plan) || [];
      modal(`<h3>⛅ Weather forecast · ${esc(WK.track.short)}</h3><div style="margin:6px 0">${esc(WK.forecast || '')}</div>
      <div class="small">Air ${env.air.toFixed(1)}°C · Track ${env.track.toFixed(1)}°C · Wind ${Math.round(env.wind)} km/h toward ${dkCompass(env.dir)}</div>
      <div class="small" style="margin-top:6px">Qualifying rain chance: <b>${Math.round(WK.weather.quali * 100)}%</b> · Race start: <b>${WK.weather.start > 0.22 ? 'wet' : 'dry'}</b></div>
      ${plan.length ? plan.map(p => `<div class="small" style="margin-top:4px">${p.target > 0.05 ? '🌧️ Rain expected around lap ' : '🌤️ Drying from around lap '}${p.lap}</div>`).join('') : '<div class="small mut" style="margin-top:6px">No rain change expected in the race.</div>'}
      <div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="close">Close</button></div>`); return;
    }
    if (!S) return;
  },
  dkautop(el) { G.autoPause = el.checked; autosave(); },
  dkaskp(el) { G.askPause = el.checked; autosave(); },
});

// quali lap list for the pace table
const _dk_lapDone2 = QualiLive.prototype.lapDone;
QualiLive.prototype.lapDone = function (c, lt) { (c._lt = c._lt || []).push(lt); return _dk_lapDone2.call(this, c, lt); };

document.addEventListener('keydown', e => {
  if (!document.getElementById('dk') || e.target.closest && e.target.closest('input,textarea,select') || document.getElementById('modal') || document.getElementById('lmside')) return;
  const kind = dkStage();
  if (kind !== 'race' && kind !== 'quali') return;
  if (e.key === ' ') { e.preventDefault(); if (kind === 'race' && !RACE.started) A.lights(); else { PAUSED = !PAUSED; DK.rsig = ''; dkUpdate(); } }
  else if (/^[1-5]$/.test(e.key) && !(kind === 'race' && !RACE.started)) { PAUSED = false; SPEED = [1, 4, 16, 64, 256][+e.key - 1]; raceBanner = ''; const b = document.getElementById('rbanner'); if (b) { b.className = ''; b.textContent = ''; } DK.rsig = ''; dkUpdate(); }
});
