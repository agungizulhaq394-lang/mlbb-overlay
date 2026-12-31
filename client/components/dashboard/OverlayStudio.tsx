import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Layers, Move, RotateCcw, Sparkles } from 'lucide-react';
import type {
  CustomWidgetBox,
  FullTrackerState,
  OverlayConfig,
  OverlayLayout,
  OverlayVisualMode,
  TrackerEvent,
} from '../../types';
import { OverlayCanvas } from '../overlay/OverlayCanvas';

interface OverlayStudioProps {
  state: FullTrackerState;
  activeEvent: TrackerEvent | null;
  onUpdateConfig: (partial: Partial<OverlayConfig>) => Promise<void>;
}

const LAYOUT_SPECS: Array<{ id: OverlayLayout; name: string; dims: string; obsW: number; obsH: number }> = [
  { id: 'full', name: 'Scene 3 · Bottom Rank', dims: '740 × 245', obsW: 760, obsH: 280 },
  { id: 'top_banner', name: 'Scene 1 · Top Goal Banner', dims: '710 × 150', obsW: 720, obsH: 170 },
  { id: 'compact', name: 'Compact Ticker', dims: '600 × 125', obsW: 620, obsH: 155 },
  { id: 'minimal', name: 'Corner Rank Bug', dims: '370 × 145', obsW: 390, obsH: 180 },
  { id: 'match', name: 'Last Match Card', dims: '430 × 185', obsW: 450, obsH: 220 },
  { id: 'custom', name: 'Custom Layout', dims: '780 × 400', obsW: 800, obsH: 420 },
];

const MODE_OPTIONS: Array<{ id: OverlayVisualMode; name: string; desc: string }> = [
  { id: 'static', name: 'Pure Broadcast', desc: 'Zero motion, matte titanium plate' },
  { id: 'animated', name: 'Obsidian Glass', desc: 'Frosted dark smoke + metallic glint' },
  { id: 'esports', name: 'MPL Championship', desc: 'Chamfered carbon + viewfinder ticks' },
  { id: 'neon', name: 'Tactical HUD', desc: 'Coordinate grid + optical sweep' },
  { id: 'black_clover', name: 'Black Clover · Asta', desc: 'Anti-Magic ink embers + Demon-Slayer slash' },
];

const DEFAULT_CUSTOM_BOXES: CustomWidgetBox[] = [
  { id: 'identity', label: 'Player Identity', visible: true, x: 24, y: 24, width: 300, scale: 1 },
  { id: 'rank', label: 'Rank & Stars', visible: true, x: 24, y: 112, width: 360, scale: 1.1 },
  { id: 'stats', label: 'Session W / L / WR', visible: true, x: 404, y: 24, width: 330, scale: 1 },
  { id: 'streak', label: 'Win Streak', visible: true, x: 404, y: 132, width: 170, scale: 1 },
  { id: 'lastMatch', label: 'Last Match', visible: false, x: 24, y: 240, width: 410, scale: 1 },
  { id: 'recentHistory', label: 'Recent Form', visible: false, x: 454, y: 240, width: 250, scale: 1 },
];

