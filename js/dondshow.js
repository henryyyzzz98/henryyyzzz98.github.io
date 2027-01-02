/* =========================================================
   DEAL OR NO DEAL: SHOW LAYER
   Sound, host, suspense, Banker moods, offer count-up,
   deal confirmation, play-on dialog, confetti.

   Load this BEFORE dond.js. It adds its own page elements,
   so dond.html only needs the <link> and <script> lines.

   All sounds are generated here; there are no audio files.
========================================================= */

/* =========================================================
   EASY SETTINGS
========================================================= */

const SHOW_SETTINGS = {
  volume: 0.7, // 0 to 1
  fastestOpenMs: 700, // first cases of the game
  slowestOpenMs: 3600, // last case of the game
  lightsDimFrom: 0.4, // tension level (0 to 1) where the lights go down
  overpayChance: 0.25, // round 7 onwards: chance of an above-average offer
  overpayChanceTopPrize: 0.4, // same, while the top prize is still hidden
  counterRestMs: 600, // the last offer stays on the counter this long before it rolls
  counterRollMs: 1500, // when the right-hand wheel stops
  counterStaggerMs: 220, // each wheel further left stops this much later
  bigWinShare: 0.25, // confetti from this share of the top prize
};

/* =========================================================
   LINES
   {name} is the player's name. It is dropped if left blank,
   so keep it at the start ("{name}, ...") or end ("..., {name}").
   {value} is the case or offer amount.
========================================================= */

const HOST_LINES = {
  welcome: [
    "Welcome to the stage, {name}. Twenty-six cases, and one of them is going home with you. Pick it.",
    "Good to have you here, {name}. Take your time and choose the case that feels right.",
  ],
  welcomeBack: [
    "Welcome back, {name}. Everything is just as you left it.",
    "There you are, {name}. Let's pick up where we stopped.",
  ],
  hint: [
    "Your case is on the {value} side. And now he knows it too.",
    "It's on the {value} side. Watch what that does to the offer.",
  ],
  hintBoth: ["Your amount is listed on both sides of the board. Watch the offer."],
  newOffer: ["He's changed it to {value}. Deal or no deal?"],
  onlyYours: ["Last one. After this, only your case is left, {name}."],
  caseChosen: [
    "Case {value} it is. Nobody opens that one until the end. Now let's clear the board.",
    "Case {value} stays with you. Find me some small numbers, {name}.",
  ],
  good: [
    "{value}! That's exactly what we want to see.",
    "Only {value}. Keep them coming, {name}.",
    "{value} is gone, and nobody will miss it.",
    "Lovely. {value} off the board.",
  ],
  ok: [
    "{value}. We can live with that.",
    "{value}. Not great, not terrible.",
    "{value} leaves the board. On we go.",
  ],
  bad: [
    "Ouch. {value}. That one stings.",
    "{value}. That's the one you didn't want to see.",
    "Oh no. {value} just walked off the stage.",
  ],
  disaster: [
    "{value}. The biggest prize on the board, gone.",
    "I'm sorry, {name}. That was the big one: {value}.",
  ],
  lastCase: [
    "Last case before the phone rings. Choose carefully, {name}.",
    "One more, and then the Banker calls.",
  ],
  calling: [
    "There's the phone. Let's hear what he has to say.",
    "He's been watching. Stand by, {name}.",
    "That'll be for you, {name}.",
  ],
  ask: [
    "{name}, the offer is {value}. Deal or no deal?",
    "It's {value} on the table, {name}. Deal or no deal?",
  ],
  noDeal: [
    "No deal! I like the nerve, {name}.",
    "He won't be happy about that. We play on.",
    "You turned down {value}. Let's see if you were right.",
  ],
  boost: ["Look at that! The offer jumps to {value}. Deal or no deal?"],
  deal: [
    "It's a deal! You're going home with {value}, {name}.",
    "Shake on it. {value} is yours, {name}.",
  ],
  playOn: [
    "Your money is safe. Show me which cases you would have opened, {name}.",
  ],
  ghostHigher: ["He would have gone up to {value}. Did you leave too soon?"],
  ghostLower: ["Only {value}. Your deal is looking good, {name}."],
  finalChoice: ["Two cases left, {name}. Keep yours, or swap it?"],
  finalReveal: ["This is it, {name}. Let's open your case."],
  goodDeal: ["Your case held {value}. You read him perfectly, {name}!"],
  badDeal: ["Your case held {value}. He got away with one tonight."],
  evenDeal: ["Your case held {value}. You can't get fairer than that."],
  win: ["{value}! What a night, {name}!"],
  smallWin: ["{value}. You played it with heart, {name}."],
  topPrize: ["Every case left holds {value}. You've done it, {name}!"],
};

