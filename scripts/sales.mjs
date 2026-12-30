// Sales counter — run by GitHub Actions (.github/workflows/sales.yml) every 30 minutes.
//
// Counts how many copies were sold (minted) during each member's sale window:
//  • tripleS First Class, per season and edition (1st 101Z–108Z · 2nd 109Z–116Z · 3rd 117Z–120Z),
//    with the season's Premier objekts that came with them as the bonus column;
//  • any other sale added on the website ("custom" sales): any artist, season and list of collections,
//    with an optional bonus collection (e.g. 402Z).
// Sale times (a start and an end per member; no end = 24 hours) come from sales-config.json, which the
// website's Sales tab saves (as admin). Nothing minted outside a member's window is counted (figures lock).
// A bonus copy counts when it came with a sale copy: same wallet, same transaction or within a minute.
//
// Buyers = different wallets that got at least one sale copy, per member and for the whole sale (a wallet that
// bought from several members counts once in the sale's total).
// Median = the copies the middle buyer got, per member and for the whole sale (all her or his copies added up).
//
// Writes data/sales.json for the website, and data/sales-state.json to remember work between runs.
// How: every copy minted since the first sale started is read from the chain, and COSMO's metadata says
// which season/member/collection it is, so brand-new copies count straight away (no OpenSea needed).
// Env: RPC_URLS, TIME_BUDGET_MIN.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rpcOn, blockAtOn, blockTimeOn, chainSpans, CHAINS, TRANSFER, ZERO32, BASE_START, logsWindowed } from "./chains.mjs";
import { fetchMeta } from "./crawl-meta.mjs";

export const EDITIONS = {
  1: { name: "1st edition", colls: range(101, 108) },
  2: { name: "2nd edition", colls: range(109, 116) },
  3: { name: "3rd edition", colls: range(117, 120) },
};
const WINDOW_MS = 24 * 3600_000;

const CONFIG_FILE = process.env.SALES_CONFIG || "sales-config.json";
const OUT_FILE = process.env.OUT_FILE || "data/sales.json";
const STATE_FILE = process.env.STATE_FILE || "data/sales-state.json";
const BUDGET_MS = Number(process.env.TIME_BUDGET_MIN || 25) * 60_000;
const startedAt = Date.now();
const outOfTime = (margin = 0) => Date.now() - startedAt > BUDGET_MS - margin;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const topicOf = id => "0x" + BigInt(id).toString(16).padStart(64, "0");
const addrTopic = a => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
function range(a, b) { const out = []; for (let n = a; n <= b; n++) out.push(n + "Z"); return out; }
async function readJSON(f, fallback) { try { return JSON.parse(await readFile(f, "utf8")); } catch { return fallback; } }
const before = (a, b) => a.block < b.block || (a.block === b.block && a.li < b.li);   // chain order

/* ---------- what each new copy is (season, member, collection, class), from COSMO's metadata ---------- */
const META_RPS = Number(process.env.COSMO_RPS || 15), META_PARALLEL = 6;
let nextSlot = 0;
async function slot() { const now = Date.now(), at = Math.max(now, nextSlot); nextSlot = at + 1000 / META_RPS; if (at > now) await sleep(at - now); }
async function metaWithRetry(id) {
  for (let attempt = 0; ; attempt++) {
    await slot();
    try { return await fetchMeta(id); }
    catch (e) { if (attempt >= 4) return undefined; await sleep((e.status === 429 ? 8000 : 1500) * (attempt + 1)); }
  }
}
async function metaMany(ids) {   // → Map id → meta | null (not an objekt) | undefined (couldn't fetch this time)
  const out = new Map(); let i = 0;
  await Promise.all(Array.from({ length: META_PARALLEL }, async () => { while (i < ids.length) { const id = ids[i++]; out.set(id, await metaWithRetry(id)); } }));
  return out;
}

