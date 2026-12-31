// ===== UI =====
let G = null, VIEW = 'title', TAB = 'home', WK = null, RACE = null, SETUP = null, CALED = null, SUB = {}, raf = null;
const $app = () => document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const flag = cc => FLAGS[cc] || (cc && /^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '🏁');
const teamCol = tid => (G && G.teams[tid] ? G.teams[tid].color : '#8B949E');
const tbar = tid => `<span class="tbar" data-tid="${tid}" style="background:${teamCol(tid)}"></span>`;
function setHtml(el, html) { if (el._h !== html) { el.innerHTML = html; el._h = html; } }   // redraw only when the text changed
// The same for a table that changes several times a second: only the cells that differ are touched, the rest of the page stays as it
// is. (A flag emoji is swapped for a drawn flag after it is put in the page, so text with one is set the plain way.)
function patchHtml(el, html) {
  if (!el.firstChild || /\uD83C[\uDDE6-\uDDFF]/.test(html)) { el.innerHTML = html; return; }
  const t = document.createElement('template'); t.innerHTML = html;
  const sync = (a, b) => {   // make the children of a the same as those of b
    let x = a.firstChild, y = b.firstChild;
    while (y) {
      const nx = x && x.nextSibling, ny = y.nextSibling;
      if (!x) a.appendChild(y);
      else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) a.replaceChild(y, x);
      else if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; }
      else if (!x.isEqualNode(y)) {
        for (const q of [...x.attributes]) if (!y.hasAttribute(q.name)) x.removeAttribute(q.name);
        for (const q of y.attributes) if (x.getAttribute(q.name) !== q.value) x.setAttribute(q.name, q.value);
        sync(x, y);
      }
      x = nx; y = ny;
    }
    while (x) { const nx = x.nextSibling; a.removeChild(x); x = nx; }
  };
  sync(el, t.content);
}
function toast(s) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = dkStage() ? s : noEmo(String(s)); document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
function modal(html) { closeModal(); const m = document.createElement('div'); const live = dkStage(); m.className = live ? 'modal' : 'modal wpm'; m.id = 'modal'; m.innerHTML = `<div class="card">${live ? html : noEmo(html)}</div>`; m.addEventListener('click', e => { if (e.target === m) closeModal(); }); document.body.appendChild(m); }
function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); }
function autosave() { if (G) save(G); }
function fixSave(g) { if (!g) return; mergeLib(g.trackLib); ensureXP(g); g.sprints = g.sprints || []; if (g.spectator === undefined) g.spectator = false; }

// ---------- Render root ----------
function render() {
  cancelAnimationFrame(raf);
  const app = $app();
  if (G) document.documentElement.style.setProperty('--tc', G.player && G.teams[G.player] ? G.teams[G.player].color : '#FF2A4B');
  if (VIEW === 'weekend') { app.innerHTML = viewWeekend(); if (WK.stage === 'race' || WK.stage === 'sprint') startRaceLoop(); else if ((WK.stage === 'quali' || WK.stage === 'squali') && curQS().live && !curQS().live.done) startQualiLoop(); return; }
  const V = { title: viewTitle, setup: viewSetup, caled: viewCalEditor, hq: viewHQ, studio: viewStudio, tracer: viewTracer, season: viewSeasonEnd, sprplan: viewSprintPlanner, lottery: viewLottery, lotset: viewLotSet, cxsetup: cxEditor };
  app.innerHTML = V[VIEW]();
  if (VIEW === 'tracer') initTracer();
  if (VIEW === 'setup') { const yr = document.getElementById('yr'); if (yr) yr.addEventListener('change', () => { SETUP.year = +yr.value; SETUP.team = null; SETUP.follow = null; render(); }); }
}



function seatsOK() { return teamDrivers(G, G.player).length >= Math.min(2, G.teams[G.player].cars || 2); }
// a season run in another championship format (The Ladder, Board Game Island, Tier Breakout, Land Monopoly): no title-fight maths and no constructors' table,
// just that format's own standings (the formats add their card through hqFmtCard)
function hqFmtCard(n) { try { const F = sfOf(); if (F) return sfHqCard(F, n); if (bgOn()) return bgHqCard(n); if (tbOn()) return tbHqCard(n); if (lmOn()) return lmHqCard(n); if (ldOn()) return ldHqCard(n); } catch (e) { console.warn(e); } return ''; }

