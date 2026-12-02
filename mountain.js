'use strict';
/* =====================================================================
   CASH MOUNTAIN — a Millionaire-style quiz climb
   Files: mountain.html, mountainstyle.css, mountain.js, mountain-questions.js
   ===================================================================== */

/* ---------------- SETTINGS (edit freely) ---------------- */
const CM = {
  shuffleAnswers: false,     // false = keep the A–D order from the question database
  // how likely the audience / friend are to be right (database levels 1–5 easy, 6–10 medium, 11–15 hard)
  audience: { easy: 0.78, medium: 0.58, hard: 0.42 },
  friendKnows: { easy: 0.93, medium: 0.74, hard: 0.52 },
  friends: [
    { name: 'Mei', note: 'Reads everything, loves history and books' },
    { name: 'Raj', note: 'Science teacher, good with numbers' },
    { name: 'Dan', note: 'Pub quiz regular, knows a bit of everything' },
  ],
  phoneSeconds: 30,
  // Question intro like the real show: question first, then A–D one at a time (tap the question to skip)
  revealOneByOne: true,
  readPauseMs: 900,       // pause after the question before answer A (when read-aloud is off, reading time is added)
  answerGapMs: 750,       // gap between answers when read-aloud is off
  minRungs: 3,
  maxRungs: 20,
  campNames: ['Base Camp', 'High Camp', 'Camp 3', 'Camp 4', 'Camp 5', 'Camp 6'],
};

/* Money tree presets: values from the bottom rung up; safe = rung indexes (0 = first question) */
const TREE_PRESETS = {
  classic: { label: 'Classic 15 · $1,000,000', unit: 'money', symbol: '$', values: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000], safe: [4, 9] },
  uk15: { label: 'Classic 15 · £1,000,000', unit: 'money', symbol: '£', values: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000], safe: [4, 9] },
  twelve: { label: '12 questions · £1,000,000', unit: 'money', symbol: '£', values: [500, 1000, 2000, 5000, 10000, 20000, 50000, 75000, 150000, 250000, 500000, 1000000], safe: [1, 6] },
  quick: { label: 'Quick 10 · $100,000', unit: 'money', symbol: '$', values: [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000], safe: [3, 6] },
  sgd: { label: 'Classic 15 · S$1,000,000', unit: 'money', symbol: 'S$', values: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000], safe: [4, 9] },
  points: { label: 'Points 15 · 1,000,000 pts', unit: 'points', symbol: '', values: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000], safe: [4, 9] },
  points10: { label: 'Points 10 · 1,000 pts', unit: 'points', symbol: '', values: [10, 20, 50, 100, 150, 200, 300, 500, 750, 1000], safe: [3, 6] },
};

/* Lifelines: every lifeline the game knows. "on" and "uses" are the defaults. */
const LIFELINES = {
  fifty: { name: '50:50', icon: '50:50', short: 'Remove two', desc: 'Removes two wrong answers.', on: true, uses: 1 },
  aud: { name: 'Ask the Audience', icon: '👥', short: 'Ask the audience', desc: 'The studio audience votes. They are less reliable on hard questions.', on: true, uses: 1 },
  phone: { name: 'Phone a Friend', icon: '📞', short: 'Phone a friend', desc: `Call a friend for ${30} seconds. They might be sure, unsure, or wrong.`, on: true, uses: 1 },
  swap: { name: 'Switch the Question', icon: '🔄', short: 'Switch question', desc: 'Throws the question away and gives you a new one worth the same amount.', on: false, uses: 1 },
  dd: { name: 'Double Dip', icon: '✌️', short: 'Double dip', desc: 'Two guesses at this question. Once you use it you cannot walk away or use other lifelines on this question.', on: false, uses: 1 },
  jump: { name: 'Jump the Question', icon: '⏭️', short: 'Jump question', desc: 'Skip to the next question. You do not win the money for the question you jumped. Not allowed on the final question.', on: false, uses: 1 },
};
const LIFE_ORDER = ['fifty', 'aud', 'phone', 'swap', 'dd', 'jump'];

const KEYS = { save: 'cm_save', custom: 'cm_custom', useBuiltin: 'cm_use_builtin', used: 'cm_used', sound: 'cm_sound', tts: 'cm_tts', best: 'cm_best', tree: 'cm_tree', lifes: 'cm_lifelines', dbEdits: 'cm_db_edits' };
const LETTERS = ['A', 'B', 'C', 'D'];
// How the letters are spoken by read-aloud. A plain "A" gets read as the word "a" ("uh"), so spell it out.
const SPOKEN = { A: 'Ay', B: 'Bee', C: 'See', D: 'Dee' };
const $ = s => document.querySelector(s);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};

/* ---------------- money tree + lifeline settings ---------------- */
function validTree(t) {
  return t && Array.isArray(t.values) && t.values.length >= CM.minRungs && t.values.length <= CM.maxRungs &&
    t.values.every((v, i) => Number.isFinite(v) && v > 0 && (i === 0 || v > t.values[i - 1])) && Array.isArray(t.safe);
}
function savedTree() { const t = store.get(KEYS.tree, null); return validTree(t) ? t : clone(TREE_PRESETS.classic); }
function savedLifes() {
  const s = store.get(KEYS.lifes, {});
  const out = {};
  for (const k of LIFE_ORDER) out[k] = { on: s[k] ? !!s[k].on : LIFELINES[k].on, uses: Math.min(3, Math.max(1, (s[k] && s[k].uses) || LIFELINES[k].uses)) };
  return out;
}
// Tree in use: the current climb's own copy, or the saved settings when no climb is running.
const tree = () => (S && S.tree) || savedTree();
function fmt(n, t = tree()) {
  const s = Math.round(n).toLocaleString('en-US');
  return t.unit === 'points' ? `${s} pts` : `${t.symbol || ''}${s}`;
}
const say = (n, t = tree()) => (t.unit === 'points' ? `${Math.round(n)} points` : fmt(n, t));
function campName(i, t = tree()) {
  const order = t.safe.slice().sort((a, b) => a - b).indexOf(i);
  return order < 0 ? '' : (CM.campNames[order] || `Camp ${order + 1}`);
}
const isSafe = (i, t = tree()) => t.safe.includes(i);

