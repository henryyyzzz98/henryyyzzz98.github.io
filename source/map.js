// the Safety Car peels into the pit lane at the end of the final lap: it is never drawn once the leader takes the flag
function scOnTrack(race, lead) { if (!race || !lead || race.cars.some(c => c.finished)) return false; const L = race.L || 1; return !(lead.laps >= race.laps - 1 && (lead.dist / L % 1) > 0.85); }
// ---------- the track map ----------
// Draws the traced layout exactly as stored; only styling is added around it.
const MAPF = {};
function mapWrap(a) { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; }
function mapFeatures(track) {
  const g = trackGeometry(track), nT = track.turnsN || (() => { try { return dkTurns(track); } catch (e) { return 12; } })();
  const mk = track.marks || null;
  const key = (track.geoKey || track.id) + ':' + nT + ':' + (mk ? JSON.stringify(mk) : '');
  if (MAPF[key]) return MAPF[key];
  const M = 720, pts = [], hd = [];
  for (let j = 0; j < M; j++) { const p = pointAt(g, j / M); pts.push(p); hd.push(p[2]); }
  const W = 4, cv = [];
  for (let j = 0; j < M; j++) cv.push(mapWrap(hd[(j + W) % M] - hd[(j - W + M) % M]));
  const sm = cv.map((_, j) => (cv[(j - 2 + M) % M] + cv[(j - 1 + M) % M] * 2 + cv[j] * 3 + cv[(j + 1) % M] * 2 + cv[(j + 2) % M]) / 9);
  // corners: always exactly the real turn count (from the turns database).
  // 1) strongest curvature peaks, spaced apart; 2) relax the spacing for chicanes and esses;
  // 3) still short -> add the curviest remaining spots furthest from existing corners (kinks, long multi-apex bends).
  const dist = (x, y) => { const d = Math.abs(x - y); return Math.min(d, M - d); };
  const peaks = [];
  for (let j = 0; j < M; j++) { const a = Math.abs(sm[j]); if (a > 0.015 && a >= Math.abs(sm[(j - 1 + M) % M]) && a >= Math.abs(sm[(j + 1) % M])) peaks.push({ j, a }); }
  for (let j = 0; j < M; j++) { const a = Math.abs(cv[j]); if (a > 0.04 && a > Math.abs(cv[(j - 1 + M) % M]) && a >= Math.abs(cv[(j + 1) % M]) && !peaks.some(q => q.j === j)) peaks.push({ j, a: a * 0.9 }); }
  peaks.sort((x, y) => y.a - x.a);
  const pick = [];
  for (const sep of [Math.round(M * 0.014), Math.round(M * 0.009), Math.round(M * 0.006), 3]) {
    for (const p of peaks) { if (pick.length >= nT) break; if (pick.every(q => dist(q.j, p.j) >= sep)) pick.push(p); }
    if (pick.length >= nT) break;
  }
  while (pick.length < Math.min(nT, M / 3)) {
    let bj = -1, bs = -1;
    for (let j = 0; j < M; j++) { const d = pick.length ? Math.min(...pick.map(q => dist(q.j, j))) : M; if (d < 3) continue; const sc = Math.sqrt(Math.abs(sm[j]) + 0.002) * d; if (sc > bs) { bs = sc; bj = j; } }
    if (bj < 0) break; pick.push({ j: bj, a: Math.abs(sm[bj]) });
  }
  pick.forEach(p => { p.s = Math.sign(sm[p.j]) || Math.sign(cv[p.j]) || 1; });
  pick.sort((x, y) => x.j - y.j);
  const corners = pick.map((p, i) => ({ f: p.j / M, s: p.s, n: i + 1 }));
  // straights: long runs of low curvature (wrap-aware) -> DRS zones on the longest ones
  const flat = sm.map(v => Math.abs(v) < 0.05);
  let start = flat.findIndex(v => !v); if (start < 0) start = 0;
  const runs = []; let r0 = null;
  for (let k = 1; k <= M; k++) { const j = (start + k) % M; if (flat[j]) { if (r0 == null) r0 = start + k; } else if (r0 != null) { runs.push([r0, start + k]); r0 = null; } }
  if (r0 != null) runs.push([r0, start + M + 1]);
  runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
  const drs = runs.filter((r, i) => (r[1] - r[0]) / M > 0.055 && (i < 2 || (r[1] - r[0]) / M > 0.1)).slice(0, 3)
    .map(r => { const L = r[1] - r[0]; return [(r[0] + L * 0.18) / M, (r[1] - L * 0.04) / M]; });
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  g.P.forEach(([x, y]) => { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); });
  const out = { corners, drs, box: [minx, miny, maxx, maxy], autoCorners: corners, autoDrs: drs };
  if (mk && Array.isArray(mk.drs)) out.drs = mk.drs.map(z => [z[0], z[1] < z[0] ? z[1] + 1 : z[1]]);
  if (mk && Array.isArray(mk.corners)) out.corners = mk.corners.map((c, i) => { const j = Math.round(((c[0] % 1) + 1) % 1 * M) % M; return { f: c[0], n: c[1] != null ? c[1] : i + 1, s: Math.sign(sm[j]) || 1 }; });
  return MAPF[key] = out;
}
// ---------- pit lane ----------
// The game triggers a stop as the car crosses the start/finish line, so the lane starts at the line and
// rejoins the track a little further on. Each team has its own box along the lane.
const PIT_LEN = 0.06, PIT_OFF = 16;
const pitRamp = s => s < 0.15 ? s / 0.15 : s > 0.85 ? (1 - s) / 0.15 : 1;
function pitLanePt(g, base, s, X, Y) { s = Math.max(0, Math.min(1, s)); const p = pointAt(g, base + s * PIT_LEN), n = p[2] + Math.PI / 2, d = PIT_OFF * pitRamp(s); return [X(p) + Math.cos(n) * d, Y(p) + Math.sin(n) * d]; }
function pitBox(race, c) { const ts = [...new Set(race.cars.map(x => x.t.id))], i = Math.max(0, ts.indexOf(c.t.id)); return ts.length > 1 ? 0.25 + 0.5 * i / (ts.length - 1) : 0.5; }
function pitProgress(c) { // where along the lane: drive in, stop at the box for the service, drive out
  const P = c.pitInfo, el = P.T - c.pitT, drive = Math.max(0.1, P.T - P.svc), tin = drive * P.box;
  if (el < tin) return el / tin * P.box;
  if (el < tin + P.svc) return P.box;
  return P.box + (el - tin - P.svc) / Math.max(0.1, drive - tin) * (1 - P.box);
}
hxChain('onPit', (race, c, comp, svc) => { c.pitInfo = { T: c.pitT, svc: svc || 0, base: c.dist / race.L, box: pitBox(race, c) }; });
function mapDrsOn() { return drsOn(G); }
const _mp_clearGeo = clearGeo; clearGeo = function () { _mp_clearGeo(); Object.keys(MAPF).forEach(k => delete MAPF[k]); };
// rings around a car on the map: a highlighted driver (a: how far out), a car off the track or coasting (b: with both rings)
function mapRings(ctx, c, x, y, r, hi, kind, a, b) {
  if (hi) { ctx.beginPath(); ctx.arc(x, y, r + a, 0, 6.283); ctx.lineWidth = 1.5; ctx.strokeStyle = c.fav && !c.player ? '#EAB308' : '#fff'; ctx.stroke(); }
  if (kind === 'race' && (c.off > 0 || c.coastF != null)) { ctx.beginPath(); ctx.arc(x, y, r + (hi ? b : 4), 0, 6.283); ctx.lineWidth = 2.5; ctx.strokeStyle = c.off > 0 ? '#EF4444' : '#EAB308'; if (c.coastF != null) ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); }
}
// A race car's place on the track map goes by time, as in practice and qualifying: a car that needs a third of its lap to get
// somewhere is drawn a third of the way round. By distance the cars shoot down the straights and crawl through the corners (five times
// slower), and played fast that looks like sliding. laps: laps driven -> laps as drawn; the line is the same place in both.
// Behind the Safety Car everybody runs at one speed, so there the two are the same.
const MAP_EVEN = new WeakMap();
function mapPlace(race, laps) {
  const E = race.e5, v = E && E.ref && E.ref.v, now = race.t + (race.e9acc || 0); if (!v || !e5('e5Track')) return laps;
  const N = v.length; let M = MAP_EVEN.get(race);
  if (!M || now !== M.at) {   // once a frame, and only while the race goes on: the share of the lap time gone at each piece of the track
    const cap = race.vsc ? race.L / (race.track.base * 1.4) * (race.track.base / E.ref.t) : race.sc || race.red ? 0.1 : Infinity;
    if (!M || M.cap !== cap || M.v !== v) { const T = new Float64Array(N + 1); for (let j = 0; j < N; j++) T[j + 1] = T[j] + 1 / Math.min(v[j], cap); for (let j = 1; j <= N; j++) T[j] /= T[N]; T[N] = 1; M = { cap, v, T, C: M ? M.C : T.slice(), at: now, go: !!M }; MAP_EVEN.set(race, M); }
    if (M.go) { const e = now > M.at ? 1 - Math.exp((M.at - now) / 8) : now > M.at - 1 ? 0 : 1; let d = 0;   // (a pause can take back a part of a step)
       for (let j = 1; j <= N; j++) { const x = M.T[j] - M.C[j]; M.C[j] += x * e; if (Math.abs(x) > d) d = Math.abs(x); } if (d < 1e-5) M.go = false; }   // the change from one to the other is spread out
    M.at = now;
  }
  const n = Math.floor(laps), x = (laps - n) * N, j = Math.min(N - 1, Math.floor(x)); return n + M.C[j] + (M.C[j + 1] - M.C[j]) * (x - j);
}
// The race moves on in steps, so even a steady lap is a little uneven. The drawn car keeps its own pace and is drawn towards the true
// place within about half a second of race time; it never runs backwards. When the race puts a car further round in one go (a lapped
// car let through behind the Safety Car), it is seen driving there; after any other jump it starts afresh.
const MAP_CAR = new WeakMap(), MAP_GRID = new WeakMap();   // MAP_GRID: how much further back a car is drawn on the grid
function mapSteady(race, c, f) {
  const t = race.t + (race.e9acc || 0), q = MAP_CAR.get(c), dt = q ? t - q.t : 0, fresh = () => { MAP_CAR.set(c, { f, v: 0, t, n: 0, o: 0 }); return f; };
  if (!q || dt < -1 || dt > 4) return fresh();
  if (dt <= 0) { q.t = t; return q.f; }
  q.o *= Math.exp(-dt / 12); const p = q.f + q.v * dt, d = f + q.o - p;   // o: how far he still has to go to his true place
  if (Math.abs(d) > 0.02 + q.v * dt * 2) { if (d < 0 || d > 1.2 || !race.sc) return fresh(); q.o -= d; }
  const to = f + q.o; q.t = t; if (q.n++ < 1) { q.v = Math.max(0, (to - q.f) / dt); return q.f = to; }
  const k = Math.exp(-dt / 0.6), e = to - p; q.v = Math.max(0, q.v + (1 - k) * (1 - k) * e / dt); return q.f = Math.max(q.f, p + (1 - k * k) * e);
}
// ---- the map on the live screen: a flat track, team-coloured cars and a name tag beside each one ----
const MONO = '"Geist Mono",ui-monospace,monospace'; let MONO_AT = 0;   // (the corner numbers are drawn again once the font has arrived)
try { document.fonts.addEventListener('loadingdone', () => { MONO_AT++; }); } catch (e) { }
const MAP_BAND = 8;   // the width of the track, in pixels (its dark edge is 3 more on either side)
// how the circuit fits the panel: s the scale, X and Y from the circuit's own units to the screen
function mapView(F, w, h) {
  const [x0, y0, x1, y1] = F.box, pad = w < 520 ? 24 : 32, top = 8, s = Math.min((w - pad * 2) / (x1 - x0 || 1), (h - top - pad * 2) / (y1 - y0 || 1));
  const ox = (w - (x1 - x0) * s) / 2 - x0 * s, oy = top + (h - top - (y1 - y0) * s) / 2 - y0 * s; return { X: p => ox + p[0] * s, Y: p => oy + p[1] * s };
}
// the unit vector across the track at f, on the screen
function mapNorm(g, f, X, Y, e = 0.0015) { const a = pointAt(g, f - e), b = pointAt(g, f + e), dx = X(b) - X(a), dy = Y(b) - Y(a), l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }
const mapPath = (c, g, X, Y) => { c.beginPath(); g.P.forEach((p, i) => i ? c.lineTo(X(p), Y(p)) : c.moveTo(X(p), Y(p))); c.closePath(); };
const mapSeg = (c, g, X, Y, f0, f1, off = 0) => { c.beginPath(); const n = Math.max(2, Math.ceil((f1 - f0) * 600)); for (let k = 0; k <= n; k++) { const f = f0 + (f1 - f0) * k / n, p = pointAt(g, f), q = off ? mapNorm(g, f, X, Y) : [0, 0]; k ? c.lineTo(X(p) + q[0] * off, Y(p) + q[1] * off) : c.moveTo(X(p) + q[0] * off, Y(p) + q[1] * off); } };
// The part that does not move is drawn once and kept: track, pit lane, DRS zones, corner numbers. With it a table of where the
// track is (busy), so that a tag finds a free place beside it.
function mapStatic(g, F, V, w, h, dpr, o) {
  const oc = document.createElement('canvas'); oc.width = w * dpr; oc.height = h * dpr; const c = oc.getContext('2d'), { X, Y } = V; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#161B22'; c.fillRect(0, 0, w, h); if (o.wet > 0.05) { c.fillStyle = `rgba(59,130,246,${(o.wet * 0.12).toFixed(3)})`; c.fillRect(0, 0, w, h); }
  c.lineJoin = c.lineCap = 'round';
  c.setLineDash([3, 5]); c.strokeStyle = '#4A5361'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k <= 40; k++) { const [x, y] = pitLanePt(g, 0, k / 40, X, Y); k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]);
  mapPath(c, g, X, Y); c.strokeStyle = '#28303D'; c.lineWidth = MAP_BAND + 6; c.stroke(); c.strokeStyle = o.red ? '#EF4444' : o.yel ? '#EAB308' : '#8B949E'; c.lineWidth = MAP_BAND; c.stroke();
  if (o.wet > 0.05) { c.strokeStyle = `rgba(59,130,246,${Math.min(0.5, o.wet * 0.6).toFixed(2)})`; c.stroke(); }
  if (o.drs && !o.yel && !o.red) { c.strokeStyle = '#22C55E'; c.lineWidth = 2; F.drs.forEach(([a, b]) => [1, -1].forEach(sd => { mapSeg(c, g, X, Y, a, b, sd * (MAP_BAND / 2 + 1.6)); c.stroke(); })); }
  [1 / 3, 2 / 3].forEach(f => { const p = pointAt(g, f), n = mapNorm(g, f, X, Y), L = MAP_BAND / 2 + 3; c.strokeStyle = '#E4E7EC'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(p) + n[0] * L, Y(p) + n[1] * L); c.lineTo(X(p) - n[0] * L, Y(p) - n[1] * L); c.stroke(); });
  const p0 = pointAt(g, 0), n0 = mapNorm(g, 0, X, Y); c.save(); c.translate(X(p0), Y(p0)); c.rotate(Math.atan2(n0[1], n0[0]) - Math.PI / 2); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#0E1116'; c.fillRect((j - 1) * 3, (i - 3) * 3, 3, 3); } c.restore();
  // busy: a sum table over squares of 4 pixels, so any box is looked up in one go
  const Q = 4, W = Math.ceil(w / Q) + 1, H = Math.ceil(h / Q) + 1, B = new Uint8Array(W * H), put = (x, y, r) => { for (let j = Math.floor((y - r) / Q); j <= (y + r) / Q; j++) for (let i = Math.floor((x - r) / Q); i <= (x + r) / Q; i++) if (i >= 0 && j >= 0 && i < W && j < H) B[j * W + i] = 1; };
  for (let k = 0; k < 900; k++) { const p = pointAt(g, k / 900); put(X(p), Y(p), MAP_BAND / 2 + 2); }
  const table = () => { const S = new Uint32Array((W + 1) * (H + 1)); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) S[(j + 1) * (W + 1) + i + 1] = B[j * W + i] + S[j * (W + 1) + i + 1] + S[(j + 1) * (W + 1) + i] - S[j * (W + 1) + i];
    return b => { const cl = (v, m) => Math.max(0, Math.min(m, v)), x0 = cl(Math.floor(b.x / Q), W), y0 = cl(Math.floor(b.y / Q), H), x1 = cl(Math.ceil((b.x + b.w) / Q), W), y1 = cl(Math.ceil((b.y + b.h) / Q), H), R = W + 1; return S[y1 * R + x1] - S[y0 * R + x1] - S[y1 * R + x0] + S[y0 * R + x0] > 0; }; };
  let busy = table(); const fs = w < 520 ? 8.5 : 9.5, r = w < 520 ? 6.5 : 7.5, done = [];
  c.font = `600 ${fs}px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  F.corners.forEach(cn => { const p = pointAt(g, cn.f), n = mapNorm(g, cn.f, X, Y, 0.004); for (const d of [17, -17, 23, -23, 30, -30]) { const x = X(p) + n[0] * d, y = Y(p) + n[1] * d; if (x < r + 2 || y < r + 2 || x > w - r - 2 || y > h - r - 2 || busy({ x: x - r, y: y - r, w: r * 2, h: r * 2 }) || done.some(q => Math.hypot(q[0] - x, q[1] - y) < r * 2 + 2)) continue;
    done.push([x, y]); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fillStyle = '#28303D'; c.fill(); c.fillStyle = '#E4E7EC'; c.fillText(String(cn.n), x, y + 0.5); break; } });
  done.forEach(([x, y]) => put(x, y, r - 1)); busy = table(); return { oc, busy };
}
function dkDrawMap(cv, kind, S) {
  if (!cv || !cv._w) return;
  const big = clamp(cv._w / 629, 1, 1.7), ctx = cv.getContext('2d'), w = cv._w / big, h = cv._h / big, dpr = cv._dpr * big, race = kind === 'race'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // (lines and names grow with a big screen)
  const g = trackGeometry(S.track), F = mapFeatures(S.track), V = mapView(F, w, h), { X, Y } = V, yel = race && (RACE.sc || RACE.vsc), red = race && RACE.red, wet = Math.round((S.wet || 0) * 10) / 10;
  const key = [S.track.geoKey || S.track.id, w, h, dpr, red ? 'r' : yel ? 'y' : '', wet, mapDrsOn(), MONO_AT].join('|');
  // the backdrop is fully painted, so a see-through corner means the browser dropped it: draw it again
  if (MAPF._bg && Date.now() - (MAPF._bg.chk || 0) > 2000) { MAPF._bg.chk = Date.now(); try { if (MAPF._bg.oc.getContext('2d').getImageData(1, 1, 1, 1).data[3] === 0) MAPF._bg = null; } catch (e) { MAPF._bg = null; } }
  if (!MAPF._bg || MAPF._bg.key !== key) MAPF._bg = Object.assign({ key }, mapStatic(g, F, V, w, h, dpr, { yel, red, wet, drs: mapDrsOn() }));
  ctx.fillStyle = '#161B22'; ctx.fillRect(0, 0, w, h); ctx.drawImage(MAPF._bg.oc, 0, 0, w, h); ctx.lineJoin = ctx.lineCap = 'round';
  const at = f => race ? mapPlace(RACE, f) : f, seg = (a, b) => mapSeg(ctx, g, X, Y, a, b);
  // local yellow flag sector (Race engine 2.0)
  if (race && RACE.e2 && RACE.e2.yel && RACE.t < RACE.e2.yel.until && !yel && !red) { const f = at(RACE.e2.yel.f); seg(f - 0.035, f + 0.035); ctx.strokeStyle = RACE.e2.yel.dbl ? '#EAB308' : 'rgba(234,179,8,0.75)'; ctx.lineWidth = MAP_BAND; ctx.stroke(); }
  // rain radar (Race engine 3.1): wetness by sector, the drying line, rain on the way
  if (race && !red) { const RR = e6Radar(RACE); if (RR && RR.show) {
    RR.sec.forEach((v, i) => { if (v > 0.03) { seg(i / 3, (i + 1) / 3); ctx.strokeStyle = `rgba(59,130,246,${(0.15 + v * 0.5).toFixed(2)})`; ctx.lineWidth = MAP_BAND + 6; ctx.stroke(); } });
    if (RR.line > 0.25) { seg(0, 0.999); ctx.strokeStyle = `rgba(250,250,250,${Math.min(0.7, RR.line * 0.7).toFixed(2)})`; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.font = `600 12px ${MONO}`; ctx.fillStyle = '#93C5FD'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(RR.incoming ? `Rain in about ${RR.incoming} lap${RR.incoming > 1 ? 's' : ''}` : `Wettest: sector ${RR.sec.indexOf(Math.max(...RR.sec)) + 1}${RR.line > 0.25 ? ', a dry line is forming' : ''}`, 12, h - 12);
  } }
  // cars
  const ord = race ? RACE.order() : S.order(), list = [];
  ord.forEach((c, i) => {
    let x, y, dim = false, p, f;
    if (race) { if (c.out) return;
      // the grid is drawn wider than it is; the extra room goes away in the first seconds of the race
      f = c.finished ? 0.002 * i : !RACE.started ? c.dist * 2.6 / RACE.L : at(c.dist / RACE.L);
      if (!RACE.started) MAP_GRID.set(c, f - at(c.dist / RACE.L)); else if (RACE.t < 50 && !c.finished) f += (MAP_GRID.get(c) || 0) * Math.exp(-RACE.t / 8);
      if (c.pitInfo && !(c.pitT > 0) && !c.finished) { const b = c.pitInfo.base, rel = c.dist / RACE.L - b; if (rel >= 0 && rel < 2 * PIT_LEN) { const end = at(b + 2 * PIT_LEN) - b; f = b + PIT_LEN + (f - b) / end * (end - PIT_LEN); } else c.pitInfo = null; }
      const rfp = RACE.red ? rfMapPos(RACE, c) : null; if (rfp && rfp.frac != null) f = rfp.box != null ? rfp.frac : at(rfp.frac);
      if (RACE.started && !c.finished && !(c.pitT > 0) && !(rfp && rfp.box != null)) f = mapSteady(RACE, c, f); else MAP_CAR.delete(c);
      p = pointAt(g, f); x = X(p); y = Y(p);
      const sd = RACE.started ? (RACE.t < 20 ? 4 * Math.exp(-RACE.t / 3) : 0) : 4; if (sd > 0.05) { const n = mapNorm(g, f, X, Y), q = c.grid % 2 ? -sd : sd; x += n[0] * q; y += n[1] * q; }
      if (c.pitT > 0) { if (c.pitInfo) [x, y] = pitLanePt(g, c.pitInfo.base, pitProgress(c), X, Y); else { const n = mapNorm(g, f, X, Y); x += n[0] * PIT_OFF; y += n[1] * PIT_OFF; } dim = true; }
      if (rfp && rfp.box != null) { [x, y] = pitLanePt(g, 0, rfp.box, X, Y); dim = true; } }
    else { if (c.out || c.elim || c.phase === 'garage' || c.phase === 'crashed') return; f = c.frac; p = pointAt(g, f); x = X(p); y = Y(p); dim = c.phase !== 'flying';
      if (c.phase === 'out' && f < PIT_LEN) [x, y] = pitLanePt(g, 0, f / PIT_LEN, X, Y); }
    list.push({ c, x, y, dim, i, n: mapNorm(g, f, X, Y, 0.004) });
  });
  mapCars(ctx, w, h, list, kind, MAPF._bg.busy, X, Y, F);
  // the safety car runs just ahead of the leader while it's deployed
  const rfSC = race && RACE.red && RACE.red.phase === 'form' && !RACE.red.lights;
  if (race && ((RACE.sc && RACE.started && !RACE.red) || rfSC)) { const lead = ord.find(c => !c.out && !c.finished && !(c.pitT > 0)); if (lead && (rfSC || scOnTrack(RACE, lead))) { const ld = rfSC ? ((rfMapPos(RACE, lead) || {}).frac || 0) * RACE.L : lead.dist, p = pointAt(g, at((ld + Math.min(90, RACE.L * 0.02)) / RACE.L)); mapDrawSC(ctx, X(p), Y(p)); } }
}
function mapDrawSC(ctx, x, y) {
  const w = 26, h = 15; ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = '#EAB308'; ctx.strokeStyle = '#0E1116'; ctx.lineWidth = 1.5;
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0E1116'; ctx.font = `800 10px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SC', x, y + 0.5); ctx.restore();
}
// The cars and their tags. A tag stands across the track from its car, on the outside where there is room, and keeps its side for
// as long as it can; when it has to move it glides there, and a tag without room fades out.
function mapCars(ctx, w, h, list, kind, busy, X, Y, F) {
  const small = w < 520, fs = small ? 9 : 10.5, tw = fs * 1.8 + 9, th = fs + 5, r0 = small ? 4.5 : 5, mid = [X([(F.box[0] + F.box[2]) / 2, 0]), Y([0, (F.box[1] + F.box[3]) / 2])];
  const now = performance.now(), cv = ctx.canvas; if (!cv._tags || now - cv._tags.at > 400 || cv._tags.w !== w) cv._tags = { m: new Map(), at: now, w };
  const T = cv._tags, dt = Math.max(0, now - T.at), ease = 1 - Math.exp(-dt / 90), fade = 1 - Math.exp(-dt / 70), placed = [], show = [], hi = c => c.player || c.fav; T.at = now;
  const pri = list.slice().sort((a, b) => (hi(b.c) ? 1 : 0) - (hi(a.c) ? 1 : 0) || (b.c.off > 0) - (a.c.off > 0) || a.i - b.i);
  const hit = (b, m) => placed.some(q => b.x < q.x + q.w + m && q.x < b.x + b.w + m && b.y < q.y + q.h + m && q.y < b.y + b.h + m);
  pri.forEach(({ c, x, y, dim, n }) => {
    // k: the place it has (0 to 7: left or right of the track, further and further out; -1: hidden)
    const at = k => { const sd = k % 2 ? -1 : 1, d = [12, 20, 30, 42][k >> 1], a = sd * n[0], b = sd * n[1]; return { x: clamp(x + a * (d + tw / 2 * Math.abs(a)) - tw / 2, 2, w - tw - 2), y: clamp(y + b * (d + th / 2 * Math.abs(b)) - th / 2, 2, h - th - 2), w: tw, h: th }; };
    const out = (x - mid[0]) * n[0] + (y - mid[1]) * n[1] >= 0 ? 0 : 1, order = [0, 1, 2, 3, 4, 5, 6, 7].map(k => k ^ out), free = (k, m, tr) => { const b = at(k); return !hit(b, m) && !(tr && busy(b)); };
    let q = T.m.get(c), k = q && q.k >= 0 && free(q.k, -7, now - q.since > 9000) ? q.k : -1;
    if (k < 0) { k = order.find(j => free(j, 2, true)); if (k == null) k = order.find(j => free(j, 2, false)); if (k == null) k = hi(c) ? out : -1; }
    if (!q) T.m.set(c, q = { k, since: now, o: null, a: k < 0 ? 0 : 1 }); else if (k !== q.k && (q.b = q.b || now) && now - q.b > (k < 0 ? 250 : q.k < 0 ? 700 : 350)) { q.k = k; q.since = now; q.b = 0; } else if (k === q.k) q.b = 0;   // (b: since when it wants to move) not back and forth
    if (q.k >= 0) { const b = at(q.k), o = [b.x - x, b.y - y]; placed.push(b); if (!q.o || q.a < 0.03) q.o = o; else o.forEach((v, j) => { q.o[j] += (v - q.o[j]) * ease; }); }
    q.a += ((q.k >= 0 ? 1 : 0) - q.a) * fade; if (q.a > 0.97) q.a = 1;
    if (q.o && q.a > 0.03) show.push({ c, x, y, dim, al: q.a, bx: x + q.o[0], by: y + q.o[1] });
  });
  show.forEach(({ x, y, dim, al, bx, by }) => { ctx.globalAlpha = (dim ? 0.6 : 1) * al; ctx.strokeStyle = '#4A5361'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx + tw / 2, by + th / 2); ctx.stroke(); });
  list.slice().sort((a, b) => (hi(a.c) ? 1 : 0) - (hi(b.c) ? 1 : 0) || b.i - a.i).forEach(({ c, x, y, dim }) => {
    const r = hi(c) ? r0 + 1.5 : r0; ctx.globalAlpha = dim ? 0.55 : 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fillStyle = c.t.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0E1116'; ctx.stroke(); mapRings(ctx, c, x, y, r, hi(c), kind, 2.5, 5.5); });
  ctx.font = `600 ${fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  show.reverse().forEach(({ c, dim, al, bx, by }) => {   // the highlighted drivers on top
    ctx.globalAlpha = (dim ? 0.65 : 1) * al; ctx.fillStyle = hi(c) ? '#E4E7EC' : '#0E1116'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, th, 3); else ctx.rect(bx, by, tw, th); ctx.fill();
    ctx.fillStyle = hi(c) ? '#0E1116' : '#E4E7EC'; ctx.fillText(c.d.code || c.d.name.slice(0, 3).toUpperCase(), bx + tw / 2, by + th / 2 + 0.5); });
  ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

// ---------- Track Studio: DRS zone & corner number editing ----------
// marks = { drs: [[f0, f1], ...] | null, corners: [[f, n|null], ...] | null }  (f = fraction of the lap from the start line)
// null means "automatic" (detected from the shape); an array, even an empty one, is the user's own choice.
function trmClone(m) { return m ? JSON.parse(JSON.stringify(m)) : { drs: null, corners: null }; }
function trmGeo() {
  const P = TR.pts; if (P.length < 3) return null;
  const k = JSON.stringify(P); if (TR._mg && TR._mg.k === k) return TR._mg;
  const sp = trSpline(P, 40), cum = [0]; for (let i = 1; i <= sp.length; i++) { const a = sp[i - 1], b = sp[i % sp.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = cum[cum.length - 1];
  const gk = '_trm' + (++trmGeo.n), tk = { id: TR.id, geoKey: gk, pts: P.map(p => [p[0] / 10, p[1] / 10]), marks: null, turnsN: trmTurnsFor(TR.id, TR.ver === -1 ? null : TR.from, TR.ver === -1 ? null : TR.to) };
  let auto = { drs: [], corners: [] }; try { const F = mapFeatures(tk); auto = { drs: F.autoDrs.map(z => [z[0], z[1] % 1]), corners: F.autoCorners.map(c => [c.f, null]) }; } catch (e) { }
  delete GEO[gk]; Object.keys(MAPF).forEach(x => { if (x.startsWith(gk)) delete MAPF[x]; });
  return TR._mg = { k, sp, cum, len, auto };
}
trmGeo.n = 0;
// real turn count for a layout's years (latest year in the range where this circuit raced), else the circuit's current count
function trmTurnsFor(id, from, to) {
  if (from && to && HIST.years) for (let y = Math.min(to, 2026); y >= from; y--) { const H = HIST.years[y], arr = TURNS_Y[y]; if (!H || !H.cal || !arr) continue; const rd = H.cal.findIndex(c => c[0] === id); if (rd >= 0 && arr[rd]) return arr[rd]; }
  return TURNS_T[id] || null;
}
function trmAt(f) { const G2 = trmGeo(); const t = (((f % 1) + 1) % 1) * G2.len; let lo = 0, hi = G2.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (G2.cum[m] <= t) lo = m; else hi = m; }
  const a = G2.sp[lo % G2.sp.length], b = G2.sp[(lo + 1) % G2.sp.length], u = (t - G2.cum[lo]) / ((G2.cum[lo + 1] - G2.cum[lo]) || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
function trmFrac(p) { const G2 = trmGeo(); let bi = 0, bd = 1e9; G2.sp.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } }); return { f: +(G2.cum[bi] / G2.len).toFixed(4), d: bd }; }
function trmEff() { const G2 = trmGeo(), m = TR.marks || {}; return { drs: m.drs || (G2 ? G2.auto.drs : []), corners: m.corners || (G2 ? G2.auto.corners : []), autoD: !m.drs, autoC: !m.corners }; }
function trmSort() { if (TR.marks.corners) TR.marks.corners.sort((a, b) => a[0] - b[0]); if (TR.marks.drs) TR.marks.drs.sort((a, b) => a[0] - b[0]); }
function trmPct(f) { return Math.round(f * 100) + '%'; }
function trmPanel() {
  const e = trmEff(), few = TR.pts.length < 3, on = v => TR.mode === v, own = (auto, k, x = '') => pgBts([auto ? '' : pgBt('Use automatic', 'trmauto', { v: k }), x, pgBt('Clear', 'trmclr', { v: k })]);
  return pgTx('Shown on the live map. DRS zones appear from 2011 to 2025.') + pgBts([pgBt('Place DRS zones', 'trmode', { v: 'drs' }, { on: on('drs'), off: few }), pgBt('Place corners', 'trmode', { v: 'corner' }, { on: on('corner'), off: few })])
    + (on('drs') ? pgTx(TR.drsA != null ? 'Now tap where this zone ends, in driving direction.' : 'Tap where a zone starts, then where it ends.') : on('corner') ? pgTx('Tap the track to add a corner, or a corner to remove it.') : '')
    + `<h4>DRS zones<small>${e.autoD ? 'Automatic' : 'Your own'}</small></h4>${e.drs.map((z, i) => pgAct(`Zone ${i + 1}`, '', `<b>${trmPct(z[0])} to ${trmPct(z[1])}</b>${e.autoD ? '' : pgBt('✕', 'trmdeld', { v: i }, { title: 'Delete this zone' })}`)).join('') || pgTx('None.')}${own(e.autoD, 'drs')}
    <h4>Corners, ${e.corners.length}<small>${e.autoC ? 'Automatic' : 'Your own'}</small></h4><div class="pg-crn">${e.corners.map((c, i) => { const n = c[1] != null ? c[1] : i + 1; return `<span>${e.autoC ? `<b>${n}</b>` : `<input type="number" min="1" max="99" class="trm-n" data-ci="${i}" value="${n}" aria-label="Corner number">`}<small>${trmPct(c[0])}</small>${e.autoC ? '' : `<button data-a="trmdelc" data-v="${i}" aria-label="Delete corner">✕</button>`}</span>`; }).join('') || pgTx('None.')}</div>${own(e.autoC, 'corners', e.autoC ? '' : pgBt('Renumber from 1', 'trmrenum'))}`;
}
const _trm_open = openTracer;
openTracer = function (id, back, ver) {
  _trm_open(id, back, ver); if (!TR) return;
  const v = TR.ver !== -1 && TR.ver !== 'new' ? layoutVersions(id)[TR.ver] : null;
  TR.marks = trmClone(v ? v.marks : TR.ver === -1 ? TRACK_BY_ID[id].marks : null); TR.drsA = null;
};
const _trm_draw = drawTracer;
drawTracer = function () {
  _trm_draw(); const cv = document.getElementById('tcv'); if (!cv || !TR || TR.pts.length < 3) return;
  const ctx = cv.getContext('2d'), k = cv._w / 1000, e = trmEff(), on = TR.mode === 'drs' || TR.mode === 'corner';
  ctx.save(); ctx.globalAlpha = on ? 1 : 0.75; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  e.drs.forEach(([a, b], i) => { const bb = b < a ? b + 1 : b, n = Math.max(2, Math.ceil((bb - a) * 300)); ctx.beginPath();
    for (let j = 0; j <= n; j++) { const p = trmAt(a + (bb - a) * j / n); j ? ctx.lineTo(p[0] * k, p[1] * k) : ctx.moveTo(p[0] * k, p[1] * k); }
    ctx.strokeStyle = e.autoD ? 'rgba(57,211,83,0.45)' : 'rgba(57,211,83,0.85)'; ctx.lineWidth = 9; ctx.stroke();
    const q = trmAt(a); ctx.fillStyle = '#22C55E'; ctx.font = '700 11px "Geist Mono",ui-monospace,monospace'; ctx.fillText('DRS ' + (i + 1), q[0] * k + 8, q[1] * k - 8); });
  if (TR.mode === 'drs' && TR.drsA != null) { const q = trmAt(TR.drsA); ctx.beginPath(); ctx.arc(q[0] * k, q[1] * k, 7, 0, 6.283); ctx.fillStyle = '#22C55E'; ctx.fill(); }
  ctx.font = '700 11px "Geist Mono",ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  e.corners.forEach((c, i) => { const q = trmAt(c[0]); ctx.beginPath(); ctx.arc(q[0] * k, q[1] * k, 9, 0, 6.283); ctx.fillStyle = e.autoC ? 'rgba(42,45,56,0.85)' : '#28303D'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = e.autoC ? '#8B949E' : '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(String(c[1] != null ? c[1] : i + 1), q[0] * k, q[1] * k + 0.5); });
  ctx.restore();
};
const _trm_init = initTracer;
initTracer = function () {
  _trm_init(); const cv = document.getElementById('tcv'); if (!cv || !TR) return;
  cv.addEventListener('pointerdown', ev => {
    if ((TR.mode !== 'drs' && TR.mode !== 'corner') || TR.pts.length < 3) return;
    const r = cv.getBoundingClientRect(), p = [(ev.clientX - r.left) / r.width * 1000, (ev.clientY - r.top) / r.height * 1000];
    const hit = trmFrac(p); if (hit.d > 45) return trMsg('Tap closer to the track line.', true);
    const e = trmEff();
    if (TR.mode === 'corner') {
      if (!TR.marks.corners) TR.marks.corners = e.corners.map(c => c.slice());
      const near = TR.marks.corners.findIndex(c => { const q = trmAt(c[0]); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 24; });
      if (near >= 0) { TR.marks.corners.splice(near, 1); trMsg('Corner removed.'); }
      else { TR.marks.corners.push([hit.f, null]); trmSort(); trMsg('Corner added.'); }
    } else {
      if (TR.drsA == null) { TR.drsA = hit.f; trMsg('Now tap where this DRS zone ends.'); drawTracer(); refreshTracerSide(); return; }
      if (Math.abs(hit.f - TR.drsA) < 0.005) return trMsg('Tap further along the track for the end of the zone.', true);
      if (!TR.marks.drs) TR.marks.drs = e.drs.map(z => z.slice());
      TR.marks.drs.push([TR.drsA, hit.f]); TR.drsA = null; trmSort(); trMsg('DRS zone added.');
    }
    refreshTracerSide();
  });
  document.querySelectorAll('.trm-n').forEach(inp => inp.addEventListener('change', () => {
    const i = +inp.dataset.ci, n = parseInt(inp.value); if (!TR.marks.corners || !TR.marks.corners[i]) return;
    TR.marks.corners[i][1] = n > 0 ? Math.min(99, n) : null; drawTracer();
  }));
};
// keep marks pinned to the same spot when the start line moves or the direction flips
function trmSnapWrap(name, rev) {
  const f = A[name]; A[name] = function (el) {
    if (!TR || !TR.marks || TR.pts.length < 3 || (!TR.marks.drs && !TR.marks.corners)) return f.call(this, el);
    const D = TR.marks.drs && TR.marks.drs.map(z => [trmAt(z[0]), trmAt(z[1])]), C = TR.marks.corners && TR.marks.corners.map(c => [trmAt(c[0]), c[1]]);
    const r = f.call(this, el); if (TR.pts.length < 3) return r;
    if (D) TR.marks.drs = D.map(([a, b]) => rev ? [trmFrac(b).f, trmFrac(a).f] : [trmFrac(a).f, trmFrac(b).f]);
    if (C) TR.marks.corners = C.map(([p, n]) => [trmFrac(p).f, rev ? null : n]);
    trmSort(); refreshTracerSide(); return r;
  };
}
trmSnapWrap('trstart', false); trmSnapWrap('trrev', true);
const _trm_ver = A.trver;
A.trver = function (el) { const keep = TR && TR.marks; const r = _trm_ver.call(this, el); if (el.dataset.v === 'new' && TR && keep) TR.marks = trmClone(keep); return r; };
const _trm_save = A.tracersave;
A.tracersave = function () {
  if (!TR) return _trm_save.call(this);
  const id = TR.id, ver = TR.ver, m = TR.marks && (TR.marks.drs || TR.marks.corners) ? trmClone(TR.marks) : null;
  const f = parseInt((document.getElementById('tfrom') || {}).value), t = parseInt((document.getElementById('tto') || {}).value);
  const r = _trm_save.call(this); if (TR) return r; // save failed (e.g. bad years)
  if (ver === -1) { LIB.marks = LIB.marks || {}; if (m) LIB.marks[id] = m; else delete LIB.marks[id]; }
  else { const v = layoutVersions(id).find(x => x.from === f && x.to === t); if (v) { if (m) v.marks = m; else delete v.marks; } }
  saveLib(); applyLib(); clearGeo(); if (G) autosave(); return r;
};
Object.assign(A, {
  trmdeld(el) { const e = trmEff(); if (!TR.marks.drs) TR.marks.drs = e.drs.map(z => z.slice()); TR.marks.drs.splice(+el.dataset.v, 1); refreshTracerSide(); },
  trmdelc(el) { const e = trmEff(); if (!TR.marks.corners) TR.marks.corners = e.corners.map(c => c.slice()); TR.marks.corners.splice(+el.dataset.v, 1); refreshTracerSide(); },
  trmauto(el) { TR.marks[el.dataset.v] = null; TR.drsA = null; refreshTracerSide(); },
  trmclr(el) { TR.marks[el.dataset.v] = []; TR.drsA = null; refreshTracerSide(); },
  trmrenum() { if (TR.marks.corners) TR.marks.corners.forEach(c => { c[1] = null; }); refreshTracerSide(); }
});
const _trm_mode = A.trmode; A.trmode = function (el) { if (TR) TR.drsA = null; return _trm_mode.call(this, el); };

// Mobile browsers can throw away canvas memory while the page is in the background, which leaves the cached
// backdrop blank. Rebuild the backdrop and re-measure the map whenever the page comes back.
(function () {
  const redo = () => {
    MAPF._bg = null;
    dkSize(document.getElementById('cv'));
    try { dkDraw(); } catch (e) { }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { redo(); setTimeout(redo, 350); } });
  window.addEventListener('pageshow', redo);
  window.addEventListener('focus', () => { MAPF._bg = null; });
  window.addEventListener('resize', () => { MAPF._bg = null; });
  document.addEventListener('contextrestored', () => { MAPF._bg = null; }, true);
})();
