import type { MineItem, UpgradeState, VisualEffect } from '../types';
import type { ContractKind } from '../worldData';
import type { RareTier } from './rarity';

export interface LevelPlan {
  goal: number;
  time: number;
  contract: ContractKind;
}

export const createGameState = (upgrades: UpgradeState) => ({
  width: 800,
  height: 600,

  minerX: 400,
  minerY: 90,
  hookX: 400,
  hookY: 105,
  hookAngle: 0,
  hookLength: 35,
  minHookLength: 35,
  maxHookLength: 570,
  hookState: 'swinging' as 'swinging' | 'shooting' | 'reeling' | 'frozen',
  swingSpeed: 0.022,
  swingDir: 1,
  attachedItem: null as MineItem | null,

  dynamiteThrown: false,
  dynamiteProgress: 0,
  dynamiteTarget: null as MineItem | null,

  items: [] as MineItem[],
  effects: [] as VisualEffect[],
  screenShake: 0,
  frame: 0,
  hitStopFrames: 0,
  drumAngle: 0,
  payoutFlash: 0,
  payoutTier: null as RareTier | null,

  moneyEarnedThisLevel: 0,
  maxComboThisLevel: 1,
  currentCombo: 1,
  valuableStreak: 0,
  itemsCollected: 0,
  rareCollected: 0,

  minerState: 'idle' as 'idle' | 'throwing' | 'reeling_empty' | 'reeling_light' | 'reeling_heavy' | 'cheering' | 'crying',
  minerAnimTimer: 0,
  sweatTimer: 0,

  tempStrengthPulls: 0,

  metalDetector: upgrades.metalDetector > 0,
});

export type GameState = ReturnType<typeof createGameState>;

export function resetLevel(g: GameState, items: MineItem[]) {
  g.items = items;
  g.moneyEarnedThisLevel = 0;
  g.maxComboThisLevel = 1;
  g.currentCombo = 1;
  g.valuableStreak = 0;
  g.itemsCollected = 0;
  g.rareCollected = 0;
  g.hookState = 'swinging';
  g.hookLength = g.minHookLength;
  g.attachedItem = null;
  g.dynamiteThrown = false;
  g.dynamiteTarget = null;
  g.minerState = 'idle';
  g.tempStrengthPulls = 0;
  g.effects = [];
  g.frame = 0;
  g.hitStopFrames = 0;
  g.drumAngle = 0;
  g.payoutFlash = 0;
  g.payoutTier = null;
}

export function resizeWorld(game: GameState, nextWidth: number, nextHeight: number) {
  const oldWidth = Math.max(1, game.width);
  const oldHeight = Math.max(1, game.height);

  if (Math.abs(nextWidth - oldWidth) > 0.01 || Math.abs(nextHeight - oldHeight) > 0.01) {
    const scaleX = nextWidth / oldWidth;
    const scaleY = nextHeight / oldHeight;
    const hookOffsetX = (game.hookX - game.minerX) * scaleX;
    const hookOffsetY = (game.hookY - game.minerY) * scaleY;

    game.items.forEach((item) => {
      item.x *= scaleX;
      item.y *= scaleY;
      if (item.baseY !== undefined) item.baseY *= scaleY;
      if (item.minX !== undefined) item.minX *= scaleX;
      if (item.maxX !== undefined) item.maxX *= scaleX;
    });
    game.effects.forEach((effect) => {
      effect.x *= scaleX;
      effect.y *= scaleY;
    });

    game.width = nextWidth;
    game.height = nextHeight;
    game.minerX = nextWidth / 2;
    game.minerY = Math.min(90, nextHeight * 0.19);
    game.maxHookLength = Math.hypot(nextWidth / 2, Math.max(0, nextHeight - game.minerY)) + 24;

    const resizedHookLength = Math.hypot(hookOffsetX, hookOffsetY);
    if (resizedHookLength > 0.001) game.hookAngle = Math.atan2(hookOffsetX, hookOffsetY);
    game.hookLength = Math.min(game.maxHookLength, Math.max(game.minHookLength, resizedHookLength));
    game.hookX = game.minerX + Math.sin(game.hookAngle) * game.hookLength;
    game.hookY = game.minerY + Math.cos(game.hookAngle) * game.hookLength;
  } else {
    game.minerX = nextWidth / 2;
    game.minerY = Math.min(90, nextHeight * 0.19);
    game.maxHookLength = Math.hypot(nextWidth / 2, Math.max(0, nextHeight - game.minerY)) + 24;
    game.hookLength = Math.min(game.maxHookLength, Math.max(game.minHookLength, game.hookLength));
    game.hookX = game.minerX + Math.sin(game.hookAngle) * game.hookLength;
    game.hookY = game.minerY + Math.cos(game.hookAngle) * game.hookLength;
  }
}
