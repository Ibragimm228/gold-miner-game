import { ArrowRight, Sparkles } from 'lucide-react';
import { PERK_BY_ID, PERK_COLORS, PERK_RARITY_LABELS } from '../perkData';
import type { PerkId, RunPerks } from '../types';

interface PerkDraftProps {
  choices: PerkId[];
  perks: RunPerks;
  level: number;
  bossDefeated: boolean;
  background: string;
  onPick: (id: PerkId) => void;
}

export function PerkDraft({ choices, perks, level, bossDefeated, background, onPick }: PerkDraftProps) {
  return (
    <main className="perk-draft" style={{ '--draft-cave': `url(${background})` } as React.CSSProperties}>
      <header>
        <span className="perk-draft-kicker"><Sparkles size={16} /> Пласт {level} · {bossDefeated ? 'Жила-исполин повержена' : 'Квота выполнена'}</span>
        <h1>Выбери навык экспедиции</h1>
        <p>Выбери одну карту. Навык останется до конца экспедиции; повторная находка повышает его ранг.</p>
      </header>
      <div className="perk-cards">
        {choices.map((id) => {
          const perk = PERK_BY_ID[id];
          return (
            <button className="perk-card" data-rarity={perk.rarity} key={id} onClick={() => onPick(id)} style={{ '--perk-color': PERK_COLORS[perk.rarity] } as React.CSSProperties}>
              <span className="perk-card-rarity">{PERK_RARITY_LABELS[perk.rarity]}</span>
              <span className="perk-card-symbol" aria-hidden="true">{perk.symbol}</span>
              <strong>{perk.name}</strong>
              <p>{perk.description}</p>
              <span className="perk-card-action">Взять · ур. {(perks[id] ?? 0) + 1}<ArrowRight size={18} /></span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