/* What the Banker says with each offer, by mood */
const BANKER_LINES = {
  lowball: [
    "A lucky round. I don't pay extra for luck.",
    "Enjoy the applause. It won't be in the offer.",
    "You're feeling confident. That's when people slip.",
  ],
  nervous: [
    "Let's not drag this out. Take the money.",
    "I would sleep better if you went home now.",
    "You're one bad case away from regretting this.",
  ],
  pity: [
    "Rough round. Consider this a kindness.",
    "It only gets worse from here. I'd take it.",
    "I almost feel sorry for you. Almost.",
  ],
  overpay: [
    "Fine. That's more than I wanted to pay.",
    "I don't make offers like this twice.",
    "Name one person who would turn this down.",
  ],
  hintUp: [
    "So now I have to take you seriously.",
    "I was hoping you wouldn't ask.",
  ],
  hintDown: [
    "I liked you better when we were both guessing.",
    "You did ask. The old offer is gone.",
  ],
  steady: [
    "A fair number. Think about it.",
    "We both know how this can end.",
    "I've got all night. Have you?",
  ],
};

/* =========================================================
   SMALL HELPERS
========================================================= */

function showStore(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) {
    /* storage blocked: the setting just isn't remembered */
  }
  return null;
}

function showElement(html) {
  const holder = document.createElement("template");
  holder.innerHTML = html.trim();
  return holder.content.firstElementChild;
}

const showReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =========================================================
   SOUND
========================================================= */

const Sound = (() => {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = showStore("dond.muted") === "1";
  let heartTimer = null;
  let drone = null;

  /* Browsers only allow sound after a click, so this runs on Start */
  function unlock() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;

      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : SHOW_SETTINGS.volume;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      master.connect(limiter);
      limiter.connect(ctx.destination);

      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    if (ctx.state === "suspended" && ctx.resume) ctx.resume();
  }

  function setMuted(value) {
    muted = value;
    showStore("dond.muted", muted ? "1" : "0");
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : SHOW_SETTINGS.volume, ctx.currentTime, 0.03);
  }

  /* gain that rises to `peak` then fades out */
  function envelope(at, attack, peak, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(master);
    return g;
  }

  function tone({ type = "sine", from, to = from, at = 0, attack = 0.005, length, peak, cutoff }) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);

    const out = envelope(t, attack, peak, length);
    if (cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cutoff;
      osc.connect(f);
      f.connect(out);
    } else {
      osc.connect(out);
    }

    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  function hiss({ at = 0, attack = 0.005, length, peak, freq, q = 0.7, type = "bandpass" }) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    src.connect(f);
    f.connect(envelope(t, attack, peak, length));
    src.start(t, Math.random() * 1.5);
    src.stop(t + length + 0.05);
  }

  /* Brass-like chord */
  function chord(notes, { at = 0, length = 1.2, peak = 0.12, cutoff = 2200 } = {}) {
    notes.forEach((n) => {
      tone({ type: "sawtooth", from: n, at, attack: 0.02, length, peak, cutoff });
      tone({ type: "sawtooth", from: n * 1.006, at, attack: 0.03, length, peak: peak * 0.7, cutoff });
    });
  }

  const sounds = {
    pick() {
      tone({ type: "triangle", from: 520, to: 780, length: 0.3, peak: 0.8 });
    },

    open() {
      hiss({ length: 0.16, peak: 1.3, freq: 2400, q: 1.5 });
      tone({ type: "triangle", from: 180, to: 90, length: 0.25, peak: 1 });
    },

    cheer(size = 1) {
      const length = 0.9 + size * 1.5;
      hiss({ attack: 0.15, length, peak: 0.16 + size * 0.2, freq: 900, q: 0.5 });
      hiss({ attack: 0.2, length, peak: 0.08 + size * 0.1, freq: 2300, q: 0.8 });
      const claps = Math.round(25 + size * 70);
      for (let i = 0; i < claps; i++) {
        hiss({
          at: Math.random() * length * 0.85,
          length: 0.04,
          peak: 0.1 + Math.random() * 0.14,
          freq: 1200 + Math.random() * 1400,
          q: 1.4,
        });
      }
    },

    groan(size = 1) {
      const length = 1 + size * 0.7;
      for (let i = 0; i < 9; i++) {
        const f = 120 + Math.random() * 150;
        tone({
          type: "sawtooth",
          from: f,
          to: f * 0.68,
          at: Math.random() * 0.12,
          attack: 0.18,
          length,
          peak: 0.05 + size * 0.03,
          cutoff: 620,
        });
      }
      hiss({ attack: 0.12, length: length * 0.8, peak: 0.1, freq: 480, q: 0.8 });
    },

    disaster() {
      tone({ type: "sawtooth", from: 110, to: 38, length: 1.6, peak: 0.45, cutoff: 500 });
      chord([146.8, 174.6, 207.7], { length: 1.5, peak: 0.1, cutoff: 1100 });
      sounds.groan(1);
    },

    ring() {
      [0, 0.45].forEach((start) => {
        for (let i = 0; i < 9; i++) {
          tone({
            type: "triangle",
            from: i % 2 ? 1180 : 940,
            at: start + i * 0.038,
            length: 0.05,
            peak: 0.55,
          });
        }
      });
    },

    tick(progress) {
      tone({ type: "triangle", from: 500 + progress * 700, length: 0.07, peak: 0.45 });
    },

    offer() {
      chord([196, 246.9, 293.7], { length: 1, peak: 0.16 });
      hiss({ length: 0.5, peak: 0.25, freq: 5200, q: 0.6 });
    },

    deal() {
      tone({ type: "triangle", from: 130, to: 52, length: 0.5, peak: 0.7 });
      chord([196, 246.9, 293.7], { length: 0.35 });
      chord([220, 277.2, 329.6], { at: 0.22, length: 0.35 });
      chord([261.6, 329.6, 392, 523.3], { at: 0.46, length: 1.7, peak: 0.13 });
      sounds.cheer(1);
    },

    noDeal() {
      tone({ type: "triangle", from: 150, to: 60, length: 0.35, peak: 0.7 });
      chord([146.8, 220], { length: 0.3, peak: 0.14, cutoff: 1500 });
      chord([130.8, 196], { at: 0.2, length: 0.8, peak: 0.14, cutoff: 1500 });
      sounds.cheer(0.35);
    },

    win() {
      [261.6, 329.6, 392, 523.3, 659.3].forEach((n, i) =>
        chord([n], { at: i * 0.12, length: 0.35, peak: 0.16 }),
      );
      chord([261.6, 392, 523.3, 659.3, 784], { at: 0.66, length: 2.4, peak: 0.1 });
      sounds.cheer(1.4);
    },

    lose() {
      chord([220, 261.6], { length: 0.5, peak: 0.12, cutoff: 1200 });
      chord([174.6, 207.7], { at: 0.42, length: 1.3, peak: 0.12, cutoff: 900 });
      sounds.groan(0.6);
    },
  };

  /* Heartbeat and low drone. Both depend on public info only. */
  function startTension(level) {
    stopTension();
    if (!ctx) return;

    const beat = () => {
      const size = 0.4 + level * 0.45;
      [0, 0.17].forEach((at, i) => {
        tone({ from: 95, to: 42, at, length: 0.2, peak: size * (i ? 0.7 : 1) });
        tone({ type: "triangle", from: 190, to: 90, at, length: 0.09, peak: size * 0.35 });
      });
    };
    beat();
    heartTimer = setInterval(beat, 950 - level * 380);

    if (level >= SHOW_SETTINGS.lightsDimFrom) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.1 * level, ctx.currentTime + 1.5);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(180, ctx.currentTime);
      f.frequency.linearRampToValueAtTime(700, ctx.currentTime + 4);
      const voices = [73.4, 110, 116.5].map((n) => {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = n;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(g);
      g.connect(master);
      drone = { g, voices };
    }
  }

  function stopTension() {
    clearInterval(heartTimer);
    heartTimer = null;
    if (drone) {
      const end = ctx.currentTime + 0.15;
      drone.g.gain.cancelScheduledValues(ctx.currentTime);
      drone.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      drone.voices.forEach((o) => o.stop(end));
      drone = null;
    }
  }

  return {
    unlock,
    setMuted,
    isMuted: () => muted,
    startTension,
    stopTension,
    play(name, arg) {
      if (ctx && !muted) sounds[name](arg);
    },
  };
})();

