function artifactDescription(item) {
  if (!item) return "";
  if (item.id === "a6") return `At reveal, add ${artifactValue(20)} to the TARGET.`;
  if (item.id === "a7") return "Pick a non-boss DAMNED and swap your effective guess with theirs.";
  if (item.id === "a8") return `Pick a DAMNED; their guess counts ${artifactCount(5)} times for the TARGET average.`;
  if (item.id === "a9") {
    const cross = artifactSealEntry("a9");
    if (!cross) return "Pick a DAMNED; their guess is removed from the TARGET average, but they still take damage.";
    const memory = 3 * passiveEntryEliteLevels(cross);
    return `Pick a DAMNED; their guess is removed from the TARGET average, but they still take damage.${memory ? ` They gain ${memory} MEMORY, then their` : " Their"} guess is pushed away from the final TARGET by 1 per MEMORY (${ITEMS.p136.name}).`;
  }
  if (item.id === "a10") {
    if (artifactSealEntry("a10")) {
      const range = moonCoinSpreadRange();
      return `Spread ${range.min} to ${range.max} BOUNTY randomly among the DAMNED (${ITEMS.p135.name}).`;
    }
    return `Gain ${artifactValue(3)} to ${artifactValue(10)} SIN.`;
  }
  if (item.id === "a11") {
    const vial = artifactSealEntry("a11");
    if (vial) {
      const bounty = 5 * passiveEntryEliteLevels(vial);
      return `Pick 2 DAMNED. The first, if not a BOSS, is eliminated. The second overheals by the SOUL the first had left and becomes ARIES${bounty ? `, and gains ${bounty} BOUNTY` : ""} (${ITEMS.p139.name}).`;
    }
    return `Pick 2 DAMNED. The first, if not a BOSS, takes ${artifactPercentValue(30)}% max-SOUL damage. The second overheals ${artifactPercentValue(30)}% max SOUL and copies the first's PERSONALITY.`;
  }
  if (item.id === "a12") return `You take ${artifactPercentValue(50)}% less damage this round, CRITICAL damage included. Multiple uses stack multiplicatively.`;
  if (item.id === "a13") {
    return "Removed.";
  }
  if (item.id === "a14") return `At reveal, reduce the TARGET by ${artifactValue(10)}. The TARGET can go below 0.`;
  if (item.id === "a15") {
    const extra = sacrificialDaggerExtraDamage("p70");
    return `Pick a DAMNED: they take ${artifactPercentValue(20)}% max-SOUL damage, or ${artifactPercentValue(sacrificialDaggerBossPercent())}% if they are a BOSS${extra ? `, plus ${extra} flat damage (${ITEMS.p70.name})` : ""}.`;
  }
  if (item.id === "a16") return `Gain a random ${artifactValue(3)} to ${artifactValue(9)} SIN.`;
  if (item.id === "a18") {
    return `Instantly copy the effect of the last non-Crystal ARTIFACT you used. Last: ${lastUsedArtifactName()}.`;
  }
  if (item.id === "a21") {
    return "This round, whenever you take damage, each DAMNED takes damage equal to the same percent of their max SOUL as you took of yours.";
  }
  if (item.id === "a22") {
    const damage = moonChaliceCriticalDamage();
    return damage
      ? `+1 CRITICAL range this round, and your CRITICAL deals +${damage} damage (${ITEMS.p137.name}).`
      : "+1 CRITICAL range this round.";
  }
  if (item.id === "a23") return `Double the ELITE chance for the SEAL slot for the next ${SATANIC_BIBLE_ROLLS} Devil's Offerings rolls. Every cast doubles it again and counts its own ${SATANIC_BIBLE_ROLLS} rolls, up to ${Math.round(SHOP_ELITE_CHANCE_MAX * 100)}%.`;
  if (item.id === "a25") {
    const lamb = artifactSealEntry("a25");
    if (!lamb) return "Pick a DAMNED. Next round, reveal their guess and give them +3 BOUNTY.";
    return `Pick a DAMNED, BOSSES included. Next round, reveal their guess and give them +3 BOUNTY. If they are revealed this round, they also take ${passiveEntryFlatDamage(lamb, MOON_LAMB_DAMAGE)} damage (${ITEMS.p138.name}).`;
  }
  if (item.id === "a26") {
    return "Reserved for a future ARTIFACT.";
  }
  if (item.id === "a28") {
    const value = artifactValue(6);
    return `Pick a DAMNED. They gain ${value} MEMORY and ${value} SIN, and heal ${artifactPercentValue(6)}% max SOUL.`;
  }
  return normalizeGameText((item.description || "").replace(/^One use\.\s*/i, ""));
}

