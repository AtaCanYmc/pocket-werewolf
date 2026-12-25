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
});
