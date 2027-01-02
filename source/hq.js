// ===================== THE HEADQUARTERS =====================
// Home shows a tile for every page; the other pages have a back arrow. (Calendar, Standings and past results: result.js.)
Object.assign(S5_ICO, {
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', car: '<path d="M3 15h18M5 15v-3l4-1 2-3h4l1 3 4 1v3"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.500 6 6M16 5.200a3.5 3.5 0 0 1 0 5.600M17.5 14.5c2.200.8 3.5 2.900 3.500 5.500"/>', helm: '<path d="M4 14a8 8 0 0 1 16 0v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM11 12h9M11 12v3h9"/>',
  bank: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M15 15h3"/>', stat: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>', news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/>',
  menu: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".9"/><circle cx="15" cy="15" r=".9"/><circle cx="15" cy="9" r=".9"/><circle cx="9" cy="15" r=".9"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2.500H4zM10 21.500h4M12 5V2.500"/>', spoon: '<ellipse cx="8" cy="8" rx="4.5" ry="5.5" transform="rotate(-45 8 8)"/><path d="M11.500 11.500L20 20"/>', route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500"/>', duel: '<path d="M4 4l13 13M20 4L7 17M14.5 19.5l5-5M9.5 19.5l-5-5M17 17l3 3M7 17l-3 3"/>', ladder: '<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>', tier: '<path d="M10 4h4M8 9h8M6 14h12M3 19h18"/>', board: '<path d="M4 4h5v5H4zM9 4h6v5H9zM15 4h5v5h-5zM15 9h5v6h-5zM15 15h5v5h-5zM9 15h6v5H9zM4 15h5v5H4z"/>', map: '<path d="M12 3l7 4v8l-7 4-7-4V7zM12 11l7-4M12 11L5 7M12 11v8"/>', play: '<path d="M7 5l12 7-12 7z"/>'
});
const PG_TILE = { calendar: 'cal', standings: 'cup', car: 'car', team: 'team', drivers: 'helm', finance: 'bank', stats: 'stat', story: 'news', menu: 'menu', ladder: 'ladder', board: 'board', tier: 'tier', land: 'map', cup: 'cup', duels: 'duel', amazing: 'route', class: 'spoon', golden: 'bell', dice: 'dice' };
const pgStar = n => '★'.repeat(Math.max(1, Math.min(5, n || 1)));
const pgFmtOn = () => ldOn() || bgOn() || tbOn() || lmOn() || !!sfOf();
// the days of a race weekend: "5 to 7 April" (three days, as the calendar counts them)
function pgDates(i, short) {
  const c = (G.calInfo && G.calInfo[i]) || {}, d = c.date ? new Date(c.date + 'T12:00:00Z') : null; if (!d) return '';
  const a = new Date(d - 2 * 864e5), m = x => x.toLocaleDateString('en-GB', { month: short ? 'short' : 'long', timeZone: 'UTC' }); return `${a.getUTCDate()}${m(a) === m(d) ? '' : ' ' + m(a)} to ${d.getUTCDate()} ${m(d)}`;
}
const pgPlace = t => esc(t.name);
function viewHQ() {
  ensureXP(G);
  const P = { home: hqHome, calendar: hqCalendar, standings: hqStandings, car: hqCar, drivers: hqDrivers, finance: hqFinance, menu: hqMenu, team: hqTeam, stats: hqStats, story: hqStory };
  if (P[TAB]) return P[TAB](); const f = hqTabs().includes(TAB) && HQ_FMT[TAB]; if (f) return pgHq(TAB_NAMES[TAB].toUpperCase(), `<div class="wp-fmt dk">${f()}</div>`); return hqHome();
}

