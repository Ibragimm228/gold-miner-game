import { expect, test } from '@playwright/test';
import type { SaveData } from '../src/types';

const saveKey = 'aurum_depths_save_v2';
type AudioProbe = { pitches: number[]; fades: { target: number; seconds: number }[] };
type ProbeWindow = Window & { campAudio?: AudioProbe };

test('лагерь показывает навыки, комбо и лучший счёт только при наличии данных', async ({ page }) => {
  await page.goto('/');
  const current = page.getByRole('region', { name: 'Текущая экспедиция' });
  await expect(current).toHaveCount(0);
  await expect(page.locator('.camp-ledger')).toContainText('Записей пока нет');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: 'Лагерь' }).click();
  await expect(current).toContainText('Навыков пока нет');
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!) as SaveData;
    Object.assign(save.stats, { level: 6, combosMax: 7, totalScore: 6700 });
    save.run.perks = { magnet: 2, chain: 1 };
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem('gold_miner_high_scores', JSON.stringify([{ score: 8000, level: 7 }]));
  }, saveKey);
  await page.reload();
  await expect(current).toContainText('Магнитный крюк · 2');
  await expect(current).toContainText('Пласт 6');
  await expect(current).toContainText('комбо ×7');
  await expect(page.locator('.camp-ledger')).toContainText(/8[\s,.]?000 · пласт 7/);
});

test('музыка запускается после жеста, меняется в шахте и отключается независимо', async ({ page }) => {
  await page.addInitScript(() => {
    const probe: AudioProbe = { pitches: [], fades: [] };
    (window as ProbeWindow).campAudio = probe;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      probe.pitches.push(this.frequency.value);
      return start.apply(this, args);
    };
    const target = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, time, constant) {
      probe.fades.push({ target: value, seconds: constant });
      return target.call(this, value, time, constant);
    };
  });
  await page.goto('/');
  const pitches = () => page.evaluate(() => (window as ProbeWindow).campAudio!.pitches.map(Math.round));
  expect(await pitches()).toEqual([]);
  await page.getByRole('button', { name: 'Как играть' }).click();
  await expect.poll(pitches).toContain(65);
  await page.getByRole('button', { name: 'К работе' }).click();
  await page.getByRole('button', { name: 'Эффекты' }).click();
  await expect(page.getByRole('button', { name: 'Эффекты' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Музыка' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Новая экспедиция/ }).click();
  await page.getByRole('button', { name: /Начать спуск/ }).click();
  await expect.poll(pitches).toContain(49);
  expect(await page.evaluate(() => (window as ProbeWindow).campAudio!.fades)).toEqual(expect.arrayContaining([
    { target: 0, seconds: 0.19 }, { target: 1, seconds: 0.19 },
  ]));
  await page.getByRole('button', { name: 'Выключить звук' }).click();
  await expect.poll(() => page.evaluate(() => (window as ProbeWindow).campAudio!.fades.map(({ target, seconds }) => target === 0 ? Math.round(seconds * 1000) : -1))).toContain(12);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Включить звук' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Эффекты' })).toHaveAttribute('aria-pressed', 'false');
  expect(await pitches()).toEqual([]);
  await page.getByRole('button', { name: 'Музыка' }).click();
  await expect(page.getByRole('button', { name: 'Музыка' })).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Музыка' })).toHaveAttribute('aria-pressed', 'false');
});
