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
// 3. SIN you gain flies into your SIN as small SIN coins (the coin with the inverted cross, spinning as they fly) from
//    where it came from: a fallen DAMNED's card, a SEAL slot, an ARTIFACT, the slot machine, the DEAL button, a sold
//    slot (owner, Dec 13 2026: first only the BOUNTY, then every way; red balls for a while, the coins again Dec 23); spending SIN
//    has no animation.
// 4. A buy you cannot pay: the offering shakes "no" and your SIN flashes.
// 5. A new run deals the DAMNED onto the table. A DAMNED that falls, by Settings > Gameplay > Death animation (owner,
//    Dec 22-23 2026): Default and Card flip, a red sulphur sigil is stamped on its stick figure where the X was and
//    the card turns dark red; when a new DAMNED takes the seat, Default burns the card away and the new DAMNED
//    materializes there, Card flip turns the card over to its black back (the all-seeing eye), stays so three quarters
//    of a second, and turns again with the new DAMNED on it; Fancy, it is held by Satan's right hand, risen through its circle over a red
//    glow, and when a new DAMNED takes the seat the hand sinks back, the card burns away like the panels after
//    Satan's pact in the tutorial, and the new DAMNED materializes there (owner, Dec 13-14 2026).
// 6. BOSS cards pulse with a red glow (CSS only, styles.css "Table effects").

// owner, Dec 13 2026: what Animation speed x2 gave is now x1 (x2 is twice as fast again); before that the timings were
// 1200 / 960 / 950 / 1500, and once 600 / 480 / 1900 / 750. Then 1.5x faster (skar_anim-menu): 600 / 480 / 480 until then,
// and each number's boom (guess-boom in styles.css) 187 ms, was 280; the TARGET's boom and the hold after it are as they were
const GUESS_REVEAL_TIMING = {
  you: 400, // your number's boom, before the first DAMNED
  each: 320, // between two DAMNED
  beforeTarget: 320, // the TARGET comes on its own after the last DAMNED, at the same distance as between two DAMNED (owner)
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

// ---------- SIN you gain flies into your SIN as small SIN coins, from where it came from ----------
function sinCoinLayer() {
  let layer = document.querySelector("#sinCoinLayer");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "sinCoinLayer";
    document.body.appendChild(layer);
  }
  return layer;
}

// Every SIN you gain flies into your SIN as small SIN coins from where it came from (owner, Dec 13 2026: first the
// BOUNTY of fallen DAMNED, then every other way too): a DAMNED's BOUNTY from its card's BOUNTY (once its KO is on
// screen), a SEAL's SIN from its SEAL slot, an ARTIFACT's from its card, the slot machine's from the machine, Satan's
// Pact from the DEAL button, a sale from the slot or card that was sold; anything else (the MASSACRE, a SEAL no longer
// owned) from a card that just fell, or else from the middle of the table. watchMoments calls flySinFromSources when
// the SIN on screen goes up, with the SIN sources on screen (state.playerCreditSources, or what the round's reveal
// has shown of them); each source entry flies once (sinFlownEntries). Spending SIN has no animation.
const sinFlownEntries = new WeakSet();
let sinLastSlotRect = null; // the SEAL slot or ARTIFACT card last sold or used, for a source that is gone from the screen

// a source entry seen without a flight (the first frame of a run, a loaded save): it never flies later
function noteSinSourcesSeen(entries) {
  (entries || []).forEach((entry) => { if (entry && typeof entry === "object") sinFlownEntries.add(entry); });
}

