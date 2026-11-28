import type { GameState } from '../state';
import { MINERAL_BY_TYPE } from '../../gameData';
import type { BackgroundLayer } from './background';
import { drawAimGuide, drawHook, drawThrownDynamite } from './hook';
import { drawMinerCharacter, drawWinch } from './miner';
import { drawMineItem } from './items';
import { drawEffects } from './effects';
import { drawDarkness, drawDust, drawItemGlow, drawLanterns, drawPayoutFlash, drawResonance } from './lighting';
import { goldRushActive, resonanceWave } from '../cave';
import { drawCaveThreats } from './cave';

interface SceneImages {
  cave: HTMLImageElement | null;
  miner: HTMLImageElement | null;
  atlas: HTMLImageElement | null;
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  images: SceneImages,
  background: BackgroundLayer,
  scale: number,
  metalDetector: boolean,
) {
  ctx.clearRect(0, 0, g.width, g.height);
  ctx.save();
  if (g.screenShake > 0) {
    const dx = Math.sin(g.frame * 2.4) * g.screenShake * 0.62;
    const dy = Math.cos(g.frame * 1.7) * g.screenShake * 0.43;
    ctx.translate(dx, dy);
  }

  background.draw(ctx, g.width, g.height, scale, images.cave);
  drawLanterns(ctx, g);
  drawDust(ctx, g, false);
  drawAimGuide(ctx, g);
  const wave = g.caveEvent === 'resonance' ? resonanceWave(g) : null;

  g.items.forEach((item, index) => {
    if (item.isCollected || item.isBlownUp) return;

    if (metalDetector && MINERAL_BY_TYPE[item.type].category === 'metal') {
      ctx.save();
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawItemGlow(ctx, item, item.x, item.y, g.frame, index);
    drawMineItem(ctx, item.x, item.y, item, images.atlas);
    if (wave !== null && MINERAL_BY_TYPE[item.type].category === 'gem') drawResonance(ctx, item, wave);
  });

  drawCaveThreats(ctx, g);
  drawHook(ctx, g, images.atlas);
  drawThrownDynamite(ctx, g);
  drawMinerCharacter(ctx, g, images.miner);
  drawWinch(ctx, g);
  drawDust(ctx, g, true);
  if (g.caveEvent === 'darkness') drawDarkness(ctx, g);
  if (goldRushActive(g)) {
    ctx.fillStyle = '#f4a52e39';
    ctx.fillRect(0, 0, g.width, g.height);
  }
  drawPayoutFlash(ctx, g);
  drawEffects(ctx, g.effects);
  ctx.restore();
}
