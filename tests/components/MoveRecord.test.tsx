import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MoveRecord from '@/components/modals/MoveRecord';
import { LanguageProvider } from '@/context/LanguageContext';
import { callRpc } from '@/lib/supabase';
import { PlayerStats, playerStats } from '@/utils/playerStats';

vi.mock('@/lib/supabase', () => ({ callRpc: vi.fn() }));

const record = (played: number, gameIds: string[]): PlayerStats => ({
  gameIds, played, won: 1, survived: 0, streak: 0, bestStreak: 1, moments: 0, roles: { Seer: { played, won: 1 } }, newBadges: []
});
const show = () => render(<LanguageProvider><MoveRecord /></LanguageProvider>);
const enter = (code: string) => {
  fireEvent.change(screen.getByLabelText('Code from the other device'), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: 'Bring my record here' }));
};

describe('taking the record to another device', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    vi.mocked(callRpc).mockReset();
    playerStats.replace(record(0, []));
  });

  it('shows a code for the record of this device', async () => {
    playerStats.replace(record(4, ['a']));
    vi.mocked(callRpc).mockResolvedValue('ABCD2345');
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Get a code' }));
    expect((await screen.findByRole('status')).textContent).toBe('ABCD 2345');
    expect(callRpc).toHaveBeenCalledWith('offer_record', { p_record: expect.objectContaining({ played: 4 }) });
  });

  it('brings a record here, however the code is typed', async () => {
    vi.mocked(callRpc).mockResolvedValue(record(7, ['x']));
    show();
    expect(screen.queryByRole('button', { name: 'Get a code' })).toBeNull(); // Nothing to take along yet
    enter('abcd 2345');
    expect(await screen.findByText('Your record is now on this device.')).toBeTruthy();
    expect(callRpc).toHaveBeenCalledWith('take_record', { p_code: 'ABCD2345' });
    expect(localStorage.getItem('PW_STATS')).toContain('"played":7');
  });

  it('asks before it replaces games, and says when a code is unknown', async () => {
    playerStats.replace(record(4, ['a']));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    vi.mocked(callRpc).mockResolvedValueOnce(record(7, ['x'])).mockResolvedValueOnce(null);
    show();
    enter('ABCD2345');
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    expect(localStorage.getItem('PW_STATS')).toContain('"played":4');
    await vi.waitFor(() => expect((screen.getByRole('button', { name: 'Bring my record here' }) as HTMLButtonElement).disabled).toBe(false));
    enter('ZZZZ2345');
    expect((await screen.findByRole('alert')).textContent).toMatch(/No record under this code/);
  });
});
