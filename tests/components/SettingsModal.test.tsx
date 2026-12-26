import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import SettingsModal from '@/components/modals/SettingsModal';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { checkServer } from '@/lib/serverCheck';
import { getSupabaseCredentials, saveSupabaseCredentials } from '@/lib/supabase';
import { sound } from '@/utils/audio';
import { copySchema } from '@/utils/copySchema';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/utils/copySchema', () => ({ copySchema: vi.fn() }));
vi.mock('@/lib/serverCheck', async original => ({ ...await original<object>(), checkServer: vi.fn() }));
vi.mock('@/lib/supabase', async original => ({
  ...await original<object>(), getSupabaseCredentials: vi.fn(), saveSupabaseCredentials: vi.fn()
}));

const writeText = vi.fn();
const URL_FIELD = 'Supabase Project URL';
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function open({ soundEnabled = true, url = '', key = '' } = {}) {
  vi.mocked(useGame).mockReturnValue({ soundEnabled, toggleSound: vi.fn(), room: null } as unknown as ReturnType<typeof useGame>);
  vi.mocked(getSupabaseCredentials).mockReturnValue({ url, key, isConfigured: Boolean(url) } as ReturnType<typeof getSupabaseCredentials>);
  render(<LanguageProvider><SettingsModal onClose={vi.fn()} /></LanguageProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem('PW_LANGUAGE', 'en');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

it('changes the language of the page', async () => {
  open();
  press('Deutsch');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Deutsch' })).toHaveAttribute('aria-pressed', 'true'));
  expect(localStorage.getItem('PW_LANGUAGE')).toBe('de');
});

it('plays the sounds to listen to, unless the sound is off', () => {
  const play = vi.spyOn(sound, 'play').mockImplementation(() => undefined as never);
  open();
  press('Nightfall');
  expect(play).toHaveBeenCalledWith('night');
  cleanup();
  open({ soundEnabled: false });
  expect(screen.queryByRole('button', { name: 'Nightfall' })).toBeNull();
});

describe('a server of one\'s own', () => {
  it('is out of the way while the game has a server', () => {
    open({ url: 'https://abc.supabase.co', key: 'k' });
    expect(screen.getByText('Your own server').closest('details')).not.toHaveAttribute('open');
    expect(screen.getByRole('link', { name: 'Open SQL Editor', hidden: true })).toHaveAttribute('href', 'https://supabase.com/dashboard/project/abc/sql/new');
  });

  it('is saved without the spaces around a pasted address', () => {
    open();
    expect(screen.queryByRole('button', { name: 'Copy Setup Link' })).toBeNull();
    type(URL_FIELD, ' https://abc.supabase.co ');
    type('Publishable Key', ' key ');
    press('Save and Reload');
    expect(saveSupabaseCredentials).toHaveBeenCalledExactlyOnceWith('https://abc.supabase.co', 'key');
  });

  it('can be tested, and says what is wrong and where to fix it', async () => {
    vi.mocked(checkServer).mockResolvedValueOnce({ problem: 'unknown', detail: 'Teapot', latencyMs: 5, fixUrl: 'https://supabase.com/dashboard/x' });
    open();
    type(URL_FIELD, 'https://abc.supabase.co');
    press('Test Connection');
    expect(screen.getByRole('button', { name: 'Testing...' })).toBeDisabled();
    expect(await screen.findByRole('status')).toHaveTextContent('Teapot');
    expect(screen.getByRole('link', { name: 'Fix it in the Supabase dashboard' })).toHaveAttribute('href', 'https://supabase.com/dashboard/x');

    // The answer was about the old address
    type(URL_FIELD, 'https://abcd.supabase.co');
    expect(screen.queryByRole('status')).toBeNull();
    vi.mocked(checkServer).mockResolvedValueOnce({ problem: null, latencyMs: 42 });
    press('Test Connection');
    expect(await screen.findByRole('status')).toHaveTextContent('Connected (42 ms)');
    expect(checkServer).toHaveBeenLastCalledWith('https://abcd.supabase.co', '');
  });

  it('copies the link and the schema, and claims nothing when the browser refuses', async () => {
    open({ url: 'https://abc.supabase.co', key: 'k' });
    const copy = (name: string) => fireEvent.click(screen.getByRole('button', { name, hidden: true }));
    copy('Copy Setup Link');
    expect(await screen.findByText('Setup Link Copied!')).toBeInTheDocument();
    expect(new URL(writeText.mock.calls[0][0]).searchParams.get('sb_url')).toBe('https://abc.supabase.co');
    copy('Copy SQL Schema');
    expect(await screen.findByText('SQL Copied!')).toBeInTheDocument();

    writeText.mockRejectedValueOnce(new Error('denied'));
    copy('Copy Setup Link');
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Setup Link Copied!')).toBeNull();
    expect(copySchema).toHaveBeenCalledOnce();
  });
});
