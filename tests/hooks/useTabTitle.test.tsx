import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { LanguageProvider } from '@/context/LanguageContext';
import { useTabTitle } from '@/hooks/useTabTitle';
import { Room } from '@/types/game';

it('names the phase in the tab, and gives the title back after the game', () => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  document.title = 'Pocket Werewolf: play online';
  const { rerender } = renderHook(({ room }: { room: Room | null }) => useTabTitle(room), {
    initialProps: { room: { status: 'day', round: 2 } as Room | null },
    wrapper: LanguageProvider
  });
  expect(document.title).toBe('Day 2: the village talks · Pocket Werewolf');
  rerender({ room: { status: 'voting', round: 2 } as Room });
  expect(document.title).toBe('Day 2: the village votes · Pocket Werewolf');
  rerender({ room: null });
  expect(document.title).toBe('Pocket Werewolf: play online');
});
