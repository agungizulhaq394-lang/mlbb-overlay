import React from 'react';
import { Clock, Flame, Swords } from 'lucide-react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { AmbientParticles } from './AmbientParticles';
import { EventBanner } from './EventBanner';
import { formatDuration, getEventSurgeClass, resolveOverlayTheme } from './overlayTheme';

interface OverlayProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
}

export const MatchResultOverlay: React.FC<OverlayProps> = ({ state, stats, config, activeEvent }) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const surgeClass = getEventSurgeClass(activeEvent);
  const match = state.lastMatch;

  const animWr = useAnimatedNumber(stats.winRate, 1);
  const animStreak = useAnimatedNumber(stats.currentWinStreak, 0);

  const isWin = match?.result === 'WIN';
  const isLoss = match?.result === 'LOSS';
  const resultAccent = isWin ? '#10B981' : isLoss ? '#F43F5E' : theme.accentHex;

  return (
    <div className="w-[410px] text-slate-100">
      <EventBanner event={activeEvent} />

      <div
        className={`relative overflow-hidden border shadow-[0_16px_40px_rgba(0,0,0,0.75)] ${
          theme.useChamfer ? 'broadcast-chassis-sm' : 'rounded-lg'
        } ${theme.enableSpecular ? 'fx-specular' : ''} ${surgeClass}`}
        style={{
          backgroundImage: theme.chassisBg,
          borderColor: `${resultAccent}55`,
        }}
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: resultAccent }} />
        <AmbientParticles active={theme.enableParticles} color={resultAccent} count={10} />

        <div className="relative z-10 p-4 pl-5">
          {!match ? (
            <div className="py-3 text-center text-xs text-slate-400">Waiting for match data...</div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-13 w-13 overflow-hidden rounded-sm border border-white/15 bg-slate-950">
                    {match.heroIconUrl ? (
                      <img src={match.heroIconUrl} alt={match.heroName} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Swords className="h-5 w-5 text-slate-400" />
                      </div>
                    )}
                  </div>
                  <div className="leading-none">
                    <div
                      className="font-display text-2xl font-extrabold tracking-[0.1em] uppercase italic"
                      style={{ color: resultAccent }}
                    >
                      {isWin ? 'VICTORY' : isLoss ? 'DEFEAT' : 'INVALID'}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">{match.heroName}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{match.modeName}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Clock className="h-3 w-3" />
                        {formatDuration(match.durationSec)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-l pl-3.5 text-right leading-none" style={{ borderColor: theme.innerDivider }}>
                  <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">K / D / A</div>
                  <div className="font-mono-num mt-1 text-xl font-extrabold">
                    <span className="text-emerald-400">{match.kills}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-rose-400">{match.deaths}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-sky-300">{match.assists}</span>
                  </div>
                </div>
              </div>

              <div
                className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs"
                style={{ borderColor: theme.innerDivider }}
              >
                <div className="font-mono-num text-slate-300">
                  <span className="font-bold text-emerald-400">{stats.wins}W</span>
                  <span className="mx-1 text-slate-600">—</span>
                  <span className="font-bold text-rose-400">{stats.losses}L</span>
                  <span className="mx-2 text-slate-600">|</span>
                  <span className={`font-bold ${theme.accentText}`}>{animWr}% WR</span>
                </div>
                <div className="flex items-center gap-1 font-mono-num font-bold text-amber-300">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  <span>{animStreak}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
