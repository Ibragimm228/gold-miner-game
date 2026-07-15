import React, { useRef, useEffect, useState } from 'react';
import { Bomb, Clock3, Crosshair, Flame, Pause, Sparkles, Target } from 'lucide-react';
import { CollectionEvent, ItemType, LevelSummary, MineItem, PlayerStats, UpgradeState, VisualEffect, Difficulty, MinerSkinId } from '../types';
import { sounds } from '../utils/audio';
import { MINERAL_BY_TYPE } from '../gameData';
import { MINERAL_ATLAS, MINERAL_ATLAS_COLUMNS, MINERAL_ATLAS_ROWS, MINERAL_SPRITES } from '../mineralSprites';
import { getBiomeForLevel, type BiomeId, type ContractKind } from '../worldData';
import { COMBO_MULTIPLIERS, UPGRADE_BALANCE, getFieldSupplyMultiplier } from '../balance';

const CORE_GOLD: readonly ItemType[] = ['gold_small', 'gold_medium', 'gold_large'];

const BIOME_EXTRA_ITEMS: Record<BiomeId, readonly ItemType[]> = {
  old_mine: ['diamond'],
  crystal_grotto: ['diamond'],
  ancient_depths: ['treasure_chest', 'alien_artifact', 'crown', 'star_fragment'],
};

interface GameCanvasProps {
  stats: PlayerStats;
  upgrades: UpgradeState;
  plan: { goal: number; time: number; contract: ContractKind };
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
  const minerRef = useRef<HTMLImageElement | null>(null);
  const mineralAtlasRef = useRef<HTMLImageElement | null>(null);

