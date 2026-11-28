import type { Difficulty, ItemType, MineItem, UpgradeState } from '../types';
import { MINERAL_BY_TYPE } from '../gameData';
import { getBiomeForLevel, type BiomeId } from '../worldData';
import { UPGRADE_BALANCE, getFieldSupplyMultiplier } from '../balance';
import type { LevelPlan } from './state';

const CORE_GOLD: readonly ItemType[] = ['gold_small', 'gold_medium', 'gold_large'];

const BIOME_EXTRA_ITEMS: Record<BiomeId, readonly ItemType[]> = {
  old_mine: ['diamond'],
  crystal_grotto: ['diamond'],
  ancient_depths: ['treasure_chest', 'alien_artifact', 'crown', 'star_fragment'],
};

export function getItemSpec(type: ItemType, level: number, upgrades: UpgradeState) {
  const definition = MINERAL_BY_TYPE[type];
  const depthMultiplier = definition.category === 'obstacle' ? 1 : 1 + Math.floor((level - 1) / 5) * 0.18;
  let value = definition.value * depthMultiplier;
  if ((type === 'stone_small' || type === 'stone_large') && upgrades.geologistBook > 0) {
    value *= 1 + UPGRADE_BALANCE.geologistBook.effectPerLevel;
  }
  if (definition.category === 'gem') {
    value *= 1 + upgrades.diamondPolish * UPGRADE_BALANCE.diamondPolish.effectPerLevel;
  }
  return {
    radius: definition.radius,
    value: Math.round(value),
    weight: definition.weight,
    color: definition.color,
    label: definition.name,
  };
}

