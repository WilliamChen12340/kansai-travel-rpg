import { describe, expect, it } from 'vitest';
import { clearSavedGame, hasSavedGame, loadGame, saveGame, SAVE_STORAGE_KEY, type StorageLike } from '../engine/save';
import { createInitialState } from '../engine/state';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('localStorage Save & Load System', () => {
  it('saves, detects, loads, and clears a game state cleanly', () => {
    const storage = createMemoryStorage();
    expect(hasSavedGame(storage)).toBe(false);

    const state = {
      ...createInitialState(),
      day: 2,
      yen: 18500,
      goshuinIds: ['kiyomizu_goshuin'],
    };

    expect(saveGame(state, storage)).toBe(true);
    expect(hasSavedGame(storage)).toBe(true);

    const loaded = loadGame(storage);
    expect(loaded).not.toBeNull();
    expect(loaded?.day).toBe(2);
    expect(loaded?.yen).toBe(18500);
    expect(loaded?.goshuinIds).toEqual(['kiyomizu_goshuin']);

    clearSavedGame(storage);
    expect(hasSavedGame(storage)).toBe(false);
    expect(loadGame(storage)).toBeNull();
  });

  it('safely returns null on corrupted JSON or mismatched save version', () => {
    const storage = createMemoryStorage();
    storage.setItem(SAVE_STORAGE_KEY, '{invalid-json');
    expect(loadGame(storage)).toBeNull();

    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ version: 999, day: 1 }));
    expect(loadGame(storage)).toBeNull();
  });
});
