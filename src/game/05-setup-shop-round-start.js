function randomBotProfile() {
  const profile = randomFrom(BOT_PROFILES);
  return {
    flag: profile.flag,
    country: profile.country,
    name: `${randomFrom(profile.names)}-${randomInt(10, 99)}`
  };
}

function randomBotImage(taken = null) {
  const free = taken ? BOT_IMAGE_FILES.filter((file) => !taken.has(`assets/bots/occult-stickmen-pack/${file}`)) : [];
  return `assets/bots/occult-stickmen-pack/${randomFrom(free.length ? free : BOT_IMAGE_FILES)}`;
}

// art already worn by a living DAMNED, or coming back with one that is about to return (inherited replacement)
function livingDamnedImages() {
  const taken = new Set();
  (state.bots || []).forEach((bot) => {
    if (!bot) return;
    if (!bot.eliminated && bot.image) taken.add(bot.image);
    if (bot.pendingReplacementInheritance?.image) taken.add(bot.pendingReplacementInheritance.image);
  });
  return taken;
}

function botImagePath(entity) {
  return entity?.image || `assets/bots/occult-stickmen-pack/${BOT_IMAGE_FILES[0]}`;
}

function botSinDisplay(bot) {
  if (bot?.finalKey === "satan") return `∞+${botRegularBounty(bot)} SIN`;
  if (bot?.finalKey === "jesus") return `-∞+${botRegularBounty(bot)} SIN`;
  if (bot?.isBoss) return `${botBossBounty(bot)}+${botRegularBounty(bot)} SIN`;
  return `${botRegularBounty(bot)} SIN`;
}

function stealPlayerSinToBoss(bot, amount, source) {
  if (!bot || bot.eliminated || bot.immortal) return 0;
  const available = Math.max(0, Math.ceil(state.player.credits || 0));
  const stolen = Math.min(available, Math.max(0, Math.ceil(amount)));
  if (stolen <= 0) return 0;
  state.player.credits = Math.max(0, state.player.credits - stolen);
  bot.bossBountyBonus = (bot.bossBountyBonus || 0) + stolen;
  return stolen;
}

function uniquePowerSourceName(bot, key) {
  const spec = UNIQUE_BOSS_SPECS[key];
  if (!bot || bot.uniqueKey === key) return `${spec?.name || key}'s Seal`;
  return `${bot.name}'s borrowed ${spec?.name || key} Seal`;
}

function applySerafimEntrySteal(bot) {
  const stolen = stealPlayerSinToBoss(
    bot,
    Math.ceil(Math.max(0, state.player.credits || 0) / 2),
    uniquePowerSourceName(bot, "serafim")
  );
  collectionNoteSerafimEntry(bot, stolen);
  if (stolen <= 0) return;
  const hpGain = stolen * 2;
  bot.maxHp += hpGain;
  bot.hp += hpGain;
  addLog(`${bot.name} stole ${stolen} SIN and gained ${hpGain} SOUL.`);
}

function applySerafimRoundSteal() {
  const bosses = activeBossesWithPower("serafim");
  if (!bosses.length) return;
  bosses.forEach((bot) => {
    const stolen = stealPlayerSinToBoss(bot, 2, uniquePowerSourceName(bot, "serafim"));
    if (stolen > 0) state.roundState.roundEvents.push(`${bot.name} stole ${stolen} SIN.`);
  });
}

function padmaHealingBlocker(sourceLabel = "") {
  if (String(sourceLabel || "").toLowerCase().includes("boss kill")) return null;
  return activeBossesWithPower("padma")[0] || null;
}

function applyPadmaStartHealing() {
  const padmas = activeBossesWithPower("padma");
  if (!padmas.length) return;
  padmas.forEach((padma) => {
    const source = uniquePowerSourceName(padma, "padma");
    healBot(padma, Math.ceil(padma.maxHp * 0.05), source, source);
    activeBots()
      .filter((bot) => bot.id !== padma.id && !bot.isBoss)
      .forEach((bot) => healBot(bot, Math.ceil(bot.maxHp * 0.1), source, source));
  });
}

function applyKalhaSealSuppression() {
  const kalhas = activeBossesWithPower("kalha");
  const choices = state.player.passives.filter((item) => item && !REMOVED_PASSIVE_IDS.has(item.id) && !suppressingBossForSeal(item.id));
  if (!kalhas.length || !choices.length || !state.roundState) return;
  const boss = randomFrom(kalhas);
  const count = Math.floor(choices.length / 2);
  if (count <= 0) return;
  const seals = shuffled(choices).slice(0, count);
  state.roundState.kalhaSuppressedPassiveIds = new Set(seals.map((seal) => seal.id));
  state.roundState.kalhaSuppressedById = boss.id;
  state.roundState.roundEvents.push(
    `${boss.name} deactivated ${seals.map((seal) => passiveDisplayName(seal)).join(", ")} for this round.`
  );
}

function createFinalBoss(key) {
  const spec = FINAL_BOSS_SPECS[key];
  return {
    id: state.nextBotId++,
    name: spec.name,
    flag: "🏴",
    country: "Final Judgment",
    type: "Final Boss",
    color: spec.color,
    image: spec.image,
    anchor: 50,
    aggression: 0,
    noise: 0,
    hp: 100,
    maxHp: 100,
    reward: 0, // regular BOUNTY; the infinite BOSS BOUNTY is only shown (botSinDisplay)
    isBoss: true,
    bossOrder: state.bossSpawnCount + 1,
    uniqueKey: null,
    goeticKey: null,
    goeticPassiveId: null,
    goeticSealName: null,
    finalKey: key,
    immortal: true,
    damageTakenTotal: 0,
    modifierOverride: null,
    shopTax: 0,
    eliminationDamage: 0,
    grantsBuffs: false,
    passiveKeys: [],
    buffPassiveKey: null,
    uniqueDescriptions: spec.descriptions,
    memory: state.gameMemory.slice(),
    markedByPlayer: false,
    plannedGuess: null,
    lastDamage: 0,
    lastHeal: 0,
    lastSinDelta: 0,
    lastMemoryDelta: 0,
    damageSources: [],
    healSources: [],
    sinSources: [],
    memorySources: [],
    poisonCounters: 0,
    poisonSources: {},
    poisonDamageTaken: 0,
    deathCause: null,
    deathNotice: null,
    eliminated: false,
    skipEliminationReward: false,
    pendingReplacementSpec: null,
    pendingReplacementInheritance: null,
    revealedByPassive: false,
    fresh: false
  };
}

function activeGoeticBoss() {
  return state.bots.some((bot) => (bot.goeticKey || bot.shadowOf || bot.archangelKey) && bot.hp > 0 && !bot.eliminated);
}

function enterFinalBossPhase() {
  state.finalBossQueued = false;
  state.finalBossPhase = true;
  state.bossQueued = false;
  state.killsSinceBossSpawn = 0;
  state.nextBossKillInterval = null;
  state.uniqueBossQueue = [];
  state.goeticBossQueue = [];
  state.archangelQueue = [];
  state.pendingActive = null;
  state.mobileOfferingsOpen = false;
  state.bots = [createFinalBoss("jesus"), createFinalBoss("satan")];
  state.shop = [];
  addLog("Jesus and Satan enter. Devil's Offerings are sealed.");
}

function skipToFirstGoeticBoss() {
  state.pauseOpen = false;
  state.pendingActive = null;
  state.uniqueBossQueue = [];
  state.goeticBossQueue = shuffled(GOETIC_BOSS_KEYS);
  state.archangelQueue = ARCHANGEL_KEYS.slice();
  // a bound demon or Archangel gets no head start: YOU comes at its place in the shuffled order, like any other BOSS
  state.goeticBossKills = 0;
  resetBossKillInterval();
  state.finalBossPhase = false;
  state.finalBossQueued = false;
  state.bossQueued = false;
  state.bossKills = Math.max(state.bossKills, UNIQUE_BOSS_KEYS.length);
  state.bossSpawnCount = Math.max(state.bossSpawnCount, UNIQUE_BOSS_KEYS.length);
  state.eliminations = Math.max(state.eliminations, UNIQUE_BOSS_INTERVAL * UNIQUE_BOSS_KEYS.length);
  const firstBossSpec = takeNextBossSpec();
  state.bots = firstBossSpec ? [createBot({ boss: true, bossSpec: firstBossSpec })] : [];
  fillBots();
  state.rerollBaseCost = 1;
  rerollShop();
  beginRound();
  addLog("SKIP: jumped past the eight special bosses to the first Goetic Seal boss.");
  // it counts as beating them: Satan's victory speech (the first-win one if it is still to come) plays as soon
  // as the new round is on the table (09-intro-story.js)
  if (!state.satanVictoryPlayed && state.mode === "arcade") {
    state.satanVictoryDue = true;
    state.satanVictorySkipped = true;
  }
  render();
}

function skipToFinalBosses() {
  state.pauseOpen = false;
  state.pendingActive = null;
  state.goeticBossKills = GOETIC_BOSS_TOTAL;
  state.bossKills = Math.max(state.bossKills, UNIQUE_BOSS_KEYS.length + GOETIC_BOSS_TOTAL);
  state.bossSpawnCount = Math.max(state.bossSpawnCount, UNIQUE_BOSS_KEYS.length + GOETIC_BOSS_TOTAL);
  state.eliminations = Math.max(state.eliminations, UNIQUE_BOSS_INTERVAL * (UNIQUE_BOSS_KEYS.length + GOETIC_BOSS_TOTAL));
  addLog("SKIP: jumped to the Jesus and Satan phase.");
  // Jesus and Satan have their say first, as after the 72nd demon (09-intro-story.js); their end calls
  // finishSkipToFinalBosses. Queued meanwhile, so a run reloaded in the middle still reaches Final Judgment.
  if (!state.judgementTalkPlayed && state.mode === "arcade" && introState.phase === "off") {
    state.finalBossQueued = true;
    state.judgementTalkDue = false;
    render();
    startJudgementTalk({ fromSkip: true });
    return;
  }
  finishSkipToFinalBosses();
}

function finishSkipToFinalBosses() {
  enterFinalBossPhase();
  rerollShop();
  beginRound();
  render();
}

function skipArcadeProgression() {
  if (arcadeActionLocked()) return;
  if (state.finalBossPhase) {
    addLog("SKIP: final phase is already active.");
    render();
    return;
  }
  if (activeGoeticBoss() || state.goeticBossKills > 0) {
    skipToFinalBosses();
  } else {
    skipToFirstGoeticBoss();
  }
}

// SEALS that act when a DAMNED arrives between rounds (Seere, Vassago) would mark the round that just ended,
// and beginRound's fresh round state would wipe that mark: collect them here, carry them into the new round
// and play their trigger animation as the new round begins (startArrivalSealAnimation)
let pendingArrivalSealIds = [];
let arrivalSealIdsToAnimate = new Set();
function captureArrivalSealTriggers(spawn) {
  const round = state.roundState;
  if (!round) return spawn();
  const previous = round.triggeredPassiveIds;
  const arrival = new Set();
  round.triggeredPassiveIds = arrival;
  try {
    return spawn();
  } finally {
    round.triggeredPassiveIds = previous;
    arrival.forEach((id) => previous?.add(id));
    pendingArrivalSealIds.push(...arrival);
  }
}

function carryArrivalSealTriggers() {
  const ids = pendingArrivalSealIds;
  pendingArrivalSealIds = [];
  arrivalSealIdsToAnimate = new Set();
  if (!state.roundState) return;
  ids.forEach((id) => {
    state.roundState.triggeredPassiveIds.add(id);
    arrivalSealIdsToAnimate.add(id);
  });
  // Seal of Seere's +6 BOUNTY shows as a badge on the new DAMNED at Seere's step (Vassago's MEMORY already has one)
  state.bots.forEach((bot) => {
    const bonus = bot.arrivalBountyBonus || 0;
    delete bot.arrivalBountyBonus;
    if (!bonus || bot.eliminated) return;
    recordBotSinSource(bot, bonus, ITEMS.p23.name);
    bot.lastSinDelta = (bot.lastSinDelta || 0) + bonus;
  });
}

// the arrival SEALS animate as soon as the new DAMNED are on the table; every other SEAL still waits for READY
function startArrivalSealAnimation() {
  const ids = arrivalSealIdsToAnimate;
  arrivalSealIdsToAnimate = new Set();
  if (!ids.size || !state.roundState) return false;
  return startRoundRevealAnimation(captureRoundRevealSnapshot(), { onlyIds: ids });
}

