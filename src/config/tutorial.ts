import { PACES } from '@/config/pace';
import { NightAction, Player, RoleDeckItem, Room, RoomSettings, Vote } from '@/types/game';

/** The practice game: few roles, bots in every other seat, and no time limits, so there is time to read. */
export const PRACTICE_DECK: RoleDeckItem[] = [
  { role: 'Werewolf', count: 1 },
  { role: 'Seer', count: 1 },
  { role: 'Doctor', count: 1 },
  { role: 'Villager', count: 3 }
];
export const PRACTICE_BOTS = PRACTICE_DECK.reduce((sum, item) => sum + item.count, 0) - 1;
export const PRACTICE_SETTINGS: RoomSettings = { tutorial: true, botLevel: 'easy', ...PACES.off };

export interface TutorialStep {
  /** Key under tutorial.steps */
  tip: string;
  /** Translation key of the button that moves the game on, once there is nothing left to do first */
  next?: string;
}

interface TutorialState {
  room: Room;
  me: Player;
  nightActions: NightAction[];
  votes: Vote[];
}

const NIGHT_ROLES = ['Werewolf', 'Seer', 'Doctor'];

/** What to tell a new player at this point of the game. */
export function tutorialStep({ room, me, nightActions, votes }: TutorialState): TutorialStep | null {
  switch (room.status) {
    case 'role_reveal':
      return { tip: 'roleReveal', next: 'roleReveal.startNightBtn' };
    case 'night': {
      const next = 'night.advanceDawnBtn';
      if (!me.is_alive) return { tip: 'nightDead', next };
      if (!me.role || !NIGHT_ROLES.includes(me.role)) return { tip: 'nightAsleep', next };
      const hasActed = nightActions.some(a => a.actor_id === me.id && a.round === room.round);
      return hasActed ? { tip: `nightDone${me.role}`, next } : { tip: `night${me.role}` };
    }
    case 'dawn':
      return { tip: 'dawn', next: 'dawn.advanceDayBtn' };
    case 'day':
      return {
        tip: !me.is_alive ? 'dayDead' : me.team === 'evil' ? 'dayWolf' : 'day',
        next: 'day.advanceVotingBtn'
      };
    case 'voting': {
      const next = 'voting.resolveVotingBtn';
      if (!me.is_alive) return { tip: 'votingDead', next };
      if (votes.some(v => v.voter_id === me.id && v.round === room.round)) return { tip: 'votingDone', next };
      return { tip: me.team === 'evil' ? 'votingWolf' : 'voting' };
    }
    case 'ended':
      return { tip: 'ended', next: 'gameOver.playAgainBtn' };
    default:
      return null;
  }
}
