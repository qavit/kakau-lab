# 水平彈簧振子 prototype 稽核（2026-12-29）

模型 `shm-horizontal-2`，路由 `/spring-oscillator`、`/en/spring-oscillator`，registry `prototype × unlisted`。
規格：`docs/model-specs/spring-oscillator.md` v0.3（分支 `docs/model-specs`，尚未併入 main）。截圖：[四視口](spring-oscillator-20261229/)。

## R01–R12

| ID | 結果 | 說明 |
| --- | --- | --- |
| R01 | PARTIAL | 自由探索與理論入口；依探索優先方向沒有活動 |
| R02 | PASS | 四視口 E2E（桌面 Chromium 模擬），非實機 |
| R03 | NOT VERIFIED | 沒有放大檢視 |
| R04 | PASS | 分享 v1 單元＋E2E |
| R05 | 缺口 | 不做匯出（規格保留） |
| R06 | PARTIAL | zh-TW／en 文案齊全；沒有切換保留狀態的介面與測試 |
| R07 | 不適用 | Owner 決定不加作答活動 |
| R08 | PARTIAL | 1–3 組並排比較；沒有凍結參考狀態 |
| R09 | PARTIAL | 理論區有方程、假設、限制；缺模型版本與參考來源 |
| R10 | PARTIAL | 鍵盤 E2E、axe 亮暗色通過；讀屏未驗 |
| R11 | PARTIAL | 壞分享連結有說明；效能未量測 |
| R12 | PASS | 分層、lint、`npm test`、registry 斷言 |

## 規格 §14

| 列 | 證據 |
| --- | --- |
| SP-01、02、04、05、06、14 | `tests/spring-oscillator-science.test.mjs` |
| SP-09、20（事件部分） | `tests/spring-oscillator-state.test.mjs` |
| SP-15、16、20 | `tests/spring-oscillator-share-audio.test.mjs`（SP-15 用假 AudioContext） |
| SP-03、07–13、16–19 | `tests/e2e/spring-oscillator.spec.ts` |

限制：SP-03 E2E 只驗兩組同時過零後的方向；SP-07 容差放寬為 ±25%（規格 10%，自動化指標時序抖動）；SP-10 只在暫停中量。

## 與規格的已知差異

- 圖示按鈕在手機上省略文字（以 `aria-label` 命名），節拍與清除在各尺寸皆只有圖示。
- 走紙高度固定 5 s（寬 < 600 px 為 4 s），不隨視窗高度。
- 模型層沒有另存 `held` 欄位，以最後一段的種類表示。

## 未驗證

實機觸控、真實滑鼠甩放手感、實際聲音、讀屏、Firefox／Safari、長時間執行效能、真人試玩。UCM 視覺語言只沿用規格 §9 的快照語意，該分支之後的變動未重新比對。

## 歷程

返工：走紙原以 viewBox 單位繪製（手機紙速不符 70 px/s），改為實際像素；暫停中擺放曾畫出跳線；放手速度曾因多塞一個樣本偏低。經過時間：未記錄。
