/* =========================================================
   DEAL OR NO DEAL
   COMPLETE GAME SCRIPT
========================================================= */

/* =========================================================
   MASTER PRIZE BOARD
========================================================= */

/*const BASE_PRIZES = [
  0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750, 1000, 5000, 10000,
  25000, 50000, 75000, 100000, 200000, 300000, 400000, 500000, 750000, 1000000,
];*/

const BASE_PRIZES = [
  0.01, 1, 10, 50, 100, 200, 300, 500, 800, 1000, 3000, 5000, 10000, 50000, 80000, 100000, 150000, 200000, 250000, 300000, 400000, 500000, 600000, 700000, 800000, 1000000,
];

/* =========================================================
   GAME SETTINGS
========================================================= */

const TOTAL_CASES = 26;

/*
    Prize sets shown in the main menu dropdown.
    "ref" is the top prize the base list was written for;
    other top prizes scale the whole list proportionally.
*/

const CLASSIC_PRIZES = [
  0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750, 1000, 5000, 10000,
  25000, 50000, 75000, 100000, 200000, 300000, 400000, 500000, 750000, 1000000,
];

const SET_1 = [
  1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750, 1000, 2000, 2500, 5000, 7500, 10000, 20000, 30000, 40000, 50000, 100000, 200000, 250000, 500000,
];

const SET_2 = [
  100, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 14000, 16000, 18000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 60000, 75000, 100000,
];

const SET_3 = [
  1, 5, 10, 15, 20, 25, 50, 75, 100, 150, 250, 500, 750, 1000, 1500, 2500, 5000, 7500, 10000, 15000, 25000, 50000, 75000, 100000, 150000, 250000,
];

const PRIZE_SETS = {
  standard: {
    label: "Standard",
    base: BASE_PRIZES,
    ref: 1000000,
    note: "26 values from $0.01, scaled to your top prize.",
  },
  classic: {
    label: "Classic",
    base: CLASSIC_PRIZES,
    ref: 1000000,
    note: "The TV show ladder from 1¢, scaled to your top prize.",
  },
  custom: {
    label: "Custom",
    base: null,
    ref: null,
    note: "Type exactly 26 values. Top prize cases still replace the bottom of the right side.",
  },
  set1: {
    label: "Set 1",
    base: SET_1,
    ref: 500000, // the top value in your list
    note: "This set range from 1 to 500,000",
  },
  set2: {
    label: "Set 2",
    base: SET_2,
    ref: 100000, // the top value in your list
    note: "This set range from 1 to 100,000",
  },
  set3: {
    label: "Set 3",
    base: SET_3,
    ref: 250000, // the top value in your list
    note: "This set range from 1 to 250,000",
  },
};

let prizeSetKey = "standard";
let customPrizeValues = [];

/* Most cases that may share the top prize (keeps the hint side unambiguous) */
const MAX_TOP_PRIZE_CASES = 12;

/*
    Actual Deal or No Deal round structure:

    Round 1 → 6
    Round 2 → 5
    Round 3 → 4
    Round 4 → 3
    Round 5 → 2
    Round 6 → 1
    Round 7 → 1
    Round 8 → 1
    Round 9 → 1
*/

const ROUND_CASES = [6, 5, 4, 3, 2, 1, 1, 1, 1];

/*
    The Banker's hint (which side of the board the player's
    case is on) can be taken once, at the offer in these rounds.

    - The Banker then knows it too: this offer and every later
      one are based only on the prizes on that side.
    - Playing on costs an extra case: the next offer is skipped.
    - There is no keep or swap at the end.

    Round 8 is the last one, because after round 9 there is
    no next offer left to skip.
*/

const HINT_FIRST_ROUND = 6;

const HINT_LAST_ROUND = 8;

/* =========================================================
   GAME STATE
========================================================= */

let maxPrize = 1000000;

let topPrizeCount = 1;

let prizes = [];

let cases = [];

let playerCase = null;

let playerCaseValue = null;

let originalPlayerCase = null;

let round = 1;

let casesToOpen = 0;

let openedCasesThisRound = 0;

let gameOver = false;

let waitingForDeal = false;

/*
    After a deal the player can open the rest of the
    cases "for fun" to see what would have happened.
*/

let playOn = false;

let playOnSkip = false;

let dealAmount = 0;

let ghostOffers = [];

/* The offer the player is looking at right now */

let offerOnTable = 0;

/* =========================================================
   SUPER CHEST STATE
========================================================= */

let superChestAvailable = false;
let superChestBenefitAvailable = false;
let superChestBenefitUsed = false;
let superChestCases = [];
let superChestPlayerCases = [];
let superChestBankerCases = [];
let superChestPlayerTotal = 0;
let superChestBankerTotal = 0;
const SUPER_CHEST_CASE_COUNT = 20;
let superChestPhase = "inactive";
let superChestBusy = false;
let superChestTurn = 0;
let superChestPendingCase = null;

/* =========================================================
   GAME LOG
========================================================= */

/*
    Every important game event is stored here.

    The log is converted into a readable
    .txt file when the game ends.
*/

let gameLog = [];

let gameStartTime = null;

/* =========================================================
   DOM ELEMENTS
========================================================= */

const setupScreen = document.getElementById("setupScreen");

const gameScreen = document.getElementById("gameScreen");

const maxPrizeInput = document.getElementById("maxPrize");

const startButton = document.getElementById("startButton");

const casesContainer = document.getElementById("casesContainer");

const playerCaseElement = document.getElementById("playerCase");

const instruction = document.getElementById("instruction");

const instructionRound = document.getElementById("instructionRound");

const roundNumber = document.getElementById("roundNumber");

const casesLeftElement = document.getElementById("casesLeft");

const leftMoneyBoard = document.getElementById("leftMoneyBoard");

const rightMoneyBoard = document.getElementById("rightMoneyBoard");

/* =========================================================
   BANKER ELEMENTS
========================================================= */

const bankerSection = document.getElementById("bankerSection");

const bankerWaiting = document.getElementById("bankerWaiting");

const bankerOfferContent = document.getElementById("bankerOfferContent");

const bankerOffer = document.getElementById("bankerOffer");

const bankerHintElement = document.getElementById("bankerHint");

const superChestBenefitButton = document.getElementById(
  "superChestBenefitButton",
);
const superChestElement = document.getElementById("superChest");
const superChestInstruction = document.getElementById("superChestInstruction");
const superChestCasesElement = document.getElementById("superChestCases");
const superChestPlayerTotalElement = document.getElementById(
  "superChestPlayerTotal",
);
const superChestBankerTotalElement = document.getElementById(
  "superChestBankerTotal",
);
const superChestResultElement = document.getElementById("superChestResult");
const superChestContinueButton = document.getElementById(
  "superChestContinueButton",
);

const dealButton = document.getElementById("dealButton");

const noDealButton = document.getElementById("noDealButton");

/* =========================================================
   FINAL / MESSAGE ELEMENTS
========================================================= */

const finalChoice = document.getElementById("finalChoice");

const keepButton = document.getElementById("keepButton");

const swapButton = document.getElementById("swapButton");

const message = document.getElementById("message");

const newGameButton = document.getElementById("newGameButton");

/* New UI elements */
const setupError = document.getElementById("setupError");
const topCountInput = document.getElementById("topCount");
const prizeSetSelect = document.getElementById("prizeSet");
const prizeSetNote = document.getElementById("prizeSetNote");
const topPrizeField = document.getElementById("topPrizeField");
const customField = document.getElementById("customField");
const customValuesInput = document.getElementById("customValues");
const customCountElement = document.getElementById("customCount");
const openPips = document.getElementById("openPips");
const topPrizeElement = document.getElementById("topPrize");
const prizesLeftElement = document.getElementById("prizesLeft");
const offerHistoryElement = document.getElementById("offerHistory");
const resultPanel = document.getElementById("resultPanel");
const resultTitle = document.getElementById("resultTitle");
const resultDetail = document.getElementById("resultDetail");
const prizeToggle = document.getElementById("prizeToggle");
const prizeClose = document.getElementById("prizeClose");
const prizeBackdrop = document.getElementById("prizeBackdrop");

/* =========================================================
   START GAME
========================================================= */

startButton.addEventListener("click", requestStart);

/* A new game replaces the saved one, so check first */
async function requestStart() {
  if (loadSavedGame() && !(await Show.confirmNewGame())) return;

  startGame();
}