function createBot(options = {}) {
  const isBoss = Boolean(options.boss);
  const bossSpec = options.bossSpec || null;
  const inherited = !isBoss && options.inheritFrom ? options.inheritFrom : null;
  const uniqueSpec = bossSpec?.uniqueKey ? UNIQUE_BOSS_SPECS[bossSpec.uniqueKey] : null;
  const copiedUniqueSpec = bossSpec?.copiedUniqueKey ? UNIQUE_BOSS_SPECS[bossSpec.copiedUniqueKey] : null;
  const powerSpec = copiedUniqueSpec || uniqueSpec;
  const profile = isBoss ? null : inherited ? inherited : randomBotProfile();
  // bosses have no personality: they play the optimal guess (planBossGuess)
  const archetype = isBoss
    ? null
    : inherited
      ? archetypeByType(inherited.type)
      : passiveStack("p89")
        ? archetypeByType(allowedTwinTemperType())
        : randomFrom(BOT_ARCHETYPES);
  const bossOrder = isBoss ? state.bossSpawnCount + 1 : 0;
  const isEndlessBoss = isBoss && !uniqueSpec;
  // the demon or Archangel bound for this run never comes: YOU takes its place (a demon's place counts in the 72)
  const endlessKey = bossSpec?.goeticKey || bossSpec?.archangelKey || null;
  const shadowOf = isEndlessBoss && endlessKey && endlessKey === state.boundDemon ? endlessKey : null;
  const archangelSpec = isEndlessBoss && !shadowOf && bossSpec?.archangelKey ? ARCHANGEL_BY_KEY[bossSpec.archangelKey] || null : null;
  const goeticSpec = isEndlessBoss && !shadowOf && !archangelSpec ? goeticBossSpecFromKey(bossSpec?.goeticKey) : null;
  const bossBaseHp = 80 + bossHealthBonus();
  const statFactor = uniqueSpec?.statFactor ?? bossSpec?.statFactor ?? (archangelSpec ? ARCHANGEL_HEALTH_FACTOR : 1);
  const maxHp = isBoss ? Math.ceil(bossBaseHp * bossHealthScaleFactor() * statFactor) : randomBotHealth();
  const endlessModifier = isEndlessBoss ? randomInt(6, 12) / 10 : null;
  const passiveKeys = isBoss
    ? uniqueSpec
      ? []
      : shadowOf
        ? [SHADOW_BOSS_PASSIVE_KEY]
        : archangelSpec
          ? []
          : randomBossPassiveKeys(1)
    : [];
  const reward = randomInt(1, 5);
  const loadedSpawnChance = Math.min(1, passiveStack("p23") ? 0.33 * passivePower("p23") : 0);
  const loadedSpawnBonus = !isBoss && loadedSpawnChance && Math.random() < loadedSpawnChance ? 6 : 0;
  if (loadedSpawnBonus) markPassiveTriggered("p23");
  const bot = {
    id: state.nextBotId++,
    name: isBoss ? uniqueSpec?.name || (shadowOf ? SHADOW_BOSS.name : archangelSpec?.name || goeticSpec?.name) || "PandoriumBeast" : profile.name,
    flag: profile?.flag || "🏴",
    country: profile?.country || "BOSS",
    type: isBoss ? "BOSS" : inherited?.type || archetype.type,
    color: isBoss ? "#d64f45" : archetype.color,
    image:
      uniqueSpec?.image ||
      (shadowOf ? SHADOW_BOSS.image : archangelSpec ? `${ARCHANGEL_BOSS_IMAGE_ROOT}/${archangelSpec.image}` : goeticSpec?.image) ||
      inherited?.image ||
      randomBotImage(livingDamnedImages()),
    anchor: isBoss ? 50 : clamp(inherited?.anchor ?? archetype.anchor + randomInt(-8, 8), 0, 100),
    aggression: isBoss ? 0 : inherited?.aggression ?? archetype.aggression,
    noise: isBoss ? 0 : inherited?.noise ?? archetype.noise,
    hp: maxHp,
    maxHp,
    reward: reward + loadedSpawnBonus,
    isBoss,
    bossOrder,
    uniqueKey: uniqueSpec?.key || null,
    copiedUniqueKey: copiedUniqueSpec?.key || null,
    pairGroupId: bossSpec?.pairGroupId || null,
    modifierCycleStartRound: ["petros", "pavlos"].includes(uniqueSpec?.key) || archangelSpec ? state.round : null,
    goeticKey: goeticSpec?.key || null,
    shadowOf,
    archangelKey: archangelSpec?.key || null,
    archangelDamage: 0,
    goeticPassiveId: goeticSpec?.passiveId || null,
    goeticSealName: goeticSpec?.sealName || null,
    modifierOverride: uniqueSpec?.modifierOverride ?? copiedUniqueSpec?.modifierOverride ?? (archangelSpec ? 1 : endlessModifier),
    shopTax: uniqueSpec?.shopTax || 0,
    eliminationDamage: uniqueSpec?.eliminationDamage || copiedUniqueSpec?.eliminationDamage || 0,
    grantsBuffs: Boolean(uniqueSpec?.grantsBuffs || copiedUniqueSpec?.grantsBuffs),
    bossBountyFactor: uniqueSpec?.bossBountyFactor ?? bossSpec?.bossBountyFactor ?? 1,
    bossBountyBonus: 0,
    countsAsBossProgress: uniqueSpec?.countsAsBossProgress !== false && bossSpec?.countsAsBossProgress !== false,
    countsAsBossSpawn: uniqueSpec?.countsAsBossSpawn !== false && bossSpec?.countsAsBossSpawn !== false,
    passiveKeys,
    buffPassiveKey: null,
    uniqueDescriptions: uniqueSpec?.descriptions || [],
    memory: isBoss ? state.gameMemory.slice() : (inherited?.memory || []).slice(),
    markedByPlayer: false,
    plannedGuess: null,
    lastDamage: 0,
    lastHeal: 0,
    lastSinDelta: 0,
    lastMemoryDelta: 0,
    damageSources: [],
    healSources: [],
    sinSources: [],
    memorySources: [],
    poisonCounters: 0,
    poisonSources: {},
    poisonDamageTaken: 0,
    deathCause: null,
    deathNotice: null,
    eliminated: false,
    skipEliminationReward: false,
    pendingReplacementSpec: null,
    revealedByPassive: false,
    fresh: true
  };
  // Satan's Pact debt: this BOSS comes with more SOUL (and maybe no BOSS BOUNTY)
  if (isBoss && bot.countsAsBossSpawn !== false) satanPactApplyBossDebt(bot);
  if (isBoss && botHasUniquePower(bot, "serafim")) applySerafimEntrySteal(bot);
  seedNewBotMemoryFromVassago(bot);
  if (loadedSpawnBonus) bot.arrivalBountyBonus = loadedSpawnBonus;
  if (isBoss && bot.countsAsBossSpawn !== false) state.bossSpawnCount += 1;
  return bot;
}

function fillBots() {
  while (state.bots.length < BOT_COUNT) {
    state.bots.push(createBot());
  }
}

function resetBotsForRun() {
  state.bots = [];
  fillBots();
}

function applyPyrosBuffs() {
  const pyrosSource = activeBossesWithPower("pyros")[0];
  if (!pyrosSource || state.roundState?.pyrosGiftGranted) return;
  const candidates = activeBots();
  if (!candidates.length) return;
  const target = randomFrom(candidates);
  const key = grantRandomPyrosGift(target);
  if (!key) return;
  target.pyrosGifted = true;
  if (state.roundState) {
    state.roundState.pyrosGiftGranted = true;
    state.roundState.roundEvents.push(`${pyrosSource.name} gave ${target.name} ${botPassiveKeyName(key)}.`);
  }
}

function rerollShop() {
  collectionNoteShopReroll();
  if (shopDisabledBySatan()) {
    state.shop = [];
    return;
  }
  const eliteBoosted = activeEliteBoostCount();
  // Seal of the Holy Spirit: "ELITE offer" makes this SEAL an ELITE upgrade when you own one that can take it
  const forceElite = Boolean(state.trinityEliteNextShop);
  state.trinityEliteNextShop = false;
  state.shop = [drawPassiveShopItem(eliteBoosted, forceElite), drawActiveShopItem(), drawActiveShopItem()];
  if (eliteBoosted) addLog(`${activeName("a23")} raised this Seal roll's ELITE chance to ${Math.round(eliteShopChance(eliteBoosted) * 100)}%.`);
  spendEliteBoostRoll();
  if (forceElite) addLog(`${ITEMS.p133.name} made this SEAL offer ELITE.`);
  // Seal of the Holy Spirit: "Trinity" puts one missing Trinity SEAL in the SEAL slot (no extra slot)
  const trinityOffer = (state.trinityShopSealsNextShop || []).find((id) => TRINITY_SEAL_IDS.has(id) && !directPassiveStack(id) && !isSealLocked(id));
  state.trinityShopSealsNextShop = [];
  if (trinityOffer) {
    state.shop[0] = { item: itemCopy(trinityOffer), sold: false };
    // an ELITE offer queued at the same time waits for the next SEAL offer instead of being lost
    if (forceElite) state.trinityEliteNextShop = true;
    addLog(`${ITEMS.p133.name} brought ${ITEMS[trinityOffer].name} to the offerings.`);
  }
  syncShopSlotCount();
}

// extra offers (bonus: true) sit after the regular slots and are not counted in shopSlotCount()
function syncShopSlotCount() {
  if (shopDisabledBySatan()) {
    state.shop = [];
    return;
  }
  const count = shopSlotCount();
  const regular = state.shop.filter((slot) => !slot?.bonus);
  const bonus = state.shop.filter((slot) => slot?.bonus);
  while (regular.length < count) regular.push(drawActiveShopItem());
  state.shop = [...regular.slice(0, count), ...bonus];
}

function drawShopItem(pool) {
  const availablePool = pool.filter((id) => !REMOVED_PASSIVE_IDS.has(id));
  const id = randomFrom(availablePool.length ? availablePool : pool);
  return { item: itemCopy(id), sold: false };
}

function sacrificialDaggerShopWeight(idOrItem = "p70") {
  const stack = typeof idOrItem === "string" ? passiveStack(idOrItem) : idOrItem?.stack || 0;
  return stack ? 2 : 1;
}

// every Artifact SEAL you hold makes its ARTIFACT appear twice as often in the Devil's Offerings
function artifactSealShopWeight(artifactId) {
  const sealId = ARTIFACT_SEAL_BY_ARTIFACT[artifactId];
  return sealId && passiveStack(sealId) ? 2 : 1;
}

function activeShopPool() {
  const pool = ACTIVE_IDS.slice();
  ACTIVE_IDS.forEach((artifactId) => {
    for (let copy = 1; copy < artifactSealShopWeight(artifactId); copy += 1) pool.push(artifactId);
  });
  return pool;
}

function drawActiveShopItem() {
  return drawShopItem(activeShopPool());
}

function drawPassiveShopItem(eliteBoosted = false, forceElite = false) {
  // locked SEALS (see SEAL_UNLOCKS in 09-collection.js) never show up until unlocked
  const passivePool = PASSIVE_IDS.filter((id) => !REMOVED_PASSIVE_IDS.has(id) && !isSealLocked(id));
  const availablePool = passivePool.filter((id) => !isNonUpgradableSeal(id) || directPassiveStack(id) === 0);
  const ownedPassives = availablePool.filter((id) => directPassiveStack(id) > 0 && !isNonUpgradableSeal(id));
  const freshPassives = availablePool.filter((id) => directPassiveStack(id) === 0);
  const eliteChance = eliteShopChance(eliteBoosted);
  const wantsElite = ownedPassives.length > 0 && (forceElite || Math.random() < eliteChance);
  const choices = wantsElite ? ownedPassives : freshPassives.length ? freshPassives : ownedPassives;
  if (!choices.length) return drawShopItem(availablePool.length ? availablePool : passivePool.filter((id) => !isNonUpgradableSeal(id)));
  return { item: itemCopy(randomFrom(choices)), sold: false };
}

function playtestMoneyModeActive() {
  return Boolean(state.playtestInfiniteMoney);
}

function canSpendCredits(amount) {
  const cost = Math.max(0, Math.ceil(amount));
  return playtestMoneyModeActive() || state.player.credits >= cost;
}

function spendCredits(amount) {
  const cost = Math.max(0, Math.ceil(amount));
  if (!canSpendCredits(cost)) return false;
  state.player.credits -= cost;
  collectionNoteSpend(cost);
  if (typeof missionsNoteSpend === "function") missionsNoteSpend(cost);
  applyCreditLashSpent(cost);
  return true;
}

function resetNegativePlaytestSin() {
  if (state.player.credits >= 0) return false;
  state.player.credits = 0;
  addLog("Playtest SIN debt reset to 0.");
  return true;
}

function togglePlaytestMoneyMode() {
  if (arcadeActionLocked()) return;
  state.playtestInfiniteMoney = !state.playtestInfiniteMoney;
  if (!state.playtestInfiniteMoney) resetNegativePlaytestSin();
  addLog(`Playtest SIN debt ${state.playtestInfiniteMoney ? "enabled" : "disabled"}.`);
  render();
}

function gainCreditsFromSourceEntries(entries, applyRoundMultiplier = true) {
  const normalizedEntries = mergeSourceEntries(entries);
  const base = normalizedEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const multiplier = applyRoundMultiplier && state.roundState ? state.roundState.bountyMultiplier || 1 : 1;
  const multiplied = Math.ceil(base * multiplier);
  // Seal of the Son ("double SIN"): the SIN from every source but sales comes twice
  const sonBonus = Math.ceil(trinitySonSinBonus(normalizedEntries) * multiplier);
  const gained = multiplied + sonBonus;
  state.player.credits += gained;
  if (gained > 0) {
    // lifetime SIN earned (Records); money from sales does not count
    const soldBase = normalizedEntries.filter((entry) => String(entry.source || "").startsWith("Sold ")).reduce((sum, entry) => sum + Math.max(0, entry.amount || 0), 0);
    recordSinEarned(gained - Math.ceil(soldBase * multiplier));
    collectionNoteSinEarned(gained - Math.ceil(soldBase * multiplier));
    if (state.roundState) state.roundState.earnedSinThisRound = (state.roundState.earnedSinThisRound || 0) + gained;
    state.playerLastCredits = (state.playerLastCredits || 0) + gained;
    normalizedEntries.forEach((entry) => recordPlayerCreditSource(entry.amount, entry.source || "SIN"));
    const multiplierBonus = Math.max(0, multiplied - base);
    if (multiplierBonus > 0) {
      recordPlayerCreditSource(multiplierBonus, ITEMS.a10?.name || "Funeral Coin");
    }
    if (sonBonus > 0) {
      recordPlayerCreditSource(sonBonus, ITEMS.p132.name);
      markPassiveEntryTriggered(trinityEntry("p132"));
    }
  }
  return gained;
}

function gainCredits(amount, applyRoundMultiplier = true, source = undefined) {
  return gainCreditsFromSourceEntries([{ amount: Math.max(0, Math.ceil(amount)), source: source || "SIN" }], applyRoundMultiplier);
}

function loseCredits(amount, source = "SIN loss") {
  const loss = Math.max(0, Math.ceil(amount));
  if (loss <= 0) return 0;
  const before = Math.max(0, Math.ceil(state.player.credits || 0));
  const lost = Math.min(before, loss);
  state.player.credits = Math.max(0, before - lost);
  if (state.roundState) {
    state.roundState.roundEvents.push(`${source} removed ${lost} SIN.`);
  }
  return lost;
}

function recordEliminationCredits(credits) {
  const gained = Math.max(0, Math.ceil(credits));
  if (!state.roundState || gained <= 0) return;
  state.roundState.eliminationCreditRecords.push({ credits: gained });
}

