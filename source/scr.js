// ===================== 5.4.2 SCREENS =====================
// The live session, map wall, telemetry, race result and standings screens. This file replaces the base versions from
// desk.js – desk3.js; everything loaded after it (formats, boards, broadcast, engine) still plugs into the same ids.
//   DK.view: 'live' (map + timing) · 'watch' (map wall) · 'tele' (practice/qualifying desk, or race pace and pit calls)
const S5 = { col: 'gap', rc: 'all', pane: 'pace', nav: false };
try { Object.assign(S5, JSON.parse(localStorage.getItem('cd_s5') || '{}')); S5.nav = false; } catch (e) { }
const s5Save = () => { try { localStorage.setItem('cd_s5', JSON.stringify({ col: S5.col, rc: S5.rc, pane: S5.pane })); } catch (e) { } };
const s5Phone = () => window.innerWidth < 900;
const s5Comp = () => G.year >= 1971;                       // dry compounds are shown from the slick-tyre years on
const s5Ty = t => { const [l, c] = TYRE_LETTER[t] || ['?', '#8B949E']; return `<b style="color:${c}">${l}</b>`; };
const s5Wet = t => t === 'I' || t === 'W';
// surname in capitals, with an initial when two drivers in the session share it
function s5Nm(c, S) {
  if (!S._s5n || S._s5n.n !== S.cars.length) { const m = {}; S.cars.forEach(x => { const k = tvSur(x.d.name); m[k] = (m[k] || 0) + 1; }); Object.defineProperty(S, '_s5n', { value: { n: S.cars.length, m }, configurable: true, writable: true, enumerable: false }); }
  const k = tvSur(c.d.name); return (S._s5n.m[k] > 1 ? c.d.name[0] + '. ' : '') + k;
}
const s5Me = c => c.player || c.fav;
function s5Cls(ord) { let n = 0; const pin = ord.some(c => c.player) ? c => c.player : c => c.fav; const m = new Map(); ord.forEach(c => m.set(c, `${s5Me(c) ? 'me' : ''}${pin(c) && n < 2 ? ' pin' + (++n) : ''} ${c.out ? 'out' : ''}`)); return m; }
const s5Tr = (c, cls) => `<tr class="${cls}" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}" data-a="follow" data-v="${c.d.id}" title="${c.fav ? 'Click to stop following' : 'Click to follow'} ${esc(c.d.name)}">`;
// sector marks: [value, 'p'|'g'|'y'|''] for the lap being driven, else the last lap
function s5Sec(kind, S, c) {
  const SB = S._bs || []; let v = [null, null, null];
  if (kind === 'race') { const cur = c._cs && c._cs.some(x => x != null) ? c._cs : null; v = [0, 1, 2].map(i => cur ? cur[i] : c._ls ? c._ls[i] : null); }
  else { const r = c.phase === 'flying' && dkQRun(S, c); if (r) { r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + r.start.toFixed(1)); v = [0, 1, 2].map(i => c.frac >= (i + 1) / 3 ? r._sp[i] : null); } else if (c._ls && c.phase !== 'out') v = c._ls.slice(); }
  return v.map((x, i) => x == null ? [null, ''] : [x, SB[i] != null && x - SB[i] < 1e-6 ? 'p' : c._bs && c._bs[i] != null && x - c._bs[i] < 1e-6 ? 'g' : 'y']);
}
const s5Bars = L => `<span class="s5s">${L.map(([, k]) => `<i class="${k}"></i>`).join('')}</span>`;
function s5State(kind, c) {
  if (isElimCar(c)) return ['Eliminated', ''];
  if (kind === 'race') return c.out ? ['Out', ''] : c.finished ? ['Finished', ''] : c.pitT > 0 ? ['In pit', 'on'] : c.pitReq ? ['Boxing', 'on'] : ['On track', 'fly'];
  return c.elim || c.out ? ['Out', ''] : c.phase === 'crashed' ? ['Stopped', ''] : c.phase === 'garage' ? ['Garage', ''] : c.phase === 'flying' ? ['Flying', 'fly'] : c.phase === 'out' ? ['Out lap', 'on'] : ['In lap', 'on'];
}
const s5Dot = k => `<span class="s5dot ${k}"></span>`;

// ---------- the bar at the top of every live screen ----------
function s5Title(kind, S) {
  if (kind === 'race') return RACE.sprint ? 'Sprint' : 'Race';
  if (S.h2h) return 'Head To Head'; const n = /(\d)/.exec(S.label || '');
  return S.fp ? (WK.sprint ? 'Practice' : 'Practice ' + (n ? n[1] : '')) : /^SQ/.test(S.label) ? 'Sprint qualifying' : 'Qualifying';
}
function s5Top(kind, view) {
  const S = kind === 'race' ? RACE : curQS().live, gp = dkGpName(G, WK.round, WK.track), race = kind === 'race';
  const nav = [['live', 'Track'], ['tele', 'Telemetry']].map(([v, n]) => `<button class="${view === v || (v === 'live' && view === 'watch') ? 'on' : ''}" data-a="dkview" data-v="${v}">${n}</button>`).join('');
  return `<header class="s5-top"><div class="s5-h"><h1><span class="s5w">${esc(gp)}</span><span class="s5n">${esc(gp.replace(/ Grand Prix/i, ' GP'))}</span> // ${esc(s5Title(kind, S))}</h1>
    <div class="s5-clk"><div><b id="dksess"></b><small id="dkclk"></small></div><i><em id="s5pg"></em></i></div></div>
    <div class="s5-ctl"><span class="dk-spd" id="rctl">${dkSpd()}</span></div>
    <nav class="s5-nav">${nav}<button data-a="dkmodal" data-v="weather">Weather</button><button data-a="s5nav" class="${S5.nav ? 'on' : ''}">More</button></nav>
    <div class="dk-btns ${S5.nav ? 'open' : ''}">${view === 'tele' ? '<button data-a="dkview" data-v="live">Track view</button>' : '<button data-a="dkview" data-v="tele">Telemetry</button>'}${view === 'live' ? '<button data-a="dkview" data-v="watch">Map wall</button>' : view === 'watch' ? '<button data-a="dkview" data-v="live">Track view</button>' : ''}<button data-a="dkmodal" data-v="${race ? 'gps' : 'trap'}">${race ? 'GPS data' : 'Speed trap'}</button><button data-a="dkmodal" data-v="weather">Weather</button><i class="wxe"></i>${musShown() ? `<button data-a="s5mus">Music ${MUS.on ? 'on' : 'off'}</button>` : ''}<button class="ico" data-a="dkmodal" data-v="settings" title="Settings" aria-label="Settings">⚙</button></div></header>`;
}
const s5Flag = right => `<div class="dk-bar s5f"><span class="dk-flagst" id="dkflag"></span><span class="sp"></span><span id="s5note">${right || ''}</span></div>`;
const s5RC = () => `<section class="s5-rc p3p dk-p3"><div class="s5-hd"><h2>Race control</h2><span class="s5-seg">${[['all', 'All'], ['flag', 'Flags'], ['stw', 'Stewards'], ['lap', 'Lap times'], ['pen', 'Penalties']].map(([k, v]) => `<button class="${S5.rc === k ? 'on' : ''}" data-a="s5rc" data-v="${k}">${v}</button>`).join('')}</span></div><div class="p3b" id="p3-rc"></div></section>`;
const S5_RC = { flag: /^(GRN|YEL|SC|VSC|RED|CHQ|BLU)$/, stw: /^STW$/, lap: /^FL$/ };
function s5Feed(kind, S) {
  if (S5.rc === 'pen') return p3Pen(S);
  const f = S5_RC[S5.rc]; if (!f) return p3Feed(kind, S);
  const L = (S.p3rc || []).filter(e => f.test(e.tag)); return L.length ? p3Feed(kind, { p3rc: L, tOff: S.tOff }) : '<div class="p3empty">Nothing here yet</div>';
}
const s5Lights = kind => kind === 'race' ? `<div class="gantry dk-gantry ${RACE.started && !(LIGHTS && LIGHTS.phase === 'out') ? 'gone' : ''}" id="gantry">${[0, 1, 2, 3, 4].map(() => '<div class="glamp"><i></i><i></i></div>').join('')}</div><div class="lomsg" id="lomsg"></div>` : '';
const s5Banner = () => `<div id="rbanner" class="${raceBanner ? 'banner' : ''}">${raceBanner ? esc(raceBanner) : ''}</div>`;
const s5Wx = () => '<div class="s5-wx" id="s5wx"></div>';

