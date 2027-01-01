"use strict";

// Local PvP rules (src/game/08-pvp.js): node --test scripts/test-pvp.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const { SOURCE_FILES } = require("./build-game");

const root = path.resolve(__dirname, "..");
const sources = SOURCE_FILES.filter((file) => file !== "10-events-bootstrap.js")
  .map((file) => fs.readFileSync(path.join(root, "src/game", file), "utf8"))
  .join("\n");

// a table of `count` DAMNED (no server, no sounds, no screen), stopped in the ARTIFACT phase with these guesses
// (a CRITICAL on the first TARGET is played first, unless stopAtCritical)
function table(guesses, { hp = [], stopAtCritical = false } = {}) {
  const storage = new Map();
  const context = vm.createContext({
    assert,
    console,
    document: { addEventListener() {} },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key)
    }
  });
  vm.runInContext(sources, context);
  const run = (code) => vm.runInContext(code, context);
  run(`
    render = () => {};
    playGameSfx = () => {};
    playArtifactSfx = () => {};
    playNextRoundSfx = () => {};
    resumeSoundtrack = () => {};
    state.mode = "pvp";
    state.pvp = pvpInitialState(pvpNewSession(), ${guesses.length});
    state.pvp.session.timerSeconds = 0;
    pvpFillBotsAndStart();
    pvpClearAutoTimer();
    state.pvp.modifier = 1;
    const hp = ${JSON.stringify(hp)};
    state.pvp.slots.forEach((p, i) => { p.guess = ${JSON.stringify(guesses)}[i]; if (hp[i] !== undefined) p.hp = p.roundStartHp = hp[i]; });
    pvpPrepareActivePhase();
    pvpClearAutoTimer();
  `);
  if (stopAtCritical) return run;
  run(`
    while (state.pvp.stage === "reveal") pvpAdvanceReveal();
    pvpClearAutoTimer();
    state.pvp.slots.forEach((p) => { if (!p.eliminated) { p.activeChoiceId = "skip"; p.activeTargetId = null; } });
  `);
  return run;
}

// resolve the ARTIFACTS and play the whole reveal at once
const resolve = `pvpResolveActives(); while (state.pvp.stage === "reveal") pvpAdvanceReveal(); pvpClearAutoTimer();`;

test("a player knocked out by an ARTIFACT still counts for the final TARGET", () => {
  const run = table([10, 50, 90], { hp: [100, 2, 100] });
  run(`state.pvp.slots[0].activeChoiceId = "pulse"; state.pvp.slots[0].activeGuaranteeThisRound = true; ${resolve}`);
  assert.equal(run("state.pvp.slots[1].eliminated"), true);
  assert.equal(run("state.pvp.finalTarget"), 50);
});

test("an Inverted Cross takes a guess out of the final TARGET", () => {
  const run = table([10, 50, 90]);
  run(`const p = state.pvp.slots[0]; p.activeChoiceId = "jam"; p.activeTargetId = state.pvp.slots[2].id; p.activeGuaranteeThisRound = true; ${resolve}`);
  assert.equal(run("state.pvp.finalTarget"), 30);
});

test("everyone falls together: the least SOUL at the round's start wins", () => {
  const run = table([0, 100, 100], { hp: [20, 5, 10] });
  run(resolve);
  assert.equal(run("state.pvp.stage"), "ended");
  assert.equal(run("JSON.stringify(state.pvp.winners)"), run("JSON.stringify([state.pvp.slots[1].id])"));
  assert.equal(run("state.pvp.winReason.kind"), "lowestSoul");
});

test("even in SOUL: the guess closest to the final TARGET wins, then the win is shared", () => {
  // TARGET ceil(200/3) = 67: 100 is 33 away, 0 is 67 away
  let run = table([40, 60, 0], { hp: [5, 5, 50] });
  // TARGET ceil(100/3) = 34: 40 is 6 away, 60 is 26 away; seat 3 is knocked out too (34 damage)
  run(`state.pvp.slots[2].hp = state.pvp.slots[2].roundStartHp = 5; ${resolve}`);
  assert.equal(run("state.pvp.winReason.kind"), "closest");
  assert.equal(run("state.pvp.winners[0]"), run("state.pvp.slots[0].id"));
  run = table([20, 20], { hp: [5, 5] });
  run(`state.pvp.modifier = 3; ${resolve}`);
  assert.equal(run("state.pvp.winReason.kind"), "shared");
  assert.equal(run("state.pvp.winners.length"), 2);
});

