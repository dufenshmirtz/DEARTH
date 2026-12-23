"use strict";

/* ---------- Records ----------
   Two stores, both shown on the Records screen (the Relic Wall, renderRecordsMenu in 09-rendering):
   - best values of one run: localStorage ARCADE_RECORDS_STORAGE_KEY (defaultArcadeRecords), raised by
     updateArcadeRecordsFromCurrentRun on every save and at game over;
   - lifetime numbers: localStorage RECORDS_LIFETIME_STORAGE_KEY (defaultLifetimeRecords): Guess quality,
     how often each SEAL / ARTIFACT / build was played, who killed you, SIN earned, pacts, runs.
   Lifetime counters the Collection already keeps (games beaten, DAMNED / demons / Yannis eliminated,
   CRITICALS in a row, most SIN held...) are read from there (loadCollectionProgress).

   Two qualities, both scored 100 x GUESS_QUALITY_STEP ^ distance (only an exact guess scores 100; a CRITICAL
   from a widened range scores by its real distance like any other guess), shown as the average rounded down:
   - Guess quality: the number you typed against the TARGET as it was first revealed, before any ARTIFACT or
     reveal SEAL moved it (run stats firstGuess*, lifetime firstGuess* / recentFirstGuesses,
     record bestRunFirstGuessQuality)
   - Submit quality: your final guess against the final TARGET, after every ARTIFACT (run stats guess*,
     lifetime guess* / recentGuesses, record bestRunGuessQuality; the keys are older than the name) */

const RECORDS_LIFETIME_STORAGE_KEY = "dearthRecordsLifetimeV1";
const GUESS_QUALITY_STEP = 0.9; // each step away from the TARGET keeps 90% of the score
const GUESS_QUALITY_RECENT = 100; // "last 100 guesses"
const GUESS_QUALITY_MIN_RUN_GUESSES = 10; // a run needs this many guesses to set Best run Guess quality
const DEEPEST_DESCENT_ROUND_SPAN = 1000; // deepestDescent.value = depth x 1000 + round

function emptyRecord(extra = {}) {
  return { value: 0, ...extra };
}

function defaultRunStats() {
  return {
    overallDamage: 0,
    currentRoundDamage: 0,
    singleRoundDamage: 0,
    pentakills: 0,
    // the most DAMNED knocked out in one round
    roundKOs: 0,
    criticals: 0,
    guessSum: 0,
    guessRounds: 0,
    firstGuessSum: 0,
    firstGuessRounds: 0,
    currentRoundSealDamage: {},
    maxSealRoundDamage: emptyRecord({ id: "", name: "" }),
    highestEliteLevel: emptyRecord({ id: "", name: "" }),
    sealPlays: {},
    artifactPlays: {},
    // SEALS that have been in a slot this run (each counts once per run for Most played SEAL)
    sealsSeen: {},
    // the 8 BOSSES were beaten, and the build held at that moment (Records > Builds)
    won: false,
    wonBuild: ""
  };
}

function normalizeRunStats(stats) {
  const base = defaultRunStats();
  const source = stats && typeof stats === "object" ? stats : {};
  const count = (value) => Math.max(0, Math.floor(Number(value) || 0));
  const object = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});
  return {
    ...base,
    ...source,
    overallDamage: Math.max(0, Math.ceil(Number(source.overallDamage) || 0)),
    currentRoundDamage: Math.max(0, Math.ceil(Number(source.currentRoundDamage) || 0)),
    singleRoundDamage: Math.max(0, Math.ceil(Number(source.singleRoundDamage) || 0)),
    pentakills: count(source.pentakills),
    roundKOs: count(source.roundKOs),
    criticals: count(source.criticals),
    guessSum: count(source.guessSum),
    guessRounds: count(source.guessRounds),
    firstGuessSum: count(source.firstGuessSum),
    firstGuessRounds: count(source.firstGuessRounds),
    currentRoundSealDamage: object(source.currentRoundSealDamage),
    maxSealRoundDamage:
      source.maxSealRoundDamage && typeof source.maxSealRoundDamage === "object"
        ? { ...emptyRecord({ id: "", name: "" }), ...source.maxSealRoundDamage }
        : base.maxSealRoundDamage,
    highestEliteLevel:
      source.highestEliteLevel && typeof source.highestEliteLevel === "object"
        ? { ...emptyRecord({ id: "", name: "" }), ...source.highestEliteLevel }
        : base.highestEliteLevel,
    sealPlays: object(source.sealPlays),
    artifactPlays: object(source.artifactPlays),
    sealsSeen: object(source.sealsSeen),
    won: Boolean(source.won),
    wonBuild: typeof source.wonBuild === "string" ? source.wonBuild : ""
  };
}

