import { threatPosition } from '../cave';
import type { GameState } from '../state';

function drawBat(ctx: CanvasRenderingContext2D, wing: number) {
  ctx.fillStyle = '#2f164b';
  ctx.strokeStyle = '#caa7ef';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-12, -16 * wing, -30, -6 * wing);
  ctx.quadraticCurveTo(-22, 1, -22, 9);
  ctx.quadraticCurveTo(-14, 3, -8, 13);
  ctx.quadraticCurveTo(0, 20, 8, 13);
  ctx.quadraticCurveTo(14, 3, 22, 9);
  ctx.quadraticCurveTo(22, 1, 30, -6 * wing);
  ctx.quadraticCurveTo(12, -16 * wing, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb0db';
  ctx.fillRect(-4, 5, 2, 2);
  ctx.fillRect(2, 5, 2, 2);
}

function drawGas(ctx: CanvasRenderingContext2D, frame: number) {
  for (let index = 0; index < 9; index++) {
    const phase = frame * 0.032 + index * 2.4;
    ctx.fillStyle = index % 2 ? '#8bdd7866' : '#72bb454a';
    ctx.beginPath();
    ctx.ellipse(Math.sin(phase) * 21, Math.cos(phase * 1.2) * 14, 14 - index * 0.65, 9, phase, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, flash: number, hits: number, frame: number) {
  ctx.shadowColor = '#ffbc43';
  ctx.shadowBlur = 23 + Math.sin(frame / 23) * 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.lineTo(-22, -43);
  ctx.lineTo(-48, -25);
  ctx.lineTo(-44, 10);
  ctx.lineTo(-18, 42);
  ctx.lineTo(0, 52);
  ctx.lineTo(25, 35);
  ctx.lineTo(44, 8);
  ctx.lineTo(48, -25);
  ctx.lineTo(23, -43);
  ctx.closePath();
  ctx.fillStyle = '#3a252b';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#d9984f';
  ctx.lineWidth = 3;
  ctx.stroke();

  const faces: [string, number[]][] = [
    ['#c77629', [-39, -21, -22, -35, -9, -19, -25, 10]],
    ['#fae08a', [-22, -35, 0, -21, 23, -35, 11, 7, -25, 10]],
    ['#e59633', [23, -35, 40, -22, 31, 10, 11, 7]],
    ['#af5727', [-25, 10, 11, 7, 2, 42]],
    ['#ffbe4c', [11, 7, 31, 10, 2, 42]],
  ];
  for (const [color, points] of faces) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
    ctx.closePath();
    ctx.fillStyle = flash % 6 >= 3 ? '#ffefb5' : color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5f321d';
    ctx.stroke();
  }
  for (let index = 0; index < 3; index++) {
    ctx.fillStyle = index < 3 - hits ? '#ffc659' : '#5f4142';
    ctx.fillRect((index - 1) * 27 - 11, -61, 22, 5);
  }
}

export function drawCaveThreats(ctx: CanvasRenderingContext2D, g: GameState) {
  for (const threat of g.threats) {
    if (!threat.active) continue;
    const { x, y } = threatPosition(g, threat);
    ctx.save();
    ctx.translate(x, y);
    if (threat.kind === 'bat') drawBat(ctx, 0.68 + Math.sin(g.caveFrame * 0.35 + threat.phase) * 0.55);
    else if (threat.kind === 'gas') drawGas(ctx, g.caveFrame + threat.phase * 30);
    else drawBoss(ctx, threat.flash, threat.hits, g.caveFrame);
    ctx.restore();
  }
}