// ---------- Home ----------
function pgTiles() {
  const n = G.cal.length, over = G.round >= n, t = over ? null : roundTrack(G, G.round), me = G.player ? G.teams[G.player] : null, ds = me ? myDriversOf(G) : [], SD = standingsDrivers(G), pos = d => 'P' + (SD.indexOf(d) + 1), F = pgFmtOn(), fav = G.follow && G.drivers[G.follow], started = G.results.length > 0;
  const T = {
    calendar: () => { const a = G.calInfo && G.calInfo[G.round - 1], b = G.calInfo && G.calInfo[G.round], d = a && b && a.date && b.date ? Math.round((new Date(b.date) - new Date(a.date)) / 864e5) : 0; return over ? ['The season is over', 'Results of every round'] : [G.round && d > 0 ? `${esc(t.short)} in ${d} days` : `${esc(t.short)} is next`, G.round ? `${pgN(n - G.round, 'round')} left` : `${n} rounds`]; },
    standings: () => { if (!started) return ['Nobody has scored yet', `${standingsTeams(G).length} teams, ${SD.filter(d => d.team).length} drivers`]; const ts = standingsTeams(G), top = SD[0];
      if (me) { const r = teamRank(G, G.player), gap = (ts[0] ? ts[0].pts : 0) - me.pts; return [ds.map(d => `${pgSur(d.name)} ${pos(d)}`).join(', ') || 'No race drivers', F ? `Leader: ${esc(top.name)}` : `${esc(me.name)} P${r}${r > 1 ? `, ${Math.round(gap * 10) / 10} points off P1` : ''}`]; }
      return [F ? `${esc(top.name)} leads` : `${esc(top.name)} leads with ${top.pts}`, fav ? `${esc(fav.name)} ${pos(fav)}` : ts[0] ? `${esc(ts[0].name)} lead the teams` : '']; },
    car: () => { const S = Object.values(G.teams).map(x => ({ x, s: (x.aero + x.chassis + G.engines[x.engine].power) / 3 })).sort((a, b) => b.s - a.s), i = S.findIndex(q => q.x === me); return [`${i === 0 ? 'Best car' : `P${i + 1}`} on the grid, ${S[i].s.toFixed(1)}`, `${G.projects.length} of 3 projects running`]; },
    team: () => { const L = e52on('e52Staff') ? e52StaffList(G).filter(s => s.o.yrs <= 1).length : 0; return [L ? `${pgN(L, 'contract')} end${L === 1 ? 's' : ''} this season` : 'Staff and staff market', L ? 'Staff, facilities, pit crew' : 'Facilities, pit crew, academy', L > 0]; },
    drivers: () => { if (!me) return [fav ? `${esc(fav.name)}, your favourite` : 'Pick a favourite driver', `${SD.filter(d => d.team).length} drivers on the grid`]; const end = G.timeline ? 0 : ds.filter(d => d.until <= G.year).length; return seatsOK() ? [ds.map(d => `${pgSur(d.name)} ${overall(d).toFixed(1)}`).join(', '), end ? `${pgN(end, 'contract')} end${end === 1 ? 's' : ''} this season` : 'Contracts and driver market'] : ['A race seat is empty', 'Sign a driver before the next race', 1]; },
    finance: () => { const X = G.xp.sponsors, a = X.active.length, o = X.offers.length; return a ? [X.active.map(s => esc(s.name)).join(', '), a < 2 && o ? `${pgN(o, 'more offer')}` : 'Sponsors, wages, legal team'] : o ? ['No sponsors signed yet', `Offers from ${pgN(o, 'company').replace('companys', 'companies')}`, 1] : ['Bank and running costs', 'Sponsors, wages, legal team']; },
    stats: () => [started ? 'Last race and title fight' : 'Charts after the first race', G.player ? 'Records and trophy cabinet' : 'Records and team-mates'],
    story: () => { const h = stHeadlines()[0], r = G.results[G.results.length - 1]; return [h ? esc(h.title.replace(/^Neck and neck: /, '')) : 'Headlines and rivalries', r ? `Quotes from ${esc(roundTrack(G, G.results.length - 1).short)}` : 'Press room and driver market']; },
    menu: () => ['Save, settings, regulations', 'Track Studio']
  };
  const f = { ladder: ['Stages and eliminations', 'The Ladder’s own points'], tier: ['The four tiers', 'Squads, ghosts and the Hall'], land: ['The map and its owners', 'Land register'], cup: ['Groups, ties and the Plate', 'The whole World Cup'], duels: ['The League and its duels', 'Then the playoffs'], amazing: ['Who is still in the race', 'The route and its legs'], class: ['White and Black Spoons', 'Duels, squads and waves'], golden: ['Passes, pods and duels', 'Envelopes and Data Kings'], dice: ['The totals of every stat', 'Rolled before each round'] };
  return `<div class="pg-tiles">${hqTabs().filter(k => k !== 'home').map(k => { let x; try { x = T[k] ? T[k]() : f[k]; } catch (e) { console.warn(e); } x = x || ['', '']; return `<button class="pg-tile" data-a="tab" data-v="${k}">${s5Ico(PG_TILE[k] || 'info')}<b>${TAB_NAMES[k]}</b><span class="${x[2] ? 'wn' : ''}">${x[0]}</span><small>${x[1]}</small></button>`; }).join('')}</div>`;
}
// how far along its scale a rating is: from 60 to 100, or up to the season's highest total in a Stat Dice Roll season
const pgStat = v => diceOn() && G.dice && !G.dice.restored ? v / (7 * Math.max(1, G.cal.length)) * 100 : (v - 60) / 40 * 100;
function pgNext() {
  const n = G.cal.length, left = n - G.round; if (left <= 0) return `<section class="wp-pn pg-next"><div class="wp-hero"><span class="tag">Season complete</span>${wpLine('ol', 7, null, pgTrack())}<div class="tx"><h2>${G.year} IS OVER</h2><p>${esc((standingsDrivers(G)[0] || {}).name || '')} is the champion.</p></div></div></section>`;
  const test = xrTestNeeded(G), t = test ? TRACK_BY_ID[xrTestTrack(G)] || roundTrack(G, 0) : roundTrack(G, G.round), T = G.testing && G.testing.y === G.year ? G.testing.days.length : 0, F = rdFmt(G.round), wet = Math.round((t.rain || 0) * 100);
  const facts = test ? [['Days', `${T} of 3 done`], ['Length', t.km.toFixed(3) + ' km'], ['Round 1', esc(roundTrack(G, 0).short)]] : [['Laps', t.laps], ['Length', t.km.toFixed(3) + ' km'], ['Rain', wet + '%'], ['Overtaking', wpLvl(t.ot || 0.3, 'Easy', 'Possible', 'Hard')], ['Tyre wear', wpLvl(t.wear || 0.5, 'High', 'Medium', 'Low')], ['Downforce', wpLvl(t.df || 0.5, 'High', 'Medium', 'Low')]];
  const sim = !E14_BG && e13on('e13Season') && typeof Worker === 'function' && !test, B = [];
  if (sim) { if (left > 1) B.push(pgBt('Next round', 'e13season', { v: 1 })); if (left > 3) B.push(pgBt('Next 3 rounds', 'e13season', { v: 3 })); B.push(pgBt('Rest of the season', 'e13season', { v: 'all' }, { title: `${pgN(left, 'round')}, run in the background` })); }
  const row = test ? `<div class="pg-sim"><b>Testing</b>${pgBt(`Run ${T ? 'the other days' : 'all 3 days'}`, 'xrtestall')}</div>` : `${G.spectator ? `<div class="pg-sim"><b>Skip practice and qualifying</b>${pgBt(`Straight to the ${isSprintRound(G, G.round) ? 'sprint' : 'race'}`, 'gowkrace')}</div>` : ''}${B.length ? `<div class="pg-sim"><b>Simulate ahead</b>${B.join('')}</div>` : ''}`;
  return `<section class="wp-pn pg-next"><div class="wp-hero"><span class="tag">${test ? 'Before round 1' : `Next race${F ? ', ' + F.l.split(' · ')[0] : ''}`}</span>${wpLine('ol', 7, null, t)}<div class="tx"><h2>${dkFlag(t.cc)}${test ? 'PRE-SEASON TESTING' : esc(dkGpName(G, G.round, t).toUpperCase())}</h2><p>${pgPlace(t)}${!test && pgDates(G.round) ? `, ${pgDates(G.round)}` : ''}</p></div></div><div class="pg-facts">${facts.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>${row}</section>`;
}
// the top of the two championships (a season format has standings of its own)
function pgChamps(n) {
  const f = hqFmtCard(n); if (f) return f; const D = standingsDrivers(G).slice(0, n), T = standingsTeams(G).slice(0, n), H = [['', 12, 'n'], ['', 66], ['', 22, 'ra']];
  return `<div class="pg-two">${pgBox('Drivers’ championship', pgTable(H, D.map((d, i) => ({ col: teamCol(d.team), prof: d.id, me: pgMe(d), c: [i + 1, pgNm(d.name), d.pts] }))), '', 'nh')}${pgBox('Constructors’ championship', pgTable(H, T.map((t, i) => ({ col: t.color, tprof: t.id, me: t.id === G.player, c: [i + 1, `<b>${esc(t.name)}</b>`, t.pts] }))), '', 'nh')}</div>`;
}
const pgNewsRow = n => `<div class="pg-news"><small>Round ${n.r}</small><span>${esc(n.s)}</span></div>`;
function hqHome() {
  if (G.needTeam) return pgFrame({ cls: 'hq', title: `${G.year} SEASON`, code: 'NEW TEAM', sub: `${fmtM(G.bank || 0)} in the bank`, body: `<p class="pg-lead">Your team did not enter the ${G.year} championship. Pick a new one. Your bank balance comes with you.</p>${pgTeams(Object.values(G.teams).sort((a, b) => b.aero - a.aero).map(t => ({ id: t.id, name: t.name, col: t.color, who: teamDrivers(G, t.id), car: (t.aero + t.chassis + G.engines[t.engine].power) / 3, eng: G.engines[t.engine].name, rel: teamRel(G, t) })), 'pickhistteam')}` });
  if (G.xp.sacked && G.player) return pgSacked();
  const me = G.player ? G.teams[G.player] : null, over = G.round >= G.cal.length, T = G.testing && G.testing.y === G.year ? G.testing.days.length : 0;
  const go = over ? ['endseason', 'Season review'] : xrTestNeeded(G) ? ['xrtestgo', T ? 'Continue testing' : 'Testing'] : me && !seatsOK() ? ['tab', 'Sign a driver', 'drivers'] : ['gowk', 'Race weekend'];
  const card = f => { try { return f() || ''; } catch (e) { console.warn(e); return ''; } };
  const rank = me && G.results.length ? `P${teamRank(G, G.player)}, ${me.pts} ${lmOn() ? 'spaces' : pgPts(me.pts)}` : 'Not started', fav = !me && G.follow && G.drivers[G.follow];
  const stat = me ? [...pgMoney(), ['Constructors', rank]] : [['Watching', 'Spectator'], fav ? ['Favourite', esc(fav.name)] : ['Favourite', 'None yet']];
  const body = `${card(pgBgRun)}${card(pgLottery)}<div class="pg-top">${pgNext()}${pgTiles()}</div>
  <div class="pg-side"><div>${card(() => pgChamps(me ? 5 : 10))}${pgBox('Paddock news', G.news.slice(0, 10).map(pgNewsRow).join('') || pgTx('Nothing yet.'))}${card(pgPenGuide)}</div>
  <div>${card(me ? pgBoard : pgTitleFight)}${card(pgPress)}${card(pgWhatIf)}</div></div>${pgCols([card(pgPoll), card(pgMedia), card(pgHighlights), card(pgSaveFile)])}${me ? '' : card(() => pcRivals('The strategists'))}`;
  return pgFrame({ cls: 'hq home', chip: me ? me.color : '#FF2A4B', title: `${esc((me ? me.name : 'Season').toUpperCase())} ${G.year}`, short: `${esc((me ? me.name : 'Season').toUpperCase())} ${G.year}`, code: 'HOME', sub: over ? `${G.cal.length} rounds done` : `Round ${G.round + 1} of ${G.cal.length}`, go, stat, body });
}
// a season is being simulated in the background: how far it is (it replaces itself while it runs)
function pgBgRun() { if (!E14_BG) return ''; const p = Math.round(E14_BG.k / E14_BG.n * 100); return `<section class="wp-pn pg-band" id="e14bg">${s5Ico('skip')}<span><b>Simulating ${pgN(E14_BG.n, 'round')} in the background</b><small>${E14_BG.k} of ${E14_BG.n} done. You can look around. Changes wait until it ends.</small></span><i class="br"><i style="width:${Math.max(4, p)}%"></i></i>${pgBt('Cancel', 'e14cancel')}</section>`; }
function pgLottery() {
  if (!lotOn() || G.round >= G.cal.length) return ''; const P = G.lot.last, done = G.lot.applied === lotKey() && P, set = pgBt('Season', 'lotview') + pgBt('Settings', 'lotset');
  if (!done) return `<section class="wp-pn pg-band">${s5Ico('dice')}<span><b>The Lottery Draw is waiting</b><small>One die for every driver and every constructor before round ${G.round + 1}${G.lot.opt.auto ? '. It rolls by itself when the weekend starts' : ''}.</small></span>${pgBt('Roll the dice', 'lotopen', {}, { cls: 'red' })}${set}</section>`;
  const db = Object.entries(P.eff.d).filter(([, e]) => e.dbl).map(([id]) => esc(lotCode(id, { c: P.cd }))), c = v => Object.values(P.d).filter(r => r === v).length;
  return `<section class="wp-pn pg-band">${s5Ico('dice')}<span><b>The roll for round ${G.round + 1} is applied</b><small>${db.length ? `Double 6: ${db.join(', ')}. ` : ''}${c(6)} in Unstoppable Flow, ${c(1)} with the Yips.</small></span>${pgBt('View', 'lotopen')}${set}</section>`;
}
function pgBoard() {
  const B = G.xp.board, me = G.teams[G.player]; if (!B) return ''; const ds = teamDrivers(G, G.player), r = teamRank(G, G.player);
  return pgBox('The board and your drivers', pgKv('Target this season', `P${B.target}${G.results.length ? `, now P${r || '--'}` : ''}`) + pgBar('Board confidence', B.conf, Math.round(B.conf), B.conf < 30 ? '#EF4444' : B.conf < 55 ? '#EAB308' : '#FF2A4B') + ds.map(d => pgBar(`${pgSur(d.name)}, mood${d.no1 ? ', No. 1' : ''}`, d.morale, Math.round(d.morale), me.color)).join('') + (ds.length === 2 ? pgBar('Rivalry', G.xp.rivalry, Math.round(G.xp.rivalry), '#EAB308') : '')
    + (B.conf < 30 ? pgTx('The board is losing patience. Finish below the target and you could be sacked.') : ''));
}
function pgTitleFight() {
  if (hqFmtCard(1)) return ''; const D = standingsDrivers(G), fav = G.follow && G.drivers[G.follow], [a, b] = D; let h;
  if (!G.results.length || !a) h = pgTx('The season has not started yet.');
  else { const gap = b ? a.pts - b.pts : a.pts, P1 = ((G.rules && G.rules.points) || POINTS)[0]; let left = (G.cal.length - G.round) * P1; for (let i = G.round; i < G.cal.length; i++) if (isSprintRound(G, i)) left += 8;
    h = pgKv('Leader', esc(a.name)) + pgKv('Lead', pgN(gap, 'point')) + pgKv('Still to win', pgN(left, 'point')) + (gap > left ? pgKv('Title', 'Decided', 'g') : ''); }
  return pgBox('Title fight', h + (fav ? pgKv(esc(fav.name), fav.team ? `P${D.indexOf(fav) + 1}, ${pgN(fav.pts, 'point')}, ${pgN(fav.wins, 'win')}` : 'Not racing') : pgTx('Pick a favourite driver on the Drivers page.')));
}
function pgPress() {
  if (!e52on('e52Press') || !G.e52press || G.e52press.y !== G.year) return ''; const P = G.e52press;
  return pgBox('Press conference', `<p class="q">“${esc(P.q)}”</p>${pgBts(Object.entries(E52_ANS).map(([k, a]) => pgBt(a.n.replace(' / ', ' or '), 'e52press', { v: k })), 'col')}${pgTx('Answers move fan support and team morale. Bold words without results backfire.')}`);
}
// where the stewards start for each offence, to edit
function pgPenGuide() {
  if (!e51on('e51Guide')) return ''; const i = e51Era(G.year), ed = e52on('e52Pen'), O = ed ? e52PenOv(G) : {}, s = v => v ? v + ' s' : 'none';
  return pgBox(`Penalty guidelines for ${G.year}`, pgTx('Where the stewards start. Earlier decisions this season can move them.') + `<div class="pg-pen">${E51_GUIDE.map((g, k) => { const v = O[g[1]] != null ? O[g[1]] : g[2][i], n = g[1].replace('Leaving the track and gaining an advantage', 'Leaving the track for an advantage'); return ed ? `<div class="wp-kv"><span>${n}${O[g[1]] != null ? ' <small>yours</small>' : ''}</span>${pgBt('−', 'e52pen', { i: k, v: -1 }, { title: 'Less' })}<b>${s(v)}</b>${pgBt('+', 'e52pen', { i: k, v: 1 }, { title: 'More' })}</div>` : pgKv(n, s(v)); }).join('')}</div>${Object.keys(O).length ? pgBts([pgBt('Back to the real guidelines', 'e52penreset')]) : ''}`);
}
function e15Card() {
  if (!e15on('e15What') || !G || G.needTeam || G.round >= G.cal.length && !E15_W) return '';
  if (E15_W) return `<section class="wp-pn wp-pad pg-box" id="e15bg"><h3><span>Championship what-ifs</span></h3><p>${E15_W.done} of ${E15_W.n} runs done.</p><i class="br"><i style="width:${Math.max(4, Math.round(E15_W.done / E15_W.n * 100))}%"></i></i>${pgBts([pgBt('Stop', 'e15stop')])}</section>`;
  const O = G.e15odds && G.e15odds.y === G.year ? G.e15odds : null, nm = id => esc((G.drivers[id] && G.drivers[id].name) || (G.teams[id] && G.teams[id].name) || id), S = e18on('e18Snap') && G.e18snap && G.e18snap.y === G.year ? G.e18snap.r : {}, any = e17on('e17Any') && G.round > 0;
  let ap = 0; const opt = any ? `<select id="e17r" aria-label="Where to start from">${Array.from({ length: G.round + 1 }, (_, i) => i).reverse().map(i => { const ex = i === G.round || E17_SNAP[G.year + ':' + i] || S[i]; if (!ex) ap = 1; return `<option value="${i}" ${i === G.round ? 'selected' : ''}>${i === G.round ? 'Start from now' : `Start from round ${i + 1}${ex ? '' : ' (about)'}`}</option>`; }).join('')}</select>` : '';
  const act = any ? 'e17what' : 'e15what';
  return pgBox('Championship what-ifs', (O ? pgTx(`${O.from != null ? `From round ${O.from + 1}, played again` : `After round ${O.r}`}, ${O.n} runs${O.from == null && O.r !== G.round ? ', before the latest result' : ''}.`) + O.dr.slice(0, 5).map(([id, p, avg]) => pgBar(nm(id), p, p + '%', (G.drivers[id] && teamCol(G.drivers[id].team)), `<small>${avg} pts</small>`)).join('') + pgKv('Constructors', O.tm.slice(0, 3).map(([id, p]) => `${nm(id)} ${p}%`).join('<br>')) : pgTx('How likely is each title? This runs the rest of the season many times, with different luck each time.'))
    + opt + pgBts([pgBt('8 runs', act, { v: 8 }), pgBt('20 runs', act, { v: 20 })]) + (ap ? pgTx('“About” means the points are exact, but the cars are as they are now.') : ''));
}
const pgWhatIf = () => E14_BG ? '' : e15Card();
function pgMedia() {
  const M = G.e18media; if (!e18on('e18Media') || !G.player || !M || !M.list.length) return ''; const v = (M.fans - 50) * 0.004;
  return pgBox('Media and fans', pgBar('Fan support', M.fans, `${Math.round(M.fans)} of 100`) + pgKv('Extra from sponsors', `${v < 0 ? '−' : ''}${e55K(Math.abs(v))} a race`) + M.list.slice(0, 5).map(x => pgKv(esc(x.s), x.f > 0 ? '+' + x.f : x.f < 0 ? '−' + -x.f : '0', x.f > 0 ? 'g' : x.f < 0 ? 'r' : '')).join(''));
}
function pgPoll() {
  if (!e55on('e55Poll')) return ''; const P = (G.e55polls || [])[0]; if (!P) return ''; const last = (G.results || []).filter(r => r.fan).slice(-3).reverse(), m = P.top[0] ? P.top[0][1] : 1;
  return pgBox(esc(P.m), pgTx(`${esc(P.q)} ${P.v.toLocaleString('en-GB')} ${esc(P.w)} after round ${P.r + 1}${P.y === G.year ? '' : ', ' + P.y}.`) + P.top.map(([n, v, t]) => pgBar(esc(n), v / m * 100, v.toFixed(0) + '%', t && G.teams[t] ? G.teams[t].color : '#FF2A4B')).join('') + last.map(r => pgKv(`${esc(r.gp || r.track)}, fan rating`, `${r.fan} of 10`)).join(''));
}
const pgSaveFile = () => e51on('e51File') ? pgBox('Save file', pgTx('The whole save in one file, with highlights and season history, for any device.') + pgBts([pgBt('Download', 'e51export'), pgBt('Load a file', 'e51import')])) : '';
// clips from simulated rounds, and the season's reel when it is over
function pgReel() { return !e14on('e14Reel') || !E14_REEL.items.length || E14_REEL.y !== G.year ? '' : pgBox('Season highlights', E14_REEL.items.slice(0, 8).map(it => { const c = it.H.clips[it.i]; return pgKv(`${esc(it.H.short)}, lap ${c.lap}`, esc(c.label)); }).join('') + pgBts([pgBt('Play them all', 'e14reel', { v: 8 }), e16on('e16Video') ? pgBt('Save as a video', 'e16vid', { v: 'reel' }) : ''])); }
function pgHighlights() {
  const L = e13on('e13HL') && E13_HL.length ? pgBox('Highlights from simulated rounds', E13_HL.slice().reverse().slice(0, 8).map(H => { const ri = E13_HL.indexOf(H); return `<h4>Round ${H.round + 1}, ${esc(H.short)}${H.win ? `, won by ${esc(H.win)}` : ''}</h4>${H.clips.map((c, i) => pgAct(esc(c.label), `Lap ${c.lap}`, pgBt('Watch', 'e13hl', { r: ri, v: i }))).join('') || pgTx('No clips.')}`; }).join('') + pgTx('They are kept until you close the game.')) : '';
  return (G.round >= G.cal.length ? pgReel() : '') + L;
}
function pgSacked() {
  const me = G.teams[G.player], L = rivalTeams(G).sort((a, b) => appeal(G, a.id) - appeal(G, b.id)).slice(0, 3);
  return pgFrame({ cls: 'hq', chip: me.color, title: esc(me.name.toUpperCase()), code: 'SACKED', sub: String(G.year), body: `<p class="pg-lead">The ${esc(me.name)} board has lost confidence in you and ended your contract. You leave with ${G.xp.trophies.length === 1 ? 'one trophy' : (G.xp.trophies.length || 'no') + ' trophies'}.</p>${pgH('Job offers')}${pgTeams(L.map(t => ({ id: t.id, name: t.name, col: t.color, who: teamDrivers(G, t.id), car: (t.aero + t.chassis + G.engines[t.engine].power) / 3, eng: G.engines[t.engine].name, rel: teamRel(G, t) })), 'xpjob')}${pgH('Or stop here')}${pgBts([pgBt('Retire and enter the Hall of Fame', 'xpretire')])}` });
}
// teams to choose from: the head in the team's colour, its drivers, car and engine
const pgTeams = (L, a, cur) => `<div class="pg-teams">${L.map(t => `<button class="pg-team ${cur === t.id ? 'on' : ''}" data-a="${a}" data-v="${t.id}" style="--tc:${t.col};--ti:${dkInk(t.col)}"><b>${esc(t.name)}${cur === t.id ? s5Ico('tick') : ''}</b><span>${pgSurs(t.who) || 'No drivers yet'}</span><span class="c"><small>Car</small><i><i style="width:${clamp((t.car - 70) / 30 * 100, 3, 100)}%"></i></i><em>${t.car.toFixed(1)}</em></span><small>${esc(t.eng)}${t.rel != null ? `, reliability ${Math.round(t.rel)}` : ''}${t.x ? `, ${t.x}` : ''}</small></button>`).join('')}</div>`;

