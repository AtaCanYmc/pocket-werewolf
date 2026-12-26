import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import RiddleOfTheDay from '@/components/home/RiddleOfTheDay';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { riddleOf, riddleTries } from '@/utils/riddle';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const { people, wolf } = riddleOf('2026-12-31');
const [first, second] = people.map((_, i) => i).filter(i => i !== wolf);
const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());

const open = () => render(<LanguageProvider><RiddleOfTheDay onClose={() => {}} /></LanguageProvider>);
const line = (person: number) => within(screen.getByRole('group')).getAllByRole('button')[person];
const accuse = (person: number) => {
  fireEvent.click(line(person));
  fireEvent.click(screen.getByRole('button', { name: `${people[person].name} is the wolf` }));
};

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  riddleTries.set({ date: '', accused: [] });
  vi.mocked(useGame).mockReturnValue({ error: null } as ReturnType<typeof useGame>);
  vi.useFakeTimers({ now: new Date(2026, 11, 31, 12), toFake: ['Date'] });
  vi.stubGlobal('navigator', { clipboard: { writeText } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('clears whoever was wrongly accused, and tells who lied only at the end', async () => {
  open();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Choose someone' }).disabled).toBe(true);
  accuse(first);
  expect(screen.getByRole('status').textContent).toBe(`${people[first].name} is telling the truth. Think again.`);
  expect(line(first).hasAttribute('disabled')).toBe(true);
  expect(screen.getAllByText('Tells the truth')).toHaveLength(1);
  expect(screen.queryByText('Is lying')).toBeNull();

  accuse(second);
  accuse(wolf);
  expect(screen.getByRole('status').textContent).toContain(`${people[wolf].name} is the wolf! Wolf found on try 3.`);
  expect(line(wolf).textContent).toContain('Is lying');
  expect(screen.getAllByText('Tells the truth')).toHaveLength(5);

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Share the result' })); });
  const shared = writeText.mock.calls[0][0];
  expect(shared).toBe('Riddle of the day, December 31\n❌❌🐺 Wolf found on try 3.\nhttp://localhost:3000/?riddle');
  for (const { name } of people) expect(shared).not.toContain(name);
});

it('remembers the tries of today, and starts anew tomorrow', () => {
  riddleTries.set({ date: '2026-12-31', accused: [first, wolf] });
  const { unmount } = open();
  expect(screen.getByRole('status').textContent).toContain('on try 2');
  unmount();
  vi.setSystemTime(new Date(2027, 0, 1, 12));
  open();
  expect(screen.getByRole('status').textContent).toBe('');
});
