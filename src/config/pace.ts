import { RoomSettings } from '@/types/game';

export type PaceId = 'quick' | 'normal' | 'relaxed' | 'off';
type Durations = Required<Pick<RoomSettings, 'nightDuration' | 'dayDuration' | 'votingDuration'>>;

/** Phase lengths in seconds; 0 means no limit. The Hunter's shot uses votingDuration. */
export const PACES: Record<PaceId, Durations> = {
  quick: { nightDuration: 45, dayDuration: 90, votingDuration: 45 },
  normal: { nightDuration: 60, dayDuration: 180, votingDuration: 60 },
  relaxed: { nightDuration: 120, dayDuration: 300, votingDuration: 120 },
  off: { nightDuration: 0, dayDuration: 0, votingDuration: 0 }
};

export const PACE_IDS = Object.keys(PACES) as PaceId[];

/** What the host can choose for each phase, in seconds. */
export const TIME_CHOICES: { setting: keyof Durations; label: string; seconds: number[] }[] = [
  { setting: 'nightDuration', label: 'lobby.paceNight', seconds: [30, 45, 60, 90, 120, 180, 0] },
  { setting: 'dayDuration', label: 'lobby.paceDay', seconds: [60, 90, 120, 180, 240, 300, 420, 600, 0] },
  { setting: 'votingDuration', label: 'lobby.paceVoting', seconds: [30, 45, 60, 90, 120, 180, 0] }
];

/** The preset these settings match, if any. */
export const paceOf = (settings: RoomSettings = {}): PaceId | undefined =>
  PACE_IDS.find(id => (Object.keys(PACES[id]) as (keyof Durations)[])
    .every(key => settings[key] === PACES[id][key]));
