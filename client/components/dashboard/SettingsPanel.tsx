import React from 'react';
import { Database, Download, RotateCcw, Server, Sliders, Terminal } from 'lucide-react';
import type { FullTrackerState, SyncSettings } from '../../types';

interface SettingsPanelProps {
  state: FullTrackerState;
  onUpdateSettings: (partial: Partial<SyncSettings>) => Promise<void>;
  onResetSession: (resetSeasonToo: boolean) => Promise<void>;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  state,
  onUpdateSettings,
  onResetSession,
}) => {
  const { settings, adapterHealth } = state;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Sync & Local Data Controls */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 lg:col-span-6">
        <h3 className="font-display flex items-center gap-2 text-sm font-bold tracking-wider text-white uppercase">
          <Sliders className="h-4 w-4 text-amber-400" />
          Sync Engine & Data Management
        </h3>

        <div className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Automatic Sync Interval</span>
              <span className="font-mono-num font-bold text-amber-300">{settings.syncIntervalSec}s</span>
            </div>
            <input
              type="range"
              min={15}
              max={180}
              step={5}
              value={settings.syncIntervalSec}
              onChange={(e) => void onUpdateSettings({ syncIntervalSec: Number(e.target.value) })}
              className="mt-1.5 w-full accent-amber-400"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Minimum 15s enforced to protect Moonton&apos;s server from rate limits (-45). Recommended: 30s.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => void onResetSession(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 py-2 font-display text-xs font-bold tracking-wider text-amber-300 uppercase transition hover:bg-amber-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Stream Session
            </button>

            <button
              type="button"
              onClick={() => void onResetSession(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 font-display text-xs font-bold tracking-wider text-rose-300 uppercase transition hover:bg-rose-500/25"
            >
              <Database className="h-3.5 w-3.5" />
              Reset Session + Season
            </button>

            <a
              href="/api/export?format=json"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase transition hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </a>

            <a
              href="/api/export?format=csv"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase transition hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </div>
        </div>
      </div>

      {/* Adapter Health & Local Bridge */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 lg:col-span-6">
        <h3 className="font-display flex items-center gap-2 text-sm font-bold tracking-wider text-white uppercase">
          <Server className="h-4 w-4 text-sky-400" />
          Data Source Adapter Architecture
        </h3>

        <div className="mt-3 space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
            <div>
              <div className="font-semibold text-white">1. Moonton Native SDP Protocol (Primary)</div>
              <div className="font-mono-num text-[11px] text-slate-400">
                v{adapterHealth.moontonProtocol.protocolVersion} · {adapterHealth.moontonProtocol.sessionZone || 'Idle'}
              </div>
            </div>
            <span className="font-mono-num rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              {adapterHealth.moontonProtocol.status}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
            <div>
              <div className="font-semibold text-white">2. Rone Arena Asset Catalog (Cached 6h)</div>
              <div className="font-mono-num text-[11px] text-slate-400">
                {adapterHealth.roneArenaAssets.heroCount} heroes · {adapterHealth.roneArenaAssets.rankCount} rank icons
              </div>
            </div>
            <span className="font-mono-num rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
              {adapterHealth.roneArenaAssets.status}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
            <div>
              <div className="font-semibold text-white">3. Isan Fast Account Pre-Check</div>
              <div className="font-mono-num text-[11px] text-slate-400">
                api.isan.eu.org · {adapterHealth.isanPrecheck.lastLatencyMs !== null ? `${adapterHealth.isanPrecheck.lastLatencyMs}ms` : 'Standby'}
              </div>
            </div>
            <span className="font-mono-num rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
              {adapterHealth.isanPrecheck.status}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Terminal className="h-3.5 w-3.5 text-amber-400" />
                4. Local ADB / OCR Bridge Webhook
              </div>
              <div className="font-mono-num text-[11px] text-slate-400">
                POST /api/bridge/event · Events: {adapterHealth.localBridge.eventsReceived}
              </div>
            </div>
            <span className="font-mono-num rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              READY
            </span>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-slate-500">
          {adapterHealth.roneArenaAssets.attribution}
        </p>
      </div>
    </section>
  );
};
