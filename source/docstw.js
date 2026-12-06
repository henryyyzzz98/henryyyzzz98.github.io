// ===================== Stewards' documents: deleted laps, double yellows, summons, decisions =====================
// Events are logged as sessions run (WK.stw) and turned into FIA-style documents once each session is over.
const STW_SESS = { fp0: 'Free Practice 1', fp1: 'Free Practice 2', fp2: 'Free Practice 3', sq: 'Sprint Qualifying', sprint: 'Sprint', q: 'Qualifying', race: 'Race' };
function stwStore() { if (!WK) return null; if (!WK.stw || WK.stw.round !== WK.round) WK.stw = { round: WK.round, ev: [], made: {} }; return WK.stw; }
// session key + local time of day (seconds after midnight, circuit time) for a live session object
function stwWhere(S) {
  const sc = docSched(WK);
  if (S === RACE || S.cars && S.laps && S.L) { const sp = !!S.sprint, st = sp ? sc.sprint : sc.race; return { sess: sp ? 'sprint' : 'race', day: st[0], tod: st[1] * 60 + (S.t || 0) }; }
  const sq = WK.stage === 'squali', b = sq ? sc.sq : sc.q, part = +String(S.label || '').replace(/\D/g, '') || 1;
  const off = S.lapMode ? 0 : sq ? [0, 19, 36][part - 1] || 0 : [0, 25, 48][part - 1] || 0;
  return { sess: sq ? 'sq' : 'q', day: b[0], tod: (b[1] + off) * 60 + (S.t || 0) };
}
function stwTL(S, c, turn, lap) { const st = stwStore(); if (!st || (S.cars && S === RACE && RACE !== S)) return; const w = stwWhere(S); st.ev.push({ k: 'tl', sess: w.sess, day: w.day, tod: w.tod, id: c.d.id, turn, lap }); }
function stwDY(S, c, turn, lap) { const st = stwStore(); if (!st) return; const w = stwWhere(S); st.ev.push({ k: 'dy', sess: w.sess, day: w.day, tod: w.tod, id: c.d.id, turn, lap }); }
function stwInv(S, v) { // an incident that goes to a hearing
  const st = stwStore(); if (!st || !v.other) return; const w = stwWhere(S), t0 = v.t0 != null ? v.t0 : S.t;
  v.stwId = st.ev.length; st.ev.push({ k: 'inv', sess: w.sess, day: w.day, tod: w.tod - (S.t - t0), id: v.c.d.id, other: v.other.d.id, turn: v.turn || null, why: v.why });
}
function stwDec(S, v, sec) {
  const st = stwStore(); if (!st) return; const w = stwWhere(S), t0 = v.t0 != null ? v.t0 : S.t;
  st.ev.push({ k: 'dec', sess: w.sess, day: w.day, tod: w.tod, at: w.tod - (S.t - t0), id: v.c.d.id, other: v.other ? v.other.d.id : null, turn: v.turn || null, why: v.why, what: v.what || 'INCIDENT', sec, inv: v.stwId != null ? v.stwId : null });
}

