import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import recordings from '@/config/narratorRecordings.json';
import { translate } from '@/i18n/translations';
import { GameLog, LanguageCode } from '@/types/game';
import { sound } from '@/utils/audio';
import { narrator } from '@/utils/narrator';
import { lineForLog, lineForOutcome, recordingPath } from '@/utils/narratorLines';

const t = (key: string, replacements?: Record<string, string | number>) => translate('en', key, replacements);
const log = (event: GameLog['event']) => ({ id: '1', round: 1, message: 'raw', event }) as GameLog;
const versions = recordings as Partial<Record<LanguageCode, Record<string, number>>>;

describe('the recordings of the narrator', () => {
  const script = readFileSync('docs/NARRATOR_SCRIPT.md', 'utf8');
  const lineIds = [...new Set([...script.matchAll(/^(\w+) +\| \[/gm)].map(match => match[1]))].sort();

  it.each(Object.keys(versions) as LanguageCode[])('has a file for every version of every line in %s', language => {
    expect(Object.keys(versions[language]!).sort()).toEqual(lineIds);
    const files = Object.entries(versions[language]!).flatMap(([id, count]) =>
      Array.from({ length: count }, (_, i) => `${id}${i ? `-${i + 1}` : ''}.m4a`));
    expect(readdirSync(`public/narrator/${language}`).sort()).toEqual(files.sort());
  });

  it('picks one of the versions, and none where the phone has to read', () => {
    for (const chance of [0, 0.5, 0.999]) {
      vi.spyOn(Math, 'random').mockReturnValue(chance);
      expect(existsSync(`public/${recordingPath('nightFalls', 'en')}`)).toBe(true);
    }
    expect(recordingPath('nightFalls', 'tr')).toBeNull();
    expect(recordingPath('eventOfANewerVersion', 'en')).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('what the phone reads after a recording', () => {
  it('is nothing after a whole line, and the rest of the sentence after an opening', () => {
    expect(lineForLog(log({ key: 'nightFalls' }), t)).toEqual({ id: 'nightFalls', after: undefined });
    expect(lineForLog(log({ key: 'killedAtNight', player: 'Ada' }), t)?.after).toBe('Ada');
    expect(lineForLog(log({ key: 'executed', player: 'Ada', role: 'Seer' }), t)?.after).toBe(`Ada (${t('roles.Seer.name')})`);
    expect(lineForLog(log({ key: 'runoff', players: 'Ada, Bo' }), t)?.after).toBe('Ada, Bo');
    expect(lineForLog(log({ key: 'lastWord', player: 'Ada', words: 'Not me' }), t)?.after).toBe('Ada: Not me');
    expect(lineForLog(log({ key: 'snowTracks', count: 2 }), t)?.after).toBe('2');
    expect(lineForLog(log(null), t)).toBeUndefined();
  });

  it('is the winner who won without a side', () => {
    expect(lineForOutcome('jesterWonSub', 'Ada')).toEqual({ id: 'jesterWon', after: 'Ada' });
    expect(lineForOutcome('villagersWonOneNight', '')).toEqual({ id: 'villagersWonOneNight', after: undefined });
  });
});

describe('recordings and the voice of the phone', () => {
  const heard: string[] = [];
  let endRecording: (wasPlayed: boolean) => void;
  const settle = () => new Promise(resolve => setTimeout(resolve));

  beforeEach(() => {
    heard.length = 0;
    vi.stubGlobal('SpeechSynthesisUtterance', class { onend?: () => void; constructor(public text: string) {} });
    vi.stubGlobal('speechSynthesis', {
      speak: (u: { text: string; onend: () => void }) => { heard.push(u.text); u.onend(); }, cancel: vi.fn()
    });
    vi.spyOn(sound, 'playVoice').mockImplementation(path => {
      heard.push(path.replace(/(-\d)?\.m4a$/, ''));
      return new Promise(resolve => { endRecording = resolve; });
    });
  });

  afterEach(() => {
    narrator.stop();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reads the name after the recording, and the next sentence after both', async () => {
    narrator.speak('Ada was killed', 'en', { id: 'killedAtNight', after: 'Ada' });
    narrator.speak('A sentence without a recording', 'en');
    await settle();
    expect(heard).toEqual(['narrator/en/killedAtNight']);
    endRecording(true);
    await settle();
    expect(heard).toEqual(['narrator/en/killedAtNight', 'Ada', 'A sentence without a recording']);
  });

  it('reads the whole sentence when the recording does not play', async () => {
    narrator.speak('Ada was killed', 'en', { id: 'killedAtNight', after: 'Ada' });
    await settle();
    endRecording(false);
    await settle();
    expect(heard).toEqual(['narrator/en/killedAtNight', 'Ada was killed']);
  });

  it('says nothing more after a stop, and starts afresh', async () => {
    const endVoice = vi.spyOn(sound, 'endVoice');
    narrator.speak('Ada was killed', 'en', { id: 'killedAtNight', after: 'Ada' });
    narrator.speak('Never read', 'en');
    await settle();
    narrator.stop();
    expect(endVoice).toHaveBeenCalledOnce();
    endRecording(true);
    await settle();
    narrator.speak('A new game', 'en');
    expect(heard).toEqual(['narrator/en/killedAtNight', 'A new game']);
  });
});
