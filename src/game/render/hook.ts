import type { GameState } from '../state';
import { hookRange, traceHook } from '../targeting';
import { drawMineItem } from './items';
import { WINCH_OFFSET_Y } from './miner';

export function drawAimGuide(ctx: CanvasRenderingContext2D, g: GameState) {
  if (g.hookState !== 'swinging') return;
  const dx = Math.sin(g.hookAngle);
  const dy = Math.cos(g.hookAngle);
  const edge = hookRange(g, dx, dy, 0, 0);
  const first = traceHook(g, dx, dy, g.hookLength, hookRange(g, dx, dy));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.65;
  ctx.setLineDash([1, 8]);
  ctx.strokeStyle = first ? '#ffe5a470' : '#d9eaff5c';
  ctx.beginPath();
  ctx.moveTo(g.hookX + dx * 22, g.hookY + dy * 22);
  ctx.lineTo(g.minerX + dx * edge, g.minerY + dy * edge);
  ctx.stroke();
  ctx.setLineDash([]);
  if (first) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffe4a4b5';
    ctx.shadowColor = '#ffcd70';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(first.x, first.y, first.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRope(ctx: CanvasRenderingContext2D, g: GameState) {
  const winchY = g.minerY + WINCH_OFFSET_Y;
  const dx = g.hookX - g.minerX;
  const dy = g.hookY - winchY;
  const length = Math.hypot(dx, dy);
  if (length < 1) return;
  const strands = Math.max(1, Math.ceil(length / 6));
  const heavy = g.minerState === 'reeling_heavy';
  const bow = heavy ? Math.min(14, length * 0.05) * (0.54 + Math.sin(g.frame * 0.25) * 0.31) : 0;
  ctx.save();
  ctx.translate(g.minerX, winchY);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length / 2, bow, length, 0);
  ctx.strokeStyle = '#25160e';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#976137';
  ctx.lineWidth = 5.8;
  ctx.stroke();
  for (let strand = 0; strand < 2; strand++) {
    ctx.strokeStyle = strand ? '#6d472c' : '#e1ac65';
    ctx.lineWidth = strand ? 1.25 : 1.55;
    ctx.beginPath();
    for (let i = strand; i < strands; i += 2) {
      const t = i / strands;
      const x = t * length;
      const y = 2 * bow * t * (1 - t);
      ctx.moveTo(x, y + 2);
      ctx.lineTo(Math.min(length, x + 4), y - 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHook(ctx: CanvasRenderingContext2D, g: GameState, atlas: HTMLImageElement | null) {
  drawRope(ctx, g);
  const item = g.attachedItem;
  const open = !item && g.hookState !== 'reeling';
  const reach = item ? Math.max(13, item.radius * 0.87) : open ? 18 : 10;
  const depth = item ? item.radius * 0.9 + 14 : 21;
  ctx.save();
  ctx.translate(g.hookX, g.hookY);
  ctx.rotate(-g.hookAngle);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.quadraticCurveTo(3, 10, open ? 10 : 5, depth);
  ctx.lineTo(open ? 12 : 2, depth + 5);
  ctx.strokeStyle = '#15202a';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = '#8099a7';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  if (item) {
    if (g.extraItem) {
      ctx.save();
      ctx.translate(item.radius + g.extraItem.radius * 0.42, depth * 0.89);
      ctx.rotate(g.hookAngle);
      drawMineItem(ctx, 0, 0, g.extraItem, atlas, true);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, depth * 0.72);
    ctx.rotate(g.hookAngle);
    drawMineItem(ctx, 0, 0, item, atlas, true);
    ctx.restore();
  }

  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6, 4);
    ctx.quadraticCurveTo(side * reach * 1.14, depth * 0.47, side * reach, depth * 0.87);
    ctx.lineTo(side * reach * (open ? 0.74 : 0.51), depth * 1.08);
    ctx.strokeStyle = '#0e1720';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#7892a2';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 7, 4);
    ctx.quadraticCurveTo(side * reach * 0.91, depth * 0.47, side * reach * 0.82, depth * 0.83);
    ctx.strokeStyle = '#e3eef2';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  ctx.fillStyle = '#15202a';
  ctx.fillRect(-9, -6, 18, 14);
  ctx.fillStyle = '#b4c4cc';
  ctx.fillRect(-7, -5, 14, 5);
  ctx.fillStyle = '#677f90';
  ctx.fillRect(-7, 0, 14, 6);
  ctx.fillStyle = '#ffce79';
  ctx.fillRect(-2, 1, 4, 3);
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