// ---------- live screen and map wall ----------
function deskLive(kind) {
  const t = WK.track, S = kind === 'race' ? RACE : curQS().live;
  if (DK.view === 'tele') return deskTele(kind);
  const h2 = kind !== 'race' && S && S.h2h; if (h2 && !/^h2/.test(DK.tab)) DK.tab = 'h2match'; if (!h2 && /^(h2|se)/.test(DK.tab)) DK.tab = 'order';
  if (DK.view === 'watch') return s5Watch(kind, S);
  const tabs = kind === 'race' ? [['order', 'Order'], ['sectors', 'Sectors'], ['tyres', 'Tyres']].concat(simC('e3Pred') && !RACE.th ? [['pred', 'Predictions']] : []) : h2 ? [['h2match', 'Match'], ['h2brk', 'Bracket'], ['h2res', 'Results']] : [['order', 'Order'], ['sectors', 'Sectors'], ['tyres', 'Runs']];
  const cols = kind === 'race' ? [['gap', 'Gap'], ['best', 'Interval'], ['team', 'Team']] : [['gap', 'Gap'], ['best', 'Best'], ['team', 'Team']];
  const mine = kind === 'race' && myEntries().length;
  return `<div class="dk s5 s5-live" id="dk">${s5Top(kind, 'live')}
  <div class="s5-grid">
    <section class="dk-map">${s5Flag()}
      <div class="dk-mapbox"><canvas id="cv"></canvas>
        <div class="dk-maptitle"><b>${esc(t.name || t.short)}</b><small>${t.km.toFixed(3)} km, ${dkTurns(t)} turns</small></div>
        <button class="s5-full" data-a="dkview" data-v="watch">Full screen</button>
        ${s5Lights(kind)}${s5Wx()}${s5Banner()}</div></section>
    <div class="s5-col">
    <section class="dk-order"><div class="dk-tabs">${tabs.map(([k, v]) => `<button class="${DK.tab === k ? 'on' : ''}" data-a="dktab" data-v="${k}">${v}</button>`).join('')}<span class="s5-cols">${cols.map(([k, v]) => `<button class="${S5.col === k ? 'on' : ''}" data-a="s5col" data-v="${k}">${v}</button>`).join('')}</span></div><div class="dk-table" id="dktable"></div></section>
    ${mine ? '<section class="s5-wall"><div class="s5-hd"><h2>Pit wall</h2><span id="s5ord" class="s5or"></span></div><div id="dkwall" class="dk-wallb"></div></section>' : '<section class="s5-fol" id="s5fol" hidden></section>'}
    ${s5RC()}</div>
  </div></div>`;
}
function s5Watch(kind, S) {
  const t = WK.track;
  return `<div class="dk s5 s5-watch" id="dk">${s5Top(kind, 'watch')}
  <div class="s5-wmap dk-mapbox"><canvas id="cv"></canvas>${s5Lights(kind)}${s5Banner()}</div>
  <div class="s5-wl"><section class="dk-order">${s5Flag()}<div class="dk-table" id="dktable"></div></section></div>
  <div class="s5-wr">${s5RC()}<section class="s5-wi"><div class="s5-hd"><h2>${esc(t.short)}, ${t.km.toFixed(3)} km</h2></div>${s5Wx()}</section></div>
  <button class="s5-exit" data-a="dkview" data-v="live">Exit</button>
  <section class="s5-wb" id="s5bar" hidden></section></div>`;
}

// ---------- order table ----------
const _s5_order0 = dkOrderTable;
dkOrderTable = function (kind, S, ord) {
  const watch = DK.view === 'watch';
  if (kind !== 'race' && S.h2h) return _s5_order0.apply(this, arguments);
  if (!watch && (DK.tab === 'tyres' || DK.tab === 'sectors')) return _s5_order0.apply(this, arguments);
  const lead = ord[0], cls = s5Cls(ord), race = kind === 'race', comp = s5Comp();
  const gapL = (c, i) => {
    if (race) {
      if (isElimCar(c)) return 'ELIM'; if (c.out) return 'OUT';
      if (RACE.red && !c.finished) return RACE.red.phase === 'form' ? 'GRID P' + (i + 1) : c.rfIn ? 'PIT LANE' : 'TO PITS';
      if (i === 0) return 'Leader'; if (c.pitT > 0) return 'PIT';
      return lead.dist - c.dist > RACE.L && lead.laps - c.laps >= 1 ? '+' + Math.floor((lead.dist - c.dist) / RACE.L) + ' lap' : '+' + gapSeconds(c, lead).toFixed(1);
    }
    if (S.cu) return i === 0 ? 'Leader' : cuInt(ord, i, S);
    return c.best == null ? 'No time' : i === 0 ? 'Leader' : '+' + (c.best - lead.best).toFixed(3);
  };
  const intL = (c, i) => { if (!race || i === 0 || c.out || c.finished || c.pitT > 0) return ''; const p = ord[i - 1]; return p.dist - c.dist > RACE.L ? '+1 lap' : '+' + Math.max(0.1, (p.dist - c.dist) / (RACE.L / c.curLT)).toFixed(1); };
  const nmTd = (c, extra = '') => `<td class="l">${extra}<span class="s5nm">${esc(s5Nm(c, S))}</span>${s5Dot(s5State(kind, c)[1])}</td>`;
  const cut = !race && S.cut ? ord.length - S.cut : null, best = race ? RACE.fastest : S.best;
  if (watch) return `<table class="dkt s5t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="n">Gap</th></tr></thead><tbody>${ord.map((c, i) => `${s5Tr(c, `${cls.get(c)} ${cut != null && i >= cut ? 'elim' : ''} ${cut === i ? 'cut' : ''}`)}<td>${i + 1}</td>${nmTd(c)}${!race && i === 0 && c.best != null && !S.cu ? `<td class="n w p">${dkT(c.best)}</td>` : `<td class="n gp">${gapL(c, i)}</td>`}</tr>`).join('')}</tbody></table>`;
  if (race) {
    const gapBtn = `<button class="dkgap" data-a="dkgap" title="Switch between the gap to the leader and to the car ahead">Gap</button>`;
    return `<table class="dkt s5t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l c-team">Team</th><th class="n c-gap">${gapBtn}</th><th class="n c-best">Int</th><th class="n">Last</th><th class="c-sec">Sector</th><th class="c-ty">Tyre</th><th class="n">Wear</th><th class="n c-laps">Fuel</th><th class="n c-laps">Stops</th></tr></thead><tbody>${ord.map((c, i) => {
      const mv = c.grid - (i + 1), wear = Math.round((c.wear || 0) * 100), fl = best && best.c === c && c.lastLap != null && Math.abs(c.lastLap - best.t) < 1e-6, pb = c.best != null && c.lastLap != null && Math.abs(c.lastLap - c.best) < 1e-6 && c.laps > 1;
      return `${s5Tr(c, cls.get(c))}<td>${i + 1}</td>${nmTd(c, `<span class="dkmv">${mv > 0 ? '▲' : mv < 0 ? '▼' : ''}</span>`)}<td class="l c-team">${esc(c.t.name)}</td><td class="n gp c-gap">${gapL(c, i)}</td><td class="n gp c-best">${intL(c, i)}</td><td class="n ${fl ? 'w p' : pb ? 'w g' : ''}">${c.lastLap == null ? '' : dkT(c.lastLap)}</td><td class="w c-sec">${c.out ? '' : s5Bars(s5Sec(kind, S, c))}</td><td class="w c-ty">${c.out ? '' : (comp || s5Wet(c.tyre) ? s5Ty(c.tyre) + ' ' : '') + `<small>${c.age}</small>`}</td><td class="n w ${wear >= 70 ? 'r' : wear >= 55 ? 'y' : ''}">${c.out ? '' : wear + '%'}</td><td class="n c-laps">${c.out ? '' : dkFuel(c, RACE).toFixed(0)}</td><td class="n c-laps">${c.stops}</td></tr>`; }).join('')}</tbody></table>`;
  }
  return `<table class="dkt s5t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l c-team">Team</th><th class="l c-state">State</th><th class="c-sec">Sector</th>${comp ? '<th class="c-ty">Tyre</th>' : ''}<th class="n c-best">Best</th><th class="n c-gap">Gap</th><th class="n">Last</th><th class="n c-laps">Laps</th></tr></thead><tbody>${ord.map((c, i) => {
    const pole = S.best && S.best.c === c && !S.cu, pb = c.last != null && c.best != null && Math.abs(c.last - c.best) < 1e-6 && c.laps > 1, ty = S.fp && c.tyre ? c.tyre : S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S';
    return `${s5Tr(c, `${cls.get(c)} ${cut != null && i >= cut ? 'elim' : ''} ${cut === i ? 'cut' : ''}`)}<td>${i + 1}</td>${nmTd(c)}<td class="l c-team">${esc(c.t.name)}</td><td class="l c-state ${c.phase === 'flying' ? 'b' : ''}">${s5State(kind, c)[0]}</td><td class="w c-sec">${s5Bars(s5Sec(kind, S, c))}</td>${comp ? `<td class="w c-ty">${c.laps || c.phase !== 'garage' ? s5Ty(ty) : ''}</td>` : ''}<td class="n c-best ${pole ? 'w p' : ''}">${c.best == null ? '' : dkT(c.best)}</td><td class="n gp c-gap">${gapL(c, i)}</td><td class="n ${pb && !pole ? 'w g' : ''}">${c.last == null ? '' : dkT(c.last)}</td><td class="n c-laps">${S.cu ? (c.cuL || 0) : c.laps}</td></tr>`; }).join('')}</tbody></table>`;
};

