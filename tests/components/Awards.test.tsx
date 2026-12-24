import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Awards from '@/components/game/Awards';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

function show(settings = {}) {
  vi.mocked(useGame).mockReturnValue({
    room: { winner: 'good', settings },
    players: [{ id: 'a', name: 'Ada', team: 'good', is_alive: true }, { id: 'w', name: 'Wolf', team: 'evil', is_alive: false }],
    votes: [1, 2].map(round => ({ round, voter_id: 'a', target_id: 'w' })), nightActions: []
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><Awards /></LanguageProvider>);
}

describe('Awards', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('shows who earned which title and why', () => {
    show();
    expect(screen.getByRole('listitem')).toHaveTextContent('Sharp eyeAdaVoted for the wolves’ side 2 times.');
  });

  it('gives no titles for votes in a secret vote', () => {
    expect(show({ anonymousVoting: true }).container).toBeEmptyDOMElement();
  });
});
