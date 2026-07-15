import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bomb, BookOpen, Check, Coins, Clover, Gauge, Gem, PackageOpen, Radar, Sparkles, TimerReset, Volume2, VolumeX, Wrench, Zap } from 'lucide-react';
import workshopBackground from '../assets/game/workshop.webp';
import { UPGRADE_BALANCE, getDynamiteCost } from '../balance';
import { PlayerStats, UpgradeState } from '../types';
import { sounds } from '../utils/audio';

export type ShopMode = 'camp' | 'between-levels';

interface ShopProps {
  stats: PlayerStats;
  upgrades: UpgradeState;
  onPurchaseUpgrade: (key: keyof UpgradeState, cost: number, maxLevel: number) => boolean;
  onBuyDynamite: (cost: number) => boolean;
  mode: ShopMode;
  onExit: () => void;
  nextLevelGoal?: number;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

const upgradeCatalog = [
  {
    key: 'strengthPotion' as const,
    name: 'Усиленная лебёдка',
    short: 'Тяга',
    description: 'Новый редуктор возвращает тяжёлый груз быстрее и экономит самые дорогие секунды смены.',
    effect: `+${percent(UPGRADE_BALANCE.strengthPotion.effectPerLevel)} за уровень`,
    value: (level: number) => level === 0 ? 'Базовая тяга' : `+${percent(level * UPGRADE_BALANCE.strengthPotion.effectPerLevel)} к тяжёлым грузам`,
    costs: UPGRADE_BALANCE.strengthPotion.costs,
    icon: Gauge,
    color: '#e07958',
  },
  {
    key: 'luckyClover' as const,
    name: 'Клевер старателя',
    short: 'Удача',
    description: 'Добавляет шанс на один бонусный редкий образец и иногда спасает пустую котомку повторным броском.',
    effect: `+${percent(UPGRADE_BALANCE.luckyClover.effectPerLevel)} к удачной разведке`,
    value: (level: number) => level === 0 ? 'Обычная разведка' : `+${percent(level * UPGRADE_BALANCE.luckyClover.effectPerLevel)} к редкой находке`,
    costs: UPGRADE_BALANCE.luckyClover.costs,
    icon: Clover,
    color: '#6fca86',
  },
  {
    key: 'diamondPolish' as const,
    name: 'Набор огранщика',
    short: 'Огранка',
    description: 'Точная обработка повышает итоговую оценку алмазов и цветных самоцветов, но не обычного золота.',
    effect: `+${percent(UPGRADE_BALANCE.diamondPolish.effectPerLevel)} к самоцветам`,
    value: (level: number) => level === 0 ? 'Базовая оценка' : `+${percent(level * UPGRADE_BALANCE.diamondPolish.effectPerLevel)} к цене камней`,
    costs: UPGRADE_BALANCE.diamondPolish.costs,
    icon: Gem,
    color: '#5ed8df',
  },
  {
    key: 'pocketWatch' as const,
    name: 'Карманный хронометр',
    short: 'Время',
    description: 'Согласованный с артелью хронометр официально продлевает каждую следующую смену.',
    effect: `+${UPGRADE_BALANCE.pocketWatch.effectPerLevel} секунд за уровень`,
    value: (level: number) => level === 0 ? 'Без запаса времени' : `+${level * UPGRADE_BALANCE.pocketWatch.effectPerLevel} секунд к смене`,
    costs: UPGRADE_BALANCE.pocketWatch.costs,
    icon: TimerReset,
    color: '#bd91df',
  },
  {
    key: 'energyDrink' as const,
    name: 'Пружинный ускоритель',
    short: 'Скорость',
    description: 'Ускоряет маятник, запуск троса и возврат пустого крюка после промаха.',
    effect: `+${percent(UPGRADE_BALANCE.energyDrink.effectPerLevel)} к механизму`,
    value: (level: number) => level === 0 ? 'Штатная пружина' : `+${percent(level * UPGRADE_BALANCE.energyDrink.effectPerLevel)} к механизму`,
    costs: UPGRADE_BALANCE.energyDrink.costs,
    icon: Zap,
    color: '#e9b84d',
  },
  {
    key: 'geologistBook' as const,
    name: 'Справочник пород',
    short: 'Порода',
    description: 'Открывает коллекционный рынок: даже обычные камни начинают приносить заметную выручку.',
    effect: '×2.2 к цене обычной породы',
    value: (level: number) => level === 0 ? 'Камни почти ничего не стоят' : '×2.2 к цене породы',
    costs: UPGRADE_BALANCE.geologistBook.costs,
    icon: BookOpen,
    color: '#819cd0',
  },
  {
    key: 'metalDetector' as const,
    name: 'Импульсный радар',
    short: 'Радар',
    description: 'Подсвечивает металл на поле и на 12% ускоряет его подъём по тросу.',
    effect: `Подсветка · +${percent(UPGRADE_BALANCE.metalDetector.effectPerLevel)} тяги`,
    value: (level: number) => level === 0 ? 'Радар выключен' : `Металл подсвечен · +${percent(UPGRADE_BALANCE.metalDetector.effectPerLevel)} тяги`,
    costs: UPGRADE_BALANCE.metalDetector.costs,
    icon: Radar,
    color: '#dc9450',
  },
];

export function Shop({ stats, upgrades, onPurchaseUpgrade, onBuyDynamite, mode, onExit, nextLevelGoal }: ShopProps) {
  const [selectedKey, setSelectedKey] = useState<keyof UpgradeState>('strengthPotion');
  const [muted, setMuted] = useState(sounds.isMuted);
  const [notice, setNotice] = useState('Разложил всё по чертежам. Выбирай один узел — следующий пласт уже не будет таким щедрым.');
  const selected = useMemo(() => upgradeCatalog.find((item) => item.key === selectedKey) ?? upgradeCatalog[0], [selectedKey]);
  const level = upgrades[selected.key];
  const maxLevel = selected.costs.length;
  const cost = selected.costs[level];
  const maxed = level >= maxLevel;
  const shortage = maxed || cost === undefined ? 0 : Math.max(0, cost - stats.money);
  const dynamiteCost = getDynamiteCost(stats.level);
  const dynamiteShortage = Math.max(0, dynamiteCost - stats.money);
  const dynamiteFull = stats.dynamiteCount >= 6;
  const SelectedIcon = selected.icon;

  const selectUpgrade = (key: keyof UpgradeState, focus = false) => {
    setSelectedKey(key);
    sounds.playGold();
    if (focus) window.requestAnimationFrame(() => document.getElementById(`upgrade-tab-${key}`)?.focus());
  };

  const handleTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = upgradeCatalog.length - 1;
    let target = index;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') target = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') target = index === 0 ? last : index - 1;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = last;
    else return;
    event.preventDefault();
    selectUpgrade(upgradeCatalog[target].key, true);
  };

  const buySelected = () => {
    if (maxed || cost === undefined) return;
    if (onPurchaseUpgrade(selected.key, cost, maxLevel)) {
      sounds.playPurchase();
      setNotice(`${selected.name}: уровень ${level + 1} установлен. Казна цела, механизм проверен.`);
    } else {
      setNotice(`Для установки «${selected.name}» не хватает $${Math.max(0, cost - stats.money).toLocaleString()}.`);
    }
  };

  const buyDynamite = () => {
    if (dynamiteFull) {
      setNotice('Ящик уже заполнен: больше шести шашек в смену не выдаём.');
      return;
    }
    if (onBuyDynamite(dynamiteCost)) {
      sounds.playPurchase();
      setNotice(`Шашка уложена в ящик. В запасе теперь ${stats.dynamiteCount + 1}.`);
    } else {
      setNotice(`На динамит не хватает $${dynamiteShortage.toLocaleString()}. Глубже он будет стоить дороже.`);
    }
  };

  return (
    <div className="workshop-screen" style={{ '--workshop-image': `url(${workshopBackground})` } as React.CSSProperties}>
      <div className="workshop-shade" />
      <header className="workshop-topbar">
        <div className="workshop-brand"><Wrench /><span><small>Склад артели</small><strong>МАСТЕРСКАЯ</strong></span></div>
        <div className="workshop-resources" aria-label="Запасы артели">
          <div className="workshop-wallet" aria-label={`В казне ${stats.money} долларов`}><span><Coins />Казна</span><strong>${stats.money.toLocaleString()}</strong></div>
          <div className="workshop-wallet" aria-label={`В запасе ${stats.dynamiteCount} шашек динамита`}><span><Bomb />Динамит</span><strong>{stats.dynamiteCount}</strong></div>
        </div>
        <button className="round-tool" onClick={() => { setMuted(sounds.toggleMute()); sounds.playGold(); }} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>{muted ? <VolumeX /> : <Volume2 />}</button>
      </header>

      <main className="workshop-layout">
        <section className="upgrade-workbench">
          <header className="workbench-heading">
            <div><span><Sparkles />Верстак модернизации</span><h1>Собери установку под свой стиль</h1></div>
            <div className="merchant-dialogue" role="status" aria-live="polite" aria-atomic="true"><i><Wrench /></i><span><small>Мастер Вася</small><p>«{notice}»</p></span></div>
          </header>

          <div className="workshop-console">
            <div className="catalog-column">
              <div className="catalog-heading"><span>Чертежи</span><strong>7 узлов</strong></div>
              <div className="upgrade-catalog" role="tablist" aria-label="Каталог улучшений" aria-orientation="vertical">
                {upgradeCatalog.map((item, index) => {
                  const Icon = item.icon;
                  const itemLevel = upgrades[item.key];
                  const itemMaxed = itemLevel >= item.costs.length;
                  const itemCost = item.costs[itemLevel];
                  const isSelected = selected.key === item.key;
                  return (
                    <button
                      id={`upgrade-tab-${item.key}`}
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls="upgrade-detail"
                      tabIndex={isSelected ? 0 : -1}
                      className={`${isSelected ? 'selected' : ''} ${itemMaxed ? 'maxed' : ''}`}
                      key={item.key}
                      onClick={() => selectUpgrade(item.key)}
                      onKeyDown={(event) => handleTabKey(event, index)}
                      style={{ '--item-color': item.color } as React.CSSProperties}
                    >
                      <span className="catalog-icon"><Icon /></span>
                      <span className="catalog-copy"><strong>{item.name}</strong><small>{item.effect}</small></span>
                      <span className="catalog-price">{itemMaxed ? <><Check />Готово</> : <>${itemCost?.toLocaleString()}</>}<small>ур. {itemLevel}/{item.costs.length}</small></span>
                    </button>
                  );
                })}
              </div>

              <section className="consumable-card" aria-labelledby="supplies-title">
                <div className="consumable-icon"><PackageOpen /><Bomb /></div>
                <span><small id="supplies-title">Расходники · {stats.dynamiteCount}/6</small><strong>Шашка динамита</strong><em>Цена растёт с глубиной</em></span>
                <button className={dynamiteShortage > 0 ? 'insufficient' : ''} disabled={dynamiteFull} onClick={buyDynamite}>
                  {dynamiteFull ? 'Ящик полон' : dynamiteShortage > 0 ? `Не хватает $${dynamiteShortage.toLocaleString()}` : `Купить · $${dynamiteCost.toLocaleString()}`}
                </button>
              </section>
            </div>

            <article
              id="upgrade-detail"
              className="selected-upgrade"
              role="tabpanel"
              aria-labelledby={`upgrade-tab-${selected.key}`}
              style={{ '--item-color': selected.color } as React.CSSProperties}
            >
              <div className="blueprint-grid" />
              <div className="upgrade-showcase">
                <span className="blueprint-label">ЧЕРТЁЖ · {String(upgradeCatalog.findIndex((item) => item.key === selected.key) + 1).padStart(2, '0')}</span>
                <div className="upgrade-prop"><SelectedIcon /></div>
                <div className="showcase-level"><span>Уровень</span><strong>{level}<small>/{maxLevel}</small></strong></div>
              </div>

              <div className="upgrade-description">
                <span>Выбрано для установки</span>
                <h1>{selected.name}</h1>
                <p>{selected.description}</p>
                <div className="bolt-levels" aria-label={`Установлено уровней: ${level} из ${maxLevel}`}>
                  {selected.costs.map((_, index) => <i className={index < level ? 'installed' : ''} key={index}><span>{index + 1}</span></i>)}
                </div>

                <div className="effect-comparison">
                  <div><span>Сейчас</span><strong>{selected.value(level)}</strong></div>
                  <ArrowRight />
                  <div className={maxed ? 'is-maxed' : ''}><span>{maxed ? 'Статус' : `После уровня ${level + 1}`}</span><strong>{maxed ? 'Установлен максимум' : selected.value(level + 1)}</strong></div>
                </div>
              </div>

              <aside className="installation-panel">
                <span>Смета установки</span>
                {maxed ? (
                  <div className="installed-seal"><Check /><strong>Узел собран</strong><small>Дальнейших ступеней нет</small></div>
                ) : (
                  <>
                    <div className="installation-price"><small>Следующая ступень</small><strong>${cost?.toLocaleString()}</strong></div>
                    <div className={`treasury-check ${shortage > 0 ? 'is-short' : ''}`}><span>В казне</span><strong>${stats.money.toLocaleString()}</strong><small>{shortage > 0 ? `Не хватает $${shortage.toLocaleString()}` : `Останется $${(stats.money - (cost ?? 0)).toLocaleString()}`}</small></div>
                    <button className={`install-button ${shortage > 0 ? 'insufficient' : ''}`} onClick={buySelected}>
                      <Wrench />{shortage > 0 ? `Нужно ещё $${shortage.toLocaleString()}` : 'Установить улучшение'}
                    </button>
                  </>
                )}
              </aside>
            </article>
          </div>
        </section>
      </main>

      <footer className="workshop-footer">
        {mode === 'between-levels' ? (
          <div><span>Следующий контракт</span><strong>Пласт {stats.level + 1}{nextLevelGoal === undefined ? '' : ` · базовая квота $${nextLevelGoal.toLocaleString()}`}</strong></div>
        ) : (
          <div><span>Лагерь старателя</span><strong>Покупки сохраняются сразу</strong></div>
        )}
        <button className="depart-button" onClick={onExit}>
          {mode === 'between-levels' ? <>К карте пластов<ArrowRight /></> : <><ArrowLeft />Вернуться в лагерь</>}
        </button>
      </footer>
    </div>
  );
}
