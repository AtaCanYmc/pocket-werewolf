import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PhaseTimer from '@/components/game/PhaseTimer';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Room } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const NOW = new Date('2026-01-01T12:00:00Z');
const inSeconds = (n: number) => new Date(NOW.getTime() + n * 1000).toISOString();
const expirePhase = vi.fn();
const setTimerPaused = vi.fn();

function renderTimer(room: Partial<Room>, overrides: object = {}) {
  vi.mocked(useGame).mockReturnValue({
    room: { phase_timer_seconds: 60, ...room },
    isHost: false, clockOffset: 0, expirePhase, setTimerPaused, ...overrides
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><PhaseTimer /></LanguageProvider>);
}
/** Lets time pass in small steps, so React renders in between as it does in a browser. */
async function advance(ms: number) {
  for (let passed = 0; passed < ms; passed += 50) {
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
  }
}

describe('PhaseTimer', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    vi.useFakeTimers({ now: NOW });
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('shows nothing in a phase without a limit', () => {
    renderTimer({ phase_end_time: null });
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('counts down by the clock of the database, not of the phone', async () => {
    renderTimer({ phase_end_time: inSeconds(60) }, { clockOffset: 15_000 });
    expect(screen.getByRole('timer').textContent).toBe('0:45');
    await advance(5000);
    expect(screen.getByRole('timer').textContent).toBe('0:40');
    expect(expirePhase).not.toHaveBeenCalled();
  });

  it('lets the host end the phase at zero, and the others only later', async () => {
    const host = renderTimer({ phase_end_time: inSeconds(1) }, { isHost: true });
    await advance(1100);
    expect(expirePhase).toHaveBeenCalledTimes(1);
    host.unmount();
    expirePhase.mockClear();

    vi.setSystemTime(NOW);
    renderTimer({ phase_end_time: inSeconds(1) });
    await advance(2000);
    expect(expirePhase).not.toHaveBeenCalled();
    await advance(1500);
    expect(expirePhase).toHaveBeenCalledTimes(1);
    await advance(3000); // Still not over: ask again
    expect(expirePhase).toHaveBeenCalledTimes(2);
  });

  it('stands still while paused, and offers the button to the host only', async () => {
    const paused = { phase_end_time: null, is_timer_paused: true, timer_remaining_ms: 30_000 };
    const guest = renderTimer(paused);
    await advance(5000);
    expect(screen.getByRole('timer').textContent).toBe('0:30');
    expect(screen.queryByRole('button')).toBeNull();
    guest.unmount();

    renderTimer(paused, { isHost: true });
    act(() => screen.getByRole('button', { name: 'Resume the timer' }).click());
    expect(setTimerPaused).toHaveBeenCalledWith(false);
    expect(expirePhase).not.toHaveBeenCalled();
  });
});
