import React from 'react';
import { Award, Flame, Shield, Star, Swords, TrendingUp, Trophy } from 'lucide-react';
import type { FullTrackerState } from '../../types';

interface StatsOverviewProps {
  state: FullTrackerState;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ state }) => {
  const { profile, activeStats, modeBreakdown } = state;

  if (!profile) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
        <Shield className="mx-auto h-10 w-10 text-slate-600" />
        <h3 className="font-display mt-3 text-sm font-bold tracking-wider text-slate-300 uppercase">
          No Player Connected Yet
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Enter any valid MLBB User ID and Zone ID above to fetch live profile, rank stars, career stats, and recent match history.
        </p>
      </section>
    );
  }

  const ranked = modeBreakdown['2'];
  const classic = modeBreakdown['1'];
  const brawl = modeBreakdown['4'];

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Player Identity & Rank Card */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 xl:col-span-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-950">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.nickname}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Shield className="h-7 w-7 text-amber-400" />
                </div>
              )}
              <span className="font-mono-num absolute right-0 bottom-0 rounded-tl-lg bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                Lv.{profile.level}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-xl font-bold text-white">{profile.nickname}</h3>
                {profile.countryCode && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase text-slate-300">
                    {profile.countryCode}
                  </span>
                )}
              </div>
              <div className="font-mono-num mt-0.5 text-xs text-slate-400">
                ID {profile.roleId} <span className="text-slate-600">({profile.zoneId})</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                <span className="rounded-md bg-slate-800/80 px-2 py-0.5">
                  Credit <strong className="font-mono-num text-emerald-300">{profile.creditScore}</strong>
                </span>
                <span className="rounded-md bg-slate-800/80 px-2 py-0.5">
                  Avg KDA <strong className="font-mono-num text-sky-300">{profile.avgKda.toFixed(2)}</strong>
                </span>
                <span className="rounded-md bg-slate-800/80 px-2 py-0.5">
                  MVP <strong className="font-mono-num text-amber-300">{profile.mvpCount.toLocaleString()}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Rank Badge */}
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-right">
            <div className="flex items-center justify-end gap-2">
              {profile.rank.iconUrl && (
                <img src={profile.rank.iconUrl} alt={profile.rank.fullName} className="h-10 w-10 object-contain" />
              )}
              <div>
                <div className="font-display text-xs font-bold uppercase" style={{ color: profile.rank.accentColor }}>
                  {profile.rank.fullName}
                </div>
                <div className="font-mono-num mt-0.5 flex items-center justify-end gap-1 text-base font-extrabold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {profile.rank.stars}
                  {profile.rank.maxStars ? <span className="text-xs text-slate-500">/{profile.rank.maxStars}</span> : null}
                </div>
              </div>
            </div>
            {profile.seasonMaxRank && (
              <div className="mt-1.5 text-[10px] text-slate-400">
                Season Peak: <span className="font-semibold text-slate-200">{profile.seasonMaxRank.fullName} ({profile.seasonMaxRank.stars}★)</span>
              </div>
            )}
          </div>
        </div>

        {/* Mode Breakdown Strip */}
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800 pt-3.5">
          {[
            { name: 'Ranked', data: ranked, accent: 'text-amber-300' },
            { name: 'Classic', data: classic, accent: 'text-sky-300' },
            { name: 'Brawl', data: brawl, accent: 'text-purple-300' },
          ].map((m) => (
            <div key={m.name} className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="font-display text-[10px] font-bold tracking-wider text-slate-400 uppercase">{m.name}</div>
              {m.data ? (
                <>
                  <div className={`font-mono-num mt-0.5 text-sm font-bold ${m.accent}`}>{m.data.winRate.toFixed(1)}% WR</div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    {m.data.wins}W / {m.data.losses}L
                  </div>
                </>
              ) : (
                <div className="mt-1 text-[11px] text-slate-500">Unavailable</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main KPI Grid */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 xl:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold tracking-wider text-white uppercase">
              Active Statistics — {activeStats.label}
            </h3>
            <p className="text-[11px] text-slate-400">
              Formula: <code className="font-mono-num text-amber-300/90">WR = (Total Win / Total Match) × 100%</code>
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono-num text-[11px] text-slate-300">
            Best Streak: <strong className="text-orange-300">{activeStats.bestWinStreak}</strong>
          </span>
        </div>

        {!activeStats.available ? (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/25 p-4 text-xs text-amber-200">
            <div className="font-display font-bold tracking-wider uppercase">Scope Unavailable</div>
            <p className="mt-1 leading-relaxed text-amber-100/80">{activeStats.unavailableReason}</p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5">
              <div className="flex items-center justify-between text-emerald-400">
                <span className="font-display text-[11px] font-bold tracking-wider uppercase">Wins</span>
                <Trophy className="h-4 w-4" />
              </div>
              <div className="font-mono-num mt-2 text-2xl font-extrabold text-emerald-300">
                {activeStats.wins.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/25 bg-rose-950/20 p-3.5">
              <div className="flex items-center justify-between text-rose-400">
                <span className="font-display text-[11px] font-bold tracking-wider uppercase">Losses</span>
                <Swords className="h-4 w-4" />
              </div>
              <div className="font-mono-num mt-2 text-2xl font-extrabold text-rose-300">
                {activeStats.losses.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
              <div className="flex items-center justify-between text-amber-400">
                <span className="font-display text-[11px] font-bold tracking-wider uppercase">Win Rate</span>
                <TrendingUp className="h-4 w-4" />
              </div>
              <div className="font-mono-num mt-2 text-2xl font-extrabold text-amber-300">
                {activeStats.winRate.toFixed(2)}%
              </div>
            </div>

            <div className="rounded-xl border border-orange-500/30 bg-orange-950/20 p-3.5">
              <div className="flex items-center justify-between text-orange-400">
                <span className="font-display text-[11px] font-bold tracking-wider uppercase">Win Streak</span>
                <Flame className="h-4 w-4" />
              </div>
              <div className="font-mono-num mt-2 text-2xl font-extrabold text-orange-300">
                {activeStats.currentWinStreak}
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-3.5">
              <div className="flex items-center justify-between text-sky-400">
                <span className="font-display text-[11px] font-bold tracking-wider uppercase">Matches</span>
                <Award className="h-4 w-4" />
              </div>
              <div className="font-mono-num mt-2 text-2xl font-extrabold text-white">
                {activeStats.totalMatches.toLocaleString()}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
