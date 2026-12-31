import { getAssetPath } from '@/config/roles';
import { SoundName, SOUNDS, tap } from '@/utils/sounds';

/**
 * Sample-based Woodcut audio engine with automatic procedural fallback (`sounds.ts`).
 * Supports Mobile vs TV Web Audio DSP profiles, narrator ducking, upfront privacy-safe
 * preloading, concurrency limits, and iOS Safari AudioContext lifecycle recovery.
 */

export type MixProfile = 'mobile' | 'tv';
type SampleName = SoundName | 'tap' | 'page_turn';

interface WindowWithWebkitAudioContext extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const PRELOAD_ORDER: readonly SampleName[] = [
  'tap', 'page_turn', 'night', 'dawn', 'call', 'death', 'wolves', 'village', 'alone'
];
const MAX_CONCURRENT = 4;
const CLICK_DEBOUNCE_MS = 45;
/** Leaves room for what the equalizer and the makeup gain of the compressor add. */
const MASTER_GAIN = 0.9;
/** Only the player hears their own phone: a tap is as quiet as the drawn one, and a page is softer than the room. */
const TAP_GAIN = 0.22;
const PAGE_TURN_GAIN = 0.5;
/** A narrator who takes longer than this to load leaves the sentence to the phone's own voice. */
const VOICE_LOAD_MS = 3000;

class SoundFX {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private hpf: BiquadFilterNode | null = null;
  private eq: BiquadFilterNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private isUnlocked: boolean = false;
  private profile: MixProfile = 'mobile';
  private buffers = new Map<SampleName, AudioBuffer>();
  private loading = new Set<SampleName>();
  private activeSources: AudioBufferSourceNode[] = [];
  private lastClickMs = 0;
  private stopVoice: (() => void) | null = null;
  public enabled: boolean = true;

  constructor() {
    try {
      const saved = localStorage.getItem('PW_SOUND_ENABLED');
      if (saved !== null) {
        this.enabled = saved === 'true';
      }
    } catch {
      // Ignore storage restrictions
    }

    if (typeof window !== 'undefined') {
      const unlockEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
      const unlockHandler = () => {
        this.unlockAudio();
        unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockHandler));
      };
      unlockEvents.forEach((ev) => window.addEventListener(ev, unlockHandler, { passive: true, once: true }));

