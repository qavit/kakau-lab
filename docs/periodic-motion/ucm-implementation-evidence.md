# UCM 首件：實作證據（工程候選，非 Gate／Release）

分支 `feat/circular-motion-ucm`（基於 `origin/main@4673350`），實作 commit 見 `git log`（最後一個程式 commit：`7066c88`）。**未 push、未開 PR、未 merge、未部署。** 路由 `/circular-motion`、`/en/circular-motion`；registry 第 12 號，`prototype` × `unlisted`，頁面 `noindex`，不在 sitemap／catalog。

## 實跑結果

| 項目 | 指令 | 結果 |
| --- | --- | --- |
| Lint | `npx eslint . --ignore-pattern dist --ignore-pattern .next --ignore-pattern ".claude/**"` | 0 errors；2 個既有 warnings（`StandardAtmosphereLab.tsx`） |
| Build + unit | `npm test` | build 成功；**516 / 516**（既有 500＋新增 16：科學 7、狀態／分享／導學 8、registry 1） |
| UCM E2E | `BASE_URL=http://localhost:3000 npx playwright test tests/e2e/circular-motion.spec.ts --project=desktop-chromium` | **20 / 20**（dev server、Chromium）；其中 17 項重複執行 2 次亦全過 |
| axe | 同上，`@a11y` 測試 | 亮色／暗色 × 自由／任務／理論對話框，無 serious／critical |
| 科學 spike | `node docs/periodic-motion/ucm-contract-spike.mjs` | 通過（216 狀態；其他四模型公式抽查） |

證據截圖（1366×768、390×844、360×800；自由、比較、任務預測）：`docs/periodic-motion/evidence/`。

## 實作中發現並修正的缺陷

1. **半徑滑桿格點漂移**：固定 v 模式下 `min` 隨速度改變，使滑桿步進格點錯位（輸入 2.0 得 2.03，ω 顯示 3.93）。改為把 `min` 上取整到 0.1 格點；E2E 以 ω=4.00 檢驗。
2. **Δt 滑桿無法精確取到週期**：無法驗證 Δt=T 的混疊。新增「Δt = T/2」「Δt = T」兩個按鈕（週期超出 Δt 範圍時停用並說明）。
3. 手機版固定傳輸列過高會遮住內容：改為緊湊兩列。

## R01–R12（本件，依證據分級；0 項宣稱完整 PASS）

| 契約 | 狀態 | 證據／缺口 |
| --- | --- | --- |
| R01 | PARTIAL | 自由探索／探索任務／理論入口、分享、語言、外觀；無「模型與理論」獨立頁（只有對話框） |
| R02 | PARTIAL | 四視口無水平溢位、畫布在首屏上半、播放鈕可達（E2E）。**缺口**：手機上任務卡在畫布之下，需捲動；一至兩次操作可達性未量測；無真機、200%/400% |
| R03 | PARTIAL | 視窗內放大／Esc 退出，參數與時間保留；**未使用 Fullscreen API**（因此無失敗替代需求）；無視角復位（本模型無縮放／平移） |
| R04 | PARTIAL | 分享 v1：只含起始設定，開啟暫停於 t=0，失敗回預設並說明（單元＋E2E）；跨模型版本相容策略僅為「不同版本一律拒絕」 |
| R05 | **NOT DONE** | 本件未做匯出（原規劃允許延後） |
| R06 | PARTIAL | `/en/circular-motion` 的介面、任務、理論、錯誤皆有英文，切換保留起始設定；**未驗** ruby、長英文 specimen、英文版畫面截圖 |
| R07 | PARTIAL | 一項完整活動（預測→觀察→解釋→完成），答案防洩（預測前不顯示加速度與比較）已測；缺「改條件」的程式化步驟（只在結語文字提示）、無學生觀察 |
| R08 | PARTIAL | 兩時刻比較（模型專屬）；無「保留一次參考結果」 |
| R09 | PARTIAL | 理論頁列方程、假設、單位、範圍、差分極限；來源引用未列 |
| R10 | PARTIAL | 控制可用鍵盤；質點為 slider 可用方向鍵；非純色編碼（線型＋字母標籤）；axe 通過。**未做**真實輔助技術、200%/400% zoom、完整鍵盤任務走查 |
| R11 | NOT VERIFIED | 分享錯誤可理解；無代表裝置效能基線，無載入／匯出失敗流程 |
| R12 | PARTIAL | 三層分離（science／models／components）、CI 綠燈待分支推送後才有；本機 lint／build／unit 通過；registry 斷言 `prototype`/`unlisted`/noindex |

## 未驗證／未做

- 未重跑全套 E2E；未跑 `mobile-chromium` 專案、Firefox／WebKit、production build 版 E2E。
- 未推送，因此尚無 GitHub CI 結果。
- Owner 不看提示的操作驗收（`README.md` §5 checklist）**尚未進行**，也沒有學生觀察。
- 本件沒有改任何既有共通元件（`LabInfoDialog`、`ThemeToggle`、`lab-c2.css` 皆原樣重用）；`useElementSize` 未使用（SVG 以 viewBox 縮放）。
- 第二 consumer 判斷：本件**沒有新增任何共通抽取**；2D SVG 箭頭（`Arrow.tsx`）與 Projectile／Doppler 的本地版本形成第三份，是下一個抽取候選，須等圓錐擺或 SHM 成為實際 consumer 再決定。
