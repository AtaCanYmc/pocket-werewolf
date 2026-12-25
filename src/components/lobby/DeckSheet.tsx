import { Minus, Plus } from 'lucide-react';
import DeckVerdict from '@/components/lobby/DeckVerdict';
import SavedDecks from '@/components/lobby/SavedDecks';
import Scenarios from '@/components/lobby/Scenarios';
import { middleCount } from '@/config/houseRules';
import { DEFAULT_PRESETS, ROLES } from '@/config/roles';
import { scenarioOf } from '@/config/scenarios';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useShareLink } from '@/hooks/useShareLink';
import { RoleId } from '@/types/game';
import { surpriseDeck } from '@/utils/deckBalance';
import { deckUrl } from '@/utils/deckLink';
import { haptics } from '@/utils/haptics';
import { isSameDeck, savedDecks } from '@/utils/savedDecks';
import Faction from '@/woodcut/Faction';
import Sheet from '@/woodcut/Sheet';

/** Which roles are in the game. The host chooses them, everyone may read them. */
export default function DeckSheet({ onClose }: { onClose: () => void }) {
  const { room, players, isHost, updateDeck, updateSettings } = useGame();
  const { t } = useTranslation();
  const { decks } = savedDecks.use();
  const deck = room?.deck ?? [];
  const scenario = scenarioOf(deck, room?.settings);
  const name = decks.find(saved => isSameDeck(saved.deck, deck))?.name ?? (scenario ? t(`scenarios.${scenario.id}`) : '');
  const link = useShareLink({
    title: t('sharedDeck.title'), text: `${t('app.title')} - ${name || t('sharedDeck.title')}`, url: deckUrl({ name, deck, rules: room?.settings })
  });
  if (!room) return null;

  const roleCount = deck.reduce((sum, item) => sum + (item.count || 0), 0);
  const middle = middleCount(room.settings);
  const countOf = (role: RoleId) => deck.find(item => item.role === role)?.count ?? 0;
  const isPreset = (preset: typeof DEFAULT_PRESETS[number]) =>
    !room.settings?.autoDeck && roleCount === preset.minPlayers && preset.deck.every(item => countOf(item.role) === item.count);

  const change = (role: RoleId, delta: number) => {
    haptics.tap();
    const count = countOf(role) + delta;
    const others = deck.filter(item => item.role !== role);
    updateDeck(count <= 0 ? others
      : countOf(role) === 0 ? [...deck, { role, count }]
      : deck.map(item => item.role === role ? { ...item, count } : item));
  };

  return (
    <Sheet title={`${t('lobby.deckTitle')} (${roleCount})`} onClose={onClose} actions={deck.length > 0 && (
      <button type="button" className="woodcut-button" onClick={link.canShare ? link.share : link.copy}>
        {t(link.copied ? 'modals.copied' : 'sharedDeck.shareBtn')}
      </button>
    )}>
      <div className="woodcut-deck-page">
        <div>
          {scenario && (
            <p className="my-3"><strong>{t(`scenarios.${scenario.id}`)}.</strong> {t(`scenarios.${scenario.id}Story`)}</p>
          )}
          {roleCount !== players.length + middle && (
            <p className="woodcut-ask">
              {t(middle > 0 ? 'lobby.deckErrorMiddle' : 'lobby.deckMismatch', { players: players.length, roles: roleCount })}
            </p>
          )}
          <DeckVerdict deck={deck} settings={room.settings} />
          {isHost && (
            <>
              <Scenarios chosen={scenario} />
              <fieldset className="woodcut-choices">
                <legend>{t('lobby.presetLabel')}</legend>
                <button
                  type="button"
                  className="col-span-full"
                  aria-pressed={Boolean(room.settings?.autoDeck)}
                  onClick={() => {
                    haptics.selection();
                    updateSettings({ autoDeck: !room.settings?.autoDeck });
                  }}
                >
                  <strong>{t('deckBalance.follow')}</strong>
                  <span>{t('deckBalance.followHint')}</span>
                </button>
                {DEFAULT_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isPreset(preset)}
                    onClick={() => {
                      haptics.selection();
                      updateDeck(preset.deck);
                    }}
                  >
                    {t(`lobby.presets.${preset.id}`, { count: preset.minPlayers })}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    // For the people in the room, or for the planned size while they are still arriving
                    updateDeck(surpriseDeck(players.length >= 4 ? players.length + middle : Math.max(4, roleCount), room.settings?.mode));
                  }}
                >
                  {t('deckBalance.surprise')}
                </button>
              </fieldset>
              <div className="woodcut-recut"><SavedDecks /></div>
            </>
          )}
        </div>
        <ul className="woodcut-register">
          {Object.values(ROLES).filter(role => isHost || countOf(role.id) > 0).map(role => {
            const name = t(`roles.${role.id}.name`);
            const count = countOf(role.id);
            return (
              <li key={role.id} className="woodcut-line">
                <span className="min-w-0">
                  <span className="block break-words">{name}</span>
                  <span className="font-normal"><Faction team={role.team} /></span>
                </span>
                <span className="ml-auto" />
                {isHost && (
                  <button type="button" className="woodcut-icon" aria-label={t('lobby.removeRole', { role: name })} disabled={count === 0} onClick={() => change(role.id, -1)}>
                    <Minus className="w-6 h-6" strokeWidth={4} />
                  </button>
                )}
                <span role="status" className="woodcut-count">{count}</span>
                {isHost && (
                  <button type="button" className="woodcut-icon" aria-label={t('lobby.addRole', { role: name })} onClick={() => change(role.id, 1)}>
                    <Plus className="w-6 h-6" strokeWidth={4} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Sheet>
  );
}
