import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Loader2,
  Plug,
  PlugZap,
  RefreshCw,
  Save,
  Stethoscope,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { ConnectionTestResult, FullTrackerState, StatsScope } from '../../types';

interface ConnectionPanelProps {
  state: FullTrackerState;
  onConnect: (roleId: number, zoneId: number, seasonLabel: string) => Promise<void>;
  onDisconnect: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onScopeChange: (scope: StatsScope) => Promise<void>;
  onSaveSeasonBaseline: (wins: number, losses: number, seasonLabel: string) => Promise<void>;
}

const SCOPE_OPTIONS: Array<{ value: StatsScope; label: string; desc: string }> = [
  { value: 'season_tracked', label: 'Season Ini (Baseline + Auto)', desc: 'W/L & WR Season Ini (otomatis bertambah setiap match)' },
  { value: 'session', label: 'Live Stream Session', desc: 'Matches detected since session start' },
  { value: 'ranked', label: 'Ranked Career', desc: 'Live Moonton Ranked All-Season' },
  { value: 'classic', label: 'Classic Career', desc: 'Live Moonton Classic All-Season' },
  { value: 'brawl', label: 'Brawl Career', desc: 'Live Moonton Brawl All-Season' },
  { value: 'all_time', label: 'All-Time Career', desc: 'Live Moonton total career stats' },
];

