"use strict";

// Exploit rig: hands the player a finished build and puts it straight in front of BOSS n, then measures what happens.
//   node scripts/bot/rig.js scenarios.json [--seeds 20] [--seed-name a] [--workers 2] [--out file.json] [--full]
//
// scenarios.json = one scenario or a list:
// {
//   "name": "dagger",
//   "seals": { "p47": 3, "p33": 1 },     SEAL id -> stack (1 = plain, 2 = ELITE I ...), in slot order
//   "demon": 10,                          face Goetic demon n (endless); or "boss": 3 = nth main-game BOSS (random which)
//   "rounds": 30,                         stop after this many rounds
//   "hp": 100, "sin": 30,
//   "guess": "near:4",                    near:N = the fair-target guess plus a random miss of up to N (fast; N is the skill)
//                                         bot = the balance bot's own guess (sees only the screen; slow)
//   "artifacts": ["a15", "a15"],          topped up to this list at the start of every round (an assumption: see chargeArtifacts)
//   "supply": "shop",                     buy the "artifacts" list from the real shop with real rerolls instead of the free
//                                         top-up. USE THIS for any verdict: the top-up makes ARTIFACT builds look far too good
//   "chargeArtifacts": true,              every topped-up ARTIFACT costs its list price; not given when you can't pay
//   "use": "spam:boss",                   none | bot (picks the best use by look-ahead, slow) |
//                                         spam:boss | spam:rich (most BOUNTY) | spam:weak (least SOUL) | spam:any
//   "shop": "none",                       none | elite (spends SIN on ELITES of the owned SEALS, rerolling up to 15 times)
//   "gimmick": "js"                       optional code run in the game before every guess (say so when you use it)
// }
// Slots, SOUL of the DAMNED and prices are those of that depth. A build that needs more slots than the game gives is refused.
const fs = require("node:fs");
const path = require("node:path");
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");

const UNIQUES = 8;

function median(list) {
  if (!list.length) return null;
  const a = list.slice().sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}
const mean = (list) => (list.length ? list.reduce((x, y) => x + y, 0) / list.length : null);
const r1 = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

