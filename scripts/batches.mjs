// Builds the "Batches" table: every block of physical Objekts (collections ending in "A") minted together,
// with the token range, serial range, collection, member and when the block was first minted.
//
// A physical batch is a block of token numbers COSMO sets aside in one go, one block per member, all the same size.
// Copies are minted into it over time, so many tokens inside can still be unreadable (not minted or revealed yet,
// or burned). The block size is worked out from each group's whole stretch (see step 3). Unreadable stretches
// outside every batch are listed as "Unknown"; a copy read there later (re-asking COSMO about tokens that move
// on Base, and spot checks) turns it into a batch of that copy's collection.
//
// Mint times: Polygon and Abstract through the Etherscan API (one lookup per batch, saved so it's only done
// once), Base by reading Base's logs. A batch whose time hasn't been found yet shows no date until it is.
//
// Output: data/batches.json
//   { updated, cols: [[artist, season, member, coll, cls, color, copies of all batches]],
//     rows: [[from, to, serialFrom (0 = unknown), col# (-1 = unknown), time, read-later copy | 0, serialTo, copies]] }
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
const N = chunkFiles.length ? (chunkFiles[chunkFiles.length - 1] + 1) * CHUNK : 0;
const vals = new Uint32Array(N);   // token → collection number (1-based in keys), 0 = unknown
for (const n of chunkFiles) { const arr = await readJSON(`${META}/chunks/${n}.json`, []); vals.set(arr.slice(0, CHUNK), n * CHUNK); }
const keys = [...keyOfIdx];         // collection number - 1 → key (extra collections found below are added)
const numOfKey = new Map(keys.map((k, i) => [k, i + 1]));
const numFor = k => { if (!numOfKey.has(k)) { keys.push(k); numOfKey.set(k, keys.length); } return numOfKey.get(k); };
// stretches of unreadable tokens (not yet minted, not revealed yet, or burned)
const gaps = [];
for (let t = 0, z = -1; t <= N; t++) {
  if (t < N && !vals[t]) { if (z < 0) z = t; continue; }
  if (z >= 0 && t - z >= UNKNOWN_MIN) gaps.push([z, t - 1]);
  z = -1;
}
log(`${gaps.length.toLocaleString()} unreadable stretches of ${UNKNOWN_MIN}+ tokens`);
// first copy of each run of one member's physical copies: the batch's mint time is read from it
const isPhysical0 = keys.map(k => isPhysical(k));
const runStarts = new Set();
{ const lastOf = new Map();
  for (let t = 0; t < N; t++) { const v = vals[t]; if (!v || !isPhysical0[v - 1]) continue; const l = lastOf.get(v); if (l == null || t - l > MAX_GAP) runStarts.add(t); lastOf.set(v, t); } }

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
const baseWant = new Set([...runStarts, ...gaps.map(g => g[0])].filter(a => absMax != null && a > absMax && state.times[a] == null));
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
const newest = N;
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

