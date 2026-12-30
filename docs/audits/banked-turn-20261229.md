# 傾斜彎道｜實作稽核（2026-12-29）

`/banked-turn`、`/en/banked-turn`，Registry 16，unlisted／noindex。產品規格：[banked-turn-product-spec.md](../periodic-motion/banked-turn-product-spec.md)。模型版本 `bank-static-1`。

## 結果

| 項目 | 結果 |
| --- | --- |
| `npm test`（含 production build） | 614／614（其中傾斜彎道 28） |
| `npm run lint` | 0 errors，2 個既有 warnings |
| `tsc --noEmit` | 4 個既有錯誤，本模型 0 |
| E2E `tests/e2e/banked-turn.spec.ts` | 32／32（Chromium 桌面、Firefox、WebKit、手機模擬；Firefox 與 WebKit 只跑 `@cross-browser`） |
| 無障礙 | axe，深淺色，探索、不可行狀態、解說、認識物理量、比較、分析：無 serious／critical |
| 版面 | 360／390／1280 px、中英文、200% 文字無水平溢出 |

E2E 使用本機 dev server，不是 production build。

## 科學查核

- 解析式與獨立方法交叉核對（`tests/banked-turn-science.test.mjs`）：以消去法直接解兩條牛頓方程；以二分法找 |f| = μs N 的速率界限；以摩擦角（θ − φ ≤ atan(v²/gr) ≤ θ + φ）判斷可行性；以路徑二階差分核對向心加速度；3D 力向量之和為指向圓心的 mv²/r、鉛直為零。
- 邊界：平路、μs = 0、理想車速、v_min／v_max 兩側、μs tan θ ≥ 1（含 θ = 45°、μs = 1.0 的浮點邊界）、v = 0。
- 參考來源本次查閱：OpenStax §6.3（無摩擦設計角與假設）；Wikipedia「Banked turn」（有摩擦的速率上下限分式）。「無上限」情形該條目未明寫，由分母不為正推得。查閱經擷取工具摘要，未逐字通讀。

## 與規格（M03）的差異

- 主畫面是即時 3D 場景與速率帶；規格的 V2 俯視是同一場景的攝影機，V4 f–v 圖放在「圖形與推導分析」。
- 剖面端點拖曳改為拖曳路面外緣圓點（改 θ），另加中心線圓點（改 r）；鍵盤等效是滑桿。
- 依共通基準不做 §A 的預測與活動流程。
- 固定參考比較改為平面／無摩擦傾斜／有摩擦傾斜三者並列。
- 分量圖層只有水平／鉛直；沿坡／垂直坡未做（N、f 本身即沿這兩個方向）。
- 3D 中半徑以壓縮比例（2.8 + r/100）顯示，路寬與車身放大；角度與力方向為真實值，力共用一個自動縮放比例尺（舞台下方與理論段落已寫明）。各總覽視角依半徑自動取景，所以半徑的差異主要表現在車與路的相對大小。

## 已知問題與技術債

- 俯視時鉛直力投影重合；受力圖以徑向截面與跟車視角最清楚。
- 手機上斜視為容納整個彎道，車與向量仍比其他視角小。
- 摩擦力很小時箭頭很短（依比例），以標籤與數值辨識。
- 側視圖中路堤側壁遮住部分路面。
- 時間列沒有 disabled 介面，本頁以 `fieldset disabled` 停用。
- 解說詞彙為本模型自有一份；`sx` 通用樣式仍匯入 `spring-oscillator.css`。

## 未驗證

實體手機與平板、觸控拖曳與雙指手勢、實機幀率與效能、螢幕閱讀器、真人科學審查、學生試用；下列複審後的修正尚未再經獨立複審。

## 獨立複審後的修正（針對 a0fc641）

回歸測試：`tests/banked-turn-review.test.mjs` 與 E2E 的兩個 `review:` 測試。

- 固定 v₀ 時傾角滑桿被停用（θ 隨 r 遞減，範圍端點顛倒）：兩端排序。
- r 大時俯視圖裁掉車與向量：改壓縮比例，取景隨半徑與舞台長寬比。
- 分享的理想車速頁未以 v₀ 開啟：初始狀態套用 v₀。
- 加速度圖層在受力圖層開啟時無顯示、截面中與 ΣF 重疊：a 平移至 ΣF 旁。
- μs = 0 時步進滑桿到不了 v₀、顯示 0.00 kN 卻判定打滑：單獨改車速且距 v₀ 半步內即取 v₀；小於 5 N 的力顯示「<0.01 kN」。
- 靜止滑落、平面彎道的文字；v₀ 代入式（g 一致寫 9.80665）；f–v 圖改用裁切而非夾值。
- 半徑非比例的說明、傾角把手移位（俯視時隱藏）、中文「所需」空格、車與向量放大。

## 截圖

`banked-turn-20261229/`：`desktop-light.png`、`desktop-dark.png`、`mobile.png`、`cross-section.png`、`desktop-dark-infeasible.png`（以 headless Chromium 軟體 WebGL 擷取）。
