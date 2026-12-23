# Atomic Orbital Explorer

2026-12-24｜狀態：**P0 MVP 與 P0.1 介面精修完成，待 Owner 檢視、科學與教學審查。未合併、未部署。**

| 內容 | 位置 |
|---|---|
| MVP 狀態、操作、驗證、效能 | 本頁 |
| 科學模型與取樣定義 | [science-spec.md](science-spec.md) |
| 渲染選型 | [rendering-decision.md](rendering-decision.md) |
| 三種教學模式、P1 順序 | [product-design.md](product-design.md) |
| BookSmith 互通 | [booksmith-interop.md](booksmith-interop.md) |
| Prior Art 與授權（Phase 0） | [prior-art.md](prior-art.md) |

## 決策紀錄

- **產品關卡**：舊 Hydrogen PR（46、47、50、51）關閉時註明，新提案須通過新的產品與產能關卡。Owner 於 2026-12-23 核准本模組進入 MVP，用途是高中化學的原子軌域探索。Repo 內沒有另立的產能文件；P1 依工作包拆開，不影響 P0 驗收。
- **不重啟舊實作**：沒有取用上述 PR 的任何程式。`/hydrogen` 的 Bohr 原型沒有改動，本模組只共用 main 上的 `lib/science/hydrogen.ts` 常數。
- **已定案**：預設點雲、單色機率模式、符號另行開啟（橘／藍）、等值面 90%。
- **路由**：`/chemistry/orbitals`，比照同樣待教師驗收的 Lewis Studio：`noindex`，不列入 registry、catalog、sitemap。Phase 0 的 `/atomic-orbitals-poc` 已移除。

**合併後的影響：** 部署由 `deploy.yml` 手動觸發，合併不會自動上線。但之後任何一次部署都會包含此頁，知道網址的人就能開啟。

## 操作

```bash
npm run dev
```

開啟 <http://localhost:3000/chemistry/orbitals>。

| | |
|---|---|
| ![2px 點雲](screenshots/desktop-2px-cloud.png) | ![100 次取樣](screenshots/desktop-2px-100-samples.png) |
| 預設畫面，全部展開 | 只取 100 次：長條與理論差距很大 |
| ![3px 剖開](screenshots/desktop-3px-cutaway.png) | ![深色主題](screenshots/desktop-3pz-sign-dark.png) |
| 3p_x 等值面剖開，內外兩層符號相反 | 深色主題，3p_z 波函數符號 |

## P0.1 介面精修

中英文名稱（原子軌域探索器／Atomic Orbital Explorer）與路由不變。三維視圖標題旁固定顯示「氫原子模型（H，Z = 1），單電子系統」，專注觀察時也在。

### 修改前後（左前、右後）

| 桌面 1440×900 | 放大／專注 1280×720 |
|---|---|
| ![桌面前後](screenshots/compare-desktop.png) | ![專注前後](screenshots/compare-focus-1280.png) |
| **平板 820×1180** | **手機 390×844** |
| ![平板前後](screenshots/compare-tablet.png) | ![手機前後](screenshots/compare-mobile.png) |

### 工作區

| 左側收合 | 右側收合 |
|---|---|
| ![左側收合](screenshots/desktop-left-closed.png) | ![右側收合](screenshots/desktop-right-closed.png) |
| **兩側收合** | **專注觀察** |
| ![兩側收合](screenshots/desktop-both-closed.png) | ![專注觀察](screenshots/desktop-focus.png) |

- 工作區上方的「軌域」「分析」各控制一側面板。軌域面板收合時，旁邊出現單行選單，仍可選全部 14 個軌域。
- 兩側都收合時，控制項移到三維視圖旁，兩者同在首屏。
- 「專注」先收合兩側並隱藏頁首，仍可再打開面板。離開後回到原本的配置。
- 三個殼層與兩張圖各自收合。收合的殼層若含目前軌域，標題會寫「目前 2pₓ」。
- 平板與手機預設收合軌域面板，展開時出現在按鈕下方（[手機截圖](screenshots/mobile-390-selector.png)）。