test("the clock fills a missing guess with 50 and a missing ARTIFACT is lost without the Skip bonus", () => {
  const run = table([10, 20]);
  run(`
    state.pvp.stage = "guess";
    state.pvp.slots[0].guess = null;
    pvpTimerExpired();
    pvpClearAutoTimer();
  `);
  assert.equal(run("state.pvp.slots[0].guess"), 50);
  assert.equal(run("state.pvp.slots[0].autoGuess"), true);
  run(`state.pvp.slots[0].activeChoiceId = null; state.pvp.slots[1].activeChoiceId = "skip"; pvpTimerExpired(); while (state.pvp.stage === "reveal") pvpAdvanceReveal(); pvpClearAutoTimer();`);
  assert.equal(run("state.pvp.slots[0].activeTimedOut"), true);
  assert.equal(run("state.pvp.slots[0].activeGuaranteeNextRound"), false);
  assert.equal(run("state.pvp.slots[1].activeGuaranteeNextRound"), true);
});

test("a win counts for the session and buys a face reroll; Archangels need 8 wins", () => {
  const run = table([10, 20]);
  run(`
    const player = state.pvp.slots[0];
    player.human = true;
    player.remoteId = "phone-1";
    pvpEndGame([player], { kind: "last", round: 1 });
  `);
  assert.equal(run("pvpWins(state.pvp.slots[0])"), 1);
  assert.equal(run("pvpRerollFace(state.pvp.slots[0], 'archangel')"), false);
  const before = run("state.pvp.slots[0].image");
  assert.equal(run("pvpRerollFace(state.pvp.slots[0], 'goetic')"), true);
  // the new face waits on the phone for BIND or DISCARD; the old one stays until then
  assert.equal(run("state.pvp.slots[0].image"), before);
  assert.match(run("pvpPublicState().players[0].pendingFace.image"), /goetic-stickmen-72/);
  assert.ok(run("pvpPublicState().players[0].pendingFace.name").length > 0);
  assert.equal(run("pvpRerollFace(state.pvp.slots[0], 'goetic')"), false, "no reroll left, and one is waiting");
  assert.equal(run("pvpApplyPhoneCommand(state.pvp.slots[0], 'bindFace')"), true);
  assert.match(run("state.pvp.slots[0].image"), /goetic-stickmen-72/);
  assert.equal(run("pvpPublicState().players[0].pendingFace"), null);
  run(`Object.assign(pvpSessionEntry(state.pvp.slots[0]), { wins: 8, rerolls: 2 }); pvpRerollFace(state.pvp.slots[0], 'archangel'); pvpApplyPhoneCommand(state.pvp.slots[0], 'bindFace')`);
  assert.match(run("state.pvp.slots[0].image"), /archangels/);
  // DISCARD keeps the face, the reroll is spent
  run(`pvpRerollFace(state.pvp.slots[0], 'goetic'); pvpApplyPhoneCommand(state.pvp.slots[0], 'discardFace')`);
  assert.match(run("state.pvp.slots[0].image"), /archangels/);
  assert.equal(run("pvpSessionEntry(state.pvp.slots[0]).rerolls"), 0);
  // Play Again keeps the player, the face and the wins
  run("pvpRematch()");
  assert.equal(run("state.pvp.stage"), "lobby");
  assert.equal(run("state.pvp.slots[0].remoteId"), "phone-1");
  assert.match(run("state.pvp.slots[0].image"), /archangels/);
  assert.equal(run("pvpWins(state.pvp.slots[0])"), 8);
  assert.equal(run("state.pvp.slots[1]"), null);
});

test("a CRITICAL on the first TARGET hits as soon as the guesses are shown, before the ARTIFACTS", () => {
  const run = table([10, 50, 90], { stopAtCritical: true });
  assert.equal(run("state.pvp.stage"), "reveal");
  assert.equal(run("state.pvp.reveal.phase"), "critical");
  assert.equal(run("state.pvp.slots[1].activeOptions.length"), 0, "no ARTIFACTS yet");
  // the damage is done, the screens show it at the damage step
  assert.equal(run("state.pvp.slots[0].hp"), 95);
  assert.equal(run("state.pvp.slots[2].hp"), 95);
  assert.equal(run("state.pvp.slots[1].hp"), 100);
  assert.equal(run("pvpPublicState().players[0].hp"), 100);
  assert.equal(run("pvpPublicState().revealPhase"), "critical");
  run("pvpAdvanceReveal(); pvpAdvanceReveal(); pvpClearAutoTimer();");
  assert.equal(run("pvpPublicState().players[0].hp"), 95);
  run("pvpAdvanceReveal(); pvpClearAutoTimer();");
  assert.equal(run("state.pvp.stage"), "active");
  assert.equal(run("state.pvp.slots[1].activeOptions.length"), 2);
  // the final TARGET is the same: the second CRITICAL hits too, and the round lists both
  run(`state.pvp.slots.forEach((p) => { p.activeChoiceId = "skip"; }); ${resolve}`);
  assert.equal(run("state.pvp.finalTarget"), 50);
  assert.equal(run("state.pvp.slots[0].hp"), 100 - 5 - 5 - 40);
  assert.equal(run("state.pvp.activeResults.filter((line) => /hit CRITICAL/.test(line)).length"), 2);
  assert.equal(run("state.pvp.activeResults.filter((line) => /hit FINAL CRITICAL/.test(line)).length"), 2);
});

