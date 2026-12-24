// ===================== Results of formats that are no longer in the game =====================
// The race formats of the first regulations panel (endurance, elimination, three-part, group, prize pot, gamble grid,
// fork, yield) were switched off and now live in parked/. Seasons that were raced with them can still be in a save,
// so their results pages keep working here. Nothing in this file runs for a season without such a race.
function enduTimeTxt(r, lead) {
  const km = x => (x.edist / 1000).toFixed(3) + ' km';
  if (r.out) return `DNF · ${km(r)}`;
  const why = r.why ? ` · ${r.why.length > 14 ? r.why.split(/[ (]/)[0] : r.why}` : '';
  return (r === lead || !lead || lead.edist == null ? km(r) : `${km(r)} (-${((lead.edist - r.edist) / 1000).toFixed(3)})`) + why;
}
function elimTimeTxt(r) {
  const at = r.heatOut ? `Race ${r.heatOut}` : `lap ${r.elimLap}`;
  return `${r.out ? 'DNF' : 'Eliminated'} · ${at}${r.fg ? ` · Grp ${r.fg}` : ''}`;
}
function enduClockChart(rows) {
  const top = rows.filter(r => r.clkHist && r.clkHist.length > 1).slice(0, 6); if (!top.length) return '';
  const W = 520, H = 170, maxL = Math.max(...top.map(r => r.clkHist.length - 1)), X = l => 30 + l / Math.max(1, maxL) * (W - 40), Y = v => 10 + (1 - v / 90) * (H - 30);
  const grid = [0, 30, 60, 90].map(v => `<line x1="30" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="#28303D"/><text x="4" y="${Y(v) + 4}" fill="#8B949E" font-size="10">${v}s</text>`).join('');
  const lines = top.map(r => { const tm = G.teams[r.team] || { color: '#8B949E' }; return `<polyline fill="none" stroke="${tm.color}" stroke-width="2" points="${r.clkHist.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`; }).join('');
  const legend = top.map(r => `<span style="color:${(G.teams[r.team] || {}).color || '#8B949E'}">■ ${esc(r.code)}</span>`).join(' ');
  return `<section><div class="dk-h"><b>CLOCK BY LAP</b></div><div class="dkg-body"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${grid}<text x="${W - 60}" y="${H - 4}" fill="#8B949E" font-size="10">laps →</text>${lines}</svg><div class="endu-lg">${legend}</div></div></section>`;
}
function enduEarned(rows) {
  const L = rows.filter(r => r.eLap != null).slice(0, 10); if (!L.length) return '';
  return `<section><div class="dk-h"><b>TIME EARNED</b></div><table class="endu-earn"><thead><tr><th class="l">Driver</th><th>Laps</th><th>Overtakes</th><th>Passes</th></tr></thead><tbody>${L.map(r => `<tr><td class="l">${esc(r.code)}</td><td>+${r.eLap}s</td><td>+${r.ePass}s</td><td>${r.passes || 0}</td></tr>`).join('')}</tbody></table></section>`;
}

const _old_dkRaceView = dkRaceView;
dkRaceView = function (o) {
  let html = _old_dkRaceView.apply(this, arguments);
  const s = G.results[o.k]; if (!s || o.sprint) return html;
  const title = t => { html = html.replace(/(<div class="dk-reshead">[\s\S]*?<h1>)Race Results/, `$1${t} Results`); };
  const strip = h => { html = html.replace('<table class="dkfp dkrr">', h + '<table class="dkfp dkrr">'); };
  const nm = id => G.drivers[id] ? G.drivers[id].code || G.drivers[id].name : id;
  if (s.endu) { title('Endurance'); html = html.replace('<div class="dk-resside">', '<div class="dk-resside">' + enduClockChart(s.rows) + enduEarned(s.rows)); }
  if (s.fork) title('Fork in the Road'); else if (s.elimR) title('Elimination');
  if (s.heats || s.groups) title('Grand Prix');
  if (s.heats && s.heatInfo) {
    const tabs = s.heatTables ? `<span><b>Points</b> · Race 1 ${s.heatTables[0].join('-')} · Race 2 ${s.heatTables[1].join('-')} · Race 3 ${s.heatTables[2].join('-')} · totals add up all three</span>` : '';
    strip(`<div class="heat-strip">${tabs}${s.heatInfo.map(h => `<span><b>Race ${h.k}</b> · ${h.laps} laps · won by ${esc(nm(h.win))}${h.out.length ? ` · out: ${h.out.map(x => esc(nm(x))).join(', ')}` : ''}</span>`).join('')}</div>`);
  }
  if (s.groups && s.grpInfo) strip(`<div class="heat-strip"><span><b>Group Grand Prix</b> · classified by total time</span>${s.grpInfo.map(h => `<span><b>Group ${h.g}</b> · ${h.laps} laps · fastest ${esc(nm(h.win))}${h.t ? ' ' + fmtTime(h.t) : ''}</span>`).join('')}</div>`);
  if (s.pot) strip(`<div class="heat-strip pot-strip"><span><b>💰 Prize pot ${s.pot.total} pts</b> from ${s.pot.n} drivers</span><span>Winner +${s.pot.top}</span><span>${s.pot.fin} finishers paid · at least 1 each</span><span>Retirements: 0</span></div>`);
  if (s.gamble) {
    const b = s.gamble.best;
    strip(`<div class="heat-strip"><span><b>🎲 Gamble grid</b> · points set by each driver's chosen slot</span>${b ? `<span>Biggest haul: ${esc(b.code)} +${b.pts} (P${b.slot} → P${b.pos})</span>` : ''}</div>`);
  }
  if (s.yieldR != null) {
    const pens = s.rows.filter(r => r.extra);
    strip(`<div class="heat-strip"><span><b>🐢 Yield</b> · ${s.yieldR} penalty laps handed out</span>${pens.length ? `<span>${pens.sort((a, b) => b.extra - a.extra).slice(0, 6).map(r => `${esc(r.code)} +${r.extra}`).join(' · ')}</span>` : ''}</div>`);
  }
  return html;
};
