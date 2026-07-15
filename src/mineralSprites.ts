import type { CSSProperties } from 'react';
import mineralAtlas from './assets/game/mineral-atlas.webp';
import { ItemType } from './types';

interface SpriteCell {
  column: number;
  row: number;
}

export const MINERAL_ATLAS = mineralAtlas;
export const MINERAL_ATLAS_COLUMNS = 5;
export const MINERAL_ATLAS_ROWS = 4;

export const MINERAL_SPRITES: Partial<Record<ItemType, SpriteCell>> = {
  gold_small: { column: 0, row: 0 },
  gold_medium: { column: 0, row: 0 },
  gold_large: { column: 1, row: 0 },
  gold_giant: { column: 1, row: 0 },
  copper: { column: 2, row: 0 },
  silver: { column: 3, row: 0 },
  quartz: { column: 4, row: 0 },
  diamond: { column: 0, row: 1 },
  emerald: { column: 1, row: 1 },
  ruby: { column: 2, row: 1 },
  sapphire: { column: 3, row: 1 },
  amethyst: { column: 4, row: 1 },
  fossil_ammonite: { column: 0, row: 2 },
  amber: { column: 1, row: 2 },
  obsidian: { column: 2, row: 2 },
  meteorite: { column: 3, row: 2 },
  star_fragment: { column: 4, row: 2 },
  treasure_chest: { column: 0, row: 3 },
  alien_artifact: { column: 1, row: 3 },
  crown: { column: 2, row: 3 },
  stone_small: { column: 3, row: 3 },
  stone_large: { column: 3, row: 3 },
  dynamite_barrel: { column: 4, row: 3 },
};

export const getMineralSpriteStyle = (type: ItemType): CSSProperties | undefined => {
  const cell = MINERAL_SPRITES[type];
  if (!cell) return undefined;
  return {
    '--atlas': `url(${MINERAL_ATLAS})`,
    backgroundPosition: `${cell.column * 25}% ${cell.row * (100 / 3)}%`,
  } as CSSProperties;
};