function gainEliminationCredits(amount, applyRoundMultiplier = true, source = undefined) {
  const gained = gainCredits(amount, applyRoundMultiplier, source || "Bounty");
  recordEliminationCredits(gained);
  return gained;
}

function gainEliminationCreditsFromSourceEntries(entries, applyRoundMultiplier = true) {
  const gained = gainCreditsFromSourceEntries(entries, applyRoundMultiplier);
  recordEliminationCredits(gained);
  return gained;
}

function distributeSinAmongHighest(amount, targets, entry) {
  const total = Math.max(0, Math.ceil(amount));
  const ordered = targets
    .filter((bot) => bot && !bot.eliminated)
    .sort((left, right) => botSin(right) - botSin(left) || left.id - right.id);
  if (total <= 0 || !ordered.length) return 0;
  const base = Math.floor(total / ordered.length);
  let remainder = total - base * ordered.length;
  let distributed = 0;
  ordered.forEach((bot) => {
    const gift = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    if (gift <= 0) return;
    const result = changeBotSin(bot, gift, `Seal of Agares gave ${bot.name} +${gift} SIN.`, {
      source: "Seal of Agares"
    });
    const damage = result.gained * agaresDamagePerSin(entry);
    if (damage > 0 && !bot.eliminated) {
      damageBot(
        bot,
        damage,
        `Seal of Agares dealt ${damage} damage to ${bot.name} for gaining ${result.gained} BOUNTY from its effect.`,
        "Seal of Agares"
      );
    }
    distributed += result.gained;
  });
  return distributed;
}

function applyAgaresEarnedSinSpread() {
  const round = state.roundState;
  const entries = orderedPassiveEffectEntries("p50");
  if (!round || round.agaresSpreadApplied || !entries.length) return;
  const earned = Math.max(0, Math.ceil(round.earnedSinThisRound || 0));
  const amount = Math.ceil(earned * 0.2);
  const targets = activeBots().filter((bot) => !bot.immortal);
  if (earned <= 0 || amount <= 0 || !targets.length) return;
  round.agaresSpreadApplied = true;
  entries.forEach((entry) => {
    markPassiveEntryTriggered(entry);
    const distributed = distributeSinAmongHighest(amount, targets, entry);
    if (distributed > 0) {
      round.roundEvents.push(`Seal of Agares spread ${distributed} SIN from ${earned} round-earned SIN.`);
    }
  });
}

function applyMarketHex(cost) {
  if (!passiveStack("p20")) return;
  const targets = activeBots();
  if (!targets.length) return;
  const damage = flatDamageValue("p20", cost);
  if (damage <= 0) return;
  markPassiveTriggered("p20");
  damageBots(targets, damage, (target, dealt) => `Seal of Haagenti dealt ${dealt} damage to ${target.name}.`);
}

function applyCreditLashSpent(amount) {
  const round = state.roundState;
  if (!round || !passiveStack("p29")) return;
  round.creditsSpentThisRound += Math.max(0, Math.ceil(amount));
  const totalTicks = Math.floor(round.creditsSpentThisRound / 2);
  const ticks = totalTicks - (round.creditLashDamageApplied || 0);
  if (ticks <= 0) return;
  markPassiveTriggered("p29");
  const damage = furfurDamage("p29");
  let appliedTicks = 0;
  for (let tick = 0; tick < ticks; tick += 1) {
    const target = highestHealthEnemy();
    if (!target) break;
    damageBot(target, damage, `Seal of Furfur dealt ${damage} damage to ${target.name}.`, "Seal of Furfur");
    appliedTicks += 1;
  }
  round.creditLashDamageApplied = (round.creditLashDamageApplied || 0) + appliedTicks;
}

function recordShopItemBought(itemId) {
  if (state.roundState) state.roundState.shopItemBoughtThisRound = true;
  state.player.passives.forEach((passive) => {
    if (passive.id === "p39") passive.counter = 0;
  });
  if (itemId === "p39") {
    const ledger = passiveEntry("p39");
    if (ledger) ledger.counter = 1;
  }
}

function activePurchaseCost(item) {
  if (!item || item.freeLoot) return 0;
  return Math.max(0, Math.ceil(item.purchaseCost ?? item.price ?? 0));
}

function arcadeActionLocked() {
  return state.mode !== "arcade" || state.gameOver || roundRevealAnimationActive() || guessRevealActive();
}

function itemBuyValue(item) {
  if (!item) return 0;
  if (item.type === "active") return Math.max(0, Math.ceil(Math.max(item.purchaseCost ?? 0, item.price ?? 0)));
  return Math.max(0, Math.ceil((item.price || 0) * (item.stack || 1)));
}

function applyActiveUsePassives(item) {
  const round = state.roundState;
  if (!round || !item) return;
  if (state.player.hp <= 0) return;

  const previousCount = round.activeUseItemCounts.get(item.id) || 0;
  const nextCount = previousCount + 1;
  round.activeUseItemCounts.set(item.id, nextCount);

  orderedPassiveEffectEntries(["p20", "p26", "p27", "p60"]).forEach((entry) => {
    if (entry.id === "p20") {
      const targets = activeBots();
      const damage = passiveEntryFlatDamage(entry, activePurchaseCost(item));
      if (!targets.length || damage <= 0) return;
      markPassiveEntryTriggered(entry);
      queueEndOfRoundBotDamages(targets, damage, (target, queued) => `Seal of Haagenti dealt ${queued} damage to ${target.name}.`, "Seal of Haagenti");
      return;
    }

    if (entry.id === "p60") {
      if (Math.random() >= 0.5) return;
      markPassiveEntryTriggered(entry);
      const duplicate = copiedEffectItem(item);
      let duplicated = false;
      if (state.player.actives.length < activeInventoryLimit()) {
        state.player.actives.push(duplicate);
        normalizeActiveCarouselIndex();
        duplicated = true;
      }
      const targets = activeBots();
      const damage = gaapDamage(entry);
      if (targets.length && damage > 0) {
        queueEndOfRoundBotDamages(
          targets,
          damage,
          (bot, queued) => `Seal of Gaap dealt ${queued} damage to ${bot.name}.`,
          "Seal of Gaap"
        );
      }
      round.roundEvents.push(
        duplicated
          ? `Seal of Gaap copied ${item.name} and struck every DAMNED.`
          : `Seal of Gaap struck every DAMNED, but your ARTIFACT inventory was full.`
      );
      return;
    }

    if (entry.id === "p26") {
      const triggerKey = `${entry.index}:${item.id}`;
      if (nextCount < 2 || round.twinDetonatorTriggeredIds.has(triggerKey)) return;
      round.twinDetonatorTriggeredIds.add(triggerKey);
      const damage = twinDetonatorDamage(entry);
      const targets = activeBots();
      if (!targets.length) return;
      markPassiveEntryTriggered(entry);
      queueEndOfRoundBotDamages(
        targets,
        damage,
        (bot, queued) => `Seal of Amdusias dealt ${queued} damage to ${bot.name}.`,
        "Seal of Amdusias"
      );
      return;
    }

    if (entry.id === "p27") {
      const outcomes = ["heal", "damage", "refund"];
      const outcome = randomFrom(outcomes);
      markPassiveEntryTriggered(entry);

      if (outcome === "heal") {
        const { credits } = applyPassivePlayerHealForEntry(entry, 3, "Seal of Zagan");
        round.roundEvents.push(`Seal of Zagan paid ${credits} SIN.`);
        return;
      }

      if (outcome === "damage") {
        const targets = activeBots();
        if (!targets.length) {
          round.roundEvents.push("Seal of Zagan sparked, but no DAMNED could be hit.");
          return;
        }
        const target = randomFrom(targets);
        const damage = reactiveWarrantyDamage(entry);
        queueEndOfRoundBotDamage(target, damage, `Seal of Zagan dealt ${damage} damage to ${target.name}.`, "Seal of Zagan");
        return;
      }

      const refund = activePurchaseCost(item);
      const gained = gainCredits(refund, false, "Seal of Zagan");
      round.roundEvents.push(`Seal of Zagan refunded ${gained} SIN from ${item.name}.`);
    }
  });
}

function startGame(options = {}) {
  // a restart in the middle of the first-launch story ends the story
  if (!options.intro) introAbort();
  resetRoundRevealAnimation();
  resetGuessReveal();
  requestTableDeal();
  resetInkFx();
  resumeSoundtrack();
  pvpClearAutoTimer();
  pvpStopHostPolling();
  const restartingSlotId = options.slotId || (state.mode === "arcade" ? state.currentRunSlotId : null) || createArcadeRunSlotId();
  state.mode = "arcade";
  state.currentRunSlotId = restartingSlotId;
  state.runStartedAt = Date.now();
  snapshotRecordsAtRunStart();
  state.satanDealIntroDue = false;
  state.satanVictoryDue = false;
  state.satanVictoryPlayed = false;
  state.satanVictorySkipped = false;
  state.judgementTalkDue = false;
  state.judgementTalkPlayed = false;
  state.satanTightwadDue = false;
  state.satanTightwadAbove = false;
  state.satanTightwadOffers = 0;
  state.satanRerollToll = false;
  state.pact = satanPactFresh();
  resetMissionsForRun();
  state.pauseOpen = false;
  state.pauseDevOpen = false;
  state.devUnlockAllSeals = false;
  resetCollectionRun();
  // what is bound in the Ars Goetia now counts for this whole run, whatever changes later
  state.boundDemon = boundDemonForNewRun();
  state.round = 1;
  state.stage = "guess";
  state.player.maxHp = PLAYER_MAX_HP;
  state.player.hp = PLAYER_MAX_HP;
  state.player.credits = STARTING_CREDITS;
  state.player.passives = [];
  grantBoundArchangelSeal();
  state.player.actives = [];
  state.log = [];
  state.roundState = null;
  state.previousTarget = null;
  state.playerLastDamage = 0;
  state.playerLastHeal = 0;
  state.playerLastCredits = 0;
  state.playerDamageSources = [];
  state.playerHealSources = [];
  state.playerCreditSources = [];
  state.sealStats = {};
  state.runStats = defaultRunStats();
  state.pendingNextRoundMarbasBonuses = [];
  state.pendingNextRoundLambReveals = [];
  state.pendingNextRoundBossReveals = [];
  state.pendingSelfStackingPentakillDamage = 0;
  state.pendingSelfStackingPentakillRound = 0;
  state.gameMemory = [];
  state.pendingActive = null;
  state.lastUsedArtifact = null;
  state.gameOver = false;
  state.inspectingGameOver = false;
  state.nextBotId = 1;
  state.nextItemUid = 1;
  state.eliminations = 0;
  state.bossKills = 0;
  state.itemsBought = 0;
  state.totalArtifactsUsed = 0;
  state.selfStackingGameConditionCounts = Object.fromEntries(Object.values(SELF_STACKING_SEAL_SPECS).map((spec) => [spec.key, 0]));
  state.rerollBaseCost = 1;
  state.activeCarouselIndex = 0;
  state.mobileOfferingsOpen = false;
  state.bossSpawnCount = 0;
  state.uniqueBossQueue = shuffled(UNIQUE_BOSS_KEYS);
  state.goeticBossQueue = shuffled(GOETIC_BOSS_KEYS);
  state.archangelQueue = ARCHANGEL_KEYS.slice();
  state.goeticBossKills = 0;
  state.nextBossPairId = 1;
  state.finalBossPhase = false;
  state.finalBossQueued = false;
  state.bossQueued = false;
  resetBossKillInterval();
  state.eliteBoostRolls = [];
  state.eliteBoostedNextReroll = 0;
  state.paleHorseBoostArmed = false;
  state.freeRerolls = 0;
  state.freeRerollsUntilRound = 0;
  state.trinityRevealsNextRound = 0;
  state.trinityEliteNextShop = false;
  state.trinityShopSealsNextShop = [];
  state.critMomentumBonus = 0;
  state.playerCritLastRound = false;
  state.exactGuessCritCharged = false;
  state.previousRoundEliminationsForMartyrs = 0;
  state.previousRoundRevealedEliminations = 0;
  resetBotsForRun();
  rerollShop();
  beginRound();
  addLog("Round 1 begins. The table continues until you fall.");
  render();
}

