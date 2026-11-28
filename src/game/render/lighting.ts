import type { MineItem } from '../../types';
import { getRareTier, RARITY_COLORS } from '../rarity';
import type { GameState } from '../state';

const GLOWS = {
  ...RARITY_COLORS,
  lamp: '#ffa04b',
  beam: '#ffdc91',
  flash: '#ffeab8',
};
type Glow = keyof typeof GLOWS;
const sprites = new Map<Glow, HTMLCanvasElement>();
let darknessLayer: HTMLCanvasElement | undefined;

function glowSprite(kind: Glow) {
  const cached = sprites.get(kind);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const color = GLOWS[kind];
  const gradient = ctx.createRadialGradient(96, 96, 0, 96, 96, 96);
  gradient.addColorStop(0, `${color}d9`);
  gradient.addColorStop(0.3, `${color}65`);
  gradient.addColorStop(0.65, `${color}21`);
  gradient.addColorStop(1, `${color}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 192, 192);
  sprites.set(kind, canvas);
  return canvas;
}

function drawGlow(ctx: CanvasRenderingContext2D, kind: Glow, x: number, y: number, rx: number, ry: number) {
  const sprite = glowSprite(kind);
  if (sprite) ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
}

export function drawLanterns(ctx: CanvasRenderingContext2D, g: GameState) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.72 + Math.sin(g.frame * 0.044) * 0.055;
  drawGlow(ctx, 'lamp', g.minerX, g.minerY - 35, Math.min(300, g.width * 0.49), 205);
  ctx.translate(g.hookX, g.hookY);
  ctx.rotate(-g.hookAngle);
  ctx.globalAlpha = 0.56;
  drawGlow(ctx, 'beam', 0, 51, 70, 113);
  ctx.globalAlpha = 0.62;
  drawGlow(ctx, 'beam', 0, 0, 37, 31);
  ctx.restore();
}

export function drawDarkness(ctx: CanvasRenderingContext2D, g: GameState) {
  darknessLayer ??= document.createElement('canvas');
  const width = Math.ceil(g.width);
  const height = Math.ceil(g.height);
  if (darknessLayer.width !== width || darknessLayer.height !== height) {
    darknessLayer.width = width;
    darknessLayer.height = height;
  }
  const mask = darknessLayer.getContext('2d');
  if (!mask) return;
  mask.clearRect(0, 0, width, height);
  mask.fillStyle = '#030209fa';
  mask.fillRect(0, 0, width, height);
  mask.save();
  mask.globalCompositeOperation = 'destination-out';
  const lamp = glowSprite('lamp');
  const beam = glowSprite('beam');
  if (lamp) {
    for (let pass = 0; pass < 3; pass++) mask.drawImage(lamp, g.minerX - 155, g.minerY - 148, 310, 245);
  }
  if (beam) {
    mask.translate(g.hookX, g.hookY);
    mask.rotate(-g.hookAngle);
    for (let pass = 0; pass < 3; pass++) mask.drawImage(beam, -64, -53, 128, 224);
  }
  mask.restore();
  ctx.drawImage(darknessLayer, 0, 0, g.width, g.height);
}

export function drawResonance(ctx: CanvasRenderingContext2D, item: MineItem, wave: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.18 + 0.67 * wave;
  const radius = item.radius * (1.6 + wave);
  drawGlow(ctx, 'rare', item.x, item.y, radius, radius);
  ctx.restore();
}

export function drawItemGlow(ctx: CanvasRenderingContext2D, item: MineItem, x: number, y: number, frame: number, index: number) {
  const rarity = getRareTier(item);
  if (!rarity) return;
  const phase = (frame + index * 79) % 220;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.61 + 0.12 * Math.sin(frame * 0.035 + index);
  const size = Math.max(31, item.radius * 2.25);
  drawGlow(ctx, rarity, x, y, size, size);
  if (phase < 24) {
    const pointX = x + item.radius * 0.75;
    const pointY = y - item.radius * 0.72;
    const size = Math.sin(phase / 24 * Math.PI) * 9;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = RARITY_COLORS[rarity];
    ctx.beginPath();
    ctx.moveTo(pointX, pointY - size);
    ctx.lineTo(pointX + 2, pointY - 2);
    ctx.lineTo(pointX + size * 0.66, pointY);
    ctx.lineTo(pointX + 2, pointY + 2);
    ctx.lineTo(pointX, pointY + size);
    ctx.lineTo(pointX - 2, pointY + 2);
    ctx.lineTo(pointX - size * 0.66, pointY);
    ctx.lineTo(pointX - 2, pointY - 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDust(ctx: CanvasRenderingContext2D, g: GameState, foreground: boolean) {
  ctx.save();
  ctx.fillStyle = foreground ? '#ffe5ae' : '#bccddd';
  const count = foreground ? 12 : 25;
  for (let i = 0; i < count; i++) {
    const depth = foreground ? 1 : 0.43;
    const pad = 20;
    const x = ((i * 0.618033 * g.width + g.frame * 0.21 * depth + (foreground ? 103 : 0)) % (g.width + pad * 2)) - pad;
    const y = (i * 0.381966 * g.height + g.height + Math.sin(g.frame * 0.009 + i) * 15 * depth) % g.height;
    ctx.globalAlpha = (0.24 + Math.sin(g.frame * 0.028 + i) * 0.11) * depth;
    ctx.beginPath();
    ctx.arc(x, y, (0.8 + (i % 4) * 0.44) * depth, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPayoutFlash(ctx: CanvasRenderingContext2D, g: GameState) {
  if (!g.payoutFlash) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = g.payoutFlash / 15;
  drawGlow(ctx, g.payoutTier ?? 'flash', g.minerX, g.minerY - 6, 100, 81);
  ctx.restore();
}
