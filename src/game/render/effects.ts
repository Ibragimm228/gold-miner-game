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
      ctx.fillText(eff.text || '', eff.x, eff.y);
    }

    ctx.restore();
  });
}
