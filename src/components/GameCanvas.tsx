import React, { useRef, useEffect, useState } from 'react';
import { ArrowUp, Bomb, Clock3, Crosshair, Flame, Pause, Sparkles, Target } from 'lucide-react';
import type { CaveEventId, CollectionEvent, ItemType, LevelSummary, PlayerStats, RunPerks, UpgradeState, MinerSkinId } from '../types';
import { PERKS, PERK_COLORS } from '../perkData';
import { CAVE_EVENTS, isBossLevel } from '../worldData';
import { sounds } from '../utils/audio';
import { MINERAL_ATLAS } from '../mineralSprites';
import { getEarlyExtractionBonus } from '../balance';
import { generateItems } from '../game/levelGen';
import { hasBlastTarget, launchHook as startHook, throwDynamite as startDynamite, updatePhysics, type PhysicsEvents } from '../game/physics';
import { createGameState, resetLevel, resizeWorld, type GameState, type LevelPlan } from '../game/state';
import { BackgroundLayer } from '../game/render/background';
import { renderScene } from '../game/render/scene';
import { createCaveThreats } from '../game/cave';

interface GameCanvasProps {
  stats: PlayerStats;
  upgrades: UpgradeState;
  plan: LevelPlan;
  perks: RunPerks;
  caveEvent: CaveEventId | null;
  background: string;
  minerSrc: string;
  skinId: MinerSkinId;
  unlockedItems: ItemType[];
  onLevelComplete: (summary: LevelSummary) => void;
  onGameOver: (summary: LevelSummary) => void;
  onDecreaseDynamite: () => void;
  onAddDynamite: () => void;
  onCollection: (event: CollectionEvent) => void;
  isPaused: boolean;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  stats,
  upgrades,
  plan,
  perks,
  caveEvent,
  background,
  minerSrc,
  skinId,
  unlockedItems,
  onLevelComplete,
  onGameOver,
  onDecreaseDynamite,
  onAddDynamite,
  onCollection,
  isPaused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backgroundRef = useRef<HTMLImageElement | null>(null);
  const backgroundLayerRef = useRef<BackgroundLayer | null>(null);
  const minerRef = useRef<HTMLImageElement | null>(null);
  const mineralAtlasRef = useRef<HTMLImageElement | null>(null);

