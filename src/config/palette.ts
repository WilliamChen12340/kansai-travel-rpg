import type { TimePeriod } from '../types/game';

/**
 * Pokémon Crystal (GBC) inspired color palette.
 * High-contrast, crisp 4-step shading with signature Crystal ice-blue accents.
 */
export const PALETTE = {
  // Core UI & Crystal accents
  bgCream: '#f8f8f0',
  uiFill: '#f8f8f0',
  uiShadow: '#c0d0d8',
  uiBorderDark: '#182030',
  uiBorderMid: '#486888',
  crystalLight: '#98e0f8',
  crystalMid: '#48a8d8',
  crystalDeep: '#184878',

  // Terrain & environment
  ink: '#181820',
  white: '#f8f8f8',
  stoneLight: '#e0dcd0',
  stoneMid: '#b8b0a0',
  stoneDark: '#787068',
  grassLight: '#88c868',
  grassMid: '#489848',
  grassDark: '#286030',
  waterLight: '#78c8f0',
  waterMid: '#3888d0',
  waterDark: '#184888',
  woodLight: '#d8a868',
  woodMid: '#a06838',
  woodDark: '#603818',
  vermilionLight: '#f86848',
  vermilionMid: '#d83020',
  vermilionDark: '#881810',
  sakuraLight: '#f8c8d8',
  sakuraMid: '#e888a8',
  sakuraDark: '#a84868',
  goldLight: '#f8e068',
  goldMid: '#d8a820',
  goldDark: '#886010',
  roofLight: '#687890',
  roofMid: '#405068',
  roofDark: '#202838',
  neonPink: '#f85898',
  neonCyan: '#48f0e8',
  neonYellow: '#f8e848',
  tatamiLight: '#c8d080',
  tatamiMid: '#98a858',
} as const;

export interface PeriodConfig {
  id: TimePeriod;
  labelZh: string;
  labelJa: string;
  startHour: number;
  budgetMinutes: number;
  /** RGBA tint overlaid over the world layer (not HUD/dialogue) */
  tintColor: string;
  /** Whether lanterns & neon signs glow brightly */
  lightsOn: boolean;
  badgeBg: string;
  badgeText: string;
}

export const PERIOD_ORDER: TimePeriod[] = ['dawn', 'day', 'dusk', 'night'];

export const PERIOD_CONFIG: Record<TimePeriod, PeriodConfig> = {
  dawn: {
    id: 'dawn',
    labelZh: '清晨',
    labelJa: '早朝',
    startHour: 6,
    budgetMinutes: 120,
    tintColor: 'rgba(120, 155, 225, 0.22)',
    lightsOn: false,
    badgeBg: '#6898d8',
    badgeText: '#f8f8f0',
  },
  day: {
    id: 'day',
    labelZh: '白天',
    labelJa: '日中',
    startHour: 10,
    budgetMinutes: 180,
    tintColor: 'rgba(255, 255, 240, 0.0)',
    lightsOn: false,
    badgeBg: '#48a8d8',
    badgeText: '#f8f8f0',
  },
  dusk: {
    id: 'dusk',
    labelZh: '黃昏',
    labelJa: '夕暮',
    startHour: 16,
    budgetMinutes: 120,
    tintColor: 'rgba(232, 118, 48, 0.26)',
    lightsOn: true,
    badgeBg: '#d86830',
    badgeText: '#f8f8f0',
  },
  night: {
    id: 'night',
    labelZh: '夜晚',
    labelJa: '夜間',
    startHour: 19,
    budgetMinutes: 120,
    tintColor: 'rgba(18, 28, 72, 0.44)',
    lightsOn: true,
    badgeBg: '#203060',
    badgeText: '#f8e068',
  },
};

export const SCREEN_WIDTH = 240;
export const SCREEN_HEIGHT = 160;
export const TILE_SIZE = 16;
export const VIEWPORT_TILES_X = 15;
export const VIEWPORT_TILES_Y = 10;