function ensureRunStats() {
  state.runStats = normalizeRunStats(state.runStats);
  return state.runStats;
}

/* ---------- best values of one run ---------- */
function defaultArcadeRecords() {
  return {
    // how far a run went (deepestDescentDepth) and the build you had when you got there
    deepestDescent: emptyRecord({ depth: 0, demons: 0, bosses: 0, round: 0, build: [], artifacts: [] }),
    mostEliminations: emptyRecord(),
    mostBossEliminations: emptyRecord(),
    mostOverallDamage: emptyRecord(),
    mostSingleRoundDamage: emptyRecord(),
    highestRoundReached: emptyRecord(),
    mostPentakills: emptyRecord(),
    mostRoundEliminations: emptyRecord(),
    mostCriticals: emptyRecord(),
    bestRunFirstGuessQuality: emptyRecord({ guesses: 0 }),
    bestRunGuessQuality: emptyRecord({ guesses: 0 }),
    // lower is better (RECORD_LOWER_IS_BETTER): the round the 8th BOSS fell
    fastestWin: emptyRecord(),
    mostOverallSealDamage: emptyRecord({ id: "", name: "" }),
    mostRoundSealDamage: emptyRecord({ id: "", name: "" }),
    highestEliteLevel: emptyRecord({ id: "", name: "" })
  };
}

const RECORD_LOWER_IS_BETTER = new Set(["fastestWin"]);

function normalizeRecord(record, fallback) {
  const source = record && typeof record === "object" ? record : {};
  return { ...fallback, ...source, value: Math.max(0, Math.ceil(Number(source.value) || 0)) };
}

function normalizeArcadeRecords(records) {
  const defaults = defaultArcadeRecords();
  const source = records && typeof records === "object" ? records : {};
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, normalizeRecord(source[key], fallback)]));
}

function loadArcadeRecords() {
  try {
    const raw = window.localStorage?.getItem(ARCADE_RECORDS_STORAGE_KEY);
    return normalizeArcadeRecords(raw ? JSON.parse(raw) : null);
  } catch (error) {
    return defaultArcadeRecords();
  }
}

function saveArcadeRecords(records) {
  try {
    window.localStorage?.setItem(ARCADE_RECORDS_STORAGE_KEY, JSON.stringify(normalizeArcadeRecords(records)));
  } catch (error) {}
}

function bestOverallSealDamageEntry() {
  const stats = state.sealStats && typeof state.sealStats === "object" ? state.sealStats : {};
  return Object.entries(stats).reduce(
    (best, [id, sealStats]) => {
      const value = Math.max(0, Math.ceil(Number(sealStats?.damage) || 0));
      if (value <= best.value) return best;
      return { value, id, name: ITEMS[id]?.name || id || "SEAL" };
    },
    emptyRecord({ id: "", name: "" })
  );
}

function recordBeats(key, value, current) {
  if (value <= 0) return false;
  if (RECORD_LOWER_IS_BETTER.has(key)) return current <= 0 || value < current;
  return value > current;
}

