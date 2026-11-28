import type { MineItem } from '../types';
import type { GameState } from './state';
import { threatPosition, type CaveThreat } from './cave';

type HookTarget = ({ item: MineItem } | { threat: CaveThreat }) & { x: number; y: number; radius: number };

export function hookRange(g: GameState, dx: number, dy: number, marginX = 10, marginY = 20) {
  const side = dx > 0 ? (g.width - marginX - g.minerX) / dx : dx < 0 ? (marginX - g.minerX) / dx : Infinity;
  return Math.min(side, (g.height - marginY - g.minerY) / dy, g.maxHookLength);
}

export function traceHook(g: GameState, dx: number, dy: number, from: number, to: number): HookTarget | null {
  if (from > to) return null;
  let target: HookTarget | null = null;
  let nearest = to;
  const trace = (candidate: HookTarget, padding: number) => {
    const x = candidate.x - g.minerX;
    const y = candidate.y - g.minerY;
    const across = x * dy - y * dx;
    const radius = candidate.radius + padding;
    if (Math.abs(across) >= radius) return;
    const along = x * dx + y * dy;
    const halfChord = Math.sqrt(radius * radius - across * across);
    const entry = Math.max(from, along - halfChord);
    if (along + halfChord < from || entry > nearest || (target && entry === nearest)) return;
    nearest = entry;
    target = candidate;
  };
  const magnet = 1 + (g.perks.magnet ?? 0) * 0.25;
  for (const threat of g.threats) {
    if (!threat.active || (threat.kind === 'boss' && threat.flash > 0)) continue;
    trace({ threat, ...threatPosition(g, threat) }, threat.kind === 'boss' ? (threat.radius + 12) * magnet - threat.radius : 10);
  }
  for (const item of g.items) {
    if (item.isCollected || item.isBlownUp || item.fuseTime !== undefined || item.fallTarget !== undefined) continue;
    trace({ item, x: item.x, y: item.y, radius: item.radius }, (item.radius + 12) * magnet - item.radius);
  }
  return target;
}
