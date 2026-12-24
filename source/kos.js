// ===================== King of Survival — Tribal War (a season-long championship format, switched on in the Season Planner) =====================
// Every driver is drafted into one of four Tribes (Jungle, Fighter, Soldier, National), each with a permanent Passive Perk.
// Each weekend: knockout qualifying (Q1–Q3) ranks the Tribes by the average grid slot of their top two drivers: 1st = Apex
// Camp, 2nd–3rd = Standard Camps (with every Rogue Free Agent), 4th = Exile Camp. The Grand Prix pays 25-18-15-12-10-8-6-4-2-1
// (+1 fastest lap in the top 10); every point a Tribe's drivers score goes into its Survival Pool, and Bounty Hunts (an Exile
// driver, or a Rogue once a race, passing an Apex car for position: 1 per Apex car, 3 per Exile driver) steal 2 points from the Apex pool. After the race the #1 Tribe raids the #4 Tribe's garage, and every
// 3 rounds the Tribe with the lowest 3-round Survival Score sends its two lowest-scoring drivers to a 5-lap Sudden-Death Sprint
// in equalized cars on a wet track: the loser is eliminated and his car retired. Before the last 3 rounds, the Pre-Finale Purge
// (+15 for the #1 Tribe's survivors, then the top 10 on points go through), and the Grand Finale:
// Tribes dissolve, the bottom two in each of the first two finale rounds are eliminated, and the final round pays double.
const KOS_T = ['J', 'F', 'S', 'N'];
const KOS_TN = { J: 'Jungle', F: 'Fighter', S: 'Soldier', N: 'National' };
const KOS_IC = { J: '🌿', F: '🥊', S: '🛡️', N: '🚩' };
const KOS_COL = { J: '#22C55E', F: '#EF4444', S: '#8B949E', N: '#EAB308' };
const KOS_PERK = {
  J: ['Apex Instinct', 'no driver pace loss in damp or wet conditions; +15% cornering grip on street circuits; +20% error avoidance while the weather changes'],
  F: ['Relentless Assault', '+25% overtake success; +10% defensive hold when attacked; +15% more on street circuits'],
  S: ['Iron Discipline', '−20% tyre wear; −15% fuel burn; −50% mechanical DNF risk before 1990 (+15% ERS harvesting from 2014)'],
  N: ['Flagbearer Pace', '−0.25 s in qualifying on Power Temple circuits; +10% aero efficiency in clean air']
};
const KOS_CAMP = { apex: 'Apex Camp', std: 'Standard Camp', exile: 'Exile Camp', rogue: 'Rogue Free Agent', fin: 'Grand Finale' };
const KOS_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const KOS_FLOOR = 10;
const KOS_RAID = { heist: ['Chassis/Engine Heist', 'a CHASSIS/ENGINE HEIST'], loot: ['Tyre & Telemetry Loot', 'TYRE & TELEMETRY LOOT'], shield: ['Immunity Shield', 'an IMMUNITY SHIELD'] };
const kosOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.kos === G0.year);
const kosD = id => G.drivers[id];
const kosNm = id => (kosD(id) || {}).name || id;
const kosCd = id => (kosD(id) || {}).code || id;
const kosN = () => G.cal.length;
const kosFinStart = () => kosN() >= 6 ? kosN() - 3 : kosN();        // index of the first Grand Finale round
const kosIsFin = i => i >= kosFinStart();
const kosDR = i => !kosIsFin(i) && (i + 1) % 3 === 0 && i + 1 <= 21;   // a Sudden-Death round (after rounds 3, 6 … 21: up to 7 a season)
const kosTag = T => T ? `${KOS_IC[T]} ${KOS_TN[T]}` : 'Rogue';
const KOS_BMAX = 3;   // Bounties per Exile driver per race (a Rogue Free Agent: 1)
// the circuit modifiers (auto-assigned from the real circuit)
const KOS_CIRC = {
  heat: { k: 'EXTREME_HEAT', n: 'Extreme Heat', ic: '🔥', fx: '+35% tyre wear for all cars; the Soldier Tribe is immune', ids: ['bhr', 'sep', 'hun', 'qat', 'bud', 'ain2', 'jac'] },
  monsoon: { k: 'MONSOON_VARIABLE', n: 'Monsoon / Variable Weather', ic: '🌧️', fx: 'a rain cell is guaranteed; the Jungle Tribe gains 0.35 s a lap', ids: ['bel', 'spa2', 'gbr', 'bra', 'jpn', 'fuj', 'nur', 'nor', 'bra2'] },
  street: { k: 'ATTRITION_STREET', n: 'Attrition / Street Fortress', ic: '🧱', fx: '+50% Safety Car odds and wall-contact risk; the Fighter Tribe gains 15% overtake/defence', ids: ['mon', 'aze', 'sgp', 'sau', 'val', 'ade', 'det', 'phx', 'dal', 'cae', 'lbc', 'lvg', 'pes', 'boa', 'mns', 'mtj', 'ped', 'mia'] },
  power: { k: 'POWER_TEMPLE', n: 'Power Temple', ic: '⚡', fx: 'full-throttle stress test; the National Tribe gains 0.25 s a lap', ids: ['ita', 'aut', 'ost', 'can', 'mex', 'rei', 'avu', 'hoc', 'ind'] }
};
const kosCirc = t => { if (!t) return null; for (const k in KOS_CIRC) if (KOS_CIRC[k].ids.includes(t.id)) return k; return null; };
// the era model (section 3.2): the base mechanical DNF rate the race is calibrated to, and the era tag for the commentary
function kosEra(y) {
  if (y <= 1967) return { tag: 'Front-Engine & Early Mid-Engine', dnf: 0.18, slip: 1.12 };
  if (y <= 1982) return { tag: 'Wing & Ground-Effect', dnf: 0.15 };
  if (y <= 1993) return { tag: 'Turbo & Active Suspension', dnf: 0.14 };
  if (y <= 2008) return { tag: 'Refuelling & V10', dnf: 0.09 };
  if (y <= 2021) return { tag: 'KERS, DRS & Turbo-Hybrid', dnf: 0.05 };
  if (y <= 2025) return { tag: 'Modern Ground-Effect', dnf: 0.04 };
  return { tag: 'Active Aero & 50/50 Electrical Split', dnf: 0.04 };
}

// ---------- the commentary pack (King of Survival v2.0.0, 1950–2026+) ----------
const KOS_PACK = {"weekend_intro_and_era": ["Welcome to {circuit} for the {year} round of Formula 1: King of Survival! Four Tribes enter the paddock, but only one will claim Apex Camp!", "History collides at {circuit} ({year})! Under {era_tag} regulations, the Jungle, Fighter, Soldier, and National Tribes prepare for war.", "Every point, every tyre set, and every garage upgrade is on the line today at {circuit} as Tribal War begins!"], "rogue_free_agents": ["Entering the fray without a banner: {driver} joins the grid at {circuit} as a ROGUE FREE AGENT—locked to Standard Camp and hunting solo bounties!", "With no Tribe to protect them, Rogue Free Agent {driver} relies purely on individual racecraft to survive {circuit}!"], "qualifying_camp_clash": ["Tribal averaging locks in! The {tribe} Tribe claims APEX CAMP for Sunday—fresh rubber, prime pit box, and full engine modes unlocked!", "Disaster in qualifying for the {tribe} Tribe! They drop to 4th and are banished to EXILE CAMP—worn tyres to start Sunday, but Bounty Hunts unlocked!", "{driver} puts in a flyer for the {tribe} Tribe, dragging their squad out of Exile Camp and into Standard Camp safety!"], "race_start_and_era_action": ["Lights out at {circuit}! {driver} launches cleanly for the {tribe} Tribe while Exile Camp cars fight for grip on scrubbed rubber!", "Classic {era_tag} machinery roaring through Sector 1—{driver} threads the needle with just {gap} separating the top four Tribes!", "Strategy splits right from Lap 1: Apex Camp runners push on fresh tyres while Exile Camp hunters bide their time!"], "lap_by_lap_micro_commentary": {"lap_1_launch_and_opening_chaos": ["Lap 1 at {circuit}! {driver} ({camp_tier}) gets a lightning launch, immediately putting {rival} on the defensive into Turn 1!", "Opening-lap elbows out! {driver} from Exile Camp is sliding on scrubbed {tyre_compound} rubber but refuses to yield an inch to {rival}!", "Clean getaways across the grid on Lap 1—{tribe} Tribe holds formation early as the pack funnels through Sector {sector}!"], "sector_battles_and_close_pursuit": ["Lap {lap}/{total_laps}, Sector {sector}: {driver} closes to within {gap} of {rival}—Bounty Hunt radar is flashing!", "Purple mini-sector for {driver}! The {tribe} Tribe contender is carving chunks out of {rival}'s lead through Sector {sector}!", "Side-by-side through Sector {sector} on Lap {lap}! {driver} tries the outside line on {rival}, keeping the gap at a razor-thin {gap}!", "Dirty air is biting in Sector {sector}, but {driver} stays glued to {rival}'s gearbox at {gap}!"], "clean_overtakes_non_bounty": ["Lap {lap}: Clean move into the braking zone! {driver} sweeps past {rival} to lift the {tribe} Tribe up the order!", "Textbook pass on Lap {lap}! {driver} gets the better exit out of Sector {sector} and blasts clear of {rival}!", "No Bounty points on this one, just pure racecraft—{driver} outfoxes {rival} on Lap {lap}!"], "defensive_holds_and_repelled_attacks": ["Lap {lap}: {rival} lunges up the inside, but {driver} slams the door shut! Huge defensive hold to protect {tribe} Tribe's Survival Points!", "Apex Camp defense under pressure! {driver} places the car perfectly on Lap {lap}, denying {rival} a Bounty Hunt steal by {gap}!", "Locked up! {rival} tries a late dive on Lap {lap} in Sector {sector}, runs wide, and {driver} keeps the position!"], "tyre_wear_and_fuel_energy_management": ["Lap {lap}: {driver}'s {tyre_compound} tyres are down to {tyre_wear}%—the pit wall is weighing an undercut before the cliff hits!", "Exile Camp's starting tyre handicap is showing on Lap {lap}—{driver} is losing grip in Sector {sector} at {tyre_wear}% wear!", "Lap {lap} battery check under {era_tag} rules: {driver} harvests energy through Sector {sector}, prepping a Manual Override surge!", "Fuel and thermal management is critical on Lap {lap} at {circuit}—{driver} lifts and coasts into Sector {sector} to protect the power unit."], "desperation_pace_final_quarter": ["Final 25% of the race at Lap {lap}! Exile Camp's Desperation Pace activates—{driver} suddenly finds two tenths a lap!", "Lap {lap}/{total_laps}: With nothing left to lose, Exile Camp runner {driver} unleashes Desperation Pace, hunting down {rival} at {gap}!", "Late-race surge on Lap {lap}! {driver} is flying on low fuel, threatening to flip the entire Tribal Survival table before the flag!"], "safety_car_and_vsc": ["YELLOW FLAGS, SECTOR {sector} on Lap {lap}! The Safety Car is deployed at {circuit}—the pack bunches up and Exile Camp's tyre handicap is wiped clean!", "Lap {lap} Safety Car! Every Tribe dives for the pit lane—double-stack chaos in the {tribe} Tribe garage!", "Virtual Safety Car on Lap {lap}! Drivers must hold delta through Sector {sector} while strategists recalculate the Bounty Hunt windows!", "Safety Car in this lap! {driver} backs the pack up through the final corner on Lap {lap}, ready to bolt at the green flag!"], "red_flag_and_standing_restarts": ["RED FLAG on Lap {lap} at {circuit}! Debris across Sector {sector} halts the race—cars return to the pit lane for a grid reset!", "Standing restart on Lap {lap}! Fresh rubber bolted on during the Red Flag stoppage—Apex Camp's tyre advantage is completely neutralized!", "Lights out again for the Lap {lap} sprint restart! {driver} and {rival} go wheel-to-wheel into Turn 1 with {gap} between them!"], "fastest_lap_shootouts": ["Lap {lap}: {driver} bolts on fresh softs and sets the fastest lap of the race—stealing a crucial +1 bonus point for the {tribe} Tribe!", "Purple across all three sectors on Lap {lap}! {driver} snatches the fastest lap point away from {rival}!"]}, "tribe_perk_activations": {"Jungle": ["Raindrops hit the visor at {circuit}, and {driver} comes alive! The Jungle Tribe's Apex Instinct erases the grip loss!", "Changing conditions? No problem for {driver}—pure Jungle Tribe adaptability as they carve past two cars in the spray!"], "Fighter": ["Late on the brakes into Turn 1! {driver} triggers Fighter Tribe's Relentless Assault and muscles past {rival}!", "Wheel-to-wheel brilliance from {driver}! That Fighter Tribe aggression turns a half-chance into a clean pass!"], "Soldier": ["While rivals blister their rubber in the heat, {driver} exercises Soldier Tribe Iron Discipline—tyre wear is barely moving!", "Textbook endurance management from {driver}! The Soldier Tribe stretches this stint five laps longer than anyone thought possible!"], "National": ["Unmatched pure speed! {driver} unleashes National Tribe Flagbearer Pace down the main straight at {circuit}!", "In clean air, nobody can touch {driver}—that National Tribe aerodynamic edge is worth three tenths a lap!"]}, "bounty_hunt_overtakes": ["BOUNTY CLAIMED on Lap {lap}! {driver} from Exile Camp hunts down Apex Camp's {rival} and steals {bounty_points} Survival Points directly from the {rival_tribe} Tribe!", "What a shake-up on Lap {lap}! {driver} ambushes {rival} on track—not only is that a place gained, it's a Supply Drop unlocked for their next pit stop!", "ROGUE BOUNTY! Unaligned runner {driver} picks off Apex Camp's {rival} on Lap {lap}, pocketing {bounty_points} individual championship points!"], "weather_and_circuit_modifiers": {"EXTREME_HEAT": ["Track temperatures are scorching at {circuit}! Extreme Heat is chewing through rear tyres—advantage Soldier Tribe!", "Thermal degradation has hit the cliff! Non-Soldier cars are sliding everywhere through Sector {sector}!"], "MONSOON_VARIABLE": ["Dark clouds burst over {circuit} on Lap {lap}! Monsoon conditions activated—it's hunting season for the Jungle Tribe!", "Standing water on the racing line! Drivers are tiptoeing through Sector {sector} while the Jungle Tribe attacks!"], "ATTRITION_STREET": ["Inches from the barriers at {circuit}! Street Fortress attrition is biting hard—one brush with the wall ends your Tribe's weekend!", "Chaos between the walls! High attrition at {circuit} rewards the boldest Fighter Tribe duellists!"], "POWER_TEMPLE": ["Full throttle for over 75% of the lap at {circuit}! This Power Temple pushes engines and National Tribe straight-line speed to the limit!"]}, "pit_stops_and_dnfs": ["Lap {lap}: {driver} dives into the pits—and redeems their Bounty Supply Drop for a lightning-fast 0.5-second pit-lane gain!", "Apex Camp pit-box priority pays off on Lap {lap}! {driver} is in and out cleanly on fresh {tyre_compound} tyres!", "HEARTBREAK FOR THE {tribe} TRIBE on Lap {lap}! {driver} pulls off at {circuit} with a mechanical failure—zero Survival Points from that side of the garage!"], "post_race_tribal_raid": ["Checkered flag at {circuit}! The {tribe} Tribe dominates the Survival Pool and earns the right to RAID the {rival_tribe} Tribe's garage!", "THE RAID IS IN! {tribe} Captain executes {raid_action} against the {rival_tribe} Tribe—shaking up the machinery before the next round!", "Tactical defense! Instead of stealing a car, the {tribe} Tribe activates an IMMUNITY SHIELD to block all Bounty Hunts next weekend!"], "sudden_death_elimination": ["Every three rounds, someone goes home! The {tribe} Tribe finishes bottom of the Survival Table—{driver} and {rival} must battle in a 5-lap equalized Sudden-Death Sprint!", "Identical spec cars, wet tarmac, five laps, zero mercy! {driver} vs. {rival} for the right to stay in the championship!", "IT'S OVER! {driver} wins the Sudden-Death Duel by {gap}! {rival} is ELIMINATED from King of Survival, and {driver} lives to fight another round!", "With {rival} eliminated, their surviving teammate {teammate} is drafted straight into the #1 Tribe's garage!", "With {rival} eliminated and the #1 Tribe's roster full, surviving teammate {teammate} enters the next round as a ROGUE FREE AGENT!"], "pre_finale_purge_and_grand_finale": ["THE PRE-FINALE PURGE! Regular-season Tribal War concludes—the #1 Tribe claims their +15 point bonus, and only the Top 10 drivers in points survive the cut!", "Heartbreak outside the Top 10! Drivers ranked 11th and below are eliminated before the Finale as the final 10 lock in!", "Tribes are dissolved! Ten survivors remain for The Last King Standing—every driver for themselves with double points on the line!", "Across eras, raids, and Sudden-Death sprints, {driver} crosses the line at {circuit} to be crowned the FORMULA 1 KING OF SURVIVAL!"]};
const KOS_C = (() => {
  const P = KOS_PACK || {}, L = P.lap_by_lap_micro_commentary || {}, T = P.tribe_perk_activations || {}, W = P.weather_and_circuit_modifiers || {};
  return { intro: P.weekend_intro_and_era, camp: P.qualifying_camp_clash, start: P.race_start_and_era_action, lap1: L.lap_1_launch_and_opening_chaos, battle: L.sector_battles_and_close_pursuit, clean: L.clean_overtakes_non_bounty, def: L.defensive_holds_and_repelled_attacks, tyre: L.tyre_wear_and_fuel_energy_management, desp: L.desperation_pace_final_quarter, sc: L.safety_car_and_vsc, red: L.red_flag_and_standing_restarts, fl: L.fastest_lap_shootouts, J: T.Jungle, F: T.Fighter, S: T.Soldier, N: T.National, bounty: P.bounty_hunt_overtakes, heat: W.EXTREME_HEAT, monsoon: W.MONSOON_VARIABLE, street: W.ATTRITION_STREET, power: W.POWER_TEMPLE, pit: P.pit_stops_and_dnfs, raid: P.post_race_tribal_raid, sd: P.sudden_death_elimination, fin: P.pre_finale_purge_and_grand_finale, rogue: P.rogue_free_agents };
})();
// lines about batteries, harvesting and Manual Override belong to the hybrid eras only
const kosEraOk = s => !((G.year < 2014 && /battery|harvest|ERS/i.test(s)) || (G.year < 2026 && /Manual Override|Override surge/i.test(s)));
function kosLine(cat, v, i) {
  const L = KOS_C[cat]; if (!L || !L.length) return null;
  const base = { circuit: WK && WK.track ? WK.track.name : '', year: G.year, total_laps: RACE ? RACE.laps : (WK && WK.track ? WK.track.laps : ''), era_tag: kosEra(G.year).tag, sector: 1 + Math.floor(Math.random() * 3) };
  const ok = L.map((t, k) => [t, k]).filter(([t]) => kosEraOk(t)); if (!ok.length) return null;
  const pickd = i != null ? (ok.find(x => x[1] === i) || null) : ok[Math.floor(Math.random() * ok.length)]; if (!pickd) return null;
  const s = pickd[0].replace(/\{(\w+)\}/g, (m, k) => { const x = (v && v[k] != null) ? v[k] : base[k]; return x != null && x !== '' ? x : m; });
  return /\{\w+\}/.test(s) ? null : s;
}
function kosSay(cat, v, opt) {
  const s = kosLine(cat, v, opt && opt.i); if (!s) return null;
  const K = G.kos; if (K && K.comm.slice(-6).some(x => x.s === s)) return null;   // no repeats of a line in quick succession
  if (K) { K.comm.push({ r: (WK && WK.kos ? WK.kos.r : G.round) + 1, s }); if (K.comm.length > 300) K.comm.shift(); }
  if (opt && opt.race && RACE === opt.race) {
    if (opt.log !== false) opt.race.msg('⚔️ ' + s, !!opt.big);
    if (typeof bcComm === 'function') { try { bcComm('pbp', s, opt.prio || 2); } catch (e) { } }
  }
  return s;
}
const kosWx = w => w > 0.75 ? 'Monsoon' : w > 0.45 ? 'Wet' : w > 0.15 ? 'Damp' : 'Dry';
function kosVars(id, x) {
  const K = G.kos, T = K && K.tr[id], c = RACE && RACE.cars ? RACE.cars.find(y => y.d.id === id) : null, W = WK && WK.kos;
  const camp = c && RACE.kos && RACE.kos.camp ? RACE.kos.camp[id] : W && W.camp && T ? W.camp[T] : null;
  return Object.assign({ driver: kosNm(id), tribe: T ? KOS_TN[T] : 'Rogue', camp_tier: camp ? KOS_CAMP[camp] : 'Standard Camp', tyre_compound: c ? TYRES[c.tyre].name : 'fresh', tyre_wear: c ? Math.max(0, Math.round((1 - c.wear) * 100)) : 100, weather: kosWx(RACE ? RACE.wet || 0 : 0) }, x || {});
}

