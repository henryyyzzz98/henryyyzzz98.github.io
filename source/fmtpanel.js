// ===================== Weekend-format boards =====================
// The World Cup, Constructor's Challenge, Amazing Race and Class Wars boards (and those of the season formats) sit in the
// fourth tab of the driver list, in place of the grid (live.js). The tab opens by itself when such a session starts.
const FMT_BOARD_IDS = ['wcavg', 'ccsb', 'arsb', 'cwsb'];
function fmtOfRace(R) {
  if (!R || R.sprint) return null;
  return R.cw ? 'Class Wars' : R.ar ? 'Amazing Race' : R.cc ? "Constructor's Challenge" : R.wc ? 'World Cup' : null;
}
// the board code makes and updates its board by id; this keeps it in the tab
function fmtDock() {
  const box = document.getElementById('dkfmt'); if (!box) return;
  FMT_BOARD_IDS.forEach(id => { const el = document.getElementById(id); if (el && el.parentNode !== box) box.appendChild(el); });
}
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (RACE && fmtOfRace(RACE)) fmtDock(); } catch (e) { } return r; }; })(updateRaceUI);