/* ---------- every sale to count, from sales-config.json ---------- */
// a window is "2026-11-01T10:00:00Z" (24 hours from then) or { start, end }
export function windowOf(v) {
  const start = Date.parse(typeof v === "string" ? v : v?.start);
  if (!Number.isFinite(start)) return null;
  const e = typeof v === "object" && v?.end ? Date.parse(v.end) : NaN;
  return { start, end: Number.isFinite(e) && e > start ? e : start + WINDOW_MS };
}
const lc = x => String(x ?? "").trim().toLowerCase();
export function saleDefs(config) {
  const defs = [];
  for (const [sName, sConf] of Object.entries(config?.seasons || {}))
    for (const [ed, def] of Object.entries(EDITIONS))
      defs.push({ id: `${sName}#${ed}`, kind: "fc", sName, ed, name: def.name, artist: "tripleS", season: sName, colls: def.colls,
        cls: "first", bonusCls: "premier", bonusColls: [], windows: sConf.windows?.[ed] || {} });
  for (const [id, c] of Object.entries(config?.custom || {})) {
    const colls = (c.colls || []).map(x => String(x).trim().toUpperCase()).filter(Boolean);
    if (!c.artist || !c.season || !colls.length) continue;
    defs.push({ id: `c:${id}`, kind: "custom", cid: id, name: c.name || id, artist: c.artist, season: c.season, colls,
      cls: null, bonusCls: null, bonusColls: (c.bonus || []).map(x => String(x).trim().toUpperCase()).filter(Boolean), windows: c.windows || {} });
  }
  return defs;
}
const isMain = (d, r) => lc(r.a) === lc(d.artist) && lc(r.s) === lc(d.season) && d.colls.includes(r.c) && (!d.cls || lc(r.k) === d.cls);
const isBonus = (d, r) => lc(r.a) === lc(d.artist) && lc(r.s) === lc(d.season) && ((d.bonusCls && lc(r.k) === d.bonusCls) || d.bonusColls.includes(r.c));

/* ---------- read new mints from the chain and keep the copies any sale needs ---------- */
// sales: the parts of sales still being counted on one chain (with b0/b1 block ranges and a key); st.cur[key] =
// first block not yet checked for it, so a sale added later with an earlier start gets its own blocks read.
// Objekts moved from Abstract to Base in Dec 2026, so a sale's window can have a part on each (see chains.mjs).
async function scanMints(st, sales, toBlock, chain) {
  const rpc = rpcOn[chain], CONTRACT = CHAINS[chain].contract;
  const memberSets = new Map(sales.map(x => [x, new Set(Object.keys(x.def.windows).map(lc))]));
  const wanted = r => sales.some(x => isBonus(x.def, r) || (isMain(x.def, r) && memberSets.get(x).has(lc(r.m))));
  let step = 2000, seen = 0, kept = 0;
  const keep = (id, mint, m) => {
    if (!m) return;
    const r = { ...mint, a: m.artist, s: m.season, m: m.member, c: String(m.coll).toUpperCase(), k: m.cls || "" };
    if (wanted(r)) { st.mints[id] = r; kept++; }
  };
  // copies whose metadata couldn't be fetched last time get another go first
  const retry = Object.keys(st.retry || {}).filter(id => (st.retry[id].ch || "abstract") === chain);
  if (retry.length) {
    const metas = await metaMany(retry);
    for (const id of retry) {
      const m = metas.get(id), r = st.retry[id];
      if (m === undefined) continue;
      if (m === null && (r.tries = (r.tries || 0) + 1) < 6) continue;   // COSMO may not know a brand-new copy yet: ask again next run
      const { tries, ...mint } = r; keep(id, mint, m); delete st.retry[id];
    }
  }
  const cur = x => Math.max(st.cur[x.key] ?? x.b0, x.b0);
  for (;;) {
    const open = sales.filter(x => cur(x) < Math.min(x.b1, toBlock + 1));
    if (!open.length || outOfTime(4 * 60_000)) break;
    const a = Math.min(...open.map(cur)), b = Math.min(toBlock, a + step - 1);
    let logs;
    // logsWindowed uses Alchemy's transfer list when there's an Alchemy URL, otherwise shrinks to what the endpoints take
    try { logs = await logsWindowed(chain, [TRANSFER, ZERO32], a, b, { start: step }); }
    catch (e) { if (step > 50) { step = Math.floor(step / 2); continue; } throw e; }
    const mints = logs.map(l => [BigInt(l.topics[3]).toString(), { ch: chain, to: "0x" + l.topics[2].slice(26), block: Number(l.blockNumber), li: Number(l.logIndex), tx: l.transactionHash }])
      .filter(([id]) => !st.mints[id] && !st.retry?.[id]);   // already found: no need to ask COSMO again
    const metas = await metaMany(mints.map(x => x[0]));
    for (const [id, mint] of mints) {
      const m = metas.get(id);
      // undefined = couldn't ask COSMO; null = COSMO says "not found", which can happen for a few moments
      // right after a mint during a rush. Either way, ask again on the next runs rather than dropping the copy.
      if (m === undefined || m === null) (st.retry ||= {})[id] = mint; else keep(id, mint, m);
    }
    for (const x of open) if (cur(x) >= a && cur(x) <= b + 1) st.cur[x.key] = b + 1;
    seen += mints.length;
    if (logs.length < 300 && step < 50000) step *= 2;   // quiet stretch: take bigger steps
  }
  log(`  ${CHAINS[chain].name}: checked ${seen.toLocaleString()} new mints, kept ${kept} for the sales being counted`);
}

