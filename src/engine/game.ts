import { loadAsepriteSpriteSheet, type ParsedSpriteSheet } from '../assets/asepriteLoader';
import { buildProceduralSpriteSheet } from '../assets/proceduralSprites';
import { loadDistrictMap } from '../assets/tiledLoader';
import { PERIOD_CONFIG, TILE_SIZE } from '../config/palette';
import { getGoshuinById, getGourmetById } from '../data/compendium';
import { DISTRICTS } from '../data/districts';
import { evaluateEnding } from '../data/endings';
import { getRoutesFromDistrict, KANSAI_PASS_PRICE } from '../data/transit';
import { GbcAudio } from './audio';
import { InputManager } from './input';
import { renderFrame } from './renderer';
import { hasSavedGame, loadGame, saveGame } from './save';
import {
  advanceTime,
  applyStaminaAndCheckExhaustion,
  buyKansaiPass,
  collectGoshuin,
  createInitialState,
  HOTEL_REST_YEN,
  MAX_DAYS,
  restAtHotel,
  tasteGourmet,
  travelByRoute,
} from './state';
import {
  buildTravelerProfile,
  COMPANION_ORDER,
  COMPANION_PRESETS,
  generateContextualRecommendations,
  SEASON_ORDER,
  STYLE_ORDER,
} from './advisor';
import {
  fetchSmartRecommendations,
  isGeminiConfigured,
  loadGeminiConfig,
} from './geminiAdvisor';
import { formatItineraryMarkdown } from './itineraryExport';
import type {
  AdvisorOption,
  CompanionType,
  DialogueChoice,
  Direction,
  DistrictEntity,
  DistrictId,
  DistrictMeta,
  GameMode,
  GameState,
  SpriteId,
  TransitRoute,
  TravelSeason,
  TravelStyle,
} from '../types/game';

const ALL_SPRITE_IDS: SpriteId[] = [
  'player',
  'station_staff',
  'shrine_maiden',
  'maiko',
  'chef',
  'guide',
  'cat',
  'hotel_clerk',
];

const START_MENU_ITEMS = [
  'AI 導遊建議',
  '交通轉乘',
  '御朱印圖鑑',
  '美食圖鑑',
  '匯出行程表',
  '記錄旅程',
  '結束行程',
];

export class KansaiTravelGame {
  private ctx: CanvasRenderingContext2D;
  private input: InputManager;
  public audio: GbcAudio;

  private mode: GameMode = 'title';
  private state: GameState = createInitialState();
  private loadedMaps: Partial<Record<DistrictId, DistrictMeta>> = {};
  private sprites: Record<SpriteId, ParsedSpriteSheet>;

  // Smooth tile movement state
  private playerPixelX: number;
  private playerPixelY: number;
  private moveFromX = 0;
  private moveFromY = 0;
  private moveToX = 0;
  private moveToY = 0;
  private moveProgress = 0;
  private isMoving = false;
  private walkFrame = 0;
  private animTick = 0;

  // UI cursors & overlays
  private titleCursor = 0;
  private hasSave = false;
  private setupCursor = 0;
  private setupCompanionIdx = 0;
  private setupStyleIdx = 0;
  private setupSeasonIdx = 0;
  private advisorOptions: AdvisorOption[] = [];
  private advisorCursor = 0;
  private advisorLoading = false;
  private advisorSource: 'gemini' | 'local' = 'local';
  private advisorReqSeq = 0;
  private onExportItinerary: ((markdown: string) => void) | null = null;
  private dialogueSpeaker = '';
  private dialogueLines: string[] = [];
  private dialogueIndex = 0;
  private onDialogueComplete: (() => void) | null = null;
  private choices: DialogueChoice[] = [];
  private choiceCursor = 0;
  private startMenuCursor = 0;
  private transitRoutes: TransitRoute[] = [];
  private transitCursor = 0;
  private compendiumTab: 'goshuin' | 'gourmet' = 'goshuin';
  private compendiumCursor = 0;

  // Transition & Toast
  private transitionAlpha = 0;
  private transitionDir: 'in' | 'out' | 'none' = 'none';
  private transitionLabel = '';
  private onTransitionMid: (() => void) | null = null;
  private toastText = '';
  private toastTimer = 0;

  private rafId = 0;

