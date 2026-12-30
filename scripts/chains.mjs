// The blockchains Objekts have lived on, for the GitHub jobs.
//
//   Polygon  → until April 2025 (read separately, see polygon-spun.mjs)
//   Abstract → April 2025 until 7 Dec 2026, 10:00:43 KST
//   Base     → from then on (same token IDs). COSMO copied every objekt over to Base by minting it again to its
//              holder; that copying finished by 8 Dec 2026, 13:00 KST. Base activity before then is the copying,
//              not real sales or transfers, so anything that counts sales, buyers or transfers starts at BASE_START.
//
// Env: BASE_RPC_URLS and RPC_URLS (Abstract), comma-separated, to use your own endpoints.

export const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
export const ZERO32 = "0x" + "0".repeat(64);
export const ABSTRACT_END = Date.parse("2026-12-07T10:00:43+09:00");   // last Objekt activity on Abstract
export const BASE_START = Date.parse("2026-12-08T13:00:00+09:00");     // real Objekt activity on Base from here

export const CHAINS = {
  abstract: {
    name: "Abstract",
    contract: "0x99bb83ae9bb0c0a6be865cacf67760947f91cb70",
    rpcs: (process.env.RPC_URLS || "https://api.mainnet.abs.xyz,https://abstract.api.onfinality.io/public").split(",").map(s => s.trim()).filter(Boolean),
  },
  base: {
    name: "Base",
    contract: "0xfff1b07ea8439d571c35dd36e942c66e3f63f56c",   // the Objekt token (proxy); its code lives at 0x1aa0…05a4
    rpcs: (process.env.BASE_RPC_URLS || "https://mainnet.base.org,https://base.drpc.org,https://base.llamarpc.com,https://1rpc.io/base,https://base-rpc.publicnode.com").split(",").map(s => s.trim()).filter(Boolean),
  },
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

// JSON-RPC for one chain: throttled, retried, rotating through its endpoints.
// Errors like "too many results / range too large" are thrown straight away so the caller can shrink the range;
// any other error (e.g. a free endpoint that won't serve older blocks) moves on to the next endpoint.
// Free endpoints cap how many blocks one log search may cover (some only 50): each endpoint's cap is learned from
// its error, searches go to an endpoint that allows their size, and only when none does is the caller told to shrink.
export const logCaps = { abstract: new Map(), base: new Map() };
const capFrom = msg => { const m = String(msg).match(/(\d[\d,]*)\s*(?:-|to|–)\s*(\d[\d,]*)\s*blocks?/i) || String(msg).match(/(\d[\d,]*)\s*blocks?/i);
  return m ? Number((m[2] || m[1]).replace(/,/g, "")) : null; };
export function makeRpc(chain, gapMs = Number(process.env.RPC_GAP_MS || 250)) {
  const urls = CHAINS[chain].rpcs, caps = logCaps[chain];
  let idx = 0, last = 0, id = 1;
  return async function rpc(method, params) {
    let lastErr;
    const f = method === "eth_getLogs" ? params?.[0] || {} : null;
    const span = f ? (parseInt(f.toBlock, 16) - parseInt(f.fromBlock, 16) + 1) || Infinity : 0;
    const fits = u => !span || !caps.has(u) || caps.get(u) >= span;
    for (let attempt = 0; attempt < Math.max(5, urls.length + 1); attempt++) {
      if (span && !urls.some(fits)) { const e = new Error(`log search too big for every endpoint (max ${Math.max(...urls.map(u => caps.get(u) || 0))} blocks)`); e.fatal = true; throw e; }
      for (let k = 0; k < urls.length && !fits(urls[idx]); k++) idx = (idx + 1) % urls.length;
      const wait = last + gapMs - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      try {
        const r = await fetch(urls[idx], { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: id++, method, params }), signal: AbortSignal.timeout(45_000) });
        if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        if (j.error) {
          const msg = j.error.message || "RPC error", cap = span && /block|range/i.test(msg) ? capFrom(msg) : null;
          if (cap != null && cap < span) { caps.set(urls[idx], cap); throw new Error(msg); }   // another endpoint may take it
          if (span && /archive|personal token|api key|not supported|unauthori[sz]ed|forbidden/i.test(msg)) { caps.set(urls[idx], 0); throw new Error(msg); }
          const e = new Error(msg);
          if (/range|too many|limit|exceed|results/i.test(e.message)) { e.fatal = true; throw e; }   // caller shrinks
          throw e;
        }
        return j.result;
      } catch (e) {
        if (e.fatal) throw e;
        lastErr = e;
        idx = (idx + 1) % urls.length;
        await sleep(800 * 2 ** attempt);
      }
    }
    throw lastErr;
  };
}
export const rpcOn = { abstract: makeRpc("abstract"), base: makeRpc("base") };

