// ---------- Table effects (owner's picks, Dec 13 2026, from the effects lab and his own ideas) ----------
// 1. The reveal after GUESS: your number booms in (white, or as red as it is close), then the DAMNED's guesses are
//    revealed one by one, left to right (a DAMNED already REVEALED keeps its number), and the TARGET booms in last.
//    Your number and then each DAMNED's come with a deep heartbeat, a semitone higher each time (reveal-heart-0..7.mp3,
//    picked on the "DEARTH — ήχοι για την αποκάλυψη" page: "Καρδιά · ένας βαθύς χτύπος", rising); a short silent wait, then the TARGET
//    lands with the GUESS sound made louder (guess-target.mp3, GUESS_REVEAL_SFX_VOLUME); before the TARGET the "?" charges up, then it lands
//    with a bigger boom. The state is already resolved when GUESS is pressed; this only holds back what the screen
//    shows. Skip (the main button), Enter, Space or a click on the table shows everything at once; reduced motion
//    shows it at once too. The timings follow Settings > Gameplay > Animation speed (gameMs, SPEED_SCALED_ANIMATIONS).
// 2. The worst guess of the round (the one the 10% penalty falls on, the player's too) is shown in a dull dried-blood
//    colour, unlike the faint colour of a number being typed.
// 3. SIN won from a fallen DAMNED (the BOUNTY) flies from its card into your SIN; spending SIN has no animation.
// 4. A buy you cannot pay: the offering shakes "no" and your SIN flashes.
// 5. A new run deals the DAMNED onto the table; a new DAMNED taking a fallen one's seat flips the dead card over.
// 6. BOSS cards pulse with a red glow (CSS only, styles.css "Table effects").

// owner, Dec 13 2026: what Animation speed x2 gave is now x1 (x2 is twice as fast again); before that the timings were
// 1200 / 960 / 950 / 1500, and once 600 / 480 / 1900 / 750
const GUESS_REVEAL_TIMING = {
  you: 600, // your number's boom, before the first DAMNED
  each: 480, // between two DAMNED
  beforeTarget: 480, // the TARGET comes on its own after the last DAMNED, at the same distance as between two DAMNED (owner)
  hold: 750 // the TARGET's boom plays out before the round goes on (Skip, READY, ARTIFACTS)
};

let guessReveal = null;

// only in the real game (the tests and the text snapshot run the game without a page)
function guessRevealPossible() {
  return typeof HTMLElement !== "undefined" && state.mode === "arcade" && !motionReduced();
}

function guessRevealActive() {
  return Boolean(guessReveal);
}

// a DAMNED whose number is still waiting for its turn
function guessRevealHidesBot(bot) {
  return Boolean(guessReveal && bot && guessReveal.order.includes(bot.id) && !guessReveal.shown.has(bot.id));
}

function guessRevealBoomsBot(bot) {
  return Boolean(guessReveal && bot && guessReveal.shown.has(bot.id));
}

function guessRevealHidesTarget() {
  return Boolean(guessReveal && !guessReveal.targetShown);
}

function guessRevealBoomsTarget() {
  return Boolean(guessReveal && guessReveal.targetShown);
}

// the "?" charging up before the TARGET (.target-charge) is off: the owner wants the TARGET at the same beat as the
// guesses, with nothing in between; set GUESS_REVEAL_CHARGE to bring it back
const GUESS_REVEAL_CHARGE = false;
function guessRevealChargesTarget() {
  return Boolean(GUESS_REVEAL_CHARGE && guessReveal && !guessReveal.targetShown && guessReveal.order.every((id) => guessReveal.shown.has(id)));
}

// called by submitGuess once the TARGET is known; onDone runs when the sequence is over (the reveal-time SEAL
// animation of Dantre and Serafeim waits for it). Returns false when there is no sequence (onDone is not called).
function startGuessReveal(onDone) {
  const round = state.roundState;
  if (!round || !guessRevealPossible()) return false;
  clearTimeout(guessReveal?.timer);
  const order = state.bots
    .filter((bot) => !bot.eliminated && bot.hp > 0 && !bot.revealedByPassive && Number.isFinite(round.botEffectiveGuesses.get(bot.id)))
    .map((bot) => bot.id);
  guessReveal = { order, shown: new Set(), targetShown: false, onDone, timer: 0 };
  for (let step = 0; step <= order.length; step += 1) revealHeartAudio(step);
  // your own number booms in first, with the first heartbeat
  playRevealHeart(0);
  guessReveal.timer = setTimeout(advanceGuessReveal, gameMs(GUESS_REVEAL_TIMING.you));
  return true;
}

