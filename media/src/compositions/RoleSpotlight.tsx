import { ROLES } from '@/config/roles';
import { FACTION_MARKS } from '@/woodcut/cuts';
import RoleCut from '@/woodcut/RoleCut';
import { PhoneFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { SubtitleBar } from '../components/SubtitleBar';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy, getRoleInfo } from '../copy';
import { captureUrl, FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions, SubtitleCue } from '../types';

const TOTAL_FRAMES = 600; // 20s @ 30fps

export function getRoleSpotlightMeta(options: RenderOptions): CompositionMeta {
  const info = getRoleInfo(options.lang, options.role);
  const spec = FORMAT_SPECS['9:16'];
  const gameplayCapture = options.role === 'Jester' ? 'phone-voting' : 'phone-night-wolf';

  const audioCues: AudioCue[] = [
    { frame: 0, sound: 'night', gain: 0.9 },
    { frame: 75, sound: 'call', gain: 0.85 },
    { frame: 255, sound: 'dawn', gain: 0.85 },
    { frame: 390, sound: options.role === 'Jester' ? 'alone' : 'death', gain: 0.9 },
    { frame: 525, sound: 'sonic_logo', gain: 1.0 },
  ];

  const subtitles: SubtitleCue[] = [
    { startFrame: 6, endFrame: 70, text: info.hook },
    { startFrame: 84, endFrame: 248, text: info.desc },
    { startFrame: 264, endFrame: 518, text: info.tactic },
  ];

  return {
    id: 'role-spotlight',
    title: `Role Spotlight — ${options.role}`,
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: 120,
    audioCues,
    subtitles,
    requiredCaptures: [gameplayCapture],
  };
}

export function RoleSpotlight({ frame, options }: { frame: number; options: RenderOptions }) {
  const copy = getMarketingCopy(options.lang);
  const info = getRoleInfo(options.lang, options.role);
  const meta = getRoleSpotlightMeta(options);
  const team = ROLES[options.role].team;
  const gameplayCapture = options.role === 'Jester' ? 'phone-voting' : 'phone-night-wolf';

  const isEnd = frame >= 525;
  const isDay = frame >= 255 && frame < 390;

  return (
    <WoodcutStage width={meta.width} height={meta.height} phase={isDay ? 'day' : 'night'} showSafeZones={options.showSafeZones}>
      {/* 0..75: Hook — Closed almanac page + 2s hook */}
      {frame < 75 && (
        <div
          data-safe-content=""
          style={{
            position: 'absolute',
            inset: '150px 160px 440px 64px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '40px',
          }}
        >
          <div
            style={{
              width: '440px',
              height: '600px',
              border: '8px solid var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '32px',
              boxSizing: 'border-box',
            }}
          >
            <span style={{ fontFamily: FONTS.display, fontSize: '64px', fontWeight: 800, textAlign: 'center' }}>
              {copy.roleSecretPrompt}
            </span>
          </div>
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '72px', fontWeight: 800, textAlign: 'center', lineHeight: 0.98 }}>
            {info.hook}
          </h1>
        </div>
      )}

      {/* 75..255: Live Vector RoleCut Reveal */}
      {frame >= 75 && frame < 255 && (
        <div
          data-safe-content=""
          style={{
            position: 'absolute',
            inset: '150px 160px 440px 64px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '24px',
          }}
        >
          <div style={{ width: '480px', height: '670px' }}>
            <RoleCut role={options.role} />
          </div>
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '96px', fontWeight: 800, textAlign: 'center', lineHeight: 0.94 }}>
            {info.name}
          </h1>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', fontFamily: FONTS.body, fontSize: '32px', fontWeight: 700 }}>
            <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d={FACTION_MARKS[team]} />
            </svg>
            <span>{info.teamLabel}</span>
          </div>
        </div>
      )}

      {/* 255..390: Day Gameplay Proof */}
      {frame >= 255 && frame < 390 && (
        <div
          data-safe-content=""
          style={{
            position: 'absolute',
            inset: '150px 160px 440px 64px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '28px',
          }}
        >
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '80px', fontWeight: 800, textAlign: 'center', lineHeight: 0.96 }}>
            {info.name}
          </h1>
          <PhoneFrame src={captureUrl(options.lang, gameplayCapture)} alt={`${options.role} gameplay`} width={440} height={800} accentRed />
        </div>
      )}

      {/* 390..525: Tactical Punchline */}
      {frame >= 390 && frame < 525 && (
        <div
          data-safe-content=""
          style={{
            position: 'absolute',
            inset: '150px 160px 440px 64px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '32px',
          }}
        >
          <div style={{ width: '320px', height: '446px' }}>
            <RoleCut role={options.role} />
          </div>
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '76px', fontWeight: 800, textAlign: 'center', lineHeight: 0.98, color: 'var(--red)' }}>
            {info.tactic}
          </h1>
        </div>
      )}

      {isEnd && <SonicLogoEndcard localFrame={frame - 525} badgeText={copy.ctaBadge} isVertical />}
      {!isEnd && <SubtitleBar frame={frame} subtitles={meta.subtitles} isVertical />}
      {/* Beside the scenes and not in them, so that a wipe covers the whole page. The first frame has none: a feed shows it still. */}
      <KnifeWipe localFrame={frame - 75} durationFrames={12} />
      <KnifeWipe localFrame={frame - 255} durationFrames={10} />
      <KnifeWipe localFrame={frame - 390} durationFrames={8} />
    </WoodcutStage>
  );
}