function startGame() {
  maxPrize = Number(maxPrizeInput.value);
  setupError.textContent = "";

  topPrizeCount = Number(topCountInput.value);

  if (
    !Number.isInteger(topPrizeCount) ||
    topPrizeCount < 1 ||
    topPrizeCount > MAX_TOP_PRIZE_CASES
  ) {
    setupError.textContent = `Top prize cases must be a whole number from 1 to ${MAX_TOP_PRIZE_CASES}.`;
    topCountInput.focus();
    return;
  }

  prizeSetKey = prizeSetSelect.value;

  if (prizeSetKey === "custom") {
    const parsed = parseCustomPrizes(customValuesInput.value);

    if (parsed.error) {
      setupError.textContent = parsed.error;
      customValuesInput.classList.add("invalid");
      customValuesInput.focus();
      return;
    }

    customValuesInput.classList.remove("invalid");
    customPrizeValues = parsed.values;
    maxPrize = Math.max(...customPrizeValues);
  } else if (!maxPrize || maxPrize <= 0) {
    setupError.textContent = "Enter a top prize greater than 0.";
    maxPrizeInput.focus();

    return;
  }

  clearSavedGame();

  resetGame();

  /*
        Record start time.
    */

  gameStartTime = new Date();

  /*
        Generate prize board.
    */

  prizes = generatePrizeBoard(maxPrize);

  /*
        Create cases.
    */

  cases = createCases(prizes);

  /*
        Start game log.
    */

  addLog({
    type: "GAME_START",

    date: formatDateTime(gameStartTime),

    maximumPrize: maxPrize,

    topPrizeCount: topPrizeCount,

    prizeSet: PRIZE_SETS[prizeSetKey].label,

    prizeBoard: [...prizes],
  });

  /*
        Switch screens.
    */

  setupScreen.classList.add("hidden");

  gameScreen.classList.remove("hidden");

  /*
        Render game.
    */

  renderMoneyBoard();

  renderCases();

  updateGameInfo();

  instruction.textContent = "CHOOSE YOUR CASE";

  message.textContent = "";

  Show.gameStarted();
}

/* =========================================================
   RESET GAME
========================================================= */

function hideLegacyCounterOfferUI() {
  const counterButton = document.getElementById("counterButton");
  const counterPanel = document.getElementById("counterPanel");

  if (counterButton) {
    counterButton.classList.add("hidden");
  }

  if (counterPanel) {
    counterPanel.classList.add("hidden");
  }
}

function resetGame() {
  resetUiExtras();
  if (bankerHintElement) {
    bankerHintElement.classList.add("hidden");
    bankerHintElement.textContent = "";
  }

  playerCase = null;

  playerCaseValue = null;

  originalPlayerCase = null;

  round = 1;

  casesToOpen = 0;

  openedCasesThisRound = 0;

  gameOver = false;

  waitingForDeal = false;

  playOn = false;
  playOnSkip = false;
  dealAmount = 0;
  ghostOffers = [];
  offerOnTable = 0;
  Show.reset();

  superChestAvailable = false;
  superChestBenefitAvailable = false;
  superChestBenefitUsed = false;
  superChestCases = [];
  superChestPlayerCases = [];
  superChestBankerCases = [];
  superChestPlayerTotal = 0;
  superChestBankerTotal = 0;
  superChestPhase = "inactive";
  superChestBusy = false;
  superChestTurn = 0;
  superChestPendingCase = null;
  document.getElementById("superChestDecision")?.remove();
  superChestElement.classList.add("hidden");
  superChestBenefitButton.classList.add("hidden");

  /*
        Reset log.
    */

  gameLog = [];

  gameStartTime = null;

  /*
        Hide Banker.
    */

  hideBankerUi();

  bankerWaiting.classList.remove("hidden");

  bankerOfferContent.classList.add("hidden");

  /*
        Hide final choice.
    */

  finalChoice.classList.add("hidden");

  /*
        Hide new game button.
    */

  newGameButton.classList.add("hidden");

  const logButton = document.getElementById("downloadLogButton");

  if (logButton) {
    logButton.remove();
  }

  /*
        Reset player case display.
    */

  playerCaseElement.textContent = "?";

  message.textContent = "";
}

/* =========================================================
   GENERATE PRIZE BOARD
========================================================= */

function generatePrizeBoard(maximumPrize) {
  /*
        Custom set: the player typed every value,
        so use them as they are (sorted ascending).
    */

  if (prizeSetKey === "custom") {
    const custom = [...customPrizeValues].sort((a, b) => a - b);

    for (let k = 0; k < topPrizeCount; k++) {
      custom[custom.length - 1 - k] = maximumPrize;
    }

    return custom;
  }

  const set = PRIZE_SETS[prizeSetKey] || PRIZE_SETS.standard;
  const multiplier = maximumPrize / set.ref;

  let generated = set.base.map((value) => {
    const scaled = value * multiplier;

    return smartRound(scaled);
  });

  /*
        Highest prize must equal
        the user's chosen amount.
    */

  generated[generated.length - 1] = maximumPrize;

  /*
        Keep values ascending.
    */

  for (let i = 1; i < generated.length; i++) {
    if (generated[i] <= generated[i - 1]) {
      generated[i] = generated[i - 1] + getMinimumIncrement(generated[i - 1]);
    }
  }

  /*
        Restore exact maximum.
    */

  generated[generated.length - 1] = maximumPrize;

  /*
        Top prize cases: overwrite the last N slots
        (the right side, counted from the bottom)
        with the jackpot amount.
    */

  for (let k = 0; k < topPrizeCount; k++) {
    generated[generated.length - 1 - k] = maximumPrize;
  }

  return generated;
}

/* =========================================================
   SMART ROUNDING
========================================================= */

function smartRound(value) {
  if (value < 0.01) {
    return 0.01;
  }

  if (value < 1) {
    return Math.round(value * 100) / 100;
  }

  return Math.round(value / 1) * 1;
}

function smartRoundOffer(value) {
  if (value < 0.01) {
    return 0.01;
  }

  if (value < 1) {
    return Math.round(value * 100) / 100;
  }

  if (value < 10) {
    return Math.round(value * 1) / 1;
  }

  if (value < 100) {
    return Math.round(value / 1) * 1;
  }

  if (value < 1000) {
    return Math.round(value / 10) * 10;
  }

  if (value < 10000) {
    return Math.round(value / 100) * 100;
  }

  return Math.round(value / 1000) * 1000;
}

/* =========================================================
   MINIMUM PRIZE INCREMENT
========================================================= */

function getMinimumIncrement(value) {
  if (value < 1) {
    return 0.01;
  }

  return 1;
}

/* =========================================================
   CREATE CASES
========================================================= */

function createCases(prizeValues) {
  const shuffledPrizes = [...prizeValues];

  shuffle(shuffledPrizes);

  return shuffledPrizes.map((value, index) => {
    return {
      number: index + 1,

      value: value,

      opened: false,

      isPlayerCase: false,
    };
  });
}

/* =========================================================
   SHUFFLE
========================================================= */

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

/* =========================================================
   RENDER CASES
========================================================= */

function renderCases() {
  casesContainer.innerHTML = "";

  cases.forEach((gameCase) => {
    const button = document.createElement("button");
    const label = String(gameCase.number);
    const showValue = gameCase.opened || gameOver;

    button.type = "button";
    button.className = "case";
    button.dataset.caseNumber = gameCase.number;

    if (gameCase.isPlayerCase) button.classList.add("player-selected");

    if (showValue) {
      button.classList.add("disabled", "revealed");
      button.dataset.tier = getTier(gameCase.value);
      button.textContent = formatCompact(gameCase.value);
      button.disabled = true;
      button.setAttribute(
        "aria-label",
        `Case ${label}${gameCase.isPlayerCase ? ", your case" : ""}: ${formatMoney(gameCase.value)}`,
      );
    } else {
      button.innerHTML = `<span class="case-num">${label}</span>`;
      button.setAttribute(
        "aria-label",
        gameCase.isPlayerCase ? `Case ${label}, your case` : `Case ${label}`,
      );
      button.addEventListener("click", () => handleCaseClick(gameCase));
    }

    casesContainer.appendChild(button);
  });
}

/* =========================================================
   HANDLE CASE CLICK
========================================================= */

function handleCaseClick(gameCase) {
  if (gameOver) {
    return;
  }

  if (waitingForDeal) {
    return;
  }

  if (gameCase.opened) {
    return;
  }

  /*
        FIRST CASE

        Select player's case.
    */

  if (playerCase === null) {
    playerCase = gameCase.number;

    originalPlayerCase = gameCase.number;

    playerCaseValue = gameCase.value;

    gameCase.isPlayerCase = true;

    playerCaseElement.textContent = String(playerCase);

    /*
            Record player's case.
        */

    addLog({
      type: "PLAYER_CASE_SELECTED",

      caseNumber: gameCase.number,

      value: gameCase.value,
    });

    /*
            First round opens 6 cases.
        */

    casesToOpen = ROUND_CASES[0];

    instruction.textContent = `OPEN ${casesToOpen} CASES`;

    updateGameInfo();

    message.textContent =
      "YOUR CASE HAS BEEN SELECTED. " + "CHOOSE A CASE TO START.";

    Show.caseChosen(gameCase.number);

    saveGame("open");

    renderCases();

    return;
  }

  /*
        Cannot open player's own case.
    */

  if (gameCase.number === playerCase) {
    message.textContent = "THAT'S YOUR CASE! " + "CHOOSE ANOTHER ONE.";

    return;
  }

  openCase(gameCase);
}

/* =========================================================
   OPEN CASE
========================================================= */

