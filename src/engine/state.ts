import { PERIOD_CONFIG, PERIOD_ORDER } from '../config/palette';
import { getGoshuinById, getGourmetById } from '../data/compendium';
import { DISTRICTS } from '../data/districts';
import { evaluateEnding } from '../data/endings';
import { getEffectiveFare, KANSAI_PASS_PRICE } from '../data/transit';
import type {
  DistrictId,
  EndingDefinition,
  GameState,
  ItineraryLogEntry,
  TimePeriod,
  TransitRoute,
  TravelerProfile,
} from '../types/game';
import { buildTravelerProfile, COMPANION_PRESETS } from './advisor';

export const SAVE_VERSION = 1;
export const INITIAL_YEN = 30000;
export const MAX_STAMINA = 100;
export const MAX_DAYS = 3;
export const HOTEL_REST_YEN = 3500;
export const EXHAUSTION_TAXI_YEN = 1500;

export function createInitialState(profile?: TravelerProfile): GameState {
  const activeProfile = profile ?? buildTravelerProfile('solo', 'balanced', 'regular');
  const preset = COMPANION_PRESETS[activeProfile.companion];
  const startDistrict = DISTRICTS.kyoto_station;
  return {
    version: SAVE_VERSION,
    profile: activeProfile,
    day: 1,
    period: 'dawn',
    periodMinutesLeft: PERIOD_CONFIG.dawn.budgetMinutes,
    stamina: preset.maxStamina,
    maxStamina: preset.maxStamina,
    initialYen: preset.initialYen,
    yen: preset.initialYen,
    hasKansaiPass: false,
    districtId: 'kyoto_station',
    player: {
      x: startDistrict.spawnX,
      y: startDistrict.spawnY,
      facing: 'down',
    },
    visitedDistricts: ['kyoto_station'],
    goshuinIds: [],
    gourmetIds: [],
    completedEvents: [],
    itinerary: [],
    transitCount: 0,
    regularTransitFareTotal: 0,
    exhaustionCount: 0,
    totalSpentYen: 0,
    stepsTaken: 0,
    endingId: null,
  };
}