/* ---------- buyers: the different wallets behind a member's sale ---------- */
// Finished sales keep their wallets in the state (st.buyers[sale key]), shortened to 12 characters each and joined,
// so the whole sale's total can still be worked out after the copies themselves are dropped. After a "|" come the
// copies each of them bought, in the same order ("<wallets>|3,1,12"), which the median needs. Sales saved before
// that was added have no "|" and are read from the chain once more (fillBuyers).
const W = 12, shortWallet = a => a.slice(2, 2 + W).toLowerCase();
const addCopy = (wallets, to, n = 1) => wallets.set(to, (wallets.get(to) || 0) + n);
export const packWallets = map => { const all = [...map].sort((a, b) => a[0] < b[0] ? -1 : 1); return all.map(x => x[0]).join("") + "|" + all.map(x => x[1]).join(","); };
export const unpackWallets = str => {   // → Map wallet → copies (null when they weren't saved)
  const [w, n] = str.split("|"), counts = n ? n.split(",").map(Number) : [];
  return new Map((w.match(new RegExp(`.{${W}}`, "g")) || []).map((x, i) => [x, n == null ? null : counts[i]]));
};
const hasCopies = str => str != null && str.includes("|");
export function medianCopies(wallets) {   // the middle buyer's copies; null while they aren't known for everyone
  const n = [...wallets.values()].sort((a, b) => a - b), mid = n.length >> 1;
  if (!n.length || n.some(x => x == null)) return null;
  return n.length % 2 ? n[mid] : (n[mid - 1] + n[mid]) / 2;
}
// spread = how many buyers got 1 copy, 2 copies… ([[1, 210], [2, 95], …]); the website uses it to work the median
// out again when the admin adds buyers the counter missed
const buyerStats = wallets => {
  const median = medianCopies(wallets);
  if (median == null) return { buyers: wallets.size };
  const by = new Map(); for (const n of wallets.values()) by.set(n, (by.get(n) || 0) + 1);
  return { buyers: wallets.size, median, spread: [...by].sort((a, b) => a[0] - b[0]) };
};