// ---------- Car ----------
const pgRun = (p, n) => pgKv(n, `${pgN(p.left, 'race')} to go`);
function hqCar() {
  const me = G.teams[G.player], capLeft = capFor(G) - me.spent, card = f => { try { return f(me, capLeft) || ''; } catch (e) { console.warn(e); return ''; } };
  const sec = (h, L, x = '', n = 3) => { const b = x + pgCols(L.map(card), n); return b ? pgH(h) + b : ''; };
  const body = sec('Your car', [pcRatings, pcOrder, pcRef]) + sec('Development', [pcFocus, pcBalance, pcAero, pcDir, pcConcept, pcRace, pcWeight, pcTests], card(pcOffice) + card(pcErs)) + sec('Engines and parts', [...myDriversOf(G).map(d => () => pcParts(d)), pcPenalty])
    + sec('People', [pcAeroMine, pcAeroHire, pcContracts, pcDrivers, pcEngineers]) + sec('Race team', [pcStrat, pcCrew, pcTargets, pcColours, pcOrders, pcTravel]) + sec('Rivals', [pcWar], card(pcRivals), 2);
  return pgHq('CAR', body, { code: me.name.toUpperCase(), stat: pgMoney() });
}
function pcRatings(me) {
  const all = Object.values(G.teams), eng = G.engines[me.engine], rk = f => all.filter(t => f(t) > f(me)).length + 1, pw = t => G.engines[t.engine].power, b = (n, v, r, c) => pgBar(n, pgStat(v), `${r ? `P${r}, ` : ''}${v.toFixed(1)}`, c || me.color); let ty = ''; try { ty = e50() ? e50Sup(G.year).n : ''; } catch (e) { }
  return pgBox('Ratings', b('Aero', me.aero, rk(t => t.aero)) + b('Chassis', me.chassis, rk(t => t.chassis)) + b('Power', eng.power, rk(pw)) + b('Reliability', teamRel(G, me), 0, '#3B82F6') + pgKv('Engine', `${esc(eng.name)}, ${me.works ? 'works team' : 'customer'}`) + (ty ? pgKv('Tyres', esc(ty)) : ''));
}
function pcOrder(me) {
  const L = Object.values(G.teams).map(t => [t, (t.aero + t.chassis + G.engines[t.engine].power) / 3]).sort((a, b) => b[1] - a[1]);
  return pgBox('Order on the grid', pgTable([['', 12, 'n'], ['', 66], ['', 22, 'ra']], L.map(([t, s], i) => ({ col: t.color, tprof: t.id, me: t === me, c: [i + 1, `<b>${esc(t.name)}</b>`, s.toFixed(1)] }))), '', 'nh low');
}
function pcRef(me) {
  if (!e50()) return ''; const car = e5CarOf(G, me), era = e5EraCar(G.year), L = [['Downforce', car.kL, era.kL, 1], ['Drag', car.kD, era.kD, -1], ['Mechanical grip', car.mu, era.mu, 1], ['Power', car.P, era.P, 1], ['Braking', car.b, era.b, 1], ['Mass', car.m, era.m, -1]].filter(r => r[2] > 0);
  return pgBox(`Against the ${G.year} reference car`, L.map(([n, a, b, s]) => { const v = Math.round((a / b - 1) * 1000) / 10; return pgKv(n, `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`, v * s > 0 ? 'g' : v * s < 0 ? 'r' : ''); }).join('') + pgTx('Upgrades move these. The lap simulation turns them into lap time at each circuit.'));
}
const pgSizes = (a, d, off, cost = s => s.cost, left = s => s.races) => Object.entries(RD_SIZES).map(([k, s]) => `<button class="pg-sz" data-a="${a}" ${Object.entries(d).map(([q, v]) => `data-${q}="${v}"`).join(' ')} data-size="${k}" ${off(s) ? 'disabled' : ''}><b>${s.name}</b><span>${fmtM(cost(s))}</span><small>${pgN(left(s), 'race')}</small></button>`).join('');
function pcOffice(me, cap) {
  const fac = facLevel(G, 'factory'), cost = s => +(s.cost * (1 - 0.04 * (fac - 1))).toFixed(1), races = s => Math.max(1, s.races - Math.floor((fac - 1) / 2)), at = atrFactor(G), sel = XP_PARTS[SUB.part] ? SUB.part : 'fw', nm = p => p.name.replace(' & ', ' and ').replace(' upgrade', ''), stop = G.projects.length >= 3 || G.round >= G.cal.length;
  const fact = [['Cost cap left', cap === Infinity ? 'none' : fmtM(cap)], ['Projects', `${G.projects.length} of 3`], at !== 1 ? ['Wind tunnel', Math.round(at * 100) + '%'] : null].filter(Boolean).map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('');
  return pgBox('Design office', pgTx('Pick a part and the size of the project. Your Technical Director, your Head of Aerodynamics and your facilities raise the gain. The factory makes builds cheaper and quicker.')
    + G.projects.map(p => pgRun(p, p.part ? `${RD_SIZES[p.size].name} ${nm(XP_PARTS[p.part]).toLowerCase()}` : p.e8b ? `${p.e8b > 0 ? 'Front' : 'Rear'} grip package` : p.e12a ? E12_AERO[p.e12a].name : p.e13 ? 'Correlation programme' : p.e13cp ? `Copy of ${esc(p.e13cp.name)}` : `${RD_SIZES[p.size].name} ${RD_AREAS[p.area].name.toLowerCase()}`)).join('')
    + `<div class="pg-pick">${Object.entries(XP_PARTS).map(([k, p]) => `<button class="${k === sel ? 'on' : ''}" data-a="sub" data-k="part" data-v="${k}" ${p.area === 'power' && !me.works ? 'disabled' : ''}>${nm(p)}</button>`).join('')}</div>`
    + `<div class="pg-parts">${Object.entries(XP_PARTS).map(([k, p]) => `<div class="${k === sel ? 'sel' : ''}"><h4>${nm(p)}<small>${RD_AREAS[p.area].name}</small></h4>${p.area === 'power' && !me.works ? pgTx(`You buy your engine. ${esc(G.engines[me.engine].name)} develops it.`) : pgSizes('xppart', { p: k }, s => stop || cap < cost(s) || me.money < cost(s), cost, races)}</div>`).join('')}</div>`, `<span class="pg-fc">${fact}</span>`, 'office');
}
function pcFocus() {
  const X = G.xp; return pgBox('This year or next year', `<label class="pg-rg"><span>This year</span><input type="range" id="xpfocus" min="0" max="100" step="5" value="${X.focus}" aria-label="Share of the design team on next year’s car"><span>Next year</span></label><p><b id="xpfocusv">${X.focus}%</b> of the design team works on next year’s car. Gains on this year’s parts are cut by up to 60%. Banked so far: <b>+${X.nextPool.toFixed(2)}</b>.</p>${pgTx(G.timeline ? 'What you bank goes into next season’s car.' : `The next rule change is in ${X.regYear}. What you bank for that year counts 1.8 times.`)}`);
}
function pcBalance(me) {
  if (!e8('e8BalUp') || !e7('e7Phys')) return ''; const b = e7Bal(G, me), v = Math.round(b * 100), off = G.projects.length >= 3 || me.money < 2 || G.round >= G.cal.length;
  return pgBox('Car balance', pgKv('Now', `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}, ${b < -0.03 ? 'understeer' : b > 0.03 ? 'oversteer' : 'neutral'}`) + myDriversOf(G).map(d => pgKv(`${pgSur(d.name)} prefers`, e8Pref(d) > 0.02 ? 'A loose rear' : e8Pref(d) < -0.02 ? 'A strong front' : 'Neutral')).join('') + pgBts([pgBt('Front grip, $2M', 'e8balup', { v: 1 }, { off }), pgBt('Rear grip, $2M', 'e8balup', { v: -1 }, { off })]) + pgTx('Minus is understeer, plus is oversteer. Each package moves the balance by 3 points, takes 2 races and uses a project slot.'));
}
function pcAero(me) {
  if (!e12on('e12Aero') || !e7('e7Phys')) return ''; const a = e12Aero(G, me), off = G.projects.length >= 3 || me.money < 3 || G.round >= G.cal.length, p = v => { const x = Math.round((v - 1) * 1000) / 10; return x ? `${x > 0 ? '+' : '−'}${Math.abs(x)}%` : 'as built'; };
  return pgBox('Aero efficiency', pgKv('Downforce', p(a.kL)) + pgKv('Drag', p(a.kD)) + pgBts([pgBt('Low drag, $3M', 'e12aero', { v: 'lowdrag' }, { off }), pgBt('High downforce, $3M', 'e12aero', { v: 'highdf' }, { off })]) + pgTx('A low-drag car is quicker on the straights, a high-downforce car in the corners. A package takes 3 races.'));
}
function pcDir() {
  if (!e15on('e15Dir')) return ''; const k = G.e15dir && G.e15dir.y === G.year ? G.e15dir.k : null;
  return pgBox(`Direction for ${G.year + 1}`, pgTx('Evolve this concept for a safe start and a lower ceiling. Or start a new one: about 1.5 aero points slower at first, a much higher ceiling, and one aero token this season.') + pgSeg([['evolve', 'Evolve'], ['new', 'New concept']], k, 'e15dir'));
}
function pcRace(me) {
  const A = e14on('e14Tok') ? e14Ar(G) : null, X = A && A.t[G.player], co = e13on('e13Corr'), R = rivalTeams(G), off = G.projects.length >= 3 || G.round >= G.cal.length; if (!X && !co) return ''; let h = '', T = '';
  if (X) { const pct = clamp((me.aero - X.base) / Math.max(0.5, X.ceil - X.base), 0, 1), L = R.slice().sort((a, b) => A.t[b.id].ceil - A.t[a.id].ceil)[0]; h += pgBar('This concept, developed', pct * 100, Math.round(pct * 100) + '%') + pgKv('Aero and its ceiling', `${me.aero.toFixed(1)} of ${X.ceil.toFixed(1)}`) + pgKv('Major upgrades', `${Math.min(X.tok, E14_TOK)} of ${E14_TOK} tokens used`); T = `Gains slow near the ceiling${X.tok >= E14_TOK ? ', and without tokens parts bring only small gains' : ''}.${L ? ` ${esc(L.name)} seem to have the strongest concept.` : ''}`; }
  if (co) { const L = R.slice().sort((a, b) => b.aero - a.aero)[0]; h += pgKv('Parts that work as promised', Math.round(e13Corr(G, G.player) * 100) + '%') + pgBts([pgBt('Correlation programme, $4M', 'e13corr', {}, { off: off || me.money < 4, title: '4 races. More of your parts will work as the wind tunnel promised' }), L && L.aero > me.aero ? pgBt(`Copy ${esc(L.name)}, $2.5M`, 'e13copy', {}, { off: off || me.money < 2.5, title: '3 races. Copies their concept and raises your ceiling' }) : '']); }
  return pgBox('Aero race and wind tunnel', h + pgTx(T));
}
function pcConcept() {
  const r = crOf(G); if (!r.era) return ''; const lk = G.round > 0, cur = crbConcept(G, G.player);
  return pgBox('Car concept', `<select data-a="crcon" ${lk ? 'disabled' : ''} aria-label="Car concept">${Object.entries(CRB_CONCEPTS).map(([k, n]) => { const v = (CRB_ERA[r.era] || {})[k] || 0; return `<option value="${k}" ${cur === k ? 'selected' : ''}>${n}${v > 0 ? ', gains' : v < 0 ? ', loses' : ''}</option>`; }).join('')}</select>${pgTx(`${lk ? 'Locked for this season. Choose again before round 1 next year.' : 'Choose before round 1. After that it is locked for the season.'}${r.era !== 'bal' ? ` Rules: ${esc(CR_DEF.find(d => d.k === 'era').opts.find(o => o[0] === r.era)[1])}.` : ''}`)}`);
}
function pcWeight(me, cap) {
  if (!crOf(G).weight) return ''; const w = crbWeight(G, me.id), min = crbWmin(G), P = G.crWtProj;
  return pgBox('Chassis weight', pgKv('Now', w.toFixed(1) + ' kg') + pgKv('Limit', min + ' kg') + (P ? pgRun(P, `${RD_SIZES[P.size].name} weight saving`) : `<div class="pg-szs">${pgSizes('crwt', {}, s => cap < s.cost || me.money < s.cost || G.round >= G.cal.length || w <= min)}</div>`) + pgTx('Every kilo over the limit costs about 0.03 s a lap. Each new car starts a few kilos heavier.'));
}
function pcTests(me, cap) {
  if (!crOf(G).test) return ''; const left = crcTestLeft(G, me.id);
  return pgBox('Private testing', pgKv('Laps run', crcTest(G).laps[me.id] || 0) + (left === Infinity ? '' : pgKv('Laps left', left)) + pgBts([25, 50, 100].map(n => { const l = Math.min(n, left), c = l * CRC_LAPCOST; return pgBt(`${n} laps, ${fmtM(n * CRC_LAPCOST)}`, 'crtest', { v: n }, { off: l <= 0 || me.money < c || cap < c }); })) + pgTx('Small gains to aero, chassis and reliability. Each lap teaches you less than the one before.'));
}
function pcErs(me, cap) {
  if (crOf(G).ers !== 'open') return ''; const u = crErsU(G, me.id), P = G.crErsProj;
  return pgBox('ERS development', pgTx('Build your own unit within the legal limits, one project at a time. A bigger battery lasts longer, a higher multiplier gives more speed, and reliability lowers the risk of a failure.') + (P ? pgRun(P, `${RD_SIZES[P.size].name} ${CR_ERS_K[P.k].name.toLowerCase()}`) : '')
    + `<div class="pg-parts t3">${Object.entries(CR_ERS_K).map(([k, K]) => `<div class="sel"><h4>${K.name}<small>${u[k].toFixed(K.dp)}${K.unit} of ${CR_ERS_LIM[k].toFixed(k === 'rel' ? 0 : 1)}${K.unit}</small></h4>${pgSizes('crers', { k }, s => P || cap < s.cost || me.money < s.cost || G.round >= G.cal.length || u[k] >= CR_ERS_LIM[k])}</div>`).join('')}</div>`, '', 'office');
}
const pgWear = (n, w, x = '') => pgBar(n, w * 100, Math.round(w * 100) + '%', w > 0.8 ? '#EF4444' : w > 0.6 ? '#EAB308' : '#22C55E', x);
function pcParts(d) {
  const pr = puRules(G), cc = crOf(G).comp, cap = cc ? CRC_COMP[cc] : 0; let h = '', T = [];
  if (e51core('e51Part')) { const pu = e51PU(G, d.id); ['eng', 'gb'].forEach(k => { const w = k === 'eng' ? e51EngWear(G, d.id) : pu[k].w, al = k === 'eng' && E51_ALLOC(G.year); if (e51Life(G, k) <= 1) { h += pgKv(E51_PART[k].n, 'New for every race'); return; } const st = k === 'eng' && pr ? puState(G, d.id) : null; h += pgWear(`${E51_PART[k].n} ${st ? `${st.units} of ${pr.limit}` : pu[k].u + (al ? ` of ${al}` : '')}`, st ? st.wear : w, k === 'eng' && G.year >= 2014 ? '' : pgBt('Fit new', 'e51fit', { d: d.id, v: k })); }); T.push('Worn parts fail more often, from 80% on. Hydraulics and electrics are rebuilt for every race.'); }
  else if (pr) { const st = puState(G, d.id); h += pgWear(`Engine ${st.units} of ${pr.limit}`, st.wear); T.push('Worn engines fail more often, from 80% on.'); }
  if (pr) T.push('A unit over the limit costs a grid penalty. Fit new engines in Preparation before the race.');
  if (cc) { const st = crcComp(G, d.id), lim = cap === Infinity ? '' : ` of ${cap}`; h += pgWear(`Rules engine ${st.eng.units}${lim}`, st.eng.wear) + pgWear(`Rules gearbox ${st.gb.units}${lim}`, st.gb.wear); T.push('Over the cap an engine costs 10 places and a gearbox 5.'); }
  return h ? pgBox(esc(d.name), h + pgTx(T.join(' '))) : '';
}
function pcPenalty() {
  if (!e52on('e52PenT')) return ''; const L = (G.cal || []).slice(G.round, G.round + 6).map((id, k) => [G.round + k, TRACK_BY_ID[id]]).filter(x => x[1]).map(([r, t]) => [r, t, e52PassEase(G, t)]), mx = Math.max(0.001, ...L.map(x => x[2])), ds = myDriversOf(G), T = e52TakeAt(G); if (!L.length) return '';
  return pgBox('Where to take a grid penalty', pgTx('How easy it is to pass at the next circuits. A new engine and its penalty hurt least where passing is easy.') + L.map(([r, t, e]) => pgBar(esc(t.short || t.name), e / mx * 100, '', '#22C55E', ds.map(d => pgBt(esc(d.code), 'e52take', { d: d.id, v: r }, { on: T.d[d.id] === r, title: `New engine for ${d.name} at round ${r + 1}` })).join(''))).join(''), '', 'pens');
}
function pcAeroMine() {
  if (!e17on('e17Aero')) return ''; const S = e17Aero(G), M = S.list.filter(s => s.team === G.player), sp = e18on('e18Spec') ? e18TeamSpec(G, G.player) : null, P = (e16Mv(G).list || []).filter(m => !m.done && (m.to === G.player || m.from === G.player));
  return pgBox(M.length > 1 ? 'Your senior aerodynamicists' : 'Your senior aerodynamicist', (M.map(s => pgAct(esc(s.name), `Rating ${s.rating}, ${e18on('e18Spec') && e18SpecOf(s) ? e18SpecOf(s) + ', ' : ''}${fmtM(s.salary)} a season, ${pgN(s.years, 'year')} left${s.moving ? ', leaving' : ''}`, pgBt(`Extend, ${fmtM(s.salary * 0.6)}`, 'e17ext', { v: s.id }, { title: 'Two more years' }))).join('') || pgTx('You have none.')) + P.map(m => pgKv(m.to === G.player ? `Joining from ${esc(G.teams[m.from].name)}` : `Leaving for ${esc(G.teams[m.to].name)}`, `Round ${m.at + 1}`)).join('')
    + pgTx(`${sp ? `Specialises in ${E18_SPEC[sp].replace(' — ', ', best at ')}: up to about 0.1 s a lap there, a little slower elsewhere. ` : ''}A contract of two years or more protects against rivals.`));
}
function pcAeroHire() {
  if (!e17on('e17Aero')) return ''; const S = e17Aero(G), mk = e51on('e51Hire'), W = mk ? e51Weak() : null, L = S.list.filter(s => s.team !== G.player && !s.moving), top = L.slice().sort((a, b) => b.rating - a.rating).slice(0, 5), fit = mk ? L.slice().sort((a, b) => (W && e18SpecOf(b) === W.spec) - (W && e18SpecOf(a) === W.spec) || b.rating - a.rating).slice(0, 5) : [];
  const A = [...new Set(top.concat(fit))].sort((a, b) => b.rating - a.rating); if (!A.length) return '';
  return pgBox('Aerodynamicists to hire', pgTx(`${W ? `Your car is weakest in ${W.k}, so a ${W.spec.replace(/s$/, '')} specialist helps most. ` : ''}${mk && e51Demand(G.year) > 1 ? 'A rule change makes them cost 50% more. ' : ''}A new one brings part of his old team’s concept after three races of leave.`)
    + A.map(s => pgAct(esc(s.name), `${esc(G.teams[s.team] ? G.teams[s.team].name : 'Free')}, rating ${s.rating}${e18SpecOf(s) ? ', ' + e18SpecOf(s) : ''}${s.years ? '' : ', free at the end of the season'}`, mk ? pgBt(fmtM(e51Buyout(s)), 'e51hire', { v: s.id }, { title: `Hire ${s.name}` }) : pgBt(fmtM(e17Buyout(s)), 'e17hire', { v: s.id }, { title: `Hire ${s.name}` }))).join(''));
}
function pcContracts() {
  if (!e52on('e52Staff')) return ''; const L = e52StaffList(G).sort((a, b) => a.o.yrs - b.o.yrs), neg = e53on('e53Neg'); if (!L.length) return '';
  return pgBox('Staff contracts', L.map(s => { const key = (s.kind === 'staff' ? 'st:' : 'eng:') + s.key, m = e53on('e53Mor') ? Math.round(e53Mor(G, key)) : null, end = s.o.yrs <= 1;
    return `<div class="pg-ct">${pgAct(esc(s.name), `${esc(s.title).replace(/^Race engineer \((\w+)\)$/, (x, c) => `Race engineer for ${pgSur((myDriversOf(G).find(d => d.code === c) || { name: c }).name)}`)}, ${fmtM(s.o.sal)} a season${m != null ? `, morale ${m}` : ''}${s.o.counter ? `. Asks for +${Math.round(s.o.counter * 100)}%` : ''}`, `<b class="${s.o.poach || end ? 'y' : ''}">${s.o.poach ? 'A rival is bidding' : end ? 'Ends this season' : `${s.o.yrs} years left`}</b>`)}${end ? neg ? pgBts([0.05, 0.15, 0.3].concat(s.o.counter ? [s.o.counter] : []).map(r => pgBt(`+${Math.round(r * 100)}%`, 'e53offer', { k: s.kind, v: s.key, r }, { title: 'Offer two more years with this raise' }))) : pgBts([pgBt('Two more years, +15%', 'e52renew', { k: s.kind, v: s.key })]) : ''}</div>`; }).join('') + pgTx(neg ? 'The buttons offer two more years with a raise. Happy staff accept less, and a rival bid raises the price.' : 'Anyone in the last year can be hired by a rival.'));
}
function pcDrivers() {
  const ds = myDriversOf(G), F = e16on('e16Fit'), C = e52on('e52Coach'), S = e53on('e53Spon'); if (!ds.length || !F && !C && !S) return ''; const c = teamCol(G.player);
  return pgBox('Your drivers', ds.map(d => { const on = G.e16train && G.e16train[d.id], cm = C ? Math.round(e51Skills(d).comp) : 0; return `<h4>${esc(d.name)}</h4>${F ? pgBar('Fitness', e16Fit(G, d), Math.round(e16Fit(G, d)), c) : ''}${C ? pgBar('Composure', cm, cm, c) : ''}${pgBts([F ? pgBt('Fitness programme', 'e16fit', { d: d.id }, { on, title: 'About +2.5 fitness a race for $0.15M, and a little less simulator time' }) : '', C ? pgBt(d.e52coach ? 'Coach hired' : 'Hire a coach', 'e52coach', { d: d.id }, { on: d.e52coach, title: `About half a point of composure a race, up to 10, for ${fmtM(0.05)}` }) : ''])}${S ? pgSeg(Object.entries(E53_SP).map(([k, s]) => [k, s.n]), e53Sp(d), 'e53sp', 'v', { d: d.id }) : ''}`; }).join('')
    + pgTx(`${S ? `The last row is what each driver does this weekend. A sponsor day pays ${fmtM(0.25)} but costs 0.04 s a lap. The simulator is worth 0.05 s. ` : ''}${F ? 'Fitter drivers tire less. ' : ''}${C ? 'Composed drivers crack less often in a close fight.' : ''}`));
}
function pcEngineers() {
  const ds = myDriversOf(G), P = e18on('e18Pair'), E1 = e51on('e51Eng'); if (!ds.length) return ''; let h = ''; const R = P ? e18Req(G) : {};
  if (P || E1) h += ds.map(d => { const E = E1 ? e51EngC(e6Eng(G, d), d) : e6Eng(G, d), f = Math.round(e6Fit(G, d) * 100); return pgAct(`${pgSur(d.name)} and ${esc(E.name)}`, `${E1 ? `Rating ${E.r}, ${pgN(E.xp, 'race')}` : ''}${E.leaving ? ', leaving' : ''}${R[d.id] ? '. He asks for a change' : ''}`, P ? `<b class="${f < 45 ? 'y' : ''}">${f}%</b>` : '') + pgBts([R[d.id] ? pgBt('Work it out', 'e18talk', { d: d.id }) : '', E1 && E.ask ? pgBt('Promote to Head of Strategy', 'e51pro', { d: d.id }) : '', E1 && E.ask ? pgBt('Keep him', 'e51keep', { d: d.id }) : '']); }).join('');
  if (P && ds.length === 2) { const [a, b] = ds, E = G.e6eng || {}, ea = e6Eng(G, a), eb = e6Eng(G, b), now = e6Fit(G, a) + e6Fit(G, b); E[a.id] = eb; E[b.id] = ea; const alt = e6Fit(G, a) + e6Fit(G, b); E[a.id] = ea; E[b.id] = eb; h += pgKv('If they swapped engineers', `${Math.round(alt * 50)}%, now ${Math.round(now * 50)}%`) + (alt > now + 0.04 ? pgBts([pgBt('Swap the engineers', 'e18swap', { d: a.id, v: b.id })]) : ''); }
  if (e15on('e15Trust')) { const T = e15Tr(); h += pgKv('Trust in the engineers’ calls', `${T.v} of 100`); }
  return h ? pgBox('Race engineers', h + pgTx('The percentage is the chemistry between driver and engineer. Engineers improve with every race, and there are more to hire on the Team page.')) : '';
}
function pcStrat() {
  let h = ''; if (e53on('e53Pers')) h += pgSeg(Object.entries(E53_PERS).map(([k, p]) => [k, p.n]), e53Pers(G, G.player), 'e53pers') + pgTx('Aggressive strategists stop earlier and chase undercuts. Cautious ones run longer.');
  if (e54on('e54Learn')) { const L = e54L(G), m = L.team[G.player] || { uc: 0, sc: 0.4, n: 0 }, w = v => v > 0.35 ? 'Strong' : v > 0.1 ? 'Useful' : v < -0.35 ? 'Poor, run long' : v < -0.1 ? 'Weak' : 'Neutral', tr = G.cal && G.cal[G.round] ? TRACK_BY_ID[G.cal[G.round]] : null, nx = tr && L.trk[tr.id] && L.trk[tr.id][G.player];
    h += pgKv('Undercut this season', w(m.uc)) + pgKv('Safety Car expected', Math.round(m.sc * 100) + '%') + (nx ? pgKv(`Undercut last time in ${esc(tr.short)}`, w(nx.uc)) + pgKv(`Safety Car last time in ${esc(tr.short)}`, Math.round(nx.sc * 100) + '%') : ''); }
  return h ? pgBox('Strategist', h) : '';
}
function pcOrders() {
  if (!e54on('e54Ord')) return ''; const e = e54Era(G.year);
  return pgBox(`Team orders in ${G.year}`, pgTx(e === 'banned' ? 'Banned from 2002 to 2010. A swap goes out as a coded message, and the stewards may fine the team.' : e === 'open' ? 'Allowed since 2011. You can swap your cars or tell them to hold position.' : 'Allowed. Before 2002 teams gave orders openly, and a number one driver was often waved through.'));
}
function pcCrew() {
  let h = ''; if (e54on('e54Crew')) { const s = e54Crew(G, G.player), b = e54CrewBonus(G, G.player); h += pgSeg(Object.entries(E54_PR).map(([k, p]) => [k, p.n]), s.lvl, 'e54crew') + pgTx('Practice between races. Heavy practice makes stops quicker but costs money, and after three heavy weeks the crew tires.') + pgKv('Against a crew on normal practice', `${b >= 0 ? '−' : '+'}${Math.abs(b).toFixed(2)} s a stop`, s.run > 2 ? 'y' : ''); }
  if (e55on('e55Pit')) { const s = e55Men(G, G.teams[G.player]); h += pgTx(`The slowest wheel decides the stop. Extra training for one job costs ${e55K(0.04 * e55EraM(G.year))} and gives +2 a race.`) + E55_JOBS(G.year).map((j, i) => pgBar(j[1], s.r[i], s.r[i], '#22C55E', pgBt(s.f === i ? 'Training' : 'Train', 'e55man', { v: i }, { on: s.f === i }))).join(''); }
  return h ? pgBox('Pit crew', h) : '';
}
function pcTargets() {
  const S = e54on('e54SpT') && e54SpT(G); if (!S) return '';
  return pgBox('Sponsor targets', S.deals.map(d => pgBar(`${d.tgt} ${E54_SPK[d.k]}<small>${esc(d.n)}</small>`, d.got / d.tgt * 100, d.paid ? 'Paid' : `${Math.min(d.got, d.tgt)}, ${fmtM(d.b)}`, teamCol(G.player))).join('') + pgTx('Each target pays its bonus once.'));
}
function pcColours(t) {
  if (!e55on('e55Liv')) return ''; const sw = (a, b) => `<i class="pg-liv" style="background:linear-gradient(90deg,${a} 60%,${b} 60%)"></i>`;
  if (G.year < 1968) return pgBox('Car colours', pgTx('Cars race in team or national colours. Sponsor colours arrive in 1968.'));
  if (t.liv) return pgBox('Car colours', pgAct(`${sw(t.color, t.color2)}${esc(t.liv.n)}`, `Title partner, ${e55K(t.liv.m)} a race until the end of ${t.liv.y}`, pgBt(`End it, ${e55K(t.liv.m * 2)}`, 'e55liv', { v: 'own' })));
  return pgBox('Car colours', pgTx('A title partner pays every race, and the car runs in their colours. Some fans prefer the old ones.') + e55LivOffers(G, G.player).map((o, i) => pgAct(`${sw(o.c, o.c2)}${esc(o.n)}`, `${e55K(o.m)} a race, fans ${String(o.f).replace('-', '−')}`, pgBt('Sign', 'e55liv', { v: i }))).join(''));
}
const pcTravel = () => e55TrCard().replace('<h3>🚚 ', '<h3>');
function pcWar() {
  const W = G.e54war, t = W && G.teams[W.team]; if (!e54on('e54War') || !t) return '';
  return pgBox(`War of words with ${esc(t.name)}`, pgBar('Tension', W.tension, `${Math.round(W.tension)} of 100`) + (W.pend ? `<p class="q">${esc(W.pend.q).replace(/^&quot;|&quot;$/g, m => '')}</p>${pgBts([pgBt('Fire back', 'e54war', { v: 'fire' }), pgBt('Stay calm', 'e54war', { v: 'calm' }), pgBt('Ignore it', 'e54war', { v: 'ignore' })])}` : W.list.slice(0, 2).map(x => pgTx(`Round ${x.r + 1}: ${esc(x.s)}`)).join('')) + pgTx(W.tension >= 50 ? 'Battles between the two teams get fiercer.' + (W.tension > 80 ? ' The FIA is watching.' : '') : 'From 50 on, battles between the two teams get fiercer.'));
}
function pcRivals(title = '') {
  const R = e55on('e55Read'), B = e55on('e55Boss') && G.player, used = G.e55wd === G.year + ':' + G.round; if (!R && !B) return ''; const T = rivalTeams(G).sort((a, b) => (b.pts || 0) - (a.pts || 0)), cap = s => s.replace(/^./, c => c.toUpperCase());
  const H = [['Team', 15], ...(R ? [['What you have seen of their strategist', B ? 34 : 65], ['First stop', B ? 9 : 20, 'hm']] : []), ...(B ? [['Team boss', R ? 14 : 45, 'hm'], ['Mood to you', 16, 'hm'], ['', 12, 'ra']] : [])];
  return pgBox(title, pgTx(`${R ? 'The first stop is a share of the race distance. ' : ''}${B ? 'A boss who dislikes you is more likely to protest your car, and a friendly one never does. You have one quiet word per race.' : ''}`) + pgTable(H, T.map(t => { const h = R ? e55Habit(G, null, t.id) : null, b = B ? e55Boss(G, t.id) : null, r = b ? Math.round(b.rel) : 0;
    return { col: t.color, c: [`<b data-tprof="${t.id}">${esc(t.name)}</b>`, ...(R ? [h.races ? cap(esc(e55Word(h))) : 'Nothing yet', h.races && h.first.n >= 2 ? Math.round(h.first.p * 100) + '%' : 'Not clear'] : []), ...(b ? [`<span title="${esc(cap(b.T.d))}">${b.T.n}</span>`, `<span class="${r < -20 ? 'r' : r > 20 ? 'g' : ''}" title="${b.mem[0] ? `Remembers ${esc(b.mem[0].s)}` : ''}">${r > 0 ? '+' + r : r < 0 ? '−' + -r : 0}, ${e55RelW(b.rel)}</span>`, pgBt('Quiet word', 'e55word', { v: t.id }, { off: used })] : B ? ['', '', ''] : [])] }; })), '', 'riv');
}