async function openCase(gameCase) {
  waitingForDeal = true;

  const caseButton = document.querySelector(
    `.case[data-case-number="${gameCase.number}"]`,
  );

  if (!caseButton) {
    waitingForDeal = false;

    return;
  }

  caseButton.classList.add("opening");

  instruction.textContent = `OPENING CASE ${String(gameCase.number)}...`;

  const mood = Show.judge(gameCase);

  await Show.suspense();

  /*
        Mark opened.
    */

  gameCase.opened = true;

  openedCasesThisRound++;

  caseButton.classList.remove("opening");

  caseButton.classList.add("revealed");

  /*
        Record case opening.
    */

  addLog({
    type: playOn ? "AFTER_DEAL_CASE" : "CASE_OPENED",

    [playOn ? "afterRound" : "round"]: round,

    caseNumber: gameCase.number,

    value: gameCase.value,
  });

  saveGame("open");

  /*
        Display amount.
    */

  caseButton.dataset.tier = getTier(gameCase.value);
  caseButton.textContent = formatCompact(gameCase.value);

  caseButton.classList.add("revealed");

  message.textContent =
    `CASE ${String(gameCase.number)} CONTAINS ` +
    `${formatMoney(gameCase.value)}.`;

  await Show.react(mood, gameCase.value);

  /*
        Remove prize from board.
    */

  eliminatePrize(gameCase.value);

  renderMoneyBoard();

  renderCases();

  updateGameInfo();

  await delay(300);

  continueRound();
}

/* Decides what follows an opened case */
function continueRound() {
  /*
        Playing on after a deal: stop when asked to,
        or when there is nothing left to find out.
    */

  if (playOn && (playOnSkip || onlyTopPrizesRemain())) {
    finishPlayOn();

    return;
  }

  /*
        Only top prize cases left? The player has won.
    */

  if (onlyTopPrizesRemain()) {
    declareTopPrizeWin();

    return;
  }

  /*
        Round complete?
    */

  if (openedCasesThisRound >= casesToOpen) {
    waitingForDeal = true;

    if (cases.filter((gameCase) => !gameCase.opened).length === 1) {
      /* The hint was taken in round 8: only the player's case is left */
      if (playOn) {
        finishPlayOn();
      } else {
        revealFinalResult();
      }
    } else if (playOn) {
      showGhostOffer();
    } else {
      showBanker();
    }
  } else {
    waitingForDeal = false;

    const remaining = casesToOpen - openedCasesThisRound;

    instruction.textContent =
      `OPEN ${remaining} MORE CASE` + `${remaining === 1 ? "" : "S"}`;

    Show.nextCasePrompt(remaining);
  }
}

/* =========================================================
   ELIMINATE PRIZE
========================================================= */

function eliminatePrize(value) {
  /* Only ONE board slot per opened case, even if values repeat. */
  const slot = [...document.querySelectorAll(".money-value")].find(
    (el) => Number(el.dataset.value) === value && !el.classList.contains("eliminated"),
  );

  if (slot) slot.classList.add("eliminated");
}

/* =========================================================
   RENDER MONEY BOARD
========================================================= */

function renderMoneyBoard() {
  leftMoneyBoard.innerHTML = "";
  rightMoneyBoard.innerHTML = "";

  const half = Math.ceil(prizes.length / 2);

  prizes.forEach((value, index) => {
    const element = document.createElement("div");

    element.className = "money-value";
    element.dataset.value = value;
    element.dataset.tier = getTier(value);

    // Remove the "$" from formatMoney() so we can display
    // the currency symbol and amount separately.
    const formattedAmount = formatMoney(value).replace("$", "");

    element.innerHTML = `
      <span class="money-symbol">$</span>
      <span class="money-amount">${formattedAmount}</span>
    `;

    if (index < half) {
      leftMoneyBoard.appendChild(element);
    } else {
      rightMoneyBoard.appendChild(element);
    }
  });

  /*
      Reapply eliminated prizes.
  */

  cases.forEach((gameCase) => {
    if (gameCase.opened) {
      eliminatePrize(gameCase.value);
    }
  });
}

/* =========================================================
   FORMAT MONEY
========================================================= */

function formatMoney(value) {
  return (
    "$" +
    value.toLocaleString("en-US", {
      minimumFractionDigits: value < 1 && value !== Math.floor(value) ? 2 : 0,

      maximumFractionDigits: 2,
    })
  );
}

/* =========================================================
   UPDATE GAME INFO
========================================================= */

function updateGameInfo() {
  roundNumber.textContent = round;

  const unopenedCases = cases.filter((gameCase) => !gameCase.opened).length;

  casesLeftElement.textContent = unopenedCases;

  refreshHud();
}

/* =========================================================
   BANKER'S HINT
========================================================= */

/* Which side of the board an amount is on. BOTH if it is listed on each side. */
function boardSide(value) {
  const half = Math.ceil(prizes.length / 2);
  const left = prizes.indexOf(value) < half;
  const right = prizes.lastIndexOf(value) >= half;

  return left && right ? "BOTH" : left ? "LEFT" : "RIGHT";
}

/* The hint the player took, or undefined */
function getHint() {
  return gameLog.find((event) => event.type === "BANKER_HINT");
}

/* The prizes the player's case can still hold, as far as the Banker knows */
function getBankerValues() {
  const hint = getHint();

  return cases
    .filter((c) => !c.opened)
    .map((c) => c.value)
    .filter((value) => !hint || boardSide(value) === hint.side);
}

/*
    "available": the hint can be taken now
    "useless":   every prize left is on one side, which the
                 player can already see, so it isn't offered
    null:        wrong round, or already taken
*/
function getHintState() {
  if (round < HINT_FIRST_ROUND || round > HINT_LAST_ROUND || playOn || getHint()) {
    return null;
  }

  const sides = new Set(getBankerValues().map(boardSide));

  return sides.size > 1 ? "available" : "useless";
}

async function takeBankerHint() {
  if (getHintState() !== "available" || gameOver) {
    return;
  }

  if (!(await Show.confirmHint(round === ROUND_CASES.length - 1))) {
    focusBanker();

    return;
  }

  const before = offerOnTable;

  const side = boardSide(playerCaseValue);

  const hint = {
    type: "BANKER_HINT",
    round: round,
    side: side,
    offerBefore: before,
  };

  addLog(hint);

  /* From here on getBankerValues() only counts that side */

  let after = calculateBankerOffer(true);

  /* A Super Chest bonus already used on this offer still counts */

  if (
    gameLog.some(
      (event) =>
        event.type === "SUPER_CHEST_BENEFIT_USED" && event.round === round,
    )
  ) {
    after = Math.min(
      smartRoundOffer(after * (1 + superChestBoostPct / 100)),
      getTopPrizeInPlay(),
    );
  }

  gameLog[gameLog.length - 1].offerAfter = after;

  offerOnTable = after;

  offerHistory[offerHistory.length - 1] = after;

  saveGame("offer");

  message.textContent = "NOW THE BANKER KNOWS IT TOO.";

  renderOfferLadder(null);

  await Show.hintTaken(before, after, side);

  renderOfferLadder(after);

  focusBanker();
}

/*
    Moves to the next round. If the hint was taken at this
    round's offer, its price is due: the next round's cases
    and one more are opened together, and that offer is skipped.
    Returns true when that happens.
*/
function advanceRound() {
  const hint = getHint();

  const priceDue = Boolean(hint && hint.round === round);

  if (!priceDue) {
    round++;

    casesToOpen = ROUND_CASES[round - 1] || 0;

    return false;
  }

  casesToOpen = (ROUND_CASES[round] || 0) + (ROUND_CASES[round + 1] || 1);

  round = Math.min(round + 2, ROUND_CASES.length);

  return true;
}

/* =========================================================
   SHOW BANKER
========================================================= */

/* `resumed` is true when a saved game returns to an offer already made */
async function showBanker(resumed = false) {
  waitingForDeal = true;
  document.body.classList.add("banker-active");
  closePrizes();

  if (!resumed) {
    offerOnTable = calculateBankerOffer();

    offerHistory.push(offerOnTable);

    addLog({
      type: "BANKER_OFFER",
      round: round,
      offer: offerOnTable,
    });

    saveGame("offer");
  }

  const offer = offerOnTable;

  bankerOffer.textContent = formatMoney(0);

  bankerSection.classList.remove("hidden");
  bankerWaiting.classList.remove("hidden");
  bankerOfferContent.classList.add("hidden");

  instruction.textContent = "THE BANKER IS CALLING...";
  message.textContent = "PLEASE WAIT FOR THE BANKER'S OFFER.";

  /* The offer joins the list only after it has been revealed */
  renderOfferLadder(null);

  renderOfferHistory();

  bankerHintElement.classList.add("hidden");

  superChestBenefitButton.classList.add("hidden");

  await Show.ring();

  bankerWaiting.classList.add("hidden");

  bankerOfferContent.classList.remove("hidden");

  instruction.textContent = "THE BANKER HAS MADE AN OFFER";

  await Show.revealOffer(offer);

  if (superChestBenefitAvailable && !superChestBenefitUsed) {
    superChestBenefitButton.classList.remove("hidden");
  } else {
    superChestBenefitButton.classList.add("hidden");
  }

  hideLegacyCounterOfferUI();

  instruction.textContent = "DEAL OR NO DEAL?";

  renderOfferLadder(offer);

  focusBanker();

  Show.paintHintShop();

  message.textContent = "THE CASES ARE LOCKED UNTIL YOU ANSWER.";
}

/* =========================================================
   SUPER CHEST
========================================================= */

superChestBenefitButton.addEventListener("click", useSuperChestBenefit);
superChestContinueButton.addEventListener("click", finishSuperChest);

/* ---------------------------------------------------------
   SUPER CHEST: PICK YOUR BOOST

   20 sealed cases hold +5% to +100%, in steps of 5%.
   The player picks one. Whatever it holds becomes a
   one-time boost they can apply to any later Banker offer.
--------------------------------------------------------- */