// every other weekend format is off in a King of Survival season (and so are The Ladder and The Time Hotel)
isCW = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isCW);
isAR = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isAR);
isCC = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isCC);
isWC = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isWC);
isH2GP = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isH2GP);
isSprintRound = (function (prev) { return function (G0, i) { if (kosOn(G0)) return false; return prev.apply(this, arguments); }; })(isSprintRound);

// ---------- the season register ----------
function kosInit() {
  if (!kosOn()) return null;
  if (G.kos && G.kos.year === G.year) return G.kos;
  G.kos = { v: 1, year: G.year, drafted: false, tr: {}, pool: [], st: {}, outAt: {}, retired: {}, hist: [], comm: [], eff: null, fin: null, S0: 0, cap: 0, capt: {} };
  return G.kos;
}
const kosAlive = () => { const K = G.kos; return K ? K.pool.filter(id => K.st[id] === 'in') : []; };
const kosIn = id => !!(G.kos && G.kos.st[id] === 'in');
const kosMembers = (T, aliveOnly = true) => { const K = G.kos; return K ? K.pool.filter(id => K.tr[id] === T && (!aliveOnly || K.st[id] === 'in')) : []; };
const kosLiveTribes = () => KOS_T.filter(T => kosMembers(T).length);
const kosPts = id => (kosD(id) || {}).pts || 0;
// the normalized car rating (85.0–100.0 across this season's cars)
const kosRaw = t => t ? (t.aero * 0.5 + teamPower(G, t) * 0.5 + t.chassis * 0.6) / 1.6 : 0;
function kosNC(tid) {
  const ts = [...new Set(Object.values(G.drivers).filter(d => d.team && kosIn(d.id) || (WK && WK.entries && WK.entries.some(e => e.d.id === d.id))).map(d => d.team))].map(id => G.teams[id]).filter(Boolean);
  const all = ts.length ? ts : Object.values(G.teams), r = all.map(kosRaw), mn = Math.min(...r), mx = Math.max(...r);
  const t = G.teams[tid]; if (!t) return 85;
  return mx - mn < 0.01 ? 92.5 : Math.round((85 + (kosRaw(t) - mn) / (mx - mn) * 15) * 10) / 10;
}
const kosSpread = () => { const r = Object.values(G.teams).filter(t => Object.values(G.drivers).some(d => d.team === t.id && kosIn(d.id))).map(kosRaw); return r.length > 1 ? Math.max(...r) - Math.min(...r) : 1; };
const kosOvr = d => overall(d) * 0.5 + kosNC(d.team) * 0.5;

// ---------- the Tribe draft: archetype affinity, balanced snake order, ±1.2 rating balance ----------
function kosArch(d) {
  return { J: d.wet * 0.45 + d.pace * 0.3 + (d.wet + d.craft) / 2 * 0.25, F: d.craft * 0.45 + (d.craft + d.pace) / 2 * 0.3 + (d.cons + d.craft) / 2 * 0.25, S: d.tyre * 0.4 + d.cons * 0.35 + (d.tyre + d.cons) / 2 * 0.25, N: d.pace * 0.5 + (d.pace * 0.6 + kosNC(d.team) * 0.4) * 0.3 + d.pace * 0.2 };
}
function kosDraft(ids) {
  const K = G.kos, ds = ids.map(kosD).filter(Boolean);
  const A = new Map(ds.map(d => [d.id, kosArch(d)])), st = {};
  KOS_T.forEach(T => { const v = ds.map(d => A.get(d.id)[T]), m = v.reduce((s, x) => s + x, 0) / Math.max(1, v.length), sd = Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / Math.max(1, v.length)) || 1; st[T] = [m, sd]; });
  const z = (d, T) => (A.get(d.id)[T] - st[T][0]) / st[T][1];
  const top2 = d => KOS_T.slice().sort((a, b) => z(d, b) - z(d, a)).slice(0, 2);
  const left = ds.slice().sort((a, b) => kosOvr(b) - kosOvr(a)), snake = [0, 1, 2, 3, 3, 2, 1, 0], tribes = { J: [], F: [], S: [], N: [] };
  for (let k = 0; left.length; k++) {
    const T = KOS_T[snake[k % 8]], win = left.slice(0, 4);
    const best = win.slice().sort((a, b) => ((top2(b).includes(T) ? 1 : 0) - (top2(a).includes(T) ? 1 : 0)) || (z(b, T) - z(a, T)))[0];
    tribes[T].push(best.id); left.splice(left.indexOf(best), 1);
  }
  // balance: no Tribe more than 1.2 from the mean car-driver rating
  const avg = T => tribes[T].reduce((s, id) => s + kosOvr(kosD(id)), 0) / Math.max(1, tribes[T].length);
  const mean = ds.reduce((s, d) => s + kosOvr(d), 0) / Math.max(1, ds.length);
  for (let g = 0; g < 200; g++) {
    const by = KOS_T.slice().sort((a, b) => avg(b) - avg(a)), hi = by[0], lo = by[3], dev = () => Math.max(...KOS_T.map(T => Math.abs(avg(T) - mean)));
    if (dev() <= 1.2) break;
    let best = null; const d0 = dev();
    tribes[hi].forEach(a => tribes[lo].forEach(b => {
      if (kosOvr(kosD(a)) <= kosOvr(kosD(b))) return;
      const ia = tribes[hi].indexOf(a), ib = tribes[lo].indexOf(b); tribes[hi][ia] = b; tribes[lo][ib] = a;
      const d1 = dev() + (top2(kosD(b)).includes(hi) ? 0 : 0.15) + (top2(kosD(a)).includes(lo) ? 0 : 0.15);
      tribes[hi][ia] = a; tribes[lo][ib] = b;
      if (d1 < d0 - 0.01 && (!best || d1 < best[2])) best = [a, b, d1];
    }));
    if (!best) break;
    const [a, b] = best; tribes[hi][tribes[hi].indexOf(a)] = b; tribes[lo][tribes[lo].indexOf(b)] = a;
  }
  KOS_T.forEach(T => tribes[T].forEach(id => { K.tr[id] = T; if (!K.pool.includes(id)) K.pool.push(id); K.st[id] = 'in'; }));
  K.archSt = st; K.arch = {}; ds.forEach(d => { K.arch[d.id] = top2(d)[0]; });
  K.S0 = K.pool.length; K.cap = Math.ceil(K.S0 / 4) + 2; K.drafted = true;
  K.draft = KOS_T.map(T => ({ T, ids: tribes[T].slice(), avg: Math.round(avg(T) * 10) / 10 }));
  kosCaptains();
  K.comm.push({ r: G.round + 1, s: `⚔️ King of Survival ${G.year}: ${K.pool.length} drivers drafted into four Tribes — ${KOS_T.map(T => `${KOS_IC[T]} ${KOS_TN[T]} ${tribes[T].length}`).join(' · ')}.` });
}
function kosCaptains() {
  const K = G.kos; K.capt = {};
  KOS_T.forEach(T => { const m = kosMembers(T); if (!m.length) return; K.capt[T] = m.slice().sort((a, b) => (kosPts(b) * 0.6 + kosD(b).cons * 0.4) - (kosPts(a) * 0.6 + kosD(a).cons * 0.4))[0]; });
}
// a driver's own career archetype (the Passive Perk a Rogue Free Agent keeps)
function kosArchOf(id) {
  const K = G.kos, d = kosD(id); if (!d) return null; if (K.arch && K.arch[id]) return K.arch[id];
  const A = kosArch(d), st = K.archSt; if (!st) return KOS_T.slice().sort((a, b) => A[b] - A[a])[0];
  return KOS_T.slice().sort((a, b) => (A[b] - st[b][0]) / st[b][1] - (A[a] - st[a][0]) / st[a][1])[0];
}
const kosPk = id => { const K = G.kos; return K ? (K.tr[id] || (K.arch && K.arch[id]) || null) : null; };
const kosIsRogue = id => { const K = G.kos; return !!(K && K.pool.includes(id) && !K.tr[id]); };
function kosRogue(id) { const K = G.kos; if (K.pool.includes(id)) return; K.pool.push(id); K.tr[id] = null; K.st[id] = 'in'; K.arch = K.arch || {}; K.arch[id] = kosArchOf(id); K.rj = K.rj || {}; K.rj[id] = G.round; }
function kosElim(id, how, retireCar) {
  const K = G.kos; if (!K || K.st[id] !== 'in') return;
  K.st[id] = 'out'; K.outAt[id] = { round: (WK && WK.kos ? WK.kos.r : G.round) + 1, how, k: ((WK && WK.kos ? WK.kos.r : G.round) + 1) * 100 + Object.keys(K.outAt).length };
  const d = kosD(id); if (retireCar && d && d.team) K.retired[d.team] = (K.retired[d.team] || 0) + 1;
}
standingsDrivers = (function (prev) { return function (G0, upto, ptsOf) {
  if (ptsOf || !kosOn(G0) || !G0.kos || G0.kos.year !== G0.year) return prev.apply(this, arguments);
  const K = G0.kos, fin = K.fin || [];
  return prev.call(this, G0, upto, d => fin.includes(d.id) ? 3e7 - fin.indexOf(d.id) : K.st[d.id] === 'in' ? 1e7 + (d.pts || 0) : K.st[d.id] === 'out' ? (K.outAt[d.id] || {}).k || 0 : -1e7 + (d.pts || 0));
}; })(standingsDrivers);