function playScenario(sc, seed) {
  const { GameVM } = require("./game-vm");
  const { createRng } = require("./rng");
  const { observe } = require("./observe");
  const { TableModel } = require("./predict");
  const { chooseGuess } = require("./guess");
  const { chooseArtifacts } = require("./artifacts");
  const g = new GameVM(seed);
  const rng = createRng(`${seed}:rig`);
  const model = new TableModel();
  const s = g.state;
  g.api.startRun();
  const spawned = sc.boss ? sc.boss - 1 : UNIQUES + (sc.demon || 1) - 1;
  g.run(`(() => {
    const spawned = ${spawned};
    const demons = Math.max(0, spawned - ${UNIQUES});
    state.satanVictoryPlayed = true;
    state.bossKills = spawned;
    state.bossSpawnCount = spawned;
    state.goeticBossKills = demons;
    state.uniqueBossQueue = state.uniqueBossQueue.slice(Math.min(${UNIQUES}, spawned));
    state.goeticBossQueue = state.goeticBossQueue.slice(demons);
    state.eliminations = Math.min(spawned, ${UNIQUES}) * 10 + demons * 6;
    state.round = 1 + Math.min(spawned, ${UNIQUES}) * 7 + demons * 4;
    resetBossKillInterval();
    // a BOSS remembers every round of the run: give it the past it would have at this depth
    for (let i = 1; i < state.round; i += 1) {
      const average = 45 + randomInt(-10, 10);
      const target = Math.ceil(average * 0.8);
      state.gameMemory.push({ playerGuess: target, target, targetModifier: 0.8, targetOffset: 0, tableAverage: average, botAverage: average });
    }
    state.player.passives = [];
    state.player.actives = [];
    const spec = takeNextBossSpec();
    state.bots = [createBot({ boss: true, bossSpec: spec })];
    fillBots();
  })()`);
  const wanted = Object.entries(sc.seals || {});
  g.run(`(${JSON.stringify(wanted)}).forEach(([id, stack]) => {
    if (!ITEMS[id] || ITEMS[id].type !== "passive") throw new Error("no such SEAL: " + id);
    const item = itemCopy(id); item.stack = stack; state.player.passives.push(item);
  }); refreshMimicTarget();`);
  const slots = [g.run("ownedSealSlotCount()"), g.run("passiveLimit()")];
  if (slots[0] > slots[1]) throw new Error(`build needs ${slots[0]} slots, only ${slots[1]} open at this depth`);
  s.player.hp = sc.hp || 100;
  s.player.credits = sc.sin ?? 30;
  g.run("rerollShop(); beginRound();");

  const out = { seed, rounds: 0, died: false, stuckAt: null, hp: [], sin: [], sinEarned: 0, kills: 0, bossKills: 0, lifetimes: [], bossDamage: 0, bossMaxHp: 0, damage: 0, maxBounty: 0, maxMemory: 0, crits: 0, massacres: 0, artifactsUsed: 0, artifactSin: 0, elites: 0, peakBossHit: 0, weird: [], deathBy: null };
  const alive = new Map();
  const maxRounds = sc.rounds || 30;
  const startKills = s.bossKills;
  const startElims = s.eliminations;
  const [guessMode, guessArg] = String(sc.guess || "near:4").split(":");
  const [useMode, useArg] = String(sc.use || "none").split(":");

  while (!s.gameOver && out.rounds < maxRounds && !s.finalBossPhase) {
    out.rounds += 1;
    s.bots.forEach((bot) => {
      if (bot.isBoss && bot.hp > 0 && !bot.eliminated && !alive.has(bot.id)) alive.set(bot.id, { from: out.rounds, maxHp: bot.maxHp });
    });
    if (sc.shop === "elite") {
      for (let i = 0; i < 15; i += 1) {
        const owned = new Set(s.player.passives.map((item) => item.id));
        for (let k = 0; k < s.shop.length; k += 1) {
          const slot = s.shop[k];
          if (!slot || slot.sold || slot.item.type !== "passive" || !owned.has(slot.item.id)) continue;
          if (g.api.shopPrice(slot.item) > s.player.credits) continue;
          const before = s.player.passives.reduce((sum, item) => sum + (item.stack || 1), 0);
          g.api.buy(k);
          if (s.player.passives.reduce((sum, item) => sum + (item.stack || 1), 0) > before) out.elites += 1;
        }
        if (g.api.rerollCost() * 4 > s.player.credits) break;
        const cost = g.api.rerollCost();
        g.api.reroll();
        if (cost > 0 && s.player.hp <= 0) break;
      }
    }
    if (sc.supply === "shop") {
      for (let i = 0; i < 10; i += 1) {
        for (let k = 0; k < s.shop.length; k += 1) {
          const slot = s.shop[k];
          if (!slot || slot.sold || slot.item.type === "passive" || !(sc.artifacts || []).includes(slot.item.id)) continue;
          if (s.player.actives.length >= g.run("activeInventoryLimit()") || g.api.shopPrice(slot.item) > s.player.credits) continue;
          const before = s.player.credits;
          g.api.buy(k);
          out.artifactSin += before - s.player.credits;
        }
        const cost = g.api.rerollCost();
        if (s.player.actives.length >= g.run("activeInventoryLimit()") || cost > 8 || cost + 3 > s.player.credits) break;
        g.api.reroll();
        if (s.gameOver || s.player.hp <= 0) break;
      }
    }
    const have = s.player.actives.map((item) => item.id);
    for (const id of sc.supply === "shop" ? [] : sc.artifacts || []) {
      const at = have.indexOf(id);
      if (at >= 0) {
        have.splice(at, 1);
        continue;
      }
      if (s.player.actives.length >= g.run("activeInventoryLimit()")) break;
      const price = g.items[id].price || 0;
      if (sc.chargeArtifacts) {
        if (s.player.credits < price) continue;
        s.player.credits -= price;
        out.artifactSin += price;
      }
      g.run(`state.player.actives.push(itemCopy(${JSON.stringify(id)}))`);
    }
    if (sc.gimmick) g.run(sc.gimmick);

    const hpBefore = new Map(s.bots.map((bot) => [bot.id, { hp: bot.hp, isBoss: bot.isBoss, maxHp: bot.maxHp }]));
    let guess;
    if (guessMode === "bot") {
      guess = chooseGuess(g, observe(g), model, { rng, seedBase: seed, safeHp: 40 }).guess;
    } else {
      // where the TARGET would land with your own guess in it, before SEALS / ARTIFACTS move anything
      const live = s.bots.filter((bot) => !bot.eliminated && bot.hp > 0);
      const sum = live.reduce((acc, bot) => acc + (bot.plannedGuess ?? 50), 0);
      let fair = 40;
      for (let i = 0; i < 30; i += 1) fair = Math.ceil(((sum + fair) / (live.length + 1)) * s.roundState.targetModifier + (s.roundState.targetOffset || 0));
      const miss = Number(guessArg || 0);
      guess = Math.max(0, Math.min(100, fair + rng.int(-miss, miss)));
    }
    if (!g.api.guess(guess) && !s.gameOver) throw new Error(`guess refused in round ${s.round} (stage ${s.stage})`);
    if (s.stage === "active" && useMode !== "none") {
      if (useMode === "bot") {
        const art = chooseArtifacts(g, observe(g), { build: null, bossPrep: false }, { rng, seedBase: seed, safeHp: 40 });
        out.artifactsUsed += art ? art.used.length : 0;
      } else {
        for (let i = 0; i < s.player.actives.length; ) {
          if (g.run("activeUseLimit()") - (s.roundState.activeUses || 0) <= 0) break;
          const live = s.bots.filter((bot) => !bot.eliminated && bot.hp > 0);
          const order = live.slice().sort((a, b) => {
            if (useArg === "boss") return Number(b.isBoss) - Number(a.isBoss) || b.hp - a.hp;
            if (useArg === "rich") return (b.reward || 0) - (a.reward || 0);
            if (useArg === "weak") return a.hp - b.hp;
            return 0;
          });
          if (g.api.use(i, order.map((bot) => bot.id))) out.artifactsUsed += 1;
          else i += 1;
        }
      }
    }
    if (s.stage === "active") g.api.ready();

    // what the round did
    let bossHit = 0;
    s.bots.forEach((bot) => {
      const before = hpBefore.get(bot.id);
      if (!before) return;
      const lost = Math.max(0, before.hp - Math.max(0, bot.hp));
      out.damage += lost;
      if (before.isBoss) {
        bossHit += lost;
        out.peakBossHit = Math.max(out.peakBossHit, lost / before.maxHp);
      }
      out.maxBounty = Math.max(out.maxBounty, Number.isFinite(bot.reward) ? bot.reward : 0);
      out.maxMemory = Math.max(out.maxMemory, (bot.memory || []).length);
    });
    out.bossDamage += bossHit;
    if (s.roundState.criticalHitKeys?.has?.("player")) out.crits += 1;
    if ((s.roundState.eliminationsThisRound || 0) >= 5) out.massacres += 1;
    out.sinEarned += s.roundState.earnedSinThisRound || 0;
    out.hp.push(s.player.hp);
    out.sin.push(Math.floor(s.player.credits));
    alive.forEach((boss, id) => {
      const bot = s.bots.find((candidate) => candidate.id === id);
      if (bot && !bot.eliminated && bot.hp > 0) return;
      out.lifetimes.push(out.rounds - boss.from + 1);
      alive.delete(id);
    });
    [["hp", s.player.hp], ["sin", s.player.credits], ...s.bots.map((bot) => ["bot hp", bot.hp])].forEach(([what, value]) => {
      if (!Number.isFinite(value) && !(what === "bot hp" && value === Infinity)) out.weird.push(`${what}=${value} in round ${s.round}`);
    });
    if (s.gameOver || s.player.hp <= 0) {
      out.died = true;
      out.deathBy = (s.playerDamageSources || []).filter((x) => x.amount > 0 && x.kind !== "saved").sort((a, b) => b.amount - a.amount).slice(0, 3).map((x) => `${x.source}: ${Math.ceil(x.amount)}`);
      break;
    }
    if (guessMode === "bot" && Number.isFinite(s.roundState.tableAverage)) {
      const guesses = s.bots.filter((bot) => Number.isFinite(s.roundState.botEffectiveGuesses.get(bot.id))).map((bot) => ({ id: bot.id, type: bot.type, isBoss: Boolean(bot.isBoss), guess: s.roundState.botEffectiveGuesses.get(bot.id) }));
      model.observeRound({ target: s.roundState.target, tableAverage: s.roundState.tableAverage, modifier: s.roundState.targetModifier, offset: s.roundState.targetOffset || 0, playerGuess: s.roundState.playerEffectiveGuess, botAverage: guesses.length ? guesses.reduce((a, b) => a + b.guess, 0) / guesses.length : s.roundState.tableAverage, guesses });
    }
    g.api.next();
  }
  out.bossKills = s.bossKills - startKills;
  out.kills = s.eliminations - startElims;
  out.bossesStanding = alive.size;
  out.endHp = s.player.hp;
  out.endSin = Math.floor(s.player.credits);
  out.endStacks = Object.fromEntries(s.player.passives.map((item) => [item.id, item.stack || 1]));
  out.sealStats = JSON.parse(JSON.stringify(s.sealStats || {}));
  return out;
}