function itemDescription(item) {
  if (!item) return "";
  if (item.type === "active") return artifactDescription(item);
  if (item.type !== "passive") return normalizeGameText((item.description || "").replace(/^One use\.\s*/i, ""));
  const stack = item.stack || 1;
  if (isSelfStackingSeal(item)) return selfStackingSealDescription(item);
  if (item.id === "p28") {
    const target = mimicTargetEntry();
    if (!target) return "Copies a random SEAL you own. If no SEAL is available, it waits for the next SEAL you buy.";
    const copiedVersion = passiveDisplayName({ ...target, stack });
    return `Copies ${target.name} as ${copiedVersion}. If the copied SEAL is sold, Ose chooses another owned SEAL.`;
  }
  if (item.id === "p39") return `Seal of Purson stacks: ${item.counter || 0}. Rounds without buying from Devil's Offerings add 1 stack. Buying an offering resets stacks. End of round pays ${Math.ceil((item.counter || 0) * passivePower(item))} SIN.`;
  if (item.id === "p111") {
    const lastRoll =
      item.lastSatanDivisor && item.lastSatanMaxDivisor
        ? ` Last divisor: ${item.lastSatanDivisor}. Last damage: ${item.lastSatanDamage || 0}.`
        : "";
    return `Takes 2 SEAL slots. At end of round, every DAMNED takes 666 divided by a random number from 1 to ${satanSealMaxDivisor(item)} as damage. ${lastRoll}`;
  }
  if (item.id === "p119") {
    const levels = Math.max(0, stack - 1);
    const elite = levels ? ` Gain ${5 * levels} SIN whenever this happens.` : "";
    const charged = state.exactGuessCritCharged ? " Charged: your next CRITICAL deals 20%." : "";
    return `If your guess is exactly the TARGET at reveal (before ARTIFACTS change it), your next CRITICAL deals 20% max-SOUL damage instead of 10%.${elite}${charged}`;
  }
  if (item.id === AMY_SEAL_ID) return amySealDescription(item);
  // Seal of Aim: the SEAL you own always says how many stacks it has built up (one per CRITICAL in a row, up to AIM_MAX_CRIT_BONUS)
  if (item.id === "p91") {
    const rule =
      stack <= 1
        ? ITEMS.p91.description
        : `Hitting CRITICAL gives you +1 CRITICAL range, up to +${AIM_MAX_CRIT_BONUS}. A round without CRITICAL resets it. ELITE: +${eliteLevels(item) * 5} CRITICAL damage.`;
    if (!state.player?.passives?.includes(item)) return rule;
    const stacks = ascendingCritWindowBonus();
    // before the ELITE sentence: the tooltip keeps everything from "ELITE" on for Shift
    const { main, elite } = splitEliteDescription(rule);
    return `${main}\nCurrent stacks: ${stacks}/${AIM_MAX_CRIT_BONUS} (+${stacks} CRITICAL range).${elite ? ` ${elite}` : ""}`;
  }
  // a saved run keeps a copy of the text: show the current one
  if (stack <= 1) return ITEMS[item.id]?.description || item.description;
  const eliteLevelCount = stack - 1;
  // Poison SEALS (Pentacles of Mars)
  const poisonRule = `Each POISON deals ${POISON_DAMAGE_PER_STACK} damage at end of round.`;
  if (item.id === "p140") {
    return `At start of round, a random DAMNED gets 1 POISON per ${marsHealthPerPoison({ stack })} max SOUL they have (at least 1). ${poisonRule}`;
  }
  if (item.id === "p141") {
    return `At start of round, a random DAMNED gets 1 POISON per 5 MEMORY they have, plus ${2 * eliteLevelCount}. ${poisonRule}`;
  }
  if (item.id === "p142") {
    return `When you hit CRITICAL, every DAMNED gets ${1 + eliteLevelCount} POISON. When a DAMNED with POISON is eliminated, half their POISON (rounded down) spreads randomly to the other DAMNED, BOSSES first. ${poisonRule}`;
  }
  if (item.id === "p143") {
    return `At start of round, every revealed DAMNED gets 2 POISON. Each POISON deals ${POISON_DAMAGE_PER_STACK} damage at end of round, +${2 * eliteLevelCount} from this SEAL.`;
  }
  if (item.id === "p144") {
    return `Whenever a DAMNED gains BOUNTY, they get 1 POISON. Each POISON deals ${POISON_DAMAGE_PER_STACK} damage at end of round, +${eliteLevelCount} from this SEAL.`;
  }
  if (item.id === "p145") {
    return `At end of round, every ARIES DAMNED gets 1 POISON. Each POISON deals ${POISON_DAMAGE_PER_STACK} damage at end of round, +${eliteLevelCount} from this SEAL.`;
  }
  if (item.id === "p146") {
    return `At end of round, the 2 DAMNED with the most POISON take ${passiveEntryFlatDamage({ stack }, 15)} damage, lose 1 POISON and give 1 POISON to each adjacent DAMNED. If no DAMNED has POISON, 2 random DAMNED get 1 POISON instead. ${poisonRule}`;
  }
  if (item.id === "p135") {
    return `Funeral Coin no longer pays you SIN: instead it spreads ${6 + 4 * eliteLevelCount} to ${16 + 4 * eliteLevelCount} BOUNTY randomly among the DAMNED, and appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p136") {
    return `The DAMNED you pick with Inverted Cross gains ${3 * eliteLevelCount} MEMORY, then has their guess pushed away from the final TARGET by 1 per MEMORY they have. Inverted Cross appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p137") {
    return `Every Cursed Chalice you use also adds +${flatDamageValue(item, 12)} damage to your CRITICAL this round. Cursed Chalice appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p138") {
    return `Mummified Lamb can reveal BOSSES. If the DAMNED you picked with Mummified Lamb this round is revealed this round, they take ${flatDamageValue(item, MOON_LAMB_DAMAGE)} damage. Mummified Lamb appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p139") {
    return `Vial of Blood eliminates the first DAMNED instead; the second overheals by the SOUL the first had left, becomes ARIES instead of copying their PERSONALITY, and gains ${5 * eliteLevelCount} BOUNTY. Vial of Blood appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p129") return `At end of round, if every DAMNED adjacent to a BOSS is revealed, that BOSS takes ${flatDamageValue(item, GUSION_BOSS_DAMAGE)} damage and its guess is revealed next round. If no BOSS is at the table, each revealed DAMNED gives you ${scaledPassiveValueForItem(item, GUSION_REVEALED_SIN)} SIN.`;
  if (item.id === "p130") return `If 4 DAMNED are eliminated in a round, the last one standing is eliminated too. If it is a BOSS, it takes ${flatDamageValue(item, 40)} damage instead.`;
  if (item.id === "p1") {
    return `New non-boss DAMNED arrive with 3 MEMORY. The first time a non-boss DAMNED goes above 6 MEMORY, at end of round they deal ${vassagoBurstDamage(item)} damage to every other DAMNED.`;
  }
  if (item.id === "p2") {
    return `If your final guess is within 5 of the TARGET, gain ${doubledStackValue(item, 1)} SIN, +${doubledStackValue(item, 1)} for every step closer, up to ${doubledStackValue(item, 5)} SIN within 1. On an exact guess, gain ${doubledStackValue(item, 10)} SIN.`;
  }
  if (item.id === "p3") return `If the rounded TARGET is a multiple of 3, all DAMNED take ${divisibleVerdictDamage(item)} extra damage.`;
  if (item.id === "p4") {
    return `If your final effective guess is 0, 50, or 100, deal ${edgeGambitDamage(item)} damage to every DAMNED, take half TARGET-difference damage, and ignore worst guess penalty damage.`;
  }
  if (item.id === "p5") return `Whenever you take damage, all DAMNED take ${flatDamagePower(item)}x that damage as extra damage.`;
  if (item.id === "p6") return `If you did not hit CRITICAL last round, your CRITICAL triggers within ${criticalCalipersWindow(item)} of the TARGET. Hitting CRITICAL turns this off for the next round.`;
  if (item.id === "p7") return `Your CRITICAL deals ${pressureSpikeDamage(item)} damage to every DAMNED instead of 10% max-SOUL damage.`;
  if (item.id === "p8") return `At end of round, gain ${slowRepairSin(item)} SIN.`;
  if (item.id === "p9") return `Every elimination spreads ${passiveConvertedSin(item, 3)} SIN and 3 MEMORY randomly among the DAMNED of the next round.`;
  if (item.id === "p125") {
    const bonus = eliteLevels(item);
    return `Half of the MEMORY a DAMNED gains becomes BOUNTY, and half of the BOUNTY they gain becomes MEMORY, rounded down. Converted amounts are not converted again${bonus ? `. Every conversion also gives +${bonus} free MEMORY or BOUNTY` : ""}.`;
  }
  if (item.id === "p11") {
    return `Every elimination gives you 1-2 ARTIFACTS that sell for ${valeforSellValue(item)} SIN.`;
  }
  if (item.id === "p12") return `At end of round, deal ${flatDamageValue(item, 2)} damage to every DAMNED for every 10 SIN you have.`;
  if (item.id === "p13") {
    return `If 2 or more DAMNED are eliminated in a round, gain ${scaledPassiveValueForItem(item, 8)} SIN, or ${scaledPassiveValueForItem(item, 16)} SIN if 2 of them share a PERSONALITY.`;
  }
  if (item.id === "p14") {
    return `When you press READY, a random DAMNED becomes ARIES and takes ${flatDamageValue(item, 20)} damage.`;
  }
  if (item.id === "p15") {
    return `Whenever MEMORY would be added to a DAMNED, add 1 extra MEMORY and deal ${bathinMemoryDamage(item)} damage to them.`;
  }
  if (item.id === "p16") {
    return `If a DAMNED guesses less than 5 away from their previous guess, they take ${flatDamageValue(item, 10)} damage, or ${flatDamageValue(item, 30)} if it is the same guess.`;
  }
  if (item.id === "p17") {
    return `At end of round, a random standing DAMNED takes damage equal to the total MEMORY of all DAMNED at the table, eliminated ones included, x${Number(flatDamagePower(item).toFixed(2))}. If BOSSES are active, all of them take it instead, and BOSS MEMORY is left out of the total.`;
  }
  if (item.id === "p18") return `At end of round, this SEAL's sell value increases by ${scaledPassiveValueForItem(item, 3)}.`;
  if (item.id === "p19") return `Every elimination deals ${flatDamageValue(item, 5)} damage to every other DAMNED.`;
  if (item.id === "p20") return `Devil's Offerings has 1 more ARTIFACT slot. Whenever you use an ARTIFACT, every DAMNED takes damage equal to that ARTIFACT's price, x${Number(flatDamagePower(item).toFixed(2))}.`;
  if (item.id === "p21") return `Every reroll makes all DAMNED take ${shaxRerollDamage(item, 1)} damage per SIN spent at end of round.`;
  if (item.id === "p22") return `Avoid 20% of damage you would take in a round, rounded down. The avoided damage becomes ${doubledStackPower(item)}x MEMORY for the living DAMNED with the most MEMORY.`;
  if (item.id === "p23") return `New non-boss DAMNED have a ${Math.min(100, Math.round(33 * passivePower(item)))}% chance to arrive with +6 BOUNTY.`;
  if (item.id === "p24") return `You can use only one ARTIFACT per round. All DAMNED pay ${bountyOathMultiplierForItem(item).toFixed(1)}x BOUNTY SIN when eliminated.`;
  if (item.id === "p126") return `Gain +${baseEditionBonus(item)} ARTIFACT ${baseEditionBonus(item) === 1 ? "use" : "uses"} per round and +${baseEditionBonus(item)} ARTIFACT inventory ${baseEditionBonus(item) === 1 ? "slot" : "slots"}.`;
  if (item.id === "p26") return `Using 2 matching ARTIFACTS in a round deals ${twinDetonatorDamage(item)} damage to every DAMNED, once per ARTIFACT type.`;
  if (item.id === "p27") return `Every ARTIFACT triggers one outcome: gain ${reactiveWarrantySin(item)} SIN, deal ${reactiveWarrantyDamage(item)} damage to a random DAMNED, or refund its purchase cost.`;
  if (item.id === "p29") return `For every 2 SIN spent this round, deal ${furfurDamage(item)} damage to the highest-SOUL DAMNED.`;
  if (item.id === "p30") return `Every elimination deals ${andrealphusDamage(item)} damage to the DAMNED adjacent to the eliminated one.`;
  if (item.id === "p31") return `At end of round, 2 random DAMNED take damage equal to their BOUNTY, x${Number(flatDamagePower(item).toFixed(2))}.`;
  if (item.id === "p32") return `Every elimination gives each other standing DAMNED +${Math.ceil(passivePower(item))} or +${Math.ceil(2 * passivePower(item))} BOUNTY.`;
  if (item.id === "p33") return `Every elimination deals damage to every other DAMNED equal to the eliminated DAMNED's BOUNTY, x${Number(flatDamagePower(item).toFixed(2))}.`;
  if (item.id === "p34") {
    return `Whenever a DAMNED with 6 or more BOUNTY is eliminated, the DAMNED with the most SOUL takes ${flatDamageValue(item, 10)} damage and gains +${scaledPassiveValueForItem(item, 1)} BOUNTY.`;
  }
  if (item.id === "p35") return `At end of round, the 3 DAMNED with the most BOUNTY gain +${stack} BOUNTY.`;
  if (item.id === "p36") return "Removed.";
  if (item.id === "p37") return `If you take 4 or less TARGET-difference damage in a round, gain ${lowProfileRewardSin(item)} SIN.`;
  if (item.id === "p38") return `Start each round by marking a DAMNED. If it dies, its BOUNTY payout becomes at least ${scaledPassiveValueForItem(item, 6)} SIN or ${Math.round(200 * passivePower(item))}% BOUNTY, and you gain ${passiveConvertedSin(item, 5)} SIN.`;
  if (item.id === "p40") return `At end of round, every DAMNED takes damage equal to half the total BOUNTY of the standing DAMNED, x${Number(flatDamagePower(item).toFixed(2))}.`;
  if (item.id === "p41") return `If the rounded TARGET is a multiple of 7, gain SIN equal to ${Math.round(passivePower(item) * 100)}% of your current SIN.`;
  if (item.id === "p42") {
    return `When a DAMNED with 3 or less MEMORY is eliminated, gain SIN equal to their MEMORY, x${Number(passivePower(item).toFixed(2))}. If they had more than 3 MEMORY, it is split between the adjacent DAMNED; with only 1 adjacent DAMNED, half goes over and the rest is lost.`;
  }
  if (item.id === "p43") return `Whenever a DAMNED loses SIN, it takes ${flatDamageValue(item, 20)} damage. At end of round, all DAMNED lose 1 SIN.`;
  if (item.id === "p44") return `At end of round, every non-boss DAMNED with ${andromaliusBountyLimit(item)} or less BOUNTY is eliminated without paying you. Their BOUNTY goes to the standing DAMNED with the most BOUNTY.`;
  if (item.id === "p45") return `DAMNED with 3 or less BOUNTY pay x${Number((2 * passivePower(item)).toFixed(2))} BOUNTY SIN when eliminated.`;
  if (item.id === "p46") {
    return `When 2 or more DAMNED make the same guess, each of them takes ${barbatosDamage(item)} damage. A DAMNED with the same guess as you takes it too.`;
  }
  if (item.id === "p47") return `At end of round, ${stack} DAMNED lose half their BOUNTY and you gain double that as SIN.`;
  if (item.id === "p48") return `At start of round, double the BOUNTY of ${stack} random DAMNED for this round.`;
  if (item.id === "p49") return `Using an ARTIFACT on DAMNED gives each of them +${scaledPassiveValueForItem(item, 3)} BOUNTY.`;
  if (item.id === "p50") return `At end of round, 20% of the SIN earned this round spreads among the DAMNED, most BOUNTY first. They take ${agaresDamagePerSin(item)} damage per BOUNTY gained this way.`;
  if (item.id === "p51") return `Once each round per DAMNED, when that DAMNED has taken more than 30% max-SOUL damage, it gains +${scaledPassiveValueForItem(item, 4)} BOUNTY.`;
  if (item.id === "p52") {
    return `At end of round, DAMNED take ${flatDamageValue(item, 3)} damage per MEMORY, BOSSES ${flatDamageValue(item, 1)} per MEMORY.`;
  }
  if (item.id === "p53") return `When a non-boss DAMNED is eliminated, gain extra SIN equal to their MEMORY, x${Number(passivePower(item).toFixed(2))}.`;
  if (item.id === "p54") {
    const multiplier = Number(flatDamagePower(item).toFixed(2));
    return `If your guess is as close to the TARGET as a BOSS's guess or closer, that BOSS's guess is revealed next round. At end of round, revealed DAMNED take damage equal to the difference between their guess and yours, x${multiplier}.`;
  }
  if (item.id === "p127") {
    return `Excess MEMORY that would be added to a DAMNED becomes ${sitriExcessMemoryDamage(item)} damage per excess MEMORY to them.`;
  }
  if (item.id === "p56") {
    return `At end of round, spread ${halphasRoundBossDamage()} damage randomly among enemies. ELITE pays ${halphasEliteCredits(item)} SIN each round.`;
  }
  if (item.id === "p57") {
    const multiplier = Number(flatDamagePower(item).toFixed(2));
    return `When you press READY, every non-boss DAMNED with ${BALAM_THRESHOLD}+ MEMORY and ${BALAM_THRESHOLD}+ BOUNTY is eliminated. Half their max SOUL, x${multiplier}, is dealt as damage spread among the other DAMNED, or to the BOSSES if any are active.`;
  }
  if (item.id === "p58") {
    return `The worst guess penalty hits the 3 furthest guesses: ${flatDamageValue(item, 20)} damage to the furthest, ${flatDamageValue(item, 10)} to the next 2.`;
  }
  if (item.id === "p59") {
    return `Reveal 1 extra DAMNED each round. Revealed DAMNED gain +${scaledPassiveValueForItem(item, 2)} BOUNTY and +2 MEMORY permanently.`;
  }
  if (item.id === "p60") {
    return `Whenever you use an ARTIFACT, 50% chance to copy it into your inventory and deal ${gaapDamage(item)} damage to every DAMNED at end of round.`;
  }
  if (item.id === "p61") {
    return `The first time each round the leftmost or rightmost DAMNED is revealed, reveal 1 more DAMNED. At end of round, each revealed DAMNED takes ${veparAdjacentDamage(item)} damage per adjacent revealed DAMNED.`;
  }
  if (item.id === "p62") return `The first time each full-SOUL DAMNED takes damage in a round, it takes ${fullHealthExtraDamage(item)} extra damage.`;
  if (item.id === "p63") {
    return `${vualRedirectPercent(item)}% of the damage a revealed DAMNED takes goes to the unrevealed DAMNED, split equally. If a BOSS is active, revealed or not, it takes all of it instead.`;
  }
  if (item.id === "p64") {
    return `Each round, 50% chance to reveal 1 extra DAMNED. Revealed DAMNED pay x${Number(revealedBountyMultiplier(item).toFixed(2))} BOUNTY SIN when eliminated.`;
  }
  if (item.id === "p65") {
    return `BOSS guesses can be revealed. At end of round, each revealed DAMNED with a lower guess than yours takes ${naberiusLowerGuessDamage(item)} damage, and each with a higher guess gives you ${NABERIUS_HIGHER_GUESS_SIN} SIN.`;
  }
  if (item.id === "p66") return `When the TARGET is a multiple of 5, eliminate one random non-boss DAMNED. If BOSSES are active, each active BOSS takes ${aimBossDamage(item)} damage.`;
  if (item.id === "p67") return `DAMNED with 8 or more MEMORY pay x${Number(memoryBountyMultiplier(item).toFixed(2))} BOUNTY SIN when eliminated.`;
  if (item.id === "p68") {
    return `At end of round, every non-boss DAMNED with more than 8 MEMORY gains +1 BOUNTY and takes ${vapulaMemoryDamage(item)} damage.`;
  }
  if (item.id === "p128") {
    return `Whenever a DAMNED hits CRITICAL, gain ${scaledPassiveValueForItem(item, 1)} SIN and that DAMNED takes ${dantreCriticalDamage(item)} damage. When you hit CRITICAL, other CRITICALS can't hurt you that round.`;
  }
  if (item.id === "p121") return `${zilonConversionPercent(item)}% of a BOSS's BOSS BOUNTY becomes regular BOUNTY on that BOSS, and the rest is spread randomly among the other DAMNED as BOUNTY.`;
  if (item.id === "p123") {
    const reveals = 1 + eliteLevels(item);
    return `At start of round, reveal ${reveals} DAMNED, even if already revealed. DAMNED can be revealed more than once a round; each reveal adds a reveal stack, and effects on revealed DAMNED affect them once per stack.`;
  }
  if (item.id === "p112") return `At end of round, DAMNED whose guess is a multiple of 2 take ${flatDamageValue(item, 2)} damage, of 3 take ${flatDamageValue(item, 3)}, of 5 take ${flatDamageValue(item, 5)} and of 7 take ${flatDamageValue(item, 14)}. These add up.`;
  if (item.id === "p116") return `When you hit CRITICAL, the 2 DAMNED with the best guesses take ${flatDamageValue(item, 22)} extra damage.`;
  if (item.id === "p117") return `In a round where you hit CRITICAL, every elimination gives you ${scaledPassiveValueForItem(item, 3)} extra SIN.`;
  if (item.id === "p118") return `At end of round, each DAMNED takes ${flatDamageValue(item, 3)} damage for every round they have been at the table.`;
  if (item.id === "p120") return `The non-boss DAMNED with the most MEMORY gets double SOUL and +${stack} MEMORY at end of round. Only when they are eliminated does another DAMNED take their place.`;
  if (item.id === "p113") return `At end of round, each DAMNED has a 30% chance to take ${flatDamageValue(item, 5)} damage and a separate 10% chance to take ${flatDamageValue(item, 10)} damage.`;
  if (item.id === "p114") return `Once per DAMNED per round, when they take more than 20% of their max SOUL as damage, gain ${scaledPassiveValueForItem(item, 2)} SIN.`;
  if (item.id === "p115") return `At end of round, each DAMNED whose guess is within 5 of the TARGET takes ${flatDamageValue(item, 4)} damage and gives you ${scaledPassiveValueForItem(item, 2)} SIN.`;
  if (item.id === "p70") {
    return `Sacrificial Dagger deals ${sacrificialDaggerExtraDamage(item)} extra flat damage and appears twice as often in Devil's Offerings.`;
  }
  if (item.id === "p71") {
    return `If 3 or more DAMNED are eliminated in a round, ${flatDamageValue(item, 20)} damage is split equally among the standing DAMNED, or all of it goes to the BOSS if one is standing.`;
  }
  if (item.id === "p72") {
    return `Each round, if the previous TARGET was below 40, a random non-boss DAMNED's guess becomes 100; if it was above 40, a random DAMNED's guess becomes 0. That DAMNED takes ${furcasSelectedDamage(item)} damage.`;
  }
  if (item.id === "p73") {
    return `When a DAMNED is eliminated with excess damage, up to twice per round, that excess, x${Number(flatDamagePower(item).toFixed(2))}, is split equally among the other standing DAMNED.`;
  }
  if (item.id === "p74") return `DAMNED with 10 or more BOUNTY take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources.`;
  if (item.id === "p75") return `Each round, every revealed DAMNED has a 50% chance to take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources.`;
  if (item.id === "p76") {
    return `Non-boss DAMNED with 10 or more MEMORY take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources. If a BOSS is active, this SEAL's damage goes to the BOSS instead.`;
  }
  if (item.id === "p77") return `If you hit CRITICAL this round, DAMNED take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources next round.`;
  if (item.id === "p78") {
    return `ARIES DAMNED take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources.`;
  }
  if (item.id === "p79") return `DAMNED take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} damage from all sources if an ARTIFACT was used on them this round.`;
  if (item.id === "p80") {
    return `If 2 or more DAMNED are eliminated in a round, at end of round the standing DAMNED take x${Number(specialSealBaseMultiplier(item, 1.5).toFixed(2))} of all the damage they took that round.`;
  }
  if (item.id === "p81") return "If a DAMNED has more than 16 MEMORY, their guess is revealed.";
  if (item.id === "p82") {
    return `Using an ARTIFACT on a DAMNED has a ${Math.round(Math.min(1, 0.5 + Math.max(0, stack - 1) * 0.1) * 100)}% chance to reveal their guess.`;
  }
  if (item.id === "p84") {
    return `At end of round, each DAMNED adjacent to a revealed DAMNED takes damage equal to the TARGET-difference damage that revealed DAMNED took this round, worst guess penalty included, x${Number(flatDamagePower(item).toFixed(2))}.`;
  }
  if (item.id === "p85") {
    return `At end of round, each DAMNED takes ${flatDamageValue(item, 10)} damage for every other standing DAMNED with the same PERSONALITY.`;
  }
  if (item.id === "p86") {
    return `When a DAMNED is eliminated, 50% chance their replacement inherits their PERSONALITY, MEMORY, name and number, and you gain ${4 * Math.max(0, stack - 1)} SIN.`;
  }
  if (item.id === "p87") {
    return `When a DAMNED is eliminated, each other standing DAMNED with the same PERSONALITY takes ${flatDamageValue(item, 30)} damage.`;
  }
  if (item.id === "p88") {
    return `When a DAMNED is eliminated, half their BOUNTY, x${Number(passivePower(item).toFixed(2))}, is added to each other standing DAMNED with the same PERSONALITY, and you gain SIN equal to their BOUNTY, x${Number(passivePower(item).toFixed(2))}.`;
  }
  if (item.id === "p89") {
    return `DAMNED can only be SAGITTARIUS or ARIES. At end of round, a DAMNED takes ${flatDamageValue(item, 5)} damage if both adjacent DAMNED have the same PERSONALITY.`;
  }
  if (item.id === "p90") {
    return `Whenever a SEAL or ARTIFACT changes a DAMNED's PERSONALITY, they take ${flatDamageValue(item, 10)} damage. At end of round, a DAMNED changes to the most prevalent PERSONALITY.`;
  }
  if (item.id === "p104") {
    const amount = item.stack || 1;
    return `At end of round, ARIES DAMNED gain +${amount} extra MEMORY and +${amount} BOUNTY. Revealed DAMNED become ARIES.`;
  }
  if (item.id === "p105") {
    const chance = Math.round(stubbornArtifactChance(item) * 100);
    return `Using an ARTIFACT on a DAMNED has a ${chance}% chance to make them ARIES. At end of round, BOSSES take ${flatDamageValue(item, 5)} damage per ARIES DAMNED.`;
  }
  if (item.id === "p106") {
    return `At end of round, DAMNED with the most prevalent PERSONALITY take ${flatDamageValue(item, 5)} damage per DAMNED with that PERSONALITY.`;
  }
  if (item.id === "p107") {
    const eliteDamage = eliteLevels(item) * 5;
    return `ARIES DAMNED can only guess up to 2 away from their previous guess. At end of round, a random DAMNED becomes ARIES${eliteDamage ? ` and every ARIES DAMNED takes ${eliteDamage} damage` : ""}.`;
  }
  if (item.id === "p108") {
    return `When an ARIES DAMNED is eliminated, every BOSS takes ${flatDamageValue(item, 30)} damage.`;
  }
  if (item.id === "p92") return `At reveal, ${devSealChanceText(item)} chance to change the TARGET to your guess.`;
  if (item.id === "p93") return `When you press READY, ${devSealChanceText(item)} chance to multiply every DAMNED's BOUNTY by x1.5.`;
  if (item.id === "p94") return `At reveal, ${devSealChanceText(item)} chance to get 5 random temporary ARTIFACTS, usable only this round.`;
  if (item.id === "p95") return `When you press READY, ${devSealChanceText(item)} chance that every revealed DAMNED takes ${SATURN_FOURTH_DAMAGE} damage per revealed DAMNED.`;
  if (item.id === "p96") {
    return `When you press READY, ${devSealChanceText(item)} chance to make every PERSONALITY ARIES. DAMNED already ARIES take 25% extra damage this round.`;
  }
  if (item.id === "p97") {
    return `When you press READY, ${devSealChanceText(item)} chance that every DAMNED's MEMORY rises to the highest MEMORY of a standing non-boss DAMNED, and each takes damage equal to their original MEMORY.`;
  }
  if (item.id === "p110") {
    return `When you press READY, ${devSealChanceText(item)} chance to remove all MEMORY and BOUNTY from every DAMNED, then every DAMNED takes damage equal to the total MEMORY and BOUNTY removed.`;
  }
  return item.description;
}

// Seal of Amy's text: the base rule, then what it copies this round
function amySealDescription(item) {
  const stack = Math.max(1, item?.stack || 1);
  const copiedStack = amyCopiedStack(item);
  const copiedLabel = copiedStack === 2 ? "ELITE" : `ELITE +${copiedStack - 1}`;
  const parts = splitEliteDescription(ITEMS[AMY_SEAL_ID].description);
  const main =
    stack <= 1
      ? parts.main
      : `At start of round, this SEAL gains the effect of a random Goetic SEAL as an ${copiedLabel} SEAL until end of round.`;
  const copiedId = amyCopyThisRound(item);
  const copiedItem = copiedId ? { ...ITEMS[copiedId], stack: copiedStack } : null;
  const copyText = copiedItem
    ? `\nThis round: ${passiveDisplayName(copiedItem)}. ${descriptionWithoutElite(itemDescription(copiedItem))}`
    : "";
  return `${main}${copyText}${stack <= 1 && parts.elite ? ` ${parts.elite}` : ""}`;
}

function markPassiveTriggered(id) {
  if (!state.roundState || !passiveStack(id)) return;
  if (directPassiveStack(id)) {
    state.roundState.triggeredPassiveIds.add(id);
    recordSealTrigger(id);
  }
  if (mimicContributionFor(id)) {
    state.roundState.triggeredPassiveIds.add("p28");
    recordSealTrigger("p28");
  }
  // Seal of Amy acting as this round's copied SEAL
  if (amyContributionFor(id)) {
    state.roundState.triggeredPassiveIds.add(AMY_SEAL_ID);
    recordSealTrigger(AMY_SEAL_ID);
  }
}

function passiveLimit() {
  return Math.min(MAX_PASSIVE_LIMIT, BASE_PASSIVE_LIMIT + Math.floor(state.bossKills / 2));
}

function rerollCost() {
  return state.rerollBaseCost;
}

// Satan's toll: once his offer is refused (09-intro-story.js), the next reroll costs every SIN you hold.
// It comes before free rerolls (they are kept for later) and goes away once paid.
function satanRerollTollActive() {
  return Boolean(state.satanRerollToll && state.mode === "arcade");
}

// Seal of the Son can leave free rerolls: while any are left, a reroll costs nothing
function currentRerollCost() {
  if (satanRerollTollActive()) return Math.max(0, Math.ceil(state.player.credits || 0));
  return freeRerollsLeft() > 0 ? 0 : rerollCost();
}

function freeRerollsLeft() {
  return sonFreeRerollsLeft() + Math.max(0, Math.ceil(state.slotFreeRerolls || 0));
}

// Seal of the Son's free rerolls (they run out at the end of the next round); the slot machine's last until used
function sonFreeRerollsLeft() {
  return Math.max(0, Math.ceil(state.freeRerolls || 0));
}

function bossAbilityNullified(bot) {
  return Boolean(bot?.isBoss && state.roundState?.bossAbilityNullifiedBotIds?.has(bot.id));
}

function botHasPassive(bot, key) {
  if (bossAbilityNullified(bot) && bot?.passiveKeys?.includes(key)) return false;
  return Boolean(bot.passiveKeys?.includes(key) || bot.buffPassiveKey === key);
}

function botPassiveKeyName(key) {
  return BOSS_PASSIVES[key]?.name || PYROS_GIFT_PASSIVES[key]?.name || key;
}

function botPassiveKeyDescription(key) {
  return BOSS_PASSIVES[key] ? bossPassiveEffectDescription(key) : PYROS_GIFT_PASSIVES[key]?.description || "";
}

function hasBossPassive(key) {
  return state.bots.some((bot) => bot.hp > 0 && botHasPassive(bot, key));
}

function bossPassiveDamage(key) {
  const passive = BOSS_PASSIVES[key];
  if (!passive) return 0;
  return Math.max(0, Math.ceil(passive.baseDamage || 0));
}

function bossPassiveEffectDescription(key) {
  const damage = bossPassiveDamage(key);
  if (!BOSS_PASSIVES[key]) return "";
  if (key === "sinStealing") return "At the start of each round, removes 20% of your total SIN plus 5 more SIN. The stolen SIN vanishes.";
  if (key === "soullessness") return `When this BOSS is defeated, it does not heal you and instead deals ${damage} damage.`;
  if (key === "soulStealing") return "While this BOSS ability is alive, you cannot recover SOUL.";
  if (key === "deathRoll") return "If the TARGET is a multiple of 3, you take 3 damage. If it is a multiple of 5, you take 5 damage. If it is a multiple of 7, you take 7 damage.";
  if (key === "rerollToll") return `Every time you reroll Devil's Offerings, you take ${damage} damage. The new offerings each round brings do not count.`;
  if (key === "offeringToll") return `Every time you buy an ARTIFACT or SEAL, you take ${damage} damage.`;
  if (key === "avenging") return `If 2 or more DAMNED are eliminated in the same round, you take ${damage} damage.`;
  if (key === "corruption") return "When you submit a guess, 33% chance to shift it by +10 or -10.";
  if (key === "punishment") return `If you eliminate no DAMNED in a round, you take ${damage} damage.`;
  if (key === "lifeSteal") return "Whenever you take damage, this BOSS heals that amount as percent max SOUL.";
  if (key === SHADOW_BOSS_PASSIVE_KEY) return "While this BOSS lives, you take double TARGET damage. It guesses the way you did in your last rounds.";
  return "";
}

function activeBotsWithBossPassive(key) {
  return activeBots().filter((bot) => botHasPassive(bot, key));
}

function applyBossPassivePlayerDamage(key, reasonForBot) {
  const damage = bossPassiveDamage(key);
  if (damage <= 0) return 0;
  let total = 0;
  activeBotsWithBossPassive(key).forEach((bot) => {
    total += damagePlayer(damage, reasonForBot(bot, damage), true, true, BOSS_PASSIVES[key]?.name);
  });
  return total;
}

function applyBossSinStealing() {
  activeBotsWithBossPassive("sinStealing").forEach((bot) => {
    const currentSin = Math.max(0, Math.ceil(state.player.credits || 0));
    if (currentSin <= 0) return;
    const amount = Math.ceil(currentSin * 0.2) + 5;
    loseCredits(amount, `${bot.name}'s ${BOSS_PASSIVES.sinStealing.name}`);
  });
}

function deathRollDamageForTarget(target) {
  const value = Math.ceil(target);
  if (!Number.isFinite(value)) return 0;
  let damage = 0;
  if (value % 3 === 0) damage += 3;
  if (value % 5 === 0) damage += 5;
  if (value % 7 === 0) damage += 7;
  return damage;
}

function deathRollMultiplesForTarget(target) {
  const value = Math.ceil(target);
  if (!Number.isFinite(value)) return [];
  return [3, 5, 7].filter((divisor) => value % divisor === 0);
}

function applyDeathRollDamage() {
  const round = state.roundState;
  const damage = deathRollDamageForTarget(round?.target);
  if (damage <= 0) return;
  const multiples = deathRollMultiplesForTarget(round.target).join(", ");
  activeBotsWithBossPassive("deathRoll").forEach((bot) => {
    damagePlayer(
      damage,
      `${bot.name}'s ${BOSS_PASSIVES.deathRoll.name} dealt ${damage} damage because TARGET ${formatNumber(round.target)} is a multiple of ${multiples}.`,
      true,
      true,
      BOSS_PASSIVES.deathRoll.name
    );
  });
}

function finalBossStrikeDamage(key, target) {
  const rule = FINAL_BOSS_TARGET_STRIKES[key];
  const value = Math.ceil(target);
  if (!rule || !Number.isFinite(value)) return 0;
  if (value === rule.number) return rule.numberDamage;
  return (Math.abs(value) % 2 === 1) === rule.odd ? rule.damage : 0;
}

// Jesus strikes on an odd TARGET (10 on 33), Satan on an even one (6 on 66)
function applyFinalBossTargetStrikes() {
  const round = state.roundState;
  if (!round) return;
  activeBots()
    .filter((bot) => FINAL_BOSS_TARGET_STRIKES[bot.finalKey])
    .forEach((bot) => {
      const damage = finalBossStrikeDamage(bot.finalKey, round.target);
      if (damage <= 0) return;
      const rule = FINAL_BOSS_TARGET_STRIKES[bot.finalKey];
      const target = formatNumber(round.target);
      const why = Math.ceil(round.target) === rule.number ? `the TARGET is ${target}` : `TARGET ${target} is ${rule.odd ? "odd" : "even"}`;
      damagePlayer(damage, `${bot.name} dealt ${damage} damage because ${why}.`, true, true, bot.name);
    });
}

function applyRerollTollDamage() {
  applyBossPassivePlayerDamage(
    "rerollToll",
    (bot, damage) => `${bot.name}'s ${BOSS_PASSIVES.rerollToll.name} dealt ${damage} damage because you rerolled Devil's Offerings.`
  );
}

function applyOfferingTollDamage(item) {
  applyBossPassivePlayerDamage(
    "offeringToll",
    (bot, damage) => `${bot.name}'s ${BOSS_PASSIVES.offeringToll.name} dealt ${damage} damage because you bought ${item.name}.`
  );
}

function applyRoundEndBossPassiveDamage() {
  const eliminations = state.roundState?.eliminationsThisRound || 0;
  if (eliminations >= 2) {
    applyBossPassivePlayerDamage(
      "avenging",
      (bot, damage) => `${bot.name}'s ${BOSS_PASSIVES.avenging.name} dealt ${damage} damage because ${eliminations} DAMNED were eliminated this round.`
    );
  }
  if (eliminations === 0) {
    applyBossPassivePlayerDamage(
      "punishment",
      (bot, damage) => `${bot.name}'s ${BOSS_PASSIVES.punishment.name} dealt ${damage} damage because no DAMNED were eliminated this round.`
    );
  }
}

function applyCorruptionGuessMutation(guess) {
  const original = Math.ceil(guess);
  let mutated = original;
  const by = [];
  activeBotsWithBossPassive("corruption").forEach((bot) => {
    if (Math.random() >= 0.33) return;
    const before = mutated;
    const shift = Math.random() < 0.5 ? -10 : 10;
    mutated = Math.ceil(clamp(mutated + shift, 0, playerGuessLimit()));
    if (mutated !== before) by.push(bot.name);
    state.roundState?.roundEvents.push(`${bot.name}'s ${BOSS_PASSIVES.corruption.name} shifted your guess from ${before} to ${mutated}.`);
  });
  // remembered so the guess box shows the corrupted number and what it was
  if (state.roundState) {
    state.roundState.playerCorruption = mutated !== original ? { from: original, to: mutated, by, shown: false } : null;
  }
  return mutated;
}

function soulStealingBlocker() {
  return activeBotsWithBossPassive("soulStealing")[0] || null;
}

function applyBossLifeStealHealing(playerDamage) {
  const damage = Math.max(0, Math.ceil(playerDamage));
  if (damage <= 0) return;
  activeBotsWithBossPassive("lifeSteal").forEach((bot) => {
    const heal = Math.ceil((bot.maxHp || 0) * (damage / 100));
    if (heal <= 0) return;
    const healed = healBot(bot, heal, null, BOSS_PASSIVES.lifeSteal.name);
    if (healed > 0) addRoundEvent(`${bot.name}'s ${BOSS_PASSIVES.lifeSteal.name} converted ${damage} player damage into ${healed} healing.`);
  });
}

function botHasUniquePower(bot, key) {
  if (bossAbilityNullified(bot)) return false;
  return Boolean(bot && (bot.uniqueKey === key || bot.copiedUniqueKey === key));
}

function activeBossesWithPower(key, excludedIds = new Set()) {
  return state.bots.filter(
    (bot) => bot.isBoss && botHasUniquePower(bot, key) && !excludedIds.has(bot.id) && bot.hp > 0 && !bot.eliminated
  );
}

function aliveUniqueBoss(key, excludedIds = new Set()) {
  return activeBossesWithPower(key, excludedIds).length > 0;
}

function aliveFinalBoss(key) {
  return state.bots.some((bot) => bot.finalKey === key && bot.hp > 0 && !bot.eliminated);
}

function shopDisabledBySatan() {
  // the final Satan, or a Satan's Pact price (Devil's Offerings closed for a few rounds)
  return Boolean((state.finalBossPhase && aliveFinalBoss("satan")) || satanPactShopClosed());
}

function activePetrosPavlosBosses() {
  return state.bots.filter(
    (bot) => bot.isBoss && ["petros", "pavlos"].includes(bot.uniqueKey) && !bossAbilityNullified(bot) && bot.hp > 0 && !bot.eliminated
  );
}

function petrosPavlosRoundModifier() {
  const twins = activePetrosPavlosBosses();
  if (!twins.length) return null;
  const startRound = twins.reduce((earliest, bot) => Math.min(earliest, bot.modifierCycleStartRound || state.round), state.round);
  const cycleIndex = Math.max(0, state.round - startRound) % PETROS_PAVLOS_MODIFIERS.length;
  return PETROS_PAVLOS_MODIFIERS[cycleIndex];
}

function currentTargetModifier() {
  if (state.finalBossPhase) return FINAL_BOSS_TARGET_MODIFIER;
  const twinModifier = petrosPavlosRoundModifier();
  if (twinModifier !== null) return twinModifier;
  const modifierBosses = state.bots
    .filter(
      (bot) =>
        bot.isBoss &&
        bot.hp > 0 &&
        !bot.eliminated &&
        !bossAbilityNullified(bot) &&
        bot.modifierOverride !== null &&
        bot.modifierOverride !== undefined
    )
    .sort((left, right) => right.bossOrder - left.bossOrder);
  return modifierBosses.length ? bossTargetModifierValue(modifierBosses[0]) : BASE_TARGET_MODIFIER;
}

// an Archangel's modifier cycles 0.8, 1, 1.2, 1 from the round it arrived
function bossTargetModifierValue(bot) {
  if (!bot?.archangelKey) return bot?.modifierOverride;
  const start = Number.isFinite(bot.modifierCycleStartRound) ? bot.modifierCycleStartRound : state.round;
  return ARCHANGEL_TARGET_MODIFIERS[Math.max(0, (state.round || 0) - start) % ARCHANGEL_TARGET_MODIFIERS.length];
}

// what each Archangel BOSS grows its damage on (see applyArchangel* in 06-round-resolution.js)
const ARCHANGEL_ABILITY_TEXT = {
  michael: "At end of round, if the average MEMORY of the non-boss DAMNED is more than 3, this BOSS gains +2 damage, then deals its current damage to you.",
  gabriel: "Whenever you or a DAMNED hits CRITICAL, this BOSS gains +3 damage, then deals its current damage to you.",
  samael: "At end of round, if two DAMNED share a personality, this BOSS gains +2 damage, then deals its current damage to you.",
  raphael: "At end of round, this BOSS gains +1 damage for every elimination short of 5 that round (none: +5), then deals its current damage to you. A MASSACRE spares you.",
  sachiel: "At end of round, if the regular BOUNTY of all DAMNED adds up to more than 4, this BOSS gains +2 damage, then deals its current damage to you.",
  anael: "Whenever you use an ARTIFACT, this BOSS gains +2 damage, then deals its current damage to you.",
  cassiel: "Whenever a revealed DAMNED takes more than 10 damage at once, this BOSS gains +2 damage, then deals its current damage to you."
};

function archangelAbilityDescription(bot) {
  const text = ARCHANGEL_ABILITY_TEXT[bot?.archangelKey];
  if (!text) return "";
  return `${text} Its damage starts at 0 (now ${Math.max(0, Math.ceil(bot.archangelDamage || 0))}). While it lives, the TARGET modifier cycles 0.8, 1, 1.2, 1.`;
}

function playerGuessLimit() {
  return 100;
}

function shopTax(item = null) {
  if (!aliveUniqueBoss("zilon") || !item) return 0;
  return item.type === "passive" ? 6 : 3;
}

// the bound demon's SEAL (Ars Goetia)
function isBoundDemonSeal(id) {
  const key = state.mode === "arcade" ? state.boundDemon : null;
  return Boolean(key && GOETIC_BOSS_BY_KEY[key]?.passiveId === id);
}

// only the plain SEAL is free while you don't own it; its ELITE upgrades cost SIN as usual
function isFreeBoundSealOffer(item) {
  return item?.type === "passive" && isBoundDemonSeal(item.id) && directPassiveStack(item.id) === 0;
}

function shopPrice(item) {
  if (isFreeBoundSealOffer(item)) return 0;
  const duplicateMultiplier = item.type === "passive" && !isNonUpgradableSeal(item.id) ? directPassiveStack(item.id) + 1 : 1;
  const basePrice = item.price * duplicateMultiplier;
  const taxedPrice = basePrice + shopTax({ ...item, price: basePrice });
  const discountedPrice = item.type === "passive" ? Math.max(0, taxedPrice - passiveShopDiscount()) : taxedPrice;
  return Math.ceil(discountedPrice * sinPricePressureMultiplier());
}

function botPassiveSummary(bot) {
  if (!bot) return "";
  const names = [];
  if (bot.isBoss && bot.uniqueKey) names.push(`${UNIQUE_BOSS_SPECS[bot.uniqueKey].name}'s Seal`);
  if (bot.isBoss && bot.copiedUniqueKey) names.push(`Borrowed ${UNIQUE_BOSS_SPECS[bot.copiedUniqueKey].name}'s Seal`);
  if (bot.isBoss && bot.archangelKey) names.push(`Archangel ${ARCHANGEL_BY_KEY[bot.archangelKey]?.name || ""}`.trim());
  bot.passiveKeys?.forEach((key) => names.push(botPassiveKeyName(key)));
  if (bot.buffPassiveKey) names.push(`Pyros Gift: ${botPassiveKeyName(bot.buffPassiveKey)}`);
  return names.join(" + ") || "No Seal";
}

function botPassiveDescription(bot) {
  if (!bot) return "";
  const descriptions = [];
  if (bot.isBoss && bot.uniqueKey) descriptions.push(...UNIQUE_BOSS_SPECS[bot.uniqueKey].descriptions);
  if (bot.isBoss && bot.archangelKey) descriptions.push(archangelAbilityDescription(bot));
  bot.passiveKeys?.forEach((key) => descriptions.push(botPassiveKeyDescription(key)));
  if (bot.buffPassiveKey) descriptions.push(`Pyros gift: ${botPassiveKeyDescription(bot.buffPassiveKey)}`);
  return descriptions.join(" ");
}

// Petros and Pavlos each steal one other unique BOSS's ability. It is shown apart from their own rules.
// The stolen TARGET modifier is left out: while a twin is alive their own 0.9 / 1.1 cycle sets the modifier.
function bossBorrowedPower(bot) {
  if (!bot?.isBoss || !bot.copiedUniqueKey) return null;
  const spec = UNIQUE_BOSS_SPECS[bot.copiedUniqueKey];
  if (!spec) return null;
  const ownName = new RegExp(`\\b${spec.name}\\b(?!'s own gift| Gift)`, "g");
  const text = spec.descriptions
    .filter((line) => !/TARGET modifier/i.test(line))
    .map((line) => line.replace(ownName, bot.name))
    .join(" ");
  return { key: spec.key, name: spec.name, text };
}

function bossPassiveSummary(bot) {
  return bot?.isBoss ? botPassiveSummary(bot) : "";
}

function bossPassiveDescription(bot) {
  return bot?.isBoss ? botPassiveDescription(bot) : "";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function normalizeGameText(value) {
  return String(value)
    // HEALTH is called SOUL (old texts kept in saved runs still say HEALTH)
    .replace(/\bhealth\b/gi, "SOUL")
    // the PERSONALITIES are zodiac signs (old texts kept in saved runs still say STUBBORN and ANALYST)
    .replace(/\b([Aa]) STUBBORN\b/g, "$1n ARIES")
    .replace(/\bSTUBBORN\b/g, "ARIES")
    .replace(/\bANALYST\b/g, "SAGITTARIUS")
    .replace(/\bnon-bosses\b/gi, "non-boss DAMNED")
    .replace(/\bnon-boss\b/gi, "non-boss")
    .replace(/\bsinners\b/gi, "DAMNED")
    .replace(/\bsinner\b/gi, "DAMNED")
    .replace(/\bbots\b/gi, "DAMNED")
    .replace(/\bbot\b/gi, "DAMNED")
    .replace(/\bbosses\b/gi, (match, offset, text) => (text[offset - 1] === "-" ? "bosses" : "BOSSES"))
    .replace(/\bboss\b/gi, (match, offset, text) => (text[offset - 1] === "-" ? "boss" : "BOSS"))
    .replace(/\bartifacts\b/gi, "ARTIFACTS")
    .replace(/\bartifact\b/gi, "ARTIFACT")
    .replace(/\bseals\b/gi, "SEALS")
    .replace(/\bseal\b/gi, "SEAL");
}

function htmlWithLineBreaks(value) {
  return escapeHtml(value).replace(/\n/g, "<br>");
}

// the game's keywords in another language: their translations (t("SIN")...) plus the extra forms its locale file
// lists in LOCALE_KEYWORDS (Greek cases, German plurals...). Letters of any alphabet count as a word's edge;
// Chinese has no spaces, so there a keyword is found anywhere.
const TOOLTIP_KEYWORDS = ["SIN", "DAMNED", "ARTIFACTS", "ARTIFACT", "SEALS", "SEAL", "BOSSES", "BOSS", "ELITE", "CRITICAL", "TARGET", "KOS", "KO", "SOUL", "MEMORY", "BOUNTY", "POISON"];
const translatedKeywordPatterns = {};

function translatedKeywordPattern() {
  const code = currentLang();
  if (translatedKeywordPatterns[code]) return translatedKeywordPatterns[code];
  const forms = Array.from(new Set([...TOOLTIP_KEYWORDS.map((keyword) => t(keyword)), ...(LOCALE_KEYWORDS[code] || [])]))
    .filter((form) => form && /\p{L}/u.test(form))
    .sort((a, b) => b.length - a.length)
    .map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!forms.length) forms.push("(?!)");
  const pattern = code === "zh-Hans"
    ? new RegExp(`(${forms.join("|")})`, "gu")
    : new RegExp(`(?<![\\p{L}\\p{N}])(${forms.join("|")})(?![\\p{L}\\p{N}])`, "gu"); // capitals only, as in English: a plain "Seele" or "alma" in a sentence stays plain
  translatedKeywordPatterns[code] = pattern;
  return pattern;
}

// a keyword in capitals; Greek capitals carry no accents
function keywordCaps(word) {
  const code = currentLang();
  if (code === "zh-Hans") return word;
  const caps = word.toLocaleUpperCase(code === "pseudo" ? "en" : code);
  return code === "el" ? caps.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC") : caps;
}

// text shown on screen: in the player's language (t() translates English the code built, see 00-i18n.js),
// then the keywords in the game's style
function descriptionHtml(value) {
  const protectedPhrases = [];
  const plainTargetText = t(normalizeGameText(value));
  if (currentLang() !== "en") return htmlWithLineBreaks(plainTargetText).replace(translatedKeywordPattern(), (keyword) => `<span class="tooltip-keyword">${keywordCaps(keyword)}</span>`);
  const protectedText = [
    /\bpick a target\b/gi,
    /\beach target\b/gi,
    /\bchoose a target\b/gi,
    /\bneeds a target\b/gi,
    /\bheal target\b/gi,
    /\bdamage target\b/gi
  ].reduce((text, pattern) => text.replace(pattern, (match) => {
    const token = `__PLAIN_TARGET_${protectedPhrases.length}__`;
    protectedPhrases.push(match);
    return token;
  }), plainTargetText);
  let html = htmlWithLineBreaks(protectedText).replace(
    /\b(SIN|DAMNED|ARTIFACTS?|SEALS?|BOSSES|BOSS|ELITE|CRITICAL|TARGET|KOS?|KO|SOUL|MEMORY|BOUNTY|POISON)\b/gi,
    (keyword, _whole, offset, fullText) => {
      if (/^boss(?:es)?$/i.test(keyword) && fullText[offset - 1] === "-") return keyword.toLowerCase();
      return `<span class="tooltip-keyword">${keyword.toUpperCase()}</span>`;
    }
  );
  protectedPhrases.forEach((phrase, index) => {
    html = html.replace(`__PLAIN_TARGET_${index}__`, escapeHtml(phrase));
  });
  return html;
}

// the ELITE part is the trailing sentence(s) starting with "ELITE" (a mid-sentence "an ELITE upgrade" is not one)
function splitEliteDescription(value) {
  const text = String(value || "").trim();
  const eliteMatch = text.match(/([.!?])\s+(ELITE(?:\s+levels)?:?[\s\S]*)$/);
  if (!eliteMatch) return { main: text, elite: "" };
  return {
    main: text.slice(0, eliteMatch.index + 1).trim(),
    elite: eliteMatch[2].trim()
  };
}

// the Shop never explains ELITE scaling: hold Shift on an equipped SEAL's tooltip, or on a SEAL in the Collection
function descriptionWithoutElite(value) {
  const text = String(value || "");
  return splitEliteDescription(text).main || text;
}

function renderSealTooltipHtml(item, displayName, description, disabledNotice, sale) {
  const contribution = sealContributionSummary(item);
  const runDetails = sealContributionDetails(item);
  const splitDescription = splitEliteDescription(description);
  const fallbackElite = splitEliteDescription(ITEMS[item?.id]?.description || "").elite;
  const mainDescription = splitDescription.main || description;
  const eliteDescription = splitDescription.elite || fallbackElite;
  const bodyText = `${disabledNotice || ""}${mainDescription}`;
  return `
    <div class="tooltip-heading">
      <div class="tooltip-title">${escapeHtml(t(displayName))}</div>
      <div class="tooltip-shift-hint seal-shift-hint">${t("press shift for more")}</div>
      <button type="button" class="tooltip-more-button" data-tooltip-more><span class="more-label">${t("More")}</span><span class="less-label">${t("Less")}</span></button>
    </div>
    <div class="tooltip-body">${descriptionHtml(bodyText)}</div>
    ${eliteDescription ? `<div class="tooltip-elite-line">${descriptionHtml(eliteDescription)}</div>` : ""}
    <div class="tooltip-stat-line">${descriptionHtml(runDetails)}</div>
    <div class="seal-tooltip-footer">
      <span>${contribution ? escapeHtml(contribution) : ""}</span>
      <span>Sell ${sale}${SIN_MARK}</span>
    </div>
  `;
}

function sealSigilPath(item) {
  const id = typeof item === "string" ? item : item?.id;
  const file = SEAL_SIGILS[id];
  return file ? `assets/seals/${file}` : "";
}

function renderSealSigil(item, extraClass = "") {
  const src = sealSigilPath(item);
  if (!src) return "";
  const id = typeof item === "string" ? item : item?.id;
  const className = [
    "seal-sigil",
    DEV_SEAL_IDS.has(id) ? "dev-seal-sigil" : "",
    SATAN_SEAL_IDS.has(id) ? "satan-seal-sigil" : "",
    extraClass
  ].filter(Boolean).join(" ");
  const name = typeof item === "string" ? ITEMS[item]?.name || "Seal" : item?.name || "Seal";
  return `<img class="${className}" src="${escapeAttr(src)}" alt="${escapeAttr(t("{name} sigil", { name: t(name) }))}" loading="lazy" />`;
}

function passiveName(id, fallback = "Seal") {
  return ITEMS[id]?.name || fallback;
}

function artifactIconPath(item) {
  const id = typeof item === "string" ? item : item?.id;
  const file = ARTIFACT_ICONS[id];
  return file ? `assets/artifacts/${file}` : "";
}

function renderArtifactIcon(item, extraClass = "") {
  const src = artifactIconPath(item);
  if (!src) return "";
  const className = ["artifact-icon", extraClass].filter(Boolean).join(" ");
  const name = typeof item === "string" ? ITEMS[item]?.name || "Artifact" : item?.name || "Artifact";
  return `<img class="${className}" src="${escapeAttr(src)}" alt="${escapeAttr(t("{name} icon", { name: t(name) }))}" loading="lazy" />`;
}

function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return String(Math.ceil(value));
}