  constructor(canvas: HTMLCanvasElement, onExportItinerary?: (markdown: string) => void) {
    this.onExportItinerary = onExportItinerary ?? null;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.input = new InputManager();
    this.audio = new GbcAudio();

    // Initialize procedural GBC sprites immediately for zero-latency boot
    const spriteMap = {} as Record<SpriteId, ParsedSpriteSheet>;
    for (const id of ALL_SPRITE_IDS) {
      spriteMap[id] = buildProceduralSpriteSheet(id);
    }
    this.sprites = spriteMap;

    this.hasSave = hasSavedGame();
    this.playerPixelX = this.state.player.x * TILE_SIZE;
    this.playerPixelY = this.state.player.y * TILE_SIZE;

    // Attempt seamless background upgrades to Tiled JSON / Aseprite PNG+JSON if present
    void this.preloadExternalAssets();
  }

  private async preloadExternalAssets(): Promise<void> {
    await Promise.all([
      ...ALL_SPRITE_IDS.map(async (id) => {
        const external = await loadAsepriteSpriteSheet(id);
        if (external) {
          this.sprites[id] = external;
        }
      }),
      this.ensureMapLoaded(this.state.districtId),
    ]);
  }

  private async ensureMapLoaded(districtId: DistrictId): Promise<void> {
    if (this.loadedMaps[districtId]) return;
    const { map } = await loadDistrictMap(districtId);
    this.loadedMaps[districtId] = map;
  }

  private getCurrentMap(): DistrictMeta {
    return this.loadedMaps[this.state.districtId] ?? DISTRICTS[this.state.districtId];
  }

