// ===================================================================
// CHEQUERED DECADES EXPANSION — screens & controls
// ===================================================================
const TAB_NAMES = { home: 'Home', calendar: 'Calendar', standings: 'Standings', car: 'Car', team: 'Team', drivers: 'Drivers', finance: 'Business', stats: 'Stats', story: 'Storylines', menu: 'Menu' };
function hqTabs() { return G.spectator ? ['home', 'calendar', 'standings', 'drivers', 'story', 'stats', 'menu'] : ['home', 'calendar', 'standings', 'car', 'team', 'drivers', 'finance', 'stats', 'story', 'menu']; }
let CAM = { mode: null, x: 0, y: 0, z: 1 }, REPLAY = null;

const dname = id => G.drivers[id] ? G.drivers[id].name : id;

// ---------- weekend: tyre sets ----------
const _startWeekendBase = startWeekend;
startWeekend = function () { _startWeekendBase(); if (WK && WK.sets === undefined) { initSets(WK); render(); } };
// ---------- race view: camera and replays ----------
// the replay viewer draws with a camera
function drawRace() {
  const cv = document.getElementById('cv'); if (!cv || !RACE) return;
  const ctx = cv.getContext('2d'); const { _w: w, _h: h, _dpr: dpr } = cv;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const g = trackGeometry(RACE.track); const s = Math.min(w, h) - 60; const ox = (w - s) / 2, oy = (h - s) / 2 + 8;
  const L = RACE.L; const frame = REPLAY ? replayFrame() : null;
  const posOf = (c, i) => { let dist = frame ? frame.d[RACE.cars.indexOf(c)] : (c.pitT > 0 ? c.dist - 1e9 : c.dist); if (dist == null) return null; const inPit = dist < -1e8; if (inPit) dist += 1e9;
    let frac = (!frame && c.finished) ? 0.002 * i : (RACE.started || frame ? dist : dist * 2.6) / L; const p = pointAt(g, frac); let x = ox + p[0] * s, y = oy + p[1] * s;
    if (!RACE.started && !frame) { const n = p[2] + Math.PI / 2, side = (c.grid % 2 ? -1 : 1) * 5; x += Math.cos(n) * side; y += Math.sin(n) * side; }
    if (inPit) { const n = p[2] + Math.PI / 2; x += Math.cos(n) * 16; y += Math.sin(n) * 16; } return [x, y]; };
  // camera target
  let tz = 1, tx = w / 2, ty = h / 2;
  const ord = RACE.order();
  if (CAM.mode !== 'track') {
    let focus = null;
    if (CAM.mode === 'director') { const b = topBattle(RACE, 12); focus = b ? [b.a, b.b] : [ord[0]]; tz = 2.3; }
    else { const c = RACE.cars.find(x => x.fav) || RACE.cars.find(x => x.player) || ord[0]; focus = [c]; tz = 3; }
    if (frame) { const m = String(REPLAY.clip.label || '').match(/\b[A-Z]{3}\b/g), at = c => frame.d[RACE.cars.indexOf(c)], run = RACE.cars.filter(c => at(c) != null), who = m && run.find(c => m.includes(c.d.code)); // a replay follows the car the clip is about, or the leader
      if (run.length) focus = [who || run.sort((a, b) => at(b) - at(a))[0]]; }
    const ps = focus.map(c => posOf(c, ord.indexOf(c))).filter(Boolean);
    if (ps.length) { tx = ps.reduce((a, p) => a + p[0], 0) / ps.length; ty = ps.reduce((a, p) => a + p[1], 0) / ps.length; }
  }
  const k = 0.12; CAM.x += (tx - CAM.x) * k; CAM.y += (ty - CAM.y) * k; CAM.z += (tz - CAM.z) * k;
  if (!CAM.x) { CAM.x = tx; CAM.y = ty; CAM.z = tz; }
  ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(CAM.z, CAM.z); ctx.translate(-CAM.x, -CAM.y);
  drawTrackBase(ctx, w, h, RACE.track, { wet: frame ? 0 : RACE.wet, yellow: !frame && (RACE.sc || RACE.vsc) });
  ctx.restore();
  const toScr = p => [(p[0] - CAM.x) * CAM.z + w / 2, (p[1] - CAM.y) * CAM.z + h / 2];
  const labelSet = new Set();
  if (CAM.mode === 'director') { const b = topBattle(RACE, 12); if (b) { labelSet.add(b.a); labelSet.add(b.b); } }
  for (let i = ord.length - 1; i >= 0; i--) { const c = ord[i]; if (c.out && !frame) continue; const p = posOf(c, i); if (!p) continue; const q = toScr(p);
    if (q[0] < -20 || q[1] < -20 || q[0] > w + 20 || q[1] > h + 20) continue;
    const lab = (RACE.started || frame) && (CAM.mode === 'track' ? i < 3 : CAM.mode === 'director' ? labelSet.has(c) : true);
    drawCar(ctx, q[0], q[1], c, lab, false); }
}
function replayFrame() {
  const R = REPLAY; const fr = R.clip.frames; if (!fr.length) return null;
  const el = (performance.now() - R.start) / 1000 * 4; const t = fr[0].t + el;
  if (t >= fr[fr.length - 1].t) { stopReplay(); return null; }
  let i = 0; while (i < fr.length - 2 && fr[i + 1].t < t) i++;
  const a = fr[i], b = fr[i + 1] || a; const f = (t - a.t) / Math.max(0.001, b.t - a.t);
  return { d: a.d.map((v, j) => v == null || b.d[j] == null ? v : v + (b.d[j] - v) * f) };
}
function stopReplay() { REPLAY = null; PAUSED = !!(window._wasPaused); const rb = document.getElementById('replaybadge'); if (rb) rb.innerHTML = ''; }

