// Objekt metadata crawler — run by GitHub Actions every hour (or locally: `node scripts/crawl-meta.mjs`).
//
// Walks token IDs upward from 1 and asks COSMO what each one is (season, member, collection…):
//   https://api.cosmo.fans/bff/v3/objekts/nft-metadata/<tokenId>
// It picks up where the previous run stopped, so the first full crawl is spread over many runs,
// and after that each run only checks the newly minted tokens.
//
// Saved in the repo (small, and never rewritten once complete):
//   data/meta/collections.json  — every collection seen: [artist, season, member, collection, class, color, image]
//   data/meta/chunks/<n>.json   — token IDs n*10000 … n*10000+9999 → collection number (index+1; 0 = unknown)
//   data/meta/state.json        — where to continue next time
//
// Needs Node 18+ (built-in fetch). No npm packages.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { CHAINS, rpcOn, logsWindowed, TRANSFER, ZERO32, baseStartBlockNo, blockAtOn } from "./chains.mjs";

const META_URL = "https://api.cosmo.fans/bff/v3/objekts/nft-metadata/";
const META_V1_URL = "https://api.cosmo.fans/objekt/v1/token/";

export const DIR = process.env.META_DIR || "data/meta";
export const CHUNK = 10_000;

// Be polite to COSMO's server: this many requests per second at most, a few at a time.
const RPS = Number(process.env.COSMO_RPS || 20);
const PARALLEL = Number(process.env.COSMO_PARALLEL || 8);
const BUDGET_MS = Number(process.env.TIME_BUDGET_MIN || 35) * 60_000;
const BATCH = 500;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
async function readJSON(file, fallback) { try { return JSON.parse(await readFile(file, "utf8")); } catch { return fallback; } }

export const collectionKey = (artist, season, member, coll) =>
  `${artist}-${season}-${member}-${coll}`.toLowerCase().replace(/[^a-z0-9-]/g, "");

/* ---------- the newest token ID, from recent mints on the chain (Base since Dec 2026, see chains.mjs) ---------- */
export async function latestTokenId() {
  const head = Number(await rpcOn.base("eth_blockNumber", []));
  for (const span of [5_000, 50_000, 500_000]) {
    try {
      const logs = await logsWindowed("base", [TRANSFER, ZERO32], Math.max(0, head - span), head, { start: span });
      if (logs.length) return logs.reduce((m, l) => Math.max(m, Number(BigInt(l.topics[3]))), 0);
    } catch (e) { log(`  getLogs over ${span} blocks failed: ${e.message}`); }
  }
  return null;
}

/* ---------- one token's metadata ---------- */
// Unit objekts list every member and then the unit itself as "Member" (HyeRin, DaHyun, "S2 X S10"): use the
// one that appears in the objekt's name ("Cream02 S2 X S10 601A #…"), or the last one if none does
export function memberOf(m) {
  const vals = (m.attributes || []).filter(x => x.trait_type === "Member").map(x => String(x.value));
  if (vals.length <= 1) return vals[0];
  const name = String(m.name || "").replace(/\s*#\d+$/, "").toLowerCase();
  const unit = vals.find(v => /\s[x×]\s/i.test(v));   // "S2 X S10", "id6 X id7"
  if (unit) return unit;
  const named = vals.filter(v => name.includes(v.toLowerCase())).sort((x, y) => y.length - x.length)[0];
  return named || vals[vals.length - 1];
}
// → { artist, season, member, coll, cls, color, image } | null (not found) ; throws on temporary errors
export async function fetchMeta(id) {
  const r = await fetch(META_URL + id, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 404 || r.status === 400) return fetchMetaV1(id);
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  const m = await r.json();
  const a = k => (m.attributes || []).find(x => x.trait_type === k)?.value;
  const season = a("Season"), member = memberOf(m), coll = a("Collection");
  if (!season || !member || !coll) return fetchMetaV1(id);
  return { artist: a("Artist") || "", season, member, coll, cls: a("Class") || a("Type") || "", color: m.background_color || "", image: m.image || "" };
}
// COSMO's older metadata address: it sometimes has a token the newer one doesn't (yet)
const ARTIST_NAME = { triples: "tripleS", artms: "ARTMS", idntt: "idntt" };
async function fetchMetaV1(id) {
  const r = await fetch(META_V1_URL + id, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 404 || r.status === 400) return null;
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  const o = (await r.json())?.objekt;
  if (!o?.season || !o.member || !o.collectionNo) return null;
  const artist = String(o.artists?.[0] || "");
  return { artist: ARTIST_NAME[artist.toLowerCase()] || artist, season: o.season, member: o.member, coll: o.collectionNo, cls: o.class || "",
    color: o.backgroundColor || "", image: o.frontImage || o.thumbnailImage || "" };
}

/* ---------- rate-limited pool ---------- */
let nextSlot = 0;
async function slot() { // spaces requests so we never exceed RPS
  const now = Date.now(), at = Math.max(now, nextSlot);
  nextSlot = at + 1000 / RPS;
  if (at > now) await sleep(at - now);
}
async function fetchWithRetry(id) {
  for (let attempt = 0; ; attempt++) {
    await slot();
    try { return await fetchMeta(id); }
    catch (e) {
      if (attempt >= 5) return undefined; // give up for this run; retried next run
      const wait = e.status === 429 ? 10_000 * (attempt + 1) : 2_000 * (attempt + 1);
      if (e.status === 429) log(`  COSMO says slow down (429) — waiting ${wait / 1000}s`);
      await sleep(wait);
    }
  }
}
async function runBatch(ids) {
  const out = new Array(ids.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(PARALLEL, ids.length) }, async () => {
    while (i < ids.length) { const k = i++; out[k] = await fetchWithRetry(ids[k]); }
  }));
  return out;
}

