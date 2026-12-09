import { resolveSpriteFrame, type ParsedSpriteSheet } from '../assets/asepriteLoader';
import { drawProceduralTile } from '../assets/proceduralTiles';
import {
  PALETTE,
  PERIOD_CONFIG,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TILE_SIZE,
} from '../config/palette';
import { GOSHUIN_LIST, GOURMET_LIST } from '../data/compendium';
import { DISTRICTS } from '../data/districts';
import { ENDINGS } from '../data/endings';
import { getEffectiveFare } from '../data/transit';
import {
  COMPANION_PRESETS,
  SEASON_LABELS,
  STYLE_LABELS,
} from './advisor';
import { formatClock } from './state';
import {
  TILE,
  type AdvisorOption,
  type CompanionType,
  type DistrictEntity,
  type DistrictMeta,
  type GameMode,
  type GameState,
  type SpriteId,
  type TransitRoute,
  type TravelSeason,
  type TravelStyle,
} from '../types/game';

export interface RenderContextData {
  mode: GameMode;
  state: GameState;
  map: DistrictMeta;
  sprites: Record<SpriteId, ParsedSpriteSheet>;
  animTick: number;
  playerPixelX: number;
  playerPixelY: number;
  playerMoving: boolean;
  walkFrame: number;
  titleCursor: number;
  hasSave: boolean;
  setupCursor: number;
  setupCompanion: CompanionType;
  setupStyle: TravelStyle;
  setupSeason: TravelSeason;
  advisorOptions: AdvisorOption[];
  advisorCursor: number;
  advisorLoading: boolean;
  advisorSource: 'gemini' | 'local';
  dialogueSpeaker: string;
  dialogueLines: string[];
  dialogueIndex: number;
  choiceItems: string[];
  choiceCursor: number;
  startMenuItems: string[];
  startMenuCursor: number;
  transitRoutes: TransitRoute[];
  transitCursor: number;
  compendiumTab: 'goshuin' | 'gourmet';
  compendiumCursor: number;
  transitionAlpha: number;
  transitionLabel: string;
  toastText: string;
  toastTimer: number;
  facingEntity: DistrictEntity | null;
}

const FONT_SM = '8px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", monospace';
const FONT_MD = '9px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", monospace';
const FONT_LG = 'bold 11px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", monospace';

export function drawRetroBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string = PALETTE.uiFill,
): void {
  // Outer dark border
  ctx.fillStyle = PALETTE.uiBorderDark;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);

  // Inner blue double border
  ctx.fillStyle = PALETTE.accentMid;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

  // Inner dark hairline
  ctx.fillStyle = PALETTE.uiBorderDark;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  // Cream interior
  ctx.fillStyle = fill;
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);

  // Corner pixel studs (classic handheld decorative corners)
  ctx.fillStyle = PALETTE.accentLight;
  ctx.fillRect(x + 2, y + 2, 2, 2);
  ctx.fillRect(x + w - 4, y + 2, 2, 2);
  ctx.fillRect(x + 2, y + h - 4, 2, 2);
  ctx.fillRect(x + w - 4, y + h - 4, 2, 2);
}

function wrapLines(text: string, maxCharsPerLine: number): string[] {
  const result: string[] = [];
  let current = '';
  for (const ch of text) {
    if (ch === '\n') {
      result.push(current);
      current = '';
      continue;
    }
    current += ch;
    if (current.length >= maxCharsPerLine) {
      result.push(current);
      current = '';
    }
  }
  if (current) result.push(current);
  return result;
}

