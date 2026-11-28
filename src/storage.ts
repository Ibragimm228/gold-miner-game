import { DAILY_MISSIONS, EMPTY_METRICS, DEFAULT_UPGRADES, MINERALS } from './gameData';
import { getUpgradeMaximums } from './balance';
import { CareerProfile, CaveEventId, Difficulty, ItemType, MINER_SKIN_IDS, MinerSkinId, MissionMetrics, PerkId, PlayerStats, RunProgress, SaveData, UpgradeState } from './types';
import { CAVE_EVENTS, STAGE_CONTRACTS } from './worldData';
import { PERKS } from './perkData';

const SAVE_KEY = 'aurum_depths_save_v2';
export const SAVE_VERSION = 3;
const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'crazy'];
const validItems = new Set(MINERALS.map((item) => item.type));
const validMinerSkins = new Set<string>(MINER_SKIN_IDS);
const validMissionIds = new Set(DAILY_MISSIONS.map((mission) => mission.id));
const upgradeMaximums = getUpgradeMaximums();
const perkIds = new Set<string>(PERKS.map(({ id }) => id));
const caveEventIds = new Set<string>(Object.keys(CAVE_EVENTS));

const safeNumber = (value: unknown, fallback: number, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, Math.floor(value)))
    : fallback;

const uniqueStrings = (value: unknown, allowed?: Set<string>) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && (!allowed || allowed.has(item))))];
};

const pad = (value: number) => String(value).padStart(2, '0');

export const getDayKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const getPreviousDayKey = (date = new Date()) => {
  const previous = new Date(date);
  previous.setDate(previous.getDate() - 1);
  return getDayKey(previous);
};

export const getWeekKey = (date = new Date()) => {
  const monday = new Date(date);
  const day = monday.getDay() || 7;
  monday.setDate(monday.getDate() - day + 1);
  return getDayKey(monday);
};

const createMetrics = (): MissionMetrics => ({ ...EMPTY_METRICS });

export const createCareer = (): CareerProfile => ({
  xp: 0,
  totalMined: 0,
  itemsCollected: 0,
  rareCollected: 0,
  levelsCompleted: 0,
  highestLevel: 1,
  dailyStreak: 0,
  lastDailyClaim: null,
  lastWeeklyClaim: null,
  discovered: [],
  specialUnlocks: [],
  unlockedSkins: ['classic'],
  activeSkin: 'classic',
  daily: { key: getDayKey(), progress: createMetrics(), claimed: [] },
  weekly: { key: getWeekKey(), progress: createMetrics(), claimed: [] },
});

export const createStats = (difficulty: Difficulty = 'medium'): PlayerStats => ({
  money: 0,
  totalScore: 0,
  level: 1,
  dynamiteCount: 2,
  difficulty,
  combosMax: 1,
});

const normalizeUpgrades = (value?: Partial<UpgradeState>): UpgradeState =>
  Object.fromEntries(
    Object.entries(DEFAULT_UPGRADES).map(([key, fallback]) => {
      const upgradeKey = key as keyof UpgradeState;
      return [upgradeKey, safeNumber(value?.[upgradeKey], fallback, 0, upgradeMaximums[upgradeKey])];
    }),
  ) as unknown as UpgradeState;

const normalizeMetrics = (value?: Partial<MissionMetrics>): MissionMetrics => ({
  earnings: safeNumber(value?.earnings, EMPTY_METRICS.earnings),
  items: safeNumber(value?.items, EMPTY_METRICS.items),
  rareItems: safeNumber(value?.rareItems, EMPTY_METRICS.rareItems),
  levels: safeNumber(value?.levels, EMPTY_METRICS.levels),
  bestCombo: safeNumber(value?.bestCombo, EMPTY_METRICS.bestCombo, 0, 7),
});

const normalizeCareer = (value?: Partial<CareerProfile>): CareerProfile => {
  const base = createCareer();
  const career = { ...base, ...value };
  const dailyKey = getDayKey();
  const weeklyKey = getWeekKey();
  career.xp = safeNumber(value?.xp, 0);
  career.totalMined = safeNumber(value?.totalMined, 0);
  career.itemsCollected = safeNumber(value?.itemsCollected, 0);
  career.rareCollected = safeNumber(value?.rareCollected, 0);
  career.levelsCompleted = safeNumber(value?.levelsCompleted, 0);
  career.highestLevel = safeNumber(value?.highestLevel, 1, 1, 999);
  career.dailyStreak = safeNumber(value?.dailyStreak, 0, 0, 9999);
  career.lastDailyClaim = typeof value?.lastDailyClaim === 'string' ? value.lastDailyClaim : null;
  career.lastWeeklyClaim = typeof value?.lastWeeklyClaim === 'string' ? value.lastWeeklyClaim : null;
  career.discovered = uniqueStrings(value?.discovered, validItems as Set<string>) as ItemType[];
  career.specialUnlocks = uniqueStrings(value?.specialUnlocks, validItems as Set<string>) as ItemType[];
  const unlockedSkins = uniqueStrings(value?.unlockedSkins, validMinerSkins) as MinerSkinId[];
  career.unlockedSkins = unlockedSkins.includes('classic') ? unlockedSkins : ['classic', ...unlockedSkins];
  career.activeSkin = typeof value?.activeSkin === 'string'
    && validMinerSkins.has(value.activeSkin)
    && career.unlockedSkins.includes(value.activeSkin as MinerSkinId)
    ? value.activeSkin as MinerSkinId
    : 'classic';
  career.daily = value?.daily?.key === dailyKey
    ? { key: dailyKey, progress: normalizeMetrics(value.daily.progress), claimed: uniqueStrings(value.daily.claimed, validMissionIds) }
    : { key: dailyKey, progress: createMetrics(), claimed: [] };
  career.weekly = value?.weekly?.key === weeklyKey
    ? { key: weeklyKey, progress: normalizeMetrics(value.weekly.progress), claimed: uniqueStrings(value.weekly.claimed) }
    : { key: weeklyKey, progress: createMetrics(), claimed: [] };
  return career;
};

