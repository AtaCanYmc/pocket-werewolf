import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ShareModal from '@/components/modals/ShareModal';
import { LanguageProvider } from '@/context/LanguageContext';
import type { Room } from '@/types/game';

let mockRoom: Room;

vi.mock('@/context/GameContext', () => ({
  useGame: () => ({
    room: mockRoom,
    isHost: true
  })
}));

beforeEach(() => {
  localStorage.setItem('pw_language', 'en');
  mockRoom = {
    id: 'r1',
    code: 'WOLF',
    host_session_id: 's1',
    status: 'lobby',
    round: 1,
    deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 2 }],
    settings: {},
    winner: null
  };
});

describe('ShareModal AI invite prompt', () => {
  it('hides the AI invite button when allowAi is off', () => {
    render(
      <LanguageProvider>
        <ShareModal onClose={vi.fn()} />
      </LanguageProvider>
    );
    expect(screen.queryByRole('button', { name: /Copy AI invite prompt/i })).not.toBeInTheDocument();
  });

  it('copies a ready-to-paste AI invite prompt with room code and joinUrl when allowAi is on', async () => {
    mockRoom = { ...mockRoom, settings: { allowAi: true } };
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    render(
      <LanguageProvider>
        <ShareModal onClose={vi.fn()} />
      </LanguageProvider>
    );
    const button = screen.getByRole('button', { name: /Copy AI invite prompt/i });
    fireEvent.click(button);

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('WOLF');
    expect(writeText.mock.calls[0][0]).toContain('/?code=WOLF');
    expect(writeText.mock.calls[0][0]).toContain('ready: true');
    expect(await screen.findByRole('button', { name: /AI prompt copied!/i })).toBeInTheDocument();
  });

  it('uses execCommand fallback when clipboard is unavailable and only marks copied on success', async () => {
    mockRoom = { ...mockRoom, settings: { allowAi: true } };
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const execCommand = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    document.execCommand = execCommand;

    render(
      <LanguageProvider>
        <ShareModal onClose={vi.fn()} />
      </LanguageProvider>
    );
    const button = screen.getByRole('button', { name: /Copy AI invite prompt/i });

    fireEvent.click(button);
    await waitFor(() => expect(execCommand).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('button', { name: /AI prompt copied!/i })).not.toBeInTheDocument();

    fireEvent.click(button);
    expect(await screen.findByRole('button', { name: /AI prompt copied!/i })).toBeInTheDocument();
  });
});