// ---------- the driver you follow ----------
// Following is a choice: the follow panel, the bar on the map wall and the coloured lap show only once you click a driver.
// The practice and qualifying telemetry always draws one car; until you pick one that is yours, or the leader (s5Ref).
const s5Fav = S => S.cars.find(c => c.fav);
const s5First = n => n.slice(0, Math.max(0, n.toUpperCase().lastIndexOf(tvSur(n))));   // first names: phones show the surname only
const s5Stop = c => `<button class="sm" data-a="follow" data-v="${c.d.id}" aria-label="Stop following ${esc(c.d.name)}">Stop<span class="s5xl"> following</span></button>`;
const s5Ref = (S, ord) => S.cars.find(c => c.fav && !c.out) || S.cars.find(c => c.player && !c.out && c.phase !== 'garage') || S.cars.find(c => c.player && !c.out) || ord[0];
const s5V = (l, v, k = '') => `<div class="s5v"><small>${l}</small><b class="${k}">${v}</b></div>`;
function s5Follow(kind, S, ord, c = s5Ref(S, ord)) {
  const pos = ord.indexOf(c) + 1, sp = Math.round(dkSpeed(c, kind, S) || 0), sec = s5Sec(kind, S, c), C = { p: 'p', g: 'g', y: '' };
  const o = { c, pos, sp, v: [], note: '', cls: '', bar: '' };
  if (kind === 'race') {
    const a = ord[pos - 2], b = ord[pos], g = (x, y) => Math.max(0, (x.dist - y.dist) / (RACE.L / y.curLT)).toFixed(1);
    o.sub = `${esc(c.t.name)}, P${pos}, lap ${Math.min(RACE.laps, c.laps + (c.finished ? 0 : 1))}`;
    o.v = [['Ahead', a && !a.out && !c.out ? `${a.d.code} ${g(a, c)}` : '–'], ['Behind', b && !b.out && !c.out ? `${b.d.code} ${g(c, b)}` : '–'], ['Tyres', c.out ? '–' : `${s5Comp() || s5Wet(c.tyre) ? s5Ty(c.tyre) + ' ' : ''}${c.age} laps`], ['Last lap', c.lastLap ? dkT(c.lastLap) : '–', c.best != null && c.lastLap === c.best ? 'g' : '']];
    o.note = c.out ? 'Out of the race' : c.stops ? `${c.stops} stop${c.stops > 1 ? 's' : ''} made` : 'No stops yet';
    o.f = ((c.dist % RACE.L) + RACE.L) % RACE.L / RACE.L; o.ks = sec.map(x => x[1]);
    return o;
  }
  const r = c.phase === 'flying' && dkQRun(S, c);
  o.sub = `${esc(c.t.name)}, P${pos}, ${r ? 'lap ' + (c.laps + 1) : s5State(kind, c)[0].toLowerCase()}`;
  if (r) {
    const el = S.t - (r.start + r.OL), sp3 = r._sp || [], n = Math.min(2, Math.floor(c.frac * 3)), done = [0, 1, 2].filter(i => i < n), BS = c._bs || [];
    const cur = el - done.reduce((s, i) => s + (sp3[i] || 0), 0), dl = done.length && done.every(i => BS[i] != null) ? done.reduce((s, i) => s + sp3[i] - BS[i], 0) : null;
    const pj = dl != null && c.best != null ? c.best + dl : null, pp = pj != null ? 1 + S.cars.filter(x => x !== c && x.best != null && x.best < pj).length : null;
    o.v = [['Sector 1', n > 0 ? sp3[0].toFixed(3) : cur.toFixed(1), n > 0 ? C[sec[0][1]] : ''], [n > 1 ? 'Sector 3' : 'Sector 2', n > 1 ? cur.toFixed(1) : n === 1 ? cur.toFixed(1) : '–'], ['Lap so far', p3Clk(el) + '.' + Math.floor(el * 10 % 10)], ['On course for', pj != null ? `P${pp}, ${fmtTime(pj).slice(0, -2)}` : '–', 'b']];
    o.note = dl == null ? 'On a flying lap' : `${Math.abs(dl).toFixed(3)} ${dl <= 0 ? 'up on' : 'down on'} his best`; o.cls = dl == null ? '' : dl <= 0 ? 'g' : 'y'; o.dl = dl; o.f = c.frac; o.ks = sec.map(x => x[1]);
  } else {
    o.v = [['Best lap', c.best == null ? '–' : dkT(c.best), S.best && S.best.c === c ? 'p' : ''], ['Last lap', c.last == null ? '–' : dkT(c.last)], ['Laps', c.laps || 0], ['Gap', c.best == null || pos === 1 ? '–' : '+' + (c.best - ord[0].best).toFixed(3)]];
    const nx = c.runs && c.runs.find(r => !r.done && !r.aborted && r.start > S.t); o.note = c.phase === 'garage' && nx ? `Next run in ${fmtClock(nx.start - S.t)}` : s5State(kind, c)[0]; o.f = c.phase === 'garage' ? 0 : c.frac || 0; o.ks = ['', '', ''];
  }
  return o;
}
function s5Prog(o) { const K = { p: '#A855F7', g: '#22C55E', y: '#EAB308' }; return `<div class="s5pb">${[0, 1, 2].map(i => { const f = clamp(o.f * 3 - i, 0, 1); return `<i><em style="width:${(f * 100).toFixed(0)}%;background:${f >= 1 && K[o.ks[i]] || '#E4E7EC'}"></em></i>`; }).join('')}</div>`; }
function s5FolHtml(kind, S, ord, c) {
  const o = s5Follow(kind, S, ord, c);
  return `<div class="s5-hd"><h2>Following ${esc(s5Nm(o.c, S))}</h2><span class="sp"></span><span class="${o.cls}">${o.note}</span>${s5Stop(c)}</div><div class="s5g4">${o.v.map(x => s5V(...x)).join('')}</div>${s5Prog(o)}`;
}
function s5BarHtml(kind, S, ord, c) {
  const o = s5Follow(kind, S, ord, c);
  return `<div class="s5num" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${c.d.num || 'P' + o.pos}</div><div class="s5who"><b><span class="s5xl">${esc(s5First(c.d.name))}</span>${esc(c.d.name.slice(s5First(c.d.name).length))}</b><small>${o.sub}</small></div>${s5V('Speed', `${o.sp} km/h`)}${o.v.map(x => s5V(...x)).join('')}${s5Stop(c)}`;
}

