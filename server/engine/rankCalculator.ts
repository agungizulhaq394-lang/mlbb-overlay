import type { RankInfo } from '../types/mlbb.js';

interface RankBracket {
  bigRank: number;
  tier: string;
  division: string | null;
  start: number;
  end: number;
  maxStars: number | null;
  starOffset: number; // rankLevel - starOffset = stars
  accentColor: string;
}

/**
 * Exact MLBB rankLevel -> Tier, Division, and Star table verified directly from
 * Moonton's official academy/ranks catalog (29 rank entries, patch 2.2.38.1258.1).
 */
const RANK_BRACKETS: RankBracket[] = [
  // Warrior (1..10): III=1..4 (0-3★), II=5..7 (1-3★), I=8..10 (1-3★)
  { bigRank: 1, tier: 'Warrior', division: 'III', start: 1, end: 4, maxStars: 3, starOffset: 1, accentColor: '#CD7F32' },
  { bigRank: 1, tier: 'Warrior', division: 'II', start: 5, end: 7, maxStars: 3, starOffset: 4, accentColor: '#CD7F32' },
  { bigRank: 1, tier: 'Warrior', division: 'I', start: 8, end: 10, maxStars: 3, starOffset: 7, accentColor: '#CD7F32' },

  // Elite (11..25): 4 stars per division (start = 0★, end = 4★)
  { bigRank: 2, tier: 'Elite', division: 'III', start: 11, end: 15, maxStars: 4, starOffset: 11, accentColor: '#94A3B8' },
  { bigRank: 2, tier: 'Elite', division: 'II', start: 16, end: 20, maxStars: 4, starOffset: 16, accentColor: '#94A3B8' },
  { bigRank: 2, tier: 'Elite', division: 'I', start: 21, end: 25, maxStars: 4, starOffset: 21, accentColor: '#94A3B8' },

  // Master (26..45): 4 stars per division
  { bigRank: 3, tier: 'Master', division: 'IV', start: 26, end: 30, maxStars: 4, starOffset: 26, accentColor: '#EAB308' },
  { bigRank: 3, tier: 'Master', division: 'III', start: 31, end: 35, maxStars: 4, starOffset: 31, accentColor: '#EAB308' },
  { bigRank: 3, tier: 'Master', division: 'II', start: 36, end: 40, maxStars: 4, starOffset: 36, accentColor: '#EAB308' },
  { bigRank: 3, tier: 'Master', division: 'I', start: 41, end: 45, maxStars: 4, starOffset: 41, accentColor: '#EAB308' },

  // Grandmaster (46..75): 5 stars per division
  { bigRank: 4, tier: 'Grandmaster', division: 'V', start: 46, end: 51, maxStars: 5, starOffset: 46, accentColor: '#38BDF8' },
  { bigRank: 4, tier: 'Grandmaster', division: 'IV', start: 52, end: 57, maxStars: 5, starOffset: 52, accentColor: '#38BDF8' },
  { bigRank: 4, tier: 'Grandmaster', division: 'III', start: 58, end: 63, maxStars: 5, starOffset: 58, accentColor: '#38BDF8' },
  { bigRank: 4, tier: 'Grandmaster', division: 'II', start: 64, end: 69, maxStars: 5, starOffset: 64, accentColor: '#38BDF8' },
  { bigRank: 4, tier: 'Grandmaster', division: 'I', start: 70, end: 75, maxStars: 5, starOffset: 70, accentColor: '#38BDF8' },

  // Epic (76..105): 5 stars per division
  { bigRank: 5, tier: 'Epic', division: 'V', start: 76, end: 81, maxStars: 5, starOffset: 76, accentColor: '#10B981' },
  { bigRank: 5, tier: 'Epic', division: 'IV', start: 82, end: 87, maxStars: 5, starOffset: 82, accentColor: '#10B981' },
  { bigRank: 5, tier: 'Epic', division: 'III', start: 88, end: 93, maxStars: 5, starOffset: 88, accentColor: '#10B981' },
  { bigRank: 5, tier: 'Epic', division: 'II', start: 94, end: 99, maxStars: 5, starOffset: 94, accentColor: '#10B981' },
  { bigRank: 5, tier: 'Epic', division: 'I', start: 100, end: 105, maxStars: 5, starOffset: 100, accentColor: '#10B981' },

  // Legend (106..135): 5 stars per division
  { bigRank: 6, tier: 'Legend', division: 'V', start: 106, end: 111, maxStars: 5, starOffset: 106, accentColor: '#F59E0B' },
  { bigRank: 6, tier: 'Legend', division: 'IV', start: 112, end: 117, maxStars: 5, starOffset: 112, accentColor: '#F59E0B' },
  { bigRank: 6, tier: 'Legend', division: 'III', start: 118, end: 123, maxStars: 5, starOffset: 118, accentColor: '#F59E0B' },
  { bigRank: 6, tier: 'Legend', division: 'II', start: 124, end: 129, maxStars: 5, starOffset: 124, accentColor: '#F59E0B' },
  { bigRank: 6, tier: 'Legend', division: 'I', start: 130, end: 135, maxStars: 5, starOffset: 130, accentColor: '#F59E0B' },

  // Mythic+ (136+): stars = rankLevel - 136
  { bigRank: 7, tier: 'Mythic', division: null, start: 136, end: 160, maxStars: null, starOffset: 136, accentColor: '#C084FC' },
  { bigRank: 8, tier: 'Mythical Honor', division: null, start: 161, end: 185, maxStars: null, starOffset: 136, accentColor: '#38BDF8' },
  { bigRank: 9, tier: 'Mythical Glory', division: null, start: 186, end: 235, maxStars: null, starOffset: 136, accentColor: '#F43F5E' },
  { bigRank: 10, tier: 'Mythical Immortal', division: null, start: 236, end: 99999, maxStars: null, starOffset: 136, accentColor: '#FACC15' },
];