function formatModifier(value) {
  if (!Number.isFinite(value)) return "?";
  return Number.isInteger(value * 10)
    ? value.toFixed(1)
    : value.toFixed(3).replace(/0+$/u, "").replace(/\.$/u, "");
}

function guessClosenessColor(guess, target) {
  if (!Number.isFinite(guess) || !Number.isFinite(target)) return "";
  const distance = Math.abs(guess - target);
  if (distance >= 10) return "";
  const closeness = clamp(1 - distance / 10, 0, 1);
  const intensity = Math.pow(closeness, 2.35) * 0.78;
  const from = { r: 255, g: 255, b: 255 };
  const to = { r: 239, g: 111, b: 97 };
  const mix = (start, end) => Math.round(start + (end - start) * intensity);
  return `rgb(${mix(from.r, to.r)}, ${mix(from.g, to.g)}, ${mix(from.b, to.b)})`;
}

function guessClosenessAttrs(guess, target, isCritical) {
  if (isCritical) return { className: "", style: "" };
  const color = guessClosenessColor(guess, target);
  if (!color) return { className: "", style: "" };
  return {
    className: "guess-closeness-number",
    style: ` style="--guess-closeness-color: ${color}"`
  };
}

function itemCopy(id) {
  const uid = `${id}-${state.nextItemUid++}`;
  const copy = { ...ITEMS[id], uid, stack: ITEMS[id].type === "passive" ? 1 : undefined };
  if (id === "p39") copy.counter = 1;
  if (isSelfStackingSeal(id)) copy.selfDamage = 0;
  return copy;
}

