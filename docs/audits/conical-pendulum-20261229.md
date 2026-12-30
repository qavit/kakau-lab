# 圓錐擺實作紀錄（2026-12-29）

路由 `/conical-pendulum`、`/en/conical-pendulum`；Registry 15，`prototype`／`unlisted`／`noindex`。模型 `conical-analytic-1`。
[產品規格](../periodic-motion/conical-pendulum-product-spec.md)。未部署。

## 執行過的檢查

| 檢查 | 結果 |
| --- | --- |
| `npm test`（含 production build） | 600/600 通過；本模型 14 項單元測試＋Registry 1 項 |
| `tests/e2e/conical-pendulum.spec.ts`（dev server，`PLAYWRIGHT_CROSS_BROWSER=1`） | 31/31：desktop-chromium 16、firefox 7、webkit 7、mobile-chromium（Pixel 5 模擬）1 |
| axe（亮／暗 × 中／英 × 探索、比較、分析、認識物理量） | 無 serious／critical |
| `npm run lint` | 0 錯誤；2 個既有警告 |
| `tsc --noEmit` | 只有 4 個既有錯誤 |

科學查核（單元測試）：不用圓錐公式、直接以牛頓定律加繩長約束做 RK4 三維積分（3 種繩長 × 4 個角度），高度不變、週期與張力相符；速率錯 20% 時不留在圓錐上。四組鎖定解法以 4000 組固定種子狀態掃過整個可調範圍：固定量不變、結果合法、達到指定值。臨界值兩側、θ = 0、ω = 0、非法輸入、分享往返與壞字串。

參考來源（本次實際開啟）：Wikipedia *Conical pendulum*（週期式與分量式）；OpenStax §6.3（向心力是合力而非另一個力；該節未提圓錐擺）。

## 截圖

[桌面亮](conical-pendulum-20261229/desktop-light.png)・[桌面暗](conical-pendulum-20261229/desktop-dark.png)・[手機亮](conical-pendulum-20261229/mobile-light.png)・[手機暗（整頁）](conical-pendulum-20261229/mobile-dark-full.png)・[懸垂](conical-pendulum-20261229/desktop-hanging.png)・[英文認識物理量](conical-pendulum-20261229/desktop-en-concepts.png)・[比較](conical-pendulum-20261229/desktop-compare.png)・[分析](conical-pendulum-20261229/desktop-analysis.png)

## 獨立複審（12a7172）後的修正

分析剖面圖依內容決定 viewBox；固定 T 時繩長與擺角不再收到懸垂；T 上限停在臨界 ω 之上、懸垂時滑桿停在長週期端；代入式印與計算用同一個 g = 9.80665；3D 取景納入半徑與箭頭端點；力箭頭共用有上限的比例、加速度錯開；合力改虛線／中空並標示；比較中同形狀的擺錯開 120°；懸垂時改 L 保留 ω；θ–ω 圖加縱軸名；θ、R、ω 連動高亮；週期概念頁用根號元件；移除地面同心環與圓盤。每項邏輯修正都有單元或 E2E 回歸測試。

## 與科學規格 v0.2 的差異

- V1／V2 平面 SVG 改為真 3D 場景（本輪產品要求）；剖面圖、力三角形、θ–ω 圖在分析視圖。
- θ–ω 圖只顯示，不能拖曳目前點。
- 「固定參考」在比較視圖並列，不在主舞台畫虛線參考擺；不寫入分享連結。
- 分享內容為 `{v, model, setup, layers, mode, concept}`；不含鎖定、倍率、視角。
- 拖曳擺球只改 θ（俯視時另改方位）；繩長用滑桿。
- 播放倍率 0.1–2×。比較視圖只有播放／暫停（固定 0.5×）。

## 已知問題

- 桌面高度 900 px 以下，圖層按鈕與次級視圖入口需捲動。
- 公式元件的自動斜體不含 L、R、h，以本頁 CSS 補上；彈簧頁的五分頁格線需在本頁覆寫。

- 很短的繩（約 0.3 m）配大擺角時，3D 中的箭頭與標籤仍擁擠，需用縮放看。
- 修正後尚未再經一次獨立複審。

## 未驗證

實機觸控（只有模擬器與合成觸控事件）、實際裝置幀率與耗電、螢幕閱讀器、真人科學審查、學生試用。