### 三維視圖

- **標籤裁切**：舊版標籤的位置與大小跟著縮放，正對軸向時約放大到 1.1 倍就會碰到邊緣。現在標籤固定像素大小，超出安全範圍時沿軸退回。1 倍時未重現裁切。
- **比例尺**取代「刻度」文字，縮放後仍正確。
- **推薦視角**：略為傾斜地正對波瓣所在平面。只在按下時套用，切換軌域不會轉動鏡頭。
- 截面平面外框可單獨關閉；「剖開」移到三維視圖旁。
- 面板改變大小時，畫布在同一影格重畫。

### 科學狀態不受版面影響

e2e 先選 3p_x、20,100 次取樣、固定尺度、推薦視角與 1.2 倍縮放。接著收合左右面板、殼層與圖表，進出專注觀察，再改三種視窗大小。期間以下各項都完全相同：取樣數、直方圖、相機方向與縮放、軌域與顯示設定、送往 worker 的計算次數、三維畫布元素。連續取樣時收合面板，取樣也不會中斷。

## P0 進度

| 工作包項目 | 狀態 |
|---|---|
| 1. 軌域選擇器 | 完成。n ≤ 3 共 14 個，依殼層 → 副殼層 → 軌域排列 |
| 2. 顯示模式 | 完成。「波函數符號」開關同步三維與截面，不改變取樣 |
| 3. 取樣實驗 | 完成。+1 至 +10,000、連續、暫停、清空、四種速率、直方圖、可關閉的理論曲線。上限 100,000 次 |
| 4. 三維操作 | 完成。正投影、等角與三個軸向視角、專注觀察、固定尺度、鍵盤旋轉縮放。切換軌域時視角與尺度不變 |
| 5. 正式 UI | 完成。沿用 C2 樣式、共用抽屜與說明視窗；種子、數值誤差與完整參數收進「進階」，色階設定收在截面圖內 |

## 驗證

| 檢查 | 結果 |
|---|---|
| `npm test`（build＋unit） | 530／530，其中軌域 30 項 |
| 軌域 e2e | 26／26（桌面 Chromium 24、手機模擬 2；production build），另 Firefox、WebKit 各 1 |
| 其他既有 e2e | 373 項中 2 項失敗，都是靜電模型的測試，在 `main` 上同樣失敗（見下）；另有 2 項依測試設定略過 |
| Lint | git 管理範圍內 0 錯誤 |
| 可及性 | axe WCAG 2.1 A/AA：主畫面、抽屜、說明視窗，亮暗色皆 0 違規；選軌域、開關、對話框與 3D 旋轉可只用鍵盤。收合按鈕有 `aria-expanded`／`aria-controls`，操作後焦點留在原處 |

既有 e2e 的判讀（production build，另以 dev server 補測）：

- `electrostatic-gate4b:101`、`electrostatic-gate5:28`：P0 時已在 `main` 上確認同樣失敗，與本模組無關，未處理。
- 干涉模型 10 項使用只在開發環境提供的測試頁，production 會回 404；在 dev server 上全部通過。
- 使用同一 `viewport.ts` 的既有模型，測試全部通過。

本機直接執行 `npm run lint` 若失敗，請先看錯誤是否來自 git 忽略的 `.claude/worktrees/` 建置產物。

Phase 0 的科學測試全部保留。兩項隨產品改動而改寫：「production 回 404」改為「`noindex` 且不在目錄」；「切換軌域會移動截面」改為「自動跟隨或固定」。

MVP 新增的科學檢查：

