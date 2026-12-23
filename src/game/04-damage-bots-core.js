function recordPlayerDamageSource(amount, source, kind = "") {
  const damage = Math.max(0, Math.ceil(amount));
  if (damage <= 0 || !source) return;
  state.playerDamageSources = state.playerDamageSources || [];
  state.playerDamageSources.push({ amount: damage, source, kind });
  if (kind === "saved") recordSealStatFromSource("saved", damage, source);
}

function recordPlayerHealSource(amount, source) {
  const healed = Math.max(0, Math.ceil(amount));
  if (healed <= 0 || !source) return;
  state.playerHealSources = state.playerHealSources || [];
  state.playerHealSources.push({ amount: healed, source });
  recordSealStatFromSource("healing", healed, source);
}

function recordPlayerCreditSource(amount, source) {
  const credits = Math.max(0, Math.ceil(amount));
  if (credits <= 0 || !source) return;
  state.playerCreditSources = state.playerCreditSources || [];
  state.playerCreditSources.push({ amount: credits, source });
  recordSealStatFromSource("credits", credits, source);
}

function recordBotSinSource(bot, amount, source) {
  const raw = Number(amount || 0);
  if (!bot || !Number.isFinite(raw) || raw === 0 || !source) return;
  const sin = raw > 0 ? Math.ceil(raw) : -Math.ceil(Math.abs(raw));
  bot.sinSources = bot.sinSources || [];
  bot.sinSources.push({ amount: sin, source });
  if (sin > 0) recordSealStatFromSource("bounty", sin, source);
  if (sin < 0) recordSealStatFromSource("bountyRemoved", Math.abs(sin), source);
}

function recordBotMemorySource(bot, amount, source) {
  const memory = Math.max(0, Math.ceil(amount));
  if (!bot || memory <= 0 || !sealIdFromStatSource(source)) return;
  bot.lastMemoryDelta = (bot.lastMemoryDelta || 0) + memory;
  bot.memorySources = bot.memorySources || [];
  bot.memorySources.push({ amount: memory, source });
  recordSealStatFromSource("memory", memory, source);
}

// MEMORY taken away by a SEAL, kept like the gains so the seal animation can show (and sound) it at its step
function recordBotMemoryLoss(bot, amount, source) {
  const memory = Math.max(0, Math.ceil(amount));
  if (!bot || memory <= 0 || !sealIdFromStatSource(source)) return;
  bot.memoryLossSources = bot.memoryLossSources || [];
  bot.memoryLossSources.push({ amount: memory, source });
}

function clearBotMemoryBadges() {
  state.bots.forEach((bot) => {
    bot.lastMemoryDelta = 0;
    bot.memorySources = [];
    bot.memoryLossSources = [];
    bot.personalityChanges = [];
  });
}

function recordBotDamageSource(bot, amount, source, kind = "") {
  const damage = Math.max(0, Math.ceil(amount));
  if (!bot || damage <= 0) return;
  recordRunDamage(damage);
  recordBotRoundDamage(bot, damage);
  if (!source) return;
  bot.damageSources = bot.damageSources || [];
  bot.damageSources.push({ amount: damage, source, kind });
  recordSealStatFromSource("damage", damage, source);
}

function recordBotRoundDamage(bot, amount) {
  const round = state.roundState;
  const damage = Math.max(0, Math.ceil(amount));
  if (!round || !bot || bot.eliminated || damage <= 0) return;
  const previous = round.botDamageTotals.get(bot.id) || 0;
  const next = previous + damage;
  round.botDamageTotals.set(bot.id, next);
  const buerThreshold = Math.max(0, (bot.maxHp || 0) * 0.2);
  if (previous <= buerThreshold && next > buerThreshold) {
    orderedPassiveEffectEntries("p114").forEach((entry) => {
      markPassiveEntryTriggered(entry);
      const gained = gainCredits(passiveEntryScaledValue(entry, 2), true, ITEMS.p114.name);
      round.roundEvents.push(`${ITEMS.p114.name} paid ${gained} SIN after ${bot.name} took more than 20% max-SOUL damage.`);
    });
  }
  const maraxThreshold = Math.max(0, (bot.maxHp || 0) * 0.3);
  if (previous <= maraxThreshold && next > maraxThreshold) {
    applyHighDamageSinGain(bot);
  }
}

function applyHighDamageSinGain(bot) {
  const round = state.roundState;
  if (!round || !bot || bot.eliminated || round.highDamageSinBotIds.has(bot.id)) return;
  const entries = orderedPassiveEffectEntries("p51");
  if (!entries.length) return;
  round.highDamageSinBotIds.add(bot.id);
  entries.forEach((entry) => {
    const amount = passiveEntryScaledValue(entry, 4);
    if (amount <= 0) return;
    markPassiveEntryTriggered(entry);
    changeBotSin(bot, amount, `Seal of Marax gave ${bot.name} +${amount} SIN for taking more than 30% max-health damage.`, {
      triggerLossDamage: false
    });
  });
}

function recordBotHealSource(bot, amount, source) {
  const healed = Math.max(0, Math.ceil(amount));
  if (!bot || healed <= 0 || !source) return;
  bot.healSources = bot.healSources || [];
  bot.healSources.push({ amount: healed, source });
  recordSealStatFromSource("healing", healed, source);
}

function addPendingBotDamage(botDamages, botDamageSources, bot, amount, source, playerDealt = true) {
  if (!bot || bot.eliminated) return;
  const damageDetails = scaledBotDamageDetails(bot, amount, playerDealt);
  const damage = damageDetails.damage;
  if (!bot || damage <= 0) return;
  botDamages.set(bot.id, (botDamages.get(bot.id) || 0) + damage);
  if (botDamageSources) {
    const sources = botDamageSources.get(bot.id) || [];
    sources.push(...scaledBotDamageSourceEntries(damageDetails, source || "Unknown"));
    botDamageSources.set(bot.id, sources);
  }
  applyPendingRedirectDamage(damageDetails.redirectEntries, botDamages, botDamageSources);
}

