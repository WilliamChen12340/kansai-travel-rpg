import { DISTRICTS } from '../data/districts';
import type { Direction, DistrictEntity, DistrictId, DistrictMeta, SpriteId, TimePeriod } from '../types/game';

/** Standard Tiled JSON property */
export interface TiledProperty {
  name: string;
  type: 'string' | 'int' | 'float' | 'bool' | 'color' | 'file';
  value: string | number | boolean;
}

/** Standard Tiled Object inside an objectgroup layer */
export interface TiledObject {
  id: number;
  name: string;
  type?: string;
  class?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: TiledProperty[];
}

/** Standard Tiled Layer (tilelayer or objectgroup) */
export interface TiledLayer {
  id: number;
  name: string;
  type: 'tilelayer' | 'objectgroup' | 'imagelayer' | 'group';
  width?: number;
  height?: number;
  visible: boolean;
  data?: number[];
  objects?: TiledObject[];
}

/** Standard Tiled JSON Map root structure */
export interface TiledMapJson {
  type?: 'map';
  orientation: 'orthogonal' | string;
  renderorder?: string;
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets?: Array<{
    firstgid: number;
    name?: string;
    source?: string;
    image?: string;
    tilewidth?: number;
    tileheight?: number;
  }>;
  properties?: TiledProperty[];
}

/** Tiled flips bits 29-31 for horizontal/vertical/diagonal flip; mask them out */
const TILED_GID_MASK = 0x1fffffff;

export function stripTiledFlipFlags(rawGid: number): number {
  return (rawGid & TILED_GID_MASK) >>> 0;
}

function getProp(props: TiledProperty[] | undefined, name: string): string | number | boolean | undefined {
  return props?.find((p) => p.name === name)?.value;
}

function parsePeriods(raw: unknown): TimePeriod[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const valid: TimePeriod[] = ['dawn', 'day', 'dusk', 'night'];
  const parsed = raw
    .split(',')
    .map((s) => s.trim() as TimePeriod)
    .filter((p) => valid.includes(p));
  return parsed.length > 0 ? parsed : undefined;
}

/**
 * Parses a standard Tiled JSON map into our runtime DistrictMeta structure,
 * merging metadata defaults from a fallback district.
 */
export function parseTiledMap(tiled: TiledMapJson, fallback: DistrictMeta): DistrictMeta {
  if (tiled.orientation !== 'orthogonal' || tiled.width <= 0 || tiled.height <= 0) {
    throw new Error('Unsupported Tiled map orientation or dimensions');
  }

  const totalTiles = tiled.width * tiled.height;
  const normalizeLayer = (name: string, defaultArr: number[]): number[] => {
    const layer = tiled.layers.find((l) => l.type === 'tilelayer' && l.name === name);
    if (!layer || !Array.isArray(layer.data) || layer.data.length !== totalTiles) {
      return defaultArr.length === totalTiles ? defaultArr : new Array(totalTiles).fill(0);
    }
    return layer.data.map(stripTiledFlipFlags);
  };

  const ground = normalizeLayer('ground', fallback.ground);
  const decor = normalizeLayer('decor', fallback.decor);
  const rawCollision = normalizeLayer('collision', fallback.collision);
  const collision = rawCollision.map((gid) => (gid > 0 ? 1 : 0));

  const entityLayer = tiled.layers.find(
    (l) => l.type === 'objectgroup' && (l.name === 'entities' || l.name === 'npcs' || l.name === 'events'),
  );

  let entities: DistrictEntity[] = fallback.entities;
  if (entityLayer && Array.isArray(entityLayer.objects) && entityLayer.objects.length > 0) {
    const tw = tiled.tilewidth || 16;
    const th = tiled.tileheight || 16;
    entities = entityLayer.objects.map((obj): DistrictEntity => {
      const sprite = (getProp(obj.properties, 'sprite') as SpriteId | undefined) ?? 'guide';
      const facing = (getProp(obj.properties, 'facing') as Direction | undefined) ?? 'down';
      const eventId = (getProp(obj.properties, 'eventId') as string | undefined) ?? obj.name;
      const activePeriods = parsePeriods(getProp(obj.properties, 'activePeriods'));
      return {
        id: `tiled_${obj.id}`,
        name: obj.name || 'NPC',
        sprite,
        x: Math.floor(obj.x / tw),
        y: Math.floor(obj.y / th),
        facing,
        eventId,
        activePeriods,
      };
    });
  }

  const spawnX = Number(getProp(tiled.properties, 'spawnX') ?? fallback.spawnX);
  const spawnY = Number(getProp(tiled.properties, 'spawnY') ?? fallback.spawnY);

  return {
    ...fallback,
    width: tiled.width,
    height: tiled.height,
    spawnX: Number.isFinite(spawnX) ? spawnX : fallback.spawnX,
    spawnY: Number.isFinite(spawnY) ? spawnY : fallback.spawnY,
    ground,
    decor,
    collision,
    entities,
  };
}

/**
 * Attempts to load a Tiled JSON map from `public/assets/maps/<districtId>.json`.
 * Falls back transparently to the built-in procedural district map if unavailable.
 */
export async function loadDistrictMap(
  districtId: DistrictId,
  basePath = './assets/maps',
): Promise<{ map: DistrictMeta; source: 'tiled' | 'procedural' }> {
  const fallback = DISTRICTS[districtId];
  if (typeof fetch !== 'function') {
    return { map: fallback, source: 'procedural' };
  }
  try {
    const res = await fetch(`${basePath}/${districtId}.json`);
    if (!res.ok) {
      return { map: fallback, source: 'procedural' };
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      return { map: fallback, source: 'procedural' };
    }
    const json = (await res.json()) as TiledMapJson;
    return { map: parseTiledMap(json, fallback), source: 'tiled' };
  } catch {
    return { map: fallback, source: 'procedural' };
  }
}
