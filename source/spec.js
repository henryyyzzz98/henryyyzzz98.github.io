// ===================== SPECTATOR CLEANUP =====================
// Only the classic broadcast and telemetry design 1 remain. The Manager view, TV timing,
// Monitor and Pit Wall screens are retired; their Race Control Feed, Penalty Tracker and
// Race Pace boxes now live on the two remaining screens.
DK.bdes = '1'; DK.tdes = '1';
try { localStorage.setItem('pw_bdes3', '1'); localStorage.setItem('pw_bdes1', '1'); localStorage.setItem('pw_tdes3', '1'); } catch (e) { }
A.tvdes = () => { DK.bdes = '1'; DK.view = 'live'; DK.mggfx = false; render(); };
A.dkpwt = el => { DK.pwt = el.dataset.v; render(); };
A.dkview = (function (prev) { return function (el) {
  DK.bdes = '1'; DK.tdes = '1';
  const v = el.dataset.v;
  if (v === 'tele2' || v === 'tele3') { DK.view = 'tele'; return render(); }
  return prev.apply(this, arguments);
}; })(A.dkview);
const specStrip = h => h.replace(/<button[^>]*data-a="tvdes"[^>]*>[\s\S]*?<\/button>/g, '')
  .replace(/<button data-a="dkview" data-v="tele[23]"[^>]*>[\s\S]*?<\/button>/g, '');
deskLive = (function (prev) { return function () {
  DK.bdes = '1'; DK.tdes = '1';
  if (DK.view === 'tele2' || DK.view === 'tele3') DK.view = 'tele';
  return specStrip(prev.apply(this, arguments));
}; })(deskLive);
deskTele = (function (prev) { return function () { return specStrip(prev.apply(this, arguments)); }; })(deskTele);
