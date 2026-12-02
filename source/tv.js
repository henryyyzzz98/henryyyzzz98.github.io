// ===================== BROADCAST · DESIGN 2 ("TV timing") =====================
// Qualifying: live mini-sector timing board. Race: gaps, intervals, DRS and tyre-history board.
// Either way: full-name sector table, tyre legend, track-position strip, mini map and weather.
DK.bdes = (() => { try { return localStorage.getItem('pw_bdes1') || '1'; } catch (e) { return '1'; } })();
A.tvdes = el => { DK.bdes = el.dataset.v; try { localStorage.setItem('pw_bdes1', DK.bdes); } catch (e) { } DK.view = 'live'; render(); };
const TV_MINI = 24; // 8 per sector

// ---------- mini-sector timing (recorded as the cars run) ----------
function tvMiniTick(S, c, frac, now, clean) {
  const M = TV_MINI, k = Math.min(M - 1, Math.floor(frac * M));
  let st = c._tvm;
  if (!st) { c._tvm = { k, t0: now, cur: [], last: [] }; return; }
  if (k === st.k) return;
  let n = k - st.k; const wrap = n < 0; if (wrap) n += M; if (n > M / 2 && !wrap) { st.k = k; st.t0 = now; return; } // jumped backwards / reset
  const each = (now - st.t0) / n, SB = S._tvmb || (S._tvmb = []), PB = c._tvmb || (c._tvmb = []);
  for (let i = 1; i <= n; i++) {
    const m = (st.k + i - 1) % M + 0; // the mini sector just completed
    const mm = (st.k + i - 1 + M) % M;
    let s = 'y';
    if (clean) { if (SB[mm] == null || each < SB[mm]) { SB[mm] = each; PB[mm] = each; s = 'p'; } else if (PB[mm] == null || each < PB[mm]) { PB[mm] = each; s = 'g'; } }
    if (mm === M - 1) { st.last = st.cur.concat(s); st.cur = []; } else st.cur[mm] = s;
  }
  st.k = k; st.t0 = now;
}
// (the race board has no mini sectors, so nothing is recorded during races)
// qualifying: each flying lap's time is split into 24 mini sectors (with a little variation), revealed as the car runs
function tvQMark(S, c, m, tm) {
  const SB = S._tvmb || (S._tvmb = []), PB = c._tvmb || (c._tvmb = []); let s = 'y';
  if (SB[m] == null || tm < SB[m]) { SB[m] = tm; PB[m] = tm; s = 'p'; } else if (PB[m] == null || tm < PB[m]) { PB[m] = tm; s = 'g'; }
  return s;
}
if (typeof QualiLive === 'function') {
  const _tv_qstep = QualiLive.prototype.step;
  QualiLive.prototype.step = function (dt) {
    const r0 = _tv_qstep.apply(this, arguments);
    if (DK.bdes !== '2') return r0;
    const M = TV_MINI;
    this.cars.forEach(c => {
      const r = !c.out && c.runs && c.runs.find(r => !r.done && this.t >= r.start);
      if (!r || c.phase === 'garage' || c.phase === 'crashed') { c._tvm = null; return; }
      if (c.phase === 'flying') {
        const t1 = r.start + r.OL, el = this.t - t1;
        if (!r._mini) { const w = [...Array(M)].map(() => 1 + (Math.random() - 0.5) * 0.06), sum = w.reduce((a, b) => a + b, 0); r._mini = w.map(x => x / sum * r.fly); r._rev = 0; r._acc = 0; r._cur = []; }
        while (r._rev < M && r._acc + r._mini[r._rev] <= el) { r._cur[r._rev] = tvQMark(this, c, r._rev, r._mini[r._rev]); r._acc += r._mini[r._rev]; r._rev++; }
        c._tvm = { cur: r._cur, el };
      } else c._tvm = { cur: [...Array(Math.max(0, Math.min(M, Math.floor((c.frac || 0) * M))))].map(() => 'y'), el: null };
    });
    return r0;
  };
}

