// ===================== THE STATE RECORD (5.5) =====================
// Every value an engine layer keeps on a car lives in one place: the car's record, recOf(c). Each field has one name and
// one owner – the layer that decides it – listed in REC_FIELDS. Other layers read it, and write it only through the same name.
//   recOf(c).bias            read or write a field
//   recOf(c).snap()          the whole record as plain data (with the basics: lap, tyre, wear …)
//   recCheck(race)           lists values that are not in the register, or that a layer still keeps outside the record
// Older saves kept each value on the car under a layer's own name (the last column); recBind moves them over on loading.
const REC_FIELDS = {
  // name: [owner, what it is, name before 5.5]
  bias: ['Brake bias', 'share of braking on the front axle, %', 'e53bb'], brakeT: ['Brake temperatures', 'brake temperature, °C', 'e52bt'], brakeGlaze: ['Brake temperatures', 'laps of glazed brakes', 'e52glz'], brakeWarn: ['Brake temperatures', 'last warning', 'e52bw'],
  grain: ['Tyre model', 'graining, 0–1', 'e50g'], aquaplane: ['Standing water', 'time of the last aquaplane', 'e53aq'],
  plan: ['AI strategist', 'stops, laps to the next one, compounds', 'e52p'], planLap: ['AI strategist', 'lap the plan was made', 'e52at'], planStops: ['AI strategist', 'stops when it was made', 'e52bs'], planSC: ['AI strategist', 'Safety Car state when it was made', 'e52sc'], planTold: ['AI strategist', 'lap the engineer last advised', 'e52adv'],
  parts: ['Reliability by part', 'health of each part', 'e51h'], partFail: ['Reliability by part', 'part that failed', 'e51part'], mistakes: ['Driver model', 'mistakes made', 'e51mn'], mood: ['Driver model', 'state on the day', 'e51m'], aggr: ['Driver model', 'attack and defence', 'e51ag'], pressure: ['Driver model', 'pressure build-up', 'e51pk'],
  start: ['Start model', 'start of the race', 'e51st'], startTyre10: ['Start tyre rule', 'top-ten start tyre', 'e51t10'], fuelTalk: ['Fuel targets', 'last radio about fuel', 'e52ft'], mileage: ['Engine mileage', 'engine mode for mileage', 'e52mr'],
  leakLap: ['Radio leaks', 'lap of the last leak', 'e53lk'], comPass: ['Commentary', 'last pass described', 'e53lp'],
  hold: ['Team orders', 'teammate not to be attacked', 'e54h'], yielded: ['Team orders', 'has let a teammate by', 'e54y'], yieldFor: ['Team orders', 'teammate he let by', 'e54ay'],
  svc: ['Pit crew', 'length of the last stop, s', 'e6svc'], pitAt: ['Pit lane', 'time of the last stop', 'e6pitAt'], bd: ['Tyre model 1', 'tyre breakdown', 'e7bd'], fill: ['Refuelling', 'fuel taken at the last stop', 'e7fill'], rePass: ['Racing', 'chance to pass back', 'e7rp'], fuelTight: ['Fuel', 'finished short of fuel', 'e7tf'], pace: ['Season calibration', 'pace share', 'e9p'],
  passKick: ['Racing', 'boost while passing', 'e10pk'], predicted: ['Predictions', 'expected result', 'e10pred'], gearbox: ['Gearbox', 'gearbox state', 'e11gbx'], setup: ['Set-up', 'race set-up', 'e11s'], drv: ['Driver state', 'form on the day', 'e12d'], pitLane: ['Pit lane', 'place in the lane', 'e12pl'],
  engineer: ['Race engineer', 'who is on the radio', 'e13e'], qtyre: ['Start tyre rule', 'tyre used in qualifying', 'e13qt'], xDef: ['Close racing', 'defending', 'e13xd'], xHold: ['Close racing', 'holding side by side', 'e13xh'], xLap: ['Close racing', 'lap of the last fight', 'e13xl'],
  cover: ['Strategy', 'rival being covered', 'e14cov'], extend: ['Strategy', 'laps the stint is extended', 'e14ext'], holdPace: ['Strategy', 'managed pace', 'e14hold'], wetSets: ['Tyre allocation', 'wet sets', 'e14w'], tired: ['Fitness', 'fatigue', 'e15ft'], lap1: ['First lap', 'places on lap 1', 'e15l1'], pressed: ['First lap', 'pressure on lap 1', 'e15pr'],
  board: ['Pit board', 'what the board shows', 'e16pb'], quote: ['Radio', 'last reply', 'e16q'], relief: ['Radio', 'relief after a refused call', 'e17rel'], spec: ['Radio', 'yellow-flag prompt', 'e17yp'], boardMsg: ['Pit board', 'your own message', 'e18msg'],
  passes: ['Race log', 'passes made', null], passT: ['Race log', 'time of the last pass counted', null], stopLaps: ['Race log', 'laps of the stops', null], services: ['Race log', 'length of each stop, s', null], lap1Pos: ['Race log', 'place after lap 1', null], order: ['Race log', 'order given', null],
  // 5.5
  stopParts: ['Pit stop choreography', 'the last stop: jacks, guns, release', null], shared: ['Car sharing', 'driver who took the car over', null], habit: ['Rival strategists', 'calls seen in this race', null]
};
const REC_BASE = { lap: 'laps', dist: 'dist', tyre: 'tyre', wear: 'wear', age: 'age', stops: 'stops', mode: 'mode', pitT: 'pitT', out: 'out', dmg: 'dmg', yieldTo: 'yieldTo' }; // the race loop owns these on the car itself
class Rec {
  constructor(c, from) { Object.defineProperty(this, '_c', { value: c, enumerable: false }); if (from) for (const k of Object.keys(from)) this[k] = from[k]; }
  get id() { return this._c.d && this._c.d.id; }
  get team() { return this._c.t && this._c.t.id; }
  get fuelMargin() { return this._c.e2 ? this._c.e2.fuel : null; } set fuelMargin(v) { (this._c.e2 = this._c.e2 || {}).fuel = v; }
  get surfaceT() { return this._c.e5 ? this._c.e5.tsE : null; } set surfaceT(v) { (this._c.e5 = this._c.e5 || {}).tsE = v; }
  get carcassT() { return this._c.e5 ? this._c.e5.tc : null; } set carcassT(v) { (this._c.e5 = this._c.e5 || {}).tc = v; }
  get fuelKg() { try { return e9C(this._c).fuel; } catch (e) { return null; } }
  get ers() { try { return e9C(this._c).soc; } catch (e) { return null; } }
  snap() { const o = {}, put = (k, v) => { o[k] = v == null ? null : typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; };
    ['id', 'team'].concat(Object.keys(REC_BASE), ['fuelMargin', 'fuelKg', 'ers', 'surfaceT', 'carcassT']).forEach(k => put(k, this[k]));
    Object.keys(REC_FIELDS).forEach(k => { if (k !== 'plan' && k !== 'parts') put(k, this[k]); }); return o; }
}
Object.entries(REC_BASE).forEach(([k, f]) => Object.defineProperty(Rec.prototype, k, { get() { return this._c[f]; }, set(v) { this._c[f] = v; } }));
function recOf(c) { const r = c.rec; return r !== undefined ? r : (c.rec = new Rec(c)); }
// after loading: give the record its car back, and move over values that older saves kept on the car
function recBind(c) {
  if (!c || typeof c !== 'object') return c; const old = c.rec && !(c.rec instanceof Rec) ? c.rec : null; if (!c.rec || old) c.rec = new Rec(c, old);
  for (const k in REC_FIELDS) { const o = REC_FIELDS[k][2]; if (o && Object.hasOwn(c, o)) { if (c.rec[k] === undefined) c.rec[k] = c[o]; delete c[o]; } }
  if (c.e54) { const D = c.e54, R = c.rec; if (R.passes == null) R.passes = D.ps; if (!R.stopLaps) R.stopLaps = D.st; if (!R.services) R.services = D.svc; if (R.lap1Pos == null) R.lap1Pos = D.p1; R.passT = D.lp; delete c.e54; }
  return c;
}
function recCheck(race) { const bad = new Set(), old = new Set(Object.values(REC_FIELDS).map(f => f[2]).filter(Boolean));
  race.cars.forEach(c => { Object.keys(c.rec || {}).forEach(k => { if (!REC_FIELDS[k]) bad.add('not in the register: ' + k); }); Object.keys(c).forEach(k => { if (old.has(k)) bad.add('kept outside the record: ' + k); }); }); return [...bad]; }