// ---------- qualifying: double yellows and impeding ----------
const _stw_ld = QualiLive.prototype.lapDone;
QualiLive.prototype.lapDone = function (c, lt) {
  const st = stwStore(); if (st) st.live = Object.assign(st.live || {}, { [stwWhere(this).sess]: 1 });
  if (st && !this.h2h && this.t > 30 && Math.random() < 0.012) { // (no double yellows with one car on track) // lap through a double-waved yellow sector: deleted
    c.last = lt; c.laps++; (c.p3del = c.p3del || new Set()).add(c.laps);
    const turn = P3_TURN(this); stwDY(this, c, turn, fmtTime(lt));
    if (typeof p3RC === 'function') p3RC(this, 'STW', `${p3Car(c)} TIME ${fmtTime(lt)} DELETED — DOUBLE YELLOW FLAGS AT TURN ${turn}`, { c, why: `Double yellow T${turn} · lap deleted`, tag: 'LAP DEL', cls: 'warn' });
    this.msg(`🟨 ${c.d.code}: lap time deleted (double yellow flags)`, c.fav || c.player); return;
  }
  if (st && this.t > 60 && Math.random() < 0.007) { // somebody on a slow lap got in the way
    const imp = this.cars.find(o => o !== c && !o.out && (o.phase === 'out' || o.phase === 'in') && Math.random() < 0.5);
    if (imp) {
      const w = stwWhere(this), turn = P3_TURN(this);
      st.ev.push({ k: 'imp', sess: w.sess, day: w.day, tod: w.tod - rnd(20, 60), id: imp.d.id, other: c.d.id, turn });
      if (typeof p3RC === 'function') p3RC(this, 'STW', `INCIDENT INVOLVING ${p3Car(imp)} AND ${p3Car(c)} NOTED — ALLEGED IMPEDING AT TURN ${turn}`, { c: imp, why: `Alleged impeding of #${c.d.num || ''} at T${turn}`, tag: 'INV', cls: 'inv' });
      this.msg(`⚠️ ${imp.d.code} under investigation for impeding ${c.d.code} — after the session`, imp.fav || imp.player || c.fav || c.player);
    }
  }
  return _stw_ld.call(this, c, lt);
};

// ---------- practice: track limits and yellow flags happen there too ----------
function stwFP(i) {
  const st = stwStore(), key = 'fp' + i; if (!st || st.made['gen' + key]) return; st.made['gen' + key] = 1;
  const rows = WK.fp[i] || [], sc = docSched(WK).fp[i] || [0, 750, 60]; if (!rows.length) return;
  const pick = () => rows[rint(0, rows.length - 1)], tod = () => (sc[1] + rnd(3, sc[2] - 2)) * 60, lapOf = r => Math.random() < 0.35 ? (Math.random() < 0.5 ? 'PIT' : 'OUT LAP') : fmtTime((r.t || 90) + rnd(0.15, 2.2));
  const turns = (typeof dkTurns === 'function' && dkTurns(WK.track)) || 14;
  for (let k = rint(0, 6); k > 0; k--) { const r = pick(); st.ev.push({ k: 'tl', sess: key, day: sc[0], tod: tod(), id: r.e.d.id, turn: rint(1, turns), lap: lapOf(r) }); }
  if (Math.random() < 0.3) { const turn = rint(1, turns), t0 = tod(); for (let k = rint(1, 3); k > 0; k--) { const r = pick(); st.ev.push({ k: 'dy', sess: key, day: sc[0], tod: t0 + rnd(5, 120), id: r.e.d.id, turn, lap: lapOf(r) }); } }
}

