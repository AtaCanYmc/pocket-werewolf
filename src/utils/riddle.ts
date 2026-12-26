import { createLocalStore } from '@/utils/localStore';
import { AVATARS } from '@/utils/session';

/** What someone says about the wolf. People are numbers: their places in the riddle. */
export type Claim =
  | { kind: 'oneOf'; who: number; other: number }
  | { kind: 'innocent' | 'votedFor' | 'notVotedFor'; who: number }
  // Whether someone else voted for the same person as the wolf, and whether anyone voted for the wolf
  | { kind: 'voteShared' | 'voteAlone' | 'gotVotes' | 'gotNone' };

export interface Riddle {
  /** The day it belongs to, such as 2026-12-31 */
  date: string;
  /** Who voted for whom that day, and what each of them says afterwards */
  people: { name: string; avatar: string; vote: number; claim: Claim }[];
  wolf: number;
}

const SIZE = 6;
/** Short names that are read the same way in all four languages */
const NAMES = ['Ada', 'Bora', 'Cem', 'Deniz', 'Ela', 'Emil', 'Kaan', 'Lena', 'Luca', 'Maya', 'Mert', 'Nora', 'Oskar', 'Rosa', 'Selin', 'Theo', 'Vera', 'Yusuf'];
const KINDS: Claim['kind'][] = ['oneOf', 'innocent', 'votedFor', 'notVotedFor', 'voteShared', 'voteAlone', 'gotVotes', 'gotNone'];

/** Whether a claim is true if this person is the wolf. */
export function isTrue(claim: Claim, wolf: number, votes: number[]): boolean {
  switch (claim.kind) {
    case 'oneOf': return wolf === claim.who || wolf === claim.other;
    case 'innocent': return wolf !== claim.who;
    case 'votedFor': return votes[wolf] === claim.who;
    case 'notVotedFor': return votes[wolf] !== claim.who;
    case 'voteShared': return votes.filter(vote => vote === votes[wolf]).length > 1;
    case 'voteAlone': return votes.filter(vote => vote === votes[wolf]).length === 1;
    case 'gotVotes': return votes.includes(wolf);
    case 'gotNone': return !votes.includes(wolf);
  }
}

/** The sentences that speak against someone being the wolf: only the wolf lies, and the wolf always does. */
const objections = (claims: Claim[], votes: number[], suspect: number) =>
  claims.filter((claim, speaker) => isTrue(claim, suspect, votes) === (speaker === suspect)).length;

/** Everyone who could be the wolf. A fair riddle has one. */
export const suspectsOf = (claims: Claim[], votes: number[]): number[] =>
  claims.map((_, person) => person).filter(person => objections(claims, votes, person) === 0);

/** Random numbers that are the same on every phone for the same text. */
function dice(text: string) {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return (sides: number): number => {
    state = (state + 0x6D2B79F5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) % sides;
  };
}

const draw = <T,>(from: T[], count: number, roll: (sides: number) => number): T[] => {
  const rest = [...from];
  return Array.from({ length: count }, () => rest.splice(roll(rest.length), 1)[0]);
};

/** Someone else than this person */
const another = (person: number, roll: (sides: number) => number) => (person + 1 + roll(SIZE - 1)) % SIZE;

function makeClaim(speaker: number, roll: (sides: number) => number): Claim {
  const kind = KINDS[roll(KINDS.length)];
  if (kind === 'voteShared' || kind === 'voteAlone' || kind === 'gotVotes' || kind === 'gotNone') return { kind };
  if (kind === 'votedFor' || kind === 'notVotedFor') return { kind, who: roll(SIZE) };
  const who = another(speaker, roll);
  if (kind === 'innocent') return { kind, who };
  let other = another(speaker, roll);
  while (other === who) other = another(speaker, roll);
  return { kind, who: Math.min(who, other), other: Math.max(who, other) };
}

function isGood(claims: Claim[], votes: number[], wolf: number): boolean {
  const suspects = suspectsOf(claims, votes);
  if (suspects.length !== 1 || suspects[0] !== wolf) return false;
  // Nobody says what someone else has said, or speaks of votes that nobody got
  if (new Set(claims.map(claim => JSON.stringify(claim))).size < SIZE) return false;
  if (claims.some(claim => (claim.kind === 'votedFor' || claim.kind === 'notVotedFor') && !votes.includes(claim.who))) return false;
  if (new Set(claims.map(claim => claim.kind)).size < 4) return false;
  // The wolf can never say that someone is innocent, as that would be true. It clears the speaker and the other person.
  if (claims.filter(claim => claim.kind === 'innocent').length > 1) return false;
  // A sentence that would be true from the wolf too clears its speaker at once. Three of those are enough.
  if (claims.filter((claim, speaker) => isTrue(claim, speaker, votes)).length > 3) return false;
  // No sentence gives the wolf away on its own
  if (claims.some((claim, speaker) => votes.filter((_, person) => isTrue(claim, person, votes) !== (speaker === person)).length === 1)) return false;
  // Not too hard: two people are cleared by a single sentence
  return claims.filter((_, person) => objections(claims, votes, person) === 1).length >= 2;
}

/** The riddle of a day, the same for everyone. Changing anything here changes the riddles of all days. */
export function riddleOf(date: string): Riddle {
  const roll = dice(date);
  for (;;) {
    const wolf = roll(SIZE);
    const votes = Array.from({ length: SIZE }, (_, person) => another(person, roll));
    const claims = votes.map((_, speaker) => {
      let claim = makeClaim(speaker, roll);
      while (isTrue(claim, wolf, votes) === (speaker === wolf)) claim = makeClaim(speaker, roll);
      return claim;
    });
    if (!isGood(claims, votes, wolf)) continue;
    const names = draw(NAMES, SIZE, roll);
    const avatars = draw(AVATARS, SIZE, roll);
    return { date, wolf, people: names.map((name, i) => ({ name, avatar: avatars[i], vote: votes[i], claim: claims[i] })) };
  }
}

/** The day where this phone is, such as 2026-12-31 */
export function today(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The people accused on the last day this browser tried a riddle, in order. */
export const riddleTries = createLocalStore<{ date: string; accused: number[] }>('PW_RIDDLE', { date: '', accused: [] });

export const isRiddleLink = (): boolean => new URLSearchParams(window.location.search).has('riddle');

/** Takes the riddle out of the address, so that it does not come back with a reload. */
export function forgetRiddleLink(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('riddle');
  window.history.replaceState({}, '', url);
}
