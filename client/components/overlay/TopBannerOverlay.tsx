import React from 'react';
import { CheckCircle2, Star, Target } from 'lucide-react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { resolveOverlayTheme } from './overlayTheme';

interface TopBannerProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
}

function getTargetRankMeta(targetStars: number): { name: string; icon: string; color: string } {
  if (targetStars >= 100) {
    return { name: 'MYTHICAL IMMORTAL', icon: '/ranks/mythical_immortal.webp', color: '#FACC15' };
  }
  if (targetStars >= 50) {
    return { name: 'MYTHICAL GLORY', icon: '/ranks/mythical_glory.webp', color: '#F43F5E' };
  }
  if (targetStars >= 25) {
    return { name: 'MYTHICAL HONOR', icon: '/ranks/mythical_honor.webp', color: '#38BDF8' };
  }
  return { name: 'MYTHIC', icon: '/ranks/mythic.webp', color: '#C084FC' };
}

/**
 * Vertical Stream Scene 1 (Top Hook Zone) Overlay — 696px wide to align seamlessly
 * with the Scene 3 Bottom Rank Overlay on 9:16 TikTok / YouTube Shorts streams.
 * Pure GPU CSS (zero Canvas, zero backdrop-blur, zero shadowBlur -> <0.5% CPU in CEF!).
 */