// ---------- Driver modal ----------
// what you can do with a driver: follow him, talk about a contract, let him go. The result stands in his profile
function driverDeal(d) {
  const box = (h, b) => pgBox(h, b, '', 'dp-act');
  if (G.spectator) return box('Favourite', pgTx(G.follow === d.id ? 'You follow this driver.' : 'Follow a driver to see him marked on every page.') + pgBts([pgBt(G.follow === d.id ? 'Your favourite' : 'Follow this driver', 'setfav', { v: d.id }, { cls: G.follow === d.id ? 'on' : 'red' })]));
  const mine = d.team === G.player, ask = askingSalary(d), t = d.team && G.teams[d.team], myDrivers = teamDrivers(G, G.player), out = pgBts([pgBt('Release him', 'release', { v: d.id })]);
  if (mine && G.timeline) return box('Your driver', pgTx('Line-ups follow real history each season, so there are no contracts. You can still swap drivers for the rest of this season.') + out);
  if (mine) return box('Contract', pgTx(`Until ${d.until}, ${fmtM(d.salary)} a year. He asks about ${fmtM(ask)} a year to stay longer.`) + negotiateForm(d, ask, 'renew') + out + pgTx('Releasing him costs half of what is left of his pay this season.'));
  if (d.next) return box('Next season', pgTx(`He has already signed with ${esc(G.teams[d.next.team].name)} for ${G.year + 1}.`));
  const signed = Object.values(G.drivers).filter(f => f.next && f.next.team === G.player).length, stay = myDrivers.filter(x => x.until > G.year).length, canNext = !G.timeline && stay + signed < 2 && (!d.team || d.until <= G.year);
  const buyout = d.team ? +(Math.max(1, d.until - G.year + (G.round >= G.cal.length ? 0 : 1)) * d.salary * 0.6).toFixed(1) : 0;
  const opts = myDrivers.length < 2 ? [['now', 'Join now, in the empty seat']] : myDrivers.map(x => ['now:' + x.id, `Join now, in place of ${x.name}`]); if (canNext) opts.push(['next', `Sign for ${G.year + 1}`]);
  return box('Make an offer', pgTx(`He asks about ${fmtM(ask)} a year. Better teams can offer less.${buyout ? ` ${esc(t.name)} want ${fmtM(buyout)} to let him go.` : ''}`) + negotiateForm(d, ask, opts, buyout));
}
function negotiateForm(d, ask, opts, buyout) {
  return `${opts === 'renew' ? '' : `<label class="pg-fld"><span>When</span><select id="ng_when">${opts.map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>`}<label class="pg-fld"><span>Pay a year, $M</span><input id="ng_sal" type="number" step="0.5" min="0.5" value="${ask.toFixed(1)}"></label><label class="pg-fld"><span>Years</span><select id="ng_yrs"><option>1</option><option selected>2</option><option>3</option></select></label>
  ${pgSw('Number one driver', 'He asks for about 15% less', d.no1, 'id="ng_no1"')}${pgSw('Release clause', 'He asks for about 8% less, but rivals can buy him out', d.release, 'id="ng_rel"')}${pgBts([`<button class="wp-bt red" data-a="offer" data-v="${d.id}" data-mode="${opts === 'renew' ? 'renew' : 'sign'}" data-buy="${buyout || 0}">${opts === 'renew' ? 'Offer a new contract' : 'Send the offer'}</button>`])}<p id="ng_msg"></p>`;
}
function doOffer(id, mode, buyout) {
  const d = G.drivers[id]; const me = G.teams[G.player];
  const sal = parseFloat(document.getElementById('ng_sal').value) || 0; const yrs = parseInt(document.getElementById('ng_yrs').value);
  const msgEl = document.getElementById('ng_msg');
  const stamp = G.year * 100 + G.round;
  if (d.lastAsk === stamp && d.askTries >= 2) { msgEl.innerHTML = '<span class="bad">He won\'t talk again until after the next race.</span>'; return; }
  d.askTries = d.lastAsk === stamp ? (d.askTries || 0) + 1 : 1; d.lastAsk = stamp;
  const ask = askingSalary(d), ap = appeal(G, G.player);
  let req = ask * (1.25 - ap * 0.5) * (mode === 'renew' ? 0.95 : 1) * (d.team && mode !== 'renew' ? 1.1 : 1);
  if (!d.team) req *= 0.9;
  const no1 = !!(document.getElementById('ng_no1') || {}).checked, rel = !!(document.getElementById('ng_rel') || {}).checked;
  if (no1) req *= 0.85; if (rel) req *= 0.92;
  const whenV = mode === 'renew' ? 'renew' : document.getElementById('ng_when').value;
  if (mode !== 'renew' && d.team && !whenV.startsWith('next')) {
    const theirs = appeal(G, d.team);
    if (theirs > ap + 0.15 && Math.random() < 0.75) { msgEl.innerHTML = `<span class="bad">${esc(d.name)} doesn't want to leave ${esc(G.teams[d.team].name)} for a slower team.</span>`; return; }
    if (me.money < buyout) { msgEl.innerHTML = '<span class="bad">Not enough money for the buy-out.</span>'; return; }
  }
  const ok = sal >= req || (sal >= req * 0.85 && Math.random() < 0.4);
  if (!ok) { msgEl.innerHTML = `<span class="bad">Rejected. He's looking for more (try ~${fmtM(req * rnd(0.98, 1.08))}).</span>`; return; }
  const setClauses = () => { d.no1 = no1; d.release = rel ? +(ask * 2.5 + 5).toFixed(1) : 0; if (no1) teamDrivers(G, G.player).forEach(x => { if (x !== d && x.no1) { x.no1 = false; x.morale = clamp((x.morale ?? 70) - 10, 5, 100); } }); if (no1) d.morale = clamp((d.morale ?? 70) + 6, 5, 100); };
  if (mode === 'renew') {
    setClauses(); d.morale = clamp((d.morale ?? 70) + 5, 5, 100);
    d.salary = +sal.toFixed(1); d.until = G.year + yrs - (G.round === 0 ? 1 : 0);
    news(G, `✍️ ${d.name} extends with ${me.name} until ${d.until}.`); closeModal(); render(); toast('Contract extended!'); autosave(); return;
  }
  if (whenV === 'next') {
    d.next = { team: G.player, salary: +sal.toFixed(1), until: G.year + yrs }; setClauses();
    news(G, `✍️ ${d.name} will join ${me.name} in ${G.year + 1}.`); closeModal(); render(); toast(`${d.name} signed for ${G.year + 1}!`); autosave(); return;
  }
  // join now
  const repl = whenV.startsWith('now:') ? whenV.slice(4) : null;
  const left = G.round >= G.cal.length ? 0 : (G.cal.length - G.round) / G.cal.length;
  if (repl) { const r = G.drivers[repl]; me.money -= r.salary * left * 0.5; r.team = null; r.until = 0; news(G, `👋 ${me.name} release ${r.name}.`); }
  const oldTeam = d.team;
  if (oldTeam) { me.money -= buyout; G.teams[oldTeam].money += buyout; }
  d.team = G.player; d.salary = +sal.toFixed(1); d.until = G.year + yrs - 1 + (G.round >= G.cal.length ? 1 : 0); d.rookie = false; setClauses(); if (G.xp) G.xp.academy = G.xp.academy.filter(x => x !== d.id);
  news(G, `✍️ ${d.name} joins ${me.name}${oldTeam ? ' from ' + G.teams[oldTeam].name : ''}!`);
  if (oldTeam) aiFillNow(G);
  closeModal(); render(); toast(`${d.name} signed!`); autosave();
}

// ---------- Weekend ----------
function startWeekend() {
  const track = roundTrack(G, G.round);
  const sprint = isSprintRound(G, G.round);
  WK = { round: G.round, track, sprint, stage: 'fp', session: 1, sessions: sprint ? 1 : 3, entries: weekendEntries(G), weather: makeWeather(track, G.weatherOn !== false), programs: {}, fp: [], risks: {},
    SQ: { stage: 1, rounds: [] }, Q: { stage: 1, rounds: [] } };
  WK.stages = sprint ? [['fp', 'Practice'], ['squali', 'Sprint Quali'], ['sgrid', 'Sprint Grid'], ['sprint', 'Sprint'], ['sresults', 'Sprint Result'], ['quali', 'Qualifying'], ['grid', 'Grid'], ['race', 'Race'], ['results', 'Results']]
    : [['fp', 'Practice'], ['quali', 'Qualifying'], ['grid', 'Grid'], ['race', 'Race'], ['results', 'Results']];
  if (sprint) {
    const sl = sprintLaps(track);
    WK.sweather = makeWeather({ laps: sl, rain: track.rain * 0.6 }, G.weatherOn !== false);
    if (WK.weather.quali > 0.3) WK.sweather.start = Math.max(WK.sweather.start, WK.weather.quali * rnd(0.6, 1));
  }
  WK.forecast = forecastText(WK.weather, track);
  VIEW = 'weekend'; render(); window.scrollTo(0, 0);
}
function myEntries() { return G.player ? WK.entries.filter(e => e.t.id === G.player) : []; }
function isMine(e) { return G.player ? e.t.id === G.player : e.d.id === G.follow; }
function viewWeekend() { return ''; } // every stage has its own page (wkend.js between the sessions, live.js during them, desk2.js after a race)
// The special formats: each adds its days, its next session and its own tab to the weekend page (see wpNow in wkend.js).
// on(): this weekend has the format · own: it has sessions of its own in place of the Grand Prix · tab, html(): its tab
const WKF = {};
// what the season and weekend formats add to the other pages:
const HQ_FMT = {};   // a page of the headquarters: tab → html
const PLAN_FMT = [];   // the season planner: { k: its key in SPRP, ic, name, text, a: the action of its switch, when(), init(), more(): html while it is on, lock: what it switches off }
const PLAN_WHOLE = [];   // it runs a whole season, so no weekend can have another format: [on(), name]
const SEASON_X = [];   // the season review: html
const CR_WHY = [];   // the regulations: why a rule can't be changed, or what else to say about it: (key, rules, ctx) → { lock: [article, why] } or { note }
const WK_FIN = {};   // a weekend with a classification of its own: () => ({ table, more }) or null
const WK_MORE = [], WK_GO = [];   // more to do or to see after the race: () => html · the red button: () => its label, [label, action] or ''
const ARCH_FMT = [];   // a past round of its own kind: { title, has(r, k), tabs(r): [[key, name]], body(r, k, tab) }
function qCut(n) { return Math.round(n * 0.27); }
function curQS() { return WK.stage === 'squali' ? WK.SQ : WK.Q; }
function qualiInfo(key) {
  const QS = WK[key], sprint = key === 'SQ';
  const single = !sprint && G.rules && G.rules.quali === 'single';
  const n = (QS.alive || WK.entries).length;
  const stage = QS.stage;
  const dur = single ? 3600 : sprint ? [720, 600, 480][stage - 1] : [1080, 900, 720][stage - 1];
  const label = single ? 'Qualifying' : (sprint ? 'SQ' : 'Q') + stage;
  const cut = single || stage >= 3 ? 0 : qCut(WK.entries.length);
  return { QS, sprint, single, n, stage, dur, label, cut, runs: single ? 3 : stage === 3 ? 2 : 2 };
}
// Cards the engine files add to the results page (stewards, protests, appeals); core.js puts them on the desk page.
function speedButtons() { return [['pause', '❚❚ Pause'], [1, '1× real time'], [4, '4×'], [16, '16×'], [64, '64×'], [256, '256×']].map(([v, l]) => `<button class="sm spd ${(v === 'pause' ? PAUSED : (!PAUSED && SPEED === v)) ? 'on' : ''}" data-a="spd" data-v="${v}">${l}</button>`).join(''); }
// A fault in one part of the live screen must not stop the clock, the cars or the rest of the screen. It is shown once.
let LIVE_ERR = null;
function liveTry(f) { try { return f(); } catch (e) { const m = String(e && e.message || e); if (LIVE_ERR !== m) { LIVE_ERR = m; console.error(e); toast('Something went wrong here: ' + m); } } }
function startQualiLoop() {
  const QS = curQS(), Q = QS.live; if (!Q) return;
  lastTs = performance.now(); lastUi = 0; sizeCanvas(); liveTry(updateQualiUI);
  const loop = ts => {
    const dtReal = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
    if (!PAUSED && !Q.done) liveTry(() => { let simT = dtReal * SPEED; while (simT > 0 && !Q.done) { Q.step(Math.min(0.25, simT)); simT -= 0.25; } });
    liveTry(() => drawQuali(Q));
    if (ts - lastUi > 200) { lastUi = ts; liveTry(updateQualiUI); }
    if (Q.done) { finishQualiLive(); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function finishQualiLive() {
  cancelAnimationFrame(raf);
  const QS = curQS(); const res = QS.live.result; QS.live = null; PAUSED = false;
  applyQualiStage(QS, res); autosave(); render(); window.scrollTo(0, 0);
}
function applyQualiStage(QS, res) {
  QS.rounds.push({ stage: QS.stage, res });
  const sq = WK.stage === 'squali';
  if (!sq && G.rules && G.rules.quali === 'single') { QS.top = res; QS.stage = 4; WK.grid = res.map(r => r.e); return; }
  const cut = qCut(WK.entries.length);
  if (QS.stage === 1) { QS.out1 = res.slice(-cut); QS.alive = res.slice(0, res.length - cut).map(r => r.e); }
  else if (QS.stage === 2) { QS.out2 = res.slice(-cut); QS.alive = res.slice(0, res.length - cut).map(r => r.e); }
  else QS.top = res;
  QS.stage++;
  if (QS.stage > 3) { const grid = QS.top.map(r => r.e).concat(QS.out2.map(r => r.e), QS.out1.map(r => r.e)); if (sq) WK.sgrid = grid; else WK.grid = grid; }
}
function fmtClock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function drawTrackBase(ctx, w, h, track, opts = {}) {
  const g = trackGeometry(track); const pad = 30; const s = Math.min(w, h) - pad * 2; const ox = (w - s) / 2, oy = (h - s) / 2 + 8;
  const X = p => ox + p[0] * s, Y = p => oy + p[1] * s;
  if (opts.wet > 0.05) { ctx.fillStyle = `rgba(40,90,160,${opts.wet * 0.18})`; ctx.fillRect(0, 0, w, h); }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); g.P.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.closePath();
  ctx.strokeStyle = '#28303D'; ctx.lineWidth = 14; ctx.stroke();
  ctx.strokeStyle = opts.yellow ? '#6b5a12' : opts.red ? '#7a1d1d' : '#4a5468'; ctx.lineWidth = 2; ctx.stroke();
  const s0 = pointAt(g, 0); ctx.save(); ctx.translate(X(s0), Y(s0)); ctx.rotate(s0[2] + Math.PI / 2);
  for (let k = -4; k < 4; k++) { ctx.fillStyle = k % 2 ? '#fff' : '#0E1116'; ctx.fillRect(k * 2.5, -2.5, 2.5, 2.5); ctx.fillStyle = k % 2 ? '#0E1116' : '#fff'; ctx.fillRect(k * 2.5, 0, 2.5, 2.5); }
  ctx.restore();
  return { g, X, Y };
}
function drawCar(ctx, x, y, c, label, dim) {
  const hi = c.player || c.fav; const r = hi ? 7 : 5;
  ctx.globalAlpha = dim ? 0.5 : 1;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fillStyle = c.t.color; ctx.fill();
  if (c.t.color2) { ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 6.283); ctx.fillStyle = c.t.color2; ctx.fill(); }
  if (hi) { ctx.lineWidth = 2; ctx.strokeStyle = c.fav && !c.player ? '#EAB308' : '#fff'; ctx.stroke(); ctx.font = 'bold 11px "Geist Mono",ui-monospace,monospace'; ctx.fillStyle = '#fff'; ctx.fillText(c.d.code, x + 9, y - 7); }
  else if (label) { ctx.font = '10px "Geist Mono",ui-monospace,monospace'; ctx.fillStyle = '#E4E7EC'; ctx.fillText(c.d.code, x + 7, y - 5); }
  ctx.globalAlpha = 1;
}


// ---------- tyre letters ----------
const TYRE_LETTER = { S: ['S', '#EF4444'], M: ['M', '#EAB308'], H: ['H', '#E4E7EC'], I: ['I', '#22C55E'], W: ['W', '#3B82F6'] };

// ---------- Race view ----------
let SPEED = 16, PAUSED = false, lastTs = 0, lastUi = 0, raceBanner = '', LIGHTS = null;
function startRaceLoop() {
  lastTs = performance.now(); lastUi = 0;
  sizeCanvas(); liveTry(() => updateRaceUI(true)); updateGantry();
  const loop = ts => {
    const dtReal = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
    if (LIGHTS && LIGHTS.phase !== 'done') stepLights(ts);
    if (RACE.started && !PAUSED && !RACE.done) liveTry(() => {
      // speed budget: at most ~9 ms of simulation per frame; anything left over carries into the next frames
      let simT = dtReal * SPEED + (window.SIMDEBT || 0); const step = 0.25, t0 = performance.now(); window.SIMDEBT = 0;
      while (simT > 0 && !RACE.done) { RACE.step(Math.min(step, simT)); simT -= step; if (checkAutoPause()) break; if (performance.now() - t0 > 9) { window.SIMDEBT = Math.min(simT, SPEED * 0.5); break; } }
    });
    liveTry(drawRace);
    if (ts - lastUi > 250) { lastUi = ts; liveTry(() => updateRaceUI()); }
    if (RACE.done) { updateRaceUI(true); finishRace(); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function stepLights(ts) {
  const L = LIGHTS;
  if (L.phase === 'on') {
    if (L.snd == null) L.snd = musLights();
    const heard = L.snd ? musLamps() : null, n = heard != null ? Math.max(1, heard) : Math.min(5, Math.floor((ts - L.t0) / 1000) + 1);
    if (n > L.n) { L.n = n; if (n === 5) L.t5 = ts; updateGantry(); if (!L.snd) SND.light(); }
    if (L.n >= 5 && ts - L.t5 >= L.hold) { L.phase = 'out'; L.tOut = ts; L.n = 0; updateGantry(); RACE.started = true; SND.go(); RACE.msg(`🟢 Lights out${RACE.sprint ? ' for the Sprint' : ''} at ${RACE.track.name}!`); RACE.events = [];
      const m = document.getElementById('lomsg'); if (m) { m.textContent = 'LIGHTS OUT AND AWAY WE GO!'; m.classList.add('show'); }
      const rc = document.getElementById('rctl'); if (rc) rc.innerHTML = speedButtons() + '<span class="sp"></span><button class="sm" data-a="simend">Sim to finish ⏭</button>';
    }
  } else if (L.phase === 'out' && ts - L.tOut > 2200) {
    L.phase = 'done'; const gy = document.getElementById('gantry'); if (gy) gy.classList.add('gone'); const m = document.getElementById('lomsg'); if (m) m.classList.remove('show');
  }
}
function updateGantry() {
  const gy = document.getElementById('gantry'); if (!gy) return;
  const n = LIGHTS ? LIGHTS.n : 0;
  gy.querySelectorAll('.glamp').forEach((el, i) => el.classList.toggle('on', i < n));
}
function checkAutoPause() {
  if (!RACE.events.length) return false;
  const ev = RACE.events.splice(0);
  if (!G.autoPause) return false;
  const mine = myEntries().map(e => e.d.code); if (G.follow && G.drivers[G.follow]) mine.push(G.drivers[G.follow].code);
  const hit = ev.find(s => (/SAFETY CAR|VIRTUAL|stopped/.test(s) && !/rain|drying/i.test(s)) || mine.some(c => s.includes(c) && /❌|Puncture/.test(s)));
  if (hit) { PAUSED = true; raceBanner = hit + ' — paused. Pick a speed to continue.'; const b = document.getElementById('rbanner'); if (b) { b.className = 'banner'; b.textContent = raceBanner; } document.querySelectorAll('.spd').forEach(x => x.classList.toggle('on', x.dataset.v === 'pause')); return true; }
  return false;
}
function sizeCanvas() {
  const cv = document.getElementById('cv'); if (!cv) return;
  const w = cv.parentElement.clientWidth; const h = Math.min(Math.round(w * 0.72), 560);
  const dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px'; cv._w = w; cv._h = h; cv._dpr = dpr;
}
window.addEventListener('resize', () => { if (VIEW === 'weekend' && WK && ['race', 'sprint', 'quali', 'squali'].includes(WK.stage)) sizeCanvas(); });
function gapSeconds(c, leader) {
  if (c === leader) return 0;
  const n = c.laps; const lt = leader.cross[n], ct = c.cross[n];
  if (n === 0 || lt == null || ct == null) return (leader.dist - c.dist) / (RACE.L / leader.curLT);
  const g = ct - lt; return g < 0 ? (leader.dist - c.dist) / (RACE.L / leader.curLT) : g;
}
// run RACE to the flag in the background, without the screen
function raceToFlag() {
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace();
}
function finishRace() {
  cancelAnimationFrame(raf);
  if (RACE.sprint) { WK.sprintRows = applySprintResult(G, RACE); WK.stage = 'sresults'; }
  else { WK.applied = applyRaceResult(G, RACE, WK); WK.stage = 'results'; }
  autosave(); raceBanner = ''; PAUSED = false; LIGHTS = null;
  render(); window.scrollTo(0, 0);
}

// ---------- Season end ----------
let SEASON_SUM = null;

// ---------- Actions ----------
const A = {
  newgame() { SETUP = { era: 'hist', year: Math.max(...Object.keys(HIST.years).map(Number)), mode: 'manager', team: null, follow: null, difficulty: 'normal', preset: 'off', cal: CAL_2026.slice(), sprints: SPRINT_2026.slice() }; VIEW = 'setup'; render(); window.scrollTo(0, 0); },
  newspec() { A.newgame(); SETUP.mode = 'spectator'; render(); },
  setmode(el) { SETUP.mode = el.dataset.v; render(); },
  pickfav(el) { SETUP.follow = SETUP.follow === el.dataset.v ? null : el.dataset.v; render(); },
  setfav(el) { G.follow = el.dataset.v; autosave(); closeModal(); render(); toast('Following ' + G.drivers[el.dataset.v].name); },
  continue() { G = loadSave(); fixSave(G); VIEW = 'hq'; TAB = 'home'; render(); },
  totitle() { VIEW = 'title'; render(); },
  pickteam(el) { SETUP.team = el.dataset.v; render(); },
  diff(el) { SETUP.difficulty = el.dataset.v; render(); },
  setera(el) { SETUP.era = el.dataset.v; SETUP.team = null; SETUP.follow = null; render(); },
  yearstep(el) { SETUP.year = clamp(SETUP.year + +el.dataset.v, HIST_FIRST, HIST_LAST); SETUP.team = null; SETUP.follow = null; render(); },
  pickhistteam(el) { pickTimelineTeam(G, el.dataset.v); autosave(); render(); },
  tab(el) { TAB = el.dataset.v; render(); window.scrollTo(0, 0); },
  sub(el) { SUB[el.dataset.k] = el.dataset.v; render(); },
  editcal(el) {
    const now = el.dataset.v === 'now';
    CALED = { cal: (now ? G.cal : (G.calNext || G.cal)).slice(), sprints: (now ? G.sprints : (G.sprintsNext || G.sprints) || []).slice(), title: now ? `${G.year} season` : `${G.year + 1} season`, back: 'hq', apply: (c, sp) => { if (now) { G.cal = c; G.sprints = sp; } else { G.calNext = c; G.sprintsNext = sp; } autosave(); } };
    VIEW = 'caled'; render();
  },
  caltog(el) { const id = el.dataset.v; const i = CALED.cal.indexOf(id); if (i >= 0) { CALED.cal.splice(i, 1); CALED.sprints = CALED.sprints.filter(x => x !== id); } else { if (CALED.cal.length >= 30) return toast('Max 30 races'); CALED.cal.push(id); } render(); },
  calsprint(el) { const id = el.dataset.v; const i = CALED.sprints.indexOf(id); if (i >= 0) CALED.sprints.splice(i, 1); else CALED.sprints.push(id); render(); },
  calmv(el) { const i = +el.dataset.v, d = +el.dataset.d, j = i + d; if (j < 0 || j >= CALED.cal.length) return; [CALED.cal[i], CALED.cal[j]] = [CALED.cal[j], CALED.cal[i]]; render(); },
  calshuf() { CALED.cal.sort(() => Math.random() - 0.5); render(); },
  calreset() { CALED.cal = CAL_2026.slice(); CALED.sprints = SPRINT_2026.slice(); render(); },
  calclear() { CALED.cal = []; CALED.sprints = []; render(); },
  calfilt(el) { CALED.filter = el.dataset.v; render(); },
  caldone() { if (CALED.cal.length < 3) return toast('Pick at least 3 races'); CALED.apply(CALED.cal.slice(), CALED.sprints.filter(id => CALED.cal.includes(id))); VIEW = CALED.back; render(); },
  gowk() { startWeekend(); },
  gowkrace() { startWeekend(); A.autorace(); },
  autorace() {
    let guard = 0;
    while (!['race', 'sprint', 'results', 'sresults'].includes(WK.stage) && guard++ < 30) {
      if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
      else if (WK.stage === 'squali' || WK.stage === 'quali') { const QS = WK[WK.stage === 'squali' ? 'SQ' : 'Q']; if (QS.stage <= 3) A.runq(true); else A.togrid(true); }
      else if (WK.stage === 'sgrid' || WK.stage === 'grid') A.startrace(true);
    }
    render(); window.scrollTo(0, 0);
  },
  prog(el) { WK.programs[el.dataset.d] = el.dataset.v; render(); },
  runfp(el) {
    const progs = {}; myEntries().forEach(e => progs[e.d.id] = WK.programs[e.d.id] || 'setup');
    WK.fp.push(runPractice(G, WK, WK.session, progs)); WK.session++; if (!el || el.dataset) render();
  },
  skipfp() { while (WK.session <= WK.sessions) A.runfp(true); render(); },
  toquali(q) { if (WK.stage === 'fp' && WK.sprint) { WK.stage = 'squali'; WK.SQ.alive = WK.entries.slice(); } else { WK.stage = 'quali'; WK.Q.alive = WK.entries.slice(); } if (q !== true) { render(); window.scrollTo(0, 0); } },
  risk(el) { WK.risks[el.dataset.d] = el.dataset.v; render(); },
  runq(q) {
    const QS = curQS(); const res = runQualiSession(G, WK, QS.alive || WK.entries, QS.stage, WK.risks);
    applyQualiStage(QS, res); if (q !== true) render();
  },
  qlive() {
    const I = qualiInfo(WK.stage === 'squali' ? 'SQ' : 'Q');
    I.QS.live = new QualiLive(G, WK, I.QS.alive || WK.entries, { dur: I.dur, label: I.label, cut: I.cut, runs: I.runs, risks: WK.risks });
    PAUSED = false; SPEED = 16; render(); window.scrollTo(0, 0);
  },
  qskip() { const Q = curQS().live; if (!Q) return; let n = 0; while (!Q.done && n++ < 200000) Q.step(0.5); },
  lights() {
    if (!RACE || RACE.started || (LIGHTS && LIGHTS.phase !== 'idle')) return;
    LIGHTS = { phase: 'on', t0: performance.now(), n: 0, hold: rnd(200, 3000) };
    const b = document.getElementById('lightsbtn'); if (b) { b.disabled = true; b.textContent = 'Lights coming on…'; }
  },
  togrid(q) { WK.stage = WK.stage === 'squali' ? 'sgrid' : 'grid'; if (q !== true) render(); },
  stt(el) { const e = WK.entries.find(e => e.d.id === el.dataset.d); if (WK.stage === 'sgrid') e.sStartTyre = el.dataset.v; else e.startTyre = el.dataset.v; render(); },
  autostrat(el) { WK.entries.find(e => e.d.id === el.dataset.d).auto = el.checked; },
  skipgp() {
    if (!WK || (WK.stage !== 'grid' && WK.stage !== 'sgrid')) return;
    A.startrace(true); raceToFlag();
  },
  startrace(q) {
    const sprint = WK.stage === 'sgrid';
    const grid = sprint ? WK.sgrid : WK.grid;
    WK.entries.forEach(e => {
      const mine = e.t.id === G.player;
      const pickAI = () => grid.indexOf(e) < 10 ? pick(['M', 'M', 'S']) : pick(['M', 'H', 'H', 'S']);
      e.startTyre = sprint ? (e.sStartTyre || (mine ? 'M' : pick(['M', 'M', 'S', 'S', 'H']))) : (e.startTyre || (mine ? 'M' : pickAI()));
    });
    RACE = sprint ? new Race(G, WK, grid, { sprint: true, laps: sprintLaps(WK.track), weather: WK.sweather }) : new Race(G, WK, grid);
    RACE.started = false; LIGHTS = null; RACE.log = []; RACE.msg(`🏎️ The cars line up on the grid${RACE.wet > 0.22 ? ' — on a wet track' : ''}. ${G.spectator ? 'Start the lights when ready.' : 'Start the lights when your strategy is set.'}`); RACE.events = [];
    WK.stage = sprint ? 'sprint' : 'race'; PAUSED = false; SPEED = 16; raceBanner = '';
    if (q !== true) { render(); window.scrollTo(0, 0); }
  },
  follow(el) {
    const id = el.dataset.v; G.follow = G.follow === id ? null : id;
    if (RACE && WK && (WK.stage === 'race' || WK.stage === 'sprint')) { RACE.cars.forEach(c => c.fav = c.d.id === G.follow); updateRaceUI(); }
    const Q = WK && ['fp', 'quali', 'squali'].includes(WK.stage) && curQS().live; if (Q) { Q.cars.forEach(c => c.fav = c.d.id === G.follow); updateQualiUI(); }
    autosave();
  },
  spd(el) { if (el.dataset.v === 'pause') PAUSED = true; else { PAUSED = false; SPEED = +el.dataset.v; raceBanner = ''; const b = document.getElementById('rbanner'); if (b) { b.className = ''; b.textContent = ''; } } document.querySelectorAll('.spd').forEach(x => x.classList.toggle('on', el.dataset.v === 'pause' ? x.dataset.v === 'pause' : (!PAUSED && +x.dataset.v === SPEED))); },
  simend() { if (RACE && !RACE.started) return; let n = 0; while (!RACE.done && n < 400000) { RACE.step(0.25); n++; } RACE.events = []; },
  mode(el) { const c = RACE.cars.find(c => c.d.id === el.dataset.d); c.mode = el.dataset.v; c.curLT = RACE.lapTime(c, c.laps) - (c.laps === 0 ? 0 : 0); updateRaceUI(); },
  pit(el) { const c = RACE.cars.find(c => c.d.id === el.dataset.d); c.pitReq = el.dataset.v || null; updateRaceUI(); },
  rauto(el) { const c = RACE.cars.find(c => c.d.id === el.dataset.d); c.auto = el.checked; },
  tohq() { VIEW = 'hq'; TAB = 'home'; WK = null; RACE = null; render(); window.scrollTo(0, 0); },
  endseason() { SEASON_SUM = G.timeline ? endSeasonTimeline(G) : endSeason(G); autosave(); VIEW = 'season'; render(); window.scrollTo(0, 0); },
  rd(el) {
    const s = RD_SIZES[el.dataset.size], me = G.teams[G.player];
    if (G.projects.length >= 3 || me.spent + s.cost > capHard(G) || me.money < s.cost) return toast('Not possible right now');
    me.money -= s.cost; me.spent += s.cost; G.projects.push({ area: el.dataset.area, size: el.dataset.size, left: s.races });
    toast(`${s.name} ${RD_AREAS[el.dataset.area].name} project started`); autosave(); render();
  },
  drv(el) { openDriver(el.dataset.v); },
  close() { closeModal(); },
  offer(el) { doOffer(el.dataset.v, el.dataset.mode, +el.dataset.buy); },
  release(el) {
    const d = G.drivers[el.dataset.v], me = G.teams[G.player];
    const left = G.round >= G.cal.length ? 0 : (G.cal.length - G.round) / G.cal.length;
    me.money -= d.salary * left * 0.5; d.team = null; d.until = 0; news(G, `👋 ${me.name} release ${d.name}.`); closeModal(); autosave(); render();
  },
  save() { toast(save(G) ? 'Saved' : 'Could not save in this browser — use Export'); },
  export() { const code = exportCode(G); modal(`<div class="row"><h2 class="sp">Save code</h2><button class="sm" data-a="close">✕</button></div><div class="small mut">Copy this and keep it somewhere safe. Paste it into Import to continue on any device.</div><textarea id="exp" style="width:100%;height:140px;margin:8px 0">${code}</textarea><button class="pri" data-a="copyexp">Copy</button>`); },
  copyexp() { const t = document.getElementById('exp'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(() => toast('Copied'), () => { document.execCommand && document.execCommand('copy'); toast('Copied'); }); },
  importui() { modal(`<div class="row"><h2 class="sp">Import save</h2><button class="sm" data-a="close">✕</button></div><textarea id="imp" style="width:100%;height:140px;margin:8px 0" placeholder="Paste save code"></textarea><button class="pri" data-a="doimport">Load</button>`); },
  doimport() { try { G = importCode(document.getElementById('imp').value); fixSave(G); closeModal(); VIEW = 'hq'; TAB = 'home'; autosave(); render(); toast('Loaded'); } catch (e) { toast('That code didn\'t work'); } },
  set(el) { G[el.dataset.v] = el.checked; autosave(); },
  setdiff(el) { G.difficulty = el.dataset.v; autosave(); render(); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a; if (!A[a]) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') return; // handled on change
  A[a](el);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-a]'); if (el && el.tagName === 'INPUT' && el.type === 'checkbox' && A[el.dataset.a]) A[el.dataset.a](el); });