const SUPER_CHEST_BOOSTS = Array.from({ length: 20 }, (_, i) => (i + 1) * 5);

let superChestBoostPct = 0;

function startSuperChest() {
  superChestAvailable = true;
  superChestBenefitAvailable = false;
  superChestBenefitUsed = false;
  superChestBoostPct = 0;
  superChestPlayerCases = [];
  superChestBankerCases = [];
  superChestPlayerTotal = 0;
  superChestBankerTotal = 0;
  superChestTurn = 0;
  superChestBusy = false;
  superChestPendingCase = null;
  superChestPhase = "pick";

  const values = shuffle([...SUPER_CHEST_BOOSTS]);
  superChestCases = values.map((value, index) => ({
    number: index + 1,
    value,
    revealed: false,
    picked: false,
  }));

  waitingForDeal = true;
  hideBankerUi();
  finalChoice.classList.add("hidden");
  superChestElement.classList.remove("hidden");
  superChestResultElement.classList.add("hidden");
  superChestContinueButton.classList.add("hidden");

  instruction.textContent = "SUPER CHEST";
  message.textContent = "PICK ONE CASE TO WIN A BOOST FOR A FUTURE BANKER OFFER.";
  superChestInstruction.textContent =
    "Pick one case. Whatever it holds, from +5% to +100%, is your boost on a later Banker offer.";

  renderSuperChestCases();

  addLog({
    type: "SUPER_CHEST_START",
    round: 3,
    mode: "PICK_A_BOOST",
    caseCount: superChestCases.length,
    values: superChestCases.map(({ number, value }) => ({ caseNumber: number, value })),
  });

  saveGame("chest");
}

function renderSuperChestCases() {
  superChestCasesElement.innerHTML = "";

  superChestCases.forEach((c) => {
    const button = document.createElement("button");
    const num = String(c.number);

    button.type = "button";
    button.className = "super-chest-case";
    button.dataset.miniCaseNumber = c.number;
    button.textContent = c.revealed ? `+${c.value}%` : num;

    if (c.revealed) button.classList.add("revealed");
    if (c.picked) button.classList.add("picked");

    button.setAttribute(
      "aria-label",
      c.revealed ? `Case ${num}: +${c.value}%${c.picked ? ", your pick" : ""}` : `Case ${num}`,
    );

    const interactive = superChestPhase === "pick" && !superChestBusy;
    button.disabled = !interactive;
    if (interactive) button.addEventListener("click", () => pickSuperChestCase(c));

    superChestCasesElement.appendChild(button);
  });
}

async function pickSuperChestCase(c) {
  if (superChestPhase !== "pick" || superChestBusy) return;

  superChestBusy = true;
  superChestPhase = "reveal";
  c.picked = true;
  saveGame("chest");
  renderSuperChestCases();

  const button = superChestCasesElement.querySelector(
    `.super-chest-case[data-mini-case-number="${c.number}"]`,
  );
  if (button) button.classList.add("opening");

  superChestInstruction.textContent = `Opening case ${String(c.number)}…`;
  Show.chestOpening();
  await delay(1800);
  Show.chestOpened(c.value);

  c.revealed = true;
  superChestBoostPct = c.value;
  superChestBenefitAvailable = true;
  superChestPlayerCases = [c];
  renderSuperChestCases();

  superChestInstruction.textContent = `Case ${String(c.number)} holds +${c.value}%!`;
  await delay(900);

  /* Show what the other cases held */
  for (const other of superChestCases) {
    if (other.revealed) continue;
    other.revealed = true;
    renderSuperChestCases();
    await delay(60);
  }

  await finishSuperChestAllocation();
}

async function finishSuperChestAllocation() {
  superChestPhase = "complete";
  superChestBusy = false;

  addLog({
    type: "SUPER_CHEST_RESULT",
    round: 3,
    mode: "PICK_A_BOOST",
    caseNumber: superChestPlayerCases[0] ? superChestPlayerCases[0].number : null,
    boostPercent: superChestBoostPct,
    benefit: `+${superChestBoostPct}% BANKER OFFER ONCE`,
  });

  superChestBenefitButton.textContent = `Use Super Chest bonus (+${superChestBoostPct}%)`;

  superChestResultElement.classList.remove("hidden");
  superChestResultElement.innerHTML =
    `<strong>Your boost: +${superChestBoostPct}%</strong><br>` +
    `<span>Use it once on any later Banker offer. It can't take an offer above the biggest prize left.</span>`;

  superChestInstruction.textContent = "The other cases are shown so you can see what you might have had.";
  superChestContinueButton.classList.remove("hidden");
}

function updateSuperChestScoreboard() {}

function finishSuperChest() {
  if (superChestPhase !== "complete") return;
  superChestElement.classList.add("hidden");
  superChestAvailable = false;
  waitingForDeal = false;
  addLog({
    type: "SUPER_CHEST_COMPLETE",
    round: 3,
    benefitAvailable: superChestBenefitAvailable,
    boostPercent: superChestBoostPct,
  });
  round++;
  casesToOpen = ROUND_CASES[round - 1];
  openedCasesThisRound = 0;
  instruction.textContent = `OPEN ${casesToOpen} CASE${casesToOpen === 1 ? "" : "S"}`;
  message.textContent = superChestBenefitAvailable
    ? `YOUR +${superChestBoostPct}% BOOST CAN BE USED ONCE ON ANY FUTURE BANKER OFFER.`
    : "SUPER CHEST COMPLETE. NO BENEFIT THIS TIME.";
  updateGameInfo();
  saveGame("open");
}

/*
 * Super Chest result is shown after all cases have been allocated.
 * A tied total awards no benefit.
 */
function unusedSuperChestCompatibilityMarker() {
  return;
}

function useSuperChestBenefit() {
  if (!superChestBenefitAvailable || superChestBenefitUsed || gameOver) return;
  const currentOffer = Number(bankerOffer.textContent.replace(/[$,]/g, ""));
  if (!currentOffer || currentOffer <= 0) return;

  /*
      The boosted offer can never exceed the biggest prize
      still in play (unopened cases, including the player's).
  */

  const topPrizeInPlay = getTopPrizeInPlay();
  const uncappedOffer = smartRoundOffer(currentOffer * (1 + superChestBoostPct / 100));
  const boostedOffer = Math.min(uncappedOffer, topPrizeInPlay);
  const wasCapped = uncappedOffer > topPrizeInPlay;

  /*
      An offer already at the top prize cannot be improved,
      so keep the benefit instead of wasting it.
  */

  if (boostedOffer <= currentOffer) {
    message.textContent =
      "THIS OFFER IS ALREADY AT THE TOP PRIZE LEFT. YOUR BONUS IS SAVED FOR LATER.";
    return;
  }

  superChestBenefitUsed = true;
  superChestBenefitAvailable = false;
  Show.boostOffer(currentOffer, boostedOffer);
  offerHistory[offerHistory.length - 1] = boostedOffer;
  renderOfferLadder(boostedOffer);
  superChestBenefitButton.classList.add("hidden");
  addLog({
    type: "SUPER_CHEST_BENEFIT_USED",
    round,
    originalOffer: currentOffer,
    boostedOffer,
    multiplier: 1 + superChestBoostPct / 100,
    boostPercent: superChestBoostPct,
    cappedAtTopPrize: wasCapped,
    topPrizeInPlay,
  });
  offerOnTable = boostedOffer;
  saveGame("offer");
  Show.paintHintShop();
  instruction.textContent = "SUPER CHEST BENEFIT ACTIVATED";
  message.textContent = wasCapped
    ? `THE BANKER'S OFFER HAS BEEN RAISED TO ${formatMoney(boostedOffer)}, THE MOST YOUR CASE CAN STILL HOLD.`
    : `THE BANKER'S OFFER HAS BEEN INCREASED BY ${superChestBoostPct}%: ${formatMoney(boostedOffer)}.`;
}

/* =========================================================
   BANKER OFFER CALCULATION
========================================================= */

