import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import DreamMathMinigame from '@/components/game/DreamMathMinigame';
import { LanguageProvider } from '@/context/LanguageContext';

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const answer = () => {
  const { unmount } = render(<LanguageProvider><DreamMathMinigame sleepers={[]} /></LanguageProvider>);
  const before = vi.getTimerCount();
  fireEvent.click(screen.getAllByRole('button')[0]);
  return { unmount, before };
};

it('marks an answer for a moment and then asks the next sum', () => {
  answer();
  expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
  act(() => vi.advanceTimersByTime(450));
  expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
});

it('leaves no timer behind when the night ends', () => {
  const { unmount, before } = answer();
  expect(vi.getTimerCount()).toBe(before + 1);
  unmount();
  expect(vi.getTimerCount()).toBeLessThanOrEqual(before);
});
