"use strict";

// Central audio tuning. Then run `pnpm run build:game`.
//
// LOUDNESS BALANCE: every sound is given a tier instead of a raw volume. levelVolume() reads how
// loud the file really is (AUDIO_LOUDNESS, measured by `pnpm run audio:levels`) and sets the volume
// so it plays at its tier's level, whatever level the file was recorded at.
// - New or replaced audio file: run `pnpm run audio:levels`, give it a tier below, rebuild.
// - A whole group too loud or quiet: change that tier's number in SFX_LEVELS (dB; +3 is clearly louder).
// - One sound: add a trim in dB, e.g. levelVolume(src, "accent", -2).
// Results are multiplied by the in-game Sfx slider (and the Music slider for the soundtrack).
const SFX_LEVELS = {
  stinger: -17, // CRITICAL, seal slam, PENTAKILL, bosses, Judgement, game over
  big: -19,     // big hits, KO, the seal charging
  accent: -21,  // medium hits, TARGET, GUESS, next round, shop sealed
  item: -22,    // seals and items triggering
  feedback: -24,// small hits, SIN, heal, shop buttons, READY
  effect: -26,  // what SEALs do to a DAMNED (BOUNTY, MEMORY, personality), just under a small hit
  tick: -33,    // the click on every button (the clock tick sound)
  quiet: -29,   // background layers (the laugh when a seal is bought)
  ui: -34,      // menu hover
  music: -24    // the soundtrack at the default Music slider
};
const UNMEASURED_LOUDNESS = -16;

function levelVolume(srcs, tier, trimDb = 0) {
  const list = Array.isArray(srcs) ? srcs : [srcs];
  const table = typeof AUDIO_LOUDNESS === "object" ? AUDIO_LOUDNESS : {};
  const key = tier === "music" ? "i" : "m";
  const measured = list.map((src) => table[src]?.[key]).filter(Number.isFinite);
  const loudness = measured.length ? measured.reduce((sum, value) => sum + value, 0) / measured.length : UNMEASURED_LOUDNESS;
  const target = (SFX_LEVELS[tier] ?? SFX_LEVELS.feedback) + trimDb;
  return Math.min(1, Math.round(Math.pow(10, (target - loudness) / 20) * 1000) / 1000);
}

// Two soundtracks: the main menu plays Sarasate's Zigeunerweisen (Feret recording, CC BY-SA 4.0, looped by us);
// a run and PvP play the game track. The earlier menu track, Zingaresca (1910), is still in assets/audio/.
// Game track = Stephen Yee's piece for DEARTH (Dec 30 2026), main theme and BOSS theme in one file (SCORE, 01-soundtrack-score.js).
// Each one is levelled on its own, so both sit at the "music" loudness at the same Music slider.
const SOUNDTRACK_VOLUME = 0.55; // default position of the Music slider
const SOUNDTRACKS = {
  menu: { src: "assets/audio/music/zigeunerweisen-menu-loop.mp3" },
  game: { src: "assets/audio/music/dearth-theme.mp3" }
};
// The parts of the game track in bars (110 BPM, 4/4; the composer's points 01:09.818, 02:19.636, 03:29.454, 04:39.272 are
// bars 32, 64, 96, 128). main: from the top, then its loop; boss: from its start, then its loop; out: BOSS theme back to the main loop.
const SCORE = {
  barSeconds: 240 / 110,
  main: { start: 0, loopStart: 32, loopEnd: 64 },
  boss: { start: 64, loopStart: 96, loopEnd: 128 },
  out: { start: 128, end: 160 },
  fileSrc: "assets/audio/music/dearth-theme.file.js" // the same piece for index.html opened from the disk
};
Object.values(SOUNDTRACKS).forEach((track) => {
  track.level = levelVolume(track.src, "music") / SOUNDTRACK_VOLUME;
});
// Crossfade when the menu and the game swap tracks: the old track fades out slowly, the new one starts
// silent and rises after a short pause, so the two only overlap while both are quiet. Both fades ease in and out.
const SOUNDTRACK_FADE_OUT_MS = 3000;
const SOUNDTRACK_FADE_IN_MS = 4000;
const SOUNDTRACK_FADE_IN_DELAY_MS = 1200; // after the old track starts fading

