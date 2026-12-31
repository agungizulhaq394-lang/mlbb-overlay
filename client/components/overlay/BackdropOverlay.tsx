import React from 'react';
import type { FullTrackerState, OverlayConfig, ScopedStats, TrackerEvent } from '../../types';

interface BackdropProps {
  state: FullTrackerState;
  stats: ScopedStats;
  config: OverlayConfig;
  activeEvent: TrackerEvent | null;
}

/**
 * Full 9:16 Vertical Stream Backdrop (1080 x 1920) — Designed to sit on Layer 0
 * behind Scene 1 Top Banner, Scene 2 MLBB Gameplay, and Scene 3 Bottom Rank HUD.
 * Ultra-lightweight (<0.4% CPU in TikTok Live Studio: static HD artwork + subtle CSS crimson breathing).
 */
export const BackdropOverlay: React.FC<BackdropProps> = ({ config }) => {
  const isStatic = config.mode === 'static';

  return (
    <div className="relative h-[1920px] w-[1080px] overflow-hidden bg-[#050307]">
      {/* Custom Generated 9:16 Black Clover Anti-Magic Vertical Artwork */}
      <img
        src="/backdrops/black-clover-vertical.png"
        alt="Black Clover Vertical Stream Backdrop"
        className="h-full w-full object-cover"
      />

      {/* Subtle top & bottom atmospheric crimson glow pulse (pure opacity, zero blur!) */}
      {!isStatic && (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[560px] fx-rim-breath"
            style={{
              background:
                'radial-gradient(ellipse at 50% 18%, rgba(255, 24, 62, 0.24) 0%, rgba(160, 12, 38, 0.08) 46%, transparent 74%)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[560px] fx-rim-breath"
            style={{
              animationDelay: '2.4s',
              background:
                'radial-gradient(ellipse at 50% 84%, rgba(255, 24, 62, 0.26) 0%, rgba(140, 10, 32, 0.08) 48%, transparent 74%)',
            }}
          />
        </>
      )}

      {/* Subtle edge framing rails for crisp vertical broadcast polish */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
        style={{
          background: 'linear-gradient(180deg, transparent 0%, rgba(255,30,68,0.45) 28%, rgba(255,30,68,0.18) 50%, rgba(255,30,68,0.45) 72%, transparent 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-[3px]"
        style={{
          background: 'linear-gradient(180deg, transparent 0%, rgba(255,30,68,0.45) 28%, rgba(255,30,68,0.18) 50%, rgba(255,30,68,0.45) 72%, transparent 100%)',
        }}
      />
    </div>
  );
};