// ---------- telemetry ----------
function deskTele(kind) {
  const S = kind === 'race' ? RACE : curQS().live, race = kind === 'race', h2 = !race && S.h2h;
  if (race) {
    const P = [['pace', 'Pace'], ['pos', 'Positions'], ['laps', 'Lap times'], ['tyres', 'Tyres'], ['speed', 'Speed']];
    return `<div class="dk dk-tele s5 s5-tr" id="dk">${s5Top(kind, 'tele')}<div class="s5-grid">
    <div class="s5-col a"><section class="dk-ttable">${s5Flag()}<div id="dkttable" class="dk-scroll"></div></section>${s5RC()}</div>
    <div class="s5-col b"><section class="s5-pane dk-p3"><div class="s5-hd s5-ph"><h2>${{ pace: 'Race pace <small>against the median car on each lap</small>', pos: 'Positions <small>on every lap</small>', laps: 'Lap times', tyres: 'Tyre strategy', speed: 'Speed trap <small>best of the race</small>' }[S5.pane]}</h2><span class="s5-seg">${P.map(([k, v]) => `<button class="${S5.pane === k ? 'on' : ''}" data-a="s5pane" data-v="${k}">${v}</button>`).join('')}</span></div><div class="p3b dk-scroll" id="p3-pace"></div></section>
    <div class="s5-cards" id="dkwall"></div></div></div></div>`;
  }
  return `<div class="dk dk-tele s5 s5-tq" id="dk">${s5Top(kind, 'tele')}<div class="s5-grid">
    <div class="s5-col a"><section class="dk-ttable">${s5Flag()}<div id="dkttable" class="dk-scroll"></div></section>
      <section class="dk-pace"><div class="s5-hd"><h2>Lap times</h2><span class="dk-mut">Purple: fastest of all. Green: own best</span></div><div id="dkpace" class="dk-scroll"></div></section></div>
    <div class="s5-col b">${h2 ? '<section class="dk-cross"><div class="s5-hd"><h2>Running order</h2></div><div id="dkcross" class="dk-scroll"></div></section>' : '<section class="s5-drv"><div class="s5-chips" id="s5chips"></div><div id="s5drv"></div></section>'}
      <div class="s5-two"><section class="dk-gps"><div class="s5-hd"><h2>Track</h2></div><div class="dk-gpsbox"><canvas id="tgps"></canvas></div></section>${s5RC()}</div></div></div></div>`;
}
function dkTeleTable(kind, S, ord) {
  if (kind !== 'race' && S.h2h) return h2MatchPanel(S, true);
  const lead = ord[0], cls = s5Cls(ord), comp = s5Comp();
  if (kind === 'race') {
    const ers = ersOn(G), drs = drsOn(G);
    return `<table class="dkt s5t"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="n c-gap">Gap</th><th class="n">Int</th><th class="n c-laps">Last</th>${drs ? '<th class="c-laps"></th>' : ''}<th>Tyre</th><th class="n">Wear</th><th class="n c-laps">Stops</th>${ers ? '<th class="l">ERS</th>' : ''}</tr></thead><tbody>${ord.map((c, i) => {
      const sp = Math.round(dkSpeed(c, kind, S)); DK.vmax[c.d.id] = Math.max(DK.vmax[c.d.id] || 0, sp);
      const p = ord[i - 1], down = Math.floor((lead.dist - c.dist) / RACE.L), gap = c.out ? 'Out' : i === 0 ? 'Leader' : c.finished ? '+' + gapSeconds(c, lead).toFixed(1) : down >= 1 && lead.laps > c.laps ? `+${down} lap` : '+' + gapSeconds(c, lead).toFixed(1);
      const int = c.out || i === 0 ? '' : c.pitT > 0 ? 'Pit' : p.dist - c.dist > RACE.L ? '+1 lap' : '+' + Math.max(0, (p.dist - c.dist) / (RACE.L / c.curLT)).toFixed(1), wear = Math.round((c.wear || 0) * 100), bat = Math.round(c.battery == null ? 0 : c.battery);
      return `${s5Tr(c, cls.get(c))}<td>${i + 1}</td><td class="l"><span class="s5nm">${esc(s5Nm(c, S))}</span></td><td class="n gp c-gap">${gap}</td><td class="n gp">${int}</td><td class="n c-laps ${RACE.fastest && RACE.fastest.c === c && c.lastLap === RACE.fastest.t ? 'w p' : ''}">${c.pitT > 0 ? 'In pit' : c.lastLap ? dkT(c.lastLap) : ''}</td>${drs ? `<td class="w c-laps"><b class="s5drs">${c.drsOn && !c.out ? 'DRS' : ''}</b></td>` : ''}<td class="w l">${c.out ? '' : `${comp || s5Wet(c.tyre) ? s5Ty(c.tyre) + ' ' : ''}<small>${c.age}<span class="s5w"> lap${c.age === 1 ? '' : 's'}</span></small>`}</td><td class="n w ${wear >= 70 ? 'r' : wear >= 55 ? 'y' : ''}">${c.out ? '' : wear + '%'}</td><td class="n w c-laps">${c.stops}</td>${ers ? `<td class="w l"><span class="s5ers"><i class="s5w"><em style="width:${bat}%"></em></i>${c.out ? '' : bat}</span></td>` : ''}</tr>`; }).join('')}</tbody></table>`;
  }
  return `<table class="dkt s5t s5q"><thead><tr><th>Pos</th><th class="l">Driver</th><th class="l c-state">State</th><th class="n">S1</th><th class="n">S2</th><th class="n">S3</th><th class="n">Last</th><th class="n">Best</th><th class="n">Gap</th>${comp ? '<th>Tyre</th>' : ''}<th class="n">Km/h</th><th class="n">Laps</th></tr></thead><tbody>${ord.map((c, i) => {
    const sp = Math.round(dkSpeed(c, kind, S)); DK.vmax[c.d.id] = Math.max(DK.vmax[c.d.id] || 0, sp);
    const sec = s5Sec(kind, S, c), pole = S.best && S.best.c === c, pb = c.last != null && c.last === c.best && c.laps > 1, cut = S.cut ? ord.length - S.cut : null;
    return `${s5Tr(c, `${cls.get(c)} ${cut != null && i >= cut ? 'elim' : ''} ${cut === i ? 'cut' : ''}`)}<td>${i + 1}</td><td class="l"><span class="s5nm">${esc(s5Nm(c, S))}</span></td><td class="l c-state ${c.phase === 'flying' ? 'b' : ''}">${s5State(kind, c)[0]}</td>${sec.map(([v, k]) => `<td class="n w ${k}">${v == null ? '·' : v.toFixed(3)}</td>`).join('')}<td class="n ${pb && !pole ? 'w g' : ''}">${c.last == null ? '' : dkT(c.last)}</td><td class="n ${pole ? 'w p' : ''}">${c.best == null ? 'No time' : dkT(c.best)}</td><td class="n gp">${S.cu ? (i ? cuGap(c, lead, S) : 'Leader') : c.best == null ? '' : i === 0 ? 'Leader' : '+' + (c.best - lead.best).toFixed(3)}</td>${comp ? `<td class="w">${c.laps || c.phase !== 'garage' ? s5Ty(S.fp && c.tyre ? c.tyre : S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S') : ''}</td>` : ''}<td class="n">${sp || '·'}</td><td class="n">${c.laps}</td></tr>`; }).join('')}</tbody></table>`;
}
// every lap of the session, one column per driver
function dkPace(kind, S, ord) {
  const cars = ord.filter(c => c.laps > 0), laps = c => kind === 'race' ? dkLapTimes(c) : (c._lt || []), L = cars.map(laps), n = Math.max(0, ...L.map(x => x.length));
  if (!n) return '<div class="p3empty">Lap times appear here as cars set them</div>';
  const own = L.map(x => Math.min(...x)), all = Math.min(...own); let h = '';
  for (let k = 0; k < n; k++) h += `<tr><td class="s5lp">${k + 1}</td>${cars.map((c, i) => { const v = L[i][k]; return v == null ? '<td></td>' : `<td class="${s5Me(c) ? 'mc ' : ''}${v === all ? 'p' : v === own[i] ? 'g' : ''}">${fmtTime(v)}</td>`; }).join('')}</tr>`;
  return `<table class="s5lt"><thead><tr><th class="s5lp">Lap</th>${cars.map(c => `<th style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${esc(c.d.code)}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table>`;
}
// speed over the lap, worked out from the circuit's speed profile and the driver's sector times
function s5Speeds(track, lt, sec) {
  const key = track.id + lt.toFixed(3) + (sec || []).map(x => x == null ? '-' : x.toFixed(3)).join(); if (S5.sk && S5.sk.has(key)) return S5.sk.get(key);
  const w = dkProf(track).w, M = 240, v = [], T = [0], km = track.km * 1000;
  for (let i = 0; i <= M; i++) { const f = i / M, s = Math.min(2, Math.floor(f * 3)), r = sec && sec[s] != null ? lt * w[s] / sec[s] : 1; v.push(km / lt * dkPAt(track, f) * r * 3.6); if (i) T.push(T[i - 1] + km / M / ((v[i] + v[i - 1]) / 7.2)); }
  if (sec && sec.every(x => x != null)) { const tot = sec[0] + sec[1] + sec[2], q = tot / T[M]; for (let i = 0; i <= M; i++) T[i] *= q; }
  S5.sk = S5.sk || new Map(); if (S5.sk.size > 60) S5.sk.clear(); const o = { v, T, M }; S5.sk.set(key, o); return o;
}
function s5Drv(kind, S, ord) {
  const o = s5Follow(kind, S, ord), c = o.c, r = c.phase === 'flying' && dkQRun(S, c), ref = S.best && S.best.c, tr = S.track, W = s5Phone() ? 360 : 600, H = s5Phone() ? 170 : 220;
  const mine = r ? s5Speeds(tr, r.fly, r._sp) : c._ls && c.last ? s5Speeds(tr, c.last, c._ls) : null, upto = r ? c.frac : 1;
  const base = ref && (ref !== c || r) && ref._bs && ref._bs.every(x => x != null) ? s5Speeds(tr, ref.best, ref._ls && ref.last === ref.best ? ref._ls : null) : null;
  let g = '<div class="p3empty">The speed trace appears after the first timed lap</div>';
  if (mine || base) {
    const mx = Math.ceil(Math.max(...(mine || base).v, ...(base || mine).v) / 50) * 50, mn = Math.floor(Math.min(...(mine || base).v) / 50) * 50, X = i => (i / 240 * W).toFixed(1), Y = v => (H - (v - mn) / (mx - mn) * (H - 8)).toFixed(1), n = Math.round(upto * 240);
    const ln = (d, k) => d.v.slice(0, k + 1).map((v, i) => X(i) + ',' + Y(v)).join(' ');
    let gr = ''; for (let v = mn + 50; v <= mx; v += 50) gr += `<path d="M0 ${Y(v)}H${W}" stroke="#28303D"/><text x="2" y="${+Y(v) - 4}">${v}</text>`;
    [1, 2].forEach(k => gr += `<path d="M${W * k / 3} 0V${H + 90}" stroke="#4A5361" stroke-dasharray="3 4"/><text x="${W * k / 3 + 5}" y="12">S${k + 1}</text>`);
    let dl = ''; if (mine && base && n > 3) { const D = []; for (let i = 0; i <= n; i++) D.push(mine.T[i] - base.T[i]); const m = Math.max(0.2, ...D.map(Math.abs)), last = D[n], cl = last <= 0 ? '#22C55E' : '#EAB308', YY = d => (40 + d / m * 28).toFixed(1);
      dl = `<g transform="translate(0 ${H + 14})"><text x="2" y="10">Time against ${esc(tvSur(ref.d.name))}'s best</text><path d="M0 40H${W}" stroke="#8B949E" stroke-dasharray="2 4"/><polyline points="${D.map((d, i) => X(i) + ',' + YY(d)).join(' ')}" fill="none" stroke="${cl}" stroke-width="3"/><text x="${W}" y="12" text-anchor="end" fill="${cl}" font-size="16" font-weight="700">${last < 0 ? '−' : '+'}${Math.abs(last).toFixed(2)} s</text></g>`; }
    g = `<svg class="s5tr" viewBox="0 0 ${W} ${H + 96}" role="img" aria-label="Speed over the lap"><g font-size="12" fill="#8B949E">${gr}</g>${base ? `<polyline points="${ln(base, 240)}" fill="none" stroke="#8B949E" stroke-width="2"/>` : ''}${mine ? `<polyline points="${ln(mine, n)}" fill="none" stroke="#FF2A4B" stroke-width="3"/><circle cx="${X(n)}" cy="${Y(mine.v[n])}" r="${r ? 6 : 0}" fill="#FF2A4B" stroke="#E4E7EC" stroke-width="2"/>` : ''}<g font-size="12" fill="#8B949E">${dl}</g></svg>`;
  }
  return `<div class="s5dh"><div><b>${c.d.num || ''} ${esc(s5Nm(c, S))}</b><small>${o.sub}</small></div><div class="s5sp"><b>${o.sp || '–'}</b><small>km/h</small></div></div><div class="s5g4">${o.v.map(x => s5V(...x)).join('')}</div><div class="s5key"><span class="a">${esc(tvSur(c.d.name))} ${r ? 'now' : 'last lap'}</span>${base ? `<span>${esc(tvSur(ref.d.name))}, ${dkT(ref.best)}</span>` : ''}<span class="sp"></span><span class="${o.cls}">${o.note}</span></div>${g}`;
}
// where a car would come out if it stopped now
function s5Rejoin(c, ord) {
  const pl = t2PitLoss(), loss = RACE.sc ? pl.sc : RACE.vsc ? pl.vsc : pl.g, lead = ord[0], me = gapSeconds(c, lead) + loss; let pos = 1, ah = null;
  ord.forEach(x => { if (x === c || x.out) return; const g = gapSeconds(x, lead); if (g < me) { pos++; if (!ah || g > ah.g) ah = { x, g }; } });
  return `P${pos}${ah ? `, ${(me - ah.g).toFixed(1)}s behind ${esc(ah.x.d.code)}` : ''}`;
}
function s5Plan(c) {
  if (c.e11 && c.e11.plans && c.e11.plans.length) return `<span class="s5pl">${c.e11.plans.slice(0, 3).map(p => `<button class="${p.k === (c.e11.choice || 'A') ? 'on' : ''}" data-a="e11plan" data-d="${c.d.id}" data-v="${p.k}" title="Follow plan ${p.k}: ${esc(e11PlanTxt(p))}">${p.k}</button>`).join('')} ${esc(e11PlanTxt(c.e11.plans.find(p => p.k === (c.e11.choice || 'A')) || c.e11.plans[0]))}</span>`;
  return recOf(c).plan ? (recOf(c).plan.stops ? `${recOf(c).plan.stops} stop${recOf(c).plan.stops > 1 ? 's' : ''}, next around lap ${c.laps + Math.max(1, recOf(c).plan.next || 1)}` : 'To the finish') : '–';
}
const s5BoxTy = c => { const left = RACE.laps - c.laps; try { return RACE.wet > 0.65 ? 'W' : RACE.wet > 0.25 ? 'I' : (recOf(c).plan && recOf(c).plan.comps && recOf(c).plan.comps[0]) || RACE.slick(c, left) || (left < 20 ? 'M' : 'H'); } catch (e) { return left < 20 ? 'M' : 'H'; } };
function s5Card(c, ord, first) {
  const pos = ord.indexOf(c) + 1, id = c.d.id, own = c.player, seg = (L, on, a) => `<span class="s5-seg f">${L.map(([k, v]) => `<button class="${on === k ? 'on' : ''}" data-a="${a}" data-d="${id}" data-v="${k}">${v}</button>`).join('')}</span>`;
  const row = (a, b, k = '') => `<div class="s5r"><span>${a}</span><span class="${k}">${b}</span></div>`;
  const hd = x => `<div class="s5ch"><b class="ps">P${pos}</b><b class="nm">${esc(s5Nm(c, RACE))}</b><span class="sp"></span>${x}</div>`;
  if (c.out || c.finished || isElimCar(c)) return `<section class="s5card" style="--tc:${c.t.color}">${hd('')}<div class="s5r"><span>${c.finished ? 'Finished' : isElimCar(c) ? 'Eliminated' : 'Retired: ' + esc(String(c.out))}</span></div></section>`;
  const T4 = e7TyreT(c), w = E5_WIN[c.tyre] || 100, b = ord[pos], a = ord[pos - 2], g = (x, y) => Math.max(0, (x.dist - y.dist) / (RACE.L / y.curLT)).toFixed(1);
  const temps = T4 ? ['FL', 'FR', 'RL', 'RR'].map((k, i) => { const t = Math.round(T4[i].ts); return `<span class="s5tp ${t > w + 10 ? 'y' : t < w - 10 ? 'c' : ''}"><small>${k}</small>${t}°</span>`; }).join('') : c.e5 ? `<span class="s5tp"><small>Surface</small>${Math.round(c.e5.tsE)}°</span>` : '';
  const mn = modeNames(G), ers = ersOn(G), bt = s5BoxTy(c), letters = Object.keys(TYRES);
  const info = `<div class="s5ci"><div class="s5t4">${temps}</div><div>${row('Tyres', `${s5Comp() || s5Wet(c.tyre) ? s5Ty(c.tyre) + ', ' : ''}${c.age} lap${c.age === 1 ? '' : 's'}, ${Math.round(c.wear * 100)}% worn`)}${row(a && !a.out ? 'Ahead' : 'Behind', (a && !a.out ? `${esc(a.d.code)} ${g(a, c)}` : '') + (b && !b.out ? `${a && !a.out ? ' · behind ' : ''}${esc(b.d.code)} ${g(c, b)}` : ''))}${row('If he boxes now', s5Rejoin(c, ord), 'b')}${own ? row('Plan', s5Plan(c)) : row('Stops', c.stops)}${e55CardRows(c, ord, row)}</div></div>`;
  if (!own) return `<section class="s5card" style="--tc:${c.t.color}">${hd(`<small class="mut">${c.fav ? 'Following' : 'Leader'}</small>`)}${info}</section>`;
  const box = c.pitReq ? `<button class="s5box on" data-a="pit" data-d="${id}" data-v="">Boxing for ${esc(TYRES[c.pitReq].name.toLowerCase())}s: cancel</button>` : `<button class="s5box ${first ? 'pri' : ''}" data-a="pit" data-d="${id}" data-v="${bt}">Box this lap${s5Comp() || s5Wet(bt) ? ` (${bt})` : ''}</button>`;
  const bias = recOf(c).bias != null && e53on('e53Bias') ? `<span class="s5bb">Bias ${recOf(c).bias.toFixed(1)}%<button data-a="e53bb" data-d="${id}" data-v="-0.5" aria-label="Move brake bias rearward">−</button><button data-a="e53bb" data-d="${id}" data-v="0.5" aria-label="Move brake bias forward">+</button></span>` : '';
  return `<section class="s5card" style="--tc:${c.t.color}">${hd(box)}${s5AskHtml(c)}${info}
    <div class="s5cr"><small>Pace</small>${seg([['save', 'Save'], ['std', 'Standard'], ['push', 'Push']], c.mode, 'mode')}</div>
    <div class="s5cr"><small class="${ers ? 'cy' : ''}">${ers ? Math.round(c.battery || 0) + '%' : 'Engine'}</small>${seg(Object.entries(mn), c.ers, 'xpers')}</div>
    <div class="s5cr l"><small>Box for</small><span class="s5-seg">${letters.map(k => `<button class="${c.pitReq === k ? 'on' : ''}" data-a="pit" data-d="${id}" data-v="${c.pitReq === k ? '' : k}" title="Box for ${esc(TYRES[k].name)}">${s5Ty(k)}</button>`).join('')}</span>${bias}<span class="sp"></span><label class="dk-auto"><input type="checkbox" data-a="rauto" data-d="${id}" ${c.auto ? 'checked' : ''}> Auto</label></div></section>`;
}
// ---------- your drivers' and your engineer's questions, and the team orders ----------
// A question stays open for two laps, or until he is on his way in. Before mid-1980s radio the driver signals and the
// answer goes out on the pit board (core.js words those messages).
const s5Open = c => c.out || c.finished ? [] : (RACE.radio || []).filter(r => r.actions && r.c === c && RACE.t - r.t < 2 * (RACE.track.base || 90) && !(c.pitReq && r.actions.some(a => /box|inter|slick|fix/i.test(a[1]))));
const s5AskBtns = q => q.actions.map(([lab, act]) => `<button data-a="xpradio" data-v="${q.id}" data-act="${act}">${esc(lab)}</button>`).join('');
const s5Icon = q => /^(✋|📋)/u.test(q.txt) ? '' : '📻 ';
function s5AskHtml(c) {
  const q = s5Open(c)[0], A = S5.ans && S5.ans.id === c.d.id && performance.now() - S5.ans.at < 6000 ? S5.ans : null;
  if (A) { const re = (RACE.radio || [])[0]; return `<div class="s5ask"><span>${esc(A.txt)}${re && re.c === c && re.t >= A.t && !re.actions && !re.answer ? ` <span class="mut">“${esc(re.txt)}”</span>` : ''}</span></div>`; }
  return q ? `<div class="s5ask"><span>${s5Icon(q)}${esc(q.txt)}</span>${s5AskBtns(q)}</div>` : '';
}
function s5Orders() {
  const mine = RACE.cars.filter(c => c.player && !c.out && !c.finished); if (mine.length < 2 || e14Fmt()) return '';
  const riv = Math.round(G.xp ? G.xp.rivalry : 0), ban = e54on('e54Ord') && e54Era(G.year) === 'banned';
  return `<span class="mut" title="How tense it is between your two drivers. The higher, the more often an order is ignored.">Rivalry ${riv}</span><span class="s5-seg" title="${ban ? 'Orders that change the result are banned this year: a swap goes out as a coded message, and the stewards can fine the team.' : 'Team orders'}">${[['free', 'Free to race'], ['hold', 'Hold positions'], ['swap', 'Swap cars']].map(([k, v]) => `<button class="${RACE.teamOrder === k ? 'on' : ''}" data-a="xporder" data-v="${k}">${v}</button>`).join('')}</span>`;
}
// on phones and in full screen the pit wall is out of sight, so a question comes up as a bar
function s5AskBar() {
  const dk = document.getElementById('dk'); let el = document.getElementById('s5bar1');
  const show = dk && dkStage() === 'race' && RACE && !document.getElementById('e55ask') && (DK.view === 'watch' || window.innerWidth < 900);
  const c = show && RACE.cars.filter(x => x.player).map(x => [x, s5Open(x)[0]]).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t)[0];
  if (!c) { if (el) el.remove(); return; }
  if (!el || el.parentNode !== dk) { if (el) el.remove(); el = document.createElement('div'); el.id = 's5bar1'; dk.appendChild(el); }
  const h = `<span><b>${esc(c[0].d.code)}</b> ${s5Icon(c[1])}${esc(c[1].txt)}</span>${s5AskBtns(c[1])}<button data-a="s5askx" data-v="${c[1].id}" aria-label="Close without answering">✕</button>`; if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
