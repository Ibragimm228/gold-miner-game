import classicMiner from './assets/game/miner.webp';
import engineerMiner from './assets/skins/miner-engineer.webp';
import keeperMiner from './assets/skins/miner-keeper.webp';
import polarMiner from './assets/skins/miner-polar.webp';
import type { MinerSkinId } from './types';

export interface MinerSkinDefinition {
  id: MinerSkinId;
  name: string;
  title: string;
  description: string;
  image: string;
  cost: number;
  accent: string;
}

export const MINER_SKINS: readonly MinerSkinDefinition[] = [
  {
    id: 'classic',
    name: 'Старый старатель',
    title: 'Классика артели',
    description: 'Проверенная каска, крепкие перчатки и лебёдка, которая помнит сотни удачных смен.',
    image: classicMiner,
    cost: 0,
    accent: '#d9a441',
  },
  {
    id: 'engineer',
    name: 'Главный механик',
    title: 'Инженерный корпус',
    description: 'Точные приборы, усиленная сбруя и взгляд человека, который доверяет цифрам больше, чем удаче.',
    image: engineerMiner,
    cost: 1800,
    accent: '#d9784f',
  },
  {
    id: 'polar',
    name: 'Полярный разведчик',
    title: 'Северная экспедиция',
    description: 'Тёплая экипировка для холодных пластов и белых пустот, где каждый блик может оказаться новой жилой.',
    image: polarMiner,
    cost: 3600,
    accent: '#71c7dc',
  },
  {
    id: 'keeper',
    name: 'Хранитель глубин',
    title: 'Легенда шахты',
    description: 'Церемониальное снаряжение мастера, которому артель доверяет самые древние и опасные маршруты.',
    image: keeperMiner,
    cost: 7600,
    accent: '#a987d8',
  },
];

export const MINER_SKIN_BY_ID = Object.fromEntries(
  MINER_SKINS.map((skin) => [skin.id, skin]),
) as Record<MinerSkinId, MinerSkinDefinition>;