// ---------- the season planner ----------
viewSprintPlanner = (function (prev) { return function () {
  let h = prev.apply(this, arguments);
  if (!G || !G.timeline) return h;
  if (SPRP.kos == null) SPRP.kos = !!(G.cr && G.cr.kos === G.year);
  const N = G.cal.length, fs = N >= 6 ? N - 3 : N, dr = []; for (let i = 0; i < fs; i++) if ((i + 1) % 3 === 0) dr.push(i + 1);
  const card = `<div class="ld-plan kos-plan ${SPRP.kos ? 'on' : ''}"><div class="ld-ph"><b>⚔️ King of Survival — Tribal War</b><span class="dk-mut">four Tribes, camps, bounties, raids and Sudden-Death eliminations</span><span class="sp"></span><button class="${SPRP.kos ? 'pri' : ''}" data-a="kostog">${SPRP.kos ? '✓ King of Survival is ON' : 'Turn King of Survival on'}</button></div>${SPRP.kos ? `<div class="dk-mut small">Every driver is drafted into the 🌿 Jungle, 🥊 Fighter, 🛡️ Soldier or 🚩 National Tribe, each with a permanent Passive Perk. Each weekend, knockout qualifying (Q1–Q3) ranks the Tribes by the average grid slot of their top two drivers: Apex Camp, two Standard Camps, Exile Camp. The Grand Prix pays 25-18-15-12-10-8-6-4-2-1 (+1 fastest lap) into each Tribe's Survival Pool; Exile Camp drivers hunt Apex cars: each genuine pass for position steals 2 points from the Apex pool (one per Apex car, three per driver a race). Mid-season newcomers race as Rogue Free Agents (Standard Camp, own perk, one bounty a race worth +2 championship points). Tribes are capped at ${Math.ceil(((G.kos && G.kos.S0) || 20) / 4) + 2} drivers. The #1 Tribe raids the #4 Tribe's garage after every race. Sudden-Death Sprints (5 laps, equalized cars, wet track) after Round${dr.length > 1 ? 's' : ''} ${dr.join(', ') || '—'}: the loser is eliminated and his car retired.${fs < N ? ` Before Round ${fs + 1}, the Pre-Finale Purge: +15 points for every survivor of the #1 Tribe, then only the top ${KOS_FLOOR} on points go through. Rounds ${fs + 1}–${N} are the Grand Finale: Tribes dissolve, the bottom two in Rounds ${fs + 1} and ${fs + 2} go out, and Round ${N} pays double.` : ''}</div>` : ''}</div>`;
  const i = h.indexOf('<div class="row spp-tools">');
  h = i >= 0 ? h.slice(0, i) + card + h.slice(i) : card + h;
  if (!SPRP.kos) return h;
  const a = h.indexOf('<div class="row spp-tools">'), b = h.lastIndexOf('<div class="row" style="margin-top:14px">');
  if (a < 0 || b < a) return h;
  return h.slice(0, a) + `<div class="ld-lockn">🔒 While King of Survival is on, The Ladder, The Time Hotel and the sprint, Head To Head, World Cup, Constructor's Challenge, Amazing Race and Class Wars weekends are off, qualifying is always Q1–Q3 knockout, the points are 25-18-15-12-10-8-6-4-2-1 (+1 fastest lap) and the Lottery Draw is paused for the season.</div><div class="ld-lock">` + h.slice(a, b) + '</div>' + h.slice(b);
}; })(viewSprintPlanner);
A.kostog = () => { SPRP.kos = !SPRP.kos; if (SPRP.kos) { SPRP.ld = false; SPRP.th = false; [sprPlanSet, sprH2Set, sprWCSet, sprCCSet, sprARSet, sprCWSet].forEach(f => { try { f().clear(); } catch (e) { } }); } render(); };
A.ldtog = (function (prev) { return function () { prev.apply(this, arguments); if (SPRP.ld) { SPRP.kos = false; render(); } }; })(A.ldtog);
A.thtog = (function (prev) { return function () { prev.apply(this, arguments); if (SPRP.th) { SPRP.kos = false; render(); } }; })(A.thtog);
A.sprtog = (function (prev) { return function () { if (SPRP && SPRP.kos) return toast('⚔️ King of Survival is on: every round is a Tribal War round'); return prev.apply(this, arguments); }; })(A.sprtog);
A.sprall = (function (prev) { return function () { if (SPRP && SPRP.kos) return toast('⚔️ King of Survival is on: every round is a Tribal War round'); return prev.apply(this, arguments); }; })(A.sprall);
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.kos; if (on) { SPRP.ld = false; SPRP.th = false; }
  const r = prev.apply(this, arguments);
  G.cr = G.cr || {};
  if (on) { G.cr.kos = G.year; if (G.cr.ladder === G.year) delete G.cr.ladder; if (G.cr.hotel === G.year) delete G.cr.hotel; ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => G.cr[k] = []); G.sprPlanY = G.year; kosInit(); if (typeof ldModesOff === 'function') ldModesOff(); }
  else if (G.cr.kos === G.year) delete G.cr.kos;
  SPRP.kos = null; autosave(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function (i) {
  if (kosOn()) { const f = kosIsFin(i), fin = i === G.cal.length - 1; return { k: 'kos', ic: '⚔️', s: f ? (fin ? 'KING' : 'FIN') : kosDR(i) ? 'SD' : 'KOS', l: f ? (fin ? 'King of Survival · the Final Round (double points)' : 'King of Survival · Grand Finale: the bottom two are eliminated') : kosDR(i) ? 'King of Survival · Tribal War + Sudden-Death Elimination' : 'King of Survival · Tribal War' }; }
  return prev.apply(this, arguments);
}; })(rdFmt);
crCells = (function (prev) { return function (r, ctx) {
  const h = prev.apply(this, arguments);
  if (ctx !== 'g' || !kosOn()) return h;
  const i = h.indexOf('<div class="cr-cell on"><label class="cr-h"><b>🗓️ Weekend formats</b></label>'); if (i < 0) return h;
  let depth = 0, j = i;
  for (; j < h.length; j++) { if (h.startsWith('<div', j)) depth++; else if (h.startsWith('</div>', j)) { depth--; if (depth === 0) { j += 6; break; } } }
  return h.slice(0, i) + `<div class="cr-cell on"><label class="cr-h"><b>🗓️ Weekend formats</b></label><div class="small cr-note">⚔️ King of Survival runs this season: every round is a Tribal War weekend, so the other weekend formats are off.</div></div>` + h.slice(j);
}; })(crCells);
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || el.dataset.lot !== 'on' || el.dataset.lctx !== 'game' || !kosOn()) return;
  if (el.checked) { e.stopImmediatePropagation(); el.checked = false; toast('⚔️ The Lottery Draw is paused while King of Survival runs'); }
}, true);

// ---------- the weekend: the line-up, knockout qualifying, the points ----------
function kosRules() {
  if (!G.rules) G.rules = {};
  if (!G.kosR0 || G.kosR0.year !== G.year) { const r = G.rules; G.kosR0 = { year: G.year, quali: r.quali, qfmt: r.qfmt, points: r.points, fl: r.fl, bestN: r.bestN }; }
  const fin = G.round === G.cal.length - 1;
  G.rules.quali = 'knockout'; delete G.rules.qfmt;
  G.rules.points = KOS_PTS.map(p => fin ? p * 2 : p); G.rules.fl = 'top10'; G.rules.bestN = 0;
}
// the season rule set is rebuilt by the custom-regulations layer at every weekend and result: put King of Survival's back on top
if (typeof crApply === 'function') crApply = (function (prev) { return function (G0) { const r = prev.apply(this, arguments); try { if (G0 && G0 === G && kosOn(G0)) kosRules(); } catch (e) { } return r; }; })(crApply);
function kosRestore() {
  const r0 = G && G.kosR0; if (!r0 || kosOn() || !G.rules) return;
  ['quali', 'qfmt', 'points', 'fl', 'bestN'].forEach(k => { if (r0[k] === undefined) delete G.rules[k]; else G.rules[k] = r0[k]; });
  delete G.kosR0;
}
startWeekend = (function (prev) { return function () {
  kosRestore();
  if (kosOn()) kosRules();
  const r = prev.apply(this, arguments);
  if (kosOn()) kosRules();
  if (WK && kosOn()) { try { kosWeekend(); } catch (e) { console.error('kos', e); } render(); }
  return r;
}; })(startWeekend);
function kosWeekend() {
  const K = kosInit(), fin = kosIsFin(G.round);
  if (!K.drafted) kosDraft(WK.entries.map(e => e.d.id));
  // eliminated drivers are gone and their cars retired; newcomers race as Rogue Free Agents (but not in the Grand Finale)
  const byTeam = {};
  WK.entries.forEach(e => { if (K.st[e.d.id] === 'out') return; if (fin && !kosIn(e.d.id)) return; (byTeam[e.t.id] = byTeam[e.t.id] || []).push(e); });
  const keep = new Set();
  Object.entries(byTeam).forEach(([tid, es]) => { const t = G.teams[tid], cap = Math.max(0, (t && t.cars || 2) - (K.retired[tid] || 0)); const mem = es.filter(e => kosIn(e.d.id)), nw = es.filter(e => !kosIn(e.d.id)); mem.forEach(e => keep.add(e)); nw.slice(0, Math.max(0, cap - mem.length)).forEach(e => keep.add(e)); });   // a surviving driver always keeps his car; a retired car is never refilled
  WK.entries = WK.entries.filter(e => keep.has(e));
  WK.entries.forEach(e => { if (!K.pool.includes(e.d.id)) kosRogue(e.d.id); });
  kosCaptains();
  const eff = K.eff && K.eff.round === G.round ? K.eff : null;
  WK.kos = { r: G.round, finale: fin, final: G.round === G.cal.length - 1, circ: kosCirc(WK.track), camp: null, rank: null, avgQ: null, top: null, sandbag: {}, settled: false, pts: {}, raw: {}, bounty: [], raid: null, raidDone: false, duel: null, elimNow: [], cut: [], closed: false, eff };
  // the AI's "Exile Sandbag Gambit": a Tribe with a bottom-ranked car (< 88.0) on a circuit with long straights may accept Exile Camp on purpose
  if (!fin) KOS_T.forEach(T => { const m = WK.entries.filter(e => K.tr[e.d.id] === T && !isMine(e)); if (!m.length) return; const a = m.reduce((s, e) => s + kosNC(e.t.id), 0) / m.length; if (a < 88 && (WK.track.pw || 0) >= 0.6 && Math.random() < 0.30) WK.kos.sandbag[T] = 1; });
  kosSay('intro', {});
}
// qualifying: perks, the raid's car swap / loot, the sandbag gambit, and the push to escape Exile Camp
XPH.qualiSetPenalty = (function (prev) { return function (e, wet) {
  let v = prev ? prev.apply(this, arguments) || 0 : 0;
  try {
    if (!kosOn() || !WK || !WK.kos || !e || !e.d) return v;
    const K = G.kos, W = WK.kos, T = K.tr[e.d.id], P = kosPk(e.d.id), circ = W.circ, base = WK.track.base || 90;
    if (P === 'N' && circ === 'power') v -= 0.25;
    if (P === 'J') v -= (wet || 0) * (100 - e.d.wet) * 0.035;
    v += kosEffDelta(e.d.id, e.t, base);
    if (!W.finale && T && W.sandbag[T]) v += 0.6;
    if (!W.finale && T && !W.sandbag[T]) { const h = K.hist[K.hist.length - 1]; if (h && h.camps && h.camps[T] === 'exile') v -= 0.08; }
  } catch (x) { }
  return v;
}; })(XPH.qualiSetPenalty);
// the raid's effects on a driver's lap time this round (positive = slower)
function kosEffDelta(id, team, base) {
  const W = WK && WK.kos, E = W && W.eff, K = G.kos; if (!E) return 0;
  let d = 0;
  if (E.opt === 'heist' && E.swap) {
    const tr = WK.track, other = id === E.swap.a ? G.teams[E.swap.tb] : id === E.swap.b ? G.teams[E.swap.ta] : null;
    if (other && team) d += base * 0.0011 * (carScore(G, team, tr) - carScore(G, other, tr));
  }
  if (E.opt === 'loot') { const T = K.tr[id], s = base * 0.0011 * E.raw; if (T === E.w) d -= s; else if (T === E.l) d += s; }
  return d;
}
// the camps: each Tribe's average grid slot of its top two drivers
function kosCamps(ids) {
  const K = G.kos, pos = new Map(ids.map((id, i) => [id, i + 1])), avg = {}, top = {}, best = {};
  KOS_T.forEach(T => { const p = ids.filter(id => K.tr[id] === T && kosIn(id)).map(id => [id, pos.get(id)]).sort((a, b) => a[1] - b[1]).slice(0, 2); if (!p.length) return; top[T] = p; avg[T] = p.reduce((s, x) => s + x[1], 0) / p.length; best[T] = p[0][1]; });
  const rank = Object.keys(avg).sort((a, b) => avg[a] - avg[b] || best[a] - best[b]), camp = {};
  rank.forEach((T, i) => { camp[T] = i === 0 ? 'apex' : (rank.length >= 3 && i === rank.length - 1) ? 'exile' : 'std'; });
  return { rank, avg, top, camp };
}

