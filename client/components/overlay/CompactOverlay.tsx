import React, { useState } from 'react';
import { Flame, Star } from 'lucide-react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { AmbientParticles } from './AmbientParticles';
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
 * Razor-Sleek Single-Bar Broadcast Ticker (Compact Overlay)
 */
export const CompactOverlay: React.FC<OverlayProps> = ({ state, stats, config, activeEvent }) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const surgeClass = getEventSurgeClass(activeEvent);
  const profile = state.profile;
  const [avatarFailed, setAvatarFailed] = useState(false);

  const rankAccent = profile?.rank.accentColor || theme.accentHex;
  const animWins = useAnimatedNumber(stats.wins, 0);
  const animLosses = useAnimatedNumber(stats.losses, 0);
  const animWr = useAnimatedNumber(stats.winRate, 1);
  const animStreak = useAnimatedNumber(stats.currentWinStreak, 0);
  const animStars = useAnimatedNumber(profile?.rank.stars ?? 0, 0);

  return (
    <div className="w-[576px] pt-2.5 pl-2 text-slate-100">
      <EventBanner event={activeEvent} />

      <div className={`relative ${theme.enableAstaSlash ? 'fx-asta-recoil' : ''}`}>
        <div
          className={`relative overflow-hidden border shadow-[0_14px_36px_rgba(0,0,0,0.72)] ${
            theme.useChamfer ? 'broadcast-chassis-sm' : 'rounded-lg'
          } ${theme.enableSpecular ? 'fx-specular' : ''} ${surgeClass}`}
          style={{
            backgroundImage: theme.chassisBg,
            borderColor: theme.chassisBorder,
          }}
        >
          {theme.surfaceTexture && (
            <div className={`pointer-events-none absolute inset-0 ${theme.surfaceTexture}`} />
          )}

          <div
            className={`pointer-events-none absolute -top-8 -left-6 h-32 w-40 rounded-full ${
              theme.isAnimated ? 'fx-rim-breath' : 'opacity-35'
            }`}
            style={{ background: `radial-gradient(circle, ${rankAccent}44 0%, transparent 70%)` }}
          />

          <AmbientParticles
            active={theme.enableParticles}
            color={theme.accentHex}
            secondaryColor={rankAccent}
            count={theme.enableAstaSlash ? 16 : 10}
            antiMagic={theme.enableAstaSlash}
          />

          {/* Top thin accent line */}
          <div className="relative h-[2px] w-full overflow-hidden bg-white/[0.06]">
            {theme.enableFilament && (
              <div
                className="h-full w-36 fx-filament"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${theme.accentHex} 55%, #ffffff 80%, transparent 100%)`,
                }}
              />
            )}
          </div>

          <div className="relative z-10 flex items-center justify-between gap-3 py-2.5 pr-4 pl-[84px]">
            {/* Left: Rank Title + Star + Subtle PP/Nickname */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0 leading-none">
                <div className="flex items-center gap-1.5">
                  {profile?.avatarUrl && !avatarFailed && (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.nickname}
                      onError={() => setAvatarFailed(true)}
                      className="h-4 w-4 rounded-[2px] border border-white/20 object-cover"
                    />
                  )}
                  <span className="font-display truncate text-[12px] font-bold tracking-wider text-slate-300 uppercase">
                    {profile?.nickname || 'PLAYER'}
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="font-display text-[28px] leading-none font-extrabold tracking-wide uppercase italic"
                    style={{ color: rankAccent }}
                  >
                    {profile?.rank.fullName || 'UNRANKED'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-[20px] leading-none font-extrabold text-[#F8D57E]">
                    <Star className={`h-4 w-4 fill-[#F5C451] text-[#FDE68A] ${theme.isAnimated ? 'fx-star-glint' : ''}`} />
                    {animStars}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Crisp Hairline Telemetry Numbers */}
            <div className="flex shrink-0 items-center gap-3.5">
              <div className="border-l pl-3.5 text-center leading-none" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">W — L</div>
                <div className="font-mono-num mt-1 text-[19px] font-extrabold">
                  <span className="text-emerald-400">{animWins}</span>
                  <span className="mx-1 text-slate-600">-</span>
                  <span className="text-rose-400">{animLosses}</span>
                </div>
              </div>

              <div className="border-l pl-3.5 text-center leading-none" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">WR</div>
                <div className={`font-mono-num mt-1 text-[19px] font-extrabold ${theme.accentText}`}>{animWr}%</div>
              </div>

              <div className="border-l pl-3.5 text-center leading-none" style={{ borderColor: theme.innerDivider }}>
                <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">STRK</div>
                <div className="font-mono-num mt-1 flex items-center justify-center gap-0.5 text-[19px] font-extrabold text-white">
                  {stats.currentWinStreak >= 2 && <Flame className="h-3.5 w-3.5 text-amber-400" />}
                  <span className={stats.currentWinStreak >= 2 ? 'text-amber-300' : 'text-slate-200'}>{animStreak}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <AstaSlashFx active={theme.enableAstaSlash} compact />

        {/* Protruding Rank Crest */}
        <div className="pointer-events-none absolute -top-2.5 -left-1 z-20 flex h-[84px] w-[84px] items-center justify-center">
          {profile?.rank.iconUrl && (
            <img
              src={profile.rank.iconUrl}
              alt={profile.rank.fullName}
              className={`h-[80px] w-[80px] object-contain ${
                theme.isAnimated ? 'fx-crest-float' : 'drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]'
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
};
