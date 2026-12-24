import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ROLES } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { RoleDeckItem } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { createLocalStore } from '@/utils/localStore';

interface SavedDeck {
  name: string;
  deck: RoleDeckItem[];
}

const MAX_DECKS = 12;
const store = createLocalStore<{ decks: SavedDeck[] }>('PW_DECKS', { decks: [] });

const sizeOf = (deck: RoleDeckItem[]) => deck.reduce((sum, item) => sum + item.count, 0);
const isSameDeck = (a: RoleDeckItem[], b: RoleDeckItem[]) =>
  sizeOf(a) === sizeOf(b) && a.every(item => b.some(other => other.role === item.role && other.count === item.count));

/** Lets the host keep decks in this browser and use them again in another room. */
export default function SavedDecks() {
  const { room, isHost, updateDeck } = useGame();
  const { t } = useTranslation();
  const { decks } = store.use();
  const [name, setName] = useState<string>('');

  if (!isHost || !room) return null;

  const current = room.deck ?? [];
  const trimmed = name.trim();
  const replaces = decks.some(saved => saved.name === trimmed);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    haptics.success();
    const next = { name: trimmed, deck: current };
    store.set({ decks: replaces ? decks.map(saved => saved.name === trimmed ? next : saved) : [...decks, next] });
    setName('');
  };

  return (
    <details className="mb-3 rounded-xl bg-surface-light border border-surface-border">
      <summary className="touch-target px-3 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
        <span aria-hidden="true" className="mr-1.5">📁</span>
        {t('savedDecks.title')} ({decks.length})
      </summary>
      <div className="px-3 pb-3 space-y-2">
        <ul className="space-y-1.5">
          {decks.map(saved => (
            <li key={saved.name} className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={isSameDeck(saved.deck, current)}
                onClick={() => {
                  haptics.selection();
                  // A role can be gone in a later version of the game
                  updateDeck(saved.deck.filter(item => ROLES[item.role]));
                }}
                className={`touch-target flex-1 min-w-0 px-3 rounded-lg border text-xs font-medium text-left truncate ${
                  isSameDeck(saved.deck, current)
                    ? 'bg-blood/15 border-blood/40 text-rose-700 dark:text-rose-400'
                    : 'bg-surface border-surface-border text-slate-700 dark:text-slate-300'
                }`}
              >
                {saved.name} ({sizeOf(saved.deck)})
              </button>
              <button
                type="button"
                aria-label={t('savedDecks.delete', { name: saved.name })}
                onClick={() => {
                  haptics.tap();
                  store.set({ decks: decks.filter(other => other !== saved) });
                }}
                className="touch-target flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {decks.length >= MAX_DECKS && !replaces && (
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('savedDecks.full')}</p>
        )}
        <form onSubmit={save} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={30}
            autoComplete="off"
            aria-label={t('savedDecks.name')}
            placeholder={t('savedDecks.name')}
            className="touch-target flex-1 min-w-[8rem] px-3 rounded-xl bg-surface border border-surface-border text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 text-sm focus:outline-none focus:border-slate-500"
          />
          <button
            type="submit"
            disabled={!trimmed || current.length === 0 || (decks.length >= MAX_DECKS && !replaces)}
            className="touch-target px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
          >
            {t(replaces ? 'savedDecks.replace' : 'savedDecks.save')}
          </button>
        </form>
        <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('savedDecks.hint')}</p>
      </div>
    </details>
  );
}