function freeActiveCopy(id) {
  return { ...itemCopy(id), purchaseCost: 0, sellValueOverride: 0 };
}

function devTemporaryActiveCopy(id) {
  const copy = freeActiveCopy(id);
  copy.devTemporary = true;
  copy.sellValueOverride = 0;
  return copy;
}

// Seals of Saturn: 30% base chance (Third Pentacle 15%), ELITE +5% each level, capped at 80%
function devSealBaseChance(id) {
  return id === "p92" ? 0.15 : 0.3;
}

function devSealChance(idOrItem) {
  const id = typeof idOrItem === "string" ? idOrItem : idOrItem?.id;
  const stack = typeof idOrItem === "string" ? simpleStackCount(idOrItem) : idOrItem?.stack || 0;
  if (!stack) return 0;
  return Math.min(0.8, devSealBaseChance(id) + Math.max(0, stack - 1) * 0.05);
}

function devSealEntryChance(entry) {
  if (!entry?.stack) return 0;
  return Math.min(0.8, devSealBaseChance(entry.id) + Math.max(0, entry.stack - 1) * 0.05);
}

function isSelfStackingSeal(idOrItem) {
  const id = typeof idOrItem === "string" ? idOrItem : idOrItem?.id;
  return SELF_STACKING_SEAL_IDS.has(id);
}