export const refreshCareerPeriods = (value: CareerProfile): CareerProfile => {
  const dailyKey = getDayKey();
  const weeklyKey = getWeekKey();
  if (value.daily.key === dailyKey && value.weekly.key === weeklyKey) return value;
  return {
    ...value,
    daily: value.daily.key === dailyKey ? value.daily : { key: dailyKey, progress: createMetrics(), claimed: [] },
    weekly: value.weekly.key === weeklyKey ? value.weekly : { key: weeklyKey, progress: createMetrics(), claimed: [] },
  };
};

export const createRun = (): RunProgress => ({ perks: {}, cave: null, supplyLevel: 0, checkpoint: null });

function normalizeRun(value: Partial<RunProgress> | undefined, level: number): RunProgress {
  const run = createRun();
  for (const perk of PERKS) {
    const stacks = safeNumber(value?.perks?.[perk.id], 0, 0, perk.max);
    if (stacks > 0) run.perks[perk.id] = stacks;
  }
  if (value?.cave?.level === level) {
    const event = value.cave.event;
    run.cave = { level, event: event && caveEventIds.has(event) ? event as CaveEventId : null };
  }
  run.supplyLevel = safeNumber(value?.supplyLevel, 0, 0, level);
  const checkpoint = value?.checkpoint;
  const choices = uniqueStrings(checkpoint?.choices, perkIds) as PerkId[];
  if (checkpoint && choices.length === 3 && checkpoint.summary && checkpoint.bonus) {
    const { summary, bonus } = checkpoint;
    const seconds = safeNumber(summary.earlyExtraction?.seconds, 0);
    run.checkpoint = {
      choices,
      picked: checkpoint.picked && choices.includes(checkpoint.picked) ? checkpoint.picked : null,
      contract: STAGE_CONTRACTS.find(({ id }) => id === checkpoint.contract)?.id ?? 'extraction',
      summary: {
        earned: safeNumber(summary.earned, 0),
        maxCombo: safeNumber(summary.maxCombo, 1, 1, 7),
        itemsCollected: safeNumber(summary.itemsCollected, 0),
        rareCollected: safeNumber(summary.rareCollected, 0),
        earlyExtraction: seconds ? { seconds, bonus: safeNumber(summary.earlyExtraction?.bonus, 0) } : null,
        bossBonus: safeNumber(summary.bossBonus, 0),
      },
      bonus: { money: safeNumber(bonus.money, 0), xp: safeNumber(bonus.xp, 0), dynamite: safeNumber(bonus.dynamite, 0) },
    };
  }
  return run;
}

export const loadSave = (): SaveData => {
  const fallback: SaveData = {
    version: SAVE_VERSION,
    stats: createStats(),
    upgrades: { ...DEFAULT_UPGRADES },
    career: createCareer(),
    hasActiveRun: false,
    run: createRun(),
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 2 && parsed.version !== SAVE_VERSION) return fallback;
    const rawStats = parsed.stats as Partial<PlayerStats> | undefined;
    const difficulty = difficulties.includes(rawStats?.difficulty as Difficulty) ? rawStats?.difficulty as Difficulty : fallback.stats.difficulty;
    const level = safeNumber(rawStats?.level, 1, 1, 999);
    const hasActiveRun = Boolean(parsed.hasActiveRun);
    return {
      version: SAVE_VERSION,
      stats: {
        money: safeNumber(rawStats?.money, 0),
        totalScore: safeNumber(rawStats?.totalScore, 0),
        level,
        dynamiteCount: safeNumber(rawStats?.dynamiteCount, 2, 0, 999),
        difficulty,
        combosMax: safeNumber(rawStats?.combosMax, 1, 1, 7),
      },
      upgrades: normalizeUpgrades(parsed.upgrades),
      career: normalizeCareer(parsed.career),
      hasActiveRun,
      run: hasActiveRun && parsed.version === SAVE_VERSION ? normalizeRun(parsed.run, level) : createRun(),
    };
  } catch {
    return fallback;
  }
};

export const persistSave = (data: SaveData) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
};
