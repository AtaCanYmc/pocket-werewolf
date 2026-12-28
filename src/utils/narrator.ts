import { useSyncExternalStore } from 'react';
import { LanguageCode } from '@/types/game';
import { sound } from '@/utils/audio';

/**
 * Reads the game aloud with the phone's own voice (Web Speech API). Off by
 * default, and set per phone: in one living room, one narrator is enough.
 */
const STORAGE_KEY = 'PW_NARRATOR';
const SPEECH_LOCALES: Record<LanguageCode, string> = { en: 'en-US', tr: 'tr-TR', fr: 'fr-FR', de: 'de-DE' };
const listeners = new Set<() => void>();
let enabled = false;
try {
  enabled = localStorage.getItem(STORAGE_KEY) === 'true';
} catch {
  enabled = false;
}

const engine = (): SpeechSynthesis | null =>
  typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis ?? null : null;

export const narrator = {
  get supported(): boolean {
    return engine() !== null;
  },

  setEnabled(next: boolean): void {
    enabled = next;
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore storage restrictions
    }
    if (!next) this.stop();
    listeners.forEach(notify => notify());
  },

  /** Reads the text after whatever is being read now. */
  speak(text: string, language: LanguageCode): void {
    const speech = engine();
    if (!speech) return;
    // Some voices read out the names of emoji
    const words = text.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim();
    if (!words) return;
    const utterance = new SpeechSynthesisUtterance(words);
    // The phone picks its own voice for the language. The first match in getVoices()
    // can be a joke voice, such as Albert on Apple devices.
    utterance.lang = SPEECH_LOCALES[language];
    utterance.onstart = () => sound.setDucked(true);
    utterance.onend = () => sound.setDucked(false);
    utterance.onerror = () => sound.setDucked(false);
    speech.speak(utterance);
  },

  stop(): void {
    sound.setDucked(false);
    engine()?.cancel();
  }
};

export function useNarratorEnabled(): boolean {
  return useSyncExternalStore(
    notify => {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    () => enabled
  );
}
