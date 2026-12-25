import '@/woodcut/woodcut.css';
import { SOUNDS, tap, type SoundName } from '@/utils/sounds';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { captureUrl, FONTS } from './tokens';
import './studio.css';

type MixProfile = 'mobile' | 'tv' | 'cinematic';

interface SourceRef {
  key: string;
  title: string;
  url: string;
  license: string;
}

interface Levels {
  peakDb: number;
  meanDb: number;
  /** Null for a clip too short to measure. */
  lufs: number | null;
}

interface Candidate extends Levels {
  id: string;
  label: string;
  file: string;
  recipeNote: string;
  durationSec: number;
  wavBytes: number;
  estimatedM4aBytes: number;
  sha256: string;
  license: string;
  sources: SourceRef[];
}

interface Category {
  id: string;
  name: string;
  currentSound: SoundName | 'tap';
  currentLevels: Levels;
  previewCapture: string;
  privacyCritical: boolean;
  candidates: Candidate[];
}

interface Catalog {
  generatedAt: string;
  targetLufs: number;
  categories: Category[];
}

interface ReviewState {
  favorites: Record<string, string>;
  ratings: Record<string, number>;
  notes: Record<string, string>;
}

const STORAGE_KEY = 'PW_WOODCUT_AUDIO_REVIEWS_V1';

function loadReviews(): ReviewState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as ReviewState;
  } catch {
    // ignore storage errors
  }
  return { favorites: {}, ratings: {}, notes: {} };
}

/**
 * The gain that brings a sound down to the quietest one of its category, the current one
 * included. Clips too short for a loudness are compared by their peaks.
 */
function matchGain(category: Category, target: Levels): number {
  const all: Levels[] = [category.currentLevels, ...category.candidates];
  const byPeak = all.some(l => l.lufs === null);
  const level = (l: Levels) => (byPeak ? l.peakDb : l.lufs ?? l.peakDb);
  return 10 ** ((Math.min(...all.map(level)) - level(target)) / 20);
}

/** The gain at which `media/audio.html` drew the current sounds that were measured. */
const STEM_GAIN = 0.85;

function WaveformCanvas({ buffer, progress }: { buffer: AudioBuffer | null; progress: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0f1a1b';
    ctx.fillRect(0, 0, w, h);

    // Center rule
    ctx.strokeStyle = '#314441';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (!buffer) return;
    const data = buffer.getChannelData(0);
    const bars = 120;
    const step = Math.max(1, Math.floor(data.length / bars));
    const barW = w / bars;

    for (let i = 0; i < bars; i++) {
      let peak = 0;
      const start = i * step;
      for (let j = 0; j < step && start + j < data.length; j++) {
        const v = Math.abs(data[start + j]);
        if (v > peak) peak = v;
      }
      const barH = Math.max(4, peak * (h - 20));
      const x = i * barW;
      const played = i / bars <= progress;
      ctx.fillStyle = played ? '#e2574c' : '#cbd8d1';
      ctx.fillRect(x + 1, (h - barH) / 2, Math.max(2, barW - 2), barH);
    }
  }, [buffer, progress]);

  return (
    <canvas
      ref={canvasRef}
      width={720}
      height={120}
      style={{ width: '100%', height: '120px', border: '3px solid #cbd8d1', display: 'block' }}
    />
  );
}

function buildProfileGraph(ctx: AudioContext, profile: MixProfile, volume: number): AudioNode {
  const input = ctx.createGain();
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';

  const eq = ctx.createBiquadFilter();
  const comp = ctx.createDynamicsCompressor();
  const out = ctx.createGain();
  out.gain.value = volume;

  if (profile === 'mobile') {
    hpf.frequency.value = 180;
    eq.type = 'peaking';
    eq.frequency.value = 1400;
    eq.Q.value = 1.0;
    eq.gain.value = 2.5;
    comp.threshold.value = -12;
    comp.ratio.value = 4;
  } else if (profile === 'tv') {
    hpf.frequency.value = 45;
    eq.type = 'lowshelf';
    eq.frequency.value = 110;
    eq.gain.value = 1.5;
    comp.threshold.value = -8;
    comp.ratio.value = 2;
  } else {
    hpf.frequency.value = 32;
    eq.type = 'lowshelf';
    eq.frequency.value = 80;
    eq.gain.value = 3.0;
    comp.threshold.value = -10;
    comp.ratio.value = 3;
  }

  input.connect(hpf);
  hpf.connect(eq);
  eq.connect(comp);
  comp.connect(out);
  out.connect(ctx.destination);
  return input;
}

