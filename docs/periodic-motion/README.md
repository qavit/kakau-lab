# 週期運動系列：Scientific Model Map 與 UCM 工程就緒包（2026-12-12，Stage 0）

> 2026-12-29：五個週期運動模型皆已 unlisted 發布，現況見 [periodic-series-release-20261229.md](periodic-series-release-20261229.md)。

> 2026-12-29：UCM 現行規格 [ucm-product-spec.md](ucm-product-spec.md)，發布紀錄 [ucm-release-20261229.md](ucm-release-20261229.md)。以下為 Stage 0 歷史內容。

狀態：**規劃與技術證據，不是實作**。未改任何產品程式、registry、測試或部署。本文件只含科學與工程技術內容；產能、人力、策略判斷留在 Notion，不放公開 repo。
基準：`main` = `origin/main` = `4673350`（fix(interference): contain enlarged summary formulas (#54)）。

證據分級沿用契約：**已驗證**（本輪指令實跑或讀檔）、**歷史回報**（既有文件宣稱、本輪未重驗）、**推論**、**未核實**。

## 1. 已驗證的基準事實（本輪實跑）

| 項目 | 結果 |
| --- | --- |
| `git rev-parse origin/main` | `4673350`；本機 main 已 fast-forward 至此（無本機未提交變更） |
| `npm test`（build + unit） | 500 / 500 pass |
| `npm run lint`（排除 `.claude/**`） | 0 errors、2 既有 warnings（`StandardAtmosphereLab.tsx`） |
| `npm run lint`（不排除） | **169 errors**：全部來自 `.claude/worktrees/awesome-joliot-3a50c3`（被 git 忽略的殘留 worktree，1.6 GB，detached 於 `3673028`），不是 main 的問題，但會讓裸跑 `npm run lint` 失敗 |
| GitHub CI | `4673350` 與 `c17159b` 的 CI 皆 success（`gh run list`） |
| Deploy | 最近一次 Deploy workflow：2026-12-10T16:43Z，`c17159b`，success。**其後沒有 Deploy run，所以 #54 (`4673350`) 尚未部署** |
| E2E | 本輪**未**重跑；`docs/qa/.../release-2026-12-11.md` 記錄 main 上 13 個既有失敗（歷史回報） |

## 2. Model Map（五模型）

共同記號：g = 9.80665 m/s²（可由 Lab 設定改變，須作為參數）；θ 為角度；所有「須成立」條件都要成為 science 層的可測 predicate，而不是 UI 層的 clamp。

### 2.1 UCM 運動學

- **Learning questions**：速率不變為何有加速度？v、a 方向為何隨位置改變？a 為何指向圓心？半徑加倍時，固定 v 與固定 ω 兩種情況 a 各如何變？
- **Assumptions**：質點、平面、圓心固定、ω 為常數（無切向加速度）、純運動學（不問力從哪來）。
- **Equations**：θ(t)=θ₀+ωt；r=R(cosθ, sinθ)；v=ωR(−sinθ, cosθ)；a=−ω²r；|v|=|ω|R；a_c=v²/R=ω²R；T=2π/|ω|。ω 有號：正＝逆時針。
- **Independent parameters**：R、θ₀、t，以及「驅動量」二選一（ω 或 v），第三個永遠是導出值。
- **Derived**：v、a_c、T、f、弧長 s=Rωt、位移弦長。
- **Constraints**：R>0、有限；|ω| 有教學上限（避免單步角位移 >π 造成動畫混疊，影響的是播放，不是解析值）。
- **Degenerate**：ω=0（靜止，T 無限，a=0）；R→0；Δt=kT（兩時刻速度相同，Δv=0，有限差分失去意義，須明示）；Δt=T/2（Δv=−2v）。
- **Failure conditions**：本模型沒有「失效」，只有播放混疊與數值顯示極端值。
- **Regression tests**：v=ωR、a=ω²R、a=v²/R、r·v=0、v·a=0、a=−ω²r、週期、|Δv|=2v·sin(Δθ/2)、Δv 方向沿中點 −r、前向差分 a_avg 以一階收斂到 a（相對誤差≈ω·Δt/2）。**已由 `ucm-contract-spike.mjs` 在 216 個狀態與 6 個 Δt 驗證通過。**
- **Representations**：圓周＋三向量（r、v、a）；向量平移到共同起點的 hodograph；x(t)、y(t) 時序圖（為 SHM 預留）。
- **Interaction grammar**：拖曳角位置（θ₀/當前相位）、參數輸入、兩個時刻標記 t₁、t₂、時間游標。
- **Capability consumers**：Transport、Parameter、Vector renderer、Linked views（圓↔圖）、Guided。

### 2.2 圓錐擺

- **Learning questions**：質點為何不會往下掉？張力為何大於 mg？轉快時為何擺角變大？質量改變時擺角變不變？
- **Assumptions**：理想細繩、質點、無阻力、穩態（已達圓周運動，不模擬啟動過程）、g 固定。
- **Equations**：T cosθ=mg；T sinθ=mω²r；r=L sinθ ⇒ **ω²=g/(L cosθ)**；T=mg/cosθ=mω²L；tanθ=v²/(g r)；週期 T_p=2π√(L cosθ/g)。
- **Independent parameters**：L、m、g，加上**唯一**一個控制量：θ **或** ω（不是兩者）。θ 與 ω 由上式互相決定，是本模型最容易做錯的地方：若兩者各自有滑桿，必有一個是假的。建議以 θ 為主控制（連續、有界 0<θ<90°），ω 為導出；另提供「給定 ω 求 θ」模式，此時須檢查可行性。
- **Derived**：r、h=L cosθ、v、a_c、T_tension、週期、水平合力＝向心力。
- **Constraints / feasibility**：給定 ω 時，圓錐解存在 ⇔ **ω>√(g/L)**；θ→90° 需 ω→∞、T→∞。
- **Degenerate**：θ→0（ω→√(g/L)，r→0）；θ→90°（不可達）；m 不影響 θ、ω（質量無關，常見迷思，應成為探索點）。
- **Model failure**：ω≤√(g/L) 時**沒有圓錐穩態**，系統只剩懸垂靜止解（θ=0）。UI 必須呈現「此 ω 下無圓錐運動」的狀態，不能 clamp 到一個看似合理的 θ。張力超過繩強度（若提供選用上限）時繩斷，運動變為拋體——先不做。
- **Tests**：θ→ω→θ 往返；T=mω²L 與 T=mg/cosθ 一致；垂直方向合力零；水平合力＝mω²r；可行性邊界兩側。
- **Representations**：側視圖（繩、重力、張力、合力＝向心方向）、俯視圖（圓、v、a）、力的分解（FBD＋分量）。
- **Interaction grammar**：拖曳擺球改 θ（直接操作）、ω 顯示；固定量切換。
- **Consumers**：FBD（單質點、二力、水平合力）、Vector decomposition、Linked views（側／俯）、Constraint indicator。

### 2.3 旋轉圓盤上的物體

- **Learning questions**：什麼提供向心力？摩擦力一定等於 μmg 嗎？轉太快會往哪裡飛？質量重要嗎？
- **Assumptions**：物體與圓盤同步（無滑動）、ω 常數（先不做角加速）、N=mg、靜摩擦係數 μₛ（動摩擦 μ_k 僅於滑動後才使用）。
- **Equations**：所需摩擦力 **f_req=mω²r**（指向圓心）；上限 **f_max=μₛmg**；不滑條件 f_req≤f_max ⇔ **ω²r≤μₛg**；臨界 ω_c=√(μₛg/r)，r_c=μₛg/ω²。
- **Independent parameters**：r、ω、μₛ（、m、g）。
- **Derived**：f_req、f_max、安全裕度 f_max−f_req、v、a_c。
- **關鍵區分**：**f_req（需求）與 f_max（上限）是兩個量。** 未達臨界時，實際靜摩擦力＝f_req，**不等於** μₛmg；只有恰在臨界時兩者相等。UI 與讀值必須分開標示，不能只顯示一個「摩擦力」。
- **Constraints**：μₛ>0、r>0、ω≥0。
- **Degenerate**：ω=0（f_req=0）；r=0（在轉軸上，f_req=0）；μₛ=0（任何 ω>0 立即滑動）。
- **Model failure**：ω²r>μₛg 時「同步圓周運動」假設失效。必須顯示**「無法維持圓周運動：開始滑動」**狀態。慣性系中，滑動起點的物體沿該點**切線方向**離開（初速為切線方向），而不是沿徑向「被甩出去」；「離心力把它甩出去」只能在旋轉參考系且須標明為虛構力。滑動之後的軌跡（動摩擦、相對盤面運動）本版不模擬，標示為模型範圍外。
- **Tests**：臨界 ω_c；f_req 與 f_max 分別、臨界時相等、邊界兩側的狀態切換；質量消去（臨界 ω 與 m 無關）。
- **Representations**：俯視圖（盤、物、v、f 指向圓心）、側視圖（N、mg、f）、儀表：f_req 對 f_max 的條形比較。
- **Frames**：預設慣性系；選用旋轉系切換，顯示虛構離心力與靜止平衡，需明示「這是同一物理的另一描述」。repo 已有 `lib/science/coriolis.ts`（旋轉系）可查作資產，**未讀其內容，未核實可重用性**。
- **Consumers**：FBD（兩個視角）、Constraint indicator（核心）、Frame switching。

### 2.4 傾斜彎道

- **Learning questions**：為什麼彎道要傾斜？沒有摩擦時多快才剛好？太慢或太快時摩擦力往哪個方向？
- **Assumptions**：質點（車）、圓周在水平面、傾角 θ 沿徑向（外高內低）、μₛ 為靜摩擦、速率恆定。
- **Equations**（f 取沿坡向上為正）：
  N=m(g cosθ + (v²/r) sinθ)；**f=m(g sinθ − (v²/r) cosθ)**；理想速率 v₀=√(g r tanθ)（f=0）。
  不滑條件 |f|≤μₛN。
  **v_min=√( g r (tanθ−μₛ)/(1+μₛ tanθ) )**（若 tanθ≤μₛ 則 v_min=0）；
  **v_max=√( g r (tanθ+μₛ)/(1−μₛ tanθ) )**（若 μₛ tanθ≥1 則上限不存在）。
- **Independent parameters**：r、θ、μₛ、v。
- **摩擦力方向轉換**：v<v₀ → f>0，沿坡**向上**（防下滑）；v=v₀ → f=0；v>v₀ → f<0，沿坡**向下**（防外滑）。方向在 v₀ 處**變號**，UI 必須顯示方向，不能只顯示大小。
- **Constraints / feasibility**：可行速度區間 [v_min, v_max]；區間隨 θ、μₛ 變化，須作為一級顯示（區間條＋當前 v 標記）。
- **Degenerate**：θ=0（平路，v_min=0，v_max=√(μₛ g r)）；μₛ=0（區間縮為單點 v₀）；μₛ tanθ≥1（無上限，剛體模型下）；θ→90°。
- **Model failure**：v<v_min → 向下（向內）滑，圓周無法維持；v>v_max → 向外滑。狀態表達同 2.3：明示「無法維持半徑 r 的圓周運動」與滑動方向。
- **Tests**：f 的符號在 v₀ 兩側；N、f 滿足兩個牛頓方程（水平＝mv²/r，鉛直＝mg）；v_min、v_max 處 |f|=μₛN；退化情形（θ=0、μ=0、μ tanθ≥1）。**v₀ 與 f 的符號、v_max 公式已在 spike 以獨立式驗證；v_min/v_max 的 |f|=μₛN 條件由推導驗證，尚未寫成數值測試。**
- **Representations**：截面圖（斜面、N、mg、f 及其方向）、俯視圖、速度區間條、f–v 圖（過零點）。
- **Consumers**：FBD（斜面、任意角度向量，需沿坡／垂直分解）、Vector decomposition（核心）、Constraint indicator。

### 2.5 彈簧振子與圓周運動投影

- **Learning questions**：SHM 的 x、v、a 為何同頻不同相？a 為何與位移成正比反向？能量如何在動能、位能間交換？圓周運動的投影為何是 SHM？
- **Assumptions**：水平、無摩擦、遵守虎克定律、彈簧質量忽略、A 小於彈性極限。
- **Equations**：ω=√(k/m)；x=A cos(ωt+φ)；v=−Aω sin(ωt+φ)；a=−ω²x；E=½kA²=½mv²+½kx²；T=2π√(m/k)。圓周投影：半徑 A、角速度 ω 的 UCM，其 x 分量＝SHM。
- **Independent parameters**：m、k、A、φ（k、m 決定 ω）。
- **D-011 要求**：運動學、動力學、能量三條線多次回訪，不可只做一次。
- **Constraints**：k>0、m>0；A 不超過彈簧可壓縮／可伸長範圍（需定義教學上限）。
- **Degenerate**：A=0；k→0；φ 的慣例（x 軸方向、相位的起點）須明確寫出。
- **Model failure**：超出彈性極限、被壓至圈圈接觸、摩擦／阻尼（本版不含）。標示為範圍外，而非隱藏。
- **常見迷思**：參考圓**不是**物理軌跡；投影是數學對應。UI 須區分「物理物體」與「輔助參考圓」。
- **Tests**：能量守恆、a=−ω²x、週期、x(t)＝UCM 投影（與 2.1 共用同一 science 核心）。
- **Representations**：實體彈簧振子、參考圓、x/v/a 時序圖（同相位標記）、能量條、相空間（選用）。
- **Consumers**：全部，是 UCM 之後最能驗證 Linked views 與 Plot 的模型。

### 2.6 慣性系與旋轉系

所有力學模型預設用**慣性系**描述（向心力由真實力提供，如張力、摩擦、法向力的合力；「向心力」是效果名稱，不是額外的力）。旋轉系描述是選用的、須明示：靜止物體受虛構離心力，並不是真實相互作用。兩個描述不能同時畫在同一張 FBD 上而不加標示。

## 3. 產品組織方式比較（供 Owner 裁決，不預設）

| 方案 | 優點 | 風險 |
| --- | --- | --- |
| 單一 Lab 多情境 | 共用殼與分享、情境切換成本低、學生看到「同一運動學、不同力」 | 狀態重置與分享語意最複雜（R04）；單一檔案易膨脹（`ProjectileLab.tsx` 已 1963 行）；與 registry「一模組一 entry」衝突 |
| 獨立模組 | 與現行 registry、sitemap、Gate 流程完全一致；可逐件上線與回退 | 殼層重複建置；跨模型連結需手動維護；與 12/24 產能量測方式相符 |
| 模型家族（共用 science 核心＋各自路由） | science 層共用（UCM 核心被圓錐擺、SHM 重用）、UI 各自獨立；符合「第二 consumer」原則 | 需要家族導覽與命名；registry 尚無 family 欄位 |

技術上低後悔的作法與組織決策無關：**先把 UCM 運動學放進 `lib/science`，讓後續四個模型可 import**。

## 4. UCM 首件：工程就緒

### 4.1 範圍

等速圓周運動解析模型；r、v、a 向量；R、ω（或 v）、θ 控制；播放／暫停／時間定位／重設；固定速率與固定角速度兩種語意；兩時刻速度比較、平移與向量差、有限差分；a 的極限關係；一項預測—觀察—解釋活動。**不含**：圓錐擺等後續模型、旋轉系、匯出、分享以外的新共通能力。

### 4.2 建議檔案結構

| 檔案 | 內容 | 層級 |
| --- | --- | --- |
| `lib/science/circularMotion.ts` | 純函式：state→r,v,a、導出量、Δv、前向／中心差分、混疊判斷 | science（無 React／Three） |
| `models/circular-motion.ts` | 狀態、預設、`driveMode`（fixed-ω / fixed-v）、R 改變時的參數語意、時間演化 | models（只 import science） |
| `models/circular-motion-learning.ts` | 活動定義與階段（比照 `projectile-learning.ts`） | models |
| `models/circular-motion-serialization.ts` | 分享 v1（只含起始設定，載入暫停，fail-closed；比照 `projectile-serialization.ts`） | models |
| `components/CircularMotionLab.tsx` ＋ `components/circular-motion/*` | SVG 畫布、向量、比較視圖、控制、導學 | components |
| `app/circular-motion/page.tsx`、`app/circular-motion-c2.css` | 路由、樣式（import `lab-c2.css`） | app |
| `lib/labs/registry.ts` | 新增項目 **`prototype` × `unlisted`**，頁面 `noindex`，不入 sitemap | registry |
| `tests/circular-motion-science.test.mjs`、`tests/circular-motion-state.test.mjs`、`tests/e2e/circular-motion.spec.ts` | 見 4.5 | tests |

路由名稱 `circular-motion` 為暫定，**命名屬 Owner 的組織方式裁決**（見第 3 節）。

### 4.3 可直接重用（不複製）

`app/lab-c2.css`（token、44px range）、`components/overlays/LabInfoDialog.tsx`（理論／說明）、`components/math/MathJax.tsx`、`components/ThemeToggle.tsx`、`KakauLabMark.tsx`、`lib/i18n.ts`、`proxy.ts` 的 `/en`、`lib/site-metadata.ts`、`components/doppler/useElementSize.ts`（元素量測 hook；若直接 import 於 UCM，應先把它移到共通位置，這是第二 consumer 的第一個證據）、`tests/e2e/evidence.ts`、`projectile-qa-*` 的測試手法（oracle、防洩題掃描、視口量測、故障注入、分享往返）。

### 4.4 Scientific model contract（供實作與測試的唯一依據）

```ts
type DriveMode = "fixed-omega" | "fixed-speed";
type UcmState = { radius: number; omega: number; theta0: number; time: number; driveMode: DriveMode; speed: number /* used when fixed-speed */ };
// invariants: radius > 0 and finite; omega finite (signed, CCW +); in fixed-speed, omega = sign * speed / radius
// setRadius(state, R): fixed-omega -> omega unchanged (v, a_c change); fixed-speed -> omega recomputed (omega, a_c change, v unchanged)
// kinematics(state, t) -> { theta, r, v, a, speed, centripetal, period }
// compareInstants(state, t1, t2) -> { v1, v2, dv, dt, aAvg, aliased: boolean, chordAngle }
//   dv = v2 - v1; aAvg = dv/dt; aliased when |omega*dt| >= 2*pi*k (dv ~ 0 though a != 0); undefined when dt = 0
// limit view: for a decreasing dt sequence, aAvg direction/magnitude -> a(t1); report relative error (first order, ~ |omega|*dt/2)
```

`fixed-speed`／`fixed-omega` 在改變 R 時的語意是本模型的核心教學點（a_c=v²/R 與 ω²R 在兩種約束下對 R 的依賴相反），**不得由 UI 自行猜測**，必須在 model 層明示並測試。

### 4.5 最小測試矩陣

| 層 | 測試 | 狀態 |
| --- | --- | --- |
| science | v=ωR、a=ω²R、a=v²/R、r⊥v、v⊥a、a=−ω²r、週期、負 ω | spike 已驗證，待寫成 repo 測試 |
| science | |Δv|=2v sin(Δθ/2)、Δv 沿中點 −r、Δt→0 一階收斂、Δt=kT 混疊、Δt=T/2 | spike 已驗證，待寫成 repo 測試 |
| model | R 改變時兩種 driveMode 的導出量、非法輸入（R≤0、NaN、Infinity）拒絕、時間重設 | 待寫 |
| serialization | 合法往返、非法 fail-closed、載入暫停、舊版／未知版本 | 待寫（比照 Projectile） |
| learning | 預測前不洩答案、階段順序、重試、返回；分享不含作答 | 待寫 |
| e2e | 播放／暫停／定位／重設、兩時刻比較、向量平移、鍵盤、1366×768／1280×720／390×844／360×800、無水平溢位、axe | 待寫 |
| 回歸 | 既有 500 unit 不退化；`LabInfoDialog` 若改動須跑 Projectile／Doppler／Electrostatics 相關 spec | 待寫 |

### 4.6 UI／互動規格

- 主畫布（SVG）：圓、物體、r／v／a 向量（向量顏色與線型須有色彩以外的編碼）、角度弧、軸。向量圖層可開關。
- 控制：R、ω 或 v（依 driveMode）、θ；「固定 ω／固定 v」切換並顯示改 R 時哪個量會變；時間滑桿＋播放／暫停／重設；倍率。
- 兩時刻比較：兩個可拖曳的時刻標記 t₁、t₂；比較面板顯示 v(t₁)、v(t₂)、平移後共起點、Δv 向量、Δv/Δt；Δt 滑桿自大至小，並顯示 Δv/Δt 與 a(t₁) 的方向與大小差；Δt 達混疊值時明確警示。
- 活動（一項）：預測「等速圓周運動中，加速度的方向是？」→ 操作（觀察 v 的方向變化、做比較）→ 解釋 → 改條件（改 R 與 driveMode）。揭露、重試與返回規則比照 Projectile 的政策。
- 讀值：有單位；ω 的符號與方向標示；結構化文字供輔助技術。

### 4.7 R01–R12 對應（本件的目標與缺口）

| 契約 | 本件目標 | 本輪不處理／缺口 |
| --- | --- | --- |
| R01 | 自由探索＋一項活動＋理論入口 | 跨模組 IA 一致性 |
| R02 | 四視口核心圖與控制可達 | 真機、200%/400% |
| R03 | 畫布放大／退出／復位 | Fullscreen API 失敗替代（尚無共通設計） |
| R04 | 分享 v1（起始設定） | 跨模型版本相容策略 |
| R05 | 至少 SVG 或 JSON 一項成果 | 可能延後到第二版 |
| R06 | 繁中＋`/en` 骨架 | ruby、完整長英文 specimen |
| R07 | 一項完整活動 | 學生觀察 |
| R08 | 兩時刻比較（模型專屬） | 一次 reference pin（Projectile 亦未做） |
| R09 | 方程、假設、單位、限制可查 | — |
| R10 | 鍵盤、焦點、非純色編碼、reduced motion | 真實輔助技術 |
| R11 | 失敗可理解（分享錯誤等） | 代表裝置效能 baseline |
| R12 | 分層、CI、registry `prototype/unlisted` | 部署 smoke／rollback |

### 4.8 實作順序

1. 凍結 contract（本節）並取得 Owner 對命名／組織方式的裁決。
2. science 模組＋單元測試（spike 轉正式）。
3. model／serialization／learning ＋單元測試。
4. SVG 畫布＋向量＋控制＋播放。
5. 兩時刻比較視圖。
6. 活動＋理論＋i18n。
7. E2E、四視口、axe；證據文件；registry 登記為 `prototype`/`unlisted`。
8. Owner review（以第 5 節清單）。**停在這裡，不公開。**

## 5. Owner Review checklist（UCM 首件；可不看提示完成）

1. 開 `/circular-motion`（本機），不看說明，能否說出「速率不變、速度在變、所以有加速度」？
2. 把 R 加倍：切換「固定 ω」與「固定 v」，是否能說出 a 各變成多少倍？（固定 ω：2 倍；固定 v：1/2）
3. 設 t₁、t₂ 並把 Δt 由大調小：Δv/Δt 的方向是否趨近 a？Δt 等於一整週期時，畫面是否明示 Δv=0 的混疊？
4. 預測—觀察—解釋活動：預測前是否看不到答案？重試與返回是否合理？
5. 1366×768、390×844：主畫布與控制是否可達？鍵盤能否完成主要任務？
6. 讀值與單位是否正確？ω 負值（順時針）是否一致？
7. 理論／假設說明是否清楚指出「純運動學、不討論力的來源」？
8. 是否仍為 `prototype`／`unlisted`／noindex，且不在 catalog／sitemap？

## 6. Graphite／FBD 有限盤點（不重啟）

讀碼（未執行）：`components/fbd/graphiteAdapter.ts` 以 `fbdToDiagramSpec` 把 Lab 的 FBD 狀態轉成 Graphite 的 `DiagramSpec`，物理語意留在 Lab；Graphite（`../Graphite/packages/diagram-spec`）有 `force-vector`、`arc-path`、`circle`、`line`、`box`、`label`、`coordinate-axis` 等元素；編輯意圖只有端點與位置。Lab 側有 `forceComponents`（`lib/science/fbd.ts`）可做分解。

| 需求 | 判斷（推論，未實測） |
| --- | --- |
| 圓錐擺（張力＋重力＋水平合力） | 可行；單質點、任意角度向量；缺「合力／向心方向」標記與擺線 |
| 圓盤（俯視 f 指向圓心；側視 N、mg、f） | 可行，需兩個視圖各一張圖；缺「需求 vs 上限」比較（那是 UI 條形，不是 FBD） |
| 傾斜彎道（N、mg、f 沿坡，方向隨 v 變號） | 可行但缺斜面繪製與沿坡／垂直分解的顯示；f 方向翻轉需即時重繪，**即時更新效能未知** |
| 結論 | 既有資產足以支援**靜態或慢更新**的 FBD；高頻動畫與斜面需新增（屬 FBD 專案，不在本輪）。不重啟 Graphite／FBD；首批可先用模型內本地 SVG 向量，待第二 consumer 再評估 |

## 7. 本輪不處理

完整 R01–R12 審計重做（沿用 `docs/qa/2026-11-18-projectile-baseline/evidence-matrix.md`）；E2E 全套重跑；Solar／ThemeMenu 失敗診斷；後四個模型的任何實作；任何 merge、刪除、部署。
