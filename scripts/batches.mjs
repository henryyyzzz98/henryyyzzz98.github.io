// Builds the "Batches" table: every block of physical Objekts (collections ending in "A") minted together,
// with the token range, serial range, collection, member and when the block was first minted.
//
// The token → collection map comes from the crawl (data/meta). Tokens the crawl couldn't read (burned, or not
// revealed by COSMO yet) are bridged when the same collection carries on after them. A long stretch of them
// with no known collection around it is listed as an "Unknown" batch. As soon as any one copy in an Unknown
// stretch can be read, the whole stretch is shown as that copy's collection (marked as worked out from it).
// Copies are found by re-asking COSMO about tokens that move on Base, and by checking a few sample tokens.
//
// Mint times: Polygon and Abstract through the Etherscan API (one lookup per batch, saved so it's only done
// once), Base by reading Base's logs. A batch whose time hasn't been found yet shows no date until it is.
//
// Output: data/batches.json
//   { updated, cols: [[artist, season, member, coll, cls, color, copies]],
//     rows: [[from, to, serialFrom (0 = unknown), col# (-1 = unknown), time, anchorTokenId (worked out from) | 0, serialTo, [from1, to1, from2, to2…] when minted in several parts | 0]] }
//   One row per collection (per member): its first token to its last, serials 1 to the number of copies.
// State:  data/batches-state.json  { times, polyEnd, baseCursor, anchors: { id: key }, extraCols: { key: [...] }, sampled: { from: ms } }
import { readFile, writeFile, readdir } from "node:fs/promises";
import { CHAINS, TRANSFER, ZERO32, rpcOn, logsWindowed, baseStartBlockNo, abstractMaxTokenId } from "./chains.mjs";
import { fetchMeta, collectionKey } from "./crawl-meta.mjs";

const META = process.env.META_DIR || "data/meta";
const OUT = process.env.BATCH_FILE || "data/batches.json";
const STATE = process.env.BATCH_STATE || "data/batches-state.json";
const KEY = process.env.ETHERSCAN_KEY;
const BUDGET_MS = Number(process.env.TIME_BUDGET_MIN || 10) * 60_000;
const CHUNK = 10_000;
const MAX_GAP = 2000;       // a longer stretch of unreadable tokens between copies of one collection is not bridged
const UNKNOWN_MIN = 100;    // unreadable stretches at least this long are listed as Unknown batches
const RECENT = 300_000;     // Unknown stretches among the newest this many tokens are sampled every run, older ones weekly
const POLY_CONTRACT = "0xa4b37be40f7b231ee9574c4b16b7ddb7eacdc99b";
const started = Date.now();
const outOfTime = (margin = 30_000) => Date.now() - started > BUDGET_MS - margin;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const readJSON = async (f, d) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return d; } };

const state = await readJSON(STATE, {});
state.times ||= {}; state.anchors ||= {}; state.extraCols ||= {}; state.sampled ||= {};

/* ---- 1. the crawl's token → collection map ---- */
const crawlCols = await readJSON(`${META}/collections.json`, []);
const colByKey = new Map();   // key → [artist, season, member, coll, cls, color]
const keyOfIdx = crawlCols.map(c => { const k = collectionKey(c[0], c[1], c[2], c[3]); colByKey.set(k, c.slice(0, 6)); return k; });
for (const [k, c] of Object.entries(state.extraCols)) if (!colByKey.has(k)) colByKey.set(k, c);
const isPhysical = k => /a$/i.test(String(colByKey.get(k)?.[3] || ""));

const chunkFiles = (await readdir(`${META}/chunks`)).map(f => Number(f.replace(".json", ""))).filter(Number.isFinite).sort((a, b) => a - b);
const runs = [], unknowns = [];   // runs: [from, to, key] · unknowns: [from, to]
let cur = null, start = 0, last = -1, zStart = null;
const close = () => { if (cur && isPhysical(cur)) runs.push([start, last, cur]); };
for (const n of chunkFiles) {
  const arr = await readJSON(`${META}/chunks/${n}.json`, []);
  for (let j = 0; j < arr.length; j++) {
    const v = arr[j], t = n * CHUNK + j;
    if (!v) { if (zStart == null) zStart = t; continue; }
    if (zStart != null) { if (t - zStart >= UNKNOWN_MIN) unknowns.push([zStart, t - 1]); zStart = null; }
    const k = keyOfIdx[v - 1];
    if (k !== cur || t - last - 1 > MAX_GAP) { close(); cur = k; start = t; }
    last = t;
  }
}
close();
// an unreadable stretch inside a bridged batch belongs to that batch
const inRun = ([a, b]) => { let lo = 0, hi = runs.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (runs[m][1] < a) lo = m + 1; else if (runs[m][0] > b) hi = m - 1; else return runs[m][0] < a && runs[m][1] > b; }
  return false; };