// ---------- the races ----------
let KOS_GP = null;
A.startrace = (function (prev) { return function (q) {
  const W = WK && WK.kos;
  if (!W || W.cur !== 'duel' || !W.duel) return prev.apply(this, arguments);
  const D = W.duel, ent = id => WK.entries.find(e => e.d.id === id), keep = WK.grid;
  WK.grid = [D.a, D.b].map(ent).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak';
  try { prev.call(this, q); } finally { WK.grid = keep; }
}; })(A.startrace);
hxChain('raceInit', race => {
  if (race.sprint || race.wk !== WK || !WK || !WK.kos || !kosOn()) return;
  const W = WK.kos, K = G.kos, tr = {};
  const pk = {}; race.cars.forEach(c => { tr[c.d.id] = K.tr[c.d.id] || null; pk[c.d.id] = kosPk(c.d.id); });
  if (W.cur === 'duel') {
    const D = W.duel; race.laps = 5;
    race.rules = Object.assign({}, race.rules, { twoCompound: false });
    race.wet = race.wetTarget = 0.28 + Math.random() * 0.14; race.plan = [];
    race.cars.forEach(c => { c.tyre = 'I'; c.used = new Set(['I']); c.wear = 0; if (c.out) { c.out = null; c.dnfLap = null; } });
    const cs = race.cars.map(c => carScore(G, c.t, race.track));
    race.kos = { duel: [D.a, D.b], tr, pk, camp: {}, cs: cs.reduce((s, x) => s + x, 0) / Math.max(1, cs.length), soldier: race.cars.some(c => pk[c.d.id] === 'S') };
    race.msg(`⚔️ King of Survival · Sudden-Death Elimination Sprint · ${KOS_TN[D.T]} Tribe on Death Row · ${kosCd(D.a)} v ${kosCd(D.b)} · 5 laps, 100% equalized spec cars (rating 92.0), identical intermediate tyres, damp track. The loser is eliminated.`, true);
    kosSay('sd', kosVars(D.a, { rival: kosNm(D.b) }), { race, i: 1, big: true });
    return;
  }
  const camp = {}, cc = W.finale ? null : kosCamps(race.cars.slice().sort((a, b) => a.grid - b.grid).map(c => c.d.id));
  if (cc) { W.camp = cc.camp; W.rank = cc.rank; W.avgQ = cc.avg; W.top = cc.top; }
  race.cars.forEach(c => { const T = tr[c.d.id]; camp[c.d.id] = W.finale ? 'fin' : T && cc && cc.camp[T] ? cc.camp[T] : 'std'; });   // Rogue Free Agents are always Standard Camp
  const E = W.eff;
  race.kos = { tr, pk, camp, finale: W.finale, circ: W.circ, apex: cc ? cc.rank[0] : null, shield: E && E.opt === 'shield' ? E.w : null, said: {}, fl: null, bn: {}, bp: {} };
  // Exile Camp starts on worn Q2/Q3 tyres (82% life)
  race.cars.forEach(c => { if (camp[c.d.id] === 'exile') c.wear = Math.max(c.wear, 0.18); });
  // a Monsoon circuit always gets a rain cell
  if (W.circ === 'monsoon' && race.wet < 0.2 && !(race.plan || []).some(p => p.target > 0.05)) {
    const a = Math.max(2, Math.round(race.laps * (0.3 + Math.random() * 0.3))), b = Math.min(race.laps - 1, a + 6 + Math.floor(Math.random() * 8));
    race.plan = (race.plan || []).concat([{ lap: a, target: 0.35 + Math.random() * 0.3 }, { lap: b, target: 0 }]).sort((x, y) => x.lap - y.lap);
  }
  // the era's base mechanical DNF rate: the race's reliability is calibrated to it
  try {
    const R = kosEra(G.year).dnf, L = race.laps, ps = race.cars.map(c => simC('mech') * Math.pow(Math.max(1, 100 - teamRel(G, c.t)) / 15, 1.6));
    const f = m => ps.reduce((s, p) => s + 1 - Math.pow(1 - Math.min(0.5, p * m), L), 0) / Math.max(1, ps.length);
    let lo = 0.02, hi = 40; for (let k = 0; k < 40; k++) { const mid = Math.sqrt(lo * hi); if (f(mid) < R) lo = mid; else hi = mid; }
    race.kos.rel = Math.sqrt(lo * hi);
  } catch (e) { race.kos.rel = 1; }
  if (W.finale) race.msg(`👑 King of Survival · the Grand Finale${W.final ? ' · the FINAL ROUND — double points' : ` · Round ${W.r + 1 - kosFinStart() + 1} of 3 · the bottom two finishers are eliminated`}. Tribes are dissolved, every driver keeps their Passive Perk.`, true);
  else race.msg(`⚔️ King of Survival · Tribal War · ${cc.rank.map((T, i) => `${i + 1}. ${KOS_IC[T]} ${KOS_TN[T]} (${KOS_CAMP[cc.camp[T]]})`).join(' · ')}${W.circ ? ` · ${KOS_CIRC[W.circ].ic} ${KOS_CIRC[W.circ].n}: ${KOS_CIRC[W.circ].fx}` : ''}${race.kos.shield ? ` · 🛡 the ${KOS_TN[race.kos.shield]} Tribe carries an Immunity Shield` : ''}.`, true);
  const lead = race.cars.slice().sort((a, b) => a.grid - b.grid)[0];
  if (W.finale) kosSay('fin', {}, { race, i: 2, big: true });
  else {
    kosSay('intro', {}, { race, i: 1 });
    if (cc.rank[0]) kosSay('camp', kosVars(W.top[cc.rank[0]][0][0], { tribe: KOS_TN[cc.rank[0]] }), { race, i: 0, log: false });
    const ex = cc.rank.find(T => cc.camp[T] === 'exile'); if (ex) kosSay('camp', { tribe: KOS_TN[ex] }, { race, i: 1, log: false });
    const h = K.hist[K.hist.length - 1]; if (h && h.camps) { const up = cc.rank.find(T => cc.camp[T] === 'std' && h.camps[T] === 'exile'); if (up && W.top[up]) kosSay('camp', kosVars(W.top[up][0][0], { tribe: KOS_TN[up] }), { race, i: 2, log: false }); }
    if (W.circ && KOS_C[W.circ]) kosSay(W.circ, kosVars(lead.d.id, { lap: 1 }), { race, i: 0, log: false });
  }
  if (lead) kosSay('start', kosVars(lead.d.id, { gap: '0.0s' }), { race, i: 0, log: false });
  if (!W.finale) { const rg = race.cars.filter(c => kosIsRogue(c.d.id)); const nw = rg.find(c => (K.rj || {})[c.d.id] === W.r); if (nw) kosSay('rogue', kosVars(nw.d.id), { race, i: 0, log: false }); else if (rg.length && Math.random() < 0.5) kosSay('rogue', kosVars(rg[Math.floor(Math.random() * rg.length)].d.id), { race, i: 1, log: false }); }
});
// lap time: Passive Perks, circuit modifiers, the camps, the raid, Supply Drop battery surges, the duel's equalized cars
const _kos_lapTime = Race.prototype.lapTime;
Race.prototype.lapTime = function (c, lap) {
  let lt = _kos_lapTime.apply(this, arguments);
  const K = this.kos; if (!K) return lt;
  try {
    const id = c.d.id, T = (K.pk || K.tr)[id], w = this.wet || 0, base = this.track.base || 90, n = c.laps, L = this.laps, wk = this.G && this.G.year;
    if (T === 'J') { lt -= w * (100 - c.d.wet) * 0.035; if (K.circ === 'street') lt -= base * 0.0015; if (K.circ === 'monsoon') lt -= 0.35; else if (w > 0.25) lt -= 0.35; }
    if (T === 'S') { lt -= 0.03; if (wk >= 2014) lt -= 0.05; }
    if (T === 'N') { if (K.circ === 'power') lt -= 0.25; const ord = this.order(), i = ord.indexOf(c), a = i > 0 ? ord[i - 1] : null; if (!a || (a.dist - c.dist) / (this.L / Math.max(60, c.curLT || base)) > 1.5) lt -= 0.12; }
    if (K.duel) {   // equalized spec cars, and the Tribes' duel strategies
      lt += base * 0.0011 * (carScore(this.G, c.t, this.track) - K.cs);
      if (T === 'J') lt += n < 2 ? -0.25 : 0.05;
      if (T === 'N') lt += n < 2 ? -0.2 : 0.1;
      if (T !== 'S' && K.soldier && n >= 3) lt += 0.12;
      return lt;
    }
    const cp = K.camp[id];
    if (cp === 'apex' && n < 5) lt -= 0.3;
    if (cp === 'exile') { if (n < L * 0.1) lt += 0.3; if (n >= L * 0.75) lt -= 0.2; }
    if (c.kosSurge > 0) lt -= 0.15;
    if (!K.finale) lt += kosEffDelta(id, c.t, base);
  } catch (e) { }
  return lt;
};
const _kos_wearRate = Race.prototype.wearRate;
Race.prototype.wearRate = function (c) {
  let r = _kos_wearRate.apply(this, arguments); const K = this.kos; if (!K || K.duel) return r;
  const T = K.tr[c.d.id], P = (K.pk || K.tr)[c.d.id];
  if (P === 'S') r *= 0.8; else if (K.circ === 'heat') r *= 1.35;
  if (c.tyre === 'S' && (K.camp[c.d.id] === 'apex' || (T && WK && WK.kos && WK.kos.eff && WK.kos.eff.opt === 'loot' && WK.kos.eff.w === T))) r *= 0.9;   // the extra fresh soft set
  return r;
};
XPH.passMul = (function (prev) { return function (race, c, a) {
  const p = prev ? prev.apply(this, arguments) : undefined; let m = p == null ? 1 : p;
  const K = race && race.kos; if (!K || m === Infinity || m <= 0) return p;
  const Ta = K.tr[a.d.id], Pc = (K.pk || K.tr)[c.d.id], Pa = (K.pk || K.tr)[a.d.id], st = K.circ === 'street';
  if (Pc === 'F') m *= 1.25 * (st ? 1.15 : 1);
  if (Pa === 'F') m /= 1.10 * (st ? 1.15 : 1);
  const era = kosEra(G.year); if (era.slip) m *= era.slip;
  if (!K.finale && !K.duel) {
    const hunt = kosCanHunt(race, c, a);
    if (hunt) m *= 1.3;                                                                          // Bounty Hunter Mode
    if (hunt && K.camp[c.d.id] === 'exile') m /= 1.25;                                           // the Apex car's defensive block
  }
  return m;
}; })(XPH.passMul);
// can this car still claim a Bounty on that one? (Exile Camp: 3 a race; a Rogue Free Agent: 1; one per Apex car; same lap; no shield)
function kosCanHunt(race, c, a) {
  const K = race.kos; if (!K || K.finale || K.duel || K.camp[a.d.id] !== 'apex' || c.laps !== a.laps) return false;
  const id = c.d.id, rog = kosIsRogue(id), ex = K.camp[id] === 'exile' && !!K.tr[id];
  if (!rog && !ex) return false;
  if (!rog && K.shield === K.tr[a.d.id]) return false;
  if (rog && K.shield === K.tr[a.d.id]) return false;
  if (((K.bn || {})[id] || 0) >= (rog ? 1 : KOS_BMAX)) return false;
  return !(K.bp || {})[id + '>' + a.d.id];
}
XPH.crashMul = (function (prev) { return function (race, c) {
  const p = prev ? prev.apply(this, arguments) : undefined; let m = p == null ? 1 : p;
  const K = race && race.kos; if (!K) return p;
  if (K.circ === 'street' && !K.duel) m *= 1.5;
  if ((K.pk || K.tr)[c.d.id] === 'J' && Math.abs((race.wet || 0) - (race.wetTarget || 0)) > 0.05) m *= 0.8;
  return m;
}; })(XPH.crashMul);
XPH.relMul = (function (prev) { return function (race, c) {
  const p = prev ? prev.apply(this, arguments) : undefined; let m = p == null ? 1 : p;
  const K = race && race.kos; if (!K) return p;
  if (K.rel) m *= K.rel;
  if ((K.pk || K.tr)[c.d.id] === 'S' && G.year < 1990) m *= 0.5;
  return m;
}; })(XPH.relMul);
XPH.pitService = (function (prev) { return function (race, c) {
  const p = prev ? prev.apply(this, arguments) : undefined;
  const K = race && race.kos; if (!K || K.duel) return p;
  let v = p == null ? rnd(2.1, 3.2) : p;
  if (K.camp[c.d.id] === 'apex') v -= 0.4;
  if (c.kosDrop > 0) { c.kosDrop--; v -= 0.5; c._kosDropUsed = 1; }
  return Math.max(1.5, v);
}; })(XPH.pitService);
const _kos_doPit = Race.prototype.doPit;
Race.prototype.doPit = function (c, comp) { if (this.kos && this.kos.duel && !wcEmergency(this, c)) { c.pitReq = null; return; } return _kos_doPit.apply(this, arguments); };
const _kos_aiPit = Race.prototype.aiPit;
Race.prototype.aiPit = function (c) { if (this.kos && this.kos.duel && !wcEmergency(this, c)) return null; return _kos_aiPit.apply(this, arguments); };
// a Street Fortress: +50% Safety Car odds; a Tribe loses a car
const _kos_retire = Race.prototype.retire;
Race.prototype.retire = function (c, why, flag) {
  const was = !c.out, r = _kos_retire.apply(this, arguments);
  try {
    const K = this.kos;
    if (was && K && !K.duel && this === RACE) {
      if (K.circ === 'street' && flag && !this.sc && !this.vsc && this.incidentsOn && this.rules.sc && Math.random() < 0.5 * simC('scDeploy')) this.startSC();
      if (!/crash|collid|contact|wall|accident|spun|spin|barrier/i.test(String(why || '')) && K.tr[c.d.id] && (c.player || c.fav || Math.random() < 0.5)) kosSay('pit', kosVars(c.d.id, { lap: c.laps + 1, tribe: KOS_TN[K.tr[c.d.id]].toUpperCase() }), { race: this, i: 2, log: false });
    }
  } catch (e) { }
  return r;
};
hxChain('onPit', (race, c) => {
  const K = race.kos; if (!K || K.duel) return;
  if (c._kosDropUsed) { c._kosDropUsed = 0; kosSay('pit', kosVars(c.d.id, { lap: c.laps + 1 }), { race, i: 0, log: false }); race.msg(`📦 ${c.d.code} redeems a Bounty Supply Drop: −0.5 s in the pit box`, c.player || c.fav); }
  else if (K.camp[c.d.id] === 'apex' && (c.player || c.fav || Math.random() < 0.2)) kosSay('pit', kosVars(c.d.id, { lap: c.laps + 1 }), { race, i: 1, log: false });
});
// the lap: Supply Drop surges, the commentary
hxChain('onLap', (race, c, n) => {
  const K = race.kos; if (!K || K.duel) return;
  if (c.kosSurge > 0) c.kosSurge--;
  const ord = race.order().filter(x => !x.out), lead = ord[0]; if (c !== lead) return;
  kosLapComm(race, n, ord);
});
const kosGap = (race, a, b) => Math.max(0.1, (a.dist - b.dist) / (race.L / Math.max(60, a.curLT || 90)));
function kosLapComm(race, n, ord) {
  const K = race.kos, L = race.laps, a = ord[0], b = ord[1], say = (cat, v, i) => kosSay(cat, v, { race, log: false, i });
  if (!a) return;
  const v = (x, y, ex) => kosVars(x.d.id, Object.assign({ lap: n, rival: y ? y.d.name : '', gap: y ? kosGap(race, x, y).toFixed(1) + 's' : '' }, ex || {}));
  if (n === 1) { const ex = K.finale ? null : ord.find(x => K.camp[x.d.id] === 'exile'); return say('lap1', ex ? v(ex, ord[ord.indexOf(ex) - 1] || b) : v(a, b), ex ? 1 : 0); }
  if (K.finale) { if (n % 7 === 3 && n < L - 2) { const i = ord.findIndex((x, k) => k > 0 && kosGap(race, ord[k - 1], x) < 1.0); if (i > 0) say('battle', v(ord[i], ord[i - 1], { gap: kosGap(race, ord[i - 1], ord[i]).toFixed(1) + 's' })); } return; }
  if (n % 7 === 3 && n < L - 2) { const i = ord.findIndex((x, k) => k > 0 && kosGap(race, ord[k - 1], x) < 1.0); if (i > 0) return say('battle', v(ord[i], ord[i - 1], { gap: kosGap(race, ord[i - 1], ord[i]).toFixed(1) + 's' })); }
  if (n % 9 === 5) { const i = ord.findIndex((x, k) => k < ord.length - 1 && K.camp[x.d.id] === 'apex' && K.camp[ord[k + 1].d.id] === 'exile' && kosGap(race, x, ord[k + 1]) < 1.5); if (i >= 0) return say('def', v(ord[i], ord[i + 1], { gap: kosGap(race, ord[i], ord[i + 1]).toFixed(1) + 's' })); }
  if (n % 8 === 4) { const w = ord.filter(x => x.wear > 0.45).sort((x, y) => y.wear - x.wear)[0]; if (w) { const ex = K.camp[w.d.id] === 'exile' && n <= 12; return say('tyre', v(w, null), ex ? 1 : G.year >= 2014 && Math.random() < 0.4 ? 2 : Math.random() < 0.5 ? 0 : 3); } }
  if (n === Math.ceil(L * 0.75)) { const ex = ord.find(x => K.camp[x.d.id] === 'exile'); if (ex) { const r = ord[ord.indexOf(ex) - 1]; return say('desp', v(ex, r), r ? 1 : 0); } }
  if (n === Math.floor(L / 2) && K.circ === 'heat') { const s = ord.find(x => (K.pk || K.tr)[x.d.id] === 'S'); if (s) return say('S', v(s, null)); }
  if (n === Math.floor(L / 3)) { const nn = ord.find(x => (K.pk || K.tr)[x.d.id] === 'N'); if (nn && (K.circ === 'power' || nn === a)) return say('N', v(nn, null), K.circ === 'power' ? 0 : 1); }
}
// Bounty Hunts, perk moments, the Safety Car, the red flag, the fastest lap
hxChain('onStep', (race, dt) => {
  const K = race.kos; if (!K || race.t < 0) return;
  if (K.duel) {
    const lead = race.order().find(x => !x.out);
    if (lead && lead.laps !== K.dl && lead.laps < 4 && lead.laps >= 1) { K.dl = lead.laps; const o = race.order().filter(x => !x.out); if (o[1]) race.msg(`⚔️ Duel lap ${lead.laps + 1} of 5: ${o[0].d.code} leads ${o[1].d.code} by ${kosGap(race, o[0], o[1]).toFixed(1)} s`, false); }
    return;
  }
  const W = WK && WK.kos;
  race.cars.forEach(c => {
    if (c.lastPassT == null || c._kosPT === c.lastPassT) return; c._kosPT = c.lastPassT;
    const o = race.cars.find(x => x.d.id === c.lastPassOver); if (!o || c.laps < 1) return;
    const Tc = K.tr[c.d.id], To = K.tr[o.d.id], Pc = (K.pk || K.tr)[c.d.id];
    // a genuine on-track overtake for position (same lap: not lapping a backmarker, not unlapping), within the caps
    if (W && kosCanHunt(race, c, o) && !race.sc && !race.vsc && !race.red && o.pitT <= 0 && c.pitT <= 0 && !o.out && !(o.spin > 0) && !c.outLap && !o.outLap) {
      const rog = kosIsRogue(c.d.id), pts = 2; K.bp[c.d.id + '>' + o.d.id] = 1; K.bn[c.d.id] = (K.bn[c.d.id] || 0) + 1;
      W.bounty.push({ a: c.d.id, b: o.d.id, ta: Tc || null, tb: To, v: pts, lap: c.laps + 1, rogue: rog });
      if (race.laps - c.laps <= 6 || c.stops >= 2 && race.laps - c.laps < 12) c.kosSurge = (c.kosSurge || 0) + 3; else c.kosDrop = (c.kosDrop || 0) + 1;
      race.msg(`🎯 BOUNTY: ${c.d.code} (${rog ? 'Rogue Free Agent' : KOS_TN[Tc]}) passes Apex Camp ${o.d.code} — ${pts} Survival Points stolen from the ${KOS_TN[To]} Tribe${rog ? `, +${pts} championship points to ${c.d.code}` : ''} · ${rog ? '1/1' : K.bn[c.d.id] + '/' + KOS_BMAX}`, true);
      kosSay('bounty', kosVars(c.d.id, { lap: c.laps + 1, rival: o.d.name, rival_tribe: KOS_TN[To], bounty_points: pts }), { race, log: false, i: rog ? 2 : (Math.random() < 0.5 ? 0 : 1) });
      return;
    }
    if (Pc === 'F' && Math.random() < 0.12) kosSay('F', kosVars(c.d.id, { rival: o.d.name }), { race, log: false });
    else if (Pc === 'J' && (race.wet || 0) > 0.3 && Math.random() < 0.15) kosSay('J', kosVars(c.d.id), { race, log: false, i: 1 });
    else if ((c.player || c.fav || race.order().indexOf(c) < 3) && Math.random() < 0.18) kosSay('clean', kosVars(c.d.id, { lap: c.laps + 1, rival: o.d.name }), { race, log: false });
  });
  // rain arrives
  if ((race.wet || 0) > 0.3 && !K.said.rain) { K.said.rain = 1; const j = race.order().find(x => !x.out && (K.pk || K.tr)[x.d.id] === 'J'); if (K.circ === 'monsoon') kosSay('monsoon', { lap: race.leaderLap + 1 }, { race, i: 0, big: true }); if (j) kosSay('J', kosVars(j.d.id), { race, log: false, i: 0 }); }
  if (race.sc && !K.said.sc) { K.said.sc = 1; kosSay('sc', { lap: race.leaderLap + 1 }, { race, log: false, i: 0 }); }
  if (!race.sc && K.said.sc === 1) { K.said.sc = 2; const l = race.order().find(x => !x.out); if (l) kosSay('sc', kosVars(l.d.id, { lap: race.leaderLap }), { race, log: false, i: 3 }); }
  if (!race.sc && K.said.sc === 2 && race.t - (K.scT || 0) > 60) { K.said.sc = 0; }
  if (race.sc) K.scT = race.t;
  if (race.vsc && !K.said.vsc) { K.said.vsc = 1; kosSay('sc', { lap: race.leaderLap + 1 }, { race, log: false, i: 2 }); }
  if (!race.vsc) K.said.vsc = 0;
  if (race.red && !K.said.red) { K.said.red = 1; kosSay('red', { lap: race.leaderLap + 1 }, { race, i: 0, log: false }); }
  if (K.said.red === 1 && !race.red) { K.said.red = 2; const o = race.order().filter(x => !x.out); kosSay('red', o[1] ? kosVars(o[0].d.id, { lap: race.leaderLap + 1, rival: o[1].d.name, gap: kosGap(race, o[0], o[1]).toFixed(1) + 's' }) : { lap: race.leaderLap + 1 }, { race, i: Math.random() < 0.5 ? 1 : 2, log: false }); }
  if (race.fastest && race.fastest.c !== K.fl && race.leaderLap >= race.laps * 0.7) { const prevFl = K.fl; K.fl = race.fastest.c; if (prevFl) kosSay('fl', kosVars(K.fl.d.id, { lap: K.fl.laps, rival: prevFl.d.name }), { race, log: false, i: Math.random() < 0.5 ? 0 : 1 }); }
  else if (race.fastest && !K.fl) K.fl = race.fastest.c;
});

