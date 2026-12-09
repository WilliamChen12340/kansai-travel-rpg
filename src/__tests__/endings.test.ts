import { describe, expect, it } from 'vitest';
import { DISTRICT_ORDER } from '../data/districts';
import { evaluateEnding } from '../data/endings';
import { createInitialState } from '../engine/state';

describe('5 Multiple Endings Evaluation', () => {
  it('awards kansai_crystal_master when visiting all 6 districts with >=5 goshuin and >=6 gourmet', () => {
    const state = {
      ...createInitialState(),
      visitedDistricts: [...DISTRICT_ORDER],
      goshuinIds: ['g1', 'g2', 'g3', 'g4', 'g5'],
      gourmetIds: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'],
    };
    expect(evaluateEnding(state).id).toBe('kansai_crystal_master');
  });

  it('awards shrine_pilgrim when collecting >=4 goshuin as primary focus', () => {
    const state = {
      ...createInitialState(),
      goshuinIds: ['g1', 'g2', 'g3', 'g4'],
      gourmetIds: ['f1', 'f2'],
    };
    expect(evaluateEnding(state).id).toBe('shrine_pilgrim');
  });

  it('awards kuidaore_gourmet when tasting >=5 gourmet dishes', () => {
    const state = {
      ...createInitialState(),
      goshuinIds: ['g1'],
      gourmetIds: ['f1', 'f2', 'f3', 'f4', 'f5'],
    };
    expect(evaluateEnding(state).id).toBe('kuidaore_gourmet');
  });

  it('awards savvy_backpacker when preserving >=¥12,000 and visiting >=4 districts', () => {
    const state = {
      ...createInitialState(),
      yen: 15000,
      visitedDistricts: [
        'kyoto_station' as const,
        'kiyomizu_ninenzaka' as const,
        'umeda_osaka' as const,
        'dotonbori_shinsaibashi' as const,
      ],
      goshuinIds: ['g1'],
      gourmetIds: ['f1', 'f2'],
    };
    expect(evaluateEnding(state).id).toBe('savvy_backpacker');
  });

  it('awards relaxed_stroller as the warm default ending', () => {
    const state = {
      ...createInitialState(),
      yen: 8000,
      visitedDistricts: ['kyoto_station' as const, 'kiyomizu_ninenzaka' as const],
    };
    expect(evaluateEnding(state).id).toBe('relaxed_stroller');
  });
});
