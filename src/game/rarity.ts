import { MINERAL_BY_TYPE } from '../gameData';
import type { MineItem } from '../types';

export type RareTier = 'rare' | 'epic' | 'legendary';

export const RARITY_COLORS = {
  rare: '#6ce7ff',
  epic: '#dc9aff',
  legendary: '#ffcc68',
} satisfies Record<RareTier, string>;

export function getRareTier(item: MineItem): RareTier | null {
  const { rarity } = MINERAL_BY_TYPE[item.type];
  if (item.type === 'pig' && item.variant === 'gem') return 'rare';
  return rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' ? rarity : null;
}
