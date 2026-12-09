# 關西水晶紀行 — 京阪旅遊 RPG (`kansai-crystal-rpg`)

致敬《寶可夢 水晶版》（GBC）像素風格與雙框 UI 的京都・大阪 3 天 2 夜旅遊模擬 RPG 網頁遊戲，採用 **Vite + TypeScript + HTML5 Canvas 2D + Vitest** 開發。

## 遊戲特色

- **經典 GBC 水晶版視覺**：基準解析度 `240×160`（`15×10` 格 `16×16px`），水晶雙框 UI、繁體中文＋日文地名標註、8-bit Web Audio 晶片音效。
- **雙平台操作**：支援電腦鍵盤（方向鍵 / WASD、`Z/Enter/Space` 確認、`X/Esc` 取消、`M/Shift` START）與手機觸控虛擬 GBC 十字鍵／A・B・START 按鍵。
- **3 天 2 夜旅遊模擬**：
  - 體力（0–100）與日圓預算（初始 `¥30,000`）管理
  - 四時段日夜系統（清晨／白天／黃昏／夜晚）動態影響場景色調、燈籠霓虹點亮與限定事件／營業時間
  - 6 款**御朱印圖鑑**與 8 款**關西美食圖鑑**
  - `localStorage` 存檔／讀檔與 **5 種多結局結算**
- **京阪雙城 6 區＋完整轉乘系統**：
  - 地區：京都車站、清水寺・二年坂、伏見稻荷・鴨川、梅田・大阪駅、道頓堀・心齋橋、大阪城・通天閣
  - 交通：JR 新快速、京阪本線、大阪 Metro、京都市巴士（含票價、耗時、體力消耗與「關西水晶周遊券」優惠）
- **開放式美術架構**：內建程式繪製像素佔位圖開箱即玩，底層直接相容 **Tiled JSON（`.json`）** 地圖與 **Aseprite Sprite Sheet（`JSON + PNG`）**，詳見 [`ASSETS_GUIDE.md`](./ASSETS_GUIDE.md)。

## 快速啟動

```bash
npm install
npm run dev
```

## 驗證指令

```bash
npm run typecheck   # TypeScript 型別檢查
npm test            # Vitest 單元測試
npm run build       # 正式環境打包
```
