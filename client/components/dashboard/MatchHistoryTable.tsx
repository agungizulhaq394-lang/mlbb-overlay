import React from 'react';
import { Clock, History, Swords } from 'lucide-react';
import type { MatchRecord } from '../../types';
import { formatDuration } from '../overlay/overlayTheme';

interface MatchHistoryTableProps {
  matches: MatchRecord[];
}

export const MatchHistoryTable: React.FC<MatchHistoryTableProps> = ({ matches }) => {
  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
        <div>
          <h2 className="font-display flex items-center gap-2 text-base font-bold tracking-wider text-white uppercase">
            <History className="h-4 w-4 text-sky-400" />
            Deduplicated Match History
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Unique <code className="font-mono-num text-slate-300">battle_id</code> + composite hash deduplication guarantees zero double-counting.
          </p>
        </div>
        <span className="font-mono-num rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300">
          {matches.length} stored
        </span>
      </div>

      {matches.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500">
          No matches stored yet for this account. Connect a valid User ID & Zone ID to pull recent matches automatically.
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-display text-[11px] tracking-wider text-slate-400 uppercase">
                <th className="py-2.5 pr-3">Result</th>
                <th className="py-2.5 pr-3">Hero</th>
                <th className="py-2.5 pr-3">K / D / A</th>
                <th className="py-2.5 pr-3">Mode</th>
                <th className="py-2.5 pr-3">Duration</th>
                <th className="py-2.5 pr-3">Source</th>
                <th className="py-2.5 pr-3">Match Time</th>
                <th className="py-2.5 text-right">Battle ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {matches.map((m) => (
                <tr key={m.battleId} className="hover:bg-slate-800/35">
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 font-display text-[10px] font-bold tracking-wider uppercase ${
                        m.result === 'WIN'
                          ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
                          : m.result === 'LOSS'
                            ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30'
                            : 'bg-slate-700/40 text-slate-300 ring-1 ring-slate-600/40'
                      }`}
                    >
                      {m.result}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 overflow-hidden rounded-md border border-slate-700 bg-slate-950">
                        {m.heroIconUrl ? (
                          <img src={m.heroIconUrl} alt={m.heroName} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Swords className="h-3.5 w-3.5 text-slate-500" />
                          </div>
                        )}
                      </div>
                      <span className="font-semibold text-white">{m.heroName}</span>
                    </div>
                  </td>
                  <td className="font-mono-num py-2.5 pr-3 font-bold">
                    <span className="text-emerald-300">{m.kills}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-rose-300">{m.deaths}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-sky-300">{m.assists}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">{m.modeName}</td>
                  <td className="font-mono-num py-2.5 pr-3 text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(m.durationSec)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-300">
                      {m.source}
                    </span>
                  </td>
                  <td className="font-mono-num py-2.5 pr-3 text-slate-400">
                    {m.matchTime > 0 ? new Date(m.matchTime * 1000).toLocaleString() : '—'}
                  </td>
                  <td className="font-mono-num py-2.5 text-right text-[11px] text-slate-500">{m.battleId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