// Sales that finished before buyers were counted: their mints are read from the chain once more. The crawler's own
// files say what each copy is, so COSMO is only asked about the odd copy the crawler doesn't know.
async function fillBuyers(st, need, soldOf, until) {
  if (!need.length) return;
  const dir = process.env.CRAWL_DIR || OUT_FILE.replace(/[^/]+$/, "") + "meta";
  const colls = await readJSON(`${dir}/collections.json`, null);
  if (!colls) { log("  buyers of past sales: the crawler's files aren't here — skipped"); return; }
  const chunks = new Map();
  const whatIs = async id => {
    const n = Math.floor(id / 10000);
    if (!chunks.has(n)) { if (chunks.size > 60) chunks.clear(); chunks.set(n, await readJSON(`${dir}/chunks/${n}.json`, [])); }
    const c = colls[(chunks.get(n)[id % 10000] || 0) - 1];
    return c ? { a: c[0], s: c[1], m: c[2], c: String(c[3]).toUpperCase(), k: c[4] || "" } : null;
  };
  log(`Counting the buyers of ${need.length} finished sale(s)`);
  const work = new Map(need.map(x => [x, { wallets: new Map(), copies: 0, left: new Set(x.parts) }]));
  let asked = 0, stored = 0;
  for (const ch of ["abstract", "base"]) {
    const parts = need.flatMap(x => x.parts.filter(q => q.ch === ch).map(q => ({ x, q }))).sort((a, b) => a.q.b0 - b.q.b0);
    if (!parts.length) continue;
    const step = ch === "base" ? 40_000 : 10_000, end = Math.max(...parts.map(p => p.q.b1));
    for (let a = parts[0].q.b0; a < end; ) {
      if (Date.now() > until) { log("  out of time — the rest next run"); return; }
      const on = parts.filter(p => p.q.b1 > a);
      if (Math.min(...on.map(p => p.q.b0)) > a) { a = Math.min(...on.map(p => p.q.b0)); continue; }   // a gap between sales
      const b = Math.min(end - 1, a + step - 1);
      for (const l of await logsWindowed(ch, [TRANSFER, ZERO32], a, b, { start: 2000 })) {
        const block = Number(l.blockNumber), here = on.filter(p => block >= p.q.b0 && block < p.q.b1);
        if (!here.length) continue;
        const id = Number(BigInt(l.topics[3]));
        let m = await whatIs(id);
        if (!m && asked < 300) { asked++; const f = await metaWithRetry(id); if (f) m = { a: f.artist, s: f.season, m: f.member, c: String(f.coll).toUpperCase(), k: f.cls || "" }; }
        if (!m) continue;
        for (const { x } of here) if (isMain(x.def, m) && lc(m.m) === lc(x.member)) { const w = work.get(x); addCopy(w.wallets, shortWallet("0x" + l.topics[2].slice(26))); w.copies++; }
      }
      a = b + 1;
      for (const { x, q } of on) {
        const w = work.get(x);
        if (q.b1 > a || !w.left.delete(q) || w.left.size) continue;
        // this member's window has been read completely: the copies should match what was counted at the time
        const sold = soldOf(x), off = Math.abs(w.copies - sold), tries = ((st.buyerTries ||= {})[x.key] = (st.buyerTries[x.key] || 0) + 1);
        if (off) log(`  ${x.def.name} ${x.member}: found ${w.copies} copies, ${sold} were counted at the time`);
        if (off > Math.max(5, sold * 0.01) && tries < 3) continue;   // too different: try again next run (3 times at most)
        st.buyers[x.key] = packWallets(w.wallets); delete st.buyerTries[x.key]; stored++;
      }
    }
  }
  log(`  buyers saved for ${stored} sale(s)`);
}

/* ---------- bonus objekts (Premier, or the sale's bonus collection) that came with a sale copy ---------- */
// A bonus copy counts for a member's sale when it went to the same wallet as one of her sale copies, in the same
// transaction or within PREMIER_SECONDS of it, inside the sale window. Her own sale is preferred when a wallet
// bought from several. Bonus copies minted on their own (e.g. spin prizes) aren't counted.
const PREMIER_SECONDS = Number(process.env.PREMIER_SECONDS || 60);
const chOf = r => r.ch || "abstract";
const inPart = (x, r) => x.parts.some(q => q.ch === chOf(r) && r.block >= q.b0 && r.block < q.b1);
function attributeBonus(st, counted, secPerBlock) {
  if (!counted.length) return;
  const near = ch => Math.max(1, Math.round(PREMIER_SECONDS / (secPerBlock[ch] || 1)));
  for (const p of Object.values(st.mints)) {
    let best = null;
    const n = near(chOf(p));
    for (const x of counted) {
      if (!isBonus(x.def, p) || !inPart(x, p)) continue;   // locked to the window
      const sameMember = lc(x.member) === lc(p.m);
      for (const s of x.saleMints) {
        if (s === p || s.to !== p.to || chOf(s) !== chOf(p)) continue;
        const gap = s.tx === p.tx ? 0 : Math.abs(s.block - p.block);
        if (s.tx !== p.tx && gap > n) continue;
        // best: same transaction and same member; then same transaction; then same member nearby; then nearest
        const score = (s.tx === p.tx ? 0 : 2 * (n + 1)) + (sameMember ? 0 : n + 1) + gap;
        if (!best || score < best.score) best = { x, score };
      }
    }
    if (!best) continue;
    const row = best.x.row;
    row.premier++; row.premierColl[p.c] = (row.premierColl[p.c] || 0) + 1;
  }
}

