// ===================== RACE CONTROL FEED, PENALTY TRACKER, RACE PACE, POSITION CHART =====================
// The boxes the live and telemetry screens share, and the session clock and race control messages behind them.
// (They come from the retired "Pit Wall" telemetry design.)
const P3F = '"JetBrains Mono",ui-monospace,monospace';

// ---------- clock: session time → wall-clock time in the viewer's own timezone ----------
// the session clock counts up from 00:00:00 (a weekend split into several race sessions carries on from where the last one stopped)
const p3P2 = n => String(n).padStart(2, '0');
const p3HM = d => { const s = Math.floor(Math.max(0, d.getTime()) / 1000); return p3P2(Math.floor(s / 3600)) + ':' + p3P2(Math.floor(s / 60) % 60); };
const p3HMS = d => { const s = Math.floor(Math.max(0, d.getTime()) / 1000); return p3P2(Math.floor(s / 3600)) + ':' + p3P2(Math.floor(s / 60) % 60) + ':' + p3P2(s % 60); };
const p3Wall = (kind, S, t) => new Date((((S && S.tOff) || 0) + Math.max(0, t || 0)) * 1000);

// ---------- race control (built from the session's own messages, plus stewards' work) ----------
const p3Num = c => c.d.num || '';
const p3Car = c => `CAR ${p3Num(c)} (${c.d.code})`;
function p3RC(S, tag, txt, pen) {
  const L = S.p3rc || (S.p3rc = []);
  L.unshift({ t: S.t, lap: S.leaderLap != null ? Math.min(S.laps || 999, S.leaderLap + (S.chequered ? 0 : 1)) : null, tag, txt, pen });
  if (L.length > 300) L.length = 300;
}
const p3By = (S, code) => S.cars.find(c => c.d.code === code);
const P3_TURN = S => { const n = dkTurns(S.track) || 12; return 1 + Math.floor(Math.random() * n); };
function p3OnMsg(S, s, race) {
  if (race) {
    { const m = s.match(/^🚦\[(\w+)\]\s*(.*)$/u); if (m) return p3RC(S, m[1], m[2]); }
    if (/^Lights out/.test(s.replace(/^\S+\s/, '')) || /Lights out/.test(s)) return S.started ? p3RC(S, 'GRN', 'GREEN LIGHT — RACE START') : undefined;   // the race object's own opening line comes before the lights
    if (/SAFETY CAR deployed/.test(s)) return p3RC(S, 'SC', 'SAFETY CAR DEPLOYED');
    if (/VIRTUAL SAFETY CAR/.test(s)) return p3RC(S, 'VSC', 'VIRTUAL SAFETY CAR DEPLOYED');
    if (/Safety car in/i.test(s)) { p3RC(S, 'SC', 'SAFETY CAR IN THIS LAP'); return p3RC(S, 'GRN', 'TRACK CLEAR — GREEN FLAG'); }
    if (/VSC ending/.test(s)) { p3RC(S, 'VSC', 'VIRTUAL SAFETY CAR ENDING'); return p3RC(S, 'GRN', 'TRACK CLEAR — GREEN FLAG'); }
    if (/RED FLAG/.test(s)) { S.p3susp = { t: S.t }; return p3RC(S, 'RED', /standing water/.test(s) ? 'RED FLAG — RACE SUSPENDED (WEATHER)' : 'RED FLAG — RACE SUSPENDED'); }
    if (/^🕒/u.test(s) && S.red) return p3RC(S, 'RED', 'RACE SUSPENDED — RESUMPTION TIME TO BE CONFIRMED (AT LEAST 10 MINUTES\' NOTICE)');
    if (/^⏱/u.test(s)) return p3RC(S, 'CHQ', s.replace(/^⏱\s*/u, '').toUpperCase());
    if (/Race restarted/.test(s)) { S.p3susp = null; return p3RC(S, 'GRN', 'RACE RESUMED — STANDING START'); }
    if (/Race resumed behind the Safety Car/.test(s)) { S.p3susp = null; return p3RC(S, 'SC', 'RACE RESUMED BEHIND THE SAFETY CAR — ROLLING START'); }
    if (/wins!|^🏁 Chequered flag/u.test(s)) return p3RC(S, 'CHQ', 'CHEQUERED FLAG');
    if (/Yellow flags/.test(s)) return p3RC(S, 'YEL', `DOUBLE YELLOW IN TRACK SECTOR ${1 + Math.floor(Math.random() * 3)}`);
    let m = s.match(/❌ (\w+) out: (.*)$/u);
    if (m) { const c = p3By(S, m[1]); if (c) { if (/crash|collid|contact|wall|accident|spun|spin/i.test(m[2])) S.p3med = { until: S.t + 90, dist: c.dist }; p3RC(S, 'YEL', `${p3Car(c)} STOPPED — ${m[2].toUpperCase()}`); } return; }
    m = s.match(/(?:Contact between|💥) (\w+) and (\w+)|(\w+) and (\w+) (?:collide|touch)/u);
    if (m && /contact|collide|touch/i.test(s)) {
      const a = p3By(S, m[1] || m[3]), b = p3By(S, m[2] || m[4]); if (!a || !b) return;
      if (/both out|is out/.test(s)) S.p3med = { until: S.t + 90, dist: a.dist };
      const why = 'CAUSING A COLLISION';
      p3RC(S, 'STW', `INCIDENT INVOLVING ${p3Car(a)} AND ${p3Car(b)} NOTED — ${why}`, { c: a, why, tag: 'NOTED', cls: 'inv' });
      (S.p3inv = S.p3inv || []).push({ c: a, other: b, why, at: S.t + rnd(70, 240), stage: 0, t0: S.t, turn: P3_TURN(S) });
      return;
    }
    m = s.match(/⚖️ (\w+): \+(\d+)s/u);
    if (m) { const c = p3By(S, m[1]); if (c) stwDec(S, { c, why: 'TYRE REGULATIONS', what: 'TYRE' }, +m[2]); if (c) p3RC(S, 'STW', `FIA STEWARDS: ${m[2]} SECOND TIME PENALTY FOR ${p3Car(c)} — TYRE REGULATIONS`, { c, why: 'Did not use two dry compounds', tag: '+' + m[2] + 's', cls: 'pen' }); return; }
    if (/medical centre/.test(s)) { const c = p3By(S, (s.match(/🚑 (\w+)/u) || [])[1]); if (c) S.p3med = { until: S.t + 120, dist: c.dist }; return; }
    return;
  }
  // qualifying
  if (/under way/.test(s)) return p3RC(S, 'GRN', 'GREEN LIGHT — PIT EXIT OPEN');
  if (/Chequered flag/.test(s)) return p3RC(S, 'CHQ', 'CHEQUERED FLAG');
  if (/RED FLAG/.test(s)) { S.p3susp = { t: S.t, until: S.rf ? S.rf.until : S.t + 600 }; return p3RC(S, 'RED', `RED FLAG — SESSION SUSPENDED`); }
  if (/^🕒/u.test(s) && S.rf) return p3RC(S, 'RED', `SESSION SUSPENDED — RESUMPTION TIME ${p3HMS(p3Wall('quali', S, S.rf.until))}`);
  if (/^⛔/u.test(s)) { const c = S.cars.find(c => s.includes(c.d.name)); if (c) return p3RC(S, 'STW', `${p3Car(c)} ELIMINATED${/retirement/.test(s) ? ' — RETIREMENT COUNTS AS ELIMINATION' : /caught by (\w+)/.test(s) ? ' — CAUGHT BY ' + s.match(/caught by (\w+)/)[1] : /nobody caught/.test(s) ? ' — SLOWEST AVERAGE LAP (NOBODY CAUGHT)' : ''}`); }
}
// stewards: investigations become decisions a few minutes later
function p3Stewards(S) {
  (S.p3inv || []).forEach(v => {
    if (v.done || S.t < v.at) return;
    if (v.stage === 0) { v.stage = 1; v.at = S.t + rnd(60, 200); stwInv(S, v); p3RC(S, 'STW', `${v.what || 'INCIDENT'} INVOLVING ${p3Car(v.c)}${v.other ? ' AND ' + p3Car(v.other) : ''} UNDER INVESTIGATION — ${v.why}`, { c: v.c, why: v.why, tag: 'INV', cls: 'inv' }); return; }
    v.done = true;
    const fd = fiaDecide(S, v); if (fd && fd.handled) return; // FIA rulebook: drive-through, stop-and-go, reprimands
    let r = Math.random(); r = e16InvR(S, v, r);
    let sec = fd ? fd.sec : v.fixed != null ? v.fixed : r < 0.5 ? 0 : r < 0.88 ? 5 : 10;
    if (sec > 0) sec = e51Guide(S, v, sec); // once they decide to penalise, the guidelines set the size
    sec = e16InvSec(S, v, sec); sec = e18Prec(S, v, sec);
    stwDec(S, v, !sec || v.c.out ? 0 : sec);
    if (!sec || v.c.out) { p3RC(S, 'STW', `FIA STEWARDS: ${v.what || 'INCIDENT'} INVOLVING ${p3Car(v.c)} REVIEWED — NO FURTHER ACTION`, { c: v.c, why: v.why, tag: 'NFA', cls: 'nfa' }); return; }
    v.c.penalty = (v.c.penalty || 0) + sec; v.c.penWhy = v.why.charAt(0) + v.why.slice(1).toLowerCase();
    p3RC(S, 'STW', `FIA STEWARDS: ${sec} SECOND TIME PENALTY FOR ${p3Car(v.c)} — ${v.why}`, { c: v.c, why: v.why, tag: '+' + sec + 's', cls: 'pen' });
  });
}
hxChain('raceInit', race => {
  race.p3rc = []; race.p3inv = []; race.p3fl = null; race.p3blu = {};
  const m0 = race.msg; race.msg = function (s, imp) { const r = m0.call(this, s, imp); try { p3OnMsg(this, s, true); } catch (e) { } return r; };
  if (!race.sprint && WK && WK.penalties) WK.penalties.forEach(p => { const c = race.cars.find(c => c.d.code === p.code); if (c) p3RC(race, 'STW', `FIA STEWARDS: ${p.n} PLACE GRID PENALTY FOR ${p3Car(c)} — ${String(p.why).toUpperCase()}`, { c, why: String(p.why), tag: '+' + p.n + ' GRID', cls: 'pen' }); });
  race.cars.forEach(c => { c.p3tl = 0; c.p3del = new Set(); c.p3v = [0, 0, 0]; });
});
// track limits: lap time deleted, then the black-and-white flag, then a 5 s penalty
hxChain('onLap', (race, c, n) => {
  if (n < 2 || race.sc || race.vsc || race.red || c.out || c.finished) return;
  const lt = c.cross[n] - c.cross[n - 1];
  if (Math.random() < 0.007 * (xh('tlMul', race, c) || 1)) {
    c.p3tl = (c.p3tl || 0) + 1; const turn = P3_TURN(race);
    const best = race.fastest && race.fastest.c === c && race.fastest.t === lt;
    if (!best) (c.p3del = c.p3del || new Set()).add(n);
    const why = `TRACK LIMITS AT TURN ${turn}`;
    if (!best) stwTL(race, c, turn, fmtTime(lt));
    if (c.p3tl < 3) p3RC(race, 'STW', `${p3Car(c)} TIME ${fmtTime(lt)} DELETED — ${why} AT ${p3HMS(p3Wall('race', race, race.t))}`, { c, why: `Track limits T${turn} · lap ${n} deleted`, tag: 'WARN', cls: 'warn' });
    else if (c.p3tl === 3) p3RC(race, 'STW', `BLACK AND WHITE FLAG FOR ${p3Car(c)} — TRACK LIMITS`, { c, why: 'Track limits · black and white flag', tag: 'WARN', cls: 'warn' });
    else if (c.p3tl === 4) {
      const sec = e51Guide(race, { c, why: 'TRACK LIMITS', what: 'TL' }, 5);
      if (!sec) p3RC(race, 'STW', `FIA STEWARDS: TRACK LIMITS OF ${p3Car(c)} REVIEWED — NO FURTHER ACTION`, { c, why: 'Track limits (4th offence)', tag: 'NFA', cls: 'nfa' });
      else { c.penalty = (c.penalty || 0) + sec; c.penWhy = 'Track limits'; stwDec(race, { c, why: 'TRACK LIMITS', what: 'TL' }, sec); p3RC(race, 'STW', `FIA STEWARDS: ${sec} SECOND TIME PENALTY FOR ${p3Car(c)} — TRACK LIMITS`, { c, why: 'Track limits (4th offence)', tag: '+' + sec + 's', cls: 'pen' }); }
    }
  }
});
// unsafe releases from the pit box
hxChain('onPit', (race, c) => {
  if (Math.random() < 0.015) {
    const why = 'UNSAFE RELEASE';
    p3RC(race, 'STW', `${p3Car(c)} — UNSAFE RELEASE NOTED`, { c, why, tag: 'NOTED', cls: 'inv' });
    race.p3inv.push({ c, why, what: 'UNSAFE RELEASE', at: race.t + rnd(60, 150), stage: 0, t0: race.t, fixed: Math.random() < 0.6 ? 5 : 0 });
  }
});
hxChain('onStep', race => {
  if (!race.p3rc) return;
  p3Stewards(race);
  if (WK && race === RACE) try { p3Sample('race', race); } catch (e) { }
  // fastest lap
  if (race.fastest && race.leaderLap > 1 && (!race.p3fl || race.p3fl.t !== race.fastest.t)) {
    const c = race.fastest.c, lap = dkLapTimes(c).findIndex(x => Math.abs(x - race.fastest.t) < 1e-6) + 1;
    race.p3fl = { t: race.fastest.t, c, lap }; p3RC(race, 'FL', `FASTEST LAP — ${p3Car(c)} ${fmtTime(race.fastest.t)} ON LAP ${lap || c.laps}`);
  }
  // blue flags: a car about to be lapped
  if (!race.started || race.sc || race.vsc || race.red || ((race._p3b = (race._p3b || 0) + 1) % 8)) return;
  const L = race.L, run = race.cars.filter(c => !c.out && !c.finished && !(c.pitT > 0));
  run.forEach(a => run.forEach(b => {
    const d = a.dist - b.dist; if (d < L - 160 || d > L - 20) return;
    const k = b.d.id; if (race.p3blu[k] != null && b.laps - race.p3blu[k] < 3) return; race.p3blu[k] = b.laps;
    p3RC(race, 'BLU', `WAVED BLUE FLAG FOR ${p3Car(b)} TIMED AT ${p3HMS(p3Wall('race', race, race.t))}`);
  }));
});
// qualifying: track limits delete the lap, red flags and green lights go to race control
const _p3ld = QualiLive.prototype.lapDone;
QualiLive.prototype.lapDone = function (c, lt) {
  if (Math.random() < (this.h2h ? 0.01 : 0.035) && this.t > 30) { // Head To Head: two cars alone on track, fewer offs
    c.last = lt; c.laps++; (c.p3del = c.p3del || new Set()).add(c.laps);
    const turn = P3_TURN(this), why = `TRACK LIMITS AT TURN ${turn}`; stwTL(this, c, turn, fmtTime(lt));
    p3RC(this, 'STW', `${p3Car(c)} TIME ${fmtTime(lt)} DELETED — ${why} AT ${p3HMS(p3Wall('quali', this, this.t))}`, { c, why: `Track limits T${turn} · lap deleted`, tag: 'LAP DEL', cls: 'warn' });
    this.msg(`🚫 ${c.d.code}: lap time deleted (track limits)`, c.fav || c.player); return;
  }
  return _p3ld.call(this, c, lt);
};
const _p3qs = QualiLive.prototype.step;
QualiLive.prototype.step = function () { const r = _p3qs.apply(this, arguments); try { if (WK && this.cars) { p3QCollect(this); p3Sample('quali', this); } } catch (e) { } return r; };
function p3QCollect(S) {
  if (!(S.p3seen instanceof WeakSet)) {   // a session restored from a save comes back with a plain object here: treat its old log as already seen
    const had = !!S.p3seen; S.p3seen = new WeakSet(); if (had) (S.log || []).forEach(l => { if (l && typeof l === 'object') S.p3seen.add(l); });
  }
  for (let i = S.log.length - 1; i >= 0; i--) { const l = S.log[i]; if (S.p3seen.has(l)) continue; S.p3seen.add(l); const t0 = S.t; S.t = l.t; try { p3OnMsg(S, l.s, false); } finally { S.t = t0; } }
  if (S.p3susp && S.p3susp.until && S.t >= S.p3susp.until) { S.p3susp = null; p3RC(S, 'GRN', 'SESSION RESUMED — PIT EXIT OPEN'); }
}