A.s5askx = el => { const q = radioMsg(RACE, el.dataset.v); if (q) q.actions = null; s5AskBar(); updateRaceUI(); };
A.xpradio = (function (prev) { return function (el) {
  const q = radioMsg(RACE, el.dataset.v); if (q && q.actions) S5.ans = { id: q.c.d.id, at: performance.now(), t: RACE.t, txt: `✓ ${(q.actions.find(a => a[1] === el.dataset.act) || [''])[0]}` };
  DK._pd = null; return prev.apply(this, arguments);
}; })(A.xpradio);
// "Pause when I'm asked something" (display settings)
checkAutoPause = (function (prev) { return function () {
  if (prev.apply(this, arguments)) return true;
  if (!G.askPause || !RACE.radio) return false;
  const q = RACE.cars.filter(c => c.player).map(c => s5Open(c)[0]).find(x => x && !x.held && x.actions[0][0] !== 'Copy'); if (!q) return false; // a routine message to acknowledge is no reason to stop
  q.held = 1; PAUSED = true; raceBanner = `${q.c.d.code} — ${q.txt} Answer, then pick a speed to continue.`; const b = document.getElementById('rbanner'); if (b) { b.className = 'banner'; b.textContent = raceBanner; }
  updateRaceUI(true); return true;
}; })(checkAutoPause);