  public start(): void {
    const loop = () => {
      this.update();
      this.render();
      this.input.clearFrame();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 110;
  }

  private openDialogue(speaker: string, lines: string[], onComplete?: () => void): void {
    this.mode = 'dialogue';
    this.dialogueSpeaker = speaker;
    this.dialogueLines = lines;
    this.dialogueIndex = 0;
    this.onDialogueComplete = onComplete ?? null;
  }

  private openChoice(speaker: string, prompt: string, choices: DialogueChoice[]): void {
    this.mode = 'choice';
    this.dialogueSpeaker = speaker;
    this.dialogueLines = [prompt];
    this.dialogueIndex = 0;
    this.choices = choices;
    this.choiceCursor = 0;
  }

  private startTransition(label: string, onMid: () => void): void {
    this.mode = 'transition';
    this.transitionAlpha = 0.05;
    this.transitionDir = 'out';
    this.transitionLabel = label;
    this.onTransitionMid = onMid;
  }

  private syncPlayerPixels(): void {
    this.playerPixelX = this.state.player.x * TILE_SIZE;
    this.playerPixelY = this.state.player.y * TILE_SIZE;
    this.isMoving = false;
    this.moveProgress = 0;
  }

  private enterEnding(): void {
    if (!this.state.endingId) {
      const ending = evaluateEnding(this.state);
      this.state = { ...this.state, endingId: ending.id };
    }
    this.audio.endingFanfare();
    this.mode = 'ending';
  }

  private update(): void {
    this.animTick++;
    if (this.toastTimer > 0) this.toastTimer--;

    if (this.transitionDir !== 'none') {
      this.updateTransition();
      if (this.mode === 'transition') return;
    }

    switch (this.mode) {
      case 'title':
        this.updateTitle();
        break;
      case 'setup':
        this.updateSetup();
        break;
      case 'explore':
        this.updateExplore();
        break;
      case 'dialogue':
        this.updateDialogue();
        break;
      case 'choice':
        this.updateChoice();
        break;
      case 'start_menu':
        this.updateStartMenu();
        break;
      case 'transit_menu':
        this.updateTransitMenu();
        break;
      case 'advisor_menu':
        this.updateAdvisorMenu();
        break;
      case 'compendium':
        this.updateCompendium();
        break;
      case 'status':
        if (this.input.consumePress('b') || this.input.consumePress('a') || this.input.consumePress('start')) {
          this.audio.cancel();
          this.mode = 'explore';
        }
        break;
      case 'ending':
        if (this.input.consumePress('start')) {
          this.audio.confirm();
          this.triggerExportItinerary();
        } else if (this.input.consumePress('a')) {
          this.audio.confirm();
          this.state = createInitialState();
          this.syncPlayerPixels();
          this.hasSave = hasSavedGame();
          this.titleCursor = 0;
          this.mode = 'title';
        }
        break;
    }
  }

  public openAdvisor(): void {
    if (this.mode === 'title' || this.mode === 'setup' || this.mode === 'ending' || this.mode === 'transition') {
      return;
    }
    this.audio.confirm();
    this.advisorCursor = 0;
    this.mode = 'advisor_menu';

    const cfg = loadGeminiConfig();
    if (!isGeminiConfigured(cfg)) {
      this.advisorLoading = false;
      this.advisorSource = 'local';
      this.advisorOptions = generateContextualRecommendations(this.state);
      return;
    }

    const reqId = ++this.advisorReqSeq;
    this.advisorLoading = true;
    this.advisorSource = 'gemini';
    this.advisorOptions = [];

    void fetchSmartRecommendations(this.state, cfg).then((res) => {
      if (reqId !== this.advisorReqSeq) return;
      this.advisorLoading = false;
      this.advisorOptions = res.options;
      this.advisorSource = res.source;
      this.advisorCursor = 0;
      if (res.source === 'gemini') {
        this.audio.blip();
      } else if (res.errorMessage) {
        this.showToast(`Gemini 連線失敗(${res.errorMessage})，已切換本地模式`);
      }
    });
  }

  public getItineraryMarkdown(): string {
    return formatItineraryMarkdown(this.state);
  }

  public triggerExportItinerary(): void {
    const md = this.getItineraryMarkdown();
    if (this.onExportItinerary) {
      this.onExportItinerary(md);
    } else {
      this.showToast('行程表已產生！');
    }
  }

  private updateTransition(): void {
    if (this.transitionDir === 'out') {
      this.transitionAlpha += 0.08;
      if (this.transitionAlpha >= 1) {
        this.transitionAlpha = 1;
        this.transitionDir = 'in';
        const cb = this.onTransitionMid;
        this.onTransitionMid = null;
        cb?.();
      }
    } else if (this.transitionDir === 'in') {
      this.transitionAlpha -= 0.08;
      if (this.transitionAlpha <= 0) {
        this.transitionAlpha = 0;
        this.transitionDir = 'none';
        if (this.mode === 'transition') {
          this.mode = 'explore';
        }
      }
    }
  }

  private updateTitle(): void {
    const count = this.hasSave ? 2 : 1;
    if (this.input.consumePress('up') || this.input.consumePress('down')) {
      if (count > 1) {
        this.titleCursor = (this.titleCursor + 1) % count;
        this.audio.blip();
      }
    }
    if (this.input.consumePress('a') || this.input.consumePress('start')) {
      this.audio.confirm();
      if (this.hasSave && this.titleCursor === 0) {
        const loaded = loadGame();
        if (loaded) {
          this.state = loaded;
          void this.ensureMapLoaded(this.state.districtId);
          this.syncPlayerPixels();
          this.mode = 'explore';
          this.showToast('已讀取關西旅程存檔！');
          return;
        }
      }
      // Open Traveler Setup screen before launching new journey
      this.setupCursor = 0;
      this.mode = 'setup';
    }
  }

  private updateSetup(): void {
    if (this.input.consumePress('up')) {
      this.setupCursor = (this.setupCursor - 1 + 4) % 4;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.setupCursor = (this.setupCursor + 1) % 4;
      this.audio.blip();
    } else if (this.input.consumePress('left')) {
      this.cycleSetupRow(-1);
    } else if (this.input.consumePress('right')) {
      this.cycleSetupRow(1);
    } else if (this.input.consumePress('b')) {
      this.audio.cancel();
      this.mode = 'title';
    } else if (this.input.consumePress('a') || this.input.consumePress('start')) {
      if (this.setupCursor < 3) {
        this.cycleSetupRow(1);
        return;
      }
      this.audio.confirm();
      const companion: CompanionType = COMPANION_ORDER[this.setupCompanionIdx];
      const style: TravelStyle = STYLE_ORDER[this.setupStyleIdx];
      const season: TravelSeason = SEASON_ORDER[this.setupSeasonIdx];
      const profile = buildTravelerProfile(companion, style, season);
      const preset = COMPANION_PRESETS[companion];

      this.state = createInitialState(profile);
      void this.ensureMapLoaded(this.state.districtId);
      this.syncPlayerPixels();
      this.openDialogue('AI 旅遊導遊', [
        `歡迎「${preset.labelZh}」抵達京都車站！已為你配置體力上限 ${preset.maxStamina} 與預算 ¥${preset.initialYen.toLocaleString()}。`,
        '隨時點下方「🧭 AI 導遊」或按 START，即可依當下體力與時段獲得動態推薦選項！',
        '走完的每個景點與電車都會自動紀錄，隨時可點「📋 匯出行程表」產生真實京阪行程！',
      ]);
    }
  }

  private cycleSetupRow(delta: number): void {
    if (this.setupCursor === 0) {
      this.setupCompanionIdx = (this.setupCompanionIdx + delta + COMPANION_ORDER.length) % COMPANION_ORDER.length;
      this.audio.blip();
    } else if (this.setupCursor === 1) {
      this.setupStyleIdx = (this.setupStyleIdx + delta + STYLE_ORDER.length) % STYLE_ORDER.length;
      this.audio.blip();
    } else if (this.setupCursor === 2) {
      this.setupSeasonIdx = (this.setupSeasonIdx + delta + SEASON_ORDER.length) % SEASON_ORDER.length;
      this.audio.blip();
    }
  }

  private getFacingEntity(): DistrictEntity | null {
    const map = this.getCurrentMap();
    const { x, y, facing } = this.state.player;
    const dx = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    const dy = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;
    const tx = x + dx;
    const ty = y + dy;

    return (
      map.entities.find(
        (e) =>
          e.x === tx &&
          e.y === ty &&
          (!e.activePeriods || e.activePeriods.includes(this.state.period)),
      ) ?? null
    );
  }

  private updateExplore(): void {
    if (this.isMoving) {
      this.moveProgress += 0.16;
      if (this.moveProgress >= 1) {
        this.isMoving = false;
        this.moveProgress = 0;
        this.state = {
          ...this.state,
          player: { ...this.state.player, x: this.moveToX, y: this.moveToY },
          stepsTaken: this.state.stepsTaken + 1,
        };
        this.playerPixelX = this.moveToX * TILE_SIZE;
        this.playerPixelY = this.moveToY * TILE_SIZE;
      } else {
        this.playerPixelX = (this.moveFromX + (this.moveToX - this.moveFromX) * this.moveProgress) * TILE_SIZE;
        this.playerPixelY = (this.moveFromY + (this.moveToY - this.moveFromY) * this.moveProgress) * TILE_SIZE;
        this.walkFrame = this.moveProgress > 0.5 ? 1 : 0;
      }
      return;
    }

    if (this.input.consumePress('start')) {
      this.audio.confirm();
      this.startMenuCursor = 0;
      this.mode = 'start_menu';
      return;
    }

    if (this.input.consumePress('a')) {
      const entity = this.getFacingEntity();
      if (entity) {
        this.audio.confirm();
        this.triggerEntityEvent(entity);
        return;
      }
    }

    // Check held directional movement
    let dir: Direction | null = null;
    if (this.input.isHeld('up')) dir = 'up';
    else if (this.input.isHeld('down')) dir = 'down';
    else if (this.input.isHeld('left')) dir = 'left';
    else if (this.input.isHeld('right')) dir = 'right';

    if (dir) {
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const nx = this.state.player.x + dx;
      const ny = this.state.player.y + dy;
      this.state = { ...this.state, player: { ...this.state.player, facing: dir } };

      if (this.canWalkTo(nx, ny)) {
        this.moveFromX = this.state.player.x;
        this.moveFromY = this.state.player.y;
        this.moveToX = nx;
        this.moveToY = ny;
        this.moveProgress = 0;
        this.isMoving = true;
      }
    }
  }

  private canWalkTo(tx: number, ty: number): boolean {
    const map = this.getCurrentMap();
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
    if (map.collision[ty * map.width + tx] === 1) return false;

    const blockedByEntity = map.entities.some(
      (e) =>
        e.x === tx &&
        e.y === ty &&
        (!e.activePeriods || e.activePeriods.includes(this.state.period)),
    );
    return !blockedByEntity;
  }

  private updateDialogue(): void {
    if (this.input.consumePress('a') || this.input.consumePress('b')) {
      this.audio.blip();
      if (this.dialogueIndex < this.dialogueLines.length - 1) {
        this.dialogueIndex++;
      } else {
        const cb = this.onDialogueComplete;
        this.onDialogueComplete = null;
        this.mode = 'explore';
        cb?.();
      }
    }
  }

  private updateChoice(): void {
    if (this.input.consumePress('up')) {
      this.choiceCursor = (this.choiceCursor - 1 + this.choices.length) % this.choices.length;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.choiceCursor = (this.choiceCursor + 1) % this.choices.length;
      this.audio.blip();
    } else if (this.input.consumePress('b')) {
      this.audio.cancel();
      this.mode = 'explore';
    } else if (this.input.consumePress('a')) {
      this.audio.confirm();
      const chosen = this.choices[this.choiceCursor];
      this.mode = 'explore';
      chosen?.action();
    }
  }

  private updateStartMenu(): void {
    if (this.input.consumePress('up')) {
      this.startMenuCursor = (this.startMenuCursor - 1 + START_MENU_ITEMS.length) % START_MENU_ITEMS.length;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.startMenuCursor = (this.startMenuCursor + 1) % START_MENU_ITEMS.length;
      this.audio.blip();
    } else if (this.input.consumePress('b') || this.input.consumePress('start')) {
      this.audio.cancel();
      this.mode = 'explore';
    } else if (this.input.consumePress('a')) {
      this.audio.confirm();
      const item = START_MENU_ITEMS[this.startMenuCursor];
      if (item === 'AI 導遊建議') {
        this.openAdvisor();
      } else if (item === '交通轉乘') {
        this.openTransitMenu();
      } else if (item === '御朱印圖鑑') {
        this.compendiumTab = 'goshuin';
        this.compendiumCursor = 0;
        this.mode = 'compendium';
      } else if (item === '美食圖鑑') {
        this.compendiumTab = 'gourmet';
        this.compendiumCursor = 0;
        this.mode = 'compendium';
      } else if (item === '匯出行程表') {
        this.mode = 'explore';
        this.triggerExportItinerary();
      } else if (item === '記錄旅程') {
        const ok = saveGame(this.state);
        this.hasSave = ok || this.hasSave;
        this.mode = 'explore';
        this.showToast(ok ? '已成功儲存至本機存檔！' : '儲存失敗，請檢查瀏覽器權限');
      } else if (item === '結束行程') {
        this.openChoice('關西機場快線', '確定要提前結束 3 天 2 夜旅程並進行結算嗎？', [
          {
            label: '是的，前往結算',
            action: () => this.enterEnding(),
          },
          {
            label: '繼續探索京阪',
            action: () => {
              this.mode = 'explore';
            },
          },
        ]);
      }
    }
  }

  private updateAdvisorMenu(): void {
    if (this.input.consumePress('b') || this.input.consumePress('start')) {
      this.audio.cancel();
      this.advisorReqSeq++;
      this.advisorLoading = false;
      this.mode = 'explore';
      return;
    }
    if (this.advisorLoading) return;

    const opts = this.advisorOptions;
    if (opts.length === 0) {
      this.mode = 'explore';
      return;
    }
    if (this.input.consumePress('up')) {
      this.advisorCursor = (this.advisorCursor - 1 + opts.length) % opts.length;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.advisorCursor = (this.advisorCursor + 1) % opts.length;
      this.audio.blip();
    } else if (this.input.consumePress('a')) {
      this.audio.confirm();
      const chosen = opts[this.advisorCursor];
      if (chosen.actionType === 'open_transit') {
        this.openTransitMenu();
        if (chosen.targetDistrictId) {
          const matchIdx = this.transitRoutes.findIndex((r) => r.to === chosen.targetDistrictId);
          if (matchIdx >= 0) this.transitCursor = matchIdx;
        }
      } else {
        this.openDialogue('AI 旅遊導遊', [chosen.label, chosen.reason]);
      }
    }
  }

  private openTransitMenu(): void {
    this.transitRoutes = getRoutesFromDistrict(this.state.districtId);
    this.transitCursor = 0;
    this.mode = 'transit_menu';
  }

  private updateTransitMenu(): void {
    const routes = this.transitRoutes;
    if (routes.length === 0) {
      this.mode = 'explore';
      return;
    }
    if (this.input.consumePress('up')) {
      this.transitCursor = (this.transitCursor - 1 + routes.length) % routes.length;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.transitCursor = (this.transitCursor + 1) % routes.length;
      this.audio.blip();
    } else if (this.input.consumePress('b')) {
      this.audio.cancel();
      this.mode = 'explore';
    } else if (this.input.consumePress('a')) {
      const route = routes[this.transitCursor];
      const result = travelByRoute(this.state, route);
      if (!result.ok) {
        this.audio.cancel();
        this.openDialogue('票務廣播', [result.message]);
        return;
      }

      this.audio.trainJingle();
      const dest = DISTRICTS[route.to];
      this.startTransition(`${route.lineNameZh} → ${dest.nameZh}`, () => {
        this.state = result.state;
        void this.ensureMapLoaded(this.state.districtId);
        this.syncPlayerPixels();
        if (result.tripEnded) {
          this.enterEnding();
        } else {
          this.openDialogue('車內廣播', [
            result.message,
            ...(result.exhausted ? ['旅途太累了，在站旁稍微休息並搭計程車緩口氣！'] : []),
          ]);
        }
      });
    }
  }

  private updateCompendium(): void {
    const maxLen = this.compendiumTab === 'goshuin' ? 6 : 8;
    if (this.input.consumePress('left') || this.input.consumePress('right')) {
      this.compendiumTab = this.compendiumTab === 'goshuin' ? 'gourmet' : 'goshuin';
      this.compendiumCursor = 0;
      this.audio.blip();
    } else if (this.input.consumePress('up')) {
      this.compendiumCursor = (this.compendiumCursor - 1 + maxLen) % maxLen;
      this.audio.blip();
    } else if (this.input.consumePress('down')) {
      this.compendiumCursor = (this.compendiumCursor + 1) % maxLen;
      this.audio.blip();
    } else if (this.input.consumePress('b')) {
      this.audio.cancel();
      this.mode = 'explore';
    }
  }

  private triggerEntityEvent(entity: DistrictEntity): void {
    const ev = entity.eventId;

    if (ev === 'open_transit') {
      this.openTransitMenu();
      return;
    }

    if (ev === 'pass_counter') {
      if (this.state.hasKansaiPass) {
        this.openDialogue(entity.name, [
          '你已經持有「關西周遊券」囉！京阪本線、大阪 Metro、京都市巴士全部免費，JR 新快速享半價優惠！',
        ]);
      } else {
        this.openChoice(
          entity.name,
          `要購買「關西周遊券（¥${KANSAI_PASS_PRICE.toLocaleString()}）」嗎？私鐵／地鐵／巴士全程免費，JR半價！`,
          [
            {
              label: `購買（¥${KANSAI_PASS_PRICE.toLocaleString()}）`,
              action: () => {
                const res = buyKansaiPass(this.state);
                this.state = res.state;
                if (res.ok) this.audio.goshuinChime();
                else this.audio.cancel();
                this.openDialogue(entity.name, [res.message]);
              },
            },
            { label: '先不用', action: () => {} },
          ],
        );
      }
      return;
    }

    if (ev === 'hotel_rest') {
      const canFinish = this.state.day >= MAX_DAYS;
      this.openChoice(
        entity.name,
        canFinish
          ? '今天是第 3 天了！要在旅館整理行李結束旅程，或先小憩一小時？'
          : `歡迎光臨！過夜休息（¥${HOTEL_REST_YEN.toLocaleString()}）可推進至明天清晨並回滿體力！`,
        [
          {
            label: canFinish ? '結束旅程並結算' : `過夜休息（¥${HOTEL_REST_YEN.toLocaleString()}）`,
            action: () => {
              const res = restAtHotel(this.state, false);
              this.state = res.state;
              this.audio.eatJingle();
              if (res.tripEnded) {
                this.openDialogue(entity.name, [res.message], () => this.enterEnding());
              } else {
                this.startTransition(`第 ${this.state.day} 天 清晨`, () => {
                  this.openDialogue(entity.name, [res.message]);
                });
              }
            },
          },
          {
            label: '大廳小憩（免費 +25體）',
            action: () => {
              const res = restAtHotel(this.state, true);
              this.state = res.state;
              this.audio.eatJingle();
              if (res.tripEnded) {
                this.openDialogue(entity.name, [res.message], () => this.enterEnding());
              } else {
                this.openDialogue(entity.name, [res.message]);
              }
            },
          },
          { label: '離開', action: () => {} },
        ],
      );
      return;
    }

    // Goshuin events
    const goshuinMap: Record<string, string> = {
      goshuin_kiyomizu: 'kiyomizu_goshuin',
      goshuin_yasaka: 'yasaka_koushindou',
      goshuin_fushimi: 'fushimi_inari_goshuin',
      goshuin_tenmangu: 'osaka_tenmangu',
      goshuin_hozenji: 'hozenji_goshuin',
      goshuin_hokoku: 'hokoku_shrine',
    };
    if (goshuinMap[ev]) {
      const gId = goshuinMap[ev];
      const entry = getGoshuinById(gId)!;
      if (this.state.goshuinIds.includes(gId)) {
        this.openDialogue(entity.name, [`已收錄「${entry.nameZh}」的御朱印！祝你旅途平安。`]);
        return;
      }
      if (!entry.periods.includes(this.state.period)) {
        this.openDialogue(entity.name, [
          `授與所目前休息中！（開放時段：${entry.periods.map((p) => PERIOD_CONFIG[p].labelZh).join('・')}）`,
        ]);
        return;
      }
      this.openChoice(
        entity.name,
        `參拜「${entry.nameZh}」並請領御朱印嗎？（初穗料 ¥${entry.offeringYen}・體力 -8・40分）`,
        [
          {
            label: `請領御朱印（¥${entry.offeringYen}）`,
            action: () => {
              const res = collectGoshuin(this.state, gId);
              this.state = res.state;
              if (res.ok) this.audio.goshuinChime();
              else this.audio.cancel();
              this.openDialogue(entity.name, [res.message], () => {
                if (res.tripEnded) this.enterEnding();
              });
            },
          },
          { label: '下次再來', action: () => {} },
        ],
      );
      return;
    }

    // Gourmet events
    if (ev.startsWith('eat_')) {
      const gourmetId = ev.replace('eat_', '');
      const entry = getGourmetById(gourmetId);
      if (entry) {
        if (!entry.periods.includes(this.state.period)) {
          this.openDialogue(entity.name, [
            `目前尚未營業喔！（營業時段：${entry.periods.map((p) => PERIOD_CONFIG[p].labelZh).join('・')}）`,
          ]);
          return;
        }
        this.openChoice(
          entity.name,
          `要品嚐「${entry.nameZh}」嗎？（¥${entry.priceYen}・體力 +${entry.staminaRestore}・35分）`,
          [
            {
              label: `點餐（¥${entry.priceYen}）`,
              action: () => {
                const res = tasteGourmet(this.state, gourmetId);
                this.state = res.state;
                if (res.ok) this.audio.eatJingle();
                else this.audio.cancel();
                this.openDialogue(entity.name, [res.message], () => {
                  if (res.tripEnded) this.enterEnding();
                });
              },
            },
            { label: '等一下再吃', action: () => {} },
          ],
        );
        return;
      }
    }

    // Story & time-period special events
    this.triggerStoryEvent(entity);
  }

  private triggerStoryEvent(entity: DistrictEntity): void {
    const ev = entity.eventId;
    const alreadyDone = this.state.completedEvents.includes(ev);

    const completeBonus = (staminaDelta: number, yenDelta: number, mins: number) => {
      const base: GameState = {
        ...this.state,
        yen: Math.max(0, this.state.yen + yenDelta),
        completedEvents: alreadyDone ? this.state.completedEvents : [...this.state.completedEvents, ev],
      };
      const st = applyStaminaAndCheckExhaustion(base, staminaDelta);
      if (st.tripEnded) {
        this.state = st.state;
        this.enterEnding();
        return;
      }
      const adv = advanceTime(st.state, mins);
      this.state = adv.state;
      if (adv.tripEnded) {
        this.enterEnding();
      }
    };

    switch (ev) {
      case 'kyoto_station_intro':
        this.openDialogue(entity.name, [
          '小秘訣：打算在京都與大阪多跑幾個景點的話，一定要在窗口買「關西周遊券」！',
          '另外清晨的伏見稻荷、黃昏的二年坂、夜晚的道頓堀都有專屬限定對話與氛圍喔！',
        ]);
        break;

      case 'ninenzaka_dusk_story':
        this.openDialogue(
          entity.name,
          [
            '黃昏與夜晚的二年坂點起町家燈籠，是最像古都畫卷的時刻呢。',
            alreadyDone
              ? '願這片京都暮色一直留在你心底。'
              : '送你一顆宇治抹茶糖，稍微補充點精神吧！（體力 +12）',
          ],
          () => {
            if (!alreadyDone) completeBonus(12, 0, 20);
          },
        );
        break;

      case 'fushimi_dawn_cat':
        this.openDialogue(
          entity.name,
          [
            '喵～！（清晨的千本鳥居幾乎沒有人潮，陽光從朱紅柱間灑落！）',
            alreadyDone
              ? '喵！（招財貓開心地揮著前腳）'
              : '招財貓在鳥居旁撿到一枚幸運硬幣送給你！（獲得 ¥500・體力 +8）',
          ],
          () => {
            if (!alreadyDone) {
              this.audio.goshuinChime();
              completeBonus(8, 500, 15);
            }
          },
        );
        break;

      case 'kamogawa_river_story':
        this.openDialogue(
          entity.name,
          [
            '坐在鴨川河畔吹著微風，看著大家自然地「等間隔」並排而坐，時間都慢了下來。',
            '這裡是京都最療癒的歇腳處。（體力 +10・耗時 25 分）',
          ],
          () => completeBonus(10, 0, 25),
        );
        break;

      case 'umeda_sky_view':
        this.openDialogue(
          entity.name,
          [
            this.state.period === 'dusk' || this.state.period === 'night'
              ? '從梅田藍天大廈俯瞰大阪夜景，淀川與高樓燈火像極了寶石盒！'
              : '白天從梅田看大阪街景一覽無遺，黃昏或夜晚來更有魔幻感喔！',
          ],
          () => {
            if (!alreadyDone) completeBonus(-4, 0, 20);
          },
        );
        break;

      case 'dotonbori_neon_event':
        this.openDialogue(
          entity.name,
          [
            '道頓堀運河的霓虹倒影亮起來了！固力果跑跑人招牌前熱鬧非凡！',
            alreadyDone
              ? '記得再去巷子裡的法善寺參拜水掛不動喔！'
              : '拍下超棒的道頓堀夜景照，心情大好！（體力 +10）',
          ],
          () => {
            if (!alreadyDone) completeBonus(10, 0, 20);
          },
        );
        break;

      case 'osakacastle_keep_story':
        this.openDialogue(
          entity.name,
          [
            '大阪城天守閣的金鯱在陽光下閃閃發亮，從護城河走進來氣勢非凡！',
            '別忘了順路到旁邊的豐國神社收集「出世開運」御朱印喔！',
          ],
          () => {
            if (!alreadyDone) completeBonus(-5, 0, 20);
          },
        );
        break;

      case 'tsutenkaku_lucky_event':
        this.openDialogue(
          entity.name,
          [
            '喵！摸摸通天閣比利肯的腳底會帶來好運喔！',
            alreadyDone
              ? '新世界的串炸香氣正呼喚著你喵！'
              : '好運降臨！獲得大阪商店街折價回饋 ¥800！',
          ],
          () => {
            if (!alreadyDone) {
              this.audio.goshuinChime();
              completeBonus(5, 800, 15);
            }
          },
        );
        break;

      default:
        this.openDialogue(entity.name, ['祝你在京阪有個美好的一天！']);
        break;
    }
  }

  private render(): void {
    renderFrame(this.ctx, {
      mode: this.mode,
      state: this.state,
      map: this.getCurrentMap(),
      sprites: this.sprites,
      animTick: this.animTick,
      playerPixelX: this.playerPixelX,
      playerPixelY: this.playerPixelY,
      playerMoving: this.isMoving,
      walkFrame: this.walkFrame,
      titleCursor: this.titleCursor,
      hasSave: this.hasSave,
      setupCursor: this.setupCursor,
      setupCompanion: COMPANION_ORDER[this.setupCompanionIdx],
      setupStyle: STYLE_ORDER[this.setupStyleIdx],
      setupSeason: SEASON_ORDER[this.setupSeasonIdx],
      advisorOptions: this.advisorOptions,
      advisorCursor: this.advisorCursor,
      advisorLoading: this.advisorLoading,
      advisorSource: this.advisorSource,
      dialogueSpeaker: this.dialogueSpeaker,
      dialogueLines: this.dialogueLines,
      dialogueIndex: this.dialogueIndex,
      choiceItems: this.choices.map((c) => c.label),
      choiceCursor: this.choiceCursor,
      startMenuItems: START_MENU_ITEMS,
      startMenuCursor: this.startMenuCursor,
      transitRoutes: this.transitRoutes,
      transitCursor: this.transitCursor,
      compendiumTab: this.compendiumTab,
      compendiumCursor: this.compendiumCursor,
      transitionAlpha: this.transitionAlpha,
      transitionLabel: this.transitionLabel,
      toastText: this.toastText,
      toastTimer: this.toastTimer,
      facingEntity: this.mode === 'explore' ? this.getFacingEntity() : null,
    });
  }
}
