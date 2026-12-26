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
  return pgBox('Clock by lap', `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${grid}<text x="${W - 60}" y="${H - 4}" fill="#8B949E" font-size="10">laps →</text>${lines}</svg><p>${legend}</p>`);
}
function enduEarned(rows) {
  const L = rows.filter(r => r.eLap != null).slice(0, 10); if (!L.length) return '';
  return pgBox('Time earned', pgTable([['Driver', 40], ['Laps', 20, 'ra'], ['Overtakes', 22, 'ra'], ['Passes', 18, 'ra']], L.map(r => ({ col: teamCol(r.team), prof: r.id, c: [esc(r.code), `+${r.eLap}s`, `+${r.ePass}s`, r.passes || 0] }))));
}

// what such a round shows above its result, and beside the lap chart
function oldNote(s) {
  const nm = id => esc(G.drivers[id] ? G.drivers[id].code || G.drivers[id].name : id), L = [];
  if (s.endu) L.push('An endurance race'); if (s.fork) L.push('A Fork in the Road race'); else if (s.elimR) L.push('An elimination race');
  if (s.heats && s.heatInfo) L.push(...s.heatInfo.map(h => `Race ${h.k}: ${h.laps} laps, won by ${nm(h.win)}${h.out.length ? `, out: ${h.out.map(nm).join(', ')}` : ''}`), ...(s.heatTables ? ['The points of all three races add up'] : []));
  if (s.groups && s.grpInfo) L.push('Classified by total time', ...s.grpInfo.map(h => `Group ${h.g}: ${h.laps} laps, fastest ${nm(h.win)}${h.t ? ' ' + fmtTime(h.t) : ''}`));
  if (s.pot) L.push(`A prize pot of ${s.pot.total} points from ${s.pot.n} drivers: ${s.pot.top} for the winner, at least 1 for all ${s.pot.fin} at the finish`);
  if (s.gamble) L.push(`Points set by the slot each driver chose${s.gamble.best ? `. Biggest haul: ${esc(s.gamble.best.code)}, +${s.gamble.best.pts}` : ''}`);
  if (s.yieldR != null) { const p = s.rows.filter(r => r.extra).sort((a, b) => b.extra - a.extra).slice(0, 6); L.push(`${s.yieldR} penalty laps${p.length ? `: ${p.map(r => `${esc(r.code)} +${r.extra}`).join(', ')}` : ''}`); }
  return L.length ? `<p class="wp-note">${L.join('. ')}.</p>` : '';
}
const oldPanels = s => s.endu ? enduClockChart(s.rows) + enduEarned(s.rows) : '';