// first block at or after a moment in time (binary search over block timestamps, cached)
const times = { abstract: new Map(), base: new Map() };
export async function blockTimeOn(chain, n) {
  const m = times[chain];
  if (!m.has(n)) m.set(n, Number((await rpcOn[chain]("eth_getBlockByNumber", ["0x" + n.toString(16), false])).timestamp) * 1000);
  return m.get(n);
}
export async function blockAtOn(chain, ms, latest) {
  latest ??= Number(await rpcOn[chain]("eth_blockNumber", []));
  if (ms > await blockTimeOn(chain, latest)) return latest + 1;   // in the future
  let lo = 0, hi = latest;
  // start the search near the answer (Base ≈ 2 s blocks) to save lookups
  const tLatest = await blockTimeOn(chain, latest), guess = latest - Math.floor((tLatest - ms) / 2000);
  if (guess > 0 && guess < latest) {
    const step = 200_000;
    let a = Math.max(0, guess - step), b = Math.min(latest, guess + step);
    if (await blockTimeOn(chain, a) <= ms && await blockTimeOn(chain, b) >= ms) { lo = a; hi = b; }
  }
  while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (await blockTimeOn(chain, mid) >= ms) hi = mid; else lo = mid + 1; }
  return lo;
}
// which chain(s) a time range falls on: [{ chain, from, to }] (ms; the migration gap belongs to neither)
export function chainSpans(from, to) {
  const out = [];
  if (from < ABSTRACT_END + 1000) out.push({ chain: "abstract", from, to: Math.min(to, ABSTRACT_END + 1000) });
  if (to > BASE_START) out.push({ chain: "base", from: Math.max(from, BASE_START), to });
  return out.filter(s => s.to > s.from);
}

