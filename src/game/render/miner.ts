import type { GameState } from '../state';

export const WINCH_OFFSET_Y = -11;

export function drawWinch(ctx: CanvasRenderingContext2D, g: GameState) {
  ctx.save();
  ctx.translate(g.minerX, g.minerY + WINCH_OFFSET_Y);
  ctx.fillStyle = '#171d22';
  ctx.beginPath();
  ctx.roundRect(-13, -7, 26, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#82583b';
  ctx.fillRect(-9, -5, 18, 10);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-9, -5, 18, 10);
  ctx.clip();
  ctx.strokeStyle = '#bd925e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const twist = (g.drumAngle * 7) % 6;
  for (let x = -20 + twist; x <= 12; x += 6) {
    ctx.moveTo(x, 6);
    ctx.lineTo(x + 8, -6);
  }
  ctx.stroke();
  ctx.restore();
  for (const x of [-10, 10]) {
    ctx.fillStyle = '#67747a';
    ctx.beginPath();
    ctx.ellipse(x, 0, 2.3, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8a891';
    ctx.fillRect(x - 1, -5, 2, 2);
  }
  ctx.restore();
}

export function drawMinerCharacter(ctx: CanvasRenderingContext2D, g: GameState, sprite: HTMLImageElement | null) {
  if (sprite?.complete && sprite.naturalWidth > 0) {
    ctx.save();
    const heavyShake = g.minerState === 'reeling_heavy' ? Math.sin(g.sweatTimer * 9) * 1.4 : 0;
    const celebrationLift = g.minerState === 'cheering' ? -3 : 0;
    ctx.translate(g.minerX + heavyShake, celebrationLift);
    ctx.shadowColor = g.tempStrengthPulls > 0 ? '#f4c35b' : 'rgba(0, 0, 0, .65)';
    ctx.shadowBlur = g.tempStrengthPulls > 0 ? 16 : 8;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(sprite, -39, 1, 78, 117);
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#334155';
  ctx.fillRect(g.minerX - 25, g.minerY - 14, 50, 20);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(g.minerX - 22, g.minerY - 8, 44, 12);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(g.minerX - 16, g.minerY + 7, 7, 0, Math.PI * 2);
  ctx.arc(g.minerX + 16, g.minerY + 7, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(g.minerX - 16, g.minerY + 7, 3, 0, Math.PI * 2);
  ctx.arc(g.minerX + 16, g.minerY + 7, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(g.minerX - 12, g.minerY - 14);
  ctx.lineTo(g.minerX + 12, g.minerY - 14);
  ctx.lineTo(g.minerX + 8, g.minerY - 35);
  ctx.lineTo(g.minerX - 8, g.minerY - 35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffedd5';
  ctx.beginPath();
  ctx.arc(g.minerX, g.minerY - 42, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(g.minerX, g.minerY - 41, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(g.minerX - 8, g.minerY - 41);
  ctx.quadraticCurveTo(g.minerX, g.minerY - 30, g.minerX + 8, g.minerY - 41);
  ctx.quadraticCurveTo(g.minerX, g.minerY - 34, g.minerX - 8, g.minerY - 41);
  ctx.fill();

  ctx.fillStyle = '#b45309';
  ctx.fillRect(g.minerX - 5, g.minerY - 42, 10, 2.5);

  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(g.minerX, g.minerY - 49, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(g.minerX - 12, g.minerY - 50, 24, 2.5);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(g.minerX - 3, g.minerY - 55, 6, 5);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(g.minerX, g.minerY - 52, 2, 0, Math.PI * 2);
  ctx.fill();

  if (g.tempStrengthPulls > 0) {
    ctx.save();
    ctx.shadowColor = '#eab308';
    ctx.shadowBlur = 15;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 32, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';

  const state = g.minerState;
  if (state === 'throwing') {
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 24);
    ctx.lineTo(g.minerX - 2, g.minerY - 14);
    ctx.moveTo(g.minerX + 8, g.minerY - 24);
    ctx.lineTo(g.minerX + 2, g.minerY - 14);
    ctx.stroke();

    ctx.fillStyle = '#000';
    ctx.fillRect(g.minerX - 4, g.minerY - 45, 1.5, 2);
    ctx.fillRect(g.minerX + 2, g.minerY - 45, 1.5, 2);
  }
  else if (state === 'reeling_heavy') {
    const crankAngle = Date.now() * 0.015;
    const armX = g.minerX + Math.sin(crankAngle) * 6;
    const armY = g.minerY - 22 + Math.cos(crankAngle) * 6;

    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 26);
    ctx.lineTo(armX, armY);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.minerX + 2, g.minerY - 22);
    ctx.lineTo(g.minerX + 12, g.minerY - 22);
    ctx.lineTo(g.minerX + 12, g.minerY - 14);
    ctx.stroke();

    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 42, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 41);
    ctx.quadraticCurveTo(g.minerX, g.minerY - 30, g.minerX + 8, g.minerY - 41);
    ctx.quadraticCurveTo(g.minerX, g.minerY - 34, g.minerX - 8, g.minerY - 41);
    ctx.fill();

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.minerX - 5, g.minerY - 45);
    ctx.lineTo(g.minerX - 2, g.minerY - 43);
    ctx.moveTo(g.minerX + 5, g.minerY - 45);
    ctx.lineTo(g.minerX + 2, g.minerY - 43);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(g.minerX - 3, g.minerY - 39, 6, 2);

    ctx.fillStyle = '#38bdf8';
    const numDrops = 3;
    for (let i = 0; i < numDrops; i++) {
      const dropX = g.minerX + (i % 2 === 0 ? -16 : 16) + Math.sin(g.sweatTimer + i) * 3;
      const dropY = g.minerY - 40 + (i * 4) % 12;
      ctx.beginPath();
      ctx.arc(dropX, dropY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  else if (state === 'cheering') {
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 26);
    ctx.lineTo(g.minerX - 16, g.minerY - 45);
    ctx.moveTo(g.minerX + 8, g.minerY - 26);
    ctx.lineTo(g.minerX + 16, g.minerY - 45);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(g.minerX - 4, g.minerY - 44, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(g.minerX + 4, g.minerY - 44, 1.5, 0, Math.PI, true);
    ctx.stroke();

    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 39, 4, 0, Math.PI);
    ctx.fill();

    const starAngle = Date.now() * 0.008;
    ctx.fillStyle = '#facc15';
    ctx.save();
    ctx.translate(g.minerX + 18, g.minerY - 54);
    ctx.rotate(starAngle);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      ctx.lineTo(0, -6);
      ctx.rotate(Math.PI * 2 / 5 * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  else if (state === 'crying') {
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 26);
    ctx.lineTo(g.minerX - 10, g.minerY - 48);
    ctx.moveTo(g.minerX + 8, g.minerY - 26);
    ctx.lineTo(g.minerX + 10, g.minerY - 48);
    ctx.stroke();

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.minerX - 5, g.minerY - 44);
    ctx.lineTo(g.minerX - 2, g.minerY - 44);
    ctx.moveTo(g.minerX + 2, g.minerY - 44);
    ctx.lineTo(g.minerX + 5, g.minerY - 44);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 38, 4.5, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#60a5fa';
    const tearY = g.minerY - 40 + (Date.now() % 400) * 0.04;
    ctx.beginPath();
    ctx.arc(g.minerX - 4, tearY, 2, 0, Math.PI * 2);
    ctx.arc(g.minerX + 4, tearY + 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  else {
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 26);
    ctx.lineTo(g.minerX - 4, g.minerY - 18);
    ctx.moveTo(g.minerX + 8, g.minerY - 26);
    ctx.lineTo(g.minerX + 4, g.minerY - 18);
    ctx.stroke();

    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(g.minerX - 3.5, g.minerY - 44, 1.2, 0, Math.PI * 2);
    ctx.arc(g.minerX + 3.5, g.minerY - 44, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 40, 2.5, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
}
