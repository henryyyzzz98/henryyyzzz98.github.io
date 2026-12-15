// ===================== The Time Hotel (a season-long championship format, switched on in the Season Planner) =====================
// No points, only Time. Everyone checks in with 24:00:00. Each weekend: the Saturday Time Trial (an out lap and three timed
// laps, classified by the best average; pole takes the Master Key), the Paddock Menu (buy upgrades with Time), the Sunday Time Race (pit-lane time, the
// Backmarker Bleed and DNFs drain the clock live; the finish pays out), then the Secret Ledger and the Check-Out: the Daily
// Room Charge is paid, anyone at 00:00:00 checks out, and if nobody does, the two lowest clocks (Master Key excepted) fight a
// 3-lap Sudden-Death Duel. In the last round the top 4 clocks race the Final Check-Out with head starts from their Time.
// Checked-out drivers keep racing as Guests: they take places but earn and lose nothing.
const TH_START = 1440;
const TH_ITEMS = [
  { k: 'aero', n: 'Suite-Level Aero / Chassis', c: 45, ic: '🛋️', fx: '−0.35 s a lap' },
  { k: 'soft', n: 'Fresh Soft Compound Allocation', c: 30, ic: '🔴', fx: '−0.5 s a lap for the first 12 laps' },
  { k: 'od', n: 'Overdrive Engine Mapping', c: 40, ic: '⚡', fx: '+15 km/h on the straights (about −0.25 s a lap), +15% DNF risk' },
  { k: 'vip', n: 'VIP Pit Crew Priority', c: 25, ic: '🛎️', fx: 'no botched stops, −0.8 s stationary' },
  { k: 'vault', n: 'Secret Time Vault Insurance', c: 60, ic: '🔐', fx: 'cancels one crash DNF penalty or a Check-Out' }];
const TH_PAY = p => p === 1 ? 160 : p === 2 ? 125 : p === 3 ? 100 : p <= 6 ? 70 : p <= 10 ? 40 : 10;
const TH_FINALISTS = 4;
const thOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.hotel === G0.year);
const thR = x => Math.round(x * 10) / 10;
const thD = id => G.drivers[id];
const thNm = id => (thD(id) || {}).name || id;
const thCd = id => (thD(id) || {}).code || id;
function thHMS(min) { const neg = min < 0, s = Math.round(Math.abs(min) * 60), p = n => String(n).padStart(2, '0'); return (neg ? '−' : '') + p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); }
const thHM = min => thHMS(min).slice(0, -3);
const thDM = v => { const a = Math.round(Math.abs(v)), sg = v > 0.05 ? '+' : v < -0.05 ? '−' : '±'; return sg + (a >= 60 ? Math.floor(a / 60) + 'h' + String(a % 60).padStart(2, '0') + 'm' : a + 'm'); };
const thDelta = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + thHMS(Math.abs(v)).replace(/^00:/, '');
// the Daily Room Charge rises through the season: 60 + 3 × the round number
const thCharge = r => 60 + 3 * (r != null ? r : (WK && WK.th ? WK.th.r + 1 : G.round + 1));
// the Elimination Target Curve: the most guests allowed to stay after round r, reaching the finalists' number after round N − 1
function thTarget(r) { const H = G.hotel, S = H && H.S0 ? H.S0 : thActive().length, N = G.cal.length; if (N <= 1) return TH_FINALISTS; return Math.max(TH_FINALISTS, Math.ceil(S - (S - TH_FINALISTS) * r / (N - 1))); }
const thDuelNext = W => (W && W.duels || []).find(d => !d.done) || null;

// ---------- commentary (the Time Hotel pack, 1950–2026) ----------
const TH_COMM = {
  intro: ["Welcome to {circuit} for the {year} season, where championships aren't won with points—they're bought with Time!", "The lobby doors are open at The Time Hotel! Every driver checks in with their remaining clock on the line today at {circuit}.", "From {year} machinery to the ticking hotel ledger, nobody can afford to waste a single second on track today.", "One bad pit stop, one lock-up, and your clock hits zero—welcome to the high-stakes Time Race at {circuit}!"],
  pole: ["{driver} claims Pole Position and secures the coveted Master Key—guaranteeing immunity from tomorrow's Check-Out!", "Sensational lap from {driver}! Sixty bonus minutes added to the clock, and the Master Key is safely in {team}'s pocket.", "Pure, unassisted pace from {driver} in the {year} spec car—Pole Position and total Check-Out protection for Sunday!"],
  lockout: ["Disaster for {driver}! Finishing in the bottom three strips fifteen minutes off the clock and locks them out of the Paddock Menu!", "The front desk slams shut on {driver}—no upgrades, minus fifteen minutes, and a long Sunday ahead at {circuit}."],
  aero: ["{driver} cashes in forty-five minutes at the front desk for Suite-Level Aero—hunting down big Sunday payout time!", "Big investment from {team}: {driver} spends precious hotel minutes for maximum downforce and lap-time edge."],
  od: ["High-stakes gamble! {driver} burns forty minutes on Overdrive Engine Mapping—maximum power, maximum mechanical peril!", "{driver} is pushing the {year} power unit to the absolute limit with Overdrive Mapping—it's podium or Check-Out!"],
  vault: ["{driver} quietly unlocks the Secret Time Vault for sixty minutes—buying insurance against disaster today."],
  start: ["It's lights out and away we go at {circuit}! Every second on track is now ticking directly off the hotel ledger!", "The {year} grid roars off the line! Guard your tyres, guard your clock, and stay out of the Check-Out zone!", "Clean launch from {driver}, immediately looking to protect that {time_balance} balance in the opening corners!"],
  pit: ["{driver} dives into the pit lane—every stationary second in that box is burning a full minute off their hotel clock!", "Mechanics swarm the {team} car! {time_delta} stationary—that's {time_delta} minutes shaved straight off {driver}'s balance!"],
  vip: ["Lightning service from {team}'s VIP Pit Crew! {driver} minimizes stationary time drain and rockets back out!", "Money—and Time—well spent on VIP Pit Priority as {driver} clears the box in record fashion!"],
  bleed: ["Trouble for {driver} running outside the top sixty percent—another two minutes bleed away from their clock on Lap {lap}!", "The Backmarker Bleed is eating {driver} alive! They need overtakes immediately or their hotel stay is over!"],
  mech: ["Heartbreak for {driver}! Mechanical failure in the {year} {team} machine—sixty minutes deducted from the clock!", "Smoke from the rear of {driver}'s car! Era reliability protection softens the blow, but sixty minutes vanish instantly!"],
  crash: ["Disaster at {circuit}! {driver} is into the barriers—a devastating one-hundred-and-twenty-minute crash penalty!", "Massive shunt for {driver}! Two full hours wiped off the Time Hotel balance in a split second!"],
  vaultOn: ["Unbelievable! {driver}'s Secret Time Vault activates automatically—completely nullifying the DNF penalty!", "What a foresight play by {team}! The Time Vault absorbs the impact and keeps {driver}'s clock alive!"],
  freeze: ["Rain intensifies past forty percent at {circuit}! Time Freeze is active—Backmarker Bleed is suspended!", "Slippery conditions trigger Time Freeze! Every clean overtake in this spray now pays five bonus minutes directly to the driver!", "{driver} threads the needle past {rival} in the wet—plus five minutes straight onto the hotel clock!"],
  happy: ["Safety Car deployed! Happy Hour is active in the pit lane—pit-stop time penalties are cut in half!", "Strategic opportunity under the Safety Car! {team} calls {driver} in to take advantage of half-price pit lane minutes!"],
  red: ["Red Flag! The race is halted before seventy-five percent distance—fifty percent of pre-race upgrade time is refunded for the sprint!", "Clocks reset at {circuit}! Drivers receive half their Paddock Menu spend back ahead of the standing restart!"],
  transfer: ["Drama in the Secret Ledger! {team} orders a covert transfer—{rival} donates {time_delta} to keep {driver} in the tournament!", "Pure team solidarity! {driver} receives a last-second lifeline of {time_delta} during the Secret Ledger window!"],
  checkout: ["The Daily Room Charge strikes! {driver}'s clock hits 00:00:00—they have officially Checked Out of The Time Hotel!", "Out of time and out of the championship! {driver} packs their bags at {circuit} as the clock hits zero!"],
  duelCall: ["Nobody hit zero naturally! By hotel law, {driver} and {rival} are summoned to the grid for a 3-Lap Sudden-Death Check-Out Duel!", "Equalized spec cars, three laps, winner survives and loser checks out immediately—{driver} versus {rival} for survival!"],
  finale: ["Four finalists, one crown! {driver} converts their stored Time advantage into a massive head start for the Final Check-Out!", "All season long they hoarded every minute—now {driver} crosses the line to win The Time Hotel World Championship!"],
  lap1: ["Lap 1 of {total_laps} at {circuit}: {driver} leads the charge into Turn 1 with {time_balance} banked on the clock!", "Wheel-to-wheel through the opening sector on Lap 1—nobody wants to fall into the Backmarker Bleed zone early!"],
  early: ["Lap {lap}: {driver} sets a blistering pace, protecting their podium payout window while {rival} closes within DRS range.", "Lap {lap}: Clean air is gold—and minutes—as {driver} stretches the gap over {rival} to {time_delta}.", "Lap {lap}: {driver} is nursing tyres carefully, trying to avoid an expensive early stop in the pit lane."],
  mid: ["Lap {lap} of {total_laps}: Strategy divergence! {driver} stays out on worn rubber while {rival} gambles on a pit stop.", "Lap {lap}: Every five laps in the bottom forty percent costs two minutes—{driver} is desperate to pass {rival} right now!", "Lap {lap}: Fierce battle for 6th place between {driver} and {rival}—an eighty-minute payout is on the line!", "Lap {lap}: {driver} puts that Paddock Menu aero upgrade to work, sweeping around the outside of {rival}!"],
  closing: ["Lap {lap} of {total_laps}: Five laps to go! {driver} is pushing the {year} car to the ragged edge to lock in top-three Time!", "Lap {lap}: Clock management mode for {driver}—bringing the car home cleanly is worth more than a risky lunge.", "Final lap at {circuit}! {driver} rounds the last corner to bank maximum Time Hotel minutes at the checkered flag!"],
  rain: ["Lap {lap}: Heavy rain hits {circuit}! Time Freeze engages—suddenly overtaking is a five-minute goldmine!", "Lap {lap}: Spray fills the air as {driver} tiptoes through the braking zone, hunting for wet-weather overtake bonuses."],
  wetPass: ["Lap {lap}: Brave move down the inside! {driver} clears {rival} in the spray and pockets five instant bonus minutes!", "Lap {lap}: Masterclass in car control from {driver}! Another wet-weather overtake adds five minutes straight to the ledger!", "Lap {lap}: {rival} slides wide on the damp curbing, and {driver} pounces to steal both track position and five bonus minutes!"],
  wetSurv: ["Lap {lap}: Aquaplaning risk is off the charts at {circuit}—{driver} modulates the throttle to avoid a two-hour crash penalty.", "Lap {lap}: Even without the Backmarker Bleed, {driver} needs a top-ten finish to pay tonight's Daily Room Charge."],
  duel1: ["Duel Lap 1 of 3: Equalized cars launch off the line! {driver} grabs the inside line into Turn 1 ahead of {rival}!", "Duel Lap 1 of 3: Neck and neck! Neither {driver} nor {rival} has a car advantage—pure driver skill decides who stays in the hotel!"],
  duel2: ["Duel Lap 2 of 3: {rival} throws it down the inside under braking! Side-by-side through the chicane with survival on the line!", "Duel Lap 2 of 3: One mistake ends the entire season—{driver} defends aggressively while {rival} looks for a switchback!"],
  duel3: ["Final Duel Lap: Out of the final corner to the line—{driver} holds off {rival} by {time_delta} to survive! {rival} Checks Out!", "Final Duel Lap: Heartbreak at the stripe! {rival} snatches victory at the last second, sending {driver} out of The Time Hotel!"]
};
function thLine(cat, v, i) {
  const L = TH_COMM[cat]; if (!L || !L.length) return null;
  const base = { circuit: WK && WK.track ? WK.track.name || WK.track.short : '', year: G.year, total_laps: RACE ? RACE.laps : '' };
  const t = L[i != null ? Math.min(i, L.length - 1) : Math.floor(Math.random() * L.length)];
  const s = t.replace(/\{(\w+)\}/g, (m, k) => { const x = (v && v[k] != null) ? v[k] : base[k]; return x != null && x !== '' ? x : m; });
  return /\{\w+\}/.test(s) ? null : s;
}
function thSay(cat, v, opt) {
  const s = thLine(cat, v, opt && opt.i); if (!s) return null;
  const H = G.hotel; if (H) { H.comm.push({ r: thRnd(), s }); if (H.comm.length > 300) H.comm.shift(); }
  if (opt && opt.race && RACE === opt.race) {
    if (opt.log !== false) opt.race.msg('🏨 ' + s, !!opt.big);
    if (typeof bcComm === 'function') { try { bcComm('pbp', s, opt.prio || 2); } catch (e) { } }
  }
  return s;
}
const thVars = (id, x) => { const d = thD(id), t = d && (G.teams[d.team] || {}); return Object.assign({ driver: thNm(id), team: t ? t.name : '', time_balance: thHMS((G.hotel.T[id] || 0)) }, x || {}); };

