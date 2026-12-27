import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ServerQuestion from '@/components/common/ServerQuestion';
import { LanguageProvider } from '@/context/LanguageContext';

const LINK = '/?sb_url=https://other.example&sb_key=k&code=WOLF';
const open = (address: string) => {
  window.history.replaceState({}, '', address);
  render(<LanguageProvider><ServerQuestion>The game</ServerQuestion></LanguageProvider>);
};
const server = () => [localStorage.getItem('PW_SUPABASE_URL'), localStorage.getItem('PW_SUPABASE_KEY')];

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://mine.example');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'mine');
  localStorage.clear();
  localStorage.setItem('PW_LANGUAGE', 'en');
});

it('names the server and changes nothing before the player answers', () => {
  open(LINK);
  expect(screen.getByText('other.example')).toBeInTheDocument();
  expect(screen.queryByText('The game')).toBeNull();
  expect(server()).toEqual([null, null]);
});

it('goes on without the server and its room when the player refuses', () => {
  open(LINK);
  fireEvent.click(screen.getByRole('button', { name: 'Stay on my server' }));
  expect(screen.getByText('The game')).toBeInTheDocument();
  expect(server()).toEqual([null, null]);
  expect(window.location.search).toBe('');
});

it('connects to the server and keeps the invitation when the player agrees', () => {
  open(LINK);
  fireEvent.click(screen.getByRole('button', { name: 'Use this server' }));
  expect(server()).toEqual(['https://other.example', 'k']);
  expect(window.location.search).toBe('?code=WOLF');
});

it.each([
  ['the server in use', '/?sb_url=https://mine.example&sb_key=mine&code=WOLF'],
  ['no key', '/?sb_url=https://other.example&code=WOLF'],
  ['an address that is none', '/?sb_url=nowhere&sb_key=k&code=WOLF'],
  ['a script', '/?sb_url=javascript:alert(1)&sb_key=k&code=WOLF']
])('does not ask about %s', (_, address) => {
  open(address);
  expect(screen.getByText('The game')).toBeInTheDocument();
  expect(server()).toEqual([null, null]);
  expect(window.location.search).toBe('?code=WOLF');
});
