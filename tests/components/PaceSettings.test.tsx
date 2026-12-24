import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PaceSettings from '@/components/lobby/PaceSettings';
import { PACES } from '@/config/pace';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { RoomSettings } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const updateSettings = vi.fn();
function show(settings: RoomSettings, isHost = true) {
  vi.mocked(useGame).mockReturnValue({ room: { id: 'r', settings }, isHost, updateSettings } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><PaceSettings /></LanguageProvider>);
}

describe('the pace of the game', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    updateSettings.mockClear();
  });

  it('lets the host set the time of one phase', () => {
    show(PACES.normal);
    expect(screen.getByRole('button', { name: /^Normal/ })).toHaveAttribute('aria-pressed', 'true');
    const day = screen.getByRole('combobox', { name: 'Day' });
    expect(day).toHaveDisplayValue('3 minutes');
    fireEvent.change(day, { target: { value: '600' } });
    expect(updateSettings).toHaveBeenCalledWith({ dayDuration: 600 });
  });

  it('shows guests times that no preset has, also unusual ones', () => {
    show({ ...PACES.normal, nightDuration: 77 }, false);
    expect(screen.queryByRole('button', { pressed: true })).toBeNull();
    const night = screen.getByRole('combobox', { name: 'Night' });
    expect(night).toHaveDisplayValue('77 seconds');
    expect(night).toBeDisabled();
  });

  it('shows guests only the preset when there is one', () => {
    show(PACES.off, false);
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
