import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bomb, CheckCircle2, CircleDollarSign, Clock3, Flame, Gem, Home, Pause, Pickaxe, Play, RefreshCw, Sparkles, Target, Trophy, Volume2, VolumeX } from 'lucide-react';
import { DAILY_MISSIONS, DAILY_REWARDS, MINERAL_BY_TYPE, WEEKLY_MISSIONS, WEEKLY_REWARD, getLevelBonus, getLevelConfig, getLevelUnlocks, getUnlockedMinerals } from './gameData';
import { GameCanvas } from './components/GameCanvas';
import { MineralSprite } from './components/CollectionGrid';
import { ExpeditionMap } from './components/ExpeditionMap';
import { PerkDraft } from './components/PerkDraft';
import { MainMenu } from './components/MainMenu';
import { Shop, type ShopMode } from './components/Shop';
import { Wardrobe } from './components/Wardrobe';
import { CareerProfile, CollectionEvent, Difficulty, LevelSummary, MinerSkinId, MissionMetrics, PerkId, PlayerStats, Reward, UpgradeState } from './types';
import { createRun, getDayKey, getPreviousDayKey, loadSave, persistSave, refreshCareerPeriods, SAVE_VERSION } from './storage';
import { sounds } from './utils/audio';
import rewardChest from './assets/game/reward-chest.webp';
import { STAGE_CONTRACTS, StageContract, getBiomeForLevel, getCaveRewardMultiplier, isBossLevel, rollCaveEvent } from './worldData';
import { draftPerks } from './perkData';
import { FAILURE_SALVAGE_RATE } from './balance';
import { MINER_SKIN_BY_ID, MINER_SKINS } from './skins';

type GameState = 'menu' | 'map' | 'playing' | 'perk_draft' | 'level_clear' | 'shop' | 'wardrobe' | 'game_over';

const addProgress = (progress: MissionMetrics, event: Partial<MissionMetrics>): MissionMetrics => ({
  earnings: progress.earnings + (event.earnings ?? 0),
  items: progress.items + (event.items ?? 0),
  rareItems: progress.rareItems + (event.rareItems ?? 0),
  levels: progress.levels + (event.levels ?? 0),
  bestCombo: Math.max(progress.bestCombo, event.bestCombo ?? 0),
});

const grantToStats = (stats: PlayerStats, reward: Reward): PlayerStats => ({
  ...stats,
  money: stats.money + reward.money,
  dynamiteCount: stats.dynamiteCount + reward.dynamite,
});

const applyCollectionBatch = (career: CareerProfile, events: CollectionEvent[]): CareerProfile => {
  const fresh = refreshCareerPeriods(career);
  const progress = events.reduce<MissionMetrics>((total, event) => addProgress(total, {
    earnings: event.value,
    items: 'type' in event ? 1 : 0,
    rareItems: 'type' in event && event.rare ? 1 : 0,
    bestCombo: 'type' in event ? event.combo : 0,
  }), { earnings: 0, items: 0, rareItems: 0, levels: 0, bestCombo: 0 });
  const discovered = new Set(fresh.discovered);
  events.forEach((event) => {
    if ('type' in event) discovered.add(event.type);
  });
  return {
    ...fresh,
    totalMined: fresh.totalMined + progress.earnings,
    itemsCollected: fresh.itemsCollected + progress.items,
    rareCollected: fresh.rareCollected + progress.rareItems,
    discovered: [...discovered],
    daily: { ...fresh.daily, progress: addProgress(fresh.daily.progress, progress) },
    weekly: { ...fresh.weekly, progress: addProgress(fresh.weekly.progress, progress) },
  };
};

