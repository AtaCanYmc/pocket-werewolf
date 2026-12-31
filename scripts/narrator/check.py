"""Hears the takes of record.py with Whisper, on this computer, and finds those that say what the script says.

The model often babbles on after the last word, so a take is good up to there. Writes the good takes, with the second
at which to cut each, to cuts.json next to them, for export.py. Prints the others, with what they say.
See "The narrator" in docs/DEVELOPMENT.md.
"""
import argparse
import difflib
import json
import os
import re
import unicodedata
import wave
from pathlib import Path

os.environ.setdefault('HF_HUB_OFFLINE', '1')  # The model is on this computer already

import mlx_whisper
import numpy as np
from record import read_script

MODEL = 'mlx-community/whisper-large-v3-turbo'
# Whisper mishears a letter or two of a good take, but not a word that is missing or was added
ENOUGH_ALIKE = 0.9
# Letters in a row that only one of the two has: a word at least
WORD = 5


def letters(text):
    """The letters alone: spaces, hyphens and accents are a matter of spelling."""
    text = unicodedata.normalize('NFKD', text.lower().replace('ß', 'ss').replace('œ', 'oe'))
    return re.sub(r'[\W_]', '', ''.join(c for c in text if not unicodedata.combining(c)))


def hear(take, language):
    """The words of a take, each with the second at which it ends."""
    said = mlx_whisper.transcribe(str(take), path_or_hf_repo=MODEL, language=language, temperature=0.0,
                                  condition_on_previous_text=False, word_timestamps=True)
    return [[word['word'], float(word['end'])] for segment in said['segments'] for word in segment['words']]


def last_word(text, words):
    """How many of the words say the text, or None if they say something else."""
    def match(count):
        heard = letters(''.join(word for word, _ in words[:count]))
        return difflib.SequenceMatcher(None, letters(text), heard, autojunk=False)
    if not words:
        return None
    best = max(range(1, len(words) + 1), key=lambda count: match(count).ratio())
    gap = max(abs((b2 - b1) - (a2 - a1)) for _, a1, a2, b1, b2 in match(best).get_opcodes())
    return best if match(best).ratio() >= ENOUGH_ALIKE and gap < WORD else None


def quietest(take, second):
    """The quietest moment around the end of a word, because Whisper is off by a tenth of a second or two."""
    with wave.open(str(take)) as sound:
        rate = sound.getframerate()
        samples = np.frombuffer(sound.readframes(sound.getnframes()), np.int16) / 32768
    step = rate // 50
    start = int(max(0, second - 0.05) * rate)
    frames = [(float(np.sqrt(np.mean(samples[i:i + 2 * step] ** 2))), i) for i in range(start, int((second + 0.45) * rate), step)
              if i + 2 * step <= len(samples)]
    return (min(frames)[1] + step) / rate if frames else len(samples) / rate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('takes', type=Path, help='the folder that record.py wrote to')
    args = parser.parse_args()
    texts = {(language, line_id): text for language, line_id, _, text in read_script()}

    # Kept next to the takes, so that only new ones are heard
    notes = args.takes / 'heard.json'
    heard = json.loads(notes.read_text()) if notes.exists() else {}
    cuts = {}
    for take in sorted(args.takes.glob('*/*.wav')):
        language, line_id = take.parent.name, take.stem.rsplit('-', 1)[0]
        key, stamp = f'{language}/{take.stem}', take.stat().st_mtime
        if heard.get(key, {}).get('stamp') != stamp or 'words' not in heard[key]:
            heard[key] = {'stamp': stamp, 'words': hear(take, language)}
            notes.write_text(json.dumps(heard, ensure_ascii=False))
        words = heard[key]['words']
        count = last_word(texts[language, line_id], words)
        if count:
            cuts[key] = round(quietest(take, words[count - 1][1]), 2)
        else:
            print(f'{key}: {"".join(word for word, _ in words).strip()}')
    (args.takes / 'cuts.json').write_text(json.dumps(cuts, indent=1))


if __name__ == '__main__':
    main()
