// ===================== TYRE STRATEGY BOX, TELEMETRY MAPS, RADIO LINES =====================
// Pit loss and the tyre strategy box, the radio lines every car produces, and the telemetry maps turned to fill their
// panel. (They come from the retired "Monitor" telemetry design.)

function t2PitLoss() { const p = simC('pitLoss') * (WK.track.pit || 21) / 21 + 2.6; return { g: p, sc: p * 0.55 + 1.2, vsc: p * 0.65 + 1 }; }

function t2Strat(kind, S, ord) {
  if (kind !== 'race') return `<div class="t2empty">${S.cars.filter(c => c.laps).map(c => `${esc(c.d.code)} ${c.laps}`).join(' · ') || 'No runs yet'}</div>`;
  const N = RACE.laps, now = Math.min(N, RACE.leaderLap + 1);
  return `<div class="t2st">${ord.map(c => { const st = c.stints || [{ tyre: c.tyre, from: 0 }], end = c.out ? c.dnfLap : Math.min(N, c.laps + 1);
    return `<div class="t2sr"><span class="t2stc" style="--tc:${c.t.color}">${esc(c.d.code)}</span><div class="t2sbar">${st.map((s, k) => { const to = st[k + 1] ? st[k + 1].from : end, w = Math.max(0, to - s.from);
      return w ? `<i class="t2seg t2ty-${s.tyre}" style="left:${s.from / N * 100}%;width:${w / N * 100}%">${w / N > 0.06 ? s.tyre : ''}</i>` : ''; }).join('')}</div></div>`; }).join('')}
    <div class="t2now" style="left:calc(46px + (100% - 46px) * ${now / N})"><span>L${now}</span></div></div>`;
}

// the red flag from the simulation settings shows on every flag panel
dkFlagState = (function (prev) { return function (kind) { if (kind === 'race' && RACE && RACE.red) return ['RED FLAG', 'red']; return prev.apply(this, arguments); }; })(dkFlagState);

// ---------- team radio for every car (the game only generates radio for your own team) ----------
// No screen shows these lines at the moment. They stay because they use the race's random numbers: without them every
// seeded race would run differently.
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
  const sq = threeD ? Math.cos(M3_TILT) : 1;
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
  const tele = cv && cv._w && DK.view === 'tele' && cv.id === 'tgps';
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
  if (DK.view !== 'tele') return prev.apply(this, arguments);
  DK.tmap3d = !DK.tmap3d; try { localStorage.setItem('pw_tmap3d', DK.tmap3d ? '1' : '0'); } catch (e) { }
  MAPF._bg = null; const b = document.getElementById('map3dbtn'); if (b) b.textContent = DK.tmap3d ? '2D map' : '3D map';
}; })(A.map3d);
