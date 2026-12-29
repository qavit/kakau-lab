# 水平彈簧振子正式產品規格

狀態（2026-12-29）：工程交付完成；unlisted release 已部署；科學驗收僅 AI 複審與自動檢查，**無真人科學審查**；**未公開發布**。見[週期運動系列發布紀錄](periodic-series-release-20261229.md)。

適用：`/spring-oscillator`、`/en/spring-oscillator`。Registry：編號 13，`published`／`prototype`／`unlisted`，兩頁 `noindex`。
發布紀錄：[spring-release-20261229.md](spring-release-20261229.md)。版面與設計依據：[對齊稽核](../audits/spring-oscillator-ucm-alignment-20261229.md)。

## 1. 內容範圍

定位：**應用模型**（[共通規格 §4](../lab-interaction-patterns.md)）。開啟即是互動探索工作區，沒有模式切換。

- 工作區：直接拉、壓、甩放；1–3 組振子；走紙；Δt 量測（含平均速度）；節拍聲（預設關）；速度／加速度／彈力向量、能量條、參考圓（半徑＝振幅的正圓，與軌道同比例，點正下方對滑塊；畫布隨振幅加高）；初始條件面板。
- 定義與導出：在互動方程式下方依目前關係式展開。
- 進階分析：x／v／a–t 圖、力與能量圖（F–t、K／U／E–t、U–x）、五組定義與導出。
- 比較：各組振子表，另有「單一量比較」（固定其他量）。
- 分享連結、重設、中英切換、亮暗主題、解說模式。

## 2. 科學約定

- 理想水平彈簧振子：無阻尼、無摩擦、彈簧質量不計、線性（虎克定律）。模型版本 `shm-horizontal-2`，參考來源列在頁面「模型與理論」。
- 閉式解在 `lib/science/springOscillator.ts`；狀態由解析式取得，不做數值積分。
- 範圍：振幅 ≤ 0.200 m；m、k 範圍見 `MASS`、`STIFFNESS`。比例尺固定，不自動縮放。
- 甩放速度取放手前 80 ms 的指標樣本，容差 10%（SP-07）。
- 瞬時狀態（x、v、a、F）與系統參數（m、k）分開：在公式上改 x 是從該位置靜止重新起算，改 m、k 是換一個系統；都不是運動過程，畫面上有說明。

## 3. 互動方程式

- F = −kx、a = −ω²x、v_max = ωA、E = ½kA²：恰好固定一個量。
- T = 2π√(m/k)、ω = √(k/m)、f = 1/T：同一組 m、k，固定 m 或 k 之一。
- 超出範圍停在極限，固定量不被改動；增減箭頭以本次操作開始時的值為基準。

## 4. 視覺與介面

依 [共通互動設計規格](../lab-interaction-patterns.md)。彈簧新增的量色：F 與 U 橘、K 萊姆綠（K、U 另以線型與字母區分）。用詞為「彈力常數」「彈力位能」。

## 5. 共用元件現況與技術債

- 直接引用圓周運動：`components/circular-motion/explore/locale.tsx`。
- 仍為複本（`components/spring-oscillator/ported/`）：`operation`、`linked`（只差 class 前綴）、`secondary`、`viewer`、`explain`、`typeset`、`parts`；探索版 CSS 亦為改名複本。
- 去重需先讓圓周運動端的元件接受 class 前綴／詞彙表等參數；另案處理。

## 6. 尚待驗證

實機觸控與甩放手感、實際聲音、幀率、螢幕閱讀器、真人科學審查、學生試用。公開列出或索引前應先完成。
