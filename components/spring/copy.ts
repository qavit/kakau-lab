import type { Locale } from "@/lib/i18n";

export const springCopy = {
  "zh-TW": {
    title: "水平彈簧振子", eyebrow: "彈簧振子 · 預覽版", catalog: "Kakau Lab 模型目錄",
    play: "播放", pause: "暫停", step: "前進 0.1 秒", rate: "播放速率", clear: "清除紀錄", reset: "重設",
    stage: "彈簧與滑塊", chart: "位移紀錄", newest: "現在",
    hint: "抓住滑塊拉開再放手；帶著速度放手就是甩出去。也可用鍵盤：左右鍵移動、Enter 放手。",
    paused: "目前暫停中：放手後按播放。", limited: "已限制在此模型的最大振幅 0.200 m。",
    atRest: "靜止於平衡位置。", held: "手持中",
    block: "滑塊", mass: "質量 m", stiffness: "彈簧常數 k", equilibrium: "平衡位置",
    position: "位移 x", velocity: "速度 v", amplitude: "振幅 A", period: "週期 T", time: "時間 t",
    limits: "理想化模型：水平面無摩擦、彈簧質量忽略、虎克定律在 |x| ≤ 0.2 m 內成立、沒有阻尼與驅動力。",
  },
  en: {
    title: "Horizontal spring oscillator", eyebrow: "Spring oscillator · preview", catalog: "Kakau Lab model catalog",
    play: "Play", pause: "Pause", step: "Forward 0.1 s", rate: "Playback rate", clear: "Clear trace", reset: "Reset",
    stage: "Spring and block", chart: "Displacement record", newest: "now",
    hint: "Grab the block, pull and let go; let go while moving to throw it. Keyboard: arrow keys move, Enter releases.",
    paused: "Paused: press play after releasing.", limited: "Limited to this model's largest amplitude, 0.200 m.",
    atRest: "At rest at equilibrium.", held: "held",
    block: "block", mass: "Mass m", stiffness: "Spring constant k", equilibrium: "equilibrium",
    position: "Displacement x", velocity: "Velocity v", amplitude: "Amplitude A", period: "Period T", time: "Time t",
    limits: "Idealised model: no friction, massless spring, Hooke's law for |x| ≤ 0.2 m, no damping or driving force.",
  },
} as const satisfies Record<Locale, unknown>;
export type SpringCopy = (typeof springCopy)[Locale];