  const [timeLeft, setTimeLeft] = useState(plan.time);
  const [currentScore, setCurrentScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [dynamiteCount, setDynamiteCount] = useState(stats.dynamiteCount);
  const [showIntro, setShowIntro] = useState(true);
  const introRef = useRef(true);
  const [blastReady, setBlastReady] = useState(false);
  const blastReadyRef = useRef(false);

  const [mysteryAlert, setMysteryAlert] = useState<string | null>(null);

  const gameStateRef = useRef<GameState | null>(null);
  const game = gameStateRef.current ?? (gameStateRef.current = createGameState(upgrades));
  const levelEndedRef = useRef(false);
  const quotaReached = currentScore >= plan.goal;
  const event = caveEvent ? CAVE_EVENTS[caveEvent] : null;
  const activePerks = PERKS.filter(({ id }) => perks[id]);

  const dismissIntro = () => {
    introRef.current = false;
    setShowIntro(false);
  };

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debugWindow = window as typeof window & { __AURUM_DEBUG_STATE__?: typeof game };
    debugWindow.__AURUM_DEBUG_STATE__ = game;
    return () => { delete debugWindow.__AURUM_DEBUG_STATE__; };
  }, []);

  useEffect(() => {
    const cave = new Image();
    cave.src = background;
    cave.decode().catch(() => undefined);
    backgroundRef.current = cave;
    const mineralAtlas = new Image();
    mineralAtlas.src = MINERAL_ATLAS;
    mineralAtlas.decode().catch(() => undefined);
    mineralAtlasRef.current = mineralAtlas;
  }, [background]);

  useEffect(() => {
    const miner = new Image();
    miner.src = minerSrc;
    miner.decode().catch(() => undefined);
    minerRef.current = miner;
  }, [minerSrc]);

  useEffect(() => {
    setDynamiteCount(stats.dynamiteCount);
  }, [stats.dynamiteCount]);

  useEffect(() => {
    setTimeLeft(plan.time);
    setCurrentScore(0);
    setCombo(1);
    setShowIntro(true);
    introRef.current = true;
    setBlastReady(false);
    blastReadyRef.current = false;
    levelEndedRef.current = false;

    resetLevel(game, generateItems(stats.level, stats.difficulty, game.width, game.height, plan, upgrades, unlockedItems), plan.goal, perks, caveEvent, createCaveThreats(stats.level));
  }, [stats.level, stats.difficulty, plan.contract, plan.goal, plan.time, perks, caveEvent]);

  useEffect(() => {
    if (isPaused || showIntro || levelEndedRef.current) return;

    const timer = setInterval(() => {
      setTimeLeft((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [stats.level, isPaused, showIntro]);

  useEffect(() => {
    if (timeLeft === 0) finishLevel();
  }, [timeLeft]);

  useEffect(() => {
    if (quotaReached && !levelEndedRef.current) sounds.playQuota();
  }, [quotaReached]);

  useEffect(() => {
    const timer = window.setTimeout(dismissIntro, 2600);
    return () => window.clearTimeout(timer);
  }, [stats.level]);

  const finishLevel = (early = false) => {
    if (levelEndedRef.current) return;
    const success = game.moneyEarnedThisLevel >= plan.goal;
    if (early && (!success || isPaused || timeLeft === 0)) return;
    levelEndedRef.current = true;
    const summary: LevelSummary = {
      earned: game.moneyEarnedThisLevel,
      maxCombo: game.maxComboThisLevel,
      itemsCollected: game.itemsCollected,
      rareCollected: game.rareCollected,
      earlyExtraction: early ? { seconds: timeLeft, bonus: getEarlyExtractionBonus(timeLeft, stats.level) } : null,
      bossBonus: game.bossBonus,
    };
    if (success) {
      sounds.playWin();
      onLevelComplete(summary);
    } else {
      sounds.playLose();
      onGameOver(summary);
    }
  };

  const throwDynamite = () => {
    if (isPaused || showIntro || levelEndedRef.current) return;
    startDynamite(game, dynamiteCount, onDecreaseDynamite);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPaused || e.defaultPrevented || (e.target instanceof Element && e.target.closest(
        'button, a[href], input, select, textarea, summary, [role="button"], [contenteditable]:not([contenteditable="false"])',
      ))) return;

      if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault();
        launchHook();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        throwDynamite();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dynamiteCount, isPaused, showIntro]);

  const launchHook = () => {
    if (isPaused || showIntro || levelEndedRef.current) return;
    startHook(game);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId: number | undefined;
    let renderScale = 1;
    const stage = canvas.parentElement ?? canvas;
    const backgroundLayer = backgroundLayerRef.current ?? (backgroundLayerRef.current = new BackgroundLayer());
    const drawScene = () => {
      renderScene(ctx, game, {
        cave: backgroundRef.current,
        miner: minerRef.current,
        atlas: mineralAtlasRef.current,
      }, backgroundLayer, renderScale, upgrades.metalDetector > 0);
    };

    const resizeCanvas = () => {
      const rect = stage.getBoundingClientRect();
      const cssWidth = Math.max(1, rect.width);
      const cssHeight = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const logicalShortAxis = Math.min(cssWidth, cssHeight) < 600 ? 480 : 600;
      const aspect = cssWidth / cssHeight;
      const nextWidth = aspect >= 1 ? logicalShortAxis * aspect : logicalShortAxis;
      const nextHeight = aspect >= 1 ? logicalShortAxis : logicalShortAxis / aspect;
      resizeWorld(game, nextWidth, nextHeight);

      const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
      const backingSizeChanged = canvas.width !== pixelWidth || canvas.height !== pixelHeight;
      if (backingSizeChanged) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      renderScale = Math.min(pixelWidth / game.width, pixelHeight / game.height);
      const offsetX = (pixelWidth - game.width * renderScale) / 2;
      const offsetY = (pixelHeight - game.height * renderScale) / 2;
      ctx.setTransform(renderScale, 0, 0, renderScale, offsetX, offsetY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (isPaused && backingSizeChanged) drawScene();
    };

    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(stage);
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    let previousTime = performance.now();
    let accumulator = 0;

    const events: PhysicsEvents = {
      addDynamite: () => {
        setDynamiteCount((previous) => previous + 1);
        onAddDynamite();
      },
      changeTime: (seconds) => setTimeLeft((previous) => Math.max(0, previous + seconds)),
      showMysteryAlert: (message, milliseconds) => {
        setMysteryAlert(message);
        window.setTimeout(() => setMysteryAlert(null), milliseconds);
      },
      setCombo,
      setScore: setCurrentScore,
      onCollection,
    };

    const updateAndRender = (timestamp: number) => {
      accumulator += Math.min(50, timestamp - previousTime);
      previousTime = timestamp;
      while (accumulator >= 1000 / 60) {
        updatePhysics(game, upgrades, events, stats.level, !introRef.current);
        accumulator -= 1000 / 60;
      }
      const ready = hasBlastTarget(game);
      if (ready !== blastReadyRef.current) {
        blastReadyRef.current = ready;
        setBlastReady(ready);
      }
      drawScene();
      animFrameId = requestAnimationFrame(updateAndRender);
    };

    if (!isPaused) animFrameId = requestAnimationFrame(updateAndRender);

    return () => {
      if (animFrameId !== undefined) cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [isPaused, stats.dynamiteCount, stats.level, upgrades]);

  const progress = Math.min(100, currentScore / Math.max(1, plan.goal) * 100);

  return (
    <main className={`game-frame ${timeLeft <= 10 ? 'is-urgent' : ''}${quotaReached ? ' is-quota-reached' : ''}`}>
      <section className="game-hud">
        <div className="score-block">
          <div className="hud-label"><span><Target size={14} /> Добыча</span><strong>{Math.round(progress)}%</strong></div>
          <div className="score-line"><strong>${currentScore.toLocaleString()}</strong><span>из ${plan.goal.toLocaleString()}</span></div>
          <div className="progress-track score-progress"><span style={{ width: `${progress}%` }} /></div>
        </div>
        <div className="hud-status">
          <div key={combo} className={`combo-chip ${combo > 1 ? 'is-active' : ''}`} data-tier={combo}><Flame size={16} /><span>Комбо</span><strong>×{combo}</strong></div>
          <div className="dynamite-chip"><Bomb size={16} /><span>TNT</span><strong>{dynamiteCount}</strong></div>
          {(event || activePerks.length > 0 || isBossLevel(stats.level)) && (
            <div className="run-hud">
              {event && <span className="run-pip" title={event.description} style={{ color: event.color }}>{event.symbol} {event.name}</span>}
              {isBossLevel(stats.level) && <span className="run-pip" style={{ color: '#ffcb78' }}>Жила-исполин</span>}
              {activePerks.map((perk) => {
                const tooltip = `${perk.name} · ур. ${perks[perk.id]}. ${perk.description}`;
                return <button type="button" className="run-pip run-perk" key={perk.id} aria-label={tooltip} data-tooltip={tooltip} style={{ color: PERK_COLORS[perk.rarity] }}>{perk.symbol}{perks[perk.id]}</button>;
              })}
            </div>
          )}
        </div>
        <div className="timer-block"><span><Clock3 size={14} /> Осталось</span><strong>{String(timeLeft).padStart(2, '0')}<small>с</small></strong></div>
      </section>

      <div className="canvas-stage">
        <canvas ref={canvasRef} onClick={launchHook} className="game-canvas" aria-label="Игровая шахта" data-skin={skinId} />
        {showIntro && !isPaused && (
          <button className="level-intro" onClick={dismissIntro}>
            <span>Пласт {stats.level}{isBossLevel(stats.level) ? ' · Жила-исполин' : ''}</span>
            <strong>Квота ${plan.goal.toLocaleString()}</strong>
            {event && <small style={{ color: event.color }}>{event.name}</small>}
            <small className="intro-keyboard">Клик или пробел — крюк · стрелка вверх — динамит</small>
            <small className="intro-touch">Коснись шахты, чтобы запустить крюк · кнопка «Динамит» сбросит груз</small>
          </button>
        )}
        {mysteryAlert && <div className="mystery-alert"><Sparkles size={18} />{mysteryAlert}</div>}
        {isPaused && <div className="pause-overlay"><Pause size={30} /><strong>Пауза</strong><span>Таймер и шахта остановлены</span></div>}
        <div className="rotate-hint">Поверни устройство для более точной добычи</div>
      </div>

      {quotaReached && (
        <aside className="quota-toast">
          <div role="status"><Sparkles size={18} /><strong>Квота выполнена!</strong></div>
          <button onClick={() => finishLevel(true)} disabled={isPaused || timeLeft === 0}>
            <ArrowUp size={18} /> Подняться наверх <span>+${getEarlyExtractionBonus(timeLeft, stats.level).toLocaleString()}</span>
          </button>
        </aside>
      )}

      <section className="game-controls">
        <div className="control-context"><span>Сложность</span><strong>{stats.difficulty}</strong></div>
        <button className="hook-button" onClick={launchHook}><Crosshair size={20} /><span>Запустить крюк</span></button>
        <button className="blast-button" onClick={throwDynamite} aria-label="Динамит" disabled={!blastReady || dynamiteCount === 0 || isPaused || showIntro}><Bomb size={19} /><span>Динамит</span><strong>{dynamiteCount}</strong></button>
      </section>
    </main>
  );
};
