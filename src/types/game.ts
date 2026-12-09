export type Direction = 'down' | 'up' | 'left' | 'right';

export type TimePeriod = 'dawn' | 'day' | 'dusk' | 'night';

export type DistrictId =
  | 'kyoto_station'
  | 'kiyomizu_ninenzaka'
  | 'fushimi_kamogawa'
  | 'umeda_osaka'
  | 'dotonbori_shinsaibashi'
  | 'osakacastle_tsutenkaku';

export type TransitLineId =
  | 'jr_special_rapid'
  | 'keihan_main'
  | 'osaka_metro'
  | 'kyoto_bus';

export type ButtonName = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start';

export type SpriteId =
  | 'player'
  | 'station_staff'
  | 'shrine_maiden'
  | 'maiko'
  | 'chef'
  | 'guide'
  | 'cat'
  | 'hotel_clerk';

export type EndingId =
  | 'kansai_grand_master'
  | 'shrine_pilgrim'
  | 'kuidaore_gourmet'
  | 'savvy_backpacker'
  | 'relaxed_stroller';

export type CompanionType = 'solo' | 'couple' | 'family' | 'seniors';

export type TravelStyle = 'shrines' | 'gourmet' | 'budget' | 'balanced';

export type TravelSeason = 'spring' | 'autumn' | 'regular';

export interface TravelerProfile {
  companion: CompanionType;
  style: TravelStyle;
  season: TravelSeason;
  staminaMultiplier: number;
}

export interface ItineraryLogEntry {
  day: number;
  period: TimePeriod;
  clock: string;
  districtId: DistrictId;
  category: 'transit' | 'shrine' | 'gourmet' | 'hotel' | 'spot';
  title: string;
  costYen: number;
  durationMinutes: number;
  mapsQuery: string;
}

export interface AdvisorOption {
  id: string;
  tag: string;
  label: string;
  reason: string;
  targetDistrictId?: DistrictId;
  actionType: 'open_transit' | 'buy_pass_tip' | 'rest_tip' | 'explore_here';
}

export type GameMode =
  | 'title'
  | 'setup'
  | 'explore'
  | 'dialogue'
  | 'choice'
  | 'transit_menu'
  | 'advisor_menu'
  | 'start_menu'
  | 'compendium'
  | 'status'
  | 'transition'
  | 'ending';

/** Tile GID constants (1-based, directly compatible with Tiled JSON exports) */
export const TILE = {
  EMPTY: 0,
  STONE_PATH: 1,
  GRASS: 2,
  WATER: 3,
  WOOD_FLOOR: 4,
  STATION_FLOOR: 5,
  WALL_DARK: 6,
  WALL_MACHIYA: 7,
  ROOF_TILE: 8,
  TORII: 9,
  TREE_SAKURA: 10,
  TREE_PINE: 11,
  LANTERN: 12,
  SHOP_COUNTER: 13,
  RAIL_TRACK: 14,
  TICKET_GATE: 15,
  SIGNPOST: 16,
  CASTLE_WALL: 17,
  NEON_SIGN: 18,
  BRIDGE_WOOD: 19,
  HOTEL_SIGN: 20,
  SHRINE_ALTAR: 21,
  TOWER_BASE: 22,
  BENCH: 23,
  TATAMI: 24,
} as const;

export type TileId = (typeof TILE)[keyof typeof TILE];

export interface DistrictEntity {
  id: string;
  name: string;
  sprite: SpriteId;
  x: number;
  y: number;
  facing: Direction;
  eventId: string;
  /** Optional periods when this NPC/entity is visible */
  activePeriods?: TimePeriod[];
}

export interface DistrictMeta {
  id: DistrictId;
  city: 'kyoto' | 'osaka';
  nameZh: string;
  nameJa: string;
  shortName: string;
  subtitle: string;
  spawnX: number;
  spawnY: number;
  width: number;
  height: number;
  /** Ground tile layer (1D array, length = width * height) */
  ground: number[];
  /** Decoration / building layer (1D array, 0 = none) */
  decor: number[];
  /** Collision mask (1 = blocked, 0 = walkable) */
  collision: number[];
  entities: DistrictEntity[];
}

export interface TransitRoute {
  id: string;
  lineId: TransitLineId;
  lineNameZh: string;
  lineNameJa: string;
  from: DistrictId;
  to: DistrictId;
  fareYen: number;
  passFareYen: number;
  durationMinutes: number;
  staminaCost: number;
  description: string;
}

export interface GoshuinEntry {
  id: string;
  nameZh: string;
  nameJa: string;
  districtId: DistrictId;
  offeringYen: number;
  stampText: string;
  description: string;
  periods: TimePeriod[];
}

export interface GourmetEntry {
  id: string;
  nameZh: string;
  nameJa: string;
  districtId: DistrictId;
  priceYen: number;
  staminaRestore: number;
  description: string;
  periods: TimePeriod[];
}

export interface DialogueChoice {
  label: string;
  action: () => void;
}

export interface EndingDefinition {
  id: EndingId;
  titleZh: string;
  titleJa: string;
  rank: string;
  summary: string[];
  badgeColor: string;
}

export interface PlayerPosition {
  x: number;
  y: number;
  facing: Direction;
}

export interface GameState {
  version: number;
  profile: TravelerProfile;
  day: number; // 1..3
  period: TimePeriod;
  /** Remaining minutes in current time period */
  periodMinutesLeft: number;
  stamina: number; // 0..maxStamina
  maxStamina: number;
  initialYen: number;
  yen: number;
  hasKansaiPass: boolean;
  districtId: DistrictId;
  player: PlayerPosition;
  visitedDistricts: DistrictId[];
  goshuinIds: string[];
  gourmetIds: string[];
  completedEvents: string[];
  itinerary: ItineraryLogEntry[];
  transitCount: number;
  regularTransitFareTotal: number;
  exhaustionCount: number;
  totalSpentYen: number;
  stepsTaken: number;
  endingId: EndingId | null;
}
