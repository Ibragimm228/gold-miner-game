import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../src/game/state';
import type { SaveData } from '../src/types';

const saveKey = 'aurum_depths_save_v2';
type DebugWindow = Window & { __AURUM_DEBUG_STATE__?: GameState };

async function readSave(page: Page): Promise<SaveData> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);
}

async function launch(page: Page) {
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await page.locator('.level-intro').click();
}

async function seedStage(page: Page, level: number, event: NonNullable<SaveData['run']['cave']>['event'] = null, geologistBook = 0) {
  await page.goto('/');
  const save = await readSave(page);
  save.stats.level = level;
  save.upgrades.geologistBook = geologistBook;
  save.hasActiveRun = true;
  save.run.cave = { level, event };
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), { key: saveKey, save });
  await page.reload();
  await page.getByRole('button', { name: /Продолжить с пласта/ }).click();
}

test('выбор из трёх навыков восстанавливается и сохраняется только один раз', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await launch(page);
  await page.evaluate(() => {
    Math.random = () => 0;
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    const item = g.items.find(({ type }) => type === 'gold_small')!;
    item.isCollected = true;
    g.moneyEarnedThisLevel = g.levelGoal - item.value;
    g.hookState = 'reeling';
    g.hookLength = g.minHookLength;
    g.attachedItem = item;
  });
  await page.getByRole('button', { name: /Подняться наверх/ }).click();
  await expect(page.locator('.perk-card')).toHaveCount(3);
  await expect(page.locator('.report-actions')).toHaveCount(0);
  const before = await readSave(page);
  expect(before.run.perks).toEqual({});
  expect(before.run.checkpoint?.picked).toBeNull();
  await page.reload();
  await page.getByRole('button', { name: /Продолжить с пласта/ }).click();
  await expect(page.locator('.perk-card')).toHaveCount(3);
  await page.getByRole('button', { name: /Магнитный крюк/ }).click();
  await expect(page.getByRole('heading', { name: /Отличная добыча/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Продолжить с пласта/ }).click();
  await expect(page.locator('.perk-card')).toHaveCount(0);
  const picked = await readSave(page);
  expect(picked.stats.money).toBe(before.stats.money);
  expect(picked.run.perks).toEqual({ magnet: 1 });
  expect(picked.run.checkpoint?.choices).toEqual(before.run.checkpoint?.choices);
  await page.getByRole('button', { name: 'К карте пластов' }).click();
  await page.clock.install();
  await launch(page);
  const perk = page.getByRole('button', { name: /Магнитный крюк/ });
  await perk.click();
  expect(await perk.evaluate((element) => getComputedStyle(element, '::after').content)).toContain('Магнитный крюк');
  const time = await page.evaluate(() => Number(document.querySelector('.timer-block strong')?.textContent?.replace(/\D/g, '')));
  for (let second = 0; second <= time; second++) await page.clock.fastForward(1000);
  await expect(page.getByText('Квота не выполнена', { exact: true })).toBeVisible();
  const ended = await readSave(page);
  expect(ended.hasActiveRun).toBe(false);
  expect(ended.run.perks).toEqual({});
});

test('v2 мигрирует без потери прогресса; v3 удаляет некорректные навыки', async ({ page }) => {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({
      version: 2,
      hasActiveRun: true,
      stats: { level: 4, money: 4321, dynamiteCount: 3, totalScore: 510, difficulty: 'hard' },
      career: { xp: 860, highestLevel: 4, levelsCompleted: 3 },
      upgrades: { strengthPotion: 1 },
    }));
  }, saveKey);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Продолжить с пласта 4/ })).toBeVisible();
  const migrated = await readSave(page);
  expect(migrated).toMatchObject({
    version: 3, hasActiveRun: true,
    stats: { level: 4, money: 4321, dynamiteCount: 3, totalScore: 510, difficulty: 'hard' },
    career: { xp: 860, highestLevel: 4, levelsCompleted: 3 },
    upgrades: { strengthPotion: 1 },
    run: { perks: {}, cave: null, supplyLevel: 0, checkpoint: null },
  });
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify({
    ...save, run: { ...save.run, perks: { magnet: -4, jeweler: 'invalid', fake: 42, steel_nerves: 90, hunter: 2 } },
  })), { key: saveKey, save: migrated });
  await page.reload();
  await expect(page.getByRole('button', { name: /Продолжить с пласта 4/ })).toBeVisible();
  expect((await readSave(page)).run.perks).toEqual({ steel_nerves: 4, hunter: 2 });
});

