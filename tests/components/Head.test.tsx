import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ComponentProps } from 'react';
import { ROLES } from '@/config/roles';
import Head from '@/woodcut/Head';
import { CUTS, FACES, HEADWEAR, headLook } from '@/woodcut/headParts';
import { Player } from '@/types/game';
import { AVATARS } from '@/utils/session';

// React numbers the pattern of each drawing on the page
const drawing = (props: ComponentProps<typeof Head>) => {
  const { innerHTML } = render(<Head {...props} />).container;
  const patternId = /<pattern id="([^"]+)"/.exec(innerHTML)![1];
  return innerHTML.replaceAll(patternId, 'pattern');
};
const ada = { id: '0b6f1c1e-0000-4000-8000-000000000001', avatar: '🦇', isAlive: true };

describe('Head', () => {
  it('has a headwear for every avatar a profile can hold', () => {
    expect(new Set(HEADWEAR).size).toBe(AVATARS.length);
    AVATARS.forEach((avatar, i) => expect(headLook(ada.id, avatar).headwear).toBe(HEADWEAR[i]));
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
    // @ts-expect-error A head gets public facts one by one
    const props: ComponentProps<typeof Head> = { ...ada, player };
    expect(drawing(props)).toBe(drawing(ada));
  });

  it('tells people with the same avatar apart', () => {
    const looks = Array.from({ length: 16 }, (_, i) => headLook(`player-${i}`, '🤖'));
    expect(new Set(looks.map(l => l.headwear + l.cut + JSON.stringify(l.face))).size).toBeGreaterThanOrEqual(15);
    expect(new Set(looks.map(l => l.cut)).size).toBe(CUTS.length);
    expect(new Set(looks.map(l => l.face)).size).toBe(FACES.length);
  });

  it('draws unknown avatars, and crosses out the dead', () => {
    expect(drawing({ ...ada, avatar: 'from-the-future' })).toContain('<path');
    expect(drawing({ ...ada, isAlive: false })).toContain('data-dead');
  });
});
