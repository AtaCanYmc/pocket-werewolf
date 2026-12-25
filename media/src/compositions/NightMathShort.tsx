import { PhoneFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { SubtitleBar } from '../components/SubtitleBar';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy } from '../copy';
import { captureUrl, FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions, SubtitleCue } from '../types';

const TOTAL_FRAMES = 660; // 22s @ 30fps

export function getNightMathMeta(options: RenderOptions): CompositionMeta {
  const copy = getMarketingCopy(options.lang);
  const spec = FORMAT_SPECS['9:16'];

  const audioCues: AudioCue[] = [
    { frame: 0, sound: 'night', gain: 0.9 },
    { frame: 45, sound: 'tap', gain: 0.85 },
    { frame: 75, sound: 'tap', gain: 0.85 },
    { frame: 150, sound: 'drum_pulse', gain: 0.85 },
    { frame: 240, sound: 'dawn', gain: 0.9 },
    { frame: 330, sound: 'tap', gain: 0.8 },
    { frame: 375, sound: 'tap', gain: 0.8 },
    { frame: 465, sound: 'call', gain: 0.85 },
    { frame: 585, sound: 'sonic_logo', gain: 1.0 },
  ];

  const subtitles: SubtitleCue[] = [
    { startFrame: 6, endFrame: 145, text: copy.nightMathHook },
    { startFrame: 155, endFrame: 235, text: copy.nightMathReveal },
    { startFrame: 248, endFrame: 455, text: copy.nightMathProof },
    { startFrame: 472, endFrame: 578, text: copy.nightMathClose },
  ];

  return {
    id: 'night-math',
    title: 'Everyone Looks Innocent — Night Math',
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: 60,
    audioCues,
    subtitles,
    requiredCaptures: ['phone-night-wolf', 'phone-night-villager'],
  };
}

export function NightMathShort({ frame, options }: { frame: number; options: RenderOptions }) {
  const copy = getMarketingCopy(options.lang);
  const meta = getNightMathMeta(options);
  const lang = options.lang;

  const isEnd = frame >= 585;
  const isDayExplain = frame >= 240 && frame < 465;

  return (
    <WoodcutStage width={meta.width} height={meta.height} phase={isDayExplain ? 'day' : 'night'} showSafeZones={options.showSafeZones}>
      {/* 0..150: Hook — Two identical dark night phones without labels */}
      {frame < 150 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '84px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {copy.nightMathHook}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <PhoneFrame src={captureUrl(lang, 'phone-night-wolf')} alt="Player A night screen" width={400} height={740} />
            <PhoneFrame src={captureUrl(lang, 'phone-night-villager')} alt="Player B night screen" width={400} height={740} />
          </div>
        </div>
      )}

      {/* 150..240: Hard slam reveal */}
      {frame >= 150 && frame < 240 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '124px', fontWeight: 800, textAlign: 'center', color: 'var(--red)', lineHeight: 0.95 }}>
            {copy.nightMathReveal}
          </h1>
        </div>
      )}

      {/* 240..465: Day inversion — Labeled proof */}
      {frame >= 240 && frame < 465 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '74px', fontWeight: 800, textAlign: 'center', lineHeight: 0.96 }}>
            {copy.mechHookTitle}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <PhoneFrame src={captureUrl(lang, 'phone-night-wolf')} alt="Werewolf" width={400} height={720} label={copy.wolfPhoneLabel} accentRed />
            <PhoneFrame src={captureUrl(lang, 'phone-night-villager')} alt="Villager" width={400} height={720} label={copy.villagerPhoneLabel} />
          </div>
        </div>
      )}

      {/* 465..585: Night punchline */}
      {frame >= 465 && frame < 585 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '96px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {copy.mechHookPunch}
          </h1>
          <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '36px', fontWeight: 700, textAlign: 'center' }}>
            {copy.nightMathClose}
          </p>
        </div>
      )}

      {isEnd && <SonicLogoEndcard localFrame={frame - 585} badgeText={copy.ctaBadge} isVertical />}
      {!isEnd && <SubtitleBar frame={frame} subtitles={meta.subtitles} isVertical />}
      {/* Beside the scenes and not in them, so that a wipe covers the whole page. The first frame has none: a feed shows it still. */}
      <KnifeWipe localFrame={frame - 150} durationFrames={8} />
      <KnifeWipe localFrame={frame - 240} durationFrames={10} />
      <KnifeWipe localFrame={frame - 465} durationFrames={8} />
    </WoodcutStage>
  );
}