export const TopBannerOverlay: React.FC<TopBannerProps> = ({ state, config }) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const profile = state.profile;
  const currentStars = profile?.rank.stars ?? 0;
  const targetStars = Math.max(1, Number(config.targetStars) || 25);
  const remaining = Math.max(0, targetStars - currentStars);
  const reached = currentStars >= targetStars;
  const pct = Math.max(0, Math.min(100, (currentStars / targetStars) * 100));

  const targetMeta = getTargetRankMeta(targetStars);
  const animCurrentStars = useAnimatedNumber(currentStars, 0);
  const animRemaining = useAnimatedNumber(remaining, 0);
  const animPct = useAnimatedNumber(pct, 0);

  const title = (config.topBannerTitle || `ROAD TO ${targetMeta.name}`).trim();
  const subtitle = (config.topBannerSubtitle || '').trim();

  return (
    <div className="w-[696px] p-3 text-slate-100">
      <div
        className={`relative overflow-hidden border shadow-[0_16px_40px_rgba(0,0,0,0.75)] ${
          theme.useChamfer ? 'broadcast-chassis-sm' : 'rounded-xl'
        } ${theme.enableSpecular ? 'fx-specular' : ''}`}
        style={{
          backgroundImage: theme.chassisBg,
          borderColor: theme.chassisBorder,
        }}
      >
        {/* Subtle carbon/tactical surface */}
        {theme.surfaceTexture && (
          <div className={`pointer-events-none absolute inset-0 ${theme.surfaceTexture}`} />
        )}

        {/* Pure radial-gradient studio glow (zero CSS blur cost) */}
        <div
          className="pointer-events-none absolute -top-10 right-0 h-44 w-72 rounded-full opacity-55"
          style={{
            background: theme.enableAstaSlash
              ? 'radial-gradient(circle, rgba(255, 22, 62, 0.36) 0%, transparent 70%)'
              : `radial-gradient(circle, ${targetMeta.color}36 0%, transparent 70%)`,
          }}
        />

        {/* Subtle 5-Leaf Clover Grimoire watermark in Black Clover mode */}
        {theme.enableAstaSlash && (
          <div className="pointer-events-none absolute -bottom-6 -left-4 z-[2] h-36 w-36 opacity-[0.16]" aria-hidden="true">
            <svg viewBox="0 0 120 120" className="h-full w-full" fill="none">
              <circle cx="60" cy="60" r="52" stroke="#EF1A3C" strokeWidth="1.2" strokeDasharray="5 4" className="fx-grimoire-spin" />
              <g fill="#080205" stroke="#FF2448" strokeWidth="1.6" strokeLinejoin="round">
                <path d="M60 58 C51 43, 47 24, 60 18 C73 24, 69 43, 60 58 Z" />
                <path d="M60 58 C73 46, 92 41, 99 52 C95 66, 75 64, 60 58 Z" />
                <path d="M60 58 C75 63, 90 77, 83 90 C70 94, 63 75, 60 58 Z" />
                <path d="M60 58 C57 75, 50 94, 37 90 C30 77, 45 63, 60 58 Z" />
                <path d="M60 58 C45 64, 25 66, 21 52 C28 41, 47 46, 60 58 Z" />
              </g>
            </svg>
          </div>
        )}

        {/* Left broadcast spine */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-[4px]"
          style={{
            background: theme.enableAstaSlash
              ? 'linear-gradient(180deg, #FF1E44 0%, #7F1D1D 100%)'
              : `linear-gradient(180deg, ${theme.accentHex} 0%, ${targetMeta.color} 100%)`,
          }}
        />

        {/* Top traveling energy filament */}
        <div className="relative h-[3px] w-full overflow-hidden bg-white/[0.06]">
          {theme.enableFilament ? (
            <div
              className="h-full w-56 fx-filament"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${theme.accentHex} 45%, #ffffff 78%, transparent 100%)`,
              }}
            />
          ) : (
            <div className="h-full w-1/3" style={{ backgroundColor: theme.accentHex }} />
          )}
        </div>

        <div className="relative z-10 px-5 py-3.5">
          {/* UPPER ROW: Challenge Hook Title + Target Rank HD Emblem */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className="broadcast-tag inline-flex items-center gap-1.5 px-2.5 py-0.5 font-display text-[11px] font-extrabold tracking-[0.18em] text-white uppercase"
                  style={{
                    backgroundColor: theme.enableAstaSlash ? '#DC143C' : theme.accentHex,
                    color: theme.enableAstaSlash ? '#FFFFFF' : '#090B10',
                  }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current fx-live-dot" />
                  PUSH RANK
                </span>
                {subtitle && (
                  <span className="font-display truncate text-xs font-bold tracking-[0.16em] text-slate-300 uppercase">
                    {subtitle}
                  </span>
                )}
              </div>

              <h1 className="font-display mt-1 truncate text-[36px] leading-[0.95] font-extrabold tracking-[0.03em] text-white uppercase italic">
                {title}
              </h1>
            </div>

            {/* Right Target Rank HD Emblem + Remaining Stars Callout */}
            <div className="flex shrink-0 items-center gap-3 border-l border-white/12 pl-4">
              <div className="text-right leading-none">
                <div className="font-display text-[10px] font-bold tracking-[0.18em] text-slate-400 uppercase">
                  {reached ? 'GOAL ACHIEVED' : 'TARGET REMAINING'}
                </div>
                {reached ? (
                  <div className="mt-1 flex items-center justify-end gap-1.5 font-display text-2xl font-extrabold text-emerald-400 uppercase">
                    <CheckCircle2 className="h-5 w-5" />
                    CLEARED!
                  </div>
                ) : (
                  <div className="mt-1 flex items-baseline justify-end gap-1 font-mono-num text-[30px] leading-none font-extrabold text-[#F9D883]">
                    <span>{animRemaining}★</span>
                    <span className="font-display text-sm font-extrabold tracking-wider text-slate-300 uppercase">
                      LAGI
                    </span>
                  </div>
                )}
              </div>

              <img
                src={targetMeta.icon}
                alt={targetMeta.name}
                className={`h-16 w-16 shrink-0 object-contain ${theme.isAnimated ? 'fx-crest-float' : ''}`}
              />
            </div>
          </div>

          {/* LOWER ROW: Live Star Progress Bar */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between font-mono-num text-xs font-bold">
              <div className="flex items-center gap-1.5 text-slate-200">
                <Star className="h-3.5 w-3.5 fill-[#F5C451] text-[#FEF08A]" />
                <span>{animCurrentStars}</span>
                <span className="font-display text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  ({profile?.rank.fullName || 'Unranked'})
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className={`font-extrabold ${theme.accentText}`}>{animPct}%</span>
                <span className="text-slate-600">|</span>
                <Target className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-white">{targetStars}★</span>
              </div>
            </div>

            <div className="relative h-2.5 w-full overflow-hidden bg-white/10">
              <div
                className="relative h-full transition-all duration-700 ease-out"
                style={{
                  width: `${pct}%`,
                  background: theme.enableAstaSlash
                    ? 'linear-gradient(90deg, #991B1B 0%, #FF1E44 65%, #FDE047 100%)'
                    : `linear-gradient(90deg, ${theme.accentHex} 0%, ${targetMeta.color} 75%, #FFFFFF 100%)`,
                }}
              />
              {/* Clean quarter milestone ticks */}
              <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-black/50" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-black/50" />
              <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-black/50" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
