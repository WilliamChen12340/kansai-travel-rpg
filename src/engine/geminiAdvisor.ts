import { PERIOD_CONFIG } from '../config/palette';
import { GOSHUIN_LIST, GOURMET_LIST } from '../data/compendium';
import { DISTRICT_ORDER, DISTRICTS } from '../data/districts';
import { getEffectiveFare, getRoutesFromDistrict } from '../data/transit';
import type { AdvisorOption, DistrictId, GameState } from '../types/game';
import {
  COMPANION_PRESETS,
  generateContextualRecommendations,
  SEASON_LABELS,
  STYLE_LABELS,
} from './advisor';
import type { StorageLike } from './save';

export const GEMINI_CONFIG_STORAGE_KEY = 'kansai_travel_gemini_config_v1';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** Optional backend proxy URL (e.g. Cloudflare Worker) that forwards to Gemini */
  proxyUrl: string;
}

export interface AdvisorResponse {
  options: AdvisorOption[];
  source: 'gemini' | 'local';
  model?: string;
  errorMessage?: string;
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

export function loadGeminiConfig(storage: StorageLike | null = getDefaultStorage()): GeminiConfig {
  const envProxy =
    typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string> }).env?.VITE_GEMINI_PROXY_URL
      ? String((import.meta as { env?: Record<string, string> }).env?.VITE_GEMINI_PROXY_URL)
      : '';

  const fallback: GeminiConfig = {
    apiKey: '',
    model: DEFAULT_GEMINI_MODEL,
    proxyUrl: envProxy,
  };

  if (!storage) return fallback;
  try {
    const raw = storage.getItem(GEMINI_CONFIG_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GeminiConfig>;
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : DEFAULT_GEMINI_MODEL,
      proxyUrl:
        typeof parsed.proxyUrl === 'string' && parsed.proxyUrl.trim() ? parsed.proxyUrl.trim() : envProxy,
    };
  } catch {
    return fallback;
  }
}