const gaps = unknowns.filter(u => !inRun(u));
log(`${runs.length.toLocaleString()} physical batches · ${gaps.length.toLocaleString()} unknown stretches of ${UNKNOWN_MIN}+ tokens`);

/* ---- 2. find a readable copy in the Unknown stretches ---- */
const gapOf = id => { let lo = 0, hi = gaps.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (gaps[m][1] < id) lo = m + 1; else if (gaps[m][0] > id) hi = m - 1; else return gaps[m]; }
  return null; };
const anchored = g => Object.keys(state.anchors).some(id => +id >= g[0] && +id <= g[1]);
let cosmoSlot = 0;
async function readCopy(id) {   // ask COSMO about one token; note it if it can be read now
  for (let attempt = 0; attempt < 3; attempt++) {
    const at = Math.max(Date.now(), cosmoSlot); cosmoSlot = at + 60; if (at > Date.now()) await sleep(at - Date.now());
    try {
      const m = await fetchMeta(id);
      if (!m) return false;
      const k = collectionKey(m.artist, m.season, m.member, m.coll);
      if (!colByKey.has(k)) { const c = [m.artist, m.season, m.member, m.coll, m.cls, m.color]; colByKey.set(k, c); state.extraCols[k] = c; }
      state.anchors[id] = k;
      return true;
    } catch (e) { await sleep(e.status === 429 ? 5000 : 1000); }
  }
  return false;
}

// Base logs since last time: mint times for new batches, and any copy from an Unknown stretch that moved
const absMax = await abstractMaxTokenId().catch(() => null);
const baseWant = new Set(runs.map(r => r[0]).concat(gaps.map(g => g[0])).filter(a => absMax != null && a > absMax && state.times[a] == null));
const moved = new Set();
try {
  const head = Number(await rpcOn.base("eth_blockNumber", []));
  state.baseCursor ??= await baseStartBlockNo();
  const blockTime = new Map();
  while (state.baseCursor <= head && !outOfTime(BUDGET_MS * 0.6)) {
    const to = Math.min(head, state.baseCursor + 1999);
    const logs = await logsWindowed("base", [TRANSFER], state.baseCursor, to, { start: 2000 });
    for (const l of logs) {
      if (l.topics.length < 4) continue;
      const id = Number(BigInt(l.topics[3]));
      if (gapOf(id) && !state.anchors[id]) moved.add(id);
      if (l.topics[1] === ZERO32 && baseWant.has(id)) {
        const bn = Number(l.blockNumber);
        if (!blockTime.has(bn)) blockTime.set(bn, Number((await rpcOn.base("eth_getBlockByNumber", [l.blockNumber, false])).timestamp));
        state.times[id] = blockTime.get(bn); baseWant.delete(id);
      }
    }
    state.baseCursor = to + 1;
  }
} catch (e) { log(`Couldn't read Base logs: ${e.message}`); }
let newAnchors = 0;
for (const id of moved) { if (outOfTime(BUDGET_MS * 0.5)) break; if (!anchored(gapOf(id)) && await readCopy(id)) newAnchors++; }
// samples: first, middle and last token of each Unknown stretch without a known copy (recent ones every run, older weekly)
const newest = runs.length ? runs[runs.length - 1][1] : 0;
for (const g of [...gaps].reverse()) {
  if (outOfTime(BUDGET_MS * 0.45)) break;
  if (anchored(g)) continue;
  const due = g[1] > newest - RECENT ? 0 : 7 * 86400_000;
  if (Date.now() - (state.sampled[g[0]] || 0) < due) continue;
  state.sampled[g[0]] = Date.now();
  for (const id of [g[0], Math.floor((g[0] + g[1]) / 2), g[1]]) if (await readCopy(id)) { newAnchors++; break; }
}
for (const k of Object.keys(state.sampled)) if (!gaps.some(g => String(g[0]) === k)) delete state.sampled[k];
log(`Unknown stretches: ${moved.size} moved copies checked · ${newAnchors} newly identified`);