/* `repriced` is true when the hint has just changed what he knows */
function calculateBankerOffer(repriced = false) {
  const remainingCases = cases.filter((gameCase) => !gameCase.opened);

  const remainingValues = getBankerValues();

  if (remainingValues.length === 0) {
    return playerCaseValue;
  }

  /*
        Expected value.
    */

  const totalValue = remainingValues.reduce((sum, value) => sum + value, 0);

  const expectedValue = totalValue / remainingValues.length;

  /*
        Highest prize.
    */

  const highestPrize = Math.max(...remainingValues);

  /*
        Number of remaining cases.
    */

  const casesRemaining = remainingCases.length;

  /*
        Round factor.
    */

  let roundFactor;

  switch (round) {
    case 1:
      roundFactor = 0.3;
      break;

    case 2:
      roundFactor = 0.4;
      break;

    case 3:
      roundFactor = 0.5;
      break;

    case 4:
      roundFactor = 0.6;
      break;

    case 5:
      roundFactor = 0.7;
      break;

    case 6:
      roundFactor = 0.76;
      break;

    case 7:
      roundFactor = 0.8;
      break;

    case 8:
      roundFactor = 0.84;
      break;

    case 9:
      roundFactor = 0.9;
      break;

    default:
      roundFactor = 0.9;
  }

  /*
        Risk factor.
    */

  const topPrizeRatio = highestPrize / expectedValue;

  let riskFactor;

  if (topPrizeRatio >= 10) {
    riskFactor = 0.85;
  } else if (topPrizeRatio >= 7) {
    riskFactor = 0.9;
  } else if (topPrizeRatio >= 5) {
    riskFactor = 0.95;
  } else if (topPrizeRatio >= 3) {
    riskFactor = 1.0;
  } else {
    riskFactor = 1.05;
  }

  /*
        Case count factor.
    */

  let caseFactor;

  if (casesRemaining > 15) {
    caseFactor = 0.9;
  } else if (casesRemaining > 10) {
    caseFactor = 0.95;
  } else if (casesRemaining > 5) {
    caseFactor = 1.0;
  } else {
    caseFactor = 1.05;
  }

  /*
        Calculate base offer.
    */

  let offer = expectedValue * roundFactor * riskFactor * caseFactor;

  /*
        Random variation.
    */

  const randomFactor = 0.95 + Math.random() * 0.1;

  offer *= randomFactor;

  /*
        Banker's mood (see dondshow.js): a little less after
        a lucky round, a little more when he is nervous.
    */

  const bankerMood = Show.bankerMood(expectedValue, remainingValues, repriced);

  offer *= bankerMood.factor;

  /*
        Minimum offer.
    */

  const minimumOffer = expectedValue * 0.15;

  offer = Math.max(offer, minimumOffer);

  /*
        Never exceed expected value, except when the
        Banker decides to overpay late in the game.
    */

  offer = Math.min(offer, expectedValue);

  if (bankerMood.overpay) {
    offer = expectedValue * bankerMood.overpay;
  }

  /*
        Round amount.
    */

  offer = smartRoundOffer(offer);

  /*
        Never above the biggest prize still in play.
    */

  offer = Math.min(offer, highestPrize);

  return offer;
}

/* =========================================================
   DEAL
========================================================= */

dealButton.addEventListener("click", askToConfirmDeal);

async function askToConfirmDeal() {
  const offer = Number(bankerOffer.textContent.replace(/[$,]/g, ""));

  if (await Show.confirmDeal(offer)) {
    takeDeal();
  } else {
    focusBanker();
  }
}

async function takeDeal() {
  const offer = Number(bankerOffer.textContent.replace(/[$,]/g, ""));

  dealAmount = offer;

  /*
        Record Deal, with the cases still closed
        at this moment (for the game log).
    */

  addLog({
    type: "DEAL",

    round: round,

    amount: offer,

    unopenedCases: cases
      .filter((gameCase) => !gameCase.opened)
      .map((gameCase) => ({ ...gameCase })),
  });

  waitingForDeal = true;

  hideBankerUi();

  instruction.textContent = "DEAL!";

  message.textContent = `YOU ACCEPTED ` + `${formatMoney(offer)}!`;

  /*
        Record final result. The winnings are fixed here:
        nothing that happens afterwards can change them.
    */

  addLog({
    type: "GAME_END",

    reason: "DEAL",

    winnings: offer,

    playerCase: playerCase,

    playerCaseValue: playerCaseValue,
  });

  saveGame("deal");

  Show.dealMade(offer);

  await delay(2400);

  offerPlayOn();
}

async function offerPlayOn() {

  /*
        After round 9 only two cases are left,
        so there is nothing more to play.
    */

  if (round < ROUND_CASES.length && (await Show.askPlayOn(dealAmount))) {
    playOn = true;

    bankerHintElement.classList.add("hidden");

    superChestBenefitButton.classList.add("hidden");

    Show.playOnStarted(dealAmount);

    nextPlayOnRound();

    return;
  }

  finishPlayOn();
}

/* =========================================================
   PLAY ON AFTER A DEAL (FOR FUN)
========================================================= */

Show.playOnBar.querySelector("button").addEventListener("click", () => {
  if (!playOn || playOnSkip) return;

  playOnSkip = true;

  /* A case that is opening right now finishes first */
  if (!waitingForDeal) finishPlayOn();
  else if (!Show.ghostBox.classList.contains("hidden")) {
    Show.ghostBox.querySelector("button").click();
  }
});

function nextPlayOnRound() {
  advanceRound();

  if (playOnSkip || round > ROUND_CASES.length) {
    finishPlayOn();

    return;
  }

  openedCasesThisRound = 0;

  waitingForDeal = false;

  instruction.textContent =
    `OPEN ${casesToOpen} CASE` + `${casesToOpen === 1 ? "" : "S"}`;

  message.textContent = "JUST FOR FUN. YOUR DEAL IS SAFE.";

  updateGameInfo();

  saveGame("open");
}

async function showGhostOffer(resumed = false) {
  if (!resumed) {
    ghostOffers.push(calculateBankerOffer());

    addLog({
      type: "AFTER_DEAL_OFFER",

      afterRound: round,

      offer: ghostOffers[ghostOffers.length - 1],
    });

    saveGame("ghost");
  }

  const offer = ghostOffers[ghostOffers.length - 1];

  instruction.textContent = "WHAT WOULD HE HAVE OFFERED?";

  message.textContent = "JUST FOR FUN. YOUR DEAL IS SAFE.";

  closePrizes();

  document.body.classList.add("banker-active");

  bankerSection.classList.remove("hidden");

  bankerWaiting.classList.add("hidden");

  bankerOfferContent.classList.add("hidden");

  renderOfferLadder(offer);

  await Show.ghostOffer(offer, dealAmount);

  Show.ghostBox.classList.add("hidden");

  hideBankerUi();

  nextPlayOnRound();
}

/* Opens the player's case and compares it with the deal */
async function finishPlayOn() {
  waitingForDeal = true;

  saveGame("verdict");

  instruction.textContent = "WHAT WAS IN YOUR CASE?";

  message.textContent = `YOU TOOK ${formatMoney(dealAmount)}.`;

  await Show.finalSuspense();

  revealPlayerCase();

  const verdict =
    dealAmount > playerCaseValue
      ? "good"
      : dealAmount < playerCaseValue
        ? "bad"
        : "even";

  addLog({
    type: "AFTER_DEAL_RESULT",

    verdict: verdict,

    caseValue: playerCaseValue,
  });

  message.textContent = `YOUR CASE HELD ${formatMoney(playerCaseValue)}.`;

  Show.verdict(verdict, playerCaseValue, dealAmount);

  await delay(2200);

  playOn = false;

  gameOver = true;

  waitingForDeal = false;

  showGameLogButton();

  newGameButton.classList.remove("hidden");

  showResult();
}

/* =========================================================
   NO DEAL
========================================================= */

noDealButton.addEventListener("click", continueGame);

function continueGame(isAutomaticNoDeal = false) {
  /*
      Record No Deal.
  */

  addLog({
    type: "NO_DEAL",
    round: round,
    automatic: isAutomaticNoDeal,
  });

  /*
      Show the appropriate message immediately.
  */

  if (isAutomaticNoDeal) {
    message.textContent = "NO DEAL! THE GAME CONTINUES.";
  } else {
    message.textContent = "NO DEAL! THE GAME CONTINUES.";
  }

  Show.noDealMade(Number(bankerOffer.textContent.replace(/[$,]/g, "")));

  /*
      Reset Banker / Counter UI.
  */

  waitingForDeal = false;

  hideBankerUi();

  bankerWaiting.classList.add("hidden");

  bankerOfferContent.classList.add("hidden");

  /*
      Reset cases opened for the upcoming round.
  */

  openedCasesThisRound = 0;

  if (round === 3 && !gameOver) {
    startSuperChest();
    return;
  }
  /*
      Move to next round.
  */

  const hintPricePaid = advanceRound();

  /*
      Final stage.
  */

  if (round > ROUND_CASES.length) {
    startFinalStage();

    return;
  }

  /*
      Set cases to open.
  */

  instruction.textContent =
    `OPEN ${casesToOpen} CASE` + `${casesToOpen === 1 ? "" : "S"}`;

  if (hintPricePaid) {
    message.textContent = `THE PRICE OF THE HINT: ${casesToOpen} CASES IN A ROW, NO OFFER IN BETWEEN.`;
  }

  updateGameInfo();

  saveGame("open");
}

/* =========================================================
   FINAL STAGE
========================================================= */

function startFinalStage() {
  const unopenedCases = cases.filter((gameCase) => !gameCase.opened);

  /*
        There should be exactly
        two cases remaining.
    */

  if (unopenedCases.length !== 2) {
    revealFinalResult();

    return;
  }

  if (getHint()) {
    message.textContent = "YOU TOOK THE HINT, SO THERE IS NO SWAP.";

    revealFinalResult();

    return;
  }

  instruction.textContent = "ONLY TWO CASES REMAIN";

  message.textContent =
    "YOU REJECTED THE FINAL OFFER. " + "NOW CHOOSE WHETHER TO KEEP OR SWAP.";

  showFinalChoice();
}

/* =========================================================
   FINAL CHOICE
========================================================= */

function showFinalChoice() {
  saveGame("final");

  Show.finalChoice();

  finalChoice.classList.remove("hidden");
}

/* =========================================================
   KEEP
========================================================= */

keepButton.addEventListener("click", () => {
  completeFinalChoice(false);
});

/* =========================================================
   SWAP
========================================================= */

swapButton.addEventListener("click", () => {
  completeFinalChoice(true);
});

