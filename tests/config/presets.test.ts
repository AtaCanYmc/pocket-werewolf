import { expect, it } from 'vitest';
import { DEFAULT_PRESETS, ROLES } from '@/config/roles';

it.each(DEFAULT_PRESETS.map((preset) => [preset.id, preset] as const))(
  'deals %s one role per player, at most a third of them evil', (_, { minPlayers, deck }) => {
    const count = (items: typeof deck) => items.reduce((sum, item) => sum + item.count, 0);
    expect(count(deck)).toBe(minPlayers);
    expect(count(deck.filter((item) => ROLES[item.role].team === 'evil'))).toBeLessThanOrEqual(minPlayers / 3);
  });