// ---------- page ----------
function tvTitle() { return `${G.year} ${dkGpName(G, WK.round, WK.track)} · ${WK.track.name || WK.track.short}`; }
const tvSur = n => { const w = String(n).split(' ').filter(x => !/^(jr\.?|sr\.?|ii|iii)$/i.test(x)); return (w.slice(-1)[0] || n).toUpperCase(); };
function deskTV(kind) {
  const race = kind === 'race';
  return `<div class="dk tv" id="dk">
  <div class="tvmain">
    <div class="tvhead"><b id="tvsess"></b><span class="tvtitle">${esc(tvTitle())}</span>
      ${race ? `<div class="gantry dk-gantry tv-gantry ${RACE.started && !(LIGHTS && LIGHTS.phase === 'out') ? 'gone' : ''}" id="gantry">${[0, 1, 2, 3, 4].map(() => '<div class="glamp"><i></i><i></i></div>').join('')}</div><div class="lomsg" id="lomsg"></div>` : ''}</div>
    <div class="tvbody"><div class="tvtab" id="tvtab"></div><div class="tvside"><div id="tvsec"></div><div class="tvtyres" id="tvtyres"></div></div></div>
    <div class="tvfoot"><div class="tvstrip" id="tvstrip"></div><div class="tvmini"><canvas id="tvmap"></canvas></div><div class="tvwx" id="tvwx"></div></div>
  </div>
  <div class="tvbar"><span class="dk-spd" id="rctl">${dkSpd()}</span><span id="rbanner"></span><span class="sp"></span>
    <button data-a="tvdes" data-v="1">🖥 Classic view</button><button data-a="dkview" data-v="tele">📊 Telemetry <kbd>T</kbd></button></div>
  </div>`;
}
const tvTy = (ty, extra = '') => ty ? `<i class="tvty tvty-${ty}">${ty}</i>${extra}` : '';
const tvBar = c => `<i class="tvcb" style="background:${c.t.color}"></i>`;
function tvSecRow(c, S, race) {
  const SB = S._bs || [], cur = c._cs && c._cs.some(x => x != null) ? c._cs : null, v = cur || c._ls || [];
  return `<tr><td class="l">${esc(tvSur(c.d.name || c.d.code))}</td>${[0, 1, 2].map(i => { const x = v[i]; if (x == null) return '<td></td>';
    const cls = SB[i] != null && Math.abs(x - SB[i]) < 1e-6 ? 'p' : c._bs && Math.abs(x - c._bs[i]) < 1e-6 ? 'g' : ''; return `<td class="${cls}${cur ? '' : ' old'}">${x.toFixed(3)}</td>`; }).join('')}</tr>`;
}
function tvQuali(S) {
  const ord = S.order(), lead = ord.find(c => c.best != null), M = TV_MINI, per = M / 3;
  const head = `<tr><th></th><th></th><th></th><th></th><th>LAP TIME</th><th>GAP</th><th>CURRENT</th><th colspan="${M}" class="tvsech"><span class="s1">Sector 1</span><span class="s2">Sector 2</span><span class="s3">Sector 3</span></th></tr>`;
  const rows = ord.map((c, i) => {
    const st = c._tvm, ph = c.phase, inPit = c.out || ph === 'garage';
    let curTxt = '', curCls = '';
    if (c.out) { curTxt = 'OUT'; curCls = 'dim'; } else if (ph === 'garage') { curTxt = 'PIT'; curCls = 'cy'; } else if (ph === 'out') { curTxt = 'OUT LAP'; curCls = 'dim'; } else if (ph === 'in') { curTxt = 'IN LAP'; curCls = 'dim'; }
    else if (ph === 'flying' && st) { const done = st.cur.filter(Boolean); curTxt = st.el != null ? st.el.toFixed(3) : ''; curCls = done.includes('p') ? 'p' : done.filter(x => x === 'g').length > done.length / 2 ? 'g' : 'y'; }
    const show = st && !inPit ? st.cur : [];
    const minis = [...Array(M)].map((_, k) => `<td class="tvm${k % per === 0 ? ' sb' : ''}"><i class="${show[k] || ''}"></i></td>`).join('');
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${c.out ? 'outc' : ''}" data-a="follow" data-v="${c.d.id}"><td class="tvp">${i + 1}</td><td>${tvBar(c)}</td><td class="l tvcode">${esc(c.d.code)}</td><td>${c.best != null ? tvTy(S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S') : ''}</td>
      <td>${c.best != null ? dkT(c.best) : ''}</td><td>${c.best != null && lead && c !== lead ? '+' + (c.best - lead.best).toFixed(3) : ''}</td><td class="tvcur ${curCls}">${curTxt}</td>${minis}</tr>`;
  }).join('');
  return { tab: `<table class="tvt tvq">${head}${rows}</table>`, sec: `<table class="tvt tvs"><tr><th class="l">SECTORS</th><th class="s1c">1</th><th class="s2c">2</th><th class="s3c">3</th></tr>${ord.map(c => tvSecRow(c, S, false)).join('')}</table>` };
}
function tvRace() {
  const ord = RACE.order(), lead = ord[0], N = RACE.laps, L = RACE.L;
  const ticks = [...Array(Math.floor(N / 10))].map((_, i) => (i + 1) * 10);
  const head = `<tr><th></th><th></th><th></th><th></th><th>GAP</th><th>INT</th><th>LAST LAP</th><th>DRS</th><th class="tvhist">${ticks.map(k => `<span style="left:${k / N * 100}%">${k}</span>`).join('')}</th></tr>`;
  const rows = ord.map((c, i) => {
    const ch = c.grid - (i + 1), lapsDown = Math.floor((lead.dist - c.dist) / L);
    const gap = i === 0 ? '' : c.out ? '' : lapsDown >= 1 ? `+${lapsDown} LAP${lapsDown > 1 ? 'S' : ''}` : '+' + gapSeconds(c, lead).toFixed(3);
    const p = ord[i - 1], dd = p ? p.dist - c.dist : 0, int = i === 0 || c.out || !p || p.out ? '' : dd >= L ? `+${Math.floor(dd / L)} LAP` : '+' + Math.max(0, dd / (L / c.curLT)).toFixed(3);
    const st = c.stints || [{ tyre: c.tyre, from: 0 }], end = c.out ? c.dnfLap || c.laps : Math.min(N, c.laps + (c.finished ? 0 : 1));
    const hist = st.map((s, k) => { const to = st[k + 1] ? st[k + 1].from : end, x0 = s.from / N * 100, x1 = Math.max(s.from, to) / N * 100;
      return `<i class="tvln tvl-${s.tyre}" style="left:${x0}%;width:${x1 - x0}%"></i><b class="tvmk tvty tvty-${s.tyre}" style="left:${x0}%">${s.tyre}</b>`; }).join('')
      + (c.out ? `<b class="tvend tvdnf" style="left:${end / N * 100}%">✕</b>` : `<b class="tvend tvty-${c.tyre}" style="left:${end / N * 100}%">${c.age}</b>`);
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${c.out ? 'outc' : ''}" data-a="follow" data-v="${c.d.id}"><td class="tvp">${c.out ? '-' : i + 1}</td><td>${tvBar(c)}</td><td class="l tvcode">${esc(c.d.code)}</td>
      <td class="tvch ${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${c.out ? '' : ch > 0 ? '⌃' + ch : ch < 0 ? '⌄' + -ch : '- 0'}</td><td>${gap}</td><td>${int}</td><td>${c.lastLap ? dkT(c.lastLap) : ''}</td>
      <td><span class="tvdrs ${c.drsOn && !c.out ? 'on' : ''} ${drsOn(G) ? '' : 'off'}">DRS</span></td><td class="tvhist"><div>${hist}</div></td></tr>`;
  }).join('');
  return { tab: `<table class="tvt tvr">${head}${rows}</table>`, sec: `<table class="tvt tvs"><tr><th class="l">SECTORS</th><th class="s1c">1</th><th class="s2c">2</th><th class="s3c">3</th></tr>${ord.map(c => tvSecRow(c, RACE, true)).join('')}</table>` };
}
function tvStrip(kind, S) {
  const race = kind === 'race', cars = race ? RACE.cars.filter(c => !c.out && !c.finished) : S.cars.filter(c => !c.out && c.phase !== 'garage' && c.frac != null);
  const pts = cars.map(c => ({ c, f: race ? ((c.dist % RACE.L) + RACE.L) % RACE.L / RACE.L : c.frac })).sort((a, b) => a.f - b.f);
  let last = -1, up = false;
  return `<div class="tvline"></div>${pts.map(({ c, f }) => { up = f - last < 0.03 ? !up : false; last = f;
    return `<div class="tvdot ${up ? 'up' : ''}" style="left:${f * 100}%"><i style="background:${c.t.color}"></i><span>${esc(c.d.code)}</span></div>`; }).join('')}`;
}
function tvWx(kind, S) {
  const prog = (kind === 'race' ? RACE.t : S.t) / 3000, env = dkEnv(S.wet || 0, prog), r = seeded(WK.track.id + G.year + WK.round);
  const hum = (35 + r() * 30 + (S.wet || 0) * 45).toFixed(1), pres = (WK.track.alt ? 1013 - WK.track.alt / 8.3 : 1013 - r() * 20).toFixed(1);
  return `<div>AIR: <b>${env.air.toFixed(1)}°c</b></div><div>TRACK: <b>${env.track.toFixed(1)}°c</b></div><div>WIND: <b>${env.wind.toFixed(1)} km/h</b></div><div>HUMIDITY: <b>${hum} %</b></div><div>PRESSURE: <b>${pres} mBar</b></div>${env.rain > 0 ? `<div class="tvrain">RAIN: <b>${env.rain.toFixed(1)} mm</b></div>` : ''}`;
}

