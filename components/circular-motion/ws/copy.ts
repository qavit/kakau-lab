import type { Locale } from "@/lib/i18n";

/** Prototype copy for the workspace candidates. Real strings in both languages, English deliberately long
 *  (it is the stress case for the layout, not a shortened placeholder). */
const zh = {
  title: "等速圓周運動",
  eyebrow: "週期運動 · 運動學",
  proto: "工作區候選",
  variants: { a: "A 並排", b: "B 大畫布", c: "C 推導" },
  panes: {
    position: "位置空間", velocity: "速度空間",
    positionHelp: "方向為真，箭頭長度為示意", velocityHelp: "向量依 v 自動縮放，長度為真",
    swap: "交換主畫面與子畫面",
  },
  handle: { particle: "質點（現在）", t1: "第一時刻 t₁", t2: "第二時刻 t₂（拖曳以改 Δt）" },
  tags: { v: "v", a: "a", v1: "v₁", v2: "v₂", dv: "Δv", adt: "a·Δt", err: "差", arc: "Δθ", adtOut: "a·Δt 超出視圖", dvZero: "Δv = 0" },
  kind: {
    schematic: "示意：箭頭長度非比例", schematicShort: "示意", toScale: "定量：長度依比例", toScaleShort: "依比例",
    grown: "視圖已擴大以容納 a·Δt",
    rescaled: (from: string, to: string) => `縮放已改變：v ${from} → ${to} m/s`, rescaledShort: (from: string, to: string) => `v ${from}→${to}`,
  },
  conditions: {
    title: "條件", mode: "改半徑時固定", fixedOmega: "固定 ω", fixedSpeed: "固定 v", radius: "半徑 R", omega: "角速度 ω", speed: "速率 v",
    reverse: "反轉轉向", dir: (ccw: boolean): string => (ccw ? "逆時針" : "順時針"),
  },
  compare: {
    title: "比較兩個時刻", t1: "第一時刻 t₁", dt: "間隔 Δt", halve: "Δt ÷ 2", double: "Δt × 2", half: "Δt = T/2", period: "Δt = T", tiny: "Δt = 0.01 s", tenth: "Δt = 0.1 s",
    aliasing: "Δt 恰為週期的整數倍：兩時刻速度相同，Δv = 0，但加速度並不是 0。",
    fullTurn: "Δt 已超過一圈，Δv/Δt 不再代表 t₁ 的加速度。",
    hint: "把 Δt 縮小：弦 Δv 會貼近切線 a·Δt，Δv/Δt 趨近 a。",
  },
  read: { title: "讀值", theta: "角位置 θ", v: "速率 v", a: "加速度 a", T: "週期 T", omega: "角速度 ω", r: "半徑 R", noT: "無（ω = 0）", dtheta: "轉過角度 Δθ", dv: "|Δv|", avg: "|Δv/Δt|", ratio: "|Δv/Δt| ÷ a", derr: "方向差", close: "與 a 方向差" },
  derive: {
    title: "即時推導",
    lines: ["速率", "加速度", "轉過角度", "速度差", "平均加速度", "方向"],
    dirNote: "Δv/Δt 的方向 = t₁ + Δt/2 的加速度方向，與 a(t₁) 差 |Δθ|/2。",
    dirNoteZero: "Δv = 0：Δv/Δt 為零向量，沒有方向；與 a(t₁) 的方向差無定義（讀值顯示 —）。a 並不是 0，只是兩時刻速度相同。",
    dirNoteLong: "轉過一圈以上（|Δθ| ≥ 2π）：Δv/Δt = sinc(Δθ/2)·a(t₁ + Δt/2)，方向可能與該處的 a 相反；「與 a(t₁) 差 |Δθ|/2」不再成立，讀值為折回 0°–180° 的夾角。",
  },
  transport: { label: "播放控制", reset: "重設實驗", back: "後退 0.1 秒", play: "播放", pause: "暫停", fwd: "前進 0.1 秒", time: "時間 t", rate: "播放速度" },
  panels: { conditions: "條件", compare: "比較", readouts: "讀值", close: "關閉", layers: "圖層", params: "參數" },
  layers: { v: "速度 v", a: "加速度 a", arc: "轉過的弧 Δθ", r: "半徑 r" },
  chips: "即時讀值",
  notBuilt: "此原型未含：探索任務、分享、匯出、理論對話框（沿用 27bf0c8 版本）。",
  lang: "語言",
};
const en: typeof zh = {
  title: "Uniform Circular Motion",
  eyebrow: "Periodic motion · Kinematics",
  proto: "Workspace candidate",
  variants: { a: "A Split", b: "B Canvas", c: "C Derive" },
  panes: {
    position: "Position space", velocity: "Velocity space",
    positionHelp: "Directions are true; arrow lengths are schematic", velocityHelp: "Auto-scaled to v; every length is to scale",
    swap: "Swap the main view and the inset",
  },
  handle: { particle: "Particle (now)", t1: "First instant t₁", t2: "Second instant t₂ (drag to change Δt)" },
  tags: { v: "v", a: "a", v1: "v₁", v2: "v₂", dv: "Δv", adt: "a·Δt", err: "gap", arc: "Δθ", adtOut: "a·Δt runs off the view", dvZero: "Δv = 0" },
  kind: {
    schematic: "Schematic: arrow lengths not to scale", schematicShort: "Schematic", toScale: "Quantitative: lengths to scale", toScaleShort: "To scale",
    grown: "View widened to hold a·Δt",
    rescaled: (from: string, to: string) => `Rescaled: v ${from} → ${to} m/s`, rescaledShort: (from: string, to: string) => `v ${from}→${to}`,
  },
  conditions: {
    title: "Conditions", mode: "When the radius changes, hold", fixedOmega: "ω fixed", fixedSpeed: "v fixed", radius: "Radius R", omega: "Angular speed ω", speed: "Speed v",
    reverse: "Reverse the direction of rotation", dir: (ccw: boolean) => (ccw ? "counter-clockwise" : "clockwise"),
  },
  compare: {
    title: "Compare two instants", t1: "First instant t₁", dt: "Interval Δt", halve: "Halve Δt", double: "Double Δt", half: "Δt = T/2", period: "Δt = T", tiny: "Δt = 0.01 s", tenth: "Δt = 0.1 s",
    aliasing: "Δt is a whole number of periods: the two velocities coincide and Δv = 0, yet the acceleration is not zero.",
    fullTurn: "Δt covers a full turn or more, so Δv/Δt no longer represents the acceleration at t₁.",
    hint: "Shrink Δt: the chord Δv closes onto the tangent a·Δt, and Δv/Δt approaches a.",
  },
  read: { title: "Readouts", theta: "Angular position θ", v: "Speed v", a: "Acceleration a", T: "Period T", omega: "Angular speed ω", r: "Radius R", noT: "none (ω = 0)", dtheta: "Angle turned Δθ", dv: "|Δv|", avg: "|Δv/Δt|", ratio: "|Δv/Δt| ÷ a", derr: "Direction gap", close: "Gap from a" },
  derive: {
    title: "Live derivation",
    lines: ["Speed", "Acceleration", "Angle turned", "Velocity change", "Average acceleration", "Direction"],
    dirNote: "Δv/Δt points along the acceleration at t₁ + Δt/2, which differs from a(t₁) by |Δθ|/2.",
    dirNoteZero: "Δv = 0: Δv/Δt is the zero vector, so it has no direction and the gap from a(t₁) is undefined (the readout shows —). The acceleration is not zero; the two velocities simply coincide.",
    dirNoteLong: "Turned one revolution or more (|Δθ| ≥ 2π): Δv/Δt = sinc(Δθ/2)·a(t₁ + Δt/2) and may point opposite to that a, so the gap is no longer |Δθ|/2; the readout is the angle folded into 0°–180°.",
  },
  transport: { label: "Playback controls", reset: "Reset the experiment", back: "Step back 0.1 s", play: "Play", pause: "Pause", fwd: "Step forward 0.1 s", time: "Time t", rate: "Playback speed" },
  panels: { conditions: "Conditions", compare: "Compare", readouts: "Readouts", close: "Close", layers: "Layers", params: "Parameters" },
  layers: { v: "Velocity v", a: "Acceleration a", arc: "Arc turned Δθ", r: "Radius r" },
  chips: "Live readouts",
  notBuilt: "Not in this prototype: guided task, sharing, export, theory dialog (kept in the 27bf0c8 build).",
  lang: "Language",
};
export type WsCopy = typeof zh;
export const wsCopy: Record<Locale, WsCopy> = { "zh-TW": zh, en };
