import { describe, expect, it } from 'vitest';
import { FinishedGame } from '@/types/game';
import { tellEvening } from '@/utils/evening';

type Person = FinishedGame['players'][number];
const person = (name: string, role: Person['role'], more: Partial<Person> = {}): Person => ({
  id: name, session_id: `user-${name}`, name, is_bot: false, role, is_alive: true, death_reason: null, death_round: null, turned_from: null,
  team: role === 'Werewolf' ? 'evil' : 'good', ...more
});
const game = (winner: FinishedGame['winner'], players: Person[], votes: [string, string | null][] = []): FinishedGame => ({
  winner, players, night_actions: [], logs: [], votes: votes.map(([voter_id, target_id], i) => ({ round: i + 1, voter_id, target_id }))
});
const titles = (...games: FinishedGame[]) => tellEvening(games).titles;

const ada = person('Ada', 'Werewolf');
const bora = person('Bora', 'Villager');
const cem = person('Cem', 'Villager');

describe('the story of an evening', () => {
  it('adds up the score of the people, best first', () => {
    const bot = person('Bot', 'Villager', { is_bot: true });
    const { score, games } = tellEvening([game('evil', [bora, ada, bot]), game('evil', [bora, ada, bot]), game('good', [ada, cem])]);
    expect(score.map(p => [p.name, p.games, p.wins])).toEqual([['Ada', 3, 2], ['Cem', 1, 1], ['Bora', 2, 0]]);
    expect(games.map(g => g.winner)).toEqual(['evil', 'evil', 'good']);
  });

  it('knows someone who came back to another seat, by their last name', () => {
    const back = { ...bora, id: 'new seat', name: 'Bora 2' };
    expect(tellEvening([game('good', [bora]), game('good', [back])]).score).toEqual([{ id: 'user-Bora', name: 'Bora 2', games: 2, wins: 2 }]);
  });

  it('names the best liar and whom they fooled', () => {
    const round = game('evil', [ada, bora, cem], [['Bora', 'Cem'], ['Cem', 'Ada']]);
    expect(titles(round)).toEqual([]);
    expect(titles(round, round)).toEqual([
      { id: 'liar', name: 'Ada', count: 2 }, { id: 'fooled', actor: 'Ada', name: 'Bora', count: 2 }
    ]);
  });

  it('gives no title for a tie, or without votes', () => {
    const both = game('evil', [ada, bora, cem], [['Bora', 'Cem'], ['Cem', 'Bora']]);
    expect(titles(both, both).map(title => title.id)).toEqual(['liar']);
    const secret = game('evil', [ada, bora]);
    expect(titles(secret, secret).map(title => title.id)).toEqual(['liar']);
  });

  it('names the sharp eye, the usual suspect and the favourite prey', () => {
    const dead = person('Cem', 'Villager', { is_alive: false, death_reason: 'night_kill', death_round: 1 });
    const round = game('good', [ada, bora, dead], [['Bora', 'Ada'], ['Bora', 'Ada'], ['Ada', 'Bora'], ['Ada', 'Bora']]);
    expect(titles(round, round)).toEqual([
      { id: 'eye', name: 'Bora', count: 4 }, { id: 'suspect', name: 'Bora', count: 4 }, { id: 'first', name: 'Cem', count: 2 }
    ]);
  });

  it('does not count a player whom an Alpha Wolf turned as a liar', () => {
    const turned = person('Ada', 'Werewolf', { turned_from: 'Villager' });
    const round = game('evil', [turned, bora], [['Bora', null]]);
    expect(titles(round, round)).toEqual([]);
  });
});