// SEALS that can never be upgraded to ELITE: the self-stacking ones plus Kalha and Padma
function isNonUpgradableSeal(idOrItem) {
  const id = typeof idOrItem === "string" ? idOrItem : idOrItem?.id;
  return NON_UPGRADABLE_SEAL_IDS.has(id);
}

function selfStackingSpec(idOrItem) {
  const id = typeof idOrItem === "string" ? idOrItem : idOrItem?.id;
  return SELF_STACKING_SEAL_SPECS[id] || null;
}

function selfStackingCurrentDamage(item) {
  return Math.max(0, Math.ceil(item?.selfDamage || 0));
}

function selfStackingCurrentDamageForId(id) {
  return orderedPassiveEffectEntries(id).reduce((sum, entry) => sum + selfStackingCurrentDamage(entry.item), 0);
}

function selfStackingSealDescription(item) {
  const description = ["p100", "p102"].includes(item.id) ? ITEMS[item.id].description : item.description;
  return `${description}\nCurrent damage: ${selfStackingCurrentDamage(item)}.`;
}

function selfStackingConditionCounts(round = state.roundState) {
  if (!round) return {};
  if (!round.selfStackingConditionCounts || typeof round.selfStackingConditionCounts !== "object") {
    round.selfStackingConditionCounts = {};
  }
  Object.values(SELF_STACKING_SEAL_SPECS).forEach((spec) => {
    if (!Number.isFinite(round.selfStackingConditionCounts[spec.key])) round.selfStackingConditionCounts[spec.key] = 0;
  });
  return round.selfStackingConditionCounts;
}