export const ConnectionPanel: React.FC<ConnectionPanelProps> = ({
  state,
  onConnect,
  onDisconnect,
  onSyncNow,
  onScopeChange,
  onSaveSeasonBaseline,
}) => {
  const [roleIdInput, setRoleIdInput] = useState(state.settings.roleId ? String(state.settings.roleId) : '');
  const [zoneIdInput, setZoneIdInput] = useState(state.settings.zoneId ? String(state.settings.zoneId) : '');
  const [seasonLabel, setSeasonLabel] = useState(state.settings.seasonLabel || 'S39');
  const [baseWinsInput, setBaseWinsInput] = useState(String(state.profile?.seasonBaselineWins ?? 0));
  const [baseLossesInput, setBaseLossesInput] = useState(String(state.profile?.seasonBaselineLosses ?? 0));
  const [savingBaseline, setSavingBaseline] = useState(false);
  const [baselineSavedMsg, setBaselineSavedMsg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (state.settings.roleId && !roleIdInput) setRoleIdInput(String(state.settings.roleId));
    if (state.settings.zoneId && !zoneIdInput) setZoneIdInput(String(state.settings.zoneId));
  }, [state.settings.roleId, state.settings.zoneId]);

  useEffect(() => {
    if (state.profile) {
      setBaseWinsInput(String(state.profile.seasonBaselineWins ?? 0));
      setBaseLossesInput(String(state.profile.seasonBaselineLosses ?? 0));
    }
  }, [state.profile?.id, state.profile?.seasonBaselineWins, state.profile?.seasonBaselineLosses]);

  const handleSaveBaseline = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(0, Math.round(Number(baseWinsInput) || 0));
    const l = Math.max(0, Math.round(Number(baseLossesInput) || 0));
    setSavingBaseline(true);
    try {
      await onSaveSeasonBaseline(w, l, seasonLabel.trim() || 'S39');
      setBaselineSavedMsg(true);
      window.setTimeout(() => setBaselineSavedMsg(false), 2500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save Season Baseline');
    } finally {
      setSavingBaseline(false);
    }
  };

  const parseIds = (): { roleId: number; zoneId: number } | null => {
    const roleId = Number(roleIdInput.trim());
    const zoneId = Number(zoneIdInput.trim());
    if (!Number.isSafeInteger(roleId) || roleId <= 0) {
      setFormError('User ID must be a valid positive number (e.g. 1522298835).');
      return null;
    }
    if (!Number.isSafeInteger(zoneId) || zoneId <= 0) {
      setFormError('Zone / Server ID must be a valid positive number (e.g. 16372).');
      return null;
    }
    setFormError(null);
    return { roleId, zoneId };
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = parseIds();
    if (!ids) return;
    setBusy(true);
    try {
      await onConnect(ids.roleId, ids.zoneId, seasonLabel.trim() || 'S39');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to connect');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    const ids = parseIds();
    if (!ids) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids),
      });
      const json = (await res.json()) as ConnectionTestResult;
      setTestResult(json);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const statusBadge =
    state.connectionStatus === 'CONNECTED'
      ? {
          cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          dot: 'bg-emerald-400 anim-live-dot',
          label: 'CONNECTED',
        }
      : state.connectionStatus === 'SYNCING'
        ? {
            cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
            dot: 'bg-amber-400 anim-live-dot',
            label: 'SYNCING',
          }
        : {
            cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
            dot: 'bg-rose-500',
            label: 'DISCONNECTED',
          };

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-base font-bold tracking-wider text-white uppercase">
            Account Connection & Live Sync
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Enter your MLBB User ID & Zone ID once. Nickname, rank, stars, WR, and matches sync automatically via Moonton Native SDP Protocol.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {state.offlineMode && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono-num text-[11px] font-bold text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              OFFLINE CACHE
            </span>
          )}
          <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono-num text-xs font-bold ${statusBadge.cls}`}>
            <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} />
            {statusBadge.label}
          </span>
        </div>
      </div>

      <form onSubmit={handleConnect} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-3">
          <label className="mb-1 block font-display text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            MLBB User ID (Role ID)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={roleIdInput}
            onChange={(e) => setRoleIdInput(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="e.g. 1522298835"
            className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block font-display text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Zone / Server ID
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={zoneIdInput}
            onChange={(e) => setZoneIdInput(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="e.g. 16372"
            className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block font-display text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Season Tag
          </label>
          <input
            type="text"
            value={seasonLabel}
            onChange={(e) => setSeasonLabel(e.target.value)}
            placeholder="S39"
            className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-5">
          <label className="mb-1 block font-display text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Displayed Statistics Scope
          </label>
          <select
            value={state.settings.activeScope}
            onChange={(e) => void onScopeChange(e.target.value as StatsScope)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            {SCOPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} — {opt.desc}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 md:col-span-12">
          <button
            type="submit"
            disabled={busy || state.connectionStatus === 'SYNCING'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition hover:bg-amber-300 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
            Connect & Auto-Sync
          </button>

          <button
            type="button"
            onClick={() => void onDisconnect()}
            disabled={state.connectionStatus === 'DISCONNECTED' && !state.nextSyncAt}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase transition hover:bg-slate-700 disabled:opacity-40"
          >
            <Plug className="h-4 w-4" />
            Disconnect
          </button>

          <button
            type="button"
            onClick={() => void onSyncNow()}
            disabled={!state.settings.roleId || state.connectionStatus === 'SYNCING'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-500/15 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-sky-300 uppercase transition hover:bg-sky-500/25 disabled:opacity-40"
          >
            <RefreshCw className={`h-4 w-4 ${state.connectionStatus === 'SYNCING' ? 'animate-spin' : ''}`} />
            Sync Now
          </button>

          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={testing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-600 bg-slate-950/70 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase transition hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />}
            Test Connection
          </button>

          {state.lastSyncedAt && (
            <div className="ml-auto flex items-center gap-1.5 font-mono-num text-xs text-slate-400">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Last synced: {new Date(state.lastSyncedAt).toLocaleTimeString()}
              {state.adapterHealth.moontonProtocol.lastLatencyMs !== null && (
                <span className="text-slate-500">({state.adapterHealth.moontonProtocol.lastLatencyMs}ms)</span>
              )}
            </div>
          )}
        </div>
      </form>

      {/* Season Ini Starting Baseline (Input 1x -> Auto-Increment Every Match) */}
      {state.profile && (
        <form
          onSubmit={handleSaveBaseline}
          className="mt-4 rounded-xl border border-amber-400/25 bg-gradient-to-r from-amber-950/20 via-slate-950/80 to-slate-950/80 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-amber-400" />
              <div>
                <div className="font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
                  Season {state.profile.seasonLabel} W/L Baseline (Input 1× Saja)
                </div>
                <p className="text-[11px] text-slate-400">
                  Isi angka W/L Season Ini dari profil MLBB Anda sekali saja. Setelah disimpan, setiap match baru otomatis menambah W/L & menghitung ulang WR Season Ini!
                </p>
              </div>
            </div>

            <div className="font-mono-num rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-[11px] text-slate-300">
              Baseline <span className="font-bold text-white">{state.profile.seasonBaselineWins}W/{state.profile.seasonBaselineLosses}L</span>
              {' '}+ Auto <span className="font-bold text-emerald-400">+{state.profile.seasonAutoWins}W</span>/<span className="font-bold text-rose-400">+{state.profile.seasonAutoLosses}L</span>
              {' '}= <span className="font-bold text-amber-300">{state.scopes.season_tracked.wins}W / {state.scopes.season_tracked.losses}L ({state.scopes.season_tracked.winRate.toFixed(1)}% WR)</span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="w-36">
              <label className="mb-1 block font-display text-[10px] font-bold tracking-wider text-emerald-300/90 uppercase">
                Win Season Ini
              </label>
              <input
                type="number"
                min={0}
                value={baseWinsInput}
                onChange={(e) => setBaseWinsInput(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-emerald-500/35 bg-slate-950 px-3 py-1.5 text-sm font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="w-36">
              <label className="mb-1 block font-display text-[10px] font-bold tracking-wider text-rose-300/90 uppercase">
                Lose Season Ini
              </label>
              <input
                type="number"
                min={0}
                value={baseLossesInput}
                onChange={(e) => setBaseLossesInput(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-rose-500/35 bg-slate-950 px-3 py-1.5 text-sm font-bold text-rose-300 focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-1.5">
              <div className="font-display text-[9px] font-bold tracking-widest text-slate-400 uppercase">Preview WR</div>
              <div className="font-mono-num text-sm font-extrabold text-amber-300">
                {(() => {
                  const tw = Math.max(0, Number(baseWinsInput) || 0) + state.profile.seasonAutoWins;
                  const tl = Math.max(0, Number(baseLossesInput) || 0) + state.profile.seasonAutoLosses;
                  const tm = tw + tl;
                  return tm > 0 ? `${((tw / tm) * 100).toFixed(1)}%` : '0.0%';
                })()}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingBaseline}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition hover:bg-amber-300 disabled:opacity-50"
            >
              {savingBaseline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {baselineSavedMsg ? 'Tersimpan!' : 'Simpan Baseline Season'}
            </button>
          </div>
        </form>
      )}

      {(formError || state.lastError) && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <div className="font-display font-bold tracking-wider uppercase">
              {state.lastErrorCode ? `Error · ${state.lastErrorCode}` : 'Connection Error'}
            </div>
            <p className="mt-0.5 text-rose-200/90">{formError || state.lastError}</p>
            {state.retryCount > 0 && state.nextSyncAt && (
              <p className="mt-1 font-mono-num text-[11px] text-amber-300">
                Auto-recovery retry #{state.retryCount} scheduled at {new Date(state.nextSyncAt).toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Step-by-step Diagnostics from "Test Connection" */}
      {testResult && (
        <div className="mt-4 rounded-xl border border-slate-700/80 bg-slate-950/85 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-400" />
              )}
              <span className="font-display text-xs font-bold tracking-wider text-white uppercase">
                Connection Diagnostic Report — {testResult.ok ? 'VERIFIED LIVE' : `FAILED (${testResult.errorCode})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTestResult(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>

          <div className="mt-3 space-y-1.5">
            {testResult.steps.map((s, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  {s.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                  <span className="font-semibold text-slate-200">{s.step}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-400">
                  <span className="max-w-md truncate">{s.detail}</span>
                  <span className="font-mono-num shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                    {s.latencyMs}ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
