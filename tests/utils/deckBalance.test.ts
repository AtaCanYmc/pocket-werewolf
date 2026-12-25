import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESETS } from '@/config/roles';
import { RoleDeckItem } from '@/types/game';
import { judgeDeck, surpriseDeck, tableDeck } from '@/utils/deckBalance';

const sizeOf = (deck: RoleDeckItem[]) => deck.reduce((sum, item) => sum + item.count, 0);

describe('judgeDeck', () => {
  it('finds the ready-made decks balanced', () => {
    expect(DEFAULT_PRESETS.map(preset => judgeDeck(preset.deck))).toEqual(Array(4).fill('balanced'));
  });

  it('notices a deck that favors one side', () => {
    expect(judgeDeck([{ role: 'Werewolf', count: 3 }, { role: 'Villager', count: 4 }])).toBe('wolves');
    expect(judgeDeck([{ role: 'Werewolf', count: 1 }, { role: 'Seer', count: 2 }, { role: 'Villager', count: 7 }])).toBe('village');
  });

  it('knows that the first kill can already decide the game', () => {
    expect(judgeDeck([{ role: 'Werewolf', count: 2 }, { role: 'Seer', count: 3 }])).toBe('wolves');
  });

  it('judges One Night games by their own rules', () => {
    // One evil player among many is hard to find with a single vote
    const deck: RoleDeckItem[] = [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 9 }];
    expect(judgeDeck(deck, 'one_night')).toBe('wolves');
    // Two wolves of five win a classic game with the first kill, but not this one
    const small: RoleDeckItem[] = [{ role: 'Werewolf', count: 2 }, { role: 'Seer', count: 3 }];
    expect(judgeDeck(small, 'one_night')).not.toBe('wolves');
  });

  it('does not judge a One Night deck with a Serial Killer, as it cannot be played', () => {
    const deck: RoleDeckItem[] = [{ role: 'Werewolf', count: 1 }, { role: 'SerialKiller', count: 1 }, { role: 'Villager', count: 6 }];
    expect(judgeDeck(deck)).not.toBeNull();
    expect(judgeDeck(deck, 'one_night')).toBeNull();
  });

  it('says nothing about decks it was not measured with', () => {
    expect(judgeDeck([])).toBeNull();
    expect(judgeDeck([{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 2 }])).toBeNull();
    expect(judgeDeck([{ role: 'Villager', count: 6 }])).toBeNull();
    expect(judgeDeck([{ role: 'Werewolf', count: 4 }, { role: 'Villager', count: 11 }])).toBeNull();
    expect(judgeDeck([{ role: 'Werewolf', count: 4 }], 'one_night')).toBeNull();
    expect(judgeDeck([{ role: 'Werewolf', count: 3 }, { role: 'Seer', count: 2 }], 'one_night')).toBeNull();
  });
});

describe.each(['classic', 'one_night'] as const)('surpriseDeck: %s', (mode) => {
  it('fills every seat, always has a Werewolf and is balanced', () => {
    for (let size = 4; size <= 14; size++) {
      for (let run = 0; run < 20; run++) {
        const deck = surpriseDeck(size, mode);
        expect(sizeOf(deck)).toBe(size);
        expect(new Set(deck.map(item => item.role)).size).toBe(deck.length);
        expect(judgeDeck(deck, mode)).toBe('balanced');
        if (mode === 'one_night') expect(deck.map(item => item.role)).not.toContain('Jailer');
        if (mode === 'one_night' || size < 7) expect(deck.map(item => item.role)).not.toContain('SerialKiller');
      }
    }
  });

  it('still fills a very large room', () => {
    expect(sizeOf(surpriseDeck(30, mode))).toBe(30);
  });
});

describe.each(['classic', 'one_night'] as const)('tableDeck: %s', (mode) => {
  it('has a balanced deck of plain roles for every table, always the same one', () => {
    for (let size = 4; size <= 50; size++) {
      const deck = tableDeck(size, mode);
      expect(sizeOf(deck), `${size} players`).toBe(size);
      expect(deck.every(item => item.count > 0)).toBe(true);
      expect(deck.find(item => item.role === 'Werewolf')).toBeDefined();
      expect(tableDeck(size, mode)).toEqual(deck);
      if (size <= 14) expect(judgeDeck(deck, mode), `${size} players`).toBe('balanced');
    }
  });
});

it('uses the ready-made decks for a classic game', () => {
  for (const preset of DEFAULT_PRESETS) expect(tableDeck(preset.minPlayers)).toEqual(preset.deck);
});