// ---------- Team ----------
function hqTeam() {
  const X = G.xp, me = G.teams[G.player], cap = 60 + X.fac.crew * 8, card = f => { try { return f() || ''; } catch (e) { console.warn(e); return ''; } };
  const staff = pgBox('Key staff', Object.entries(XP_ROLES).map(([k, r]) => { const s = X.staff[k]; return s ? pgAct(esc(s.name), `${r.name}. ${r.desc}`, `<b>${s.rating}</b><small class="w">${fmtM(s.salary)}</small>`) : ''; }).join(''), 'Rating, pay a year');
  const market = pgBox('Staff market', X.staffMarket.slice().sort((a, b) => a.role.localeCompare(b.role) || b.rating - a.rating).map(s => pgAct(esc(s.name), `${XP_ROLES[s.role].name}, ${fmtM(s.salary)} a year`, `<b>${s.rating}</b>${pgBt('Hire', 'xphire', { v: X.staffMarket.indexOf(s) }, { off: s.rating <= X.staff[s.role].rating })}`)).join('') + pgTx('A better candidate replaces the person in that role. New ones arrive every season.'));
  const fac = pgBox('Facilities', Object.entries(XP_FAC).map(([k, f]) => { const lv = X.fac[k], b = X.building.find(x => x.key === k); return pgAct(`${f.name}, level ${lv} of 5`, f.desc, b ? `<b class="y">${pgN(b.left, 'race')} to go</b>` : lv >= 5 ? '<b class="g">Complete</b>' : pgBt(`Upgrade, ${fmtM(facCost(lv))}`, 'xpfac', { v: k }, { off: me.money < facCost(lv) })); }).join(''));
  const crew = pgBox('Pit crew drills', pgBar('Crew rating', X.staff.crew.rating, `${X.staff.crew.rating}, limit ${cap}`, '#22C55E') + pgKv('Average stop', `about ${(3.25 - (X.staff.crew.rating - 50) * 0.026).toFixed(2)} s`) + pgBts([pgBt('Practice drills, $0.4M', 'xpdrill', {}, { off: X.drillRound === G.round || X.staff.crew.rating >= cap || me.money < 0.4 })]) + pgTx('One session of drills between races.'));
  const ac = X.academy.map(id => G.drivers[id]).filter(Boolean), yg = freeAgents(G).filter(d => d.age <= 22 && !X.academy.includes(d.id)).sort((a, b) => (b.pot - a.pot) || overall(b) - overall(a)).slice(0, 6), jr = (d, x) => pgAct(`${dkFlag(d.nat)} ${esc(d.name)}`, `Age ${d.age}, overall ${overall(d).toFixed(1)}, ${pgStar(d.pot)}`, x);
  const acad = pgBox('Junior academy', (ac.map(d => jr(d, pgBt('Race seat', 'xppromote', { v: d.id }, { title: 'Promote to a race seat' }) + pgBt('Release', 'xprelease', { v: d.id }))).join('') || pgTx('No juniors yet.')) + (ac.length < 2 && yg.length ? `<h4>Young free agents</h4>${yg.map(d => jr(d, pgBt('Sign', 'xpacademy', { v: d.id }))).join('')}${pgTx('A place in the academy costs $1M a year. Stars show how much a driver can grow.')}` : ''), `${ac.length} of 2`);
  return pgHq('TEAM', pgH('Staff') + pgCols([staff, market, card(pgEngMarket), card(pgReserve)]) + pgH('Facilities and future') + pgCols([fac, crew, acad, card(pgRivalStaff)]), { code: me.name.toUpperCase(), stat: pgMoney(), side: pgBt('Team profile', 'tplist', { v: G.player }) });
}
function pgEngMarket() {
  if (!e7('e7EngMkt') || !e6('e6Eng')) return ''; const D = myDriversOf(G), L = e7Mkt(G), me = G.teams[G.player];
  return pgBox('Race engineers', D.map(d => { const E = e6Eng(G, d); return pgAct(esc(E.name), `With ${pgSur(d.name)}, ${E6_STYLE[E.style].toLowerCase()}, chemistry ${Math.round(e6Fit(G, d) * 100)}%, ${pgN(E.yrs || 0, 'year')} together`, `<b>${e7EngRating(G, d)}</b>`); }).join('') + `<h4>Engineers to hire</h4>${pgTx('10 rating points are worth about 0.03 s a lap. Chemistry depends on the engineer’s style and your driver.')}` + L.map((c, i) => pgAct(esc(c.name), `${E6_STYLE[c.style]}, $${c.cost}M`, `<b>${c.rating}</b>${D.map(d => pgBt(esc(d.code || d.name), 'e7hire', { d: d.id, v: i }, { off: me.money < c.cost, title: `Hire for ${d.name}` })).join('')}`)).join(''));
}
function pgReserve() {
  if (!e7('e7Res')) return ''; e7ResEnsure(G); const id = G.crRes && G.crRes[G.player], r = id && G.drivers[id], out = new Set(Object.values(G.drivers).filter(d => d.team).map(d => d.id).concat(Object.entries(G.crRes || {}).filter(([k]) => k !== '_y' && k !== G.player).map(([, v]) => v)));
  const row = (d, x) => pgAct(`${dkFlag(d.nat)} ${esc(d.name)}`, `Age ${d.age}, overall ${overall(d).toFixed(1)}`, x);
  return pgBox('Reserve driver', (r ? row(r, '<b class="g">Your reserve</b>') : '') + crPool(G, out).slice(0, 5).filter(d => d.id !== id).map(d => row(d, pgBt('Make reserve', 'e7res', { v: d.id }))).join('') + pgTx('Races when a driver is ill or injured. A stand-in is about 0.35 s a lap slower at first, which is gone after 250 laps.'));
}
function pgRivalStaff() {
  if (!e10on('e10Rival')) return ''; const S = e10Staff(G);
  return pgBox('Rival staff', pgTable([['Team', 46], ['Strategy', 24, 'ra'], ['Engineers', 30, 'ra']], rivalTeams(G).map(t => { const D = Object.values(G.drivers).filter(d => d.team === t.id); return { col: t.color, tprof: t.id, c: [`<b>${esc(t.name)}</b>`, S.t[t.id] ? S.t[t.id].strat : '--', D.length ? Math.round(D.reduce((a, d) => a + e7EngRating(G, d), 0) / D.length) : '--'] }; })) + pgTx('Strategists decide how well rivals read Safety Cars and pit windows. Rivals also hire from the engineer market.'), '', 'hd');
}

