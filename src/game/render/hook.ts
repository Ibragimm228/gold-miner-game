import type { GameState } from '../state';
import { drawMineItem } from './items';

export function drawHook(ctx: CanvasRenderingContext2D, g: GameState, atlas: HTMLImageElement | null) {
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(g.minerX, g.minerY);
  ctx.lineTo(g.hookX, g.hookY);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(g.hookX, g.hookY, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(g.hookX, g.hookY);
  ctx.rotate(-g.hookAngle);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;

  const clawSpread = g.hookState === 'shooting' ? 0.4 : (g.attachedItem ? 0.08 : 0.25);

  ctx.beginPath();
  ctx.arc(-6, 5, 12, Math.PI * (0.5 - clawSpread), Math.PI * (1.1 - clawSpread));
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(-15, 12);
  ctx.lineTo(-12, 18);
  ctx.lineTo(-8, 14);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(6, 5, 12, Math.PI * (0.5 + clawSpread), Math.PI * (-0.1 + clawSpread), true);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(15, 12);
  ctx.lineTo(12, 18);
  ctx.lineTo(8, 14);
  ctx.fill();

  if (g.attachedItem) {
    ctx.restore();
    ctx.save();
    ctx.translate(g.hookX, g.hookY + 12);
    drawMineItem(ctx, 0, 0, g.attachedItem, atlas, true);
  }
  ctx.restore();
}

export function drawThrownDynamite(ctx: CanvasRenderingContext2D, g: GameState) {
  if (g.dynamiteThrown) {
    const dynX = g.minerX + (g.hookX - g.minerX) * g.dynamiteProgress;
    const dynY = g.minerY + (g.hookY - g.minerY) * g.dynamiteProgress;

    ctx.save();
    ctx.translate(dynX, dynY);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-4, -8, 8, 16);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, -2, 8, 3);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(4, -14, 6, -12);
    ctx.stroke();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(6, -12, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
