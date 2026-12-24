// ===================== TELEMETRY · DESIGN 3 ("Pit Wall") =====================
// Timing & session info, weather & rain alert, session bests, penalty tracker, track GPS + circuit block,
// race control feed, race pace grid, position chart and mini sector ranks.
const P3F = '"IBM Plex Mono",ui-monospace,monospace';

// ---------- clock: session time → wall-clock time in the viewer's own timezone ----------
const P3_TZ = { AU: 11, CN: 8, JP: 9, BH: 3, SA: 3, CA: -4, MC: 2, ES: 2, AT: 2, GB: 1, BE: 2, HU: 2, NL: 2, IT: 2, AZ: 4, SG: 8, MX: -6, BR: -3, QA: 3, AE: 4,
  TR: 3, MY: 8, DE: 2, PT: 1, RU: 3, KR: 9, IN: 5.5, FR: 2, ZA: 2, AR: -3, SE: 2, CH: 2, MA: 0, US: -5, VN: 7 };
const P3_TZID = { mia: -4, lvg: -8, wat: -4, phx: -7, det: -4, lbc: -7, cae: -7, riv: -8, seb: -5, ind: -5, dal: -5, usa: -5 };
function p3Off(t) { return P3_TZID[t.id] != null ? P3_TZID[t.id] : P3_TZ[String(t.cc || '').toUpperCase()] != null ? P3_TZ[String(t.cc).toUpperCase()] : 0; }
// day 0 = Friday … 2 = Sunday; minLocal = minutes after midnight, circuit local time
function p3At(day, minLocal, sec) {
  const d = docDay(WK, day); d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() + (minLocal - p3Off(WK.track) * 60) * 60000 + (sec || 0) * 1000);
}
// the session clock counts up from 00:00:00 (a weekend split into several race sessions carries on from where the last one stopped)
const p3P2 = n => String(n).padStart(2, '0');
const p3HM = d => { const s = Math.floor(Math.max(0, d.getTime()) / 1000); return p3P2(Math.floor(s / 3600)) + ':' + p3P2(Math.floor(s / 60) % 60); };
const p3HMS = d => { const s = Math.floor(Math.max(0, d.getTime()) / 1000); return p3P2(Math.floor(s / 3600)) + ':' + p3P2(Math.floor(s / 60) % 60) + ':' + p3P2(s % 60); };
const p3Day = d => d.toLocaleDateString([], { weekday: 'short' });
// when the session you are watching started (wall clock)
function p3Start(kind, S) {
  const sc = docSched(WK);
  if (kind === 'race') { const [d, m] = RACE.sprint ? sc.sprint : sc.race; return p3At(d, m); }
  const sq = WK.stage === 'squali', [d, m] = sq ? sc.sq : sc.q, part = +String(S.label || '').replace(/\D/g, '') || 1;
  const off = sq ? [0, 19, 36][part - 1] || 0 : [0, 25, 48][part - 1] || 0;
  return p3At(d, m + off);
}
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
const P3_TURN = S => { const n = (typeof dkTurns === 'function' ? dkTurns(S.track) : 12) || 12; return 1 + Math.floor(Math.random() * n); };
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
    if (/wins!/.test(s)) return p3RC(S, 'CHQ', 'CHEQUERED FLAG');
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
    if (m) { const c = p3By(S, m[1]); if (c && typeof stwDec === 'function') stwDec(S, { c, why: 'TYRE REGULATIONS', what: 'TYRE' }, +m[2]); if (c) p3RC(S, 'STW', `FIA STEWARDS: ${m[2]} SECOND TIME PENALTY FOR ${p3Car(c)} — TYRE REGULATIONS`, { c, why: 'Did not use two dry compounds', tag: '+' + m[2] + 's', cls: 'pen' }); return; }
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
    if (v.stage === 0) { v.stage = 1; v.at = S.t + rnd(60, 200); if (typeof stwInv === 'function') stwInv(S, v); p3RC(S, 'STW', `${v.what || 'INCIDENT'} INVOLVING ${p3Car(v.c)}${v.other ? ' AND ' + p3Car(v.other) : ''} UNDER INVESTIGATION — ${v.why}`, { c: v.c, why: v.why, tag: 'INV', cls: 'inv' }); return; }
    v.done = true;
    const fd = typeof fiaDecide === 'function' ? fiaDecide(S, v) : null; if (fd && fd.handled) return; // FIA rulebook: drive-through, stop-and-go, reprimands
    let r = Math.random(); if (typeof e16InvR === 'function') r = e16InvR(S, v, r);
    let sec = fd ? fd.sec : v.fixed != null ? v.fixed : r < 0.5 ? 0 : r < 0.88 ? 5 : 10; if (typeof e16InvSec === 'function') sec = e16InvSec(S, v, sec); if (typeof e18Prec === 'function') sec = e18Prec(S, v, sec);
    if (typeof stwDec === 'function') stwDec(S, v, !sec || v.c.out ? 0 : sec);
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
    if (!best && typeof stwTL === 'function') stwTL(race, c, turn, fmtTime(lt));
    if (c.p3tl < 3) p3RC(race, 'STW', `${p3Car(c)} TIME ${fmtTime(lt)} DELETED — ${why} AT ${p3HMS(p3Wall('race', race, race.t))}`, { c, why: `Track limits T${turn} · lap ${n} deleted`, tag: 'WARN', cls: 'warn' });
    else if (c.p3tl === 3) p3RC(race, 'STW', `BLACK AND WHITE FLAG FOR ${p3Car(c)} — TRACK LIMITS`, { c, why: 'Track limits · black and white flag', tag: 'WARN', cls: 'warn' });
    else if (c.p3tl === 4) { c.penalty = (c.penalty || 0) + 5; c.penWhy = 'Track limits'; if (typeof stwDec === 'function') stwDec(race, { c, why: 'TRACK LIMITS', what: 'TL' }, 5); p3RC(race, 'STW', `FIA STEWARDS: 5 SECOND TIME PENALTY FOR ${p3Car(c)} — TRACK LIMITS`, { c, why: 'Track limits (4th offence)', tag: '+5s', cls: 'pen' }); }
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
    const turn = P3_TURN(this), why = `TRACK LIMITS AT TURN ${turn}`; if (typeof stwTL === 'function') stwTL(this, c, turn, fmtTime(lt));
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
const p3Ty = ty => ty ? `<i class="p3ty p3ty-${ty}">${ty}</i>` : '<i class="dim">—</i>';
const p3Code = c => `<span class="p3drv"><i style="background:${c.t.color}"></i>${esc(c.d.code)}</span>`;
const p3Clk = s => { s = Math.max(0, s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.floor(s % 60); return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const p3Sig = d => (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(3);
function p3QTy(S, c) { return c.tyre || (S.wet > 0.65 ? 'W' : S.wet > 0.25 ? 'I' : 'S'); }

// ---------- page ----------
function deskTele3(kind) {
  const t = WK.track, race = kind === 'race', S = race ? RACE : curQS().live;
  const P = (id, title, extra = '', cls = '') => `<section class="p3p ${cls}" id="p3s-${id}"><div class="p3h"><b>${title}</b>${extra}</div><div class="p3b" id="p3-${id}"></div></section>`;
  // session tabs (FP… QUALI, RACE) in your own timezone
  const sc = docSched(WK), tabs = [];
  sc.fp.forEach((f, i) => tabs.push([WK.sprint ? 'FP1' : 'FP' + (i + 1), f[0], f[1], 'fp']));
  if (sc.sq) tabs.push(['SQ', sc.sq[0], sc.sq[1], 'squali']);
  if (sc.sprint) tabs.push(['SPRINT', sc.sprint[0], sc.sprint[1], 'sprint']);
  tabs.push(['QUALI', sc.q[0], sc.q[1], 'quali'], ['RACE', sc.race[0], sc.race[1], 'race']);
  const cur = race ? (RACE.sprint ? 'sprint' : 'race') : WK.stage, ci = cur === 'fp' ? Math.min(tabs.filter(x => x[3] === 'fp').length, WK.session) - 1 : tabs.findIndex(x => x[3] === cur);
  const tabH = tabs.map(([nm, d, m], i) => { const w = p3At(d, m); return `<span class="p3tab ${i === ci ? 'on' : i < ci ? 'past' : ''}"><b>${nm}</b><small>${p3Day(w)} ${w.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</small></span>`; }).join('');
  const rd = WK.round, prevT = rd > 0 && typeof roundTrack === 'function' ? roundTrack(G, rd - 1) : null;
  const prev = prevT ? `<span class="p3prev" title="Previous round">‹ R${rd} · ${esc(dkGpName(G, rd - 1, prevT).toUpperCase())}</span>` : '';
  return `<div class="dk p3" id="dk">
  <header class="p3top">
    <div class="p3brand"><b>PIT WALL</b><span class="p3chip" id="p3chip">LIVE</span></div>
    <div class="p3rnd">${prev}<b>R${rd + 1} · ${esc(dkGpName(G, rd, t).toUpperCase())}</b><span class="dk-mut">${G.year} · ${esc(t.name)}</span></div>
    <div class="p3tabs">${tabH}</div>
  </header>
  <div class="p3banner" id="p3banner"></div>
  <div class="p3grid ${race ? 'race' : 'quali'}">
    ${P('tim', 'Timing &amp; Session Info', '<span class="p3hx" id="p3sess"></span>', 'p3tim')}
    ${P('wx', 'Weather &amp; Rain Alert', '<span class="p3hx" id="p3wxs"></span>', 'p3wx')}
    ${P('sb', 'Session Bests', '', 'p3sb')}
    ${P('pen', 'Penalty Tracker', '<span class="p3hx dk-mut">Stewards · newest first</span>', 'p3pen')}
    <section class="p3p p3gps"><div class="p3h"><b>Track GPS</b><span class="p3hx dk-mut">Live positions</span></div><div class="p3b p3gpsb"><div class="p3cvw"><canvas id="p3map"></canvas></div><div class="p3circ" id="p3-circ"></div></div></section>
    ${P('rc', 'Race Control Feed', '<span class="p3hx dk-mut">Session time</span>', 'p3rc')}
    ${race ? P('pace', 'Race Pace', '<span class="p3hx dk-mut">Lap time vs the median of each lap</span>', 'p3pace') : ''}
    ${race ? P('pos', 'Position Chart', '', 'p3poc') : ''}
    ${P('ms', 'Mini Sector Ranks', '<span class="p3hx dk-mut">Personal best sectors</span>', 'p3ms')}
  </div>
  <div class="p3bar">
    <button data-a="dkview" data-v="live">‹ Broadcast</button>
    <span class="t2tabs"><button data-a="dkview" data-v="tele" data-force="1">Telemetry 1</button><button data-a="dkview" data-v="tele2">Monitor</button><b class="on">Pit Wall</b></span>
    <span class="dk-spd" id="rctl">${dkSpd()}</span>
    <b id="p3clk"></b><span class="dk-mut p3bm">${G.year} ${esc(t.short)} · ${race ? (RACE.sprint ? 'Sprint' : 'Race') : esc(S.label)}</span><kbd>T</kbd>
  </div></div>`;
}

// ---------- timing ----------
function p3Timing(kind, S, ord) {
  const race = kind === 'race', leader = ord[0], SB = S._bs || [];
  const n = ord.length, cut = !race && S.cut ? n - S.cut : 0, QS = race ? null : curQS(), stage = QS ? QS.stage : 0;
  const secCell = (c, i) => {
    let v, cur = false;
    if (race) { v = c._cs && c._cs[i] != null ? c._cs[i] : c._ls ? c._ls[i] : null; cur = !!(c._cs && c._cs[i] != null); }
    else { const r = c.phase === 'flying' && dkQRun(S, c); if (r) { r._sp = r._sp || dkSplit(S.track, r.fly, c.d.id + ':' + r.start.toFixed(1)); v = c.frac >= (i + 1) / 3 ? r._sp[i] : null; cur = true; } else v = c._ls ? c._ls[i] : null; }
    if (v == null) return '<td class="p3s dim">—</td>';
    const cls = SB[i] != null && Math.abs(v - SB[i]) < 1e-6 ? 'pu' : c._bs && Math.abs(v - c._bs[i]) < 1e-6 ? 'gr' : 'ye';
    return `<td class="p3s ${cls}${cur ? '' : ' old'}">${v.toFixed(3)}</td>`;
  };
  const fast = race ? RACE.fastest : S.best;
  const rows = ord.map((c, i) => {
    let gap, int, st, stc;
    if (race) {
      const down = c.finished ? leader.laps - c.laps : Math.floor((leader.dist - c.dist) / RACE.L);
      gap = c.out ? 'DNF' : i === 0 ? 'LEADER' : down >= 1 ? `+${down} LAP${down > 1 ? 'S' : ''}` : '+' + gapSeconds(c, leader).toFixed(3);
      const p = ord[i - 1]; int = i === 0 || c.out ? '—' : c.finished && p.finished ? (c.laps < p.laps ? '+' + (p.laps - c.laps) + 'L' : '+' + Math.max(0, c.finishT - p.finishT).toFixed(3)) : '+' + Math.max(0, (p.dist - c.dist) / (RACE.L / c.curLT)).toFixed(3);
      if (c.out) { st = 'DNF'; stc = 'dnf'; } else if (c.finished) { st = 'CLASSIFIED'; stc = 'cls'; } else if (c.pitT > 0) { st = 'IN PIT'; stc = 'pit'; } else if (c.outLap) { st = 'OUT LAP'; stc = 'out'; } else { st = 'ON TRACK'; stc = 'on'; }
    } else {
      const qv = x => S.ideal ? qIdealOf(x) : x.best, cv = qv(c), lv = qv(leader), p = ord[i - 1], pv = p && qv(p);
      gap = cv == null ? '—' : i === 0 ? 'POLE' : '+' + Math.max(0, cv - lv).toFixed(3);
      int = cv == null || i === 0 || pv == null ? '—' : '+' + Math.max(0, cv - pv).toFixed(3);
      const ph = c.phase;
      if (c.elim) { st = 'OUT'; stc = 'dnf'; } else if (ph === 'crashed' || (c.out && ph !== 'garage')) { st = 'STOPPED'; stc = 'dnf'; }
      else if (ph === 'out') { st = 'OUT LAP'; stc = 'out'; } else if (ph === 'flying') { st = 'ON TRACK'; stc = 'on'; } else if (ph === 'in') { st = 'IN LAP'; stc = 'out'; } else { st = 'IN PIT'; stc = 'pit'; }
      if (cut && !c.elim && !S.done) { if (i + 1 === cut) { st = 'BUBBLE'; stc = 'bub'; } else if (i + 1 > cut) { st = 'DROP ZONE'; stc = 'drop'; } }
    }
    const last = race ? c.lastLap : c.last, ty = race ? c.tyre : p3QTy(S, c), age = race ? c.age : '—', pit = race ? c.stops : '—';
    const lastDel = c.p3del && c.p3del.has(c.laps) && last != null;
    const open = DK.p3open === c.d.id;
    const cells = `<td class="p3pos">${i + 1}</td><td class="p3x dim">${p3Num(c)}</td><td class="l">${p3Code(c)}<span class="p3nm">${esc(tvSur(c.d.name))}</span></td>
      <td class="${gap === 'LEADER' || gap === 'POLE' ? 'p3lead' : ''}">${gap}</td><td class="p3x">${int}</td>
      ${[0, 1, 2].map(k => secCell(c, k).replace('<td class="', '<td class="p3x ')).join('')}
      <td class="p3x ${lastDel ? 'p3del' : ''}" ${lastDel ? 'title="Lap time deleted"' : ''}>${dkT(last)}</td><td class="p3x ${fast && fast.c === c ? 'pu' : ''}">${dkT(c.best)}</td>
      <td class="p3x">${race ? c.laps : c.laps || 0}</td><td>${p3Ty(ty)}</td><td class="p3x">${age}</td><td class="p3x">${pit}</td><td><span class="p3st ${stc}">${st}</span></td>`;
    const det = `<tr class="p3det ${open ? 'open' : ''}"><td colspan="15"><div class="p3dg">
      <span>No. <b>${p3Num(c) || '—'}</b></span><span>INT <b>${int}</b></span><span>S1 <b>${secCell(c, 0).replace(/<[^>]+>/g, '')}</b></span><span>S2 <b>${secCell(c, 1).replace(/<[^>]+>/g, '')}</b></span><span>S3 <b>${secCell(c, 2).replace(/<[^>]+>/g, '')}</b></span>
      <span>LAST <b>${dkT(last)}</b></span><span>BEST <b>${dkT(c.best)}</b></span><span>LAP <b>${c.laps || 0}</b></span><span>AGE <b>${age}</b></span><span>PIT <b>${pit}</b></span></div></td></tr>`;
    let line = '';
    if (cut && i + 1 === cut && i < n - 1) line = `<tr class="p3cut"><td colspan="15"><span>${esc(S.label).toUpperCase()} CUT — TOP ${cut} ADVANCE</span></td></tr>`;
    return `<tr class="p3row ${c.player || c.fav ? 'me' : ''} ${c.out || c.elim ? 'gone' : ''} ${open ? 'open' : ''}" data-a="p3row" data-v="${c.d.id}">${cells}</tr>${det}${line}`;
  }).join('');
  // drivers knocked out in earlier parts of qualifying
  let outs = '';
  if (!race && QS) {
    const grp = [[QS.out2, stage > 2 ? (WK.stage === 'squali' ? 'OUT SQ2' : 'OUT Q2') : null], [QS.out1, stage > 1 ? (WK.stage === 'squali' ? 'OUT SQ1' : 'OUT Q1') : null]];
    let pos = n;
    grp.forEach(([L, lab]) => { if (!L || !lab) return; L.forEach(r => { pos++; const e = r.e || r, t0 = r.t ?? r.best ?? r.time;
      outs += `<tr class="p3row gone"><td class="p3pos">${pos}</td><td class="p3x dim">${e.d.num || ''}</td><td class="l"><span class="p3drv"><i style="background:${e.t.color}"></i>${esc(e.d.code)}</span><span class="p3nm">${esc(tvSur(e.d.name))}</span></td>
        <td>—</td><td class="p3x">—</td><td class="p3x"></td><td class="p3x"></td><td class="p3x"></td><td class="p3x"></td><td class="p3x">${t0 != null && isFinite(t0) ? dkT(t0) : '—'}</td><td class="p3x"></td><td></td><td class="p3x"></td><td class="p3x"></td><td><span class="p3st dnf">${lab}</span></td></tr>`; }); });
  }
  return `<table class="p3t p3tt"><thead><tr><th>POS</th><th class="p3x">#</th><th class="l">DRIVER</th><th>${!race && S.ideal ? 'IDEAL GAP' : 'GAP'}</th><th class="p3x">INT</th><th class="p3x">S1</th><th class="p3x">S2</th><th class="p3x">S3</th><th class="p3x">LAST</th><th class="p3x">BEST</th><th class="p3x">LAP</th><th>TYRE</th><th class="p3x">AGE</th><th class="p3x">PIT</th><th>STATUS</th></tr></thead><tbody>${rows}${outs}</tbody></table>`;
}

// ---------- weather ----------
function p3Weather(kind, S) {
  const W = S.p3wx || []; if (!W.length) return '<div class="p3empty">Waiting for the first observation</div>';
  const w = W[W.length - 1], p = W[W.length - 2];
  const arr = (a, b) => p == null || Math.abs(a - b) < 0.05 ? '' : a > b ? '<i class="up">▲</i>' : '<i class="dn">▼</i>';
  const rainTxt = w.falling ? 'Rain' : w.wet > 0.05 ? 'No rain at sensor' : 'Dry';
  const box = (k, v, a = '') => `<div class="p3wb"><small>${k}</small><b>${v}${a}</b></div>`;
  // trend lines
  const tw = 220, th = 60, all = W.flatMap(x => [x.air, x.track]), lo = Math.min(...all) - 0.5, hi = Math.max(...all) + 0.5;
  const pl = k => W.map((x, i) => `${(W.length < 2 ? tw / 2 : i / (W.length - 1) * (tw - 8) + 4).toFixed(1)},${(th - 6 - (x[k] - lo) / (hi - lo) * (th - 14)).toFixed(1)}`).join(' ');
  const trend = `<svg class="p3trend" viewBox="0 0 ${tw} ${th}" preserveAspectRatio="none"><polyline points="${pl('track')}" fill="none" stroke="#EAB308" stroke-width="1.8" vector-effect="non-scaling-stroke"/><polyline points="${pl('air')}" fill="none" stroke="#3B82F6" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>`;
  const comp = `<svg class="p3comp" viewBox="-50 -50 100 100"><circle r="44" fill="none" stroke="#28303D" stroke-width="2"/>${[0, 90, 180, 270].map((d, i) => `<text x="${Math.sin(d * Math.PI / 180) * 34}" y="${-Math.cos(d * Math.PI / 180) * 34 + 4}" text-anchor="middle" font-size="11" fill="#8B949E">${'NESW'[i]}</text>`).join('')}
    <g transform="rotate(${w.dir.toFixed(0)})"><path d="M0,-26 L6,4 L0,0 L-6,4 Z" fill="#3B82F6"/><line x1="0" y1="0" x2="0" y2="22" stroke="#3B82F6" stroke-width="2"/></g></svg>`;
  const mx = Math.max(0.05, ...W.map(x => x.rain / 60)), tot = W.reduce((s, x) => s + x.rain / 60, 0);
  const bars = `<div class="p3rbars">${W.map(x => `<i style="height:${Math.max(x.rain > 0 ? 6 : 2, x.rain / 60 / mx * 100)}%" class="${x.rain > 0 ? 'r' : ''}"></i>`).join('')}${'<i></i>'.repeat(Math.max(0, 12 - W.length))}</div>`;
  return `<div class="p3wtop"><span class="p3wstat ${w.falling ? 'rain' : 'dry'}">${w.falling ? 'RAIN' : 'DRY'}</span><span class="dk-mut">Latest observation · ${p3HM(p3Wall(kind, S, w.t))}</span></div>
    <div class="p3wgrid">${box('AIR', w.air.toFixed(1) + '°C', arr(w.air, p && p.air))}${box('TRACK', w.track.toFixed(1) + '°C', arr(w.track, p && p.track))}${box('HUM', w.hum + '%')}${box('WIND', w.wind.toFixed(1) + ' m/s', ` <small class="dk-mut">${dkCompass(w.dir).replace(/[a-z-]/g, '')}</small>`)}</div>
    <div class="p3wrain ${w.falling ? 'rain' : w.wet > 0.05 ? 'wet' : ''}"><small>RAINFALL</small><b>${rainTxt}</b>${w.falling ? `<span>${w.rain.toFixed(1)} mm/h</span>` : ''}</div>
    <div class="p3wrow"><div class="p3wcell"><small>TREND · LAST ${W.length} READINGS</small>${trend}<div class="p3leg"><span><i style="background:#3B82F6"></i>Air</span><span><i style="background:#EAB308"></i>Track</span></div></div>
      <div class="p3wcell p3wc">${comp}</div>
      <div class="p3wcell"><small>CONDITIONS</small><b class="p3pres">${w.pres.toFixed(1)} hPa</b><small>RAIN · LAST 12</small>${bars}<span class="dk-mut">Σ ${tot.toFixed(2)} mm</span></div></div>`;
}

// ---------- session bests ----------
function p3Bests(kind, S, ord) {
  const race = kind === 'race', SB = S._bs || [], cars = S.cars;
  const row = (k, who, a, b, c = '') => `<tr><th>${k}</th><td class="l">${who || '<span class="dim">—</span>'}</td><td>${a || ''}</td><td class="p3r">${b || ''}</td><td>${c}</td></tr>`;
  let fl;
  if (race) { const f = RACE.fastest; if (f) { const lap = dkLapTimes(f.c).findIndex(x => Math.abs(x - f.t) < 1e-6) + 1, st = (f.c.stints || []).filter(s => s.from < lap).slice(-1)[0];
    fl = row('FL', p3Code(f.c), lap ? 'L' + lap : '', fmtTime(f.t), p3Ty(st ? st.tyre : f.c.tyre)); } }
  else if (S.best) fl = row('FL', p3Code(S.best.c), 'L' + (S.best.c.laps || 1), fmtTime(S.best.t), p3Ty(p3QTy(S, S.best.c)));
  const secs = [0, 1, 2].map(i => { const v = SB[i]; if (v == null) return row('S' + (i + 1)); const c = cars.find(c => c._bs && c._bs[i] != null && Math.abs(c._bs[i] - v) < 1e-6); return row('S' + (i + 1), c ? p3Code(c) : '', '', v.toFixed(3)); }).join('');
  const ideal = SB.every(x => x != null) && SB.length === 3 ? SB[0] + SB[1] + SB[2] : null;
  const own = cars.filter(c => c._bs && c._bs.every(x => x != null)).map(c => ({ c, t: c._bs[0] + c._bs[1] + c._bs[2] })).sort((a, b) => a.t - b.t).slice(0, 5);
  const trap = [0, 1, 2].map(k => { let b = null; cars.forEach(c => { if (c.p3v && c.p3v[k] && (!b || c.p3v[k] > b.c.p3v[k])) b = { c }; }); return b; });
  return `<table class="p3t p3sbt"><tbody>${fl || row('FL')}${secs}<tr class="p3ideal"><th>IDEAL</th><td class="l dk-mut">Best S1 + S2 + S3</td><td></td><td class="p3r pu">${ideal ? fmtTime(ideal) : '—'}</td><td></td></tr></tbody></table>
    <div class="p3sub">OWN IDEAL LAP · TOP 5</div>
    <table class="p3t p3sbt"><tbody>${own.length ? own.map((o, i) => `<tr><th>${i + 1}</th><td class="l">${p3Code(o.c)}</td><td class="dk-mut">${o.c.best != null ? '+' + Math.max(0, o.c.best - o.t).toFixed(3) + ' left' : ''}</td><td class="p3r">${fmtTime(o.t)}</td><td></td></tr>`).join('') : '<tr><td class="dim">No complete laps yet</td></tr>'}</tbody></table>
    <div class="p3sub">SPEED TRAP · KM/H</div>
    <div class="p3trap">${['I1', 'I2', 'ST'].map((k, i) => `<div><small>${k}</small><b>${trap[i] ? trap[i].c.p3v[i].toFixed(1) : '—'}</b>${trap[i] ? p3Code(trap[i].c) : ''}</div>`).join('')}</div>`;
}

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
function p3Banner(kind, S) {
  const red = kind === 'race' ? RACE.red : S.p3susp;
  if (!red) return '';
  const until = kind === 'race' ? red.until : red.until;
  return `<b>■ ${kind === 'race' ? 'RACE' : 'SESSION'} SUSPENDED</b><span>${until != null ? 'Restart announced for ' + p3HMS(p3Wall(kind, S, until)) : 'Restart time to be confirmed'}</span>`;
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

// ---------- mini sector ranks ----------
function p3Mini(S) {
  const L = S.cars.filter(c => c._bs && c._bs.some(x => x != null)).map(c => ({ c, s: c._bs, th: c._bs.every(x => x != null) ? c._bs[0] + c._bs[1] + c._bs[2] : null }))
    .sort((a, b) => (a.th ?? 1e9) - (b.th ?? 1e9));
  if (!L.length) return '<div class="p3empty">No sector times yet</div>';
  const best = [0, 1, 2].map(i => Math.min(...L.map(o => o.s[i] ?? 1e9))), bth = Math.min(...L.map(o => o.th ?? 1e9));
  const cell = (v, b) => `<td class="${v != null && Math.abs(v - b) < 1e-6 ? 'p3bold' : ''}">${v == null ? '—' : v.toFixed(3)}</td>`;
  return `<table class="p3t p3mst"><thead><tr><th>POS</th><th class="l">DRV</th><th>S1</th><th>S2</th><th>S3</th><th>TH BEST</th></tr></thead><tbody>${L.map((o, i) =>
    `<tr><td>${i + 1}</td><td class="l">${p3Code(o.c)}</td>${cell(o.s[0], best[0])}${cell(o.s[1], best[1])}${cell(o.s[2], best[2])}<td class="${o.th != null && Math.abs(o.th - bth) < 1e-6 ? 'p3bold' : ''}">${o.th == null ? '—' : fmtTime(o.th)}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- track GPS ----------
function p3DrawMap(cv, kind, S) {
  if (!cv._w || Math.abs(cv._w - cv.parentElement.clientWidth) > 2 || Math.abs(cv._h - cv.parentElement.clientHeight) > 2) dkSize(cv); const w = cv._w, h = cv._h; if (!w || !h) return;
  const ctx = cv.getContext('2d'); ctx.setTransform(cv._dpr, 0, 0, cv._dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const tr = t2RotTrack(S.track, w, h, false), g = trackGeometry(tr), F = mapFeatures(tr), [bx0, by0, bx1, by1] = F.box, pad = 26;
  const s = Math.min((w - pad * 2) / (bx1 - bx0 || 1), (h - pad * 2) / (by1 - by0 || 1)), ox = (w - (bx1 - bx0) * s) / 2 - bx0 * s, oy = (h - (by1 - by0) * s) / 2 - by0 * s;
  const X = p => ox + p[0] * s, Y = p => oy + p[1] * s, race = kind === 'race';
  const yel = race && (RACE.sc || RACE.vsc), red = race && RACE.red || (!race && S.p3susp);
  ctx.lineJoin = ctx.lineCap = 'round';
  const path = () => { ctx.beginPath(); g.P.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.closePath(); };
  path(); ctx.strokeStyle = '#28303D'; ctx.lineWidth = 11; ctx.stroke();
  path(); ctx.strokeStyle = red ? '#EF4444' : yel ? '#EAB308' : '#8B949E'; ctx.lineWidth = 2.5; ctx.stroke();
  const s0 = pointAt(g, 0); ctx.save(); ctx.translate(X(s0), Y(s0)); ctx.rotate(s0[2] + Math.PI / 2); for (let k = -3; k < 3; k++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (k + j) % 2 ? '#fff' : '#0E1116'; ctx.fillRect(k * 2.5, -2.5 + j * 2.5, 2.5, 2.5); } ctx.restore();
  // cars
  const ord = race ? RACE.order() : S.order(), dots = [];
  ord.forEach((c, i) => {
    let f, dim = false;
    if (race) { if (c.out) return; f = c.finished ? 0.002 * i : (RACE.started ? c.dist : c.dist * 2.6) / RACE.L; dim = c.pitT > 0; }
    else { if (c.out || c.phase === 'garage' || c.phase === 'crashed' || c.elim) return; f = c.frac; dim = c.phase !== 'flying'; }
    const p = pointAt(g, f); let x = X(p), y = Y(p);
    if (dim && race) { const n = p[2] + Math.PI / 2; x += Math.cos(n) * 10; y += Math.sin(n) * 10; }
    dots.push({ c, x, y, dim, i });
  });
  ctx.font = `700 10px ${P3F}`; ctx.textBaseline = 'middle';
  for (let k = dots.length - 1; k >= 0; k--) { const { c, x, y, dim } = dots[k], hi = c.player || c.fav;
    ctx.globalAlpha = dim ? 0.55 : 1; ctx.beginPath(); ctx.arc(x, y, hi ? 6 : 4.5, 0, 6.283); ctx.fillStyle = c.t.color; ctx.fill(); ctx.lineWidth = hi ? 2 : 1; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  // labels, nudged so they don't sit on top of each other
  const placed = [];
  dots.forEach(({ c, x, y, dim }) => { const t = c.d.code, tw = ctx.measureText(t).width + 6; let lx = x + 7, ly = y - 8;
    for (let k = 0; k < 6 && placed.some(q => Math.abs(q[0] - lx) < tw && Math.abs(q[1] - ly) < 11); k++) ly += 11;
    lx = Math.min(w - tw - 2, Math.max(2, lx)); ly = Math.min(h - 7, Math.max(7, ly)); placed.push([lx, ly]);
    ctx.globalAlpha = dim ? 0.6 : 1; ctx.fillStyle = 'rgba(10,13,19,0.8)'; ctx.fillRect(lx, ly - 6, tw, 12); ctx.fillStyle = c.t.color; ctx.fillRect(lx, ly - 6, 2, 12);
    ctx.fillStyle = c.player || c.fav ? '#EAB308' : '#E4E7EC'; ctx.fillText(t, lx + 4, ly + 0.5); });
  ctx.globalAlpha = 1;
  // safety car and medical car, only while they're out on track
  if (race && RACE.sc && RACE.started && !RACE.red) { const lead = ord.find(c => !c.out && !c.finished && !(c.pitT > 0));if (lead && scOnTrack(RACE, lead)) { const p = pointAt(g, (lead.dist + Math.min(90, RACE.L * 0.02)) / RACE.L); mapDrawSC(ctx, X(p), Y(p), false); } }
  if (race && RACE.p3med && RACE.t < RACE.p3med.until) { const p = pointAt(g, (RACE.p3med.dist - 60) / RACE.L), x = X(p), y = Y(p);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#FF2A4B'; ctx.lineWidth = 2; ctx.fillRect(x - 15, y - 8, 30, 16); ctx.strokeRect(x - 15, y - 8, 30, 16);
    ctx.fillStyle = '#FF2A4B'; ctx.font = `800 10px ${P3F}`; ctx.textAlign = 'center'; ctx.fillText('MED', x, y + 0.5); ctx.textAlign = 'left'; }
  ctx.textBaseline = 'alphabetic';
}
function p3Circ(kind) {
  const t = WK.track, turns = (typeof dkTurns === 'function' && dkTurns(t)) || '—';
  return `<b>CIRCUIT</b><span>${esc(t.name)}</span><div><small>LENGTH</small><b>${t.km.toFixed(3)} km</b></div><div><small>TURNS</small><b>${turns}</b></div><div><small>LAPS</small><b>${kind === 'race' ? RACE.laps : WK.laps || t.laps}</b></div>`;
}

// ---------- wiring ----------
A.p3row = el => { DK.p3open = DK.p3open === el.dataset.v ? null : el.dataset.v; const tb = document.getElementById('p3-tim'); if (tb) tb._h = null; dkUpdate(); };
deskLive = (function (prev) { return function (kind) { if (DK.view === 'tele3') return deskTele3(kind); return prev.apply(this, arguments); }; })(deskLive);
deskTele = (function (prev) { return function () { return prev.apply(this, arguments).replace('<button data-a="dkview" data-v="live">', '<button data-a="dkview" data-v="tele3">DESIGN 3</button><button data-a="dkview" data-v="live">'); }; })(deskTele);
deskTele2 = (function (prev) { return function () { return prev.apply(this, arguments).replace('<button data-a="dkview" data-v="tele" data-force="1">Telemetry 1</button>', '<button data-a="dkview" data-v="tele" data-force="1">Telemetry 1</button><button data-a="dkview" data-v="tele3">Pit Wall</button>'); }; })(deskTele2);
dkUpdate = (function (prev) { return function () {
  if (DK.view !== 'tele3') return prev.apply(this, arguments);
  const kind = dkStage(); if (!kind || kind === 'fp' || !document.getElementById('dk')) return;
  const S = kind === 'race' ? RACE : curQS().live; if (!S) return;
  dkCollect(kind, S); if (kind !== 'race') p3QCollect(S); if (!(S.p3wx || []).length) p3Sample(kind, S);
  const ord = kind === 'race' ? RACE.order() : S.order();
  const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
  const sig = (RACE && RACE.started ? 1 : 0) + ':' + PAUSED + ':' + SPEED + ':' + (LIGHTS ? LIGHTS.phase : '');
  if (DK.rsig !== sig || !document.querySelector('#rctl .spd, #rctl .dk-go')) { DK.rsig = sig; const rc = document.getElementById('rctl'); if (rc) rc.innerHTML = dkSpd(); }
  const done = kind === 'race' ? RACE.done || RACE.chequered && ord.every(c => c.out || c.finished) : S.done;
  const ch = document.getElementById('p3chip'); if (ch) { const v = done ? 'FINAL' : PAUSED ? 'PAUSED' : 'LIVE'; if (ch.textContent !== v) { ch.textContent = v; ch.className = 'p3chip ' + v.toLowerCase(); } }
  set('p3sess', kind === 'race' ? (() => { const l = ord[0]; const lap = Math.min(RACE.laps, l.laps + (l.finished ? 0 : RACE.started ? 1 : 0)); return `LAP <b>${lap}</b>/${RACE.laps} · ${dkFlagState(kind, S)[0]}`; })()
    : `${esc(S.label).toUpperCase()} · <b>${fmtClock(S.clock())}</b> ${S.lapMode ? 'ELAPSED · NO CLOCK' : 'LEFT'}${S.cut ? ` · ${S.cut} OUT` : ''}${S.lapMode && S.nextElim && S.nextElim() != null ? ` · NEXT OUT ${fmtClock(S.nextElim())}` : ''}`);
  set('p3-tim', p3Timing(kind, S, ord)); set('p3-wx', p3Weather(kind, S));
  const W = S.p3wx || [], wl = W[W.length - 1]; set('p3wxs', wl ? `<span class="p3wstat sm ${wl.falling ? 'rain' : 'dry'}">${wl.falling ? 'RAIN' : 'DRY'}</span>` : '');
  set('p3-sb', p3Bests(kind, S, ord)); set('p3-pen', p3Pen(S)); set('p3-rc', p3Feed(kind, S)); set('p3-circ', p3Circ(kind));
  set('p3-ms', p3Mini(S));
  if (kind === 'race') { set('p3-pace', p3Pace(ord)); set('p3-pos', p3PosChart(ord)); }
  const bn = document.getElementById('p3banner'); if (bn) { const h = p3Banner(kind, S); if (bn._h !== h) { bn.innerHTML = h; bn._h = h; bn.classList.toggle('on', !!h); } }
  set('p3clk', kind === 'race' ? p3HMS(p3Wall(kind, S, RACE.t)) : p3HMS(p3Wall(kind, S, S.t)));
}; })(dkUpdate);
dkDraw = (function (prev) { return function () {
  prev.apply(this, arguments);
  if (DK.view !== 'tele3') return; const kind = dkStage(); if (!kind || kind === 'fp') return;
  const S = kind === 'race' ? RACE : curQS().live, cv = document.getElementById('p3map'); if (S && cv) p3DrawMap(cv, kind, S);
}; })(dkDraw);
A.dkview = (function (prev) { return function (el) {
  const v = el.dataset.v;
  if (v === 'tele' && DK.tdes === '3' && !el.dataset.force) { DK.view = 'tele3'; return render(); }
  if (v === 'tele3') { t2Save('3'); DK.view = 'tele3'; return render(); }
  return prev.apply(this, arguments);
}; })(A.dkview);
document.addEventListener('keydown', e => {
  if ((e.key !== 't' && e.key !== 'T') || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || !document.getElementById('dk')) return;
  if (DK.view === 'tele3') DK.view = 'live'; else if (DK.view !== 'tele' && DK.view !== 'tele2' && DK.tdes === '3') DK.view = 'tele3'; else return;
  e.stopImmediatePropagation(); e.preventDefault(); render();
}, true);
