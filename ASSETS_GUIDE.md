# Asset Replacement Guide (`ASSETS_GUIDE.md`)

This project runs out of the box using programmatic 16×16 pixel placeholder art, while its engine natively supports **Tiled JSON (`.json`) maps** and **Aseprite Sprite Sheets (`JSON + PNG`)**.

Drop exported files into the corresponding `public/assets/` folders to replace placeholder art seamlessly with zero code changes.

---

## Directory Layout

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

> If a file is missing, the loader automatically falls back to the built-in procedural pixel art. You can replace maps and sprites incrementally.

---

## 1. Tiled JSON Maps (`public/assets/maps/<districtId>.json`)

### Map Settings
- **Orientation**: `Orthogonal`
- **Tile Width / Height**: `16 × 16` px
- **Recommended Map Size**: `18 × 12` tiles (viewport is `240 × 160` = `15 × 10` tiles with smooth camera tracking)
- **Export Format**: Tiled JSON (`.json`) with `CSV` layer format (numeric `data` array)

### Layer Naming Conventions
| Layer Name | Type | Description |
| :--- | :--- | :--- |
| `ground` | Tile Layer | Base terrain (stone path, grass, water, station floor, wood floor, tatami) |
| `decor` | Tile Layer | Props and architecture (torii gates, trees, lanterns, signs, machiya walls; `0` = empty) |
| `collision` | Tile Layer | Collision mask (any `GID > 0` is blocked; `0` is walkable) |
| `entities` (or `npcs` / `events`) | Object Layer | NPCs and interactive event triggers |

### Custom Properties
- **Map Properties**:
  - `spawnX` (`int`): Player spawn tile X
  - `spawnY` (`int`): Player spawn tile Y
- **Object (NPC / Event) Properties**:
  - `sprite` (`string`): `player` | `station_staff` | `shrine_maiden` | `maiko` | `chef` | `guide` | `cat` | `hotel_clerk`
  - `facing` (`string`): `down` | `up` | `left` | `right`
  - `eventId` (`string`): Event identifier (e.g., `open_transit`, `pass_counter`, `hotel_rest`, `goshuin_kiyomizu`, `eat_dotonbori_takoyaki`)
  - `activePeriods` (`string`, optional): Comma-separated active periods, e.g. `dusk, night` or `dawn, day`

### Built-in Tile GID Reference (`src/types/game.ts`)
| GID | Constant | Description | GID | Constant | Description |
| :-: | :--- | :--- | :-: | :--- | :--- |
| 1 | `STONE_PATH` | Stone pavement | 13 | `SHOP_COUNTER` | Ticket / shop counter |
| 2 | `GRASS` | Grass | 14 | `RAIL_TRACK` | Railway track |
| 3 | `WATER` | Animated water | 15 | `TICKET_GATE` | Station ticket gate |
| 4 | `WOOD_FLOOR` | Wooden deck/floor | 16 | `SIGNPOST` | Signpost |
| 5 | `STATION_FLOOR` | Station concourse tile | 17 | `CASTLE_WALL` | Castle stone wall |
| 6 | `WALL_DARK` | Dark perimeter wall | 18 | `NEON_SIGN` | Blinking neon sign |
| 7 | `WALL_MACHIYA` | Kyoto machiya lattice wall | 19 | `BRIDGE_WOOD` | Wooden bridge with red rails |
| 8 | `ROOF_TILE` | Traditional roof tile | 20 | `HOTEL_SIGN` | Hotel sign |
| 9 | `TORII` | Vermilion torii gate (overhead) | 21 | `SHRINE_ALTAR` | Shrine altar |
| 10 | `TREE_SAKURA` | Cherry blossom tree | 22 | `TOWER_BASE` | Observation tower base |
| 11 | `TREE_PINE` | Pine tree | 23 | `BENCH` | Park bench |
| 12 | `LANTERN` | Stone lantern (glows at dusk/night) | 24 | `TATAMI` | Tatami mat |

---

## 2. Aseprite Sprite Sheets (`public/assets/sprites/<spriteId>.json` + `.png`)

### Export Settings (`File -> Export Sprite Sheet`)
- **Layout**: Horizontal Strip or Packed
- **Frame Size**: `16 × 16` px per frame
- **Output File**: Enable both `PNG` and `JSON Data` (both `Hash` and `Array` formats are supported)
- **JSON Meta**: Enable **Tags** (`meta.frameTags`)

### Frame Tag Conventions
The sprite loader (`src/assets/asepriteLoader.ts`) resolves tags in this order:
- Walking animations: `walk_down`, `walk_up`, `walk_left`, `walk_right`
- Idle frames: `idle_down`, `idle_up`, `idle_left`, `idle_right` (falls back to the first frame of `walk_*` if omitted)

> If no tags are defined, the loader also supports a standard 8-frame strip order: `[down_0, down_1, up_0, up_1, left_0, left_1, right_0, right_1]`.

---

## 3. Color Palette Reference (`src/config/palette.ts`)

Use these core hex colors in Aseprite to maintain consistent retro handheld contrast:

- **UI Cream Fill**: `#f8f8f0`
- **Crystal Blue (Light / Mid / Deep)**: `#98e0f8` / `#48a8d8` / `#184878`
- **Dark Border Ink**: `#182030`
- **Vermilion (Light / Mid / Dark)**: `#f86848` / `#d83020` / `#881810`
- **Grass Green (Light / Mid / Dark)**: `#88c868` / `#489848` / `#286030`
- **Gold / Lantern Glow**: `#f8e068` / `#d8a820`
- **Sakura Pink**: `#f8c8d8` / `#e888a8`
- **Neon Accents**: `#f85898` (pink) / `#48f0e8` (cyan)