  const [timeLeft, setTimeLeft] = useState(plan.time);
  const [currentScore, setCurrentScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [dynamiteCount, setDynamiteCount] = useState(stats.dynamiteCount);
  const [showIntro, setShowIntro] = useState(true);
  
  const [mysteryAlert, setMysteryAlert] = useState<string | null>(null);

  const gameStateRef = useRef({
    width: 800,
    height: 600,
    
    minerX: 400,
    minerY: 90,
    hookX: 400,
    hookY: 105,
    hookAngle: 0,
    hookLength: 35,
    minHookLength: 35,
    maxHookLength: 570,
    hookState: 'swinging' as 'swinging' | 'shooting' | 'reeling' | 'frozen',
    swingSpeed: 0.022,
    swingDir: 1,
    attachedItem: null as MineItem | null,
    
    dynamiteThrown: false,
    dynamiteProgress: 0,
    dynamiteTarget: null as MineItem | null,
    
    items: [] as MineItem[],
    effects: [] as VisualEffect[],
    screenShake: 0,
    
    moneyEarnedThisLevel: 0,
    maxComboThisLevel: 1,
    currentCombo: 1,
    valuableStreak: 0,
    itemsCollected: 0,
    rareCollected: 0,
    
    minerState: 'idle' as 'idle' | 'throwing' | 'reeling_empty' | 'reeling_light' | 'reeling_heavy' | 'cheering' | 'crying',
    minerAnimTimer: 0,
    sweatTimer: 0,
    
    tempStrengthPulls: 0,
    
    metalDetector: upgrades.metalDetector > 0,
  });
  const levelEndedRef = useRef(false);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debugWindow = window as typeof window & { __AURUM_DEBUG_STATE__?: typeof gameStateRef.current };
    debugWindow.__AURUM_DEBUG_STATE__ = gameStateRef.current;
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
    levelEndedRef.current = false;

    generateItems(stats.level, stats.difficulty);

    const g = gameStateRef.current;
    g.moneyEarnedThisLevel = 0;
    g.maxComboThisLevel = 1;
    g.currentCombo = 1;
    g.valuableStreak = 0;
    g.itemsCollected = 0;
    g.rareCollected = 0;
    g.hookState = 'swinging';
    g.hookLength = g.minHookLength;
    g.attachedItem = null;
    g.dynamiteThrown = false;
    g.dynamiteTarget = null;
    g.minerState = 'idle';
    g.tempStrengthPulls = 0;
    g.effects = [];
  }, [stats.level, stats.difficulty, plan.contract, plan.goal, plan.time]);

  useEffect(() => {
    if (isPaused || showIntro || levelEndedRef.current) return;

    const timer = setInterval(() => {
      setTimeLeft((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [stats.level, isPaused, showIntro]);

  useEffect(() => {
    if (timeLeft !== 0 || levelEndedRef.current) return;
    levelEndedRef.current = true;
    checkLevelEnd();
  }, [timeLeft]);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowIntro(false), 2600);
    return () => window.clearTimeout(timer);
  }, [stats.level]);

  const checkLevelEnd = () => {
    const g = gameStateRef.current;
    const summary: LevelSummary = {
      earned: g.moneyEarnedThisLevel,
      maxCombo: g.maxComboThisLevel,
      itemsCollected: g.itemsCollected,
      rareCollected: g.rareCollected,
    };
    if (g.moneyEarnedThisLevel >= plan.goal) {
      sounds.playWin();
      onLevelComplete(summary);
    } else {
      sounds.playLose();
      onGameOver(summary);
    }
  };

  const throwDynamite = () => {
    if (isPaused || showIntro || levelEndedRef.current) return;
    const g = gameStateRef.current;
    if (dynamiteCount > 0 && g.hookState === 'reeling' && g.attachedItem && !g.dynamiteThrown) {
      g.dynamiteThrown = true;
      g.dynamiteProgress = 0;
      g.dynamiteTarget = g.attachedItem;
      onDecreaseDynamite();
      sounds.playTick();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      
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
    const g = gameStateRef.current;
    if (g.hookState === 'swinging') {
      g.hookState = 'shooting';
      g.minerState = 'throwing';
      g.minerAnimTimer = 10;
      sounds.playWhoosh();
    }
  };

  const generateItems = (level: number, difficulty: Difficulty) => {
    const items: MineItem[] = [];
    const g = gameStateRef.current;
    const w = g.width;
    const h = g.height;
    const biome = getBiomeForLevel(level);
    const accessibleBiomeItems = [...biome.featured, ...BIOME_EXTRA_ITEMS[biome.id]].filter((type) => unlockedItems.includes(type));
    const biomeSpawnPool = new Set<ItemType>([...CORE_GOLD, ...accessibleBiomeItems]);
    if (unlockedItems.includes('gold_giant')) biomeSpawnPool.add('gold_giant');
    const canSpawn = (type: ItemType) => biomeSpawnPool.has(type);
    g.items = [];

    const isOverlapping = (x: number, y: number, r: number) => {
      return items.some((item) => {
        const dx = item.x - x;
        const dy = item.y - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist < item.radius + r + 7;
      });
    };

    const createItemSpec = (type: ItemType) => {
      const definition = MINERAL_BY_TYPE[type];
      const depthMultiplier = definition.category === 'obstacle' ? 1 : 1 + Math.floor((level - 1) / 5) * 0.18;
      let value = definition.value * depthMultiplier;
      if ((type === 'stone_small' || type === 'stone_large') && upgrades.geologistBook > 0) {
        value *= 1 + UPGRADE_BALANCE.geologistBook.effectPerLevel;
      }
      if (definition.category === 'gem') {
        value *= 1 + upgrades.diamondPolish * UPGRADE_BALANCE.diamondPolish.effectPerLevel;
      }
      return {
        radius: definition.radius,
        value: Math.round(value),
        weight: definition.weight,
        color: definition.color,
        label: definition.name,
      };
    };

    const counts: Partial<Record<ItemType, number>> = {
      gold_small: 3 + Math.floor(Math.random() * 3),
      gold_medium: 2 + Math.floor(Math.random() * 3),
      gold_large: 1,
      gold_giant: canSpawn('gold_giant') && Math.random() > 0.72 ? 1 : 0,
      stone_small: 3 + Math.floor(Math.random() * 4),
      stone_large: 2 + Math.floor(Math.random() * 3),
      diamond: canSpawn('diamond')
        ? biome.id === 'old_mine'
          ? (level === 1 ? (Math.random() < 0.6 ? 1 : 0) : 1)
          : 1
        : 0,
      bag: 1 + Math.floor(Math.random() * 2),
      bone: 2 + Math.floor(Math.random() * 2),
      skull: Math.random() > 0.35 ? 1 : 0,
      dynamite_barrel: 1,
      copper: canSpawn('copper') ? 1 : 0,
      silver: canSpawn('silver') ? 1 : 0,
      quartz: canSpawn('quartz') ? 1 : 0,
      emerald: canSpawn('emerald') ? 1 : 0,
      fossil_ammonite: canSpawn('fossil_ammonite') ? 1 : 0,
      ruby: canSpawn('ruby') && Math.random() < 0.85 ? 1 : 0,
      amber: canSpawn('amber') && Math.random() < 0.65 ? 1 : 0,
      sapphire: canSpawn('sapphire') && Math.random() < 0.75 ? 1 : 0,
      amethyst: canSpawn('amethyst') && Math.random() < 0.65 ? 1 : 0,
      obsidian: canSpawn('obsidian') ? 1 : 0,
      meteorite: canSpawn('meteorite') && Math.random() < 0.65 ? 1 : 0,
      star_fragment: canSpawn('star_fragment') && Math.random() < 0.55 ? 1 : 0,
      treasure_chest: canSpawn('treasure_chest') && Math.random() < 0.5 ? 1 : 0,
      alien_artifact: canSpawn('alien_artifact') && Math.random() < 0.45 ? 1 : 0,
      crown: canSpawn('crown') && Math.random() < 0.4 ? 1 : 0,
    };

    if (difficulty === 'easy') {
      counts.stone_large = Math.max(0, (counts.stone_large ?? 0) - 2);
      counts.stone_small = Math.max(1, (counts.stone_small ?? 0) - 2);
      counts.bone = 1;
      counts.skull = Math.random() < 0.3 ? 1 : 0;
      counts.dynamite_barrel = 0;
    } else if (difficulty === 'hard') {
      counts.stone_large = (counts.stone_large ?? 0) + 2;
      counts.stone_small = (counts.stone_small ?? 0) + 2;
      counts.bone = (counts.bone ?? 0) + 1;
      counts.skull = 1;
      counts.dynamite_barrel = 2;
    } else if (difficulty === 'crazy') {
      counts.stone_large = (counts.stone_large ?? 0) + 3;
      counts.stone_small = (counts.stone_small ?? 0) + 3;
      counts.bone = (counts.bone ?? 0) + 2;
      counts.skull = level >= 4 ? 2 : 1;
      counts.dynamite_barrel = 3;
    }

    if (plan.contract === 'rich_vein') {
      counts.stone_large = (counts.stone_large ?? 0) + 2;
      counts.gold_large = (counts.gold_large ?? 0) + 1;
      const premiumType = [...biomeSpawnPool]
        .filter((type) => MINERAL_BY_TYPE[type].category !== 'obstacle')
        .sort((left, right) => MINERAL_BY_TYPE[right].value - MINERAL_BY_TYPE[left].value)[0];
      if (premiumType && Math.random() < 0.35) counts[premiumType] = (counts[premiumType] ?? 0) + 1;
    }

    if (plan.contract === 'rush') {
      counts.stone_large = Math.max(0, (counts.stone_large ?? 0) - 2);
      counts.stone_small = Math.max(0, (counts.stone_small ?? 0) - 1);
      counts.gold_small = (counts.gold_small ?? 0) + 2;
    }

    const luckyTypes = [...biomeSpawnPool]
      .filter((type) => ['rare', 'epic', 'legendary'].includes(MINERAL_BY_TYPE[type].rarity));
    const luckChance = upgrades.luckyClover * UPGRADE_BALANCE.luckyClover.effectPerLevel;
    if (luckyTypes.length > 0 && Math.random() < luckChance) {
      const luckyType = luckyTypes[Math.floor(Math.random() * luckyTypes.length)];
      counts[luckyType] = (counts[luckyType] ?? 0) + 1;
    }

    const spawnList: ItemType[] = [];
    Object.entries(counts).forEach(([type, count]) => {
      for (let index = 0; index < (count ?? 0); index++) spawnList.push(type as ItemType);
    });

    const valuablePool = [...biomeSpawnPool]
      .map((type) => MINERAL_BY_TYPE[type])
      .filter((item) => item.category !== 'obstacle' && item.category !== 'special')
      .sort((left, right) => right.value - left.value);
    let estimatedValue = spawnList.reduce((sum, type) =>
      sum + (MINERAL_BY_TYPE[type].category === 'obstacle' ? 0 : createItemSpec(type).value), 0);
    let safety = 0;
    const supplyTarget = plan.goal * getFieldSupplyMultiplier(difficulty, level);
    while (estimatedValue < supplyTarget && spawnList.length < 46 && valuablePool.length > 0 && safety < 46) {
      const windowSize = Math.min(6, valuablePool.length);
      const choice = valuablePool[Math.floor(Math.random() * windowSize)].type;
      spawnList.push(choice);
      estimatedValue += createItemSpec(choice).value;
      safety++;
    }

    for (let index = spawnList.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [spawnList[index], spawnList[target]] = [spawnList[target], spawnList[index]];
    }

    spawnList.forEach((type) => {
      const spec = createItemSpec(type);
      let attempts = 0;
      let placed = false;

      while (attempts < 240 && !placed) {
        const padding = 32;
        const rx = padding + Math.random() * (w - padding * 2);
        const bottomReserve = level >= 2 ? (difficulty === 'crazy' && level >= 4 ? 132 : 88) : padding;
        const ry = 160 + Math.random() * Math.max(30, h - 160 - bottomReserve);

        if (!isOverlapping(rx, ry, spec.radius)) {
          items.push({
            id: Math.random().toString(36).slice(2, 11),
            x: rx,
            y: ry,
            radius: spec.radius,
            type,
            value: spec.value,
            weight: spec.weight,
            color: spec.color,
            isCollected: false,
            isBlownUp: false,
            label: spec.label,
          });
          placed = true;
        }
        attempts++;
      }
    });

    const pigCount = level >= 2 ? (difficulty === 'crazy' && level >= 4 ? 2 : 1) : 0;
    const pigSpeed = { easy: 0.85, medium: 1.05, hard: 1.25, crazy: 1.4 }[difficulty];
    for (let i = 0; i < pigCount; i++) {
      const hasGem = Math.random() < 0.35 + upgrades.luckyClover * 0.03;
      const baseY = Math.max(188, h - 58 - i * 42);
      items.push({
        id: `pig_${i}_${Math.random().toString(36).slice(2, 7)}`,
        x: 50 + Math.random() * (w - 100),
        y: baseY,
        baseY,
        radius: MINERAL_BY_TYPE.pig.radius,
        type: 'pig',
        value: hasGem ? 420 + Math.min(180, level * 12) : 100 + Math.min(100, level * 8),
        weight: MINERAL_BY_TYPE.pig.weight,
        color: MINERAL_BY_TYPE.pig.color,
        isCollected: false,
        isBlownUp: false,
        vx: (Math.random() > 0.5 ? 1 : -1) * pigSpeed,
        vy: pigSpeed,
        minX: 50,
        maxX: w - 50,
        motionPhase: Math.random() * Math.PI * 2,
        variant: hasGem ? 'gem' : 'coin',
        alertTimer: 0,
        label: hasGem ? 'Свинка с самоцветом' : 'Шахтная свинка',
      });
    }

    g.items = items;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId: number;
    const game = gameStateRef.current;
    const stage = canvas.parentElement ?? canvas;

    const resizeCanvas = () => {
      const rect = stage.getBoundingClientRect();
      const cssWidth = Math.max(1, rect.width);
      const cssHeight = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const logicalShortAxis = Math.min(cssWidth, cssHeight) < 600 ? 480 : 600;
      const aspect = cssWidth / cssHeight;
      const nextWidth = aspect >= 1 ? logicalShortAxis * aspect : logicalShortAxis;
      const nextHeight = aspect >= 1 ? logicalShortAxis : logicalShortAxis / aspect;
      const oldWidth = Math.max(1, game.width);
      const oldHeight = Math.max(1, game.height);

      if (Math.abs(nextWidth - oldWidth) > 0.01 || Math.abs(nextHeight - oldHeight) > 0.01) {
        const scaleX = nextWidth / oldWidth;
        const scaleY = nextHeight / oldHeight;
        const hookOffsetX = (game.hookX - game.minerX) * scaleX;
        const hookOffsetY = (game.hookY - game.minerY) * scaleY;

        game.items.forEach((item) => {
          item.x *= scaleX;
          item.y *= scaleY;
          if (item.baseY !== undefined) item.baseY *= scaleY;
          if (item.minX !== undefined) item.minX *= scaleX;
          if (item.maxX !== undefined) item.maxX *= scaleX;
        });
        game.effects.forEach((effect) => {
          effect.x *= scaleX;
          effect.y *= scaleY;
        });

        game.width = nextWidth;
        game.height = nextHeight;
        game.minerX = nextWidth / 2;
        game.minerY = Math.min(90, nextHeight * 0.19);
        game.maxHookLength = Math.hypot(nextWidth / 2, Math.max(0, nextHeight - game.minerY)) + 24;

        const resizedHookLength = Math.hypot(hookOffsetX, hookOffsetY);
        if (resizedHookLength > 0.001) game.hookAngle = Math.atan2(hookOffsetX, hookOffsetY);
        game.hookLength = Math.min(game.maxHookLength, Math.max(game.minHookLength, resizedHookLength));
        game.hookX = game.minerX + Math.sin(game.hookAngle) * game.hookLength;
        game.hookY = game.minerY + Math.cos(game.hookAngle) * game.hookLength;
      } else {
        game.minerX = nextWidth / 2;
        game.minerY = Math.min(90, nextHeight * 0.19);
        game.maxHookLength = Math.hypot(nextWidth / 2, Math.max(0, nextHeight - game.minerY)) + 24;
        game.hookLength = Math.min(game.maxHookLength, Math.max(game.minHookLength, game.hookLength));
        game.hookX = game.minerX + Math.sin(game.hookAngle) * game.hookLength;
        game.hookY = game.minerY + Math.cos(game.hookAngle) * game.hookLength;
      }

      const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const renderScale = Math.min(pixelWidth / game.width, pixelHeight / game.height);
      const offsetX = (pixelWidth - game.width * renderScale) / 2;
      const offsetY = (pixelHeight - game.height * renderScale) / 2;
      ctx.setTransform(renderScale, 0, 0, renderScale, offsetX, offsetY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    };

    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(stage);
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    let previousTime = performance.now();
    let accumulator = 0;

    const updateAndRender = (timestamp: number) => {
      if (isPaused) {
        previousTime = timestamp;
        animFrameId = requestAnimationFrame(updateAndRender);
        return;
      }
      accumulator += Math.min(50, timestamp - previousTime);
      previousTime = timestamp;
      while (accumulator >= 1000 / 60) {
        updatePhysics();
        accumulator -= 1000 / 60;
      }
      renderGraphics(ctx);
      animFrameId = requestAnimationFrame(updateAndRender);
    };

    animFrameId = requestAnimationFrame(updateAndRender);

    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [isPaused, stats.dynamiteCount, upgrades]);

  const updatePhysics = () => {
    const g = gameStateRef.current;
    
    if (g.screenShake > 0) {
      g.screenShake -= 0.5;
    }

    if (g.minerAnimTimer > 0) {
      g.minerAnimTimer--;
    } else if (g.minerState === 'cheering' || g.minerState === 'crying' || g.minerState === 'throwing') {
      g.minerState = 'idle';
    }

    if (g.minerState === 'reeling_heavy') {
      g.sweatTimer += 0.05;
    }

    g.items.forEach((item) => {
      if (item.isCollected || item.isBlownUp) return;

      if (item.type === 'pig' && item.vx !== undefined) {
        item.motionPhase = (item.motionPhase ?? 0) + 0.16;
        const distanceToHook = Math.hypot(item.x - g.hookX, item.y - g.hookY);
        if (g.hookState === 'shooting' && distanceToHook < 105) item.alertTimer = 42;
        item.alertTimer = Math.max(0, (item.alertTimer ?? 0) - 1);
        const baseSpeed = Math.abs(item.vy ?? item.vx);
        const speed = baseSpeed * ((item.alertTimer ?? 0) > 0 ? 1.55 : 1);
        item.x += Math.sign(item.vx || 1) * speed;
        item.y = (item.baseY ?? item.y) + Math.sin(item.motionPhase) * 2.2;
      } else if (item.vx !== undefined) {
        item.x += item.vx;
      }

      if (item.vx !== undefined && item.minX !== undefined && item.x < item.minX) {
        item.x = item.minX;
        item.vx = Math.abs(item.vx);
      }
      if (item.vx !== undefined && item.maxX !== undefined && item.x > item.maxX) {
        item.x = item.maxX;
        item.vx = -Math.abs(item.vx);
      }
    });

    g.items.forEach((item) => {
      if (item.type !== 'dynamite_barrel' || item.isBlownUp || item.fuseTime === undefined) return;
      item.fuseTime -= 1;
      item.pulseTime = (item.pulseTime ?? 0) + 0.28;
      if (item.fuseTime > 0 && item.fuseTime % 12 === 0) sounds.playTick();
      if (item.fuseTime <= 0) triggerTNTExplosion(item);
    });

    g.effects.forEach((eff) => {
      eff.x += eff.vx;
      eff.y += eff.vy;
      eff.life -= 1 / eff.maxLife;
    });
    g.effects = g.effects.filter((eff) => eff.life > 0);

    g.items.forEach((item) => {
      if (['alien_artifact', 'bag', 'skull'].includes(item.type) && !item.isCollected && !item.isBlownUp) {
        if (!item.pulseTime) item.pulseTime = 0;
        item.pulseTime += 0.04;
        if (item.type === 'alien_artifact') item.value = Math.floor(1200 + Math.sin(item.pulseTime) * 350);
      }
    });

    if (g.hookState === 'swinging') {
      g.minerState = 'idle';
      
      const energyBonus = 1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel;
      const currentSwingSpeed = g.swingSpeed * energyBonus;
      
      g.hookAngle += g.swingDir * currentSwingSpeed;
      
      if (g.hookAngle > Math.PI * 0.42) {
        g.hookAngle = Math.PI * 0.42;
        g.swingDir = -1;
      } else if (g.hookAngle < -Math.PI * 0.42) {
        g.hookAngle = -Math.PI * 0.42;
        g.swingDir = 1;
      }
      
      g.hookX = g.minerX + Math.sin(g.hookAngle) * g.hookLength;
      g.hookY = g.minerY + Math.cos(g.hookAngle) * g.hookLength;

    } else if (g.hookState === 'shooting') {
      const launchSpeed = 5.5 * (1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel);
      
      g.hookLength += launchSpeed;
      g.hookX = g.minerX + Math.sin(g.hookAngle) * g.hookLength;
      g.hookY = g.minerY + Math.cos(g.hookAngle) * g.hookLength;

      if (g.hookLength >= g.maxHookLength || g.hookX < 10 || g.hookX > g.width - 10 || g.hookY > g.height - 20) {
        g.hookState = 'reeling';
        g.minerState = 'reeling_empty';
      }

      for (let i = 0; i < g.items.length; i++) {
        const item = g.items[i];
        if (item.isCollected || item.isBlownUp || item.fuseTime !== undefined) continue;

        const dx = item.x - g.hookX;
        const dy = item.y - g.hookY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < (item.radius + 12)) {
          sounds.playClank();
          
          if (item.type === 'dynamite_barrel') {
            item.fuseTime = 42;
            item.pulseTime = 0;
            sounds.playTick();
            g.effects.push({
              id: Math.random().toString(),
              x: item.x,
              y: item.y - item.radius - 12,
              type: 'score',
              color: '#ffca62',
              life: 1,
              maxLife: 40,
              vx: 0,
              vy: -0.35,
              text: 'ФИТИЛЬ!',
              fontSize: 13,
            });
            g.hookState = 'reeling';
            g.minerState = 'crying';
            g.minerAnimTimer = 40;
            break;
          }

          g.attachedItem = item;
          item.isCollected = true;
          g.hookState = 'reeling';
          
          if (item.weight > 4.5) {
            g.minerState = 'reeling_heavy';
          } else {
            g.minerState = 'reeling_light';
          }
          
          const sparkColor = item.type.includes('gold') ? '#f59e0b' : (item.type === 'diamond' ? '#22d3ee' : '#78716c');
          createSparks(g.hookX, g.hookY, sparkColor, 12);
          break;
        }
      }

    } else if (g.hookState === 'reeling') {
      let reelSpeed = 6.0;

      if (g.attachedItem) {
        const baseItemSpeed = 8.0 / g.attachedItem.weight;
        
        let strengthMultiplier = 1 + upgrades.strengthPotion * UPGRADE_BALANCE.strengthPotion.effectPerLevel;
        
        if (g.tempStrengthPulls > 0) {
          strengthMultiplier += 0.8;
        }
        
        reelSpeed = baseItemSpeed * strengthMultiplier;

        if (MINERAL_BY_TYPE[g.attachedItem.type].category === 'metal' && upgrades.metalDetector > 0) {
          reelSpeed *= 1 + UPGRADE_BALANCE.metalDetector.effectPerLevel;
        }

        reelSpeed = Math.max(0.75, reelSpeed);

      } else {
        reelSpeed = 6.0 * (1 + upgrades.energyDrink * UPGRADE_BALANCE.energyDrink.effectPerLevel);
      }

      if (g.dynamiteThrown) reelSpeed = 0;
      g.hookLength -= reelSpeed;
      
      if (g.attachedItem && g.attachedItem.weight > 3 && Math.floor(g.hookLength) % 22 === 0) {
        sounds.playTick();
      }

      if (g.hookLength <= g.minHookLength) {
        g.hookLength = g.minHookLength;
        g.hookState = 'swinging';
        
        if (g.attachedItem) {
          collectItem(g.attachedItem);
          g.attachedItem = null;
        } else {
          g.minerState = 'idle';
        }
      }

      g.hookX = g.minerX + Math.sin(g.hookAngle) * g.hookLength;
      g.hookY = g.minerY + Math.cos(g.hookAngle) * g.hookLength;
    }

    if (g.dynamiteThrown && g.dynamiteTarget) {
      g.dynamiteProgress += 0.07;
      
      const dynX = g.minerX + (g.hookX - g.minerX) * g.dynamiteProgress;
      const dynY = g.minerY + (g.hookY - g.minerY) * g.dynamiteProgress;
      g.effects.push({
        id: Math.random().toString(),
        x: dynX,
        y: dynY,
        type: 'smoke',
        color: '#64748b',
        life: 1.0,
        maxLife: 20,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.5,
      });

      if (g.dynamiteProgress >= 1.0) {
        g.dynamiteThrown = false;
        sounds.playExplosion();
        
        g.dynamiteTarget.isBlownUp = true;
        if (g.attachedItem?.id === g.dynamiteTarget.id) g.attachedItem = null;
        g.dynamiteTarget = null;
        g.hookState = 'reeling';
        g.minerState = 'crying';
        g.minerAnimTimer = 25;
        
        g.screenShake = 6;

        createExplosionParticles(g.hookX, g.hookY);
        
        g.effects.push({
          id: Math.random().toString(),
          x: g.hookX,
          y: g.hookY - 15,
          type: 'score',
          color: '#ef4444',
          life: 1.0,
          maxLife: 40,
          vx: 0,
          vy: -0.8,
          text: 'ВЗОРВАНО!',
          fontSize: 14
        });
      }
    }
  };

  const triggerTNTExplosion = (barrel: MineItem) => {
    const g = gameStateRef.current;
    barrel.isBlownUp = true;
    sounds.playExplosion();
    
    g.screenShake = 12;
    createExplosionParticles(barrel.x, barrel.y);

    const explosionRadius = 125;
    g.items.forEach((item) => {
      if (item.isCollected || item.isBlownUp) return;
      
      const dx = item.x - barrel.x;
      const dy = item.y - barrel.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < explosionRadius) {
        if (item.type === 'dynamite_barrel') {
          item.fuseTime = Math.min(item.fuseTime ?? 10, 10);
        } else {
          item.isBlownUp = true;
        }
        createSparks(item.x, item.y, '#78716c', 6);
      }
    });

    g.effects.push({
      id: Math.random().toString(),
      x: barrel.x,
      y: barrel.y - 20,
      type: 'score',
      color: '#f97316',
      life: 1.0,
      maxLife: 50,
      vx: 0,
      vy: -1.0,
      text: 'БАБАХ!',
      fontSize: 18
    });
  };

  const collectItem = (item: MineItem) => {
    const g = gameStateRef.current;
    const definition = MINERAL_BY_TYPE[item.type];
    let isValuable = definition.category !== 'obstacle';
    const isTrash = definition.category === 'obstacle' && item.type !== 'dynamite_barrel';
    let scoreEarned = item.value;
    let mysteryMsg = '';

    if (item.type === 'bag') {
      sounds.playMystery();
      let roll = Math.random();
      const clover = upgrades.luckyClover;
      if (roll >= 0.95 && clover > 0 && Math.random() < clover / 3) roll = Math.random() * 0.95;

      if (roll < 0.35) {
        const baseCash = 100 + Math.floor(Math.random() * 121);
        scoreEarned = baseCash * (1 + clover * 0.12);
        mysteryMsg = `Кошель с монетами · +$${Math.floor(scoreEarned)}`;
        createSparks(g.minerX, g.minerY - 30, '#f6c85f', 18);
      } else if (roll < 0.6) {
        setDynamiteCount((previous) => previous + 1);
        onAddDynamite();
        scoreEarned = 40;
        mysteryMsg = 'Припас артели · +1 динамит';
        createSparks(g.minerX, g.minerY - 30, '#ef4444', 15);
      } else if (roll < 0.8) {
        g.tempStrengthPulls = 2;
        scoreEarned = 80;
        mysteryMsg = 'Усиленная тяга · следующие 2 подъёма';
        createSparks(g.minerX, g.minerY - 30, '#eab308', 20);
      } else if (roll < 0.95) {
        setTimeLeft((prev) => prev + 8);
        scoreEarned = 70;
        mysteryMsg = 'Запасной хронометр · +8 секунд';
        createSparks(g.minerX, g.minerY - 30, '#a855f7', 15);
      } else {
        scoreEarned = 0;
        isValuable = false;
        mysteryMsg = 'Старая пыль… котомка оказалась пустой';
        createSparks(g.minerX, g.minerY - 30, '#8b7d95', 8);
      }
      setMysteryAlert(mysteryMsg);
      window.setTimeout(() => setMysteryAlert(null), 3000);
    } else if (item.type === 'bone') {
      sounds.playStone();
      const coinChance = 0.12 + upgrades.luckyClover * 0.02;
      if (Math.random() < coinChance) {
        scoreEarned = 110;
        setMysteryAlert('Между костями · старая монета +$110');
        window.setTimeout(() => setMysteryAlert(null), 2600);
        createSparks(g.minerX, g.minerY - 18, '#e9bd63', 12);
      }
    } else if (item.type === 'skull') {
      sounds.playStone();
      setTimeLeft((previous) => Math.max(0, previous - 3));
      const relicChance = 0.16 + upgrades.luckyClover * 0.02;
      if (Math.random() < relicChance) scoreEarned = 210;
      setMysteryAlert(scoreEarned > item.value ? 'Проклятие −3с · монета в глазнице +$210' : 'Проклятый череп · −3 секунды');
      window.setTimeout(() => setMysteryAlert(null), 2800);
      createSparks(g.minerX, g.minerY - 20, '#d96355', 16);
    } else if (item.type === 'pig') {
      sounds.playGold();
      mysteryMsg = item.variant === 'gem'
        ? `Поймана свинка с самоцветом · +$${item.value}`
        : `Поймана шахтная свинка · +$${item.value}`;
      setMysteryAlert(mysteryMsg);
      window.setTimeout(() => setMysteryAlert(null), 2400);
      createSparks(g.minerX, g.minerY - 18, item.variant === 'gem' ? '#78dff2' : '#f2a2ad', 16);
    } else {
      if (definition.category === 'gem') {
        sounds.playDiamond();
      } else if (definition.category !== 'obstacle') {
        sounds.playGold();
      } else {
        sounds.playStone();
      }
    }

    let multiplier = 1.0;
    if (isValuable) {
      g.valuableStreak += 1;
      g.currentCombo = Math.min(5, g.valuableStreak);
      g.maxComboThisLevel = Math.max(g.maxComboThisLevel, g.currentCombo);
      multiplier = COMBO_MULTIPLIERS[g.currentCombo];
      setCombo(g.currentCombo);
    } else if (isTrash) {
      g.valuableStreak = 0;
      g.currentCombo = 1;
      setCombo(1);
      g.effects.push({
        id: Math.random().toString(),
        x: g.minerX,
        y: g.minerY - 40,
        type: 'score',
        color: '#94a3b8',
        life: 1.0,
        maxLife: 45,
        vx: 0,
        vy: -0.6,
        text: item.type === 'skull' ? 'ПРОКЛЯТИЕ · СЕРИЯ СБРОШЕНА' : 'Серия сброшена',
        fontSize: 12
      });
    }

    const finalVal = Math.floor(scoreEarned * multiplier);
    g.moneyEarnedThisLevel += finalVal;
    g.itemsCollected += 1;
    const rare = ['rare', 'epic', 'legendary'].includes(definition.rarity) || (item.type === 'pig' && item.variant === 'gem');
    if (rare) g.rareCollected += 1;
    setCurrentScore(g.moneyEarnedThisLevel);
    onCollection({ type: item.type, value: finalVal, rare, combo: g.currentCombo });

    let floatingText = finalVal > 0 ? `+$${finalVal}` : 'ПУСТО';
    let textColor = '#4ade80';
    
    if (multiplier > 1.0) {
      floatingText += ` (КОМБО x${g.currentCombo}!)`;
      textColor = g.currentCombo === 5 ? '#f97316' : '#eab308';
    }
    
    g.effects.push({
      id: Math.random().toString(),
      x: g.minerX,
      y: g.minerY - 30,
      type: 'score',
      color: textColor,
      life: 1.0,
      maxLife: 50,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -1.2,
      text: floatingText,
      fontSize: multiplier > 1.0 ? 15 : 13
    });

    const sparkColor = definition.category === 'gem' ? definition.accent : item.type === 'pig' ? '#f2a2ad' : '#fbbf24';
    createSparks(g.minerX, g.minerY - 10, sparkColor, 15);

    if (g.tempStrengthPulls > 0 && item.type !== 'bag') g.tempStrengthPulls -= 1;

    if (isTrash) {
      g.minerState = 'crying';
      g.minerAnimTimer = 35;
    } else {
      g.minerState = 'cheering';
      g.minerAnimTimer = 35;
    }
  };

  const createSparks = (x: number, y: number, color: string, count: number) => {
    const g = gameStateRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.5;
      g.effects.push({
        id: Math.random().toString(),
        x,
        y,
        type: 'spark',
        color,
        life: 1.0,
        maxLife: 15 + Math.random() * 15,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
    }
  };

  const createExplosionParticles = (x: number, y: number) => {
    const g = gameStateRef.current;
    
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.5 + Math.random() * 1.5;
      g.effects.push({
        id: Math.random().toString(),
        x,
        y,
        type: 'smoke',
        color: '#475569',
        life: 1.0,
        maxLife: 30 + Math.random() * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.5,
      });
    }

    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 4.0;
      const fireColors = ['#f97316', '#ef4444', '#facc15', '#ffffff'];
      const color = fireColors[Math.floor(Math.random() * fireColors.length)];

      g.effects.push({
        id: Math.random().toString(),
        x,
        y,
        type: 'spark',
        color,
        life: 1.0,
        maxLife: 20 + Math.random() * 15,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
    }
  };

  const renderGraphics = (ctx: CanvasRenderingContext2D) => {
    const g = gameStateRef.current;
    
    ctx.save();
    if (g.screenShake > 0) {
      const dx = (Math.random() - 0.5) * g.screenShake;
      const dy = (Math.random() - 0.5) * g.screenShake;
      ctx.translate(dx, dy);
    }

    ctx.clearRect(0, 0, g.width, g.height);
    const cave = backgroundRef.current;
    if (cave?.complete && cave.naturalWidth > 0) {
      const imageAspect = cave.naturalWidth / cave.naturalHeight;
      const worldAspect = g.width / g.height;
      let sourceX = 0;
      let sourceY = 0;
      let sourceWidth = cave.naturalWidth;
      let sourceHeight = cave.naturalHeight;
      if (imageAspect > worldAspect) {
        sourceWidth = cave.naturalHeight * worldAspect;
        sourceX = (cave.naturalWidth - sourceWidth) / 2;
      } else {
        sourceHeight = cave.naturalWidth / worldAspect;
        sourceY = (cave.naturalHeight - sourceHeight) / 2;
      }
      ctx.drawImage(cave, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, g.width, g.height);
    } else {
      const fallback = ctx.createLinearGradient(0, 0, 0, g.height);
      fallback.addColorStop(0, '#18232f');
      fallback.addColorStop(1, '#0a0908');
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, g.width, g.height);
    }
    const depthShade = ctx.createLinearGradient(0, 0, 0, g.height);
    depthShade.addColorStop(0, 'rgba(4, 6, 8, .04)');
    depthShade.addColorStop(.48, 'rgba(4, 6, 8, .12)');
    depthShade.addColorStop(1, 'rgba(4, 6, 8, .32)');
    ctx.fillStyle = depthShade;
    ctx.fillRect(0, 0, g.width, g.height);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(g.minerX, g.minerY);
    ctx.lineTo(g.hookX, g.hookY);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(g.hookX, g.hookY, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(g.hookX, g.hookY);
    ctx.rotate(-g.hookAngle);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    
    const clawSpread = g.hookState === 'shooting' ? 0.4 : (g.attachedItem ? 0.08 : 0.25);

    ctx.beginPath();
    ctx.arc(-6, 5, 12, Math.PI * (0.5 - clawSpread), Math.PI * (1.1 - clawSpread));
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-15, 12);
    ctx.lineTo(-12, 18);
    ctx.lineTo(-8, 14);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(6, 5, 12, Math.PI * (0.5 + clawSpread), Math.PI * (-0.1 + clawSpread), true);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, 12);
    ctx.lineTo(12, 18);
    ctx.lineTo(8, 14);
    ctx.fill();

    if (g.attachedItem) {
      ctx.restore();
      ctx.save();
      ctx.translate(g.hookX, g.hookY + 12);
      drawMineItem(ctx, 0, 0, g.attachedItem, true);
    }
    ctx.restore();

    if (g.dynamiteThrown) {
      const dynX = g.minerX + (g.hookX - g.minerX) * g.dynamiteProgress;
      const dynY = g.minerY + (g.hookY - g.minerY) * g.dynamiteProgress;
      
      ctx.save();
      ctx.translate(dynX, dynY);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-4, -8, 8, 16);
      
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -2, 8, 3);
      
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(4, -14, 6, -12);
      ctx.stroke();
      
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(6, -12, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawMinerCharacter(ctx);

    g.items.forEach((item) => {
      if (item.isCollected || item.isBlownUp) return;
      
      if (upgrades.metalDetector > 0 && MINERAL_BY_TYPE[item.type].category === 'metal') {
        ctx.save();
        ctx.shadowColor = '#eab308';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawMineItem(ctx, item.x, item.y, item);
    });

    g.effects.forEach((eff) => {
      ctx.save();
      
      if (eff.type === 'spark') {
        ctx.fillStyle = eff.color;
        ctx.globalAlpha = eff.life;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, 2.5 * eff.life, 0, Math.PI * 2);
        ctx.fill();
      } else if (eff.type === 'smoke') {
        ctx.fillStyle = eff.color;
        ctx.globalAlpha = eff.life * 0.7;
        ctx.beginPath();
        const smokeRadius = 8 + (1.0 - eff.life) * 20;
        ctx.arc(eff.x, eff.y, smokeRadius, 0, Math.PI * 2);
        ctx.fill();
      } else if (eff.type === 'score') {
        ctx.fillStyle = eff.color;
        ctx.globalAlpha = Math.min(1.0, eff.life * 1.5);
        ctx.font = `bold ${eff.fontSize || 13}px 'Rubik', sans-serif`;
        ctx.textAlign = 'center';
        
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 4;
        ctx.fillText(eff.text || '', eff.x, eff.y);
      }
      
      ctx.restore();
    });

    ctx.restore();
  };

  const drawMinerCharacter = (ctx: CanvasRenderingContext2D) => {
    const g = gameStateRef.current;
    const sprite = minerRef.current;
    if (sprite?.complete && sprite.naturalWidth > 0) {
      ctx.save();
      const heavyShake = g.minerState === 'reeling_heavy' ? Math.sin(g.sweatTimer * 9) * 1.4 : 0;
      const celebrationLift = g.minerState === 'cheering' ? -3 : 0;
      ctx.translate(g.minerX + heavyShake, celebrationLift);
      ctx.shadowColor = g.tempStrengthPulls > 0 ? '#f4c35b' : 'rgba(0, 0, 0, .65)';
      ctx.shadowBlur = g.tempStrengthPulls > 0 ? 16 : 8;
      ctx.shadowOffsetY = 4;
      ctx.drawImage(sprite, -39, -13, 78, 117);
      ctx.restore();
      return;
    }
    
    ctx.fillStyle = '#334155';
    ctx.fillRect(g.minerX - 25, g.minerY - 14, 50, 20);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(g.minerX - 22, g.minerY - 8, 44, 12);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(g.minerX - 16, g.minerY + 7, 7, 0, Math.PI * 2);
    ctx.arc(g.minerX + 16, g.minerY + 7, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(g.minerX - 16, g.minerY + 7, 3, 0, Math.PI * 2);
    ctx.arc(g.minerX + 16, g.minerY + 7, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(g.minerX - 12, g.minerY - 14);
    ctx.lineTo(g.minerX + 12, g.minerY - 14);
    ctx.lineTo(g.minerX + 8, g.minerY - 35);
    ctx.lineTo(g.minerX - 8, g.minerY - 35);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffedd5';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 42, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 41, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(g.minerX - 8, g.minerY - 41);
    ctx.quadraticCurveTo(g.minerX, g.minerY - 30, g.minerX + 8, g.minerY - 41);
    ctx.quadraticCurveTo(g.minerX, g.minerY - 34, g.minerX - 8, g.minerY - 41);
    ctx.fill();

    ctx.fillStyle = '#b45309';
    ctx.fillRect(g.minerX - 5, g.minerY - 42, 10, 2.5);

    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 49, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(g.minerX - 12, g.minerY - 50, 24, 2.5);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(g.minerX - 3, g.minerY - 55, 6, 5);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(g.minerX, g.minerY - 52, 2, 0, Math.PI * 2);
    ctx.fill();

    if (g.tempStrengthPulls > 0) {
      ctx.save();
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 15;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.minerX, g.minerY - 32, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';

    const state = g.minerState;
    if (state === 'throwing') {
      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 24);
      ctx.lineTo(g.minerX - 2, g.minerY - 14);
      ctx.moveTo(g.minerX + 8, g.minerY - 24);
      ctx.lineTo(g.minerX + 2, g.minerY - 14);
      ctx.stroke();
      
      ctx.fillStyle = '#000';
      ctx.fillRect(g.minerX - 4, g.minerY - 45, 1.5, 2);
      ctx.fillRect(g.minerX + 2, g.minerY - 45, 1.5, 2);
    } 
    else if (state === 'reeling_heavy') {
      const crankAngle = Date.now() * 0.015;
      const armX = g.minerX + Math.sin(crankAngle) * 6;
      const armY = g.minerY - 22 + Math.cos(crankAngle) * 6;

      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 26);
      ctx.lineTo(armX, armY);
      ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.minerX + 2, g.minerY - 22);
      ctx.lineTo(g.minerX + 12, g.minerY - 22);
      ctx.lineTo(g.minerX + 12, g.minerY - 14);
      ctx.stroke();

      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(g.minerX, g.minerY - 42, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 41);
      ctx.quadraticCurveTo(g.minerX, g.minerY - 30, g.minerX + 8, g.minerY - 41);
      ctx.quadraticCurveTo(g.minerX, g.minerY - 34, g.minerX - 8, g.minerY - 41);
      ctx.fill();

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(g.minerX - 5, g.minerY - 45);
      ctx.lineTo(g.minerX - 2, g.minerY - 43);
      ctx.moveTo(g.minerX + 5, g.minerY - 45);
      ctx.lineTo(g.minerX + 2, g.minerY - 43);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(g.minerX - 3, g.minerY - 39, 6, 2);

      ctx.fillStyle = '#38bdf8';
      const numDrops = 3;
      for (let i = 0; i < numDrops; i++) {
        const dropX = g.minerX + (i % 2 === 0 ? -16 : 16) + Math.sin(g.sweatTimer + i) * 3;
        const dropY = g.minerY - 40 + (i * 4) % 12;
        ctx.beginPath();
        ctx.arc(dropX, dropY, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } 
    else if (state === 'cheering') {
      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 26);
      ctx.lineTo(g.minerX - 16, g.minerY - 45);
      ctx.moveTo(g.minerX + 8, g.minerY - 26);
      ctx.lineTo(g.minerX + 16, g.minerY - 45);
      ctx.stroke();

      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(g.minerX - 4, g.minerY - 44, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(g.minerX + 4, g.minerY - 44, 1.5, 0, Math.PI, true);
      ctx.stroke();

      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(g.minerX, g.minerY - 39, 4, 0, Math.PI);
      ctx.fill();

      const starAngle = Date.now() * 0.008;
      ctx.fillStyle = '#facc15';
      ctx.save();
      ctx.translate(g.minerX + 18, g.minerY - 54);
      ctx.rotate(starAngle);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(0, -6);
        ctx.rotate(Math.PI * 2 / 5 * 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } 
    else if (state === 'crying') {
      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 26);
      ctx.lineTo(g.minerX - 10, g.minerY - 48);
      ctx.moveTo(g.minerX + 8, g.minerY - 26);
      ctx.lineTo(g.minerX + 10, g.minerY - 48);
      ctx.stroke();

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(g.minerX - 5, g.minerY - 44);
      ctx.lineTo(g.minerX - 2, g.minerY - 44);
      ctx.moveTo(g.minerX + 2, g.minerY - 44);
      ctx.lineTo(g.minerX + 5, g.minerY - 44);
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(g.minerX, g.minerY - 38, 4.5, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#60a5fa';
      const tearY = g.minerY - 40 + (Date.now() % 400) * 0.04;
      ctx.beginPath();
      ctx.arc(g.minerX - 4, tearY, 2, 0, Math.PI * 2);
      ctx.arc(g.minerX + 4, tearY + 2, 2, 0, Math.PI * 2);
      ctx.fill();
    } 
    else {
      ctx.beginPath();
      ctx.moveTo(g.minerX - 8, g.minerY - 26);
      ctx.lineTo(g.minerX - 4, g.minerY - 18);
      ctx.moveTo(g.minerX + 8, g.minerY - 26);
      ctx.lineTo(g.minerX + 4, g.minerY - 18);
      ctx.stroke();

      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(g.minerX - 3.5, g.minerY - 44, 1.2, 0, Math.PI * 2);
      ctx.arc(g.minerX + 3.5, g.minerY - 44, 1.2, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(g.minerX, g.minerY - 40, 2.5, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
  };

  const drawMineItem = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    item: MineItem,
    isAttached = false
  ) => {
    ctx.save();
    ctx.translate(x, y);

    if (item.type === 'pig') {
      const direction = (item.vx ?? 1) >= 0 ? 1 : -1;
      const phase = item.motionPhase ?? 0;
      const stride = Math.sin(phase);
      ctx.scale(direction, 1);

      ctx.fillStyle = 'rgba(0, 0, 0, .3)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if ((item.alertTimer ?? 0) > 0) {
        ctx.fillStyle = 'rgba(202, 174, 135, .45)';
        ctx.beginPath();
        ctx.arc(-23 - Math.abs(stride) * 3, 9, 4, 0, Math.PI * 2);
        ctx.arc(-30 - Math.abs(stride) * 5, 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#8d4b56';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      [[-10, stride * 4], [7, -stride * 4]].forEach(([legX, offset]) => {
        ctx.beginPath();
        ctx.moveTo(legX, 7);
        ctx.lineTo(legX + offset, 15);
        ctx.stroke();
      });

      ctx.strokeStyle = '#c26d7b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-18, -2);
      ctx.bezierCurveTo(-27, -8, -28, 3, -22, 3);
      ctx.bezierCurveTo(-19, 3, -20, -1, -23, 0);
      ctx.stroke();

      const body = ctx.createRadialGradient(5, -7, 2, -2, 0, 22);
      body.addColorStop(0, '#ffc0c1');
      body.addColorStop(0.58, '#dc8793');
      body.addColorStop(1, '#a75262');
      ctx.fillStyle = body;
      ctx.strokeStyle = '#723b45';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 19, 13, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cf7785';
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(12, -18);
      ctx.lineTo(18, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e9949e';
      ctx.beginPath();
      ctx.ellipse(14, 1, 11, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f6adb2';
      ctx.beginPath();
      ctx.ellipse(22, 4, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9d4f5d';
      ctx.stroke();
      ctx.fillStyle = '#743b45';
      ctx.beginPath();
      ctx.arc(20, 4, 1.1, 0, Math.PI * 2);
      ctx.arc(24, 4, 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#241b1d';
      ctx.beginPath();
      ctx.arc(16.5, -2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(17, -3.1, .65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#674128';
      ctx.strokeStyle = '#d7a55e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-10, -12, 14, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7e572f';
      ctx.beginPath();
      ctx.moveTo(-8, -12);
      ctx.quadraticCurveTo(-3, -19, 2, -12);
      ctx.stroke();

      if (item.variant === 'gem') {
        ctx.shadowColor = '#64d9eb';
        ctx.shadowBlur = isAttached ? 0 : 9;
        ctx.fillStyle = '#7ce8f1';
        ctx.beginPath();
        ctx.moveTo(-3, -11);
        ctx.lineTo(2, -17);
        ctx.lineTo(7, -11);
        ctx.lineTo(2, -5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(2, -13, 1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f5c457';
        ctx.beginPath();
        ctx.arc(-3, -7, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9a621e';
        ctx.stroke();
      }

      if ((item.alertTimer ?? 0) > 0) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f6d36c';
        ctx.font = "bold 12px 'Russo One', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText('!', 15, -22);
      }

      ctx.restore();
      return;
    }

    const type = item.type;
    const r = item.radius;
    const definition = MINERAL_BY_TYPE[type];
    const atlas = mineralAtlasRef.current;
    const sprite = MINERAL_SPRITES[type];

    if (sprite && atlas?.complete && atlas.naturalWidth > 0) {
      const sourceWidth = atlas.naturalWidth / MINERAL_ATLAS_COLUMNS;
      const sourceHeight = atlas.naturalHeight / MINERAL_ATLAS_ROWS;
      const visualSize = r * (type === 'diamond' ? 3.3 : type === 'crown' ? 3.15 : 3.05);
      if (!isAttached) {
        ctx.shadowColor = definition.accent;
        ctx.shadowBlur = definition.rarity === 'legendary' ? 15 : definition.rarity === 'epic' ? 9 : 4;
      }
      if (type === 'alien_artifact') {
        const pulse = 1 + Math.sin(item.pulseTime ?? 0) * .08;
        ctx.scale(pulse, pulse);
      }
      if (type === 'dynamite_barrel' && item.fuseTime !== undefined && !isAttached) {
        const armedProgress = 1 - Math.max(0, item.fuseTime) / 42;
        ctx.save();
        ctx.globalAlpha = .28 + armedProgress * .45;
        ctx.strokeStyle = armedProgress > .65 ? '#ff6252' : '#ffc45d';
        ctx.lineWidth = 2 + armedProgress * 2;
        ctx.setLineDash([9, 7]);
        ctx.lineDashOffset = -(item.pulseTime ?? 0) * 8;
        ctx.beginPath();
        ctx.arc(0, 0, 125, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.shadowColor = '#ff513f';
        ctx.shadowBlur = 8 + Math.sin(item.pulseTime ?? 0) * 5;
      }
      ctx.drawImage(
        atlas,
        sprite.column * sourceWidth,
        sprite.row * sourceHeight,
        sourceWidth,
        sourceHeight,
        -visualSize / 2,
        -visualSize / 2,
        visualSize,
        visualSize,
      );
      ctx.restore();
      return;
    }

    if (type === 'copper' || type === 'silver') {
      const matrix = ctx.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r * 1.1);
      matrix.addColorStop(0, '#73706b');
      matrix.addColorStop(0.55, '#494a48');
      matrix.addColorStop(1, '#292b2b');
      ctx.fillStyle = matrix;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.35);
      ctx.lineTo(-r * 0.35, -r);
      ctx.lineTo(r * 0.65, -r * 0.72);
      ctx.lineTo(r, r * 0.08);
      ctx.lineTo(r * 0.45, r * 0.9);
      ctx.lineTo(-r * 0.62, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.lineCap = 'round';
      ctx.shadowColor = item.color;
      ctx.shadowBlur = isAttached ? 0 : 5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.2, -r * 0.55, r * 0.65, -r * 0.25);
      ctx.moveTo(-r * 0.2, -r * 0.55);
      ctx.lineTo(r * 0.08, r * 0.58);
      ctx.stroke();
      ctx.fillStyle = definition.accent;
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.42, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.45, -r * 0.17, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (['quartz', 'emerald', 'ruby', 'sapphire', 'amethyst'].includes(type)) {
      ctx.shadowColor = item.color;
      ctx.shadowBlur = isAttached ? 0 : 10;
      const positions = type === 'amethyst'
        ? [{ x: -0.55, y: 0.2, scale: 0.72, tilt: -0.28 }, { x: 0, y: 0, scale: 1, tilt: 0 }, { x: 0.55, y: 0.2, scale: 0.68, tilt: 0.3 }, { x: 0.2, y: 0.45, scale: 0.55, tilt: 0.15 }]
        : [{ x: -0.35, y: 0.25, scale: 0.65, tilt: -0.2 }, { x: 0, y: 0, scale: 1, tilt: 0 }, { x: 0.42, y: 0.28, scale: 0.58, tilt: 0.24 }];
      positions.forEach((crystal, index) => {
        ctx.save();
        ctx.translate(r * crystal.x, r * crystal.y);
        ctx.rotate(crystal.tilt);
        const height = r * 1.55 * crystal.scale;
        const width = r * 0.65 * crystal.scale;
        const gradient = ctx.createLinearGradient(-width, -height, width, height);
        gradient.addColorStop(0, definition.accent);
        gradient.addColorStop(0.42, item.color);
        gradient.addColorStop(1, '#242631');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(0, -height);
        ctx.lineTo(width, -height * 0.35);
        ctx.lineTo(width * 0.72, height * 0.65);
        ctx.lineTo(0, height);
        ctx.lineTo(-width * 0.72, height * 0.65);
        ctx.lineTo(-width, -height * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = index === 1 ? definition.accent : 'rgba(255,255,255,.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -height);
        ctx.lineTo(0, height);
        ctx.moveTo(-width, -height * 0.35);
        ctx.lineTo(width, -height * 0.35);
        ctx.stroke();
        ctx.restore();
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#4a4542';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.78, r * 0.88, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'obsidian') {
      ctx.shadowColor = definition.accent;
      ctx.shadowBlur = isAttached ? 0 : 9;
      const gradient = ctx.createLinearGradient(-r, -r, r, r);
      gradient.addColorStop(0, '#9187aa');
      gradient.addColorStop(0.18, '#282734');
      gradient.addColorStop(0.65, '#0f1117');
      gradient.addColorStop(1, '#5d536e');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.72);
      ctx.lineTo(-r * 0.48, -r * 0.35);
      ctx.lineTo(-r * 0.12, -r);
      ctx.lineTo(r * 0.18, -r * 0.18);
      ctx.lineTo(r * 0.66, -r * 0.72);
      ctx.lineTo(r * 0.92, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b49bd2';
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r);
      ctx.lineTo(r * 0.1, r * 0.58);
      ctx.lineTo(r * 0.66, -r * 0.72);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (type === 'amber') {
      ctx.shadowColor = '#f4a629';
      ctx.shadowBlur = isAttached ? 0 : 10;
      const gradient = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 1, 0, 0, r);
      gradient.addColorStop(0, '#fff2a8');
      gradient.addColorStop(0.35, '#efb13c');
      gradient.addColorStop(1, '#ad5b1f');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.8, -r * 0.75, r, r * 0.25, r * 0.25, r);
      ctx.bezierCurveTo(-r * 0.65, r * 0.82, -r, 0, 0, -r);
      ctx.fill();
      ctx.strokeStyle = '#663d24';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.05);
      ctx.lineTo(r * 0.2, r * 0.2);
      ctx.moveTo(0, r * 0.08);
      ctx.lineTo(-r * 0.3, r * 0.38);
      ctx.moveTo(r * 0.08, r * 0.1);
      ctx.lineTo(r * 0.38, -r * 0.18);
      ctx.stroke();
      ctx.fillStyle = '#fff8c9';
      ctx.beginPath();
      ctx.arc(-r * 0.38, -r * 0.45, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'fossil_ammonite') {
      const stone = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
      stone.addColorStop(0, '#ead8bd');
      stone.addColorStop(0.48, item.color);
      stone.addColorStop(1, '#66533f');
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6f5238';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let angle = 0; angle < Math.PI * 5.5; angle += 0.12) {
        const radius = r * 0.05 + angle * r * 0.052;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (angle === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r * 0.48, Math.sin(angle) * r * 0.48);
        ctx.lineTo(Math.cos(angle) * r * 0.9, Math.sin(angle) * r * 0.9);
        ctx.stroke();
      }
    } else if (type === 'meteorite') {
      ctx.shadowColor = '#e96f3b';
      ctx.shadowBlur = isAttached ? 0 : 8;
      const rock = ctx.createRadialGradient(-r * 0.28, -r * 0.35, 2, 0, 0, r);
      rock.addColorStop(0, '#7d8388');
      rock.addColorStop(0.5, item.color);
      rock.addColorStop(1, '#202327');
      ctx.fillStyle = rock;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.18);
      ctx.lineTo(-r * 0.48, -r * 0.88);
      ctx.lineTo(r * 0.4, -r * 0.82);
      ctx.lineTo(r, -r * 0.1);
      ctx.lineTo(r * 0.58, r * 0.83);
      ctx.lineTo(-r * 0.55, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = definition.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.3);
      ctx.lineTo(-r * 0.2, -r * 0.1);
      ctx.lineTo(r * 0.15, r * 0.4);
      ctx.lineTo(r * 0.72, -r * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#25282c';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.42, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.48, r * 0.28, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'star_fragment') {
      ctx.shadowColor = item.color;
      ctx.shadowBlur = isAttached ? 0 : 16;
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, definition.accent);
      glow.addColorStop(1, item.color);
      ctx.fillStyle = glow;
      ctx.beginPath();
      for (let index = 0; index < 12; index++) {
        const angle = -Math.PI / 2 + index * Math.PI / 6;
        const radius = index % 2 === 0 ? r : r * 0.4;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
    } else if (type.includes('gold')) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      
      const seed = item.id.charCodeAt(0) + item.id.charCodeAt(1);
      const points = 7 + (seed % 4);
      
      for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const variance = 1.0 + Math.sin(seed + i * 2.5) * 0.15;
        const px = Math.cos(angle) * r * variance;
        const py = Math.sin(angle) * r * variance;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < points; i += 2) {
        const angle1 = (i / points) * Math.PI * 2;
        const angle2 = ((i + 3) % points / points) * Math.PI * 2;
        ctx.moveTo(Math.cos(angle1) * r * 0.4, Math.sin(angle1) * r * 0.4);
        ctx.lineTo(Math.cos(angle2) * r * 0.95, Math.sin(angle2) * r * 0.95);
      }
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      
      if (!isAttached && Math.floor(Date.now() / 1500) % 2 === 0 && (seed % 3 === 0)) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * 0.4, -r * 0.2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

    } else if (type.includes('stone')) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      const seed = item.id.charCodeAt(2) || 45;
      const points = 6 + (seed % 3);
      for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const variance = 1.0 + Math.cos(seed + i * 3.3) * 0.12;
        const px = Math.cos(angle) * r * variance;
        const py = Math.sin(angle) * r * variance;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.2);
      ctx.lineTo(r * 0.1, r * 0.2);
      ctx.lineTo(r * 0.7, -r * 0.4);
      
      ctx.moveTo(-r * 0.2, r * 0.6);
      ctx.lineTo(r * 0.2, r * 0.1);
      ctx.stroke();

      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.arc(-r * 0.4, -r * 0.4, r * 0.2, 0, Math.PI * 2);
      ctx.fill();

    } else if (type === 'diamond') {
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = isAttached ? 0 : 8;

      const diamondGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      diamondGrad.addColorStop(0, '#ffffff');
      diamondGrad.addColorStop(0.5, '#67e8f9');
      diamondGrad.addColorStop(1, '#0891b2');
      
      ctx.fillStyle = diamondGrad;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, -r * 0.2);
      ctx.lineTo(r * 0.6, r);
      ctx.lineTo(-r * 0.6, r);
      ctx.lineTo(-r, -r * 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.moveTo(-r, -r * 0.2);
      ctx.lineTo(r, -r * 0.2);
      ctx.moveTo(0, -r * 0.2);
      ctx.lineTo(-r * 0.6, r);
      ctx.moveTo(0, -r * 0.2);
      ctx.lineTo(r * 0.6, r);
      ctx.stroke();

      if (!isAttached) {
        ctx.fillStyle = '#ffffff';
        ctx.save();
        ctx.translate(Math.sin(Date.now() * 0.005) * r * 0.5, -r * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    } else if (type === 'bag') {
      const pulse = 1 + Math.sin(item.pulseTime ?? 0) * 0.035;
      ctx.scale(pulse, pulse);
      if (!isAttached) {
        ctx.shadowColor = '#b56de0';
        ctx.shadowBlur = 14 + Math.sin(item.pulseTime ?? 0) * 3;
      }
      ctx.fillStyle = 'rgba(20, 12, 25, .35)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85, r * 0.95, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      const cloth = ctx.createLinearGradient(-r, -r, r, r);
      cloth.addColorStop(0, '#b68ad5');
      cloth.addColorStop(0.38, '#7953aa');
      cloth.addColorStop(1, '#422c67');
      ctx.fillStyle = cloth;
      ctx.strokeStyle = '#332044';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.92);
      ctx.quadraticCurveTo(-r * 0.12, -r * 0.66, -r * 0.7, -r * 0.32);
      ctx.bezierCurveTo(-r * 1.03, r * 0.02, -r * 0.95, r * 0.74, -r * 0.35, r * 0.93);
      ctx.quadraticCurveTo(0, r * 1.05, r * 0.42, r * 0.88);
      ctx.bezierCurveTo(r * 0.95, r * 0.67, r, r * 0.02, r * 0.64, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.66, r * 0.34, -r * 0.94);
      ctx.quadraticCurveTo(0, -r * 0.77, -r * 0.3, -r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#e2b95d';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.43, -r * 0.48);
      ctx.quadraticCurveTo(0, -r * 0.35, r * 0.46, -r * 0.5);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.22, -r * 0.43);
      ctx.quadraticCurveTo(r * 0.58, -r * 0.05, r * 0.7, r * 0.14);
      ctx.stroke();

      ctx.fillStyle = '#c89ae2';
      ctx.strokeStyle = '#d9b9ed';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-r * 0.34, -r * 0.02, r * 0.68, r * 0.58, 3);
      ctx.fill();
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fff2cf';
      ctx.font = `bold ${r * 0.72}px 'Russo One', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, r * 0.27);

      if (!isAttached) {
        const orbit = item.pulseTime ?? 0;
        ctx.fillStyle = '#f3ddff';
        ctx.beginPath();
        ctx.arc(Math.cos(orbit * 1.7) * r * 1.05, Math.sin(orbit * 1.7) * r * .75, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

    } else if (type === 'bone' || type === 'skull') {
      if (type === 'bone') {
        ctx.fillStyle = 'rgba(10, 8, 6, .35)';
        ctx.beginPath();
        ctx.ellipse(0, r * .55, r * 1.08, r * .3, 0, 0, Math.PI * 2);
        ctx.fill();
        const drawBone = (offsetX: number, offsetY: number, rotation: number, length: number) => {
          ctx.save();
          ctx.translate(offsetX, offsetY);
          ctx.rotate(rotation);
          const bone = ctx.createLinearGradient(-length, -3, length, 3);
          bone.addColorStop(0, '#b8ad94');
          bone.addColorStop(.45, '#fff4d7');
          bone.addColorStop(1, '#9f947d');
          ctx.fillStyle = bone;
          ctx.strokeStyle = '#756d5e';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-length, -3.2, length * 2, 6.4, 3);
          ctx.fill();
          ctx.stroke();
          [-length, length].forEach((end) => {
            ctx.beginPath();
            ctx.arc(end, -2.7, 3.6, 0, Math.PI * 2);
            ctx.arc(end, 2.7, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
          ctx.restore();
        };
        drawBone(-1, 0, .55, r * .78);
        drawBone(1, 2, -.52, r * .72);
        drawBone(-2, -5, .08, r * .46);
      } else {
        const pulse = .55 + Math.sin(item.pulseTime ?? 0) * .25;
        if (!isAttached) {
          ctx.shadowColor = `rgba(211, 76, 63, ${pulse})`;
          ctx.shadowBlur = 10;
        }
        const ivory = ctx.createRadialGradient(-r * .3, -r * .45, 2, 0, 0, r);
        ivory.addColorStop(0, '#fff5dc');
        ivory.addColorStop(.58, '#d2c7ae');
        ivory.addColorStop(1, '#847a68');
        ctx.fillStyle = ivory;
        ctx.strokeStyle = '#625b4f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.82, Math.PI * 1.04, Math.PI * 1.96);
        ctx.quadraticCurveTo(r * .78, r * .22, r * .52, r * .62);
        ctx.lineTo(r * .28, r * .72);
        ctx.lineTo(-r * .3, r * .72);
        ctx.lineTo(-r * .56, r * .57);
        ctx.quadraticCurveTo(-r * .76, r * .2, -r * .82, -r * .18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#261d1b';
        ctx.beginPath();
        ctx.ellipse(-r * .3, -r * .08, r * .23, r * .27, -.18, 0, Math.PI * 2);
        ctx.ellipse(r * .3, -r * .08, r * .23, r * .27, .18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(240, 77, 60, ${.6 + pulse * .4})`;
        ctx.beginPath();
        ctx.arc(-r * .3, -r * .06, r * .08, 0, Math.PI * 2);
        ctx.arc(r * .3, -r * .06, r * .08, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#5c5144';
        ctx.beginPath();
        ctx.moveTo(0, r * .1);
        ctx.lineTo(-r * .1, r * .32);
        ctx.lineTo(r * .1, r * .32);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#6d6253';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-r * .48, r * .49);
        ctx.lineTo(r * .48, r * .49);
        for (let tooth = -2; tooth <= 2; tooth++) {
          ctx.moveTo(tooth * r * .16, r * .48);
          ctx.lineTo(tooth * r * .16, r * .71);
        }
        ctx.stroke();

        ctx.strokeStyle = '#817661';
        ctx.beginPath();
        ctx.moveTo(-r * .2, -r * .8);
        ctx.lineTo(-r * .05, -r * .4);
        ctx.lineTo(r * .13, -r * .3);
        ctx.stroke();
      }

    } else if (type === 'dynamite_barrel') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-r * 0.7, -r, r * 1.4, r * 2);

      ctx.fillStyle = '#475569';
      ctx.fillRect(-r * 0.7, -r * 0.6, r * 1.4, 3.5);
      ctx.fillRect(-r * 0.7, r * 0.5, r * 1.4, 3.5);

      ctx.fillStyle = '#eab308';
      ctx.fillRect(-r * 0.6, -r * 0.2, r * 1.2, 8);
      ctx.fillStyle = '#000000';
      ctx.font = `bold 7px 'Press Start 2P', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, -r * 0.03);

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(6, -r - 10, 8, -r - 8);
      ctx.stroke();

      if (!isAttached) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(8, -r - 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }

    } else if (type === 'treasure_chest') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.9, -r * 0.4, r * 1.8, r * 1.1);
      
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(0, -r * 0.3, r * 0.9, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-r * 0.7, -r * 0.8, 4, r * 1.5);
      ctx.fillRect(r * 0.7 - 4, -r * 0.8, 4, r * 1.5);
      
      ctx.fillRect(-5, -r * 0.2, 10, 10);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 1, 2, 0, Math.PI * 2);
      ctx.fill();

      if (!isAttached) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.5, 2, 0, Math.PI * 2);
        ctx.arc(r * 0.4, -r * 0.6, 2, 0, Math.PI * 2);
        ctx.fill();
      }

    } else if (type === 'alien_artifact') {
      const scale = 1.0 + Math.sin((item.pulseTime || 0) * 3) * 0.08;
      
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = isAttached ? 0 : 12;

      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(0, -r * scale);
      ctx.lineTo(r * 0.8 * scale, 0);
      ctx.lineTo(0, r * scale);
      ctx.lineTo(-r * 0.8 * scale, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * scale);
      ctx.lineTo(0, r * scale);
      ctx.moveTo(-r * 0.8 * scale, 0);
      ctx.lineTo(r * 0.8 * scale, 0);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5 * scale, 0, Math.PI * 2);
      ctx.fill();

    } else if (type === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.moveTo(-r, r * 0.5);
      ctx.lineTo(r, r * 0.5);
      ctx.lineTo(r * 0.9, -r * 0.5);
      ctx.lineTo(r * 0.4, 0);
      ctx.lineTo(0, -r * 0.8);
      ctx.lineTo(-r * 0.4, 0);
      ctx.lineTo(-r * 0.9, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, r * 0.2, r * 0.5, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.8, 3, 0, Math.PI * 2);
      ctx.arc(-r * 0.9, -r * 0.5, 2.5, 0, Math.PI * 2);
      ctx.arc(r * 0.9, -r * 0.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(-r * 0.4, r * 0.35, 2.5, 0, Math.PI * 2);
      ctx.arc(r * 0.4, r * 0.35, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  const progress = Math.min(100, currentScore / Math.max(1, plan.goal) * 100);

  return (
    <main className={`game-frame ${timeLeft <= 10 ? 'is-urgent' : ''}`}>
      <section className="game-hud">
        <div className="score-block">
          <div className="hud-label"><span><Target size={14} /> Добыча</span><strong>{Math.round(progress)}%</strong></div>
          <div className="score-line"><strong>${currentScore.toLocaleString()}</strong><span>из ${plan.goal.toLocaleString()}</span></div>
          <div className="progress-track score-progress"><span style={{ width: `${progress}%` }} /></div>
        </div>
        <div className="hud-status">
          <div className={`combo-chip ${combo > 1 ? 'is-active' : ''}`}><Flame size={16} /><span>Комбо</span><strong>×{combo}</strong></div>
          <div className="dynamite-chip"><Bomb size={16} /><span>TNT</span><strong>{dynamiteCount}</strong></div>
        </div>
        <div className="timer-block"><span><Clock3 size={14} /> Осталось</span><strong>{String(timeLeft).padStart(2, '0')}<small>с</small></strong></div>
      </section>

      <div className="canvas-stage">
        <canvas ref={canvasRef} onClick={launchHook} className="game-canvas" aria-label="Игровая шахта" data-skin={skinId} />
        {showIntro && !isPaused && (
          <button className="level-intro" onClick={() => setShowIntro(false)}>
            <span>Пласт {stats.level}</span>
            <strong>Квота ${plan.goal.toLocaleString()}</strong>
            <small>Клик или пробел — крюк · стрелка вверх — динамит</small>
          </button>
        )}
        {mysteryAlert && <div className="mystery-alert"><Sparkles size={18} />{mysteryAlert}</div>}
        {isPaused && <div className="pause-overlay"><Pause size={30} /><strong>Пауза</strong><span>Таймер и шахта остановлены</span></div>}
        <div className="rotate-hint">Поверни устройство для более точной добычи</div>
      </div>

      <section className="game-controls">
        <div className="control-context"><span>Сложность</span><strong>{stats.difficulty}</strong></div>
        <button className="hook-button" onClick={launchHook}><Crosshair size={20} /><span>Запустить крюк</span></button>
        <button className="blast-button" onClick={throwDynamite} disabled={dynamiteCount === 0}><Bomb size={19} /><span>Динамит</span><strong>{dynamiteCount}</strong></button>
      </section>
    </main>
  );
};
