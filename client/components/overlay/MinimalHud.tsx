import React from 'react';
import { Flame, Star } from 'lucide-react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { AstaSlashFx } from './AstaSlashFx';
import { EventBanner } from './EventBanner';
import { getEventSurgeClass, resolveOverlayTheme } from './overlayTheme';

interface OverlayProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
}

/**
 * Minimalist Corner Broadcast Bug — Huge Rank Crest + Clean Tabular Strip
 */
export const MinimalHud: React.FC<OverlayProps> = ({ state, stats, config, activeEvent }) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const surgeClass = getEventSurgeClass(activeEvent);
  const profile = state.profile;
  const rankAccent = profile?.rank.accentColor || theme.accentHex;

  const animWins = useAnimatedNumber(stats.wins, 0);
  const animLosses = useAnimatedNumber(stats.losses, 0);
  const animWr = useAnimatedNumber(stats.winRate, 1);
  const animStreak = useAnimatedNumber(stats.currentWinStreak, 0);
  const animStars = useAnimatedNumber(profile?.rank.stars ?? 0, 0);

  return (
    <div className="w-[348px] pt-3 pl-2 text-slate-100">
      <EventBanner event={activeEvent} />

      <div className={`relative ${theme.enableAstaSlash ? 'fx-asta-recoil' : ''}`}>
        <div
          className={`relative overflow-hidden border shadow-[0_14px_34px_rgba(0,0,0,0.72)] ${
            theme.useChamfer ? 'broadcast-chassis-sm' : 'rounded-lg'
          } ${theme.enableSpecular ? 'fx-specular' : ''} ${surgeClass}`}
          style={{
            backgroundImage: theme.chassisBg,
            borderColor: theme.chassisBorder,
          }}
        >
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
            style={{ backgroundColor: rankAccent }}
          />

          <div className="relative z-10 py-3 pr-3.5 pl-[88px]">
            {/* Rank Header */}
            <div className="flex items-baseline justify-between gap-2 pb-2">
              <div
                className="font-display truncate text-[30px] leading-none font-extrabold tracking-wide uppercase italic"
                style={{ color: rankAccent }}
              >
                {profile?.rank.fullName || 'UNRANKED'}
              </div>
              <div className="flex shrink-0 items-center gap-1 font-mono-num text-[22px] leading-none font-extrabold text-[#F8D57E]">
                <Star className={`h-4 w-4 fill-[#F5C451] text-[#FDE68A] ${theme.isAnimated ? 'fx-star-glint' : ''}`} />
                <span>{animStars}</span>
              </div>
            </div>

            <div className="h-px w-full" style={{ backgroundColor: theme.innerDivider }} />

            {/* Clean 4-column Hairline Strip */}
            <div className="mt-2 grid grid-cols-4 gap-1 text-left">
              <div>
                <div className="font-display text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase">WIN</div>
                <div className="font-mono-num text-[17px] leading-tight font-extrabold text-emerald-400">{animWins}</div>
              </div>
              <div className="border-l pl-2" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase">LOSE</div>
                <div className="font-mono-num text-[17px] leading-tight font-extrabold text-rose-400">{animLosses}</div>
              </div>
              <div className="border-l pl-2" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase">WR</div>
                <div className={`font-mono-num text-[17px] leading-tight font-extrabold ${theme.accentText}`}>{animWr}%</div>
              </div>
              <div className="border-l pl-2 text-right" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.18em] text-slate-500 uppercase">STRK</div>
                <div className="font-mono-num flex items-center justify-end gap-0.5 text-[17px] leading-tight font-extrabold text-white">
                  {stats.currentWinStreak >= 2 && <Flame className="h-3 w-3 text-amber-400" />}
                  {animStreak}
                </div>
              </div>
            </div>
          </div>
        </div>

        <AstaSlashFx active={theme.enableAstaSlash} compact />

        {/* Protruding Crest */}
        <div className="pointer-events-none absolute -top-3 -left-1 z-20 flex h-[92px] w-[92px] items-center justify-center">
          {profile?.rank.iconUrl && (
            <img
              src={profile.rank.iconUrl}
              alt={profile.rank.fullName}
              className={`h-[88px] w-[88px] object-contain ${
                theme.isAnimated ? 'fx-crest-float' : 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]'
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
};