function selfStackingGameConditionCounts() {
  if (!state.selfStackingGameConditionCounts || typeof state.selfStackingGameConditionCounts !== "object") {
    state.selfStackingGameConditionCounts = {};
  }
  Object.values(SELF_STACKING_SEAL_SPECS).forEach((spec) => {
    if (!Number.isFinite(state.selfStackingGameConditionCounts[spec.key])) {
      state.selfStackingGameConditionCounts[spec.key] = 0;
    }
  });
  return state.selfStackingGameConditionCounts;
}

function recordSelfStackingCondition(idOrKey) {
  const spec = SELF_STACKING_SEAL_SPECS[idOrKey] || Object.values(SELF_STACKING_SEAL_SPECS).find((entry) => entry.key === idOrKey);
  if (!spec || !state.roundState) return;
  const roundCounts = selfStackingConditionCounts();
  roundCounts[spec.key] = (roundCounts[spec.key] || 0) + 1;
  const gameCounts = selfStackingGameConditionCounts();
  gameCounts[spec.key] = (gameCounts[spec.key] || 0) + 1;
}

function increaseSelfStackingSealDamage(entry) {
  const spec = selfStackingSpec(entry?.id);
  if (!spec || !entry?.item) return 0;
  entry.item.selfDamage = selfStackingCurrentDamage(entry.item) + spec.increment;
  markPassiveEntryTriggered(entry);
  return selfStackingCurrentDamage(entry.item);
}

