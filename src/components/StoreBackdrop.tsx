import type { StoreBackdropStyle } from '../types/store';

interface StoreBackdropProps {
  accentHex: string;
  secondaryHex?: string;
  backdropStyle?: StoreBackdropStyle;
  theme: 'light' | 'dark';
}

/**
 * GPU-composited architectural atelier backdrop.
 * Mounted as a dedicated fixed layer (`contain: strict`, `translate3d(0,0,0)`)
 * so scrolling never triggers full-viewport CPU repaints.
 */
export function StoreBackdrop({
  accentHex,
  secondaryHex = '#2F4F44',
  backdropStyle = 'blueprint',
  theme,
}: StoreBackdropProps) {
  const isDark = theme === 'dark';

  return (
    <div
      data-testid="store-backdrop"
      data-backdrop-style={backdropStyle}
      aria-hidden="true"
      className="kova-gpu-backdrop pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden"
    >
      {/* Base Atelier Paper / Obsidian Surface */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{ backgroundColor: isDark ? '#100F0D' : '#F5F1E9' }}
      />

      {/* Dynamic Brand/Category-Echoed Atmospheric Studio Light Pools */}
      {backdropStyle !== 'minimal' && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            backgroundImage: isDark
              ? `radial-gradient(56% 48% at 86% 8%, ${accentHex}${backdropStyle === 'glow' ? '4D' : '38'} 0%, transparent 70%),
                 radial-gradient(48% 42% at 10% 34%, rgba(204, 152, 82, ${backdropStyle === 'glow' ? '0.18' : '0.14'}) 0%, transparent 68%),
                 radial-gradient(52% 44% at 62% 96%, ${secondaryHex}${backdropStyle === 'glow' ? '36' : '24'} 0%, transparent 72%)`
              : `radial-gradient(56% 48% at 86% 8%, ${accentHex}${backdropStyle === 'glow' ? '33' : '24'} 0%, transparent 70%),
                 radial-gradient(48% 42% at 10% 34%, rgba(196, 154, 92, ${backdropStyle === 'glow' ? '0.18' : '0.14'}) 0%, transparent 68%),
                 radial-gradient(52% 44% at 62% 96%, ${secondaryHex}${backdropStyle === 'glow' ? '26' : '18'} 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Fine Architectural Dot-Matrix Drafting Field */}
      {backdropStyle === 'blueprint' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(rgba(244, 239, 230, 0.085) 1px, transparent 1px)'
              : 'radial-gradient(rgba(24, 20, 17, 0.075) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
      )}

      {/* Bespoke Studio Turntable Rings & Architectural Arc Blueprint SVG */}
      {backdropStyle === 'blueprint' && (
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          {/* Top-Right Sculptural Concentric Turntable Arcs */}
          <g
            fill="none"
            stroke={isDark ? '#F4EFE6' : '#181411'}
            strokeOpacity={isDark ? 0.07 : 0.06}
          >
            <circle cx="1180" cy="180" r="210" strokeWidth="1" />
            <circle cx="1180" cy="180" r="320" strokeWidth="1" strokeDasharray="4 8" />
            <circle cx="1180" cy="180" r="445" strokeWidth="1" />
            <circle cx="1180" cy="180" r="590" strokeWidth="0.75" strokeDasharray="2 10" />
          </g>

          {/* Brand/Category-Tinted Orbital Accent Arc */}
          <circle
            cx="1180"
            cy="180"
            r="382"
            fill="none"
            stroke={accentHex}
            strokeOpacity={isDark ? 0.28 : 0.22}
            strokeWidth="1.25"
            strokeDasharray="160 900"
            strokeLinecap="round"
          />

          {/* Lower-Left Counterbalance Architectural Curve & Meridian Lines */}
          <g
            fill="none"
            stroke={isDark ? '#D9AC62' : '#9C7338'}
            strokeOpacity={isDark ? 0.14 : 0.15}
          >
            <circle cx="120" cy="820" r="240" strokeWidth="1" />
            <circle cx="120" cy="820" r="370" strokeWidth="1" strokeDasharray="6 10" />
            <path d="M 0 640 Q 460 520 960 900" strokeWidth="0.9" />
          </g>

          {/* Subtle Vertical Drafting Columns & Corner Registration Crosshairs */}
          <g
            stroke={isDark ? '#F4EFE6' : '#181411'}
            strokeOpacity={isDark ? 0.055 : 0.045}
            strokeWidth="1"
          >
            <line x1="160" y1="0" x2="160" y2="900" />
            <line x1="1280" y1="0" x2="1280" y2="900" />
            <line x1="152" y1="120" x2="168" y2="120" strokeOpacity={isDark ? 0.18 : 0.14} />
            <line x1="160" y1="112" x2="160" y2="128" strokeOpacity={isDark ? 0.18 : 0.14} />
            <line x1="1272" y1="760" x2="1288" y2="760" strokeOpacity={isDark ? 0.18 : 0.14} />
            <line x1="1280" y1="752" x2="1280" y2="768" strokeOpacity={isDark ? 0.18 : 0.14} />
          </g>
        </svg>
      )}
    </div>
  );
}
