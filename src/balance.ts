import { Difficulty, UpgradeState } from './types';

export interface UpgradeBalanceRule {
  costs: readonly number[];
  effectPerLevel: number;
}

export const UPGRADE_BALANCE: Record<keyof UpgradeState, UpgradeBalanceRule> = {
  strengthPotion: { costs: [700, 1500, 2750], effectPerLevel: 0.16 },
  luckyClover: { costs: [800, 1750, 3100], effectPerLevel: 0.08 },
  diamondPolish: { costs: [850, 1850, 3250], effectPerLevel: 0.18 },
  geologistBook: { costs: [1850], effectPerLevel: 1.2 },
  pocketWatch: { costs: [900, 1950, 3400], effectPerLevel: 7 },
  metalDetector: { costs: [2400], effectPerLevel: 0.12 },
  energyDrink: { costs: [650, 1400, 2500], effectPerLevel: 0.1 },
};

export const COMBO_MULTIPLIERS = [1, 1, 1.1, 1.22, 1.36, 1.55, 1.75, 2] as const;

export const FAILURE_SALVAGE_RATE = 0.65;

export const getEarlyExtractionBonus = (seconds: number, level: number) => seconds * (15 + level * 5);

const FIELD_SUPPLY_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 2.45,
  medium: 2.2,
  hard: 2.02,
  crazy: 1.9,
};

export const getFieldSupplyMultiplier = (difficulty: Difficulty, level: number) => {
  const depthPressure = Math.min(0.1, Math.floor(Math.max(0, level - 1) / 6) * 0.02);
  return FIELD_SUPPLY_BY_DIFFICULTY[difficulty] - depthPressure;
};

export const getDynamiteCost = (level: number) => Math.min(820, 280 + Math.max(1, level) * 60);

export const getUpgradeMaximums = () => Object.fromEntries(
  Object.entries(UPGRADE_BALANCE).map(([key, rule]) => [key, rule.costs.length]),
) as Record<keyof UpgradeState, number>;