/* ---------------- question pool ---------------- */
const LEVELS = Array.from({ length: 15 }, (_, i) => i + 1);          // database levels
const bandOf = lvl => (lvl <= 5 ? 'easy' : lvl <= 10 ? 'medium' : 'hard');
// Which database level a rung uses. With 15 rungs it is 1:1; other tree sizes are spread evenly from level 1 to 15.
const dbLevelFor = (i, n) => (n === 15 ? i + 1 : Math.round(1 + i * 14 / Math.max(1, n - 1)));
const emptyPool = () => Object.fromEntries(LEVELS.map(l => [l, []]));
let BUILTIN = null;
// Edits to database questions are kept in this browser: { [number]: { q, a, correct, note, lvl, hidden } }
const dbEdits = () => store.get(KEYS.dbEdits, {});
function setDbEdits(e) { store.set(KEYS.dbEdits, e); BUILTIN = null; }
const DB = () => (typeof CM_QUESTIONS !== 'undefined' ? CM_QUESTIONS : []);
function dbOriginal(num) {
  const r = DB().find(x => x[0] === num);
  return r ? { num: r[0], id: 'db-' + r[0], lvl: r[1], q: r[2], a: r[3].slice(), correct: r[4], note: r[5] || '' } : null;
}
// Every database question with your edits applied (hidden ones included, flagged).
function dbRows() {
  const ed = dbEdits();
  return DB().map(r => {
    const base = { num: r[0], id: 'db-' + r[0], lvl: r[1], q: r[2], a: r[3], correct: r[4], note: r[5] || '' };
    return ed[r[0]] ? Object.assign(base, ed[r[0]], { edited: true }) : base;
  });
}
function builtinPool() {
  if (!BUILTIN) {
    BUILTIN = emptyPool();
    for (const r of dbRows()) if (!r.hidden && BUILTIN[r.lvl]) BUILTIN[r.lvl].push(r);
  }
  return BUILTIN;
}
// Your own questions are stored correct-answer-first; older saved ones used easy/medium/hard instead of a level.
function customList() {
  const list = store.get(KEYS.custom, []);
  let changed = false;
  for (const c of list) if (!c.lvl) { c.lvl = { easy: 3, medium: 8, hard: 13 }[c.band] || 1; delete c.band; changed = true; }
  if (changed) store.set(KEYS.custom, list);
  return list;
}
function pool() {
  const b = store.get(KEYS.useBuiltin, true) ? builtinPool() : emptyPool();
  const p = emptyPool();
  for (const l of LEVELS) p[l] = b[l].slice();
  for (const c of customList()) if (p[c.lvl]) p[c.lvl].push({ id: c.id, q: c.q, a: c.a, correct: 0, note: '', lvl: c.lvl, custom: true });
  return p;
}
function makeQ(q, lvl) {
  const order = (CM.shuffleAnswers || q.custom) ? shuffle([0, 1, 2, 3]) : [0, 1, 2, 3];
  return { id: q.id, q: q.q, lvl, band: bandOf(lvl), opts: order.map(i => q.a[i]), correct: order.indexOf(q.correct), note: q.note || '' };
}
// Pick one unseen question for a database level, avoiding anything in "taken".
function pickFor(lvl, p, used, taken) {
  let fresh = p[lvl].filter(q => !used.has(q.id) && !taken.has(q.id));
  if (!fresh.length) { p[lvl].forEach(q => used.delete(q.id)); fresh = p[lvl].filter(q => !taken.has(q.id)); }   // seen them all: start over
  return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : null;
}
function buildClimb(t) {
  const p = pool(), used = new Set(store.get(KEYS.used, [])), taken = new Set();
  const n = t.values.length;
  const need = {};
  for (let i = 0; i < n; i++) { const l = dbLevelFor(i, n); need[l] = (need[l] || 0) + 1; }
  const short = Object.keys(need).filter(l => p[l].length < need[l]);
  if (short.length) return { error: `Not enough questions for level ${short.join(', ')}. Add some in the Question Editor, or switch the question database back on.` };
  const qs = [];
  for (let i = 0; i < n; i++) {
    const l = dbLevelFor(i, n), q = pickFor(l, p, used, taken);
    taken.add(q.id); used.add(q.id); qs.push(makeQ(q, l));
  }
  store.set(KEYS.used, [...used]);
  return { qs };
}
function swapQuestion() {   // a new question for the same level, for "Switch the Question"
  const cur = S.qs[S.level], p = pool(), used = new Set(store.get(KEYS.used, []));
  const taken = new Set(S.qs.map(q => q.id).concat(S.discarded || []));
  const q = pickFor(cur.lvl, p, used, taken);
  if (!q) return null;
  used.add(q.id); store.set(KEYS.used, [...used]);
  return makeQ(q, cur.lvl);
}

/* ---------------- sound ---------------- */
const Snd = {
  ac: null, on: store.get(KEYS.sound, true),
  init() { if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (this.ac && this.ac.state === 'suspended') this.ac.resume(); },
  tone(f, d, type = 'sine', vol = 0.06, when = 0, f2) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + when, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + d + 0.05);
  },
  next(level) { const base = 220 + level * 12; [0, 0.18, 0.36].forEach((w, i) => this.tone(base * [1, 1.26, 1.5][i], 0.5, 'triangle', 0.05, w)); },
  lock() { this.tone(110, 1.4, 'sawtooth', 0.035); this.tone(165, 1.4, 'triangle', 0.04); },
  right() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.07, i * 0.1)); },
  wrong() { this.tone(330, 0.5, 'sawtooth', 0.05, 0, 200); this.tone(220, 0.9, 'sawtooth', 0.05, 0.35, 110); },
  miss() { this.tone(300, 0.35, 'sawtooth', 0.04, 0, 180); },
  life() { this.tone(880, 0.15, 'sine', 0.05); this.tone(1320, 0.25, 'sine', 0.05, 0.1); },
  pop() { this.tone(660, 0.12, 'triangle', 0.04); this.tone(990, 0.1, 'sine', 0.03, 0.04); },
  tick() { this.tone(1000, 0.05, 'square', 0.02); },
  summit() { [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.07, i * 0.12)); },
};

