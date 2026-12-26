import { FinishedGame } from '@/types/game';
import { findHighlight, Highlight } from '@/utils/highlight';
import { isWinner } from '@/utils/isWinner';

export type EveningTitleId = 'liar' | 'fooled' | 'eye' | 'suspect' | 'first';

export interface EveningTitle {
  id: EveningTitleId;
  /** Who earned it */
  name: string;
  /** Only for `fooled`: who was behind it */
  actor?: string;
  count: number;
}

export interface Evening {
  games: { winner: FinishedGame['winner']; highlight: Highlight | null }[];
  /** The people, without bots, best first */
  score: { id: string; name: string; games: number; wins: number }[];
  titles: EveningTitle[];
}

/** What a title takes at least, so that it means something */
const MINIMUM: Record<EveningTitleId, number> = { liar: 2, fooled: 2, eye: 3, suspect: 4, first: 2 };

/**
 * Sums up the finished games of a room. People are told apart by their user ID, because a bot
 * can take over a seat and someone who comes back gets a new one. A tie gives no title.
 */
export function tellEvening(finished: FinishedGame[]): Evening {
  const names = new Map<string, string>();
  const score = new Map<string, { games: number; wins: number }>();
  const counts: Record<EveningTitleId, Map<string, number>> = {
    liar: new Map(), fooled: new Map(), eye: new Map(), suspect: new Map(), first: new Map()
  };
  const add = (id: EveningTitleId, who: string, count: number) => {
    if (count > 0) counts[id].set(who, (counts[id].get(who) ?? 0) + count);
  };

  for (const { winner, players, votes } of finished) {
    // Whoever an Alpha Wolf turned may not have been evil yet when the votes were cast
    const wolves = players.filter(p => p.team === 'evil' && !p.turned_from);
    const people = players.filter(p => !p.is_bot);
    for (const p of people) {
      names.set(p.session_id, p.name);
      const { games, wins } = score.get(p.session_id) ?? { games: 0, wins: 0 };
      const won = isWinner(p, winner);
      score.set(p.session_id, { games: games + 1, wins: wins + Number(won) });

      const isWolf = wolves.includes(p);
      add('liar', p.session_id, Number(isWolf && won));
      add('first', p.session_id, Number(p.death_round === 1 && (p.death_reason === 'night_kill' || p.death_reason === 'serial_kill')));
      if (p.team !== 'good') continue;
      const own = votes.filter(v => v.voter_id === p.id);
      add('eye', p.session_id, own.filter(v => wolves.some(wolf => wolf.id === v.target_id)).length);
      add('suspect', p.session_id, votes.filter(v => v.target_id === p.id).length);
      // Voted, but never for this wolf, who then won
      for (const wolf of wolves) {
        if (own.length > 0 && !wolf.is_bot && isWinner(wolf, winner) && !own.some(v => v.target_id === wolf.id)) {
          add('fooled', `${wolf.session_id} ${p.session_id}`, 1);
        }
      }
    }
  }

  const titles = (Object.keys(counts) as EveningTitleId[]).flatMap((id): EveningTitle[] => {
    const [best, second] = [...counts[id]].sort((a, b) => b[1] - a[1]);
    if (!best || best[1] < MINIMUM[id] || best[1] === second?.[1]) return [];
    const who = best[0].split(' ').map(person => names.get(person) ?? '');
    return [who.length > 1 ? { id, actor: who[0], name: who[1], count: best[1] } : { id, name: who[0], count: best[1] }];
  });

  return {
    games: finished.map(game => ({ winner: game.winner, highlight: findHighlight(game.players, game.night_actions, game.logs) })),
    score: [...score].map(([id, sum]) => ({ id, name: names.get(id) ?? '', ...sum }))
      .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name)),
    titles
  };
}
