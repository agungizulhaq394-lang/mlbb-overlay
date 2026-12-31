import React from 'react';
import type {
  CustomWidgetBox,
  FullTrackerState,
  OverlayConfig,
  OverlayLayout,
  OverlayVisualMode,
  StatsScope,
  TrackerEvent,
} from '../../types';
import { BackdropOverlay } from './BackdropOverlay';
import { CompactOverlay } from './CompactOverlay';
import { CustomOverlay } from './CustomOverlay';
import { FullOverlay } from './FullOverlay';
import { MatchResultOverlay } from './MatchResultOverlay';
import { MinimalHud } from './MinimalHud';
import { TopBannerOverlay } from './TopBannerOverlay';

interface OverlayCanvasProps {
  state: FullTrackerState;
  activeEvent: TrackerEvent | null;
  overrideConfig?: Partial<OverlayConfig>;
  interactiveCustom?: boolean;
  selectedWidgetId?: CustomWidgetBox['id'] | null;
  onSelectWidget?: (id: CustomWidgetBox['id']) => void;
  onMoveWidget?: (id: CustomWidgetBox['id'], x: number, y: number) => void;
}

export function parseOverlayQueryParams(search: string): Partial<OverlayConfig> {
  const params = new URLSearchParams(search);
  const out: Partial<OverlayConfig> = {};

  const layout = params.get('layout') as OverlayLayout | null;
  if (layout && ['compact', 'full', 'minimal', 'match', 'custom', 'top_banner', 'backdrop'].includes(layout)) {
    out.layout = layout;
  }
  const mode = params.get('mode') as OverlayVisualMode | null;
  if (mode && ['static', 'animated', 'esports', 'neon', 'black_clover'].includes(mode)) {
    out.mode = mode;
  }
  const scope = params.get('scope') as StatsScope | null;
  if (scope && ['all_time', 'ranked', 'classic', 'brawl', 'session', 'season_tracked'].includes(scope)) {
    out.scope = scope;
  }
  const hue = params.get('hue') as OverlayConfig['accentHue'] | null;
  if (hue && ['gold', 'cyan', 'crimson', 'emerald'].includes(hue)) {
    out.accentHue = hue;
  }
  const scaleRaw = params.get('scale');
  if (scaleRaw) {
    const n = Number(scaleRaw);
    if (Number.isFinite(n) && n >= 0.5 && n <= 2) out.scale = n;
  }
  return out;
}

export const OverlayCanvas: React.FC<OverlayCanvasProps> = ({
  state,
  activeEvent,
  overrideConfig,
  interactiveCustom = false,
  selectedWidgetId = null,
  onSelectWidget,
  onMoveWidget,
}) => {
  const mergedConfig: OverlayConfig = {
    ...state.overlayConfig,
    ...overrideConfig,
  };

  const stats = state.scopes[mergedConfig.scope] ?? state.activeStats;

  return (
    <div
      style={{
        transform: `scale(${mergedConfig.scale || 1})`,
        transformOrigin: 'top left',
      }}
      className="inline-block"
    >
      {mergedConfig.layout === 'compact' && (
        <CompactOverlay state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'full' && (
        <FullOverlay state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'minimal' && (
        <MinimalHud state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'match' && (
        <MatchResultOverlay state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'top_banner' && (
        <TopBannerOverlay state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'backdrop' && (
        <BackdropOverlay state={state} stats={stats} config={mergedConfig} activeEvent={activeEvent} />
      )}
      {mergedConfig.layout === 'custom' && (
        <CustomOverlay
          state={state}
          stats={stats}
          config={mergedConfig}
          activeEvent={activeEvent}
          interactive={interactiveCustom}
          selectedWidgetId={selectedWidgetId}
          onSelectWidget={onSelectWidget}
          onMoveWidget={onMoveWidget}
        />
      )}
    </div>
  );
};