/* =========================================================
   COMPLETE FINAL CHOICE
========================================================= */

function completeFinalChoice(shouldSwap) {
  /*
        Record decision.
    */

  addLog({
    type: "FINAL_DECISION",

    decision: shouldSwap ? "SWAP" : "KEEP",

    originalCase: originalPlayerCase,

    currentCase: playerCase,
  });

  finalChoice.classList.add("hidden");

  /*
        Swap to the other remaining case.
    */

  if (shouldSwap) {
    const otherCase = cases.find(
      (gameCase) => !gameCase.opened && gameCase.number !== playerCase,
    );

    if (otherCase) {
      const oldPlayerCase = cases.find(
        (gameCase) => gameCase.number === playerCase,
      );

      if (oldPlayerCase) {
        oldPlayerCase.isPlayerCase = false;
      }

      otherCase.isPlayerCase = true;

      playerCase = otherCase.number;

      playerCaseValue = otherCase.value;
    }
  }

  revealFinalResult();
}

/* =========================================================
   FINAL REVEAL
========================================================= */

async function revealFinalResult() {
  waitingForDeal = true;

  saveGame("finalReveal");

  instruction.textContent = "YOUR FINAL CASE";

  playerCaseElement.textContent = String(playerCase);

  renderCases();

  await Show.finalSuspense();

  gameOver = true;

  waitingForDeal = false;

  const finalCase = cases.find((gameCase) => gameCase.number === playerCase);

  if (!finalCase) {
    return;
  }

  instruction.textContent = "YOUR FINAL CASE";

  playerCaseElement.textContent = formatMoney(finalCase.value);

  message.textContent = `YOU WON ` + `${formatMoney(finalCase.value)}!`;

  renderCases();

  /*
        Record final result.
    */

  addLog({
    type: "GAME_END",

    reason: "FINAL_CASE",

    winnings: finalCase.value,

    originalCase: originalPlayerCase,

    finalCase: playerCase,

    finalCaseValue: finalCase.value,
  });

  Show.finalWin(finalCase.value);

  await delay(2200);

  showGameLogButton();

  newGameButton.classList.remove("hidden");

  showResult();
}

/* =========================================================
   REVEAL PLAYER CASE
========================================================= */

function revealPlayerCase() {
  playerCaseElement.textContent = formatMoney(playerCaseValue);
}

/* =========================================================
   GAME LOGGING
========================================================= */

function addLog(event) {
  gameLog.push({
    timestamp: new Date(),

    ...event,
  });
}

/* =========================================================
   FORMAT DATE/TIME
========================================================= */

