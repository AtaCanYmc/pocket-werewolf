import WolfAndSun from '@/woodcut/WolfAndSun';
import { WoodcutStage } from '../components/WoodcutStage';
import { getMarketingCopy } from '../copy';
import { FONTS, FORMAT_SPECS, FPS } from '../tokens';
import type { CompositionMeta, RenderOptions } from '../types';

export function getThumbnailMeta(options: RenderOptions): CompositionMeta {
  const spec = options.format === 'thumb-short' ? FORMAT_SPECS['thumb-short'] : FORMAT_SPECS['thumb-yt'];
  return {
    id: 'thumbnail',
    title: `Thumbnail (${options.format})`,
    fps: FPS,
    totalFrames: 1,
    width: spec.width,
    height: spec.height,
    thumbnailFrame: 0,
    audioCues: [],
    subtitles: [],
    requiredCaptures: [],
  };
}

export function Thumbnail({ options }: { frame: number; options: RenderOptions }) {
  const copy = getMarketingCopy(options.lang);
  const meta = getThumbnailMeta(options);
  const isVertical = meta.height > meta.width;

  return (
    <WoodcutStage width={meta.width} height={meta.height} phase="night" showSafeZones={options.showSafeZones}>
      <div
        data-safe-content=""
        style={{
          position: 'absolute',
          inset: isVertical ? '160px 160px 360px 64px' : '56px 72px',
          display: 'grid',
          gridTemplateColumns: isVertical ? '1fr' : '1.15fr 0.85fr',
          alignItems: 'center',
          gap: isVertical ? '36px' : '48px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', alignItems: isVertical ? 'center' : 'flex-start' }}>
          <div
            style={{
              padding: '8px 18px',
              background: 'var(--red)',
              color: 'var(--on-red)',
              fontFamily: FONTS.body,
              fontSize: isVertical ? '28px' : '24px',
              fontWeight: 700,
              letterSpacing: '0.06em',
            }}
          >
            POCKET WEREWOLF
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: FONTS.display,
              fontSize: isVertical ? '118px' : '112px',
              fontWeight: 800,
              lineHeight: 0.92,
              textAlign: isVertical ? 'center' : 'left',
            }}
          >
            {copy.thumbHeadline}
          </h1>
          <p
            style={{
              margin: 0,
              fontFamily: FONTS.body,
              fontSize: isVertical ? '34px' : '28px',
              fontWeight: 700,
              textAlign: isVertical ? 'center' : 'left',
            }}
          >
            {copy.thumbSub}
          </p>
        </div>

        <div
          style={{
            width: isVertical ? '620px' : '480px',
            height: isVertical ? '520px' : '480px',
            marginInline: 'auto',
            border: '6px solid var(--ink)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <WolfAndSun hasWolf />
        </div>
      </div>
    </WoodcutStage>
  );
}
