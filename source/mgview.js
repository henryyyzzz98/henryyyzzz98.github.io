// ===================== BROADCAST · DESIGN 3 ("Manager view") =====================
// Full-screen 3D track with a timing tower, race-control banner, weather and track panels,
// team-control cards for your two cars (manager mode only) and playback controls.
DK.bdes = (() => { try { return localStorage.getItem('pw_bdes3') || '3'; } catch (e) { return '3'; } })();
A.tvdes = el => { DK.bdes = el.dataset.v; try { localStorage.setItem('pw_bdes3', DK.bdes); } catch (e) { } DK.view = 'live'; DK.mggfx = false; render(); };
DK.mgmode = DK.mgmode || 0;
const mgOn = kind => DK.view === 'live' && DK.bdes === '3' && (kind === 'race' || kind === 'quali');
const MG_MODES = { race: ['LEADER', 'INTERVAL', 'TYRE', 'LAST LAP', 'PITS'], quali: ['LEADER', 'BEST LAP', 'LAST LAP', 'TYRE'] };
const MG_SPEEDS = [1, 4, 16, 64, 256];
const mgSur = d => (typeof tvSur === 'function' ? tvSur(d.name) : String(d.name).split(' ').slice(-1)[0]).toUpperCase();

function deskMG(kind) {
  const race = kind === 'race', S = race ? RACE : curQS().live, mine = !G.spectator && (race ? RACE.cars : S.cars).some(c => c.player);
  return `<div class="dk mg ${mine ? 'has-cards' : ''}" id="dk">
  <div class="mg-map"><canvas id="cv"></canvas>
    ${race ? `<div class="gantry dk-gantry ${RACE.started && !(LIGHTS && LIGHTS.phase === 'out') ? 'gone' : ''}" id="gantry">${[0, 1, 2, 3, 4].map(() => '<div class="glamp"><i></i><i></i></div>').join('')}</div><div class="lomsg" id="lomsg"></div>` : ''}
    <div id="rbanner" class="mg-hide"></div></div>
  <aside class="mg-tower">
    <div class="mg-th"><span class="mg-logo">PW</span><b id="mgsess"></b></div>
    <div class="mg-clock" id="mgclk"></div>
    <div class="mg-mode"><button data-a="mgmode" data-v="-1">‹</button><b id="mgmodel"></b><button data-a="mgmode" data-v="1">›</button></div>
    <div class="mg-rows" id="mgrows"></div>
  </aside>
  <div class="mg-rc" id="mgrc"></div>
  <aside class="mg-right">
    <div class="mg-tr"><div class="mg-tabs"><button data-a="mgclassic" title="Timing screens">▮▮▮</button><button class="on" title="Race view">⚑</button><button data-a="dkview" data-v="tele" title="Telemetry (T)">▮▯▮</button></div><button class="mg-gear" data-a="mggfx" title="Graphics options">⚙</button></div>
    <div class="mg-lab">${race ? (RACE.sprint ? 'SPRINT VIEW' : 'RACE VIEW') : 'SESSION VIEW'}</div>
    <div class="mg-box" id="mgwx"></div>
    <div class="mg-box" id="mgtrack"></div>
    <div class="mg-gfx ${DK.mggfx ? 'on' : ''}" id="mggfx"><div class="mg-gh">GRAPHICS</div>
      ${[['3', 'Manager view', 'Full-screen 3D track'], ['1', 'Classic broadcast', 'Timing tables and events'], ['2', 'TV timing', 'Broadcast timing board']].map(([v, a, b]) => `<button class="${DK.bdes === v ? 'on' : ''}" data-a="tvdes" data-v="${v}"><b>${a}</b><small>${b}</small></button>`).join('')}<button data-a="dkview" data-v="tele"><b>Telemetry</b><small>Timing and data screens (T)</small></button></div>
  </aside>
  ${mine ? '<div class="mg-cards" id="mgcards"></div>' : ''}
  <div class="mg-ctl" id="mgctl"></div>
</div>`;
}
// ---------- pieces ----------
function mgTower(kind, S, ord) {
  const race = kind === 'race', mode = (MG_MODES[kind] || [])[DK.mgmode % MG_MODES[kind].length], lead = ord[0];
  const cut = !race && S.cut && !S.lapMode ? ord.length - S.cut : !race && S.cut ? ord.filter(c => !c.elim).length - (S.elim ? S.elim.left : 0) : null;
  return ord.map((c, i) => {
    let val = '', chg = '-';
    if (race) {
      const d = (c.grid || i + 1) - (i + 1); chg = d > 0 ? '<i class="up">▲</i>' : d < 0 ? '<i class="dn">▼</i>' : '-';
      const down = c.finished ? lead.laps - c.laps : Math.floor((lead.dist - c.dist) / RACE.L);
      if (c.out) val = 'OUT';
      else if (c.pitT > 0) val = 'IN PIT';
      else if (mode === 'LEADER') val = i === 0 ? (RACE.started ? 'Lap ' + Math.min(RACE.laps, c.laps + (c.finished ? 0 : 1)) : 'Grid') : down >= 1 ? `+${down} LAP${down > 1 ? 'S' : ''}` : '+' + gapSeconds(c, lead).toFixed(3);
      else if (mode === 'INTERVAL') { const p = ord[i - 1]; val = i === 0 ? 'Interval' : '+' + Math.max(0, (p.dist - c.dist) / (RACE.L / c.curLT)).toFixed(3); }
      else if (mode === 'TYRE') val = `${dkTy(c.tyre)} <span>${c.age} L</span>`;
      else if (mode === 'LAST LAP') val = dkT(c.lastLap);
      else val = `${c.stops} stop${c.stops === 1 ? '' : 's'}`;
    } else {
      if (c.elim) val = 'OUT';
      else if (mode === 'LEADER' && S.se) { const a = seIdeal(c), b = seIdeal(lead); val = a == null ? '-- : -- . ---' : i === 0 ? fmtTime(a) : b != null ? '+' + (a - b).toFixed(3) : fmtTime(a); }
      else if (mode === 'LEADER' && S.cu) val = i === 0 ? 'Leader' : cuInt(ord, i, S);
      else if (mode === 'LEADER') val = c.best == null ? '-- : -- . ---' : i === 0 ? fmtTime(c.best) : '+' + (c.best - lead.best).toFixed(3);
      else if (mode === 'BEST LAP') val = c.best == null ? '-- : -- . ---' : fmtTime(c.best);
      else if (mode === 'LAST LAP') val = c.last == null ? '-- : -- . ---' : fmtTime(c.last);
      else val = dkTy(typeof p3QTy === 'function' ? p3QTy(S, c) : 'S');
    }
    const zone = cut != null && i >= cut && !c.elim ? 'zone' : '';
    return `<div class="mg-row ${c.fav ? 'sel' : ''} ${c.player ? 'mine' : ''} ${c.out || c.elim ? 'gone' : ''} ${zone}" data-a="follow" data-v="${c.d.id}">
      <span class="mg-chg">${chg}</span><span class="mg-tm" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${esc((c.t.name || '?')[0])}</span><b>${esc(c.d.code)}</b><span class="mg-val">${val}</span></div>`;
  }).join('');
}
const mgTod = (kind, S) => { try { const w = stwWhere(S); return docHMS(w.tod); } catch (e) { return ''; } };
function mgWeather(kind, S) {
  const race = kind === 'race', t = race ? RACE.t : S.t, env = dkEnv(S.wet || 0, t / 3000), wet = S.wet || 0;
  const falling = race ? (RACE.wetTarget || 0) > 0.05 : wet > 0.25;
  const ic = falling ? '🌧' : wet > 0.1 ? '☁' : '☀';
  const chance = Math.round(Math.max(0, Math.min(100, race ? Math.max((RACE.wetTarget || 0) * 110, falling ? 85 : 0, wet > 0.05 && !falling ? 25 : 0) : (wet > 0.25 ? 90 : wet * 100))));
  const fc = chance >= 60 ? '🌧' : chance >= 25 ? '⛅' : '☀';
  return `<div class="mg-wr"><b>${mgTod(kind, S)}</b><span class="sp"></span><span class="mg-ic">${ic}</span><b>${env.air.toFixed(1)}°C</b></div>
    <div class="mg-wr mut"><span>5 minutes</span><span class="sp"></span><span class="mg-rain">💧 ${chance}%</span><span class="mg-ic">${fc}</span></div>`;
}
function mgTrack(kind, S) {
  const race = kind === 'race', t = race ? RACE.t : S.t, env = dkEnv(S.wet || 0, t / 3000), wet = S.wet || 0;
  const prog = race ? (RACE.leaderLap || 0) / Math.max(1, RACE.laps) : Math.min(1, ((curQS().stage || 1) - 1) / 3 + S.t / Math.max(600, S.dur || 1800) / 3);
  const rubber = wet > 0.3 ? 'Washed' : prog < 0.15 ? 'Low' : prog < 0.6 ? 'Normal' : 'High', grip = wet > 0.4 ? 'Low' : wet > 0.12 || rubber === 'Low' ? 'Medium' : 'High';
  const surf = wet > 0.6 ? 'Wet' : wet > 0.15 ? 'Damp' : 'Dry';
  return `<div class="mg-wr"><b>TRACK</b><span class="sp"></span><b>${env.track.toFixed(1)}°C</b></div>
    <div class="mg-tk"><span>🛣 ${surf}</span><b>${(wet * 2.4).toFixed(2)} mm</b></div>
    <div class="mg-tk"><span>◉ Rubber</span><b>${rubber}</b></div>
    <div class="mg-tk"><span>≋ Grip</span><b class="${grip === 'High' ? 'g' : grip === 'Low' ? 'r' : 'y'}">${grip}</b></div>`;
}
function mgRC(kind, S) {
  const L = S.p3rc || [], e = L[0], t = kind === 'race' ? RACE.t : S.t;
  const [fl, cls] = dkFlagState(kind, S);
  const txt = e && t - e.t < 150 ? e.txt : fl;
  return `<span class="mg-rcl">RACE CONTROL</span><span class="mg-rct ${e && t - e.t < 150 ? (e.tag || '').toLowerCase() : cls}">${esc(txt)}</span>`;
}
function mgCards(kind, S, ord) {
  const race = kind === 'race', mine = (race ? RACE.cars : S.cars).filter(c => c.player).slice(0, 2);
  return mine.map(c => {
    const pos = ord.indexOf(c) + 1, d = race ? (c.grid || pos) - pos : 0;
    const head = `<div class="mg-ch" style="--tc:${c.t.color}"><span class="mg-chg">${d > 0 ? '<i class="up">▲</i>' : d < 0 ? '<i class="dn">▼</i>' : '-'}</span><i class="mg-bar"></i><b>${esc(mgSur(c.d))}</b><span class="mg-pos">P${pos}</span>
      <button class="mg-cam ${c.fav ? 'on' : ''}" data-a="follow" data-v="${c.d.id}" title="Camera on this car">🎥</button><span class="mg-drs ${race && c.drsOn ? 'on' : ''}">DRS</span></div>`;
    let body;
    if (race) {
      if (c.out || c.finished) body = `<div class="mg-done">${c.out ? 'Retired: ' + esc(c.out) : '🏁 Finished'}</div>`;
      else {
        const mode = c.mode || 'std', next = { save: 'std', std: 'push', push: 'save' }[mode], ML = { save: 'SAVE', std: 'STANDARD', push: 'PUSH' };
        const pick = DK.mgbox === c.d.id && !c.pitReq;
        body = `<div class="mg-tiles">
          <button class="mg-tile" data-a="mode" data-d="${c.d.id}" data-v="${next}"><span class="mg-ti">${mode === 'push' ? '⏫' : mode === 'save' ? '⏬' : '⏺'}</span><b>${ML[mode]}</b><small>Tap for ${ML[next].toLowerCase()}</small></button>
          ${c.pitReq ? `<button class="mg-tile on" data-a="pit" data-d="${c.d.id}" data-v=""><span class="mg-ti">🔧</span><b>BOX ${esc(TYRES[c.pitReq].name.toUpperCase())}</b><small>Tap to cancel</small></button>`
            : `<button class="mg-tile" data-a="mgbox" data-v="${c.d.id}"><span class="mg-ti">🔧</span><b>PIT STOP</b><small>${dkTy(c.tyre)} ${c.age} laps · ${Math.round((c.wear || 0) * 100)}% worn</small></button>`}</div>
          ${pick ? `<div class="mg-pick">${Object.keys(TYRES).map(k => `<button data-a="pit" data-d="${c.d.id}" data-v="${k}">${dkTy(k)} ${esc(TYRES[k].name)}</button>`).join('')}</div>` : ''}`;
      }
    } else {
      const next = c.runs && c.runs.find(r => !r.done && !r.aborted && r.start > S.t), garage = c.phase === 'garage' && !c.out && !c.elim;
      const RK = { safe: 'SAFE', normal: 'BALANCED', all: 'ATTACK' }, risk = c.risk || 'normal';
      const st = c.elim ? 'Eliminated' : c.out ? 'Out of the session' : c.phase === 'flying' ? 'Push lap' : c.phase === 'out' ? 'Out lap' : c.phase === 'in' ? 'In lap' : next ? `Next run in ${fmtClock(next.start - S.t)}` : 'No runs left';
      body = `<div class="mg-tiles">
        <button class="mg-tile" data-a="mgsend" data-v="${c.d.id}" ${garage && next ? '' : 'disabled'}><span class="mg-ti">⏫</span><b>SEND OUT</b><small>${esc(st)}</small></button>
        <button class="mg-tile" data-a="mgcfg" data-v="${c.d.id}" ${c.out || c.elim ? 'disabled' : ''}><span class="mg-ti">🔧</span><b>RECONFIGURE</b><small>Lap approach: ${RK[risk] || risk}</small></button></div>`;
    }
    return `<div class="mg-card">${head}${body}</div>`;
  }).join('');
}
function mgCtl(kind) {
  if (kind === 'race' && RACE && !RACE.started) return LIGHTS && LIGHTS.phase !== 'idle' ? '<button class="mg-go" disabled>LIGHTS…</button>' : '<button class="mg-go" data-a="lights" id="lightsbtn">● START</button>';
  const i = Math.max(0, MG_SPEEDS.indexOf(SPEED));
  return `<button class="mg-pp" data-a="mgplay" title="Pause / play">${PAUSED ? '▶' : '❚❚'}</button>
    <span class="mg-sp"><button data-a="mgspd" data-v="-1" ${i <= 0 ? 'disabled' : ''}>‹</button><b>${SPEED}×</b><button data-a="mgspd" data-v="1" ${i >= MG_SPEEDS.length - 1 ? 'disabled' : ''}>›</button></span>
    <span class="mg-sp"><button data-a="mgcam" data-v="-1">‹</button><b>🎥</b><button data-a="mgcam" data-v="1">›</button></span>
    <button class="mg-pp" data-a="${kind === 'race' ? 'simend' : 'qskip'}" title="Skip to the end">⏭</button>`;
}
// ---------- actions ----------
A.mgmode = el => { const n = MG_MODES[dkStage()] ? MG_MODES[dkStage()].length : 4; DK.mgmode = (DK.mgmode + +el.dataset.v + n) % n; dkUpdate(); };
A.mggfx = () => { DK.mggfx = !DK.mggfx; const g = document.getElementById('mggfx'); if (g) g.classList.toggle('on', DK.mggfx); };
A.mgclassic = () => { A.tvdes({ dataset: { v: '1' } }); };
A.mgbox = el => { DK.mgbox = DK.mgbox === el.dataset.v ? null : el.dataset.v; dkUpdate(); };
A.mgplay = () => { PAUSED = !PAUSED; dkUpdate(); };
A.mgspd = el => { const i = Math.max(0, MG_SPEEDS.indexOf(SPEED)), j = Math.max(0, Math.min(MG_SPEEDS.length - 1, i + +el.dataset.v)); SPEED = MG_SPEEDS[j]; PAUSED = false; dkUpdate(); };
A.mgcam = el => {
  const kind = dkStage(), S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  const ord = (kind === 'race' ? RACE.order() : S.order()).filter(c => !c.out && !c.elim); if (!ord.length) return;
  const i = ord.findIndex(c => c.fav), j = ((i < 0 ? 0 : i + +el.dataset.v) + ord.length) % ord.length;
  if (ord[j].d.id !== G.follow) A.follow({ dataset: { v: ord[j].d.id } });
  dkUpdate();
};
// qualifying: send the car out now / change its approach for the next run
A.mgsend = el => {
  const S = curQS().live, c = S && S.cars.find(x => x.d.id === el.dataset.v); if (!c || c.phase !== 'garage') return;
  const i = c.runs.findIndex(r => !r.done && !r.aborted && r.start > S.t); if (i < 0) return;
  const shift = c.runs[i].start - S.t - 0.5; for (let k = i; k < c.runs.length; k++) c.runs[k].start -= shift;
  S.msg(`🚦 ${c.d.code} is sent out early`, true); dkUpdate();
};
A.mgcfg = el => {
  const S = curQS().live, c = S && S.cars.find(x => x.d.id === el.dataset.v); if (!c) return;
  const seq = ['safe', 'normal', 'all'], risk = seq[(seq.indexOf(c.risk || 'normal') + 1) % 3]; c.risk = risk;
  if (WK.risks) WK.risks[c.d.id] = risk;
  c.runs.filter(r => !r.done && !r.aborted && r.start > S.t).forEach(r => { const q = qualiLap(S.G || G, c.e, S.track, S.wet, risk); r.crash = !!q.crash && Math.random() < 0.35; if (q.t) r.fly = q.t; });
  S.msg(`🔧 ${c.d.code}: car reconfigured — ${{ safe: 'safe', normal: 'balanced', all: 'all-out attack' }[risk]} for the next run`, true); dkUpdate();
};
// ---------- wiring ----------
deskLive = (function (prev) { return function (kind) {
  if (mgOn(kind)) return deskMG(kind);
  return prev.apply(this, arguments);
}; })(deskLive);
// a way into the new view from the classic broadcast and from TV timing
deskLive = (function (prev) { return function (kind) {
  const h = prev.apply(this, arguments);
  if (DK.view !== 'live' || mgOn(kind)) return h;
  return h.replace('<div class="dk-btns">', '<div class="dk-btns"><button data-a="tvdes" data-v="3">🎮 Manager View</button>').replace('<div class="tvbar">', '<div class="tvbar"><button data-a="tvdes" data-v="3">🎮 Manager View</button>');
}; })(deskLive);
dkUpdate = (function (prev) { return function () {
  const kind = dkStage();
  if (!mgOn(kind) || !document.querySelector('.dk.mg')) return prev.apply(this, arguments);
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  dkCollect(kind, S);
  const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
  const ord = kind === 'race' ? RACE.order() : S.order(), race = kind === 'race';
  set('mgsess', race ? `LAP ${Math.min(RACE.laps, ord[0].laps + (ord[0].finished || !RACE.started ? 0 : 1))}/${RACE.laps}` : esc(S.label));
  set('mgclk', race ? fmtClock(RACE.t) : fmtClock(S.clock()));
  { const md = MG_MODES[kind][DK.mgmode % MG_MODES[kind].length]; set('mgmodel', md === 'LEADER' && !race && S.cu ? 'INTERVAL' : md); }
  set('mgrows', mgTower(kind, S, ord)); set('mgrc', mgRC(kind, S)); set('mgwx', mgWeather(kind, S)); set('mgtrack', mgTrack(kind, S));
  set('mgcards', mgCards(kind, S, ord)); set('mgctl', mgCtl(kind));
}; })(dkUpdate);
dkDraw = (function (prev) { return function () {
  const kind = dkStage(); if (!mgOn(kind)) return prev.apply(this, arguments);
  const S = kind === 'race' ? RACE : curQS().live, cv = document.getElementById('cv'); if (!S || !cv) return;
  const W = cv.parentNode.clientWidth, H = cv.parentNode.clientHeight; if (!cv._w || Math.abs(cv._w - W) > 2 || Math.abs(cv._h - H) > 2) dkSize(cv);
  const m = MAP3D; MAP3D = true; try { dkDrawMap(cv, kind, S, false); } finally { MAP3D = m; }
}; })(dkDraw);
