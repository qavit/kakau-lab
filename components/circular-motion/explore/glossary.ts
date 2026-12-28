/** Explanation Mode entries. The formal term is always the name; `plain` explains it and never replaces it. */
export interface Entry { name: string; symbol?: string; unit?: string; plain: string; eq?: string; note?: string }

export const GLOSSARY = {
  R: { name: "半徑", symbol: "R", unit: "m", plain: "圓心到質點有多遠。", note: "圖上是圓心到質點的直線。" },
  theta: { name: "角位置", symbol: "θ", unit: "rad", plain: "質點現在在圓上的哪個方向。", note: "從 +x 軸（正右方）逆時針量起；轉滿一圈又回到相同位置。" },
  dtheta: { name: "角位移", symbol: "Δθ", unit: "rad", plain: "這段時間半徑轉過了多少角。", eq: "Δθ = θ₂ − θ₁", note: "逆時針為正、順時針為負；轉超過一圈時照實累加。" },
  s: { name: "弧長", symbol: "s", unit: "m", plain: "質點沿著圓走過的那一段有多長。", note: "圖上是圓周上加粗的綠色弧。弧長不為負。" },
  rad: { name: "弧度", symbol: "rad", plain: "用「半徑」當尺去量弧：弧長是幾個半徑，角就是幾弧度。", eq: "Δθ = s / R", note: "一整圈是 2π ≈ 6.28 rad，等於 360°。它是兩個長度的比值。" },
  t: { name: "模擬時間", symbol: "t", unit: "s", plain: "運動本身經過了多久。", note: "與你在現實中看了多久不同：播放倍率會改變後者，不改變前者的意義。" },
  dt: { name: "時間間隔", symbol: "Δt", unit: "s", plain: "觀察從哪一刻到哪一刻。", eq: "Δt = t₂ − t₁" },
  rate: { name: "播放倍率", symbol: "×", plain: "畫面播放得多快（慢動作或快轉）。", note: "不是物理量：不會改變角速度、週期或任何讀值。" },
  path: { name: "累積路程", unit: "m", plain: "從 t = 0 起一共沿圓走了多長，轉幾圈就累加幾圈。" },
  omega: { name: "角速度", symbol: "ω", unit: "rad/s", plain: "每一秒轉過多少角。", eq: "ω = Δθ / Δt", note: "正負號表示轉向；0 表示靜止。" },
  v: { name: "切線速率", symbol: "v", unit: "m/s", plain: "每一秒沿圓走多長。", eq: "v = Δs / Δt", note: "Δs 是路程。速度向量沿切線方向，長度就是速率。" },
  vel: { name: "速度", symbol: "v（向量）", unit: "m/s", plain: "此刻往哪個方向、多快地移動。", eq: "v = lim Δr / Δt（Δt → 0）", note: "有方向的量：沿圓周切線；量值就是速率。速率不變時，速度仍在改變方向。" },
  T: { name: "週期", symbol: "T", unit: "s", plain: "繞完一圈要多久。", note: "靜止時沒有週期。" },
  f: { name: "頻率", symbol: "f", unit: "Hz", plain: "每一秒完成幾圈。", eq: "f = N / Δt", note: "N 是 Δt 內完成的週期數；f = 1 / T。" },
  N: { name: "週期數", symbol: "N", plain: "一段時間內完成了幾個週期，可以不是整數。" },
  dv: { name: "速度變化量", symbol: "Δv", unit: "m/s", plain: "後來的速度減去原來的速度；大小和方向的改變都算。", eq: "Δv = v₂ − v₁" },
  abar: { name: "平均加速度", symbol: "Δv/Δt", unit: "m/s²", plain: "這段時間裡，平均每秒速度改變多少。", eq: "a平均 = Δv / Δt" },
  a: { name: "（瞬時）向心加速度", symbol: "a", unit: "m/s²", plain: "此刻速度改變得多快；指向圓心。", eq: "a = lim Δv / Δt（Δt → 0）", note: "在等速圓周運動中，其大小等於 v²/R = Rω²，這是導出結果，不是定義。" },
} satisfies Record<string, Entry>;

export type TermKey = keyof typeof GLOSSARY;
