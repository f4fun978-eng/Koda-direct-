import { memo } from 'react';
import type { StoreBackdropStyle } from '../types/store';

interface StoreBackdropProps {
  accentHex: string;
  secondaryHex?: string;
  backdropStyle?: StoreBackdropStyle;
  christmasMode?: boolean;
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
  isGold?: boolean;
  crystal?: boolean;
}

// Deterministic heavy snowfall layout (zero runtime Math.random(), pure GPU compositor)
const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: 52 }, (_, i) => {
  const leftPct = ((i * 19.3 + (i % 5) * 4.1) % 98) + 1;
  const crystal = i % 3 === 0;
  const isGold = !crystal && i % 5 === 0;
  const size = crystal ? 10 + (i % 4) * 3.5 : 3.5 + (i % 4) * 1.8;
  const durSec = crystal ? 8.5 + (i % 6) * 1.4 : 6.8 + (i % 7) * 1.3;
  const delaySec = -((i * 1.73) % 14);
  const driftPx = (i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 14);
  const spinDeg = crystal ? (i % 2 === 0 ? 220 : -220) : 0;
  const opacity = crystal ? 0.72 + (i % 3) * 0.1 : 0.58 + (i % 4) * 0.1;
  return {
    left: `${leftPct.toFixed(1)}%`,
    size,
    dur: `${durSec.toFixed(1)}s`,
    delay: `${delaySec.toFixed(1)}s`,
    drift: `${driftPx}px`,
    spin: `${spinDeg}deg`,
    opacity: Math.min(0.95, opacity),
    isGold,
    crystal,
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
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="3.34" y1="7" x2="20.66" y2="17" />
      <line x1="3.34" y1="17" x2="20.66" y2="7" />
      <path d="M 9.2 4.8 L 12 7.2 L 14.8 4.8" />
      <path d="M 9.2 19.2 L 12 16.8 L 14.8 19.2" />
    </svg>
  );
}

/**
 * GPU-composited architectural atelier backdrop.
 * Supports both the regular studio aesthetic and a bespoke Winter/Christmas edition
 * with hanging geometric brass ornaments, pine-bough linework, and pure CSS snowfall.
 */