function AudioStudioApp() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [catId, setCatId] = useState<string>('ui_wood_tap');
  const [candId, setCandId] = useState<string>('ui_wood_tap_a');
  const [profile, setProfile] = useState<MixProfile>('mobile');
  const [volume, setVolume] = useState<number>(0.85);
  const [looping, setLooping] = useState<boolean>(false);
  const [flashTrigger, setFlashTrigger] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [reviews, setReviews] = useState<ReviewState>(loadReviews);
  const [copiedNotice, setCopiedNotice] = useState<string>('');

  const ctxRef = useRef<AudioContext | null>(null);
  const bufferCache = useRef<Map<string, AudioBuffer>>(new Map());
  const loopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetch('/audio-proto/catalog.json')
      .then(res => {
        if (!res.ok) throw new Error(`Catalog HTTP ${res.status}`);
        return res.json() as Promise<Catalog>;
      })
      .then(data => {
        setCatalog(data);
        if (data.categories.length > 0) {
          setCatId(data.categories[0].id);
          setCandId(data.categories[0].candidates[0].id);
        }
      })
      .catch(err => setError(String(err)));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
    } catch {
      // ignore storage errors
    }
  }, [reviews]);

  const category = useMemo(
    () => catalog?.categories.find(c => c.id === catId) ?? null,
    [catalog, catId]
  );

  const candidate = useMemo(
    () => category?.candidates.find(c => c.id === candId) ?? category?.candidates[0] ?? null,
    [category, candId]
  );

  const ensureCtx = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new AudioContext();
    if (ctxRef.current.state === 'suspended') ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }, []);

  const loadBuffer = useCallback(async (fileUrl: string) => {
    const cached = bufferCache.current.get(fileUrl);
    if (cached) return cached;
    const ctx = ensureCtx();
    const res = await fetch(fileUrl);
    const arr = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    bufferCache.current.set(fileUrl, decoded);
    return decoded;
  }, [ensureCtx]);

  useEffect(() => {
    if (!candidate) return;
    let active = true;
    loadBuffer(candidate.file)
      .then(buf => { if (active) { setBuffer(buf); setProgress(0); } })
      .catch(() => {});
    return () => { active = false; };
  }, [candidate, loadBuffer]);

  const playCurrentProcedural = useCallback(() => {
    if (!category) return;
    const ctx = ensureCtx();
    const dest = buildProfileGraph(ctx, profile, volume * STEM_GAIN * matchGain(category, category.currentLevels));
    setFlashTrigger(n => n + 1);
    if (category.currentSound === 'tap') {
      tap(ctx, dest, ctx.currentTime);
    } else {
      SOUNDS[category.currentSound](ctx, dest, ctx.currentTime);
    }
  }, [category, ensureCtx, profile, volume]);

  const playCandidate = useCallback(async (target: Candidate) => {
    if (!category) return;
    const ctx = ensureCtx();
    const buf = await loadBuffer(target.file);
    setBuffer(buf);
    setFlashTrigger(n => n + 1);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const dest = buildProfileGraph(ctx, profile, volume * matchGain(category, target));
    src.connect(dest);
    const startedAt = ctx.currentTime;
    src.start(startedAt);

    const duration = buf.duration;
    const tick = () => {
      const elapsed = ctx.currentTime - startedAt;
      if (elapsed >= duration) {
        setProgress(0);
        return;
      }
      setProgress(elapsed / duration);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [category, ensureCtx, loadBuffer, profile, volume]);

  useEffect(() => {
    if (loopTimerRef.current) {
      window.clearInterval(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (!looping || !candidate) return;
    const intervalMs = Math.max(700, Math.round((candidate.durationSec + 0.65) * 1000));
    loopTimerRef.current = window.setInterval(() => {
      playCandidate(candidate).catch(() => {});
    }, intervalMs);
    return () => {
      if (loopTimerRef.current) window.clearInterval(loopTimerRef.current);
    };
  }, [looping, candidate, playCandidate]);

  const exportApproved = () => {
    if (!catalog) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      approved: Object.fromEntries(
        // Only what someone picked: a category without a pick is not approved
        catalog.categories.filter(c => reviews.favorites[c.id]).map(c => {
          const picked = reviews.favorites[c.id];
          return [c.id, { candidateId: picked, rating: reviews.ratings[picked] ?? null, note: reviews.notes[picked] ?? '' }];
        })
      ),
    };
    const json = JSON.stringify(payload, null, 2);
    navigator.clipboard?.writeText(json).catch(() => {});
    setCopiedNotice('Approved JSON copied to clipboard');
    setTimeout(() => setCopiedNotice(''), 2500);
  };

  if (error) {
    return <div style={{ padding: '32px', color: '#e2574c' }}>Error loading audio catalog: {error}</div>;
  }
  if (!catalog || !category || !candidate) {
    return <div style={{ padding: '32px' }}>Loading Woodcut Audio Studio...</div>;
  }

  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', height: '100vh', background: '#0f1a1b', color: '#cbd8d1' }}>
      <header className="studio-bar">
        <strong style={{ fontFamily: FONTS.display, fontSize: '26px', letterSpacing: '0.02em' }}>
          WOODCUT AUDIO STUDIO
        </strong>

        <div style={{ display: 'inline-flex', gap: '6px' }}>
          {(['mobile', 'tv', 'cinematic'] as MixProfile[]).map(p => (
            <button key={p} type="button" data-active={profile === p} onClick={() => setProfile(p)}>
              {p.toUpperCase()} MIX
            </button>
          ))}
        </div>

        <label>
          Vol {Math.round(volume * 100)}%
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={e => setVolume(Number(e.target.value))} />
        </label>

        <button type="button" data-active={looping} onClick={() => setLooping(l => !l)}>
          {looping ? 'Loop: ON' : 'Loop: OFF'}
        </button>

        <button type="button" onClick={exportApproved} style={{ marginLeft: 'auto', borderColor: '#e2574c', color: '#e2574c' }}>
          Export Approved JSON
        </button>
        {copiedNotice && <span style={{ color: '#e2574c', fontWeight: 700 }}>{copiedNotice}</span>}
        <a href="/" style={{ color: '#cbd8d1', fontWeight: 700 }}>Video Studio</a>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr 340px', minHeight: 0 }}>
        {/* Left: Prototype Categories */}
        <aside style={{ borderRight: '3px solid #cbd8d1', overflowY: 'auto', padding: '14px' }}>
          {catalog.categories.map(cat => {
            const isSelected = cat.id === category.id;
            const fav = reviews.favorites[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setLooping(false);
                  setCatId(cat.id);
                  setCandId(fav || cat.candidates[0].id);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  width: '100%',
                  padding: '12px',
                  marginBottom: '8px',
                  border: `3px solid ${isSelected ? '#e2574c' : '#cbd8d1'}`,
                  background: isSelected ? '#1a2c2e' : 'transparent',
                  color: '#cbd8d1',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <strong style={{ fontSize: '15px' }}>{cat.name}</strong>
                <span style={{ fontSize: '12px', opacity: 0.85 }}>
                  {cat.privacyCritical ? 'Privacy-critical · ' : ''}
                  {fav ? `Approved: ${fav.slice(-1).toUpperCase()}` : '3 CC0 candidates'}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Center: A/B Comparison, Waveform, Candidates, License Metadata */}
        <main style={{ overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
            <div>
              <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '44px', lineHeight: 1 }}>
                {category.name}
              </h1>
              <p style={{ margin: '6px 0 0', fontSize: '14px' }}>
                All sounds loudness-matched on playback · Active profile: <strong>{profile.toUpperCase()}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={playCurrentProcedural}
              style={{
                padding: '12px 18px',
                border: '3px solid #cbd8d1',
                background: 'transparent',
                color: '#cbd8d1',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Play Current Procedural ({category.currentSound})
            </button>
          </div>

          <WaveformCanvas buffer={buffer} progress={progress} />

          {/* Candidate Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            {category.candidates.map(c => {
              const isSelected = c.id === candidate.id;
              const isFav = reviews.favorites[category.id] === c.id;
              const rating = reviews.ratings[c.id] ?? 0;
              return (
                <div
                  key={c.id}
                  style={{
                    border: `3px solid ${isSelected ? '#e2574c' : '#cbd8d1'}`,
                    padding: '14px',
                    background: isSelected ? '#162628' : 'transparent',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <strong style={{ fontSize: '15px' }}>{c.label}</strong>
                  <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.35 }}>{c.recipeNote}</p>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCandId(c.id);
                        playCandidate(c).catch(() => {});
                      }}
                      style={{
                        flex: 1,
                        padding: '8px',
                        border: '2px solid #cbd8d1',
                        background: '#cbd8d1',
                        color: '#0f1a1b',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviews(prev => ({ ...prev, favorites: { ...prev.favorites, [category.id]: c.id } }))}
                      style={{
                        padding: '8px 10px',
                        border: `2px solid ${isFav ? '#e2574c' : '#cbd8d1'}`,
                        background: isFav ? '#e2574c' : 'transparent',
                        color: isFav ? '#0f1a1b' : '#cbd8d1',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {isFav ? '★ Picked' : '☆ Pick'}
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', fontSize: '13px' }}>
                    <span>Score:</span>
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviews(prev => ({ ...prev, ratings: { ...prev.ratings, [c.id]: star } }))}
                        style={{
                          padding: '2px 6px',
                          border: '1px solid #cbd8d1',
                          background: rating >= star ? '#cbd8d1' : 'transparent',
                          color: rating >= star ? '#0f1a1b' : '#cbd8d1',
                          cursor: 'pointer',
                        }}
                      >
                        {star}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Technical & License Inspector */}
          <section style={{ border: '3px solid #cbd8d1', padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <h3 style={{ margin: '0 0 8px' }}>Technical Metrics ({candidate.id})</h3>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '14px', lineHeight: 1.6 }}>
                <li>Duration: {candidate.durationSec.toFixed(2)} s</li>
                <li>Loudness: {candidate.lufs === null ? 'too short to measure' : `${candidate.lufs} LUFS`} · True Peak: {candidate.peakDb} dB</li>
                <li>WAV Master: {(candidate.wavBytes / 1024).toFixed(1)} KB</li>
                <li>Est. Mobile M4A (96 kbps): {(candidate.estimatedM4aBytes / 1024).toFixed(1)} KB</li>
                <li>SHA-256: <code>{candidate.sha256.slice(0, 16)}</code></li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: '0 0 8px' }}>CC0 Sources & License</h3>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '14px', lineHeight: 1.6 }}>
                {candidate.sources.map(s => (
                  <li key={s.key}>
                    <a href={s.url} target="_blank" rel="noreferrer" style={{ color: '#e2574c' }}>
                      {s.title}
                    </a>{' '}
                    ({s.license})
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </main>

        {/* Right: Synchronized Game Screen / Sonic Logo Preview */}
        <aside style={{ borderLeft: '3px solid #cbd8d1', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
          <strong>Synced Visual Context</strong>
          <div
            key={flashTrigger}
            style={{
              width: '280px',
              height: category.id === 'sonic_logo' ? '280px' : '540px',
              border: '4px solid #cbd8d1',
              overflow: 'hidden',
              position: 'relative',
              background: '#0f1a1b',
            }}
          >
            {category.id === 'sonic_logo' ? (
              <WolfAndSun hasWolf />
            ) : (
              <img
                src={captureUrl('en', category.previewCapture)}
                alt={category.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
              />
            )}
          </div>
          <span style={{ fontSize: '12px', textAlign: 'center', opacity: 0.85 }}>
            Click Play on any candidate or Procedural to audition with the matching screen.
          </span>
        </aside>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AudioStudioApp />
  </StrictMode>
);
