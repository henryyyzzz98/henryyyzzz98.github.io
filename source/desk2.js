// ===================== Desktop: standings, results screens, global theme =====================
const DK2 = { st: 'd', legend: true, modern: true, markers: 0, panel: 'grid' };
const DK_MARKERS = ['none', 'pole & fastest lap', 'sprint results'];
const dkMine = r => G.player ? r.team === G.player : r.id === G.follow;
function dkCsv(name, rows) {
  const csv = rows.map(r => r.map(x => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- result cell colouring ----------
function dkResCls(r) { if (!r) return ''; if (r.out) return /disq/i.test(r.out) ? 'c-dsq' : 'c-ret'; if (r.pos === 1) return 'c-1'; if (r.pos === 2) return 'c-2'; if (r.pos === 3) return 'c-3'; return r.pts > 0 ? 'c-pts' : 'c-np'; }
function dkResTxt(r, res) {
  if (!r) return ''; let t = r.out ? (/disq/i.test(r.out) ? 'DSQ' : 'RET') : String(r.pos);
  if (DK2.markers === 1) { if (r.grid === 1) t = `<b class="pl">${t}</b>`; if (res.fastest && res.fastest.code === r.code) t = `<i>${t}</i>`; }
  if (DK2.markers === 2 && res.sprint) { const s = res.sprint.find(x => x.id === r.id); if (s && !s.out) t += `<sup>${s.pos}</sup>`; }
  return t;
}

// ---------- championship standings ----------

// ---------- race / sprint results screen ----------
// points tables "as of" a round: rowSets = arrays of result rows to add up
function dkPts(rowSets) { const d = new Map(), t = new Map(); rowSets.forEach(rs => (rs || []).forEach(r => { d.set(r.id, (d.get(r.id) || 0) + (r.pts || 0)); t.set(r.team, (t.get(r.team) || 0) + (r.pts || 0)); })); return { d, t }; }
function dkRank(map, upto, isTeam) {
  const ids = new Set(map.keys()); if (!isTeam) Object.values(G.drivers).forEach(d => { if (d.team) ids.add(d.id); }); else Object.keys(G.teams).forEach(id => ids.add(id));
  const name = id => isTeam ? (G.teams[id] ? G.teams[id].name : id) : (G.drivers[id] ? G.drivers[id].name : id);
  const cb = new Map(); const cbOf = id => { if (!cb.has(id)) cb.set(id, countback(G, x => isTeam ? x.team === id : x.id === id, upto)); return cb.get(id); };
  return [...ids].filter(id => isTeam ? G.teams[id] : G.drivers[id]).sort((a, b) => (map.get(b) || 0) - (map.get(a) || 0) || cbOf(a) && cbCompare(cbOf(a), cbOf(b)) || name(a).localeCompare(name(b)));
}
// one results screen used for the live race / sprint and for past rounds from the calendar
// the constructor as the official results name it (chassis + engine where they differ)
function dkConsName(t) { try { return docCons({ t }); } catch (e) { return t.name; } }

// ---------- past rounds from the calendar ----------
function dkCalcLeaders(race) {
  if (!race || !race.cars) return null; const segs = []; const maxN = Math.max(...race.cars.map(c => c.cross.length - 1));
  for (let n = 1; n <= Math.min(maxN, race.laps); n++) {
    let best = null; race.cars.forEach(c => { if (c.cross[n] != null && (!best || c.cross[n] < best.cross[n])) best = c; });
    if (!best) break; const last = segs[segs.length - 1];
    if (last && last.id === best.d.id) last.to = n; else segs.push({ id: best.d.id, name: best.d.name, team: best.t.id, from: n, to: n });
  }
  return segs;
}
function dkArchExport(k) {
  const r = G.results[k]; if (!r) return;
    const A0 = r.arch || {}, t = TRACK_BY_ID[r.track] || roundTrack(G, k), ac = dkAcad();
    const nm = id => G.drivers[id] ? G.drivers[id].name : id, tm = id => G.teams[id] ? G.teams[id].name : (id || ''), en = id => G.teams[id] ? dkEngine(G.teams[id]) : '';
    const out = [['Session', 'Pos', 'Driver', 'Team', 'Engine', 'Tyre', 'Time', 'Gap', 'Laps', 'Grid', 'Stops', 'Status', 'Points']];
    (A0.fp || []).forEach((ss, i) => { const lab = A0.sprintFp && A0.fp.length === 1 ? 'Practice' : 'FP' + (i + 1);
      ss.forEach((x, j) => out.push([lab, j + 1, nm(x[0]), tm(x[1]), en(x[1]), TYRES[x[4]] ? TYRES[x[4]].name : x[4], fmtTime(x[2]), j ? (x[2] - ss[0][2]).toFixed(3) : '', x[3], '', '', '', ''])); });
    const qual = (Q, pre) => { if (!Q) return; const ty = TYRES[A0.qtyre || 'S'] ? TYRES[A0.qtyre || 'S'].name : '';
      Q.rounds.forEach(rd => { const lab = Q.single ? (pre === 'SQ' ? 'Sprint Qualifying' : 'Qualifying') : pre + rd.stage, l = rd.res.find(x => x[2] != null);
        rd.res.forEach((x, j) => out.push([lab, j + 1, nm(x[0]), tm(x[1]), en(x[1]), ty, x[2] != null ? fmtTime(x[2]) : (x[3] ? 'CRASH' : 'NO TIME'), x[2] != null && l && j ? (x[2] - l[2]).toFixed(3) : '', '', '', '', x[3] ? 'Crashed' : '', ''])); });
      if (Q.grid && Q.grid.length) Q.grid.forEach((id, j) => { const d = G.drivers[id]; out.push([pre === 'SQ' ? 'Sprint Grid' : 'Starting Grid', j + 1, nm(id), d ? tm(d.team) : '', d ? en(d.team) : '', '', '', '', '', j + 1, '', '', '']); }); };
    const race = (rows, lab) => (rows || []).forEach(x => out.push([lab, x.out ? 'DNF' : x.pos, x.name, tm(x.team), en(x.team), '', x.time ? fmtTime(x.time) : '', '', x.laps, x.grid, x.stops, x.out || 'Finished', x.pts || 0]));
    if (ac) { qual(A0.q, 'Q'); race(r.sprint, 'Reverse Grid Race'); race(r.rows, 'Feature Race'); }
    else { qual(A0.sq, 'SQ'); race(r.sprint, 'Sprint'); qual(A0.q, 'Q'); race(r.rows, 'Race'); }
    dkCsv(`weekend-R${r.round || k + 1}-${(t && t.id) || r.track}-${r.year || G.year}.csv`, out);
}
function dkQArch(wk, key) {
  const QS = wk[key]; if (!QS || !QS.rounds || !QS.rounds.length) return null;
  return { single: key === 'Q' && G.rules && G.rules.quali === 'single', grid: (key === 'SQ' ? wk.sgrid : wk.grid || []).map(e => e.d.id),
    rounds: QS.rounds.map(r => ({ stage: r.stage, res: r.res.map(x => [x.e.d.id, x.e.t.id, x.t == null ? null : +x.t.toFixed(3), x.crash ? 1 : 0]) })) };
}
const _dk2_applyRaceResult = applyRaceResult;
applyRaceResult = function (G0, race, wk) {
  const out = _dk2_applyRaceResult.apply(this, arguments);
  try {
    const s = G0.results[G0.results.length - 1];
    if (s && wk) {
      if (!s.leaders) s.leaders = dkCalcLeaders(race);
      if (wk.sprintLeaders) s.sprintLeaders = wk.sprintLeaders;
      s.arch = { fp: (wk.fp || []).map(ss => ss.map(r => [r.e.d.id, r.e.t.id, +r.t.toFixed(3), r.laps, r.tyre || 'S'].concat(r.sub ? [r.e.d.name, r.e.d.nat] : []))), // a stand-in's name too: juniors are not in G.drivers
        q: dkQArch(wk, 'Q'), sq: wk.sprint ? dkQArch(wk, 'SQ') : null,
        qtyre: wk.weather.quali > 0.65 ? 'W' : wk.weather.quali > 0.25 ? 'I' : 'S', sprintFp: !!wk.sprint };
    }
  } catch (e) { }
  return out;
};
Object.assign(A, {
  dkarchtab(el) { DK2.arch.tab = el.dataset.v; render(); },
});

// ---------- lap leaders ----------
function dkLapLeaders(sprint) {
  const store = sprint ? WK : WK.applied && WK.applied.summary; const key = sprint ? 'sprintLeaders' : 'leaders';
  if (store && store[key]) return store[key];
  if (!RACE || !RACE.cars || !!RACE.sprint !== !!sprint) return null;
  const segs = dkCalcLeaders(RACE);
  if (store) store[key] = segs;
  return segs;
}

// ---------- routing ----------
const _dk2_render = render;
render = function () {
  if (VIEW !== 'hq' || TAB !== 'calendar') DK2.arch = null;
  _dk2_render();
  document.body.classList.add('dt');
  document.body.classList.toggle('dk-on', !!document.getElementById('dk'));
};
document.addEventListener('keydown', e => {
  const dk = document.getElementById('dk'); if (!dk || document.getElementById('modal') || (e.target.closest && e.target.closest('input,textarea,select'))) return;
  if ((e.key === 'Enter' || e.key === ' ') && (!dkStage() || document.getElementById('lmside') || document.getElementById('bgside'))) { const b = dk.querySelector('[data-enter]'); if (b) { e.preventDefault(); if (!lmHold(e, b)) b.click(); } }
});
Object.assign(A, {
  dkst(el) { DK2.st = el.dataset.v; DK2.panel = 'grid'; render(); },
  dkst2(el) { const v = el.dataset.v;
    if (v === 'legend') DK2.legend = !DK2.legend; else if (v === 'color') DK2.modern = !DK2.modern; else if (v === 'markers') DK2.markers = (DK2.markers + 1) % DK_MARKERS.length;
    else DK2.panel = DK2.panel === v ? 'grid' : v; render(); },
  dkarchexport(el) { // a past season's calendar swaps in that season's data first
    const P = dkCurPast();
    return P ? dkWith(P, () => dkArchExport(+el.dataset.v)) : dkArchExport(+el.dataset.v);
  },
  dkqexport() {
    const QS = curQS(), out = [['Session', 'Pos', 'Driver', 'Team', 'Engine', 'Lap', 'Gap']];
    QS.rounds.forEach(r => { const l = r.res.find(x => x.t != null); r.res.forEach((x, i) => out.push([(WK.stage === 'squali' ? 'SQ' : 'Q') + r.stage, i + 1, x.e.d.name, x.e.t.name, dkEngine(x.e.t), x.t != null ? fmtTime(x.t) : 'NO TIME', x.t != null && l && i ? (x.t - l.t).toFixed(3) : ''])); });
    dkCsv(`qualifying-${WK.track.id}-${G.year}.csv`, out);
  },
  dkrexport(el) {
    const rows = el.dataset.v === 's' ? WK.sprintRows : WK.applied.summary.rows;
    dkCsv(`${el.dataset.v === 's' ? 'sprint' : 'race'}-${WK.track.id}-${G.year}.csv`, [['Pos', 'Grid', 'Driver', 'Team', 'Engine', 'Stops', 'Laps', 'Time', 'Status', 'Points']].concat(rows.map(r => [r.out ? 'DNF' : r.pos, r.grid, r.name, G.teams[r.team] ? G.teams[r.team].name : '', G.teams[r.team] ? dkEngine(G.teams[r.team]) : '', r.stops, r.laps, r.time ? fmtTime(r.time) : '', r.out || 'Finished', r.pts || 0])));
  },
});
// (the Layout switch was removed when the classic layout was retired)
