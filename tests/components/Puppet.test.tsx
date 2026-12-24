import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ComponentProps } from 'react';
import { ROLES } from '@/config/roles';
import Puppet from '@/stage/Puppet';
import { COATS, DYES, HEADWEAR, puppetLook } from '@/stage/puppetParts';
import { Player } from '@/types/game';
import { AVATARS } from '@/utils/session';

const drawing = (props: ComponentProps<typeof Puppet>) => render(<Puppet {...props} />).container.innerHTML;
const ada = { id: '0b6f1c1e-0000-4000-8000-000000000001', avatar: '🦇', isAlive: true };

describe('Puppet', () => {
  it('has a headwear for every avatar a profile can hold', () => {
    expect(new Set(HEADWEAR).size).toBe(AVATARS.length);
    AVATARS.forEach((avatar, i) => expect(puppetLook(ada.id, avatar).headwear).toBe(HEADWEAR[i]));
  });

  it('looks the same on every phone, whatever the role', () => {
    const looks = Object.values(ROLES).map(({ id: role, team }) => {
      const player = { id: ada.id, avatar: ada.avatar, is_alive: true, role, team } as Player;
      return drawing({ id: player.id, avatar: player.avatar, isAlive: player.is_alive });
    });
    expect(new Set(looks).size).toBe(1);
  });

  it('refuses a whole player, who may carry a role', () => {
    const player = { id: ada.id, avatar: ada.avatar } as Player;
    // @ts-expect-error A puppet gets public facts one by one
    const props: ComponentProps<typeof Puppet> = { ...ada, player };
    expect(drawing(props)).toBe(drawing(ada));
  });

  it('tells people with the same avatar apart', () => {
    const looks = Array.from({ length: 16 }, (_, i) => puppetLook(`player-${i}`, '🤖'));
    expect(new Set(looks.map(l => l.headwear + l.coat + l.dye)).size).toBeGreaterThanOrEqual(15);
    expect(new Set(looks.map(l => l.coat)).size).toBe(COATS.length);
    expect(new Set(looks.map(l => l.dye)).size).toBeGreaterThanOrEqual(DYES.length - 2);
  });

  it('draws unknown avatars, and the dead lying down', () => {
    expect(drawing({ ...ada, avatar: 'from-the-future' })).toContain('<path');
    expect(drawing({ ...ada, isAlive: false })).toContain('data-fallen');
  });
});