export default function App() {
  const [initial] = useState(loadSave);
  const [gameState, setGameState] = useState<GameState>(() => {
    const preview = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('preview') : null;
    if (preview === 'shop' || preview === 'wardrobe') return preview;
    return 'menu';
  });
  const [stats, setStats] = useState<PlayerStats>(initial.stats);
  const [upgrades, setUpgrades] = useState<UpgradeState>(initial.upgrades);
  const [career, setCareer] = useState<CareerProfile>(initial.career);
  const [shopMode, setShopMode] = useState<ShopMode>('camp');
  const [hasActiveRun, setHasActiveRun] = useState(initial.hasActiveRun);
  const [isPaused, setIsPaused] = useState(false);
  const [muted, setMuted] = useState(sounds.isMuted);
  const [failedSummary, setFailedSummary] = useState<LevelSummary | null>(null);
  const [run, setRun] = useState(initial.run);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [activeContract, setActiveContract] = useState<StageContract>(STAGE_CONTRACTS[0]);
  const claimLocks = useRef(new Set<string>());
  const purchaseLock = useRef(false);
  const pendingCollections = useRef<CollectionEvent[]>([]);
  const currentBiome = getBiomeForLevel(stats.level);
  const musicScene = gameState === 'playing' ? currentBiome.id : 'camp';
  const bossMusic = gameState === 'playing' && isBossLevel(stats.level);

  useEffect(() => {
    window.addEventListener('pointerup', sounds.enableAudio, true);
    window.addEventListener('keydown', sounds.enableAudio, true);
    return () => {
      window.removeEventListener('pointerup', sounds.enableAudio, true);
      window.removeEventListener('keydown', sounds.enableAudio, true);
    };
  }, []);

  useEffect(() => {
    sounds.setMusicScene(musicScene, bossMusic);
  }, [musicScene, bossMusic]);

  useEffect(() => {
    persistSave({ version: SAVE_VERSION, stats, upgrades, career, hasActiveRun, run });
  }, [stats, upgrades, career, hasActiveRun, run]);

  useEffect(() => {
    const refresh = () => setCareer((current) => refreshCareerPeriods(current));
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, []);

  const releaseClaimLock = (key: string) => window.setTimeout(() => claimLocks.current.delete(key), 500);

  const handleToggleMute = () => {
    setMuted(sounds.toggleMute());
    sounds.playGold();
  };

  const handleStartGame = (difficulty: Difficulty) => {
    pendingCollections.current = [];
    setStats((current) => ({
      ...current,
      totalScore: 0,
      level: 1,
      dynamiteCount: Math.max(1, current.dynamiteCount),
      difficulty,
      combosMax: 1,
    }));
    setCareer((current) => refreshCareerPeriods(current));
    setHasActiveRun(true);
    setMuted(sounds.isMuted);
    setIsPaused(false);
    setFailedSummary(null);
    setRun({ ...createRun(), cave: { level: 1, event: null } });
    setIsNewRecord(false);
    setGameState('map');
  };

  const handleCollection = (event: CollectionEvent) => {
    pendingCollections.current.push(event);
  };

  const handleAddDynamite = () => setStats((current) => ({ ...current, dynamiteCount: current.dynamiteCount + 1 }));

  const handleDecreaseDynamite = () => setStats((current) => ({ ...current, dynamiteCount: Math.max(0, current.dynamiteCount - 1) }));

  const handleLevelComplete = (summary: LevelSummary) => {
    const collected = pendingCollections.current;
    pendingCollections.current = [];
    const baseBonus = getLevelBonus(stats.level);
    const caveRewardMultiplier = getCaveRewardMultiplier(run.cave?.event ?? null);
    const rewardMultiplier = activeContract.rewardMultiplier * caveRewardMultiplier;
    const bonus = {
      ...baseBonus,
      money: Math.round(baseBonus.money * rewardMultiplier),
      xp: Math.round(baseBonus.xp * rewardMultiplier),
    };
    const choices = draftPerks(run.perks, summary.bossBonus > 0);
    setRun((current) => ({ ...current, checkpoint: { choices, picked: null, contract: activeContract.id, summary, bonus } }));
    setStats((current) => ({
      ...current,
      money: current.money + Math.round(summary.earned * caveRewardMultiplier) + bonus.money + (summary.earlyExtraction?.bonus ?? 0),
      totalScore: current.totalScore + summary.earned,
      combosMax: Math.max(current.combosMax, summary.maxCombo),
      dynamiteCount: current.dynamiteCount + bonus.dynamite,
    }));
    setCareer((current) => {
      const fresh = applyCollectionBatch(current, collected);
      return {
        ...fresh,
        xp: fresh.xp + bonus.xp,
        levelsCompleted: fresh.levelsCompleted + 1,
        highestLevel: Math.max(fresh.highestLevel, stats.level + 1),
        daily: { ...fresh.daily, progress: addProgress(fresh.daily.progress, { levels: 1 }) },
        weekly: { ...fresh.weekly, progress: addProgress(fresh.weekly.progress, { levels: 1 }) },
      };
    });
    setGameState('perk_draft');
  };

  const handlePickPerk = (id: PerkId) => {
    setRun((current) => {
      const checkpoint = current.checkpoint;
      if (!checkpoint || checkpoint.picked || !checkpoint.choices.includes(id)) return current;
      return { ...current, checkpoint: { ...checkpoint, picked: id }, perks: { ...current.perks, [id]: (current.perks[id] ?? 0) + 1 } };
    });
    sounds.playPerkPick();
    setGameState('level_clear');
  };

  const saveHighScore = (finalStats: PlayerStats) => {
    let scores: { score: number; level: number; date: string; diff: Difficulty }[] = [];
    try {
      const raw = localStorage.getItem('gold_miner_high_scores');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        scores = parsed.filter((item) => item && typeof item.score === 'number' && typeof item.level === 'number');
      }
    } catch {
      scores = [];
    }
    const newRecord = scores.length === 0 || finalStats.totalScore > scores[0].score;
    setIsNewRecord(newRecord);
    scores.push({ score: finalStats.totalScore, level: finalStats.level, date: new Date().toLocaleDateString('ru-RU'), diff: finalStats.difficulty });
    scores.sort((left, right) => right.score - left.score);
    try {
      localStorage.setItem('gold_miner_high_scores', JSON.stringify(scores.slice(0, 10)));
    } catch {
      return;
    }
  };

  const handleGameOver = (summary: LevelSummary) => {
    const collected = pendingCollections.current;
    pendingCollections.current = [];
    const salvagedMoney = Math.floor(summary.earned * FAILURE_SALVAGE_RATE);
    const finalStats = {
      ...stats,
      money: stats.money + salvagedMoney,
      totalScore: stats.totalScore + summary.earned,
      combosMax: Math.max(stats.combosMax, summary.maxCombo),
    };
    setStats(finalStats);
    setFailedSummary(summary);
    setRun(createRun());
    setHasActiveRun(false);
    setCareer((current) => {
      const fresh = applyCollectionBatch(current, collected);
      return { ...fresh, xp: fresh.xp + Math.floor(summary.earned / 25) };
    });
    saveHighScore(finalStats);
    setGameState('game_over');
  };

  const handlePurchaseUpgrade = (key: keyof UpgradeState, cost: number, maxLevel: number) => {
    if (purchaseLock.current || stats.money < cost || upgrades[key] >= maxLevel) return false;
    purchaseLock.current = true;
    setStats((current) => ({ ...current, money: current.money - cost }));
    setUpgrades((current) => ({ ...current, [key]: current[key] + 1 }));
    window.requestAnimationFrame(() => { purchaseLock.current = false; });
    return true;
  };

  const handleBuyDynamite = (cost: number) => {
    if (purchaseLock.current || stats.money < cost || stats.dynamiteCount >= 6) return false;
    purchaseLock.current = true;
    setStats((current) => ({ ...current, money: current.money - cost, dynamiteCount: current.dynamiteCount + 1 }));
    window.requestAnimationFrame(() => { purchaseLock.current = false; });
    return true;
  };

  const handleBuySkin = (id: MinerSkinId, cost: number) => {
    const skin = MINER_SKIN_BY_ID[id];
    if (!skin || skin.cost !== cost || purchaseLock.current || career.unlockedSkins.includes(id) || stats.money < cost) return false;
    purchaseLock.current = true;
    setStats((current) => ({ ...current, money: current.money - cost }));
    setCareer((current) => ({
      ...current,
      unlockedSkins: current.unlockedSkins.includes(id) ? current.unlockedSkins : [...current.unlockedSkins, id],
      activeSkin: id,
    }));
    sounds.playPurchase();
    window.requestAnimationFrame(() => { purchaseLock.current = false; });
    return true;
  };

  const handleEquipSkin = (id: MinerSkinId) => {
    setCareer((current) => current.unlockedSkins.includes(id) ? { ...current, activeSkin: id } : current);
    sounds.playGold();
  };

  const handleNextLevel = () => {
    const level = stats.level + 1;
    const event = rollCaveEvent(level);
    setRun((current) => ({ ...current, checkpoint: null, cave: { level, event } }));
    setStats((current) => ({ ...current, level: current.level + 1 }));
    setMuted(sounds.isMuted);
    setIsPaused(false);
    setGameState('map');
  };

  const handleContinue = () => {
    setMuted(sounds.isMuted);
    setIsPaused(false);
    if (run.checkpoint) {
      setActiveContract(STAGE_CONTRACTS.find(({ id }) => id === run.checkpoint?.contract) ?? STAGE_CONTRACTS[0]);
      setGameState(run.checkpoint.picked ? 'level_clear' : 'perk_draft');
      return;
    }
    if (run.cave?.level !== stats.level) {
      const event = rollCaveEvent(stats.level);
      setRun((current) => ({ ...current, cave: { level: stats.level, event } }));
    }
    setGameState('map');
  };

  const handleExitShop = () => {
    if (shopMode === 'between-levels') {
      handleNextLevel();
      return;
    }
    setGameState('menu');
  };

  const applyReward = (reward: Reward) => {
    setStats((current) => grantToStats(current, reward));
    setCareer((current) => ({
      ...current,
      xp: current.xp + reward.xp,
      specialUnlocks: reward.unlock && !current.specialUnlocks.includes(reward.unlock)
        ? [...current.specialUnlocks, reward.unlock]
        : current.specialUnlocks,
    }));
    sounds.playPurchase();
  };

  const handleClaimDaily = () => {
    const fresh = refreshCareerPeriods(career);
    const key = `daily:${getDayKey()}`;
    if (claimLocks.current.has(key) || fresh.lastDailyClaim === getDayKey()) return;
    claimLocks.current.add(key);
    const nextStreak = fresh.lastDailyClaim === getPreviousDayKey() ? fresh.dailyStreak + 1 : 1;
    const reward = DAILY_REWARDS[(nextStreak - 1) % DAILY_REWARDS.length];
    setCareer((current) => ({ ...refreshCareerPeriods(current), dailyStreak: nextStreak, lastDailyClaim: getDayKey() }));
    applyReward(reward);
    releaseClaimLock(key);
  };

  const handleClaimMission = (id: string) => {
    const fresh = refreshCareerPeriods(career);
    const mission = DAILY_MISSIONS.find((item) => item.id === id);
    const key = `mission:${fresh.daily.key}:${id}`;
    if (!mission || claimLocks.current.has(key) || fresh.daily.claimed.includes(id) || fresh.daily.progress[mission.metric] < mission.target) return;
    claimLocks.current.add(key);
    setCareer((current) => {
      const updated = refreshCareerPeriods(current);
      return { ...updated, daily: { ...updated.daily, claimed: [...updated.daily.claimed, id] } };
    });
    applyReward(mission.reward);
    releaseClaimLock(key);
  };

  const handleClaimWeekly = () => {
    const fresh = refreshCareerPeriods(career);
    const ready = WEEKLY_MISSIONS.every((mission) => fresh.weekly.progress[mission.metric] >= mission.target);
    const key = `weekly:${fresh.weekly.key}`;
    if (!ready || fresh.lastWeeklyClaim === fresh.weekly.key || claimLocks.current.has(key)) return;
    claimLocks.current.add(key);
    setCareer((current) => ({ ...refreshCareerPeriods(current), lastWeeklyClaim: fresh.weekly.key }));
    applyReward(WEEKLY_REWARD);
    releaseClaimLock(key);
  };

  const basePlan = getLevelConfig(stats.level, stats.difficulty, upgrades.pocketWatch);
  const currentPlan = {
    goal: Math.round(basePlan.goal * activeContract.goalMultiplier / 50) * 50,
    time: Math.max(30, Math.round(basePlan.time * activeContract.timeMultiplier)) + (run.perks.second_wind ?? 0) * 8,
    contract: activeContract.id,
  };
  const unlockedItems = getUnlockedMinerals(Math.max(career.highestLevel, stats.level), career.specialUnlocks);
  const activeSkin = MINER_SKIN_BY_ID[career.activeSkin] ?? MINER_SKINS[0];
  const caveEvent = run.cave?.event ?? null;

  if (gameState === 'menu') {
    return (
      <MainMenu
        stats={stats}
        career={career}
        hasActiveRun={hasActiveRun}
        perks={run.perks}
        onStartGame={handleStartGame}
        onContinue={handleContinue}
        onOpenShop={() => { setShopMode('camp'); setGameState('shop'); }}
        onOpenWardrobe={() => setGameState('wardrobe')}
        onClaimDaily={handleClaimDaily}
        onClaimMission={handleClaimMission}
        onClaimWeekly={handleClaimWeekly}
      />
    );
  }

  if (gameState === 'wardrobe') {
    return (
      <Wardrobe
        stats={stats}
        activeSkin={career.activeSkin}
        unlockedSkins={career.unlockedSkins}
        onBuySkin={handleBuySkin}
        onEquipSkin={handleEquipSkin}
        onBack={() => setGameState('menu')}
      />
    );
  }

  if (gameState === 'map') {
    return <ExpeditionMap stats={stats} upgrades={upgrades} caveEvent={caveEvent} perks={run.perks} onBack={() => setGameState('menu')} onLaunch={(contract) => {
      if (run.supplyLevel !== stats.level) {
        setRun((current) => ({ ...current, supplyLevel: stats.level }));
        setStats((current) => ({ ...current, dynamiteCount: current.dynamiteCount + (run.perks.demolition ?? 0) }));
      }
      setActiveContract(contract);
      setIsPaused(false);
      setGameState('playing');
    }} />;
  }

  if (gameState === 'playing') {
    return (
      <div className="app-shell game-page" style={{ '--active-cave': `url(${currentBiome.background})`, '--biome-accent': currentBiome.accent } as React.CSSProperties}>
        <header className="game-toolbar">
          <button className="game-brand" aria-label="Вернуться в меню" onClick={() => {
            if (window.confirm('Вернуться в меню? Текущий уровень начнётся заново.')) {
              pendingCollections.current = [];
              setGameState('menu');
            }
          }}><ArrowLeft size={17} /><span>AURUM</span></button>
          <div className="game-tools">
            <button className="icon-button" onClick={handleToggleMute} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
            <button className={`pause-button ${isPaused ? 'is-active' : ''}`} onClick={() => setIsPaused((value) => !value)}>{isPaused ? <Play size={17} /> : <Pause size={17} />}{isPaused ? 'Продолжить' : 'Пауза'}</button>
          </div>
        </header>
        <GameCanvas
          stats={stats}
          upgrades={upgrades}
          plan={currentPlan}
          perks={run.perks}
          caveEvent={caveEvent}
          background={currentBiome.background}
          minerSrc={activeSkin.image}
          skinId={activeSkin.id}
          unlockedItems={unlockedItems}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
          onDecreaseDynamite={handleDecreaseDynamite}
          onAddDynamite={handleAddDynamite}
          onCollection={handleCollection}
          isPaused={isPaused}
        />
      </div>
    );
  }

  if (gameState === 'perk_draft' && run.checkpoint) {
    return <PerkDraft choices={run.checkpoint.choices} perks={run.perks} level={stats.level} bossDefeated={run.checkpoint.summary.bossBonus > 0} background={currentBiome.background} onPick={handlePickPerk} />;
  }

  if (gameState === 'level_clear' && run.checkpoint) {
    const { summary: lastSummary, bonus: lastBonus } = run.checkpoint;
    const newUnlocks = getLevelUnlocks(stats.level + 1);
    return (
      <div className="result-scene success-result" style={{ '--result-bg': `url(${currentBiome.background})`, '--result-accent': currentBiome.accent } as React.CSSProperties}>
        <div className="result-scene-shade" />
        <img className="result-miner" src={activeSkin.image} alt={`${activeSkin.name} у лебёдки`} />
        <main className="haul-report">
          <div className="success-stamp"><CheckCircle2 />Квота выполнена</div>
          <span className="report-kicker">Отчёт экспедиции · пласт {stats.level}</span>
          <h1>Отличная добыча,<br />старатель!</h1>
          <div className="haul-total"><span>Поднято на поверхность</span><strong>+${lastSummary.earned.toLocaleString()}</strong></div>
          <div className="haul-medals">
            <div><Pickaxe /><span>Находок</span><strong>{lastSummary.itemsCollected}</strong></div>
            <div><Flame /><span>Комбо</span><strong>×{lastSummary.maxCombo}</strong></div>
            <div><Gem /><span>Редких</span><strong>{lastSummary.rareCollected}</strong></div>
          </div>
          <div className="guild-payout"><img src={rewardChest} alt="" /><div><span>Премия по контракту ×{(activeContract.rewardMultiplier * getCaveRewardMultiplier(caveEvent)).toFixed(2)}</span><strong>+${lastBonus.money} · +{lastBonus.xp} XP{lastBonus.dynamite ? ` · +${lastBonus.dynamite} TNT` : ''}</strong></div></div>
          {lastSummary.bossBonus > 0 && <div className="extraction-report"><Trophy size={16} /><span>Жила-исполин повержена</span><strong>+${lastSummary.bossBonus.toLocaleString()}</strong></div>}
          {caveEvent === 'darkness' && <div className="extraction-report"><Sparkles size={16} /><span>Надбавка за добычу в темноте</span><strong>+${Math.round(lastSummary.earned * (getCaveRewardMultiplier(caveEvent) - 1)).toLocaleString()}</strong></div>}
          {lastSummary.earlyExtraction && (
            <div className="extraction-report"><Clock3 size={16} /><span>Премия за досрочный подъём · {lastSummary.earlyExtraction.seconds} с</span><strong>+${lastSummary.earlyExtraction.bonus.toLocaleString()}</strong></div>
          )}
          <div className="report-actions"><button onClick={() => { setShopMode('between-levels'); setGameState('shop'); }}>Зайти в мастерскую<ArrowRight /></button><button onClick={handleNextLevel}>К карте пластов</button></div>
        </main>
        {newUnlocks.length > 0 && (
          <aside className="new-discoveries"><span><Sparkles />Новые образцы</span>{newUnlocks.map((type) => { const item = MINERAL_BY_TYPE[type as keyof typeof MINERAL_BY_TYPE]; return <div key={type} style={{ '--discovery-color': item.color } as React.CSSProperties}><MineralSprite item={item} /><span><strong>{item.name}</strong><small>{item.description}</small></span><em>${item.value}</em></div>; })}</aside>
        )}
      </div>
    );
  }

  if (gameState === 'shop') {
    return <Shop stats={stats} upgrades={upgrades} onPurchaseUpgrade={handlePurchaseUpgrade} onBuyDynamite={handleBuyDynamite} mode={shopMode} onExit={handleExitShop} nextLevelGoal={shopMode === 'between-levels' ? getLevelConfig(stats.level + 1, stats.difficulty, upgrades.pocketWatch).goal : undefined} />;
  }

  const lastSummary = failedSummary;
  const missing = Math.max(0, currentPlan.goal - (lastSummary?.earned ?? 0));
  return (
    <div className="result-scene failed-result" style={{ '--result-bg': `url(${currentBiome.background})` } as React.CSSProperties}>
      <div className="result-scene-shade" />
      <img className="result-miner" src={activeSkin.image} alt={`${activeSkin.name} у лебёдки`} />
      <main className="haul-report">
        {isNewRecord && <div className="new-record"><Trophy />Новый личный рекорд</div>}
        <div className="failure-stamp"><Target />Квота не выполнена</div>
        <span className="report-kicker">Смена завершена · пласт {stats.level}</span>
        <h1>До цели не хватило<br />${missing.toLocaleString()}</h1>
        <p className="failure-copy">Артель спасла 65% добычи — <strong>${Math.floor((lastSummary?.earned ?? 0) * FAILURE_SALVAGE_RATE).toLocaleString()}</strong> уже в казне. Вернись с новым планом или выбери другой контракт.</p>
        <div className="quota-gauge"><div><span style={{ width: `${Math.min(100, (lastSummary?.earned ?? 0) / currentPlan.goal * 100)}%` }} /></div><strong>${(lastSummary?.earned ?? 0).toLocaleString()} <small>/ ${currentPlan.goal.toLocaleString()}</small></strong></div>
        <div className="haul-medals"><div><CircleDollarSign /><span>Счёт рейда</span><strong>${stats.totalScore.toLocaleString()}</strong></div><div><Flame /><span>Комбо</span><strong>×{stats.combosMax}</strong></div><div><Bomb /><span>Динамит</span><strong>{stats.dynamiteCount}</strong></div></div>
        <div className="report-actions"><button onClick={() => handleStartGame(stats.difficulty)}><RefreshCw />Новая экспедиция</button><button onClick={() => setGameState('menu')}><Home />Вернуться в лагерь</button></div>
      </main>
    </div>
  );
}
