export type Difficulty = 'easy' | 'medium' | 'hard' | 'crazy';

export const MINER_SKIN_IDS = ['classic', 'engineer', 'polar', 'keeper'] as const;

export type MinerSkinId = typeof MINER_SKIN_IDS[number];

export type PerkId = 'magnet' | 'greed' | 'demolition' | 'jeweler' | 'second_wind' | 'chain' | 'fast_winch' | 'lucky_bag' | 'hunter' | 'archaeologist' | 'steel_nerves' | 'double_hook';
export type RunPerks = Partial<Record<PerkId, number>>;
export type CaveEventId = 'gold_rush' | 'rockfall' | 'darkness' | 'tremors' | 'resonance';

export type ItemType =
  | 'gold_small'
  | 'gold_medium'
  | 'gold_large'
  | 'gold_giant'
  | 'stone_small'
  | 'stone_large'
  | 'diamond'
  | 'bag'
  | 'pig'
  | 'bone'
  | 'skull'
  | 'dynamite_barrel'
  | 'treasure_chest'
  | 'alien_artifact'
  | 'crown'
  | 'copper'
  | 'silver'
  | 'quartz'
  | 'emerald'
  | 'ruby'
  | 'sapphire'
  | 'amethyst'
  | 'obsidian'
  | 'amber'
  | 'fossil_ammonite'
  | 'meteorite'
  | 'star_fragment';

export type MineralCategory = 'metal' | 'gem' | 'relic' | 'fossil' | 'obstacle' | 'special';

export interface MineralDefinition {
  type: ItemType;
  name: string;
  description: string;
  category: MineralCategory;
  color: string;
  accent: string;
  value: number;
  weight: number;
  radius: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  unlockLevel?: number;
  unlockKey?: 'daily_master' | 'weekly_contract';
}

export interface MineItem {
  id: string;
  x: number;
  y: number;
  radius: number;
  type: ItemType;
  value: number;
  weight: number;
  color: string;
  isCollected: boolean;
  isBlownUp: boolean;
  vx?: number;
  vy?: number;
  minX?: number;
  maxX?: number;
  glow?: boolean;
  pulseTime?: number;
  label?: string;
  baseY?: number;
  motionPhase?: number;
  variant?: 'coin' | 'gem';
  alertTimer?: number;
  fuseTime?: number;
  fallSpeed?: number;
  fallTarget?: number;
  excludeFromFinds?: boolean;
}

export interface PlayerStats {
  money: number;
  totalScore: number;
  level: number;
  dynamiteCount: number;
  difficulty: Difficulty;
  combosMax: number;
}

export interface UpgradeState {
  strengthPotion: number;
  luckyClover: number;
  diamondPolish: number;
  geologistBook: number;
  pocketWatch: number;
  metalDetector: number;
  energyDrink: number;
}

export interface VisualEffect {
  id: string;
  x: number;
  y: number;
  type: 'spark' | 'smoke' | 'gold_dust' | 'diamond_shine' | 'score' | 'combo' | 'explosion';
  color: string;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  text?: string;
  fontSize?: number;
}

export interface MissionMetrics {
  earnings: number;
  items: number;
  rareItems: number;
  levels: number;
  bestCombo: number;
}

export type MissionMetric = keyof MissionMetrics;

export interface Reward {
  money: number;
  xp: number;
  dynamite: number;
  unlock?: ItemType;
}

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  reward: Reward;
}

export interface MissionPeriod {
  key: string;
  progress: MissionMetrics;
  claimed: string[];
}

export interface CareerProfile {
  xp: number;
  totalMined: number;
  itemsCollected: number;
  rareCollected: number;
  levelsCompleted: number;
  highestLevel: number;
  dailyStreak: number;
  lastDailyClaim: string | null;
  lastWeeklyClaim: string | null;
  discovered: ItemType[];
  specialUnlocks: ItemType[];
  unlockedSkins: MinerSkinId[];
  activeSkin: MinerSkinId;
  daily: MissionPeriod;
  weekly: MissionPeriod;
}

export type CollectionEvent = { value: number; combo?: number } | {
  type: ItemType;
  value: number;
  rare: boolean;
  combo: number;
};

export interface LevelSummary {
  earned: number;
  maxCombo: number;
  itemsCollected: number;
  rareCollected: number;
  earlyExtraction: { seconds: number; bonus: number } | null;
  bossBonus: number;
}

export interface RunProgress {
  perks: RunPerks;
  cave: { level: number; event: CaveEventId | null } | null;
  supplyLevel: number;
  checkpoint: {
    choices: PerkId[];
    picked: PerkId | null;
    contract: 'extraction' | 'rich_vein' | 'rush';
    summary: LevelSummary;
    bonus: Reward;
  } | null;
}

export interface SaveData {
  version: number;
  stats: PlayerStats;
  upgrades: UpgradeState;
  career: CareerProfile;
  hasActiveRun: boolean;
  run: RunProgress;
}
