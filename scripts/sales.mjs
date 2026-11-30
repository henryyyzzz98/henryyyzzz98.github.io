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
// Writes data/sales.json for the website, and data/sales-state.json to remember work between runs.
// How: every copy minted since the first sale started is read from the chain, and COSMO's metadata says
// which season/member/collection it is, so brand-new copies count straight away (no OpenSea needed).
// Env: RPC_URLS, TIME_BUDGET_MIN.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rpc } from "./contest.mjs";
import { fetchMeta } from "./crawl-meta.mjs";

const CONTRACT = "0x99bb83ae9bb0c0a6be865cacf67760947f91cb70";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const ZERO32 = "0x" + "0".repeat(64);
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
const started = Date.now();
const outOfTime = (margin = 0) => Date.now() - started > BUDGET_MS - margin;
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

/* ---------- block number at a moment in time (first block at or after it) ---------- */
const blockTimes = new Map();
async function blockTime(n) {
  if (!blockTimes.has(n)) blockTimes.set(n, Number((await rpc("eth_getBlockByNumber", ["0x" + n.toString(16), false])).timestamp) * 1000);
  return blockTimes.get(n);
}
export async function blockAt(ms, latest) {
  if (ms > await blockTime(latest)) return latest + 1;   // in the future
  let lo = 0, hi = latest;
  while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (await blockTime(mid) >= ms) hi = mid; else lo = mid + 1; }
  return lo;
}

/* ---------- getLogs over a block range, splitting the range if the node refuses ---------- */
async function logsInRange(topics, from, to) {
  const out = [];
  const stack = [[from, to]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (a > b) continue;
    try {
      out.push(...await rpc("eth_getLogs", [{ address: CONTRACT, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16), topics }]));
    } catch (e) {
      if (b - a < 1) throw e;
      const m = Math.floor((a + b) / 2); stack.push([m + 1, b], [a, m]);
    }
  }
  return out.map(l => ({ block: Number(l.blockNumber), li: Number(l.logIndex), tx: l.transactionHash,
    from: "0x" + l.topics[1].slice(26), to: "0x" + l.topics[2].slice(26), id: BigInt(l.topics[3]).toString() }));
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
// sales: the sales still being counted (with b0/b1 block ranges and a key); st.cur[key] = first block
// not yet checked for that sale, so a sale added later with an earlier start gets its own blocks read.
async function scanMints(st, sales, toBlock) {
  const memberSets = new Map(sales.map(x => [x, new Set(Object.keys(x.def.windows).map(lc))]));
  const wanted = r => sales.some(x => isBonus(x.def, r) || (isMain(x.def, r) && memberSets.get(x).has(lc(r.m))));
  let step = 2000, seen = 0, kept = 0;
  const keep = (id, mint, m) => {
    if (!m) return;
    const r = { ...mint, a: m.artist, s: m.season, m: m.member, c: String(m.coll).toUpperCase(), k: m.cls || "" };
    if (wanted(r)) { st.mints[id] = r; kept++; }
  };
  // copies whose metadata couldn't be fetched last time get another go first
  const retry = Object.keys(st.retry || {});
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
    try { logs = await rpc("eth_getLogs", [{ address: CONTRACT, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16), topics: [TRANSFER, ZERO32] }]); }
    catch (e) { if (step > 50) { step = Math.floor(step / 2); continue; } throw e; }
    const mints = logs.map(l => [BigInt(l.topics[3]).toString(), { to: "0x" + l.topics[2].slice(26), block: Number(l.blockNumber), li: Number(l.logIndex), tx: l.transactionHash }])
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
    if (logs.length < 300 && step < 20000) step *= 2;   // quiet stretch: take bigger steps
  }
  log(`  checked ${seen.toLocaleString()} new mints, kept ${kept} for the sales being counted`);
}

/* ---------- bonus objekts (Premier, or the sale's bonus collection) that came with a sale copy ---------- */
// A bonus copy counts for a member's sale when it went to the same wallet as one of her sale copies, in the same
// transaction or within PREMIER_SECONDS of it, inside the sale window. Her own sale is preferred when a wallet
// bought from several. Bonus copies minted on their own (e.g. spin prizes) aren't counted.
const PREMIER_SECONDS = Number(process.env.PREMIER_SECONDS || 60);
function attributeBonus(st, counted, latest, latestTime) {
  if (!counted.length) return;
  const spans = counted.map(x => ({ blocks: Math.min(x.b1, latest) - x.b0, secs: (Math.min(x.end, latestTime) - x.start) / 1000 })).filter(v => v.blocks > 0 && v.secs > 0);
  const secPerBlock = spans.length ? spans.reduce((a, v) => a + v.secs, 0) / spans.reduce((a, v) => a + v.blocks, 0) : 1;
  const near = Math.max(1, Math.round(PREMIER_SECONDS / secPerBlock));
  for (const p of Object.values(st.mints)) {
    let best = null;
    for (const x of counted) {
      if (!isBonus(x.def, p) || p.block < x.b0 || p.block >= x.b1) continue;   // locked to the window
      const sameMember = lc(x.member) === lc(p.m);
      for (const s of x.saleMints) {
        if (s === p || s.to !== p.to) continue;
        const gap = s.tx === p.tx ? 0 : Math.abs(s.block - p.block);
        if (s.tx !== p.tx && gap > near) continue;
        // best: same transaction and same member; then same transaction; then same member nearby; then nearest
        const score = (s.tx === p.tx ? 0 : 2 * (near + 1)) + (sameMember ? 0 : near + 1) + gap;
        if (!best || score < best.score) best = { x, score };
      }
    }
    if (!best) continue;
    const row = best.x.row;
    row.premier++; row.premierColl[p.c] = (row.premierColl[p.c] || 0) + 1;
  }
}