// every other weekend format is off in a Time Hotel season, and so is The Ladder
isCW = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isCW);
isAR = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isAR);
isCC = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isCC);
isWC = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (thOn(G0)) return false; return prev.apply(this, arguments); }; })(isSprintRound);

// ---------- the hotel register ----------
function thInit() {
  if (!thOn()) return null;
  if (G.hotel && G.hotel.year === G.year) return G.hotel;
  const H = G.hotel = { v: 2, year: G.year, pool: [], T: {}, st: {}, outAt: {}, hist: [], comm: [], fin: null, joined: {} };
  Object.values(G.drivers).filter(d => d.team && !d.retired && d.crOut !== G.year).forEach(d => thCheckIn(d.id));
  H.comm.push({ r: 1, s: `🏨 The Time Hotel ${G.year}: ${H.pool.length} drivers check in with 24:00:00 each. Daily Room Charge 60 + 3 × the round number (63 minutes after Round 1, ${60 + 3 * G.cal.length} by Round ${G.cal.length}).` });
  return H;
}
function thCheckIn(id) { const H = G.hotel; if (!G.drivers[id] || H.pool.includes(id)) return; H.pool.push(id); H.T[id] = TH_START; H.st[id] = 'in'; G.drivers[id].pts = TH_START; }
const thActive = () => { const H = G.hotel; return H ? H.pool.filter(id => H.st[id] === 'in') : []; };
const thRnd = () => WK && WK.th ? WK.th.r + 1 : G.round + 1;
const thIn = id => !!(G.hotel && G.hotel.st[id] === 'in');
const thRank = () => { const H = G.hotel; return thActive().sort((a, b) => H.T[b] - H.T[a]); };
function thOrder() {
  const H = G.hotel; if (!H) return [];
  const fin = H.fin ? H.fin.slice() : [], act = thRank().filter(id => !fin.includes(id));
  const outs = H.pool.filter(id => H.st[id] === 'out' && !fin.includes(id)).sort((a, b) => (H.outAt[b].k - H.outAt[a].k));
  return fin.concat(act, outs);
}
function thOut(id, how) { const H = G.hotel; if (H.st[id] !== 'in') return; H.st[id] = 'out'; H.T[id] = 0; H.outAt[id] = { k: thRnd() * 100 + Object.keys(H.outAt).length, round: thRnd(), how }; if (G.drivers[id]) G.drivers[id].pts = 0; }
// a change to a driver's clock, with its line in this weekend's account; hitting zero is an immediate Check-Out (the Vault can stop it)
function thAdd(id, label, v, race) {
  const H = G.hotel, W = WK && WK.th; if (!H || !thIn(id) || !v) return 0;
  v = thR(v); H.T[id] = thR(H.T[id] + v);
  if (W) { const P = W.parts[id] = W.parts[id] || []; const last = P[P.length - 1]; const same = P.find(x => x[0] === label && /^(Pit lane time|Backmarker|Wet)/.test(label)); if (same) same[1] = thR(same[1] + v); else P.push([label, v]); }
  if (H.T[id] <= 0) {
    if (W && W.menu[id] && W.menu[id].vault && !W.vaultUsed[id]) { W.vaultUsed[id] = 1; const back = thR(1 - H.T[id]); H.T[id] = 1; (W.parts[id] = W.parts[id] || []).push(['Time Vault: Check-Out cancelled', back]); thSay('vaultOn', thVars(id), { race, big: true }); }
    else if (thActive().length <= TH_FINALISTS) { const back = thR(1 / 60 - H.T[id]); H.T[id] = thR(1 / 60 * 10) / 10 || 0.02; if (W) (W.parts[id] = W.parts[id] || []).push(['Finalist protection: held at 00:00:01', back]); }
    else { thOut(id, `Clock hit 00:00:00 (${label})`); if (W) W.outNow.push(id); thSay('checkout', thVars(id), { race, big: true }); }
  }
  if (G.drivers[id]) G.drivers[id].pts = Math.max(0, Math.round(H.T[id]));
  return v;
}
standingsDrivers = (function (prev) { return function (G0, upto, ptsOf) {
  if (ptsOf || !thOn(G0) || !G0.hotel || G0.hotel.year !== G0.year) return prev.apply(this, arguments);
  const ord = thOrder(), idx = new Map(ord.map((id, i) => [id, i]));
  return prev.call(this, G0, upto, d => idx.has(d.id) ? 1e7 - idx.get(d.id) : -1e7 + (d.pts || 0));
}; })(standingsDrivers);
// the standings table's per-round change column (the Ladder's, fed with minutes)
function thStandLD(S) {
  const H = G.hotel; if (!thOn() || !H || H.year !== S.year) return null;
  return { v: 2, isTH: true, hist: H.hist.filter(h => !h.final).map(h => ({ round: h.round, st: 0, rows: h.rows.map(r => ({ id: r.id, before: r.before, after: r.after })) })) };
}

