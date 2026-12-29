import type { Locale } from "@/lib/i18n";

/** Definition and relations are kept apart: `plain` says what the word means, `eq`/`note` what holds in this model. */
export interface GlossaryEntry { name: string; symbol?: string; unit?: string; plain: string; eq?: string; note?: string }
export const TERMS = ["displacement", "velocity", "acceleration", "force", "springConstant", "amplitude", "period", "frequency",
  "angularFrequency", "phaseConstant", "equilibrium", "shm", "kinetic", "potential", "referenceCircle"] as const;
export type TermId = (typeof TERMS)[number];

export const GLOSSARY: Record<Locale, Record<TermId, GlossaryEntry>> = {
  "zh-TW": {
    displacement: { name: "位移", symbol: "x", unit: "m", plain: "滑塊相對平衡位置的位置，向右為正。" },
    velocity: { name: "速度", symbol: "v", unit: "m/s", plain: "位移變化的快慢與方向。", note: "通過平衡位置時量值最大。" },
    acceleration: { name: "加速度", symbol: "a", unit: "m/s²", plain: "速度變化的快慢與方向。", eq: "a = −ω²x" },
    force: { name: "彈力（回復力）", symbol: "F", unit: "N", plain: "彈簧作用在滑塊上的力，指向平衡位置。", eq: "F = −kx", note: "虎克定律。手持時另有手的作用力，未畫出。" },
    springConstant: { name: "彈力常數", symbol: "k", unit: "N/m", plain: "每伸長或壓縮 1 m 所需的力，愈大彈簧愈硬。" },
    amplitude: { name: "振幅", symbol: "A", unit: "m", plain: "離平衡位置的最大距離。", eq: "A = √(x² + (v/ω)²)" },
    period: { name: "週期", symbol: "T", unit: "s", plain: "完成一次完整往復所需的時間。", eq: "T = 2π√(m/k)", note: "這是本模型的結果，不是週期的定義。" },
    frequency: { name: "頻率", symbol: "f", unit: "Hz", plain: "每秒完成的往復次數。", eq: "f = 1/T" },
    angularFrequency: { name: "角頻率", symbol: "ω", unit: "rad/s", plain: "相位每秒增加的角度。", eq: "ω = 2π/T = √(k/m)" },
    phaseConstant: { name: "相位常數", symbol: "φ", unit: "rad", plain: "決定起算時刻位於週期中哪個位置的常數。", eq: "x = A cos(ωτ + φ)", note: "這裡的 τ 從本段起點起算。" },
    equilibrium: { name: "平衡位置", plain: "彈簧為自然長度、合力為零的位置，x = 0。" },
    shm: { name: "簡諧運動", plain: "加速度恆與位移成正比且反向的往復運動。", eq: "a = −ω²x" },
    kinetic: { name: "動能", symbol: "K", unit: "J", plain: "滑塊因運動具有的能量。", eq: "K = ½mv²" },
    potential: { name: "彈力位能", symbol: "U", unit: "J", plain: "彈簧因形變儲存的能量。", eq: "U = ½kx²", note: "本模型 K + U = ½kA² 保持不變。" },
    referenceCircle: { name: "參考圓", plain: "半徑 A、角速率 ω 的等速圓周運動，其水平投影與振子位移相同。", note: "是輔助不是軌跡；自由探索的圖層以斜看方式壓扁顯示。" },
  },
  en: {
    displacement: { name: "Displacement", symbol: "x", unit: "m", plain: "Position of the block from equilibrium, positive to the right." },
    velocity: { name: "Velocity", symbol: "v", unit: "m/s", plain: "How fast and which way the displacement changes.", note: "Largest in size at equilibrium." },
    acceleration: { name: "Acceleration", symbol: "a", unit: "m/s²", plain: "How fast and which way the velocity changes.", eq: "a = −ω²x" },
    force: { name: "Restoring force", symbol: "F", unit: "N", plain: "Force of the spring on the block, towards equilibrium.", eq: "F = −kx", note: "Hooke's law. While held, the hand's force also acts and is not drawn." },
    springConstant: { name: "Spring constant", symbol: "k", unit: "N/m", plain: "Force needed per metre of stretch or compression; larger means stiffer." },
    amplitude: { name: "Amplitude", symbol: "A", unit: "m", plain: "Largest distance from equilibrium.", eq: "A = √(x² + (v/ω)²)" },
    period: { name: "Period", symbol: "T", unit: "s", plain: "Time for one complete to-and-fro.", eq: "T = 2π√(m/k)", note: "A result of this model, not the definition of period." },
    frequency: { name: "Frequency", symbol: "f", unit: "Hz", plain: "Complete oscillations per second.", eq: "f = 1/T" },
    angularFrequency: { name: "Angular frequency", symbol: "ω", unit: "rad/s", plain: "Angle by which the phase grows each second.", eq: "ω = 2π/T = √(k/m)" },
    phaseConstant: { name: "Phase constant", symbol: "φ", unit: "rad", plain: "Sets where in the cycle the motion is at the starting instant.", eq: "x = A cos(ωτ + φ)", note: "Here τ counts from the start of the current segment." },
    equilibrium: { name: "Equilibrium position", plain: "Where the spring has its natural length and the net force is zero, x = 0." },
    shm: { name: "Simple harmonic motion", plain: "Oscillation whose acceleration is proportional to the displacement and opposite to it.", eq: "a = −ω²x" },
    kinetic: { name: "Kinetic energy", symbol: "K", unit: "J", plain: "Energy of the block because it moves.", eq: "K = ½mv²" },
    potential: { name: "Elastic potential energy", symbol: "U", unit: "J", plain: "Energy stored in the deformed spring.", eq: "U = ½kx²", note: "In this model K + U = ½kA² stays constant." },
    referenceCircle: { name: "Reference circle", plain: "Uniform circular motion of radius A and angular speed ω whose horizontal shadow equals the displacement.", note: "An aid, not the path; the explore layer draws it flattened, seen at a slant." },
  },
};