/* ---------- main ---------- */
export async function crawl() {
  const t0 = Date.now(), deadline = t0 + BUDGET_MS;
  await mkdir(`${DIR}/chunks`, { recursive: true });
  const state = await readJSON(`${DIR}/state.json`, { next: 1 });
  const collections = await readJSON(`${DIR}/collections.json`, []);
  const index = new Map(collections.map((c, i) => [collectionKey(c[0], c[1], c[2], c[3]), i + 1]));
  const chunks = new Map(); // n → array, loaded lazily
  const dirty = new Set();
  let newCollections = 0;

  const chunkOf = async n => {
    if (!chunks.has(n)) chunks.set(n, await readJSON(`${DIR}/chunks/${n}.json`, new Array(CHUNK).fill(0)));
    return chunks.get(n);
  };
  const save = async () => {
    for (const n of dirty) await writeFile(`${DIR}/chunks/${n}.json`, JSON.stringify(chunks.get(n)));
    dirty.clear();
    // keep only the chunk we're still filling in memory
    for (const n of [...chunks.keys()]) if (n !== Math.floor(state.next / CHUNK)) chunks.delete(n);
    await writeFile(`${DIR}/collections.json`, JSON.stringify(collections));
    await writeFile(`${DIR}/state.json`, JSON.stringify(state, null, 1));
  };

  if (!state.unitFix) await fixUnitNames(collections, state);

  let target = null;
  try { target = await latestTokenId(); } catch (e) { log(`Couldn't read the newest token from the chain: ${e.message}`); }

  /* Late reveals: physical objekts are minted in blocks long before anyone owns them, and COSMO only gives their
     details once a copy is claimed. When the crawl passed them they were saved as unknown. Read every Base
     transfer since last time (mints and claims alike), and look up again any token behind the crawl that's
     still unknown. With an Alchemy URL among BASE_RPC_URLS this uses Alchemy's transfer list, which is much
     faster than reading logs in the small windows free endpoints allow. */
  try {
    const head = Number(await rpcOn.base("eth_blockNumber", []));
    state.lateCursor ??= await baseStartBlockNo();
    // most of the run when the crawl is caught up (little else to do), a quarter while it's behind
    const lateDeadline = t0 + BUDGET_MS * (target != null && state.next > target ? 0.6 : 0.25);
    let found = 0, checked = 0;
    // tokens that moved but COSMO had nothing for yet: asked again every run for two days
    state.latePending ||= {};
    const keep = (id, m) => {
      const key = collectionKey(m.artist, m.season, m.member, m.coll);
      let v = index.get(key);
      if (!v) { collections.push([m.artist, m.season, m.member, m.coll, m.cls, m.color, m.image]); v = collections.length; index.set(key, v); newCollections++; }
      const n = Math.floor(id / CHUNK);
      chunks.get(n)[id % CHUNK] = v; dirty.add(n); found++;
      delete state.latePending[id];
    };
    const pend = Object.keys(state.latePending).map(Number).filter(id => Date.now() - state.latePending[id] < 2 * 86400_000);
    for (const id of Object.keys(state.latePending)) if (!pend.includes(+id)) delete state.latePending[id];
    if (pend.length) {
      const still = [];
      for (const id of pend) if ((await chunkOf(Math.floor(id / CHUNK)))[id % CHUNK] === 0) still.push(id); else delete state.latePending[id];
      const metas = still.length ? await runBatch(still) : [];
      still.forEach((id, k) => { if (metas[k]) keep(id, metas[k]); });
      log(`Late reveals: ${pend.length} waiting token(s) asked again · ${still.filter((id, k) => metas[k]).length} identified`);
    }
    const alchemy = CHAINS.base.rpcs.find(u => /alchemy\.com/.test(u));
    let useAlchemy = !!alchemy;
    const movedIn = async (from, to) => {   // token numbers transferred (or minted) in these blocks
      if (useAlchemy) {
        try {
          const ids = [];
          let pageKey;
          do {
            const r = await (await fetch(alchemy, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1,
              method: "alchemy_getAssetTransfers", params: [{ fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), contractAddresses: [CHAINS.base.contract],
                category: ["erc721"], excludeZeroValue: false, maxCount: "0x3e8", ...(pageKey ? { pageKey } : {}) }] }) })).json();
            if (r.error) throw new Error(r.error.message);
            for (const t of r.result.transfers) ids.push(Number(BigInt(t.erc721TokenId ?? t.tokenId)));
            pageKey = r.result.pageKey;
          } while (pageKey);
          return ids;
        } catch (e) { log(`Alchemy transfer list unavailable (${e.message}) — reading logs instead`); useAlchemy = false; }
      }
      return (await logsWindowed("base", [TRANSFER], from, to, { start: 2000 })).filter(l => l.topics.length > 3).map(l => Number(BigInt(l.topics[3])));
    };
    // read [from, to] in windows; → the next block still to read
    const scan = async (from, to, until) => {
      while (from <= to && Date.now() < until) {
        const end = Math.min(to, from + (useAlchemy ? 19999 : 1999));
        const ids = [...new Set(await movedIn(from, end))];
        const late = [];
        for (const id of ids) {
          if (id >= state.next) continue;
          if ((await chunkOf(Math.floor(id / CHUNK)))[id % CHUNK] === 0) late.push(id);
        }
        const metas = late.length ? await runBatch(late) : [];
        // COSMO trouble with everything: try this window again next run. Only a few failing: keep going, ask for those later.
        if (metas.length && metas.every(m => m === undefined)) break;
        late.forEach((id, k) => {
          const m = metas[k]; checked++;
          if (m) keep(id, m); else state.latePending[id] ||= Date.now();   // not found yet, or COSMO failed on it
        });
        from = end + 1;
      }
      return from;
    };
    // Base makes several blocks a second, so the backlog since the move can be millions of blocks. The newest
    // blocks come first (state.lateLive keeps up with the chain from a couple of hours back), and the backlog
    // (state.lateCursor, from the move onwards) uses whatever time is left until it meets them.
    // first run: start a day back with Alchemy's fast transfer list (so today's claims are covered), 3 hours without
    if (state.lateLiveFrom == null && useAlchemy) { try { await movedIn(head - 10, head); } catch {} }
    state.lateLiveFrom ??= await blockAtOn("base", Date.now() - (useAlchemy ? 24 : 3) * 3600_000, head);
    state.lateLive ??= state.lateLiveFrom;
    state.lateLive = await scan(state.lateLive, head, lateDeadline);
    if (state.lateCursor < state.lateLiveFrom) state.lateCursor = await scan(state.lateCursor, state.lateLiveFrom - 1, lateDeadline);
    const backlog = Math.max(0, state.lateLiveFrom - state.lateCursor);
    log(`Late reveals: ${checked} unknown earlier token(s) moved since last time · ${found} identified · ` +
      `${state.lateLive > head ? "up to date" : `${(head - state.lateLive + 1).toLocaleString()} new blocks still to read`}` +
      (backlog ? ` · older backlog: ${backlog.toLocaleString()} blocks` : ""));
    if (found) await save();
  } catch (e) { log(`Couldn't check late mints: ${e.message}`); }
  log(`Crawl from #${state.next.toLocaleString()} to ${target ? "#" + target.toLocaleString() : "(unknown end — will stop at a run of missing tokens)"} · ${RPS}/s`);
  if (target && state.next > target) { log("Already up to date."); state.latest = target; await save(); return { done: 0, upToDate: true }; }

  let done = 0, missStreak = 0, lastLog = Date.now();
  while (Date.now() < deadline) {
    const end = target ? Math.min(target, state.next + BATCH - 1) : state.next + BATCH - 1;
    if (end < state.next) break;
    const ids = Array.from({ length: end - state.next + 1 }, (_, k) => state.next + k);
    const metas = await runBatch(ids);

    // stop at the first temporary failure, or at missing tokens right at the newest end (COSMO may not have them yet)
    // A missing token with newer tokens after it is a real gap (skip it). One at the very end may just not be
    // published by COSMO yet, so we stop there and try again next run.
    let lastFound = -1;
    for (let k = ids.length - 1; k >= 0; k--) if (metas[k]) { lastFound = k; break; }
    let stopAt = ids.length, stuck = 0;
    for (let k = 0; k < ids.length; k++) {
      // a token COSMO keeps failing on (error, not "not found") used to stop the crawl for good. If newer tokens
      // after it loaded fine, COSMO itself is working: skip that one token and keep asking for it later (latePending).
      if (metas[k] === undefined && k < lastFound) { state.latePending ||= {}; state.latePending[ids[k]] ||= Date.now(); metas[k] = null; stuck++; continue; }
      if (metas[k] === undefined) { stopAt = k; break; }
      if (metas[k] === null && target && ids[k] > target - 500 && k > lastFound) { stopAt = k; break; }
    }
    for (let k = 0; k < stopAt; k++) {
      const id = ids[k], m = metas[k];
      let v = 0;
      if (m) {
        const key = collectionKey(m.artist, m.season, m.member, m.coll);
        v = index.get(key);
        if (!v) { collections.push([m.artist, m.season, m.member, m.coll, m.cls, m.color, m.image]); v = collections.length; index.set(key, v); newCollections++; }
        missStreak = 0;
      } else missStreak++;
      const n = Math.floor(id / CHUNK);
      (await chunkOf(n))[id % CHUNK] = v;
      dirty.add(n);
    }
    state.next = ids[stopAt - 1] !== undefined ? ids[stopAt - 1] + 1 : state.next;
    done += stopAt;
    if (stuck) log(`  ${stuck} token(s) COSMO kept failing on were skipped for now — they're asked again each run for two days`);

    if (!target && missStreak >= 2000) { state.next -= missStreak; log("Reached a long run of missing tokens — treating that as the end."); break; }
    if (stopAt < ids.length) { log(`Stopped at #${ids[stopAt].toLocaleString()} (not available yet) — next run continues there.`); break; }
    if (target && state.next > target) break;
    if (dirty.size && (done / BATCH) % 10 === 0) await save();
    if (Date.now() - lastLog > 60_000) {
      const rate = done / ((Date.now() - t0) / 1000);
      log(`  at #${state.next.toLocaleString()} · ${rate.toFixed(1)}/s` + (target ? ` · ${((target - state.next) / rate / 3600).toFixed(1)} h of crawling left` : ""));
      lastLog = Date.now();
    }
  }
  state.latest = target || state.latest || null;
  state.updated = new Date().toISOString();
  await save();
  log(`Checked ${done.toLocaleString()} tokens · ${newCollections} new collections · ${collections.length} total · next run starts at #${state.next.toLocaleString()}`);
  return { done, newCollections };
}