// the HQ home page: the hotel's clocks in place of the title fight and the championship tables
function thHqCard(n, me) {
  const H = G.hotel; if (!H || H.year !== G.year) return '';
  const ord = thOrder(), rows = ord.slice(0, Math.max(n, TH_FINALISTS + 6)).map((id, i) => { const d = thD(id); if (!d) return ''; return `<tr class="${me(d) ? 'me' : ''}" style="${H.st[id] === 'in' ? '' : 'opacity:.5'}"><td>${i + 1}</td><td>${tbar(d.team)}${esc(d.name)}</td><td style="text-align:right">${H.fin && H.fin[0] === id ? '🏆 ' : ''}${thHMS(H.T[id] || 0)}</td></tr>`; }).join('');
  return `<div class="card"><h3>🏨 The Time Hotel</h3><div class="mut small">${H.fin ? '🏆 ' + esc(thNm(H.fin[0])) + ' is the champion.' : `${thActive().length} guests checked in · ${G.round < G.cal.length - 1 ? 'Daily Room Charge after Round ' + (G.round + 1) + ': ' + thCharge(G.round + 1) + ' min' : 'next: the Final Check-Out'}`}</div><table>${rows}</table>${ord.length > Math.max(n, TH_FINALISTS + 6) ? `<div class="small mut">+ ${ord.length - Math.max(n, TH_FINALISTS + 6)} more in the Standings tab</div>` : ''}</div>`;
}
// ---------- the season planner ----------
viewSprintPlanner = (function (prev) { return function () {
  let h = prev.apply(this, arguments);
  if (!G || !G.timeline) return h;
  if (SPRP.th == null) SPRP.th = !!(G.cr && (G.cr.hotel === G.year || G.cr.hotel === G.year - 1));
  const N = G.cal.length, card = `<div class="ld-plan th-plan ${SPRP.th ? 'on' : ''}"><div class="ld-ph"><b>🏨 The Time Hotel</b><span class="dk-mut">a championship of Time instead of points</span><span class="sp"></span><button class="${SPRP.th ? 'pri' : ''}" data-a="thtog">${SPRP.th ? '✓ The Time Hotel is ON' : 'Turn The Time Hotel on'}</button></div>${SPRP.th ? `<div class="dk-mut small">Everyone checks in with 24:00:00. Each weekend: a Time Trial of 3 timed laps, classified by the best average (pole wins the Master Key), the Paddock Menu (upgrades bought with Time), the Time Race (pit time, the Backmarker Bleed and DNFs drain the clock; the finish pays out), then the Secret Ledger and the Check-Out: a Daily Room Charge of 60 + 3 × the round number (63 minutes after Round 1, ${60 + 3 * N} by Round ${N}), and 3-lap Sudden-Death Duels whenever the field is above the Elimination Target Curve, which narrows it to ${TH_FINALISTS} by Round ${Math.max(1, N - 1)}. The last round is the Final Check-Out for the top ${TH_FINALISTS} clocks. Checked-out drivers keep racing as Guests.</div>` : ''}</div>`;
  const i = h.indexOf('<div class="row spp-tools">');
  h = i >= 0 ? h.slice(0, i) + card + h.slice(i) : card + h;
  if (!SPRP.th) return h;
  const a = h.indexOf('<div class="row spp-tools">'), b = h.lastIndexOf('<div class="row" style="margin-top:14px">');
  if (a < 0 || b < a) return h;
  return h.slice(0, a) + `<div class="ld-lockn">🔒 While The Time Hotel is on, The Ladder and the sprint, Head To Head, World Cup, Constructor's Challenge, Amazing Race and Class Wars weekends are off, qualifying is the 3-lap best-average Time Trial, and the Lottery Draw is paused for the season.</div><div class="ld-lock">` + h.slice(a, b) + '</div>' + h.slice(b);
}; })(viewSprintPlanner);
A.thtog = () => { SPRP.th = !SPRP.th; if (SPRP.th) { SPRP.ld = false; [sprPlanSet, sprH2Set, sprWCSet, sprCCSet, sprARSet, sprCWSet].forEach(f => { try { f().clear(); } catch (e) { } }); } render(); };
A.ldtog = (function (prev) { return function () { prev.apply(this, arguments); if (SPRP.ld) { SPRP.th = false; render(); } }; })(A.ldtog);
A.sprtog = (function (prev) { return function () { if (SPRP && SPRP.th) return toast('🏨 The Time Hotel is on: every round is a Time Hotel round'); return prev.apply(this, arguments); }; })(A.sprtog);
A.sprall = (function (prev) { return function () { if (SPRP && SPRP.th) return toast('🏨 The Time Hotel is on: every round is a Time Hotel round'); return prev.apply(this, arguments); }; })(A.sprall);
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.th; if (on) SPRP.ld = false;
  const r = prev.apply(this, arguments);
  G.cr = G.cr || {};
  if (on) { G.cr.hotel = G.year; if (G.cr.ladder === G.year) delete G.cr.ladder; ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => G.cr[k] = []); G.sprPlanY = G.year; thInit(); if (typeof ldModesOff === 'function') ldModesOff(); }
  else if (G.cr.hotel === G.year) delete G.cr.hotel;
  SPRP.th = null; autosave(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function (i) {
  if (thOn()) { const fin = i === G.cal.length - 1; return { k: 'th', ic: '🏨', s: fin ? 'FIN' : 'TH', l: fin ? 'The Time Hotel · the Final Check-Out' : 'The Time Hotel · Time Trial, Time Race, Check-Out' }; }
  return prev.apply(this, arguments);
}; })(rdFmt);
crCells = (function (prev) { return function (r, ctx) {
  const h = prev.apply(this, arguments);
  if (ctx !== 'g' || !thOn()) return h;
  const i = h.indexOf('<div class="cr-cell on"><label class="cr-h"><b>🗓️ Weekend formats</b></label>'); if (i < 0) return h;
  let depth = 0, j = i;
  for (; j < h.length; j++) { if (h.startsWith('<div', j)) depth++; else if (h.startsWith('</div>', j)) { depth--; if (depth === 0) { j += 6; break; } } }
  return h.slice(0, i) + `<div class="cr-cell on"><label class="cr-h"><b>🗓️ Weekend formats</b></label><div class="small cr-note">🏨 The Time Hotel runs this season: every round is a Time Hotel weekend, so the other weekend formats are off.</div></div>` + h.slice(j);
}; })(crCells);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || el.dataset.lot !== 'on' || el.dataset.lctx !== 'game' || !thOn()) return;
  if (el.checked) { e.stopImmediatePropagation(); el.checked = false; toast('🏨 The Lottery Draw is paused while The Time Hotel runs'); }
}, true);

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (WK && thOn()) {
    const H = thInit();
    if (!H.lineFix) {   // the hotel's guests are the drivers who start the season
      H.lineFix = 1; const ent = new Set(WK.entries.map(e => e.d.id));
      WK.entries.forEach(e => thCheckIn(e.d.id));
      H.pool.filter(id => !ent.has(id)).forEach(id => { H.pool = H.pool.filter(x => x !== id); delete H.T[id]; delete H.st[id]; if (G.drivers[id]) G.drivers[id].pts = 0; });
      H.S0 = H.pool.length;
    }
    WK.th = { r: G.round, final: G.round === G.cal.length - 1, seq: [{ t: 'tt' }, { t: 'gp' }], k: 0, cur: null, sres: {}, menu: {}, lockout: [], key: null, parts: {}, before: Object.assign({}, H.T), spent: {}, vaultUsed: {}, outNow: [], ledger: [], co: null, duels: [], lock: false };
  }
  return r;
}; })(startWeekend);
const thMine = id => { const e = WK && WK.entries.find(x => x.d.id === id); return !!(e && isMine(e)); };
const thEntered = id => !!(WK && WK.entries.some(e => e.d.id === id));
function thNext(W) { return W.seq && W.k < W.seq.length ? W.seq[W.k] : null; }
// no normal qualifying: practice leads to the Time Trial
A.toquali = (function (prev) { return function (q) {
  if (!WK || !WK.th || !thOn()) return prev.apply(this, arguments);
  const ord = thOrder(), ix = id => { const i = ord.indexOf(id); return i < 0 ? 999 : i; };
  WK.grid = WK.entries.slice().sort((a, b) => ix(a.d.id) - ix(b.d.id));
  WK.stage = 'grid';
  if (q !== true) { render(); window.scrollTo(0, 0); }
}; })(A.toquali);
A.autorace = (function (prev) { return function () {
  if (!WK || !WK.th) return prev.apply(this, arguments);
  let guard = 0;
  while (!['grid', 'wbreak', 'race', 'results'].includes(WK.stage) && guard++ < 30) {
    if (WK.stage === 'fp') { if (WK.session <= WK.sessions) A.runfp(true); else A.toquali(true); }
    else if (WK.stage === 'squali' || WK.stage === 'quali') A.toquali(true);
    else break;
  }
  render(); window.scrollTo(0, 0);
}; })(A.autorace);
// ---------- the Paddock Menu: the AI's purchases (their suggestion for your drivers) ----------
function thAiMenu(id) {
  const W = WK.th, H = G.hotel, b = H.T[id], m = {}; if (W.lockout.includes(id) || !thIn(id)) return m;
  const ot = (WK.track && WK.track.ot) || 0.3, big = ot >= 0.45 || W.final, reserve = thCharge() + 45;
  if (b > 1200) { if (big) { m.vip = 1; m.soft = 1; } }
  else if (b >= 480) { m.aero = 1; if (b > 800) m.soft = 1; }
  else { m.od = 1; m.aero = 1; if (b > 300) m.vault = 1; }
  let cost = TH_ITEMS.reduce((s, it) => s + (m[it.k] ? it.c : 0), 0);
  for (const k of ['vault', 'soft', 'vip', 'aero', 'od']) { if (b - cost >= reserve) break; if (m[k]) { delete m[k]; cost -= TH_ITEMS.find(x => x.k === k).c; } }
  return m;
}
const thCost = m => TH_ITEMS.reduce((s, it) => s + (m && m[it.k] ? it.c : 0), 0);
A.thmenu = el => {
  const W = WK.th, id = el.dataset.d, k = el.dataset.k; if (W.lock || W.lockout.includes(id) || !thMine(id)) return;
  const m = W.menu[id] = W.menu[id] || {}; if (m[k]) delete m[k]; else { if (thCost(m) + TH_ITEMS.find(x => x.k === k).c > G.hotel.T[id] - 1) return toast('Not enough Time on the clock'); m[k] = 1; }
  wcKeepScroll(() => { autosave(); render(); });
};
// lock the menu and pay for it as the Time Race forms up
function thLockMenu() {
  const W = WK.th; if (W.lock) return; W.lock = true;
  thActive().filter(thEntered).forEach(id => {
    if (!thMine(id) || !W.menu[id]) W.menu[id] = thAiMenu(id);
    const m = W.menu[id], c = thCost(m); if (!c) return;
    W.spent[id] = c; thAdd(id, `Paddock Menu: ${TH_ITEMS.filter(it => m[it.k]).map(it => it.ic + ' ' + it.n.split(' ')[0]).join(', ')}`, -c);
  });
  // the commentary picks up the big purchases
  const said = {}; thActive().forEach(id => { const m = W.menu[id] || {}; ['od', 'aero', 'vault'].forEach(k => { if (m[k] && !said[k] && Math.random() < 0.7) { said[k] = 1; thSay(k, thVars(id)); } }); });
  if (W.final) thFinalists(W);
}
function thFinalists(W) {
  const r = thRank().filter(thEntered).slice(0, TH_FINALISTS), base = r.length ? G.hotel.T[r[r.length - 1]] : 0;
  W.fin = r.map(id => ({ id, hs: Math.min(60, thR((G.hotel.T[id] - base) / 10 * 0.5)) }));
  if (r[0]) thSay('finale', thVars(r[0]), { i: 0 });
}
A.startrace = (function (prev) { return function (q) {
  const W = WK && WK.th;
  if (!W || (WK.stage !== 'grid' && WK.stage !== 'wbreak')) return prev.apply(this, arguments);
  const D = thDuelNext(W), it = D && W.co ? { t: 'duel' } : thNext(W); if (!it) return;
  W.cur = it.t;
  const ent = id => WK.entries.find(e => e.d.id === id), keep = WK.grid;
  if (it.t === 'tt') { const ord = thOrder(), ix = id => { const i = ord.indexOf(id); return i < 0 ? 999 : i; }; WK.grid = WK.entries.slice().sort((a, b) => ix(a.d.id) - ix(b.d.id)); }
  if (it.t === 'gp') {
    thLockMenu();
    const tt = (W.sres.tt || []).map(r => r.id), ix = id => { const i = tt.indexOf(id); return i < 0 ? 999 : i; };
    let g = WK.entries.slice().sort((a, b) => ix(a.d.id) - ix(b.d.id));
    if (W.final && W.fin) { const f = W.fin.map(x => x.id); g = f.map(ent).filter(Boolean).concat(g.filter(e => !f.includes(e.d.id))); }   // grid slot priority for the finalists
    WK.grid = g; WK.clockOff = 0;
  }
  if (it.t === 'duel') { WK.grid = [D.a, D.b].map(ent).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak'; }
  try { prev.call(this, q); } finally { if (it.t !== 'gp') WK.grid = keep; else WK.grid = WK.grid; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.th || !WK.th.cur) return;
  const W = WK.th, t = W.cur; race.th = { sess: t, wet: 0 };
  if (t === 'tt' || t === 'duel') race.rules = Object.assign({}, race.rules, { twoCompound: false });   // no pit stops in a Time Trial or a duel, so no two-compound rule
  if (t === 'tt') { race.laps = 4; race.th.timed = true; race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } }); race.msg(`🏨 The Time Hotel · Saturday Time Trial ("Check-In Sprint") · an out lap and three timed laps, classified by the best average of the three, no upgrades. Pole: +60 min and the Master Key; P2–P3 +40; top half +20; bottom three −15 and locked out of the Paddock Menu.`, true); thSay('intro', {}, { race, i: 1 }); }
  if (t === 'duel') { const D = thDuelNext(W); race.laps = 3; race.th.duel = [D.a, D.b]; race.th.dk = W.duels.indexOf(D); race.cars.forEach(c => { if (c.out) { c.out = null; c.dnfLap = null; } }); race.msg(`⚔️ The Time Hotel · Sudden-Death Check-Out Duel${W.duels.length > 1 ? ' ' + (race.th.dk + 1) + ' of ' + W.duels.length : ''} · ${thCd(D.a)} v ${thCd(D.b)} · 3 laps in equalized spec cars. The loser checks out.`, true); }
  if (t === 'gp') {
    race.th.fin = W.final && W.fin ? W.fin : null;
    race.cars.forEach(c => { c.thUp = thIn(c.d.id) ? (W.menu[c.d.id] || {}) : {}; });
    race.msg(W.final ? `🏁 The Time Hotel · the Final Check-Out · finalists ${(W.fin || []).map(x => `${thCd(x.id)}${x.hs ? ' (+' + x.hs.toFixed(1) + ' s head start)' : ''}`).join(', ')}. The first finalist across the line is champion.` : `🏨 The Time Hotel · the Time Race · pit-lane time 1 min a stationary second, the Backmarker Bleed (outside the top 60%: −2 min every 5 laps), DNFs −60 / −120. The finish pays out.`, true);
  }
});
// the cars: upgrades, the equalized duel cars, a timed out lap + flying lap
const _th_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _th_lapTime.apply(this, arguments);
  if (!this.th) return lt;
  const u = c.thUp;
  if (u && this.th.sess === 'gp') { if (u.aero) lt -= 0.35; if (u.soft && c.laps < 12) lt -= 0.5; if (u.od) lt -= 0.25; }
  if (this.th.duel && this.th.duel.includes(c.d.id)) { const cs = this.th.duel.map(x => { const k = this.cars.find(y => y.d.id === x); return k ? (k.t.aero || 80) + (k.t.chassis || 80) : 160; }), avg = (cs[0] + (cs[1] ?? cs[0])) / 2; lt += (((c.t.aero || 80) + (c.t.chassis || 80)) - avg) * 0.04; }
  return lt;
};
const _th_onLapT = Race.prototype.onLap;
Race.prototype.onLap = function (c) {
  if (!this.th || !this.th.timed) return _th_onLapT.apply(this, arguments);
  const ch = this.chequered; if (ch && c.laps < this.laps) this.chequered = false;
  try { return _th_onLapT.apply(this, arguments); } finally { if (ch) this.chequered = true; }
};
const _th_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) {
  if (this.th && (this.th.timed || this.th.duel) && !wcEmergency(this, c)) { c.pitReq = null; return; }
  if (this.th && c.thUp && c.thUp.vip) { const o = simC; simC = k => k === 'pitFail' ? 0 : o(k); try { return _th_doPit.apply(this, arguments); } finally { simC = o; } }
  return _th_doPit.apply(this, arguments);
};
const _th_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (this.th && (this.th.timed || this.th.duel) && !wcEmergency(this, c)) return null; return _th_aiPit.apply(this, arguments); };
// the live clock: pit-lane time (half price under the Safety Car), VIP stops
hxChain('onPit', (race, c, comp, svc) => {
  if (!race.th || race.th.sess !== 'gp' || race.th.fin || !thIn(c.d.id)) return;
  let s = svc || 0; if (c.thUp && c.thUp.vip) { c.pitT = Math.max(0.5, c.pitT - 0.8); s = Math.max(0, s - 0.8); }
  const rate = race.sc ? 0.5 : 1, v = thR(s * rate);
  thAdd(c.d.id, race.sc ? 'Pit lane time (Happy Hour, half price)' : 'Pit lane time', -v, race);
  if (c.thUp && c.thUp.vip && Math.random() < 0.5) thSay('vip', thVars(c.d.id), { race, log: false });
  else if ((c.player || c.fav || Math.random() < 0.15)) thSay('pit', thVars(c.d.id, { time_delta: s.toFixed(1) }), { race, log: false });
});
// DNFs: −60 mechanical, −120 crash (the Vault cancels a crash penalty)
const _th_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why) {
  const was = !c.out; const r = _th_retire.apply(this, arguments);
  try {
    if (was && this.th && this.th.sess === 'gp' && !this.th.fin && thIn(c.d.id) && this === RACE) {
      const crash = /crash|collid|contact|wall|accident|spun|spin|barrier|shunt|off/i.test(String(why || '')), W = WK.th;
      if (crash && W.menu[c.d.id] && W.menu[c.d.id].vault && !W.vaultUsed[c.d.id]) { W.vaultUsed[c.d.id] = 1; (W.parts[c.d.id] = W.parts[c.d.id] || []).push(['Crash DNF: cancelled by the Time Vault', 0]); thSay('vaultOn', thVars(c.d.id), { race: this, big: true }); }
      else { thAdd(c.d.id, crash ? 'Crash / spin DNF' : 'Mechanical DNF', crash ? -120 : -60, this); thSay(crash ? 'crash' : 'mech', thVars(c.d.id), { race: this, log: false }); }
    }
  } catch (e) { }
  return r;
};
hxChain('onLap', (race, c, n) => {
  if (!race.th || race.th.sess !== 'gp' || c.out) return;
  const W = WK.th;
  if (c.thUp && c.thUp.od && n >= 1 && n < race.laps && Math.random() < 0.08 / Math.max(10, race.laps)) race.retire(c, 'Engine failure (Overdrive Engine Mapping)');
  const lead = race.order().find(x => !x.out); if (c !== lead) return;
  const wet = (race.wet || 0) > 0.4;
  if (wet && !race.th.frz) { race.th.frz = 1; thSay('freeze', {}, { race, i: 0, big: true }); thSay('rain', thVars(c.d.id, { lap: n }), { race, log: false }); }
  if (!wet && race.th.frz) race.th.frz = 0;
  if (race.th.fin) { thLapComm(race, n); return; }
  // the Backmarker Bleed: every 5 laps, outside the top 60% of the running cars (frozen in the wet)
  if (n > 0 && n % 5 === 0 && !wet && race.th.bled !== n) {
    race.th.bled = n; const run = race.order().filter(x => !x.out && !x.finished), cut = Math.ceil(run.length * 0.6);
    const hit = run.slice(cut).filter(x => thIn(x.d.id));
    hit.forEach(x => thAdd(x.d.id, 'Backmarker Bleed', -2, race));
    if (hit.length) { const v = hit.find(x => x.player || x.fav) || hit[0]; thSay('bleed', thVars(v.d.id, { lap: n }), { race, log: false }); }
  }
  thLapComm(race, n);
});
function thLapComm(race, n) {
  const ord = race.order().filter(x => !x.out), L = race.laps, a = ord[0], b = ord[1]; if (!a) return;
  const v = x => thVars(x.d.id, { lap: n, rival: b ? b.d.name : '', time_delta: b ? (Math.max(0.1, (a.dist - b.dist) / (race.L / a.curLT))).toFixed(1) + ' s' : '' });
  const wet = (race.wet || 0) > 0.4;
  if (n === 1) return thSay('lap1', v(a), { race, log: false });
  if (wet && n % 7 === 0) return thSay('wetSurv', thVars(ord[Math.min(ord.length - 1, 8)].d.id, { lap: n }), { race, log: false });
  if (n <= 10 && n % 3 === 1) return thSay('early', v(a), { race, log: false });
  if (n > 10 && n < L - 5 && n % 6 === 0) { const i = 4 + Math.floor(Math.random() * 3), x = ord[Math.min(ord.length - 1, i)], y = ord[Math.min(ord.length - 1, i + 1)]; return thSay('mid', thVars(x.d.id, { lap: n, rival: y ? y.d.name : '' }), { race, log: false }); }
  if (n === L - 5) return thSay('closing', v(a), { race, log: false, i: 0 });
  if (n === L - 1) return thSay('closing', v(a), { race, log: false, i: 2 });
}
// wet-weather overtakes (+5 min), the Safety Car's Happy Hour, the red flag refund, the finale head starts, the duel commentary
hxChain('onStep', (race, dt) => {
  if (!race.th || race.t < 0) return;
  const W = WK && WK.th; if (!W) return;
  if (race.th.sess === 'gp' && !race.th.fin) {
    if ((race.wet || 0) > 0.4) race.cars.forEach(c => {
      if (c.lastPassT == null || c._thPT === c.lastPassT) return; c._thPT = c.lastPassT;
      const o = race.cars.find(x => x.d.id === c.lastPassOver); if (!o || o.out || o.pitT > 0 || c.laps < 1 || !thIn(c.d.id)) return;
      thAdd(c.d.id, 'Wet-weather overtakes (Time Freeze)', 5, race);
      if (Math.random() < 0.3) thSay('wetPass', thVars(c.d.id, { lap: c.laps + 1, rival: o.d.name }), { race, log: false });
    }); else race.cars.forEach(c => { c._thPT = c.lastPassT; });
    if (race.sc && !race.th.sc) { race.th.sc = 1; const c = race.order().find(x => !x.out && thIn(x.d.id)); thSay('happy', c ? thVars(c.d.id) : {}, { race, i: c ? undefined : 0 }); }
    if (!race.sc) race.th.sc = 0;
    if (race.red && !race.th.red && race.leaderLap < race.laps * 0.75) {
      race.th.red = 1; Object.entries(W.spent).forEach(([id, c]) => { if (c > 0) thAdd(id, 'Red Flag Clock Reset: 50% of the Paddock Menu refunded', c * 0.5, race); });
      thSay('red', {}, { race, big: true });
    }
  }
  if (race.th.sess === 'gp' && race.th.fin && race.started && !race.th.hsDone && race.t > 0) {   // the head starts: the finalists are released ahead by their Time advantage
    race.th.hsDone = 1; race.th.fin.forEach(f => { const c = race.cars.find(x => x.d.id === f.id); if (c && f.hs > 0) c.dist += Math.min(race.L * 0.8, f.hs * race.L / Math.max(60, c.curLT || race.track.base || 90)); });
  }
  if (race.th.duel) { const lead = race.order().find(x => !x.out); if (lead && lead.laps !== race.th.dl && lead.laps < 2) { race.th.dl = lead.laps; const o = race.order().filter(x => !x.out); const v = thVars(o[0].d.id, { rival: o[1] ? o[1].d.name : '' }); thSay(lead.laps === 0 ? 'duel1' : 'duel2', v, { race, log: false }); } }
});

