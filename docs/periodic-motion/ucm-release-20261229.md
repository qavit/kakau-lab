# UCM Final UI Polish & Release Closeout — Review Package（2026-12-29）

狀態：**UCM — UNLISTED RELEASE COMPLETE**（2026-12-29 部署，見第 9 節）。未改 maturity／visibility。
以下第 1–8 節是發布前的驗收紀錄。
規格：[ucm-product-spec.md](ucm-product-spec.md)。前一輪：[ucm-integration-20261229.md](ucm-integration-20261229.md)。本輪前回復點：`checkpoint/ucm-b48f8df`。

## 1. 最終驗收路線（約 5 分鐘）

`npm run dev -- --port 3217` 後開 `http://localhost:3217/circular-motion`。

1. （1 分）認識物理量五頁各點一次：版面、分頁樣式、公式間距與讀值層級。
2. （1 分）自由探索 →「角位移與弧長」：暫停、重設起點、把 ω 拉成負值、逐步前進——弧應順時針增長。
3. （1 分）「角速度與切線速率」→ 加第二質點 → 等速率：拉滑桿，確認兩球 v 一直相同。
4. （1 分）右上 EN：英文版走一頁概念與一個自由探索分頁。
5. （1 分）手機寬度或實機看一頁；切換亮／暗色。

## 2. 本輪改動

**版面**：較矮的頁首與控制列（觸控仍 44px）、底線分頁、次要按鈕去框、卡片去陰影、時間區去底色、公式間距收緊、鎖定圓底改為不佔寬度、讀值字重降一級、200% 文字下時間軸與比較表不溢出。
正式頁上的「總覽」「對照 A」入口在前一輪已只留給開發原型；原型路由保留。

**英文版**：探索頁完整英文；`/en/circular-motion` 改為探索頁，工作區移到 `?view=advanced`（分享連結不變）。

**修正**

| 問題 | 來源 | 處理 |
|---|---|---|
| 順時針時自由探索弧長算成 2π − 實走角 | 獨立 Agent 複審 | 沿轉動方向量，含回歸測試 |
| 累積路程未註明半徑 | 同上 | 註明 R |
| Δt 只印 1 位，「=」兩邊不成立 | 同上 | 印 2 位，不成立時用 ≈ |
| 雙質點圖裁掉長箭頭 | 同上 | 擴大視框 |
| 靜止時週期滑桿仍顯示秒數 | 同上 | 顯示「靜止」 |
| 等速率鎖下滑桿上限忽略另一球 | 同上 | 依較小半徑 |
| 兩把弧長尺各自正規化，看起來一樣長 | 同上 | 同一公尺比例 |
| 帶號 Δθ 寫成 Δθ = s/R | 同上 | 改 \|Δθ\| |
| 超出分享範圍時進階分析靜默用預設值 | 同上 | 連結標「（預設值）」 |
| Δv 說明在 ω = 0 時仍說指向圓心 | 同上 | 改述 Δv = 0 |
| 快撥手勢偶發失效 | 測試 | 固定方向拖曳在某些相位是徑向；放開事件延遲會丟掉快撥。兩者已修，重跑 40／40 |

## 3. 科學複審（三種驗證分開記）

- **數值交叉檢查**：`evidence/ucm-relations-crosscheck.py`，24 組配對、288 請求，零分歧（與實作同一作者）。
- **獨立 Agent 唯讀複審**：另一個 Agent 不改工作區，檢查公式、自由度與鎖定、零值／退化、方向與純量向量、度／弧度、時間量、示意比例；求解器 36,748 組隨機案例未發現錯誤，其他發現見上表。**修正後未再送複審**（修正由自動測試與截圖檢查）。瀏覽器畫面、英文文案、進階工作區不在其範圍。
- **真人科學審查**：**尚未進行。**

## 4. 工程驗證

| 檢查 | 結果 |
|---|---|
| Type check（`components`／`app`／`lib`） | 0 錯誤；`db`、`worker`、一支 projectile spec 的既有錯誤不在本件 |
| `npm run lint` | 0 errors、2 既有 warnings（StandardAtmosphereLab） |
| `npm test`（production build＋unit） | 545／545 |
| UCM E2E，Chromium 桌面＋mobile | 116／116（含新增英文與順時針弧長測試） |
| UCM E2E，Firefox／WebKit／Pixel 5 模擬 | 227 通過、7 失敗（既有） |
| 全站 E2E | 475 通過、2 skipped、12 失敗（全在其他模型） |
| axe（中／英 × 亮／暗 × 1440／390，各概念、次級視圖、自由探索） | 無違規 |
| Console／hydration，正式路由三引擎 | 無錯誤 |
| 截圖腳本（含 820 px、200% 文字） | 無 console 錯誤；`evidence/ucm-release-20261229/` |

**既有失敗與殘餘風險**

