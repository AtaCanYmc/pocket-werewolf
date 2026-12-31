import { useSyncExternalStore } from 'react';
import { LanguageCode } from '@/types/game';
import { sound } from '@/utils/audio';
import { RecordedLine, recordingPath } from '@/utils/narratorLines';

/**
 * Reads the game aloud: with the recordings in `public/narrator` where there are
 * any, and with the phone's own voice (Web Speech API) for names and everything
 * else. Off by default, and set per phone: in one living room, one narrator is enough.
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

/** Ends with the last sentence. The phone queues its own sentences, but does not know about recordings. */
let lastSpoken: Promise<void> = Promise.resolve();
let recordingsAhead = 0;
/** Goes up with each stop(), so that sentences from before it stay unread. */
let stops = 0;

/** Lets the phone's own voice read the text, and resolves when it has. */
function utter(text: string, language: LanguageCode): Promise<void> {
  const speech = engine();
  // Some voices read out the names of emoji
  const words = text.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim();
  if (!speech || !words) return Promise.resolve();
  const utterance = new SpeechSynthesisUtterance(words);
  // The phone picks its own voice for the language. The first match in getVoices()
  // can be a joke voice, such as Albert on Apple devices.
  utterance.lang = SPEECH_LOCALES[language];
  return new Promise(resolve => {
    const end = () => {
      clearTimeout(limit);
      sound.setDucked(false);
      resolve();
    };
    // Some browsers never report the end of a sentence
    const limit = setTimeout(resolve, 5000 + words.length * 150);
    utterance.onstart = () => sound.setDucked(true);
    utterance.onend = end;
    utterance.onerror = end;
    speech.speak(utterance);
  });
}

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

  /** Reads the text after whatever is being read now, from a recording if this language has one of the line. */
  speak(text: string, language: LanguageCode, line?: RecordedLine): void {
    if (!engine()) return;
    const path = line ? recordingPath(line.id, language) : null;
    if (!path && !recordingsAhead) {
      lastSpoken = utter(text, language);
      return;
    }

    const turn = stops;
    recordingsAhead++;
    lastSpoken = lastSpoken.then(async () => {
      if (turn !== stops) return;
      const wasPlayed = path !== null && await sound.playVoice(path);
      if (turn !== stops) return;
      recordingsAhead--;
      await utter(wasPlayed ? line?.after ?? '' : text, language);
    });
  },

  stop(): void {
    stops++;
    recordingsAhead = 0;
    lastSpoken = Promise.resolve();
    sound.endVoice();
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