// ---------- the sessions end ----------
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.th;
  if (!R || R.sprint || !R.th || !W) return prev.apply(this, arguments);
  const t = R.th.sess;
  if (t === 'tt') {
    cancelAnimationFrame(raf);
    const rows = thTTRows(R);
    W.sres.tt = rows; thTTSettle(W, rows, R);
    W.k++; W.cur = null; WK.stage = 'wbreak'; RACE = null; autosave(); render(); window.scrollTo(0, 0); return;
  }
  if (t === 'duel') {
    cancelAnimationFrame(raf);
    const ord = R.order(), cls = ord.filter(c => !c.out).concat(ord.filter(c => c.out)), D = W.duels[R.th.dk], w = cls[0] ? cls[0].d.id : D.a, l = w === D.a ? D.b : D.a;
    const gap = cls[1] && cls[0].finishT != null && cls[1].finishT != null ? (cls[1].finishT - cls[0].finishT).toFixed(3) + ' s' : 'the line';
    D.w = w; D.l = l; D.gap = gap; D.done = true;
    thSay('duel3', thVars(w, { rival: thNm(l), time_delta: gap }), { race: R, i: 0, big: true });
    const before = G.hotel.T[l]; thOut(l, `Lost the Sudden-Death Check-Out Duel to ${thNm(w)}`); thHistOut(l, before);
    W.cur = null; RACE = TH_GP && TH_GP.wk === WK ? TH_GP : null; WK.stage = 'results'; autosave(); render(); window.scrollTo(0, 0); return;
  }
  W.cur = null; TH_GP = R;
  return prev.apply(this, arguments);
}; })(finishRace);
let TH_GP = null;
// the Time Trial: three timed laps after the out lap; the best average wins (a driver with a deleted lap ranks behind every full set of three)
function thTTRows(R) {
  const rows = R.cars.map(c => { const s = cwStat(R, c); return { id: c.d.id, time: s.avg, cnt: s.valid, done: s.done, del: s.laps.some(x => x.del), out: c.out || null, tl: s.laps.map(x => x.t), tf: s.laps.map(x => x.del ? 'd' : '') }; });
  const k = r => (r.out ? 1e8 : 0) + (r.time == null ? 1e7 : 0) - (r.cnt || 0) * 1e4 + (r.time || 0);
  return rows.sort((a, b) => k(a) - k(b));
}
function thTTSettle(W, rows, race) {
  const ids = rows.map(r => r.id).filter(thIn), n = ids.length, half = Math.ceil(n / 2);
  ids.forEach((id, i) => {
    const p = i + 1, timed = rows.find(r => r.id === id).time != null;
    if (p === 1 && timed) { W.key = id; thAdd(id, 'Time Trial: pole position', 60); thSay('pole', thVars(id), { race, big: true }); }
    else if (p <= 3 && timed) thAdd(id, `Time Trial: P${p}`, 40);
    else if (p <= half && timed) thAdd(id, `Time Trial: P${p} (top half)`, 20);
    else if (p > n - 3 && p > half) { W.lockout.push(id); thAdd(id, `Time Trial: P${p} (bottom three) — locked out of the Paddock Menu`, -15); }
  });
  const lo = W.lockout[W.lockout.length - 1]; if (lo) thSay('lockout', thVars(lo), { race });
  thActive().filter(thEntered).forEach(id => { W.menu[id] = thAiMenu(id); });   // the AI buys; your drivers start from its suggestion
}
// the Time Race's payouts (and, in the last round, the champion)
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try {
    if (wk && wk.th && race && race.th && race.th.sess === 'gp' && thOn(G0) && !wk.th.settled) {
      wk.th.settled = true; const W = wk.th, H = G0.hotel;
      if (W.final) {
        const f = (W.fin || []).map(x => x.id), res = race.result, key = id => { const r = res.find(x => x.id === id); return !r ? 1e9 : r.out ? 1e6 - (r.laps || 0) : r.pos; };
        H.fin = f.slice().sort((a, b) => key(a) - key(b));
        if (H.fin[0]) thSay('finale', thVars(H.fin[0]), { i: 1 });
        H.fin.slice(1).forEach(id => { H.st[id] = 'out'; H.outAt[id] = { k: thRnd() * 100 + 50 - H.fin.indexOf(id), round: thRnd(), how: `Finalist — ${ldOrdTh(H.fin.indexOf(id) + 1)} in the Final Check-Out` }; });
        thActive().filter(id => !H.fin.includes(id)).forEach(id => { H.st[id] = 'out'; H.outAt[id] = { k: thRnd() * 100, round: thRnd(), how: 'Not among the four finalists' }; });
      } else {
        race.result.forEach(r => { if (!r.out && thIn(r.id)) thAdd(r.id, `Time Race: P${r.pos}`, TH_PAY(r.pos)); });
      }
      thHistPush(W, race);
      const s = G0.results[G0.results.length - 1], hst = H.hist[H.hist.length - 1], dl = new Map(hst.rows.map(r => [r.id, thR(r.after - r.before)]));
      if (s) s.rows.forEach(r => { const v = dl.get(r.id); r.pts = v != null ? Math.round(v) : 0; r.thHow = W.final ? '' : (thIn(r.id) || dl.has(r.id) ? '' : 'Guest'); if (G0.drivers[r.id] && G0.drivers[r.id].res && G0.drivers[r.id].res.length) G0.drivers[r.id].res[G0.drivers[r.id].res.length - 1] = r.pts; });
      Object.values(G0.drivers).forEach(D => { if (H.T[D.id] != null) D.pts = Math.max(0, Math.round(H.T[D.id])); });
    }
  } catch (e) { console.error('hotel', e); }
  return out;
}; })(applyRaceResult);
const ldOrdTh = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
function thHistPush(W, race) {
  const H = G.hotel, ids = Object.keys(W.before).filter(id => H.pool.includes(id));
  H.hist.push({ round: W.r + 1, track: WK.track.short, final: !!W.final, key: W.key, lockout: W.lockout.slice(), tt: (W.sres.tt || []).map(r => ({ id: r.id, time: r.time })), menu: JSON.parse(JSON.stringify(W.menu)), fin: W.fin ? JSON.parse(JSON.stringify(W.fin)) : null, champ: W.final && H.fin ? H.fin.slice() : null, rows: ids.map(id => ({ id, before: W.before[id], after: H.T[id], parts: (W.parts[id] || []).slice() })), out: W.outNow.slice(), ledger: [], charge: null, duel: null });
}
function thHistOut(id, before) { const H = G.hotel, h = H.hist[H.hist.length - 1]; if (!h) return; const r = h.rows.find(x => x.id === id); if (r) { r.parts.push(['Lost the Check-Out Duel: all remaining Time', -thR(before)]); r.after = 0; } h.out.push(id); h.duels = JSON.parse(JSON.stringify(WK.th.duels || [])); }

