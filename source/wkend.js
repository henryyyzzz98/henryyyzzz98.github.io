// ===================== THE WEEKEND PAGE =====================
// Between the sessions of a Grand Prix weekend there is one page: what comes next, with an Overview, a Results and a Reports tab
// (and a tab of its own for a special format). Continue shows the Overview of the next session first, then leads to Preparation, where a
// manager sets the cars up, and then to the Session options: manage or watch the session, simulate it, or simulate on to a later one.
// step: 0 the weekend page, 1 Preparation, 2 Session options · tab: over, results, reports or fmt · res, rep: the open result
// and report · drv: the driver shown on a phone · ov: the session whose Overview has been on the screen · at, n: the weekend and its number of results when the page was last drawn
const WP = { step: 0, tab: 'over', res: null, rep: 'track', drv: 0, ov: '', at: '', wk: '', n: 0 };
const wpFmt = () => Object.values(WKF).find(f => f.on()) || null;   // the special format of this weekend (each format file adds its own)
const wpGP = () => dkGpName(G, WK.round, WK.track);
const wpMgr = () => !!G.player && !G.spectator && myEntries().length > 0;

// ---------- drawings ----------
Object.assign(S5_ICO, {
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  track: '<path d="M5 18c-3-3 1-6 4-7s1-6 5-7 7 3 6 7-4 3-5 6-7 4-10 1z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  lap: '<path d="M4 12a8 8 0 1 1 2.6 5.9M4 12l-2-2.4M4 12l2.7-2"/><path d="M12 8v4.4l3 1.6"/>', plan: '<path d="M4 6h9M4 12h16M4 18h12"/>', back: '<path d="M14.5 5l-7 7 7 7" stroke-width="3"/>',
  tick: '<path d="M5 12.6l4.6 4.4L19 7.4" stroke-width="3"/>', no: '<path d="M6 6l12 12M18 6L6 18" stroke-width="3"/>', down: '<path d="M6 9l6 6 6-6"/>', wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M3.4 10.6l6.4.6M20.6 10.6l-6.4.6M12 14.4V21"/>'
});
const wpChev = '<svg class="cv" viewBox="0 0 34 30" aria-hidden="true"><path d="M3 3l12 12L3 27M17 3l12 12-12 12"/></svg>';
const wpTy = (k, cls = '') => { const [l, c] = TYRE_LETTER[k] || ['?', '#8B949E']; return `<svg class="wp-ty ${cls}" viewBox="0 0 26 26" role="img" aria-label="${TYRES[k] ? TYRES[k].name : ''}"><circle cx="13" cy="13" r="13" fill="#0E1116"/><circle cx="13" cy="13" r="9.8" fill="none" stroke="${c}" stroke-width="3.2"/><text x="13" y="17" text-anchor="middle">${l}</text></svg>`; };
// the circuit as a line in a 200-wide box (dots: cars to put on it)
function wpLine(cls, sw, dots, t = WK.track) {
  const P = trackGeometry(t).P, xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), k = 200 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1e-6);
  const w = (Math.max(...xs) - x0) * k, h = (Math.max(...ys) - y0) * k, at = p => [((p[0] - x0) * k).toFixed(1), ((p[1] - y0) * k).toFixed(1)];
  return `<svg class="${cls}" viewBox="${-6 + (w - 200) / 2} ${-6 + (h - 200) / 2} 212 212" aria-hidden="true"><path d="M${P.filter((p, i) => i % 2 === 0 || P.length < 160).map(p => at(p).join(' ')).join('L')}Z" stroke-width="${sw}"/>${(dots || []).map(([f, c, me]) => { const [x, y] = at(P[Math.floor(f * P.length) % P.length]); return `<circle cx="${x}" cy="${y}" r="4.2" fill="${c}" stroke="${me ? '#fff' : '#0E1116'}" stroke-width="${me ? 1.6 : 1}"/>`; }).join('')}</svg>`;
}
const WP_WX = {
  Sunny: '<circle cx="24" cy="24" r="9" class="s"/><path class="l" d="M24 8v3.600M24 36.4V40M8 24h3.600M36.4 24H40M12.7 12.7l2.5 2.5M32.8 32.8l2.5 2.5M35.3 12.7l-2.5 2.500M15.2 32.8l-2.500 2.5"/>',
  'Partly cloudy': '<circle cx="18" cy="17" r="7" class="s"/><path class="l" d="M18 5v2.600M6 17h2.600M27.4 17H30M9.5 8.5l1.900 1.900M26.5 8.5l-1.900 1.900M9.5 25.5l1.900-1.900"/><path class="c" d="M19 38h17a7 7 0 0 0 .9-13.900A9.5 9.5 0 0 0 18.6 26 6.1 6.1 0 0 0 19 38z"/>',
  Cloudy: '<path class="c" d="M15 34h20a8 8 0 0 0 1-15.900A11 11 0 0 0 14.5 20 7.1 7.1 0 0 0 15 34z"/>',
  Showers: '<path class="c" d="M15 30h20a8 8 0 0 0 1-15.900A11 11 0 0 0 14.5 16 7.1 7.1 0 0 0 15 30z"/><path class="r" d="M19 35l-1.500 4M30 35l-1.500 4"/>',
  Rain: '<path class="c" d="M15 28h20a8 8 0 0 0 1-15.900A11 11 0 0 0 14.5 14 7.1 7.1 0 0 0 15 28z"/><path class="r" d="M16 33l-3 8M24 33l-3 8M32 33l-3 8"/>'
};
const wpSun = k => `<svg class="wp-wx" viewBox="0 0 48 48" aria-hidden="true">${WP_WX[k]}</svg>`;

// ---------- the timetable ----------
// Every session of the weekend: [code, day, name, k]. day: -1 the day before practice day 0, … 2 race day; k: what wpNow() calls it
const WP_QN = { twoday: 2, onelap: 2, agg: 2 };
function wpQParts(key) {   // how many parts qualifying has, and their codes
  const p = key === 'SQ' ? 'SQ' : 'Q', I = qualiInfo(key);
  if (key === 'Q' && WK.stage !== 'squali' && qH2H() || key === 'Q' && WK.h2gp) return ['D1', 'D2'];
  if (key === 'Q' && WP_QN[qFmt()]) return ['Q1', 'Q2'];
  return I.single || (key === 'SQ' && WK.SQ.single) ? [p === 'Q' ? 'QUALI' : 'SQ'] : [p + '1', p + '2', p + '3'];
}
function wpSched() {
  const F = wpFmt(); if (F && F.days) return F.days();
  const S = docSched(WK), L = [], add = (c, d) => L.push([c, d]);
  S.fp.slice(0, WK.sessions).forEach((x, i) => add('P' + (i + 1), x[0]));
  if (WK.sprint) { wpQParts('SQ').forEach(c => add(c, S.sq[0])); add('SPR', S.sprint[0]); }
  const noQ = F && F.codes;   // a season format without normal qualifying
  if (noQ) F.codes().forEach(([c, d]) => add(c, d == null ? S.race[0] : d)); else { wpQParts('Q').forEach(c => add(c, S.q[0])); if (!WK.h2gp) add('RACE', S.race[0]); }
  return L;
}
const wpDayName = d => { const F = wpFmt(); return F && F.days ? ['THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'][d + 1] : docDay(WK, d).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }).toUpperCase(); };

// ---------- the weather, as far as the teams know it ----------
const WP_H = { P1: 3, P2: 7, P3: 27, Q: 30, R: 53 };   // hours after Friday morning, as the engine counts them
function wpWx(h0, h1) {
  const F = WK.e11f, dry = () => { const r = seeded(WK.track.id + G.year + 'sky' + Math.floor(h0 / 24))(); return r > 0.35 + (WK.track.rain || 0.2) * 0.6 ? 'Sunny' : 'Partly cloudy'; };
  if (F && WK.e11fp) {   // the fronts, with the forecast's margin: wider the further away they are
    const near = F.map(f => { const u = Math.round(1 + Math.max(0, f.from) / 18); return [f.from - u, f.to + u, f.k]; }), hit = near.filter(f => f[0] < h1 && f[1] > h0);
    if (hit.length) return Math.max(...hit.map(f => f[2])) > 0.7 ? 'Rain' : 'Showers';
    return near.some(f => f[0] < h1 + 9 && f[1] > h0 - 9) ? 'Cloudy' : dry();
  }
  const W = WK.weather, race = h0 >= 48, f = race && !G.spectator && e3('e3Fcst') ? e3Forecast(WK) : null, w = race ? (f ? (f.start === 'wet' ? 1 : f.start === 'damp' ? 0.4 : 0) : W.start) : W.quali;
  if (w > 0.6) return 'Rain'; if (w > 0.05) return 'Showers';
  return race && (f ? f.rows : W.plan).some(p => f ? p.rain : p.target > 0.05) ? 'Showers' : dry();
}
const wpAir = tt => { const b = dkEnv(0, 0), T = WK.e12tt; return Math.round(b.air + (T && tt != null ? (tt - T.race) * 0.35 : 0)); };
// a day: its sky and air temperature, at the sessions that matter most on it
function wpDayWx(d) {
  const T = WK.e12tt || { fp: [] };
  if (d < 0) return [wpWx(-20, -19), wpAir(T.fp[0])]; if (d === 0) return [wpWx(WP_H.P1, WP_H.P2 + 1), wpAir(T.fp[1])];
  if (d === 1) return [wpWx(WP_H.Q, WP_H.Q + 1), wpAir(T.q)];
  return [wpWx(WP_H.R, WP_H.R + 2), wpAir(T.race)];
}