const _s5_wall0 = dkWall;
dkWall = function (kind, S, ord) {
  if (kind !== 'race' || DK.view !== 'tele') { const h = _s5_wall0.apply(this, arguments); return kind !== 'race' || s5Comp() || !RACE ? h : RACE.cars.filter(c => c.player && !s5Wet(c.tyre)).reduce((s, c) => s.split('</b>' + dkTy(c.tyre) + '<span class="mut">').join('</b><span class="mut">'), h); }
  const mine = RACE.cars.filter(c => c.player); if (mine.length) { const two = mine.filter(c => !c.out).sort((a, b) => ord.indexOf(a) - ord.indexOf(b)).concat(mine.filter(c => c.out)); const o = s5Orders(); return two.map((c, i) => s5Card(c, ord, i === 0)).join('') + (o ? `<div class="dk-cmd1 s5or"><span>Team orders</span><span class="sp"></span>${o}</div>` : ''); }
  const fav = RACE.cars.find(c => c.fav), L = [fav || ord[0]]; const o = ord.find(c => !L.includes(c) && !c.out); if (o) L.push(o); return L.map(c => s5Card(c, ord)).join('');
};
function s5Pane(ord) {
  if (S5.pane === 'pos') return p3PosChart(ord);
  if (S5.pane === 'laps') return dkPace('race', RACE, ord);
  if (S5.pane === 'tyres') return e55ReadHtml(RACE, ord) + t2Strat('race', RACE, ord);
  if (S5.pane === 'speed') { const L = RACE.cars.map(c => ({ c, v: c.p3v && c.p3v[2] || DK.vmax[c.d.id] || 0 })).filter(x => x.v).sort((a, b) => b.v - a.v), m = L[0] ? L[0].v : 1; return L.length ? `<div class="s5vt">${L.map((x, i) => `<div><span>${i + 1}</span><b style="--tc:${x.c.t.color};--ti:${dkInk(x.c.t.color)}">${esc(x.c.d.code)}</b><i><em style="width:${Math.max(4, (x.v - m * 0.85) / (m * 0.15) * 100)}%;background:${x.c.t.color}"></em></i><span>${Math.round(x.v)} km/h</span></div>`).join('')}</div>` : '<div class="p3empty">No speeds yet</div>'; }
  return p3Pace(ord);
}

// ---------- live update ----------
// while a button is held down its panel isn't redrawn, so a click is never lost to a refresh
document.addEventListener('pointerdown', e => { DK._pd = e.target; setTimeout(() => { if (DK._pd === e.target) DK._pd = null; }, 1200); }, true);
['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => setTimeout(() => { DK._pd = null; }, 30), true));
function dkUpdate() {
  const kind = dkStage(); if (!kind || kind === 'fp' || !document.getElementById('dk')) return;
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return; const race = kind === 'race';
  dkCollect(kind, S);
  const ord = race ? RACE.order() : S.order(), lead = ord[0];
  const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html && !(DK._pd && el.contains(DK._pd))) { el.innerHTML = html; el._h = html; } };
  const [fl, fc] = dkFlagState(kind, S), fe = document.getElementById('dkflag');
  if (fe) { if (fe.textContent !== fl) fe.textContent = fl; const cl = 'dk-flagst ' + fc; if (fe.className !== cl) fe.className = cl; const br = fe.parentNode, bc = 'dk-bar s5f ' + fc; if (br.classList.contains('s5f') && br.className !== bc) br.className = bc; }
  const run = race ? ord.filter(c => !c.out).length : S.cars.filter(c => !c.out && !c.elim && c.phase !== 'garage' && c.phase !== 'crashed').length;
  set('s5note', race ? (drsOn(G) && !RACE.sc && !RACE.vsc && !RACE.red && RACE.wet < 0.2 && RACE.leaderLap >= 1 ? 'DRS enabled, ' : '') + `${run} running` : `${run} car${run === 1 ? '' : 's'} on track`);
  set('dksess', !race && S.h2h ? h2Sess(S) : race ? `LAP ${Math.min(RACE.laps, lead.laps + (lead.finished ? 0 : RACE.started ? 1 : 0))} / ${RACE.laps}` : `${esc(S.label)} · TIME ${fmtClock(S.clock())}`);
  const pg = document.getElementById('s5pg'); if (pg) { const f = race ? lead.dist / RACE.L / RACE.laps : S.dur ? 1 - S.clock() / S.dur : 0, w = Math.round(clamp(f || 0, 0, 1) * 200) / 2 + '%'; if (pg.style.width !== w) pg.style.width = w; }
  if (!race) p3QCollect(S);
  set('dkclk', p3HMS(p3Wall(kind, S, race ? RACE.t : S.t)));
  set('p3-rc', s5Feed(kind, S)); set('p3-pen', p3Pen(S));
  const sig = (RACE && RACE.started ? 1 : 0) + ':' + PAUSED + ':' + SPEED + ':' + (LIGHTS ? LIGHTS.phase : '');
  if (DK.rsig !== sig || !document.querySelector('#rctl .spd, #rctl .dk-go')) { DK.rsig = sig; const rc = document.getElementById('rctl'); if (rc) rc.innerHTML = dkSpd(); }
  if (document.getElementById('dkwall')) set('dkwall', dkWall(kind, S, ord));
  if (race && document.getElementById('s5ord')) set('s5ord', s5Orders());
  if (race) s5AskBar();
  if (document.getElementById('s5wx')) { const env = dkEnv(S.wet || 0, (race ? RACE.t : S.t) / 3000), wet = S.wet || 0, ch = Math.round(clamp(race ? Math.max((RACE.wetTarget || 0) * 110, wet > 0.05 ? 25 : 0) : wet > 0.25 ? 90 : wet * 100, 0, 100));
    set('s5wx', `<div><span>Air / track</span><b>${env.air.toFixed(0)}° / ${env.track.toFixed(0)}°C</b></div><div><span>Wind</span><b>${(env.wind / 3.6).toFixed(0)} m/s ${dkCompass(env.dir).replace(/[a-z-]/g, '')}</b></div><div><span>Rain</span><b class="wt">${race || wet > 0.05 ? ch + '%' : 'Dry'}</b></div>`); }
  if (DK.view === 'tele') {
    set('dkttable', dkTeleTable(kind, S, ord));
    if (race) set('p3-pace', s5Pane(ord));
    else { set('dkpace', dkPace(kind, S, ord)); if (S.h2h) dkRun(kind, S, ord); else { const f = s5Ref(S, ord); set('s5chips', [f].concat(ord.filter(c => c !== f)).map(c => `<button class="${c === f ? 'on' : ''}" data-a="follow" data-v="${c.d.id}">${esc(c.d.code)}</button>`).join('')); set('s5drv', s5Drv(kind, S, ord)); } }
  } else {
    { const el = document.getElementById('dktable'), html = dkOrderTable(kind, S, ord); if (el && el._h !== html && !(DK._pd && el.contains(DK._pd))) { patchHtml(el, html); el._h = html; } }
    const f = s5Fav(S), box = document.getElementById('s5fol') || document.getElementById('s5bar');
    if (box) { if (box.hidden === !!f) { box.hidden = !f; if (box.id === 's5bar') dkSize(document.getElementById('cv')); } if (f) set(box.id, (box.id === 's5fol' ? s5FolHtml : s5BarHtml)(kind, S, ord, f)); }
    const o = document.querySelector('.dk-order'); if (o && o.dataset.c !== S5.col) o.dataset.c = S5.col;
  }
}
Object.assign(A, {
  s5nav() { S5.nav = !S5.nav; const b = document.querySelector('.dk-btns'); if (b) b.classList.toggle('open', S5.nav); const n = document.querySelector('[data-a=s5nav]'); if (n) n.classList.toggle('on', S5.nav); },
  s5mus(el) { if (MUS.btn) MUS.btn.click(); el.textContent = 'Music ' + (MUS.on ? 'on' : 'off'); },
  s5rc(el) { S5.rc = el.dataset.v; s5Save(); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); DK._pd = null; dkUpdate(); },
  s5col(el) { S5.col = el.dataset.v; s5Save(); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); DK._pd = null; dkUpdate(); },
  s5pane(el) { S5.pane = el.dataset.v; s5Save(); render(); },
});

