"""Writes the takes that check.py found good to public/narrator, and their number to src/config/narratorRecordings.json.

Leaves out a language until each of its lines has a take. See "The narrator" in docs/DEVELOPMENT.md. Needs ffmpeg.
"""
import argparse
import json
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from record import ROOT, read_script

OUT = ROOT / 'public/narrator'
# No silence at the start or the end, and the same loudness in every file
SILENCE = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03'
LOUDNESS = 'loudnorm=I=-16:TP=-1.5:LRA=11'


def encode(job):
    take, cut, target = job
    # Reversed, the end is the start: a short fade there, so that the cut makes no click
    filters = f'atrim=end={cut},{SILENCE},areverse,{SILENCE},afade=d=0.03,areverse,{LOUDNESS}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', take, '-af', filters, '-ac', '1', '-ar', '24000',
                    '-c:a', 'aac', '-b:a', '48k', '-map_metadata', '-1', '-fflags', '+bitexact', target], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('takes', type=Path, help='the folder that record.py wrote to and check.py has checked')
    args = parser.parse_args()
    cuts = json.loads((args.takes / 'cuts.json').read_text())

    takes = {}
    for language, line_id, _, _ in read_script():
        good = [key for key in sorted(cuts) if key.rsplit('-', 1)[0] == f'{language}/{line_id}']
        takes.setdefault(language, {})[line_id] = good

    jobs, versions = [], {}
    for language, lines in takes.items():
        missing = [line_id for line_id, good in lines.items() if not good]
        if missing:
            print(f'{language}: left out, without a take of {len(missing)} lines')
            continue
        versions[language] = {line_id: len(good) for line_id, good in lines.items()}
        for line_id, good in lines.items():
            for number, key in enumerate(good, 1):
                name = f'{line_id}-{number}' if number > 1 else line_id
                jobs.append((args.takes / f'{key}.wav', cuts[key], OUT / language / f'{name}.m4a'))

    for language in versions:
        shutil.rmtree(OUT / language, ignore_errors=True)
        (OUT / language).mkdir(parents=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(encode, jobs))
    (ROOT / 'src/config/narratorRecordings.json').write_text(json.dumps(versions, indent=2, sort_keys=True) + '\n')
    print(f'{len(jobs)} recordings, {sum(target.stat().st_size for _, _, target in jobs) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