      // Recover iOS Safari interrupted/suspended AudioContext on foreground return
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.ctx && this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  /**
   * Initializes or returns the current AudioContext and DSP routing graph.
   */
  private getContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as WindowWithWebkitAudioContext).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.masterGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        this.masterGain.gain.setValueAtTime(MASTER_GAIN, this.ctx.currentTime);

        let tail: AudioNode = this.sfxGain;
        if (typeof this.ctx.createBiquadFilter === 'function') {
          this.hpf = this.ctx.createBiquadFilter();
          this.hpf.type = 'highpass';
          this.eq = this.ctx.createBiquadFilter();
          tail.connect(this.hpf);
          this.hpf.connect(this.eq);
          tail = this.eq;
        }
        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          this.comp = this.ctx.createDynamicsCompressor();
          tail.connect(this.comp);
          tail = this.comp;
        }
        tail.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.applyMixProfile(this.profile);
      }
    }

    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private applyMixProfile(profile: MixProfile): void {
    if (!this.ctx || !this.hpf || !this.eq) return;
    const now = this.ctx.currentTime;
    if (profile === 'tv') {
      this.hpf.frequency?.setValueAtTime(45, now);
      this.eq.type = 'lowshelf';
      this.eq.frequency?.setValueAtTime(110, now);
      this.eq.gain?.setValueAtTime(1.5, now);
      this.comp?.threshold?.setValueAtTime(-8, now);
      this.comp?.ratio?.setValueAtTime(2, now);
    } else {
      this.hpf.frequency?.setValueAtTime(180, now);
      this.eq.type = 'peaking';
      this.eq.frequency?.setValueAtTime(1400, now);
      this.eq.Q?.setValueAtTime(1.0, now);
      this.eq.gain?.setValueAtTime(2.5, now);
      this.comp?.threshold?.setValueAtTime(-12, now);
      this.comp?.ratio?.setValueAtTime(4, now);
    }
  }

  public setMixProfile(profile: MixProfile): void {
    this.profile = profile;
    this.applyMixProfile(profile);
  }

  public getMixProfile(): MixProfile {
    return this.profile;
  }

  /**
   * Ducks SFX smoothly by -9 dB while the narrator is speaking.
   */
  public setDucked(ducked: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const target = ducked ? 0.35 : 1.0;
    const rampSec = ducked ? 0.12 : 0.18;
    try {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.linearRampToValueAtTime(target, now + rampSec);
    } catch {
      // Ignore Web Audio scheduling errors in restricted environments
    }
  }

  /**
   * Plays a recording of the narrator, loaded only now because few phones need it.
   * Resolves at its end, or with false if it cannot play here.
   */
  public async playVoice(path: string): Promise<boolean> {
    const ctx = this.getContext();
    if (!ctx || typeof fetch !== 'function') return false;
    let source: AudioBufferSourceNode | null = null;
    let isStopped = false;
    const stop = () => {
      isStopped = true;
      source?.stop();
    };
    this.stopVoice = stop;
    try {
      const response = await fetch(getAssetPath(path), { signal: AbortSignal.timeout(VOICE_LOAD_MS) });
      if (!response.ok) return false;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (isStopped) return true;
      // Before the first tap on the page, the browser would hold the sound back
      if (ctx.state !== 'running') return false;

      const voice = ctx.createBufferSource();
      voice.buffer = buffer;
      // Past the filters and the ducking, which are for the sounds of the room
      voice.connect(this.masterGain || ctx.destination);
      this.setDucked(true);
      await new Promise<void>(resolve => {
        // A phone call can interrupt the sound without ending it. Stopped, it does not go on after the call
        const limit = setTimeout(() => { voice.stop(); resolve(); }, buffer.duration * 1000 + 1000);
        voice.onended = () => { clearTimeout(limit); resolve(); };
        voice.start();
        source = voice;
      });
      this.setDucked(false);
      return true;
    } catch {
      return false;
    } finally {
      // After a stop, the next recording may have taken this place already
      if (this.stopVoice === stop) this.stopVoice = null;
    }
  }

  /** Cuts the narrator's recording off. */
  public endVoice(): void {
    this.stopVoice?.();
  }

  /**
   * Preloads all CC0 game samples identically for every player so network timing
   * can never leak secret roles at night.
   */
  public preloadAll(): void {
    if (typeof fetch !== 'function') return;
    const ctx = this.getContext();
    if (!ctx) return;

    for (const name of PRELOAD_ORDER) {
      if (this.buffers.has(name) || this.loading.has(name)) continue;
      this.loading.add(name);
      fetch(getAssetPath(`sounds/${name}.m4a`))
        .then(res => (res.ok ? res.arrayBuffer() : null))
        .then(arr => (arr ? ctx.decodeAudioData(arr) : null))
        .then(buf => {
          if (buf) this.buffers.set(name, buf);
        })
        .catch(() => {
          // Procedural fallback remains active if offline or unsupported
        })
        .finally(() => {
          this.loading.delete(name);
        });
    }
  }

  /**
   * Unlocks Web Audio on mobile/Safari via user gesture and starts upfront preloading.
   */
  public unlockAudio(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    if (!this.isUnlocked) {
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this.isUnlocked = true;
        }).catch(() => {});
      } else if (ctx.state === 'running') {
        this.isUnlocked = true;
      }

      // Play a tiny silent buffer to warm up audio hardware (iOS Safari requirement)
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
      } catch {
        // Ignore
      }
    }

    this.preloadAll();
  }

  public toggleSound(): boolean {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem('PW_SOUND_ENABLED', String(this.enabled));
    } catch {
      // Ignore storage restrictions
    }
    if (this.enabled) {
      this.unlockAudio();
      this.playClick();
    }
    return this.enabled;
  }

  /** Plays one of the room's sounds, `delay` seconds from now. */
  public play(name: SoundName, delay = 0): void {
    if (!this.enabled) return;
    if (!this.playSample(name, delay, 1.0, 1.0)) {
      this.drawProcedural(SOUNDS[name], delay);
    }
  }

  /**
   * Dry hardwood tap on this phone. Takes no role arguments: at night, every role
   * shares the exact same sound and micro-variation distribution.
   */
  public playClick(): void {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastClickMs < CLICK_DEBOUNCE_MS) return;
    this.lastClickMs = nowMs;

    const rate = 0.97 + Math.random() * 0.06;
    const gain = TAP_GAIN * (0.94 + Math.random() * 0.12);
    if (!this.playSample('tap', 0, rate, gain)) {
      this.drawProcedural(tap, 0);
    }
  }

  /**
   * Parchment page turn for turning a secret role page. Identical for all 21 roles.
   */
  public playPageTurn(): void {
    if (!this.enabled) return;
    const rate = 0.98 + Math.random() * 0.04;
    if (!this.playSample('page_turn', 0, rate, PAGE_TURN_GAIN)) {
      this.drawProcedural(tap, 0);
    }
  }

  private playSample(name: SampleName, delay: number, playbackRate: number, gainValue: number): boolean {
    const buffer = this.buffers.get(name);
    if (!buffer) return false;
    const ctx = this.getContext();
    if (!ctx) return false;

    try {
      while (this.activeSources.length >= MAX_CONCURRENT) {
        const oldest = this.activeSources.shift();
        try { oldest?.stop(); } catch { /* already stopped */ }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(playbackRate, ctx.currentTime + delay);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime + delay);

      source.connect(gain);
      gain.connect(this.sfxGain || this.masterGain || ctx.destination);

      this.activeSources.push(source);
      source.onended = () => {
        const idx = this.activeSources.indexOf(source);
        if (idx >= 0) this.activeSources.splice(idx, 1);
      };

      source.start(ctx.currentTime + delay);
      return true;
    } catch {
      return false;
    }
  }

  private drawProcedural(sound: typeof tap, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      sound(ctx, this.sfxGain || this.masterGain || ctx.destination, ctx.currentTime + delay);
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }
}

export const sound = new SoundFX();
