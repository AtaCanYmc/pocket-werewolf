import React from 'react';
import { Bot, WifiOff } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Player, Room } from '@/types/game';
import { haptics } from '@/utils/haptics';

/** Whether the game can still wait for this player: the living, and a Hunter about to shoot. */
function isNeeded(player: Player, room: Room | null): boolean {
  return player.is_alive || (room?.status === 'hunter_shot' && room.settings?.pendingHunter?.hunterId === player.id);
}

function ReplaceButton({ player }: { player: Player }) {
  const { kickPlayer } = useGame();
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => {
        haptics.tap();
        if (window.confirm(t('inactive.confirm', { player: player.name }))) kickPlayer(player.id);
      }}
      aria-label={`${t('inactive.replace')}: ${player.name}`}
      className="touch-target max-w-full inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-surface border border-surface-border text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
    >
      <Bot className="w-4 h-4" aria-hidden="true" />
      {t('inactive.replace')}
    </button>
  );
}

/** Tells the room who is not connected. The host can put a bot in their seat. */
export function AwayPlayers() {
  const { room, players, me, isHost } = useGame();
  const { t } = useTranslation();
  const away = players.filter(p => p.is_away && isNeeded(p, room) && p.id !== me?.id);
  if (away.length === 0) return null;

  return (
    <ul role="status" className="max-w-3xl w-full mx-auto mb-3 px-3 sm:px-4 space-y-2">
      {away.map(p => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/40 border border-amber-500/40">
          <span className="flex items-center gap-2 min-w-0 text-xs text-amber-900 dark:text-amber-200">
            <WifiOff className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span className="break-words min-w-0">{t('inactive.away', { player: p.name })}</span>
          </span>
          {isHost && <ReplaceButton player={p} />}
        </li>
      ))}
    </ul>
  );
}

/** For the host: replaces someone who is connected but does not respond. */
export function ManagePlayers() {
  const { room, players, me, isHost } = useGame();
  const { t } = useTranslation();
  const people = players.filter(p => !p.is_bot && !p.is_away && isNeeded(p, room) && p.id !== me?.id);
  if (!isHost || people.length === 0) return null;

  return (
    <details className="max-w-3xl w-full mx-auto mt-3 px-3 sm:px-4 text-xs text-slate-600 dark:text-slate-400">
      <summary className="touch-target flex items-center justify-center cursor-pointer hover:text-slate-900 dark:hover:text-white">
        {t('inactive.manage')}
      </summary>
      <ul className="space-y-2">
        {people.map(p => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-xl bg-surface-light border border-surface-border">
            <span className="truncate text-slate-900 dark:text-slate-100">{p.name}</span>
            <ReplaceButton player={p} />
          </li>
        ))}
      </ul>
    </details>
  );
}
