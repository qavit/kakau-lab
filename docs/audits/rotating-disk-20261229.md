# 旋轉圓盤實作稽核（2026-12-29）

模型 `disk-kinetic-1`；規格：[rotating-disk-product-spec.md](../periodic-motion/rotating-disk-product-spec.md)。

## 結果

| 項目 | 結果 |
| --- | --- |
| `npm test`（含 production build） | 600／600 |
| `npm run lint` | 0 errors，2 個既有 warnings |
| `npx tsc --noEmit` | 只有 4 個既有錯誤 |
| E2E desktop-chromium | 15／15 |
| E2E firefox、webkit、mobile-chromium（`@cross-browser`／`@mobile`） | 18／18 |
| axe（亮、暗；探索、認識、兩個次級視圖） | 無 serious／critical |

E2E 以本機 dev server 執行。手機為 Playwright 的 Pixel 5 模擬。

## 科學驗證

- α ≠ 0 與反轉的獨立對照（`tests/rotating-disk-science.test.mjs`）：以另寫的旋轉系 RK4（含離心、科氏、歐拉項，步長 0.1 ms，不共用 `lib/science`）對照地面系積分器（1 ms）。案例：加速、強加速、切向項主導起滑、一起步即滑、急煞、反轉、κ = 0.5。自起滑起至離盤、停在盤上或 2 s，位置差皆 < 2 mm。
- 起滑時刻對照含切向項的解析式，差 < 2 ms。
- 靜止盤上滑行停止距離 v²/(2μk g)、起滑漸近式、κ = 0 直線、臨界兩側、參考值 ω_c、r_c。
- 限制：兩套積分器由同一位作者（AI）寫成，使用相同的物理假設；這是數值交叉驗證，不是科學假設的獨立審查。重新黏著後的再起滑沒有獨立對照。

## 與規格的差異

- g 採 9.80665 m/s²（原型為 9.8）。
- 需求以步內較快端的 |ω| 判定起滑與重新黏著。原規則只看步首值時，貼近臨界的案例 (r, μs, 比例) = (0.25, 0.4, 0.999) 在 dt = 1 ms 下會整個跳過起滑。
- 馬達角加速度上限可調（0.2–6 rad/s²，預設 1.2），κ 可調（0–1，預設 0.8），用來探索切向項與動摩擦假設。
- 撥盤只設定馬達目標轉速（沿用原型手感）；盤面不跟手。
- 「隨盤旋轉」以場景反轉 θ 呈現，與跟著盤轉的攝影機等價；不畫虛構力。地面路徑在此視角隱藏。
- 側視圖由同一場景的攝影機取得，沒有另做 N／mg 剖面力圖。
- 互動方程式的固定只約束方程式本身；撥盤與拖圓片視為重新設定。

## 參考來源核對

- MIT OCW 8.01SC 第 9 章：以 PDF 文字確認章名與例 9.6（轉盤上的硬幣，臨界角速度）。
- arXiv:2008.09658：只讀摘要頁，確認題目、作者與「定值摩擦力、反向於相對盤面速度」的假設。

## 未驗證

實機觸控與撥盤手感、手機 GPU 上的幀率與效能、螢幕閱讀器、真人科學審查、學生試用。臨界轉速約 1% 內的結果對步長敏感，未逐點驗收。200% 文字以根字級 200% 模擬。

## 技術債

- `components/stage3d`：可拖曳群組內若含 `THREE.Line`，Line 的預設拾取門檻（1 世界單位）會使整個畫面都拾中該物件。本模型將線的 `raycast` 停用；建議在共用層處理。
- 彈簧路由的 CSS（`.sx` 通用規則）與 `ported/*` 仍由本頁借用。

## 截圖

[桌面亮色](rotating-disk-20261229/desktop-light.png)、[桌面暗色](rotating-disk-20261229/desktop-dark.png)、[旋轉參考系俯視](rotating-disk-20261229/desktop-rotating-frame-top.png)、[手機](rotating-disk-20261229/mobile.png)。
