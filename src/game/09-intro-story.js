/* ---------- First-launch story: Jesus' judgement, the tutorial table, Satan's pact ----------
   Plays the first time the game is opened (and again from the main menu by clicking Jesus).
   1. Black screen, silence. After INTRO_BLACK_MS the bell tolls and the judgement dialogue starts
      (Jesus on the left, the sinner on the right, one text box in the middle).
   2. The game boots with the Devil's Offerings, ARTIFACTS and SEAL slots blacked out and no music.
      Jesus stands at the table and explains it before the first guess (JESUS_GUIDE_LINES), writes in the
      guess that hits the TARGET, and comes back once when round 1's TARGET is revealed (JESUS_REVEAL_LINES).
   3. When round INTRO_PACT_ROUND is resolved, Satan stands on the right of the screen and his text box opens over
      the SEAL slots. After the pact the hidden parts burn back into place, the music starts and
      the run goes on as a normal, saved run.
   A small "skip" on each box (or Esc): in the judgement it boots the game, in the pact it seals it.
   Text: each box types letter by letter up to the next punctuation (. , ! ? and runs like ?? ...),
   a click/tap anywhere continues; after the last part of a box the next click replaces it.
   The first word of every line is who speaks, which sets the colour: jesus = yellow, you = white,
   satan = red.
   {SIN} draws the SIN icon; {THUNDER} plays the thunder clap the moment the text reaches it.
   Edit the lines freely; the chunks are worked out from the punctuation. */

const INTRO_SEEN_STORAGE_KEY = "dearthIntroSeenV1";
// set once Satan's first-win speech (SATAN_FIRST_VICTORY_LINES) has been seen to its end or skipped
const SATAN_FIRST_VICTORY_STORAGE_KEY = "dearthFirstVictorySeenV1";
const INTRO_BLACK_MS = 5000; // silence before the bell
const INTRO_LETTER_MS = 34; // typing speed
const INTRO_PACT_ROUND = 4; // Satan comes after this round's results (Jesus is at the table in round 1)
const INTRO_PACT_DELAY_MS = 1100; // pause after that round resolves before Satan speaks
const INTRO_BOOT_REVEAL_MS = 1250; // the boot sound's power chord: the game switches on here
const INTRO_BURN_MS = 1900; // offerings / ARTIFACTS / SEALS burning back into place

const INTRO_JUDGEMENT_LINES = [
  ["jesus", "You died on the 11th of November 2022 at 21:00 after choking on a billiard ball while intoxicated."],
  ["jesus", "You are going to HELL."],
  ["you", "Huh, what, no??"],
  ["you", "This can't be true, wait what do you even mean there is an afterlife?"],
  ["jesus", "There is, you are in it, it is over, only eternal damnation awaits you."],
  ["you", "Why?? No!! Who the hell even are you?"],
  ["jesus", "I am He, the One you know as Jesus."],
  ["you", "What do you mean, after all of this Christianity was just right, every other God was bullshit and I'll be judged by your specific values. That's stupid I want the other afterlives."],
  ["jesus", "There are no other afterlives you insolent fool. Only Heaven and Hell, and there are no other Gods but me. You had your chance to follow my truth, now you shall face my punishment."],
  ["you", "Hey hey I am sorry, I didn't mean it alright? Look I did make some mistakes, and I wasn't always the better person, but you can't forsake me like this!"],
  ["you", "I am sure I went to church like, at least 4 times! And during one Easter I even fasted!"],
  ["jesus", "SILENCE{THUNDER}. My word is final. And during the Easter of 2018 you fasted only because you had gotten food poisoning from eating ten day old pizza."],
  ["you", "Okay okay, but I can change. In middle school we learned that you always accept your children when they turn to you, prodigal son and all that. So please, just send me back and I promise I will do good this time."],
  ["you", "If I knew you were real I would be going to church every day, having faith and doubt not, voting conservative, being a good Samaritan, loving my neighbor, hating everyone different than me, honoring my father and my mother, trusting in the lord with all my heart, throwing rocks at heretics..."],
  ["you", "..."],
  ["you", "Jesus?"],
  ["you", "Hey please, talk to me!"],
  ["you", "Don't leave me hanging!"],
  ["you", "God answer me! Big man! Father! Big daddy!!!"],
  ["jesus", "Shut your sacrilegious fucking mouth. The next time you dare to insult me or whine before me I'll make you wish you've never been created."],
  ["you", "Please I am sorry, I get it, whatever you want almighty. I just truly believe that if you give me one last chance I'll make you proud, and hopefully not face eternal torture."],
  ["jesus", "So you want your second chance that bad?"],
  ["you", "OH PLEASE, I will do literally anything and everything!"],
  ["jesus", "Listen here worm, I'll grant you your chance."],
  ["you", "FUCK YEAH, ready to go home and be the best chr-"],
  ["jesus", "But you will have to earn it. Do you know how many ungrateful souls like you appear before me and beg like dogs to be forgiven? All of them. So be thankful for once you are even getting the chance to prove yourself before me."],
  ["jesus", "To go back all you have to do is defeat all other Damned in the game I've devised for all you heedless."],
  ["jesus", "You are all in the same situation and the only way out is to outsmart the others or be purged into the fires of the underworld."],
  ["jesus", "What you have to do is enter a number from 1 to 100, and be the closest to 0.8 of the average of all the guesses. Any deviation from the target will bring you closer to your doom."],
  ["jesus", "Be ready, the game is about to start."],
  ["you", "Alright that's great and all, but how many enemies do I have to defeat again?"]
];

// Jesus at the tutorial table, before the first guess. Third item: what the veil lights up while he says it
// (a key of INTRO_GUIDE_FOCUS); fourth "fill": he writes his guess into the guess box.
// {MOD} the modifier, {OTHERS} how many DAMNED sit at the table, {AVG} their average guess (he knows it),
// {GUESS} the guess that lands closest to the TARGET it makes, {TARGET} that TARGET.
const JESUS_GUIDE_LINES = [
  ["jesus", "You asked how many. ALL of them. Now sit down and listen, I will explain my game once and only once."],
  ["jesus", "These are the DAMNED, wretches just like you. Every round each of them guesses a number from 0 to 100, and so do you.", "table"],
  ["jesus", "This is your SOUL. When it is gone, so are you, and this time there will be no one left to beg.", "soul"],
  ["jesus", "When everyone has guessed, I take the average of all the guesses, multiply it by the MODIFIER and round it up. That is the TARGET.", "target"],
  ["jesus", "Every point between your guess and the TARGET is torn out of your SOUL. And whoever guessed worst at the table loses a tenth of their max SOUL on top.", "target"],
  ["jesus", "Now pay attention, because this is where every one of you fools fails. The MODIFIER. Right now it is {MOD}.", "modifier"],
  ["jesus", "If everyone guesses 50, the TARGET is 40. But the clever ones see that coming and guess 40, and then the TARGET is 32. Never guess what the others will guess. Guess what they will guess, times the MODIFIER.", "modifier"],
  ["jesus", "And it will not always be {MOD}. Look at it before every single guess.", "modifier"],
  ["jesus", "Hit the TARGET exactly and it is a CRITICAL. Every other soul at the table loses a tenth of their max SOUL. The closest thing to a miracle you will see down here.", "target"],
  ["jesus", "Now and then a DAMNED's guess is REVEALED before you choose. Use it.", "revealed"],
  ["jesus", "When a DAMNED runs out of SOUL it is gone, and a fresh one takes its seat. I count the fallen here.", "kos"],
  ["jesus", "Now, your first guess. I already know what they will say, I am omniscient. The other {OTHERS} will average {AVG}.", "table"],
  ["jesus", "Count your own guess in and the TARGET lands on {TARGET}. So you guess {GUESS}. I have written it in for you, press GUESS. And do not get used to it.", "guess", "fill"]
];

// Jesus again when round 1's TARGET is revealed. {DIST} how far your guess was, {GUESS} the one he gave you
const JESUS_REVEAL_LINES = {
  sum: "There is the TARGET. The Calc line beside it shows how it came about, every round.",
  critical: "Exactly on it. A CRITICAL. When you press READY, every other soul at the table pays a tenth of their max SOUL for it. You are welcome.",
  close: "Off by {DIST}. Nobody could get closer this round, not even with my help. Count your blessings, you have few.",
  missed: "You missed it by {DIST}. I gave you {GUESS} and you thought you knew better. Every one of those points comes out of your SOUL.",
  missedAlone: "You missed it by {DIST}. Every one of those points comes out of your SOUL.",
  ready: "Press READY and the damage lands. Then the next round begins, and I will not be there to hold your hand."
};

// third item: what happens on the click after the line ("evil": the pact sound before the next line).
// The last line leads straight into the burn-in and his lesson; the DEAL button is not in the story (Satan names
// it when the player beats a BOSS for the first time, SATAN_DEAL_INTRO_LINES)
const INTRO_PACT_LINES = [
  ["satan", "Looking kinda rough there guy, a few more of these and you'll be going down below where the sun don't shine no more."],
  ["you", "Who in the lord's name are you. I am a Christian now, fighting for my right to be a good little Jesus child. Are you one of the players?"],
  ["satan", "Hey hey no reason to bring the big guy's name in here. I am here to help you. Think of me as your only chance of actually doing anything meaningful in this here place."],
  ["satan", "Our goals happen to align this fine time. You want all the other wretches to be eliminated and I want more meat for the grinder, the faster the better!"],
  ["satan", "So listen here, I got you a little offer. I will give you a little bit of an edge against all the other sinners here, and in exchange I want their SIN{SIN}. The more decadent they were the more valuable they are."],
  ["you", "Wait a second, red eyes, twisting horns, pointy tail! You're Satan! No way I am trusting you after what the holy trio said to me. He was angry enough before, if he finds out I've been dealing with the devil it's over for me."],
  ["satan", "No need to get defensive here you little flesh puppet! Me and Jesus are cool, I am sure he will turn the other cheek. It's not like he even cares what happens in here..."],
  ["you", "Wait what do you mean?"],
  ["satan", "Anyways, if you would like to be torn away slowly from your mistakes in this \"game\", while toiling over all the immoral acts you happily committed while alive and kicking, you are free to do so. I'll find some other scum in here soon enough."],
  ["you", "No no, wait please! I need to get back. What's the deal?"],
  ["satan", "Okay listen here and listen well. You eliminate the other sinners and in exchange I'll give you the strength of my demons in the form of their SEALS. They will help you passively and the better you do the stronger you become."],
  ["satan", "Also I humbly accept rituals to my name, so I would recommend using occult ARTIFACTS right after all the guesses have been revealed, whenever need be."],
  ["you", "Okay I get it, so I get the demons' power, I use the artifacts and after I defeat some other souls I go free, right?"],
  ["satan", "Yea yea definitely, or whatever the other guy promised you."],
  ["you", "Okay okay, I accept. Anything to get me out of this mess.", "evil"],
  ["satan", "Great. Let me show you around the place, I despise wasted potential."]
];

