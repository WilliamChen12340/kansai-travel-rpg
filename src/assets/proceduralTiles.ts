import { PALETTE } from '../config/palette';
import { TILE } from '../types/game';

/**
 * Draws a single 16x16 GBC Crystal style procedural tile at (px, py).
 * Designed as an out-of-the-box visual tileset that maps 1:1 to Tiled GIDs.
 */
export function drawProceduralTile(
  ctx: CanvasRenderingContext2D,
  tileId: number,
  px: number,
  py: number,
  animTick: number,
  lightsOn: boolean,
): void {
  if (tileId === TILE.EMPTY) return;

  switch (tileId) {
    case TILE.STONE_PATH: {
      ctx.fillStyle = PALETTE.stoneLight;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.stoneMid;
      ctx.fillRect(px, py + 7, 16, 1);
      ctx.fillRect(px + 7, py, 1, 7);
      ctx.fillRect(px + 15, py + 8, 1, 8);
      ctx.fillRect(px, py + 15, 16, 1);
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(px + 1, py + 1, 5, 1);
      ctx.fillRect(px + 9, py + 9, 5, 1);
      break;
    }

    case TILE.GRASS: {
      ctx.fillStyle = PALETTE.grassLight;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.grassMid;
      ctx.fillRect(px + 2, py + 4, 2, 2);
      ctx.fillRect(px + 10, py + 2, 2, 2);
      ctx.fillRect(px + 6, py + 11, 2, 2);
      ctx.fillRect(px + 13, py + 12, 2, 2);
      ctx.fillStyle = PALETTE.grassDark;
      ctx.fillRect(px + 3, py + 6, 1, 1);
      ctx.fillRect(px + 11, py + 4, 1, 1);
      break;
    }

    case TILE.WATER: {
      ctx.fillStyle = PALETTE.waterMid;
      ctx.fillRect(px, py, 16, 16);
      const shift = Math.floor(animTick / 20) % 4;
      ctx.fillStyle = PALETTE.waterLight;
      ctx.fillRect(px + ((2 + shift) % 12), py + 3, 4, 1);
      ctx.fillRect(px + ((8 + shift) % 12), py + 10, 4, 1);
      ctx.fillStyle = PALETTE.waterDark;
      ctx.fillRect(px + ((5 - shift + 12) % 12), py + 7, 3, 1);
      ctx.fillRect(px + ((1 - shift + 12) % 12), py + 14, 3, 1);
      break;
    }

    case TILE.WOOD_FLOOR: {
      ctx.fillStyle = PALETTE.woodLight;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.woodMid;
      ctx.fillRect(px, py + 3, 16, 1);
      ctx.fillRect(px, py + 7, 16, 1);
      ctx.fillRect(px, py + 11, 16, 1);
      ctx.fillRect(px, py + 15, 16, 1);
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 5, py, 1, 4);
      ctx.fillRect(px + 11, py + 8, 1, 4);
      break;
    }

    case TILE.STATION_FLOOR: {
      ctx.fillStyle = '#d8e4ec';
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = '#b4c8d8';
      ctx.fillRect(px, py, 16, 1);
      ctx.fillRect(px, py, 1, 16);
      ctx.fillStyle = PALETTE.goldLight;
      ctx.fillRect(px + 2, py + 13, 12, 2);
      break;
    }

    case TILE.WALL_DARK: {
      ctx.fillStyle = PALETTE.roofMid;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.roofLight;
      ctx.fillRect(px, py, 16, 3);
      ctx.fillStyle = PALETTE.roofDark;
      ctx.fillRect(px, py + 13, 16, 3);
      ctx.fillRect(px + 7, py + 3, 2, 10);
      break;
    }

    case TILE.WALL_MACHIYA: {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.woodMid;
      for (let x = 2; x < 15; x += 3) {
        ctx.fillRect(px + x, py + 2, 1, 12);
      }
      ctx.fillStyle = lightsOn ? PALETTE.goldLight : PALETTE.bgCream;
      ctx.fillRect(px + 3, py + 4, 10, 6);
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 7, py + 4, 2, 6);
      ctx.fillRect(px + 3, py + 7, 10, 1);
      break;
    }

    case TILE.ROOF_TILE: {
      ctx.fillStyle = PALETTE.roofMid;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.roofLight;
      for (let y = 1; y < 15; y += 4) {
        ctx.fillRect(px, py + y, 16, 2);
      }
      ctx.fillStyle = PALETTE.roofDark;
      for (let x = 3; x < 16; x += 4) {
        ctx.fillRect(px + x, py, 1, 16);
      }
      break;
    }

    case TILE.TORII: {
      // Vermilion Torii gate overhead (walkable underneath!)
      ctx.fillStyle = PALETTE.vermilionDark;
      ctx.fillRect(px, py + 1, 16, 2);
      ctx.fillStyle = PALETTE.vermilionMid;
      ctx.fillRect(px + 1, py + 2, 14, 2);
      ctx.fillRect(px + 2, py + 5, 12, 2);
      ctx.fillRect(px + 2, py + 3, 2, 13);
      ctx.fillRect(px + 12, py + 3, 2, 13);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(px + 7, py + 3, 2, 3);
      ctx.fillStyle = PALETTE.vermilionLight;
      ctx.fillRect(px + 2, py + 2, 12, 1);
      break;
    }

    case TILE.TREE_SAKURA: {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 6, py + 10, 4, 6);
      ctx.fillStyle = PALETTE.sakuraDark;
      ctx.fillRect(px + 2, py + 3, 12, 9);
      ctx.fillStyle = PALETTE.sakuraMid;
      ctx.fillRect(px + 1, py + 2, 14, 8);
      ctx.fillStyle = PALETTE.sakuraLight;
      ctx.fillRect(px + 3, py + 1, 10, 5);
      ctx.fillRect(px + 4, py + 6, 3, 2);
      ctx.fillRect(px + 10, py + 5, 3, 2);
      break;
    }

    case TILE.TREE_PINE: {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 6, py + 11, 4, 5);
      ctx.fillStyle = PALETTE.grassDark;
      ctx.fillRect(px + 2, py + 7, 12, 5);
      ctx.fillRect(px + 4, py + 3, 8, 5);
      ctx.fillStyle = PALETTE.grassMid;
      ctx.fillRect(px + 3, py + 6, 10, 4);
      ctx.fillRect(px + 5, py + 2, 6, 4);
      ctx.fillStyle = PALETTE.grassLight;
      ctx.fillRect(px + 6, py + 1, 4, 2);
      break;
    }

    case TILE.LANTERN: {
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.fillRect(px + 5, py + 12, 6, 4);
      ctx.fillRect(px + 7, py + 8, 2, 4);
      ctx.fillRect(px + 4, py + 2, 8, 2);
      ctx.fillStyle = lightsOn ? PALETTE.goldLight : PALETTE.bgCream;
      ctx.fillRect(px + 5, py + 4, 6, 5);
      if (lightsOn) {
        ctx.fillStyle = 'rgba(248, 224, 104, 0.32)';
        ctx.fillRect(px + 2, py + 1, 12, 11);
      }
      break;
    }

    case TILE.SHOP_COUNTER: {
      ctx.fillStyle = PALETTE.crystalDeep;
      ctx.fillRect(px, py + 2, 16, 14);
      ctx.fillStyle = PALETTE.crystalMid;
      ctx.fillRect(px + 1, py + 3, 14, 5);
      ctx.fillStyle = PALETTE.bgCream;
      ctx.fillRect(px + 2, py + 9, 12, 5);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(px + 6, py + 4, 4, 3);
      break;
    }

    case TILE.RAIL_TRACK: {
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.woodDark;
      for (let x = 1; x < 16; x += 4) {
        ctx.fillRect(px + x, py + 2, 2, 12);
      }
      ctx.fillStyle = PALETTE.crystalLight;
      ctx.fillRect(px, py + 4, 16, 2);
      ctx.fillRect(px, py + 10, 16, 2);
      break;
    }

    case TILE.TICKET_GATE: {
      ctx.fillStyle = PALETTE.crystalDeep;
      ctx.fillRect(px + 1, py + 2, 3, 12);
      ctx.fillRect(px + 12, py + 2, 3, 12);
      ctx.fillStyle = PALETTE.crystalLight;
      ctx.fillRect(px + 2, py + 3, 1, 4);
      ctx.fillRect(px + 13, py + 3, 1, 4);
      ctx.fillStyle = '#48d878';
      ctx.fillRect(px + 4, py + 6, 8, 2);
      break;
    }

    case TILE.SIGNPOST: {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 7, py + 9, 2, 7);
      ctx.fillStyle = PALETTE.woodLight;
      ctx.fillRect(px + 2, py + 3, 12, 7);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(px + 4, py + 5, 8, 1);
      ctx.fillRect(px + 4, py + 7, 6, 1);
      break;
    }

    case TILE.CASTLE_WALL: {
      ctx.fillStyle = PALETTE.stoneMid;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.bgCream;
      ctx.fillRect(px, py, 16, 6);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(px, py + 5, 16, 1);
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.fillRect(px + 4, py + 7, 1, 9);
      ctx.fillRect(px + 11, py + 7, 1, 9);
      ctx.fillRect(px, py + 11, 16, 1);
      break;
    }

    case TILE.NEON_SIGN: {
      ctx.fillStyle = PALETTE.roofDark;
      ctx.fillRect(px + 1, py + 1, 14, 14);
      const blink = Math.floor(animTick / 25) % 2 === 0;
      ctx.fillStyle = blink ? PALETTE.neonPink : PALETTE.neonCyan;
      ctx.fillRect(px + 2, py + 2, 12, 10);
      ctx.fillStyle = PALETTE.neonYellow;
      ctx.fillRect(px + 4, py + 4, 8, 2);
      ctx.fillRect(px + 5, py + 8, 6, 2);
      if (lightsOn) {
        ctx.fillStyle = 'rgba(248, 88, 152, 0.28)';
        ctx.fillRect(px, py, 16, 16);
      }
      break;
    }

    case TILE.BRIDGE_WOOD: {
      ctx.fillStyle = PALETTE.woodMid;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.woodLight;
      for (let x = 1; x < 16; x += 4) {
        ctx.fillRect(px + x, py + 2, 3, 12);
      }
      ctx.fillStyle = PALETTE.vermilionMid;
      ctx.fillRect(px, py, 16, 2);
      ctx.fillRect(px, py + 14, 16, 2);
      break;
    }

    case TILE.HOTEL_SIGN: {
      ctx.fillStyle = PALETTE.crystalDeep;
      ctx.fillRect(px + 1, py + 1, 14, 14);
      ctx.fillStyle = PALETTE.bgCream;
      ctx.fillRect(px + 2, py + 2, 12, 12);
      // Pixel "H" for Hotel
      ctx.fillStyle = PALETTE.vermilionMid;
      ctx.fillRect(px + 4, py + 4, 2, 8);
      ctx.fillRect(px + 10, py + 4, 2, 8);
      ctx.fillRect(px + 6, py + 7, 4, 2);
      break;
    }

    case TILE.SHRINE_ALTAR: {
      ctx.fillStyle = PALETTE.woodMid;
      ctx.fillRect(px + 1, py + 4, 14, 11);
      ctx.fillStyle = PALETTE.vermilionMid;
      ctx.fillRect(px + 2, py + 2, 12, 4);
      ctx.fillStyle = PALETTE.goldLight;
      ctx.fillRect(px + 7, py + 5, 2, 4);
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 3, py + 10, 10, 3);
      break;
    }

    case TILE.TOWER_BASE: {
      ctx.fillStyle = PALETTE.roofDark;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.crystalLight;
      ctx.fillRect(px + 4, py + 1, 8, 14);
      ctx.fillStyle = PALETTE.vermilionLight;
      ctx.fillRect(px + 5, py + 3, 6, 3);
      ctx.fillStyle = PALETTE.goldLight;
      ctx.fillRect(px + 6, py + 8, 4, 4);
      break;
    }

    case TILE.BENCH: {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.fillRect(px + 2, py + 11, 2, 3);
      ctx.fillRect(px + 12, py + 11, 2, 3);
      ctx.fillStyle = PALETTE.woodLight;
      ctx.fillRect(px + 1, py + 6, 14, 5);
      ctx.fillStyle = PALETTE.woodMid;
      ctx.fillRect(px + 1, py + 8, 14, 1);
      break;
    }

    case TILE.TATAMI: {
      ctx.fillStyle = PALETTE.tatamiLight;
      ctx.fillRect(px, py, 16, 16);
      ctx.fillStyle = PALETTE.tatamiMid;
      ctx.fillRect(px, py, 16, 1);
      ctx.fillRect(px, py + 15, 16, 1);
      ctx.fillRect(px, py, 1, 16);
      ctx.fillRect(px + 15, py, 1, 16);
      break;
    }
  }
}
