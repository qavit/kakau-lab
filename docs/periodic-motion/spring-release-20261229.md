# 彈簧振子 unlisted 發布紀錄（2026-12-29）

狀態：**SPRING OSCILLATOR — UNLISTED RELEASE COMPLETE**。`prototype`／`unlisted`／`noindex`，首頁與 sitemap 沒有連結。
規格：[spring-oscillator-product-spec.md](spring-oscillator-product-spec.md)。

## 1. 版本

| 項目 | 值 |
|---|---|
| PR | [#57](https://github.com/qavit/kakau-lab/pull/57)，head `b9e79d7`，merge commit `11a966e` |
| 部署 | [Deploy run 52497214746](https://github.com/qavit/kakau-lab/actions/runs/52497214746)：lint、test、內建 smoke test 通過 |
| Worker 版本 | `a6f142d6-45ba-4d94-97e8-04b53c190560` |
| 正式網址 | <https://lab.kakau.tw/spring-oscillator>、<https://lab.kakau.tw/en/spring-oscillator> |
| 回復目標 | `54cefb19-16dd-4d4b-9acf-b3ffda45c198`（`df89807`，只有圓周運動） |

## 2. 回復方式

- 線上：`npx wrangler rollback 54cefb19-16dd-4d4b-9acf-b3ffda45c198`（本機未登入 wrangler，需先 `npx wrangler login`，或用 Cloudflare 儀表板）。
- 原始碼：`git revert -m 1 11a966e`，經 PR 合併後重新部署。沒有資料庫或儲存格式變更。

## 3. 發布前查核

| 檢查 | 結果 |
|---|---|
| `npm test` | 575／575 |
| `npm run lint` | 0 errors、2 個既有 warnings |
| `tsc --noEmit` | 4 個既有錯誤，與 `main`（`df89807`）逐行相同 |
| 彈簧 E2E（Chromium、Firefox、WebKit、手機模擬） | 28／28 |
| 圓周運動 E2E（Chromium 桌面與手機） | 116／116 |
| 全站 E2E（`desktop-chromium`，489 項） | 首輪 450 通過、37 失敗、2 略過（執行中電腦休眠）。醒著重跑 37 項：28 通過、9 失敗 |

剩下 9 項在 `main` 上都能重現：electrostatic-gate4b、gate5、fbd-support-removal（2）、projectile-formula-fallback、theme-menu（4，成員每次不同）。沒有本次新增的迴歸。

## 4. 正式站查驗

14 項分三輪（部署完成後立即、約 3 分、約 7 分）：中英文彈簧（播放、走紙、三振子、Δt、公式聯動、亮暗、`noindex`）、分享連結還原、圓周運動中英與進階分析與 legacy、首頁與主要模型頁、sitemap。三輪（18:08、18:12、18:16）皆無失敗、無 404、無主控台錯誤。

## 5. 共通設計規格第一次跨模型移植

[lab-interaction-patterns.md](../lab-interaction-patterns.md) 由圓周運動整理，彈簧是第二個採用者。

- **照用**：量的顏色語言、可鎖定的互動方程式與增減箭頭、解說模式、一次一個的次級視圖、時間與鏡頭控制、雙語寫法、觸控與 200% 文字要求。
- **差異**：彈簧有瞬時狀態量，改 x 或改參數是重新設定而非運動，需要揭露；舞台是多列直線軌道加走紙，手勢是甩放；主畫面保留精簡讀值表；多了能量量色。
- **結論**：規格可用於非圓周模型；元件層面尚不能直接共用（只有 `locale.tsx` 直接引用）。

## 6. 剩餘事項

- 技術債：`components/spring-oscillator/ported/` 與圓周運動元件去重（需兩邊一起改，另案）。
- 待驗證：實機觸控與甩放、實際聲音、幀率、螢幕閱讀器、獨立科學複審（收斂輪之後）、真人科學審查、學生試用。
- 390 px 手機上時間控制列的清除按鈕換行。