// ---------- the session that comes next ----------
// code: its chip in the timetable · title: in the page's title · name, text, rows: the card on the Overview · watch, sim: the
// actions of Session options · act: a step on the format's tab instead of a session (a draw, a pick) · prep: 'fp', 'q', 'race'
// or a format's own Preparation page (html)
const WP_NW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], wpNum = n => WP_NW[n] || String(n);
const wpMin = s => `${Math.round(s / 60)} minutes`, wpMM = w => (Math.max(0, w || 0) * 3).toFixed(2) + ' mm';
function wpCond(d, wet, tt, h0, h1) { return [['thermo', 'Air temperature', wpAir(tt) + '°C'], ['cloud', 'Expected weather', h0 != null ? wpWx(h0, h1) : wpDayWx(d)[0]], ['drop', 'Water on the track', wpMM(wet)]]; }
const WP_QTXT = {
  elim: 'The slowest car goes out every 90 seconds until the session has its winners.', lapelim: 'There is no clock. Once everyone has a time, the slowest car goes out every two laps of the pole time.',
  onelap: 'One car at a time, and one flying lap each. There is no second try.', agg: 'One car at a time, and one flying lap each. The times of both sessions are added up.', twoday: 'An hour on each day. The better lap of the two counts.'
};
function wpOver() {   // the race is run: what the Overview says about it
  const s = WK.applied && WK.applied.summary, R = s ? s.rows.filter(r => !r.out).concat(s.rows.filter(r => r.out)) : [], w = R[0], mine = R.filter(dkMine), at = r => `${esc(r.name)} ${r.out ? `retires (${esc(String(r.out).toLowerCase())})` : `finishes P${r.pos}`}`, nx = G.round < G.cal.length ? roundTrack(G, G.round) : null, up = R.filter(r => !r.out && r.grid).sort((a, b) => (b.grid - b.pos) - (a.grid - a.pos))[0];
  return { code: 'END', done: true, title: dkAcad() ? 'FEATURE RACE' : 'RACE', long: 'RACE', name: 'After the race', text: [w ? `${esc(w.name)} wins the ${esc(wpGP())} for ${esc((G.teams[w.team] || {}).name || '')}.${w.grid > 1 ? ` He started from P${w.grid}.` : ''}` : '', mine.filter(r => r !== w).map(at).join('. ') + (mine.some(r => r !== w) ? '.' : '')],
    rows: [s && s.fastest ? ['clock', 'Fastest lap', `${esc(s.fastest.code)}, ${fmtTime(s.fastest.t)}`] : null, up && up.grid > up.pos ? ['flag', 'Most places gained', `${esc(tvSur(up.name))}, +${up.grid - up.pos}`] : null, ['cup', 'Championship leader', esc((standingsDrivers(G)[0] || {}).name || '')], nx ? ['track', 'Next race', esc(nx.short)] : null].filter(Boolean) };
}
function wpNow() {
  if (WK.stage === 'results') return wpOver(); const F = wpFmt(), x = F && F.next ? F.next() : null; if (x) return x;
  const S = WK.stage, T = WK.e12tt || { fp: [] }, mgr = wpMgr();
  if (S === 'fp') {
    const n = WK.session, m = fpMins(WK, n - 1), h = WP_H['P' + n] || 3;
    return { code: 'P' + n, title: 'P' + n, long: WK.sprint ? 'PRACTICE' : 'PRACTICE ' + n, name: WK.sprint ? 'Practice' : 'Practice ' + n, prep: 'fp', watch: ['runfp'], sim: ['wpsimfp'],
      text: WK.sprint ? ['The only practice of a sprint weekend. Sprint qualifying comes next, so there is little time to find a set-up.', mgr ? 'What you learn now helps the car for the rest of the weekend.' : 'Watch who is quick straight away.']
        : n === 1 ? [mgr ? 'The first chance to find a set-up your drivers trust. Every lap teaches them the circuit, and every run shows how the tyres last here.' : 'The teams’ first chance to find a set-up. Every lap teaches the drivers the circuit, and every run shows how the tyres last here.', 'What is learnt now makes a car quicker in qualifying and easier to drive in the race.']
          : n < WK.sessions ? [mgr ? 'Try what your drivers asked for, or find out how long the tyres last on a full tank.' : 'The teams try what their drivers asked for, or find out how long the tyres last on a full tank.', 'The track gets quicker as rubber goes down.']
            : ['The last practice before qualifying. Now it is about one quick lap.', G.year >= 2003 && mgr ? 'Once qualifying starts, the set-up is locked for the race.' : 'The teams make their last changes to the set-up.'],
      rows: [['clock', 'Duration', `${m} minutes`], ...wpCond(0, WK.e11fp ? WK.e11fp[n - 1] : 0, T.fp[n - 1], h, h + 1)] };
  }
  if (S === 'quali' || S === 'squali') {
    const key = S === 'squali' ? 'SQ' : 'Q', I = qualiInfo(key), P = wpQParts(key), i = Math.min(P.length, I.stage) - 1, code = P[i], two = P.length > 1;
    const lb = qFmt() === 'twoday' && key === 'Q' ? 'Qualifying ' + I.stage : I.label.replace(' · ', ', '), long = lb.toUpperCase().replace(/^(S?)Q(\d)$/, (m, s, d) => `${s ? 'SPRINT ' : ''}QUALIFYING ${d}`), name = lb.replace(/^(S?)Q(\d)$/, (m, s, d) => `${s ? 'Sprint qualifying' : 'Qualifying'} ${d}`);
    const f = I.elim ? 'elim' : I.lapElim ? 'lapelim' : key === 'Q' && WP_QN[qFmt()] ? qFmt() : null, wet = WK.weather.quali;
    const txt = F && F.qtext ? F.qtext() : [I.cut ? `${I.stage === 1 ? `The first of ${wpNum(P.length)} sessions that decide the ${key === 'SQ' ? 'sprint ' : ''}grid. All ${I.n} cars run` : `${I.n} cars are left. They run again from zero`}, and the ${wpNum(I.cut)} slowest are out.` : f && f !== 'elim' && f !== 'lapelim' ? WP_QTXT[f] : two && I.stage === 3 ? `The last ${wpNum(I.n)} fight for pole position. The fastest lap starts first.` : 'One session decides the grid. The fastest lap starts from pole position.',
      f === 'elim' || f === 'lapelim' ? WP_QTXT[f] : I.cut ? `The laps don’t carry over. Everyone who gets through starts ${P[i + 1]} from zero.` : 'Everyone else lines up behind, in the order of their times.'];
    return { code, title: code === 'QUALI' ? 'QUALIFYING' : F && F.qname ? F.qname().toUpperCase() : code, long: F && F.qname ? F.qname().toUpperCase() : long, name: F && F.qname ? F.qname() : name, prep: 'q', key, watch: ['qlive'], sim: ['wpsimq'], text: txt,
      rows: [I.lapElim || I.dur > 3e4 ? null : ['clock', 'Duration', wpMin(I.dur)], ['flag', 'Cars', I.cut ? `${I.n}, ${wpNum(I.cut)} go out` : I.n], ...wpCond(1, wet, T.q, WP_H.Q, WP_H.Q + 1)].filter(Boolean) };
  }
  const spr = S === 'sgrid', ac = dkAcad(), t = WK.track, grid = (spr ? WK.sgrid : WK.grid) || [], laps = spr ? sprintLaps(t) : t.laps, W = spr ? WK.sweather : WK.weather, mine = grid.filter(isMine), at = e => `P${grid.indexOf(e) + 1}`;
  const who = mine.length ? mine.length > 2 ? `Your cars start from ${mine.map(at).join(', ')}.` : mine.map((e, i) => `${esc(e.d.name)} ${i ? '' : 'starts '}from ${at(e)}`).join(' and ') + '.' : grid[0] ? `${esc(grid[0].d.name)} starts from pole position.` : '';
  const name = spr ? (ac ? 'Reverse grid race' : 'Sprint') : ac ? 'Feature race' : 'Race';
  return { code: spr ? 'SPR' : 'RACE', title: name.toUpperCase(), long: name.toUpperCase(), name, prep: 'race', sprint: spr, watch: ['startrace'], sim: ['skipgp'],
    text: [`${laps} laps for the points. ${who}`, spr ? 'There is no compulsory stop.' : G.rules && G.rules.twoCompound ? 'In the dry, every car has to use two different compounds, so plan at least one stop.' : 'No stop is compulsory. Stop when the tyres ask for it.'],
    rows: [['lap', 'Distance', `${laps} laps`], ...(spr ? [['thermo', 'Air temperature', wpAir(T.q) + '°C'], ['cloud', 'Expected weather', W.start > 0.6 ? 'Rain' : W.start > 0.05 || W.plan.some(p => p.target > 0.05) ? 'Showers' : wpDayWx(1)[0]], ['drop', 'Water on the track', wpMM(W.start)]] : wpCond(2, W.start, T.race, WP_H.R, WP_H.R + 2))] };
}

// ---------- moving on ----------
// the steps between two sessions take no click: after the last practice the page is about qualifying, after qualifying about the race
function wpAdvance() {
  if (WK.stage === 'sresults') { dkLapLeaders(true); A.toquali(true); }
  if (WK.stage === 'fp' && WK.session > WK.sessions && !fpLive()) A.toquali(true);
  if ((WK.stage === 'quali' || WK.stage === 'squali') && !curQS().live && curQS().stage > 3 && !(WK.h2gp && WK.stage === 'quali')) A.togrid(true);
  if (WK.stage === 'grid') e9With(e9Mulberry(e9SeedOf(G, 'start:grid')), crcPreRace);   // worn units replaced before the race cost grid places
}
// run everything up to a later session, without the screen
function wpSimTo(to) {
  let n = 0; const done = () => ({ squali: WK.stage === 'squali', sprint: WK.stage === 'sgrid', quali: WK.stage === 'quali', race: ['grid', 'wbreak'].includes(WK.stage) })[to];
  while (WK && VIEW === 'weekend' && !done() && n++ < 40) {
    if (fpLive() || WK.stage === 'fp' && WK.session <= WK.sessions) A.runfp(true); else if (WK.stage === 'fp') A.toquali(true);
    else if (WK.stage === 'quali' || WK.stage === 'squali') { if (curQS().stage <= 3) A.runq(true); else if (WK.h2gp && WK.stage === 'quali') break; else A.togrid(true); }
    else if (WK.stage === 'sgrid') { A.startrace(true); raceToFlag(); } else if (WK.stage === 'sresults') A.toquali(true); else break;
  }
}
function wpTo() {   // [chip, name, note, target] of what "Simulate to" offers
  const F = wpFmt(), S = WK.stage, L = [], ord = ['fp', 'squali', 'sgrid', 'quali', 'grid'], i = ord.indexOf(S), day = c => { const x = wpSched().find(s => s[0] === c); return x ? wpDayName(x[1]).replace(/^(.)(.*)$/, (m, a, b) => a + b.toLowerCase()) : ''; };
  if (i < 0) return L; const add = (k, chip, name, note, to) => { if (ord.indexOf(k) > i) L.push([chip, name, note, to]); };
  if (WK.sprint) { add('squali', 'SQ', 'Sprint qualifying', day(wpQParts('SQ')[0]), 'squali'); add('sgrid', 'S', 'Sprint', `${day('SPR')}, ${sprintLaps(WK.track)} laps`, 'sprint'); }
  if (!(F && F.codes)) add('quali', F && F.qname ? 'S' : WK.h2gp ? 'H' : 'Q', F && F.qname ? F.qname() : WK.h2gp ? 'Head to Head' : 'Qualifying', day(F && F.qcode ? F.qcode : wpQParts('Q')[0]), 'quali');
  if (!WK.h2gp) add('grid', F && F.first ? F.first[0] : 'R', F && F.first ? F.first[1] : 'Race', F && F.first ? F.first[2] : `${day('RACE')}, ${WK.track.laps} laps`, 'race');
  return L;
}

