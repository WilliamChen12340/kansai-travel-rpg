import { PERIOD_CONFIG } from '../config/palette';
import { GOSHUIN_LIST, GOURMET_LIST } from '../data/compendium';
import { DISTRICTS } from '../data/districts';
import { getRoutesFromDistrict, KANSAI_PASS_PRICE } from '../data/transit';
import type {
  AdvisorOption,
  CompanionType,
  GameState,
  TravelerProfile,
  TravelSeason,
  TravelStyle,
} from '../types/game';

export interface CompanionPreset {
  id: CompanionType;
  labelZh: string;
  maxStamina: number;
  staminaMultiplier: number;
  initialYen: number;
  tip: string;
}

export const COMPANION_PRESETS: Record<CompanionType, CompanionPreset> = {
  solo: {
    id: 'solo',
    labelZh: '獨旅自由行',
    maxStamina: 100,
    staminaMultiplier: 1.0,
    initialYen: 30000,
    tip: '體力充沛、機動性最高，適合快節奏雙城探索。',
  },
  couple: {
    id: 'couple',
    labelZh: '情侶雙人遊',
    maxStamina: 95,
    staminaMultiplier: 1.0,
    initialYen: 35000,
    tip: '兼顧黃昏夜景與特色美食，步調浪漫悠閒。',
  },
  family: {
    id: 'family',
    labelZh: '親子家庭行',
    maxStamina: 85,
    staminaMultiplier: 1.2,
    initialYen: 38000,
    tip: '移動耗體較快，建議多安排美食小憩與少轉乘路線。',
  },
  seniors: {
    id: 'seniors',
    labelZh: '帶長輩出遊',
    maxStamina: 75,
    staminaMultiplier: 1.3,
    initialYen: 40000,
    tip: '體力上限較低，強烈建議每半天安排茶屋或旅館休息！',
  },
};

export const STYLE_LABELS: Record<TravelStyle, string> = {
  balanced: '綜合漫遊',
  shrines: '古蹟御朱印',
  gourmet: '美食吃到倒',
  budget: '精打細算',
};

export const SEASON_LABELS: Record<TravelSeason, string> = {
  regular: '一般季節',
  spring: '春季賞櫻',
  autumn: '秋季賞楓',
};

export const COMPANION_ORDER: CompanionType[] = ['solo', 'couple', 'family', 'seniors'];
export const STYLE_ORDER: TravelStyle[] = ['balanced', 'shrines', 'gourmet', 'budget'];
export const SEASON_ORDER: TravelSeason[] = ['regular', 'spring', 'autumn'];

export function buildTravelerProfile(
  companion: CompanionType = 'solo',
  style: TravelStyle = 'balanced',
  season: TravelSeason = 'regular',
): TravelerProfile {
  const preset = COMPANION_PRESETS[companion];
  const crowdBonus = season === 'regular' ? 0 : 0.1;
  return {
    companion,
    style,
    season,
    staminaMultiplier: Number((preset.staminaMultiplier + crowdBonus).toFixed(2)),
  };
}

/**
 * Rule-based Travel Director prototype that mimics a contextual LLM advisor.
 * Returns up to 3 tailored recommendations based on traveler profile, stamina,
 * budget, time period, and unvisited landmarks.
 *
 * Designed with a clean interface so a real LLM JSON endpoint can replace this
 * function without touching the game loop or renderer.
 */