function beginRound() {
  beginRunRoundStats();
  collectionBeginRound();
  resetNegativePlaytestSin();
  pruneRemovedPassives();
  state.stage = "guess";
  state.shouldFocusGuessInput = true;
  state.pendingActive = null;
  state.playerLastDamage = 0;
  state.playerLastHeal = 0;
  state.playerLastCredits = 0;
  state.playerDamageSources = [];
  state.playerHealSources = [];
  state.playerCreditSources = [];
  const twinModifier = petrosPavlosRoundModifier();
  const threonMystery = aliveUniqueBoss("threon");
  const paleHorseDamageBoostActive = Boolean(state.paleHorseBoostArmed);
  state.paleHorseBoostArmed = false;
  state.roundState = {
    oriasReady: !state.playerCritLastRound,
    playerSubmittedGuess: null,
    playerEffectiveGuess: null,
    playerCorruption: null,
    botSubmittedGuesses: new Map(),
    botEffectiveGuesses: new Map(),
    targetModifier: twinModifier ?? (threonMystery ? randomInt(6, 10) / 10 : currentTargetModifier()),
    mysteryModifier: twinModifier === null && threonMystery,
    targetOffset: 0,
    target: null,
    criticalInteger: null,
    tableAverage: null,
    extraAverageGuesses: [],
    removedBotIds: new Set(),
    activeUses: 0,
    activeUseItemCounts: new Map(),
    artifactTargetCountsByBotId: new Map(),
    twinDetonatorTriggeredIds: new Set(),
    painEcho: false,
    bountyMultiplier: 1,
    edgeGambitStacks: 0,
    playerDamageReduction: 0,
    playerDamageReductionSource: "",
    creditsSpentThisRound: 0,
    earnedSinThisRound: 0,
    rerollSinSpentThisRound: 0,
    agaresSpreadApplied: false,
    creditLashDamageApplied: 0,
    temporaryBotSinBonuses: [],
    botDamageTotals: new Map(),
    highDamageSinBotIds: new Set(),
    balamResolving: false,
    shopItemBoughtThisRound: false,
    multiEliminationBonusPaid: false,
    eliminatedPersonalities: [],
    eliminationsThisRound: 0,
    revealedEliminationsThisRound: 0,
    sallosSpreadDone: false,
    eliminationCreditRecords: [],
    pentakillAwarded: false,
    pentakillPopup: false,
    revealedBotIds: new Set(),
    pyrosRevealsDone: 0,
    vineRevealRolls: {},
    redHorseRolls: {},
    extraRevealMarked: {},
    amonRewardKeys: new Set(),
    targetDifferenceDamageByBotId: new Map(),
    unmultipliedDamageByBotId: new Map(),
    playerTargetDifferenceDamage: 0,
    bossRevealPunishedKeys: new Set(),
    bossAbilityNullifiedBotIds: new Set(),
    belethTriggeredBotIds: new Set(),
    wiretapExtraCount: null,
    wiretapStack: 0,
    kalhaSuppressedPassiveIds: new Set(),
    kalhaSuppressedById: null,
    pyrosGiftGranted: false,
    devSealsRolled: false,
    devSealsAfterReadyRolled: false,
    targetBeforeRevealSeals: null,
    devTemporaryActiveUids: new Set(),
    padmaVulnerableBotIds: new Set(),
    paleHorseDamageBoostActive,
    previousRoundEliminationsForMartyrs: state.previousRoundEliminationsForMartyrs || 0,
    selfStackingConditionCounts: Object.fromEntries(Object.values(SELF_STACKING_SEAL_SPECS).map((spec) => [spec.key, 0])),
    selfStackingCriticalDamage: 0,
    pendingEndOfRoundBotDamages: [],
    resolvingEndOfRoundPassives: false,
    triggeredPassiveIds: new Set(),
    // SEALS already shown in a trigger animation this round (the rest wait for READY)
    animatedPassiveIds: new Set(),
    // DAMNED alive when the round began: if one falls before READY, its KO is shown after READY
    aliveIdsAtStart: new Set(state.bots.filter((bot) => !bot.eliminated && bot.hp > 0).map((bot) => bot.id)),
    penaltiesApplied: false,
    criticalHitKeys: new Set(),
    // Third Pentacle of the Moon: Inverted Cross targets whose guess is pushed away at READY (one entry per use)
    moonCrossBotIds: [],
    roundEvents: []
  };
  // Seal of Amy picks this round's Goetic SEAL before any start-of-round SEAL acts
  rollAmyCopy();

  state.bots.forEach((bot) => {
    if (bot.eliminated) return;
    if (!Number.isFinite(bot.spawnRound)) bot.spawnRound = state.round;
    trimBotMemoryToLimit(bot);
    bot.fresh = bot.memory.length === 0;
    bot.lastDamage = 0;
    bot.lastHeal = 0;
    bot.lastSinDelta = 0;
    bot.damageSources = [];
    bot.healSources = [];
    bot.sinSources = [];
    bot.memoryLossSources = [];
    bot.personalityChanges = [];
    bot.deathCause = null;
    bot.deathNotice = null;
    bot.markedByPlayer = false;
    bot.diffMarkedByPlayer = false;
    bot.revealedByPassive = false;
    bot.revealStacks = 0;
    // Seal of Threon: excess MEMORY gained when the last round was recorded (e.g. Seal of Bathin's extra) carries
    // over and is removed for damage at the end of this round; without Threon there is no excess to keep
    if (!orderedPassiveEffectEntries("p127").length) bot.memoryOverflow = 0;
  });
  // after the reset above, so Seere's BOUNTY badge is not cleared
  carryArrivalSealTriggers();

  syncBipolarBots();
  enforceTwinTemperPersonalities();
  applyPendingNextRoundMarbasBonuses();
  state.bots.forEach((bot) => {
    if (bot.eliminated) return;
    bot.fresh = bot.memory.length === 0;
    bot.plannedGuess = planBotGuess(bot);
  });

  applyKalhaSealSuppression();
  applySerafimRoundSteal();
  applyBossSinStealing();
  applyPadmaStartHealing();
  applyPyrosBuffs();
  applyMarkedProspect();
  // BOSSES that Gusion or Zepar marked last round go first, so the 4-reveal cap counts them before the free reveal
  applyPendingNextRoundBossReveals();
  applyGuessReveals();
  applyPendingNextRoundLambReveals();
  applyTrinityPendingReveals();
  applyStartOfRoundPassives();
  applyGuessReveals();
  ensureSitriHost();
  applyZilonBossBounty();
  applyPoisonStartOfRound();
  // missions: this round's counters (the mission itself is drawn on the first render)
  missionsBeginRound();
}

// Poison SEALS at the start of the round, in SEAL slot order (after the start-of-round reveals):
// First Pentacle of Mars (POISON by max SOUL), 2nd (POISON by MEMORY), 4th (revealed DAMNED get 2 POISON)
function applyPoisonStartOfRound() {
  if (!state.roundState) return;
  orderedPassiveEffectEntries(["p140", "p141", "p143"]).forEach((entry) => {
    const name = ITEMS[entry.id].name;
    if (entry.id === "p143") {
      const revealed = activeBots().filter((bot) => bot.revealedByPassive && canPoisonBot(bot));
      if (!revealed.length) return;
      markPassiveEntryTriggered(entry);
      revealed.forEach((bot) => {
        // Pyros's stacked reveals count once per stack, like every effect on revealed DAMNED
        const added = addBotPoison(bot, 2 * Math.max(1, revealMultiplicity(bot)), entry.id);
        if (added) addRoundEvent(`${name} gave revealed ${bot.name} ${added} POISON.`);
      });
      return;
    }
    const targets = activeBots().filter(canPoisonBot);
    if (!targets.length) return;
    const target = randomFrom(targets);
    const amount =
      entry.id === "p140"
        ? Math.max(1, Math.floor((target.maxHp || 0) / marsHealthPerPoison(entry)))
        : Math.floor((target.memory?.length || 0) / 5) + 2 * passiveEntryEliteLevels(entry);
    const added = addBotPoison(target, amount, entry.id);
    if (!added) return;
    markPassiveEntryTriggered(entry);
    addRoundEvent(`${name} gave ${target.name} ${added} POISON.`);
  });
}

// Seal of Zilon: a share of every BOSS's BOSS BOUNTY (40%, ELITE +5% each level) becomes regular BOUNTY on that
// BOSS; the rest is dealt out one SIN at a time to random other DAMNED. Runs at the start of every round and only
// moves BOSS BOUNTY that has not been converted yet (bossBountyConverted).
function applyZilonBossBounty() {
  const entries = orderedPassiveEffectEntries("p121");
  if (!state.roundState || !entries.length) return;
  const name = ITEMS.p121.name;
  entries.forEach((entry) => {
    const percent = Math.min(100, zilonConversionPercent(entry));
    activeBots()
      .filter((bot) => bot.isBoss && !bot.immortal)
      .forEach((boss) => {
        const available = botBossBounty(boss);
        if (available <= 0) return;
        const converted = Math.floor((available * percent) / 100);
        const rest = available - converted;
        boss.bossBountyConverted = Math.max(0, Math.ceil(boss.bossBountyConverted || 0)) + available;
        markPassiveEntryTriggered(entry);
        if (converted > 0) changeBotSin(boss, converted, "", { source: name });
        const others = activeBots().filter((bot) => bot.id !== boss.id && !bot.immortal);
        const gains = new Map();
        for (let index = 0; index < rest; index += 1) {
          const target = others.length ? randomFrom(others) : boss;
          gains.set(target.id, (gains.get(target.id) || 0) + 1);
        }
        gains.forEach((amount, id) => {
          const target = state.bots.find((bot) => bot.id === id);
          if (target) changeBotSin(target, amount, "", { source: name });
        });
        addRoundEvent(
          `${name} turned ${converted} of ${boss.name}'s ${available} BOSS BOUNTY into BOUNTY and spread ${rest} among the other DAMNED.`
        );
      });
  });
}

function applyMarkedProspect() {
  if (!passiveStack("p38")) return;
  const targets = activeBots();
  if (!targets.length) return;
  const target = randomFrom(targets);
  target.markedByPlayer = true;
  markPassiveTriggered("p38");
  state.roundState.roundEvents.push(`Seal of Astaroth marked ${target.name}.`);
}

function queueMarbasNextRoundSpread(entry) {
  if (!entry) return;
  state.pendingNextRoundMarbasBonuses = state.pendingNextRoundMarbasBonuses || [];
  state.pendingNextRoundMarbasBonuses.push({
    sin: passiveEntryConvertedSin(entry, 3),
    memory: 3,
    source: ITEMS.p9?.name || "Seal of Marbas"
  });
  markPassiveEntryTriggered(entry);
  state.roundState?.roundEvents.push("Seal of Marbas will spread SIN and MEMORY among next-round DAMNED.");
}

function applyPendingNextRoundMarbasBonuses() {
  const pending = state.pendingNextRoundMarbasBonuses || [];
  if (!pending.length || !state.roundState) return;
  state.pendingNextRoundMarbasBonuses = [];
  pending.forEach((bonus) => {
    const targets = activeBots();
    if (!targets.length) return;
    const source = bonus.source || "Seal of Marbas";
    let sinSpread = 0;
    let memorySpread = 0;
    for (let index = 0; index < Math.max(0, Math.ceil(bonus.sin || 0)); index += 1) {
      const target = randomFrom(targets);
      const result = changeBotSin(target, 1, "", { source });
      sinSpread += result.gained;
    }
    for (let index = 0; index < Math.max(0, Math.ceil(bonus.memory || 0)); index += 1) {
      const target = randomFrom(targets);
      memorySpread += addBotMemory(target, 1, "", { source });
    }
    if (sinSpread || memorySpread) {
      state.roundState.roundEvents.push(`${source} spread ${sinSpread} SIN and ${memorySpread} MEMORY among next-round DAMNED.`);
    }
  });
}

function queueMummifiedLambNextRoundReveal(bot, source = activeName("a25")) {
  if (!bot) return;
  state.pendingNextRoundLambReveals = state.pendingNextRoundLambReveals || [];
  state.pendingNextRoundLambReveals.push({
    botId: bot.id,
    botName: bot.name,
    bounty: 3,
    // Fifth Pentacle of the Moon, held when the Lamb is used: the Lamb can reveal a BOSS
    allowBoss: orderedPassiveEffectEntries("p138").length > 0,
    source
  });
  state.roundState?.roundEvents.push(`${source} marked ${bot.name} for next-round reveal and BOUNTY.`);
}

function applyPendingNextRoundLambReveals() {
  const pending = state.pendingNextRoundLambReveals || [];
  if (!pending.length || !state.roundState) return;
  state.pendingNextRoundLambReveals = [];
  pending.forEach((effect) => {
    const source = effect.source || activeName("a25");
    const bot = state.bots.find((candidate) => candidate.id === effect.botId && candidate.hp > 0 && !candidate.eliminated);
    if (!bot) {
      state.roundState.roundEvents.push(`${source} found no living target for ${effect.botName || "the marked DAMNED"}.`);
      return;
    }
    // a BOSS's guess only with the Fifth Pentacle of the Moon, whatever other SEALS allow
    revealBotGuess(bot, source, null, effect.allowBoss ? { allowBoss: true } : { denyBoss: true });
    const bounty = Math.max(0, Math.ceil(effect.bounty || 0));
    const result = changeBotSin(bot, bounty, "", { source, triggerLossDamage: false });
    state.roundState.roundEvents.push(`${source} gave ${bot.name} +${result.gained} BOUNTY for its next-round mark.`);
  });
}

// Seal of Gusion and Seal of Zepar mark a BOSS at the end of a round; its guess is revealed at the start of the
// next one (still within the 4-reveal cap)
function queueNextRoundBossReveal(bot, source) {
  if (!bot?.isBoss) return false;
  state.pendingNextRoundBossReveals = state.pendingNextRoundBossReveals || [];
  if (state.pendingNextRoundBossReveals.some((effect) => effect.botId === bot.id)) return false;
  state.pendingNextRoundBossReveals.push({ botId: bot.id, botName: bot.name, source });
  addRoundEvent(`${source} marked ${bot.name}: its guess is revealed next round.`);
  return true;
}

function applyPendingNextRoundBossReveals() {
  const pending = state.pendingNextRoundBossReveals || [];
  if (!pending.length || !state.roundState) return;
  state.pendingNextRoundBossReveals = [];
  pending.forEach((effect) => {
    const bot = state.bots.find((candidate) => candidate.id === effect.botId && candidate.hp > 0 && !candidate.eliminated);
    if (bot) revealBotGuess(bot, effect.source, null, { allowBoss: true });
  });
}

function applyStartOfRoundSinRedistribution() {
  const entries = orderedPassiveEffectEntries("p48");
  if (!entries.length) return;
  entries.forEach((entry) => {
    const targets = shuffled(activeBots().filter((bot) => botRegularBounty(bot) > 0)).slice(0, Math.max(1, entry.stack || 1));
    if (!targets.length) return;
    markPassiveEntryTriggered(entry);
    targets.forEach((bot) => {
      const bonus = botSin(bot);
      if (bonus <= 0) return;
      const result = changeBotSin(bot, bonus, `Seal of Cimejes doubled ${bot.name}'s bounty for this round.`);
      if (result.gained > 0) {
        state.roundState.temporaryBotSinBonuses.push({
          botId: bot.id,
          amount: result.gained,
          source: "Seal of Cimejes"
        });
      }
    });
  });
}

function applyStartOfRoundPassives() {
  applyStartOfRoundSinRedistribution();
}

