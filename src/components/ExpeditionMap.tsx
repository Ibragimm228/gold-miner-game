import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, ChevronRight, Clock3, Coins, Flag, Gem, Map, Pickaxe, Shield, Skull, Sparkles } from 'lucide-react';
import { MINERAL_BY_TYPE, getLevelConfig } from '../gameData';
import { PlayerStats, UpgradeState } from '../types';
import { StageContract, getBiomeForLevel, getStageContracts } from '../worldData';

interface ExpeditionMapProps {
  stats: PlayerStats;
  upgrades: UpgradeState;
  onLaunch: (contract: StageContract) => void;
  onBack: () => void;
}

export function ExpeditionMap({ stats, upgrades, onLaunch, onBack }: ExpeditionMapProps) {
  const biome = getBiomeForLevel(stats.level);
  const contracts = useMemo(() => getStageContracts(stats.level), [stats.level]);
  const [selectedId, setSelectedId] = useState(contracts[0].id);
  const selected = contracts.find((contract) => contract.id === selectedId) ?? contracts[0];
  const basePlan = getLevelConfig(stats.level, stats.difficulty, upgrades.pocketWatch);
  const goal = Math.round(basePlan.goal * selected.goalMultiplier / 50) * 50;
  const time = Math.max(30, Math.round(basePlan.time * selected.timeMultiplier));
  const route = Array.from({ length: 5 }, (_, index) => stats.level + index);

  return (
    <div className="expedition-map-screen" style={{ '--biome-image': `url(${biome.background})`, '--biome-accent': biome.accent, '--biome-glow': biome.glow } as React.CSSProperties}>
      <div className="map-scene-shade" />
      <header className="map-topbar">
        <button className="back-to-camp" onClick={onBack}><ArrowLeft />Лагерь</button>
        <div className="map-title"><span>Маршрут экспедиции</span><h1>{biome.name}</h1><small>{biome.subtitle}</small></div>
        <div className="difficulty-seal"><Shield /><span>Режим</span><strong>{stats.difficulty}</strong></div>
      </header>

      <main className="map-layout">
        <section className="route-board">
          <div className="route-intro"><span><Map />Карта штрека</span><p>{biome.description}</p></div>
          <div className="route-line">
            {route.map((level, index) => (
              <div className={`${index === 0 ? 'current' : ''} ${index === route.length - 1 ? 'boss' : ''}`} key={level}>
                <i>{index === route.length - 1 ? <Skull /> : index === 0 ? <Pickaxe /> : <Flag />}</i>
                <span>Пласт {level}</span>
                <small>{index === 0 ? 'Текущий' : index === route.length - 1 ? 'Хранилище' : 'Не разведано'}</small>
              </div>
            ))}
          </div>
          <div className="biome-intel">
            <div><span><AlertTriangle />Опасности</span>{biome.hazards.map((hazard) => <strong key={hazard}>{hazard}</strong>)}</div>
            <div><span><Gem />Основные находки</span><div className="featured-ores">{biome.featured.map((type) => { const mineral = MINERAL_BY_TYPE[type]; return <i key={type} style={{ '--ore-color': mineral.color } as React.CSSProperties} title={mineral.name} />; })}</div></div>
          </div>
        </section>

        <section className="contract-choice">
          <div className="contract-choice-head"><span><Sparkles />Выбор артели</span><h2>Как пройдёт смена?</h2><p>Риск объявлен заранее. Более сложный контракт приносит больше денег и опыта.</p></div>
          <div className="map-contracts">
            {contracts.map((contract) => (
              <button className={selected.id === contract.id ? 'selected' : ''} key={contract.id} onClick={() => setSelectedId(contract.id)}>
                <span className="contract-danger">{Array.from({ length: 3 }, (_, index) => <i className={index < contract.danger ? 'lit' : ''} key={index} />)}</span>
                <small>{contract.badge}</small>
                <h3>{contract.title}</h3>
                <p>{contract.description}</p>
                <em>{contract.warning}</em>
              </button>
            ))}
          </div>
          <div className="briefing-strip">
            <div><Coins /><span>Квота</span><strong>${goal.toLocaleString()}</strong></div>
            <div><Clock3 /><span>Время</span><strong>{time} сек.</strong></div>
            <div><Sparkles /><span>Премия</span><strong>×{selected.rewardMultiplier.toFixed(2)}</strong></div>
          </div>
          <button className="launch-expedition" onClick={() => onLaunch(selected)}><Pickaxe />Начать спуск<ChevronRight /></button>
        </section>
      </main>
    </div>
  );
}