function summarize(sc, runs) {
  const ok = runs.filter((run) => !run.error);
  const rounds = ok.reduce((sum, run) => sum + run.rounds, 0) || 1;
  const seals = {};
  ok.forEach((run) => Object.entries(run.sealStats).forEach(([id, stats]) => {
    const entry = seals[id] || (seals[id] = {});
    Object.entries(stats).forEach(([key, value]) => {
      if (typeof value === "number") entry[key] = (entry[key] || 0) + value / rounds;
    });
  }));
  Object.values(seals).forEach((entry) => Object.keys(entry).forEach((key) => { entry[key] = r1(entry[key]); }));
  return {
    name: sc.name,
    at: sc.boss ? `boss ${sc.boss}` : `demon ${sc.demon || 1}`,
    runs: ok.length,
    errors: runs.filter((run) => run.error).map((run) => `${run.seed}: ${run.error}`).slice(0, 3),
    died: `${ok.filter((run) => run.died).length}/${ok.length}`,
    rounds: r1(mean(ok.map((run) => run.rounds))),
    bossKills: r1(mean(ok.map((run) => run.bossKills))),
    bossKillsRange: ok.length ? [Math.min(...ok.map((run) => run.bossKills)), Math.max(...ok.map((run) => run.bossKills))] : null,
    bossLifetime: median(ok.flatMap((run) => run.lifetimes)), // of the BOSSES that fell
    bossesStanding: r1(mean(ok.map((run) => run.bossesStanding))),
    bossDmgPerRound: r1(ok.reduce((sum, run) => sum + run.bossDamage, 0) / rounds),
    peakBossHitPct: r1(Math.max(0, ...ok.map((run) => run.peakBossHit)) * 100),
    killsPerRound: r1(ok.reduce((sum, run) => sum + run.kills, 0) / rounds),
    sinPerRound: r1(ok.reduce((sum, run) => sum + run.sinEarned, 0) / rounds),
    endSin: median(ok.map((run) => run.endSin)),
    endHp: median(ok.map((run) => run.endHp)),
    maxBounty: Math.max(0, ...ok.map((run) => run.maxBounty)),
    crits: r1((ok.reduce((sum, run) => sum + run.crits, 0) / rounds) * 100),
    artifactsPerRound: r1(ok.reduce((sum, run) => sum + run.artifactsUsed, 0) / rounds),
    elitesBought: r1(mean(ok.map((run) => run.elites))),
    weird: [...new Set(ok.flatMap((run) => run.weird))].slice(0, 5),
    sealsPerRound: seals
  };
}

