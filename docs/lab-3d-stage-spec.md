# Kakau Lab 共通 3D 舞台規格

版本 1.0（2026-12-29）。適用：需要真實 3D 的 Lab。目前使用者：[旋轉圓盤](periodic-motion/rotating-disk-product-spec.md)、[圓錐擺](periodic-motion/conical-pendulum-product-spec.md)、[傾斜彎道](periodic-motion/banked-turn-product-spec.md)。實作與 API：[`components/stage3d/README.md`](../components/stage3d/README.md)。互動的其他部分依[共通互動設計規格](lab-interaction-patterns.md)。

## 產品要求（必須）

- 真正的三維幾何、世界座標向量與攝影機；俯視、側視是同一場景的不同攝影機，不另畫示意動畫。
- 斜視（預設）、俯視、側視，以及模型需要的視角；透視／正交切換；旋轉、平移、縮放、回預設、全螢幕。
- 滑鼠、觸控、鍵盤皆可操作。操作物體與操作攝影機互不干擾；每個拖曳動作要有鍵盤可達的替代控制。
- 攝影機操作不得改變物理狀態或模擬時間。
- 物理量配色與公式一致，且顏色不是唯一編碼；標籤不遮住主要物體。示意比例（壓縮半徑、放大車身等）要在舞台附近註明。
- WebGL 不可用或 context 遺失時顯示明確訊息，不得以偽立體圖取代。

## 工程要求（必須）

- 分層：`lib/science` → `models` → `components`；science 與 models 不依賴 three.js、React。
- 物理以解析式或固定步長推進，幀率不影響結果；舞台只讀狀態，沒有自己的物理迴圈，按需繪製。
- 拾取忽略線與點；離開頁面時釋放 GPU 資源。
- E2E 透過 `data-stage3d` 屬性與 `__stage3d` hook 驗證：視角切換不改狀態、拖曳與旋轉鏡頭不衝突、`?nowebgl=1` 訊息。

## 已知缺口

- 尚未在實體手機量測幀率、耗電與觸控手感。
- 畫布接管所有觸控（`touch-action: none`），手機上需在畫布外捲動頁面；與既有 2D 頁面的直向捲動行為不同。
- 螢幕報讀器未測。
