# Atomic Orbital Explorer：Phase 0 報告

2026-12-23｜狀態：技術 PoC，**科學內容尚未經教師或 Owner 審查，未發布**

## 結論

可行，建議進入 MVP。瀏覽器內以解析波函數即時計算，11 個軌域切換到畫面更新的中位數約 0.08–0.2 秒（Apple M4），不需要新的 runtime 依賴，也不需要整合任何第三方程式碼。

MVP 採「點雲＋等值面＋二維截面」，體積渲染延後。實體手機尚未測試，是進入 MVP 前最大的未知。

| 交付項目 | 位置 |
|---|---|
| 1. Prior Art 比較、2. 授權與可重用性 | [prior-art.md](prior-art.md) |
| 3. 科學模型規格 | [science-spec.md](science-spec.md) |
| 4. 渲染選型 | [rendering-decision.md](rendering-decision.md) |
| 5. PoC、6. 操作與截圖 | 本頁 |
| 7. 驗證結果、8. 效能 | 本頁、[performance.json](performance.json) |
| 9. BookSmith 互通、三種教學模式 | [booksmith-interop.md](booksmith-interop.md)、[product-design.md](product-design.md) |
| 10. MVP 計畫與待決事項 | 本頁 |

## PoC 操作

```bash
npm run dev
```

開啟 <http://localhost:3000/atomic-orbitals-poc>。此路由在 production build 回 404，不在 registry、catalog 或 sitemap 中（有測試）。

- 上方選軌域：1s、2s、2p×3、3s、3d×5。截面會自動換到看得見波瓣的平面。
- 3D 可拖曳旋轉、滾輪或雙指縮放；切換「點雲／等值面」，或「沿截面剖開」看內部節面。
- 「固定 ±26 a₀」讓不同軌域以同一尺度比大小。
- 截面可換平面、|ψ|² 或 ψ、線性或對數。等值面模式下，白線是同一個密度值。
- 徑向圖的長條是目前點雲的實際統計，可直接和理論曲線比對。

| | |
|---|---|
| ![2px 點雲](screenshots/desktop-2px-cloud.png) | ![3dz2 等值面](screenshots/desktop-3dz2-surface.png) |
| 2p_x 點雲與 xz 截面 | 3d_z² 90% 等值面，截面白線為同一密度 |
| ![2s 剖開](screenshots/desktop-2s-cutaway-log.png) | ![3dxy](screenshots/desktop-3dxy-surface.png) |
| 2s 剖開，內外兩層之間是 2a₀ 節面 | 3d_xy，xy 截面 |

手機寬度版面：[390 px 截圖](screenshots/mobile-390-2px.png)（桌面 Chromium 模擬，非實機）。

## 程式位置

- `lib/science/orbitals/`：特殊函數、角向、徑向、完整軌域、機率門檻、取樣、截面。無 Three.js、React。
- `lib/render/marchingTetrahedra.ts`：與模型無關的等值面提取。
- `models/orbitals.ts`：軌域目錄、狀態與衍生量。
- `components/orbitals/`：worker、3D 場景、截面、徑向圖、介面。

`lib/render` 與 `models` 互不 import。需要同時用到兩者的計算放在 `components/orbitals/compute.ts`，worker、主執行緒與測試共用這一份。

## 驗證結果

單元測試 `tests/orbitals.test.mjs`（21 項）與 e2e `tests/e2e/atomic-orbitals-poc.spec.ts`（13 項）全部通過。測試通過代表數值與規格一致，不等於科學內容已審查。