export function saveGeminiConfig(
  config: GeminiConfig,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(
      GEMINI_CONFIG_STORAGE_KEY,
      JSON.stringify({
        apiKey: config.apiKey.trim(),
        model: config.model.trim() || DEFAULT_GEMINI_MODEL,
        proxyUrl: config.proxyUrl.trim(),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function isGeminiConfigured(config: GeminiConfig): boolean {
  return Boolean(config.apiKey.trim() || config.proxyUrl.trim());
}

/**
 * Builds a grounded prompt containing only verified real-world districts,
 * currently open shrines/restaurants, and direct transit options so Gemini
 * cannot hallucinate nonexistent stops or closed venues.
 */
export function buildGeminiPrompt(state: GameState): string {
  const cur = DISTRICTS[state.districtId];
  const companion = COMPANION_PRESETS[state.profile.companion];
  const periodCfg = PERIOD_CONFIG[state.period];

  const openShrinesHere = GOSHUIN_LIST.filter(
    (g) => g.districtId === state.districtId && g.periods.includes(state.period) && !state.goshuinIds.includes(g.id),
  ).map((g) => `${g.nameZh}(¥${g.offeringYen})`);

  const openFoodHere = GOURMET_LIST.filter(
    (g) => g.districtId === state.districtId && g.periods.includes(state.period),
  ).map((g) => `${g.nameZh}(¥${g.priceYen},體+${g.staminaRestore})`);

  const directRoutes = getRoutesFromDistrict(state.districtId).map((r) => {
    const dest = DISTRICTS[r.to];
    const fare = getEffectiveFare(r, state.hasKansaiPass);
    return `${r.to}:${dest.nameZh}(${r.lineNameZh},¥${fare},${r.durationMinutes}分,體-${r.staminaCost})`;
  });

  const unvisited = DISTRICT_ORDER.filter((id) => !state.visitedDistricts.includes(id)).map(
    (id) => `${id}:${DISTRICTS[id].nameZh}`,
  );

  return [
    '你是《關西旅紀行》的專業京阪旅遊 RPG AI 導遊。請用繁體中文根據以下「真實當下狀態」給出 3 個最貼合情境的下一步行動建議。',
    '嚴格規則：',
    '1. 只能推薦以下列出的真實地點、開放店家或可直達路線，不可編造不存在的地區。',
    '2. tag 限制 2-3 個中文字（如：推薦、補體力、省錢、夜遊、探索、警告）。',
    '3. label 限制 14 個中文字以內（要放進掌機畫面）。',
    '4. reason 限制 42 個中文字以內，具體結合同行對象、體力、預算或時段說明理由。',
    '5. actionType 只能是 open_transit / buy_pass_tip / rest_tip / explore_here；若為 open_transit，targetDistrictId 必須是下方可直達路線的地區 ID 之一。',
    '',
    `[旅人條件] 同行:${companion.labelZh}｜風格:${STYLE_LABELS[state.profile.style]}｜季節:${SEASON_LABELS[state.profile.season]}`,
    `[目前狀態] 第${state.day}天 ${periodCfg.labelZh}｜位置:${state.districtId}(${cur.nameZh})｜體力:${state.stamina}/${state.maxStamina}｜預算:¥${state.yen}｜周遊券:${state.hasKansaiPass ? '已持有' : '未持有'}`,
    `[本區現在開放未收集御朱印] ${openShrinesHere.length > 0 ? openShrinesHere.join('、') : '無'}`,
    `[本區現在營業美食] ${openFoodHere.length > 0 ? openFoodHere.join('、') : '無'}`,
    `[本區可直達路線] ${directRoutes.join('；')}`,
    `[尚未造訪地區] ${unvisited.length > 0 ? unvisited.join('、') : '全部6區皆已造訪'}`,
  ].join('\n');
}

const VALID_ACTION_TYPES = new Set(['open_transit', 'buy_pass_tip', 'rest_tip', 'explore_here']);

/**
 * Parses and validates raw JSON text returned by Gemini into safe AdvisorOption[].
 */
export function parseGeminiAdvisorJson(rawText: string): AdvisorOption[] {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as { options?: unknown[] };
  if (!parsed || !Array.isArray(parsed.options) || parsed.options.length === 0) {
    throw new Error('Gemini response missing options array');
  }

  const validDistricts = new Set<string>(DISTRICT_ORDER);
  const result: AdvisorOption[] = [];

  for (let i = 0; i < Math.min(3, parsed.options.length); i++) {
    const item = parsed.options[i] as Record<string, unknown>;
    const tag = String(item.tag ?? '建議').slice(0, 4);
    const label = String(item.label ?? '探索附近景點').slice(0, 18);
    const reason = String(item.reason ?? '依你目前的行程狀態推薦此行動。').slice(0, 64);
    const rawAction = String(item.actionType ?? 'explore_here');
    const actionType = (
      VALID_ACTION_TYPES.has(rawAction) ? rawAction : 'explore_here'
    ) as AdvisorOption['actionType'];
    const rawTarget = typeof item.targetDistrictId === 'string' ? item.targetDistrictId : undefined;
    const targetDistrictId =
      rawTarget && validDistricts.has(rawTarget) ? (rawTarget as DistrictId) : undefined;

    result.push({
      id: `gemini_opt_${i}`,
      tag,
      label,
      reason,
      actionType,
      targetDistrictId,
    });
  }

  return result;
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    options: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          tag: { type: 'STRING' },
          label: { type: 'STRING' },
          reason: { type: 'STRING' },
          actionType: {
            type: 'STRING',
            enum: ['open_transit', 'buy_pass_tip', 'rest_tip', 'explore_here'],
          },
          targetDistrictId: {
            type: 'STRING',
            nullable: true,
          },
        },
        required: ['tag', 'label', 'reason', 'actionType'],
      },
    },
  },
  required: ['options'],
};

/**
 * Calls the real Gemini API (via direct Google AI Studio key or custom proxy URL)
 * with structured JSON output. Gracefully falls back to local rule-based advisor
 * if unconfigured or on network/quota error.
 */
export async function fetchSmartRecommendations(
  state: GameState,
  config: GeminiConfig = loadGeminiConfig(),
  fetchImpl: typeof fetch = fetch,
): Promise<AdvisorResponse> {
  if (!isGeminiConfigured(config)) {
    return {
      options: generateContextualRecommendations(state),
      source: 'local',
    };
  }

  const prompt = buildGeminiPrompt(state);
  const model = config.model || DEFAULT_GEMINI_MODEL;
  const endpoint = config.proxyUrl
    ? config.proxyUrl
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
    },
  };

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty Gemini candidate text');
    }

    const options = parseGeminiAdvisorJson(text);
    return {
      options,
      source: 'gemini',
      model,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return {
      options: generateContextualRecommendations(state),
      source: 'local',
      errorMessage: msg,
    };
  }
}
