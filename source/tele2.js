// ===================== TELEMETRY · DESIGN 2 ("Monitor") =====================
// A dense, all-in-one pit-wall monitor: track & weather, race control, track map, lap-time distribution,
// ranking tower with sectors, circle map, tyre strategy, pit window, team radio, race trace, pit stops, battle insight.
DK.tdes = (() => { try { return localStorage.getItem('pw_tdes3') || '3'; } catch (e) { return '3'; } })();
const t2Save = v => { DK.tdes = v; try { localStorage.setItem('pw_tdes3', v); } catch (e) { } };

// pit stop log (stationary time, tyres, total time in the pit lane)
hxChain('raceInit', race => { race.t2pits = []; race.cars.forEach(c => { c._t2ty = c.tyre; }); });
hxChain('onPit', (race, c, comp, svc) => { (race.t2pits = race.t2pits || []).push({ c, lap: c.laps, svc, from: c._t2ty || '?', to: comp, total: c.pitT + 1.5 }); c._t2ty = comp; });

const t2Ty = (ty, sm) => ty ? `<i class="t2ty t2ty-${ty}${sm ? ' sm' : ''}">${ty}</i>` : '';
const t2Code = c => `<span class="t2code" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${esc(c.d.code)}</span>`;
const t2Clock = s => { s = Math.max(0, s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${x.toFixed(3).padStart(6, '0')}`; };
const t2Ref = ord => ord.find(c => c.fav) || ord.find(c => c.player) || ord[0];
function t2PitLoss() { const p = (typeof simC === 'function' ? simC('pitLoss') : 21) * (WK.track.pit || 21) / 21 + 2.6; return { g: p, sc: p * 0.55 + 1.2, vsc: p * 0.65 + 1 }; }

// ---------- page ----------
function deskTele2(kind) {
  const t = WK.track, race = kind === 'race';
  const P = (id, title, extra = '', cls = '') => `<section class="t2p ${cls}" id="t2s-${id}"><div class="t2h"><b>${title}</b>${extra}</div><div class="t2b" id="t2-${id}"></div></section>`;
  return `<div class="dk t2" id="dk">
  <div class="t2grid">
    <div class="t2col t2l">
      <section class="t2p t2tw"><div class="t2h"><b>Track &amp; Weather</b></div><div class="t2b" id="t2-tw"></div></section>
      ${P('rc', 'Race Control Messages', '', 't2rc')}
      <div class="t2pair">
        <section class="t2p t2map"><div class="t2h"><b>Track Map</b><span class="dk-flagst sm" id="dkflag"></span></div><div class="t2b t2mapb"><canvas id="cv"></canvas></div></section>
        ${P('dist', race ? 'Lap Time Distrib.' : 'Best Lap Distrib.', '', 't2dist')}
      </div>
    </div>
    <div class="t2col t2m">
      ${P('tower', 'Ranking Tower', '', 't2tower')}
      <div class="t2pair">
        <section class="t2p t2circ"><div class="t2h"><b>Circle Map</b></div><div class="t2b t2circb"><canvas id="t2circ"></canvas></div></section>
        ${P('strat', race ? 'Tyre Strategy' : 'Runs', '', 't2strat')}
      </div>
      ${P('pw', race ? 'Pit Window' : 'Session', '', 't2pw')}
    </div>
    <div class="t2col t2r">
      ${P('radio', 'Team Radio', '', 't2radio')}
      ${P('trace', race ? 'Race Trace' : 'Lap Trace', '', 't2trace')}
      ${P('pits', race ? 'Pit Stops' : 'Fastest Laps', '', 't2pits')}
      ${P('battle', 'Battle Insight', '', 't2battle')}
    </div>
  </div>
  <div class="t2bar">
    <button data-a="dkview" data-v="live">‹ Broadcast</button>
    <span class="t2tabs"><b class="on">Monitor</b><button data-a="dkview" data-v="tele" data-force="1">Telemetry 1</button></span>
    <span class="dk-spd" id="rctl">${dkSpd()}</span>
    <span class="t2prog"><i id="t2prog"></i></span><b id="t2clk"></b>
    <span class="dk-mut">${G.year} ${esc(t.short)} · ${race ? (RACE.sprint ? 'Sprint' : 'Race') : esc(curQS().live.label)}</span><kbd>T</kbd>
  </div></div>`;
}

// ---------- panels ----------
function t2TW(kind, S, ord) {
  const race = kind === 'race', leader = ord[0], prog = (race ? RACE.t : S.t) / 3000, env = dkEnv(S.wet || 0, prog), r = seeded(WK.track.id + G.year + WK.round);
  const hum = Math.round(35 + r() * 30 + (S.wet || 0) * 45), pres = Math.round(WK.track.alt ? 760 - WK.track.alt / 11 : 1013 - r() * 25 - (S.wet || 0) * 8);
  const [fl, fc] = dkFlagState(kind, S), wet = env.rain > 0;
  const lap = race ? Math.min(RACE.laps, leader.laps + (leader.finished ? 0 : RACE.started ? 1 : 0)) : 0;
  return `<div class="t2tw1"><b class="t2nm">${esc(WK.track.name)}</b><b class="t2clock">${race ? t2Clock(RACE.t) : fmtClock(S.clock())}</b>
    <span>${race ? `Lap ${lap}/${RACE.laps} <span class="dk-mut">(${RACE.laps - lap} left)</span>` : esc(S.label)}</span><span class="t2flag ${fc}">${fl === 'GREEN' || /CLEAR|GREEN/i.test(fl) ? 'Track Clear' : esc(fl)}</span></div>
    <div class="t2tw2"><span>Air <b>${env.air.toFixed(1)}°C</b></span><span>Track <b>${env.track.toFixed(1)}°C</b></span><span>Humidity <b>${hum}%</b></span><span>Pressure <b>${pres}mb</b></span><span>Wind <b>${(env.wind / 3.6).toFixed(1)}m/s ${dkCompass(env.dir).replace(/[a-z-]/g, '')}</b></span><span class="t2wet ${wet ? 'w' : ''}">${wet ? `Wet ${env.rain.toFixed(1)}mm` : 'Dry'}</span></div>`;
}
function t2RcType(s) {
  if (/penalt|stewards|disqualif/i.test(s)) return ['Penalty', '#2d6cdf'];
  if (/safety car|vsc|virtual/i.test(s)) return ['SC', '#f39c12'];
  if (/red flag|stopped|restart|chequered|green flag|yellow/i.test(s)) return ['Flag', /red/i.test(s) ? '#e10600' : /restart|green/i.test(s) ? '#1f9d55' : '#c9a400'];
  if (/out:|crash|collid|contact|spin|accident|puncture|\blocks? up/i.test(s)) return ['Incident', '#c0392b'];
  return ['Other', '#3b4252'];
}
function t2RC() {
  const L = (DK.ev || []).filter(e => e.cat === 'inc' || e.cat === 'info').slice(0, 40);
  if (!L.length) return '<div class="t2empty">No messages yet</div>';
  return `<table class="t2t t2rct"><thead><tr><th></th><th>Lap</th><th>Type</th><th class="l">Message</th></tr></thead><tbody>${L.map((e, i) => { const [ty, col] = t2RcType(e.s);
    return `<tr><td class="dim">${L.length - i}</td><td>${esc(String(e.lab).replace(/^L/, ''))}</td><td><span class="t2tag" style="background:${col}">${ty}</span></td><td class="l">${esc(e.s.toUpperCase())}</td></tr>`; }).join('')}</tbody></table>`;
}
function t2Dist(kind, S, ord) {
  const cars = ord.filter(c => c.best != null);
  if (!cars.length) return '<div class="t2empty">Waiting for lap times</div>';
  const b0 = Math.min(...cars.map(c => c.best)), span = 3, H = 100;
  let y = -99; const rows = cars.slice().sort((a, b) => a.best - b.best).map(c => { let top = Math.min(1, (c.best - b0) / span) * H; top = Math.max(top, y + 2.2); y = top; return { c, top }; });
  const grid = [...Array(16)].map((_, i) => `<div class="t2dg" style="top:${i * 0.2 / span * H}%"><span>${i ? '+' + (i * 0.2).toFixed(1) : ''}</span></div>`).join('');
  return `<div class="t2dtop">${dkT(b0)}</div><div class="t2dbox">${grid}${rows.map(({ c, top }) => `<div class="t2dr" style="top:${top}%"><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><span>${c.best === b0 ? '' : '+' + (c.best - b0).toFixed(3)}</span>${kind === 'race' ? t2Ty(c.tyre, 1) : ''}</div>`).join('')}</div>`;
}
function t2Tower(kind, S, ord) {
  const race = kind === 'race', leader = ord[0], SB = S._bs || [], fast = race ? RACE.fastest : S.best;
  const secSt = (c, i) => { let v = race ? (c._cs && c._cs[i] != null ? c._cs[i] : c._ls ? c._ls[i] : null) : (c._ls ? c._ls[i] : null), cur = race && c._cs && c._cs[i] != null;
    if (v == null) return [null, 'dim', cur];
    return [v, SB[i] != null && Math.abs(v - SB[i]) < 1e-6 ? 'pu' : c._bs && Math.abs(v - c._bs[i]) < 1e-6 ? 'gr' : 'ye', cur]; };
  const lts = race ? Object.fromEntries(ord.map(c => [c.d.id, dkLapTimes(c)])) : {};
  const form = c => { const l = (lts[c.d.id] || []).slice(-5).filter(Boolean); return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null; };
  const forms = ord.map(form).filter(Boolean).sort((a, b) => a - b), med = forms[Math.floor(forms.length / 2)];
  const rows = ord.map((c, i) => {
    const gain = race ? c.grid - (i + 1) : 0, sp = Math.round(dkSpeed(c, kind, S) || 0);
    DK.vmax = DK.vmax || {}; DK.vmax[c.d.id] = Math.max(DK.vmax[c.d.id] || 0, sp);
    const secs = [0, 1, 2].map(k => secSt(c, k));
    const mini = secs.map(([v, cls, cur], k) => `<span class="t2ms ${cls}${cur ? '' : ' old'}">${'<i></i>'.repeat(6)}</span>`).join('');
    let gl, ga, trend = '—', tcls = '';
    if (race) {
      gl = c.out ? 'OUT' : i === 0 ? '0.000s' : gapSeconds(c, leader).toFixed(3) + 's';
      const p = ord[i - 1]; ga = i === 0 || c.out ? '—' : '+' + Math.max(0, (p.dist - c.dist) / (RACE.L / c.curLT)).toFixed(3) + 's';
      const n = c.laps; if (i > 0 && n >= 2 && p.cross[n] != null && p.cross[n - 1] != null && c.cross[n] != null && c.cross[n - 1] != null) { const d = (c.cross[n] - p.cross[n]) - (c.cross[n - 1] - p.cross[n - 1]); trend = `${d < 0 ? '▲' : '▼'}${Math.abs(d).toFixed(2)}`; tcls = d < 0 ? 'g' : 'r'; }
    } else { gl = c.best == null ? '—' : i === 0 ? 'POLE' : '+' + (c.best - leader.best).toFixed(3); const p = ord[i - 1]; ga = c.best == null || i === 0 || p.best == null ? '—' : '+' + (c.best - p.best).toFixed(3); }
    const last = race ? c.lastLap : c.last, delta = c.best != null && fast ? c.best - fast.t : null;
    const f = race ? form(c) : null, fp = f && med ? (f / med - 1) * 100 : null;
    const gaBg = race && i > 0 && tcls === 'g' && parseFloat(ga.slice(1)) < 1 ? ' t2bgg' : '';
    return `<tr class="${c.player || c.fav ? 'me' : ''} ${c.out ? 'out' : ''}" data-a="follow" data-v="${c.d.id}">
      <td class="t2pos">${i + 1}</td><td>${t2Code(c)}</td><td class="${gain > 0 ? 'g' : gain < 0 ? 'r' : 'dim'}">${gain > 0 ? '+' + gain : gain < 0 ? gain : '-'}</td>
      <td>${t2Ty(race ? c.tyre : (S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S'))}</td><td>${race ? c.age : c.laps}</td><td>${race ? c.stops : '-'}</td>
      ${secs.map(([v, cls, cur]) => `<td class="t2sec ${v == null ? 'dim' : cls}${cur ? ' cur' : ''}">${v == null ? '' : v.toFixed(3)}</td>`).join('')}
      <td>${dkT(last)}</td><td class="${fast && fast.c === c ? 't2pub' : ''}">${dkT(c.best)}</td>
      <td class="${delta == null ? 'dim' : delta < 0.0005 ? 'g' : delta > 2 ? 't2bgo' : ''}">${delta == null ? '' : delta < 0.0005 ? '0.000' : '+' + delta.toFixed(3)}</td>
      <td>${gl}</td><td class="${gaBg}">${ga}</td><td class="${tcls}">${trend}</td>
      <td class="${fp == null ? 'dim' : fp > 5 ? 't2bgr' : fp < 0 ? 'g' : ''}">${fp == null ? '—' : (fp >= 0 ? '+' : '') + fp.toFixed(1) + '%'}</td><td>${sp || 0}</td><td class="t2mini">${mini}</td></tr>`;
  }).join('');
  return `<table class="t2t t2tw-t"><thead><tr><th>P</th><th>Driver</th><th>+/-</th><th>Tyre</th><th>${race ? 'Age' : 'Laps'}</th><th>Pit</th><th>S1</th><th>S2</th><th>S3</th><th>Last lap</th><th>Best lap</th><th>Delta</th><th>${race ? 'Gap to leader' : 'Gap to pole'}</th><th>Gap ahead</th><th>Trend</th><th title="Average of the last 5 laps vs the field median">5L%</th><th>SPD</th><th>Mini sectors</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function t2Strat(kind, S, ord) {
  if (kind !== 'race') return `<div class="t2empty">${S.cars.filter(c => c.laps).map(c => `${esc(c.d.code)} ${c.laps}`).join(' · ') || 'No runs yet'}</div>`;
  const N = RACE.laps, now = Math.min(N, RACE.leaderLap + 1);
  return `<div class="t2st">${ord.map(c => { const st = c.stints || [{ tyre: c.tyre, from: 0 }], end = c.out ? c.dnfLap : Math.min(N, c.laps + 1);
    return `<div class="t2sr"><span class="t2stc" style="--tc:${c.t.color}">${esc(c.d.code)}</span><div class="t2sbar">${st.map((s, k) => { const to = st[k + 1] ? st[k + 1].from : end, w = Math.max(0, to - s.from);
      return w ? `<i class="t2seg t2ty-${s.tyre}" style="left:${s.from / N * 100}%;width:${w / N * 100}%">${w / N > 0.06 ? s.tyre : ''}</i>` : ''; }).join('')}</div></div>`; }).join('')}
    <div class="t2now" style="left:calc(46px + (100% - 46px) * ${now / N})"><span>L${now}</span></div></div>`;
}
function t2PitWin(kind, S, ord) {
  if (kind !== 'race') { const left = S.clock ? S.clock() : 0; return `<div class="t2empty">${esc(S.label)} · ${fmtClock(left)} · ${S.cars.filter(c => c.phase === 'flying').length} on a flying lap</div>`; }
  const ref = t2Ref(ord), pl = t2PitLoss(), loss = RACE.sc ? pl.sc : RACE.vsc ? pl.vsc : pl.g, R = 30;
  const rel = c => c === ref ? 0 : gapSeconds(ref, ord[0]) - gapSeconds(c, ord[0]); // + = ahead of the reference car
  const on = ord.filter(c => !c.out), far = on.filter(c => Math.abs(rel(c)) > R);
  const x = v => 50 - v / R * 47; // % from the left (+30 on the left, −30 on the right)
  const dots = on.filter(c => Math.abs(rel(c)) <= R).map((c, k) => { const v = rel(c); return `<div class="t2pd" style="left:${x(v)}%;--tc:${c.t.color}"><span class="t2pl" style="top:${k % 2 ? 4 : 22}px">${esc(c.d.code)}</span><i class="${c === ref ? 'ref' : ''}"></i></div>`; }).join('');
  const ticks = [30, 25, 20, 15, 10, 5, 0, -5, -10, -15, -20, -25, -30].map(v => `<span style="left:${x(v)}%">${v > 0 ? '+' + v : v}</span>`).join('');
  return `<div class="t2pwh"><span>Pit loss ${pl.g.toFixed(1)} / ${pl.sc.toFixed(1)} / ${pl.vsc.toFixed(1)} s (green / SC / VSC) · ref ${esc(ref.d.code)} · ${ref.stops} stop${ref.stops === 1 ? '' : 's'}</span>${far.length ? `<span>◂ beyond ±${R} s: ${far.map(c => esc(c.d.code)).join(' ')}</span>` : ''}</div>
    <div class="t2pwb"><div class="t2band" style="left:${x(-loss + 2.5)}%;width:${(5 / R * 47).toFixed(2)}%"></div><div class="t2band2" style="left:${x(-loss + 6)}%;width:${(12 / R * 47).toFixed(2)}%"></div><div class="t2axis"></div>${dots}<div class="t2tick">${ticks}</div></div>`;
}
function t2Radio(kind) {
  const L = kind === 'race' ? (RACE.radio || []).concat(RACE.t2radio || []).sort((a, b) => b.t - a.t).slice(0, 30) : [];
  if (!L.length) return '<div class="t2empty">No team radio yet</div>';
  return L.map(r => `<div class="t2rr"><span class="dim">L${r.lap || 0}</span><span class="dim">${t2Clock(r.t).slice(0, 8)}</span><span class="t2dc" style="--tc:${r.c.t.color}">${esc(r.c.d.code)}</span><span class="t2play">▶</span><span>${esc(r.txt)}</span></div>`).join('');
}
function t2Trace(kind, S, ord) {
  if (kind !== 'race') return '<div class="t2empty">Race only</div>';
  const n = RACE.leaderLap; if (DK.t2tk === n + ':' + ord.length && DK.t2tc) return DK.t2tc;
  const N = Math.max(2, RACE.laps), cars = RACE.cars;
  const lead = []; for (let k = 1; k <= n; k++) { let m = Infinity; cars.forEach(c => { if (c.cross[k] != null && c.cross[k] < m) m = c.cross[k]; }); lead[k] = m; }
  const gaps = cars.map(c => { const g = []; for (let k = 1; k <= n; k++) if (c.cross[k] != null && isFinite(lead[k])) g.push([k, c.cross[k] - lead[k]]); return { c, g }; }).filter(o => o.g.length);
  const maxG = Math.min(120, Math.max(20, ...gaps.map(o => Math.max(...o.g.map(p => p[1]))))), W = 400, H = 170;
  const X = k => 26 + (k - 1) / (N - 1) * (W - 70), Y = v => 6 + Math.min(v, maxG) / maxG * (H - 22);
  const lines = gaps.map(({ c, g }) => `<polyline fill="none" stroke="${c.t.color}" stroke-width="${c.fav || c.player ? 2 : 1}" opacity="${c.out ? 0.35 : 0.9}" points="${g.map(([k, v]) => X(k).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/>`).join('');
  const labs = ord.slice(0, 22).map((c, i) => `<text x="${W - 40}" y="${10 + i * 7}" fill="${c.t.color}" font-size="7">${esc(c.d.code)}</text>`).join('');
  const yt = [0, 20, 40, 60, 80, 100, 120].filter(v => v <= maxG).map(v => `<text x="2" y="${Y(v) + 3}" font-size="7" fill="#8a94a6">${v ? '+' + v + 's' : 'LDR'}</text><line x1="24" x2="${W - 44}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ffffff10"/>`).join('');
  const xt = [1, ...[10, 20, 30, 40, 50, 60, 70].filter(k => k < N), N].map(k => `<text x="${X(k)}" y="${H - 2}" font-size="7" fill="#8a94a6" text-anchor="middle">L${k}</text>`).join('');
  DK.t2tk = n + ':' + ord.length; DK.t2tc = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="t2svg">${yt}${xt}${lines}${labs}</svg>`;
  return DK.t2tc;
}
function t2Pits(kind, S, ord) {
  if (kind !== 'race') { const L = S.cars.filter(c => c.best != null).sort((a, b) => a.best - b.best).slice(0, 10); return `<table class="t2t"><thead><tr><th>#</th><th class="l">Driver</th><th>Best</th><th>Laps</th></tr></thead><tbody>${L.map((c, i) => `<tr><td>${i + 1}</td><td class="l">${t2Code(c)}</td><td>${dkT(c.best)}</td><td>${c.laps}</td></tr>`).join('')}</tbody></table>`; }
  const L = (RACE.t2pits || []).slice().sort((a, b) => a.total - b.total).slice(0, 12);
  if (!L.length) return '<div class="t2empty">No pit stops yet</div>';
  const best = L[0].total;
  return `<table class="t2t"><thead><tr><th>#</th><th class="l">Driver</th><th>Lap</th><th>Stationary</th><th>Tyres</th><th>Pit lane</th></tr></thead><tbody>${L.map((p, i) => `<tr><td>${i + 1}</td><td class="l"><span class="t2dc" style="--tc:${p.c.t.color}">${esc(p.c.d.code)}</span></td><td>L${p.lap}</td><td>≈${p.svc.toFixed(1)}s</td><td>${t2Ty(p.from, 1)} → ${t2Ty(p.to, 1)}</td><td class="${p.total === best ? 'pu' : ''}">${p.total.toFixed(3)}s</td></tr>`).join('')}</tbody></table>`;
}
function t2Battle(kind, S, ord) {
  if (kind !== 'race') return '<div class="t2empty">Race only</div>';
  const run = ord.filter(c => !c.out && !c.finished), pairs = [];
  for (let i = 1; i < run.length; i++) { const a = run[i - 1], c = run[i], gap = (a.dist - c.dist) / (RACE.L / c.curLT); if (gap >= 0 && gap < 3.5 && Math.floor(a.dist / RACE.L) - Math.floor(c.dist / RACE.L) <= 1) pairs.push({ c, a, gap }); }
  if (!pairs.length) return '<div class="t2empty">No close battles</div>';
  return `<table class="t2t"><thead><tr><th>Attacker</th><th>Ahead</th><th>Gap</th><th>Status</th><th title="Speed-trap difference">Speed</th><th>Tyres</th><th title="Estimated lap the gap is closed">Catch</th><th title="Chance of a pass within the next lap">OT%</th></tr></thead><tbody>${pairs.slice(0, 12).map(({ c, a, gap }) => {
    const rate = (a.lastLap && c.lastLap) ? a.lastLap - c.lastLap : (a.curLT - c.curLT);
    const st = gap < 1 && c.drsOn ? 'DRS' : gap < 0.5 ? 'Attack' : rate > 0.15 ? (gap < 1.5 ? 'Hunting' : 'Closing') : rate < -0.15 ? 'Dropping' : 'Holding';
    const sd = Math.round((DK.vmax[c.d.id] || 0) - (DK.vmax[a.d.id] || 0)); // speed-trap difference
    const catchL = gap < 1 ? 'Now' : rate > 0.05 ? '≈L' + Math.min(RACE.laps, c.laps + Math.ceil((gap - 0.8) / rate)) : '—';
    // chance of a pass within the next lap: the engine's passing rate × ~4 s spent in the attack zone (only once close enough)
    const k = (0.015 + Math.max(0, rate) * 0.35) * (0.15 + WK.track.ot * 1.6) * (c.d.craft / a.d.craft) * (c.drsOn ? 1.25 : 1);
    const ot = Math.round((gap < 1 ? 1 - Math.exp(-k * 4) : rate > 0.05 && (gap - 0.8) / rate < 1 ? (1 - Math.exp(-k * 2)) : 0) * 100);
    const ad = c.age - a.age;
    return `<tr><td><span class="t2bt" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${esc(c.d.code)}</span></td><td><span class="t2bt" style="--tc:${a.t.color};--ti:${dkInk(a.t.color)}">${esc(a.d.code)}</span></td><td>${gap.toFixed(3)}</td>
      <td class="${st === 'DRS' || st === 'Attack' ? 'g' : st === 'Hunting' || st === 'Closing' ? 'y' : 'dim'}">${st}</td><td class="${sd > 0 ? 'g' : sd < 0 ? 'r' : ''}">${sd > 0 ? '+' : ''}${sd}</td>
      <td>${t2Ty(c.tyre, 1)} <span class="dim">vs</span> ${t2Ty(a.tyre, 1)}${ad ? ` <span class="${ad > 0 ? 'r' : 'g'}">(${ad > 0 ? '+' : ''}${ad})</span>` : ''}</td><td>${catchL}</td><td>${ot}%</td></tr>`; }).join('')}</tbody></table>`;
}

// ---------- circle map ----------
function t2DrawCircle(cv, kind, S) {
  if (!cv._w) dkSize(cv); const w = cv._w, h = cv._h, x = cv.getContext('2d'); x.setTransform(cv._dpr, 0, 0, cv._dpr, 0, 0); x.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 + 6, R = Math.min(w, h) * 0.34;
  x.strokeStyle = '#5a6577'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = '#2a3140'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
  x.font = '600 10px "JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace'; x.fillStyle = '#cfd6e4'; x.textAlign = 'center';
  [['FIN', 0], ['S1', 1 / 3], ['S2', 2 / 3]].forEach(([l, f]) => { const a = -Math.PI / 2 + f * Math.PI * 2; x.fillText(l, cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22) + 3); x.fillStyle = '#fff'; x.fillRect(cx + Math.cos(a) * R - 1.5, cy + Math.sin(a) * R - 1.5, 3, 3); x.fillStyle = '#cfd6e4'; });
  const race = kind === 'race', L = race ? RACE.L : 1;
  const cars = (race ? RACE.cars.filter(c => !c.out && !c.finished) : S.cars.filter(c => !c.out && c.phase !== 'garage')).map(c => ({ c, f: race ? ((c.dist % L) + L) % L / L : c.frac }));
  cars.sort((a, b) => a.f - b.f);
  let prevA = -9, flip = 0;
  cars.forEach(({ c, f }) => {
    const a = -Math.PI / 2 + f * Math.PI * 2, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R;
    x.fillStyle = c.t.color; x.strokeStyle = '#fff'; x.lineWidth = c.fav || c.player ? 2.5 : 1.2; x.beginPath(); x.arc(px, py, c.fav || c.player ? 7 : 5, 0, Math.PI * 2); x.fill(); x.stroke();
    flip = a - prevA < 0.22 ? flip + 1 : 0; prevA = a;
    const off = R + 18 + (flip % 3) * 14, lx = cx + Math.cos(a) * off, ly = cy + Math.sin(a) * off;
    x.font = '700 9px "JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace'; const tw = x.measureText(c.d.code).width + 8;
    x.fillStyle = c.t.color; x.fillRect(lx - tw / 2, ly - 7, tw, 13); x.fillStyle = dkInk(c.t.color); x.fillText(c.d.code, lx, ly + 3);
  });
  if (race && RACE.sc && RACE.started && !RACE.red) { const lead = RACE.order().find(c => !c.out && !c.finished && !(c.pitT > 0));if (lead && scOnTrack(RACE, lead)) { const f = ((lead.dist + Math.min(90, L * 0.02)) % L + L) % L / L, a = -Math.PI / 2 + f * Math.PI * 2; mapDrawSC(x, cx + Math.cos(a) * R, cy + Math.sin(a) * R, false); } }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff'; x.font = '700 20px "JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace';
  if (race) { const ld = RACE.order()[0]; x.fillText(`Lap ${Math.min(RACE.laps, ld.laps + (ld.finished ? 0 : 1))}/${RACE.laps}`, cx, cy - 2); x.font = '500 13px "JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace'; x.fillStyle = '#cfd6e4'; x.fillText(t2Clock(RACE.t).slice(0, 8), cx, cy + 18); }
  else { x.fillText(S.label, cx, cy - 2); x.font = '500 13px "JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace'; x.fillStyle = '#cfd6e4'; x.fillText(fmtClock(S.clock()), cx, cy + 18); }
}

// ---------- wiring ----------
deskLive = (function (prev) { return function (kind) { if (DK.view === 'tele2') return deskTele2(kind); return prev.apply(this, arguments); }; })(deskLive);
deskTele = (function (prev) { return function () { return prev.apply(this, arguments).replace('<button data-a="dkview" data-v="live">', '<button data-a="dkview" data-v="tele2">DESIGN 2</button><button data-a="dkview" data-v="live">'); }; })(deskTele);
dkUpdate = (function (prev) { return function () {
  if (DK.view !== 'tele2') return prev.apply(this, arguments);
  const kind = dkStage(); if (!kind || kind === 'fp' || !document.getElementById('dk')) return;
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  dkCollect(kind, S);
  const ord = kind === 'race' ? RACE.order() : S.order();
  const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
  const [fl, fc] = dkFlagState(kind, S); const fe = document.getElementById('dkflag'); if (fe) { fe.textContent = fl; fe.className = 'dk-flagst sm ' + fc; }
  const sig = (RACE && RACE.started ? 1 : 0) + ':' + PAUSED + ':' + SPEED + ':' + (LIGHTS ? LIGHTS.phase : '');
  if (DK.rsig !== sig || !document.querySelector('#rctl .spd, #rctl .dk-go')) { DK.rsig = sig; const rc = document.getElementById('rctl'); if (rc) rc.innerHTML = dkSpd(); }
  set('t2-tw', t2TW(kind, S, ord)); set('t2-rc', t2RC()); set('t2-dist', t2Dist(kind, S, ord)); set('t2-tower', t2Tower(kind, S, ord));
  set('t2-strat', t2Strat(kind, S, ord)); set('t2-pw', t2PitWin(kind, S, ord)); set('t2-radio', t2Radio(kind)); set('t2-trace', t2Trace(kind, S, ord));
  set('t2-pits', t2Pits(kind, S, ord)); set('t2-battle', t2Battle(kind, S, ord));
  const pr = document.getElementById('t2prog'); if (pr) pr.style.width = (kind === 'race' ? Math.min(1, RACE.leaderLap / RACE.laps) : Math.min(1, 1 - S.clock() / (S.dur || 1))) * 100 + '%';
  set('t2clk', kind === 'race' ? t2Clock(RACE.t).slice(0, 8) : fmtClock(S.clock()));
}; })(dkUpdate);
dkDraw = (function (prev) { return function () {
  prev.apply(this, arguments);
  if (DK.view !== 'tele2') return; const kind = dkStage(); if (!kind || kind === 'fp') return;
  const S = kind === 'race' ? RACE : curQS().live, cv = document.getElementById('t2circ'); if (S && cv) t2DrawCircle(cv, kind, S);
}; })(dkDraw);
// the telemetry button / T key open the design you used last
A.dkview = (function (prev) { return function (el) {
  const v = el.dataset.v;
  if (v === 'tele' && DK.tdes === '2' && !el.dataset.force) { DK.view = 'tele2'; return render(); }
  if (v === 'tele') t2Save('1'); if (v === 'tele2') t2Save('2');
  return prev.apply(this, arguments);
}; })(A.dkview);
document.addEventListener('keydown', e => {
  if ((e.key !== 't' && e.key !== 'T') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || !document.getElementById('dk')) return;
  if (DK.view === 'tele2') { DK.view = 'live'; } else if (DK.view !== 'tele' && DK.tdes === '2') { DK.view = 'tele2'; } else return;
  e.stopImmediatePropagation(); e.preventDefault(); render();
}, true);
// the red flag from the simulation settings shows on every flag panel
dkFlagState = (function (prev) { return function (kind) { if (kind === 'race' && RACE && RACE.red) return ['RED FLAG', 'red']; return prev.apply(this, arguments); }; })(dkFlagState);

// ---------- team radio for every car (the game only generates radio for your own team) ----------
const T2_RADIO = {
  box: ['Box, box. Box this lap.', 'Box this lap, box this lap.', 'Okay, box now. Confirm.', 'Stay out, stay out… no, box, box!'],
  out: ['Good stop. Now head down, push to the line.', 'Copy. Tyres are cold, careful at turn one.', 'Clean stop, P{pos}. Let\'s go.'],
  wear: ['The tyres are dropping off a cliff here.', 'Rears are gone, I\'m sliding everywhere.', 'How long are we going on these? They\'re finished.', 'I have no grip, mate.'],
  close: ['I\'m right behind him. Give me the deploy.', 'He\'s slow in the last sector, I can get him.', 'DRS is open, I\'m going for it.', 'He\'s defending hard. Can I have more power?'],
  fl: ['Fastest lap! Mega, mate.', 'That\'s purple. Keep it up.', 'Nice. Fastest lap of the race.'],
  chat: ['Gap behind is {gb}. Keep it consistent.', 'Plan A still. Plan A.', 'How are the tyres? — They\'re okay for now.', 'You\'re {ga} behind {ah}. He\'s on older tyres.', 'Lift and coast in turn four if you can.', 'Watch the track limits at the last corner.', 'Strategy is fine, just bring it home.'],
};
function t2Say(race, c, kind, vars) {
  const L = race.t2radio || (race.t2radio = []); if (c._t2last != null && race.t - c._t2last < 90 && kind === 'chat') return;
  c._t2last = race.t;
  let txt = pick(T2_RADIO[kind]); Object.entries(vars || {}).forEach(([k, v]) => { txt = txt.replace('{' + k + '}', v); });
  L.unshift({ t: race.t, lap: race.leaderLap, c, txt }); if (L.length > 60) L.length = 60;
}
hxChain('onPit', (race, c) => { if (race.sprint) return; if (Math.random() < 0.5) t2Say(race, c, 'box'); c._t2out = true; });
hxChain('onLap', (race, c, n) => {
  if (race.sprint || c.out) return;
  const ord = race.order(), i = ord.indexOf(c), a = ord[i - 1], b = ord[i + 1];
  const ga = a ? (a.dist - c.dist) / (race.L / c.curLT) : null, gb = b ? (c.dist - b.dist) / (race.L / b.curLT) : null;
  if (c._t2out) { c._t2out = false; if (Math.random() < 0.5) t2Say(race, c, 'out', { pos: i + 1 }); return; }
  if (c.wear > 0.7 && !c._t2wear) { c._t2wear = true; if (Math.random() < 0.6) t2Say(race, c, 'wear'); return; }
  if (c.wear < 0.3) c._t2wear = false;
  if (race.fastest && race.fastest.c === c && race.fastest.t === c.lastLap && n > 3 && Math.random() < 0.5) { t2Say(race, c, 'fl'); return; }
  if (ga != null && ga < 0.9 && Math.random() < 0.12) { t2Say(race, c, 'close'); return; }
  if (i < 14 && Math.random() < 0.025) t2Say(race, c, 'chat', { gb: gb == null ? '—' : gb.toFixed(1) + ' s', ga: ga == null ? '—' : ga.toFixed(1) + ' s', ah: a ? a.d.code : '—' });
});

// ---------- telemetry maps: turn the circuit so it fills the panel (vertical in a tall panel) ----------
const T2ROT = {};
function t2RotTrack(track, w, h, threeD) {
  const base = track.pts || trackGeometry(track).P.filter((_, i) => i % 8 === 0).map(p => [p[0], p[1]]);
  const key = (track.geoKey || track.id) + '|' + (w / h).toFixed(2) + '|' + (threeD ? 1 : 0);
  if (T2ROT[key]) return T2ROT[key];
  const sq = threeD ? Math.cos(typeof M3_TILT === 'number' ? M3_TILT : 0.9) : 1;
  let best = 0, bs = -1;
  for (let d = 0; d < 180; d += 3) {
    const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    base.forEach(([x, y]) => { const u = (x - 50) * c - (y - 50) * s, v = (x - 50) * s + (y - 50) * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); });
    const sc = Math.min(w / (x1 - x0 || 1), h / ((y1 - y0) * sq || 1)); if (sc > bs * 1.02) { bs = sc; best = d; }
  }
  if (!best || !track.pts && !trackGeometry(track).P) return (T2ROT[key] = track);
  const a = best * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), rot = ([x, y]) => [50 + (x - 50) * c - (y - 50) * s, 50 + (x - 50) * s + (y - 50) * c];
  const pts = track.pts ? track.pts.map(rot) : trackGeometry(track).P.filter((_, i) => i % 4 === 0).map(p => rot([p[0], p[1]]));
  return (T2ROT[key] = Object.assign(Object.create(track), { pts, geoKey: (track.geoKey || track.id) + '@r' + best }));
}
dkDrawMap = (function (prev) { return function (cv, kind, S, mini) {
  const tele = cv && cv._w && ((DK.view === 'tele2' && cv.id === 'cv') || (DK.view === 'tele' && cv.id === 'tgps'));
  if (!tele || !S || !S.track) return prev.apply(this, arguments);
  // the telemetry maps keep their own 2D/3D choice (2D by default: the flat view can stand the circuit upright)
  const keep = MAP3D; MAP3D = DK.tmap3d;
  try {
    const rt = t2RotTrack(S.track, cv._w, cv._h, MAP3D && !mini);
    return prev.call(this, cv, kind, rt === S.track ? S : Object.create(S, { track: { value: rt } }), mini);
  } finally { MAP3D = keep; }
}; })(dkDrawMap);
DK.tmap3d = (() => { try { return localStorage.getItem('pw_tmap3d') === '1'; } catch (e) { return false; } })();
A.map3d = (function (prev) { return function () {
  if (DK.view !== 'tele' && DK.view !== 'tele2') return prev.apply(this, arguments);
  DK.tmap3d = !DK.tmap3d; try { localStorage.setItem('pw_tmap3d', DK.tmap3d ? '1' : '0'); } catch (e) { }
  MAPF._bg = null; const b = document.getElementById('map3dbtn'); if (b) b.textContent = DK.tmap3d ? '2D map' : '3D map';
}; })(A.map3d);