function sinRectCentre(element) {
  const rect = element?.getBoundingClientRect?.();
  return rect && rect.width ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

// where one source entry's SIN comes from on screen; "wait" for a BOUNTY whose KO is not on screen yet
function sinSourcePoint(entry, shownDownIds) {
  const source = String(entry?.source || "");
  const bounty = source.match(/^(.*?) (?:boss )?bounty$/);
  if (bounty) {
    const bot = state.bots.find((candidate) => candidate.name === bounty[1]);
    if (bot) {
      if (!shownDownIds.includes(String(bot.id))) return "wait";
      const card = document.querySelector(`#app .bot-card[data-bot-id="${CSS.escape(String(bot.id))}"]`);
      return sinRectCentre(card?.querySelector(".bot-reward") || card);
    }
  }
  if (typeof SLOT_SOURCE !== "undefined" && source === SLOT_SOURCE) return sinRectCentre(document.querySelector("#app .slot-machine .slot-reels") || document.querySelector("#app .slot-machine"));
  if (typeof SATAN_DEAL_SOURCE !== "undefined" && source === SATAN_DEAL_SOURCE) return sinRectCentre(document.querySelector("#dealButton"));
  if (source.startsWith("Sold ")) return sinLastSlotRect && performance.now() - sinLastSlotRect.at < 4000 ? sinLastSlotRect.point : null;
  const sealId = sealIdFromStatSource(source);
  if (sealId) {
    const slot = document.querySelector(`#app .passive-slot[data-seal-ids~="${CSS.escape(sealId)}"]`);
    if (slot) return sinRectCentre(slot.querySelector(".equipped-seal-sigil") || slot);
  }
  const artifact = Array.from(document.querySelectorAll("#app .item-card.active[data-artifact-name]")).find((card) => card.dataset.artifactName === source);
  if (artifact) return sinRectCentre(artifact);
  if (sinLastSlotRect && performance.now() - sinLastSlotRect.at < 10000 && sinLastSlotRect.name === source) return sinLastSlotRect.point;
  return null;
}

// remember the SEAL slot or ARTIFACT card a Sell or Use button belongs to: its SIN may come once it is gone
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("pointerdown", (event) => {
    const button = event.target?.closest?.("#app [data-sell-passive], #app [data-sell-active], #app [data-use-active]");
    const holder = button?.closest(".passive-slot, .item-card");
    const point = sinRectCentre(holder?.querySelector(".equipped-seal-sigil") || holder);
    if (point) sinLastSlotRect = { point, at: performance.now(), name: holder.dataset.artifactName || "" };
  }, true);
}

// entries: the SIN sources on screen; gain: how much the SIN on screen went up; shownDownIds: the DAMNED shown fallen
function flySinFromSources(entries, gain, newDowns, shownDownIds, delay = 0) {
  if (motionReduced() || !(gain > 0)) return;
  const counter = document.querySelector("#app .credit-wrap .stat-value") || document.querySelector("#app .credit-wrap");
  const end = sinRectCentre(counter);
  if (!end) return;
  const flights = [];
  (entries || []).forEach((entry) => {
    if (!entry || typeof entry !== "object" || sinFlownEntries.has(entry) || !(Number(entry.amount) > 0)) return;
    const point = sinSourcePoint(entry, shownDownIds);
    if (point === "wait") return;
    sinFlownEntries.add(entry);
    flights.push({ point, amount: Number(entry.amount) });
  });
  // a source with no place on screen: a card that just fell, or the middle of the table
  const fallback = () => {
    const card = newDowns.length ? document.querySelector(`#app .bot-card[data-bot-id="${CSS.escape(String(newDowns[0]))}"]`) : null;
    return sinRectCentre(card?.querySelector(".bot-reward") || card) || sinRectCentre(document.querySelector("#app .bot-grid")) || { x: end.x, y: end.y + 160 };
  };
  if (!flights.length) flights.push({ point: null, amount: gain });
  flights.forEach((flight) => { if (!flight.point) flight.point = fallback(); });
  // one ball per SIN, 14 at most, shared out by the sources' amounts (each source at least one)
  const total = flights.reduce((sum, flight) => sum + flight.amount, 0);
  const coins = Math.max(1, Math.min(14, Math.round(gain)));
  const starts = [];
  flights.forEach((flight) => {
    const count = Math.max(1, Math.round((coins * flight.amount) / total));
    for (let index = 0; index < count; index += 1) starts.push(flight.point);
  });
  flySinCoins(starts, end, delay);
}