function updateRecordIfHigher(records, key, candidate) {
  const current = records[key] || emptyRecord();
  const value = Math.max(0, Math.ceil(Number(candidate?.value) || 0));
  if (!recordBeats(key, value, Math.max(0, Math.ceil(Number(current.value) || 0)))) return;
  records[key] = { ...current, ...candidate, value };
}

// the unique BOSSES beaten this run (Petros counts once both twins are down)
function uniqueBossesBeatenThisRun() {
  const kills = Array.isArray(state.collectionRun?.uniqueKills) ? state.collectionRun.uniqueKills : [];
  return UNIQUE_BOSS_KEYS.filter((key) => (key === "petros" ? kills.includes("petros") && kills.includes("pavlos") : kills.includes(key))).length;
}

// depth: the unique BOSSES beaten (0-8), then +1 for every Goetic demon slain after them
function deepestDescentDepth() {
  return uniqueBossesBeatenThisRun() + Math.max(0, Math.floor(Number(state.goeticBossKills) || 0));
}

// the SEALS (with ELITE level) and ARTIFACTS held right now
function currentBuildSnapshot() {
  const build = (state.player?.passives || [])
    .filter((item) => item?.id)
    .map((item) => ({ id: item.id, elite: isSelfStackingSeal(item) ? 0 : Math.max(0, (item.stack || 1) - 1) }));
  const artifacts = (state.player?.actives || []).filter((item) => item?.id).map((item) => item.id);
  return { build, artifacts };
}

// Submit quality of this run
function runGuessQuality(stats = ensureRunStats()) {
  return guessQualityValue(stats.guessSum, stats.guessRounds);
}

// Guess quality of this run (what you typed against the TARGET as first revealed)
function runFirstGuessQuality(stats = ensureRunStats()) {
  return guessQualityValue(stats.firstGuessSum, stats.firstGuessRounds);
}

// what this run has reached for each record. Best run Guess quality only counts a finished run.
function currentRunRecordCandidates({ final = Boolean(state.gameOver) } = {}) {
  const stats = ensureRunStats();
  const depth = deepestDescentDepth();
  const round = Math.max(0, Math.floor(Number(state.round) || 0));
  const runQuality = runGuessQuality(stats);
  const runFirstQuality = runFirstGuessQuality(stats);
  return {
    deepestDescent: {
      value: depth * DEEPEST_DESCENT_ROUND_SPAN + Math.min(round, DEEPEST_DESCENT_ROUND_SPAN - 1),
      depth,
      demons: Math.max(0, Math.floor(Number(state.goeticBossKills) || 0)),
      bosses: uniqueBossesBeatenThisRun(),
      round,
      ...currentBuildSnapshot()
    },
    mostEliminations: { value: state.eliminations || 0 },
    mostBossEliminations: { value: state.bossKills || 0 },
    mostOverallDamage: { value: stats.overallDamage || 0 },
    mostSingleRoundDamage: { value: stats.singleRoundDamage || 0 },
    highestRoundReached: { value: round },
    mostPentakills: { value: stats.pentakills || 0 },
    mostRoundEliminations: { value: stats.roundKOs || 0 },
    mostCriticals: { value: stats.criticals || 0 },
    bestRunFirstGuessQuality:
      final && stats.firstGuessRounds >= GUESS_QUALITY_MIN_RUN_GUESSES && runFirstQuality !== null
        ? { value: runFirstQuality, guesses: stats.firstGuessRounds }
        : { value: 0 },
    bestRunGuessQuality:
      final && stats.guessRounds >= GUESS_QUALITY_MIN_RUN_GUESSES && runQuality !== null
        ? { value: runQuality, guesses: stats.guessRounds }
        : { value: 0 },
    fastestWin: { value: Math.max(0, Math.floor(Number(state.collectionRun?.beatenRound) || 0)) },
    mostOverallSealDamage: bestOverallSealDamageEntry(),
    mostRoundSealDamage: stats.maxSealRoundDamage || emptyRecord({ id: "", name: "" }),
    highestEliteLevel: stats.highestEliteLevel || emptyRecord({ id: "", name: "" })
  };
}

