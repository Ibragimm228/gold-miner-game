import { Difficulty, ItemType, MineralDefinition, MissionDefinition, MissionMetrics, Reward, UpgradeState } from './types';
import { UPGRADE_BALANCE } from './balance';

export const EMPTY_METRICS: MissionMetrics = {
  earnings: 0,
  items: 0,
  rareItems: 0,
  levels: 0,
  bestCombo: 0,
};

export const MINERALS: MineralDefinition[] = [
  { type: 'gold_small', name: 'Золотая крупица', description: 'Лёгкая добыча для начала серии.', category: 'metal', color: '#f6c85f', accent: '#fff1a8', value: 70, weight: 1.2, radius: 13, rarity: 'common', unlockLevel: 1 },
  { type: 'gold_medium', name: 'Золотой самородок', description: 'Надёжная основа любого забега.', category: 'metal', color: '#e9a93f', accent: '#ffe39a', value: 180, weight: 2.4, radius: 22, rarity: 'common', unlockLevel: 1 },
  { type: 'gold_large', name: 'Богатая жила', description: 'Тяжёлая, но щедрая золотая порода.', category: 'metal', color: '#c77d2a', accent: '#f7c96b', value: 390, weight: 5.2, radius: 34, rarity: 'uncommon', unlockLevel: 1 },
  { type: 'gold_giant', name: 'Золотой монолит', description: 'Редкая глыба чистого золота.', category: 'metal', color: '#9d5b1f', accent: '#f4b94f', value: 720, weight: 9.2, radius: 46, rarity: 'rare', unlockLevel: 2 },
  { type: 'copper', name: 'Медная роза', description: 'Пласт медной руды с живой патиной.', category: 'metal', color: '#c46d45', accent: '#68b89a', value: 110, weight: 2.1, radius: 18, rarity: 'common', unlockLevel: 1 },
  { type: 'silver', name: 'Серебряная жила', description: 'Холодный металл из глубин второго пласта.', category: 'metal', color: '#b9c5d1', accent: '#f3f7fa', value: 260, weight: 2.7, radius: 19, rarity: 'uncommon', unlockLevel: 2 },
  { type: 'quartz', name: 'Дымчатый кварц', description: 'Гранёный кристалл с тёплым сердцем.', category: 'gem', color: '#b8a6a0', accent: '#f1ddd4', value: 230, weight: 1.6, radius: 16, rarity: 'uncommon', unlockLevel: 2 },
  { type: 'diamond', name: 'Голубой алмаз', description: 'Очень лёгкий и исключительно дорогой.', category: 'gem', color: '#74d9e8', accent: '#ffffff', value: 650, weight: 0.9, radius: 11, rarity: 'rare', unlockLevel: 1 },
  { type: 'emerald', name: 'Таёжный изумруд', description: 'Редкий зелёный кристалл третьего пласта.', category: 'gem', color: '#38b981', accent: '#bbf7d0', value: 720, weight: 1.2, radius: 13, rarity: 'rare', unlockLevel: 3 },
  { type: 'fossil_ammonite', name: 'Аммонит', description: 'Древняя спираль, сохранившая историю шахты.', category: 'fossil', color: '#ad8a64', accent: '#ead8bd', value: 520, weight: 3.3, radius: 22, rarity: 'rare', unlockLevel: 3 },
  { type: 'ruby', name: 'Огненный рубин', description: 'Глубокий красный камень с яркими бликами.', category: 'gem', color: '#df4f64', accent: '#ffd0d7', value: 880, weight: 1.3, radius: 13, rarity: 'epic', unlockLevel: 4 },
  { type: 'amber', name: 'Янтарь разведчика', description: 'Солнечная смола с древним включением.', category: 'fossil', color: '#f2a93b', accent: '#fff0ad', value: 760, weight: 1.1, radius: 15, rarity: 'epic', unlockKey: 'daily_master' },
  { type: 'sapphire', name: 'Ночной сапфир', description: 'Чистый синий камень из пятого пласта.', category: 'gem', color: '#4f78dd', accent: '#c8d8ff', value: 1050, weight: 1.4, radius: 14, rarity: 'epic', unlockLevel: 5 },
  { type: 'amethyst', name: 'Аметистовый кластер', description: 'Группа острых фиолетовых кристаллов.', category: 'gem', color: '#9d6bd8', accent: '#ead7ff', value: 1240, weight: 2.2, radius: 21, rarity: 'epic', unlockLevel: 6 },
  { type: 'obsidian', name: 'Радужный обсидиан', description: 'Вулканическое стекло с цветным переливом.', category: 'gem', color: '#34313f', accent: '#8f7fae', value: 1420, weight: 4.1, radius: 24, rarity: 'legendary', unlockLevel: 7 },
  { type: 'meteorite', name: 'Метеоритное ядро', description: 'Плотный осколок с раскалёнными прожилками.', category: 'relic', color: '#4b5058', accent: '#f17f4c', value: 1800, weight: 5.8, radius: 25, rarity: 'legendary', unlockLevel: 8 },
  { type: 'star_fragment', name: 'Звёздный фрагмент', description: 'Награда за выполненный недельный контракт.', category: 'relic', color: '#70d8c9', accent: '#efffff', value: 2200, weight: 2.6, radius: 19, rarity: 'legendary', unlockKey: 'weekly_contract' },
  { type: 'stone_small', name: 'Сланец', description: 'Небогатая и тяжёлая порода.', category: 'obstacle', color: '#686867', accent: '#a6a39d', value: 20, weight: 3.5, radius: 18, rarity: 'common', unlockLevel: 1 },
  { type: 'stone_large', name: 'Гранитный валун', description: 'Замедляет крюк и сбрасывает комбо.', category: 'obstacle', color: '#4c4d4d', accent: '#878883', value: 45, weight: 8, radius: 36, rarity: 'common', unlockLevel: 1 },
  { type: 'bone', name: 'Кости старателя', description: 'Запутывают крюк и сбивают серию. Иногда между ними прячется старая монета.', category: 'obstacle', color: '#d8d0ba', accent: '#fff8df', value: 20, weight: 2, radius: 15, rarity: 'common', unlockLevel: 1 },
  { type: 'skull', name: 'Проклятый череп', description: 'Опасная находка: отнимает время и обрывает ценную серию.', category: 'obstacle', color: '#d9d1bd', accent: '#d96655', value: 45, weight: 2.9, radius: 21, rarity: 'uncommon', unlockLevel: 1 },
  { type: 'bag', name: 'Котомка удачи', description: 'Мерцающий тайник с деньгами, припасами или временным усилением.', category: 'special', color: '#7551a8', accent: '#e5c7ff', value: 110, weight: 1.4, radius: 18, rarity: 'uncommon', unlockLevel: 1 },
  { type: 'pig', name: 'Шахтная свинка', description: 'Шустрая беглянка с кошелём. Меняет темп, когда рядом проходит крюк.', category: 'special', color: '#d98291', accent: '#ffd6d5', value: 180, weight: 1.25, radius: 17, rarity: 'uncommon', unlockLevel: 2 },
  { type: 'dynamite_barrel', name: 'Бочка с тротилом', description: 'Взрывает всё в большом радиусе.', category: 'obstacle', color: '#b94b42', accent: '#f5c75f', value: 0, weight: 1, radius: 24, rarity: 'uncommon', unlockLevel: 1 },
  { type: 'treasure_chest', name: 'Шахтёрский тайник', description: 'Тяжёлый сундук с большой наградой.', category: 'relic', color: '#9a653e', accent: '#efc35e', value: 920, weight: 6.8, radius: 31, rarity: 'epic', unlockLevel: 4 },
  { type: 'alien_artifact', name: 'Пульсирующий артефакт', description: 'Его цена меняется каждую секунду.', category: 'relic', color: '#9870d8', accent: '#f1c4ff', value: 1200, weight: 3.2, radius: 20, rarity: 'legendary', unlockLevel: 6 },
  { type: 'crown', name: 'Корона прииска', description: 'Символ настоящей шахтёрской легенды.', category: 'relic', color: '#dfb84d', accent: '#fff0a6', value: 1500, weight: 2.2, radius: 24, rarity: 'legendary', unlockLevel: 7 },
];

