// ===================== PIT LOSS, RADIO LINES =====================
// What a stop costs, and the radio lines every car produces.

function t2PitLoss() { const p = simC('pitLoss') * (WK.track.pit || 21) / 21 + 2.6; return { g: p, sc: p * 0.55 + 1.2, vsc: p * 0.65 + 1 }; }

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
