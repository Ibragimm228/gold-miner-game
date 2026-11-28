import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Coins, Crown, HelpCircle, Map, Medal, Music2, Play, ScrollText, ShieldAlert, Shirt, Trophy, Volume2, VolumeX, Wrench } from 'lucide-react';
import campBackground from '../assets/game/camp-menu.webp';
import rewardChest from '../assets/game/reward-chest.webp';
import { getRank, getUnlockedMinerals } from '../gameData';
import { MINER_SKIN_BY_ID } from '../skins';
import { CareerProfile, Difficulty, PlayerStats, RunPerks } from '../types';
import { PERKS, PERK_COLORS } from '../perkData';
import { sounds } from '../utils/audio';
import { ProgressHub } from './ProgressHub';
import { CollectionGrid } from './CollectionGrid';

interface MainMenuProps {
  stats: PlayerStats;
  career: CareerProfile;
  hasActiveRun: boolean;
  perks: RunPerks;
  onStartGame: (difficulty: Difficulty) => void;
  onContinue: () => void;
  onOpenShop: () => void;
  onOpenWardrobe: () => void;
  onClaimDaily: () => void;
  onClaimMission: (id: string) => void;
  onClaimWeekly: () => void;
}

type CampView = 'camp' | 'contracts' | 'collection';

interface HighScore {
  score: number;
  level: number;
  date: string;
  diff: Difficulty;
}

const difficulties: { id: Difficulty; label: string; depth: string; danger: number }[] = [
  { id: 'easy', label: 'Разведка', depth: '72 сек.', danger: 1 },
  { id: 'medium', label: 'Экспедиция', depth: '62 сек.', danger: 2 },
  { id: 'hard', label: 'Глубокий рейд', depth: '56 сек.', danger: 3 },
  { id: 'crazy', label: 'Чёрная шахта', depth: '50 сек.', danger: 4 },
];