/* ---------- earlier versions kept a separate state per season: move it over (nothing is re-read) ---------- */
const STATE_VERSION = 4;
function migrate(old) {
  if (old?.v === STATE_VERSION) return old;
  const st = { v: STATE_VERSION, mints: {}, retry: {}, final: {}, blocks: {}, cur: {} };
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
  return st;
}

export async function main() {
  const config = await readJSON(CONFIG_FILE, null);
  const defs = saleDefs(config).filter(d => Object.keys(d.windows).length);
  await mkdir(OUT_FILE.replace(/\/[^/]+$/, "") || ".", { recursive: true });
  if (!defs.length && !config?.current) { log("No sales set up yet (sales-config.json) — nothing to do."); return; }
  const st = migrate(await readJSON(STATE_FILE, {}));
  const prevOut = await readJSON(OUT_FILE, null);
  const now = Date.now();
  const latest = Number(await rpc("eth_blockNumber", []));
  const latestTime = await blockTime(latest);

  // every member's sale, with its block range
  const sales = [];
  for (const def of defs) for (const [member, v] of Object.entries(def.windows)) {
    const w = windowOf(v); if (!w) continue;
    const key = `${def.id}|${member}|${w.start}|${w.end}`;
    if (def.kind === "fc" && st.cur[`season:${def.sName}`] != null && st.cur[key] == null) st.cur[key] = st.cur[`season:${def.sName}`];
    sales.push({ def, member, ...w, key, status: now < w.start ? "upcoming" : latestTime < w.end ? "live" : "ended" });
  }
  for (const k of Object.keys(st.cur)) if (k.startsWith("season:")) delete st.cur[k];
  const oldRow = x => {
    const list = x.def.kind === "fc" ? prevOut?.data?.[x.def.sName]?.editions?.[x.def.ed]?.members : prevOut?.custom?.[x.def.cid]?.members;
    return list?.find(m => m.member === x.member && Date.parse(m.start) === x.start && Date.parse(m.end) === x.end);
  };
  const started = sales.filter(x => x.status !== "upcoming");
  for (const x of started) if (st.final[x.key] && !oldRow(x)) { delete st.final[x.key]; delete st.cur[x.key]; }   // lost its figures: count again
  const active = started.filter(x => !st.final[x.key]);
  let scanErr = null;
  if (started.length) {
    log(`${active.length} sale(s) to count`);
    try {
      for (const x of started) {
        x.b0 = st.blocks[new Date(x.start).toISOString()] ??= await blockAt(x.start, latest);
        x.b1 = x.status === "ended" ? (st.blocks[new Date(x.end).toISOString()] ??= await blockAt(x.end, latest)) : latest + 1;
      }
      if (active.length || Object.keys(st.retry || {}).length) await scanMints(st, active, latest);
    } catch (e) { scanErr = e.message; log(`  scan failed: ${e.message}`); }
  }

  // rows
  const counted = [];
  for (const x of sales) {
    const row = { member: x.member, start: new Date(x.start).toISOString(), end: new Date(x.end).toISOString(), status: x.status, sold: 0, perColl: {} };
    const old = oldRow(x);
    if (x.status === "upcoming") { x.row = row; continue; }
    if (st.final[x.key] && old) { const { stale, error, ...keepOld } = old; x.row = { ...keepOld, status: "ended" }; continue; }
    if (x.b0 == null) { x.row = { ...(old || row), status: x.status, stale: true, ...(scanErr ? { error: scanErr } : {}) }; continue; }
    // this member's sale copies minted inside her window
    const inWindow = Object.values(st.mints).filter(m => isMain(x.def, m) && lc(m.m) === lc(x.member) && m.block >= x.b0 && m.block < x.b1);
    for (const mint of inWindow) { (row.perColl[mint.c] ||= { sold: 0 }).sold++; row.sold++; }
    x.saleMints = inWindow; row.premier = 0; row.premierColl = {};
    const waiting = Object.values(st.retry || {}).some(r => r.block >= x.b0 && r.block < x.b1);
    row.checked = (st.cur[x.key] ?? 0) >= Math.min(x.b1, latest + 1) && !waiting;
    if (!row.checked) row.stale = true;
    if (scanErr) row.error = scanErr;
    if (x.status === "ended" && row.checked) st.final[x.key] = true;
    x.row = row; counted.push(x);
  }
  attributeBonus(st, counted, latest, latestTime);

  const out = { updated: new Date().toISOString(), chainTime: new Date(latestTime).toISOString(), current: config?.current || null,
    seasons: Object.keys(config?.seasons || {}), data: {}, custom: {} };
  const sum = (rows, f) => rows.reduce((a, m) => a + (m[f] || 0), 0);
  for (const def of saleDefs(config)) {
    const rows = sales.filter(x => x.def.id === def.id).map(x => x.row);
    if (def.kind === "fc") {
      const sd = out.data[def.sName] ||= { editions: {} };
      sd.editions[def.ed] = { name: def.name, colls: def.colls, members: rows, sold: sum(rows, "sold"), premier: sum(rows, "premier") };
    } else {
      out.custom[def.cid] = { name: def.name, artist: def.artist, season: def.season, colls: def.colls, bonus: def.bonusColls,
        members: rows, sold: sum(rows, "sold"), premier: sum(rows, "premier") };
    }
  }
  // copies no sale still needs are dropped
  const open = sales.filter(x => x.status !== "upcoming" && !st.final[x.key]);
  const upcoming = sales.some(x => x.status === "upcoming");
  if (!open.length && !upcoming) { st.mints = {}; st.cur = Object.fromEntries(Object.entries(st.cur).filter(([k]) => sales.some(x => x.key === k))); }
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