// after each tick: the desk page, and the engine sound of the followed driver (spectator) or my lead car
function updateRaceUI() {
  if (!RACE) return;
  const focus = RACE.cars.find(x => x.fav) || (G.player ? RACE.cars.find(x => x.player && !x.out) : null);
  if (RACE.started && !PAUSED && !RACE.done && focus) SND.engine(1, onboardSpeed(focus) / 340); else SND.stopEngine();
}
function onboardSpeed(c) {
  if (c.out || c.finished) return 0; if (c.pitT > 0) return 80;
  const g = trackGeometry(RACE.track); const f = (c.dist / RACE.L) % 1; const d = 0.004;
  const a1 = pointAt(g, f - d)[2], a2 = pointAt(g, f + d)[2]; let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2 * Math.PI - da;
  const vmax = 335 * eraSpeed(G.year), vmin = 85;
  let v = vmax - (vmax - vmin) * clamp(da * 4.2, 0, 1);
  if (RACE.sc) v = Math.min(v, 170); if (RACE.vsc) v = Math.min(v, 200); if (!RACE.started) v = 0;
  return Math.round(v);
}
// ---------- a new game ----------
const _newGameBase = newGame;
newGame = function (opts) {
  const G2 = _newGameBase(opts);
  if (opts.customTeam) {
    const c = opts.customTeam; const id = 'myteam';
    G2.teams[id] = { id, name: c.name, full: c.name + ' F1 Team', color: c.color, engine: c.engine, works: false, aero: 74, chassis: 74, rel: 78, money: 120, sponsor: 5, dev: 1, pts: 0, spent: 0, drivers: [] };
    G2.player = id;
    const fa = Object.values(G2.drivers).filter(d => !d.team).sort((a, b) => overall(b) - overall(a)).slice(0, 2);
    fa.forEach(d => { d.team = id; d.until = G2.year + 1; d.salary = askingSalary(d); });
    G2.news = []; news(G2, `🆕 ${c.name} joins the grid! ${fa.map(d => d.name).join(' and ')} will drive.`);
  }
  if (opts.whatIf) G2.whatIf = opts.whatIf;
  ensureXP(G2);
  return G2;
};
const _newTimelineBase = newTimelineGame;
newTimelineGame = function (opts) {
  PENDING_WHATIF = opts.whatIf || null;
  const real = _newTimelineBase(opts);
  PENDING_WHATIF = null;
  if (opts.whatIf) real.whatIf = opts.whatIf;
  if (!real.spectator && !real.teams[real.player]) real.player = Object.keys(real.teams)[0];
  ensureXP(real);
  return real;
};