test('жила отмечена на карте, выдерживает два удара и даёт редкую карту после третьего', async ({ page }) => {
  await seedStage(page, 5);
  await expect(page.locator('.route-line .boss')).toHaveCount(1);
  await expect(page.locator('.route-line .boss')).toContainText('Пласт 5');
  await launch(page);
  await page.evaluate(() => {
    (window as DebugWindow).__AURUM_DEBUG_STATE__!.valuableStreak = 2;
  });
  for (let hit = 1; hit <= 3; hit++) {
    await page.evaluate(() => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      const boss = g.threats.find(({ kind }) => kind === 'boss')!;
      g.items = [];
      g.threats = [boss];
      g.caveFrame = 0;
      boss.flash = 0;
      g.swingSpeed = 0;
      g.hookAngle = 0;
    });
    await page.getByRole('button', { name: /Запустить крюк/ }).click();
    await expect.poll(() => page.evaluate(() => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      const boss = g.threats[0];
      return { hits: boss.hits, active: boss.active, swinging: g.hookState === 'swinging' };
    })).toEqual({ hits: hit, active: hit < 3, swinging: true });
  }
  const { bossBonus: bonus, moneyEarnedThisLevel: bossEarnings, itemsCollected } = await page.evaluate(() => {
    const { bossBonus, moneyEarnedThisLevel, itemsCollected } = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    return { bossBonus, moneyEarnedThisLevel, itemsCollected };
  });
  expect(bonus).toBeGreaterThanOrEqual(1500);
  expect(bossEarnings).toBeGreaterThan(bonus);
  expect(itemsCollected).toBe(0);
  await page.evaluate(() => {
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    g.moneyEarnedThisLevel = g.levelGoal;
    g.valuableStreak = 0;
    g.hookState = 'reeling';
    g.attachedItem = { id: 'final', type: 'gold_small', x: 0, y: 0, radius: 8, weight: 1, value: 0, color: '#ffcc65', isCollected: true, isBlownUp: false };
  });
  await page.getByRole('button', { name: /Подняться наверх/ }).click();
  await expect(page.locator('.perk-card[data-rarity=rare]').first()).toBeVisible();
  const save = await readSave(page);
  expect(save.run.checkpoint?.summary.bossBonus).toBe(bonus);
  expect(save.career.daily.progress).toMatchObject({ earnings: bossEarnings, items: 1, rareItems: 0, bestCombo: 5 });
  expect(save.career.weekly.progress).toMatchObject({ earnings: bossEarnings, items: 1, rareItems: 0, bestCombo: 5 });
});

