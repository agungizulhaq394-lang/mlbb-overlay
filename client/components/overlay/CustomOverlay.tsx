import React, { useState } from 'react';
import { Flame, Shield, Star, Swords } from 'lucide-react';
import type { CustomWidgetBox, FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { EventBanner } from './EventBanner';
import { formatDuration, getEventSurgeClass, resolveOverlayTheme } from './overlayTheme';

interface CustomOverlayProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
  interactive?: boolean;
  selectedWidgetId?: CustomWidgetBox['id'] | null;
  onSelectWidget?: (id: CustomWidgetBox['id']) => void;
  onMoveWidget?: (id: CustomWidgetBox['id'], x: number, y: number) => void;
}

export const CustomOverlay: React.FC<CustomOverlayProps> = ({
  state,
  stats,
  config,
  activeEvent,
  interactive = false,
  selectedWidgetId = null,
  onSelectWidget,
  onMoveWidget,
}) => {
  const theme = resolveOverlayTheme(config.mode, config.accentHue);
  const surgeClass = getEventSurgeClass(activeEvent);
  const profile = state.profile;
  const lastMatch = state.lastMatch;
  const [avatarFailed, setAvatarFailed] = useState(false);

  const rankAccent = profile?.rank.accentColor || theme.accentHex;
  const animWins = useAnimatedNumber(stats.wins, 0);
  const animLosses = useAnimatedNumber(stats.losses, 0);
  const animWr = useAnimatedNumber(stats.winRate, 1);
  const animStreak = useAnimatedNumber(stats.currentWinStreak, 0);
  const animStars = useAnimatedNumber(profile?.rank.stars ?? 0, 0);

  const handlePointerDown = (e: React.PointerEvent, widget: CustomWidgetBox) => {
    if (!interactive || !onMoveWidget) return;
    e.preventDefault();
    onSelectWidget?.(widget.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = widget.x;
    const originY = widget.y;

    const onMove = (ev: PointerEvent) => {
      onMoveWidget(widget.id, Math.max(0, Math.round(originX + (ev.clientX - startX))), Math.max(0, Math.round(originY + (ev.clientY - startY))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderWidgetBody = (id: CustomWidgetBox['id']) => {
    switch (id) {
      case 'identity':
        return (
          <div className="flex items-center gap-3 px-4 py-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-white/20 bg-black/60">
              {profile?.avatarUrl && !avatarFailed ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.nickname}
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Shield className="h-4 w-4 text-amber-400" />
              )}
            </div>
            <div className="font-display truncate text-xl font-extrabold tracking-wide text-white">
              {profile?.nickname || 'AWAITING PLAYER'}
            </div>
          </div>
        );

      case 'rank':
        return (
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              {profile?.rank.iconUrl && (
                <img
                  src={profile.rank.iconUrl}
                  alt={profile.rank.fullName}
                  className={`h-16 w-16 object-contain ${theme.isAnimated ? 'fx-crest-float' : ''}`}
                />
              )}
              <div
                className="font-display text-3xl leading-none font-extrabold uppercase italic"
                style={{ color: rankAccent }}
              >
                {profile?.rank.fullName || 'UNRANKED'}
              </div>
            </div>
            <div className="flex items-center gap-1 border-l border-white/15 pl-3 font-mono-num text-2xl font-extrabold text-[#F8D57E]">
              <Star className={`h-5 w-5 fill-[#F5C451] text-[#FDE68A] ${theme.isAnimated ? 'fx-star-glint' : ''}`} />
              {animStars}
            </div>
          </div>
        );

      case 'stats':
        return (
          <div className="grid grid-cols-3 gap-0 px-3 py-2.5 text-center">
            <div>
              <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">WIN</div>
              <div className="font-mono-num text-xl font-extrabold text-emerald-400">{animWins}</div>
            </div>
            <div className="border-l" style={{ borderColor: theme.innerDivider }}>
              <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">LOSE</div>
              <div className="font-mono-num text-xl font-extrabold text-rose-400">{animLosses}</div>
            </div>
            <div className="border-l" style={{ borderColor: theme.innerDivider }}>
              <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">WR</div>
              <div className={`font-mono-num text-xl font-extrabold ${theme.accentText}`}>{animWr}%</div>
            </div>
          </div>
        );

      case 'streak':
        return (
          <div className="flex items-center justify-between px-4 py-2.5">
            <div>
              <div className="font-display text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">STREAK</div>
              <div className="font-mono-num text-xl font-extrabold text-amber-300">{animStreak}</div>
            </div>
            <Flame className="h-5 w-5 text-amber-400" />
          </div>
        );

      case 'lastMatch':
        return (
          <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 overflow-hidden rounded-sm border border-white/15 bg-slate-900">
                {lastMatch?.heroIconUrl ? (
                  <img src={lastMatch.heroIconUrl} alt={lastMatch.heroName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Swords className="h-4 w-4 text-slate-400" />
                  </div>
                )}
              </div>
              <div className="leading-tight">
                <div className="font-display text-[9px] tracking-widest text-slate-400 uppercase">
                  {lastMatch?.result || 'N/A'}
                </div>
                <div className="text-xs font-semibold text-white">{lastMatch?.heroName || 'None'}</div>
              </div>
            </div>
            {lastMatch && (
              <div className="text-right font-mono-num text-xs font-bold">
                <span className="text-emerald-300">{lastMatch.kills}</span>/
                <span className="text-rose-300">{lastMatch.deaths}</span>/
                <span className="text-sky-300">{lastMatch.assists}</span>
                <div className="text-[10px] font-normal text-slate-400">{formatDuration(lastMatch.durationSec)}</div>
              </div>
            )}
          </div>
        );

      case 'recentHistory':
        return (
          <div className="px-4 py-2.5">
            <div className="font-display mb-1.5 text-[9px] font-bold tracking-[0.2em] text-slate-400 uppercase">RECENT</div>
            <div className="flex gap-1">
              {state.recentMatches.slice(0, 8).map((m) => (
                <span
                  key={m.battleId}
                  className={`h-2 w-5 ${
                    m.result === 'WIN' ? 'bg-emerald-400' : m.result === 'LOSS' ? 'bg-rose-500' : 'bg-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
        );
    }
  };

  return (
    <div className="relative h-[380px] w-[760px] text-slate-100">
      <div className="absolute top-2 right-2 z-30 w-[340px]">
        <EventBanner event={activeEvent} />
      </div>

      {config.customWidgets
        .filter((w) => w.visible)
        .map((widget) => {
          const isSelected = interactive && selectedWidgetId === widget.id;
          return (
            <div
              key={widget.id}
              onPointerDown={(e) => handlePointerDown(e, widget)}
              style={{
                left: `${widget.x}px`,
                top: `${widget.y}px`,
                width: `${widget.width}px`,
                transform: `scale(${widget.scale})`,
                transformOrigin: 'top left',
                backgroundImage: theme.chassisBg,
                borderColor: isSelected ? '#38BDF8' : theme.chassisBorder,
              }}
              className={`absolute overflow-hidden border shadow-[0_14px_32px_rgba(0,0,0,0.7)] ${
                theme.useChamfer ? 'broadcast-chassis-sm' : 'rounded-lg'
              } ${theme.enableSpecular ? 'fx-specular' : ''} ${surgeClass} ${
                interactive ? 'cursor-grab select-none active:cursor-grabbing' : ''
              } ${isSelected ? 'ring-1 ring-sky-400' : ''}`}
            >
              <div className="pointer-events-none absolute inset-y-0 left-0 w-[2px]" style={{ backgroundColor: theme.accentHex }} />
              {interactive && (
                <div className="bg-sky-500/20 px-2.5 py-0.5 font-mono-num text-[9px] font-semibold text-sky-200">
                  DRAG · {widget.label} ({widget.x}, {widget.y})
                </div>
              )}
              {renderWidgetBody(widget.id)}
            </div>
          );
        })}
    </div>
  );
};