// Seal of Leraje: when you press READY (applyPenalties), a random living DAMNED, BOSSES included, turns STUBBORN and
// takes 20 damage (x1.5 per ELITE level, rounded up). It picks one that can still turn STUBBORN when there is one
function applyLerajeAtReady() {
  const round = state.roundState;
  if (!round) return;
  const name = ITEMS.p14.name;
  orderedPassiveEffectEntries("p14").forEach((entry) => {
    const living = activeBots();
    if (!living.length) return;
    const canTurn = living.filter((bot) => (bot.isBoss ? bossCanTurnStubborn(bot) : !personalityTypes(bot).every((type) => type === "Stubborn")));
    const target = randomFrom(canTurn.length ? canTurn : living);
    markPassiveEntryTriggered(entry);
    setBotPersonality(target, "Stubborn", name);
    const damage = passiveEntryFlatDamage(entry, 20);
    if (damage > 0 && target.hp > 0 && !target.eliminated) damageBot(target, damage, `${name} dealt ${damage} damage to ${target.name}.`, name);
  });
}

/* ---------- Trinity SEALS: Father, Son, Holy Spirit ----------
   Each one casts one of its effects at random when you press READY, like any other SEAL, and its trigger
   animation shows it. The roll is kept in state.roundState.trinity for the rest of the round. */
const TRINITY_FATHER_BLESSINGS = {
  percent: { label: "Every DAMNED takes its TARGET difference as % of max SOUL", short: "% TARGET damage" },
  strike: { label: "A random DAMNED takes 20% max-SOUL damage at end of round", short: "20% strike" },
  double: { label: "You deal double damage this round", short: "Double damage" }
};
const TRINITY_SON_BLESSINGS = {
  doubleSin: { label: "Double SIN from every source this round", short: "Double SIN" },
  sin: { label: "+8 SIN", short: "+8 SIN" },
  rerolls: { label: "4 free rerolls until the end of next round", short: "4 free rerolls" }
};
// the Holy Spirit's ten effects (one is cast at random)
const TRINITY_SPIRIT_OUTCOMES = [
  { key: "memory", label: "+5 MEMORY to every DAMNED" },
  { key: "bounty", label: "Double the BOUNTY of 2 random DAMNED" },
  { key: "reveal", label: "Reveal 4 DAMNED guesses next round" },
  { key: "artifacts", label: "3 copies of one ARTIFACT" },
  { key: "critical", label: "Your guess is CRITICAL this round" },
  { key: "stubborn", label: "4 DAMNED turn STUBBORN" },
  { key: "elite", label: "The next SEAL offer is ELITE" },
  { key: "eliminate", label: "A random DAMNED is eliminated" },
  { key: "shield", label: "You take no TARGET-difference damage this round" },
  { key: "trinity", label: "50% chance the next offerings hold one missing Trinity SEAL" }
];

function trinityRound() {
  return state.roundState?.trinity || null;
}

// this round's blessing of a Trinity SEAL, or null when it is not owned or is suppressed
function trinityFatherBlessing() {
  const key = trinityRound()?.father;
  return key && trinityEntry("p131") ? key : null;
}

function trinitySonBlessing() {
  const key = trinityRound()?.son;
  return key && trinityEntry("p132") ? key : null;
}

function trinitySpiritOutcome() {
  const key = trinityRound()?.spirit;
  return key && trinityEntry("p133") ? key : null;
}

function trinitySpiritOutcomeInfo(key) {
  return TRINITY_SPIRIT_OUTCOMES.find((outcome) => outcome.key === key) || null;
}

// the DAMNED a Trinity SEAL may pick at random: living, not immortal, optionally not a BOSS
function trinityTargets({ bosses = true } = {}) {
  return activeBots().filter((bot) => !bot.immortal && (bosses || !bot.isBoss));
}

// called by applyPenalties when you press READY, before any damage is worked out
function applyTrinityAtReady() {
  const round = state.roundState;
  if (!round) return;
  round.trinity = { father: null, son: null, spirit: null, spiritHealed: false };
  const fatherEntry = trinityEntry("p131");
  if (fatherEntry) {
    round.trinity.father = randomFrom(Object.keys(TRINITY_FATHER_BLESSINGS));
    markPassiveEntryTriggered(fatherEntry);
    addRoundEvent(`${ITEMS.p131.name}: ${TRINITY_FATHER_BLESSINGS[round.trinity.father].label}.`);
  }
  const sonEntry = trinityEntry("p132");
  if (sonEntry) {
    round.trinity.son = randomFrom(Object.keys(TRINITY_SON_BLESSINGS));
    markPassiveEntryTriggered(sonEntry);
    applyTrinitySonBlessing(round.trinity.son);
  }
  const spiritEntry = trinityEntry("p133");
  if (spiritEntry) {
    round.trinity.spirit = randomFrom(TRINITY_SPIRIT_OUTCOMES).key;
    markPassiveEntryTriggered(spiritEntry);
    applyTrinitySpiritOutcome(round.trinity.spirit);
  }
}

// Seal of the Holy Spirit, "Reveal 4": the guesses are revealed at the start of the next round
function applyTrinityPendingReveals() {
  const count = Math.max(0, Math.ceil(state.trinityRevealsNextRound || 0));
  state.trinityRevealsNextRound = 0;
  if (!count || state.stage !== "guess" || !state.roundState) return;
  const name = ITEMS.p133.name;
  let revealed = 0;
  shuffled(activeBots().filter((bot) => !bot.revealedByPassive && canRevealBotGuess(bot))).forEach((bot) => {
    if (revealed < count && revealBotGuess(bot, name)) revealed += 1;
  });
}

function applyTrinitySonBlessing(key) {
  const name = ITEMS.p132.name;
  if (key === "doubleSin") {
    addRoundEvent(`${name}: double SIN from every source this round.`);
    return;
  }
  if (key === "sin") {
    const gained = gainCredits(8, true, name);
    addRoundEvent(`${name} paid ${gained} SIN.`);
    return;
  }
  if (key === "rerolls") {
    state.freeRerolls = Math.max(0, Math.ceil(state.freeRerolls || 0)) + 4;
    state.freeRerollsUntilRound = state.round + 1;
    addRoundEvent(`${name} gave you 4 free rerolls.`);
  }
}

// Seal of the Son, "double SIN" blessing: every SIN you gain this round (sales aside) is doubled
function trinitySonSinBonus(entries) {
  if (trinitySonBlessing() !== "doubleSin") return 0;
  return entries
    .filter((entry) => !String(entry.source || "").startsWith("Sold "))
    .reduce((sum, entry) => sum + Math.max(0, entry.amount || 0), 0);
}

function applyTrinitySpiritOutcome(key) {
  const round = state.roundState;
  const name = ITEMS.p133.name;
  if (key === "memory") {
    const targets = activeBots();
    targets.forEach((bot) => addBotMemory(bot, 5, "", { source: name }));
    addRoundEvent(`${name} gave every DAMNED +5 MEMORY.`);
    return;
  }
  if (key === "bounty") {
    const targets = shuffled(activeBots().filter((bot) => botSin(bot) > 0)).slice(0, 2);
    targets.forEach((bot) => changeBotSin(bot, botSin(bot), `${name} doubled ${bot.name}'s BOUNTY.`, { source: name }));
    if (!targets.length) addRoundEvent(`${name} found no BOUNTY to double.`);
    return;
  }
  if (key === "reveal") {
    state.trinityRevealsNextRound = 4;
    addRoundEvent(`${name}: 4 DAMNED guesses will be revealed next round.`);
    return;
  }
  if (key === "artifacts") {
    const id = randomFrom(ACTIVE_IDS);
    const room = Math.max(0, activeInventoryLimit() - state.player.actives.length);
    const count = Math.min(3, room);
    for (let copy = 0; copy < count; copy += 1) state.player.actives.push(freeActiveCopy(id));
    if (count) state.activeCarouselIndex = state.player.actives.length - 1;
    addRoundEvent(
      count
        ? `${name} gave you ${count} ${ITEMS[id].name}${count === 1 ? "" : " copies"}.`
        : `${name} offered ${ITEMS[id].name}, but your ARTIFACTS are full.`
    );
    return;
  }
  if (key === "critical") {
    addRoundEvent(`${name}: your guess is CRITICAL this round.`);
    return;
  }
  if (key === "stubborn") {
    const targets = shuffled(trinityTargets({ bosses: false }).filter((bot) => !hasPersonality(bot, "Stubborn"))).slice(0, 4);
    targets.forEach((bot) => setBotPersonality(bot, "Stubborn", name));
    if (!targets.length) addRoundEvent(`${name} found no DAMNED to make STUBBORN.`);
    return;
  }
  if (key === "elite") {
    state.trinityEliteNextShop = true;
    addRoundEvent(`${name}: the next SEAL offer will be ELITE.`);
    return;
  }
  if (key === "eliminate") {
    const pool = trinityTargets({ bosses: false });
    const target = pool.length ? randomFrom(pool) : null;
    if (!target) {
      addRoundEvent(`${name} found no DAMNED to eliminate.`);
      return;
    }
    const hp = Math.max(0, Math.ceil(target.hp || 0));
    target.lastDamage = (target.lastDamage || 0) + hp;
    recordBotDamageSource(target, hp, name);
    target.hp = 0;
    target.deathCause = "trinity";
    target.deathNotice = "TAKEN";
    addRoundEvent(`${name} took ${target.name}.`);
    resolveEliminatedBots([target]);
    return;
  }
  if (key === "shield") {
    addRoundEvent(`${name}: you take no TARGET-difference damage this round.`);
    return;
  }
  if (key === "trinity") {
    const missing = missingTrinitySealIds();
    if (!missing.length) {
      // with all three Trinity SEALS it heals 3 SOUL instead, at end of round (after the round's damage)
      round.trinity.spiritHealed = true;
      return;
    }
    // 50%: ONE of the missing Trinity SEALS (picked at random) is offered in the next shop
    if (Math.random() < 0.5) {
      const pick = missing[Math.floor(Math.random() * missing.length)];
      state.trinityShopSealsNextShop = [pick];
      addRoundEvent(`${name}: ${ITEMS[pick].name} will appear in the next offerings.`);
    } else {
      addRoundEvent(`${name}: the other Trinity SEALS did not answer this time.`);
    }
  }
}

function projectedMemoryTarget(
  memoryEntry,
  modifier = state.roundState?.targetModifier ?? BASE_TARGET_MODIFIER,
  offset = state.roundState?.targetOffset ?? 0
) {
  if (!memoryEntry) return null;
  if (Number.isFinite(memoryEntry.tableAverage)) {
    return Math.ceil(memoryEntry.tableAverage * modifier + offset);
  }
  if (Number.isFinite(memoryEntry.target) && Number.isFinite(memoryEntry.targetModifier) && memoryEntry.targetModifier !== 0) {
    const previousOffset = Number.isFinite(memoryEntry.targetOffset) ? memoryEntry.targetOffset : 0;
    return Math.ceil(((memoryEntry.target - previousOffset) / memoryEntry.targetModifier) * modifier + offset);
  }
  return Number.isFinite(memoryEntry.target) ? memoryEntry.target : null;
}

function applyFurcasLastTargetGuessSet() {
  const entries = orderedPassiveEffectEntries("p72");
  const round = state.roundState;
  if (!entries.length || !round || !Number.isFinite(state.previousTarget)) return;
  const previous = Math.ceil(state.previousTarget);
  if (previous === 40) return;
  entries.forEach((entry) => {
    const targets = previous < 40 ? activeBots().filter((bot) => !bot.isBoss) : activeBots();
    if (!targets.length) return;
    const target = randomFrom(targets);
    const guess = previous < 40 ? 100 : 0;
    round.botSubmittedGuesses.set(target.id, guess);
    round.botEffectiveGuesses.set(target.id, guess);
    target.plannedGuess = guess;
    markPassiveEntryTriggered(entry);
    round.roundEvents.push(`Seal of Furcas set ${target.name}'s guess to ${guess} because the previous TARGET was ${previous}.`);
    const damage = furcasSelectedDamage(entry);
    if (damage > 0) {
      queueEndOfRoundBotDamage(target, damage, `Seal of Furcas dealt ${damage} damage to ${target.name}.`, "Seal of Furcas");
    }
  });
}

function applyBifronsTargetSevenSin() {
  const entries = orderedPassiveEffectEntries("p41");
  const round = state.roundState;
  if (!entries.length || !round || !Number.isFinite(round.criticalInteger)) return;
  if (round.criticalInteger % 7 !== 0) return;
  entries.forEach((entry) => {
    const sin = bifronsSinReward(entry);
    if (sin <= 0) return;
    const gained = gainCredits(sin, true, "Seal of Bifrons");
    markPassiveEntryTriggered(entry);
    round.roundEvents.push(`Seal of Bifrons paid ${gained} SIN because the TARGET was a multiple of 7.`);
  });
}

function memoryRawAverage(memoryEntry) {
  if (!memoryEntry) return null;
  if (Number.isFinite(memoryEntry.tableAverage)) return memoryEntry.tableAverage;
  if (Number.isFinite(memoryEntry.target) && Number.isFinite(memoryEntry.targetModifier) && memoryEntry.targetModifier !== 0) {
    const previousOffset = Number.isFinite(memoryEntry.targetOffset) ? memoryEntry.targetOffset : 0;
    return (memoryEntry.target - previousOffset) / memoryEntry.targetModifier;
  }
  return null;
}

function weightedMemoryAverage(entries, readValue) {
  let weighted = 0;
  let totalWeight = 0;
  entries.forEach((entry, index) => {
    const value = readValue(entry);
    if (!Number.isFinite(value)) return;
    const weight = index + 1;
    weighted += value * weight;
    totalWeight += weight;
  });
  return totalWeight ? weighted / totalWeight : null;
}

// Bosses have no personality. They play the best reply to what the table is likely to do:
// estimate the other players' weighted average from the rounds they remember (or a level-1
// guess when they remember nothing), then pick the whole number closest to the TARGET their
// own guess would produce. No noise, no bluffing.
function bossTargetFor(guess, othersSum, othersWeight, ownWeight, modifier, offset) {
  const total = othersWeight + ownWeight;
  if (total <= 0) return guess;
  return Math.ceil(Math.min(200, ((othersSum + guess * ownWeight) / total) * modifier + offset));
}

