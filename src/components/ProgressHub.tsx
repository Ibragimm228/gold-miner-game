import { useState } from 'react';
import { Bomb, Check, Clock3, Coins, Gift, LockKeyhole, Pickaxe, Star, Stamp, Trophy } from 'lucide-react';
import rewardChest from '../assets/game/reward-chest.webp';
import { DAILY_MISSIONS, DAILY_REWARDS, WEEKLY_MISSIONS, WEEKLY_REWARD } from '../gameData';
import { getDayKey } from '../storage';
import { CareerProfile, Reward } from '../types';

interface ProgressHubProps {
  career: CareerProfile;
  onClaimDaily: () => void;
  onClaimMission: (id: string) => void;
  onClaimWeekly: () => void;
}

function RewardTokens({ reward }: { reward: Reward }) {
  return (
    <span className="reward-tokens">
      {reward.money > 0 && <i><Coins />${reward.money}</i>}
      {reward.xp > 0 && <i><Star />{reward.xp} XP</i>}
      {reward.dynamite > 0 && <i><Bomb />{reward.dynamite}</i>}
    </span>
  );
}

export function ProgressHub({ career, onClaimDaily, onClaimMission, onClaimWeekly }: ProgressHubProps) {
  const [reveal, setReveal] = useState<{ title: string; reward: Reward; special?: string } | null>(null);
  const claimedToday = career.lastDailyClaim === getDayKey();
  const activeDay = claimedToday ? Math.max(0, (career.dailyStreak - 1) % 7) : career.dailyStreak % 7;
  const weeklyReady = WEEKLY_MISSIONS.every((mission) => career.weekly.progress[mission.metric] >= mission.target);
  const weeklyClaimed = career.lastWeeklyClaim === career.weekly.key;

  const claimDaily = () => {
    if (claimedToday) return;
    const reward = DAILY_REWARDS[career.dailyStreak % DAILY_REWARDS.length];
    onClaimDaily();
    setReveal({ title: 'Снабжение доставлено', reward });
  };

  const claimWeekly = () => {
    if (!weeklyReady || weeklyClaimed) return;
    onClaimWeekly();
    setReveal({ title: 'Большой заказ выполнен', reward: WEEKLY_REWARD, special: 'Звёздный фрагмент добавлен в каталог глубин' });
  };

  return (
    <div className="contract-hub">
      <section className="supply-station">
        <div className="board-label"><Gift /><span>Ежедневное снабжение</span></div>
        <div className="supply-hero">
          <div className="chest-glow" />
          <img src={rewardChest} alt="Шахтёрский ящик с наградой" />
          <div className="streak-ribbon"><Clock3 /><span>Серия</span><strong>{career.dailyStreak} дней</strong></div>
        </div>
        <div className="reward-rail">
          {DAILY_REWARDS.map((reward, index) => {
            const complete = career.dailyStreak > index && career.dailyStreak <= 7;
            return (
              <div className={`${index === activeDay ? 'current' : ''} ${complete ? 'complete' : ''}`} key={index}>
                <span>{index + 1}</span>
                <strong>${reward.money}</strong>
                {reward.dynamite > 0 && <small><Bomb />{reward.dynamite}</small>}
                {complete && <Check />}
              </div>
            );
          })}
        </div>
        <button className="claim-supply" disabled={claimedToday} onClick={claimDaily}>
          {claimedToday ? <><Check />Снабжение получено</> : <><Gift />Открыть ящик</>}
        </button>
      </section>

      <section className="guild-board">
        <div className="board-label"><Pickaxe /><span>Контракты на сегодня</span><small>Сброс в полночь</small></div>
        <div className="paper-stack">
          {DAILY_MISSIONS.map((mission, index) => {
            const value = Math.min(career.daily.progress[mission.metric], mission.target);
            const complete = value >= mission.target;
            const claimed = career.daily.claimed.includes(mission.id);
            return (
              <article className={`paper-contract paper-${index + 1} ${complete ? 'complete' : ''}`} key={mission.id}>
                <div className="contract-number">0{index + 1}</div>
                <div className="contract-copy"><span>Заказ артели</span><h3>{mission.title}</h3><p>{mission.description}</p></div>
                <div className="contract-progress">
                  <div><span style={{ width: `${Math.min(100, value / mission.target * 100)}%` }} /></div>
                  <strong>{value.toLocaleString()} / {mission.target.toLocaleString()}</strong>
                </div>
                <RewardTokens reward={mission.reward} />
                <button disabled={!complete || claimed} onClick={() => onClaimMission(mission.id)}>
                  {claimed ? <><Stamp />Получено</> : complete ? 'Забрать' : <LockKeyhole />}
                </button>
                {claimed && <div className="contract-stamp"><Check />Выполнено</div>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="weekly-vault">
        <div className="vault-title"><Trophy /><div><span>Недельный контракт</span><h2>Большой заказ артели</h2></div></div>
        <div className="weekly-tasks">
          {WEEKLY_MISSIONS.map((mission) => {
            const value = Math.min(career.weekly.progress[mission.metric], mission.target);
            const complete = value >= mission.target;
            return (
              <div className={complete ? 'complete' : ''} key={mission.id}>
                <span>{complete ? <Check /> : <Pickaxe />}{mission.title}</span>
                <strong>{value.toLocaleString()} / {mission.target.toLocaleString()}</strong>
                <i><b style={{ width: `${Math.min(100, value / mission.target * 100)}%` }} /></i>
              </div>
            );
          })}
        </div>
        <div className="vault-reward"><RewardTokens reward={WEEKLY_REWARD} /><small>+ уникальный звёздный фрагмент</small></div>
        <button className="vault-button" disabled={!weeklyReady || weeklyClaimed} onClick={claimWeekly}>{weeklyClaimed ? 'Сундук получен' : weeklyReady ? 'Открыть недельный сундук' : 'Заверши три заказа'}</button>
      </section>

      {reveal && (
        <div className="reward-reveal-backdrop" onMouseDown={() => setReveal(null)}>
          <section className="reward-reveal-card" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
            <span>Награда артели</span>
            <h2>{reveal.title}</h2>
            <div className="reward-reveal-chest"><i /><img src={rewardChest} alt="Открытый сундук с наградой" /></div>
            <RewardTokens reward={reveal.reward} />
            {reveal.special && <p>{reveal.special}</p>}
            <button onClick={() => setReveal(null)}><Coins />В казну</button>
          </section>
        </div>
      )}
    </div>
  );
}
