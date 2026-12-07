// ===================== STORAGE: never fail silently, free space, repair archives =====================
// Browser storage is shared by every page on the same website, so other games can fill it up. When a save fails,
// The game first deletes its own expendable data (archives from deleted games, old detailed seasons) and tries again;
// if that isn't enough it shows a banner instead of quietly losing progress.
let PW_FULL = false;
const PW_OWN = k => /^(pitwall_|f1mgr_)/.test(k);
const pwBytes = s => (s ? s.length : 0); // browsers cap about 5 million characters per website
function pwUsage() {
  const out = { total: 0, slots: [], full: 0, fullN: 0, hist: 0, histN: 0, ownOther: 0, other: 0 };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), v = localStorage.getItem(k), b = pwBytes(k) + pwBytes(v); out.total += b;
      if (/^f1mgr_save(_\d)?$/.test(k)) out.slots.push({ k, b }); else if (/^pitwall_full_/.test(k)) { out.full += b; out.fullN++; }
      else if (/^pitwall_hist_/.test(k)) { out.hist += b; out.histN++; } else if (PW_OWN(k)) out.ownOther += b; else out.other += b;
    }
  } catch (e) { }
  return out;
}
const pwMB = b => (b / 1048576).toFixed(b < 104858 ? 2 : 1) + ' MB';
// sids of the games still in a save slot
function pwLiveSids() {
  const s = new Set(); if (G && G.sid) s.add(G.sid);
  for (let n = 1; n <= 3; n++) { try { const raw = localStorage.getItem(slotKey(n)); const m = raw && raw.match(/"sid":"([^"]+)"/); if (m) s.add(m[1]); } catch (e) { } }
  return s;
}
const _pwSet = Storage.prototype.setItem;
// delete the game's own expendable data; returns bytes freed
function pwFree(keepKey, deep) {
  let freed = 0; const live = pwLiveSids(), keys = [];
  try { for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { return 0; }
  const drop = k => { if (k === keepKey) return; try { freed += pwBytes(localStorage.getItem(k)) + pwBytes(k); localStorage.removeItem(k); } catch (e) { } };
  // 1. archives of games that are no longer in any save slot
  keys.filter(k => /^pitwall_(full|hist)_/.test(k)).forEach(k => { const sid = k.split('_')[2]; if (!live.has(sid)) drop(k); });
  // 2. detailed copies of older seasons (their final standings stay in the compact archive); keep the latest two per game
  const bySid = {}; keys.filter(k => /^pitwall_full_/.test(k) && localStorage.getItem(k) != null).forEach(k => { const [, , sid, y] = k.split('_'); (bySid[sid] = bySid[sid] || []).push(+y); });
  Object.entries(bySid).forEach(([sid, ys]) => { ys.sort((a, b) => b - a).slice(deep ? 0 : 2).forEach(y => { drop('pitwall_full_' + sid + '_' + y); if (G && G.sid === sid && G.fullYears) G.fullYears = G.fullYears.filter(x => x !== y); }); });
  return freed;
}
Storage.prototype.setItem = function (k, v) {
  try { _pwSet.call(this, k, v); if (PW_FULL && PW_OWN(k) && /^f1mgr_save/.test(k)) { PW_FULL = false; pwBanner(); } return; }
  catch (e) {
    if (this !== localStorage || !PW_OWN(String(k))) throw e;
    if (pwFree(k, false) > 0) { try { _pwSet.call(this, k, v); return; } catch (e2) { } }
    if (pwFree(k, true) > 0) { try { _pwSet.call(this, k, v); return; } catch (e3) { } }
    if (!PW_FULL) { PW_FULL = true; setTimeout(pwBanner, 0); }
    throw e;
  }
};
function pwBanner() {
  let b = document.getElementById('pwfull');
  if (!PW_FULL) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'pwfull'; document.body.appendChild(b); }
  const U = pwUsage();
  b.innerHTML = `<b>⚠ Browser storage is full</b><span>Chequered Decades can't save your progress right now. This website's storage (${pwMB(U.total)} used) is shared with your other games on the same site.</span><button data-a="pwstore">Manage storage</button>`;
}
// ---------- storage manager ----------
function pwStoreHTML() {
  const U = pwUsage(), slotN = k => k === 'f1mgr_save' ? 1 : +k.split('_')[2];
  const row = (l, b, extra) => `<div class="pws-r"><span>${l}</span><b>${pwMB(b)}</b>${extra || ''}</div>`;
  return `<div class="pws-bg" data-a="pwclose"></div><div class="pws"><div class="pws-h"><b>Storage on this website</b><button data-a="pwclose">✕</button></div>
    <div class="dk-mut small">Browsers give each website about 5 MB. Everything on your site shares it — Chequered Decades and any other games you host there.</div>
    <div class="pws-bar"><i style="width:${Math.min(100, U.total / 52428.8).toFixed(1)}%"></i></div><div class="dk-mut small">${pwMB(U.total)} used of about 5 MB</div>
    ${U.slots.map(s => row(`Chequered Decades save slot ${slotN(s.k)}`, s.b)).join('')}
    ${row(`Detailed past seasons (${U.fullN})`, U.full, U.fullN ? '<button data-a="pwclean" data-v="full">Delete</button>' : '')}
    ${row(`Season standings archive (${U.histN})`, U.hist)}
    ${row('Other Chequered Decades data (tracks, settings, weekend in progress)', U.ownOther)}
    ${row('Other games on this website', U.other)}
    <div class="dk-mut small" style="margin-top:8px">Deleting detailed past seasons keeps their final standings and race results; only practice, qualifying and lap-by-lap detail goes. To free more, clear old saves in your other games or delete an unused Chequered Decades slot from the title screen.</div>
    <div class="pws-f"><button data-a="pwclean" data-v="orphan">Delete leftovers from old games</button><button class="pri" data-a="pwclose">Done</button></div></div>`;
}
Object.assign(A, {
  pwstore() { let m = document.getElementById('pwstore'); if (!m) { m = document.createElement('div'); m.id = 'pwstore'; document.body.appendChild(m); } m.innerHTML = pwStoreHTML(); },
  pwclose() { const m = document.getElementById('pwstore'); if (m) m.remove(); },
  pwclean(el) {
    if (el.dataset.v === 'full') { Object.keys(localStorage).filter(k => /^pitwall_full_/.test(k)).forEach(k => { try { localStorage.removeItem(k); } catch (e) { } }); if (G) G.fullYears = []; DK4.cache = {}; }
    else pwFree(null, false);
    if (G) { const ok = save(G); if (ok && PW_FULL) { PW_FULL = false; pwBanner(); } }
    A.pwstore(); toast && toast('Storage cleaned up');
  },
});
// the overlay lives outside the app root, so route its clicks to the actions directly
document.addEventListener('click', ev => { const t = ev.target.closest && ev.target.closest('#pwstore [data-a], #pwfull [data-a]'); if (!t) return; ev.stopPropagation(); const f = A[t.dataset.a]; if (f) f(t); }, true);
// the title screen shows how full storage is
slotsHtml = (function (prev) { return function () {
  const h = prev.apply(this, arguments), U = pwUsage(), pct = U.total / 52428.8;
  return h + `<div class="pws-line ${pct > 85 ? 'warn' : ''}"><span>Storage: ${pwMB(U.total)} of about 5 MB used${pct > 85 ? ' — nearly full, saves may fail' : ''}</span><button data-a="pwstore">Manage storage</button></div>`;
}; })(slotsHtml);
// saves report failure instead of failing quietly
save = (function (prev) { return function (g) { const ok = prev.apply(this, arguments); if (!ok && !PW_FULL) { PW_FULL = true; setTimeout(pwBanner, 0); } return ok; }; })(save);

// ---------- repair: rebuild rounds missing from a past season's archive using its race documents ----------
function dkRepairFromDocs(G0) {
  try {
    const D = G0 && G0.docArch; if (!D || !D.sets || D.year === G0.year || D._repaired) return false;
    const y = D.year, key = 'pitwall_hist_' + dkSid(G0) + '_' + y;
    const A0 = JSON.parse(localStorage.getItem(key) || 'null'); if (!A0 || A0.res.length >= A0.n) return false;
    const have = A0.res.length, rebuilt = [];
    // the team he drove for that weekend (stand-ins included): match the entry's team name and colour, then fall back to his contract
    const teamId = (id, ent) => { const d = A0.d[id], T = Object.entries(A0.t);
      if (ent) { const nm = ent.team || '', named = ([, t]) => t[0] === nm || nm.includes(t[0]) || t[0].includes(nm);
        const hit = T.filter(([, t]) => named([, t]) && t[1] === ent.color); if (hit.length === 1) return hit[0][0];
        const col = T.filter(([, t]) => t[1] === ent.color); if (col.length === 1) return col[0][0];
        const nmh = T.filter(named); if (nmh.length === 1) return nmh[0][0]; }
      return d && d[3] && A0.t[d[3]] ? d[3] : null; };
    for (let i = have; i < A0.n; i++) {
      const S = D.sets[i]; if (!S) break;
      const rp = S.list.find(d => d.key === 'rP' && d.body && d.body.data); if (!rp) break;
      const ents = new Map((S.ents || []).map(e => [e.id, e]));
      const mk = data => { const rows = [];
        data.finalRows.forEach((x, j) => { const e = ents.get(x.id); rows.push([x.id, teamId(x.id, e), j + 1, 0, x.pts || 0, 0, e ? e.code : '']); });
        (data.nc || []).forEach((x, j) => { const e = ents.get(x.id); rows.push([x.id, teamId(x.id, e), data.finalRows.length + j + 1, 1, 0, 0, e ? e.code : '']); });
        rows.forEach(r => { if (!A0.d[r[0]]) { const e = ents.get(r[0]); A0.d[r[0]] = [e ? e.name : r[0], e ? e.nat : '', e ? e.code : '', r[1], 0]; } });
        return rows; };
      const sp = S.list.find(d => d.key === 'spP' && d.body && d.body.data);
      const fl = rp.body.data.fl, flE = fl && ents.get(fl.id);
      A0.res.push({ r: mk(rp.body.data), s: sp ? mk(sp.body.data) : null, f: flE ? flE.code : null });
      rebuilt.push(i + 1);
    }
    if (!rebuilt.length) return false;
    // totals from the rows (pole and fastest-lap bonuses are already inside each row's points)
    Object.keys(A0.d).forEach(id => { A0.d[id][4] = 0; }); Object.keys(A0.t).forEach(id => { A0.t[id][4] = 0; });
    A0.res.forEach(x => [x.r, x.s || []].forEach(rs => rs.forEach(r => { if (A0.d[r[0]]) A0.d[r[0]][4] += r[4]; if (r[1] && A0.t[r[1]]) A0.t[r[1]][4] += r[4]; })));
    A0.rebuilt = (A0.rebuilt || []).concat(rebuilt);
    localStorage.setItem(key, JSON.stringify(A0));
    G0.histYears = G0.histYears || []; if (!G0.histYears.includes(y)) G0.histYears.push(y);
    D._repaired = true; if (typeof DK4 !== 'undefined') delete DK4.cache[y];
    return rebuilt;
  } catch (e) { return false; }
}
fixSave = (function (prev) { return function (g) { const r = prev.apply(this, arguments); if (g) { const fixed = dkRepairFromDocs(g); if (fixed) setTimeout(() => { try { toast(`${g.docArch.year} season: rounds ${fixed.join(', ')} restored from the race documents`); save(g); } catch (e) { } }, 300); } return r; }; })(fixSave);
// last chance before the new season's first weekend replaces the previous season's documents
docsSync = (function (prev) { return function () { if (G && G.docArch && G.docArch.year !== G.year) dkRepairFromDocs(G); return prev.apply(this, arguments); }; })(docsSync);
// the calendar note for a repaired season
hqCalendar = (function (prev) { return function () {
  let h = prev.apply(this, arguments);
  const P = typeof dkCurPast === 'function' ? dkCurPast() : null;
  if (P && !P.full) { const A0 = dkLoadSeason(P.year); if (A0 && A0.rebuilt && A0.rebuilt.length) h = h.replace(/This season was played before detailed results were kept, so only the final classification of each race is available\./, `Only race classifications are available for this season — rounds ${A0.rebuilt.join(', ')} were rebuilt from the race documents after the browser's storage filled up.`); }
  return h;
}; })(hqCalendar);

// ---------- live timing: keep the reader's scroll position when a panel is redrawn ----------
// Panels like the Head To Head bracket are rebuilt on every update; without this they jump back to the start.
const DK_KEEP = ['#dktable', '#dktable .h2wrap', '#dktable .h2b', '#dkttable', '#dkcross', '.h2box'];
dkUpdate = (function (prev) { return function () {
  const saved = [];
  try { DK_KEEP.forEach(sel => document.querySelectorAll(sel).forEach((el, i) => { if (el.scrollLeft || el.scrollTop) saved.push([sel, i, el.scrollLeft, el.scrollTop]); })); } catch (e) { }
  const r = prev.apply(this, arguments);
  try { saved.forEach(([sel, i, x, y]) => { const el = document.querySelectorAll(sel)[i]; if (el) { if (el.scrollLeft !== x) el.scrollLeft = x; if (el.scrollTop !== y) el.scrollTop = y; } }); } catch (e) { }
  return r;
}; })(dkUpdate);
