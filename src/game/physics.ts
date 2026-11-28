import type { CollectionEvent, MineItem, UpgradeState } from '../types';
import { sounds } from '../utils/audio';
import { MINERAL_BY_TYPE } from '../gameData';
import { COMBO_MULTIPLIERS, UPGRADE_BALANCE } from '../balance';
import { addEffect, createExplosionParticles, createSparks, updateEffects } from './effects';
import { getRareTier, RARITY_COLORS } from './rarity';
import { hookRange, traceHook } from './targeting';
import type { GameState } from './state';
import { goldRushActive, resonanceWave, updateCave } from './cave';

export interface PhysicsEvents {
  addDynamite: () => void;
  changeTime: (seconds: number) => void;
  showMysteryAlert: (message: string, milliseconds: number) => void;
  setCombo: (combo: number) => void;
  setScore: (score: number) => void;
  onCollection: (event: CollectionEvent) => void;
}

export function launchHook(g: GameState) {
  if (g.hookState === 'swinging') {
    g.hookState = 'shooting';
    g.minerState = 'throwing';
    g.minerAnimTimer = 10;
    sounds.playClawOpen();
    sounds.playWhoosh();
  }
}

export function hasBlastTarget(g: GameState): boolean {
  return g.hookState === 'reeling' && g.attachedItem !== null && !g.dynamiteThrown;
}

export function throwDynamite(g: GameState, dynamiteCount: number, onDecreaseDynamite: () => void) {
  if (dynamiteCount > 0 && hasBlastTarget(g)) {
    g.dynamiteThrown = true;
    g.dynamiteProgress = 0;
    g.dynamiteTarget = g.attachedItem;
    onDecreaseDynamite();
    sounds.playTick();
  }
}