export function MainMenu({ stats, career, hasActiveRun, perks, onStartGame, onContinue, onOpenShop, onOpenWardrobe, onClaimDaily, onClaimMission, onClaimWeekly }: MainMenuProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>(stats.difficulty);
  const [muted, setMuted] = useState(sounds.isMuted);
  const [musicMuted, setMusicMuted] = useState(sounds.musicMuted);
  const [effectsMuted, setEffectsMuted] = useState(sounds.effectsMuted);
  const [view, setView] = useState<CampView>('camp');
  const [showRules, setShowRules] = useState(false);
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const rank = getRank(career.xp);
  const unlocked = getUnlockedMinerals(career.highestLevel, career.specialUnlocks);
  const activeSkinName = MINER_SKIN_BY_ID[career.activeSkin].name;
  const activePerks = PERKS.filter(({ id }) => perks[id]);
  const best = highScores[0];
  const bestRun = hasActiveRun && stats.totalScore > (best?.score ?? 0) ? { score: stats.totalScore, level: stats.level } : best;

  useEffect(() => {
    try {
      const raw = localStorage.getItem('gold_miner_high_scores');
      const parsed = raw ? JSON.parse(raw) : [];
      setHighScores(Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.score === 'number') : []);
    } catch {
      setHighScores([]);
    }
  }, []);

  const toggleMute = () => {
    setMuted(sounds.toggleMute());
    sounds.playGold();
  };

  return (
    <div className="camp-screen" style={{ '--camp-image': `url(${campBackground})` } as React.CSSProperties}>
      <div className="camp-vignette" />
      <div className="camp-embers" aria-hidden="true" />
      <header className="camp-topbar">
        <button className="game-logo" onClick={() => setView('camp')} aria-label="Вернуться в лагерь">
          <span className="logo-pick">A</span>
          <span><strong>AURUM</strong><small>DEPTHS</small></span>
        </button>
        <div className="camp-profile">
          <div className="metal-counter"><Coins size={18} /><span>Казна</span><strong>${stats.money.toLocaleString()}</strong></div>
          <div className="metal-counter rank"><Medal size={18} /><span>{rank.title}</span><strong>Ранг {rank.level}</strong></div>
          <button className="round-tool" onClick={toggleMute} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>{muted ? <VolumeX /> : <Volume2 />}</button>
          <button className="round-tool" onClick={() => setShowRules(true)} aria-label="Как играть"><HelpCircle /></button>
        </div>
      </header>

      {view === 'camp' ? (
        <main className="camp-main">
          <section className="camp-title-block">
            <span className="chapter-kicker">Шахтёрская артель представляет</span>
            <h1><span>AURUM</span><strong>DEPTHS</strong></h1>
            <p>Спускай крюк. Выбирай риск. Собери коллекцию глубин и доберись до шахты, из которой ещё никто не возвращался с пустыми руками.</p>

            <div className="shaft-selector">
              <div className="selector-heading"><span>Выбери контракт</span><small>Сложность влияет на квоту и награду</small></div>
              <div className="difficulty-plates">
                {difficulties.map((item) => (
                  <button key={item.id} className={difficulty === item.id ? 'active' : ''} onClick={() => { setDifficulty(item.id); sounds.playGold(); }}>
                    <span className="danger-pips">{Array.from({ length: 4 }, (_, index) => <i className={index < item.danger ? 'lit' : ''} key={index} />)}</span>
                    <strong>{item.label}</strong>
                    <small>{item.depth}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="camp-primary-actions">
              <button className="game-cta" onClick={() => onStartGame(difficulty)}><Play size={21} />Новая экспедиция<ChevronRight size={21} /></button>
              {hasActiveRun && <button className="continue-cta" onClick={onContinue}><Map size={19} />Продолжить с пласта {stats.level}</button>}
            </div>

            <div className="camp-ledger">
              <Trophy size={17} />
              <span>Лучший рейд</span>
              <strong>{bestRun ? `$${bestRun.score.toLocaleString()} · пласт ${bestRun.level}` : 'Записей пока нет'}</strong>
            </div>
            {hasActiveRun && (
              <section className="camp-run" aria-label="Текущая экспедиция">
                <div><strong>Текущая экспедиция</strong><span>Пласт {stats.level} · ${stats.totalScore.toLocaleString()} · комбо ×{stats.combosMax}</span></div>
                <ul aria-label="Навыки экспедиции">
                  {activePerks.length === 0 && <li>Навыков пока нет</li>}
                  {activePerks.map((perk) => <li key={perk.id} style={{ color: PERK_COLORS[perk.rarity] }} title={perk.description}><span aria-hidden="true">{perk.symbol}</span> {perk.name} · {perks[perk.id]}</li>)}
                </ul>
              </section>
            )}
            <div className="camp-audio" aria-label="Настройки звука">
              <button type="button" aria-pressed={!musicMuted} onClick={() => setMusicMuted(sounds.toggleMusic())}><Music2 size={14} />Музыка</button>
              <button type="button" aria-pressed={!effectsMuted} onClick={() => {
                setEffectsMuted(sounds.toggleEffects());
                sounds.playGold();
              }}><Volume2 size={14} />Эффекты</button>
            </div>
          </section>

          <aside className="camp-hotspots">
            <button className="hotspot contract-board" onClick={() => setView('contracts')}>
              <span className="hotspot-icon"><ScrollText /></span>
              <span><small>Доска артели</small><strong>Контракты</strong><em>{career.daily.claimed.length}/3 сегодня</em></span>
              <ChevronRight />
            </button>
            <button className="hotspot specimen-case" onClick={() => setView('collection')}>
              <span className="hotspot-icon"><BookOpen /></span>
              <span><small>Журнал геолога</small><strong>Коллекция</strong><em>{career.discovered.length} образцов</em></span>
              <ChevronRight />
            </button>
            <button className="hotspot workshop-hotspot" onClick={onOpenShop} aria-label="Мастерская — улучшить инструменты">
              <span className="hotspot-icon"><Wrench /></span>
              <span><small>Верстак артели</small><strong>Мастерская</strong><em>Улучшить инструменты</em></span>
              <ChevronRight />
            </button>
            <button className="hotspot wardrobe-hotspot" onClick={onOpenWardrobe} aria-label="Гардероб — выбрать образ">
              <span className="hotspot-icon"><Shirt /></span>
              <span><small>Сундук старателя</small><strong>Гардероб</strong><em>{activeSkinName} надет</em></span>
              <ChevronRight />
            </button>
            <button className="daily-crate" onClick={() => setView('contracts')}>
              <img src={rewardChest} alt="" />
              <span><small>Снабжение готово</small><strong>Ежедневная награда</strong></span>
              {career.lastDailyClaim ? null : <i>!</i>}
            </button>
          </aside>
        </main>
      ) : (
        <main className={`camp-book-view ${view}`}>
          <div className="book-view-head">
            <button className="back-to-camp" onClick={() => setView('camp')}><ArrowLeft />Назад в лагерь</button>
            <div><span>{view === 'contracts' ? 'Доска артели' : 'Полевой архив'}</span><h1>{view === 'contracts' ? 'Контракты и снабжение' : 'Журнал геолога'}</h1></div>
            <div className="book-rank"><Crown size={18} /><span>{rank.title}</span><strong>{career.xp.toLocaleString()} XP</strong></div>
          </div>
          <div className="book-scroll-area">
            {view === 'contracts'
              ? <ProgressHub career={career} onClaimDaily={onClaimDaily} onClaimMission={onClaimMission} onClaimWeekly={onClaimWeekly} />
              : <CollectionGrid career={career} unlocked={unlocked} />}
          </div>
        </main>
      )}

      <footer className="camp-footer">
        <span>Пластов открыто: {career.highestLevel}</span>
        <a href="https://t.me/FrontendMania" target="_blank" rel="noreferrer">Создатель проекта · @FrontendMania</a>
      </footer>

      {showRules && (
        <div className="game-modal-backdrop" onMouseDown={() => setShowRules(false)}>
          <section className="field-manual" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <div className="manual-mark"><ShieldAlert /></div>
            <span>Полевое руководство</span>
            <h2>Три правила хорошего старателя</h2>
            <ol>
              <li><strong>Выбирай момент.</strong><p>Клик или пробел запускают крюк в направлении маятника.</p></li>
              <li><strong>Собирай серию.</strong><p>Ценные находки подряд повышают комбо, пустая порода сбрасывает его.</p></li>
              <li><strong>Не жалей динамит.</strong><p>Стрелка вверх или красная кнопка уничтожают тяжёлый груз на тросе.</p></li>
            </ol>
            <button className="game-cta" onClick={() => setShowRules(false)}>К работе</button>
          </section>
        </div>
      )}
    </div>
  );
}