// ---------- per-session samples: weather every minute, speed traps ----------
function p3Traps(track) {
  const g = dkProf(track); if (g._p3t) return g._p3t;
  const best = (a, b) => { let f = a, v = 0; for (let x = a; x <= b; x += 0.004) { const p = dkPAt(track, x); if (p > v) { v = p; f = x; } } return f; };
  return (g._p3t = [best(0.04, 0.32), best(0.36, 0.64), best(0.0, 0.999)]);
}
function p3Sample(kind, S) {
  const race = kind === 'race', t = race ? RACE.t : S.t, W = S.p3wx || (S.p3wx = []);
  if (!W.length || t - W[W.length - 1].t >= 60) {
    const env = dkEnv(S.wet || 0, t / 3000), r = seeded(WK.track.id + G.year + WK.round);
    const hum = Math.round(Math.min(98, 35 + r() * 30 + (S.wet || 0) * 45 + Math.sin(t / 900) * 3));
    const pres = (WK.track.alt ? 1013 - WK.track.alt / 8.3 : 1013 - r() * 25) - (S.wet || 0) * 6 + Math.sin(t / 1300) * 0.6;
    const falling = race ? (RACE.wetTarget || 0) > 0.05 : (S.wet || 0) > 0.25;
    W.push({ t, air: env.air, track: env.track, hum, pres, wind: env.wind / 3.6, dir: env.dir, rain: falling ? env.rain : 0, wet: S.wet || 0, falling });
    if (W.length > 12) W.shift();
  }
  // speed traps (km/h): I1, I2 and the speed trap
  const T = p3Traps(S.track || WK.track);
  S.cars.forEach(c => {
    if (c.out) return; let f, lapT;
    if (race) { if (!RACE.started || c.finished || c.pitT > 0 || c.outLap || RACE.sc || RACE.vsc) { c._p3f = null; return; } f = ((c.dist % RACE.L) + RACE.L) % RACE.L / RACE.L; lapT = c.curLT; }
    else { const r = c.phase === 'flying' && dkQRun(S, c); if (!r) { c._p3f = null; return; } f = c.frac; lapT = r.fly; }
    const p = c._p3f; c._p3f = f; if (p == null || !lapT) return;
    T.forEach((x, k) => { if (p < x && f >= x || (p > f && (x > p || x <= f))) {
      const v = (S.track || WK.track).km * 3600 / lapT * dkPAt(S.track || WK.track, x) * (1 + (seeded(c.d.id + ':' + k + ':' + (c.laps || 0))() - 0.5) * 0.012) * (k === 2 ? 1.03 : 1) * (1 + (seeded('trap' + c.t.id + k)() - 0.5) * 0.035);
      c.p3v = c.p3v || [0, 0, 0]; if (v > c.p3v[k]) c.p3v[k] = v; } });
  });
}

