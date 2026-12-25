import type { RoleId } from '@/types/game';
import Head from '@/woodcut/Head';
import RoleCut from '@/woodcut/RoleCut';
import { PhoneFrame, TvFrame } from '../components/DeviceFrames';
import { KnifeWipe } from '../components/KnifeWipe';
import { SonicLogoEndcard } from '../components/SonicLogoEndcard';
import { SubtitleBar } from '../components/SubtitleBar';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy } from '../copy';
import { captureUrl, FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { AudioCue, CompositionMeta, RenderOptions, SubtitleCue } from '../types';

const TOTAL_FRAMES = 1440; // 48s @ 30fps

const MONTAGE_ROLES: RoleId[] = [
  'Seer', 'Werewolf', 'Witch', 'Hunter', 'Jester', 'WhiteWolf', 'AlphaWolf', 'Cupid',
];

const CAST_HEADS = [
  { id: 'Ada', avatar: '👨‍🌾' },
  { id: 'Bora', avatar: '🕵️' },
  { id: 'Cem', avatar: '🌙' },
  { id: 'Deniz', avatar: '👑' },
  { id: 'Ece', avatar: '🔮' },
];

export function getLaunchTrailerMeta(options: RenderOptions): CompositionMeta {
  const copy = getMarketingCopy(options.lang);
  const spec = FORMAT_SPECS['16:9'];
  const isMechanic = options.opening === 'mechanic';

  const audioCues: AudioCue[] = [
    { frame: 0, sound: 'night', gain: 0.9 },
    ...(isMechanic
      ? [
          { frame: 36, sound: 'tap' as const, gain: 0.85 },
          { frame: 58, sound: 'tap' as const, gain: 0.85 },
          { frame: 90, sound: 'drum_pulse' as const, gain: 0.8 },
        ]
      : [
          { frame: 54, sound: 'death' as const, gain: 0.95 },
          { frame: 90, sound: 'drum_pulse' as const, gain: 0.85 },
        ]),
    { frame: 180, sound: 'call', gain: 0.85 },
    { frame: 240, sound: 'tap', gain: 0.6 },
    { frame: 270, sound: 'tap', gain: 0.6 },
    { frame: 300, sound: 'tap', gain: 0.6 },
    { frame: 360, sound: 'night', gain: 0.85 },
    { frame: 410, sound: 'tap', gain: 0.7 },
    { frame: 430, sound: 'tap', gain: 0.7 },
    { frame: 450, sound: 'tap', gain: 0.7 },
    { frame: 470, sound: 'tap', gain: 0.7 },
    { frame: 490, sound: 'tap', gain: 0.7 },
    { frame: 510, sound: 'tap', gain: 0.7 },
    { frame: 540, sound: 'drum_pulse', gain: 0.75 },
    { frame: 600, sound: 'tap', gain: 0.75 },
    { frame: 645, sound: 'tap', gain: 0.75 },
    { frame: 690, sound: 'drum_pulse', gain: 0.75 },
    { frame: 750, sound: 'dawn', gain: 0.9 },
    { frame: 790, sound: 'death', gain: 0.95 },
    { frame: 900, sound: 'call', gain: 0.85 },
    { frame: 960, sound: 'tap', gain: 0.7 },
    { frame: 1005, sound: 'tap', gain: 0.7 },
    { frame: 1080, sound: 'death', gain: 0.9 },
    { frame: 1130, sound: 'alone', gain: 0.8 },
    { frame: 1180, sound: 'drum_pulse', gain: 0.8 },
    { frame: 1230, sound: 'dawn', gain: 0.85 },
    { frame: 1290, sound: 'tap', gain: 0.65 },
    { frame: 1365, sound: 'sonic_logo', gain: 1.0 },
  ];

  const subtitles: SubtitleCue[] = [
    ...(isMechanic
      ? [
          { startFrame: 6, endFrame: 86, text: copy.mechHookTitle },
          { startFrame: 94, endFrame: 174, text: copy.mechHookSub },
        ]
      : [
          { startFrame: 6, endFrame: 86, text: copy.emoHookTitle },
          { startFrame: 94, endFrame: 174, text: copy.emoHookPunch },
        ]),
    { startFrame: 188, endFrame: 350, text: copy.tvSub },
    { startFrame: 368, endFrame: 530, text: `${copy.rolesTitle} ${copy.rolesSub}` },
    { startFrame: 548, endFrame: 740, text: copy.nightSub },
    { startFrame: 758, endFrame: 890, text: `${copy.dawnTitle} ${copy.dawnSub}` },
    { startFrame: 908, endFrame: 1070, text: `${copy.voteTitle} ${copy.voteSub}` },
    { startFrame: 1088, endFrame: 1220, text: copy.twistsTitle },
    { startFrame: 1238, endFrame: 1358, text: copy.flexTitle },
  ];

  return {
    id: 'launch-trailer',
    title: `Launch Trailer (${options.opening})`,
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: 1410,
    audioCues,
    subtitles,
    requiredCaptures: [
      'tv-lobby',
      'phone-role-seer',
      'phone-night-wolf',
      'phone-night-villager',
      'phone-dawn',
      'tv-dawn',
      'phone-voting',
      'tv-voting',
      'phone-hunter',
    ],
  };
}

export function LaunchTrailer({ frame, options }: { frame: number; options: RenderOptions }) {
  const copy = getMarketingCopy(options.lang);
  const meta = getLaunchTrailerMeta(options);
  const isNight =
    frame < 180 ||
    (frame >= 360 && frame < 750) ||
    (frame >= 1080 && frame < 1230) ||
    frame >= 1365;

  const lang = options.lang;

  return (
    <WoodcutStage width={meta.width} height={meta.height} phase={isNight ? 'night' : 'day'} showSafeZones={options.showSafeZones}>
      {/* Act 1 (0..180): Opening Variant A (Mechanic) or B (Emotion) */}
      {frame < 180 && options.opening === 'mechanic' && (
        <div
          style={{
            position: 'absolute',
            inset: '48px 96px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            alignItems: 'center',
            gap: '72px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <PhoneFrame
              src={captureUrl(lang, 'phone-night-wolf')}
              alt="Werewolf night screen"
              width={360}
              height={700}
              label={copy.wolfPhoneLabel}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <PhoneFrame
              src={captureUrl(lang, 'phone-night-villager')}
              alt="Sleeping villager math screen"
              width={360}
              height={700}
              label={copy.villagerPhoneLabel}
            />
          </div>
          <KnifeWipe localFrame={frame} durationFrames={10} />
          {frame >= 90 && <KnifeWipe localFrame={frame - 90} durationFrames={8} direction="left" />}
        </div>
      )}

      {frame < 180 && options.opening === 'emotion' && (
        <div
          style={{
            position: 'absolute',
            inset: '64px 120px 140px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '48px',
          }}
        >
          {frame < 90 ? (
            <>
              <div style={{ display: 'flex', gap: '42px', alignItems: 'center' }}>
                {CAST_HEADS.map((person, i) => (
                  <div key={person.id} style={{ width: '180px', height: '170px', borderBottom: '6px solid var(--ink)', paddingBottom: '12px' }}>
                    <Head id={person.id} avatar={person.avatar} isAlive={!(i === 2 && frame >= 54)} />
                  </div>
                ))}
              </div>
              <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '92px', fontWeight: 800, textAlign: 'center', lineHeight: 0.96 }}>
                {copy.emoHookTitle}
              </h1>
            </>
          ) : (
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '124px', fontWeight: 800, textAlign: 'center', lineHeight: 0.95, color: 'var(--red)' }}>
              {copy.emoHookPunch}
            </h1>
          )}
          <KnifeWipe localFrame={frame} durationFrames={10} />
          {frame >= 90 && <KnifeWipe localFrame={frame - 90} durationFrames={10} />}
        </div>
      )}

      {/* Act 2 (180..360): TV Village Square + QR */}
      {frame >= 180 && frame < 360 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 96px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 1.45fr',
            alignItems: 'center',
            gap: '56px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '88px', fontWeight: 800, lineHeight: 0.95 }}>
              {copy.tvTitle}
            </h1>
            <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '34px', fontWeight: 700, lineHeight: 1.3 }}>
              {copy.tvSub}
            </p>
          </div>
          <TvFrame src={captureUrl(lang, 'tv-lobby')} alt="TV lobby with QR code" width={980} height={552} />
          <KnifeWipe localFrame={frame - 180} durationFrames={12} />
        </div>
      )}

      {/* Act 3 (360..540): Secret Role Reveal & 21-Role Woodcut Montage */}
      {frame >= 360 && frame < 540 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 110px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            alignItems: 'center',
            gap: '64px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '96px', fontWeight: 800, lineHeight: 0.95 }}>
              {copy.rolesTitle}
            </h1>
            <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '34px', fontWeight: 700, lineHeight: 1.3 }}>
              {copy.rolesSub}
            </p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {frame < 410 ? (
              <PhoneFrame src={captureUrl(lang, 'phone-role-seer')} alt="Seer secret role" width={360} height={700} />
            ) : (
              <div style={{ width: '430px', height: '600px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RoleCut role={MONTAGE_ROLES[Math.floor((frame - 410) / 16) % MONTAGE_ROLES.length]} />
              </div>
            )}
          </div>
          <KnifeWipe localFrame={frame - 360} durationFrames={12} />
        </div>
      )}

      {/* Act 4 (540..750): Night Deception Proof */}
      {frame >= 540 && frame < 750 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 96px 140px',
            display: 'grid',
            gridTemplateColumns: '0.9fr 1fr 1fr',
            alignItems: 'center',
            gap: '40px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '92px', fontWeight: 800, lineHeight: 0.95 }}>
              {copy.nightTitle}
            </h1>
            <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '32px', fontWeight: 700, lineHeight: 1.35 }}>
              {copy.nightSub}
            </p>
          </div>
          <PhoneFrame src={captureUrl(lang, 'phone-night-wolf')} alt="Wolf night action" width={350} height={680} label={copy.wolfPhoneLabel} />
          <PhoneFrame src={captureUrl(lang, 'phone-night-villager')} alt="Villager night math" width={350} height={680} label={copy.villagerPhoneLabel} />
          <KnifeWipe localFrame={frame - 540} durationFrames={10} />
        </div>
      )}

      {/* Act 5 (750..900): Dawn & Death */}
      {frame >= 750 && frame < 900 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 96px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 1.5fr',
            alignItems: 'center',
            gap: '56px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '96px', fontWeight: 800, lineHeight: 0.95 }}>
              {copy.dawnTitle}
            </h1>
            <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '36px', fontWeight: 700, color: 'var(--red)' }}>
              {copy.dawnSub}
            </p>
          </div>
          <TvFrame src={captureUrl(lang, 'tv-dawn')} alt="TV dawn death announcement" width={960} height={540} />
          <KnifeWipe localFrame={frame - 750} durationFrames={12} />
        </div>
      )}

      {/* Act 6 (900..1080): Day Voting */}
      {frame >= 900 && frame < 1080 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 96px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 0.7fr 1.3fr',
            alignItems: 'center',
            gap: '40px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '92px', fontWeight: 800, lineHeight: 0.95 }}>
              {copy.voteTitle}
            </h1>
            <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: '32px', fontWeight: 700 }}>
              {copy.voteSub}
            </p>
          </div>
          <PhoneFrame src={captureUrl(lang, 'phone-voting')} alt="Phone voting screen" width={340} height={660} accentRed />
          <TvFrame src={captureUrl(lang, 'tv-voting')} alt="TV voting screen" width={740} height={416} />
          <KnifeWipe localFrame={frame - 900} durationFrames={10} />
        </div>
      )}

      {/* Act 7 (1080..1230): Rapid Twists */}
      {frame >= 1080 && frame < 1230 && (
        <div
          style={{
            position: 'absolute',
            inset: '56px 110px 140px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            alignItems: 'center',
            gap: '64px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '90px', fontWeight: 800, lineHeight: 0.95 }}>
              {frame < 1130 ? copy.twistHunter : frame < 1180 ? copy.twistJester : copy.twistWhiteWolf}
            </h1>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {frame < 1130 ? (
              <PhoneFrame src={captureUrl(lang, 'phone-hunter')} alt="Hunter shot screen" width={360} height={700} accentRed />
            ) : frame < 1180 ? (
              <div style={{ width: '430px', height: '600px' }}><RoleCut role="Jester" /></div>
            ) : (
              <div style={{ width: '430px', height: '600px' }}><RoleCut role="WhiteWolf" /></div>
            )}
          </div>
          <KnifeWipe localFrame={frame - 1080} durationFrames={8} />
          {frame >= 1130 && <KnifeWipe localFrame={frame - 1130} durationFrames={8} />}
          {frame >= 1180 && <KnifeWipe localFrame={frame - 1180} durationFrames={8} />}
        </div>
      )}

      {/* Act 8 (1230..1365): Party Flexibility */}
      {frame >= 1230 && frame < 1365 && (
        <div
          style={{
            position: 'absolute',
            inset: '72px 110px 150px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '48px',
          }}
        >
          <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: '96px', fontWeight: 800, lineHeight: 0.95, textAlign: 'center' }}>
            {copy.flexTitle}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '32px' }}>
            {copy.flexItems.map(item => (
              <div
                key={item}
                style={{
                  borderTop: '8px solid var(--ink)',
                  borderBottom: '8px solid var(--ink)',
                  padding: '32px 24px',
                  fontFamily: FONTS.body,
                  fontSize: '34px',
                  fontWeight: 700,
                  textAlign: 'center',
                }}
              >
                {item}
              </div>
            ))}
          </div>
          <KnifeWipe localFrame={frame - 1230} durationFrames={12} />
        </div>
      )}

      {/* Act 9 (1365..1440): 2.5s Sonic Logo Endcard */}
      {frame >= 1365 && (
        <SonicLogoEndcard localFrame={frame - 1365} badgeText={copy.ctaBadge} isVertical={false} />
      )}

      {frame < 1365 && <SubtitleBar frame={frame} subtitles={meta.subtitles} isVertical={false} />}
    </WoodcutStage>
  );
}