export function clampStamina(value: number, max = MAX_STAMINA): number {
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function formatClock(period: TimePeriod, minutesLeft: number): string {
  const cfg = PERIOD_CONFIG[period];
  const elapsed = Math.max(0, cfg.budgetMinutes - minutesLeft);
  const totalMins = cfg.startHour * 60 + elapsed;
  const hh = Math.floor(totalMins / 60) % 24;
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function appendItineraryEntry(
  state: GameState,
  entry: Omit<ItineraryLogEntry, 'day' | 'period' | 'clock'>,
): GameState {
  const log: ItineraryLogEntry = {
    day: state.day,
    period: state.period,
    clock: formatClock(state.period, state.periodMinutesLeft),
    ...entry,
  };
  return {
    ...state,
    itinerary: [...state.itinerary, log],
  };
}

export interface TimeAdvanceResult {
  state: GameState;
  periodChanged: boolean;
  dayChanged: boolean;
  tripEnded: boolean;
  ending?: EndingDefinition;
}

/**
 * Advances the in-game clock by `minutes`. Automatically transitions across
 * dawn -> day -> dusk -> night -> next day dawn, and concludes the 3D2N trip
 * after Day 3 Night ends.
 */
export function advanceTime(state: GameState, minutes: number): TimeAdvanceResult {
  if (state.endingId) {
    return {
      state,
      periodChanged: false,
      dayChanged: false,
      tripEnded: true,
      ending: evaluateEnding(state),
    };
  }

  let day = state.day;
  let periodIndex = PERIOD_ORDER.indexOf(state.period);
  let remaining = state.periodMinutesLeft - minutes;
  let periodChanged = false;
  let dayChanged = false;

  while (remaining <= 0) {
    periodChanged = true;
    periodIndex += 1;
    if (periodIndex >= PERIOD_ORDER.length) {
      periodIndex = 0;
      day += 1;
      dayChanged = true;
      if (day > MAX_DAYS) {
        const finalState: GameState = {
          ...state,
          day: MAX_DAYS,
          period: 'night',
          periodMinutesLeft: 0,
        };
        const ending = evaluateEnding(finalState);
        return {
          state: { ...finalState, endingId: ending.id },
          periodChanged: true,
          dayChanged: true,
          tripEnded: true,
          ending,
        };
      }
    }
    const nextPeriod = PERIOD_ORDER[periodIndex];
    remaining += PERIOD_CONFIG[nextPeriod].budgetMinutes;
  }

  const nextPeriod = PERIOD_ORDER[periodIndex];
  return {
    state: {
      ...state,
      day,
      period: nextPeriod,
      periodMinutesLeft: remaining,
    },
    periodChanged,
    dayChanged,
    tripEnded: false,
  };
}

export interface ActionOutcome {
  ok: boolean;
  state: GameState;
  message: string;
  exhausted?: boolean;
  tripEnded?: boolean;
  ending?: EndingDefinition;
}

export function applyStaminaAndCheckExhaustion(
  state: GameState,
  delta: number,
): { state: GameState; exhausted: boolean; tripEnded: boolean; ending?: EndingDefinition } {
  const scaledDelta = delta < 0 ? Math.round(delta * (state.profile?.staminaMultiplier ?? 1)) : delta;
  const nextStamina = clampStamina(state.stamina + scaledDelta, state.maxStamina);
  if (nextStamina > 0) {
    return {
      state: { ...state, stamina: nextStamina },
      exhausted: false,
      tripEnded: false,
    };
  }

  // Player ran out of stamina: emergency rest & small taxi fee
  const taxiFee = Math.min(state.yen, EXHAUSTION_TAXI_YEN);
  const tiredState: GameState = {
    ...state,
    stamina: Math.round(state.maxStamina * 0.5),
    yen: state.yen - taxiFee,
    totalSpentYen: state.totalSpentYen + taxiFee,
    exhaustionCount: state.exhaustionCount + 1,
  };
  const adv = advanceTime(tiredState, tiredState.periodMinutesLeft);
  return {
    state: adv.state,
    exhausted: true,
    tripEnded: adv.tripEnded,
    ending: adv.ending,
  };
}

export function buyKansaiPass(state: GameState): ActionOutcome {
  if (state.hasKansaiPass) {
    return { ok: false, state, message: '你已經持有「關西周遊券」了！' };
  }
  if (state.yen < KANSAI_PASS_PRICE) {
    return {
      ok: false,
      state,
      message: `預算不足！購買周遊券需要 ¥${KANSAI_PASS_PRICE.toLocaleString()}。`,
    };
  }
  const next: GameState = {
    ...state,
    yen: state.yen - KANSAI_PASS_PRICE,
    totalSpentYen: state.totalSpentYen + KANSAI_PASS_PRICE,
    hasKansaiPass: true,
  };
  return {
    ok: true,
    state: next,
    message: '購得「關西周遊券」！京阪本線、大阪 Metro、市巴士全面免費，JR 新快速半價！',
  };
}

export function travelByRoute(state: GameState, route: TransitRoute): ActionOutcome {
  if (route.from !== state.districtId) {
    return { ok: false, state, message: '此路線無法從目前地區搭乘。' };
  }
  const fare = getEffectiveFare(route, state.hasKansaiPass);
  if (state.yen < fare) {
    return {
      ok: false,
      state,
      message: `日圓不足！搭乘 ${route.lineNameZh} 需要 ¥${fare}。`,
    };
  }

  const dest = DISTRICTS[route.to];
  const visitedDistricts: DistrictId[] = state.visitedDistricts.includes(route.to)
    ? state.visitedDistricts
    : [...state.visitedDistricts, route.to];

  const loggedState = appendItineraryEntry(state, {
    districtId: route.to,
    category: 'transit',
    title: `搭乘 ${route.lineNameZh} 前往 ${dest.nameZh}（${dest.nameJa}）`,
    costYen: fare,
    durationMinutes: route.durationMinutes,
    mapsQuery: dest.nameJa,
  });

  const movedState: GameState = {
    ...loggedState,
    yen: state.yen - fare,
    totalSpentYen: state.totalSpentYen + fare,
    districtId: route.to,
    player: {
      x: dest.spawnX,
      y: dest.spawnY,
      facing: 'down',
    },
    visitedDistricts,
    transitCount: state.transitCount + 1,
    regularTransitFareTotal: state.regularTransitFareTotal + route.fareYen,
  };

  const staminaRes = applyStaminaAndCheckExhaustion(movedState, -route.staminaCost);
  if (staminaRes.tripEnded) {
    return {
      ok: true,
      state: staminaRes.state,
      message: `搭乘 ${route.lineNameZh} 抵達 ${dest.nameZh}，但體力透支，結束了三天兩夜旅程！`,
      exhausted: staminaRes.exhausted,
      tripEnded: true,
      ending: staminaRes.ending,
    };
  }

  const adv = advanceTime(staminaRes.state, route.durationMinutes);
  const fareLabel = fare === 0 ? '周遊券免費' : `車資 ¥${fare}`;
  return {
    ok: true,
    state: adv.state,
    message: `搭乘 ${route.lineNameZh}（${fareLabel}・${route.durationMinutes}分）抵達 ${dest.nameZh}（${dest.nameJa}）！`,
    exhausted: staminaRes.exhausted,
    tripEnded: adv.tripEnded,
    ending: adv.ending,
  };
}

export function collectGoshuin(state: GameState, goshuinId: string): ActionOutcome {
  const entry = getGoshuinById(goshuinId);
  if (!entry) {
    return { ok: false, state, message: '找不到此御朱印資料。' };
  }
  if (!entry.periods.includes(state.period)) {
    return {
      ok: false,
      state,
      message: `授與所目前休息中！（開放時段：${entry.periods.map((p) => PERIOD_CONFIG[p].labelZh).join('・')}）`,
    };
  }
  if (state.goshuinIds.includes(entry.id)) {
    return {
      ok: false,
      state,
      message: `你的朱印帳已經收集過「${entry.nameZh}」的御朱印囉！`,
    };
  }
  if (state.yen < entry.offeringYen) {
    return {
      ok: false,
      state,
      message: `初穗料不足！需要 ¥${entry.offeringYen}。`,
    };
  }

  const loggedState = appendItineraryEntry(state, {
    districtId: entry.districtId,
    category: 'shrine',
    title: `參拜 ${entry.nameZh}（請領御朱印）`,
    costYen: entry.offeringYen,
    durationMinutes: 40,
    mapsQuery: entry.nameJa,
  });

  const nextBase: GameState = {
    ...loggedState,
    yen: state.yen - entry.offeringYen,
    totalSpentYen: state.totalSpentYen + entry.offeringYen,
    goshuinIds: [...state.goshuinIds, entry.id],
  };

  const staminaRes = applyStaminaAndCheckExhaustion(nextBase, -8);
  if (staminaRes.tripEnded) {
    return {
      ok: true,
      state: staminaRes.state,
      message: `獲得御朱印「${entry.nameZh}」！`,
      exhausted: staminaRes.exhausted,
      tripEnded: true,
      ending: staminaRes.ending,
    };
  }

  const adv = advanceTime(staminaRes.state, 40);
  return {
    ok: true,
    state: adv.state,
    message: `獲得御朱印「${entry.nameZh}」（${entry.stampText}）！已登錄至朱印圖鑑。`,
    exhausted: staminaRes.exhausted,
    tripEnded: adv.tripEnded,
    ending: adv.ending,
  };
}

export function tasteGourmet(state: GameState, gourmetId: string): ActionOutcome {
  const entry = getGourmetById(gourmetId);
  if (!entry) {
    return { ok: false, state, message: '找不到此美食資料。' };
  }
  if (!entry.periods.includes(state.period)) {
    return {
      ok: false,
      state,
      message: `店家目前打烊中！（營業時段：${entry.periods.map((p) => PERIOD_CONFIG[p].labelZh).join('・')}）`,
    };
  }
  if (state.yen < entry.priceYen) {
    return {
      ok: false,
      state,
      message: `預算不足！品嚐「${entry.nameZh}」需要 ¥${entry.priceYen}。`,
    };
  }

  const isNew = !state.gourmetIds.includes(entry.id);
  const loggedState = appendItineraryEntry(state, {
    districtId: entry.districtId,
    category: 'gourmet',
    title: `品嚐 ${entry.nameZh}`,
    costYen: entry.priceYen,
    durationMinutes: 35,
    mapsQuery: `${DISTRICTS[entry.districtId].nameJa} ${entry.nameJa}`,
  });

  const nextBase: GameState = {
    ...loggedState,
    yen: state.yen - entry.priceYen,
    totalSpentYen: state.totalSpentYen + entry.priceYen,
    stamina: clampStamina(state.stamina + entry.staminaRestore, state.maxStamina),
    gourmetIds: isNew ? [...state.gourmetIds, entry.id] : state.gourmetIds,
  };

  const adv = advanceTime(nextBase, 35);
  return {
    ok: true,
    state: adv.state,
    message: `享用了「${entry.nameZh}」！體力回復 +${entry.staminaRestore}${isNew ? '，並登錄美食圖鑑！' : '。'}`,
    tripEnded: adv.tripEnded,
    ending: adv.ending,
  };
}

/**
 * Rests overnight at a hotel/ryokan (Day 1 or Day 2) to jump to next morning's dawn
 * with full stamina, or concludes the trip on Day 3 night.
 */
export function restAtHotel(state: GameState, freeQuickRest = false): ActionOutcome {
  const district = DISTRICTS[state.districtId];
  if (freeQuickRest) {
    const logged = appendItineraryEntry(state, {
      districtId: state.districtId,
      category: 'hotel',
      title: `在 ${district.nameZh} 旅館大廳小憩`,
      costYen: 0,
      durationMinutes: 60,
      mapsQuery: `${district.nameJa} ホテル`,
    });
    const adv = advanceTime(
      {
        ...logged,
        stamina: clampStamina(state.stamina + 25, state.maxStamina),
      },
      60,
    );
    return {
      ok: true,
      state: adv.state,
      message: '在旅館大廳小憩片刻，體力回復 +25！',
      tripEnded: adv.tripEnded,
      ending: adv.ending,
    };
  }

  if (state.day >= MAX_DAYS) {
    const ending = evaluateEnding(state);
    return {
      ok: true,
      state: { ...state, endingId: ending.id },
      message: '三天兩夜的關西之旅圓滿落幕，準備整理行李踏上歸途！',
      tripEnded: true,
      ending,
    };
  }

  const cost = Math.min(state.yen, HOTEL_REST_YEN);
  const logged = appendItineraryEntry(state, {
    districtId: state.districtId,
    category: 'hotel',
    title: `入住 ${district.nameZh} 周邊旅館過夜`,
    costYen: cost,
    durationMinutes: 0,
    mapsQuery: `${district.nameJa} ホテル`,
  });

  const nextDay = state.day + 1;
  const next: GameState = {
    ...logged,
    day: nextDay,
    period: 'dawn',
    periodMinutesLeft: PERIOD_CONFIG.dawn.budgetMinutes,
    stamina: state.maxStamina,
    yen: state.yen - cost,
    totalSpentYen: state.totalSpentYen + cost,
  };

  return {
    ok: true,
    state: next,
    message: `在旅館一夜好眠（住宿費 ¥${cost.toLocaleString()}）！迎來第 ${nextDay} 天清晨，體力全滿！`,
  };
}