// getLogs over a block range on one chain, in windows that grow while the node allows and shrink when it refuses
// Transfer logs through Alchemy's transfer list (alchemy_getAssetTransfers): thousands of blocks per request, where
// Alchemy's free plan only allows eth_getLogs over 10 blocks. Used for Transfer / mint searches when one of the
// endpoints is an Alchemy URL; returns logs in the usual shape (topics, blockNumber, transactionHash, logIndex).
const alchemyOff = {};
const pad = h => "0x" + String(h).replace(/^0x/, "").toLowerCase().padStart(64, "0");
// One bad reply (cut off, empty, busy) is tried again, then the range is halved; only when that keeps happening, or
// Alchemy says it doesn't offer this, is the slow way used for the rest of the run.
const alchemyFails = {};
const tooLate = until => { if (Date.now() > until) throw Object.assign(new Error("out of time"), { late: true }); };
async function alchemyLogs(chain, topics, from, to, until = Infinity) {
  const url = CHAINS[chain].rpcs.find(u => /alchemy\.com/.test(u));
  if (!url || alchemyOff[chain] || topics[0] !== TRANSFER || topics.length > 2 || (topics[1] && topics[1] !== ZERO32)) return null;
  const out = [];
  let pageKey;
  try {
    do {
      const body = { jsonrpc: "2.0", id: 1, method: "alchemy_getAssetTransfers", params: [{ fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16),
        contractAddresses: [CHAINS[chain].contract], category: ["erc721"], excludeZeroValue: false, maxCount: "0x3e8",
        ...(topics[1] === ZERO32 ? { fromAddress: "0x0000000000000000000000000000000000000000" } : {}), ...(pageKey ? { pageKey } : {}) }] };
      let j;
      for (let attempt = 0; ; attempt++) {
        tooLate(until);
        try {
          const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
          const text = await r.text();
          try { j = JSON.parse(text); } catch { throw new Error(`cut-off reply, HTTP ${r.status}, ${text.length} characters`); }
        } catch (e) { j = { error: { message: e.message, passing: true } }; }
        if (!j.error || attempt >= 4 || !(j.error.passing || /rate|limit|capacity|429|timeout|internal|unavailable/i.test(j.error.message || ""))) break;
        await sleep(1000 * (attempt + 1));
      }
      if (j.error) throw Object.assign(new Error(j.error.message), { passing: j.error.passing });
      for (const t of j.result.transfers) {
        const li = Number(String(t.uniqueId || "").split(":log:")[1] ?? 0);
        out.push({ topics: [TRANSFER, pad(t.from), pad(t.to), pad(t.erc721TokenId ?? t.tokenId)], blockNumber: t.blockNum, transactionHash: t.hash, logIndex: "0x" + li.toString(16) });
      }
      pageKey = j.result.pageKey;
    } while (pageKey);
    alchemyFails[chain] = 0;
    return out;
  } catch (e) {
    if (e.late) throw e;
    if (e.passing && (alchemyFails[chain] = (alchemyFails[chain] || 0) + 1) < 6) {
      if (to - from < 50) return null;   // just this small stretch the slow way
      console.log(`Alchemy had trouble with ${chain} blocks ${from}–${to} (${e.message}) — trying smaller pieces`);
      const mid = Math.floor((from + to) / 2), a = await alchemyLogs(chain, topics, from, mid, until), b = a && await alchemyLogs(chain, topics, mid + 1, to, until);
      return b && [...a, ...b];
    }
    console.log(`Alchemy transfer list unavailable on ${chain} (${e.message}) — reading logs instead`);
    alchemyOff[chain] = true;
    return null;
  }
}
export async function logsWindowed(chain, topics, from, to, { start = 100_000, max = 2_000_000, until = Infinity } = {}) {   // until: give up (throws) after this time
  const fast = await alchemyLogs(chain, topics, from, to, until);
  if (fast) return fast;
  const rpc = rpcOn[chain], address = CHAINS[chain].contract, out = [];
  let size = start;
  for (let a = from; a <= to; ) {
    const b = Math.min(to, a + size - 1);
    tooLate(until);
    try {
      const logs = await rpc("eth_getLogs", [{ address, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16), topics }]);
      out.push(...logs); a = b + 1;
      const known = CHAINS[chain].rpcs.every(u => logCaps[chain].has(u)) ? Math.max(1, ...logCaps[chain].values()) : Infinity;
      if (logs.length < 1000 && size < max) size = Math.min(size * 2, known);
    } catch (e) {
      if (size <= 1) throw e;
      const best = Math.max(0, ...logCaps[chain].values());
      size = Math.max(1, best && best < size ? best : Math.floor(size / 4));   // straight to the biggest size an endpoint takes
    }
  }
  return out;
}

// The highest token ID made on Abstract. Every ID up to it was migrated to Base; anything higher was first minted on Base.
let absMax;
export async function abstractMaxTokenId() {
  if (absMax !== undefined) return absMax;
  const head = Number(await rpcOn.abstract("eth_blockNumber", []));
  const end = Math.min(head, await blockAtOn("abstract", ABSTRACT_END + 60_000, head));
  for (const span of [20_000, 200_000, 2_000_000]) {
    try {
      const logs = await logsWindowed("abstract", [TRANSFER, ZERO32], Math.max(0, end - span), end, { start: span });
      if (logs.length) return (absMax = logs.reduce((m, l) => (BigInt(l.topics[3]) > m ? BigInt(l.topics[3]) : m), 0n));
    } catch {}
  }
  throw new Error("Couldn't find the last token made on Abstract");
}
// first block of real Base activity (cached)
let baseStartBlock;
export async function baseStartBlockNo() { return baseStartBlock ??= await blockAtOn("base", BASE_START); }