function updateArcadeRecordsFromCurrentRun(options = {}) {
  if (state.mode !== "arcade") return;
  const records = loadArcadeRecords();
  Object.entries(currentRunRecordCandidates(options)).forEach(([key, candidate]) => updateRecordIfHigher(records, key, candidate));
  saveArcadeRecords(records);
}

// the records as they stood when this run began (kept in the run's save), so the death card can say
// which ones this run broke
function snapshotRecordsAtRunStart() {
  state.recordsAtRunStart = loadArcadeRecords();
}

// short names for the death card, in the order they are listed there
const NEW_RECORD_LABELS = {
  deepestDescent: "Deepest descent",
  highestRoundReached: "Highest round",
  fastestWin: "Fastest win",
  bestRunFirstGuessQuality: "Guess quality",
  bestRunGuessQuality: "Submit quality",
  mostCriticals: "Most CRITICALS",
  mostEliminations: "Most KOs",
  mostBossEliminations: "Most BOSS kills",
  mostOverallDamage: "Total damage in one run",
  mostSingleRoundDamage: "Total damage in one round",
  mostPentakills: "Most MASSACRES",
  mostRoundEliminations: "Most KOs in one round",
  mostOverallSealDamage: "Most damage by one SEAL",
  mostRoundSealDamage: "Most SEAL damage in one round",
  highestEliteLevel: "Highest ELITE level"
};

// a record's value as the player reads it
function recordValueDisplay(key, record) {
  const value = Math.max(0, Math.ceil(Number(record?.value) || 0));
  if (value <= 0) return t("None");
  if (key === "deepestDescent") return deepestDescentText(record);
  if (key === "highestEliteLevel") return eliteLevelText(value);
  if (key === "fastestWin") return t("Round {round}", { round: formatNumber(value) });
  return formatNumber(value);
}

// "5 of 8 BOSSES" until the main game is beaten, then "Demon 12" (the 12th demon slain)
function deepestDescentText(record) {
  const depth = Math.max(0, Math.floor(Number(record?.depth) || 0));
  const demons = Math.max(0, Math.floor(Number(record?.demons) || 0));
  if (demons > 0) return t("Demon {count}", { count: formatNumber(demons) });
  return t("{depth} of {total} BOSSES", { depth: formatNumber(Math.min(depth, UNIQUE_BOSS_KEYS.length)), total: UNIQUE_BOSS_KEYS.length });
}

// records this run beat. A record that was still 0 before the run (a first run) does not count;
// Deepest descent counts only when the run went deeper, not when it lasted longer at the same depth.
function newRecordsThisRun() {
  if (state.mode !== "arcade") return [];
  const before = normalizeArcadeRecords(state.recordsAtRunStart || loadArcadeRecords());
  const reached = currentRunRecordCandidates();
  return Object.keys(NEW_RECORD_LABELS)
    .map((key) => {
      const previousRecord = before[key] || emptyRecord();
      const previous = Math.max(0, Math.ceil(Number(previousRecord.value) || 0));
      const value = Math.max(0, Math.ceil(Number(reached[key]?.value) || 0));
      if (previous <= 0 || !recordBeats(key, value, previous)) return null;
      if (key === "deepestDescent" && (reached[key].depth || 0) <= (previousRecord.depth || 0)) return null;
      return {
        key,
        label: NEW_RECORD_LABELS[key],
        value,
        previous,
        text: recordValueDisplay(key, reached[key]),
        previousText: recordValueDisplay(key, previousRecord),
        name: reached[key]?.name || ""
      };
    })
    .filter(Boolean);
}

function beginRunRoundStats() {
  const stats = ensureRunStats();
  stats.currentRoundDamage = 0;
  stats.currentRoundSealDamage = {};
}

