// KPOP Fansign Tracker — automatic feed from organizers' X accounts.
// Each run: searches X for new fansign posts from the accounts listed in kpopfs.json (xWatch),
// has Claude read each one, and puts the results in kpopfs-inbox.json for the admin to approve on kpopfs.html.
// Nothing is published by this script; only the admin's Approve adds an event to kpopfs.json.
//
// Needs (GitHub secrets): X_BEARER_TOKEN, ANTHROPIC_API_KEY.  GITHUB_TOKEN + GITHUB_REPOSITORY come from Actions.
// Optional: MAX_READS (most posts to pay for in one run, default 200), FIRST_DAYS (how far back the very first run looks, default 2).

const X = process.env.X_BEARER_TOKEN, AK = process.env.ANTHROPIC_API_KEY, GH = process.env.GITHUB_TOKEN, REPO = process.env.GITHUB_REPOSITORY;
const BRANCH = process.env.BRANCH || "main";
const MAX_READS = Number(process.env.MAX_READS || 200), FIRST_DAYS = Number(process.env.FIRST_DAYS || 2);
const CHEAP = process.env.CHEAP_MODEL || "claude-haiku-5-5", FULL = process.env.FULL_MODEL || "claude-sonnet-5-5";
const DATA = "kpopfs.json", INBOX = "kpopfs-inbox.json";
const KEYWORDS = ["팬사인회", "팬싸인회", "팬사인", "팬싸", "대면팬싸", "영통팬싸", "영통", "영상통화", "사인회", "fansign", "\"video call\""];
const MAX_Q = 512; // X search query length limit

const die = m => { console.error("✖ " + m); process.exit(1); };
if (!X) die("Missing the X_BEARER_TOKEN secret.");
if (!AK) die("Missing the ANTHROPIC_API_KEY secret.");
if (!GH || !REPO) die("Missing GITHUB_TOKEN / GITHUB_REPOSITORY (run this from GitHub Actions).");