export const MINERAL_BY_TYPE = Object.fromEntries(MINERALS.map((item) => [item.type, item])) as Record<ItemType, MineralDefinition>;

export const DAILY_MISSIONS: MissionDefinition[] = [
  { id: 'daily_items', title: 'Полная вагонетка', description: 'Поднять 10 находок', metric: 'items', target: 10, reward: { money: 220, xp: 80, dynamite: 0 } },
  { id: 'daily_earnings', title: 'Золотая смена', description: 'Заработать $2 500', metric: 'earnings', target: 2500, reward: { money: 300, xp: 100, dynamite: 1 } },
  { id: 'daily_combo', title: 'Точная серия', description: 'Достичь комбо x5', metric: 'bestCombo', target: 5, reward: { money: 360, xp: 140, dynamite: 0, unlock: 'amber' } },
];

export const WEEKLY_MISSIONS: MissionDefinition[] = [
  { id: 'weekly_levels', title: 'Серия экспедиций', description: 'Завершить 7 уровней', metric: 'levels', target: 7, reward: { money: 0, xp: 0, dynamite: 0 } },
  { id: 'weekly_rare', title: 'Редкая коллекция', description: 'Поднять 18 редких находок', metric: 'rareItems', target: 18, reward: { money: 0, xp: 0, dynamite: 0 } },
  { id: 'weekly_earnings', title: 'Большой контракт', description: 'Заработать $18 000', metric: 'earnings', target: 18000, reward: { money: 0, xp: 0, dynamite: 0 } },
];