function stwQuick(sess) {
  const st = stwStore(), QS = sess === 'sq' ? WK.SQ : WK.Q; if (!st || (st.live && st.live[sess]) || st.made['gen' + sess] || !QS) return; st.made['gen' + sess] = 1;
  const sc = sess === 'sq' ? docSched(WK).sq : docSched(WK).q, res = (QS.rounds[0] && QS.rounds[0].res || []).filter(r => r.t != null); if (!res.length) return;
  const pick = () => res[rint(0, res.length - 1)], tod = () => (sc[1] + rnd(2, sc[2] - 3)) * 60, turns = (typeof dkTurns === 'function' && dkTurns(WK.track)) || 14;
  const lapOf = r => Math.random() < 0.3 ? 'PIT' : fmtTime(r.t + rnd(0.05, 0.9));
  for (let k = rint(0, 4); k > 0; k--) { const r = pick(); st.ev.push({ k: 'tl', sess, day: sc[0], tod: tod(), id: r.e.d.id, turn: rint(1, turns), lap: lapOf(r) }); }
  if (Math.random() < 0.25) { const turn = rint(1, turns), t0 = tod(); for (let k = rint(1, 2); k > 0; k--) { const r = pick(); st.ev.push({ k: 'dy', sess, day: sc[0], tod: t0 + rnd(5, 90), id: r.e.d.id, turn, lap: lapOf(r) }); } }
  if (Math.random() < 0.3) { const a = pick(), b = pick(); if (a !== b) st.ev.push({ k: 'imp', sess, day: sc[0], tod: tod(), id: a.e.d.id, other: b.e.d.id, turn: rint(1, turns) }); }
}
// ---------- turning events into documents ----------
const stwCar = id => docEntOf(id) || { no: '', name: id, team: '' };
function stwDocs(sess, endDay, endMin) {
  const st = stwStore(); if (!st || st.made[sess]) return; st.made[sess] = 1;
  const ev = st.ev.filter(e => e.sess === sess), nm = STW_SESS[sess];
  let m = endMin + rint(2, 6);
  const rowsOf = k => ev.filter(e => e.k === k).sort((a, b) => a.tod - b.tod).map(e => ({ id: e.id, turn: e.turn, tod: e.tod, lap: e.lap }));
  const dy = rowsOf('dy'), tl = rowsOf('tl');
  if (dy.length) { docAdd('dy-' + sess, `Infringement - ${nm} Deleted Lap Times - Yellow Flags`, `Infringement - ${nm} Deleted Lap Times - Yellow Flags`, endDay, m, { kind: 'stw-dy', sess, rows: dy }); m += rint(2, 5); }
  if (tl.length) { docAdd('tl-' + sess, `Infringement - ${nm} Deleted Lap Times`, `Infringement - ${nm} Deleted Lap Times`, endDay, m, { kind: 'stw-tl', sess, rows: tl }); m += rint(2, 5); }
  // hearings: summons first, the decision after the hearing
  let n = 0;
  ev.filter(e => e.k === 'imp' || e.k === 'inv').forEach(e => {
    const car = stwCar(e.id), oth = stwCar(e.other), hear = m + rint(25, 45), what = e.k === 'imp' ? 'Alleged impeding' : 'Alleged causing a collision';
    const reason = e.k === 'imp' ? `Alleged impeding of Car ${oth.no} (${oth.name}) at Turn ${e.turn} at ${docHM(Math.floor(e.tod / 60))}.` : `Alleged causing a collision with Car ${oth.no} (${oth.name})${e.turn ? ` at Turn ${e.turn}` : ''} at ${docHM(Math.floor(e.tod / 60))}.`;
    docAdd(`sum-${sess}-${++n}`, `Summons - Car ${car.no} - ${what}`, `Summons - Car ${car.no} - ${what}`, endDay, m, { kind: 'stw-sum', sess, id: e.id, hear, reason });
    e.hear = hear; m += rint(1, 3);
  });
  // decisions in time order (hearings first, then the in-session ones)
  const decs = [];
  ev.filter(e => e.k === 'imp').forEach(e => {
    const r = Math.random(), sq = sess === 'sq';
    const out = r < 0.45 && !sq ? 'grid' : r < 0.75 ? 'rep' : 'nfa';
    e.out = out; decs.push({ e, at: (e.hear || m) + rint(18, 40) });
  });
  ev.filter(e => e.k === 'dec').forEach(e => { const inv = e.inv != null ? st.ev[e.inv] : null; decs.push({ e, at: inv && inv.hear ? inv.hear + rint(18, 40) : Math.max(m, Math.floor(e.tod / 60) + rint(3, 9)) }); });
  decs.sort((a, b) => a.at - b.at).forEach(({ e, at }, i) => {
    const car = stwCar(e.id), what = e.k === 'imp' ? 'Impeding' : typeof FIA_WHAT !== 'undefined' && FIA_WHAT[e.what] ? FIA_WHAT[e.what] : e.what === 'TL' ? 'Track limits' : e.what === 'TYRE' ? 'Tyre regulations' : e.what === 'UNSAFE RELEASE' ? 'Unsafe release' : 'Collision';
    if (typeof fiaStwOut === 'function') fiaStwOut(sess, e);
    docAdd(`dec-${sess}-${i + 1}`, `Decision - Car ${car.no} - ${what}`, `Decision - Car ${car.no} - ${what}`, endDay, Math.max(at, m), { kind: 'stw-dec', sess, e: Object.assign({}, e) });
    if (e.k === 'imp' && e.out === 'grid' && !e.applied && WK.grid) { const en = WK.grid.find(x => x.d.id === e.id); if (en) { applyGridPenalty(en, 3, 'Impeding in qualifying'); e.applied = true; } }
  });
}
// each session's stewards' papers follow its classification
const _stw_fp = docFP;
docFP = function (i) { const r = _stw_fp.apply(this, arguments); if (WK.fp && WK.fp[i]) { stwFP(i); const sc = docSched(WK).fp[i] || [0, 750, 60]; stwDocs('fp' + i, sc[0], sc[1] + sc[2]); } return r; };
const stwSprintDone = () => WK.sprint && docAt('sresults') && WK.stage !== 'sprint';
const _stw_q = docQuali;
docQuali = function (sprint, final) {
  if (!final && !sprint && stwSprintDone()) { const S = docSched(WK); stwDocs('sprint', S.sprint[0], S.sprint[1] + 35); }
  const r = _stw_q.apply(this, arguments);
  if (!final) { const sess = sprint ? 'sq' : 'q', S = docSched(WK), sc = sprint ? S.sq : S.q; if ((sprint ? WK.SQ : WK.Q) && (sprint ? WK.sgrid : WK.grid)) { stwQuick(sess); stwDocs(sess, sc[0], sc[1] + sc[2]); } }
  return r;
};
const _stw_race = docRace;
docRace = function (s) { const S = docSched(WK); stwDocs('race', S.race[0], S.race[1] + 100); return _stw_race.apply(this, arguments); };
const _stw_sync = docsSync;
docsSync = function () { const r = _stw_sync.apply(this, arguments); try { if (G && WK && WK.docs && stwSprintDone()) { const S = docSched(WK); stwDocs('sprint', S.sprint[0], S.sprint[1] + 35); docTab(); } } catch (e) { console.error(e); } return r; };