| 項目 | 結果 |
|---|---|
| 完整性 | 恰為 n ≤ 3 的 14 個 (n, ℓ, 分量) 組合 |
| 3p | 三維直接積分為 1（容差 2e-3）；徑向節面 6 a₀ 且兩側變號；奇宇稱；三者互為旋轉。ψ 與 Python 參考解差異 ≤ 1e-12，90% 門檻密度相差 ≤ 0.02% |
| 同副殼層 | 徑向分布完全相同；不同種子的兩組各 20,000 點通過雙樣本 K–S（0.1% 臨界值） |
| 切換顯示 | 符號、截面、尺度、點數等選項不會進入計算請求；重算後的座標逐位元相同 |
| 分批與一次取樣 | 逐位元相同；每一段增量各自通過 K–S；相鄰兩次的距離沒有相關 |
| 直方圖 | 長條面積加圖外比例為 1；10 萬次時每格都在 5σ 內；樣本變 100 倍，與理論的差距約縮為 1/10 |
| 3D 與截面 | 等值面落在截面上的頂點，全部位於截面輪廓 2 像素（邊長的 0.5%）內 |

瀏覽器與裝置：

| 環境 | 狀態 |
|---|---|
| 桌面 Chromium | 完整 e2e |
| Firefox、WebKit（Playwright 內建版本） | 主要流程：選軌域、取樣、符號、等值面、視角 |
| 手機版面與觸控（Chromium 模擬 390、320 px） | 版面、44 px 目標、觸控旋轉與點按 |
| 實體 iPhone、iPad、Android、正式版 Safari | **未測** |
| 螢幕報讀器、低階 GPU、學生試用 | **未測** |

## 效能

環境：Apple M4、16 GB、Darwin 25.6.0、Chromium 153 headless、Metal GPU、**production build（本機 `vinext start`）**。各 18 次切換、120 幀拖曳。資料在 [performance.json](performance.json)。

| 1440×1000 @2x | Worker（中位／最大） | 點擊到繪製（中位／最大） | 拖曳影格（中位／p95） |
|---|---|---|---|
| 點雲，顯示 20,000 | 24／31 ms | 49／65 ms | 16.7／16.8 ms |
| 點雲，每秒累積 10,000 | — | — | 16.7／16.8 ms |
| 點雲，顯示 100,000 | 24／30 ms | 49／66 ms | 16.7／16.7 ms |
| 90% 等值面 | 141／181 ms | 165／216 ms | 16.7／16.7 ms |

- 影格受 60 Hz 上限限制，只能說這次沒有掉幀。
- 390×844 @3x、主執行緒降速 4 倍時，點擊到繪製中位數為 80 ms（點雲）與 184 ms（等值面）。GPU 與 worker 仍是桌機速度，**不代表手機結果**。
- Phase 0 量的是 development build，兩次數字不能直接相比。
- 畫面靜止時不重繪。

重跑方式寫在 `measure-performance.mjs` 開頭。

## 程式位置

- `lib/science/orbitals/`：波函數、機率門檻、取樣、直方圖、截面。無 Three.js、React。
- `lib/render/`：`marchingTetrahedra.ts`；`viewport.ts` 新增可選的正投影相機，既有模型不受影響。
- `models/orbitals.ts`：軌域目錄、實驗狀態。
- `components/orbitals/`：worker、場景、選擇器、圖表、介面。

## 待審查與決定

P0.1 留給 Owner 的設計問題：

- 桌面預設要不要改成只開軌域面板？目前兩側都開，1440×900 下三維視圖較小，取樣按鈕在首屏外。
- 收合配置要不要記住？目前重新載入就回到預設。
- 平板與手機的「軌域特徵」只在展開面板（手機為「進階」）時看得到，是否要常駐？

其他：

1. 科學審查：[science-spec.md](science-spec.md) 與畫面「怎麼看」的文字。
2. 實體 iPhone 與 Android 各測一台。
3. 通過後的 registry 編號、成熟度與可見度。
4. BookSmith 1s、2s 電子雲圖使用壓縮密度的問題，見 [booksmith-interop.md](booksmith-interop.md)。