// Pause muffles the music, as if heard through water or from far away (owner, Dec 20 2026):
// two low-pass filters glide down to this cutoff and the music drops a little; closing Pause glides back.
const PAUSE_MUFFLE_CUTOFF_HZ = 480;
const PAUSE_MUFFLE_OPEN_HZ = 20000;
const PAUSE_MUFFLE_GAIN = 0.7; // about -3 dB
const PAUSE_MUFFLE_IN_S = 0.45;
const PAUSE_MUFFLE_OUT_S = 0.6;

const SEAL_PURCHASE_SFX_SRC = "assets/audio/dragon-studio-evil-laughter-353177.mp3";
const GUESS_SFX_SRC = "assets/audio/Guess.mp3";
const READY_SFX_SRC = "assets/audio/Ready.mp3";
const NEXT_ROUND_SFX_SRC = "assets/audio/nextroundSound.mp3";
const CLOCK_TICK_SFX_SRCS = [
  "assets/audio/tickinclock_RdeIBkld.mp3",
  "assets/audio/tickinclock_N3shRVgw.mp3"
];

const SEAL_PURCHASE_SFX_VOLUME = levelVolume(SEAL_PURCHASE_SFX_SRC, "quiet");
const GUESS_SFX_VOLUME = levelVolume(GUESS_SFX_SRC, "accent");
// the TARGET landing in the guess reveal (09-table-fx.js): the GUESS sound without its first 0.12 s, pushed 18 dB into a soft clip and a limiter
// (the plain file at full volume was not loud enough; owner, Dec 13 2026), in the stinger tier and 10 dB above it (owner: a notch louder than +7)
const GUESS_TARGET_SFX_SRC = "assets/audio/sfx/guess-target.mp3";
const GUESS_REVEAL_SFX_VOLUME = levelVolume(GUESS_TARGET_SFX_SRC, "stinger", 10);
const READY_SFX_VOLUME = levelVolume(READY_SFX_SRC, "feedback", -3); // the bell a bit lower
const NEXT_ROUND_SFX_VOLUME = levelVolume(NEXT_ROUND_SFX_SRC, "accent");
const CLOCK_TICK_SFX_VOLUME = levelVolume(CLOCK_TICK_SFX_SRCS, "tick");
const GUESS_SFX_START_OFFSET = 0.12;

const DEFAULT_ARTIFACT_SFX_VOLUME = levelVolume([], "item");
const ARTIFACT_SFX = {
  a6: { src: "assets/audio/artifacts/Altar.mp3", tier: "item" },
  a7: { src: "assets/audio/artifacts/arrowSwish.mp3", tier: "item" },
  a8: { src: "assets/audio/artifacts/goatBaa.mp3", tier: "item" },
  a9: { src: "assets/audio/artifacts/invertedCross.mp3", tier: "item" },
  a10: { src: "assets/audio/artifacts/coinDrop.mp3", tier: "item" },
  a11: { src: "assets/audio/artifacts/VialofBlood.mp3", tier: "item" },
  a12: { src: "assets/audio/artifacts/invertedCross.mp3", tier: "item" },
  a14: { src: "assets/audio/artifacts/spiritBoard.mp3", tier: "item" }, // the planchette sliding (freesound_community "wood chest slid3")
  a15: { src: "assets/audio/artifacts/Dagger.mp3", tier: "item" },
  a18: { src: "assets/audio/artifacts/Crystal.mp3", tier: "item" },
  a21: { src: "assets/audio/artifacts/pentakill.mp3", tier: "item" },
  a22: { src: "assets/audio/artifacts/chalice.mp3", tier: "item" },
  a23: { src: "assets/audio/artifacts/book.mp3", tier: "item" },
  a25: { src: "assets/audio/artifacts/lambCall.mp3", tier: "item" },
  a28: { src: "assets/audio/artifacts/skull.mp3", tier: "item" }
};

const PENTAKILL_SFX = {
  src: "assets/audio/artifacts/voodoo.mp3",
  tier: "stinger"
};