// ---------- the results ----------
const wpSur = n => n.slice(s5First(n).length).trim();   // the surname as it is written
const wpWho = (d, x = '') => `<span class="wp-who">${dkFlag(d.nat)}<span><span class="f">${esc(s5First(d.name).trim())}</span> <b>${esc(wpSur(d.name).toUpperCase())}</b>${x}</span></span>`;
// a table with a full row in the team's colours for each driver. H: [title, width %, class] · L: { e: the entry, c: the cells, cls }
const wpTable = (H, L, note) => pgTable(H, L.map(r => ({ col: r.e.t.color, prof: r.e.d.id, me: isMine(r.e), cls: r.cls, c: r.c })), note);
function wpResFp(i) {
  const R = WK.fp[i], t0 = (R.find(x => x.t != null) || {}).t;
  return wpTable([['#', 5, 'n'], ['Driver', 30], ['Constructor', 28, 'hm'], ['Best', 12, 'ra bt'], ['Tyre', 7, 'c'], ['Gap', 11, 'ra gp'], ['Laps', 7, 'ra hm']], R.map((r, k) => ({ e: r.e, c: [k + 1,
    wpWho(r.e.d, r.sub ? ` <small title="Drives in place of ${esc(r.sub.code)}">${r.sub.kind === 'rook' ? 'rookie' : 'reserve'}, ${esc(r.sub.code)}’s car</small>` : ''), esc(dkConsName(r.e.t)), r.t != null ? fmtTime(r.t) : 'No time', wpTy(r.tyre || 'S'), k && r.t != null ? '+' + (r.t - t0).toFixed(3) : r.t != null ? `<i class="ph">${fmtTime(r.t)}</i>` : '', r.laps] })));
}
// a qualifying session or the whole of qualifying: the rows in order, the times of each part, who is out and the 107% line
const wpQR = QS => QS.rounds.length ? QS.rounds : QS.qf1 ? [{ stage: 1, res: QS.qf1 }] : [];   // the first of two sessions counts as a result too
function wpResQ(key) {
  const QS = WK[key], I = qualiInfo(key), done = QS.stage > 3, R = wpQR(QS), last = R[R.length - 1], at = (r, e) => r.res.find(x => x.e === e), n = R.length, two = last.res[0] && last.res[0].q1 !== undefined;
  const ord = []; const add = e => { if (e && !ord.includes(e)) ord.push(e); };
  if (done && QS.top) { QS.top.forEach(x => add(x.e)); (QS.out2 || []).forEach(x => add(x.e)); (QS.out1 || []).forEach(x => add(x.e)); } R.slice().reverse().forEach(r => r.res.forEach(x => add(x.e)));
  const fmt = x => !x ? '' : x.crash && x.t == null || x.t == null ? 'No time' : fmtTime(x.t), cut = !done && !QS.qf1 ? last.res.length - qCut(WK.entries.length) : null;
  const q1 = new Map(R[0].res.map(x => [x.e, x])), ts = R[0].res.filter(x => x.t != null && !x.crash).map(x => x.t), lim = ts.length ? Math.min(...ts) * 1.07 : null, slow = e => { const x = q1.get(e); return lim != null && (done || !QS.qf1) && !(n > 1 && at(R[1], e)) && (!x || x.t == null || x.crash || x.t > lim); };
  const L = ord.filter(e => !slow(e)).concat(ord.filter(slow)), over = L.filter(slow).length, p = key === 'SQ' ? 'SQ' : 'Q', best = e => R.slice().reverse().map(r => at(r, e)).find(x => x && x.t != null), t0 = L[0] && best(L[0]) ? best(L[0]).t : null;
  const T = two ? [['Session 1', 12, 'ra hm'], ['Session 2', 12, 'ra hm'], ['Result', 12, 'ra']] : n === 1 ? [['Time', 13, 'ra bt'], ['Gap', 13, 'ra gp']] : R.map((r, i) => [p + (i + 1), 11, 'ra' + (i < n - 1 ? ' hm' : '')]);
  const cells = e => two ? (x => [x.q1 != null ? fmtTime(x.q1) : 'No time', x.q2 != null ? fmtTime(x.q2) : 'No time', fmt(x)])(at(last, e) || {}) : n === 1 ? (x => [fmt(x), L[0] === e ? `<i class="ph">${fmt(x)}</i>` : x && x.t != null ? '+' + (x.t - t0).toFixed(3) : `<i class="ph">No time</i>`])(at(R[0], e)) : R.map((r, i) => i === n - 1 && !at(r, e) ? `<i class="ph">${fmt(best(e))}</i>` : fmt(at(r, e)));
  const r = key === 'Q' && done && !(QS.h2h) ? hxRound(G, WK.round) : null, pole = done && L[0] && best(L[0]);
  return wpTable([['#', 5, 'n'], ['Driver', 32], ['Constructor', 30, 'hm'], ...T], L.map((e, i) => ({ e, cls: `${!done && cut != null && i >= cut ? 'out' : ''} ${!done && cut === i ? 'cut' : ''} ${slow(e) ? 'slow' : ''}`, c: [i + 1, wpWho(e.d), esc(dkConsName(e.t)), ...cells(e)] })),
    `${over && lim ? `<p class="wp-note">107% of the fastest time is ${fmtTime(lim)}. ${over === 1 ? 'One car' : `${wpNum(over).replace(/^./, c => c.toUpperCase())} cars`} did not get there.</p>` : ''}${r && r.p && pole ? `<p class="wp-note">Real pole position${r.ry === G.year ? '' : ' in ' + r.ry}: ${esc(hxName(r.p[1]))}, ${fmtTime(r.p[0])}. In your game: ${fmtTime(pole.t)}.</p>` : ''}`);
}
function wpResGrid(spr) {
  const G1 = spr ? WK.sgrid : WK.grid, ac = dkAcad(), QS = spr && !ac ? WK.SQ : WK.Q, qt = new Map(); ((QS && QS.rounds) || []).forEach(r => r.res.forEach(x => { if (x.t != null && !x.crash) qt.set(x.e, x.t); }));
  const qo = new Map(), Q = QS && QS.stage > 3 ? (QS.top || []).concat(QS.out2 || [], QS.out1 || []) : []; Q.forEach((x, i) => { if (!qo.has(x.e)) qo.set(x.e, i + 1); });
  const pen = {}; (spr ? [] : WK.penalties || []).forEach(p => (pen[p.code] = pen[p.code] || []).push(p));
  const gone = []; if (!spr && WK.crDnq && WK.crDnq.length) gone.push(`Did not qualify for the ${WK.crLim}-car grid: ${WK.crDnq.map(id => esc(G.drivers[id] ? G.drivers[id].name : id)).join(', ')}.`);
  if (WK.dnq107 && WK.dnq107.length && WK.dnq107.sprint === !!spr) gone.push(`Over 107% of the fastest time, so not on the grid: ${WK.dnq107.map(x => `${esc(x.e.d.name)} (${x.pct.toFixed(1)}%)`).join(', ')}.`);
  if (ac && spr) gone.push('The top eight of qualifying start in reverse order.');
  const pit = e => WK.pfPit && WK.pfPit[e.d.id] || WK.fiaPitStart && WK.fiaPitStart[e.d.id];
  return wpTable([['Grid', 6, 'n'], ['Driver', 32], ['Constructor', 30, 'hm'], ['Time', 12, 'ra'], ['Qualified', 10, 'ra hm'], ['Penalty', 10, 'ra hm']], G1.map((e, i) => ({ e, c: [i + 1, wpWho(e.d, e.standin ? ' <small>one-off entry</small>' : ''), esc(dkConsName(e.t)), qt.has(e) ? fmtTime(qt.get(e)) : 'No time', qo.has(e) ? 'P' + qo.get(e) : '',
    pit(e) ? 'Pit lane' : pen[e.d.code] ? `<span title="${esc(pen[e.d.code].map(p => p.why).join(', '))}">+${pen[e.d.code].reduce((s, p) => s + p.n, 0)}</span>` : '--'] })), gone.map(x => `<p class="wp-note">${x}</p>`).join(''));
}
function wpResSprint() {
  const R = WK.sprintRows, ent = r => WK.entries.find(e => e.d.id === r.id) || { d: G.drivers[r.id], t: G.teams[r.team] }, L = R.filter(r => !r.out).concat(R.filter(r => r.out)), lead = L[0];
  return wpTable([['#', 5, 'n'], ['Driver', 32], ['Constructor', 30, 'hm'], ['Time', 15, 'ra'], ['Grid', 9, 'ra hm'], ['Points', 9, 'ra']], L.map((r, i) => ({ e: ent(r), cls: r.out ? 'gone' : '', c: [r.out ? 'NC' : r.pos, wpWho(ent(r).d), esc(dkConsName(ent(r).t)), r.out ? esc(String(r.out)) : i === 0 ? fmtTime(r.time) : r.laps < lead.laps ? `+${lead.laps - r.laps} lap${lead.laps - r.laps > 1 ? 's' : ''}` : r.time != null ? '+' + (r.time - lead.time).toFixed(3) : '', r.grid || 'Pit lane', r.pts || ''] })));
}
// a session of a special format, decided on the average lap
function wpResAvg(rows) {
  const t0 = rows.length && !rows[0].out ? rows[0].avg : (rows.find(r => r.avg != null) || {}).avg, ent = r => WK.entries.find(e => e.d.id === r.id);
  return wpTable([['#', 5, 'n'], ['Driver', 32], ['Constructor', 28, 'hm'], ['Average', 13, 'ra bt'], ['Gap', 12, 'ra gp'], ['Best lap', 12, 'ra hm']], rows.filter(ent).map((r, i) => ({ e: ent(r), cls: r.out ? 'gone' : '', c: [r.out ? 'NC' : i + 1, wpWho(ent(r).d), esc(dkConsName(ent(r).t)), r.avg != null ? fmtTime(r.avg) : r.out ? 'Out' : 'No time', i && !r.out && r.avg >= t0 ? '+' + (r.avg - t0).toFixed(3) : `<i class="ph">${r.avg != null ? fmtTime(r.avg) : 'Out'}</i>`, r.best != null ? fmtTime(r.best) : ''] })));
}
// every result of the weekend so far: { id, day, code, name, sub, title, html }
function wpResults() {
  const F = wpFmt(), S = docSched(WK), L = [], add = (id, day, code, name, html, sub = 'Ended', title) => L.push({ id, day, code, name, html, sub, title: title || name });
  const Q = key => { const QS = WK[key], P = wpQParts(key), n = wpQR(QS).length; if (!n) return; const spr = key === 'SQ', done = QS.stage > 3, day = F && F.days ? -1 : (spr ? S.sq : S.q)[0], nm = F && F.qname && !spr ? F.qname() : spr ? 'Sprint qualifying' : 'Qualifying', h2 = !spr && QS.h2h && F && F.qres;
    add(key, day, F && F.qcode && !spr ? F.qcode : P[Math.min(P.length, done ? P.length : n) - 1], nm, h2 ? F.qres : () => wpResQ(key), done ? 'Ended' : `After ${P[n - 1]}`, done ? `${nm} result` : `${P[n - 1]} result`); };
  WK.fp.forEach((x, i) => { if (F && F.days && i) return; add('P' + (i + 1), F && F.days ? -1 : (S.fp[i] || [0])[0], 'P' + (i + 1), WK.sprint ? 'Practice' : 'Practice ' + (i + 1), () => wpResFp(i), 'Ended', `${WK.sprint ? 'Practice' : 'Practice ' + (i + 1)} results`); });
  if (WK.sprint) { Q('SQ'); if (WK.sgrid && !['fp', 'squali'].includes(WK.stage)) add('SGRID', S.sprint[0], 'GRID', 'Sprint grid', () => wpResGrid(true), 'Set after sprint qualifying'); if (WK.sprintRows) add('SPR', S.sprint[0], 'SPR', dkAcad() ? 'Reverse grid race' : 'Sprint', wpResSprint, 'Ended', 'Sprint result'); }
  Q('Q');
  if (F && F.days && WK.fp[1]) add('P2', 0, 'P2', 'Practice 2', () => wpResFp(1), 'Ended', 'Practice 2 results');
  if (F && F.results) F.results().forEach(r => add(r.id, r.day == null ? S.race[0] : r.day, r.code, r.name, () => wpResAvg(r.rows)));
  if (WK.grid && ['grid', 'results'].includes(WK.stage) && !(F && F.own)) add('GRID', S.q[0], 'GRID', 'Starting grid', () => wpResGrid(false), 'Set after qualifying');
  if (WK.stage === 'results' && WK.applied) { const x = !!wpFin(); add('RACE', S.race[0], x ? 'END' : 'RACE', x ? 'Final result' : dkAcad() ? 'Feature race' : 'Race', wpResRace, 'Ended', x ? 'Final result' : 'Race result'); }
  return L;
}
function wpPageResults() {
  const L = wpResults(), cur = L.find(r => r.id === WP.res) || L.filter(r => !/GRID$/.test(r.id)).pop() || L[L.length - 1]; WP.res = cur.id;
  let h = '', d = null; L.forEach(r => { if (r.day !== d) { d = r.day; h += `<div class="wp-dh">${wpDayName(d)}</div>`; } h += `<button class="wp-li ${r === cur ? 'on' : ''}" data-a="wpres" data-v="${r.id}"><span class="wp-chip ${r === cur ? 'on' : 'done'}">${r.code}</span><span><b>${esc(r.name)}</b><small>${r.sub}</small></span></button>`; });
  const csv = /^P\d$/.test(cur.id) ? 'dkexport' : cur.id === 'Q' && !(WK.wc || WK.cc || WK.ar || WK.cw) ? 'dkqexport' : cur.id === 'RACE' ? 'dkrexport' : cur.id === 'SPR' ? 'dkrexport" data-v="s' : '', R = cur.id === 'RACE' && G.results[WK.round], T = cur.id === 'RACE' && G.player && wpGoals();
  return `<div class="wp-cols list"><div><section class="wp-pn wp-list">${h}</section>${L.some(r => r.id === 'GRID') ? '<section class="wp-pn wp-pad wp-gp"><h3>Grid penalties</h3><p>Penalties a driver still has to serve only change the starting grid. The qualifying result stays as it was driven.</p></section>' : ''}${T && T.done ? wpGoalBox(T) : ''}</div>
  <div class="wp-rc"><section class="wp-pn wp-res"><div class="wp-rh"><h2>${esc(cur.title)}</h2><span class="mu">${esc(hxOfficial(G, WK.round) || wpGP() + ' ' + G.year)}</span>${R && R.press && R.press.length ? '<button class="wp-sm" data-a="stpressmod">Press room</button>' : ''}${csv ? `<button class="wp-sm" data-a="${csv}">Export</button>` : ''}</div>${cur.html()}</section>${cur.id === 'RACE' ? wpAfter() : ''}</div></div>`;
}