// ---------- race result ----------
function s5LapChart(cars, N) {
  const L = cars.filter(c => c.cross && c.cross.length); if (!L.length || !N) return '';
  const n = L.length, W = 1150, H = 262, x = k => 58 + k / N * (W - 116), y = p => 9 + (p - 1) * (H - 32) / Math.max(1, n - 1), pos = new Map(L.map(c => [c, []]));
  L.slice().sort((a, b) => (a.grid || 99) - (b.grid || 99)).forEach((c, i) => pos.get(c)[0] = i + 1);
  for (let k = 1; k <= N; k++) L.filter(c => c.cross[k] != null).sort((a, b) => a.cross[k] - b.cross[k]).forEach((c, i) => pos.get(c)[k] = i + 1);
  const seen = {}; let g = ''; for (let k = 0; k <= N; k += N > 30 ? 10 : 5) g += `<path d="M${x(k)} 4V${H - 20}" stroke="#28303D"/><text x="${x(k)}" y="${H - 4}" text-anchor="middle">${k}</text>`;
  L.slice().sort((a, b) => (s5Me(a) ? 1 : 0) - (s5Me(b) ? 1 : 0)).forEach(c => { const P = pos.get(c), pts = []; P.forEach((p, k) => { if (p) pts.push(x(k).toFixed(1) + ',' + y(p).toFixed(1)); }); const dash = (seen[c.t.id] = (seen[c.t.id] || 0) + 1) > 1, me = G.player ? c.player : c.fav, t = `font-weight="700" fill="${me ? '#E4E7EC' : '#8B949E'}"`;
    g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${c.t.color}" stroke-width="${me ? 4 : 2}"${dash ? ' stroke-dasharray="6 4"' : ''}/><text x="2" y="${y(P[0]) + 4}" ${t}>${esc(c.d.code)}</text>${c.out ? '' : `<text x="${x(P.length - 1) + 8}" y="${y(P[P.length - 1]) + 4}" ${t}>${esc(c.d.code)}</text>`}`; });
  return `<svg class="s5lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Position of every driver on every lap"><g font-size="${n > 22 ? 9.5 : 12}" fill="#8B949E">${g}</g></svg>`;
}
const _s5_rv0 = dkRaceView;
dkRaceView = function (o) {
  let html = _s5_rv0.apply(this, arguments);
  try {
    const { rows, sprint, k } = o, live = RACE && RACE.cars && !!RACE.sprint === !!sprint && WK && WK.applied !== undefined && WK.round === k && rows.every(r => RACE.cars.some(c => c.d.id === r.id)) ? RACE : null;
    if (live) rows.forEach(r => { const c = live.cars.find(x => x.d.id === r.id); if (c && c.stints) r.ty = c.stints.map(s => s.tyre).join(''); });
    const fl = o.fastest, byId = new Map(rows.map(r => [r.id, r])), comp = s5Comp() || rows.some(r => /[IW]/.test(r.ty || ''));
    // the classification: places gained, tyres and best lap beside the time
    const hasTy = comp && rows.some(r => r.ty), hasB = rows.some(r => r.best != null);
    html = html.replace('<table class="dkfp dkrr">', '<table class="dkfp dkrr s5rr">').replace('<th>Laps</th><th class="ra">Time/Retired</th><th>Grid</th>', `<th class="s5h">Laps</th><th class="s5h">Grid</th><th>+/−</th>${hasTy ? '<th>Tyres</th>' : ''}${hasB ? '<th class="ra s5h">Best lap</th>' : ''}<th class="ra">Time</th>`);
    html = html.replace(/(<tr class="[^"]*" data-prof="([^"]+)"[^>]*><td class="pos">[\s\S]*?)<td>([^<]*)<\/td><td class="ra">([\s\S]*?)<\/td><td>([^<]*)<\/td>(<td class="c">|<\/tr>)/g, (m, a, id, lp, tm, gd, z) => {
      const r = byId.get(id); if (!r) return m; const d = r.grid && !r.out ? r.grid - r.pos : null, best = fl && fl.code === r.code;
      return `${a}<td class="s5h">${lp}</td><td class="s5h">${gd}</td><td>${d == null ? '' : d > 0 ? '+' + d : d < 0 ? '−' + -d : '0'}</td>${hasTy ? `<td class="w">${(r.ty || '').split('').map(t => s5Comp() || s5Wet(t) ? s5Ty(t) : '·').join(' ')}</td>` : ''}${hasB ? `<td class="ra s5h ${best ? 'w p' : ''}">${r.best != null ? fmtTime(r.best) : ''}</td>` : ''}<td class="ra ${r.out ? 'w r' : ''}">${tm}</td>${z}`; });
    html = html.replace(/<td class="l">(<img[^>]*>|<span[^>]*>[^<]*<\/span>)? ?<span class="fn">([^<]*)<\/span><span class="sn">[^<]*<\/span>/g, (m, f, n) => `<td class="l">${f || ''} <span class="s5nm"><span class="fn">${n}</span><span class="sn">${esc(tvSur(n.replace(/&#39;/g, "'").replace(/&amp;/g, '&')))}</span></span>`);
    // who led, as one bar
    const L = o.leaders;
    if (L && L.length) { const cnt = {}; L.forEach(s => cnt[s.id] = (cnt[s.id] || 0) + s.to - s.from + 1); const cd = id => { const d = G.drivers[id]; return esc(d ? d.code : id); };
      const tot = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => `${cd(id)} ${n}`).join(', '), all = L.reduce((s, x) => s + x.to - x.from + 1, 0);
      html = html.replace(/<section><div class="dk-h"><b>LAP LEADERS<\/b>[\s\S]*?<\/section>/, `<section class="s5led"><div class="s5-hd"><h2>Who led</h2><span class="dk-mut">${tot} lap${all === 1 ? '' : 's'}</span></div><div class="s5lb">${L.map(s => { const t = G.teams[s.team] || { color: '#8B949E' }, n = s.to - s.from + 1; return `<i style="flex:${n} 1 0;background:${t.color};color:${dkInk(t.color)}" title="${esc(s.name)}: laps ${s.from}–${s.to}">${n / all > 0.09 ? cd(s.id) : ''}</i>`; }).join('')}</div></section>`); }
    // championship: every driver, in team colours
    html = html.replace('<table class="dkres">', '<table class="dkres s5st">').replace(/<span class="dk-mut">Top 10<\/span>/, '');
    const ink = c => `--tc:${c};--ti:${dkInk(c)}`, dt = {}; Object.values(G.drivers).forEach(d => { if (d.team && G.teams[d.team]) dt[esc(d.name)] = G.teams[d.team].color; }); rows.forEach(r => { const t = G.teams[r.team] || (G.drivers[r.id] && G.teams[G.drivers[r.id].team]); if (t) dt[esc(r.name)] = t.color; }); const tt = {}; Object.values(G.teams).forEach(t => tt[esc(t.name)] = t.color);
    html = html.replace(/(<div class="dkpod p\d" style=")--tc:([^;"]+);?"/g, (m, a, c) => a + ink(c) + '"').replace(/<table class="dkres[^"]*">[\s\S]*?<\/table>/g, tb => tb.replace(/<tr class="([^"]*)">(<td>\d+<\/td><td class="l">)(.*?)<\/td>/g, (m, k, a, n) => { const nm = n.replace(/<[^>]*>/g, '').trim(), c = dt[nm] || tt[nm]; return c ? `<tr class="tcr ${k}" style="${ink(c)}">${a}<span class="s5nm">${n.replace(/<i class="tsw"[^>]*><\/i>/, '')}</span></td>` : m; }));
    // lap chart and awards
    const chart = live ? s5LapChart(live.cars, Math.max(...live.cars.map(c => (c.cross || []).length - 1), 0)) : '';
    html = html.replace('<div class="dk-resgrid"><div class="dk-fpbox">', `<div class="dk-resgrid"><div class="s5-rl"><div class="dk-fpbox">`).replace('</div>\n    <div class="dk-resside">', `</div>${chart ? `<section class="s5-lcs"><div class="s5-hd"><h2>Lap chart <small>position on every lap</small></h2></div>${chart}</section>` : ''}</div>\n    <div class="dk-resside">`);
    const dd = (G.e54dotd || []).filter(x => x.y === G.year && x.r === k).slice(-1)[0], up = rows.filter(r => !r.out && r.grid).sort((a, b) => (b.grid - b.pos) - (a.grid - a.pos))[0], nm = id => esc(G.drivers[id] ? G.drivers[id].name : id), aw = [];
    if (dd && !sprint) aw.push([G.year >= 2016 ? 'Driver of the Day' : 'Driver of the race', nm(dd.id)]); if (up && up.grid > up.pos) aw.push(['Most places gained', `+${up.grid - up.pos}, ${nm(up.id)}`]); if (fl && fl.t) aw.push(['Fastest lap', `<b class="p">${fmtTime(fl.t)}</b> ${esc(fl.code)}`]);
    if (o.fan == null && G.results[k] && G.results[k].fan && !sprint) aw.unshift(['Fan rating', `${G.results[k].fan} / 10`]); if (aw.length) html = html.replace(/<\/div><\/div>$/, `<section class="s5-aw"><div class="s5-hd"><h2>Awards</h2></div><div class="s5kv">${aw.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join('')}</div></section></div></div>`);
  } catch (e) { console.warn('5.4.2 result page', e); }
  return html;
};

// ---------- standings: everything on one page ----------
const S5_CODE = (S, i) => S.cur ? String(roundTrack(G, i).id || S.cal[i][0]).replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() : String(S.cal[i][0]).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
DK2.st = 'o';
const _s5_stand0 = deskStandings;
deskStandings = function () {
  const S = dkSeasonData(DK3.season) || dkSeasonData(null), other = !!S.acad || (S.cur && ((ldOn() && G.ladder && G.ladder.year === S.year) || thStandLD(S)));
  const tabs = h => h.replace('<span class="dk-tabs2">', `<span class="dk-tabs2"><button class="${DK2.st === 'o' && DK2.panel === 'grid' ? 'on' : ''}" data-a="dkst" data-v="o">Overview</button>`);
  if (other && DK2.st === 'o') { DK2.st = 'd'; try { return _s5_stand0.apply(this, arguments); } finally { DK2.st = 'o'; } }
  if (DK2.st !== 'o' || DK2.panel !== 'grid') { const st = DK2.st; if (st === 'o') DK2.st = 'd'; try { const h = _s5_stand0.apply(this, arguments); return other ? h : tabs(h); } finally { DK2.st = st; } }
  let h = _s5_stand0.apply(this, arguments);
  h = tabs(h).replace(/<button data-a="dkst2" data-v="(legend|color|markers)">[\s\S]*?<\/button>/g, '').replace(/<div class="dk-legend [\s\S]*$/, '</div>').replace('<div class="dk dk-page" id="dk">', '<div class="dk dk-page s5-stand" id="dk">');
  return h.replace(/<section class="dk-stbox">[\s\S]*<\/section>/, () => s5Stand(S));
};
function s5Lines(ser, codes, N, W, H, lab) {
  const mx = Math.max(10, ...ser.map(s => s.c[N])), st = [5, 10, 20, 25, 50, 100, 200, 250].find(v => mx / v <= 5) || 500, top = Math.ceil(mx / st) * st, x = k => 40 + k / Math.max(1, N) * (W - 40 - lab), y = v => H - 24 - v / top * (H - 36);
  let g = ''; for (let v = 0; v <= top; v += st) g += `<path d="M40 ${y(v)}H${x(N)}" stroke="#28303D"/><text x="0" y="${y(v) + 4}">${v}</text>`; const sk = Math.ceil(N / (W > 800 ? 24 : 7)); for (let k = N; k >= 1; k -= sk) g += `<text x="${x(k)}" y="${H - 5}" text-anchor="middle">${codes[k - 1]}</text>`;
  let ys = -99; const ls = ser.map(s => `<polyline points="${s.c.map((v, k) => x(k).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}" fill="none" stroke="${s.col}" stroke-width="${s.me ? 4 : 2.5}"${s.d ? ' stroke-dasharray="7 4"' : ''}/>`).reverse().join('');
  const lb = ser.slice().sort((a, b) => b.c[N] - a.c[N]).map(s => { let q = y(s.c[N]) + 5; if (q - ys < 14) q = ys + 14; ys = q; return `<text x="${x(N) + 8}" y="${q}" fill="#E4E7EC" font-weight="700" font-style="italic">${esc(s.n)}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Points by round"><g font-size="12" fill="#8B949E">${g}</g>${ls}<g font-size="13">${lb}</g></svg>`;
}
function s5Stand(S) {
  const N = S.results.length, AT = S.allTeams || S.teams, tm = id => AT.find(t => t.id === id), codes = S.cal.map((_, i) => S5_CODE(S, i)), raced = {};
  S.results.forEach(r => r && [r.rows, r.sprint || []].forEach(rs => rs.forEach(x => { const m = raced[x.id] = raced[x.id] || {}; m[x.team] = (m[x.team] || 0) + 1; })));
  const teamOf = d => d.team && tm(d.team) ? d.team : (Object.entries(raced[d.id] || {}).sort((a, b) => b[1] - a[1]).find(([t]) => tm(t)) || [null])[0];
  const cum = f => { let c = 0; return [0].concat(S.results.map(r => c += [r.rows, r.sprint || []].reduce((a, rs) => a + rs.reduce((q, x) => q + (f(x) ? x.pts || 0 : 0), 0), 0))); };
  const D = S.drivers.map(d => ({ d, t: tm(teamOf(d)) || { color: '#28303D', name: '' }, c: cum(x => x.id === d.id) })), me = d => S.cur && (G.player ? d.team === G.player : d.id === G.follow), col = c => `--tc:${c};--ti:${dkInk(c)}`;
  const was = N > 1 ? D.slice().sort((a, b) => b.c[N - 1] - a.c[N - 1]) : null, mv = (o, i) => { if (!was) return '·'; const q = was.indexOf(o) - i; return o.c[N - 1] === 0 && o.c[N] === 0 ? '·' : q > 0 ? '+' + q : q < 0 ? '−' + -q : '·'; };
  const lead = D[0] ? D[0].d.pts : 0, nmc = {}; D.forEach(o => { const k = tvSur(o.d.name.replace(/ [🏆✕]$/u, '')); nmc[k] = (nmc[k] || 0) + 1; });
  const nm = o => { const n = o.d.name.replace(/ [🏆✕]$/u, ''), k = tvSur(n); return (nmc[k] > 1 ? n[0] + '. ' : '') + k; };
  const cell = r => !r ? '<td class="w"></td>' : r.out ? `<td class="w r">${/disq/i.test(r.out) ? 'DSQ' : 'RET'}</td>` : `<td class="w ${r.pos === 1 ? 'p' : r.pos <= 3 ? 'g' : r.pts > 0 ? '' : 'm'}">${r.pos}</td>`;
  const dr = `<table class="s5st2"><thead><tr><th class="k0">Pos</th><th class="l k1">Driver</th><th>Move</th>${codes.map((c, i) => `<th class="${i < N ? '' : 'td'}" title="${esc(S.cal[i][0])}">${c}</th>`).join('')}<th class="n">Gap</th><th class="n k9">Pts</th></tr></thead><tbody>${D.map((o, i) => `<tr class="${me(o.d) ? 'me' : ''}" style="${col(o.t.color)}" data-prof="${o.d.id}"><td class="k0">${i + 1}</td><td class="l k1"><span class="s5nm">${esc(nm(o))}</span></td><td class="w">${mv(o, i)}</td>${S.cal.map((_, k) => S.results[k] ? cell(S.results[k].rows.find(x => x.id === o.d.id)) : '<td class="w td"></td>').join('')}<td class="n">${i === 0 ? 'Leader' : '−' + (Math.round((lead - o.d.pts) * 10) / 10)}</td><td class="n k9"><b>${o.d.pts}</b></td></tr>`).join('')}</tbody></table>`;
  const tMax = Math.max(1, ...S.teams.map(t => t.pts)), tcode = o => { const r = S.results.flatMap(r => r.rows).find(x => x.id === o.d.id); return r && r.code || (G.drivers[o.d.id] && G.drivers[o.d.id].code) || nm(o).slice(0, 3); };
  const cn = `<table class="s5st2 c"><thead><tr><th class="k0">Pos</th><th class="l k1">Team</th><th class="l">Split between drivers</th><th class="n k9">Pts</th></tr></thead><tbody>${S.teams.map((t, i) => { const by = {}; S.results.forEach(r => [r.rows, r.sprint || []].forEach(rs => rs.forEach(x => { if (x.team === t.id) by[x.id] = (by[x.id] || 0) + (x.pts || 0); }))); const two = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id, p]) => { const o = D.find(q => q.d.id === id); return [o ? tcode(o) : id.slice(0, 3).toUpperCase(), Math.round(p * 10) / 10]; });
    return `<tr class="${S.cur && t.id === G.player ? 'me' : ''}" style="${col(t.color)}" data-tprof="${t.id}"><td class="k0">${i + 1}</td><td class="l k1"><span class="s5nm">${esc(t.name)}</span></td><td class="w l"><div class="s5sb"><span>${two[0] ? `${esc(two[0][0])} ${two[0][1]}` : ''}</span><i><em style="width:${two[0] ? two[0][1] / tMax * 100 : 0}%"></em><em style="width:${two[1] ? two[1][1] / tMax * 100 : 0}%"></em></i><span>${two[1] ? `${esc(two[1][0])} ${two[1][1]}` : ''}</span></div></td><td class="n k9"><b>${t.pts}</b></td></tr>`; }).join('')}</tbody></table>`;
  const ST = D.map(o => { const a = [0, 0, 0, 0]; S.results.forEach(r => { const x = r.rows.find(q => q.id === o.d.id); if (!x) return; if (x.out) a[3]++; else { if (x.pos === 1) a[0]++; if (x.pos <= 3) a[1]++; } if (r.fastest && r.fastest.code === x.code) a[2]++; }); return { o, a }; }).sort((p, q) => q.a[0] - p.a[0] || q.a[1] - p.a[1] || q.o.d.pts - p.o.d.pts).slice(0, 8);
  const sf = `<table class="s5st2"><thead><tr><th class="l">Driver</th><th class="n">Wins</th><th class="n">Podiums</th><th class="n">Fastest</th><th class="n">Ret</th></tr></thead><tbody>${ST.map(({ o, a }) => `<tr class="${me(o.d) ? 'me' : ''}" style="${col(o.t.color)}" data-prof="${o.d.id}"><td class="l"><span class="s5nm">${esc(nm(o))}</span></td>${a.map(v => `<td class="n">${v || '·'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const seen = {}, dl = D.slice(0, 7).map(o => ({ n: tcode(o), col: o.t.color, c: o.c, me: me(o.d), d: (seen[o.t.name] = (seen[o.t.name] || 0) + 1) > 1 })), tl = S.teams.slice(0, 6).map(t => ({ n: t.name.toUpperCase(), col: t.color, c: cum(x => x.team === t.id), me: S.cur && t.id === G.player }));
  const key = '<span class="s5ky"><span class="p">Win</span><span class="g">Podium</span><span>Points</span><span class="m">No points</span><span class="r">Retired</span></span>';
  const none = '<div class="p3empty">This fills in after the first race</div>', ph = s5Phone();
  return `<div class="s5-sgrid"><div class="s5-col a"><section class="s5-sd"><div class="s5-hd"><h2>Drivers</h2>${key}</div><div class="dk-scroll">${dr}</div></section><section class="s5-sg"><div class="s5-hd"><h2>Points by round <small>top seven</small></h2></div>${N ? s5Lines(dl, codes, N, ph ? 380 : 1200, ph ? 240 : 236, 46) : none}</section></div>
  <div class="s5-col b"><section class="s5-sc"><div class="s5-hd"><h2>Constructors</h2></div><div class="dk-scroll">${cn}</div></section><section class="s5-ss"><div class="s5-hd"><h2>Season so far</h2></div>${N ? sf : none}</section><section class="s5-sg"><div class="s5-hd"><h2>Constructors by round</h2></div>${N ? s5Lines(tl, codes, N, ph ? 380 : 600, ph ? 230 : 214, 110) : none}</section></div></div>`;
}
