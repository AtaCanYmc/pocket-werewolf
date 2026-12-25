/**
 * The sounds of the game, all struck from wood and skin like the pictures are cut from
 * wood: a door, the watchman's clapper, a drum and a wooden chime. Only the wolf has a voice.
 * Generated here, so there is nothing to download. A new sound must also be understood on
 * a phone's speaker, which plays hardly anything below 300 Hz.
 */

type Partial = readonly [ratio: number, volume: number, seconds: number];

/** How wood rings: the higher the part of the tone, the sooner it is gone. */
const WOOD: readonly Partial[] = [[1, 0.55, 0.22], [2.76, 0.22, 0.09], [5.4, 0.1, 0.04]];
const CHIME: readonly Partial[] = [[1, 0.45, 1.1], [3.98, 0.12, 0.3], [9.2, 0.04, 0.08]];
const DRUM: readonly Partial[] = [[1, 0.35, 1.3], [1.59, 0.2, 0.9], [2.14, 0.15, 0.7], [3.6, 0.2, 0.6], [4.8, 0.14, 0.4]];
/** A heavy door: more of its higher parts, so that a phone's speaker has something to play */
const DOOR: readonly Partial[] = [[1, 0.4, 0.35], [2.1, 0.32, 0.3], [3.3, 0.16, 0.18]];

const SILENCE = 0.0001;

function strike(ctx: BaseAudioContext, out: AudioNode, start: number, frequency: number, body: readonly Partial[], volume = 1): void {
  for (const [ratio, level, seconds] of body) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    // Whatever is hit hard sounds a little higher at first
    osc.frequency.setValueAtTime(frequency * ratio * 1.06, start);
    osc.frequency.exponentialRampToValueAtTime(frequency * ratio, start + 0.03);
    gain.gain.setValueAtTime(SILENCE, start);
    gain.gain.exponentialRampToValueAtTime(level * volume, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + seconds);
  }
  scrape(ctx, out, start, frequency * 5, 0.25 * volume, 0.025);
}

/** The knuckle, the stick or the breath: a short piece of noise around one pitch. */
function scrape(ctx: BaseAudioContext, out: AudioNode, start: number, frequency: number, volume: number, seconds: number): void {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(Math.min(frequency, 6000), start);
  gain.gain.setValueAtTime(volume, start);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(start);
}

function howl(ctx: BaseAudioContext, out: AudioNode, start: number): void {
  // Up quickly, held, and slowly down, with the throat's overtones
  for (const [ratio, level] of [[1, 0.22], [2, 0.09], [3, 0.03]]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290 * ratio, start);
    osc.frequency.exponentialRampToValueAtTime(520 * ratio, start + 0.55);
    osc.frequency.exponentialRampToValueAtTime(490 * ratio, start + 1.5);
    osc.frequency.exponentialRampToValueAtTime(330 * ratio, start + 2.6);
    gain.gain.setValueAtTime(SILENCE, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.4);
    gain.gain.exponentialRampToValueAtTime(level * 0.7, start + 1.6);
    gain.gain.exponentialRampToValueAtTime(SILENCE, start + 2.7);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + 2.7);
  }
}

type Draw = (ctx: BaseAudioContext, out: AudioNode, start: number) => void;

/** One after the other: [seconds after the start, pitch] */
const row = (body: readonly Partial[], ...hits: [number, number][]): Draw =>
  (ctx, out, start) => hits.forEach(([after, frequency]) => strike(ctx, out, start + after, frequency, body));

export const SOUNDS = {
  /** One low knock on the door */
  night: row(DOOR, [0, 190]),
  /** Two high ones */
  dawn: row(WOOD, [0, 430], [0.22, 430]),
  /** The watchman's clapper calls the village together: when a game starts, and to vote */
  call: row(WOOD, [0, 640], [0.13, 640], [0.26, 640], [0.55, 480]),
  /** One beat of the drum for whoever dies */
  death: row(DRUM, [0, 110]),
  /** The village wins: the chime climbs */
  village: row(CHIME, [0, 392], [0.18, 494], [0.36, 587], [0.6, 784]),
  /** The wolves win */
  wolves: howl,
  /** Someone wins alone, or nobody does: the chime falls and stays open */
  alone: row(CHIME, [0, 587], [0.24, 466], [0.56, 415])
} satisfies Record<string, Draw>;

export type SoundName = keyof typeof SOUNDS;

/** A tap: the same wood, small and quiet */
export const tap: Draw = (ctx, out, start) => strike(ctx, out, start, 880, WOOD, 0.3);