const LOCAL_HD_RANK_ICONS: Record<string, string> = {
  warrior: '/ranks/warrior.webp',
  elite: '/ranks/elite.webp',
  master: '/ranks/master.webp',
  grandmaster: '/ranks/grandmaster.webp',
  epic: '/ranks/epic.webp',
  legend: '/ranks/legend.webp',
  mythic: '/ranks/mythic.webp',
  'mythical honor': '/ranks/mythical_honor.webp',
  'mythical glory': '/ranks/mythical_glory.webp',
  'mythical immortal': '/ranks/mythical_immortal.webp',
};

export const MYTHIC_START_LEVEL = 136;

export function calculateRank(
  rankLevel: number,
  rankIcons?: Map<string, string>
): RankInfo {
  const level = Number(rankLevel);
  if (!Number.isFinite(level) || level <= 0) {
    return {
      level: 0,
      bigRank: 0,
      tier: 'Unranked',
      division: null,
      fullName: 'Unranked',
      stars: 0,
      maxStars: null,
      isMythicPlus: false,
      iconUrl: null,
      accentColor: '#64748B',
    };
  }

  const bracket = RANK_BRACKETS.find((b) => level >= b.start && level <= b.end);
  if (!bracket) {
    return {
      level,
      bigRank: 0,
      tier: 'Unranked',
      division: null,
      fullName: 'Unranked',
      stars: 0,
      maxStars: null,
      isMythicPlus: false,
      iconUrl: null,
      accentColor: '#64748B',
    };
  }

  const stars = Math.max(0, level - bracket.starOffset);
  const fullName = bracket.division ? `${bracket.tier} ${bracket.division}` : bracket.tier;
  const iconKey = `${bracket.start}-${bracket.end}`;
  const localHdIcon = LOCAL_HD_RANK_ICONS[bracket.tier.toLowerCase()] ?? null;
  const iconUrl =
    localHdIcon ??
    rankIcons?.get(iconKey) ??
    rankIcons?.get(bracket.tier.toLowerCase()) ??
    rankIcons?.get(`big:${bracket.bigRank}`) ??
    null;

  return {
    level,
    bigRank: bracket.bigRank,
    tier: bracket.tier,
    division: bracket.division,
    fullName,
    stars,
    maxStars: bracket.maxStars,
    isMythicPlus: level >= MYTHIC_START_LEVEL,
    iconUrl,
    accentColor: bracket.accentColor,
  };
}

export function compareRanks(previousLevel: number, currentLevel: number): {
  changed: boolean;
  direction: 'UP' | 'DOWN' | 'SAME';
  tierPromoted: boolean;
  starsDelta: number;
  prevRank: RankInfo;
  nextRank: RankInfo;
} {
  const prevRank = calculateRank(previousLevel);
  const nextRank = calculateRank(currentLevel);

  if (previousLevel <= 0 || currentLevel <= 0 || previousLevel === currentLevel) {
    return {
      changed: false,
      direction: 'SAME',
      tierPromoted: false,
      starsDelta: 0,
      prevRank,
      nextRank,
    };
  }

  const direction = currentLevel > previousLevel ? 'UP' : 'DOWN';
  const tierPromoted =
    direction === 'UP' &&
    (nextRank.tier !== prevRank.tier || nextRank.division !== prevRank.division);

  return {
    changed: true,
    direction,
    tierPromoted,
    starsDelta: currentLevel - previousLevel,
    prevRank,
    nextRank,
  };
}

export const PVP_TYPE_LABELS: Record<number, string> = {
  1: 'Classic',
  2: 'Ranked',
  4: 'Brawl',
  9: 'Custom',
  12: 'VS A.I.',
  17: 'MCL',
  21: 'Arcade',
  39: 'Magic Chess',
  47: 'Tournament',
  88: 'Event',
  89: 'Rising Open',
  164: 'Ranked Event',
};

export function modeNameFromPvpType(pvpType: number): string {
  return PVP_TYPE_LABELS[pvpType] ?? `Mode ${pvpType}`;
}