function bestBossGuess(othersAverage, othersWeight, ownWeight, modifier, offset) {
  const othersSum = othersAverage * othersWeight;
  const total = othersWeight + ownWeight;
  const denominator = 1 - (modifier * ownWeight) / total;
  const solved = Math.abs(denominator) > 0.05 ? ((modifier * othersSum) / total + offset) / denominator : othersAverage * modifier + offset;
  let best = clamp(Math.round(solved), 0, 100);
  let bestMiss = Infinity;
  for (let guess = Math.max(0, best - 6); guess <= Math.min(100, best + 6); guess += 1) {
    const miss = Math.abs(guess - bossTargetFor(guess, othersSum, othersWeight, ownWeight, modifier, offset));
    if (miss < bestMiss || (miss === bestMiss && Math.abs(guess - solved) < Math.abs(best - solved))) {
      best = guess;
      bestMiss = miss;
    }
  }
  return best;
}

function planBossGuess(bot) {
  const memory = bot.memory || [];
  const modifier = state.roundState?.targetModifier ?? currentTargetModifier();
  const offset = state.roundState?.targetOffset ?? 0;
  const ownWeight = botTargetWeight(bot);
  const playerWeight = 1 + wealthWeightBonus();
  const othersWeight =
    playerWeight +
    activeBots()
      .filter((other) => other.id !== bot.id)
      .reduce((sum, other) => sum + botTargetWeight(other), 0);
  const participantWeight = othersWeight + ownWeight;
  const recent = memory.slice(-Math.min(6, memory.length));
  const remembered = weightedMemoryAverage(recent, (entry) => {
    const rawAverage = memoryRawAverage(entry);
    if (!Number.isFinite(rawAverage)) return null;
    if (Number.isFinite(entry.ownGuess) && participantWeight > ownWeight) {
      return (rawAverage * participantWeight - entry.ownGuess * ownWeight) / (participantWeight - ownWeight);
    }
    return rawAverage;
  });
  // nothing remembered: assume the table plays one step of reasoning (50 x modifier)
  const othersAverage = clamp(remembered ?? 50 * clamp(modifier, 0.2, 1.5), 0, 100);
  return clampFixedWillGuess(bot, bestBossGuess(othersAverage, othersWeight, ownWeight, modifier, offset));
}

function clampFixedWillGuess(bot, guess) {
  if (!passiveStack("p107") || !hasPersonality(bot, "Stubborn")) return guess;
  const previousGuess = bot?.memory?.slice().reverse().find((entry) => Number.isFinite(entry?.ownGuess))?.ownGuess;
  if (!Number.isFinite(previousGuess)) return guess;
  return clamp(guess, previousGuess - 2, previousGuess + 2);
}

// YOU plays like you did: the best guess a BOSS can work out, then off by exactly as much as you
// missed the TARGET in one of your last SHADOW_BOSS.memoryRounds rounds (a new one is picked each round)
function planShadowGuess(bot) {
  const best = planBossGuess(bot);
  const misses = state.gameMemory
    .slice(-SHADOW_BOSS.memoryRounds)
    .filter((entry) => Number.isFinite(entry?.playerGuess) && Number.isFinite(entry?.target))
    .map((entry) => entry.playerGuess - entry.target);
  if (!misses.length) return best;
  return clamp(Math.round(best + randomFrom(misses)), 0, 100);
}

function planBotGuess(bot) {
  if (bot.isBoss) return bot.shadowOf ? planShadowGuess(bot) : planBossGuess(bot);
  // Seal of Padma: a bipolar DAMNED guesses the average of what both of its personalities would guess
  const personas = [{ type: bot.type, anchor: bot.anchor, aggression: bot.aggression, noise: bot.noise }];
  if (padmaActive() && bot.type2) {
    personas.push({
      type: bot.type2,
      anchor: bot.anchor2 ?? bot.anchor,
      aggression: bot.aggression2 ?? bot.aggression,
      noise: bot.noise2 ?? bot.noise
    });
  }
  const guesses = personas.map((persona) => planPersonaGuess(bot, persona));
  const guess = guesses.reduce((sum, value) => sum + value, 0) / guesses.length;
  return Math.ceil(clamp(clampFixedWillGuess(bot, guess), 0, 100));
}

// ---- how far a PERSONALITY may pull a guess (owner, Jan 1 2027) ----
// A DAMNED never plays a number that makes no sense for the round's modifier: 90 at x0.5, 80 at x0.9 after a
// TARGET of 30, 0 at x1.3. Its PERSONALITY still decides where it leans, but only inside a lane around the
// sensible guess: the last table's average x this round's modifier, or 50 x the modifier with no MEMORY.
// The lane is this many points each way (guessLane); tighter under x0.7, where every TARGET is low.
const PERSONALITY_LANE = { Analyst: 13, Follower: 18, Caller: 18, Anchor: 20, Drifter: 22, Stubborn: 26 };
const DEFAULT_PERSONALITY_LANE = 16;

const DRIFTER_MAX_DRIFT = PERSONALITY_LANE.Drifter;
const DRIFTER_NOISE_SCALE = 1.2; // x its noise either way (was 2)
const DRIFTER_SWING = [4, 10]; // the aggression swing (others 5-16)
const WILD_GUESS_DRIFT = [0.65, 1]; // a wild guess: this share of its lane away from the sensible guess

// the sensible guess this round, and the lowest and highest this PERSONALITY may play
function guessLane(type, sense, modifier, offset = 0) {
  const scale = clamp(modifier / 0.7, 0.8, 1);
  const width = Math.round((PERSONALITY_LANE[type] ?? DEFAULT_PERSONALITY_LANE) * scale);
  // the TARGET cannot pass this even if everyone guesses 100
  const ceiling = clamp(Math.ceil(100 * modifier + offset), 0, 100);
  // above x1 the TARGET climbs over the table's average, so very low guesses never pay (x1.2: 10, x1.3: 15)
  const floor = clamp(Math.ceil(50 * (modifier - 1)), 0, ceiling);
  // above x1 a table that keeps climbing pushes the TARGET past 100, where nobody can guess it: the DAMNED
  // stop climbing where the TARGET would be about 90
  const center = clamp(sense, floor, modifier > 1 ? Math.max(floor, (90 - offset) / modifier) : ceiling);
  return { center, width, low: Math.max(floor, center - width), high: Math.min(ceiling, center + width) };
}

// a guess past the edge of its lane lands a few points inside it, so the edge itself is not a tell
function keepInLane(guess, lane) {
  const give = Math.min(5, Math.floor((lane.high - lane.low) / 4));
  if (guess > lane.high) return lane.high - randomInt(0, give);
  if (guess < lane.low) return lane.low + randomInt(0, give);
  return guess;
}

// one personality's guess (before the STUBBORN clamp and rounding)
function planPersonaGuess(bot, persona) {
  const memory = bot.memory;
  const currentModifier = state.roundState?.targetModifier ?? currentTargetModifier();
  const offset = state.roundState?.targetOffset ?? 0;
  const drifter = persona.type === "Drifter";
  // a favourite number is a favourite at x0.8: it moves with the modifier, though not all the way
  const anchor = persona.anchor * Math.sqrt(currentModifier / BASE_TARGET_MODIFIER);
  const noise = () => randomInt(-persona.noise, persona.noise);
  let guess;
  let sense = 50 * currentModifier + offset;

  if (!memory.length) {
    guess = anchor + randomInt(-12, 12);
  } else {
    const last = memory[memory.length - 1];
    const prev = memory[memory.length - 2] || last;
    const lastTarget = projectedMemoryTarget(last, currentModifier) ?? last.target;
    const prevTarget = projectedMemoryTarget(prev, currentModifier) ?? prev.target ?? lastTarget;
    const trend = lastTarget - prevTarget;
    // guesses it saw last round were made for last round's modifier: read them at this round's
    const shift = last.targetModifier > 0 ? currentModifier / last.targetModifier : 1;
    sense = lastTarget;

    if (persona.type === "Analyst") {
      guess = lastTarget + trend * 0.45 + noise();
    } else if (persona.type === "Follower") {
      guess = last.playerGuess * shift * 0.52 + lastTarget * 0.48 + noise();
    } else if (persona.type === "Stubborn") {
      guess = anchor * 0.72 + lastTarget * 0.28 + noise();
    } else if (drifter) {
      const spread = Math.round(persona.noise * DRIFTER_NOISE_SCALE);
      guess = lastTarget + randomInt(-spread, spread);
    } else if (persona.type === "Caller") {
      guess = last.botAverage * shift * 0.62 + lastTarget * 0.38 + noise();
    } else {
      guess = anchor * 0.42 + lastTarget * 0.58 + noise();
    }
  }

  const lane = guessLane(persona.type, sense, currentModifier, offset);

  if (Math.random() < persona.aggression * 0.62) {
    const direction = Math.random() < 0.5 ? -1 : 1;
    guess += direction * (drifter ? randomInt(DRIFTER_SWING[0], DRIFTER_SWING[1]) : randomInt(5, 16));
  }

  // a wild guess goes near the edge of its lane (it used to be 0, 100 or any number)
  if (Math.random() < persona.aggression * 0.09) {
    const drift = randomInt(Math.round(lane.width * WILD_GUESS_DRIFT[0]), Math.round(lane.width * WILD_GUESS_DRIFT[1]));
    guess = lane.center + (Math.random() < 0.5 ? -1 : 1) * drift;
  }

  return keepInLane(guess, lane);
}

// BOSS guesses stay hidden unless something reveals them on purpose (owner, Dec 6 2026): the Seal of Naberius
// ("BOSS guesses can be revealed") lets every reveal pick a BOSS (the free reveal each round, other SEALS);
// the Seal of Gusion and the Seal of Zepar reveal a BOSS they marked the round before
// (applyPendingNextRoundBossReveals); Mummified Lamb picks a BOSS only with the Fifth Pentacle of the Moon.
const BOSS_REVEAL_SEAL_IDS = ["p65"];

function bossRevealAllowedBySeals() {
  return orderedPassiveEffectEntries(BOSS_REVEAL_SEAL_IDS).length > 0;
}

function revealedDamnedCount() {
  return activeBots().filter((bot) => bot.revealedByPassive).length;
}

// Seal of Pyros: DAMNED can be revealed more than once a round; every reveal adds a reveal stack
function pyrosActive() {
  return Boolean(passiveStack("p123"));
}

function revealStacks(bot) {
  return bot?.revealedByPassive ? Math.max(1, Math.ceil(bot.revealStacks || 1)) : 0;
}

// how many times effects that target revealed DAMNED affect this DAMNED (one per reveal stack with Pyros)
function revealMultiplicity(bot) {
  if (!bot?.revealedByPassive) return 0;
  return pyrosActive() ? revealStacks(bot) : 1;
}

function canRevealBotGuess(bot, options = {}) {
  if (!bot || bot.hp <= 0 || bot.eliminated || botHasPassive(bot, "shield")) return false;
  if (bot.revealedByPassive) return true;
  if (revealedDamnedCount() >= MAX_REVEALED_DAMNED) return false;
  if (bot.isBoss && options.denyBoss) return false;
  return options.allowBoss || !bot.isBoss || bossRevealAllowedBySeals();
}

function revealBotGuess(bot, source = "", entry = null, options = {}) {
  if (!canRevealBotGuess(bot, options)) return false;
  const wasRevealed = Boolean(bot.revealedByPassive);
  const stacked = wasRevealed && pyrosActive();
  bot.revealedByPassive = true;
  bot.revealStacks = wasRevealed ? Math.max(1, Math.ceil(bot.revealStacks || 1)) + (stacked ? 1 : 0) : 1;
  state.roundState?.revealedBotIds?.add(bot.id);
  if (entry && (!wasRevealed || stacked)) markPassiveEntryTriggered(entry);
  if (source && !wasRevealed) addRoundEvent(`${source} revealed ${bot.name}'s guess.`);
  if (source && stacked) addRoundEvent(`${source} revealed ${bot.name}'s guess again (x${bot.revealStacks}).`);
  if (!wasRevealed) {
    orderedPassiveEffectEntries("p104").forEach((stubbornEntry) => {
      setBotPersonality(bot, "Stubborn", passiveName("p104", "Seal of Alloces"), { markEntry: stubbornEntry });
    });
    applyVeparEdgeReveal(bot);
  }
  return !wasRevealed || stacked;
}

// the leftmost / rightmost living DAMNED at the table
function isTableEdgeBot(bot) {
  const living = activeBots();
  if (!bot || !living.length) return false;
  return living[0].id === bot.id || living[living.length - 1].id === bot.id;
}

// Seal of Vepar: the first time each round the leftmost or rightmost DAMNED is revealed (by anything),
// reveal one more DAMNED. Once per round, so a reveal it makes on the other edge does not chain.
function applyVeparEdgeReveal(bot) {
  const round = state.roundState;
  if (!round || !isTableEdgeBot(bot)) return;
  orderedPassiveEffectEntries("p61").forEach((entry) => {
    if (!round.veparEdgeReveals || typeof round.veparEdgeReveals !== "object") round.veparEdgeReveals = {};
    const key = entry.sourceId || entry.id;
    if (round.veparEdgeReveals[key]) return;
    const candidates = activeBots().filter((candidate) => !candidate.revealedByPassive && canRevealBotGuess(candidate));
    if (!candidates.length) return;
    round.veparEdgeReveals[key] = true;
    revealBotGuess(randomFrom(candidates), ITEMS.p61.name, entry);
  });
}

function applyHighMemoryReveals() {
  const entries = orderedPassiveEffectEntries("p81");
  if (!entries.length) return;
  entries.forEach((entry) => {
    state.bots
      .filter((bot) => (bot.memory?.length || 0) > 16)
      .forEach((bot) => revealBotGuess(bot, passiveName("p81", "Seal of Buer"), entry));
  });
}