// Sounds for game moments (hits, KOs, CRITICAL, bosses, shop...).
// Every file in assets/audio/sfx/ is a placeholder Claude synthesised; drop a real
// recording in with the same file name to replace it, or point `srcs` at a new file.
// `srcs`: one is picked at random each time. `pitch`: random +/- playback-rate variation.
// `tier`: loudness group (SFX_LEVELS). `trim`: optional extra dB for one sound.
// `duck`: lowers the music for that many milliseconds so big stingers cut through.
const GAME_SFX = {
  hitSmall: { srcs: ["assets/audio/sfx/hit-small-1.mp3", "assets/audio/sfx/hit-small-2.mp3"], tier: "feedback", trim: 3, pitch: 0.07 },
  hitMid: { srcs: ["assets/audio/sfx/hit-mid-1.mp3", "assets/audio/sfx/hit-mid-2.mp3"], tier: "accent", trim: 3, pitch: 0.05 },
  hitBig: { srcs: ["assets/audio/sfx/hit-big-1.mp3", "assets/audio/sfx/hit-big-2.mp3"], tier: "big", trim: 3, pitch: 0.04 },
  ko: { srcs: ["assets/audio/sfx/ko.mp3"], tier: "big", pitch: 0.03 },
  sealCharge: { srcs: ["assets/audio/sfx/seal-charge.mp3"], tier: "big", pitch: 0.03 },
  sealSlam: { srcs: ["assets/audio/sfx/seal-slam.mp3"], tier: "stinger", pitch: 0.04 },
  // the beats before the slam in the triggers that have some (09-seal-triggers.js): the same knock, well under it
  sealBeat: { srcs: ["assets/audio/sfx/seal-slam.mp3"], tier: "quiet", pitch: 0.05 },
  critical: { srcs: ["assets/audio/sfx/critical.mp3"], tier: "stinger", duck: 900 },
  criticalBell: { srcs: ["assets/audio/sfx/critical-bell.mp3"], tier: "stinger" }, // plays together with `critical` when YOU score a CRITICAL
  jackpot: { srcs: ["assets/audio/sfx/jackpot-cash.mp3"], tier: "stinger", duck: 1200 }, // three of a kind on the slot machine: a cash register (synthesised placeholder)
  targetLand: { srcs: ["assets/audio/sfx/target-land.mp3"], tier: "accent" },
  sinGain: { srcs: ["assets/audio/sfx/sin-gain-1.mp3", "assets/audio/sfx/sin-gain-2.mp3"], tier: "feedback", pitch: 0.04 },
  heal: { srcs: ["assets/audio/sfx/heal.mp3"], tier: "feedback" },
  reroll: { srcs: ["assets/audio/sfx/reroll.mp3"], tier: "feedback", pitch: 0.05 },
  sell: { srcs: ["assets/audio/sfx/sell.mp3"], tier: "feedback" },
  artifactBuy: { srcs: ["assets/audio/sfx/artifact-buy.mp3"], tier: "feedback", pitch: 0.04 },
  bossArrive: { srcs: ["assets/audio/sfx/boss-arrive.mp3"], tier: "stinger", duck: 1800 },
  finalBosses: { srcs: ["assets/audio/sfx/final-bosses.mp3"], tier: "stinger", duck: 3600 },
  shopSealed: { srcs: ["assets/audio/sfx/shop-sealed.mp3"], tier: "accent" },
  gameOver: { srcs: ["assets/audio/sfx/game-over.mp3"], tier: "stinger", duck: 4500 },
  // the last breath: the SOUL box turns red (the story's judgement bell, already measured)
  deathBell: { srcs: ["assets/audio/intro/intro-bell.mp3"], tier: "stinger", duck: 6000 },
  uiHover: { srcs: ["assets/audio/sfx/ui-hover.mp3"], tier: "ui", pitch: 0.1 },
  // what SEALs do to a DAMNED, during the seal animation
  bountyUp: { srcs: ["assets/audio/sfx/bounty-up.mp3"], tier: "effect", pitch: 0.04 },
  bountyDown: { srcs: ["assets/audio/sfx/bounty-down.mp3"], tier: "effect", pitch: 0.04 },
  memoryUp: { srcs: ["assets/audio/sfx/memory-up.mp3"], tier: "effect" },
  memoryDown: { srcs: ["assets/audio/sfx/memory-down.mp3"], tier: "effect" },
  personalityChange: { srcs: ["assets/audio/sfx/personality-change.mp3"], tier: "effect" },
  // a SEAL sold: a soft ghostly breath under the coin sound
  sealSellGhost: { srcs: ["assets/audio/sfx/seal-sell-ghost.mp3"], tier: "effect" },
  // first-launch story (09-intro-story.js), synthesised placeholders like the rest of sfx/.
  // Satan's laugh reuses the seal-purchase laugh, slowed down. `rate`: fixed playback speed (below 1 = deeper)
  introBell: { srcs: ["assets/audio/intro/intro-bell.mp3"], tier: "stinger" },
  introPencil: {
    srcs: [1, 2, 3, 4, 5].map((n) => `assets/audio/intro/intro-pencil-${n}.mp3`),
    tier: "tick",
    trim: -8, // one per letter, so they pile up into a continuous scratch
    pitch: 0.12
  },
  introBoot: { srcs: ["assets/audio/intro/intro-boot.mp3"], tier: "stinger" },
  introEvil: { srcs: ["assets/audio/intro/intro-evil.mp3"], tier: "stinger" },
  introThunder: { srcs: ["assets/audio/intro/intro-thunder.mp3"], tier: "stinger" }, // Jesus' "SILENCE" ({THUNDER} in the lines)
  introLaugh: { srcs: [SEAL_PURCHASE_SFX_SRC], tier: "big", rate: 0.84 },
  introBurn: { srcs: ["assets/audio/intro/intro-burn.mp3"], tier: "accent" },
  // a fallen DAMNED's card burning away when a new DAMNED takes its seat (handOverSeat, 09-table-fx.js): the pact's burn, a little lower
  cardBurn: { srcs: ["assets/audio/intro/intro-burn.mp3"], tier: "accent", trim: -4 },
  menuJesusFlash: { srcs: ["assets/audio/sfx/critical-bell.mp3"], tier: "accent" },
  // the ΝΤΕΡΘ logo glitching in the menu (menuLogoGlitchBurst; the owner's file, Dec 12 2026), a background layer
  menuGlitch: { srcs: ["assets/audio/sfx/menu-glitch.mp3"], tier: "quiet", trim: -12, pitch: 0.06 }, // a quarter of the volume (owner, Dec 13 2026: -6, then "even lower")
  // SEAL collection: a SEAL unlocked for good; Satan opening the collection from the menu
  sealUnlock: { srcs: ["assets/audio/sfx/seal-slam.mp3"], tier: "item" },
  // KARMA: gained (a rising rush, a boom and a dark bell; synthesised placeholder), and something unlocked
  // with it in the Collection (the pact sound from the story)
  karmaGain: { srcs: ["assets/audio/sfx/karma-gain.mp3"], tier: "accent" },
  karmaUnlock: { srcs: ["assets/audio/intro/intro-evil.mp3"], tier: "stinger" },
  // the Faustian Codex (09-codex.js): turning a page is a scratch of the story's pencil; a new page burns in
  // (its toast); the book itself arrives with the pact sound (karmaUnlock)
  codexPage: { srcs: [1, 2, 3, 4, 5].map((n) => `assets/audio/intro/intro-pencil-${n}.mp3`), tier: "ui", pitch: 0.1 },
  codexNewPage: { srcs: ["assets/audio/intro/intro-burn.mp3"], tier: "accent" },
  menuSatanOpen: { srcs: [SEAL_PURCHASE_SFX_SRC], tier: "quiet", rate: 0.8 },
  // PvP (08-pvp.js): an ARTIFACT that failed to cast plays the error sound (freesound community, chosen
  // Dec 6 2026; as loud as a medium hit on the owner's ask, the hitMid level); the winner gets the pact
  // sound, deeper
  pvpFizzle: { srcs: ["assets/audio/sfx/artifact-fail.mp3"], tier: "accent", trim: 3, pitch: 0.04 },
  pvpWinner: { srcs: ["assets/audio/intro/intro-evil.mp3"], tier: "stinger", rate: 0.92, duck: 3000 }
};

// tiers -> volumes (see SFX_LEVELS at the top)
Object.values(ARTIFACT_SFX).forEach((config) => { config.volume = levelVolume(config.src, config.tier, config.trim); });
PENTAKILL_SFX.volume = levelVolume(PENTAKILL_SFX.src, PENTAKILL_SFX.tier, PENTAKILL_SFX.trim);
Object.values(GAME_SFX).forEach((config) => { config.volume = levelVolume(config.srcs, config.tier, config.trim); });