| 項目 | 方法 | 結果 |
|---|---|---|
| ψ 數值與正負號 | 11 軌域 × 11 點，對照 Python 教科書閉式解 | 差異 ≤ 1e-12 |
| 量子數合法性 | 非法 n、ℓ、分量、Z | 全部丟出 RangeError |
| 正規化 | n ≤ 7 所有 (n, ℓ)，另測 Z = 2 | ∣∫P dr − 1∣ ≤ 1e-8 |
| 角向正交歸一 | ℓ ≤ 3，複數與實值 | 誤差 ≤ 1e-3（求積網格限制） |
| 2s 節面 | 求根 | 2.000 a₀；3s 為 1.902、7.098 a₀（Wolfram 複核） |
| 1s 90% 半徑 | 等值門檻 | 2.6612 a₀ ≈ 141 pm，與 BookSmith §1-3 相同 |
| 對稱性與角節面 | 宇稱、旋轉、輪換、Unsöld 定理 | 差異 ≤ 1e-15 |
| 同 n 簡併 | 2s = 2p、3s = 3d，並等於既有 `hydrogen.ts` | 完全相等 |
| 90% 門檻密度 | 對照 Python 獨立求根法 | 相對差 ≤ 0.35% |
| 點雲 | 每軌域 2 萬點：徑向 K–S、方向 χ²（63 自由度）、90% 區域內比例 | 0.1% 臨界值內 |
| 等值面拓樸 | 封閉、繞向、Euler 示性數 | 符合預期（3d_z² 為兩球加一環） |
| GPU 資源 | 走遍所有軌域與模式兩輪 | geometry、texture 數不變 |
| 可及性 | axe WCAG 2.1 A/AA，亮暗色；鍵盤；44 px 目標 | 0 違規；未用螢幕報讀器實測 |

收斂性（PoC 使用每邊 72 格）：

| 每邊格數 | 1s 球體積誤差 | 1s 頂點最大半徑誤差（a₀） | 3d_z² 體積（a₀³） |
|---|---|---|---|
| 24 | 0.154% | 0.0231 | 11 859.6 |
| 48 | 0.034% | 0.0057 | 11 930.4 |
| 72 | 0.016% | 0.0026 | 11 944.4 |
| 96 | 0.009% | 0.0014 | 11 948.8 |

## 效能

環境：Apple M4、16 GB、macOS（Darwin 25.6.0）、Chromium 153 headless、Metal GPU、**development build**（production 不提供此路由）。各 18 次切換、120 幀拖曳。

| 1440×1000 @2x | Worker 計算（中位／最大） | 點擊到繪製（中位／最大） | 拖曳影格（中位／p95） |
|---|---|---|---|
| 點雲 20 000 | 5.5／9.1 ms | 81／135 ms | 16.7／16.7 ms |
| 點雲 100 000 | 22.9／35.1 ms | 182／217 ms | 16.7／16.7 ms |
| 90% 等值面 | 147／175 ms | 198／233 ms | 16.7／16.7 ms |

影格時間受 60 Hz 上限限制，只能說「沒有掉幀」，不能推算餘裕。另以 390×844 @3x、主執行緒降速 4 倍模擬，點擊到繪製中位數為 271／639／303 ms；GPU 與 worker 仍是桌機速度，**不代表手機結果**。Safari、Firefox、iOS、Android 皆未測。

重跑：`node docs/atomic-orbitals/measure-performance.mjs`（需先啟動 dev server）。

## MVP 開發計畫

1. **審查關卡**：Owner 審科學規格、符號慣例與用語；實體 iPhone 與 Android 各測一台。
2. **基礎化學模式**：依 [product-design.md](product-design.md) 做引導活動，加入節面顯示與「密度 vs 徑向分布」對照。
3. **產品化**：手機版面、狀態分享連結、PNG 匯出、理論說明頁、英文版。
4. **上架**：加入 registry（先 prototype／unlisted），教師試教後再議公開。

物理化學模式與量子力學模式不在 MVP 內。

## 待 Owner 決定

1. **是否立案。** 先前 Hydrogen 產品線（PR 46、47、50、51）關閉時註明「未來提案需通過新的產品與產能關卡」。本工作包只涵蓋 Phase 0，進入 MVP 前需要這項核准。建議：核准，並定位為化學的軌域模組，不重啟 Bohr 躍遷路線。
2. **MVP 預設視圖。** 建議點雲：它直接呈現機率，避免把等值面看成電子的「外殼」。
3. **ψ 正負號配色。** PoC 用橘／藍，避開平台保留給座標系的紅黃綠；BookSmith 目前以深／淺灰表示。建議書本與 Lab 都同時標「＋／−」。
4. **BookSmith 電子雲圖。** 現行圖以壓縮過的密度取樣，與 Lab 點雲不同，見 [booksmith-interop.md](booksmith-interop.md)。建議改用真實密度，或在圖說寫明壓縮次方。
5. **等值面預設機率。** 建議 90%，與 §1-3 一致。
