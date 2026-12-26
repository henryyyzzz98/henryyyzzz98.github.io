// ===================== THE LIVE SCREEN =====================
// Practice, qualifying and the race share one screen: the driver list with four tabs (Lap, Sector, Tyre, Grid; in a weekend
// format its board takes the place of Grid), the session, the track map, race control, the pit stops (or who is on track) and
// the bottom panel. The panels are filled by id in dkUpdate(), so the engine, the formats and the rules plug into the same ids:
//   #dktable the list · #dkfmt a format's board · #dkflag #dksess #dkclk #s5sub the session · #cv the map · #p3-rc race control
//   #s5pit pit stops or cars on track · #p3-pace the bottom panel · #rctl the speed buttons
const S5 = { rc: 'all', blue: true, pane: 'pace', qpane: 'graph', h2: 'h2match', menu: false };
try { Object.assign(S5, JSON.parse(localStorage.getItem('cd_s5') || '{}')); S5.menu = false; } catch (e) { }
const s5Save = () => { try { localStorage.setItem('cd_s5', JSON.stringify({ rc: S5.rc, blue: S5.blue, pane: /^(wall|board)$/.test(S5.pane) ? 'pace' : S5.pane, qpane: S5.qpane })); } catch (e) { } };
const s5Phone = () => window.innerWidth < 900;
const s5Comp = () => G.year >= 1971;                       // dry compounds are shown from the slick-tyre years on
const s5Ty = t => { const [l, c] = TYRE_LETTER[t] || ['?', '#8B949E']; return `<b style="color:${c}">${l}</b>`; };
const s5Wet = t => t === 'I' || t === 'W';
const s5Live = kind => kind === 'race' ? RACE : curQS().live;
// surname in capitals, with an initial when two drivers in the session share it
function s5Nm(c, S) {
  if (!S._s5n || S._s5n.n !== S.cars.length) { const m = {}; S.cars.forEach(x => { const k = tvSur(x.d.name); m[k] = (m[k] || 0) + 1; }); Object.defineProperty(S, '_s5n', { value: { n: S.cars.length, m }, configurable: true, writable: true, enumerable: false }); }
  const k = tvSur(c.d.name); return (S._s5n.m[k] > 1 ? c.d.name[0] + '. ' : '') + k;
}
const s5Me = c => c.player || c.fav;
const s5Col = c => `--tc:${c.t.color};--ti:${dkInk(c.t.color)}`;
const s5First = n => n.slice(0, Math.max(0, n.toUpperCase().lastIndexOf(tvSur(n))));   // the first names