function queueEndOfRoundBotDamage(bot, amount, reason, source = undefined, playerDealt = true) {
  const damage = Math.max(0, Math.ceil(amount));
  const round = state.roundState;
  if (!bot || bot.eliminated || damage <= 0) return 0;
  if (!round || round.resolvingEndOfRoundPassives) {
    return damageBot(bot, damage, reason, source, playerDealt);
  }
  if (!Array.isArray(round.pendingEndOfRoundBotDamages)) round.pendingEndOfRoundBotDamages = [];
  round.pendingEndOfRoundBotDamages.push({
    botId: bot.id,
    amount: damage,
    source: source === null ? null : source || sourceLabelFromReason(reason, "Damage"),
    playerDealt
  });
  return damage;
}

function queueEndOfRoundBotDamages(bots, amount, reasonFactory, sourceFactory = undefined, playerDealt = true) {
  return (bots || []).reduce((total, bot) => {
    if (!bot || bot.eliminated) return total;
    const rawAmount = typeof amount === "function" ? amount(bot) : amount;
    const damage = Math.max(0, Math.ceil(rawAmount));
    if (damage <= 0) return total;
    const reason = typeof reasonFactory === "function" ? reasonFactory(bot, damage) : reasonFactory;
    const source =
      sourceFactory === null
        ? null
        : typeof sourceFactory === "function"
          ? sourceFactory(bot, damage)
          : sourceFactory;
    return total + queueEndOfRoundBotDamage(bot, damage, reason, source, playerDealt);
  }, 0);
}

function applyQueuedEndOfRoundBotDamage() {
  const round = state.roundState;
  const queued = Array.isArray(round?.pendingEndOfRoundBotDamages) ? round.pendingEndOfRoundBotDamages : [];
  if (!round || !queued.length) return 0;
  round.pendingEndOfRoundBotDamages = [];
  const botDamages = new Map();
  const botDamageSources = new Map();
  queued.forEach((entry) => {
    const bot = state.bots.find((candidate) => candidate.id === entry.botId);
    const damage = Math.max(0, Math.ceil(entry.amount || 0));
    if (!bot || bot.eliminated || bot.hp <= 0 || damage <= 0) return;
    addPendingBotDamage(botDamages, botDamageSources, bot, damage, entry.source || "Queued damage", entry.playerDealt !== false);
  });
  if (!botDamages.size) return 0;
  const total = Array.from(botDamages.values()).reduce((sum, damage) => sum + Math.max(0, Math.ceil(damage || 0)), 0);
  applyPendingBotDamageBatch(botDamages, botDamageSources, state.bots);
  return total;
}

// TARGET-difference-only multipliers (none at the moment; Seal of Silence in Heaven used to live here)
function targetDifferenceDamageDetailsForBot(bot, amount, targetDiffEntries = []) {
  const baseDamage = Math.max(0, Math.ceil(amount));
  if (!bot || baseDamage <= 0) return { damage: 0, baseDamage: 0, modifierEntries: [] };
  let exactDamage = baseDamage;
  let roundedDamage = baseDamage;
  const modifierEntries = [];
  const applyMultiplier = (multiplier, source, entry) => {
    if (!Number.isFinite(multiplier) || multiplier <= 1 || roundedDamage <= 0) return;
    const before = roundedDamage;
    exactDamage *= multiplier;
    roundedDamage = Math.ceil(exactDamage);
    const extra = Math.max(0, roundedDamage - before);
    if (extra <= 0) return;
    modifierEntries.push({ amount: extra, source, kind: "multiplier-bonus" });
    markPassiveEntryTriggered(entry);
  };

  return { damage: roundedDamage, baseDamage, modifierEntries };
}

function addPendingTargetDifferenceBotDamage(botDamages, botDamageSources, bot, amount, source, targetDiffEntries) {
  if (!bot || amount <= 0) return 0;
  const targetDetails = targetDifferenceDamageDetailsForBot(bot, amount, targetDiffEntries);
  if (targetDetails.damage <= 0) return 0;
  const scaledDetails = scaledBotDamageDetails(bot, targetDetails.damage, false);
  const damage = scaledDetails.damage;
  if (damage <= 0) return 0;
  botDamages.set(bot.id, (botDamages.get(bot.id) || 0) + damage);
  const sourceEntries = trimSourceEntries(
    [
      { amount: targetDetails.baseDamage, source: source || "Target difference" },
      ...targetDetails.modifierEntries,
      ...scaledDetails.modifierEntries.map((entry) => ({ ...entry, kind: entry.kind || "bonus" }))
    ],
    scaledDetails.redirectedAway
  );
  if (botDamageSources) {
    const sources = botDamageSources.get(bot.id) || [];
    sources.push(...sourceEntries);
    botDamageSources.set(bot.id, sources);
  }
  applyPendingRedirectDamage(scaledDetails.redirectEntries, botDamages, botDamageSources);
  const round = state.roundState;
  if (round) {
    round.targetDifferenceDamageByBotId.set(bot.id, (round.targetDifferenceDamageByBotId.get(bot.id) || 0) + damage);
  }
  return damage;
}

function recordBotExcessDamage(bot, damage, hpBefore) {
  if (!state.roundState || !bot || bot.immortal) return;
  const excess = Math.max(0, Math.ceil(damage || 0) - Math.max(0, Math.ceil(hpBefore || 0)));
  if (excess <= 0) return;
  bot.excessDamage = (bot.excessDamage || 0) + excess;
}

function applyPendingBotDamageBatch(botDamages, botDamageSources, bots, { logZero = false } = {}) {
  const eliminated = [];
  bots.forEach((bot) => {
    if (!bot || bot.eliminated || bot.hp <= 0) return;
    const damage = botDamages.get(bot.id) || 0;
    if (damage <= 0) {
      if (logZero) state.roundState.roundEvents.push(`${bot.name} took 0 damage.`);
      return;
    }
    bot.lastDamage = (bot.lastDamage || 0) + damage;
    scaleSourceEntries(botDamageSources.get(bot.id), damage).forEach((entry) =>
      recordBotDamageSource(bot, entry.amount, entry.source, entry.kind)
    );
    if (bot.immortal) {
      bot.damageTakenTotal = (bot.damageTakenTotal || 0) + damage;
      state.roundState.roundEvents.push(`${bot.name} took ${damage} damage. Total: ${bot.damageTakenTotal}.`);
      return;
    }
    const hpBefore = bot.hp;
    bot.hp = Math.max(0, bot.hp - damage);
    state.roundState.roundEvents.push(`${bot.name} took ${damage} damage.`);
    applyArchangelRevealedHit(bot, damage);
    if (bot.hp <= 0) {
      recordBotExcessDamage(bot, damage, hpBefore);
      eliminated.push(bot);
    }
  });
  if (eliminated.length) resolveEliminatedBots(eliminated);
  return eliminated;
}