function triggerSelfStackingSeal(id) {
  recordSelfStackingCondition(id);
  let totalDamage = 0;
  orderedPassiveEffectEntries(id).forEach((entry) => {
    totalDamage += increaseSelfStackingSealDamage(entry);
  });
  return totalDamage;
}

function applySelfStackingMemoryOverTen(bot, beforeMemory, afterMemory) {
  if (!bot || bot.isBoss || bot.eliminated || beforeMemory > 10 || afterMemory <= 10) return;
  const damage = triggerSelfStackingSeal("p99");
  if (damage <= 0) return;
  queueEndOfRoundBotDamage(
    bot,
    damage,
    `${ITEMS.p99.name} dealt ${damage} damage to ${bot.name} for exceeding 10 MEMORY.`,
    ITEMS.p99.name
  );
}

function applySelfStackingBountySumDamage() {
  const targets = activeBots();
  if (!targets.length) return;
  // regular BOUNTY only (no BOSS BOUNTY), of every DAMNED in the slots, dead ones included
  const bountySum = state.bots.reduce((sum, bot) => sum + botRegularBounty(bot), 0);
  if (bountySum <= 40) return;
  const damage = triggerSelfStackingSeal("p100");
  if (damage <= 0) return;
  damageBots(
    targets,
    damage,
    (bot, dealt) => `${ITEMS.p100.name} dealt ${dealt} damage to ${bot.name} because total regular BOUNTY was ${bountySum}.`,
    ITEMS.p100.name
  );
}

function queueSelfStackingPentakillDamage() {
  const damage = triggerSelfStackingSeal("p101");
  if (damage <= 0) return;
  state.pendingSelfStackingPentakillDamage = Math.max(0, Math.ceil(state.pendingSelfStackingPentakillDamage || 0)) + damage;
  // remember which round queued it: the damage must wait for the NEXT end of round
  state.pendingSelfStackingPentakillRound = Math.max(0, Math.floor(state.round || 0));
  state.roundState?.roundEvents.push(`${ITEMS.p101.name} queued ${damage} end-of-round damage.`);
}

function applyPendingSelfStackingPentakillDamage() {
  const damage = Math.max(0, Math.ceil(state.pendingSelfStackingPentakillDamage || 0));
  if (damage <= 0) return;
  // the PENTAKILL round's own end of round has no living DAMNED (and is not the "next" one): keep waiting
  if (Math.floor(state.round || 0) <= Math.floor(state.pendingSelfStackingPentakillRound || 0)) return;
  const targets = activeBots();
  if (!targets.length) return;
  state.pendingSelfStackingPentakillDamage = 0;
  damageBots(
    targets,
    damage,
    (bot, dealt) => `${ITEMS.p101.name} dealt ${dealt} queued MASSACRE damage to ${bot.name}.`,
    ITEMS.p101.name
  );
}

function applySelfStackingRevealedDeath(bot) {
  if (!bot?.revealedByPassive) return;
  // once per reveal stack (Seal of Pyros)
  for (let stack = 0; stack < revealMultiplicity(bot); stack += 1) {
    const damage = triggerSelfStackingSeal("p102");
    if (damage <= 0) continue;
    const targets = adjacentLivingBots(bot);
    if (!targets.length) continue;
    queueEndOfRoundBotDamages(
      targets,
      damage,
      (target, queued) => `${ITEMS.p102.name} dealt ${queued} damage to ${target.name} from ${bot.name}'s revealed death.`,
      ITEMS.p102.name
    );
  }
}

function applySelfStackingStubbornDeath(bot) {
  const stubbornParts = personalityCount(bot, "Stubborn");
  if (!stubbornParts) return;
  const damage = triggerSelfStackingSeal("p109") * stubbornParts;
  if (damage <= 0) return;
  const targets = activeBots().filter((target) => !hasPersonality(target, "Stubborn"));
  if (!targets.length) return;
  queueEndOfRoundBotDamages(
    targets,
    damage,
    (target, queued) => `${ITEMS.p109.name} dealt ${queued} damage to ${target.name} from ${bot.name}'s ARIES death.`,
    ITEMS.p109.name
  );
}

function recordArtifactUseForSelfStacking() {
  const before = Math.max(0, Math.floor(state.totalArtifactsUsed || 0));
  const after = before + 1;
  state.totalArtifactsUsed = after;
  const thresholds = Math.floor(after / ANAEL_ARTIFACT_STEP) - Math.floor(before / ANAEL_ARTIFACT_STEP);
  for (let count = 0; count < thresholds; count += 1) {
    triggerSelfStackingSeal("p103");
  }
  const damage = selfStackingCurrentDamageForId("p103");
  if (damage <= 0) return;
  const targets = activeBots();
  if (!targets.length) return;
  queueEndOfRoundBotDamages(
    targets,
    damage,
    (bot, queued) => `${ITEMS.p103.name} dealt ${queued} damage to ${bot.name} from ARTIFACT use.`,
    ITEMS.p103.name
  );
}

function devSealChanceText(idOrItem) {
  return `${Math.round(devSealChance(idOrItem) * 100)}%`;
}

function activeSellValue(item) {
  if (!item) return 0;
  if (Number.isFinite(item.sellValueOverride)) return Math.max(0, Math.ceil(item.sellValueOverride));
  return Math.floor((item.price || 0) / 2);
}

function addLog(message) {
  state.log.unshift(normalizeGameText(message));
  state.log = state.log.slice(0, 5);
}

function showInvalidGuessPopup() {
  // iPhone: the system alert stops the whole game until it closes, so show it in the game instead
  if (NATIVE_IOS_APP) {
    showInvalidGuessToast();
    return;
  }
  if (typeof window !== "undefined" && typeof window.alert === "function") {
    window.alert("Invalid");
  } else {
    addLog("Invalid");
  }
}

// "Invalid" over the table: lives outside #app (renders never touch it) and never blocks play
function showInvalidGuessToast() {
  document.querySelector(".invalid-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "invalid-toast";
  toast.setAttribute("role", "alert");
  toast.textContent = "Invalid";
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add("leaving"), 900);
  setTimeout(() => toast.remove(), 1300);
}

function addRoundEvent(message) {
  if (state.roundState) state.roundState.roundEvents.push(normalizeGameText(message));
}