export function updatePhysics(g: GameState, upgrades: UpgradeState, events: PhysicsEvents, level: number, levelStarted = true) {
  g.frame++;
  g.screenShake = Math.max(0, g.screenShake - 0.5);
  g.payoutFlash = Math.max(0, g.payoutFlash - 1);
  if (levelStarted) updateCave(g, level, upgrades);
  if (g.hitStopFrames > 0) {
    g.hitStopFrames--;
    return;
  }

  if (g.minerAnimTimer > 0) {
    g.minerAnimTimer--;
  } else if (g.minerState === 'cheering' || g.minerState === 'crying' || g.minerState === 'throwing') {
    g.minerState = 'idle';
  }

  if (g.minerState === 'reeling_heavy') {
    g.sweatTimer += 0.05;
    if (g.frame % 10 === 0) {
      const side = g.frame % 20 === 0 ? -1 : 1;
      addEffect(g, { id: `sweat-${g.frame}`, x: g.minerX + side * 15, y: g.minerY - 49, type: 'spark', color: '#9fe6fc', life: 1, maxLife: 18, vx: side * 0.85, vy: 0.72 });
      addEffect(g, { id: `strain-${g.frame}`, x: g.minerX - side * 15, y: g.minerY + 9, type: 'smoke', color: '#e4aa63', life: 0.65, maxLife: 18, vx: -side * 0.4, vy: -0.27 });
    }
  }

  g.items.forEach((item) => {
    if (item.isCollected || item.isBlownUp) return;

    if (item.type === 'pig' && item.vx !== undefined) {
      item.motionPhase = (item.motionPhase ?? 0) + 0.16;
      const distanceToHook = Math.hypot(item.x - g.hookX, item.y - g.hookY);
      if (g.hookState === 'shooting' && distanceToHook < 105) item.alertTimer = 42;
      item.alertTimer = Math.max(0, (item.alertTimer ?? 0) - 1);
      const baseSpeed = Math.abs(item.vy ?? item.vx);
      const speed = baseSpeed * ((item.alertTimer ?? 0) > 0 ? 1.55 : 1) / (1 + (g.perks.hunter ?? 0) * 0.3);
      item.x += Math.sign(item.vx || 1) * speed;
      item.y = (item.baseY ?? item.y) + Math.sin(item.motionPhase) * 2.2;
    } else if (item.vx !== undefined) {
      item.x += item.vx;
    }

    if (item.vx !== undefined && item.minX !== undefined && item.x < item.minX) {
      item.x = item.minX;
      item.vx = Math.abs(item.vx);
    }
    if (item.vx !== undefined && item.maxX !== undefined && item.x > item.maxX) {
      item.x = item.maxX;
      item.vx = -Math.abs(item.vx);
    }
  });

  g.items.forEach((item) => {
    if (item.type !== 'dynamite_barrel' || item.isBlownUp || item.fuseTime === undefined) return;
    item.fuseTime -= 1;
    item.pulseTime = (item.pulseTime ?? 0) + 0.28;
    if (item.fuseTime > 0 && item.fuseTime % 12 === 0) sounds.playTick();
    if (item.fuseTime <= 0) triggerTNTExplosion(g, item, events);
  });

  updateEffects(g);

  g.items.forEach((item) => {
    if (['alien_artifact', 'bag', 'skull'].includes(item.type) && !item.isCollected && !item.isBlownUp) {
      if (!item.pulseTime) item.pulseTime = 0;
      item.pulseTime += 0.04;
      if (item.type === 'alien_artifact') item.value = Math.floor(1200 + Math.sin(item.pulseTime) * 350);
    }
  });

  if (g.hookState === 'swinging') {
    g.minerState = 'idle';

    const energyBonus = 1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel;
    const currentSwingSpeed = g.swingSpeed * energyBonus;

    g.hookAngle += g.swingDir * currentSwingSpeed;

    if (g.hookAngle > Math.PI * 0.42) {
      g.hookAngle = Math.PI * 0.42;
      g.swingDir = -1;
    } else if (g.hookAngle < -Math.PI * 0.42) {
      g.hookAngle = -Math.PI * 0.42;
      g.swingDir = 1;
    }

    g.hookX = g.minerX + Math.sin(g.hookAngle) * g.hookLength;
    g.hookY = g.minerY + Math.cos(g.hookAngle) * g.hookLength;

  } else if (g.hookState === 'shooting') {
    const launchSpeed = 5.5 * (1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel);
    const dx = Math.sin(g.hookAngle);
    const dy = Math.cos(g.hookAngle);
    const limit = hookRange(g, dx, dy);
    const previousLength = g.hookLength;
    g.hookLength = Math.min(previousLength + launchSpeed, limit);
    g.hookX = g.minerX + dx * g.hookLength;
    g.hookY = g.minerY + dy * g.hookLength;

    if (g.hookLength >= limit) {
      g.hookState = 'reeling';
      g.minerState = 'reeling_empty';
    }

    const target = traceHook(g, dx, dy, previousLength, g.hookLength);
    if (target && 'threat' in target) {
      const { threat, x, y } = target;
      g.hookState = 'reeling';
      g.minerState = 'reeling_empty';
      if (threat.kind === 'bat') {
        sounds.playBatKnockback();
        g.screenShake = Math.max(g.screenShake, 4);
        createSparks(g, g.hookX, g.hookY, '#ceadfc', 9);
      } else if (threat.kind === 'gas') {
        threat.active = false;
        sounds.playGasIgnite();
        blastArea(g, x, y, 80, 8);
      } else {
        threat.flash = 32;
        threat.hits++;
        if (threat.hits < 3) sounds.playBossHit();
        else sounds.playBossDefeat();
        g.hitStopFrames = 4;
        g.screenShake = Math.max(g.screenShake, 6);
        createSparks(g, x, y, '#ffca65', 24);
        const { radius, weight, color } = MINERAL_BY_TYPE.gold_medium;
        g.attachedItem = { id: `boss-chunk-${threat.hits}`, type: 'gold_medium', x, y, radius, weight, color, value: 350, isCollected: true, isBlownUp: false };
        g.attachedItem.excludeFromFinds = true;
        g.minerState = 'reeling_light';
        if (threat.hits >= 3) {
          threat.active = false;
          const bonus = Math.max(1500, Math.round(g.levelGoal * 0.25));
          g.bossBonus = bonus;
          payDirect(g, events, x, y, `ЖИЛА РАСКОЛОТА · +$${bonus}`, bonus);
        }
      }
    } else if (target) {
      const { item } = target;
      sounds.playClawClose();
      g.hookState = 'reeling';
      if (item.type === 'dynamite_barrel') {
        item.fuseTime = 42;
        item.pulseTime = 0;
        sounds.playTick();
        addEffect(g, {
          id: Math.random().toString(),
          x: item.x,
          y: item.y - item.radius - 12,
          type: 'score',
          color: '#ffca62',
          life: 1,
          maxLife: 40,
          vx: 0,
          vy: -0.35,
          text: 'ФИТИЛЬ!',
          fontSize: 13,
        });
        g.minerState = 'crying';
        g.minerAnimTimer = 40;
      } else {
        g.attachedItem = item;
        item.isCollected = true;
        g.extraItem = findExtraItem(g, item);
        if (g.extraItem) g.extraItem.isCollected = true;
        g.minerState = item.weight > 4.5 ? 'reeling_heavy' : 'reeling_light';
        g.hitStopFrames = 4;
        g.screenShake = Math.max(g.screenShake, Math.min(7, 2.6 + item.weight * 0.64));
        const rarity = getRareTier(item);
        const sparkColor = rarity ? RARITY_COLORS[rarity] : item.type.includes('gold') ? '#f5b45e' : '#af9d89';
        createSparks(g, g.hookX, g.hookY, sparkColor, 12);
      }
    }

  } else if (g.hookState === 'reeling') {
    let reelSpeed = 6.0;

    if (g.attachedItem) {
      const baseItemSpeed = 8.0 / (itemWeight(g, g.attachedItem) + (g.extraItem ? itemWeight(g, g.extraItem) * 0.5 : 0));

      let strengthMultiplier = 1 + upgrades.strengthPotion * UPGRADE_BALANCE.strengthPotion.effectPerLevel;

      if (g.tempStrengthPulls > 0) {
        strengthMultiplier += 0.8;
      }

      reelSpeed = baseItemSpeed * strengthMultiplier;

      if (MINERAL_BY_TYPE[g.attachedItem.type].category === 'metal' && upgrades.metalDetector > 0) {
        reelSpeed *= 1 + UPGRADE_BALANCE.metalDetector.effectPerLevel;
      }

      reelSpeed = Math.max(0.75, reelSpeed);

    } else {
      reelSpeed = 6.0 * (1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel);
    }

    reelSpeed *= 1 + (g.perks.fast_winch ?? 0) * 0.15;
    if (g.dynamiteThrown) reelSpeed = 0;
    g.drumAngle += reelSpeed * 0.053;
    g.hookLength -= reelSpeed;

    if (g.attachedItem && g.attachedItem.weight > 3 && Math.floor(g.hookLength) % 22 === 0) {
      sounds.playTick();
    }

    if (g.hookLength <= g.minHookLength) {
      g.hookLength = g.minHookLength;
      g.hookState = 'swinging';

      if (g.attachedItem) {
        if (g.tempStrengthPulls > 0 && (g.attachedItem.type !== 'bag' || (g.extraItem && g.extraItem.type !== 'bag'))) {
          g.tempStrengthPulls -= 1;
        }
        collectItem(g, g.attachedItem, upgrades, events);
        g.attachedItem = null;
        if (g.extraItem) {
          collectItem(g, g.extraItem, upgrades, events);
          g.extraItem = null;
        }
      } else {
        g.minerState = 'idle';
      }
    }

    g.hookX = g.minerX + Math.sin(g.hookAngle) * g.hookLength;
    g.hookY = g.minerY + Math.cos(g.hookAngle) * g.hookLength;
  }

  if (g.dynamiteThrown && g.dynamiteTarget) {
    g.dynamiteProgress += 0.07;

    const dynX = g.minerX + (g.hookX - g.minerX) * g.dynamiteProgress;
    const dynY = g.minerY + (g.hookY - g.minerY) * g.dynamiteProgress;
    addEffect(g, {
      id: Math.random().toString(),
      x: dynX,
      y: dynY,
      type: 'smoke',
      color: '#64748b',
      life: 1.0,
      maxLife: 20,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -0.5,
    });

    if (g.dynamiteProgress >= 1.0) {
      g.dynamiteThrown = false;
      sounds.playExplosion();

      g.dynamiteTarget.isBlownUp = true;
      if (g.attachedItem?.id === g.dynamiteTarget.id) g.attachedItem = null;
      if (g.extraItem) {
        g.extraItem.isBlownUp = true;
        g.extraItem = null;
      }
      g.dynamiteTarget = null;
      g.hookState = 'reeling';
      g.minerState = 'crying';
      g.minerAnimTimer = 25;

      g.screenShake = 6;

      createExplosionParticles(g, g.hookX, g.hookY);

      addEffect(g, {
        id: Math.random().toString(),
        x: g.hookX,
        y: g.hookY - 15,
        type: 'score',
        color: '#ef4444',
        life: 1.0,
        maxLife: 40,
        vx: 0,
        vy: -0.8,
        text: 'ВЗОРВАНО!',
        fontSize: 14
      });
    }
  }
}

