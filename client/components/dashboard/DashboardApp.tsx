import React from 'react';
import { Radio, ShieldCheck } from 'lucide-react';
import { useTrackerStream } from '../../hooks/useTrackerStream';
import type { OverlayConfig, StatsScope, SyncSettings } from '../../types';
import { ConnectionPanel } from './ConnectionPanel';
import { MatchHistoryTable } from './MatchHistoryTable';
import { OverlayStudio } from './OverlayStudio';
import { SettingsPanel } from './SettingsPanel';
import { StatsOverview } from './StatsOverview';

export const DashboardApp: React.FC = () => {
  const { state, setState, activeEvent, streamConnected } = useTrackerStream();

  const postJson = async (url: string, method: 'POST' | 'PATCH', body?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error || `Request failed (${res.status})`);
    }
    setState(json);
  };

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06080e] text-slate-300">
        <div className="text-center">
          <div className="font-display text-lg font-bold tracking-widest text-amber-400 uppercase">
            Initializing MLBB Stream Telemetry...
          </div>
          <p className="mt-1 text-xs text-slate-500">Connecting to local SQLite & Sync Engine</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-14">
      {/* Top Broadcast Control Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#06080e]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="esports-plate-sm flex h-9 w-9 items-center justify-center bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_20px_rgba(245,185,66,0.35)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold tracking-[0.12em] text-white uppercase">
                MLBB Auto Stream Overlay
              </h1>
              <p className="text-[11px] text-slate-400">
                Real-Time Player Statistics Tracker & Always-On OBS Broadcast HUD
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-num text-[11px] font-semibold ${
                streamConnected
                  ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              SSE {streamConnected ? 'LIVE' : 'RECONNECTING'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-7xl space-y-6 px-5">
        <ConnectionPanel
          state={state}
          onConnect={(roleId, zoneId, seasonLabel) => postJson('/api/connect', 'POST', { roleId, zoneId, seasonLabel })}
          onDisconnect={() => postJson('/api/disconnect', 'POST')}
          onSyncNow={() => postJson('/api/sync', 'POST')}
          onScopeChange={(scope: StatsScope) => postJson('/api/settings', 'PATCH', { activeScope: scope })}
          onSaveSeasonBaseline={(wins, losses, seasonLabel) =>
            postJson('/api/season-baseline', 'POST', { wins, losses, seasonLabel })
          }
        />

        <StatsOverview state={state} />

        <OverlayStudio
          state={state}
          activeEvent={activeEvent}
          onUpdateConfig={(partial: Partial<OverlayConfig>) => postJson('/api/overlay-config', 'PATCH', partial)}
        />

        <MatchHistoryTable matches={state.recentMatches} />

        <SettingsPanel
          state={state}
          onUpdateSettings={(partial: Partial<SyncSettings>) => postJson('/api/settings', 'PATCH', partial)}
          onResetSession={(resetSeasonToo) => postJson('/api/reset-session', 'POST', { resetSeasonToo })}
        />
      </main>
    </div>
  );
};
