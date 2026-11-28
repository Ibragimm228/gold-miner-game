import type { VisualEffect } from '../../types';

export function drawEffects(ctx: CanvasRenderingContext2D, effects: VisualEffect[]) {
  effects.forEach((eff) => {
    ctx.save();

    if (eff.type === 'spark') {
      ctx.fillStyle = eff.color;
      ctx.globalAlpha = eff.life;
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, 2.5 * eff.life, 0, Math.PI * 2);
      ctx.fill();
    } else if (eff.type === 'smoke') {
      ctx.fillStyle = eff.color;
      ctx.globalAlpha = eff.life * 0.7;
      ctx.beginPath();
      const smokeRadius = 8 + (1.0 - eff.life) * 20;
      ctx.arc(eff.x, eff.y, smokeRadius, 0, Math.PI * 2);
      ctx.fill();
    } else if (eff.type === 'score') {
      ctx.fillStyle = eff.color;
      ctx.globalAlpha = Math.min(1.0, eff.life * 1.5);
      ctx.font = `bold ${eff.fontSize || 13}px 'Rubik', sans-serif`;
      ctx.textAlign = 'center';

      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 4;
      const age = (1 - eff.life) * eff.maxLife;
      const pop = age < 5 ? 0.66 + (age / 5) * 0.52 : age < 11 ? 1.18 - ((age - 5) / 6) * 0.18 : 1;
      ctx.translate(eff.x, eff.y);
      ctx.scale(pop, pop);
      ctx.fillText(eff.text || '', 0, 0);
    }

    ctx.restore();
  });
}