// ---------- wiring ----------
const tvOn = kind => DK.view === 'live' && DK.bdes === '2' && (kind === 'race' || kind === 'quali');
deskLive = (function (prev) { return function (kind) {
  if (tvOn(kind)) return deskTV(kind);
  const h = prev.apply(this, arguments);
  return DK.view === 'live' && (kind === 'race' || kind === 'quali') ? h.replace('<div class="dk-btns">', '<div class="dk-btns"><button data-a="tvdes" data-v="2">📺 TV Timing</button>') : h;
}; })(deskLive);
dkUpdate = (function (prev) { return function () {
  const kind = dkStage();
  if (!tvOn(kind) || !document.querySelector('.dk.tv')) return prev.apply(this, arguments);
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  dkCollect(kind, S);
  const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
  const sig = (RACE && RACE.started ? 1 : 0) + ':' + PAUSED + ':' + SPEED + ':' + (LIGHTS ? LIGHTS.phase : '');
  if (DK.rsig !== sig || !document.querySelector('#rctl .spd, #rctl .dk-go')) { DK.rsig = sig; const rc = document.getElementById('rctl'); if (rc) rc.innerHTML = dkSpd(); }
  const B = kind === 'race' ? tvRace() : tvQuali(S);
  set('tvtab', B.tab); set('tvsec', B.sec);
  const ld = kind === 'race' ? RACE.order()[0] : null;
  set('tvsess', kind === 'race' ? `Lap ${Math.min(RACE.laps, ld.laps + (ld.finished || !RACE.started ? 0 : 1))}/${RACE.laps}` : `${esc(S.label)} / ${fmtClock(S.clock())}`);
  const [fl] = dkFlagState(kind, S); set('rbanner', /GREEN|CLEAR/i.test(fl) ? '' : `<b class="tvflag">${esc(fl)}</b>`);
  set('tvtyres', `<div>TYRE CHOICE:</div><div>${['S', 'M', 'H', 'I', 'W'].map(t => tvTy(t)).join('')}</div>`);
  set('tvstrip', tvStrip(kind, S)); set('tvwx', tvWx(kind, S));
}; })(dkUpdate);
dkDraw = (function (prev) { return function () {
  const kind = dkStage(); if (!tvOn(kind)) return prev.apply(this, arguments);
  const S = kind === 'race' ? RACE : curQS().live, cv = document.getElementById('tvmap'); if (!S || !cv) return;
  if (!cv._w) dkSize(cv); dkDrawMap(cv, kind, S, true);
}; })(dkDraw);
