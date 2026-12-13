// ===================== Weekend-format boards live in the right-hand panel =====================
// The World Cup, Constructor's Challenge, Amazing Race and Class Wars boards used to float over the track map; they
// now sit in their own tab beside Race Order (opened automatically when such a session starts).
const FMT_BOARD_IDS = ['wcavg', 'ccsb', 'arsb', 'cwsb'];
function fmtOfRace(R) {
  if (!R || R.sprint) return null;
  return R.cw ? 'Class Wars' : R.ar ? 'Amazing Race' : R.cc ? "Constructor's Challenge" : R.wc ? 'World Cup' : null;
}
deskLive = (function (prev) { return function (kind) {
  const nm = kind === 'race' ? fmtOfRace(RACE) : null;
  if (!nm) { if (DK.tab === 'fmt') DK.tab = 'order'; return prev.apply(this, arguments); }
  if (DK._fmtRace !== RACE) { DK._fmtRace = RACE; DK.tab = 'fmt'; }
  let h = prev.apply(this, arguments);
  h = h.replace('<section class="dk-order"><div class="dk-tabs">', `<section class="dk-order ${DK.tab === 'fmt' ? 'fmt' : ''}" id="dkorder"><div class="dk-tabs"><button class="${DK.tab === 'fmt' ? 'on' : ''}" data-a="dktab" data-v="fmt">${esc(nm)}</button>`);
  h = h.replace('<div class="dk-table" id="dktable"></div>', '<div class="dk-table" id="dktable"></div><div class="dk-fmt" id="dkfmt"></div>');
  return h;
}; })(deskLive);
// move the board out of the map into the tab (the board code keeps updating it by id)
function fmtDock() {
  const box = document.getElementById('dkfmt'), sec = document.getElementById('dkorder');
  if (sec) sec.classList.toggle('fmt', DK.tab === 'fmt');
  if (!box) return;
  FMT_BOARD_IDS.forEach(id => { const el = document.getElementById(id); if (el && el.parentNode !== box) box.appendChild(el); });
}
updateRaceUI = (function (prev) { return function () { const r = prev.apply(this, arguments); try { if (RACE && fmtOfRace(RACE)) fmtDock(); } catch (e) { } return r; }; })(updateRaceUI);
if (A.dktab) A.dktab = (function (prev) { return function (el) { const r = prev.apply(this, arguments); try { fmtDock(); } catch (e) { } return r; }; })(A.dktab);
