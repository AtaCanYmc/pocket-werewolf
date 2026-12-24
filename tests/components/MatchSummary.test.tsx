import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MatchSummary from '@/components/game/MatchSummary';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const players = ['Ada', 'Bob', 'Cem'].map((name, i) => ({ id: String(i), name }));

function renderSummary(nightActions: object[], logs: object[], votes: object[] = [], settings: object = {}) {
  vi.mocked(useGame).mockReturnValue({ room: { settings }, players, nightActions, votes, logs } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><MatchSummary /></LanguageProvider>);
}

describe('MatchSummary', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('shows a pack as one attack, leaves out passes and chat, and orders the rounds', () => {
    renderSummary([
      { round: 3, actor_id: '0', action_type: 'seer_inspect', target_id: null },
      { round: 2, actor_id: '2', action_type: 'doctor_heal', target_id: '0' },
      { round: 1, actor_id: '0', action_type: 'werewolf_kill', target_id: '2' },
      { round: 1, actor_id: '1', action_type: 'werewolf_kill', target_id: '2' }
    ], [
      { id: 'a', round: 1, type: 'night_result', message: '', event: { key: 'killedAtNight', player: 'Cem' } },
      { id: 'b', round: 1, type: 'chat', message: 'hello' }
    ]);
    expect(screen.getByText('Ada, Bob hunted Cem')).toBeTruthy();
    expect(screen.getByText(/Cem was killed during the night/)).toBeTruthy();
    expect(screen.queryByText('hello')).toBeNull();
    expect(screen.queryByText(/Ada looked/)).toBeNull();
    expect(screen.getByText('Cem protected Ada')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent)).toEqual(['Round 1', 'Round 2']);
  });

  const lynch = { id: 'c', round: 1, type: 'lynch', message: '', event: { key: 'executed', player: 'Cem' } };
  const votes = [
    { round: 1, voter_id: '2', target_id: null },
    { round: 1, voter_id: '0', target_id: '2' },
    { round: 1, voter_id: '1', target_id: '2' }
  ];

  it('tells who voted for whom between the night and the execution', () => {
    renderSummary([], [
      lynch,
      { id: 'a', round: 1, type: 'night_result', message: '', event: { key: 'quietNight' } }
    ], votes);
    const lines = screen.getAllByRole('listitem').slice(1).map(li => li.textContent);
    expect(lines).toHaveLength(4);
    expect(lines.slice(1, 3)).toEqual(['Against Cem: Ada, Bob', 'Passed: Cem']);
    expect(lines[3]).toMatch(/Cem was executed/);
  });

  it('names the rule of a day with a village event', () => {
    renderSummary([], [lynch, { id: 'd', round: 1, type: 'info', message: '', event: { key: 'dayNoPass' } }], votes);
    expect(screen.getByText(/passes do not count today/)).toBeTruthy();
  });

  it('keeps a secret vote secret', () => {
    const { container } = renderSummary([], [lynch], votes, { anonymousVoting: true });
    expect(container.textContent).not.toMatch(/Against|Passed/);
  });

  it('gives every action, vote and pass a sign of its own', () => {
    const types = ['werewolf_kill', 'seer_inspect', 'doctor_heal', 'bodyguard_guard', 'cupid_link', 'serial_kill', 'witch_heal', 'witch_kill', 'sorceress_inspect'];
    const { container } = renderSummary(types.map(action_type => ({ round: 1, actor_id: '0', action_type, target_id: '1' })), [], votes);
    const signs = [...container.querySelectorAll('svg path')].map(path => path.getAttribute('d'));
    expect(new Set(signs.filter(Boolean)).size).toBe(types.length + 2);
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('shows nothing for a game without events', () => {
    expect(renderSummary([], []).container.textContent).toBe('');
  });
});