function formatDateTime(date) {
  return date.toLocaleString("en-SG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/* =========================================================
   GENERATE GAME LOG TEXT
========================================================= */

function generateGameLog() {
  let output = "";

  output += "========================================\n";

  output += "       DEAL OR NO DEAL - GAME LOG\n";

  output += "========================================\n\n";

  /*
        GAME INFORMATION
    */

  const gameStart = gameLog.find((event) => event.type === "GAME_START");

  output += `Game Date: ${gameStart ? gameStart.date : "Unknown"}\n`;

  output += `Case Values: ${gameStart && gameStart.prizeSet ? gameStart.prizeSet : "Standard"}\n`;

  output += `Top Prize Cases: ${gameStart ? gameStart.topPrizeCount || 1 : "Unknown"}\n`;

  output += `Maximum Prize: ${
    gameStart ? formatMoney(gameStart.maximumPrize) : "Unknown"
  }\n`;

  /*
        PLAYER CASE
    */

  const playerSelection = gameLog.find(
    (event) => event.type === "PLAYER_CASE_SELECTED",
  );

  if (playerSelection) {
    output += `Player's Original Case: Case #${playerSelection.caseNumber}\n`;
    output += `Player's Original Case Amount: ${formatMoney(playerSelection.value)}\n`;
  }

  output += "\n";

  /*
        PRIZE BOARD
    */

  output += "----------------------------------------\n";

  output += "PRIZE BOARD\n";

  output += "----------------------------------------\n";

  if (gameStart && gameStart.prizeBoard) {
    gameStart.prizeBoard.forEach((value) => {
      output += `${formatMoney(value)}\n`;
    });
  }

  output += "\n";

  /*
        GROUP EVENTS BY ROUND
    */

  const roundEvents = {};

  gameLog.forEach((event) => {
    if (!event.round) {
      return;
    }

    if (!roundEvents[event.round]) {
      roundEvents[event.round] = [];
    }

    roundEvents[event.round].push(event);
  });

  /*
        OUTPUT ROUNDS
    */

  Object.keys(roundEvents)
    .sort((a, b) => Number(a) - Number(b))
    .forEach((roundNumber) => {
      output += "========================================\n";

      output += `ROUND ${roundNumber}\n`;

      output += "========================================\n\n";

      const events = roundEvents[roundNumber];

      /*
                Cases opened
            */

      const opened = events.filter((event) => event.type === "CASE_OPENED");

      if (opened.length > 0) {
        output += "Cases Opened:\n";

        opened.forEach((event) => {
          output += `Case #${event.caseNumber} → ${formatMoney(event.value)}\n`;
        });

        output += "\n";
      }

      const offer = events.find((event) => event.type === "BANKER_OFFER");

      if (offer) {
        output += `Banker's Offer: ${formatMoney(offer.offer)}\n`;
      }

      /*
                Hint bought and Super Chest bonus used on
                this offer, in the order they happened
            */

      events.forEach((event) => {
        if (event.type === "BANKER_HINT") {
          output += `Banker's Hint Taken: ${
            event.side === "BOTH" ? "BOTH SIDES" : `${event.side} SIDE`
          } OF THE BOARD\n`;

          output += `Offer Changed To: ${formatMoney(event.offerAfter)}\n`;
        }

        if (event.type === "SUPER_CHEST_BENEFIT_USED") {
          output += `Super Chest Bonus Used: +${event.boostPercent}%\n`;

          output += `Boosted Offer: ${formatMoney(event.boostedOffer)}${
            event.cappedAtTopPrize ? " (CAPPED AT THE TOP PRIZE LEFT)" : ""
          }\n`;
        }
      });

      /*
                Normal Deal
            */

      const deal = events.find((event) => event.type === "DEAL");

      if (deal) {
        output += `Decision: DEAL\n`;

        output += `Amount Accepted: ${formatMoney(deal.amount)}\n`;
      }

      /*
                No Deal
            */

      const noDeal = events.find((event) => event.type === "NO_DEAL");

      if (noDeal) {
        output += "Decision: NO DEAL\n";

        if (events.some((event) => event.type === "BANKER_HINT")) {
          output += `Price of the Hint: Extra case opened, round ${Number(roundNumber) + 1} offer skipped\n`;
        }
      }

      output += "\n";

      /*
                Super Chest (played after No Deal in round 3)
            */

      const chestStart = events.find(
        (event) => event.type === "SUPER_CHEST_START",
      );

      const chestResult = events.find(
        (event) => event.type === "SUPER_CHEST_RESULT",
      );

      if (chestStart && chestResult) {
        output += "========================================\n";

        output += "SUPER CHEST\n";

        output += "========================================\n\n";

        output += `Case Picked: Case #${chestResult.caseNumber}\n`;

        output += `Bonus Won: +${chestResult.boostPercent}%\n`;

        const usedEvent = gameLog.find(
          (event) => event.type === "SUPER_CHEST_BENEFIT_USED",
        );

        output += `Bonus Used: ${
          usedEvent ? `YES (ROUND ${usedEvent.round})` : "NO"
        }\n`;

        output += "\nAll Super Chest Cases:\n";

        chestStart.values.forEach((chestCase) => {
          const pickedLabel =
            chestCase.caseNumber === chestResult.caseNumber ? " (PICKED)" : "";

          output += `Case #${chestCase.caseNumber} → +${chestCase.value}%${pickedLabel}\n`;
        });

        output += "\n";
      }
    });

  /*
        UNOPENED CASES
        Listed once, as they stood when the game ended.
    */

  const dealEvent = gameLog.find((event) => event.type === "DEAL");

  const unopened = dealEvent
    ? dealEvent.unopenedCases
    : cases.filter((gameCase) => !gameCase.opened);

  if (unopened.length > 0) {
    output += "========================================\n";

    output += "UNOPENED CASES AND AMOUNTS\n";

    output += "========================================\n\n";

    unopened.forEach((gameCase) => {
      let label = "";

      if (gameCase.isPlayerCase) {
        label = " (PLAYER'S CASE)";
      } else if (gameCase.number === originalPlayerCase) {
        label = " (ORIGINAL CASE, SWAPPED)";
      }

      output += `Case #${gameCase.number} → ${formatMoney(gameCase.value)}${label}\n`;
    });

    output += "\n";
  }

  /*
        AFTER THE DEAL (played on for fun)
    */

  const afterDealRounds = {};

  gameLog.forEach((event) => {
    if (!event.afterRound) {
      return;
    }

    if (!afterDealRounds[event.afterRound]) {
      afterDealRounds[event.afterRound] = { opened: [], offer: null };
    }

    if (event.type === "AFTER_DEAL_CASE") {
      afterDealRounds[event.afterRound].opened.push(event);
    } else {
      afterDealRounds[event.afterRound].offer = event.offer;
    }
  });

  if (Object.keys(afterDealRounds).length > 0) {
    output += "========================================\n";

    output += "AFTER THE DEAL (JUST FOR FUN)\n";

    output += "========================================\n\n";

    Object.keys(afterDealRounds).forEach((afterRound) => {
      const { opened, offer } = afterDealRounds[afterRound];

      output += `Round ${afterRound}:\n`;

      opened.forEach((event) => {
        output += `Case #${event.caseNumber} → ${formatMoney(event.value)}\n`;
      });

      if (offer !== null) {
        output += `Banker Would Have Offered: ${formatMoney(offer)}\n`;
      }

      output += "\n";
    });
  }

  /*
        FINAL RESULT
    */

  output += "========================================\n";

  output += "FINAL RESULT\n";

  output += "========================================\n\n";

  const finalDecision = gameLog.find(
    (event) => event.type === "FINAL_DECISION",
  );

  if (finalDecision) {
    output += `Final Decision: ${finalDecision.decision}\n`;
  }

  const gameEndEvents = gameLog.filter((event) => event.type === "GAME_END");

  const finalGameEnd = gameEndEvents[gameEndEvents.length - 1];

  if (finalGameEnd) {
    if (finalGameEnd.originalCase) {
      output += `Original Case: #${finalGameEnd.originalCase}\n`;
    }

    if (finalGameEnd.finalCase) {
      output += `Final Case: #${finalGameEnd.finalCase}\n`;
    }

    if (finalGameEnd.playerCase) {
      output += `Player's Case: #${finalGameEnd.playerCase}\n`;
    }

    if (finalGameEnd.reason === "DEAL") {
      output += `Result: DEAL\n`;
    } else if (finalGameEnd.reason === "TOP_PRIZE_GUARANTEED") {
      output += `Result: TOP PRIZE (ALL REMAINING CASES HELD THE TOP PRIZE)\n`;
    } else {
      output += `Result: FINAL CASE\n`;
    }

    output += `Winnings: ${formatMoney(finalGameEnd.winnings)}\n`;

    const afterDealResult = gameLog.find(
      (event) => event.type === "AFTER_DEAL_RESULT",
    );

    if (afterDealResult) {
      output += `Player's Case Held: ${formatMoney(afterDealResult.caseValue)}\n`;

      output += `Verdict: ${afterDealResult.verdict.toUpperCase()} DEAL\n`;
    }
  }

  output += "\n";

  output += "========================================\n";

  output += "              END OF GAME\n";

  output += "========================================\n";

  return output;
}

/* =========================================================
   DOWNLOAD GAME LOG
========================================================= */

function downloadGameLog() {
  const logText = generateGameLog();

  const blob = new Blob([logText], {
    type: "text/plain;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const now = new Date();

  const date = now.toISOString().slice(0, 10);

  const time = now.toTimeString().slice(0, 8).replace(/:/g, "-");

  link.href = url;

  link.download = `DealOrNoDeal_GameLog_${date}_${time}.txt`;

  document.body.appendChild(link);

  link.click();

  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

/* =========================================================
   GAME LOG BUTTON
========================================================= */

function showGameLogButton() {
  let logButton = document.getElementById("downloadLogButton");

  /*
        If button doesn't exist yet,
        create it automatically.

        This means you don't have to
        modify HTML if you don't want to.
    */

  if (!logButton) {
    logButton = document.createElement("button");

    logButton.id = "downloadLogButton";

    logButton.textContent = "DOWNLOAD GAME LOG";

    logButton.className = "download-log-button";

    logButton.addEventListener("click", downloadGameLog);

    /*
            Put it next to the New Game button.
        */

    if (newGameButton && newGameButton.parentElement) {
      newGameButton.parentElement.appendChild(logButton);
    } else {
      document.body.appendChild(logButton);
    }
  }

  logButton.classList.remove("hidden");
}

/* =========================================================
   DELAY
========================================================= */

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/* =========================================================
   NEW GAME
========================================================= */

newGameButton.addEventListener("click", () => {
  gameScreen.classList.add("hidden");

  setupScreen.classList.remove("hidden");

  Show.paintContinue();
});


/* =========================================================
   REDESIGN ADDITIONS
========================================================= */

let offerHistory = [];

/* Prize tier by share of the top prize: drives colour on board + cases */
function getTier(value) {
  const share = value / maxPrize;
  if (share <= 0.1) return "low";
  if (share <= 0.4) return "mid";
  return "high";
}

/* Short money for small case faces: $100K, $1.5M */
function formatCompact(value) {
  if (value < 1000) return formatMoney(value);
  return (
    "$" +
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value)
  );
}

/* Prizes still hidden = board minus opened cases (never reads your own case) */
function refreshHud() {
  const remaining = [...prizes];
  cases.forEach((c) => {
    if (!c.opened) return;
    const idx = remaining.indexOf(c.value);
    if (idx !== -1) remaining.splice(idx, 1);
  });

  if (remaining.length) {
    topPrizeElement.textContent = formatMoney(Math.max(...remaining));
    prizesLeftElement.textContent = remaining.length;
  }

  openPips.innerHTML = "";
  if (playerCase !== null && !gameOver && casesToOpen > 0) {
    for (let i = 0; i < casesToOpen; i++) {
      const pip = document.createElement("b");
      if (i < openedCasesThisRound) pip.className = "done";
      openPips.appendChild(pip);
    }
  }
}

function renderOfferHistory() {
  const earlier = offerHistory.slice(0, -1);
  /* Taken from the log, because taking the hint skips a round's offer */
  const offerRounds = gameLog
    .filter((event) => event.type === "BANKER_OFFER")
    .map((event) => event.round);
  offerHistoryElement.innerHTML = earlier.length
    ? '<div class="label">Earlier offers</div>' +
      earlier
        .map((o, i) => `<div class="row"><span>Round ${offerRounds[i]}</span><strong>${formatMoney(o)}</strong></div>`)
        .join("")
    : "";
}

/* =========================================================
   NEON STUDIO: BANKER BAR + OFFER LADDER
========================================================= */

/* Hides the offer bar and restores the normal top bar */
function hideBankerUi() {
  bankerSection.classList.add("hidden");
  document.body.classList.remove("banker-active");
}

/* Prizes still in play, highest first, with the offer slotted into its place */
function renderOfferLadder(offer) {
  const ladder = document.getElementById("offerLadder");
  if (!ladder) return;

  const remaining = [...prizes];
  cases.forEach((c) => {
    if (!c.opened) return;
    const idx = remaining.indexOf(c.value);
    if (idx !== -1) remaining.splice(idx, 1);
  });
  remaining.sort((a, b) => b - a);

  const row = (v) =>
    `<div class="ladder-row" data-tier="${getTier(v)}"><span class="money-symbol">$</span><span>${formatMoney(v).replace("$", "")}</span></div>`;
  const offerRow = offer === null ? "" :
    `<div class="ladder-offer"><small>Current offer</small><div><span>$</span><span>${formatMoney(offer).replace("$", "")}</span></div></div>`;

  let html = '<div class="ladder-title">Still in play</div>';
  let placed = false;

  remaining.forEach((v) => {
    if (!placed && v < offer) {
      html += offerRow;
      placed = true;
    }
    html += row(v);
  });

  if (!placed) html += offerRow;

  ladder.innerHTML = html;
}

function focusBanker() {
  const panel = document.getElementById("dealButton");
  if (panel) panel.focus({ preventScroll: true });
}

/* Biggest prize the player's case can still hold. Without a hint, that is the biggest prize left. */
function getTopPrizeInPlay() {
  return Math.max(...getBankerValues());
}

/* True once every unopened case, including the player's, holds the top prize */
function onlyTopPrizesRemain() {
  const unopened = cases.filter((c) => !c.opened);

  return (
    unopened.length > 0 && unopened.every((c) => c.value === maxPrize)
  );
}

/* Ends the game immediately: the player is guaranteed the top prize */
function declareTopPrizeWin() {
  gameOver = true;
  waitingForDeal = false;

  hideBankerUi();
  finalChoice.classList.add("hidden");

  playerCaseValue = maxPrize;
  revealPlayerCase();

  instruction.textContent = "TOP PRIZE WINNER!";
  message.textContent = `EVERY CASE LEFT HOLDS ${formatMoney(maxPrize)}.`;

  addLog({
    type: "GAME_END",
    reason: "TOP_PRIZE_GUARANTEED",
    round: round,
    winnings: maxPrize,
    playerCase: playerCase,
    playerCaseValue: maxPrize,
  });

  Show.topPrizeWin();

  showGameLogButton();
  newGameButton.classList.remove("hidden");
  showResult();
}

function showResult() {
  const end = [...gameLog].reverse().find((e) => e.type === "GAME_END");
  if (!end) return;

  clearSavedGame();

  gameOver = true;
  renderCases();
  refreshHud();
  closePrizes();

  if (end.reason === "DEAL") {
    const held = playerCaseValue;
    const diff = held - end.winnings;
    const bestLater = Math.max(0, ...ghostOffers);
    resultTitle.textContent = Show.address(`You took ${formatMoney(end.winnings)}`);
    resultDetail.textContent =
      diff > 0
        ? `Your case held ${formatMoney(held)}. The Banker came out ${formatMoney(diff)} ahead.`
        : diff < 0
          ? `Your case held ${formatMoney(held)}. You beat it by ${formatMoney(-diff)}.`
          : `Your case held exactly ${formatMoney(held)}.`;

    if (ghostOffers.length) {
      resultDetail.textContent +=
        bestLater > end.winnings
          ? ` If you had waited, his best offer would have been ${formatMoney(bestLater)}.`
          : " No later offer would have beaten your deal.";
    }
  } else if (end.reason === "TOP_PRIZE_GUARANTEED") {
    resultTitle.textContent = `Top prize: ${formatMoney(end.winnings)}`;
    resultDetail.textContent =
      "You opened every case that held a smaller prize. Every case left holds the top prize, so you win it.";
  } else {
    const other = cases.find((c) => !c.opened && c.number !== playerCase);
    resultTitle.textContent = Show.address(`You won ${formatMoney(end.winnings)}`);
    resultDetail.textContent = other
      ? `The other case held ${formatMoney(other.value)}.`
      : "";
  }

  resultPanel.classList.remove("hidden");
}

function resetUiExtras() {
  offerHistory = [];
  offerHistoryElement.innerHTML = "";
  openPips.innerHTML = "";
  resultPanel.classList.add("hidden");
  closePrizes();
}

/* Prize board sheet (mobile) */
function openPrizes() {
  document.body.classList.add("prizes-open");
  prizeToggle.setAttribute("aria-expanded", "true");
}
function closePrizes() {
  document.body.classList.remove("prizes-open");
  prizeToggle.setAttribute("aria-expanded", "false");
}
prizeToggle.addEventListener("click", openPrizes);
prizeClose.addEventListener("click", closePrizes);
prizeBackdrop.addEventListener("click", closePrizes);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closePrizes();
});

/* Setup presets + Enter to start */
document.querySelectorAll(".presets button").forEach((b) =>
  b.addEventListener("click", () => {
    maxPrizeInput.value = b.dataset.amount;
    setupError.textContent = "";
  }),
);
maxPrizeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") requestStart();
});


