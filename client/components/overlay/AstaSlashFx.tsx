import React from 'react';

interface AstaSlashFxProps {
  active: boolean;
  compact?: boolean;
}

/**
 * Black Clover — Asta's Anti-Magic Sword Slash FX (Demon-Slayer / Black Divider)
 * Pure GPU-composited SVG + CSS keyframes on a seamless 8.5s anime cycle:
 *   1. Five-Leaf Clover Grimoire watermark ignites in deep anti-magic crimson
 *   2. Razor-fast diagonal Demon-Slayer crescent slash rips across the frame
 *      with pitch-black anti-magic ink trail, crimson edge, and white-hot core
 *   3. Crisp geometric anime slash shards & lingering dark-red afterglow dissolve cleanly
 */
export const AstaSlashFx: React.FC<AstaSlashFxProps> = ({ active, compact = false }) => {
  if (!active) return null;

  return (
    <>
      {/* 1. Five-Leaf Black Clover Grimoire Watermark (etched into right background, ignites before slash) */}
      <div
        className={`pointer-events-none absolute ${
          compact ? 'top-1/2 right-14 -translate-y-1/2 h-24 w-24' : 'top-1/2 right-12 -translate-y-1/2 h-36 w-36'
        } z-[4] fx-clover-ignite`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 120 120" className="h-full w-full" fill="none">
          {/* Arcane outer seal ring */}
          <circle cx="60" cy="60" r="52" stroke="#DC143C" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <circle cx="60" cy="60" r="44" stroke="#DC143C" strokeWidth="0.7" opacity="0.3" />
          {/* 5-Leaf Clover (Devil Grimoire) */}
          <g fill="#080205" stroke="#EF1A3C" strokeWidth="1.6" strokeLinejoin="round">
            {/* Top leaf */}
            <path d="M60 58 C52 44, 48 25, 60 20 C72 25, 68 44, 60 58 Z" />
            {/* Upper-right leaf */}
            <path d="M60 58 C72 47, 90 42, 97 52 C94 65, 75 63, 60 58 Z" />
            {/* Lower-right leaf */}
            <path d="M60 58 C74 63, 88 76, 82 88 C70 92, 63 74, 60 58 Z" />
            {/* Lower-left leaf */}
            <path d="M60 58 C57 74, 50 92, 38 88 C32 76, 46 63, 60 58 Z" />
            {/* Upper-left leaf */}
            <path d="M60 58 C45 63, 26 65, 23 52 C30 42, 48 47, 60 58 Z" />
          </g>
          {/* Curved Grimoire stem */}
          <path d="M60 60 C59 76, 56 90, 48 102" stroke="#EF1A3C" strokeWidth="2" strokeLinecap="round" />
          {/* Center anti-magic core */}
          <circle cx="60" cy="58" r="3.2" fill="#FF2A4D" />
        </svg>
      </div>

      {/* 2. Anti-Magic Crimson Ink Vignette Flash (pulses instantaneously on blade impact) */}
      <div
        className="pointer-events-none absolute inset-0 z-[24] fx-asta-impact-vignette"
        style={{
          background:
            'radial-gradient(ellipse at 52% 48%, rgba(255, 24, 62, 0.28) 0%, rgba(12, 2, 6, 0.55) 65%, rgba(220, 20, 60, 0.25) 100%)',
        }}
        aria-hidden="true"
      />

      {/* 3. PRIMARY ASTA DEMON-SLAYER SWORD SLASH (Diagonal top-right -> bottom-left tear!) */}
      <div
        className="pointer-events-none absolute -inset-x-6 -inset-y-4 z-[26] overflow-visible fx-asta-slash-primary"
        aria-hidden="true"
      >
        <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id="astaBladeCore" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="22%" stopColor="#FF1A40" stopOpacity="0.95" />
              <stop offset="52%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="82%" stopColor="#FF1A40" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#050103" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="astaAntiMagicInk" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#050103" stopOpacity="0" />
              <stop offset="18%" stopColor="#070104" stopOpacity="0.96" />
              <stop offset="55%" stopColor="#140208" stopOpacity="0.98" />
              <stop offset="88%" stopColor="#070104" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#050103" stopOpacity="0" />
            </linearGradient>
            <filter id="astaCrimsonGlow" x="-20%" y="-40%" width="140%" height="180%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer Crimson Anti-Magic Shockwave Halo */}
          <path
            d="M 595 8 Q 335 72 18 168 Q 320 96 595 26 Z"
            fill="#E11D48"
            opacity="0.72"
            filter="url(#astaCrimsonGlow)"
          />

          {/* Jagged Pitch-Black Anti-Magic Ink Tear (signature Black Clover aesthetic) */}
          <path
            d="M 598 10 L 505 32 L 518 37 L 385 68 L 402 74 L 245 109 L 260 116 L 90 152 L 10 172 L 125 148 L 112 141 L 280 105 L 265 98 L 420 64 L 408 58 L 535 28 L 598 20 Z"
            fill="url(#astaAntiMagicInk)"
            stroke="#FF1E44"
            strokeWidth="1.4"
          />

          {/* Razor White-Hot Katana/Greatsword Flash Core */}
          <path
            d="M 596 14 Q 315 80 14 170 Q 322 88 596 19 Z"
            fill="url(#astaBladeCore)"
            filter="url(#astaCrimsonGlow)"
          />

          {/* Kinetic Anime Speed / Impact Shards bursting along the cut */}
          <g fill="#FF2448" stroke="#090104" strokeWidth="0.9">
            <polygon points="445,42 470,32 454,50" />
            <polygon points="348,66 376,55 360,76" />
            <polygon points="270,92 292,82 280,104" />
            <polygon points="182,116 208,108 192,126" />
            <polygon points="392,82 414,90 388,94" fill="#0B0105" stroke="#FF2448" />
            <polygon points="222,124 244,132 216,136" fill="#0B0105" stroke="#FF2448" />
          </g>
        </svg>
      </div>

      {/* 4. SECONDARY DEMON-DWELLER COUNTER-SLASH (Fast reverse crimson glint 180ms after primary cut!) */}
      <div
        className="pointer-events-none absolute -inset-x-4 -inset-y-2 z-[25] overflow-visible fx-asta-slash-secondary"
        aria-hidden="true"
      >
        <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <path
            d="M 70 28 Q 290 88 548 152 Q 295 96 70 34 Z"
            fill="#FF1E44"
            opacity="0.9"
          />
          <path
            d="M 75 30 Q 292 90 544 150 Q 294 93 75 32 Z"
            fill="#FFFFFF"
            opacity="0.95"
          />
        </svg>
      </div>
    </>
  );
};