// ---------- the Secret Ledger and the Check-Out ----------
A.thxfer = el => {
  const W = WK.th, from = el.dataset.f, to = el.dataset.t, amt = +el.dataset.v, H = G.hotel; if (W.co || !thIn(from) || !thIn(to)) return;
  const a = Math.min(amt, Math.max(0, H.T[from] - 1)); if (a <= 0) return toast('Not enough Time to transfer');
  thLedger(from, to, a, 'you');
  wcKeepScroll(() => { autosave(); render(); });
};
function thLedger(from, to, a, who) {
  const H = G.hotel, W = WK.th; a = thR(a); if (a <= 0) return;
  H.T[from] = thR(H.T[from] - a); H.T[to] = thR(H.T[to] + a);
  W.ledger.push({ from, to, amt: a, who });
  const h = H.hist[H.hist.length - 1]; if (h && h.round === W.r + 1) { h.ledger.push({ from, to, amt: a, who }); [[from, -a], [to, a]].forEach(([id, v]) => { const r = h.rows.find(x => x.id === id); if (r) { r.parts.push([`Secret Ledger ${v < 0 ? 'to ' + thCd(to) : 'from ' + thCd(from)}`, v]); r.after = H.T[id]; } }); }
  [from, to].forEach(id => { if (G.drivers[id]) G.drivers[id].pts = Math.round(H.T[id]); });
}
// teammate altruism: a team's #1 below 3 hours gets up to half of the #2's Time; anyone about to check out is bailed out if the teammate can afford it
function thAiLedger() {
  const H = G.hotel, ch = thCharge(), byTeam = {};
  thActive().forEach(id => { const d = thD(id); if (!d || !d.team || (G.player && d.team === G.player)) return; (byTeam[d.team] = byTeam[d.team] || []).push(id); });
  Object.values(byTeam).forEach(ids => {
    if (ids.length < 2) return;
    const [a, b] = ids.slice().sort((x, y) => (thD(y).pace || 0) - (thD(x).pace || 0));
    if (H.T[a] < 180 && H.T[b] > H.T[a]) { const amt = Math.min(H.T[b] * 0.5, Math.max(0, 240 - H.T[a])); if (amt >= 5) { thLedger(b, a, amt, 'ai'); thSay('transfer', thVars(a, { rival: thNm(b), time_delta: thHMS(amt) }), { i: 0 }); } }
    ids.forEach(x => { const y = ids.find(z => z !== x); if (H.T[x] - ch <= 0 && H.T[y] - ch > 60) { const need = Math.min(H.T[y] * 0.5, ch - H.T[x] + 30); if (need > 0) { thLedger(y, x, need, 'ai'); thSay('transfer', thVars(x, { rival: thNm(y), time_delta: thHMS(need) }), { i: 1 }); } } });
  });
}
function thCheckout() {
  const W = WK.th, H = G.hotel; if (!W || W.co || W.final) return;
  thAiLedger();
  const ch = thCharge(), outs = [], h = H.hist[H.hist.length - 1];
  thActive().forEach(id => {
    H.T[id] = thR(H.T[id] - ch); const r = h && h.rows.find(x => x.id === id); if (r) r.parts.push(['Daily Room Charge', -ch]);
    if (H.T[id] <= 0) {
      if (W.menu[id] && W.menu[id].vault && !W.vaultUsed[id]) { W.vaultUsed[id] = 1; const back = thR(1 - H.T[id]); H.T[id] = 1; if (r) r.parts.push(['Time Vault: Check-Out cancelled', back]); thSay('vaultOn', thVars(id)); }
      else if (thActive().length <= TH_FINALISTS) { const back = thR(0.02 - H.T[id]); H.T[id] = 0.02; if (r) r.parts.push(['Finalist protection: held at 00:00:01', back]); }
      else { thOut(id, 'Checked out: the clock hit 00:00:00 after the Daily Room Charge'); outs.push(id); thSay('checkout', thVars(id)); }
    }
    if (r) r.after = H.T[id];
    if (G.drivers[id]) G.drivers[id].pts = Math.max(0, Math.round(H.T[id]));
  });
  const natural = outs.length + W.outNow.length;
  if (h) { h.charge = ch; h.out = (h.out || []).concat(outs); }
  W.co = { charge: ch, outs, natural };
  // the Elimination Target Curve: while the field is still above the target, the lowest clocks (the Master Key excepted)
  // pair off for Sudden-Death Duels: lowest v second-lowest, third v fourth…
  const act = thActive(), target = thTarget(W.r + 1), excess = act.length - target;
  W.co.target = target;
  if (excess > 0) {
    const c = act.filter(id => id !== W.key).sort((a, b) => H.T[a] - H.T[b]);
    W.forfeit = [];
    for (let i = 0, k = 0; i < excess && k < c.length; i++) {
      const x = c[k], y = c[k + 1];
      if (!thEntered(x) || (y && !thEntered(y)) || !y) {   // summoned but not at this event: a forfeit (the lower clock if both are away)
        const f = !thEntered(x) || !y ? x : y; thOut(f, 'Forfeited the Check-Out Duel: not entered at this event'); W.forfeit.push(f); if (h) { const r = h.rows.find(z => z.id === f); if (r) { r.parts.push(['Forfeited the Check-Out Duel', -thR(r.after)]); r.after = 0; } h.out.push(f); }
        c.splice(c.indexOf(f), 1); continue;
      }
      W.duels.push({ a: x, b: y, done: false }); k += 2;
    }
    W.duels.forEach((d, i) => thSay('duelCall', thVars(d.a, { rival: thNm(d.b) }), { i: i ? 1 : 0 }));
    if (h) h.duels = JSON.parse(JSON.stringify(W.duels));
  }
  autosave();
}
A.thco = () => { thCheckout(); wcKeepScroll(render); };
A.thduel = el => {
  const W = WK.th; if (!thDuelNext(W)) return;
  W.duelFrom = WK.stage; WK.stage = 'wbreak'; A.startrace();
};
function thSimDuel() {
  const W = WK.th, keepR = RACE, keepS = WK.stage; WK.stage = 'wbreak'; A.startrace(true);
  if (!RACE || !RACE.th || !RACE.th.duel) { WK.stage = keepS; RACE = keepR; return; }
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 300000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace();
}
A.tohq = (function (prev) { return function () {
  // the Check-Out, then every Sudden-Death Duel is raced in full before the weekend can close
  if (WK && WK.th && WK.stage === 'results' && !WK.th.final) { if (!WK.th.co) { thCheckout(); render(); window.scrollTo(0, 0); return; } if (thDuelNext(WK.th)) return A.thduel(); }
  return prev.apply(this, arguments);
}; })(A.tohq);
// sim the whole weekend from the session screen
function thSimSess() {
  const W = WK.th, before = W.k; A.startrace(true);
  if (!RACE || !RACE.th) return W.k !== before;
  cancelAnimationFrame(raf); RACE.started = true; LIGHTS = null; PAUSED = false; let n = 0;
  while (!RACE.done && n++ < 3000000) { RACE.step(0.25); RACE.events.length = 0; }
  finishRace(); return true;
}
A.thsim = el => { const v = el && el.dataset ? el.dataset.v : 'all'; let g = 0; do { if (!thSimSess()) break; } while (v === 'all' && WK.th && WK.stage === 'wbreak' && g++ < 4); wcKeepScroll(render); };
A.skipgp = (function (prev) { return function () {
  if (WK && WK.th && (WK.stage === 'grid' || WK.stage === 'wbreak') && !(thDuelNext(WK.th) && WK.th.co)) return A.thsim({ dataset: { v: 'all' } });
  return prev.apply(this, arguments);
}; })(A.skipgp);

