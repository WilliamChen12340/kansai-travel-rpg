import { describe, expect, it } from 'vitest';
import { getEffectiveFare, getRoutesFromDistrict, KANSAI_PASS_PRICE, TRANSIT_ROUTES } from '../data/transit';
import { buyKansaiPass, createInitialState, INITIAL_YEN, travelByRoute } from '../engine/state';

describe('Kansai Transit Network & Pass System', () => {
  it('provides routes across all 4 transit systems (JR, Keihan, Metro, Kyoto Bus)', () => {
    const lineIds = new Set(TRANSIT_ROUTES.map((r) => r.lineId));
    expect(lineIds.has('jr_special_rapid')).toBe(true);
    expect(lineIds.has('keihan_main')).toBe(true);
    expect(lineIds.has('osaka_metro')).toBe(true);
    expect(lineIds.has('kyoto_bus')).toBe(true);
  });

  it('applies Kansai Pass discounts (free private/metro/bus, half-price JR)', () => {
    const jr = TRANSIT_ROUTES.find((r) => r.id === 'jr_kyoto_to_umeda')!;
    const bus = TRANSIT_ROUTES.find((r) => r.id === 'bus_kyoto_to_kiyomizu')!;
    const keihan = TRANSIT_ROUTES.find((r) => r.id === 'keihan_fushimi_to_osakacastle')!;
    const metro = TRANSIT_ROUTES.find((r) => r.id === 'metro_umeda_to_dotonbori')!;

    expect(getEffectiveFare(jr, false)).toBe(580);
    expect(getEffectiveFare(jr, true)).toBe(290);
    expect(getEffectiveFare(bus, true)).toBe(0);
    expect(getEffectiveFare(keihan, true)).toBe(0);
    expect(getEffectiveFare(metro, true)).toBe(0);
  });

  it('travels from Kyoto Station to Umeda via JR Special Rapid and records visited district', () => {
    const state = createInitialState();
    const routes = getRoutesFromDistrict('kyoto_station');
    const jr = routes.find((r) => r.id === 'jr_kyoto_to_umeda')!;

    const res = travelByRoute(state, jr);
    expect(res.ok).toBe(true);
    expect(res.state.districtId).toBe('umeda_osaka');
    expect(res.state.visitedDistricts).toContain('umeda_osaka');
    expect(res.state.yen).toBe(INITIAL_YEN - 580);
    expect(res.state.transitCount).toBe(1);
  });

  it('buys Kansai Pass and rides Kyoto City Bus for free', () => {
    const state = createInitialState();
    const passRes = buyKansaiPass(state);
    expect(passRes.ok).toBe(true);
    expect(passRes.state.hasKansaiPass).toBe(true);
    expect(passRes.state.yen).toBe(INITIAL_YEN - KANSAI_PASS_PRICE);

    const bus = getRoutesFromDistrict('kyoto_station').find((r) => r.id === 'bus_kyoto_to_kiyomizu')!;
    const trip = travelByRoute(passRes.state, bus);
    expect(trip.ok).toBe(true);
    expect(trip.state.yen).toBe(passRes.state.yen); // Free with pass!
    expect(trip.state.districtId).toBe('kiyomizu_ninenzaka');
  });

  it('rejects transit when Yen budget is insufficient', () => {
    const broke = { ...createInitialState(), yen: 100 };
    const jr = getRoutesFromDistrict('kyoto_station').find((r) => r.id === 'jr_kyoto_to_umeda')!;
    const res = travelByRoute(broke, jr);
    expect(res.ok).toBe(false);
    expect(res.state.districtId).toBe('kyoto_station');
  });
});
