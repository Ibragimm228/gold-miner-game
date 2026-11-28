import { expect, test } from '@playwright/test';
import { getLevelBonus, getLevelConfig } from '../src/gameData';
import type { GameState } from '../src/game/state';

const plan = getLevelConfig(1, 'medium');
const saveKey = 'aurum_depths_save_v2';

test('подсказки учитывают сенсорный экран, а досрочный подъём выплачивает премию', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  const intro = page.locator('.level-intro');
  await expect(intro.getByText(isMobile ? /Коснись шахты/ : /Клик или пробел/)).toBeVisible();
  await expect(intro.getByText(isMobile ? /Клик или пробел/ : /Коснись шахты/)).toBeHidden();
  await intro.click();

  const dynamite = page.getByRole('button', { name: 'Динамит', exact: true });
  const extract = page.getByRole('button', { name: /Подняться наверх/ });
  await expect(dynamite).toBeDisabled();
  await expect(extract).toHaveCount(0);
  const initialMoney = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).stats.money as number, saveKey);

  await page.evaluate((goal) => {
    const game = (window as Window & { __AURUM_DEBUG_STATE__?: GameState }).__AURUM_DEBUG_STATE__!;
    const gold = game.items.find(({ type }) => type === 'gold_small')!;
    game.items = [
      { ...gold, id: 'far', x: game.minerX, y: game.minerY + 260, value: 0 },
      { ...gold, id: 'near', x: game.minerX, y: game.minerY + 145, weight: 5 },
    ];
    game.hookAngle = 0;
    game.swingSpeed = 0;
    game.moneyEarnedThisLevel = goal - gold.value;
  }, plan.goal);
  await page.getByRole('button', { name: /Запустить крюк/ }).click();
  await expect(dynamite).toBeEnabled();
  expect(await page.evaluate(() => (window as Window & { __AURUM_DEBUG_STATE__?: GameState }).__AURUM_DEBUG_STATE__?.attachedItem?.id)).toBe('near');
  await expect(page.getByRole('status')).toHaveText('Квота выполнена!');
  await expect(dynamite).toBeDisabled();

  await page.getByRole('button', { name: 'Пауза', exact: true }).click();
  await expect(extract).toBeDisabled();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await extract.click();
  await page.locator('.perk-card').first().click();
  await expect(page.getByRole('heading', { name: /Отличная добыча/ })).toBeVisible();
  const report = page.locator('.extraction-report');
  await expect(report).toContainText('Премия за досрочный подъём');
  const seconds = Number((await report.locator('span').textContent())?.match(/(\d+) с/)?.[1]);
  expect(seconds).toBeGreaterThan(0);
  const bonus = seconds * 20;
  expect(Number((await report.locator('strong').textContent())?.replace(/\D/g, ''))).toBe(bonus);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).stats.money as number, saveKey))
    .toBe(initialMoney + plan.goal + getLevelBonus(1).money + bonus);
});

for (const hitsQuota of [true, false]) {
  test(`завершает смену по таймеру без бонуса (${hitsQuota ? 'квота выполнена' : 'квота не выполнена'})`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Новая экспедиция/ }).click();
    await page.clock.install();
    await page.getByRole('button', { name: /Начать спуск/ }).click();
    await page.locator('.level-intro').click();

    if (hitsQuota) {
      await page.evaluate((goal) => {
        const game = (window as Window & { __AURUM_DEBUG_STATE__?: GameState }).__AURUM_DEBUG_STATE__!;
        const gold = game.items.find(({ type }) => type === 'gold_small')!;
        game.moneyEarnedThisLevel = goal - gold.value;
        game.hookState = 'reeling';
        game.hookLength = game.minHookLength;
        game.attachedItem = gold;
        gold.isCollected = true;
      }, plan.goal);
      await expect(page.getByRole('status')).toHaveText('Квота выполнена!');
    }
    for (let second = 0; second <= plan.time; second++) await page.clock.fastForward(1000);
    if (hitsQuota) await page.locator('.perk-card').first().click();
    await expect(page.getByText(hitsQuota ? 'Квота выполнена' : 'Квота не выполнена', { exact: true })).toBeVisible();
    await expect(page.locator('.extraction-report')).toHaveCount(0);
  });
}

test('пробел нажимает кнопку досрочного подъёма, если она в фокусе', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await page.locator('.level-intro').click();
  await page.evaluate((goal) => {
    const game = (window as Window & { __AURUM_DEBUG_STATE__?: GameState }).__AURUM_DEBUG_STATE__!;
    const gold = game.items.find(({ type }) => type === 'gold_small')!;
    game.moneyEarnedThisLevel = goal - gold.value;
    game.hookState = 'reeling';
    game.hookLength = game.minHookLength;
    game.attachedItem = gold;
    gold.isCollected = true;
  }, plan.goal);
  const extract = page.getByRole('button', { name: /Подняться наверх/ });
  await extract.focus();
  await expect(extract).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('.perk-card')).toHaveCount(3);
});
