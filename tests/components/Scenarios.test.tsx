import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import DeckSheet from '@/components/lobby/DeckSheet';
import { HOUSE_RULES } from '@/config/houseRules';
import { SCENARIOS, scenarioOf } from '@/config/scenarios';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { needsMoreNights } from '@/utils/deckBalance';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const winter = SCENARIOS.find(s => s.id === 'winter')!;

function show(game: object) {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', deck: [], settings: {} }, players: [], isHost: true, ...game
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><DeckSheet onClose={vi.fn()} /></LanguageProvider>);
}

it('sets the deck and every rule, so that none of the last game stays', async () => {
  const updateDeck = vi.fn();
  const updateSettings = vi.fn();
  show({ updateDeck, updateSettings });
  await userEvent.click(screen.getByRole('button', { name: 'Ready-made evenings' }));
  await userEvent.click(screen.getByRole('button', { name: /^A Hard Winter \(9\)/ }));
  expect(updateDeck).toHaveBeenCalledWith(winter.deck);
  const rules = updateSettings.mock.calls[0][0];
  expect(Object.keys(rules).sort()).toEqual([...HOUSE_RULES.map(rule => rule.key), 'mode'].sort());
  expect(rules).toMatchObject({ mode: 'classic', nightEvents: true, runoffVote: false, revealRoleOnDeath: true });
});

it('tells the story to everyone, until the rules are changed', () => {
  show({ room: { id: 'r', deck: winter.deck, settings: winter.rules }, isHost: false });
  expect(screen.getByText('A Hard Winter.')).toBeInTheDocument();
  expect(scenarioOf(winter.deck, { ...winter.rules, runoffVote: true })).toBeUndefined();
});

it('has only decks that can start', () => {
  expect(SCENARIOS.filter(({ deck, rules }) => needsMoreNights(deck, rules.mode))).toEqual([]);
});
