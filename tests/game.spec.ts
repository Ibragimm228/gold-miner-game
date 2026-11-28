import { expect, test } from '@playwright/test';
import { FAILURE_SALVAGE_RATE, UPGRADE_BALANCE, getDynamiteCost } from '../src/balance';
import { getLevelConfig } from '../src/gameData';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('фиксирует умеренную кривую сложности и долгую экономику мастерской', () => {
  expect(getLevelConfig(1, 'medium').goal).toBe(1200);
  expect(getLevelConfig(3, 'medium').goal).toBe(1550);
  expect(getLevelConfig(30, 'medium').goal).toBeLessThan(20000);
  expect(getLevelConfig(1, 'easy').time).toBeGreaterThan(getLevelConfig(1, 'hard').time);
  expect(getLevelConfig(1, 'medium', 3).time - getLevelConfig(1, 'medium').time).toBe(21);
  const fullWorkshopCost = Object.values(UPGRADE_BALANCE)
    .flatMap((rule) => [...rule.costs])
    .reduce((sum, cost) => sum + cost, 0);
  expect(fullWorkshopCost).toBeGreaterThan(30000);
  expect(getDynamiteCost(8)).toBeGreaterThan(getDynamiteCost(1));
  expect(FAILURE_SALVAGE_RATE).toBe(0.65);
});

