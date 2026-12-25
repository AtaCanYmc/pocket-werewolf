import { afterEach, describe, expect, it } from 'vitest';
import { RoleDeckItem, RoomSettings } from '@/types/game';
import { deckFromUrl, deckUrl, forgetDeckLink } from '@/utils/deckLink';

const open = (search: string) => window.history.replaceState({}, '', `/${search}`);
afterEach(() => open(''));

describe('the link to a deck', () => {
  const deck: RoleDeckItem[] = [{ role: 'Werewolf', count: 2 }, { role: 'Seer', count: 1 }, { role: 'Villager', count: 12 }];

  it('brings the deck and its name back', () => {
    open(new URL(deckUrl({ name: 'Cuma & Köy #1', deck })).search);
    expect(deckFromUrl()).toEqual({ name: 'Cuma & Köy #1', deck });
    open(new URL(deckUrl({ name: '', deck })).search);
    expect(deckFromUrl()).toEqual({ name: '', deck });
  });

  it('brings the rules back that differ from a usual game, and no others', () => {
    const rules: RoomSettings = { mode: 'one_night', runoffVote: true, revealRoleOnDeath: false };
    const url = deckUrl({ name: '', deck, rules: { ...rules, allowSelfProtect: true, nightEvents: false, votingDuration: 30, botLevel: 'hard' } });
    open(new URL(url).search);
    expect(deckFromUrl()).toEqual({ name: '', deck, rules });
    open('?deck=Werewolf.1&rules=runoff-__proto__-tutorial-<b>');
    expect(deckFromUrl()?.rules).toBeUndefined();
  });

  it.each([
    '', '?deck=', '?deck=Werewolf', '?deck=Werewolf.0', '?deck=Werewolf.-1', '?deck=Werewolf.1.5', '?deck=Werewolf.100', '?deck=Vampire.1-Werewolf.1',
    '?deck=constructor.1', '?deck=Werewolf.1-Werewolf.1', '?deck=Werewolf.1-', '?deck=Villager.41', '?deck=<b>.1'
  ])('ignores %s', search => {
    open(search);
    expect(deckFromUrl()).toBeNull();
  });

  it('cuts a long name', () => {
    open(`?deck=Werewolf.1&name=${'x'.repeat(500)}`);
    expect(deckFromUrl()?.name).toHaveLength(30);
  });

  it('leaves the rest of the address alone when it is forgotten', () => {
    open('?code=ABCD&deck=Werewolf.1&name=A');
    forgetDeckLink();
    expect(window.location.search).toBe('?code=ABCD');
  });
});