/* ---------------- text to speech ---------------- */
const TTS = {
  on: store.get(KEYS.tts, false),
  say(text) {
    if (!this.on || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; speechSynthesis.speak(u);
  },
  stop() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },
  // Speak and resolve when finished (with a safety timeout in case the browser never reports the end).
  // If speech fails (no voices, blocked), it waits fallbackMs instead so the pacing still feels right.
  sayWait(text, fallbackMs = 800) {
    return new Promise(res => {
      if (!this.on || !('speechSynthesis' in window)) { setTimeout(res, fallbackMs); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.rate = 0.98;
      const start = Date.now();
      let finished = false;
      const done = () => { if (finished) return; finished = true; clearTimeout(t); res(); };
      const t = setTimeout(done, 1500 + text.split(/\s+/).length * 600);
      u.onend = () => (Date.now() - start < 250 ? setTimeout(done, fallbackMs) : done());   // "ended" instantly = nothing was spoken
      u.onerror = () => setTimeout(done, Math.max(0, fallbackMs - (Date.now() - start)));
      speechSynthesis.speak(u);
    });
  },
};

/* ---------------- game state ---------------- */
let S = null;   // current climb
function freshState(qs, t, lc) {
  const life = {};
  for (const k of LIFE_ORDER) if (lc[k].on) life[k] = lc[k].uses;
  return { v: 2, qs, tree: t, life, level: 0, won: [], jumped: [], discarded: [], gone: [], selected: null, phase: 'question', dd: false, ddMiss: null };
}
// Bring a climb saved by an older version up to date.
function upgrade(s) {
  if (s.v === 2) return s;
  const life = {};
  for (const k of ['fifty', 'aud', 'phone']) life[k] = s.life && s.life[k] ? 1 : 0;
  return Object.assign(s, { v: 2, tree: clone(TREE_PRESETS.classic), life, won: Array.from({ length: s.level }, (_, i) => i), jumped: [], discarded: [], dd: false, ddMiss: null,
    qs: s.qs.map((q, i) => Object.assign({ lvl: i + 1 }, q)) });
}
const save = () => { if (S && S.phase !== 'over') store.set(KEYS.save, S); };
const topWon = () => (S && S.won.length ? Math.max(...S.won) : -1);
const banked = () => { const i = topWon(); return i >= 0 ? S.tree.values[i] : 0; };
function safeAmount() {   // the highest safe rung at or below a question you actually answered correctly
  const i = topWon(); let amt = 0;
  if (!S) return 0;
  for (const s of S.tree.safe) if (s <= i) amt = Math.max(amt, S.tree.values[s]);
  return amt;
}
const lastRung = () => S.tree.values.length - 1;

/* ---------------- rendering ---------------- */
function renderLadder(list) {
  const t = tree(), n = t.values.length;
  list.innerHTML = t.values.map((v, i) => {
    const cls = [S && i === S.level && S.phase !== 'over' ? 'cur' : '', S && S.won.includes(i) ? 'done' : '', S && S.jumped.includes(i) ? 'jumped' : '',
      isSafe(i, t) ? 'safe' : '', i === n - 1 ? 'top' : ''].join(' ');
    const tag = isSafe(i, t) ? `<span class="tag">${campName(i, t)}</span>` : (i === n - 1 ? '<span class="tag">Summit</span>' : (S && S.jumped.includes(i) ? '<span class="tag">Jumped</span>' : ''));
    return `<li class="${cls}"><span class="n">${i + 1}</span>${tag}<span class="v">${fmt(v, t)}</span></li>`;
  }).join('');
}
function renderTop() {
  const t = tree(), n = t.values.length;
  const prog = $('#progress');
  prog.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  prog.innerHTML = t.values.map((v, i) => {
    const h = 30 + Math.round(70 * i / Math.max(1, n - 1));
    const cls = [S && S.won.includes(i) ? 'done' : '', S && S.jumped.includes(i) ? 'jumped' : '', S && i === S.level && S.phase !== 'over' ? 'cur' : '', isSafe(i, t) ? 'safe' : ''].join(' ');
    return `<i class="${cls}" style="height:${h}%"></i>`;
  }).join('');
  $('#banked').textContent = fmt(S ? banked() : 0, t);
  $('#safeNow').textContent = fmt(S ? safeAmount() : 0, t);
  $('#bankedLabel').textContent = t.unit === 'points' ? 'Points' : 'Banked';
  renderLadder($('#ladderList'));
}
/* ---------------- question intro (question first, then answers one by one) ---------------- */
let shown = 4;          // how many answers are visible
let introToken = 0;     // bumps to cancel a running intro
const introOn = () => shown < 4;
const wait = ms => new Promise(r => setTimeout(r, ms));
function showAnswer(i) {
  const b = $('#answers').querySelectorAll('.ans')[i];
  if (b) { b.classList.remove('hidden'); b.classList.add('pop'); }
}
function finishIntro() {
  introToken++;
  shown = 4;
  $('#answers').querySelectorAll('.ans').forEach(b => b.classList.remove('hidden'));
  $('#qbox').classList.remove('skippable');
  renderLifelines();
}
async function runIntro() {
  const my = ++introToken, q = S.qs[S.level], t = S.tree;
  if (!CM.revealOneByOne) { shown = 4; renderQuestion(false); TTS.say(fullReadout()); return; }
  shown = 0; renderQuestion(false);
  $('#qbox').classList.add('skippable');
  const words = q.q.split(/\s+/).length;
  const intro = `Question ${S.level + 1}, for ${say(t.values[S.level], t)}. ${q.q}`;
  const readMs = Math.min(4500, 700 + words * 190);
  if (TTS.on) await TTS.sayWait(intro, readMs); else await wait(readMs);
  if (my !== introToken) return;
  await wait(CM.readPauseMs);
  for (let i = 0; i < 4; i++) {
    if (my !== introToken) return;
    if (S.gone.includes(i) || S.ddMiss === i) { shown = i + 1; continue; }
    shown = i + 1; showAnswer(i); Snd.pop();
    if (TTS.on) { await TTS.sayWait(`${SPOKEN[LETTERS[i]]}: ${q.opts[i]}.`, CM.answerGapMs); await wait(150); } else await wait(CM.answerGapMs);
  }
  if (my === introToken) finishIntro();
}
const fullReadout = () => {
  const q = S.qs[S.level], t = S.tree;
  return `Question ${S.level + 1}, for ${say(t.values[S.level], t)}. ${q.q} ` + q.opts.map((o, i) => S.gone.includes(i) || S.ddMiss === i ? '' : `${SPOKEN[LETTERS[i]]}: ${o}.`).join(' ');
};
function renderQuestion(speak) {
  if (speak) { runIntro(); return; }
  const q = S.qs[S.level], t = S.tree, n = t.values.length;
  $('#levelInfo').innerHTML = `Question ${S.level + 1} of ${n} · for <b>${fmt(t.values[S.level], t)}</b>${isSafe(S.level, t) ? ' · ' + campName(S.level, t) : ''}${S.dd ? ' · <span class="ddtag">✌️ Double Dip</span>' : ''}`;
  $('#qtext').textContent = q.q;
  const box = $('#answers');
  box.className = '';
  box.innerHTML = q.opts.map((o, i) =>
    `<button class="ans${i >= shown ? ' hidden' : ''}${S.gone.includes(i) ? ' gone' : ''}${S.ddMiss === i ? ' wrong' : ''}${S.selected === i ? ' sel' : ''}" data-i="${i}"><span class="k">${LETTERS[i]}</span><span>${esc(o)}</span></button>`).join('');
  box.querySelectorAll('.ans').forEach(b => b.onclick = () => select(+b.dataset.i));
  $('#confirm').classList.toggle('show', S.selected !== null);
  renderLifelines();
  renderTop();
}
function lifeBlocked(k) {
  if (!S || S.phase !== 'question' || !S.life[k] || introOn()) return true;
  if (S.dd) return true;                                    // Double Dip locks everything else
  if (k === 'jump' && S.level >= lastRung()) return true;   // can't jump the final question
  if (k === 'fifty' && 4 - S.gone.length <= 2) return true;
  return false;
}
function renderLifelines() {
  const box = $('#lifelines');
  const keys = S ? LIFE_ORDER.filter(k => k in S.life) : LIFE_ORDER.filter(k => savedLifes()[k].on);
  box.innerHTML = keys.map(k => {
    const L = LIFELINES[k], left = S ? S.life[k] : 0;
    const used = S && left === 0;
    const total = S ? null : savedLifes()[k].uses;
    const badge = S ? (left > 1 ? `<i class="uses">×${left}</i>` : '') : (total > 1 ? `<i class="uses">×${total}</i>` : '');
    return `<button class="life${used ? ' used' : ''}" data-k="${k}" ${lifeBlocked(k) ? 'disabled' : ''}><b>${L.icon}</b><small>${L.short}</small>${badge}</button>`;
  }).join('') + `<button class="life walk" id="walkBtn" ${!S || S.phase !== 'question' || S.dd || introOn() ? 'disabled' : ''}><b>⛺</b><small>${tree().unit === 'points' ? 'Stop here' : 'Walk away'}</small></button>`;
  box.style.setProperty('--cols', keys.length + 1);
  box.querySelectorAll('.life[data-k]').forEach(b => b.onclick = () => useLife(b.dataset.k));
  $('#walkBtn').onclick = walkAway;
}

/* ---------------- actions ---------------- */
function select(i) {
  if (!S || S.phase !== 'question' || introOn() || S.gone.includes(i) || S.ddMiss === i) return;
  Snd.init();
  S.selected = S.selected === i ? null : i;
  renderQuestion(false); save();
}
function lockIn() {
  if (!S || S.phase !== 'question' || S.selected === null) return;
  S.phase = 'reveal'; save();
  TTS.stop();
  $('#confirm').classList.remove('show');
  $('#answers').classList.add('locked');
  renderLifelines();
  Snd.lock();
  const q = S.qs[S.level], pick = S.selected;
  const wait = 1200 + Math.min(S.level, 15) * 170 + Math.random() * 500;
  setTimeout(() => {
    const btns = $('#answers').querySelectorAll('.ans');
    if (pick !== q.correct && S.dd && S.ddMiss === null) {   // first guess of a Double Dip was wrong: one more try
      S.ddMiss = pick; S.selected = null; S.phase = 'question';
      Snd.miss(); save(); renderQuestion(false);
      $('#levelInfo').insertAdjacentHTML('beforeend', ' · <b class="warn">Wrong! One more guess</b>');
      return;
    }
    btns[q.correct].classList.remove('sel'); btns[q.correct].classList.add('right');
    if (pick === q.correct) {
      Snd.right();
      S.won.push(S.level); S.level++; S.selected = null; S.gone = []; S.dd = false; S.ddMiss = null;
      if (S.level > lastRung()) { setTimeout(() => endGame('summit'), 1500); return; }
      S.phase = 'question'; save(); renderTop();
      setTimeout(() => betweenQuestions(), 1500);
    } else {
      btns[pick].classList.remove('sel'); btns[pick].classList.add('wrong');
      Snd.wrong();
      setTimeout(() => endGame('wrong'), 1900);
    }
  }, wait);
}
function noteHtml(q) {
  return q && q.note ? `<div class="note"><b>Did you know?</b><br>${esc(q.note).replace(/\n/g, '<br>')}</div>` : '';
}
function betweenQuestions(skipNote) {
  const prev = S.qs[S.level - 1];
  if (!skipNote && prev && prev.note && S.won.includes(S.level - 1)) {
    showCard(`<h2>Correct!</h2>${noteHtml(prev)}<button class="btn gold" id="goOn">Next question</button>`);
    $('#goOn').onclick = () => { hideCard(); betweenQuestions(true); };
    return;
  }
  const r = S.level - 1;
  if (isSafe(r, S.tree) && S.won.includes(r)) {
    showCard(`<h2>⛺ ${campName(r, S.tree)} reached</h2>
      <div class="big">${fmt(S.tree.values[r], S.tree)}</div>
      <p>This is now guaranteed. Even if you get one wrong, you leave with at least this.</p>
      <button class="btn gold" id="goOn">Keep climbing</button>`);
    $('#goOn').onclick = () => { hideCard(); nextQuestion(); };
  } else nextQuestion();
}
function nextQuestion() { Snd.next(S.level); renderQuestion(true); }

function walkAway() {
  if (!S || S.phase !== 'question' || S.dd || introOn()) return;
  const amt = banked(), q = S.qs[S.level], t = S.tree;
  showCard(`<h2>${t.unit === 'points' ? 'Stop here?' : 'Walk away?'}</h2>
    <p>You'd leave with <b>${fmt(amt, t)}</b>. If you play on and get it wrong, you drop to <b>${fmt(safeAmount(), t)}</b>.</p>
    <button class="btn gold" id="yesWalk">Take ${fmt(amt, t)}</button>
    <button class="btn ghost" id="noWalk">Keep playing</button>`);
  $('#noWalk').onclick = hideCard;
  $('#yesWalk').onclick = () => {
    hideCard(); S.phase = 'reveal'; TTS.stop();
    const btns = $('#answers').querySelectorAll('.ans');
    $('#answers').classList.add('locked'); $('#confirm').classList.remove('show');
    btns.forEach(b => b.classList.remove('sel'));
    btns[q.correct].classList.add('right');
    setTimeout(() => endGame('walk'), 1800);
  };
}

function endGame(how) {
  const t = S.tree;
  const prize = how === 'summit' ? t.values[t.values.length - 1] : how === 'walk' ? banked() : safeAmount();
  const lvl = S.level;
  S.phase = 'over'; store.del(KEYS.save); TTS.stop(); introToken++; shown = 4;
  const bestKey = KEYS.best + (t.unit === 'points' ? '_pts' : '');
  const best = Math.max(store.get(bestKey, 0), prize); store.set(bestKey, best);
  renderTop(); renderLifelines();
  if (how === 'summit') Snd.summit();
  const q = S.qs[Math.min(lvl, S.qs.length - 1)];
  const head = how === 'summit' ? '🏔️ You reached the summit!' : how === 'walk' ? (t.unit === 'points' ? 'You stopped' : 'You walked away') : 'Wrong answer';
  const line = how === 'summit' ? `You made it to the top of all ${t.values.length} questions. You conquered Cash Mountain.`
    : how === 'walk' ? `You stopped at question ${lvl + 1}. The answer was <b>${LETTERS[q.correct]}: ${esc(q.opts[q.correct])}</b>.`
    : `The answer was <b>${LETTERS[q.correct]}: ${esc(q.opts[q.correct])}</b>. You fall back to ${prize ? 'your safe amount' : 'the bottom of the mountain'}.`;
  showCard(`<h2>${head}</h2><div class="big">${fmt(prize, t)}</div>
    <p>${line}</p>${how !== 'summit' ? noteHtml(q) : ''}<p class="muted">Best: ${fmt(best, t)}</p>
    <button class="btn gold" id="again">New climb</button>
    <button class="btn ghost" id="toMenu">Main menu</button>`);
  $('#again').onclick = startNew;
  $('#toMenu').onclick = menu;
}

/* ---------------- lifelines ---------------- */
function visibleOpts() { return [0, 1, 2, 3].filter(i => !S.gone.includes(i) && S.ddMiss !== i); }
function spend(k) { S.life[k] = Math.max(0, S.life[k] - 1); }
function useLife(k) {
  if (lifeBlocked(k)) return;
  ({ fifty, aud: audience, phone, swap: switchQ, dd: doubleDip, jump: jumpQ })[k]();
}
function fifty() {
  Snd.life();
  const q = S.qs[S.level];
  const wrongs = shuffle(visibleOpts().filter(i => i !== q.correct));
  S.gone = S.gone.concat(wrongs.slice(0, Math.max(0, visibleOpts().length - 2)));
  if (S.selected !== null && S.gone.includes(S.selected)) S.selected = null;
  spend('fifty'); save(); renderQuestion(false);
}
function audience() {
  Snd.life();
  const q = S.qs[S.level], vis = visibleOpts();
  const acc = CM.audience[q.band] + (vis.length === 2 ? 0.15 : 0);
  // sometimes the crowd is fooled on hard questions
  const fav = Math.random() < acc ? q.correct : shuffle(vis.filter(i => i !== q.correct))[0];
  const w = vis.map(i => ({ i, w: (i === fav ? 2.2 + Math.random() * 2.5 : 0.4 + Math.random()) * (i === q.correct && i !== fav ? 1.4 : 1) }));
  const tot = w.reduce((s, x) => s + x.w, 0);
  const pct = [0, 0, 0, 0];
  w.forEach(x => { pct[x.i] = Math.round(x.w / tot * 100); });
  pct[fav] += 100 - pct.reduce((a, b) => a + b, 0);
  spend('aud'); save(); renderLifelines();
  showCard(`<h2>👥 Ask the Audience</h2>
    <div class="bars">${pct.map((p, i) => `<div class="bar"><span>${vis.includes(i) ? p + '%' : ''}</span><i data-h="${p}"></i><b>${LETTERS[i]}</b></div>`).join('')}</div>
    <button class="btn gold" id="closeCard">Back to the question</button>`);
  requestAnimationFrame(() => setTimeout(() => document.querySelectorAll('.bar i').forEach(el => { el.style.height = Math.max(2, +el.dataset.h) + '%'; }), 50));
  $('#closeCard').onclick = hideCard;
}
function phone() {
  Snd.life();
  showCard(`<h2>📞 Phone a Friend</h2><p>Who do you want to call?</p>
    <div class="friends">${CM.friends.map((f, i) => `<button class="friend" data-i="${i}"><b>${esc(f.name)}</b><small>${esc(f.note)}</small></button>`).join('')}</div>
    <button class="btn ghost" id="closeCard">Not now</button>`);
  $('#closeCard').onclick = hideCard;
  document.querySelectorAll('.friend').forEach(b => b.onclick = () => call(+b.dataset.i));
}
function call(fi) {
  const f = CM.friends[fi], q = S.qs[S.level], vis = visibleOpts();
  const knows = Math.random() < CM.friendKnows[q.band] + (vis.length === 2 ? 0.1 : 0);
  const guess = knows ? q.correct : vis[Math.floor(Math.random() * vis.length)];
  const L = LETTERS[guess], ans = q.opts[guess];
  const lines = X => knows
    ? [`Oh, I know this one. It's ${X}, ${ans}. I'm pretty sure.`, `${X}. ${ans}. I'd put money on it.`, `I'm fairly confident it's ${X}, ${ans}.`]
    : [`Hmm… I'm not sure at all. Maybe ${X}, ${ans}? Don't trust me on this.`, `I think it might be ${X}, ${ans}… but honestly it's a guess.`, `Ugh, I really don't know. If I had to pick, ${X}?`];
  const pick = Math.floor(Math.random() * 3);
  const reply = lines(L)[pick], spoken = lines(SPOKEN[L])[pick];   // shown text uses "A", the voice says "Ay"
  spend('phone'); save(); renderLifelines();
  let left = CM.phoneSeconds;
  showCard(`<h2>📞 Calling ${esc(f.name)}…</h2>
    <div class="call"><div class="clock" id="clock">${left}</div></div>
    <div class="bubble" id="bubble"><span class="muted">Reading out the question…</span></div>
    <button class="btn gold" id="closeCard">Back to the question</button>`);
  const replyAt = 4 + Math.floor(Math.random() * 8);
  const timer = setInterval(() => {
    left--; const c = $('#clock'); if (!c) { clearInterval(timer); return; }
    c.textContent = left; Snd.tick();
    if (CM.phoneSeconds - left === replyAt) { $('#bubble').innerHTML = `<b>${esc(f.name)}:</b> ${esc(reply)}`; TTS.say(spoken); }
    if (left <= 0) { clearInterval(timer); c.textContent = '0'; if ($('#bubble').querySelector('.muted')) $('#bubble').innerHTML = `<b>${esc(f.name)}:</b> ${esc(reply)}`; }
  }, 1000);
  $('#closeCard').onclick = () => { clearInterval(timer); hideCard(); };
}
function switchQ() {
  const old = S.qs[S.level];
  const nq = swapQuestion();
  if (!nq) { showCard(`<h2>🔄 No spare questions</h2><p>There isn't another question at this level to switch to.</p><button class="btn gold" id="closeCard">OK</button>`); $('#closeCard').onclick = hideCard; return; }
  Snd.life();
  spend('swap');
  S.discarded.push(old.id);
  S.qs[S.level] = nq; S.gone = []; S.selected = null; S.ddMiss = null;
  save(); renderQuestion(false);
  showCard(`<h2>🔄 Question switched</h2>
    <p class="muted">The old question was:</p><p>${esc(old.q)}</p>
    <p>The answer was <b>${LETTERS[old.correct]}: ${esc(old.opts[old.correct])}</b></p>
    <button class="btn gold" id="closeCard">Show my new question</button>`);
  $('#closeCard').onclick = () => { hideCard(); renderQuestion(true); };
}
function doubleDip() {
  showCard(`<h2>✌️ Double Dip</h2>
    <p>You get two guesses at this question. Once you start you <b>can't walk away</b> or use any other lifeline on this question.</p>
    <button class="btn gold" id="ddYes">Use Double Dip</button><button class="btn ghost" id="ddNo">Not now</button>`);
  $('#ddNo').onclick = hideCard;
  $('#ddYes').onclick = () => { hideCard(); Snd.life(); spend('dd'); S.dd = true; S.ddMiss = null; save(); renderQuestion(false); };
}
function jumpQ() {
  const t = S.tree, q = S.qs[S.level];
  showCard(`<h2>⏭️ Jump the Question</h2>
    <p>Skip to question ${S.level + 2} for <b>${fmt(t.values[S.level + 1], t)}</b>. You won't win the <b>${fmt(t.values[S.level], t)}</b> for this question, and if you walk away next you leave with <b>${fmt(banked(), t)}</b>.</p>
    <button class="btn gold" id="jYes">Jump</button><button class="btn ghost" id="jNo">Not now</button>`);
  $('#jNo').onclick = hideCard;
  $('#jYes').onclick = () => {
    Snd.life(); spend('jump');
    S.jumped.push(S.level); S.level++; S.gone = []; S.selected = null; S.dd = false; S.ddMiss = null;
    save();
    showCard(`<h2>⏭️ Jumped!</h2><p>The answer to the jumped question was <b>${LETTERS[q.correct]}: ${esc(q.opts[q.correct])}</b>.</p>
      <button class="btn gold" id="closeCard">Next question</button>`);
    $('#closeCard').onclick = () => { hideCard(); nextQuestion(); };
    renderTop(); renderLifelines();
  };
}

/* ---------------- modal ---------------- */
function showCard(html, wide) { const c = $('#card'); c.className = 'card' + (wide ? ' wide' : ''); c.innerHTML = html; $('#modal').classList.add('show'); c.scrollTop = 0; }
function hideCard() { $('#modal').classList.remove('show'); }

/* ---------------- menu ---------------- */
const PEAK = `<svg class="peak" viewBox="0 0 120 70"><path d="M0 70 L38 22 L52 38 L74 6 L120 70Z" fill="#2a3383"/><path d="M74 6 L86 22 L80 21 L74 28 L68 21 L62 22Z" fill="#8fe3ff"/><path d="M38 22 L45 31 L38 30 L32 30Z" fill="#8fe3ff" opacity=".6"/><circle cx="74" cy="5" r="3" fill="#ffcf4a"/></svg>`;
function menu() {
  TTS.stop();
  if (introOn()) finishIntro();
  const saved = store.get(KEYS.save, null);
  const t = savedTree();
  const best = store.get(KEYS.best + (t.unit === 'points' ? '_pts' : ''), 0);
  const sv = saved && saved.qs ? upgrade(saved) : null;
  showCard(`${PEAK}<h1>CASH<span>MOUNTAIN</span></h1>
    <p>Answer ${t.values.length} questions to climb from ${fmt(t.values[0], t)} to the ${fmt(t.values[t.values.length - 1], t)} summit.</p>
    ${sv ? `<button class="btn gold" id="cont">Continue climb · Q${sv.level + 1} for ${fmt(sv.tree.values[sv.level], sv.tree)}</button>` : ''}
    <button class="btn ${sv ? 'ghost' : 'gold'}" id="newC">New climb</button>
    <button class="btn ghost" id="howTo">How to play</button>
    <div class="row2"><button class="btn ghost" id="treeEd">💰 Money tree</button><button class="btn ghost" id="lifeEd">🛟 Lifelines</button></div>
    <button class="btn ghost" id="editor">Question editor</button>
    ${best ? `<p class="muted">Best: ${fmt(best, t)}</p>` : ''}`);
  if (sv) $('#cont').onclick = () => { Snd.init(); resume(sv); };
  $('#newC').onclick = () => {
    if (sv) {
      showCard(`<h2>Start over?</h2><p>Your saved climb (question ${sv.level + 1}) will be lost.</p>
        <button class="btn gold" id="yes">Start a new climb</button><button class="btn ghost" id="no">Back</button>`);
      $('#yes').onclick = startNew; $('#no').onclick = menu;
    } else startNew();
  };
  $('#howTo').onclick = howTo;
  $('#treeEd').onclick = () => treeEditor();
  $('#lifeEd').onclick = lifeEditor;
  $('#editor').onclick = () => editor(1);
}
function howTo() {
  const t = savedTree(), lc = savedLifes(), n = t.values.length;
  const camps = t.safe.slice().sort((a, b) => a - b).map(i => `<b>${campName(i, t)}</b> (${fmt(t.values[i], t)})`);
  const lifes = LIFE_ORDER.filter(k => lc[k].on).map(k => `<li><b>${LIFELINES[k].name}</b>${lc[k].uses > 1 ? ` ×${lc[k].uses}` : ''}: ${LIFELINES[k].desc}</li>`).join('');
  showCard(`<h2>How to play</h2><ul class="rules">
    <li>Answer ${n} multiple-choice questions. Each one is worth more than the last, up to ${fmt(t.values[n - 1], t)}.</li>
    <li>Tap an answer, then <b>Lock it in</b>. Until you lock it in you can change your mind.</li>
    ${camps.length ? `<li>${camps.join(' and ')} ${camps.length > 1 ? 'are' : 'is'} safe. Once you pass one, a wrong answer only drops you back to it.</li>` : '<li>There are no safe havens: a wrong answer sends you back to zero.</li>'}
    <li>You can <b>${t.unit === 'points' ? 'stop' : 'walk away'}</b> before locking in and keep everything you've won so far.</li>
    ${lifes ? `<li>Your lifelines:<ul>${lifes}</ul></li>` : '<li>No lifelines. You are on your own!</li>'}
    <li>Your climb saves automatically, so you can close the page and continue later.</li>
  </ul><button class="btn gold" id="back">Back</button>`);
  $('#back').onclick = menu;
}
function startNew() {
  Snd.init();
  const t = savedTree(), lc = savedLifes();
  const r = buildClimb(t);
  if (r.error) { showCard(`<h2>Can't start</h2><p>${esc(r.error)}</p><button class="btn gold" id="back">Back</button>`); $('#back').onclick = menu; return; }
  S = freshState(r.qs, clone(t), lc); save(); hideCard();
  Snd.next(0); renderQuestion(true);
}
function resume(saved) {
  S = upgrade(saved);
  if (S.phase === 'reveal') { S.phase = 'question'; S.selected = null; }   // closed mid-reveal: let them answer again
  hideCard(); renderQuestion(true);
}

/* ---------------- money tree editor ---------------- */
function treeEditor(draft, msg) {
  const d = draft || savedTree();
  const n = d.values.length;
  const rows = d.values.map((v, i) => ({ v, i })).reverse().map(({ v, i }) => `
    <div class="rung"><span class="n">${i + 1}</span>
      <input type="number" min="1" step="1" inputmode="numeric" data-v="${i}" value="${v}">
      <label class="safechk"><input type="checkbox" data-s="${i}" ${d.safe.includes(i) ? 'checked' : ''} ${i === n - 1 ? 'disabled' : ''}> Safe</label></div>`).join('');
  showCard(`<h2>💰 Money tree</h2>
    <div class="seg"><button data-u="money" class="${d.unit === 'money' ? 'on' : ''}">Money</button><button data-u="points" class="${d.unit === 'points' ? 'on' : ''}">Points</button></div>
    ${d.unit === 'money' ? `<div class="form"><label>Currency symbol</label>
      <div class="row2"><input id="sym" maxlength="4" value="${esc(d.symbol || '')}" placeholder="$">
      <div class="chips">${['$', 'S$', '£', '€', '¥', '₩', 'RM'].map(s => `<button class="chip" data-sym="${s}">${s}</button>`).join('')}</div></div></div>` : '<p class="muted">Points mode: amounts show as points (e.g. 1,000 pts) and "walk away" becomes "stop here".</p>'}
    <div class="form"><label>Start from a preset</label><select id="preset"><option value="">Choose a preset…</option>
      ${Object.entries(TREE_PRESETS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}</select></div>
    <div class="row2"><button class="btn ghost" id="addR" ${n >= CM.maxRungs ? 'disabled' : ''}>＋ Add question at top</button><button class="btn ghost" id="delR" ${n <= CM.minRungs ? 'disabled' : ''}>－ Remove top</button></div>
    <p class="muted">${n} questions (${CM.minRungs}–${CM.maxRungs}). Amounts must go up each step. Tick <b>Safe</b> for guaranteed amounts.</p>
    <div class="rungs">${rows}</div>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <button class="btn gold" id="saveT">Save money tree</button>
    <button class="btn ghost" id="cancelT">Cancel</button>
    ${S && S.phase !== 'over' ? '<p class="muted">Your current climb keeps its own money tree. Changes apply to your next new climb.</p>' : ''}`, true);
  const read = () => {
    const x = clone(d);
    document.querySelectorAll('[data-v]').forEach(el => { x.values[+el.dataset.v] = Math.round(Number(el.value)); });
    x.safe = [...document.querySelectorAll('[data-s]')].filter(el => el.checked).map(el => +el.dataset.s);
    const sym = $('#sym'); if (sym) x.symbol = sym.value.trim();
    return x;
  };
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { const x = read(); x.unit = b.dataset.u; if (x.unit === 'money' && !x.symbol) x.symbol = '$'; treeEditor(x); });
  document.querySelectorAll('[data-sym]').forEach(b => b.onclick = () => { $('#sym').value = b.dataset.sym; });
  $('#preset').onchange = e => { if (e.target.value) treeEditor(clone(TREE_PRESETS[e.target.value])); };
  $('#addR').onclick = () => { const x = read(); const top = x.values[x.values.length - 1] || 1000; x.values.push(Math.round(top * 2)); treeEditor(x); };
  $('#delR').onclick = () => { const x = read(); x.values.pop(); x.safe = x.safe.filter(i => i < x.values.length - 1); treeEditor(x); };
  $('#saveT').onclick = () => {
    const x = read();
    x.safe = x.safe.filter(i => i < x.values.length - 1);
    const bad = x.values.findIndex((v, i) => !Number.isFinite(v) || v <= 0 || (i > 0 && v <= x.values[i - 1]));
    if (bad >= 0) { treeEditor(x, `Question ${bad + 1} must be a whole number bigger than question ${bad || 1}${bad ? '' : ' (and above 0)'}.`); return; }
    store.set(KEYS.tree, x);
    if (!S || S.phase === 'over') { renderTop(); renderLifelines(); }
    menu();
  };
  $('#cancelT').onclick = menu;
}