/* =========================================================
   CASE VALUE DROPDOWN (MAIN MENU)
========================================================= */

/*
    Accepts one value per line, or values separated by
    commas, spaces or semicolons. "$" and thousands
    separators ("10,000") are understood.
*/

function tokenizeCustomPrizes(text) {
  const tokens = [];

  text
    .split(/[\s;]+/)
    .filter(Boolean)
    .forEach((chunk) => {
      const clean = chunk.replace(/\$/g, "");

      if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(clean)) {
        tokens.push(clean.replace(/,/g, ""));
      } else {
        clean.split(",").filter(Boolean).forEach((t) => tokens.push(t));
      }
    });

  return tokens;
}

function parseCustomPrizes(text) {
  const tokens = tokenizeCustomPrizes(text);

  const values = tokens.map(Number);

  if (tokens.some((t, i) => !Number.isFinite(values[i]))) {
    const bad = tokens.find((t, i) => !Number.isFinite(values[i]));
    return { error: `"${bad}" is not a number. Use digits only, like 2500 or 0.5.` };
  }

  if (values.some((v) => v <= 0)) {
    return { error: "Every case value must be greater than 0." };
  }

  if (values.some((v) => v > 1e12)) {
    return { error: "Case values must be below $1,000,000,000,000." };
  }

  if (values.length !== TOTAL_CASES) {
    return {
      error: `Enter exactly ${TOTAL_CASES} values. You have ${values.length}.`,
    };
  }

  return { values: values.map((v) => Math.round(v * 100) / 100) };
}

function updateCustomCount() {
  const n = tokenizeCustomPrizes(customValuesInput.value).length;

  customCountElement.textContent = `${n} of ${TOTAL_CASES}`;
  customValuesInput.classList.remove("invalid");
}

function applyPrizeSetChoice() {
  const key = prizeSetSelect.value;
  const isCustom = key === "custom";

  prizeSetNote.textContent = PRIZE_SETS[key].note;
  topPrizeField.classList.toggle("hidden", isCustom);
  customField.classList.toggle("hidden", !isCustom);
  setupError.textContent = "";

  /* First time on Custom: start from the standard list so it is easy to edit */
  if (isCustom && !customValuesInput.value.trim()) {
    const top = Number(maxPrizeInput.value) || 100000;
    const mult = top / PRIZE_SETS.standard.ref;
    customValuesInput.value = PRIZE_SETS.standard.base
      .map((v) => smartRound(v * mult))
      .join("\n");
  }

  updateCustomCount();
}

prizeSetSelect.addEventListener("change", applyPrizeSetChoice);
customValuesInput.addEventListener("input", updateCustomCount);
applyPrizeSetChoice();


/* =========================================================
   SAVED GAME

   The game is saved in this browser after every step, so it
   can be continued if the tab is closed. `stage` says where
   to pick it up again. The save is removed when the result
   is shown, when the player quits, or when a new game starts.
========================================================= */

const SAVE_KEY = "dond.save";

const SAVE_VERSION = 1;

let savingStopped = false;

function saveGame(stage) {
  if (savingStopped) return;

  const state = {
    version: SAVE_VERSION,
    stage,
    maxPrize,
    topPrizeCount,
    prizeSetKey,
    prizes,
    cases,
    playerCase,
    playerCaseValue,
    originalPlayerCase,
    round,
    casesToOpen,
    openedCasesThisRound,
    playOn,
    dealAmount,
    ghostOffers,
    offerOnTable,
    offerHistory,
    superChestBenefitAvailable,
    superChestBenefitUsed,
    superChestBoostPct,
    superChestCases,
    gameLog,
    banker: Show.bankerMemory(),
  };

  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    /* storage blocked or full: the game still works, it just can't be continued */
  }
}

/* Gives the saved game, or null if there is none that can be used */
function loadSavedGame() {
  try {
    const state = JSON.parse(localStorage.getItem(SAVE_KEY));

    return state &&
      state.version === SAVE_VERSION &&
      state.cases.length === TOTAL_CASES &&
      state.prizes.length === TOTAL_CASES
      ? state
      : null;
  } catch (e) {
    return null;
  }
}

function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    /* nothing was saved */
  }
}

function continueSavedGame() {
  const state = loadSavedGame();

  if (!state) {
    Show.paintContinue();

    return;
  }

  resetGame();

  ({
    maxPrize,
    topPrizeCount,
    prizeSetKey,
    prizes,
    cases,
    playerCase,
    playerCaseValue,
    originalPlayerCase,
    round,
    casesToOpen,
    openedCasesThisRound,
    playOn,
    dealAmount,
    ghostOffers,
    offerOnTable,
    offerHistory,
    superChestBenefitAvailable,
    superChestBenefitUsed,
    superChestBoostPct,
    superChestCases,
    gameLog,
  } = state);

  superChestBenefitButton.textContent = `Use Super Chest bonus (+${superChestBoostPct}%)`;

  setupScreen.classList.add("hidden");

  gameScreen.classList.remove("hidden");

  playerCaseElement.textContent = String(playerCase);

  renderMoneyBoard();

  renderCases();

  updateGameInfo();

  roundNumber.textContent = Math.min(round, ROUND_CASES.length);

  message.textContent = playOn ? "JUST FOR FUN. YOUR DEAL IS SAFE." : "";

  Show.gameContinued(state.banker);

  if (playOn) Show.playOnStarted(dealAmount);

  switch (state.stage) {
    case "offer":
      showBanker(true);
      break;

    case "chest":
      resumeSuperChest();
      break;

    case "deal":
      waitingForDeal = true;
      instruction.textContent = "DEAL!";
      message.textContent = `YOU ACCEPTED ${formatMoney(dealAmount)}!`;
      offerPlayOn();
      break;

    case "ghost":
      waitingForDeal = true;
      showGhostOffer(true);
      break;

    case "verdict":
      finishPlayOn();
      break;

    case "final":
      startFinalStage();
      break;

    case "finalReveal":
      revealFinalResult();
      break;

    default:
      continueRound();

      if (!waitingForDeal && openedCasesThisRound === 0) {
        instruction.textContent = `OPEN ${casesToOpen} CASE${casesToOpen === 1 ? "" : "S"}`;
      }
  }
}

function resumeSuperChest() {
  waitingForDeal = true;

  instruction.textContent = "SUPER CHEST";

  superChestElement.classList.remove("hidden");

  superChestResultElement.classList.add("hidden");

  superChestContinueButton.classList.add("hidden");

  const picked = superChestCases.find((c) => c.picked);

  if (!picked) {
    superChestPhase = "pick";

    superChestInstruction.textContent =
      "Pick one case. Whatever it holds, from +5% to +100%, is your boost on a later Banker offer.";

    renderSuperChestCases();

    return;
  }

  /* The case was already picked: show what it held */
  superChestPhase = "reveal";

  superChestBoostPct = picked.value;

  superChestBenefitAvailable = true;

  superChestPlayerCases = [picked];

  superChestCases.forEach((c) => {
    c.revealed = true;
  });

  renderSuperChestCases();

  finishSuperChestAllocation();
}

/* Back to the main menu. Reloading stops everything that is still running. */
async function quitToMenu() {
  if (!gameOver && !(await Show.confirmQuit())) return;

  savingStopped = true;

  clearSavedGame();

  location.reload();
}

Show.onMenu(quitToMenu);

Show.onContinue(continueSavedGame);

Show.onTakeHint(takeBankerHint);

Show.paintContinue();
