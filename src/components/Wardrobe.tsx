import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Coins, LockKeyhole, Sparkles, Wrench } from 'lucide-react';
import workshopBackground from '../assets/game/workshop.webp';
import { MINER_SKINS, MINER_SKIN_BY_ID } from '../skins';
import type { MinerSkinId, PlayerStats } from '../types';

interface WardrobeProps {
  stats: PlayerStats;
  activeSkin: MinerSkinId;
  unlockedSkins: MinerSkinId[];
  onBuySkin: (id: MinerSkinId, cost: number) => boolean;
  onEquipSkin: (id: MinerSkinId) => void;
  onBack: () => void;
}

export function Wardrobe({
  stats,
  activeSkin,
  unlockedSkins,
  onBuySkin,
  onEquipSkin,
  onBack,
}: WardrobeProps) {
  const [selectedId, setSelectedId] = useState<MinerSkinId>(activeSkin);
  const [notice, setNotice] = useState('Выбери образ и примерь его перед следующим спуском.');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const unlocked = useMemo(
    () => new Set<MinerSkinId>(['classic', activeSkin, ...unlockedSkins]),
    [activeSkin, unlockedSkins],
  );
  const selected = MINER_SKIN_BY_ID[selectedId] ?? MINER_SKINS[0];
  const selectedIsOwned = unlocked.has(selected.id);
  const selectedIsActive = selected.id === activeSkin;
  const missingMoney = Math.max(0, selected.cost - stats.money);

  useEffect(() => {
    setSelectedId(activeSkin);
  }, [activeSkin]);

  const selectSkin = (id: MinerSkinId, announce = true) => {
    setSelectedId(id);
    if (announce) {
      const skin = MINER_SKIN_BY_ID[id];
      setNotice(`${skin.name}: ${unlocked.has(id) ? 'образ доступен' : `стоимость $${skin.cost.toLocaleString()}`}.`);
    }
  };

  const focusSkinAt = (index: number) => {
    const normalizedIndex = (index + MINER_SKINS.length) % MINER_SKINS.length;
    const skin = MINER_SKINS[normalizedIndex];
    selectSkin(skin.id);
    window.requestAnimationFrame(() => tabRefs.current[normalizedIndex]?.focus());
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      focusSkinAt(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusSkinAt(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusSkinAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusSkinAt(MINER_SKINS.length - 1);
    }
  };

  const handlePrimaryAction = () => {
    if (selectedIsActive) {
      setNotice(`${selected.name} уже надет.`);
      return;
    }

    if (selectedIsOwned) {
      onEquipSkin(selected.id);
      setNotice(`${selected.name} надет. Образ появится в шахте и в отчётах экспедиции.`);
      return;
    }

    if (onBuySkin(selected.id, selected.cost)) {
      onEquipSkin(selected.id);
      setNotice(`${selected.name} куплен и сразу надет.`);
      return;
    }

    setNotice(
      missingMoney > 0
        ? `Не хватает $${missingMoney.toLocaleString()} для покупки образа «${selected.name}».`
        : `Не удалось купить образ «${selected.name}». Повтори попытку.`,
    );
  };

  const actionLabel = selectedIsActive
    ? 'Надето'
    : selectedIsOwned
      ? 'Надеть образ'
      : missingMoney > 0
        ? `Не хватает $${missingMoney.toLocaleString()}`
        : `Купить за $${selected.cost.toLocaleString()}`;

  return (
    <div
      className="wardrobe-screen"
      style={{ '--wardrobe-bg': `url(${workshopBackground})` } as React.CSSProperties}
    >
      <div className="wardrobe-shade" />

      <header className="wardrobe-topbar">
        <button className="wardrobe-back" type="button" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          <span>Вернуться в лагерь</span>
        </button>
        <div className="wardrobe-brand">
          <Wrench aria-hidden="true" />
          <span><small>Снаряжение артели</small><strong>Гардероб</strong></span>
        </div>
        <div className="wardrobe-wallet" aria-label={`В казне $${stats.money.toLocaleString()}`}>
          <Coins aria-hidden="true" />
          <span>Казна</span>
          <strong>${stats.money.toLocaleString()}</strong>
        </div>
      </header>

      <main className="wardrobe-layout">
        <section className="wardrobe-catalog" aria-labelledby="wardrobe-heading">
          <div className="wardrobe-heading">
            <span><Sparkles aria-hidden="true" />Образы старателя</span>
            <h1 id="wardrobe-heading">Выбери свой стиль</h1>
            <p>Образ не меняет баланс — только то, как тебя запомнят глубины.</p>
          </div>

          <div className="wardrobe-tabs" role="tablist" aria-label="Доступные образы">
            {MINER_SKINS.map((skin, index) => {
              const isOwned = unlocked.has(skin.id);
              const isActive = skin.id === activeSkin;
              const isSelected = skin.id === selected.id;
              return (
                <button
                  className={`wardrobe-tab ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''} ${isOwned ? 'owned' : 'locked'}`}
                  id={`wardrobe-tab-${skin.id}`}
                  key={skin.id}
                  ref={(element) => { tabRefs.current[index] = element; }}
                  type="button"
                  role="tab"
                  aria-controls="wardrobe-detail"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => selectSkin(skin.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  style={{ '--skin-accent': skin.accent } as React.CSSProperties}
                >
                  <span className="wardrobe-tab-art"><img src={skin.image} alt="" /></span>
                  <span className="wardrobe-tab-copy">
                    <small>{skin.title}</small>
                    <strong>{skin.name}</strong>
                    <em>
                      {isActive
                        ? <><Check aria-hidden="true" />Надет</>
                        : isOwned
                          ? <><Check aria-hidden="true" />Куплен</>
                          : <><LockKeyhole aria-hidden="true" />${skin.cost.toLocaleString()}</>}
                    </em>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className={`wardrobe-detail ${selectedIsOwned ? 'owned' : 'locked'}`}
          id="wardrobe-detail"
          role="tabpanel"
          aria-labelledby={`wardrobe-tab-${selected.id}`}
          style={{ '--skin-accent': selected.accent } as React.CSSProperties}
        >
          <div className="wardrobe-preview">
            <div className="wardrobe-preview-glow" />
            <img src={selected.image} alt={`Образ «${selected.name}»`} />
            {selectedIsActive && <span className="wardrobe-equipped"><Check aria-hidden="true" />Сейчас надет</span>}
          </div>

          <div className="wardrobe-description">
            <span className="wardrobe-eyebrow">{selected.title}</span>
            <h2>{selected.name}</h2>
            <p>{selected.description}</p>

            <dl className="wardrobe-readout">
              <div><dt>Стоимость</dt><dd>{selected.cost === 0 ? 'Базовый' : `$${selected.cost.toLocaleString()}`}</dd></div>
              <div><dt>Статус</dt><dd>{selectedIsActive ? 'Надет' : selectedIsOwned ? 'Куплен' : 'Не куплен'}</dd></div>
            </dl>

            <p className="wardrobe-status" id="wardrobe-status" role="status" aria-live="polite" aria-atomic="true">
              {notice}
            </p>

            <button
              className="wardrobe-action"
              type="button"
              onClick={handlePrimaryAction}
              disabled={selectedIsActive}
              aria-describedby="wardrobe-status"
            >
              {selectedIsActive || selectedIsOwned ? <Check aria-hidden="true" /> : missingMoney > 0 ? <Coins aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              <span>{actionLabel}</span>
              {!selectedIsOwned && <strong>${selected.cost.toLocaleString()}</strong>}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
