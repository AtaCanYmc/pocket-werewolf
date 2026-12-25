import { spawnSync } from 'node:child_process';

/** Loudest true peak that an audio file may have, in dBTP. */
export const MAX_PEAK_DB = -0.5;

/**
 * Measures the real levels of an audio file. FFmpeg prints them to stderr, also when it
 * succeeds. `lufs` is null for a clip shorter than the 400 ms window of EBU R128.
 */
export function measureLevels(filePath) {
  // volumedetect converts to 16 bits and cuts off what is above 0 dB, so it comes last
  const { status, stderr, error } = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-nostats', '-i', filePath, '-af', 'ebur128=peak=true:framelog=quiet,volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  if (error) throw error;
  const read = pattern => {
    const match = stderr.match(pattern);
    if (status !== 0 || !match) throw new Error(`Could not measure ${filePath}:\n${stderr}`);
    return Number(match[1]);
  };
  const lufs = read(/I:\s*([-\d.]+) LUFS/);
  return {
    peakDb: read(/Peak:\s*([-\d.]+) dBFS/),
    meanDb: read(/mean_volume:\s*([-\d.]+) dB/),
    lufs: lufs <= -70 ? null : lufs,
  };
}
