import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ServerNotice from '@/components/home/ServerNotice';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { checkServer, ServerProblem } from '@/lib/serverCheck';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/lib/serverCheck', () => ({ checkServer: vi.fn() }));

const openSettings = vi.fn();
async function show(problem: ServerProblem | null, isInvited = false) {
  vi.mocked(useGame).mockReturnValue({ credentials: { url: 'https://abcd.supabase.co', key: 'k', isConfigured: true } } as ReturnType<typeof useGame>);
  vi.mocked(checkServer).mockResolvedValue({ problem, latencyMs: 1, fixUrl: problem ? 'https://supabase.com/dashboard/project/abcd/sql/new' : undefined });
  await act(async () => { render(<LanguageProvider><ServerNotice isInvited={isInvited} onOpenSettings={openSettings} /></LanguageProvider>); });
}

describe('ServerNotice', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));
  afterEach(() => localStorage.clear());

  it('tells the host about an old database and where to update it', async () => {
    await show('oldDatabase');
    expect(screen.getByRole('status')).toHaveTextContent('older than this app');
    expect(screen.getByRole('link')).toHaveAttribute('href', expect.stringContaining('/sql/new'));
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(openSettings).toHaveBeenCalled();
  });

  it('tells everyone when the server has used up its plan', async () => {
    await show('quotaUsed');
    expect(screen.getByRole('status')).toHaveTextContent('try again later');
  });

  it('asks a guest to pass it on', async () => {
    await show('oldDatabase', true);
    expect(screen.getByRole('status')).toHaveTextContent('Tell whoever invited you.');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([null, 'unreachable', 'unknown'] as const)('stays silent for %s', async (problem) => {
    await show(problem);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