function scaleSourceEntries(sources, total) {
  const target = Math.max(0, Math.ceil(total));
  const entries = mergeSourceEntries(sources);
  const rawTotal = entries.reduce((sum, entry) => sum + entry.amount, 0);
  if (target <= 0) return [];
  if (!entries.length || rawTotal <= 0) return [{ amount: target, source: "Damage" }];
  if (rawTotal === target) return entries;

  const scaled = entries.map((entry) => {
    const exact = (entry.amount * target) / rawTotal;
    return { ...entry, amount: Math.floor(exact), fraction: exact % 1 };
  });
  let remainder = target - scaled.reduce((sum, entry) => sum + entry.amount, 0);
  scaled
    .slice()
    .sort((left, right) => right.fraction - left.fraction)
    .forEach((entry) => {
      if (remainder <= 0) return;
      entry.amount += 1;
      remainder -= 1;
    });
  return scaled.filter((entry) => entry.amount > 0).map(({ source, kind, amount }) => ({ source, kind, amount }));
}

function highestMemorySinner() {
  return activeBots()
    .slice()
    .sort((left, right) => (right.memory?.length || 0) - (left.memory?.length || 0) || right.hp - left.hp || left.id - right.id)[0];
}

function applyPlayerDamageMemoryConversion(amount) {
  let damage = Math.max(0, Math.ceil(amount));
  const conversions = [];
  if (!state.roundState || damage <= 0) return { damage, conversions, avoidedTotal: 0 };

  orderedPassiveEffectEntries("p22").forEach((entry) => {
    if (damage <= 0) return;
    const avoided = Math.min(damage, Math.floor(damage * 0.2));
    if (avoided <= 0) return;
    damage -= avoided;
    conversions.push({
      entry,
      avoided,
      memory: doubledStackValue(entry, avoided)
    });
    markPassiveEntryTriggered(entry);
  });

  return {
    damage,
    conversions,
    avoidedTotal: conversions.reduce((sum, conversion) => sum + Math.max(0, Math.ceil(conversion.avoided || 0)), 0)
  };
}

function resolvePlayerDamageMemoryConversions(conversions = []) {
  conversions.forEach(({ avoided, memory }) => {
    const target = highestMemorySinner();
    if (!target || memory <= 0) {
      addRoundEvent(`Seal of Botis avoided ${avoided} damage, but no DAMNED could receive MEMORY.`);
      return;
    }
    const added = addBotMemory(target, memory, "", { source: ITEMS.p22?.name || "Seal of Botis" });
    addRoundEvent(`Seal of Botis avoided ${avoided} damage and gave ${target.name} +${added} memory.`);
  });
}

function damagePlayer(amount, reason, echo = true, respectReduction = true, source = undefined, applySealConversion = true) {
  let damage = Math.max(0, Math.ceil(amount));
  // Satan's Pact curse: more damage taken for a few rounds
  const pactMultiplier = satanPactDamageTakenMultiplier();
  if (pactMultiplier !== 1) damage = Math.ceil(damage * pactMultiplier);
  const sourceDamage = damage;
  let reductionSaved = 0;
  if (respectReduction && state.roundState?.playerDamageReduction) {
    const beforeReduction = damage;
    damage = Math.ceil(damage * (1 - state.roundState.playerDamageReduction));
    reductionSaved = Math.max(0, beforeReduction - damage);
  }
  const conversion = applySealConversion ? applyPlayerDamageMemoryConversion(damage) : { damage, conversions: [], avoidedTotal: 0 };
  damage = conversion.damage;
  if (damage <= 0) {
    if (reductionSaved > 0) {
      recordPlayerDamageSource(reductionSaved, state.roundState?.playerDamageReductionSource || "Damage reduction", "saved");
    }
    if (conversion.avoidedTotal > 0) {
      recordPlayerDamageSource(conversion.avoidedTotal, ITEMS.p22?.name || "Seal of Botis", "saved");
    }
    resolvePlayerDamageMemoryConversions(conversion.conversions);
    return 0;
  }
  let nextHp = state.player.hp - damage;
  // Satan's Pact "cheat death": back with 1 SOUL, and he collects
  if (nextHp <= 0 && satanPactCheatDeathArmed()) nextHp = satanPactCheatDeath();
  state.player.hp = Math.max(introPlayerHpFloor(), nextHp);
  if (typeof collectionNotePlayerHp === "function") collectionNotePlayerHp();
  state.playerLastDamage = (state.playerLastDamage || 0) + damage;
  const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reason, "Damage");
  recordPlayerDamageSource(sourceDamage, sourceLabel);
  applyBossLifeStealHealing(damage);
  if (reductionSaved > 0) {
    recordPlayerDamageSource(reductionSaved, state.roundState?.playerDamageReductionSource || "Damage reduction", "saved");
  }
  if (conversion.avoidedTotal > 0) {
    recordPlayerDamageSource(conversion.avoidedTotal, ITEMS.p22?.name || "Seal of Botis", "saved");
  }
  if (reason) addRoundEvent(reason);
  if (echo) applySpiteCircuitDamage(damage);
  if (echo) applyPainEchoDamage(damage);
  resolvePlayerDamageMemoryConversions(conversion.conversions);
  return damage;
}

function playerMaxHp() {
  return state.player.maxHp || PLAYER_MAX_HP;
}

