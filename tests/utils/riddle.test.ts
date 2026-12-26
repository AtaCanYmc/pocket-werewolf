import { expect, it } from 'vitest';
import { isTrue, riddleOf, suspectsOf, today } from '@/utils/riddle';

const days = Array.from({ length: 1500 }, (_, day) => today(new Date(2026, 11, 26 + day)));

it('has exactly one wolf on every day of the next four years', () => {
  for (const day of days) {
    const { people, wolf } = riddleOf(day);
    const claims = people.map(person => person.claim);
    const votes = people.map(person => person.vote);
    expect(suspectsOf(claims, votes), day).toEqual([wolf]);
    claims.forEach((claim, speaker) => expect(isTrue(claim, wolf, votes), day).toBe(speaker !== wolf));
    expect(votes.every((vote, voter) => vote !== voter), day).toBe(true);
    expect(new Set(people.map(person => person.name)).size, day).toBe(6);
  }
});

it('puts the wolf in every place about equally often', () => {
  const places = Array<number>(6).fill(0);
  for (const day of days) places[riddleOf(day).wolf] += 1;
  for (const count of places) expect(count).toBeGreaterThan(days.length / 6 * 0.75);
});

// Two phones with different versions of the app would otherwise have different riddles
it('stays the same riddle for the same day', () => {
  expect(riddleOf('2026-12-31')).toMatchInlineSnapshot(`
    {
      "date": "2026-12-31",
      "people": [
        {
          "avatar": "👑",
          "claim": {
            "kind": "oneOf",
            "other": 4,
            "who": 1,
          },
          "name": "Ela",
          "vote": 3,
        },
        {
          "avatar": "🔥",
          "claim": {
            "kind": "notVotedFor",
            "who": 0,
          },
          "name": "Mert",
          "vote": 0,
        },
        {
          "avatar": "🔮",
          "claim": {
            "kind": "innocent",
            "who": 4,
          },
          "name": "Rosa",
          "vote": 0,
        },
        {
          "avatar": "🛡️",
          "claim": {
            "kind": "voteShared",
          },
          "name": "Deniz",
          "vote": 1,
        },
        {
          "avatar": "👨‍🌾",
          "claim": {
            "kind": "innocent",
            "who": 2,
          },
          "name": "Vera",
          "vote": 3,
        },
        {
          "avatar": "⚔️",
          "claim": {
            "kind": "notVotedFor",
            "who": 3,
          },
          "name": "Yusuf",
          "vote": 3,
        },
      ],
      "wolf": 1,
    }
  `);
});

it('takes the day from the clock of the phone', () => {
  expect(today(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
});
