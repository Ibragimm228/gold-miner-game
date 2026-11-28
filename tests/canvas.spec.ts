import { expect, test } from '@playwright/test';

test('рендерит шахту с кэшированным фоном и не запрашивает кадры на паузе', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.evaluate(() => {
    const counts = { frames: 0, backgrounds: 0 };
    Object.assign(window, { canvasCounts: counts });
    const requestFrame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      counts.frames += 1;
      return requestFrame(callback);
    };
    const addColorStop = CanvasGradient.prototype.addColorStop;
    CanvasGradient.prototype.addColorStop = function (offset, color) {
      if (color === 'rgba(4, 6, 8, .04)') counts.backgrounds += 1;
      return addColorStop.call(this, offset, color);
    };
  });
  const counts = () => page.evaluate(() =>
    (window as Window & { canvasCounts?: { frames: number; backgrounds: number } }).canvasCounts!,
  );

  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect(page.locator('.level-intro')).toBeHidden();
  const playing = await counts();
  expect(playing.backgrounds).toBeGreaterThan(0);
  await expect.poll(async () => (await counts()).frames).toBeGreaterThan(playing.frames + 4);
  expect((await counts()).backgrounds).toBe(playing.backgrounds);

  await page.getByRole('button', { name: /Пауза/ }).click();
  await expect(page.getByText('Таймер и шахта остановлены')).toBeVisible();
  const paused = await counts();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: viewport.height + 64 });
  await expect.poll(async () => (await counts()).backgrounds).toBeGreaterThan(paused.backgrounds);
  expect((await counts()).frames).toBe(paused.frames);

  await page.getByRole('button', { name: /Продолжить/ }).click();
  await expect.poll(async () => (await counts()).frames).toBeGreaterThan(paused.frames);
});