export const StoreBackdrop = memo(function StoreBackdrop({
  accentHex,
  secondaryHex = '#2F4F44',
  backdropStyle = 'blueprint',
  christmasMode = true,
  theme,
}: StoreBackdropProps) {
  const isDark = theme === 'dark';

  if (christmasMode) {
    const strokeMain = isDark ? '#E9C46A' : '#1B4332';
    const strokeGold = isDark ? '#F3D27A' : '#A67827';
    const strokeCranberry = isDark ? '#E06C75' : '#8C2430';
    const flakeWhite = isDark ? 'rgba(246, 248, 250, 0.92)' : 'rgba(255, 255, 255, 0.95)';
    const flakeGold = isDark ? 'rgba(243, 210, 122, 0.88)' : 'rgba(197, 155, 67, 0.72)';

    return (
      <div
        data-testid="store-backdrop"
        data-backdrop-style="christmas"
        data-christmas-mode="true"
        aria-hidden="true"
        className="kova-gpu-backdrop pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden"
      >
        {/* Base Frosted Winter Linen / Midnight Spruce Canvas */}
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{ backgroundColor: isDark ? '#091410' : '#F3EFE8' }}
        />

        {/* Atmospheric Evergreen, Hearth Gold & Velvet Cranberry Light Pools */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? `radial-gradient(56% 48% at 88% 6%, rgba(224, 169, 78, 0.24) 0%, transparent 68%),
                 radial-gradient(52% 46% at 10% 18%, rgba(29, 84, 62, 0.42) 0%, transparent 70%),
                 radial-gradient(48% 42% at 78% 92%, rgba(110, 29, 39, 0.34) 0%, transparent 70%),
                 radial-gradient(40% 34% at 18% 88%, rgba(208, 158, 72, 0.16) 0%, transparent 70%)`
              : `radial-gradient(56% 48% at 86% 6%, rgba(198, 151, 63, 0.22) 0%, transparent 68%),
                 radial-gradient(52% 46% at 8% 22%, rgba(27, 67, 50, 0.14) 0%, transparent 70%),
                 radial-gradient(48% 42% at 82% 94%, rgba(143, 34, 48, 0.13) 0%, transparent 70%),
                 radial-gradient(38% 32% at 14% 88%, rgba(198, 151, 63, 0.14) 0%, transparent 68%)`,
          }}
        />

        {/* Delicate Frosted Starlight Dot Grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(rgba(243, 210, 122, 0.11) 1px, transparent 1px)'
              : 'radial-gradient(rgba(27, 67, 50, 0.065) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Bespoke Engraved Christmas Stationery SVG (Ornaments, Bethlehem Stars & Pine Boughs) */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          {/* Subtle Arched Holiday Window Frame Lines */}
          <g fill="none" stroke={strokeGold} strokeOpacity={isDark ? 0.16 : 0.18} strokeWidth="0.9">
            <path d="M 48 900 L 48 160 Q 48 44 164 44 L 1276 44 Q 1392 44 1392 160 L 1392 900" />
            <circle cx="1180" cy="195" r="245" strokeDasharray="3 9" />
            <circle cx="1180" cy="195" r="365" strokeOpacity={isDark ? 0.1 : 0.12} />
          </g>

          {/* Top-Left Hanging Geometric Brass Ornament Trio (framed in left margin clear of hero text) */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="42" y1="0" x2="42" y2="128" stroke={strokeGold} strokeOpacity={isDark ? 0.42 : 0.36} strokeWidth="1" />
            <circle cx="42" cy="154" r="24" stroke={strokeCranberry} strokeOpacity={isDark ? 0.55 : 0.4} strokeWidth="1.2" />
            <circle cx="42" cy="154" r="12" stroke={strokeGold} strokeOpacity={isDark ? 0.48 : 0.34} strokeWidth="0.9" strokeDasharray="3 4" />
            <path d="M 36 130 L 48 130" stroke={strokeGold} strokeOpacity={isDark ? 0.65 : 0.5} strokeWidth="2.2" />

            <line x1="92" y1="0" x2="92" y2="62" stroke={strokeGold} strokeOpacity={isDark ? 0.38 : 0.32} strokeWidth="1" />
            <g transform="translate(92 84)" className="kova-star-glint" style={{ '--twinkle-dur': '5.2s', '--twinkle-delay': '-1s' } as React.CSSProperties}>
              <path
                d="M 0 -18 L 3.8 -4.2 L 18 0 L 3.8 4.2 L 0 18 L -3.8 4.2 L -18 0 L -3.8 -4.2 Z"
                fill={strokeGold}
                fillOpacity={isDark ? 0.24 : 0.18}
                stroke={strokeGold}
                strokeOpacity={isDark ? 0.62 : 0.48}
                strokeWidth="1"
              />
            </g>

            <line x1="146" y1="0" x2="146" y2="38" stroke={strokeGold} strokeOpacity={isDark ? 0.34 : 0.28} strokeWidth="0.9" />
            <polygon
              points="146,40 158,58 146,76 134,58"
              stroke={strokeMain}
              strokeOpacity={isDark ? 0.52 : 0.36}
              strokeWidth="1.15"
              fill={strokeMain}
              fillOpacity={isDark ? 0.08 : 0.06}
            />
          </g>

          {/* Top-Right Delicate Star & Evergreen Bauble Drop */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="1218" y1="0" x2="1218" y2="92" stroke={strokeGold} strokeOpacity={isDark ? 0.4 : 0.34} strokeWidth="1" />
            <g transform="translate(1218 118)" className="kova-star-glint" style={{ '--twinkle-dur': '4.6s', '--twinkle-delay': '-2.2s' } as React.CSSProperties}>
              <path
                d="M 0 -20 L 3.8 -4 L 20 0 L 3.8 4 L 0 20 L -3.8 4 L -20 0 L -3.8 -4 Z"
                fill={strokeGold}
                fillOpacity={isDark ? 0.26 : 0.2}
                stroke={strokeGold}
                strokeOpacity={isDark ? 0.64 : 0.5}
                strokeWidth="1"
              />
            </g>

            <line x1="1296" y1="0" x2="1296" y2="140" stroke={strokeGold} strokeOpacity={isDark ? 0.38 : 0.32} strokeWidth="1" />
            <circle cx="1296" cy="172" r="30" stroke={strokeMain} strokeOpacity={isDark ? 0.45 : 0.3} strokeWidth="1.2" />
            <path d="M 1272 172 Q 1296 154 1320 172" stroke={strokeGold} strokeOpacity={isDark ? 0.52 : 0.38} strokeWidth="1" />
            <path d="M 1276 184 Q 1296 168 1316 184" stroke={strokeCranberry} strokeOpacity={isDark ? 0.48 : 0.36} strokeWidth="1" />
            <path d="M 1290 142 L 1302 142" stroke={strokeGold} strokeOpacity={isDark ? 0.65 : 0.5} strokeWidth="2.2" />

            <line x1="1358" y1="0" x2="1358" y2="70" stroke={strokeGold} strokeOpacity={isDark ? 0.32 : 0.26} strokeWidth="0.9" />
            <circle cx="1358" cy="84" r="11" fill={strokeCranberry} fillOpacity={isDark ? 0.22 : 0.16} stroke={strokeCranberry} strokeOpacity={isDark ? 0.52 : 0.4} strokeWidth="1" />
          </g>

          {/* Lower-Left Minimalist Pine Bough Engraving */}
          <g fill="none" stroke={strokeMain} strokeOpacity={isDark ? 0.22 : 0.16} strokeWidth="1.15" strokeLinecap="round">
            <path d="M -10 830 Q 120 770 250 865" />
            <path d="M 40 806 L 26 756 M 40 806 L 70 762 M 76 798 L 62 742 M 76 798 L 108 756" />
            <path d="M 114 796 L 108 738 M 114 796 L 148 758 M 154 806 L 156 748 M 154 806 L 188 776" />
            <path d="M 190 822 L 200 770 M 190 822 L 228 796" />
            {/* Tiny holly berries */}
            <circle cx="102" cy="798" r="4.5" fill={strokeCranberry} fillOpacity={isDark ? 0.46 : 0.38} stroke="none" />
            <circle cx="114" cy="806" r="3.8" fill={strokeCranberry} fillOpacity={isDark ? 0.42 : 0.34} stroke="none" />
            <circle cx="196" cy="832" r="4.2" fill={strokeCranberry} fillOpacity={isDark ? 0.44 : 0.36} stroke="none" />
          </g>

          {/* Lower-Right Sculptural Pine Bough & Geometric Snowflake Silhouette */}
          <g fill="none" stroke={strokeGold} strokeOpacity={isDark ? 0.22 : 0.2} strokeWidth="1" strokeLinecap="round">
            <g transform="translate(1320 760)">
              <line x1="0" y1="-58" x2="0" y2="58" />
              <line x1="-50" y1="-29" x2="50" y2="29" />
              <line x1="-50" y1="29" x2="50" y2="-29" />
              <circle cx="0" cy="0" r="18" strokeDasharray="3 4" />
              <path d="M -10 -44 L 0 -34 L 10 -44 M -10 44 L 0 34 L 10 44" />
              <path d="M -38 -12 L -28 -16 L -30 -28 M 38 12 L 28 16 L 30 28" />
              <path d="M -38 12 L -28 16 L -30 28 M 38 -12 L 28 -16 L 30 -28" />
            </g>
          </g>

          {/* Scattered Fine Twinkling Starlight Sparkles */}
          <g fill={strokeGold}>
            {[
              { x: 420, y: 120, s: 7, d: '4.2s', dl: '-0.6s' },
              { x: 690, y: 78, s: 6, d: '5.5s', dl: '-2.1s' },
              { x: 960, y: 112, s: 8, d: '4.8s', dl: '-1.3s' },
              { x: 340, y: 540, s: 6, d: '6s', dl: '-3.4s' },
              { x: 1080, y: 610, s: 7, d: '5.1s', dl: '-0.9s' },
              { x: 540, y: 800, s: 6, d: '4.4s', dl: '-2.7s' },
            ].map((st) => (
              <path
                key={`${st.x}-${st.y}`}
                transform={`translate(${st.x} ${st.y})`}
                d={`M 0 -${st.s} L ${st.s * 0.24} -${st.s * 0.24} L ${st.s} 0 L ${st.s * 0.24} ${st.s * 0.24} L 0 ${st.s} L -${st.s * 0.24} ${st.s * 0.24} L -${st.s} 0 L -${st.s * 0.24} -${st.s * 0.24} Z`}
                fillOpacity={isDark ? 0.55 : 0.4}
                className="kova-star-glint"
                style={{ '--twinkle-dur': st.d, '--twinkle-delay': st.dl } as React.CSSProperties}
              />
            ))}
          </g>
        </svg>

        {/* Heavy Silky GPU-Composited Snowfall: Rotating Crystal Flakes + Snow Globes + Gold Motes */}
        <div className="absolute inset-0 overflow-hidden">
          {SNOWFLAKES.map((flake, idx) =>
            flake.crystal ? (
              <span
                key={`c-${idx}`}
                className="kova-snow-crystal"
                style={
                  {
                    left: flake.left,
                    '--snow-dur': flake.dur,
                    '--snow-delay': flake.delay,
                    '--snow-drift': flake.drift,
                    '--snow-spin': flake.spin,
                    '--snow-opacity': String(flake.opacity),
                  } as React.CSSProperties
                }
              >
                <CrystalSnowflakeSvg
                  color={isDark ? 'rgba(248, 251, 255, 0.92)' : 'rgba(255, 255, 255, 0.96)'}
                  size={flake.size}
                />
              </span>
            ) : (
              <span
                key={`d-${idx}`}
                className="kova-snowflake"
                style={
                  {
                    left: flake.left,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    backgroundColor: flake.isGold ? flakeGold : flakeWhite,
                    boxShadow: flake.isGold
                      ? '0 0 6px rgba(243, 210, 122, 0.45)'
                      : '0 0 5px rgba(255, 255, 255, 0.45)',
                    '--snow-dur': flake.dur,
                    '--snow-delay': flake.delay,
                    '--snow-drift': flake.drift,
                    '--snow-spin': '0deg',
                    '--snow-opacity': String(flake.opacity),
                  } as React.CSSProperties
                }
              />
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="store-backdrop"
      data-backdrop-style={backdropStyle}
      data-christmas-mode="false"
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
});