/* ---------- one-off repair: unit objekts crawled before unit names were read correctly ----------
   They were filed under one of their members (e.g. "JiWoon" instead of "id6 X id7"). For each such
   collection, ask COSMO about one of its tokens again and rename the collection. Done once (state.unitFix). */
async function fixUnitNames(collections, state) {
  const suspects = collections.map((c, i) => [c, i]).filter(([c]) => /^unit$/i.test(c[4] || "") && !/\s[x×]\s/i.test(c[2] || ""));
  if (!suspects.length) { state.unitFix = 1; return; }
  log(`Checking ${suspects.length} unit collection(s) filed under a single member…`);
  const { ids } = await loadAll(DIR);
  let fixed = 0, failed = 0;
  for (const [c, i] of suspects) {
    const id = ids[i]?.[0];
    if (!id) continue;
    const m = await fetchWithRetry(id);
    if (m === undefined) { failed++; continue; }
    if (m && m.member && m.member !== c[2]) { log(`  ${c[1]} ${c[3]}: "${c[2]}" → "${m.member}"`); c[2] = m.member; fixed++; }
  }
  if (!failed) state.unitFix = 1;
  log(`  renamed ${fixed}${failed ? ` · ${failed} couldn't be checked (tried again next run)` : ""}`);
}

/* ---------- helpers for other scripts: read everything back ---------- */
export async function loadAll(dir = DIR) {
  const collections = await readJSON(`${dir}/collections.json`, []);
  const state = await readJSON(`${dir}/state.json`, { next: 1 });
  const lastChunk = Math.floor(Math.max(1, state.next - 1) / CHUNK);
  const ids = collections.map(() => []);     // collection index → token IDs
  const owner = new Uint32Array((lastChunk + 1) * CHUNK); // token ID → collection number (index+1), 0 = unknown
  for (let n = 0; n <= lastChunk; n++) {
    const arr = await readJSON(`${dir}/chunks/${n}.json`, null);
    if (!arr) continue;
    for (let k = 0; k < arr.length; k++) if (arr[k]) { ids[arr[k] - 1].push(n * CHUNK + k); owner[n * CHUNK + k] = arr[k]; }
  }
  return { collections, ids, state, owner };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  crawl().catch(e => { console.error(e); process.exit(1); });
}
