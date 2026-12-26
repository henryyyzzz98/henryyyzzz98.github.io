// Fansign entry alerts for Discord.
// Every run (about every 15 minutes) this reads fansigns.json and, for each fansign whose entry period (응모 기간)
// closes in 12 hours, 6 hours or 2 hours, posts one alert to the Discord channel behind DISCORD_WEBHOOK_URL.
// Sessions of the same organizer that close at the same moment share one alert. What was already sent is kept in
// data/fansign-alerts-state.json, so nothing is posted twice; a run that comes late sends the alert for the mark
// that has been reached (e.g. "closes in 5h 40m") and skips the earlier marks.
//
// Env: DISCORD_WEBHOOK_URL (secret; several webhook URLs on separate lines post to several channels) · FANSIGNS (default fansigns.json) · STATE_FILE · SITE_URL · TEST_POST=1 (send a test alert)
import { readFile, writeFile } from "node:fs/promises";

// one or more webhook URLs (one per channel), separated by new lines, commas or spaces
// DISCORD_WEBHOOK_URL: one channel per line. A line can start with which artists that channel wants:
//   tripleS https://discord.com/api/webhooks/…        ← tripleS alerts only
//   ARTMS https://discord.com/api/webhooks/…          ← ARTMS alerts only
//   https://discord.com/api/webhooks/…                ← no word (or "all") = every alert
const HOOKS = String(process.env.DISCORD_WEBHOOK_URL || "").split(/\r?\n|,(?=\s*(?:https?:|triples|artms|all)\b)/i).flatMap(line => {
  const urls = line.match(/https?:\/\/[^\s,]+/g) || [];
  const words = urls.reduce((t, u) => t.replace(u, " "), line).toLowerCase();
  const only = ["triples", "artms"].filter(a => new RegExp(`\\b${a}\\b`).test(words));
  return urls.map(url => ({ url, only: only.length ? only : null }));   // null = every artist
});
const FANSIGNS = process.env.FANSIGNS || "fansigns.json";
const STATE_FILE = process.env.STATE_FILE || "data/fansign-alerts-state.json";
const SITE = process.env.SITE_URL || "https://henryyyzzz98.github.io/objekt-live.html#fansigns";
const MARKS = [12, 6, 2];   // hours before entry closes
const log = (...a) => console.log(...a);

const TYPE = { "대면팬싸": "In-person fansign (대면팬싸)", "단체영통": "Group video call (단체영통)", "개인영통": "1:1 video call (개인영통)",
  "Objekt Trading Event": "Objekt Trading Event", "One Day Manager Event": "One Day Manager Event" };
const KO = ["서연", "혜린", "지우", "채연", "유연", "수민", "나경", "유빈", "카에데", "다현", "코토네", "연지", "니엔", "소현", "신위", "마유", "린", "주빈", "하연", "시온", "채원", "설린", "서아", "지연"];
const EN = ["SeoYeon", "HyeRin", "JiWoo", "ChaeYeon", "YooYeon", "SooMin", "NaKyoung", "YuBin", "Kaede", "DaHyun", "Kotone", "YeonJi", "Nien", "SoHyun", "Xinyu", "Mayu", "Lynn", "JooBin", "HaYeon", "ShiOn", "ChaeWon", "Sullin", "SeoAh", "JiYeon"];
const NAME = Object.fromEntries([...KO.map((k, i) => [k, EN[i]]), ["희진", "HeeJin"], ["하슬", "HaSeul"], ["김립", "KimLip"], ["진솔", "JinSoul"], ["최리", "Choerry"]]);
const en = m => NAME[String(m).trim()] || m;

// times in fansigns.json are Korean time, "YYYY-MM-DDTHH:MM"
const kst = v => { const m = String(v || "").match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/); return m ? Date.parse(`${m[1]}T${m[2]}:00+09:00`) : NaN; };
const left = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), mi = m % 60; return h ? `${h}h${mi ? ` ${mi}m` : ""}` : `${mi}m`; };
const unix = ms => Math.floor(ms / 1000);
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const when = (date, time) => { const t = kst(`${date}T${time || "00:00"}`); if (!Number.isFinite(t)) return `${date} ${time}`;
  const d = new Date(t + 9 * 3600_000); return `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })} ${d.getUTCFullYear()} (${DAYS[d.getUTCDay()]}) ${time} KST`; };
const readJSON = async (f, d) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return d; } };