function applySpiteCircuitDamage(playerDamage, pendingBotDamages = null, pendingBotSources = null) {
  const damage = spiteCircuitDamage(playerDamage);
  if (damage <= 0) return;
  const targets = activeBots();
  if (!targets.length) return;
  markPassiveTriggered("p5");
  if (pendingBotDamages) {
    targets.forEach((bot) => {
      addPendingBotDamage(pendingBotDamages, pendingBotSources, bot, damage, "Seal of Haures");
    });
    addRoundEvent(`Seal of Haures adds ${damage} damage to every DAMNED.`);
    return;
  }
  damageBots(targets, damage, (bot, dealt) => `Seal of Haures dealt ${dealt} damage to ${bot.name}.`, "Seal of Haures");
}

function applyPainEchoDamage(playerDamage, pendingBotDamages = null, pendingBotSources = null) {
  const round = state.roundState;
  if (!round?.painEcho || playerDamage <= 0) return;
  const source = ITEMS.a21?.name || "Voodoo Doll";
  const percent = playerDamage / Math.max(1, playerMaxHp());
  const targets = activeBots();
  if (!targets.length) return;
  const percentLabel = `${Math.round(percent * 100)}%`;
  if (pendingBotDamages) {
    targets.forEach((bot) => {
      const echoDamage = Math.ceil((bot.maxHp || 0) * percent);
      addPendingBotDamage(pendingBotDamages, pendingBotSources, bot, echoDamage, source);
    });
    round.roundEvents.push(`${source} adds ${percentLabel} max-SOUL damage to every DAMNED.`);
    return;
  }
  targets.forEach((bot) => {
    const echoDamage = Math.ceil((bot.maxHp || 0) * percent);
    damageBot(bot, echoDamage, `${source} dealt ${echoDamage} damage to ${bot.name}.`, source);
  });
}

function healPlayer(amount, reason, source = undefined) {
  if (state.player.hp <= 0) return 0;
  amount = Math.ceil(amount);
  const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reason, "Healing");
  const soulBlocker = soulStealingBlocker();
  if (soulBlocker) {
    if (sourceLabel) addRoundEvent(`${soulBlocker.name}'s ${BOSS_PASSIVES.soulStealing.name} prevented ${sourceLabel} from healing you.`);
    return 0;
  }
  const healingBlocker = padmaHealingBlocker(sourceLabel);
  if (healingBlocker) {
    if (sourceLabel) addRoundEvent(`${healingBlocker.name} prevented ${sourceLabel} from healing you.`);
    return 0;
  }
  const before = state.player.hp;
  state.player.hp = Math.min(playerMaxHp(), state.player.hp + amount);
  const healed = state.player.hp - before;
  if (healed > 0) state.playerLastHeal = (state.playerLastHeal || 0) + healed;
  recordPlayerHealSource(healed, sourceLabel);
  if (healed > 0 && reason) addRoundEvent(`${reason} healed you for ${healed}.`);
  return healed;
}

function healBot(bot, amount, reason, source = undefined, options = {}) {
  amount = Math.ceil(amount);
  const before = bot.hp;
  bot.hp = options.allowOverheal ? bot.hp + amount : Math.min(bot.maxHp, bot.hp + amount);
  const healed = bot.hp - before;
  bot.lastHeal = (bot.lastHeal || 0) + healed;
  const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reason, "Healing");
  recordBotHealSource(bot, healed, sourceLabel);
  if (healed > 0 && reason) addRoundEvent(`${reason} healed ${bot.name} for ${healed}.`);
  return healed;
}

function botRewardDetails(bot, markTriggers = false) {
  if (bot?.immortal) return { amount: 0, sourceEntries: [] };
  const bossBounty = botBossBounty(bot);
  const regularDetails = botRegularBountyPayoutDetails(bot, markTriggers);
  const sourceEntries = [];
  if (bossBounty > 0) sourceEntries.push({ amount: bossBounty, source: `${bot.name} boss bounty` });
  if (regularDetails.baseReward > 0) sourceEntries.push({ amount: regularDetails.baseReward, source: `${bot.name} bounty` });
  sourceEntries.push(...regularDetails.modifierEntries);
  return {
    amount: Math.ceil(bossBounty + regularDetails.payout),
    sourceEntries
  };
}

function botReward(bot) {
  return botRewardDetails(bot, false).amount;
}

function botHealthBonus() {
  return scalingBonus(state.bossKills, BOT_HP_BONUS_PER_BOSS, BOT_HP_BONUS_PER_BOSS_LATE, BOT_HP_BONUS_PER_BOSS_ENDLESS);
}

function bossHealthBonus() {
  const spawned = state.bossSpawnCount || 0;
  const bonus = scalingBonus(
    spawned,
    BOSS_HP_BONUS_PER_SPAWN,
    BOSS_HP_BONUS_PER_SPAWN_LATE,
    BOSS_HP_BONUS_PER_SPAWN_ENDLESS
  );
  return spawned >= ENDLESS_SCALING_BREAKPOINT_BOSSES ? bonus + endlessBossHealthJump() : bonus;
}

// one-time step after the main game, so the first Goetic BOSS starts at ENDLESS_FIRST_BOSS_HP base SOUL
function endlessBossHealthJump() {
  const atFirstDemon = 80 + scalingBonus(
    ENDLESS_SCALING_BREAKPOINT_BOSSES,
    BOSS_HP_BONUS_PER_SPAWN,
    BOSS_HP_BONUS_PER_SPAWN_LATE,
    BOSS_HP_BONUS_PER_SPAWN_ENDLESS
  );
  return Math.max(0, ENDLESS_FIRST_BOSS_HP - atFirstDemon);
}

function hpExponentialFactor(progressAfterFirstEight) {
  const progress = Math.max(0, progressAfterFirstEight || 0);
  return Math.pow(HP_EXPONENTIAL_RATE, progress / HP_EXPONENTIAL_STEP_BOSSES);
}

function botHealthScaleFactor() {
  return hpExponentialFactor((state.bossKills || 0) - ENDLESS_SCALING_BREAKPOINT_BOSSES);
}

// accelerating growth for Goetic BOSSES (DAMNED keep the steady x1.2 every 3 BOSSES)
function endlessBossHealthFactor(depth) {
  let factor = 1;
  for (let step = 1; step <= Math.max(0, depth || 0); step += 1) {
    factor *= 1 + ENDLESS_BOSS_HP_RATE + ENDLESS_BOSS_HP_RATE_STEP * step;
  }
  return factor;
}

