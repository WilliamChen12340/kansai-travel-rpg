import type { Direction } from '../types/game';

export interface AsepriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AsepriteFrameEntry {
  filename?: string;
  frame: AsepriteRect;
  rotated?: boolean;
  trimmed?: boolean;
  duration: number;
}

export interface AsepriteFrameTag {
  name: string;
  from: number;
  to: number;
  direction?: 'forward' | 'reverse' | 'pingpong';
}

/** Standard Aseprite JSON export format (supports both Hash and Array frames) */
export interface AsepriteJsonData {
  frames: Record<string, AsepriteFrameEntry> | AsepriteFrameEntry[];
  meta: {
    app?: string;
    version?: string;
    image: string;
    format?: string;
    size: { w: number; h: number };
    scale?: string;
    frameTags?: AsepriteFrameTag[];
  };
}

export interface ParsedSpriteSheet {
  image: HTMLImageElement | HTMLCanvasElement;
  frames: AsepriteFrameEntry[];
  tags: Record<string, { from: number; to: number }>;
  source: 'aseprite' | 'procedural';
}

/**
 * Parses Aseprite JSON metadata (both Array and Hash frame layouts) into indexed frames and tags.
 */
export function parseAsepriteJson(
  data: AsepriteJsonData,
): { frames: AsepriteFrameEntry[]; tags: Record<string, { from: number; to: number }> } {
  const frames: AsepriteFrameEntry[] = Array.isArray(data.frames)
    ? data.frames
    : Object.entries(data.frames).map(([filename, entry]) => ({
        ...entry,
        filename,
      }));

  const tags: Record<string, { from: number; to: number }> = {};
  if (data.meta?.frameTags) {
    for (const tag of data.meta.frameTags) {
      tags[tag.name] = { from: tag.from, to: tag.to };
    }
  }

  return { frames, tags };
}

/**
 * Resolves the source rectangle for a given facing direction and animation step.
 * Supports Aseprite tag names like `walk_down`, `down`, `idle_down`, or falls back
 * to standard 4x2 RPG sheet ordering (down, up, left, right × 2 frames).
 */
export function resolveSpriteFrame(
  sheet: ParsedSpriteSheet,
  facing: Direction,
  walkFrame: number,
  isMoving: boolean,
): AsepriteRect {
  const tagCandidates = isMoving
    ? [`walk_${facing}`, facing, `idle_${facing}`]
    : [`idle_${facing}`, `walk_${facing}`, facing];

  for (const tagName of tagCandidates) {
    const tag = sheet.tags[tagName];
    if (tag && sheet.frames[tag.from]) {
      const count = Math.max(1, tag.to - tag.from + 1);
      const offset = isMoving ? walkFrame % count : 0;
      return sheet.frames[tag.from + offset].frame;
    }
  }

  // Fallback index layout: 0-1 down, 2-3 up, 4-5 left, 6-7 right
  const dirIndex: Record<Direction, number> = {
    down: 0,
    up: 1,
    left: 2,
    right: 3,
  };
  const idx = dirIndex[facing] * 2 + (isMoving ? walkFrame % 2 : 0);
  const entry = sheet.frames[idx] ?? sheet.frames[0];
  return entry ? entry.frame : { x: 0, y: 0, w: 16, h: 16 };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load sprite image: ${url}`));
    img.src = url;
  });
}

/**
 * Attempts to load an Aseprite JSON + PNG sprite sheet from `public/assets/sprites/<id>.json`.
 * Returns null if not present so the caller can fall back to procedural GBC sprites.
 */
export async function loadAsepriteSpriteSheet(
  spriteId: string,
  basePath = './assets/sprites',
): Promise<ParsedSpriteSheet | null> {
  if (typeof fetch !== 'function' || typeof Image === 'undefined') {
    return null;
  }
  try {
    const res = await fetch(`${basePath}/${spriteId}.json`);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) return null;

    const json = (await res.json()) as AsepriteJsonData;
    const { frames, tags } = parseAsepriteJson(json);
    if (frames.length === 0) return null;

    const imgFile = json.meta?.image || `${spriteId}.png`;
    const image = await loadImage(`${basePath}/${imgFile}`);
    return {
      image,
      frames,
      tags,
      source: 'aseprite',
    };
  } catch {
    return null;
  }
}