function itemWeight(g: GameState, item: MineItem) {
  return item.type.startsWith('stone_') ? item.weight * (1 + (g.perks.greed ?? 0) * 0.15) : item.weight;
}

function findExtraItem(g: GameState, main: MineItem) {
  const rank = g.perks.double_hook ?? 0;
  if (!rank || Math.random() >= 1 - 0.85 ** rank) return null;
  let nearest: MineItem | null = null;
  let nearestDistance = 82;
  for (const item of g.items) {
    if (item.isCollected || item.isBlownUp || item.type === 'dynamite_barrel' || item.fallTarget !== undefined) continue;
    const distance = Math.hypot(item.x - main.x, item.y - main.y);
    if (distance >= nearestDistance) continue;
    nearest = item;
    nearestDistance = distance;
  }
  return nearest;
}

function blastArea(g: GameState, x: number, y: number, radius: number, shake: number) {
  g.screenShake = Math.max(g.screenShake, shake);
  createExplosionParticles(g, x, y);

  g.items.forEach((item) => {
    if (item.isCollected || item.isBlownUp) return;

    if (Math.hypot(item.x - x, item.y - y) < radius) {
      if (item.type === 'dynamite_barrel') {
        item.fuseTime = Math.min(item.fuseTime ?? 10, 10);
      } else {
        item.isBlownUp = true;
      }
      createSparks(g, item.x, item.y, '#78716c', 6);
    }
  });
}

