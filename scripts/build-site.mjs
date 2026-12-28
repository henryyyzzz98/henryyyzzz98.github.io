// Builds the website folder that GitHub Pages publishes (run by GitHub Actions after the crawl).
//
// Copies your repo's site files into _site/, then adds the generated Objekt lists:
//   _site/objekts/index.json        — every collection: key, artist, season, member, collection, class, color, image, copies
//   _site/objekts/c/<key>.json      — every token ID of one collection, e.g. triples-atom01-jiwoo-100z.json
//                                    (+ "segs" for physical A collections, used to estimate printed serials)
//   _site/objekts/t/<n>.txt         — which collection each token ID n*10000 … n*10000+9999 belongs to
//                                    (used by the Wallets tab; format in writeTokenMap below)
//   _site/data/nicks/by-name/<c>.json — COSMO nickname (lowercase) → wallet address, by the nickname's first character
// These generated files are published but never committed, so they don't bloat your repo.

import { cp, mkdir, rm, writeFile, readdir, stat, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadAll, collectionKey, CHUNK } from "./crawl-meta.mjs";

const OUT = process.env.SITE_DIR || "_site";
// Where the crawler's data lives: "store/data" when the workflow has checked out the data branch there.
const DATA_DIR = process.env.DATA_DIR || "data";
// Repo folders/files that are not part of the website
const SKIP = new Set([".git", ".github", "scripts", "node_modules", "_site", "store",
  "data/meta", "data/contest-state.json", "data/nicks/state.json", "data/polyspun/state.json", "data/sales-state.json", "data/batches-state.json"]);
const exists = p => stat(p).then(() => true, () => false);
// nickname-index file for a nickname: its first character if it's a-z / 0-9, otherwise "_" (the page uses the same rule)
export const nameShard = nick => /^[a-z0-9]/.test(nick) ? nick[0] : "_";

/* Token map for the Wallets tab: one small text file per 10,000 token IDs.
   Each entry is the collection's position in index.json + 1 (0 = not crawled), in base 36, comma-separated;
   "v*n" means the same value n times in a row (most tokens are minted in runs of one collection). */
export function encodeTokenRun(values) {
  const out = [];
  for (let k = 0; k < values.length; ) {
    let j = k + 1; while (j < values.length && values[j] === values[k]) j++;
    const v = values[k].toString(36), n = j - k;
    out.push(n > 1 ? `${v}*${n.toString(36)}` : v);
    k = j;
  }
  return out.join(",");
}
async function writeTokenMap(owner, posOf, chunk) {
  await mkdir(`${OUT}/objekts/t`, { recursive: true });
  const chunks = Math.ceil(owner.length / chunk);
  for (let n = 0; n < chunks; n++) {
    const vals = new Array(chunk);
    let any = false;
    for (let k = 0; k < chunk; k++) { const o = owner[n * chunk + k] || 0; vals[k] = o ? posOf[o - 1] + 1 : 0; if (vals[k]) any = true; }
    if (any) await writeFile(`${OUT}/objekts/t/${n}.txt`, encodeTokenRun(vals));
  }
}

