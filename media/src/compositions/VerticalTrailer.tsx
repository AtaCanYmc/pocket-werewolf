import type { RoleId } from '@/types/game';
import RoleCut from '@/woodcut/RoleCut';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { SubtitleBar } from '../components/SubtitleBar';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy } from '../copy';
import { captureUrl, FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions, SubtitleCue } from '../types';

const ROLES_BURST: RoleId[] = ['Seer', 'Werewolf', 'Jester', 'WhiteWolf', 'Hunter', 'Witch'];

export function getVerticalTrailerMeta(options: RenderOptions, seconds: 15 | 30): CompositionMeta {
  const copy = getMarketingCopy(options.lang);
  const spec = FORMAT_SPECS['9:16'];
  const totalFrames = seconds * FPS;

  const audioCues: AudioCue[] = seconds === 15
    ? [
        { frame: 0, sound: 'night', gain: 0.9 },
        { frame: 36, sound: 'tap', gain: 0.85 },
        { frame: 90, sound: 'call', gain: 0.85 },
        { frame: 180, sound: 'drum_pulse', gain: 0.8 },
        { frame: 200, sound: 'tap', gain: 0.7 },
        { frame: 220, sound: 'tap', gain: 0.7 },
        { frame: 240, sound: 'tap', gain: 0.7 },
        { frame: 260, sound: 'tap', gain: 0.7 },
        { frame: 280, sound: 'tap', gain: 0.7 },
        { frame: 300, sound: 'dawn', gain: 0.9 },
        { frame: 330, sound: 'death', gain: 0.9 },
        { frame: 375, sound: 'sonic_logo', gain: 1.0 },
      ]
    : [
        { frame: 0, sound: 'night', gain: 0.9 },
        { frame: 40, sound: 'tap', gain: 0.85 },
        { frame: 75, sound: 'tap', gain: 0.85 },
        { frame: 180, sound: 'call', gain: 0.85 },
        { frame: 330, sound: 'night', gain: 0.85 },
        { frame: 390, sound: 'tap', gain: 0.7 },
        { frame: 420, sound: 'tap', gain: 0.7 },
        { frame: 450, sound: 'tap', gain: 0.7 },
        { frame: 510, sound: 'dawn', gain: 0.9 },
        { frame: 550, sound: 'death', gain: 0.95 },
        { frame: 660, sound: 'call', gain: 0.85 },
        { frame: 740, sound: 'death', gain: 0.85 },
        { frame: 825, sound: 'sonic_logo', gain: 1.0 },
      ];

  const subtitles: SubtitleCue[] = seconds === 15
    ? [
        { startFrame: 6, endFrame: 86, text: copy.mechHookTitle },
        { startFrame: 96, endFrame: 174, text: copy.tvTitle },
        { startFrame: 186, endFrame: 294, text: copy.rolesTitle },
        { startFrame: 306, endFrame: 370, text: copy.emoHookPunch },
      ]
    : [
        { startFrame: 6, endFrame: 170, text: `${copy.mechHookTitle} ${copy.mechHookSub}` },
        { startFrame: 188, endFrame: 320, text: copy.tvSub },
        { startFrame: 338, endFrame: 500, text: `${copy.rolesTitle} ${copy.rolesSub}` },
        { startFrame: 518, endFrame: 650, text: `${copy.dawnTitle} ${copy.dawnSub}` },
        { startFrame: 668, endFrame: 815, text: copy.flexTitle },
      ];

  return {
    id: seconds === 15 ? 'vertical-trailer-15' : 'vertical-trailer-30',
    title: `Vertical Trailer (${seconds}s)`,
    fps: FPS,
    totalFrames,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: seconds === 15 ? 420 : 870,
    audioCues,
    subtitles,
    requiredCaptures: ['phone-night-wolf', 'phone-night-villager', 'tv-lobby', 'phone-dawn', 'phone-voting'],
  };
}

export function VerticalTrailer({ frame, options, seconds }: { frame: number; options: RenderOptions; seconds: 15 | 30 }) {
  const copy = getMarketingCopy(options.lang);
  const meta = getVerticalTrailerMeta(options, seconds);
  const lang = options.lang;
  const endStart = meta.totalFrames - 75;

  // Map 15s and 30s beats cleanly into native 9:16 vertical layouts
  const isEnd = frame >= endStart;
  const beat = seconds === 15
    ? (frame < 90 ? 0 : frame < 180 ? 1 : frame < 300 ? 2 : frame < 375 ? 3 : 4)
    : (frame < 180 ? 0 : frame < 330 ? 1 : frame < 510 ? 2 : frame < 660 ? 3 : frame < 825 ? 4 : 5);

  const isNight = beat === 0 || beat === 2 || isEnd;

  return (
    <WoodcutStage width={meta.width} height={meta.height} phase={isNight ? 'night' : 'day'} showSafeZones={options.showSafeZones}>
      {/* Beat 0: Native vertical side-by-side night math phones */}
      {beat === 0 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '78px', fontWeight: 800, textAlign: 'center', lineHeight: 0.96 }}>
            {copy.nightMathHook}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <PhoneFrame src={captureUrl(lang, 'phone-night-wolf')} alt="Wolf phone" width={400} height={740} label={copy.wolfPhoneLabel} />
            <PhoneFrame src={captureUrl(lang, 'phone-night-villager')} alt="Villager phone" width={400} height={740} label={copy.villagerPhoneLabel} />
          </div>
        </div>
      )}

      {/* Beat 1: TV QR Table */}
      {beat === 1 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '84px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {copy.tvTitle}
          </h1>
          <TvFrame src={captureUrl(lang, 'tv-lobby')} alt="TV lobby" width={820} height={462} />
        </div>
      )}

      {/* Beat 2: Towering Vertical RoleCut Montage */}
      {beat === 2 && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '86px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {copy.rolesTitle}
          </h1>
          <div style={{ width: '520px', height: '720px' }}>
            <RoleCut role={ROLES_BURST[Math.floor(frame / 20) % ROLES_BURST.length]} />
          </div>
        </div>
      )}

      {/* Beat 3: Voting / Dawn Vertical Proof */}
      {beat === 3 && !isEnd && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '86px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {seconds === 15 ? copy.voteTitle : copy.dawnTitle}
          </h1>
          <PhoneFrame
            src={captureUrl(lang, seconds === 15 ? 'phone-voting' : 'phone-dawn')}
            alt="Gameplay screen"
            width={440}
            height={820}
            accentRed
          />
        </div>
      )}

      {/* Beat 4 (30s only): Voting + Flex */}
      {seconds === 30 && beat === 4 && !isEnd && (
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
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '82px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95 }}>
            {copy.voteTitle}
          </h1>
          <PhoneFrame src={captureUrl(lang, 'phone-voting')} alt="Voting screen" width={440} height={820} accentRed />
        </div>
      )}

      {isEnd && <SonicLogoEndcard localFrame={frame - endStart} badgeText={copy.ctaBadge} isVertical />}
      {!isEnd && <SubtitleBar frame={frame} subtitles={meta.subtitles} isVertical />}
      {/* Beside the scenes and not in them, so that a wipe covers the whole page. The first frame has none: a feed shows it still. */}
      <KnifeWipe localFrame={frame - (seconds === 15 ? 90 : 180)} durationFrames={10} />
      <KnifeWipe localFrame={frame - (seconds === 15 ? 180 : 330)} durationFrames={10} />
      <KnifeWipe localFrame={frame - (seconds === 15 ? 300 : 510)} durationFrames={10} />
      <KnifeWipe localFrame={frame - 660} durationFrames={10} />
    </WoodcutStage>
  );
}