function triggerTNTExplosion(g: GameState, barrel: MineItem, events: PhysicsEvents) {
  barrel.isBlownUp = true;
  sounds.playExplosion();
  blastArea(g, barrel.x, barrel.y, 125, 12);
  const cash = (g.perks.demolition ?? 0) * 100;
  payDirect(g, events, barrel.x, barrel.y, cash ? `БАБАХ! +$${cash}` : 'БАБАХ!', cash);
}

function payDirect(g: GameState, events: PhysicsEvents, x: number, y: number, text: string, cash: number) {
  if (cash) {
    g.moneyEarnedThisLevel += cash;
    events.setScore(g.moneyEarnedThisLevel);
    events.onCollection({ value: cash });
  }
  addEffect(g, {
    id: Math.random().toString(),
    x,
    y: y - 20,
    type: 'score',
    color: '#f97316',
    life: 1.0,
    maxLife: 50,
    vx: 0,
    vy: -1.0,
    text,
    fontSize: 18
  });
}

function collectItem(g: GameState, item: MineItem, upgrades: UpgradeState, events: PhysicsEvents) {
  const definition = MINERAL_BY_TYPE[item.type];
  let isValuable = definition.category !== 'obstacle';
  const isTrash = definition.category === 'obstacle' && item.type !== 'dynamite_barrel';
  let scoreEarned = item.value;
  let mysteryMsg = '';
  const luckyBag = g.perks.lucky_bag ?? 0;
  const steelNerves = g.perks.steel_nerves ?? 0;
  const hunter = g.perks.hunter ?? 0;

  if (item.type === 'bag') {
    sounds.playMystery();
    let roll = Math.random() * (luckyBag ? 0.95 : 1);
    const clover = upgrades.luckyClover;
    if (roll >= 0.95 && clover > 0 && Math.random() < clover / 3) roll = Math.random() * 0.95;

    if (roll < 0.35) {
      const baseCash = 100 + Math.floor(Math.random() * 121);
      scoreEarned = baseCash * (1 + clover * 0.12 + Math.max(0, luckyBag - 1) * 0.25);
      mysteryMsg = `Кошель с монетами · +$${Math.floor(scoreEarned)}`;
      createSparks(g, g.minerX, g.minerY - 30, '#f6c85f', 18);
    } else if (roll < 0.6) {
      events.addDynamite();
      scoreEarned = 40;
      mysteryMsg = 'Припас артели · +1 динамит';
      createSparks(g, g.minerX, g.minerY - 30, '#ef4444', 15);
    } else if (roll < 0.8) {
      g.tempStrengthPulls = 2;
      scoreEarned = 80;
      mysteryMsg = 'Усиленная тяга · следующие 2 подъёма';
      createSparks(g, g.minerX, g.minerY - 30, '#eab308', 20);
    } else if (roll < 0.95) {
      events.changeTime(8);
      scoreEarned = 70;
      mysteryMsg = 'Запасной хронометр · +8 секунд';
      createSparks(g, g.minerX, g.minerY - 30, '#a855f7', 15);
    } else {
      scoreEarned = 0;
      isValuable = false;
      mysteryMsg = 'Старая пыль… котомка оказалась пустой';
      createSparks(g, g.minerX, g.minerY - 30, '#8b7d95', 8);
    }
    events.showMysteryAlert(mysteryMsg, 3000);
  } else if (item.type === 'bone') {
    sounds.playStone();
    const coinChance = 0.12 + upgrades.luckyClover * 0.02;
    if (Math.random() < coinChance) {
      scoreEarned = 110;
      events.showMysteryAlert('Между костями · старая монета +$110', 2600);
      createSparks(g, g.minerX, g.minerY - 18, '#e9bd63', 12);
    }
  } else if (item.type === 'skull') {
    sounds.playStone();
    const penalty = 3 - Math.max(0, steelNerves - 1);
    if (penalty) events.changeTime(-penalty);
    const relicChance = 0.16 + upgrades.luckyClover * 0.02;
    if (Math.random() < relicChance) scoreEarned = 210;
    const warning = penalty ? `Проклятие −${penalty}с` : 'Проклятие нейтрализовано';
    events.showMysteryAlert(scoreEarned > item.value ? `${warning} · монета в глазнице +$210` : warning, 2800);
    createSparks(g, g.minerX, g.minerY - 20, '#d96355', 16);
  } else if (item.type === 'pig') {
    sounds.playGold();
    scoreEarned *= 1 + hunter;
    mysteryMsg = item.variant === 'gem'
      ? `Поймана свинка с самоцветом · +$${scoreEarned}`
      : `Поймана шахтная свинка · +$${scoreEarned}`;
    events.showMysteryAlert(mysteryMsg, 2400);
    createSparks(g, g.minerX, g.minerY - 18, item.variant === 'gem' ? '#78dff2' : '#f2a2ad', 16);
  } else {
    if (definition.category === 'gem') {
      sounds.playDiamond();
    } else if (definition.category !== 'obstacle') {
      sounds.playGold();
    } else {
      sounds.playStone();
    }
  }

  let multiplier = 1.0;
  const chain = g.perks.chain ?? 0;
  if (item.type.startsWith('gold_')) scoreEarned *= 1 + (g.perks.greed ?? 0) * 0.2;
  if (definition.category === 'gem') {
    scoreEarned *= 1 + (g.perks.jeweler ?? 0) * 0.3;
    if (g.caveEvent === 'resonance') scoreEarned *= 0.75 + resonanceWave(g);
  }
  if (definition.category === 'relic' || definition.category === 'fossil') scoreEarned *= 1 + (g.perks.archaeologist ?? 0) * 0.4;
  if (goldRushActive(g)) scoreEarned *= 2;
  if (isValuable) {
    g.valuableStreak += 1;
    g.currentCombo = Math.min(chain ? 7 : 5, g.valuableStreak);
    g.maxComboThisLevel = Math.max(g.maxComboThisLevel, g.currentCombo);
    multiplier = COMBO_MULTIPLIERS[g.currentCombo] + (g.currentCombo >= 6 ? Math.max(0, chain - 1) * 0.15 : 0);
    events.setCombo(g.currentCombo);
  } else if (isTrash && !steelNerves) {
    g.valuableStreak = 0;
    g.currentCombo = 1;
    events.setCombo(1);
    addEffect(g, {
      id: Math.random().toString(),
      x: g.minerX,
      y: g.minerY - 40,
      type: 'score',
      color: '#94a3b8',
      life: 1.0,
      maxLife: 45,
      vx: 0,
      vy: -0.6,
      text: item.type === 'skull' ? 'ПРОКЛЯТИЕ · СЕРИЯ СБРОШЕНА' : 'Серия сброшена',
      fontSize: 12
    });
  }

  const finalVal = Math.floor(scoreEarned * multiplier);
  g.moneyEarnedThisLevel += finalVal;
  const rarity = getRareTier(item);
  const rare = rarity !== null;
  events.setScore(g.moneyEarnedThisLevel);
  if (item.excludeFromFinds) {
    events.onCollection({ value: finalVal, combo: g.currentCombo });
  } else {
    g.itemsCollected += 1;
    if (rare) g.rareCollected += 1;
    events.onCollection({ type: item.type, value: finalVal, rare, combo: g.currentCombo });
  }

  let floatingText = finalVal > 0 ? `+$${finalVal}` : 'ПУСТО';
  let textColor = '#4ade80';

  if (multiplier > 1.0) {
    floatingText += ` (КОМБО x${g.currentCombo}!)`;
    textColor = g.currentCombo >= 5 ? '#f97316' : '#eab308';
  }

  addEffect(g, {
    id: Math.random().toString(),
    x: g.minerX,
    y: g.minerY - 30,
    type: 'score',
    color: textColor,
    life: 1.0,
    maxLife: 50,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -1.2,
    text: floatingText,
    fontSize: multiplier > 1.0 ? 15 : 13
  });

  const sparkColor = rarity ? RARITY_COLORS[rarity] : definition.category === 'gem' ? definition.accent : item.type === 'pig' ? '#f2a2ad' : '#fbbf24';
  g.payoutTier = rarity;
  g.payoutFlash = rarity ? 12 : 8;
  createSparks(g, g.minerX, g.minerY - 10, sparkColor, rarity ? 27 : 17);

  if (isTrash) {
    g.minerState = 'crying';
    g.minerAnimTimer = 35;
  } else {
    g.minerState = 'cheering';
    g.minerAnimTimer = 35;
  }
}