function recordRunDamage(amount) {
  const damage = Math.max(0, Math.ceil(Number(amount) || 0));
  if (damage <= 0 || state.mode !== "arcade") return;
  const stats = ensureRunStats();
  stats.overallDamage += damage;
  stats.currentRoundDamage += damage;
  if (stats.currentRoundDamage > stats.singleRoundDamage) stats.singleRoundDamage = stats.currentRoundDamage;
}

function recordRunSealDamage(id, amount) {
  const damage = Math.max(0, Math.ceil(Number(amount) || 0));
  if (!id || damage <= 0 || state.mode !== "arcade") return;
  const stats = ensureRunStats();
  const next = (Number(stats.currentRoundSealDamage[id]) || 0) + damage;
  stats.currentRoundSealDamage[id] = next;
  if (next > (stats.maxSealRoundDamage?.value || 0)) {
    stats.maxSealRoundDamage = { value: next, id, name: ITEMS[id]?.name || id };
  }
}

// after every KO: the most KOs in one round
function recordRunRoundEliminations(count) {
  if (state.mode !== "arcade") return;
  const stats = ensureRunStats();
  stats.roundKOs = Math.max(stats.roundKOs || 0, Math.floor(Number(count) || 0));
}

function recordRunPentakill() {
  if (state.mode !== "arcade") return;
  ensureRunStats().pentakills += 1;
  collectionNotePentakill();
}

function recordPlayedSeal(id) {
  if (!id || state.mode !== "arcade") return;
  const stats = ensureRunStats();
  stats.sealPlays[id] = (Number(stats.sealPlays[id]) || 0) + 1;
}

function recordPlayedArtifact(id) {
  if (!id || state.mode !== "arcade") return;
  const stats = ensureRunStats();
  stats.artifactPlays[id] = (Number(stats.artifactPlays[id]) || 0) + 1;
  if (!lifetimeRecordsCount()) return;
  const lifetime = loadLifetimeRecords();
  lifetime.artifactUses[id] = (lifetime.artifactUses[id] || 0) + 1;
  saveLifetimeRecords();
}

function recordEliteLevelBought(id, stack) {
  if (!id || state.mode !== "arcade") return;
  const eliteLevel = Math.max(0, Math.floor(Number(stack) || 1) - 1);
  const stats = ensureRunStats();
  if (eliteLevel > (stats.highestEliteLevel?.value || 0)) {
    stats.highestEliteLevel = { value: eliteLevel, id, name: ITEMS[id]?.name || id };
  }
}

/* ---------- Guess quality ---------- */
// only the distance counts: exact = 100, 1 off = 90, 2 off = 81 ... (a CRITICAL that is not exact is not perfect)
function guessQualityScore(distance) {
  const steps = Math.max(0, Math.ceil(Number(distance) || 0));
  return Math.round(100 * Math.pow(GUESS_QUALITY_STEP, steps));
}

// the average score, rounded down (100 only when every guess was exact); null with no guesses
function guessQualityValue(sum, rounds) {
  const count = Math.max(0, Math.floor(Number(rounds) || 0));
  if (count <= 0) return null;
  return Math.max(0, Math.min(100, Math.floor((Number(sum) || 0) / count)));
}

// once per resolved round (applyPenalties): Guess quality, the number you typed against the TARGET as first revealed
function recordRoundFirstGuess(distance) {
  if (state.mode !== "arcade" || !Number.isFinite(Number(distance))) return;
  const score = guessQualityScore(distance);
  const stats = ensureRunStats();
  stats.firstGuessSum += score;
  stats.firstGuessRounds += 1;
  if (!lifetimeRecordsCount()) return;
  const lifetime = loadLifetimeRecords();
  lifetime.firstGuessSum += score;
  lifetime.firstGuessRounds += 1;
  lifetime.recentFirstGuesses.push(score);
  if (lifetime.recentFirstGuesses.length > GUESS_QUALITY_RECENT) lifetime.recentFirstGuesses.splice(0, lifetime.recentFirstGuesses.length - GUESS_QUALITY_RECENT);
  saveLifetimeRecords();
}