// ---------- shared pieces ----------
const p3Clk = s => { s = Math.max(0, s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.floor(s % 60); return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const p3Sig = d => (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(3);

// ---------- penalty tracker + race control ----------
function p3Pen(S) {
  const L = (S.p3rc || []).filter(e => e.pen);
  if (!L.length) return '<div class="p3empty">No stewards\' decisions, warnings or investigations</div>';
  return L.slice(0, 60).map(e => `<div class="p3pr"><span class="p3pc">${esc(e.pen.c.d.code)} · #${p3Num(e.pen.c)}</span><span class="p3pw">${esc(e.pen.why)}</span><span class="p3tag ${e.pen.cls}">${esc(e.pen.tag)}</span></div>`).join('');
}
const P3_TAGC = { GRN: 'grn', YEL: 'yel', SC: 'yel', VSC: 'yel', RED: 'red', CHQ: 'chq', BLU: 'blu', STW: 'stw', FL: 'fl' };
function p3Feed(kind, S) {
  const L = S.p3rc || []; if (!L.length) return '<div class="p3empty">No messages yet</div>';
  return L.slice(0, 120).map(e => `<div class="p3rcr"><span class="p3rt">${p3HMS(p3Wall(kind, S, e.t))}</span><span class="p3tag ${P3_TAGC[e.tag] || ''}">${e.tag}</span>${kind === 'race' && e.lap ? `<span class="dk-mut p3rl">L${e.lap}</span>` : ''}<span class="p3rx">${esc(e.txt)}</span></div>`).join('');
}

// ---------- race pace grid ----------
const P3_PACE = [[-1.5, 'p0', '≥1.5s faster'], [-0.5, 'p1', '0.5–1.5s faster'], [0.5, 'p2', '±0.5s'], [1.0, 'p3', '0.5–1.0s slower'], [2.0, 'p4', '1.0–2.0s slower'], [Infinity, 'p5', '≥2.0s slower']];
function p3Pace(ord) {
  const lead = RACE.leaderLap, key = lead + ':' + ord.map(c => c.d.id + c.laps + (c.out ? 'x' : '')).join('') + ':' + (RACE.fastest ? RACE.fastest.t : '');
  if (DK.p3pk === key && DK.p3ph) return DK.p3ph;
  const N = RACE.laps, pitL = new Map(), meds = [];
  ord.forEach(c => { const s = new Set(); (c.stints || []).slice(1).forEach(st => { s.add(st.from); s.add(st.from + 1); }); pitL.set(c, s); });
  const lt = (c, n) => c.cross[n] != null && c.cross[n - 1] != null ? c.cross[n] - c.cross[n - 1] : null;
  for (let n = 1; n <= Math.min(N, lead + 1); n++) { const v = ord.map(c => pitL.get(c).has(n) || (c.p3del && c.p3del.has(n)) ? null : lt(c, n)).filter(x => x != null).sort((a, b) => a - b); meds[n] = v.length ? v[Math.floor(v.length / 2)] : null; }
  const fl = RACE.fastest;
  const rows = ord.map((c, i) => {
    let cells = ''; const stop = new Set(); if (c.player && !c.out && c.e11 && c.e11.plans) { const p = c.e11.plans.find(x => x.k === (c.e11.choice || 'A')); if (p) (p.at || []).forEach(a => { stop.add(a); }); }
    for (let n = 1; n <= N; n++) {
      const t = lt(c, n), now = !c.out && !c.finished && n === c.laps + 1;
      if (t == null) { cells += `<i class="${now ? 'cur' : n > lead + 1 || c.out || c.finished ? 'fut' : 'nil'}${!now && stop.has(n) ? ' pp' : ''}"></i>`; continue; }
      if (pitL.get(c).has(n) || (c.p3del && c.p3del.has(n))) { cells += `<i class="pit" title="L${n} ${pitL.get(c).has(n) ? 'pit' : 'deleted'} ${fmtTime(t)}"></i>`; continue; }
      const d = meds[n] != null ? t - meds[n] : 0, cls = P3_PACE.find(([x]) => d < x)[1], sb = fl && fl.c === c && Math.abs(fl.t - t) < 1e-6;
      cells += `<i class="${cls}${sb ? ' sb' : ''}" title="L${n} ${fmtTime(t)} (${p3Sig(d).replace('.000', '.0')}s vs median)"></i>`;
    }
    return `<div class="p3pr2 ${c.out ? 'gone' : ''}"><span class="p3pn ${c.player || c.fav ? 'me' : ''}">${i + 1}</span><span class="s5cd" style="--tc:${c.t.color};--ti:${dkInk(c.t.color)}">${esc(c.d.code)}</span><span class="p3sq" style="--n:${N}">${cells}</span></div>`;
  }).join('');
  const ticks = [...Array(N)].map((_, k) => `<span>${(k + 1) % 5 === 0 || k === 0 ? 'L' + (k + 1) : ''}</span>`).join('');
  const leg = P3_PACE.map(([, c, l]) => `<span><i class="${c}"></i>${l}</span>`).join('') + '<span><i class="pit"></i>Pit / invalid</span>' + (ord.some(c => c.player) ? '<span><i class="fut pp"></i>Your planned stop</span>' : '') + '<span><i class="p2 sb"></i>Session best</span><span><i class="cur"></i>Current lap</span>';
  DK.p3pk = key;
  return (DK.p3ph = `<div class="p3leg2">${leg}</div><div class="p3paceg"><div class="p3pr2 p3ax"><span class="p3pn"></span><span class="s5cd"></span><span class="p3sq" style="--n:${N}">${ticks}</span></div>${rows}</div>`);
}

// ---------- position chart ----------
function p3PosChart(ord) {
  const key = RACE.leaderLap + ':' + RACE.cars.reduce((s, c) => s + c.cross.length + (c.out ? 100 : 0), 0);
  if (DK.p3ck === key && DK.p3cs) return DK.p3cs;
  const cars = RACE.cars, N = cars.length, maxL = RACE.laps, done = Math.min(maxL, RACE.leaderLap);
  const W = 1000, rowH = 18, H = N * rowH + 30, pl = 26, pr = 60, x = n => pl + n / Math.max(1, maxL) * (W - pl - pr), y = p => 10 + (p - 0.5) * rowH;
  const pos = new Map(cars.map(c => [c, []]));
  cars.slice().sort((a, b) => (a.grid || 99) - (b.grid || 99)).forEach((c, i) => pos.get(c)[0] = i + 1);
  for (let n = 1; n <= done; n++) { cars.filter(c => c.cross[n] != null).sort((a, b) => a.cross[n] - b.cross[n]).forEach((c, i) => pos.get(c)[n] = i + 1); }
  const mates = {}; let grid = '';
  for (let n = 0; n <= maxL; n += 5) grid += `<line x1="${x(n)}" x2="${x(n)}" y1="6" y2="${H - 20}" stroke="#1C2330"/><text x="${x(n)}" y="${H - 6}" fill="#8B949E" font-size="11" text-anchor="middle">L${n || 1}</text>`;
  for (let p = 1; p <= N; p++) grid += `<text x="${pl - 6}" y="${y(p) + 4}" fill="#8B949E" font-size="10" text-anchor="end">${p}</text>`;
  const lines = cars.map(c => {
    const P = pos.get(c), pts = []; P.forEach((p, n) => { if (p != null) pts.push(`${x(n).toFixed(1)},${y(p).toFixed(1)}`); });
    const mi = mates[c.t.id] = (mates[c.t.id] || 0) + 1;
    const lastN = P.length - 1, lp = P[lastN];
    const hi = c.player || c.fav;
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${c.t.color}" stroke-width="${hi ? 3 : 1.6}" ${mi > 1 ? 'stroke-dasharray="5 3"' : ''} opacity="${c.out ? 0.45 : 1}"/>`
      + (lp != null ? `<circle cx="${x(lastN)}" cy="${y(lp)}" r="2.6" fill="${c.t.color}"/><text x="${x(lastN) + 6}" y="${y(lp) + 4}" font-size="11" font-weight="700" fill="${c.out ? '#8B949E' : '#E4E7EC'}">${esc(c.d.code)}</text>` : '');
  }).join('');
  DK.p3ck = key;
  return (DK.p3cs = `<svg class="p3svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet" font-family='${P3F}'>${grid}${lines}</svg>`);
}

