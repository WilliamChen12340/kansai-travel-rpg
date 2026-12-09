import { describe, expect, it } from 'vitest';
import { buildTravelerProfile } from '../engine/advisor';
import {
  buildGeminiPrompt,
  DEFAULT_GEMINI_MODEL,
  fetchSmartRecommendations,
  loadGeminiConfig,
  parseGeminiAdvisorJson,
  saveGeminiConfig,
} from '../engine/geminiAdvisor';
import type { StorageLike } from '../engine/save';
import { createInitialState } from '../engine/state';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('Gemini API Advisor Client', () => {
  it('saves and loads Gemini configuration from storage', () => {
    const storage = createMemoryStorage();
    expect(loadGeminiConfig(storage).apiKey).toBe('');

    saveGeminiConfig(
      { apiKey: 'AIzaTestKey123', model: 'gemini-2.5-flash', proxyUrl: '' },
      storage,
    );

    const loaded = loadGeminiConfig(storage);
    expect(loaded.apiKey).toBe('AIzaTestKey123');
    expect(loaded.model).toBe('gemini-2.5-flash');
  });

  it('builds a grounded prompt containing real current state and direct transit options', () => {
    const state = createInitialState(buildTravelerProfile('seniors', 'shrines', 'autumn'));
    const prompt = buildGeminiPrompt(state);
    expect(prompt).toContain('帶長輩出遊');
    expect(prompt).toContain('秋季賞楓');
    expect(prompt).toContain('kyoto_station');
    expect(prompt).toContain('umeda_osaka');
  });

  it('parses structured Gemini JSON and strips hallucinated district IDs', () => {
    const raw = JSON.stringify({
      options: [
        {
          tag: '推薦',
          label: '搭巴士前往清水寺',
          reason: '清晨光線最美且人潮較少。',
          actionType: 'open_transit',
          targetDistrictId: 'kiyomizu_ninenzaka',
        },
        {
          tag: '測試',
          label: '前往不存在的地點',
          reason: '測試過濾幻覺地區。',
          actionType: 'open_transit',
          targetDistrictId: 'nara_fake_city',
        },
      ],
    });

    const parsed = parseGeminiAdvisorJson(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].targetDistrictId).toBe('kiyomizu_ninenzaka');
    expect(parsed[1].targetDistrictId).toBeUndefined();
  });

  it('calls Gemini endpoint with structured schema and returns gemini-sourced options', async () => {
    const state = createInitialState();
    const mockFetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    options: [
                      {
                        tag: '清晨',
                        label: '直衝伏見稻荷千本鳥居',
                        reason: '清晨出發避開人潮，還能拍空景！',
                        actionType: 'open_transit',
                        targetDistrictId: 'fushimi_kamogawa',
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const res = await fetchSmartRecommendations(
      state,
      { apiKey: 'AIzaMock', model: DEFAULT_GEMINI_MODEL, proxyUrl: '' },
      mockFetch,
    );

    expect(res.source).toBe('gemini');
    expect(res.options[0].label).toBe('直衝伏見稻荷千本鳥居');
    expect(res.options[0].targetDistrictId).toBe('fushimi_kamogawa');
  });

  it('gracefully falls back to local advisor when Gemini API returns an error', async () => {
    const state = createInitialState();
    const failingFetch = (async () => ({
      ok: false,
      status: 429,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const res = await fetchSmartRecommendations(
      state,
      { apiKey: 'AIzaMock', model: DEFAULT_GEMINI_MODEL, proxyUrl: '' },
      failingFetch,
    );

    expect(res.source).toBe('local');
    expect(res.errorMessage).toBe('HTTP 429');
    expect(res.options.length).toBeGreaterThan(0);
  });
});