// ---------- the sessions end ----------
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.kos;
  if (!R || R.sprint || !R.kos || !W) return prev.apply(this, arguments);
  if (R.kos.duel) {
    cancelAnimationFrame(raf);
    const ord = R.order(), cls = ord.filter(c => !c.out).concat(ord.filter(c => c.out)), D = W.duel, w = cls[0] ? cls[0].d.id : D.a, l = w === D.a ? D.b : D.a;
    const gap = cls[1] && cls[0].finishT != null && cls[1].finishT != null && !cls[1].out ? (cls[1].finishT - cls[0].finishT).toFixed(3) + ' s' : 'a retirement';
    D.w = w; D.l = l; D.gap = gap; D.done = true;
    kosDuelSettle(D);
    W.cur = null; RACE = KOS_GP && KOS_GP.wk === WK ? KOS_GP : null; WK.stage = 'results'; autosave(); render(); window.scrollTo(0, 0); return;
  }
  W.cur = null; KOS_GP = R;
  return prev.apply(this, arguments);
}; })(finishRace);
// the Survival Pool, the bounties, the raid, Death Row, the Grand Finale's eliminations, the champion
applyRaceResult = (function (prev) { return function (G0, race, wk) {
  const out = prev.apply(this, arguments);
  try { if (wk && wk.kos && race && race.kos && !race.kos.duel && !race.sprint && kosOn(G0) && !wk.kos.settled) kosSettle(wk.kos, race); } catch (e) { console.error('kos', e); }
  return out;
}; })(applyRaceResult);
function kosSettle(W, race) {
  W.settled = true; const K = G.kos, s = G.results[G.results.length - 1], rows = s ? s.rows : [], ptsOf = id => { const r = rows.find(x => x.id === id); return r ? r.pts || 0 : 0; };
  const h = { round: W.r + 1, track: WK.track.short, finale: W.finale, final: W.final, circ: W.circ, camps: W.camp ? Object.assign({}, W.camp) : null, qrank: W.rank ? W.rank.slice() : null, avgQ: W.avgQ ? Object.assign({}, W.avgQ) : null, top: W.top ? JSON.parse(JSON.stringify(W.top)) : null, raw: {}, sc: {}, rank: [], bounty: W.bounty.slice(), drv: {}, raid: null, duel: null, elim: [], cut: [], champ: null, tr: {} };
  // a Rogue Free Agent's Bounty pays +2 individual championship points
  W.bounty.filter(b => b.rogue).forEach(b => { const r = rows.find(x => x.id === b.a), D = kosD(b.a); if (!r || !D) return; r.pts = (r.pts || 0) + b.v; r.kosB = (r.kosB || 0) + b.v; D.pts += b.v; if (D.res && D.res.length) D.res[D.res.length - 1] += b.v; if (G.teams[r.team]) G.teams[r.team].pts += b.v; });
  rows.forEach(r => { h.drv[r.id] = r.pts || 0; h.tr[r.id] = K.tr[r.id] || null; });
  if (!W.finale) {
    KOS_T.forEach(T => { if (!kosMembers(T).length && !rows.some(r => K.tr[r.id] === T)) return; h.raw[T] = rows.filter(r => race.kos.tr[r.id] === T).reduce((x, r) => x + (r.pts || 0), 0); h.sc[T] = h.raw[T]; });
    W.bounty.forEach(b => { if (b.ta && h.sc[b.ta] != null) h.sc[b.ta] += b.v; if (h.sc[b.tb] != null) h.sc[b.tb] -= b.v; });
    const bestPos = T => { const r = rows.find(x => race.kos.tr[x.id] === T && !x.out); return r ? r.pos : 999; };
    h.rank = Object.keys(h.sc).sort((a, b) => h.sc[b] - h.sc[a] || bestPos(a) - bestPos(b));
    W.pts = Object.assign({}, h.sc); W.raw = Object.assign({}, h.raw); W.srank = h.rank.slice();
    // the raid: #1 raids the last
    if (h.rank.length >= 2) { const w = h.rank[0], l = h.rank[h.rank.length - 1]; W.raid = { w, l, ai: null, pick: null }; W.raid.ai = kosRaidAI(W, h); }
    if (h.rank[0]) kosSay('raid', { tribe: KOS_TN[h.rank[0]], rival_tribe: KOS_TN[h.rank[h.rank.length - 1]] }, { i: 0 });
  } else if (!W.final) {
    // the Grand Finale: the bottom two finishers among the survivors are eliminated on the spot
    const alive = kosAlive(), absent = alive.filter(id => !rows.some(r => r.id === id)), ranked = rows.filter(r => kosIn(r.id)).map(r => r.id);
    const cut = ranked.slice().reverse().slice(0, ranked.length > 2 ? 2 : 0);   // the bottom two of the survivors who raced (a driver absent from the round is not eliminated for it)
    cut.forEach(id => { kosElim(id, `Bottom two in the Grand Finale (Round ${W.r + 1})`); W.elimNow.push(id); });
    h.elim = cut.slice();

  } else {
    const alive = kosAlive().sort((a, b) => kosPts(b) - kosPts(a) || ((rows.find(r => r.id === a) || { pos: 99 }).pos - (rows.find(r => r.id === b) || { pos: 99 }).pos));
    K.fin = alive.slice(); h.champ = alive[0] || null;
    if (alive[0]) kosSay('fin', kosVars(alive[0]), { i: 3 });
  }
  K.hist.push(h);
  // Death Row: every 3 rounds the Tribe with the lowest 3-round Survival Score sends its two lowest scorers to the Sudden-Death Sprint
  if (!W.finale && kosDR(W.r) && kosAlive().length > KOS_FLOOR) W.duel = kosDeathRow(W);
  kosCaptains(); autosave();
}
function kosDeathRow(W) {
  const K = G.kos, last = K.hist.filter(x => !x.finale).slice(-3), sum = T => last.reduce((s, x) => s + (x.sc[T] || 0), 0);
  const dsum = id => last.reduce((s, x) => s + (x.drv[id] || 0), 0), here = id => WK.entries.some(e => e.d.id === id);
  const order = KOS_T.filter(T => last.some(x => x.sc[T] != null)).sort((a, b) => sum(a) - sum(b));
  for (const T of order) {
    const m = kosMembers(T).filter(here); if (m.length < 2) continue;
    const pos = id => { const r = (G.results[G.results.length - 1] || { rows: [] }).rows.find(x => x.id === id); return r ? (r.out ? 99 : r.pos) : 99; };
    const [a, b] = m.sort((x, y) => dsum(x) - dsum(y) || kosPts(x) - kosPts(y) || pos(y) - pos(x));
    const D = { T, a, b, sum: sum(T), da: dsum(a), db: dsum(b), done: false, tribes: order.map(x => [x, sum(x)]) };
    kosSay('sd', kosVars(a, { rival: kosNm(b), tribe: KOS_TN[T] }), { i: 0 });
    return D;
  }
  return null;
}
function kosDuelSettle(D) {
  const K = G.kos, W = WK.kos, h = K.hist[K.hist.length - 1];
  const lt = (kosD(D.l) || {}).team;
  kosElim(D.l, `Lost the Sudden-Death Sprint to ${kosNm(D.w)} (${KOS_TN[D.T]} Tribe on Death Row)`, true);
  W.elimNow.push(D.l);
  // the surviving teammate is drafted into the #1 Tribe, unless it is at its Roster Cap: then a Rogue Free Agent
  const mate = lt ? (WK.entries.map(e => e.d.id).find(id => id !== D.l && kosD(id).team === lt && kosIn(id)) || Object.values(G.drivers).map(d => d.id).find(id => id !== D.l && kosD(id).team === lt && kosIn(id))) : null;
  if (mate) {
    const from = K.tr[mate] || null, top = (W.srank || []).find(T => kosMembers(T).length) || null;
    if (top && from === top) D.draft = { id: mate, from, to: from, stay: true };
    else { const to = top && kosMembers(top).length < K.cap ? top : null; K.tr[mate] = to; K.arch = K.arch || {}; if (!K.arch[mate]) K.arch[mate] = kosArchOf(mate); D.draft = { id: mate, from, to }; }
  }
  if (h) { h.duel = JSON.parse(JSON.stringify(D)); h.elim = (h.elim || []).concat([D.l]); }
  kosSay('sd', kosVars(D.w, { rival: kosNm(D.l), gap: D.gap }), { race: RACE, i: 2, big: true });
  if (D.draft && !D.draft.stay) kosSay('sd', { rival: kosNm(D.l), teammate: kosNm(D.draft.id) }, { i: D.draft.to ? 3 : 4 });
  kosCaptains(); autosave();
}
// the raid: the AI's decision tree (the winning Tribe's captain)
function kosRaidAI(W, h) {
  const K = G.kos, w = W.raid.w, l = W.raid.l, nc = id => kosNC(kosD(id).team);
  const wm = kosMembers(w), lm = kosMembers(l); if (!wm.length || !lm.length) return 'loot';
  const wLow = Math.min(...wm.map(nc)), lHigh = Math.max(...lm.map(nc));
  const nt = G.cal[W.r + 1] != null ? roundTrack(G, W.r + 1) : null, nc2 = kosCirc(nt);
  let streak = 0; for (let i = K.hist.length - 1; i >= 0 && K.hist[i].camps && K.hist[i].camps[w] === 'apex'; i--) streak++;
  if (W.camp && W.camp[w] === 'apex' && !(K.hist.length && K.hist[K.hist.length - 1].round === W.r + 1)) streak++;
  const tot = T => K.hist.concat([h]).filter((x, i, a) => a.indexOf(x) === i).reduce((s, x) => s + (x.sc[T] || 0), 0), others = KOS_T.filter(T => T !== w && h.sc[T] != null);
  const lead = tot(w) - Math.max(...others.map(tot), -1e9);
  if (wLow < 90 && lHigh >= 94) return 'heist';
  if ((nc2 === 'heat' || nc2 === 'street') && streak >= 2) return 'loot';
  if (lead <= 8 && nt && (nt.ot || 0) >= 0.5) return 'shield';
  return lHigh - wLow >= 2 ? 'heist' : 'loot';
}
const kosRaidMine = W => !!(W && W.raid && WK.entries.some(e => isMine(e) && G.kos.tr[e.d.id] === W.raid.w));
A.kosraid = el => { const W = WK.kos; if (!W || !W.raid || W.raidDone || !kosRaidMine(W)) return; W.raid.pick = el.dataset.v; wcKeepScroll(() => { autosave(); render(); }); };
function kosRaidDo() {
  const W = WK.kos, K = G.kos, R = W.raid; if (!R || W.raidDone) { W.raidDone = true; return; }
  W.raidDone = true; const opt = R.pick || R.ai, nc = id => kosNC(kosD(id).team);
  const E = { round: W.r + 1, opt, w: R.w, l: R.l, by: R.pick ? 'you' : 'ai', capt: K.capt[R.w] || null };
  if (opt === 'heist') {
    const a = kosMembers(R.w).sort((x, y) => nc(x) - nc(y))[0], b = kosMembers(R.l).sort((x, y) => nc(y) - nc(x))[0];
    if (a && b) E.swap = { a, b, ta: kosD(a).team, tb: kosD(b).team, ra: nc(a), rb: nc(b) };
  }
  if (opt === 'loot') E.raw = 2 / 15 * kosSpread();
  K.eff = W.r + 1 < G.cal.length ? E : null; R.done = E;
  const h = K.hist[K.hist.length - 1]; if (h && h.round === W.r + 1) h.raid = JSON.parse(JSON.stringify(E));
  if (opt === 'shield') kosSay('raid', { tribe: KOS_TN[R.w] }, { i: 2 });
  else kosSay('raid', { tribe: KOS_TN[R.w], rival_tribe: KOS_TN[R.l], raid_action: KOS_RAID[opt][1] }, { i: 1 });
  autosave();
}
// the last Tribal War round closes with the cut to the final ten for the Grand Finale
function kosClose() {
  const W = WK.kos, K = G.kos; if (!W || W.closed) return; W.closed = true;
  if (!W.finale && W.r === kosFinStart() - 1 && kosFinStart() < G.cal.length) {
    // the Final Tribal Bonus: +15 to every surviving member of the #1 Tribe in the season's Survival standings
    const tot = T => K.hist.filter(x => !x.finale).reduce((s, x) => s + (x.sc[T] || 0), 0), top = KOS_T.filter(T => kosMembers(T).length).sort((a, b) => tot(b) - tot(a))[0];
    const bonus = top ? kosMembers(top) : [];
    bonus.forEach(id => { const d = kosD(id); d.pts += 15; d.res = d.res || []; if (d.res.length) d.res[d.res.length - 1] += 15; else d.res.push(15); if (G.teams[d.team]) G.teams[d.team].pts += 15; });
    W.bonus = { T: top, ids: bonus.slice(), tot: top ? tot(top) : 0 };
    // the cut: the top 10 on points (tie-break: best race finishes) go through; 11th and below are eliminated
    const cb = new Map(); const cbOf = id => { if (!cb.has(id)) cb.set(id, countback(G, x => x.id === id)); return cb.get(id); };
    const alive = kosAlive().sort((a, b) => kosPts(b) - kosPts(a) || cbCompare(cbOf(a), cbOf(b)));
    const cut = alive.slice(KOS_FLOOR);
    cut.forEach(id => kosElim(id, `Ranked ${alive.indexOf(id) + 1}th in the Pre-Finale Purge (outside the top ${KOS_FLOOR})`));
    W.cut = cut; const h = K.hist[K.hist.length - 1]; if (h && h.round === W.r + 1) { h.cut = cut.slice(); h.bonus = JSON.parse(JSON.stringify(W.bonus)); }
    K.eff = null;
    kosSay('fin', {}, { i: 0 }); if (cut.length) kosSay('fin', {}, { i: 1 });
  }
  autosave();
}
A.kosduel = () => { const W = WK.kos; if (!W || !W.duel || W.duel.done) return; W.cur = 'duel'; WK.stage = 'wbreak'; A.startrace(); };
A.tohq = (function (prev) { return function () {
  const W = WK && WK.kos;
  if (W && WK.stage === 'results' && W.settled) {
    if (W.raid && !W.raidDone) { kosRaidDo(); render(); window.scrollTo(0, 0); return; }
    if (W.duel && !W.duel.done) return A.kosduel();
    kosClose();
  }
  return prev.apply(this, arguments);
}; })(A.tohq);
viewWeekend = (function (prev) { return function () {
  const W = WK && WK.kos;
  if (W && WK.stage === 'results' && W.settled && ((W.raid && !W.raidDone) || (W.duel && !W.duel.done))) {
    const lab = W.raid && !W.raidDone ? 'Execute the Tribal Raid →' : 'Race the Sudden-Death Sprint →';
    return prev.apply(this, arguments).replace(/(data-a="tohq" data-enter="1">)Continue</, '$1' + lab + '<');
  }
  return prev.apply(this, arguments);
}; })(viewWeekend);

