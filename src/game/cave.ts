import { sounds } from '../utils/audio';
import type { MineItem, UpgradeState } from '../types';
import { getBiomeForLevel, isBossLevel } from '../worldData';
import { addEffect, createSparks } from './effects';
import { getItemSpec } from './levelGen';
import type { GameState } from './state';

type ThreatKind = 'bat' | 'gas' | 'boss';
export interface CaveThreat {
  kind: ThreatKind;
  anchorX: number;
  anchorY: number;
  radius: number;
  phase: number;
  hits: number;
  flash: number;
  active: boolean;
}

function threat(kind: ThreatKind, anchorX: number, anchorY: number, radius: number, phase = 0): CaveThreat {
  return { kind, anchorX, anchorY, radius, phase, hits: 0, flash: 0, active: true };
}

export function createCaveThreats(level: number) {
  const biome = getBiomeForLevel(level).id;
  const threats: CaveThreat[] = [];
  if (biome === 'crystal_grotto') threats.push(threat('bat', 0.26, 0.39, 15), threat('bat', 0.74, 0.54, 15, 2));
  if (biome === 'ancient_depths') threats.push(threat('gas', 0.22, 0.46, 22), threat('gas', 0.76, 0.67, 22, 2));
  if (isBossLevel(level)) threats.push(threat('boss', 0.5, 0.56, 44));
  return threats;
}

export function threatPosition(g: GameState, threat: CaveThreat) {
  const { anchorX, anchorY, radius, phase, kind, flash } = threat;
  const t = g.caveFrame;
  const x = g.width * anchorX;
  const y = g.height * anchorY;
  if (kind === 'bat') return { x: x + g.width * 0.15 * Math.sin(t * 0.014 + phase), y: y + 19 * Math.sin(t * 0.043 + phase), radius };
  if (kind === 'boss') return { x: x + g.width * 0.18 * Math.sin(t * 0.005 + phase), y: y + 14 * Math.sin(t * 0.009) + flash * 0.9, radius };
  return { x, y, radius };
}

export function goldRushActive(g: GameState) {
  return g.caveEvent === 'gold_rush' && g.caveFrame % 1440 >= 480 && g.caveFrame % 1440 < 960;
}

export const resonanceWave = (g: GameState) => (1 + Math.sin(g.caveFrame / 36)) / 2;

function dropRock(g: GameState, index: number, level: number, upgrades: UpgradeState) {
  const type = Math.random() < 0.45 ? 'gold_small' : 'stone_small';
  const x = g.width * (0.12 + 0.76 * Math.random());
  g.items.push({
    id: `rockfall-${g.caveFrame}-${index}`, x, y: g.height * 0.2, type, ...getItemSpec(type, level, upgrades),
    isCollected: false, isBlownUp: false, fallSpeed: 1 + index,
    fallTarget: g.height * (0.57 + 0.3 * Math.random()),
  });
}

function updateFallingRock(g: GameState, item: MineItem) {
  if (item.fallTarget === undefined || item.isCollected || item.isBlownUp) return;
  item.fallSpeed = (item.fallSpeed ?? 0) + 0.25;
  item.y = Math.min(item.fallTarget, item.y + item.fallSpeed);
  if (item.y < item.fallTarget) return;
  delete item.fallTarget;
  delete item.fallSpeed;
  g.screenShake = Math.max(3, g.screenShake);
  for (let index = 0; index < 6; index++) {
    addEffect(g, { id: `${item.id}-dust-${index}`, x: item.x, y: item.y + item.radius, type: 'smoke', color: '#c5a680', life: 0.85, maxLife: 24, vx: (index - 2.5) * 0.62, vy: -0.5 - Math.random() });
  }
  createSparks(g, item.x, item.y + item.radius, '#a58a71', 6);
}

export function updateCave(g: GameState, level: number, upgrades: UpgradeState) {
  g.caveFrame++;
  for (const threat of g.threats) threat.flash = Math.max(0, threat.flash - 1);
  if (g.caveEvent === 'rockfall') {
    if (g.caveFrame % 720 === 0) {
      sounds.playRockfall();
      for (let index = 0; index < 3; index++) dropRock(g, index, level, upgrades);
    }
    for (const item of g.items) updateFallingRock(g, item);
  } else if (g.caveEvent === 'tremors') {
    const period = g.caveFrame % 660;
    if (period >= 48) return;
    g.screenShake = Math.max(g.screenShake, (1 - period / 48) * 6);
    g.items.forEach((item, index) => {
      if (item.isCollected || item.isBlownUp) return;
      const drift = Math.sin(index * 3 + period * 0.086);
      item.x = Math.min(item.maxX ?? g.width - item.radius, Math.max(item.minX ?? item.radius, item.x + drift * 0.45));
      const dy = Math.cos(index * 3 + period * 0.075) * 0.24;
      item.y += dy;
      if (item.baseY !== undefined) item.baseY += dy;
    });
  }
}
