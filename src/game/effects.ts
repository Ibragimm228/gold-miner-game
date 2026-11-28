import type { GameState } from './state';
import type { VisualEffect } from '../types';

const MAX_EFFECTS = 144;

export function addEffect(g: GameState, effect: VisualEffect) {
  if (g.effects.length >= MAX_EFFECTS) g.effects.shift();
  g.effects.push(effect);
}

export function updateEffects(g: GameState) {
  g.effects.forEach((eff) => {
    eff.x += eff.vx;
    eff.y += eff.vy;
    eff.life -= 1 / eff.maxLife;
  });
  g.effects = g.effects.filter((eff) => eff.life > 0);
}

export function createSparks(g: GameState, x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.0 + Math.random() * 2.5;
    addEffect(g, {
      id: Math.random().toString(),
      x,
      y,
      type: 'spark',
      color,
      life: 1.0,
      maxLife: 15 + Math.random() * 15,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    });
  }
}

export function createExplosionParticles(g: GameState, x: number, y: number) {
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.5 + Math.random() * 1.5;
    addEffect(g, {
      id: Math.random().toString(),
      x,
      y,
      type: 'smoke',
      color: '#475569',
      life: 1.0,
      maxLife: 30 + Math.random() * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5,
    });
  }

  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.0 + Math.random() * 4.0;
    const fireColors = ['#f97316', '#ef4444', '#facc15', '#ffffff'];
    const color = fireColors[Math.floor(Math.random() * fireColors.length)];

    addEffect(g, {
      id: Math.random().toString(),
      x,
      y,
      type: 'spark',
      color,
      life: 1.0,
      maxLife: 20 + Math.random() * 15,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    });
  }
}
