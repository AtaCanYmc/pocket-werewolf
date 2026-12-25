import { FONTS } from '../tokens';
import type { SubtitleCue } from '../types';

interface SubtitleBarProps {
  frame: number;
  subtitles: SubtitleCue[];
  isVertical: boolean;
}

/**
 * High-contrast Woodcut subtitle bar positioned inside platform safe zones.
 */
export function SubtitleBar({ frame, subtitles, isVertical }: SubtitleBarProps) {
  const active = subtitles.find(s => frame >= s.startFrame && frame < s.endFrame);
  if (!active) return null;

  return (
    <div
      data-safe-content=""
      style={{
        position: 'absolute',
        left: isVertical ? '64px' : '140px',
        right: isVertical ? '160px' : '140px',
        bottom: isVertical ? '360px' : '54px',
        display: 'flex',
        justifyContent: 'center',
        zIndex: 25,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          padding: isVertical ? '16px 24px' : '14px 28px',
          background: 'var(--ink)',
          color: 'var(--paper)',
          border: '4px solid var(--paper)',
          fontFamily: FONTS.body,
          fontSize: isVertical ? '34px' : '32px',
          fontWeight: 700,
          lineHeight: 1.25,
          textAlign: 'center',
          maxWidth: '100%',
          overflowWrap: 'break-word',
        }}
      >
        {active.text}
      </div>
    </div>
  );
}