// the coins themselves, from each start to the SIN counter, turning as they go (as on the first day of this branch,
// owner Dec 23 2026); the counter gives a small knock as each one lands
function flySinCoins(starts, end, delay = 0) {
  const layer = sinCoinLayer();
  starts.forEach((from, index) => {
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
      // a coin of 18px (9 is its middle), turning, a little smaller as it lands
      frames.push({ transform: `translate(${x - 9}px, ${y - 9}px) rotate(${(spin * t).toFixed(1)}deg) scale(${(1.25 - 0.45 * t).toFixed(3)})`, opacity: t > 0.94 ? 0.5 : 1 });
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
  });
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

// ---------- dealing the table; a fallen DAMNED's card turns over, or Satan's hand takes it ----------
/* Settings > Gameplay > Death animation (state.display.deathAnim, owner Dec 22-23 2026): Default (0), Card flip (1) or
   Fancy (2).
   Default (owner, Dec 23 2026): a DAMNED that falls as in Card flip (below), the sigil and the red card; when a new
   DAMNED takes the seat its card burns away like Fancy's, without the hand, and the new DAMNED materializes there
   (handOverSeat with no hand to sink).
   Card flip (the first Default, Dec 22): a DAMNED that falls keeps its darkened card, and a bright red sulphur sigil is stamped on its stick figure
   where the X was, the figure gone the moment it hits (no red KO text, owner Dec 23 2026; assets/ui/death/ko-sigil.webp, the
   owner's picture made hand-drawn, stamped straight; styles.css "Death animation: Default"); when a new DAMNED
   takes the seat (Next Round) the card turns over on its vertical axis to its back, black inside its hand-drawn edge
   with a white line a little way in and the all-seeing eye in white lines (assets/ui/death/card-back-eye.webp: the
   middle eye of the owner's engraving, cut along the line he drew round it, without the pyramid), stays turned three quarters of a second (SEAT_FLIP), and turns again: the new DAMNED is on its front.
   Like the old flip of this branch (Dec 13 2026), on copies outside the render cycle (flipSeatOver).
   Fancy: a DAMNED that falls (owner, Dec 14 2026, skar_anim-menu; until then its card burnt away at the KO): its card greys
   out as before, but where the X was a red glow wells up under its stick figure and Satan's right hand (cut from his
   menu artwork, assets/ui/death/satan-hand.webp, its black ink made 45% see-through so the figure shows behind the
   fingers) rises through its summoning circle and holds the figure in its grasp, tightening and trembling now and then (renderBot through satanGrabMarkup; styles.css "Satan's hand"). Only
   when a new DAMNED takes the seat (Next Round) does the hand sink back down into the circle, dragging the figure
   with it; then the card burns like the panels after Satan's pact in the tutorial (introDrawBurn: a ragged glowing
   edge from a point low on the card, the card blackening just ahead of it and gone behind it, with the pact's burn
   sound), and then the new card materializes: it gathers out of a fine grain from its middle outwards, with a white
   light at the forming edge, bright and soft at first. The burn and the forming run on copies of the cards outside
   the render cycle (data-morph-keep) masked by a small canvas every frame, with a second canvas for the fire / light.
   Under reduced motion the hand holds the figure without moving, and the new DAMNED just takes the seat. */
let tableDealPending = false;
let tableSeats = [];
const CARD_BURN = { ms: 1500 }; // the burn of a fallen card when a new DAMNED takes its seat
const CARD_FORM_MS = 950;
const GRAB = { riseMs: 1300, sinkMs: 750 }; // the glow and the hand coming up (CSS: 500 ms glow, rise 250..1150 ms); the sink
const grabStarts = new Map(); // bot id -> when its card first showed the hand (the rise plays once)
// Default: the fallen card turns away, its back comes round, stays, turns away, the new card comes round
const SEAT_FLIP = { outMs: 240, inMs: 300, backMs: 750 }; // the back stays 750 ms (owner, Dec 22 2026: 3/4 of the first 1000)
const seatFlipOutEase = "cubic-bezier(0.55, 0, 0.9, 0.5)";
const seatFlipInEase = "cubic-bezier(0.1, 0.5, 0.45, 1)";

// Settings > Gameplay > Death animation: Default (the sigil; the burn, the materializing), Card flip (the sigil; the flip)
// or Fancy (Satan's hand; the burn, the materializing)
function deathAnimFancy() {
  return state.display?.deathAnim === 2;
}

function deathAnimCardFlip() {
  return state.display?.deathAnim === 1;
}

// Default: a fallen DAMNED's whole card (its hand-drawn edge, its texts, the sulphur sigil) turns one dark red until it
// flips (owner, Dec 23 2026): an SVG filter in the page (#dead-card-red, styles.css) makes every light part of the card
// that red and keeps the black black. One shade, deadCardRed; setDeadCardRed tries another.
let deadCardRed = "#380609"; // the owner's pick, shade 6 of 6, the darkest (Dec 23 2026; was shade 5, #4a080c)
function deadCardRedMatrix(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(4));
  return `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`;
}