/* ---------------- lifeline editor ---------------- */
function lifeEditor() {
  const lc = savedLifes();
  showCard(`<h2>🛟 Lifelines</h2>
    <p class="muted">Turn lifelines on or off and choose how many times each can be used in a climb.</p>
    <div class="lifelist">${LIFE_ORDER.map(k => {
      const L = LIFELINES[k];
      return `<div class="lifeitem${lc[k].on ? ' on' : ''}">
        <label class="lhead"><input type="checkbox" data-on="${k}" ${lc[k].on ? 'checked' : ''}>${L.icon !== L.name ? `<span class="licon">${L.icon}</span>` : ''}<b>${L.name}</b></label>
        <p>${L.desc}</p>
        <label class="uses">Uses per climb <select data-uses="${k}">${[1, 2, 3].map(u => `<option ${u === lc[k].uses ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      </div>`;
    }).join('')}</div>
    <button class="btn gold" id="saveL">Save lifelines</button>
    <button class="btn ghost" id="resetL">Back to classic three</button>
    <button class="btn ghost" id="cancelL">Cancel</button>
    ${S && S.phase !== 'over' ? '<p class="muted">Your current climb keeps its lifelines. Changes apply to your next new climb.</p>' : ''}`, true);
  document.querySelectorAll('[data-on]').forEach(c => c.onchange = () => c.closest('.lifeitem').classList.toggle('on', c.checked));
  $('#saveL').onclick = () => {
    const out = {};
    for (const k of LIFE_ORDER) out[k] = { on: $(`[data-on="${k}"]`).checked, uses: +$(`[data-uses="${k}"]`).value };
    store.set(KEYS.lifes, out);
    if (!S || S.phase === 'over') renderLifelines();
    menu();
  };
  $('#resetL').onclick = () => { store.del(KEYS.lifes); lifeEditor(); };
  $('#cancelL').onclick = menu;
}

/* ---------------- question editor ---------------- */
function editor(lvl, editId, search, allLv) {
  lvl = +lvl || 1;
  const list = customList();
  const useB = store.get(KEYS.useBuiltin, true);
  const p = pool(), bp = builtinPool();
  const mine = list.filter(q => q.lvl === lvl);
  const editing = editId ? list.find(q => q.id === editId) : null;
  const val = i => (editing ? esc(editing.a[i]) : '');
  const term = (search || '').trim().toLowerCase();
  const numTerm = /^#?\d+$/.test(term) ? +term.replace('#', '') : null;
  const rows = dbRows();
  const lvRows = rows.filter(q => q.lvl === lvl);
  const db = rows.filter(q => (allLv || numTerm !== null || q.lvl === lvl) && (!term || (numTerm !== null ? q.num === numTerm :
    q.q.toLowerCase().includes(term) || q.a.some(x => x.toLowerCase().includes(term)))));
  const shown = db.slice(0, 200);
  const nEdits = Object.keys(dbEdits()).length;
  showCard(`<h2>Question editor</h2>
    <label class="switch"><input type="checkbox" id="useB" ${useB ? 'checked' : ''}> Use the question database (${Object.values(bp).reduce((s, a) => s + a.length, 0).toLocaleString()} questions)</label>
    <div class="form"><label>Question level (1 = easiest, 15 = hardest)</label>
      <select id="lvlSel">${LEVELS.map(l => `<option value="${l}" ${l === lvl ? 'selected' : ''}>Level ${l} (${bandOf(l)}) — ${p[l].length} in play</option>`).join('')}</select></div>
    <div class="form">
      <label>${editing ? 'Edit your question' : `Add your own question for level ${lvl}`}</label>
      <textarea id="fq" rows="2" placeholder="Question">${editing ? esc(editing.q) : ''}</textarea>
      <input id="f0" class="right" placeholder="Correct answer" value="${val(0)}">
      <input id="f1" placeholder="Wrong answer 1" value="${val(1)}">
      <input id="f2" placeholder="Wrong answer 2" value="${val(2)}">
      <input id="f3" placeholder="Wrong answer 3" value="${val(3)}">
      ${editing ? `<label>Level</label><select id="fl">${LEVELS.map(l => `<option value="${l}" ${l === editing.lvl ? 'selected' : ''}>Level ${l}</option>`).join('')}</select>` : ''}
      <div class="row2"><button class="btn gold" id="fsave">${editing ? 'Save changes' : 'Add question'}</button>${editing ? '<button class="btn ghost" id="fcancel">Cancel</button>' : ''}</div>
    </div>
    <h2 style="margin-top:16px">Your level ${lvl} questions (${mine.length})</h2>
    <div class="qlist">${mine.length ? mine.map(q => `<div class="qitem"><div>${esc(q.q)}<small>✓ ${esc(q.a[0])}</small></div><button data-e="${q.id}">Edit</button><button data-d="${q.id}">✕</button></div>`).join('') : '<div class="empty">None yet. Your answers get shuffled into a random A–D order.</div>'}</div>
    <details ${term || allLv ? 'open' : ''} id="dbDetails"><summary class="muted">Database questions for level ${lvl} (${lvRows.filter(q => !q.hidden).length}${lvRows.some(q => q.hidden) ? `, ${lvRows.filter(q => q.hidden).length} hidden` : ''})</summary>
      <div class="form"><input id="dbSearch" placeholder="Search words, or #number…" value="${esc(search || '')}">
        <label class="switch"><input type="checkbox" id="allLv" ${allLv ? 'checked' : ''}> Search all levels</label></div>
      <div class="qlist">${shown.map(q => `<div class="qitem${q.hidden ? ' hiddenq' : ''}"><div><span class="muted">#${q.num} · L${q.lvl}</span>${q.edited ? ' <span class="badge">edited</span>' : ''}${q.hidden ? ' <span class="badge off">hidden</span>' : ''} ${esc(q.q)}<small>✓ ${LETTERS[q.correct]}: ${esc(q.a[q.correct])}</small></div>
        <button data-dbe="${q.num}">Edit</button><button data-dbh="${q.num}" title="${q.hidden ? 'Put back in the game' : 'Remove from the game'}">${q.hidden ? 'Restore' : 'Hide'}</button></div>`).join('') || '<div class="empty">No matches.</div>'}
      ${db.length > shown.length ? `<div class="empty">…and ${db.length - shown.length} more. Search to narrow it down.</div>` : ''}</div>
      <p class="muted">${nEdits ? `You have changed ${nEdits} database question${nEdits === 1 ? '' : 's'}. ` : ''}Edits are saved in this browser. To make them permanent on your website, download the updated question file and upload it in place of <b>mountain-questions.js</b>.</p>
      <div class="row2"><button class="btn gold" id="dlDb">⬇ Download updated question file</button>${nEdits ? '<button class="btn danger" id="undoDb">Undo all database edits</button>' : ''}</div>
    </details>
    <div class="row2"><button class="btn ghost" id="exp">Export my questions</button><button class="btn ghost" id="imp">Import</button></div>
    <input type="file" id="impFile" accept=".json,application/json" hidden>
    <button class="btn ghost" id="resetSeen">Reset "already seen" questions</button>
    <button class="btn gold" id="done">Done</button>`, true);
  $('#useB').onchange = e => { store.set(KEYS.useBuiltin, e.target.checked); editor(lvl); };
  $('#lvlSel').onchange = e => editor(+e.target.value);
  const s = $('#dbSearch');
  const back = () => { editor(lvl, null, search, allLv); const d = $('#dbDetails'); if (d) d.open = true; };
  if (s) { s.onkeydown = e => { if (e.key === 'Enter') editor(lvl, null, s.value, allLv); }; s.onchange = () => editor(lvl, null, s.value, allLv); if (term) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
  $('#allLv').onchange = e => editor(lvl, null, search, e.target.checked);
  document.querySelectorAll('[data-dbe]').forEach(b => b.onclick = () => dbEdit(+b.dataset.dbe, back));
  document.querySelectorAll('[data-dbh]').forEach(b => b.onclick = () => {
    const num = +b.dataset.dbh, ed = dbEdits(), cur = dbRows().find(r => r.num === num);
    const e = Object.assign({}, ed[num] || {});
    if (cur.hidden) delete e.hidden; else e.hidden = true;
    if (Object.keys(e).length) ed[num] = e; else delete ed[num];
    setDbEdits(ed); back();
  });
  $('#dlDb').onclick = downloadDb;
  if ($('#undoDb')) $('#undoDb').onclick = () => { if (confirm('Undo every change you made to database questions?')) { setDbEdits({}); back(); } };
  $('#fsave').onclick = () => {
    const q = $('#fq').value.trim(), a = [0, 1, 2, 3].map(i => $('#f' + i).value.trim());
    if (!q || a.some(x => !x)) { alert('Fill in the question and all four answers.'); return; }
    if (new Set(a.map(x => x.toLowerCase())).size < 4) { alert('All four answers need to be different.'); return; }
    const all = customList();
    if (editing) { const it = all.find(x => x.id === editing.id); if (it) { it.q = q; it.a = a; it.lvl = +$('#fl').value; } }
    else all.push({ id: 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q, a, lvl });
    store.set(KEYS.custom, all); editor(editing ? +$('#fl').value : lvl);
  };
  if (editing) $('#fcancel').onclick = () => editor(lvl);
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editor(lvl, b.dataset.e));
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
    if (!confirm('Delete this question?')) return;
    store.set(KEYS.custom, customList().filter(x => x.id !== b.dataset.d)); editor(lvl);
  });
  $('#resetSeen').onclick = () => { store.set(KEYS.used, []); alert('Done. Every question can come up again.'); };
  $('#exp').onclick = () => {
    const blob = new Blob([JSON.stringify(customList(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cash-mountain-my-questions.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#imp').onclick = () => $('#impFile').click();
  $('#impFile').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    file.text().then(txt => {
      let data; try { data = JSON.parse(txt); } catch (err) { alert('That file is not valid JSON.'); return; }
      if (!Array.isArray(data)) { alert('Expected a list of questions.'); return; }
      const toLvl = x => +x.lvl || { easy: 3, medium: 8, hard: 13 }[x.band] || 0;
      const ok = data.filter(x => x && typeof x.q === 'string' && Array.isArray(x.a) && x.a.length === 4 && toLvl(x) >= 1 && toLvl(x) <= 15);
      const all = customList(), ids = new Set(all.map(x => x.id));
      ok.forEach(x => { let id = x.id; if (!id || ids.has(id)) id = 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); ids.add(id); all.push({ id, q: x.q, a: x.a.map(String), lvl: toLvl(x) }); });
      store.set(KEYS.custom, all);
      alert(`Imported ${ok.length} question${ok.length === 1 ? '' : 's'}${data.length - ok.length ? ` (skipped ${data.length - ok.length} invalid)` : ''}.`);
      editor(lvl);
    });
  };
  $('#done').onclick = () => (S && S.phase !== 'over' ? hideCard() : menu());
}

/* ---------------- edit a database question ---------------- */
function dbEdit(num, back) {
  const cur = dbRows().find(r => r.num === num), orig = dbOriginal(num);
  if (!cur) return back();
  showCard(`<h2>Edit question #${num}</h2>
    ${cur.edited ? '<p class="muted">This question has your edits. <b>Undo my changes</b> puts it back the way it is in the file.</p>' : ''}
    <div class="form">
      <label>Question</label><textarea id="dq" rows="3">${esc(cur.q)}</textarea>
      <label>Answers (tick the correct one)</label>
      ${LETTERS.map((L, i) => `<div class="ansedit"><label class="radio"><input type="radio" name="dc" value="${i}" ${i === cur.correct ? 'checked' : ''}><b>${L}</b></label><input id="da${i}" value="${esc(cur.a[i])}"></div>`).join('')}
      <label>Level</label><select id="dl">${LEVELS.map(l => `<option value="${l}" ${l === cur.lvl ? 'selected' : ''}>Level ${l} (${bandOf(l)})</option>`).join('')}</select>
      <label>"Did you know?" comment (optional, shown after the answer)</label><textarea id="dn" rows="3">${esc(cur.note)}</textarea>
      <label class="switch"><input type="checkbox" id="dh" ${cur.hidden ? 'checked' : ''}> Hide this question from the game</label>
    </div>
    <button class="btn gold" id="dSave">Save</button>
    ${cur.edited ? '<button class="btn danger" id="dUndo">Undo my changes</button>' : ''}
    <button class="btn ghost" id="dCancel">Cancel</button>`, true);
  $('#dCancel').onclick = back;
  if ($('#dUndo')) $('#dUndo').onclick = () => { const ed = dbEdits(); delete ed[num]; setDbEdits(ed); back(); };
  $('#dSave').onclick = () => {
    const q = $('#dq').value.trim(), a = LETTERS.map((_, i) => $('#da' + i).value.trim());
    if (!q || a.some(x => !x)) { alert('Fill in the question and all four answers.'); return; }
    if (new Set(a.map(x => x.toLowerCase())).size < 4) { alert('All four answers need to be different.'); return; }
    const next = { q, a, correct: +document.querySelector('input[name="dc"]:checked').value, lvl: +$('#dl').value, note: $('#dn').value.trim() };
    const diff = {};
    for (const k of Object.keys(next)) if (JSON.stringify(next[k]) !== JSON.stringify(orig[k])) diff[k] = next[k];
    if ($('#dh').checked) diff.hidden = true;
    const ed = dbEdits();
    if (Object.keys(diff).length) ed[num] = diff; else delete ed[num];
    setDbEdits(ed); back();
  };
}
// Build a new mountain-questions.js with your edits baked in (hidden questions left out).
function downloadDb() {
  const rows = dbRows().filter(r => !r.hidden);
  const lines = ['/* Cash Mountain — question database',
    `   ${rows.length} questions (exported from the in-game editor, ${new Date().toISOString().slice(0, 10)}).`,
    '   Format: [id, level 1-15, question, [A, B, C, D], correct index 0-3 (A=0), comment]',
    '   Each question is only used on its own level of the money ladder. */',
    'const CM_QUESTIONS = ['];
  for (const r of rows) lines.push('  ' + JSON.stringify([r.num, r.lvl, r.q, r.a, r.correct, r.note || '']) + ',');
  lines.push('];');
  const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/javascript' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mountain-questions.js'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// After you upload a new question file, edits that are already in it are dropped automatically.
function pruneDbEdits() {
  const ed = dbEdits(); let changed = false;
  for (const k of Object.keys(ed)) {
    const o = dbOriginal(+k);
    if (!o) { delete ed[k]; changed = true; continue; }
    for (const f of Object.keys(ed[k])) if (f !== 'hidden' && JSON.stringify(ed[k][f]) === JSON.stringify(o[f])) { delete ed[k][f]; changed = true; }
    if (!Object.keys(ed[k]).length) { delete ed[k]; changed = true; }
  }
  if (changed) setDbEdits(ed);
}

/* ---------------- wiring ---------------- */
function paintToggles() {
  $('#muteBtn').textContent = Snd.on ? '🔊' : '🔇';
  $('#ttsBtn').classList.toggle('off', !TTS.on);
}
window.addEventListener('DOMContentLoaded', () => {
  $('#lockBtn').onclick = lockIn;
  $('#qbox').onclick = () => { if (S && introOn()) { TTS.stop(); finishIntro(); } };
  $('#cancelBtn').onclick = () => { S.selected = null; renderQuestion(false); save(); };
  $('#homeBtn').onclick = () => { if (!S || S.phase !== 'reveal') menu(); };
  $('#muteBtn').onclick = () => { Snd.init(); Snd.on = !Snd.on; store.set(KEYS.sound, Snd.on); paintToggles(); };
  $('#ttsBtn').onclick = () => {
    TTS.on = !TTS.on; store.set(KEYS.tts, TTS.on); paintToggles();
    if (TTS.on && S && S.phase === 'question' && !introOn()) TTS.say(fullReadout()); else if (!TTS.on) TTS.stop();
  };
  $('#ladderToggle').onclick = () => {
    const ol = document.createElement('ol'); renderLadder(ol);
    showCard(`<h2>The Mountain</h2><ol class="ladderModal" style="text-align:left">${ol.innerHTML}</ol>
      <button class="btn gold" id="closeCard">Back</button>`);
    $('#closeCard').onclick = hideCard;
  };
  window.addEventListener('keydown', e => {
    if ($('#modal').classList.contains('show') || !S || S.phase !== 'question') return;
    const k = e.key.toUpperCase();
    if (LETTERS.includes(k)) select(LETTERS.indexOf(k));
    else if (e.key === 'Enter') lockIn();
  });
  paintToggles();
  pruneDbEdits();
  S = null;
  // placeholder screen behind the menu
  $('#qtext').textContent = 'Can you reach the summit?';
  $('#answers').innerHTML = LETTERS.map(l => `<button class="ans" disabled><span class="k">${l}</span><span>…</span></button>`).join('');
  renderTop(); renderLifelines();
  document.querySelectorAll('.life').forEach(b => { b.disabled = true; });
  menu();
});
