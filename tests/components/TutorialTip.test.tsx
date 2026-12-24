import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TutorialTip from '@/components/game/TutorialTip';
import { tutorialStep } from '@/config/tutorial';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { translations } from '@/i18n/translations';
import { NightAction, Player, RoleId, Room, RoomStatus, Vote } from '@/types/game';

const texts = translations.en!.tutorial as unknown as { steps: Record<string, string> };

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  scrollTo.mockClear();
});

const state = (status: RoomStatus, role: RoleId = 'Villager', { alive = true, done = false } = {}) => ({
  room: { id: 'r', status, round: 2, settings: { tutorial: true } } as Room,
  me: { id: 'me', role, team: role === 'Werewolf' ? 'evil' : 'good', is_alive: alive } as Player,
  // Last round's action and vote must not count for this one
  nightActions: [{ actor_id: 'me', round: done ? 2 : 1 }] as NightAction[],
  votes: [{ voter_id: 'me', round: done ? 2 : 1 }] as Vote[]
});

describe('the steps', () => {
  it('ask for the player\'s own action first, and only then for the button', () => {
    for (const role of ['Werewolf', 'Seer', 'Doctor'] as const) {
      expect(tutorialStep(state('night', role))).toEqual({ tip: `night${role}` });
      expect(tutorialStep(state('night', role, { done: true }))).toMatchObject({ tip: `nightDone${role}`, next: expect.any(String) });
    }
    expect(tutorialStep(state('voting'))).toEqual({ tip: 'voting' });
    expect(tutorialStep(state('voting', 'Werewolf'))).toEqual({ tip: 'votingWolf' });
    expect(tutorialStep(state('voting', 'Seer', { done: true }))).toMatchObject({ tip: 'votingDone', next: expect.any(String) });
  });

  it('do not ask the dead or the sleeping for anything', () => {
    expect(tutorialStep(state('night'))).toMatchObject({ tip: 'nightAsleep', next: expect.any(String) });
    expect(tutorialStep(state('night', 'Seer', { alive: false }))).toMatchObject({ tip: 'nightDead', next: expect.any(String) });
    expect(tutorialStep(state('voting', 'Seer', { alive: false }))).toMatchObject({ tip: 'votingDead', next: expect.any(String) });
  });

  it('use every text there is, and no other', () => {
    const statuses: RoomStatus[] = ['lobby', 'role_reveal', 'night', 'hunter_shot', 'dawn', 'day', 'voting', 'ended'];
    const used = new Set(statuses.flatMap(status => (['Werewolf', 'Seer', 'Doctor', 'Villager'] as const).flatMap(role =>
      [{}, { done: true }, { alive: false }].map(options => tutorialStep(state(status, role, options))?.tip))));
    used.delete(undefined);
    expect([...used].sort()).toEqual(Object.keys(texts.steps).sort());
  });
});

describe('the tip', () => {
  const show = (game: object) => {
    vi.mocked(useGame).mockReturnValue(game as ReturnType<typeof useGame>);
    return render(<LanguageProvider><TutorialTip /></LanguageProvider>);
  };

  it('names the button on the screen, and can be closed', () => {
    show(state('dawn'));
    expect(screen.getByRole('status').textContent).toContain('Next: Start day discussion');
    expect(scrollTo).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Close the tips' }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('scrolls into view for a new phase, but not after an action', () => {
    const { rerender } = show(state('night', 'Seer'));
    const update = (game: object) => {
      vi.mocked(useGame).mockReturnValue(game as ReturnType<typeof useGame>);
      rerender(<LanguageProvider><TutorialTip /></LanguageProvider>);
    };
    update(state('night', 'Seer', { done: true }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    update(state('dawn', 'Seer'));
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('stays out of other games', () => {
    const game = state('dawn');
    show({ ...game, room: { ...game.room, settings: {} } });
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
