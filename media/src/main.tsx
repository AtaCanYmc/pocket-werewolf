import '@/woodcut/woodcut.css';
import { ROLES } from '@/config/roles';
import type { LanguageCode, RoleId } from '@/types/game';
import { SOUNDS, tap } from '@/utils/sounds';
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { COMPOSITIONS } from './compositions/registry';
import './studio.css';
import { FPS } from './tokens';
import type { CompositionId, FormatId, MediaSoundName, RenderOptions, TrailerOpening } from './types';

function parseOptions(): { isRender: boolean; initial: RenderOptions } {
  const params = new URLSearchParams(window.location.search);
  const compParam = params.get('composition') as CompositionId | null;
  const composition: CompositionId = compParam && compParam in COMPOSITIONS ? compParam : 'launch-trailer';
  const formatParam = params.get('format') as FormatId | null;
  const format: FormatId = formatParam || COMPOSITIONS[composition].defaultFormat;
  const langParam = params.get('lang') as LanguageCode | null;
  const lang: LanguageCode = langParam && ['en', 'tr', 'de', 'fr'].includes(langParam) ? langParam : 'en';
  const opening: TrailerOpening = params.get('opening') === 'emotion' ? 'emotion' : 'mechanic';
  const roleParam = params.get('role') as RoleId | null;
  const role: RoleId = roleParam && roleParam in ROLES ? roleParam : 'Jester';
  const isRender = params.get('render') === '1';

  return {
    isRender,
    initial: { composition, format, lang, opening, role, showSafeZones: !isRender },
  };
}

function checkStageOverflow(): { ok: boolean; issues: string[] } {
  const stage = document.querySelector('[data-stage]') as HTMLElement | null;
  if (!stage) return { ok: false, issues: ['Missing [data-stage] element'] };
  const stageRect = stage.getBoundingClientRect();
  const issues: string[] = [];

  for (const el of stage.querySelectorAll('h1, h2, h3, p, span, div')) {
    const htmlEl = el as HTMLElement;
    const style = window.getComputedStyle(htmlEl);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const hasDirectText = [...htmlEl.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!hasDirectText) continue;

    if (htmlEl.scrollWidth > htmlEl.clientWidth + 2) {
      issues.push(`Horizontal overflow (${htmlEl.scrollWidth} > ${htmlEl.clientWidth}): "${htmlEl.textContent?.slice(0, 40)}"`);
    }
    const rect = htmlEl.getBoundingClientRect();
    if (rect.left < stageRect.left - 1 || rect.right > stageRect.right + 1 || rect.top < stageRect.top - 1 || rect.bottom > stageRect.bottom + 1) {
      issues.push(`Element outside stage bounds: "${htmlEl.textContent?.slice(0, 40)}"`);
    }
  }

  for (const img of stage.querySelectorAll('img')) {
    if (!img.complete || img.naturalWidth === 0) {
      issues.push(`Broken or unloaded image: ${img.getAttribute('src')}`);
    }
  }

  return { ok: issues.length === 0, issues };
}

function playPreviewSound(ctx: AudioContext, sound: MediaSoundName) {
  const now = ctx.currentTime;
  if (sound === 'tap') {
    tap(ctx, ctx.destination, now);
  } else if (sound === 'drum_pulse') {
    SOUNDS.death(ctx, ctx.destination, now);
  } else if (sound === 'sonic_logo') {
    tap(ctx, ctx.destination, now);
    tap(ctx, ctx.destination, now + 0.14);
    SOUNDS.night(ctx, ctx.destination, now + 0.48);
    SOUNDS.death(ctx, ctx.destination, now + 0.48);
    SOUNDS.wolves(ctx, ctx.destination, now + 0.72);
  } else {
    SOUNDS[sound](ctx, ctx.destination, now);
  }
}

function HeadlessRenderer({ options }: { options: RenderOptions }) {
  const [frame, setFrame] = useState(0);
  const comp = COMPOSITIONS[options.composition];
  const meta = useMemo(() => comp.getMeta(options), [comp, options]);

  useEffect(() => {
    window.__MEDIA_RENDER__ = {
      setFrame: async (nextFrame: number) => {
        flushSync(() => setFrame(nextFrame));
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      },
      getMeta: () => meta,
      checkOverflow: checkStageOverflow,
    };
    return () => {
      delete window.__MEDIA_RENDER__;
    };
  }, [meta]);

  return <>{comp.render(frame, options)}</>;
}