// Satan's lesson, right after the pact has burnt the offerings, ARTIFACTS and SEALS into place (and the music
// has started). Same scene as Jesus at the table (third item: what lights up, keys in INTRO_GUIDE_FOCUS); he
// laughs and goes.
const SATAN_LESSON_LINES = [
  ["satan", "My Devil's Offerings. You spend your SIN{SIN} here, on SEALS and ARTIFACTS. Fresh stock every round.", "shop"],
  ["satan", "And where does SIN{SIN} come from? The dead. Every DAMNED carries a BOUNTY, that little number in the corner. When one falls, its BOUNTY is yours.", "bounty"],
  ["satan", "SEALS hold the power of my demons. Put one in a slot and it works on its own, every round, you don't have to lift a finger. Hover over one to read what it does.", "seals"],
  ["satan", "You start with 3 slots, if I deem your performance worthy more will open, up to 6. Buy a SEAL you already own and it turns ELITE, stronger every time.", "seals"],
  ["satan", "Changed your mind? Sell a SEAL and I'll give you back half of what you paid. I'm generous like that.", "seals"],
  ["satan", "ARTIFACTS are the rituals. You can carry 5 of them and they do nothing until you use them. Once the guesses are revealed and before you press READY, you get to use 2 a round.", "artifacts"],
  ["satan", "Some want a victim: use it, then click the DAMNED you want it on. Once a ritual is done, the ARTIFACT is gone.", "artifacts"],
  ["satan", "Don't like what's on offer? Reroll it. A little SIN{SIN} the first time, a little more each time after that, until the next round.", "reroll"],
  ["satan", "That's probably a lot of information to get through your mortal skull right now, but do not worry dear, you'll figure it out as you go. It's only your SOUL that's at stake!"],
  ["satan", "Oh, and one last thing, I'd recommend you beware. You are not the first I've given this opportunity to. There's give or take about 8 others like you that have been playing this game for quite some time."],
  ["satan", "Wishing you all the best, and I'll be seeing you soon enough..."]
];

// the first BOSS a player ever beats: Satan names the DEAL button, laughs and goes, and it burns in
// (it stays for every run from then on: satanDealUnlocked, 09-satan-pact.js)
const SATAN_DEAL_INTRO_LINES = [
  ["satan", "Look at you my little heathen, you managed to eliminate one of my special sinners. Maybe you are worth my time after all. If you need me for anything, and I mean you really need me for anything, just hit the big shiny button that says DEAL. But I am a busy man, so I'm only gonna come once, and be sure it's gonna cost ya."],
  ["satan", "Farewell for now, and be sure I'll be keeping a close eye on you my dear flesh puppet..."]
];

// the first time a player aims a PERSONALITY change at a BOSS (the Vial of Blood's second pick): Satan explains that
// BOSSES guess by logic, so only STUBBORN takes on them. Once per player (SATAN_BOSS_PERSONALITY_STORAGE_KEY); the owner's wording.
const SATAN_BOSS_PERSONALITY_LINES = [
  ["satan", "Look at you there my accursed pawn. I see you are trying to play with a boss's personality."],
  ["satan", "Keep this in mind you little rapscallion, my special sinners aren't like your average run of the mill DAMNED. They always guess using logic and experience rather than emotional predisposition, so they are unaffected by your sly tricks. However they are all proud scum, and are indeed susceptible to becoming STUBBORN."],
  ["satan", "Use that knowledge as you please, I won't be repeating it again. You now go be a good little sinner and get back to work, so long..."]
];

// the first time a player ever wins the main game (once per player, like the story; then SATAN_VICTORY_LINES)
const SATAN_FIRST_VICTORY_LINES = [
  ["satan", "Well well well, colour me surprised, some congratulations are indeed in order. You actually defeated all my other special little sinners. While sending a hell of a lot of Damned to my boiling cauldrons as well, how kind of you."],
  ["satan", "You did so well that all my demons got so excited watching you torture and condemn the other souls, that they decided they wanted to play as well!"],
  ["satan", "I hope you didn't think this was actually the end, did you? Remember the rules, you have to defeat ALL other Damned, and if my eyes don't deceive me I can definitely see many more left, ain't that right?"],
  ["satan", "But it's not all doom and gloom my beloved minion. Me and my unholy buddies had so much fun watching you squirm and condemn the other sods, we decided to start betting on results of the games! Isn't that wonderful, all your hard work paid off and now I can finally open my very own casino, right here in purgatory!"],
  ["satan", "Don't get your hopes too high up now tho buddy. It's not like you or any of the other vermin will get to play with the big boys. But you, and all other DAMNED to whom I share my gifts will play a very important role. You see, the Devil don't lose, so every round I shall be asking for little favors from you lot, to skew the odds and win big against the other demons!"],
  ["satan", "However I respect and admire good work and dedication, so in all my gratitude I will allow you, my mortal minions to use the FAVOR you earn on one of my sweet sweet slot machines! So please, keep the SIN flowing and the sinners screaming, and maybe we shall meet again."],
  ["satan", "Hell is right around the corner my dearest little flesh puppet..."]
];

// after the 8th unique BOSS falls (the main game is won), Satan comes back the same way as in the pact;
// every win after the first one
const SATAN_VICTORY_LINES = [
  ["satan", "Well well well, colour me surprised, some congratulations are indeed in order. You actually defeated all my other special little sinners. While sending a hell of a lot of Damned to my boiling cauldrons as well, how kind of you."],
  ["satan", "You did so well that all my demons got so excited watching you torture and condemn the other souls, that they decided they wanted to play as well!"],
  ["satan", "I hope you didn't think this was actually the end, did you? Remember the rules, you have to defeat ALL other Damned, and if my eyes don't deceive me I can definitely see many more left, ain't that right? So please, keep the SIN flowing and the sinners screaming, and maybe we shall meet again."],
  ["satan", "Hell is right around the corner my dearest little flesh puppet..."]
];

// the 72 Goetic demons have fallen (or SKIP in the demon stage): Jesus and Satan have their say right
// before Final Judgment. Jesus stands where Satan stands in his scenes; on your line you stand there
// (as in the story's judgement) and neither of them does.
const FINAL_JUDGEMENT_LINES = [
  ["jesus", "Enough games. You really are a troublesome wretch."],
  ["satan", "You either are beyond persistent or cheated. Either way you are an enormous virgin!"],
  ["jesus", "There was no chance I was ever going to let you come back, it was clear from the start. Yet you came all this way, I really wonder why."],
  ["satan", "I am telling you, no way this vermin sat through and outmanoeuvred all my demons. He clearly edited the game data or found some other exploit. He is probably just reading this in the game files the sore loser!"],
  ["jesus", "Regardless, this display of defiance can't go any longer. I am stepping in to end you sinner."],
  ["satan", "You know what cowboy, you have gotten way too big for your boots and it's high time you started payin'. Furcas hold my beer."],
  ["jesus", "Lucifer you miserable fucker, I hope you understand this whole situation is your fault."],
  ["satan", "Hey hey hey we can talk about the dos and don'ts and whens and hows and whys and such later. This moron here has booked himself a first class ticket to the deepest pit of Tartarus, it's a shame to keep them waiting."],
  ["you", "Fuck you both."]
];

// the player ends a round holding SATAN_TIGHTWAD_SIN or more: Satan offers to take it all (YES / NO at the end)
const SATAN_TIGHTWAD_LINES = [
  ["satan", "Wow, we got a tightwad here don't we? I thought we had an understanding about how things work out here you little bitch."],
  ["satan", "Well, you are not yet in my domain, so I can't -technically- force you to hold your end, but my taxation system will soon become unbearable for you. I'm sure that you will last as long as the next damned without my help."],
  ["satan", "But if by chance you came to your senses, I can help you unload the burden of this huge load of SIN{SIN} that would send you to my deepest dungeon."],
  ["satan", "The offer is simple: Give it all to me NOW, and I will forgive you. What say you, flesh puppet?"]
];

// the second time (and after) in the same run
const SATAN_TIGHTWAD_AGAIN_LINES = [["satan", "I won't say it again, make the right choice flesh puppet..."]];

const INTRO_SPEAKERS = ["jesus", "you", "satan"];

// phase: off | black | judgement | booting | tutorial | pact | reveal | victory(-leave) | tightwad(-leave)
//        | deal(-leave) | finale(-leave) (Jesus and Satan before Final Judgment) | dealintro(-leave) (the first BOSS)
//        | bosspersonality(-leave) (the first PERSONALITY change aimed at a BOSS)
const introState = {
  phase: "off",
  timers: [],
  typeTimer: null,
  layer: null,
  box: null,
  lines: null,
  lineIndex: -1,
  glyphs: [],
  ends: [],
  chunk: 0,
  shown: 0,
  typing: false,
  waiting: false,
  pactTimer: null,
  musicFreed: false, // the burn-in after the pact starts the music, under Satan's lesson
  keyBound: false,
  finaleFromSkip: false
};

/* ---- flags used by the rest of the game ---- */
function shouldPlayIntroOnLaunch() {
  try {
    return window.localStorage?.getItem(INTRO_SEEN_STORAGE_KEY) !== "1";
  } catch (error) {
    return false;
  }
}

function markIntroSeen() {
  try {
    window.localStorage?.setItem(INTRO_SEEN_STORAGE_KEY, "1");
  } catch (error) {}
}

// Satan's first-win speech plays until it has been seen once (to its end or skipped)
function satanFirstVictoryPending() {
  try {
    return window.localStorage?.getItem(SATAN_FIRST_VICTORY_STORAGE_KEY) !== "1";
  } catch (error) {
    return false;
  }
}

function markSatanFirstVictorySeen() {
  try {
    window.localStorage?.setItem(SATAN_FIRST_VICTORY_STORAGE_KEY, "1");
    // leaving the first-win speech opens the slot machine and the missions (09-slot-missions.js)
    if (typeof unlockSlotMachine === "function") unlockSlotMachine();
  } catch (error) {}
}

function satanVictoryLines() {
  return satanFirstVictoryPending() ? SATAN_FIRST_VICTORY_LINES : SATAN_VICTORY_LINES;
}

function introActive() {
  return introState.phase !== "off";
}

function introHoldsMusic() {
  return introActive() && !introState.musicFreed;
}

function introBlocksRunSave() {
  return ["black", "judgement", "booting", "tutorial", "guide-wait", "guide", "guide-leave", "pact"].includes(introState.phase);
}

function introCapturesInput() {
  return ["black", "judgement", "booting", "guide-wait", "guide", "guide-leave", "pact", "victory", "tightwad", "deal", "finale", "dealintro", "bosspersonality"].includes(introState.phase);
}

// the tutorial table cannot kill you before Satan has had his say
function introPlayerHpFloor() {
  return ["tutorial", "guide-wait", "guide", "guide-leave", "pact"].includes(introState.phase) ? 1 : 0;
}

// leaving the run (menu, PvP) during the story ends the story
function introGuardMode() {
  if (["tutorial", "guide-wait", "guide", "guide-leave", "pact", "reveal", "victory", "victory-leave", "tightwad", "tightwad-leave", "deal", "deal-leave", "finale", "finale-leave", "dealintro", "dealintro-leave", "bosspersonality", "bosspersonality-leave"].includes(introState.phase) && state.mode !== "arcade") introAbort();
}

/* ---- timers & teardown ---- */
function introLater(fn, ms) {
  const id = setTimeout(() => {
    introState.timers = introState.timers.filter((timer) => timer !== id);
    fn();
  }, ms);
  introState.timers.push(id);
  return id;
}

function introClearTimers() {
  introState.timers.forEach(clearTimeout);
  introState.timers = [];
  clearInterval(introState.typeTimer);
  introState.typeTimer = null;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
}

function introRemoveLayers() {
  document.querySelectorAll(".intro-layer, .intro-pact-layer, .intro-guide-layer, .intro-burn-canvas, .menu-jesus-flash").forEach((node) => node.remove());
  document.body.classList.remove("intro-tutorial", "intro-crt-on", "intro-running");
  introState.layer = null;
  introState.box = null;
}

function introAbort() {
  if (!introActive()) return;
  introClearTimers();
  introRemoveLayers();
  introState.phase = "off";
  introState.musicFreed = false;
  markIntroSeen();
  playSoundtrack();
}