// ---------- the grid page: the camps ----------
deskGrid = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !WK || !WK.kos || !kosOn()) return h;
  const box = `<div class="dk-fpbox kos-box">${kosCampHtml(true)}</div>`, i = h.lastIndexOf('<div class="dk-fpfoot">');
  return i >= 0 ? h.slice(0, i) + box + h.slice(i) : h + box;
}; })(deskGrid);
const kosRowSt = T => `--tc:${KOS_COL[T]};--ti:${dkInk(KOS_COL[T])}`;
function kosChip(T) { return T ? `<span class="kos-chip" style="--kc:${KOS_COL[T]}">${KOS_IC[T]} ${KOS_TN[T]}</span>` : '<span class="kos-chip kos-rogue">Rogue</span>'; }
function kosCampHtml(preview) {
  const W = WK.kos, K = G.kos;
  if (W.finale) { const al = kosAlive(); return `<div class="ld-res"><h3 class="grp-h">👑 The Last King Standing${W.final ? ' — the Final Round (double points)' : ` — Grand Finale Round ${W.r + 1 - kosFinStart() + 1} of 3`}</h3><div class="dk-mut small">Tribes are dissolved: every driver for themselves, each keeping their Passive Perk. ${W.final ? 'The highest points total after this race is crowned the Formula 1 King of Survival.' : 'The bottom two finishers are eliminated on the spot.'}</div><div class="ld-pairs">${al.sort((a, b) => kosPts(b) - kosPts(a)).map((id, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''}">${i + 1}. ${esc(kosCd(id))} ${kosPts(id)} pts ${K.tr[id] ? KOS_IC[K.tr[id]] : ''}</span>`).join('')}</div></div>`; }
  const ids = (preview ? WK.grid || [] : []).map(e => e.d.id), cc = preview && ids.length ? kosCamps(ids) : { rank: W.rank || [], avg: W.avgQ || {}, top: W.top || {}, camp: W.camp || {} };
  if (!cc.rank.length) return '';
  const fx = { apex: '+1 fresh soft set · −0.4 s pit box · peak engine mapping laps 1–5', std: 'standard allocation, neutral mapping', exile: 'starts on worn tyres (82%) · restricted flow for the first 10% · Bounty Hunting unlocked (3 a race, 1 per Apex car, +2 each) · Desperation Pace −0.20 s/lap in the final 25%' };
  const E = W.eff, ci = W.circ ? KOS_CIRC[W.circ] : null;
  return `<div class="ld-res"><h3 class="grp-h">⚔️ Territory &amp; Resource Clash — the camps for Sunday${preview ? ' <span class="dk-mut small">(from the starting grid)</span>' : ''}</h3><table class="dkfp ld-tab kos-tab"><thead><tr><th>#</th><th class="l">Tribe</th><th class="l">Top two on the grid</th><th class="ra">Avg</th><th class="l">Camp</th><th class="l">Sunday</th></tr></thead><tbody>${cc.rank.map((T, i) => `<tr class="kos-${cc.camp[T]}" style="${kosRowSt(T)}"><td class="pos">${i + 1}</td><td class="l">${KOS_IC[T]} ${KOS_TN[T]}</td><td class="l small">${(cc.top[T] || []).map(([id, p]) => `${esc(kosCd(id))} P${p}`).join(' · ')}</td><td class="ra"><b>${(cc.avg[T] || 0).toFixed(1)}</b></td><td class="l"><b>${KOS_CAMP[cc.camp[T]]}</b></td><td class="l small">${fx[cc.camp[T]]}</td></tr>`).join('')}</tbody></table>${ci ? `<div class="dk-mut small">${ci.ic} <b>${ci.n}</b>: ${ci.fx}.</div>` : ''}${E ? `<div class="dk-mut small">🏴 Raid in effect: ${kosRaidTxt(E)}</div>` : ''}${Object.keys(W.sandbag).length ? `<div class="dk-mut small">🎲 Sandbag gambit: the ${Object.keys(W.sandbag).map(T => KOS_TN[T]).join(' and ')} Tribe${Object.keys(W.sandbag).length > 1 ? 's' : ''} eased off in qualifying to farm Exile bounties.</div>` : ''}</div>`;
}
function kosRaidTxt(E) {
  if (!E) return '';
  if (E.opt === 'heist' && E.swap) return `${KOS_IC[E.w]} ${KOS_TN[E.w]} pulled a Chassis/Engine Heist: ${esc(kosNm(E.swap.a))} races the ${esc((G.teams[E.swap.tb] || {}).name || '')} car (${E.swap.rb}) and ${esc(kosNm(E.swap.b))} the ${esc((G.teams[E.swap.ta] || {}).name || '')} car (${E.swap.ra}) this round`;
  if (E.opt === 'loot') return `${KOS_IC[E.w]} ${KOS_TN[E.w]} looted the ${KOS_TN[E.l]} garage: an extra fresh soft set and +2.0 car rating for ${KOS_TN[E.w]}, −2.0 for ${KOS_TN[E.l]} this round`;
  return `${KOS_IC[E.w]} ${KOS_TN[E.w]} carries an Immunity Shield: no Bounty Hunts on its drivers this round`;
}