// ---------- the Overview ----------
const wpTag = () => { const t = WK.track, d = (t.pw || 0.5) - (t.df || 0.5); return E3_STREET.has(t.id) ? 'Street circuit' : d > 0.1 ? 'Power circuit' : d < -0.1 ? 'High-downforce circuit' : 'Balanced circuit'; };
// the compounds of the weekend with their sets: [compound, its name, how many]
function wpComps() {
  const y = G.year, al = tyreAllocation(G, WK.sprint); if (!al) return []; const P = e14on('e14Cmp') && e14Pair(WK.track, y), R = e14on('e14Cmp') && y >= 2016 ? E14_RNG[e14Range(WK.track, y)] : null;
  return ['S', 'M', 'H'].filter(k => al[k] && (!P || P.includes(k))).map(k => [k, R ? R.names['HMS'.indexOf(k)] : TYRES[k].name, al[k]]);
}
const wpHero = strip => { const C = strip ? wpComps() : []; return `<div class="wp-hero"><span class="tag">${s5Ico('gauge')}${wpTag()}</span>${wpLine('ol', 7)}<h2>${dkFlag(WK.track.cc)}${esc(wpGP().toUpperCase())}</h2><p>${esc(WK.track.name)}</p>${C.length ? `<div class="cmp">${C.map(([k, n, c]) => `<span>${wpTy(k)}${n} <em>×${c}</em></span>`).join('')}</div>` : ''}</div>`; };
function wpDays(now, slim) {
  const L = wpSched(), i = now.done ? L.length : L.findIndex(s => s[0] === now.code), D = [...new Set(L.map(s => s[1]))], at = now.done ? 9 : i >= 0 ? L[i][1] : D[0];
  return `<div class="wp-days ${slim ? 'slim' : ''}">${D.map(d => { const [sky, air] = wpDayWx(d), C = L.map((s, k) => [s, k]).filter(([s]) => s[1] === d), nm = wpDayName(d);
    return `<div class="wp-day ${d === at ? 'on' : d < at ? 'past' : ''}"><h3><span>${nm}</span><i>${nm.slice(0, 3)}</i></h3><div class="wx">${wpSun(sky)}<b>${sky}</b><small>${air}°C</small></div><div class="ch">${C.map(([s, k]) => `<span class="wp-chip ${k < i ? 'done' : k === i ? 'on' : k === i + 1 && d === at ? 'nx' : ''}">${s[0]}</span>`).join('<i></i>')}</div></div>`; }).join('')}</div>`;
}
const wpRows = L => `<dl class="wp-dl">${L.map(([k, a, b]) => `<div>${s5Ico(k)}<dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const wpPageOver = now => `<div class="wp-cols over"><section class="wp-pn wp-main">${wpHero(true)}${wpDays(now)}</section><section class="wp-pn wp-pad wp-info"><h2>${esc(now.name)}</h2>${now.text.filter(Boolean).map(p => `<p>${p}</p>`).join('')}${now.rows && now.rows.length ? `<h3>Session details</h3>${wpRows(now.rows)}` : ''}</section></div>`;

