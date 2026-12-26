// ===================== SAVE SLOTS (3 games side by side) =====================
const SLOTS_N = 3;
let SLOT_NEW = null; // where the next new / imported game goes
function slotInfo(n) {
  const has = loadSave(n); if (!has) return null;
  const who = has.spectator ? 'Spectator' + (has.follow && has.drivers && has.drivers[has.follow] ? ' · ' + has.drivers[has.follow].name : '') : has.player && has.teams && has.teams[has.player] ? has.teams[has.player].name : 'choose team';
  const tags = [];
  if (has.custom) tags.push('Custom season'); else if (has.timeline) tags.push('Historic timeline'); else tags.push('2026 season');
  const fmt = has.regs && has.regs.format;
  if (fmt === 'exempt') tags.push('Exemption weekend'); else if (fmt === 'academy') tags.push('F1 Academy');
  else if (has.survival) tags.push('Survival season');
  const rd = has.cal ? `Round ${Math.min((has.round || 0) + 1, has.cal.length)} of ${has.cal.length}` : '';
  return { year: has.year, who, rd, tags, sid: has.sid };
}
function slotFirstEmpty() { for (let n = 1; n <= SLOTS_N; n++) if (!loadSave(n)) return n; return null; }
let SLOT_DEL = null;
Object.assign(A, {
  slotgo(el) { const n = +el.dataset.v; SLOT = n; try { localStorage.setItem('pitwall_slot', n); } catch (e) { } SLOT_NEW = null; A.continue(); },
  slotnew(el) { SLOT_NEW = +el.dataset.v; SLOT_DEL = null; render(); },
  slotdel(el) {
    const n = +el.dataset.v;
    if (SLOT_DEL !== n) { SLOT_DEL = n; render(); return; }
    const I = slotInfo(n);
    try {
      localStorage.removeItem(slotKey(n)); localStorage.removeItem(n > 1 ? 'f1mgr_wk_' + n : 'f1mgr_wk');
      if (I && I.sid) Object.keys(localStorage).filter(k => k.includes('_' + I.sid + '_')).forEach(k => localStorage.removeItem(k));
    } catch (e) { }
    SLOT_DEL = null; if (SLOT_NEW === n || SLOT_NEW == null) SLOT_NEW = n;
    if (G && G.sid && I && G.sid === I.sid) G = null;
    toast(`Slot ${n} deleted`); render();
  }
});
// new games and imports go to the chosen slot
const _sl_startgame = A.startgame;
A.startgame = function () { if (SLOT_NEW != null) { SLOT = SLOT_NEW; SLOT_NEW = null; } return _sl_startgame.apply(this, arguments); };
const _sl_doimport = A.doimport;
A.doimport = function () { if (SLOT_NEW != null) { SLOT = SLOT_NEW; SLOT_NEW = null; } return _sl_doimport.apply(this, arguments); };
const _sl_totitle = A.totitle;
A.totitle = function () { if (G) autosave(); SLOT_NEW = null; SLOT_DEL = null; return _sl_totitle.apply(this, arguments); };
// title screen