// ---------- actions ----------
Object.assign(A, {
  xpjob(el) { G.player = el.dataset.v; G.xp.sacked = false; G.xp.board = null; xpNewSeasonBusiness(G, true); G.xp.sponsors = { offers: [], active: [] }; xpSponsorOffers(G); news(G, `🤝 You are the new team principal of ${G.teams[G.player].full}.`); autosave(); render(); },
  xpretire() { hofAdd({ y: G.year, team: G.teams[G.player].name, pos: G.xp.lastPos || 0, mode: G.timeline ? 'timeline' : 'modern', retired: true }); G.xp.sacked = false; toast('Career over — see you in the Hall of Fame'); try { localStorage.removeItem('f1mgr_save'); } catch (e) { } G = null; VIEW = 'title'; render(); },
  xppart(el) {
    const me = G.teams[G.player], s = RD_SIZES[el.dataset.size], part = XP_PARTS[el.dataset.p]; const fac = facLevel(G, 'factory');
    const cost = +(s.cost * (1 - 0.04 * (fac - 1))).toFixed(1), races = Math.max(1, s.races - Math.floor((fac - 1) / 2));
    if (G.projects.length >= 3 || me.spent + cost > capHard(G) || me.money < cost) return toast('Not possible right now');
    me.money -= cost; me.spent += cost; G.projects.push({ area: part.area, part: el.dataset.p, size: el.dataset.size, left: races });
    toast(`${s.name} ${part.name} project started`); autosave(); render();
  },
  xphire(el) { const X = G.xp; const s = X.staffMarket[+el.dataset.v]; if (!s) return; const old = X.staff[s.role]; G.teams[G.player].money -= old.salary * 0.5; X.staff[s.role] = s; X.staffMarket.splice(+el.dataset.v, 1); news(G, `👔 ${s.name} joins as ${XP_ROLES[s.role].name}.`); autosave(); render(); },
  xpfac(el) { const k = el.dataset.v, X = G.xp, me = G.teams[G.player]; const c = facCost(X.fac[k]); if (me.money < c || X.building.some(b => b.key === k)) return; me.money -= c; X.building.push({ key: k, left: 4 }); toast(`${XP_FAC[k].name} upgrade started`); autosave(); render(); },
  xpdrill() { const X = G.xp, me = G.teams[G.player]; me.money -= 0.4; X.staff.crew.rating = Math.min(60 + X.fac.crew * 8, X.staff.crew.rating + 1); X.drillRound = G.round; toast('Pit crew drilled: +1'); autosave(); render(); },
  xpacademy(el) { const X = G.xp; if (X.academy.length >= 2) return; X.academy.push(el.dataset.v); G.teams[G.player].money -= 1; news(G, `🎓 ${dname(el.dataset.v)} joins the ${G.teams[G.player].name} junior academy.`); autosave(); render(); },
  xprelease(el) { G.xp.academy = G.xp.academy.filter(id => id !== el.dataset.v); autosave(); render(); },
  xppromote(el) { G.xp.academy = G.xp.academy.filter(id => id !== el.dataset.v); TAB = 'drivers'; render(); openDriver(el.dataset.v); },
  xpsponsor(el) { const X = G.xp; const s = X.sponsors.offers[+el.dataset.v]; if (!s || X.sponsors.active.length >= 2) return; X.sponsors.active.push(s); X.sponsors.offers.splice(+el.dataset.v, 1); news(G, `🤝 ${s.name} signs a sponsorship deal with ${G.teams[G.player].name}.`); autosave(); render(); },
  xpnewpu(el) { const pr = puRules(G); const st = puState(G, el.dataset.v); st.units++; st.wear = 0; (WK.newPU = WK.newPU || {})[el.dataset.v] = true; if (st.units > pr.limit) { const e = WK.entries.find(x => x.d.id === el.dataset.v); applyGridPenalty(e, 10, 'new power unit'); } autosave(); render(); },
  xpradio(el) { radioAction(RACE, el.dataset.v, el.dataset.act); updateRaceUI(); },
  xporder(el) { if (el.dataset.v === 'swap') { const r = teamOrderSwap(RACE); if (r && r !== 'ok' && r !== 'ignored') toast(r); } else RACE.teamOrder = el.dataset.v; updateRaceUI(); },
  xpers(el) { const c = RACE.cars.find(x => x.d.id === el.dataset.d); if (c) { c.ers = el.dataset.v; c.curLT = RACE.lapTime(c, c.laps); } updateRaceUI(); },
  xpreplaypost(el) {
    const clip = RACE.highlights[+el.dataset.v]; if (!clip) return;
    modal(`<div class="row"><h2 class="sp">🎬 ${esc(clip.label)}</h2><button class="sm" data-a="xpreplayclose">✕</button></div><div class="cvbox"><canvas id="cv"></canvas><div class="replaybadge" id="replaybadge"><span>⟲ REPLAY</span></div></div>`);
    sizeCanvas(); REPLAY = { clip, start: performance.now() }; const loop = () => { if (!REPLAY || !document.getElementById('cv')) return; drawRace(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  },
  xpreplayclose() { REPLAY = null; closeModal(); },
  xpfamous(el) { SETUP.year = +el.dataset.v; SETUP.team = null; SETUP.follow = null; SETUP.whatIf = null; render(); },
  xpwhatif(el) { SETUP.whatIf = el.dataset.v || null; const w = WHATIFS.find(x => x.id === SETUP.whatIf); if (w) { SETUP.year = w.start; SETUP.team = null; SETUP.follow = null; } render(); },
  xpset(el) { G.xp.settings[el.dataset.v] = el.checked; applyAccessibility(G); if (el.dataset.v === 'sound' && el.checked) SND.unlock(); autosave(); },
  xpsetcam(el) { G.xp.settings.cam = el.dataset.v; CAM.mode = el.dataset.v; autosave(); render(); },
  xptext(el) { G.xp.settings.text = el.dataset.v; applyAccessibility(G); autosave(); render(); }
});
// wrap the start-game action so new options reach the game
const _startraceBase = A.startrace;
A.startrace = function (q) { if (WK && WK.stage === 'grid') puPreRace(G, WK); return _startraceBase(q); };
A.startgame = function () {
  if (SETUP.era === 'hist') {
    if (SETUP.mode !== 'spectator' && !SETUP.team) return;
    G = newTimelineGame({ year: SETUP.year, team: SETUP.team, spectator: SETUP.mode === 'spectator', follow: SETUP.mode === 'spectator' ? SETUP.follow : null, difficulty: SETUP.difficulty, whatIf: SETUP.whatIf });
    VIEW = 'hq'; TAB = 'home'; autosave(); render(); window.scrollTo(0, 0); return;
  }
  if (SETUP.cal.length < 3) return toast('Pick at least 3 races');
  G = newGame({ team: SETUP.team, difficulty: SETUP.difficulty, cal: SETUP.cal, sprints: SETUP.sprints.filter(id => SETUP.cal.includes(id)), spectator: SETUP.mode === 'spectator', follow: SETUP.mode === 'spectator' ? SETUP.follow : null });
  VIEW = 'hq'; TAB = 'home'; autosave(); render(); window.scrollTo(0, 0);
};
// inputs that aren't buttons
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'xpfocus') { G.xp.focus = +t.value; const v = document.getElementById('xpfocusv'); if (v) v.textContent = t.value + '%'; autosave(); }
  if (t.id === 'xpvol') { G.xp.settings.volume = +t.value / 100; autosave(); }
});
document.addEventListener('click', () => SND.unlock(), { once: false, capture: true });
