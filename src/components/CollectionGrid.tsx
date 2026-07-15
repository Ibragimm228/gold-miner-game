import { useMemo, useState } from 'react';
import { Check, Coins, Feather, LockKeyhole, PiggyBank, Scale, Search, Sparkles } from 'lucide-react';
import { MINERALS } from '../gameData';
import { getMineralSpriteStyle } from '../mineralSprites';
import { CareerProfile, ItemType, MineralDefinition } from '../types';

interface CollectionGridProps {
  career: CareerProfile;
  unlocked: ItemType[];
}

const rarityNames = {
  common: 'Обычный',
  uncommon: 'Необычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
};

export function MineralSprite({ item, locked = false, large = false }: { item: MineralDefinition; locked?: boolean; large?: boolean }) {
  const atlasStyle = getMineralSpriteStyle(item.type);
  return (
    <span
      className={`mineral-sprite sprite-${item.type} category-${item.category} rarity-${item.rarity} ${locked ? 'locked' : ''} ${large ? 'large' : ''}`}
      style={{ '--ore': item.color, '--ore-light': item.accent } as React.CSSProperties}
    >
      {item.type === 'pig'
        ? <PiggyBank className="special-specimen-icon" aria-hidden="true" />
        : atlasStyle
          ? <i className="atlas-sprite" style={atlasStyle} />
          : <><i /><i /><i /><i /></>}
    </span>
  );
}

export function CollectionGrid({ career, unlocked }: CollectionGridProps) {
  const specimens = useMemo(() => MINERALS.filter((item) => item.category !== 'obstacle' && item.type !== 'bag'), []);
  const [selectedType, setSelectedType] = useState<ItemType>(specimens[0].type);
  const selected = specimens.find((item) => item.type === selectedType) ?? specimens[0];
  const selectedUnlocked = unlocked.includes(selected.type);
  const selectedFound = career.discovered.includes(selected.type);
  const discoveredCount = specimens.filter((item) => career.discovered.includes(item.type)).length;
  const unlockText = selected.unlockLevel
    ? `Доступен в шахте после открытия пласта ${selected.unlockLevel}.`
    : selected.unlockKey === 'daily_master'
      ? 'Особый образец за точное выполнение дневного контракта.'
      : 'Реликвия из недельного сундука артели.';

  return (
    <div className="geology-journal">
      <section className="specimen-cabinet">
        <div className="cabinet-head">
          <div><span><Search />Шкаф образцов</span><h2>Каталог глубин</h2></div>
          <div className="catalog-count"><strong>{discoveredCount}/{specimens.length}</strong><span>найдено</span></div>
        </div>
        <div className="specimen-grid">
          {specimens.map((item, index) => {
            const isUnlocked = unlocked.includes(item.type);
            const isFound = career.discovered.includes(item.type);
            return (
              <button className={`${selected.type === item.type ? 'selected' : ''} ${isUnlocked ? '' : 'locked'} category-${item.category} rarity-${item.rarity}`} key={item.type} onClick={() => setSelectedType(item.type)}>
                <span className="slot-number">{String(index + 1).padStart(2, '0')}</span>
                <MineralSprite item={item} locked={!isUnlocked} />
                <strong>{isUnlocked ? item.name : 'Неизвестно'}</strong>
                <small>{isUnlocked ? rarityNames[item.rarity] : 'Закрыто'}</small>
                {isFound && <em><Check /></em>}
                {!isUnlocked && <em className="slot-lock"><LockKeyhole /></em>}
              </button>
            );
          })}
        </div>
      </section>

      <aside className={`specimen-page rarity-${selected.rarity}`} style={{ '--ore': selected.color } as React.CSSProperties}>
        <div className="page-tape" />
        <span className="page-index">ОБРАЗЕЦ · {selected.type.replace(/_/g, '-').toUpperCase()}</span>
        <div className="specimen-stage">
          <div className="specimen-aura" />
          <MineralSprite item={selected} locked={!selectedUnlocked} large />
          {selectedFound && <span className="found-seal"><Check />Найдено</span>}
        </div>
        <span className="rarity-label"><Sparkles />{rarityNames[selected.rarity]}</span>
        <h1>{selectedUnlocked ? selected.name : 'Неизвестный образец'}</h1>
        <p>{selectedUnlocked ? selected.description : unlockText}</p>
        <div className="specimen-stats">
          <div><Coins /><span>Оценка</span><strong>{selectedUnlocked ? `$${selected.value.toLocaleString()}` : '—'}</strong></div>
          <div><Scale /><span>Вес</span><strong>{selectedUnlocked ? selected.weight.toFixed(1) : '—'}</strong></div>
          <div><Feather /><span>Класс</span><strong>{selectedUnlocked ? selected.category : '—'}</strong></div>
        </div>
        <div className="geologist-note">
          <span>Заметка геолога</span>
          <p>{selectedFound ? 'Экземпляр зарегистрирован и передан в архив артели. Следующие находки повышают ценность коллекции.' : selectedUnlocked ? 'Образец уже встречается в доступных пластах, но пока не был поднят на поверхность.' : unlockText}</p>
        </div>
      </aside>
    </div>
  );
}
