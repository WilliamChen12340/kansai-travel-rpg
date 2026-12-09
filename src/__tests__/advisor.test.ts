import { describe, expect, it } from 'vitest';
import { getRoutesFromDistrict } from '../data/transit';
import { buildTravelerProfile, generateContextualRecommendations } from '../engine/advisor';
import { formatItineraryMarkdown } from '../engine/itineraryExport';
import { collectGoshuin, createInitialState, tasteGourmet, travelByRoute } from '../engine/state';

describe('Traveler Profile, Contextual Advisor & Itinerary Export', () => {
  it('configures lower max stamina and higher budget for seniors companion profile', () => {
    const seniorProfile = buildTravelerProfile('seniors', 'shrines', 'autumn');
    const state = createInitialState(seniorProfile);
    expect(state.maxStamina).toBe(75);
    expect(state.stamina).toBe(75);
    expect(state.yen).toBe(40000);
    expect(state.profile.staminaMultiplier).toBeGreaterThan(1.3);
  });

  it('prioritizes rest/stamina recovery advice when seniors stamina is low', () => {
    const seniorProfile = buildTravelerProfile('seniors', 'shrines', 'regular');
    const tiredSenior = {
      ...createInitialState(seniorProfile),
      period: 'day' as const,
      stamina: 30, // 40% of 75 <= 50% threshold
    };
    const recs = generateContextualRecommendations(tiredSenior);
    expect(recs.length).toBeGreaterThan(0);
    expect(['補體力', '警告']).toContain(recs[0].tag);
  });

  it('recommends night Dotonbori when it is night time', () => {
    const state = {
      ...createInitialState(buildTravelerProfile('solo', 'gourmet', 'regular')),
      period: 'night' as const,
      hasKansaiPass: true,
    };
    const recs = generateContextualRecommendations(state);
    expect(recs.some((r) => r.id === 'adv_night_dotonbori')).toBe(true);
  });

  it('logs transit, goshuin, and gourmet into itinerary and exports Markdown with Google Maps links', () => {
    let state = createInitialState(buildTravelerProfile('couple', 'balanced', 'spring'));
    const bus = getRoutesFromDistrict('kyoto_station').find((r) => r.id === 'bus_kyoto_to_kiyomizu')!;
    state = travelByRoute(state, bus).state;
    state = collectGoshuin(state, 'kiyomizu_goshuin').state;
    state = tasteGourmet(state, 'matcha_parfait').state;

    expect(state.itinerary).toHaveLength(3);

    const md = formatItineraryMarkdown(state);
    expect(md).toContain('情侶雙人遊');
    expect(md).toContain('春季賞櫻');
    expect(md).toContain('清水寺・大悲閣');
    expect(md).toContain('宇治抹茶白玉聖代');
    expect(md).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(md).toContain('周遊券建議');
  });
});
