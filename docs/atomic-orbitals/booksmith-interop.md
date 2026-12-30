# 與 BookSmith 互通

## 做法

不共用程式碼，共用**一份 JSON 驗證資料**與[科學模型規格](science-spec.md)。

- 資料：[`tests/fixtures/orbitals/orbital-reference-v1.json`](../../tests/fixtures/orbitals/orbital-reference-v1.json)
- 產生器：[`generate_reference.py`](../../tests/fixtures/orbitals/generate_reference.py)，只用 Python 標準庫

產生器寫的是教科書閉式解；Lab 用遞迴式與數值積分。兩邊沒有共用演算法，結果相符才有意義。

| 共享項目 | JSON 欄位 |
|---|---|
| 數學定義、單位、相位慣例 | `conventions` |
| 實值軌域慣例 | `component`、`complexExpansion` |
| 波函數驗證 | `psi`（14 個軌域，各 11 個點，含正負號） |
| 能量、節面、平均距離 | `energyEv`、`radialNodes`、`meanRadius` |
| 徑向分布 | `radialCdf`、`radialQuantiles` |
| 機率邊界 benchmark | `containment`（50%、90%） |
| 建議容差 | `tolerances` |

## BookSmith 的使用方式

1. 複製 JSON 到書的 `tools/data/`，記下來源 commit。不用 submodule 或套件。
2. 繪圖程式計算 `psi` 的 11 個點，與 JSON 比對後才出圖。
3. 圖說註明畫的是 ψ、|ψ|² 或 P(r)，等值面註明機率。

版本規則：新增欄位或軌域不改版（MVP 加入三個 3p，既有數值不變）；改變慣例或數值定義則建立 `v2` 檔，舊檔保留。

## 已對上的數值

§1-3 的 1s 最大值 a₀、90% 半徑 141 pm、2s 節面 2a₀、3s 節面 1.90 與 7.10 a₀，都與 Lab 一致。§1-3 也已說明 m = ±1 不等於 p_x、p_y。

## 發現的差異

`books/hs-chem-e2/tools/gen_e2_orbital_figdata.py` 的 1s、2s 電子雲圖，以 (|ψ|²/最大值)^0.45 決定點的疏密，不是 |ψ|²。程式註解說明這是為了讓 2s 外層在紙本上看得見，並註記為示意。

同一節的「重複量位置」圖則用真實的 |ψ|²。

影響：學生對照書上的 2s 與 Lab 點雲，會看到不同的濃淡。兩者另一個差別是書上畫平面切面，Lab 點雲是整個空間的投影。

建議由 BookSmith 端決定：改用真實密度並增加點數，或在圖說寫明壓縮方式。本次沒有修改 BookSmith。