export function generateItems(
  level: number,
  difficulty: Difficulty,
  w: number,
  h: number,
  plan: LevelPlan,
  upgrades: UpgradeState,
  unlockedItems: readonly ItemType[],
): MineItem[] {
  const items: MineItem[] = [];
  const biome = getBiomeForLevel(level);
  const accessibleBiomeItems = [...biome.featured, ...BIOME_EXTRA_ITEMS[biome.id]].filter((type) => unlockedItems.includes(type));
  const biomeSpawnPool = new Set<ItemType>([...CORE_GOLD, ...accessibleBiomeItems]);
  if (unlockedItems.includes('gold_giant')) biomeSpawnPool.add('gold_giant');
  const canSpawn = (type: ItemType) => biomeSpawnPool.has(type);

  const isOverlapping = (x: number, y: number, r: number) => {
    return items.some((item) => {
      const dx = item.x - x;
      const dy = item.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      return dist < item.radius + r + 7;
    });
  };

  const counts: Partial<Record<ItemType, number>> = {
    gold_small: 3 + Math.floor(Math.random() * 3),
    gold_medium: 2 + Math.floor(Math.random() * 3),
    gold_large: 1,
    gold_giant: canSpawn('gold_giant') && Math.random() > 0.72 ? 1 : 0,
    stone_small: 3 + Math.floor(Math.random() * 4),
    stone_large: 2 + Math.floor(Math.random() * 3),
    diamond: canSpawn('diamond')
      ? biome.id === 'old_mine'
        ? (level === 1 ? (Math.random() < 0.6 ? 1 : 0) : 1)
        : 1
      : 0,
    bag: 1 + Math.floor(Math.random() * 2),
    bone: 2 + Math.floor(Math.random() * 2),
    skull: Math.random() > 0.35 ? 1 : 0,
    dynamite_barrel: 1,
    copper: canSpawn('copper') ? 1 : 0,
    silver: canSpawn('silver') ? 1 : 0,
    quartz: canSpawn('quartz') ? 1 : 0,
    emerald: canSpawn('emerald') ? 1 : 0,
    fossil_ammonite: canSpawn('fossil_ammonite') ? 1 : 0,
    ruby: canSpawn('ruby') && Math.random() < 0.85 ? 1 : 0,
    amber: canSpawn('amber') && Math.random() < 0.65 ? 1 : 0,
    sapphire: canSpawn('sapphire') && Math.random() < 0.75 ? 1 : 0,
    amethyst: canSpawn('amethyst') && Math.random() < 0.65 ? 1 : 0,
    obsidian: canSpawn('obsidian') ? 1 : 0,
    meteorite: canSpawn('meteorite') && Math.random() < 0.65 ? 1 : 0,
    star_fragment: canSpawn('star_fragment') && Math.random() < 0.55 ? 1 : 0,
    treasure_chest: canSpawn('treasure_chest') && Math.random() < 0.5 ? 1 : 0,
    alien_artifact: canSpawn('alien_artifact') && Math.random() < 0.45 ? 1 : 0,
    crown: canSpawn('crown') && Math.random() < 0.4 ? 1 : 0,
  };

  if (difficulty === 'easy') {
    counts.stone_large = Math.max(0, (counts.stone_large ?? 0) - 2);
    counts.stone_small = Math.max(1, (counts.stone_small ?? 0) - 2);
    counts.bone = 1;
    counts.skull = Math.random() < 0.3 ? 1 : 0;
    counts.dynamite_barrel = 0;
  } else if (difficulty === 'hard') {
    counts.stone_large = (counts.stone_large ?? 0) + 2;
    counts.stone_small = (counts.stone_small ?? 0) + 2;
    counts.bone = (counts.bone ?? 0) + 1;
    counts.skull = 1;
    counts.dynamite_barrel = 2;
  } else if (difficulty === 'crazy') {
    counts.stone_large = (counts.stone_large ?? 0) + 3;
    counts.stone_small = (counts.stone_small ?? 0) + 3;
    counts.bone = (counts.bone ?? 0) + 2;
    counts.skull = level >= 4 ? 2 : 1;
    counts.dynamite_barrel = 3;
  }

  if (plan.contract === 'rich_vein') {
    counts.stone_large = (counts.stone_large ?? 0) + 2;
    counts.gold_large = (counts.gold_large ?? 0) + 1;
    const premiumType = [...biomeSpawnPool]
      .filter((type) => MINERAL_BY_TYPE[type].category !== 'obstacle')
      .sort((left, right) => MINERAL_BY_TYPE[right].value - MINERAL_BY_TYPE[left].value)[0];
    if (premiumType && Math.random() < 0.35) counts[premiumType] = (counts[premiumType] ?? 0) + 1;
  }

  if (plan.contract === 'rush') {
    counts.stone_large = Math.max(0, (counts.stone_large ?? 0) - 2);
    counts.stone_small = Math.max(0, (counts.stone_small ?? 0) - 1);
    counts.gold_small = (counts.gold_small ?? 0) + 2;
  }

  const luckyTypes = [...biomeSpawnPool]
    .filter((type) => ['rare', 'epic', 'legendary'].includes(MINERAL_BY_TYPE[type].rarity));
  const luckChance = upgrades.luckyClover * UPGRADE_BALANCE.luckyClover.effectPerLevel;
  if (luckyTypes.length > 0 && Math.random() < luckChance) {
    const luckyType = luckyTypes[Math.floor(Math.random() * luckyTypes.length)];
    counts[luckyType] = (counts[luckyType] ?? 0) + 1;
  }

  const spawnList: ItemType[] = [];
  Object.entries(counts).forEach(([type, count]) => {
    for (let index = 0; index < (count ?? 0); index++) spawnList.push(type as ItemType);
  });

  const valuablePool = [...biomeSpawnPool]
    .map((type) => MINERAL_BY_TYPE[type])
    .filter((item) => item.category !== 'obstacle' && item.category !== 'special')
    .sort((left, right) => right.value - left.value);
  let estimatedValue = spawnList.reduce((sum, type) =>
    sum + (MINERAL_BY_TYPE[type].category === 'obstacle' ? 0 : getItemSpec(type, level, upgrades).value), 0);
  let safety = 0;
  const supplyTarget = plan.goal * getFieldSupplyMultiplier(difficulty, level);
  while (estimatedValue < supplyTarget && spawnList.length < 46 && valuablePool.length > 0 && safety < 46) {
    const windowSize = Math.min(6, valuablePool.length);
    const choice = valuablePool[Math.floor(Math.random() * windowSize)].type;
    spawnList.push(choice);
    estimatedValue += getItemSpec(choice, level, upgrades).value;
    safety++;
  }

  for (let index = spawnList.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [spawnList[index], spawnList[target]] = [spawnList[target], spawnList[index]];
  }

  spawnList.forEach((type) => {
    const spec = getItemSpec(type, level, upgrades);
    let attempts = 0;
    let placed = false;

    while (attempts < 240 && !placed) {
      const padding = 32;
      const rx = padding + Math.random() * (w - padding * 2);
      const bottomReserve = level >= 2 ? (difficulty === 'crazy' && level >= 4 ? 132 : 88) : padding;
      const ry = 160 + Math.random() * Math.max(30, h - 160 - bottomReserve);

      if (!isOverlapping(rx, ry, spec.radius)) {
        items.push({
          id: Math.random().toString(36).slice(2, 11),
          x: rx,
          y: ry,
          radius: spec.radius,
          type,
          value: spec.value,
          weight: spec.weight,
          color: spec.color,
          isCollected: false,
          isBlownUp: false,
          label: spec.label,
        });
        placed = true;
      }
      attempts++;
    }
  });

  const pigCount = level >= 2 ? (difficulty === 'crazy' && level >= 4 ? 2 : 1) : 0;
  const pigSpeed = { easy: 0.85, medium: 1.05, hard: 1.25, crazy: 1.4 }[difficulty];
  for (let i = 0; i < pigCount; i++) {
    const hasGem = Math.random() < 0.35 + upgrades.luckyClover * 0.03;
    const baseY = Math.max(188, h - 58 - i * 42);
    items.push({
      id: `pig_${i}_${Math.random().toString(36).slice(2, 7)}`,
      x: 50 + Math.random() * (w - 100),
      y: baseY,
      baseY,
      radius: MINERAL_BY_TYPE.pig.radius,
      type: 'pig',
      value: hasGem ? 420 + Math.min(180, level * 12) : 100 + Math.min(100, level * 8),
      weight: MINERAL_BY_TYPE.pig.weight,
      color: MINERAL_BY_TYPE.pig.color,
      isCollected: false,
      isBlownUp: false,
      vx: (Math.random() > 0.5 ? 1 : -1) * pigSpeed,
      vy: pigSpeed,
      minX: 50,
      maxX: w - 50,
      motionPhase: Math.random() * Math.PI * 2,
      variant: hasGem ? 'gem' : 'coin',
      alertTimer: 0,
      label: hasGem ? 'Свинка с самоцветом' : 'Шахтная свинка',
    });
  }


  return items;
}
