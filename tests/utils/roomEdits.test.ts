import { expect, it, vi } from 'vitest';
import { roomEdits } from '@/utils/roomEdits';

it('saves in order, also after a failure, and knows which answers may be too old', async () => {
  const done: string[] = [];
  let finishFirst = () => {};
  const askedBefore = roomEdits.watch();
  expect(askedBefore()).toBe(false);

  const first = roomEdits.save(() => new Promise((_, reject) => {
    finishFirst = () => { done.push('first'); reject(new Error('offline')); };
  }));
  const second = roomEdits.save(async () => { done.push('second'); });
  const askedMeanwhile = roomEdits.watch();
  expect(askedBefore()).toBe(true);
  await vi.waitFor(() => { finishFirst(); expect(done).toContain('first'); });
  await expect(first).rejects.toThrow('offline');
  await second;

  expect(done).toEqual(['first', 'second']);
  expect(askedMeanwhile()).toBe(true);
  expect(roomEdits.watch()()).toBe(false);
});
