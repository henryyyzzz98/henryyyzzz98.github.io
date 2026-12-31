/* Daub Club: single-player bingo with endless generated levels.
   Things you may want to tune are all in this first block. */

const START_POINTS = 300;
const PAY = { daub: 4, quick: 2, quickMs: 2500, maxStreak: 3, bonusSquare: 15, line: 10, clear: 40, perBallLeft: 4, jackpot: 3 };
const PRICE_RISE = 1.5;          // each reuse in one level multiplies the price
const HALL_RISE = .2;            // prices go up by this share in each new hall...
const HALL_RISE_MAX = 3;         // ...until they reach this many times the listed cost
const AUTO_DRAW_MS = 2600;

const POWERS = [
  { id: 'extra',  name: '3 more balls',  cost: 200, unlock: 1, text: 'Adds three draws to this level.' },
  { id: 'letter', name: 'Pick a letter', cost: 100, unlock: 1, text: 'Next ball comes from the letter you choose.' },
  { id: 'pick',   name: 'Pick of three', cost: 150, unlock: 2, text: 'Draw three balls and keep one.' },
  { id: 'shake',  name: 'Shake out',     cost: 150, unlock: 3, text: 'Removes up to 4 useless balls from the cage.' },
  { id: 'swap',   name: 'Swap',          cost: 200, unlock: 4, text: 'Trade two squares that touch, ink and all.' },
  { id: 'wild',   name: 'Wild daub',     cost: 350, unlock: 5, text: 'Marks any square you like, even frozen.' },
];
// Colour and line drawing on each power-up's orb (24 x 24 grid).
const POWER_ART = {
  extra:  ['#1f9e5a', 'M12 5v14M5 12h14'],
  letter: ['#2f6bea', 'M8 5h5a3.4 3.4 0 0 1 0 7H8zM8 12h6a3.5 3.5 0 0 1 0 7H8z'],
  pick:   ['#f7a014', 'M12 4a3.5 3.5 0 1 0 .01 0M6.5 13a3.5 3.5 0 1 0 .01 0M17.5 13a3.5 3.5 0 1 0 .01 0'],
  shake:  ['#8a4fd6', 'M4 9l4-4 4 4 4-4 4 4M4 17l4-4 4 4 4-4 4 4'],
  swap:   ['#0fa3b8', 'M4 8h15l-4-4M20 16H5l4 4'],
  wild:   ['#e0352b', 'M12 3.5c3.6 4.6 5.6 7.4 5.6 10.4a5.6 5.6 0 0 1-11.2 0c0-3 2-5.8 5.6-10.4z'],
};

// Every 10 levels moves to the next hall. After the last one they repeat as II, III and so on.
const HALLS = [
  { name: 'Pier Pavilion',  bg: '#ffc629', fg: '#2a1a4a', sheet: '#2a3fbf', ink: '#ef3f87', tint: '#ffe488' },
  { name: 'Winter Garden',  bg: '#17644f', fg: '#ffffff', sheet: '#0b3a2e', ink: '#ff7a45', tint: '#bfe8c9' },
  { name: 'The Astoria',    bg: '#cf2c58', fg: '#ffffff', sheet: '#5b0f3a', ink: '#5b86ff', tint: '#ffc6d7' },
  { name: 'The Lido',       bg: '#7fd1de', fg: '#0c2f4a', sheet: '#0d5c8c', ink: '#ff6a3d', tint: '#bfeaf0' },
  { name: 'Tivoli Rooms',   bg: '#6a2f9c', fg: '#ffffff', sheet: '#35104f', ink: '#2cc487', tint: '#e0c6f7' },
  { name: 'Orchard Social', bg: '#f58a3c', fg: '#3a1405', sheet: '#8a2409', ink: '#9470ff', tint: '#ffd1a8' },
  { name: 'Skyline Club',   bg: '#2a53d8', fg: '#ffffff', sheet: '#12246b', ink: '#ff6b57', tint: '#c6d4ff' },
  { name: 'Rose Ballroom',  bg: '#f4a3c0', fg: '#40102c', sheet: '#a3195b', ink: '#27b3c4', tint: '#ffcbdd' },
];

const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const BALL_COLOURS = ['#2f6bea', '#e0352b', '#8b8798', '#1f9e5a', '#f7a014'];

// Squares to fill are marked #. Add your own shapes here and they join the rotation from level 11.
const SHAPES = {
  'four corners':  '#...# ..... ..... ..... #...#',
  'X':             '#...# .#.#. ..#.. .#.#. #...#',
  'plus sign':     '..#.. ..#.. ##### ..#.. ..#..',
  'picture frame': '##### #...# #...# #...# #####',
  'diamond':       '..#.. .#.#. #...# .#.#. ..#..',
  'small box':     '..... .###. .#.#. .###. .....',
  'letter T':      '##### ..#.. ..#.. ..#.. ..#..',
  'letter L':      '#.... #.... #.... #.... #####',
  'letter H':      '#...# #...# ##### #...# #...#',
  'letter Z':      '##### ...#. ..#.. .#... #####',
  'letter U':      '#...# #...# #...# #...# #####',
  'letter E':      '##### #.... ####. #.... #####',
  'heart':         '.#.#. ##### ##### .###. ..#..',
  'arrow':         '..#.. .###. #.#.# ..#.. ..#..',
  'hourglass':     '##### .###. ..#.. .###. #####',
  'stairs':        '#.... ##... .##.. ..##. ...##',
  'bow tie':       '#...# ##.## ##### ##.## #...#',
  'checkerboard':  '#.#.# .#.#. #.#.# .#.#. #.#.#',
  'windmill':      '##..# .#.## ..#.. ##.#. #..##',
  'top and tail':  '##### ..... ..... ..... #####',
};
const JACKPOT_SHAPES = ['picture frame', 'checkerboard', 'heart', 'bow tie', 'hourglass'];