// ---------- drawings ----------
const S5_ICO = {
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z"/>',
  rain: '<path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 5.3 4.4 4.4 0 0 0 7 14z"/><path d="M8 18l-1 3M12.5 18l-1 3M17 18l-1 3"/>', drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
  gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="M12 14l4-5"/>', wind: '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/>', check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.8 2.7L16 9.6"/>',
  pin: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.4 2"/>', flag: '<path d="M5 21V4h13l-2.4 4.4L18 13H5"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.2v.1"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.4M12 7.7v.1"/>', music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8M7 6H4c0 3 1 4.6 3.4 5M17 6h3c0 3-1 4.6-3.4 5"/>', cog: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  dots: '<path d="M5 12v.1M12 12v.1M19 12v.1" stroke-width="3.4"/>', pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="4"/>', skip: '<path d="M5 6l6 6-6 6zM12 6l6 6-6 6z" fill="currentColor"/><path d="M20 6v12"/>'
};
const s5Ico = (k, c = 'currentColor') => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S5_ICO[k]}</svg>`;
// a tyre: a ring in the colour of the compound; one with a loose end is a set that was used before
function s5Tyre(t, used) {
  const known = s5Comp() || s5Wet(t), [l, c] = known && TYRE_LETTER[t] || ['', '#8B949E'];
  return `<svg class="tyi" viewBox="0 0 26 26" fill="none" stroke="${c}" stroke-width="3.2" role="img" aria-label="${known && TYRES[t] ? TYRES[t].name : 'Tyres'}${used ? ', used set' : ''}"><path d="M15.6 4.4a9 9 0 0 1 4 14.6M10.4 21.6a9 9 0 0 1-4-14.6M9 4.9a9 9 0 0 0-2.6 2.1M17 21.1a9 9 0 0 0 2.6-2.1"/>${used ? '<path d="M18.2 5.2l3-3M4.8 20.8l3-3" stroke-width="2.6"/>' : ''}<text x="13" y="17.2" text-anchor="middle">${l}</text></svg>`;
}

// ---------- mini sectors and gaps ----------
// The lap is cut into short pieces (one about every 220 m). A car's time over a piece against its own best and the best of all gives
// the colour of the little blocks, and the same piece timed for two cars gives the gap between them. It only reads the race.
const s5Pieces = L => clamp(Math.round(L / 660), 5, 10);   // in each sector
function s5Mark(S, c, k, t, M, slow) {   // car c passes the end of piece k (counted from the start line) at time t
  const m = c._tm || (c._tm = { k: null, t: [], b: [], c: [] }), j = ((k % M) + M) % M, i = (j + M - 1) % M, d = m.k === k - 1 && m.t[i] != null ? t - m.t[i] : null;
  if (i === 0) m.c = [];
  if (d != null) {
    let q = 'y'; const B = S._mb || (S._mb = []);
    if (c.pitT > 0) q = 'x'; else if (k > M && !slow) { if (B[i] == null || d <= B[i]) { B[i] = +d.toFixed(3); q = 'p'; } else if (m.b[i] == null || d <= m.b[i]) q = 'g'; if (m.b[i] == null || d < m.b[i]) m.b[i] = +d.toFixed(3); }
    m.c[i] = q;
  }
  m.t[j] = +t.toFixed(3); m.k = k;
}
// practice and qualifying: the lap a car is on, piece by piece as it gets there (upto: how many pieces he has done)
function s5QFill(S, c, r, upto) {
  const n = s5Pieces(S.L), id = r.start.toFixed(1), B = S._mb || (S._mb = []); let q = c._qm; r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + id); if (!q || q.id !== id) q = c._qm = { id, c: [], b: (q && q.b) || [] };
  for (let i = q.c.length; i < upto; i++) { const d = r._sp[Math.floor(i / n)] / n * (1 + (seeded(c.d.id + ':' + id + ':' + i)() - 0.5) * 0.012); let k = 'y'; if (B[i] == null || d <= B[i]) { B[i] = d; k = 'p'; } else if (q.b[i] == null || d <= q.b[i]) k = 'g'; if (q.b[i] == null || d < q.b[i]) q.b[i] = d; q.c[i] = k; }
  return q.c;
}
function s5QMini(S, c) {
  const r = c.phase === 'flying' && dkQRun(S, c); if (r) return s5QFill(S, c, r, Math.min(3, c.frac * 3) * s5Pieces(S.L) | 0);
  return c._qm && /^(garage|in)$/.test(c.phase) ? c._qm.c : [];   // his last lap stays until he goes out again
}
function s5Blocks(kind, S, c) {
  const n = s5Pieces(S.L), q = kind === 'race' ? c.out || !c._tm ? [] : c._tm.c : s5QMini(S, c), o = [];
  for (let s = 0; s < 3; s++) { let h = ''; for (let i = 0; i < n; i++) h += `<i class="${q[s * n + i] || ''}"></i>`; o.push(`<span class="bl">${h}</span>`); }
  return o;
}
// [value, 'p'|'g'|'y'|''] for each sector: of this lap once it is done, before that of the lap before
function s5Sec(kind, S, c) {
  const SB = S._bs || []; let now = [null, null, null];
  if (kind === 'race') now = c._cs || now;
  else { const r = c.phase === 'flying' && dkQRun(S, c); if (r) { r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + r.start.toFixed(1)); now = [0, 1, 2].map(i => c.frac >= (i + 1) / 3 ? r._sp[i] : null); } }
  return [0, 1, 2].map(i => { const x = now[i] != null ? now[i] : c._ls ? c._ls[i] : null; return x == null || x > S.track.base * 1.5 ? [null, ''] : [x, SB[i] != null && x - SB[i] < 1e-6 ? 'p' : c._bs && c._bs[i] != null && x - c._bs[i] < 1e-6 ? 'g' : 'y']; });
}
// seconds from car a to car c behind it, at the last piece of track both have passed (null: a lap or more)
function s5Gap(a, c) {
  const M = s5Pieces(RACE.L) * 3, x = a._tm, y = c._tm, est = Math.max(0.05, (a.dist - c.dist) / (RACE.L / c.curLT));
  if (x && y && x.k != null && y.k != null) { if (x.k - y.k >= M) return null; if (x.k >= y.k) { const d = y.t[((y.k % M) + M) % M] - x.t[((y.k % M) + M) % M]; if (d > 0 && (est > 8 || Math.abs(d - est) < 4)) return d; } }
  return a.dist - c.dist > RACE.L ? null : est;
}
// what the interval column says: [to the car ahead, to the leader]
function s5Gaps(kind, S, ord) {
  const m = new Map(), lead = ord[0];
  if (kind !== 'race') {
    ord.forEach((c, i) => { const a = ord[i - 1]; m.set(c, S.cu ? [i ? cuInt(ord, i, S) : '--', i ? cuGap(c, lead, S) : ''] : c.best == null || i === 0 || a.best == null ? ['--', ''] : ['+' + (c.best - a.best).toFixed(3), '+' + (c.best - lead.best).toFixed(3)]); });
    return m;
  }
  let sum = 0;
  ord.forEach((c, i) => {
    if (isElimCar(c)) return m.set(c, ['ELIM', c.elimLap != null ? 'LAP ' + c.elimLap : '']);
    if (c.out) return m.set(c, ['OUT', String(c.out).toUpperCase()]);
    if (RACE.red && !c.finished) return m.set(c, RACE.red.phase === 'form' ? ['GRID', 'P' + (i + 1)] : [c.rfIn ? 'PIT LANE' : 'TO PITS', '']);
    if (c.parked) return m.set(c, [c.fly ? 'FLY LAP' : 'GARAGE', '']);
    if (!i) return m.set(c, [c.pitT > 0 ? 'IN PIT' : '--', '']);
    const g = RACE.started ? s5Gap(ord[i - 1], c) : null, laps = Math.floor((lead.dist - c.dist) / RACE.L);
    sum = g == null || sum == null ? null : sum + g;
    m.set(c, [c.pitT > 0 ? 'IN PIT' : !RACE.started ? '--' : g == null ? '+1 LAP' : '+' + g.toFixed(3), !RACE.started ? '' : laps >= 1 || sum == null ? `+${Math.max(1, laps)}L` : '+' + sum.toFixed(3)]);
  });
  return m;
}
function s5State(kind, c) {
  if (isElimCar(c)) return ['Eliminated', ''];
  if (kind === 'race') return c.out ? ['Out', ''] : c.finished ? ['Finished', ''] : c.pitT > 0 ? ['In pit', 'on'] : c.pitReq ? ['Boxing', 'on'] : ['On track', 'fly'];
  return c.elim || c.out ? ['Out', ''] : c.phase === 'crashed' ? ['Stopped', ''] : c.phase === 'garage' ? ['Garage', ''] : c.phase === 'flying' ? ['Flying', 'fly'] : c.phase === 'out' ? ['Out lap', 'on'] : ['In lap', 'on'];
}
const S5_ST = { Garage: 'PIT', 'Out lap': 'OUT', 'In lap': 'IN', Flying: 'LAP', Stopped: 'STOP', Out: 'OUT', Eliminated: 'ELIM' };

// ---------- the driver list ----------
const s5Tr = (c, cls) => `<tr class="${s5Me(c) ? 'me ' : ''}${c.out || c.elim ? 'out ' : ''}${cls || ''}" data-a="follow" data-v="${c.d.id}" title="${esc(c.d.name)}, ${esc(c.t.name)}. ${c.fav ? 'Click to stop following' : 'Click to follow'}">`;
const s5Drv = (c, i) => `<td class="d"><div><b>${i + 1}</b><i style="background:${c.t.color}"></i><span>${esc(c.d.code)}</span>${RACE && RACE.wc && WK.wc && WK.wc.v2 && RACE.cars.includes(c) ? wcGKBadge(c.d.id) : ''}</div></td>`;
const s5T = v => v == null ? '--' : dkT(v);
const s5Two = (a, b, k = '') => `<div class="two"><b class="${k}">${a}</b><small>${b}</small></div>`;
const s5Num = v => v == null ? '--' : v.toFixed(3);
const s5Used = c => { const s = c.stints && c.stints[c.stints.length - 1]; return s5SetAge(s && s.w == null && !c.laps ? { w: c.wear } : s); };   // (on the grid the set's wear is not noted yet)
// how many laps a set had done before it was fitted (a run in qualifying takes about 6% off a set each lap)
const s5SetAge = s => s && s.w > 0.02 ? Math.max(1, Math.round(s.w / 0.06)) : 0;
const s5QTyre = (S, c) => S.fp && c.tyre ? c.tyre : S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S';
function s5TyCell(kind, S, c) {
  if (kind === 'race') { const u = s5Used(c); return `<div class="ty">${s5Tyre(c.tyre, u)}<span>${c.stops}PIT<br>${c.age + u}LAP</span></div>`; }
  const st = s5State(kind, c)[0]; return `<div class="ty">${s5Tyre(s5QTyre(S, c))}<span>${S.cu ? c.cuL || 0 : c.laps}LAP<br><em class="${st === 'Flying' ? 'g' : ''}">${S5_ST[st] || ''}</em></span></div>`;
}
const s5Last = (kind, c) => kind === 'race' ? c.lastLap : c.last;
const s5Cut = (kind, S, ord) => kind !== 'race' && S.cut ? ord.length - S.cut : -1;
function s5LapTab(kind, S, ord) {
  const g = s5Gaps(kind, S, ord), cut = s5Cut(kind, S, ord);
  return `<table class="s5t lap"><thead><tr><th>Driver</th><th>Interval</th><th>Lap time</th><th>Mini sector</th><th>Tyre</th></tr></thead><tbody>${ord.map((c, i) => {
    const b = s5Blocks(kind, S, c), x = s5Sec(kind, S, c);
    return `${s5Tr(c, i === cut ? 'cut' : '')}${s5Drv(c, i)}<td>${s5Two(...g.get(c).map(esc))}</td><td>${s5Two(s5T(s5Last(kind, c)), s5T(c.best))}</td><td><div class="ms">${b.map((h, k) => `<span class="${x[k][1]}">${h}<em>${s5Num(x[k][0])}</em></span>`).join('')}</div></td><td>${s5TyCell(kind, S, c)}</td></tr>`; }).join('')}</tbody></table>`;
}
function s5SecTab(kind, S, ord) {
  const g = s5Gaps(kind, S, ord), cut = s5Cut(kind, S, ord), mx = [0, 1, 2].map(k => Math.max(...S.cars.map(c => c.p3v && c.p3v[k] || 0))), h = n => `<th class="se"><span>S${n}</span><i>/</i><small>BEST</small></th>`;
  return `<table class="s5t sec"><thead><tr><th>Driver</th><th class="hp">Interval</th><th class="hp">Lap time</th>${h(1)}${h(2)}${h(3)}<th class="sp">Spd 1</th><th class="sp">Spd 2</th><th class="sp">Spd 3</th></tr></thead><tbody>${ord.map((c, i) => `${s5Tr(c, i === cut ? 'cut' : '')}${s5Drv(c, i)}<td class="hp">${s5Two(...g.get(c).map(esc))}</td><td class="hp">${s5Two(s5T(s5Last(kind, c)), s5T(c.best))}</td>${s5Sec(kind, S, c).map(([v, k], j) => `<td>${v == null ? '--' : `<div class="two"><span class="x ${k}">${v.toFixed(3)}</span><small>${s5Num(c._bs && c._bs[j])}</small></div>`}</td>`).join('')}${[0, 1, 2].map(k => { const l = c.p3l && c.p3l[k], b = c.p3v && c.p3v[k]; return `<td class="v ${!l ? '' : l >= mx[k] ? 'p' : l >= b ? 'g' : 'y'}">${l ? Math.round(l) : '--'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
}
// the sets a driver has used: [{ tyre, from, to, used, best, bl }] in laps, or in seconds of the session outside a race
function s5Stints(kind, S, c) {
  if (kind === 'race') {
    const L = c.stints || [{ tyre: c.tyre, from: 0 }], end = c.out && c.dnfLap != null ? c.dnfLap : c.laps;
    return L.map((s, i) => { const to = L[i + 1] ? L[i + 1].from : end, o = { tyre: s.tyre, from: s.from, to, used: L[i + 1] ? s5SetAge(s) : s5Used(c), best: null, bl: null };
      for (let n = s.from + 1; n <= to; n++) { const v = c.cross[n] != null && c.cross[n - 1] != null && !(c.p3del && c.p3del.has && c.p3del.has(n)) ? c.cross[n] - c.cross[n - 1] : null; if (v != null && (o.best == null || v < o.best)) { o.best = v; o.bl = n; } }
      return o; });
  }
  const o = []; (c.runs || []).forEach(r => {
    if (S.t < r.start) return; const end = r.start + r.OL + r.fly + r.IL, p = o[o.length - 1], now = Math.min(S.t, end), t = S.t >= r.start + r.OL + r.fly && !r.aborted && !r.crash && !r.slow && c.best != null && r.fly >= c.best - 1e-6 ? r.fly : null;   // (a quicker one was deleted)
    if (p && r.start - p.end < 2) { p.to = now; p.end = end; p.n += S.t > r.start + r.OL ? 1 : 0; if (t != null && (p.best == null || t < p.best)) p.best = t; }
    else o.push({ tyre: r.ty || s5QTyre(S, c), from: r.start, to: now, end, n: S.t > r.start + r.OL ? 1 : 0, best: t });
  });
  return o;
}
function s5Bar(kind, S, c) {
  const L = s5Stints(kind, S, c), race = kind === 'race', N = race ? RACE.laps : S.dur < 1e5 ? S.dur : Math.max(600, S.t), W = 486, x = v => clamp(v / N, 0, 1) * W, lab = v => race ? v : Math.floor(v / 60);
  let bars = '', last = -99; const marks = [], end = L.length ? x(L[L.length - 1].to) : 0;
  L.forEach((s, i) => { const a = x(s.from) + (i && race ? 1.5 : 0), b = x(s.to) - (i < L.length - 1 && race ? 1.5 : 0); if (s.to > s.from) bars += `<rect x="${a.toFixed(1)}" y="22" width="${Math.max(1.5, b - a).toFixed(1)}" height="10" rx="3" fill="${s5Comp() || s5Wet(s.tyre) ? TYRES[s.tyre].col : '#8B949E'}"/>`;
    const p = x(s.from); if (p - last >= 22 && (end - p >= 22 || !p)) { marks.push([p, lab(s.from)]); last = p; } });
  if (end > 8 && (race || L[L.length - 1].n)) marks.push([end, lab(L[L.length - 1].to)]);
  return `<svg class="tyb" viewBox="0 0 ${W} 34" role="img" aria-label="Tyre stints of ${esc(c.d.name)}"><rect x="0" y="22" width="${W}" height="10" rx="3" fill="#28303D"/>${bars}${marks.map(([p, t]) => `<text x="${clamp(p, 5, W - 11).toFixed(1)}" y="13" text-anchor="middle">${t}</text>`).join('')}</svg>`;
}
const s5TyTab = (kind, S, ord) => `<table class="s5t tyr"><tbody>${ord.map((c, i) => `${s5Tr(c, DK.tip === c.d.id ? 'hov' : '')}${s5Drv(c, i)}<td>${s5TyCell(kind, S, c)}</td><td>${s5Bar(kind, S, c)}</td></tr>${s5Phone() && DK.tip === c.d.id ? `<tr class="tiprow"><td colspan="3">${s5Tip(kind, S, c)}</td></tr>` : ''}`).join('')}</tbody></table>`;
// the table under a driver on the Tyre tab: every set, how old it was, and his best lap on it
function s5Tip(kind, S, c) {
  const L = s5Stints(kind, S, c), race = kind === 'race', nm = t => s5Comp() || s5Wet(t) ? TYRES[t].name : 'Tyres', dot = t => `<i class="dt" style="border-color:${s5Comp() || s5Wet(t) ? TYRES[t].col : '#8B949E'}"></i>`;
  const sets = race && c.player !== undefined && WK.sets && WK.sets[c.d.id] && s5Comp() ? ['S', 'M', 'H'].map(k => { const v = setsLeft(c.d.id, k); return v && (v.fresh || v.used) ? `<span>${s5Ty(k)} ${v.fresh} new${v.used ? `, ${v.used} used` : ''}</span>` : ''; }).join('') : '';
  return `<table class="s5tip"><thead><tr><th><b><i style="background:${c.t.color}"></i>${esc(c.d.code)}</b></th><th>Compound</th>${race ? '<th>Total<br>age</th><th>Stint<br>age</th><th>Start<br>age</th>' : '<th>From</th><th>Laps</th>'}<th>Best<br>lap time</th></tr></thead><tbody>${L.map((s, i) => `<tr><td>#${i + 1}</td><td class="cp"><span>${dot(s.tyre)}${nm(s.tyre)}</span></td>${race ? `<td>${s.to - s.from + s.used}</td><td>${s.to - s.from}</td><td>${s.used || 'NEW'}</td>` : `<td>${fmtClock(s.from)}</td><td>${s.n}</td>`}<td>${s.best == null ? '--' : s5T(s.best) + (s.bl ? ` (${s.bl}L)` : '')}</td></tr>`).join('') || `<tr><td colspan="${race ? 6 : 5}">No laps yet</td></tr>`}</tbody></table>${sets ? `<div class="s5sets"><span class="mut">Sets left</span>${sets}</div>` : ''}`;
}
// the grid: of this race, or in practice and qualifying as it would be now
function s5Grid(kind, S, ord) {
  let L;
  if (kind === 'race') L = RACE.cars.slice().sort((a, b) => (a.grid || 99) - (b.grid || 99));
  else { const Q = curQS(), id = new Set(ord.map(c => c.d.id)), add = r => (r || []).map(x => x.e).filter(e => !id.has(e.d.id)); L = ord.concat(S.fp ? [] : (S.stage || Q.stage) > 2 ? add(Q.out2) : [], S.fp ? [] : add(Q.out1)); }
  return `${kind === 'race' ? '' : `<p class="s5grp">${S.fp ? 'The grid if this were qualifying' : 'The grid as it stands'}</p>`}<div class="s5gr">${L.map((c, i) => { const f = s5First(c.d.name); return `<div class="${s5Me(c) ? 'me' : ''}" data-a="follow" data-v="${c.d.id}"><b>${i + 1}</b><i></i><span>${c.d.num ? c.d.num + '. ' : ''}${esc(f)}${esc(c.d.name.slice(f.length).toUpperCase())}</span><small style="color:${s5Light(c.t.color)}">${esc(c.t.name)}</small></div>`; }).join('')}</div>`;
}
const S5_LIGHT = {};   // a team colour light enough to read as text
function s5Light(h) {
  if (S5_LIGHT[h]) return S5_LIGHT[h]; const hex = /^#[0-9a-f]{6}$/i.test(h) ? h : '#8B949E', v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), lum = a => a.map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  let a = v; for (let k = 0; k < 40 && (lum(a) + 0.05) / 0.0606 < 4.6; k++) a = v.map(x => Math.round(x + (255 - x) * k / 40)); return (S5_LIGHT[h] = `rgb(${a.join()})`);
}
function dkOrderTable(kind, S, ord) { return ({ sector: s5SecTab, tyre: s5TyTab, grid: s5Grid }[DK.tab] || s5LapTab)(kind, S, ord); }
// the name of the fourth tab when a weekend format has its own board
const S5_FMT = { "Constructor's Challenge": 'Constructors', 'The Ladder': 'Ladder', 'Time Hotel': 'Hotel', 'King of Survival': 'Survival' };
const s5Fmt = (kind, S) => { const n = kind === 'race' ? fmtOfRace(RACE) : S && S.h2h ? 'Head to Head' : null; return n ? S5_FMT[n] || n : null; };

// ---------- the frame ----------
function s5Title(kind, S) {
  if (kind === 'race') return RACE.sprint ? 'Sprint' : 'Race';
  if (S.h2h) return 'Head To Head'; const n = /(\d)/.exec(S.label || '');
  return S.fp ? (WK.sprint ? 'Practice' : 'Practice ' + (n ? n[1] : '')) : /^SQ/.test(S.label) ? 'Sprint Qualifying' : 'Qualifying';
}
const S5_PANES = { wall: ['Pit wall', 'your cars'], board: ['Pit boards', 'no team radio before 1985', 'Boards'], pace: ['Race pace', 'against the median car on each lap', 'Pace'], pos: ['Positions', 'on every lap'], laps: ['Lap times', 'purple: fastest of all, green: own best'], tyres: ['Tyres', 'wear, temperature and fuel of every car'], speed: ['Speed', 'fastest through the speed trap'], pred: ['Predictions', 'where every car is heading'], graph: ['Speed graph', 'against the fastest lap'], run: ['Running order', 'the matchups to come', 'Order'] };
function s5PaneList(kind, S) {
  if (kind !== 'race') return ['graph', 'laps', 'speed'].concat(S.h2h ? ['run'] : []);
  return (RACE.cars.some(c => c.player) ? ['wall'] : []).concat(e16on('e16Board') && e15RadioMode(G.year) === 'board' && RACE.cars.some(c => c.player || c.fav) ? ['board'] : [], 'pace', 'pos', 'laps', 'tyres', 'speed', simC('e3Pred') && !RACE.th ? ['pred'] : []);
}
const s5PaneNow = (kind, S) => { const L = s5PaneList(kind, S), k = kind === 'race' ? S5.pane : S5.qpane; return L.includes(k) ? k : L[0]; };
function deskLive(kind) {
  const S = s5Live(kind), race = kind === 'race', fmt = s5Fmt(kind, S), mine = race && RACE.cars.some(c => c.player);
  if (fmt && DK._fmt !== S) { DK._fmt = S; DK.tab = 'fmt'; }   // a format's board opens first
  if (!/^(lap|sector|tyre|grid|fmt)$/.test(DK.tab) || (DK.tab === 'fmt' && !fmt)) DK.tab = 'lap'; if (fmt && DK.tab === 'grid') DK.tab = 'fmt';
  if (mine && S5._w !== RACE) { S5._w = RACE; S5.pane = 'wall'; }   // so does your pit wall
  const pane = s5PaneNow(kind, S), P = S5_PANES[pane], tabs = [['lap', 'Lap'], ['sector', 'Sector'], ['tyre', 'Tyre'], fmt ? ['fmt', fmt] : ['grid', 'Grid']];
  return `<div class="dk s5 ${mine ? 's5-mine' : ''}" id="dk">
  <header class="s5-top"><span class="dk-spd" id="rctl">${dkSpd()}</span>
    <button class="s5-more" data-a="dkmenu" aria-label="More">${s5Ico('dots')}</button>
    <div class="dk-btns ${S5.menu ? 'open' : ''}">${MUS.fail[race ? 'r' : 'q'] ? '' : `<button data-a="mustog" class="wp-mus ${MUS.on ? '' : 'off'}">${s5Ico('music')}Music</button>`}${race ? `<button data-a="lcsopen" title="Live championship standings">${s5Ico('cup')}Standings</button>` : ''}<button class="set" data-a="dkmodal" data-v="settings">${s5Ico('cog')}Settings</button></div>
    <button class="s5-wx" id="s5wx" data-a="dkmodal" data-v="weather" title="Weather forecast"></button></header>
  <div class="s5-grid">
    <section class="s5-list ${DK.tab === 'fmt' ? 'fmt' : ''}" id="dkorder"><div class="dk-tabs">${tabs.map(([k, v]) => `<button class="${DK.tab === k ? 'on' : ''}" data-a="dktab" data-v="${k}">${esc(v)}</button>`).join('')}</div><div class="s5-scr" id="dktable"></div><div class="s5-scr dk-fmt" id="dkfmt"></div><div class="s5-pop" id="s5pop" hidden></div></section>
    <section class="s5-info" id="s5info"><div class="s5-ih"><i></i><div><div class="tp"><span id="dkflag"></span><b id="dksess"></b></div><h1>${esc(dkGpName(G, WK.round, WK.track))} : ${esc(s5Title(kind, S))}</h1><div class="s5-sub" id="s5sub"></div>
      <div class="s5-chips"><span id="s5live"></span><span class="nm">${s5Ico('pin')}<em>${esc(WK.track.name || WK.track.short)}</em></span><span>${s5Ico('clock')}<em id="dkclk"></em></span><span id="s5drs" class="cy" hidden>DRS</span></div></div></div>
      <div id="s5lap"></div><div id="rbanner" class="${raceBanner ? 'banner' : ''}">${raceBanner ? esc(raceBanner) : ''}</div></section>
    <section class="s5-map"><div class="dk-mapbox"><canvas id="cv"></canvas>${race ? `<div class="gantry dk-gantry ${RACE.started && !(LIGHTS && LIGHTS.phase === 'out') ? 'gone' : ''}" id="gantry">${[0, 1, 2, 3, 4].map(() => '<div class="glamp"><i></i><i></i></div>').join('')}</div><div class="lomsg" id="lomsg"></div>` : ''}</div></section>
    <section class="s5-rc"><div class="s5-hd"><h2>Race Control</h2>${race ? `<button class="s5-sw ${S5.blue ? 'on' : ''}" data-a="dkblue" role="switch" aria-checked="${S5.blue}">Blue flag<i></i></button>` : ''}<select data-dkc="dkrc" aria-label="Which messages">${[['all', 'All'], ['flag', 'Flags'], ['stw', 'Stewards'], ['lap', 'Lap times'], ['pen', 'Penalties']].map(([k, v]) => `<option value="${k}" ${S5.rc === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="s5-scr" id="p3-rc"></div></section>
    <section class="s5-pit"><div class="s5-hd"><h2>${race ? 'Pit Stops' : 'On Track'}</h2><span id="s5pith"></span></div><div class="s5-scr" id="s5pit"></div></section>
    <section class="s5-data"><div class="s5-hd"><h2>${P[0]} <small>${P[1]}</small></h2><span class="s5-seg">${s5PaneList(kind, S).map(k => `<button class="${k === pane ? 'on' : ''}" data-a="dkpane" data-v="${k}">${S5_PANES[k][2] || S5_PANES[k][0]}</button>`).join('')}</span></div><div class="s5-scr p-${pane}" id="p3-pace"></div>${pane === 'board' ? '<div class="s5-scr" id="s5board"></div>' : ''}</section>
    <button class="s5-wx" id="s5wx2" data-a="dkmodal" data-v="weather" title="Weather forecast"></button>
  </div></div>`;
}

// ---------- the session ----------
const S5_FLAG = { 'GREEN FLAG': 'TRACK CLEAR', FORMATION: 'ON THE GRID' }, s5HMS = s => p3HMS(new Date(Math.max(0, Math.ceil(s)) * 1000));
const s5Timed = S => !S.h2h && !S.lapMode && !S.cu && S.dur < 1e5 && typeof S.clock === 'function';
function s5LapBar() {   // a block for every lap: green, yellow behind the Safety Car, red when stopped
  const N = RACE.laps, now = RACE.chequered || !RACE.started ? 0 : RACE.leaderLap + 1, done = RACE.chequered ? N : RACE.leaderLap, F = RACE._lf || {}; let h = '';
  for (let n = 1; n <= N; n++) h += `<i class="${n === now ? 'now ' : ''}${F[n] && n <= done + 1 ? F[n] : n <= done ? 'g' : ''}"></i>`;
  return `<div class="s5-lb" style="--n:${N};--g:${N > 120 ? 0.4 : N > 80 ? 0.8 : 1.5}" role="img" aria-label="Lap ${Math.min(N, RACE.leaderLap + 1)} of ${N}">${h}</div><div class="s5-se"><span>Start</span><span>End</span></div>`;
}
function s5QBar(S) {
  const f = clamp(S.dur < 1e5 ? 1 - S.clock() / S.dur : S.cars.length > 1 ? S.cars.filter(c => c.elim || c.out).length / (S.cars.length - 1) : 0, 0, 1), m = /^(S?Q)(\d)$/.exec(S.label || ''), k = m ? +m[2] : 0;
  const L = S.h2h ? [['Head to Head', S.h2h.H ? S.h2h.H.rounds.flatMap(R => R.matches).filter(x => x.done).length / Math.max(1, S.h2h.H.rounds.flatMap(R => R.matches).length) : 0, 1]] : m ? [1, 2, 3].map(i => [m[1] + i, i < k ? 1 : i === k ? f : 0, i === k]) : [[s5Title('quali', S), f, 1]];
  return `<div class="s5-qb">${L.map(([n, v, on]) => `<div class="${on ? 'on' : ''}"><i><em style="width:${(v * 100).toFixed(1)}%"></em></i><span>${esc(n)}</span></div>`).join('')}</div>`;
}
const S5_WIND = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function s5Wx(kind, S) {
  const W = (S.p3wx && S.p3wx[S.p3wx.length - 1]) || p3Env(kind, S), wet = S.wet || 0, c = wet > 0.6 ? 'Heavy rain' : wet > 0.25 ? 'Rain' : wet > 0.05 ? 'Damp' : 'Dry';
  return [['thermo', '#EF4444', W.air.toFixed(1) + '°C', 'Air'], ['thermo', '#F97316', W.track.toFixed(1) + '°C', 'Track'], [wet > 0.05 ? 'rain' : 'cloud', wet > 0.05 ? '#3B82F6' : '#8B949E', c, 'Condition'], ['drop', '#3B82F6', Math.round(W.hum) + '%', 'Humidity'], ['gauge', '#8B949E', Math.round(W.pres) + ' hPa', 'Pressure'], ['wind', '#00E5FF', (W.wind * 3.6).toFixed(1) + ' km/h', `Wind ${S5_WIND[Math.round(W.dir / 45) % 8]} ${Math.round(W.dir)}°`]]
    .map(([k, col, a, b]) => `<span>${s5Ico(k, col)}<span><b>${a}</b><small>${b}</small></span></span>`).join('');
}

// ---------- race control ----------
const S5_RC = { flag: /^(GRN|YEL|SC|VSC|RED|BLU)$/, stw: /^STW$/, lap: /^FL$/ };
const S5_TAG = { BLU: ['flag', '#3B82F6', 'Blue flag'], YEL: ['flag', '#EAB308', 'Yellow flag'], GRN: ['flag', '#22C55E', 'Green flag'], RED: ['flag', '#EF4444', 'Red flag'], SC: ['warn', '#EAB308', 'Safety Car'], VSC: ['warn', '#EAB308', 'Virtual Safety Car'], STW: ['warn', '#EAB308', ''], FL: ['clock', '#C084FC', ''], CHQ: ['info', '#8B949E', ''] };
function s5Feed(kind, S) {
  if (S5.rc === 'pen') return p3Pen(S);
  const f = S5_RC[S5.rc], L = (S.p3rc || []).filter(e => (S5.blue || e.tag !== 'BLU') && (!f || f.test(e.tag))).slice(0, 80);
  if (!L.length) return '<div class="p3empty">No messages yet</div>';
  return L.map(e => { const bw = /^BLACK AND WHITE/.test(e.txt), chq = /CHEQUERED/.test(e.txt), [ic, col, nm] = bw ? ['flag', '#E4E7EC', 'Black and white flag'] : chq ? ['flag', '#E4E7EC', 'Chequered flag'] : S5_TAG[e.tag] || S5_TAG.CHQ;
    return `<div class="s5-m">${s5Ico(ic, col)}<div><div class="h">${nm ? `<b>${nm}</b>` : ''}<span class="mut">${s5Ico('clock')}${p3HMS(p3Wall(kind, S, e.t))}</span>${kind === 'race' && e.lap ? `<em>LAP ${e.lap}</em>` : ''}</div><p>${esc(e.txt.replace(/ (TIMED )?AT \d\d:\d\d:\d\d$/, ''))}</p></div></div>`; }).join('');
}

// ---------- pit stops, or who is on track ----------
const s5Row = (c, sub, mid, cells, cls = '') => `<div class="s5-r ${s5Me(c) ? 'me' : ''}" data-a="follow" data-v="${c.d.id}"><i style="background:${c.t.color}"></i><div class="w"><b>${esc(c.d.code)}</b><small class="${cls}">${esc(sub)}</small></div>${mid}${cells.map(([a, b, k]) => `<div class="c"><small>${a}</small><b class="${k || ''}">${b}</b></div>`).join('')}</div>`;
function s5Pits() {
  const L = RACE.cars.flatMap(c => (c.pitLog || []).map(p => [c, p])).sort((a, b) => b[1].lap - a[1].lap), av = k => L.length ? (L.reduce((s, x) => s + x[1][k], 0) / L.length).toFixed(1) + 's' : '--';
  return [L.length ? `Lane avg. <b>${av('lane')}</b> Stop avg. <b>${av('svc')}</b>` : '', L.slice(0, 40).map(([c, p]) => s5Row(c, c.t.name, s5Tyre(p.comp), [['LAP', p.lap], ['LANE TIME', p.lane.toFixed(1) + 's'], ['STOP TIME', p.svc.toFixed(1) + 's']])).join('') || '<div class="p3empty">No stops yet</div>'];
}
function s5Track(S, ord) {
  const on = ord.filter(c => /^(flying|out|in)$/.test(c.phase) && !c.out && !c.elim), rk = { flying: 0, out: 1, in: 2 };
  return [`Cars <b>${on.length}</b>`, on.sort((a, b) => rk[a.phase] - rk[b.phase]).map(c => {
    const r = c.phase === 'flying' && dkQRun(S, c); if (!r) return s5Row(c, s5State('quali', c)[0], '', []);
    const n = Math.min(2, Math.floor(c.frac * 3)), B = c._bs || []; r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + r.start.toFixed(1));
    const d = n && B[0] != null ? [0, 1, 2].slice(0, n).reduce((s, i) => s + r._sp[i] - B[i], 0) : null;
    return s5Row(c, 'Flying lap', '', [['SECTOR', n + 1], ['LAP SO FAR', s5T(Math.max(0, S.t - r.start - r.OL)).slice(0, -2)], ['VS HIS BEST', d == null ? '--' : s5Sg(d), d == null ? '' : d <= 0 ? 'g' : 'y']], 'g'); }).join('') || '<div class="p3empty">All the cars are in the pits</div>'];
}
const s5Sg = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3);

// ---------- bottom panel: tyres ----------
function s5Tyres(ord) {
  const ers = ersOn(G);
  return `<div class="s5-key"><span><i style="background:#60A5FA"></i>Too cold</span><span><i style="background:#22C55E"></i>In the window</span><span><i style="background:#EAB308"></i>Too hot</span></div><table class="s5t tm"><thead><tr><th>Pos</th><th>Driver</th><th>Tyre</th><th>Wear</th><th>Front left</th><th>Front right</th><th>Rear left</th><th>Rear right</th><th>Fuel</th>${ers ? '<th>ERS</th>' : ''}</tr></thead><tbody>${ord.filter(c => !c.out).map((c, i) => {
    const T = e7TyreT(c), w = E5_WIN[c.tyre] || 100, k = t => t < w - 10 ? 'co' : t > w + 10 ? 'y' : 'g', wear = Math.round((c.wear || 0) * 100), u = s5Used(c), bar = (v, col) => `<div class="s5bar"><i><em style="width:${clamp(v, 0, 100)}%;background:${col}"></em></i><span>${v}%</span></div>`;
    const t4 = T ? T.map(x => Math.round(x.ts)) : c.e5 ? [0, 0, 0, 0].map(() => Math.round(c.e5.tsE)) : null;
    return `<tr class="${s5Me(c) ? 'me' : ''}" data-a="follow" data-v="${c.d.id}"><td class="mut">${i + 1}</td><td><b class="s5cd" style="${s5Col(c)}">${esc(c.d.code)}</b></td><td><div class="ty">${s5Tyre(c.tyre, u)}<span>${c.age + u} lap${c.age + u === 1 ? '' : 's'}</span></div></td><td>${bar(wear, wear >= 70 ? '#EF4444' : wear >= 55 ? '#EAB308' : '#22C55E')}</td>${[0, 1, 2, 3].map(j => `<td class="${t4 ? k(t4[j]) : ''}">${t4 ? t4[j] + '°' : '--'}</td>`).join('')}<td>${dkFuel(c, RACE).toFixed(0)} kg</td>${ers ? `<td>${bar(Math.round(c.battery || 0), '#00E5FF')}</td>` : ''}</tr>`; }).join('')}</tbody></table>` + e55ReadHtml(RACE, ord);
}
// ---------- bottom panel: speed trap ----------
function s5Speed(S) {
  const L = S.cars.map(c => ({ c, v: c.p3v && c.p3v[2] || 0 })).filter(x => x.v).sort((a, b) => b.v - a.v), m = L[0] ? L[0].v : 1;
  return L.length ? `<div class="s5vt">${L.map((x, i) => `<div><span>${i + 1}</span><b class="s5cd" style="${s5Col(x.c)}">${esc(x.c.d.code)}</b><i><em style="width:${Math.max(4, (x.v - m * 0.85) / (m * 0.15) * 100)}%;background:${x.c.t.color}"></em></i><span>${Math.round(x.v)} km/h</span></div>`).join('')}</div>` : '<div class="p3empty">No speeds yet</div>';
}
// ---------- bottom panel: lap times ----------
// every lap of the session, one column per driver
function dkPace(kind, S, ord) {
  const cars = ord.filter(c => c.laps > 0), laps = c => kind === 'race' ? dkLapTimes(c) : (c._lt || []), L = cars.map(laps), n = Math.max(0, ...L.map(x => x.length));
  if (!n) return '<div class="p3empty">Lap times appear here as cars set them</div>';
  const own = L.map(x => Math.min(...x)), all = Math.min(...own); let h = '';
  for (let k = 0; k < n; k++) h += `<tr><td class="s5lp">${k + 1}</td>${cars.map((c, i) => { const v = L[i][k]; return v == null ? '<td></td>' : `<td class="${s5Me(c) ? 'mc ' : ''}${v === all ? 'p' : v === own[i] ? 'g' : ''}">${fmtTime(v)}</td>`; }).join('')}</tr>`;
  return `<table class="s5lt"><thead><tr><th class="s5lp">Lap</th>${cars.map(c => `<th style="${s5Col(c)}">${esc(c.d.code)}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table>`;
}

// ---------- bottom panel: speed graph (practice and qualifying) ----------
// It draws one driver: the one you follow, else yours, else the best who is on a flying lap, else the leader.
function s5Ref(S, ord) {
  const pick = S.cars.find(c => c.fav && !c.out) || S.cars.find(c => c.player && !c.out && c.phase !== 'garage') || S.cars.find(c => c.player && !c.out); if (pick) return pick;
  const cur = ord.find(c => c.d.id === DK.ref); if (cur && cur.phase === 'flying') return cur;
  const c = ord.find(c => c.phase === 'flying') || cur || ord[0]; DK.ref = c.d.id; return c;
}
// speed over the lap, worked out from the circuit's speed profile and the driver's sector times
function s5Speeds(track, lt, sec) {
  const key = track.id + lt.toFixed(3) + (sec || []).map(x => x == null ? '-' : x.toFixed(3)).join(); if (S5.sk && S5.sk.has(key)) return S5.sk.get(key);
  const w = dkProf(track).w, M = 240, v = [], T = [0], km = track.km * 1000;
  for (let i = 0; i <= M; i++) { const f = i / M, s = Math.min(2, Math.floor(f * 3)), r = sec && sec[s] != null ? lt * w[s] / sec[s] : 1; v.push(km / lt * dkPAt(track, f) * r * 3.6); if (i) T.push(T[i - 1] + km / M / ((v[i] + v[i - 1]) / 7.2)); }
  if (sec && sec.every(x => x != null)) { const tot = sec[0] + sec[1] + sec[2], q = tot / T[M]; for (let i = 0; i <= M; i++) T[i] *= q; }
  S5.sk = S5.sk || new Map(); if (S5.sk.size > 60) S5.sk.clear(); const o = { v, T, M }; S5.sk.set(key, o); return o;
}
function s5Graph(kind, S, ord) {
  const c = s5Ref(S, ord), pos = ord.indexOf(c) + 1, r = c.phase === 'flying' && dkQRun(S, c), ref = S.best && S.best.c, tr = S.track, ph = s5Phone(), W = ph ? 360 : 800, H = ph ? 180 : 226, D = ph ? 70 : 82, G0 = ph ? 26 : 34, fs = ph ? 10 : 12;
  if (r) r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + r.start.toFixed(1));
  const mine = r ? s5Speeds(tr, r.fly, r._sp) : c._ls && c.last ? s5Speeds(tr, c.last, c._ls) : null, upto = r ? c.frac : 1, sp = Math.round(dkSpeed(c, kind, S) || 0), B = c._bs || [];
  const base = ref && (ref !== c || r) && ref._bs && ref._bs.every(x => x != null) ? s5Speeds(tr, ref.best, ref._ls && ref.last === ref.best ? ref._ls : null) : null;
  let g = '<div class="p3empty">The speed graph appears after the first timed lap</div>';
  if (mine || base) {
    const mx = Math.ceil(Math.max(...(mine || base).v, ...(base || mine).v) / 50) * 50, mn = Math.floor(Math.min(...(mine || base).v) / 50) * 50, X = i => (G0 + i / 240 * (W - G0)).toFixed(1), Y = v => (H - (v - mn) / (mx - mn) * (H - 10)).toFixed(1), n = Math.round(upto * 240), ln = (d, k) => d.v.slice(0, k + 1).map((v, i) => X(i) + ',' + Y(v)).join(' ');
    let gr = ''; for (let v = mn + 50; v <= mx; v += mx - mn > 250 && ph ? 100 : 50) gr += `<path d="M${G0} ${Y(v)}H${W}" stroke="#28303D"/><text x="0" y="${+Y(v) + 4}">${v}</text>`;
    [1, 2].forEach(k => gr += `<path d="M${X(80 * k)} 0V${H + D}" stroke="#4A5361" stroke-dasharray="3 4"/><text x="${+X(80 * k) + 6}" y="${H - 6}">S${k + 1}</text>`);
    let dl = ''; if (mine && base && n > 3) { const y0 = H + D / 2 + 8, Q = []; for (let i = 0; i <= n; i++) Q.push(mine.T[i] - base.T[i]); const m = Math.max(0.2, ...Q.map(Math.abs)), z = Q[n], cl = z <= 0 ? '#22C55E' : '#EAB308';
      dl = `<path d="M${G0} ${y0}H${W}" stroke="#8B949E" stroke-dasharray="2 4"/><text x="${G0}" y="${H + 16}">Time against ${esc(ref.d.code)}</text><text x="${W}" y="${H + 16}" text-anchor="end" fill="${cl}" font-weight="700">${s5Sg(z)}</text><polyline points="${Q.map((d, i) => X(i) + ',' + (y0 + d / m * (D / 2 - 10)).toFixed(1)).join(' ')}" fill="none" stroke="${cl}" stroke-width="2.5"/>`; }
    g = `<svg class="s5tr" viewBox="0 0 ${W} ${H + D}" role="img" aria-label="Speed over the lap"><g font-size="${fs}" fill="#8B949E">${gr}${dl}</g>${base ? `<polyline points="${ln(base, 240)}" fill="none" stroke="#8B949E" stroke-width="2"/>` : ''}${mine ? `<polyline points="${ln(mine, n)}" fill="none" stroke="#FF2A4B" stroke-width="3"/>${r ? `<circle cx="${X(n)}" cy="${Y(mine.v[n])}" r="6" fill="#FF2A4B" stroke="#E4E7EC" stroke-width="2"/>` : ''}` : ''}</svg>`;
  }
  const V = (a, b, k = '') => `<div><small>${a}</small><b class="${k}">${b}</b></div>`, sec = s5Sec(kind, S, c), C = { p: 'p', g: 'g', y: 'y', '': '' }; let v;
  if (r) {
    const el = S.t - (r.start + r.OL), n = Math.min(2, Math.floor(c.frac * 3)), done = [0, 1, 2].slice(0, n), cur = el - done.reduce((s, i) => s + r._sp[i], 0), d = n && done.every(i => B[i] != null) ? done.reduce((s, i) => s + r._sp[i] - B[i], 0) : null, pj = d != null && c.best != null ? c.best + d : null;
    v = V('Sector 1', n ? r._sp[0].toFixed(3) : cur.toFixed(1), n ? C[sec[0][1]] : '') + V(n > 1 ? 'Sector 3' : 'Sector 2', n ? cur.toFixed(1) : '--') + V('Lap so far', s5T(Math.max(0, el)).slice(0, -2)) + V('Against his best', d == null ? '--' : s5Sg(d), d == null ? '' : d <= 0 ? 'g' : 'y') + V('On course for', pj == null ? '--' : 'P' + (1 + S.cars.filter(x => x !== c && x.best != null && x.best < pj).length)) + V('Best lap', s5T(c.best));
  } else { const nx = c.runs && c.runs.find(q => !q.done && !q.aborted && q.start > S.t);
    v = V('Best lap', s5T(c.best), S.best && S.best.c === c ? 'p' : '') + V('Last lap', s5T(c.last)) + V('Laps', c.laps || 0) + V('Gap', c.best == null || pos === 1 || ord[0].best == null ? '--' : '+' + (c.best - ord[0].best).toFixed(3)) + V('Now', s5State(kind, c)[0]) + V('Next run in', c.phase === 'garage' && nx ? fmtClock(nx.start - S.t) : '--'); }
  return `<div class="s5gc">${ord.map(x => `<button class="${x === c ? 'on' : ''}" style="${s5Col(x)}" data-a="follow" data-v="${x.d.id}">${esc(x.d.code)}</button>`).join('')}</div><div class="s5gb">${g}<div class="s5gs"><div class="h"><div><b>${c.d.num || ''} ${esc(s5Nm(c, S))}</b><small>${esc(c.t.name)}, P${pos}${r ? ', lap ' + (c.laps + 1) : ''}</small></div><div class="v"><b>${sp || '--'}</b><small>km/h</small></div></div><div class="g">${v}</div><div class="k">${mine ? `<span><i style="background:#FF2A4B"></i>${esc(c.d.code)} ${r ? 'now' : 'last lap'}</span>` : ''}${base ? `<span><i style="background:#8B949E"></i>${esc(ref.d.code)}, fastest lap ${s5T(ref.best)}</span>` : ''}</div></div></div>`;
}

// ---------- bottom panel: the pit wall ----------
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
  const pos = ord.indexOf(c) + 1, id = c.d.id, seg = (L, on, a) => `<span class="s5-seg f">${L.map(([k, v]) => `<button class="${on === k ? 'on' : ''}" data-a="${a}" data-d="${id}" data-v="${k}">${v}</button>`).join('')}</span>`;
  const row = (a, b, k = '') => `<div class="s5r"><span>${a}</span><span class="${k}">${b}</span></div>`;
  const hd = x => `<div class="s5ch"><b class="ps">P${pos}</b><b class="nm">${esc(s5Nm(c, RACE))}</b><span class="sp"></span>${x}</div>`;
  if (c.out || c.finished || isElimCar(c)) return `<section class="s5card" style="--tc:${c.t.color}">${hd('')}<div class="s5r"><span>${c.finished ? 'Finished' : isElimCar(c) ? 'Eliminated' : 'Retired: ' + esc(String(c.out))}</span></div></section>`;
  const T4 = e7TyreT(c), w = E5_WIN[c.tyre] || 100, b = ord[pos], a = ord[pos - 2], g = (x, y) => { const s = s5Gap(x, y); return s == null ? '1 lap' : s.toFixed(1); };
  const temps = T4 ? ['FL', 'FR', 'RL', 'RR'].map((k, i) => { const t = Math.round(T4[i].ts); return `<span class="s5tp ${t > w + 10 ? 'y' : t < w - 10 ? 'co' : ''}"><small>${k}</small>${t}°</span>`; }).join('') : c.e5 ? `<span class="s5tp"><small>Surface</small>${Math.round(c.e5.tsE)}°</span>` : '';
  const mn = modeNames(G), ers = ersOn(G), bt = s5BoxTy(c), nb = [a && !a.out ? `${esc(a.d.code)} ${g(a, c)}` : '', b && !b.out ? `${esc(b.d.code)} ${g(c, b)}` : ''];
  const box = c.pitReq ? `<button class="s5box on" data-a="pit" data-d="${id}" data-v="">Boxing for ${esc(TYRES[c.pitReq].name.toLowerCase())}s: cancel</button>` : `<button class="s5box ${first ? 'pri' : ''}" data-a="pit" data-d="${id}" data-v="${bt}">Box this lap${s5Comp() || s5Wet(bt) ? ` (${bt})` : ''}</button>`;
  const bias = recOf(c).bias != null && e53on('e53Bias') ? `<span class="s5bb" title="Brake bias to the front. Best for him now: ${e53BiasOpt(RACE, c).toFixed(1)}%">Bias ${recOf(c).bias.toFixed(1)}% <small>best ${e53BiasOpt(RACE, c).toFixed(1)}</small><button data-a="e53bb" data-d="${id}" data-v="-0.5" aria-label="Move brake bias rearward">−</button><button data-a="e53bb" data-d="${id}" data-v="0.5" aria-label="Move brake bias forward">+</button></span>` : '';
  return `<section class="s5card" style="--tc:${c.t.color}">${hd(box)}${s5AskHtml(c)}
    <div class="s5ci"><div class="s5t4">${temps}</div><div>${row('Tyres', `${s5Comp() || s5Wet(c.tyre) ? s5Ty(c.tyre) + ', ' : ''}${c.age} lap${c.age === 1 ? '' : 's'}, ${Math.round(c.wear * 100)}% worn`)}${row('Ahead / behind', nb.map(x => x || '–').join(' / '))}${row('If he boxes now', s5Rejoin(c, ord))}${row('Plan', s5Plan(c))}${e55CardRows(c, ord, row)}</div></div>
    <div class="s5cr"><small>Pace</small>${seg([['save', 'Save'], ['std', 'Standard'], ['push', 'Push']], c.mode, 'mode')}</div>
    ${mn && c.ers ? `<div class="s5cr"><small class="${ers ? 'cy' : ''}">${ers ? 'ERS ' + Math.round(c.battery || 0) + '%' : 'Engine'}</small>${seg(Object.entries(mn), c.ers, 'xpers')}</div>` : ''}
    <div class="s5cr l"><small>Box for</small>${Object.keys(TYRES).map(k => `<button class="tb ${c.pitReq === k ? 'on' : ''}" data-a="pit" data-d="${id}" data-v="${c.pitReq === k ? '' : k}" title="Box for ${esc(TYRES[k].name)}">${s5Ty(k)}</button>`).join('')}<span class="sp"></span>${bias}<label class="dk-auto"><input type="checkbox" data-a="rauto" data-d="${id}" ${c.auto ? 'checked' : ''}> Auto</label></div></section>`;
}
// (the formats add a line for each of your cars: fmtWall)
function dkWall(kind, S, ord) {
  const mine = RACE.cars.filter(c => c.player), o = s5Orders();
  return `<div class="s5-cards">${mine.filter(c => !c.out).sort((a, b) => ord.indexOf(a) - ord.indexOf(b)).concat(mine.filter(c => c.out)).map((c, i) => s5Card(c, ord, i === 0)).join('')}</div>${o ? `<div class="s5or"><b>Team orders</b>${o}</div>` : ''}`;
}
// ---------- your drivers' and your engineer's questions, and the team orders ----------
// A question stays open for two laps, or until he is on his way in. Before mid-1980s radio the driver signals and the
// answer goes out on the pit board (core.js words those messages).
const s5Open = c => c.out || c.finished ? [] : (RACE.radio || []).filter(r => r.actions && r.c === c && RACE.t - r.t < 2 * (RACE.track.base || 90) && !(c.pitReq && r.actions.some(a => /box|inter|slick|fix/i.test(a[1]))));
const s5AskBtns = q => q.actions.map(([lab, act]) => `<button data-a="xpradio" data-v="${q.id}" data-act="${act}">${esc(lab)}</button>`).join('');
const s5AskTxt = q => esc(q.txt.replace(/^📻\s*/u, ''));
function s5AskHtml(c) {
  const q = s5Open(c)[0], A = S5.ans && S5.ans.id === c.d.id && performance.now() - S5.ans.at < 6000 ? S5.ans : null;
  if (A) { const re = (RACE.radio || [])[0]; return `<div class="s5ask"><span>${esc(A.txt)}${re && re.c === c && re.t >= A.t && !re.actions && !re.answer ? ` <span class="mut">“${esc(re.txt)}”</span>` : ''}</span></div>`; }
  return q ? `<div class="s5ask"><span>${s5AskTxt(q)}</span>${s5AskBtns(q)}</div>` : '';
}
function s5Orders() {
  const mine = RACE.cars.filter(c => c.player && !c.out && !c.finished); if (mine.length < 2 || e14Fmt()) return '';
  const riv = Math.round(G.xp ? G.xp.rivalry : 0), ban = e54on('e54Ord') && e54Era(G.year) === 'banned';
  return `<span class="s5-seg f" title="${ban ? 'Orders that change the result are banned this year: a swap goes out as a coded message, and the stewards can fine the team.' : 'Team orders'}">${[['free', 'Free to race'], ['hold', 'Hold positions'], ['swap', 'Swap cars']].map(([k, v]) => `<button class="${RACE.teamOrder === k ? 'on' : ''}" data-a="xporder" data-v="${k}">${v}</button>`).join('')}</span><span class="mut" title="How tense it is between your two drivers. The higher, the more often an order is ignored.">Rivalry ${riv}</span>`;
}
// when the pit wall is out of sight (another tab is open, or a phone) a question comes up as a bar
function s5AskBar() {
  const dk = document.getElementById('dk'); let el = document.getElementById('s5bar1');
  const show = dk && dkStage() === 'race' && RACE && !document.getElementById('e55ask') && (S5.pane !== 'wall' || s5Phone());
  const c = show && RACE.cars.filter(x => x.player).map(x => [x, s5Open(x)[0]]).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t)[0];
  if (!c) { if (el) el.remove(); return; }
  if (!el || el.parentNode !== dk) { if (el) el.remove(); el = document.createElement('div'); el.id = 's5bar1'; dk.appendChild(el); }
  setHtml(el, `<span><b>${esc(c[0].d.code)}</b> ${s5AskTxt(c[1])}</span>${s5AskBtns(c[1])}<button data-a="s5askx" data-v="${c[1].id}" aria-label="Close without answering">✕</button>`);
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

// ---------- bottom panel ----------
// what the engine expects (core.js adds the projection, the what-ifs and the strategy log)
function dkPred() { return ''; }
function s5Pane(kind, S, ord, k) {
  if (k === 'wall') return dkWall(kind, S, ord);
  if (k === 'pos') return p3PosChart(ord);
  if (k === 'laps') return dkPace(kind, S, ord);
  if (k === 'tyres') return s5Tyres(ord);
  if (k === 'speed') return s5Speed(S);
  if (k === 'pred') return dkPred(kind, S, ord);
  if (k === 'graph') return s5Graph(kind, S, ord);
  if (k === 'run') return h2RunBox(S);
  if (k === 'board') return '';   // (core.js draws them in #s5board)
  return p3Pace(ord);
}

// ---------- live update ----------
// while a button is held down its panel isn't redrawn, so a click is never lost to a refresh
document.addEventListener('pointerdown', e => { DK._pd = e.target; setTimeout(() => { if (DK._pd === e.target) DK._pd = null; }, 1200); }, true);
['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => setTimeout(() => { DK._pd = null; }, 30), true));
function dkUpdate() {
  const kind = dkStage(); if (!kind || !document.getElementById('dk')) return;
  const S = s5Live(kind); if (!S) return; const race = kind === 'race', ord = race ? RACE.order() : S.order(), $ = id => document.getElementById(id);
  const can = (el, h) => el && el._h !== h && !(DK._pd && el.contains(DK._pd)), set = (id, h) => { const el = $(id); if (can(el, h)) { el.innerHTML = h; el._h = h; } }, patch = (id, h) => { const el = $(id); if (can(el, h)) { patchHtml(el, h); el._h = h; } };
  // the session
  const [fl, fc] = dkFlagState(kind, S), info = $('s5info'); if (info && info.className !== 's5-info ' + fc) info.className = 's5-info ' + fc;
  set('dkflag', s5Ico(fc === 'green' ? 'check' : fc === 'grey' ? 'clock' : 'flag') + (S5_FLAG[fl] || fl));
  set('dksess', race ? `${clamp(RACE.leaderLap + (RACE.started && !RACE.chequered ? 1 : 0), 0, RACE.laps)} / ${RACE.laps}` : ''); if (!race && S.h2h) set('s5sub', h2Sess(S));
  set('s5live', s5Ico('dots', PAUSED ? '#EAB308' : '#22C55E') + (S.chequered ? 'Session ends' : race && !RACE.started ? 'Not started' : PAUSED ? 'Paused' : 'Session live'));
  const ck = $('dkclk'); if (ck && !ck.textContent) ck.textContent = race || !s5Timed(S) ? p3HMS(p3Wall(kind, S, S.t)) : s5HMS(S.clock());   // (from here on clocktick.js keeps the clock)
  const dr = $('s5drs'); if (dr) { const h = !(race && drsOn(G) && RACE.started && !RACE.sc && !RACE.vsc && !RACE.red && RACE.wet < 0.2 && RACE.leaderLap >= 1); if (dr.hidden !== h) dr.hidden = h; }
  patch('s5lap', race ? s5LapBar() : s5QBar(S)); { const h = s5Wx(kind, S); set('s5wx', h); set('s5wx2', h); }
  const sig = (RACE && RACE.started ? 1 : 0) + ':' + PAUSED + ':' + SPEED + ':' + (LIGHTS ? LIGHTS.phase : '');
  if (DK.rsig !== sig || !document.querySelector('#rctl .spd, #rctl .dk-go')) { DK.rsig = sig; const rc = $('rctl'); if (rc) rc.innerHTML = dkSpd(); }
  // the panels
  if (!race) p3QCollect(S);
  set('p3-rc', s5Feed(kind, S)); { const [h, l] = race ? s5Pits() : s5Track(S, ord); set('s5pith', h); patch('s5pit', l); }
  if (DK.tab !== 'fmt') patch('dktable', dkOrderTable(kind, S, ord)); else if (!race && S.h2h) patch('dkfmt', h2OrderTable(S));
  s5Pop(kind, S);
  const k = s5PaneNow(kind, S); (/^(wall|tyres|graph|speed)$/.test(k) ? patch : set)('p3-pace', s5Pane(kind, S, ord, k));
  if (race) s5AskBar();
}
// the tyre table opens under the driver the mouse is on (above him near the bottom of the list)
function s5Pop(kind, S) {
  const p = document.getElementById('s5pop'), tr = p && DK.tab === 'tyre' && DK.tip && !s5Phone() && document.querySelector(`#dktable tr[data-v="${DK.tip}"]`), c = tr && S.cars.find(x => x.d.id === DK.tip);
  if (!p) return; if (!c) { if (!p.hidden) p.hidden = true; return; }
  setHtml(p, s5Tip(kind, S, c)); p.hidden = false; const box = p.parentNode.getBoundingClientRect(), r = tr.getBoundingClientRect(), h = p.offsetHeight, below = r.bottom - box.top + 4;
  p.style.top = (below + h < box.height ? below : Math.max(0, r.top - box.top - h - 4)) + 'px';
}
const s5Tipped = id => { if (DK.tip === id) return; DK.tip = id; const k = dkStage(); if (DK.tab === 'tyre' && (k === 'race' || k === 'quali')) dkUpdate(); };
document.addEventListener('mouseover', e => { if (DK.tab !== 'tyre' || s5Phone() || !e.target.closest) return; const tr = e.target.closest('#dktable tr[data-v]'); s5Tipped(tr ? tr.dataset.v : null); });
Object.assign(A, {
  dktab(el) { DK.tab = el.dataset.v; DK.tip = null; const o = document.getElementById('dkorder'), t = document.getElementById('dktable'); if (o) { o.classList.toggle('fmt', DK.tab === 'fmt'); o.querySelectorAll('.dk-tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === DK.tab)); } if (t) { t._h = null; t.innerHTML = ''; t.scrollTop = 0; } dkUpdate(); },
  dkpane(el) { S5[dkStage() === 'race' ? 'pane' : 'qpane'] = el.dataset.v; s5Save(); render(); },
  dkblue() { S5.blue = !S5.blue; s5Save(); const b = document.querySelector('.s5-sw'); if (b) { b.classList.toggle('on', S5.blue); b.setAttribute('aria-checked', S5.blue); } DK._pd = null; dkUpdate(); },
  dkrc(el) { S5.rc = el.value; s5Save(); DK._pd = null; dkUpdate(); },
  dkmenu() { S5.menu = !S5.menu; const b = document.querySelector('.s5-top .dk-btns'); if (b) b.classList.toggle('open', S5.menu); },
});
// on a phone a tap on the Tyre tab opens his tyre table; everywhere else it follows him
A.follow = (function (prev) { return function (el) { if (DK.tab === 'tyre' && s5Phone() && el.closest && el.closest('#dktable')) return s5Tipped(DK.tip === el.dataset.v ? null : el.dataset.v); return prev.apply(this, arguments); }; })(A.follow);