/* ---- sound ---- */
// plays a GAME_SFX sound and reports whether the browser let it play (autoplay rules)
function introPlaySfx(key) {
  const config = GAME_SFX[key];
  const pool = ensureGameSfx(key);
  if (!config || !pool.length || state.sound.muted) return Promise.resolve(true);
  try {
    const instance = pool[Math.floor(Math.random() * pool.length)].cloneNode(true);
    instance.volume = sfxVolume(config.volume ?? 0.4);
    if (config.rate || config.pitch) {
      instance.preservesPitch = false;
      instance.playbackRate = (config.rate || 1) * (1 + (Math.random() * 2 - 1) * (config.pitch || 0));
    }
    activeOneShotSfxInstances.add(instance);
    const cleanup = () => activeOneShotSfxInstances.delete(instance);
    instance.addEventListener("ended", cleanup, { once: true });
    const attempt = instance.play();
    if (!attempt || typeof attempt.then !== "function") return Promise.resolve(true);
    return attempt.then(() => true).catch((error) => {
      cleanup();
      return !(error && error.name === "NotAllowedError");
    });
  } catch (error) {
    return Promise.resolve(true);
  }
}

// pencil scratch on every letter: Web Audio when it can (no lag at typing speed), plain audio otherwise
const introPencil = { ctx: null, buffers: null, loading: false };

function introLoadPencil() {
  if (introPencil.loading || introPencil.buffers) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || typeof fetch !== "function" || location.protocol === "file:") return;
  introPencil.loading = true;
  try {
    introPencil.ctx = new AudioCtx();
  } catch (error) {
    return;
  }
  Promise.all(
    GAME_SFX.introPencil.srcs.map((src) =>
      fetch(src)
        .then((response) => response.arrayBuffer())
        .then((data) => new Promise((resolve, reject) => introPencil.ctx.decodeAudioData(data, resolve, reject)))
    )
  )
    .then((buffers) => {
      introPencil.buffers = buffers;
    })
    .catch(() => {});
}

function introWakePencil() {
  if (introPencil.ctx && introPencil.ctx.state === "suspended") introPencil.ctx.resume().catch(() => {});
}

function introPencilTick() {
  if (state.sound.muted) return;
  const { ctx, buffers } = introPencil;
  if (ctx && buffers && ctx.state === "running") {
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffers[Math.floor(Math.random() * buffers.length)];
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * (GAME_SFX.introPencil.pitch || 0);
      const gain = ctx.createGain();
      gain.gain.value = sfxVolume(GAME_SFX.introPencil.volume ?? 0.1);
      source.connect(gain).connect(ctx.destination);
      source.start();
      return;
    } catch (error) {}
  }
  playGameSfx("introPencil");
}

/* ---- text: glyphs and punctuation chunks ---- */
// marks that are not letters: {SIN} is drawn as the icon, the sound marks play when the typing reaches them
const INTRO_SOUND_MARKS = { "{THUNDER}": "introThunder" };
const INTRO_MARKS = ["{SIN}", ...Object.keys(INTRO_SOUND_MARKS)];

function introGlyphs(text) {
  const glyphs = [];
  for (let i = 0; i < text.length; i += 1) {
    const mark = INTRO_MARKS.find((candidate) => text.startsWith(candidate, i));
    if (mark) {
      glyphs.push(mark);
      i += mark.length - 1;
    } else {
      glyphs.push(text[i]);
    }
  }
  return glyphs;
}

// plays the sound marks typed between two points (also when a click finishes the part at once)
function introPlaySoundMarks(from, to) {
  introState.glyphs.slice(from, to).forEach((glyph) => {
    if (INTRO_SOUND_MARKS[glyph]) introPlaySfx(INTRO_SOUND_MARKS[glyph]);
  });
}

// Chinese ends its parts with its own full-width marks
const INTRO_PUNCTUATION = new Set([".", ",", "!", "?", "。", "，", "！", "？"]);

// a chunk ends after a run of . , ! ? (so "??", "!!" and "..." stay together); not inside numbers like 0.8
function introChunkEnds(glyphs) {
  const ends = [];
  for (let i = 0; i < glyphs.length; i += 1) {
    if (!INTRO_PUNCTUATION.has(glyphs[i])) continue;
    const next = glyphs[i + 1];
    if (next !== undefined && INTRO_PUNCTUATION.has(next)) continue;
    if (next !== undefined && /[0-9]/.test(next)) continue;
    let end = i + 1;
    if (next === "\"" || next === "'") end += 1; // keep a closing quote with its punctuation
    if (end < glyphs.length) ends.push(end);
  }
  ends.push(glyphs.length);
  return ends.filter((end, index) => index === 0 || end > ends[index - 1]);
}

function introGlyphHtml(glyph) {
  if (INTRO_SOUND_MARKS[glyph]) return "";
  return glyph === "{SIN}" ? SIN_MARK : escapeHtml(glyph);
}

function introDrawText() {
  const text = introState.box?.querySelector(".intro-text");
  if (!text) return;
  const { glyphs, shown } = introState;
  const ink = glyphs.slice(0, Math.max(0, shown - 1)).map(introGlyphHtml).join("");
  const fresh = shown > 0 ? `<span class="intro-fresh">${introGlyphHtml(glyphs[shown - 1])}</span>` : "";
  const ghost = glyphs.slice(shown).map(introGlyphHtml).join("");
  text.innerHTML = `${ink}${fresh}<span class="intro-ghost">${ghost}</span>`;
}

// shrink the font until the whole box text fits (the ghost keeps the full text in the layout)
function introFitText() {
  const box = introState.box;
  const text = box?.querySelector(".intro-text");
  if (!text) return;
  text.style.removeProperty("font-size");
  const max = parseFloat(getComputedStyle(text).fontSize) || 24;
  let size = max;
  // "important": the stylesheet sets the box font size with !important, which a plain inline size cannot beat
  while (size > 9 && text.scrollHeight > text.clientHeight + 1) {
    size -= 1;
    text.style.setProperty("font-size", `${size}px`, "important");
  }
}

function introSetWaiting(waiting) {
  introState.waiting = waiting;
  introState.box?.classList.toggle("intro-waiting", waiting);
}

function introShowLine(index) {
  const [speaker, englishText] = introState.lines[index];
  // the line in the player's language (a translation keeps the sound marks of INTRO_MARKS where they belong)
  const text = t(englishText);
  introState.lineIndex = index;
  introState.glyphs = introGlyphs(text);
  introState.ends = introChunkEnds(introState.glyphs);
  introState.chunk = 0;
  introState.shown = 0;
  const box = introState.box;
  box.classList.remove(...INTRO_SPEAKERS.map((name) => `intro-says-${name}`), "intro-box-hush");
  box.classList.add(`intro-says-${speaker}`);
  if (introState.layer) introState.layer.dataset.speaker = speaker;
  if (introState.phase === "guide") introGuideShowFocus(introState.lines[index]);
  introDrawText();
  // the box is sized to the new line once it is in the layout
  if (introState.phase === "guide") introGuidePlace();
  introFitText();
  introTypeTo(introState.ends[0]);
}

// a part of a line has finished typing; Satan's offer asks YES / NO as soon as its last part is down
function introPartTyped() {
  introSetWaiting(true);
  const lastLine = introState.lineIndex === introState.lines.length - 1;
  const lastPart = introState.chunk === introState.ends.length - 1;
  if (introState.phase === "tightwad" && lastLine && lastPart) satanTightwadAsk();
  // Satan's Pact: the box to type in, or YES / NO (09-satan-pact.js)
  if (introState.phase === "deal" && lastLine && lastPart) satanDealAfterTalk();
}

function introTypeTo(end) {
  clearInterval(introState.typeTimer);
  introSetWaiting(false);
  introState.typing = true;
  const step = () => {
    if (introState.shown >= end) {
      clearInterval(introState.typeTimer);
      introState.typeTimer = null;
      introState.typing = false;
      introPartTyped();
      return;
    }
    introState.shown += 1;
    const glyph = introState.glyphs[introState.shown - 1];
    // spaces are skipped over at once and make no sound
    while (introState.shown < end && /\s/.test(glyph) && /\s/.test(introState.glyphs[introState.shown])) introState.shown += 1;
    if (INTRO_SOUND_MARKS[glyph]) introPlaySoundMarks(introState.shown - 1, introState.shown);
    else if (!/\s/.test(glyph)) introPencilTick();
    introDrawText();
  };
  step();
  introState.typeTimer = setInterval(step, INTRO_LETTER_MS);
}

// click / tap / Enter / Space
function introAdvance() {
  if (!["judgement", "guide", "pact", "victory", "tightwad", "deal", "finale", "dealintro", "bosspersonality"].includes(introState.phase) || !introState.box) return;
  if (introState.box.classList.contains("intro-choosing")) return; // only YES / NO answer now
  introWakePencil();
  if (introState.typing) {
    // finish the current part at once
    introPlaySoundMarks(introState.shown, introState.ends[introState.chunk]);
    introState.shown = introState.ends[introState.chunk];
    clearInterval(introState.typeTimer);
    introState.typeTimer = null;
    introState.typing = false;
    introDrawText();
    introPartTyped();
    return;
  }
  if (!introState.waiting) return;
  if (introState.chunk < introState.ends.length - 1) {
    introState.chunk += 1;
    introTypeTo(introState.ends[introState.chunk]);
    return;
  }
  const after = introState.lines[introState.lineIndex][2];
  const next = introState.lineIndex + 1;
  if (after === "evil") {
    introPactEvil(next);
    return;
  }
  if (next < introState.lines.length) {
    introShowLine(next);
    return;
  }
  if (introState.phase === "judgement") introBootGame();
  else if (introState.phase === "guide") introGuideLeave();
  else if (introState.phase === "victory") satanVictoryLeave();
  else if (introState.phase === "finale") judgementTalkLeave();
  else if (introState.phase === "tightwad") satanTightwadAsk();
  else if (introState.phase === "deal") satanDealEndOfLines();
  else if (introState.phase === "dealintro") satanDealIntroLeave();
  else if (introState.phase === "bosspersonality") satanBossPersonalityLeave();
  else introSealPact();
}

