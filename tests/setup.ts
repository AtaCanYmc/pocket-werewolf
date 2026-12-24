import '@testing-library/jest-dom/vitest';
import { loadTranslations, SUPPORTED_LANGUAGES } from '@/i18n/translations';

// The app loads one language before it renders
await Promise.all(SUPPORTED_LANGUAGES.map(l => loadTranslations(l.code)));

// jsdom does not implement modal dialogs
if (typeof window !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
}

// Mock Web Audio API for tests
if (typeof window !== 'undefined') {
  window.AudioContext = class {
    state = 'running';
    createOscillator() {
      return {
        connect: () => {},
        start: () => {},
        stop: () => {},
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        type: 'sine'
      };
    }
    createGain() {
      return {
        connect: () => {},
        gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }
      };
    }
    createBiquadFilter() {
      return {
        connect: () => {},
        frequency: { setValueAtTime: () => {} },
        Q: { setValueAtTime: () => {} },
        type: 'lowpass'
      };
    }
    createBufferSource() {
      return {
        connect: () => {},
        start: () => {},
        buffer: null
      };
    }
    createBuffer() {
      return {
        getChannelData: () => new Float32Array(100)
      };
    }
    close() {
      return Promise.resolve();
    }
  } as unknown as typeof window.AudioContext;
}
