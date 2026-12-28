// Fetches the card pictures again for collections you name — for when COSMO replaces an objekt's front image.
// (The crawler saves a collection's picture the first time it sees the collection, and never looks at it again.)
// Run by the "Refresh objekt images" workflow. It asks COSMO about one copy of each matching collection and
// saves only pictures that changed, in data/meta/images.json. build-site.mjs uses those instead of the old ones.
// That file is separate from the crawler's own, so this can run at the same time as the crawler.
//
// WHAT: words to look for, e.g. "Cream02 JiWoo 101Z"; several searches separated by commas; or "all".

import { readFile, writeFile } from "node:fs/promises";
import { loadAll, collectionKey, fetchMeta, DIR } from "./crawl-meta.mjs";

const FILE = `${DIR}/images.json`;
const RPS = Number(process.env.COSMO_RPS || 15), PARALLEL = 8;
const BUDGET_MS = Number(process.env.TIME_BUDGET_MIN || 40) * 60_000;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t0 = Date.now();

const what = String(process.env.WHAT || "").trim();
const searches = what.toLowerCase().split(",").map(q => q.split(/\s+/).filter(Boolean)).filter(q => q.length);
if (!searches.length) { console.error('Type which objekts to refresh, e.g. "Cream02 JiWoo 101Z", or "all".'); process.exit(1); }
const all = searches.length === 1 && searches[0].join(" ") === "all";

const { collections, ids } = await loadAll(DIR);
let saved = {}; try { saved = JSON.parse(await readFile(FILE, "utf8")); } catch {}

// matching collections, each with its newest copies (the ones to ask COSMO about)
const byKey = new Map();
collections.forEach(([artist, season, member, coll, cls, color, image], i) => {
  const words = `${artist} ${season} ${member} ${coll} ${cls}`.toLowerCase().split(/\s+/);
  if (!all && !searches.some(q => q.every(w => words.some(x => x.startsWith(w))))) return;
  const key = collectionKey(artist, season, member, coll);
  const c = byKey.get(key) || { key, name: `${season} ${member} ${coll}`, color, image, ids: [] };
  c.ids = [...c.ids, ...(ids[i] || []).slice(-3)].sort((a, b) => b - a).slice(0, 3);
  byKey.set(key, c);
});
const list = [...byKey.values()].filter(c => c.ids.length).reverse();   // newest collections first
if (!list.length) { console.error(`No objekt matches "${what}". Use the words shown on the site, e.g. season, member and number.`); process.exit(1); }
log(`Checking ${list.length} collection(s) for "${what}"…`);

let slotAt = 0;
async function ask(id) {   // spaced out, with retries; undefined = COSMO kept failing
  for (let n = 0; n < 4; n++) {
    const at = Math.max(Date.now(), slotAt); slotAt = at + 1000 / RPS; await sleep(at - Date.now());
    try { return await fetchMeta(id); } catch (e) { await sleep((e.status === 429 ? 10_000 : 1500) * (n + 1)); }
  }
}
let i = 0, checked = 0, changed = 0, failed = 0, late = 0;
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  while (i < list.length) {
    const c = list[i++];
    if (Date.now() - t0 > BUDGET_MS) { late++; continue; }
    let m;
    for (const id of c.ids) { m = await ask(id); if (m?.image && collectionKey(m.artist, m.season, m.member, m.coll) === c.key) break; m = null; }
    if (!m) { failed++; if (list.length <= 50) log(`  ${c.name}: COSMO gave no picture, kept the current one`); continue; }
    checked++;
    const now = saved[c.key] || { image: c.image, color: c.color };
    const color = m.color || now.color;
    if (m.image === now.image && color === now.color) { if (list.length <= 50) log(`  ${c.name}: same picture as before`); continue; }
    changed++;
    log(`  ${c.name}: NEW picture ${m.image}`);
    if (m.image === c.image && color === c.color) delete saved[c.key]; else saved[c.key] = { image: m.image, color };
    }
}));
if (changed) await writeFile(FILE, JSON.stringify(saved, null, 1));
log(`Done: ${checked} checked, ${changed} changed${failed ? `, ${failed} couldn't be read` : ""}${late ? `, ${late} not reached in time (run it again with a narrower search)` : ""}.`);
if (!checked) process.exit(1);