/* ---------- earlier versions kept a separate state per season: move it over (nothing is re-read) ---------- */
const STATE_VERSION = 6;
function migrate(old) {
  if (old?.v === STATE_VERSION) return old;
  if (old?.v === 5) {   // v5 read Base at the wrong address (the contract's code, not the token): read Base again
    for (const k of Object.keys(old.cur || {})) if (k.endsWith("@base")) delete old.cur[k];
    for (const k of Object.keys(old.final || {})) {   // sales that reach into Base time are counted again, all of their window
      const end = Number(k.split("|")[3]);
      if (end > BASE_START) { delete old.final[k]; for (const c of Object.keys(old.cur || {})) if (c.startsWith(k + "@")) delete old.cur[c]; }
    }
    old.v = STATE_VERSION;
    log("Base will be read again (corrected contract address)");
    return old;
  }
  if (old?.v === 4) {   // before Base: everything was on Abstract
    for (const r of Object.values(old.mints || {})) r.ch ||= "abstract";
    for (const r of Object.values(old.retry || {})) r.ch ||= "abstract";
    old.cur = Object.fromEntries(Object.entries(old.cur || {}).map(([k, v]) => [`${k}@abstract`, v]));
    old.blocks = Object.fromEntries(Object.entries(old.blocks || {}).map(([k, v]) => [`abstract|${k}`, v]));
    old.v = 5;
    log("State moved to the Abstract + Base format");
    return migrate(old);
  }
  const st = { v: 4, mints: {}, retry: {}, final: {}, blocks: {}, cur: {} };
  for (const [sName, o] of Object.entries(old || {})) {
    if (!o || typeof o !== "object" || !o.mints) continue;
    for (const [id, r] of Object.entries(o.mints)) st.mints[id] = { ...r, a: "tripleS", s: sName, k: "First" };
    for (const [id, r] of Object.entries(o.prem || {})) st.mints[id] = { ...r, a: "tripleS", s: sName, k: "Premier" };
    Object.assign(st.retry, o.retry || {}); Object.assign(st.blocks, o.blocks || {});
    if (o.v !== 3) continue;   // older than that: let it count again
    for (const k of Object.keys(o.final || {})) {
      const [ed, member, start] = k.split("|"), s0 = Number(start);
      st.final[`${sName}#${ed}|${member}|${s0}|${s0 + WINDOW_MS}`] = true;
    }
    if (o.scanned != null) st.cur[`season:${sName}`] = o.scanned;   // applied to this season's sales below
  }
  log("State moved to the new format");
  return migrate(st);
}