function bossHealthScaleFactor() {
  return endlessBossHealthFactor((state.bossSpawnCount || 0) - ENDLESS_SCALING_BREAKPOINT_BOSSES);
}

function randomBotHealth() {
  return randomBotHealthValue();
}

function randomBotHealthValue() {
  const bonus = botHealthBonus();
  const factor = botHealthScaleFactor();
  return randomInt(Math.ceil((BOT_MIN_HP + bonus) * factor), Math.ceil((BOT_MAX_HP + bonus) * factor));
}

function shopSlotCount() {
  return 3 + (hasPassive("p20") ? 1 : 0);
}

function shopSlotCountForItem(item) {
  return 3 + (item?.id === "p20" ? 1 : 0);
}

function sealSlotsFull() {
  return ownedSealSlotCount() >= passiveLimit();
}

function eliteRerollBoostCount(value = state.eliteBoostedNextReroll) {
  if (value === true) return 1;
  if (!Number.isFinite(Number(value))) return 0;
  return Math.max(0, Math.ceil(Number(value)));
}

// Satanic Bible: one entry per cast, holding the Devil's Offerings rolls it still lasts
function eliteBoostRolls() {
  if (!Array.isArray(state.eliteBoostRolls)) state.eliteBoostRolls = [];
  // old saves: each marked reroll was a cast lasting one roll
  const legacy = eliteRerollBoostCount(state.eliteBoostedNextReroll);
  for (let cast = 0; cast < legacy; cast += 1) state.eliteBoostRolls.push(1);
  state.eliteBoostedNextReroll = 0;
  state.eliteBoostRolls = state.eliteBoostRolls.map((rolls) => Math.ceil(Number(rolls))).filter((rolls) => Number.isFinite(rolls) && rolls > 0);
  return state.eliteBoostRolls;
}

function activeEliteBoostCount() {
  return eliteBoostRolls().length;
}

function addEliteRerollBoost() {
  eliteBoostRolls().push(SATANIC_BIBLE_ROLLS);
}

// every Devil's Offerings roll uses up one roll of every active cast
function spendEliteBoostRoll() {
  state.eliteBoostRolls = eliteBoostRolls().map((rolls) => rolls - 1).filter((rolls) => rolls > 0);
}

function eliteBoostSummary() {
  return eliteBoostRolls()
    .slice()
    .sort((a, b) => b - a)
    .map((rolls) => `x2 for ${rolls} more roll${rolls === 1 ? "" : "s"}`)
    .join(", ");
}

function eliteShopChance(eliteBoosted = activeEliteBoostCount()) {
  if (ownedSealSlotCount() <= 0) return 0;
  let multiplier = 1;
  multiplier *= 2 ** eliteRerollBoostCount(eliteBoosted);
  if (sealSlotsFull()) multiplier *= 2;
  return Math.min(SHOP_ELITE_CHANCE_MAX, SHOP_ELITE_CHANCE * multiplier);
}

function activeInventoryLimit() {
  return ACTIVE_LIMIT + baseEditionBonus("p126");
}

function activeUseLimit() {
  const base = hasPassive("p24") ? 1 : ACTIVE_USES_PER_ROUND + baseEditionBonus("p126");
  // Satan's Pact: extra uses this round, or a cap for a few rounds
  return satanPactUseLimit(base);
}

function bountyOathMultiplier() {
  return hasPassive("p24") ? 1.5 * passivePower("p24") : 1;
}

function bountyOathMultiplierForItem(item) {
  return item?.id === "p24" ? 1.5 * passivePower(item) : 1;
}

function activeBots() {
  return state.bots.filter((bot) => bot.hp > 0 && !bot.eliminated);
}

function damageBot(bot, amount, reason, source = undefined, playerDealt = true) {
  const rawDamage = Math.max(0, Math.ceil(amount));
  if (!bot || bot.eliminated || rawDamage <= 0) return 0;
  const damageDetails = scaledBotDamageDetails(bot, amount, playerDealt);
  const damage = damageDetails.damage;
  if (damage <= 0) return 0;
  bot.lastDamage = (bot.lastDamage || 0) + damage;
  const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reason, "Damage");
  recordScaledBotDamageSources(bot, damageDetails, sourceLabel);
  if (bot.immortal) {
    bot.damageTakenTotal = (bot.damageTakenTotal || 0) + damage;
    if (reason) {
      addRoundEvent(damage !== rawDamage && sourceLabel ? `${sourceLabel} dealt ${damage} damage to ${bot.name}.` : reason);
    }
    applyDirectRedirectDamage(damageDetails.redirectEntries);
    return damage;
  }
  const hpBefore = bot.hp;
  bot.hp = Math.max(0, bot.hp - damage);
  if (reason) {
    addRoundEvent(damage !== rawDamage && sourceLabel ? `${sourceLabel} dealt ${damage} damage to ${bot.name}.` : reason);
  }
  applyArchangelRevealedHit(bot, damage);
  applyDirectRedirectDamage(damageDetails.redirectEntries);
  if (bot.hp <= 0) {
    recordBotExcessDamage(bot, damage, hpBefore);
    resolveEliminatedBots([bot]);
  }
  return damage;
}

function damageBotNonLethal(bot, amount, reason, source = undefined, playerDealt = true) {
  const rawDamage = Math.max(0, Math.ceil(amount));
  if (!bot || bot.eliminated || bot.hp <= 1 || rawDamage <= 0) return 0;
  const damageDetails = scaledBotDamageDetails(bot, amount, playerDealt);
  const damage = damageDetails.damage;
  if (damage <= 0) return 0;
  if (bot.immortal) {
    bot.lastDamage = (bot.lastDamage || 0) + damage;
    bot.damageTakenTotal = (bot.damageTakenTotal || 0) + damage;
    const reasonText = typeof reason === "function" ? reason(bot, damage) : reason;
    const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reasonText, "Damage");
    recordScaledBotDamageSources(bot, damageDetails, sourceLabel);
    if (reasonText) addRoundEvent(reasonText);
    applyDirectRedirectDamage(damageDetails.redirectEntries);
    return damage;
  }
  const before = bot.hp;
  bot.lastDamage = (bot.lastDamage || 0) + damage;
  bot.hp = Math.max(1, bot.hp - damage);
  const dealt = before - bot.hp;
  const reasonText = typeof reason === "function" ? reason(bot, dealt) : reason;
  const sourceLabel = source === null ? "" : source || sourceLabelFromReason(reasonText, "Damage");
  scaleSourceEntries(scaledBotDamageSourceEntries(damageDetails, sourceLabel), dealt).forEach((entry) =>
    recordBotDamageSource(bot, entry.amount, entry.source, entry.kind)
  );
  if (reasonText && dealt > 0) {
    addRoundEvent(damage !== rawDamage && sourceLabel ? `${sourceLabel} dealt ${dealt} non-lethal damage to ${bot.name}.` : reasonText);
  }
  applyDirectRedirectDamage(damageDetails.redirectEntries);
  return dealt;
}