function introBindKeys() {
  if (introState.keyBound) return;
  introState.keyBound = true;
  window.addEventListener("resize", () => {
    if (["pact", "victory", "tightwad", "deal", "finale", "dealintro", "bosspersonality"].includes(introState.phase)) introPlacePactBox();
    else if (introState.phase === "guide") introGuidePlace();
    else if (introState.phase === "judgement") introFitText();
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (!introCapturesInput()) return;
      // Satan's Pact: typing in his box is typing (its own Enter / Esc)
      if (introState.phase === "deal" && event.target?.closest?.(".pact-ask")) return;
      if (introState.phase === "deal" && introState.box?.classList.contains("intro-choosing") && /^[yn]$/i.test(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        satanDealChoose(event.key.toLowerCase() === "y");
        return;
      }
      // Satan's offer: Y / N answer it
      if (introState.phase === "tightwad" && introState.box?.classList.contains("intro-choosing") && /^[yn]$/i.test(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        satanTightwadChoose(event.key.toLowerCase() === "y");
        return;
      }
      if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        event.stopPropagation();
        if (introState.phase === "black" && introState.layer?.classList.contains("intro-needs-tap")) introState.layer.click();
        else introAdvance();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        introSkip();
      } else if (event.key === "Tab") {
        event.preventDefault();
      }
    },
    true
  );
}

function introBoxHtml(kind) {
  return `
    <div class="intro-box intro-box-${kind}" role="dialog" aria-live="polite">
      <div class="intro-text"></div>
      <span class="intro-next" aria-hidden="true"></span>
      <button class="intro-skip" type="button" aria-label="${t("Skip the conversation")}">${t("skip")}</button>
    </div>`;
}

function introBindSkip(layer) {
  const skip = layer.querySelector(".intro-skip");
  if (!skip) return;
  // its own click: it must not also advance the text underneath
  skip.addEventListener("click", (event) => {
    event.stopPropagation();
    skip.blur();
    introSkip();
  });
}

// judgement: straight to the game (Satan still comes after round INTRO_PACT_ROUND); Jesus at the table: he leaves and
// does not come back at the reveal; pact: straight to its end; Satan's offer: straight to its YES / NO
function introSkip() {
  if (introState.phase === "judgement") {
    introClearTimers();
    introState.typing = false;
    introBootGame();
  } else if (introState.phase === "guide-wait") {
    introClearTimers();
    introState.guideSkipped = true;
    introState.phase = "tutorial";
  } else if (introState.phase === "guide") {
    introClearTimers();
    introState.typing = false;
    introState.guideSkipped = true;
    introState.guideFill = null;
    introGuideLeave();
  } else if (introState.phase === "pact") {
    introClearTimers();
    introState.typing = false;
    introState.box?.classList.remove("intro-box-pulse");
    introSealPact();
  } else if (introState.phase === "victory") {
    introClearTimers();
    introState.typing = false;
    satanVictoryLeave();
  } else if (introState.phase === "finale") {
    introClearTimers();
    introState.typing = false;
    judgementTalkLeave();
  } else if (introState.phase === "tightwad") {
    // the offer cannot be skipped, only its talk: straight to YES / NO
    introClearTimers();
    introState.typing = false;
    satanTightwadSkipToChoice();
  } else if (introState.phase === "deal") {
    introClearTimers();
    introState.typing = false;
    satanDealSkip();
  } else if (introState.phase === "dealintro") {
    introClearTimers();
    introState.typing = false;
    satanDealIntroLeave();
  } else if (introState.phase === "bosspersonality") {
    introClearTimers();
    introState.typing = false;
    satanBossPersonalityLeave();
  }
}

/* ---- 1. judgement ---- */
function startIntroSequence(options = {}) {
  introClearTimers();
  introRemoveLayers();
  introBindKeys();
  introLoadPencil();
  if (soundtrackAudio) pauseAudioElement(soundtrackAudio);
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  state.mobileOfferingsOpen = false;
  introState.phase = "black";
  introState.musicFreed = false;
  introState.guideSkipped = false;
  introState.guideRevealDone = false;
  introState.guideForecast = null;
  introState.guideFill = null;
  introState.lines = INTRO_JUDGEMENT_LINES;
  introState.lineIndex = -1;
  ensureGameSfx("introThunder");
  const layer = document.createElement("div");
  layer.className = "intro-layer";
  layer.innerHTML = `
    <img class="intro-portrait intro-portrait-jesus" src="assets/ui/intro/intro-jesus-yellow.webp" alt="" draggable="false" />
    <img class="intro-portrait intro-portrait-sinner" src="assets/ui/intro/intro-sinner.webp" alt="" draggable="false" />
    ${introBoxHtml("judgement")}
    <div class="intro-tap-hint" aria-hidden="true">${"ontouchstart" in window ? "tap" : "click"}</div>`;
  layer.addEventListener("click", () => {
    if (layer.classList.contains("intro-needs-tap")) {
      layer.classList.remove("intro-needs-tap");
      introWakePencil();
      introPlaySfx("introBell");
      introBeginJudgement();
      return;
    }
    introAdvance();
  });
  if (options.fromMenu) layer.classList.add("intro-from-flash");
  introBindSkip(layer);
  document.body.appendChild(layer);
  document.body.classList.add("intro-running");
  introState.layer = layer;
  introState.box = layer.querySelector(".intro-box");
  introLater(introRingBell, INTRO_BLACK_MS);
}

function introRingBell() {
  if (introState.phase !== "black") return;
  introPlaySfx("introBell").then((played) => {
    if (introState.phase !== "black") return;
    // the browser kept the page silent: wait for one click so the bell is heard
    if (!played) introState.layer.classList.add("intro-needs-tap");
    else introBeginJudgement();
  });
}

function introBeginJudgement() {
  introState.phase = "judgement";
  introState.layer.classList.add("intro-lit");
  introShowLine(0);
}

/* ---- 2. the tutorial table ---- */
function introBootGame() {
  introState.phase = "booting";
  introSetWaiting(false);
  introState.layer.classList.add("intro-shutting");
  introPlaySfx("introBoot");
  introLater(() => {
    introState.phase = "tutorial";
    document.body.classList.add("intro-tutorial", "intro-crt-on");
    startGame({ intro: true });
    introState.layer?.remove();
    introState.layer = null;
    introState.box = null;
    introLater(() => document.body.classList.remove("intro-crt-on"), 1100);
    jesusGuideBegin();
  }, INTRO_BOOT_REVEAL_MS);
}

function introPactReady() {
  return (
    introState.phase === "tutorial" &&
    state.mode === "arcade" &&
    state.round >= INTRO_PACT_ROUND &&
    state.stage === "summary" &&
    !state.pauseOpen &&
    !roundRevealAnimationActive() &&
    !(activeMoment && activeMoment.until > performance.now())
  );
}

function introAfterRender() {
  if (["pact", "victory", "tightwad", "deal", "finale", "dealintro", "bosspersonality"].includes(introState.phase)) introPlacePactBox();
  jesusGuideAfterRender();
  satanDealIntroAfterRender();
  satanBossPersonalityAfterRender();
  satanVictoryAfterRender();
  judgementTalkAfterRender();
  satanTightwadAfterRender();
  if (introState.phase !== "tutorial" || introState.pactTimer) return;
  if (state.round >= INTRO_PACT_ROUND && state.stage === "summary") {
    const check = () => {
      introState.pactTimer = null;
      if (introState.phase !== "tutorial") return;
      if (introPactReady()) introStartPact();
      else if (state.mode === "arcade" && state.stage === "summary") introState.pactTimer = setTimeout(check, 400);
    };
    introState.pactTimer = setTimeout(check, INTRO_PACT_DELAY_MS);
  }
}

// Satan speaks after round INTRO_PACT_ROUND's results. If the player moves on before he does (Next Round within the
// short pause, easy after skipping Jesus), the round would advance and he would come a round late or
// never; so the results hold until the pact, and moving on brings him in at once.
function introHoldsSummary() {
  return introState.phase === "tutorial" && state.mode === "arcade" && state.round >= INTRO_PACT_ROUND && state.stage === "summary";
}

function introStartPactNow() {
  if (!introHoldsSummary() || roundRevealAnimationActive() || state.pauseOpen) return;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
  introStartPact();
}

/* ---- 2b. Jesus at the tutorial table ----
   A moment after the game switches on, Jesus stands on the right and explains the table line by line
   (JESUS_GUIDE_LINES). The veil around him has a hole that moves to what each line is about
   (INTRO_GUIDE_FOCUS); he fades back when that is behind him. His box sits over the hidden SEAL slots,
   or on a phone over the larger free band above or below the lit part. His last line writes in the guess
   that lands closest to the TARGET it makes (he knows what the DAMNED will say: their planned guesses).
   When round 1's TARGET is revealed he comes back once for the sum and READY (JESUS_REVEAL_LINES).
   Phases: guide-wait (input held until he walks in) > guide > guide-leave > tutorial.
   skip / Esc sends him away, and then he does not come back at the reveal. */
const JESUS_GUIDE_ENTER_MS = 1500; // after the game switches on
const JESUS_GUIDE_REVEAL_MS = 900; // after round 1's TARGET is revealed
const INTRO_GUIDE_LEAVE_MS = 900;
const INTRO_GUIDE_SATAN_LEAVE_MS = 1300; // his laugh
const INTRO_GUIDE_PHONE_MIN_HEIGHT = 88; // phones: the guide box never gets shorter than this

// the elements of the selectors that are on screen (a closed phone drawer or a hidden panel is not)
function introGuideVisible(selectors) {
  return selectors
    .flatMap((selector) => [...document.querySelectorAll(selector)])
    .filter((node) => {
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= window.innerWidth || rect.top >= window.innerHeight) return false;
      return getComputedStyle(node).visibility !== "hidden";
    });
}

// the first list with something on screen
function introGuideFirstVisible(...lists) {
  for (const selectors of lists) {
    const nodes = introGuideVisible(selectors);
    if (nodes.length) return nodes;
  }
  return [];
}

// what the veil lights up: selectors whose boxes are joined (only those on screen), or a function returning the elements
const INTRO_GUIDE_FOCUS = {
  table: [".bot-grid"],
  soul: [".topbar .health-wrap"],
  target: [".target-panel"],
  modifier: [".target-panel .target-modifier"],
  calc: [".target-panel .target-big", ".target-panel .target-calc-line"],
  kos: [".topbar .round-wrap"],
  guess: ["#guessInput", "#mainAction", ".mobile-numpad"],
  ready: ["#mainAction"],
  shop: () => introGuideFirstVisible([".side-panel .shop-panel"], ["#mobileOfferingsToggle"]),
  artifacts: () => introGuideFirstVisible([".side-panel .active-panel"], ["#mobileOfferingsToggle"]),
  reroll: () => introGuideFirstVisible([".side-panel .reroll-control"], ["#mobileOfferingsToggle"]),
  seals: [".passive-bar"],
  bounty: [".bot-card .bot-reward"],
  // the REVEALED DAMNED, or the whole table when none is
  revealed: () => {
    const cards = state.bots
      .filter((bot) => !bot.eliminated && bot.revealedByPassive)
      .map((bot) => document.querySelector(`.bot-card[data-bot-id="${CSS.escape(String(bot.id))}"]`))
      .filter(Boolean);
    return cards.length ? cards : [...document.querySelectorAll(".bot-grid")];
  }
};

function introGuideText(text, values) {
  return text.replace(/\{(MOD|OTHERS|AVG|GUESS|TARGET|DIST)\}/g, (mark, key) => (values[key] === undefined ? mark : String(values[key])));
}

// what he knows: the DAMNED's planned guesses give the TARGET for each guess you could make; he picks the
// one closest to the TARGET it makes (the same sum as recalculateTarget)
function jesusGuideForecast() {
  const round = state.roundState;
  if (!round) return null;
  const bots = state.bots.filter((bot) => !bot.eliminated && !round.removedBotIds?.has(bot.id) && Number.isFinite(bot.plannedGuess));
  if (!bots.length) return null;
  let total = 0;
  let weight = 0;
  bots.forEach((bot) => {
    const botWeight = botTargetWeight(bot);
    total += bot.plannedGuess * botWeight;
    weight += botWeight;
  });
  const average = total / weight;
  (round.extraAverageGuesses || []).forEach((entry) => {
    if (!Number.isFinite(entry.guess)) return;
    total += entry.guess;
    weight += 1;
  });
  const modifier = Number.isFinite(round.targetModifier) ? round.targetModifier : currentTargetModifier();
  const offset = Number.isFinite(round.targetOffset) ? round.targetOffset : 0;
  const playerWeight = 1 + wealthWeightBonus();
  let best = null;
  for (let guess = 0; guess <= playerGuessLimit(); guess += 1) {
    const target = Math.ceil(Math.min(200, ((total + guess * playerWeight) / (weight + playerWeight)) * modifier + offset));
    const miss = Math.abs(guess - target);
    if (!best || miss < best.miss) best = { guess, target, miss };
  }
  return { ...best, others: bots.length, average, modifier };
}

function jesusGuideBegin() {
  introState.phase = "guide-wait";
  introLater(() => {
    if (introState.phase !== "guide-wait") return;
    if (state.mode !== "arcade" || state.stage !== "guess" || state.round !== 1 || state.pauseOpen) {
      introState.phase = "tutorial";
      return;
    }
    const forecast = jesusGuideForecast();
    introState.guideForecast = forecast;
    const values = { MOD: formatModifier(forecast?.modifier ?? currentTargetModifier()) };
    if (forecast) Object.assign(values, { OTHERS: forecast.others, AVG: Math.round(forecast.average), GUESS: forecast.guess, TARGET: forecast.target });
    const lines = JESUS_GUIDE_LINES
      .filter(([, text]) => forecast || !/\{(AVG|GUESS)\}/.test(text))
      .map(([speaker, text, focus, action]) => [speaker, introGuideText(text, values), focus, action]);
    introPlaySfx("introBell");
    introGuideOpen(lines);
  }, JESUS_GUIDE_ENTER_MS);
}