export async function main() {
  const config = await readJSON(CONFIG_FILE, null);
  const defs = saleDefs(config).filter(d => Object.keys(d.windows).length);
  await mkdir(OUT_FILE.replace(/\/[^/]+$/, "") || ".", { recursive: true });
  if (!defs.length && !config?.current) { log("No sales set up yet (sales-config.json) — nothing to do."); return; }
  const st = migrate(await readJSON(STATE_FILE, {}));
  const prevOut = await readJSON(OUT_FILE, null);
  const now = Date.now();
  const latest = {}, latestTime = {};
  const head = async ch => {
    if (latest[ch] == null) { latest[ch] = Number(await rpcOn[ch]("eth_blockNumber", [])); latestTime[ch] = await blockTimeOn(ch, latest[ch]); }
    return latest[ch];
  };
  // "live" by the newest chain's clock (Base), so a sale only ends once the chain has passed its end time
  let chainNow = now;
  try { await head("base"); chainNow = latestTime.base; } catch (e) { log(`Couldn't reach Base: ${e.message}`); }

  // every member's sale
  const sales = [];
  for (const def of defs) for (const [member, v] of Object.entries(def.windows)) {
    const w = windowOf(v); if (!w) continue;
    const key = `${def.id}|${member}|${w.start}|${w.end}`;
    if (def.kind === "fc" && st.cur[`season:${def.sName}`] != null && st.cur[`${key}@abstract`] == null) st.cur[`${key}@abstract`] = st.cur[`season:${def.sName}`];
    sales.push({ def, member, ...w, key, status: now < w.start ? "upcoming" : chainNow < w.end ? "live" : "ended" });
  }
  for (const k of Object.keys(st.cur)) if (k.startsWith("season:")) delete st.cur[k];
  const oldRow = x => {
    const list = x.def.kind === "fc" ? prevOut?.data?.[x.def.sName]?.editions?.[x.def.ed]?.members : prevOut?.custom?.[x.def.cid]?.members;
    return list?.find(m => m.member === x.member && Date.parse(m.start) === x.start && Date.parse(m.end) === x.end);
  };
  const started = sales.filter(x => x.status !== "upcoming");
  for (const x of started) if (st.final[x.key] && !oldRow(x)) {   // lost its figures: count again
    delete st.final[x.key]; for (const k of Object.keys(st.cur)) if (k.startsWith(x.key + "@")) delete st.cur[k];
  }
  const active = started.filter(x => !st.final[x.key]);
  let scanErr = null;
  if (started.length) {
    log(`${active.length} sale(s) to count`);
    try {
      // each sale's window, split by chain: [{ ch, b0, b1, key }]
      for (const x of started) {
        x.parts = [];
        for (const sp of chainSpans(x.start, x.end)) {
          if (sp.from > now) continue;
          const L = await head(sp.chain);
          const b0 = st.blocks[`${sp.chain}|${new Date(sp.from).toISOString()}`] ??= await blockAtOn(sp.chain, sp.from, L);
          const closed = latestTime[sp.chain] >= sp.to;
          const b1 = closed ? (st.blocks[`${sp.chain}|${new Date(sp.to).toISOString()}`] ??= await blockAtOn(sp.chain, sp.to, L)) : L + 1;
          x.parts.push({ ch: sp.chain, b0, b1, key: `${x.key}@${sp.chain}`, def: x.def, x });
        }
      }
      const retryOn = ch => Object.values(st.retry || {}).some(r => (r.ch || "abstract") === ch);
      for (const ch of ["abstract", "base"]) {
        const parts = active.flatMap(x => x.parts.filter(q => q.ch === ch));
        if (parts.length || retryOn(ch)) await scanMints(st, parts, await head(ch), ch);
      }
    } catch (e) { scanErr = e.message; log(`  scan failed: ${e.message}`); }
  }

  // buyers of sales that finished before buyers (or their copies) were counted (briefly while a sale is live, so its counts aren't held up)
  st.buyers ||= {};
  for (const k of [...Object.keys(st.buyers), ...Object.keys(st.buyerTries || {})]) if (!sales.some(x => x.key === k)) { delete st.buyers[k]; delete st.buyerTries?.[k]; }
  try {
    const need = started.filter(x => st.final[x.key] && !hasCopies(st.buyers[x.key]) && x.parts?.length);
    await fillBuyers(st, need, x => oldRow(x)?.sold || 0, Math.min(startedAt + BUDGET_MS - 4 * 60_000, sales.some(x => x.status === "live") ? Date.now() + 3 * 60_000 : Infinity));
  } catch (e) { log(`  couldn't count the buyers of past sales this time: ${e.message}`); }

  // rows
  const counted = [];
  for (const x of sales) {
    const row = { member: x.member, start: new Date(x.start).toISOString(), end: new Date(x.end).toISOString(), status: x.status, sold: 0, perColl: {} };
    const old = oldRow(x);
    if (x.status === "upcoming") { x.row = row; continue; }
    if (st.final[x.key] && old) { const { stale, error, ...keepOld } = old; x.row = { ...keepOld, status: "ended" };
      if (st.buyers[x.key] != null) { x.wallets = unpackWallets(st.buyers[x.key]); Object.assign(x.row, buyerStats(x.wallets)); }
      continue; }
    if (!x.parts) { x.row = { ...(old || row), status: x.status, stale: true, ...(scanErr ? { error: scanErr } : {}) }; continue; }
    // this member's sale copies minted inside her window (on whichever chain)
    const inWindow = Object.values(st.mints).filter(m => isMain(x.def, m) && lc(m.m) === lc(x.member) && inPart(x, m));
    for (const mint of inWindow) { (row.perColl[mint.c] ||= { sold: 0 }).sold++; row.sold++; }
    x.wallets = new Map(); for (const m of inWindow) addCopy(x.wallets, shortWallet(m.to)); Object.assign(row, buyerStats(x.wallets));
    x.saleMints = inWindow; row.premier = 0; row.premierColl = {};
    const waiting = Object.values(st.retry || {}).some(r => inPart(x, r));
    const coveredAll = x.parts.every(q => (st.cur[q.key] ?? 0) >= Math.min(q.b1, latest[q.ch] + 1))
      && chainSpans(x.start, x.end).every(sp => sp.from > now || x.parts.some(q => q.ch === sp.chain));
    row.checked = coveredAll && !waiting;
    if (!row.checked) row.stale = true;
    if (scanErr) row.error = scanErr;
    if (x.status === "ended" && row.checked) { st.final[x.key] = true; st.buyers[x.key] = packWallets(x.wallets); }
    x.row = row; counted.push(x);
  }
  // seconds per block on each chain, from the windows (for "within a minute" in blocks)
  const secPerBlock = {};
  for (const ch of ["abstract", "base"]) {
    let blocks = 0, secs = 0;
    for (const x of counted) for (const q of x.parts.filter(q => q.ch === ch)) {
      const sp = chainSpans(x.start, x.end).find(v => v.chain === ch); if (!sp) continue;
      const b = Math.min(q.b1, latest[ch] ?? q.b1) - q.b0, t = (Math.min(sp.to, latestTime[ch] ?? sp.to) - sp.from) / 1000;
      if (b > 0 && t > 0) { blocks += b; secs += t; }
    }
    secPerBlock[ch] = blocks ? secs / blocks : ch === "base" ? 2 : 1;
  }
  attributeBonus(st, counted, secPerBlock);

  const out = { updated: new Date().toISOString(), chainTime: new Date(chainNow).toISOString(), current: config?.current || null,
    seasons: Object.keys(config?.seasons || {}), data: {}, custom: {} };
  // different wallets across the whole sale; left out until every started member's wallets are known
  const allBuyers = (def, prev) => {
    const list = sales.filter(x => x.def.id === def.id && x.status !== "upcoming");
    if (!list.length) return {};
    if (list.some(x => !x.wallets)) return prev?.buyers != null ? { buyers: prev.buyers, ...(prev.median != null ? { median: prev.median } : {}), ...(prev.spread ? { spread: prev.spread } : {}) } : {};
    const all = new Map();   // someone who bought from several members: their copies added up
    for (const x of list) for (const [w, n] of x.wallets) all.set(w, n == null || all.get(w) === null ? null : (all.get(w) || 0) + n);
    return buyerStats(all);
  };
  const sum = (rows, f) => rows.reduce((a, m) => a + (m[f] || 0), 0);
  for (const def of saleDefs(config)) {
    const rows = sales.filter(x => x.def.id === def.id).map(x => x.row);
    if (def.kind === "fc") {
      const sd = out.data[def.sName] ||= { editions: {} };
      sd.editions[def.ed] = { name: def.name, colls: def.colls, members: rows, sold: sum(rows, "sold"), premier: sum(rows, "premier"),
        ...allBuyers(def, prevOut?.data?.[def.sName]?.editions?.[def.ed]) };
    } else {
      out.custom[def.cid] = { name: def.name, artist: def.artist, season: def.season, colls: def.colls, bonus: def.bonusColls,
        members: rows, sold: sum(rows, "sold"), premier: sum(rows, "premier"), ...allBuyers(def, prevOut?.custom?.[def.cid]) };
    }
  }
  // copies no sale still needs are dropped
  const open = sales.filter(x => x.status !== "upcoming" && !st.final[x.key]);
  const upcoming = sales.some(x => x.status === "upcoming");
  if (!open.length && !upcoming) { st.mints = {}; st.cur = Object.fromEntries(Object.entries(st.cur).filter(([k]) => sales.some(x => k.startsWith(x.key + "@")))); }
  await writeFile(STATE_FILE, JSON.stringify(st));
  // nothing new (e.g. no sale on): leave the file alone so the site isn't republished for nothing
  const live = sales.some(x => x.status === "live");
  const same = prevOut && JSON.stringify(prevOut.data) === JSON.stringify(out.data) && JSON.stringify(prevOut.custom || {}) === JSON.stringify(out.custom)
    && prevOut.current === out.current && JSON.stringify(prevOut.seasons) === JSON.stringify(out.seasons) && !live;
  if (same) { log("No change"); return; }
  await writeFile(OUT_FILE, JSON.stringify(out));
  log(`Saved ${OUT_FILE}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1); });