/* =========================================================
   THE SHOW
   dond.js calls these at the right moments.
========================================================= */

const Show = (() => {
  /* ---------- Page elements ---------- */

  const nameField = showElement(`
    <div class="name-field">
      <label for="playerName">Your name</label>
      <input type="text" id="playerName" class="select name-input" maxlength="20" autocomplete="off" placeholder="Optional, so the host can use it" />
    </div>`);
  const setupBox = document.querySelector(".setup-box");
  setupBox.insertBefore(nameField, setupBox.querySelector('label[for="prizeSet"]'));
  const nameInput = nameField.querySelector("input");
  nameInput.value = showStore("dond.name") || "";

  /* Saved game, at the top of the main menu */
  const continueCard = showElement(`
    <div class="continue-card hidden">
      <div><strong>Game in progress</strong><span></span></div>
      <button type="button">Continue game</button>
    </div>`);
  setupBox.insertBefore(continueCard, nameField);

  /* The top bar is swapped for the offer bar, so the offer screen has its own button */
  const menuButtons = ["Menu", "Quit to main menu"].map((label) => {
    const button = showElement('<button type="button" class="menu-button"></button>');
    button.textContent = label;
    return button;
  });
  menuButtons[0].setAttribute("aria-label", "Quit to main menu");
  document.querySelector(".hud").appendChild(menuButtons[0]);

  const hostCard = showElement(`
    <div class="host-card">
      <div class="host-words"><small>Host</small><p id="hostLine" aria-live="polite"></p></div>
      <button type="button" id="muteButton" class="mute-button"></button>
    </div>`);
  document.querySelector(".prompt-row").appendChild(hostCard);
  const hostLine = hostCard.querySelector("#hostLine");
  const muteButton = hostCard.querySelector("#muteButton");

  const playOnBar = showElement(`
    <div class="play-on-bar hidden">
      <span id="bankedAmount"></span>
      <button type="button" id="skipPlayOn">Skip to the result</button>
    </div>`);
  document.querySelector(".prompt").appendChild(playOnBar);

  /* The hint, next to the offer */
  const hintShop = showElement(`
    <div class="hint-shop hidden">
      <button type="button">Take the Banker's hint</button>
      <p></p>
    </div>`);
  const bankerInfo = document.getElementById("bankerInfo");
  bankerInfo.appendChild(hintShop);
  bankerInfo.appendChild(menuButtons[1]);

  /* Reminder of the hint once it is taken, for the rest of the game */
  const hintNote = showElement('<p class="hint-note hidden"></p>');
  playOnBar.before(hintNote);

  /* dond.js records the hint in the game log when the player takes it */
  function showHint() {
    const hint = getHint();
    hintNote.classList.toggle("hidden", !hint);
    if (hint) {
      const both = hint.side === "BOTH";
      hintNote.innerHTML = `<b>Banker's hint</b> <span>Your case is on ${both ? "" : "the "}</span><strong>${hint.side}</strong> side${both ? "s" : ""}<span> of the board</span>`;
    }
  }

  function hideHint() {
    hintNote.classList.add("hidden");
  }

  const taunt = showElement(`
    <div class="banker-taunt hidden"><small>The Banker</small><p></p></div>`);
  document.getElementById("bankerInfo").prepend(taunt);

  const ghostBox = showElement(`
    <div class="ghost-offer hidden">
      <div class="ghost-text"><span>He would have offered</span><strong></strong><small></small></div>
      <button type="button">Keep going</button>
    </div>`);
  document.getElementById("bankerSection").appendChild(ghostBox);

  const flash = showElement('<div class="show-flash" aria-hidden="true"></div>');
  document.getElementById("gameScreen").appendChild(flash);

  const verdictBadge = showElement('<div class="verdict hidden"></div>');
  const resultTitleElement = document.getElementById("resultTitle");
  resultTitleElement.parentElement.insertBefore(verdictBadge, resultTitleElement);

  /* The amount counts up, so screen readers hear the host's line instead */
  document.getElementById("bankerSection").setAttribute("aria-live", "off");

  /* ---------- Mute ---------- */

  function paintMute() {
    const off = Sound.isMuted();
    muteButton.setAttribute("aria-pressed", String(off));
    muteButton.setAttribute("aria-label", off ? "Turn sound on" : "Turn sound off");
    muteButton.innerHTML =
      '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/>' +
      (off ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>') +
      "</svg>";
  }

  muteButton.addEventListener("click", () => {
    Sound.unlock();
    Sound.setMuted(!Sound.isMuted());
    paintMute();
  });
  paintMute();

  /* ---------- Host ---------- */

  const lastLine = {};

  function pick(list, key) {
    const fresh = list.length > 1 ? list.filter((l) => l !== lastLine[key]) : list;
    lastLine[key] = fresh[Math.floor(Math.random() * fresh.length)];
    return lastLine[key];
  }

  function playerName() {
    return nameInput.value.trim();
  }

  function say(key, value = "") {
    const name = playerName();
    let line = pick(HOST_LINES[key], key);

    line = name
      ? line.replace("{name}", () => name)
      : line.replace(/,? ?\{name\},? ?/, "");
    line = line.replace("{value}", () => value);
    hostLine.textContent = line.charAt(0).toUpperCase() + line.slice(1);
  }

  /* "You won $5" becomes "Sam, you won $5" */
  function address(text) {
    const name = playerName();
    return name ? `${name}, ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
  }

  /* ---------- Suspense ---------- */

  /*
      How tense the next case is, from 0 to 1. It uses only the
      round and the cases left to open, never the hidden value,
      so the length of the pause can't give anything away.
  */
  function tensionLevel() {
    const last = casesToOpen - openedCasesThisRound === 1;
    return Math.min(1, ((round - 1) / (ROUND_CASES.length - 1)) * 0.8 + (last ? 0.2 : 0));
  }

  function startTension(level) {
    Sound.startTension(level);
    document.body.classList.toggle("tension", level >= SHOW_SETTINGS.lightsDimFrom);
  }

  function stopTension() {
    Sound.stopTension();
    document.body.classList.remove("tension");
  }

  async function suspense() {
    const level = tensionLevel();
    const { fastestOpenMs: fast, slowestOpenMs: slow } = SHOW_SETTINGS;
    startTension(level);
    await delay((fast + (slow - fast) * level) * (playOn ? 0.55 : 1));
    stopTension();
  }

  /* How good or bad this case is for the player. Call before it is marked opened. */
  function judge(gameCase) {
    const values = cases.filter((c) => !c.opened).map((c) => c.value);
    const mean = values.reduce((t, v) => t + v, 0) / values.length;
    const top = Math.max(...values);
    const topCopies = values.filter((v) => v === top).length;

    if (gameCase.value === top && topCopies === 1 && top > mean * 1.5) return "disaster";
    if (gameCase.value >= mean * 1.5) return "bad";
    if (gameCase.value <= mean * 0.5) return "good";
    return "ok";
  }

  async function react(mood, value) {
    const size = 0.3 + tensionLevel() * 0.7;

    Sound.play("open");
    if (mood === "good") Sound.play("cheer", size);
    if (mood === "bad") Sound.play("groan", size);
    if (mood === "disaster") {
      Sound.play("disaster");
      flash.classList.remove("on");
      void flash.offsetWidth;
      flash.classList.add("on");
    }

    say(mood, formatMoney(value));
    const ms = { good: 1200, ok: 1000, bad: 1400, disaster: 2200 }[mood];
    await delay(playOn ? ms * 0.7 : ms);
  }

  /* Opening the player's own case */
  async function finalSuspense() {
    hideHint(); // it was about the original case, and the answer is coming now
    say("finalReveal");
    playerCaseElement.classList.add("opening");
    startTension(1);
    await delay(SHOW_SETTINGS.slowestOpenMs);
    stopTension();
    playerCaseElement.classList.remove("opening");
    Sound.play("open");
  }

  /* ---------- Banker ---------- */

  let lastAverage = null;
  let bankerLine = "";

  const between = (a, b) => a + Math.random() * (b - a);

  /*
      Decides the Banker's mood from what everyone can see:
      the round, and the prizes still on the board.
  */
  function bankerMood(average, values, repriced = false) {
    const before = lastAverage === null ? prizes.reduce((t, v) => t + v, 0) / prizes.length : lastAverage;
    lastAverage = average;

    /* The hint has just changed the offer: no mood swings, only the new facts */
    if (repriced) {
      bankerLine = pick(BANKER_LINES[average > before ? "hintUp" : "hintDown"], "banker-hint");
      return { mood: "steady", factor: 1, overpay: null };
    }

    const topAlive = Math.max(...values) === maxPrize;
    const chance = topAlive ? SHOW_SETTINGS.overpayChanceTopPrize : SHOW_SETTINGS.overpayChance;
    let mood = "steady";

    if (round >= 7 && Math.random() < chance) mood = "overpay";
    else if (round >= 5 && topAlive) mood = "nervous";
    else if (average > before * 1.08) mood = "lowball";
    else if (average < before * 0.8) mood = "pity";

    bankerLine = pick(BANKER_LINES[mood], `banker-${mood}`);

    return {
      mood,
      factor: {
        steady: 1,
        lowball: between(0.82, 0.93),
        nervous: between(1.05, 1.15),
        pity: between(0.98, 1.05),
        overpay: 1,
      }[mood],
      overpay: mood === "overpay" ? between(1.03, 1.12) : null,
    };
  }

  function lockBanker(locked) {
    ["dealButton", "noDealButton", "superChestBenefitButton"].forEach((id) => {
      document.getElementById(id).disabled = locked;
    });
    hintShop.querySelector("button").disabled = locked;
  }

  async function ring() {
    lockBanker(true);
    taunt.classList.add("hidden");
    hintShop.classList.add("hidden");
    say("calling");
    Sound.play("ring");
    await delay(1300);
    Sound.play("ring");
    await delay(1100);
  }

  /* ---------- Offer counter: number wheels ----------

      The amount itself stays in the page as hidden text
      (dond.js reads the offer from it). The wheels are a
      picture of that amount.

      Wheels roll up when the offer rises and down when it
      falls. Like a real counter, a wheel only turns if the
      amount actually passes through its digit.
  */

  const WHEEL_HEIGHT = 1.3; // in em, same as .wheel in dondshow.css

  function digitAt(units, place) {
    return Math.floor(units / 10 ** place) % 10;
  }

  /* Builds the wheels for a move between two amounts */
  function buildWheels(counter, from, to) {
    const cents = Number.isInteger(to) ? 0 : 2;
    const scale = 10 ** cents;
    const a = cents ? Math.round(from * scale) : Math.floor(from);
    const b = Math.round(to * scale);
    const up = b >= a;
    const places = Math.max(String(a).length, String(b).length, cents + 1);
    const wheels = [];
    let widthEm = 0.84; // the $ tile

    counter.innerHTML = '<span class="wheel"><span class="strip"><i>$</i></span></span>';

    for (let place = places - 1; place >= 0; place--) {
      const unit = 10 ** place;
      const leading = place > cents; // zeros in front are left blank
      const first = leading && a < unit ? "" : digitAt(a, place);
      const last = leading && b < unit ? "" : digitAt(b, place);

      /* Long spins are shortened by whole turns */
      let steps = Math.abs(Math.floor(b / unit) - Math.floor(a / unit));
      if (steps > 29) steps = 20 + (steps % 10);

      const faces = [first];
      for (let i = 1; i < steps; i++) {
        faces.push((((digitAt(a, place) + (up ? i : -i)) % 10) + 10) % 10);
      }
      if (steps) faces.push(last);
      if (!up) faces.reverse();

      const wheel = showElement('<span class="wheel"><span class="strip"></span></span>');
      const strip = wheel.firstElementChild;
      faces.forEach((f) => strip.appendChild(showElement(`<i>${f}</i>`)));
      strip.style.transform = `translateY(${up ? 0 : -steps * WHEEL_HEIGHT}em)`;
      if (last === "") wheel.classList.add("empty");
      counter.appendChild(wheel);
      wheels.push({ strip, steps, end: up ? -steps * WHEEL_HEIGHT : 0, place });
      widthEm += 0.84;

      const whole = place - cents;
      const mark = cents && place === cents ? "." : whole > 0 && whole % 3 === 0 ? "," : "";
      if (mark) {
        const dot = showElement(`<span class="wheel mark"><span class="strip"><i>${mark}</i></span></span>`);
        if (last === "") dot.classList.add("empty");
        counter.appendChild(dot);
        widthEm += 0.5;
      }
    }

    counter.style.setProperty("--width-em", widthEm);
    return { wheels, up };
  }

  /* Turns the text in `textElement` into a rolling counter */
  function makeCounter(textElement) {
    const counter = showElement('<div class="offer-counter" aria-hidden="true"></div>');
    let run = 0; // goes up with every roll, so an old one knows to stop

    textElement.classList.add("offer-source");
    textElement.after(counter);

    /* Rolls from one amount to another. Gives false if it was stopped early. */
    async function roll(from, to) {
      const mine = ++run;
      const stopped = () => mine !== run;

      counter.classList.remove("landed");

      if (showReducedMotion() || from === to) {
        buildWheels(counter, to, to);
        textElement.textContent = formatMoney(to);
        return true;
      }

      const { wheels, up } = buildWheels(counter, from, to);
      const { counterRestMs, counterRollMs, counterStaggerMs } = SHOW_SETTINGS;
      await delay(counterRestMs);
      if (stopped()) return false;

      let longest = 0;
      wheels.forEach(({ strip, steps, end, place }) => {
        if (!steps) return;
        const ms = counterRollMs + place * counterStaggerMs;
        longest = Math.max(longest, ms);
        strip.style.transition = `transform ${ms}ms cubic-bezier(0.25, 0.1, 0.2, 1)`;
        strip.style.transform = `translateY(${end}em)`;
      });

      /* Clicks that climb or fall with the amount, slowing towards the end */
      const started = performance.now();
      let clicking = true;
      (async () => {
        for (;;) {
          const p = Math.min(1, (performance.now() - started) / longest);
          if (!clicking || p === 1 || stopped()) return;
          Sound.play("tick", up ? p : 1 - p);
          await delay(45 + p * p * 170);
        }
      })();

      await delay(longest + 60);
      clicking = false;
      if (stopped()) return false;

      /* Wheels that are no longer needed fold away */
      counter.classList.add("landed");
      textElement.textContent = formatMoney(to);
      await delay(300);
      if (stopped()) return false;

      buildWheels(counter, to, to);
      counter.classList.remove("landed");
      return true;
    }

    return {
      roll,
      stop() {
        run++;
      },
    };
  }

  const offerCounter = makeCounter(document.getElementById("bankerOffer"));
  const ghostCounter = makeCounter(ghostBox.querySelector("strong"));

  async function revealOffer(offer) {
    /* The newest offer is already last in the history */
    await offerCounter.roll(offerHistory.length > 1 ? offerHistory[offerHistory.length - 2] : 0, offer);
    Sound.play("offer");
    taunt.querySelector("p").textContent = bankerLine;
    taunt.classList.remove("hidden");
    await delay(1100);
    say("ask", formatMoney(offer));
    lockBanker(false);
  }

  async function boostOffer(from, to) {
    lockBanker(true);
    await offerCounter.roll(from, to);
    Sound.play("offer");
    Sound.play("cheer", 0.7);
    say("boost", formatMoney(to));
    lockBanker(false);
  }

  /* ---------- Dialogs ---------- */

  function ask({ title, text, points = [], yes, no, focusNo }) {
    return new Promise((resolve) => {
      const box = showElement(`
        <div class="final-choice show-dialog" role="dialog" aria-modal="true" aria-labelledby="showDialogTitle">
          <div class="final-card">
            <h2 id="showDialogTitle"></h2><p></p>
            <div class="final-buttons">
              <button type="button" class="dialog-no"></button>
              <button type="button" class="dialog-yes"></button>
            </div>
          </div>
        </div>`);
      const yesButton = box.querySelector(".dialog-yes");
      const noButton = box.querySelector(".dialog-no");

      box.querySelector("h2").textContent = title;
      box.querySelector("p").textContent = text;
      if (points.length) {
        const list = showElement('<ul class="dialog-points"></ul>');
        points.forEach((point) => {
          const item = document.createElement("li");
          item.textContent = point;
          list.appendChild(item);
        });
        box.querySelector("p").after(list);
      }
      yesButton.textContent = yes;
      noButton.textContent = no;

      const close = (answer) => {
        box.remove();
        resolve(answer);
      };
      yesButton.addEventListener("click", () => close(true));
      noButton.addEventListener("click", () => close(false));
      box.addEventListener("keydown", (e) => {
        if (e.key === "Escape") close(false);
        if (e.key === "Tab") {
          e.preventDefault();
          (document.activeElement === yesButton ? noButton : yesButton).focus();
        }
      });

      document.body.appendChild(box);
      (focusNo ? noButton : yesButton).focus();
    });
  }

  /* ---------- Confetti ---------- */

  function confetti(amount = 160) {
    if (showReducedMotion()) return;

    const canvas = showElement('<canvas class="confetti" aria-hidden="true"></canvas>');
    document.body.appendChild(canvas);
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const g = canvas.getContext("2d");
    const colors = ["#daaa00", "#29a5c8", "#c73e55", "#44bd33", "#f4f5fb"];
    const bits = Array.from({ length: amount }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: -Math.random() * canvas.height * 0.7,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      fall: 150 + Math.random() * 170,
      sway: Math.random() * 6.3,
      spin: 2 + Math.random() * 5,
      color: colors[i % colors.length],
    }));
    const started = performance.now();
    let before = started;

    (function frame(now) {
      const dt = Math.min(0.05, (now - before) / 1000);
      const age = (now - started) / 1000;
      before = now;

      if (age > 6 || !canvas.isConnected) {
        canvas.remove();
        return;
      }

      g.clearRect(0, 0, canvas.width, canvas.height);
      g.globalAlpha = age > 5 ? 6 - age : 1;
      bits.forEach((b) => {
        b.y += b.fall * dt;
        const turn = age * b.spin + b.sway;
        g.save();
        g.translate(b.x + Math.sin(age * 1.6 + b.sway) * 26, b.y);
        g.rotate(turn * 0.5);
        g.scale(1, Math.cos(turn));
        g.fillStyle = b.color;
        g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        g.restore();
      });
      requestAnimationFrame(frame);
    })(started);
  }

  const isBigWin = (amount) => amount >= maxPrize * SHOW_SETTINGS.bigWinShare;

  /* ---------- Called by dond.js ---------- */

  return {
    say,
    address,
    suspense,
    judge,
    react,
    finalSuspense,
    bankerMood,
    ring,
    revealOffer,
    boostOffer,
    playOnBar,
    ghostBox,

    gameStarted() {
      showStore("dond.name", playerName());
      Sound.unlock();
      window.scrollTo(0, 0); // the menu may have been scrolled on a phone
      say("welcome");
    },

    /* ---------- Main menu, saved game ---------- */

    onMenu(action) {
      menuButtons.forEach((button) => button.addEventListener("click", action));
    },

    onContinue(action) {
      continueCard.querySelector("button").addEventListener("click", action);
    },

    paintContinue() {
      const saved = loadSavedGame();
      continueCard.classList.toggle("hidden", !saved);
      if (!saved) return;

      const left = saved.cases.filter((c) => !c.opened).length;
      continueCard.querySelector("span").textContent = saved.dealAmount
        ? `Deal taken: ${formatMoney(saved.dealAmount)}`
        : `Round ${Math.min(saved.round, ROUND_CASES.length)}, ${left} cases left, your case is ${saved.playerCase}`;
    },

    gameContinued(memory) {
      lastAverage = memory.lastAverage;
      bankerLine = memory.bankerLine;
      showStore("dond.name", playerName());
      Sound.unlock();
      window.scrollTo(0, 0);
      showHint();
      say("welcomeBack");
    },

    /* What the Banker needs to remember in a saved game */
    bankerMemory() {
      return { lastAverage, bankerLine };
    },

    confirmQuit() {
      return ask({
        title: "Quit this game?",
        text: "You'll go back to the main menu and this game will be lost.",
        yes: "Yes, quit",
        no: "Keep playing",
        focusNo: true,
      });
    },

    confirmNewGame() {
      return ask({
        title: "Start a new game?",
        text: "Your game in progress will be lost. You can go back and continue it instead.",
        yes: "Start new game",
        no: "Go back",
        focusNo: true,
      });
    },

    /* ---------- Banker's hint ---------- */

    onTakeHint(action) {
      hintShop.querySelector("button").addEventListener("click", action);
    },

    paintHintShop() {
      const state = getHintState();
      hintShop.classList.toggle("hidden", !state);
      hintShop.querySelector("button").classList.toggle("hidden", state !== "available");
      hintShop.querySelector("p").textContent =
        state === "useless"
          ? "No hint this round: every prize left is on the same side of the board."
          : "Learn which side of the board your case is on. But he'll know it too, and change this offer.";
    },

    confirmHint(lastOffer) {
      return ask({
        title: "Take the hint?",
        text: "You learn which side your case is on, and so does he.",
        points: [
          "This offer goes up or down to match.",
          lastOffer
            ? "No Deal means no more offers: you open the other 2 cases and win what's in yours."
            : "No Deal means opening 2 cases before his next offer.",
          "No swapping cases at the end.",
        ],
        yes: "Take the hint",
        no: "No thanks",
        focusNo: true,
      });
    },

    async hintTaken(before, after, side) {
      lockBanker(true);
      hintShop.classList.add("hidden");
      taunt.classList.add("hidden");
      showHint();
      Sound.play("pick");
      say(side === "BOTH" ? "hintBoth" : "hint", side);
      await delay(1800);
      await offerCounter.roll(before, after);
      Sound.play("offer");
      Sound.play(after > before ? "cheer" : "groan", 0.8);
      taunt.querySelector("p").textContent = bankerLine;
      taunt.classList.remove("hidden");
      await delay(700);
      say("newOffer", formatMoney(after));
      lockBanker(false);
    },

    reset() {
      lastAverage = null;
      hintShop.classList.add("hidden");
      stopTension();
      lockBanker(false);
      taunt.classList.add("hidden");
      verdictBadge.classList.add("hidden");
      hideHint();
      ghostCounter.stop();
      playOnBar.classList.add("hidden");
      ghostBox.classList.add("hidden");
      playerCaseElement.classList.remove("opening");
      document.querySelectorAll(".confetti, .show-dialog").forEach((e) => e.remove());
      document.body.classList.remove("play-on");
    },

    caseChosen(number) {
      Sound.play("pick");
      say("caseChosen", String(number));
    },

    nextCasePrompt(remaining) {
      if (remaining !== 1) return;
      say(cases.filter((c) => !c.opened).length === 2 ? "onlyYours" : "lastCase");
    },

    confirmDeal(offer) {
      return ask({
        title: `Take ${formatMoney(offer)}?`,
        text: "Are you sure? Once you say deal, it's final.",
        yes: "Yes, deal!",
        no: "Let me think",
        focusNo: true,
      });
    },

    askPlayOn(offer) {
      return ask({
        title: "What would have happened?",
        text: `Your ${formatMoney(offer)} is safe. Open the rest of the cases for fun and see if you left at the right time.`,
        yes: "Play it out",
        no: "Show my case",
      });
    },

    dealMade(offer) {
      Sound.play("deal");
      say("deal", formatMoney(offer));
    },

    noDealMade(offer) {
      showHint();
      Sound.play("noDeal");
      say("noDeal", formatMoney(offer));
    },

    playOnStarted(offer) {
      document.body.classList.add("play-on");
      playOnBar.querySelector("#bankedAmount").textContent = `Banked: ${formatMoney(offer)}`;
      playOnBar.classList.remove("hidden");
      showHint();
      taunt.classList.add("hidden");
      say("playOn");
    },

    /* The offer he would have made: shown with a Keep going button only */
    ghostOffer(offer, banked) {
      const diff = offer - banked;
      const note = ghostBox.querySelector("small");
      const button = ghostBox.querySelector("button");
      const previous = ghostOffers.length > 1 ? ghostOffers[ghostOffers.length - 2] : banked;

      note.textContent = "\u00a0";
      renderOfferLadder(null);
      ghostBox.classList.remove("hidden");

      ghostCounter.roll(previous, offer).then((landed) => {
        if (!landed) return; // the player has already moved on
        note.textContent =
          diff === 0
            ? "The same as your deal"
            : `${formatMoney(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than your deal`;
        renderOfferLadder(offer);
        Sound.play("offer");
        say(diff > 0 ? "ghostHigher" : "ghostLower", formatMoney(offer));
      });

      return new Promise((resolve) => {
        button.addEventListener(
          "click",
          () => {
            ghostCounter.stop();
            resolve();
          },
          { once: true },
        );
        button.focus({ preventScroll: true });
      });
    },

    verdict(kind, held, banked) {
      playOnBar.classList.add("hidden");
      document.body.classList.remove("play-on");
      verdictBadge.textContent = { good: "Good deal", bad: "Bad deal", even: "Even deal" }[kind];
      verdictBadge.dataset.kind = kind;
      verdictBadge.classList.remove("hidden");
      say(`${kind}Deal`, formatMoney(held));
      Sound.play(kind === "bad" ? "lose" : "win");
      if (kind !== "bad" && isBigWin(banked)) confetti();
    },

    finalWin(amount) {
      const big = isBigWin(amount);
      say(big ? "win" : "smallWin", formatMoney(amount));
      Sound.play(big ? "win" : "lose");
      if (big) confetti(amount === maxPrize ? 280 : 160);
    },

    topPrizeWin() {
      say("topPrize", formatMoney(maxPrize));
      Sound.play("win");
      confetti(280);
    },

    chestOpening() {
      Sound.startTension(0.3);
    },

    chestOpened(percent) {
      Sound.stopTension();
      Sound.play("open");
      Sound.play(percent >= 50 ? "cheer" : "pick", 0.8);
    },

    finalChoice() {
      say("finalChoice");
    },
  };
})();
