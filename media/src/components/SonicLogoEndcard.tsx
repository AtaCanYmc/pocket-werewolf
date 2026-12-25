import WolfAndSun from '@/woodcut/WolfAndSun';
import { FONTS, GAME_FACTS } from '../tokens';
import { KnifeWipe } from './KnifeWipe';

interface SonicLogoEndcardProps {
  /** Local frame within the 75-frame (2.5s) Sonic Logo sequence. */
  localFrame: number;
  badgeText: string;
  isVertical: boolean;
}

/**
 * 2.5-second Pocket Werewolf Sonic Logo lockup:
 * - f0..f11: 4-step knife wipe in
 * - f12..f21: WolfAndSun artwork locks on beat
 * - f22..f74: Grenze Gotisch title + live play URL + badge
 */
export function SonicLogoEndcard({ localFrame, badgeText, isVertical }: SonicLogoEndcardProps) {
  const showTitle = localFrame >= 14;
  const showUrl = localFrame >= 24;

  return (
    <div
      data-safe-content=""
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isVertical ? '160px 160px 360px 64px' : '72px 120px',
        gap: isVertical ? '28px' : '24px',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          width: isVertical ? '540px' : '460px',
          height: isVertical ? '420px' : '360px',
          overflow: 'hidden',
          border: '6px solid var(--ink)',
          background: 'var(--paper)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <WolfAndSun hasWolf={localFrame >= 6} />
      </div>

      {showTitle && (
        <h1
          style={{
            margin: 0,
            fontFamily: FONTS.display,
            fontWeight: 800,
            fontSize: isVertical ? '104px' : '116px',
            lineHeight: 0.92,
            textAlign: 'center',
            color: 'var(--ink)',
          }}
        >
          Pocket Werewolf
        </h1>
      )}

      {showUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              padding: '12px 28px',
              background: 'var(--red)',
              color: 'var(--on-red)',
              fontFamily: FONTS.body,
              fontSize: isVertical ? '30px' : '34px',
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            {GAME_FACTS.playUrl}
          </div>
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: isVertical ? '26px' : '28px',
              fontWeight: 700,
              color: 'var(--ink)',
              textAlign: 'center',
            }}
          >
            {badgeText}
          </div>
        </div>
      )}

      <KnifeWipe localFrame={localFrame} durationFrames={12} />
    </div>
  );
}
