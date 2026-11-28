import caveOldMine from './assets/game/cave-old-mine.webp';
import caveCrystal from './assets/game/cave-crystal.webp';
import caveAncient from './assets/game/cave-ancient.webp';
import type { CaveEventId, ItemType } from './types';

export const CAVE_EVENTS = {
  gold_rush: { name: 'Золотая лихорадка', color: '#ffc963', symbol: '✷', description: 'Каждые 24 секунды наступает 8-секундное окно двойной стоимости. Следи за золотым светом.' },
  rockfall: { name: 'Обвал', color: '#eead86', symbol: '▲', description: 'Каждые 12 секунд с потолка падают камни и руда. После падения их можно поднять.' },
  darkness: { name: 'Темнота', color: '#ecb37a', symbol: '◐', description: 'Шахту видно только в свете фонаря и крюка. Выручка и премия по контракту увеличены на 25% при успехе.' },
  tremors: { name: 'Подземные толчки', color: '#ffa294', symbol: '≈', description: 'Подземные толчки сдвигают находки и трясут шахту.' },
  resonance: { name: 'Кристальный резонанс', color: '#b4b3ff', symbol: '◇', description: 'Самоцветы пульсируют: чем ярче свет, тем выше их стоимость при подъёме.' },
} satisfies Record<CaveEventId, { name: string; color: string; symbol: string; description: string }>;

export function rollCaveEvent(level: number, random = Math.random): CaveEventId | null {
  if (level < 2 || random() >= 0.4) return null;
  const events = Object.keys(CAVE_EVENTS) as CaveEventId[];
  return events[Math.floor(random() * events.length)];
}

export const isBossLevel = (level: number) => level > 0 && level % 5 === 0;
export const getCaveRewardMultiplier = (event: CaveEventId | null) => event === 'darkness' ? 1.25 : 1;

export type BiomeId = 'old_mine' | 'crystal_grotto' | 'ancient_depths';
export type ContractKind = 'extraction' | 'rich_vein' | 'rush';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  subtitle: string;
  description: string;
  background: string;
  accent: string;
  glow: string;
  levels: [number, number];
  hazards: string[];
  featured: ItemType[];
}

export interface StageContract {
  id: ContractKind;
  title: string;
  badge: string;
  description: string;
  warning: string;
  goalMultiplier: number;
  timeMultiplier: number;
  rewardMultiplier: number;
  danger: 1 | 2 | 3;
}

export const BIOMES: BiomeDefinition[] = [
  {
    id: 'old_mine',
    name: 'Заброшенная артель',
    subtitle: 'Старый прииск · пласты 1–3',
    description: 'Тёмные штреки, ветхие балки и богатые золотые жилы. Лучшее место, чтобы освоить крюк.',
    background: caveOldMine,
    accent: '#d99a35',
    glow: 'rgba(217, 154, 53, .34)',
    levels: [1, 3],
    hazards: ['Осыпь породы', 'Старый тротил'],
    featured: ['gold_medium', 'copper', 'silver', 'quartz'],
  },
  {
    id: 'crystal_grotto',
    name: 'Кристальные гроты',
    subtitle: 'Синие глубины · пласты 4–6',
    description: 'Холодные пещеры отзываются на движение троса. Здесь лёгкие камни стоят дороже золота.',
    background: caveCrystal,
    accent: '#59d8dc',
    glow: 'rgba(89, 216, 220, .32)',
    levels: [4, 6],
    hazards: ['Летучие мыши', 'Скользкий трос'],
    featured: ['emerald', 'ruby', 'sapphire', 'amethyst'],
  },
  {
    id: 'ancient_depths',
    name: 'Древние глубины',
    subtitle: 'Забытые залы · пласт 7+',
    description: 'Руины исчезнувшей артели хранят тяжёлые реликвии, окаменелости и следы звёздного металла.',
    background: caveAncient,
    accent: '#d4aa63',
    glow: 'rgba(78, 190, 175, .28)',
    levels: [7, 999],
    hazards: ['Газовые карманы', 'Подвижные реликвии'],
    featured: ['fossil_ammonite', 'amber', 'obsidian', 'meteorite'],
  },
];

export const STAGE_CONTRACTS: StageContract[] = [
  {
    id: 'extraction',
    title: 'Плановая добыча',
    badge: 'Надёжный маршрут',
    description: 'Стандартная квота артели и полный запас времени. Подходит для спокойного прохождения.',
    warning: 'Без дополнительных условий',
    goalMultiplier: 1,
    timeMultiplier: 1,
    rewardMultiplier: 1,
    danger: 1,
  },
  {
    id: 'rich_vein',
    title: 'Богатая жила',
    badge: '+30% к награде',
    description: 'Артель требует больше добычи, а дорогая жила встречается не в каждой разведке.',
    warning: 'Повышенная квота · больше тяжёлой породы',
    goalMultiplier: 1.28,
    timeMultiplier: 0.97,
    rewardMultiplier: 1.3,
    danger: 2,
  },
  {
    id: 'rush',
    title: 'Срочная смена',
    badge: '+20% к награде',
    description: 'Короткая, напряжённая смена с облегчённой квотой. Комбо и лёгкие минералы решают всё.',
    warning: 'Таймер сокращён на треть',
    goalMultiplier: 0.88,
    timeMultiplier: 0.72,
    rewardMultiplier: 1.18,
    danger: 3,
  },
];

export const getBiomeForLevel = (level: number) =>
  BIOMES.find((biome) => level >= biome.levels[0] && level <= biome.levels[1]) ?? BIOMES[BIOMES.length - 1];

export const getStageContracts = (level: number) => {
  if (level === 1) return STAGE_CONTRACTS.slice(0, 2);
  const rotation = level % 2 === 0 ? [STAGE_CONTRACTS[0], STAGE_CONTRACTS[2]] : [STAGE_CONTRACTS[1], STAGE_CONTRACTS[2]];
  return rotation;
};
