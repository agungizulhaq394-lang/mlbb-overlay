import type { OverlayConfig, OverlayVisualMode, TrackerEvent } from '../../types';

export interface BroadcastTheme {
  accentHex: string;
  accentMuted: string;
  accentText: string;
  chassisBg: string;
  chassisBorder: string;
  innerDivider: string;
  surfaceTexture: string;
  useChamfer: boolean;
  isAnimated: boolean;
  enableSpecular: boolean;
  enableFilament: boolean;
  enableParticles: boolean;
  enableRadar: boolean;
  enableViewfinder: boolean;
  enableAstaSlash: boolean;
}

const HUE_PALETTE: Record<OverlayConfig['accentHue'], { hex: string; muted: string; text: string }> = {
  gold: {
    hex: '#E6B956',
    muted: 'rgba(230, 185, 86, 0.14)',
    text: 'text-[#F0CA74]',
  },
  cyan: {
    hex: '#38BDF8',
    muted: 'rgba(56, 189, 248, 0.14)',
    text: 'text-sky-300',
  },
  crimson: {
    hex: '#F43F5E',
    muted: 'rgba(244, 63, 94, 0.15)',
    text: 'text-rose-400',
  },
  emerald: {
    hex: '#10B981',
    muted: 'rgba(16, 185, 129, 0.15)',
    text: 'text-emerald-300',
  },
};

export function resolveOverlayTheme(mode: OverlayVisualMode, hue: OverlayConfig['accentHue']): BroadcastTheme {
  const h = HUE_PALETTE[hue] ?? HUE_PALETTE.gold;

  if (mode === 'static') {
    return {
      accentHex: h.hex,
      accentMuted: h.muted,
      accentText: h.text,
      chassisBg: 'linear-gradient(155deg, rgba(10, 12, 18, 0.94) 0%, rgba(16, 20, 29, 0.94) 100%)',
      chassisBorder: 'rgba(255, 255, 255, 0.13)',
      innerDivider: 'rgba(255, 255, 255, 0.08)',
      surfaceTexture: '',
      useChamfer: false,
      isAnimated: false,
      enableSpecular: false,
      enableFilament: false,
      enableParticles: false,
      enableRadar: false,
      enableViewfinder: false,
      enableAstaSlash: false,
    };
  }

  if (mode === 'black_clover') {
    // Black Clover — Asta Anti-Magic (Pitch-black ink + Demon-Slayer crimson slash!)
    return {
      accentHex: '#FF1E44',
      accentMuted: 'rgba(225, 29, 72, 0.18)',
      accentText: 'text-[#FF3B5C]',
      chassisBg:
        'linear-gradient(135deg, rgba(5, 3, 6, 0.97) 0%, rgba(18, 5, 11, 0.95) 54%, rgba(6, 3, 7, 0.98) 100%)',
      chassisBorder: 'rgba(255, 30, 68, 0.52)',
      innerDivider: 'rgba(255, 42, 77, 0.18)',
      surfaceTexture: 'surface-carbon-mesh',
      useChamfer: true,
      isAnimated: true,
      enableSpecular: true,
      enableFilament: true,
      enableParticles: true,
      enableRadar: false,
      enableViewfinder: true,
      enableAstaSlash: true,
    };
  }

  if (mode === 'animated') {
    // Obsidian Glass Editorial — refined translucency, specular sheen, delicate light motes
    return {
      accentHex: h.hex,
      accentMuted: h.muted,
      accentText: h.text,
      chassisBg: 'linear-gradient(138deg, rgba(9, 11, 17, 0.88) 0%, rgba(19, 24, 36, 0.84) 55%, rgba(10, 13, 21, 0.9) 100%)',
      chassisBorder: 'rgba(255, 255, 255, 0.16)',
      innerDivider: 'rgba(255, 255, 255, 0.09)',
      surfaceTexture: 'surface-carbon-mesh',
      useChamfer: false,
      isAnimated: true,
      enableSpecular: true,
      enableFilament: true,
      enableParticles: true,
      enableRadar: false,
      enableViewfinder: false,
      enableAstaSlash: false,
    };
  }

  if (mode === 'neon') {
    // VCT / Tactical HUD — razor ink chassis, technical grid, radar sweep, viewfinder brackets
    return {
      accentHex: h.hex,
      accentMuted: h.muted,
      accentText: h.text,
      chassisBg: 'linear-gradient(145deg, rgba(7, 9, 15, 0.95) 0%, rgba(13, 18, 29, 0.93) 60%, rgba(8, 11, 18, 0.96) 100%)',
      chassisBorder: `${h.hex}55`,
      innerDivider: 'rgba(255, 255, 255, 0.09)',
      surfaceTexture: 'surface-tactical-grid',
      useChamfer: true,
      isAnimated: true,
      enableSpecular: true,
      enableFilament: true,
      enableParticles: true,
      enableRadar: true,
      enableViewfinder: true,
      enableAstaSlash: false,
    };
  }

  // Default: 'esports' (MPL / M-Series Championship Lower-Third)
  return {
    accentHex: h.hex,
    accentMuted: h.muted,
    accentText: h.text,
    chassisBg: 'linear-gradient(140deg, rgba(8, 10, 15, 0.96) 0%, rgba(17, 21, 31, 0.94) 52%, rgba(9, 12, 18, 0.97) 100%)',
    chassisBorder: `${h.hex}48`,
    innerDivider: 'rgba(255, 255, 255, 0.085)',
    surfaceTexture: 'surface-carbon-mesh',
    useChamfer: true,
    isAnimated: true,
    enableSpecular: true,
    enableFilament: true,
    enableParticles: true,
    enableRadar: false,
    enableViewfinder: true,
    enableAstaSlash: false,
  };
}

export function getEventSurgeClass(event: TrackerEvent | null): string {
  if (!event) return '';
  if (event.type === 'RANK_UP') return 'event-surge-rankup';
  if (event.type === 'WIN' || event.type === 'STREAK_UP') return 'event-surge-win';
  if (event.type === 'LOSS') return 'event-surge-loss';
  return '';
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatRelativeSync(iso: string | null): string {
  if (!iso) return 'OFFLINE';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 12) return 'LIVE';
  if (diffSec < 60) return `${diffSec}S`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}M`;
  return `${Math.floor(min / 60)}H`;
}
