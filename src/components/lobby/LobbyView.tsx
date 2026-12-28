import { useState } from 'react';
import { Check, Crown, UserMinus } from 'lucide-react';
import RoomScore from '@/components/game/RoomScore';
import AddGuest from '@/components/lobby/AddGuest';
import BlockedPlayers from '@/components/lobby/BlockedPlayers';
import DeckSheet from '@/components/lobby/DeckSheet';
import RulesSheet from '@/components/lobby/RulesSheet';
import { middleCount } from '@/config/houseRules';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { SMALLEST_TABLE } from '@/utils/deckBalance';
import { haptics } from '@/utils/haptics';
import { phoneSeats } from '@/utils/phoneSeats';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';
import RoleCut from '@/woodcut/RoleCut';

/** Enough for a game with roles on both sides */
const GOOD_TABLE = 6;

interface LobbyViewProps {
  onOpenShare: () => void;
}

/** The register of the village. Roles and house rules have pages of their own. */
export default function LobbyView({ onOpenShare }: LobbyViewProps) {
  const { room, players, me, isHost, toggleReady, addBots, kickPlayer, removeGuest, updateSettings, startGame, loading } = useGame();
  const { t } = useTranslation();
  const [isTogglingReady, setIsTogglingReady] = useState<boolean>(false);
  const [isAddingBots, setIsAddingBots] = useState<boolean>(false);
  const [sheet, setSheet] = useState<'deck' | 'rules' | 'guest' | null>(null);
  const { active, guests } = phoneSeats.use();
  const slotOf = (id: string) => active === 0 ? guests.find(g => g.sessionId === id)?.slot : undefined;

  if (!room) return null;

  const roleCount = (room.deck ?? []).reduce((sum, item) => sum + (item.count || 0), 0);
  const middle = middleCount(room.settings);
  const emptySeats = roleCount - middle - players.length;
  const fits = emptySeats === 0;
  // A deck that follows the table has no empty seats, so bots fill it up to a good size
  const seatsForBots = room.settings?.autoDeck ? GOOD_TABLE - players.length : emptySeats;
  const open = (next: 'deck' | 'rules' | 'guest') => {
    haptics.tap();
    setSheet(next);
  };

  const handleToggleReady = async () => {
    haptics.selection();
    setIsTogglingReady(true);
    try {
      await toggleReady();
      haptics.success();
    } finally {
      setIsTogglingReady(false);
    }
  };
  const handleAddBots = async (count: number) => {
    haptics.tap();
    setIsAddingBots(true);
    try {
      await addBots(count);
    } finally {
      setIsAddingBots(false);
    }
  };

  // What still keeps the game from starting
  const obstacle = players.length < 3 ? t('lobby.minPlayersError')
    : !fits && room.settings?.autoDeck && players.length + middle < SMALLEST_TABLE ? t('lobby.tooFewError')
    : !fits ? t(middle > 0 ? 'lobby.deckErrorMiddle' : 'lobby.deckError', { roles: roleCount, players: players.length })
    : null;

  return (
    <PageBody
      actions={isHost ? (
        <>
          {obstacle && <p>{obstacle}</p>}
          <button
            type="button"
            className="woodcut-button"
            data-main
            disabled={obstacle !== null || loading}
            onClick={() => {
              haptics.impact();
              startGame();
            }}
          >
            {t(loading ? 'lobby.startingBtn' : 'lobby.startBtn')}
          </button>
        </>
      ) : (
        <>
          <p>{t('lobby.waitingHost')}</p>
          <button type="button" className="woodcut-button" data-main={!me?.is_ready || undefined} disabled={isTogglingReady} onClick={handleToggleReady}>
            {t(me?.is_ready ? 'lobby.cancelReadyBtn' : 'lobby.readyBtn')}
          </button>
        </>
      )}
    >
      <div className="woodcut-lobby">
        <div>
          <h2 className="woodcut-title">{t('lobby.title')}</h2>
          <div className="woodcut-ask flex items-center justify-between gap-3">
            <p>{t('lobby.headcount', { players: players.length, ready: players.filter(p => p.is_ready).length })}</p>
            <button
              type="button"
              className="woodcut-button woodcut-small"
              onClick={() => {
                haptics.tap();
                onOpenShare();
              }}
            >
              {t('lobby.invite')}
            </button>
          </div>

          <ul className="woodcut-register">
            {players.map(p => (
              <li key={p.id} className="woodcut-line">
                <Head id={p.id} avatar={p.avatar} isAlive />
                <span className="woodcut-who">{p.name}</span>
                {p.is_host && <Crown className="w-5 h-5 flex-none" role="img" aria-label={t('lobby.host')} />}
                {p.id === me?.id && <span className="woodcut-tag">{t('lobby.you')}</span>}
                {slotOf(p.session_id) && <span className="woodcut-tag">{t('sharedPhone.badge')}</span>}
                {p.is_bot && <span className="woodcut-tag">{t('lobby.bot')}</span>}
                {p.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
                {p.is_away && p.id !== me?.id && <span className="woodcut-tag">{t('inactive.badge')}</span>}
                <span className="woodcut-tag woodcut-ready">
                  {p.is_ready ? <Check className="w-6 h-6" strokeWidth={4} role="img" aria-label={t('lobby.ready')} /> : t('lobby.waiting')}
                </span>
                {(slotOf(p.session_id) || (isHost && !p.is_host)) && (
                  <button
                    type="button"
                    className="woodcut-icon"
                    title={t(p.is_bot ? 'lobby.removeBot' : 'lobby.kick')}
                    aria-label={`${t(p.is_bot ? 'lobby.removeBot' : 'lobby.kick')}: ${p.name}`}
                    onClick={() => {
                      haptics.tap();
                      // The host would block a guest, whose place on the phone the next one gets
                      const slot = slotOf(p.session_id);
                      if (slot) removeGuest(slot);
                      else kickPlayer(p.id);
                    }}
                  >
                    <UserMinus className="w-5 h-5" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {isHost && (
            <div className="woodcut-pair woodcut-bots">
              <button type="button" className="woodcut-button woodcut-small" disabled={isAddingBots} onClick={() => handleAddBots(1)}>
                {t('lobby.addBot')}
              </button>
              {seatsForBots > 1 && (
                <button type="button" className="woodcut-button woodcut-small" disabled={isAddingBots} onClick={() => handleAddBots(seatsForBots)}>
                  {t('lobby.fillWithBots', { count: seatsForBots })}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="woodcut-setup">
          <div className="woodcut-register">
            {active === 0 && (
              <button type="button" className="woodcut-line" aria-haspopup="dialog" onClick={() => open('guest')}>{t('sharedPhone.title')}</button>
            )}
            <button type="button" className="woodcut-line" aria-haspopup="dialog" onClick={() => open('deck')}>
              {t('lobby.deckTitle')} ({roleCount})
              <span className="woodcut-tag">{fits ? t(middle > 0 ? 'lobby.deckFitsMiddle' : 'lobby.deckBalanced') : t('lobby.deckMismatch', { players: players.length, roles: roleCount })}</span>
            </button>
            <button type="button" className="woodcut-line" aria-haspopup="dialog" onClick={() => open('rules')}>
              {t('lobby.settingsTitle')}
              <span className="woodcut-tag">{t(`lobby.mode_${room.settings?.mode ?? 'classic'}`)}</span>
            </button>
          </div>
          {/* Only on a wide screen, where there is room for it */}
          <ul className="woodcut-deck">
            {(room.deck ?? []).filter(item => item.count > 0).map(({ role, count }) => (
              <li key={role}>
                <RoleCut role={role} />
                {t(`roles.${role}.name`)}{count > 1 && ` × ${count}`}
              </li>
            ))}
          </ul>

          <RoomScore />
          <div className="woodcut-recut"><BlockedPlayers /></div>
          {isHost && players.some(p => p.is_bot) && (
            <fieldset className="woodcut-choices">
              <legend>{t('lobby.botLevelTitle')}</legend>
              {(['easy', 'normal', 'hard'] as const).map(level => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={(room.settings?.botLevel ?? 'normal') === level}
                  onClick={() => {
                    haptics.tap();
                    updateSettings({ botLevel: level });
                  }}
                >
                  <strong>{t(`lobby.botLevel_${level}`)}</strong>
                  <span>{t(`lobby.botLevelDesc_${level}`)}</span>
                </button>
              ))}
            </fieldset>
          )}
        </div>
      </div>

      {sheet === 'guest' && <AddGuest onClose={() => setSheet(null)} />}
      {sheet === 'deck' && <DeckSheet onClose={() => setSheet(null)} />}
      {sheet === 'rules' && <RulesSheet onClose={() => setSheet(null)} />}
    </PageBody>
  );
}