/* ---- 3. batches ---- */
// A physical batch is a block of token numbers COSMO sets aside in one go: one block per member, all the same size
// (e.g. 5 members × 2,600). Copies are minted into it over time, so inside a block many tokens can still be
// unreadable (not minted or not revealed yet, or burned), and the odd unrelated token minted at the same moment can
// sit in between. So for each group of blocks (same collection, one block per member, next to each other) the block
// size is worked out from the whole stretch: (tokens − unrelated tokens) ÷ members, preferring round sizes, and the
// blocks are laid out back to back from the start. If that can't be made to fit the readable copies, the block
// is shown from its first to its last readable copy instead.
for (const [id, k] of Object.entries(state.anchors)) if (+id < N && !vals[+id]) vals[+id] = numFor(k);   // copies read since
const physical = keys.map(k => isPhysical(k));
const meta = k => colByKey.get(k) || [];
const groupId = k => { const m = meta(k); return `${m[0]}|${m[1]}|${m[3]}`.toLowerCase(); };
// runs of one member's copies (unrelated tokens and unreadable ones in between don't break a run)
const runs = [];
for (let t = 0, cur = null; t < N; t++) {
  const v = vals[t]; if (!v || !physical[v - 1]) continue;
  if (cur && cur.v === v && t - cur.last <= MAX_GAP) { cur.last = t; cur.n++; continue; }
  runs.push(cur = { v, first: t, last: t, n: 1 });
}
// groups: neighbouring runs of the same collection number, each member once
const groups = [];
for (const r of runs) {
  const g = groups[groups.length - 1], gid = groupId(keys[r.v - 1]);
  if (g && g.gid === gid && !g.runs.some(x => x.v === r.v) && r.first - g.runs[g.runs.length - 1].last <= MAX_GAP) g.runs.push(r);
  else groups.push({ gid, runs: [r] });
}
const roundness = e => e % 100 === 0 ? 5 : e % 50 === 0 ? 4 : e % 25 === 0 ? 3 : e % 10 === 0 ? 2 : e % 5 === 0 ? 1 : 0;
const items = [];
let prevEnd = -1, fitted = 0;
for (let gi = 0; gi < groups.length; gi++) {
  const g = groups[gi], members = new Set(g.runs.map(r => r.v)), k = g.runs.length;
  const firstKnown = g.runs[0].first, lastKnown = g.runs[k - 1].last;
  const nextFirst = gi + 1 < groups.length ? groups[gi + 1].runs[0].first : N;
  let lo = firstKnown; while (lo - 1 > prevEnd && !vals[lo - 1]) lo--;
  let hi = lastKnown; while (hi + 1 < nextFirst && !vals[hi + 1]) hi++;
  const foreign = [];   // unrelated tokens inside the stretch, in order
  for (let t = lo; t <= hi; t++) if (vals[t] && !members.has(vals[t])) foreign.push(t);
  const tokenAt = (s, p) => { let t = s + p; for (const f of foreign) if (f >= s && f <= t) t++; return t; };   // p-th own token from s
  let best = null;
  if (k > 0) {
    const usable = (hi - lo + 1) - foreign.length;
    const eMax = Math.floor(usable / k);
    const eMin = Math.max(1, ...g.runs.map(r => r.last - r.first + 1 - foreign.filter(f => f > r.first && f < r.last).length));
    const cands = [];
    for (let e = eMax; e >= eMin && cands.length < 400; e--) cands.push(e);
    cands.sort((a, b) => roundness(b) - roundness(a) || b - a);
    for (const e of cands) {
      for (let s = lo; s <= firstKnown && s - lo < 200; s++) {
        if (foreign.includes(s)) continue;
        const ends = [];
        let ok = true;
        for (let i = 0; i < k && ok; i++) {
          const a = tokenAt(s, i * e), b = tokenAt(s, (i + 1) * e - 1);
          if (b > hi || g.runs[i].first < a || g.runs[i].last > b) ok = false; else ends.push([a, b]);
        }
        if (ok) { best = { e, ends }; break; }
      }
      if (best) break;
    }
  }
  if (best) {
    fitted++;
    g.runs.forEach((r, i) => items.push({ a: best.ends[i][0], b: best.ends[i][1], k: keys[r.v - 1], n: best.e, t0: r.first }));
    prevEnd = best.ends[k - 1][1];
  } else {
    g.runs.forEach(r => items.push({ a: r.first, b: r.last, k: keys[r.v - 1], n: r.last - r.first + 1 - foreign.filter(f => f > r.first && f < r.last).length, t0: r.first }));
    prevEnd = lastKnown;
  }
}
log(`${items.length.toLocaleString()} batches · ${fitted.toLocaleString()} of ${groups.length.toLocaleString()} groups laid out as equal blocks`);
// unreadable stretches outside every batch are listed as Unknown
items.sort((x, y) => x.a - y.a);
let j = 0;
for (const [a, b] of gaps) {
  while (j < items.length && items[j].b < a) j++;
  const covered = j < items.length && items[j].a <= a;
  if (!covered && !(j < items.length && items[j].a <= b)) items.push({ a, b, k: null, n: b - a + 1, t0: a });
}
items.sort((x, y) => x.a - y.a);
// serials: counted per member across their batches, in token order
const counted = new Map();
for (const it of items) if (it.k) { it.s = (counted.get(it.k) || 0) + 1; counted.set(it.k, it.s - 1 + it.n); }
for (const it of items) it.by = it.k ? Number(Object.keys(state.anchors).find(id => +id >= it.a && +id <= it.b && state.anchors[id] === it.k) || 0) : 0;
log(`${items.length.toLocaleString()} rows (${items.filter(i => !i.k).length.toLocaleString()} unknown)`);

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
  for (const { t0: a } of items) {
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
log(`Found ${found} mint times this run · ${items.filter(i => !state.times[i.t0]).length.toLocaleString()} rows still without a time`);

/* ---- 5. save ---- */
const usedKeys = [...new Set(items.map(i => i.k).filter(Boolean))];
const colIdx = new Map(usedKeys.map((k, i) => [k, i]));
await writeFile(OUT, JSON.stringify({
  updated: new Date().toISOString(),
  cols: usedKeys.map(k => [...colByKey.get(k), counted.get(k)]),   // last value: copies across all of that member's batches
  rows: items.map(i => [i.a, i.b, i.s || 0, i.k ? colIdx.get(i.k) : -1, state.times[i.t0] || 0, i.by, i.k ? i.s + i.n - 1 : 0, i.n]),
}));
await writeFile(STATE, JSON.stringify(state));
log(`Saved ${OUT}`);