// Seal of Satan's damage: kept per DAMNED so later multipliers can leave it out
function noteUnmultipliedBotDamage(bot, damage) {
  const round = state.roundState;
  if (!round || !bot || damage <= 0) return;
  if (!(round.unmultipliedDamageByBotId instanceof Map)) round.unmultipliedDamageByBotId = new Map();
  round.unmultipliedDamageByBotId.set(bot.id, (round.unmultipliedDamageByBotId.get(bot.id) || 0) + damage);
}

// options.unmultiplied: no damage multiplier applies, now or later (Seal of Silence in Heaven skips it too)
function damageBots(bots, amount, reasonFactory, sourceFactory = undefined, playerDealt = true, options = {}) {
  const eliminated = [];
  const unmultiplied = !!options?.unmultiplied;
  const planned = bots.map((bot) => {
    if (!bot || bot.eliminated) return { bot, damageDetails: { damage: 0, baseDamage: 0, modifierEntries: [] }, damage: 0 };
    const damageDetails = scaledBotDamageDetails(bot, typeof amount === "function" ? amount(bot) : amount, playerDealt, { unmultiplied });
    const damage = damageDetails.damage;
    return { bot, damageDetails, damage };
  });
  planned.forEach(({ bot, damageDetails, damage }) => {
    if (!bot || bot.eliminated || damage <= 0) return;
    bot.lastDamage = (bot.lastDamage || 0) + damage;
    if (unmultiplied) noteUnmultipliedBotDamage(bot, damage);
    const reason = typeof reasonFactory === "function" ? reasonFactory(bot, damage) : reasonFactory;
    const source =
      sourceFactory === null
        ? ""
        : typeof sourceFactory === "function"
          ? sourceFactory(bot, damage)
          : sourceFactory || sourceLabelFromReason(reason, "Damage");
    recordScaledBotDamageSources(bot, damageDetails, source);
    if (bot.immortal) {
      bot.damageTakenTotal = (bot.damageTakenTotal || 0) + damage;
      if (reason) addRoundEvent(reason);
      applyDirectRedirectDamage(damageDetails.redirectEntries);
      return;
    }
    const hpBefore = bot.hp;
    bot.hp = Math.max(0, bot.hp - damage);
    if (reason) addRoundEvent(reason);
    if (bot.hp <= 0) {
      recordBotExcessDamage(bot, damage, hpBefore);
      eliminated.push(bot);
    }
    applyDirectRedirectDamage(damageDetails.redirectEntries);
  });
  if (eliminated.length) resolveEliminatedBots(eliminated);
  return eliminated;
}

function eraseBotWithoutReward(bot, reason, cause = "erased") {
  if (!bot || bot.eliminated) return;
  if (bot.immortal) {
    if (reason) addRoundEvent(`${bot.name} cannot be erased.`);
    return;
  }
  bot.hp = 0;
  bot.eliminated = true;
  bot.deathCause = cause;
  bot.deathNotice = cause === "contract" ? "CONTRACT" : "ERASED";
  bot.pendingReplacementSpec = null;
  if (reason) addRoundEvent(reason);
}

// What a PERSONALITY is called on screen: the zodiac sign its symbol draws (owner, Dec 2026). The code, the saves
// and BOT_ARCHETYPES keep the old names, as hp does for SOUL; show one only through personalityName().
const PERSONALITY_NAMES = {
  Stubborn: "Aries",
  Anchor: "Taurus",
  Follower: "Gemini",
  Caller: "Cancer",
  Analyst: "Sagittarius",
  Drifter: "Aquarius"
};

function personalityName(type) {
  return PERSONALITY_NAMES[type] || type || "";
}

function archetypeByType(type) {
  return BOT_ARCHETYPES.find((archetype) => archetype.type === type) || randomFrom(BOT_ARCHETYPES);
}

// bosses have no personality, so every personality seal skips them
function personalityType(bot) {
  if (!bot || bot.isBoss) return "";
  return bot.type || "";
}

// ---- Seal of Padma: every non-boss DAMNED is bipolar (two PERSONALITIES at once) ----
// The first personality is bot.type (with anchor/aggression/noise), the second one bot.type2 (anchor2, ...).
// Effects that look for a personality see both; a doubled personality (ARIES + ARIES) is hit twice.
function padmaActive() {
  return Boolean(passiveStack("p124"));
}

// BOSSES have no personality, but ARIES effects can make one ARIES (bot.stubborn) for the rest of its life:
// from then on every ARIES rule counts it. It still plays the best guess it can work out (Seal of Ose's clamp aside).
function bossCanTurnStubborn(bot) {
  return Boolean(bot?.isBoss && !bot.stubborn && !bot.finalKey && !bot.immortal && !bot.eliminated);
}

function personalityTypes(bot) {
  if (bot?.isBoss) return bot.stubborn ? ["Stubborn"] : [];
  if (!bot || !bot.type) return [];
  return padmaActive() && bot.type2 ? [bot.type, bot.type2] : [bot.type];
}

function personalityCount(bot, type) {
  return personalityTypes(bot).filter((entry) => entry === type).length;
}

function hasPersonality(bot, type) {
  return personalityCount(bot, type) > 0;
}

function sharesPersonality(left, right) {
  const rightTypes = personalityTypes(right);
  return personalityTypes(left).some((type) => rightTypes.includes(type));
}