/* ---------- GitHub contents API (read, then save with the same sha so nothing newer is overwritten) ---------- */
async function gh(path, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, { ...opts,
    headers: { Authorization: `Bearer ${GH}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", ...(opts.headers || {}) } });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}
async function readFile(path) {
  const r = await gh(`/contents/${path}?ref=${BRANCH}`);
  if (r.status === 404) return { data: null, sha: null };
  if (!r.ok) throw new Error(`GitHub ${r.status} reading ${path}: ${r.j.message || ""}`);
  return { data: JSON.parse(Buffer.from(r.j.content, "base64").toString("utf8")), sha: r.j.sha };
}
async function saveFile(path, message, mutate) {
  for (let i = 0; i < 5; i++) {
    const { data, sha } = await readFile(path);
    const d = data || {};
    if (mutate(d) === false) return false; // nothing to change
    const put = await gh(`/contents/${path}`, { method: "PUT", body: JSON.stringify({ branch: BRANCH, message,
      content: Buffer.from(JSON.stringify(d, null, 1) + "\n").toString("base64"), ...(sha ? { sha } : {}) }) });
    if (put.ok) return true;
    if (put.status !== 409 && put.status !== 422) throw new Error(`GitHub ${put.status} saving ${path}: ${put.j.message || ""}`);
    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error(`GitHub kept refusing to save ${path}.`);
}

/* ---------- X ---------- */
const big = s => BigInt(s || 0);
const idTime = id => Number((big(id) >> 22n) + 1288834974657n); // when a post id was made (ms)
const quote = t => /^[\p{L}\p{N}_]+$/u.test(t) ? t : `"${t.replace(/"/g, "")}"`;
function buildQueries(handles, artistTerms) {
  const tail = ` (${KEYWORDS.join(" OR ")}) has:images -is:retweet -is:reply`;
  let artists = artistTerms.length ? ` (${artistTerms.map(quote).join(" OR ")})` : "";
  if (artists.length > 220) artists = ""; // too many artists to fit — the Claude check filters them instead
  const room = MAX_Q - tail.length - artists.length - 2, out = [];
  let cur = [];
  for (const h of handles) {
    const next = [...cur, `from:${h}`].join(" OR ");
    if (cur.length && next.length > room) { out.push(cur); cur = []; }
    cur.push(`from:${h}`);
  }
  if (cur.length) out.push(cur);
  return out.map(c => `(${c.join(" OR ")})${artists}${tail}`);
}
async function search(query, sinceId, startTime, budget) {
  const posts = [], users = new Map(), media = new Map();
  let next = null, newest = null;
  do {
    const p = new URLSearchParams({ query, max_results: String(Math.max(10, Math.min(100, budget - posts.length))),
      "tweet.fields": "created_at,author_id,attachments,note_tweet,entities", expansions: "attachments.media_keys,author_id",
      "media.fields": "url,type,preview_image_url", "user.fields": "username,name" });
    if (sinceId) p.set("since_id", sinceId); else p.set("start_time", startTime);
    if (next) p.set("next_token", next);
    const r = await fetch("https://api.x.com/2/tweets/search/recent?" + p, { headers: { Authorization: `Bearer ${X}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`X ${r.status}: ${j.detail || j.title || JSON.stringify(j.errors || j).slice(0, 300)}`);
    (j.data || []).forEach(t => posts.push(t));
    (j.includes?.users || []).forEach(u => users.set(u.id, u));
    (j.includes?.media || []).forEach(m => media.set(m.media_key, m));
    if (j.meta?.newest_id && (!newest || big(j.meta.newest_id) > big(newest))) newest = j.meta.newest_id;
    next = j.meta?.next_token;
  } while (next && posts.length < budget);
  return { posts, users, media, newest };
}

/* ---------- Claude ---------- */
async function claude(model, content, maxTokens) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST",
      headers: { "content-type": "application/json", "x-api-key": AK, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: "user", content }] }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = (j.content || []).filter(c => c.type === "text").map(c => c.text).join("");
      try { return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { return null; }
    }
    if (r.status === 429 || r.status >= 500) { await new Promise(s => setTimeout(s, 5000 * (i + 1))); continue; }
    throw new Error(`Claude ${r.status}: ${j.error?.message || ""}`);
  }
  return null;
}
const artistLines = d => d.artists.map(a => `${a.name}${a.ko ? ` (${a.ko})` : ""}: ${a.members.map(m => m.name + (m.ko ? ` (${m.ko})` : "")).join(", ")}`).join("\n");

async function cheapCheck(text, d) {
  const names = d.artists.map(a => a.name + (a.ko ? ` / ${a.ko}` : "")).join(", ");
  const j = await claude(CHEAP, [{ type: "text", text: `This is a post from a K-pop album store / event organizer on X.
Post:
"""${text}"""
Is it announcing a fansign-type event (in-person fansign, video call, one day manager, or similar event with an entry/purchase period), or an important change to one (new time, members, period)?
Winner lists, "entry closed" reminders, plain album sales, ads, and posts about other artists don't count.${names ? `\nOnly these artists count: ${names}.` : ""}
Reply with JSON only: {"fansign": true or false}` }], 50);
  return !!j?.fansign;
}

async function fullRead(text, images, author, d) {
  const orgs = [...new Set([...(d.organizers || []), ...d.events.map(e => e.organizer).filter(Boolean)])].join(", ");
  const prompt = `This is a K-pop fansign event announcement posted on X by @${author.username} (${author.name}). Read the post text and the images together and list every session they announce.
Post text:
"""${text}"""
Reply with JSON only, no other text, in exactly this shape:
{"events":[{"artist":"","date":"YYYY-MM-DD","time":"HH:MM","event":"대면팬싸 | 단체영통 | 개인영통 | 일일 매니저 | 기타","organizer":"","winners":0,"polaroid":0,"members":[],"items":[],"entryStart":"YYYY-MM-DD HH:MM","entryEnd":"YYYY-MM-DD HH:MM","announce":"YYYY-MM-DD HH:MM","notes":""}]}
Rules:
- artist: the artist's name, using one of these exactly when it's the same artist:
${artistLines(d) || "(none yet)"}
- date and time: when the session itself takes place (not the sales or application period), in Korean time, 24-hour.
- event: 대면팬싸 for an in-person fansign, 단체영통 for a group video call, 개인영통 for a 1:1 video call, 일일 매니저 for a one day manager event, 기타 for anything else.
- organizer: the store or company running it (the account that posted it, unless the post says otherwise). Use one of these names when it's the same organizer: ${orgs || "(none yet)"}.
- winners: number of winners (당첨인원); polaroid: number of signed polaroids (사인폴라), 0 if not mentioned.
- members: who takes part, using the member spellings listed above for that artist. If it says all members, list them all.
- items: what counts as an entry (응모 방법), e.g. album versions or products, as short names. [] if not stated.
- entryStart / entryEnd: the entry or purchase period (응모 기간 / 판매 기간), Korean time; "" if not given. If only a closing day is given, use 23:59.
- announce: when winners are announced (당첨자 발표), Korean time; "" if not given. If only a day is given, use 00:00.
- notes: anything unclear, or if this post changes an earlier announcement, in one short English sentence, or "".
- One entry per separate session (different date, time or type). If nothing is a fansign-type event, reply {"events":[]}.`;
  const content = [...images.slice(0, 4).map(url => ({ type: "image", source: { type: "url", url } })), { type: "text", text: prompt }];
  let j = await claude(FULL, content, 2500).catch(e => { console.log("  image read failed, retrying with text only: " + e.message); return undefined; });
  if (j === undefined) j = await claude(FULL, [{ type: "text", text: prompt }], 2500);
  return j?.events || [];
}

/* ---------- run ---------- */
const { data: raw } = await readFile(DATA);
const d = raw || {};
d.artists ||= []; d.events ||= []; d.organizers ||= []; d.artists.forEach(a => a.members ||= []);
const handles = [...new Set((d.xWatch || []).map(h => String(h).trim().replace(/^@/, "").replace(/^https?:\/\/(x|twitter)\.com\//i, "").split(/[/?]/)[0]).filter(h => /^\w{1,15}$/.test(h)))];
if (!handles.length) { console.log("No X accounts to watch yet — add them on kpopfs.html (Admin → Auto feed from X)."); process.exit(0); }

const { data: inbox0 } = await readFile(INBOX);
const inbox = inbox0 || {};
let sinceId = inbox.sinceId || null;
if (sinceId && Date.now() - idTime(sinceId) > 6.5 * 86400_000) sinceId = null; // X only searches the last 7 days
const startTime = new Date(Date.now() - (sinceId ? 0 : Math.min(6.5, FIRST_DAYS) * 86400_000)).toISOString().replace(/\.\d+Z$/, "Z");
const artistTerms = [...new Set(d.artists.flatMap(a => [a.name, a.ko]).filter(Boolean))];
const queries = buildQueries(handles, artistTerms);
queries.forEach(q => console.log("  search: " + q));
console.log(`Watching ${handles.length} account(s) in ${queries.length} search(es); ${sinceId ? "new posts since the last run" : `posts from the last ${FIRST_DAYS} day(s)`}.`);

const known = new Set([...(inbox.items || []).map(i => i.id), ...(inbox.done || [])]);
let reads = 0, newest = sinceId, found = [];
for (const q of queries) {
  if (reads >= MAX_READS) { console.log(`Stopped at ${MAX_READS} posts read this run (MAX_READS).`); break; }
  const r = await search(q, sinceId, startTime, MAX_READS - reads);
  reads += r.posts.length;
  if (r.newest && (!newest || big(r.newest) > big(newest))) newest = r.newest;
  for (const t of r.posts) {
    if (known.has(t.id)) continue;
    known.add(t.id);
    const author = r.users.get(t.author_id) || { username: "?", name: "?" };
    const text = t.note_tweet?.text || t.text || "";
    const images = (t.attachments?.media_keys || []).map(k => r.media.get(k)).filter(m => m && m.type === "photo" && m.url).map(m => m.url);
    const url = `https://x.com/${author.username}/status/${t.id}`;
    try {
      if (!await cheapCheck(text, d)) { console.log(`  skip ${url} (not a fansign announcement)`); continue; }
      const events = await fullRead(text, images, author, d);
      if (!events.length) { console.log(`  skip ${url} (no sessions found)`); continue; }
      console.log(`  ✓ ${url}: ${events.length} session(s)`);
      found.push({ id: t.id, url, handle: author.username, account: author.name, posted: t.created_at, text: text.slice(0, 1200), images, events, added: new Date().toISOString() });
    } catch (e) { console.log(`  ! ${url}: ${e.message}`); if (/Claude 4\d\d/.test(e.message) && !/429/.test(e.message)) throw e; }
  }
}
console.log(`Read ${reads} post(s) from X (about $${(reads * 0.005).toFixed(3)}); ${found.length} new for review.`);

if (!found.length && (newest || null) === (inbox.sinceId || null)) { console.log("Nothing new — no save."); process.exit(0); }
await saveFile(INBOX, `KPOP fansigns: ${found.length} new from X for review`, x => {
  x.items ||= []; x.done ||= [];
  const have = new Set([...x.items.map(i => i.id), ...x.done]);
  x.items.push(...found.filter(f => !have.has(f.id)));
  if (newest && (!x.sinceId || big(newest) > big(x.sinceId))) x.sinceId = newest;
  x.updated = new Date().toISOString();
});
console.log("Saved kpopfs-inbox.json.");
