import type { ReactNode } from 'react';
import { SAFE_ZONES_9_16 } from '../tokens';

interface WoodcutStageProps {
  width: number;
  height: number;
  phase: 'day' | 'night';
  showSafeZones?: boolean;
  /** Without the border, for a picture that goes on in the next post */
  isBorderless?: boolean;
  children: ReactNode;
}

/**
 * Exact pixel-locked Woodcut Almanac stage.
 * Uses data-phase to invert --ink / --paper / --red identically to the game.
 */
export function WoodcutStage({ width, height, phase, showSafeZones = false, isBorderless = false, children }: WoodcutStageProps) {
  const isVertical = height > width;

  return (
    <div
      data-stage=""
      data-phase={phase === 'night' ? 'night' : 'day'}
      className="woodcut-root"
      style={{
        position: 'relative',
        width: `${width}px`,
        height: `${height}px`,
        overflow: 'hidden',
        boxSizing: 'border-box',
        background: 'var(--paper)',
        color: 'var(--ink)',
        userSelect: 'none',
      }}
    >
      {/* Subtle press border framing the printed page */}
      {!isBorderless && (
        <div
          style={{
            position: 'absolute',
            inset: '18px',
            border: '4px solid var(--ink)',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        />
      )}

      {children}

      {/* Optional studio-only safe-zone guide for 9:16 social platforms */}
      {showSafeZones && isVertical && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 50,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: `${SAFE_ZONES_9_16.top}px`,
              bottom: `${SAFE_ZONES_9_16.bottom}px`,
              left: `${SAFE_ZONES_9_16.left}px`,
              right: `${SAFE_ZONES_9_16.right}px`,
              border: '3px dashed var(--red)',
            }}
          />
        </div>
      )}
    </div>
  );
}
