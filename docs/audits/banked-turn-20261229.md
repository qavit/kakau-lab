# 傾斜彎道｜實作稽核（2026-12-29）

`/banked-turn`、`/en/banked-turn`，Registry 16，unlisted／noindex。產品規格：[banked-turn-product-spec.md](../periodic-motion/banked-turn-product-spec.md)。模型版本 `bank-static-1`。

## 結果

| 項目 | 結果 |
| --- | --- |
| `npm test`（含 production build） | 606／606（其中傾斜彎道 20） |
| `npm run lint` | 0 errors，2 個既有 warnings |
| `tsc --noEmit` | 4 個既有錯誤，本模型 0 |
| E2E `tests/e2e/banked-turn.spec.ts` | 30／30（Chromium 桌面、Firefox、WebKit、手機模擬；Firefox 與 WebKit 只跑 `@cross-browser`） |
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
- 3D 中半徑以壓縮比例（3 + r/50）顯示，路寬與車身放大；角度與力方向為真實值，力共用一個自動縮放比例尺（頁面理論段落已寫明）。

## 已知問題與技術債

- 手機上 3D 舞台內的向量偏小，俯視時鉛直力投影重合；徑向截面視角最清楚。
- 摩擦力很小時箭頭很短（依比例），以標籤與數值辨識。
- 側視圖中路堤側壁遮住部分路面。
- 時間列沒有 disabled 介面，本頁以 `fieldset disabled` 停用。
- 解說詞彙為本模型自有一份；`sx` 通用樣式仍匯入 `spring-oscillator.css`。

## 未驗證

實體手機與平板、觸控拖曳與雙指手勢、實機幀率與效能、螢幕閱讀器、真人科學審查、獨立 AI 複審（本次實作未做）、學生試用。

## 截圖

`banked-turn-20261229/`：`desktop-light.png`、`desktop-dark.png`、`mobile.png`、`cross-section.png`、`desktop-dark-infeasible.png`（以 headless Chromium 軟體 WebGL 擷取）。
