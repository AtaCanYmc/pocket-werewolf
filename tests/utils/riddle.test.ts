import { expect, it } from 'vitest';
import { isTrue, riddleOf, suspectsOf, today } from '@/utils/riddle';

// Slow to make, so once for all tests
const riddles = Array.from({ length: 1500 }, (_, day) => riddleOf(today(new Date(2026, 11, 26 + day))));

it('has exactly one wolf on every day of the next four years', () => {
  for (const { date: day, people, wolf } of riddles) {
    const claims = people.map(person => person.claim);
    const votes = people.map(person => person.vote);
    expect(suspectsOf(claims, votes), day).toEqual([wolf]);
    claims.forEach((claim, speaker) => expect(isTrue(claim, wolf, votes), day).toBe(speaker !== wolf));
    expect(votes.every((vote, voter) => vote !== voter), day).toBe(true);
    expect(new Set(people.map(person => person.name)).size, day).toBe(6);
  }
});

it('is not given away by a single sentence', () => {
  for (const { date: day, people } of riddles) {
    const votes = people.map(person => person.vote);
    expect(people.filter(({ claim }) => claim.kind === 'innocent').length, day).toBeLessThanOrEqual(1);
    people.forEach(({ claim }, speaker) => {
      const suspects = people.filter((_, person) => isTrue(claim, person, votes) !== (speaker === person));
      expect(suspects.length, day).toBeGreaterThan(1);
    });
  }
});

it('puts the wolf in every place about equally often', () => {
  const places = Array<number>(6).fill(0);
  for (const { wolf } of riddles) places[wolf] += 1;
  for (const count of places) expect(count).toBeGreaterThan(riddles.length / 6 * 0.75);
});

// Two phones with different versions of the app would otherwise have different riddles
it('stays the same riddle for the same day', () => {
  expect(riddleOf('2026-12-31')).toMatchInlineSnapshot(`
    {
      "date": "2026-12-31",
      "people": [
        {
          "avatar": "🌙",
          "claim": {
            "kind": "notVotedFor",
            "who": 1,
          },
          "name": "Selin",
          "vote": 1,
        },
        {
          "avatar": "🧙‍♀️",
          "claim": {
            "kind": "notVotedFor",
            "who": 2,
          },
          "name": "Cem",
          "vote": 2,
        },
        {
          "avatar": "🧛",
          "claim": {
            "kind": "votedFor",
            "who": 2,
          },
          "name": "Bora",
          "vote": 3,
        },
        {
          "avatar": "👨‍🌾",
          "claim": {
            "kind": "voteShared",
          },
          "name": "Emil",
          "vote": 4,
        },
        {
          "avatar": "👑",
          "claim": {
            "kind": "innocent",
            "who": 3,
          },
          "name": "Mert",
          "vote": 1,
        },
        {
          "avatar": "🛡️",
          "claim": {
            "kind": "oneOf",
            "other": 2,
            "who": 0,
          },
          "name": "Deniz",
          "vote": 3,
        },
      ],
      "wolf": 2,
    }
  `);
});

it('takes the day from the clock of the phone', () => {
  expect(today(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
});