test('открывает все разделы метапрогрессии', async ({ page }) => {
  await expect(page.getByRole('heading', { name: /AURUM DEPTHS/ })).toBeVisible();
  await page.getByRole('button', { name: /Контракты/ }).click();
  await expect(page.getByRole('heading', { name: 'Контракты и снабжение' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Большой заказ артели' })).toBeVisible();
  await page.getByRole('button', { name: /Назад в лагерь/ }).click();
  await page.getByRole('button', { name: /Коллекция/ }).click();
  await expect(page.getByRole('heading', { name: 'Журнал геолога' })).toBeVisible();
  await expect(page.getByText('Медная роза')).toBeVisible();
});

test('выдаёт ежедневную награду только один раз и сохраняет её', async ({ page }) => {
  await page.getByRole('button', { name: /Контракты/ }).click();
  await page.getByRole('button', { name: /Открыть ящик/ }).click();
  await expect(page.getByRole('button', { name: /Снабжение получено/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByText('$180', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: /Контракты/ }).click();
  await expect(page.getByRole('button', { name: /Снабжение получено/ })).toBeDisabled();
});

test('запускает уровень, показывает квоту и ставит игру на паузу', async ({ page }) => {
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await expect(page.getByRole('heading', { name: 'Заброшенная артель' })).toBeVisible();
  await expect(page.getByText(/\$1[,.\s]?200/, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect(page.getByLabel('Игровая шахта')).toBeVisible();
  await page.getByRole('button', { name: /Пауза/ }).click();
  await expect(page.getByText('Таймер и шахта остановлены')).toBeVisible();
});

test('сохраняет активный забег для продолжения', async ({ page }) => {
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Лагерь/ }).click();
  await expect(page.getByRole('button', { name: /Продолжить/ })).toBeVisible();
});

test('применяет риск и премию выбранного контракта', async ({ page }) => {
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Богатая жила/ }).click();
  await expect(page.getByText(/\$1[,.\s]?550/)).toBeVisible();
  await expect(page.getByText('×1.30')).toBeVisible();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect(page.locator('.game-context')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Пауза/ })).toBeVisible();
});

test('мастерская показывает все чертежи и понятную причину недоступной покупки', async ({ page }) => {
  await page.goto('/?preview=shop');
  await expect(page.getByRole('heading', { name: 'Собери установку под свой стиль' })).toBeVisible();
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(7);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await tabs.filter({ hasText: 'Импульсный радар' }).click();
  await expect(page.getByRole('heading', { name: 'Импульсный радар' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Нужно ещё \$2.?400/ })).toBeVisible();
  await page.getByRole('button', { name: /Нужно ещё \$2.?400/ }).click();
  await expect(page.getByRole('status')).toContainText('не хватает');
});

test('покупает улучшение один раз и сохраняет уровень после перезагрузки', async ({ page }) => {
  await page.evaluate(() => {
    const key = 'aurum_depths_save_v2';
    const save = JSON.parse(localStorage.getItem(key) ?? '{}');
    save.stats.money = 1400;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.goto('/?preview=shop');
  await page.getByRole('button', { name: /Установить улучшение/ }).click();
  await expect(page.getByRole('status')).toContainText('уровень 1 установлен');
  await expect(page.getByLabel(/В казне 700 долларов/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tab', { name: /Усиленная лебёдка/ })).toContainText('ур. 1/3');
  await expect(page.getByLabel(/В казне 700 долларов/)).toBeVisible();
});

test('вход в мастерскую из лагеря не меняет пласт и сохраняет активный забег', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.evaluate(() => {
    const key = 'aurum_depths_save_v2';
    const save = JSON.parse(localStorage.getItem(key) ?? '{}');
    save.stats.money = 1400;
    save.stats.level = 4;
    save.career.highestLevel = 4;
    save.hasActiveRun = true;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();

  await page.getByRole('button', { name: /Мастерская/ }).click();
  await expect(page.getByRole('heading', { name: 'Собери установку под свой стиль' })).toBeVisible();
  await page.getByRole('button', { name: /Установить улучшение/ }).click();
  await expect(page.getByRole('status')).toContainText('уровень 1 установлен');
  await page.getByRole('button', { name: 'Вернуться в лагерь' }).click();

  await expect(page.getByRole('button', { name: /Продолжить с пласта 4/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Продолжить с пласта 4/ })).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('aurum_depths_save_v2') ?? '{}');
    return { level: save.stats.level, hasActiveRun: save.hasActiveRun, strengthPotion: save.upgrades.strengthPotion };
  })).toEqual({ level: 4, hasActiveRun: true, strengthPotion: 1 });
});

test('legacy v2 без полей скинов мигрирует в classic без потери денег', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.evaluate(() => {
    const key = 'aurum_depths_save_v2';
    const save = JSON.parse(localStorage.getItem(key) ?? '{}');
    save.stats.money = 4321;
    save.version = 2;
    delete save.career.unlockedSkins;
    delete save.career.activeSkin;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();

  await page.getByRole('button', { name: /Гардероб/ }).click();
  const classic = page.getByRole('tab', { name: /Старый старатель/ });
  await expect(classic).toHaveAttribute('aria-selected', 'true');
  await expect(classic).toContainText('Надет');
  await expect(page.getByLabel(/В казне \$4.?321/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('aurum_depths_save_v2') ?? '{}');
    return { money: save.stats.money, unlockedSkins: save.career.unlockedSkins, activeSkin: save.career.activeSkin };
  })).toEqual({ money: 4321, unlockedSkins: ['classic'], activeSkin: 'classic' });
});

test('покупает инженера, сразу надевает и сохраняет образ в шахте', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.evaluate(() => {
    const key = 'aurum_depths_save_v2';
    const save = JSON.parse(localStorage.getItem(key) ?? '{}');
    save.stats.money = 10000;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();

  await page.getByRole('button', { name: /Гардероб/ }).click();
  await page.getByRole('tab', { name: /Главный механик/ }).click();
  await page.getByRole('button', { name: /Купить за \$1.?800/ }).click();
  await expect(page.getByRole('status')).toContainText('куплен и сразу надет');
  await expect(page.getByRole('tab', { name: /Главный механик/ })).toContainText('Надет');
  await expect(page.getByLabel(/В казне \$8.?200/)).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: /Гардероб/ }).click();
  const engineer = page.getByRole('tab', { name: /Главный механик/ });
  await expect(engineer).toHaveAttribute('aria-selected', 'true');
  await expect(engineer).toContainText('Надет');
  await expect.poll(() => page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('aurum_depths_save_v2') ?? '{}');
    return { money: save.stats.money, unlockedSkins: save.career.unlockedSkins, activeSkin: save.career.activeSkin };
  })).toEqual({ money: 8200, unlockedSkins: ['classic', 'engineer'], activeSkin: 'engineer' });

  await page.getByRole('button', { name: 'Вернуться в лагерь' }).click();
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect(page.getByLabel('Игровая шахта')).toHaveAttribute('data-skin', 'engineer');
});