function advanceGuessReveal() {
  const reveal = guessReveal;
  if (!reveal) return;
  const next = reveal.order.find((id) => !reveal.shown.has(id));
  if (next !== undefined) {
    playRevealHeart(reveal.shown.size + 1);
    reveal.shown.add(next);
    const last = reveal.order.every((id) => reveal.shown.has(id));
    if (last && GUESS_REVEAL_TIMING.beforeTarget <= 0) {
      landGuessRevealTarget(reveal);
      return;
    }
    render();
    reveal.timer = setTimeout(advanceGuessReveal, gameMs(last ? GUESS_REVEAL_TIMING.beforeTarget : GUESS_REVEAL_TIMING.each));
    return;
  }
  if (!reveal.targetShown) {
    landGuessRevealTarget(reveal);
    return;
  }
  finishGuessReveal();
}

// the last boom: the TARGET (the game's targetLand sound also comes, from watchMoments, as the shown TARGET appears)
function landGuessRevealTarget(reveal) {
  reveal.targetShown = true;
  playGuessRevealSfx();
  render();
  hitStop(70);
  screenShake(8, 420);
  reveal.timer = setTimeout(finishGuessReveal, gameMs(GUESS_REVEAL_TIMING.hold));
}

function finishGuessReveal() {
  const reveal = guessReveal;
  if (!reveal) return;
  clearTimeout(reveal.timer);
  guessReveal = null;
  if (typeof reveal.onDone === "function") reveal.onDone();
  render();
}

// the heartbeat of each number (yours is 0): the n-th one a semitone higher (files 0..7, the last one repeats); made
// louder on the owner's ask, twice (more body around 100-600 Hz, pushed into a limiter), then two notches down: tier big +2 dB
const REVEAL_HEART_SRCS = Array.from({ length: 8 }, (_, step) => `assets/audio/sfx/reveal-heart-${step}.mp3`);
const revealHeartElements = [];

function revealHeartAudio(step) {
  const index = clamp(step, 0, REVEAL_HEART_SRCS.length - 1);
  if (!revealHeartElements[index]) {
    const audio = new Audio(REVEAL_HEART_SRCS[index]);
    audio.preload = "auto";
    loadAudioElement(audio);
    revealHeartElements[index] = audio;
  }
  return revealHeartElements[index];
}

function playRevealHeart(step) {
  const index = clamp(step, 0, REVEAL_HEART_SRCS.length - 1);
  playClonedOneShot(revealHeartAudio(index), sfxVolume(levelVolume(REVEAL_HEART_SRCS[index], "big", 2)));
}

// Space or a click on the table (not on a button, the main button has its own Skip) shows everything at once
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("pointerdown", (event) => {
    if (!guessRevealActive()) return;
    const target = event.target;
    if (!target?.closest?.("#app .arena") || target.closest("button, input, a, [data-tooltip-html]")) return;
    finishGuessReveal();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (!guessRevealActive() || event.key !== " " || state.pauseOpen) return;
    if (event.target?.closest?.("button, input, textarea, select")) return;
    event.preventDefault();
    finishGuessReveal();
  }, true);
}

// a new run, or leaving the arcade: no sequence carries over
function resetGuessReveal() {
  if (guessReveal) clearTimeout(guessReveal.timer);
  guessReveal = null;
}