function applyGuessReveals() {
  if (state.stage !== "guess" || !state.roundState) return;
  const bossRevealAllowed = bossRevealAllowedBySeals();
  const amonEntries = orderedPassiveEffectEntries("p59");
  const extraReveals = extraRevealEntries().length;
  const revealableBots = state.bots.filter(
    (bot) =>
      (bossRevealAllowed || !bot.isBoss) &&
      bot.hp > 0 &&
      !bot.eliminated &&
      !botHasPassive(bot, "shield")
  );
  const desiredRevealCount = Math.min(revealableBots.length, MAX_REVEALED_DAMNED, 1 + extraReveals);
  const revealedCount = revealableBots.filter((bot) => bot.revealedByPassive).length;
  // one at a time: a reveal can set off another (Seal of Vepar), which must not take one of these slots
  const missing = Math.max(0, desiredRevealCount - revealedCount);
  for (let count = 0; count < missing; count += 1) {
    const hiddenBots = revealableBots.filter((bot) => !bot.revealedByPassive && canRevealBotGuess(bot));
    if (!hiddenBots.length) break;
    revealBotGuess(randomFrom(hiddenBots));
  }
  applyPyrosStartReveals(revealableBots);
  applyHighMemoryReveals();
  applyAmonRevealRewards(revealableBots.filter((bot) => bot.revealedByPassive), amonEntries);
}

// SEALS that add one extra reveal each round (Goetic reveal SEALS and the Seal of Cassiel (p102); other special
// SEALS do not add reveals). Amon always does; the others only when their condition holds:
// Vine on a 50% roll (rolled once per round), the Seal of Cassiel (p102) if any DAMNED died last round. (Seal of Vepar reveals from revealBotGuess, on an edge reveal.)
function extraRevealEntries() {
  return orderedPassiveEffectEntries(["p59", "p64", "p102"]).filter((entry) => {
    if (entry.id === "p59") return true;
    let active = false;
    if (entry.id === "p64") active = vineRevealRoll(entry);
    if (entry.id === "p102") active = (state.previousRoundEliminationsForMartyrs || 0) > 0;
    if (active) markExtraRevealTriggered(entry);
    return active;
  });
}

// reveals are re-applied several times a round; count the trigger once
function markExtraRevealTriggered(entry) {
  const round = state.roundState;
  if (!round) return;
  if (!round.extraRevealMarked || typeof round.extraRevealMarked !== "object") round.extraRevealMarked = {};
  const key = entry.sourceId || entry.id;
  if (round.extraRevealMarked[key]) return;
  round.extraRevealMarked[key] = true;
  markPassiveEntryTriggered(entry);
}

// Seal of Vine: one 50% roll per round, kept so the reveal count does not change when reveals are re-applied
function vineRevealRoll(entry) {
  const round = state.roundState;
  if (!round) return false;
  if (!round.vineRevealRolls || typeof round.vineRevealRolls !== "object") round.vineRevealRolls = {};
  const key = entry.sourceId || entry.id;
  if (typeof round.vineRevealRolls[key] !== "boolean") round.vineRevealRolls[key] = Math.random() < 0.5;
  return round.vineRevealRolls[key];
}

// Seal of Pyros: at the start of every round it reveals one DAMNED (ELITE: +1 each level), chosen from ALL
// DAMNED, including ones that are already revealed (they gain a reveal stack). Done once per round.
function applyPyrosStartReveals(revealableBots) {
  const round = state.roundState;
  const entries = orderedPassiveEffectEntries("p123");
  if (!round || !entries.length) return;
  const owed = entries.reduce((sum, entry) => sum + 1 + passiveEntryEliteLevels(entry), 0);
  const done = Math.max(0, Math.ceil(round.pyrosRevealsDone || 0));
  round.pyrosRevealsDone = Math.max(done, owed);
  for (let index = done; index < owed; index += 1) {
    const candidates = revealableBots.filter((bot) => canRevealBotGuess(bot));
    if (!candidates.length) return;
    revealBotGuess(randomFrom(candidates), passiveName("p123", "Seal of Pyros"), entries[0]);
  }
}

function applyAmonRevealRewards(revealedBots, entries = orderedPassiveEffectEntries("p59")) {
  const round = state.roundState;
  if (!round || !entries.length || !revealedBots.length) return;
  entries.forEach((entry) => {
    let triggered = false;
    revealedBots.forEach((bot) => {
      // one reward per reveal stack (Seal of Pyros)
      for (let stack = 1; stack <= revealMultiplicity(bot); stack += 1) {
        const key = `${entry.sourceId || entry.id}:${bot.id}:${stack}`;
        if (round.amonRewardKeys.has(key)) continue;
        round.amonRewardKeys.add(key);
        const bounty = passiveEntryScaledValue(entry, 2);
        const bountyResult = changeBotSin(bot, bounty, "", { source: ITEMS.p59?.name || "Seal of Amon" });
        const memoryAdded = addBotMemory(bot, 2, "", { source: ITEMS.p59?.name || "Seal of Amon" });
        if (bountyResult.gained > 0 || memoryAdded > 0) triggered = true;
      }
    });
    if (triggered) {
      markPassiveEntryTriggered(entry);
      round.roundEvents.push(`${ITEMS.p59?.name || "Seal of Amon"} rewarded revealed DAMNED with BOUNTY and MEMORY.`);
    }
  });
}

function grantDevTemporaryArtifact(source) {
  const id = randomFrom(ACTIVE_IDS);
  if (!id) return null;
  const active = devTemporaryActiveCopy(id);
  state.player.actives.push(active);
  state.roundState?.devTemporaryActiveUids?.add(active.uid);
  normalizeActiveCarouselIndex();
  addRoundEvent(`${source} granted temporary ${active.name}.`);
  return active;
}

function clearDevTemporaryArtifacts() {
  const round = state.roundState;
  const temporaryUids = round?.devTemporaryActiveUids;
  if (!temporaryUids?.size) return;
  state.player.actives = state.player.actives.filter((item) => !item?.devTemporary && !temporaryUids.has(item?.uid));
  temporaryUids.clear();
  normalizeActiveCarouselIndex();
}

function devSealTargetDamned() {
  return activeBots().filter((bot) => !bot.immortal);
}

// Dev SEALs that still act the moment the TARGET is revealed (GUESS): Dantre moves the TARGET itself,
// Serafeim's ARTIFACTS must arrive while they can still be used this round.
// Every other dev SEAL acts when READY is pressed, so it plays in the seal animation like the rest.
const DEV_SEALS_AT_REVEAL = new Set(["p92", "p94"]);

function applyDevSealsAtReveal() {
  const round = state.roundState;
  if (!round || round.devSealsRolled) return;
  round.devSealsRolled = true;
  applyDevSealEntries(Array.from(DEV_SEAL_IDS).filter((id) => DEV_SEALS_AT_REVEAL.has(id)));
}

function applyDevSealsAfterReady() {
  const round = state.roundState;
  if (!round || round.devSealsAfterReadyRolled) return;
  round.devSealsAfterReadyRolled = true;
  applyDevSealEntries(Array.from(DEV_SEAL_IDS).filter((id) => !DEV_SEALS_AT_REVEAL.has(id)));
}

function applyDevSealEntries(ids) {
  const round = state.roundState;
  const entries = orderedPassiveEffectEntries(ids);
  if (!entries.length) return;

  entries.forEach((entry) => {
    const source = ITEMS[entry.id]?.name || "Dev Seal";
    // Fourth Pentacle of Saturn needs a revealed DAMNED; no roll (and no glow) without one
    if (entry.id === "p95" && !devSealTargetDamned().some((bot) => bot.revealedByPassive)) return;
    if (Math.random() >= devSealEntryChance(entry)) return;
    markPassiveEntryTriggered(entry);

    if (entry.id === "p92") {
      const guess = Math.ceil(round.playerEffectiveGuess);
      if (!Number.isFinite(guess)) return;
      const before = round.target;
      const base = (round.tableAverage || 0) * (round.targetModifier || 0);
      round.targetOffset = guess - base;
      recalculateTarget();
      addRoundEvent(`${source} changed the TARGET from ${formatNumber(before)} to ${formatNumber(round.target)}.`);
      return;
    }

    if (entry.id === "p93") {
      let total = 0;
      devSealTargetDamned().forEach((bot) => {
        const bounty = botRegularBounty(bot);
        if (bounty <= 0) return;
        const result = changeBotSin(bot, Math.ceil(bounty * 0.5), "", { source });
        total += result.gained;
      });
      addRoundEvent(total > 0 ? `${source} added ${total} total BOUNTY (x1.5).` : `${source} found no BOUNTY to multiply.`);
      return;
    }

    if (entry.id === "p94") {
      const granted = [];
      for (let count = 0; count < 5; count += 1) {
        const artifact = grantDevTemporaryArtifact(source);
        if (artifact) granted.push(artifact.name);
      }
      addRoundEvent(
        granted.length
          ? `${source} gave ${granted.length} temporary ARTIFACTS for this round.`
          : `${source} found no ARTIFACTS to grant.`
      );
      return;
    }

    if (entry.id === "p95") {
      // every revealed DAMNED takes 10 for every revealed DAMNED, itself included
      // (once per its own reveal stack with the Seal of Pyros)
      const targets = devSealTargetDamned().filter((bot) => bot.revealedByPassive);
      let total = 0;
      targets.forEach((bot) => {
        const damage = SATURN_FOURTH_DAMAGE * targets.length * revealMultiplicity(bot);
        total += queueEndOfRoundBotDamage(bot, damage, `${source} dealt ${damage} damage to revealed ${bot.name}.`, source);
      });
      addRoundEvent(total > 0 ? `${source} dealt ${total} total damage to the revealed DAMNED.` : `${source} found no revealed DAMNED.`);
      return;
    }

    if (entry.id === "p96") {
      let changed = 0;
      let vulnerable = 0;
      devSealTargetDamned().forEach((bot) => {
        if (hasPersonality(bot, "Stubborn")) {
          round.padmaVulnerableBotIds?.add(bot.id);
          vulnerable += 1;
          return;
        }
        if (setBotPersonality(bot, "Stubborn", source)) changed += 1;
      });
      addRoundEvent(`${source} made ${changed} personalities STUBBORN and marked ${vulnerable} already STUBBORN DAMNED for extra damage.`);
      return;
    }

    if (entry.id === "p97") {
      const targets = devSealTargetDamned();
      const memoryReferenceTargets = targets.filter((bot) => !bot.isBoss);
      const maxMemory = Math.max(0, ...(memoryReferenceTargets.length ? memoryReferenceTargets : targets).map((bot) => bot.memory?.length || 0));
      let memoryAdded = 0;
      let damage = 0;
      targets.forEach((bot) => {
        const originalMemory = bot.memory?.length || 0;
        memoryAdded += addBotMemory(bot, Math.max(0, maxMemory - originalMemory), "", { source });
        if (originalMemory > 0) {
          damage += queueEndOfRoundBotDamage(bot, originalMemory, `${source} dealt ${originalMemory} damage to ${bot.name}.`, source);
        }
      });
      addRoundEvent(`${source} used ${maxMemory} as the living MEMORY peak, added ${memoryAdded} MEMORY, and queued ${damage} total damage.`);
      return;
    }

    if (entry.id === "p110") {
      const targets = devSealTargetDamned();
      let memoryRemoved = 0;
      let bountyRemoved = 0;
      targets.forEach((bot) => {
        const memory = bot.memory?.length || 0;
        if (memory > 0) {
          memoryRemoved += memory;
          bot.memory = [];
          recordBotMemoryLoss(bot, memory, source);
        }
        const bounty = botRegularBounty(bot);
        if (bounty > 0) {
          const result = changeBotSin(bot, -bounty, "", {
            source,
            triggerLossDamage: false
          });
          bountyRemoved += result.lost;
        }
      });
      const damage = memoryRemoved + bountyRemoved;
      if (damage > 0) {
        queueEndOfRoundBotDamages(
          targets,
          damage,
          (bot, dealt) => `${source} dealt ${dealt} removed MEMORY and BOUNTY damage to ${bot.name}.`,
          source
        );
      }
      addRoundEvent(
        damage > 0
          ? `${source} removed ${memoryRemoved} MEMORY and ${bountyRemoved} BOUNTY, then queued ${damage} damage to every DAMNED.`
          : `${source} found no MEMORY or BOUNTY to remove.`
      );
    }
  });
}

function cloneRoundRevealSources(sources) {
  return (sources || []).map((entry) => ({ ...entry }));
}

// a DAMNED that fell this round before READY: its SOUL shows 0, but the KO waits for READY
function botDeathAwaitsReady(bot) {
  const round = state.roundState;
  return Boolean(
    round && !round.penaltiesApplied && bot?.eliminated && !bot.immortal && round.aliveIdsAtStart?.has?.(bot.id)
  );
}

// KOs and BOUNTY SIN of DAMNED whose KO is still waiting for READY (kept off the HUD until then)
function deathsAwaitingReady() {
  const bots = (state.bots || []).filter((bot) => botDeathAwaitsReady(bot));
  return {
    count: bots.length,
    reward: bots.reduce((sum, bot) => sum + Math.max(0, Number(bot.eliminationReward) || 0), 0)
  };
}

function captureRoundRevealSnapshot() {
  const round = state.roundState;
  return {
    stage: state.stage,
    roundEventCount: round?.roundEvents?.length || 0,
    triggeredPassiveIds: Array.from(round?.triggeredPassiveIds || []),
    player: {
      hp: state.player.hp,
      credits: state.player.credits,
      lastDamage: state.playerLastDamage || 0,
      lastHeal: state.playerLastHeal || 0,
      lastCredits: state.playerLastCredits || 0,
      damageSources: cloneRoundRevealSources(state.playerDamageSources),
      healSources: cloneRoundRevealSources(state.playerHealSources),
      creditSources: cloneRoundRevealSources(state.playerCreditSources)
    },
    bots: state.bots.map((bot) => ({
      id: bot.id,
      hp: bot.hp,
      maxHp: bot.maxHp,
      eliminated: Boolean(bot.eliminated) && !botDeathAwaitsReady(bot),
      damageTakenTotal: bot.damageTakenTotal || 0,
      lastDamage: bot.lastDamage || 0,
      lastHeal: bot.lastHeal || 0,
      lastSinDelta: bot.lastSinDelta || 0,
      lastMemoryDelta: bot.lastMemoryDelta || 0,
      damageSources: cloneRoundRevealSources(bot.damageSources),
      healSources: cloneRoundRevealSources(bot.healSources),
      sinSources: cloneRoundRevealSources(bot.sinSources),
      memorySources: cloneRoundRevealSources(bot.memorySources)
    }))
  };
}

function roundRevealAnimationActive() {
  return Boolean(state.roundRevealAnimation?.active);
}

