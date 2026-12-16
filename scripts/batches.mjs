// Builds the "Batches" table: every block of physical Objekts (collections ending in "A") minted together,
// with the token range, serial range, collection, member and when the block was first minted.
//
// The token → collection map comes from the crawl (data/meta). Tokens the crawl couldn't read (mostly burned
// ones) are bridged when the same collection carries on after them, so a batch keeps its full range.
// Mint times: Polygon and Abstract through the Etherscan API (one lookup per batch, saved so it's only done
// once), Base by reading Base's mint logs. A batch whose time hasn't been found yet shows no date until it is.
//
// Output: data/batches.json   { updated, cols: [[artist, season, member, coll, cls, color]], rows: [[from, to, serialFrom, coll#, time]] }
// State:  data/batches-state.json   { times: { firstTokenId: unixSeconds | 0 (not found) }, polyEnd, absEnd, baseCursor }
import { readFile, writeFile, readdir } from "node:fs/promises";
import { CHAINS, TRANSFER, ZERO32, rpcOn, logsWindowed, baseStartBlockNo, abstractMaxTokenId } from "./chains.mjs";

const META = process.env.META_DIR || "data/meta";
const OUT = process.env.BATCH_FILE || "data/batches.json";
const STATE = process.env.BATCH_STATE || "data/batches-state.json";
const KEY = process.env.ETHERSCAN_KEY;
const BUDGET_MS = Number(process.env.TIME_BUDGET_MIN || 10) * 60_000;
const CHUNK = 10_000;
const MAX_GAP = 200;   // a longer stretch of unreadable tokens is treated as a separate (unknown) block
const POLY_CONTRACT = "0xa4b37be40f7b231ee9574c4b16b7ddb7eacdc99b";
const started = Date.now();
const outOfTime = (margin = 30_000) => Date.now() - started > BUDGET_MS - margin;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const readJSON = async (f, d) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return d; } };

/* ---- 1. batches from the crawl ---- */
const cols = await readJSON(`${META}/collections.json`, []);
const physical = cols.map(c => /a$/i.test(String(c[3])));
const chunkFiles = (await readdir(`${META}/chunks`)).map(f => Number(f.replace(".json", ""))).filter(Number.isFinite).sort((a, b) => a - b);
const runs = [];   // [from, to, collection# (1-based)]
let cur = 0, start = 0, last = -1;
const close = () => { if (cur && physical[cur - 1]) runs.push([start, last, cur]); };
for (const n of chunkFiles) {
  const arr = await readJSON(`${META}/chunks/${n}.json`, []);
  for (let j = 0; j < arr.length; j++) {
    const v = arr[j]; if (!v) continue;          // unreadable token: bridged if the same collection carries on
    const t = n * CHUNK + j;
    if (v !== cur || t - last - 1 > MAX_GAP) { close(); cur = v; start = t; }
    last = t;
  }
}
close();
// serials: counted per collection in token order
const seen = new Map(), copies = new Map();
const rows = runs.map(([a, b, c]) => {
  const s = (seen.get(c) || 0) + 1; seen.set(c, s - 1 + (b - a + 1));
  return [a, b, s, c];
});
for (const [c, n] of seen) copies.set(c, n);
log(`${rows.length.toLocaleString()} physical batches in ${copies.size.toLocaleString()} collections`);

/* ---- 2. when each batch was minted ---- */
const state = await readJSON(STATE, { times: {} });
state.times ||= {};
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
const failed = {};   // chains whose lookups errored this run
const absMax = await abstractMaxTokenId().catch(() => null);
if (KEY) {
  for (const [a] of rows) {
    if (outOfTime(3 * 60_000)) break;
    if (state.times[a] != null) continue;
    if (absMax != null && a > absMax) continue;   // first minted on Base: read below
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

// Base: read Base's mint logs from where we stopped, and note the time of any batch's first token
const baseWant = new Set(rows.map(r => r[0]).filter(a => absMax != null && a > absMax && state.times[a] == null));
if (baseWant.size && !outOfTime(2 * 60_000)) {
  try {
    const head = Number(await rpcOn.base("eth_blockNumber", []));
    state.baseCursor ??= await baseStartBlockNo();
    const blockTime = new Map();
    while (state.baseCursor <= head && baseWant.size && !outOfTime(60_000)) {
      const to = Math.min(head, state.baseCursor + 4999);
      const logs = await logsWindowed("base", [TRANSFER, ZERO32], state.baseCursor, to, { start: 5000 });
      for (const l of logs) {
        const id = Number(BigInt(l.topics[3]));
        if (!baseWant.has(id)) continue;
        const bn = Number(l.blockNumber);
        if (!blockTime.has(bn)) blockTime.set(bn, Number((await rpcOn.base("eth_getBlockByNumber", [l.blockNumber, false])).timestamp));
        state.times[id] = blockTime.get(bn); baseWant.delete(id); found++;
      }
      state.baseCursor = to + 1;
    }
  } catch (e) { log(`Couldn't read Base mints: ${e.message}`); }
}
const missing = rows.filter(r => !state.times[r[0]]).length;
log(`Found ${found} mint times this run · ${missing.toLocaleString()} batches still without a time`);

/* ---- 3. save ---- */
const usedCols = [...new Set(rows.map(r => r[3]))].sort((a, b) => a - b);
const colIdx = new Map(usedCols.map((c, i) => [c, i]));
await writeFile(OUT, JSON.stringify({
  updated: new Date().toISOString(),
  cols: usedCols.map(c => { const x = cols[c - 1]; return [x[0], x[1], x[2], x[3], x[4], x[5], copies.get(c)]; }),
  rows: rows.map(([a, b, s, c]) => [a, b, s, colIdx.get(c), state.times[a] || 0]),
}));
await writeFile(STATE, JSON.stringify(state));
log(`Saved ${OUT}`);