export const OverlayStudio: React.FC<OverlayStudioProps> = ({ state, activeEvent, onUpdateConfig }) => {
  const cfg = state.overlayConfig;
  const [backdrop, setBackdrop] = useState<'checker' | 'dark' | 'arena'>('checker');
  const [copied, setCopied] = useState(false);
  const [copiedTop, setCopiedTop] = useState(false);
  const [selectedWidget, setSelectedWidget] = useState<CustomWidgetBox['id'] | null>('identity');

  const activeSpec = LAYOUT_SPECS.find((s) => s.id === cfg.layout) ?? LAYOUT_SPECS[0];

  const overlayUrl = `${window.location.origin}/overlay?layout=${cfg.layout}&mode=${cfg.mode}&scope=${cfg.scope}&hue=${cfg.accentHue}&scale=${cfg.scale}`;
  const topBannerUrl = `${window.location.origin}/overlay?layout=top_banner&mode=${cfg.mode}&scope=${cfg.scope}&hue=${cfg.accentHue}&scale=${cfg.scale}`;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const copyTopUrl = async () => {
    try {
      await navigator.clipboard.writeText(topBannerUrl);
      setCopiedTop(true);
      window.setTimeout(() => setCopiedTop(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleMoveWidget = (id: CustomWidgetBox['id'], x: number, y: number) => {
    const next = cfg.customWidgets.map((w) => (w.id === id ? { ...w, x, y } : w));
    void onUpdateConfig({ customWidgets: next });
  };

  const handleWidgetPatch = (id: CustomWidgetBox['id'], patch: Partial<CustomWidgetBox>) => {
    const next = cfg.customWidgets.map((w) => (w.id === id ? { ...w, ...patch } : w));
    void onUpdateConfig({ customWidgets: next });
  };

  const backdropClass =
    backdrop === 'checker'
      ? 'bg-checkerboard'
      : backdrop === 'arena'
        ? 'bg-gradient-to-br from-emerald-950 via-slate-900 to-indigo-950'
        : 'bg-slate-950';

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display flex items-center gap-2 text-base font-bold tracking-wider text-white uppercase">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Always-On OBS Overlay Studio
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            True transparent OBS Browser Source with seamless 60 FPS ambient looping and real-time SSE updates.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs">
          {(['checker', 'dark', 'arena'] as const).map((bg) => (
            <button
              key={bg}
              type="button"
              onClick={() => setBackdrop(bg)}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-display text-[11px] font-semibold uppercase transition ${
                backdrop === bg ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {bg === 'checker' ? 'Transparent' : bg === 'dark' ? 'Dark' : 'Arena'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview Stage */}
      <div className={`mt-4 overflow-auto rounded-xl border border-slate-800 p-6 ${backdropClass}`}>
        <div className="min-h-[220px]">
          <OverlayCanvas
            state={state}
            activeEvent={activeEvent}
            interactiveCustom={cfg.layout === 'custom'}
            selectedWidgetId={selectedWidget}
            onSelectWidget={setSelectedWidget}
            onMoveWidget={handleMoveWidget}
          />
        </div>
      </div>

      {/* OBS URL Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-400/25 bg-slate-950/90 p-3">
        <div className="min-w-0 flex-1">
          <div className="font-display text-[10px] font-bold tracking-widest text-amber-300 uppercase">
            OBS Browser Source URL · Recommended Size: {activeSpec.obsW} × {activeSpec.obsH} px · 60 FPS
          </div>
          <div className="font-mono-num mt-0.5 truncate text-xs text-slate-200">{overlayUrl}</div>
        </div>
        <button
          type="button"
          onClick={() => void copyUrl()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 font-display text-xs font-bold tracking-wider text-slate-950 uppercase transition hover:bg-amber-300"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied!' : 'Copy OBS URL'}
        </button>
        <a
          href={overlayUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase transition hover:border-sky-400/50 hover:text-sky-300"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open
        </a>
      </div>

      {/* Layout & Visual Mode Controls */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <label className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-300 uppercase">
            <Layers className="h-3.5 w-3.5 text-amber-400" />
            Overlay Layout Variant
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {LAYOUT_SPECS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void onUpdateConfig({ layout: item.id })}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                  cfg.layout === item.id
                    ? 'border-amber-400 bg-amber-400/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-display text-xs font-bold">{item.name}</div>
                <div className="font-mono-num mt-0.5 text-[10px] text-slate-400">{item.dims}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6">
          <label className="mb-2 block font-display text-xs font-bold tracking-wider text-slate-300 uppercase">
            Animation & Broadcast Visual Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => void onUpdateConfig({ mode: m.id })}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                  cfg.mode === m.id
                    ? 'border-sky-400 bg-sky-400/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-display text-xs font-bold">{m.name}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Fine-Tuning Row */}
        <div className="flex flex-wrap items-center gap-5 border-t border-slate-800 pt-4 lg:col-span-12">
          <div>
            <span className="mb-1.5 block font-display text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Accent Hue
            </span>
            <div className="flex items-center gap-2">
              {(
                [
                  { id: 'gold', color: 'bg-amber-400' },
                  { id: 'cyan', color: 'bg-sky-400' },
                  { id: 'crimson', color: 'bg-rose-400' },
                  { id: 'emerald', color: 'bg-emerald-400' },
                ] as const
              ).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => void onUpdateConfig({ accentHue: h.id })}
                  className={`h-7 w-7 cursor-pointer rounded-full ${h.color} transition ${
                    cfg.accentHue === h.id ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-65 hover:opacity-100'
                  }`}
                  title={h.id}
                />
              ))}
            </div>
          </div>

          <div className="min-w-[180px]">
            <span className="mb-1 block font-display text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Overlay Scale: <span className="font-mono-num text-amber-300">{cfg.scale.toFixed(2)}x</span>
            </span>
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.05}
              value={cfg.scale}
              onChange={(e) => void onUpdateConfig({ scale: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            {(
              [
                ['showRecentStrip', 'Show Recent Form'],
                ['showSyncBadge', 'Show Live Dot'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={cfg[key]}
                  onChange={(e) => void onUpdateConfig({ [key]: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Scene 1 Top Banner Goal Settings (Editable Live -> Syncs Instantly via SSE!) */}
        <div className="rounded-xl border border-rose-500/25 bg-slate-950/80 p-4 lg:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-display text-xs font-bold tracking-wider text-rose-300 uppercase">
                Scene 1 · Top Goal Banner Settings (Stream Vertikal Atas)
              </div>
              <p className="text-[11px] text-slate-400">
                Ubah judul challenge & target bintang di sini — langsung sinkron real-time ke Browser Source atas tanpa reload!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyTopUrl()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-rose-200 uppercase transition hover:bg-rose-500/25"
              >
                {copiedTop ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedTop ? 'Top URL Copied!' : 'Copy Scene 1 Top URL'}
              </button>
              <a
                href="/backdrops/black-clover-vertical.png"
                download="black-clover-vertical-1080x1920.png"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-amber-200 uppercase transition hover:bg-amber-500/25"
              >
                Download 9:16 Backdrop PNG (0% CPU)
              </a>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block font-display text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Judul Utama (Hook)
              </label>
              <input
                type="text"
                value={cfg.topBannerTitle ?? 'ROAD TO MYTHICAL HONOR'}
                onChange={(e) => void onUpdateConfig({ topBannerTitle: e.target.value })}
                placeholder="ROAD TO MYTHICAL HONOR"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block font-display text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Sub-Judul / Challenge
              </label>
              <input
                type="text"
                value={cfg.topBannerSubtitle ?? ''}
                onChange={(e) => void onUpdateConfig({ topBannerSubtitle: e.target.value })}
                placeholder="SOLO RANK PUSH · NO DARK SYSTEM"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-200 focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block font-display text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Target Bintang (★)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={cfg.targetStars ?? 25}
                  onChange={(e) => void onUpdateConfig({ targetStars: Math.max(1, Number(e.target.value) || 25) })}
                  className="font-mono-num w-20 rounded-lg border border-amber-500/40 bg-slate-900 px-2.5 py-1.5 text-sm font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                />
                {[25, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      void onUpdateConfig({
                        targetStars: preset,
                        topBannerTitle:
                          preset === 25
                            ? 'ROAD TO MYTHICAL HONOR'
                            : preset === 50
                              ? 'ROAD TO MYTHICAL GLORY'
                              : 'ROAD TO MYTHICAL IMMORTAL',
                      })
                    }
                    className={`cursor-pointer rounded border px-2 py-1.5 font-mono-num text-[11px] font-bold transition ${
                      cfg.targetStars === preset
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}★
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Custom Layout Widget Controls */}
        {cfg.layout === 'custom' && (
          <div className="rounded-xl border border-sky-500/30 bg-slate-950/80 p-4 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-xs font-bold tracking-wider text-sky-300 uppercase">
                <Move className="h-4 w-4" />
                Custom Layout Editor — Drag widgets on the preview canvas above or fine-tune below
              </div>
              <button
                type="button"
                onClick={() => void onUpdateConfig({ customWidgets: DEFAULT_CUSTOM_BOXES })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Positions
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {cfg.customWidgets.map((w) => (
                <div
                  key={w.id}
                  onClick={() => setSelectedWidget(w.id)}
                  className={`rounded-lg border p-2.5 text-xs ${
                    selectedWidget === w.id ? 'border-sky-400 bg-sky-950/30' : 'border-slate-800 bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-white">
                      <input
                        type="checkbox"
                        checked={w.visible}
                        onChange={(e) => handleWidgetPatch(w.id, { visible: e.target.checked })}
                        className="accent-sky-400"
                      />
                      {w.label}
                    </label>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      {w.x},{w.y}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-[10px] text-slate-400">
                      Width ({w.width}px)
                      <input
                        type="range"
                        min={150}
                        max={520}
                        step={10}
                        value={w.width}
                        onChange={(e) => handleWidgetPatch(w.id, { width: Number(e.target.value) })}
                        className="w-full accent-sky-400"
                      />
                    </label>
                    <label className="text-[10px] text-slate-400">
                      Scale ({w.scale.toFixed(2)}x)
                      <input
                        type="range"
                        min={0.75}
                        max={1.35}
                        step={0.05}
                        value={w.scale}
                        onChange={(e) => handleWidgetPatch(w.id, { scale: Number(e.target.value) })}
                        className="w-full accent-sky-400"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
