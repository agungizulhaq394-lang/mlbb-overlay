import React from 'react';
import { Crown, Flame, ShieldAlert, Sparkles, Trophy } from 'lucide-react';
import type { TrackerEvent } from '../../types';

interface EventBannerProps {
  event: TrackerEvent | null;
}

/**
 * TV-broadcast style kinetic wipe ribbon (zero generic rounded alert boxes).
 */
export const EventBanner: React.FC<EventBannerProps> = ({ event }) => {
  if (!event) return null;

  const style =
    event.type === 'WIN'
      ? {
          bar: '#10B981',
          bg: 'linear-gradient(90deg, rgba(6, 36, 26, 0.96) 0%, rgba(10, 14, 21, 0.94) 100%)',
          icon: <Trophy className="h-3.5 w-3.5 text-emerald-400" />,
          titleColor: 'text-emerald-300',
        }
      : event.type === 'LOSS'
        ? {
            bar: '#F43F5E',
            bg: 'linear-gradient(90deg, rgba(48, 12, 22, 0.96) 0%, rgba(10, 14, 21, 0.94) 100%)',
            icon: <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />,
            titleColor: 'text-rose-300',
          }
        : event.type === 'RANK_UP'
          ? {
              bar: '#F5C451',
              bg: 'linear-gradient(90deg, rgba(58, 42, 10, 0.97) 0%, rgba(12, 14, 20, 0.95) 100%)',
              icon: <Crown className="h-3.5 w-3.5 text-amber-300" />,
              titleColor: 'text-amber-300',
            }
          : event.type === 'STREAK_UP'
            ? {
                bar: '#FB923C',
                bg: 'linear-gradient(90deg, rgba(54, 25, 9, 0.96) 0%, rgba(10, 14, 21, 0.94) 100%)',
                icon: <Flame className="h-3.5 w-3.5 text-orange-400" />,
                titleColor: 'text-orange-300',
              }
            : {
                bar: '#38BDF8',
                bg: 'linear-gradient(90deg, rgba(11, 35, 52, 0.96) 0%, rgba(10, 14, 21, 0.94) 100%)',
                icon: <Sparkles className="h-3.5 w-3.5 text-sky-300" />,
                titleColor: 'text-sky-300',
              };

  return (
    <div
      key={event.id}
      className="fx-wipe-in broadcast-chassis-sm mb-2 flex items-center justify-between gap-3 border border-white/10 py-2 pr-3.5 pl-0 shadow-[0_12px_30px_rgba(0,0,0,0.7)]"
      style={{ backgroundImage: style.bg }}
    >
      <div className="flex items-center gap-2.5">
        <div className="h-7 w-[4px] shrink-0" style={{ backgroundColor: style.bar }} />
        {style.icon}
        <div className="leading-none">
          <div className={`font-display text-sm font-extrabold tracking-[0.12em] uppercase ${style.titleColor}`}>
            {event.title}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-300/90">{event.subtitle}</div>
        </div>
      </div>

      {event.delta?.starsDelta ? (
        <span className="font-mono-num broadcast-tag bg-amber-400/20 px-2.5 py-0.5 text-xs font-extrabold text-amber-300">
          {event.delta.starsDelta > 0 ? `+${event.delta.starsDelta}★` : `${event.delta.starsDelta}★`}
        </span>
      ) : null}
    </div>
  );
};
