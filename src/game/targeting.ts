import type { MineItem } from '../types';
import type { GameState } from './state';

export function hookRange(g: GameState, dx: number, dy: number, marginX = 10, marginY = 20) {
  const side = dx > 0 ? (g.width - marginX - g.minerX) / dx : dx < 0 ? (marginX - g.minerX) / dx : Infinity;
  return Math.min(side, (g.height - marginY - g.minerY) / dy, g.maxHookLength);
}

export function traceHook(g: GameState, dx: number, dy: number, from: number, to: number): MineItem | null {
  if (from > to) return null;
  let target: MineItem | null = null;
  let nearest = to;
  for (const item of g.items) {
    if (item.isCollected || item.isBlownUp || item.fuseTime !== undefined) continue;
    const x = item.x - g.minerX;
    const y = item.y - g.minerY;
    const across = x * dy - y * dx;
    const radius = item.radius + 12;
    if (Math.abs(across) >= radius) continue;
    const along = x * dx + y * dy;
    const halfChord = Math.sqrt(radius * radius - across * across);
    const entry = Math.max(from, along - halfChord);
    if (along + halfChord < from || entry > nearest || (target && entry === nearest)) continue;
    nearest = entry;
    target = item;
  }
  return target;
}
