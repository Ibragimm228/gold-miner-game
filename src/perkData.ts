import type { PerkId, RunPerks } from './types';

interface PerkDefinition {
  id: PerkId;
  name: string;
  symbol: string;
  rarity: 'common' | 'rare' | 'epic';
  description: string;
  max?: number;
}

export const PERKS: readonly PerkDefinition[] = [
  { id: 'magnet', name: 'Магнитный крюк', symbol: '⊂', rarity: 'rare', description: '+25% к радиусу захвата за ранг.' },
  { id: 'greed', name: 'Жадность', symbol: '◈', rarity: 'common', description: 'Золото дороже на 20%, обычные камни тяжелее на 15% за ранг.' },
  { id: 'demolition', name: 'Взрывник', symbol: '✹', rarity: 'rare', description: '+1 динамит при спуске и $100 за каждую взорванную бочку за ранг.' },
  { id: 'jeweler', name: 'Ювелир', symbol: '◇', rarity: 'common', description: '+30% к стоимости самоцветов за ранг.' },
  { id: 'second_wind', name: 'Второе дыхание', symbol: '◷', rarity: 'common', description: '+8 секунд в начале каждой смены за ранг.' },
  { id: 'chain', name: 'Цепная реакция', symbol: '↯', rarity: 'epic', description: 'Комбо до ×7. Следующие ранги повышают награду на ×6 и ×7.' },
  { id: 'fast_winch', name: 'Быстрая лебёдка', symbol: '⇡', rarity: 'common', description: '+15% к скорости подъёма за ранг.' },
  { id: 'lucky_bag', name: 'Удачливый мешок', symbol: '✤', rarity: 'rare', description: 'Мешки не пустуют; следующие ранги увеличивают денежную находку.' },
  { id: 'hunter', name: 'Охотник', symbol: '⌖', rarity: 'rare', description: 'Первый ранг удваивает цену свинок, следующие наращивают её. Свинки медленнее.' },
  { id: 'archaeologist', name: 'Археолог', symbol: '⌁', rarity: 'common', description: '+40% к стоимости реликвий и окаменелостей за ранг.' },
  { id: 'steel_nerves', name: 'Стальные нервы', symbol: '◆', rarity: 'epic', description: 'Хлам не сбрасывает комбо. Следующие ранги уменьшают штраф черепа на 1 секунду.', max: 4 },
  { id: 'double_hook', name: 'Двойной крюк', symbol: '✥', rarity: 'epic', description: '15% шанс подцепить вторую ближайшую находку. Каждый ранг повышает шанс.' },
];

export const PERK_BY_ID = Object.fromEntries(PERKS.map((perk) => [perk.id, perk])) as Record<PerkId, PerkDefinition>;
export const PERK_RARITY_LABELS = { common: 'Обычный', rare: 'Редкий', epic: 'Эпический' };
export const PERK_COLORS = { common: '#eccd9c', rare: '#6ce7ff', epic: '#dc9aff' };

export function draftPerks(perks: RunPerks, bossDefeated: boolean, random = Math.random): PerkId[] {
  const available = PERKS.filter(({ id, max }) => !max || (perks[id] ?? 0) < max);
  const selected: PerkId[] = [];
  if (bossDefeated) {
    const rare = available.filter((perk) => perk.rarity === 'rare');
    selected.push(rare[Math.floor(random() * rare.length)].id);
  }
  const remaining = available.filter((perk) => !selected.includes(perk.id));
  while (selected.length < 3) selected.push(remaining.splice(Math.floor(random() * remaining.length), 1)[0].id);
  return selected;
}
