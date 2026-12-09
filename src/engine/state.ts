import { PERIOD_CONFIG, PERIOD_ORDER } from '../config/palette';
import { getGoshuinById, getGourmetById } from '../data/compendium';
import { DISTRICTS } from '../data/districts';
import { evaluateEnding } from '../data/endings';
import { getEffectiveFare, KANSAI_PASS_PRICE } from '../data/transit';
import type {
  DistrictId,
  EndingDefinition,
  GameState,
  TimePeriod,
  TransitRoute,
} from '../types/game';

export const SAVE_VERSION = 1;
export const INITIAL_YEN = 30000;
export const MAX_STAMINA = 100;
export const MAX_DAYS = 3;
export const HOTEL_REST_YEN = 3500;
export const EXHAUSTION_TAXI_YEN = 1500;

export function createInitialState(): GameState {
  const startDistrict = DISTRICTS.kyoto_station;
  return {
    version: SAVE_VERSION,
    day: 1,
    period: 'dawn',
    periodMinutesLeft: PERIOD_CONFIG.dawn.budgetMinutes,
    stamina: MAX_STAMINA,
    maxStamina: MAX_STAMINA,
    yen: INITIAL_YEN,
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
    transitCount: 0,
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
  const nextStamina = clampStamina(state.stamina + delta, state.maxStamina);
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
    stamina: 50,
    yen: state.yen - taxiFee,
    totalSpentYen: state.totalSpentYen + taxiFee,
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
    return { ok: false, state, message: '你已經持有「關西水晶周遊券」了！' };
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
    message: '購得「關西水晶周遊券」！京阪本線、大阪 Metro、市巴士全面免費，JR 新快速半價！',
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

  const movedState: GameState = {
    ...state,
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

  const nextBase: GameState = {
    ...state,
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
  const nextBase: GameState = {
    ...state,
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
 * with full 100 stamina, or concludes the trip on Day 3 night.
 */
export function restAtHotel(state: GameState, freeQuickRest = false): ActionOutcome {
  if (freeQuickRest) {
    const adv = advanceTime(
      {
        ...state,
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
  const nextDay = state.day + 1;
  const next: GameState = {
    ...state,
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
