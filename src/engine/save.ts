import { buildTravelerProfile } from './advisor';
import { INITIAL_YEN, SAVE_VERSION } from './state';
import type { GameState } from '../types/game';

export const SAVE_STORAGE_KEY = 'kansai_travel_rpg_save_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

export function saveGame(state: GameState, storage: StorageLike | null = getDefaultStorage()): boolean {
  if (!storage) return false;
  try {
    const payload = JSON.stringify({ ...state, version: SAVE_VERSION });
    storage.setItem(SAVE_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function hasSavedGame(storage: StorageLike | null = getDefaultStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(SAVE_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadGame(storage: StorageLike | null = getDefaultStorage()): GameState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      parsed.version !== SAVE_VERSION ||
      typeof parsed.day !== 'number' ||
      typeof parsed.yen !== 'number' ||
      typeof parsed.stamina !== 'number' ||
      typeof parsed.districtId !== 'string' ||
      !parsed.player ||
      !Array.isArray(parsed.visitedDistricts) ||
      !Array.isArray(parsed.goshuinIds) ||
      !Array.isArray(parsed.gourmetIds)
    ) {
      return null;
    }
    return {
      ...(parsed as GameState),
      profile: parsed.profile ?? buildTravelerProfile(),
      initialYen: typeof parsed.initialYen === 'number' ? parsed.initialYen : INITIAL_YEN,
      itinerary: Array.isArray(parsed.itinerary) ? parsed.itinerary : [],
      regularTransitFareTotal:
        typeof parsed.regularTransitFareTotal === 'number' ? parsed.regularTransitFareTotal : 0,
      exhaustionCount: typeof parsed.exhaustionCount === 'number' ? parsed.exhaustionCount : 0,
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
