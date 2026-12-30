import type { Glossary } from "@/components/periodic/explain";

/** Short explanations shown beside the word they explain. The long form is in OrbitalNotes. */
const entries: Glossary["zh-TW"] = {
  cloud: {
    name: "機率點雲", plain: "每一點是一次獨立的位置取樣，由電腦依波函數的機率抽出。空間中越密的地方，機率密度越大。",
    note: "點與點之間沒有先後路徑：這不是電子的軌跡，也不是電子雲隨時間變化的影片。",
  },
  sample: {
    name: "取樣", plain: "想像準備許多處於同一軌域的氫原子，每個只量一次電子的位置。加取樣就是再多量幾個原子。",
    note: "「每秒幾次」只是畫面加點的速度，和電子的快慢無關。",
  },
  surface: {
    name: "等值面", plain: "把機率密度達到同一個門檻的地方全部圈起來，等值面就是這個區域的邊界。",
    note: "它不是電子的外殼，電子也會出現在外面。",
  },
  containment: {
    name: "包覆機率", plain: "在等值面圍住的區域內找到電子的機率。90% 表示還有 10% 在外面。",
    note: "改變百分比只是換一個門檻，表面大小會變，電子的狀態不變。",
  },
  sign: {
    name: "波函數的符號", symbol: "ψ", plain: "橘色是 ψ 為正，藍色是 ψ 為負。這不是電荷的正負，也不是機率的正負。",
    eq: "機率密度 = |ψ|² ≥ 0", note: "把整個 ψ 乘以 −1 仍是同一個狀態；兩個波函數疊加時，相對符號才有影響。",
  },
  density: {
    name: "機率密度", symbol: "|ψ|²", unit: "a₀⁻³", plain: "在某個位置附近，每單位體積找到電子的機率。",
    note: "s 軌域的機率密度在原子核處最大。",
  },
  psi: {
    name: "波函數", symbol: "ψ", plain: "描述電子狀態的函數。這裡用的軌域取實數值，可以是正、負或零。",
    note: "ψ 本身不是機率；|ψ|² 才是機率密度。",
  },
  radial: {
    name: "徑向機率分布", symbol: "P(r)", unit: "a₀⁻¹", plain: "不管方向，只看離原子核多遠：在距離 r 附近，每單位距離找到電子的機率。",
    eq: "P(r) = r² [R(r)]²", note: "越遠的球殼體積越大，所以 P(r) 的最大值和機率密度最大的位置不同。",
  },
  mostProbable: {
    name: "最可能半徑", plain: "徑向機率分布 P(r) 最高的地方，也就是最常量到的距離。",
    note: "例如 1s 是 1 a₀，即使機率密度在原子核處最大。它不等於平均距離。",
  },
  mean: {
    name: "平均距離", symbol: "⟨r⟩", plain: "量很多次，把所有距離加起來再平均。",
    eq: "⟨r⟩ = [3n² − ℓ(ℓ + 1)] / 2（單位 a₀）", note: "分布在遠處拖著長尾巴，所以平均距離大於最可能半徑。",
  },
  radialNode: {
    name: "徑向節面", plain: "除了原子核與無限遠，R(r) = 0 的球面。在這個距離上找到電子的機率密度是 0，跨過去 ψ 會變號。",
    eq: "個數 = n − ℓ − 1",
  },
  angularNode: {
    name: "角節面", plain: "由方向決定、ψ = 0 的面：通過原子核的平面或圓錐面。",
    eq: "個數 = ℓ", note: "角節面與徑向節面合計 n − 1 個。",
  },
  magnetic: {
    name: "磁量子數與實數軌域", symbol: "mℓ", plain: "這裡的軌域都取實數值。s、p 的 z 與 d 的 z² 是 mℓ = 0；其餘的（例如 p 的 x、y）是 +|mℓ| 與 −|mℓ| 兩個狀態的等權組合，沒有單一的 mℓ。",
    note: "所以不能把 p 的 x、y、z 依序對應成 mℓ = −1、0、+1。",
  },
  slice: {
    name: "截面", plain: "用一個通過原子核的平面切開，把平面上每一點的數值畫成顏色。三維視圖的白框就是這個平面。",
    note: "平面剛好是節面時，數值處處為 0，不是沒有資料。",
  },
  model: {
    name: "氫原子模型", plain: "只有一個電子和一個質子的氫原子，不考慮相對論效應與自旋。",
    note: "多電子原子的電子會互相影響，那裡的軌域只是近似，能量也不再只由 n 決定。",
  },
  bohr: { name: "波耳半徑", symbol: "a₀", unit: "約 52.9 pm", plain: "原子尺度常用的長度單位。" },
};

/** The page exists in Traditional Chinese only. */
export const GLOSSARY: Glossary = { "zh-TW": entries, en: entries };