function StudioApp({ initial }: { initial: RenderOptions }) {
  const [options, setOptions] = useState<RenderOptions>(initial);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [scale, setScale] = useState(0.5);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const comp = COMPOSITIONS[options.composition];
  const meta = useMemo(() => comp.getMeta(options), [comp, options]);

  const recalcScale = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const availW = el.clientWidth - 40;
    const availH = el.clientHeight - 40;
    setScale(Math.min(1, availW / meta.width, availH / meta.height));
  }, [meta.width, meta.height]);

  useEffect(() => {
    recalcScale();
    window.addEventListener('resize', recalcScale);
    return () => window.removeEventListener('resize', recalcScale);
  }, [recalcScale]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    const stepMs = 1000 / FPS;

    const tick = (now: number) => {
      acc += now - lastTime;
      lastTime = now;
      if (acc >= stepMs) {
        const steps = Math.floor(acc / stepMs);
        acc -= steps * stepMs;
        setFrame(prev => {
          const next = (prev + steps) % meta.totalFrames;
          const ctx = audioCtxRef.current;
          if (ctx && ctx.state === 'running') {
            for (const cue of meta.audioCues) {
              if (cue.frame >= prev && cue.frame < prev + steps) {
                playPreviewSound(ctx, cue.sound);
              }
            }
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, meta]);

  const togglePlay = () => {
    if (!audioCtxRef.current && typeof AudioContext !== 'undefined') {
      audioCtxRef.current = new AudioContext();
    }
    audioCtxRef.current?.resume().catch(() => {});
    setPlaying(p => !p);
  };

  const formatTime = (f: number) => {
    const sec = f / FPS;
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(2).padStart(5, '0');
    return `${String(mins).padStart(2, '0')}:${rem}`;
  };

  return (
    <div className="studio-shell">
      <header className="studio-bar">
        <strong>WOODCUT MEDIA STUDIO</strong>

        <label>
          Composition
          <select
            value={options.composition}
            onChange={e => {
              const nextComp = e.target.value as CompositionId;
              setPlaying(false);
              setFrame(0);
              setOptions(prev => ({
                ...prev,
                composition: nextComp,
                format: COMPOSITIONS[nextComp].defaultFormat,
              }));
            }}
          >
            {Object.values(COMPOSITIONS).map(c => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </label>

        <label>
          Lang
          <select
            value={options.lang}
            onChange={e => setOptions(prev => ({ ...prev, lang: e.target.value as LanguageCode }))}
          >
            <option value="en">EN</option>
            <option value="tr">TR</option>
            <option value="de">DE</option>
            <option value="fr">FR</option>
          </select>
        </label>

        {options.composition === 'launch-trailer' && (
          <label>
            Opening
            <select
              value={options.opening}
              onChange={e => setOptions(prev => ({ ...prev, opening: e.target.value as TrailerOpening }))}
            >
              <option value="mechanic">Mechanic-First (Night Math)</option>
              <option value="emotion">Emotion-First (Trust)</option>
            </select>
          </label>
        )}

        {options.composition === 'role-spotlight' && (
          <label>
            Role
            <select
              value={options.role}
              onChange={e => setOptions(prev => ({ ...prev, role: e.target.value as RoleId }))}
            >
              {(Object.keys(ROLES) as RoleId[]).map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
        )}

        <button
          type="button"
          data-active={options.showSafeZones}
          onClick={() => setOptions(prev => ({ ...prev, showSafeZones: !prev.showSafeZones }))}
        >
          Safe Zones
        </button>

        <a
          href="/audio-studio.html"
          style={{
            marginLeft: 'auto',
            padding: '6px 12px',
            border: '2px solid #e2574c',
            color: '#e2574c',
            textDecoration: 'none',
            fontWeight: 700,
          }}
        >
          Audio Studio
        </a>
      </header>

      <main className="studio-viewport" ref={viewportRef}>
        <div
          style={{
            width: `${meta.width * scale}px`,
            height: `${meta.height * scale}px`,
            overflow: 'hidden',
          }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {comp.render(frame, options)}
          </div>
        </div>
      </main>

      <footer className="studio-timeline">
        <button type="button" onClick={togglePlay}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setFrame(0); }}>
          Reset
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, meta.totalFrames - 1)}
          value={frame}
          onChange={e => {
            setPlaying(false);
            setFrame(Number(e.target.value));
          }}
        />
        <span className="studio-timecode">
          f{frame}/{meta.totalFrames} · {formatTime(frame)}
        </span>
      </footer>
    </div>
  );
}

const { isRender, initial } = parseOptions();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isRender ? <HeadlessRenderer options={initial} /> : <StudioApp initial={initial} />}
  </StrictMode>
);
