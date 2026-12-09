import type { EndingDefinition, EndingId, GameState } from '../types/game';

export const ENDINGS: Record<EndingId, EndingDefinition> = {
  kansai_crystal_master: {
    id: 'kansai_crystal_master',
    titleZh: '水晶關西大師',
    titleJa: 'クリスタル関西マスター',
    rank: 'S 級傳說旅人',
    badgeColor: '#48a8d8',
    summary: [
      '你走遍京都與大阪六大名區，集滿珍貴御朱印與極品美食！',
      '如水晶般剔透的 3 天 2 夜回憶，連車站站務員都向你致敬。',
    ],
  },
  shrine_pilgrim: {
    id: 'shrine_pilgrim',
    titleZh: '古都巡禮達人',
    titleJa: '古都御朱印めぐり達人',
    rank: 'A 級文化行者',
    badgeColor: '#d83020',
    summary: [
      '你的朱印帳滿滿都是墨香與朱紅神印，從清水寺到大阪城皆有足跡。',
      '古都與商都的歷史靜靜烙印在這趟旅程中。',
    ],
  },
  kuidaore_gourmet: {
    id: 'kuidaore_gourmet',
    titleZh: '天下廚房美食家',
    titleJa: '食い倒れグルメ王',
    rank: 'A 級美食獵人',
    badgeColor: '#e8a020',
    summary: [
      '從抹茶聖代、湯豆腐到章魚燒、串炸，你徹底實踐了「吃到倒」精神！',
      '這趟關西行讓你的味蕾記憶閃閃發光。',
    ],
  },
  savvy_backpacker: {
    id: 'savvy_backpacker',
    titleZh: '精打細算背包客',
    titleJa: '賢い関西バックパッカー',
    rank: 'A 級旅費達人',
    badgeColor: '#489848',
    summary: [
      '你巧妙運用電車與預算規劃，在走訪多個關西景點後依然荷包滿滿！',
      '剩下的日圓剛好留給下次重返京阪的機票基金。',
    ],
  },
  relaxed_stroller: {
    id: 'relaxed_stroller',
    titleZh: '悠閒京阪散步者',
    titleJa: 'のんびり京阪さんぽ旅',
    rank: 'B 級漫遊旅人',
    badgeColor: '#687890',
    summary: [
      '不趕行程、隨興漫步在京都町家與大阪霓虹之間，這也是最棒的旅行。',
      '期待下一次再帶著水晶般的心情踏上關西！',
    ],
  },
};

/**
 * Evaluates which of the 5 endings the player achieved based on their 3D2N stats.
 */
export function evaluateEnding(state: GameState): EndingDefinition {
  const goshuinCount = state.goshuinIds.length;
  const gourmetCount = state.gourmetIds.length;
  const visitedCount = state.visitedDistricts.length;

  if (goshuinCount >= 5 && gourmetCount >= 6 && visitedCount >= 6) {
    return ENDINGS.kansai_crystal_master;
  }
  if (goshuinCount >= 4 && goshuinCount >= gourmetCount) {
    return ENDINGS.shrine_pilgrim;
  }
  if (gourmetCount >= 5) {
    return ENDINGS.kuidaore_gourmet;
  }
  if (state.yen >= 12000 && visitedCount >= 4) {
    return ENDINGS.savvy_backpacker;
  }
  if (goshuinCount >= 4) {
    return ENDINGS.shrine_pilgrim;
  }
  return ENDINGS.relaxed_stroller;
}