// ---------- the reports ----------
// the real race lap record of this layout up to last season, unless a race of this season here was faster
function wpLapRec() {
  const t = WK.track; let b = null; const add = (s, who, y) => { if (s && (!b || s < b[0])) b = [s, who, y]; };
  if (t.era !== 'custom') Object.keys(HIST.years).forEach(y => { if (+y >= G.year || t.id === 'bhr' && +y < 2005) return; const H = HIST.years[y]; H.cal.forEach((c, i) => { const f = c[0] === t.id && Math.abs(c[2] - t.km) < 0.03 && H.rx && H.rx[i] && H.rx[i].f; if (f && f[0]) add(f[0], hxName(f[1]), +y); }); });   // (Bahrain changed a corner after its first race)
  (G.results || []).forEach(r => { if (r.track === t.id && r.fastest && r.year === G.year) { const d = Object.values(G.drivers).find(x => x.code === r.fastest.code); add(r.fastest.t, d ? d.name : r.fastest.code, G.year); } });
  return b;
}
const WP_SAME = { spa2: 'bel', zan2: 'ned', hoc: 'hok', nor: 'nur', bra2: 'bra2' };   // one place, two layouts in the game
function wpFirstGP() { const k = id => WP_SAME[id] || id, me = k(WK.track.id), ys = Object.keys(HIST.years).filter(y => +y <= G.year && HIST.years[y].cal.some(c => k(c[0]) === me)).map(Number); return ys.length ? Math.min(...ys) : G.year; }
const WP_SC = 27;   // races with a Safety Car, in %: 208 of 768 test races (44 circuits in 2024, ten seasons from 1994 to 2026). Circuits and seasons did not differ by more than luck, so it is one figure
const wpLvl = (v, a, b, c) => v > 0.7 ? a : v > 0.4 ? b : c;
function wpFacts() {
  const t = WK.track, R = G.rules || {}, sc = R.sc ? WP_SC : null, bars = v => `<i class="lv">${[1, 2, 3, 4, 5].map(i => `<i class="${v * 5 >= i - 0.5 ? 'on' : ''}"></i>`).join('')}</i>`;
  return [['Tyre wear', wpLvl(t.wear || 0.5, 'High', 'Medium', 'Low'), bars(t.wear || 0.5)], ['Overtaking', wpLvl(t.ot || 0.3, 'Easy', 'Possible', 'Hard'), bars(t.ot || 0.3)],
    sc != null ? ['Safety Car chance', sc + '%', bars(sc / 100)] : null, ['Time lost in a pit stop', `about ${Math.round((simC('pitLoss') || 21) * (t.pit || 21) / 21)} s`, '']].filter(Boolean);
}
function wpRepTrack(now) {
  const t = WK.track, L = wpLapRec(), st = [['First Grand Prix', wpFirstGP()], ['Laps', t.laps], ['Circuit length', t.km.toFixed(3) + ' km'], ['Race distance', (t.km * t.laps).toFixed(1) + ' km'], L ? ['Lap record', fmtTime(L[0]), `${esc(L[1])} (${L[2]})`] : ['Lap record', 'None yet']];
  return `<section class="wp-pn wp-main">${wpHero(true)}<div class="wp-st">${st.map(([a, b, c]) => `<div><small>${a}</small><span><b>${b}</b>${c ? `<em>${c}</em>` : ''}</span></div>`).join('')}</div>${wpDays(now, true)}<div class="wp-st f">${wpFacts().map(([a, b, c]) => `<div><small>${a}</small><span><b>${b}</b>${c}</span></div>`).join('')}</div></section>`;
}
function wpRepFp() {
  const mine = WK.entries.filter(isMine), pos = (i, e) => WK.fp[i].findIndex(r => r.e === e || r.sub && r.sub.out === e.d.id), tm = {};
  WK.fp.forEach(f => f.forEach(r => { if (r.t != null && (!tm[r.e.t.id] || r.t < tm[r.e.t.id][0])) tm[r.e.t.id] = [r.t, r.e.t]; }));
  const L = Object.values(tm).sort((a, b) => a[0] - b[0]), t0 = L[0] ? L[0][0] : 0, mx = L.length ? Math.max(0.01, L[L.length - 1][0] - t0) : 1, me = new Set(mine.map(e => e.t.id)), T = e55on('e55Trk') ? e55Trk(WK).log.filter(l => /^FP/.test(l.n)) : [];
  const card = e => `<section class="wp-pn">${wpHead(e, e.d.num != null ? e.d.num : '')}<div class="wp-pad"><div class="wp-best">${WK.fp.map((f, i) => { const k = pos(i, e), r = f[k]; return `<div><span><b>P${i + 1}</b>${r && !r.sub ? wpTy(r.tyre || 'S') : ''}</span><span><strong>${r ? r.sub ? esc(r.e.d.code) : 'P' + (k + 1) : '--'}</strong><em>${r && r.t != null ? fmtTime(r.t) : ''}</em></span></div>`; }).join('')}</div>${wpMgr() ? wpBars(e) + wpSay(e, false) : ''}</div></section>`;
  return `<div class="wp-two"><div>${mine.length ? mine.map(card).join('') : WK.fp[WK.fp.length - 1].slice(0, 2).map(r => card(r.e)).join('')}</div><div><section class="wp-pn wp-pad"><h3>One-lap pace, gap to the fastest team</h3><div class="wp-pace">${L.map(([t, x], i) => `<div class="${me.has(x.id) ? 'me' : ''}"><span>${esc(x.name)}</span><i><i style="width:${Math.max(0.6, (t - t0) / mx * 100).toFixed(1)}%;background:${x.color}"></i></i><b>${i ? '+' + (t - t0).toFixed(3) : 'Fastest'}</b></div>`).join('')}</div></section>
  ${T.length ? `<section class="wp-pn wp-pad"><h3>How the track changed</h3>${T.map(l => `<div class="wp-kv"><span>${WK.sprint ? 'In practice' : 'In P' + l.n.slice(2)}</span><b>${Math.abs(l.d * 0.9).toFixed(2)} s a lap ${l.d >= 0 ? 'quicker' : 'slower'}</b></div>`).join('')}</section>` : ''}</div></div>`;
}
// what the strategists plan, read from a trial run of the opening laps on a copy of the game in the background
const WP_TRIAL = "(function(){ let L = []; for (let s = 0; s < 4; s++) { G = JSON.parse(D.g); WK = wkUnpack(JSON.parse(D.w)).wk; RACE = null; G.e9seed = D.seed + s; A.startrace(true); try { cancelAnimationFrame(raf); } catch (e) { } RACE.started = true; const T0 = new Map(RACE.cars.map(c => [c, c.tyre])), ok = c => !c.out && c.tyre === T0.get(c) && c.e11 && c.e11.plans; let n = 0; while (!RACE.done && RACE.leaderLap < 2 && n++ < 9000) { RACE.step(0.25); RACE.events.length = 0; } L = RACE.cars.filter(ok).map(c => [c.d.id, c.tyre, c.e11.plans.slice(0, 2).map(p => [p.tyres, p.at])]); if (RACE.cars.every(c => !c.player || ok(c))) break; } return L; })()";   // (again with other luck if one of your cars had to stop on the first laps)
let WP_TR = null;
const wpPlanKey = () => WK.grid.map(e => e.d.id).join() + myEntries().map(e => [e.startTyre || 'M', e.auto !== false].join('')).join();
function wpPlans() {
  if (WK.stage !== 'grid' || !e11on('e11Plan')) return WK.wpPl && WK.stage === 'results' ? WK.wpPl.L : null; const k = wpPlanKey(); if (WK.wpPl && WK.wpPl.k === k) return WK.wpPl.L;
  if (WP_TR && WP_TR.k === k) return 'wait'; if (WP_TR) WP_TR.w.forEach(x => { try { x.terminate(); } catch (e) { } });
  const w = e15Workers(1); if (!w.length) return null; const me = WP_TR = { k, w }, wk = WK, end = L => { if (WP_TR !== me) return; w.forEach(x => { try { x.terminate(); } catch (e) { } }); WP_TR = null; if (WK !== wk) return; WK.wpPl = { k, L }; if (VIEW === 'weekend' && document.querySelector('.wp-plan')) wcKeepScroll(render); };
  w[0].ev(WP_TRIAL, { g: JSON.stringify(G), w: JSON.stringify(wkPack({ wk: WK, race: null })), seed: e9HashU(e9GameSeed(G) + ':wpplans:' + G.round) }).then(L => end(Array.isArray(L) ? L : []), () => end([]));
  return 'wait';
}
function wpBarOf(ty0, [tyres, at], laps, cls = '') {   // the stints of a plan as a bar
  const T = [ty0].concat(tyres), A0 = [0].concat(at, laps); return `<span class="wp-stint ${cls}">${T.map((k, i) => { const n = Math.max(1, (A0[i + 1] || laps) - A0[i]); return `<i style="flex:${n} 1 0;background:${(TYRE_LETTER[k] || [])[1]}">${cls ? '' : n}</i>`; }).join('')}</span>`;
}
const wpStops = at => at.length ? at.length === 1 ? `1 stop, lap ${at[0]}` : `${at.length} stops, ${at.slice(0, -1).join(', ')} and ${at[at.length - 1]}` : 'no stop';
function wpPlanBox(e) {
  const P = wpPlans(); if (!P) return ''; if (P === 'wait') return '<div class="wp-plan mu">The strategists are working on it…</div>';
  const x = P.find(r => r[0] === e.d.id); return x && x[2].length ? `<div class="wp-plan">${x[2].map((p, i) => `<div><b>Plan ${'AB'[i]}</b>${wpBarOf(x[1], p, WK.track.laps)}<small>${wpStops(p[1])}</small></div>`).join('')}</div>` : '<div class="wp-plan mu">No fixed plan. The team decides during the race.</div>';
}
function wpRepRace() {
  const t = WK.track, g = WK.grid, mine = g.filter(isMine), env = dkEnv(WK.weather.start, 0, t, WK.round), P = wpPlans(), mk = [...new Set(g.map(e => { const c = hxCar(G, e.t.id); return c && c[2] ? c[2].split(' / ')[0] : null; }).filter(Boolean))];
  const sets = e => WK.sets ? `<div class="wp-sets"><small>Tyres left</small>${wpComps().map(([k]) => { const s = setsLeft(e.d.id, k); return `<span>${wpTy(k)}${s.fresh ? s.fresh + ' new' : ''}${s.fresh && s.used ? ', ' : ''}${s.used ? s.used + ' used' : ''}${!s.fresh && !s.used ? 'none' : ''}</span>`; }).join('')}</div>` : '';
  const riv = P && P !== 'wait' ? g.filter(e => !isMine(e)).slice(0, 6).map(e => [e, P.find(r => r[0] === e.d.id)]).filter(x => x[1] && x[1][2].length) : [];
  const kv = [['Weather', String(WK.forecast || '').split(' · ').map(x => esc(x.replace(/^[^A-Za-z0-9]+/, ''))).join('<br>')], ['Air and track', `${Math.round(env.air)}°C and ${Math.round(env.track)}°C`], ...wpFacts().map(f => [f[0], f[1]]), mk.length > 1 ? ['Tyre makers', esc(mk.slice(0, -1).join(', ') + ' and ' + mk[mk.length - 1])] : null].filter(Boolean);
  return `<div class="wp-two"><div>${(mine.length ? mine : g.slice(0, 2)).map(e => `<section class="wp-pn">${wpHead(e, `Starts P${g.indexOf(e) + 1}`)}<div class="wp-pad">${wpPlanBox(e)}${sets(e)}</div></section>`).join('')}
  <section class="wp-pn wp-pad"><h3>${G.rules && G.rules.twoCompound ? 'Two compounds' : 'Tyres'}</h3><p>${G.rules && G.rules.twoCompound ? 'In a dry race each car has to use two different dry compounds, or it gets 30 seconds added.' : 'There is no compound rule this season. A car can go to the flag on one set if it lasts.'}</p></section></div>
  <div><section class="wp-pn wp-pad"><h3>Race day</h3>${kv.map(([a, b]) => `<div class="wp-kv"><span>${a}</span><b>${b}</b></div>`).join('')}</section>${riv.length || P === 'wait' ? `<section class="wp-pn wp-pad"><h3>Rivals’ likely plans</h3>${P === 'wait' ? '<p class="wp-plan mu">Reading the rival pit walls…</p>' : riv.map(([e, x]) => `<div class="wp-riv"><span style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}"><b>P${g.indexOf(e) + 1}</b>${esc(tvSur(e.d.name))}</span>${wpBarOf(x[1], x[2][0], t.laps, 'th')}<small>${x[2][0][1].length ? 'lap ' + x[2][0][1].join(', ') : 'no stop'}</small></div>`).join('')}</section>` : ''}</div></div>`;
}
function wpPageReports(now) {
  const F = wpFmt(), T = wpGoals(), met = T ? T.T.filter(x => x.st === 1).length : 0, own = F && F.own;
  const L = [['track', 'Circuit info', 'track', 'Available', () => wpRepTrack(now)], T ? ['goals', 'Race targets', 'target', met ? `${met} of ${T.T.length} met` : 'Available', () => wpRepGoals(T)] : null,
    ['fp', 'Post-practice report', 'lap', WK.fp.length ? 'Available' : 'Unlocks after practice', WK.fp.length ? wpRepFp : null], own ? null : ['race', 'Pre-race report', 'plan', ['grid', 'results'].includes(WK.stage) && WK.grid ? 'Available' : 'Unlocks after qualifying', ['grid', 'results'].includes(WK.stage) && WK.grid ? wpRepRace : null],
    WK.sprint ? ['spr', dkAcad() ? 'After the first race' : 'Post-sprint report', 'flag', WK.sprintRows ? 'Available' : 'Unlocks after the sprint', WK.sprintRows ? () => rsReport(rsLive(true)) : null] : null, ['post', 'Post-race report', 'flag', now.done ? 'Available' : 'Unlocks after the race', now.done ? () => rsReport(rsLive(false)) : null]].filter(Boolean);
  const cur = L.find(r => r[0] === WP.rep && r[4]) || L[0];
  return `<div class="wp-cols list"><section class="wp-pn wp-list reps"><div class="wp-dh">REPORTS</div>${L.map(r => `<button class="wp-li ${r === cur ? 'on' : ''}" ${r[4] ? `data-a="wprep" data-v="${r[0]}"` : 'disabled'}><span class="ic0">${s5Ico(r[4] ? r[2] : 'lock')}</span><span><b>${r[1]}</b><small>${r[3]}</small></span></button>`).join('')}</section><div class="wp-rep">${cur[4]()}</div></div>`;
}