// once per resolved round (applyPenalties): Submit quality, your final guess against the final TARGET
function recordRoundGuess(distance, critical) {
  if (state.mode !== "arcade" || !Number.isFinite(Number(distance))) return;
  const score = guessQualityScore(distance);
  const stats = ensureRunStats();
  stats.guessSum += score;
  stats.guessRounds += 1;
  if (critical) stats.criticals += 1;
  if (!lifetimeRecordsCount()) return;
  const lifetime = loadLifetimeRecords();
  lifetime.guessSum += score;
  lifetime.guessRounds += 1;
  lifetime.recentGuesses.push(score);
  if (lifetime.recentGuesses.length > GUESS_QUALITY_RECENT) lifetime.recentGuesses.splice(0, lifetime.recentGuesses.length - GUESS_QUALITY_RECENT);
  saveLifetimeRecords();
}

/* ---------- lifetime records ---------- */
let lifetimeRecordsCache = null;

function defaultLifetimeRecords() {
  return {
    version: 1,
    guessSum: 0,
    guessRounds: 0,
    recentGuesses: [],
    firstGuessSum: 0,
    firstGuessRounds: 0,
    recentFirstGuesses: [],
    runs: 0,
    sinEarned: 0,
    pacts: 0,
    // runs each SEAL was in a slot (once per run), uses of each ARTIFACT
    sealRuns: {},
    artifactUses: {},
    // runs since the winrate is kept (Dec 23 2026), and how many of them beat the 8 BOSSES
    rated: 0,
    wins: 0,
    // by build key (runBuilds): { runs, depth, rated, wins }; depth is the deepest of those runs, runs also
    // holds the ones from before the winrate, so the winrate is wins / rated
    builds: {},
    // who was on the table when you fell: { key: { count, name, image } }
    deaths: {},
    // records broken in the last run that the Records screen has not shown yet
    unseen: []
  };
}

function loadLifetimeRecords() {
  if (lifetimeRecordsCache) return lifetimeRecordsCache;
  const records = defaultLifetimeRecords();
  try {
    const raw = window.localStorage?.getItem(RECORDS_LIFETIME_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === "object") {
      const count = (value) => Math.max(0, Math.floor(Number(value) || 0));
      ["guessSum", "guessRounds", "firstGuessSum", "firstGuessRounds", "runs", "rated", "wins", "sinEarned", "pacts"].forEach((key) => { records[key] = count(saved[key]); });
      ["recentGuesses", "recentFirstGuesses"].forEach((key) => {
        if (Array.isArray(saved[key])) records[key] = saved[key].map((score) => Math.max(0, Math.min(100, count(score)))).slice(-GUESS_QUALITY_RECENT);
      });
      ["sealRuns", "artifactUses"].forEach((group) => {
        const source = saved[group] && typeof saved[group] === "object" ? saved[group] : {};
        Object.entries(source).forEach(([id, value]) => { if (ITEMS[id] && count(value) > 0) records[group][id] = count(value); });
      });
      if (saved.builds && typeof saved.builds === "object") {
        // a build that no longer exists (Poison) is dropped
        const known = new Set(runBuilds().map((build) => build.key));
        Object.entries(saved.builds).forEach(([key, value]) => {
          if (!known.has(key) || !value || typeof value !== "object" || !(count(value.runs) > 0 || count(value.rated) > 0)) return;
          records.builds[key] = { runs: count(value.runs), depth: count(value.depth), rated: count(value.rated), wins: Math.min(count(value.wins), count(value.rated)) };
        });
      }
      if (saved.deaths && typeof saved.deaths === "object") {
        Object.entries(saved.deaths).forEach(([key, value]) => {
          if (value && typeof value === "object" && count(value.count) > 0) {
            records.deaths[key] = { count: count(value.count), name: String(value.name || key), image: typeof value.image === "string" ? value.image : "" };
          }
        });
      }
      if (Array.isArray(saved.unseen)) records.unseen = saved.unseen.filter((key) => typeof key === "string");
    }
  } catch (error) {}
  lifetimeRecordsCache = records;
  return records;
}

