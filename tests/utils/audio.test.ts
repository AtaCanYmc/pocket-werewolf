import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SAMPLES = ['alone', 'call', 'dawn', 'death', 'night', 'page_turn', 'tap', 'village', 'wolves'];
const started: string[] = [];
const stopped: string[] = [];
let oscillators = 0;

const param = () => ({
  value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn()
});
const node = () => ({ connect: vi.fn(), start: vi.fn(), stop: vi.fn(), gain: param(), frequency: param(), Q: param() });

/** Decodes a sample to its own name, so that a test can tell which one plays. */
class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  sampleRate = 48000;
  destination = {};
  createGain = node;
  createBiquadFilter = node;
  createDynamicsCompressor = () => ({ ...node(), threshold: param(), ratio: param() });
  createOscillator = () => { oscillators++; return node(); };
  createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
  createBufferSource = () => {
    const source = {
      ...node(),
      buffer: null as { name?: string } | null,
      playbackRate: param(),
      start: () => { if (source.buffer?.name) started.push(source.buffer.name); },
      stop: () => { if (source.buffer?.name) stopped.push(source.buffer.name); }
    };
    return source;
  };
  decodeAudioData = async (data: unknown) => ({ name: data });
}

const fetchSample = vi.fn(async (url: string) => ({
  ok: true, arrayBuffer: async () => /([a-z_]+)\.m4a$/.exec(url)?.[1]
}));

/** A new engine, as after a reload. */
async function load() {
  vi.resetModules();
  const { sound } = await import('@/utils/audio');
  sound.unlockAudio();
  await new Promise(resolve => setTimeout(resolve));
  return sound;
}

