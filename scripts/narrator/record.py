"""Records the lines of docs/NARRATOR_SCRIPT.md with Chatterbox Multilingual (MIT), on this computer.

See "The narrator" in docs/DEVELOPMENT.md. Takes that exist are kept, so it can be stopped and started again.
"""
import argparse
import os
import re
import sys
import time
from pathlib import Path

os.environ.setdefault('HF_HUB_OFFLINE', '1')  # The model is on this computer already
os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')
# Without a limit, PyTorch keeps up to 25 GB of memory that it no longer needs, and the computer swaps
os.environ.setdefault('PYTORCH_MPS_HIGH_WATERMARK_RATIO', '0.6')
os.environ.setdefault('PYTORCH_MPS_LOW_WATERMARK_RATIO', '0.4')

# Chatterbox 0.1.7 hooks into the model again for each text and never lets go, so start afresh after this many
TAKES_PER_START = 20

ROOT = Path(__file__).resolve().parents[2]
LANGUAGES = {'Türkçe': 'tr', 'English': 'en', 'Deutsch': 'de', 'Français': 'fr'}

# How strongly to play a line, and how closely to follow the pace of the voice. Lower is slower.
CALM, GRAVE, LIVELY = (0.4, 0.4), (0.6, 0.3), (0.7, 0.4)
TONES = {
    'softly': CALM, 'calmly': CALM, 'warmly': (0.5, 0.4), 'relieved': (0.5, 0.4), 'seriously': (0.5, 0.4),
    'sadly': (0.5, 0.3), 'ominously': GRAVE, 'mysteriously': GRAVE, 'dramatically': GRAVE, 'tense': GRAVE,
    'angrily': LIVELY, 'happily': LIVELY, 'surprised': LIVELY, 'mischievously': LIVELY
}


def read_script():
    """Yields language, ID, tone and text of each line."""
    language = None
    for line in (ROOT / 'docs/NARRATOR_SCRIPT.md').read_text(encoding='utf-8').splitlines():
        if line.startswith('## '):
            language = LANGUAGES.get(line[3:])
        match = re.fullmatch(r'(\w+)\s+\| \[(\w+)\] (.+)', line)
        if language and match:
            line_id, tone, text = match.groups()
            yield language, line_id, tone, re.sub(r'\[[^]]*\] *', '', text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path, help='folder for the takes, as <language>/<id>-<take>.wav')
    parser.add_argument('--languages', nargs='+', default=list(LANGUAGES.values()))
    parser.add_argument('--ids', nargs='+', help='only these lines')
    parser.add_argument('--takes', type=int, default=1)
    parser.add_argument('--seed', type=int, default=0, help='another number gives other takes of the same lines')
    parser.add_argument('--voice', help='a recording of the voice to speak with, only with that person\'s written consent')
    args = parser.parse_args()

    wanted = [(args.out / language / f'{line_id}-{take}.wav', take, language, tone, text)
              for language, line_id, tone, text in read_script()
              if language in args.languages and (not args.ids or line_id in args.ids)
              for take in range(1, args.takes + 1)]
    wanted = [w for w in wanted if not w[0].exists()]
    print(f'{len(wanted)} takes to record', flush=True)
    if not wanted:
        return

    import soundfile
    import torch
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    model = ChatterboxMultilingualTTS.from_pretrained('mps' if torch.backends.mps.is_available() else 'cpu')
    if args.voice:
        model.prepare_conditionals(args.voice)

    for path, take, language, tone, text in wanted[:TAKES_PER_START]:
        started = time.time()
        torch.manual_seed(args.seed * 100 + take)
        exaggeration, cfg_weight = TONES[tone]
        sound = model.generate(text, language_id=language, exaggeration=exaggeration, cfg_weight=cfg_weight)
        path.parent.mkdir(parents=True, exist_ok=True)
        # Under another name first, so that a stopped run leaves no half take behind
        part = path.with_suffix('.part')
        soundfile.write(part, sound.squeeze(0).numpy(), model.sr, format='WAV')
        part.rename(path)
        print(f'{path.relative_to(args.out)}: {sound.shape[-1] / model.sr:.1f} s of sound in {time.time() - started:.1f} s', flush=True)

    if len(wanted) > TAKES_PER_START:
        os.execv(sys.executable, [sys.executable, *sys.argv])


if __name__ == '__main__':
    main()