async function copySite(src = ".", rel = "") {
  for (const e of await readdir(src, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (SKIP.has(r)) continue;
    if (e.isDirectory()) { await mkdir(`${OUT}/${r}`, { recursive: true }); await copySite(`${src}/${e.name}`, r); }
    else await cp(`${src}/${e.name}`, `${OUT}/${r}`);
  }
}

/* Physical (A) objekts get token IDs reserved per print run, in blocks, before anyone scans them.
   Inside one unbroken block, (token ID − serial) is constant. A block ends where another collection's
   token sits in between. For each block we record where it starts in the sorted ID list and the nearest
   other-collection token before it; the page turns that into serials (and applies admin corrections).
   → [[startIndex, previousOtherToken | null], …] */
export function physicalSegments(sortedIds, me, owner) {
  const segs = [];
  const mine = me instanceof Set ? me : new Set([me]);   // collection number(s) (index+1) this list is made of
  const foreign = id => id < owner.length && owner[id] !== 0 && !mine.has(owner[id]);
  for (let k = 0; k < sortedIds.length; k++) {
    const id = sortedIds[k];
    let newSeg = k === 0;
    if (!newSeg) {
      const prev = sortedIds[k - 1];
      for (let j = prev + 1; j < id; j++) if (foreign(j)) { newSeg = true; break; }
    }
    if (newSeg) {
      let pf = null;
      for (let j = id - 1; j >= Math.max(0, id - 1000); j--) if (foreign(j)) { pf = j; break; }
      segs.push([k, pf]);
    }
  }
  return segs;
}

export async function build() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(`${OUT}/objekts/c`, { recursive: true });
  await copySite();

  // the crawler's published files (contest standings, saved nicknames) from the data branch
  if (DATA_DIR !== "data") {
    await mkdir(`${OUT}/data/nicks`, { recursive: true });
    if (await exists(`${DATA_DIR}/contest.json`)) await cp(`${DATA_DIR}/contest.json`, `${OUT}/data/contest.json`);
    if (await exists(`${DATA_DIR}/sales.json`)) await cp(`${DATA_DIR}/sales.json`, `${OUT}/data/sales.json`);
    if (await exists(`${DATA_DIR}/batches.json`)) await cp(`${DATA_DIR}/batches.json`, `${OUT}/data/batches.json`);
    // Polygon-era spins (from the one-off polygon-spun workflow)
    if (await exists(`${DATA_DIR}/polyspun`)) {
      await mkdir(`${OUT}/data/polyspun`, { recursive: true });
      for (const f of await readdir(`${DATA_DIR}/polyspun`)) if (f.endsWith(".txt")) await cp(`${DATA_DIR}/polyspun/${f}`, `${OUT}/data/polyspun/${f}`);
    }
    if (await exists(`${DATA_DIR}/nicks`)) {
      const byName = new Map();   // first character → { nickname: address }
      const small = new Map();    // first three hex characters → { address: nickname or "" } — small files, so the page only downloads what it shows
      for (const f of await readdir(`${DATA_DIR}/nicks`)) {
        if (!f.endsWith(".json") || f === "state.json") continue;
        await cp(`${DATA_DIR}/nicks/${f}`, `${OUT}/data/nicks/${f}`);
        let shard = {}; try { shard = JSON.parse(await readFile(`${DATA_DIR}/nicks/${f}`, "utf8")); } catch {}
        for (const [addr, v] of Object.entries(shard)) {
          const k3 = addr.slice(2, 5).toLowerCase();
          if (!small.has(k3)) small.set(k3, {});
          small.get(k3)[addr.toLowerCase()] = Array.isArray(v) && typeof v[0] === "string" ? v[0].trim() : "";
          const nick = Array.isArray(v) && typeof v[0] === "string" ? v[0].trim().toLowerCase() : "";
          if (!nick) continue;
          const c = nameShard(nick);
          if (!byName.has(c)) byName.set(c, {});
          byName.get(c)[nick] = addr;
        }
      }
      await mkdir(`${OUT}/data/nicks/by-name`, { recursive: true });
      for (const [c, m] of byName) await writeFile(`${OUT}/data/nicks/by-name/${c}.json`, JSON.stringify(m));
      await mkdir(`${OUT}/data/nicks/a`, { recursive: true });
      for (const [k, m] of small) await writeFile(`${OUT}/data/nicks/a/${k}.json`, JSON.stringify(m));
    }
  }

  const { collections, ids, state, owner } = await loadAll(`${DATA_DIR}/meta`);
  // newer card pictures found by the "Refresh objekt images" workflow (refresh-images.mjs)
  let newer = {}; try { newer = JSON.parse(await readFile(`${DATA_DIR}/meta/images.json`, "utf8")); } catch {}
  // entries that turned out to be the same collection (e.g. unit objekts once filed under each member) are merged
  const byKey = new Map();
  for (let i = 0; i < collections.length; i++) {
    const [artist, season, member, coll] = collections[i];
    const key = collectionKey(artist, season, member, coll);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(i);
  }
  const index = [], posOf = new Array(collections.length);
  for (const [key, list] of byKey) {
    for (const j of list) posOf[j] = index.length;
    const i = list[0], [artist, season, member, coll, cls] = collections[i];
    const image = newer[key]?.image || collections[i][6], color = newer[key]?.color || collections[i][5];
    const all = list.length === 1 ? ids[i] : list.flatMap(j => ids[j]).sort((a, b) => a - b);
    index.push({ key, artist, season, member, coll, cls, color, image, copies: all.length });
    const out = { key, artist, season, member, coll, cls, color, image, ids: all };
    if (/A$/i.test(coll)) out.segs = physicalSegments(all, new Set(list.map(j => j + 1)), owner);
    await writeFile(`${OUT}/objekts/c/${key}.json`, JSON.stringify(out));
  }
  await writeTokenMap(owner, posOf, CHUNK);
  await writeFile(`${OUT}/objekts/index.json`, JSON.stringify({
    tokenChunk: CHUNK,
    updated: new Date().toISOString(),
    crawledUpTo: state.next - 1,
    lateBlock: state.lateLive ?? state.lateCursor ?? null,   // Base block the crawler has checked late reveals up to
    latest: state.latest || null,
    collections: index,
  }));
  // tells GitHub Pages not to run Jekyll (faster, and keeps every file as-is)
  await writeFile(`${OUT}/.nojekyll`, "");
  const total = index.reduce((s, c) => s + c.copies, 0);
  console.log(`Built ${OUT}/ · ${index.length} collections · ${total.toLocaleString()} copies · crawled up to #${(state.next - 1).toLocaleString()}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch(e => { console.error(e); process.exit(1); });
}