// ---------- the board's targets for the weekend ----------
// Three targets, set by how strong the car is here: qualifying, the race and the points. Meeting one raises the board's
// confidence and pays a small bonus after the race; missing one costs a point of confidence. st: 0 open, 1 met, -1 missed
function wpGoals() {
  const X = G && G.xp; if (!X || !X.board || !G.player || !WK || !myEntries().length) return null;
  if (X.goals && X.goals.y === G.year && X.goals.r === WK.round && X.goals.T) return X.goals;
  if (ldIdle()) return null;
  const F = wpFmt(), sc = t => { try { return carScore(G, t, WK.track); } catch (e) { return 0; } }, tms = [...new Set(WK.entries.map(e => e.t))], rk = tms.slice().sort((a, b) => sc(b) - sc(a)).findIndex(t => t.id === G.player) + 1, n = WK.entries.length, two = myEntries().length > 1;
  const P = Math.min(rk === 1 ? 2 : rk * 2 - 1, Math.max(3, n - 2)), pts = G.rules && G.rules.points || POINTS, sum = (pts[P - 1] || 0) + (two ? pts[P + 2] || 0 : 0), m = e55EraM(G.year), T = [], kn = G.rules && G.rules.quali === 'knockout' && !(F && F.own) && !qH2H() && !WP_QN[qFmt()];
  const add = (k, txt, v, c, b) => T.push({ k, txt, v, c, b: Math.round(b * m * 100) / 100, st: 0 });
  if (!(F && F.codes)) { if (rk === 1) add('q', 'Qualify on the front row', 2, 1, 0.25); else if (kn && rk <= 4 && two) add('q3', 'Both cars in Q3', 2, 1, 0.25); else if (kn && rk <= 6) add('q3', two ? 'One car in Q3' : 'Get into Q3', 1, 1, 0.25); else if (kn) add('q2', two ? 'One car in Q2' : 'Get into Q2', 1, 1, 0.25); else add('q', `${two ? 'Best car qualifies' : 'Qualify'} P${P} or better`, P, 1, 0.25); }
  add('r', `${two ? 'Best car' : 'Finish'} P${P} or better`, P, 2, 0.5);
  if (!(F && F.nopts)) { if (sum) add('p', `Score ${sum} point${sum === 1 ? '' : 's'} or more`, sum, 1, 0.25); else add('f', two ? 'Both cars finish' : 'Finish the race', two ? 2 : 1, 1, 0.25); }
  return X.goals = { y: G.year, r: WK.round, T, conf0: X.board.conf };
}
function wpGoalQ(W) {   // qualifying is over: was the target met?
  const g = W.T.find(x => /^q/.test(x.k)); if (!g || g.st || !WK.grid || ['fp', 'squali', 'quali', 'sgrid', 'sprint', 'sresults'].includes(WK.stage)) return;
  const Q = WK.Q, L = Q && Q.stage > 3 && Q.top ? Q.top.concat(Q.out2 || [], Q.out1 || []).map(x => x.e) : WK.grid, me = myEntries(), pos = me.map(e => L.indexOf(e) + 1).filter(Boolean).sort((a, b) => a - b);
  const inn = k => k === 'q3' ? me.filter(e => (Q.top || []).some(x => x.e === e)).length : me.filter(e => !(Q.out1 || []).some(x => x.e === e) && L.includes(e)).length;
  g.st = (g.k === 'q' ? pos[0] && pos[0] <= g.v : inn(g.k) >= g.v) ? 1 : -1; g.now = me.filter(e => L.includes(e)).map(e => `${esc(wpSur(e.d.name))} P${L.indexOf(e) + 1}`).join(', ');
}
applyRaceResult = (function (prev) { return function (G0, race) {
  if (race && !race.sprint && G0 === G && WK && G.player) try { const W = wpGoals(); if (W) wpGoalQ(W); } catch (e) { console.error(e); }
  const out = prev.apply(this, arguments);
  try {
    const W = G0 === G && race && !race.sprint && G0.xp && G0.xp.goals, s = G0.results[G0.results.length - 1]; if (!W || W.done || !s || W.r !== s.round - 1 || W.y !== s.year) return out;
    const mine = s.rows.filter(r => r.team === G0.player), fin = mine.filter(r => !r.out && r.pos), best = Math.min(99, ...fin.map(r => r.pos)), pts = mine.reduce((a, r) => a + (r.pts || 0), 0); let dc = 0, $ = 0;
    W.T.forEach(g => { if (g.k === 'r') { g.st = best <= g.v ? 1 : -1; g.now = best < 99 ? `Best car P${best}` : 'No car finished'; } if (g.k === 'p') { g.st = pts >= g.v ? 1 : -1; g.now = `${pts} point${pts === 1 ? '' : 's'}`; } if (g.k === 'f') { g.st = fin.length >= g.v ? 1 : -1; g.now = `${fin.length} of ${mine.length} finished`; } if (g.st > 0) { dc += g.c; $ += g.b; } else if (g.st < 0) dc--; });
    W.done = 1; W.dc = dc; W.m = Math.round($ * 100) / 100; G0.xp.board.conf = clamp(G0.xp.board.conf + dc, 0, 100); G0.teams[G0.player].money += W.m;
    const k = W.T.filter(g => g.st > 0).length; news(G0, `🎯 Race targets: ${k} of ${W.T.length} met. The board's confidence ${dc ? `goes ${dc > 0 ? 'up' : 'down'} by ${Math.abs(dc)}` : 'stays as it was'}${W.m ? `, and the bonus is ${wpM(W.m)}` : ''}.`);
  } catch (e) { console.error(e); }
  return out;
}; })(applyRaceResult);
const wpM = v => '$' + v.toFixed(2) + 'M', WP_GI = { q: ['clock', 'Qualifying'], r: ['flag', 'Race'], p: ['cup', 'Points'], f: ['flag', 'Finish'] };
const wpGoalRow = g => { const [ic, n] = WP_GI[g.k[0]], S = g.st > 0 ? ['ok', 'Met', 'tick'] : g.st < 0 ? ['bad', 'Missed', 'no'] : ['', 'Open', '']; return `<section class="wp-pn wp-goal"><span class="ic0">${s5Ico(ic)}</span><div class="t"><small>${n}</small><b>${g.txt}</b><em>${g.now || (g.k === 'q3' ? 'Decided in Q2' : g.k === 'q2' ? 'Decided in Q1' : g.k === 'q' ? 'Decided in qualifying' : 'Decided on race day')}</em></div><div class="rw"><small>Reward</small><span>Confidence +${g.c}</span><span>Bonus ${wpM(g.b)}</span></div><span class="st ${S[0]}">${S[2] ? s5Ico(S[2]) : ''}${S[1]}</span></section>`; };
const wpGoalBox = W => pgBox('Race targets', W.T.map(g => `<div class="wp-kv pg-act pg-tg">${s5Ico(g.st > 0 ? 'tick' : 'no')}<span class="${g.st > 0 ? 'g' : 'r'}">${g.txt}${g.now ? `<small>${g.now}</small>` : ''}</span></div>`).join('') + (W.m ? pgKv('Bonus', wpM(W.m)) : ''), `<b class="${W.dc > 0 ? 'g' : W.dc < 0 ? 'r' : ''}">Confidence ${W.dc > 0 ? '+' + W.dc : W.dc < 0 ? '−' + -W.dc : 'as it was'}</b>`, 'wp-gb');
function wpRepGoals(W) {
  wpGoalQ(W); const c = Math.round(G.xp.board.conf), set = W.T.reduce((a, g) => a + (g.st > 0 ? g.c : g.st < 0 ? -1 : 0), 0), max = clamp(c + W.T.reduce((a, g) => a + (g.st > 0 ? g.c : g.st < 0 ? -1 : g.c), 0), 0, 100);
  return `<div class="wp-goals"><h2>What the board wants from this weekend</h2>${W.T.map(wpGoalRow).join('')}<section class="wp-pn wp-pad"><div class="wp-rh"><h3>Board confidence</h3><strong>${c}<small> / 100</small></strong></div><div class="wp-conf"><i style="width:${max}%"></i><i style="width:${c}%"></i></div><p>${c} now, ${max} after the race if you meet ${set || W.T.some(g => g.st) ? 'the targets that are still open' : 'every target'}. A missed target takes 1 off.</p></section></div>`;
}
// after the race: how it went, on the results page