test('гардероб показывает четыре образа без горизонтального скролла на телефоне', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile');
  await page.getByRole('button', { name: /Гардероб/ }).click();
  await expect(page.getByRole('heading', { name: 'Выбери свой стиль' })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(4);
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
});

test('мастерская не создаёт горизонтальный скролл на телефоне', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile');
  await page.goto('/?preview=shop');
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  await expect(page.getByRole('tab')).toHaveCount(7);
  await expect(page.getByRole('status')).toBeVisible();
});

test('свинка движется как отдельная сущность, а динамит не зависает на лёгкой цели', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.evaluate(() => {
    const key = 'aurum_depths_save_v2';
    const save = JSON.parse(localStorage.getItem(key) ?? '{}');
    save.stats.level = 2;
    save.career.highestLevel = 2;
    save.hasActiveRun = true;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await page.getByRole('button', { name: /Продолжить/ }).click();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect(page.locator('.level-intro')).toBeHidden({ timeout: 5000 });

  const firstSnapshot = await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    return game.items.map((item: any) => ({ type: item.type, x: item.x, variant: item.variant, weight: item.weight }));
  });
  const pig = firstSnapshot.find((item: { type: string }) => item.type === 'pig');
  expect(pig).toBeTruthy();
  expect(['coin', 'gem']).toContain(pig?.variant);
  expect(firstSnapshot.some((item: { type: string; weight: number }) => item.type === 'bone' && item.weight === 2)).toBeTruthy();

  await page.waitForTimeout(300);
  const movedPigX = await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    return game.items.find((item: any) => item.type === 'pig')?.x;
  });
  expect(Math.abs(movedPigX - (pig?.x ?? movedPigX))).toBeGreaterThan(2);

  await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    const target = game.items.find((item: any) => item.type === 'bag');
    target.isCollected = true;
    game.attachedItem = target;
    game.hookState = 'reeling';
    game.hookLength = game.minHookLength + 150;
    game.hookAngle = 0;
    game.hookX = game.minerX;
    game.hookY = game.minerY + game.hookLength;
  });
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(650);
  const blastState = await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    const target = game.items.find((item: any) => item.type === 'bag');
    return { thrown: game.dynamiteThrown, hasTarget: Boolean(game.dynamiteTarget), attached: Boolean(game.attachedItem), blownUp: target.isBlownUp };
  });
  expect(blastState).toEqual({ thrown: false, hasTarget: false, attached: false, blownUp: true });
  await expect(page.locator('.dynamite-chip')).toContainText('1');

  await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    const barrel = game.items.find((item: any) => item.type === 'dynamite_barrel');
    barrel.fuseTime = 42;
    barrel.pulseTime = 0;
  });
  await page.waitForTimeout(950);
  const barrelBlown = await page.evaluate(() => {
    const game = (window as typeof window & { __AURUM_DEBUG_STATE__: any }).__AURUM_DEBUG_STATE__;
    return game.items.find((item: any) => item.type === 'dynamite_barrel')?.isBlownUp;
  });
  expect(barrelBlown).toBe(true);
});

test('не создаёт горизонтальный скролл на мобильной карте', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  await expect(page.getByRole('button', { name: /Начать спуск/ })).toBeVisible();
});

test('сохраняет кнопку запуска и пропорции canvas в коротком landscape', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await expect(page.getByRole('button', { name: /Начать спуск/ })).toBeInViewport();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  const aspectDelta = await page.getByLabel('Игровая шахта').evaluate((canvas: HTMLCanvasElement) => {
    const bounds = canvas.getBoundingClientRect();
    return Math.abs(canvas.width / canvas.height - bounds.width / bounds.height);
  });
  expect(aspectDelta).toBeLessThan(0.02);
});