function sourceLabelFromReason(reason, fallback) {
  const text = String(reason || "").trim();
  if (!text) return fallback || "";
  const knownSources = [
    ["FINAL CRITICAL", "Final CRITICAL"],
    ["CRITICAL", "CRITICAL"],
    ["Sacrificial Dagger", "Sacrificial Dagger"],
    ["Engraved Skull", "Engraved Skull"],
    ["Spirit Board", "Spirit Board"],
    ["Black Candle", "Spirit Board"], // its old name, in older saves
    ["Ceremonial Altar", "Ceremonial Altar"],
    ["Demonic Idol", "Demonic Idol"],
    ["Goat Head", "Goat Head"],
    ["Inverted Cross", "Inverted Cross"],
    ["Funeral Coin", "Funeral Coin"],
    ["Vial of Blood", "Vial of Blood"],
    ["Dark Talisman", "Dark Talisman"],
    ["Corrupted Crystal", "Corrupted Crystal"],
    ["Voodoo Doll", "Voodoo Doll"],
    ["Cursed Chalice", "Cursed Chalice"],
    ["Satanic Bible", "Satanic Bible"],
    ["Mummified Lamb", "Mummified Lamb"],
    ["Spirit Board", "Spirit Board"],
    ["The Magical Sword of Solomon", "The Magical Sword of Solomon"],
    ["Demon Bowl", "Demon Bowl"],
    ["The Black-Hilted Knife", "The Black-Hilted Knife"],
    ["Target damage", "Target difference"],
    ["target damage", "Target difference"],
    ["Seal of Leraje", "Seal of Leraje"],
    ["Seal of Paimon", "Seal of Paimon"],
    ["Seal of Haagenti", "Seal of Haagenti"],
    ["Seal of Amdusias", "Seal of Amdusias"],
    ["Seal of Zagan", "Seal of Zagan"],
    ["Seal of Furfur", "Seal of Furfur"],
    ["Seal of Furfur", "Seal of Furfur"],
    ["Seal of Andrealphus", "Seal of Andrealphus"],
    ["The Brazen Vessel of Solomon", "The Brazen Vessel of Solomon"],
    ["Seal of Murmur", "Seal of Murmur"],
    ["Seal of Foras", "Seal of Foras"],
    ["Seal of Marchosias", "Seal of Marchosias"],
    ["Seal of Gremory", "Seal of Gremory"],
    ["Seal of Forneus", "Seal of Forneus"],
    ["Seal of Cimejes", "Seal of Cimejes"],
    ["Seal of Asmoday", "Seal of Asmoday"],
    ["Seal of Malphas", "Seal of Malphas"],
    ["Seal of Astaroth", "Seal of Astaroth"],
    ["Seal of Purson", "Seal of Purson"],
    ["Seal of Focalor", "Seal of Focalor"],
    ["Seal of Bifrons", "Seal of Bifrons"],
    ["Seal of Stolas", "Seal of Stolas"],
    ["Grandier's Pact", "Grandier's Pact"],
    ["Seal of Haures", "Seal of Haures"],
    ["Seal of Vassago", "Seal of Vassago"],
    ["Amulet of Pazuzu", "Amulet of Pazuzu"],
    ["Seal of Alloces", "Seal of Alloces"],
    ["Seal of Shax", "Seal of Shax"],
    ["Seal of Belial", "Seal of Belial"],
    ["Seal of Agares", "Seal of Agares"],
    ["Seal of Phenex", "Seal of Phenex"],
    ["Seal of Marax", "Seal of Marax"],
    ["Seal of Decarabia", "Seal of Decarabia"],
    ["Seal of Belial", "Seal of Belial"],
    ["Seal of Dantalion", "Seal of Dantalion"],
    ["Seal of Sabnock", "Seal of Sabnock"],
    ["Seal of Bune", "Seal of Bune"],
    ["Seal of Sitri", "Seal of Sitri"],
    ["Seal of Halphas", "Seal of Halphas"],
    ["Seal of Balam", "Seal of Balam"],
    ["Seal of Marbas", "Seal of Marbas"],
    ["Seal of Buer", "Seal of Buer"],
    ["Seal of Bathin", "Seal of Bathin"],
    ["Seal of Botis", "Seal of Botis"],
    ["Seal of Gusion", "Seal of Gusion"],
    ["Seal of Raum", "Seal of Raum"],
    ["Seal of Ronove", "Seal of Ronove"],
    ["Seal of Andromalius", "Seal of Andromalius"],
    ["Seal of Botis", "Seal of Botis"],
    ["Seal of Gaap", "Seal of Gaap"],
    ["Seal of Vepar", "Seal of Vepar"],
    ["Seal of Beleth", "Seal of Beleth"],
    ["Seal of Vual", "Seal of Vual"],
    ["Seal of Vine", "Seal of Vine"],
    ["Seal of Naberius", "Seal of Naberius"],
    ["Seal of Aim", "Seal of Aim"],
    ["Seal of Caim", "Seal of Caim"],
    ["Seal of Vapula", "Seal of Vapula"],
    ["Seal of Eligos", "Seal of Eligos"],
    ["Seal of Amy", "Seal of Amy"],
    ["Seal of Ipos", "Seal of Ipos"],
    ["Seal of Zepar", "Seal of Zepar"],
    ["Seal of Sallos", "Seal of Sallos"],
    ["Seal of Furcas", "Seal of Furcas"],
    ["Seal of the White Horse", "Seal of the White Horse"],
    ["Seal of the Red Horse", "Seal of the Red Horse"],
    ["Seal of the Black Horse", "Seal of the Black Horse"],
    ["Seal of the Pale Horse", "Seal of the Pale Horse"],
    ["Seal of the Souls of Martyrs", "Seal of the Souls of Martyrs"],
    ["Seal of Creation Uncreated", "Seal of Creation Uncreated"],
    ["Seal of Silence in Heaven", "Seal of Silence in Heaven"],
    ["Seal of Dantre", "Seal of Dantre"],
    ["Seal of Zilon", "Seal of Zilon"],
    ["Seal of Serafeim", "Seal of Serafeim"],
    ["Seal of Pyros", "Seal of Pyros"],
    ["Seal of Padma", "Seal of Padma"],
    ["Seal of Threon", "Seal of Threon"],
    ["Seal of Petros-Pavlos", "Seal of Petros-Pavlos"],
    ["Seal of Bathin", "Seal of Bathin"],
    ["The White-Hilted Knife", "The White-Hilted Knife"],
    ["The Philosopher's Stone", "The Philosopher's Stone"],
    ["The Necklace of Harmonia", "The Necklace of Harmonia"],
    ["Dantre", "Dantre"],
    ["Seal of Botis", "Seal of Botis"]
  ];
  const match = knownSources.find(([needle]) => text.includes(needle));
  if (match) return match[1];
  return (
    text
      .replace(/\s+dealt\s+\d+.*$/i, "")
      .replace(/\s+took\s+\d+.*$/i, "")
      .replace(/\s+healed\s+.*$/i, "")
      .replace(/\s+restored\s+.*$/i, "")
      .replace(/[.!]$/g, "")
      .trim() || fallback || "Unknown"
  );
}

function mergeSourceEntries(sources) {
  const merged = new Map();
  (sources || []).forEach((entry) => {
    const amount = Math.max(0, Math.ceil(entry.amount || 0));
    if (amount <= 0) return;
    const source = entry.source || "Unknown";
    const kind = entry.kind || "";
    const key = `${kind}\u0000${source}`;
    const previous = merged.get(key) || { source, kind, amount: 0 };
    previous.amount += amount;
    merged.set(key, previous);
  });
  return Array.from(merged.values());
}

function mergeSignedSourceEntries(sources) {
  const merged = new Map();
  (sources || []).forEach((entry) => {
    const raw = Number(entry.amount || 0);
    if (!Number.isFinite(raw) || raw === 0) return;
    const amount = raw > 0 ? Math.ceil(raw) : -Math.ceil(Math.abs(raw));
    const source = entry.source || "Unknown";
    merged.set(source, (merged.get(source) || 0) + amount);
  });
  return Array.from(merged, ([source, amount]) => ({ source, amount })).filter((entry) => entry.amount !== 0);
}

function sourceTooltip(sources, kind = "damage") {
  if (kind === "signed-credits") {
    return mergeSignedSourceEntries(sources)
      .map((entry) => `${entry.amount > 0 ? "+" : "-"}${Math.abs(entry.amount)} SIN from ${entry.source}`)
      .join("\n");
  }
  if (kind === "damage") {
    const damageEntries = mergeSourceEntries((sources || []).filter((entry) => !entry.kind || entry.kind === "damage"));
    const flatBonusEntries = mergeSourceEntries((sources || []).filter((entry) => entry.kind === "flat-bonus"));
    const multiplierBonusEntries = mergeSourceEntries((sources || []).filter((entry) => entry.kind === "multiplier-bonus"));
    const bonusEntries = mergeSourceEntries((sources || []).filter((entry) => entry.kind === "bonus"));
    const savedEntries = mergeSourceEntries((sources || []).filter((entry) => entry.kind === "saved"));
    return [
      ...damageEntries.map((entry) => `-${entry.amount} SOUL from ${entry.source}`),
      ...flatBonusEntries.map((entry) => `-${entry.amount} SOUL from ${entry.source} (flat bonus)`),
      ...multiplierBonusEntries.map((entry) => `-${entry.amount} SOUL from ${entry.source} (multiplier)`),
      ...bonusEntries.map((entry) => `-${entry.amount} SOUL from ${entry.source} (bonus)`),
      ...savedEntries.map((entry) => `+${entry.amount} SOUL saved from ${entry.source}`)
    ].join("\n");
  }
  const sign = kind === "damage" ? "-" : "+";
  const unit = kind === "credits" ? "SIN" : kind === "memory" ? "memory" : "SOUL";
  return mergeSourceEntries(sources)
    .map((entry) => `${sign}${entry.amount} ${unit} from ${entry.source}`)
    .join("\n");
}

function sealIdFromStatSource(source) {
  const sourceText = String(source || "").trim();
  if (!sourceText) return "";
  const id =
    PASSIVE_IDS.find((candidate) => {
      if (REMOVED_PASSIVE_IDS.has(candidate)) return false;
      const name = ITEMS[candidate]?.name;
      return name && (sourceText === name || sourceText.startsWith(`${name} `));
    }) || "";
  // what Seal of Amy does as a SEAL you do not own is Amy's work (stats, discovery, its animation step)
  if (id && typeof amyContributionFor === "function" && !directPassiveStack(id) && amyContributionFor(id)) return AMY_SEAL_ID;
  return id;
}

function sealStatsFor(id) {
  if (!id) return null;
  state.sealStats = state.sealStats || {};
  const stats = state.sealStats[id] || {
    damage: 0,
    healing: 0,
    credits: 0,
    saved: 0,
    memory: 0,
    bounty: 0,
    bountyRemoved: 0,
    personality: 0,
    poisonDamage: 0,
    triggers: 0
  };
  state.sealStats[id] = stats;
  return stats;
}

function recordSealStat(id, kind, amount) {
  const value = Math.max(0, Math.ceil(amount));
  if (!PASSIVE_IDS.includes(id) || value <= 0) return;
  // a SEAL that did damage / healed / paid SIN has been seen working: discovered
  collectionDiscover(id);
  const stats = sealStatsFor(id);
  if (!stats) return;
  stats[kind] = (stats[kind] || 0) + value;
  if (kind === "damage") recordRunSealDamage(id, value);
  collectionNoteSealStat(id, kind, value, stats[kind]);
}

function recordSealTrigger(id) {
  if (!PASSIVE_IDS.includes(id)) return;
  collectionDiscover(id);
  const stats = sealStatsFor(id);
  if (!stats) return;
  stats.triggers = (stats.triggers || 0) + 1;
  collectionNoteSealTrigger(id);
}

function recordSealStatFromSource(kind, amount, source) {
  const id = sealIdFromStatSource(source);
  recordSealStat(id, kind, amount);
}

function sealContributionParts(stats, { includeTriggers = false } = {}) {
  const parts = [];
  if (!stats) return parts;
  if (stats.damage > 0) parts.push(`${stats.damage} damage dealt`);
  if (stats.poisonDamage > 0) parts.push(`${stats.poisonDamage} POISON damage dealt`);
  if (stats.healing > 0) parts.push(`${stats.healing} healing done`);
  if (stats.saved > 0) parts.push(`${stats.saved} damage negated`);
  if (stats.credits > 0) parts.push(`${stats.credits} SIN gained`);
  if (stats.memory > 0) parts.push(`${stats.memory} MEMORY added`);
  if (stats.bounty > 0) parts.push(`${stats.bounty} BOUNTY added`);
  if (stats.bountyRemoved > 0) parts.push(`${stats.bountyRemoved} BOUNTY removed`);
  if (stats.personality > 0) parts.push(`${stats.personality} personalit${stats.personality === 1 ? "y" : "ies"} changed`);
  if (includeTriggers && stats.triggers > 0) parts.push(`${stats.triggers} trigger${stats.triggers === 1 ? "" : "s"}`);
  return parts;
}

function sealContributionSummary(item) {
  const stats = state.sealStats?.[item?.id];
  if (!stats) return "";
  const parts = sealContributionParts(stats);
  if (!parts.length && stats.triggers > 0) parts.push(`${stats.triggers} trigger${stats.triggers === 1 ? "" : "s"}`);
  return parts.length ? `Total: ${parts.join(" / ")}` : "";
}

function sealContributionDetails(item) {
  const stats = state.sealStats?.[item?.id];
  const parts = sealContributionParts(stats, { includeTriggers: true });
  if (item?.id === "p111" && item.lastSatanDivisor && item.lastSatanMaxDivisor) {
    parts.push(`last divisor ${item.lastSatanDivisor}`);
    parts.push(`last Satan damage ${item.lastSatanDamage || 0}`);
  }
  if (!parts.length) return "This run:\nNo tracked effect yet.";
  return `This run:\n${parts.map((part) => `- ${part}`).join("\n")}`;
}

