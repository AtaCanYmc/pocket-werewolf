import { SoundName, SOUNDS, tap } from '@/utils/sounds';

/** Plays the sounds of `sounds.ts`, and unlocks audio on phones with the first tap. */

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

  /** Plays one of the room's sounds, `delay` seconds from now. */
  public play(name: SoundName, delay = 0): void {
    this.draw(SOUNDS[name], delay);
  }

  /** The answer to a tap on this phone. */
  public playClick(): void {
    this.draw(tap);
  }

  private draw(sound: typeof tap, delay = 0): void {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      sound(ctx, this.masterGain || ctx.destination, ctx.currentTime + delay);
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }
}

export const sound = new SoundFX();
