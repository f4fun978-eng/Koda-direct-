import { memo, type CSSProperties } from 'react';
import type { StoreBackdropStyle } from '../types/store';

interface StoreBackdropProps {
  accentHex: string;
  secondaryHex?: string;
  backdropStyle?: StoreBackdropStyle;
  theme: 'light' | 'dark';
}

interface SnowflakeSpec {
  left: string;
  size: number;
  dur: string;
  delay: string;
  drift: string;
  spin: string;
  opacity: number;
}

// Deterministic falling crystal snowflakes (zero runtime Math.random(), pure GPU compositor)
const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: 36 }, (_, i) => {
  const leftPct = ((i * 19.7 + (i % 5) * 4.3) % 98) + 1;
  const size = 12 + (i % 4) * 4;
  const durSec = 9 + (i % 6) * 1.6;
  const delaySec = -((i * 1.85) % 16);
  const driftPx = (i % 2 === 0 ? 1 : -1) * (22 + (i % 5) * 14);
  const spinDeg = i % 2 === 0 ? 220 : -220;
  const opacity = 0.42 + (i % 4) * 0.12;
  return {
    left: `${leftPct.toFixed(1)}%`,
    size,
    dur: `${durSec.toFixed(1)}s`,
    delay: `${delaySec.toFixed(1)}s`,
    drift: `${driftPx}px`,
    spin: `${spinDeg}deg`,
    opacity: Math.min(0.88, opacity),
  };
});

function CrystalSnowflakeSvg({ color, size }: { color: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.65"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="3.34" y1="7" x2="20.66" y2="17" />
      <line x1="3.34" y1="17" x2="20.66" y2="7" />
      <path d="M 9.2 4.8 L 12 7.2 L 14.8 4.8" />
      <path d="M 9.2 19.2 L 12 16.8 L 14.8 19.2" />
      <path d="M 4.4 10.6 L 7.4 9.3 L 6.6 6.2" />
      <path d="M 19.6 13.4 L 16.6 14.7 L 17.4 17.8" />
    </svg>
  );
}

/**
 * GPU-composited architectural studio backdrop with falling crystal snowflakes only.
 */
export const StoreBackdrop = memo(function StoreBackdrop({
  accentHex,
  secondaryHex = '#2F4F44',
  backdropStyle = 'blueprint',
  theme,
}: StoreBackdropProps) {
  const isDark = theme === 'dark';
  const flakeColor = isDark ? 'rgba(244, 248, 255, 0.72)' : 'rgba(148, 163, 184, 0.55)';

  return (
    <div
      data-testid="store-backdrop"
      data-backdrop-style={backdropStyle}
      aria-hidden="true"
      className="kova-gpu-backdrop pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden"
    >
      {/* Clean Gallery White / Obsidian Surface */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{ backgroundColor: isDark ? '#0B0B0D' : '#FAFAFB' }}
      />

      {/* Subtle Ambient Light Pool */}
      {backdropStyle === 'glow' && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            backgroundImage: isDark
              ? `radial-gradient(50% 42% at 80% 10%, ${accentHex}2E 0%, transparent 70%),
                 radial-gradient(45% 40% at 15% 85%, ${secondaryHex}22 0%, transparent 70%)`
              : `radial-gradient(50% 42% at 80% 10%, ${accentHex}14 0%, transparent 70%),
                 radial-gradient(45% 40% at 15% 85%, ${secondaryHex}10 0%, transparent 70%)`,
          }}
        />
      )}

      {/* Subtle Gallery Dot Field (replaces busy drafting arcs) */}
      {backdropStyle === 'blueprint' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(rgba(244, 244, 246, 0.055) 1px, transparent 1px)'
              : 'radial-gradient(rgba(17, 17, 19, 0.045) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      )}

      {/* Crystal Snowflakes Only (No Holiday Cards, Ornaments, or Extra Elements) */}
      <div className="absolute inset-0 overflow-hidden">
        {SNOWFLAKES.map((flake, idx) => (
          <span
            key={`flake-${idx}`}
            className="kova-snow-crystal"
            style={
              {
                left: flake.left,
                '--snow-dur': flake.dur,
                '--snow-delay': flake.delay,
                '--snow-drift': flake.drift,
                '--snow-spin': flake.spin,
                '--snow-opacity': String(flake.opacity),
              } as CSSProperties
            }
          >
            <CrystalSnowflakeSvg color={flakeColor} size={flake.size} />
          </span>
        ))}
      </div>
    </div>
  );
});