let satanSealTimers = [];

// the SEALS a step of the READY animation stands for (the Trinity SEALS can share one)
function roundRevealStepIds(step) {
  return step?.ids || (step?.id ? [step.id] : []);
}

function clearRoundRevealTimer() {
  satanSealTimers.forEach((timer) => clearTimeout(timer));
  satanSealTimers = [];
  if (!roundRevealTimer) return;
  clearTimeout(roundRevealTimer);
  roundRevealTimer = null;
}

function resetRoundRevealAnimation() {
  clearRoundRevealTimer();
  state.roundRevealAnimation = null;
}

function roundRevealSealName(id) {
  const entry = passiveEntry(id);
  return entry ? passiveDisplayName(entry) : ITEMS[id]?.name || "Seal";
}

function roundRevealEventMatchesSeal(id, event) {
  const text = normalizeGameText(event || "");
  const baseName = normalizeGameText(ITEMS[id]?.name || "");
  const displayName = normalizeGameText(roundRevealSealName(id));
  // Seal of Amy's step also shows what its copied SEAL did
  const copiedId = id === AMY_SEAL_ID ? amyCopyThisRound() : null;
  const copiedName = copiedId ? normalizeGameText(ITEMS[copiedId].name) : "";
  return Boolean(
    (baseName && text.includes(baseName)) ||
      (displayName && text.includes(displayName)) ||
      (copiedName && text.includes(copiedName))
  );
}

// SEALS that multiply the damage the DAMNED take: they cast last in the READY animation,
// since they multiply what every other SEAL dealt (owner's rule, Nov 2026)
const DAMAGE_MULTIPLIER_SEAL_IDS = new Set(["p74", "p75", "p76", "p77", "p78", "p79", "p80"]);

function isDamageMultiplierSealStep(id) {
  if (DAMAGE_MULTIPLIER_SEAL_IDS.has(id)) return true;
  // Seal of the Father only multiplies with its "double damage" blessing
  if (id === "p131") return trinityFatherBlessing() === "double";
  // Seal of Amy's step is the SEAL it copied this round
  if (id === AMY_SEAL_ID) {
    const copiedId = amyCopyThisRound();
    return Boolean(copiedId && copiedId !== AMY_SEAL_ID && isDamageMultiplierSealStep(copiedId));
  }
  return false;
}

// every SEAL that triggered this round and has not been animated yet, including ones whose
// condition was met before READY (they wait for it). onlyIds limits it (the reveal-time Dev SEALS).
// Damage multipliers go after all the others, each group in trigger order.
function buildRoundRevealSequence(beforeSnapshot, onlyIds = null) {
  const round = state.roundState;
  if (!round) return [];
  const animated = round.animatedPassiveIds || new Set();
  const finalEvents = (round.roundEvents || []).slice();
  const ids = Array.from(round.triggeredPassiveIds || []).filter(
    (id) => PASSIVE_IDS.includes(id) && !animated.has(id) && (!onlyIds || onlyIds.has(id))
  );
  const ordered = [...ids.filter((id) => !isDamageMultiplierSealStep(id)), ...ids.filter((id) => isDamageMultiplierSealStep(id))];
  const steps = [];
  ordered.forEach((id) => {
    const events = finalEvents.filter((event) => roundRevealEventMatchesSeal(id, event));
    // the Trinity SEALS share one slot and cast together: one step for those that follow one another (the Father's
    // double blessing is a multiplier, so it keeps its own step at the end)
    const previous = steps[steps.length - 1];
    if (previous && TRINITY_SEAL_IDS.has(id) && TRINITY_SEAL_IDS.has(previous.id) && isDamageMultiplierSealStep(id) === isDamageMultiplierSealStep(previous.id)) {
      previous.ids.push(id);
      previous.events.push(...events);
      previous.name = trinitySlotName();
      return;
    }
    steps.push({ id, ids: [id], name: roundRevealSealName(id), events });
  });
  return steps;
}

// a SEAL that acted before the snapshot is already counted in the snapshot's SOUL and SIN;
// put those amounts back so its step shows them happening, like any other SEAL
function rebaseRoundRevealSnapshot(beforeSnapshot, sequence) {
  if (!beforeSnapshot || !sequence.length) return;
  const ids = new Set(sequence.flatMap(roundRevealStepIds));
  const fromSequence = (sources) => (sources || []).filter((entry) => ids.has(sealIdFromStatSource(entry?.source)));
  const total = (sources, options) =>
    fromSequence(sources).reduce((sum, entry) => {
      if (options?.damage && entry?.kind === "saved") return sum;
      const raw = Number(entry?.amount || 0);
      if (!Number.isFinite(raw) || raw === 0) return sum;
      const amount = raw > 0 ? Math.ceil(raw) : -Math.ceil(Math.abs(raw));
      return sum + (options?.signed ? amount : Math.abs(amount));
    }, 0);
  (beforeSnapshot.bots || []).forEach((bot) => {
    const damage = total(bot.damageSources, { damage: true });
    const healing = total(bot.healSources);
    bot.hp = Math.max(0, bot.hp + damage - healing);
    bot.damageTakenTotal = Math.max(0, (bot.damageTakenTotal || 0) - damage);
  });
  const player = beforeSnapshot.player;
  if (player) {
    player.hp = Math.max(0, player.hp + total(player.damageSources, { damage: true }) - total(player.healSources));
    player.credits -= total(player.creditSources, { signed: true });
  }
}

// a dark swell that rises while the seal fills and grows; the slam has its own sound
function playRoundRevealStepSfx() {
  playGameSfx("sealCharge");
}

function scheduleRoundRevealAnimation() {
  clearRoundRevealTimer();
  if (!roundRevealAnimationActive()) return;
  const animation = state.roundRevealAnimation;
  const satan = currentRoundRevealStep()?.id === "p111";
  // the Seal of Satan shows its damage while it casts, one DAMNED per symbol (09-seal-triggers.js)
  if (satan && animation.phase === "seal") {
    satanSealTimers = SATAN_SEAL_BEATS.map((at, index) => setTimeout(() => satanSealBeat(index), gameMs(at * 1000)));
  }
  roundRevealTimer = setTimeout(advanceRoundRevealAnimation, gameMs(satan ? SATAN_SEAL_STEP_MS[animation.phase] : 1000));
}

function startRoundRevealAnimation(beforeSnapshot, options = {}) {
  const sequence = buildRoundRevealSequence(beforeSnapshot, options.onlyIds || null);
  if (!sequence.length) return false;
  rebaseRoundRevealSnapshot(beforeSnapshot, sequence);
  sequence.flatMap(roundRevealStepIds).forEach((id) => state.roundState?.animatedPassiveIds?.add(id));
  clearRoundRevealTimer();
  state.roundRevealAnimation = {
    active: true,
    phase: "seal",
    stepIndex: 0,
    sequence,
    before: beforeSnapshot
  };
  playRoundRevealStepSfx();
  scheduleRoundRevealAnimation();
  return true;
}

function advanceRoundRevealAnimation() {
  const animation = state.roundRevealAnimation;
  if (!animation?.active) return;
  if (animation.phase === "seal") {
    // the slam at the end of the fill is the sound of this step now
    animation.phase = "effect";
    render();
    scheduleRoundRevealAnimation();
    return;
  }
  animation.stepIndex += 1;
  if (animation.stepIndex >= animation.sequence.length) {
    finishRoundRevealAnimation();
    return;
  }
  animation.phase = "seal";
  playRoundRevealStepSfx();
  render();
  scheduleRoundRevealAnimation();
}

function finishRoundRevealAnimation() {
  resetRoundRevealAnimation();
  render();
}

function submitGuess() {
  if (state.stage !== "guess" || state.gameOver) return;
  const input = document.querySelector("#guessInput");
  const rawGuess = (input?.value || "").trim();
  const submitted = Number(rawGuess);
  const maxGuess = playerGuessLimit();
  if (!rawGuess || !Number.isFinite(submitted) || submitted < 0 || submitted > maxGuess) {
    showInvalidGuessPopup();
    return;
  }

  playGuessSfx();
  const guess = Math.ceil(submitted);
  const round = state.roundState;
  round.playerSubmittedGuess = guess;
  round.playerEffectiveGuess = applyGuessMutation("Player", guess);

  state.bots.filter((bot) => !bot.eliminated).forEach((bot) => {
    round.botSubmittedGuesses.set(bot.id, bot.plannedGuess);
    round.botEffectiveGuesses.set(bot.id, applyGuessMutation(bot.name, bot.plannedGuess, bot));
  });
  applyFurcasLastTargetGuessSet();

  round.edgeGambitStacks = 0;

  recalculateTarget();
  // Guess quality compares the number you typed with this TARGET, before ARTIFACTS or reveal SEALS move it
  round.revealedTarget = round.target;
  if (typeof missionsNoteReveal === "function") missionsNoteReveal();
  applyEligosExactGuess();
  // seals acting at reveal get their seal animation now; while Dantre's plays, the old TARGET stays on screen
  const beforeReveal = captureRoundRevealSnapshot();
  const shownBefore = { target: round.target, offset: round.targetOffset };
  applyDevSealsAtReveal();
  round.targetBeforeRevealSeals = round.target !== shownBefore.target ? shownBefore : null;
  state.stage = "active";
  addLog(`Target revealed at ${formatNumber(round.target)}. CRITICAL integer: ${round.criticalInteger}.`);
  // only the reveal-time Dev SEALS (Dantre, Serafeim) animate now; every other SEAL waits for READY.
  // The guesses are shown one by one first (09-table-fx.js), and those SEALS wait for the TARGET's boom.
  const startRevealSeals = () => startRoundRevealAnimation(beforeReveal, { onlyIds: DEV_SEALS_AT_REVEAL });
  if (!startGuessReveal(startRevealSeals)) startRevealSeals();
  render();
}

// Seal of Eligos: your guess equals the TARGET as it is revealed (before any ARTIFACT or reveal SEAL moves it)
function applyEligosExactGuess() {
  const round = state.roundState;
  const entries = orderedPassiveEffectEntries("p119");
  if (!round || !entries.length) return false;
  if (!Number.isFinite(round.playerEffectiveGuess) || Math.ceil(round.playerEffectiveGuess) !== Math.ceil(round.target)) return false;
  state.exactGuessCritCharged = true;
  round.eligosExactGuess = true;
  entries.forEach((entry) => {
    markPassiveEntryTriggered(entry);
    const eliteSin = 5 * passiveEntryEliteLevels(entry);
    if (eliteSin > 0) gainCredits(eliteSin, true, ITEMS.p119.name);
  });
  round.roundEvents.push(`${ITEMS.p119.name}: your guess was exactly the TARGET. Your next CRITICAL deals 20% max SOUL.`);
  return true;
}

function applyGuessMutation(name, guess, bot = null) {
  if (bot) return guess;
  return applyCorruptionGuessMutation(guess);
}

function botTargetWeight(bot) {
  return bot?.finalKey === "jesus" ? 3 : 1;
}

function recalculateTarget() {
  const round = state.roundState;
  let weightedTotal = 0;
  let totalWeight = 0;

  const addWeightedGuess = (guess, weight = 1) => {
    if (!Number.isFinite(guess) || weight <= 0) return;
    weightedTotal += guess * weight;
    totalWeight += weight;
  };

  const sinWeight = wealthWeightBonus();
  const playerWeight = 1 + sinWeight;
  addWeightedGuess(round.playerEffectiveGuess, playerWeight);

  state.bots.forEach((bot) => {
    const guess = round.botEffectiveGuesses.get(bot.id);
    if (!round.removedBotIds.has(bot.id)) {
      addWeightedGuess(guess, botTargetWeight(bot));
    }
  });

  round.extraAverageGuesses.forEach((entry) => {
    addWeightedGuess(entry.guess);
  });

  round.tableAverage = totalWeight ? weightedTotal / totalWeight : 0;
  const rawTarget = round.tableAverage * round.targetModifier + round.targetOffset;
  round.target = Math.ceil(Math.min(200, rawTarget));
  round.criticalInteger = round.target;
}

function readyRound() {
  if (state.stage !== "active" || !state.roundState || state.roundState.penaltiesApplied) return;
  if (state.pendingActive) {
    addLog("Finish the Artifact target first.");
    render();
    return;
  }
  const beforeReveal = captureRoundRevealSnapshot();
  playReadySfx();
  applyPenalties();
  if (startRoundRevealAnimation(beforeReveal)) {
    render();
    return;
  }
  render();
}

function performMainAction() {
  // the guesses being shown one by one: Skip shows them all and the TARGET
  if (guessRevealActive()) {
    finishGuessReveal();
    return;
  }
  if (roundRevealAnimationActive()) {
    finishRoundRevealAnimation();
    return;
  }
  // the last breath before the death card: skip to the card, never into a new run
  if (lastBreathHoldsCard()) {
    skipLastBreath();
    return;
  }
  if (state.stage === "guess") submitGuess();
  else if (state.stage === "active") readyRound();
  else if (state.stage === "summary") {
    playNextRoundSfx();
    advanceAfterSummary();
  } else if (state.stage === "ended") {
    if (state.gameOver && state.inspectingGameOver) {
      // Inspect on the death screen: back to the death screen, not a new run
      state.inspectingGameOver = false;
      render();
    } else {
      startGame();
    }
  }
}

function shouldUseArcadeEnterShortcut(event) {
  if (event.key !== "Enter" || event.defaultPrevented) return false;
  if (state.mode !== "arcade" || state.pauseOpen) return false;
  if (introCapturesInput()) return false;
  if (!["guess", "active", "summary", "ended"].includes(state.stage)) return false;
  const target = event.target;
  if (target?.closest?.("button, a, select, textarea, [contenteditable='true']")) return false;
  if (target?.tagName === "INPUT" && target.id !== "guessInput") return false;
  const mainAction = document.querySelector("#mainAction");
  return Boolean(mainAction && !mainAction.disabled);
}

function installArcadeEnterShortcut() {
  document.addEventListener("keydown", (event) => {
    if (!shouldUseArcadeEnterShortcut(event)) return;
    event.preventDefault();
    document.querySelector("#mainAction")?.click();
  });
}

