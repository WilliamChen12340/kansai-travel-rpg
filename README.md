# Kansai Crystal RPG (`kansai-crystal-rpg`)

A retro 8-bit handheld-style Kyoto & Osaka 3-day, 2-night travel simulation RPG web game built with **Vite + TypeScript + HTML5 Canvas 2D + Vitest**.

## Features

- **Retro Handheld Visuals & Audio**: Native `240×160` base resolution (`15×10` tiles at `16×16px`) with pixel-perfect scaling, double-border UI frames, Traditional Chinese UI with Japanese place-name annotations, and 8-bit Web Audio synthesized SFX.
- **Desktop & Mobile Controls**: Supports both keyboard controls (Arrow keys / WASD, `Z/Enter/Space` for A, `X/Esc` for B, `M/Shift` for START) and touch-friendly virtual handheld D-pad / A / B / START buttons.
- **3-Day, 2-Night Travel Simulation**:
  - Stamina (`0–100`) and Yen budget (starting at `¥30,000`) management
  - 4-period day/night cycle (Dawn / Day / Dusk / Night) affecting lighting tint, glowing lanterns & neon signs, opening hours, and time-specific events
  - **Goshuin (Shrine Seal) Compendium** (6 seals) and **Gourmet Compendium** (8 regional dishes)
  - `localStorage` save/load support and **5 multiple endings**
- **6 Kyoto & Osaka Districts + Transit Network**:
  - Districts: Kyoto Station, Kiyomizu-dera & Ninenzaka, Fushimi Inari & Kamogawa, Umeda & Osaka Station, Dotonbori & Shinsaibashi, Osaka Castle & Tsutenkaku
  - Transit lines: JR Special Rapid, Keihan Main Line, Osaka Metro, and Kyoto City Bus (with fares, travel time, stamina cost, and Kansai Pass discounts)
- **Extensible Asset Pipeline**: Playable out of the box with programmatic 16×16 pixel placeholder art, while natively supporting **Tiled JSON (`.json`)** maps and **Aseprite Sprite Sheets (`JSON + PNG`)**. See [`ASSETS_GUIDE.md`](./ASSETS_GUIDE.md).

## Getting Started

```bash
npm install
npm run dev
```

## Verification & Build

```bash
npm run typecheck   # TypeScript type checking
npm test            # Vitest unit tests
npm run build       # Production build
```