/* ---- 3. rows: batches + Unknown stretches (named after a known copy when there is one) ---- */
const items = runs.map(([a, b, k]) => ({ a, b, k, by: 0 }));
for (const g of gaps) {
  const ids = Object.keys(state.anchors).map(Number).filter(id => id >= g[0] && id <= g[1]).sort((x, y) => x - y);
  if (!ids.length) { items.push({ a: g[0], b: g[1], k: null, by: 0 }); continue; }
  // one known copy names the whole stretch; copies of different collections split it halfway between them
  let from = g[0];
  ids.forEach((id, i) => {
    const k = state.anchors[id];
    if (i + 1 < ids.length && state.anchors[ids[i + 1]] === k) return;
    const to = i + 1 < ids.length ? Math.floor((id + ids[i + 1]) / 2) : g[1];
    items.push({ a: from, b: to, k, by: id }); from = to + 1;
  });
}
// one row per collection (per member): from its first token to its last, every copy counted
const counted = new Map(), merged = new Map();
for (const it of items) {
  if (!it.k) continue;
  counted.set(it.k, (counted.get(it.k) || 0) + (it.b - it.a + 1));
  const m = merged.get(it.k);
  if (!m) merged.set(it.k, { ...it, parts: [[it.a, it.b]] });
  else { m.a = Math.min(m.a, it.a); m.b = Math.max(m.b, it.b); m.by ||= it.by; m.parts.push([it.a, it.b]); }
}
items.splice(0, items.length, ...merged.values(), ...items.filter(i => !i.k));
items.sort((x, y) => x.a - y.a);
for (const it of items) if (it.k) it.s = 1;
log(`${items.length.toLocaleString()} rows (${items.filter(i => !i.k).length.toLocaleString()} unknown, ${items.filter(i => i.by).length} worked out from one copy)`);

/* ---- 4. when each batch was minted ---- */
async function etherscanMint(chainid, contract, id) {   // → unix seconds, 0 if there's no mint, throws if the API fails
  const u = new URL("https://api.etherscan.io/v2/api");
  Object.entries({ chainid, module: "logs", action: "getLogs", address: contract, fromBlock: "0", toBlock: "latest",
    topic0: TRANSFER, topic1: ZERO32, topic3: "0x" + BigInt(id).toString(16).padStart(64, "0"),
    topic0_1_opr: "and", topic1_3_opr: "and", topic0_3_opr: "and", page: "1", offset: "1", apikey: KEY })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  for (let attempt = 0; ; attempt++) {
    await sleep(220);   // free plan: 5 calls a second
    try {
      const j = await (await fetch(u)).json();
      if (j.status === "1" && j.result?.length) return parseInt(j.result[0].timeStamp, 16);
      if (/no records/i.test(j.message || "") || (Array.isArray(j.result) && !j.result.length)) return 0;
      const why = typeof j.result === "string" ? j.result : j.message || "Etherscan error";
      if (attempt < 5 && /rate limit|timeout|busy|temporar|max calls/i.test(why)) { await sleep(1500 * (attempt + 1)); continue; }
      throw new Error(why);
    } catch (e) {
      if (attempt >= 5 || /not supported|upgrade|plan|invalid api/i.test(e.message)) throw e;
      await sleep(2000 * (attempt + 1));
    }
  }
}
let found = 0;
const failed = {};
if (KEY) {
  for (const { a } of items) {
    if (outOfTime(60_000)) break;
    if (state.times[a] != null) continue;
    if (absMax != null && a > absMax) continue;   // first minted on Base: read above
    let t = 0, chain = "polygon";
    try {
      if (state.polyEnd == null || a <= state.polyEnd) {
        t = await etherscanMint("137", POLY_CONTRACT, a);
        if (!t) state.polyEnd = a - 1;   // token numbers only go up, so Polygon ended before this one
      }
      if (!t) { chain = "abstract"; if (failed.abstract) continue; t = await etherscanMint("2741", CHAINS.abstract.contract, a); }
      state.times[a] = t; if (t) found++;
    } catch (e) {
      log(`Etherscan lookup on ${chain} for #${a} failed: ${e.message}`);
      failed[chain] = true;
      if (chain === "polygon") break;
    }
  }
} else log("No ETHERSCAN_KEY: skipping Polygon/Abstract times");
log(`Found ${found} mint times this run · ${items.filter(i => !state.times[i.a]).length.toLocaleString()} rows still without a time`);

/* ---- 5. save ---- */
const usedKeys = [...new Set(items.map(i => i.k).filter(Boolean))];
const colIdx = new Map(usedKeys.map((k, i) => [k, i]));
await writeFile(OUT, JSON.stringify({
  updated: new Date().toISOString(),
  cols: usedKeys.map(k => [...colByKey.get(k), counted.get(k)]),
  rows: items.map(i => [i.a, i.b, i.s || 0, i.k ? colIdx.get(i.k) : -1, state.times[i.a] || 0, i.by, i.k ? counted.get(i.k) : 0, i.parts?.length > 1 ? i.parts.flat() : 0]),
}));
await writeFile(STATE, JSON.stringify(state));
log(`Saved ${OUT}`);