// ---------- the results page: the Survival Pool, the raid, Death Row ----------
function kosPostHtml() {
  const W = WK.kos, K = G.kos, h = K.hist[K.hist.length - 1]; if (!h || h.round !== W.r + 1) return '';
  if (W.finale) {
    const al = kosAlive().sort((a, b) => kosPts(b) - kosPts(a));
    return `<div class="ld-res"><h3 class="grp-h">👑 The Last King Standing</h3>${W.final ? (K.fin && K.fin[0] ? `<div class="ld-champ">👑 ${esc(kosNm(K.fin[0]))} is the ${G.year} Formula 1 King of Survival</div>` : '') : `${h.elim.length ? `<div class="ld-elim">❌ Eliminated (bottom two): ${h.elim.map(id => `<b>${esc(kosNm(id))}</b>`).join(', ')}</div>` : ''}`}<div class="ld-pairs">${al.map((id, i) => `<span class="cw-chip ${i === 0 ? 'w' : ''}">${i + 1}. ${esc(kosNm(id))} <b>${kosPts(id)}</b>${K.tr[id] ? ' ' + KOS_IC[K.tr[id]] : ''}</span>`).join('')}</div></div>`;
  }
  const rk = h.rank, R = W.raid, D = W.duel;
  const pool = `<table class="dkfp ld-tab kos-tab"><thead><tr><th>#</th><th class="l">Tribe</th><th class="l">Camp</th><th class="l">Drivers' points</th><th class="ra">Points</th><th class="ra">Bounties</th><th class="ra">Survival</th><th class="ra">Last 3</th></tr></thead><tbody>${rk.map((T, i) => { const b = h.sc[T] - h.raw[T], last = K.hist.filter(x => !x.finale).slice(-3).reduce((s, x) => s + (x.sc[T] || 0), 0); return `<tr style="${kosRowSt(T)}"><td class="pos">${i + 1}</td><td class="l">${KOS_IC[T]} ${KOS_TN[T]}</td><td class="l small">${h.camps && h.camps[T] ? KOS_CAMP[h.camps[T]] : '—'}</td><td class="l small">${Object.keys(h.drv).filter(id => h.tr[id] === T && h.drv[id]).map(id => `${esc(kosCd(id))} ${h.drv[id]}`).join(' · ') || '—'}</td><td class="ra">${h.raw[T]}</td><td class="ra"><b class="${b > 0 ? 'ld-up' : b < 0 ? 'ld-dn' : ''}">${b > 0 ? '+' : ''}${b}</b></td><td class="ra"><b>${h.sc[T]}</b></td><td class="ra">${last}</td></tr>`; }).join('')}</tbody></table>${h.bounty.length ? `<div class="ld-pairs">${h.bounty.map(b => `<span class="cw-chip">🎯 L${b.lap} ${esc(kosCd(b.a))} ${(b.ta ? KOS_IC[b.ta] : 'Rogue')} › ${esc(kosCd(b.b))} ${KOS_IC[b.tb]} <b>${b.v}</b></span>`).join('')}</div>` : '<div class="dk-mut small">No Bounty Hunts this round.</div>'}`;
  let raid = '';
  if (R) {
    const mine = kosRaidMine(W), cur = R.pick || R.ai;
    raid = `<div class="ld-res"><h3 class="grp-h">🏴 The Tribal Raid <span class="dk-mut small">${KOS_IC[R.w]} ${KOS_TN[R.w]} (#1) raids ${KOS_IC[R.l]} ${KOS_TN[R.l]} (#${rk.length})${K.capt[R.w] ? ' · captain ' + esc(kosNm(K.capt[R.w])) : ''}</span></h3>${W.raidDone ? `<div class="ld-oo">✅ ${esc(KOS_RAID[R.done.opt][0])}${R.done.by === 'you' ? ' (your call)' : ''} — ${kosRaidTxt(Object.assign({}, R.done)).replace(/ this round$/, ' next round')}</div>` : `<div class="ar-decs"><div class="ar-dec"><b>${mine ? 'Your captain\'s call' : 'The captain\'s call (AI)'}</b> <span class="dk-mut">AI recommends: ${KOS_RAID[R.ai][0]}</span><div class="ar-tgts">${['heist', 'loot', 'shield'].map(k => `<button class="wc-jk ${cur === k ? 'on' : ''}" data-a="kosraid" data-v="${k}" ${mine ? '' : 'disabled'}>${k === 'heist' ? '🔧' : k === 'loot' ? '🛞' : '🛡'} ${KOS_RAID[k][0]} <small>${k === 'heist' ? `swap ${KOS_TN[R.w]}'s lowest-rated car with ${KOS_TN[R.l]}'s highest-rated car next round` : k === 'loot' ? `steal a fresh soft set and +2.0 car rating from ${KOS_TN[R.l]} next round` : `no Bounty Hunts on ${KOS_TN[R.w]} next round`}</small></button>`).join('')}</div></div></div>`}</div>`;
  }
  let dr = '';
  if (D) dr = `<div class="ld-res kos-dr"><h3 class="grp-h">☠️ Death Row — Sudden-Death Elimination</h3><div class="dk-mut small">3-round Survival Scores: ${D.tribes.map(([T, v]) => `${KOS_IC[T]} ${KOS_TN[T]} ${v}`).join(' · ')}. ${KOS_TN[D.T]} is lowest: its two lowest scorers over those rounds (${esc(kosCd(D.a))} ${D.da}, ${esc(kosCd(D.b))} ${D.db}) race 5 laps in equalized spec cars on a damp track. The loser is eliminated and his car retired; his surviving teammate is drafted into the #1 Tribe, or becomes a Rogue Free Agent if the #1 Tribe is at its Roster Cap (${G.kos.cap}).</div><div class="${D.done ? 'ld-elim' : 'th-dl'}">⚔️ ${esc(kosNm(D.a))} v ${esc(kosNm(D.b))}${D.done ? ` — ✅ ${esc(kosNm(D.w))} survives (by ${esc(D.gap)}) · ❌ ${esc(kosNm(D.l))} is ELIMINATED${D.draft && !D.draft.stay ? ` · ${esc(kosNm(D.draft.id))} drafted ${D.draft.to ? 'by the ' + KOS_TN[D.draft.to] + ' Tribe' : 'as a Rogue Free Agent'}` : ''}` : ''}</div>${!D.done && W.raidDone ? '<div class="row"><button class="pri" data-a="kosduel">Race the Sudden-Death Sprint →</button></div>' : ''}</div>`;
  else if (kosDR(W.r)) dr = `<div class="dk-mut small">☠️ No Sudden-Death Sprint: ${kosAlive().length <= KOS_FLOOR ? `only ${KOS_FLOOR} drivers remain (the grid floor)` : 'no Tribe on Death Row has two drivers at this event'}.</div>`;
  const nxt = W.r === kosFinStart() - 1 && kosFinStart() < G.cal.length ? `<div class="dk-mut small">👑 After this round the Tribes dissolve: the Pre-Finale Purge gives every survivor of the #1 Tribe in the season's Survival standings +15 points, then the top ${KOS_FLOOR} on points go through to the Grand Finale${W.closed && W.bonus && W.bonus.T ? ` — +15 for ${KOS_TN[W.bonus.T]}: ${W.bonus.ids.map(id => esc(kosCd(id))).join(', ')}` : ''}${W.closed && W.cut.length ? ` — out: ${W.cut.map(id => esc(kosNm(id))).join(', ')}` : ''}.</div>` : '';
  return `<div class="ld-res"><h3 class="grp-h">⚔️ Tribal Survival Pool — Round ${W.r + 1}</h3>${pool}</div>${raid}${dr}${nxt}`;
}
deskRaceRes = (function (prev) { return function (sprint) {
  const h = prev.apply(this, arguments);
  if (sprint || !WK || !WK.kos || !G.kos || !WK.kos.settled) return h;
  const i = h.lastIndexOf('<div class="dk-fpfoot">');
  return i >= 0 ? h.slice(0, i) + `<div class="dk-fpbox ld-resbox">${kosPostHtml()}</div>` + h.slice(i) : h + kosPostHtml();
}; })(deskRaceRes);

