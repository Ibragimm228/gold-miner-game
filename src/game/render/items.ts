import type { MineItem } from '../../types';
import { MINERAL_BY_TYPE } from '../../gameData';
import { MINERAL_ATLAS_COLUMNS, MINERAL_ATLAS_ROWS, MINERAL_SPRITES } from '../../mineralSprites';

export function drawMineItem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  item: MineItem,
  atlas: HTMLImageElement | null,
  isAttached = false
) {
  ctx.save();
  ctx.translate(x, y);

  if (item.type === 'pig') {
    const direction = (item.vx ?? 1) >= 0 ? 1 : -1;
    const phase = item.motionPhase ?? 0;
    const stride = Math.sin(phase);
    ctx.scale(direction, 1);

    ctx.fillStyle = 'rgba(0, 0, 0, .3)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if ((item.alertTimer ?? 0) > 0) {
      ctx.fillStyle = 'rgba(202, 174, 135, .45)';
      ctx.beginPath();
      ctx.arc(-23 - Math.abs(stride) * 3, 9, 4, 0, Math.PI * 2);
      ctx.arc(-30 - Math.abs(stride) * 5, 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#8d4b56';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    [[-10, stride * 4], [7, -stride * 4]].forEach(([legX, offset]) => {
      ctx.beginPath();
      ctx.moveTo(legX, 7);
      ctx.lineTo(legX + offset, 15);
      ctx.stroke();
    });

    ctx.strokeStyle = '#c26d7b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.bezierCurveTo(-27, -8, -28, 3, -22, 3);
    ctx.bezierCurveTo(-19, 3, -20, -1, -23, 0);
    ctx.stroke();

    const body = ctx.createRadialGradient(5, -7, 2, -2, 0, 22);
    body.addColorStop(0, '#ffc0c1');
    body.addColorStop(0.58, '#dc8793');
    body.addColorStop(1, '#a75262');
    ctx.fillStyle = body;
    ctx.strokeStyle = '#723b45';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 19, 13, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cf7785';
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(12, -18);
    ctx.lineTo(18, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e9949e';
    ctx.beginPath();
    ctx.ellipse(14, 1, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f6adb2';
    ctx.beginPath();
    ctx.ellipse(22, 4, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9d4f5d';
    ctx.stroke();
    ctx.fillStyle = '#743b45';
    ctx.beginPath();
    ctx.arc(20, 4, 1.1, 0, Math.PI * 2);
    ctx.arc(24, 4, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#241b1d';
    ctx.beginPath();
    ctx.arc(16.5, -2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(17, -3.1, .65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#674128';
    ctx.strokeStyle = '#d7a55e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-10, -12, 14, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#7e572f';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.quadraticCurveTo(-3, -19, 2, -12);
    ctx.stroke();

    if (item.variant === 'gem') {
      ctx.shadowColor = '#64d9eb';
      ctx.shadowBlur = isAttached ? 0 : 9;
      ctx.fillStyle = '#7ce8f1';
      ctx.beginPath();
      ctx.moveTo(-3, -11);
      ctx.lineTo(2, -17);
      ctx.lineTo(7, -11);
      ctx.lineTo(2, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(2, -13, 1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f5c457';
      ctx.beginPath();
      ctx.arc(-3, -7, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9a621e';
      ctx.stroke();
    }

    if ((item.alertTimer ?? 0) > 0) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f6d36c';
      ctx.font = "bold 12px 'Russo One', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('!', 15, -22);
    }

    ctx.restore();
    return;
  }

  const type = item.type;
  const r = item.radius;
  const definition = MINERAL_BY_TYPE[type];
  const sprite = MINERAL_SPRITES[type];

  if (sprite && atlas?.complete && atlas.naturalWidth > 0) {
    const sourceWidth = atlas.naturalWidth / MINERAL_ATLAS_COLUMNS;
    const sourceHeight = atlas.naturalHeight / MINERAL_ATLAS_ROWS;
    const visualSize = r * (type === 'diamond' ? 3.3 : type === 'crown' ? 3.15 : 3.05);
    if (!isAttached) {
      ctx.shadowColor = definition.accent;
      ctx.shadowBlur = definition.rarity === 'legendary' ? 15 : definition.rarity === 'epic' ? 9 : 4;
    }
    if (type === 'alien_artifact') {
      const pulse = 1 + Math.sin(item.pulseTime ?? 0) * .08;
      ctx.scale(pulse, pulse);
    }
    if (type === 'dynamite_barrel' && item.fuseTime !== undefined && !isAttached) {
      const armedProgress = 1 - Math.max(0, item.fuseTime) / 42;
      ctx.save();
      ctx.globalAlpha = .28 + armedProgress * .45;
      ctx.strokeStyle = armedProgress > .65 ? '#ff6252' : '#ffc45d';
      ctx.lineWidth = 2 + armedProgress * 2;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -(item.pulseTime ?? 0) * 8;
      ctx.beginPath();
      ctx.arc(0, 0, 125, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.shadowColor = '#ff513f';
      ctx.shadowBlur = 8 + Math.sin(item.pulseTime ?? 0) * 5;
    }
    ctx.drawImage(
      atlas,
      sprite.column * sourceWidth,
      sprite.row * sourceHeight,
      sourceWidth,
      sourceHeight,
      -visualSize / 2,
      -visualSize / 2,
      visualSize,
      visualSize,
    );
    ctx.restore();
    return;
  }

  if (type === 'copper' || type === 'silver') {
    const matrix = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r * 1.1);
    matrix.addColorStop(0, '#73706b');
    matrix.addColorStop(0.55, '#494a48');
    matrix.addColorStop(1, '#292b2b');
    ctx.fillStyle = matrix;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.35);
    ctx.lineTo(-r * 0.35, -r);
    ctx.lineTo(r * 0.65, -r * 0.72);
    ctx.lineTo(r, r * 0.08);
    ctx.lineTo(r * 0.45, r * 0.9);
    ctx.lineTo(-r * 0.62, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.lineCap = 'round';
    ctx.shadowColor = item.color;
    ctx.shadowBlur = isAttached ? 0 : 5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.35);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.55, r * 0.65, -r * 0.25);
    ctx.moveTo(-r * 0.2, -r * 0.55);
    ctx.lineTo(r * 0.08, r * 0.58);
    ctx.stroke();
    ctx.fillStyle = definition.accent;
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.42, r * 0.13, 0, Math.PI * 2);
    ctx.arc(r * 0.45, -r * 0.17, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (['quartz', 'emerald', 'ruby', 'sapphire', 'amethyst'].includes(type)) {
    ctx.shadowColor = item.color;
    ctx.shadowBlur = isAttached ? 0 : 10;
    const positions = type === 'amethyst'
      ? [{ x: -0.55, y: 0.2, scale: 0.72, tilt: -0.28 }, { x: 0, y: 0, scale: 1, tilt: 0 }, { x: 0.55, y: 0.2, scale: 0.68, tilt: 0.3 }, { x: 0.2, y: 0.45, scale: 0.55, tilt: 0.15 }]
      : [{ x: -0.35, y: 0.25, scale: 0.65, tilt: -0.2 }, { x: 0, y: 0, scale: 1, tilt: 0 }, { x: 0.42, y: 0.28, scale: 0.58, tilt: 0.24 }];
    positions.forEach((crystal, index) => {
      ctx.save();
      ctx.translate(r * crystal.x, r * crystal.y);
      ctx.rotate(crystal.tilt);
      const height = r * 1.55 * crystal.scale;
      const width = r * 0.65 * crystal.scale;
      const gradient = ctx.createLinearGradient(-width, -height, width, height);
      gradient.addColorStop(0, definition.accent);
      gradient.addColorStop(0.42, item.color);
      gradient.addColorStop(1, '#242631');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, -height);
      ctx.lineTo(width, -height * 0.35);
      ctx.lineTo(width * 0.72, height * 0.65);
      ctx.lineTo(0, height);
      ctx.lineTo(-width * 0.72, height * 0.65);
      ctx.lineTo(-width, -height * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = index === 1 ? definition.accent : 'rgba(255,255,255,.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -height);
      ctx.lineTo(0, height);
      ctx.moveTo(-width, -height * 0.35);
      ctx.lineTo(width, -height * 0.35);
      ctx.stroke();
      ctx.restore();
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4a4542';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.78, r * 0.88, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'obsidian') {
    ctx.shadowColor = definition.accent;
    ctx.shadowBlur = isAttached ? 0 : 9;
    const gradient = ctx.createLinearGradient(-r, -r, r, r);
    gradient.addColorStop(0, '#9187aa');
    gradient.addColorStop(0.18, '#282734');
    gradient.addColorStop(0.65, '#0f1117');
    gradient.addColorStop(1, '#5d536e');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.72);
    ctx.lineTo(-r * 0.48, -r * 0.35);
    ctx.lineTo(-r * 0.12, -r);
    ctx.lineTo(r * 0.18, -r * 0.18);
    ctx.lineTo(r * 0.66, -r * 0.72);
    ctx.lineTo(r * 0.92, r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b49bd2';
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r);
    ctx.lineTo(r * 0.1, r * 0.58);
    ctx.lineTo(r * 0.66, -r * 0.72);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (type === 'amber') {
    ctx.shadowColor = '#f4a629';
    ctx.shadowBlur = isAttached ? 0 : 10;
    const gradient = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 1, 0, 0, r);
    gradient.addColorStop(0, '#fff2a8');
    gradient.addColorStop(0.35, '#efb13c');
    gradient.addColorStop(1, '#ad5b1f');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.8, -r * 0.75, r, r * 0.25, r * 0.25, r);
    ctx.bezierCurveTo(-r * 0.65, r * 0.82, -r, 0, 0, -r);
    ctx.fill();
    ctx.strokeStyle = '#663d24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.05);
    ctx.lineTo(r * 0.2, r * 0.2);
    ctx.moveTo(0, r * 0.08);
    ctx.lineTo(-r * 0.3, r * 0.38);
    ctx.moveTo(r * 0.08, r * 0.1);
    ctx.lineTo(r * 0.38, -r * 0.18);
    ctx.stroke();
    ctx.fillStyle = '#fff8c9';
    ctx.beginPath();
    ctx.arc(-r * 0.38, -r * 0.45, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'fossil_ammonite') {
    const stone = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
    stone.addColorStop(0, '#ead8bd');
    stone.addColorStop(0.48, item.color);
    stone.addColorStop(1, '#66533f');
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f5238';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let angle = 0; angle < Math.PI * 5.5; angle += 0.12) {
      const radius = r * 0.05 + angle * r * 0.052;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (angle === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * r * 0.48, Math.sin(angle) * r * 0.48);
      ctx.lineTo(Math.cos(angle) * r * 0.9, Math.sin(angle) * r * 0.9);
      ctx.stroke();
    }
  } else if (type === 'meteorite') {
    ctx.shadowColor = '#e96f3b';
    ctx.shadowBlur = isAttached ? 0 : 8;
    const rock = ctx.createRadialGradient(-r * 0.28, -r * 0.35, 2, 0, 0, r);
    rock.addColorStop(0, '#7d8388');
    rock.addColorStop(0.5, item.color);
    rock.addColorStop(1, '#202327');
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.18);
    ctx.lineTo(-r * 0.48, -r * 0.88);
    ctx.lineTo(r * 0.4, -r * 0.82);
    ctx.lineTo(r, -r * 0.1);
    ctx.lineTo(r * 0.58, r * 0.83);
    ctx.lineTo(-r * 0.55, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = definition.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.3);
    ctx.lineTo(-r * 0.2, -r * 0.1);
    ctx.lineTo(r * 0.15, r * 0.4);
    ctx.lineTo(r * 0.72, -r * 0.2);
    ctx.stroke();
    ctx.fillStyle = '#25282c';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.42, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.48, r * 0.28, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'star_fragment') {
    ctx.shadowColor = item.color;
    ctx.shadowBlur = isAttached ? 0 : 16;
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, definition.accent);
    glow.addColorStop(1, item.color);
    ctx.fillStyle = glow;
    ctx.beginPath();
    for (let index = 0; index < 12; index++) {
      const angle = -Math.PI / 2 + index * Math.PI / 6;
      const radius = index % 2 === 0 ? r : r * 0.4;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  } else if (type.includes('gold')) {
    ctx.fillStyle = item.color;
    ctx.beginPath();

    const seed = item.id.charCodeAt(0) + item.id.charCodeAt(1);
    const points = 7 + (seed % 4);

    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const variance = 1.0 + Math.sin(seed + i * 2.5) * 0.15;
      const px = Math.cos(angle) * r * variance;
      const py = Math.sin(angle) * r * variance;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < points; i += 2) {
      const angle1 = (i / points) * Math.PI * 2;
      const angle2 = ((i + 3) % points / points) * Math.PI * 2;
      ctx.moveTo(Math.cos(angle1) * r * 0.4, Math.sin(angle1) * r * 0.4);
      ctx.lineTo(Math.cos(angle2) * r * 0.95, Math.sin(angle2) * r * 0.95);
    }
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, Math.PI * 2);
    ctx.fill();

    if (!isAttached && Math.floor(Date.now() / 1500) % 2 === 0 && (seed % 3 === 0)) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.4, -r * 0.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

  } else if (type.includes('stone')) {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    const seed = item.id.charCodeAt(2) || 45;
    const points = 6 + (seed % 3);
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const variance = 1.0 + Math.cos(seed + i * 3.3) * 0.12;
      const px = Math.cos(angle) * r * variance;
      const py = Math.sin(angle) * r * variance;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(r * 0.1, r * 0.2);
    ctx.lineTo(r * 0.7, -r * 0.4);

    ctx.moveTo(-r * 0.2, r * 0.6);
    ctx.lineTo(r * 0.2, r * 0.1);
    ctx.stroke();

    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.arc(-r * 0.4, -r * 0.4, r * 0.2, 0, Math.PI * 2);
    ctx.fill();

  } else if (type === 'diamond') {
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = isAttached ? 0 : 8;

    const diamondGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
    diamondGrad.addColorStop(0, '#ffffff');
    diamondGrad.addColorStop(0.5, '#67e8f9');
    diamondGrad.addColorStop(1, '#0891b2');

    ctx.fillStyle = diamondGrad;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, -r * 0.2);
    ctx.lineTo(r * 0.6, r);
    ctx.lineTo(-r * 0.6, r);
    ctx.lineTo(-r, -r * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, -r * 0.2);
    ctx.lineTo(r, -r * 0.2);
    ctx.moveTo(0, -r * 0.2);
    ctx.lineTo(-r * 0.6, r);
    ctx.moveTo(0, -r * 0.2);
    ctx.lineTo(r * 0.6, r);
    ctx.stroke();

    if (!isAttached) {
      ctx.fillStyle = '#ffffff';
      ctx.save();
      ctx.translate(Math.sin(Date.now() * 0.005) * r * 0.5, -r * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

  } else if (type === 'bag') {
    const pulse = 1 + Math.sin(item.pulseTime ?? 0) * 0.035;
    ctx.scale(pulse, pulse);
    if (!isAttached) {
      ctx.shadowColor = '#b56de0';
      ctx.shadowBlur = 14 + Math.sin(item.pulseTime ?? 0) * 3;
    }
    ctx.fillStyle = 'rgba(20, 12, 25, .35)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.85, r * 0.95, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    const cloth = ctx.createLinearGradient(-r, -r, r, r);
    cloth.addColorStop(0, '#b68ad5');
    cloth.addColorStop(0.38, '#7953aa');
    cloth.addColorStop(1, '#422c67');
    ctx.fillStyle = cloth;
    ctx.strokeStyle = '#332044';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.92);
    ctx.quadraticCurveTo(-r * 0.12, -r * 0.66, -r * 0.7, -r * 0.32);
    ctx.bezierCurveTo(-r * 1.03, r * 0.02, -r * 0.95, r * 0.74, -r * 0.35, r * 0.93);
    ctx.quadraticCurveTo(0, r * 1.05, r * 0.42, r * 0.88);
    ctx.bezierCurveTo(r * 0.95, r * 0.67, r, r * 0.02, r * 0.64, -r * 0.34);
    ctx.quadraticCurveTo(r * 0.14, -r * 0.66, r * 0.34, -r * 0.94);
    ctx.quadraticCurveTo(0, -r * 0.77, -r * 0.3, -r * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#e2b95d';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.43, -r * 0.48);
    ctx.quadraticCurveTo(0, -r * 0.35, r * 0.46, -r * 0.5);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.22, -r * 0.43);
    ctx.quadraticCurveTo(r * 0.58, -r * 0.05, r * 0.7, r * 0.14);
    ctx.stroke();

    ctx.fillStyle = '#c89ae2';
    ctx.strokeStyle = '#d9b9ed';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-r * 0.34, -r * 0.02, r * 0.68, r * 0.58, 3);
    ctx.fill();
    ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fff2cf';
    ctx.font = `bold ${r * 0.72}px 'Russo One', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, r * 0.27);

    if (!isAttached) {
      const orbit = item.pulseTime ?? 0;
      ctx.fillStyle = '#f3ddff';
      ctx.beginPath();
      ctx.arc(Math.cos(orbit * 1.7) * r * 1.05, Math.sin(orbit * 1.7) * r * .75, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

  } else if (type === 'bone' || type === 'skull') {
    if (type === 'bone') {
      ctx.fillStyle = 'rgba(10, 8, 6, .35)';
      ctx.beginPath();
      ctx.ellipse(0, r * .55, r * 1.08, r * .3, 0, 0, Math.PI * 2);
      ctx.fill();
      const drawBone = (offsetX: number, offsetY: number, rotation: number, length: number) => {
        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.rotate(rotation);
        const bone = ctx.createLinearGradient(-length, -3, length, 3);
        bone.addColorStop(0, '#b8ad94');
        bone.addColorStop(.45, '#fff4d7');
        bone.addColorStop(1, '#9f947d');
        ctx.fillStyle = bone;
        ctx.strokeStyle = '#756d5e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-length, -3.2, length * 2, 6.4, 3);
        ctx.fill();
        ctx.stroke();
        [-length, length].forEach((end) => {
          ctx.beginPath();
          ctx.arc(end, -2.7, 3.6, 0, Math.PI * 2);
          ctx.arc(end, 2.7, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
      };
      drawBone(-1, 0, .55, r * .78);
      drawBone(1, 2, -.52, r * .72);
      drawBone(-2, -5, .08, r * .46);
    } else {
      const pulse = .55 + Math.sin(item.pulseTime ?? 0) * .25;
      if (!isAttached) {
        ctx.shadowColor = `rgba(211, 76, 63, ${pulse})`;
        ctx.shadowBlur = 10;
      }
      const ivory = ctx.createRadialGradient(-r * .3, -r * .45, 2, 0, 0, r);
      ivory.addColorStop(0, '#fff5dc');
      ivory.addColorStop(.58, '#d2c7ae');
      ivory.addColorStop(1, '#847a68');
      ctx.fillStyle = ivory;
      ctx.strokeStyle = '#625b4f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -r * 0.18, r * 0.82, Math.PI * 1.04, Math.PI * 1.96);
      ctx.quadraticCurveTo(r * .78, r * .22, r * .52, r * .62);
      ctx.lineTo(r * .28, r * .72);
      ctx.lineTo(-r * .3, r * .72);
      ctx.lineTo(-r * .56, r * .57);
      ctx.quadraticCurveTo(-r * .76, r * .2, -r * .82, -r * .18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#261d1b';
      ctx.beginPath();
      ctx.ellipse(-r * .3, -r * .08, r * .23, r * .27, -.18, 0, Math.PI * 2);
      ctx.ellipse(r * .3, -r * .08, r * .23, r * .27, .18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(240, 77, 60, ${.6 + pulse * .4})`;
      ctx.beginPath();
      ctx.arc(-r * .3, -r * .06, r * .08, 0, Math.PI * 2);
      ctx.arc(r * .3, -r * .06, r * .08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c5144';
      ctx.beginPath();
      ctx.moveTo(0, r * .1);
      ctx.lineTo(-r * .1, r * .32);
      ctx.lineTo(r * .1, r * .32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6d6253';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * .48, r * .49);
      ctx.lineTo(r * .48, r * .49);
      for (let tooth = -2; tooth <= 2; tooth++) {
        ctx.moveTo(tooth * r * .16, r * .48);
        ctx.lineTo(tooth * r * .16, r * .71);
      }
      ctx.stroke();

      ctx.strokeStyle = '#817661';
      ctx.beginPath();
      ctx.moveTo(-r * .2, -r * .8);
      ctx.lineTo(-r * .05, -r * .4);
      ctx.lineTo(r * .13, -r * .3);
      ctx.stroke();
    }

  } else if (type === 'dynamite_barrel') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-r * 0.7, -r, r * 1.4, r * 2);

    ctx.fillStyle = '#475569';
    ctx.fillRect(-r * 0.7, -r * 0.6, r * 1.4, 3.5);
    ctx.fillRect(-r * 0.7, r * 0.5, r * 1.4, 3.5);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(-r * 0.6, -r * 0.2, r * 1.2, 8);
    ctx.fillStyle = '#000000';
    ctx.font = `bold 7px 'Press Start 2P', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, -r * 0.03);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(6, -r - 10, 8, -r - 8);
    ctx.stroke();

    if (!isAttached) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(8, -r - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }

  } else if (type === 'treasure_chest') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-r * 0.9, -r * 0.4, r * 1.8, r * 1.1);

    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(0, -r * 0.3, r * 0.9, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-r * 0.7, -r * 0.8, 4, r * 1.5);
    ctx.fillRect(r * 0.7 - 4, -r * 0.8, 4, r * 1.5);

    ctx.fillRect(-5, -r * 0.2, 10, 10);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 1, 2, 0, Math.PI * 2);
    ctx.fill();

    if (!isAttached) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.5, 2, 0, Math.PI * 2);
      ctx.arc(r * 0.4, -r * 0.6, 2, 0, Math.PI * 2);
      ctx.fill();
    }

  } else if (type === 'alien_artifact') {
    const scale = 1.0 + Math.sin((item.pulseTime || 0) * 3) * 0.08;

    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = isAttached ? 0 : 12;

    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.moveTo(0, -r * scale);
    ctx.lineTo(r * 0.8 * scale, 0);
    ctx.lineTo(0, r * scale);
    ctx.lineTo(-r * 0.8 * scale, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * scale);
    ctx.lineTo(0, r * scale);
    ctx.moveTo(-r * 0.8 * scale, 0);
    ctx.lineTo(r * 0.8 * scale, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5 * scale, 0, Math.PI * 2);
    ctx.fill();

  } else if (type === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(-r, r * 0.5);
    ctx.lineTo(r, r * 0.5);
    ctx.lineTo(r * 0.9, -r * 0.5);
    ctx.lineTo(r * 0.4, 0);
    ctx.lineTo(0, -r * 0.8);
    ctx.lineTo(-r * 0.4, 0);
    ctx.lineTo(-r * 0.9, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, r * 0.2, r * 0.5, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -r * 0.8, 3, 0, Math.PI * 2);
    ctx.arc(-r * 0.9, -r * 0.5, 2.5, 0, Math.PI * 2);
    ctx.arc(r * 0.9, -r * 0.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(-r * 0.4, r * 0.35, 2.5, 0, Math.PI * 2);
    ctx.arc(r * 0.4, r * 0.35, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
