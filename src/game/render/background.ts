export class BackgroundLayer {
  private cache: {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    scale: number;
    cave: HTMLImageElement | null;
  } | null = null;

  draw(ctx: CanvasRenderingContext2D, width: number, height: number, scale: number, image: HTMLImageElement | null) {
    const cave = image?.complete && image.naturalWidth > 0 ? image : null;
    const pixelWidth = width * scale;
    const pixelHeight = height * scale;
    let cached = this.cache;

    if (!cached || cached.width !== width || cached.height !== height || cached.scale !== scale || cached.cave !== cave) {
      const canvas = cached?.canvas ?? document.createElement('canvas');
      canvas.width = Math.ceil(pixelWidth);
      canvas.height = Math.ceil(pixelHeight);
      const offscreen = canvas.getContext('2d');
      if (!offscreen) {
        drawBackground(ctx, width, height, cave);
        return;
      }

      offscreen.setTransform(scale, 0, 0, scale, 0, 0);
      offscreen.imageSmoothingQuality = 'high';
      drawBackground(offscreen, width, height, cave);
      cached = { canvas, width, height, scale, cave };
      this.cache = cached;
    }

    ctx.drawImage(cached.canvas, 0, 0, pixelWidth, pixelHeight, 0, 0, width, height);
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, cave: HTMLImageElement | null) {
  if (cave) {
    const imageAspect = cave.naturalWidth / cave.naturalHeight;
    const worldAspect = width / height;
    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = cave.naturalWidth;
    let sourceHeight = cave.naturalHeight;
    if (imageAspect > worldAspect) {
      sourceWidth = cave.naturalHeight * worldAspect;
      sourceX = (cave.naturalWidth - sourceWidth) / 2;
    } else {
      sourceHeight = cave.naturalWidth / worldAspect;
      sourceY = (cave.naturalHeight - sourceHeight) / 2;
    }
    ctx.drawImage(cave, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
  } else {
    const fallback = ctx.createLinearGradient(0, 0, 0, height);
    fallback.addColorStop(0, '#18232f');
    fallback.addColorStop(1, '#0a0908');
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, width, height);
  }
  const depthShade = ctx.createLinearGradient(0, 0, 0, height);
  depthShade.addColorStop(0, 'rgba(4, 6, 8, .04)');
  depthShade.addColorStop(.48, 'rgba(4, 6, 8, .12)');
  depthShade.addColorStop(1, 'rgba(4, 6, 8, .32)');
  ctx.fillStyle = depthShade;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.5, height * 0.48);
  ctx.scale(width * 0.68, height * 0.78);
  const vignette = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 1);
  vignette.addColorStop(0, 'rgba(2, 5, 9, .04)');
  vignette.addColorStop(0.52, 'rgba(2, 5, 9, .14)');
  vignette.addColorStop(1, 'rgba(2, 4, 9, .68)');
  ctx.fillStyle = vignette;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