export function renderFrame(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = 'top';

  if (data.mode === 'title') {
    renderTitleScreen(ctx, data);
    return;
  }

  if (data.mode === 'setup') {
    renderSetupScreen(ctx, data);
    return;
  }

  if (data.mode === 'ending') {
    renderEndingScreen(ctx, data);
    return;
  }

  // 1. Render Tile World + Entities
  renderWorld(ctx, data);

  // 2. Render Top HUD
  renderHud(ctx, data);

  // 3. Render Mode Overlays
  if (data.mode === 'dialogue' || data.mode === 'choice') {
    renderDialogue(ctx, data);
  }
  if (data.mode === 'choice') {
    renderChoices(ctx, data);
  }
  if (data.mode === 'start_menu') {
    renderStartMenu(ctx, data);
  }
  if (data.mode === 'transit_menu') {
    renderTransitMenu(ctx, data);
  }
  if (data.mode === 'advisor_menu') {
    renderAdvisorMenu(ctx, data);
  }
  if (data.mode === 'compendium') {
    renderCompendium(ctx, data);
  }
  if (data.mode === 'status') {
    renderStatusScreen(ctx, data);
  }

  // 4. Toast banner (e.g., save confirmation)
  if (data.toastTimer > 0 && data.toastText) {
    drawRetroBox(ctx, 28, 22, 184, 20);
    ctx.font = FONT_MD;
    ctx.fillStyle = PALETTE.uiBorderDark;
    ctx.textAlign = 'center';
    ctx.fillText(data.toastText, SCREEN_WIDTH / 2, 28);
    ctx.textAlign = 'left';
  }

  // 5. Scene transition fade
  if (data.transitionAlpha > 0) {
    ctx.fillStyle = `rgba(16, 26, 46, ${Math.min(1, data.transitionAlpha)})`;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    if (data.transitionAlpha > 0.5 && data.transitionLabel) {
      ctx.font = FONT_LG;
      ctx.fillStyle = PALETTE.accentLight;
      ctx.textAlign = 'center';
      ctx.fillText(data.transitionLabel, SCREEN_WIDTH / 2, 74);
      ctx.textAlign = 'left';
    }
  }
}