describe('the sounds of the game', () => {
  beforeEach(() => {
    localStorage.clear();
    started.length = 0;
    stopped.length = 0;
    oscillators = 0;
    fetchSample.mockClear();
    vi.stubGlobal('AudioContext', FakeAudioContext);
    vi.stubGlobal('fetch', fetchSample);
  });
  afterEach(() => vi.unstubAllGlobals());

  // A sample fetched only when a role needs it would show who has that role
  it('loads every sample at the first tap, and nothing later', async () => {
    const sound = await load();
    const names = fetchSample.mock.calls.map(([url]) => /([a-z_]+)\.m4a$/.exec(url)?.[1]);
    expect(names.sort()).toEqual(SAMPLES);
    sound.unlockAudio();
    sound.playClick();
    sound.playPageTurn();
    sound.play('night');
    expect(fetchSample).toHaveBeenCalledTimes(SAMPLES.length);
    expect(started).toEqual(['tap', 'page_turn', 'night']);
    expect(oscillators).toBe(0);
  });

  it('draws the sound itself when the samples do not load', async () => {
    fetchSample.mockRejectedValue(new Error('offline'));
    const sound = await load();
    sound.play('night');
    expect(started).toEqual([]);
    expect(oscillators).toBeGreaterThan(0);
    fetchSample.mockReset().mockImplementation(async url => ({
      ok: true, arrayBuffer: async () => /([a-z_]+)\.m4a$/.exec(url)?.[1]
    }));
  });

  it('stays silent when the sound is off', async () => {
    localStorage.setItem('PW_SOUND_ENABLED', 'false');
    const sound = await load();
    sound.playClick();
    sound.playPageTurn();
    sound.play('wolves');
    expect(started).toEqual([]);
    expect(oscillators).toBe(0);
  });

  it('plays four samples at most, and stops the oldest', async () => {
    const sound = await load();
    (['night', 'dawn', 'call', 'death', 'wolves'] as const).forEach(name => sound.play(name));
    expect(stopped).toEqual(['night']);
  });

  it('switches between mobile and tv mixing profiles and ducks for the narrator', async () => {
    const sound = await load();
    expect(sound.getMixProfile()).toBe('mobile');
    sound.setMixProfile('tv');
    expect(sound.getMixProfile()).toBe('tv');
    expect(() => sound.setDucked(true)).not.toThrow();
    expect(() => sound.setDucked(false)).not.toThrow();
  });

  it('debounces rapid double clicks within 45 ms', async () => {
    const sound = await load();
    sound.playClick();
    sound.playClick();
    expect(started).toEqual(['tap']);
  });

  it('resumes a suspended AudioContext when returning to the foreground', async () => {
    const resume = vi.fn(async () => {});
    class SuspendedAudioContext extends FakeAudioContext {
      state = 'suspended';
      resume = resume;
    }
    vi.stubGlobal('AudioContext', SuspendedAudioContext);
    await load();
    resume.mockClear();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(resume).toHaveBeenCalledOnce();
  });

  it('survives restricted WebView localStorage SecurityError on boot and toggle', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    const sound = await load();
    expect(sound.enabled).toBe(true);
    expect(() => sound.toggleSound()).not.toThrow();
    expect(sound.enabled).toBe(false);
    vi.restoreAllMocks();
  });

  describe('the recordings of the narrator', () => {
    const voices: { onended?: () => void }[] = [];
    let contextState = 'running';
    class VoiceContext extends FakeAudioContext {
      state = contextState;
      resume = async () => {};
      decodeAudioData = async (data: unknown) => ({ name: data, duration: 2 });
      createBufferSource = () => {
        const voice = { ...node(), onended: undefined as (() => void) | undefined, stop: () => voice.onended?.() };
        voices.push(voice);
        return voice as never;
      };
    }

    beforeEach(() => {
      contextState = 'running';
      vi.stubGlobal('AudioContext', VoiceContext);
    });

    async function play() {
      const sound = await load();
      voices.length = 0;
      const duck = vi.spyOn(sound, 'setDucked');
      const played = sound.playVoice('narrator/en/nightFalls.m4a');
      await new Promise(resolve => setTimeout(resolve));
      return { sound, duck, played };
    }

    it('play to the end, while the sounds of the room are quieter', async () => {
      const { duck, played } = await play();
      expect(fetchSample).toHaveBeenLastCalledWith(expect.stringContaining('narrator/en/nightFalls.m4a'), expect.anything());
      expect(duck).toHaveBeenLastCalledWith(true);
      voices[0].onended?.();
      expect(await played).toBe(true);
      expect(duck).toHaveBeenLastCalledWith(false);
    });

    it('stop when a phone call holds them up, and do not go on after it', async () => {
      const { sound, played } = await play();
      sound.endVoice();
      await played;
      voices.length = 0;
      vi.useFakeTimers();
      try {
        const held = sound.playVoice('narrator/en/nightFalls.m4a');
        await vi.advanceTimersByTimeAsync(0);
        const stop = vi.fn();
        Object.assign(voices[0], { stop });
        await vi.advanceTimersByTimeAsync(2900);
        expect(stop).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(200);
        expect(stop).toHaveBeenCalledOnce();
        expect(await held).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('stop in the middle, and before they are loaded', async () => {
      const { sound, played } = await play();
      sound.endVoice();
      expect(await played).toBe(true);

      voices.length = 0;
      const next = sound.playVoice('narrator/en/nightFalls.m4a');
      sound.endVoice();
      expect(await next).toBe(true);
      expect(voices).toHaveLength(0);
    });

    it('report that they cannot play when the file is missing, the network fails or the page is untouched', async () => {
      const { sound, played } = await play();
      sound.endVoice();
      await played;
      fetchSample.mockResolvedValueOnce({ ok: false } as never);
      expect(await sound.playVoice('narrator/en/x.m4a')).toBe(false);
      fetchSample.mockRejectedValueOnce(new TypeError('offline'));
      expect(await sound.playVoice('narrator/en/x.m4a')).toBe(false);

      contextState = 'suspended';
      expect(await (await play()).played).toBe(false);
    });
  });
});
