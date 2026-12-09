import { describe, expect, it } from 'vitest';
import {
  advanceTime,
  applyStaminaAndCheckExhaustion,
  collectGoshuin,
  createInitialState,
  formatClock,
  HOTEL_REST_YEN,
  INITIAL_YEN,
  MAX_STAMINA,
  restAtHotel,
  tasteGourmet,
} from '../engine/state';

describe('Core Game State Engine', () => {
  it('initializes with Day 1 Dawn, 100 stamina, ¥30,000, and Kyoto Station', () => {
    const state = createInitialState();
    expect(state.day).toBe(1);
    expect(state.period).toBe('dawn');
    expect(state.stamina).toBe(MAX_STAMINA);
    expect(state.yen).toBe(INITIAL_YEN);
    expect(state.districtId).toBe('kyoto_station');
    expect(state.visitedDistricts).toEqual(['kyoto_station']);
    expect(formatClock(state.period, state.periodMinutesLeft)).toBe('06:00');
  });

  it('transitions smoothly through dawn -> day -> dusk -> night -> Day 2 dawn', () => {
    let state = createInitialState();
    const r1 = advanceTime(state, 120);
    expect(r1.periodChanged).toBe(true);
    expect(r1.state.period).toBe('day');
    expect(r1.state.day).toBe(1);

    const r2 = advanceTime(r1.state, 180);
    expect(r2.state.period).toBe('dusk');

    const r3 = advanceTime(r2.state, 120);
    expect(r3.state.period).toBe('night');

    const r4 = advanceTime(r3.state, 120);
    expect(r4.dayChanged).toBe(true);
    expect(r4.state.day).toBe(2);
    expect(r4.state.period).toBe('dawn');
    expect(r4.tripEnded).toBe(false);
  });

  it('concludes the 3D2N trip and evaluates an ending after Day 3 Night', () => {
    const state = {
      ...createInitialState(),
      day: 3,
      period: 'night' as const,
      periodMinutesLeft: 30,
    };
    const res = advanceTime(state, 40);
    expect(res.tripEnded).toBe(true);
    expect(res.ending).toBeDefined();
    expect(res.state.endingId).toBe(res.ending?.id);
  });

  it('handles goshuin collection, period availability, and duplicate prevention', () => {
    const state = createInitialState();
    // Yasaka Koushindou is only open day & dusk
    const closed = collectGoshuin(state, 'yasaka_koushindou');
    expect(closed.ok).toBe(false);

    // Fushimi Inari is open at dawn
    const okRes = collectGoshuin(state, 'fushimi_inari_goshuin');
    expect(okRes.ok).toBe(true);
    expect(okRes.state.goshuinIds).toContain('fushimi_inari_goshuin');
    expect(okRes.state.yen).toBe(INITIAL_YEN - 500);
    expect(okRes.state.stamina).toBe(MAX_STAMINA - 8);

    // Duplicate goshuin rejected
    const dup = collectGoshuin(okRes.state, 'fushimi_inari_goshuin');
    expect(dup.ok).toBe(false);
  });

  it('restores stamina and records gourmet compendium when eating', () => {
    const tired = { ...createInitialState(), stamina: 60 };
    const res = tasteGourmet(tired, 'kitsune_udon');
    expect(res.ok).toBe(true);
    expect(res.state.stamina).toBe(86);
    expect(res.state.gourmetIds).toContain('kitsune_udon');
    expect(res.state.yen).toBe(INITIAL_YEN - 950);
  });

  it('rests overnight at hotel to advance to next day dawn with full stamina', () => {
    const state = { ...createInitialState(), day: 1, period: 'night' as const, stamina: 20 };
    const res = restAtHotel(state, false);
    expect(res.ok).toBe(true);
    expect(res.state.day).toBe(2);
    expect(res.state.period).toBe('dawn');
    expect(res.state.stamina).toBe(MAX_STAMINA);
    expect(res.state.yen).toBe(INITIAL_YEN - HOTEL_REST_YEN);
  });

  it('triggers emergency rest and taxi fee when stamina hits 0', () => {
    const low = { ...createInitialState(), stamina: 5 };
    const res = applyStaminaAndCheckExhaustion(low, -10);
    expect(res.exhausted).toBe(true);
    expect(res.state.stamina).toBe(50);
    expect(res.state.yen).toBe(INITIAL_YEN - 1500);
    expect(res.state.period).toBe('day');
  });
});