function saveLifetimeRecords() {
  if (!lifetimeRecordsCache) return;
  try {
    window.localStorage?.setItem(RECORDS_LIFETIME_STORAGE_KEY, JSON.stringify(lifetimeRecordsCache));
  } catch (error) {}
}

// same rule as the Collection: real arcade runs only (no PvP, no story tutorial, no infinite SIN)
function lifetimeRecordsCount() {
  return typeof collectionCounts === "function" ? collectionCounts() : state.mode === "arcade";
}

// after every render of a run: a SEAL that is new in a slot this run counts one run for it
function recordsNoteSlots() {
  if (state.mode !== "arcade" || !lifetimeRecordsCount()) return;
  const stats = ensureRunStats();
  let changed = false;
  (state.player?.passives || []).forEach((item) => {
    const id = item?.id;
    if (!id || !ITEMS[id] || stats.sealsSeen[id]) return;
    stats.sealsSeen[id] = true;
    const lifetime = loadLifetimeRecords();
    lifetime.sealRuns[id] = (lifetime.sealRuns[id] || 0) + 1;
    changed = true;
  });
  if (changed) saveLifetimeRecords();
}

function recordSinEarned(amount) {
  const gained = Math.max(0, Math.floor(Number(amount) || 0));
  if (gained <= 0 || !lifetimeRecordsCount()) return;
  loadLifetimeRecords().sinEarned += gained;
  saveLifetimeRecords();
}

function recordPactSigned() {
  if (!lifetimeRecordsCount()) return;
  loadLifetimeRecords().pacts += 1;
  saveLifetimeRecords();
}

/* The build a run counts for (Records > Builds; the owner's rules, Dec 23 2026). General SEALS are neutral:
     general  more than half of the SEALS are General (4 of 6)
     then, looking only at the SEALS that are not General:
     hybrid   two builds cover all of them, with 2 or more each: 3 + 3, 4 + 2, 3 + 2 + 1 General, 2 + 2 + 2 General
     a build  more than half of them are of it: 5 + 1, 4 + 1 + 1, 3 + 3 General
     chaotic  nothing above fits: 3 + 2 + 1, 2 + 2 + 2, 6 SEALS of 6 builds
   A run with fewer than RUN_BUILD_MIN_SEALS is no build: "".
   A SEAL of two builds helps the bigger one: the main build takes every SEAL it can, the second counts the rest.
   The Trinity SEALS share a slot, so they count as one SEAL. */
const RUN_BUILD_MIN_SEALS = 3;
const RUN_BUILD_EXTRA = [
  { key: "hybrid", label: "Hybrid" },
  { key: "chaotic", label: "Chaotic" }
];

// every build a run can count for, in the order Records shows them
function runBuilds() {
  return [...SEAL_BUILDS, ...RUN_BUILD_EXTRA];
}

function runBuildKey(passives = state.player?.passives || []) {
  let trinityCounted = false;
  const seals = passives.filter((item) => {
    if (!item?.id) return false;
    if (!TRINITY_SEAL_IDS.has(item.id)) return true;
    if (trinityCounted) return false;
    trinityCounted = true;
    return true;
  });
  const total = seals.length;
  if (total < RUN_BUILD_MIN_SEALS) return "";
  if (seals.filter((item) => sealBuilds(item.id).includes("general")).length > total / 2) return "general";
  const order = SEAL_BUILDS.map((build) => build.key).filter((key) => key !== "general");
  const eliteLevels = (list) => list.reduce((sum, item) => sum + Math.max(0, (item.stack || 1) - 1), 0);
  // the build most of these SEALS share; a tie goes to more ELITE levels, then to SEAL_BUILDS order
  const strongest = (list) =>
    order
      .map((key) => ({ key, seals: list.filter((item) => sealBuilds(item.id).includes(key)) }))
      .sort((a, b) => b.seals.length - a.seals.length || eliteLevels(b.seals) - eliteLevels(a.seals))[0];
  const main = strongest(seals);
  const rest = seals.filter((item) => !main.seals.includes(item));
  const second = strongest(rest);
  const colored = rest.filter((item) => !sealBuilds(item.id).includes("general"));
  if (main.seals.length >= 2 && second.seals.length >= 2 && colored.every((item) => second.seals.includes(item))) return "hybrid";
  return main.seals.length > colored.length ? main.key : "chaotic";
}