// ---------- the session screen (the Hotel Front Desk) ----------
function thMenuHtml(W) {
  const mine = thActive().filter(id => thEntered(id) && thMine(id)); if (!mine.length) return '';
  return `<div class="ar-decs th-menu">${mine.map(id => {
    const m = W.menu[id] || {}, lo = W.lockout.includes(id), c = thCost(m);
    return `<div class="ar-dec"><b>🛎️ ${esc(thNm(id))} — Paddock Menu</b> <span class="dk-mut">clock ${thHMS(G.hotel.T[id])}${c ? ` · spending ${c} min → ${thHMS(G.hotel.T[id] - c)}` : ''}${lo ? ' · 🔒 locked out (bottom three in the Time Trial)' : ''}</span>${lo ? '' : `<div class="ar-tgts">${TH_ITEMS.map(it => `<button class="wc-jk ${m[it.k] ? 'on' : ''}" data-a="thmenu" data-d="${id}" data-k="${it.k}" ${W.lock ? 'disabled' : ''}>${it.ic} ${esc(it.n)} <small>${it.c} min · ${esc(it.fx)}</small></button>`).join('')}</div>`}</div>`;
  }).join('')}</div>`;
}
function thTTHtml(W) {
  const r = W.sres.tt; if (!r) return '';
  const p1 = r.find(x => x.time != null);
  return `<div class="ld-res"><h3 class="grp-h">⏱ Saturday Time Trial — classification <span class="dk-mut small">🔑 Master Key: ${W.key ? esc(thNm(W.key)) : '—'}</span></h3><div class="ld-pairs">${r.map((x, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''} ${W.lockout.includes(x.id) ? 'th-lo' : ''}">${i + 1}. ${esc(thCd(x.id))} ${x.time != null ? 'avg ' + fmtTime(x.time) + (x.cnt != null && x.cnt < 3 ? ' <small>(' + x.cnt + '/3 laps)</small>' : '') + (i && p1 ? ' <small>+' + (x.time - p1.time).toFixed(3) + '</small>' : '') : x.del ? 'deleted' : 'no time'}${thIn(x.id) ? '' : ' <small>guest</small>'}</span>`).join('')}</div></div>`;
}
function thHub() {
  const W = WK.th, it = thNext(W), t = WK.track, H = G.hotel;
  const items = W.seq.map((x, i) => { const st = i < W.k ? 'done' : i === W.k ? 'now' : ''; return `<span class="${st === 'now' ? 'on' : ''} ${st}">${x.t === 'tt' ? '⏱ Saturday Time Trial' : W.final ? '🏁 The Final Check-Out' : '🏨 The Time Race'}<small>${x.t === 'tt' ? 'out lap + 3 timed laps · best average' : (t.laps || '') + ' laps'}${st === 'done' ? ' · done' : ''}</small></span>`; }).join('') + (W.final ? '' : `<span>🧾 Secret Ledger &amp; Check-Out<small>after the race</small></span>`);
  const fin = W.final ? `<div class="dk-mut small">The Final Check-Out: the top ${TH_FINALISTS} clocks after the Paddock Menu are the finalists. Every 10 minutes over the 4th finalist is a 0.5 s head start (and grid priority). The first finalist across the line is champion.${W.fin ? ' ' + W.fin.map(x => `${esc(thCd(x.id))} ${thHM(H.T[x.id])}${x.hs ? ' (+' + x.hs.toFixed(1) + ' s)' : ''}`).join(' · ') : ' Projected: ' + thRank().filter(thEntered).slice(0, TH_FINALISTS).map(id => esc(thCd(id)) + ' ' + thHM(H.T[id])).join(' · ')}</div>` : '';
  const step = it ? `Next: <b>${it.t === 'tt' ? 'the Saturday Time Trial' : W.final ? 'the Final Check-Out' : 'the Time Race'}</b>${it.t === 'gp' && !W.lock ? ' · the Paddock Menu closes when the race forms up' : ''}` : '';
  const btn = it ? `<button data-a="thsim" data-v="one">Sim this session</button><button data-a="thsim" data-v="all">⏭ Sim to the flag</button><button class="pri" data-a="startrace" data-enter="1">Form up →</button>` : '';
  document.body.classList.add('dk-on');
  return `<div class="dk dk-fp" id="dk"><div class="dk-fptitle">🏨 The Time Hotel — ${esc(t.short)}<span class="dk-mut">ROUND ${W.r + 1} · ${G.year} · ${thActive().length} GUESTS CHECKED IN · DAILY ROOM CHARGE ${thCharge()} MIN · TARGET AFTER THIS ROUND ${W.final ? TH_FINALISTS : thTarget(W.r + 1)}</span></div>
  <div class="dk-fpbox"><div class="dk-mut heat-note">${step}</div><div class="wc-days">${items}</div>${fin}${it && it.t === 'gp' ? thMenuHtml(W) : ''}${thTTHtml(W)}${thClockTable()}</div>
  <div class="dk-fpfoot"><span class="dk-mut kbhint">ENTER = form up.</span><span class="sp"></span>${btn}</div></div>`;
}
function thClockTable(lim) {
  const H = G.hotel, ord = thOrder(), W = WK && WK.th, show = lim ? ord.slice(0, lim) : ord;
  return `<table class="dkfp ld-tab th-tab"><thead><tr><th>#</th><th class="l">Driver</th><th class="l hm">Team</th><th class="ra">Clock</th><th class="l">Status</th></tr></thead><tbody>${show.map((id, i) => { const d = thD(id), t = G.teams[d.team] || { color: '#555', name: '' }; return `<tr class="${G.player && d.team === G.player ? 'me' : ''} ${H.st[id] === 'in' ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="l hm">${esc(t.name)}</td><td class="ra"><b>${thHMS(H.T[id] || 0)}</b></td><td class="l small">${H.fin && H.fin[0] === id ? '🏆 Champion' : H.st[id] === 'in' ? (W && W.key === id ? '🔑 Master Key' : 'Checked in') + (W && W.menu[id] && thCost(W.menu[id]) && W.lock ? ' · ' + TH_ITEMS.filter(it => W.menu[id][it.k]).map(it => it.ic).join('') : '') : `Checked out · R${(H.outAt[id] || {}).round}: ${esc((H.outAt[id] || {}).how || '')}`}</td></tr>`; }).join('')}</tbody></table>${lim && ord.length > lim ? `<div class="dk-mut small">+ ${ord.length - lim} more in the HQ Time Hotel tab</div>` : ''}`;
}
viewWeekend = (function (prev) { return function () {
  if (WK && WK.th && WK.stage === 'results' && !WK.th.final && (!WK.th.co || thDuelNext(WK.th))) {
    const lab = !WK.th.co ? 'Continue to the Check-Out →' : 'Race the Check-Out Duel →';
    return prev.apply(this, arguments).replace(/(data-a="tohq" data-enter="1">)Continue</, '$1' + lab + '<');
  }
  if (WK && WK.th && (WK.stage === 'grid' || WK.stage === 'wbreak') && thNext(WK.th) && !(thDuelNext(WK.th) && WK.th.co)) return thHub();
  let h = prev.apply(this, arguments);
  if (WK && WK.th && WK.stage === 'fp') h = h.replace('Continue to Qualifying', 'Continue to the Time Trial').replace('Go to Qualifying →', 'On to the Time Trial →').replace('On to Grand Prix qualifying →', 'On to the Time Trial →').replace('>Skip to the race<', '>Skip to the Time Trial<');
  return h;
}; })(viewWeekend);

