# 週期運動系列｜五模型 unlisted release（2026-12-29）

## 狀態

| 層次 | 狀態 |
| --- | --- |
| 工程交付 | 完成 |
| Unlisted release | 完成：可由網址進入；`noindex`；不在首頁、目錄、sitemap |
| 科學驗收 | **未完成**：有自動測試、數值交叉驗證與 AI 獨立複審；沒有真人科學審查 |
| 公開發布 | **未進行**：maturity 仍為 `prototype`，visibility 仍為 `unlisted` |
| 學習成效 | 未驗證：沒有學生試用 |

## 模型與網址（英文版加 `/en`）

| 編號 | 模型 | 網址 | 產品規格 |
| --- | --- | --- | --- |
| 12 | 等速圓周運動 | https://lab.kakau.tw/circular-motion | [ucm](ucm-product-spec.md) |
| 13 | 水平彈簧振子 | https://lab.kakau.tw/spring-oscillator | [spring](spring-oscillator-product-spec.md) |
| 14 | 旋轉圓盤 | https://lab.kakau.tw/rotating-disk | [disk](rotating-disk-product-spec.md) |
| 15 | 圓錐擺 | https://lab.kakau.tw/conical-pendulum | [conical](conical-pendulum-product-spec.md) |
| 16 | 傾斜彎道 | https://lab.kakau.tw/banked-turn | [banked](banked-turn-product-spec.md) |

## 合併與部署

| PR | 內容 | merge commit |
| --- | --- | --- |
| #61 | 共用 3D 舞台與頁面外殼 | b89d06a |
| #63 | 旋轉圓盤 | 820f861 |
| #64 | 圓錐擺 | b4a6033 |
| #62 | 傾斜彎道 | 7f4e0b6 |
| #59 | 等速圓周運動發布紀錄（文件） | 672aba7 |

Registry 與其測試的衝突取聯集解決。合併後 `672aba7` 除 `docs/` 外與合併前驗證的整合版本完全相同。

部署：Deploy workflow run 52513429769，`672aba7`，Worker 版本 `63bd6af1-3a2d-45bf-bbda-b61b92df49db`（19:46，UTC+8）。部署前版本：`a6f142d6-45ba-4d94-97e8-04b53c190560`（`11a966e`）。

回復：`npx wrangler rollback a6f142d6-45ba-4d94-97e8-04b53c190560`（需先登入 wrangler；三個新模型會一併消失，12、13 維持），或依相反順序 `git revert -m 1` 上述 #62、#64、#63、#61 的 merge commit 後重新部署。

## 驗證

- 整合版本：`npm test` 655/655；lint 0 error；全站跨瀏覽器 E2E（dev server）633 通過、17 失敗、2 跳過。
- 正式站（自動化，Chromium）：五模型中英文載入與 `noindex`、亮暗主題、滑桿、時間控制、分享與重設、方程式鎖定、三個 3D 模型的鍵盤／滑鼠鏡頭操作不改物理量、首頁與 sitemap 未列出、無資源 404 與主控台錯誤。
- 等速圓周運動的探索頁不產生分享連結（依其規格在進階分析頁），該頁分享另行查驗通過。
- 分時 smoke：19:56、20:01、20:06 三輪（UTC+8），每輪 65 項檢查與圓周運動補充檢查全部通過。

## 既有問題（本輪未追修）

- 全站 E2E 17 項失敗：electrostatic gate4b／gate5、fbd support removal、projectile formula fallback、solar layers、theme menu 12 項。同條件下合併前的 main 失敗 26 項且包含這 17 項。原因未調查。
- `tsc --noEmit` 4 個既有錯誤（`db/index.ts`、`worker/index.ts` 2 項、一個拋體 E2E spec）；lint 2 個既有 warning（`StandardAtmosphereLab.tsx`）。

## 後續工作

1. 版面一致化：圖層控制樣式、次要視圖按鈕位置、右欄順序。
2. 共通元件去重：彈簧 `ported/` 與 UCM、`periodic/explain` 與彈簧說明卡。
3. 手機 3D 效能（幀率、耗電）。
4. 實體裝置觸控與撥盤手感；畫布接管觸控的捲動行為。
5. 人工無障礙測試（螢幕報讀器、實體鍵盤流程）。
6. 真人科學審查。
7. 學生試用。

模型別限制：圓錐擺極短繩大角度時 3D 擁擠；彎道手機斜視圖的車與向量偏小、半徑經壓縮；圓盤沒有獨立的 N／mg 受力圖。各模型複審修正後未做第二輪複審。

## 後續部署：應用模型資訊架構與參考圓

PR #66（merge `63de750`）、#67 合併後部署：Deploy workflow run 52557708388，`3f407ed`，Worker 版本 `d641735c-d1ae-49e2-8dca-a53d9ab8f3b7`。回復：`npx wrangler rollback 63bd6af1-3a2d-45bf-bbda-b61b92df49db`。維持 unlisted／noindex。正式站自動化查驗（Chromium 桌機與手機、亮暗、中英，共 40 項）三輪通過；部署後第一次查驗有一次靜態資源 404，之後未再出現。