/* ---------- rules (no page code in this part) ---------- */

const maskOf = s => [...s.replace(/ /g, '')].flatMap((c, i) => c === '#' ? [i] : []);
const LINES = [];
for (let i = 0; i < 5; i++) {
  LINES.push([0, 1, 2, 3, 4].map(j => i * 5 + j));
  LINES.push([0, 1, 2, 3, 4].map(j => j * 5 + i));
}
LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

const neighbours = p => {
  const r = p / 5 | 0, c = p % 5, out = [];
  if (r > 0) out.push(p - 5);
  if (r < 4) out.push(p + 5);
  if (c > 0) out.push(p - 1);
  if (c < 4) out.push(p + 1);
  return out;
};

function seeded(seed) {
  let a = Math.imul(seed + 1, 0x9E3779B1) >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd() * (i + 1) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = n => Array.from({ length: n }, (_, i) => i);

// A symmetrical shape nobody has drawn by hand, for the long run of levels.
function inventShape(rnd, size) {
  const flip = p => (p / 5 | 0) * 5 + 4 - p % 5;
  const drop = p => (4 - (p / 5 | 0)) * 5 + p % 5;
  const turn = p => (p % 5) * 5 + 4 - (p / 5 | 0);
  const orbit = [
    p => [p, flip(p)],
    p => [p, flip(p), drop(p), flip(drop(p))],
    p => [p, turn(p), turn(turn(p)), turn(turn(turn(p)))],
  ][rnd() * 3 | 0];
  const set = new Set();
  for (const p of shuffle(range(25).filter(p => p !== 12), rnd)) {
    if (set.size >= size) break;
    orbit(p).forEach(q => set.add(q));
  }
  return [...set].sort((a, b) => a - b);
}

// How many balls a level needs, in one simulated game.
function simulate(L, size, rnd) {
  const per = size / 5, when = new Array(size + L.duds);
  shuffle(range(size + L.duds), rnd).forEach((ball, i) => { when[ball] = i + 1; });
  const lineTimes = [];
  let best = Infinity;
  for (let k = 0; k < L.cards; k++) {
    const t = new Array(25);
    for (let c = 0; c < 5; c++) {
      const slots = shuffle(range(per), rnd);
      for (let r = 0; r < 5; r++) t[r * 5 + c] = when[c * per + slots[r]];
    }
    if (L.free) t[12] = 0;
    for (const p of L.inked) t[p] = 0;
    const raw = t.slice();
    for (const p of L.ice) t[p] = Math.max(raw[p], Math.min(...neighbours(p).map(q => raw[q])));
    if (L.goal.type === 'lines') for (const l of LINES) lineTimes.push(Math.max(...l.map(p => t[p])));
    else best = Math.min(best, Math.max(...L.goal.mask.map(p => t[p])));
  }
  if (L.goal.type === 'lines') return lineTimes.sort((a, b) => a - b)[L.goal.k - 1];
  return best;
}

const levelCache = {};
/* Builds level n. The same number always gives the same level. The ball limit comes from
   simulated games, so a level can be tough but is always winnable, however high you go. */
function makeLevel(n) {
  if (levelCache[n]) return levelCache[n];
  const rnd = seeded(n), roll = (a, b) => a + (rnd() * (b - a + 1) | 0);
  const lines = k => ({ type: 'lines', k });
  const shape = name => ({ type: 'mask', name, mask: maskOf(SHAPES[name]) });
  const L = { n, jackpot: n % 10 === 0, cards: 1, free: true, ice: [], inked: [], duds: 0, goal: null };
  let ice = 0, dudShare = 0;

  const taught = {
    1: () => { L.goal = lines(1); },
    2: () => { L.goal = shape('four corners'); },
    3: () => { L.goal = lines(2); },
    4: () => { L.goal = shape('X'); },
    5: () => { L.goal = lines(3); L.cards = 2; },
    6: () => { L.goal = shape('letter T'); dudShare = .15; },
    7: () => { L.goal = lines(2); ice = 4; },
    8: () => { L.goal = shape('diamond'); },
    9: () => { L.goal = lines(2); L.free = false; },
    10: () => { L.goal = shape('picture frame'); },
  };
  if (taught[n]) taught[n]();
  else {
    if (L.jackpot) {
      const pick = roll(0, JACKPOT_SHAPES.length);
      L.goal = pick === JACKPOT_SHAPES.length
        ? { type: 'mask', name: 'whole card', mask: range(25) }
        : shape(JACKPOT_SHAPES[pick]);
    } else if (rnd() < .35) L.goal = lines(roll(2, Math.min(6, 3 + (n / 20 | 0))));
    else if (rnd() < .5) { const names = Object.keys(SHAPES); L.goal = shape(names[roll(0, names.length - 1)]); }
    else L.goal = { type: 'mask', name: `house special ${n}`, mask: inventShape(rnd, roll(7, Math.min(16, 10 + (n / 15 | 0)))) };

    const most = n < 20 ? 1 : n < 50 ? 2 : 3, least = n < 20 ? 0 : n < 60 ? 1 : 2;
    for (const t of shuffle(['cards', 'ice', 'duds', 'free'], rnd).slice(0, roll(least, most))) {
      if (t === 'cards') { L.cards = 2; if (L.goal.type === 'lines') L.goal.k += 1; }
      if (t === 'ice') ice = roll(3, Math.min(6, 4 + (n / 25 | 0)));
      if (t === 'duds') dudShare = .12 + rnd() * .14;
      if (t === 'free') L.free = false;
    }
  }
  // Frozen squares never touch, so ice can always be broken.
  for (const p of shuffle(range(25).filter(p => p !== 12), rnd)) {
    if (L.ice.length >= ice) break;
    if (!neighbours(p).some(q => L.ice.includes(q) || (L.free && q === 12))) L.ice.push(p);
  }

  // Chance of clearing without power-ups: about 9 in 10 at first, easing down to about 1 in 5.
  const breather = n > 10 && n % 10 <= 2 && n % 10 > 0 ? .12 : 0;
  const chance = Math.min(.92, .2 + .72 * Math.exp(-(n - 1) / 22) + breather);
  const mostOfCage = n <= 10 ? .9 : .82;   // never let a level nearly empty the cage
  const g = L.goal, longest = 26 + Math.min(n, 30) * .4;
  const sizes = g.type === 'lines' ? [75, 60, 50, 45, 40, 35] : [n <= 10 ? 35 : [45, 40, 35][roll(0, 2)]];
  // Squares of the shape that may start inked, so big shapes stay possible.
  const spare = g.type === 'mask' ? shuffle(g.mask.filter(p => !(L.free && p === 12) && !L.ice.includes(p) && !neighbours(p).some(q => L.ice.includes(q))), rnd) : [];
  const keepOpen = Math.max(4, Math.ceil(g.type === 'mask' ? g.mask.length * .4 : 0));
  const open = () => g.mask.filter(p => !(L.free && p === 12) && !L.inked.includes(p)).length;
  for (let i = 0; i < sizes.length;) {
    const size = sizes[i], pool = size + (L.duds = Math.round(size * dudShare));
    const times = range(700).map(() => simulate(L, size, rnd)).sort((a, b) => a - b);
    const at = share => times[Math.floor(share * chance * times.length)];
    L.size = size;
    L.balls = Math.min(pool - 1, at(1));
    // Balls you must have left for two and three stars, also taken from the simulated games.
    L.two = Math.max(1, L.balls - at(.6));
    L.three = Math.max(L.two + 1, L.balls - at(.25));
    if (L.balls > pool * mostOfCage) {
      if (g.type === 'lines' && g.k > 1) { g.k--; continue; }
      if (g.type === 'mask' && spare.length && open() > keepOpen) { L.inked.push(spare.pop()); continue; }
    }
    if (L.balls <= longest) break;
    i++;
  }
  return levelCache[n] = L;
}

function deal(L) {
  const pools = range(5).map(c => shuffle(range(15).map(i => c * 15 + i + 1)).slice(0, L.size / 5));
  const cards = range(L.cards).map(() => {
    const cols = pools.map(p => shuffle(p.slice()).slice(0, 5));
    const cells = range(25).map(p => ({ n: cols[p % 5][p / 5 | 0], d: false, b: false }));
    if (L.free) cells[12] = { n: 0, d: true, b: false };
    for (const p of L.inked) cells[p].d = true;
    shuffle(range(25).filter(p => p !== 12 && !L.inked.includes(p))).slice(0, 3).forEach(p => { cells[p].b = true; });
    const card = { cells, ice: L.ice.slice(), lines: [] };
    card.lines = linesOn(card);
    return card;
  });
  return {
    lv: L.n, cards, cage: shuffle([...pools.flat(), ...new Array(L.duds).fill(0)]), all: pools.flat(),
    left: L.balls, total: L.balls, hist: [], waiting: false, streak: 0, used: {}, earned: 0, spent: 0, mode: null, result: null,
  };
}

const linesOn = card => LINES.flatMap((l, i) => l.every(p => card.cells[p].d) ? [i] : []);
function progress(L, G) {
  if (L.goal.type === 'lines') return { have: G.cards.reduce((s, c) => s + linesOn(c).length, 0), need: L.goal.k };
  return { have: Math.max(...G.cards.map(c => L.goal.mask.filter(p => c.cells[p].d).length)), need: L.goal.mask.length };
}
const stillWanted = G => new Set(G.cards.flatMap(c => c.cells.filter(x => !x.d).map(x => x.n)));
const starsFor = (L, G) => G.left >= L.three ? 3 : G.left >= L.two ? 2 : 1;
const priceOf = (p, G) => {
  const hall = Math.min(HALL_RISE_MAX, 1 + Math.floor((G.lv - 1) / 10) * HALL_RISE);
  return Math.round(p.cost * hall * PRICE_RISE ** (G.used[p.id] || 0) / 5) * 5;
};

/* ---------- page ---------- */

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const KEY = 'daubclub.v1';
  const fresh = () => ({ top: 1, points: START_POINTS, stars: {}, opts: { sound: true, voice: false, daub: false }, game: null });
  let save = fresh();
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && old.top) save = { ...save, ...old, opts: { ...save.opts, ...old.opts } };
  } catch (e) { /* no saved game */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage blocked */ } };

  let L, G, calledAt = 0, autoTimer = 0, menuHall = 0;
  const hallOf = n => Math.floor((n - 1) / 10);
  const hallName = h => {
    const round = Math.floor(h / HALLS.length) + 1;
    const roman = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let left = round, s = '';
    if (round > 1) for (const [v, r] of roman) while (left >= v) { s += r; left -= v; }
    return HALLS[h % HALLS.length].name + (s ? ' ' + s : '');
  };
  const letterOf = n => (n - 1) / 15 | 0;
  const ballName = n => n ? `${LETTERS[letterOf(n)]} ${n}` : 'Dud';

  /* sound */
  let audio;
  function beep(freqs, len = .09, type = 'triangle') {
    if (!save.opts.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      freqs.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * len * .8;
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(.12, t);
        g.gain.exponentialRampToValueAtTime(.001, t + len);
        o.connect(g).connect(audio.destination);
        o.start(t); o.stop(t + len);
      });
    } catch (e) { /* no audio */ }
  }
  function speak(n) {
    if (!save.opts.voice || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(n ? ballName(n) : 'Dud'));
  }

  /* shiny balls on canvas: each is a coloured sphere, a label that turns, and a fixed highlight */
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mix = (hex, to, t) => {
    const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `rgb(${v.map(x => Math.round(x + (to - x) * t)).join()})`;
  };
  function paintBall(c, n, x, y, r, angle) {
    const col = n ? BALL_COLOURS[letterOf(n)] : '#6c667c';
    const g = c.createRadialGradient(x - r * .3, y - r * .45, r * .05, x, y, r);
    g.addColorStop(0, mix(col, 255, .5)); g.addColorStop(.45, col); g.addColorStop(1, mix(col, 0, .55));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    if (n) {
      c.save(); c.translate(x, y); c.rotate(angle);
      c.fillStyle = '#f4f2f9'; c.beginPath(); c.arc(0, 0, r * .56, 0, 7); c.fill();
      c.fillStyle = '#1b1530'; c.font = `800 ${r * .72}px Archivo, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(n, 0, r * .05); c.restore();
    }
    const s = c.createRadialGradient(x - r * .26, y - r * .62, 0, x - r * .26, y - r * .62, r * .48);
    s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = s; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }

  /* the globe holds exactly the balls still in the cage, and tumbles whenever one is drawn */
  const Globe = (() => {
    const cv = $('globe'), c = cv.getContext('2d');
    let balls = [], r = .13, stir = 0, quiet = 0, raf = 0;
    function step() {
      for (const b of balls) {
        b.vy += .0022;
        if (stir > 0) {                       // an air jet from below throws the balls up the middle
          const jet = Math.max(0, 1 - Math.abs(b.x) * 1.6) * Math.max(0, .5 + b.y);
          b.vy -= jet * .016 * (.4 + Math.random());
          b.vx += (Math.random() - .5) * .014 + .0012;
        }
        b.vx *= .985; b.vy *= .985;
        b.x += b.vx; b.y += b.vy; b.a += b.vx / r;
      }
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
          const p = balls[i], q = balls[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || .001;
          if (d >= 2 * r) continue;
          const nx = dx / d, ny = dy / d, push = (2 * r - d) / 2, hit = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
          p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push;
          if (hit > 0) { const k = hit * .7; p.vx -= k * nx; p.vy -= k * ny; q.vx += k * nx; q.vy += k * ny; }
        }
        for (const b of balls) {
          const d = Math.hypot(b.x, b.y), far = .97 - r;
          if (d <= far) continue;
          const nx = b.x / d, ny = b.y / d, out = b.vx * nx + b.vy * ny;
          b.x = nx * far; b.y = ny * far;
          if (out > 0) { b.vx -= 1.4 * out * nx; b.vy -= 1.4 * out * ny; }
        }
      }
      if (stir > 0) stir--;
    }
    function paint() {
      const size = cv.clientWidth, dpr = Math.min(3, devicePixelRatio || 1), px = Math.round(size * dpr);
      if (!px) return;
      if (cv.width !== px) cv.width = cv.height = px;
      const h = px / 2;
      c.clearRect(0, 0, px, px);
      c.fillStyle = 'rgba(0,0,0,.22)';
      for (const b of balls) { c.beginPath(); c.arc(h + b.x * h + r * h * .12, h + b.y * h + r * h * .2, r * h, 0, 7); c.fill(); }
      for (const b of balls) paintBall(c, b.n, h + b.x * h, h + b.y * h, r * h * .98, b.a);
    }
    let last = 0, owed = 0;
    function loop(now) {                      // same speed on 60 and 120 Hz screens
      owed = Math.min(6, owed + (now - last) / 8.3); last = now;
      for (; owed >= 1; owed--) { step(); quiet--; }
      paint();
      raf = quiet > 0 ? requestAnimationFrame(loop) : 0;
    }
    function run() { quiet = 380; if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    addEventListener('resize', paint);
    if (document.fonts) document.fonts.ready.then(() => paint());
    return {
      clear() { balls = []; },
      update(cage, full) {
        const need = {}, was = balls.length;
        cage.forEach(n => { need[n] = (need[n] || 0) + 1; });
        balls = balls.filter(b => need[b.n] > 0 && need[b.n]--);
        r = Math.min(.17, Math.sqrt(.62 / full));
        for (const n in need) for (; need[n] > 0; need[n]--) {
          const t = Math.random() * 7, d = Math.sqrt(Math.random()) * .8;
          balls.push({ n: +n, x: Math.cos(t) * d, y: Math.sin(t) * d, vx: 0, vy: 0, a: Math.random() * 7 });
        }
        if (!was) { for (let i = 0; i < 160; i++) step(); paint(); }
        else if (balls.length !== was) {
          if (calm) { for (let i = 0; i < 60; i++) step(); paint(); }
          else { stir = 110; run(); }
        }
      },
    };
  })();

  /* a shower of balls over the Bingo! */
  function celebrate(stars) {
    const cv = $('burst'), c = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const w = cv.width = innerWidth * dpr, h = cv.height = innerHeight * dpr;
    if (calm) return;
    const bits = range(14 + stars * 10).map(() => {
      const left = Math.random() < .5;
      return { n: 1 + Math.random() * 75 | 0, x: left ? -20 * dpr : w + 20 * dpr, y: h * (.35 + Math.random() * .4), vx: (left ? 1 : -1) * (3 + Math.random() * 9) * dpr, vy: -(7 + Math.random() * 11) * dpr, r: (11 + Math.random() * 13) * dpr, a: 0 };
    });
    let last = performance.now();
    (function fall(now = last) {
      const t = Math.min(3, (now - last) / 16.7); last = now;
      c.clearRect(0, 0, w, h);
      if (!$('win').open) return;
      let live = false;
      for (const b of bits) {
        b.vy += .38 * dpr * t; b.x += b.vx * t; b.y += b.vy * t; b.a += b.vx / b.r * t;
        if (b.y < h + b.r) { live = true; paintBall(c, b.n, b.x, b.y, b.r, b.a); }
      }
      if (live) requestAnimationFrame(fall);
    })();
  }

  /* starting a level */
  function start(n, saved) {
    L = makeLevel(n);
    G = saved || deal(L);
    save.game = G;
    Globe.clear();
    clearTimeout(autoTimer);
    $('autoDraw').checked = false;
    calledAt = 0;
    const h = HALLS[hallOf(n) % HALLS.length];
    for (const k of ['bg', 'fg', 'sheet', 'ink', 'tint']) document.documentElement.style.setProperty('--' + k, h[k]);
    buildLevel();
    say(saved && G.hist.length ? 'Welcome back. Your card is where you left it.' : n === 1 ? 'Draw a ball, then tap it if it’s on your card.' : '');
    sync();
    store();
    if (G.result) showWin();
  }

  const say = t => { $('say').textContent = t; };

  function buildLevel() {
    $('levelName').textContent = `Level ${L.n}`;
    $('hallName').textContent = hallName(hallOf(L.n)) + (L.jackpot ? ', jackpot level' : '');
    const g = L.goal, two = L.cards === 2;
    $('goalText').textContent = g.type === 'lines'
      ? `Complete ${g.k} ${g.k === 1 ? 'line' : 'lines'}${two ? ' across both cards' : ''}`
      : `Fill the ${g.name}${two ? ' on either card' : ''}`;
    $('goalArt').className = g.type === 'lines' ? 'count' : '';
    if (g.type === 'mask') $('goalArt').innerHTML = range(25).map(p => `<i class="${g.mask.includes(p) ? 'on' : ''}"></i>`).join('');

    const twists = [];
    if (L.n === 1) twists.push('Rows, columns and diagonals all count.');
    if (L.jackpot) twists.push('<b>Jackpot:</b> clearing this level pays triple.');
    if (L.inked.length) twists.push(`<b>Head start:</b> ${L.inked.length} ${L.inked.length === 1 ? 'square is' : 'squares are'} already inked.`);
    if (L.ice.length) twists.push('<b>Ice:</b> daub a square beside a frozen one to thaw it.');
    if (L.duds) twists.push(`<b>Duds:</b> ${L.duds} blank balls are hiding in the cage.`);
    if (!L.free) twists.push('<b>No free square</b> in the middle.');
    $('twists').innerHTML = twists.map(t => `<li>${t}</li>`).join('');

    const blobs = ['47% 53% 55% 45%/52% 46% 54% 48%', '54% 46% 48% 52%/46% 55% 45% 54%', '50% 50% 43% 57%/55% 48% 52% 45%'];
    $('cards').className = two ? 'two' : '';
    $('cards').innerHTML = G.cards.map((c, k) => `<div class="card"><div class="top" aria-hidden="true">${LETTERS.map((x, c) => `<span class="ball letter" style="--c:${BALL_COLOURS[c]}">${x}</span>`).join('')}</div><div class="grid">${
      range(25).map(p => `<button type="button" class="cell" data-k="${k}" data-p="${p}"><span></span><em class="plus"></em><i style="border-radius:${blobs[(p * 7 + k) % 3]}"></i></button>`).join('')
    }</div></div>`).join('');

    $('called').innerHTML = LETTERS.map((x, c) => `<b>${x}</b>` + range(15).map(i => `<span data-n="${c * 15 + i + 1}">${c * 15 + i + 1}</span>`).join('')).join('');
  }

  /* drawing the current state */
  function sync() {
    const pr = progress(L, G), called = new Set(G.hist), mode = G.mode;
    $('points').textContent = save.points.toLocaleString();
    if (L.goal.type === 'lines') $('goalArt').textContent = `${Math.min(pr.have, pr.need)}/${pr.need}`;
    $('progress').textContent = L.goal.type === 'lines' ? `${pr.have} of ${pr.need} done` : `${pr.have} of ${pr.need} squares`;

    const stuck = G.left === 0 && !G.result;
    document.querySelectorAll('.cell').forEach(el => {
      const card = G.cards[el.dataset.k], p = +el.dataset.p, x = card.cells[p];
      const ice = card.ice.includes(p), want = L.goal.type === 'mask' && L.goal.mask.includes(p);
      const c = ['cell'];
      if (x.d) c.push('marked');
      if (!x.n) c.push('free');
      if (want) c.push('want');
      if (ice) c.push('ice');
      if (stuck && !x.d && !ice && called.has(x.n)) c.push('hint');
      if (mode && mode.id === 'swap') {
        const a = mode.at;
        if (a && a.k === +el.dataset.k && a.p === p) c.push('pick');
        else if (!canSwap(+el.dataset.k, p)) c.push('off');
      }
      if (mode && mode.id === 'wild' && x.d) c.push('off');
      el.className = c.join(' ');
      el.children[0].textContent = x.n || 'Free';
      el.children[1].textContent = x.b ? '+' + PAY.bonusSquare : '';
      el.setAttribute('aria-label', `${LETTERS[p % 5]} ${x.n || 'free'}${x.d ? ', daubed' : ''}${ice ? ', frozen' : ''}${want ? ', part of the goal' : ''}`);
    });
    $('cards').classList.toggle('aim', !!mode && (mode.id === 'swap' || mode.id === 'wild'));

    drawChute();
    Globe.update(G.cage, L.size + L.duds);
    const aiming = !!mode && mode.id !== 'pick';
    $('drawText').textContent = aiming ? 'Cancel' : stuck ? 'Retry level' : 'Draw ball';
    $('drawSub').textContent = aiming ? '' : stuck ? 'new card' : `${G.left} left`;
    $('drawBtn').disabled = (!!mode && !aiming) || !!G.result;
    const wanted = stillWanted(G), useful = G.cage.filter(n => wanted.has(n)).length;
    $('odds').textContent = stuck
      ? 'Out of balls. Daub anything you missed, use a power-up, or retry.'
      : `${useful} of the ${G.cage.length} balls in the cage ${useful === 1 ? 'is' : 'are'} on your ${L.cards === 2 ? 'cards' : 'card'}.`;

    $('powers').innerHTML = POWERS.map(p => {
      const locked = save.top < p.unlock, price = priceOf(p, G);
      const off = locked || price > save.points || !!mode || !!G.result || !usable(p.id);
      return `<button type="button" class="pow${mode && mode.id === p.id ? ' active' : ''}" data-id="${p.id}" ${off ? 'disabled' : ''}><span class="orb" style="--c:${POWER_ART[p.id][0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${POWER_ART[p.id][1]}"/></svg></span><b>${p.name}</b><em>${locked ? '' : price}</em><small>${locked ? `Unlocks at level ${p.unlock}` : p.text}</small></button>`;
    }).join('');

    const inCage = new Set(G.all);
    document.querySelectorAll('#called span').forEach(el => {
      const n = +el.dataset.n;
      el.className = called.has(n) ? 'hit' : inCage.has(n) ? '' : 'out';
    });
  }

  const ballHTML = (n, cls = '', tag = 'span', extra = '') => n
    ? `<${tag} class="ball ${cls}" style="--c:${BALL_COLOURS[letterOf(n)]}" ${extra}><small>${LETTERS[letterOf(n)]}</small><b>${n}</b></${tag}>`
    : `<${tag} class="ball dud ${cls}" ${extra}><b>Dud</b></${tag}>`;

  let shown = '';
  function drawChute() {
    const m = G.mode;
    let html;
    if (m && m.id === 'letter') html = LETTERS.map((x, c) => `<button type="button" class="ball letter" style="--c:${BALL_COLOURS[c]}" data-letter="${c}" ${G.cage.some(n => n && letterOf(n) === c) ? '' : 'disabled'}>${x}</button>`).join('');
    else if (m && m.id === 'pick') html = m.balls.map(n => ballHTML(n, '', 'button', `type="button" data-keep="${n}"`)).join('') + '<p>Keep one</p>';
    else if (m && m.id === 'swap') html = `<p>${m.at ? 'Now tap a square touching it' : 'Tap the first square to swap'}</p>`;
    else if (m && m.id === 'wild') html = `<p>Tap any square to daub it</p>`;
    else if (!G.hist.length) html = '<p>Your balls roll in here</p>';
    else html = G.hist.slice(-5).reverse().map((n, i) => ballHTML(n, i ? '' : 'new')).join('');
    const key = html + G.hist.length;
    if (key !== shown) { $('chute').innerHTML = html; shown = key; }   // avoids replaying the roll
  }

  /* points */
  function earn(n) {
    save.points += n; G.earned += n;
    const el = document.querySelector('.points');
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }

  /* drawing balls */
  function takeBall(n) {
    G.cage.splice(G.cage.indexOf(n), 1);
    if (G.waiting) G.streak = 0;             // the last match was never daubed
    G.left--; G.hist.push(n); G.waiting = false;
    calledAt = performance.now();
    speak(n);
    beep([n ? 300 + letterOf(n) * 60 : 140], .08);
    let hit = false, frozen = false;
    if (n) G.cards.forEach(c => c.cells.forEach((x, p) => {
      if (x.n === n && !x.d) c.ice.includes(p) ? frozen = true : hit = true;
    }));
    G.waiting = hit && !save.opts.daub;
    say(!n ? 'A dud. Nothing on it.' : `${ballName(n)}${frozen && !hit ? ' is frozen. Thaw it first.' : hit ? '' : ' isn’t one you need.'}`);
    if (save.opts.daub) autoDaub();
    after();
  }
  // On a phone the power-ups sit below the card, so bring the card back into view.
  function showCard() {
    const top = document.querySelector('.rack').getBoundingClientRect().top;
    if (top < 0) scrollBy({ top: top - 8, behavior: 'smooth' });
  }
  function drawBall() {
    if (G.result) return;
    if (G.mode) {                            // the button reads Cancel; Pick of three is already paid for
      if (G.mode.id !== 'pick') { G.mode = null; say(''); after(); }
      return;
    }
    if (G.left < 1) { start(L.n); return; }
    if (G.cage.length) takeBall(G.cage[Math.random() * G.cage.length | 0]);
  }
  function autoDaub() {
    for (let again = true; again;) {
      again = false;
      G.cards.forEach((c, k) => c.cells.forEach((x, p) => {
        if (!x.d && !c.ice.includes(p) && G.hist.includes(x.n)) { mark(k, p, 0); again = true; }
      }));
    }
  }
  function queueAuto() {
    clearTimeout(autoTimer);
    if (!$('autoDraw').checked) return;
    if (G.left < 1 || G.result) { $('autoDraw').checked = false; return; }
    autoTimer = setTimeout(() => { if (!G.mode && !document.querySelector('dialog[open]')) drawBall(); else queueAuto(); }, AUTO_DRAW_MS);
  }

  /* daubing */
  function mark(k, p, extra) {
    const card = G.cards[k], x = card.cells[p];
    x.d = true;
    card.ice = card.ice.filter(q => q !== p && !neighbours(p).includes(q));
    let pts = PAY.daub + extra;
    if (x.b) { pts += PAY.bonusSquare; x.b = false; }
    pts += scoreLines(card);
    earn(pts);
    return pts;
  }
  function scoreLines(card) {
    const now = linesOn(card).filter(i => !card.lines.includes(i));
    card.lines.push(...now);
    return now.length * PAY.line;
  }
  function tapCell(el) {
    if (G.result) return;
    const k = +el.dataset.k, p = +el.dataset.p, card = G.cards[k], x = card.cells[p];
    if (G.mode && G.mode.id === 'wild') {
      if (x.d) return;
      pay('wild'); G.mode = null;
      mark(k, p, 0);
      say('Wild daub.'); beep([500, 750]);
      if (save.opts.daub) autoDaub();
      G.waiting = stillWaiting();
      return after();
    }
    if (G.mode && G.mode.id === 'swap') return tapSwap(k, p);
    if (G.mode || x.d) return;
    const nope = text => { say(text); beep([150], .12, 'square'); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); };
    if (!G.hist.includes(x.n)) { G.streak = 0; store(); return nope(`${ballName(x.n)} hasn’t been called yet.`); }
    if (card.ice.includes(p)) return nope('Frozen. Daub a square beside it first.');
    const latest = x.n === G.hist[G.hist.length - 1];
    let extra = 0;
    if (latest) {
      if (calledAt && performance.now() - calledAt < PAY.quickMs) extra += PAY.quick;
      extra += Math.min(G.streak, PAY.maxStreak);
    }
    const pts = mark(k, p, extra);
    if (latest) { G.waiting = stillWaiting(); if (!G.waiting) G.streak++; }
    say(`+${pts}${G.streak > 1 ? `, streak of ${G.streak}` : ''}`);
    beep([420 + Math.min(G.streak, 12) * 35], .07);
    after();
  }
  const stillWaiting = () => {
    const n = G.hist[G.hist.length - 1];
    return !save.opts.daub && !!n && G.cards.some(c => c.cells.some((x, p) => x.n === n && !x.d && !c.ice.includes(p)));
  };

  /* power-ups */
  function usable(id) {
    if (id === 'letter') return G.left > 0 && G.cage.some(n => n);
    if (id === 'pick') return G.left > 0 && G.cage.length > 2;
    if (id === 'shake') { const w = stillWanted(G); return G.left > 0 && G.cage.some(n => !w.has(n)); }
    if (id === 'extra') return G.cage.length > G.left;
    return true;
  }
  function pay(id) {
    const cost = priceOf(POWERS.find(p => p.id === id), G);
    save.points -= cost; G.spent += cost;
    G.used[id] = (G.used[id] || 0) + 1;
  }
  function usePower(id) {
    const p = POWERS.find(q => q.id === id);
    if (G.mode || G.result || save.top < p.unlock || priceOf(p, G) > save.points || !usable(id)) return;
    if (id === 'extra') {
      pay(id);
      const add = Math.min(3, G.cage.length - G.left);
      G.left += add;
      say(`${add} more ${add === 1 ? 'ball' : 'balls'}.`); beep([400, 500, 600]);
    } else if (id === 'shake') {
      pay(id);
      const w = stillWanted(G), junk = shuffle(G.cage.map((n, i) => i).filter(i => !w.has(G.cage[i]))).slice(0, 4);
      G.cage = G.cage.filter((n, i) => !junk.includes(i));
      G.left = Math.min(G.left, G.cage.length);
      say(`${junk.length} useless ${junk.length === 1 ? 'ball' : 'balls'} removed.`); beep([200, 260, 200, 260], .05);
    } else if (id === 'pick') {
      pay(id);
      const wanted = shuffle([...new Set(G.cage)].filter(n => n)).slice(0, 3);
      const balls = shuffle(G.cage.slice()).slice(0, 3);
      G.mode = { id, balls: balls.filter(n => n).length ? balls : wanted };
      say('');
    } else { G.mode = { id }; say(''); }
    after();
    if (G.mode) showCard();
  }
  function canSwap(k, p) {
    if (!G.cards[k].cells[p].n || G.cards[k].ice.includes(p)) return false;
    const a = G.mode.at;
    return !a || (a.k === k && neighbours(a.p).includes(p));
  }
  function tapSwap(k, p) {
    const a = G.mode.at;
    if (a && a.k === k && a.p === p) { G.mode.at = null; return sync(); }
    if (!canSwap(k, p)) return;
    if (!a) { G.mode.at = { k, p }; return sync(); }
    pay('swap'); G.mode = null;
    const card = G.cards[k];
    [card.cells[a.p], card.cells[p]] = [card.cells[p], card.cells[a.p]];
    for (const q of [a.p, p]) if (card.cells[q].d) card.ice = card.ice.filter(i => !neighbours(q).includes(i));
    const pts = scoreLines(card);
    if (pts) earn(pts);
    say('Swapped.'); beep([350, 520]);
    if (save.opts.daub) autoDaub();
    after();
  }

  /* after every move */
  function after() {
    const pr = progress(L, G);
    if (pr.have >= pr.need && !G.result) return finish();
    if (G.left === 0 && !G.mode) say(document.querySelector('dialog[open]') ? '' : $('say').textContent);
    sync(); store(); queueAuto();
  }
  function finish() {
    const first = !save.stars[L.n], stars = starsFor(L, G);
    const times = L.jackpot ? PAY.jackpot : 1, share = first ? 1 : .5;
    const clear = Math.round(PAY.clear * times * share), balls = Math.round(G.left * PAY.perBallLeft * times * share);
    const played = G.earned;
    earn(clear + balls);
    G.result = { stars, clear, balls, played, first, left: G.left };
    save.stars[L.n] = Math.max(save.stars[L.n] || 0, stars);
    save.top = Math.max(save.top, L.n + 1);
    clearTimeout(autoTimer); $('autoDraw').checked = false;
    say('Bingo!'); beep([523, 659, 784, 1047], .16);
    sync(); store();
    setTimeout(showWin, 650);
  }
  const starHTML = n => range(3).map(i => `<span class="star${i < n ? ' on' : ''}"></span>`).join('');
  function showWin() {
    if (!G.result || $('win').open) return;
    const r = G.result, opened = POWERS.filter(p => p.unlock === L.n + 1 && r.first);
    $('winStars').innerHTML = starHTML(r.stars);
    $('winStars').setAttribute('aria-label', `${r.stars} of 3 stars`);
    $('winNote').textContent = opened.length ? `New power-up unlocked: ${opened[0].name}.`
      : r.stars < 3 ? `Finish with ${L.three} balls left for three stars.` : 'Three stars.';
    const rows = [['Daubs and lines', r.played], [`Level ${L.n} cleared${r.first ? '' : ' (replay, half pay)'}`, r.clear], [`${r.left} unused ${r.left === 1 ? 'ball' : 'balls'}`, r.balls]];
    if (G.spent) rows.push(['Spent on power-ups', -G.spent]);
    rows.push(['Your points now', save.points]);
    $('winTable').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b.toLocaleString()}</td></tr>`).join('');
    $('win').showModal();
    celebrate(r.stars);
  }

  /* menu */
  function drawLevels() {
    const first = menuHall * 10 + 1;
    $('hallTitle').textContent = `${hallName(menuHall)}, levels ${first} to ${first + 9}`;
    $('hallPrev').disabled = menuHall === 0;
    $('hallNext').disabled = first + 10 > save.top;
    $('levelGrid').innerHTML = range(10).map(i => {
      const n = first + i;
      return `<button type="button" data-n="${n}" class="${n === L.n ? 'now' : ''}" ${n > save.top ? 'disabled' : ''} aria-label="Level ${n}, ${save.stars[n] || 0} stars">${n}<span>${starHTML(save.stars[n] || 0)}</span></button>`;
    }).join('');
  }
  let armed = false;
  function openMenu() {
    menuHall = hallOf(L.n); armed = false;
    $('resetBtn').textContent = 'Erase all progress';
    $('optSound').checked = save.opts.sound; $('optVoice').checked = save.opts.voice; $('optDaub').checked = save.opts.daub;
    drawLevels();
    $('menu').showModal();
  }

  /* events */
  $('cards').addEventListener('click', e => { const c = e.target.closest('.cell'); if (c) tapCell(c); });
  $('drawBtn').addEventListener('click', drawBall);
  $('autoDraw').addEventListener('change', () => { clearTimeout(autoTimer); if ($('autoDraw').checked && G.left > 0 && !G.mode) drawBall(); });
  $('powers').addEventListener('click', e => { const b = e.target.closest('.pow'); if (b) usePower(b.dataset.id); });
  $('chute').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !G.mode) return;
    if (b.dataset.letter) {
      const pool = G.cage.filter(n => n && letterOf(n) === +b.dataset.letter);
      if (!pool.length) return;
      pay('letter'); G.mode = null;
      takeBall(pool[Math.random() * pool.length | 0]);
    } else if (b.dataset.keep) { G.mode = null; takeBall(+b.dataset.keep); }
  });
  $('nextBtn').addEventListener('click', () => { $('win').close(); start(L.n + 1); scrollTo(0, 0); });
  $('againBtn').addEventListener('click', () => { $('win').close(); start(L.n); });
  $('win').addEventListener('cancel', e => e.preventDefault());
  $('menuBtn').addEventListener('click', openMenu);
  $('closeMenu').addEventListener('click', () => $('menu').close());
  $('menu').addEventListener('click', e => { if (e.target === $('menu')) $('menu').close(); });
  $('hallPrev').addEventListener('click', () => { menuHall--; drawLevels(); });
  $('hallNext').addEventListener('click', () => { menuHall++; drawLevels(); });
  $('levelGrid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('menu').close(); if (+b.dataset.n !== L.n) start(+b.dataset.n); } });
  $('restartBtn').addEventListener('click', () => { $('menu').close(); start(L.n); });
  $('optSound').addEventListener('change', e => { save.opts.sound = e.target.checked; store(); });
  $('optVoice').addEventListener('change', e => { save.opts.voice = e.target.checked; store(); });
  $('optDaub').addEventListener('change', e => {
    save.opts.daub = e.target.checked;
    if (e.target.checked && !G.result) { G.streak = 0; G.waiting = false; autoDaub(); after(); }
    store();
  });
  $('resetBtn').addEventListener('click', () => {
    if (!armed) { armed = true; $('resetBtn').textContent = 'Tap again to erase your levels, stars and points'; return; }
    const opts = save.opts;
    save = { ...fresh(), opts };
    $('menu').close(); start(1);
  });
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && document.activeElement === document.body && !document.querySelector('dialog[open]')) { e.preventDefault(); drawBall(); }
  });
  $('calledBox').open = matchMedia('(min-width:900px)').matches;

  start(save.game ? save.game.lv : save.top, save.game);
}