function ensureDeadCardFilter() {
  if (document.getElementById("dead-card-red") || !document.body) return;
  // first every light part to full (r + g + b, clipped at 1: white lines, grey texts and the red sigil alike), then that red
  document.body.insertAdjacentHTML("beforeend", `<svg class="dead-card-filter" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="dead-card-red" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="1 1 1 0 0  1 1 1 0 0  1 1 1 0 0  0 0 0 1 0" />
      <feColorMatrix class="dead-card-red-tint" type="matrix" values="${deadCardRedMatrix(deadCardRed)}" />
    </filter></svg>`);
}

function setDeadCardRed(hex) {
  deadCardRed = hex;
  ensureDeadCardFilter();
  document.querySelector("#dead-card-red .dead-card-red-tint")?.setAttribute("values", deadCardRedMatrix(hex));
}

function requestTableDeal() {
  tableDealPending = true;
  tableSeats = [];
  grabStarts.clear();
}

// the hand holding a fallen DAMNED's stick figure, in its card's face (renderBot): the glow, the figure, the hand
// clipped at the middle of the circle; grab-risen once the rise has played, so a later render does not play it again
function satanGrabMarkup(bot) {
  const key = String(bot.id);
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  if (!grabStarts.has(key)) grabStarts.set(key, now);
  const risen = now - grabStarts.get(key) > gameMs(GRAB.riseMs);
  return `<div class="satan-grab ${risen ? "grab-risen" : ""}">
    <span class="grab-glow"></span>
    <div class="grab-hold">
      <img class="bot-image grab-figure" src="${escapeAttr(botImagePath(bot))}" alt="" loading="lazy" />
      <div class="grab-hand-wrap"><img class="grab-hand" src="assets/ui/death/satan-hand.webp" alt="" /></div>
    </div>
  </div>`;
}

function tableSeatCards() {
  return Array.from(document.querySelectorAll("#app .bot-grid > .bot-card[data-bot-id]"));
}

// after every arcade render: deal a new run's table once, hand a fallen DAMNED's seat over to its successor, and
// remember who sits where (with a copy of each fallen card, for its last moments once the seat is taken)
function tableFxAfterRender() {
  ensureDeadCardFilter();
  if (state.mode !== "arcade") {
    tableSeats = [];
    grabStarts.clear();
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
    let handovers = 0;
    cards.forEach((card, index) => {
      const seat = tableSeats[index];
      if (!seat || seat.id === card.dataset.botId || !seat.fallen) return;
      if (deathAnimCardFlip()) flipSeatOver(card, seat.copy, handovers * 130);
      else handOverSeat(card, seat.copy, handovers * 140);
      handovers += 1;
    });
  }
  tableSeats = cards.map((card) => {
    const fallen = card.classList.contains("eliminated");
    return { id: card.dataset.botId, fallen, copy: fallen ? card.cloneNode(true) : null };
  });
  // a fallen DAMNED that has left the table needs no hand any more
  if (grabStarts.size) {
    const seated = new Set(state.bots.map((bot) => String(bot.id)));
    grabStarts.forEach((_, id) => { if (!seated.has(id)) grabStarts.delete(id); });
  }
}

// a new DAMNED takes a fallen one's seat: the fallen card comes back over the seat for its last moments (the hand
// sinks, dragging the figure down; then the card burns), and only then does the new card materialize
function handOverSeat(card, oldCard, delay = 0) {
  if (!oldCard || !card.parentElement) {
    materializeCard(card, delay);
    return;
  }
  const copy = placeSeatCopy(oldCard, card);
  const grab = copy.querySelector(".satan-grab");
  const sinkMs = grab ? gameMs(GRAB.sinkMs) : 0;
  const burnMs = gameMs(CARD_BURN.ms);
  const wait = gameMs(delay);
  // the new card waits unseen until it materializes
  const hide = card.animate?.([{ opacity: 0 }, { opacity: 0 }], { duration: wait + sinkMs + burnMs + 600, fill: "both" });
  const reveal = () => {
    hide?.cancel();
    materializeCard(card, 0);
  };
  setTimeout(() => {
    if (!copy.isConnected) {
      reveal();
      return;
    }
    // the hand sinks back into the circle, dragging the figure down with it
    if (grab) {
      grab.classList.remove("grab-risen");
      grab.classList.add("is-sinking");
    }
    setTimeout(() => {
      if (!copy.isConnected) {
        reveal();
        return;
      }
      // then the card burns away (the hand and the figure are under the circle by now; the burn works on a fresh clone,
      // which would start their sinking over again, so they go first)
      grab?.remove();
      const fx = makeCardFx(copy, "burn");
      copy.remove();
      if (!fx) {
        reveal();
        return;
      }
      momentSfx("cardBurn");
      runCardFx(fx, 0, burnMs, reveal);
    }, sinkMs);
  }, wait);
}