module.exports = { playScenario, summarize };

if (!isMainThread) {
  parentPort.on("message", (job) => {
    if (job === "stop") return process.exit(0);
    let run;
    try {
      run = playScenario(job.sc, job.seed);
    } catch (error) {
      run = { seed: job.seed, error: String(error?.stack || error).split("\n").slice(0, 3).join(" | ") };
    }
    parentPort.postMessage({ si: job.si, run });
    return undefined;
  });
} else if (require.main === module) {
  const argv = process.argv.slice(2);
  const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  const list = [].concat(JSON.parse(fs.readFileSync(argv[0], "utf8")));
  const seeds = Number(opt("--seeds", 20));
  const seedName = opt("--seed-name", "rig");
  const jobs = list.flatMap((sc, si) => Array.from({ length: seeds }, (_, k) => ({ sc, si, seed: `${seedName}-${k}` })));
  const results = list.map(() => []);
  let next = 0;
  let done = 0;
  const count = Math.min(Number(opt("--workers", 2)), jobs.length);
  for (let w = 0; w < count; w += 1) {
    const worker = new Worker(__filename);
    const give = () => worker.postMessage(next < jobs.length ? jobs[next++] : "stop");
    worker.on("message", ({ si, run }) => {
      results[si].push(run);
      done += 1;
      give();
      if (done === jobs.length) {
        const table = list.map((sc, i) => summarize(sc, results[i]));
        table.forEach((row) => {
          const { sealsPerRound, ...rest } = row;
          console.log(JSON.stringify(rest));
          console.log("   SEALS per round: " + Object.entries(sealsPerRound).map(([id, stats]) => `${id} ${Object.entries(stats).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(", ")}`).join(" | "));
        });
        const file = opt("--out", null);
        if (file) {
          fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
          fs.writeFileSync(file, JSON.stringify(list.map((sc, i) => ({ scenario: sc, summary: table[i], runs: argv.includes("--full") ? results[i] : undefined })), null, 1));
        }
      }
    });
    give();
  }
}