test('газ взрывает только ближнюю добычу, а камни обвала приземляются', async ({ page }) => {
  await seedStage(page, 7, 'rockfall');
  await expect(page.locator('.cave-briefing')).toContainText('Обвал');
  await launch(page);
  await expect(page.locator('.run-hud')).toContainText('Обвал');
  await page.evaluate(() => {
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    const gas = g.threats.find(({ kind }) => kind === 'gas')!;
    gas.anchorX = 0.5;
    g.threats = [gas];
    g.hookAngle = 0;
    g.swingSpeed = 0;
    const ore = g.items.find(({ type }) => type === 'gold_small')!;
    g.items = [
      { ...ore, id: 'near', x: g.minerX + 60, y: g.height * gas.anchorY },
      { ...ore, id: 'far', x: g.minerX + 125, y: g.height * gas.anchorY },
    ];
  });
  await page.getByRole('button', { name: /Запустить крюк/ }).click();
  await expect.poll(() => page.evaluate(() => {
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    return { gasActive: g.threats[0].active, destroyed: g.items.filter((item) => item.isBlownUp).map((item) => item.id), cargo: g.attachedItem };
  })).toEqual({ gasActive: false, destroyed: ['near'], cargo: null });
  await page.evaluate(() => {
    (window as DebugWindow).__AURUM_DEBUG_STATE__!.caveFrame = 719;
  });
  await expect.poll(() => page.evaluate(() => {
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    return g.items.filter((item) => item.id.startsWith('rockfall-') && item.fallTarget === undefined && !item.isBlownUp).length;
  })).toBe(3);
});

test('выплата взрывника не считается находкой или комбо', async ({ page }) => {
  await seedStage(page, 2);
  await launch(page);
  await page.evaluate(() => {
    const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
    g.perks.demolition = 2;
    g.moneyEarnedThisLevel = g.levelGoal - 200;
    g.currentCombo = 5;
    g.items = [{
      id: 'paid-barrel', type: 'dynamite_barrel', x: g.width / 2, y: g.height / 2,
      radius: 20, weight: 1, value: 0, color: '#ed875e', isCollected: false, isBlownUp: false, fuseTime: 1,
    }];
  });
  await page.getByRole('button', { name: /Подняться наверх/ }).click();
  await expect(page.locator('.perk-card')).toHaveCount(3);
  const { career } = await readSave(page);
  const progress = { earnings: 200, items: 0, rareItems: 0, bestCombo: 0 };
  expect(career.daily.progress).toMatchObject(progress);
  expect(career.weekly.progress).toMatchObject(progress);
  expect(career.discovered).not.toContain('dynamite_barrel');
});

test('двойной крюк расходует один заряд силы за подъём и сохраняет заряд из мешка', async ({ page }) => {
  await seedStage(page, 2);
  await launch(page);
  for (const lift of [
    { cargo: ['gold_small', 'gold_small'], before: 2, after: 1 },
    { cargo: ['bag', 'gold_small'], before: 0, after: 2 },
    { cargo: ['gold_small', 'bag'], before: 1, after: 2 },
  ] as const) {
    await page.evaluate(({ cargo, before }) => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      Math.random = () => 0.7;
      const items = cargo.map((type, i) => ({
        id: `cargo-${i}`, type, x: 0, y: 0, radius: 8, weight: 1, value: 0, color: '#ffcc65', isCollected: true, isBlownUp: false,
      }));
      g.tempStrengthPulls = before;
      g.hookState = 'reeling';
      g.hookLength = g.minHookLength;
      [g.attachedItem, g.extraItem] = items;
    }, lift);
    await expect.poll(() => page.evaluate(() => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      return g.attachedItem ? null : g.tempStrengthPulls;
    })).toBe(lift.after);
  }
});

test('цены обвала учитывают глубину и справочник геолога как на основном поле', async ({ page }) => {
  await seedStage(page, 7, 'rockfall', 1);
  await launch(page);
  for (const [type, random, price] of [['gold_small', 0, 83], ['stone_small', 0.8, 44]] as const) {
    const fieldPrice = await page.evaluate(({ type, random }) => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      Math.random = () => random;
      g.items = g.items.filter(({ id }) => !id.startsWith('rockfall-'));
      g.caveFrame = 719;
      return g.items.find((item) => item.type === type)?.value;
    }, { type, random });
    expect(fieldPrice).toBe(price);
    await expect.poll(() => page.evaluate((type) => {
      const g = (window as DebugWindow).__AURUM_DEBUG_STATE__!;
      return g.items.filter((item) => item.id.startsWith('rockfall-') && item.type === type).map(({ value }) => value);
    }, type)).toEqual([price, price, price]);
  }
});