// ---------- the results page: the race's Time account, the Secret Ledger, the Check-Out ----------
function thAccount(h) {
  const H = G.hotel; if (!h) return '';
  const rows = h.rows.slice().sort((a, b) => b.after - a.after);
  return `<table class="dkfp ld-tab th-acc"><thead><tr><th>#</th><th class="l">Driver</th><th class="ra">Before</th><th class="l">This weekend</th><th class="ra">Δ</th><th class="ra">Clock</th></tr></thead><tbody>${rows.map((x, i) => { const d = thD(x.id), t = G.teams[d.team] || { color: '#555' }, dv = thR(x.after - x.before); return `<tr class="${G.player && d.team === G.player ? 'me' : ''} ${H.st[x.id] === 'in' || (H.fin && H.fin[0] === x.id) ? '' : 'ar-gone'}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><td class="pos">${i + 1}</td><td class="l">${dkFlag(d.nat)} ${esc(d.name)}</td><td class="ra">${thHM(x.before)}</td><td class="l small">${x.parts.map(p => `${esc(p[0])} <b>${p[1] >= 0 ? '+' : ''}${p[1]}</b>`).join(' · ')}</td><td class="ra"><b class="${dv >= 0 ? 'ld-up' : 'ld-dn'}">${thDM(dv)}</b></td><td class="ra"><b>${thHMS(x.after)}</b></td></tr>`; }).join('')}</tbody></table>`;
}
function thLedgerHtml(W) {
  const H = G.hotel, mine = thActive().filter(thMine), pairs = [];
  if (mine.length >= 2) for (const a of mine) for (const b of mine) if (a !== b) pairs.push([a, b]);
  const done = W.ledger.length ? `<div class="ld-pairs">${W.ledger.map(x => `<span class="cw-chip">🧾 ${esc(thCd(x.from))} → ${esc(thCd(x.to))} <b>${thHMS(x.amt)}</b>${x.who === 'ai' ? ' <small>AI</small>' : ''}</span>`).join('')}</div>` : '';
  const ui = !W.co && pairs.length ? `<div class="ar-decs">${pairs.map(([a, b]) => `<div class="ar-dec"><b>🧾 ${esc(thNm(a))} → ${esc(thNm(b))}</b> <span class="dk-mut">${thHMS(H.T[a])} → ${thHMS(H.T[b])}</span><div class="ar-tgts">${[15, 30, 60, 120].map(v => `<button class="wc-jk" data-a="thxfer" data-f="${a}" data-t="${b}" data-v="${v}">Transfer ${v} min</button>`).join('')}</div></div>`).join('')}</div>` : '';
  return done + ui;
}
function thPostHtml() {
  const W = WK.th, H = G.hotel, h = H.hist[H.hist.length - 1]; if (!h || h.round !== W.r + 1) return '';
  if (W.final) {
    const f = H.fin || [];
    return `<div class="ld-res"><h3 class="grp-h">🏆 The Final Check-Out</h3><div class="ld-pairs">${f.map((id, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''}">${i + 1}. ${esc(thNm(id))}${(W.fin || []).find(x => x.id === id && x.hs) ? ' <small>+' + W.fin.find(x => x.id === id).hs.toFixed(1) + ' s head start</small>' : ''}</span>`).join('')}</div>${f[0] ? `<div class="ld-champ">🏆 ${esc(thNm(f[0]))} wins The Time Hotel and the ${G.year} World Championship</div>` : ''}</div>`;
  }
  const ch = thCharge(), co = W.co;
  let tail;
  if (!co) tail = `<div class="ld-res"><h3 class="grp-h">🧾 The Secret Ledger <span class="dk-mut small">move Time between your drivers before the Check-Out; the AI teams make their own transfers</span></h3>${thLedgerHtml(W)}<div class="row"><button class="pri" data-a="thco">🛎️ Close the ledger and run the Check-Out (Daily Room Charge ${ch} min)</button></div></div>`;
  else {
    const ds = W.duels || [], nx = thDuelNext(W);
    tail = `<div class="ld-res"><h3 class="grp-h">🛎️ The Check-Out <span class="dk-mut small">Daily Room Charge ${co.charge} min paid by every guest</span></h3>${thLedgerHtml(W)}${co.outs.length || W.outNow.length || (W.forfeit || []).length ? `<div class="ld-elim">❌ Checked out: ${co.outs.concat(W.outNow, W.forfeit || []).map(id => `<b>${esc(thNm(id))}</b>`).join(', ')}</div>` : ''}${ds.length ? `<div class="ld-res th-duel"><b>⚔️ Sudden-Death Check-Out Duel${ds.length > 1 ? 's' : ''}</b> <span class="dk-mut">${co.target} guests may stay after this round (Elimination Target Curve) · 3 laps, equalized spec cars, the loser checks out${W.key ? ` · ${esc(thNm(W.key))} is safe with the Master Key` : ''}</span>${ds.map((d, j) => `<div class="${d.done ? 'ld-elim' : 'th-dl'}">${j + 1}. ${esc(thNm(d.a))} v ${esc(thNm(d.b))}${d.done ? ` — ✅ ${esc(thNm(d.w))} survives (by ${esc(d.gap)}) · ❌ ${esc(thNm(d.l))} checks out` : d === nx ? ' — next' : ''}</div>`).join('')}${nx ? `<div class="row"><button class="pri" data-a="thduel">Race the duel →</button></div>` : ''}</div>` : `<div class="dk-mut small">${co.target} guests may stay after this round, and ${thActive().length} are checked in: no duel this round.</div>`}</div>`;
  }
  return `<div class="ld-res"><h3 class="grp-h">🏨 The Time Hotel — the weekend's Time account</h3>${thAccount(h)}</div>` + tail;
}
deskRaceRes = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !WK || !WK.th || !G.hotel || !WK.th.settled) return h;
  const h2 = WK.th.final ? h : h.replace(/>Pts<\/th>/i, ' title="Time gained or lost this weekend, in minutes">Time Δ</th>');
  const i = h2.lastIndexOf('<div class="dk-fpfoot">');
  return i >= 0 ? h2.slice(0, i) + `<div class="dk-fpbox ld-resbox">${thPostHtml()}</div>` + h2.slice(i) : h2 + thPostHtml();
}; })(deskRaceRes);
// the race results page in a Time Hotel season: clocks instead of points
function thRaceStand(k) {
  const H = G.hotel; if (!thOn() || !H || H.year !== G.year) return null;
  const h = H.hist.find(x => x.round === k + 1); if (!h) return null;
  const now = new Map(h.rows.map(r => [r.id, r.after])), was = new Map(h.rows.map(r => [r.id, r.before])), dl = new Map(h.rows.map(r => [r.id, thR(r.after - r.before)]));
  const live = id => (h.out || []).includes(id) || (H.outAt[id] && H.outAt[id].round < k + 1) ? 0 : 1;
  const ordNow = h.final && h.champ ? h.champ.concat(h.rows.map(r => r.id).filter(id => !h.champ.includes(id)).sort((a, b) => now.get(b) - now.get(a))) : h.rows.map(r => r.id).sort((a, b) => live(b) - live(a) || now.get(b) - now.get(a));
  const ordWas = h.rows.map(r => r.id).sort((a, b) => was.get(b) - was.get(a));
  return { now, was, dl, ordNow, ordWas };
}
const thNoPts = k => { const H = G.hotel; if (!thOn() || !H) return false; const h = H.hist.find(x => x.round === k + 1); return !!(h && h.final); };
if (typeof ldNoPts === 'function') ldNoPts = (function (prev) { return function (k) { return thNoPts(k) || prev.apply(this, arguments); }; })(ldNoPts);

