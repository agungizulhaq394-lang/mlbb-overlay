import React, { useCallback, useRef, useState } from 'react';
import { Flame, Star, Trophy } from 'lucide-react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { AmbientParticles } from './AmbientParticles';
import { AstaSlashCanvas } from './AstaSlashCanvas';
import { EventBanner } from './EventBanner';
import { formatRelativeSync, getEventSurgeClass, resolveOverlayTheme } from './overlayTheme';

interface OverlayProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
}

/**
 * Vertical-Stream Bottom-Scene Showpiece Overlay (680px Stage Scale)
 * Built for the 3rd (bottom) scene of 9:16 TikTok / YouTube Vertical Streams:
 * - Towering protruding 144px Rank Crest & 54px Championship Rank Title
 * - Huge smartphone-legible 40px Season W / L / WR / STREAK rail
 * - Sakuga-grade Canvas2D Black Clover Anti-Magic Sword Slash + 5-Leaf Grimoire Ignition
 */
export const FullOverlay: React.FC<OverlayProps> = ({ state, stats, config, activeEvent }) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const surgeClass = getEventSurgeClass(activeEvent);
  const profile = state.profile;
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [slashImpactKey, setSlashImpactKey] = useState(0);
  const impactTimerRef = useRef<number | null>(null);

  const handleSlashImpact = useCallback(() => {
    setSlashImpactKey((k) => k + 1);
    if (impactTimerRef.current) window.clearTimeout(impactTimerRef.current);
    impactTimerRef.current = window.setTimeout(() => {
      setSlashImpactKey(0);
    }, 520);
  }, []);

  const animWins = useAnimatedNumber(stats.wins, 0);
  const animLosses = useAnimatedNumber(stats.losses, 0);
  const animWr = useAnimatedNumber(stats.winRate, 1);
  const animStreak = useAnimatedNumber(stats.currentWinStreak, 0);
  const animStars = useAnimatedNumber(profile?.rank.stars ?? 0, 0);

  const rankAccent = profile?.rank.accentColor || theme.accentHex;
  const initials = (profile?.nickname || 'ML').slice(0, 2).toUpperCase();
  const clampedWr = Math.max(0, Math.min(100, stats.winRate || 0));
  const isImpacting = slashImpactKey > 0;

  return (
    <div className="w-[696px] pt-7 pr-4 pb-4 pl-5 text-slate-100">
      <EventBanner event={activeEvent} />

      <div className={`relative ${isImpacting ? 'fx-asta-impact-kick' : ''}`}>
        {/* Main Monumental Broadcast Stage Chassis (zero backdrop-blur for 60 FPS CEF!) */}
        <div
          className={`relative overflow-hidden border shadow-[0_18px_42px_rgba(0,0,0,0.75)] ${
            theme.useChamfer ? 'broadcast-chassis' : 'rounded-xl'
          } ${theme.enableSpecular ? 'fx-specular' : ''} ${surgeClass}`}
          style={{
            backgroundImage: theme.chassisBg,
            borderColor: isImpacting && theme.enableAstaSlash ? '#FF2A4D' : theme.chassisBorder,
          }}
        >
          {/* Surface texture */}
          {theme.surfaceTexture && (
            <div className={`pointer-events-none absolute inset-0 ${theme.surfaceTexture}`} />
          )}

          {/* Directional studio rim-light (pure radial-gradient, ZERO CSS blur filter cost!) */}
          <div
            className={`pointer-events-none absolute -top-12 -left-10 h-60 w-72 rounded-full ${
              theme.isAnimated ? 'fx-rim-breath' : 'opacity-45'
            }`}
            style={{
              background: theme.enableAstaSlash
                ? 'radial-gradient(circle, rgba(255, 22, 62, 0.48) 0%, rgba(160, 12, 38, 0.16) 42%, transparent 72%)'
                : `radial-gradient(circle, ${rankAccent}44 0%, ${rankAccent}12 45%, transparent 72%)`,
            }}
          />

          {/* Five-Leaf Black Clover Grimoire Watermark (zero animated drop-shadow!) */}
          {theme.enableAstaSlash && (
            <div
              className={`pointer-events-none absolute top-1/2 right-8 z-[4] h-48 w-48 -translate-y-1/2 transition-all duration-150 ${
                isImpacting ? 'scale-110 opacity-85' : 'opacity-20'
              }`}
              aria-hidden="true"
            >
              <svg viewBox="0 0 120 120" className="h-full w-full" fill="none">
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  stroke="#EF1A3C"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                  className="origin-center fx-grimoire-spin"
                />
                <circle cx="60" cy="60" r="44" stroke="#EF1A3C" strokeWidth="0.7" opacity="0.45" />
                <g fill="#080205" stroke="#FF2448" strokeWidth="1.7" strokeLinejoin="round">
                  <path d="M60 58 C51 43, 47 24, 60 18 C73 24, 69 43, 60 58 Z" />
                  <path d="M60 58 C73 46, 92 41, 99 52 C95 66, 75 64, 60 58 Z" />
                  <path d="M60 58 C75 63, 90 77, 83 90 C70 94, 63 75, 60 58 Z" />
                  <path d="M60 58 C57 75, 50 94, 37 90 C30 77, 45 63, 60 58 Z" />
                  <path d="M60 58 C45 64, 25 66, 21 52 C28 41, 47 46, 60 58 Z" />
                </g>
                <path d="M60 60 C59 77, 56 91, 47 104" stroke="#FF2448" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="60" cy="58" r="3.5" fill="#FF2A4D" />
              </svg>
            </div>
          )}

          {/* Impact Crimson Flash Vignette */}
          {theme.enableAstaSlash && isImpacting && (
            <div
              className="pointer-events-none absolute inset-0 z-[18] fx-flash-fade"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255, 30, 68, 0.34) 0%, rgba(6, 1, 4, 0.45) 70%, rgba(255, 20, 60, 0.28) 100%)',
              }}
            />
          )}

          {/* Tactical optical sweep (for non-Black-Clover neon mode) */}
          {theme.enableRadar && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-52 fx-radar-sweep"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${theme.accentHex}16 45%, ${theme.accentHex}28 65%, transparent 100%)`,
              }}
            />
          )}

          {/* Standard editorial dust motes (Black Clover uses AstaSlashCanvas for richer embers + slashes) */}
          {!theme.enableAstaSlash && (
            <AmbientParticles
              active={theme.enableParticles}
              color={theme.accentHex}
              secondaryColor={rankAccent}
              count={16}
            />
          )}

          {/* Left vertical spine */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-[4px]"
            style={{
              background: theme.enableAstaSlash
                ? 'linear-gradient(180deg, #FF1E44 0%, #7F1D1D 55%, #090105 100%)'
                : `linear-gradient(180deg, ${rankAccent} 0%, ${theme.accentHex} 60%, transparent 100%)`,
            }}
          />

          {/* Top 3px plasma energy rail */}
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

          {/* Corner viewfinder registration marks */}
          {theme.enableViewfinder && (
            <>
              <span
                className="pointer-events-none absolute top-2.5 left-[156px] h-2.5 w-2.5 border-t border-l opacity-55"
                style={{ borderColor: theme.accentHex }}
              />
              <span
                className="pointer-events-none absolute bottom-2.5 left-4 h-2.5 w-2.5 border-b border-l opacity-50"
                style={{ borderColor: theme.accentHex }}
              />
            </>
          )}

          {/* MAIN CONTENT: Left Protruding Crest Wing (152px) + Spacious Right Vertical-Stage Deck */}
          <div className="relative z-10 flex items-stretch">
            <div className="w-[152px] shrink-0" />

            <div className="flex min-w-0 flex-1 flex-col justify-between py-4 pr-6 pl-2">
              {/* UPPER STAGE: Towering Rank Title + Huge Star Readout | Real Player PP + Nickname */}
              <div className="flex items-center justify-between gap-4 pb-3.5">
                <div className="flex min-w-0 items-baseline gap-4">
                  <div
                    className="font-display truncate text-[54px] leading-[0.86] font-extrabold tracking-[0.03em] uppercase italic"
                    style={{
                      color: rankAccent,
                      textShadow: theme.enableAstaSlash
                        ? `0 3px 22px rgba(255, 30, 68, 0.55), 0 0 12px ${rankAccent}55`
                        : `0 3px 22px ${rankAccent}4A`,
                    }}
                  >
                    {profile?.rank.fullName || 'UNRANKED'}
                  </div>

                  {/* Huge Brushed-Gold Star Counter */}
                  <div className="flex shrink-0 items-center gap-1.5 border-l border-white/15 pl-4">
                    <Star
                      className={`h-7 w-7 fill-[#F5C451] text-[#FEF08A] ${
                        theme.isAnimated ? 'fx-star-glint' : ''
                      }`}
                    />
                    <span className="font-mono-num text-[42px] leading-none font-extrabold tracking-tight text-[#F9D883]">
                      {animStars}
                    </span>
                    {profile?.rank.maxStars ? (
                      <span className="font-mono-num self-end pb-1 text-sm font-semibold text-slate-500">
                        /{profile.rank.maxStars}
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Right Identity Anchor: Real PP (48px) + Bold Nickname */}
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right leading-tight">
                    <div className="font-display max-w-[165px] truncate text-[22px] font-extrabold tracking-wide text-white">
                      {profile ? profile.nickname : 'AWAITING'}
                    </div>
                    {config.showSyncBadge && (
                      <div className="mt-1 flex items-center justify-end gap-1.5 font-mono-num text-[10px] font-bold tracking-[0.16em] text-slate-400 uppercase">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            state.connectionStatus === 'CONNECTED'
                              ? 'bg-emerald-400 fx-live-dot'
                              : state.connectionStatus === 'SYNCING'
                                ? 'bg-amber-400 fx-live-dot'
                                : 'bg-rose-500'
                          }`}
                        />
                        <span>{state.offlineMode ? 'CACHED' : formatRelativeSync(state.lastSyncedAt)}</span>
                      </div>
                    )}
                  </div>

                  <div
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm border-2 bg-slate-950 shadow-lg"
                    style={{ borderColor: `${theme.accentHex}85` }}
                  >
                    {profile?.avatarUrl && !avatarFailed ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.nickname}
                        onError={() => setAvatarFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-sm font-bold text-amber-300">{initials}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Structural Divider */}
              <div className="h-px w-full" style={{ backgroundColor: theme.innerDivider }} />

              {/* LOWER STAGE: Oversized Smartphone-Readable Scoreboard Rail (40px Tabular Numerals!) */}
              <div className="mt-3.5 grid grid-cols-12 items-end gap-0">
                {/* WIN */}
                <div className="col-span-3 pr-4">
                  <div className="font-display text-[12px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                    WIN
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-[40px] leading-none font-extrabold text-white">
                      {animWins}
                    </span>
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  </div>
                  <div className="mt-2 h-[3px] w-11 bg-emerald-400/90" />
                </div>

                {/* LOSE */}
                <div className="col-span-3 border-l px-4" style={{ borderColor: theme.innerDivider }}>
                  <div className="font-display text-[12px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                    LOSE
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-[40px] leading-none font-extrabold text-slate-200">
                      {animLosses}
                    </span>
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                  </div>
                  <div className="mt-2 h-[3px] w-11 bg-rose-500/90" />
                </div>

                {/* WIN RATE + Thick Live Energy Progress Meter */}
                <div className="col-span-4 border-l px-4" style={{ borderColor: theme.innerDivider }}>
                  <div className="font-display text-[12px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                    WIN RATE
                  </div>
                  <div className={`font-mono-num mt-1 text-[40px] leading-none font-extrabold ${theme.accentText}`}>
                    {animWr}
                    <span className="text-xl font-bold opacity-80">%</span>
                  </div>
                  <div className="relative mt-2 h-[4px] w-full overflow-hidden bg-white/12">
                    <div
                      className="relative h-full transition-all duration-700 ease-out"
                      style={{
                        width: `${clampedWr}%`,
                        background: `linear-gradient(90deg, ${theme.accentHex} 0%, #ffffff 100%)`,
                      }}
                    />
                  </div>
                </div>

                {/* STREAK */}
                <div className="col-span-2 border-l pl-4 text-right" style={{ borderColor: theme.innerDivider }}>
                  <div className="font-display text-[12px] font-bold tracking-[0.2em] text-slate-400 uppercase">
                    STRK
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1 font-mono-num text-[40px] leading-none font-extrabold text-white">
                    {stats.currentWinStreak >= 2 && <Flame className="h-6 w-6 text-amber-400" />}
                    <span className={stats.currentWinStreak >= 2 ? 'text-amber-300' : 'text-slate-200'}>
                      {animStreak}
                    </span>
                  </div>
                  <div
                    className="mt-2 ml-auto h-[3px] w-9"
                    style={{
                      backgroundColor: stats.currentWinStreak >= 2 ? '#FB923C' : 'rgba(255,255,255,0.2)',
                    }}
                  />
                </div>
              </div>

              {config.showRecentStrip && state.recentMatches.length > 0 && (
                <div
                  className="mt-3.5 flex items-center justify-between border-t pt-2.5"
                  style={{ borderColor: theme.innerDivider }}
                >
                  <span className="font-display text-[10px] font-bold tracking-[0.22em] text-slate-500 uppercase">
                    RECENT
                  </span>
                  <div className="flex items-center gap-1.5">
                    {state.recentMatches.slice(0, 10).map((m) => (
                      <span
                        key={m.battleId}
                        className={`h-2 w-5 ${
                          m.result === 'WIN'
                            ? 'bg-emerald-400'
                            : m.result === 'LOSS'
                              ? 'bg-rose-500/85'
                              : 'bg-slate-600'
                        }`}
                        title={`${m.result} · ${m.heroName}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SAKUGA-GRADE CANVAS2D BLACK CLOVER ANTI-MAGIC SWORD SLASH + EMBERS + LIGHTNING */}
        <AstaSlashCanvas active={theme.enableAstaSlash} onImpact={handleSlashImpact} />

        {/* MASSIVE PROTRUDING HERO RANK CREST (148px!) */}
        <div className="pointer-events-none absolute -top-6 -left-3 z-20 flex h-[156px] w-[156px] items-center justify-center">
          {profile?.rank.iconUrl ? (
            <img
              src={profile.rank.iconUrl}
              alt={profile.rank.fullName}
              className={`h-[152px] w-[152px] object-contain ${
                theme.isAnimated ? 'fx-crest-float' : 'drop-shadow-[0_14px_24px_rgba(0,0,0,0.88)]'
              }`}
            />
          ) : (
            <Trophy className="h-24 w-24 text-amber-400 drop-shadow-[0_12px_22px_rgba(0,0,0,0.88)]" />
          )}
        </div>
      </div>
    </div>
  );
};
