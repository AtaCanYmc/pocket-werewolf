import { FONTS } from '../tokens';

interface PhoneFrameProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  label?: string;
  accentRed?: boolean;
}

/**
 * Crisp woodcut phone frame — hard 4px ink border, zero rounded corners, zero shadows.
 */
export function PhoneFrame({ src, alt, width, height, label, accentRed = false }: PhoneFrameProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', width: `${width}px` }}>
      {label && (
        <div
          style={{
            width: '100%',
            padding: '8px 14px',
            background: accentRed ? 'var(--red)' : 'var(--ink)',
            color: accentRed ? 'var(--on-red)' : 'var(--paper)',
            fontFamily: FONTS.body,
            fontSize: '22px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textAlign: 'center',
            boxSizing: 'border-box',
          }}
        >
          {label}
        </div>
      )}
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          border: `6px solid ${accentRed ? 'var(--red)' : 'var(--ink)'}`,
          background: 'var(--paper)',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        <img
          src={src}
          alt={alt}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
          }}
        />
      </div>
    </div>
  );
}

interface TvFrameProps {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export function TvFrame({ src, alt, width, height }: TvFrameProps) {
  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        border: '8px solid var(--ink)',
        background: 'var(--paper)',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <img
        src={src}
        alt={alt}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
    </div>
  );
}
