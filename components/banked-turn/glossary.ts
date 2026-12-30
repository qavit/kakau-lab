import type { Glossary } from "@/components/periodic/explain";

export const GLOSSARY: Glossary = {
  "zh-TW": {
    normal: { name: "正向力", symbol: "N", unit: "N", plain: "路面垂直於自己推車的力。彎道傾斜時，它的水平分量指向圓心。", note: "行進中的正向力不是 mg cos θ：車有向心加速度，N 比較大。" },
    friction: { name: "靜摩擦力", symbol: "f", unit: "N", plain: "輪胎不打滑時，路面沿斜面方向的力。需要多少就給多少、方向依需要而定。", eq: "|f| ≤ μs N" },
    mu: { name: "靜摩擦係數", symbol: "μs", plain: "決定靜摩擦力上限與正向力的比例。它不是摩擦力本身。" },
    design: { name: "理想車速", symbol: "v₀", unit: "m/s", plain: "不需要任何摩擦力就能沿這個彎道行駛的速率，只由半徑與傾角決定。", eq: "tan θ = v₀²/(r g)", note: "也稱設計速率。" },
    bank: { name: "傾角", symbol: "θ", unit: "°", plain: "路面與水平面的夾角，彎道外側較高。" },
    accel: { name: "向心加速度", symbol: "a", unit: "m/s²", plain: "速率不變但方向一直改變，所以有指向圓心的水平加速度。", eq: "a = v²/r", note: "向心力不是另一個力，是所有力的合力。" },
  },
  en: {
    normal: { name: "Normal force", symbol: "N", unit: "N", plain: "The push of the road perpendicular to its surface. On a banked road its horizontal part points to the centre.", note: "While turning it is not mg cos θ: the car accelerates towards the centre, so N is larger." },
    friction: { name: "Static friction", symbol: "f", unit: "N", plain: "The force along the surface while the tyres do not slip. It takes whatever size and direction are needed, up to a limit.", eq: "|f| ≤ μs N" },
    mu: { name: "Static friction coefficient", symbol: "μs", plain: "The ratio between the largest static friction and the normal force. It is not the friction itself." },
    design: { name: "Design speed", symbol: "v₀", unit: "m/s", plain: "The speed at which this curve needs no friction at all. Only the radius and the bank angle set it.", eq: "tan θ = v₀²/(r g)" },
    bank: { name: "Bank angle", symbol: "θ", unit: "°", plain: "The angle of the road surface to the horizontal, outer edge higher." },
    accel: { name: "Centripetal acceleration", symbol: "a", unit: "m/s²", plain: "The speed is steady but the direction keeps changing: a horizontal acceleration towards the centre.", eq: "a = v²/r", note: "Centripetal force is not an extra force; it is the resultant of the forces." },
  },
};
