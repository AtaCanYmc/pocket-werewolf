import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE_DIR, MEDIA_DIR } from './hash.mjs';

const VO_CACHE_DIR = join(MEDIA_DIR, 'vo');
const LOCAL_VO_DIR = join(CACHE_DIR, 'vo', 'local');

/**
 * Optional cache-first voiceover resolver.
 * - provider="none" (default): returns null, zero cost.
 * - provider="local": uses macOS `say` for free timing previews.
 * - provider="elevenlabs": SHA-256 cached; only calls API if missing and ELEVENLABS_API_KEY is set.
 */
export async function resolveVoiceover({ provider = 'none', lang, clipId, text, voiceId = 'pNInz6obpgDQGcFmaJgB', modelId = 'eleven_multilingual_v2' }) {
  if (provider === 'none' || !text?.trim()) return null;

  const textHash = createHash('sha256').update(`${lang}|${voiceId}|${modelId}|${text.trim()}`).digest('hex').slice(0, 10);

  if (provider === 'local') {
    mkdirSync(LOCAL_VO_DIR, { recursive: true });
    const outPath = join(LOCAL_VO_DIR, `${clipId}.${lang}.${textHash}.wav`);
    if (existsSync(outPath)) return outPath;
    const aiffPath = outPath.replace(/\.wav$/, '.aiff');
    const voice = lang === 'tr' ? 'Yelda' : 'Daniel';
    try {
      execFileSync('say', ['-v', voice, '-o', aiffPath, text], { stdio: 'pipe' });
      execFileSync('ffmpeg', ['-y', '-i', aiffPath, '-ar', '48000', '-ac', '2', outPath], { stdio: 'pipe' });
      return outPath;
    } catch {
      console.warn('[vo] Local `say` voice unavailable; continuing without local VO.');
      return null;
    }
  }

  if (provider === 'elevenlabs') {
    const langDir = join(VO_CACHE_DIR, lang);
    mkdirSync(langDir, { recursive: true });
    const mp3Path = join(langDir, `${clipId}.${textHash}.mp3`);
    if (existsSync(mp3Path)) {
      console.log(`[vo] Reusing cached ElevenLabs audio: ${mp3Path}`);
      return mp3Path;
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new Error('ELEVENLABS_API_KEY is not set. Use --vo none (default) or --vo local for zero-cost renders.');
    }

    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({ text: text.trim(), model_id: modelId }),
    });

    if (!res.ok) {
      throw new Error(`ElevenLabs API error (${res.status}): ${await res.text()}`);
    }

    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(mp3Path, buf);

    const manifestPath = join(VO_CACHE_DIR, 'manifest.json');
    const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { clips: {} };
    manifest.clips[`${lang}/${clipId}.${textHash}.mp3`] = {
      clipId,
      lang,
      textHash,
      voiceId,
      modelId,
      licenseTier: 'ElevenLabs Starter+ Commercial',
      generatedAt: new Date().toISOString(),
    };
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    return mp3Path;
  }

  return null;
}