function jesusRevealLines() {
  const round = state.roundState;
  const lines = [["jesus", JESUS_REVEAL_LINES.sum, "calc"]];
  const guess = round.playerEffectiveGuess;
  const dist = Math.abs(Math.ceil(guess) - Math.ceil(round.target));
  const forecast = introState.guideForecast;
  const missValues = { DIST: dist, GUESS: forecast?.guess };
  if (Number.isFinite(guess)) {
    if (dist === 0) lines.push(["jesus", JESUS_REVEAL_LINES.critical, "table"]);
    else if (forecast && guess === forecast.guess) lines.push(["jesus", introGuideText(JESUS_REVEAL_LINES.close, missValues), "guess"]);
    else if (forecast) lines.push(["jesus", introGuideText(JESUS_REVEAL_LINES.missed, missValues), "guess"]);
    else lines.push(["jesus", introGuideText(JESUS_REVEAL_LINES.missedAlone, missValues), "guess"]);
  }
  lines.push(["jesus", JESUS_REVEAL_LINES.ready, "ready"]);
  return lines;
}

// round 1's TARGET is up: he comes back once (not after a skip)
function jesusGuideAfterRender() {
  if (introState.phase === "guide") introGuidePlace();
  if (introState.phase !== "tutorial" || introState.guideRevealDone || introState.guideSkipped) return;
  if (state.mode !== "arcade" || state.round !== 1 || state.stage !== "active" || state.pauseOpen) return;
  if (!Number.isFinite(state.roundState?.target) || roundRevealAnimationActive() || guessRevealActive()) return;
  introState.guideRevealDone = true;
  introState.phase = "guide-wait";
  introLater(() => {
    if (introState.phase !== "guide-wait") return;
    if (state.mode !== "arcade" || state.round !== 1 || state.stage !== "active" || state.pauseOpen) {
      introState.phase = "tutorial";
      return;
    }
    introGuideOpen(jesusRevealLines());
  }, JESUS_GUIDE_REVEAL_MS);
}

// who: "jesus" (on the right, mirrored to face the table) or "satan"; onDone runs when he has gone
// (default: back to the tutorial table)
function introGuideOpen(lines, who = "jesus", onDone = null) {
  introBindKeys();
  introState.phase = "guide";
  introState.guideWho = who;
  introState.guideDone = onDone;
  introState.lines = lines;
  introState.guideFocus = null;
  introState.guideFill = null;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  document.querySelector("#floatingTooltip")?.classList.remove("visible");
  const layer = document.createElement("div");
  layer.className = `intro-guide-layer intro-guide-${who}`;
  // Jesus at the table looks as he does before Final Judgment: "Candlelight" (intro-jesus-yellow.webp), the same
  // size and glow, his box in the same yellow (.intro-guide-jesus in styles.css); the opening judgement keeps its own
  const figure =
    who === "satan"
      ? `<div class="intro-satan" aria-hidden="true"><img src="assets/ui/intro/intro-satan.webp" alt="" draggable="false" /></div>`
      : `<div class="intro-jesus" aria-hidden="true"><img src="assets/ui/intro/intro-jesus-yellow.webp" alt="" draggable="false" /></div>`;
  layer.innerHTML = `
    <div class="intro-guide-spot intro-guide-spot-none" aria-hidden="true"></div>
    ${figure}
    ${introBoxHtml("guide")}`;
  layer.addEventListener("click", introAdvance);
  introBindSkip(layer);
  document.body.appendChild(layer);
  introState.layer = layer;
  introState.box = layer.querySelector(".intro-box");
  introShowLine(0);
}

// called by introShowLine before the text is fitted
function introGuideShowFocus(line) {
  introState.guideFocus = line[2] || null;
  if (line[3] === "fill" && introState.guideForecast && state.stage === "guess") {
    introState.guideFill = introState.guideForecast.guess;
    setGuessInputValue(String(introState.guideFill));
  }
  introGuidePlace();
}