function ensureBipolarBot(bot) {
  if (!padmaActive() || !bot || bot.isBoss || bot.eliminated || bot.type2) return;
  const pool = passiveStack("p89")
    ? BOT_ARCHETYPES.filter((archetype) => ["Analyst", "Stubborn"].includes(archetype.type))
    : BOT_ARCHETYPES;
  const different = pool.filter((archetype) => archetype.type !== bot.type);
  const archetype = randomFrom(different.length ? different : pool);
  bot.type2 = archetype.type;
  bot.color2 = archetype.color;
  bot.anchor2 = clamp(archetype.anchor + randomInt(-8, 8), 0, 100);
  bot.aggression2 = archetype.aggression;
  bot.noise2 = archetype.noise;
}

function syncBipolarBots() {
  if (!padmaActive()) return;
  state.bots.forEach((bot) => ensureBipolarBot(bot));
}

function samePersonalityBots(bot) {
  if (!personalityTypes(bot).length) return [];
  return activeBots().filter((candidate) => candidate.id !== bot?.id && sharesPersonality(candidate, bot));
}

function mostPrevalentPersonality() {
  const counts = new Map();
  activeBots().forEach((bot) => {
    personalityTypes(bot).forEach((type) => {
      counts.set(type, (counts.get(type) || 0) + 1);
    });
  });
  const bestCount = Math.max(0, ...Array.from(counts.values()));
  const best = Array.from(counts.entries())
    .filter((entry) => entry[1] === bestCount)
    .map((entry) => entry[0]);
  return best.length ? randomFrom(best) : "";
}

function applyPersonalityAlterationDamage(bot, source = "Personality alteration") {
  const entries = orderedPassiveEffectEntries("p90");
  if (!bot || !entries.length || bot.eliminated) return;
  entries.forEach((entry) => {
    if (bot.eliminated) return;
    const damage = passiveEntryFlatDamage(entry, 10);
    if (damage <= 0) return;
    markPassiveEntryTriggered(entry);
    const name = passiveName("p90", "Seal of Bifrons");
    queueEndOfRoundBotDamage(bot, damage, `${name} dealt ${damage} damage to ${bot.name} after ${source} altered their personality.`, name);
  });
}

// Seal of Raum: whoever changes PERSONALITY gains +1 BOUNTY (ELITE +30% per level, rounded up), a BOSS turning ARIES too
function raumBounty(entry) {
  return passiveEntryScaledValue({ stack: entry?.stack || 1 }, 1, 0.3);
}

function applyRaumPersonalityBounty(bot) {
  if (!bot || bot.eliminated) return;
  orderedPassiveEffectEntries("p88").forEach((entry) => {
    const name = passiveName("p88", "Seal of Raum");
    const { gained } = changeBotSin(bot, raumBounty(entry), "", { triggerLossDamage: false, source: name });
    if (gained <= 0) return;
    markPassiveEntryTriggered(entry);
    addRoundEvent(`${name} gave ${bot.name} +${gained} BOUNTY for changing PERSONALITY.`);
  });
}

// With Seal of Padma a change alters only ONE of the two personalities: the first one that would actually
// change (Analyst + Stubborn told to become Stubborn turns Analyst into Stubborn). `slot` forces a part.
function setBotPersonality(bot, type, source = "", { triggerAlterationDamage = true, markEntry = null, slot = null } = {}) {
  if (bot?.isBoss) return makeBossStubborn(bot, type, source, { triggerAlterationDamage, markEntry });
  if (!bot || bot.eliminated || !type) return false;
  const types = personalityTypes(bot);
  let index = slot;
  if (index === null) {
    index = types.length ? types.findIndex((current) => current !== type) : 0;
    if (index < 0) return false;
  } else if (types[index] === type) {
    return false;
  }
  const archetype = archetypeByType(type);
  // changes made while READY resolves the round are shown at their SEAL's step of the seal animation
  if (state.roundState?.penaltiesApplied && source) {
    bot.personalityChanges = bot.personalityChanges || [];
    bot.personalityChanges.push({ from: types[index] || bot.type, to: archetype.type, source, slot: index });
  }
  if (index === 1) {
    bot.type2 = archetype.type;
    bot.color2 = archetype.color;
    bot.anchor2 = clamp(Math.ceil((bot.anchor2 || archetype.anchor) * 0.55 + archetype.anchor * 0.45), 0, 100);
    bot.aggression2 = archetype.aggression;
    bot.noise2 = archetype.noise;
  } else {
    bot.type = archetype.type;
    bot.color = archetype.color;
    bot.anchor = clamp(Math.ceil((bot.anchor || archetype.anchor) * 0.55 + archetype.anchor * 0.45), 0, 100);
    bot.aggression = archetype.aggression;
    bot.noise = archetype.noise;
  }
  if (markEntry) markPassiveEntryTriggered(markEntry);
  // a SEAL that changes a personality: counted in its stats (ARTIFACT sources are not SEALS and are skipped)
  const sealId = markEntry ? markEntry.sourceId || markEntry.id : sealIdFromStatSource(source);
  if (sealId) recordSealStat(sealId, "personality", 1);
  if (source) addRoundEvent(`${source} changed ${bot.name}'s personality to ${personalityName(archetype.type)}.`);
  applyRaumPersonalityBounty(bot);
  if (triggerAlterationDamage) applyPersonalityAlterationDamage(bot, source || "a SEAL");
  return true;
}

// a BOSS can only ever become ARIES, and stays ARIES
function makeBossStubborn(bot, type, source, { triggerAlterationDamage = true, markEntry = null } = {}) {
  if (type !== "Stubborn" || !bossCanTurnStubborn(bot)) return false;
  bot.stubborn = true;
  if (state.roundState?.penaltiesApplied && source) {
    bot.personalityChanges = bot.personalityChanges || [];
    bot.personalityChanges.push({ from: null, to: "Stubborn", source, slot: 0 });
  }
  if (markEntry) markPassiveEntryTriggered(markEntry);
  const sealId = markEntry ? markEntry.sourceId || markEntry.id : sealIdFromStatSource(source);
  if (sealId) recordSealStat(sealId, "personality", 1);
  if (source) addRoundEvent(`${source} made ${bot.name} an ARIES BOSS.`);
  applyRaumPersonalityBounty(bot);
  if (triggerAlterationDamage) applyPersonalityAlterationDamage(bot, source || "a SEAL");
  return true;
}