test("a player knocked out by the first CRITICAL chooses no ARTIFACT, and their guess still counts", () => {
  const run = table([10, 50, 90], { hp: [4, 100, 100] });
  assert.equal(run("state.pvp.stage"), "active");
  assert.equal(run("state.pvp.slots[0].eliminated"), true);
  assert.equal(run("state.pvp.slots[0].activeOptions.length"), 0);
  assert.equal(run("pvpAllActivesReady()"), true);
  run(resolve);
  assert.equal(run("state.pvp.finalTarget"), 50, "10, 50 and 90 still make 50");
});

test("the first CRITICAL can end the game before the ARTIFACTS", () => {
  // TARGET ceil(99 / 2) = 50: seat 1 hits it, seat 2 has 3 SOUL left
  const run = table([50, 49], { hp: [100, 3] });
  assert.equal(run("state.pvp.stage"), "ended");
  assert.equal(run("state.pvp.winners[0]"), run("state.pvp.slots[0].id"));
  assert.equal(run("state.pvp.winReason.kind"), "last");
});

test("the first phone at the table is the Archdemon: its commands run the table, others' do not", () => {
  const run = table([10, 20, 30]);
  run(`
    state.pvp = pvpInitialState(pvpNewSession(), 4);
    state.pvp.session.timerSeconds = 0;
    pvpImportRemotePlayers([{ id: "phone-a", name: "Ann" }, { id: "phone-b", name: "Bob" }]);
  `);
  assert.equal(run("pvpArchdemon().remoteId"), "phone-a");
  assert.equal(run("pvpPublicState().archdemonId"), "phone-a");
  // Bob's buttons do nothing; Ann's add a seat and start the game
  assert.equal(run(`pvpImportCommands([{ id: "phone-b", commands: [{ seq: 1, command: "seatAdd" }] }])`), false);
  assert.equal(run("state.pvp.slots.length"), 4);
  assert.equal(run(`pvpImportCommands([{ id: "phone-a", commands: [{ seq: 5, command: "seatAdd" }, { seq: 6, command: "clock" }] }])`), true);
  assert.equal(run("state.pvp.slots.length"), 5);
  assert.equal(run("state.pvp.session.timerSeconds"), 30);
  // a command is applied once
  run(`pvpImportCommands([{ id: "phone-a", commands: [{ seq: 5, command: "seatAdd" }, { seq: 6, command: "clock" }] }])`);
  assert.equal(run("state.pvp.slots.length"), 5);
  run(`pvpImportCommands([{ id: "phone-a", commands: [{ seq: 7, command: "start" }] }]); pvpClearAutoTimer();`);
  assert.equal(run("state.pvp.stage"), "guess");
  // Ann leaves the table: Bob runs it
  run(`state.pvp.slots[state.pvp.slots.findIndex((p) => p?.remoteId === "phone-a")] = null;`);
  assert.equal(run("pvpArchdemon().remoteId"), "phone-b");
});

test("PvP: an empty seat's DAMNED guesses within reason for the modifier, from round 1", () => {
  const run = table([50, 50], { stopAtCritical: true });
  run(`
    for (const modifier of [0.7, 1, 1.2]) {
      for (const previousAverage of [null, 8, 40]) {
        state.pvp = { modifier, previousAverage, previousTarget: null };
        const sense = previousAverage === null ? 50 * modifier : previousAverage * modifier;
        for (let i = 0; i < 1000; i += 1) {
          const guess = pvpBotGuess({});
          if (!(Math.abs(guess - sense) <= 20 && guess <= 100 * modifier)) throw new Error(modifier + " " + previousAverage + " " + guess);
        }
      }
    }
  `);
});