// ---------- Drivers ----------
const pgDrvH = [['Driver', 27], ['Team and contract', 25, 'hm'], ['Pace', 7, 'ra hm'], ['Racecraft', 8, 'ra hm'], ['Steady', 7, 'ra hm'], ['Wet', 6, 'ra hm'], ['Tyres', 6, 'ra hm'], ['Overall', 7, 'ra'], ['', 9, 'ra']];
function pgDrvRow(d, btn) {
  const n = v => v.toFixed(0), t = d.team && G.teams[d.team];
  return { col: t ? t.color : '#28303D', me: d.team === G.player, prof: d.id, c: [`${pgDrv(d)}<small>${d.num ? `#${d.num}, ` : ''}age ${d.age}${d.rookie ? ', rookie' : ''}${d.pot ? `, ${pgStar(d.pot)}` : ''}</small>`, `${t ? `${esc(t.name)}<small>to ${d.until}, ${fmtM(d.salary)} a year${d.next ? `. ${G.year + 1}: ${esc(G.teams[d.next.team].name)}` : ''}</small>` : `Free agent${d.next ? `<small>${G.year + 1}: ${esc(G.teams[d.next.team].name)}</small>` : ''}`}`, n(d.pace), n(d.craft), n(d.cons), n(d.wet), n(d.tyre), `<b>${overall(d).toFixed(1)}</b>`, pgBt(btn, 'drv', { v: d.id })] };
}
function hqDrivers() {
  const side = pgBt('Team list', 'tplist', G.player ? { v: G.player } : {});
  if (G.spectator) return pgHq('DRIVERS', `<p class="pg-lead">Tap a driver to see his profile or to follow him.</p>` + pgCols(standingsTeams(G).map(t => `<section class="wp-pn pg-tm" style="--tc:${t.color};--ti:${dkInk(t.color)}"><h3 class="wp-dh2" data-tprof="${t.id}"><span>${esc(t.name)}</span><b>${G.results.length ? `${t.pts} ${pgPts(t.pts)}` : esc(G.engines[t.engine].name)}</b></h3><div class="wp-pad">${teamDrivers(G, t.id).map(d => pgAct(`${dkFlag(d.nat)} ${esc(d.name)}`, `${d.num != null ? `#${d.num}, ` : ''}overall ${overall(d).toFixed(1)}`, `${d.id === G.follow ? '<b class="g">Your favourite</b>' : ''}${pgBt('View', 'drv', { v: d.id })}`)).join('') || pgTx('No drivers.')}</div></section>`)), { side });
  const mode = SUB.dm || 'free', L = Object.values(G.drivers).filter(d => !d.retired && d.team !== G.player && (mode === 'free' ? !d.team : d.team)).sort((a, b) => overall(b) - overall(a)), fut = Object.values(G.drivers).filter(d => d.next && d.next.team === G.player);
  return pgHq('DRIVERS', pgH('Your drivers') + pgBox('', pgTable(pgDrvH, teamDrivers(G, G.player).map(d => pgDrvRow(d, 'Manage'))) + (fut.length ? pgKv(`Signed for ${G.year + 1}`, fut.map(d => esc(d.name)).join(', ')) : '') + pgTx(`${seatsOK() ? '' : 'You need two race drivers. '}${G.timeline ? 'Ratings come from real results, and the line-ups go back to real history each season. ' : ''}Overall mixes the five skills. Stars show how much a driver can grow.`), '', 'drv') + pgH('Driver market', `<span class="pg-hs">${pgSeg([['free', 'Free agents'], ['grid', 'Other teams']], mode, 'sub', 'v', { k: 'dm' })}</span>`) + pgBox('', pgTable(pgDrvH, L.map(d => pgDrvRow(d, 'Approach'))), '', 'drv'), { code: G.teams[G.player].name.toUpperCase(), stat: pgMoney(), side });
}

// ---------- Business ----------
function hqFinance() {
  const me = G.teams[G.player], X = G.xp, n = G.cal.length, sal = teamDrivers(G, G.player).reduce((s, d) => s + d.salary, 0), cap = capFor(G) !== Infinity, A0 = X.sponsors.active, O = X.sponsors.offers, card = f => { try { return f() || ''; } catch (e) { return ''; } };
  const deal = (s, x) => pgAct(esc(s.name), `${esc(sponsorText(G, s))}. ${fmtM(s.perRace)} a race, ${fmtM(s.bonus)} bonus${s.obj.n && !x ? `. ${s.progress} of ${s.obj.n} so far` : ''}`, x || (s.done ? '<b class="g">Done</b>' : s.failed ? '<b class="r">Missed</b>' : ''));
  const bank = pgBox('Bank', pgKv('Money', fmtM(me.money)) + (cap ? pgBar('Spent under the cap', me.spent / COST_CAP * 100, `${fmtM(me.spent)} of ${fmtM(COST_CAP)}`, me.spent > COST_CAP * 0.9 ? '#EF4444' : '#EAB308') + pgTx('Running costs and car development count towards the cap. Driver salaries don’t.') : pgTx('There is no cost cap in this era. Spend what you can afford.')));
  const race = pgBox('Each race, about', [['Sponsors', '+' + fmtM(me.sponsor), 'g'], ['Each point scored', '+$0.12M', 'g'], ['Running costs', '−' + fmtM(OPS_PER_RACE), 'r'], ['Driver salaries', '−' + fmtM(sal / n), 'r'], ['Each crash', '−$0.8M', 'r']].map(x => pgKv(...x)).join('') + pgTx('Prize money at the end of the season: $140M for P1, and $9M less for each place below.'));
  const deals = pgBox('Sponsor deals', A0.map(s => deal(s)).join('') || pgTx('No deals yet. You can sign two of the offers.'), `${A0.length} of 2`), offers = pgBox('Offers', O.length && A0.length < 2 ? O.map((s, i) => deal(s, pgBt('Sign', 'xpsponsor', { v: i }))).join('') : pgTx('New offers arrive at the start of each season.'));
  const wages = pgBox('Staff wages', pgKv('All staff', `${fmtM(Object.values(X.staff).reduce((a, s) => a + s.salary, 0))} a year`) + pgTx('Paid race by race. Facilities don’t count towards the cost cap.'));
  const legal = () => { const L = G.e16legal && G.e16legal.y === G.year ? G.e16legal : null, t = e17on('e17Law') ? e17Tier() : null; if (!e16on('e16Legal') && t == null) return ''; return pgBox('Legal team and costs', (t != null ? pgSeg(E17_LAW.map((l, i) => [i, l.fee ? `${['', 'Standard', 'Top firm'][i]}, ${fmtM(l.fee)}` : 'None', l.name]), t, 'e17law') + pgTx('A legal team improves your odds at hearings, reviews and appeals, and makes each case cheaper. The price is for a season.') : '') + (e16on('e16Legal') ? pgKv('Costs this season', L ? fmtM(L.total) : 'None') + (L ? L.items.slice(0, 5).map(x => pgKv(`Round ${x.r}, ${esc(x.why)}`, fmtM(x.cost))).join('') : '') + pgTx('Legal costs are outside the cost cap.') : '')); };
  return pgHq('BUSINESS', pgCols([bank, deals, offers, race, card(legal), wages]), { code: me.name.toUpperCase(), stat: pgMoney() });
}

// ---------- Stats ----------
// positions lap by lap. O: for each lap from the grid on, the ids in order · row(id): { code, col, me, out }
function pgLaps(O, row) {
  const N = O.length - 1, n = Math.max(...O.map(a => a.length)); if (N < 1 || !n) return pgTx('There is no lap data for this race.');
  const ph = window.innerWidth < 900, W = ph ? 360 : 860, rh = ph ? 20 : 29, H = n * rh + 24, x = k => 56 + k / N * (W - 112), y = p => 12 + p * rh, seen = {}, st = N > 60 ? 20 : N > 25 ? 10 : N > 12 ? 5 : 2, last = O[N], ids = [...new Set(O.flat())], R = new Map(ids.map(id => [id, row(id) || { code: '', col: '#8B949E' }]));
  let g = ''; for (let k = 0; k <= N; k += st) g += `<path d="M${x(k).toFixed(1)} 4V${H - 24}" stroke="#28303D"/><text x="${x(k).toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="#8B949E">${k}</text>`;
  const L = ids.map(id => { const r = R.get(id), P = O.map(a => a.indexOf(id)), d = (seen[r.col] = (seen[r.col] || 0) + 1) > 1; let p = ''; P.forEach((q, k) => { if (q >= 0) p += `${p && P[k - 1] >= 0 ? 'L' : 'M'}${x(k).toFixed(1)} ${y(q).toFixed(1)}`; }); const e = P.reduce((a, q, k) => q >= 0 ? k : a, 0); return [r.me, `<path d="${p}" fill="none" stroke="${r.col}" stroke-width="${r.me ? 4 : 2}" ${d ? 'stroke-dasharray="6 4"' : ''}/>${e < N ? `<circle cx="${x(e).toFixed(1)}" cy="${y(P[e])}" r="3.5" fill="${r.col}"/>` : ''}`]; }).sort((a, b) => (a[0] ? 1 : 0) - (b[0] ? 1 : 0)).map(a => a[1]).join('');
  const lab = (A, X, an) => A.map((id, i) => `<text x="${X}" y="${y(i) + 4.5}" text-anchor="${an}" ${R.get(id).me ? 'font-weight="800" fill="#fff"' : ''}>${esc(R.get(id).code)}</text>`).join('');
  return `<svg class="pg-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Position of every driver on every lap"><g font-size="${ph ? 11 : 14}" fill="#E4E7EC">${g}${L}${lab(O[0], 46, 'end')}${lab(last, W - 46, 'start')}</g></svg>`;
}
const pgRowOf = rows => id => { const r = rows.find(x => x.id === id); return r && { code: r.code, col: teamCol(r.team), me: G.player ? r.team === G.player : r.id === G.follow }; };
const pgStints = r => !r.stints ? pgTx('There is no tyre data for this race.') : (m => `<div class="pg-str">${r.rows.map(q => { const S = r.stints[q.id] || [], me = G.player ? q.team === G.player : q.id === G.follow; return `<div class="${me ? 'me' : ''}"><span style="--tc:${teamCol(q.team)};--ti:${dkInk(teamCol(q.team))}"><b>${q.out ? 'NC' : q.pos}</b>${esc(q.code)}</span><i class="wp-stint">${S.map(([t, l]) => `<i style="flex:0 0 calc(${(l / m * 100).toFixed(2)}% - 3px);background:${(TYRE_LETTER[t] || [])[1] || '#8B949E'}" title="${TYRES[t].name}, ${l} laps">${l / m > 0.05 ? l : ''}</i>`).join('')}</i></div>`; }).join('')}</div>`)(Math.max(1, ...r.rows.map(x => x.laps)));
function hqStats() {
  const T = [['race', 'Last race'], ['title', 'Title fight'], ['h2h', 'Team-mates'], ['records', 'Records'], ...(G.player ? [['cabinet', 'Trophy cabinet']] : [])], m = T.some(t => t[0] === SUB.stats) ? SUB.stats : 'race', last = G.results[G.results.length - 1]; let b;
  if (m === 'race') b = last ? `<div class="pg-2">${pgBox(`Lap chart, ${esc(last.gp || TRACK_BY_ID[last.track].short)}`, last.lapPos ? pgLaps(last.lapPos, pgRowOf(last.rows)) : pgTx('There is no lap data for this race.'))}${pgBox('Tyres', pgStints(last))}</div>` : pgBox('', pgTx('The charts appear after the first race.'));
  if (m === 'title') { const D = standingsDrivers(G), [x, y, z] = D, N = G.results.length; if (!N) b = pgBox('', pgTx('The season has not started yet.')); else {
    const cum = d => { let s = 0; return [0].concat(G.results.map(r => s += [r.rows, r.sprint || []].reduce((a, L) => a + ((L.find(q => q.id === d.id) || {}).pts || 0), 0))); }, seen = {}, ser = D.slice(0, 6).map(d => ({ n: d.code, col: teamCol(d.team), c: cum(d), me: pgMe(d), d: (seen[d.team] = (seen[d.team] || 0) + 1) > 1 })), ph = window.innerWidth < 900, gap = y ? x.pts - y.pts : 0, left = (G.cal.length - G.round) * ((G.rules && G.rules.points) || POINTS)[0];
    b = pgBox('Points after each round, top six', s5Lines(ser, G.results.map((r, i) => S5_CODE({ cur: true, cal: G.cal.map(() => ['']) }, i)), N, ph ? 380 : 1500, ph ? 260 : 460, 52)) + (y && !pgFmtOn() ? pgBox('', gap > left ? pgTx(`<b>${esc(x.name)}</b> is the champion.`) : pgTx(`<b>${esc(x.name)}</b> leads <b>${esc(y.name)}</b> by ${pgN(gap, 'point')}, with ${left} still to win.${z && x.pts - z.pts <= left ? ` ${esc(z.name)} is still in it too.` : ''}`)) : ''); } }
  if (m === 'h2h') b = pgBox('Team-mates against each other', pgTable([['Team', 26, 'hm'], ['Drivers', 26], ['Qualifying', 16, 'ra'], ['Race', 16, 'ra'], ['Points', 16, 'ra']], Object.values(G.teams).map(t => { const D = teamDrivers(G, t.id); if (D.length < 2) return null; const [p, q] = D; let a = 0, c = 0, e = 0, f = 0; G.results.forEach(r => { const A1 = r.rows.find(x => x.id === p.id), B1 = r.rows.find(x => x.id === q.id); if (!A1 || !B1) return; if (A1.grid < B1.grid) a++; else c++; if (!A1.out && !B1.out) { if (A1.pos < B1.pos) e++; else f++; } });
    return { col: t.color, tprof: t.id, me: t.id === G.player, c: [`<b>${esc(t.name)}</b>`, `${esc(p.code)} v ${esc(q.code)}`, `${a} to ${c}`, `${e} to ${f}`, `${p.pts} to ${q.pts}`] }; }).filter(Boolean)), '', 'hd');
  if (m === 'records') { const L = winsLeaderboard(G, 20), D = Object.values(G.drivers); b = pgBox('Most wins of all time', pgTx(`Real results up to ${recordBase(G).year}, and every win in this save.`) + pgTable([['#', 8, 'n'], ['Driver', 72], ['Wins', 20, 'ra']], L.map((e, i) => { const d = D.find(x => x.name === e.name && x.team); return { col: d ? teamCol(d.team) : '#28303D', prof: d && d.id, c: [i + 1, `${pgNm(e.name)}${e.live ? ' <small>racing now</small>' : ''}`, e.wins] }; })), '', 'half'); }
  if (m === 'cabinet') { const C = G.xp.trophies.slice().reverse(), H = hofLoad().slice().reverse(); b = `<div class="pg-2 e">${pgBox('Trophy cabinet', C.map(t => `<div class="pg-news"><small>${t.y}</small><span>${esc(t.s)}</span></div>`).join('') || pgTx('Win something first.'))}${pgBox('Hall of Fame', H.length ? pgTx('Every career in this browser.') + H.slice(0, 30).map(e => pgKv(`${e.y}, ${esc(e.team || '')}`, `P${e.pos}${e.retired ? ', retired' : ''}`)).join('') : pgTx('Finish a season to start it.'))}</div>`; }
  return pgHq('STATS', b, { nav: T.map(([k, l]) => ['sub', k, l, k === m, 'data-k="stats"']) });
}

// ---------- Storylines ----------
function hqStory() {
  const S = stEnsure(), done = G.results.length, nm = d => esc(dkShort(d)), riv = Object.values(S.riv).filter(r => stD(r.a) && stD(r.b)).sort((x, y) => y.score - x.score).slice(0, 6), col = d => G.teams[d.team] ? G.teams[d.team].color : '#666';
  const heads = pgBox('Headlines', stHeadlines().map(h => pgAct(`<span class="${h.hot ? 'y' : ''}">${esc(h.title)}</span>`, h.text ? esc(h.text) : '')).join(''));
  const rv = pgBox('Rivalries', riv.length ? riv.map(r => { const A1 = stD(r.a), B1 = stD(r.b), ah = r.ahead || {}, chip = d => `<span class="pg-rv" data-prof="${d.id}" style="--tc:${col(d)};--ti:${dkInk(col(d))}">${pgSur(d.name)}</span>`; return `<div class="wp-kv pg-act"><span><span class="pg-rvs">${chip(A1)}<b>${ah[A1.id] || 0} to ${ah[B1.id] || 0}</b>${chip(B1)}</span><small>${A1.team && A1.team === B1.team ? 'Team-mates, ' : ''}${pgN(r.battles, 'fight')}, ${pgN(r.passes, 'pass').replace('passs', 'passes')}${r.clashes ? `, ${pgN(r.clashes, 'clash').replace('clashs', 'clashes')}` : ''}, ${A1.pts} to ${B1.pts} ${pgPts()}</small></span></div>`; }).join('') + pgTx('A fight is a finish next to each other in the top 10. The numbers between the names say who came out ahead.') : pgTx('Rivalries form when drivers finish next to each other, clash or fight for the same places.'));
  const mk = pgBox(`Driver market for ${G.year + 1}`, S.mkt.length ? S.mkt.slice(0, 30).map(m => `<div class="pg-news"><small class="${m.k === 'rumour' ? 'y' : m.k === 'leave' ? 'r' : 'g'}">${m.k === 'rumour' ? 'Rumour' : m.k === 'leave' ? 'Leaves' : 'Signed'}</small><span>${esc(m.s)} <em>Round ${m.r}</em></span></div>`).join('') : pgTx('Quiet for now. Contract talk usually starts about a third of the way through the season.'));
  const pr = STV.press == null ? done - 1 : clamp(STV.press, 0, done - 1), R = G.results[pr];
  const press = pgBox('Press room', R ? `<div class="pg-step">${pgBt('‹', 'stpress', { v: pr - 1 }, { off: pr <= 0, title: 'Earlier race' })}<b>Round ${R.round}, ${esc(R.gp || '')}</b>${pgBt('›', 'stpress', { v: pr + 1 }, { off: pr >= done - 1, title: 'Later race' })}</div>${stQuotes(R)}` : pgTx('The press room opens after the first race.'));
  return pgHq('STORYLINES', pgCols([heads, press, rv, mk], 2), { sub: `After round ${done} of ${G.cal.length}` });
}

// ---------- Menu ----------
function hqMenu() {
  const S = G.xp.settings, L = v => [['s', 'Small'], ['m', 'Normal'], ['l', 'Large'], ['xl', 'Extra large']], n = Object.keys(crOf(G)).filter(k => k !== 'ptsC' && k !== 'sprintR' && k !== 'bestNv').length, set = (k, b, s, on) => pgSw(b, s, on, `data-a="set" data-v="${k}"`), xs = (k, b, s) => pgSw(b, s, S[k], `data-a="xpset" data-v="${k}"`), lot = G.lot && G.lot.on, card = f => { try { return f() || ''; } catch (e) { return ''; } };
  const save = pgBox(`Save, slot ${SLOT}`, pgBts([pgBt('Save now', 'save', {}, { cls: 'red' }), pgBt('Export a save code', 'export'), pgBt('Import', 'importui')]) + pgTx('The game also saves itself after every race, in this browser.')), race = pgBox('Race settings', set('weatherOn', 'Weather', 'Rain can fall', G.weatherOn !== false) + set('incidentsOn', 'Incidents', 'Crashes, failures and Safety Cars', G.incidentsOn !== false) + set('autoPause', 'Pause by itself', 'For a Safety Car, or when your car is out', G.autoPause) + (G.spectator ? '' : `<h4>Difficulty</h4>${pgSeg([['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], G.difficulty, 'setdiff')}`));
  const snd = pgBox('Sound and view', xs('sound', 'Sound', 'Engine, start lights, pit stops, crowd') + `<label class="pg-rg"><span>Volume</span><input type="range" id="xpvol" min="0" max="100" value="${Math.round(S.volume * 100)}"></label><h4>Camera in replays</h4>${pgSeg([['track', 'Full track'], ['director', 'Director'], ['onboard', 'Onboard']], S.cam, 'xpsetcam')}`);
  const acc = pgBox('Easier to see', `<h4>Text size</h4>${pgSeg(L(), S.text, 'xptext')}` + xs('motion', 'Animations', 'Confetti and light effects') + xs('contrast', 'High contrast', 'Brighter text and lines')), more = pgBox('More', pgAct('Track Studio', 'Trace circuits from pictures, or make your own', pgBt('Open', 'studio')) + pgAct('Lottery Draw', lot ? 'On: dice for every driver and constructor before each race' : 'Off: dice for every driver and constructor before each race', pgBt('Settings', 'lotset')) + pgAct('Main menu', 'Your game is saved first', pgBt('Go', 'totitle')));
  return pgHq('MENU', pgCols([save, race, snd, acc, more]) + pgH('Regulations', n ? `${pgN(n, 'rule')} changed` : 'The real rules') + `<div class="pg-crt"><p class="pg-in">Changes apply from the next session. Points already scored stay as they are.</p>${pgBt('Read the rulebook', 'regopen')}</div>` + crForm(crOf(G), 'g') + pgCols([card(crErsTable), card(crbTechTable), card(crcTable)], 2) + card(simPanel), { code: G.player ? G.teams[G.player].name.toUpperCase() : 'SPECTATOR' });
}
