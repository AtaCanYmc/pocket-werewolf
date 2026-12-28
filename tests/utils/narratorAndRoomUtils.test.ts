import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorTexts } from '@/i18n/errorTexts';
import { sound } from '@/utils/audio';
import { haptics } from '@/utils/haptics';
import { appUrl, joinUrl, shortAppUrl } from '@/utils/joinUrl';
import { narrator } from '@/utils/narrator';
import { nightFeedback } from '@/utils/nightFeedback';
import { playsRoomSound, setPlaysRoomSound } from '@/utils/roomSound';
import { tvScreen } from '@/utils/tvScreen';
import { PlayerError, playerError } from '../../packages/sdk/src/errors';
import { WerewolfClient } from '../../packages/sdk/src/index';

afterEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.restoreAllMocks();
});

describe('narrator', () => {
  it('strips emoji, skips empty utterances, sets locale, and ducks audio around speech', () => {
    const spoken: Array<{ text: string; lang: string; onstart?: () => void; onend?: () => void; onerror?: () => void }> = [];
    const speak = vi.fn(u => spoken.push(u));
    const cancel = vi.fn();
    class FakeUtterance {
      lang = '';
      onstart?: () => void;
      onend?: () => void;
      onerror?: () => void;
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', { speak, cancel });
    const duck = vi.spyOn(sound, 'setDucked').mockImplementation(() => {});

    try {
      expect(narrator.supported).toBe(true);
      // Emoji-only text must not enqueue an empty utterance
      narrator.speak('🐺🌙', 'tr');
      expect(speak).not.toHaveBeenCalled();

      narrator.speak('🐺 Night falls', 'tr');
      expect(speak).toHaveBeenCalledTimes(1);
      expect(spoken[0].text).toBe('Night falls');
      expect(spoken[0].lang).toBe('tr-TR');

      spoken[0].onstart?.();
      expect(duck).toHaveBeenLastCalledWith(true);
      spoken[0].onend?.();
      expect(duck).toHaveBeenLastCalledWith(false);

      narrator.stop();
      expect(cancel).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('nightFeedback, roomSound, joinUrl, tvScreen', () => {
  it('nightFeedback triggers uniform click + selection haptic regardless of role', () => {
    const click = vi.spyOn(sound, 'playClick').mockImplementation(() => {});
    const sel = vi.spyOn(haptics, 'selection').mockImplementation(() => {});
    nightFeedback();
    expect(click).toHaveBeenCalledTimes(1);
    expect(sel).toHaveBeenCalledTimes(1);
  });

  it('roomSound defaults to host status until explicitly overridden', () => {
    setPlaysRoomSound(null as unknown as boolean);
    localStorage.clear();
    expect(playsRoomSound(true)).toBe(true);
    expect(playsRoomSound(false)).toBe(false);
    setPlaysRoomSound(false);
    expect(playsRoomSound(true)).toBe(false);
    setPlaysRoomSound(true);
    expect(playsRoomSound(false)).toBe(true);
  });

  it('joinUrl strips query/hash and preserves subpath', () => {
    window.history.replaceState({}, '', '/pocket-werewolf/?foo=1#bar');
    expect(appUrl()).toMatch(/\/pocket-werewolf$/);
    expect(joinUrl('WOLF')).toMatch(/\/pocket-werewolf\/\?code=WOLF$/);
    expect(shortAppUrl()).not.toMatch(/^https?:\/\//);
  });

  it('tvScreen stores and clears roomId', () => {
    expect(tvScreen.get().roomId).toBeNull();
    tvScreen.set({ roomId: 'room-1' });
    expect(tvScreen.get().roomId).toBe('room-1');
  });
});

describe('SDK playerError and WerewolfClient input guards', () => {
  it('sanitizes unknown remote error messages while preserving known errorTexts', () => {
    expect(playerError(new Error(errorTexts.aiNotAllowed), 'join')).toMatchObject({ code: 'AI_DISABLED' });
    expect(playerError(new Error(errorTexts.notInRoom), 'look')).toMatchObject({ code: 'NOT_JOINED' });
    // Arbitrary remote error text must not leak raw proxy/SQL internals
    const sanitized = playerError(new Error('SQL syntax error near secret_table'), 'move');
    expect(sanitized).toBeInstanceOf(PlayerError);
    expect(sanitized.code).toBe('REJECTED');
    expect(sanitized.message).toBe('The server refused the request.');
  });

  it('rejects invalid room codes, invalid table counts, and operations after close()', async () => {
    const client = new WerewolfClient({ server: 'http://localhost:5174/local-supabase', publicKey: 'local', name: 'Ada' });
    await expect(client.join('   ')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(client.create({ people: 1, bots: 1 })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(client.create({ people: 2, bots: 16 })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await client.close();
    await client.close(); // idempotent
    expect(client.status).toBe('closed');
    await expect(client.join('WOLF')).rejects.toMatchObject({ code: 'CLOSED' });
  });
});