function renderTitleScreen(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  // Night-to-dawn sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
  grad.addColorStop(0, '#102848');
  grad.addColorStop(0.55, '#286898');
  grad.addColorStop(1, '#58b8d8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  // Sparkling starlight pixels
  ctx.fillStyle = PALETTE.accentLight;
  for (let i = 0; i < 14; i++) {
    const sx = (i * 37 + Math.floor(data.animTick / 8)) % SCREEN_WIDTH;
    const sy = 10 + ((i * 23) % 55);
    const size = (data.animTick + i * 7) % 30 < 15 ? 2 : 1;
    ctx.fillRect(sx, sy, size, size);
  }

  // Silhouettes: Kyoto Torii + Osaka Castle roof
  ctx.fillStyle = '#182c4a';
  ctx.fillRect(0, 108, SCREEN_WIDTH, 52);
  // Mini pixel Torii on left
  ctx.fillStyle = PALETTE.vermilionMid;
  ctx.fillRect(20, 86, 30, 3);
  ctx.fillRect(23, 91, 24, 2);
  ctx.fillRect(25, 88, 3, 22);
  ctx.fillRect(42, 88, 3, 22);
  // Mini pixel Castle on right
  ctx.fillStyle = PALETTE.bgCream;
  ctx.fillRect(190, 94, 28, 14);
  ctx.fillStyle = PALETTE.roofMid;
  ctx.fillRect(186, 91, 36, 4);
  ctx.fillRect(192, 85, 24, 4);
  ctx.fillStyle = PALETTE.goldLight;
  ctx.fillRect(202, 82, 4, 3);

  // Title banner
  drawRetroBox(ctx, 22, 16, 196, 52);
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Noto Sans TC", "PingFang TC", monospace';
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.fillText('關西旅紀行', SCREEN_WIDTH / 2, 24);
  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.vermilionMid;
  ctx.fillText('KYOTO・OSAKA 3天2夜 旅遊RPG', SCREEN_WIDTH / 2, 43);
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('京都駅・清水寺・伏見稲荷・梅田・道頓堀・大阪城', SCREEN_WIDTH / 2, 55);

  // Menu options
  const menuItems = data.hasSave ? ['繼續旅程（讀取存檔）', '新的旅程（第1天清晨）'] : ['新的旅程（第1天清晨）'];
  drawRetroBox(ctx, 48, 84, 144, menuItems.length * 18 + 14);
  ctx.textAlign = 'left';
  ctx.font = FONT_MD;
  menuItems.forEach((label, idx) => {
    const ty = 92 + idx * 18;
    ctx.fillStyle = idx === data.titleCursor ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    if (idx === data.titleCursor) {
      ctx.fillText('▶', 56, ty);
    }
    ctx.fillText(label, 68, ty);
  });

  // Press A prompt
  if (Math.floor(data.animTick / 25) % 2 === 0) {
    ctx.textAlign = 'center';
    ctx.font = FONT_SM;
    ctx.fillStyle = PALETTE.white;
    ctx.fillText('按 A / Enter 開始探索京阪', SCREEN_WIDTH / 2, 145);
    ctx.textAlign = 'left';
  }
}

function renderWorld(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const { map, state, animTick } = data;
  const periodCfg = PERIOD_CONFIG[state.period];

  const mapPixelW = map.width * TILE_SIZE;
  const mapPixelH = map.height * TILE_SIZE;
  const camX = Math.max(
    0,
    Math.min(mapPixelW - SCREEN_WIDTH, Math.round(data.playerPixelX - SCREEN_WIDTH / 2 + 8)),
  );
  const camY = Math.max(
    0,
    Math.min(mapPixelH - SCREEN_HEIGHT, Math.round(data.playerPixelY - SCREEN_HEIGHT / 2 + 8)),
  );

  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
  const endCol = Math.min(map.width - 1, Math.ceil((camX + SCREEN_WIDTH) / TILE_SIZE));
  const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
  const endRow = Math.min(map.height - 1, Math.ceil((camY + SCREEN_HEIGHT) / TILE_SIZE));

  // Ground + non-overhead Decor
  for (let y = startRow; y <= endRow; y++) {
    for (let x = startCol; x <= endCol; x++) {
      const idx = y * map.width + x;
      const sx = x * TILE_SIZE - camX;
      const sy = y * TILE_SIZE - camY;
      drawProceduralTile(ctx, map.ground[idx], sx, sy, animTick, periodCfg.lightsOn);
      const decor = map.decor[idx];
      if (decor !== TILE.EMPTY && decor !== TILE.TORII) {
        drawProceduralTile(ctx, decor, sx, sy, animTick, periodCfg.lightsOn);
      }
    }
  }

  // Collect visible entities + player and Y-sort them
  const visibleEntities = map.entities.filter(
    (e) => !e.activePeriods || e.activePeriods.includes(state.period),
  );

  const drawables: Array<{
    y: number;
    draw: () => void;
  }> = [];

  for (const ent of visibleEntities) {
    drawables.push({
      y: ent.y * TILE_SIZE,
      draw: () => {
        const sheet = data.sprites[ent.sprite];
        const frame = resolveSpriteFrame(sheet, ent.facing, Math.floor(animTick / 28) % 2, ent.sprite === 'cat');
        const sx = ent.x * TILE_SIZE - camX;
        const sy = ent.y * TILE_SIZE - camY;
        ctx.drawImage(sheet.image, frame.x, frame.y, frame.w, frame.h, sx, sy, 16, 16);

        // Highlight indicator if player is facing this entity
        if (data.facingEntity && data.facingEntity.id === ent.id && data.mode === 'explore') {
          const bob = Math.floor(animTick / 15) % 2;
          ctx.fillStyle = PALETTE.uiBorderDark;
          ctx.fillRect(sx + 4, sy - 9 - bob, 8, 8);
          ctx.fillStyle = PALETTE.goldLight;
          ctx.fillRect(sx + 5, sy - 8 - bob, 6, 6);
          ctx.fillStyle = PALETTE.vermilionMid;
          ctx.fillRect(sx + 7, sy - 7 - bob, 2, 3);
          ctx.fillRect(sx + 7, sy - 3 - bob, 2, 1);
        }
      },
    });
  }

  drawables.push({
    y: data.playerPixelY,
    draw: () => {
      const sheet = data.sprites.player;
      const frame = resolveSpriteFrame(sheet, state.player.facing, data.walkFrame, data.playerMoving);
      const sx = Math.round(data.playerPixelX - camX);
      const sy = Math.round(data.playerPixelY - camY);
      ctx.drawImage(sheet.image, frame.x, frame.y, frame.w, frame.h, sx, sy, 16, 16);
    },
  });

  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Overhead Torii gates so player walks underneath them
  for (let y = startRow; y <= endRow; y++) {
    for (let x = startCol; x <= endCol; x++) {
      const idx = y * map.width + x;
      if (map.decor[idx] === TILE.TORII) {
        drawProceduralTile(ctx, TILE.TORII, x * TILE_SIZE - camX, y * TILE_SIZE - camY, animTick, periodCfg.lightsOn);
      }
    }
  }

  // Day/Night period tint
  if (periodCfg.tintColor !== 'rgba(255, 255, 240, 0.0)') {
    ctx.fillStyle = periodCfg.tintColor;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }
}

function renderHud(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const { state, map } = data;
  const periodCfg = PERIOD_CONFIG[state.period];

  // Top bar background
  ctx.fillStyle = 'rgba(24, 32, 48, 0.9)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 18);
  ctx.fillStyle = PALETTE.accentMid;
  ctx.fillRect(0, 17, SCREEN_WIDTH, 1);

  // District label (high-contrast white)
  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(`${map.shortName}`, 4, 5);

  // Day & Period badge
  ctx.fillStyle = periodCfg.badgeBg;
  ctx.fillRect(42, 3, 66, 11);
  ctx.fillStyle = periodCfg.badgeText;
  ctx.fillText(`D${state.day} ${periodCfg.labelZh} ${formatClock(state.period, state.periodMinutesLeft)}`, 44, 5);

  // Stamina bar (retro HP style)
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('體', 112, 5);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(122, 5, 36, 7);
  ctx.fillStyle = '#384458';
  ctx.fillRect(123, 6, 34, 5);
  const ratio = state.stamina / state.maxStamina;
  const barW = Math.round(34 * ratio);
  ctx.fillStyle = ratio > 0.5 ? '#48d068' : ratio > 0.25 ? '#f0c030' : '#e83838';
  ctx.fillRect(123, 6, barW, 5);

  // Yen budget
  ctx.fillStyle = PALETTE.goldLight;
  ctx.textAlign = 'right';
  ctx.fillText(`¥${state.yen.toLocaleString()}`, SCREEN_WIDTH - 4, 5);
  ctx.textAlign = 'left';

  // Bottom subtle district Japanese annotation & controls tip when exploring
  if (data.mode === 'explore') {
    ctx.fillStyle = 'rgba(24, 32, 48, 0.78)';
    ctx.fillRect(0, SCREEN_HEIGHT - 13, SCREEN_WIDTH, 13);
    ctx.font = FONT_SM;
    ctx.fillStyle = PALETTE.bgCream;
    ctx.fillText(`${map.nameZh}（${map.nameJa}）`, 4, SCREEN_HEIGHT - 10);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.accentLight;
    ctx.fillText(data.facingEntity ? 'A:對話' : 'START:選單', SCREEN_WIDTH - 4, SCREEN_HEIGHT - 10);
    ctx.textAlign = 'left';
  }
}

function renderDialogue(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const boxY = 104;
  drawRetroBox(ctx, 4, boxY, SCREEN_WIDTH - 8, 52);

  if (data.dialogueSpeaker) {
    const tagW = Math.min(130, data.dialogueSpeaker.length * 9 + 14);
    drawRetroBox(ctx, 8, boxY - 14, tagW, 17, PALETTE.accentDeep);
    ctx.font = FONT_SM;
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(data.dialogueSpeaker, 14, boxY - 9);
  }

  const line = data.dialogueLines[data.dialogueIndex] ?? '';
  const wrapped = wrapLines(line, 23);
  ctx.font = FONT_MD;
  ctx.fillStyle = PALETTE.uiBorderDark;
  wrapped.slice(0, 3).forEach((row, i) => {
    ctx.fillText(row, 12, boxY + 9 + i * 13);
  });

  // Blinking next indicator
  if (data.mode === 'dialogue' && Math.floor(data.animTick / 18) % 2 === 0) {
    ctx.fillStyle = PALETTE.vermilionMid;
    ctx.fillText('▼', SCREEN_WIDTH - 18, boxY + 38);
  }
}

function renderChoices(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const count = data.choiceItems.length;
  const w = 112;
  const h = count * 15 + 12;
  const x = SCREEN_WIDTH - w - 6;
  const y = 100 - h;
  drawRetroBox(ctx, x, y, w, h);

  ctx.font = FONT_MD;
  data.choiceItems.forEach((label, idx) => {
    const ry = y + 7 + idx * 15;
    ctx.fillStyle = idx === data.choiceCursor ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    if (idx === data.choiceCursor) {
      ctx.fillText('▶', x + 7, ry);
    }
    ctx.fillText(label, x + 17, ry);
  });
}

function renderStartMenu(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const w = 100;
  const h = data.startMenuItems.length * 14 + 12;
  const x = SCREEN_WIDTH - w - 4;
  const y = 20;
  drawRetroBox(ctx, x, y, w, h);

  ctx.font = FONT_MD;
  data.startMenuItems.forEach((item, idx) => {
    const ry = y + 7 + idx * 14;
    ctx.fillStyle = idx === data.startMenuCursor ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    if (idx === data.startMenuCursor) {
      ctx.fillText('▶', x + 7, ry);
    }
    ctx.fillText(item, x + 17, ry);
  });
}

function renderTransitMenu(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  drawRetroBox(ctx, 6, 20, SCREEN_WIDTH - 12, 134);
  const curDistrict = DISTRICTS[data.state.districtId];

  ctx.font = FONT_MD;
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.fillText(`電車・巴士轉乘（出發：${curDistrict.shortName}）`, 14, 27);

  ctx.font = FONT_SM;
  ctx.fillStyle = data.state.hasKansaiPass ? '#287838' : PALETTE.uiBorderMid;
  ctx.fillText(
    data.state.hasKansaiPass ? '★ 已啟用關西周遊券' : '一般票價（車站窗口可購周遊券）',
    14,
    39,
  );

  const routes = data.transitRoutes;
  routes.slice(0, 4).forEach((route, idx) => {
    const ry = 53 + idx * 20;
    const selected = idx === data.transitCursor;
    const dest = DISTRICTS[route.to];
    const fare = getEffectiveFare(route, data.state.hasKansaiPass);

    if (selected) {
      ctx.fillStyle = '#dff2fb';
      ctx.fillRect(11, ry - 2, SCREEN_WIDTH - 22, 18);
    }

    ctx.font = FONT_SM;
    ctx.fillStyle = selected ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    ctx.fillText(selected ? '▶' : ' ', 13, ry);
    ctx.fillText(`${route.lineNameZh} → ${dest.shortName}`, 22, ry);

    ctx.fillStyle = PALETTE.uiBorderMid;
    const fareStr = fare === 0 ? '免費' : `¥${fare}`;
    ctx.fillText(`${fareStr}・${route.durationMinutes}分・體-${route.staminaCost}（${dest.nameJa}）`, 22, ry + 9);
  });

  // Footer
  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('A:搭車  B:取消', 14, 140);
}

function renderCompendium(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  drawRetroBox(ctx, 6, 20, SCREEN_WIDTH - 12, 134);

  const isGoshuin = data.compendiumTab === 'goshuin';
  const items = isGoshuin ? GOSHUIN_LIST : GOURMET_LIST;
  const collectedIds = isGoshuin ? data.state.goshuinIds : data.state.gourmetIds;

  // Tabs
  ctx.font = FONT_MD;
  ctx.fillStyle = isGoshuin ? PALETTE.vermilionMid : PALETTE.uiBorderMid;
  ctx.fillText(`[御朱印 ${data.state.goshuinIds.length}/${GOSHUIN_LIST.length}]`, 14, 26);
  ctx.fillStyle = !isGoshuin ? PALETTE.vermilionMid : PALETTE.uiBorderMid;
  ctx.fillText(`[美食 ${data.state.gourmetIds.length}/${GOURMET_LIST.length}]`, 104, 26);

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('◀▶切換', 194, 27);

  // List (scrolling window of 4 items)
  const startIdx = Math.max(0, Math.min(items.length - 4, data.compendiumCursor - 1));
  const slice = items.slice(startIdx, startIdx + 4);

  slice.forEach((item, i) => {
    const actualIdx = startIdx + i;
    const selected = actualIdx === data.compendiumCursor;
    const owned = collectedIds.includes(item.id);
    const ry = 42 + i * 16;

    if (selected) {
      ctx.fillStyle = '#dff2fb';
      ctx.fillRect(11, ry - 2, SCREEN_WIDTH - 22, 14);
    }

    ctx.font = FONT_SM;
    ctx.fillStyle = selected ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    ctx.fillText(selected ? '▶' : ' ', 13, ry);
    ctx.fillStyle = owned ? PALETTE.uiBorderDark : '#8894a0';
    ctx.fillText(owned ? `★ ${item.nameZh}` : `？ 尚未收集（${DISTRICTS[item.districtId].shortName}）`, 22, ry);
  });

  // Detail pane for selected entry
  ctx.fillStyle = PALETTE.uiShadow;
  ctx.fillRect(12, 108, SCREEN_WIDTH - 24, 1);

  const activeItem = items[data.compendiumCursor];
  if (activeItem) {
    const owned = collectedIds.includes(activeItem.id);
    ctx.font = FONT_SM;
    if (owned) {
      ctx.fillStyle = PALETTE.accentDeep;
      ctx.fillText(`${activeItem.nameJa}`, 14, 113);
      ctx.fillStyle = PALETTE.uiBorderDark;
      const desc = wrapLines(activeItem.description, 25);
      desc.slice(0, 2).forEach((line, idx) => ctx.fillText(line, 14, 124 + idx * 10));
    } else {
      ctx.fillStyle = PALETTE.uiBorderMid;
      ctx.fillText(`線索：前往 ${DISTRICTS[activeItem.districtId].nameZh} 探索吧！`, 14, 118);
      ctx.fillText(`開放：${activeItem.periods.map((p) => PERIOD_CONFIG[p].labelZh).join('・')}`, 14, 130);
    }
  }
}

function renderStatusScreen(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const { state } = data;
  drawRetroBox(ctx, 10, 22, SCREEN_WIDTH - 20, 130);

  ctx.font = FONT_LG;
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.fillText('旅人護照・行程紀錄', 20, 30);

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderDark;
  const rows = [
    `日程：第 ${state.day} 天 / 3天2夜（${PERIOD_CONFIG[state.period].labelZh}）`,
    `體力：${state.stamina} / ${state.maxStamina}   預算：¥${state.yen.toLocaleString()}`,
    `周遊券：${state.hasKansaiPass ? '持有（關西周遊券）' : '未購買'}`,
    `走訪地區：${state.visitedDistricts.length} / 6 區`,
    `御朱印：${state.goshuinIds.length} / ${GOSHUIN_LIST.length}   美食：${state.gourmetIds.length} / ${GOURMET_LIST.length}`,
    `搭乘交通：${state.transitCount} 次   總花費：¥${state.totalSpentYen.toLocaleString()}`,
  ];

  rows.forEach((r, i) => {
    ctx.fillText(r, 20, 48 + i * 14);
  });

  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('按 B 返回探索', 20, 137);
}

function renderEndingScreen(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  const endingId = data.state.endingId ?? 'relaxed_stroller';
  const ending = ENDINGS[endingId];

  ctx.fillStyle = '#12223a';
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  drawRetroBox(ctx, 8, 8, SCREEN_WIDTH - 16, SCREEN_HEIGHT - 16);

  ctx.textAlign = 'center';
  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('✦ 關西旅紀行 — 3天2夜結算 ✦', SCREEN_WIDTH / 2, 16);

  // Badge
  ctx.fillStyle = ending.badgeColor;
  ctx.fillRect(46, 28, 148, 22);
  ctx.font = FONT_LG;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(ending.titleZh, SCREEN_WIDTH / 2, 33);

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.fillText(`${ending.titleJa} ・ ${ending.rank}`, SCREEN_WIDTH / 2, 54);

  // Stats
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.uiBorderDark;
  ctx.fillText(
    `地區:${data.state.visitedDistricts.length}/6  御朱印:${data.state.goshuinIds.length}/${GOSHUIN_LIST.length}  美食:${data.state.gourmetIds.length}/${GOURMET_LIST.length}`,
    18,
    70,
  );
  ctx.fillText(
    `剩餘預算: ¥${data.state.yen.toLocaleString()}   交通搭乘: ${data.state.transitCount} 次`,
    18,
    82,
  );

  // Epilogue
  ctx.fillStyle = PALETTE.uiBorderMid;
  let py = 98;
  for (const para of ending.summary) {
    const lines = wrapLines(para, 24);
    for (const line of lines) {
      ctx.fillText(line, 18, py);
      py += 11;
    }
  }

  if (Math.floor(data.animTick / 25) % 2 === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.vermilionMid;
    ctx.fillText('A:新旅程  START/下方鈕:匯出行程表', SCREEN_WIDTH / 2, 140);
    ctx.textAlign = 'left';
  }
}

function renderSetupScreen(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  ctx.fillStyle = '#142640';
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  drawRetroBox(ctx, 8, 6, SCREEN_WIDTH - 16, SCREEN_HEIGHT - 12);

  ctx.textAlign = 'center';
  ctx.font = FONT_LG;
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.fillText('旅人建角・行程預演設定', SCREEN_WIDTH / 2, 13);
  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('▲▼選擇項目  ◀▶切換條件', SCREEN_WIDTH / 2, 27);
  ctx.textAlign = 'left';

  const preset = COMPANION_PRESETS[data.setupCompanion];
  const rows = [
    { label: '同行對象', value: `◀ ${preset.labelZh} ▶` },
    { label: '旅遊風格', value: `◀ ${STYLE_LABELS[data.setupStyle]} ▶` },
    { label: '出發季節', value: `◀ ${SEASON_LABELS[data.setupSeason]} ▶` },
    { label: '開始預演', value: '★ 出發前往京都車站！' },
  ];

  rows.forEach((row, idx) => {
    const ry = 41 + idx * 17;
    const selected = idx === data.setupCursor;
    if (selected) {
      ctx.fillStyle = '#dff2fb';
      ctx.fillRect(14, ry - 2, SCREEN_WIDTH - 28, 15);
    }
    ctx.font = FONT_MD;
    ctx.fillStyle = selected ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    ctx.fillText(selected ? '▶' : ' ', 16, ry);
    ctx.fillText(row.label, 26, ry);
    ctx.fillStyle = idx === 3 ? '#287838' : PALETTE.accentDeep;
    ctx.fillText(row.value, 82, ry);
  });

  // Live stat preview box
  ctx.fillStyle = PALETTE.uiShadow;
  ctx.fillRect(14, 111, SCREEN_WIDTH - 28, 1);

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderDark;
  ctx.fillText(
    `初始體力上限: ${preset.maxStamina}   初始預算: ¥${preset.initialYen.toLocaleString()}`,
    16,
    116,
  );
  ctx.fillStyle = PALETTE.uiBorderMid;
  const tipLines = wrapLines(preset.tip, 25);
  tipLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, 16, 128 + i * 10);
  });
}