function allowedTwinTemperType() {
  return randomFrom(["Analyst", "Stubborn"]);
}

function enforceTwinTemperPersonalities() {
  const entries = orderedPassiveEffectEntries("p89");
  if (!entries.length) return;
  activeBots().forEach((bot) => {
    // every part of a bipolar DAMNED has to be Analyst or Stubborn
    personalityTypes(bot).forEach((current, slot) => {
      if (["Analyst", "Stubborn"].includes(current)) return;
      const entry = entries[0];
      setBotPersonality(bot, allowedTwinTemperType(), passiveName("p89", "Seal of Marax"), { markEntry: entry, slot });
    });
  });
}

function applyForcedDoctrineEndRound() {
  const entries = orderedPassiveEffectEntries("p90");
  if (!entries.length) return;
  const prevalent = mostPrevalentPersonality();
  if (!prevalent) return;
  entries.forEach((entry) => {
    const targets = activeBots().filter((bot) => !bot.isBoss && personalityTypes(bot).some((type) => type !== prevalent));
    if (!targets.length) return;
    const target = randomFrom(targets);
    setBotPersonality(target, prevalent, passiveName("p90", "Seal of Bifrons"), { markEntry: entry });
  });
}

// Seal of Ose: at end of round one random DAMNED becomes ARIES (so the clamp bites from next round),
// then ELITE hits every ARIES DAMNED, the new one included.
function applyFixedWillEndRound() {
  const entries = orderedPassiveEffectEntries("p107");
  if (!entries.length) return;
  entries.forEach((entry) => {
    const name = passiveName("p107", "Seal of Ose");
    const targets = activeBots().filter((bot) => bossCanTurnStubborn(bot) || personalityTypes(bot).some((type) => type !== "Stubborn"));
    if (targets.length) {
      const target = randomFrom(targets);
      setBotPersonality(target, "Stubborn", name, { markEntry: entry });
    }
    const eliteDamage = Math.max(0, Math.ceil((entry.stack || 1) - 1) * 5);
    if (eliteDamage <= 0) return;
    const stubbornTargets = activeBots().filter((bot) => hasPersonality(bot, "Stubborn"));
    if (!stubbornTargets.length) return;
    markPassiveEntryTriggered(entry);
    damageBots(stubbornTargets, (bot) => eliteDamage * personalityCount(bot, "Stubborn"), (bot, damage) => `${name} dealt ${damage} ELITE damage to ${bot.name}.`, name);
  });
}

function inheritedReplacementProfile(bot, entry) {
  if (!bot || bot.isBoss || bot.immortal || !entry) return null;
  // Seal of Haures: always 50%; ELITE pays SIN instead (see the elimination code)
  if (Math.random() >= HAURES_REBIRTH_CHANCE) return null;
  markPassiveEntryTriggered(entry);
  return {
    name: bot.name,
    flag: bot.flag,
    country: bot.country,
    type: personalityType(bot),
    anchor: bot.anchor,
    aggression: bot.aggression,
    noise: bot.noise,
    color: bot.color,
    image: bot.image,
    memory: (bot.memory || []).slice(-botMemoryLimit(bot))
  };
}

function randomBossPassiveKeys(count) {
  return shuffled(BOSS_PASSIVE_KEYS).slice(0, count);
}

function sealEntityName(passiveId) {
  return (ITEMS[passiveId]?.name || "PandoriumBeast").replace(/^Seal of\s+/i, "");
}

function goeticBossImagePath(passiveId) {
  const file = GOETIC_BOSS_IMAGE_BY_PASSIVE_ID[passiveId];
  return file ? `${GOETIC_BOSS_IMAGE_ROOT}/${file}` : randomBotImage();
}

function goeticBossSpecFromKey(key) {
  const spec = GOETIC_BOSS_BY_KEY[key] || randomFrom(GOETIC_BOSS_SPECS);
  const passiveId = spec.passiveId || null;
  return {
    key: spec.key,
    passiveId,
    name: spec.name,
    sealName: passiveId ? ITEMS[passiveId]?.name || `Seal of ${spec.name}` : `Seal of ${spec.name}`,
    image: `${GOETIC_BOSS_IMAGE_ROOT}/${spec.image}`
  };
}

function uniqueBossSpecFromKey(key) {
  if (key !== "petros") return { uniqueKey: key };
  const groupId = `petros-pavlos-${state.nextBossPairId++}`;
  const powers = shuffled(PETROS_PAVLOS_POWER_KEYS);
  return {
    uniqueKey: "petros",
    pairGroupId: groupId,
    copiedUniqueKey: powers[0] || "zilon",
    pairedBossSpec: {
      uniqueKey: "pavlos",
      pairGroupId: groupId,
      copiedUniqueKey: powers[1] || powers[0] || "dantre"
    }
  };
}

function grantRandomBossPassive(bot) {
  if (!bot || bot.hp <= 0 || bot.eliminated) return null;
  const owned = new Set([...(bot.passiveKeys || []), bot.buffPassiveKey].filter(Boolean));
  if (bot.isBoss && (bot.goeticKey || bot.shadowOf) && owned.size >= 1) return null;
  // an Archangel keeps only its own ability
  if (bot.isBoss && bot.archangelKey) return null;
  const choices = BOSS_PASSIVE_KEYS.filter((key) => !owned.has(key));
  if (!choices.length) return null;
  const key = randomFrom(choices);
  bot.passiveKeys.push(key);
  return key;
}

function grantRandomPyrosGift(bot) {
  if (!bot || bot.hp <= 0 || bot.eliminated) return null;
  const owned = new Set([...(bot.passiveKeys || []), bot.buffPassiveKey].filter(Boolean));
  const choices = PYROS_GIFT_KEYS.filter((key) => !owned.has(key));
  if (!choices.length) return null;
  const key = randomFrom(choices);
  bot.passiveKeys.push(key);
  return key;
}

