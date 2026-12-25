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

it('hides a removed player from older answers, unless the database refuses', async () => {
  const players = [{ id: 'ada' }, { id: 'bora' }];
  let answer = () => {};
  const removing = roomEdits.remove('bora', () => new Promise(resolve => { answer = resolve; }));
  expect(roomEdits.watch()()).toBe(true);
  expect(roomEdits.withoutRemoved(players)).toEqual([{ id: 'ada' }]);
  await vi.waitFor(() => { answer(); expect(roomEdits.watch()()).toBe(false); });
  await removing;
  expect(roomEdits.withoutRemoved(players)).toEqual([{ id: 'ada' }]);

  await expect(roomEdits.remove('ada', async () => { throw new Error('offline'); })).rejects.toThrow('offline');
  expect(roomEdits.withoutRemoved(players)).toEqual([{ id: 'ada' }]);
});
