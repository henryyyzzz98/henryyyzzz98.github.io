// ---------- Team profile from anywhere ----------
// A team name next to its colour bar, or a team-coloured name cell, opens the team profile.
function tlinkScan(root) {
  if (!G || !G.teams || !root || !root.querySelectorAll) return;
  root.querySelectorAll('.tbar[data-tid]:not([data-tl])').forEach(b => {
    b.setAttribute('data-tl', '1');
    const tid = b.dataset.tid, T = G.teams[tid]; if (!T || b.closest('[data-tprof],a,button,[data-a]')) return;
    const n = b.nextSibling; if (!n || n.nodeType !== 3) return;
    const txt = n.nodeValue.trim(); if (!txt || (txt !== T.name && txt !== (T.full || '').trim())) return;
    const a = document.createElement('a'); a.className = 'tlink'; a.dataset.tprof = tid; a.title = 'Team profile';
    n.parentNode.insertBefore(a, n); a.appendChild(b); a.appendChild(n);
  });
  const cells = root.querySelectorAll('[style*="--tc"]:not([data-tl]):not([data-tprof]):not([data-prof]):not(tr)');
  if (!cells.length) return;
  const byName = new Map(); Object.values(G.teams).forEach(T => { byName.set(T.name, T.id); if (T.full) byName.set(T.full.trim(), T.id); });
  cells.forEach(c => {
    c.setAttribute('data-tl', '1');
    if (c.children.length > 1 || c.closest('button,[data-a],a')) return;
    const id = byName.get(c.textContent.trim()); if (!id) return;
    c.dataset.tprof = id; c.classList.add('tlinkc'); c.title = 'Team profile';
  });
}
new MutationObserver(ms => {
  for (const m of ms) for (const nd of m.addedNodes) { if (nd.nodeType !== 1) continue; const r = nd.parentNode && nd.matches && nd.matches('.tbar,[style*="--tc"]') ? nd.parentNode : nd; tlinkScan(r); }
}).observe(document.documentElement, { childList: true, subtree: true });
A.tplist = el => { const id = (el && el.dataset.v) || G.player || (standingsTeams(G)[0] || {}).id; if (id) hxOpen(hxTeamProfile(id)); };
const tlinkBtn = (id, label = '🏎 Team List') => `<div class="row" style="margin:0 0 10px"><button class="sm" data-a="tplist" ${id ? `data-v="${id}"` : ''}>${label}</button><span class="small mut">Tip: click any team name to open its profile.</span></div>`;
hqDrivers = (function (prev) { return function () { return tlinkBtn(G.player) + prev.apply(this, arguments); }; })(hqDrivers);
if (typeof hqTeam === 'function') hqTeam = (function (prev) { return function () { return tlinkBtn(G.player, '🏎 Team profile') + prev.apply(this, arguments); }; })(hqTeam);