// ---------- the worst guess: faint, flickering ----------
// keys "player" / "bot-<id>" of the guesses furthest from the shown TARGET, among the players at the table when the
// round began (a DAMNED that fell at READY still had the worst guess); nothing while the TARGET is hidden or exact for all
function worstGuessKeys() {
  const round = state.roundState;
  if (state.mode !== "arcade" || !round || !["active", "summary"].includes(state.stage) || guessRevealHidesTarget()) return new Set();
  const target = shownTargetValue(round);
  if (!Number.isFinite(target)) return new Set();
  const atStart = round.aliveIdsAtStart;
  const entries = [{ key: "player", guess: round.playerEffectiveGuess }];
  state.bots.forEach((bot) => {
    const seated = atStart?.has ? atStart.has(bot.id) : !bot.eliminated;
    if (seated) entries.push({ key: `bot-${bot.id}`, guess: round.botEffectiveGuesses.get(bot.id) });
  });
  const shown = entries
    .filter((entry) => Number.isFinite(entry.guess))
    .map((entry) => ({ ...entry, distance: Math.ceil(Math.abs(entry.guess - target)) }));
  const worst = Math.max(0, ...shown.map((entry) => entry.distance));
  if (worst <= 0 || shown.length < 2) return new Set();
  return new Set(shown.filter((entry) => entry.distance === worst).map((entry) => entry.key));
}

// ---------- SIN from a fallen DAMNED flies into your SIN ----------
function sinCoinLayer() {
  let layer = document.querySelector("#sinCoinLayer");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "sinCoinLayer";
    document.body.appendChild(layer);
  }
  return layer;
}

// from each fallen card's BOUNTY to the SIN counter; the counter gives a small knock as each coin lands
function flySinFromCards(botIds, amount, delay = 0) {
  if (motionReduced() || !botIds.length || !(amount > 0)) return;
  const counter = document.querySelector("#app .credit-wrap .stat-value") || document.querySelector("#app .credit-wrap");
  const to = counter?.getBoundingClientRect();
  if (!to || !to.width) return;
  const end = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
  const sources = botIds
    .map((id) => {
      const card = document.querySelector(`#app .bot-card[data-bot-id="${CSS.escape(String(id))}"]`);
      const rect = (card?.querySelector(".bot-reward") || card)?.getBoundingClientRect();
      return rect && rect.width ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
    })
    .filter(Boolean);
  if (!sources.length) return;
  const coins = Math.max(1, Math.min(14, Math.round(amount)));
  const layer = sinCoinLayer();
  for (let index = 0; index < coins; index += 1) {
    const from = sources[index % sources.length];
    const coin = document.createElement("span");
    coin.className = "sin-coin-fly";
    layer.appendChild(coin);
    const start = { x: from.x + (Math.random() - 0.5) * 18, y: from.y + (Math.random() - 0.5) * 14 };
    const bend = { x: (start.x + end.x) / 2 + (Math.random() - 0.5) * 90, y: Math.min(start.y, end.y) - 70 - Math.random() * 110 };
    const spin = (Math.random() - 0.5) * 420;
    const frames = [];
    for (let step = 0; step <= 16; step += 1) {
      const t = step / 16, u = 1 - t;
      const x = u * u * start.x + 2 * u * t * bend.x + t * t * end.x;
      const y = u * u * start.y + 2 * u * t * bend.y + t * t * end.y;
      frames.push({ transform: `translate(${x - 9}px, ${y - 9}px) rotate(${spin * t}deg) scale(${1.25 - 0.45 * t})`, opacity: t > 0.94 ? 0.5 : 1 });
    }
    const flight = coin.animate(frames, {
      duration: gameMs(560 + Math.random() * 160),
      delay: gameMs(delay + index * 55),
      easing: "cubic-bezier(0.45, 0, 0.55, 1)",
      fill: "both"
    });
    const land = () => {
      coin.remove();
      const live = document.querySelector("#app .credit-wrap .stat-value");
      live?.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: gameMs(200), easing: "ease-out" });
    };
    flight.finished.then(land, land);
  }
}