- 全站 12 項：electrostatic-gate4b、gate5、fbd-support-removal、projectile-formula-fallback、solar-layers、theme-menu 7。同一批規格在 `main`（5934121）跑出 14 項失敗、涵蓋相同類別；theme-menu 成員兩邊浮動。影響限於該些模型；本分支改到共用的 `ThemeToggle` 僅為英文版冒號。
- 跨瀏覽器 7 項：Firefox／WebKit 測試環境不支援剪貼簿權限（分享）、WebKit 關閉理論對話框後焦點不回按鈕、legacy 路由 WebKit hydration 訊息。前一輪已在改版前版本重現。其中焦點一項影響 WebKit 鍵盤使用者（進階分析與 legacy）。

## 5. 未驗證與已知限制

- **沒有實機**（觸控、雙指縮放、Safari/iOS）與**螢幕閱讀器**測試。
- 學習效果未經任何學生驗證。
- 週期概念頁：ω 滑桿標示到 ±4π，但低於 0.785 rad/s 會貼齊；T > 30 s 時滑桿停在 30、文字顯示實值。
- 「速度變化量」的「之前」虛影假設過去的 ω 與目前相同（拖曳剛改過 ω 時是示意）。
- ω = 2 的加速度概念圖箭頭穿過圓心（示意比例）。
- 探索頁沒有分享按鈕與理論對話框（在進階分析）；匯出（R05）未做。
- 手機五個概念頁需捲動（390×844：約 1260–1850 px）。

**發布阻塞：無**（以維持 `unlisted`／`noindex` 為前提）。若要公開列出或索引，建議先完成真人科學審查與實機測試。

## 6. PR、部署與回復計畫（發布前版本）

1. `git push -u origin feat/circular-motion-ucm`，開 PR 到 `main`；CI 跑 lint 與 `npm test`。
2. PR 說明列出：`/en/circular-motion` 行為改變、三個 noindex 原型路由一併上線、上述限制。
3. merge 後由 Owner 手動觸發 GitHub Actions → Deploy（merge 不會自動部署）。
4. 部署前記下目前版本：`npx wrangler deployments status`。
5. 內建 smoke test 不含本件，部署後手動確認 `/circular-motion`、`/en/circular-motion`、`?view=advanced`、一條舊 `?s=` 連結、`/circular-motion/legacy`。
6. 回復：`npx wrangler rollback <version-id>`（線上）；`git revert` 該 merge（原始碼）。本件沒有資料庫或儲存格式變更。

公開程度變更（移除 `noindex`、改 `visibility`／`maturity`）不在本計畫內，需另行決定。

## 7. 紀錄

- 本輪經過時間：約 2.5 小時（04:26 前一提交後至收尾，含測試執行）。Agent 純執行時間：未分開計量。
- Owner 介入時間：
- 返工：版面精簡造成 3 項測試失敗（手機舞台位置、觸控目標、按鈕樣式選擇器衝突）後修正；時間成本未分開計量。

## 8. 正式收尾（2026-12-29）

- Owner 已核准整合版本與 PR #58。部署紀錄以 GitHub Actions 的 Deploy 執行紀錄為準。
- 收尾複核（本機）：正式中英路由、進階分析、legacy、亮暗、時間控制、公式鎖定、第二質點、舊分享連結，以及複審修正（順時針弧長、半徑註記、靜止週期、|Δθ|、等速率上限），全部通過。
- 部署會一併帶出 `main` 上尚未部署的 #54（干涉公式版面）與 #55（外觀選單 200% 文字）。
- 回復目標：部署前版本 `76127eb6-a9b7-4c94-8900-dd33e38a2c71`（commit `c17159b`，2026-12-10）。本機未登入 wrangler，需先 `npx wrangler login` 或用 Cloudflare 儀表板。
- 剩餘驗收：真人科學審查、實機（含 iOS Safari）、螢幕閱讀器、學生使用、匯出（R05）。

## 9. 發布結果（2026-12-29）

| 項目 | 值 |
|---|---|
| PR | [#58](https://github.com/qavit/kakau-lab/pull/58)，head `b0467f1`，merge commit `df898077` |
| 部署 | [Deploy run 52487806534](https://github.com/qavit/kakau-lab/actions/runs/52487806534)，lint、test、內建 smoke test 通過 |
| Worker 版本 | `54cefb19-16dd-4d4b-9acf-b3ffda45c198` |
| 正式網址 | <https://lab.kakau.tw/circular-motion>、<https://lab.kakau.tw/en/circular-motion> |
| 回復目標 | `76127eb6-a9b7-4c94-8900-dd33e38a2c71`（`c17159b`）：`npx wrangler rollback <id>`（需先登入） |
| 一併上線 | #54、#55 |

正式站 smoke：中英路由、進階分析、legacy、亮暗、時間控制、公式鎖定、第二質點、舊分享連結與複審修正；首頁與主要模型頁回 200；sitemap 與首頁沒有本件連結，兩頁 `noindex`。

**部署後第一次執行**：`/circular-motion` 首次載入時 `assets/LensExplorer-BRaXhLW9.js` 回 404，畫面出現元件載入錯誤；數分鐘後該檔連續 10 次回 200，完整檢查重跑 3 次零失敗。推定是部署剛完成時的邊緣傳播（推論，未證實）。之後部署若再出現，需另行處理。

剩餘驗收：真人科學審查、實機（含 iOS Safari）、螢幕閱讀器、學生使用、匯出（R05）。
