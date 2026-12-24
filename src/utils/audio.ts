/**
 * Web Audio API Procedural Sound Effects Synthesizer
 * Zero-dependency, offline-ready dynamic procedural audio with automatic mobile unlock.
 */

interface WindowWithWebkitAudioContext extends Window {
  webkitAudioContext?: typeof AudioContext;
}

class SoundFX {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isUnlocked: boolean = false;
  public enabled: boolean = true;

  constructor() {
    const saved = localStorage.getItem('PW_SOUND_ENABLED');
    if (saved !== null) {
      this.enabled = saved === 'true';
    }

    // Attach global user interaction listeners to unlock AudioContext on first tap/click
    if (typeof window !== 'undefined') {
      const unlockEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
      const unlockHandler = () => {
        this.unlockAudio();
        unlockEvents.forEach((ev) => window.removeEventListener(ev, unlockHandler));
      };
      unlockEvents.forEach((ev) => window.addEventListener(ev, unlockHandler, { passive: true, once: true }));
    }
  }

  /**
   * Initializes or returns the current AudioContext and master gain node.
   */
  private getContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as WindowWithWebkitAudioContext).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /**
   * Unlocks Web Audio on mobile/Safari via user gesture.
   */
  public unlockAudio(): void {
    const ctx = this.getContext();
    if (!ctx || this.isUnlocked) return;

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
    } catch {}
  }

  public toggleSound(): boolean {
    this.enabled = !this.enabled;
    localStorage.setItem('PW_SOUND_ENABLED', String(this.enabled));
    if (this.enabled) {
      this.unlockAudio();
      this.playClick();
    }
    return this.enabled;
  }

  // 🐺 Wolf Howl Sound Effect
  public playWolfHowl(): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      // Pitch bend: rising and descending eerie howl
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.8);
      osc.frequency.exponentialRampToValueAtTime(380, now + 1.4);
      osc.frequency.exponentialRampToValueAtTime(110, now + 2.8);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, now);
      filter.frequency.exponentialRampToValueAtTime(700, now + 1.2);
      filter.frequency.exponentialRampToValueAtTime(300, now + 2.8);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(now);
      osc.stop(now + 3.1);
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }

  // The knuckles of the night watch on a wooden door
  private knock(frequency: number, delay: number): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const start = ctx.currentTime + delay;
      // A short falling tone is the body of the wood, a higher one the knuckle
      for (const [ratio, volume, length] of [[1, 0.6, 0.16], [2.7, 0.25, 0.05]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(frequency * ratio, start);
        osc.frequency.exponentialRampToValueAtTime(frequency * ratio * 0.7, start + length);
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        osc.connect(gain);
        gain.connect(this.masterGain || ctx.destination);
        osc.start(start);
        osc.stop(start + length);
      }
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }

  // Night: one low knock
  public playNightFall(): void {
    this.knock(150, 0);
  }

  // Morning: two high knocks
  public playMorningBell(): void {
    this.knock(420, 0);
    this.knock(420, 0.22);
  }

  // ⚡ Click / Vote Ping
  public playClick(): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.08);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(now);
      osc.stop(now + 0.09);
    } catch {}
  }

  // 💀 Execution / Death Gong
  public playDeathGong(): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 2.0);

      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(now);
      osc.stop(now + 2.2);
    } catch {}
  }

  // 🏆 Victory Fanfare
  public playVictory(): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.15);

        gain.gain.setValueAtTime(0.25, now + i * 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.8);

        osc.connect(gain);
        gain.connect(this.masterGain || ctx.destination);

        osc.start(now + i * 0.15);
        osc.stop(now + i * 0.15 + 0.9);
      });
    } catch {}
  }
}

export const sound = new SoundFX();
