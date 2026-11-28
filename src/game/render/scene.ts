import type { GameState } from '../state';
import { MINERAL_BY_TYPE } from '../../gameData';
import type { BackgroundLayer } from './background';
import { drawHook, drawThrownDynamite } from './hook';
import { drawMinerCharacter } from './miner';
import { drawMineItem } from './items';
import { drawEffects } from './effects';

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
  ctx.save();
  if (g.screenShake > 0) {
    const dx = (Math.random() - 0.5) * g.screenShake;
    const dy = (Math.random() - 0.5) * g.screenShake;
    ctx.translate(dx, dy);
  }

  ctx.clearRect(0, 0, g.width, g.height);
  background.draw(ctx, g.width, g.height, scale, images.cave);
  drawHook(ctx, g, images.atlas);
  drawThrownDynamite(ctx, g);
  drawMinerCharacter(ctx, g, images.miner);

  g.items.forEach((item) => {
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

    drawMineItem(ctx, item.x, item.y, item, images.atlas);
  });

  drawEffects(ctx, g.effects);
  ctx.restore();
}
