import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MatchSummary from '@/components/game/MatchSummary';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const players = ['Ada', 'Bob', 'Cem'].map((name, i) => ({ id: String(i), name }));

function renderSummary(nightActions: object[], logs: object[]) {
  vi.mocked(useGame).mockReturnValue({ players, nightActions, logs } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><MatchSummary /></LanguageProvider>);
}

describe('MatchSummary', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('shows a pack as one attack, leaves out passes and chat, and orders the rounds', () => {
    renderSummary([
      { round: 3, actor_id: '0', action_type: 'seer_inspect', target_id: null },
      { round: 2, actor_id: '2', action_type: 'doctor_heal', target_id: '0' },
      { round: 1, actor_id: '0', action_type: 'werewolf_kill', target_id: '2' },
      { round: 1, actor_id: '1', action_type: 'werewolf_kill', target_id: '2' }
    ], [
      { id: 'a', round: 1, type: 'night_result', message: '', event: { key: 'killedAtNight', player: 'Cem' } },
      { id: 'b', round: 1, type: 'chat', message: 'hello' }
    ]);
    expect(screen.getByText('🐺 Ada, Bob hunted Cem')).toBeTruthy();
    expect(screen.getByText(/Cem was killed during the night/)).toBeTruthy();
    expect(screen.queryByText('hello')).toBeNull();
    expect(screen.queryByText(/Ada looked/)).toBeNull();
    expect(screen.getByText('💉 Cem protected Ada')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent)).toEqual(['Round 1', 'Round 2']);
  });

  it('shows nothing for a game without events', () => {
    expect(renderSummary([], []).container.textContent).toBe('');
  });
});