// posts to every channel; one channel failing doesn't stop the others
async function post(body, artist = "triples") {
  let ok = 0, wanted = 0;
  for (const [i, hook] of HOOKS.entries()) {
    if (hook.only && !hook.only.includes(artist)) continue;   // this channel doesn't want this artist
    wanted++;
    try { await postTo(hook.url, body); ok++; } catch (e) { log(`Channel ${i + 1} of ${HOOKS.length}: ${e.message}`); }
  }
  if (!wanted) return log(`  (no channel takes ${artist === "artms" ? "ARTMS" : "tripleS"} alerts — skipped)`);
  if (!ok) throw new Error("the alert couldn't be posted to any channel");
}
async function postTo(HOOK, body) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch(HOOK + (HOOK.includes("?") ? "&" : "?") + "wait=true", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return;
    if (r.status === 429) { const j = await r.json().catch(() => ({})); await new Promise(res => setTimeout(res, Math.ceil((j.retry_after || 2) * 1000) + 250)); continue; }
    throw new Error(`Discord said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error("Discord kept rate-limiting the alert");
}

// one short message: who, how long is left, which sessions and a link
const SHORT = { "대면팬싸": "In-person", "단체영통": "Group call", "개인영통": "1:1 call", "Objekt Trading Event": "Objekt Trading Event", "One Day Manager Event": "One Day Manager Event" };
function alertFor(group, mark, msLeft) {
  const e0 = group[0], closes = kst(e0.entryEnd);
  const icon = mark <= 2 ? "🔴" : mark <= 6 ? "🟠" : "🟡";
  const types = [...new Set(group.map(e => SHORT[e.event] || e.event))].join(" + ");
  const d = new Date(kst(`${e0.date}T${e0.time || "00:00"}`) + 9 * 3600_000);
  const day = Number.isFinite(d.getTime()) ? `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })} ${e0.time}` : `${e0.date} ${e0.time}`;
  const link = e0.xlink ? ` · [Event post](${e0.xlink})` : "";
  const all = [...new Set(group.flatMap(e => e.members || []))];
  // a member is "not attending" only if she's marked absent in every session of this group she's in
  const out = all.filter(m => group.every(e => !(e.members || []).includes(m) || (e.absent || []).includes(m)));
  const members = all.filter(m => !out.includes(m)).map(en);
  const artms = e0.artist === "artms", full = artms ? (ALL_ARTMS || 5) : (ALL_TRIPLES || 24);
  const who = all.length ? `\n👥 ${all.length >= full && !out.length ? `All ${full} members` : members.join(", ")}` + (out.length ? `\n🚫 Not attending: ${out.map(en).join(", ")}` : "") : "";
  const items = [...new Set(group.flatMap(e => e.versions || []))].map(v => String(v).replace(/\s*version$/i, ""));
  const entry = items.length ? `\n🎁 Entry item: ${items.join(", ")}` : "";
  // theme line, only for themed fansigns; when just some of the sessions have it, their type is named
  const typeOf = list => [...new Set(list.map(e => SHORT[e.event] || e.event))].join(" + ");
  const themes = [...new Set(group.filter(e => e.themed).map(e => e.theme || "to be announced"))].map(t => {
    const on = typeOf(group.filter(e => e.themed && (e.theme || "to be announced") === t));
    return on === types ? t : `${t} (${on})`;
  });
  const theme = themes.length ? `\n🎀 Theme: ${themes.join(", ")}` : "";
  return {
    username: "Fansign Alerts",
    content: `${icon} **${artms ? "ARTMS" : "tripleS"} · ${e0.organizer}** entry closes in **${left(msLeft)}** (<t:${unix(closes)}:t>)\n${types} · ${day} KST${link}${theme}${who}${entry}`,
    allowed_mentions: { parse: [] },
    flags: 4,   // no link preview
  };
}

if (!HOOKS.length) { log("No DISCORD_WEBHOOK_URL secret set: nothing to do."); process.exit(0); }
log(`Posting to ${HOOKS.length} channel(s): ` + HOOKS.map((h, i) => `${i + 1} = ${h.only ? h.only.map(a => a === "artms" ? "ARTMS" : "tripleS").join(" + ") + " only" : "all alerts"}`).join(", "));
const data = await readJSON(FANSIGNS, { events: [] });
// how many members make "All N members" for each artist
var ALL_TRIPLES = (data.members || []).length, ALL_ARTMS = (data.membersArtms || []).length;
const state = await readJSON(STATE_FILE, { sent: {} });
state.sent ||= {};
const now = Date.now();

if (process.env.TEST_POST === "1") {
  const sample = data.events.find(e => kst(e.entryEnd) > now) || data.events[data.events.length - 1];
  if (!sample) { log("No fansigns saved yet to make a test alert from."); process.exit(0); }
  const body = alertFor([{ ...sample, entryEnd: sample.entryEnd || new Date(now + 6 * 3600_000 + 9 * 3600_000).toISOString().slice(0, 16) }], 6, 6 * 3600_000);
  body.content = "🧪 Test alert\n" + body.content;
  await post(body, sample.artist === "artms" ? "artms" : "triples");
  log("Test alert sent.");
  process.exit(0);
}

// sessions of the same artist closing at the same moment from the same organizer share one alert
const groups = new Map();
for (const e of data.events || []) {
  const c = kst(e.entryEnd), o = kst(e.entryStart);
  if (!Number.isFinite(c) || c <= now) continue;
  if (Number.isFinite(o) && o > now) continue;   // entry hasn't opened yet
  // tripleS keeps the old key (so alerts already sent aren't sent again); ARTMS sessions get their own
  const k = `${e.artist === "artms" ? "artms|" : ""}${e.organizer}|${e.entryEnd}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(e);
}
let sent = 0;
for (const [k, group] of groups) {
  group.sort((a, b) => `${a.date} ${a.time} ${a.event}`.localeCompare(`${b.date} ${b.time} ${b.event}`));
  const msLeft = kst(group[0].entryEnd) - now;
  const mark = [...MARKS].sort((a, b) => a - b).find(h => msLeft <= h * 3600_000);   // the mark reached most recently
  if (!mark) continue;
  if (state.sent[`${k}|${mark}`]) continue;
  await post(alertFor(group, mark, msLeft), group[0].artist === "artms" ? "artms" : "triples");
  for (const h of MARKS) if (h >= mark) state.sent[`${k}|${h}`] = now;   // this and the earlier marks are done
  sent++;
  log(`Sent the ${mark}h alert for ${k}`);
}
// forget alerts for entries that closed more than a week ago
for (const key of Object.keys(state.sent)) if (now - state.sent[key] > 7 * 86400_000) delete state.sent[key];
await writeFile(STATE_FILE, JSON.stringify(state, null, 1));
log(`${sent} alert(s) sent · ${groups.size} entry period(s) open`);