function introGuideFocusRect(key) {
  const focus = INTRO_GUIDE_FOCUS[key];
  if (!focus) return null;
  const nodes = typeof focus === "function" ? focus() : introGuideVisible(focus);
  const rects = nodes.map((node) => node.getBoundingClientRect()).filter((rect) => rect.width && rect.height);
  if (!rects.length) return null;
  const pad = 12;
  const left = Math.max(2, Math.min(...rects.map((rect) => rect.left)) - pad);
  const top = Math.max(2, Math.min(...rects.map((rect) => rect.top)) - pad);
  const right = Math.min(window.innerWidth - 2, Math.max(...rects.map((rect) => rect.right)) + pad);
  const bottom = Math.min(window.innerHeight - 2, Math.max(...rects.map((rect) => rect.bottom)) + pad);
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

function introGuideOverlap(a, b) {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

// over the hidden SEAL bar when it has room and is clear of the lit part (desktop);
// otherwise (phones) the larger free band above or below the lit part, on the left of him.
// Jesus's box is the size of his box before Final Judgment (the SEAL slots, introPactRect); Satan's is widened
// along the SEAL bar
function introGuideBoxRect(focus) {
  const slots = introPactRect();
  const bar = document.querySelector(".passive-bar")?.getBoundingClientRect();
  const widen = introState.guideWho === "satan" && slots && bar && bar.width;
  const base = widen ? { left: slots.left, top: slots.top, height: slots.height, width: Math.max(slots.width, Math.min(bar.right - slots.left - 10, 980)) } : slots;
  if (base && base.height >= 140 && (!focus || !introGuideOverlap(base, focus))) return base;
  const margin = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // clear of the iPhone's Dynamic Island and home indicator (the same insets the game keeps around #app)
  const safe = introSafeInsets();
  const left = Math.max(margin, safe.left + 3);
  const right = Math.max(margin, safe.right + 3);
  const bottom = Math.max(margin, safe.bottom + 3);
  const top = Math.max(margin, safe.top + 3);
  // about the size of the judgement's box; introGuidePlace shrinks it to the line it holds
  const width = Math.min(vw - left - right, Math.max(320, vw * 0.46));
  const above = focus ? focus.top - top - margin : 0;
  const below = focus ? vh - focus.bottom - bottom - margin : vh;
  const maxHeight = Math.min(180, vh * 0.46);
  const minHeight = Math.min(100, vh * 0.28);
  const height = clamp(Math.max(above, below), minHeight, maxHeight);
  const atBottom = below >= above;
  return { left, top: atBottom ? vh - bottom - height : top, width, height, fit: atBottom ? "bottom" : "top" };
}

// the screen edges the game keeps clear: #app's padding (on iPhone the safe-area insets, see styles.css)
function introSafeInsets() {
  const app = typeof document !== "undefined" ? document.querySelector("#app") : null;
  if (!app || typeof getComputedStyle !== "function") return { left: 0, right: 0, top: 0, bottom: 0 };
  const style = getComputedStyle(app);
  const px = (value) => parseFloat(value) || 0;
  return { left: px(style.paddingLeft), right: px(style.paddingRight), top: px(style.paddingTop), bottom: px(style.paddingBottom) };
}

// phones: the box only as tall as the line needs (the ghost keeps the whole line in the layout),
// kept against the edge it was placed at
function introGuideFitBox(box, rect) {
  const text = box.querySelector(".intro-text");
  if (!text) return rect;
  text.style.removeProperty("font-size");
  box.style.height = "auto";
  const style = getComputedStyle(box);
  const needed = text.scrollHeight + (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0) + 4;
  const height = clamp(Math.ceil(needed), Math.min(INTRO_GUIDE_PHONE_MIN_HEIGHT, rect.height), rect.height);
  const top = rect.fit === "bottom" ? rect.top + rect.height - height : rect.top;
  return { ...rect, top, height };
}

function introGuidePlace() {
  const layer = introState.layer;
  const box = introState.box;
  if (!layer || !box || !box.classList.contains("intro-box-guide")) return;
  const focus = introGuideFocusRect(introState.guideFocus);
  const spot = layer.querySelector(".intro-guide-spot");
  if (spot) {
    // no focus: the hole closes to a point over the table and the whole screen is veiled
    const place = focus || { left: window.innerWidth * 0.4, top: window.innerHeight * 0.35, width: 0, height: 0 };
    spot.classList.toggle("intro-guide-spot-none", !focus);
    spot.style.left = `${Math.round(place.left)}px`;
    spot.style.top = `${Math.round(place.top)}px`;
    spot.style.width = `${Math.round(place.width)}px`;
    spot.style.height = `${Math.round(place.height)}px`;
  }
  let rect = introGuideBoxRect(focus);
  box.style.left = `${Math.round(rect.left)}px`;
  box.style.width = `${Math.round(rect.width)}px`;
  if (rect.fit) rect = introGuideFitBox(box, rect);
  box.style.top = `${Math.round(rect.top)}px`;
  box.style.height = `${Math.round(rect.height)}px`;
  introFitText();
  // he steps back when what he points at is behind him
  const figure = layer.querySelector(".intro-jesus, .intro-satan")?.getBoundingClientRect();
  const hidden = focus && figure ? introGuideOverlap(figure, focus) : 0;
  layer.classList.toggle("intro-guide-aside", Boolean(focus && hidden > focus.width * focus.height * 0.12));
}

function introGuideLeave() {
  if (introState.phase !== "guide") return;
  introSetWaiting(false);
  introState.phase = "guide-leave";
  introState.box?.classList.add("intro-box-leave");
  introState.layer?.classList.add("intro-guide-leaving");
  const satan = introState.guideWho === "satan";
  if (satan) introPlaySfx("introLaugh");
  const fill = introState.guideFill;
  const onDone = introState.guideDone;
  introState.guideDone = null;
  introLater(() => {
    introState.layer?.remove();
    introState.layer = null;
    introState.box = null;
    if (onDone) {
      onDone();
      return;
    }
    introState.phase = "tutorial";
    // his guess stays in the box unselected (Enter submits it without leaving it highlighted)
    state.shouldFocusGuessInput = state.stage === "guess" && !Number.isFinite(fill);
    render();
    if (!Number.isFinite(fill) || state.stage !== "guess") return;
    setGuessInputValue(String(fill));
    const input = document.querySelector("#guessInput");
    if (input && !input.readOnly && !input.disabled) input.focus({ preventScroll: true });
  }, satan ? INTRO_GUIDE_SATAN_LEAVE_MS : INTRO_GUIDE_LEAVE_MS);
}

/* ---- Satan returns: the 8 unique BOSSES are beaten ----
   state.satanVictoryDue is set when the 8th unique BOSS falls; the round's results then wait for him
   (Next Round brings him in at once), like the pact in the story. Same entrance and box as the pact,
   with its own skip. It plays once per run (state.satanVictoryPlayed, kept in the save). The very first win
   of a player gets SATAN_FIRST_VICTORY_LINES instead; it counts as seen when he leaves (end or skip), so a
   game closed in the middle of it shows it again at the next win. */
// SKIP past the eight special BOSSES counts as beating them: the speech comes as soon as the new round is
// on the table (state.satanVictorySkipped lets it play outside the results)
function satanVictoryReady() {
  return (
    state.satanVictoryDue &&
    !state.satanDealIntroDue &&
    introState.phase === "off" &&
    state.mode === "arcade" &&
    (state.stage === "summary" || state.satanVictorySkipped) &&
    !state.gameOver &&
    !state.pauseOpen &&
    !roundRevealAnimationActive() &&
    !(activeMoment && activeMoment.until > performance.now())
  );
}

function satanVictoryHoldsSummary() {
  return Boolean(state.satanVictoryDue && !state.satanDealIntroDue && introState.phase === "off" && state.mode === "arcade" && state.stage === "summary" && !state.gameOver);
}

function satanVictoryAfterRender() {
  if (!state.satanVictoryDue || introState.pactTimer || introState.phase !== "off") return;
  const waiting = () => state.satanVictoryDue && state.mode === "arcade" && !state.gameOver && (state.stage === "summary" || state.satanVictorySkipped);
  if (!waiting()) return;
  const check = () => {
    introState.pactTimer = null;
    if (satanVictoryReady()) startSatanVictory();
    else if (waiting()) introState.pactTimer = setTimeout(check, 400);
  };
  introState.pactTimer = setTimeout(check, INTRO_PACT_DELAY_MS);
}

function startSatanVictoryNow() {
  if (!satanVictoryHoldsSummary() || roundRevealAnimationActive() || state.pauseOpen) return;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
  startSatanVictory();
}

function startSatanVictory() {
  state.satanVictoryDue = false;
  state.satanVictorySkipped = false;
  state.satanVictoryPlayed = true;
  satanOpenScene("victory", satanVictoryLines(), "satan-victory-layer");
  saveArcadeRun();
}

// Satan walks in during a run: the table dims, he stands on the right, his box covers the SEAL slots
function satanOpenScene(phase, lines, layerClass) {
  introBindKeys();
  introState.phase = phase;
  introState.lines = lines;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  document.querySelector("#floatingTooltip")?.classList.remove("visible");
  const layer = document.createElement("div");
  layer.className = `intro-pact-layer ${layerClass}`;
  layer.innerHTML = `
    <div class="intro-satan" aria-hidden="true"><img src="assets/ui/intro/intro-satan.webp" alt="" draggable="false" /></div>
    ${introBoxHtml("pact")}`;
  layer.addEventListener("click", introAdvance);
  introBindSkip(layer);
  document.body.appendChild(layer);
  introState.layer = layer;
  introState.box = layer.querySelector(".intro-box");
  introPlacePactBox();
  introShowLine(0);
}

function satanVictoryLeave() {
  if (introState.phase === "victory") markSatanFirstVictorySeen();
  satanLeaveScene("victory");
}

// he laughs and goes; the run carries on (onGone runs once he has gone)
function satanLeaveScene(phase, onGone = null) {
  if (introState.phase !== phase) return;
  introSetWaiting(false);
  introState.phase = `${phase}-leave`;
  introPlaySfx("introLaugh");
  introState.box?.classList.add("intro-box-leave");
  introState.layer?.classList.add("intro-pact-leaving");
  introLater(() => {
    introState.layer?.remove();
    introState.layer = null;
    introState.box = null;
    introClearTimers();
    introState.phase = "off";
    render();
    if (onGone) onGone();
  }, 1300);
}

/* ---- the first BOSS ever beaten: Satan names the DEAL ----
   The DEAL button stays hidden (satanDealUnlocked, 09-satan-pact.js) until the player beats a BOSS for the first
   time: state.satanDealIntroDue is set then (06-round-resolution.js), and the round's results wait for him like
   for the victory speech (Next Round brings him in at once; the victory and tightwad scenes wait for this one).
   Same entrance and box as the pact. He says SATAN_DEAL_INTRO_LINES, laughs and goes, and the DEAL button burns
   in like the panels after the pact; it stays for the rest of this run and every run after. Ending or skipping
   him unlocks it; a game closed in the middle of it brings him back at the next BOSS. Pause > DEV > Unlock DEAL
   opens it without him. */
function satanDealIntroHoldsSummary() {
  return Boolean(state.satanDealIntroDue && introState.phase === "off" && state.mode === "arcade" && state.stage === "summary" && !state.gameOver);
}

function satanDealIntroReady() {
  return satanDealIntroHoldsSummary() && !state.pauseOpen && !roundRevealAnimationActive() && !(activeMoment && activeMoment.until > performance.now());
}

function satanDealIntroAfterRender() {
  if (!satanDealIntroHoldsSummary() || introState.pactTimer) return;
  const check = () => {
    introState.pactTimer = null;
    if (satanDealIntroReady()) startSatanDealIntro();
    else if (satanDealIntroHoldsSummary()) introState.pactTimer = setTimeout(check, 400);
  };
  introState.pactTimer = setTimeout(check, INTRO_PACT_DELAY_MS);
}

function startSatanDealIntroNow() {
  if (!satanDealIntroHoldsSummary() || roundRevealAnimationActive() || state.pauseOpen) return;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
  startSatanDealIntro();
}

function startSatanDealIntro() {
  state.satanDealIntroDue = false;
  // already open (Pause > DEV > Unlock DEAL in the meantime): nothing to say
  if (satanDealUnlocked()) {
    render();
    return;
  }
  satanOpenScene("dealintro", SATAN_DEAL_INTRO_LINES, "satan-deal-intro-layer");
  saveArcadeRun();
}

function satanDealIntroLeave() {
  if (introState.phase !== "dealintro") return;
  unlockSatanDeal();
  satanLeaveScene("dealintro", satanDealBurnIn);
}

/* ---- the first PERSONALITY change aimed at a BOSS: Satan explains BOSSES only take STUBBORN ----
   The Vial of Blood's second pick on a BOSS calls noteBossPersonalityAttempt (07-shop-artifacts.js); once the ARTIFACT
   has settled he walks in like in his other run scenes, says SATAN_BOSS_PERSONALITY_LINES, laughs and goes, and the
   round carries on where it was. Once per player: ending or skipping him stores SATAN_BOSS_PERSONALITY_STORAGE_KEY;
   a game closed in the middle of it brings him back at the next try. */
const SATAN_BOSS_PERSONALITY_STORAGE_KEY = "dearthBossPersonalitySeenV1";
let satanBossPersonalityDue = false;
let satanBossPersonalityTimer = null;

function satanBossPersonalitySeen() {
  try {
    return localStorage.getItem(SATAN_BOSS_PERSONALITY_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function noteBossPersonalityAttempt() {
  if (state.mode !== "arcade" || satanBossPersonalitySeen()) return;
  satanBossPersonalityDue = true;
}

function satanBossPersonalityReady() {
  return Boolean(
    satanBossPersonalityDue &&
      introState.phase === "off" &&
      state.mode === "arcade" &&
      !state.gameOver &&
      !state.pendingActive &&
      !state.pauseOpen &&
      !roundRevealAnimationActive() &&
      !(activeMoment && activeMoment.until > performance.now())
  );
}

function satanBossPersonalityAfterRender() {
  if (!satanBossPersonalityDue || satanBossPersonalityTimer || introState.phase !== "off") return;
  const check = () => {
    satanBossPersonalityTimer = null;
    if (satanBossPersonalityReady()) startSatanBossPersonality();
    else if (satanBossPersonalityDue && state.mode === "arcade" && !state.gameOver) satanBossPersonalityTimer = setTimeout(check, 400);
  };
  satanBossPersonalityTimer = setTimeout(check, 700);
}

function startSatanBossPersonality() {
  satanBossPersonalityDue = false;
  if (satanBossPersonalitySeen()) return;
  satanOpenScene("bosspersonality", SATAN_BOSS_PERSONALITY_LINES, "satan-boss-personality-layer");
}

function satanBossPersonalityLeave() {
  if (introState.phase !== "bosspersonality") return;
  try {
    localStorage.setItem(SATAN_BOSS_PERSONALITY_STORAGE_KEY, "1");
  } catch {
    // storage unavailable: he may come once more
  }
  satanLeaveScene("bosspersonality");
}

// the DEAL button comes in like the panels after the pact: a burnt sheet played backwards
function satanDealBurnIn() {
  const button = typeof document !== "undefined" ? document.querySelector("#dealButton") : null;
  const cover = button ? introMakeBurnCover(button) : null;
  if (!cover) return;
  introPlaySfx("introBurn");
  // drawn at once, so the button never shows before its cover
  introDrawBurn(cover, 0, performance.now());
  const start = performance.now();
  const frame = (now) => {
    if (state.mode !== "arcade" || !cover.canvas.isConnected) {
      cover.canvas.remove();
      return;
    }
    const progress = Math.min(1, (now - start) / INTRO_BURN_MS);
    introDrawBurn(cover, progress, now);
    if (progress < 1) requestAnimationFrame(frame);
    else cover.canvas.remove();
  };
  requestAnimationFrame(frame);
}

/* ---- before Final Judgment: the 72 Goetic demons have fallen ----
   state.judgementTalkDue is set when the 72nd demon falls; the round's results then wait for Jesus and Satan
   (Next Round brings them in at once), like Satan's victory speech. They take turns standing where Satan
   stands in his scenes (Jesus drawn in candlelight cream, mirrored to face the table), and the box takes the speaker's colour
   (yellow, red, white); on your line you stand on the right as in the story's judgement. The end of their
   talk (or its skip) goes straight into Final Judgment: the round moves on, they take the table and the
   Judgement banner plays. SKIP in the demon stage brings it in at once (skipToFinalBosses, 05). Once per run
   (state.judgementTalkPlayed, kept in the save). */
function judgementTalkReady() {
  return (
    state.judgementTalkDue &&
    introState.phase === "off" &&
    state.mode === "arcade" &&
    state.stage === "summary" &&
    !state.gameOver &&
    !state.pauseOpen &&
    !roundRevealAnimationActive() &&
    !(activeMoment && activeMoment.until > performance.now())
  );
}

function judgementTalkHoldsSummary() {
  return Boolean(state.judgementTalkDue && introState.phase === "off" && state.mode === "arcade" && state.stage === "summary" && !state.gameOver);
}

function judgementTalkAfterRender() {
  if (!state.judgementTalkDue || introState.pactTimer || introState.phase !== "off") return;
  if (state.mode !== "arcade" || state.stage !== "summary") return;
  const check = () => {
    introState.pactTimer = null;
    if (judgementTalkReady()) startJudgementTalk();
    else if (state.judgementTalkDue && state.mode === "arcade" && state.stage === "summary") introState.pactTimer = setTimeout(check, 400);
  };
  introState.pactTimer = setTimeout(check, INTRO_PACT_DELAY_MS);
}

function startJudgementTalkNow() {
  if (!judgementTalkHoldsSummary() || roundRevealAnimationActive() || state.pauseOpen) return;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
  startJudgementTalk();
}

// options.fromSkip: SKIP brought them in (the run is not at its results); their end calls finishSkipToFinalBosses
function startJudgementTalk(options = {}) {
  state.judgementTalkDue = false;
  state.judgementTalkPlayed = true;
  introState.finaleFromSkip = Boolean(options.fromSkip);
  introBindKeys();
  introState.phase = "finale";
  introState.lines = FINAL_JUDGEMENT_LINES;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  document.querySelector("#floatingTooltip")?.classList.remove("visible");
  const layer = document.createElement("div");
  layer.className = "intro-pact-layer finale-layer";
  layer.innerHTML = `
    <div class="finale-figure finale-figure-jesus" aria-hidden="true"><img src="assets/ui/intro/intro-jesus-yellow.webp" alt="" draggable="false" /></div>
    <div class="finale-figure finale-figure-satan" aria-hidden="true"><img src="assets/ui/intro/intro-satan.webp" alt="" draggable="false" /></div>
    <div class="finale-figure finale-figure-you" aria-hidden="true"><img src="assets/ui/intro/intro-sinner.webp" alt="" draggable="false" /></div>
    ${introBoxHtml("pact")}`;
  layer.addEventListener("click", introAdvance);
  introBindSkip(layer);
  document.body.appendChild(layer);
  introState.layer = layer;
  introState.box = layer.querySelector(".intro-box");
  introPlacePactBox();
  introShowLine(0);
  if (!introState.finaleFromSkip) saveArcadeRun();
}

// they fade, and Final Judgment begins
function judgementTalkLeave() {
  if (introState.phase !== "finale") return;
  const fromSkip = Boolean(introState.finaleFromSkip);
  introSetWaiting(false);
  introState.phase = "finale-leave";
  introState.box?.classList.add("intro-box-leave");
  introState.layer?.classList.add("intro-pact-leaving");
  introLater(() => {
    introState.layer?.remove();
    introState.layer = null;
    introState.box = null;
    introState.finaleFromSkip = false;
    introClearTimers();
    introState.phase = "off";
    if (state.mode !== "arcade" || state.gameOver) return;
    if (fromSkip) finishSkipToFinalBosses();
    else advanceAfterSummary();
  }, 900);
}

/* ---- Satan's offer: too much SIN held ----
   Ending a round with SATAN_TIGHTWAD_SIN or more (the shop's price pressure has priced everything out by
   then) makes state.satanTightwadDue; the results wait for him like for the victory speech, and Next
   Round brings him in at once. Same entrance and box. At the end of his talk the box asks YES / NO
   (click, or Y / N): YES leaves you with STARTING_CREDITS SIN, NO changes nothing. He comes again only
   once the SIN has gone back under the line and reached it again, and from the second time in a run he
   says one line. The offer stays due until it is answered, so reloading the save brings it back.
   NO also sets Satan's toll (state.satanRerollToll): the next reroll costs all the SIN you hold
   (currentRerollCost, rerollShopPayingSatanToll). YES lifts it. */
function noteSatanTightwad() {
  if (state.mode !== "arcade") return;
  const above = Math.ceil(state.player.credits || 0) >= SATAN_TIGHTWAD_SIN;
  if (above && !state.satanTightwadAbove) state.satanTightwadDue = true;
  state.satanTightwadAbove = above;
}

function satanTightwadLines() {
  return (state.satanTightwadOffers || 0) > 0 ? SATAN_TIGHTWAD_AGAIN_LINES : SATAN_TIGHTWAD_LINES;
}

// YES: Satan takes everything over the starting SIN; returns how much he took
function satanTightwadPay() {
  const before = Math.max(0, Math.ceil(state.player.credits || 0));
  const taken = Math.max(0, before - STARTING_CREDITS);
  state.player.credits = STARTING_CREDITS;
  state.satanTightwadAbove = false;
  return taken;
}

function satanTightwadHoldsSummary() {
  return Boolean(
    state.satanTightwadDue &&
      !state.satanVictoryDue &&
      !state.satanDealIntroDue &&
      introState.phase === "off" &&
      state.mode === "arcade" &&
      state.stage === "summary" &&
      !state.gameOver &&
      state.player.hp > 0
  );
}

function satanTightwadReady() {
  return (
    satanTightwadHoldsSummary() &&
    !state.pauseOpen &&
    !roundRevealAnimationActive() &&
    !(activeMoment && activeMoment.until > performance.now())
  );
}

function satanTightwadAfterRender() {
  if (!satanTightwadHoldsSummary() || introState.pactTimer) return;
  const check = () => {
    introState.pactTimer = null;
    if (satanTightwadReady()) startSatanTightwad();
    else if (satanTightwadHoldsSummary()) introState.pactTimer = setTimeout(check, 400);
  };
  introState.pactTimer = setTimeout(check, INTRO_PACT_DELAY_MS);
}

function startSatanTightwadNow() {
  if (!satanTightwadHoldsSummary() || roundRevealAnimationActive() || state.pauseOpen) return;
  clearTimeout(introState.pactTimer);
  introState.pactTimer = null;
  startSatanTightwad();
}

function startSatanTightwad() {
  satanOpenScene("tightwad", satanTightwadLines(), "satan-tightwad-layer");
}

// the last line stays up and YES / NO appear under it
function satanTightwadAsk() {
  const box = introState.box;
  if (introState.phase !== "tightwad" || !box || box.classList.contains("intro-choosing")) return;
  introSetWaiting(false);
  box.classList.add("intro-choosing");
  const choice = document.createElement("div");
  choice.className = "intro-choice";
  choice.innerHTML = `
    <button class="intro-choice-button" type="button" data-choice="yes">${t("Yes")}</button>
    <button class="intro-choice-button" type="button" data-choice="no">${t("No")}</button>`;
  choice.addEventListener("click", (event) => {
    event.stopPropagation();
    const button = event.target.closest("[data-choice]");
    if (button) satanTightwadChoose(button.dataset.choice === "yes");
  });
  box.appendChild(choice);
  introFitText();
}

function satanTightwadSkipToChoice() {
  if (introState.box?.classList.contains("intro-choosing")) return;
  const last = introState.lines.length - 1;
  if (introState.lineIndex !== last) introShowLine(last);
  clearInterval(introState.typeTimer);
  introState.typeTimer = null;
  introState.typing = false;
  introState.chunk = introState.ends.length - 1;
  introState.shown = introState.glyphs.length;
  introDrawText();
  satanTightwadAsk();
}

function satanTightwadChoose(yes) {
  const box = introState.box;
  if (introState.phase !== "tightwad" || !box?.classList.contains("intro-choosing")) return;
  box.querySelector(".intro-choice")?.remove();
  box.classList.remove("intro-choosing");
  state.satanTightwadDue = false;
  state.satanTightwadOffers = (state.satanTightwadOffers || 0) + 1;
  if (!yes) {
    state.satanRerollToll = true;
    addLog("You refused Satan's offer. Your next reroll will cost all your SIN.");
    saveArcadeRun();
    satanLeaveScene("tightwad");
    return;
  }
  const taken = satanTightwadPay();
  state.satanRerollToll = false;
  addLog(`Satan took ${taken} SIN. You are left with ${STARTING_CREDITS} SIN.`);
  saveArcadeRun();
  // the pact sound and the red pulse, as when the pact was sealed; the SIN drops behind the veil
  box.classList.add("intro-box-hush", "intro-box-pulse");
  introState.glyphs = [];
  introState.shown = 0;
  introDrawText();
  introPlaySfx("introEvil");
  render();
  introLater(() => {
    introState.box?.classList.remove("intro-box-pulse");
    satanLeaveScene("tightwad");
  }, 2000);
}

/* ---- 3. Satan's pact ---- */
// the box covers the SEAL slots (desktop and mobile); the whole SEAL bar if the slots can't be measured
function introPactRect() {
  const slots = [...document.querySelectorAll(".passive-bar .passive-slot")]
    .map((slot) => slot.getBoundingClientRect())
    .filter((rect) => rect.width && rect.height);
  if (slots.length) {
    const pad = 10;
    const left = Math.max(4, Math.min(...slots.map((rect) => rect.left)) - pad);
    const top = Math.max(4, Math.min(...slots.map((rect) => rect.top)) - pad);
    const right = Math.min(window.innerWidth - 4, Math.max(...slots.map((rect) => rect.right)) + pad);
    const bottom = Math.min(window.innerHeight - 4, Math.max(...slots.map((rect) => rect.bottom)) + pad);
    return { left, top, width: right - left, height: bottom - top };
  }
  const bar = document.querySelector(".passive-bar")?.getBoundingClientRect();
  return bar && bar.width && bar.height ? bar : null;
}

function introPlacePactBox() {
  const box = introState.box;
  if (!box || !box.classList.contains("intro-box-pact")) return;
  // Satan's Pact needs more room on a phone (09-satan-pact.js)
  const rect = introState.phase === "deal" ? satanDealBoxRect(introPactRect()) : introPactRect();
  if (!rect) return;
  box.style.left = `${rect.left}px`;
  box.style.top = `${rect.top}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
  introFitText();
}

function introStartPact() {
  introState.phase = "pact";
  introState.lines = INTRO_PACT_LINES;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
  const floatingTooltip = document.querySelector("#floatingTooltip");
  if (floatingTooltip) floatingTooltip.classList.remove("visible");
  const layer = document.createElement("div");
  layer.className = "intro-pact-layer";
  layer.innerHTML = `
    <div class="intro-satan" aria-hidden="true"><img src="assets/ui/intro/intro-satan.webp" alt="" draggable="false" /></div>
    ${introBoxHtml("pact")}`;
  layer.addEventListener("click", introAdvance);
  introBindSkip(layer);
  document.body.appendChild(layer);
  introState.layer = layer;
  introState.box = layer.querySelector(".intro-box");
  introPlacePactBox();
  introShowLine(0);
}

function introPactEvil(nextIndex) {
  introSetWaiting(false);
  introState.box.classList.add("intro-box-hush");
  introState.glyphs = [];
  introState.shown = 0;
  introDrawText();
  introState.waiting = false;
  introPlaySfx("introEvil");
  introState.box.classList.add("intro-box-pulse");
  introLater(() => {
    if (introState.phase !== "pact") return;
    introState.box.classList.remove("intro-box-pulse");
    introShowLine(nextIndex);
  }, 2000);
}

// "Great. Let me show you around the place": he steps aside (no laugh, that comes at the end of his lesson)
// and the panels burn in
function introSealPact() {
  introSetWaiting(false);
  introState.phase = "reveal";
  introState.box.classList.add("intro-box-leave");
  introState.layer?.classList.add("intro-pact-leaving");
  introLater(() => {
    introState.layer?.remove();
    introState.layer = null;
    introState.box = null;
    introBurnIn();
  }, 1300);
}

// the hidden panels come back like a burnt sheet played backwards: a ragged glowing edge
// sweeps across a black cover that turns to nothing, leaving the panel in its place
function introBurnTargets() {
  const targets = [document.querySelector(".passive-bar")];
  if (isMobileArcadeView()) targets.push(document.querySelector(".mobile-offerings-button"));
  else targets.push(document.querySelector(".side-panel"));
  return targets.filter(Boolean);
}

function introBurnIn() {
  const targets = introBurnTargets();
  const covers = targets.map((element) => introMakeBurnCover(element)).filter(Boolean);
  document.body.classList.remove("intro-tutorial");
  introPlaySfx("introBurn");
  // the music starts with the burn-in and plays under his lesson
  introState.musicFreed = true;
  playSoundtrack();
  const start = performance.now();
  const frame = (now) => {
    if (introState.phase !== "reveal") return;
    const progress = Math.min(1, (now - start) / INTRO_BURN_MS);
    covers.forEach((cover) => introDrawBurn(cover, progress, now));
    if (progress < 1) requestAnimationFrame(frame);
    else satanLessonBegin();
  };
  if (!covers.length) {
    satanLessonBegin();
    return;
  }
  requestAnimationFrame(frame);
}

function introNoise(width, height, seed) {
  // value noise, 3 octaves
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const field = new Float32Array(width * height);
  [
    [3, 0.18],
    [8, 0.32],
    [20, 0.32],
    [46, 0.18]
  ].forEach(([cell, weight]) => {
    const gw = Math.ceil(width / cell) + 2;
    const gh = Math.ceil(height / cell) + 2;
    const grid = Array.from({ length: gw * gh }, rand);
    for (let y = 0; y < height; y += 1) {
      const gy = y / cell;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < width; x += 1) {
        const gx = x / cell;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const sx = fx * fx * (3 - 2 * fx);
        const a = grid[y0 * gw + x0];
        const b = grid[y0 * gw + x0 + 1];
        const c = grid[(y0 + 1) * gw + x0];
        const d = grid[(y0 + 1) * gw + x0 + 1];
        field[y * width + x] += weight * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
  });
  return field;
}

function introMakeBurnCover(element) {
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const margin = 14;
  const scale = 0.5;
  const canvas = document.createElement("canvas");
  canvas.className = "intro-burn-canvas";
  const width = Math.max(4, Math.round((rect.width + margin * 2) * scale));
  const height = Math.max(4, Math.round((rect.height + margin * 2) * scale));
  canvas.width = width;
  canvas.height = height;
  canvas.style.left = `${rect.left - margin}px`;
  canvas.style.top = `${rect.top - margin}px`;
  canvas.style.width = `${rect.width + margin * 2}px`;
  canvas.style.height = `${rect.height + margin * 2}px`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return null;
  }
  // the burn starts from a point low in the panel and spreads, ragged, to the far edges
  const noise = introNoise(width, height, 1 + Math.floor(Math.random() * 100000));
  const ox = width * (0.3 + Math.random() * 0.4);
  const oy = height * (0.55 + Math.random() * 0.35);
  const far = Math.max(Math.hypot(ox, oy), Math.hypot(width - ox, oy), Math.hypot(ox, height - oy), Math.hypot(width - ox, height - oy));
  const field = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      field[i] = 0.6 * (Math.hypot(x - ox, y - oy) / far) + 0.4 * noise[i];
    }
  }
  const image = ctx.createImageData(width, height);
  return { canvas, ctx, image, field, width, height };
}

function introDrawBurn(cover, progress, now) {
  const { ctx, image, field } = cover;
  const data = image.data;
  const eased = 1 - Math.pow(1 - progress, 1.6);
  const band = 0.03;
  const front = -band + eased * (1.05 + band * 2);
  const flicker = 0.85 + 0.15 * Math.sin(now / 37);
  for (let i = 0; i < field.length; i += 1) {
    const u = (field[i] - front) / band; // <0 burnt away, 0..1 glowing edge, >1 still covered
    const p = i * 4;
    if (u < 0) {
      data[p + 3] = 0;
      continue;
    }
    if (u >= 1.6) {
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
      data[p + 3] = 255;
      continue;
    }
    let r;
    let g;
    let b;
    let a = 255;
    if (u < 0.22) {
      // hottest rim
      const k = u / 0.22;
      r = 255;
      g = 236 - 70 * k;
      b = 170 - 120 * k;
      a = Math.round(255 * (0.55 + 0.45 * k));
    } else if (u < 1) {
      const k = (u - 0.22) / 0.78;
      r = 255 - 130 * k;
      g = 166 - 150 * k;
      b = 50 - 45 * k;
    } else {
      // charred, cooling into the black cover
      const k = (u - 1) / 0.6;
      r = 125 * (1 - k) + 6 * k;
      g = 16 * (1 - k);
      b = 5 * (1 - k);
    }
    data[p] = r * flicker;
    data[p + 1] = g * flicker;
    data[p + 2] = b;
    data[p + 3] = a;
  }
  ctx.putImageData(image, 0, 0);
}

// Satan comes back for the lesson as soon as the panels have burnt in; skip or the end of it finishes the story
function satanLessonBegin() {
  if (introState.phase !== "reveal") return;
  document.querySelectorAll(".intro-burn-canvas").forEach((node) => node.remove());
  introGuideOpen(SATAN_LESSON_LINES, "satan", introFinish);
}

function introFinish() {
  document.querySelectorAll(".intro-burn-canvas").forEach((node) => node.remove());
  document.body.classList.remove("intro-running");
  introClearTimers();
  introState.phase = "off";
  markIntroSeen();
  playSoundtrack();
  saveArcadeRun();
}

/* ---------- Main menu figures: hover lights their eyes (Jesus yellow, Satan red) ----------
   Clicking Jesus opens his Gifts (openGiftsFromMenu in 09-gifts.js), clicking Satan opens the SEAL collection
   (openCollectionFromMenu in 09-collection.js), clicking the ΝΤΕΡΘ logo replays the story (triggerMenuStory). */
// Silhouettes for hit testing: one [left, right] span per 32 px row of the figure's frame (0 = none).
const MENU_FIGURE_HIT = {
  jesus: [
    [445, 588], [415, 661], [391, 689], [373, 665], [227, 654], [194, 656], [182, 633], [167, 632], [150, 632], [130, 614],
    [115, 498], [101, 515], [84, 540], [65, 541], [36, 539], [36, 531], [35, 532], [37, 535], [38, 539], [41, 542],
    [36, 558], [36, 574], [42, 588], [42, 600], [40, 612], [43, 631], [65, 648], [59, 671], [57, 701], [43, 715],
    [13, 710], [15, 703], [21, 676], [56, 662], [111, 536], [129, 530], [251, 524], [238, 510], [227, 504], [215, 499],
    [202, 495], [188, 495], [172, 508], [154, 538], [145, 581], [126, 668], [122, 666], [148, 312], [175, 311], 0
  ],
  satan: [
    [708, 712], [687, 711], [673, 701], [663, 701], [655, 700], [377, 702], [367, 702], [361, 980], [358, 978], [359, 959],
    [361, 933], [369, 926], [381, 918], [396, 918], [424, 919], [469, 1452], [548, 1500], [501, 1521], [501, 1546], [559, 1576],
    [561, 1588], [564, 1613], [565, 1636], [567, 1656], [609, 1667], [609, 1696], [608, 1714], [607, 1721], [180, 1731], [44, 1745],
    [34, 1756], [35, 1769], [52, 1781], [25, 1794], [25, 1805], [38, 1821], [49, 1832], [39, 1843], [48, 1870], [89, 1876],
    [153, 1880], [193, 1880], [228, 1880], [253, 1878], [252, 1875], [268, 1871], [312, 1868], [326, 1871], [341, 1872], [354, 1875],
    [371, 1875], [393, 1874], [429, 1877], [449, 1876], [979, 1896], [970, 1910], [938, 1911], [928, 1921], [909, 1936], [888, 1944],
    [867, 1950], [855, 1963], [823, 1991], [793, 2009], [783, 2066], [760, 2074], [571, 2083], [536, 2086], [518, 2090], [507, 2127],
    [503, 2121], [504, 2118], [507, 1940], [512, 1938], [524, 1924], [551, 1912], [582, 1918], [650, 1924], [642, 1924], [619, 1928],
    [587, 1929], [577, 1941], [546, 1943], [525, 1944], [499, 1952], [478, 1951], [442, 1950], [419, 1954], [402, 1943], [392, 1950],
    [388, 1953], [376, 1949], [364, 1956], [343, 1956], [333, 1953], [333, 625], [378, 579], 0, 0
  ]
};
const MENU_FIGURE_HIT_CELL = 32;
const menuFigureTrigger = { bound: false, busy: false };

// which menu figure (if any) is under the pointer
function menuFigureAt(clientX, clientY, target) {
  if (state.mode !== "menu" || introActive() || menuFigureTrigger.busy || collectionOpen() || giftsOpen()) return null;
  if (target?.closest?.(".main-menu-panel, .menu-version, .collection-screen, .gifts-screen, button, input, a")) return null;
  for (const name of Object.keys(MENU_FIGURE_HIT)) {
    const fig = document.querySelector(`.menu-fig-${name}`);
    if (!fig) continue;
    const rect = fig.getBoundingClientRect();
    const meta = MENU_FIGURES[name].meta;
    const fx = ((clientX - rect.left) / rect.width) * meta.W;
    const fy = ((clientY - rect.top) / rect.height) * meta.H;
    if (fx < 0 || fy < 0 || fx > meta.W || fy > meta.H) continue;
    const span = MENU_FIGURE_HIT[name][Math.floor(fy / MENU_FIGURE_HIT_CELL)];
    if (span && fx >= span[0] && fx <= span[1]) return name;
  }
  return null;
}

// the ΝΤΕΡΘ logo under the pointer (it replays the story)
function menuLogoAt(clientX, clientY, target) {
  if (state.mode !== "menu" || introActive() || menuFigureTrigger.busy || collectionOpen() || giftsOpen()) return false;
  if (target?.closest?.(".main-menu-panel, .menu-version, .collection-screen, .gifts-screen, button, input, a")) return false;
  const logo = document.querySelector(".menu-logo");
  if (!logo) return false;
  const rect = logo.getBoundingClientRect();
  return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
}

function setMenuFigureLit(name) {
  for (const fig of Object.keys(MENU_FIGURE_HIT)) {
    document.querySelector(`.menu-fig-${fig}`)?.classList.toggle("eyes-lit", fig === name);
  }
  document.querySelector(".main-menu")?.classList.toggle("figure-hover", Boolean(name));
}

function bindMenuFigureTriggers() {
  if (menuFigureTrigger.bound) return;
  menuFigureTrigger.bound = true;
  document.addEventListener("pointermove", (event) => {
    if (state.mode !== "menu" || menuFigureTrigger.busy) return;
    const figure = menuFigureAt(event.clientX, event.clientY, event.target);
    setMenuFigureLit(figure);
    document.querySelector(".main-menu")?.classList.toggle("logo-hover", !figure && menuLogoAt(event.clientX, event.clientY, event.target));
  });
  document.addEventListener("pointerdown", (event) => {
    const name = menuFigureAt(event.clientX, event.clientY, event.target);
    if (name) setMenuFigureLit(name);
  });
  document.addEventListener("click", (event) => {
    const name = menuFigureAt(event.clientX, event.clientY, event.target);
    if (!name) {
      if (menuLogoAt(event.clientX, event.clientY, event.target)) {
        event.preventDefault();
        triggerMenuStory();
      }
      return;
    }
    event.preventDefault();
    if (name === "jesus") triggerMenuJesus();
    else triggerMenuSatan();
  });
}

function triggerMenuJesus() {
  const fig = document.querySelector(".menu-fig-jesus");
  if (!fig) return;
  menuFigureTrigger.busy = true;
  setMenuFigureLit("jesus");
  fig.classList.add("eyes-flare");
  playGameSfx("menuJesusFlash");
  if (soundtrackAudio) duckMusic(1200);
  // white flash bursting out of his eye, then black
  const eye = fig.querySelector(".fig-eyes");
  const eyeRect = eye ? eye.getBoundingClientRect() : fig.getBoundingClientRect();
  const meta = MENU_FIGURES.jesus.meta;
  const [eyeX, eyeY] = meta.eyesMid || [138, 107];
  const ex = eye ? eyeRect.left + (eyeRect.width * eyeX) / meta.head.w : eyeRect.left + eyeRect.width / 2;
  const ey = eye ? eyeRect.top + (eyeRect.height * eyeY) / meta.head.h : eyeRect.top + eyeRect.height * 0.1;
  const flash = document.createElement("div");
  flash.className = "menu-jesus-flash";
  flash.style.setProperty("--flash-x", `${Math.round(ex)}px`);
  flash.style.setProperty("--flash-y", `${Math.round(ey)}px`);
  document.body.appendChild(flash);
  setTimeout(() => {
    openGiftsFromMenu();
    // keep the flash above the Gifts while it fades
    document.body.appendChild(flash);
    flash.classList.add("fading");
    setTimeout(() => flash.remove(), 1400);
    fig.classList.remove("eyes-flare");
    setMenuFigureLit(null);
    menuFigureTrigger.busy = false;
  }, 520);
}

// the ΝΤΕΡΘ logo replays the story: a white flash out of the logo, then the story
function triggerMenuStory() {
  const logo = document.querySelector(".menu-logo");
  if (!logo || menuFigureTrigger.busy) return;
  menuFigureTrigger.busy = true;
  document.querySelector(".main-menu")?.classList.remove("logo-hover");
  playGameSfx("menuJesusFlash");
  if (soundtrackAudio) duckMusic(1200);
  const rect = logo.getBoundingClientRect();
  const flash = document.createElement("div");
  flash.className = "menu-jesus-flash";
  flash.style.setProperty("--flash-x", `${Math.round(rect.left + rect.width / 2)}px`);
  flash.style.setProperty("--flash-y", `${Math.round(rect.top + rect.height / 2)}px`);
  document.body.appendChild(flash);
  setTimeout(() => {
    startIntroSequence({ fromMenu: true });
    // keep the flash above the black story layer while it fades
    document.body.appendChild(flash);
    flash.classList.add("fading");
    setTimeout(() => flash.remove(), 1400);
    menuFigureTrigger.busy = false;
  }, 520);
}