function lifetimeBuildEntry(key) {
  const builds = loadLifetimeRecords().builds;
  builds[key] = builds[key] || { runs: 0, depth: 0, rated: 0, wins: 0 };
  return builds[key];
}

// the 8 BOSSES are down: the run is a win for the build held right now, whatever it becomes later
function recordRunWon() {
  if (!lifetimeRecordsCount()) return;
  const stats = ensureRunStats();
  if (stats.won) return;
  stats.won = true;
  stats.wonBuild = runBuildKey();
  const lifetime = loadLifetimeRecords();
  [lifetime, stats.wonBuild ? lifetimeBuildEntry(stats.wonBuild) : null].forEach((entry) => {
    if (!entry) return;
    entry.rated += 1;
    entry.wins += 1;
  });
  saveLifetimeRecords();
}

// "40%", or "--" before the first run. 100% only if every run was won, 0% only if none was.
function winrateText(wins, rated) {
  if (!(rated > 0)) return "--";
  const percent = Math.round((100 * wins) / rated);
  return `${wins > 0 && wins < rated ? clamp(percent, 1, 99) : percent}%`;
}

// who was on the table when you fell: the newest BOSS still standing, or the DAMNED
function runNemesis() {
  const bosses = (state.bots || []).filter((bot) => bot?.isBoss && !bot.eliminated && bot.hp > 0);
  const boss = bosses.sort((a, b) => (b.id || 0) - (a.id || 0))[0];
  if (!boss) return { key: "damned", name: "The DAMNED", image: "" };
  const key = boss.shadowOf ? "you" : boss.uniqueKey || boss.goeticKey || boss.archangelKey || boss.name || "boss";
  return { key, name: boss.name || "A BOSS", image: typeof boss.image === "string" ? boss.image : "" };
}

// at game over, after the run's records are written
function recordRunEnded() {
  if (state.mode !== "arcade") return;
  const broken = newRecordsThisRun().map((record) => record.key);
  if (!lifetimeRecordsCount()) return;
  const lifetime = loadLifetimeRecords();
  lifetime.runs += 1;
  // a run saved after its win by a version without winrates
  if (state.collectionRun?.beaten) recordRunWon();
  const stats = ensureRunStats();
  const build = stats.won ? stats.wonBuild : runBuildKey();
  if (!stats.won) lifetime.rated += 1;
  if (build) {
    const entry = lifetimeBuildEntry(build);
    entry.runs += 1;
    entry.depth = Math.max(entry.depth, deepestDescentDepth());
    if (!stats.won) entry.rated += 1;
  }
  const nemesis = runNemesis();
  const death = lifetime.deaths[nemesis.key] || { count: 0, name: nemesis.name, image: nemesis.image };
  death.count += 1;
  death.name = nemesis.name;
  if (nemesis.image) death.image = nemesis.image;
  lifetime.deaths[nemesis.key] = death;
  lifetime.unseen = broken;
  saveLifetimeRecords();
}

// the Records screen was left: its NEW marks are seen
function recordsMarkSeen() {
  const lifetime = loadLifetimeRecords();
  if (!lifetime.unseen.length) return;
  lifetime.unseen = [];
  saveLifetimeRecords();
}

// the entry with the most of something ({ id: count }), or null
function topEntry(counts) {
  return Object.entries(counts || {}).reduce((best, [key, value]) => (value > (best?.value || 0) ? { key, value } : best), null);
}