function renderAdvisorMenu(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
  drawRetroBox(ctx, 6, 20, SCREEN_WIDTH - 12, 134);
  const preset = COMPANION_PRESETS[data.state.profile.companion];

  ctx.font = FONT_MD;
  ctx.fillStyle = data.advisorSource === 'gemini' ? '#1870a8' : PALETTE.accentDeep;
  const headerText = data.advisorLoading
    ? '✦ Gemini AI 分析中...'
    : data.advisorSource === 'gemini'
      ? '✦ Gemini AI 動態建議'
      : '⚙ AI 導遊建議（本地模式）';
  ctx.fillText(headerText, 14, 26);

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText(
    `${preset.labelZh}｜${STYLE_LABELS[data.state.profile.style]}｜體 ${data.state.stamina}/${data.state.maxStamina}`,
    14,
    38,
  );

  if (data.advisorLoading) {
    const dots = '.'.repeat((Math.floor(data.animTick / 15) % 3) + 1);
    ctx.font = FONT_MD;
    ctx.fillStyle = PALETTE.accentDeep;
    ctx.fillText(`正在連線 Gemini 規劃選項${dots}`, 20, 74);
    ctx.font = FONT_SM;
    ctx.fillStyle = PALETTE.uiBorderMid;
    ctx.fillText('依據你的體力、預算與目前時段計算中', 20, 92);
    ctx.fillText('B:返回', 14, 141);
    return;
  }

  data.advisorOptions.forEach((opt, idx) => {
    const ry = 51 + idx * 17;
    const selected = idx === data.advisorCursor;
    if (selected) {
      ctx.fillStyle = '#dff2fb';
      ctx.fillRect(11, ry - 2, SCREEN_WIDTH - 22, 15);
    }
    ctx.font = FONT_SM;
    ctx.fillStyle = selected ? PALETTE.vermilionMid : PALETTE.uiBorderDark;
    ctx.fillText(selected ? '▶' : ' ', 13, ry);
    ctx.fillStyle = opt.tag === '警告' ? PALETTE.vermilionMid : PALETTE.accentDeep;
    ctx.fillText(`[${opt.tag}]`, 22, ry);
    ctx.fillStyle = PALETTE.uiBorderDark;
    ctx.fillText(opt.label, 52, ry);
  });

  // Reason box for highlighted recommendation
  ctx.fillStyle = PALETTE.uiShadow;
  ctx.fillRect(12, 105, SCREEN_WIDTH - 24, 1);

  const activeOpt = data.advisorOptions[data.advisorCursor];
  if (activeOpt) {
    ctx.font = FONT_SM;
    ctx.fillStyle = PALETTE.uiBorderDark;
    const wrapped = wrapLines(activeOpt.reason, 25);
    wrapped.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, 14, 110 + i * 10);
    });
  }

  ctx.font = FONT_SM;
  ctx.fillStyle = PALETTE.uiBorderMid;
  ctx.fillText('A:執行建議  B:返回', 14, 141);
}