// ---------- Preparation ----------
const wpHead = (e, x) => `<div class="wp-dh2" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}">${wpWho(e.d)}<b>${x}</b></div>`;
const wpPc = v => Math.round((v || 0) * 100);
const wpBars = e => `<div class="wp-bars">${[['Set-up', e.setup], ['Tyre know-how', e.tyreKnow], ['Quali prep', e.qualiPrep]].map(([n, v]) => `<div><span>${n}</span><i><i style="width:${wpPc(v)}%;background:${e.t.color}"></i></i><b>${wpPc(v)}%</b></div>`).join('')}</div>`;
// a row of choices: a the action, L [[value, label, note]], now the one that is on; flip: the action switches, so the one that is on does nothing
function wpSeg(e, lab, a, L, now, o = {}) {
  const b = ([v, n, s]) => { const on = String(v) === String(now); return `<button class="${on ? 'on' : ''}" ${on && o.flip ? '' : `data-a="${a}"`} data-d="${e.d.id}" ${o.k ? `data-k="${o.k}"` : ''} data-v="${v}" aria-pressed="${on}" ${o.off && o.off(v) ? 'disabled' : ''}>${o.tile ? `<b>${n}</b>${s ? `<small>${s}</small>` : ''}` : n}</button>`; };
  return o.tile ? `<div class="wp-opt" ${o.tip ? `title="${esc(o.tip)}"` : ''}><span>${lab}</span><div style="--n:${L.length}">${L.map(b).join('')}</div></div>` : `<div class="wp-ctl ${lab ? '' : 'w'}" ${o.tip ? `title="${esc(o.tip)}"` : ''}>${lab ? `<span>${lab}</span>` : ''}<div class="wp-seg">${L.map(b).join('')}</div></div>`;
}
const wpSec = (h, b, x = '') => b ? `<div class="wp-sec"><h3>${h}${x}</h3>${b}</div>` : '';
// the set-up of a car. Practice works on all of it; after that the wing, the ride height and the wet set-up can still be changed until qualifying
function wpSetup(e, fp) {
  const own = e.t.id === G.player, on = e7('e7Phys'); let h = '';
  if (fp && e8('e8Bal') && on) h += wpSeg(e, 'Balance', 'e8aim', [['auto', 'Auto'], ['front', 'Front'], ['neutral', 'Neutral'], ['rear', 'Rear']], e8Aim(e), { tip: `What set-up runs aim for. Front grip cures understeer, rear grip cures oversteer, Auto follows the engineers. The car is at ${(e8CarBal(G, e.d, e.t) * 100).toFixed(0)}, and he likes ${e8PrefTxt(e8Pref(e.d))}.` });
  if (e11on('e11Setup') && on) { const s = e11Set(e), LV = [[-1, 'Low'], [0, 'Mid'], [1, 'High']]; h += wpSeg(e, 'Wing', 'e11set', LV, s.wg, { k: 'wg', tip: 'More wing is quicker in the corners and slower on the straights.' }) + wpSeg(e, 'Ride height', 'e11set', LV, s.rh, { k: 'rh', tip: `Lower is faster${e11GE(G.year) ? ', a lot with these ground-effect cars,' : ''} but the car can touch the ground over bumps.` }); }
  if (fp && e18on('e18Cool') && own) h += wpSeg(e, 'Cooling', 'e18cool', [['open', 'Open'], ['std', 'Standard'], ['tight', 'Tight']], e18Cool(e), { tip: 'Open cooling is a little slower but keeps the engine safe in the heat. Tight is the other way round.' });
  if (fp && e51on('e51Brk') && own) h += wpSeg(e, 'Brake ducts', 'e51brk', [['small', 'Small'], ['std', 'Standard'], ['large', 'Large']], e51Brk(e), { tip: `Small ducts have less drag but the brakes run hotter. Braking here is ${(s => s > 1.2 ? 'heavy' : s < 0.85 ? 'light' : 'average')(e51BrkSev(G, WK.track))}.` });
  if (fp && e52on('e52Mile') && own) h += wpSeg(e, 'Engine', 'e52mile', [['save', 'Save'], ['std', 'Normal'], ['push', 'Push']], e52Mile(e), { tip: 'Push is quicker and wears the engine more. Save is the other way round.' });
  if (e12on('e12Wet')) h += wpSeg(e, 'Set-up for', 'e12wet', [['false', 'Dry'], ['true', 'Wet']], !!e12WetSet(e), { flip: 1, tip: 'The wet set-up is about 0.6 s a lap quicker in the rain and 0.3 s slower in the dry.' });
  const m = fp && h && e10on('e10Share') && WK.entries.find(x => x.t.id === e.t.id && x.d.id !== e.d.id);
  return wpSec('Car set-up', h, m ? `<button class="wp-sm" data-a="e10copy" data-d="${e.d.id}" data-v="${m.d.id}" title="Use ${esc(m.d.name)}’s set-up direction and some of the set-up work. It costs time if your driver likes a different balance.">Copy ${esc(s5First(m.d.name).trim() || m.d.name)}’s set-up</button>` : '');
}
// what the driver said after his last set-up run, with a button to do as he asks (btn: show the buttons)
function wpSay(e, btn, late) {
  const T = WK.fpSay && WK.fpSay[e.d.id], on = x => x.a === 'e8aim' ? e8Aim(e) === x.v : e11Set(e)[x.k] === x.v;
  if (!T) return btn && !late ? `<p class="mu">Run a session with the ${PROGRAMS.setup.name} plan to hear what he thinks of the car.</p>` : '';
  const L = T.say.filter(x => !late || x.a === 'e11set'); if (!L.length) return T.say.length ? '' : '<p>“The car feels fantastic. Don’t touch anything!”</p>';
  return L.map(x => `<div class="wp-say"><p>“${esc(x.txt)}”</p>${btn ? `<button class="wp-bt ${on(x) ? 'on' : ''}" data-a="${x.a}" data-d="${e.d.id}" ${x.k ? `data-k="${x.k}"` : ''} data-v="${x.v}">${on(x) ? s5Ico('tick') : ''}${esc(x.k === 'wg' ? 'Wing ' + E11_LV[x.v].toLowerCase() : x.k === 'rh' ? 'Ride height ' + E11_LV[x.v].toLowerCase() : x.lab)}</button>` : ''}</div>`).join('');
}
const wpPrepFp = e => wpBars(e) + wpSec('Run plan', wpSeg(e, '', 'prog', Object.entries(PROGRAMS).map(([k, p]) => [k, p.name]), WK.programs[e.d.id] || 'setup')) + wpSetup(e, true) + wpSec('What the driver says', wpSay(e, true));
const WP_RISK = [['safe', 'Safe', 'No risks, clean laps'], ['normal', 'Normal', 'Quick, with a small risk'], ['all', 'All-out', 'Fastest, but may go off']];
function wpPrepQ(e, key) {
  const QS = WK[key], n = qNext(key), y = G.year; if (QS.alive && !QS.alive.includes(e)) return '<p class="wp-sec mu">Knocked out. His qualifying is over.</p>';
  let h = wpSeg(e, 'How hard to push', 'risk', WP_RISK, WK.risks[e.d.id] || 'normal', { tile: 1 });
  if (simC('e3QTime')) h += wpSeg(e, 'When to run', 'e3qtime', [['early', 'Early', 'Clear track, less grip'], ['std', 'Standard', 'In the middle'], ['late', 'Late', 'Best grip, may meet traffic']], (WK.qtime || {})[e.d.id] || 'std', { tile: 1 });
  const soon = e16on('e16WetQ') && WK.e11f && WK.e11f.length ? e16RainSoon(WK, key + (n || 1)) : null;
  if (soon != null) h += wpSeg(e, `Rain ${soon ? `about ${soon} minutes in` : 'from the start'}`, 'e16qt', [['early', 'Go early', 'Driest track'], ['normal', 'Normal', 'As planned'], ['late', 'Go late', 'Hope it dries']], (WK.e16qt || {})[e.d.id] || 'normal', { tile: 1 });
  const P = e14Pair(WK.track, y), soft = P && P[0] === 'M' ? 'M' : 'S', nm = TYRES[soft].name.toLowerCase(), save = e18on('e18Save') && WK.sets && (n === 1 || n === 2);
  if (save) h += wpSeg(e, 'Tyres', 'e18save', [['normal', 'New', `New ${nm}s in every part`], ['q1', 'Save in Q1', `Used ${nm}s in Q1`], ['q12', n === 1 ? 'Save in Q1, Q2' : 'Save in Q2', n === 1 ? `Used ${nm}s in both` : `Used ${nm}s in Q2`]].filter(x => n === 1 || x[0] !== 'q1'), (WK.e18save || {})[e.d.id] || 'normal', { tile: 1, tip: 'A used set is about half a second a lap slower, but the new ones wait for Q3.' });
  if (e51on('e51Top10') && y >= 2010 && y <= 2021 && key === 'Q' && n >= 1 && !(y > 2013 && n > 2)) { const T = [...new Set(P || ['S', 'M', 'H'])]; h += wpSeg(e, `Start tyre if he makes the top ten`, 'e51q2', T.map(k => [k, TYRES[k].name, '']), (WK.e51q2c || {})[e.d.id] || T[0], { tile: 1, tip: `The set of the best ${y <= 2013 ? 'Q3' : 'Q2'} lap is the set for the start.` }); }
  if (e53on('e53QMode') && y >= 2014 && y <= 2020) h += wpSeg(e, 'Engine mode', 'e53qm', [['false', 'Normal', 'Saves the power unit'], ['true', 'Quali mode', 'About 0.25 s a lap']], !!e53QM(e), { tile: 1, flip: 1 });
  if (e6('e6Fuel') && e6RefuelYear(G)) h += wpSeg(e, 'Fuel for the first stint', 'e6fuel', [[1, 'Heavy', 'One stop'], [2, 'Medium', 'Two stops'], [3, 'Light', 'Three stops']], e6Plan(e), { tile: 1, tip: `Lighter is faster${y >= 2006 ? ' in the last part of qualifying' : ''}, but he has to stop sooner.` });
  if (e4PfOn(G)) h += wpSeg(e, 'Set-up for the race', 'e4pf', [['dry', 'Dry', 'Expect no rain'], ['bal', 'Balanced', 'Ready for both'], ['wet', 'Wet', 'Expect rain']], e4PfOf(e), { tile: 1, tip: 'Parc fermé: the set-up chosen now is kept for the race.' });
  const s = WK.sets && setsLeft(e.d.id, soft), late = !QS.rounds.length && (key === 'SQ' || !WK.sprint);
  return `<div class="wp-pad wp-opts">${h}</div>${late ? wpSetup(e, false) + wpSec('What the driver says', wpSay(e, true, true)) : ''}${s ? `<div class="wp-sec wp-sl"><h3>${TYRES[soft].name} sets</h3><span>${Array(Math.min(10, s.fresh)).fill(wpTy(soft)).join('')}${Array(Math.min(10, s.used)).fill(wpTy(soft, 'dim')).join('')}</span><small>${s.fresh} new, ${s.used} used</small></div>` : ''}`;
}
function wpPrepRace(e, spr) {
  const W = spr ? WK.sweather : WK.weather, C = wpComps().map(x => x[0]), L = C.length ? C : ['S', 'M', 'H'], own = e14on('e14Cmp') && e14Pair(WK.track, G.year);
  let h = W.start <= 0.22 ? wpSec('Start on', wpSeg(e, '', 'stt', ['S', 'M', 'H'].filter(k => !own || L.includes(k)).map(k => [k, wpTy(k) + TYRES[k].name]), (spr ? e.sStartTyre : e.startTyre) || 'M')) : wpSec('Start on', '<p class="mu">The track is wet. The team fits wet-weather tyres.</p>');
  h += wpSec('Strategy', `${spr ? '' : wpPlanBox(e)}<label class="wp-sw"><span><b>Automatic pit stops</b><small>You can still call a stop yourself</small></span><input type="checkbox" data-a="autostrat" data-d="${e.d.id}" ${e.auto !== false ? 'checked' : ''}><i></i></label>`);
  let c = '';
  if (!spr && e4PfOn(G)) c += wpSeg(e, 'Set-up for', 'e4pf', Object.entries(E4_PF), e4PfOf(e), { tip: 'Changing it now breaks parc fermé: the car starts from the pit lane.' });
  if (!spr && e7('e7Tyre4')) { const pr = e7Prescr(G); c += wpSeg(e, 'Tyre pressure', 'e7press', [[-1, 'Low'], [0, 'Standard'], [1, 'High']], e7PressOf(e), { off: v => pr && v < 0, tip: `Low has more grip but more heat and wear. High lasts longer.${pr ? ' Pirelli sets a minimum, so Low is not allowed.' : ''}` }); }
  const pr = spr ? null : puRules(G); if (pr) { const st = puState(G, e.d.id), over = st.units + 1 > pr.limit; c += `<div class="wp-ln"><span><b>Power unit ${st.units} of ${pr.limit}</b><small>${wpPc(st.wear)}% worn</small></span>${WK.newPU && WK.newPU[e.d.id] ? '<em>New unit fitted</em>' : `<button class="wp-bt" data-a="xpnewpu" data-v="${e.d.id}">Fit a new unit${over ? ' (+10 places)' : ''}</button>`}</div>`; }
  if (!spr && fiaOn()) c += `<div class="wp-ln"><span><b>Work on the set-up</b><small>Parc fermé: the car would start from the pit lane</small></span>${WK.fiaPitStart && WK.fiaPitStart[e.d.id] ? '<em>Starts from the pit lane</em>' : `<button class="wp-bt" data-a="fiapf" data-v="${e.d.id}">Change it</button>`}</div>`;
  return h + wpSec('Car', c);
}
// the engine's own cards (their titles without the little pictures)
const wpCards = L => L.map(f => { try { return f() || ''; } catch (e) { return ''; } }).join('').replace(/<h3>[^A-Za-z<]+/g, '<h3>');
const wpKv = (h, L) => `<section class="wp-pn wp-pad"><h3>${h}</h3>${L.map(([a, b]) => `<div class="wp-kv"><span>${a}</span><b>${b}</b></div>`).join('')}</section>`;
function wpPagePrep(now) {
  if (now.prepHtml) return `<div class="wp-fmt dk">${now.prepHtml}</div>`;
  const mine = myEntries(), k = now.prep, T = WK.e12tt || { fp: [] }, tt = k === 'fp' ? T.fp[(WK.session || 1) - 1] : k === 'q' ? T.q : T.race, i = Math.min(WP.drv, mine.length - 1);
  const grid = now.sprint ? WK.sgrid : WK.grid, cards = mine.map((e, j) => `<section class="wp-pn wp-dc ${j === i ? 'sel' : ''}">${wpHead(e, k === 'race' ? `Starts P${(grid || []).indexOf(e) + 1}` : e.d.num != null ? e.d.num : '')}${k === 'fp' ? wpPrepFp(e) : k === 'q' ? wpPrepQ(e, now.key) : wpPrepRace(e, now.sprint)}</section>`).join('');
  let side = wpKv(k === 'race' && !now.sprint ? 'Race day' : 'This session', now.rows.filter(r => r[0] !== 'thermo' && r[0] !== 'drop').map(r => [r[1].replace('Expected weather', 'Weather'), r[2]]).concat([['Air and track', `${wpAir(tt)}°C${tt != null ? ` and ${Math.round(tt)}°C` : ''}`]]));
  if (k === 'fp') side += wpCards([fiaPracticeCard, e55TrkCard, e55TrCard]);
  if (k === 'q' && WK.fp.length) { const L = WK.fp[WK.fp.length - 1], b = L[0]; side += wpKv(WK.sprint ? 'In practice' : `In practice ${WK.fp.length}`, [['Fastest lap', b.t != null ? fmtTime(b.t) : '--']].concat(mine.map(e => { const p = L.findIndex(r => r.e === e); return [esc(wpSur(e.d.name)), p < 0 ? 'Did not run' : `P${p + 1}${p && L[p].t != null ? `, +${(L[p].t - b.t).toFixed(3)}` : ''}`]; }))) + (e4PfOn(G) ? '<section class="wp-pn wp-pad"><h3>Parc fermé</h3><p>The car stays as it is from the first lap of qualifying until the race. Changing the set-up later means starting from the pit lane.</p></section>' : ''); }
  if (k === 'race' && !now.sprint) side += wpCards([e54PfCard, e17StratCard, e16RaceCard, e18RivalCard]);
  return `${mine.length > 1 ? `<div class="wp-dt" style="--n:${mine.length}">${mine.map((e, j) => `<button class="${j === i ? 'on' : ''}" data-a="wpdrv" data-v="${j}" style="--tc:${e.t.color};--ti:${dkInk(e.t.color)}">${dkFlag(e.d.nat)}${esc(tvSur(e.d.name))}</button>`).join('')}</div>` : ''}${now.extra ? `<div class="wp-fmt dk">${now.extra}</div>` : ''}<div class="wp-prep n${Math.min(3, mine.length)}">${cards}<div class="wp-side">${side}</div></div>`;
}