// ---------- the broadcast view's right-hand panel ----------
if (typeof FMT_BOARD_IDS !== 'undefined') FMT_BOARD_IDS.push('thsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.th && !R.sprint) return 'Time Hotel'; return prev.apply(this, arguments); }; })(fmtOfRace);
function thBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host || !RACE || !RACE.th) return;
  let el = document.getElementById('thsb'); if (!el) { el = document.createElement('div'); el.id = 'thsb'; el.className = 'ar-sb ld-sb th-sb'; host.appendChild(el); }
  const R = RACE, W = WK.th, H = G.hotel, t = R.th.sess;
  let ord = R.order(), tt = null;
  if (t === 'tt') { const rr = thTTRows(R); tt = new Map(rr.map(r => [r.id, r])); ord = rr.map(r => R.cars.find(c => c.d.id === r.id)); }
  const run = ord.filter(c => !c.out), cut = Math.ceil(run.length * 0.6), wet = (R.wet || 0) > 0.4;
  const sub = t === 'tt' ? 'Saturday Time Trial · 3 timed laps · best average' : t === 'duel' ? `Check-Out Duel${W.duels.length > 1 ? ' ' + (R.th.dk + 1) + '/' + W.duels.length : ''} · ${R.th.duel.map(thCd).join(' v ')} · equalized` : R.th.fin ? `Final Check-Out · finalists ${R.th.fin.map(x => thCd(x.id)).join(', ')}` : `Time Race · ${wet ? '🌧 Time Freeze: no Bleed, +5 a wet overtake' : 'Bleed zone: P' + (cut + 1) + ' and below'}${R.sc ? ' · 🍸 Happy Hour' : ''}`;
  const rows = ord.map((c, i) => {
    const id = c.d.id, on = thIn(id) || (R.th.fin && R.th.fin.some(x => x.id === id)), fin = R.th.fin && R.th.fin.find(x => x.id === id), m = W.menu[id] || {};
    let st = '';
    if (!on) st = '<small class="ld-sp">GUEST</small>';
    else if (t === 'tt') { const r = tt.get(id); st = `<small>${c.laps < 1 ? 'out lap' : r && r.time != null ? 'avg ' + fmtTime(r.time) + ` · ${r.done}/3${r.del ? ' · lap deleted' : ''}` : 'timed lap 1'}</small>`; }
    else if (t === 'duel') st = '<small>DUEL</small>';
    else if (fin) st = `<small>🏁 finalist${fin.hs ? ' +' + fin.hs.toFixed(1) + 's' : ''}</small>`;
    else { const icons = TH_ITEMS.filter(it => m[it.k]).map(it => it.ic).join(''), pay = !c.out ? TH_PAY(run.indexOf(c) + 1) : 0, bleed = !c.out && !wet && run.indexOf(c) >= cut; st = `<small>${W.key === id ? '🔑' : ''}${icons}${bleed ? ' ⚠️bleed' : ''} <b class="ld-up">+${pay}</b></small>`; }
    return `<div class="wc-avr ld-r ${on ? '' : 'ld-off'}${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${c.t.color}"></i><b>${esc(c.d.code)}</b><em>${on && H.T[id] != null ? thHM(H.T[id]) : '—'}</em><small>${on && W.before[id] != null && t === 'gp' ? thDM(H.T[id] - W.before[id]) : ''}</small><small class="st">${c.out ? 'OUT ' : ''}${st}</small></div>`;
  }).join('');
  const html = `<div class="wc-avh">🏨 THE TIME HOTEL · ROUND ${W.r + 1} · ${thActive().length} CHECKED IN</div><div class="ar-rb">${esc(sub)}</div><div class="ld-colh"><span>POS</span><span>DRIVER</span><span>CLOCK</span><span>Δ WKND</span><span>${t === 'gp' && !R.th.fin ? 'PAYOUT · KIT' : 'STATUS'}</span></div>${rows}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (RACE && RACE.th) { thBoard(); fmtDock(); const n = { tt: 'SATURDAY TIME TRIAL', gp: WK.th.final ? 'THE FINAL CHECK-OUT' : 'THE TIME RACE', duel: 'SUDDEN-DEATH CHECK-OUT DUEL' }[RACE.th.sess]; const h = `🏨 THE TIME HOTEL · ${n} · ${RACE.cars.length} CARS`, ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; } } } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- the HQ tab ----------
function thHQ() {
  const H = thInit(); if (!H) return '<div class="card">The Time Hotel is not running this season.</div>';
  const last = H.hist[H.hist.length - 1], left = G.cal.length - G.round;
  const comm = H.comm.slice(-10).reverse().map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('');
  return `<div class="card ld-hq"><h3>🏨 The Time Hotel — ${G.year}</h3><div class="dk-mut small">${thActive().length} of ${H.pool.length} guests still checked in · Daily Room Charge this round ${thCharge(G.round + 1)} min (60 + 3 × round) · target after it ${G.round + 1 >= G.cal.length ? TH_FINALISTS : thTarget(G.round + 1)} guests · ${left > 0 ? `${left} round${left > 1 ? 's' : ''} to go; the last is the Final Check-Out for the top ${TH_FINALISTS}` : 'season complete'}.</div><div class="dk-mut small">Payouts: 1st +160 · 2nd +125 · 3rd +100 · 4th–6th +70 · 7th–10th +40 · 11th–last +10 min. Time Trial: pole +60 and the Master Key · P2–P3 +40 · top half +20 · bottom three −15 and no Paddock Menu.</div><div class="ld-oo">🛎️ Paddock Menu: ${TH_ITEMS.map(it => `${it.ic} ${esc(it.n)} (${it.c} min)`).join(' · ')}</div>${thClockTable()}${last ? `<div class="ld-res"><h3 class="grp-h">Round ${last.round} — ${esc(last.track)}</h3>${thAccount(last)}</div>` : ''}${comm ? `<div class="wc-comm ld-comm"><div class="wc-ch">🎙 Hotel commentary</div>${comm}</div>` : ''}</div>`;
}
const _th_hqTabs = hqTabs;
hqTabs = function () { const t = _th_hqTabs.apply(this, arguments); if (thOn() && !t.includes('hotel')) { const i = t.indexOf('standings'); t.splice(i + 1, 0, 'hotel'); } return t; };
TAB_NAMES.hotel = '🏨 Time Hotel';
const _th_viewHQ = viewHQ;
viewHQ = function () { if (TAB === 'hotel' && thOn()) return thHQ(); return _th_viewHQ.apply(this, arguments); };

// ---------- FIA documents ----------
function thDocs() {
  const W = WK.th, H = G.hotel, have = k => docState().list.some(d => d.key === k); if (!W || !H) return;
  const sc = docSched(WK), q = sc.q || [1, 960], race = sc.race, E = id => (thD(id) || {});
  if (W.sres.tt && !have('thtt')) {
    const r = W.sres.tt, p1 = r.find(x => x.time != null);
    docAdd('thtt', 'The Time Hotel - Saturday Time Trial Classification', 'Timing Sheet', q[0], q[1] + 30, { kind: 'thtab', title: 'Saturday Time Trial ("Check-In Sprint") - Classification', head: ['POS', 'DRIVER', 'LAP 1', 'LAP 2', 'LAP 3', 'AVERAGE', 'GAP', 'TIME AWARDED'], rows: r.map((x, i) => [i + 1, E(x.id).name || x.id, ...[0, 1, 2].map(j => x.tl && x.tl[j] != null ? fmtTime(x.tl[j]) + (x.tf && x.tf[j] === 'd' ? ' DEL' : '') : '-'), x.time != null ? fmtTime(x.time) : 'NO TIME', x.time != null && i && p1 ? '+' + (x.time - p1.time).toFixed(3) : '', thIn(x.id) || (W.before[x.id] != null) ? (((W.parts[x.id] || []).find(p => /^Time Trial/.test(p[0])) || [])[1] != null ? thDelta((W.parts[x.id].find(p => /^Time Trial/.test(p[0])))[1]) + ' MIN' + (W.key === x.id ? ' + MASTER KEY' : '') + (W.lockout.includes(x.id) ? ' · LOCKED OUT' : '') : '') : 'GUEST']), notes: ['An out lap, then three timed laps with no Paddock Menu upgrades, classified by the average of the three. A lap deleted for track limits does not count, and a driver without three valid laps ranks behind every full set of three. Pole: +60 minutes and the Master Key (immunity from this round\'s Check-Out). P2-P3: +40. Top half of the Time Hotel guests: +20. Bottom three: -15 minutes and locked out of the Paddock Menu. Guests (checked-out drivers) race but earn nothing.'] });
  }
  if (W.lock && !have('thmenu')) {
    const ids = thActive().concat(Object.keys(W.spent)).filter((x, i, a) => a.indexOf(x) === i && thEntered(x));
    docAdd('thmenu', 'Decision - The Time Hotel: Paddock Menu Purchases', 'Decision', race[0], race[1] - 40, { kind: 'thtab', title: 'The Hotel Front Desk - Paddock Menu Purchases', head: ['DRIVER', 'CLOCK BEFORE', 'PURCHASES', 'COST'].concat(W.final ? ['FINALIST'] : []), rows: ids.map(id => [E(id).name, thHMS((H.T[id] || 0) + (W.spent[id] || 0)), W.lockout.includes(id) ? 'LOCKED OUT (TIME TRIAL BOTTOM THREE)' : TH_ITEMS.filter(it => (W.menu[id] || {})[it.k]).map(it => it.n).join(', ') || 'NONE', W.spent[id] ? W.spent[id] + ' MIN' : '-'].concat(W.final ? [(W.fin || []).find(x => x.id === id) ? 'YES, HEAD START ' + ((W.fin.find(x => x.id === id).hs || 0).toFixed(1)) + ' S' : ''] : [])), notes: ['Upgrades apply to this weekend only. ' + TH_ITEMS.map(it => `${it.n}: ${it.c} minutes, ${it.fx}.`).join(' ')].concat(W.final ? [`The Final Check-Out: the top ${TH_FINALISTS} clocks are the finalists. Every 10 minutes of advantage over the 4th finalist is a 0.5 s head start, with grid priority. The first finalist across the line is champion.`] : []) });
  }
  const h = H.hist[H.hist.length - 1];
  if (W.settled && h && h.round === W.r + 1 && !have('thpost')) {
    docAdd('thpost', W.final ? 'The Time Hotel - Final Check-Out Classification' : 'The Time Hotel - Time Account after the Race', 'Timing Sheet', race[0], race[1] + 140, { kind: 'thtab', title: W.final ? 'The Final Check-Out - Classification' : 'The Time Race - Time Account', head: W.final ? ['POS', 'DRIVER', 'HEAD START', 'RESULT'] : ['DRIVER', 'BEFORE', 'TIME TRIAL / MENU / RACE', 'CHANGE', 'CLOCK'], rows: W.final ? (H.fin || []).map((id, i) => [i + 1, E(id).name, (((W.fin || []).find(x => x.id === id) || {}).hs || 0).toFixed(1) + ' S', i === 0 ? 'CHAMPION' : ldOrdTh(i + 1).toUpperCase()]) : h.rows.slice().sort((a, b) => b.after - a.after).map(r => [E(r.id).name, thHMS(r.before), r.parts.map(p => `${p[0]} ${p[1] >= 0 ? '+' : ''}${p[1]}`).join('; '), thDelta(thR(r.after - r.before)), thHMS(r.after)]), notes: W.final ? ['No Time is paid in the Final Check-Out: the first of the four finalists across the line wins The Time Hotel World Championship.'] : ['Pit lane: 1 minute per stationary second (half under the Safety Car). Backmarker Bleed: -2 minutes every 5 laps outside the top 60% (frozen when the track is over 40% wet, when each clean overtake pays +5). DNF: mechanical -60, crash -120. Payouts: 1st +160, 2nd +125, 3rd +100, 4th-6th +70, 7th-10th +40, 11th-last classified +10.'] });
  }
  if (W.co && !have('thco')) {
    docAdd('thco', 'Decision - The Time Hotel: Secret Ledger and Check-Out', 'Decision', race[0], race[1] + 170, { kind: 'thtab', title: 'The Secret Ledger and the Check-Out', head: ['DRIVER', 'CLOCK', 'STATUS'], rows: thOrder().filter(id => H.st[id] === 'in' || (H.outAt[id] || {}).round === W.r + 1).map(id => [E(id).name, thHMS(H.T[id] || 0), H.st[id] === 'in' ? ((W.duels || []).some(d => d.a === id || d.b === id) ? 'SUMMONED TO A CHECK-OUT DUEL' : W.key === id ? 'MASTER KEY - IMMUNE' : 'CHECKED IN') : 'CHECKED OUT - ' + ((H.outAt[id] || {}).how || '').toUpperCase()]), notes: [`Daily Room Charge: ${W.co.charge} minutes (60 + 3 x round ${W.r + 1}) paid by every guest. Elimination Target Curve: at most ${W.co.target} guests after this round.`, W.ledger.length ? 'Secret Ledger transfers: ' + W.ledger.map(x => `${thCd(x.from)} to ${thCd(x.to)} ${thHMS(x.amt)}`).join('; ') + '.' : 'No Secret Ledger transfers.', (W.duels || []).length ? `The field is above the target, so the lowest clocks (the Master Key holder excepted) pair off for 3-lap Sudden-Death Duels in equalized cars: ${W.duels.map(d => thNm(d.a) + ' v ' + thNm(d.b)).join('; ')}. Each loser checks out.` : 'The field is on target after any natural Check-Outs, so there is no duel this round.'] });
  }
  (W.duels || []).forEach((d, j) => { if (d.done && !have('thduel' + j)) docAdd('thduel' + j, `The Time Hotel - Check-Out Duel ${W.duels.length > 1 ? j + 1 + ' ' : ''}Result`, 'Timing Sheet', race[0], race[1] + 200 + j * 8, { kind: 'thtab', title: `Sudden-Death Check-Out Duel${W.duels.length > 1 ? ' ' + (j + 1) : ''} - Result`, head: ['POS', 'DRIVER', 'RESULT'], rows: [[1, E(d.w).name, 'SURVIVES (BY ' + String(d.gap).toUpperCase() + ')'], [2, E(d.l).name, 'CHECKED OUT']], notes: ['3 laps, standing start, 100% equalized spec cars. The loser loses all remaining Time.'] }); });
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.th || !WK.entries || !thOn()) return prev.apply(this, arguments);
  const oQ = docQuali, oG = docGrid, oA = docAdd; let r;
  docQuali = () => { }; docGrid = () => { };   // the Time Trial replaces qualifying and sets the grid
  docAdd = function (key) { if (/^champ/.test(key)) return null; return oA.apply(this, arguments); };   // no Championship Points: the hotel runs on Time
  try { r = prev.apply(this, arguments); } finally { docQuali = oQ; docGrid = oG; docAdd = oA; }
  try { const L = docState().list, n = L.length; for (let i = L.length - 1; i >= 0; i--) if (/^champ/.test(L[i].key)) L.splice(i, 1); } catch (e) { }
  try { thDocs(); docTab(); } catch (e) { console.error(e); }
  return r;
}; })(docsSync);
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body;
  if (B && B.kind === 'race' && thOn()) return prev.apply(this, arguments).replace('<th>PTS</th></tr></thead>', '<th>TIME Δ (MIN)</th></tr></thead>');
  if (!B || B.kind !== 'thtab') return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs;
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time th-doc"><thead><tr>${B.head.map((h, i) => `<th class="${i === 1 || /DRIVER|PURCHASES|STATUS|RESULT|MENU/.test(h) ? 'l' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${B.rows.map(r => `<tr>${r.map((c, i) => `<td class="${i === 1 || /DRIVER|PURCHASES|STATUS|RESULT|MENU/.test(B.head[i]) ? 'l' : ''}">${i === 1 || B.head[i] === 'DRIVER' ? `<b>${esc(docName(String(c)))}</b>` : esc(String(c).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s?/gu, ''))}</td>`).join('')}</tr>`).join('')}</tbody></table>${(B.notes || []).map(n => `<div class="fd-pens"><div>${esc(n)}</div></div>`).join('')}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — The Time Hotel.</div></div>`;
}; })(docPaper);