// ---------- the broadcast view's right-hand panel ----------
if (typeof FMT_BOARD_IDS !== 'undefined') FMT_BOARD_IDS.push('kossb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.kos && !R.sprint) return 'King of Survival'; return prev.apply(this, arguments); }; })(fmtOfRace);
function kosBoard() {
  const host = document.querySelector('.dk-mapbox'); if (!host || !RACE || !RACE.kos) return;
  let el = document.getElementById('kossb'); if (!el) { el = document.createElement('div'); el.id = 'kossb'; el.className = 'ar-sb ld-sb kos-sb'; host.appendChild(el); }
  const R = RACE, K = R.kos, W = WK.kos, ord = R.order(), PT = (G.rules && G.rules.points) || KOS_PTS;
  const proj = new Map(); ord.forEach((c, i) => proj.set(c.d.id, !c.out && i < PT.length ? PT[i] : 0));
  let strip = '';
  if (!K.duel && !K.finale) {
    const sc = {}; (W.rank || []).forEach(T => { sc[T] = ord.filter(c => K.tr[c.d.id] === T).reduce((s, c) => s + proj.get(c.d.id), 0); });
    W.bounty.forEach(b => { if (sc[b.ta] != null) sc[b.ta] += b.v; if (sc[b.tb] != null) sc[b.tb] -= b.v; });
    strip = `<div class="kos-strip">${(W.rank || []).slice().sort((a, b) => sc[b] - sc[a]).map(T => `<span style="--kc:${KOS_COL[T]}"><b>${KOS_IC[T]} ${KOS_TN[T]}</b><small>${KOS_CAMP[W.camp[T]].replace(' Camp', '')}</small><em>${sc[T]}</em></span>`).join('')}</div>`;
  }
  const sub = K.duel ? `Sudden-Death Sprint · ${K.duel.map(kosCd).join(' v ')} · 5 laps · equalized · damp` : K.finale ? (W.final ? 'Grand Finale · FINAL ROUND · double points' : 'Grand Finale · bottom two are eliminated') : `Tribal War${K.circ ? ' · ' + KOS_CIRC[K.circ].ic + ' ' + KOS_CIRC[K.circ].n : ''}${K.shield ? ' · 🛡 ' + KOS_TN[K.shield] + ' shielded' : ''} · ${W.bounty.length} bount${W.bounty.length === 1 ? 'y' : 'ies'}`;
  const run = ord.filter(c => !c.out);
  const rows = ord.map((c, i) => {
    const id = c.d.id, T = K.tr[id], cp = K.camp[id], ahead = i > 0 ? ord[i - 1] : null;
    let st = '';
    if (K.duel) st = '<small>DUEL</small>';
    else if (K.finale) st = !W.final && !c.out && run.indexOf(c) >= run.length - 2 ? '<small class="ld-dn">⚠️ ELIM ZONE</small>' : '';
    else {
      const hunt = R.started && c.laps >= 1 && ahead && !c.out && K.camp[ahead.d.id] === 'apex' && (cp === 'exile' || (T && T === K.third)) && K.shield !== K.tr[ahead.d.id] && kosGap(R, ahead, c) < 1.2;
      st = `${hunt ? '<b class="ld-up">🎯 HUNT</b> ' : ''}${c.kosDrop ? '📦' + (c.kosDrop > 1 ? c.kosDrop : '') + ' ' : ''}${c.kosSurge ? '⚡ ' : ''}<small>${kosIsRogue(id) ? 'ROGUE · STD' : KOS_CAMP[cp] ? KOS_CAMP[cp].replace(' Camp', '').toUpperCase() : ''}</small>`;
    }
    return `<div class="wc-avr ld-r ${c.player ? ' me' : ''}"><span>${i + 1}</span><i style="background:${T ? KOS_COL[T] : '#666'}" title="${T ? KOS_TN[T] : 'Rogue'}"></i><b>${esc(c.d.code)}</b><em>${T ? KOS_IC[T] : '·'}</em><small>${K.duel ? '' : (kosPts(id) || 0) + (proj.get(id) ? ' +' + proj.get(id) : '')}</small><small class="st">${c.out ? 'OUT ' : ''}${st}</small></div>`;
  }).join('');
  const html = `<div class="wc-avh">⚔️ KING OF SURVIVAL · ROUND ${W.r + 1}${K.finale ? ' · GRAND FINALE' : ''}</div><div class="ar-rb">${esc(sub)}</div>${strip}<div class="ld-colh"><span>POS</span><span>DRIVER</span><span>TRIBE</span><span>PTS +RACE</span><span>${K.duel ? 'STATUS' : K.finale ? 'STATUS' : 'CAMP · HUNT'}</span></div>${rows}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  try { if (RACE && RACE.kos) { kosBoard(); fmtDock(); const W = WK.kos, n = RACE.kos.duel ? 'SUDDEN-DEATH SPRINT' : RACE.kos.finale ? (W.final ? 'THE FINAL ROUND' : 'GRAND FINALE') : 'TRIBAL WAR'; const h = `⚔️ KING OF SURVIVAL · ${n} · ${RACE.cars.length} CARS`, ds = document.getElementById('dksess'); if (ds && ds._x !== h) { ds.innerHTML = h; ds._x = h; ds.title = ds.textContent; } } } catch (e) { }
  return r;
}; })(updateRaceUI);

// ---------- the HQ ----------
function kosTribeCards() {
  const K = G.kos, totals = T => K.hist.filter(x => !x.finale).reduce((s, x) => s + (x.sc[T] || 0), 0), last3 = T => K.hist.filter(x => !x.finale).slice(-3).reduce((s, x) => s + (x.sc[T] || 0), 0);
  const fin = K.hist.some(x => x.finale) || kosIsFin(G.round);
  return `<div class="kos-tribes">${KOS_T.map(T => { const m = K.pool.filter(id => K.tr[id] === T || (K.st[id] === 'out' && (K.hist.slice().reverse().find(x => x.tr && x.tr[id] !== undefined) || {}).tr?.[id] === T)).filter((id, i, a) => a.indexOf(id) === i); const h = K.hist[K.hist.length - 1];
    return `<div class="kos-tc" style="--kc:${KOS_COL[T]}"><div class="kos-th"><b>${KOS_IC[T]} ${KOS_TN[T]} Tribe</b><span>${fin ? 'dissolved' : h && h.camps && h.camps[T] ? KOS_CAMP[h.camps[T]] : ''}</span></div><div class="small dk-mut">${KOS_PERK[T][0]}: ${KOS_PERK[T][1]}</div><div class="kos-ts">Survival <b>${totals(T)}</b> · last 3 rounds <b>${last3(T)}</b>${K.capt[T] ? ` · captain <b>${esc(kosCd(K.capt[T]))}</b>` : ''}</div><table class="kos-mt">${m.sort((a, b) => (K.st[b] === 'in' ? 1 : 0) - (K.st[a] === 'in' ? 1 : 0) || kosPts(b) - kosPts(a)).map(id => { const d = kosD(id); return `<tr class="${K.st[id] === 'in' ? '' : 'ar-gone'}"><td>${tbar(d.team)}${esc(d.name)}</td><td class="r">${kosNC(d.team).toFixed(1)}</td><td class="r"><b>${d.pts}</b></td><td class="small">${K.st[id] === 'in' ? (K.capt[T] === id ? 'C' : '') : '❌ R' + K.outAt[id].round}</td></tr>`; }).join('')}</table></div>`; }).join('')}</div>`;
}
function kosHQ() {
  const K = kosInit(); if (!K) return '<div class="card">King of Survival is not running this season.</div>';
  const N = G.cal.length, fs = kosFinStart(), nt = G.round < N ? roundTrack(G, G.round) : null, nc = kosCirc(nt), rog = K.pool.filter(id => !K.tr[id] && K.st[id] === 'in');
  const out = K.pool.filter(id => K.st[id] === 'out').sort((a, b) => K.outAt[b].k - K.outAt[a].k);
  const comm = K.comm.slice(-12).reverse().map(x => `<div class="wc-cl"><small>R${x.r}</small>${esc(x.s)}</div>`).join('');
  const dr = []; for (let i = 0; i < fs; i++) if ((i + 1) % 3 === 0) dr.push(i + 1);
  return `<div class="card ld-hq kos-hq"><h3>⚔️ King of Survival — Tribal War ${G.year}</h3><div class="dk-mut small">${kosAlive().length} of ${K.pool.length} drivers survive · Sudden-Death Sprints after Round${dr.length > 1 ? 's' : ''} ${dr.join(', ') || '—'} (while more than ${KOS_FLOOR} remain)${fs < N ? ` · Grand Finale Rounds ${fs + 1}–${N} for the top ${KOS_FLOOR}: bottom two out in Rounds ${fs + 1} and ${fs + 2}, double points in Round ${N}` : ''} · era: ${kosEra(G.year).tag} (base mechanical DNF rate ${Math.round(kosEra(G.year).dnf * 100)}%).</div>${nt ? `<div class="ld-oo">Next: Round ${G.round + 1} — ${esc(nt.name)}${nc ? ` · ${KOS_CIRC[nc].ic} ${KOS_CIRC[nc].n}: ${KOS_CIRC[nc].fx}` : ' · no circuit modifier'}${K.eff && K.eff.round === G.round ? ` · 🏴 ${kosRaidTxt(K.eff)}` : ''}</div>` : ''}${K.drafted ? kosTribeCards() : '<div class="dk-mut">The Tribe draft happens at the first weekend.</div>'}${rog.length ? `<div class="dk-mut small">Rogue Free Agents (no Tribe, Standard Camp, own perk, 1 bounty a race): ${rog.map(id => esc(kosNm(id)) + ' ' + (K.arch && K.arch[id] ? KOS_IC[K.arch[id]] + ' ' : '') + kosPts(id)).join(' · ')}</div>` : ''}${out.length ? `<div class="ld-res"><h3 class="grp-h">❌ Eliminated</h3>${out.map(id => `<div class="small">R${K.outAt[id].round} · <b>${esc(kosNm(id))}</b> — ${esc(K.outAt[id].how)}</div>`).join('')}</div>` : ''}${comm ? `<div class="wc-comm ld-comm"><div class="wc-ch">🎙 Tribal War commentary</div>${comm}</div>` : ''}</div>`;
}
function kosHqCard(n, me) {
  const K = G.kos; if (!K || K.year !== G.year) return '';
  const totals = T => K.hist.filter(x => !x.finale).reduce((s, x) => s + (x.sc[T] || 0), 0), al = kosAlive().sort((a, b) => kosPts(b) - kosPts(a)), fin = kosIsFin(G.round) || K.fin;
  const tribes = fin ? '' : `<table>${KOS_T.filter(T => kosMembers(T).length).sort((a, b) => totals(b) - totals(a)).map((T, i) => `<tr><td>${i + 1}</td><td><span style="color:${KOS_COL[T]}">${KOS_IC[T]}</span> ${KOS_TN[T]} <span class="mut small">${kosMembers(T).length} left</span></td><td style="text-align:right">${totals(T)}</td></tr>`).join('')}</table>`;
  const drv = (K.fin || al).slice(0, n).map((id, i) => { const d = kosD(id); return `<tr class="${me(d) ? 'me' : ''}"><td>${i + 1}</td><td>${tbar(d.team)}${esc(d.name)} <span class="small">${K.tr[id] ? KOS_IC[K.tr[id]] : ''}</span></td><td style="text-align:right">${K.fin && K.fin[0] === id ? '👑 ' : ''}${d.pts}</td></tr>`; }).join('');
  return `<div class="card"><h3>⚔️ King of Survival</h3><div class="mut small">${K.fin ? '👑 ' + esc(kosNm(K.fin[0])) + ' is the King of Survival.' : `${al.length} drivers survive${fin ? ' · the Grand Finale' : ''}`}</div>${tribes ? `<div class="small mut" style="margin-top:6px">Tribal Survival Pool</div>${tribes}` : ''}<div class="small mut" style="margin-top:6px">Survivors' points</div><table>${drv}</table>${al.length > n ? `<div class="small mut">+ ${al.length - n} more in the Standings tab</div>` : ''}</div>`;
}
const _kos_hqTabs = hqTabs;
hqTabs = function () { const t = _kos_hqTabs.apply(this, arguments); if (kosOn() && !t.includes('kos')) { const i = t.indexOf('standings'); t.splice(i + 1, 0, 'kos'); } return t; };
TAB_NAMES.kos = '⚔️ Tribal War';
const _kos_viewHQ = viewHQ;
viewHQ = function () { if (TAB === 'kos' && kosOn()) return kosHQ(); return _kos_viewHQ.apply(this, arguments); };

// ---------- FIA documents ----------
function kosDocs() {
  const W = WK.kos, K = G.kos, have = k => docState().list.some(d => d.key === k); if (!W || !K) return;
  const sc = docSched(WK), q = sc.q || [1, 960], race = sc.race, E = id => (kosD(id) || {});
  if (W.r === (K.hist.length ? K.hist[0].round - 1 : W.r) && K.draft && !have('kosdraft') && !K.hist.length) {
    docAdd('kosdraft', 'King of Survival - The Tribe Draft', 'Decision', 0, 700, { kind: 'kostab', title: 'King of Survival: Tribal War - The Tribe Draft', head: ['TRIBE', 'PASSIVE PERK', 'DRIVERS', 'AVG RATING', 'CAPTAIN'], rows: K.draft.map(x => [KOS_TN[x.T].toUpperCase(), KOS_PERK[x.T][0].toUpperCase() + ': ' + KOS_PERK[x.T][1], x.ids.map(id => E(id).name).join(', '), x.avg.toFixed(1), K.capt[x.T] ? E(K.capt[x.T]).name : '-']), notes: ['Drivers were sorted by their era-normalized rating (driver 50%, car 50%, cars on an 85.0-100.0 scale) and drafted in balanced snake order (1-2-3-4-4-3-2-1), each Tribe taking the driver whose top two archetype affinities best match it. Tribes were then balanced so that none is more than 1.2 from the average rating. Captain: the highest of championship points x 0.6 + consistency x 0.4. Roster Cap: ceil(starting grid / 4) + 2 = ${K.cap} drivers per Tribe. Drivers who join after Round 1 race as Rogue Free Agents.', `Sudden-Death Sprints every 3 rounds while more than ${KOS_FLOOR} drivers remain. The last 3 rounds are the Grand Finale for the final ${KOS_FLOOR}.`] });
  }
  if (W.camp && !W.finale && RACE && RACE.kos && !RACE.kos.duel && !have('koscamp')) {
    docAdd('koscamp', 'Decision - King of Survival: Camp Tier Assignment', 'Decision', race[0], race[1] - 45, { kind: 'kostab', title: 'Territory & Resource Clash - Camp Tiers for the Grand Prix', head: ['RANK', 'TRIBE', 'TOP TWO DRIVERS (GRID)', 'AVERAGE', 'CAMP'], rows: W.rank.map((T, i) => [i + 1, KOS_TN[T].toUpperCase(), (W.top[T] || []).map(([id, p]) => `${E(id).name} P${p}`).join(', '), W.avgQ[T].toFixed(1), KOS_CAMP[W.camp[T]].toUpperCase()]), notes: ['Each Tribe is ranked by the average starting position of its top two drivers. APEX CAMP: one extra fresh soft set, -0.4 s stationary pit time, peak engine mapping laps 1-5. STANDARD CAMPS: standard allocation. EXILE CAMP: starts on worn tyres (82% life), restricted fuel/energy flow for the first 10% of the race, Bounty Hunting unlocked (a genuine pass for position on an Apex car steals 2 Survival Points; 1 per Apex car and 3 per driver a race) and -0.20 s per lap Desperation Pace in the final 25%. Rogue Free Agents are always Standard Camp.', W.circ ? `Circuit modifier: ${KOS_CIRC[W.circ].k.replace('_', ' ')} - ${KOS_CIRC[W.circ].fx}.` : 'No circuit modifier at this event.'].concat(W.eff ? ['Raid in effect: ' + kosRaidTxt(W.eff).replace(/[\u{1F300}-\u{1FAFF}☀-➿]️?\s?/gu, '') + '.'] : []) });
  }
  const h = K.hist[K.hist.length - 1];
  if (W.settled && h && h.round === W.r + 1) {
    if (!W.finale && !have('kossurv')) docAdd('kossurv', 'King of Survival - Tribal Survival Pool', 'Timing Sheet', race[0], race[1] + 140, { kind: 'kostab', title: 'Tribal Survival Pool - Round ' + (W.r + 1), head: ['RANK', 'TRIBE', 'CAMP', 'POINTS', 'BOUNTIES', 'SURVIVAL SCORE'], rows: h.rank.map((T, i) => [i + 1, KOS_TN[T].toUpperCase(), h.camps && h.camps[T] ? KOS_CAMP[h.camps[T]].toUpperCase() : '-', h.raw[T], (h.sc[T] - h.raw[T] > 0 ? '+' : '') + (h.sc[T] - h.raw[T]), h.sc[T]]), notes: ['All points scored by a Tribe\'s drivers (25-18-15-12-10-8-6-4-2-1, +1 for the fastest lap in the top 10) are summed into its Survival Score. Bounty Hunts (2 Survival Points stolen from the Apex Tribe; a Rogue Free Agent bounty pays him +2 championship points): ' + (h.bounty.length ? h.bounty.map(b => `lap ${b.lap} ${E(b.a).name} (${b.ta ? KOS_TN[b.ta] : 'Rogue'}) on ${E(b.b).name} (${KOS_TN[b.tb]}) ${b.v} pts`).join('; ') : 'none') + '.'] });
    if (W.finale && !have('kosfin')) docAdd('kosfin', W.final ? 'King of Survival - The Last King Standing' : 'Decision - King of Survival: Grand Finale Eliminations', 'Decision', race[0], race[1] + 150, { kind: 'kostab', title: W.final ? 'The Last King Standing - Final Classification' : 'Grand Finale - Eliminations after Round ' + (W.r + 1), head: ['POS', 'DRIVER', 'POINTS', 'STATUS'], rows: (W.final ? (K.fin || []) : kosAlive().concat(h.elim)).slice().sort((a, b) => (W.final ? 0 : (h.elim.includes(a) ? 1 : 0) - (h.elim.includes(b) ? 1 : 0)) || kosPts(b) - kosPts(a)).map((id, i) => [i + 1, E(id).name, kosPts(id), W.final ? (i === 0 ? 'KING OF SURVIVAL' : 'FINALIST') : h.elim.includes(id) ? 'ELIMINATED' : 'SURVIVES']), notes: [W.final ? 'Points were doubled in the Final Round. The highest cumulative total is crowned the Formula 1 King of Survival.' : 'The bottom two finishers among the surviving drivers who raced (retirements classified last) are eliminated on the spot.'] });
  }
  if (W.raidDone && W.raid && W.raid.done && !have('kosraid')) { const R = W.raid.done; docAdd('kosraid', 'Decision - King of Survival: The Tribal Raid', 'Decision', race[0], race[1] + 160, { kind: 'kostab', title: 'The Tribal Raid', head: ['RAIDING TRIBE', 'RAIDED TRIBE', 'RAID OPTION', 'EFFECT (NEXT ROUND)'], rows: [[KOS_TN[R.w].toUpperCase(), KOS_TN[R.l].toUpperCase(), KOS_RAID[R.opt][0].toUpperCase(), kosRaidTxt(R).replace(/[\u{1F300}-\u{1FAFF}☀-➿]️?\s?/gu, '').replace(/ this round$/, '')]], notes: [`Chosen by ${R.by === 'you' ? 'the team' : 'the winning Tribe\'s captain'}${R.capt ? ' (' + E(R.capt).name + ')' : ''}. Options: Chassis/Engine Heist (swap the #1 Tribe's lowest-rated car with the last Tribe's highest-rated car), Tyre & Telemetry Loot (one fresh soft set and +2.0 normalized car rating taken from the last Tribe), Immunity Shield (no Bounty Hunts on the #1 Tribe).`] }); }
  const D = W.duel;
  if (D && !have('kosdr')) docAdd('kosdr', 'Decision - King of Survival: Death Row', 'Decision', race[0], race[1] + 170, { kind: 'kostab', title: 'Death Row - Sudden-Death Elimination Sprint', head: ['TRIBE', '3-ROUND SURVIVAL SCORE', 'STATUS'], rows: D.tribes.map(([T, v]) => [KOS_TN[T].toUpperCase(), v, T === D.T ? 'DEATH ROW' : 'SAFE']), notes: [`${E(D.a).name} (${D.da} pts in the last 3 rounds) and ${E(D.b).name} (${D.db}) are summoned to a 5-lap Sudden-Death Sprint on this circuit in 100% equalized spec cars (rating 92.0), identical tyres, damp track. The loser is eliminated from the championship and his car retired; his surviving teammate is drafted by the #1 Tribe, or becomes a Rogue Free Agent if the #1 Tribe is at its Roster Cap (${K.cap}).`] });
  if (D && D.done && !have('kosduel')) docAdd('kosduel', 'King of Survival - Sudden-Death Sprint Result', 'Timing Sheet', race[0], race[1] + 200, { kind: 'kostab', title: 'Sudden-Death Elimination Sprint - Result', head: ['POS', 'DRIVER', 'RESULT'], rows: [[1, E(D.w).name, 'SURVIVES (BY ' + String(D.gap).toUpperCase() + ')'], [2, E(D.l).name, 'ELIMINATED - CAR RETIRED']], notes: [D.draft && !D.draft.stay ? `${E(D.draft.id).name} is drafted ${D.draft.to ? 'by the ' + KOS_TN[D.draft.to] + ' Tribe' : 'as a Rogue Free Agent'}.` : D.draft ? `${E(D.draft.id).name} stays with the ${KOS_TN[D.draft.from]} Tribe (already the #1 Tribe).` : 'No surviving teammate to draft.'] });
  if (W.closed && W.cut.length && !have('koscut')) docAdd('koscut', 'Decision - King of Survival: The Grand Finale Field', 'Decision', race[0], race[1] + 220, { kind: 'kostab', title: 'The Grand Finale - the Final ' + KOS_FLOOR, head: ['POS', 'DRIVER', 'POINTS', 'STATUS'], rows: kosAlive().concat(W.cut).map((id, i) => [i + 1, E(id).name, kosPts(id), W.cut.includes(id) ? 'ELIMINATED' : 'FINALIST']), notes: [`The Tribes dissolve. The top ${KOS_FLOOR} on championship points race the Grand Finale; everyone else is eliminated.${W.bonus && W.bonus.T ? ` Before the cut, the Final Tribal Bonus: +15 points to every surviving member of the #1 Tribe in the season's Survival standings (${KOS_TN[W.bonus.T]}, ${W.bonus.tot}): ${W.bonus.ids.map(id => E(id).name).join(', ')}.` : ''} Ties are broken on best race finishes.`] });
}
docsSync = (function (prev) { return function () {
  const r = prev.apply(this, arguments);
  if (G && WK && WK.kos && WK.entries && kosOn()) { try { kosDocs(); docTab(); } catch (e) { console.error(e); } }
  return r;
}; })(docsSync);
docPaper = (function (prev) { return function (doc) {
  const B = doc && doc.body;
  if (!B || B.kind !== 'kostab') return prev.apply(this, arguments);
  const D = DOCV.set || WK.docs, L = h => /DRIVER|TRIBE|PERK|STATUS|RESULT|CAMP|OPTION|EFFECT/.test(h);
  return docCover(doc, D) + `<div class="fd-page fd-wide">${docSheetHead(doc, D, B.title)}<table class="fd-tab fd-time th-doc"><thead><tr>${B.head.map(h => `<th class="${L(h) ? 'l' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${B.rows.map(r => `<tr>${r.map((c, i) => `<td class="${L(B.head[i]) ? 'l' : ''}">${B.head[i] === 'DRIVER' ? `<b>${esc(docName(String(c)))}</b>` : esc(String(c).replace(/[\u{1F300}-\u{1FAFF}☀-➿]️?\s?/gu, ''))}</td>`).join('')}</tr>`).join('')}</tbody></table>${(B.notes || []).map(n => `<div class="fd-pens"><div>${esc(n)}</div></div>`).join('')}<div class="fd-sigs fd-sigs2"><b>Clerk of the Course</b></div><div class="fd-foot">Simulated in Chequered Decades — King of Survival: Tribal War.</div></div>`;
}; })(docPaper);
