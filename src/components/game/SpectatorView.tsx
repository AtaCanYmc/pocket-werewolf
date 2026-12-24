import React from 'react';
import { Eye, Loader2, Skull } from 'lucide-react';
import DawnPhase from '@/components/game/DawnPhase';
import GameOverPhase from '@/components/game/GameOverPhase';
import DayEvent from '@/components/game/DayEvent';
import PhaseTimer from '@/components/game/PhaseTimer';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { RoomStatus } from '@/types/game';
import { describeLog } from '@/utils/gameEvents';
import { MayorBadge } from '@/components/game/Mayor';
import { voteWeight } from '@/utils/votes';
import { haptics } from '@/utils/haptics';
import { PageFrame } from '@/woodcut/Page';

const MAX_LOGS = 30;
const HINTS: Partial<Record<RoomStatus, string>> = { lobby: 'lobbyHint', ended: 'endedHint' };

/** The whole game for someone who only watches: what every villager knows, and nothing to press. */
export default function SpectatorView() {
  const { room, players, votes, votesCast, logs, joinRoom, loading } = useGame();
  const { t } = useTranslation();
  if (!room) return null;

  const isVoting = room.status === 'voting';
  const votesFor = (id: string) => votes
    .filter(v => v.round === room.round && v.target_id === id)
    .reduce((sum, v) => sum + voteWeight(v.voter_id, players), 0);

  return (
    <div className="max-w-2xl w-full mx-auto space-y-4 animate-fade-in">
      <div className="mx-3 sm:mx-4 p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-500/40 text-center space-y-2">
        <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-300">
          <Eye className="w-4 h-4" aria-hidden="true" />
          {t('spectator.title')}
        </p>
        <h2 role="status" className="font-gothic text-xl font-bold text-slate-900 dark:text-slate-100">
          {t(`spectator.phase.${room.status}`, { round: room.round })}
        </h2>
        <p className="text-xs text-slate-700 dark:text-slate-300">
          {t(`spectator.${HINTS[room.status] ?? 'hint'}`)}
        </p>
        <div className="empty:hidden"><PhaseTimer /></div>
        <DayEvent />
        {room.status === 'lobby' && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              haptics.tap();
              joinRoom(room.code).catch(() => {}); // The error is already on screen
            }}
            className="touch-target w-full px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('spectator.takeSeat')}
          </button>
        )}
      </div>

      {room.status === 'ended' ? <GameOverPhase /> : (
        <>
          {room.status === 'dawn' && <PageFrame phase="dawn"><DawnPhase /></PageFrame>}
          <section className="mx-3 sm:mx-4 p-4 rounded-2xl bg-surface border border-surface-border space-y-2">
            <h3 className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('spectator.players')}
              {isVoting && (
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                  {t('voting.totalVotes')} {votesCast} / {players.filter(p => p.is_alive).length}
                </span>
              )}
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {players.map(p => (
                <li key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-light border border-surface-border text-sm">
                  <span aria-hidden="true">{p.avatar || '👤'}</span>
                  <span className={`flex-1 min-w-0 truncate ${p.is_alive ? 'text-slate-900 dark:text-slate-100' : 'line-through text-slate-600 dark:text-slate-400'}`}>
                    {p.name}
                  </span>
                  {p.is_alive && <MayorBadge player={p} />}
                  {!p.is_alive && (
                    <span className="flex items-center gap-1 text-xs text-rose-700 dark:text-rose-400">
                      <Skull className="w-3.5 h-3.5" aria-hidden="true" />
                      {p.role ? t(`roles.${p.role}.name`) : t('gameOver.deadBadge')}
                    </span>
                  )}
                  {isVoting && votesFor(p.id) > 0 && (
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      {t('voting.votesBadge', { count: votesFor(p.id) })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {logs.length > 0 && (
            <section className="mx-3 sm:mx-4 p-4 rounded-2xl bg-surface border border-surface-border space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('spectator.events')}</h3>
              <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {logs.slice(-MAX_LOGS).reverse().map(log => (
                  <li key={log.id} className="break-words">
                    {log.type === 'chat' && <strong className="text-slate-900 dark:text-slate-100">{log.sender_name}: </strong>}
                    {describeLog(log, t)}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  );
}