export const WEEKLY_REWARD: Reward = { money: 1800, xp: 650, dynamite: 3, unlock: 'star_fragment' };

export const DAILY_REWARDS: Reward[] = [
  { money: 180, xp: 40, dynamite: 0 },
  { money: 240, xp: 55, dynamite: 0 },
  { money: 320, xp: 70, dynamite: 1 },
  { money: 420, xp: 90, dynamite: 0 },
  { money: 560, xp: 110, dynamite: 1 },
  { money: 720, xp: 140, dynamite: 1 },
  { money: 1100, xp: 220, dynamite: 2 },
];

export const DEFAULT_UPGRADES: UpgradeState = {
  strengthPotion: 0,
  luckyClover: 0,
  diamondPolish: 0,
  geologistBook: 0,
  pocketWatch: 0,
  metalDetector: 0,
  energyDrink: 0,
};

export const getLevelConfig = (level: number, difficulty: Difficulty, watchLevel = 0) => {
  const settings = {
    easy: { goalMultiplier: 0.78, time: 72 },
    medium: { goalMultiplier: 1, time: 62 },
    hard: { goalMultiplier: 1.2, time: 56 },
    crazy: { goalMultiplier: 1.4, time: 50 },
  }[difficulty];
  const earlyDepth = Math.pow(1.13, Math.min(Math.max(0, level - 1), 14));
  const lateDepth = Math.pow(1.075, Math.max(0, level - 15));
  const rawGoal = 1200 * earlyDepth * lateDepth * settings.goalMultiplier;
  return {
    goal: Math.round(rawGoal / 50) * 50,
    time: settings.time + watchLevel * UPGRADE_BALANCE.pocketWatch.effectPerLevel,
  };
};

export const getUnlockedMinerals = (highestLevel: number, specialUnlocks: ItemType[]) =>
  MINERALS.filter((item) => {
    if (item.unlockLevel !== undefined) return item.unlockLevel <= highestLevel;
    if (item.unlockKey === 'daily_master') return specialUnlocks.includes('amber');
    if (item.unlockKey === 'weekly_contract') return specialUnlocks.includes('star_fragment');
    return false;
  }).map((item) => item.type);

export const getLevelUnlocks = (nextLevel: number) =>
  MINERALS.filter((item) => item.unlockLevel === nextLevel && item.category !== 'obstacle').map((item) => item.type);

export const getLevelBonus = (level: number): Reward => ({
  money: 80 + level * 35,
  xp: 65 + level * 22,
  dynamite: level % 3 === 0 ? 1 : 0,
});

export const getRank = (xp: number) => {
  const rank = Math.floor(Math.sqrt(xp / 260)) + 1;
  const currentFloor = Math.pow(rank - 1, 2) * 260;
  const nextFloor = Math.pow(rank, 2) * 260;
  return {
    level: rank,
    title: ['Новичок', 'Разведчик', 'Старатель', 'Геолог', 'Мастер', 'Легенда'][Math.min(5, Math.floor((rank - 1) / 2))],
    progress: Math.min(1, (xp - currentFloor) / Math.max(1, nextFloor - currentFloor)),
    nextXp: nextFloor,
  };
};