export function generateContextualRecommendations(state: GameState): AdvisorOption[] {
  const options: AdvisorOption[] = [];
  const staminaRatio = state.stamina / state.maxStamina;
  const curDistrict = DISTRICTS[state.districtId];
  const periodLabel = PERIOD_CONFIG[state.period].labelZh;

  // 1. Stamina & Health Safety Check (especially strict for seniors & family)
  const lowThreshold = state.profile.companion === 'seniors' ? 0.5 : state.profile.companion === 'family' ? 0.42 : 0.35;
  if (staminaRatio <= lowThreshold) {
    const openFoodHere = GOURMET_LIST.find(
      (g) => g.districtId === state.districtId && g.periods.includes(state.period) && g.priceYen <= state.yen,
    );
    if (openFoodHere) {
      options.push({
        id: 'adv_rest_eat',
        tag: '補體力',
        label: `先在${curDistrict.shortName}吃「${openFoodHere.nameZh.slice(0, 8)}」`,
        reason: `目前體力僅剩 ${state.stamina}/${state.maxStamina}，品嚐美食可回復 +${openFoodHere.staminaRestore} 體力避免透支！`,
        actionType: 'rest_tip',
      });
    } else {
      options.push({
        id: 'adv_rest_hotel',
        tag: '警告',
        label: '前往車站／梅田旅館休息回體力',
        reason: `體力偏低（${state.stamina}/${state.maxStamina}），${COMPANION_PRESETS[state.profile.companion].labelZh}不宜硬衝景點。`,
        targetDistrictId: curDistrict.city === 'kyoto' ? 'kyoto_station' : 'umeda_osaka',
        actionType: 'open_transit',
      });
    }
  }

  // 2. Kansai Pass Budget Advice (Day 1 or early Day 2 without pass)
  if (
    !state.hasKansaiPass &&
    state.day <= 2 &&
    state.yen >= KANSAI_PASS_PRICE + 3000 &&
    (state.profile.style === 'budget' || state.visitedDistricts.length <= 2)
  ) {
    const atPassHub = state.districtId === 'kyoto_station' || state.districtId === 'umeda_osaka';
    options.push({
      id: 'adv_buy_pass',
      tag: '省錢',
      label: atPassHub ? '在窗口購買「關西周遊券」' : '回京都駅／大阪駅買周遊券',
      reason: `打算跑多個景點的話，¥${KANSAI_PASS_PRICE.toLocaleString()} 周遊券讓私鐵／地鐵／巴士全程免費！`,
      targetDistrictId: atPassHub ? undefined : curDistrict.city === 'kyoto' ? 'kyoto_station' : 'umeda_osaka',
      actionType: atPassHub ? 'buy_pass_tip' : 'open_transit',
    });
  }

  // 3. Period-Exclusive Highlights
  if (state.period === 'dawn' && !state.goshuinIds.includes('fushimi_inari_goshuin')) {
    options.push({
      id: 'adv_dawn_fushimi',
      tag: '限定',
      label: state.districtId === 'fushimi_kamogawa' ? '趁清晨人少參拜伏見稻荷！' : '趁清晨前往伏見稻荷千本鳥居',
      reason: '清晨的千本鳥居避開觀光人潮，還能遇見稻荷山招財貓事件。',
      targetDistrictId: state.districtId === 'fushimi_kamogawa' ? undefined : 'fushimi_kamogawa',
      actionType: state.districtId === 'fushimi_kamogawa' ? 'explore_here' : 'open_transit',
    });
  } else if (state.period === 'dusk' && !state.completedEvents.includes('ninenzaka_dusk_story')) {
    options.push({
      id: 'adv_dusk_kiyomizu',
      tag: '限定',
      label: state.districtId === 'kiyomizu_ninenzaka' ? '在二年坂漫步賞黃昏燈籠' : '黃昏前往清水寺・二年坂',
      reason: '黃昏是二年坂最美時刻，還能觸發藝伎限定對話並補體力！',
      targetDistrictId: state.districtId === 'kiyomizu_ninenzaka' ? undefined : 'kiyomizu_ninenzaka',
      actionType: state.districtId === 'kiyomizu_ninenzaka' ? 'explore_here' : 'open_transit',
    });
  } else if (state.period === 'night' && !state.completedEvents.includes('dotonbori_neon_event')) {
    options.push({
      id: 'adv_night_dotonbori',
      tag: '夜遊',
      label: state.districtId === 'dotonbori_shinsaibashi' ? '夜遊道頓堀霓虹＋法善寺' : '搭車去道頓堀看運河夜景',
      reason: '多數神社夜晚已關門，但道頓堀霓虹、章魚燒與法善寺夜間照常開放！',
      targetDistrictId: state.districtId === 'dotonbori_shinsaibashi' ? undefined : 'dotonbori_shinsaibashi',
      actionType: state.districtId === 'dotonbori_shinsaibashi' ? 'explore_here' : 'open_transit',
    });
  }

  // 4. Style-Driven Open Opportunities in Current District
  if (state.profile.style === 'shrines' || state.profile.style === 'balanced') {
    const shrineHere = GOSHUIN_LIST.find(
      (g) =>
        g.districtId === state.districtId &&
        !state.goshuinIds.includes(g.id) &&
        g.periods.includes(state.period),
    );
    if (shrineHere) {
      options.push({
        id: `adv_shrine_${shrineHere.id}`,
        tag: '推薦',
        label: `收集「${shrineHere.nameZh.slice(0, 7)}」御朱印`,
        reason: `${periodLabel}授與所開放中（初穗料 ¥${shrineHere.offeringYen}），順路收集不繞路！`,
        actionType: 'explore_here',
      });
    }
  }

  if (state.profile.style === 'gourmet' || state.profile.style === 'balanced') {
    const newFoodHere = GOURMET_LIST.find(
      (g) =>
        g.districtId === state.districtId &&
        !state.gourmetIds.includes(g.id) &&
        g.periods.includes(state.period) &&
        g.priceYen <= state.yen,
    );
    if (newFoodHere) {
      options.push({
        id: `adv_food_${newFoodHere.id}`,
        tag: '美食',
        label: `品嚐「${newFoodHere.nameZh.slice(0, 8)}」`,
        reason: `符合你的美食雷達！¥${newFoodHere.priceYen} 且可回體力 +${newFoodHere.staminaRestore}。`,
        actionType: 'explore_here',
      });
    }
  }

  // 5. Next Best Unvisited District via Direct Transit
  const directRoutes = getRoutesFromDistrict(state.districtId);
  const unvisitedRoute = directRoutes.find((r) => !state.visitedDistricts.includes(r.to));
  if (unvisitedRoute) {
    const dest = DISTRICTS[unvisitedRoute.to];
    options.push({
      id: `adv_visit_${dest.id}`,
      tag: '探索',
      label: `搭${unvisitedRoute.lineNameZh.slice(0, 6)}去${dest.shortName}`,
      reason: `尚未造訪過 ${dest.nameZh}（${dest.nameJa}），直達只要 ${unvisitedRoute.durationMinutes} 分鐘！`,
      targetDistrictId: dest.id,
      actionType: 'open_transit',
    });
  }

  // 6. Night Hotel Rest Reminder
  if (state.period === 'night' && state.day < 3) {
    options.push({
      id: 'adv_night_rest',
      tag: '住宿',
      label: '找旅館過夜，養足精神迎接明天',
      reason: `第 ${state.day} 天接近尾聲，過夜休息可將體力回滿至 ${state.maxStamina} 並進入第 ${state.day + 1} 天清晨。`,
      actionType: 'rest_tip',
    });
  }

  // Deduplicate and return top 3
  const unique: AdvisorOption[] = [];
  const seen = new Set<string>();
  for (const opt of options) {
    if (!seen.has(opt.id)) {
      seen.add(opt.id);
      unique.push(opt);
    }
    if (unique.length >= 3) break;
  }

  if (unique.length === 0) {
    unique.push({
      id: 'adv_fallback_transit',
      tag: '建議',
      label: '搭車前往下一個京阪景點',
      reason: `${SEASON_LABELS[state.profile.season]}的京阪處處是風景，打開轉乘選單規劃下一站吧！`,
      actionType: 'open_transit',
    });
  }

  return unique;
}
