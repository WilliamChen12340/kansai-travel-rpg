# 素材替換指南（ASSETS_GUIDE.md）

本專案開箱即用，預設採用程式繪製的簡約 GBC 水晶版像素佔位圖（16×16px），但底層引擎直接內建 **Tiled JSON（`.json`）地圖載入器** 與 **Aseprite Sprite Sheet（`JSON + PNG`）精靈載入器**。

只要將匯出的檔案放入 `public/assets/` 對應目錄，無需修改任何程式碼即可無縫熱替換美術素材！

---

## 目錄結構

```text
public/
└── assets/
    ├── maps/
    │   ├── kyoto_station.json
    │   ├── kiyomizu_ninenzaka.json
    │   ├── fushimi_kamogawa.json
    │   ├── umeda_osaka.json
    │   ├── dotonbori_shinsaibashi.json
    │   └── osakacastle_tsutenkaku.json
    └── sprites/
        ├── player.json + player.png
        ├── station_staff.json + station_staff.png
        ├── shrine_maiden.json + shrine_maiden.png
        ├── maiko.json + maiko.png
        ├── chef.json + chef.png
        ├── guide.json + guide.png
        ├── cat.json + cat.png
        └── hotel_clerk.json + hotel_clerk.png
```

> 若某個檔案不存在，載入器會自動降級回內建的程式繪製像素圖，因此你可以逐張地圖、逐個角色分批替換。

---

## 一、Tiled JSON 地圖替換規範（`public/assets/maps/<districtId>.json`）

### 1. 地圖基本設定
- **Orientation**：`Orthogonal`（正交）
- **Tile Width / Height**：`16 × 16` px
- **建議地圖尺寸**：`18 × 12` 格（基準視窗為 `240 × 160` = `15 × 10` 格，相機會平滑跟隨主角）
- **匯出格式**：Tiled JSON（`.json`），圖層格式選 `CSV`（`data` 為數字陣列）

### 2. 圖層命名規範
| 圖層名稱 | 類型 | 說明 |
| :--- | :--- | :--- |
| `ground` | Tile Layer | 地面層（石板路、草地、河川、車站地板、木板、榻榻米） |
| `decor` | Tile Layer | 裝飾／建築層（鳥居、櫻花、松樹、燈籠、招牌、町家牆等；`0` 代表空白） |
| `collision` | Tile Layer | 碰撞遮罩（任何 `GID > 0` 視為不可通行，`0` 為可通行） |
| `entities`（或 `npcs` / `events`） | Object Layer | 放置 NPC 與事件點位 |

### 3. 地圖與物件自訂屬性（Custom Properties）
- **地圖層級 Properties**：
  - `spawnX` (`int`)：玩家進入此區的出生格 X
  - `spawnY` (`int`)：玩家進入此區的出生格 Y
- **Object（NPC / 事件）Properties**：
  - `sprite` (`string`)：`player` / `station_staff` / `shrine_maiden` / `maiko` / `chef` / `guide` / `cat` / `hotel_clerk`
  - `facing` (`string`)：`down` / `up` / `left` / `right`
  - `eventId` (`string`)：對應事件 ID（如 `open_transit`、`pass_counter`、`hotel_rest`、`goshuin_kiyomizu`、`eat_dotonbori_takoyaki` 等）
  - `activePeriods` (`string`，選填)：限定出現時段，以逗號分隔，例如 `dusk, night` 或 `dawn, day`

### 4. 內建 Tile GID 對照表（`src/types/game.ts`）
| GID | 名稱 | 用途 | GID | 名稱 | 用途 |
| :-: | :--- | :--- | :-: | :--- | :--- |
| 1 | `STONE_PATH` | 石板路 | 13 | `SHOP_COUNTER` | 售票／商店櫃檯 |
| 2 | `GRASS` | 草地 | 14 | `RAIL_TRACK` | 鐵軌 |
| 3 | `WATER` | 水面（帶波紋動畫） | 15 | `TICKET_GATE` | 驗票閘門 |
| 4 | `WOOD_FLOOR` | 木地板 | 16 | `SIGNPOST` | 告示牌 |
| 5 | `STATION_FLOOR` | 車站地板 | 17 | `CASTLE_WALL` | 大阪城石垣 |
| 6 | `WALL_DARK` | 深色圍牆 | 18 | `NEON_SIGN` | 道頓堀霓虹燈 |
| 7 | `WALL_MACHIYA` | 京都町家格子窗 | 19 | `BRIDGE_WOOD` | 朱紅欄杆木橋 |
| 8 | `ROOF_TILE` | 瓦片屋頂 | 20 | `HOTEL_SIGN` | 旅館 H 招牌 |
| 9 | `TORII` | 朱紅鳥居（可從下方走過） | 21 | `SHRINE_ALTAR` | 神社賽錢箱／神壇 |
| 10 | `TREE_SAKURA` | 櫻花樹 | 22 | `TOWER_BASE` | 通天閣塔基 |
| 11 | `TREE_PINE` | 松樹 | 23 | `BENCH` | 休憩長椅 |
| 12 | `LANTERN` | 石燈籠（黃昏／夜晚自動點亮） | 24 | `TATAMI` | 榻榻米 |

---

## 二、Aseprite Sprite Sheet 替換規範（`public/assets/sprites/<spriteId>.json` + `.png`）

### 1. Aseprite 匯出設定（`File -> Export Sprite Sheet`）
- **Layout**：Horizontal Strip 或 Packed 皆可
- **Frame Size**：單格 `16 × 16` px
- **Output File**：勾選 `PNG` 與 `JSON Data`（`Hash` 或 `Array` 格式皆支援）
- **JSON Meta**：務必勾選 **Tags**（產生 `meta.frameTags`）

### 2. Frame Tags 命名規範
載入器（`src/assets/asepriteLoader.ts`）會依序搜尋以下 tag 名稱：
- 行走動畫：`walk_down`、`walk_up`、`walk_left`、`walk_right`
- 待機畫面：`idle_down`、`idle_up`、`idle_left`、`idle_right`（若未設定，會自動取對應 `walk_*` 的第 1 幀）

> 若未設定任何 Tag，系統亦會相容標準 8 幀水平排列：`[down_0, down_1, up_0, up_1, left_0, left_1, right_0, right_1]`。

---

## 三、GBC 水晶版色盤參考（`src/config/palette.ts`）

建議在 Aseprite 中匯入以下核心色碼以保持《寶可夢 水晶版》視覺一致性：

- **UI 奶油白**：`#f8f8f0`
- **水晶亮藍 / 中藍 / 深藍**：`#98e0f8` / `#48a8d8` / `#184878`
- **邊框深靛藍**：`#182030`
- **鳥居朱紅**：`#f86848` / `#d83020` / `#881810`
- **抹茶草綠**：`#88c868` / `#489848` / `#286030`
- **金瓦／燈火黃**：`#f8e068` / `#d8a820`
- **櫻花粉**：`#f8c8d8` / `#e888a8`
- **道頓堀霓虹**：`#f85898`（粉）/ `#48f0e8`（青）
