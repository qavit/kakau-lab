/** Explanation Mode entries. The formal term is always the name; `plain` explains it and never replaces it. */
export interface Entry { name: string; symbol?: string; unit?: string; plain: string; eq?: string; note?: string }

export const GLOSSARY = {
  R: { name: "半徑", symbol: "R", unit: "m", plain: "圓心到質點有多遠。", note: "圖上是圓心到質點的直線。" },
  theta: { name: "角位置", symbol: "θ", unit: "rad", plain: "質點現在在圓上的哪個方向。", note: "從 +x 軸（正右方）逆時針量起；轉滿一圈又回到相同位置。" },
  dtheta: { name: "角位移", symbol: "Δθ", unit: "rad", plain: "這段時間半徑轉過了多少角。", eq: "Δθ = θ₂ − θ₁", note: "逆時針為正、順時針為負；轉超過一圈時照實累加。" },
  s: { name: "弧長", symbol: "s", unit: "m", plain: "質點沿著圓走過的那一段有多長。", note: "圖上是圓周上加粗的綠色弧。弧長不為負。" },
  rad: { name: "弧度", symbol: "rad", plain: "用「半徑」當尺去量弧：弧長是幾個半徑，角就是幾弧度。", eq: "|Δθ| = s / R", note: "一整圈是 2π ≈ 6.28 rad，等於 360°。它是兩個長度的比值。" },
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

export const GLOSSARY_EN: Record<TermKey, Entry> = {
  R: { name: "Radius", symbol: "R", unit: "m", plain: "How far the particle is from the centre.", note: "In the figure: the straight line from the centre to the particle." },
  theta: { name: "Angular position", symbol: "θ", unit: "rad", plain: "Which direction from the centre the particle is in now.", note: "Measured counter-clockwise from the +x axis; after a full turn the direction repeats." },
  dtheta: { name: "Angular displacement", symbol: "Δθ", unit: "rad", plain: "The angle the radius has turned through in this time.", eq: "Δθ = θ₂ − θ₁", note: "Counter-clockwise is positive, clockwise negative; more than one turn keeps adding up." },
  s: { name: "Arc length", symbol: "s", unit: "m", plain: "The length of the part of the circle the particle has gone along.", note: "In the figure: the thick green arc. Arc length is never negative." },
  rad: { name: "Radian", symbol: "rad", plain: "Measure the arc using the radius as the ruler: the number of radii in the arc is the angle in radians.", eq: "|Δθ| = s / R", note: "One full turn is 2π ≈ 6.28 rad, the same as 360°. It is a ratio of two lengths." },
  t: { name: "Model time", symbol: "t", unit: "s", plain: "How long the motion itself has been going.", note: "Not the same as how long you have watched: playback speed changes the latter only." },
  dt: { name: "Time interval", symbol: "Δt", unit: "s", plain: "From which instant to which instant we look.", eq: "Δt = t₂ − t₁" },
  rate: { name: "Playback speed", symbol: "×", plain: "How fast the picture is played (slow motion or fast forward).", note: "Not a physical quantity: it changes no angular velocity, period or reading." },
  path: { name: "Distance travelled", unit: "m", plain: "The total length gone along the circle since t = 0, counting every turn." },
  omega: { name: "Angular velocity", symbol: "ω", unit: "rad/s", plain: "The angle turned through each second.", eq: "ω = Δθ / Δt", note: "The sign gives the sense of rotation; 0 means at rest." },
  v: { name: "Tangential speed", symbol: "v", unit: "m/s", plain: "The distance gone along the circle each second.", eq: "v = Δs / Δt", note: "Δs is distance travelled. The velocity vector lies along the tangent; its length is the speed." },
  vel: { name: "Velocity", symbol: "v (vector)", unit: "m/s", plain: "Which way and how fast the particle is moving at this instant.", eq: "v = lim Δr / Δt (Δt → 0)", note: "It has a direction, along the tangent; its magnitude is the speed. With constant speed the velocity still changes direction." },
  T: { name: "Period", symbol: "T", unit: "s", plain: "The time for one full turn.", note: "A particle at rest has no period." },
  f: { name: "Frequency", symbol: "f", unit: "Hz", plain: "The number of turns completed each second.", eq: "f = N / Δt", note: "N is the number of periods completed in Δt; f = 1 / T." },
  N: { name: "Number of periods", symbol: "N", plain: "How many periods were completed in a time interval; need not be a whole number." },
  dv: { name: "Change in velocity", symbol: "Δv", unit: "m/s", plain: "The later velocity minus the earlier one; changes of size and of direction both count.", eq: "Δv = v₂ − v₁" },
  abar: { name: "Average acceleration", symbol: "Δv/Δt", unit: "m/s²", plain: "How much the velocity changed per second, on average, over the interval.", eq: "a_avg = Δv / Δt" },
  a: { name: "(Instantaneous) centripetal acceleration", symbol: "a", unit: "m/s²", plain: "How fast the velocity is changing at this instant; it points to the centre.", eq: "a = lim Δv / Δt (Δt → 0)", note: "In uniform circular motion its magnitude equals v²/R = Rω². That is a derived result, not the definition." },
};
