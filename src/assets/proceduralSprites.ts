import { PALETTE } from '../config/palette';
import type { Direction, SpriteId } from '../types/game';
import type { ParsedSpriteSheet } from './asepriteLoader';

interface CharacterColors {
  hair: string;
  skin: string;
  outfit: string;
  accent: string;
  hat?: string;
}

const CHARACTER_COLORS: Record<SpriteId, CharacterColors> = {
  player: {
    hair: '#203048',
    skin: '#f8d8b8',
    outfit: '#48a8d8', // Crystal blue jacket
    accent: '#f8f8f0',
    hat: '#d83020', // Red travel cap
  },
  station_staff: {
    hair: '#182030',
    skin: '#f8d8b8',
    outfit: '#284878',
    accent: '#f8e068',
    hat: '#183058',
  },
  shrine_maiden: {
    hair: '#181820',
    skin: '#f8e0c8',
    outfit: '#f8f8f0',
    accent: '#d83020', // Miko red hakama
  },
  maiko: {
    hair: '#181820',
    skin: '#f8f4f0',
    outfit: '#e888a8',
    accent: '#f8e068',
    hat: '#d83020',
  },
  chef: {
    hair: '#302820',
    skin: '#f8d0a8',
    outfit: '#f8f8f0',
    accent: '#204880',
    hat: '#f8f8f0',
  },
  guide: {
    hair: '#483020',
    skin: '#f8d8b8',
    outfit: '#489848',
    accent: '#f8e068',
  },
  cat: {
    hair: '#f8f8f0',
    skin: '#f8f8f0',
    outfit: '#e8a038',
    accent: '#d83020',
  },
  hotel_clerk: {
    hair: '#202030',
    skin: '#f8d8b8',
    outfit: '#583868',
    accent: '#f8e068',
  },
};

function drawHumanoidFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  colors: CharacterColors,
  facing: Direction,
  step: number,
): void {
  // Subtle shadow
  ctx.fillStyle = 'rgba(24, 24, 32, 0.25)';
  ctx.fillRect(ox + 3, oy + 14, 10, 2);

  // Legs (animated walk step)
  ctx.fillStyle = PALETTE.ink;
  const leftLegY = step === 1 ? 12 : 13;
  const rightLegY = step === 1 ? 13 : 12;
  ctx.fillRect(ox + 5, oy + leftLegY, 2, 2);
  ctx.fillRect(ox + 9, oy + rightLegY, 2, 2);

  // Body / outfit
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(ox + 3, oy + 7, 10, 6);
  ctx.fillStyle = colors.outfit;
  ctx.fillRect(ox + 4, oy + 8, 8, 5);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(ox + 6, oy + 9, 4, 3);

  // Head outline
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(ox + 3, oy + 1, 10, 7);

  // Hair / Hat
  ctx.fillStyle = colors.hat ?? colors.hair;
  ctx.fillRect(ox + 4, oy + 2, 8, 3);

  // Face
  if (facing === 'up') {
    ctx.fillStyle = colors.hair;
    ctx.fillRect(ox + 4, oy + 4, 8, 4);
  } else {
    ctx.fillStyle = colors.skin;
    ctx.fillRect(ox + 4, oy + 4, 8, 4);
    ctx.fillStyle = PALETTE.ink;
    if (facing === 'down') {
      ctx.fillRect(ox + 5, oy + 5, 1, 2);
      ctx.fillRect(ox + 10, oy + 5, 1, 2);
    } else if (facing === 'left') {
      ctx.fillRect(ox + 5, oy + 5, 1, 2);
    } else {
      ctx.fillRect(ox + 10, oy + 5, 1, 2);
    }
  }
}

function drawCatFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  step: number,
): void {
  ctx.fillStyle = 'rgba(24, 24, 32, 0.25)';
  ctx.fillRect(ox + 4, oy + 14, 8, 2);

  // Ears
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(ox + 4, oy + 4, 2, 2);
  ctx.fillRect(ox + 10, oy + 4, 2, 2);

  // Body & Head
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(ox + 4, oy + 6, 8, 7);
  ctx.fillStyle = '#e8a038';
  ctx.fillRect(ox + 4, oy + 6, 3, 3);
  ctx.fillRect(ox + 9, oy + 9, 3, 3);

  // Red collar + gold bell
  ctx.fillStyle = PALETTE.vermilionMid;
  ctx.fillRect(ox + 4, oy + 10, 8, 1);
  ctx.fillStyle = PALETTE.goldLight;
  ctx.fillRect(ox + 7, oy + 10, 2, 2);

  // Eyes
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(ox + 5, oy + 8, 1, 1);
  ctx.fillRect(ox + 10, oy + 8, 1, 1);

  // Waving paw
  ctx.fillStyle = PALETTE.white;
  ctx.fillRect(ox + 12, oy + (step === 1 ? 6 : 8), 2, 3);
}

/**
 * Generates an Aseprite-compatible 8-frame (4 directions × 2 walk frames) procedural sprite sheet.
 */
export function buildProceduralSpriteSheet(spriteId: SpriteId): ParsedSpriteSheet {
  const canvas = document.createElement('canvas');
  canvas.width = 16 * 8;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const dirs: Direction[] = ['down', 'up', 'left', 'right'];
  const colors = CHARACTER_COLORS[spriteId];

  const frames = [];
  let idx = 0;

  for (const dir of dirs) {
    for (let step = 0; step < 2; step++) {
      const ox = idx * 16;
      if (ctx) {
        if (spriteId === 'cat') {
          drawCatFrame(ctx, ox, 0, step);
        } else {
          drawHumanoidFrame(ctx, ox, 0, colors, dir, step);
        }
      }
      frames.push({
        filename: `${spriteId}_${dir}_${step}`,
        frame: { x: ox, y: 0, w: 16, h: 16 },
        duration: 220,
      });
      idx++;
    }
  }

  return {
    image: canvas,
    frames,
    tags: {
      walk_down: { from: 0, to: 1 },
      walk_up: { from: 2, to: 3 },
      walk_left: { from: 4, to: 5 },
      walk_right: { from: 6, to: 7 },
    },
    source: 'procedural',
  };
}