// ---------- the papers ----------
const STW_NOTE = `<p>Competitors are reminded that they have the right to appeal certain decisions of the Stewards, in accordance with Article 15 of the FIA International Sporting Code and Chapter 5 of the FIA Judicial and Disciplinary Rules, within the applicable time limits.</p><p>Decisions of the Stewards are taken independently of the FIA and are based solely on the relevant regulations, guidelines and evidence presented.</p>`;
function stwHead(doc, D, to) {
  return `<div class="fd-ev"><h1>${esc(D.year + ' ' + D.event).toUpperCase()}</h1><h2>${esc(D.dates)}</h2></div>
  <table class="fd-meta"><tr><td><b>From</b></td><td>The Stewards</td><td><b>Document</b></td><td>${doc.no}</td></tr>
  <tr><td><b>To</b></td><td>${to}</td><td><b>Date</b></td><td>${doc.date}</td></tr>
  <tr><td></td><td></td><td><b>Time</b></td><td>${doc.time}</td></tr></table>`;
}
const stwKV = rows => `<table class="fd-kv">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`;
const stwTurns = rows => { const t = [...new Set(rows.map(r => r.turn))].sort((a, b) => a - b); return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : String(t[0]); };
function stwPaper(doc, D, B) {
  const E = id => stwCar(id), sess = STW_SESS[B.sess] || B.sess;
  if (B.kind === 'stw-dy' || B.kind === 'stw-tl') {
    const dy = B.kind === 'stw-dy';
    const tbl = `<table class="fd-grd"><thead><tr><th>No.</th><th>Turn</th><th>Car</th><th>Driver</th><th>Competitor</th><th>Time of Day</th><th>Lap Time</th></tr></thead><tbody>${B.rows.map((r, i) => { const x = E(r.id); return `<tr><td>${i + 1}</td><td>${r.turn}</td><td>${x.no}</td><td>${esc(x.name)}</td><td>${esc(x.team)}</td><td>${docHMS(r.tod)}</td><td>${esc(r.lap)}</td></tr>`; }).join('')}</tbody></table>`;
    const intro = dy ? `<p class="fd-p">The lap times set by the F1 cars passing through a double waved yellow flag marshalling sector will be deleted as detailed in Article B1.8.4b of the FIA F1 Regulations:</p>`
      : `<p class="fd-p">The Stewards, having received a report from the Race Director, have considered the following matter and determine the following:</p>`;
    const fact = dy ? 'The F1 cars passed through a double waved yellow flag marshalling sector.' : `The F1 cars below did not use the track at turn${new Set(B.rows.map(r => r.turn)).size > 1 ? 's' : ''} ${stwTurns(B.rows)}.`;
    const after = dy ? stwKV([['Decision', 'Deletion of the lap times shown.'], ['Note', STW_NOTE]])
      : stwKV([['Infringement', 'Breach of Appendix L Chapter IV Article 2c of the FIA International Sporting Code and Article B1.8.6 of the FIA F1 Regulations.'], ['Decision', 'Deletion of the lap times shown in accordance with Article 12.4.1e of the FIA International Sporting Code.'], ['Note', STW_NOTE]]);
    return docCover(doc, D) + `<div class="fd-page">${docBrand()}${stwHead(doc, D, 'All Officials, All Teams')}${intro}${stwKV([['Session', sess], ['Fact', fact]])}${tbl}${after}${stwSigs()}</div>`;
  }
  if (B.kind === 'stw-sum') {
    const x = E(B.id);
    return `<div class="fd-page">${docBrand()}${stwHead(doc, D, `The Team Manager,<br>${esc(x.team)}`)}<p class="fd-p">The driver and team representative are required to report to the Stewards at ${docHM(B.hear)}, in relation to the incident below:</p>
      ${stwKV([['No / Driver', `${x.no} - ${esc(x.name)}`], ['Reason', esc(B.reason)]])}${stwSigs()}</div>`;
  }
  if (B.kind === 'stw-dec') {
    const e = B.e, x = E(e.id), o = e.other ? E(e.other) : null, t = docHM(Math.floor((e.at != null ? e.at : e.tod) / 60));
    let fact, inf, dec, why;
    const fpx = typeof fiaPaper === 'function' ? fiaPaper(e, x, sess) : null;
    if (fpx) ({ fact, inf, dec, why } = fpx);
    else if (e.k === 'imp') {
      fact = `Alleged impeding of Car ${o.no} (${o.name}) at Turn ${e.turn}.`;
      inf = e.out === 'nfa' ? 'Alleged breach of Article B1.5.7 of the FIA F1 Regulations.' : 'Breach of Article B1.5.7 of the FIA F1 Regulations.';
      dec = e.out === 'grid' ? `Drop of 3 grid positions for the ${sess === 'Sprint Qualifying' ? 'Sprint' : 'Race'}.<br>${e.ppTot != null ? fiaPPTxt(e) : '1 penalty point (total 1 point for the 12-month period).'}` : e.out === 'rep' ? `Reprimand (Driving).${e.repN ? `<br>This is the driver's ${fiaOrd(e.repN)} reprimand of the season${e.repGrid ? ' — the fifth, so a 10 grid place penalty for the Race (Article B1.9.5f)' : ''}.` : ''}` : 'No further action.';
      why = e.out === 'nfa' ? `The Stewards heard from the driver of Car ${x.no} and the team representative and reviewed video and team radio evidence. Car ${x.no} was on a slow lap and was warned by the team of the approaching car; the driver moved off the racing line in time and Car ${o.no} was not unnecessarily impeded. The Stewards therefore take no further action.`
        : `The Stewards heard from the driver of Car ${x.no} and the team representative and reviewed video, telemetry and team radio evidence. Car ${x.no} was on a slow lap at Turn ${e.turn} when Car ${o.no} approached on a push lap. ${e.out === 'grid' ? `The team did not inform the driver in time and Car ${o.no} had to lift and take avoiding action, which the Stewards consider unnecessary impeding. The penalty imposed is in line with precedent for similar incidents.` : `The team informed the driver late, but Car ${o.no} was only slightly compromised. Given these mitigating circumstances, the Stewards decided that a reprimand was the appropriate penalty.`}`;
    } else if (e.what === 'TL') {
      fact = 'Leaving the track four times without a justifiable reason.'; inf = 'Breach of Appendix L Chapter IV Article 2c of the FIA International Sporting Code.';
      dec = `${e.sec} second time penalty.`; why = `Car ${x.no} left the track for the fourth time without a justifiable reason, after being shown the black and white flag. A ${e.sec} second time penalty is the standard penalty for this offence.`;
    } else if (e.what === 'TYRE') {
      fact = 'Did not use at least two different specifications of dry-weather tyres during the race.'; inf = 'Breach of Article B6.3.4 of the FIA F1 Regulations.';
      dec = `${e.sec} second time penalty, added to the elapsed race time.`; why = `Car ${x.no} completed the race without using two different specifications of dry-weather tyres, and the race was not declared wet.`;
    } else if (e.what === 'UNSAFE RELEASE') {
      fact = 'Unsafe release from the pit stop.'; inf = e.sec ? 'Breach of Article B5.10.1 of the FIA F1 Regulations.' : 'Alleged breach of Article B5.10.1 of the FIA F1 Regulations.';
      dec = e.sec ? `${e.sec} second time penalty.` : 'No further action.';
      why = e.sec ? `Car ${x.no} was released into the path of another car in the fast lane, which had to take avoiding action. The Stewards impose the standard penalty for this offence.` : `Having reviewed the video evidence, the Stewards determined that the release of Car ${x.no} did not create an unsafe situation and take no further action.`;
    } else {
      fact = `Collision with Car ${o ? o.no + ' (' + o.name + ')' : ''}${e.turn ? ` at Turn ${e.turn}` : ''}.`;
      inf = e.sec ? 'Breach of Article 2d) of Chapter IV of Appendix L of the International Sporting Code.' : 'Alleged breach of Article 2d) of Chapter IV of Appendix L of the International Sporting Code.';
      dec = e.kind === 'DT' ? `Drive-through penalty${e.conv ? `, converted to ${e.conv} seconds added to the elapsed race time (Article B1.9.6c)` : ''}.<br>${fiaPPTxt(e)}` : e.kind === 'SG' ? `Ten second stop-and-go penalty${e.conv ? `, converted to ${e.conv} seconds added to the elapsed race time (Article B1.9.6c)` : ''}.<br>${fiaPPTxt(e)}` : e.kind === 'REP' ? `Reprimand (Driving).${e.repN ? `<br>This is the driver's ${fiaOrd(e.repN)} reprimand of the season${e.repGrid ? ' — the fifth, so a 10 grid place penalty at the next Race (Article B1.9.5f)' : ''}.` : ''}` : e.sec ? `${e.sec} second time penalty.<br>${e.ppTot != null ? fiaPPTxt(e) : `${e.sec >= 10 ? 2 : 1} penalty point${e.sec >= 10 ? 's' : ''}.`}` : 'No further action.';
      why = e.sec ? `The Stewards heard from the driver of Car ${x.no} and the team representative and reviewed video and telemetry evidence. The Stewards determined that the driver of Car ${x.no} was wholly or predominantly to blame for the collision and impose a ${e.sec} second time penalty.`
        : `The Stewards reviewed video and telemetry evidence and determined that no driver was wholly or predominantly to blame for the incident, which they consider a racing incident. They therefore take no further action.`;
    }
    return `<div class="fd-page">${docBrand()}${stwHead(doc, D, `The Team Manager,<br>${esc(x.team)}`)}<p class="fd-p">The Stewards, having received a report from the Race Director, have considered the following matter and determine the following:</p>
      ${stwKV([['No / Driver', `${x.no} - ${esc(x.name)}`], ['Competitor', esc(x.team)], ['Time', t], ['Session', sess], ['Fact', esc(fact)], ['Infringement', inf], ['Decision', dec], ['Reason', why]])}
      <div class="fd-note">${STW_NOTE}</div>${stwSigs()}</div>`;
  }
  return '';
}
const stwSigs = () => `<div class="fd-sigs"><b>The Stewards</b></div>`;
const _stw_paper = docPaper;
docPaper = function (doc) {
  const B = doc.body; if (B && /^stw-/.test(B.kind)) return stwPaper(doc, DOCV.set || WK.docs, B);
  return _stw_paper.apply(this, arguments);
};