// a copy of a card (or the card back) put over a seat outside the render cycle: not a seat of its own (no
// data-bot-id, no tooltips, no hit shake), kept by the morph, at the seat's place even while the table moves
function placeSeatCopy(copy, card, rect = cardLayoutRect(card)) {
  copy.removeAttribute("data-bot-id");
  Array.from(copy.attributes).forEach((attr) => { if (attr.name.startsWith("data-tooltip")) copy.removeAttribute(attr.name); });
  copy.setAttribute("data-morph-keep", "");
  copy.setAttribute("aria-hidden", "true");
  copy.classList.remove("hit-shake", "hit-big", "hit-mid", "hit-small", "pickable");
  copy.querySelectorAll(".hit-flash").forEach((node) => node.remove());
  copy.classList.add("card-fx-copy");
  Object.assign(copy.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  card.parentElement.appendChild(copy);
  const placed = copy.getBoundingClientRect();
  if (Math.abs(placed.left - rect.left) > 0.5 || Math.abs(placed.top - rect.top) > 0.5) {
    Object.assign(copy.style, { left: `${2 * rect.left - placed.left}px`, top: `${2 * rect.top - placed.top}px` });
  }
  return copy;
}

// Default: the fallen card (darkened, the sulphur sigil) turns away on its vertical axis, its black back with the
// all-seeing eye comes round and stays three quarters of a second, then the back turns away and the new DAMNED's card comes round
function flipSeatOver(card, oldCard, delay = 0) {
  const rect = cardLayoutRect(card);
  if (!rect.width || !card.parentElement || typeof card.animate !== "function") return;
  const old = oldCard ? placeSeatCopy(oldCard, card, rect) : null;
  const back = document.createElement("article");
  back.className = "bot-card card-back";
  back.innerHTML = `<span class="card-back-line"></span><img class="card-back-eye" src="assets/ui/death/card-back-eye.webp" alt="" />`;
  placeSeatCopy(back, card, rect);
  const wait = gameMs(delay), out = gameMs(SEAT_FLIP.outMs), turnIn = gameMs(SEAT_FLIP.inMs), hold = gameMs(SEAT_FLIP.backMs);
  const away = [{ transform: "perspective(900px) rotateY(0deg)" }, { transform: "perspective(900px) rotateY(90deg)" }];
  const round = [
    { transform: "perspective(900px) rotateY(-90deg)", opacity: 0 },
    { transform: "perspective(900px) rotateY(-90deg)", opacity: 1, offset: 0.01 },
    { transform: "perspective(900px) rotateY(0deg)", opacity: 1 }
  ];
  const backIn = wait + (old ? out : 0);
  const backAway = backIn + turnIn + hold;
  if (old) {
    const gone = () => old.remove();
    old.animate(away, { duration: out, delay: wait, easing: seatFlipOutEase, fill: "both" }).finished.then(gone, gone);
  }
  back.animate(round, { duration: turnIn, delay: backIn, easing: seatFlipInEase, fill: "backwards" });
  const backGone = () => back.remove();
  back.animate(away, { duration: out, delay: backAway, easing: seatFlipOutEase, fill: "forwards" }).finished.then(backGone, backGone);
  // the new card waits unseen until the back has turned away
  card.animate(round, { duration: turnIn, delay: backAway + out, easing: seatFlipInEase, fill: "backwards" });
}

function materializeCard(card, delay = 0) {
  const fx = makeCardFx(card, "form");
  if (!fx) return;
  const wait = gameMs(delay), duration = gameMs(CARD_FORM_MS);
  // the real card waits unseen under the copy; it takes over when the copy is done
  const hide = card.animate?.([{ opacity: 0 }, { opacity: 0 }], { duration: wait + duration + 500, fill: "both" });
  drawCardFx(fx, 0, performance.now());
  runCardFx(fx, wait, duration, () => hide?.cancel());
}

// value noise (as introNoise), with the cell sizes and weights given
function cardFxNoise(width, height, octaves) {
  let seed = 1 + Math.floor(Math.random() * 2147483000);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const field = new Float32Array(width * height);
  octaves.forEach(([cell, weight]) => {
    const gw = Math.ceil(width / cell) + 2;
    const grid = Array.from({ length: gw * (Math.ceil(height / cell) + 2) }, rand);
    for (let y = 0; y < height; y += 1) {
      const gy = y / cell, y0 = Math.floor(gy), fy = gy - y0, sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < width; x += 1) {
        const gx = x / cell, x0 = Math.floor(gx), fx = gx - x0, sx = fx * fx * (3 - 2 * fx);
        const a = grid[y0 * gw + x0], b = grid[y0 * gw + x0 + 1], c = grid[(y0 + 1) * gw + x0], d = grid[(y0 + 1) * gw + x0 + 1];
        field[y * width + x] += weight * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
  });
  return field;
}

// where the card sits, without its own running transforms (the KO's shake and pop would offset the copy)
function cardLayoutRect(card) {
  const holder = card.offsetParent;
  if (!holder || !card.offsetWidth) return card.getBoundingClientRect();
  const base = holder.getBoundingClientRect();
  return {
    left: base.left + holder.clientLeft + card.offsetLeft - holder.scrollLeft,
    top: base.top + holder.clientTop + card.offsetTop - holder.scrollTop,
    width: card.offsetWidth,
    height: card.offsetHeight
  };
}

// the copy of the card, the mask that eats or builds it, and the canvas over it for the fire or the light
function makeCardFx(card, kind) {
  const rect = cardLayoutRect(card);
  const parent = card.parentElement;
  if (!rect.width || !rect.height || !parent) return null;
  const copy = card.cloneNode(true);
  copy.removeAttribute("data-bot-id");
  Array.from(copy.attributes).forEach((attr) => { if (attr.name.startsWith("data-tooltip")) copy.removeAttribute(attr.name); });
  copy.setAttribute("data-morph-keep", "");
  copy.setAttribute("aria-hidden", "true");
  copy.classList.remove("hit-shake", "hit-big", "hit-mid", "hit-small", "pickable");
  copy.querySelectorAll(".hit-flash").forEach((node) => node.remove());
  copy.classList.add("card-fx-copy");
  const glow = document.createElement("canvas");
  glow.className = "card-fx-glow";
  glow.setAttribute("data-morph-keep", "");
  [copy, glow].forEach((node) => {
    Object.assign(node.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    parent.appendChild(node);
  });
  // a fixed box inside a transformed or contained parent is placed from that parent: put it back over the card
  const placed = cardLayoutRect(copy);
  const dx = rect.left - placed.left, dy = rect.top - placed.top;
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
    [copy, glow].forEach((node) => Object.assign(node.style, { left: `${rect.left + dx}px`, top: `${rect.top + dy}px` }));
  }
  const width = Math.max(4, Math.round(rect.width / 2));
  const height = Math.max(4, Math.round(rect.height / 2));
  const mask = document.createElement("canvas");
  mask.width = glow.width = width;
  mask.height = glow.height = height;
  const maskCtx = mask.getContext("2d");
  const glowCtx = glow.getContext("2d");
  if (!maskCtx || !glowCtx) {
    copy.remove();
    glow.remove();
    return null;
  }
  const field = new Float32Array(width * height);
  if (kind === "burn") {
    // as the pact's burn: from a point low on the card, ragged
    const noise = cardFxNoise(width, height, [[3, 0.18], [8, 0.32], [20, 0.32], [46, 0.18]]);
    const ox = width * (0.3 + Math.random() * 0.4), oy = height * (0.62 + Math.random() * 0.3);
    const far = Math.max(Math.hypot(ox, oy), Math.hypot(width - ox, oy), Math.hypot(ox, height - oy), Math.hypot(width - ox, height - oy));
    for (let i = 0; i < field.length; i += 1) field[i] = 0.6 * (Math.hypot((i % width) - ox, Math.floor(i / width) - oy) / far) + 0.4 * noise[i];
  } else {
    // a fine grain, gathering from the middle outwards
    const noise = cardFxNoise(width, height, [[2, 0.45], [5, 0.35], [14, 0.2]]);
    const cx = width / 2, cy = height / 2, far = Math.hypot(cx, cy);
    for (let i = 0; i < field.length; i += 1) field[i] = 0.3 * (Math.hypot((i % width) - cx, Math.floor(i / width) - cy) / far) + 0.7 * noise[i];
  }
  return { kind, copy, glow, mask, maskCtx, glowCtx, maskImage: maskCtx.createImageData(width, height), glowImage: glowCtx.createImageData(width, height), field };
}

function drawCardFx(fx, progress, now) {
  const { field } = fx;
  const m = fx.maskImage.data;
  const g = fx.glowImage.data;
  if (fx.kind === "burn") {
    // u: <0 burnt away, 0..0.22 the hottest rim (the table shows through it), ..1 the glowing edge, then the card
    // blackening just ahead of it (CHAR wide), then the card as it was
    const band = 0.03, CHAR = 1.6;
    const front = -band + Math.pow(progress, 1.2) * (1.06 + band * 2);
    const flicker = 0.85 + 0.15 * Math.sin(now / 37);
    for (let i = 0; i < field.length; i += 1) {
      const u = (field[i] - front) / band;
      const p = i * 4;
      let keep = 255, r = 0, gr = 0, b = 0, a = 0;
      if (u < 0) keep = 0;
      else if (u < 0.22) {
        const k = u / 0.22;
        keep = 255 * k;
        r = 255; gr = 236 - 70 * k; b = 170 - 120 * k; a = 0.55 + 0.45 * k;
      } else if (u < 1) {
        const k = (u - 0.22) / 0.78;
        r = 255 - 130 * k; gr = 166 - 150 * k; b = 50 - 45 * k; a = 1;
      } else if (u < 1 + CHAR) {
        const k = (u - 1) / CHAR;
        r = 125 * (1 - k) + 10 * k; gr = 16 * (1 - k) + 5 * k; b = 5 * (1 - k) + 3 * k; a = 0.95 * Math.pow(1 - k, 1.4);
      }
      m[p + 3] = keep;
      g[p] = r * flicker;
      g[p + 1] = gr * flicker;
      g[p + 2] = b;
      g[p + 3] = 255 * a;
    }
  } else {
    // u: <0 formed, 0..1 forming (half there, lit white; owner, Dec 13 2026: white, not red), >1 not there yet
    const band = 0.09;
    const eased = 1 - Math.pow(1 - progress, 1.5);
    const front = -band + eased * (1 + band * 2.2);
    for (let i = 0; i < field.length; i += 1) {
      const u = (field[i] - front) / band;
      const p = i * 4;
      let keep = 0, a = 0, k = 0;
      if (u < 0) keep = 255;
      else if (u < 1) {
        k = 1 - u;
        keep = 255 * k * 0.8;
        a = 0.85 * Math.sin(Math.PI * k);
      }
      m[p + 3] = keep;
      g[p] = 255;
      g[p + 1] = 255;
      g[p + 2] = 255;
      g[p + 3] = 255 * a;
    }
    // bright and soft at first, settling as it forms
    fx.copy.style.filter = progress < 1 ? `brightness(${(1 + 0.9 * (1 - eased)).toFixed(3)}) blur(${(2.2 * (1 - eased)).toFixed(2)}px)` : "";
  }
  fx.maskCtx.putImageData(fx.maskImage, 0, 0);
  fx.glowCtx.putImageData(fx.glowImage, 0, 0);
  const url = `url(${fx.mask.toDataURL()})`;
  fx.copy.style.webkitMaskImage = url;
  fx.copy.style.maskImage = url;
}

// waits, then plays the effect over its duration; ends (copy gone) when done or when a render has removed the copy
function runCardFx(fx, wait, duration, onEnd) {
  const begin = performance.now() + wait;
  const end = () => {
    fx.copy.remove();
    fx.glow.remove();
    if (typeof onEnd === "function") onEnd();
  };
  const frame = (now) => {
    if (!fx.copy.isConnected) {
      end();
      return;
    }
    if (now >= begin) {
      const progress = Math.min(1, (now - begin) / Math.max(1, duration));
      drawCardFx(fx, progress, now);
      if (progress >= 1) {
        end();
        return;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
