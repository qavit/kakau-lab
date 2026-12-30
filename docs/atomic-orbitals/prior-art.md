# Prior Art 與授權

調查日期 2026-12-23。「實測」指在桌面 Chromium 開啟並操作；行動版面以 375×812 模擬，非實機。

## 比較

| 工具 | 實測 | 科學計算 | 3D 與取樣 | 行動／效能 | 維護與依賴 |
|---|---|---|---|---|---|
| [Falstad](https://www.falstad.com/qmatom/) | 可用 | 實值、複數、組合、混成；n ≤ 16；徑向圖、角動量分布 | 體積式發光渲染，顏色表相位，可切片 | 可開啟，控制項很小 | 頁面標示 2023；維護頻率未查證；用 gl-matrix、Split.js |
| [Evanescence](https://github.com/al2me6/evanescence) | 可用 | Rust／WASM，f32；實值、複數、混成；有單元測試與 K–S 檢定 | rejection sampling 點雲，等值面 \|ψ\| 門檻取自 85% 樣本；節面由求根精確繪製 | 版面會重排，可用；預設 8192 點 | 最後推送 2023-01；Yew、Plotly |
| [The Orbitron](https://winter.group.shef.ac.uk/orbitron/) | 可用（`www.` 網址連不上，去掉即可） | 公式表與徑向圖；計算程式未公開 | 預先以 POV-Ray 產生的圖；另有 JSmol 與點密度圖 | 版面會重排 | 網站自述改版未完成、仍有錯誤 |
| [Orbital-Simulation](https://github.com/odukecp/Orbital-Simulation) | 介面可開；預設 200³ 格點按下產生後約 4 秒仍在載入，未等到結果 | 解析式；在主執行緒計算 | 等距格點以門檻過濾，再均勻隨機抽稀 | 未測 | 2026-11 仍更新；Three.js、Plotly、heatmap.js |
| [Periodic Table of Orbitals](https://github.com/liam-ilan/electron-orbitals) | 可用 | SciPy，n ≤ 7 | 100³ 格點散布圖，透明度為密度平方根；截面用 1/3 次方色階 | 靜態 PNG | 最後推送 2025-02；repo 約 350 MB |
| [Atomic-Orbitals-Visualizer](https://github.com/mhanson12363/Atomic-Orbitals-Visualizer)（[Hanson 2024](https://doi.org/10.1021/acs.jchemed.4c00547)，*J. Chem. Educ.* 101, 3539–3546） | 未執行；只讀原始碼。需裝 Mayavi 桌面套件。論文全文無法存取 | Python；實值、複數、節面 | Mayavi 體積渲染 | 桌面程式，不適用 | 2026-04 仍更新；依賴多 |
| [Electron-Orbital-Simulator](https://github.com/stef1949/Electron-Orbital-Simulator) | 未執行；只讀 README | 正規化徑向函數與實球諧 | inverse-CDF 點雲；CPU、WebGL、WebGPU 三條路徑 | 未測 | 2026-11 仍更新 |
| [Tully 等 2013](https://doi.org/10.1021/ed300393s) | 未測 | Evanescence 引用的點描法來源 | Jmol 點雲 | — | — |
| [Rutgers Orbital Explorer](https://doi.org/10.1021/acs.jchemed.1c01277)（Li 等 2022） | 未測；只有書目資料 | 未查證 | 未查證 | — | — |

教學價值：

- **Falstad**：最完整的量子力學探索工具，適合大學；高中生面對的選項過多。
- **Evanescence**：與本案目標最接近。點雲、截面與徑向分布都有，但程式授權不相容。
- **Orbitron**：最好的圖鑑，每個軌域分「密度／波函數／點／徑向／公式」，但不能互動。
- 缺口：實測的五個工具中，沒有一個同時做到繁體中文、3D 與截面和徑向分布同步、並標明等值面的機率與誤差。這是本模組的定位。

## 對設計有影響的發現

1. **「看起來像點雲」不等於機率取樣。** Orbital-Simulation 先用門檻保留格點，再以固定比例隨機抽稀（`applyThreshold`、`subsample`），保留區內的點密度是均勻的，密度只靠顏色表示。Periodic Table of Orbitals 也是等距格點，以透明度表示。本 PoC 的點則是依 |ψ|² 獨立抽樣，每點等權重。
2. **壓縮色階必須標示。** 平方根、立方根或對數都會放大低密度區。PoC 預設線性，對數模式寫明數量級。
3. **等值面要說明門檻。** Evanescence 以蒙地卡羅樣本估 85% 門檻；PoC 改用數值積分，並顯示誤差估計。
4. [Nakiboglu 2003](https://pubs.rsc.org/en/Content/ArticleLanding/2003/RP/B2RP90043B) 發現化學師資生會混用軌域、殼層與軌道；[2024 年一項土耳其研究](https://pubs.rsc.org/en/content/articlehtml/2024/rp/d4rp00083h)探討高中生的電子雲心智模型。兩篇都只看過搜尋摘要，MVP 前應讀全文。

## 授權與可重用性

本 repo 為公開原始碼、保留所有權利，因此 copyleft 程式碼不能直接併入。以下是工程判讀，不是法律意見。

| 來源 | 查得的授權 | 直接重用 | 可參考 |
|---|---|---|---|
| Falstad | 頁面標示 © 2023 Paul Falstad，未見再利用授權 | 否 | 功能與互動構想 |
| Evanescence | AGPL-3.0（LICENSE、Cargo.toml 為 or-later） | **否**，會與本 repo 授權衝突 | 公開的演算法概念；不抄寫程式碼 |
| The Orbitron | All rights reserved | 否，圖像也不可用 | 內容分類方式 |
| Orbital-Simulation | MIT | 法律上可，須保留聲明；技術上不採用（見發現 1） | — |
| Periodic Table of Orbitals | **沒有授權檔** | **否**，公開不代表可用；圖像亦同 | 截面呈現方式 |
| Atomic-Orbitals-Visualizer | MIT；README 另要求出版品引用論文 | 程式可，須保留聲明；Python 桌面架構不適用 | 節面與實／複數對照的教學設計 |
| Electron-Orbital-Simulator | LICENSE 內容為 MIT；GitHub 未能自動辨識 | 可，但不需要 | WebGPU 路徑，供日後參考 |
| Hanson 2024 論文 | 期刊著作權；程式碼授權不及於論文圖文 | 否 | 引用 |
| Three.js（既有依賴） | MIT | 已使用 | — |

**本 PoC 沒有複製任何上述專案的程式碼、資料或圖像。** 特殊函數遞迴式、inverse-CDF、rejection sampling 與 marching tetrahedra 都是公開的標準方法，依數學定義自行實作；亂數採公開的 Mulberry32 演算法。沒有新增套件。
