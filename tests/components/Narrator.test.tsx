import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Narrator from '@/components/common/Narrator';
import NarratorSwitch from '@/components/common/NarratorSwitch';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { GameLog, Room } from '@/types/game';
import { sound } from '@/utils/audio';
import { narrator } from '@/utils/narrator';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const speak = vi.fn();
const cancel = vi.fn();
const toggleSound = vi.fn();
/** No recording plays here, so the phone reads the whole sentence. */
const playVoice = vi.spyOn(sound, 'playVoice');
const recordings = () => playVoice.mock.calls.map(([path]) => path.replace(/(-\d)?\.m4a$/, ''));
const spoken = () => speak.mock.calls.map(([utterance]) => utterance.text);

const log = (id: string, extra: Partial<GameLog>, ageMs = 0) =>
  ({ id, round: 2, message: 'raw', created_at: new Date(Date.now() - ageMs).toISOString(), ...extra }) as GameLog;

function game(room: Partial<Room> | null, logs: GameLog[] = [], soundEnabled = true) {
  vi.mocked(useGame).mockReturnValue({
    room: room && { id: 'r', settings: {}, ...room }, players: [], logs, clockOffset: 0, soundEnabled, toggleSound
  } as unknown as ReturnType<typeof useGame>);
  return <LanguageProvider><Narrator /><NarratorSwitch /></LanguageProvider>;
}

describe('the narrator', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    vi.stubGlobal('speechSynthesis', { speak, cancel });
    act(() => narrator.setEnabled(true));
    vi.clearAllMocks();
    playVoice.mockResolvedValue(false);
  });

  it('reads new events once, in order, and nothing that was there before', async () => {
    const old = log('1', { event: { key: 'gameStarted' } });
    const { rerender } = render(game({ status: 'dawn' }, [old]));
    const logs = [old, log('2', { event: { key: 'killedAtNight', player: 'Ada' } }), log('3', { event: { key: 'dayBegins' } })];
    rerender(game({ status: 'day' }, logs));
    rerender(game({ status: 'day' }, [...logs]));
    await waitFor(() => expect(spoken()).toHaveLength(1));
    // The phone reports the end of its sentence, and the next one follows
    speak.mock.calls[0][0].onend();
    await waitFor(() => expect(spoken()).toHaveLength(2));
    expect(recordings()).toEqual(['narrator/en/killedAtNight', 'narrator/en/dayBegins']);
    expect(spoken()).toEqual([
      'Dawn breaks... Ada was killed during the night!',
      'Day 2: the villagers gather in the square to share their suspicions!'
    ]);
    expect(speak.mock.calls[0][0]).toMatchObject({ lang: 'en-US' });
  });

  it('never reads chat or private messages, or events from long ago', () => {
    const { rerender } = render(game({ status: 'night' }));
    rerender(game({ status: 'night' }, [
      log('1', { message: 'I am the Seer' }),
      log('2', { event: { key: 'dayBegins' }, target_role: 'Werewolf' }),
      log('3', { event: { key: 'dayBegins' } }, 60_000)
    ]));
    expect(speak).not.toHaveBeenCalled();
  });

  it('announces the last shot and who won', async () => {
    const { rerender } = render(game({ status: 'voting' }));
    rerender(game({ status: 'hunter_shot' }));
    rerender(game({ status: 'ended', winner: 'good', settings: { mode: 'one_night' } as Room['settings'] }));
    await waitFor(() => expect(spoken()).toHaveLength(1));
    speak.mock.calls[0][0].onend();
    await waitFor(() => expect(spoken()).toHaveLength(2));
    expect(recordings()).toEqual(['narrator/en/hunterTurn', 'narrator/en/villagersWonOneNight']);
    expect(spoken()).toEqual([
      'The Hunter takes a last shot',
      'One night was enough: the village caught one of the evil players!'
    ]);
  });

  it('is silent while the sound is off, and stops when the player leaves', () => {
    const { rerender } = render(game({ status: 'night' }));
    rerender(game({ status: 'night' }, [], false));
    expect(cancel).toHaveBeenCalledOnce();
    rerender(game({ status: 'hunter_shot' }, [], false));
    expect(speak).not.toHaveBeenCalled();
    rerender(game({ status: 'hunter_shot' }));
    rerender(game(null));
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  it('keeps the screen on during a game, and lets go afterwards', async () => {
    const release = vi.fn();
    const request = vi.fn(async () => ({ release }));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }));
    const { rerender } = render(game({ status: 'night' }));
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(request).toHaveBeenCalledTimes(2);
    expect(release).not.toHaveBeenCalled();
    rerender(game(null));
    expect(release).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it('is off until switched on, which also turns the sound on', async () => {
    act(() => narrator.setEnabled(false));
    render(game(null, [], false));
    const button = screen.getByRole('switch', { name: /Narrator/ });
    expect(button).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(button);
    expect(toggleSound).toHaveBeenCalledOnce();
    expect(spoken()).toEqual(['I will tell you what happens in the village.']);
    expect(localStorage.getItem('PW_NARRATOR')).toBe('true');
  });

  it('shows no switch where the browser cannot speak', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', undefined);
    render(game(null));
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
