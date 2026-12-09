import { describe, expect, it } from 'vitest';
import { parseAsepriteJson, resolveSpriteFrame, type AsepriteJsonData } from '../assets/asepriteLoader';
import { parseTiledMap, stripTiledFlipFlags, type TiledMapJson } from '../assets/tiledLoader';
import { DISTRICTS } from '../data/districts';

describe('Tiled JSON & Aseprite Sprite Sheet Loaders', () => {
  it('masks Tiled horizontal/vertical flip flags from raw GIDs', () => {
    const flippedHoriz = 0x80000000 | 9; // Tile 9 (TORII) flipped horizontally
    expect(stripTiledFlipFlags(flippedHoriz)).toBe(9);
  });

  it('parses standard Tiled JSON orthogonal tile layers and objectgroup entities', () => {
    const tiledSample: TiledMapJson = {
      type: 'map',
      orientation: 'orthogonal',
      width: 3,
      height: 2,
      tilewidth: 16,
      tileheight: 16,
      properties: [
        { name: 'spawnX', type: 'int', value: 1 },
        { name: 'spawnY', type: 'int', value: 1 },
      ],
      layers: [
        { id: 1, name: 'ground', type: 'tilelayer', visible: true, data: [1, 1, 1, 2, 2, 2] },
        { id: 2, name: 'decor', type: 'tilelayer', visible: true, data: [0, 9, 0, 0, 0, 0] },
        { id: 3, name: 'collision', type: 'tilelayer', visible: true, data: [1, 0, 1, 0, 0, 0] },
        {
          id: 4,
          name: 'entities',
          type: 'objectgroup',
          visible: true,
          objects: [
            {
              id: 42,
              name: '清水寺巫女',
              x: 32,
              y: 16,
              width: 16,
              height: 16,
              properties: [
                { name: 'sprite', type: 'string', value: 'shrine_maiden' },
                { name: 'facing', type: 'string', value: 'left' },
                { name: 'eventId', type: 'string', value: 'goshuin_kiyomizu' },
                { name: 'activePeriods', type: 'string', value: 'dawn, day' },
              ],
            },
          ],
        },
      ],
    };

    const parsed = parseTiledMap(tiledSample, DISTRICTS.kiyomizu_ninenzaka);
    expect(parsed.width).toBe(3);
    expect(parsed.height).toBe(2);
    expect(parsed.spawnX).toBe(1);
    expect(parsed.decor[1]).toBe(9);
    expect(parsed.collision).toEqual([1, 0, 1, 0, 0, 0]);
    expect(parsed.entities).toHaveLength(1);
    expect(parsed.entities[0]).toMatchObject({
      name: '清水寺巫女',
      sprite: 'shrine_maiden',
      x: 2,
      y: 1,
      facing: 'left',
      eventId: 'goshuin_kiyomizu',
      activePeriods: ['dawn', 'day'],
    });
  });

  it('parses Aseprite JSON Hash & Array formats and resolves directional animation frames', () => {
    const hashSheet: AsepriteJsonData = {
      frames: {
        'player 0.aseprite': { frame: { x: 0, y: 0, w: 16, h: 16 }, duration: 200 },
        'player 1.aseprite': { frame: { x: 16, y: 0, w: 16, h: 16 }, duration: 200 },
        'player 2.aseprite': { frame: { x: 32, y: 0, w: 16, h: 16 }, duration: 200 },
        'player 3.aseprite': { frame: { x: 48, y: 0, w: 16, h: 16 }, duration: 200 },
      },
      meta: {
        image: 'player.png',
        size: { w: 64, h: 16 },
        frameTags: [
          { name: 'walk_down', from: 0, to: 1 },
          { name: 'walk_up', from: 2, to: 3 },
        ],
      },
    };

    const parsed = parseAsepriteJson(hashSheet);
    expect(parsed.frames).toHaveLength(4);
    expect(parsed.tags.walk_up).toEqual({ from: 2, to: 3 });

    const mockSheet = {
      image: {} as HTMLImageElement,
      frames: parsed.frames,
      tags: parsed.tags,
      source: 'aseprite' as const,
    };

    expect(resolveSpriteFrame(mockSheet, 'up', 1, true)).toEqual({ x: 48, y: 0, w: 16, h: 16 });
    expect(resolveSpriteFrame(mockSheet, 'down', 1, false)).toEqual({ x: 0, y: 0, w: 16, h: 16 });
  });
});