// ---------- Session options ----------
function wpPageOpts(now) {
  const mgr = wpMgr(), race = now.prep === 'race', what = race ? now.sprint ? 'sprint' : 'race' : 'session', order = (WK.grid && WK.grid.length ? WK.grid : WK.entries).slice(0, 20), to = now.to || wpTo(), live = now.watch;
  const pic = `<span class="pic"><span class="tw">${order.slice(0, 12).map(e => `<i class="${isMine(e) ? 'me' : ''}" style="--tc:${e.t.color}"></i>`).join('')}</span>${wpLine('ol', 5, order.map((e, i) => [(0.02 + i * 0.047) % 1, e.t.color, isMine(e)]))}</span>`;
  const list = to.length ? `<section class="wp-pn wp-pad wp-to"><h2>Simulate to</h2><p>Skips everything before it.${mgr ? ' Your team keeps the plans you set in Preparation.' : ''}</p>${to.map(([c, n, s, v, a]) => `<button data-a="${a || 'wpsimto'}" data-v="${v}"><span class="wp-chip">${c}</span><span><b>${esc(n)}</b><small>${esc(s || '')}</small></span>${wpChev}</button>`).join('<i></i>')}</section>` : '';
  return `<div class="wp-cols opts ${to.length ? '' : 'one'}"><div>${live ? `<button class="wp-man" data-a="${live[0]}" ${live[1] ? `data-v="${live[1]}"` : ''} data-enter="1">${pic}<span class="mb">${s5Ico('wheel')}<span><b>${mgr ? 'Manage' : 'Watch'} ${what}</b><small>${mgr ? race ? 'Watch it live and call the stops' : now.prep === 'fp' ? 'Watch it live and see your run plans work' : 'Watch it live, lap by lap' : 'See it live, lap by lap'}</small></span>${wpChev}</span></button>` : ''}
  <button class="wp-simu ${live ? '' : 'big'}" data-a="${now.sim[0]}" ${now.sim[1] ? `data-v="${now.sim[1]}"` : ''} ${live ? '' : 'data-enter="1"'}>${s5Ico('flag')}<span><b>Simulate ${what}</b><small>Skip to the result</small></span>${wpChev}</button></div>${list}</div>`;
}

// ---------- the page ----------
const wpHasPrep = now => !!(now.prepHtml || now.prep && !(now.prep === 'q' && now.solo) && wpMgr() && myEntries().length);
function wkPage() {
  wpAdvance(); const F = wpFmt(), now = wpNow(), wk = `${G.year}:${WK.round}`, Q = WK.Q || {}, R = wpResults(), sig = R.map(r => r.id + r.title).join(), at = [wk, WK.stage, WK.session, Q.stage, (WK.SQ || {}).stage, F && F.at ? F.at() : ''].join();
  if (WP.at !== at) {   // a new session: back to the weekend page, with the result that has just come in
    const on = WP.wk === wk, seen = R.length > 0 && (on ? sig !== WP.n : WK.stage === 'results'); Object.assign(WP, { at, step: 0, n: sig, tab: on && now.act ? 'fmt' : seen ? 'results' : on && R.length && F && F.tab ? 'fmt' : 'over', res: seen ? null : WP.res, rep: WK.stage === 'results' ? 'post' : on ? WP.rep : 'track', wk });
  }
  if (WP.step === 1 && !wpHasPrep(now)) WP.step = 2; if (WP.step && now.act) WP.step = 0;
  const T = [['over', 'Overview'], R.length ? ['results', 'Results'] : null, F && F.tab ? ['fmt', F.tab] : null, ['reports', 'Reports']].filter(Boolean); if (!T.some(t => t[0] === WP.tab)) WP.tab = 'over'; if (!WP.step && WP.tab === 'over') WP.ov = WP.at;
  const gp = wpGP().toUpperCase(), last = now.done && G.round >= G.cal.length, act = now.act && WP.tab === 'fmt' ? now.act : null, lab = now.done ? WK_GO.map(x => x()).find(Boolean) : '';
  const go = now.done ? Array.isArray(lab) ? [lab[1], lab[0]] : [last ? 'endseason' : 'tohq', lab || (last ? 'Season review' : 'Continue')] : WP.step === 2 || act && !act.a ? null : [act ? 'wpact' : 'wpgo', act ? act.label : 'Continue'];
  const fh = !WP.step && WP.tab === 'fmt' ? F.html() : '', mr = act && act.more ? act.more.filter(([a, v]) => !new RegExp(`data-a="${a}" data-v="${v}"`).test(fh)) : [];
  const more = mr.length ? `<div class="wp-act">${mr.map(([a, v, l]) => `<button class="wp-bt" data-a="${a}" ${v ? `data-v="${v}"` : ''}>${l}</button>`).join('')}</div>` : '';
  const body = WP.step === 1 ? wpPagePrep(now) : WP.step === 2 ? wpPageOpts(now) : WP.tab === 'results' ? wpPageResults() : WP.tab === 'reports' ? wpPageReports(now) : WP.tab === 'fmt' ? `<div class="wp-fmt dk">${more}${fh}</div>` : wpPageOver(now), o = { cls: `s${WP.step} t-${WP.tab}`, track: WK.track, go, body };
  if (WP.step) return pgFrame(Object.assign(o, { back: ['wpback'], title: WP.step === 1 ? 'PREPARATION' : 'SESSION OPTIONS', code: now.long, sub: `${esc(wpGP())} ${G.year}`, bare: true }));
  return pgFrame(Object.assign(o, { flag: WK.track.cc, title: `${esc(gp)} ${G.year}`, short: `${esc(gp.replace(/ GRAND PRIX$/, ' GP'))} ${G.year}`, code: now.title, sub: `${F && F.name ? F.name + ', round' : 'Round'} ${WK.round + 1} of ${G.cal.length}`, nav: T.map(([k, n]) => ['wptab', k, n, k === WP.tab]) }));
}
const wpDraw = () => { render(); const m = document.querySelector('.wp main'); if (m) m.scrollTop = 0; };
Object.assign(A, {
  wpgo() { const now = wpNow(); if (now.act) WP.tab = 'fmt'; else if (!WP.step && WP.ov !== WP.at) WP.tab = 'over'; else WP.step = WP.step === 0 && wpHasPrep(now) ? 1 : 2; wpDraw(); },
  wpact() { const c = wpNow().act; if (c && c.a) A[c.a](c.v ? { dataset: { v: c.v } } : undefined); if (VIEW === 'weekend' && document.querySelector('.wp')) wcKeepScroll(render); },
  wpback() { WP.step = WP.step === 2 && wpHasPrep(wpNow()) ? 1 : 0; wpDraw(); },
  wptab(el) { WP.tab = el.dataset.v; wpDraw(); },
  wpres(el) { WP.res = el.dataset.v; wpDraw(); },
  wprep(el) { WP.rep = el.dataset.v; wpDraw(); },
  wpdrv(el) { WP.drv = +el.dataset.v; render(); },
  wpsimfp() { A.runfp(true); wpDraw(); },
  wpsimq() { A.runq(true); wpDraw(); },
  wpsimto(el) { wpSimTo(el.dataset.v); autosave(); wpDraw(); }
});
// the weekend stages between the sessions belong to this page
viewWeekend = (function (prev) { return function () {
  const S = WK && WK.stage, busy = WK && (fpLive() || ['quali', 'squali'].includes(S) && curQS().live && !curQS().live.done);
  if (WK && !busy && ['fp', 'squali', 'sgrid', 'sresults', 'quali', 'grid', 'wbreak', 'results'].includes(S) && !(WK.diceShow && diceOn() && G.dice && S === WK.diceStage) && !sfOpen() && !(WK.bg && bgL() && WK.bg.open && S === 'results') && !(WK.lm && lmL() && WK.lm.open && (S === 'results' || S === 'fp' && !WK.fp.length))) return wkPage();
  return prev.apply(this, arguments);
}; })(viewWeekend);