// ---------- a buy you cannot pay ----------
function cantAffordFeedback(event) {
  if (state.mode !== "arcade" || motionReduced()) return;
  const card = event.target?.closest?.("#app .item-card");
  const button = card?.querySelector("[data-buy]");
  if (!button || !button.disabled) return;
  const slot = state.shop?.[Number(button.dataset.buy)];
  if (!slot || slot.sold || !slot.item || arcadeActionLocked() || shopDisabledBySatan()) return;
  if (canSpendCredits(shopPrice(slot.item))) return;
  card.animate?.(
    [0, 1, 2, 3, 4, 5, 6].map((step) => ({ transform: `translateX(${step === 6 ? 0 : (step % 2 ? -1 : 1) * 7 * (1 - step / 6)}px)` })),
    { duration: 320, easing: "linear" }
  );
  const sin = document.querySelector("#app .credit-wrap .stat-value");
  sin?.animate?.([{ color: "#ff3b40", transform: "scale(1.28)" }, { color: "", transform: "scale(1)" }], { duration: 520, easing: "ease-out" });
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("pointerdown", (event) => {
    try { cantAffordFeedback(event); } catch (error) {}
  }, true);
}

// ---------- dealing the table, flipping a seat ----------
let tableDealPending = false;
let tableSeats = [];

function requestTableDeal() {
  tableDealPending = true;
  tableSeats = [];
}

function tableSeatCards() {
  return Array.from(document.querySelectorAll("#app .bot-grid > .bot-card[data-bot-id]"));
}

// after every arcade render: deal a new run's table once, flip a fallen card over to its successor, and remember
// each seat (a fallen card is kept as a copy, it is what turns over)
function tableFxAfterRender() {
  if (state.mode !== "arcade") {
    tableSeats = [];
    return;
  }
  const cards = tableSeatCards();
  if (!cards.length) return;
  const motion = !motionReduced();
  if (tableDealPending) {
    tableDealPending = false;
    if (motion) {
      cards.forEach((card, index) => {
        card.animate?.([
          { transform: `translate(${(index - (cards.length - 1) / 2) * -18}px, -130px) rotate(${(index % 2 ? 1 : -1) * (6 + index * 2)}deg) scale(0.92)`, opacity: 0 },
          { transform: "translate(0, 6px) rotate(0deg) scale(1.01)", opacity: 1, offset: 0.8 },
          { transform: "none", opacity: 1 }
        ], { duration: gameMs(500), delay: gameMs(120 + index * 95), easing: "cubic-bezier(0.25, 0.8, 0.3, 1)", fill: "backwards" });
      });
    }
  } else if (motion && tableSeats.length === cards.length) {
    let flips = 0;
    cards.forEach((card, index) => {
      const seat = tableSeats[index];
      if (!seat || seat.id === card.dataset.botId || !seat.copy) return;
      playSeatFlip(card, seat.copy, flips * 130);
      flips += 1;
    });
  }
  tableSeats = cards.map((card) => ({
    id: card.dataset.botId,
    copy: card.classList.contains("eliminated") && !card.classList.contains("awaiting-ready") ? card.cloneNode(true) : null
  }));
}

// the fallen card turns away on its vertical axis and the new DAMNED's card comes round from behind it
function playSeatFlip(card, copy, delay = 0) {
  const rect = card.getBoundingClientRect();
  if (!rect.width || !card.parentElement) return;
  const half = gameMs(240);
  copy.setAttribute("data-morph-keep", "");
  copy.removeAttribute("data-bot-id");
  copy.classList.add("seat-flip-old");
  Object.assign(copy.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  card.parentElement.appendChild(copy);
  const out = copy.animate(
    [{ transform: "perspective(900px) rotateY(0deg)" }, { transform: "perspective(900px) rotateY(90deg)" }],
    { duration: half, delay: gameMs(delay), easing: "cubic-bezier(0.55, 0, 0.9, 0.5)", fill: "both" }
  );
  const done = () => copy.remove();
  out.finished.then(done, done);
  card.animate(
    [
      { transform: "perspective(900px) rotateY(-90deg)", opacity: 0 },
      { transform: "perspective(900px) rotateY(-90deg)", opacity: 1, offset: 0.01 },
      { transform: "perspective(900px) rotateY(0deg)", opacity: 1 }
    ],
    { duration: gameMs(300), delay: gameMs(delay) + half, easing: "cubic-bezier(0.1, 0.5, 0.45, 1)", fill: "backwards" }
  );
}
