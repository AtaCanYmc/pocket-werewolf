import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/components/Home';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: () => Promise.resolve(false) }));

const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/22F76 Instagram 400.0.0.29.70';
const onOpenPwaGuide = vi.fn();

function openMenu(address: string, agent?: string) {
  if (agent) vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
  window.history.replaceState({}, '', address);
  return render(<LanguageProvider><Home onOpenSettings={() => {}} onOpenGuide={() => {}} onOpenPwaGuide={onOpenPwaGuide} /></LanguageProvider>);
}
const notice = () => screen.queryByText(/^You are inside Instagram/);

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  onOpenPwaGuide.mockClear();
  vi.mocked(useGame).mockReturnValue({
    profile: { name: 'Ada', avatar: '🐺' }, updateProfile: vi.fn(), joinRoom: vi.fn(),
    credentials: { isConfigured: true }, loading: false, error: null
  } as unknown as ReturnType<typeof useGame>);
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('the start page inside Instagram', () => {
  it('offers the browser without getting in the way of the game', () => {
    openMenu('/?utm_source=instagram', INSTAGRAM);
    expect(notice()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create room' })).toBeEnabled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Open in browser' }).getAttribute('href'))
      .toBe(`instagram://extbrowser/?url=${encodeURIComponent(`${window.location.origin}/?utm_source=instagram`)}`);
  });

  it('keeps the invitation, and shows the steps in case nothing opens', () => {
    openMenu('/?code=WOLF', INSTAGRAM);
    const link = screen.getByRole('link', { name: 'Open in browser' });
    expect(decodeURIComponent(link.getAttribute('href')!)).toContain('/?code=WOLF');
    link.addEventListener('click', event => event.preventDefault()); // jsdom cannot leave the page
    fireEvent.click(link);
    expect(screen.getByRole('dialog', { name: 'Open in browser' })).toHaveTextContent('Tap the three dots');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Enter room' })).toBeTruthy();
  });

  it('copies the same address', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    openMenu('/?code=WOLF&utm_source=ig', INSTAGRAM);
    fireEvent.click(screen.getByRole('link', { name: 'Open in browser' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Copied!')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?code=WOLF&utm_source=ig`);
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('does not ask again in this session after "Stay here"', () => {
    const { unmount } = openMenu('/', INSTAGRAM);
    fireEvent.click(screen.getByRole('button', { name: 'Stay here' }));
    expect(notice()).toBeNull();
    unmount();
    openMenu('/', INSTAGRAM);
    expect(notice()).toBeNull();
  });

  it('shows the way out in place of an install guide that cannot work there', () => {
    openMenu('/', INSTAGRAM);
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(onOpenPwaGuide).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Open in browser' })).toBeTruthy();
  });
});

it('says nothing in a browser', () => {
  openMenu('/?code=WOLF&utm_source=instagram');
  expect(screen.queryByRole('link', { name: 'Open in browser' })).toBeNull();
});
